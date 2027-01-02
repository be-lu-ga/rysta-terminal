import {
  createElement, LayoutGrid, ListChecks, Timer, Wallet, NotebookPen, Moon, Sun,
  Maximize, Minimize, Settings, Plus, ArrowUpRight, ChevronLeft, ChevronRight, ScanLine,
  SlidersHorizontal, Sparkles, ArrowUp, ArrowLeft, Orbit, Layers, Scan, Play, Pause, RotateCcw,
  Check, X, ArrowRight, Trash2, Download, Upload, Search, Pencil, Info, Flag,
  CircleCheck, ListTodo, BookOpen, Coffee, Car, ShoppingBag, Gamepad2, Ellipsis,
  PanelsTopLeft, Minus, DraftingCompass, CalendarCheck,
  ChartNoAxesCombined, Github, RefreshCw, Library, CloudSun, Cloud, CloudFog, CloudRain, CloudSnow, CloudLightning
} from 'lucide'
import { categories, categoryColors, money, sum, pad, inPeriod, periodRows, shiftPeriod, periodSummary, reviewIntervals, reviewSummary, sessionMinutes, dailyActions, timeLeft, resourceTypes, noteLimit } from './data.js'
import './article.css'

const icons = { LayoutGrid, ListChecks, Timer, Wallet, NotebookPen, Moon, Sun, Maximize, Minimize,
  Settings, Plus, ArrowUpRight, ChevronLeft, ChevronRight, ScanLine, SlidersHorizontal, Sparkles,
  ArrowUp, ArrowLeft, Orbit, Layers, Scan, Play, Pause, RotateCcw, Check, X, ArrowRight, Trash2, Download,
  Upload, Search, Pencil, Info, Flag, CircleCheck, ListTodo, BookOpen, Coffee, Car, ShoppingBag, Gamepad2, Ellipsis,
  PanelsTopLeft, Minus, DraftingCompass, CalendarCheck,
  ChartNoAxesCombined, Github, RefreshCw, Library, CloudSun, Cloud, CloudFog, CloudRain, CloudSnow, CloudLightning }
const itemIcon = ['Coffee', 'Car', 'BookOpen', 'ShoppingBag', 'Gamepad2', 'Ellipsis']
export const labels = { tasks: '任务', notes: '随记', expenses: '支出', focus: '专注' }
const symbols = { tasks: 'ListChecks', notes: 'NotebookPen', expenses: 'Wallet', focus: 'Timer' }
export const $ = selector => document.querySelector(selector)
export const esc = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
export const icon = name => `<i data-icon="${name}"></i>`
export function hydrate(root = document) {
  root.querySelectorAll('i[data-icon]').forEach(i =>
    i.replaceWith(createElement(icons[i.dataset.icon], { 'aria-hidden': 'true' })))
  root.querySelectorAll('button[data-tip]').forEach(b => b.setAttribute('aria-label', b.dataset.tip))
}
export const tool = (action, title, glyph, extra = '') =>
  `<button type="button" data-act="${action}" data-tip="${title}" ${extra}>${icon(glyph)}</button>`
export const close = tool('close', '关闭', 'X')
const restart = tool('restart', '重置计时', 'RotateCcw')
export const heading = (glyph, title, id = 'editor-title') => `<h2>${icon(glyph)}<span id="${id}">${title}</span>${close}</h2>`
const empty = text => `<p class="empty">${text}</p>`
const monthDay = date => date.slice(5).replace('-', '/')
export const sourceLink = source => source ?
  `<a class="knowledge-link" href="${esc(source)}" target="_blank" rel="noopener noreferrer">打开原文${icon('ArrowUpRight')}</a>` : ''
export function sourceTitle(source) {
  const { pathname, hash } = new URL(source)
  const page = pathname.split('/').filter(Boolean).at(-1).replace(/\.html$/, '')
  return decodeURIComponent([page, hash.slice(1)].filter(Boolean).join(' · ')).replaceAll('-', ' ')
}
const periodNames = { overview: '概览', day: '每日', week: '每周', month: '每月', all: '全部' }
export function periodTitle(range, date) {
  if (!inPeriod(date, range)) return { day: '当日', week: '当周', month: '当月' }[range.unit]
  return { day: '今日', week: '本周', month: '本月', all: '全部', overview: '今日' }[range.unit]
}
export function periodControls(root, view, range, date) {
  const { unit, anchor, start, end } = range
  const modes = root.querySelector('.period-modes')
  const nav = root.querySelector('.period-nav')
  if (!modes.childElementCount) {
    const options = ['day', 'week', 'month']
    if (view === 'home') options.unshift('overview')
    else if (view !== 'expenses') options.push('all')
    modes.style.setProperty('--choices', options.length)
    modes.innerHTML = options.map(key =>
      `<button data-act="period" data-period="${key}">${periodNames[key]}</button>`).join('')
  }
  for (const [index, button] of [...modes.children].entries()) {
    const selected = button.dataset.period === unit
    button.setAttribute('aria-pressed', selected)
    if (selected) modes.style.setProperty('--offset', `${100 * index}%`)
  }
  nav.hidden = !start
  if (!start) {
    nav.replaceChildren()
    return
  }
  const month = unit === 'month'
  if (nav.dataset.unit !== unit || !nav.childElementCount) {
    const control = unit === 'week' ? '<time aria-live="polite"></time>' :
      `<input type="${month ? 'month' : 'date'}" aria-label="${month ? '选择月份' : '选择日期'}"
        min="${month ? '0001-01' : '0001-01-01'}" max="${month ? '9999-12' : '9999-12-31'}">`
    const name = { day: '天', week: '周', month: '月' }[unit]
    nav.innerHTML = `${tool('earlier', `上一${name}`, 'ChevronLeft')}${control}${tool('later', `下一${name}`, 'ChevronRight')}
      ${tool('present', `回到${{ day: '今天', week: '本周', month: '本月' }[unit]}`, 'CalendarCheck')}`
    nav.dataset.unit = unit
    hydrate(nav)
  }
  if (unit === 'week') {
    const time = nav.querySelector('time')
    const label = `${start} 至 ${end}`
    if (time.title !== label) {
      time.title = label
      time.setAttribute('aria-label', label)
      time.textContent = `${start.replaceAll('-', '/')} 至 ${monthDay(end)}`
    }
  } else nav.querySelector('input').value = month ? anchor.slice(0, 7) : anchor
  nav.querySelector('[data-act=earlier]').disabled = start === '0001-01-01'
  nav.querySelector('[data-act=later]').disabled = end === '9999-12-31'
  nav.querySelector('[data-act=present]').disabled = inPeriod(date, range)
}
function animateCharts(grid, direction) {
  for (const anim of grid.getAnimations({ subtree: true })) {
    if (anim.id === 'chart' || anim.animationName === 'trace-up') anim.cancel()
  }
  for (const chart of grid.querySelectorAll('.trace')) {
    const focus = chart.closest('.home-card-focus')
    const ledger = chart.closest('.home-card-ledger')
    const marks = [...chart.querySelectorAll('i, circle:last-of-type')]
    if (direction < 0) marks.reverse()
    marks.forEach((mark, i) => {
      const order = focus || ledger ? i : i % 7 + Math.floor(i / 7)
      const delay = order * (focus ? 220 / marks.length : 30)
      const from = mark.matches('circle') ? { strokeDasharray: '0 100' } :
        { transform: focus ? 'scaleY(.15)' : ledger ? 'scaleX(0)' : 'scale(.15)' }
      mark.animate([from, {}], { id: 'chart', duration: 360, delay, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' })
    })
  }
}
export function animatePeriod(root, { direction }) {
  const grid = root.querySelector('.home-grid')
  if (grid) animateCharts(grid, direction)
  const parts = root.querySelectorAll('.period-nav :is(time,input), .home-value strong, .docked .desk-readings strong, .stat .progress i, .slip-body, .session, .empty')
  let order = 0
  for (const part of parts) {
    const box = part.getBoundingClientRect()
    if (!box.width || box.bottom < 0 || box.top > innerHeight) continue
    for (const anim of part.getAnimations()) if (anim.id === 'period') anim.cancel()
    const delay = Math.min(105, order++ * 24)
    const from = { opacity: .4 }
    if (part.matches('.session')) from.clipPath = direction > 0 ? 'inset(0 70% 0 0)' : 'inset(0 0 0 70%)'
    if (part.matches('.progress i')) from.transform = 'scaleX(0)'
    part.animate([from, from.clipPath ? { opacity: 1, clipPath: 'inset(0)' } : { opacity: 1 }],
      { id: 'period', duration: 260, delay, easing: 'cubic-bezier(.16,.78,.18,1)', fill: 'backwards' })
  }
}
const taskCheck = (r, label = '') => `<button class="check" data-act="check" data-id="${r.id}" role="checkbox"
  aria-checked="${r.done}" aria-label="${esc(r.text)}"><span>${r.done ? icon('Check') : ''}</span>${label}</button>`
const taskRow = (r, showDate = false, reschedule = false) => `
  <div class="task-row ${r.done ? 'done' : ''}">
    ${taskCheck(r)}
    <button class="row-link" data-act="edit" data-kind="tasks" data-id="${r.id}">
      <span>${esc(r.text)}</span>${r.important ? '<b class="priority" title="重要"></b>' : ''}
      ${showDate ? `<small>${monthDay(r.date)}</small>` : ''}
    </button>${r.done ? '' : `<button class="focus-task" data-act="focus-task" data-id="${r.id}"
      data-tip="为此任务开始专注">${icon('Timer')}</button>`}
    ${reschedule ? `<div class="reschedule" role="group" aria-label="改期：${esc(r.text)}">
      <span>移至</span>${['今天', '明天', '下周一'].map((label, i) =>
        `<button data-act="reschedule" data-id="${r.id}" data-days="${i === 2 ? 'monday' : i}">${label}</button>`).join('')}
    </div>` : ''}
  </div>`
export function noteRow(r, full = false) {
  const [title, ...body] = r.text.split('\n')
  const excerpt = body.join('\n').trim()
  return `<button class="note-row" data-act="edit" data-kind="notes" data-id="${r.id}">
    <span class="note-title">${esc(title || '无标题随记')}</span><small class="note-meta">${monthDay(r.date)} · ${r.text.length} 字</small>
    ${full && excerpt ? `<p>${esc(excerpt)}</p>` : ''}</button>`
}
export function modelForm(names, query) {
  return `${heading('Sparkles', '本机模型')}
    <form data-kind="model">
      <label>Ollama<select name="model">${names.map(name => `<option>${esc(name)}</option>`).join('')}</select></label>
      <label>模式<select name="mode">
        <option value="chat">问答</option><option value="search">随记语义检索</option>
      </select></label>
      <label>问题<input name="question" value="${esc(query)}" required maxlength="4000" autofocus></label>
      <label class="switch" id="summary">附带今日概览（统计数字）<input name="summary" type="checkbox"></label>
      <p id="disclosure">本次将问题和列表前 50 条随记的前 512 个字符发送到本机 Ollama。</p>
      <button type="submit" class="primary">${icon('ArrowUp')}<span>提交</span></button>
      <button type="button" data-act="stop-model" class="primary" hidden>${icon('X')}停止处理</button>
    </form>
    <div class="model-result" role="status"></div>`
}
function expenseRow(r) {
  return `<button class="expense-row" data-act="edit" data-kind="expenses" data-id="${r.id}">
    ${icon(itemIcon[categories.indexOf(r.category)])}<span>${esc(r.text)}</span>
    <strong>${money(r.cents)}</strong></button>`
}
function timer({ running, active, retry }, action, overview) {
  const ticks = Array.from({ length: 60 }, (_, i) =>
    `<line x1="92" y1="4" x2="92" y2="${i % 5 === 0 ? 15 : 10}" transform="rotate(${i * 6} 92 92)" />`).join('')
  return `<div class="dial">
    <svg viewBox="0 0 184 184" aria-hidden="true">
      <g>${ticks}</g><circle class="rail" r="73" cx="92" cy="92"/>
      <circle class="sweep" r="73" cx="92" cy="92" pathLength="100" transform="rotate(-90 92 92)"/>
      <circle class="pivot" r="3.6" cx="92" cy="19"/>
    </svg>
    <div><strong class="time-left"></strong><span>${retry ? '尚未归档' : running ? '专注中' : active ? '已暂停' : '专注模式'}</span></div>
  </div>
  <div class="timer-actions">
    <button class="${overview ? 'secondary' : 'primary'}" data-act="play">${action}</button>
    ${restart}
  </div>`
}
function plot(card, title, content, start = '') {
  const el = $(`.home-card-${card} .trace`)
  if (el.title === title && el.dataset.start === start) return
  el.dataset.start = start
  el.title = title
  el.setAttribute('role', 'img')
  el.setAttribute('aria-label', title)
  el.innerHTML = content
  const caption = el.closest('.home-card').querySelector('em')
  const clear = () => delete caption.dataset.reading
  clear()
  el.onpointerover = e => {
    if (e.pointerType === 'mouse' && e.target.dataset.reading) caption.dataset.reading = e.target.dataset.reading
    else clear()
  }
  el.onpointerleave = clear
}
const categoryInk = accent => `--category:#${accent.toString(16).padStart(6, '0')}`
function bars(values, reading, colors) {
  const max = Math.max(1, ...values)
  return values.map((n, i) =>
    `<i${n === max ? ' class="peak"' : ''} data-reading="${esc(reading(n, i))}" style="--level:${n / max};--delay:${i * 10}ms;${colors ? categoryInk(colors[i]) : ''}"></i>`).join('')
}
function dailyValues(records, range, value, overviewDays) {
  const totals = new Map()
  for (const r of records) totals.set(r.date, (totals.get(r.date) || 0) + value(r))
  const start = range.start || shiftPeriod('day', range.anchor, 1 - overviewDays)
  const length = range.unit === 'month' ? Number(range.end.slice(-2)) : range.start ? 7 : overviewDays
  return Array.from({ length }, (_, i) => totals.get(shiftPeriod('day', start, i)) || 0)
}
function studyStrip(study, date, state, retry) {
  const strip = $('#home-study')
  strip.hidden = study === undefined
  if (strip.hidden) return strip.replaceChildren()
  const { source, task, note, session, active } = study || {}
  const overdue = task && task.date < date && !active
  const label = active ? '当前专注' : overdue ? '逾期待办' : source ? '接着学' : task ? '下一项' : '今日计划'
  const glyph = active ? 'Timer' : overdue ? 'CalendarCheck' : source ? 'BookOpen' : 'ListTodo'
  strip.setAttribute('aria-label', label)
  strip.classList.toggle('focusing', !!active)
  strip.classList.toggle('overdue', !!overdue)
  const title = task?.text || (active ? '独立专注' : source ? sourceTitle(source) : '今天想做点什么？')
  const status = active ? `${state} · <span class="time-left"></span>` : [
    overdue && monthDay(task.date), task?.important && '重要', task?.review && '待复习',
    session ? `上次 ${monthDay(session.date)} · ${session.minutes} 分钟` : !task && note && '最近随记'
  ].filter(Boolean).join(' · ')
  const action = retry ? `<button class="primary" data-act="play">${icon('RotateCcw')}重试归档</button>` :
    active ? `<a class="primary" href="#focus">${icon('Timer')}返回专注</a>` :
    task ? `<button class="primary" data-act="focus-task" data-id="${task.id}">${icon('Timer')}开始专注</button>` :
    `<button class="primary" data-act="add" data-kind="tasks" data-source="${esc(source || '')}">${icon('Plus')}新建任务</button>`
  strip.innerHTML = `<div class="study-label">${icon(glyph)}${label}<small>${status}</small></div>
    <div class="study-copy"><strong title="${esc(title)}">${esc(title)}</strong>
      ${note ? `<button data-act="edit" data-kind="notes" data-id="${note.id}">上次记录 · ${esc(note.text.replace(/\s+/g, ' '))}</button>` : ''}</div>
    <div class="study-actions">${sourceLink(source)}${action}</div>`
}
function homeDashboard(data, date, { running, active, retry }, range, summary, groups) {
  const overview = range.unit === 'overview'
  const title = periodTitle(range, date)
  const { tasks, notes, done, expenses, total, sessions, minutes } = summary
  const nextTask = tasks.find(task => !task.done && task.important) || tasks.find(task => !task.done)
  const focusTask = data.timer.taskId && data.tasks.find(row => row.id === data.timer.taskId)
  const focusState = retry ? '尚未归档' : running ? '进行中' : active ? '已暂停' : '待开始'
  const showTimer = active && (!overview || retry)
  const percent = tasks.length ? Math.round(100 * done / tasks.length) : 0
  plot('tasks', `已完成 ${done} / ${tasks.length}`, `<svg viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="30" pathLength="36" stroke-dasharray=".22 .78"/>
    <circle cx="32" cy="32" r="24"/><circle cx="32" cy="32" r="24" pathLength="100"
      stroke-dasharray="${percent} 100" transform="rotate(-90 32 32)"/>
    <text x="32" y="36" text-anchor="middle">${percent}%</text></svg>`)
  const daily = range.unit === 'day'
  const start = range.start || range.anchor
  const dayLabel = (i, length) => shiftPeriod('day', start, range.start ? i : i + 1 - length)?.slice(5) ?? '—'
  const rhythm = daily ? Array(12).fill(0) : dailyValues(data.sessions, range, s => s.minutes, 7)
  if (daily) for (const s of sessions) rhythm[Math.floor(new Date(s.until).getHours() / 2)] += s.minutes
  plot('focus', `${daily ? '从零点起每两小时结束的' : overview ? '近七天' : '逐日'}专注（分钟）：${rhythm.join(' / ')}`,
    bars(rhythm, (n, i) => `${daily ? `${pad(i * 2)}–${pad(i * 2 + 2)} 时` : dayLabel(i, rhythm.length)} · ${n} 分钟`), start)
  const spending = categories.map(c => sum(expenses.filter(row => row.category === c)))
  plot('ledger', categories.map((c, i) => `${c} ${money(spending[i])}`).join('\n'),
    bars(spending, (n, i) => `${categories[i]} · ${money(n)}`, categoryColors))
  const density = daily ? Array.from({ length: 28 }, (_, i) => Number(i < notes.length)) : dailyValues(notes, range, () => 1, 28)
  plot('notes', daily ? `当日随记 ${notes.length} 篇` :
    `${overview ? '近 28 天' : '逐日'}随记（篇）：${density.join(' / ')}`,
    bars(density, (n, i) => daily ? `当日随记 · ${notes.length} 篇` : `${dayLabel(i, density.length)} · ${n} 篇`), start)
  periodControls($('.home-dashboard'), 'home', range, date)
  studyStrip(groups?.next, date, focusState, retry)
  $('#workspace-title').textContent = `${title}工作台`
  $('.home-card-tasks small').textContent = `${title}任务`
  $('#task-heading').textContent = overview ? '今日行动' : `${title}任务`
  $('.home-card-focus small').textContent = showTimer ? '返回专注' : `${title}专注`
  $('.home-card-ledger small').textContent = overview ? '本月支出' : `${title}支出`
  $('.home-card-notes small').textContent = overview ? '随记档案' : `${title}随记`
  $('#note-heading').textContent = overview ? '最近随记' : `${title}随记`
  $('#home-task-count').innerHTML = `${done} <span>/ ${tasks.length}</span>`
  $('#home-task-state').textContent = nextTask ? (overview ? '待办' : '下一项') : done ? '已完成' : '暂无任务'
  $('#home-task-next').textContent = overview && nextTask ? `${tasks.length - done} 项` : nextTask?.text || ''
  $('#home-focus-minutes').innerHTML = `${pad(minutes)} <span>MIN</span>`
  $('#home-focus-state').textContent = showTimer ? focusState : `${sessions.length} 轮`
  const longest = sessions.reduce((max, s) => Math.max(max, s.minutes), 0)
  $('#home-rate').textContent = tasks.length ? `${percent}%` : '—'
  $('#home-longest').textContent = longest ? pad(longest) : '—'
  $('#home-focus-task').textContent = showTimer ? focusTask?.text || '独立专注' :
    longest ? `平均 ${Math.round(minutes / sessions.length)} 分钟` : active ? '本轮未计入' : focusState
  $('#home-expense-total').textContent = money(total)
  $('#home-expense-month').textContent = `${expenses.length} 笔`
  const top = Math.max(...spending)
  $('#home-expense-last').textContent = top ? `${categories[spending.indexOf(top)]} · ${money(top)}` : '尚无记录'
  $('#home-note-count').textContent = pad(notes.length)
  $('#home-note-words').textContent = `${notes.reduce((n, r) => n + r.text.length, 0)} 字`
  $('#home-note-last').textContent = notes[0]?.text.split('\n', 1)[0] || '暂无随记'
  for (const value of document.querySelectorAll('.home-value strong')) value.classList.toggle('long', value.textContent.length > 9)
  $('#home-note-line').textContent = overview ? `近七天新增 ${density.slice(-7).reduce((a, b) => a + b, 0)} 篇随记` :
    `${new Set(notes.map(r => r.date)).size} 天有随记 · 共 ${notes.length} 篇`
}
export function renderTimer(ms, duration) {
  const s = Math.ceil(ms / 1000)
  const text = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`
  document.querySelectorAll('.time-left').forEach(el => {
    if (el.textContent !== text) el.textContent = text
  })
  document.querySelectorAll('.sweep').forEach(el => {
    el.style.strokeDashoffset = 100 * (1 - ms / duration)
  })
}
export function dashboard(data, date, state, range, list) {
  const summary = periodSummary(data, range)
  const { tasks, notes, done } = summary
  const progress = tasks.length ? done / tasks.length : 0
  const overview = range.unit === 'overview'
  const groups = overview ? dailyActions(data, date) : null
  const tabs = $('#action-tabs')
  const today = $('#home-brief [data-list=today]')
  const overdue = $('#home-brief [data-list=overdue]')
  const period = $('#home-brief > span')
  today.hidden = !overview
  period.hidden = overview
  tabs.hidden = !overview
  $('.tasks .progress').hidden = overview
  if (overview) {
    today.querySelector('span').textContent = groups.today.length ? `今日待办 ${groups.today.length} 项` : '今日已清空'
    overdue.hidden = !groups.overdue.length
    overdue.querySelector('span').textContent = `逾期 ${groups.overdue.length} 项`
    $('#count').textContent = `剩 ${groups.today.length + groups.overdue.length} 项`
    for (const tab of tabs.children) {
      const key = tab.dataset.list
      tab.setAttribute('aria-pressed', key === list)
      tab.querySelector('b').textContent = groups[key].length
    }
    const hint = { today: '今天没有待办', overdue: '没有逾期任务', review: '在任务中勾选「待复习」，到期后会显示在这里。' }
    $('#tasks').innerHTML = groups[list].map(r => taskRow(r, list !== 'today', list === 'overdue' && !r.sample)).join('') || empty(hint[list])
  } else {
    const dated = range.unit === 'week' || range.unit === 'month'
    overdue.hidden = true
    period.textContent = `${tasks.length - done} 项待办 · ${summary.sessions.length} 轮专注 · ${summary.minutes} 分钟`
    $('#count').innerHTML = `<b>${done}</b> / ${tasks.length}`
    $('.tasks .progress div').style.width = `${progress * 100}%`
    $('#tasks').innerHTML = tasks.slice(0, 4).map(r => taskRow(r, dated)).join('') || empty('暂无任务')
  }
  const previewNotes = notes.slice(0, 2)
  $('#notes').innerHTML = previewNotes.map(r => noteRow(r)).join('') || empty('暂无随记')
  $('.notes .more').hidden = data.notes.length <= previewNotes.length
  const { running, active, retry } = state
  const glyph = icon(retry ? 'RotateCcw' : running ? 'Pause' : 'Play')
  const command = retry ? '重试归档' : running ? '暂停' : active ? '继续' : '开始'
  const label = retry ? command : `${command}专注`
  document.body.toggleAttribute('data-retry', retry)
  if (document.body.dataset.view === 'home' || !document.body.dataset.view) $('#timer').innerHTML = timer(state, glyph + label, overview)
  else $('#timer').replaceChildren()
  homeDashboard(data, date, state, range, summary, groups)
  const rotor = $('.rotor-time button')
  rotor.setAttribute('aria-label', label)
  rotor.querySelector('.rotor-action').innerHTML = glyph + command
  const theme = $('[data-act="theme"]')
  theme.innerHTML = icon(data.settings.dark ? 'Sun' : 'Moon')
  theme.dataset.tip = data.settings.dark ? '浅色模式' : '深色模式'
  document.documentElement.dataset.theme = data.settings.dark ? 'dark' : 'light'
  if (data.settings.reduce && document.documentElement.dataset.reduce !== 'true') {
    for (const animation of document.getAnimations()) {
      if (animation.id === 'period' || animation.id === 'chart') animation.cancel()
    }
  }
  document.documentElement.dataset.reduce = data.settings.reduce
  hydrate()
  return progress
}

export function reviewDialog(data, date) {
  const review = reviewSummary(data, date)
  const rate = review.tasks.length ? Math.round(100 * review.done / review.tasks.length) : 0
  const overdue = review.overdue
  const next = review.nextTask
  const top = review.topCategory
  const taskAction = overdue.length ? '查看逾期待办' : '查看本周任务'
  return `${heading('CalendarCheck', '本周回顾')}
    <p class="review-period">${review.range.start} 至 ${review.range.end}</p>
    <div class="review-grid">
      <div class="review-stat"><span>任务完成</span><strong>${review.done} / ${review.tasks.length}</strong><small>${rate}%</small></div>
      <div class="review-stat"><span>专注时间</span><strong>${review.minutes} min</strong><small>${review.sessions.length} 轮</small></div>
      <div class="review-stat"><span>记录支出</span><strong>${money(review.total)}</strong><small>${review.expenses.length} 笔</small></div>
      <div class="review-stat"><span>有记录的天数</span><strong>${review.activeDays} 天</strong><small>${review.notes.length} 篇随记</small></div>
    </div>
    <section class="review-section">
      <div class="review-section-title"><span>下一步</span><b>${next ? 'OPEN' : 'CLEAR'}</b></div>
      <p>${next ? esc(next.text) : '本周没有未完成待办。'}</p>
      ${next ? `<small>${next.date}${next.important ? ' · 重要' : ''}</small>` : ''}
    </section>
    <section class="review-section">
      <div class="review-section-title"><span>需要处理</span><b>${overdue.length ? `${overdue.length} 项逾期` : '无逾期'}</b></div>
      ${overdue.length ? `<ul class="review-list">${overdue.slice(0, 3).map(task =>
        `<li><span>${esc(task.text)}</span><time>${task.date}</time></li>`).join('')}</ul>
        ${overdue.length > 3 ? `<small>还有 ${overdue.length - 3} 项逾期待办</small>` : ''}` :
        '<p class="review-muted">当前没有超过日期仍未完成的任务。</p>'}
    </section>
    <section class="review-section review-footnote">
      <div><span>本周重点支出</span><strong>${top ? `${esc(top.category)} · ${money(top.cents)}` : '尚无记录'}</strong></div>
      <div><span>记录密度</span><strong>${review.activeDays} / 7 天</strong></div>
    </section>
    <div class="actions review-actions">
      <button type="button" data-act="close">关闭</button>
      <button type="button" class="primary" data-act="review-go" data-hash="tasks" data-filter="${overdue.length ? 'pending' : 'all'}">
        ${icon('ListChecks')}<span>${taskAction}</span>
      </button>
    </div>`
}

export function panelShell(kind, filters) {
  const source = kind === 'notes' ? filters.source : kind
  const add = source === 'focus' ? restart + tool('minutes', '设置时长', 'SlidersHorizontal') : source === 'sessions' ? '' :
    tool('add', `新增${labels[source]}`, 'Plus', `data-kind="${source}"`)
  const filter = {
    tasks: `<div class="segments" role="group" aria-label="任务状态">${['所有状态', '待办', '已完成'].map((label, i) =>
      `<button data-act="filter" data-index="${i}" aria-pressed="${i === filters.task}">${label}<small></small></button>`).join('')}</div>`,
    notes: `<div class="search" role="search">
      <select name="source" aria-label="档案来源">${['notes', 'tasks', 'sessions'].map((key, i) =>
        `<option value="${key}" ${source === key ? 'selected' : ''}>${['随记', '任务记录', '专注记录'][i]}</option>`).join('')}</select>
      ${icon('Search')}<input type="search" aria-label="搜索档案" placeholder="${source === 'notes' ? '搜索正文' : '搜索任务名'}" value="${esc(filters.search)}"></div>`,
    expenses: '',
    focus: ''
  }[kind]
  const title = { expenses: '消费账本', tasks: '任务清单', notes: '记录档案', focus: '专注档案' }[kind]
  const budget = kind === 'expenses' ? tool('budget', '设置月预算', 'SlidersHorizontal') : ''
  if (kind !== 'notes') return `<div class="desk-head">
      <div class="desk-name">
        <div class="period-nav"></div>
        <h2><span id="panel-title">${title}</span>${budget}${add}${close}</h2>
      </div>
      <div class="desk-readings"></div>
      <div class="desk-source panel-controls">
        <time class="desk-clock"></time>
        <div class="period-modes" role="group" aria-label="记录周期"></div>${filter}
      </div>
    </div><div class="entries"></div>`
  const controls = `<div class="panel-controls">
      <h2>${icon(symbols[kind])}<span id="panel-title">${title}</span>${budget}${add}${close}</h2>
      <div class="period-modes" role="group" aria-label="记录周期"></div>
      <div class="period-nav"></div>${filter}
    </div>`
  return `<div class="desk-head">
      <div class="desk-name">
        <div class="desk-id">06 / JOURNAL</div>
        <h1>${{ notes: 'Rysta 的随记', tasks: '任务记录', sessions: '专注记录' }[source]}</h1>
      </div>
      <div class="desk-readings blog-stats"></div>
      <div class="desk-source">
        <time class="desk-clock"></time>
        <div class="feed-title"><span role="status"></span></div>
      </div>
    </div>
    <section class="feed">
      <div class="entries"></div>
    </section>
    <aside class="blog-side">
      ${controls}
      <section class="blog-months"><h3>${icon('CalendarCheck')}按月归档<small></small></h3><div></div></section>
    </aside>`
}

export function blogIndex(data, source, rows, range) {
  const all = data[source], months = new Map()
  for (const { date } of all) {
    const key = date.slice(0, 7)
    months.set(key, (months.get(key) || 0) + 1)
  }
  const unit = source === 'notes' ? '篇' : '条'
  $('.feed-title span').textContent = `当前显示 ${rows.length} ${unit}`
  $('.blog-stats').innerHTML = `<div><strong>${pad(all.length)}</strong><span>全部${labels[source] || '专注'}</span></div>
    <div><strong>${pad(new Set(all.map(r => r.date)).size)}</strong><span>记录天数</span></div>`
  $('.blog-months small').textContent = `${months.size} 个月`
  const peak = Math.max(1, ...months.values())
  $('.blog-months div').innerHTML = [...months.keys()].sort().reverse().map(month =>
    `<button data-act="archive-month" data-month="${month}" aria-current="${range.unit === 'month' && range.start.startsWith(month)}">
      <time datetime="${month}">${month.slice(0, 4)} 年 ${month.slice(5)} 月</time>
      <i aria-hidden="true" style="--share:${100 * months.get(month) / peak}%"></i><span>${months.get(month)} ${unit}</span></button>`
  ).join('') || empty('暂无归档')
}

function blogPost(row, index) {
  const { text, date, id, detail, source } = row
  const first = text.split('\n', 1)[0]
  const title = first.slice(0, 96) || '无标题随记'
  const excerpt = text.slice(title.length, title.length + 280).trim()
  return `<article class="slip post" data-row="${index}" data-id="${id}" data-kind="notes">
    <div class="post-meta"><time datetime="${date}"><small>${date.slice(0, 4)}</small>${date.slice(5).replace('-', '.')}</time>
      <span>${esc(detail)}</span></div>
    <button data-act="extract" data-index="${index}" aria-label="阅读 ${esc(title)}">
      <strong>${esc(title)}</strong>${excerpt ? `<span class="excerpt">${esc(excerpt)}</span>` : ''}
      <span class="read-link">阅读全文${icon('ArrowRight')}</span>
    </button>
    ${sourceLink(source)}
    <button class="note-row" data-act="edit" data-kind="notes" data-id="${id}" aria-label="编辑 ${esc(title)}">
      ${icon('Pencil')}<span>${esc(title)}</span></button>
  </article>`
}
const postLabel = row => row.text.split('\n', 1)[0].trim().slice(0, 96) || '无标题随记'
export function blogArticle(row, previous, next, related, renderPostBody) {
  const [first, ...lines] = row.text.split(/\r?\n/)
  const title = first.trim() || '无标题随记'
  const { body, headings } = renderPostBody
    ? renderPostBody(lines.join('\n'))
    : { body: lines.map(esc).join('<br>'), headings: [] }
  const minutes = Math.max(1, Math.ceil(row.text.length / 400))
  const toc = headings.map(block =>
    `<li><button type="button" data-act="jump-post" data-target="${block.id}">${esc(block.text)}</button></li>`).join('')
  const link = row.source ? sourceLink(row.source) : ''
  const adjacent = (item, label, glyph) => item
    ? `<button type="button" data-act="open-note" data-id="${item.id}">
        <small>${label}</small><strong>${esc(postLabel(item))}</strong>${icon(glyph)}
      </button>` : `<span class="post-nav-empty"><small>${label}</small><strong>没有更多随记</strong></span>`
  return `<article class="blog-article" data-id="${row.id}">
    <header class="post-header">
      <div class="post-toolbar"><button type="button" data-act="back-notes">${icon('ArrowLeft')}返回随记</button>
        <span>RYSTA / JOURNAL</span>
        <button type="button" data-act="edit" data-kind="notes" data-id="${row.id}">${icon('Pencil')}编辑</button>
      </div>
      <div class="post-kicker">${icon('NotebookPen')}随记专栏</div>
      <h1 class="post-title" id="panel-title" tabindex="-1">${esc(title)}</h1>
      <div class="post-meta">
        <time datetime="${row.date}">${esc(row.date)}</time>
        <span>${row.text.length} 字</span><span>阅读约 ${minutes} 分钟</span>
        ${row.detail ? `<span>${esc(row.detail)}</span>` : ''}${link}
      </div>
    </header>
    <div class="post-layout">
      <div class="post-body">${body || '<p>这篇随记还没有正文。</p>'}</div>
      <aside class="post-aside">
        ${toc ? `<nav class="post-toc" aria-label="文章目录"><strong>目录</strong><ol>${toc}</ol></nav>` : ''}
        <div class="post-note"><span>作者</span><strong>Rysta</strong><small>个人随记 · ${esc(row.date)}</small></div>
      </aside>
    </div>
    <nav class="post-nav" aria-label="文章导航">
      ${adjacent(previous, '上一篇', 'ArrowLeft')}${adjacent(next, '下一篇', 'ArrowRight')}
    </nav>
    ${related.length ? `<section class="post-related"><h2>继续阅读</h2>${related.map(item =>
      `<button type="button" data-act="open-note" data-id="${item.id}"><span>${esc(postLabel(item))}</span><small>${esc(item.date)}</small>${icon('ArrowRight')}</button>`
    ).join('')}</section>` : ''}
  </article>`
}
function paperFields(row) {
  const date = `<span><small>DATE</small><b>${esc(row.date)}</b></span>`
  if (row.kind === 'tasks') {
    const stateText = row.done ? 'COMPLETE' : row.overdue ? 'OVERDUE' : row.important ? 'PRIORITY' : 'OPEN'
    return {
      caption: `TASK / ${stateText}`,
      state: row.done ? 'done' : stateText.toLowerCase(),
      stateText,
      stamp: row.done ? 'CLOSED' : row.important ? 'P1' : 'TODO',
      fields: `${date}<span><small>STATE</small><b>${row.done ? '已完成' : row.overdue ? '已逾期' : '待办'}</b></span>
        <span><small>ROUTE</small><b>${row.important ? '重要事项' : '日常清单'}</b></span>`
    }
  }
  if (row.kind === 'expenses') {
    return {
      caption: `LEDGER / ${row.category}`,
      state: 'ledger',
      stateText: 'LEDGER',
      stamp: 'CNY',
      fields: `${date}<span><small>AMOUNT</small><b>${money(row.cents)}</b></span>
        <span><small>SHARE</small><i class="paper-share"><i style="width:${Math.round(row.weight * 100)}%"></i></i></span>`
    }
  }
  if (row.kind === 'sessions') {
    return {
      caption: 'FOCUS / SESSION',
      state: 'focus',
      stateText: 'SESSION',
      stamp: 'TRACE',
      fields: `${date}<span><small>TRACE</small><b>${esc(row.detail)}</b></span>
        <span><small>MODE</small><b>专注归档</b></span>`
    }
  }
  return {
    caption: 'FIELD / NOTE',
    state: 'note',
    stateText: 'NOTE',
    stamp: 'TEXT',
    fields: `${date}<span><small>LENGTH</small><b>${row.text.length} 字</b></span>
      <span><small>FORMAT</small><b>文字记录</b></span>`
  }
}
export function cassette(rows, index, preview = false, archive = false) {
  const { kind, text, date, id, detail } = rows[index]
  const edit = kind === 'sessions' || preview ? '' : tool('edit', '编辑记录', 'Pencil', `data-kind="${kind}" data-id="${id}"`)
  const title = text.split('\n', 1)[0]
  const profile = paperFields(rows[index])
  const status = `<strong class="paper-detail">${esc(detail)}</strong>`
  return `<article class="paper-card" data-id="${id}" data-kind="${kind}" data-state="${profile.state}"
      style="--position:${100 * (index + 1) / rows.length}%;${kind === 'expenses' ? categoryInk(rows[index].accent) : ''}"
      aria-label="${esc(labels[kind] ?? '专注')}：${esc(title)}">
    <div class="paper-head"><span class="paper-code">${pad(index + 1)}</span>
      <span class="paper-kind">${icon(symbols[kind] ?? 'Timer')}<span>${labels[kind] ?? '专注'}</span></span>
      <span class="paper-state"><i aria-hidden="true"></i>${profile.stateText}</span><span class="paper-series">${profile.caption}</span>
      <time>${date}</time>${archive && !preview ? `<button type="button" data-act="inspect-file" aria-haspopup="dialog"
        aria-label="三维检视与拆解">${icon('Layers')}<span>拆解</span></button>` : ''}${edit}${preview ? '' : tool('eject', '收回卡片', 'X')}</div>
    <div class="paper-text" tabindex="0">
      <div class="paper-copy"><div class="paper-overline"><small class="paper-kicker">${profile.caption}</small><span class="paper-stamp">${profile.stamp}</span></div>
        <span class="paper-title">${esc(title)}</span><span class="paper-body">${esc(text.slice(title.length))}</span>
        ${sourceLink(rows[index].source)}<div class="paper-rule" aria-hidden="true"><i></i><span></span></div></div>
      <aside class="paper-data">${profile.fields}</aside>
    </div>
    <div class="paper-foot">${kind === 'tasks' && !preview ? taskCheck(rows[index], status) : status}
      ${rows.length > 1 && !preview ? `${tool('back-card', '上一张', 'ChevronLeft')}<small>${index + 1} / ${rows.length}</small>${tool('next-card', '下一张', 'ChevronRight')}` : '<span class="bars"></span>'}</div>
  </article>`
}

const slip = (html, row, i) => {
  const state = row.kind === 'tasks' ? (row.done ? 'done' : row.overdue ? 'overdue' : row.important ? 'important' : 'pending') : row.kind
  const detail = row.kind === 'expenses' ? row.category : row.detail
  return `<article class="slip" data-row="${i}" data-id="${row.id}" data-kind="${row.kind}" data-state="${state}"
      ${row.kind === 'expenses' ? `style="--share:${row.weight * 100}%;${categoryInk(row.accent)}"` : ''}
      aria-label="${String(i + 1).padStart(2, '0')} ${esc(labels[row.kind] ?? '专注')}：${esc(row.text)}">
    <div class="slip-head"><span class="slip-index">${pad(i + 1)}</span>
      <span class="slip-tag">${esc(detail)}</span><time datetime="${row.date}">${monthDay(row.date)}</time></div>
    <div class="slip-body">${html}${sourceLink(row.source)}</div>
    ${tool('extract', '抽出卡片', 'PanelsTopLeft', `data-index="${i}"`)}</article>`
}
function deskReadings(value, label, count, unit) {
  $('#panel .desk-readings').innerHTML = `<div class="total"><strong>${value}</strong><span>${label}</span></div>
    <div><strong>${count}</strong><span>${unit}</span></div>`
}

export function entries(data, date, kind, filters, rows, phase, range, ledger) {
  if (kind === 'tasks') {
    const tasks = filters.task ? periodRows(data.tasks, range) : rows
    const done = tasks.filter(r => r.done).length
    const counts = [tasks.length, tasks.length - done, done]
    deskReadings(`${done} / ${tasks.length}`, '已完成 / 任务总数', tasks.length ? `${Math.round(done / tasks.length * 100)}%` : '—', '完成率')
    document.querySelectorAll('#panel [data-act=filter] small').forEach((el, i) => { el.textContent = counts[i] })
  }
  if (kind === 'tasks' || kind === 'notes') {
    if (kind === 'notes' && filters.source === 'notes') return rows.map(blogPost).join('') ||
      empty(filters.search.trim() ? '没有匹配的随记' : '这段时间还没有随记')
    return rows.map((r, i) => slip(r.kind === 'sessions' ?
      `<button class="note-row" data-act="extract" data-index="${i}"><span>${esc(r.text)}</span></button>`
      : taskRow(r), r, i)).join('') ||
      empty(kind === 'tasks' ? '没有符合条件的任务' : '没有符合条件的记录')
  }
  if (kind === 'expenses') {
    const { category, ledgerReturn } = filters
    const { count, total, stats, budget, usage } = ledger
    deskReadings(money(total), `${periodTitle(range, date)}支出`, count, '支出笔数')
    return `${ledgerReturn ? `<button data-act="return-month">${icon('ChevronLeft')}返回 ${ledgerReturn.title}</button>` : ''}
      ${budget ? `<div class="budget${usage > 1 ? ' over' : ''}">
        <span>月预算 ${money(budget)}</span><b>${usage > 1 ? '超支' : '剩余'} ${money(Math.abs(budget - total))}</b>
        <div class="progress"><div style="width:${Math.min(100, 100 * usage)}%"></div></div></div>` : ''}
      ${stats.map(({ name, cents: n, accent }) => `<button class="stat" data-act="category" data-category="${name}"
        style="${categoryInk(accent)}" aria-pressed="${name === category}">
        <span>${name}</span><span class="progress"><i style="width:${n / total * 100}%"></i></span>${money(n)}</button>`).join('')}
      <h3 class="subtotal" aria-live="polite">${category ? `${category}小计 · ${rows.length} 笔 · ${money(sum(rows))}
        <button data-act="category" data-category="">全部</button>` : '支出明细'}</h3>
      ${rows.map((r, i) => slip(expenseRow(r), r, i)).join('') || empty(category ? '该分类暂无记录' : '本期尚无记录')}`
  }
  const history = periodRows(data.sessions, range)
  const minutes = sessionMinutes(history)
  deskReadings(`${minutes} min`, `${periodTitle(range, date)}专注`, history.length, '完成轮数')
  $('#focus-rail-minutes').textContent = `${pad(minutes)} MIN / ${range.unit.toUpperCase()}`
  const hours = Array(24).fill(0)
  for (const session of history) hours[new Date(session.until).getHours()]++
  const peak = Math.max(...hours, 1)
  $('#focus-hours').innerHTML = hours.map((n, h) =>
    `<i style="--level:${n / peak}" title="${pad(h)}:00 – ${pad(h)}:59 · ${n} 轮"></i>`).join('')
  const active = data.timer.until || data.timer.remaining < data.timer.minutes * 60000
  const recent = !active && history[0]
  const tasks = new Map(data.tasks.map(task => [task.id, task]))
  const task = tasks.get(data.timer.taskId || recent?.taskId)
  const source = recent?.source || task?.source
  const context = task || source ? `<div class="focus-context"><div><span>${recent ? '上次任务' : '当前任务'}</span>
    <strong>${esc(task?.text || sourceTitle(source))}</strong>${sourceLink(source)}</div>
    ${task ? `<button class="return-task" data-act="return-task" data-id="${task.id}">${icon('ChevronLeft')}返回任务</button>` : ''}</div>` : ''
  const sessions = history.map((s, i) => {
    const linked = tasks.get(s.taskId)
    const stamp = `${s.date} / ${new Date(s.until).toTimeString().slice(0, 5)}`
    return `<div class="session"><time>${stamp}</time><strong>${s.minutes} 分钟</strong>
      <span>${esc(linked?.text || '独立专注')}</span>
      <button class="write-note" data-act="recap" data-index="${i}" data-id="${s.until}"
        aria-label="写小结 · 安排复习（${stamp}）">${icon('NotebookPen')}写小结</button>
      ${sourceLink(s.source || linked?.source)}</div>`
  }).join('')
  return `${context}<div class="focus-panel-status"><span>当前节奏</span><strong>${phase}</strong></div>
    <div class="focus-panel-setting"><span>本轮时长</span><strong>${data.timer.minutes} MIN</strong></div>
    <h3>已完成的专注</h3>
    ${sessions || empty('暂无完成记录')}`
}
export function conflictMessage(row) {
  const detail = row?.category ? `${row.category} · ${money(row.cents)}` :
    row?.done === undefined ? '' : `${row.done ? '已完成' : '待办'}${row.important ? ' · 重要' : ''}`
  return `<div class="conflict" role="alert">
    <strong>其他窗口已${row ? '修改' : '删除'}此记录</strong>
    ${row ? `<p>${row.date} ${detail}\n${esc(row.text)}</p>` : ''}
    <button type="button" data-act="latest">${row ? '采用最新版本' : '放弃草稿'}</button>
  </div>`
}
function taskFlags(row) {
  return `<div class="pair">
    <label class="switch">${icon('Flag')}标为重要<input type="checkbox" name="important" ${row?.important ? 'checked' : ''}></label>
    <label class="switch">${icon('BookOpen')}待复习<input type="checkbox" name="review" ${row?.review ? 'checked' : ''}></label>
  </div>${row?.done ? '' : `<div class="review-options review-shortcuts" role="group" aria-label="从今天起设置复习日期">
    ${reviewIntervals.map(n => `<button type="button" data-act="review-date" data-days="${n}">${n} 天后</button>`).join('')}
  </div>`}`
}
function knowledgeField(source = '') {
  return `<div class="knowledge-field">
    <label for="knowledge">知识库链接（选填）</label>
    <a target="_blank" rel="noopener noreferrer" href="${esc(source || 'https://rysta.pages.dev/')}"><span>${source ? '打开原文' : '浏览知识库'}</span>${icon('ArrowUpRight')}</a>
    <input id="knowledge" name="knowledge" inputmode="url" autocomplete="off" spellcheck="false"
      placeholder="粘贴 rysta.pages.dev 文章或章节链接" value="${esc(source)}" aria-describedby="knowledge-error">
    <small id="knowledge-error" role="alert" hidden>请粘贴 https://rysta.pages.dev/ 下的文章或章节链接。</small>
  </div>`
}
export function recapForm(date, session, task) {
  const source = session.source || task?.source
  const title = task?.text || (source ? sourceTitle(source) : '')
  const time = new Date(session.until).toTimeString().slice(0, 5)
  return `${heading('NotebookPen', '专注小结')}
    <form class="study-form recap" data-kind="recap" data-id="">
      <div class="recap-session">
        <span>${session.date} · ${time} 结束 · ${session.minutes} 分钟</span>
        <strong>${esc(title || '独立专注')}</strong>
        ${task && !task.done ? `<label class="switch">完成这项任务<input type="checkbox" name="complete"></label>` :
          task ? '<span>任务已完成</span>' : ''}
      </div>
      <div class="recap-note">
        <label for="recap-text">随记（选填）</label>
        <input name="date" type="date" aria-label="随记日期" min="0001-01-01" max="9999-12-31" value="${date}">
        <textarea id="recap-text" name="text" rows="6" maxlength="${noteLimit}" autofocus placeholder="学到了什么？还有哪里没想通？"></textarea>
      </div>
      <div class="recap-review">
        <div class="review-caption"><span id="review-title">下次复习</span><output name="reviewDate">从今天起</output></div>
        <div class="review-options" role="radiogroup" aria-labelledby="review-title">
          ${[0, ...reviewIntervals].map(n => `<label>
            <input type="radio" name="reviewDays" value="${n}" ${n ? '' : 'checked'}>${n ? `${n} 天` : '不安排'}
          </label>`).join('')}
        </div>
        <label hidden>复习内容<input name="reviewText" maxlength="100" disabled placeholder="给复习任务起个名字" value="${esc(title.slice(0, 100))}"></label>
      </div>
      ${knowledgeField(source)}
      <label>明天接着做（选填）<input name="nextTask" maxlength="100" placeholder="另建一项明日待办"></label>
      <div class="actions"><button type="button" data-act="close">取消</button>
        <button class="primary" type="submit">${icon('Check')}保存小结</button></div>
    </form>`
}
export function editForm(kind, date, row, study) {
  const text = esc(row?.text || '')
  const value = row?.date || date
  const expense = kind === 'expenses'
  const targets = study?.targets
  const del = row?.id ? tool('delete', '删除', 'Trash2') : ''
  if (kind === 'resources') return `${heading('Library', row ? '编辑收藏' : '新增收藏')}
    <form data-kind="resources" data-id="${row?.id || ''}">
      <label>标题<input name="text" maxlength="120" required autofocus value="${text}"></label>
      <label>链接<input name="url" inputmode="url" autocomplete="off" spellcheck="false" required
        placeholder="https://" value="${esc(row?.url || '')}" aria-describedby="url-error">
        <small id="url-error" role="alert" hidden></small></label>
      <div class="pair">
        <label>类型<select name="type">${resourceTypes.map(t => `<option ${row?.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="switch">待读<input type="checkbox" name="unread" ${row && !row.unread ? '' : 'checked'}></label>
      </div>
      <label>标签（选填）<input name="tags" placeholder="空格或逗号分隔，最多 8 个"
        value="${esc(row?.tags.join(' ') || '')}" aria-describedby="tags-error">
        <small id="tags-error" role="alert" hidden></small></label>
      <div class="actions">${del}<button class="primary" type="submit">${icon('Check')}保存</button></div>
    </form>`
  return `${study ? heading('BookOpen', '加入今日') : heading(symbols[kind], (row?.id ? '编辑' : '新建') + labels[kind])}
    <form data-kind="${kind}" data-id="${row?.id || ''}"${study ? ' class="study-form"' : ''}>
      ${targets?.length ? `<label class="study-destination">保存到<select name="destination" required>
        ${targets.length > 1 ? '<option value="">请选择要保存的账号</option>' : ''}
        ${targets.map(({ label }, i) => `<option value="${i}">账号副本 · ${esc(label)}</option>`).join('')}
        <option value="local">本机存档（未登录）</option>
      </select></label>` : targets ? `<div class="study-destination"><b>保存到本机存档</b>
        <small>未检测到已打开的账号副本。</small></div>` : ''}
      ${kind === 'notes' ? `<label>随记内容<textarea name="text" rows="18" maxlength="${noteLimit}" required autofocus>${text}</textarea></label>` :
        `<label>${expense ? '支出项目' : '任务名称'}<input name="text" maxlength="100" required autofocus value="${text}"></label>`}
      ${expense ? `<div class="pair"><label>金额 (¥)<input name="amount" inputmode="decimal" aria-required="true" aria-describedby="amount-error"
        value="${row ? (row.cents / 100).toFixed(2) : ''}" placeholder="0.00">
        <small id="amount-error" role="alert" hidden></small></label>
        <label>分类<select name="category">${categories.map(c => `<option ${row?.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>` : ''}
      <label>日期<input name="date" type="date" min="0001-01-01" max="9999-12-31" required value="${value}"></label>
      ${expense ? '' : knowledgeField(row?.source)}
      ${kind === 'tasks' ? taskFlags(row) : ''}
      <div class="actions">${del}<button class="primary" type="submit">${icon('Check')}保存</button></div>
    </form>`
}
export function smartCaptureForm(result) {
  const expense = result.kind === 'expenses'
  const task = result.kind === 'tasks'
  const text = esc(result.text || '')
  const amount = esc(result.amount || '')
  return `${heading('Sparkles', '智能填写')}
    <p class="answer capture-summary">${esc(result.message)}</p>
    <div class="segments capture-kind" role="group" aria-label="记录类型">
      <button type="button" data-act="capture-kind" data-kind="tasks" aria-pressed="${task}">${icon('ListChecks')}任务</button>
      <button type="button" data-act="capture-kind" data-kind="expenses" aria-pressed="${expense}">${icon('Wallet')}账单</button>
    </div>
    <form data-kind="capture">
      <input type="hidden" name="kind" value="${result.kind}">
      <label><span data-capture-label>${task ? '任务名称' : '支出项目'}</span>
        <input name="text" maxlength="100" required autofocus value="${text}"></label>
      <div class="pair capture-expense-fields" ${expense ? '' : 'hidden'}>
        <label>金额 (¥)<input name="amount" inputmode="decimal" value="${amount}" placeholder="0.00">
          <small id="amount-error" role="alert" hidden></small></label>
        <label>分类<select name="category">${categories.map(c => `<option ${result.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      </div>
      <label>日期<input name="date" type="date" min="0001-01-01" max="9999-12-31" required value="${result.date}"></label>
      <div class="capture-task-fields" ${task ? '' : 'hidden'}>${knowledgeField(result.source)}${taskFlags(result)}</div>
      <div class="actions"><button class="primary" type="submit">${icon('Check')}保存</button></div>
    </form>`
}
export function settingsForm(data, demo, cloudStatus) {
  const samples = [...data.tasks, ...data.notes].some(r => r.sample)
  const preferences = `${heading('Settings', '终端设置')}
    ${[['dark', '深色模式'], ['reduce', '减少动态效果'], ['sound', '专注结束提示音']].map(([name, label]) =>
      `<label class="switch">${label}<input type="checkbox" data-setting="${name}" ${(data.settings[name] ?? true) ? 'checked' : ''}></label>`).join('')}`
  if (demo) return `${preferences}
    <a class="more" href="./">退出演示${icon('ArrowRight')}</a>
    <p class="hint">演示数据 · 刷新后还原</p>`
  return `${preferences}
    <h3>本机数据</h3>
    <div class="pair">
      <button data-act="export">${icon('Download')}导出备份</button>
      <button data-act="import">${icon('Upload')}恢复备份</button>
      <input type="file" id="restore" accept=".json" hidden>
    </div>
    ${samples ? '<button data-act="samples" class="clear-samples">清除示例任务和随记</button>' : ''}
    <button class="cloud-link" data-act="cloud">${icon('RefreshCw')}云端同步<span>${esc(cloudStatus)}</span>${icon('ArrowRight')}</button>
    <div><a class="more" href="?demo=1">${icon('LayoutGrid')}查看演示数据${icon('ArrowRight')}</a></div>
    <p class="hint">Rysta 的数字终端 · 此浏览器本地存储 · 备份为明文 JSON</p>`
}

export function compareSnapshots(local, next, label) {
  const counters = { tasks: '任务', notes: '随记', expenses: '支出', sessions: '专注记录', resources: '收藏' }
  const status = timer => {
    const seconds = Math.ceil(timeLeft(timer, Date.now()) / 1000)
    const state = timer.until ? (seconds ? '进行中' : '已到期') :
      timer.remaining < timer.minutes * 60000 ? '已暂停' : '未开始'
    return `${state}<br>${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`
  }
  return `<table class="backup-compare"><thead><tr><th>内容</th><th>当前</th><th>${label}</th></tr></thead>
    <tbody>${Object.entries(counters).map(([key, title]) =>
      `<tr><th scope="row">${title}</th><td>${local ? local[key]?.length ?? 0 : '未知'}</td><td>${next ? next[key]?.length ?? 0 : '—'}</td></tr>`).join('')}
    <tr><th scope="row">专注计时</th><td>${local ? status(local.timer) : '未知'}</td><td>${next ? status(next.timer) : '—'}</td></tr></tbody>
  </table>`
}

export function authForm(register = false, email = '', message = '') {
  return `${heading('RefreshCw', register ? '注册同步账号' : '登录云端同步')}
    <p class="answer">${esc(message || '登录后先对比本机和云端存档，确认后才同步。')}</p>
    <form data-kind="auth" data-mode="${register ? 'signup' : 'login'}">
      <label>邮箱<input name="email" type="email" autocomplete="username" value="${esc(email)}" required autofocus></label>
      <label>密码<input name="password" type="password" autocomplete="${register ? 'new' : 'current'}-password"
        ${register ? 'minlength="8" placeholder="至少 8 个字符"' : ''} required></label>
      <small role="alert" hidden></small>
      <div class="actions"><button type="button" data-act="cloud-mode">${register ? '已有账号，登录' : '注册账号'}</button>
        <button class="primary" type="submit">${register ? '注册' : '登录'}</button></div>
    </form>
    <p class="hint">登录状态保留在此标签页。退出后，账号副本仍保存在这台设备上。</p>`
}

function cloudDifference(diff, first) {
  const { onlyLocal, onlyRemote, changed, identical, protectUpload, protectDownload } = diff
  const warning = protectUpload ? '本机没有个人记录，已阻止上传。建议下载云端存档。' :
    protectDownload && !first ? '云端没有个人记录，已阻止下载覆盖。' : ''
  const summary = onlyLocal || onlyRemote || changed ? `<dl class="cloud-stats">
    <div><dt>本机独有</dt><dd>${onlyLocal}</dd></div>
    <div><dt>云端独有</dt><dd>${onlyRemote}</dd></div>
    <div><dt>内容不同</dt><dd>${changed}</dd></div>
  </dl>` : `<p>${identical ? icon('CircleCheck') + '本机与云端内容一致' : '个人记录相同，计时、设置、示例或顺序有差异'}</p>`
  return `<div class="cloud-diff">${summary}${warning ? `<strong class="cloud-warning">${icon('Info')}${warning}</strong>` : ''}</div>`
}

export function cloudForm({ email, id }, local, { remote, first, message, diff }) {
  const status = remote ? `云端版本 ${remote.revision} · ${new Date(remote.updatedAt).toLocaleString('zh-CN')}` : '云端还没有存档'
  return `${heading('RefreshCw', '云端同步')}
    <div class="cloud-user"><span title="${esc(email)}">${esc(email)}</span><small>#${esc(id.slice(-6))}</small><button data-act="cloud-logout">退出登录</button></div>
    <p class="cloud-status" role="status">${esc(message || status)}</p>
    ${message ? '' : `${remote ? cloudDifference(diff, first) : ''}${compareSnapshots(local, remote?.data, '云端')}
      <p class="hint">${first ? '首次同步会保留原本机存档，改用账号副本。' : '本机修改需手动上传。'}差异不计示例，整份同步，不合并记录。</p>
      <div class="pair">
        <button data-act="cloud-upload" ${diff.protectUpload ? 'disabled' : ''}>${icon('Upload')}上传本机</button>
        <button data-act="cloud-download" ${!remote || (!first && diff.protectDownload) ? 'disabled' : ''}>${icon('Download')}下载云端</button>
      </div>`}
    <div class="actions">
      ${local ? `<button data-act="export">${icon('Download')}导出备份</button>` : ''}
      ${local ? '<button data-act="cloud-history">恢复点</button>' : ''}
      <button data-act="cloud">${icon('RefreshCw')}重新对比</button>
    </div>`
}
