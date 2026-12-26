// The globe rotates while telemetry is fresh. Its two impulses come exclusively
// from a new gateway acknowledgement and an increase in observed event count.
const turn = Math.PI * 2
const wing = new Path2D('M1 4h35L23 29H12l4.2-8h5l2.1-4H9L5.4 11h21l1.2-2.3H4z')
const surface = []
for (let band = 1; band < 23; band++) {
  const lat = (Math.PI * band) / 23
  const radius = Math.sin(lat)
  const count = Math.round(56 * radius)
  for (let i = 0; i < count; i++) {
    const lng = (turn * (i + 0.5 * (band % 2))) / count
    surface.push([radius * Math.cos(lng), Math.cos(lat), radius * Math.sin(lng), band % 5 === 0])
  }
}

export function mountCore(canvas) {
  const ctx = canvas.getContext('2d')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let lastBeat = 0,
    eventCount,
    connected = false,
    busy = false
  let impulse = -Infinity,
    burst = -Infinity,
    period = 960
  let request = 0,
    lastDraw = 0,
    phase = 0

  function ring(radius, line, color, start = 0, sweep = turn) {
    ctx.beginPath()
    ctx.arc(0, 0, radius, start, start + sweep)
    ctx.strokeStyle = color
    ctx.lineWidth = line
    ctx.stroke()
  }

  function glow(radius, inner, outer) {
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
    gradient.addColorStop(0, inner)
    gradient.addColorStop(0.68, outer)
    gradient.addColorStop(1, 'rgba(0,99,255,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius)
  }

  // Project a tilted sphere. The distant hemisphere is dimmer, and the rim
  // builds up from overlapping points without a shadow filter per particle.
  function globe(power) {
    const s = Math.sin(phase),
      c = Math.cos(phase)
    const tilt = 0.36 + 0.12 * Math.sin(phase * 0.73)
    const st = Math.sin(tilt),
      ct = Math.cos(tilt)
    const base = ctx.globalAlpha
    ctx.rotate(-0.34)
    for (const [a, b, d, accent] of surface) {
      const x = a * c - d * s,
        z = d * c + a * s
      const y = b * ct - z * st,
        front = b * st + z * ct
      const scale = (75 + power * 2.8) / (1 - front * 0.16)
      const px = x * scale,
        py = y * scale
      if (px * px + py * py < 37 * 37) continue
      const light = Math.max(0, front)
      const size = 0.92 + light + (accent ? 0.45 : 0)
      ctx.globalAlpha = base * Math.min(1, 0.22 + 0.62 * light + (accent ? 0.15 : 0) + power * 0.18)
      ctx.fillStyle = front < 0 ? '#477ce4' : accent ? '#c1ffff' : '#37d9ff'
      ctx.fillRect(px - size / 2, py - size / 2, size, size)
    }
    ctx.rotate(0.34)
    ctx.globalAlpha = base
  }

  function orbit(angle, offset, color) {
    ctx.save()
    ctx.rotate(angle)
    ctx.scale(1, 0.52)
    ring(93, 1.15, '#59cdff42')
    ring(93, 1.8, color, offset - 0.8, 0.8)
    ctx.scale(1, 1 / 0.52)
    ctx.translate(93 * Math.cos(offset), 93 * 0.52 * Math.sin(offset))
    glow(10, '#eaffff', '#00c4ff38')
    ctx.fillStyle = '#ecffff'
    ctx.beginPath()
    ctx.arc(0, 0, 1.9, 0, turn)
    ctx.fill()
    ctx.restore()
  }

  function draw(now) {
    request = 0
    const fresh = connected && lastBeat > 0 && Date.now() - lastBeat < 5200
    const elapsed = now - lastDraw
    if (fresh && !reduced.matches && canvas.isConnected && canvas.clientWidth)
      request = requestAnimationFrame(draw)
    if (fresh && elapsed < 29 && request) return
    lastDraw = now
    const width = canvas.clientWidth,
      height = canvas.clientHeight
    if (!width || !height) return
    const dpr = Math.min(devicePixelRatio || 1, 3)
    const w = Math.round(width * dpr),
      h = Math.round(height * dpr)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    const k = Math.min(w, h) / 240
    ctx.setTransform(k, 0, 0, k, w / 2, h / 2)
    ctx.clearRect(-120, -120, 240, 240)
    const age = Math.min(1, Math.max(0, (now - impulse) / period))
    const wave = fresh && !reduced.matches ? (1 - age) ** 1.5 : 0
    const energy = fresh ? Math.max(0, 1 - (now - burst) / 520) : 0
    const power = wave + energy
    if (fresh && !reduced.matches) phase += Math.min(elapsed, 55) * (busy ? 0.00103 : 0.0005)
    ctx.globalAlpha = fresh ? 1 : 0.33
    glow(118, '#0c78b88e', busy ? '#046def67' : '#025db645')
    ring(98, 0.75, '#508ec669')
    ring(89, 0.65, '#2eacc2a6')
    ring(77, 0.9, '#5ac8ff8c')
    ctx.save()
    for (let i = 0; i < 120; i++) {
      const major = i % 10 === 0
      ctx.fillStyle = major ? '#b9ecff' : '#74bdff74'
      ctx.fillRect(-0.62, -105, major ? 1.5 : 1, major ? 6 : 2.6)
      ctx.rotate(turn / 120)
    }
    ctx.restore()
    for (let i = 0; i < 4; i++) {
      const a = (i * turn) / 4
      ring(109, 1.8, '#59ddef99', a - 0.16, 0.32)
      ring(93, 2.3, i % 2 ? '#428ffe' : '#50f2ed', a + phase * 0.6, 0.38)
      ring(93, 2.3, '#8cbafea6', a + phase * 0.6 + 0.43, 0.055)
    }
    globe(power)
    orbit(-0.54, phase * 1.7, '#6bdeff')
    orbit(0.83, 2.36 - phase * 1.29, '#448eff')
    if (wave) {
      const radius = 32 + 84 * (1 - (1 - age) ** 2)
      ring(radius, 8 * wave, 'rgba(54,197,255,' + 0.25 * wave + ')')
      ring(radius, 1.65, 'rgba(163,255,255,' + (1 - age) + ')')
    }
    ctx.fillStyle = '#06172f'
    ctx.beginPath()
    ctx.arc(0, 0, 35, 0, turn)
    ctx.fill()
    glow(45, '#0c609a', '#0e3768')
    ring(34.5, 1.25, '#59dfff')
    ring(38, 1.2, '#44dfff6b')
    ctx.save()
    ctx.scale(1.13, 1.13)
    ctx.translate(-18.5, -16.5)
    const fill = ctx.createLinearGradient(0, 5, 2, 29)
    fill.addColorStop(0, '#f6ffff')
    fill.addColorStop(1, '#5cf7ff')
    ctx.shadowColor = '#00dfff'
    ctx.shadowBlur = k * (5 + 11 * power)
    ctx.fillStyle = fill
    ctx.fill(wing)
    ctx.restore()
  }

  function setSignal({ online, at, rtt, busy: active, events }) {
    connected = Boolean(online)
    busy = Boolean(active)
    if (connected && at && at !== lastBeat) {
      lastBeat = at
      period = 850 + Math.min(220, Math.max(0, rtt || 0))
      impulse = performance.now() - Math.max(0, Date.now() - at)
    }
    if (connected && eventCount !== undefined && events > eventCount) burst = performance.now()
    eventCount = events
    if (!request) draw(performance.now())
  }

  draw(performance.now())
  return setSignal
}
// The longitudinal angle fixes which hemisphere a strand is on. Nearby
// latitudes bend together, so a flowing ribbon keeps its depth as it turns.
const { cos, sin, PI } = Math
const bands = [
  ['#40edff', -0.39, -0.28],
  ['#357bff', 0.65, 0.53],
  ['#9070ff', 1.19, -0.64],
  ['#2aaaff', 2.21, 0.22],
  ['#64fff3', 2.94, -0.06],
]
const points = Array.from({ length: 840 }, (_, i) => {
  const y = (i + 0.5) / 420 - 1
  const a = i * 2.399963 + 0.06 * sin(i * 3.1)
  const r = Math.sqrt(1 - y * y)
  return [r * cos(a), y, r * sin(a), (i * 17.31) % 1]
})
const angles = Array.from({ length: 53 }, (_, i) => {
  const a = (PI * i) / 52
  return [a, cos(a), sin(a)]
})

function halo(c, x, y, radius, stops) {
  const light = c.createRadialGradient(x, y, 0, x, y, radius)
  for (const [offset, color] of stops) light.addColorStop(offset, color)
  c.fillStyle = light
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

function ribbons(c, t, side, light) {
  bands.forEach(([color, tilt, offset], index) => {
    c.save()
    c.rotate(tilt + 0.21 * sin(t * 0.42 + index))
    c.strokeStyle = color
    const phase = index * 3.5 + t * (index % 2 ? -0.74 : 0.91)
    const count = side > 0 ? 3 : 1
    for (let strand = -count; strand <= count; strand++) {
      c.beginPath()
      for (const [theta, u, v] of angles) {
        const a = side * theta
        const spread = strand * (0.036 + 0.025 * sin(2 * a + phase))
        const lat = offset + spread + 0.48 * sin(2 * a + phase) + 0.13 * sin(5 * a - t + index)
        const r = 97 + 2.8 * sin(4 * a + phase + strand * 0.27)
        const cross = cos(lat)
        const perspective = r / (1.01 - 0.13 * side * cross * v)
        c.lineTo(perspective * cross * u, perspective * sin(lat))
      }
      c.lineWidth = strand === 0 ? 1.05 : 0.55
      c.globalAlpha = light * (strand === 0 ? 0.76 : 0.36 - 0.052 * Math.abs(strand))
      c.stroke()
      if (!strand && side > 0) {
        c.lineWidth = 5
        c.globalAlpha = 0.073 * light
        c.stroke()
      }
    }
    c.restore()
  })
}

function dust(c, t, light) {
  const ca = cos(t),
    sa = sin(t)
  const tx = 0.28 + sin(t * 0.71) * 0.25
  const ct = cos(tx),
    st = sin(tx)
  c.save()
  c.rotate(-0.48)
  c.fillStyle = '#9bf6ff'
  for (const [x, y, z, seed] of points) {
    const depth = z * ca - x * sa
    const front = depth * ct + y * st
    const scale = (85 + 14 * seed) / (1 - front * 0.13)
    const glint = Math.max(0, sin(seed * 81 + t * 4.6))
    const size = 0.66 + 0.48 * front + 0.75 * glint ** 6
    c.globalAlpha = light * (0.29 + 0.22 * front + 0.34 * glint)
    c.fillRect(scale * (x * ca + z * sa), scale * (y * ct - depth * st), size, size)
  }
  c.restore()
}

export function drawNucleus(ctx, x, y, r, t, energy, pulse, online) {
  if (r <= 0) return
  const c = ctx
  const light = online ? 0.78 + 0.2 * energy + 0.12 * pulse : 0.24
  const phase = online ? t : 0
  c.save()
  c.translate(x, y)
  c.scale(r / 100, r / 100)
  c.setLineDash([])
  c.lineJoin = 'round'
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = light
  halo(c, 0, 0, 155, [
    [0, '#00368b38'],
    [0.48, '#105cff24'],
    [0.605, '#008aff55'],
    [0.639, '#1bbaff91'],
    [0.657, '#1578ff4a'],
    [0.78, '#295cf51f'],
    [1, '#0031ff00'],
  ])
  ribbons(c, phase, -1, light * 0.38)
  c.globalAlpha = light
  halo(c, 30, 44, 76, [
    [0, '#6138ff72'],
    [1, '#300c9900'],
  ])
  halo(c, -36, -48, 67, [
    [0, '#00bfff6b'],
    [1, '#0055ee00'],
  ])
  ribbons(c, phase, 1, light)
  dust(c, phase * 0.72, light)
  c.globalAlpha = light
  const size = 56 + 9 * pulse + 3 * sin(phase * 1.8)
  halo(c, -3, -3, size, [
    [0, '#f2ffff'],
    [0.09, '#9effff'],
    [0.19, '#22caffd6'],
    [0.38, '#008aff90'],
    [0.68, '#2054ff44'],
    [1, '#2300ff00'],
  ])
  c.restore()
}

// Orbiting points are a visual arrangement of the selected task. Only the
// labelled satellites represent delegates. Dust and trails carry no counts.
export function mountSwarm(host, inspect) {
  const canvas = host.querySelector('canvas'),
    ctx = canvas.getContext('2d')
  const layer = host.querySelector('.orbit-labels')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const tau = Math.PI * 2,
    clamp = (x, min, max) => Math.max(min, Math.min(max, x))
  const statusColor = {
    done: '#5ee9c5',
    error: '#ff8b8d',
    queued: '#f6c476',
    waiting: '#ffc680',
    running: '#80deff',
  }
  let width = 0,
    height = 0,
    ratio = 1,
    dirty = true,
    frame = 0,
    last = 0,
    t = 0,
    phase = 0,
    spin = 1
  let tilt = 0.52,
    yaw = -0.13,
    drag,
    hover = '',
    chosen = '',
    session = '',
    agents = [],
    tools = [],
    signals = []
  let latestBeat = 0,
    connected = false,
    active = false,
    blink = -1000,
    burst = -1000
  let muted = reduced.matches,
    suspended = false,
    seen = new Map()
  // Fixed seed keeps the same stars and trails in place between gateway updates.
  let seed = 81721
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const stars = Array.from({ length: 660 }, () => [rand(), rand(), rand() ** 4, rand() * tau])
  const dust = Array.from({ length: 1740 }, (_, i) => {
    const band = [0.63, 0.68, 0.89, 1.14, 1.17][i % 5]
    return [rand() * tau, band + (rand() - 0.5) * rand() ** 2 * 0.14, (rand() - 0.5) * 0.045, rand(), i % 5]
  })
  const glowMap = new Map()
  function glow(x, y, r, color, alpha = 1) {
    if (!glowMap.has(color)) {
      const c = document.createElement('canvas')
      c.width = c.height = 100
      const b = c.getContext('2d'),
        grad = b.createRadialGradient(50, 50, 0, 50, 50, 50)
      grad.addColorStop(0, color)
      grad.addColorStop(0.3, color + '66')
      grad.addColorStop(1, color + '00')
      b.fillStyle = grad
      b.fillRect(0, 0, 100, 100)
      glowMap.set(color, c)
    }
    ctx.globalAlpha = alpha
    ctx.drawImage(glowMap.get(color), x - r, y - r, 2 * r, 2 * r)
    ctx.globalAlpha = 1
  }
  function dot(x, y, r, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    ctx.fill()
  }
  function path(color, weight = 1) {
    ctx.strokeStyle = color
    ctx.lineWidth = weight
    ctx.stroke()
  }
  function dimensions() {
    width = host.clientWidth
    height = host.clientHeight
    ratio = Math.min(2, devicePixelRatio || 1)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    dirty = false
  }
  function createBadge(id) {
    const b = document.createElement('button')
    b.className = 'orbit-tag'
    b.innerHTML = '<span class="orbit-id"></span><strong></strong><small></small>'
    b.onmouseenter = () => {
      hover = id
    }
    b.onmouseleave = () => {
      if (hover === id) hover = ''
    }
    b.onfocus = () => {
      hover = id
    }
    b.onblur = () => {
      if (hover === id) hover = ''
    }
    layer.append(b)
    return b
  }
  function update(data) {
    suspended = data.suspended
    active = data.active
    chosen = data.chosen
    const reset = session !== data.key || data.rewind
    if (reset) {
      layer.replaceChildren()
      seen.clear()
      agents = []
      signals = []
      session = data.key
      hover = ''
    }
    const old = new Map(agents.map((a) => [a.id, a]))
    const next = new Map()
    tools = data.tools
    agents = data.agents.map((a, i) => {
      const prior = old.get(a.id)
      old.delete(a.id)
      const tag = prior?.tag || createBadge(a.id)
      tag.style.setProperty('--tint', a.color)
      tag.style.setProperty('--status', statusColor[a.status] || '#98abbe')
      tag.classList.toggle('marked', chosen === a.id)
      tag.children[0].textContent = 'A' + String(i + 1).padStart(2, '0')
      tag.children[1].textContent = a.name
      tag.children[2].textContent = a.caption
      tag.title = a.name + '  ·  ' + a.caption
      tag.onclick = () => inspect(a.index)
      return { ...a, tag }
    })
    for (const entry of old.values()) entry.tag.remove()
    if (!agents.some((a) => a.id === hover)) hover = ''
    for (const e of data.steps) {
      if (!reset && data.animate && seen.get(e.id) !== e.stamp && !reduced.matches) {
        signals.push({ id: e.id, color: e.color, back: e.back, start: t })
        burst = t
      }
      next.set(e.id, e.stamp)
    }
    seen = next
    signals = signals.slice(-20)
    request()
  }
  function heartbeat(online, at) {
    if (at !== latestBeat && online) blink = t
    latestBeat = at
    connected = online
    request()
  }
  function request() {
    if (!frame && !host.hidden && !document.hidden) frame = requestAnimationFrame(render)
  }
  function render(now) {
    frame = 0
    if (host.hidden || document.hidden) return
    const fresh = connected && latestBeat > 0 && Date.now() - latestBeat < 5300
    const moving = fresh && !muted && !suspended && !drag
    if (moving || (!reduced.matches && fresh && !suspended && signals.length)) request()
    const dt = clamp((now - last) / 1000, 0, 0.065)
    if (dt < 0.026 && frame && !dirty) return
    last = now
    if (dirty || canvas.clientWidth !== width) dimensions()
    if (!width || !height) return
    if (!suspended) t += dt
    if (moving) phase += dt * spin * (hover ? 0.06 : 1) * (active ? 0.43 : 0.245)
    if (!fresh || suspended) signals = []
    const cx = width / 2,
      cy = height / 2 - 2
    const flatten = clamp(tilt, 0.25, 0.94)
    const angle = yaw + 0.03 * Math.sin(phase * 0.84)
    const sin = Math.sin(angle),
      cos = Math.cos(angle)
    const ry = Math.hypot(sin, flatten * cos)
    const rx = Math.hypot(cos, flatten * sin)
    const R = Math.min((width * 0.414) / rx, (height * 0.379) / ry, width * 0.49, height * 0.766)
    const r = Math.min(R * 0.32, height * 0.234)
    const energy = fresh ? clamp((active ? 0.49 : 0.1) + 0.51 * Math.exp(-3 * (t - burst)), 0, 1) : 0
    const pulse = fresh && !reduced.matches ? Math.exp(-3.5 * (t - blink)) : 0
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    ctx.save()
    // Orthographic camera; local Y is the normal of the orbital plane.
    function project(a, radius = 1, alt = 0) {
      const x = Math.cos(a) * radius,
        z = Math.sin(a) * radius
      const depth = z * Math.sqrt(1 - flatten * flatten) + alt * flatten
      const y = z * flatten - alt * Math.sqrt(1 - flatten * flatten)
      return { x: cx + R * (x * cos - y * sin), y: cy + R * (x * sin + y * cos), z: depth }
    }
    const el = (scale, stroke, line = 1, dashes = []) => {
      ctx.setLineDash(dashes)
      ctx.beginPath()
      ctx.ellipse(cx, cy, R * scale, R * scale * flatten, angle, 0, tau)
      path(stroke, line)
      ctx.setLineDash([])
    }
    const arc = (scale, start, span, color, w = 1) => {
      ctx.beginPath()
      ctx.ellipse(cx, cy, R * scale, R * scale * flatten, angle, start, start + span)
      path(color, w)
    }
    ctx.globalCompositeOperation = 'lighter'
    for (const [sx, sy, mag, offset] of stars) {
      const x = sx * width,
        y = sy * height
      ctx.globalAlpha = (0.16 + mag * 0.44) * (0.79 + 0.2 * Math.sin(phase * 4 + offset))
      ctx.fillStyle = '#a9d3ff'
      ctx.fillRect(x, y, 0.65 + mag, 0.65 + mag)
      if (mag > 0.95) glow(x, y, 5, '#69b6ff', 0.3)
    }
    ctx.globalAlpha = 1
    glow(cx, cy, R * 1.2, '#123d8d', 0.44)
    glow(cx, cy, R * 0.7, '#006bd3', 0.23 + energy * 0.14)
    // Registration marks and the small calibrated tracks never impersonate jobs.
    el(1.24, '#4ca8ff24', 0.7)
    el(1.19, '#6fbfff59', 0.9, [1, 4])
    el(1.105, '#4385cc42', 1)
    el(0.975, '#5d9eff55', 0.8)
    el(0.865, '#4a9cff24', 1, [4, 5])
    el(0.68, '#53cfff40', 0.85)
    el(0.655, '#60dadf48', 1, [1, 5])
    el(0.555, '#4cafff38', 0.8)
    for (let i = 0; i < 108; i++) {
      const a = (i * tau) / 108 + phase * 0.08
      const p = project(a, 1.2),
        q = project(a, i % 9 ? 1.214 : 1.249)
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(q.x, q.y)
      path(i % 9 ? '#5794bf49' : '#8ddcffaa', i % 9 ? 0.7 : 1.3)
    }
    for (let i = 0; i < 4; i++) {
      const a = phase * 0.74 + (i * Math.PI) / 2,
        b = -phase * 0.5 + (i * Math.PI) / 2
      arc(1.106, a, 0.67, '#5487e5aa', 1.4)
      arc(1.106, a + 0.69, 0.065, '#b9efff', 2)
      arc(0.665, b, 0.25, '#44d8ffbb', 1.4)
      arc(1.191, b, 0.28, '#7b86ff88', 2.4)
    }
    const dustColors = ['#71d8ff', '#6da7ff', '#b3ddff', '#4e8bbe', '#ab9ff7']
    function field(front) {
      for (const [a, b, h, v, k] of dust) {
        const p = project(a + (phase * (k < 2 ? -0.85 : 0.47)) / (b * b), b, h * Math.sin(a * 7 + phase))
        if (p.z >= 0 !== front) continue
        const size = (0.58 + v ** 3 * 1.24) * (1 + 0.24 * p.z)
        ctx.globalAlpha = (0.2 + 0.68 * v ** 2) * (front ? 1 : 0.56)
        ctx.fillStyle = dustColors[k]
        ctx.fillRect(p.x, p.y, size, size)
      }
      ctx.globalAlpha = 1
    }
    field(false)
    // A separate illuminated trace for each actual tool invocation.
    const anchors = new Map()
    for (const [i, tool] of tools.entries()) {
      const a = -phase * 1.32 + (i * tau) / tools.length + 0.48
      const p = project(a, 0.716)
      anchors.set(tool.id, p)
      const tint = tool.status === 'error' ? '#ff6985' : tool.color
      arc(0.716, a, 0.18, tint + '77', 1.7)
      glow(p.x, p.y, 12, tint, 0.72)
      dot(p.x, p.y, 2.15, '#f2fdff')
    }
    const positions = agents.map((agent, i) => {
      const a = phase + ((i + 0.08) * tau) / agents.length
      const p = project(a, 0.982, 0.018 * Math.sin(phase + i * 1.7))
      anchors.set(agent.id, p)
      return { agent, p, a }
    })
    function satellite({ agent, p, a }) {
      const focus = hover === agent.id || chosen === agent.id
      const color = agent.status === 'error' ? '#ff687d' : agent.color
      const size = (1 + 0.15 * p.z) * (focus ? 1.26 : 1)
      const alive = agent.status === 'running'
      // Swarm trails thin out behind the delegate; points are part of its glyph.
      const length = Math.min((tau / agents.length) * 0.73, alive ? 1.12 : 0.79)
      const count = Math.floor(Math.min(135, 1000 / agents.length))
      for (let j = 0; j < count; j++) {
        const u = (j + 1) / count
        const path = a - length * u
        const w = 0.011 + 0.028 * u
        const pt = project(
          path,
          0.982 + w * Math.sin(j * 7.5 + phase * 4),
          w * 1.3 * Math.cos(j * 4.1 - phase * 5),
        )
        ctx.globalAlpha = (1 - u) ** 1.2 * (alive ? 1 : 0.82)
        dot(pt.x, pt.y, size * (0.52 + 1.15 * (1 - u)), color)
      }
      ctx.globalAlpha = 1
      for (let j = 0; j < 7; j++)
        arc(
          0.982,
          a - (length * (j + 1)) / 7,
          length / 7,
          color + ['fa', 'cd', '96', '69', '45', '28', '10'][j],
          (2.4 - j * 0.28) * size,
        )
      glow(p.x, p.y, (alive ? 43 : 30) * size, color, 0.85)
      glow(p.x, p.y, 11 * size, color, 0.98)
      dot(p.x, p.y, 4.5 * size, '#f8ffff')
      ctx.beginPath()
      ctx.arc(p.x, p.y, (alive ? 12 + pulse * 5 : 9) * size, 0, tau)
      path(color + 'ca', 1.25)
      if (alive || focus) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, 16 * size, phase * 3, phase * 3 + 4)
        path(color + 'bc', 1.6)
      }
    }
    positions.filter((s) => s.p.z < 0).forEach(satellite)
    ctx.globalCompositeOperation = 'source-over'
    drawNucleus(ctx, cx, cy, r, phase * 3.6, energy, pulse, !!fresh)
    ctx.globalCompositeOperation = 'lighter'
    field(true)
    positions.filter((s) => s.p.z >= 0).forEach(satellite)
    signals = signals.filter((s) => t - s.start < 1.08)
    for (const s of signals) {
      let end = anchors.get(s.id)
      if (!end) {
        const radius = r * (1.04 + (t - s.start) * 1.13)
        ctx.beginPath()
        ctx.arc(cx, cy, radius, 0, tau)
        ctx.globalAlpha = Math.max(0, 0.7 - 0.7 * (t - s.start))
        path(s.color, 1.45)
        ctx.globalAlpha = 1
        continue
      }
      const u = Math.min(1, (t - s.start) / 1.08)
      const v = s.back ? 1 - u : u
      const px = cx + (end.x - cx) * v,
        py = cy + (end.y - cy) * v - Math.sin(v * Math.PI) * R * 0.1
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.quadraticCurveTo((cx + end.x) * 0.5, (cy + end.y) * 0.5 - R * 0.2, end.x, end.y)
      path(s.color + '82', 1.5)
      glow(px, py, 21, s.color, 1)
      dot(px, py, 3.25, '#fff')
    }
    ctx.globalCompositeOperation = 'source-over'
    // Resolve labels in screen space; the selected satellite remains in its real orbit.
    const occupied = [],
      compact = width < 600 || agents.length > 6
    host.classList.toggle('dense', compact)
    for (const { agent, p } of positions) {
      const b = agent.tag
      const w = compact ? 55 : 143,
        h = compact ? 26 : 44
      // Labels move continuously with the orbit instead of jumping at its axes.
      // Prefer a clear line above the satellite, then check other badge and star bounds.
      const tx = clamp(p.x + 0.21 * (p.x - cx), w / 2 + 10, width - w / 2 - 10)
      const d = h / 2 + 20
      const positionsY = [-d, d, -d - h - 9, d + h + 9, -d - 2 * h - 18, d + 2 * h + 18]
      let ty
      for (const step of positionsY) {
        ty = clamp(p.y + step, h / 2 + 45, height - h / 2 - 64)
        const covers = (x, y, r) => Math.abs(x - tx) < w / 2 + r && Math.abs(y - ty) < h / 2 + r
        if (occupied.some(([x, y]) => Math.abs(x - tx) < w + 5 && Math.abs(y - ty) < h + 6)) continue
        if (positions.some(({ p: q }) => covers(q.x, q.y, 14))) continue
        if (covers(cx, cy, r * 0.73)) continue
        break
      }
      occupied.push([tx, ty])
      b.style.transform = 'translate3d(' + Math.round(tx - w / 2) + 'px,' + Math.round(ty - h / 2) + 'px,0)'
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(tx, ty)
      path(agent.color + '9f', 0.95)
    }
    ctx.restore()
  }
  function pauseMotion() {
    host.querySelector('#rotate').setAttribute('aria-pressed', String(!muted))
    host.querySelector('#rotate').title = muted ? '继续自转' : '暂停自转'
    host.querySelector('#rotate span').textContent = muted ? '继续自转' : '暂停自转'
    request()
  }
  host.querySelector('#rotate').onclick = () => {
    muted = !muted
    pauseMotion()
  }
  host.querySelector('#recenter').onclick = () => {
    tilt = 0.52
    yaw = -0.13
    phase = 0
    request()
  }
  host.querySelector('#spin').onclick = (e) => {
    spin = spin === 1 ? 2 : spin === 2 ? 0.5 : 1
    e.currentTarget.textContent = spin + '×'
    request()
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    drag = { x: e.clientX, y: e.clientY, tilt, phase }
    canvas.setPointerCapture(e.pointerId)
    canvas.classList.add('grab')
  }
  canvas.onpointermove = (e) => {
    if (!drag) return
    phase = drag.phase + (e.clientX - drag.x) * 0.009
    tilt = clamp(drag.tilt + (e.clientY - drag.y) * 0.0027, 0.25, 0.94)
    request()
  }
  canvas.onlostpointercapture = canvas.onpointercancel = () => {
    drag = null
    canvas.classList.remove('grab')
    request()
  }
  document.addEventListener('visibilitychange', request)
  new ResizeObserver(() => {
    dirty = true
    request()
  }).observe(host)
  pauseMotion()
  return { update, heartbeat }
}
