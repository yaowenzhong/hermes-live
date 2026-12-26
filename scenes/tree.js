// Progressive disclosure: the root is the actual request. Grouping is for
// navigation only. We never infer a relationship between sibling tool calls.
function element(tag, cls, text = '') {
  const e = document.createElement(tag)
  e.className = cls
  e.textContent = text
  return e
}
const btn = (text, click, cls = '') => {
  const b = element('button', cls, text)
  b.onclick = click
  return b
}
function preview(s) {
  const value = s.text || s.progress || s.target || s.caption
  if (value?.startsWith('{')) {
    try {
      const fields = Object.values(JSON.parse(value))
        .flat()
        .filter((x) => typeof x === 'string')
      if (fields.length) return fields.join(' · ')
    } catch {
      /* A streamed text prefix can be incomplete. */
    }
  }
  return String(value || '')
    .replace(/\s+/g, ' ')
    .slice(0, 140)
}
function hierarchy(d) {
  const items = []
  function push(key, title, en, children) {
    if (children.length) items.push({ key, title, en, children })
  }
  const plans =
    d.plan?.tasks?.map((s, i) => ({
      title: s.label,
      info: d.masked
        ? '已隐藏'
        : { completed: '已完成', in_progress: '执行中', pending: '待处理' }[s.status] || s.status,
      index: d.plan.index,
      key: 'p' + i,
      children: [],
    })) || []
  const leaves = (step) => {
    const out = (step.tools || []).map((s, i) => ({
      title: s,
      info: '工具记录 ' + (i + 1),
      index: step.index,
    }))
    if (step.text)
      out.push({
        title: step.kind === 'agent' ? step.short : '返回内容',
        info: preview(step),
        index: step.index,
      })
    return out
  }
  const entry = (s) => ({
    key: s.id,
    title: s.short,
    info: s.goal || s.target || s.caption,
    index: s.index,
    children: leaves(s),
  })
  const tools = Map.groupBy(d.tools, (s) => s.name || s.label)
  push(
    'input',
    '输入',
    'Brief',
    d.prompt ? [{ ...entry(d.prompt), info: preview(d.prompt), children: [] }] : [],
  )
  push('plan', '计划', 'Plan', plans)
  push('agents', '分工', 'Agents', d.agents.map(entry))
  push(
    'tools',
    '工具',
    'Tools',
    [...tools].map(([name, rows]) => ({
      key: name,
      title: rows[0].label,
      index: rows[0].index,
      info: name,
      children: rows.map((s) => ({ title: s.short, info: s.target || s.caption, index: s.index })),
    })),
  )
  push('files', '文件', 'Files', d.tools.filter((s) => s.path).map(entry))
  push(
    'check',
    '异常',
    'Issues',
    d.steps.filter((s) => s.status === 'error' || s.status === 'unknown').map(entry),
  )
  push(
    'output',
    '回复',
    'Replies',
    d.steps.filter((s) => s.kind === 'reply').map((s) => ({ ...entry(s), info: preview(s) })),
  )
  return items
}
export function createTree(host, inspect) {
  const surface = element('div', 'xunz')
  const bar = element('div', 'xz-nav'),
    brand = element('strong', '', 'HERMES  工作台')
  const tabs = element('div', 'xz-tabs'),
    controls = element('div', 'xz-controls')
  const area = element('div', 'xz-surface'),
    world = element('div', 'xz-world')
  const caption = element('div', 'xz-bottom')
  const galaxy = document.createElement('canvas')
  galaxy.className = 'xz-galaxy'
  const g = galaxy.getContext('2d')
  bar.append(brand, tabs, controls)
  area.append(world)
  surface.append(bar, area, caption)
  host.append(surface)
  let current,
    key,
    groups = [],
    manual = false,
    group = 'agents',
    selected = '',
    scale = 1,
    drag,
    raf = 0,
    last = 0,
    t = 0,
    cx,
    cy,
    orbs = [],
    stars = [],
    revision = ''
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const zoom = (delta) => {
    scale = Math.max(0.64, Math.min(2, scale + delta))
    layout()
  }
  controls.append(
    btn('−', () => zoom(-0.15)),
    btn('适应', () => {
      scale = 1
      layout()
      area.scrollTop = area.scrollLeft = 0
    }),
    btn('＋', () => zoom(0.15)),
    btn('↗', () => document.getElementById('theater').click()),
  )
  function choose(k) {
    manual = true
    group = k
    selected = ''
    layout()
    area.scrollTop = 0
  }
  function renderStars() {
    const rect = galaxy.getBoundingClientRect()
    const w = galaxy.offsetWidth,
      h = galaxy.offsetHeight
    const r = Math.min(2, Math.max(1, rect.width / w) * (devicePixelRatio || 1))
    galaxy.width = w * r
    galaxy.height = h * r
    g.setTransform(r, 0, 0, r, 0, 0)
    stars = Array.from({ length: 360 }, (_, i) => [
      Math.sin(i * 18164) * 0.5 + 0.5,
      Math.sin(i * 5372) * 0.5 + 0.5,
    ])
  }
  function spin(now) {
    raf = 0
    if (!current || document.hidden) return
    if (!current.paused && !reduced.matches && (current.replay || current.online)) request()
    if (raf && now - last < 32) return
    if (raf) t += Math.min(0.06, (now - last) / 1000)
    last = now
    g.clearRect(0, 0, galaxy.width, galaxy.height)
    g.globalCompositeOperation = 'lighter'
    function sphere(x, y, r, rgb, factor) {
      const glow = g.createRadialGradient(x, y, 0, x, y, r * 1.7)
      glow.addColorStop(0, rgb + '9e')
      glow.addColorStop(0.28, rgb + '30')
      glow.addColorStop(1, rgb + '00')
      g.fillStyle = glow
      g.fillRect(x - 2 * r, y - 2 * r, 4 * r, 4 * r)
      for (let i = 0; i < 9; i++) {
        g.beginPath()
        const turn = t * factor + i * 0.78
        g.ellipse(
          x,
          y,
          r * (0.6 + 0.3 * Math.sin(turn * 0.7)),
          r * (0.52 + 0.36 * Math.cos(turn * 1.4)),
          turn,
          0,
          Math.PI * 2,
        )
        g.strokeStyle = rgb + (i % 2 ? '4b' : '38')
        g.lineWidth = 0.8
        g.stroke()
      }
      for (const [angle, v] of stars) {
        const rad = r * Math.sqrt(v) * (0.8 + Math.sin(angle * 12 + t * factor) * 0.11)
        g.fillStyle = rgb + (angle > 0.6 ? 'b0' : '6b')
        g.fillRect(
          x + rad * Math.cos(angle * 25 + t * factor),
          y + rad * Math.sin(angle * 25 + t * factor),
          1.1,
          1.1,
        )
      }
    }
    sphere(cx, cy, 48, '#ffbb62', 0.48)
    sphere(cx + 4, cy + 10, 24, '#fff2d6', -0.68)
    orbs.forEach(({ x, y, lit }) =>
      sphere(x, y, lit ? 21 : 15, lit ? '#e9f3ff' : '#6d7d83', lit ? 0.69 : 0.25),
    )
    g.globalCompositeOperation = 'source-over'
  }
  function request() {
    if (!raf && !document.hidden) raf = requestAnimationFrame(spin)
  }
  function layout() {
    if (!current) return
    const w = Math.max(area.clientWidth - 12, 830),
      h = Math.max(area.clientHeight - 16, 354)
    const groupsNow =
      groups.find((q) => q.key === group) ||
      groups.find((q) => q.key === 'agents') ||
      groups.find((q) => q.key === 'tools') ||
      groups[0]
    tabs.replaceChildren()
    if (groupsNow) group = groupsNow.key
    for (const q of groups) {
      const b = btn(q.title, () => choose(q.key))
      b.append(element('small', '', q.en.toUpperCase()))
      b.setAttribute('aria-pressed', String(group === q.key))
      tabs.append(b)
    }
    const rows = groupsNow?.children || []
    const target =
      rows.find((s) => s.key === selected) ||
      rows.reduce((a, b) => (a && a.children.length >= b.children.length ? a : b), null)
    const leaves = target?.children || []
    const height = Math.max(h, groups.length * 68 + 35, rows.length * 53 + 33, leaves.length * 51 + 33)
    const z = scale * Math.max(0.7, Math.min(1, h / height, area.clientWidth / w))
    world.style.width = w * z + 'px'
    world.style.height = height * z + 'px'
    const map = element('div', 'xz-map')
    map.style.cssText = 'width:' + w + 'px;height:' + height + 'px;transform:scale(' + z + ')'
    const lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    lines.setAttribute('width', w)
    lines.setAttribute('height', height)
    map.append(lines, galaxy)
    world.replaceChildren(map)
    const x1 = w * 0.19,
      x2 = w * 0.525,
      x3 = w * 0.782,
      W1 = w * 0.132,
      W2 = w * 0.188
    cx = w * 0.071
    cy = height / 2
    orbs = []
    function link(x, y, X, Y, main) {
      const p = document.createElementNS(lines.namespaceURI, 'path'),
        mid = x + (X - x) * 0.48
      p.setAttribute(
        'd',
        'M' + x + ' ' + y + ' C' + mid + ' ' + y + ' ' + mid + ' ' + Y + ' ' + X + ' ' + Y,
      )
      p.setAttribute('fill', 'none')
      p.setAttribute('stroke', main ? '#d3cdee' : '#53777b')
      p.setAttribute('stroke-width', main ? '1.1' : '.7')
      lines.append(p)
      const bead = p.cloneNode()
      bead.setAttribute('pathLength', '100')
      bead.setAttribute('stroke', '#ffffff')
      bead.setAttribute('stroke-linecap', 'round')
      bead.setAttribute('stroke-dasharray', '1 38')
      bead.setAttribute('stroke-width', '2.3')
      bead.setAttribute('class', 'xz-flow')
      bead.style.animationDelay = -Y * 0.011 + 's'
      lines.append(bead)
    }
    const ordinate = (i, n, step) => height * 0.5 + (i - (n - 1) / 2) * Math.min(step, (height - 34) / n)
    function card(x, y, width, label, info, count, lit, action, css) {
      const el = btn('', action, 'xz-card ' + css)
      el.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + width + 'px'
      el.setAttribute('aria-pressed', String(lit))
      el.title = label + ' · ' + info
      el.append(element('b', '', label), element('span', '', info))
      if (count) el.append(element('small', '', count))
      map.append(el)
    }
    const hub = btn(
      '',
      () => {
        if (current.prompt) inspect(current.prompt.index)
      },
      'xz-hub',
    )
    hub.setAttribute('aria-label', 'Hermes 主任务')
    hub.style.cssText = 'left:' + cx + 'px;top:' + cy + 'px'
    map.append(hub)
    groups.forEach((g, i) => {
      const yy = ordinate(i, groups.length, 122),
        lit = g === groupsNow
      orbs.push({ x: x1 - 28, y: yy, lit })
      link(cx, cy, x1, yy, lit)
      card(
        x1,
        yy,
        W1,
        String(g.children.length),
        g.title + ' / ' + g.en,
        '',
        lit,
        () => choose(g.key),
        'xz-primary',
      )
      if (!lit) return
      rows.forEach((row, j) => {
        const py = ordinate(j, rows.length, 70)
        link(x1 + W1, yy, x2, py, true)
        const pick = () => {
          if (target === row || !row.children.length) inspect(row.index)
          else {
            selected = row.key
            layout()
          }
        }
        card(x2, py, W2, row.title, row.info, row.children.length, target === row, pick, '')
        if (row !== target) return
        leaves.forEach((a, k) => {
          const ay = ordinate(k, leaves.length, 68)
          link(x2 + W2, py, x3, ay, true)
          card(x3, ay, W2, a.title, a.info, '', a.index === current.selected, () => inspect(a.index), '')
        })
      })
    })
    caption.textContent = groupsNow
      ? groupsNow.title +
        '  ·  ' +
        rows.length +
        ' 项    /    ' +
        (target?.title || '') +
        '  ·  ' +
        leaves.length +
        ' 条关联'
      : '等待任务'
    renderStars()
    request()
  }
  const observer = new ResizeObserver(layout)
  observer.observe(area)
  area.onpointerdown = (e) => {
    if (e.target.closest('button')) return
    drag = [e.clientX + area.scrollLeft, e.clientY + area.scrollTop]
    area.setPointerCapture(e.pointerId)
  }
  area.onpointermove = (e) => {
    if (drag) {
      area.scrollLeft = drag[0] - e.clientX
      area.scrollTop = drag[1] - e.clientY
    }
  }
  area.onlostpointercapture = () => {
    drag = null
  }
  document.addEventListener('visibilitychange', request)
  return {
    update(d) {
      if (key !== d.session || current?.replay !== d.replay) {
        key = d.session
        group = 'agents'
        selected = ''
        manual = false
      }
      current = d
      const rev = [key, d.revision, d.observed, d.replay, d.selected, d.masked].join('/')
      surface.classList.toggle('still', d.paused)
      if (revision !== rev) {
        groups = hierarchy(d)
        revision = rev
        if (!manual) group = d.agents.length ? 'agents' : d.tools.length ? 'tools' : 'plan'
        layout()
      }
      request()
    },
    destroy() {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', request)
      observer.disconnect()
      surface.remove()
    },
  }
}
