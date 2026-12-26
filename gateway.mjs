import { execFile } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { promisify } from 'node:util'

const run = promisify(execFile)
const PROTOCOL = 'hermes-gateway-v1'
const READ_METHODS = new Set([
  'runtime.describe',
  'session.list',
  'session.active_list',
  'session.events.since',
  'session.info',
  'session.transcript',
  'subagent.list',
])

// An attach ticket grants interactive access. Only this process sees it. Never
// surface stdout, stderr, URLs or raw WebSocket errors to the web application.
async function openLocalSocket(signal) {
  let target
  try {
    const { stdout } = await run('hermes', ['gateway', 'attach', '--json'], {
      signal,
      timeout: 12_000,
      maxBuffer: 256 * 1024,
      windowsHide: true,
    })
    target = JSON.parse(stdout)
  } catch (error) {
    throw new Error(error.code === 'ENOENT' ? 'hermes_not_found' : 'gateway_unavailable')
  }
  signal.throwIfAborted()
  const { url, protocols } = target
  if (
    !/^wss?:\/\/(?:127\.0\.0\.1|localhost|\[::1\]):\d+\/api\/ws$/.test(url) ||
    !Array.isArray(protocols) ||
    protocols.length !== 2 ||
    protocols[0] !== PROTOCOL ||
    !protocols[1]?.startsWith('hermes-gateway-ticket.')
  ) {
    throw new Error('invalid_local_gateway')
  }
  try {
    return new WebSocket(url, protocols)
  } catch {
    throw new Error('gateway_connection_failed')
  }
}

function rpcError(error) {
  const reason = [error.data?.reason, error.message].find(
    (value) => typeof value === 'string' && /^[a-z_0-9]{1,80}$/.test(value),
  )
  return Object.assign(new Error(reason || 'request_failed'), { code: error.code })
}

export class Gateway extends EventEmitter {
  #socket
  #controller
  #pending = new Map()
  #sequence = 0

  async connect() {
    if (this.#controller) throw new Error('already_connecting')
    const controller = new AbortController()
    this.#controller = controller
    try {
      const ws = await openLocalSocket(controller.signal)
      this.#socket = ws
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('gateway_connect_timeout')), 8000)
        ws.onmessage = ({ data }) => {
          if (this.#socket === ws) this.#receive(data)
        }
        ws.onopen = () => {
          clearTimeout(timer)
          if (ws.protocol !== PROTOCOL) reject(new Error('gateway_protocol_mismatch'))
          else resolve()
        }
        ws.onerror = ws.onclose = () => {
          clearTimeout(timer)
          reject(new Error('gateway_disconnected'))
          if (this.#socket === ws) {
            this.close()
            this.emit('disconnect')
          }
        }
      })
      return await this.call('runtime.describe')
    } catch (error) {
      if (this.#controller === controller) this.close()
      throw error
    }
  }

  async call(method, params = {}) {
    // Attaching to a session with session.resume would register an interactive
    // viewer and can change approval handling. Read the replay window instead.
    if (!READ_METHODS.has(method)) throw new Error('read_only')
    const ws = this.#socket
    if (ws?.readyState !== WebSocket.OPEN) throw new Error('gateway_disconnected')
    const id = ++this.#sequence
    let timer
    try {
      return await new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error('gateway_timeout')), 10_000)
        this.#pending.set(id, { resolve, reject })
        ws.send(JSON.stringify({ jsonrpc: '2.0', id, method, params }))
      })
    } finally {
      clearTimeout(timer)
      this.#pending.delete(id)
    }
  }

  #receive(data) {
    let frame
    try {
      frame = JSON.parse(data)
    } catch {
      this.close()
      this.emit('disconnect')
      return
    }
    if (frame.method === 'event') {
      this.emit('event', frame.params)
      return
    }
    if (frame.method) return // Never answer an approval or other server request.
    const request = this.#pending.get(frame.id)
    if (!request) return
    if (frame.error) request.reject(rpcError(frame.error))
    else request.resolve(frame.result)
  }

  close() {
    this.#controller?.abort()
    this.#controller = undefined
    const ws = this.#socket
    this.#socket = undefined
    for (const request of this.#pending.values()) request.reject(new Error('gateway_disconnected'))
    this.#pending.clear()
    ws?.close()
  }
}
