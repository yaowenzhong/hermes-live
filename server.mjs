import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { Monitor } from './monitor.mjs'

const port = Number(process.env.PORT || 43218)
const address = '127.0.0.1:' + port
const assets = new Map(
  ['index.html', 'app.css', 'app.js', 'core.js'].map((file) => [
    file === 'index.html' ? '/' : '/' + file,
    {
      path: new URL('./web/' + file, import.meta.url),
      mime: { html: 'text/html', css: 'text/css', js: 'text/javascript' }[file.split('.')[1]],
    },
  ]),
)
const observer = new Monitor()
const clients = new Set()
let previous = '',
  lastSent = 0
function send(res, state) {
  if (res.writableLength > 512 * 1024) return res.destroy()
  res.write('data: ' + JSON.stringify(state) + '\n\n')
}
function update() {
  const state = observer.snapshot()
  const comparable = JSON.stringify({ ...state, checked: 0 })
  if (comparable === previous && Date.now() - lastSent < 5000) return
  previous = comparable
  lastSent = Date.now()
  for (const res of clients) send(res, state)
}

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'",
  )
  function json(code, data) {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify(data))
  }
  if (
    req.method !== 'GET' ||
    req.headers.host !== address ||
    !req.url.startsWith('/') ||
    req.url.startsWith('//')
  )
    return json(403, { error: 'local_only' })
  const url = new URL(req.url, 'http://' + address)
  const asset = assets.get(url.pathname)
  if (asset) {
    try {
      const data = await readFile(asset.path)
      res.writeHead(200, { 'Content-Type': asset.mime + '; charset=utf-8' })
      return res.end(data)
    } catch (error) {
      return json(error.code === 'ENOENT' ? 404 : 500, { error: 'asset_unavailable' })
    }
  }
  if (
    (req.headers.origin && req.headers.origin !== 'http://' + address) ||
    (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
  )
    return json(403, { error: 'same_origin_only' })
  if (url.pathname === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', Connection: 'keep-alive' })
    clients.add(res)
    res.on('close', () => clients.delete(res))
    return send(res, observer.snapshot())
  }
  try {
    if (url.pathname === '/api/status') return json(200, observer.snapshot())
    if (url.pathname === '/api/history') return json(200, await observer.history())
    if (url.pathname === '/api/recording')
      return json(200, observer.recording(url.searchParams.get('id')))
    if (url.pathname === '/api/detail') {
      const data = await observer.detail(url.searchParams.get('id'), url.searchParams.has('history'))
      if (data) return json(200, data)
    }
    json(404, { error: 'not_found' })
  } catch (err) {
    json(502, { error: /^[a-z_0-9]+$/.test(err.message) ? err.message : 'read_failed' })
  }
})
server.on('error', (err) => {
  console.error('Hermes Live:', err.code, 'at', address)
  process.exit(1)
})
server.listen(port, '127.0.0.1', () => {
  console.log('Hermes Live · http://' + address)
  observer.run(update)
})
