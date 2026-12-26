import test from 'node:test'
import assert from 'node:assert/strict'
import { Trace } from '../trace.mjs'

function turn() {
  const trace = new Trace({ id: 'session', source: 'cli', started_at: 10 })
  let seq = 0
  function send(type, payload) {
    trace.apply({ type, payload, seq: ++seq }, 10000 + seq)
  }
  return { trace, send }
}

test('parallel calls retain their individual targets, start times and outcomes', () => {
  const { trace, send } = turn()
  send('tool.start', { tool_id: 'a', name: 'terminal', args: { command: 'pwd' } })
  send('tool.start', { tool_id: 'b', name: 'read_file', args: { path: 'README.md' } })
  send('tool.progress', { tool_id: 'a', name: 'terminal', progress: 1, total: 4 })
  assert.equal(trace.view().steps[0].percent, 25)
  send('tool.complete', { tool_id: 'b', name: 'read_file', is_error: true, result: 'unavailable' })
  send('tool.complete', { tool_id: 'a', name: 'terminal', result: '{"output":"/tmp","exit_code":0}' })
  assert.deepEqual(
    trace.view().steps.map((x) => [x.target, x.at, x.status, x.text]),
    [
      ['pwd', 10001, 'done', '/tmp'],
      ['README.md', 10002, 'error', 'unavailable'],
    ],
  )
})

test('a queued child only starts on execution and keeps its parent on failure', () => {
  const { trace, send } = turn()
  const child = { subagent_id: 'child', goal: 'inspect', task_index: 0, task_count: 1 }
  send('subagent.start', { subagent_id: 'parent', goal: 'review' })
  send('subagent.spawn_requested', { ...child, parent_id: 'parent' })
  assert.equal(trace.view().steps[1].status, 'queued')
  send('subagent.start', child)
  send('subagent.tool', { ...child, tool_name: 'search_files' })
  assert.equal(trace.view().steps[1].status, 'running')
  send('subagent.complete', { ...child, status: 'timeout', duration_seconds: 12 })
  const [parent, result] = trace.view().steps
  assert.equal(result.parent, parent.id)
  assert.deepEqual(result.tools, ['search_files'])
  assert.equal(result.status, 'error')
  assert.equal(result.duration, 12)
})

test('the wire display title and sealed interim render once, even when reused', () => {
  const { trace, send } = turn()
  send('message.start', { display_kind: 'process_complete', display_text: 'Build' })
  send('message.delta', { segment: 0, text: 'OK' })
  send('message.interim', { segment: 0, text: 'OK', already_streamed: true })
  send('message.complete', { status: 'complete', text: 'OK', response_reused: true })
  const view = trace.view()
  assert.equal(view.title, 'Build')
  assert.deepEqual(
    view.steps.filter((s) => s.kind === 'reply').map((s) => s.text),
    ['OK'],
  )
  assert.equal(view.status, 'done')
})

test('a failed turn cannot report an unfinished tool as successful', () => {
  const { trace, send } = turn()
  send('message.start', { user_text: 'inspect' })
  send('tool.start', { tool_id: 'a', name: 'read_file' })
  send('message.complete', { status: 'error', error: 'unavailable', reasoning: 'excluded' })
  const view = trace.view()
  assert.equal(view.status, 'error')
  assert.equal(view.steps.find((s) => s.kind === 'tool').status, 'unknown')
  assert.doesNotMatch(JSON.stringify(view), /excluded/)
})

test('sensitive paths, progress, split credentials and private reasoning stay out of views', () => {
  const { trace, send } = turn()
  trace.fromRows([
    { role: 'tool', name: 'read_file', args: { path: '/tmp/.ssh/privatefile' }, content: 'privatebody' },
  ])
  send('tool.start', { tool_id: 'a', name: 'terminal', args: { command: 'cat .env' } })
  send('tool.progress', { tool_id: 'a', name: 'terminal', message: 'privateprogress' })
  send('tool.complete', { tool_id: 'a', name: 'terminal', result: 'privateresult' })
  send('reasoning.delta', { text: 'privatenotes' })
  send('subagent.thinking', { text: 'privatechild' })
  send('message.delta', { text: 'Authorization: Bea' })
  send('message.delta', { text: 'rer privatevalue' })
  const view = trace.view()
  assert.equal(view.steps.length, 3)
  assert.doesNotMatch(JSON.stringify(view), /private|\.env|\.ssh/)
})

test('a parent reply and a subsequent turn do not silence a live background delegate', () => {
  const { trace, send } = turn()
  const child = { subagent_id: 'background', goal: 'check' }
  send('message.start', { user_text: 'A' })
  send('subagent.start', child)
  send('message.complete', { text: 'delegated', status: 'complete' })
  assert.equal(trace.summary().background, true)
  assert.equal(trace.summary().status, 'running')
  send('message.start', { user_text: 'B' })
  send('message.complete', { text: 'fine', status: 'complete' })
  send('subagent.tool', { ...child, tool_name: 'read_file' })
  assert.equal(trace.steps.filter((s) => s.kind === 'agent').length, 1)
  assert.equal(trace.summary().status, 'running')
  send('subagent.complete', { ...child, status: 'completed' })
  assert.equal(trace.summary().status, 'done')
})
