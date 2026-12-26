// Bell, oral arms and marginal filaments share one contractile wave.
// Only numbered medusae are delegates. Ocean light and the central medusa
// keep swimming independently of the session's activity.
const { sin, cos, PI, min, max, exp, pow } = Math
const tau = PI * 2
const clamp = (v, a, b) => max(a, min(v, b))
const cyan = '#43edff',
  blue = '#437cff',
  pink = '#fa74ff',
  lilac = '#b084ff'
const mix = (a, b, u) => a + (b - a) * u
function scatter(n) {
  let s = 7109
  const next = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
  return Array.from({ length: n }, () => [next(), next(), next(), next()])
}
const flecks = scatter(430)
function stroke(c, color, line, alpha = 1) {
  c.strokeStyle = color
  c.lineWidth = line
  c.globalAlpha = alpha
  c.stroke()
}
function fill(c, color, alpha = 1) {
  c.fillStyle = color
  c.globalAlpha = alpha
  c.fill()
}
function orb(c, x, y, r, color, opacity) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  fill(c, color, opacity)
}
function gradient(c, x, y, X, Y, colors) {
  const g = c.createLinearGradient(x, y, X, Y)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}
function spark(color) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 88
  const c = cv.getContext('2d')
  const g = c.createRadialGradient(44, 44, 0, 44, 44, 44)
  for (const [r, a] of [
    [0, 'ff'],
    [0.12, 'bb'],
    [0.33, '55'],
    [0.65, '18'],
    [1, '00'],
  ])
    g.addColorStop(r, color + a)
  c.fillStyle = g
  c.fillRect(0, 0, 88, 88)
  return cv
}
function drawBell(c, t, squeeze, accent, shine, glow) {
  const width = 1.04 - 0.27 * squeeze,
    height = 0.92 + 0.29 * squeeze
  const sway = t * 0.27
  function boundary(a, f = 1) {
    const s = sin(a),
      angle = a + sway
    const flute = cos(22 * angle + 0.9 * sin(t * 1.5 + 4 * a))
    const rr = width * sin(f * 1.72) * (1 + 0.009 * flute * f + 0.018 * sin(5 * angle) * f)
    const depth = (0.165 + 0.09 * squeeze) * s
    const y = -height * cos(f * PI * 0.5) + f * f * (depth + 0.035 * flute + 0.041 * sin(3 * angle + t))
    return [rr * cos(a), y]
  }
  function fold(f, start, end, n = 135) {
    for (let i = 0; i <= n; i++) c.lineTo(...boundary(mix(start, end, i / n), f))
  }
  const spectrum = gradient(c, -1, -0.35, 0.92, 0, [cyan, '#689eff', lilac, '#ff8deb', accent])
  const gel = gradient(c, -0.34, -height, 0.02, 0.15, [
    '#8bf9ffd0',
    '#249efd72',
    '#4751e34f',
    '#af58cf42',
    '#633bb42a',
  ])
  // The far rim shows through the transparent hood.
  c.beginPath()
  fold(1, PI, tau)
  stroke(c, spectrum, 0.045, 0.19)
  stroke(c, spectrum, 0.009, 0.52)
  c.beginPath()
  c.moveTo(...boundary(1, PI))
  for (let i = 1; i <= 32; i++) c.lineTo(...boundary(PI, 1 - i / 32))
  for (let i = 1; i <= 32; i++) c.lineTo(...boundary(0, i / 32))
  fold(1, 0, PI)
  c.closePath()
  c.save()
  c.globalCompositeOperation = 'source-over'
  fill(c, gel, 0.82)
  stroke(c, '#7adfff', 0.012, 0.84)
  c.clip()
  c.globalCompositeOperation = 'lighter'
  glow(-0.31, -height * 0.81, 0.76, cyan, 0.4 + shine * 0.25)
  glow(0.53, -0.22, 0.72, pink, 0.28)
  glow(0.21, -0.73, 0.4, blue, 0.27)
  for (let i = 0; i < 46; i++) {
    const a = (PI * (i + 0.2)) / 46 + 0.014 * sin(t + i)
    c.beginPath()
    for (let k = 0; k <= 22; k++) c.lineTo(...boundary(a + 0.047 * sin(t + k * 0.18 + 6 * a), k / 22))
    stroke(c, spectrum, i % 4 ? 0.004 : 0.011, i % 4 ? 0.16 : 0.49)
  }
  for (let i = 1; i < 20; i++) {
    c.beginPath()
    fold(i / 20, 0, PI, 50)
    stroke(c, spectrum, 0.003, 0.11)
  }
  for (const [a, b, r, z] of flecks) {
    const [x, y] = boundary(a * PI, Math.sqrt(b))
    const power = 0.36 + 0.56 * pow(0.5 + 0.5 * sin(t * 2.9 + z * 43), 4)
    const col = x < -0.13 ? cyan : x > 0.22 ? pink : '#bcdaff'
    if (r > 0.91) glow(x, y, 0.049, col, power * 0.72)
    orb(c, x, y, 0.003 + pow(r, 5) * 0.009, col, power)
  }
  // Four petal-shaped internal organs, seen obliquely through the bell.
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + t * 0.39,
      x = width * 0.26 * cos(a),
      y = -height * 0.34 + 0.092 * sin(a)
    c.beginPath()
    c.ellipse(x, y, width * 0.17, 0.074, 0.19 * cos(a), 0, tau)
    fill(c, pink, 0.13)
    stroke(c, accent, 0.021, 0.28)
    stroke(c, '#ffe6ff', 0.006, 0.73)
    glow(x, y, 0.28, pink, 0.44)
  }
  glow(0, -height * 0.3, 0.39, accent, 0.66 + shine * 0.33)
  c.restore()
  c.beginPath()
  fold(0.96, 0, PI)
  stroke(c, spectrum, 0.08, 0.18)
  stroke(c, spectrum, 0.023, 0.77)
  c.beginPath()
  fold(1, 0, PI)
  stroke(c, '#fff2ff', 0.009, 0.95)
  for (let k = 0; k < 39; k++) {
    const [x, y] = boundary((PI * k) / 38)
    glow(x, y, 0.055, k < 20 ? pink : cyan, 0.7)
    orb(c, x, y, 0.008, '#faffff', 0.88)
  }
}
function drawTails(c, t, squeeze, glow, history, shine) {
  const range = 1.035 - 0.27 * squeeze
  const color = gradient(c, 0, 0, 0, 3.35, ['#abdeff', '#9d90ff', '#f775f6', '#8bbcff00'])
  // Each delayed sample expresses the old bell centre in the current local
  // frame. Changes of course therefore reach the tips later than the roots.
  function pt(i, v, limb) {
    const root = sin(1.82 * i + 0.3),
      n = v * (history.length - 1),
      j = min(history.length - 2, Math.floor(n))
    const a = mix(history[j], history[j + 1], n - j)
    const len = limb ? 1.6 + 0.37 * sin(3.1 * i + 2) : 2.46 + 0.68 * cos(3.19 * i) + 0.26 * sin(2.55 * i)
    const wave = sin(v * 7 - t * 1.9 + 0.34 * i)
    const x =
      root * range * (limb ? 0.29 : 0.94) * (1 - 0.48 * v) +
      a * v +
      0.22 * v * wave +
      0.09 * v * cos(v * 15 + 1.6 * t + i)
    const y = (limb ? -0.21 : -0.05) + v * len + 0.06 * sin(9 * v - 2 * t + i) + 0.12 * cos(1.82 * i + 0.3)
    return [x, y]
  }
  for (let i = 0; i < 33; i++) {
    c.beginPath()
    for (let k = 0; k <= 40; k++) c.lineTo(...pt(i, k / 40, false))
    stroke(c, color, 0.005 + 0.004 * (i % 4 === 0), 0.48 + 0.27 * cos(i * 1.5))
    const v = (t * 0.29 + i * 0.451) % 1,
      [x, y] = pt(i, v, false)
    glow(x, y, 0.067, i % 2 ? cyan : pink, 0.98 - v * 0.51)
    orb(c, x, y, 0.012, '#eef7ff', 1 - v * 0.42)
  }
  // The oral arms twist as broad ruffled membranes. Opposed pleats
  // alternate in front so folds taper naturally when seen edge-on.
  for (let i = 0; i < 5; i++) {
    const edge = [],
      axis = []
    for (let k = 0; k <= 60; k++) {
      const v = k / 60,
        [x, y] = pt(i * 2, v, true)
      const twist = v * 23 - t * 2.35 + i * 4
      const r = (0.139 + 0.047 * sin(v * 61 + i - t * 4)) * (1 - v * 0.89)
      axis.push([x + 0.1 * sin(twist * 0.4 + i), y])
      edge.push([r * cos(twist), r * 0.39 * sin(twist)])
    }
    const tint = i % 2 ? cyan : pink
    for (const sign of [-1, 1]) {
      const point = (k, depth = 1) =>
        c.lineTo(axis[k][0] + sign * depth * edge[k][0], axis[k][1] + sign * depth * edge[k][1])
      c.beginPath()
      axis.forEach(([x, y]) => c.lineTo(x, y))
      for (let k = 60; k >= 0; k--) point(k)
      fill(c, tint, 0.145)
      for (const d of [0.27, 0.62, 1]) {
        c.beginPath()
        for (let k = 0; k <= 60; k++) point(k, d)
        stroke(c, tint, 0.008, d * 0.34)
      }
      c.beginPath()
      for (let k = 0; k <= 60; k += 2) {
        c.moveTo(...axis[k])
        point(k)
      }
      stroke(c, tint, 0.005, 0.33)
    }
    const [x, y] = axis[Math.floor(((t * 0.38 + i * 0.232) % 1) * 60)]
    glow(x, y, 0.18, tint, 0.58 + shine * 0.33)
  }
}
function child(c, x, y, r, t, color, glow, power) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  c.rotate(0.24 * sin(t))
  const phase = t * 3.4,
    width = 1 - 0.19 * sin(phase)
  glow(0, 0, 2.45, color, 0.34 + power * 0.47)
  for (let i = -4; i <= 4; i++) {
    c.beginPath()
    for (let n = 0; n <= 20; n++) {
      const u = n / 20
      c.lineTo(
        width * (i * 0.21 + 0.33 * u * sin(6 * u + i * 0.5 - t * 2)),
        u * (1.7 + 0.54 * cos(i * 2)) - 0.04,
      )
    }
    stroke(c, color, 0.046, 0.45)
  }
  c.beginPath()
  c.ellipse(0, 0, width, 1.48 - width * 0.65, 0, PI, tau)
  c.ellipse(0, 0, width, 0.23, 0, 0, PI)
  fill(c, color, 0.42)
  stroke(c, color, 0.058, 0.87)
  for (let a = -2; a <= 2; a++) {
    c.beginPath()
    c.moveTo(0, -1.44 + width * 0.65)
    c.quadraticCurveTo(a * width * 0.39, -0.72, a * width * 0.34, 0.09)
    stroke(c, '#f0ffff', 0.044, 0.55)
  }
  glow(0, -0.24, 0.64, color, 0.94)
  c.restore()
}
export function createJelly(host, inspect) {
  const canvas = document.createElement('canvas'),
    c = canvas.getContext('2d')
  canvas.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block;cursor:crosshair;background:#020713'
  canvas.setAttribute('aria-label', '深海水母。移动指针引导水母，点选卫星水母查看对应子任务。')
  host.append(canvas)
  const sprites = new Map(),
    trail = [],
    mark = new Map(),
    flashes = new Map()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let data,
    frame = 0,
    last = 0,
    w = 0,
    h = 0,
    t = 0,
    x = 0,
    y = 0,
    vx = 0,
    vy = 0,
    tilt = 0,
    pointer = null,
    boost = 0,
    flare = 0,
    hit = [],
    sky
  function glow(x, y, r, col, opacity) {
    if (!sprites.has(col)) sprites.set(col, spark(col))
    c.globalAlpha = opacity
    c.drawImage(sprites.get(col), x - r, y - r, 2 * r, 2 * r)
    c.globalAlpha = 1
  }
  function request() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(render)
  }
  function resize() {
    w = host.clientWidth
    h = host.clientHeight
    const dpr = min(1.6, devicePixelRatio || 1)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    sky = gradient(c, 0, 0, w * 0.21, h, ['#0a3253', '#041936', '#0b0c27', '#020714'])
    x = w * 0.49
    y = h * 0.37
    vx = vy = 0
    trail.length = 0
    request()
  }
  function ocean() {
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    c.globalCompositeOperation = 'lighter'
    const sun = w * (0.32 + 0.09 * sin(0.25 * t))
    glow(sun, -h * 0.19, h * 0.86, '#228acb', 0.52)
    for (let i = 0; i < 14; i++) {
      const u = cos(i * 27.188 + 0.07 * t + i * 0.005 * t)
      const x0 = sun + u * w * 0.28,
        x1 = x0 - h * (0.52 + u * 0.24)
      const grad = gradient(c, x0, 0, x1, h, ['#2fadff', '#08376b00'])
      c.beginPath()
      c.moveTo(x0, 0)
      c.lineTo(x0 + w * 0.024, 0)
      c.lineTo(x1 + w * 0.2, h)
      c.lineTo(x1, h)
      c.closePath()
      fill(c, grad, 0.009 + 0.012 * (sin(i * 4.12 + t * 0.44) + 1))
    }
    for (const [a, b, j, z] of flecks) {
      const X = a * w + 32 * j * sin(1.7 * b + t * 0.36 + a * 7),
        Y = (b * h - (((4 + z * 15) * t) % h) + h) % h
      if (j > 0.953) glow(X, Y, 11 * z + 3, blue, 0.4)
      orb(c, X, Y, 0.32 + pow(j, 5) * 1.45, '#a3ddff', 0.15 + 0.33 * pow(sin(z * 17 + t), 2))
    }
    c.globalAlpha = 1
  }
  function render(now) {
    frame = 0
    if (!data || !w || !h || document.hidden) return
    const moving =
      !data.paused &&
      !reduced.matches &&
      (data.replay || (data.online && (!data.beat || Date.now() - data.beat < 5400)))
    if (moving) request()
    if (moving && now - last < 29) return
    const dt = moving ? min(0.066, (now - last) / 1000) : 0
    last = now
    t += dt * (1 + 0.55 * boost)
    boost = max(0, boost - dt * 0.68)
    flare = max(0, flare - dt * 1.3)
    if (pointer && t - pointer.t > 1.8) pointer = null
    const phase = t * 3.18
    const squeeze = pow(0.5 + 0.5 * cos(phase), 2.3)
    const r = min(h * 0.205, w * (data.agents.length ? 0.163 : 0.212))
    const extent = data.agents.length ? min(0.228 * w, max(0.092 * w, 0.328 * w - r * 1.15)) : 0.22 * w
    const X = pointer
      ? clamp(pointer.x, w * 0.5 - extent, w * 0.5 + extent)
      : w * 0.5 + extent * (0.88 * sin(t * 0.52) + 0.17 * sin(t * 0.95))
    const Y = pointer ? clamp(pointer.y, r * 1.65, h * 0.57) : h * (0.363 + 0.043 * sin(t * 0.82))
    const kick = (squeeze - 0.3) * r * 7
    vx += ((X - x) * 3.6 - 3.12 * vx + kick * 0.62 * clamp((X - x) / r, -1, 1)) * dt
    vy += ((Y - y) * 10 - 3.65 * vy - kick) * dt
    x += vx * dt
    y += vy * dt
    tilt = mix(tilt, clamp((vx / h) * 0.94, -0.54, 0.54) + 0.086 * sin(t * 1.25), 1 - exp(-5 * dt))
    if (!trail.length || dt) trail.unshift({ x, t })
    while (trail.length > 2 && trail.at(-1).t < t - 1.45) trail.pop()
    const drift = Array.from({ length: 21 }, (_, i) => {
      const p = trail.find((q) => q.t <= t - (1.26 * i) / 20) || trail.at(-1)
      return clamp(((p.x - x) / r) * 0.9 + sin(tilt) * 1.9, -1.6, 1.6)
    })
    ocean()
    glow(x, y, r * 2.22, blue, 0.3 + flare * 0.23)
    c.save()
    c.translate(x, y)
    c.rotate(tilt)
    c.scale(r, r)
    drawTails(c, t, squeeze, glow, drift, flare)
    drawBell(c, t, squeeze, lilac, flare, glow)
    c.restore()
    hit = []
    const agents = data.agents.slice(0, w < 460 ? 6 : 12)
    for (const [i, s] of agents.entries()) {
      const side = i % 2 === 0 ? -1 : 1
      const n = side === -1 ? Math.ceil(agents.length / 2) : Math.floor(agents.length / 2)
      const f = (Math.floor(i / 2) + 0.5) / n
      const a = t * 0.56 + i * 2.7
      const px = w * (0.5 + side * (0.378 + 0.032 * cos(a))),
        py = h * (0.105 + f * 0.786 + (0.072 / n) * sin(a * 1.45))
      const col = s.status === 'error' ? '#ff6384' : s.color || cyan
      const power = clamp(1 - (t - (flashes.get(s.id) ?? -100)) / 0.98, 0, 1)
      const size = min(22, r * 0.22, (h * 0.111) / n)
      const dy = cos(a) * h * 0.18
      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo((px + x) / 2, (py + y) / 2 + dy, px, py)
      stroke(c, col, power ? 1.6 : 0.75, power ? 0.84 : 0.21)
      if (power) {
        const u = s.status === 'done' || s.status === 'error' ? power : 1 - power
        glow(mix(x, px, u), mix(y, py, u) + 2 * u * (1 - u) * dy, 17, col, 0.96)
      }
      child(c, px, py, size, t + i, col, glow, power)
      hit.push({ x: px, y: py, r: max(size * 1.7, 20), index: s.index })
      const chosen = data.selected === s.index
      if (chosen) {
        c.beginPath()
        c.arc(px, py, size * 1.53, 0, tau)
        stroke(c, col, 1.2, 0.87)
      }
      const name = data.masked || w < 490 ? s.label : s.short
      const tag =
        'A' +
        String(i + 1).padStart(2, '0') +
        (data.masked || w < 490 ? '' : '  ' + (name || '').slice(0, 8))
      c.font = '500 11px "PingFang SC", sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      const tw = min(w * 0.22, c.measureText(tag).width + 21)
      const tx = clamp(px, tw / 2 + 5, w - tw / 2 - 5),
        ty = py - size - 16
      c.globalCompositeOperation = 'source-over'
      c.globalAlpha = 0.9
      c.fillStyle = '#031228'
      c.fillRect(tx - tw / 2, ty - 9, tw, 18)
      orb(
        c,
        tx - tw / 2 + 7,
        ty,
        2.2,
        { done: '#67ffba', error: '#ff556d', running: '#44daff', queued: '#ffd877' }[s.status] || '#7894b5',
        1,
      )
      c.fillStyle = col
      c.fillText(tag, tx + 4, ty, tw - 13)
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = 1
      hit.push({ x: tx, y: ty, w: tw, index: s.index })
    }
  }
  function pick(e) {
    return hit.find((b) =>
      b.w
        ? Math.abs(e.offsetX - b.x) <= b.w / 2 && Math.abs(e.offsetY - b.y) < 12
        : Math.hypot(e.offsetX - b.x, e.offsetY - b.y) < b.r,
    )
  }
  canvas.onpointermove = (e) => {
    const node = pick(e)
    canvas.style.cursor = node ? 'pointer' : 'crosshair'
    if (!node) pointer = { x: e.offsetX, y: e.offsetY, t }
  }
  canvas.onpointerleave = () => {
    pointer = null
  }
  canvas.onpointerdown = (e) => {
    const node = pick(e)
    if (node) inspect(node.index)
    else {
      pointer = { x: e.offsetX, y: e.offsetY, t }
      boost = 1
    }
  }
  function update(next) {
    const fresh =
      !data || data.session !== next.session || data.replay !== next.replay || next.observed < data.observed
    if (fresh) {
      mark.clear()
      flashes.clear()
      flare = 0
    }
    if (!fresh && next.animate && next.observed > data.observed) flare = 1
    for (const s of next.agents) {
      if (!fresh && next.animate && s.stamp !== mark.get(s.id)) flashes.set(s.id, t)
      mark.set(s.id, s.stamp)
    }
    data = next
    request()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  document.addEventListener('visibilitychange', request)
  resize()
  return {
    update,
    destroy() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      document.removeEventListener('visibilitychange', request)
      sprites.clear()
      canvas.remove()
    },
  }
}
