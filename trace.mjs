// Only this projection leaves the local observer. Don't forward raw gateway frames,
// request payloads, provider metadata, private reasoning or model context.
import { homedir } from 'node:os'

export function clean(value, size = 480) {
  if (typeof value !== 'string') return ''
  const text = value
    .slice(0, size + 512)
    .replaceAll(homedir(), '~')
    .replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '')
    .replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*/gi, '[private key]')
    .replace(/(?:Bearer|Basic)\s+[\w./+=~-]+/gi, '[credential]')
    .replace(
      /((?:[\w-]*(?:token|password|secret|api[_-]?key|authorization|cookie|signature))["']?\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;&]+)/gi,
      '$1[hidden]',
    )
    .replace(/\b(?:sk-|ghp_|github_pat_|xox[bp]-|AKIA)[A-Za-z\d_-]{10,}/g, '[key]')
    .replace(/(https?:\/\/)[^/\s@]+@/g, '$1[hidden]@')
    .replace(/(https?:\/\/[^\s?#]+)[?#][^\s]*/gi, '$1')
  return text.length > size ? text.slice(0, size) + '…' : text
}
function objectResult(value) {
  if (typeof value === 'string' && value.startsWith('{')) {
    try {
      return JSON.parse(value)
    } catch {
      return value
    }
  }
  return value
}
function tasks(rows) {
  return Array.isArray(rows)
    ? rows
        .slice(0, 40)
        .map((t) => ({
          label: clean(t?.content || t?.task || t?.text || t?.title || t, 200),
          status: clean(t?.status, 24),
        }))
        .filter((t) => t.label)
    : []
}
function toolFields(p) {
  const a = p.args || {}
  const result = objectResult(p.result)
  const name = clean(p.name || p.tool_name, 72)
  const path = clean(a.path || a.file_path || a.filename || a.file || p.image_path, 350)
  const target =
    path ||
    clean(
      a.command ||
        a.cmd ||
        a.query ||
        a.url ||
        a.pattern ||
        a.goal ||
        p.context ||
        p.preview ||
        p.tool_preview,
      360,
    )
  const sensitive =
    /(?:^|[\s/])(\.env\b|\.ssh\b|\.aws\b|credentials|auth\.json|id_rsa|.*\.pem\b)|password|secret|token|api[_-]?key|printenv/i.test(
      target,
    )
  const failed = !!(
    p.is_error ||
    result?.is_error ||
    result?.error ||
    result?.success === false ||
    (typeof result?.exit_code === 'number' && result.exit_code !== 0) ||
    /^(?:error|failed|错误|失败)\b/i.test(p.summary || '')
  )
  let body =
    p.inline_diff ||
    result?.error ||
    result?.output ||
    result?.content ||
    result?.text ||
    p.result_text ||
    (typeof result === 'string' ? result : '') ||
    p.summary ||
    a.code
  if (Array.isArray(result?.results))
    body = result.results
      .slice(0, 10)
      .map((r) => [r?.title, r?.url || r?.path].filter(Boolean).join('   '))
      .join('\n')
  if (typeof body !== 'string') body = ''
  return {
    name,
    path: sensitive ? '' : path,
    target: sensitive ? '敏感操作 · 已隐藏' : target,
    text: sensitive ? '' : clean(body, 2600),
    failed,
    diff: !!p.inline_diff,
    duration: Number.isFinite(p.duration_s) ? p.duration_s : null,
    tasks: sensitive ? [] : tasks(p.todos || result?.todos || a.todos),
  }
}
function trimText(raw) {
  return clean(raw, 8000)
}
const limits = 100
const activeChild = (s) => s.kind === 'agent' && ['running', 'queued'].includes(s.status)
export class Trace {
  constructor(meta) {
    this.meta = meta
    this.steps = []
    this.rev = 0
    this.partial = false
    this.update = Date.now()
    this.outcome = ''
    this.task = ''
    this.waiting = false
    this.observed = 0
    this.chunks = new Map()
  }
  change() {
    this.rev++
    this.update = Date.now()
  }
  put(kind, id, fields, at) {
    let item = this.steps.find((s) => s.id === id && s.kind === kind)
    if (!item) {
      item = { kind, id, at }
      this.steps.push(item)
      if (this.steps.length > limits) {
        const index = this.steps.findIndex((s) => !activeChild(s) && s.kind !== 'prompt')
        const [old] = this.steps.splice(Math.max(0, index), 1)
        this.chunks.delete(old.id)
        this.partial = true
      }
    }
    Object.assign(item, fields, { changedAt: at, stamp: this.rev + 1 })
    this.change()
    return item
  }
  reset() {
    this.steps = []
    this.task = ''
    this.retained = false
    this.outcome = ''
    this.waiting = false
    this.partial = false
    this.observed = 0
    this.chunks.clear()
    this.change()
  }
  fromRows(rows, partial = false) {
    this.reset()
    this.partial = partial
    for (const [i, r] of rows.entries()) {
      const at = r.timestamp ? r.timestamp * 1000 : null
      if (r.role === 'tool') {
        const f = toolFields({
          ...r,
          result: r.content,
          inline_diff: r.display_metadata?.tool_result_metadata?.inline_diff,
        })
        this.put('tool', 'h' + i, { ...f, status: f.failed ? 'error' : 'record' }, at)
      } else if ((r.role === 'user' || r.role === 'assistant') && r.text) {
        if (r.role === 'user') this.task = clean(r.text, 360)
        this.put(
          r.role === 'user' ? 'prompt' : 'reply',
          'h' + i,
          { text: trimText(r.text), status: 'record' },
          at,
        )
      }
    }
  }
  apply({ type, payload: p = {}, seq }, at = Date.now()) {
    if (!p) return
    if (type === 'message.start') {
      // Background delegates can outlive their spawning turn, including across an auto-continue.
      const children = this.steps.filter(activeChild)
      this.reset()
      this.task = clean(p.user_text || p.display_text || p.display_metadata?.display_text, 420)
      this.put('prompt', 'prompt', { text: this.task, status: 'record' }, at)
      this.steps.push(...children)
    } else if (type === 'tool.start' || type === 'tool.complete') {
      const f = toolFields(p)
      const id = 'tool:' + (p.tool_id || seq)
      const prev = this.steps.find((s) => s.id === id)
      if (!f.target && prev) f.target = prev.target
      if (!f.path && prev) f.path = prev.path
      if (prev?.target === '敏感操作 · 已隐藏')
        Object.assign(f, { target: prev.target, path: '', text: '', tasks: [] })
      const status = type === 'tool.start' ? 'running' : f.failed ? 'error' : 'done'
      this.put('tool', id, { ...f, status }, at)
    } else if (type === 'tool.progress') {
      const pct = p.percent ?? (p.total > 0 ? (p.progress * 100) / p.total : null)
      this.put(
        'tool',
        'tool:' + (p.tool_id || seq),
        {
          name: clean(p.name),
          status: 'running',
          percent: Number.isFinite(pct) ? Math.round(pct) : null,
          progress:
            this.steps.find((s) => s.id === 'tool:' + p.tool_id)?.target === '敏感操作 · 已隐藏'
              ? ''
              : clean(p.message),
        },
        at,
      )
    } else if (type === 'todo.updated') {
      this.put('plan', 'todos', { tasks: tasks(p.todos), status: 'record' }, at)
    } else if (
      [
        'subagent.spawn_requested',
        'subagent.start',
        'subagent.progress',
        'subagent.tool',
        'subagent.complete',
      ].includes(type)
    ) {
      const sid =
        p.subagent_id ||
        (p.delegation_id && p.task_index != null ? p.delegation_id + '-' + p.task_index : 'event-' + seq)
      const id = 'agent:' + sid
      const s = this.steps.find((s) => s.id === id)
      const ending = type === 'subagent.complete'
      const status = ending
        ? /fail|error|cancel|interrupt|timeout/.test(p.status)
          ? 'error'
          : 'done'
        : type === 'subagent.spawn_requested'
          ? 'queued'
          : 'running'
      const tools = [...(s?.tools || [])]
      if (p.tool_name && type === 'subagent.tool') tools.push(clean(p.tool_name, 60))
      this.put(
        'agent',
        id,
        {
          status,
          goal: clean(p.goal, 360) || s?.goal,
          model: clean(p.model, 100) || s?.model,
          parent: p.parent_id ? 'agent:' + p.parent_id : s?.parent,
          tools: tools.slice(-25),
          text: clean(p.summary || p.tool_preview || p.text, 1800) || s?.text,
          count: p.tool_count ?? s?.count,
          duration: p.duration_seconds ?? s?.duration,
        },
        at,
      )
    } else if (type === 'message.delta' && typeof p.text === 'string' && p.text) {
      const id = 'reply:' + (p.segment ?? 0)
      const prior = this.chunks.get(id) || ''
      if (prior.length >= 8200) return
      // Keep the unredacted prefix only in process so split fields can be masked together.
      const offset = Number.isInteger(p.offset) ? p.offset : prior.length
      if (offset > prior.length) this.partial = true
      const raw = (prior + p.text.slice(Math.max(0, prior.length - offset))).slice(0, 8200)
      this.chunks.set(id, raw)
      this.put('reply', id, { text: trimText(raw), status: 'running' }, at)
    } else if (type === 'message.interim') {
      const id = 'reply:' + (p.segment ?? 0)
      const text = trimText(p.text || this.chunks.get(id) || '')
      if (text) this.put('reply', id, { text, status: 'done' }, at)
      this.chunks.delete(id)
    } else if (type === 'message.complete') {
      this.outcome = p.paused
        ? 'paused'
        : p.error || /error|fail|cancel|interrupt|abort/.test(p.status)
          ? 'error'
          : 'done'
      const last = this.steps.findLast((s) => s.kind === 'reply' && s.status === 'running')
      const text = trimText(p.error || p.text || last?.text || p.warning || '')
      if (
        text &&
        !(p.response_reused && !last && this.steps.some((s) => s.kind === 'reply' && s.text === text))
      )
        this.put('reply', last?.id || 'end', { text, status: this.outcome }, at)
      for (const s of this.steps) if (s.status === 'running' && s.kind !== 'agent') s.status = 'unknown'
      this.chunks.clear()
      this.change()
    } else if (type === 'error' || type === 'message.error') {
      this.put(
        'notice',
        'notice:' + seq,
        { text: clean(p.message || p.error || '执行异常'), status: 'error' },
        at,
      )
    } else return
    this.observed++
  }
  hasActiveChildren() {
    return this.steps.some(activeChild)
  }
  summary() {
    const running = this.meta.running || this.hasActiveChildren()
    const status = running ? (this.waiting ? 'waiting' : 'running') : this.outcome || 'idle'
    return {
      id: this.meta.id,
      background: !this.meta.running && this.hasActiveChildren(),
      title: clean(this.task || this.meta.title || '', 88),
      model: clean(this.meta.model, 96),
      source: clean(this.meta.source, 48),
      started: this.meta.started_at * 1000,
      updated: this.update,
      status,
      rev: this.rev,
      count: this.steps.length,
      observed: this.observed,
      retained: this.retained,
      partial: this.partial,
      issue: this.issue,
    }
  }
  view() {
    return { ...this.summary(), steps: this.steps }
  }
}
