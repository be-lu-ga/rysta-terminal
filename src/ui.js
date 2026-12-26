import {
  createElement, LayoutGrid, ListChecks, Timer, Wallet, NotebookPen, Moon, Sun,
  Maximize, Minimize, Settings, Plus, ArrowUpRight, ChevronLeft, ChevronRight, ScanLine,
  SlidersHorizontal, Sparkles, ArrowUp, Orbit, Layers, Scan, Play, Pause, RotateCcw,
  Check, X, ArrowRight, Trash2, Download, Upload, Search, Pencil, Info, Flag,
  CircleCheck, ListTodo, BookOpen, Coffee, Car, ShoppingBag, Gamepad2, Ellipsis
} from 'lucide'
import { categories, todayTasks, money, sum, focusMinutes, pad } from './data.js'

const icons = { LayoutGrid, ListChecks, Timer, Wallet, NotebookPen, Moon, Sun, Maximize, Minimize,
  Settings, Plus, ArrowUpRight, ChevronLeft, ChevronRight, ScanLine, SlidersHorizontal, Sparkles,
  ArrowUp, Orbit, Layers, Scan, Play, Pause, RotateCcw, Check, X, ArrowRight, Trash2, Download,
  Upload, Search, Pencil, Info, Flag, CircleCheck, ListTodo, BookOpen, Coffee, Car, ShoppingBag, Gamepad2, Ellipsis }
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
export const heading = (glyph, title) => `<h2>${icon(glyph)}${title}${close}</h2>`
const empty = text => `<p class="empty">${text}</p>`
const monthDay = date => date.slice(5).replace('-', '/')
const taskRow = (r, full = false) => `
  <div class="task-row ${r.done ? 'done' : ''}">
    <button class="check" data-act="check" data-id="${r.id}" role="checkbox"
      aria-checked="${r.done}" aria-label="${esc(r.text)}"><span>${r.done ? icon('Check') : ''}</span></button>
    <button class="row-link" data-act="edit" data-kind="tasks" data-id="${r.id}">
      <span>${esc(r.text)}</span>${r.important ? '<b class="priority" title="重要"></b>' : ''}
      ${full ? `<small>${monthDay(r.date)}</small>` : ''}
    </button>
  </div>`
export function noteRow(r, full = false) {
  const [title, ...body] = r.text.split('\n')
  return `<button class="note-row" data-act="edit" data-kind="notes" data-id="${r.id}">
    <span>${esc(title)}</span><small>${monthDay(r.date)}</small>
    ${full && body.length ? `<p>${esc(body.join(' '))}</p>` : ''}</button>`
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
      <button type="submit" class="primary">${icon('ArrowUp')}提交</button>
    </form>
    <div class="model-result" role="status"></div>`
}
function expenseRow(r) {
  return `<button class="expense-row" data-act="edit" data-kind="expenses" data-id="${r.id}">
    ${icon(itemIcon[categories.indexOf(r.category)])}<span>${esc(r.text)}<small>${r.category} · ${monthDay(r.date)}</small></span>
    <strong>${money(r.cents)}</strong></button>`
}
function timer(data) {
  const running = !!data.timer.until
  const paused = !running && data.timer.remaining < data.timer.minutes * 60000
  const ticks = Array.from({ length: 60 }, (_, i) =>
    `<line x1="92" y1="4" x2="92" y2="${i % 5 === 0 ? 15 : 10}" transform="rotate(${i * 6} 92 92)" />`).join('')
  return `<div class="dial">
    <svg viewBox="0 0 184 184" aria-hidden="true">
      <g>${ticks}</g><circle class="rail" r="73" cx="92" cy="92"/>
      <circle class="sweep" r="73" cx="92" cy="92" pathLength="100" transform="rotate(-90 92 92)"/>
      <circle class="pivot" r="3.6" cx="92" cy="19"/>
    </svg>
    <div><strong class="time-left"></strong><span>${running ? '专注中' : paused ? '已暂停' : '专注模式'}</span></div>
  </div>
  <div class="timer-actions">
    <button class="primary" data-act="play">${icon(running ? 'Pause' : 'Play')}${running ? '暂停专注' : paused ? '继续专注' : '开始专注'}</button>
    ${tool('restart', '重置计时', 'RotateCcw')}
  </div>`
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
export function dashboard(data, date) {
  const tasks = todayTasks(data, date)
  const done = tasks.filter(t => t.done).length
  const progress = tasks.length ? done / tasks.length : 0
  $('#count').innerHTML = `<b>${done}</b> / ${tasks.length}`
  $('.progress div').style.width = `${progress * 100}%`
  $('#tasks').innerHTML = tasks.slice(0, 4).map(r => taskRow(r)).join('') || empty('今天还没有任务')
  $('#notes').innerHTML = data.notes.slice(0, 2).map(r => noteRow(r)).join('') || empty('暂无随记')
  $('#timer').innerHTML = timer(data)
  const theme = $('[data-act="theme"]')
  theme.innerHTML = icon(data.settings.dark ? 'Sun' : 'Moon')
  theme.dataset.tip = data.settings.dark ? '浅色模式' : '深色模式'
  document.documentElement.dataset.theme = data.settings.dark ? 'dark' : 'light'
  document.documentElement.dataset.reduce = data.settings.reduce
  hydrate()
  return progress
}
export function panelShell(kind, filters) {
  const add = kind === 'focus' ? tool('minutes', '设置时长', 'SlidersHorizontal') :
    `<button data-act="add" data-kind="${kind}" class="primary">${icon('Plus')}新增${labels[kind]}</button>`
  const filter = {
    tasks: `<div class="segments">${['今天', '待办', '全部', '已完成'].map((label, i) =>
      `<button data-act="filter" data-index="${i}" aria-pressed="${i === filters.task}">${label}</button>`).join('')}</div>`,
    notes: `<label class="search">${icon('Search')}<input type="search" aria-label="搜索随记" placeholder="搜索随记" value="${esc(filters.search)}"></label>`,
    expenses: `<input type="month" aria-label="账本月份" value="${filters.month}">`,
    focus: ''
  }[kind]
  return `${heading(symbols[kind], { expenses: '消费账本', tasks: '任务清单', notes: '随记', focus: '专注档案' }[kind])}
    <div class="panel-controls">${filter}${add}</div><div class="entries"></div>`
}
export function entries(data, date, kind, filters) {
  if (kind === 'tasks') {
    const list = data.tasks.filter(r => [r.date === date, !r.done, true, r.done][filters.task])
    return list.map(r => taskRow(r, true)).join('') || empty('没有符合条件的任务')
  }
  if (kind === 'notes') {
    const list = data.notes.filter(r => r.text.toLowerCase().includes(filters.search.trim().toLowerCase()))
    return list.map(r => noteRow(r, true)).join('') || empty('没有符合条件的随记')
  }
  if (kind === 'expenses') {
    const list = data.expenses.filter(r => r.date.startsWith(filters.month)).sort((a, b) => b.date.localeCompare(a.date))
    const total = sum(list)
    const stats = categories.map(c => [c, sum(list.filter(r => r.category === c))]).filter(([, n]) => n)
    return `<div class="total"><span>本月支出 · ${list.length} 笔</span><strong>${money(total)}</strong></div>
      ${stats.map(([name, n]) => `<div class="stat"><span>${name}</span>
        <div class="progress"><div style="width:${n / total * 100}%"></div></div>${money(n)}</div>`).join('')}
      <h3>支出明细</h3>${list.map(expenseRow).join('') || empty('本月尚无记录')}`
  }
  return `${timer(data)}<div class="total"><span>今日已专注</span><strong>${focusMinutes(data, date)} min</strong></div>
    <h3>已完成的专注</h3>${data.sessions.map(s =>
      `<div class="session"><span>${s.date} · ${new Date(s.until).toTimeString().slice(0, 5)}</span>${s.minutes} 分钟</div>`).join('') || empty('暂无完成记录')}`
}
export function editForm(kind, date, row) {
  const text = esc(row?.text || '')
  const value = row?.date || date
  const expense = kind === 'expenses'
  const del = row ? tool('delete', '删除', 'Trash2') : ''
  return `${heading(symbols[kind], (row ? '编辑' : '新建') + labels[kind])}
    <form data-kind="${kind}" data-id="${row?.id || ''}">
      ${kind === 'notes' ? `<label>随记内容<textarea name="text" rows="7" maxlength="4000" required autofocus>${text}</textarea></label>` :
        `<label>${expense ? '支出项目' : '任务名称'}<input name="text" maxlength="100" required autofocus value="${text}"></label>`}
      ${expense ? `<div class="pair"><label>金额 (¥)<input name="amount" inputmode="decimal" required maxlength="10"
        value="${row ? (row.cents / 100).toFixed(2) : ''}" placeholder="0.00"></label>
        <label>分类<select name="category">${categories.map(c => `<option ${row?.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>` : ''}
      <label>日期<input name="date" type="date" min="0001-01-01" max="9999-12-31" required value="${value}"></label>
      ${kind === 'tasks' ? `<label class="switch">${icon('Flag')}标为重要<input type="checkbox" name="important" ${row?.important ? 'checked' : ''}></label>` : ''}
      <div class="actions">${del}<button class="primary" type="submit">${icon('Check')}保存</button></div>
    </form>`
}
export function settingsForm(data) {
  const samples = [...data.tasks, ...data.notes].some(r => r.sample)
  return `${heading('Settings', '终端设置')}
    ${[['dark', '深色模式'], ['reduce', '减少动态效果'], ['sound', '专注结束提示音']].map(([name, label]) =>
      `<label class="switch">${label}<input type="checkbox" data-setting="${name}" ${data.settings[name] ? 'checked' : ''}></label>`).join('')}
    <h3>本机数据</h3>
    <div class="pair">
      <button data-act="export">${icon('Download')}导出备份</button>
      <button data-act="import">${icon('Upload')}恢复备份</button>
      <input type="file" id="restore" accept=".json" hidden>
    </div>
    ${samples ? '<button data-act="samples" class="clear-samples">清除示例任务和随记</button>' : ''}
    <p class="hint">PIRTEN / 01 · 此浏览器本地存储 · 备份为明文 JSON</p>`
}
