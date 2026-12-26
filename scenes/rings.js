// Shared camera and hit testing. No tasks are generated in either scene.
// The rotor is ambient; impulses correspond to received steps, including replay.
const { PI, sin, cos, abs, max, min, hypot, floor } = Math
const turn = PI * 2
const ink = '#e1f8ff',
  mint = '#64ffdf'
const clamp = (n, lo, hi) => max(lo, min(hi, n))
const mono = '"SFMono-Regular",Consolas,"PingFang SC",monospace'
const tint = (step) => (step?.status === 'error' ? '#ff6388' : step?.color || mint)
const tag = (step, masked) => {
  if (!step) return 'HERMES'
  if (step.kind === 'prompt') return 'HERMES'
  const text = (!masked && step.short) || step.label || step.kind
  return String(text).replace(/\s+/g, ' ').trim().slice(0, 28)
}
function randomSource(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
function glow(c, x, y, r, color, opacity) {
  const grad = c.createRadialGradient(x, y, 0, x, y, r)
  grad.addColorStop(0, color)
  grad.addColorStop(0.35, color + '68')
  grad.addColorStop(1, color + '00')
  const before = c.globalAlpha
  c.globalAlpha = opacity * before
  c.fillStyle = grad
  c.fillRect(x - r, y - r, r * 2, r * 2)
  c.globalAlpha = before
}
function stroke(c, color, width = 1) {
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
function arc(c, r, color, width = 1, a = 0, b = turn, x = 0, y = 0) {
  c.beginPath()
  c.arc(x, y, r, a, b)
  stroke(c, color, width)
}
function label(c, text, x, y, size, color, align = 'left', limit, weight = 500) {
  c.font = weight + ' ' + size + 'px ' + mono
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  const s = String(text)
  if (limit && c.measureText(s).width > limit) {
    let n = min(50, s.length)
    while (n > 1 && c.measureText(s.slice(0, n) + '…').width > limit) n--
    c.fillText(s.slice(0, n) + '…', x, y)
  } else c.fillText(s, x, y)
}
function view(host, inspect, paint, name) {
  const canvas = document.createElement('canvas')
  canvas.style.cssText =
    'display:block;width:100%;height:100%;position:absolute;inset:0;touch-action:none;cursor:grab'
  canvas.setAttribute('aria-label', name + '。拖动调整视角，点选任务查看详情。')
  host.append(canvas)
  const c = canvas.getContext('2d', { alpha: false })
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const state = {
    c,
    w: 0,
    h: 0,
    t: 0,
    rotation: 0,
    tilt: 0,
    hover: null,
    marks: [],
    flashes: new Map(),
    data: null,
  }
  const rnd = randomSource(903)
  const dust = Array.from({ length: 380 }, () => [rnd(), rnd(), rnd()])
  let raf = 0,
    last = 0,
    dirty = true,
    drag,
    dead = false,
    lastStamp = new Map()
  const point = (e) => {
    const rect = canvas.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }
  const hit = (p) => state.marks.find((item) => abs(item.x - p.x) < item.dx && abs(item.y - p.y) < item.dy)
  function request() {
    if (!dead && !raf && !document.hidden && state.data) raf = requestAnimationFrame(draw)
  }
  function draw(now) {
    raf = 0
    if (dead || document.hidden || !state.data) return
    if (dirty) {
      state.w = host.clientWidth
      state.h = host.clientHeight
      if (!state.w || !state.h) return
      const ratio = clamp(devicePixelRatio || 1, 1.5, 1.75)
      canvas.width = Math.round(state.w * ratio)
      canvas.height = Math.round(state.h * ratio)
      c.setTransform(ratio, 0, 0, ratio, 0, 0)
      dirty = false
    }
    const { data, w, h } = state
    const online = data.online && (!data.beat || Date.now() - data.beat < 5500)
    const moving = !motion.matches && !data.paused && (data.replay || online)
    if (moving) request()
    if (moving && now - last < 21 && !drag) return
    const dt = min(0.065, (now - last) / 1000)
    last = now
    if (moving && !drag) state.t += dt * (state.hover != null ? 0.49 : 1)
    for (const [key, at] of state.flashes) if (now - at > 1150 || !moving) state.flashes.delete(key)
    state.flash = (s) => (s && state.flashes.has(s.id) ? (now - state.flashes.get(s.id)) / 1150 : -1)
    state.marks = []
    c.save()
    c.fillStyle = '#04070e'
    c.fillRect(0, 0, w, h)
    for (const [x, y, z] of dust) {
      c.fillStyle = z > 0.93 ? '#a1d3ff8c' : '#6693b452'
      c.fillRect(x * w, y * h, z + 0.25, z + 0.25)
    }
    paint(state)
    c.restore()
  }
  const observer = new ResizeObserver(() => {
    dirty = true
    request()
  })
  observer.observe(host)
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    drag = { ...point(e), angle: state.rotation, tilt: state.tilt }
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    const p = point(e)
    if (drag) {
      const dx = p.x - drag.x,
        dy = p.y - drag.y
      if (!drag.moved && hypot(dx, dy) < 4) return
      drag.moved = true
      state.rotation = drag.angle + (dx * 4) / state.w + (dy * 1.1) / state.h
      state.tilt = clamp(drag.tilt + dy / state.h, -0.32, 0.32)
      state.hover = null
      canvas.style.cursor = 'grabbing'
    } else {
      const mark = hit(p)
      state.hover = mark?.index ?? null
      canvas.style.cursor = mark ? 'pointer' : 'grab'
      canvas.title = mark?.title || ''
    }
    request()
  }
  canvas.onpointerup = (e) => {
    const mark = drag && !drag.moved && hit(point(e))
    drag = null
    canvas.style.cursor = mark ? 'pointer' : 'grab'
    if (mark) inspect(mark.index)
    request()
  }
  canvas.onpointercancel = canvas.onlostpointercapture = () => {
    drag = null
  }
  canvas.onpointerleave = () => {
    state.hover = null
    request()
  }
  document.addEventListener('visibilitychange', request)
  return {
    update(data) {
      const prev = state.data
      const same =
        prev &&
        prev.session === data.session &&
        prev.replay === data.replay &&
        data.observed >= prev.observed &&
        data.animate !== false &&
        !data.history &&
        !data.paused
      if (!same) state.flashes.clear()
      const next = new Map()
      for (const step of data.steps) {
        const version = step.stamp ?? step.changedAt ?? step.at
        if (same && (!lastStamp.has(step.id) || lastStamp.get(step.id) !== version))
          state.flashes.set(step.id, performance.now())
        next.set(step.id, version)
      }
      state.data = data
      lastStamp = next
      request()
    },
    destroy() {
      dead = true
      observer.disconnect()
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', request)
      canvas.remove()
    },
  }
}

// The optic is always face-on. Only the stars move in depth; every visible
// annulus shares the same pixel centre and unscaled radius in X and Y.
const cloud = (() => {
  const rand = randomSource(1606)
  const points = []
  for (let i = 0; i < 180; i++) {
    const a = i * 2.399963,
      radius = 0.08 + 0.92 * rand() ** 0.62
    const y = rand() * 2 - 1,
      xz = Math.sqrt(1 - y * y) * radius
    const x = xz * cos(a),
      z = xz * sin(a),
      v = y * radius
    // Fixed neighbours in model space prevent the web flickering as it rotates.
    const neighbours = points
      .map((p, id) => ({ id, d: (p.x - x) ** 2 + (p.y - v) ** 2 + (p.z - z) ** 2 }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 2)
      .map((n) => n.id)
    points.push({ x, y: v, z, size: rand(), wave: rand() * turn, neighbours })
  }
  return points
})()

function cluster(c, x, y, r, color, t, n, energy) {
  c.save()
  c.translate(x, y)
  const breath = sin(t * 2.3) * 0.13 + cos(t * 1.38) * 0.08
  const radius = r * (0.98 + breath + 0.13 * energy)
  glow(c, 0, 0, radius * 1.52, color, 0.25 + energy * 0.08)
  glow(c, 0, 0, radius * 0.68, color, 0.21 + energy * 0.16)
  const tilt = t * 0.72,
    ct = cos(tilt),
    st = sin(tilt),
    points = []
  c.beginPath()
  for (let i = 0; i < n; i++) {
    const p = cloud[i]
    const cycle = t * 1.77 + p.wave
    const z = p.x * st + p.z * ct
    const k = radius * (1 + z * 0.33 + 0.14 * sin(cycle))
    const swirl = 0.57 * sin(t * 0.94 + p.y * 3) + p.z
    const u = p.x * ct - p.z * st + 0.07 * sin(cycle),
      v = p.y + 0.1 * cos(cycle)
    const X = k * (u * cos(swirl) - v * sin(swirl))
    const Y = k * (u * sin(swirl) + v * cos(swirl))
    points.push({ x: X, y: Y, z })
    for (const j of p.neighbours) {
      const q = points[j]
      c.moveTo(X, Y)
      c.lineTo(q.x, q.y)
    }
  }
  stroke(c, color + '59', 0.7)
  for (let i = 0; i < n; i++) {
    const p = points[i]
    const twinkle = 0.5 + 0.5 * cos(cloud[i].wave + t * 3.1)
    const size = (0.7 + cloud[i].size ** 3 * 2.4) * (0.72 + twinkle * 0.6)
    c.globalAlpha = clamp(0.6 + p.z * 0.28 + twinkle * 0.18, 0, 1)
    c.fillStyle = i % 6 === 0 ? '#ffffff' : color
    c.fillRect(p.x - size / 2, p.y - size / 2, size, size)
    if (i % 17 === 0) glow(c, p.x, p.y, max(3, size * 4), color, 0.68)
  }
  c.globalAlpha = 1
  glow(c, 0, 0, radius * 0.24, ink, 0.55 + 0.27 * energy)
  c.restore()
}

// A continuous oscillating filament with short dendrites. A moving packet
// only appears for a changed, visible step (the value supplied by flash).
function dendrite(c, x, y, X, Y, color, t, hot, packet = -1) {
  const dx = X - x,
    dy = Y - y,
    len = hypot(dx, dy)
  if (len < 1) return
  const ux = dx / len,
    uy = dy / len
  c.save()
  c.transform(ux, uy, -uy, ux, x, y)
  const amp = min(15, len * 0.085)
  const spine = (u) =>
    amp *
    sin(u * PI) *
    (1.2 * sin(7 * u + t * 1.81) +
      0.74 * sin(18 * u + t) +
      0.38 * sin(39 * u - t * 2.7) +
      0.27 * sin(74 * u + t * 4.9))
  c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(0, 0)
  for (let i = 1; i <= 29; i++) c.lineTo((len * i) / 29, spine(i / 29))
  stroke(c, color + (hot ? '33' : '14'), 5.5)
  stroke(c, color + (hot ? '78' : '38'), 2.25)
  stroke(c, color + (hot ? 'ff' : 'ab'), 0.82)
  c.beginPath()
  for (let i = 1; i < 9; i++) {
    const sign = i % 2 ? -1 : 1
    const u = 0.06 + i * 0.1
    const fork = amp * (1.4 + sin(t * 1.2 + i * 7))
    const offset = spine(u)
    const a = u * len
    c.moveTo(a, offset)
    for (let j = 1; j <= 8; j++) {
      const q = j / 8
      const px = a + len * 0.142 * q
      const py = offset + fork * sign * q + amp * 0.28 * q * sin(t * 4 + 3 * j + i)
      c.lineTo(px, py)
      if (j === 4) {
        c.lineTo(px + amp * 0.04, py + sign * amp * 0.37)
        c.lineTo(px + amp * 0.53, py + sign * amp * 0.69)
        c.moveTo(px, py)
      }
    }
  }
  stroke(c, color + (hot ? 'aa' : '58'), 0.66)
  if (packet >= 0) {
    glow(c, len * packet, spine(packet), 20, color, 1)
    glow(c, len * packet, spine(packet), 6, '#ffffff', 1)
  }
  c.restore()
}

function curvedTitle(c, word, mid, r, span, color, fontSize) {
  const direction = sin(mid) > 0 ? -1 : 1
  const letters = Array.from(word)
  c.save()
  c.fillStyle = color
  c.font = '600 ' + fontSize + 'px ' + mono
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const space = fontSize * 0.09
  const glyphs = []
  let width = 0
  for (const ch of letters) {
    const advance = (ch.charCodeAt(0) > 255 ? fontSize : fontSize * 0.64) + space
    if (width + advance > r * span) break
    glyphs.push({ ch, advance })
    width += advance
  }
  c.rotate(mid - (direction * width) / (2 * r))
  for (const { ch, advance } of glyphs) {
    const half = (direction * advance) / (2 * r)
    c.rotate(half)
    c.save()
    c.translate(r, 0)
    c.rotate((direction * PI) / 2)
    c.fillText(ch, 0, 0)
    c.restore()
    c.rotate(half)
  }
  c.restore()
}
function ringSlots(data) {
  const tools = data.tools.filter(
    (s) => !['tool_search', 'tool_describe', 'delegate_task', 'todo_list'].includes(s.name),
  )
  const list = [data.prompt, ...data.agents, ...tools.slice(-5), data.plan, data.reply].filter(Boolean)
  return (list.length ? list : data.steps).slice(0, 16)
}
function comet(c, radius, phase, length, color, weight) {
  // Each trail is decoration on a rotating rail, independent of tool activity.
  const startAlpha = c.globalAlpha
  for (let j = 0; j < 16; j++) {
    const a = phase - (j * length) / 16
    c.globalAlpha = startAlpha * (1 - j / 16) ** 2
    arc(c, radius, color, weight, min(a, a - length / 16) - 0.0004, max(a, a - length / 16) + 0.0004)
  }
  c.globalAlpha = startAlpha
  const x = cos(phase) * radius,
    y = sin(phase) * radius
  glow(c, x, y, weight * 6, color, 0.95)
  glow(c, x, y, weight * 1.6, '#ffffff', 1)
}
function bezel(c, r, t, roll) {
  const metal = c.createRadialGradient(0, 0, 0.69 * r, 0, 0, r)
  for (const [k, color] of [
    [0, '#08111f'],
    [0.04, '#283647'],
    [0.14, '#07101b'],
    [0.36, '#0b1b2b'],
    [0.55, '#101822'],
    [0.6, '#43515c'],
    [0.62, '#142130'],
    [0.8, '#06121b'],
    [0.89, '#233042'],
    [1, '#030a12'],
  ])
    metal.addColorStop(k, color)
  arc(c, r * 0.844, metal, r * 0.305)
  for (const k of [0.69, 0.706, 0.75, 0.763, 0.875, 0.885, 0.951, 0.966, 0.995])
    arc(c, r * k, '#b1ddf94f', 0.9)
  arc(c, 0.705 * r, '#c9f4ff73', 1.3)
  c.save()
  c.rotate(-roll * 0.55 - t * 0.23)
  for (const div of [1, 4, 12]) {
    c.beginPath()
    for (let i = 0; i < 288; i += div) {
      const a = (i * turn) / 288,
        end = r * (div === 12 ? 0.76 : div === 4 ? 0.749 : 0.737)
      const x = cos(a),
        y = sin(a)
      c.moveTo(r * 0.718 * x, r * 0.718 * y)
      c.lineTo(end * x, end * y)
    }
    stroke(c, div === 12 ? '#d3f6ff' : '#84bdd79e', div === 12 ? 1.75 : 0.75)
  }
  c.restore()
  for (let i = 0; i < 24; i++) {
    const a = (i * turn) / 24 + roll * 0.85 + t * 0.21
    arc(c, r * 0.982, i % 4 ? '#99c9f251' : '#eefbffdc', i % 4 ? 1.35 : 3, a, a + 0.139)
  }
  // Segmented ceramic emitters rotate independently from the lettering.
  const fins = clamp(Math.round(r * 0.329), 52, 136)
  const sweep = t * 0.74
  for (let i = 0; i < fins; i++) {
    const a = (i * turn) / fins - sweep * 0.33 + roll * 0.2
    const light = (0.5 + 0.5 * cos(a * 3 - sweep * 2)) ** 3
    c.globalAlpha = 0.35 + light * 0.63
    const size = r * 0.0142
    for (let j = 0; j < 4; j++) {
      const radius = r * (0.785 + j * 0.022)
      arc(c, radius, light > 0.91 ? '#ffffff' : '#d2e9ff', size, a, a + (turn * 0.74) / fins)
    }
  }
  c.globalAlpha = 1
  c.save()
  c.globalCompositeOperation = 'lighter'
  const scan = t * 1.16 + roll
  for (let i = 0; i < 3; i++) {
    const a = scan + (i * turn) / 3
    const color = ['#63ffe5', '#b18aff', '#7cdfff'][i]
    comet(c, r * 0.678, a, 0.93, color, 2.2)
    comet(c, r * 0.995, -a * 0.99, -0.48, color, 1.7)
    for (let j = 0; j < 19; j++) {
      const theta = a - j * 0.024
      c.globalAlpha = 0.15 * (1 - j / 19) ** 2
      arc(c, 0.55 * r, color, 0.24 * r, theta - 0.025, theta)
    }
  }
  c.restore()
}
function drawRing({ c, w, h, t, data, tilt, rotation, marks, hover, flash }) {
  const cx = w / 2,
    cy = h / 2
  const r = max(1, min(w, h) * 0.477)
  const slots = ringSlots(data)
  const roll = rotation + tilt + t * 0.177
  const phase = roll - PI / 2
  const span = turn / max(1, slots.length)
  const focus = (s) => s.index === data.selected || s.index === hover
  const clusters = []
  c.save()
  c.translate(cx, cy)
  glow(c, 0, 0, r * 1.28, '#153f6c', 0.6)
  glow(c, 0, 0, r * 0.87, '#361870', 0.24)
  bezel(c, r, t, roll)
  for (const [i, s] of slots.entries()) {
    const color = s.kind === 'prompt' ? ink : tint(s)
    const a = phase + i * span,
      b = span * 0.467
    const hot = s.status === 'running' || focus(s)
    arc(c, r * 0.918, color + (hot ? '46' : '24'), r * 0.065, a - b, a + b)
    arc(c, r * 0.955, color, hot ? 3.2 : 1.8, a - b, a + b)
    arc(c, r * 0.875, color + '98', 1.1, a - b, a + b)
    arc(c, r * 0.918, color, r * 0.076, a - b, a - b + 0.007)
    const title = tag(s, data.masked)
    curvedTitle(c, title, a, r * 0.92, span * 0.808, color, clamp(r * 0.052, 10, 17))
    marks.push({
      x: cx + cos(a) * r * 0.92,
      y: cy + sin(a) * r * 0.92,
      dx: clamp(r * span * 0.28, 16, 52),
      dy: clamp(r * span * 0.17, 14, 44),
      index: s.index,
      title,
    })
    if (s.kind === 'prompt') continue
    const angle = a + min(0.14, span * 0.18) * sin(1.07 * t + i * 1.79)
    const radius = r * (0.454 + 0.061 * sin(t * 0.91 + i * 2.11))
    const x = cos(angle) * radius,
      y = sin(angle) * radius
    clusters.push({ s, x, y, color, hot, a, i })
    const pick = clamp(r * 0.137, 15, 61)
    marks.push({ x: cx + x, y: cy + y, dx: pick, dy: pick, index: s.index, title })
  }
  if (!slots.length) {
    curvedTitle(c, 'HERMES', phase, r * 0.92, 1.14, ink, clamp(r * 0.049, 10, 16))
    curvedTitle(c, 'NEURAL RING', phase + PI, r * 0.92, 1.25, mint, clamp(r * 0.049, 10, 16))
  }
  if (data.prompt)
    marks.push({ x: cx, y: cy, dx: r * 0.15, dy: r * 0.15, index: data.prompt.index, title: 'Hermes' })
  c.globalCompositeOperation = 'lighter'
  const sz = clamp(1.64 / max(1, clusters.length), 0.089, 0.17) * r
  // Continuous optical filaments around the central nucleus remain present
  // with no task. They never create nodes, activity labels or event pulses.
  const arms = clusters.length ? 8 : 19
  for (let i = 0; i < arms; i++) {
    const theta = (i * turn) / arms - t * 0.22
    const length = r * (clusters.length ? 0.215 : 0.45) * (1 + 0.22 * sin(i * 5.24 + 1.43 * t))
    const x = length * cos(theta),
      y = length * sin(theta)
    c.globalAlpha = clusters.length ? 0.35 : 0.85
    dendrite(c, 0, 0, x, y, ['#4be2db', '#7585ff', '#ca89ff', '#57caff'][i % 4], t + i, false)
    c.globalAlpha = 1
  }
  for (const { x, y, s, color, hot, i, a } of clusters) {
    const parent = clusters.find((q) => q.s.id === s.parent)
    const u = flash(s)
    const incoming = s.status === 'done' || s.kind === 'reply'
    const packet = u < 0 ? -1 : incoming ? 1 - u : u
    const motion = t + i * 3.821
    dendrite(c, parent?.x || 0, parent?.y || 0, x, y, color, motion, hot, packet)
    c.globalAlpha = 0.63
    dendrite(c, x, y, cos(a) * r * 0.672, sin(a) * r * 0.672, color, motion * 0.7, false)
    c.globalAlpha = 1
    cluster(c, x, y, sz, color, motion, min(122, floor(1100 / clusters.length)), hot ? 1 : 0)
    if (hot || u >= 0) {
      arc(c, sz * 1.19, color + 'bf', 1.4, t * 1.31, t * 1.31 + 4.64, x, y)
      arc(c, sz * 1.32, color + '72', 0.95, 2 - t * 0.82, 3.8 - t * 0.82, x, y)
    }
  }
  const inner = r * (clusters.length ? 0.213 : 0.324)
  cluster(c, 0, 0, inner, ink, t, 163, data.active ? 1 : 0)
  glow(c, 0, 0, inner * 0.84, '#54dfff', 0.31)
  glow(c, 0, 0, r * 0.052, '#ffffff', 0.87)
  c.restore()
  // Keep callout leaders outside the lettering even as the ring rotates.
  const margin = cx - r - 19
  if (margin > 112 && clusters.length) {
    for (const direction of [-1, 1]) {
      const chosen = clusters.reduce((s, b) => (s.x * direction > b.x * direction ? s : b))
      if (chosen.x * direction < 0) continue
      const { a, s, color } = chosen
      const x0 = cx + cos(a) * r * 0.968,
        y0 = cy + sin(a) * r * 0.968
      const labelX = direction < 0 ? 14 : w - 14
      const lineY = clamp(y0, 32, h - 32)
      c.beginPath()
      c.moveTo(x0, y0)
      c.quadraticCurveTo(cx + direction * r * 1.06, y0, cx + direction * r * 1.06, lineY)
      c.lineTo(labelX, lineY)
      stroke(c, color + '69', 0.83)
      const align = direction < 0 ? 'left' : 'right'
      label(c, tag(s, data.masked), labelX, lineY - 13, 12, color, align, margin - 14, 600)
      label(c, s.caption || s.label, labelX, lineY + 12, 10, '#95afbd', align, margin - 14)
      marks.push({
        x: labelX - (direction * margin) / 2,
        y: lineY,
        dx: margin / 2,
        dy: 23,
        index: s.index,
        title: tag(s, data.masked),
      })
    }
  }
}
export function createNeuralRing(host, inspect) {
  return view(host, inspect, drawRing, '神经星环')
}

// Dispatch uses a large, cropped cylindrical drum. The three visible
// aperture types correspond to the request, delegates and tool/result rows.
const strands = (() => {
  const rand = randomSource(45)
  return Array.from({ length: 610 }, () => [rand(), rand(), rand(), rand(), rand()])
})()
function dispatchRows(data) {
  const rows = [data.prompt, ...data.agents, ...data.tools.slice(-8), data.reply].filter(Boolean)
  return rows.slice(0, 12)
}
function drawDispatch({ c, w, h, t, data, tilt, rotation, marks, hover, flash }) {
  const lanes = dispatchRows(data)
  const cyan = '#8bffe1'
  const cardX = Math.max(9, w * 0.016)
  const cardW = clamp(w * 0.188, 105, 238)
  const portX = cardX + cardW
  const H = h / 2
  const R = h * (1.37 + tilt * 0.63)
  const drum = clamp(w * 0.256, 126, h * 0.51)
  const left = w * 0.454
  const cx = left - R,
    cy = H + tilt * h * 0.34
  const seam = (y, offset = 0) => cx + Math.sqrt(max(0, (R + offset) ** 2 - (y - cy) ** 2))
  const k = clamp(w / 1020, 0.8, 1.18)
  const body = clamp((h * 0.8) / max(1, lanes.length), 26, 72)
  const items = lanes.map((s, i) => ({
    s,
    y: H + (i - (lanes.length - 1) / 2) * body,
    aperture:
      s.kind === 'agent'
        ? 0
        : s.kind === 'prompt'
          ? -1
          : s.kind === 'reply'
            ? 1
            : s.kind === 'tool'
              ? 1
              : 0,
    pulse: flash(s),
    hot: s.index === hover || s.index === data.selected || s.status === 'running',
  }))
  const ports = [-1, 0, 1].map((n) => {
    const y = H + n * h * 0.312
    const inputs = items.filter((v) => v.aperture === n)
    return { y, x: seam(y), inputs, active: inputs.some((q) => q.hot || q.pulse >= 0) }
  })
  c.save()
  glow(c, left + drum * 0.72, H, h * 0.91, '#174e54', 0.55)
  glow(c, w * 0.99, H, h * 0.85, '#124546', 0.34)
  const wash = c.createLinearGradient(0, 0, w, 0)
  wash.addColorStop(0, '#061015')
  wash.addColorStop(0.42, '#1c3c4725')
  wash.addColorStop(0.68, '#3dfcd323')
  wash.addColorStop(0.98, '#07171d44')
  c.fillStyle = wash
  c.fillRect(0, 0, w, h)
  c.globalCompositeOperation = 'lighter'
  // Fine fibre cladding on the output side. A trace event illuminates its own band.
  const twist = rotation + t * 0.47
  // Rotating sheets of fibres at three distances. A moving highlight is
  // clipped to each fibre; all bright pulses remain driven by received steps.
  const depthTint = ['#539eae', '#87fcf0', '#d6fff7']
  for (let layer = 0; layer < 3; layer++) {
    const depth = (layer + 1) / 3
    c.beginPath()
    for (let j = layer; j < strands.length; j += 3) {
      const [a, b, d, , f] = strands[j]
      const port = ports[(j % 7) % 3]
      const y = port.y + (a - 0.5) * h * 0.335
      const x0 = seam(y, drum)
      const len = w - x0
      const curl = (y - H) * 0.39 + h * (0.044 * sin(2.3 * twist + a * 1.9) + 0.08 * (d - 0.5))
      const wave = h * (0.048 * sin(twist * 1.9 + a * 3.1 + layer * 0.7) + 0.03 * (b - 0.5))
      const u = (b + t * (0.28 + 0.32 * depth + 0.12 * f)) % 1
      const start = Math.max(0, u * 1.42 - 0.42),
        end = min(1.1, u * 1.42)
      const at = (q) => y + curl * q + 4 * q * (1 - q) * wave
      const m = (start + end) * 0.5
      // Exact sub-curve of the parabolic sheet avoids kinks when a streak moves.
      c.moveTo(x0 + len * start, at(start))
      c.quadraticCurveTo(x0 + len * m, at(m) + wave * (end - start) ** 2, x0 + len * end, at(end))
    }
    c.globalAlpha = (0.22 + depth * 0.25) * (items.length ? 1 : 0.48)
    stroke(c, depthTint[layer], 0.4 + 1.16 * depth)
  }
  c.globalAlpha = 1
  for (const [i, p] of ports.entries()) {
    const start = seam(p.y, drum)
    const drift = (p.y - H) * 0.41 + h * 0.04 * sin(twist * 2.3 + i * 0.9)
    const layer = c.createLinearGradient(start, 0, w, 0)
    layer.addColorStop(0, '#67ffdb2b')
    layer.addColorStop(0.5, '#29ffd519')
    layer.addColorStop(1, '#0cd1bd00')
    c.beginPath()
    c.moveTo(start, p.y)
    c.quadraticCurveTo(
      (start + w) * 0.5,
      p.y + drift * 0.5 + sin(twist * 0.9 + i) * h * 0.12,
      w,
      p.y + drift,
    )
    stroke(c, layer, h * 0.116)
  }
  // The intake uses short twisted curves instead of uniformly straight streaks.
  for (let layer = 0; layer < 4; layer++) {
    c.beginPath()
    for (let j = layer; j < strands.length; j += 4) {
      const [a, b, d, e, f] = strands[j]
      const p = ports[floor(a * 3)]
      const u = (b + t * (0.24 + f * 0.38)) % 1
      const angle = d * turn + t * 1.23 + layer
      const len = p.x - portX
      const wide = h * (0.14 + 0.27 * e)
      const field = (q) => p.y + wide * sin(angle + q * 2.2) * (1 - q) ** 1.4
      const end = min(1, u + 0.016 + 0.12 * e ** 4)
      const midpoint = (u + end) * 0.5
      c.moveTo(portX + u * len, field(u))
      c.quadraticCurveTo(portX + midpoint * len, field(midpoint), portX + end * len, field(end))
    }
    c.globalAlpha = (0.23 + 0.165 * layer) * (items.length ? 1 : 0.55)
    stroke(c, layer % 2 ? cyan : ink, 0.64 + 0.31 * layer)
  }
  c.globalAlpha = 1
  for (const [i, item] of items.entries()) {
    const p = ports[item.aperture + 1]
    const color = item.hot ? cyan : '#8ce3e0'
    const x0 = portX,
      y0 = item.y,
      l = p.x - x0
    const m1 = (sin(i * 3.72) + 0.35 * sin(t * 1.21 + i * 0.8)) * h * 0.14,
      m2 = (cos(i * 5.87) + 0.47 * cos(t * 1.03 + i)) * h * 0.115
    for (let j = -2; j <= 2; j++) {
      c.beginPath()
      c.moveTo(x0, y0)
      c.bezierCurveTo(x0 + l * 0.32, y0 + m1 + j * 4, x0 + l * 0.6, p.y + m2 + j * 7, p.x, p.y)
      stroke(c, color + (j === 0 ? (item.hot ? 'e9' : '9a') : '25'), j === 0 ? 1.3 : 0.6)
    }
    if (item.pulse >= 0) {
      const u = item.s.status === 'done' ? 1 - item.pulse : item.pulse,
        v = 1 - u
      const x = x0 + l * (0.96 * v * v * u + 1.8 * v * u * u + u * u * u)
      const y = y0 * v ** 3 + 3 * v * v * u * (y0 + m1) + 3 * v * u * u * (p.y + m2) + p.y * u ** 3
      glow(c, x, y, 21, color, 1)
      glow(c, x, y, 5, '#ffffff', 1)
    }
  }
  c.globalCompositeOperation = 'source-over'
  // Orthographic rotation of many individually clipped engraved sectors.
  const fill = c.createLinearGradient(left, 0, left + drum, 0)
  fill.addColorStop(0, '#0c2d31')
  fill.addColorStop(0.14, '#101c22')
  fill.addColorStop(0.58, '#0a161c')
  fill.addColorStop(0.93, '#113439')
  fill.addColorStop(1, '#22655e')
  arc(c, R + drum / 2, fill, drum, -1, 1, cx, cy)
  c.save()
  c.translate(cx, cy)
  const count = clamp(Math.round((turn * R) / 112), 32, 112)
  const step = turn / count
  const advance = rotation * 0.27 + t * 0.128
  for (let i = 0; i < count; i++) {
    const a = (i * step + advance) % turn
    if (cos(a) < 0.76) continue
    const item = items.length ? items[i % items.length] : null
    const s = item?.s
    const bright = item?.hot || (item?.pulse ?? -1) >= 0
    const rowHeight = step * R * 0.91
    const mid = R + drum * 0.5
    c.save()
    c.rotate(a)
    arc(c, mid, bright ? '#154744' : '#102428', drum * 0.91, -step * 0.475, step * 0.475)
    arc(c, mid, bright ? '#195d54' : '#0d1e24', drum * 0.84, -step * 0.437, step * 0.437)
    const u = R + drum * 0.113,
      q = drum * 0.776
    const top = -rowHeight * 0.39
    label(
      c,
      s ? String(s.label || s.kind).toUpperCase() : 'HERMES',
      u,
      top,
      k * 10.8,
      bright ? '#afffec' : '#91c8ca',
      'left',
      q * 0.67,
      600,
    )
    label(c, s?.caption || '', u + q, top, k * 9.6, '#99b8b8', 'right', q * 0.32)
    const row = s ? tag(s, data.masked) : 'GATEWAY'
    label(c, row, u, top + rowHeight * 0.186, k * 10, '#f0fff9', 'left', q)
    // Etched pixels, not generated text or performance readings.
    const bitWidth = (q * 0.51) / 19
    for (let line = 0; line < 6; line++) {
      const by = rowHeight * (0.009 + 0.057 * line)
      c.fillStyle = line === 1 || line === 4 ? '#85c4c1' : '#c1e2d6'
      c.fillRect(u, by, q * (0.12 + ((i * 3 + line * 5) % 11) * 0.018), rowHeight * 0.024)
      c.fillRect(u + q * 0.36, by, q * 0.052, rowHeight * 0.024)
      for (let bit = 0; bit < 19; bit++) {
        const glyph = row.charCodeAt((bit + line * 2) % row.length) || 0
        if ((glyph >> (bit % 11)) & 1)
          c.fillRect(u + q * 0.49 + bitWidth * bit, by, bitWidth * 0.68, rowHeight * 0.029)
      }
    }
    if (s)
      marks.push({
        x: cx + mid * cos(a),
        y: cy + mid * sin(a),
        dx: q * 0.48,
        dy: rowHeight * 0.41,
        index: s.index,
        title: row,
      })
    c.restore()
  }
  for (const edge of [R, R + drum]) {
    const sign = edge === R ? 1 : -1
    arc(c, edge, '#b9fff6', 1.35, -1, 1)
    arc(c, edge + sign * 4, '#277f79', 3, -1, 1)
    arc(c, edge + sign * 9, '#83fce0', 0.75, -1, 1)
    for (let j = -95; j < 95; j++) {
      const a = (j + ((advance * 15) % 1)) * 0.006
      arc(c, edge + sign * 6, j % 7 ? '#a2eee4' : '#fcffff', j % 7 ? 2.5 : 6, a, a + 0.0028)
    }
  }
  c.restore()
  c.globalCompositeOperation = 'lighter'
  for (const p of ports) {
    glow(c, p.x, p.y, 52, cyan, p.active ? 0.83 : 0.33)
    glow(c, p.x, p.y, 16, '#ebfffc', 0.83)
    arc(c, 10, ink, 1.1, 0, turn, p.x, p.y)
    arc(c, 15, cyan, 1.5, t, t + 4.5, p.x, p.y)
    const dx = seam(p.y, drum)
    glow(c, dx, p.y, 48, cyan, p.active ? 0.65 : 0.18)
    if (p.inputs.some((i) => i.pulse >= 0)) {
      c.beginPath()
      c.moveTo(p.x, p.y)
      c.bezierCurveTo(dx, p.y, w - 80, p.y + sin(t * 2.3) * 56, w, p.y + (p.y - H) * 0.37)
      stroke(c, '#81f9dece', 1.5)
    }
  }
  c.globalCompositeOperation = 'source-over'
  if (!items.length) label(c, '等待可见任务', cardX + 5, H, 12, '#a2c6c1')
  for (const { s, y, hot, pulse } of items) {
    const color = s.status === 'error' ? '#ff7389' : hot ? cyan : '#85dacf'
    const height = min(54, body * 0.84)
    c.fillStyle = hot ? '#0c3b39' : '#08191dea'
    c.fillRect(cardX, y - height / 2, cardW, height)
    c.strokeStyle = color + (pulse >= 0 ? 'db' : '70')
    c.lineWidth = 1
    c.strokeRect(cardX, y - height / 2, cardW, height)
    c.fillStyle = color
    c.fillRect(cardX, y - height / 2, 2.6, height)
    const showMeta = height >= 32
    const space = cardW - 17
    const title = tag(s, data.masked)
    label(
      c,
      title,
      cardX + 9,
      y - (showMeta ? height * 0.16 : 0),
      clamp(k * 12, 10, 14),
      ink,
      'left',
      space,
      600,
    )
    if (showMeta)
      label(
        c,
        (s.label || s.kind) + '  /  ' + (s.caption || ''),
        cardX + 9,
        y + height * 0.21,
        k * 10,
        color,
        'left',
        space,
      )
    glow(c, portX, y, 11, color, 0.62)
    c.fillStyle = ink
    c.fillRect(portX - 2, y - 2, 4, 4)
    marks.push({ x: cardX + cardW / 2, y, dx: cardW / 2, dy: height / 2, index: s.index, title })
  }
  c.restore()
}
export function createDispatch(host, inspect) {
  return view(host, inspect, drawDispatch, '调度中心')
}
