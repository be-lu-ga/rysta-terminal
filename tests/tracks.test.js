import test from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera, Vector3 } from 'three'
import { createRibbon, formFor } from '../src/engine/ribbon.js'

function track(view) {
  const r = createRibbon(new OrthographicCamera(-6, 6, 4, -4), {})
  r.setRows(Array.from({ length: 240 }, (_, id) => ({ id, kind: view })), view, '')
  const weights = r.advance(formFor(view), 0, true)
  let time = 0
  const draw = dt => r.update({ time: time += dt, dt, width: 960, height: 640, focus: {}, intro: 1, weights })
  const axis = (i, k) => new Vector3().fromArray(r.poses, i * 16 + k * 4)
  const center = i => axis(i, 3)
  const gap = (i, j) => {
    // A plane perpendicular to the chord must separate both pieces of stock.
    const chord = center(j).sub(center(i))
    const length = chord.length()
    chord.normalize()
    const reach = n => [0, 1, 2].reduce((s, k) => s + Math.abs(axis(n, k).dot(chord)) / 2, 0)
    return length - reach(i) - reach(j)
  }
  draw(0)
  return { r, draw, axis, center, gap }
}

test('the half-twist exchanges edges at the seam with clearance through both bends', () => {
  const { draw, axis, gap } = track('tasks')
  for (let frame = 0; frame < 36; frame++) {
    draw(.25)
    for (let i = 0; i < 240; i++) {
      const j = (i + 1) % 240
      const align = axis(i, 0).normalize().dot(axis(j, 0).normalize())
      assert.ok((j ? align : -align) > .97, `discontinuous edge at ${i}`)
      assert.ok(gap(i, j) > .002, `touching fins ${i}/${j} at ${frame}: ${gap(i, j)}`)
    }
  }
})

test('ledger links clear one another and each bridge seats between both inner faces, even on hover', () => {
  const { r, draw, axis, center, gap } = track('expenses')
  for (let i = 0; i < 237; i++) {
    if (i % 3 !== 2) assert.ok(gap(i, i + 3) > .002, `overlapping links at ${i}: ${gap(i, i + 3)}`)
  }
  r.hover(120, 120, 0, 0)
  for (let frame = 0; frame < 25; frame++) {
    draw(.02)
    for (const i of [117, 120, 123]) {
      for (const side of [0, 1]) {
        assert.ok(gap(i + side, i + side + 3) > 0, `hover compressed link ${i + side} at ${frame}`)
        const s = side ? -.5 : .5
        const end = center(i + 2).addScaledVector(axis(i + 2, 1), s)
        const seat = center(i + side).addScaledVector(axis(i + side, 1), -s)
        assert.ok(end.distanceTo(seat) < .0001, `unseated bridge at ${i}, side ${side}`)
      }
    }
  }
})

test('the ledger coasts to rest, resumes from rest and parks immediately for reduced motion', () => {
  const { r, draw, center } = track('expenses')
  let last = center(0)
  const speed = () => {
    draw(.02)
    const next = center(0)
    const d = next.distanceTo(last)
    last = next
    return d
  }
  for (let i = 0; i < 60; i++) speed()
  const cruise = speed()
  r.hover(120, 120, 0, 0)
  r.lens.aim()
  const braking = speed()
  assert.ok(braking > 0 && braking < cruise)
  for (let i = 0; i < 55; i++) speed()
  assert.equal(speed(), 0)
  r.hover(-1)
  const start = speed()
  assert.ok(start > 0 && start < cruise / 2)
  const parked = center(0)
  r.update({ time: 2, dt: .5, reduce: true, width: 960, height: 640, focus: {}, intro: 1,
    weights: r.advance('helix', 0, true) })
  assert.deepEqual(center(0), parked)
})

test('picking the crossing or a middle link leaves the spray beside the desktop reader', () => {
  for (const view of ['tasks', 'expenses']) {
    const r = createRibbon(new OrthographicCamera(-9, 9, 5, -5), { style: {}, offsetWidth: 480, offsetHeight: 306 })
    r.setRows([{ kind: view }], view, '')
    const weights = r.advance(formFor(view), 0, true)
    r.select(0, 120)
    r.update({ time: 0, dt: 0, reduce: true, width: 1440, height: 800, focus: {}, intro: 1, weights })
    const visible = r.debris.filter(({ matrix }) => {
      const { x, y } = new Vector3().setFromMatrixPosition(matrix).multiplyScalar(80)
      return Math.abs(x) < 720 && Math.abs(y) < 400 && (Math.abs(x) > 240 || Math.abs(y) > 153)
    })
    assert.ok(visible.length >= 10, `${view}: only ${visible.length} pieces clear of the reader`)
  }
})
