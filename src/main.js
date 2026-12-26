import '@fontsource-variable/space-grotesk'
import './style.css'
import { key, day, id, fresh, validate, pad, cents, newTimer, finishTimer, timeLeft, interpret } from './data.js'
import { $, esc, icon, hydrate, heading, dashboard, entries, panelShell, renderTimer, editForm, settingsForm, modelForm, noteRow } from './ui.js'
import { ask, localModels, searchNotes } from './models.js'
import { createScene } from './scene.js'
import { stations } from './island.js'

const panel = $('#panel'), editor = $('#editor'), toast = $('#toast')
const filters = { task: 0, search: '', month: day().slice(0, 7) }
let date = day(), current = '', scene, toastHandle, confirmAction, audio
let raw, data, modelRequest, modelQuery = '', locked = false

function alertUser(message) {
  const el = toast
  el.textContent = message
  ;(editor.open ? editor : panel.open ? panel : document.body).append(el)
  el.classList.add('show')
  clearTimeout(toastHandle)
  toastHandle = setTimeout(() => el.classList.remove('show'), 3000)
}

function load() {
  try {
    raw = localStorage.getItem(key)
    data = raw === null ? fresh(date, matchMedia('(prefers-reduced-motion: reduce)').matches) : validate(JSON.parse(raw))
    if (raw === null) {
      raw = JSON.stringify(data)
      localStorage.setItem(key, raw)
    }
    locked = false
    $('#storage').textContent = '本地存储'
  } catch {
    locked = true
    $('#storage').textContent = '只读模式'
    data = fresh(date, true)
    data.tasks = data.notes = []
    alertUser('无法加载本地存档。已暂停写入，请检查浏览器存储或恢复备份。')
  }
}

function change(mutate, restore = false) {
  try {
    if (locked && !restore) throw Error('存档只读，请先恢复备份。')
    const next = structuredClone(data)
    mutate(next)
    const json = JSON.stringify(validate(next))
    if (localStorage.getItem(key) !== raw) {
      load()
      render()
      throw Error('存档已更新，请核对后重试。')
    }
    localStorage.setItem(key, json)
    raw = json
    data = next
    locked = false
    $('#storage').textContent = '本地存储'
  } catch (error) {
    alertUser(error.name === 'QuotaExceededError' ? '本地空间已满，未保存。' : error.message)
    return false
  }
  render()
  return true
}

function paintTimer() {
  renderTimer(timeLeft(data.timer, Date.now()), data.timer.minutes * 60000)
}
function paintEntries() {
  if (!current) return
  const list = $('.entries')
  list.innerHTML = entries(data, date, current, filters)
  hydrate(list)
  paintTimer()
}
function tools() {
  if (!scene) return
  for (const [action, value] of Object.entries(scene.state())) {
    $(`[data-act="${action}"]`).setAttribute('aria-pressed', value)
  }
}
const compact = matchMedia('(max-width: 900px)')
function positionTools() {
  const toolbar = $('.tools')
  const area = compact.matches ? $('.stage') : $('footer')
  if (toolbar.parentElement !== area) area.append(toolbar)
}
compact.addEventListener('change', positionTools)
positionTools()
function render() {
  const progress = dashboard(data, date)
  const { scene: index } = data.settings
  $('#station-code').textContent = `STATION  /  ${pad(index + 1)}`
  $('#station-title').textContent = stations[index].name
  scene?.sync(data.settings, progress, !!data.timer.until)
  tools()
  paintEntries()
  paintTimer()
}
function route() {
  const hash = location.hash.slice(1)
  current = ['tasks', 'notes', 'focus', 'expenses'].includes(hash) ? hash : ''
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#' + (current || 'home')) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  })
  if (editor.open) editor.close()
  if (current) {
    if (panel.contains(toast)) document.body.append(toast)
    panel.innerHTML = panelShell(current, filters)
    hydrate(panel)
    paintEntries()
    if (!panel.open) panel.showModal()
  } else {
    panel.close()
  }
}

function popup(html) {
  modelRequest?.abort()
  confirmAction = null
  if (editor.contains(toast)) document.body.append(toast)
  editor.innerHTML = html
  hydrate(editor)
  if (!editor.open) editor.showModal()
  else editor.querySelector('[autofocus]')?.focus()
}
editor.addEventListener('close', () => modelRequest?.abort())
function confirm(title, message, action, label = '确认', glyph = 'Info') {
  popup(`${heading(glyph, title)}<p class="answer">${esc(message)}</p>
    <div class="actions"><button type="button" data-act="close">取消</button>
    <button class="primary" data-act="confirm">${label}</button></div>`)
  confirmAction = action
}
function closeDialog(dialog) {
  if (dialog === panel) {
    history.replaceState(null, '', '#home')
    route()
  } else {
    modelRequest?.abort()
    editor.close()
  }
}
for (const dialog of [panel, editor]) {
  dialog.addEventListener('cancel', e => {
    e.preventDefault()
    closeDialog(dialog)
  })
  dialog.addEventListener('close', () => {
    if (dialog.contains(toast)) document.body.append(toast)
  })
  dialog.addEventListener('click', e => {
    const r = dialog.getBoundingClientRect()
    if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) {
      closeDialog(dialog)
    }
  })
}

function armSound() {
  if (!data.settings.sound || !window.AudioContext) return
  audio ??= new AudioContext()
  audio.resume().catch(() => {})
}
function tick() {
  const now = new Date()
  $('#clock').textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}`
  $('#seconds').textContent = pad(now.getSeconds())
  $('#date').textContent = `${day(now).replaceAll('-', '.')}  /  星期${'日一二三四五六'[now.getDay()]}`
  if (date !== day(now)) {
    date = day(now)
    render()
  }
  if (data.timer.until && +now >= data.timer.until) {
    if (change(d => finishTimer(d, +now))) {
      alertUser('本轮专注已完成')
      if (data.settings.sound && audio?.state === 'running') {
        const source = audio.createOscillator(), gain = audio.createGain()
        source.frequency.value = 680
        gain.gain.setValueAtTime(.1, audio.currentTime)
        gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .44)
        source.connect(gain).connect(audio.destination)
        source.start()
        source.stop(audio.currentTime + .45)
      }
    }
  }
  paintTimer()
}
function start(d) {
  d.timer.until = Date.now() + d.timer.remaining
  armSound()
}
function toggleTimer() {
  change(d => {
    if (finishTimer(d, Date.now())) return
    if (d.timer.until) {
      d.timer.remaining = Math.min(d.timer.remaining, Math.max(1, timeLeft(d.timer, Date.now())))
      d.timer.until = 0
    } else start(d)
  })
}
function saveForm(form) {
  const { kind, id: uid } = form.dataset
  const fields = new FormData(form)
  if (kind === 'model') return runModel(form, fields)
  if (kind === 'timer') {
    const set = () => change(d => { d.timer = newTimer(Number(fields.get('minutes'))) })
    if (data.timer.until || data.timer.remaining !== data.timer.minutes * 60000) {
      return confirm('更改时长', '当前计时会被重置。', set)
    }
    if (set()) editor.close()
    return
  }
  const text = fields.get('text').trim()
  if (!text) return alertUser('内容不能为空。')
  const row = { id: uid || id(), text, date: fields.get('date') }
  if (kind === 'expenses') {
    try { row.cents = cents(fields.get('amount')) } catch (error) { return alertUser(error.message) }
    row.category = fields.get('category')
  }
  if (kind === 'tasks') {
    row.important = fields.has('important')
    row.done = data.tasks.find(r => r.id === uid)?.done ?? false
  }
  if (change(d => {
    const index = d[kind].findIndex(r => r.id === uid)
    if (uid && index < 0) throw Error('记录已不存在。')
    if (index < 0) d[kind].unshift(row)
    else d[kind][index] = row
  })) {
    editor.close()
    if (kind === 'expenses' && current === 'expenses') {
      filters.month = row.date.slice(0, 7)
      route()
    }
    alertUser('已保存')
  }
}
const prompts = ['今日简报', '接下来先做什么', '本月支出', '专注 25 分钟']
function setModelMode(pick = false) {
  const { model, mode } = $('#editor form').elements
  if (pick) mode.value = /embed|bge|e5-/i.test(model.value) ? 'search' : 'chat'
  $('#summary').hidden = mode.value !== 'chat'
  $('#disclosure').hidden = mode.value !== 'search'
}
async function connectModel() {
  popup(`${heading('Sparkles', '本机模型')}<p class="answer">正在连接 Ollama…</p>`)
  modelRequest = new AbortController()
  const { signal } = modelRequest
  try {
    const names = await localModels(signal)
    if (signal.aborted) return
    if (!names.length) {
      $('.answer').textContent = 'Ollama 中未找到本地模型。'
      return
    }
    popup(modelForm(names, modelQuery))
    setModelMode(true)
  } catch {
    if (!signal.aborted) $('.answer').textContent = '未能连接本机 Ollama（127.0.0.1:11434）。离线指令仍可使用。'
  }
}
async function runModel(form, fields) {
  const question = fields.get('question').trim()
  if (!question) return alertUser('问题不能为空。')
  const model = fields.get('model')
  const result = $('.model-result')
  modelRequest?.abort()
  modelRequest = new AbortController()
  const { signal } = modelRequest
  result.textContent = '正在处理…'
  const controls = [...form.elements]
  controls.forEach(control => { control.disabled = true })
  try {
    if (fields.get('mode') === 'search') {
      const records = await searchNotes(model, question, data.notes, signal)
      result.innerHTML = records.length ? records.map(r => noteRow(r, true)).join('') : '暂无随记'
    } else {
      const summary = fields.has('summary') ? interpret('今日简报', data, date).message : ''
      result.textContent = await ask(model, question, summary, signal)
    }
  } catch {
    if (!signal.aborted) result.textContent = '模型未能返回结果，请检查服务、所选模型和模式。'
  } finally {
    controls.forEach(control => { control.disabled = false })
  }
}
function assistant(query) {
  modelQuery = query || $('#query').value.trim()
  let result
  try { result = interpret(query, data, date) } catch (error) { return alertUser(error.message) }
  if (!result.type || !query) {
    popup(`${heading('Sparkles', '本地助手')}
      ${query ? `<p class="answer">${esc(result.message)}</p>` : ''}
      <div class="suggestions">${prompts.map((p, i) =>
        `<button data-act="prompt" data-index="${i}">${p}${icon('ArrowRight')}</button>`).join('')}
        <button data-act="model">本机模型 · Ollama${icon('Sparkles')}</button></div>`)
    if (query) $('#query').value = ''
    return
  }
  confirm('本地助手', result.message, () => {
    const ok = change(d => {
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
  a.download = `pirten-${date}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
async function restore(file) {
  if (!file) return
  try {
    if (file.size > 12 * 1024 * 1024) throw Error()
    const next = validate(JSON.parse(await file.text()))
    confirm('恢复备份', `将用备份中的 ${next.tasks.length} 项任务、${next.notes.length} 条随记、${next.expenses.length} 笔支出和 ${next.sessions.length} 次专注覆盖当前数据。`,
      () => change(d => {
        for (const name of ['format', 'tasks', 'notes', 'expenses', 'sessions', 'timer', 'settings']) d[name] = next[name]
      }, true), '覆盖并恢复', 'Upload')
  } catch { alertUser('备份无效，原存档未更改。') }
}
function switchStation(delta) {
  change(d => { d.settings.scene = (d.settings.scene + delta + stations.length) % stations.length })
}
function sceneAction(action) {
  if (action === 'reset') scene?.reset()
  else scene?.toggle(action)
  tools()
}
const actions = {
  close: b => closeDialog(b.closest('dialog')),
  confirm: () => {
    if (confirmAction?.()) {
      editor.close()
      alertUser('已更新')
    }
  },
  add: b => popup(editForm(b.dataset.kind, date)),
  edit: b => {
    const { kind, id } = b.dataset
    popup(editForm(kind, date, data[kind].find(r => r.id === id)))
  },
  delete: () => {
    const { kind, id } = editor.querySelector('form').dataset
    confirm('删除记录', '删除后无法撤销。', () => change(d => { d[kind] = d[kind].filter(r => r.id !== id) }), '删除', 'Trash2')
  },
  check: b => change(d => {
    const row = d.tasks.find(t => t.id === b.dataset.id)
    row.done = !row.done
    delete row.sample
  }),
  filter: b => { filters.task = Number(b.dataset.index); route() },
  play: toggleTimer,
  restart: () => {
    if (data.timer.until || data.timer.remaining !== data.timer.minutes * 60000) {
      confirm('重置专注', '本轮未完成的时间不会计入档案。', () => change(d => { d.timer = newTimer(d.timer.minutes) }), '重置', 'RotateCcw')
    } else alertUser('计时器已复位')
  },
  minutes: () => popup(`${heading('Timer', '专注时长')}<form data-kind="timer">
    <label>分钟<input type="number" min="1" max="120" value="${data.timer.minutes}" name="minutes" required autofocus></label>
    <div class="actions"><button class="primary" type="submit">保存</button></div></form>`),
  theme: () => change(d => { d.settings.dark = !d.settings.dark }),
  fullscreen: async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { alertUser('此浏览器不支持全屏。') }
  },
  settings: () => popup(settingsForm(data)),
  export: backup,
  import: () => $('#restore').click(),
  samples: () => confirm('清除示例', '仅删除尚未改动的示例任务和随记。', () => change(d => {
    d.tasks = d.tasks.filter(t => !t.sample)
    d.notes = d.notes.filter(n => !n.sample)
  }), '清除'),
  assistant: () => assistant(''),
  model: connectModel,
  prompt: b => assistant(prompts[Number(b.dataset.index)]),
  prev: () => switchStation(-1),
  next: () => switchStation(1),
  spin: () => sceneAction('spin'),
  explode: () => sceneAction('explode'),
  reset: () => sceneAction('reset')
}
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]')
  if (b) actions[b.dataset.act](b)
})
document.addEventListener('submit', e => {
  e.preventDefault()
  if (e.target.id === 'command') assistant($('#query').value.trim())
  else saveForm(e.target)
})
document.addEventListener('input', e => {
  if (e.target.type === 'search') {
    filters.search = e.target.value
    paintEntries()
  }
  if (e.target.type === 'month' && e.target.value) {
    filters.month = e.target.value
    paintEntries()
  }
})
document.addEventListener('change', e => {
  if (['model', 'mode'].includes(e.target.name)) setModelMode(e.target.name === 'model')
  if (e.target.id === 'restore') {
    restore(e.target.files[0])
    e.target.value = ''
  }
  const opt = e.target.dataset.setting
  if (opt) {
    if (!change(d => { d.settings[opt] = e.target.checked })) e.target.checked = data.settings[opt]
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
  if (editor.open || panel.open || e.target.matches('input,textarea,select') || e.isComposing) return
  if (e.ctrlKey || e.metaKey) {
    if (e.key.toLowerCase() === 'k') {
      e.preventDefault()
      $('#query').focus()
    }
    return
  }
  if (e.altKey || e.repeat) return
  const fn = { arrowleft: actions.prev, arrowright: actions.next, c: actions.explode, v: actions.explode,
    escape: actions.reset, j: () => { location.hash = 'notes' }, n: () => popup(editForm('tasks', date)) }[e.key.toLowerCase()]
  if (fn) fn()
})
window.addEventListener('hashchange', route)
window.addEventListener('storage', event => {
  if ((event.key === key || event.key === null) && localStorage.getItem(key) !== raw) {
    if (editor.open) editor.close()
    load()
    render()
    alertUser('已同步其他窗口的更改')
  }
})
load()
try {
  scene = createScene($('#world'))
} catch (error) {
  console.warn('3D view unavailable:', error)
  $('#fallback').hidden = false
  $('.tools').hidden = true
}
render()
route()
tick()
setInterval(tick, 500)
document.addEventListener('visibilitychange', tick)
