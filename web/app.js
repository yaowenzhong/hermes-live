import { mountCore, mountSwarm, createBoard, themes } from './core.js'
const $ = (id) => document.getElementById(id)
const icons = {
  gallery: 'M3 4h18v13H3z M9 21h6M12 17v4M6 13V9m4 4V6m4 7V9m4 4v-2',
  prev: 'M15 6l-6 6 6 6',
  next: 'M9 6l6 6-6 6',
  orbit: 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M3 18c2 3 20-7 18-12S0 13 3 18 M3 6c-2 4 16 16 18 12S5 2 3 6',
  expand: 'M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5',
  tour: 'M4 7a9 9 0 0 1 15-1l2 3M21 4v5h-5M20 17A9 9 0 0 1 5 18l-2-3m0 5v-5h5',
  play: 'M6 4L20 12 6 20Z',
  pause: 'M8 5v14M16 5v14',
  panel: 'M3 4h18v16H3zM9 4v16',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.5',
  eye: 'M2 12Q12-3 22 12Q12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  hide: 'M3 3l18 18M3 9l-1 3q6 8 13 6M9 6q7-3 13 6l-2 3',
  graph: 'M9 2h6v5H9zM3 17h6v5H3zM15 17h6v5h-6zM12 7v5M6 17v-5h12v5',
  list: 'M4 6h.2M4 12h.2M4 18h.2M9 6h12M9 12h12M9 18h12',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  fit: 'M8 4H4v4M16 4h4v4M4 16v4h4M20 16v4h-4M9 9h6v6H9z',
  close: 'M6 6l12 12M6 18 18 6',
  shield: 'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5',
  agent:
    'M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2M12 3v4m-2-4h4M8 12v2m8-2v2M1 12v3m22-3v3',
  pulse: 'M2 12h4l4-8 4 16 4-8h4',
  folder: 'M3 6v13h18V7H11L9 4H3zM3 10h18',
  terminal: 'M3 4h18v16H3zM7 9l3 3-3 3m6 0h4',
  code: 'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  web: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-9 9 0 18 9-9 0-18',
  plan: 'M3 6l2 2 4-4m-6 9 2 2 4-4m3-5h9m-9 7h9M3 20h18',
  doc: 'M5 3h10l4 4v14H5zM14 3v5h5m-11 4h8m-8 4h7',
  image: 'M3 3h18v18H3zM3 17l5-5 5 5 3-3 5 5M17 8a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  table: 'M3 4h18v16H3zM3 9h18M3 15h18M10 9v11',
  chat: 'M3 4h18v14H9l-6 3zM7 9h10m-10 4h6',
  tool: 'M5 3l4 4-2 2-4-4M8 8l12 12m-10-7-7 7 2 2 7-7m2-5 2-6 5-1-2 4 2 2-4 2z',
  check: 'M4 12l5 5 11-11',
  arrow: 'M7 17 17 7M7 7h10v10',
  pointer: 'M3 2l17 10-8 1-4 8z',
}
function icon(name) {
  return (
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    icons[name] +
    '"/></svg>'
  )
}
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)))
const html = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
const time = (ms) => (ms ? new Date(ms).toLocaleTimeString('zh-CN', { hour12: false }) : '—')
const date = (ms) =>
  ms
    ? new Date(ms).toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
    : ''
const labels = {
  idle: '空闲',
  record: '已记录',
  running: '执行中',
  waiting: '等待确认',
  queued: '已排队',
  paused: '已暂停',
  done: '已完成',
  error: '异常',
  unknown: '未确认',
  offline: '已断开',
  history: '历史',
}
const activity = (s) => ['running', 'waiting'].includes(s?.status)
let state = { sessions: [] },
  archive = [],
  selected = '',
  history = false,
  follow = true,
  mode = 'screens',
  trace = null,
  chosen = null
let masked = sessionStorage.getItem('mask') === 'yes',
  revision = '',
  loadId = 0,
  autoFit = true,
  online = false
let camera = { x: 0, y: 0, scale: 1 },
  box = { w: 0, h: 0 },
  lastAuto = ''
const colors = ['#b491ff', '#40dfdb', '#fe8fc1', '#69adff', '#ffac6d', '#82dfad']
const orange = '#65d9ff'
const show = (text) => (masked ? '内容已隐藏' : html(text))
const short = (str) =>
  String(str || '')
    .split(/\n|[。！？]/)[0]
    .slice(0, 62)
function stateTag(status) {
  return '<span class="state ' + status + '"><i class="dot"></i>' + labels[status] + '</span>'
}
function desc(s) {
  const t = s.name || ''
  if (s.kind === 'prompt') return ['chat', '任务输入', orange]
  if (s.kind === 'reply') return ['doc', s.status === 'running' ? '正在回复' : 'Hermes 回复', '#4cdeb0']
  if (s.kind === 'notice') return ['info', '异常提示', '#ff8388']
  if (s.kind === 'agent') {
    const index = trace.steps.filter((x) => x.kind === 'agent').indexOf(s)
    return ['agent', 'Agent ' + String(index + 1).padStart(2, '0'), colors[index % colors.length]]
  }
  if (s.kind === 'plan' || /todo/.test(t)) return ['plan', '任务计划', '#f0c36e']
  if (/delegate_task/.test(t)) return ['graph', '任务委派', '#ba9dff']
  if (t === 'execute_code') return ['code', '执行代码', '#81afff']
  if (/terminal|shell|exec|command|process/.test(t)) return ['terminal', '终端执行', '#74beeb']
  if (/search_files|grep|glob|find_file/.test(t)) return ['search', '文件检索', '#49d9bf']
  if (t === 'tool_search') return ['search', '查找工具', '#71b8e9']
  if (t === 'tool_describe') return ['tool', '工具说明', '#71b8e9']
  if (/browser|web|fetch|web_search/.test(t))
    return ['web', /search/.test(t) ? '网页搜索' : '浏览网页', '#63bbff']
  if (/image|vision/.test(t)) return ['image', '图像处理', '#f796cb']
  if (/sheet|excel|csv/.test(t) || /\.(xlsx?|csv)$/i.test(s.path)) return ['table', '数据表格', '#6fe38c']
  if (/patch|edit|code/.test(t) || s.diff) return ['code', '代码变更', '#ad9afa']
  if (/file|dir/.test(t)) return ['folder', /write/.test(t) ? '写入文件' : '读取文件', '#77acff']
  return ['tool', t || '工具调用', '#76baeb']
}
function badge(key) {
  return '<span class="badge">' + icon(key) + '</span>'
}
function preview(s) {
  return (
    s.goal ||
    s.target ||
    s.tasks?.map((t) => t.label).join(' · ') ||
    s.text ||
    s.progress ||
    s.name ||
    '暂无内容'
  )
}
function displayStatus(s) {
  if (
    s.kind === 'plan' &&
    s.tasks?.length &&
    s.tasks.every((t) => ['completed', 'done'].includes(t.status))
  )
    return 'done'
  if (!activity(trace) && ['queued', 'running'].includes(s.status)) return 'unknown'
  if (!online && !replay && s.status === 'running') return 'offline'
  if (trace.status === 'waiting' && s.status === 'running') return 'waiting'
  return s.status
}
const duration = (s) =>
  Number.isFinite(s.duration)
    ? s.duration < 1
      ? Math.round(s.duration * 1000) + ' ms'
      : s.duration.toFixed(1) + ' s'
    : ''
function todos(rows, full = false) {
  if (masked) return '内容已隐藏'
  return (
    (full ? rows : rows.slice(0, 4))
      .map((t) => {
        const done = ['completed', 'done', 'finished'].includes(t.status)
        return (
          '<div class="todo"><i class="' +
          (done ? 'finished' : t.status === 'in_progress' ? 'underway' : '') +
          '">' +
          (done ? icon('check') : '') +
          '</i><span>' +
          html(t.label) +
          '</span></div>'
        )
      })
      .join('') +
    (rows.length > 4 && !full ? '<p class="subline">另有 ' + (rows.length - 4) + ' 项</p>' : '')
  )
}
function makeBody(s, key) {
  if (masked) return '<p>内容已隐藏</p>'
  if (s.tasks?.length) return todos(s.tasks)
  let body = ''
  if (s.kind === 'agent') {
    const firstLine = short(s.goal)
    let output = s.text
    if (output?.startsWith('{')) {
      try {
        const items = Object.values(JSON.parse(output.replace(/^\{\s*([A-Za-z_]+)\s*:/, '{"$1":')))
          .flat()
          .filter((x) => typeof x === 'string')
        if (items.length) output = items.join(' · ')
      } catch {
        /* Plain text or incomplete structured output. */
      }
    }
    body = '<p class="clip">' + html(firstLine || '未提供任务描述') + '</p>'
    if (output && output !== s.goal) body += '<p class="subline">' + html(output) + '</p>'
  } else if (s.kind === 'tool') {
    if (s.target)
      body += '<code class="' + (key === 'terminal' ? 'term' : '') + '">' + html(s.target) + '</code>'
    if (s.percent != null && s.status === 'running')
      body += '<progress max="100" value="' + s.percent + '"></progress>'
    if (s.text || s.progress) body += '<p class="subline">' + html(s.text || s.progress) + '</p>'
  } else {
    const stream = s.kind === 'reply' && s.status === 'running'
    body =
      '<p class="' +
      (stream ? 'fresh' : s.kind === 'prompt' ? 'clip' : '') +
      '">' +
      html(stream ? s.text.slice(-118) : s.text?.replace(/\s*\n+\s*/g, ' ') || '等待公开输出') +
      '</p>'
  }
  return body || '<p class="subline">' + html(s.name) + '</p>'
}
function makeNode(s) {
  const [key, label, color] = desc(s),
    status = displayStatus(s)
  const node = document.createElement('button')
  const live = status === 'running' && (replay || online) && !history
  const index = trace.steps.indexOf(s)
  node.className = 'node' + (live ? ' live' : '') + (chosen === index ? ' selected' : '')
  node.style.setProperty('--tone', color)
  node.dataset.index = index
  const title = html(label)
  const foot =
    s.kind === 'agent'
      ? s.tools?.at(-1) || s.model || '子任务'
      : s.name || (s.kind === 'reply' ? '可见回复' : '')
  node.innerHTML =
    '<div class="node-top">' +
    badge(key) +
    '<b>' +
    title +
    '</b>' +
    stateTag(status) +
    '</div>' +
    '<div class="node-body">' +
    makeBody(s, key) +
    '</div>' +
    (foot
      ? '<div class="node-foot"><span>' +
        html(foot) +
        '</span><span>' +
        duration(s) +
        '</span>' +
        icon('arrow') +
        '</div>'
      : '') +
    (live
      ? '<span class="cursor">' +
        icon('pointer') +
        html(s.kind === 'agent' ? s.tools?.at(-1) || label : 'Hermes') +
        '</span>'
      : '')
  if (index >= 0) node.onclick = () => inspect(index)
  else node.disabled = true
  return node
}
const themeMap = new Map(themes.map((t) => [t.key, t]))
const queryMode = new URLSearchParams(location.search).get('view')
const modes = ['orbit', 'graph', 'list']
let theme =
  themeMap.get(queryMode) || themeMap.get(localStorage.getItem('hl-theme')) || themeMap.get('ring')
// End of an evidence replay freezes the business state, not the ambient scene.
const playbackHeld = () => !!replay && !replay.raf && replay.ms < replay.length
let freeze = false,
  sourceData = null
const board = createBoard($('screens'), inspect)
for (const item of themes) {
  const b = document.createElement('button')
  b.value = item.key
  b.style.setProperty('--accent', item.color)
  b.title = item.en + ' · ' + item.hint + ' (' + item.number[1] + ')'
  b.innerHTML = '<small>' + item.number + '</small>' + item.name
  b.onclick = () => changeMode(item.key)
  $('themeBar').append(b)
}
function panelData() {
  const all = trace?.steps || []
  const start = Math.max(
    0,
    all.findLastIndex((s) => s.kind === 'prompt'),
  )
  const steps = all.slice(start).map((step, i) => {
    const [, label, color] = desc(step)
    const status = displayStatus(step)
    let short = label
    if (!masked && step.kind === 'agent')
      short =
        (step.goal || '')
          .split(/[：:,，。；;！!\n]/)[0]
          .replace(/^你是[「“]?/, '')
          .slice(0, 18) || label
    if (!masked && step.kind === 'tool' && step.path)
      short = step.path.split(/[\\/]/).pop().slice(0, 35) || label
    const safe = masked
      ? {
          id: step.id,
          kind: step.kind,
          parent: step.parent,
          name: step.name,
          tasks: step.tasks?.map((t) => ({ label: '已隐藏', status: t.status })),
          status,
          duration: step.duration,
          stamp: step.stamp,
          at: step.at,
          changedAt: step.changedAt,
          tools: step.tools?.map(() => '工具调用'),
        }
      : step
    return {
      ...safe,
      index: start + i,
      label,
      color,
      short,
      status,
      caption: labels[status] + (duration(step) ? ' · ' + duration(step) : ''),
    }
  })
  const ordered = steps.slice().sort((a, b) => (b.stamp || b.index) - (a.stamp || a.index))
  return {
    revision: trace?.rev,
    session: trace?.id || '',
    observed: trace?.observed || 0,
    steps,
    agents: steps.filter((s) => s.kind === 'agent'),
    tools: steps.filter((s) => s.kind === 'tool'),
    plan: steps.findLast((s) => s.kind === 'plan') || steps.findLast((s) => s.tasks?.length) || null,
    reply: steps.findLast((s) => s.kind === 'reply') || null,
    prompt: steps.find((s) => s.kind === 'prompt') || null,
    active: !!activity(trace),
    last: ordered[0],
    status: trace?.status || 'idle',
    selected: chosen,
    masked,
    history,
    replay: !!replay,
    replayEnded: !!replay && replay.ms === replay.length,
    animate: !!replay || !!(online && !history && !trace?.retained),
    paused: freeze || playbackHeld(),
    online,
    beat: state.heartbeat?.at,
    samples: state.heartbeat?.samples || [],
  }
}
function refreshPanel() {
  if (mode !== 'screens') return
  sourceData = panelData()
  board.update(theme, sourceData)
}
function showThemes() {
  const on = mode === 'screens'
  $('screens').hidden = $('themeBar').hidden = !on
  document.body.classList.toggle('scope', on)
  $('gallery').setAttribute('aria-pressed', on)
  if (!on) {
    board.update(null)
    sourceData = null
    return
  }
  for (const b of $('themeBar').children) b.setAttribute('aria-pressed', b.value === theme.key)
  $('hold').hidden = false
  refreshPanel()
}
const tourOrder = ['nebula', 'jelly', 'ring', 'dispatch', 'prism', 'fusion', 'office', 'matrix', 'tree']
let touring = new URLSearchParams(location.search).get('tour') === '1' && mode === 'screens'
let tourTimer
function scheduleTour() {
  clearTimeout(tourTimer)
  const b = $('tour')
  b.setAttribute('aria-pressed', String(touring))
  b.querySelector('span').textContent = touring ? '停止巡展' : '巡展'
  b.title = touring ? '停止自动切换' : '每 12 秒轮换场景，不会发起任务'
  if (touring && !document.hidden && mode === 'screens') {
    tourTimer = setTimeout(() => {
      if (
        chosen != null ||
        freeze ||
        playbackHeld() ||
        $('help').open ||
        document.body.classList.contains('open')
      ) {
        scheduleTour()
        return
      }
      changeMode(tourOrder[(tourOrder.indexOf(theme.key) + 1) % tourOrder.length], true)
    }, 12000)
  }
}
function viewUrl(key) {
  const url = new URL(location.href)
  url.searchParams.set('view', key)
  if (touring) url.searchParams.set('tour', '1')
  else url.searchParams.delete('tour')
  window.history.replaceState(null, '', url.pathname + url.search)
}
$('tour').onclick = () => {
  touring = !touring
  viewUrl(theme.key)
  scheduleTour()
}
document.addEventListener('visibilitychange', scheduleTour)
function changeMode(key, auto = false) {
  if (!auto) touring = false
  const panel = themeMap.get(key)
  if (panel) {
    theme = panel
    localStorage.setItem('hl-theme', theme.key)
  }
  if (!panel && key !== 'orbit' && document.body.classList.contains('immersive')) toggleImmersive()
  chosen = null
  $('detail').hidden = true
  $('details').replaceChildren()
  mode = panel ? 'screens' : key
  document.body.classList.remove('open')
  viewUrl(key)
  scheduleTour()
  render()
}
$('gallery').onclick = () => changeMode(theme.key)
$('theater').onclick = () => toggleImmersive()
$('hold').onclick = () => {
  freeze = !freeze
  $('hold').innerHTML = icon(freeze ? 'play' : 'pause')
  $('hold').setAttribute('aria-pressed', freeze)
  $('hold').title = freeze ? '继续场景运动' : '暂停场景运动'
  refreshPanel()
}
$('goBack').onclick = () =>
  changeMode(themes[(themes.indexOf(theme) + themes.length - 1) % themes.length].key)
$('goNext').onclick = () => changeMode(themes[(themes.indexOf(theme) + 1) % themes.length].key)
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || e.target.closest('input,textarea,dialog') || $('help').open)
    return
  if (/^[1-9]$/.test(e.key)) changeMode(themes[Number(e.key) - 1].key)
})

if (modes.includes(queryMode)) {
  mode = queryMode
  touring = false
}
scheduleTour()
const setSignal = mountCore($('sphere'))
const swarm = mountSwarm($('orbitView'), inspect)
let previousOrbitFrame = -1
function renderOrbit() {
  const steps = trace?.steps || []
  const lastPrompt = steps.findLastIndex((s) => s.kind === 'prompt')
  const view = steps.slice(Math.max(0, lastPrompt)).map((s) => {
    const [, label, color] = desc(s)
    const status = displayStatus(s)
    const name =
      s.kind === 'agent' && !masked
        ? (s.goal || '')
            .split(/[：:,，。；;！!\n]/)[0]
            .replace(/^你是[「“]?/, '')
            .slice(0, 14)
        : ''
    return {
      kind: s.kind,
      id: s.id,
      index: steps.indexOf(s),
      name: name || label,
      caption: labels[status] + (duration(s) ? '  ·  ' + duration(s) : ''),
      color,
      status,
      back: s.kind === 'reply' || ['done', 'error'].includes(status),
      stamp: s.stamp || s.changedAt || s.at,
    }
  })
  const agents = view.filter((s) => s.kind === 'agent')
  const tools = view.filter((s) => s.kind === 'tool')
  const last = view
    .slice()
    .sort((a, b) => (steps[b.index].stamp || b.index) - (steps[a.index].stamp || a.index))[0]
  const prompt = steps[lastPrompt]
  $('orbitMode').textContent = replay
    ? replay.ms === replay.length
      ? '回放结束'
      : '实录回看'
    : history
      ? '历史会话'
      : !online
        ? '已断开'
        : activity(trace)
          ? '实时观测'
          : trace?.status === 'done'
            ? '任务已完成'
            : '等待任务'
  $('orbitReadout').textContent = agents.length + ' 个子 Agent   /   ' + tools.length + ' 次工具调用'
  $('orbitStatus').textContent = trace?.status ? labels[trace.status] : online ? '监听中' : '未连接'
  const lastStep = last && steps[last.index]
  $('orbitCaption').textContent = lastStep ? desc(lastStep)[1] : '本地网关'
  $('orbitPreview').textContent = masked
    ? '内容已隐藏'
    : lastStep
      ? preview(lastStep).replace(/\s+/g, ' ').slice(0, 130)
      : '等待新的 Hermes 任务'
  $('orbitLatest').onclick = () => (last ? inspect(last.index) : $('help').showModal())
  $('orbitCaption').style.color = last?.color || ''
  $('orbitPrompt').disabled = !prompt
  $('orbitPrompt').onclick = () => inspect(lastPrompt)
  const index = replay?.index ?? -1
  swarm.update({
    steps: view,
    agents,
    tools: tools.slice(-36),
    chosen: steps[chosen]?.id,
    active: !!activity(trace),
    key: (trace?.id || '') + (replay ? ':recording' : history ? ':history' : ':live'),
    rewind: index >= 0 && index < previousOrbitFrame,
    animate: !!replay || (online && !history && !trace?.retained),
    suspended: playbackHeld(),
  })
  previousOrbitFrame = index
}
let lastMarks = new Map(),
  lastFrame = ''
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
function marker(node, route, tone, returning) {
  if (reduced.matches) return
  const spark = document.createElement('i')
  spark.className = returning ? 'packet inbound' : 'packet'
  spark.style.cssText = '--tone:' + tone + ';offset-path:path("' + route + '")'
  $('scene').append(spark)
  const run = spark.animate(
    [
      { offsetDistance: '0%', opacity: 0 },
      { opacity: 1, offset: 0.14 },
      { opacity: 1, offset: 0.86 },
      { offsetDistance: '100%', opacity: 0 },
    ],
    { duration: 800, easing: 'ease-in-out', direction: returning ? 'reverse' : 'normal' },
  )
  run.onfinish = () => spark.remove()
  node.animate(
    [
      { boxShadow: '0 0 24px ' + tone + '52,inset 0 0 20px ' + tone + '22', borderColor: tone },
      { boxShadow: 'none' },
    ],
    { duration: 940 },
  )
}
function renderGraph() {
  const world = $('world'),
    space = $('space'),
    all = trace.steps
  const prompt = all.findLast((s) => s.kind === 'prompt')
  const steps = all.slice(prompt ? all.indexOf(prompt) + 1 : 0)
  const plan =
    steps.findLast((s) => s.kind === 'plan') ||
    steps.findLast((s) => s.tasks?.length && /todo/.test(s.name))
  const agents = steps.filter((s) => s.kind === 'agent')
  const reply = steps.findLast((s) => s.kind === 'reply')
  const calls = steps.filter((s) => s.kind === 'tool')
  const tools = steps.filter(
    (s) =>
      ['notice', 'tool'].includes(s.kind) &&
      !(plan && /todo/.test(s.name) && s.status !== 'error') &&
      !(agents.length && s.name === 'delegate_task' && s.status !== 'error') &&
      !(
        s.status === 'done' &&
        ['tool_search', 'tool_describe'].includes(s.name) &&
        (agents.length || plan)
      ),
  )
  const work = [plan, ...agents, ...tools, reply].filter(Boolean)
  const open = work.filter((s) => ['running', 'queued'].includes(s.status))
  const keep = new Set([...open, ...work.slice().reverse()].slice(0, 12))
  const items = work.filter((s) => keep.has(s))
  const width = space.clientWidth,
    height = space.clientHeight
  const cx = Math.max(450, Math.min(width * 0.5 - 26, 708))
  const cardWidth = Math.min(374, Math.max(284, cx * 0.65))
  const gap = items.length < 5 ? 36 : 20
  const compact = items.length > 6
  const diameter = Math.min(276, (cx - cardWidth) * 1.45)
  const cols = [[], []],
    nodes = new Map()
  const previous = lastMarks
  const identity = selected + '|' + (replay ? 'replay' : 'live')
  const signal = identity === lastFrame && (!!replay || (online && !history && !trace.retained))
  if (lastFrame !== identity)
    $('scene')
      .querySelectorAll('.packet')
      .forEach((p) => p.remove())
  lastFrame = identity
  lastMarks = new Map()
  world.replaceChildren()
  world.classList.toggle('compact', compact)
  for (const [i, s] of items.entries()) {
    const node = makeNode(s)
    const side = i % 2
    node.style.width = cardWidth + 'px'
    if (s.kind === 'agent') node.classList.add('delegate')
    if (s.kind === 'reply') node.classList.add('answer')
    world.append(node)
    const record = { node, s, side, x: side ? cx * 2 - cardWidth : 0 }
    cols[side].push(record)
    nodes.set(s.id, record)
  }
  const lengths = cols.map((col) =>
    col.reduce((n, p) => n + p.node.offsetHeight, Math.max(0, col.length - 1) * gap),
  )
  box.w = 2 * cx
  box.h = Math.max(...lengths, diameter + 65, items.length < 3 ? 300 : 396)
  const cy = box.h / 2 - 12
  for (const [i, col] of cols.entries()) {
    let top = (box.h - lengths[i]) / 2
    for (const entry of col) {
      const h = entry.node.offsetHeight
      entry.y = top + h / 2
      Object.assign(entry.node.style, { left: entry.x + 'px', top: top + 'px' })
      top += h + gap
    }
  }
  const wires = []
  for (const [id, { s, node, side, x, y }] of nodes) {
    const dir = side ? 1 : -1,
      endX = side ? x : x + cardWidth
    const parent = nodes.get(s.parent)
    const color = desc(s)[2]
    const angle = Math.atan2(y - cy, Math.abs(endX - cx)) * 0.75
    const ox = parent
      ? parent.side
        ? parent.x
        : parent.x + cardWidth
      : cx + dir * diameter * 0.39 * Math.cos(angle)
    const oy = parent ? parent.y : cy + diameter * 0.39 * Math.sin(angle)
    const dx = (endX - ox) * 0.55
    const route =
      parent && parent.side === side
        ? 'M' +
          ox +
          ' ' +
          oy +
          ' C' +
          (ox - dir * 48) +
          ' ' +
          oy +
          ' ' +
          (endX - dir * 48) +
          ' ' +
          y +
          ' ' +
          endX +
          ' ' +
          y
        : 'M' +
          ox +
          ' ' +
          oy +
          ' C' +
          (ox + dx) +
          ' ' +
          oy +
          ' ' +
          (endX - dx) +
          ' ' +
          y +
          ' ' +
          endX +
          ' ' +
          y
    const hot = displayStatus(s) === 'running'
    wires.push(
      '<g style="color:' +
        color +
        '" class="' +
        (hot ? 'hot' : 'quiet') +
        '"><path d="' +
        route +
        '"/><circle cx="' +
        endX +
        '" cy="' +
        y +
        '" r="3.6"/><circle cx="' +
        endX +
        '" cy="' +
        y +
        '" r="7" fill="none" stroke="currentColor" opacity=".45"/></g>',
    )
    const mark = s.stamp ?? s.changedAt ?? s.at
    lastMarks.set(id, mark)
    if (signal && (!previous.has(id) || previous.get(id) !== mark))
      marker(node, route, color, s.kind === 'reply' || ['done', 'error'].includes(s.status))
  }
  world.insertAdjacentHTML(
    'afterbegin',
    '<svg id="links" width="' +
      box.w +
      '" height="' +
      box.h +
      '" aria-hidden="true">' +
      wires.join('') +
      '</svg>',
  )
  $('core').style.cssText = 'left:' + cx + 'px;top:' + cy + 'px;width:' + diameter + 'px'
  $('root').disabled = !prompt
  $('root').onclick = () => prompt && inspect(all.indexOf(prompt))
  $('coreText').textContent =
    (replay ? '实录 · ' : history ? '历史 · ' : '') +
    (trace.background ? '后台协作中' : labels[trace.status] || '待命')
  if (autoFit) fit()
  else transform()
  $('usage').textContent =
    (work.length > 12 ? '显示 12 / ' + work.length + ' 项 · ' : '') + '拖动画布  /  滚轮缩放'
  $('counts').textContent = calls.length + ' 次工具调用'
}
function transform() {
  $('scene').style.transform =
    'translate(' + camera.x + 'px,' + camera.y + 'px) scale(' + camera.scale + ')'
  $('level').textContent = Math.round(camera.scale * 100) + '%'
}
function fit(scale) {
  const w = $('space').clientWidth,
    h = $('space').clientHeight
  const z = scale ?? Math.min(1.14, (w - 48) / box.w, (h - 108) / box.h)
  camera = { scale: Math.max(0.32, z) }
  camera.x = (w - box.w * camera.scale) / 2
  camera.y = (h - box.h * camera.scale) / 2 - 5
  autoFit = !scale
  transform()
}
function zoom(factor, x = $('space').clientWidth / 2, y = $('space').clientHeight / 2) {
  const k = Math.min(2.5, Math.max(0.25, camera.scale * factor))
  camera.x = x + ((camera.x - x) * k) / camera.scale
  camera.y = y + ((camera.y - y) * k) / camera.scale
  camera.scale = k
  autoFit = false
  transform()
}
let grab
$('space').onpointerdown = (e) => {
  if (e.target.closest('button,#zoom') || !trace?.steps.length) return
  grab = { x: e.clientX - camera.x, y: e.clientY - camera.y }
  $('space').setPointerCapture(e.pointerId)
  $('space').classList.add('dragging')
}
$('space').onpointermove = (e) => {
  if (!grab) return
  camera.x = e.clientX - grab.x
  camera.y = e.clientY - grab.y
  autoFit = false
  transform()
}
$('space').onpointerup = $('space').onpointercancel = () => {
  grab = null
  $('space').classList.remove('dragging')
}
$('space').onwheel = (e) => {
  if (!trace?.steps.length) return
  e.preventDefault()
  const rect = $('space').getBoundingClientRect()
  zoom(Math.exp(-e.deltaY * 0.003), e.clientX - rect.x, e.clientY - rect.y)
}
$('fit').onclick = () => fit()
$('level').onclick = () => fit(1)
$('minus').onclick = () => zoom(0.8)
$('plus').onclick = () => zoom(1.25)

function inspect(index) {
  const changed = chosen !== index
  chosen = index
  if (changed) refreshPanel()
  const s = trace?.steps[index]
  if (mode === 'orbit' && index !== null) renderOrbit()
  $('detail').hidden = !s
  document
    .querySelectorAll('.node')
    .forEach((n) => n.classList.toggle('selected', Number(n.dataset.index) === index))
  if (!s) {
    $('details').replaceChildren()
    return
  }
  const [key, label, tone] = desc(s)
  const panel = $('details'),
    pos = panel.scrollTop
  panel.innerHTML =
    '<div class="node-top" style="--tone:' +
    tone +
    '">' +
    badge(key) +
    '<b>' +
    html(label) +
    '</b>' +
    stateTag(displayStatus(s)) +
    '</div>'
  function section(title, value, code = false) {
    if (!value) return
    const h = document.createElement('h4'),
      p = document.createElement(code ? 'pre' : 'p')
    h.textContent = title
    p.textContent = value
    panel.append(h, p)
  }
  section('工具', s.name, true)
  section(history ? '记录时间' : '观察时间', time(s.at))
  section('耗时', duration(s))
  if (!masked) {
    section('目标', s.goal || s.target, true)
    section('模型', s.model)
    if (s.tasks?.length) panel.insertAdjacentHTML('beforeend', '<h4>计划</h4>' + todos(s.tasks, true))
    section('工具记录', s.tools?.join(' → '))
    section('进度', s.progress)
    section(
      s.diff ? '内容变更' : s.kind === 'reply' ? '可见回复' : s.kind === 'prompt' ? '输入' : '返回内容',
      s.text,
      s.kind === 'tool',
    )
    if (s.kind === 'tool' && !s.text && history)
      section('记录范围', 'Hermes 历史记录没有提供该工具的输出。')
  } else section('隐私模式', '已隐藏会话内容')
  panel.scrollTop = pos
}
$('close').onclick = () => inspect(null)
function renderRows() {
  const feed = $('feed'),
    timeline = $('timeline')
  const oldPos = timeline.scrollTop
  feed.replaceChildren()
  timeline.replaceChildren()
  $('records').textContent = trace?.steps.length || ''
  if (!trace?.steps.length) {
    feed.innerHTML = '<p class="muted">暂无执行记录</p>'
    return
  }
  trace.steps.forEach((s, i) => {
    const [key, label, tone] = desc(s)
    const stamp = '<time>' + time(s.changedAt || s.at) + '</time>'
    const summary = '<p>' + show(short(preview(s))) + '</p>'
    const row = document.createElement('button')
    row.className = 'activity'
    row.style.setProperty('--tone', tone)
    row.innerHTML =
      badge(key) + '<div><div class="name">' + html(label) + stamp + '</div>' + summary + '</div>'
    row.onclick = () => inspect(i)
    row.dataset.order = s.stamp || i
    feed.prepend(row)
    if (mode === 'list') {
      const line = document.createElement('button')
      line.className = 'line'
      line.style.setProperty('--tone', tone)
      line.innerHTML =
        stamp +
        badge(key) +
        '<section><div class="row-top"><b>' +
        html(label) +
        '</b>' +
        stateTag(displayStatus(s)) +
        '</div><p>' +
        show(preview(s)) +
        '</p></section>'
      line.onclick = () => inspect(i)
      timeline.append(line)
    }
  })
  feed.append(...[...feed.children].sort((a, b) => b.dataset.order - a.dataset.order))
  timeline.scrollTop = oldPos
}
function renderSessions() {
  const rows = history ? archive : state.sessions
  $('recent').setAttribute('aria-pressed', !history)
  $('history').setAttribute('aria-pressed', history)
  const sessions = $('sessions')
  const top = sessions.scrollTop
  sessions.replaceChildren()
  for (const s of rows) {
    const btn = document.createElement('button')
    btn.className = 'session'
    btn.setAttribute('aria-current', s.id === selected)
    btn.innerHTML =
      '<b>' +
      show(short(s.title) || '未命名会话') +
      '</b><div>' +
      stateTag(history ? 'history' : online ? s.status : 'offline') +
      '<span>' +
      html(s.source) +
      '</span><time>' +
      date(s.started) +
      '</time></div>'
    btn.onclick = () => {
      setFollow(false)
      choose(s.id)
      document.body.classList.remove('open')
    }
    sessions.append(btn)
  }
  if (!rows.length)
    sessions.innerHTML =
      '<p class="muted">' + (history ? '没有可见的历史会话' : '等待 Hermes 任务') + '</p>'
  sessions.scrollTop = top
}
let replay = null,
  requestNo = 0
const formatElapsed = (ms) =>
  Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0')
function scrub(ms) {
  const r = replay
  r.ms = Math.max(0, Math.min(ms, r.length))
  const at = r.frames[0].at + r.ms
  const index = r.frames.findLastIndex((f) => f.at <= at)
  $('seek').value = r.ms
  $('position').textContent = formatElapsed(r.ms) + ' / ' + formatElapsed(r.length)
  if (index !== r.index) {
    if (index < r.index) lastFrame = ''
    r.index = index
    const frame = r.frames[index]
    trace = { ...r.base, ...frame, background: false, retained: false }
    render()
  }
}
function pause() {
  cancelAnimationFrame(replay.raf)
  replay.raf = 0
  $('playpause').innerHTML = icon('play')
  if (mode === 'orbit') renderOrbit()
  else refreshPanel()
}
function play() {
  if (replay.ms === replay.length) scrub(0)
  let last = performance.now()
  const tick = (now) => {
    if (!replay) return
    scrub(replay.ms + (now - last) * replay.rate)
    last = now
    if (replay.ms >= replay.length) pause()
    else replay.raf = requestAnimationFrame(tick)
  }
  replay.raf = requestAnimationFrame(tick)
  $('playpause').innerHTML = icon('pause')
  if (mode === 'orbit') renderOrbit()
  else refreshPanel()
}
function leaveReplay() {
  requestNo++
  if (!replay) return
  pause()
  trace = replay.base
  replay = null
  $('player').hidden = true
  document.body.classList.remove('replaying')
  lastFrame = ''
}
$('replay').onclick = async () => {
  const n = ++requestNo
  try {
    const data = await get('/api/recording?id=' + encodeURIComponent(selected))
    if (n !== requestNo || data.frames.length < 2) return
    const frames = data.frames
    const length = frames.at(-1).at - frames[0].at
    if (length <= 0) return
    inspect(null)
    replay = { frames, base: trace, length, index: -1, ms: 0, rate: 1 }
    $('seek').max = length
    $('player').hidden = false
    $('sourceText').textContent = data.partial ? '部分实录' : '执行实录'
    $('speed').textContent = '1×'
    document.body.classList.add('replaying')
    scrub(0)
    play()
  } catch {
    $('notice').hidden = false
    $('notice').textContent = '本次实录已不可用。请返回现场。'
  }
}
$('seek').oninput = () => {
  pause()
  scrub(Number($('seek').value))
}
$('playpause').onclick = () => (replay.raf ? pause() : play())
$('speed').onclick = () => {
  replay.rate = { 1: 2, 2: 4, 4: 0.5, 0.5: 1 }[replay.rate]
  $('speed').textContent = replay.rate + '×'
}
$('return').onclick = () => {
  leaveReplay()
  inspect(null)
  revision = ''
  syncView()
}
function telemetry() {
  const h = state.heartbeat
  const connected = online && h?.at > 0
  const live = state.sessions.filter(activity)
  if (mode === 'screens' && sourceData && (sourceData.beat !== h?.at || sourceData.online !== online)) {
    sourceData = { ...sourceData, beat: h?.at, online, samples: h?.samples || [] }
    board.update(theme, sourceData)
  }
  swarm.heartbeat(connected, h?.at)
  setSignal({
    online: connected,
    at: h?.at,
    rtt: h?.rtt,
    busy: live.length > 0,
    events: live.reduce((n, s) => n + s.observed, 0),
  })
  $('busy').textContent = connected ? live.length : '—'
  $('clock').textContent = connected ? time(h.at) : '--:--:--'
  $('latency').textContent = $('rtt').textContent = connected ? h.rtt.toFixed(1) + ' ms' : '— ms'
  if (!connected || !h.samples.length) return
  const samples = h.samples.slice(-60)
  const max = Math.max(0.1, ...samples.map((s) => s.rtt)) * 1.08
  const points = samples.map(({ rtt }, i) => [378 - (samples.length - i - 1) * 6.37, 35 - (31 * rtt) / max])
  const line = 'M' + points.map(([x, y]) => x.toFixed(2) + ' ' + y.toFixed(2)).join(' L')
  $('line').setAttribute('d', line)
  $('area').setAttribute('d', line + ' L378 38 H' + points[0][0] + ' Z')
  $('spot').setAttribute('cx', 378)
  $('spot').setAttribute('cy', points.at(-1)[1])
  const mini = points
    .slice(-22)
    .map(([x, y], i) => [99 - (Math.min(22, points.length) - i - 1) * 4.6, y * 0.62])
  $('wave').setAttribute('d', 'M' + mini.map(([x, y]) => x + ' ' + y).join(' L'))
  if (!reduced.matches)
    $('signal')
      .querySelector('i')
      .animate([{ boxShadow: '0 0 0 1px #35efff' }, { boxShadow: '0 0 0 8px transparent' }], {
        duration: 850,
      })
}

function render() {
  $('player').hidden = !replay
  $('replay').hidden = history || !!replay || !trace?.recorded || activity(trace)
  $('workers').textContent = trace ? trace.steps.filter((s) => s.kind === 'agent').length : '—'
  $('total').textContent = trace?.observed || '—'
  $('modeText').textContent = replay
    ? '执行实录'
    : history
      ? '历史快照'
      : activity(trace)
        ? '实时观测'
        : '网关监听'
  $('counts').textContent = ''
  $('space').classList.toggle('empty', !trace?.steps.length)
  $('space').classList.toggle('active', !!activity(trace))
  if (!trace?.steps.length) {
    $('scene').style.transform = ''
    $('core').style.cssText = ''
    $('root').disabled = true
    $('coreText').textContent = ''
    lastFrame = ''
  }
  renderSessions()
  renderRows()
  const empty = !trace?.steps.length
  $('orbitView').hidden = mode !== 'orbit'
  $('space').hidden = mode === 'screens' || mode === 'orbit' || (mode === 'list' && !empty)
  $('timeline').hidden = mode !== 'list' || empty
  $('zoom').hidden = empty
  $('center').hidden = !empty
  for (const key of ['orbit', 'graph', 'list']) $(key).setAttribute('aria-pressed', mode === key)
  $('mask').innerHTML = icon(masked ? 'hide' : 'eye')
  $('mask').title = masked ? '显示会话内容' : '隐藏会话内容'
  $('mask').setAttribute('aria-label', $('mask').title)
  const status = replay ? trace.status : history ? 'history' : !online ? 'offline' : trace?.status || 'idle'
  const tag = replay
    ? replay.ms === replay.length
      ? '回放结束'
      : '按接收时间回看'
    : trace?.background
      ? '子任务仍在执行'
      : history
        ? '历史记录'
        : activity(trace)
          ? '本地会话'
          : trace?.retained
            ? '网关留存记录'
            : trace?.observed
              ? '已观察的任务'
              : '本地网关'
  $('title').textContent = trace
    ? masked
      ? '已隐藏会话内容'
      : short(trace.title) || 'Hermes 会话'
    : online
      ? '工作画布'
      : 'Hermes Live'
  $('meta').innerHTML =
    stateTag(status) +
    '<i class="between"></i>' +
    tag +
    (trace?.source ? ' · ' + html(trace.source) : '') +
    (trace?.model ? '<i class="between"></i><span class="model">' + html(trace.model) + '</span>' : '')
  const alert = !online
    ? state.error
      ? '网关连接中断，正在重连。' + state.error
      : '正在连接本机网关…'
    : trace?.issue
      ? '部分记录暂不可用 · ' + trace.issue
      : trace?.partial
        ? '仅显示可恢复的近期记录，未补造缺失步骤。'
        : ''
  $('notice').textContent = alert
  $('notice').hidden = !alert
  showThemes()
  if (mode === 'orbit') renderOrbit()
  else if (empty) {
    $('usage').textContent = ''
    $('world').replaceChildren()
    const title = history
      ? '选择历史会话'
      : online
        ? activity(trace)
          ? '等待可见事件'
          : '正在监听 Hermes'
        : '等待网关连接'
    const detail = history
      ? '查看已保存的执行记录。'
      : online
        ? '在原来的 Hermes 里发起任务，工作画布会随真实操作自动展开。'
        : '请检查本机 Hermes 是否已运行。'
    $('center').innerHTML = '<h3>' + title + '</h3><p>' + detail + '</p><button>查看连接说明</button>'
    $('center').querySelector('button').onclick = () => $('help').showModal()
  } else if (mode === 'graph') renderGraph()
  if (chosen !== null) inspect(chosen)
}
async function get(url) {
  const r = await fetch(url)
  const data = await r.json()
  if (!r.ok) throw new Error(data.error || '请求失败')
  return data
}
async function load() {
  const id = selected,
    request = ++loadId
  if (!id) {
    render()
    return
  }
  try {
    const data = await get('/api/detail?id=' + encodeURIComponent(id) + (history ? '&history=1' : ''))
    if (request !== loadId) return
    trace = data
    revision = data.rev
    render()
  } catch (err) {
    if (request !== loadId) return
    $('notice').hidden = false
    $('notice').textContent = '读取会话失败 · ' + err.message
  }
}
function choose(id) {
  leaveReplay()
  selected = id
  trace = null
  revision = ''
  autoFit = true
  inspect(null)
  renderSessions()
  return load()
}
function setFollow(enabled) {
  follow = enabled
  $('follow').setAttribute('aria-pressed', follow)
}
function syncView() {
  if (history) return
  const running = state.sessions.filter(activity)
  const offered = running[0] || state.sessions.find((s) => s.observed > 0)
  const current = state.sessions.find((s) => s.id === selected)
  if (
    follow &&
    offered &&
    (!current ||
      (running.length &&
        (!activity(current) || offered.started > current.started) &&
        lastAuto !== offered.id))
  ) {
    lastAuto = offered.id
    return choose(offered.id)
  }
  if (!current && selected) return choose('')
  if (current && (!trace || current.rev !== revision)) return load()
  if (current) Object.assign(trace, current)
  render()
}
function connection(value) {
  online = value
  telemetry()
  document.body.classList.toggle('online', online)
  document.body.classList.toggle('offline', !online)
  $('connection').textContent = online ? '本机已连接' : '正在重连'
  $('sync').textContent = state.checked ? '同步 ' + time(state.checked) : ''
}
// A local deep link can request an existing recording. It never starts a task.
function linkedRecording() {
  const match = /^#replay-(\d+)$/.exec(location.hash)
  if (!match || !online) return false
  const target = state.sessions.find((s) => Math.floor(s.started) === Number(match[1]) && s.recorded)
  window.history.replaceState(null, '', location.pathname + location.search)
  if (!target) return false
  history = false
  choose(target.id).then(() => {
    if (trace?.id === target.id && !activity(trace)) $('replay').onclick()
  })
  return true
}
window.addEventListener('hashchange', linkedRecording)
const stream = new EventSource('/events')
stream.onmessage = (e) => {
  const old = state
  state = JSON.parse(e.data)
  const changed =
    online !== state.connected ||
    old.error !== state.error ||
    JSON.stringify(old.sessions) !== JSON.stringify(state.sessions)
  connection(state.connected)
  if (linkedRecording()) return
  if (changed && !replay) {
    if (history) render()
    else syncView()
  }
}
stream.onerror = () => {
  connection(false)
  render()
}
$('history').onclick = async () => {
  history = true
  setFollow(false)
  choose('')
  $('sessions').innerHTML = '<p class="muted">读取中…</p>'
  try {
    archive = await get('/api/history')
    if (history) renderSessions()
  } catch (err) {
    if (history) $('sessions').innerHTML = '<p class="muted">读取失败 · ' + html(err.message) + '</p>'
  }
}
function resume() {
  leaveReplay()
  history = false
  setFollow(true)
  lastAuto = ''
  if (selected && !state.sessions.some((s) => s.id === selected)) choose('')
  else if (trace?.history) choose('')
  syncView()
}
$('recent').onclick = resume
$('follow').onclick = () => (follow ? setFollow(false) : resume())
$('mask').onclick = () => {
  masked = !masked
  sessionStorage.setItem('mask', masked ? 'yes' : 'no')
  render()
}
function toggleImmersive() {
  const on = document.body.classList.toggle('immersive')
  $('theater').setAttribute('aria-pressed', on)
  $('theater').title = on ? '还原窗口' : '切换大屏'
  $('expand').setAttribute('aria-pressed', on)
  $('expand').title = on ? '还原窗口' : '沉浸模式'
}
$('expand').onclick = toggleImmersive
for (const key of modes) $(key).onclick = () => changeMode(key)
$('about').onclick = () => $('help').showModal()
$('dismiss').onclick = () => $('help').close()
$('menu').onclick = () => document.body.classList.toggle('open')
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (document.body.classList.contains('immersive')) {
      toggleImmersive()
      return
    }
    if (replay) $('return').click()
    inspect(null)
    document.body.classList.remove('open')
  }
})
new ResizeObserver(() => {
  if (mode === 'graph' && trace?.steps.length) renderGraph()
}).observe($('space'))
render()

if (
  mode === 'screens' &&
  new URLSearchParams(location.search).get('focus') === '1' &&
  !document.body.classList.contains('immersive')
)
  toggleImmersive()
