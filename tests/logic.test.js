import test from 'node:test'
import assert from 'node:assert/strict'
import { cents, day, finishTimer, fresh, interpret, pending, sum, timeLeft, todayTasks, validate } from '../src/data.js'

const date = '2026-12-31'
test('local date boundary and unfinished tasks', () => {
  const data = fresh(date)
  const action = interpret('添加任务 明天复习', data, date)
  assert.equal(action.entry.date, '2027-01-01')
  data.tasks.push(action.entry)
  assert.equal(todayTasks(data, date).length, 4)
  assert.equal(pending(data, date).length, 3)
  assert.equal(pending(data, '2027-01-01').length, 4)
})
test('money remains integer cents; malformed and negative amounts are rejected', () => {
  assert.equal(sum([{ cents: cents('0.10') }, { cents: cents('0.2') }]), 30)
  for (const input of ['0', '-1', '1.234', '1e5', '10000000', 'a']) assert.throws(() => cents(input))
  const d = fresh()
  assert.equal(interpret('记账 午餐 18.5 元', d).entry.cents, 1850)
  assert.equal(interpret('记账 16 地铁', d).entry.category, '交通')
  assert.equal(interpret('记账 午餐 -10', d).type, undefined)
  assert.equal(interpret('记账 书 1.234', d).type, undefined)
})
test('assistant does not write or guess an ambiguous target', () => {
  const data = fresh(date), snapshot = structuredClone(data)
  assert.equal(interpret('完成任务 阅读', data, date).id, data.tasks[2].id)
  assert.equal(interpret('专注 121 分钟', data).type, undefined)
  assert.equal(interpret('随记 明天见', data).type, 'notes')
  assert.deepEqual(data, snapshot)
  data.tasks.push({ ...data.tasks[2], id: 'second' })
  assert.equal(interpret('完成 阅读', data, date).type, undefined)
})
test('timer records once, on the local completion day even after reload', () => {
  const d = fresh(date)
  const end = +new Date(2026, 11, 31, 23, 59)
  d.timer.until = end
  assert.equal(timeLeft(d.timer, end - 1000), 1000)
  assert.equal(finishTimer(d, end - 1000), false)
  assert.equal(finishTimer(d, end + 3600000), true)
  assert.equal(finishTimer(d, end + 3600001), false)
  assert.deepEqual(d.sessions, [{ date: day(new Date(end)), minutes: 25, until: end }])
  assert.equal(d.timer.remaining, 1500000)
})
test('backup validation refuses invalid IDs, dates, flags and timer fields', () => {
  assert.deepEqual(validate(JSON.parse(JSON.stringify(fresh(date)))).format, 'PIRTEN/1')
  for (const mutate of [
    d => { d.tasks[0].id = '"onclick="' }, d => { d.notes[1].id = d.tasks[0].id },
    d => { d.tasks[0].date = '2026-02-29' }, d => { d.settings.scene = 4 },
    d => { d.timer.remaining = -3 }, d => { d.tasks[0].important = 'no' },
    d => { d.timer.minutes = 121 }, d => { d.sessions = [null] }
  ]) {
    const d = fresh(date)
    mutate(d)
    assert.throws(() => validate(d))
  }
})
