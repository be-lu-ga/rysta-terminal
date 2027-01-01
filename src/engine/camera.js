import { Euler, Quaternion, Vector3 } from 'three'
import { rackWidth, rackHeight } from './archive.js'
import { Spring, limit } from '../vendor/yhmx/kinetics.js'

// The station orbit is never baked into the screen-aligned fin coordinates.
export function frameStation({ tilt, zoom, open, aspect, field }) {
  const span = field
    ? Math.max(10.6 + open, (9.95 + open * 2.35) * aspect)
    : Math.max(10.22, (8.35 + open * 2.6) * aspect)
  return { tilt, span: span / zoom, center: field ? .77 : .99 + open * .38 }
}

export function frameRibbon(aspect, { turbine, helix, archive }) {
  const fit = (width, height) => Math.max(width, height * aspect)
  const loop = 1 - turbine - helix - archive
  const rack = fit(rackWidth, rackHeight)
  const span = fit(10.6, 4.45) * loop
    + fit(8, 8) * turbine + fit(11, 5.3) * helix + rack * archive
  // Smooth clearance for rotating fins, including interrupted transitions.
  const turning = 1 - (loop ** 2 + turbine ** 2 + helix ** 2 + archive ** 2)
  // Blades reach the wider tracks before shrinking; the reverse needs room above the dial.
  const clearance = turbine * (1 - turbine) * fit(8, 3)
  return { tilt: 0, span: span * (1 + .08 * turning) + clearance, center: 0 }
}

export const pickupZoom = view => view === 'library' ? 1 : 1.56

// The ribbon lives in camera space. Apply the inverse viewpoint before the
// pickup pose, so raycasts, projected leaders and the reading plane agree.
export function createLens(camera) {
  const x = new Spring(0, 1.85, .92), y = new Spring(0, 1.85, .92)
  const attention = new Spring(0, 2.15, .96)
  const leadX = new Spring(0, 2.8, .9), leadY = new Spring(0, 2.8, .9)
  const scale = new Spring(1, 3.5, 1), panX = new Spring(0, 3.5, 1), panY = new Spring(0, 3.5, 1)
  const angles = new Euler(), turn = new Quaternion(), offset = new Vector3()
  let zoom = 1, view
  // Shared damping keeps the point under the cursor fixed throughout a zoom.
  // A pinch also translates that point from the old midpoint to the new one.
  function zoomBy(factor, u = 0, v = 0, toU = u, toV = v, live = false) {
    const next = limit(scale.target * factor, 1, 2.8)
    const ratio = next / scale.target
    // Keep the optical centre inside the model, even on a letterboxed canvas.
    const dx = panX.target * ratio + (toU - u * ratio) * camera.right
    const dy = panY.target * ratio + (toV - v * ratio) * camera.top
    const extra = next - 1
    const reach = (view === 'library' ? rackWidth / 2 : 4.75) * extra
    panX.target = limit(dx, -reach, reach)
    const axis = view === 'expenses' ? panX.target * Math.tan(.297) : 0
    const half = (view === 'library' ? rackHeight / 2 : 1.6) * extra
    panY.target = limit(dy, axis - half, axis + half)
    scale.target = next
    if (live) {
      scale.snap()
      panX.snap()
      panY.snap()
    }
  }
  function reset() {
    x.snap(0)
    y.snap(0)
    attention.snap(0)
    leadX.snap(0)
    leadY.snap(0)
    scale.snap(1)
    panX.snap(0)
    panY.snap(0)
  }
  function aim(u = 0, v = 0, active = false) {
    x.target = limit(u, -1, 1)
    y.target = limit(v, -1, 1)
    attention.target = Number(active)
  }
  // Carry the gaze across the handoff even as the old sheet's zoom reaches zero.
  function lead(u = 0, v = 0) {
    leadX.target = limit(u, -1, 1)
    leadY.target = limit(v, -1, 1)
  }
  function update(nextView, dt, reduce, prepare, face, pull) {
    view = nextView
    if (view === 'focus') {
      reset()
      return false
    }
    const step = spring => reduce ? spring.snap() : spring.step(dt)
    const power = step(scale), dx = step(panX), dy = step(panY)
    const follow = reduce ? 0 : Math.max(prepare, 1 - (power - 1) * 5, 0)
    const u = x.step(dt) * follow, v = y.step(dt) * follow, hot = attention.step(dt) * follow
    const lookX = reduce ? leadX.snap(0) : leadX.step(dt)
    const lookY = reduce ? leadY.snap(0) : leadY.step(dt)
    if (!u && !v && !hot && !lookX && !lookY && !prepare && power === 1 && !dx && !dy) return false
    const stack = view === 'library'
    const push = hot * (1 - prepare)
    const yaw = stack ? .062 : .19
    turn.setFromEuler(angles.set(v * yaw * .72 + face * .13 + lookY * .1,
      -u * yaw + pull * .17 - lookX * .14, -.032 * u * (1 - face)))
    const close = pickupZoom(view)
    zoom = power + (stack ? .012 : .035) * push + (close - power) * prepare - face * .12
    offset.set(dx * (1 - prepare) - u * (.07 + .15 * push + .83 * prepare) - lookX * 1.05,
      dy * (1 - prepare) - v * (.12 + .49 * prepare) - face * .36 - lookY * .85, 0)
    return true
  }
  function apply(fin) {
    fin.position.applyQuaternion(turn).multiplyScalar(zoom).add(offset)
    fin.quaternion.premultiply(turn)
    fin.scale.multiplyScalar(zoom)
  }
  return {
    aim, lead, reset, update, apply, zoomBy,
    get scale() { return scale.value },
    get target() { return scale.target },
    get moving() { return scale.moving || panX.moving || panY.moving }
  }
}
