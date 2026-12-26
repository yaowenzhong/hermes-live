// The three analytic projections share the camera, time base and pick handling.
// Dots in a glyph are texture. Only gateways, roles and steps are interactive.
const tau = Math.PI * 2
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const mix = (x, y, t) => x + (y - x) * t
const family = '"SFMono-Regular",Consolas,"PingFang SC",monospace'
function makeCloud(n) {
  let seed = 9223
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32
  return Array.from({ length: n }, (_, i) => [rand(), rand(), rand(), rand(), rand(), i])
}
function rules(ctx, w, h, tone) {
  ctx.beginPath()
  for (let x = 24; x < w; x += 52) {
    ctx.moveTo(x, 0)
    ctx.lineTo(x, h)
  }
  for (let y = 12; y < h; y += 52) {
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
  }
  ctx.strokeStyle = tone + '0b'
  ctx.stroke()
}
function field(host, inspect, kind) {
  const c = document.createElement('canvas')
  host.append(c)
  c.className = 'hl-field'
  c.setAttribute('aria-label', '拖动改变视角，选择亮点查看记录')
  const ctx = c.getContext('2d')
  const bank = makeCloud(3200),
    sprites = new Map()
  let data,
    paused = false,
    frame = 0,
    time = 0,
    last = 0,
    width,
    height,
    ratio,
    theta = 0,
    pitch = 0.24,
    drag,
    selected = null,
    hit = [],
    flare = 0,
    latest = -1,
    session
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const ball = bank.slice(0, 1950)
  const tint = kind === 'prism' ? '#b285ff' : kind === 'fusion' ? '#ffce6e' : '#59bcff'
  function resize() {
    width = host.clientWidth
    height = host.clientHeight
    ratio = Math.min(1.8, devicePixelRatio || 1)
    c.width = Math.round(width * ratio)
    c.height = Math.round(height * ratio)
    request()
  }
  function glow(x, y, r, col, power = 1) {
    if (!sprites.has(col)) {
      const off = document.createElement('canvas')
      off.width = off.height = 80
      const g = off.getContext('2d'),
        f = g.createRadialGradient(40, 40, 0, 40, 40, 40)
      for (const [a, v] of [
        [0, 'ff'],
        [0.2, '96'],
        [0.55, '31'],
        [1, '00'],
      ])
        f.addColorStop(a, col + v)
      g.fillStyle = f
      g.fillRect(0, 0, 80, 80)
      sprites.set(col, off)
    }
    ctx.globalAlpha = power
    ctx.drawImage(sprites.get(col), x - r, y - r, r * 2, r * 2)
    ctx.globalAlpha = 1
  }
  function stroke(color, weight = 1) {
    ctx.strokeStyle = color
    ctx.lineWidth = weight
    ctx.stroke()
  }
  function line(x, y, X, Y, col, weight = 1) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(X, Y)
    stroke(col, weight)
  }
  function point(x, y, r, col) {
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    ctx.fill()
  }
  function label(x, y, s, col = '#bac9d9', size = 11, align = 'left', max = width) {
    ctx.fillStyle = col
    ctx.font = '500 ' + size + 'px ' + family
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.fillText(s, x, y, max)
  }
  function ring(x, y, r, col) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    stroke(col)
  }
  function node(x, y, item, col, dx = 0, dy = 0) {
    const bright = selected === item.index || data.selected === item.index
    const pulse = latest === item.index ? flare : 0
    const r = bright ? 6 : 3.4
    glow(x, y, bright ? 31 : 18, col, 0.83)
    point(x, y, r, col)
    point(x, y, r * 0.6, '#ffffff')
    ring(x, y, r + 4, col + 'b8')
    if (pulse > 0)
      ring(
        x,
        y,
        r + 6 + 20 * (1 - pulse),
        col +
          Math.round(pulse * 204)
            .toString(16)
            .padStart(2, '0'),
      )
    hit.push({ x, y, i: item.index })
    if (dx || dy || bright) {
      const text = item.short.slice(0, 12)
      const w = Math.min(140, text.length * 11 + 25)
      const X = clamp(x + (dx || 15), 5, width - w - 5),
        Y = clamp(y + (dy || -25), 12, height - 13)
      line(x, y, X + w / 2, Y, col + '7d')
      ctx.fillStyle = '#070f1df5'
      ctx.fillRect(X, Y - 10, w, 20)
      ctx.strokeStyle = col + '82'
      ctx.lineWidth = 0.8
      ctx.strokeRect(X, Y - 10, w, 20)
      label(X + 7, Y, text, col, 10.5, 'left', w - 14)
      hit.push({ x: X + w / 2, y: Y, i: item.index, w })
    }
  }
  const cubic = (x1, x2, x3, x4, t) =>
    mix(mix(mix(x1, x2, t), mix(x2, x3, t), t), mix(mix(x2, x3, t), mix(x3, x4, t), t), t)
  function channel(s, x, y, u, v, color, rays = 9) {
    const k = x + (u - x) * 0.46
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(k, y, k, v, u, v)
    stroke(color + '82', 1.2)
    for (let j = 0; j < rays; j++) {
      const offset = (j - rays / 2) * 2.7
      const t =
        (((time * (0.19 + 0.07 * Math.sin(1.3 * j)) + bank[j + 11][0] + s.index * 0.19) % 1) + 1) % 1
      const X = cubic(x, k, k, u, t),
        Y = cubic(y, y + offset, v + offset, v, t)
      line(
        X,
        Y,
        cubic(x, k, k, u, t - 0.022),
        cubic(y, y + offset, v + offset, v, t - 0.022),
        color + '90',
        0.75,
      )
      point(X, Y, j % 4 === 0 ? 1.9 : 1, color)
    }
  }

  function fusion() {
    const w = width,
      h = height,
      r = Math.min(0.32 * w, 0.405 * h),
      x = w * 0.533,
      y = h * 0.505
    glow(x - r * 0.2, y, r * 1.55, '#71472a', 0.31)
    ring(x, y, r * 1.04, '#c3a47036')
    for (let i = 0; i < 80; i++) {
      const a = (i / 80) * tau + time * 0.1
      line(
        x + Math.cos(a) * r * 1.07,
        y + Math.sin(a) * r * 1.07,
        x + Math.cos(a) * r * 1.09,
        y + Math.sin(a) * r * 1.09,
        '#c8ac7955',
      )
    }
    const ports = data.tools.slice(-6),
      out = data.agents.length ? data.agents.slice(-7) : data.reply ? [data.reply] : []
    const wide = w > 520
    label(16, 19, 'IN / TOOLS', '#c2b69a', 10)
    label(w - 16, 19, 'OUT / ' + (data.agents.length ? 'AGENTS' : 'REPLY'), '#c2b69a', 10, 'right')
    for (const [side, items] of [
      [-1, ports],
      [1, out],
    ]) {
      items.forEach((s, k) => {
        const py = (h * (k + 1)) / (items.length + 1),
          px = side < 0 ? w * 0.095 : w * 0.918,
          dy = (py - y) * 0.78
        const tx = x + side * Math.sqrt(Math.max(0.2 * r * r, r * r - dy * dy)) * 0.73
        const col = s.status === 'error' ? '#ff6a88' : s.color
        if (side < 0) channel(s, px, py, tx, y + dy, col, 7)
        else channel(s, tx, y + dy, px, py, col, 7)
        node(px, py, s, col)
        if (wide)
          label(
            px,
            py - 19,
            (side < 0 ? s.name || s.label : s.short).slice(0, 13),
            col,
            10.5,
            'center',
            w * 0.16,
          )
      })
    }
    const a = theta + time * 0.53
    ctx.globalCompositeOperation = 'lighter'
    for (const [u, v, p, q, j] of ball) {
      const z = 2 * v - 1,
        m = Math.sqrt(1 - z * z)
      const lon = tau * u + a
      const X = m * Math.cos(lon),
        Z = m * Math.sin(lon),
        Y = z * Math.cos(pitch) - Z * Math.sin(pitch)
      const depth = (1 + Z * 0.13) * (0.6 + 0.4 * p)
      const px = x + r * X * depth,
        py = y + r * Y * depth
      const col = X < 0.1 ? (j > 0.3 ? '#ffca61' : '#ff9738') : '#b3ddff'
      const size = (0.44 + q ** 3 * 1.7) * (0.85 + 0.4 * Z)
      if (X < 0 && q > 0.23) line(x + r * 0.07, y + r * 0.12, px, py, col + '20', 0.51)
      ctx.globalAlpha = 0.32 + 0.61 * q
      ctx.fillStyle = col
      ctx.fillRect(px, py, size, size)
      if (q > 0.942) glow(px, py, size * 5, col, 0.65)
      if (X < 0 && j > 0.966) ring(px, py, 2 + p * 3, col + 'a5')
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    if (data.prompt) node(x + r * 0.07, y + r * 0.12, data.prompt, '#fff4ce', 7, 25)
  }
  function prism() {
    const w = width,
      h = height,
      x = w * 0.5,
      y = h * 0.5,
      r = Math.min(w * 0.32, h * 0.319)
    // At rest the aperture is a real circle. Only an explicit tilt changes projection.
    const ax = Math.cos((pitch - 0.24) * 0.75),
      az = 0.28
    const breathe = 0.425 + 0.019 * Math.sin(time * 2.1)
    const spin = time * 0.34 + theta
    const colors = [
      '#95ffa6',
      '#65f7ac',
      '#59e3df',
      '#57c6f8',
      '#94aaff',
      '#bc98ff',
      '#fa7bfa',
      '#fd72ac',
      '#ff8f7b',
      '#ffd45f',
      '#e1f871',
      '#95ffa6',
    ]
    function pos(a, v, b) {
      const d = Math.cos(a) * v,
        f = Math.sin(a) * v
      const X = d * ax + b * (1 - ax),
        Y = f + b * (1 - ax)
      return [x + r * (X * Math.cos(az) - Y * Math.sin(az)), y + r * (Y * Math.cos(az) + X * Math.sin(az))]
    }
    ctx.globalCompositeOperation = 'lighter'
    for (const [u, v, p, q, k] of bank) {
      const a = u * tau + spin
      const f = 0.5 + 0.5 * Math.sin(a * 7 + time * 1.5 + 1.5 * Math.sin(3 * a))
      const hue = colors[Math.floor(u * (colors.length - 1))]
      const base = breathe + v * 0.075
      const amp = 0.18 + p ** 1.55 * (0.38 + f * 0.4) * (1 + 0.11 * flare)
      const [sx, sy] = pos(a, base, (k - 0.5) * 0.18)
      const [ex, ey] = pos(a + 0.14 * Math.sin(2 * a + q), base + amp, (k - 0.5) * 0.93)
      const [cx, cy] = pos(a + 0.16 * Math.sin(3 * a + time + q * 0.6), base + amp * 0.62, (k - 0.5) * 0.98)
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.quadraticCurveTo(cx, cy, ex, ey)
      stroke(hue + (v > 0.88 ? '8e' : '2d'), 0.39 + q * 0.48)
      ctx.globalAlpha = 0.28 + 0.71 * p
      ctx.fillStyle = hue
      const size = 0.66 + 2.1 * q ** 3
      ctx.fillRect(ex, ey, size, size)
      if (q > 0.96) glow(ex, ey, 5, hue, 0.55)
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    // A traveling highlight follows the rim, independently of execution status.
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(az)
    ctx.scale(ax, 1)
    for (let j = 0; j < 3; j++) {
      const rad = r * (breathe - 0.012 - 0.044 * j)
      ring(0, 0, rad, ['#a9e0ff66', '#d7c9ff2e', '#ebd3ff19'][j])
      for (let k = 0; k < 5; k++) {
        const aa = (tau * k) / 5 + spin * (j === 1 ? -2 : 1.4)
        ctx.beginPath()
        ctx.arc(0, 0, rad, aa, aa + 0.2 + j * 0.027)
        stroke(colors[(k * 2 + j) % colors.length] + 'c3', 1.6)
      }
    }
    ctx.restore()
    const items = data.agents.length ? data.agents : data.tools
    for (const [i, s] of items.entries()) {
      const a = (tau * (i + 0.1)) / items.length + spin
      const [sx, sy] = pos(a, 0.47, 0),
        [ex, ey] = pos(a, 1.08, 0)
      line(sx, sy, ex, ey, s.color + '96', 1.25)
      node(ex, ey, s, s.color, items.length <= 7 ? (ex > x ? 9 : -79) : 0, items.length <= 7 ? -22 : 0)
    }
    for (let i = 0; i <= 8; i++) {
      const yy = 24 + ((h - 48) * i) / 8
      line(8, yy, 16, yy, '#8294a7')
      label(20, yy, String(i * 45) + '°', '#9babc2', 10)
    }
  }
  function matrix() {
    const w = width,
      h = height,
      x = w * 0.5,
      y = h * 0.5,
      r = Math.min(w * 0.295, h * 0.421)
    glow(x, y, r * 1.36, '#174871', 0.38)
    const a = theta + time * 0.46,
      cos = Math.cos(a),
      sin = Math.sin(a)
    const verts = []
    for (let i = 0; i < 1750; i++) {
      const [u, v, k, p, q] = bank[i],
        b = u * tau,
        l = Math.acos(2 * v - 1),
        d = 0.55 + k * 0.37 + 0.08 * Math.sin(b * 6 + time)
      const X = d * Math.sin(l) * Math.cos(b),
        Y = d * Math.sin(l) * Math.sin(b),
        Z = d * Math.cos(l)
      const px = X * cos - Z * sin,
        zz = X * sin + Z * cos,
        py = Y * Math.cos(pitch) + zz * Math.sin(pitch)
      const surfaceWave = 0.055 * Math.sin(8 * py + time * 1.74) + 0.07 * Math.cos(px * 8 - time * 1.29)
      const twist = 1 + surfaceWave
      const pulse = 0.5 + 0.5 * Math.sin(3.5 * time + 6 * py + 2 * px)
      const color = q > 0.68 ? '#ffcc62' : q > 0.4 ? '#c6f3ff' : '#89a9e2'
      const xx = x + px * r * twist,
        yy = y + py * r * twist
      verts.push([xx, yy, color])
      ctx.globalAlpha = 0.37 + zz * 0.24 + pulse * 0.28
      ctx.fillStyle = color
      ctx.fillRect(xx, yy, 1.16 + p, 1.16 + p)
      if (k > 0.93) glow(xx, yy, 5 + pulse * 7, color, 0.16 + 0.44 * pulse)
      if (k > 0.988 && p > 0.38) ring(xx, yy, 1.2 + pulse * 3, color + '7c')
    }
    ctx.globalAlpha = 1
    for (let i = 0; i < verts.length; i += 2) {
      const [px, py, col] = verts[i]
      for (let j = i + 1; j < Math.min(i + 25, verts.length); j++) {
        const [qx, qy] = verts[j]
        if ((qx - px) ** 2 + (qy - py) ** 2 < r * r * 0.11) line(px, py, qx, qy, col + '38', 0.51)
      }
    }
    const left = data.tools.slice(-7),
      right = data.agents.length ? data.agents.slice(-8) : data.reply ? [data.reply] : []
    for (const [dir, group] of [
      [-1, left],
      [1, right],
    ]) {
      const x0 = x + dir * w * 0.422,
        x1 = x + dir * w * 0.335
      const total = group.length
      for (let i = 0; i < total; i++) {
        const row = group[i],
          py = (h * (i + 1)) / (total + 1),
          ty = (h * (total - i)) / (total + 1)
        const col = row.status === 'error' ? '#ff636e' : row.color
        const [fx, fy] = verts[(i * 233 + (dir > 0 ? 39 : 91)) % verts.length]
        const from = dir < 0 ? [x0, py, fx, fy] : [fx, fy, x0, py]
        channel(row, ...from, col, 3)
        line(x1, py, x1, ty, col + '65')
        node(x0, py, row, col)
        label(x0, py - 19, row.short.slice(0, 10), col, 10, 'center', w * 0.14)
      }
      for (let i = 0; i < 34; i++)
        point(x1, (h * (i + 1)) / 35, i % 5 ? 0.9 : 1.9, i % 5 ? '#638bb360' : '#b0daf5a8')
    }
    ring(x, y, r * 1.04, '#4188c349')
    for (let k = 0; k < 3; k++) {
      const a = time * 0.32 + (k * tau) / 3
      ctx.beginPath()
      ctx.arc(x, y, r * 1.04, a, a + 0.68)
      stroke('#82c4f586', 1.3)
      const px = x + r * 1.04 * Math.cos(a + 0.68),
        py = y + r * 1.04 * Math.sin(a + 0.68)
      glow(px, py, 10, '#73c7ff', 0.5)
      point(px, py, 1.5, '#ccedff')
    }
    if (data.prompt) node(x, y, data.prompt, '#f3df9c')
  }
  function request() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(loop)
  }
  function loop(now) {
    frame = 0
    if (!data || !width || !height || document.hidden) return
    if (!paused && !reduced.matches) request()
    if (now - last < 29 && frame) return
    const dt = Math.min(0.075, (now - last) / 1000)
    last = now
    if (!paused) {
      time += dt
      flare = Math.max(0, flare - dt * 1.15)
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    ctx.save()
    rules(ctx, width, height, tint)
    hit = []
    if (kind === 'prism') prism()
    else if (kind === 'matrix') matrix()
    else fusion()
    ctx.restore()
  }
  function pick(e) {
    const i = hit.find((p) => Math.abs(p.x - e.offsetX) < (p.w || 27) / 2 && Math.abs(p.y - e.offsetY) < 14)
    return i?.i
  }
  c.onpointerdown = (e) => {
    drag = { x: e.clientX, y: e.clientY, a: theta, b: pitch }
    c.setPointerCapture(e.pointerId)
  }
  c.onpointermove = (e) => {
    selected = pick(e)
    c.style.cursor = drag ? 'grabbing' : selected != null ? 'pointer' : 'grab'
    if (drag) {
      theta = drag.a + (e.clientX - drag.x) * 0.009
      pitch = clamp(drag.b + (e.clientY - drag.y) * 0.006, -1, 1)
    }
    if (paused || reduced.matches) request()
  }
  c.onpointerup = (e) => {
    const i = pick(e)
    if (drag && i != null && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) inspect(i)
    drag = null
  }
  c.onpointercancel = () => {
    drag = null
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  document.addEventListener('visibilitychange', request)
  return {
    update(next) {
      if (data && session === next.session && next.observed > data.observed && next.animate) {
        latest = next.last?.index
        flare = 1
      }
      session = next.session
      data = next
      paused = next.paused || (!next.online && !next.replay)
      request()
    },
    destroy() {
      observer.disconnect()
      document.removeEventListener('visibilitychange', request)
      cancelAnimationFrame(frame)
      c.remove()
    },
  }
}
export const createFusion = (host, inspect) => field(host, inspect, 'fusion')
export const createPrism = (host, inspect) => field(host, inspect, 'prism')
export const createMatrix = (host, inspect) => field(host, inspect, 'matrix')
