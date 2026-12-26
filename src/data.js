export const key = 'pirten.local.v1'
export const categories = ['餐饮', '交通', '学习', '购物', '娱乐', '其他']
export const pad = n => String(n).padStart(2, '0')
export const day = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
export const id = () => crypto.randomUUID()
export const money = cents => `¥${(cents / 100).toFixed(2)}`
export const sum = records => records.reduce((n, r) => n + r.cents, 0)
export const todayTasks = (data, date) => data.tasks.filter(t => t.date === date)
export const pending = (data, date) => data.tasks.filter(t => !t.done && t.date <= date)
export const focusMinutes = (data, date) =>
  data.sessions.filter(s => s.date === date).reduce((n, s) => n + s.minutes, 0)

export function newTimer(minutes) {
  return { minutes, remaining: minutes * 60000, until: 0 }
}

export function timeLeft(timer, now) {
  return timer.until ? Math.max(0, timer.until - now) : timer.remaining
}

export function finishTimer(data, now) {
  if (!data.timer.until || now < data.timer.until) return false
  const { until, minutes } = data.timer
  data.sessions.unshift({ date: day(new Date(until)), until, minutes })
  data.timer = newTimer(minutes)
  return true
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
    expenses: [], sessions: [], timer: newTimer(25),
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
const flag = v => typeof v === 'boolean'
const timestamp = n => Number.isSafeInteger(n) && n >= 0 && n <= 253402300799999

export function validate(data) {
  const invalid = () => { throw Error('无效的 PIRTEN 数据，原存档未更改。') }
  if (data?.format !== 'PIRTEN/1') invalid()
  const { settings: s, timer: t, sessions } = data
  if (!s || ![0, 1, 2].includes(s.scene) || ![s.reduce, s.dark, s.sound].every(flag)) invalid()
  if (!t || !duration(t.minutes) || !timestamp(t.until) ||
      !Number.isInteger(t.remaining) || t.remaining <= 0 || t.remaining > t.minutes * 60000) invalid()
  if (!Array.isArray(sessions) || sessions.some(r => !validDate(r?.date) ||
      !duration(r.minutes) || !timestamp(r.until))) invalid()
  const ids = new Set()
  for (const [list, max] of [['tasks', 100], ['notes', 4000], ['expenses', 100]]) {
    if (!Array.isArray(data[list])) invalid()
    for (const r of data[list]) {
      if (!validDate(r?.date) || typeof r.text !== 'string' || !r.text.trim() || r.text.length > max ||
          typeof r.id !== 'string' || !/^[a-z0-9-]{1,64}$/i.test(r.id) || ids.has(r.id) ||
          (r.sample !== undefined && !flag(r.sample))) invalid()
      if (list === 'tasks' && (!flag(r.done) || !flag(r.important))) invalid()
      if (list === 'expenses' && (!categories.includes(r.category) ||
          !Number.isSafeInteger(r.cents) || r.cents < 1 || r.cents > 999999999)) invalid()
      ids.add(r.id)
    }
  }
  return data
}

function categoryFor(text) {
  if (/早饭|午餐|晚餐|饭|咖啡|茶|面包|餐/.test(text)) return '餐饮'
  if (/地铁|打车|车票|公交/.test(text)) return '交通'
  if (/书|课|教材|文具/.test(text)) return '学习'
  if (/游戏|电影|音乐/.test(text)) return '娱乐'
  if (/购物|买/.test(text)) return '购物'
  return '其他'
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
    const tomorrow = new Date(date + 'T12:00:00')
    tomorrow.setDate(tomorrow.getDate() + 1)
    const next = m[1].startsWith('明天')
    const title = m[1].replace(/^(今天|明天)\s*/, '').trim()
    if (!title || title.length > 100) return answer('任务名称需要 1 到 100 个字。')
    return { message: `添加${next ? '明天' : '今天'}的任务：${title}`, type: 'tasks',
      entry: { id: id(), text: title, date: next ? day(tomorrow) : date, done: false, important: false } }
  }
  m = text.match(/^(?:完成任务|勾选|完成)\s*[:：]?\s*(.+)$/)
  if (m) {
    const list = pending(data, date).filter(t => t.text.includes(m[1]))
    if (list.length !== 1) return answer(list.length ? '有多项匹配，请输入更完整的任务名称。' : '没有找到这项待办。')
    return { message: `标记为完成：${list[0].text}`, type: 'check', id: list[0].id }
  }
  m = text.match(/^(?:随记|笔记|记下|记录灵感)\s*[:：]?\s*(.+)$/s)
  if (m) return { message: `写入随记：${m[1]}`, type: 'notes', entry: { id: id(), text: m[1], date } }
  m = text.match(/^(?:记账|支出|花了)\s*[:：]?\s*(.+)$/)
  if (m) {
    const last = m[1].match(/^(.*?)[¥￥\s]*(\d+(?:\.\d+)?)\s*元?$/)
    const first = m[1].match(/^[¥￥]?(\d+(?:\.\d+)?)\s*元?\s*(.*)$/)
    if (!last && !first) return answer('未识别金额，例如：记账 午餐 18.50。')
    const label = (last ? last[1] : first[2]).trim() || '其他'
    if (label.length > 100 || /[.\d+-]$/.test(label)) return answer('请核对项目名称和金额。')
    let amount
    try { amount = cents(last ? last[2] : first[1]) } catch (error) { return answer(error.message) }
    const category = categoryFor(label)
    return { message: `记录支出：${label} · ${money(amount)} · ${category}`, type: 'expenses',
      entry: { id: id(), text: label, date, cents: amount, category } }
  }
  if (/花|支出|账单|消费/.test(text)) {
    const month = /月/.test(text)
    const list = data.expenses.filter(r => r.date.startsWith(month ? date.slice(0, 7) : date))
    return answer(`${month ? '本月' : '今日'}共 ${list.length} 笔支出，合计 ${money(sum(list))}。`)
  }
  const list = pending(data, date)
  const minutes = focusMinutes(data, date)
  if (/接下来|下一步|建议|先做/.test(text)) {
    const task = list.find(t => t.important) || list[0]
    return answer(task ? `建议先做「${task.text}」，${task.important ? '它已标为重要。' : '它还没有完成。'}` : '今天的待办已清空。')
  }
  if (/任务|待办|要做|没做|还有什么/.test(text)) {
    return answer(list.length ? `截至今天还有 ${list.length} 项：${list.map(t => t.text).join('、')}。` : '今天的待办已清空。')
  }
  if (/总结|简报|概览|今日|今天|专注/.test(text)) {
    const tasks = todayTasks(data, date)
    const spent = sum(data.expenses.filter(e => e.date === date))
    return answer(`今日任务完成 ${tasks.filter(t => t.done).length}/${tasks.length}，专注 ${minutes} 分钟，支出 ${money(spent)}。`)
  }
  return answer('没有识别这条指令。试试“今日简报”“添加任务 复习电路”“专注 25 分钟”“记账 午餐 18”或“随记 新想法”。')
}
