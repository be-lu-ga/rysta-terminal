import { day } from './data.js'

const ridgeHeat = ['#2c5f8d', '#f2c14e', '#e4572e', '#8b1e1e']

function mixHex(a, b, t) {
  const left = Number.parseInt(a.slice(1), 16)
  const right = Number.parseInt(b.slice(1), 16)
  const r = Math.round(((left >> 16) & 255) * (1 - t) + ((right >> 16) & 255) * t)
  const g = Math.round(((left >> 8) & 255) * (1 - t) + ((right >> 8) & 255) * t)
  const bValue = Math.round((left & 255) * (1 - t) + (right & 255) * t)
  return `#${[r, g, bValue].map(value => value.toString(16).padStart(2, '0')).join('')}`
}

export function ridgeHeatColor(value) {
  const t = Math.max(0, Math.min(1, Number(value) || 0))
  const scaled = t * (ridgeHeat.length - 1)
  const index = Math.min(ridgeHeat.length - 2, Math.floor(scaled))
  return mixHex(ridgeHeat[index], ridgeHeat[index + 1], scaled - index)
}

export function ridgeScale(peak) {
  const power = 10 ** Math.floor(Math.log10(Math.max(1, peak / 4)))
  const step = [1, 2, 2.5, 5, 10].map(n => n * power).find(n => Number.isInteger(n) && n * 5 >= peak)
  const levels = Math.max(1, Math.ceil(peak / step))
  return { ceiling: levels * step, ticks: Array.from({ length: levels + 1 }, (_, i) => i * step) }
}

// Each month is centred above its button. Ease between samples without overshoot.
export function ridgeProfile(values, ceiling = Math.max(1, ...values)) {
  const step = 16
  return Array.from({ length: 12 * step + 1 }, (_, j) => {
    const x = j / step - .5
    const i = Math.floor(x)
    const t = i < 0 ? 2 * x + 1 : i === 11 ? 2 * (x - 11) : x - i
    const f = t * (.35 + .65 * t * (3 - 2 * t))
    return ((values[i] || 0) * (1 - f) + (values[i + 1] || 0) * f) / ceiling
  })
}

export function calendarDays(year) {
  const d = new Date(`${String(year).padStart(4, '0')}-01-01T12:00:00`)
  const offset = (d.getDay() + 6) % 7
  const days = []
  while (d.getFullYear() === year) {
    const index = offset + days.length
    days.push({ date: day(d), column: 1 + Math.floor(index / 7), row: 1 + index % 7 })
    d.setDate(d.getDate() + 1)
  }
  return days
}

const inlays = ['minutes', 'done', 'notes', 'cents', 'checkins']

export function dayPlate(entry, key, peak) {
  const kinds = inlays.filter(k => entry?.[k])
  // A small first step separates recorded values from an empty slot, even beside an outlier.
  const rise = entry?.[key] ? .12 + .88 * Math.sqrt(entry[key] / peak) : 0
  return { kinds, rise }
}

const counters = () => ({ count: 0, tasks: 0, done: 0, minutes: 0, notes: 0, cents: 0, active: 0, checkins: 0 })

// Candidates arrive in calendar order. Keep the earliest example when records tie.
function recordHigh(best, candidate, key) {
  if (!candidate[key]) return best
  if (!best || candidate[key] > best[key]) return { ...candidate, ties: 1 }
  if (candidate[key] === best[key]) best.ties++
  return best
}

function summarize(days, year, localThrough = '') {
  const months = Array.from({ length: 12 }, () => ({ ...counters(), daily: [] }))
  const total = counters()
  const peaks = { count: 0, done: 0, minutes: 0, notes: 0, cents: 0, checkins: 0 }
  const empty = counters()
  let run = 0, start, longest = null, focus = null
  for (const { date } of calendarDays(year)) {
    const entry = days.get(date)
    const month = months[Number(date.slice(5, 7)) - 1]
    // Only local dates through today are known to be empty without an explicit entry.
    month.daily.push(entry ?? (date <= localThrough ? empty : null))
    run = entry?.count ? run + 1 : 0
    if (!entry) continue
    if (run === 1) start = date
    longest = recordHigh(longest, { start, end: date, days: run }, 'days')
    focus = recordHigh(focus, { date, minutes: entry.minutes }, 'minutes')
    for (const key of Object.keys(peaks)) peaks[key] = Math.max(peaks[key], entry[key])
    entry.active = Number(entry.count > 0)
    for (const key of Object.keys(total)) {
      month[key] += entry[key]
      total[key] += entry[key]
    }
  }
  const report = { days, months, total, streak: longest?.days ?? 0, peak: peaks.count, peaks }
  if (!localThrough) return report
  let busiest = null, spending = null
  for (const [index, { count }] of months.entries()) {
    busiest = recordHigh(busiest, { index, count }, 'count')
  }
  // Compare closed months in this year only, not a partial month against a full one.
  const index = year < Number(localThrough.slice(0, 4)) ? 11 : Number(localThrough.slice(5, 7)) - 2
  if (index > 0 && (months[index].cents || months[index - 1].cents)) {
    spending = { index, delta: months[index].cents - months[index - 1].cents }
  }
  return { ...report, insights: { busiest, focus, longest, spending } }
}

export function contributionReport(values, year) {
  const days = new Map()
  for (const [date, count] of values) days.set(date, { ...counters(), count })
  return summarize(days, year)
}

export function annualReport(data, year, today, demo = false, checkIns = []) {
  const days = new Map(), previous = counters()
  const before = `${String(year - 1).padStart(4, '0')}-12`
  let allCheckins = 0
  for (const date of checkIns) {
    if (date > today) continue
    allCheckins++
    if (date.startsWith(before)) previous.checkins++
    if (Number(date.slice(0, 4)) === year) days.set(date, { ...counters(), checkins: 1, records: [] })
  }
  const names = new Map(data.tasks.map(t => [t.id, t.text]))
  const leaders = Array.from({ length: 12 }, () => new Map())
  for (const kind of ['tasks', 'sessions', 'expenses', 'notes']) {
    for (const row of data[kind]) {
      const { date } = row
      if (date > today || (!demo && row.sample)) continue
      const prior = date.startsWith(before)
      if (!prior && Number(date.slice(0, 4)) !== year) continue
      if (!prior && !days.has(date)) days.set(date, { ...counters(), records: [] })
      const bucket = prior ? previous : days.get(date)
      const name = kind === 'sessions' ? names.get(row.taskId) || '独立专注' : row.text
      if (!prior) bucket.records.push({ kind, row, name })
      if (kind === 'tasks') {
        bucket.tasks++
        if (!row.done) continue
        bucket.done++
      }
      if (kind === 'notes') bucket.notes++
      if (kind === 'expenses') bucket.cents += row.cents
      if (kind === 'sessions') {
        bucket.minutes += row.minutes
        if (!prior) {
          const month = leaders[Number(date.slice(5, 7)) - 1]
          const key = names.has(row.taskId) ? row.taskId : ''
          if (!month.has(key)) month.set(key, { name, minutes: 0 })
          month.get(key).minutes += row.minutes
        }
      }
      // An open item belongs in the timeline but isn't a completed activity.
      bucket.count++
    }
  }
  const report = summarize(days, year, today)
  report.months.forEach((month, i) => {
    month.leaders = [...leaders[i].values()].sort((a, b) => b.minutes - a.minutes)
  })
  return { ...report, previous, allCheckins }
}

const showcaseCounts = [12, 28, 18, 42, 24, 36, 87, 31, 16, 54, 72, 45]

export function growthShowcaseReport(year, today, checkIns) {
  const tasks = [], sessions = [], expenses = [], notes = []
  const monthDate = (month, index) =>
    `${year}-${String(month + 1).padStart(2, '0')}-${String(3 + index % 24).padStart(2, '0')}`
  for (const [month, count] of showcaseCounts.entries()) {
    const taskCount = Math.max(1, Math.round(count * .45))
    const sessionCount = Math.max(1, Math.round(count * .22))
    const expenseCount = Math.max(1, Math.round(count * .15))
    const noteCount = Math.max(1, count - taskCount - sessionCount - expenseCount)
    for (let i = 0; i < taskCount; i++) {
      const task = {
        id: `growth-showcase-task-${month}-${i}`,
        date: monthDate(month, i),
        text: `实验阶段 ${month + 1}-${i + 1}`,
        done: true
      }
      tasks.push(task)
    }
    for (let i = 0; i < sessionCount; i++) {
      sessions.push({
        date: monthDate(month, i + 7),
        minutes: 18 + (i * 11 + month * 7) % 48,
        taskId: `growth-showcase-task-${month}-${i % taskCount}`
      })
    }
    for (let i = 0; i < expenseCount; i++) {
      expenses.push({
        date: monthDate(month, i + 13),
        text: `实验耗材 ${month + 1}-${i + 1}`,
        cents: 320 + ((month * 137 + i * 285) % 2600)
      })
    }
    for (let i = 0; i < noteCount; i++) {
      notes.push({
        date: monthDate(month, i + 17),
        text: `阶段 ${month + 1} 观察记录：把测量、复盘和下一步实验放在同一条时间线上。`
      })
    }
  }
  const report = annualReport({ tasks, sessions, expenses, notes }, year, today, true, checkIns)
  return { ...report, previous: null }
}
