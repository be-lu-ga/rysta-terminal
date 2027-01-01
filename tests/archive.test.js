import test from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera } from 'three'
import { createRibbon, formFor, recordAt, slotAt } from '../src/engine/ribbon.js'

function archiveReader(layout = {}) {
  const wall = { width: 1440, height: 800, offset: 0, rail: 288, scale: 72,
    cell: { width: 444, height: 258, y: 400 }, selected: -1, hover: -1,
    records: Array.from({ length: 240 }, () => ({ type: '网站', unread: true })), ...layout }
  const right = wall.width / (2 * wall.scale), top = wall.height / (2 * wall.scale)
  const camera = new OrthographicCamera(-right, right, top, -top)
  const r = createRibbon(camera, {})
  r.setRows([], 'library')
  const weights = r.advance(formFor('library'), 0, true)
  function frame(time = 0, reduce = true) {
    const result = r.update({ time, dt: 1 / 30, reduce, wall, width: wall.width, height: wall.height, weights, intro: 1, focus: {} })
    camera.updateMatrixWorld()
    return result
  }
  frame()
  return { r, wall, frame }
}

test('240 片按顺序分配给筛选结果，每条至少一片且可以反查', () => {
  for (let size = 0; size <= 240; size++) {
    const rows = Array.from({ length: 240 }, (_, i) => recordAt(i, size, 'library'))
    const entries = rows.filter((row, i) => row >= 0 && row !== rows[i - 1])
    assert.deepEqual(entries, Array.from({ length: size }, (_, i) => i))
    for (const row of entries) assert.equal(rows[slotAt(row, size)], row)
  }
})

test('超过 240 条时，选中的收藏仍有可反查的独立片位', () => {
  for (const size of [241, 1000]) {
    for (let selected = 0; selected < size; selected++) {
      const slots = Array.from({ length: 240 }, (_, i) => recordAt(i, size, 'library', selected))
      assert.equal(slots[slotAt(selected, size)], selected)
      assert.equal(new Set(slots).size, 240)
    }
  }
})

test('六列阵列无中心球，桌面和手机每个片位均可点中对应资源', () => {
  assert.notEqual(formFor('notes'), 'archive')
  for (const layout of [{}, { width: 366, height: 475, rail: 0, offset: 68, scale: 366 / 11.75 }]) {
    const { r, wall, frame } = archiveReader(layout)
    assert.ok(!r.root.children.some(mesh => mesh.geometry.type === 'SphereGeometry'))
    wall.records = Array.from({ length: 16 }, (_, id) => ({ id, type: '论文', unread: true }))
    frame()
    const [x, y] = r.project(0), [u, v] = r.project(5), [a, b] = r.project(234)
    assert.ok(u > x && v > y && a > x && b < y)
    const ids = new Set()
    for (let slot = 0; slot < 240; slot++) {
      const [x, y] = r.project(slot)
      assert.ok(x * wall.width > wall.rail && (1 - x) * wall.width > wall.rail)
      assert.ok(y > 0 && y * wall.height < wall.height - 2 * wall.offset)
      const hit = r.hit(2 * x - 1, 1 - 2 * y)
      assert.deepEqual(hit, { slot, row: Math.floor(slot / 15) })
      ids.add(wall.records[hit.row].id)
    }
    assert.equal(ids.size, 16)
    wall.records = []
    frame()
    assert.equal(r.hit(0, 0), null)
  }
})

test('资源类型决定颜色，待读片更长，指向标题时对应色段亮起', () => {
  const { r, wall, frame } = archiveReader()
  function sample(type, unread) {
    wall.records = [{ type, unread }]
    frame()
    const { color, matrix, light } = r.order.find(part => part.slot === 120)
    return { color: color.getHex(), length: Math.hypot(...matrix.elements.slice(0, 3)), light }
  }
  const colors = ['网站', '论文', '视频', '工具'].map(type => sample(type, false).color)
  assert.equal(new Set(colors).size, 4)
  const read = sample('网站', false), unread = sample('网站', true)
  assert.ok(unread.length > read.length)
  assert.notEqual(unread.color, read.color)
  const before = r.poses.slice()
  wall.hover = 0
  assert.ok(sample('网站', true).light > unread.light)
  assert.deepEqual(r.poses, before, '悬停高亮不应移走指针下的档案片')
})

test('阵列抽片只拆同列邻片，飞片参与透明排序、收卡后复原，缩放不改变卡面', () => {
  const { r, wall, frame } = archiveReader()
  r.lens.zoomBy(2)
  for (const slot of [0, 120, 131, 132, 239]) {
    wall.selected = slot
    frame()
    assert.equal(r.debris.length, 12)
    const split = new Set(r.order.filter(p => p.slot >= 0 && p.poly.x).map(p => p.slot))
    assert.equal(split.size, slot === 0 || slot === 239 ? 4 : 8)
    assert.ok([...split].every(id => id % 6 === slot % 6 && Math.abs(id - slot) <= 24))
    assert.equal(r.order.length, 252 + split.size * 2.5)
    assert.ok(r.order.every((p, i) => !i || p.matrix.elements[14] >= r.order[i - 1].matrix.elements[14]))
    assert.ok(r.debris.every(p => p.slot === -1 && r.order.includes(p)))
    assert.deepEqual(r.project(slot), [.5, .5])
    assert.ok(Math.abs(r.poses[slot * 16] * wall.scale - wall.cell.width) < .001)
    wall.selected = -1
    frame()
    assert.equal(r.order.length, 240)
    assert.equal(r.debris.length, 0)
  }
})

test('阵列四角放到最大倍率时仍锁定指针下的叶片', () => {
  const { r, frame } = archiveReader()
  for (const slot of [0, 5, 234, 239]) {
    const [x, y] = r.project(slot)
    r.lens.zoomBy(2.8, x * 2 - 1, 1 - y * 2)
    frame()
    const [u, v] = r.project(slot)
    assert.ok(Math.hypot(u - x, v - y) < .001, `放大后片位 ${slot} 偏离指针`)
    r.lens.zoomBy(0)
    frame()
  }
})

test('竖屏从近景打开收藏时整座阵列在卡片上方，收卡恢复原取景', () => {
  const { r, wall, frame } = archiveReader({ width: 366, height: 475, rail: 0, offset: 68, scale: 366 / 11.75,
    cell: { width: 342, height: 227, y: 221.5 } })
  const [x, y] = r.project(20)
  r.lens.zoomBy(2.8, x * 2 - 1, 1 - 2 * y - 2 * wall.offset / wall.height)
  frame()
  const before = r.poses.slice()
  wall.selected = 20
  frame()
  const room = wall.cell.y - wall.cell.height / 2
  for (let i = 0; i < 240; i++) {
    if (i === wall.selected) continue
    const [u, v] = r.project(i)
    assert.ok(u > 0 && u < 1 && v > 0 && v * wall.height < room, `片位 ${i} 超出阅读区`)
  }
  wall.selected = -1
  frame()
  assert.deepEqual(r.poses, before)
})

test('阅读时阵列波峰继续移动，飞片不能随断口突然跳到阅读卡的另一边', () => {
  const { r, wall, frame } = archiveReader()
  wall.selected = 239
  frame()
  const start = r.project(0)
  let prev
  for (let i = 0; i < 600; i++) {
    frame(i / 10, false)
    const [x, y] = r.debris[0].matrix.elements.slice(12, 14)
    if (prev) assert.ok(Math.hypot(x - prev[0], y - prev[1]) * wall.scale < 20, `飞片在 ${i / 10} 秒跳变`)
    prev = [x, y]
  }
  assert.notDeepEqual(r.project(0), start)
})
