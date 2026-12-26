// Compact telemetry for the three data-centric displays. Only observations
// with a measured duration, timestamp or count become plotted data.
import { createFusion, createMatrix, createPrism } from './fields.js'
const tau = Math.PI * 2
const palette = ['#72f2c4', '#fac961', '#79ccff', '#ff738c', '#a695ff', '#ff7edd', '#86d5d7']
const names = { agent: 'Agent', prompt: '输入', plan: '计划', tool: '调用', reply: '回复', notice: '提示' }
const clock = (ms) => (ms ? new Date(ms).toLocaleTimeString('zh-CN', { hour12: false }) : '—')
const num = (v) => (Number.isFinite(v) ? String(Math.round(v * 100) / 100) : '—')
const span = (s) =>
  s.duration == null ? '—' : s.duration < 1 ? Math.round(s.duration * 1000) + 'ms' : num(s.duration) + 's'
function item(tag, css, text) {
  const e = document.createElement(tag)
  e.className = css
  if (text != null) e.textContent = text
  return e
}
function panel(parent, cls, heading, sub = '') {
  const box = item('section', 'scope-window ' + cls)
  const title = item('header', '')
  title.append(item('b', '', heading), item('small', '', sub))
  box.append(title)
  parent.append(box)
  return box
}
function options(list, inspect) {
  const entry = (s, title, cls = '') => {
    const b = item('button', cls, title)
    b.style.setProperty('--shade', s.color)
    b.title = [s.short, s.caption].join(' · ')
    b.onclick = () => inspect(s.index)
    return b
  }
  function log(parent, rows, cls) {
    for (const row of rows) {
      const b = entry(row, null, 'sig-log ' + cls)
      b.append(
        item('time', '', clock(row.changedAt || row.at)),
        item('strong', '', row.name || row.label),
        item('span', '', row.kind === 'agent' ? row.short : row.target || row.caption),
      )
      parent.append(b)
    }
  }
  function feed(target) {
    const line = item('div', 'dt-tape')
    for (const s of list.slice(-22))
      line.append(entry(s, (s.name || s.short).slice(0, 17) + '  ·  ' + s.caption))
    target.append(line)
  }
  return { entry, log, feed }
}
// Canvas plotting takes CSS pixels. Resizing never stretches a square or a circle.
function graph(target, draw) {
  const surface = item('canvas', 'gauge')
  target.append(surface)
  const g = surface.getContext('2d')
  const w = surface.clientWidth,
    h = surface.clientHeight
  if (!w || !h) return
  const scale = Math.min(2, devicePixelRatio || 1)
  surface.width = Math.round(w * scale)
  surface.height = Math.round(h * scale)
  g.scale(scale, scale)
  const line = (path, col, l = 1) => {
    if (!path.length) return
    g.beginPath()
    path.forEach(([x, y]) => g.lineTo(x, y))
    g.strokeStyle = col
    g.lineWidth = l
    g.stroke()
  }
  const rect = (x, y, W, H, col) => {
    g.fillStyle = col
    g.fillRect(x, y, W, H)
  }
  const dot = (x, y, r, col) => {
    g.fillStyle = col
    g.beginPath()
    g.arc(x, y, r, 0, tau)
    g.fill()
  }
  const label = (x, y, txt, size = 10, col = '#9dabc0', align = 'left') => {
    g.fillStyle = col
    g.font = '500 ' + size + 'px Menlo,monospace'
    g.textAlign = align
    g.textBaseline = 'middle'
    g.fillText(txt, x, y)
  }
  const grid = () => {
    for (let i = 1; i <= 4; i++) rect(0, (h * i) / 5, w, 0.6, '#7db7da24')
    for (let i = 1; i <= 9; i++) rect((w * i) / 10, 0, 0.6, h, '#84a1ba12')
  }
  draw({ g, w, h, line, dot, rect, label, grid })
}
function trend(parent, points, col, fill = false) {
  graph(parent, ({ g, w, h, line, dot, grid, label }) => {
    if (fill) grid()
    if (points.length === 0) {
      label(5, h / 2, '—')
      return
    }
    const lo = Math.min(...points),
      hi = Math.max(...points),
      spread = hi - lo || 1
    const coords = points.map((p, i) => [
      2 + ((w - 6) * i) / Math.max(1, points.length - 1),
      h - 3 - ((h - 6) * (p - lo)) / spread,
    ])
    if (fill) {
      const bg = g.createLinearGradient(0, 0, 0, h)
      bg.addColorStop(0, col + '50')
      bg.addColorStop(1, col + '01')
      g.beginPath()
      g.moveTo(2, h)
      coords.forEach(([x, y]) => g.lineTo(x, y))
      g.lineTo(w - 4, h)
      g.fillStyle = bg
      g.fill()
    }
    g.shadowColor = col
    g.shadowBlur = 4
    line(coords, col, 1.2)
    dot(...coords.at(-1), 1.8, '#fff')
  })
}
function compactStats(host, stats) {
  const set = item('div', 'dt-kvs')
  for (const [k, v, color] of stats) {
    const a = item('div', '')
    const b = item('b', '', v)
    b.style.color = color || '#d3e9ff'
    a.append(item('span', '', k), b)
    set.append(a)
  }
  host.append(set)
}
function legend(parent, rows) {
  const tot = rows.reduce((n, q) => n + q.value, 0)
  const band = item('div', 'dt-split'),
    key = item('div', 'dt-key')
  for (const q of rows) {
    if (!q.value) continue
    const bar = item('i', '')
    bar.style.background = q.color
    bar.style.flex = q.value
    const label = q.name + ' ' + Math.round((q.value / tot) * 100) + '%'
    bar.title = label
    band.append(bar)
    const tag = item('span', '', label)
    tag.style.color = q.color
    key.append(tag)
  }
  parent.append(band, key)
}
function buildModel(d) {
  const steps = d.steps,
    agents = d.agents,
    tools = d.tools
  const recent = steps.slice().sort((a, b) => (b.stamp || b.index) - (a.stamp || a.index))
  const duration = steps.filter((s) => Number.isFinite(s.duration))
  const counts = Object.keys(names).map((kind, i) => ({
    name: names[kind],
    color: palette[i],
    value: steps.filter((s) => s.kind === kind).length,
  }))
  const slots = Array.from({ length: 6 }, () => [])
  for (const [i, s] of steps.entries()) slots[Object.keys(names).indexOf(s.kind)]?.push(i)
  const cumulative = slots.map((list) => steps.map((_, i) => list.filter((v) => v <= i).length))
  const done = steps.filter((s) => s.status === 'done').length,
    errors = steps.filter((s) => s.status === 'error').length
  const ticks = d.samples?.map((p) => p.rtt) || []
  return { ...d, agents, tools, recent, duration, counts, cumulative, done, errors, ticks }
}
function statePlot(parent, d) {
  const live = d.steps.filter((s) => s.status === 'running').length
  const stages = [
    ['已完成', d.done, palette[0]],
    ['执行中', live, palette[2]],
    ['异常', d.errors, palette[3]],
  ]
  graph(parent, ({ g, w, h, line, dot, rect, label }) => {
    const r = Math.min(h * 0.38, w * 0.156),
      x = w * 0.62,
      y = h * 0.52
    const corners = stages.map((_, i) => [x + r * Math.sin((i * tau) / 3), y - r * Math.cos((i * tau) / 3)])
    line([...corners, corners[0]], '#70849a91')
    let X = 0,
      Y = 0
    for (const [i, [name, v, color]] of stages.entries()) {
      const [a, b] = corners[i]
      dot(a, b, 2.1, color)
      label(a, b + (i === 0 ? -7 : 8), name, 9, color, 'center')
      X += a * v
      Y += b * v
      label(6, 12 + (i * (h - 15)) / 3, name + ' ' + v, 10, color)
      rect(6, 20 + (i * (h - 15)) / 3, (w * 0.24 * v) / Math.max(1, d.steps.length), 2, color)
    }
    const count = d.done + live + d.errors
    if (count) {
      g.shadowColor = '#fff'
      g.shadowBlur = 10
      dot(X / count, Y / count, 3, '#fff')
    }
  })
}
function fusionPanels(p, d, ui) {
  const core = panel(p, 'f-count', 'CORE MODEL', 'EVENTS')
  core.append(item('big', 'dt-total', d.observed ? d.observed.toLocaleString() : '—'))
  trend(core, d.cumulative[2], palette[2])
  compactStats(core, [
    ['AGENTS', d.agents.length],
    ['TOOLS', d.tools.length],
    ['ERR', d.errors, palette[3]],
  ])
  const trace = panel(p, 'f-trace', 'LIFE OF A DECISION', '执行日志')
  const log = item('div', 'dt-scroll')
  trace.append(log)
  ui.log(log, d.recent, '')
  const map = panel(p, 'f-map', 'ENTANGLEMENT MAP', '关联')
  graph(map, ({ g, w, h, line, dot }) => {
    const r = Math.min(w, h) * 0.43,
      x = w / 2,
      y = h / 2
    const spots = new Map()
    d.steps.forEach((s, i) => {
      const a = i * 2.39997,
        dist = r * Math.sqrt(i / Math.max(1, d.steps.length - 1))
      const pos = [x + dist * Math.cos(a), y + dist * Math.sin(a)]
      spots.set(s.id, pos)
      line([spots.get(s.parent) || [x, y], pos], s.color + '94')
      g.shadowBlur = 7
      g.shadowColor = s.color
      dot(...pos, s.kind === 'agent' ? 3 : 1.7, s.color)
    })
    dot(x, y, 3, '#fff')
  })
  const left = panel(p, 'f-left', 'OBSERVABLES', '累计')
  const paletteOrder = [0, 2, 1, 4, 3, 5]
  for (const i of paletteOrder) {
    const q = d.counts[i]
    const wrap = item('div', 'dt-micro')
    wrap.style.setProperty('--shade', q.color)
    wrap.append(item('span', '', q.name), item('b', '', q.value))
    left.append(wrap)
    trend(wrap, d.cumulative[i], q.color)
  }
  const right = panel(p, 'f-right', 'DECISION STACK', '状态')
  const stack = item('div', 'dt-scroll')
  right.append(stack)
  for (const s of d.recent) {
    const b = ui.entry(s, null, 'dt-trade')
    b.style.setProperty(
      '--shade',
      s.kind === 'reply'
        ? '#5efadd'
        : s.kind === 'agent'
          ? '#fa83b2'
          : s.kind === 'tool'
            ? '#6fbdec'
            : '#f8c67a',
    )
    b.append(item('small', '', s.label), item('b', '', s.short), item('small', '', span(s)))
    stack.append(b)
  }
  const leg = panel(p, 'f-agents', 'AGENT ROUTING', '子任务 / ' + d.agents.length)
  const crew = item('div', 'dt-crew')
  leg.append(crew)
  for (const [i, s] of d.agents.slice(0, 8).entries()) {
    const block = ui.entry(s, null, 'dt-bot')
    block.append(
      item('b', '', 'A' + String(i + 1).padStart(2, '0')),
      item('span', '', s.short),
      item('small', '', span(s)),
    )
    crew.append(block)
  }
  if (!d.agents.length) crew.append(item('span', '', '当前没有子任务'))
  statePlot(panel(p, 'f-states', 'STATE DISTRIBUTION', '已知状态'), d)
}
function prismPanels(p, d, ui) {
  const profile = panel(p, 'p-profile', 'AGENT STEP PROFILE', d.steps.length + ' STEPS')
  for (const group of [['prompt', 'plan', 'reply'], ['agent'], ['tool', 'notice']]) {
    const row = item('div', 'dt-track')
    for (const s of d.steps.filter((s) => group.includes(s.kind)).slice(-12)) {
      const b = ui.entry(s, s.name || s.short, '')
      b.style.flex = Math.sqrt(Math.max(0.05, s.duration ?? 1))
      row.append(b)
    }
    profile.append(row)
  }
  const side = panel(p, 'p-load', 'ROUTER LOAD', '实测')
  for (const [key, series, col] of [
    ['GATEWAY / ms', d.ticks, palette[2]],
    ['AGENT / s', d.agents.map((s) => s.duration).filter(Number.isFinite), palette[1]],
    ['TOOL / s', d.tools.map((s) => s.duration).filter(Number.isFinite), palette[3]],
  ]) {
    const row = item('div', 'dt-micro')
    row.style.setProperty('--shade', col)
    row.append(item('span', '', key), item('b', '', num(series.at(-1))))
    side.append(row)
    trend(row, series, col)
  }
  const hist = panel(p, 'p-hist', 'DURATION / S', '耗时分布')
  graph(hist, ({ w, h, rect, grid, label }) => {
    grid()
    const bins = Array(24).fill(0),
      max = Math.max(0.001, ...d.duration.map((s) => s.duration))
    for (const s of d.duration) bins[Math.min(23, Math.floor((s.duration / max) * 24))]++
    for (let i = 0; i < 24; i++)
      rect(
        1,
        (i * h) / 24,
        (bins[23 - i] / Math.max(1, ...bins)) * (w - 42),
        Math.max(1, h / 24 - 1),
        'hsl(' + i * 4 + ' 85% 65%)',
      )
    label(w - 4, 9, num(max), 10, '#d3dce5', 'right')
    label(w - 4, h - 9, '0', 10, '#d3dce5', 'right')
  })
  const split = panel(p, 'p-split', 'SPLIT', '按步骤')
  legend(split, d.counts)
  const readout = panel(p, 'p-readout', 'READOUT', '本轮')
  compactStats(readout, [
    ['EVENTS', d.observed || '—'],
    ['AGENTS', d.agents.length],
    ['TOOLS', d.tools.length],
    ['ERRORS', d.errors, palette[3]],
  ])
  const flow = panel(p, 'p-stream', 'STEP FLOW BY ROLE', '按步骤顺序')
  graph(flow, ({ g, w, h }) => {
    const n = d.steps.length,
      base = Array(n).fill(0)
    if (n < 2) return
    const bands = d.cumulative.map((arr, i) =>
      arr.map(
        (_, k) =>
          d.steps.slice(Math.max(0, k - 3), k + 1).filter((s) => s.kind === Object.keys(names)[i]).length /
          Math.min(k + 1, 4),
      ),
    )
    for (const [j, band] of bands.entries()) {
      const path = base.map((y, k) => [(k * w) / (n - 1), h - y * h])
      band.forEach((v, k) => (base[k] += v))
      g.beginPath()
      path.forEach((p) => g.lineTo(...p))
      for (let k = n - 1; k >= 0; k--) g.lineTo((k * w) / (n - 1), h - base[k] * h)
      g.closePath()
      g.fillStyle = d.counts[j].color + 'b6'
      g.fill()
    }
  })
  const rose = panel(p, 'p-rose', 'DURATION / STEP', '耗时')
  graph(rose, ({ g, w, h, dot, label }) => {
    const max = Math.max(0.001, ...d.duration.map((s) => s.duration)),
      r = Math.min(h, w) * 0.46,
      x = w / 2,
      y = h / 2
    const n = d.duration.length
    for (const [i, s] of d.duration.entries()) {
      const a = -Math.PI / 2 + (i * tau) / n
      g.beginPath()
      g.moveTo(x, y)
      g.arc(x, y, r * (0.28 + 0.72 * Math.sqrt(s.duration / max)), a, a + (tau * 0.91) / n)
      g.fillStyle = 'hsl(' + (i * 330) / n + ' 65% 61%)'
      g.fill()
    }
    dot(x, y, r * 0.28, '#080c17')
    label(x, y, n, 11, '#fff', 'center')
  })
  const bars = panel(p, 'p-types', 'STEP TYPE', '数量')
  graph(bars, ({ w, h, rect, label, grid }) => {
    grid()
    const max = Math.max(1, ...d.counts.map((q) => q.value))
    d.counts.forEach((q, i) => {
      const dy = ((h - 28) * q.value) / max
      rect(((i + 0.15) * w) / 6, h - dy - 14, w / 8, dy, q.color + 'ae')
      label(((i + 0.5) * w) / 6, h - 7, q.name, 9, q.color, 'center')
    })
  })
  const pareto = panel(p, 'p-pareto', 'CUMULATIVE TIME', '耗时累积')
  graph(pareto, ({ w, h, line, rect, grid }) => {
    grid()
    const entries = d.duration.slice().sort((a, b) => b.duration - a.duration),
      n = entries.length
    const sum = entries.reduce((a, b) => a + b.duration, 0)
    if (!sum) return
    let value = 0
    line(
      entries.map((s, i) => {
        rect(
          (i * w) / n,
          h * (1 - (s.duration / entries[0].duration) * 0.8),
          (w / n) * 0.75,
          h,
          '#6f849973',
        )
        value += s.duration
        return [((i + 0.4) * w) / n, 4 + (h - 7) * (1 - value / sum)]
      }),
      '#eeeaff',
      1.5,
    )
  })
}
function matrixPanels(p, d, ui) {
  const time = panel(p, 'm-time', 'RUN TIME', '已回传最长调用')
  const largest = d.duration.slice().sort((a, b) => b.duration - a.duration)[0]
  time.append(item('big', 'dt-total', largest ? span(largest) : '—'))
  compactStats(time, [
    ['AGENTS', d.agents.length],
    ['TOOLS', d.tools.length],
    ['EVENTS', d.observed || '—'],
  ])
  const candles = panel(p, 'm-candle', 'GATEWAY / RTT', '每 4 次采样 · ms')
  graph(candles, ({ w, h, rect, line, grid }) => {
    grid()
    const max = Math.max(0.01, ...d.ticks),
      y = (v) => h - 2 - (v / max) * (h - 6)
    for (let i = 0; i < d.ticks.length; i += 4) {
      const q = d.ticks.slice(i, i + 4),
        x = (w * (i + 2)) / 60,
        col = q.at(-1) <= q[0] ? '#71e7bc' : '#f46978'
      line(
        [
          [x, y(Math.min(...q))],
          [x, y(Math.max(...q))],
        ],
        col,
      )
      rect(
        x - w / 48,
        Math.min(y(q[0]), y(q.at(-1))),
        w / 24,
        Math.max(1, Math.abs(y(q[0]) - y(q.at(-1)))),
        col,
      )
    }
  })
  const map = panel(p, 'm-tiles', 'TRANSPORT MATRIX', '调用时长')
  const cells = item('div', 'dt-tiles')
  for (const row of d.duration.slice(-10)) {
    const b = ui.entry(row, row.short + ' ' + span(row), '')
    b.style.flex = Math.max(0.12, Math.sqrt(row.duration))
    cells.append(b)
  }
  map.append(cells)
  const ledger = panel(p, 'm-ledger', 'EXECUTION LEDGER', '执行流水')
  const grid = item('div', 'dt-scroll')
  ledger.append(grid)
  ui.log(grid, d.recent, '')
  const latency = panel(p, 'm-latency', 'RESPONSE TIME', '网关 · ms')
  trend(latency, d.ticks, '#e5c382', true)
  const funnel = panel(p, 'm-funnel', 'TIME SERIES', '最近耗时 · s')
  trend(
    funnel,
    d.duration.map((s) => s.duration),
    '#a5d9fc',
    true,
  )
  const balance = panel(p, 'm-balance', 'STATUS DISTRIBUTION', '状态分布')
  statePlot(balance, d)
  const type = panel(p, 'm-type', 'WORKLOAD', '步骤分布')
  legend(type, d.counts)
}
const presets = {
  fusion: { draw: createFusion, panels: fusionPanels, name: 'SIGNAL FUSION', sub: 'THE ORB' },
  matrix: { draw: createMatrix, panels: matrixPanels, name: 'NEURAL MATRIX', sub: 'LINKED SIGNALS' },
  prism: {
    draw: createPrism,
    panels: prismPanels,
    name: 'HERMES ENGINEERING',
    sub: 'ROUTER / ROLE SPECTRUM',
  },
}
export function instrument(type) {
  return (host, inspect) => {
    const preset = presets[type],
      pane = item('div', 'instruments ' + type)
    const bar = item('div', 'dt-bar')
    const label = item('b', '', preset.name)
    const info = item('span', ''),
      mode = item('i', '')
    const exit = item('button', '', '视图 ↗')
    exit.title = '切换沉浸模式'
    exit.onclick = () => document.getElementById('theater').click()
    bar.append(label, info, mode, exit)
    const center = panel(pane, 'dt-focus', preset.sub)
    const stage = item('div', 'dt-view')
    center.append(stage)
    const header = item('header', 'dt-live')
    const ticker = item('div', 'dt-feed')
    const readout = item('b', '', 'LIVE FEED')
    header.append(readout, ticker)
    pane.append(bar, header)
    const panels = item('div', 'dt-panels')
    pane.append(panels)
    host.append(pane)
    const scene = preset.draw(stage, inspect)
    let current,
      lastKey = '',
      raf = 0
    function paint(override = false) {
      if (!current) return
      const d = buildModel(current)
      const run = [
        d.session,
        d.status,
        d.revision,
        d.observed,
        d.masked,
        d.selected,
        d.replay,
        d.replayEnded,
        d.online,
      ].join()
      const ui = options(d.steps, inspect)
      if (run !== lastKey || override) {
        ticker.replaceChildren()
        ui.feed(ticker)
        readout.textContent = d.replay
          ? 'REPLAY'
          : d.history
            ? 'HISTORY'
            : d.active
              ? 'LIVE FEED'
              : 'EVENT FEED'
        info.textContent =
          d.agents.length +
          ' AGENTS    /    ' +
          d.tools.length +
          ' TOOLS    /    ' +
          d.steps.length +
          ' STEPS'
        mode.textContent = d.replay
          ? d.replayEnded
            ? '实录结束'
            : '实录回看'
          : d.history
            ? '历史记录'
            : d.online
              ? d.active
                ? '执行中'
                : '任务记录'
              : '未连接'
        lastKey = run
      }
      center.querySelector('small').textContent = (d.observed || '—') + ' EVENTS'
      const prev = Array.from(panels.querySelectorAll('.dt-scroll'), (e) => e.scrollTop)
      panels.replaceChildren()
      preset.panels(panels, d, ui)
      panels.querySelectorAll('.dt-scroll').forEach((e, i) => (e.scrollTop = prev[i] || 0))
    }
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => paint(true))
    })
    observer.observe(pane)
    return {
      update(d) {
        pane.classList.toggle('still', d.paused)
        const prev = current
        current = d
        if (
          !prev ||
          prev.session !== d.session ||
          prev.revision !== d.revision ||
          prev.masked !== d.masked ||
          prev.status !== d.status ||
          prev.observed !== d.observed ||
          prev.replay !== d.replay ||
          prev.replayEnded !== d.replayEnded ||
          prev.online !== d.online ||
          (type !== 'fusion' && prev.beat !== d.beat)
        )
          paint()
        scene.update(d)
      },
      destroy() {
        observer.disconnect()
        cancelAnimationFrame(raf)
        scene.destroy()
        pane.remove()
      },
    }
  }
}
