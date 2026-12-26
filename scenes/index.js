export { mountCore, mountSwarm } from './orbit.js'
import { createDispatch, createNeuralRing } from './rings.js'
import { createJelly } from './jelly.js'
import { createOffice } from './office.js'
import { createNebula } from './nebula.js'
import { createTree } from './tree.js'
import { instrument } from './instruments.js'

export const themes = [
  ['fusion', '信号聚变', 'SIGNAL FUSION', '#f6c66e', instrument('fusion'), '工具输入与子任务返回'],
  ['dispatch', '调度中心', 'DISPATCH CENTER', '#74efd3', createDispatch, '弧面调度与事件光束'],
  ['office', '智能总部', 'AGENT HQ', '#ffbc69', createOffice, '三维办公室与工作分区'],
  ['prism', '光谱脉冲', 'SPECTRAL PULSE', '#e2a0fa', instrument('prism'), '光纤环与执行耗时'],
  ['ring', '神经星环', 'NEURAL RING', '#8effdb', createNeuralRing, '任务集群与协作关系'],
  ['nebula', '星核蜘蛛', 'NEBULA CRAWLER', '#cc93ff', createNebula, '光丝星云蛛与星云节点'],
  ['matrix', '神经矩阵', 'NEURAL MATRIX', '#79b6ff', instrument('matrix'), '输入输出与三维点阵'],
  ['tree', '任务树', 'TASK TREE', '#cfbeff', createTree, '逐层展开调用与结果'],
  ['jelly', '深海水母', 'ABYSSAL DRIFT', '#82e8fb', createJelly, '发光伞体、柔性触须与深海巡游'],
].map(([key, name, en, color, create, hint], i) => ({
  key,
  name,
  en,
  color,
  create,
  hint,
  number: '0' + (i + 1),
}))

const fmt = (ms) => (ms ? new Date(ms).toLocaleTimeString('zh-CN', { hour12: false }) : '—')
const line = (tag, cls, text) => {
  const e = document.createElement(tag)
  e.className = cls
  e.textContent = text
  return e
}
function clear(e) {
  e.replaceChildren()
  return e
}
function head(title, value) {
  const h = line('div', 'scope-title', title)
  h.append(line('span', '', value))
  return h
}
function histogram(parent, series, accent) {
  const bars = line('div', 'scope-bars', ''),
    max = Math.max(0.001, ...series.map((s) => s.value))
  for (const item of series) {
    const b = line('i', '', '')
    b.style.cssText =
      'height:' + Math.max(0.8, (item.value / max) * 100) + '%;background:' + (item.color || accent)
    b.title = item.title
    bars.append(b)
  }
  parent.append(bars)
}
function waveform(parent, samples, tint) {
  if (!samples.length) return
  const lineChart = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  lineChart.setAttribute('viewBox', '0 0 250 55')
  lineChart.setAttribute('preserveAspectRatio', 'none')
  const max = Math.max(0.01, ...samples.map((s) => s.rtt))
  const coords = samples.map(
    (s, i) =>
      ((250 * i) / Math.max(samples.length - 1, 1)).toFixed(2) + ',' + (52 - (s.rtt / max) * 47).toFixed(2),
  )
  const curve = document.createElementNS(lineChart.namespaceURI, 'polyline')
  curve.setAttribute('points', coords.join(' '))
  curve.setAttribute('stroke', tint)
  curve.setAttribute('stroke-width', '1.6')
  curve.setAttribute('vector-effect', 'non-scaling-stroke')
  curve.setAttribute('fill', 'none')
  lineChart.append(curve)
  lineChart.setAttribute(
    'aria-label',
    '最近 ' + samples.length + ' 次本机网关往返，最高 ' + max.toFixed(1) + ' 毫秒',
  )
  parent.append(lineChart)
}
function duration(s) {
  return s.duration == null
    ? '—'
    : s.duration >= 1
      ? s.duration.toFixed(1) + 's'
      : Math.round(s.duration * 1000) + 'ms'
}
export function createBoard(host, inspect) {
  let instance = null,
    theme = null,
    lastVersion = '',
    lastPulse
  const get = (name) => host.querySelector('[data-slot="' + name + '"]')
  function reset() {
    instance?.destroy()
    instance = null
    host.removeAttribute('data-independent')
    get('main').replaceChildren()
    lastVersion = ''
    lastPulse = null
  }
  function makeItem(s, label, meta, cls = '') {
    const row = line('button', 'scope-item ' + cls, '')
    row.dataset.index = String(s.index)
    row.style.setProperty('--ink2', s.status === 'error' ? '#ff6279' : s.color)
    row.append(line('b', '', label), line('small', '', meta))
    row.onclick = () => inspect(s.index)
    row.title = label + ' · ' + meta
    return row
  }
  function drawSide(d) {
    const { agents, tools, steps, plan, reply, observed } = d
    const strip = clear(get('ribbon'))
    if (['fusion', 'prism', 'matrix'].includes(theme.key)) {
      strip.append(line('span', '', theme.key === 'prism' ? 'STEP PROFILE' : 'EVENT FEED'))
      for (const step of steps.slice(-14)) {
        const b = line('button', '', step.kind === 'agent' ? step.short : step.name || step.label)
        b.style.setProperty('--ink2', step.color)
        b.title = step.label + ' · ' + step.caption
        b.onclick = () => inspect(step.index)
        strip.append(b)
      }
    }
    const menu = clear(get('right')),
      left = clear(get('left')),
      foot = clear(get('strip'))
    const tasks = plan?.tasks || [],
      finished = tasks.filter((t) => ['completed', 'done'].includes(t.status)).length
    const active = agents.filter((a) => a.status === 'running').length
    const failed = steps.filter((s) => s.status === 'error')
    const total = steps.length
    const log = steps.slice().sort((a, b) => (b.stamp || b.index) - (a.stamp || a.index))
    const stat = document.createElement('div')
    const statPlan = theme.key === 'office' && tasks.length
    stat.className = 'scope-primary'
    stat.append(
      head(statPlan ? '待办进度' : '可见事件', statPlan ? 'PLAN' : 'EVENTS'),
      line(
        'strong',
        '',
        statPlan
          ? Math.floor((finished / tasks.length) * 100) + '%'
          : observed
            ? observed.toLocaleString()
            : '—',
      ),
    )
    const sub = line('div', 'scope-pairs', '')
    for (const [k, n] of [
      ['子 Agent', agents.length],
      ['执行中', active],
      ['工具调用', tools.length],
      ['异常', failed.length],
    ]) {
      const cell = line('div', '', '')
      cell.append(line('strong', '', n), line('span', '', k))
      sub.append(cell)
    }
    stat.append(sub)
    left.append(stat)
    const roster = line('section', 'roster', '')
    roster.append(head(agents.length ? '子任务' : '工具记录', agents.length ? 'AGENTS' : 'TOOLS'))
    const rosterData = agents.length ? agents : tools
    for (const s of rosterData) roster.append(makeItem(s, s.short, s.caption))
    if (!rosterData.length) roster.append(line('p', '', '等待任务分派'))
    left.append(roster)

    const heat = line('article', 'scope-matrix', '')
    const group = [
      ['输入', 'prompt'],
      ['计划', 'plan'],
      ['调用', 'tool'],
      ['分工', 'agent'],
      ['输出', 'reply'],
    ]
    heat.append(head('执行分布', 'STEPS'))
    const track = steps.slice(-16)
    for (const [label, kind] of group) {
      const row = line('div', 'heatrow', '')
      row.append(line('span', '', label))
      for (let i = 0; i < 16; i++) {
        const s = track[i],
          dot = line('i', '', '')
        if (s?.kind === kind) {
          dot.style.background = s.color
          dot.title = s.short
        }
        row.append(dot)
      }
      heat.append(row)
    }
    menu.append(heat)
    const logView = line('section', 'scope-log', '')
    logView.append(head('最近动作', d.replay ? 'REPLAY' : 'TRACE'))
    for (const s of log) logView.append(makeItem(s, s.short, fmt(s.changedAt || s.at)))
    if (!log.length) logView.append(line('p', '', '尚未接收到可见事件'))
    menu.append(logView)
    const ordered = [...tools, ...agents]
      .filter((s) => Number.isFinite(s.duration))
      .sort((a, b) => a.index - b.index)
    const costs = line('section', 'scope-cost', '')
    costs.append(
      head(
        '调用与子任务耗时',
        ordered.length
          ? 'MAX ' + duration(ordered.reduce((a, b) => (a.duration > b.duration ? a : b)))
          : '—',
      ),
    )
    if (ordered.length)
      histogram(
        costs,
        ordered.map((s) => ({ title: s.short + ' · ' + duration(s), value: s.duration, color: s.color })),
        theme.color,
      )
    else costs.append(line('p', '', '尚未收到耗时'))
    const types = line('section', 'scope-kinds', '')
    types.append(head('步骤类型', 'TOTAL ' + steps.length))
    const shares = line('div', 'shares', ''),
      legend = line('div', 'share-key', '')
    for (const [label, kind] of [...group, ['提示', 'notice']]) {
      const rows = steps.filter((s) => s.kind === kind)
      if (!rows.length) continue
      const seg = line('i', '', '')
      seg.style.cssText = 'flex:' + rows.length + ';background:' + rows[0].color
      shares.append(seg)
      legend.append(line('span', '', label + ' ' + rows.length))
    }
    types.append(shares, legend)
    const latest = line('section', 'scope-last', '')
    latest.append(
      head(
        reply ? 'Hermes 回复' : tasks.length ? '任务计划' : '当前记录',
        tasks.length ? finished + ' / ' + tasks.length : '',
      ),
    )
    const content = reply || plan || log[0]
    if (content)
      latest.append(
        makeItem(
          content,
          content.text || content.tasks?.map((t) => t.label).join(' · ') || content.short,
          content.caption,
        ),
      )
    else latest.append(line('p', '', '在原有 Hermes 客户端发起任务'))
    const cards = { costs, types, latest }
    for (const name of ['office', 'nebula', 'dispatch'].includes(theme.key)
      ? ['latest', 'types', 'costs']
      : ['costs', 'types', 'latest'])
      foot.append(cards[name])
    get('stat').textContent =
      agents.length + ' AGENTS   /   ' + tools.length + ' TOOLS   /   ' + total + ' STEPS'
    get('stage').textContent = d.replayEnded
      ? '回放结束'
      : d.replay
        ? '实录回看'
        : d.history
          ? '历史会话'
          : !d.online
            ? '已断开'
            : d.active
              ? '实时观测'
              : steps.length
                ? '执行记录'
                : '等待任务'
    get('step').textContent = log.length ? log[0].short : '等待本机 Hermes 的可见事件'
    for (const row of host.querySelectorAll('.scope-item'))
      row.classList.toggle('picked', Number(row.dataset.index) === d.selected)
    if (theme.key === 'tree') get('stat').textContent = '点击分支展开或折叠 · 拖动平移'
  }
  function update(next, data) {
    if (!next) {
      if (instance) reset()
      theme = null
      return
    }
    if (theme !== next) {
      reset()
      theme = next
      host.style.setProperty('--scope', theme.color)
      host.dataset.theme = theme.key
      get('en').textContent = theme.en
      get('name').textContent = theme.name
      get('number').textContent = theme.number
      const area = get('main')
      const custom = ['fusion', 'prism', 'matrix', 'tree'].includes(theme.key)
      if (custom) host.setAttribute('data-independent', '')
      instance = theme.create(area, inspect)
      if (area.firstElementChild?.shadowRoot) host.setAttribute('data-independent', '')
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
        area.animate(
          [
            { opacity: 0.25, transform: 'scale(.974)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          { duration: 410, easing: 'cubic-bezier(.18,.78,.26,1)' },
        )
    }
    const version = [
      data.session,
      data.observed,
      data.status,
      data.revision,
      data.selected,
      data.masked,
      data.replay,
      data.replayEnded,
      data.online,
    ].join('|')
    const embedded = host.hasAttribute('data-independent')
    if (version !== lastVersion && !embedded) {
      drawSide(data)
      lastVersion = version
    }
    if (embedded && version !== lastVersion) {
      get('stage').textContent = data.replay
        ? data.replayEnded
          ? '回放结束'
          : '实录回看'
        : data.history
          ? '历史记录'
          : !data.online
            ? '已断开'
            : data.active
              ? '实时观测'
              : '执行记录'
      get('stat').textContent =
        data.agents.length +
        ' AGENTS  /  ' +
        data.tools.length +
        ' TOOLS  /  ' +
        data.steps.length +
        ' STEPS'
      lastVersion = version
    }
    if (lastPulse !== data.beat && !embedded) {
      lastPulse = data.beat
      const graph = clear(get('spark'))
      graph.append(
        head(
          '网关往返',
          data.online && data.samples?.length ? data.samples.at(-1).rtt.toFixed(1) + ' ms' : '—',
        ),
      )
      if (data.online && ['matrix', 'fusion', 'ring', 'nebula'].includes(theme.key))
        waveform(graph, data.samples, theme.color)
      else if (data.online)
        histogram(
          graph,
          data.samples.slice(-32).map((s) => ({ title: fmt(s.at) + ' · ' + s.rtt + ' ms', value: s.rtt })),
          theme.color,
        )
    }
    host.classList.toggle('motion-held', data.paused || (!data.online && !data.replay))
    instance.update(data)
  }
  return { update, reset }
}
