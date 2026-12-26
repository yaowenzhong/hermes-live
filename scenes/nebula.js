// A standalone software-rendered scene. Stars and silk are scenery; only
// recorded Hermes actions can create a tag or send a signal to the spider.
const TAU = 2 * Math.PI
const { sin, cos, hypot } = Math
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const smooth = (x) => x * x * (3 - 2 * x)
const lerp = (a, b, t) => a + (b - a) * t
const white = '#f4fcff',
  ice = '#b9eaff',
  lavender = '#bd87ff'
function light(c, x, y, r, color, strength = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(0.2, color + '86')
  g.addColorStop(0.58, color + '20')
  g.addColorStop(1, color + '00')
  c.globalAlpha = strength
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
  c.globalAlpha = 1
}
function bead(c, x, y, r, col = white) {
  c.fillStyle = col
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}
function thread(c, a, b, width, tint) {
  c.beginPath()
  c.moveTo(a.x, a.y)
  c.lineTo(b.x, b.y)
  c.strokeStyle = tint
  c.lineWidth = width
  c.stroke()
}

function cosmos(w, h, dpr) {
  // Bake the many faint grains once. The foreground and focus layers then
  // move by different amounts, leaving the white silk readable in the dust.
  const plate = document.createElement('canvas')
  const ratio = Math.min(1.4, dpr)
  plate.width = Math.ceil(w * 1.14 * ratio)
  plate.height = Math.ceil(h * 1.16 * ratio)
  const c = plate.getContext('2d')
  c.scale(ratio, ratio)
  c.translate(w * 0.57, h * 0.58)
  c.fillStyle = '#03030c'
  c.fillRect(-w, -h, w * 2, h * 2)
  c.globalCompositeOperation = 'lighter'
  let seed = 37
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const normal = () => rand() + rand() + rand() + rand() - 2
  const palette = ['#efc9ff', '#a583ff', '#e981ff', '#9884fd', '#ffddf7', '#d1c5ff']
  const count = clamp(Math.round((w * h) / 30), 5400, 22900)
  const front = [],
    clouds = []
  light(c, 0, 0, h * 0.65, '#341351', 0.36)
  for (let i = 0; i < 480; i++) {
    c.globalAlpha = 0.1 + rand() ** 4 * 0.65
    c.fillStyle = palette[i % 6]
    c.fillRect((rand() - 0.5) * w * 1.16, (rand() - 0.5) * h * 1.16, 1.2, 1.2)
  }
  for (let i = 0; i < 64; i++) {
    const a = i * 2.39996323,
      r = Math.sqrt(rand())
    const x = r * cos(a) * 0.416 * w
    const y = (-0.048 * sin((10 * x) / w) + r * sin(a) * 0.171 + 0.054 * normal()) * h
    const size = (0.024 + 0.12 * rand()) * Math.min(w, h * 1.13)
    const k = { x, y, size, a, tone: palette[i % 6] }
    clouds.push(k)
    c.save()
    c.translate(x, y)
    c.rotate(-0.34 + rand() * 0.47)
    c.scale(1.8, 0.69)
    light(c, 0, 0, size * 1.8, i % 2 ? '#8322db' : '#5a1ab4', 0.046 + 0.12 * rand())
    light(c, 0, 0, size * 0.97, k.tone, 0.02 + rand() * 0.057)
    c.restore()
  }
  for (let i = 0; i < count; i++) {
    const band = clouds[i % clouds.length]
    const spread = band.size * (0.42 + rand() * 0.85)
    const dx = normal() * spread * 1.75
    const x = band.x + dx
    const y =
      band.y + normal() * spread * 0.61 + spread * 0.15 * sin((3 * dx) / spread + band.a) - 0.18 * dx
    const fog = Math.exp(-((x / (w * 0.38)) ** 4 + (y / (h * 0.23)) ** 4))
    const radius = 0.25 + rand() ** 5 * 1.02
    const alpha = clamp(fog * (0.075 + rand() ** 3 * 0.97), 0, 0.98)
    const tint = i % 4 ? band.tone : white
    c.globalAlpha = alpha
    if (radius > 0.91) bead(c, x, y, radius, tint)
    else {
      c.fillStyle = tint
      c.fillRect(x, y, radius * 1.65, radius * 1.65)
    }
    if (i % 23 === 0) light(c, x, y, radius * 6, tint, 0.52 * alpha)
    if (i % 27 === 0) front.push({ x, y, radius, tint, a: rand() * TAU, alpha })
  }
  for (let i = 0; i < 50; i++) {
    const k = clouds[(i * 31) % 64],
      length = k.size * (0.5 + rand())
    let a = { x: k.x - length * 0.5, y: k.y }
    for (let j = 1; j <= 15; j++) {
      const b = {
        x: k.x - length * (0.5 - j / 15),
        y: k.y + length * (sin(j * 0.18 + i) * 0.17 + normal() * 0.058),
      }
      thread(c, a, b, 0.46, '#c7a7ff32')
      bead(c, b.x, b.y, 0.44 + rand() ** 3 * 0.78, k.tone + '9a')
      a = b
    }
  }
  const bokeh = Array.from({ length: 48 }, (_, i) => ({
    x: (rand() - 0.5) * w * 1.08,
    y: (rand() - 0.5) * h * 0.84,
    r: 1.8 + rand() ** 2 * 10,
    tint: palette[(i + 1) % 6],
    a: rand() * TAU,
    depth: 0.5 + rand() * 2,
  }))
  return (ctx, t, cam, unit) => {
    ctx.drawImage(plate, -w * 0.57 - cam.x * 0.42, -h * 0.58 - cam.y * 0.42, w * 1.14, h * 1.16)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const p of front) {
      const x = p.x + unit * 0.08 * cos(t * 0.4 + p.a) - cam.x * 0.78
      const y = p.y + unit * 0.035 * sin(t * 0.67 + p.a) - cam.y * 0.78
      const v = 0.67 + 0.33 * sin(t * 1.6 + p.a)
      ctx.globalAlpha = v * p.alpha
      bead(ctx, x, y, p.radius * 1.4, white)
      if (p.radius > 1.1) light(ctx, x, y, p.radius * 8, p.tint, v * 0.52)
    }
    for (const p of bokeh) {
      const x = p.x + unit * 0.21 * cos(t * 0.29 + p.a) - cam.x * p.depth
      const y = p.y + unit * 0.11 * sin(t * 0.38 + p.a) - cam.y * p.depth
      const k = 0.68 + 0.27 * cos(t * 1.3 + p.a)
      light(ctx, x, y, p.r * 1.85, p.tint, 0.62 * k)
      ctx.globalAlpha = 0.22 * k
      bead(ctx, x, y, p.r * 0.64, p.tint)
      if (p.r < 4.5) bead(ctx, x, y, p.r * 0.47, white)
    }
    ctx.restore()
  }
}

// There is no patrol timer. A new visible action or a click on a running
// action gives the spider a single destination. Plant all toes on arrival.
function gait() {
  const rest = { x: 0, y: 0, angle: -0.32 }
  let position = rest,
    trip = null
  function center() {
    position = rest
    trip = null
  }
  function seek(x, y, t) {
    const dx = x - position.x,
      dy = y - position.y
    const distance = hypot(dx, dy)
    if (!distance) return
    const turn = Math.atan2(dy, dx) - position.angle
    trip = {
      from: position,
      x,
      y,
      start: t,
      duration: clamp(distance * 0.29, 0.42, 1.56),
      strides: Math.ceil(distance * 1.5),
      turn: Math.atan2(sin(turn), cos(turn)),
    }
  }
  function pose(t) {
    const walk = trip
    const u = walk ? smooth(clamp((t - walk.start) / walk.duration, 0, 1)) : 1
    const at = (k) =>
      walk
        ? {
            x: lerp(walk.from.x, walk.x, k),
            y: lerp(walk.from.y, walk.y, k),
            angle: walk.from.angle + walk.turn * smooth(Math.min(1, k * 2.7)),
          }
        : position
    position = at(u)
    if (u === 1) trip = null
    const local = (p, x, y) => ({
      x: p.x + x * cos(p.angle) - y * sin(p.angle),
      y: p.y + x * sin(p.angle) + y * cos(p.angle),
    })
    const limbs = Array.from({ length: 8 }, (_, i) => {
      const row = i >> 1,
        side = i % 2 ? 1 : -1
      const reach = [0.91, 0.34, -0.29, -0.85][row],
        width = side * [0.58, 0.91, 0.87, 0.62][row]
      const root = local(position, 0.085 + 0.13 * reach, 0.087 * side)
      let toe = local(position, reach, width),
        lift = 0
      if (trip) {
        // Each diagonal group holds its ground point during the other's swing.
        const phase = u * trip.strides - ((row + (i % 2)) % 2) * 0.5
        const cycle = Math.floor(phase)
        const swing = clamp((phase - cycle) * 2, 0, 1)
        const foot = (n) => local(at(clamp(n / trip.strides, 0, 1)), reach, width)
        const a = foot(cycle),
          b = foot(cycle + 1)
        lift = 0.115 * sin(swing * Math.PI)
        toe = { x: lerp(a.x, b.x, smooth(swing)), y: lerp(a.y, b.y, smooth(swing)) - lift }
      }
      const dx = toe.x - root.x,
        dy = toe.y - root.y
      const bend = (side * 0.115) / Math.max(0.01, hypot(dx, dy))
      const knee = { x: root.x + 0.53 * dx - dy * bend, y: root.y + 0.53 * dy + dx * bend - 0.195 - lift }
      const ankle = {
        x: root.x + 0.86 * dx - dy * bend * 0.43,
        y: root.y + 0.86 * dy + dx * bend * 0.43 - 0.09,
      }
      return [root, knee, ankle, toe]
    })
    return { ...position, limbs }
  }
  return {
    center,
    seek,
    pose,
    get moving() {
      return trip !== null
    },
  }
}

function lightSpider(c, p, t, unit) {
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (const [i, chain] of p.limbs.entries()) {
    const points = chain.map((v) => ({ x: v.x * unit, y: v.y * unit }))
    c.beginPath()
    c.moveTo(points[0].x, points[0].y)
    for (let j = 1; j < points.length; j++) c.lineTo(points[j].x, points[j].y)
    c.lineWidth = 3.8
    c.strokeStyle = '#789fff35'
    c.stroke()
    c.lineWidth = clamp(0.016 * unit, 0.84, 1.46)
    c.strokeStyle = '#e5f1ffeb'
    c.stroke()
    for (const [j, a] of points.entries()) {
      const r = j === 3 ? 1.8 : 1.35
      light(c, a.x, a.y, r * 5, ice, 0.7)
      bead(c, a.x, a.y, r)
    }
    for (let j = 0; j < 11; j++) {
      const n = j / 11
      bead(
        c,
        lerp(points[1].x, points[2].x, n) + sin(i + j + t * 4),
        lerp(points[1].y, points[2].y, n),
        0.66,
        '#d7e7ffe0',
      )
    }
  }
  c.translate(p.x * unit, p.y * unit)
  c.rotate(p.angle)
  c.scale(unit, unit)
  // Transparent silk abdomen: slightly tilted whorls with uneven luminous ribs.
  c.save()
  c.translate(-0.242, 0)
  c.scale(1.26, 0.88)
  c.fillStyle = '#090b206a'
  c.beginPath()
  c.arc(0, 0, 0.22, 0, TAU)
  c.fill()
  light(c, -0.086, 0.012, 0.46, '#98b9ff', 0.22)
  for (let i = 0; i < 26; i++) {
    c.beginPath()
    const phi = i * 2.39996 + t * 0.37
    const slope = 0.22 + 0.74 * Math.abs(cos(i * 0.73 + t * 0.47))
    for (let j = 0; j <= 44; j++) {
      const a = (TAU * j) / 44
      const r = 0.21 * (1 + 0.058 * sin(a * 5 + phi * 4) + 0.032 * cos(a * 3 + t * 3))
      const x = cos(a) * r,
        y = sin(a) * r * slope
      c.lineTo(x * cos(phi) - y * sin(phi), x * sin(phi) + y * cos(phi))
    }
    c.lineWidth = 0.62 / unit
    c.strokeStyle = i % 5 ? '#cddfffa3' : '#ffffffe2'
    c.stroke()
  }
  c.restore()
  c.globalCompositeOperation = 'lighter'
  light(c, 0.12, 0, 0.4, '#9bcaff', 0.65)
  for (let i = 0; i < 129; i++) {
    const a = i * 2.39996 + t * 0.4,
      r = 0.169 * Math.sqrt(i / 129)
    const bx = 0.112 + cos(a) * r,
      by = sin(a) * r * 0.87
    bead(c, bx, by, (i % 7 === 0 ? 1.2 : 0.66) / unit, i % 9 === 0 ? ice : white)
  }
  for (const side of [-1, 1]) {
    light(c, 0.23, 0.065 * side, 0.08, ice)
    thread(c, { x: 0.215, y: 0.04 * side }, { x: 0.34, y: 0.12 * side }, 1 / unit, '#d5edff')
    bead(c, 0.34, 0.12 * side, 1.3 / unit)
  }
  c.restore()
}

// Compact markers share the dust plane. Long tool names and result text
// remain in the normal inspector so they never obscure the legs.
const sites = [
  [0.19, 0.36],
  [0.77, 0.59],
  [0.39, 0.68],
  [0.62, 0.29],
  [0.15, 0.61],
  [0.83, 0.39],
  [0.36, 0.3],
  [0.67, 0.74],
  [0.5, 0.45],
  [0.88, 0.67],
  [0.11, 0.48],
  [0.5, 0.19],
]
const tint = (s) => (s.status === 'error' ? '#ff849e' : /^#[\da-f]{6}$/i.test(s.color) ? s.color : lavender)

export function createNebula(host, inspect) {
  const root = document.createElement('div')
  root.style.cssText =
    'position:absolute;inset:0;background:#03030c;isolation:isolate;overflow:hidden;touch-action:none;user-select:none'
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
  canvas.setAttribute('aria-label', '光丝星云蛛，点按正在执行的节点可引导爬行')
  root.append(canvas)
  host.append(root)
  const c = canvas.getContext('2d')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const cam = { x: 0, y: 0 },
    spider = gait()
  let markers = [],
    drift,
    target = null,
    baseline = null
  let w = 0,
    h = 0,
    unit = 1,
    dpr = 1,
    t = 0,
    last = 0,
    frame = 0,
    disposed = false
  let enabled = false
  function settle() {
    target = null
    spider.center()
    cam.x = cam.y = t = last = 0
    for (const m of markers) m.signal = -Infinity
  }
  const request = () => {
    if (!frame && !disposed && !document.hidden) frame = requestAnimationFrame(draw)
  }
  function resize() {
    w = root.clientWidth
    h = root.clientHeight
    if (!w || !h) return
    unit = Math.min(0.082 * w, 0.225 * h)
    dpr = Math.min(2, devicePixelRatio || 1)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    drift = cosmos(w, h, dpr)
    settle()
    request()
  }
  function visit(s) {
    if (!enabled || !w || !h || !markers.includes(s) || s.step.status !== 'running' || target === s) return
    target = s
    const [u, v] = sites[s.site]
    const rx = Math.max(0, w / (2 * unit) - 1.39),
      ry = Math.max(0, h / (2 * unit) - 1.39)
    spider.seek(clamp(((u - 0.5) * w) / unit, -rx, rx), clamp(((v - 0.5) * h) / unit, -ry, ry), t)
    request()
  }
  function label(site) {
    const el = document.createElement('button')
    el.style.cssText =
      'position:absolute;top:0;left:0;display:block;height:20px;min-width:0;padding:1px 6px;max-width:min(110px,18%);text-overflow:ellipsis;white-space:nowrap;overflow:hidden;text-align:left;letter-spacing:.15px;border:1px solid var(--hue);border-radius:2px;color:var(--hue);background:#080919df;font:550 10px/1.35 ui-monospace,"PingFang SC",monospace;cursor:pointer'
    const item = { site, el, signal: -Infinity }
    el.onclick = () => {
      visit(item)
      inspect(item.step.index)
    }
    root.append(el)
    return item
  }
  function update(data) {
    const ready =
      (data.online || data.replay) &&
      !data.history &&
      !data.replayEnded &&
      !data.paused &&
      !document.hidden &&
      !reduced.matches
    enabled = ready && data.active && data.status === 'running'
    const reset =
      !baseline ||
      baseline.session !== data.session ||
      baseline.replay !== data.replay ||
      baseline.masked !== data.masked ||
      baseline.ready !== ready ||
      data.observed < baseline.observed
    const advanced = enabled && !reset && data.observed > baseline.observed
    if (!enabled || reset) settle()
    const identity = (s) => s.id ?? s.index
    const all = [...data.agents, ...data.tools]
    // Remember even off-screen steps: promoting an older result into the
    // twelve visible labels does not constitute a new Hermes action.
    const stamps = new Map(all.map((s) => [identity(s), s.stamp ?? s.changedAt ?? s.status]))
    const rank = (s) =>
      (s.index === data.selected ? 8 : 0) + (s.status === 'running' ? 4 : 0) + (s.kind === 'agent' ? 2 : 0)
    const entries = all.sort((a, b) => rank(b) - rank(a) || b.index - a.index).slice(0, sites.length)
    const visible = new Set(entries.map(identity))
    for (const m of markers) if (reset || !visible.has(m.key)) m.el.remove()
    markers = markers.filter((m) => !reset && visible.has(m.key))
    let latest = null
    for (const step of entries) {
      const key = identity(step)
      let m = markers.find((x) => x.key === key)
      if (!m) {
        m = label(sites.findIndex((p, i) => !markers.some((other) => other.site === i)))
        markers.push(m)
      }
      m.key = key
      m.step = step
      if (
        advanced &&
        stamps.get(key) !== baseline.stamps.get(key) &&
        ['running', 'done', 'error'].includes(step.status)
      ) {
        m.signal = t
        m.returning = ['done', 'error'].includes(step.status)
        if (!m.returning && (!latest || (step.stamp ?? 0) >= (latest.step.stamp ?? 0))) latest = m
      }
      m.hue = tint(step)
      const name = data.masked ? (step.kind === 'agent' ? 'Agent' : '工具') : step.short || step.label
      m.el.textContent = name
      m.el.title = name + ' · ' + step.caption
      m.el.style.setProperty('--hue', m.hue)
      const highlighted = (enabled && step.status === 'running') || step.index === data.selected
      m.el.style.background = highlighted ? m.hue : '#080919df'
      m.el.style.color = highlighted ? '#101022' : m.hue
      m.el.style.boxShadow = highlighted ? '0 0 12px ' + m.hue + '99' : 'none'
    }
    baseline = {
      session: data.session,
      replay: data.replay,
      masked: data.masked,
      observed: data.observed,
      ready,
      stamps,
    }
    if (target && (!markers.includes(target) || target.step.status !== 'running')) {
      target = null
      spider.center()
      cam.x = cam.y = 0
    }
    if (latest) visit(latest)
    request()
  }
  function signals(p) {
    const origin = { x: p.x * unit, y: p.y * unit }
    for (const m of markers) {
      const [u, v] = sites[m.site]
      const x = (u - 0.5) * w,
        y = (v - 0.5) * h
      const tagW = Math.min(w * 0.185, 112)
      const left = clamp(x + w / 2 - cam.x + 7, 5, w - tagW - 5)
      const top = clamp(y + h / 2 - cam.y - 19, 6, h - 27)
      m.el.style.transform = 'translate3d(' + Math.round(left) + 'px,' + Math.round(top) + 'px,0)'
      m.el.style.opacity = hypot(x - origin.x, y - origin.y) < unit ? 0.52 : 1
      light(c, x, y, 13, m.hue, 0.82)
      bead(c, x, y, 1.64)
      const age = (t - m.signal) / 1.22
      if (age < 0 || age >= 1) continue
      const k = m.returning ? 1 - age : age
      const bend = Math.min(h * 0.086, hypot(x - origin.x, y - origin.y) * 0.28)
      c.save()
      c.strokeStyle = m.hue
      c.globalAlpha = 0.64 * sin(Math.PI * age)
      c.lineWidth = 0.85
      c.setLineDash([1.35, 4])
      c.beginPath()
      c.moveTo(origin.x, origin.y)
      c.quadraticCurveTo((origin.x + x) / 2, (origin.y + y) / 2 - bend, x, y)
      c.stroke()
      c.restore()
      light(c, lerp(origin.x, x, k), lerp(origin.y, y, k) - 2 * k * (1 - k) * bend, 12, m.hue)
    }
  }
  function draw(now) {
    frame = 0
    if (!w || !h || disposed || document.hidden) return
    const moving = enabled && (spider.moving || markers.some((m) => t - m.signal < 1.22))
    if (moving && now - last < 30) {
      request()
      return
    }
    if (moving) t += clamp((now - last) / 1000, 0, 0.075)
    last = now
    const pose = spider.pose(t)
    cam.x = pose.x * unit * 0.085
    cam.y = pose.y * unit * 0.095
    c.setTransform(dpr, 0, 0, dpr, w * dpr * 0.5, h * dpr * 0.5)
    drift(c, t, cam, unit)
    c.translate(-cam.x, -cam.y)
    signals(pose)
    lightSpider(c, pose, t, unit)
    if (moving) request()
  }
  function visibility() {
    enabled = false
    baseline = null
    settle()
    request()
  }
  const watcher = new ResizeObserver(resize)
  watcher.observe(root)
  resize()
  document.addEventListener('visibilitychange', visibility)
  return {
    update,
    destroy() {
      disposed = true
      cancelAnimationFrame(frame)
      watcher.disconnect()
      document.removeEventListener('visibilitychange', visibility)
      root.remove()
    },
  }
}
