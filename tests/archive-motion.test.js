import test from 'node:test'
import assert from 'node:assert/strict'
import { bayAngle, bayFor, createDrive, decks, indexPages, pageFor, rowFor } from '../src/engine/archive-motion.js'

test('空收藏和不足一页的标题不补假卡，窄屏标题页不跨下层盘面', () => {
  assert.deepEqual(indexPages(0, 20), [[]])
  const fixed = Array.from({ length: 10 }, (_, i) => i)
  const pages = indexPages(33, 20)
  assert.equal(pages.length, 3)
  assert.deepEqual(pages[2], [...fixed, 30, 31, 32])
  for (const capacity of [2, 4, 6, 8, 10, 16, 18]) {
    const compact = indexPages(103, capacity)
    assert.deepEqual(compact.flat(), Array.from({ length: 103 }, (_, i) => i))
    for (const rows of compact) {
      assert.ok(rows.length <= capacity)
      assert.equal(pageFor(rows[0]), pageFor(rows.at(-1)))
    }
  }
})

test('三层 3/7/10 位，前十条固定，后续每十条可定位、反查且没有重复', () => {
  assert.deepEqual(decks.map(d => d.count), [3, 7, 10])
  assert.equal(pageFor(-1), 0)
  assert.deepEqual(Array.from({ length: 10 }, (_, i) => rowFor(i + 10, 1)),
    [20, 21, 23, 24, 25, 26, 27, 28, 29, 22])
  const drive = createDrive()
  for (let row = 0; row < 103; row++) {
    const page = pageFor(row), bay = bayFor(row)
    const state = drive.update(row, page, 0, true)
    assert.equal(state.moving, false)
    assert.equal(state.active, row)
    assert.equal(rowFor(bay, drive.pages[bay - 10]), row)
    const level = bay < 3 ? 0 : bay < 10 ? 1 : 2
    assert.ok(Math.abs(Math.sin((drive.angles[level] + bayAngle(level, bay - decks[level].start)) * Math.PI / 360)) < 1e-6)
    for (let i = 0; i < 10; i++) assert.equal(rowFor(i, page), i)
  }
})

test('正反换页和中途撤回都只在背板内逐槽换纸，最后一页可留空', () => {
  const drive = createDrive()
  function run(page, frames = 120) {
    let state, swaps = 0
    for (let frame = 0; frame < frames; frame++) {
      const before = drive.pages.slice()
      state = drive.update(-1, page, 1 / 60, false)
      drive.pages.forEach((value, i) => {
        if (value === before[i]) return
        swaps++
        const angle = drive.angles[2] + 36 * i
        assert.ok(Math.cos(angle * Math.PI / 180) < -.95, `第 ${i + 1} 槽在 ${angle}° 换纸`)
      })
    }
    return { state, swaps }
  }
  assert.equal(run(1).swaps, 10)
  assert.equal(drive.pages.filter((page, i) => rowFor(i + 10, page) < 23).length, 3)
  assert.equal(run(0).swaps, 10)
  const interrupted = run(1, 35)
  assert.ok(interrupted.swaps > 0 && interrupted.swaps < 10)
  const back = run(0, 40)
  assert.equal(back.swaps, interrupted.swaps)
  assert.equal(back.state.moving, false)
  assert.deepEqual(drive.pages, Array(10).fill(0))
})

test('先推出再提卡，收回后才换页；连续改选和开启减少动态效果时以最后目标为准', () => {
  const drive = createDrive()
  const tick = row => drive.update(row, pageFor(row), 1 / 60, false)
  let state
  for (let i = 0; i < 100; i++) {
    state = tick(11)
    if (state.lift > 0) assert.equal(state.draw, 1)
    if (state.read > 0) assert.equal(state.lift, 1)
  }
  assert.equal(state.read, 1)
  for (let i = 0; i < 65; i++) {
    state = tick(21)
    if (state.draw) assert.equal(state.turn, 0)
  }
  for (let i = 0; i < 300; i++) state = tick(32)
  assert.equal(state.active, 32)
  assert.equal(state.moving, false)
  assert.deepEqual(drive.pages, Array(10).fill(2))
  for (let i = 0; i < 65; i++) tick(10)
  state = drive.update(-1, 0, 0, true)
  assert.equal(state.moving, false)
  assert.equal(state.draw, 0)
  assert.deepEqual(drive.pages, Array(10).fill(0))
})
