import '@fontsource-variable/space-grotesk'
import { enhanceArticle } from './article.js'
import { day, id, fresh, validate, pad, cents, newTimer, finishTimer, applyRecap, timeLeft, interpret, cardRows, inPeriod, periodRange, periodRows, shiftPeriod, ledgerSummary, knowledgeLink, resourceLink, resourceTags, noteLimit } from './data.js'
import { $, esc, icon, hydrate, heading, dashboard, reviewDialog, entries, blogIndex, blogArticle, panelShell, renderTimer, editForm, recapForm, smartCaptureForm, settingsForm, modelForm, noteRow, cassette, conflictMessage, periodControls, periodTitle, animatePeriod, sourceLink, sourceTitle, authForm, cloudForm, compareSnapshots } from './ui.js'
import { ask, localModels, searchNotes } from './models.js'
import { demoData } from './demo.js'
import { mountGrowth } from './growth-view.js'
import { mountLibrary } from './library-view.js'
import { loadSnapshot, readSnapshot, saveSnapshot, backupCloud, readBackup, signalKey } from './storage.js'
import { syncSummary } from './sync.js'
import cloud from './supabase.js'
import { shareStudyTarget, studyTargets } from './study-target.js'
import { dailyBrief } from './daily.js'

const demo = document.documentElement.dataset.demo === 'true'
const daily = dailyBrief(demo, popup, closeEditor, () => growth?.update(data, date, daily.checkIns))
// Email confirmation returns a fragment. Only an explicit password login opens a workspace.
const emailReturn = !demo && cloud.configured && /^#(access_token|error)=/.test(location.hash)
if (emailReturn) history.replaceState(null, '', location.pathname + location.search)
const growthShowcase = demo && new URLSearchParams(location.search).get('growth-demo') === '1'
const panel = $('#panel'), editor = $('#editor'), toast = $('#toast')
const filters = { task: 0, source: 'notes', search: '', category: '', ledgerReturn: null, list: 'today' }
const periods = {
  home: { unit: 'overview' }, tasks: { unit: 'day' }, focus: { unit: 'day' },
  expenses: { unit: 'month' }, notes: { unit: 'all' }
}
const card = $('#cassette')
const specimen = $('#specimen')
const leaders = $('#leaders')
let rows = [], selected = -1, linked = null, revealHandle, swipe, pendingRead, postId = '', notesReturn = null
let date = day(), current = '', scene, toastHandle, confirmAction, audio, taskProgress = 0
let raw, data, modelRequest, modelQuery = '', locked = false, sceneError = false, sceneReady
let storageBackend = 'indexeddb', revision = 0, writeQueue = Promise.resolve(), ready = false
let localSlot, cloudRequest, comparison
let draft, pendingExit, returnFocus, restoring = false
let pageUrl = location.href
let taskPosition, taskTarget, failedArchive, finishPending = false
let growth, library

function rangeFor(view = current || 'home') {
  const { unit, anchor } = periods[view]
  return periodRange(unit, anchor || date)
}
function setPeriod(unit, anchor) {
  const view = current || 'home'
  const previous = rangeFor()
  const range = periodRange(unit, anchor || date)
  if (unit === previous.unit && range.start === previous.start) return
  const order = ['overview', 'day', 'week', 'month', 'all']
  const direction = unit === previous.unit ? Math.sign(range.anchor.localeCompare(previous.anchor))
    : Math.sign(order.indexOf(unit) - order.indexOf(previous.unit))
  // An unpinned period follows the local clock at midnight.
  periods[view] = inPeriod(date, range) ? { unit } : { unit, anchor }
  if (current === 'expenses') {
    filters.category = ''
    filters.ledgerReturn = null
  }
  if (current === 'tasks') taskPosition = null
  const transition = !data.settings.reduce && { unit, direction }
  if (current) {
    paintEntries(transition)
    const port = panel.querySelector('.port')
    if (port) port.scrollTop = 0
  } else render()
  if (transition) animatePeriod(current ? panel : $('.home-dashboard'), transition)
}
function turnPeriod(step) {
  const { unit, anchor } = rangeFor()
  const next = shiftPeriod(unit, anchor, step)
  if (next) setPeriod(unit, next)
}
function entryDate() {
  const range = rangeFor()
  return current === 'focus' || inPeriod(date, range) ? date : range.anchor
}

function toastHost() {
  return editor.open ? editor : $('dialog:modal') || document.body
}
function alertUser(message, label, action) {
  const el = toast
  el.textContent = message
  if (action) {
    const button = document.createElement('button')
    button.textContent = label
    button.onclick = async () => {
      el.classList.remove('show')
      button.remove()
      await action()
    }
    el.append(button)
  }
  toastHost().append(el)
  el.classList.add('show')
  clearTimeout(toastHandle)
  toastHandle = setTimeout(() => {
    el.classList.remove('show')
    el.querySelector('button')?.remove()
  }, action ? 8000 : 3000)
}

function storageLabel() {
  if (localSlot) return '账号副本'
  return storageBackend === 'indexeddb' ? '本地数据库' : '兼容存储'
}

function useSnapshot(snapshot) {
  localSlot = snapshot.slot
  storageBackend = snapshot.backend
  revision = snapshot.revision
  if (snapshot.invalid) throw Error('无效的终端数据。')
  data = snapshot.data
  raw = snapshot.raw
  locked = false
  $('#storage').textContent = storageLabel()
  shareStudyTarget(localSlot, cloud.user?.email)
}

async function load() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (demo) {
    data = demoData(date, reduce)
    $('.storage').hidden = true
    $('.demo-exit').hidden = false
    $('.demo-notice').hidden = false
    return
  }
  localSlot = cloud.slot || undefined
  raw = undefined
  revision = 0
  storageBackend = 'indexeddb'
  try {
    useSnapshot(await loadSnapshot(() => fresh(date, reduce), localSlot))
  } catch {
    locked = true
    $('#storage').textContent = '只读模式'
    data = fresh(date, true)
    data.tasks = data.notes = []
    alertUser('无法加载本地存档。已暂停写入，请检查浏览器存储或恢复备份。')
  }
}

async function syncStorage() {
  if (demo) return false
  const slot = localSlot
  let snapshot
  try {
    snapshot = await readSnapshot(storageBackend, slot)
  } catch {
    return false
  }
  if (slot !== localSlot || !snapshot || snapshot.revision === revision ||
      (storageBackend === 'indexeddb' && snapshot.revision < revision)) return false
  data = snapshot.data
  raw = snapshot.raw
  revision = snapshot.revision
  render()
  if (editor.open) {
    if (draft?.id) {
      const latest = data[draft.kind]?.find(row => row.id === draft.id)
      draft.conflict = JSON.stringify(latest) !== draft.original
      const form = draft.form
      form.querySelector('.conflict')?.remove()
      if (draft.conflict) {
        form.querySelector('.actions').insertAdjacentHTML('beforebegin', conflictMessage(latest))
      }
      form.querySelector('[data-act=delete]').hidden = draft.conflict
      form.querySelector('[type=submit]').lastChild.textContent = draft.conflict ? '另存为新记录' : '保存'
    } else if (confirmAction) {
      confirmAction = null
      editor.querySelector('[data-act=confirm]').disabled = true
      alertUser('存档已更新，请重新核对后确认。')
    }
    for (const option of editor.querySelectorAll('[data-setting]')) option.checked = data.settings[option.dataset.setting]
  }
  return true
}

function enqueue(operation) {
  const result = writeQueue.then(operation, operation)
  writeQueue = result.catch(() => false)
  return result
}

function change(mutate, restore = false) {
  const slot = localSlot
  return enqueue(async () => {
    try {
      if (slot !== localSlot) throw Error('已切换存档，请核对后重试。')
      if (locked && !restore) throw Error('存档只读，请先恢复备份。')
      if (await syncStorage()) throw Error('存档已更新，请核对后重试。')
      const next = structuredClone(data)
      mutate(next)
      const checked = validate(next)
      if (!demo) {
        const saved = await saveSnapshot(checked, storageBackend, revision, localSlot)
        revision = saved.revision
        raw = saved.raw
      }
      data = checked
      locked = false
      $('#storage').textContent = storageLabel()
      render()
      return true
    } catch (error) {
      if (error.name === 'StorageConflictError') await syncStorage()
      alertUser(error.name === 'QuotaExceededError' ? '本地空间已满，未保存。' : error.message)
      return false
    }
  })
}

function focusState(now = Date.now()) {
  const duration = data.timer.minutes * 60000
  const remaining = timeLeft(data.timer, now)
  const retry = failedArchive === data.timer.until
  const running = !!data.timer.until && !retry
  const active = !!data.timer.until || remaining < duration
  return {
    remaining: remaining / duration, active, running, retry,
    phase: retry ? '未归档 / RETRY' : running ? 'RUNNING / ACTIVE' : active ? 'PAUSED / HOLD' : 'READY / STANDBY'
  }
}
let focusIdleSince
function wakeFocus() {
  focusIdleSince = performance.now()
  document.body.removeAttribute('data-immersive')
}
for (const event of ['pointermove', 'pointerdown', 'keydown', 'focusin', 'scroll', 'wheel']) {
  document.addEventListener(event, () => {
    if (current === 'focus') wakeFocus()
  }, { capture: true, passive: true })
}
function paintTimer(now = Date.now()) {
  const state = focusState(now)
  const remaining = timeLeft(data.timer, now)
  if (current === 'focus') {
    const keyboard = document.activeElement.matches(':focus-visible') && document.activeElement.closest('header, #panel, .figure')
    const offscreen = compact.matches && scrollY > 0 && $('.rotor-time button').getBoundingClientRect().top < 0
    if (!state.running || !remaining || editor.open || keyboard || offscreen) wakeFocus()
    else if (performance.now() - focusIdleSince >= 5000) document.body.toggleAttribute('data-immersive', true)
  }
  renderTimer(remaining, data.timer.minutes * 60000)
  const rail = $('.focus-rail')
  if (rail) {
    const task = data.timer.taskId && data.tasks.find(row => row.id === data.timer.taskId)
    const { phase } = state
    if ($('#focus-rail-state').textContent !== phase) $('#focus-rail-state').textContent = phase
    $('#focus-rail-progress').style.width = `${Math.round(state.remaining * 100)}%`
    const title = task?.text || '独立专注'
    if ($('#focus-rail-task').textContent !== title) $('#focus-rail-task').textContent = title
  }
  scene?.setProgress(taskProgress, state)
}
function focusQuietly(el) {
  restoring = true
  el?.focus({ preventScroll: true })
  restoring = false
}
function listPosition() {
  return { right: panel.scrollTop, left: panel.querySelector('.port')?.scrollTop ?? 0, page: scrollY }
}
function restorePosition(position) {
  panel.scrollTop = position.right
  const port = panel.querySelector('.port')
  if (port) port.scrollTop = position.left
  if (compact.matches) window.scrollTo(0, position.page)
}
function postNeighbors(row) {
  const all = [...data.notes].sort((a, b) => b.date.localeCompare(a.date))
  const index = all.findIndex(item => item.id === row.id)
  return {
    previous: all[index + 1],
    next: all[index - 1],
    related: all.filter(item => item.id !== row.id && item.source && item.source === row.source).slice(0, 3)
  }
}
let renderPostBody, postRenderer
function paintPost(row) {
  const scroll = scrollY
  // 占位替换后焦点会落回对话框本身，此时也需要把焦点交给标题。
  const focused = document.activeElement.matches('.post-title') || document.activeElement === document.body || document.activeElement === panel
  const { previous, next, related } = postNeighbors(row)
  panel.innerHTML = blogArticle(row, previous, next, related, renderPostBody)
  hydrate(panel)
  enhanceArticle(panel)
  if (focused) focusQuietly($('.post-title'))
  window.scrollTo(0, scroll)
}
function renderPost(row) {
  if (renderPostBody) return paintPost(row)
  if (!postRenderer) {
    postRenderer = Promise.all([import('./post-markdown.js'), import('katex/dist/katex.min.css')]).then(([md]) => {
      renderPostBody = md.renderPostBody
      if (postId && current === 'notes') {
        const latest = data.notes.find(item => item.id === postId)
        if (latest) paintPost(latest)
      }
    }).catch(() => {
      postRenderer = null
      if (postId && current === 'notes') {
        const latest = data.notes.find(item => item.id === postId)
        if (latest) paintPost(latest)
        alertUser('排版加载失败，已显示随记原文')
      }
    })
  }
  // 排版模块就绪前只显示占位，避免先渲染原文再整篇替换（会替换掉已挂载的节点并造成闪烁）。
  if (!panel.querySelector('.post-loading')) {
    panel.innerHTML = '<div class="post-loading" role="status">排版加载中…</div>'
  }
}
function openPost(id) {
  if (!postId) notesReturn = { id, page: scrollY, period: periods.notes, search: filters.search, slot: localSlot }
  history.pushState({ notesReturn }, '', `#notes/${encodeURIComponent(id)}`)
  route()
}
function turnPost(step) {
  panel.querySelector(`.post-nav button:${step > 0 ? 'last' : 'first'}-child`)?.click()
}
function showList() {
  panel.classList.remove('article')
  panel.innerHTML = panelShell(current, filters)
  updateDeskClock()
  hydrate(panel)
  paintList()
}
function paintEntries(transition) {
  if (!current) return
  if (!postId) return paintList(transition)
  const row = data.notes.find(item => item.id === postId)
  if (row) return renderPost(row)
  history.replaceState(null, '', '#notes')
  pageUrl = location.href
  postId = ''
  showList()
  restoreNotes()
}
function paintList(transition) {
  const active = document.activeElement
  const slip = active.closest('.slip')
  const position = listPosition()
  linkRow(-1)
  const previous = rows[selected]
  const range = rangeFor()
  periodControls(panel, current, range, date)
  rows = cardRows(data, current, filters, range, date)
  const ledger = current === 'expenses' ? ledgerSummary(data, range) : null
  const filter = { tasks: filters.task, expenses: filters.category }
  if (current !== 'notes') scene?.setRows(rows, `${range.unit}:${range.start || ''}:${filter[current] || ''}`, transition,
    { date, usage: ledger?.usage, sessions: current === 'focus' ? periodRows(data.sessions, range) : [] })
  const list = $('.entries')
  list.innerHTML = entries(data, date, current, filters, rows, focusState().phase, range, ledger)
  const slips = [...list.querySelectorAll('.slip')]
  if (current === 'notes') blogIndex(data, filters.source, rows, range)
  else if (scene && slips.length > 1) {
    const port = document.createElement('div')
    port.className = 'port'
    port.append(...slips.slice(Math.ceil(slips.length / 2)))
    list.append(port)
  }
  leaders.replaceChildren()
  $('#figure-stat').textContent = {
    tasks: !rows.length ? '没有符合条件的任务' : filters.task ? `${filters.task === 1 ? '待办' : '已完成'} ${rows.length} 项`
      : `${rows.filter(row => row.done).length} / ${rows.length} 已完成`,
    focus: `${data.timer.minutes} MIN`,
    expenses: `${range.unit === 'month' ? range.anchor.slice(0, 7) : periodTitle(range, date)}  /  ${rows.length} 笔`,
    notes: `${rows.length} 条记录`
  }[current]
  hydrate(list)
  restorePosition(position)
  if (slip) {
    const i = Number(slip.dataset.row)
    const target = list.querySelector(`.slip[data-id="${slip.dataset.id}"]`) || slips[i] || slips.at(-1)
    focusQuietly(target?.querySelector(`[data-act="${active.dataset.act}"]`) ||
      target?.querySelector('[data-act=edit]') || panel.querySelector('[data-act=filter][aria-pressed=true],.search select') ||
      panel.querySelector('[aria-pressed=true]'))
    if (target && target.dataset.id !== slip.dataset.id) target.scrollIntoView({ block: 'nearest' })
  }
  if (previous) {
    const index = rows.findIndex(r => r.kind === previous.kind && r.id === previous.id)
    const lostCheck = index < 0 && card.contains(active) && active.dataset.act === 'check'
    selectCard(index, undefined, { repaint: true })
    if (lostCheck) focusQuietly(panel.querySelector('[data-act=filter][aria-pressed=true]'))
  }
  paintTimer()
}
function printCard(index, preview) {
  card.innerHTML = cassette(rows, index, preview, current === 'notes')
  hydrate(card)
}
function showCard(index, slot, { preview = false, repaint = false, returning = false } = {}) {
  leaders.replaceChildren()
  if (current !== 'notes') scene?.select(index, slot, preview)
  card.classList.toggle('returning', returning)
  card.hidden = index < 0 && !returning
  if (index < 0) {
    pendingRead = null
    card.inert = true
    if (!returning) card.replaceChildren()
    return
  }
  if (!preview && !repaint && !compact.matches && current !== 'notes' && document.activeElement.closest('.slip')) focusQuietly($('#world'))
  const focused = document.activeElement
  const wasReading = card.contains(focused)
  const scroll = repaint ? card.querySelector('.paper-text')?.scrollTop : 0
  card.inert = preview || !repaint || !!pendingRead
  // Keep the outgoing record on its metal sheet until the ink has faded.
  const defer = repaint ? pendingRead?.defer : slot !== undefined && card.style.opacity > 0 && !data.settings.reduce
  if (!defer) printCard(index, preview)
  if (scroll) card.querySelector('.paper-text').scrollTop = scroll
  if (!preview && (!repaint || wasReading)) {
    const act = wasReading && focused.dataset.act
    pendingRead = { state: 'open', source: document.activeElement, act: act || pendingRead?.act, defer }
    if (current === 'notes') readyToRead('open')
  }
}
function revealRow(row) {
  row?.scrollIntoView({ block: 'nearest' })
  // An outward-facing row may still be in transit. Only scroll vertically.
  panel.scrollLeft = 0
}
function readyToRead(state) {
  if (pendingRead?.defer) {
    printCard(selected)
    pendingRead.defer = false
  }
  if (state === 'closed' && card.classList.contains('returning')) {
    card.classList.remove('returning')
    card.hidden = true
    card.replaceChildren()
  }
  if (!pendingRead || pendingRead.state !== state) return
  const { source, act, trigger } = pendingRead
  pendingRead = null
  if (!trigger) card.inert = false
  if (editor.open || document.activeElement !== source) return
  if (trigger) {
    focusQuietly(trigger)
    revealRow(trigger)
    return
  }
  focusQuietly((act && card.querySelector(`[data-act="${act}"]`)) || card.querySelector('.paper-text'))
}
function railsHidden() {
  return !compact.matches && $('#world').classList.contains('magnified')
}
function selectCard(index, slot, options = {}) {
  if (specimen.open) specimen.close()
  cancelSwipe()
  selected = rows[index] ? index : -1
  linkRow(-1)
  panel.querySelector('.slip.active')?.classList.remove('active')
  const active = selected >= 0 && panel.querySelector(`[data-row="${selected}"]`)
  if (active) active.classList.add('active')
  const reveal = selected >= 0 && !options.repaint && current !== 'notes' && !railsHidden()
  // Only a model pick needs to find its row. Scrolling a visible card header also moves the period bar.
  if (reveal && slot !== undefined && !compact.matches && !$('#world').classList.contains('reading')) revealRow(active)
  showCard(selected, slot, options)
  if (reveal && compact.matches) $('.stage').scrollIntoView({ block: 'nearest' })
}
function ejectCard() {
  const source = railsHidden() ? $('#world') : panel.querySelector('.slip.active > [data-act=extract]')
  selectCard(-1, undefined, { returning: current !== 'notes' && !card.inert && !data.settings.reduce })
  if (source && !compact.matches && $('#world').classList.contains('reading')) {
    focusQuietly($('#world'))
    pendingRead = { state: 'closed', source: $('#world'), trigger: source }
    return
  }
  focusQuietly(source)
  source?.scrollIntoView({ block: 'nearest' })
}
function turnCard(step) {
  if (rows.length < 2) return
  selectCard((selected + rows.length + step) % rows.length)
  card.firstElementChild.style.setProperty('--from', `${step * 14}px`)
}
function pick(plate) {
  if (!plate && selected >= 0) ejectCard()
  else if (plate?.row >= 0) selectCard(plate.row, plate.slot)
}
function cancelSwipe() {
  if (!swipe) return
  swipe = null
  if (current === 'notes') card.style.removeProperty('translate')
  else scene.pull(null)
}
card.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0 || selected < 0 || rows.length < 2 || e.target.closest('button,a')) return
  if (e.pointerType === 'mouse' && e.target.closest('.paper-text')) return
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, width: card.offsetWidth }
  card.setPointerCapture(e.pointerId)
})
card.addEventListener('pointermove', e => {
  if (swipe?.id !== e.pointerId) return
  const dx = e.clientX - swipe.x
  if (!swipe.horizontal) {
    if (Math.hypot(dx, e.clientY - swipe.y) < 7) return
    if (Math.abs(e.clientY - swipe.y) > Math.abs(dx)) return cancelSwipe()
    swipe.horizontal = true
  }
  const pull = Math.tanh(2.6 * dx / swipe.width)
  if (current !== 'notes') scene.pull(pull)
  else if (!data.settings.reduce) card.style.translate = `${pull * 10}% 0`
})
// A native fling after a horizontal drag can consume the next tap on the card.
card.addEventListener('touchmove', e => {
  if (swipe?.horizontal && e.cancelable) e.preventDefault()
}, { passive: false })
card.addEventListener('pointerup', e => {
  if (swipe?.id !== e.pointerId) return
  const dx = e.clientX - swipe.x
  if (swipe.horizontal && Math.abs(dx) > swipe.width * .18) {
    turnCard(-Math.sign(dx))
  } else cancelSwipe()
})
for (const type of ['pointercancel', 'lostpointercapture']) {
  card.addEventListener(type, e => { if (swipe?.id === e.pointerId) cancelSwipe() })
}
window.addEventListener('blur', cancelSwipe)
let postTouch
panel.addEventListener('touchstart', e => {
  postTouch = postId && e.touches.length === 1 && !e.target.closest('.post-toc, button, a, pre, .katex') && e.touches[0]
}, { passive: true })
panel.addEventListener('touchend', e => {
  if (!postTouch || !postId) return
  const dx = e.changedTouches[0].clientX - postTouch.clientX
  const dy = e.changedTouches[0].clientY - postTouch.clientY
  postTouch = null
  if (Math.abs(dx) > Math.max(60, Math.abs(dy) * 1.5)) turnPost(-Math.sign(dx))
}, { passive: true })
function linkRow(row, fromModel = false) {
  // Crossing the returning sheet must not dismiss it as a hover preview.
  if (card.classList.contains('returning')) return
  const reading = fromModel && selected >= 0 && !card.inert && row !== selected
  const next = (selected < 0 || reading) && rows[row] ? panel.querySelector(`[data-row="${row}"]`) : null
  if (linked === next) return
  clearTimeout(revealHandle)
  if (!card.hidden && card.inert && selected < 0) showCard(-1)
  linked?.classList.remove('linked')
  linked = next
  const preview = $('#figure-preview')
  $('#figure-stat').hidden = !!next
  preview.hidden = !next
  if (!next) {
    scene?.refreshRows()
    return
  }
  next.classList.add('linked')
  const { text, detail } = rows[row]
  preview.textContent = `${reading ? `${pad(row + 1)} · ` : ''}${detail} / ${text.split('\n', 1)[0]}`
  if (reading) return
  // Only a sustained hover should move the desktop list. Never pan a touch page.
  if (fromModel && current !== 'notes' && !compact.matches && !railsHidden()) {
    revealHandle = setTimeout(() => {
      if (!compact.matches) next.scrollIntoView({ block: 'nearest' })
    }, 160)
  }
  scene?.refreshRows()
}
function projectRows(anchor) {
  if (current === 'notes' || !anchor || !card.hidden || compact.matches || !panel.open || railsHidden()) {
    if (leaders.childElementCount) leaders.replaceChildren()
    return
  }
  const box = $('#world').getBoundingClientRect()
  const right = panel.getBoundingClientRect()
  const port = panel.querySelector('.port')?.getBoundingClientRect()
  const visible = []
  for (const slip of panel.querySelectorAll('.slip')) {
    const rect = slip.getBoundingClientRect()
    const mid = rect.top + rect.height / 2
    const left = rect.left < box.left
    const clip = left ? port : right
    if (rect.width && mid >= clip.top && mid <= clip.bottom) visible.push({ slip, rect, mid, left })
  }
  while (leaders.childElementCount > visible.length) leaders.lastChild.remove()
  visible.forEach(({ slip, rect, mid, left }, i) => {
    const index = Number(slip.dataset.row)
    const [u, v] = anchor(index)
    const x = box.left + box.width * u
    const y = box.top + box.height * v
    const end = left ? rect.right : rect.left
    const edge = left ? box.left : box.right
    const bend = edge + (left ? -1 : 1) * Math.min(30, Math.abs(edge - end) * .35)
    let group = leaders.children[i]
    if (!group) {
      group = document.createElementNS(leaders.namespaceURI, 'g')
      const path = document.createElementNS(leaders.namespaceURI, 'path')
      const dot = document.createElementNS(leaders.namespaceURI, 'circle')
      path.setAttribute('pathLength', '1')
      dot.setAttribute('r', '4')
      group.append(path, dot)
      leaders.append(group)
    }
    group.dataset.index = String(index)
    group.style.display = u < 0 || u > 1 || v < 0 || v > 1 ? 'none' : ''
    group.classList.toggle('linked', slip === linked)
    group.firstChild.setAttribute('d',
      `M${end.toFixed(1)} ${mid.toFixed(1)} H${bend.toFixed(1)} L${x.toFixed(1)} ${y.toFixed(1)}`)
    group.lastChild.setAttribute('cx', x.toFixed(1))
    group.lastChild.setAttribute('cy', y.toFixed(1))
  })
}
function tools() {
  if (!scene) return
  for (const [action, value] of Object.entries(scene.state())) {
    $(`[data-act="${action}"]`).setAttribute('aria-pressed', value)
  }
}
let suspendedScene
function fallback() {
  if (current !== 'notes') selectCard(-1)
  sceneError = true
  document.body.dataset.scene = 'offline'
  $('#fallback').hidden = false
  leaders.replaceChildren()
}
$('#world').addEventListener('webglcontextlost', e => {
  e.preventDefault()
  fallback()
  suspendedScene = scene
  scene = null
})
$('#world').addEventListener('webglcontextrestored', () => {
  if (!suspendedScene) return
  scene = suspendedScene
  suspendedScene = null
  sceneError = false
  $('#fallback').hidden = true
  document.body.dataset.scene = 'ready'
  scene.setView(modelView(), null, library?.wall)
  render()
})
function modelView() {
  return library ? 'library' : current && current !== 'notes' ? current : 'home'
}
function ensureScene() {
  if (scene || sceneError || modelView() === 'home') return Promise.resolve(scene)
  if (sceneReady) return sceneReady
  document.body.dataset.scene = 'loading'
  sceneReady = import('./scene.js').then(({ createScene }) => {
    if (modelView() === 'home') return null
    scene = createScene($('#world'), pick, row => linkRow(row, true), projectRows, readyToRead)
    document.body.dataset.scene = 'ready'
    scene.setView(modelView(), null, library?.wall)
    scene.sync(data.settings, taskProgress, focusState())
    paintEntries()
    return scene
  }).catch(error => {
    console.warn('3D view unavailable:', error)
    fallback()
    return null
  }).finally(() => { sceneReady = null })
  return sceneReady
}
const compact = matchMedia('(max-width: 900px)')
function positionTools() {
  const toolbar = $('.tools')
  const area = compact.matches ? $('.stage') : $('footer')
  if (toolbar.parentElement !== area) area.append(toolbar)
}
compact.addEventListener('change', positionTools)
positionTools()
// Scroll does not bubble from the independently scrolling left column.
panel.addEventListener('scroll', () => {
  clearTimeout(revealHandle)
  scene?.refreshRows()
}, { capture: true, passive: true })
window.addEventListener('resize', () => scene?.refreshRows())
function render() {
  const active = document.activeElement
  const state = focusState()
  taskProgress = dashboard(data, date, state, rangeFor('home'), filters.list)
  growth?.update(data, date, daily.checkIns)
  library?.update(data.resources)
  if (!active.isConnected && active.dataset.act) {
    const { act, id } = active.dataset
    focusQuietly(document.querySelector(`#tasks [data-act="${act}"][data-id="${id}"], #home-study [data-act="${act}"][data-id="${id}"], #timer [data-act="${act}"]`) ||
      (act === 'check' || act === 'reschedule' ? $('#action-tabs [aria-pressed=true]') : null))
  }
  syncThemeColor()
  scene?.sync(data.settings, taskProgress, state)
  tools()
  paintEntries()
  paintTimer()
}
function syncThemeColor() {
  $('meta[name="theme-color"]').content = getComputedStyle(document.body).getPropertyValue('--paper').trim()
}
function setView(origin) {
  wakeFocus()
  ensureScene()
  const docked = !!current
  const view = library ? 'library' : growth ? 'growth' : current || 'home'
  const title = {
    home: '观测站', tasks: '莫比乌斯环', focus: '计时叶轮', expenses: '双螺旋', notes: '个人博客',
    library: '旋转档案塔'
  }[view] || '观测站'
  document.body.classList.toggle('deck', docked)
  panel.classList.toggle('docked', docked && current !== 'notes')
  panel.classList.toggle('blog', current === 'notes')
  document.body.dataset.view = view
  if (view === 'home') daily.update(date)
  if (current) $('#timer').replaceChildren()
  syncThemeColor()
  $('.stage').setAttribute('aria-label', current ? title : '工作台')
  $('#world').setAttribute('aria-label', `${title}三维模型`)
  const code = {
    tasks: '01 / MOBIUS', focus: '02 / TURBINE', expenses: '03 / HELIX', notes: '随记'
  }[view]
  $('#figure-name').textContent = current ? `${code} · ${title}` : ''
  scene?.setView(modelView(), origin, library?.wall)
}
function restoreNotes() {
  if (!notesReturn) return
  const { id, page } = notesReturn
  notesReturn = null
  focusQuietly(panel.querySelector(`.post[data-id="${id}"] > [data-act=extract]`))
  window.scrollTo(0, page)
}
function route() {
  if (!ready || draft?.form.inert) return
  if (editor.open && isDirty() && location.href !== pageUrl) {
    askExit('navigate')
    return
  }
  const study = location.hash.startsWith('#study?') && new URLSearchParams(location.hash.slice(7))
  if (study) {
    history.replaceState(null, '', '#home')
    periods.home = { unit: 'overview' }
    filters.list = 'today'
  }
  const hash = location.hash.slice(1)
  const noteRoute = /^notes(?:\/(.*))?$/.exec(hash)
  let requestedPost = ''
  if (noteRoute?.[1] !== undefined) {
    try { requestedPost = decodeURIComponent(noteRoute[1]) } catch {}
    if (!data.notes.some(row => row.id === requestedPost)) {
      history.replaceState(null, '', '#notes')
      requestedPost = ''
    }
  }
  pageUrl = location.href
  const next = ['tasks', 'focus', 'expenses'].includes(hash) ? hash : noteRoute ? 'notes' : ''
  const archive = hash === 'growth' || hash === 'github'
  const collection = hash === 'library'
  const returningFromPost = next === 'notes' && !!postId && !requestedPost
  if (requestedPost) {
    notesReturn = history.state?.notesReturn
    if (notesReturn?.slot !== localSlot) notesReturn = null
    if (notesReturn) {
      periods.notes = notesReturn.period
      filters.search = notesReturn.search
    }
  } else if (!returningFromPost) notesReturn = null
  const entering = current !== next || postId !== requestedPost || archive !== !!growth || collection !== !!library
  if (entering && current === 'tasks') taskPosition = listPosition()
  if (entering && (collection || library || next === 'notes' || current === 'notes')) {
    window.scrollTo(0, 0)
  }
  const origin = entering && !data.settings.reduce && next !== 'notes' && (collection || next)
    ? scene?.indexOrigin(collection) : null
  if (entering) {
    selectCard(-1)
    if (next === 'notes') card.removeAttribute('style')
    rows = []
    if (panel.open) panel.close()
    if (next === 'notes' && filters.source !== 'notes') {
      filters.source = 'notes'
      filters.search = ''
    }
  }
  current = next
  postId = next === 'notes' ? requestedPost : ''
  if (collection) {
    library ??= mountLibrary($('#library-view'), () => scene?.request())
    updateDeskClock()
  } else if (library) {
    if (library.overview.contains(toast)) document.body.append(toast)
    library.dispose()
    library = null
  }
  if (archive) {
    growth ??= mountGrowth($('#archive-view'), demo, (kind, day) => {
      const view = kind === 'sessions' ? 'focus' : kind
      periods[view] = { unit: 'day', anchor: day }
      if (view === 'tasks') {
        filters.task = 0
        taskPosition = null
      } else if (view === 'notes') {
        filters.source = 'notes'
        filters.search = ''
      } else if (view === 'expenses') {
        filters.category = ''
        filters.ledgerReturn = null
      }
      location.hash = view
    }, growthShowcase)
    growth.update(data, date, daily.checkIns, hash === 'github')
    if (entering) window.scrollTo(0, 0)
  } else if (growth) {
    growth.dispose()
    growth = null
    window.scrollTo(0, 0)
  }
  setView(origin)
  // Measure the title rails only once the library owns the full page width.
  library?.update(data.resources)
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#' + document.body.dataset.view) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  })
  if (editor.open) closeEditor()
  if (current) {
    if (panel.contains(toast)) document.body.append(toast)
    if (postId) {
      panel.classList.add('article')
      paintEntries()
    } else showList()
    if (!panel.open) {
      panel.show()
      if (current === 'focus' && data.timer.until) focusQuietly($('.rotor-time button'))
      if (compact.matches) window.scrollTo(0, 0)
    }
    if (postId) focusQuietly($('.post-title'))
    if (returningFromPost) restoreNotes()
    if (entering && current === 'tasks') {
      if (taskPosition) restorePosition(taskPosition)
      const slip = taskTarget && panel.querySelector(`.slip[data-id="${taskTarget}"]`)
      if (slip) {
        focusQuietly(slip.querySelector('.focus-task') || slip.querySelector('.row-link'))
        slip.scrollIntoView({ block: 'nearest' })
      }
      taskTarget = null
    }
    if (entering && current === 'notes' && !postId && !returningFromPost && !data.settings.reduce) {
      panel.querySelector('.entries').classList.add('arriving')
    } else if (entering && scene && !data.settings.reduce) {
      const top = panel.getBoundingClientRect().top
      let order = 0
      for (const slip of panel.querySelectorAll('.slip')) {
        const rect = slip.getBoundingClientRect()
        if (rect.top >= innerHeight || rect.bottom <= top) continue
        slip.style.setProperty('--delay', `${Math.min(330, order++ * 55)}ms`)
        slip.classList.add('arriving')
      }
    }
  } else {
    panel.close()
    if ((entering || study) && !growth && !library) render()
    if (study) {
      const source = knowledgeLink(study.get('source'))
      if (!source) return alertUser('知识库链接无效，未添加任务。')
      const title = study.get('title')?.replace(/\s+/g, ' ').trim() || sourceTitle(source)
      openStudyTask({ text: title.slice(0, 100), source })
    }
  }
}

async function openStudyTask(row) {
  const targets = !demo && cloud.configured && !cloud.user && !locked && storageBackend === 'indexeddb'
    ? await studyTargets(cloud.config.url) : null
  if (editor.open || location.hash !== '#home') return
  popup(editForm('tasks', date, row, { targets }))
  draft.targets = targets
}

async function saveStudyTask(form, target, row) {
  if (!target) return alertUser('请选择保存位置。')
  const { slot, label } = target
  try {
    const snapshot = await readSnapshot('indexeddb', slot)
    const targets = await studyTargets(cloud.config.url)
    if (draft?.form !== form || pendingExit) return
    if (!snapshot || !targets.some(item => item.slot === slot)) {
      return alertUser('账号页面已关闭或退出。请重新打开并登录，或改存本机。')
    }
    snapshot.data.tasks.unshift(row)
    await saveSnapshot(snapshot.data, 'indexeddb', snapshot.revision, slot)
    if (draft?.form === form) {
      closeEditor()
      alertUser(`已加入 ${label} 的账号副本，请回原标签页查看`)
    }
  } catch (error) {
    if (draft?.form === form) alertUser(cloudError(error))
  }
}

function quickCapture() {
  if (current || library || growth) {
    popup(heading('NotebookPen', '快速记录'))
    editor.append($('#command'))
  }
  $('#query').focus()
}
function restoreCommand() {
  const command = $('#editor #command')
  if (command) $('.signature').after(command)
}
function popup(html) {
  modelRequest?.abort()
  cloudRequest?.abort()
  comparison = null
  confirmAction = null
  pendingExit = draft = null
  if (!editor.open) returnFocus = document.activeElement
  if (editor.contains(toast)) document.body.append(toast)
  restoreCommand()
  editor.innerHTML = html
  hydrate(editor)
  const form = editor.querySelector('form[data-id], form[data-kind="capture"], form[data-kind="budget"]')
  if (form) {
    const { kind, id } = form.dataset
    const original = id ? JSON.stringify(data[kind].find(row => row.id === id)) : ''
    draft = { kind, id, original, form, initial: fieldsOf(form) }
  }
  if (!editor.open) editor.showModal()
  else editor.querySelector('[autofocus]')?.focus()
}
const fieldsOf = form => JSON.stringify([...new FormData(form)])
const isDirty = () => draft && fieldsOf(draft.form) !== draft.initial
function askExit(reason) {
  if (pendingExit) {
    if (reason === 'navigate') pendingExit = reason
    return
  }
  pendingExit = reason
  const remove = reason === 'delete'
  draft.form.hidden = true
  editor.insertAdjacentHTML('beforeend', `<div class="decision">
    <p class="answer">${remove ? '删除这条记录和未保存的修改？删除后无法撤销。' : '还有未保存的修改，确定要放弃吗？'}</p>
    <div class="actions"><button data-act="discard">${remove ? '删除' : '放弃修改'}</button>
    <button class="primary" data-act="keep">继续编辑</button></div></div>`)
  editor.querySelector('[data-act=keep]').focus()
}
function keepDraft() {
  if (pendingExit === 'navigate' && location.href !== pageUrl) history.pushState(null, '', pageUrl)
  pendingExit = null
  editor.querySelector('.decision').remove()
  draft.form.hidden = false
  draft.form.querySelector('[autofocus]').focus()
}
async function discardDraft() {
  if (pendingExit === 'delete') {
    const { kind, id, conflict } = draft
    keepDraft()
    if (conflict || !await change(d => { d[kind] = d[kind].filter(r => r.id !== id) })) return
    alertUser('已删除')
  }
  const navigate = pendingExit === 'navigate'
  closeEditor()
  if (navigate) route()
}
function closeEditor() {
  modelRequest?.abort()
  cloudRequest?.abort()
  comparison = null
  const password = editor.querySelector('input[type=password]')
  if (password) password.value = ''
  confirmAction = draft = pendingExit = null
  restoring = true
  editor.close()
  restoreCommand()
  restoring = false
  if (returnFocus && !returnFocus.isConnected) {
    const { id, act } = returnFocus.dataset
    const scope = selected >= 0 ? card : current ? panel : library?.overview.open ? library.overview
      : library ? $('#library-view') : document
    const button = id && scope.querySelector(`[data-act="${act}"][data-id="${id}"]`)
    focusQuietly(button || scope.querySelector('[data-act=add], [data-act=recap], [data-wall]'))
  }
}
window.addEventListener('beforeunload', e => {
  if (isDirty()) {
    e.preventDefault()
    e.returnValue = true
  }
})
function confirm(title, message, action, label = '确认', glyph = 'Info') {
  popup(`${heading(glyph, title)}<p class="answer">${esc(message)}</p>
    <div class="actions"><button type="button" data-act="close">取消</button>
    <button class="primary" data-act="confirm">${label}</button></div>`)
  confirmAction = action
}
function closeDialog(dialog) {
  if (draft?.form.inert) return
  if (dialog === panel) {
    history.replaceState(null, '', '#home')
    route()
  } else if (pendingExit) keepDraft()
  else if (isDirty()) askExit('close')
  else closeEditor()
}
for (const dialog of [panel, editor]) {
  dialog.addEventListener('cancel', e => {
    e.preventDefault()
    closeDialog(dialog)
  })
  dialog.addEventListener('click', e => {
    const r = dialog.getBoundingClientRect()
    if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) {
      closeDialog(dialog)
    }
  })
}
document.addEventListener('close', e => {
  if (e.target.contains(toast)) toastHost().append(toast)
}, true)

function armSound() {
  if (!data.settings.sound || !window.AudioContext) return
  audio ??= new AudioContext()
  audio.resume().catch(() => {})
}
function updateDeskClock() {
  const clock = document.querySelector('#library-view .desk-clock, #panel .desk-clock')
  if (clock) clock.textContent = $('#clock').textContent
}
function tick() {
  const now = new Date()
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`
  if ($('#clock').textContent !== time) {
    $('#clock').textContent = time
    updateDeskClock()
  }
  growth?.setTime(time)
  const seconds = pad(now.getSeconds())
  if ($('#seconds').textContent !== seconds) $('#seconds').textContent = seconds
  const today = day(now)
  if (date !== today || !$('#date').textContent) {
    $('#date').textContent = `${today.replaceAll('-', '.')}  /  星期${'日一二三四五六'[now.getDay()]}`
  }
  if (date !== today) {
    date = today
    if (document.body.dataset.view === 'home') daily.update(date)
    if (draft?.kind === 'recap') updateReviewDate(draft.form)
    render()
  }
  if (data.timer.until) {
    void finishDue(+now)
    paintTimer(+now)
  }
}
async function finishDue(now, retry = false) {
  if (!data.timer.until || now < data.timer.until) return false
  if (finishPending) return true
  const until = data.timer.until
  if (failedArchive === until && !retry) return true
  finishPending = true
  try {
    if (!await change(d => finishTimer(d, now))) {
      if (data.timer.until === until) {
        failedArchive = until
        alertUser('专注记录未保存', '重试归档', () => finishDue(Date.now(), true))
        render()
      }
      return true
    }
    failedArchive = null
    scene?.complete()
    const session = data.sessions[0]
    if (editor.open) alertUser('本轮专注已完成，可稍后在专注档案写小结')
    else alertUser('本轮专注已完成', '写小结', () => openRecap(session))
    if (data.settings.sound && audio?.state === 'running') {
      const source = audio.createOscillator(), gain = audio.createGain()
      source.frequency.value = 680
      gain.gain.setValueAtTime(.1, audio.currentTime)
      gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .44)
      source.connect(gain).connect(audio.destination)
      source.start()
      source.stop(audio.currentTime + .45)
    }
    return true
  } finally {
    finishPending = false
  }
}
function openRecap(session) {
  if (editor.open || !session) return
  const task = data.tasks.find(r => r.id === session.taskId)
  popup(recapForm(date, session, task))
  draft.recap = { session, task }
}
function updateReviewDate(form) {
  const { reviewDays, reviewText, reviewDate } = form.elements
  const days = Number(reviewDays.value)
  reviewDate.value = days ? shiftPeriod('day', date, days) : '从今天起'
  reviewText.disabled = reviewText.parentElement.hidden = !days
}
function start(d) {
  d.timer.until = Date.now() + d.timer.remaining
  armSound()
}
function canReset() {
  if (failedArchive !== data.timer.until) return true
  alertUser('本轮专注尚未保存，请先重试归档。')
  return false
}
async function toggleTimer() {
  const now = Date.now()
  if (await finishDue(now, true)) return
  await change(d => {
    if (d.timer.until) {
      d.timer.remaining = Math.min(d.timer.remaining, Math.max(1, timeLeft(d.timer, now)))
      d.timer.until = 0
    } else start(d)
  })
}
async function focusTask(taskId) {
  const task = data.tasks.find(r => r.id === taskId)
  if (!task) return
  await finishDue(Date.now())
  if (!canReset()) return
  const openFocus = () => {
    if ((!current || task.source) && !inPeriod(date, rangeFor('focus'))) periods.focus = { unit: 'day' }
    location.hash = 'focus'
  }
  if (data.timer.taskId === taskId && focusState().active) return openFocus()
  if (task.done) return
  const begin = async () => {
    const ok = canReset() && await change(d => {
      d.timer = newTimer(d.timer.minutes, taskId)
      start(d)
    })
    if (ok) openFocus()
    return ok
  }
  if (data.timer.until || data.timer.remaining !== data.timer.minutes * 60000) {
    return confirm('切换专注任务', `${resetWarning()}\n开始「${task.text}」？`, begin, '开始专注', 'Timer')
  }
  begin()
}
function resetWarning() {
  const task = data.tasks.find(r => r.id === data.timer.taskId)
  const seconds = Math.ceil(timeLeft(data.timer, Date.now()) / 1000)
  return `「${task?.text || '独立专注'}」剩余 ${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}，重置后本轮不计入档案。`
}
function collapseTask(slip, height, text) {
  // Only the visual receipt lingers. Focus, picking and undo already use the new list.
  const list = $('.entries')
  const left = slip.closest('.port')
  const port = list.querySelector('.port')
  const next = list.querySelector(`[data-row="${slip.dataset.row}"]`)
  const exit = document.createElement('div')
  exit.className = 'task-exit'
  exit.inert = true
  exit.innerHTML = `${icon('Check')}<span>${esc(text)}</span>`
  hydrate(exit)
  if (left && !port) {
    left.replaceChildren(exit)
    list.append(left)
  } else if (left) port.insertBefore(exit, next)
  else list.insertBefore(exit, next?.closest('.port') || next || list.querySelector('.empty'))
  const animation = exit.animate([{ height: `${height + 8}px`, opacity: 1 }, { height: '0px', opacity: 0 }],
    { delay: 70, duration: 150, easing: 'ease-out', fill: 'both' })
  if (!next) exit.scrollIntoView({ block: 'nearest' })
  animation.onfinish = () => (left && !port ? left : exit).remove()
}
async function checkTask(button) {
  const original = data.tasks.find(t => t.id === button.dataset.id)
  const leaving = current === 'tasks' && filters.task === 1 && !data.settings.reduce && button.closest('.slip')
  const height = leaving && leaving.offsetHeight
  if (!original || !await change(d => {
    const task = d.tasks.find(t => t.id === original.id)
    task.done = !task.done
    delete task.sample
  })) return
  if (leaving) collapseTask(leaving, height, original.text)
  taskUndo(original, original.done ? '已恢复待办' : '已完成任务')
}
async function rescheduleTask(button) {
  const { id, days } = button.dataset
  const original = data.tasks.find(t => t.id === id)
  if (!original || original.done || original.sample || original.date >= date) return
  const target = days === 'monday' ? shiftPeriod('day', periodRange('week', date).end, 1) : shiftPeriod('day', date, Number(days))
  if (await change(d => { d.tasks.find(t => t.id === id).date = target })) taskUndo(original, `已移至${button.textContent} · ${target}`, days)
}
function taskUndo(original, message, days) {
  const revision = raw
  alertUser(message, '撤销', async () => {
    if (revision !== raw) return alertUser('记录已更新，无法撤销。')
    if (!await change(d => { d.tasks[d.tasks.findIndex(t => t.id === original.id)] = original })) return
    alertUser('已撤销')
    if (days && document.activeElement === document.body) {
      $(`#tasks [data-id="${original.id}"][data-days="${days}"]`)?.focus()
    }
  })
}
async function saveForm(form) {
  if (!editor.open || !editor.contains(form) || pendingExit) return
  const capture = form.dataset.kind === 'capture'
  const uid = draft?.conflict ? '' : form.dataset.id
  const fields = new FormData(form)
  const kind = capture ? fields.get('kind') : form.dataset.kind
  if (kind === 'city') return daily.search(form)
  if (kind === 'model') return runModel(form, fields)
  if (kind === 'auth') return authenticate(form, fields)
  if (kind === 'timer') {
    const set = async () => canReset() && await change(d => { d.timer = newTimer(Number(fields.get('minutes'))) })
    if (data.timer.until || data.timer.remaining !== data.timer.minutes * 60000) {
      return confirm('更改时长', resetWarning(), set)
    }
    if (await set()) closeEditor()
    return
  }
  let value
  if (kind === 'expenses' || kind === 'budget') {
    const amount = form.elements.amount
    try {
      if (kind === 'expenses' || amount.value) value = cents(amount.value)
    } catch {
      const error = form.querySelector('#amount-error')
      error.textContent = amount.value ? '请输入 0.01 至 9999999.99，最多两位小数。' : '请填写金额。'
      error.hidden = false
      amount.setAttribute('aria-invalid', 'true')
      amount.oninput = () => {
        error.hidden = true
        error.textContent = ''
        amount.removeAttribute('aria-invalid')
      }
      return amount.focus()
    }
  }
  if (kind === 'budget') {
    if (await change(d => {
      if (value) d.settings.budget = value
      else delete d.settings.budget
    })) {
      closeEditor()
      alertUser(value ? '已更新月预算' : '已取消月预算')
    }
    return
  }
  const text = fields.get('text').trim()
  if (kind !== 'recap' && !text) return alertUser('内容不能为空。')
  const row = { id: uid || id(), text, date: fields.get('date') }
  const link = kind !== 'expenses' && fields.get('knowledge')?.trim()
  if (link) {
    row.source = knowledgeLink(link)
    if (!row.source) {
      form.querySelector('#knowledge-error').hidden = false
      form.elements.knowledge.setAttribute('aria-invalid', 'true')
      return form.elements.knowledge.focus()
    }
  }
  if (kind === 'recap') {
    const { recap } = draft
    const options = { note: row, complete: fields.has('complete'), nextTask: fields.get('nextTask').trim(),
      reviewDays: Number(fields.get('reviewDays')), reviewText: fields.get('reviewText') }
    let due
    form.inert = true
    const saved = await change(d => { due = applyRecap(d, recap, date, options) })
    form.inert = false
    if (saved) {
      closeEditor()
      alertUser(due ? `已保存，${due} 复习` : '小结已保存')
    }
    if (location.href !== pageUrl) route()
    return
  }
  if (kind === 'expenses') {
    row.cents = value
    row.category = fields.get('category')
  }
  if (kind === 'resources') {
    const invalid = (name, message) => {
      const input = form.elements[name], hint = form.querySelector(`#${name}-error`)
      hint.textContent = message
      hint.hidden = false
      input.setAttribute('aria-invalid', 'true')
      input.oninput = () => {
        hint.hidden = true
        input.removeAttribute('aria-invalid')
      }
      input.focus()
    }
    row.type = fields.get('type')
    row.unread = fields.has('unread')
    row.url = resourceLink(fields.get('url'))
    if (!row.url) return invalid('url', '请填写完整的 http:// 或 https:// 链接。')
    if (data.resources?.some(r => r.id !== uid && r.url === row.url)) {
      return invalid('url', '该链接已收藏，请编辑已有收藏。')
    }
    try {
      row.tags = resourceTags(fields.get('tags'))
    } catch (error) {
      return invalid('tags', error.message)
    }
  }
  if (kind === 'tasks') {
    row.important = fields.has('important')
    if (fields.has('review')) row.review = true
    row.done = data.tasks.find(r => r.id === uid)?.done ?? false
    const destination = fields.get('destination')
    if (draft?.targets?.length && destination !== 'local') {
      return saveStudyTask(form, draft.targets[destination], row)
    }
  }
  if (await change(d => {
    if (kind === 'resources') d.resources ??= []
    const index = d[kind].findIndex(r => r.id === uid)
    if (uid && index < 0) throw Error('记录已不存在。')
    if (kind === 'resources') row.date = index < 0 ? day() : d.resources[index].date
    if (index < 0) d[kind].unshift(row)
    else d[kind][index] = row
  })) {
    const fromQuery = capture || draft?.quickNote
    closeEditor()
    if (kind === 'resources') library?.reveal(row.id)
    if (fromQuery) {
      $('#query').value = ''
      const label = { tasks: '任务', expenses: '账单', notes: '随记' }[kind]
      return alertUser(`已保存为${label}`)
    }
    if (kind === 'expenses' && current === 'expenses') return savedExpense(row)
    if (!postId && ['notes', 'tasks'].includes(current) && !rows.some(r => r.id === row.id)) {
      const view = current
      return alertUser('已保存，当前筛选下不可见', '清除并定位', () => {
        if (current !== view) return
        if (!inPeriod(row.date, rangeFor())) periods[view] = { unit: periods[view].unit, anchor: row.date }
        if (view === 'tasks') filters.task = 0
        else {
          filters.source = kind
          filters.search = ''
        }
        route()
        const target = panel.querySelector(`.slip[data-id="${row.id}"] [data-act=edit]`)
        focusQuietly(target)
        target?.scrollIntoView({ block: 'nearest' })
      })
    }
    alertUser('已保存')
  }
}
function savedExpense(row) {
  const { category } = filters
  const range = rangeFor()
  const outside = !inPeriod(row.date, range)
  if (outside) {
    const title = range.unit === 'month' ? range.anchor.slice(0, 7) : range.unit === 'day' ? range.anchor : `${range.start} 至 ${range.end}`
    filters.ledgerReturn = { period: periods.expenses, category, title }
    periods.expenses = { unit: range.unit, anchor: row.date }
  }
  if (outside || (category && category !== row.category)) {
    filters.category = ''
    paintEntries()
  }
  if (selected >= 0 && rows[selected].id !== row.id) selectCard(-1)
  const button = selected >= 0 ? card.querySelector('[data-act=edit]') : $(`.expense-row[data-id="${row.id}"]`)
  button?.focus()
  alertUser(`已保存至 ${range.unit === 'month' ? row.date.slice(0, 7) : row.date} 账本`)
}
$('#query').maxLength = noteLimit
const prompts = ['今日简报', '接下来先做什么', '本月支出', '专注 25 分钟']
function setModelMode(pick = false) {
  const { model, mode } = $('#editor form').elements
  if (pick) mode.value = /embed|bge|e5-/i.test(model.value) ? 'search' : 'chat'
  $('#summary').hidden = mode.value !== 'chat'
  $('#disclosure').hidden = mode.value !== 'search'
  modelState('ready', '')
}
function modelState(state, message) {
  const form = $('#editor form[data-kind=model]')
  if (!form) {
    popup(`${heading('Sparkles', '本机模型')}<p class="answer" role="status">${esc(message)}</p>
      <div class="actions"><button data-act="assistant">离线指令</button>
        <button class="primary" data-act="model" autofocus>${icon('RotateCcw')}重新连接</button></div>`)
    return
  }
  const busy = state === 'busy'
  const submit = form.querySelector('[type=submit]')
  const stop = form.querySelector('[data-act=stop-model]')
  const focus = busy ? form.contains(document.activeElement) : document.activeElement === stop
  for (const control of form.elements) control.disabled = busy && control !== stop
  stop.hidden = !busy
  submit.hidden = busy
  submit.querySelector('span').textContent = state === 'retry' ? '重试' : '提交'
  $('.model-result').textContent = message
  if (focus) (busy ? stop : submit).focus()
}
async function connectModel() {
  popup(`${heading('Sparkles', '本机模型')}<p class="answer" role="status">正在连接 Ollama…</p>
    <div class="actions"><button data-act="stop-model" autofocus>${icon('X')}停止连接</button></div>`)
  modelRequest = new AbortController()
  const { signal } = modelRequest
  try {
    const names = await localModels(signal)
    if (signal.aborted || !editor.open) return
    if (!names.length) return modelState('retry', 'Ollama 中未找到本地模型。')
    popup(modelForm(names, modelQuery))
    setModelMode(true)
  } catch (error) {
    if (!signal.aborted && editor.open) modelState('retry', error.name === 'TimeoutError'
      ? '连接 Ollama 超时。' : '未能连接本机 Ollama（127.0.0.1:11434）。')
  }
}
async function runModel(form, fields) {
  const question = fields.get('question').trim()
  if (!question) return alertUser('问题不能为空。')
  const model = fields.get('model')
  modelRequest?.abort()
  modelRequest = new AbortController()
  const { signal } = modelRequest
  modelState('busy', '正在处理…')
  try {
    if (fields.get('mode') === 'search') {
      const records = await searchNotes(model, question, data.notes, signal)
      if (signal.aborted || !editor.open) return
      modelState('ready', records.length ? '' : '暂无随记可检索。')
      if (records.length) $('.model-result').innerHTML = records.map(r => noteRow(r, true)).join('')
    } else {
      const summary = fields.has('summary') ? interpret('今日简报', data, date).message : ''
      const answer = await ask(model, question, summary, signal)
      if (signal.aborted || !editor.open) return
      modelState(answer ? 'ready' : 'retry', answer || '模型没有返回内容。')
    }
  } catch (error) {
    if (!signal.aborted && editor.open) modelState('retry', error.name === 'TimeoutError'
      ? '模型处理超时。' : '模型未能返回结果，请检查服务、所选模型和模式。')
  }
}
function assistant(query) {
  const source = knowledgeLink(query)
  if (source) return popup(smartCaptureForm({
    kind: 'tasks', text: sourceTitle(source).slice(0, 100), source, date, message: '已关联知识库，可把任务名称改成今天要做的事。'
  }))
  modelQuery = query || $('#query').value.trim()
  let result
  try { result = interpret(query, data, date) } catch (error) { return alertUser(error.message) }
  if (!result.type || !query) {
    popup(`${heading('Sparkles', '本地助手')}
      ${query ? `<p class="answer">${esc(result.message)}</p>` : ''}
      <div class="suggestions">${prompts.map((p, i) =>
        `<button data-act="prompt" data-index="${i}">${p}${icon('ArrowRight')}</button>`).join('')}
        <button data-act="model">本机模型 · Ollama${icon('Sparkles')}</button></div>`)
    return
  }
  if (result.type === 'capture') {
    if (result.entry.kind !== 'notes') return popup(smartCaptureForm(result.entry))
    popup(editForm('notes', result.entry.date, result.entry))
    draft.quickNote = true
    draft.form.querySelector('.actions').insertAdjacentHTML('afterbegin', '<small>Ctrl / ⌘ + Enter 保存</small>')
    return
  }
  const when = result.entry?.date ?? data.tasks.find(t => t.id === result.id)?.date
  confirm('本地助手', when ? `${result.message}\n日期：${when}` : result.message, async () => {
    const ok = await change(d => {
      if (result.type === 'focus') {
        d.timer = newTimer(result.minutes)
        start(d)
      } else if (result.type === 'check') {
        const row = d.tasks.find(t => t.id === result.id)
        row.done = true
        delete row.sample
      } else d[result.type].unshift(result.entry)
    })
    if (ok) $('#query').value = ''
    return ok
  }, '确认执行', 'Sparkles')
}
function backup() {
  if (locked && !raw) return alertUser('无法读取存档。')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
  a.download = `Rysta-${date}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

function cloudError(error) {
  if (error.status === 429) return '操作过于频繁，请稍后重试。'
  if (error.code === 'email_not_confirmed') return '请先打开邮箱确认注册，再登录。'
  if (error.code === 'invalid_credentials') return '邮箱或密码不正确。'
  if (error.code === 'weak_password') return '密码不符合要求，请使用更长的密码。'
  if (error.status === 401 || error.name === 'SupabaseAuthError') return '登录已失效，请退出后重新登录。本机副本已保留。'
  if (error instanceof TypeError || error.name === 'TimeoutError') return '未能连接云端，本机存档已保留。联网后请重新对比。'
  if (error.name === 'QuotaExceededError') return '本机空间已满，请导出备份并检查存储空间。'
  if (error.name === 'SupabaseError') return `云端请求失败（${error.status}），请检查账号或服务配置。`
  return error.message
}

function updateWorkspace(snapshot) {
  if (snapshot) useSnapshot(snapshot)
  failedArchive = null
  modelQuery = filters.search = $('#query').value = ''
  const search = panel.querySelector('input[type=search]')
  if (search) search.value = ''
  if (current) selectCard(-1)
  library?.reset()
  render()
}

async function authenticate(form, fields) {
  const email = fields.get('email').trim()
  const submit = form.dataset.mode === 'signup' ? cloud.signUp : cloud.signIn
  cloudRequest = new AbortController()
  const { signal } = cloudRequest
  try {
    const result = await submit(email, fields.get('password'), { signal })
    if (!result.session) return popup(authForm(false, email, '请查收确认邮件，完成验证后回来登录。'))
    await openCloud()
  } catch (error) {
    if (signal.aborted) return
    const hint = form.querySelector('[role=alert]')
    hint.textContent = cloudError(error)
    hint.hidden = false
  }
}

async function openCloud() {
  if (demo) return
  if (!cloud.configured) return popup(`${heading('RefreshCw', '云端同步')}
    <p class="answer">此站点尚未启用云端同步。记录仍保存在当前浏览器，可通过导出和恢复备份换设备。</p>
    <div class="actions"><button data-act="settings" autofocus>返回设置</button></div>`)
  if (!cloud.user) {
    if (locked || storageBackend !== 'indexeddb') return popup(`${heading('RefreshCw', '云端同步')}
      <p class="answer">请先恢复本机数据库，再登录同步账号。</p>
      <div class="actions"><button data-act="settings" autofocus>返回设置</button></div>`)
    return popup(authForm())
  }
  const user = cloud.user, slot = cloud.slot
  popup(cloudForm(user, null, { message: '正在读取存档…' }))
  cloudRequest = new AbortController()
  const { signal } = cloudRequest
  try {
    if (!localSlot) {
      await enqueue(async () => {
        const existing = await readSnapshot('indexeddb', slot)
        if (existing && !signal.aborted) updateWorkspace({ ...existing, slot })
      })
    }
    signal.throwIfAborted()
    if (locked || storageBackend !== 'indexeddb') throw Error('请先恢复本机数据库，再同步存档。')
    const remote = await cloud.readSnapshot({ signal })
    signal.throwIfAborted()
    const diff = syncSummary(data, remote?.data)
    popup(cloudForm(user, data, { remote, first: !localSlot, diff }))
    comparison = { slot, revision, remote, local: data, diff }
  } catch (error) {
    if (!signal.aborted) popup(cloudForm(user, locked ? null : data, { message: cloudError(error) }))
  }
}

function replacementSummary(diff, upload) {
  return `将替换 ${diff.changed} 条、移除 ${upload ? diff.onlyRemote : diff.onlyLocal} 条个人记录。覆盖前会在本机保留恢复点。`
}

function syncCloud(upload) {
  if (!comparison?.diff || !canReset()) return
  const preview = comparison
  const first = !localSlot
  const { remote, diff } = preview
  if (upload ? diff.protectUpload : !remote || (!first && diff.protectDownload)) return
  const direction = upload ? (remote ? '用本机存档覆盖云端存档' : '将本机存档上传到云端') :
    first ? '用云端存档建立本机账号副本' : '用云端存档覆盖本机账号副本'
  const replace = !diff.identical && (upload ? remote : !first)
  const loss = diff.changed || (upload ? diff.onlyRemote : diff.onlyLocal)
  popup(`${upload ? heading('Upload', '上传本机存档') : heading('Download', '下载云端存档')}
    <div class="cloud-confirm">
      <p>${esc(cloud.user.email)}</p>
      <strong>${direction}</strong>
      <p>包含全部记录、计时和设置，不合并。${first ? '原本机存档将保留。' : ''}</p>
      ${replace ? `<p${loss ? ' class="cloud-warning"' : ''}>${loss ? icon('Info') : ''}${replacementSummary(diff, upload)}</p>` : ''}
    </div>
    <div class="actions"><button data-act="close" autofocus>取消</button>
      <button class="primary" data-act="confirm">${upload ? '确认上传' : '确认下载'}</button></div>`)
  confirmAction = () => applyCloud(preview, upload)
}

const pointNames = { upload: '上传前的云端存档', download: '覆盖前的本机副本' }
async function cloudHistory() {
  const slot = cloud.slot
  if (!slot || locked) return
  popup(`${heading('RotateCcw', '本机恢复点')}
    <p class="answer">每个账号在本机保留两类恢复点，每类只留最近一份。恢复只写入本机账号副本，云端不会改变。</p>
    <div class="cloud-points">正在读取…</div>
    <div class="actions"><button data-act="cloud">返回对比</button></div>`)
  const list = $('.cloud-points')
  try {
    const kinds = Object.keys(pointNames)
    const points = await Promise.all(kinds.map(kind => readBackup(slot, kind)))
    if (!list.isConnected || !editor.open || slot !== cloud.slot) return
    comparison = { slot, points: Object.fromEntries(kinds.map((kind, i) => [kind, points[i]])) }
    list.innerHTML = kinds.map((kind, i) => points[i] ? `<button data-act="cloud-restore" data-kind="${kind}">
      ${pointNames[kind]}<time>${new Date(points[i].updatedAt).toLocaleString('zh-CN')}</time></button>` : '').join('') || '暂无恢复点'
  } catch (error) {
    list.textContent = cloudError(error)
  }
}

function restorePoint(button) {
  const kind = button.dataset.kind
  const point = comparison?.points?.[kind]
  if (!point || !canReset()) return
  const diff = syncSummary(data, point.data)
  const preview = { slot: comparison.slot, revision, local: data, point, diff }
  const same = localSlot && diff.identical
  const notice = same ? '恢复点与当前账号副本一致，无需恢复。' :
    `${localSlot ? replacementSummary(diff, false) : '原本机存档将保留。'}恢复包含计时和设置，不上传云端。`
  popup(`${heading('RotateCcw', '恢复到本机')}
    <p class="answer">${pointNames[kind]} · ${new Date(point.updatedAt).toLocaleString('zh-CN')}</p>
    ${compareSnapshots(data, point.data, '恢复点')}
    <p class="answer">${notice}</p>
    <div class="actions"><button data-act="cloud-history" autofocus>取消</button>
      <button class="primary" data-act="confirm" ${same ? 'disabled' : ''}>确认恢复</button></div>`)
  if (!same) confirmAction = () => applyCloud(preview, false)
}

async function applyCloud({ slot, revision: compared, remote, local, point, diff }, upload) {
  const first = !localSlot
  cloudRequest = new AbortController()
  const { signal } = cloudRequest
  const button = editor.querySelector('[data-act=confirm]')
  button.disabled = true
  button.textContent = point ? '恢复中…' : '同步中…'
  let uploaded = false
  const checkLocal = async () => {
    const current = await readSnapshot('indexeddb', localSlot)
    if (cloud.slot !== slot || local !== data || compared !== current?.revision || !canReset() ||
        (first && await readSnapshot('indexeddb', slot))) throw Error('本机存档已更新，请重新对比。')
    signal.throwIfAborted()
  }
  try {
    await writeQueue
    await checkLocal()
    if (upload) {
      if (remote && !diff.identical) {
        await backupCloud(slot, remote)
        await checkLocal()
      }
      await cloud.saveSnapshot(local, remote?.revision ?? 0, { signal })
      uploaded = true
    } else if (!point && (await cloud.readSnapshot({ signal }))?.revision !== remote.revision) {
      throw Error('云端存档已更新，请重新对比后再下载。')
    }
    if (first || !upload) {
      await enqueue(async () => {
        await checkLocal()
        const next = upload ? local : (point || remote).data
        const saved = await saveSnapshot(next, 'indexeddb', first ? 0 : compared, slot, { backup: !first && !diff.identical })
        if (!signal.aborted) updateWorkspace({ ...saved, data: next, slot })
      })
    }
    if (signal.aborted) return
    closeEditor()
    if (point) alertUser('已恢复到本机账号副本，云端未改变')
    else if (!upload) alertUser('已下载到本机账号副本')
    else alertUser(data === local ? '已上传至云端' : '已上传对比时的版本，本机还有新修改')
  } catch (error) {
    if (signal.aborted) return
    const message = (uploaded ? '云端已上传，本机副本未切换。' : '') + cloudError(error)
    popup(cloudForm(cloud.user, data, { message }))
  }
}

async function logout() {
  shareStudyTarget()
  popup(`${heading('RefreshCw', '退出登录')}<p class="answer" role="status">正在返回本机存档…</p>`)
  const signedOut = cloud.signOut().then(() => true, () => false)
  await enqueue(async () => {
    await load()
    updateWorkspace()
    closeEditor()
  })
  const ok = await signedOut
  if (!editor.open && !cloud.user) alertUser(ok ? '已退出登录，账号副本保留在本机' : '本机已退出，未能通知云端')
}

async function restore(file) {
  if (!file) return
  const input = $('#restore')
  try {
    if (file.size > 12 * 1024 * 1024) return alertUser('备份超过 12 MB，请选择较小的备份。')
    const next = validate(JSON.parse(await file.text()))
    if (!editor.open || !input.isConnected) return
    const compared = raw
    popup(`${heading('Upload', '恢复备份')}
      ${compareSnapshots(locked ? null : data, next, '备份')}
      <p class="answer">恢复将覆盖全部记录、当前计时和终端设置，不能撤销。</p>
      ${raw ? `<button data-act="export">${icon('Download')}先导出当前存档</button>` : ''}
      <div class="actions"><button data-act="close" autofocus>取消</button>
        <button class="primary" data-act="confirm">覆盖并恢复</button></div>`)
    confirmAction = async () => {
      if (compared !== raw) return alertUser('当前存档已更新，请重新导入并核对。')
      return await change(d => {
        for (const name of ['format', 'tasks', 'notes', 'expenses', 'sessions', 'timer', 'settings']) d[name] = next[name]
        if (next.resources) d.resources = next.resources
        else delete d.resources
      }, true)
    }
  } catch {
    if (editor.open && input.isConnected) alertUser('备份无效，原存档未更改。请选择有效的终端备份。')
  }
}
function switchStation(delta) {
  change(d => { d.settings.scene = (d.settings.scene + delta + stations.length) % stations.length })
}
function setCaptureKind(button) {
  const form = editor.querySelector('form[data-kind="capture"]')
  if (!form) return
  const kind = button.dataset.kind
  const expense = kind === 'expenses'
  form.elements.kind.value = kind
  form.elements.text.maxLength = 100
  form.querySelector('[data-capture-label]').textContent = expense ? '支出项目' : '任务名称'
  form.querySelector('.capture-expense-fields').hidden = !expense
  form.querySelector('.capture-task-fields').hidden = expense
  for (const option of editor.querySelectorAll('[data-act="capture-kind"]')) {
    option.setAttribute('aria-pressed', option.dataset.kind === kind)
  }
}
function sceneAction(action) {
  if (action === 'reset') scene?.reset()
  else scene?.toggle(action)
  tools()
}
const actions = {
  weather: daily.weather,
  'refresh-weather': daily.refresh,
  fortune: daily.fortune,
  close: b => closeDialog(b.closest('dialog')),
  confirm: async () => {
    if (await confirmAction?.()) {
      closeEditor()
      alertUser('已更新')
    }
  },
  add: b => {
    const { kind, source } = b.dataset
    popup(editForm(kind, entryDate(), source ? { source, text: kind === 'tasks' ? sourceTitle(source).slice(0, 100) : '' } : null))
  },
  edit: b => {
    const { kind, id } = b.dataset
    popup(editForm(kind, date, data[kind].find(r => r.id === id)))
  },
  delete: () => askExit('delete'),
  keep: keepDraft,
  discard: discardDraft,
  latest: () => {
    const latest = data[draft.kind]?.find(row => row.id === draft.id)
    if (latest) popup(editForm(draft.kind, date, latest))
    else closeEditor()
  },
  check: checkTask,
  reschedule: rescheduleTask,
  'toggle-read': b => change(d => {
    const row = d.resources?.find(r => r.id === b.dataset.id)
    if (!row) throw Error('收藏已不存在。')
    row.unread = !row.unread
  }),
  'show-list': b => {
    filters.list = b.dataset.list
    render()
    $('#tasks').scrollTop = 0
    if (b.closest('#home-brief')) $('#action-tabs [aria-pressed=true]').focus()
  },
  'focus-task': b => focusTask(b.dataset.id),
  recap: b => openRecap(periodRows(data.sessions, rangeFor('focus'))[b.dataset.index]),
  'review-date': b => {
    b.form.elements.date.value = shiftPeriod('day', date, Number(b.dataset.days))
  },
  'return-task': b => {
    taskTarget = b.dataset.id
    if (!cardRows(data, 'tasks', filters, rangeFor('tasks')).some(r => r.id === taskTarget)) {
      filters.task = 0
      periods.tasks = { unit: 'all' }
    }
    location.hash = 'tasks'
  },
  period: b => setPeriod(b.dataset.period, rangeFor().anchor),
  'archive-month': b => {
    setPeriod('month', `${b.dataset.month}-01`)
    focusQuietly($('.blog-months [aria-current=true]'))
    window.scrollTo(0, 0)
  },
  earlier: () => turnPeriod(-1),
  later: () => turnPeriod(1),
  present: () => setPeriod(rangeFor().unit),
  category: b => {
    const { category } = b.dataset
    const origin = category || filters.category
    filters.category = category === filters.category ? '' : category
    paintEntries()
    $(`.stat[data-category="${origin}"]`)?.focus({ preventScroll: true })
  },
  'return-month': () => {
    periods.expenses = filters.ledgerReturn.period
    filters.category = filters.ledgerReturn.category
    filters.ledgerReturn = null
    paintEntries()
    panel.querySelector('.period-modes [aria-pressed=true]').focus()
  },
  'open-note': b => openPost(b.dataset.id),
  'back-notes': () => { location.hash = 'notes' },
  'jump-post': b => document.getElementById(b.dataset.target)?.scrollIntoView({ behavior: data.settings.reduce ? 'auto' : 'smooth', block: 'start' }),
  filter: b => {
    filters.task = Number(b.dataset.index)
    for (const tab of panel.querySelectorAll('[data-act=filter]')) tab.setAttribute('aria-pressed', tab === b)
    paintEntries()
  },
  extract: b => {
    const index = Number(b.dataset.index)
    if (rows[index].kind === 'notes') openPost(rows[index].id)
    else if (current === 'notes' || scene) selectCard(index)
    else popup(`${heading('Timer', '专注记录')}<p class="answer">${esc(rows[index].text)}\n${esc(rows[index].detail)}</p>${sourceLink(rows[index].source)}`)
  },
  eject: ejectCard,
  'inspect-file': async button => {
    try {
      const { inspectFile } = await import('./specimen-view.js')
      if (button.isConnected && !card.inert && !specimen.open) {
        button.focus({ preventScroll: true })
        inspectFile(specimen, rows[selected], selected, data.settings)
      }
    } catch (error) {
      console.warn('Archive inspection unavailable:', error)
      alertUser('暂时无法打开三维检视')
    }
  },
  'back-card': () => turnCard(-1),
  'next-card': () => turnCard(1),
  play: toggleTimer,
  restart: () => {
    if (!canReset()) return
    if (data.timer.until || data.timer.remaining !== data.timer.minutes * 60000) {
      confirm('重置专注', resetWarning(), async () =>
        canReset() && await change(d => { d.timer = newTimer(d.timer.minutes) }), '重置', 'RotateCcw')
    } else alertUser('计时器已复位')
  },
  minutes: () => canReset() && popup(`${heading('Timer', '专注时长')}<form data-kind="timer">
    <label>分钟<input type="number" min="1" max="120" value="${data.timer.minutes}" name="minutes" required autofocus></label>
    <div class="actions"><button class="primary" type="submit">保存</button></div></form>`),
  budget: () => popup(`${heading('Wallet', '月预算')}<form data-kind="budget">
    <label>每月预算 (¥)<input name="amount" inputmode="decimal" aria-describedby="amount-error"
      value="${data.settings.budget ? (data.settings.budget / 100).toFixed(2) : ''}" placeholder="留空不设预算" autofocus>
      <small id="amount-error" role="alert" hidden></small></label>
    <div class="actions"><button class="primary" type="submit">${icon('Check')}保存</button></div></form>`),
  theme: () => change(d => { d.settings.dark = !d.settings.dark }),
  fullscreen: async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { alertUser('此浏览器不支持全屏。') }
  },
  settings: () => popup(settingsForm(data, demo, !demo && (cloud.user?.email || (cloud.configured ? '未登录' : '未启用')))),
  cloud: openCloud,
  'cloud-mode': b => popup(authForm(b.form.dataset.mode === 'login', b.form.elements.email.value)),
  'cloud-upload': () => syncCloud(true),
  'cloud-download': () => syncCloud(false),
  'cloud-history': cloudHistory,
  'cloud-restore': restorePoint,
  'cloud-logout': logout,
  review: () => popup(reviewDialog(data, date)),
  'capture-kind': setCaptureKind,
  'review-go': b => {
    filters.task = b.dataset.filter === 'pending' ? 1 : 0
    filters.category = ''
    filters.search = ''
    periods.tasks = b.dataset.filter === 'pending' ? { unit: 'all' } : { unit: 'week' }
    closeEditor()
    location.hash = `#${b.dataset.hash}`
  },
  export: backup,
  import: () => $('#restore').click(),
  samples: () => confirm('清除示例', '仅删除尚未改动的示例任务和随记。', () => change(d => {
    d.tasks = d.tasks.filter(t => !t.sample)
    d.notes = d.notes.filter(n => !n.sample)
  }), '清除'),
  assistant: () => assistant(''),
  model: connectModel,
  'stop-model': () => {
    modelRequest.abort()
    modelState('retry', '已取消')
  },
  prompt: b => assistant(prompts[Number(b.dataset.index)]),
  prev: () => switchStation(-1),
  next: () => switchStation(1),
  spin: () => sceneAction('spin'),
  explode: () => sceneAction('explode'),
  'zoom-in': () => scene?.zoomBy(1.25),
  'zoom-out': () => scene?.zoomBy(.8),
  fit: () => scene?.zoomBy(0),
  loupe: () => scene?.loupe(),
  survey: () => scene?.survey(),
  blueprint: () => scene?.blueprint(),
  reset: () => sceneAction('reset')
}
document.addEventListener('click', e => {
  if (!ready) return
  const link = e.target.closest('.home-card, .module .more, .study-actions a[href="#focus"]')
  if (link?.hash && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
    if (link.closest('.study-actions') && inPeriod(date, rangeFor('focus'))) return
    const view = link.hash.slice(1)
    const normal = { tasks: 'day', focus: 'day', notes: 'all', expenses: 'month' }
    periods[view] = link.classList.contains('more') ? { unit: 'all' } :
      periods.home.unit === 'overview' ? { unit: normal[view] } : periods.home
    if (view === 'tasks') {
      taskPosition = null
      filters.task = 0
    } else if (view === 'expenses') {
      filters.category = ''
      filters.ledgerReturn = null
    } else if (view === 'notes') {
      filters.source = 'notes'
      filters.search = ''
    }
  }
  const b = e.target.closest('button[data-act]')
  if (b) actions[b.dataset.act](b)
})
// A returning wing can cross a stationary pointer. Only real movement starts a preview.
for (const type of ['pointermove', 'focusin', 'pointerout', 'focusout']) {
  panel.addEventListener(type, e => {
    if (restoring || e.pointerType === 'touch') return
    const slip = e.target.closest('.slip')
    if (type === 'pointermove' && (selected >= 0 || slip === linked)) return
    const leaving = type.endsWith('out')
    if (leaving && (!slip || slip.contains(e.relatedTarget))) return
    const row = slip && !leaving ? Number(slip.dataset.row) : -1
    linkRow(row)
    if (current !== 'notes') scene?.hover(row)
  })
}
document.addEventListener('submit', e => {
  if (!ready) return
  e.preventDefault()
  if (e.target.id === 'command') assistant($('#query').value.trim())
  else {
    const submit = e.target.querySelector('[type=submit]')
    if (submit?.disabled) return
    if (submit) {
      submit.disabled = true
      submit.setAttribute('aria-busy', 'true')
    }
    Promise.resolve(saveForm(e.target)).finally(() => {
      if (submit?.isConnected) {
        submit.disabled = false
        submit.removeAttribute('aria-busy')
      }
    })
  }
})
function search(e) {
  if (e.target.type !== 'search' || !panel.contains(e.target) || e.isComposing || filters.search === e.target.value) return
  filters.search = e.target.value
  paintEntries()
}
document.addEventListener('compositionend', search)
document.addEventListener('input', e => {
  if (!ready) return
  search(e)
  if (e.target.id === 'recap-text') e.target.form.elements.date.required = !!e.target.value.trim()
  if (e.target.name === 'knowledge') {
    const source = knowledgeLink(e.target.value)
    const link = editor.querySelector('.knowledge-field a')
    link.href = source || 'https://rysta.pages.dev/'
    link.querySelector('span').textContent = source ? '打开原文' : '浏览知识库'
    e.target.removeAttribute('aria-invalid')
    $('#knowledge-error').hidden = true
  }
  if (e.target.closest('.period-nav') && e.target.matches('input')) {
    const { anchor, unit } = rangeFor()
    if (!e.target.value || !e.target.validity.valid) {
      e.target.value = unit === 'month' ? anchor.slice(0, 7) : anchor
      return
    }
    setPeriod(unit, unit === 'month' ? `${e.target.value}-01` : e.target.value)
  }
})
document.addEventListener('change', e => {
  if (!ready) return
  if (e.target.name === 'reviewDays') updateReviewDate(e.target.form)
  if (e.target.name === 'source') {
    filters.source = e.target.value
    filters.search = ''
    selectCard(-1)
    route()
    focusQuietly(panel.querySelector('.search select'))
    return
  }
  if (['model', 'mode'].includes(e.target.name)) setModelMode(e.target.name === 'model')
  if (e.target.id === 'restore') {
    restore(e.target.files[0])
    e.target.value = ''
  }
  const opt = e.target.dataset.setting
  if (opt) {
    const value = e.target.checked
    void change(d => { d.settings[opt] = value }).then(ok => {
      if (!ok) e.target.checked = data.settings[opt]
    })
    if (opt === 'sound') armSound()
  }
})
document.addEventListener('fullscreenchange', () => {
  const el = $('[data-act=fullscreen]')
  el.dataset.tip = document.fullscreenElement ? '退出全屏' : '全屏'
  el.innerHTML = icon(document.fullscreenElement ? 'Minimize' : 'Maximize')
  hydrate(el.parentNode)
})
document.addEventListener('keydown', e => {
  if (!ready || library?.overview.open || specimen.open) return
  const typing = e.target.matches('input,textarea,select') || e.target.isContentEditable
  const mod = e.ctrlKey || e.metaKey
  if (!e.isComposing && !e.repeat && !e.altKey && !e.shiftKey) {
    if (draft?.quickNote && e.target.matches('textarea') && mod && e.key === 'Enter') {
      e.preventDefault()
      draft.form.requestSubmit()
      return
    }
    if (!typing && !editor.open && (mod ? e.key.toLowerCase() === 'k' : e.key === '/')) {
      e.preventDefault()
      if (library && mod) $('#library-search').focus()
      else quickCapture()
      return
    }
    if (!editor.open && e.target.id === 'query' && e.key === 'Escape') {
      e.preventDefault()
      e.target.blur()
      return
    }
  }
  if (e.key === 'Escape' && !editor.open && !e.isComposing && scene?.skipIntro()) {
    e.preventDefault()
    return
  }
  const model = panel.open && current
  if (!editor.open && (model || (library && !typing)) && !e.isComposing) {
    if (e.key === 'Escape') {
      e.preventDefault()
      if (library?.dismiss()) return
      if (postId) {
        location.hash = 'notes'
        return
      }
      if (selected >= 0) ejectCard()
      else if ($('[data-act=loupe]').getAttribute('aria-pressed') === 'true') actions.loupe()
      else if (scene?.zoomed()) actions.fit()
      else if (library) location.hash = 'home'
      else closeDialog(panel)
    } else if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (postId) {
        if (e.key === 'ArrowLeft') turnPost(-1)
        if (e.key === 'ArrowRight') turnPost(1)
      } else if (selected >= 0) {
        if (e.key === 'ArrowLeft') actions['back-card']()
        if (e.key === 'ArrowRight') actions['next-card']()
      } else if (e.target.matches('.slip > [data-act=extract]') && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault()
        const index = Number(e.target.dataset.index) + (e.key === 'ArrowDown' ? 1 : -1)
        panel.querySelector(`.slip[data-row="${index}"] > [data-act=extract]`)?.focus()
      } else if (scene && current !== 'notes') {
        const action = { '+': 'zoom-in', '=': 'zoom-in', '-': 'zoom-out', '0': 'fit', b: 'blueprint' }[e.key.toLowerCase()]
        if (action && (!e.repeat || action !== 'blueprint')) actions[action]()
      }
    }
    if (model || e.key === 'Escape') return
  }
  if (editor.open || panel.open || typing || e.isComposing) return
  if (growth && e.key === 'Escape') {
    if (!e.repeat && !growth.dismiss()) location.hash = 'home'
    return
  }
  if (mod || e.altKey || e.repeat) return
  const fn = { j: () => { location.hash = 'notes' }, n: () => popup(editForm('tasks', entryDate())) }[e.key.toLowerCase()]
  if (fn) fn()
})
window.addEventListener('hashchange', route)
window.addEventListener('pagehide', () => shareStudyTarget())
window.addEventListener('pageshow', event => {
  if (event.persisted && localSlot && !locked) shareStudyTarget(localSlot, cloud.user?.email)
})
window.addEventListener('storage', async event => {
  if ((event.key === signalKey || event.key === null) && await syncStorage() && !editor.open) {
    alertUser('已同步其他窗口的更改')
  }
})

async function boot() {
  await load()
  ready = true
  render()
  route()
  if (emailReturn) alertUser('请在「终端设置 → 云端同步」使用邮箱和密码登录。')
  tick()
  setInterval(tick, 500)
  document.addEventListener('visibilitychange', tick)
}
boot().catch(error => {
  locked = true
  $('#storage').textContent = '只读模式'
  alertUser(error.message || '无法初始化本地存储。')
})
