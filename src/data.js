export const key = 'pirten.local.v1'
export const noteLimit = 20000
export const categories = ['餐饮', '交通', '学习', '购物', '娱乐', '其他']
export const categoryColors = [0xb68a67, 0x536573, 0x718e80, 0x996a5a, 0x918e85, 0xa9aca9]
export const pad = n => String(n).padStart(2, '0')
export const day = (date = new Date()) =>
  `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
export const id = () => crypto.randomUUID()
export const money = cents => `¥${(cents / 100).toFixed(2)}`
export const sum = records => records.reduce((n, r) => n + r.cents, 0)
export const todayTasks = (data, date) => data.tasks.filter(t => t.date === date)
export const pending = (data, date) => data.tasks.filter(t => !t.done && t.date <= date)
export const sessionMinutes = sessions => sessions.reduce((n, s) => n + s.minutes, 0)

export function dailyActions(data, date) {
  const open = pending(data, date).sort((a, b) => a.date.localeCompare(b.date))
  const first = open.find(t => !t.sample)
  const due = open.filter(t => !t.sample && t.date === first?.date)
  const important = due.filter(t => t.important)
  const candidates = important.length ? important : due
  const study = studyResume(data, date, candidates)
  return {
    today: open.filter(t => t.date === date),
    overdue: open.filter(t => t.date < date),
    review: open.filter(t => t.review),
    next: study?.active || study?.task || !candidates.length ? study : { task: candidates[0] }
  }
}

// Work in local calendar days, including when daylight saving changes the length of a day.
export function shiftPeriod(unit, anchor, step) {
  const d = new Date(`${anchor}T12:00:00`)
  if (unit === 'month') {
    const n = d.getDate()
    d.setMonth(d.getMonth() + step + 1, 0)
    d.setDate(Math.min(n, d.getDate()))
  } else d.setDate(d.getDate() + step * (unit === 'week' ? 7 : 1))
  return d.getFullYear() >= 1 && d.getFullYear() <= 9999 ? day(d) : null
}

export function checkInDates(saved) {
  if (Array.isArray(saved)) return new Set(saved.filter(validDate))
  // The old format retained only the last streak. Bound its length before expanding it.
  const dates = new Set()
  if (!validDate(saved?.date) || !Number.isInteger(saved.days) || saved.days < 1 || saved.days > 36600) return dates
  let date = saved.date
  for (let i = 0; i < saved.days && date; i++) {
    dates.add(date)
    date = shiftPeriod('day', date, -1)
  }
  return dates
}

export function periodRange(unit, anchor) {
  if (unit === 'all' || unit === 'overview') return { unit, anchor }
  let start = anchor, end = anchor
  const d = new Date(`${anchor}T12:00:00`)
  if (unit === 'week') {
    const weekday = (d.getDay() + 6) % 7
    start = shiftPeriod('day', anchor, -weekday) ?? '0001-01-01'
    end = shiftPeriod('day', anchor, 6 - weekday) ?? '9999-12-31'
  } else if (unit === 'month') {
    start = `${anchor.slice(0, 7)}-01`
    d.setMonth(d.getMonth() + 1, 0)
    end = day(d)
  }
  return { unit, anchor, start, end }
}

export const inPeriod = (date, range) => !range?.start || (date >= range.start && date <= range.end)
export const periodRows = (records, range) => records.filter(r => inPeriod(r.date, range))

export function periodSummary(data, range) {
  const overview = range.unit === 'overview'
  const daily = overview ? periodRange('day', range.anchor) : range
  const tasks = periodRows(data.tasks, daily)
  const sessions = periodRows(data.sessions, daily)
  const expenses = periodRows(data.expenses, overview ? periodRange('month', range.anchor) : range)
  const notes = periodRows(data.notes, range)
  return { tasks, done: tasks.filter(t => t.done).length, sessions, minutes: sessionMinutes(sessions),
    expenses, total: sum(expenses), notes }
}

export function reviewSummary(data, date) {
  const range = periodRange('week', date)
  const tasks = periodRows(data.tasks, range)
  const sessions = periodRows(data.sessions, range)
  const expenses = periodRows(data.expenses, range)
  const notes = periodRows(data.notes, range)
  const open = pending(data, date).sort((a, b) => a.date.localeCompare(b.date) ||
    Number(b.important) - Number(a.important) || a.text.localeCompare(b.text))
  const activeDays = new Set([...tasks.filter(t => t.done), ...sessions, ...expenses, ...notes]
    .map(record => record.date)).size
  const spending = categories.map(category => ({
    category, cents: sum(expenses.filter(record => record.category === category))
  })).filter(record => record.cents).sort((a, b) => b.cents - a.cents)
  return {
    range, tasks, done: tasks.filter(t => t.done).length, sessions,
    minutes: sessionMinutes(sessions), expenses, total: sum(expenses), notes,
    activeDays, overdue: open.filter(task => task.date < date),
    nextTask: open[0] || null, topCategory: spending[0] || null
  }
}

export function ledgerSummary(data, range) {
  const bills = periodRows(data.expenses, range)
  const total = sum(bills)
  const budget = range.unit === 'month' ? data.settings.budget : undefined
  const stats = categories.map((name, i) => ({
    name, accent: categoryColors[i], cents: sum(bills.filter(r => r.category === name))
  })).filter(r => r.cents)
  return { total, count: bills.length, stats, budget, usage: budget ? total / budget : 0 }
}

export function knowledgeLink(value) {
  if (typeof value !== 'string') return ''
  const text = value.trim()
  const path = text.match(/^https:\/\/[^/@?#]+(\/[^?#]*)/i)?.[1]
  if (!path || text.length > 2048 || /[\x00-\x1f\\]/.test(text)) return ''
  try {
    const url = new URL(text)
    if (url.origin !== 'https://rysta.pages.dev' || url.username || url.password) return ''
    const page = decodeURIComponent(path)
    if (page.trim() === '/' || /\/\/|\/\.{1,2}(?:\/|$)/.test(page) ||
        /[\x00-\x1f\\]/.test(page + decodeURIComponent(url.hash))) return ''
    url.search = ''
    return url.href.length <= 2048 ? url.href : ''
  } catch {
    return ''
  }
}

export const resourceTypes = ['网站', '论文', '视频', '工具']
const tagSeparator = /[\s,，、]+/

export function resourceLink(value) {
  if (typeof value !== 'string') return ''
  const text = value.trim()
  if (text.length > 2048 || /[\x00-\x1f\\]/.test(text) || !/^https?:\/\/[^/@?#\s]+(?:[/?#]|$)/i.test(text)) return ''
  try {
    const url = new URL(text)
    return url.href.length <= 2048 ? url.href : ''
  } catch {
    return ''
  }
}

export function resourceTags(value) {
  const tags = [...new Set(value.split(tagSeparator).filter(Boolean))]
  if (tags.length > 8) throw Error('每条资源最多添加 8 个标签。')
  if (tags.some(tag => tag.length > 20)) throw Error('每个标签最多 20 个字。')
  return tags
}

export function studyResume(data, date, candidates = data.tasks) {
  const { tasks, timer } = data
  const active = timer.until > 0 || timer.remaining < timer.minutes * 60000
  const current = active && tasks.find(r => r.id === timer.taskId)
  if (active && !current?.source) return { task: current, active }
  const linked = new Map(tasks.filter(r => r.source).map(r => [r.id, r]))
  const recent = rows => rows.filter(r => r.source && r.date <= date).sort((a, b) => b.date.localeCompare(a.date))
  const notes = recent(data.notes)
  const sessions = recent(data.sessions.map(r => !r.source && linked.has(r.taskId)
    ? { ...r, source: linked.get(r.taskId).source } : r))
  const open = recent(candidates.filter(r => !r.done))
  const eligible = new Set(open)
  const last = sessions.find(r => {
    const t = linked.get(r.taskId)
    return eligible.has(t) && t.date === open[0].date && t.source === r.source
  })
  const task = active ? current : linked.get(last?.taskId) || open[0]
  const latest = notes[0] && (!sessions[0] || notes[0].date >= sessions[0].date) ? notes[0] : sessions[0]
  const source = task?.source || latest?.source
  if (!source) return null
  return { source, task, note: notes.find(r => r.source === source), session: sessions.find(r => r.source === source), active }
}

// The list and the 3D slots must use exactly the same ordering and filters.
export function cardRows(data, view, filters, range, today = day()) {
  if (view === 'expenses') {
    const bills = periodRows(data.expenses, range)
    const max = bills.reduce((n, r) => Math.max(n, r.cents), 1)
    const rows = filters.category ? bills.filter(r => r.category === filters.category) : bills
    rows.sort((a, b) => b.date.localeCompare(a.date))
    return rows.map(r => ({ ...r, kind: view, weight: r.cents / max,
      accent: categoryColors[categories.indexOf(r.category)],
      detail: `${r.category} · ${money(r.cents)}` }))
  }
  if (view !== 'notes' && view !== 'tasks') return []
  const kind = view === 'tasks' ? 'tasks' : filters.source
  const source = periodRows(data[kind], range)
  const query = view === 'tasks' ? '' : filters.search.trim().toLowerCase()
  const tasks = kind === 'sessions' ? new Map(data.tasks.map(r => [r.id, r])) : null
  return source.filter(r => view !== 'tasks' || !filters.task || r.done === (filters.task === 2)).map(r => {
    if (kind === 'sessions') {
      const task = tasks.get(r.taskId)
      return {
        kind, id: `focus-${r.until}`, date: r.date, text: task?.text || '独立专注', source: r.source || task?.source,
        detail: `${new Date(r.until).toTimeString().slice(0, 5)} · ${r.minutes} 分钟`, accent: 0xc4a380
      }
    }
    if (kind === 'tasks') {
      const overdue = !r.done && r.date < today
      const detail = r.done ? '已完成' : r.important ? '重要待办' : '待办'
      return { ...r, kind, overdue, detail: overdue ? `逾期 · ${detail}` : detail,
        accent: overdue ? 0xb36b45 : r.done ? 0x769985 : r.important ? 0xba8459 : view === 'tasks' ? 0x8b8882 : 0xe7e5e1 }
    }
    return { ...r, kind, detail: `${r.text.length} 字`, accent: 0xa3acae }
  }).filter(r => !query || r.text.toLowerCase().includes(query) ||
    (r.source && (r.source.toLowerCase().includes(query) || decodeURIComponent(r.source).toLowerCase().includes(query))))
}

export function newTimer(minutes, taskId = '') {
  return taskId
    ? { minutes, remaining: minutes * 60000, until: 0, taskId }
    : { minutes, remaining: minutes * 60000, until: 0 }
}

export function timeLeft(timer, now) {
  return timer.until ? Math.max(0, timer.until - now) : timer.remaining
}

export function finishTimer(data, now) {
  if (!data.timer.until || now < data.timer.until) return false
  const { until, minutes, taskId } = data.timer
  const session = { date: day(new Date(until)), until, minutes }
  if (taskId) {
    session.taskId = taskId
    const source = data.tasks.find(r => r.id === taskId)?.source
    if (source) session.source = source
  }
  data.sessions.unshift(session)
  data.timer = newTimer(minutes)
  return true
}

export const reviewIntervals = [1, 3, 7, 14]

export function applyRecap(data, { session, task }, today, { note, complete, nextTask, reviewDays = 0, reviewText }) {
  if (!data.sessions.some(s => s.until === session.until && s.date === session.date &&
      s.taskId === session.taskId && s.minutes === session.minutes && s.source === session.source)) {
    throw Error('专注记录已变更，请重新打开小结。')
  }
  if (reviewDays !== 0 && !reviewIntervals.includes(reviewDays)) throw Error('请选择有效的复习间隔。')
  const title = reviewText?.trim()
  if (reviewDays && !title) throw Error('请填写复习内容。')
  if (!complete && !note.text && !nextTask && !reviewDays) throw Error('请至少选择一项操作或写下随记。')
  const due = reviewDays && shiftPeriod('day', today, reviewDays)
  const tomorrow = nextTask && shiftPeriod('day', today, 1)
  if ((reviewDays && !due) || (nextTask && !tomorrow)) throw Error('安排的日期超出范围。')
  if (due && data.tasks.some(t => t.review && !t.done && t.date === due && t.text === title && t.source === note.source)) {
    throw Error('当天已有相同复习，请选「不安排」或修改复习内容。')
  }
  if (complete) {
    const current = data.tasks.find(r => r.id === session.taskId)
    if (!current || current.done || JSON.stringify(current) !== JSON.stringify(task)) {
      throw Error('关联任务已变更，请取消勾选或重新打开小结。')
    }
    current.done = true
    delete current.sample
  }
  if (note.text) data.notes.unshift(note)
  const linked = note.source ? { source: note.source } : {}
  if (nextTask) data.tasks.unshift({ id: id(), text: nextTask, date: tomorrow, important: false, done: false, ...linked })
  if (due) data.tasks.unshift({ id: id(), text: title, date: due, important: false, done: false, review: true, ...linked })
  return due
}

export function fresh(date = day(), reduce = false) {
  const tasks = ['完成电路分析习题', '整理项目设计文档', '阅读 30 分钟', '制定今日计划']
  return {
    format: 'PIRTEN/1',
    tasks: tasks.map((text, i) => ({ id: id(), text, date, important: i === 0, done: i === 3, sample: true })),
    notes: [
      { id: id(), text: '关于交互设计的一些想法\n把进度映射到场景里的灯光，让变化有迹可循。', date, sample: true },
      { id: id(), text: '本周阅读清单\n电路分析基础、设计中的设计', date, sample: true },
    ],
    expenses: [], sessions: [], resources: [], timer: newTimer(25),
    settings: { scene: 0, reduce, dark: false, sound: false }
  }
}

export function cents(amount) {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(amount)) throw Error('金额需要大于零，最多两位小数。')
  const [whole, fraction = ''] = amount.split('.')
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  if (!result) throw Error('金额需要大于零。')
  return result
}

const validDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s
const duration = n => Number.isInteger(n) && n >= 1 && n <= 120
const validCents = n => Number.isInteger(n) && n >= 1 && n <= 999999999
const flag = v => typeof v === 'boolean'
const timestamp = n => Number.isSafeInteger(n) && n >= 0 && n <= 253402300799999
const recordId = v => typeof v === 'string' && /^[a-z0-9-]{1,64}$/i.test(v)
const validSource = v => v === undefined || (v && knowledgeLink(v) === v)

export function validate(data) {
  const invalid = () => { throw Error('无效的终端数据，原存档未更改。') }
  if (data?.format !== 'PIRTEN/1') invalid()
  const { settings: s, timer: t, sessions } = data
  if (!s || ![0, 1, 2].includes(s.scene) || ![s.reduce, s.dark, s.sound].every(flag) ||
      (s.field !== undefined && !flag(s.field)) || (s.budget !== undefined && !validCents(s.budget))) invalid()
  if (!t || !duration(t.minutes) || !timestamp(t.until) ||
      !Number.isInteger(t.remaining) || t.remaining <= 0 || t.remaining > t.minutes * 60000 ||
      (t.taskId !== undefined && !recordId(t.taskId))) invalid()
  if (!Array.isArray(sessions) || sessions.some(r => !validDate(r?.date) ||
      !duration(r.minutes) || !timestamp(r.until) || !validSource(r.source) ||
      (r.taskId !== undefined && !recordId(r.taskId)))) invalid()
  const ids = new Set(), urls = new Set()
  for (const [list, max] of [['tasks', 100], ['notes', noteLimit], ['expenses', 100], ['resources', 120]]) {
    if (list === 'resources' && data.resources === undefined) continue
    if (!Array.isArray(data[list])) invalid()
    for (const r of data[list]) {
      if (!validDate(r?.date) || typeof r.text !== 'string' || !r.text.trim() || r.text.length > max ||
          typeof r.id !== 'string' || !/^[a-z0-9-]{1,64}$/i.test(r.id) || ids.has(r.id) ||
          (r.sample !== undefined && !flag(r.sample)) || !validSource(r.source)) invalid()
      if (list === 'tasks' && (!flag(r.done) || !flag(r.important) || (r.review !== undefined && !flag(r.review)))) invalid()
      if (list === 'expenses' && (!categories.includes(r.category) || !validCents(r.cents))) invalid()
      if (list === 'resources') {
        if (r.sample || !resourceTypes.includes(r.type) || !flag(r.unread) ||
            !r.url || resourceLink(r.url) !== r.url || urls.has(r.url) ||
            !Array.isArray(r.tags) || r.tags.length > 8 || new Set(r.tags).size !== r.tags.length ||
            r.tags.some(tag => typeof tag !== 'string' || !tag || tag.length > 20 || tagSeparator.test(tag))) invalid()
        urls.add(r.url)
      }
      ids.add(r.id)
    }
  }
  return data
}

const expenseTerms = [
  ['餐饮', /早餐|早饭|早点|早茶|早午餐|中餐|中饭|中午饭|午餐|午饭|午膳|晚餐|晚饭|晚膳|夜宵|宵夜|加餐|下午茶|吃饭|饭钱|餐费|外卖|食堂|快餐|聚餐|咖啡|拿铁|美式|奶茶|饮料|茶|矿泉水|可乐|牛奶|水果|零食|甜品|面包|包子|饭团|牛肉面|拉面|米线|盖饭|麻辣烫|火锅|烧烤|汉堡/],
  ['餐饮', /[一二三四五六七八九十\d]号?食堂|[一二两三]荤[一二两三]素|餐厅|打饭|小吃|自选餐|小碗菜|麻辣香锅|盖浇饭|盒饭|炒饭|拌饭|黄焖鸡|猪脚饭|鸡排饭|水饺|饺子|馄饨|米粉|螺蛳粉|面条|煎饼|粥|豆浆|鸡蛋|油条|炸鸡|轻食|沙县|瑞幸|库迪|星巴克|蜜雪冰城|古茗|麦当劳|肯德基|kfc/i],
  ['交通', /坐?地铁|打车|出租车?|网约车|滴滴|打的|打滴滴|车费|路费|车票|坐?公交车?|公交卡|坐?校车|班车|顺风车|火车票?|高铁票?|机票|停车费?|油费|加油|骑车|单车|共享单车|交通/],
  ['学习', /书费?|教材费?|课程|课本|文具|(?:自助)?打印费?|复印费?|资料费?|考试费?|报名费|培训费?|学费|网课|实验材料|实验元件|电阻|电容|芯片|开发板|学习/],
  ['娱乐', /游戏|电影票?|音乐|演出|门票|展览|会员|视频会员|直播|运动|健身|娱乐|ktv/i],
  ['购物', /购物|网购|淘宝|京东|拼多多|衣服|鞋|耳机|日用品|生活用品|日用百货|礼物|快递费|邮费|文创|超市|便利店|小卖部|买菜/],
  ['其他', /房租|水电费?|电费|热?水费|(?:手机|充)?话费|网费|充值|校园卡充值|药|买药|药费|挂号费|理发|洗衣费?|洗澡|澡堂|洗浴费?|校医院/]
]
const expenseItem = new RegExp(`^(?:吃|喝|点)?(?:${expenseTerms.map(([, pattern]) => pattern.source).join('|')}){1,2}$`, 'i')
const payment = /(?:一共|总共|合计|实付|共计|共|人均|花费|花|用掉|消费|支出|支付|付款|付|扣款|刷卡?){1,2}了?$/
const pricePattern = /([¥￥]\s*)?(\d+(?:,\d+)*(?:\.\d+)?|[零〇一二两三四五六七八九十百千]+(?:点[零〇一二三四五六七八九]+)?)(?:\s*(元钱?|块钱?|毛钱?|角钱?|rmb|cny)(?:\s*(半|[0-9零〇一二三四五六七八九]+)(?:\s*([毛角分])钱?)?)?)?/gi
const durationUnit = /^(?:秒|分(?:钟)?|小时|天|周|个月|年|次|个|件|页|份|杯|碗|公里|米|点)/
const digitMap = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }
const digits = str => str.replace(/[零〇一二两三四五六七八九]/g, c => digitMap[c])

function priceAmount(whole, unit, fraction, subunit) {
  let value = digits(whole).replace('点', '.')
  if (/^[角毛]/.test(unit)) return !fraction && /^\d$/.test(value) ? `0.${value}` : null
  if (/[千百十]/.test(value)) {
    // Spoken 一百二 means 一百二十; 一百零二 keeps its explicit ones place.
    value = value.replace(/千(\d)$/, '千$1百').replace(/百(\d)$/, '百$1十')
    const parts = value.match(/^(?:([1-9])千0?)?(?:([1-9])百0?)?(?:([1-9]?)十)?(\d)?(\.\d{1,2})?$/)
    if (!parts) return null
    const [, thousands = 0, hundreds = 0, tens = 0, ones = 0, decimal = ''] = parts
    value = String(thousands * 1000 + hundreds * 100 + (tens === '' ? 1 : tens) * 10 + Number(ones)) + decimal
  }
  if (fraction) {
    if (fraction === '半' && subunit) return null
    const part = fraction === '半' ? '5' : digits(fraction)
    if (subunit && subunit !== '分' && part.length !== 1) return null
    value += `.${subunit === '分' ? part.padStart(2, '0') : part}`
  }
  if (value.includes(',') && !/^\d{1,3}(?:,\d{3})+(\.\d{1,2})?$/.test(value)) return null
  value = value.replaceAll(',', '')
  return /^\d{1,7}(?:\.\d{1,2})?$/.test(value) ? value : null
}

function parseExpense(input, date, explicit = false) {
  if (/收入|工资|到账|收款|收到|退款|退回|转账|转到|转入|转出|报销|预算|想买|没(?:有)?花|没付|大约|大概|不到|左右|十几|[吗呢]$/.test(input)) return null
  const source = input.replace(/[０-９．，＋－]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/^(?:请?帮我)?记一下[,:：\s]*/, '')
  const when = source.match(/^(?:我\s*)?(今天|今日|昨天|昨日|昨晚|前天|前晚|大前天|今早|今晚|刚才|刚刚|刚|上(?:周|星期|礼拜)[一二三四五六日天])?/)
  const text = source.slice(when[0].length)
    .replace(/^\s*的?\s*(?:我|刚刚|刚才|刚)?\s*在?\s*/, '')
    .replace(/^(?:用|通过)?(?:支付宝|微信|现金|校园卡|饭卡)(?:支付)?(?!充值)\s*(?=.)/, '')
    .replace(/[,，\s]*(?:微信|支付宝|现金|校园卡|饭卡)支付$/, '')
    .replace(/[!！。]+$/, '').trim()
  // Keep counts in the label, but never silently select one of two plausible prices.
  const prices = [...text.matchAll(pricePattern)].filter(match => {
    if (match[1] || match[3]) return true
    const suffix = text.slice(match.index + match[0].length)
    return !suffix || (/^\d/.test(match[2]) && !/^\s*(?:杯|份|碗|瓶|件|张|页|本|斤|盒|袋|个|号食堂)/.test(suffix))
  })
  if (prices.length > 1) return null
  const price = prices[0]
  let label = text, amount = ''
  if (price) {
    const [token, symbol, whole, unit, fraction, subunit] = price
    const left = text.slice(0, price.index).trim()
    const right = text.slice(price.index + token.length).trim()
    if (/[.+\-−负]$/.test(left) || /^[.\d]/.test(right)) return null
    if (!unit && durationUnit.test(right)) return null
    if (left && right && !payment.test(left) && !symbol) return null
    if (unit === '块' && right && !payment.test(left) && !/^(?:买|吃|喝|坐|打|点|付|早饭|早餐|中饭|中餐|午饭|午餐|晚饭|晚餐)/.test(right)) return null
    amount = priceAmount(whole, unit, fraction, subunit)
    if (amount === null) return null
    label = `${left} ${right}`.trim()
  }
  const paid = payment.test(label) || /^(?:花了|用了|消费了|支出了|支付了|付了|买了|点了)/.test(label)
  label = label.replace(/^[，,：:\s]+|[，,：:\s]+$/g, '')
    .replace(/^(?:早上|中午|下午|晚上)?(?:吃了|喝了|点了|用了|买了|花了|消费了|支出了|支付了|付款了|付了|记账|支出)\s*/, '')
    .replace(/^一?[份杯碗瓶](?=.)/, '')
    .replace(payment, '').replace(/^[，,：:\s]+|[，,：:\s]+$/g, '')
  if (label.length > 100 || (!label && !explicit && !paid)) return null
  const markedPrice = price && (paid || price[1] || price[3])
  const item = amount ? label.replace(/^(?:(?:和|跟).{1,8}?(?=吃|喝)|(?:早饭|午饭|晚饭)?整了份?|[\d一二两三四五六七八九十]+[杯份碗瓶盒袋])/, '') : label
  if (!explicit && !markedPrice && !expenseItem.test(item)) return null
  const category = expenseTerms.find(([, pattern]) => pattern.test(label))?.[0] || '其他'
  const offset = { 昨天: -1, 昨日: -1, 昨晚: -1, 前天: -2, 前晚: -2, 大前天: -3 }[when[1]]
  const recorded = offset ? shiftPeriod('day', date, offset) : dateFor(when[1], date)
  return { text: label || '其他', amount, category, date: recorded }
}

const duePattern = /^(今天|明天|后天|待会儿?|等会儿?|稍后|一会儿?|(?:本|这|下)?(?:周|星期|礼拜)[一二三四五六日天]前?|下周)\s*/
const timePattern = /^(?:早上|上午|中午|下午|傍晚|晚上)?\s*(?:(?:[01]?\d|2[0-3])[:：][0-5]\d|[\d零一二两三四五六七八九十]{1,3}点(?:半|一刻|三刻|[\d零一二三四五六七八九十]{1,3}分?)?)?\s*/
const weekdayIndex = { 一: 0, 二: 1, 三: 2, 四: 3, 五: 4, 六: 5, 日: 6, 天: 6 }
const taskPrefix = /^(?:(?:请帮我|麻烦你|帮我|给我|请)?(?:(?:记个|加个|添加|新增)?(?:任务|待办)|提醒我|提醒一下|记得|别忘了?|不要忘了?|我?需要|我得|我想要|我?打算|计划|安排|我?要(?!是))|帮我(?!记一下)|麻烦你|请(?!问))\s*[:：，,]?\s*/
const taskCue = /^(?:把|去|买(?!了)|购买|完成|整理|复习|阅读|提交|调试|检查|撰写|制作|联系|预约|跟进|处理|回复|发(?:送|邮件|消息|短信|通知|给)|修复|更新|交(?!通|易|流|换)|写|先?做|取|拿|缴|打印|还书|背诵|背单词|准备|开会|上课|签到|打卡|跑步|开组会|赶车|面试|答辩)/

function dateFor(token, date) {
  if (token === '明天' || token === '后天') return shiftPeriod('day', date, token === '明天' ? 1 : 2)
  if (token === '下周') return shiftPeriod('week', date, 1)
  const match = token?.match(/^(本|这|下|上)?(?:周|星期|礼拜)([一二三四五六日天])前?$/)
  if (!match) return date
  const current = (new Date(`${date}T12:00:00`).getDay() + 6) % 7
  const offset = weekdayIndex[match[2]] - current
  const week = { 上: -7, 下: 7 }[match[1]]
  return shiftPeriod('day', date, week ? offset + week : (offset + 7) % 7)
}

function parseTask(text, date) {
  const body = text.replace(taskPrefix, '')
  const expanded = body.replace(/^“(.+)”$/, '$1').replace(/^明早/, '明天早上')
    .replace(/^明晚/, '明天晚上').replace(/^今晚/, '今天晚上')
  const due = expanded.match(duePattern)?.[1]
  const rest = expanded.replace(duePattern, '')
  const time = rest.match(timePattern)[0]
  const action = rest.slice(time.length).replace(taskPrefix, '')
  const requested = body !== text || time + action !== rest
  const cue = taskCue.test(action) && !/^(?:打印|写|做|去|交|取|拿)了/.test(action)
  return { text: (time + action).trim(), date: dateFor(due, date), requested, due, cue }
}

export function classifyCapture(input, date = day()) {
  const text = input.trim().replace(/[?？。]$/, '')
  if (!text) return null
  const note = text.replace(/^(?:项目随笔|随笔|随记|笔记|记下|记录灵感)\s*[:：]?\s*/, '').trim()
  if (!note || note.length > noteLimit) return null
  if (note === text) {
    const task = parseTask(text, date)
    const bill = task.requested || (task.due && task.cue) ? null : parseExpense(text, date)
    if (bill) {
      const price = bill.amount ? `${bill.amount} 元` : '待填写金额'
      return { kind: 'expenses', ...bill, confidence: 'high',
        message: `识别为账单：${bill.text} · ${price} · ${bill.category}` }
    }
    if ((task.requested || task.cue) && task.text && task.text.length <= 100) {
      return { kind: 'tasks', text: task.text, date: task.date, done: false, important: false, confidence: 'high',
        message: `识别为任务：${task.text} · ${task.date}` }
    }
  }
  return { kind: 'notes', text: note, date, confidence: 'medium', message: `识别为项目随笔：${note}` }
}

// Parsing is read-only. Only a separate explicit confirmation can apply a proposed action.
export function interpret(input, data, date = day()) {
  const text = input.trim().replace(/[?？。]$/, '')
  const answer = message => ({ message })
  let m = text.match(/^(?:开始)?专注\s*(\d{1,3})\s*(?:分(?:钟)?|min)?$/i)
  if (m) {
    const minutes = Number(m[1])
    if (!duration(minutes)) return answer('专注时长为 1 到 120 分钟。')
    if (data.timer.until || data.timer.remaining !== data.timer.minutes * 60000) {
      return answer('已有专注计时，结束或重置后可新建。')
    }
    return { message: `开始 ${minutes} 分钟专注？`, type: 'focus', minutes }
  }
  m = text.match(/^(?:添加任务|新增任务|任务|提醒我|待办|添加待办)\s*[:：]?\s*(.+)$/)
  if (m) {
    const { text: title, date: due } = parseTask(text, date)
    if (!title || title.length > 100) return answer('任务名称需要 1 到 100 个字。')
    return { message: `添加任务：${title}`, type: 'tasks',
      entry: { id: id(), text: title, date: due, done: false, important: false } }
  }
  m = text.match(/^(?:完成任务|勾选|完成)\s*[:：]?\s*(.+)$/)
  if (m) {
    const list = pending(data, date).filter(t => t.text.includes(m[1]))
    if (list.length !== 1) return answer(list.length ? '有多项匹配，请输入更完整的任务名称。' : '没有找到这项待办。')
    return { message: `标记为完成：${list[0].text}`, type: 'check', id: list[0].id }
  }
  m = text.match(/^(?:随记|笔记|记下|记录灵感)\s*[:：]?\s*(.+)$/s)
  if (m) return { message: `写入随记：${m[1]}`, type: 'notes', entry: { id: id(), text: m[1], date } }
  m = text.match(/^(?:(?:请?帮我)?(?:记账|记个账|记一笔)|支出|花了)\s*[:：，,]?\s*(.+)$/)
  if (m && !/多少|几笔|明细/.test(text)) {
    const bill = parseExpense(m[1], date, true)
    if (bill?.amount) {
      let amount
      try { amount = cents(bill.amount) } catch (error) { return answer(error.message) }
      return { message: `记录支出：${bill.text} · ${money(amount)} · ${bill.category}`, type: 'expenses',
        entry: { id: id(), text: bill.text, date: bill.date, cents: amount, category: bill.category } }
    }
    if (!text.startsWith('花了')) return answer('未识别金额，例如：记账 午餐 18.50。')
  }
  const query = text.replace(/^(?:请?帮我)?(?:查看|查一下|查查|看看|查询)\s*/, '').replace(/^昨日/, '昨天')
  const [, scope = '', topic] = query.match(/^(?:我?(今天|今日|每日|昨天|前天|本周|这周|每周|上周|本月|这个月|每月|上个月|上月)的?\s*)?(.*)$/s)
  const unit = scope.endsWith('周') ? 'week' : scope.endsWith('月') ? 'month' : 'day'
  const offset = scope === '前天' ? -2 : /^(?:昨天|上)/.test(scope) ? -1 : 0
  const period = offset ? scope.replace('上个月', '上月') : { day: '今日', week: '本周', month: '本月' }[unit]
  const range = periodRange(unit, offset ? shiftPeriod(unit, date, offset) : date)
  const spending = topic.match(/^(?:我的?)?(.*?)(?:一共|总共|共)?(?:花费?|支出|消费支出|消费|开销|账单|花销)了?(?:多少(?:钱|元)?|几笔|明细|统计|总额|汇总)?$/)
  if (spending && (!spending[1] || categories.includes(spending[1]) || expenseItem.test(spending[1]))) {
    const filter = spending[1]
    const bills = periodRows(data.expenses, range).filter(row =>
      categories.includes(filter) ? row.category === filter : row.text.includes(filter))
    return answer(`${period}${filter}共 ${bills.length} 笔支出，合计 ${money(sum(bills))}。`)
  }
  if (/^(?:接下来|下一步|建议|先做什么)/.test(topic)) {
    const list = pending(data, date)
    const task = list.find(t => t.important) || list[0]
    return answer(task ? `建议先做「${task.text}」，${task.important ? '它已标为重要。' : '它还没有完成。'}` : '今天的待办已清空。')
  }
  if (/^(?:我的)?(?:任务|待办)$|要做什么|没做|还有什么|(?:任务|待办).*(?:哪些|多少|什么)|(?:哪些|多少|什么).*(?:任务|待办)/.test(topic)) {
    const scoped = Boolean(scope)
    const list = scoped ? periodRows(data.tasks, range).filter(t => !t.done) : pending(data, date)
    const when = scoped ? period : '截至今天'
    return answer(list.length ? `${when}还有 ${list.length} 项：${list.map(t => t.text).join('、')}。` : `${when}的待办已清空。`)
  }
  if (/^(?:任务|待办|专注|随记|支出|消费|账单)?(?:总结|简报|概览)?$/.test(topic)) {
    const { tasks, done, minutes, total, notes } = periodSummary(data, range)
    return answer(`${period}任务完成 ${done}/${tasks.length}，专注 ${minutes} 分钟，支出 ${money(total)}，随记 ${notes.length} 篇。`)
  }
  const capture = classifyCapture(text, date)
  if (capture) return { type: 'capture', entry: capture, message: capture.message }
  return answer('没有识别这条指令。试试“今日简报”“添加任务 复习电路”“专注 25 分钟”“记账 午餐 18”或“随记 新想法”。')
}
