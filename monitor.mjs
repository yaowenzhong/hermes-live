import { Gateway } from './gateway.mjs'
import { Trace, clean } from './trace.mjs'
import { setTimeout as delay } from 'node:timers/promises'

const SESSION_BYTES = 1.5 * 1024 * 1024
const TOTAL_BYTES = 8 * SESSION_BYTES

// Persist only the projected steps, never event payloads or Trace.chunks.
// Bytes also freeze the timeline before a later tool result updates a step in place.
function capture(trace, at, baseline) {
  if (!trace.steps.length) return
  const steps = Buffer.from(JSON.stringify(trace.steps))
  const status = trace.hasActiveChildren() ? 'running' : trace.outcome || trace.summary().status
  const record = (trace.record ??= { frames: [], bytes: 0, partial: baseline && trace.observed > 1 })
  const last = record.frames.at(-1)
  if (last?.status === status && last.steps.equals(steps)) return
  record.frames.push({ at, steps, status, observed: trace.observed })
  record.bytes += steps.length + 128
  record.partial ||= trace.partial
  while (record.bytes > SESSION_BYTES || record.frames.length > 360) {
    record.bytes -= record.frames.shift().steps.length + 128
    record.partial = true
  }
}

function recorded(trace) {
  const count = trace.record?.frames.length || 0
  return count < 2 ? 0 : count
}

export async function readHistory(gateway, meta) {
  const page = await gateway.call('session.transcript', {
    session_id: meta.id,
    order: 'latest',
    limit: 56,
    inline_images: false,
  })
  const trace = new Trace(meta)
  trace.fromRows(page.rows, Boolean(page.next_cursor))
  return trace
}

// A large tool result can evict the beginning of a turn. Recover a bounded
// suffix, without applying streamed text on top of the same transcript rows.
async function recoverWindow(read, batch) {
  for (const width of [300, 64, 8, 1]) {
    if (width >= batch.latest_seq) continue
    batch = await read(batch.latest_seq - width, batch.replay_epoch)
    if (!batch.snapshot_required) break
  }
  const start = batch.events.findLastIndex((e) => e.type === 'message.start')
  batch.events = batch.events.filter(
    (e, i) => (start !== -1 && i >= start) || e.type.startsWith('subagent.'),
  )
  return batch
}

export async function catchUp(gateway, trace) {
  const session_id = trace.meta.id
  const read = (last_sequence, replay_epoch) =>
    gateway.call('session.events.since', { session_id, last_sequence, replay_epoch })
  let batch = await read(trace.sequence || 0, trace.epoch)
  const baseline = trace.epoch == null || batch.snapshot_required || trace.epoch !== batch.replay_epoch
  const revision = trace.rev
  if (batch.snapshot_required) batch = await read(0, batch.replay_epoch)
  const truncated = batch.snapshot_required
  if (truncated) {
    batch = await recoverWindow(read, batch)
    const snapshot = await readHistory(gateway, trace.meta)
    trace.reset()
    trace.steps = snapshot.steps
    trace.task = snapshot.task
  } else if (baseline) trace.reset()
  const received = Date.now()
  if (baseline) delete trace.record
  for (const frame of batch.events) {
    if (!baseline && frame.seq <= trace.sequence) continue
    if (frame.type === 'message.start') delete trace.record
    trace.apply(frame, baseline ? null : received)
  }
  if (truncated) trace.partial = true
  trace.waiting = !!batch.open_requests?.length
  if (trace.rev !== revision) {
    capture(trace, received, baseline)
    if (!baseline) trace.lastObserved = received
    trace.retained = baseline && !trace.meta.running && !trace.hasActiveChildren()
  }
  trace.sequence = batch.latest_seq
  trace.epoch = batch.replay_epoch
  return truncated
}

// A background delegation can outlive its parent. A missing roster entry is
// not a successful completion. Give in-flight completion frames time to arrive.
function markMissing(trace, roster, grace) {
  const now = Date.now()
  const missing = new Map()
  for (const step of trace.steps) {
    if (step.kind !== 'agent' || !['running', 'queued'].includes(step.status) || roster.has(step.id))
      continue
    const since = trace.missing?.get(step.id) ?? now
    if (now - since < grace) missing.set(step.id, since)
    else {
      step.status = 'unknown'
      trace.change()
    }
  }
  trace.missing = missing
}

async function checkChildren(gateway, trace) {
  trace.nextRoster = Date.now() + 5000
  let rows
  try {
    rows = (await gateway.call('subagent.list', { session_id: trace.meta.id })).subagents
  } catch (error) {
    if (['permission_denied', 'not_found', 'gateway_disconnected'].includes(error.message)) throw error
    markMissing(trace, new Set(), 60000)
    throw error
  }
  const roster = new Set()
  for (const row of rows) {
    const id = 'agent:' + row.subagent_id
    const prior = trace.steps.find((s) => s.id === id)
    const active = ['running', 'queued'].includes(row.status)
    if (!active && !prior) continue
    roster.add(id)
    if (!prior) {
      trace.put(
        'agent',
        id,
        {
          status: row.status,
          goal: clean(row.goal, 360),
          model: clean(row.model, 100),
          parent: row.parent_id ? 'agent:' + row.parent_id : undefined,
          count: row.tool_count,
          tools: row.last_tool ? [clean(row.last_tool, 60)] : [],
        },
        null,
      )
    } else if (row.status && ['running', 'queued'].includes(prior.status)) {
      const status = active ? row.status : row.status === 'completed' ? 'done' : 'error'
      if (status !== prior.status) {
        prior.status = status
        trace.change()
      }
    }
  }
  markMissing(trace, roster, 10000)
}

function needsPoll(t, now) {
  if (t.meta.running || t.tail > now) return true
  if (!t.visible) return false
  if (t.initialProbe || t.hasActiveChildren()) return true
  return t.lastObserved > now - 120000 && now >= t.nextProbe
}

export class Monitor {
  gateway = new Gateway()
  traces = new Map()
  stored = new Map()
  connected = false
  error = ''
  checked = 0
  heartbeat = { at: null, rtt: null, samples: [] }
  nextScan = 0
  stopped = false

  snapshot() {
    return {
      connected: this.connected,
      error: this.error,
      checked: this.checked,
      heartbeat: this.heartbeat,
      sessions: [...this.traces.values()]
        .map((t) => ({ ...t.summary(), recorded: recorded(t) }))
        .sort((a, b) => b.updated - a.updated),
    }
  }

  recording(id) {
    const trace = this.traces.get(id)
    if (!trace || !recorded(trace)) return { frames: [], partial: false }
    return {
      frames: trace.record.frames.map((f) => ({ ...f, steps: JSON.parse(f.steps) })),
      partial: trace.record.partial,
    }
  }

  trimRecordings() {
    const traces = [...this.traces.values()].filter((t) => t.record?.bytes)
    let bytes = traces.reduce((total, t) => total + t.record.bytes, 0)
    if (bytes <= TOTAL_BYTES) return
    traces.sort((a, b) => a.record.frames.at(-1).at - b.record.frames.at(-1).at)
    for (const t of traces) {
      bytes -= t.record.bytes
      t.record = { frames: [], bytes: 0, partial: true }
      if (bytes <= TOTAL_BYTES) break
    }
  }

  async history() {
    const { sessions } = await this.gateway.call('session.list', { scope: 'stored', limit: 30 })
    const live = await this.gateway.call('session.list', { scope: 'live', limit: 30 })
    const combined = new Map([...sessions, ...live.sessions].map((s) => [s.id, s]))
    const recent = [...combined.values()].sort((a, b) => b.started_at - a.started_at).slice(0, 30)
    this.stored = new Map(recent.map((s) => [s.id, s]))
    return recent.map((s) => ({ ...new Trace(s).summary(), recorded: 0 }))
  }

  async detail(id, history) {
    if (!history) {
      const trace = this.traces.get(id)
      if (trace && !trace.meta.running && !trace.steps.length) {
        const old = await readHistory(this.gateway, trace.meta)
        return { ...old.view(), rev: trace.rev, retained: true, recorded: 0 }
      }
      if (trace) return { ...trace.view(), recorded: recorded(trace) }
      return
    }
    const meta = this.stored.get(id)
    if (!meta) return
    const trace = await readHistory(this.gateway, meta)
    return { ...trace.view(), history: true, recorded: 0 }
  }

  async scan() {
    const start = performance.now()
    const { sessions } = await this.gateway.call('session.list', { scope: 'live', limit: 200 })
    const sample = { at: Date.now(), rtt: Number((performance.now() - start).toFixed(2)) }
    this.heartbeat = { ...sample, samples: [...this.heartbeat.samples.slice(-59), sample] }
    const visible = new Set(sessions.map((s) => s.id))
    for (const [id, trace] of this.traces) {
      if (!visible.has(id)) {
        if (trace.visible && (trace.meta.running || trace.hasActiveChildren()))
          trace.tail = Date.now() + 1800
        trace.visible = false
        trace.meta.running = false
        if (trace.hasActiveChildren() && !(trace.tail > Date.now())) markMissing(trace, new Set(), 0)
      }
    }
    for (const [index, meta] of sessions.entries()) {
      let trace = this.traces.get(meta.id)
      if (!trace) {
        trace = new Trace(meta)
        this.traces.set(meta.id, trace)
        // Also catch short jobs already settled between two discovery polls.
        const age = Date.now() - meta.started_at * 1000
        if (age < 20000) trace.tail = Date.now() + 1800
        // A long-lived chat can still own active children after its parent ended.
        // Probe only the first few on startup, never the entire idle history.
        trace.initialProbe = !this.checked && index < 4
      }
      if ((trace.meta.running && !meta.running) || meta.message_count !== trace.meta.message_count)
        trace.tail = Date.now() + 1800
      trace.visible = true
      trace.meta = meta
    }
    const old = [...this.traces.values()]
      .filter((t) => !t.meta.running && !visible.has(t.meta.id))
      .sort((a, b) => b.update - a.update)
    for (const t of old.slice(16)) this.traces.delete(t.meta.id)
    this.nextScan = Date.now() + 1050
  }

  async poll(push) {
    if (Date.now() >= this.nextScan) {
      await this.scan()
      push?.()
    }
    const now = Date.now()
    const active = [...this.traces.values()].filter((t) => needsPoll(t, now))
    // Bound concurrent reads even with many agents.
    for (let i = 0; i < active.length; i += 4) {
      await Promise.all(
        active.slice(i, i + 4).map(async (t) => {
          try {
            t.initialProbe = false
            t.nextProbe = Date.now() + 5000
            const gap = await catchUp(this.gateway, t)
            if (gap || (!t.meta.running && t.hasActiveChildren() && !(t.nextRoster > Date.now())))
              await checkChildren(this.gateway, t)
            t.issue = ''
          } catch (err) {
            if (err.message === 'gateway_disconnected') throw err
            t.issue = err.message
            if (err.message === 'permission_denied') this.traces.delete(t.meta.id)
            if (err.message === 'not_found') {
              t.visible = false
              t.tail = 0
              t.meta.running = false
              markMissing(t, new Set(), 0)
            }
          }
        }),
      )
      this.trimRecordings()
    }
    this.checked = Date.now()
    return active.length
  }

  async run(push) {
    this.gateway.on('disconnect', () => {
      this.connected = false
    })
    let failures = 0
    while (!this.stopped) {
      try {
        if (!this.connected) {
          const runtime = await this.gateway.connect()
          if (!runtime.capabilities?.includes('event-replay-v1')) throw new Error('replay_unsupported')
          this.connected = true
          this.nextScan = 0
          this.error = ''
        }
        const busy = await this.poll(push)
        failures = 0
        push()
        await delay(busy ? 310 : 1100)
      } catch (err) {
        this.connected = false
        this.gateway.close()
        this.error = err.message
        push()
        await delay(Math.min(30000, 1500 * 2 ** Math.min(failures++, 5)))
      }
    }
  }
}
