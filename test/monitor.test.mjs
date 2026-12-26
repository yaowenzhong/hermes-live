import test from 'node:test'
import assert from 'node:assert/strict'
import { Gateway } from '../gateway.mjs'
import { Trace } from '../trace.mjs'
import { catchUp, Monitor } from '../monitor.mjs'

test('observer refuses submissions, approval responses and session adoption', async () => {
  const g = new Gateway()
  for (const method of ['prompt.submit', 'approval.respond', 'session.resume', 'shell.exec'])
    await assert.rejects(g.call(method), /read_only/)
})

test('initial epoch, incremental reads and reset recover without duplicate text', async () => {
  const trace = new Trace({ id: 'x', running: true })
  const responses = [
    { snapshot_required: true, replay_epoch: 'a', latest_seq: 2 },
    {
      events: [
        { seq: 1, type: 'message.start', payload: { user_text: 'Read' } },
        { seq: 2, type: 'message.delta', payload: { text: 'hello', offset: 0 } },
      ],
      replay_epoch: 'a',
      latest_seq: 2,
    },
    {
      events: [{ seq: 3, type: 'message.delta', payload: { text: 'hello there', offset: 0 } }],
      replay_epoch: 'a',
      latest_seq: 3,
    },
    { snapshot_required: true, replay_epoch: 'b', latest_seq: 4 },
    { snapshot_required: true, replay_epoch: 'b', latest_seq: 4, events: [] },
    { events: [], replay_epoch: 'b', latest_seq: 4 },
    { rows: [{ role: 'user', text: 'next turn' }] },
  ]
  const calls = []
  const gateway = {
    async call(method, args) {
      calls.push({ method, args })
      return responses.shift()
    },
  }
  await catchUp(gateway, trace)
  assert.equal(calls[1].args.replay_epoch, 'a')
  await catchUp(gateway, trace)
  assert.equal(calls[2].args.last_sequence, 2)
  assert.equal(trace.steps.at(-1).text, 'hello there')
  await catchUp(gateway, trace)
  assert.equal(calls.at(-1).method, 'session.transcript')
  assert.equal(trace.steps.length, 1)
  assert.equal(trace.steps[0].text, 'next turn')
  assert.equal(trace.partial, true)
  assert.equal(trace.epoch, 'b')
})

test('heartbeat measures successful discovery only, bounded to the last 60 scans', async () => {
  const m = new Monitor()
  const replies = []
  m.gateway = {
    async call(method) {
      assert.equal(method, 'session.list')
      return { sessions: [] }
    },
  }
  assert.deepEqual(m.snapshot().heartbeat, { at: null, rtt: null, samples: [] })
  for (let i = 0; i < 61; i++) {
    m.nextScan = 0
    await m.poll(() => replies.push(m.snapshot().heartbeat))
  }
  const heartbeat = m.snapshot().heartbeat
  assert.equal(replies.length, 61)
  assert.equal(heartbeat.samples.length, 60)
  assert.ok(heartbeat.at > 0 && Number.isFinite(heartbeat.rtt) && heartbeat.rtt >= 0)
  assert.deepEqual(heartbeat.samples.at(-1), { at: heartbeat.at, rtt: heartbeat.rtt })
  m.nextScan = Infinity
  await m.poll()
  m.gateway.call = async () => {
    throw new Error('gateway_disconnected')
  }
  await assert.rejects(m.scan(), /gateway_disconnected/)
  assert.equal(m.snapshot().heartbeat, heartbeat)
})

test('a replay baseline alone is not a recording, later batches freeze only projected steps', async () => {
  const m = new Monitor()
  const t = new Trace({ id: 'rec', running: true })
  m.traces.set('rec', t)
  let seq = 0
  const send = (...events) =>
    catchUp(
      {
        async call() {
          return {
            events: events.map(([type, payload]) => ({ type, seq: ++seq, payload })),
            latest_seq: seq,
            replay_epoch: 'a',
          }
        },
      },
      t,
    )
  await send(
    ['message.start', { user_text: 'review' }],
    ['tool.start', { name: 'read_file', tool_id: 'a', args: { path: '.env' } }],
  )
  await send(['reasoning.delta', { text: 'private-note' }])
  await send()
  assert.equal(m.snapshot().sessions[0].recorded, 0)
  assert.deepEqual(m.recording('rec').frames, [])
  await send(
    ['tool.complete', { name: 'read_file', tool_id: 'a', result: 'private-result' }],
    ['message.delta', { text: 'Bearer private-value' }],
  )
  const record = m.recording('rec')
  assert.equal(record.frames.length, 2)
  assert.equal(record.frames[0].steps[1].status, 'running')
  assert.equal(record.frames[0].steps[1].at, null)
  assert.equal(record.frames[1].steps[1].status, 'done')
  assert.ok(record.frames[0].at <= record.frames[1].at)
  assert.doesNotMatch(JSON.stringify(record), /private|\.env/)
  assert.equal((await m.detail('rec')).recorded, 2)
  await send(['message.start', { user_text: 'new' }])
  assert.deepEqual(m.recording('rec').frames, [])
  await send(['message.complete', { status: 'complete', text: 'ok' }])
  assert.equal(m.recording('rec').frames.at(-1).status, 'done')
  assert.doesNotMatch(JSON.stringify(m.recording('rec')), /review/)
})

test('a truncated ring does not duplicate the transcript and children outlive a settled parent', async () => {
  const m = new Monitor()
  const child = { subagent_id: 'c', goal: 'review' }
  const calls = []
  const batches = [
    { snapshot_required: true, latest_seq: 700, replay_epoch: 'e' },
    { snapshot_required: true, latest_seq: 700, replay_epoch: 'e' },
    {
      latest_seq: 700,
      replay_epoch: 'e',
      events: [
        { seq: 698, type: 'message.delta', payload: { text: 'old' } },
        { seq: 699, type: 'message.complete', payload: { text: 'old', status: 'complete' } },
        { seq: 700, type: 'subagent.start', payload: child },
      ],
    },
    {
      latest_seq: 701,
      replay_epoch: 'e',
      events: [{ seq: 701, type: 'subagent.tool', payload: { ...child, tool_name: 'read_file' } }],
    },
    {
      latest_seq: 702,
      replay_epoch: 'e',
      events: [{ seq: 702, type: 'subagent.complete', payload: { ...child, status: 'completed' } }],
    },
    { latest_seq: 702, replay_epoch: 'e', events: [] },
  ]
  m.gateway = {
    async call(method, args) {
      calls.push({ method, args })
      if (method === 'session.list')
        return { sessions: [{ id: 'bg', started_at: Date.now() / 1000 - 3600, running: false }] }
      if (method === 'session.transcript') return { rows: [{ role: 'assistant', text: 'old' }] }
      if (method === 'subagent.list') return { subagents: [{ ...child, status: 'running' }] }
      return batches.shift()
    },
  }
  await m.poll()
  assert.equal(calls[3].args.last_sequence, 400)
  const t = m.traces.get('bg')
  assert.equal(t.steps.length, 2)
  assert.equal(t.partial, true)
  assert.equal(t.hasActiveChildren(), true)
  assert.equal(m.recording('bg').frames.length, 0)
  t.tail = 0
  m.nextScan = Infinity
  await m.poll()
  assert.deepEqual(t.steps.at(-1).tools, ['read_file'])
  await m.poll()
  assert.equal(t.steps.at(-1).status, 'done')
  assert.equal(await m.poll(), 0)
  t.nextProbe = 0
  assert.equal(await m.poll(), 1)
  t.lastObserved = Date.now() - 180000
  t.nextProbe = 0
  assert.equal(await m.poll(), 0)
})

test('an absent child becomes unknown after a grace period, never falsely completed', async () => {
  const m = new Monitor()
  const t = new Trace({ id: 'idle', running: false })
  t.apply({ type: 'subagent.start', payload: { subagent_id: 'late' } })
  t.visible = true
  t.epoch = 'e'
  m.traces.set('idle', t)
  m.nextScan = Infinity
  m.gateway = {
    async call(method) {
      return method === 'subagent.list'
        ? { subagents: [] }
        : { latest_seq: 1, replay_epoch: 'e', events: [] }
    },
  }
  await m.poll()
  assert.equal(t.hasActiveChildren(), true)
  t.nextRoster = 0
  t.missing.set('agent:late', Date.now() - 20000)
  await m.poll()
  assert.equal(t.steps[0].status, 'unknown')
  assert.equal(await m.poll(), 0)
})

test('bounded recordings evict old frames, then old sessions before recent ones', async () => {
  const m = new Monitor()
  for (let i = 0; i < 10; i++) {
    const t = new Trace({ id: String(i), running: true })
    m.traces.set(t.meta.id, t)
    for (let seq = 1; seq <= 35; seq++) {
      const payload = { name: 'read_file', tool_id: String(seq), result: '字'.repeat(2300) }
      const batch = {
        latest_seq: seq,
        replay_epoch: 'epoch',
        events: [{ seq, type: 'tool.complete', payload }],
      }
      await catchUp({ call: async () => batch }, t)
    }
    m.trimRecordings()
    assert.equal(t.record.partial, true)
    assert.ok(t.record.bytes <= 1.5 * 1024 * 1024)
  }
  const total = [...m.traces.values()].reduce((bytes, t) => bytes + t.record.bytes, 0)
  assert.ok(total <= 12 * 1024 * 1024)
  assert.equal(m.recording('0').frames.length, 0)
  assert.ok(m.recording('9').frames.length > 1)
})
