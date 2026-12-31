import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh } from '../src/data.js'
import { syncSummary } from '../src/sync.js'

const date = '2026-12-30'
const blank = () => ({ ...fresh(date), tasks: [], notes: [] })
const note = { id: 'n', date, text: '明天继续' }
const task = { id: 't', date, text: '复习', done: false, important: true }
const session = { date, until: 0, minutes: 25 }

test('空白或仅有示例的设备不能无提示覆盖个人记录，反向下载同理', () => {
  const saved = { ...blank(), tasks: [task], notes: [note], sessions: [session],
    expenses: [{ id: 'e', date, text: '午餐', category: '餐饮', cents: 1200 }] }
  for (const empty of [blank(), fresh(date)]) {
    assert.deepEqual(syncSummary(empty, saved), {
      localCount: 0, remoteCount: 4, onlyLocal: 0, onlyRemote: 4, changed: 0,
      identical: false, protectUpload: true, protectDownload: false
    })
    assert.deepEqual(syncSummary(saved, empty), {
      localCount: 4, remoteCount: 0, onlyLocal: 4, onlyRemote: 0, changed: 0,
      identical: false, protectUpload: false, protectDownload: true
    })
  }
})

test('没有云端存档时允许首次上传，不提示下载覆盖', () => {
  assert.deepEqual(syncSummary({ ...blank(), notes: [note] }, null), {
    localCount: 1, remoteCount: 0, onlyLocal: 1, onlyRemote: 0, changed: 0,
    identical: false, protectUpload: false, protectDownload: false
  })
  assert.equal(syncSummary(blank()).identical, false)
})

test('全量比较忽略对象字段顺序，计时、设置、示例和记录顺序均影响是否完全一致', () => {
  const local = { ...fresh(date), notes: [note, { ...note, id: 'n2' }] }
  const remote = structuredClone(local)
  remote.notes[0] = { text: note.text, date, id: note.id }
  remote.timer = { until: 0, remaining: 1500000, minutes: 25 }
  assert.equal(syncSummary(local, remote).identical, true)
  for (const modify of [d => d.timer.remaining--, d => d.settings.dark = true,
    d => d.tasks.pop(), d => d.notes.reverse()]) {
    const copy = structuredClone(remote)
    modify(copy)
    const summary = syncSummary(local, copy)
    assert.equal(summary.identical, false)
    assert.equal(summary.changed, 0)
  }
})

test('同类同 ID 修改按一条计，跨类型同 ID 分别计入两端独有', () => {
  const local = { ...blank(), tasks: [task], notes: [note] }
  const remote = { ...blank(), notes: [{ ...note, text: '已完成' }, { ...note, id: task.id }] }
  assert.deepEqual(syncSummary(local, remote), {
    localCount: 2, remoteCount: 2, onlyLocal: 1, onlyRemote: 1, changed: 1,
    identical: false, protectUpload: false, protectDownload: false
  })
})

test('历史专注记录可无 ID、结束时间重复，保留重复项并优先匹配相同内容', () => {
  const local = { ...blank(), sessions: [session, { ...session, minutes: 15 }, session] }
  const remote = { ...blank(), sessions: [{ ...session, minutes: 15 }, { ...session, minutes: 10 }] }
  assert.deepEqual(syncSummary(local, remote), {
    localCount: 3, remoteCount: 2, onlyLocal: 1, onlyRemote: 0, changed: 1,
    identical: false, protectUpload: false, protectDownload: false
  })
})

test('只有收藏的存档也受空覆盖保护，阅读状态变更计入差异', () => {
  const item = { id: 'r', date, text: '实验室', url: 'https://example.org/', type: '网站', tags: [], unread: true }
  const saved = { ...blank(), resources: [item] }
  assert.equal(syncSummary(blank(), saved).protectUpload, true)
  assert.equal(syncSummary(saved, blank()).protectDownload, true)
  assert.equal(syncSummary(saved, { ...saved, resources: [{ ...item, unread: false }] }).changed, 1)
  assert.equal(syncSummary(saved, { ...saved, resources: [] }).onlyLocal, 1)
})

test('没有收藏字段的老备份与空收藏等价，避免重复恢复挤掉旧恢复点', () => {
  const legacy = blank()
  delete legacy.resources
  const empty = { ...legacy, resources: [] }
  assert.equal(syncSummary(legacy, empty).identical, true)
  assert.equal(syncSummary(empty, legacy).identical, true)
  assert.equal('resources' in legacy, false)
})
