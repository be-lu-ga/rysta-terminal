import test from 'node:test'
import assert from 'node:assert/strict'
import { Object3D, OrthographicCamera } from 'three'
import { orbitPose, orbitSegments } from '../src/engine/orbit.js'
import { createRibbon, formFor } from '../src/engine/ribbon.js'

test('每条收藏只占一段，双轨首尾也尽量留出间隔', () => {
  for (let size = 0; size <= 240; size++) {
    const { rows } = orbitSegments(size, -1)
    const entries = []
    let gaps = 0
    for (const track of [rows.subarray(0, 132), rows.subarray(132)]) {
      for (const [i, row] of track.entries()) {
        if (row < 0 || row === track.at(i - 1)) continue
        entries.push(row)
        if (track.at(i - 1) === -1) gaps++
      }
    }
    assert.deepEqual(entries, Array.from({ length: size }, (_, i) => i))
    assert.equal(gaps, Math.min(size, 240 - size), `${size} 条收藏时有可避免的粘连`)
  }
})

test('超过 240 条时，列表选中的收藏一定有独立且可反查的叶片', () => {
  for (const size of [241, 1000]) {
    for (let selected = 0; selected < size; selected++) {
      const { rows, slot } = orbitSegments(size, selected)
      assert.equal(rows[slot], selected)
      assert.equal(new Set(rows).size, 240)
    }
  }
})

test('星环按收藏数量展开独立扇段，待读叶片更长，分类改变镀色', () => {
  const camera = new OrthographicCamera(-6, 6, 3.5, -3.5)
  const r = createRibbon(camera, {})
  const wall = { width: 1200, height: 700, offset: 0, scale: 100,
    cell: { width: 254, height: 120, y: 350 }, selected: -1, hover: -1 }
  r.setRows([], 'library')
  const weights = r.advance(formFor('library'), 0, true)
  function frame(size, type = '网站', unread = false) {
    wall.records = Array.from({ length: size }, () => ({ type, unread }))
    r.update({ time: 0, dt: 0, reduce: true, wall, width: 1200, height: 700, weights, intro: 1, focus: {} })
    return r.order.map(({ slot, matrix, color }) => {
      const m = matrix.elements
      return { slot, length: Math.hypot(m[0], m[1], m[2]), color: color.getHex() }
    }).sort((a, b) => a.slot - b.slot)
  }
  const empty = frame(0), few = frame(4), full = frame(16)
  const active = fins => fins.filter(f => f.length > .25)
  assert.ok(empty.every(f => f.length > 0 && f.length < .2), '没有匹配项时应保留两条细轨')
  assert.ok(active(few).length > 0 && active(full).length > active(few).length * 2)
  const unread = frame(16, '网站', true), papers = frame(16, '论文')
  for (const { slot, length, color } of active(full)) {
    assert.ok(unread[slot].length > 1.25 * length)
    assert.notEqual(papers[slot].color, color)
  }
})

test('星环错转时留出中央卡面，抬起的叶片也在画幅内', () => {
  const fin = new Object3D()
  for (let t = 0; t < 90; t += .37) {
    let width = 0, height = 0
    for (let i = 0; i < 240; i++) {
      for (const emphasis of [0, 1]) {
        const shade = orbitPose(fin, i, t, emphasis)
        assert.ok(shade >= 0 && shade <= 1)
        fin.updateMatrix()
        const m = fin.matrix.elements
        const x = Math.abs(m[12]), y = Math.abs(m[13])
        const dx = (Math.abs(m[0]) + Math.abs(m[4]) + Math.abs(m[8])) / 2
        const dy = (Math.abs(m[1]) + Math.abs(m[5]) + Math.abs(m[9])) / 2
        assert.ok(x + dx <= 5.25 && y + dy <= 3.25, `clipped fin ${i} at ${t}`)
        assert.ok(x - dx >= 1.35 || y - dy >= .62, `fin ${i} covers the label at ${t}`)
        if (!emphasis) {
          width = Math.max(width, 2 * (x + dx))
          height = Math.max(height, 2 * (y + dy))
        }
      }
    }
    assert.ok(width > 9.3 && height > 5.2)
  }
})

test('两条独立环轨各自等距闭合、前亮后暗且缓慢反向运行', () => {
  const fin = new Object3D()
  for (const [start, end, direction] of [[0, 132, 1], [132, 240, -1]]) {
    let near = 0, far = 0, depth = 0, distance
    for (let i = start; i < end; i++) {
      const shade = orbitPose(fin, i, 0, 0)
      const p = fin.position.clone()
      depth = Math.max(depth, p.z)
      if (p.z > 2) near += shade
      if (p.z < -2) far += shade
      orbitPose(fin, i + 1 === end ? start : i + 1, 0, 0)
      const gap = fin.position.distanceTo(p)
      distance ??= gap
      assert.ok(gap > .18 && Math.abs(gap - distance) < 1e-6)
      orbitPose(fin, i, 1, 0)
      const { x, y } = fin.position
      assert.ok((p.x * y - p.y * x) * direction > 0)
      assert.ok(fin.position.distanceTo(p) < .7)
    }
    assert.ok(depth > 2.5 && near > 2 * far)
  }
})

function orbitReader(layout = {}) {
  const wall = { width: 1440, height: 800, offset: 0, rail: 288, scale: 80,
    cell: { width: 444, height: 258, y: 400 }, selected: -1, hover: -1,
    records: Array.from({ length: 240 }, () => ({ type: '网站', unread: true })), ...layout }
  const right = wall.width / (2 * wall.scale), top = wall.height / (2 * wall.scale)
  const r = createRibbon(new OrthographicCamera(-right, right, top, -top), {})
  r.setRows([], 'library')
  const weights = r.advance('orbit', 0, true)
  function frame(time = 0, reduce = true) {
    return r.update({ time, dt: 1 / 30, reduce, wall, width: wall.width, height: wall.height, weights, intro: 1, focus: {} })
  }
  frame()
  return { r, wall, frame }
}

test('星环绕中心球转动，中心随双轨缩放且不会误选收藏、带入其他页', () => {
  const { r, wall, frame } = orbitReader()
  const ball = r.root.children.find(mesh => mesh.geometry.type === 'SphereGeometry')
  assert.ok(ball?.visible, '星环缺少中心球')
  const start = r.project(0)
  const size = ball.scale.x
  frame(2, false)
  assert.notDeepEqual(r.project(0), start)
  assert.equal(ball.position.length(), 0)
  assert.equal(r.hit(0, 0), null)
  wall.offset = 110
  r.lens.zoomBy(1.5)
  frame()
  assert.equal(ball.scale.x, size * 1.5)
  assert.equal(ball.position.y * wall.scale, wall.offset)
  const [x, y] = r.project(0)
  assert.ok(Math.abs(x - .5 - 1.5 * (start[0] - .5)) < 1e-6)
  assert.ok(Math.abs(y - .5 - 1.5 * (start[1] - .5) + wall.offset / wall.height) < 1e-6)
  r.reset(false)
  r.setRows([], 'tasks')
  r.update({ time: 0, dt: 0, reduce: true, width: 1440, height: 800, weights: r.advance('mobius', 0, true), intro: 1, focus: {} })
  assert.equal(ball.visible, false)
})

test('星环抽片只拆同轨邻片，飞片参与透明排序、收卡后复原，缩放不改变卡面', () => {
  const { r, wall, frame } = orbitReader()
  r.lens.zoomBy(2)
  for (const slot of [0, 131, 132, 239]) {
    wall.selected = slot
    frame()
    assert.equal(r.debris.length, 12)
    const split = new Set(r.order.filter(p => p.slot >= 0 && p.poly.x).map(p => p.slot))
    assert.equal(split.size, 8)
    assert.ok([...split].every(id => (id < 132) === (slot < 132)))
    assert.equal(r.order.length, 272)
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

test('星环上下缘放到最大倍率时仍锁定指针下的叶片', () => {
  const { r, frame } = orbitReader()
  for (const slot of [20, 86, 158, 212]) {
    const [x, y] = r.project(slot)
    r.lens.zoomBy(2.8, x * 2 - 1, 1 - y * 2)
    frame()
    const [u, v] = r.project(slot)
    assert.ok(Math.hypot(u - x, v - y) < .001, `放大后片位 ${slot} 偏离指针`)
    r.lens.zoomBy(0)
    frame()
  }
})

test('竖屏从近景打开收藏时双轨和中心球都在卡片上方，收卡恢复原取景', () => {
  const { r, wall, frame } = orbitReader({ width: 366, height: 475, rail: 0, offset: 68, scale: 366 / 10.8,
    cell: { width: 342, height: 227, y: 221.5 } })
  const [x, y] = r.project(20)
  r.lens.zoomBy(2.8, x * 2 - 1, 1 - 2 * y - 2 * wall.offset / wall.height)
  frame()
  const before = r.poses.slice()
  wall.selected = 20
  frame()
  const room = wall.cell.y - wall.cell.height / 2
  const ball = r.root.children.find(mesh => mesh.geometry.type === 'SphereGeometry')
  assert.ok(Math.abs(wall.height / 2 - ball.position.y * wall.scale - room / 2) < 1)
  for (let i = 0; i < 240; i++) {
    if (i === wall.selected) continue
    const [u, v] = r.project(i)
    assert.ok(u > 0 && u < 1 && v > 0 && v * wall.height < room, `片位 ${i} 超出阅读区`)
  }
  wall.selected = -1
  frame()
  assert.deepEqual(r.poses, before)
})

test('阅读时双轨继续转动，飞片不能随断口突然跳到阅读卡的另一边', () => {
  const { r, wall, frame } = orbitReader()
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
