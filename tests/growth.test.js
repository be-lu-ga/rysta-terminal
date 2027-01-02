import test from 'node:test'
import assert from 'node:assert/strict'
import { cardRows, checkInDates, fresh, periodRange, validate } from '../src/data.js'
import { demoData } from '../src/demo.js'
import { annualReport, calendarDays, contributionReport, dayPlate, growthShowcaseReport, ridgeHeatColor, ridgeProfile, ridgeScale } from '../src/growth.js'

test('阵列按所选日指标归一化；签到独立，待办、空日和未来不产生读数', () => {
  const data = fresh('2028-03-01')
  data.tasks = [{ date: '2028-02-25', done: false }, { date: '2028-02-26', done: true }]
  data.sessions = [{ date: '2028-02-27', minutes: 25 }, { date: '2028-02-29', minutes: 15 },
    { date: '2028-02-29', minutes: 20 }, { date: '2028-03-02', minutes: 90 }]
  data.notes = [{ date: '2028-02-29', text: '测量' }]
  data.expenses = [{ date: '2028-02-29', cents: 999999999 }, { date: '2028-02-27', cents: 1 }]
  const report = annualReport(data, 2028, '2028-03-01', false, ['2028-02-28', '2028-02-29'])
  const plate = (day, key) => dayPlate(report.days.get(`2028-${day}`), key, report.peaks[key])
  for (const [key, peak] of Object.entries({ count: 4, done: 1, minutes: 35, notes: 1, cents: 999999999, checkins: 1 })) {
    assert.equal(report.peaks[key], peak)
    assert.equal(plate(key === 'done' ? '02-26' : '02-29', key).rise, 1)
    for (const day of ['02-24', '02-25', '03-02']) assert.equal(plate(day, key).rise, 0)
  }
  assert.deepEqual(plate('02-28', 'count'), { kinds: ['checkins'], rise: 0 })
  assert.deepEqual(plate('02-29', 'minutes').kinds, ['minutes', 'notes', 'cents', 'checkins'])
  assert.equal(plate('02-26', 'minutes').rise, 0)
  assert.ok(plate('02-26', 'count').rise > 0 && plate('02-26', 'count').rise < plate('02-27', 'count').rise)
  assert.ok(plate('02-27', 'minutes').rise > 0 && plate('02-27', 'minutes').rise < 1)
  assert.ok(plate('02-27', 'cents').rise > 0 && plate('02-27', 'cents').rise < 1)
  assert.equal(dayPlate(undefined, 'count', 0).rise, 0)
})

test('ridge ticks are uniform and heights use the axis ceiling even for empty and sparse years', () => {
  for (const peak of [0, 1, 3, 7, 12, 87, 180, 21476, 999999999]) {
    const { ticks, ceiling } = ridgeScale(peak)
    assert.ok(ceiling >= peak && ceiling > 0 && ticks.length <= 6)
    assert.equal(ticks.at(-1), ceiling)
    assert.ok(ticks.every((n, i) => Number.isInteger(n) && n === i * ticks[1]))
    const profile = ridgeProfile(Array(12).fill(peak), ceiling)
    assert.equal(profile[8], peak / ceiling)
  }
})

test('ridge follows month centres without inventing peaks, even for sparse and empty years', () => {
  for (const values of [Array(12).fill(0), [9, 0, 0, 4, 3, 6, 6, 0, 0, 0, 0, 12], [...Array(11).fill(0), 1]]) {
    const profile = ridgeProfile(values)
    const step = (profile.length - 1) / 12
    const peak = Math.max(1, ...values)
    assert.equal(profile[0], 0)
    assert.equal(profile.at(-1), 0)
    for (const [i, n] of values.entries()) {
      const center = (i + .5) * step
      assert.ok(Math.abs(profile[center] - n / peak) < 1e-6)
      const end = Math.min(center + step, profile.length - 1)
      for (let j = center; j < end; j++) {
        assert.ok(profile[j] >= 0 && profile[j] <= 1)
        assert.ok(profile[center] < profile[end] ? profile[j] <= profile[j + 1] : profile[j] >= profile[j + 1])
      }
    }
  }
})

test('ridge heat colors map cold, middle, and peak values to the fixed palette', () => {
  assert.equal(ridgeHeatColor(0), '#2c5f8d')
  assert.equal(ridgeHeatColor(1), '#8b1e1e')
  assert.notEqual(ridgeHeatColor(.25), ridgeHeatColor(.75))
  assert.equal(ridgeHeatColor(-1), '#2c5f8d')
  assert.equal(ridgeHeatColor(2), '#8b1e1e')
})

test('growth showcase supplies a varied full-year report without touching real records', () => {
  const report = growthShowcaseReport(2026, '2026-12-28')
  assert.deepEqual(report.months.map(month => month.count), [12, 28, 18, 42, 24, 36, 87, 31, 16, 54, 72, 45])
  assert.ok(report.total.tasks > 0 && report.total.minutes > 0 && report.total.cents > 0 && report.total.notes > 0)
  assert.equal(report.months[6].count, Math.max(...report.months.map(month => month.count)))
  for (const { records } of report.days.values()) {
    for (const { kind, name, row } of records) assert.ok(name?.trim(), `${row.date} ${kind} missing timeline title`)
  }
})

test('monthly limit is optional, in integer cents, and never silently accepts invalid backups', () => {
  const data = fresh()
  assert.equal(validate(data).settings.budget, undefined)
  data.settings.budget = 20000
  assert.equal(validate(data).settings.budget, 20000)
  for (const input of [null, '20', 0, -1, 0.5, 1000000000]) {
    data.settings.budget = input
    assert.throws(() => validate(data))
  }
})

test('overdue labels use today, not the selected period, in both lists and archive cards', () => {
  const today = '2026-12-28'
  const data = fresh(today)
  data.tasks[0].date = '2026-12-27'
  data.tasks[2].date = '2026-12-29'
  data.tasks[3].date = '2026-12-27'
  for (const view of ['tasks', 'notes']) {
    const rows = cardRows(data, view, { source: 'tasks', search: '' }, periodRange('month', '2026-12-01'), today)
    assert.deepEqual(rows.map(r => r.overdue), [true, false, false, false])
    assert.match(rows[0].detail, /逾期/)
    assert.equal(rows[0].accent, 0xb36b45)
    assert.equal(rows[3].detail, '已完成')
  }
  assert.ok(!('overdue' in data.tasks[0]))
})

test('growth excludes samples and future entries, compares across New Year without modifying records', () => {
  const today = '2028-03-01'
  const data = fresh(today)
  data.tasks.push({ id: 'a', date: '2028-01-20', text: '布线', done: false },
    { id: 'b', date: '2028-02-29', text: '读书', done: true },
    { id: 'c', date: '2028-03-02', text: '明天', done: false })
  data.notes.push({ date: today, text: '调试' })
  data.sessions = [{ date: '2028-02-29', minutes: 23, taskId: 'b' },
    { date: '2028-02-29', minutes: 12 }, { date: today, minutes: 15, taskId: 'deleted' }]
  data.expenses = [{ date: '2027-12-31', cents: 800 }, { date: '2028-01-01', cents: 10 },
    { date: '2028-01-01', cents: 20 }]
  const copy = structuredClone(data)
  const report = annualReport(data, 2028, today)
  assert.equal(report.months.length, 12)
  assert.equal(report.previous.cents, 800)
  assert.equal(report.months[0].cents, 30)
  assert.equal(report.months[1].minutes, 35)
  assert.equal(report.months[1].leaders[0].name, '读书')
  assert.equal(report.months[2].leaders[0].name, '独立专注')
  assert.equal(report.days.get('2028-02-29').count, 3)
  assert.equal(report.days.get('2028-01-20').count, 0)
  const { count, done, tasks, notes, minutes, active } = report.total
  assert.deepEqual({ count, done, tasks, notes, minutes, active },
    { count: 7, done: 1, tasks: 2, notes: 1, minutes: 50, active: 3 })
  assert.deepEqual(data, copy)
})

test('旧签到只还原已知的连续日期，忽略损坏记录', () => {
  assert.deepEqual([...checkInDates({ date: '2027-01-02', days: 3 })].sort(), ['2026-12-31', '2027-01-01', '2027-01-02'])
  for (const bad of [null, {}, { date: '2026-02-29', days: 2 }, { date: '2026-12-31', days: '3' },
    { date: '2026-12-31', days: -1 }, { date: '2026-12-31', days: Number.MAX_SAFE_INTEGER }]) {
    assert.equal(checkInDates(bad).size, 0)
  }
})

test('签到按日期去重，跨年累计、跨月比较，独立于活动和活跃天数', () => {
  const dates = checkInDates(['2027-12-31', '2028-01-02', '2028-01-02', '2028-02-29', '2028-03-02',
    '2028-02-30', '2027-02-29', null, 1])
  const today = '2028-03-01'
  const data = fresh(today)
  data.notes.push({ date: '2028-02-29', text: '记录' })
  const report = annualReport(data, 2028, today, false, dates)
  assert.equal(report.allCheckins, 3)
  assert.equal(report.total.checkins, 2)
  assert.equal(report.previous.checkins, 1)
  assert.deepEqual(report.months.slice(0, 3).map(m => m.checkins), [1, 1, 0])
  assert.equal(report.months[1].daily.at(-1).checkins, 1)
  assert.equal(report.months[2].daily[1], null)
  assert.deepEqual([report.total.count, report.total.active, report.streak], [1, 1, 1])
  assert.equal(report.days.get('2028-02-29').records.length, 1)
})

test('empty archive stays empty; demo includes examples and exact integer cents', () => {
  const today = '2026-12-31'
  const empty = annualReport(fresh(today), 2026, today)
  assert.equal(empty.total.count, 0)
  assert.equal(empty.total.tasks, 0)
  const { total, months } = annualReport(demoData(today, false), 2026, today, true)
  assert.deepEqual([total.tasks, total.done, total.minutes, total.cents, total.notes], [9, 4, 180, 23680, 8])
  assert.equal(months[11].count, 28)
  assert.equal(months[11].leaders.reduce((n, item) => n + item.minutes, 0), 180)
})

test('annual insights use completed activities, daily focus sums and chronological ties across leap day', () => {
  const today = '2028-03-04'
  const data = fresh(today)
  data.sessions = [
    { date: '2028-03-01', minutes: 50 }, { date: '2028-02-29', minutes: 20 },
    { date: '2028-02-29', minutes: 30 }, { date: '2028-03-05', minutes: 120 }
  ]
  data.notes.push({ date: '2028-03-04', text: '总结' }, { date: '2028-03-03', text: '准备' },
    { date: '2028-02-28', text: '记录' })
  data.tasks.push({ date: '2028-03-02', text: '待办', done: false })
  const copy = structuredClone(data)
  const { insights } = annualReport(data, 2028, today)
  assert.deepEqual(insights.busiest, { index: 1, count: 3, ties: 2 })
  assert.deepEqual(insights.focus, { date: '2028-02-29', minutes: 50, ties: 2 })
  assert.deepEqual(insights.longest, { start: '2028-02-28', end: '2028-03-01', days: 3, ties: 1 })
  assert.equal(insights.spending, null)
  assert.deepEqual(data, copy)
})

test('annual insights do not invent winners or compare an unfinished month, even on its last day', () => {
  const data = fresh('2026-12-31')
  const insights = today => annualReport(data, 2026, today).insights
  assert.deepEqual(insights('2026-12-31'), { busiest: null, focus: null, longest: null, spending: null })
  data.expenses = [{ date: '2025-12-31', cents: 100 }, { date: '2026-01-05', cents: 101 },
    { date: '2026-11-30', cents: 999999999 }, { date: '2026-12-02', cents: 999999998 }]
  assert.equal(insights('2026-02-28').spending, null)
  assert.deepEqual(insights('2026-03-01').spending, { index: 1, delta: -101 })
  assert.equal(insights('2026-04-01').spending, null)
  assert.deepEqual(insights('2026-12-31').spending, { index: 10, delta: 999999999 })
  assert.deepEqual(insights('2027-01-01').spending, { index: 11, delta: -1 })
  assert.deepEqual(insights('2027-01-01').longest, { start: '2026-01-05', end: '2026-01-05', days: 1, ties: 3 })
  data.expenses.push({ date: '2026-12-03', cents: 1 })
  assert.deepEqual(insights('2027-01-01').spending, { index: 11, delta: 0 })
  assert.equal(contributionReport([['2026-01-05', 1]], 2026).insights, undefined)
})

test('monthly trends preserve leap days, known zeros, future dates and gaps in contribution coverage', () => {
  const today = '2028-03-02'
  const data = fresh(today)
  data.expenses = [{ date: '2028-02-29', cents: 999999999 }, { date: '2028-02-29', cents: 12 }]
  const { months } = annualReport(data, 2028, today)
  assert.equal(months[1].daily.length, 29)
  assert.equal(months[1].daily.at(-1).cents, 1000000011)
  assert.equal(months[2].daily[1].count, 0)
  assert.equal(months[2].daily[2], null)
  assert.ok(months[3].daily.every(day => day === null))
  const github = contributionReport([['2028-02-01', 0], ['2028-02-03', 4]], 2028)
  assert.deepEqual(github.months[1].daily.slice(0, 4).map(d => d?.count), [0, undefined, 4, undefined])
  assert.ok(github.months[0].daily.every(day => day === null))
})

test('calendar geometry starts on Monday and preserves leap days and the last partial week', () => {
  const days = calendarDays(2012)
  assert.equal(days.length, 366)
  assert.deepEqual(days[0], { date: '2012-01-01', column: 1, row: 7 })
  assert.equal(days[59].date, '2012-02-29')
  assert.deepEqual(days.at(-1), { date: '2012-12-31', column: 54, row: 1 })
  assert.equal(calendarDays(2026).length, 365)
})

test('GitHub contributions use their own dates, totals, peak and streak across month boundaries', () => {
  const result = contributionReport(new Map([
    ['2026-01-01', 1], ['2026-01-31', 4], ['2026-02-01', 5], ['2026-02-02', 3], ['2026-02-03', 0]
  ]), 2026)
  assert.deepEqual([result.total.count, result.total.active, result.streak, result.peak], [13, 4, 3, 5])
  assert.equal(result.months[1].count, 8)
  assert.equal(result.days.has('2026-02-04'), false)
  assert.equal(result.days.get('2026-02-03').count, 0)
})
