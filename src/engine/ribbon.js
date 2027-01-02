import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { smooth, Spring } from '../vendor/yhmx/kinetics.js'
import { createDrive, createPickup, createSignals } from './motion.js'
import { createLens, pickupZoom } from './camera.js'
import { archiveInsert, brushedMetal } from './surface.js'
import { resourceColors, rackHeight } from './archive.js'

const count = 240
const half = count / 2
const toCrossing = i => Math.round(i / half) * half - i
const archiveMid = (count / 6 - 1) / 2
// Both central rows start at zero so the first visible rack frame has live instances.
const rowDistance = i => (Math.abs(Math.floor(i / 6) - archiveMid) - .5) / (archiveMid - .5)
const links = count / 3
const helixLength = 10.2
const dialStep = count / 12
const steel = 0x52606d, graphite = 0x515955, zinc = 0x8799a5, silver = 0xebe9e2
const noteColors = [0xe37497, 0x52ad98, 0xe4a85d, 0xb68bc9, 0x85b555, 0xdf8663]
export const recordColor = (row, index, level = 0) => row.kind === 'notes' ? noteColors[index % noteColors.length]
  : row.kind === 'sessions' ? 0xd48b49 : row.done ? 0x35967c
  : row.overdue || level < 0 ? 0xd26247 : row.important ? 0xe2a346 : 0xa1c947
const tau = Math.PI * 2
export const FOLD_DURATION = 1.22
const mix = T.MathUtils.lerp
export const formFor = view => ({ tasks: 'mobius', focus: 'turbine', expenses: 'helix', library: 'archive' })[view] ?? 'station'
export function recordAt(slot, size, view, selected = -1) {
  if (!size) return -1
  // Beyond the physical capacity, reserve the selected record's nearest slot.
  if (size > count && selected >= 0 && slot === slotAt(selected, size)) return selected
  // Keep the two strands and their bridge together while there is room for every bill.
  if (view === 'expenses' && size <= links) slot = Math.floor(slot / 3) * 3 + 1
  return Math.floor((slot + .5) * size / count)
}
export const slotAt = (row, size) => size ? Math.floor((row + .5) * count / size) : -1

// The camera follows one continuous envelope. The fins have their own
// choreography and start from the matrices actually shown on the last frame.
export function createFold() {
  const weights = new Float32Array(3)
  const start = weights.slice()
  let form = 'mobius', source = form, age = 1
  function advance(target, dt, reduce) {
    if (target !== form) {
      start.set(weights)
      source = form
      form = target
      age = 0
    }
    age = reduce ? 1 : Math.min(1, age + dt / FOLD_DURATION)
    const p = smooth(age)
    weights[0] = mix(start[0], Number(form === 'helix'), p)
    weights[1] = mix(start[1], Number(form === 'archive'), p)
    weights[2] = mix(start[2], Number(form === 'turbine'), p)
    return { helix: weights[0], archive: weights[1], turbine: weights[2] }
  }
  function motion(i, wallCard) {
    if (wallCard) {
      const enter = form === 'archive'
      const t = (enter ? age : 1 - age) - .05
      const travel = smooth(t / .76), turn = smooth(t / .68), size = smooth((t - .42) / .48)
      return enter ? { travel, turn, size } : { travel: 1 - travel, turn: 1 - turn, size: 1 - size }
    }
    if (form === 'archive') {
      const t = age - rowDistance(i) * .2 - (i % 6) * .007
      return { travel: smooth(t / .65), turn: smooth(t / .52), size: smooth((t - .24) / .52) }
    }
    // Start reshaping as the last groups are still approaching their slots.
    const delay = source === 'archive' ? (1 - rowDistance(i)) * .125 + (i % 6) * .006
      : form === 'turbine' || source === 'turbine' ? (i % 12) * .014 : Math.floor(i / 3) % 8 * .022
    const travel = smooth((age - delay) / .62)
    return { travel, turn: travel, size: smooth((age - .43 - delay * .5) / .49) }
  }
  return { advance, weights, motion, get progress() { return smooth(age) }, get done() { return age === 1 } }
}

// Equal arc-length stations keep the gaps between plates even through the bends.
// At the crossing the two branches are separated along the viewing axis.
function mobiusFrames() {
  const half = [[0, 0, .85], [1.57, 1.02, .72], [2.88, 1.41, .45], [4.24, 1.02, .21],
    [4.75, 0, 0], [4.24, -1.02, -.21], [2.88, -1.41, -.45], [1.57, -1.02, -.72]]
  const curve = new T.CatmullRomCurve3([...half, ...half.map(([x, y, z]) => [-x, y, -z])]
    .map(p => new T.Vector3(...p)), true)
  curve.arcLengthDivisions = 1024
  return Array.from({ length: count }, (_, i) => {
    const u = (i + .5) / count
    const tangent = curve.getTangentAt(u)
    const across = new T.Vector3(tangent.y, -tangent.x, 0).normalize()
    const normal = new T.Vector3().crossVectors(across, tangent)
    const basis = new T.Matrix4().makeBasis(across, tangent, normal)
    return { center: curve.getPointAt(u), rotation: new T.Quaternion().setFromRotationMatrix(basis) }
  })
}

function batch(parent, material, geometry = new T.BoxGeometry(), capacity = count) {
  const mesh = new T.InstancedMesh(geometry, material, capacity)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parent.add(mesh)
  return mesh
}

export function createRibbon(camera, label) {
  const root = new T.Group()
  root.position.z = -16
  camera.add(root)
  // Each side breaks into 5, 4, 3 and 2 pieces; reserve four extra slots per nearest fin.
  const capacity = count + 2 * (4 + 3 + 2 + 1) + 12
  const pointerLight = new T.Vector3(), shine = new Spring(0, 5, 1)
  const archiveFade = { value: 0 }, solid = { value: 0 }
  const plates = batch(root, brushedMetal(pointerLight, archiveFade, solid), new RoundedBoxGeometry(1, 1, 1, 2, .038), capacity)
  const reflection = new T.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(T.DynamicDrawUsage)
  const slopes = new T.InstancedBufferAttribute(new Float32Array(capacity * 2), 2).setUsage(T.DynamicDrawUsage)
  const shapes = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(T.DynamicDrawUsage)
  const polyShapes = new T.InstancedBufferAttribute(new Float32Array(capacity * 2), 2).setUsage(T.DynamicDrawUsage)
  plates.geometry.setAttribute('ledgerLight', reflection)
  plates.geometry.setAttribute('slopes', slopes)
  plates.geometry.setAttribute('fracture', shapes)
  plates.geometry.setAttribute('polyShape', polyShapes)
  const lights = new Float32Array(count)
  const crests = new Float32Array(count)
  const poses = new Float32Array(count * 16), tints = new Float32Array(count * 3)
  const order = []
  const block = () => ({
    matrix: new T.Matrix4(), color: new T.Color(), fracture: new T.Vector4(), poly: new T.Vector2(),
    slot: -1, light: 0, left: 0, right: 0
  })
  const pieces = Array.from({ length: capacity - 12 }, block)
  const inlay = new T.MeshStandardMaterial({ color: 0x7f898d, roughness: .28, metalness: .72 })
  const contacts = batch(root, inlay)
  const tabs = batch(root, inlay)
  const ticks = batch(root, new T.MeshBasicMaterial(), new T.BoxGeometry(), capacity)
  // Bodies and spines share the same bevels, finish and depth-sorted reflections.
  const files = batch(root, plates.material, plates.geometry, capacity)
  files.renderOrder = -1
  const insert = batch(root, archiveInsert(), new T.PlaneGeometry(), capacity)
  insert.geometry.setAttribute('polyShape', polyShapes)
  insert.instanceMatrix = files.instanceMatrix
  // Local landing point, length and width ratio, from broad shards to fine splinters.
  const shardLayout = [
    [.58, .32, .39, .85, .39], [-.47, -.34, -.38, .69, .58], [.08, -.68, .31, .76, .32],
    [-.3, .66, .54, .33, .31], [-.83, .18, -.34, .26, .65], [.9, -.22, -.24, .38, .19], [-.08, .2, -.45, .18, .52],
    [.44, .95, -.52, .14, .21], [-.37, -.96, .36, .095, .54], [.54, -.69, -.49, .15, .32],
    [-1.08, .56, .23, .12, .24], [.96, -.64, .54, .075, .62]
  ]
  const debris = []
  const flakes = shardLayout.map(() => ({ ...block(), dx: new Spring(0, 3.35, .62), dy: new Spring(0, 3.35, .62) }))
  const piece = new T.Object3D(), delta = new T.Vector3()
  const divisions = [[0, .19, .46, .59, .83, 1], [0, .28, .45, .76, 1], [0, .24, .67, 1], [0, .56, 1]]
  const rack = new T.Quaternion().setFromEuler(new T.Euler(.59, -.82, 0))
  const fileAxis = new T.Vector3(0, 0, 1).applyQuaternion(rack)
  const trim = new T.Matrix4(), flatWhite = new T.Color(0xfffffa)
  const frames = mobiusFrames()
  const origins = frames.map(() => ({
    position: new T.Vector3(), rotation: new T.Quaternion(), size: new T.Vector3(),
    color: new T.Color(), ink: new T.Color(), turned: 0
  }))
  const fold = createFold()
  const drive = createDrive()
  const pickup = createPickup()
  const lens = createLens(camera)
  const tug = new Spring(0, 3.6, .73)
  const signals = createSignals(count)
  let usage = 0
  const cursor = new T.Raycaster(), pointer = new T.Vector2()
  const fin = new T.Object3D(), target = new T.Object3D()
  const edge = new T.Matrix4()
  const axis = new T.Vector3(Math.cos(.297), Math.sin(.297), 0)
  const radial = new T.Vector3(), tangent = new T.Vector3(), across = new T.Vector3()
  const shard = new T.Object3D()
  const color = new T.Color(), ink = new T.Color(), paint = new T.Color()
  const flat = new T.Quaternion()
  let rows = [], view, selected = -1, hover = -1, picked = -1, near = -1, rotorHover = -1
  let wallSelection = -1
  const rowAt = i => recordAt(i, rows.length, view, wallSelection)
  let hoverSlot = -1, hoverAge = 0
  const clutch = new Spring(0, 2.2, 1)
  let ledgerAngle = 0, loopAngle = 0, cardWidth, cardHeight, latchAge = 0
  let driftAge = 0, mouse
  let bend, nextBend, paging = false

  function project(slot) {
    return [poses[slot * 16 + 12] / (2 * camera.right) + .5, .5 - poses[slot * 16 + 13] / (2 * camera.top)]
  }
  function frameSlot(slot) {
    if (slot < 0) return lens.aim()
    const j = slot * 16
    lens.aim(poses[j + 12] / camera.right, poses[j + 13] / camera.top, true)
  }

  // Use the remaining turn so a moving target crossing 180 degrees cannot
  // reverse the shortest path halfway through the flight.
  function rotateFrom(from, progress) {
    if (progress === 1) return
    from.rotation.slerp(fin.quaternion, (progress - from.turned) / (1 - from.turned))
    from.turned = progress
    fin.quaternion.copy(from.rotation)
  }
  function turnSheet(i, progress) {
    const hinge = origins[i]
    if (progress === 1) fin.quaternion.copy(flat)
    else if (progress > 0) {
      const opening = progress > hinge.turned
      const step = opening ? (progress - hinge.turned) / (1 - hinge.turned) : (hinge.turned - progress) / hinge.turned
      fin.quaternion.copy(hinge.rotation.slerp(opening ? flat : fin.quaternion, step))
    }
    hinge.rotation.copy(fin.quaternion)
    hinge.turned = progress
  }
  function prepareWall(wall, dt, reduce) {
    if (rows !== wall.records) {
      rows = wall.records
      signals.sync(rows, view, '', recordAt)
    }
    wallSelection = wall.selected
    const slot = wallSelection < 0 ? -1 : wall.picked ?? slotAt(wallSelection, rows.length)
    const snap = reduce || !wall.pickup || !fold.done
    wall.pickup ??= createPickup()
    const pick = wall.pickup(slot, dt, snap, .58, true)
    const { cell, scale, offset, height } = wall
    if (cell.slot !== pick.slot) cell.landing = null
    cell.slot = pick.slot
    wall.open = smooth(pick.progress)
    // Keep the complete rack above the reader on portrait screens.
    const room = cell.y - cell.height / 2
    const retreat = offset && wall.open
    wall.fit = mix(1, T.MathUtils.clamp(room / (rackHeight * scale), 0, 1), retreat)
    wall.center = mix(offset, (height - room) / 2, retreat) / scale
  }
  // Centre each band on the same slot used by the list and the pickup animation.
  function tintRecord(i, index, level) {
    const row = rows[index]
    if (!row) return
    const span = count / rows.length
    const distance = Math.abs(i + .5 - (index + .5) * span)
    const band = smooth(1 - distance / T.MathUtils.clamp(span / 2, 2, 14))
    if (!band) return
    color.lerp(paint.setHex(recordColor(row, index, level)), band * .78)
  }
  // Guide the spray to the nearest exposed edge, keeping the launch point on the actual track.
  function wallLanding({ cell, scale, rail, compactReader }, unit) {
    if (cell.landing) return cell.landing
    const width = camera.right - (compactReader ? 0 : rail || 0) / scale
    const x = cell.width / (2 * scale), y = camera.top - (cell.y - cell.height / 2) / scale
    const dx = rail ? width - x : 0, dy = camera.top - y
    const gap = Math.max(dx, dy)
    unit = Math.min(unit, gap * .5)
    const pad = .95 * unit
    let endX = T.MathUtils.clamp(fin.position.x, pad - width, width - pad)
    let endY = T.MathUtils.clamp(fin.position.y, pad - camera.top, camera.top - pad)
    if (!rail) endY = Math.max(y + pad, endY)
    else if (Math.abs(endX) < x + pad && Math.abs(endY) < y + pad) {
      if (dy < 2 * pad || (dx >= 2 * pad && x - Math.abs(endX) < y - Math.abs(endY))) {
        endX = (Math.sign(endX) || 1) * (x + pad)
      } else endY = (Math.sign(endY) || 1) * (y + pad)
    }
    const landing = { endX, endY, unit }
    // Once airborne, do not switch sides while the sheet moves behind the reader.
    if (rail) cell.landing = landing
    return landing
  }
  function transit(i, wallCard) {
    const from = origins[i]
    const { travel, turn, size } = fold.motion(i, wallCard)
    const arc = travel * (1 - travel)
    delta.subVectors(fin.position, from.position)
    if (wallCard) {
      fin.position.addScaledVector(delta, travel - 1)
      fin.position.x -= delta.y * arc * .23
      fin.position.y += delta.x * arc * .23
      fin.scale.lerp(from.size, 1 - size)
    } else if (view === 'library') {
      // Line up across the six lanes first, then slide along each lane as the spine extends.
      fin.position.lerp(from.position, 1 - turn)
      fin.position.addScaledVector(fileAxis, delta.dot(fileAxis) * (travel - turn))
      const width = fin.scale.x
      const spine = mix(from.size.x, Math.min(.46, from.size.x), turn)
      fin.scale.lerp(from.size, 1 - turn)
      fin.scale.x = mix(spine, width, size)
    } else {
      fin.position.lerp(from.position, 1 - turn)
      const coast = .05 * Math.sin(Math.PI * size) ** 2 / Math.max(1, delta.length())
      fin.position.x += delta.x * coast - delta.y * arc * .38
      fin.position.y += delta.y * coast + delta.x * arc * .38
      fin.position.z += (i % 3 - 1) * arc * 1.6
      fin.scale.lerp(from.size, 1 - size)
    }
    rotateFrom(from, turn)
    color.lerp(from.color, 1 - travel)
    ink.lerp(from.ink, 1 - travel)
  }
  function taskBend(slot, { side, y, edge, single }) {
    // Match the row on the outer arc, leaving room for the opposite lobe on a single-column desk.
    const close = pickupZoom('tasks')
    let nearest = Infinity, offset = 0, approach = 0, dy = 0
    for (let i = 0; i < count; i++) {
      const { center } = frames[i]
      if (side * center.x < 3.8) continue
      const zoom = Math.min(single ? 1.1 : close, edge / Math.abs(center.x))
      const gap = Math.abs(center.y * zoom - y)
      if (gap >= nearest) continue
      nearest = gap
      offset = i - slot
      approach = (zoom - 1) / (close - 1)
      const room = Math.max(0, camera.top - 1.95 * zoom)
      dy = T.MathUtils.clamp(y - center.y * zoom, -room, room)
    }
    return { side, approach, dy, offset: offset - count * Math.round(offset / count) }
  }
  function advancePickup(dt, reduce) {
    const travel = Math.abs(nextBend?.offset ?? toCrossing(picked)) / (half / 2)
    const arrival = view === 'tasks' ? .7 + .18 * travel : view === 'library' ? .82 : .76
    const reading = pickup(fold.done ? picked : -1, dt, reduce, arrival, paging)
    // Keep the outgoing sheet on its own route until the next slot takes over.
    if (reading.slot === picked) {
      bend = nextBend
      lens.lead()
    }
    return reading
  }
  function catchLight(rank, flight) {
    return smooth(1 - Math.abs(latchAge - .36 - rank * .14) / .36) * smooth(flight / .72)
  }
  function slotDistance(i, center) {
    if (center < 0) return Infinity
    if (view === 'library') return Math.hypot(Math.floor(i / 6) - Math.floor(center / 6), 2.8 * (i % 6 - center % 6))
    return Math.min(Math.abs(i - center), count - Math.abs(i - center))
  }
  // File neighbours follow the same lane, without wrapping between its ends.
  function splitFin(id, slot, first, flight, pull, unit, reduce, wall) {
    if (slot < 0 || flight <= .09 || id === slot || (!wall && id >= first && id < first + 7)) return false
    const step = view === 'library' ? 6 : view === 'expenses' ? 3 : 1
    if ((id - slot) % step) return false
    const gap = step === 1 ? (id - slot + 1.5 * count) % count - count / 2 : id - slot
    const tabs = wall ? 0 : gap > 0 ? first + 6 - slot : slot - first
    const rank = Math.floor((Math.abs(gap) - tabs - 1) / step)
    const cuts = divisions[rank]
    if (!cuts) return false
    const split = smooth((flight - .09 - rank * .085) / .32)
    if (!split) return false
    const tension = 1 + .18 * catchLight(rank, flight) + .25 * Math.abs(pull)
    const spread = split * (1 - .25 * rank) ** 1.45 * tension
    // Crossbars run along Y. Cut along the long axis, then pivot each part about its own centre.
    const bar = view === 'expenses' && id % 3 === 2
    if (bar) {
      fin.rotateZ(Math.PI / 2)
      fin.scale.set(fin.scale.y, fin.scale.x, fin.scale.z)
    }
    const sign = Math.sign(gap)
    const tilt = (j) => {
      if (j === 0 || j === cuts.length - 1) return 0
      const grain = Math.sin(id * 1.73 + j * 2.91)
      return (j % 2 ? 1 : -1) * sign * (.08 + .04 * grain)
    }
    const notch = (j, face) => j === 0 || j === cuts.length - 1 ? 0 :
      .14 * Math.sin(id * 1.41 + j * 3.17 + face * 1.23)
    for (let j = 0; j < cuts.length - 1; j++) {
      const part = pieces[order.length]
      const width = cuts[j + 1] - cuts[j], center = cuts[j] + width / 2 - .5
      const turn = (j % 2 ? -1 : 1) * sign
      const wave = reduce ? 0 : Math.sin(driftAge * 3 + id + j * 2.4)
      const loosen = unit * spread
      const thick = .82 + .28 * (.5 + .5 * Math.sin(id * 2.17 + j * 5.31))
      const depth = .86 + .24 * (.5 + .5 * Math.sin(id * 3.41 - j * 1.87))
      // Lay the cut across the wide face of the stock. On a short link the cut itself is the thin axis.
      const slice = fin.scale.x * width
      const link = view === 'expenses' && !bar
      const length = (link ? fin.scale.z : slice) * (1.1 + .46 * spread) / depth
      const breadth = (link ? fin.scale.y : fin.scale.z) * thick * .82
      piece.scale.set(length, breadth, slice * fin.scale.y * fin.scale.z / (length * breadth))
      delta.set(center * (fin.scale.x + .7 * loosen), turn * (.13 + .04 * wave) * loosen,
        (.24 * Math.sin(id + j * 3.7) + .05 * wave) * loosen).applyQuaternion(fin.quaternion)
      piece.position.copy(fin.position).add(delta)
      piece.quaternion.copy(fin.quaternion)
      if (link) piece.rotateY(Math.PI / 2)
      else piece.rotateX(Math.PI / 2)
      piece.rotateY(turn * (.55 + .18 * wave) * spread).rotateZ((turn * .42 + center) * spread)
      piece.rotateX(Math.cos(id + j * 1.7) * .78 * spread)
      piece.updateMatrix()
      part.slot = id
      part.matrix.copy(piece.matrix)
      part.color.copy(color)
      part.light = lights[id]
      part.left = tilt(j) / width
      part.right = tilt(j + 1) / width
      part.fracture.set(notch(j, 0), notch(j, 1), notch(j + 1, 0), notch(j + 1, 1))
      part.poly.set(3 + (id + j) % 4, id * .71 + j * 1.93)
      order.push(part)
    }
    return true
  }
  function scatterDebris(flight, unit, shift, side, face, pull, reduce, dt, wall, landing) {
    // A zoomed end link can leave the viewport. Lead the spray inward, never move its source.
    const startX = fin.position.x + shift, startY = fin.position.y
    const inset = unit * 1.48
    let endX = T.MathUtils.clamp((landing?.x ?? fin.position.x) + shift, inset - camera.right, camera.right - inset)
    let endY = T.MathUtils.clamp(landing?.y ?? startY, inset - camera.top, camera.top - inset)
    if (wall) ({ endX, endY, unit } = wallLanding(wall, unit))
    const ring = view === 'tasks'
    // Use the outgoing fin's clock in both directions, including an interrupted page turn.
    for (let i = 0; i < shardLayout.length; i++) {
      const [x, y, z, length, ratio] = shardLayout[i]
      const heavy = length > .4
      const delay = ring ? .085 + .026 * i + .018 * (i % 2) : .12 + i * .026
      const t = Math.min(1, (flight - delay) / (.4 + .3 * length))
      if (t <= 0) break
      const travel = 1 - (1 - t) ** 3
      const arc = 4 * t * (1 - t) ** 2
      const spin = i % 2 ? 1 : -1
      const snap = catchLight(i % 3, flight)
      const drag = pull * (1 - .48 * Math.hypot(x, y, z))
      // Separate phases keep the heavier cuts rocking slowly as the filings drift past.
      const phase = driftAge * (4.3 - 1.95 * length) + i * 2.4
      const amplitude = reduce ? 0 : smooth((t - .42) / .58)
      const sway = amplitude * Math.cos(phase)
      const bob = amplitude * Math.sin(phase)
      // Launch along the cut's own axes, including both sides of its normal.
      const cutDepth = z + arc * .38 + .09 * sway
      const relief = cutDepth * travel
      shard.position.set(x * side + .065 * sway, y + bob * (.15 - .09 * length), cutDepth)
      if (ring) {
        // Peel away in two curved streams along the cut. Run the same path backwards on release.
        const wing = Math.sign(x) * side
        const reach = .28 + .78 * Math.abs(x)
        shard.position.x = wing * (reach - .26 * arc) + .07 * sway
        shard.position.y += wing * (.54 * arc + .19 * reach)
        shard.position.z += spin * arc * .38
      }
      shard.position
        .applyQuaternion(fin.quaternion)
        .multiplyScalar(unit * travel * (1 + .2 * snap))
      shard.position.x += mix(startX, endX, travel) + unit * (.65 * drag + side * .14 * snap)
      shard.position.y += mix(startY, endY, travel) + unit * (arc * (.64 - .55 * length) + .14 * Math.abs(drag))
      shard.position.z += mix(fin.position.z, landing?.z ?? fin.position.z, travel)
      const facing = T.MathUtils.clamp((shard.position.z - fin.position.z) / unit, -1, 1)
      shard.quaternion.copy(fin.quaternion)
      // Fan out the normals too, so turning one shard edge-on still leaves a broad face in view.
      shard.rotateZ(i * 2.4 + spin * (travel * (heavy ? .84 : 2.3) + snap * .24) - drag * .5 + sway * .16)
        .rotateX(spin * (arc * (heavy ? 2 : 4) + .36 + .5 * Math.sin(i * 1.45)) + bob * .21)
        .rotateY(-drag + sway * (.46 - .28 * length) + spin * (.75 * relief + arc + .9 * Math.sin(i * 1.22)))
      if (ring) shard.rotateZ(spin * (heavy ? .75 : 1.8) * arc)
      // Measure against the undisturbed drift, so a resting pointer cannot chase its own displacement.
      const flake = flakes[i]
      const { dx, dy } = flake
      if (reduce || !face) {
        dx.snap(0)
        dy.snap(0)
      } else if (mouse || dx.moving || dy.moving) {
        const rx = mouse ? (shard.position.x - mouse.x * camera.right) / unit : 0
        const ry = mouse ? (shard.position.y - mouse.y * camera.top) / unit : 0
        const distance = Math.hypot(rx, ry)
        const force = (.27 - .16 * length) * smooth(1 - distance / 1.24) / Math.max(.18, distance)
        dx.target = rx * force
        dy.target = ry * force
        shard.position.x += unit * face * dx.step(dt)
        shard.position.y += unit * face * dy.step(dt)
        shard.rotateY(1.4 * face * dx.value).rotateX(-1.4 * face * dy.value)
      }
      const size = unit * length * smooth(t / .24) * (1 + .2 * arc + .18 * relief)
      shard.scale.set(size, size * ratio, size * Math.min(.065, ratio * .26))
      shard.updateMatrix()
      flake.matrix.copy(shard.matrix)
      flake.color.copy(color).multiplyScalar((1 - .54 * face) * (1 + .32 * facing))
      flake.left = spin * (.28 + .12 * (i % 3))
      flake.right = -spin * .36
      const bite = .11 * Math.sin(i * 2.71)
      flake.fracture.set(bite, -.035 * Math.cos(i * 1.93), -.05 * Math.sin(i * 1.37), .04 * Math.cos(i * 2.41))
      flake.poly.set(3 + (i + 2) % 4, i * 2.17)
      const glint = ring ? .8 * smooth(1 - Math.abs(t - .46) / .19) : smooth(1 - Math.abs(t - .36) / .32)
      flake.light = Math.max(glint, .72 * snap, Math.abs(drag))
      debris.push(flake)
    }
  }
  function update({ time, dt, reduce, width, height, night, focus, intro, weights, shift = 0, transfer, reader, wall, outgoingSlot,
    reading = advancePickup(dt, reduce), approach = 1, pressed = -1, pinned = true }) {
    const span = camera.right - camera.left
    const pixel = span / width
    const unit = T.MathUtils.clamp(1 / pixel, 42, 96) * pixel
    const { slot, progress, flight, prepare, rise, face, print } = reading
    if (wall) {
      prepareWall(wall, dt, reduce)
      mouse = wall.light && { x: wall.light.x * 2 / wall.width - 1, y: 1 - wall.light.y * 2 / wall.height }
    }
    const wallSlot = wall ? wall.cell.slot : outgoingSlot
    const cutSlot = wall ? wallSlot : slot, cutProgress = wall ? wall.open : flight
    if (mouse) pointerLight.set(mouse.x * camera.right, mouse.y * camera.top, 0)
    shine.target = Number(!!mouse)
    pointerLight.z = reduce ? shine.snap() : shine.step(dt)
    driftAge = cutProgress > .12 && !reduce ? driftAge + dt : 0
    // Pinning an already open preview seats the tabs without replaying the flight.
    const latch = wall ? wall.open >= .72 : pinned && slot >= 0 && (latchAge > 0 ? flight > 0 : slot === picked && flight >= .72)
    latchAge = !latch ? 0 : reduce ? 1 : Math.min(1, latchAge + dt / .38)
    const pull = reduce || slot < 0 ? tug.snap(0) : tug.step(dt) * face
    const push = bend ? prepare * mix(bend.approach, 1, face) : prepare
    const framing = lens.update(view, dt, reduce, wall?.offset ? wall.open : push * approach, face * approach, pull)
    if (picked >= 0) {
      cardWidth = label.offsetWidth
      cardHeight = label.offsetHeight
    }
    const { angle: spin, pitch, lock, phase, moving } = drive(focus, dt, reduce)
    const running = phase === 'running', paused = phase === 'paused', finished = phase === 'finished'
    // One clockwise pass in dial coordinates, even when the rotor stopped between marks.
    const finish = finished && !reduce ? smooth(focus.finishAge / .16) * smooth((2.16 - focus.finishAge) / .36) : 0
    const strike = turn => {
      const gap = turn - Math.min(1, focus.finishAge / 1.8)
      return finish * smooth(1 - Math.abs(gap - Math.round(gap)) / .16)
    }
    const signal = night ? (finished ? 0x9ec5ad : paused ? 0x9bbac7 : 0xd1aa7c)
      : (finished ? 0x436f5b : paused ? 0x507386 : 0x986435)
    const gauge = smooth((weights.turbine - .92) / .08) * smooth((intro - .6) / .4)
    clutch.target = Number(slot < 0 && selected < 0 && hover < 0)
    const travel = reduce ? clutch.snap(0) : dt * clutch.step(dt)
    if (view === 'expenses') ledgerAngle += travel * .31
    if (view === 'tasks') loopAngle += travel * .35
    const active = wall ? wall.hover : selected >= 0 ? selected : hover
    const pointedSlot = wall ? wall.hoverSlot : picked >= 0 ? picked : near
    const probe = active < 0 ? rotorHover : pointedSlot >= 0 ? pointedSlot : slotAt(active, rows.length)
    const candidate = pinned && selected >= 0 && slot === picked && print === 1 && hover !== selected ? near : -1
    const tracking = !wall && slot < 0 && selected < 0 && !reduce ? probe : -1
    hoverAge = tracking === hoverSlot ? hoverAge + dt : 0
    hoverSlot = tracking
    const lightOnly = reduce && selected >= 0
    const feed = (bend?.offset ?? toCrossing(slot)) * prepare
    const first = Math.max(0, Math.min(count - 7, slot - 3))
    const accent = night ? 0xc9c6c0 : graphite
    const side = bend?.side ?? (view === 'library' ? Math.sign(slot % 6 - 2.5) : slot < half ? 1 : -1)
    const reveal = smooth((intro - .62) / .38)
    const depth = smooth((weights.archive - .5) / .5) * reveal
    archiveFade.value = .38 * depth * (1 - prepare)
    solid.value = (1 - weights.archive - weights.turbine) * (1 - prepare)
    plates.material.depthWrite = solid.value === 1
    files.visible = insert.visible = depth > 0
    ticks.visible = gauge > 0 || files.visible
    const close = smooth((lens.scale - 1) * 2) * (1 - prepare) / lens.scale
    const { cardX = 0, cardY = 0, modelWidth = width, modelHeight = height } = reader || {}
    const modelX = (modelWidth - width) * pixel / 2, modelY = (height - modelHeight) * pixel / 2
    let panX = modelX, panY = modelY
    order.length = debris.length = 0
    // On phones resolve the break first, then move the entire track by the same amount.
    const start = reader ? slot : 0
    for (let j = 0; j < count; j++) {
      const i = (start + j) % count
      const u = (i + .5) / count
      const a = tau * u
      const n = rowAt(i)
      const distance = slotDistance(i, probe)
      const halo = distance < 7 ? Math.max(0, 1 - distance / 7) * .28 : 0
      const highlighted = i === probe || ((wall || view !== 'library') && n >= 0 && n === active)
      // Follow the strand and its bridge instead of wrapping the ends of the ledger together.
      const gap = tracking >= 0 && view === 'expenses' ? Math.abs(Math.floor(i / 3) - Math.floor(probe / 3)) : distance
      const nearby = selected < 0 ? gap : slotDistance(i, candidate)
      const preview = wall ? 0 : tracking >= 0 ? (gap < 5 && hoverAge >= gap * .032 ? 1 / (1 + gap * 1.6) : 0)
        : active >= 0 && nearby < 4 && i !== slot ? 1 / (1 + nearby * 2) : 0
      const { level, hot, pulse, lift, turn } = signals.advance(i, dt, reduce, highlighted, lightOnly ? 0 : preview)
      const strength = Math.abs(turn)
      lights[i] = view === 'expenses' ? strength * (1 - prepare) : 0
      const glow = Math.max(hot, view === 'focus' && !reduce ? lift * .7 : halo)
      const pointed = i === probe
      const mark = rows[n]?.accent ?? (night ? 0xafada7 : 0x615f59)
      if (view === 'tasks') {
        const indexMark = i % (count / 8) === 0
        const gap = (i - slot + 1.5 * count) % count - count / 2
        const spread = Math.sign(gap) * smooth(1 - Math.abs(gap) / 13) * smooth((flight + .15) / .32)
        const station = (i + feed + 2.1 * spread + count) % count
        const from = frames[Math.floor(station)], to = frames[(Math.floor(station) + 1) % count]
        fin.position.copy(from.center).lerp(to.center, station % 1)
        fin.quaternion.copy(from.rotation).slerp(to.rotation, station % 1)
        // One half-turn exchanges both edges. Keep the plate normal to the
        // track so its corners cannot sweep through the next plate on a bend.
        const roll = a / 2 + .32 + loopAngle + pulse * .32 + turn * .52
        fin.rotateY(roll + .12 * Math.sin(2 * roll))
        if (lift && selected < 0) fin.rotateY(.24 * lift).translateZ(.045 * lift)
        fin.position.z += pulse * .12 + strength * .14 - Math.abs(spread) * .5
        fin.scale.set(.6715, .046, .164)
        const shade = .18 * (fin.position.x / 4.75) ** 4
        color.setHex(night ? zinc : silver).lerp(paint.setHex(steel), shade)
        color.lerp(paint.setHex(level < 0 ? 0xb36b45 : 0x658482), .22 * Math.abs(level))
        tintRecord(i, n, level)
        color.lerp(paint.setHex(0xf6f5f2), .34 * pulse + .48 * strength)
        ink.setHex(indexMark ? 0xc7b294 : mark)
        if (level < 0) ink.lerp(paint.setHex(0xe59654), -level)
      } else if (view === 'expenses') {
        const step = Math.floor(i / 3), lane = i % 3
        const t = step / (links - 1)
        const gap = step - Math.floor(slot / 3)
        const part = prepare * smooth(1 - Math.abs(gap) / 8)
        const angle = t * tau * 3 + ledgerAngle + .64 * part
        const sign = lane === 0 ? 1 : lane === 1 ? -1 : 0
        // Open along the radius to preserve pitch and seat both ends together.
        const extent = .82 + .27 * part + .045 * lift * (1 - prepare)
        radial.set(-axis.y * Math.cos(angle), axis.x * Math.cos(angle), Math.sin(angle))
        fin.position.copy(axis).multiplyScalar((.5 - t) * helixLength - .31 * Math.sign(gap) * part)
          .addScaledVector(radial, sign * extent)
        if (i === slot) fin.position.addScaledVector(axis, side * .4 * prepare)
        // Orient each link along its own strand, not parallel to the rungs.
        tangent.crossVectors(axis, radial).multiplyScalar(sign * extent * tau * 3).addScaledVector(axis, -helixLength).normalize()
        across.crossVectors(tangent, radial)
        fin.quaternion.setFromRotationMatrix(edge.makeBasis(tangent, radial, across))
        const shoe = .18
        fin.scale.set(sign ? .19 : .04 + .046 * level, sign ? shoe : 2 * extent - shoe, sign ? .235 : .072 + .05 * level)
        color.setHex(sign ? (sign > 0 ? 0xf1ede4 : night ? 0x88959e : graphite) : 0xacb8c0)
        ink.setHex(rows[n]?.accent ?? (sign ? 0x807c74 : 0xc9bbaa))
        if (rows[n]) color.lerp(paint.setHex(mark), (sign ? .22 : .76) + pulse * .22)
        // The light strand gauges the full month; rungs retain the filtered category colours.
        if (lane === 0 && step < links * usage) {
          color.lerp(paint.setHex(usage > 1 ? 0xb36b45 : 0x438893), .64 * Math.min(1, links * usage - step))
        }
        const drift = Math.max(0, Math.cos(t * 14 - ledgerAngle * 3.6))
        color.lerp(paint.setHex(0xf6f5f2), sign > 0 ? .18 * drift : .44 * drift ** 6)
        ink.lerp(paint, strength * .6)
      } else if (view === 'library') {
        const lane = i % 6 - 2.5, row = (Math.floor(i / 6) - archiveMid) * .2
        const wave = Math.sin(.76 * time - row * 1.28 + lane * .48)
        const ridge = (row + lane * .24 - 1.86 * Math.sin(time * .48)) / 1.22
        const crest = Math.exp(-ridge * ridge)
        const gap = Math.floor(i / 6) - Math.floor(slot / 6)
        const column = i % 6 - slot % 6
        const adjacent = smooth(1 - Math.hypot(gap / 6, column / 2)) * prepare
        const height = .34 + .045 * wave + .31 * crest * (1 - prepare) + .15 * pulse + (wall ? 0 : .1 * hot)
        fin.position.set(lane * 1.46 + .13 * Math.sign(column) * adjacent,
          height - .39 * prepare + (i === slot ? .96 : -.33) * adjacent, -row - .22 * Math.sign(gap) * adjacent)
          .applyQuaternion(rack)
        fin.position.y += .12 * strength * (1 - prepare)
        fin.quaternion.copy(rack)
        const resource = rows[n]
        const unread = resource?.unread
        fin.scale.set(unread ? 1.4 : 1.32, .034, unread ? .08 : .066)
        const sheen = (night ? .28 : .82) + .05 * wave + .14 * crest
        color.setHex(steel).lerp(paint.setHex(silver), sheen)
        ink.set(resourceColors[resource?.type] ?? graphite)
        if (resource) color.lerp(ink, unread ? .92 : .72)
        color.lerp(paint.setHex(0xb6bec3), Math.max(adjacent, pulse * .46, Math.min(1, lift * 2.4)))
        color.lerp(paint.setHex(0xf6f5f2), Math.max(.48 * strength, .65 * hot))
        if (wall) lights[i] = .55 * hot
        // Keep the slow wave on the silver edges; a blue sweep compounds through stacked faces.
        crests[i] = Math.max(.1 + .43 * crest + .05 * wave, .58 * lift)
      } else {
        const theta = Math.PI / 2 - a - spin
        const wave = Math.sin(3 * a + spin * 2)
        const spoke = i % dialStep === 0
        // Each spoke opens its neighbours in both directions. Reverse the same travel to park.
        const bank = .5 - .5 * Math.cos(tau * i / dialStep)
        const open = mix(smooth((pitch - .38 * bank) / .62), .08, lock)
        const flash = finish ? strike(u + spin / tau) : 0
        const radius = 2.6 + .13 * open + .06 * wave + .12 * flash + .07 * strength + .07 * lock
        lights[i] = 2.6 * open * (1 - open) * (1 - lock) + .23 * flash
        fin.position.set(radius * Math.cos(theta), radius * Math.sin(theta), (.12 + .26 * pitch) * wave + glow * .34)
        fin.rotation.set(.32 + .33 * open + .14 * wave + glow * .12 + pulse * .24 + .32 * strength + .42 * flash,
          .21 * wave, theta + .19 + .28 * open + .32 * turn - .18 * lock + .21 * flash, 'ZXY')
        fin.scale.set((spoke ? 1.23 : 1.06) + .33 * open + glow * .16 + .18 * level + .21 * flash, .033, .1 + .014 * pitch)
        color.setHex(spoke ? 0xb6bec3 : running ? 0x88959e : steel)
        color.lerp(paint.setHex(0xe7b579), .9 * level)
        color.lerp(paint.setHex(0xd4dce0), pulse * .64 + strength * .38)
        color.lerp(paint.setHex(signal), Math.max(flash * .91, spoke ? .68 * lock : 0))
        ink.setHex(spoke ? signal : 0x8a9294)
      }
      if (hot > 0 && view !== 'library') {
        ink.lerp(paint.setHex(0xe6bc88), hot)
        color.lerp(paint.setHex(night ? 0xf4f4ef : steel), glow * (pointed ? .88 : .47))
      }
      if (i === pressed && slot < 0) {
        lights[i] = .88
        if (!reduce) fin.position.y -= 3 * pixel
      }
      // Pass the catch light along the track, across whole rungs, or down the file lane.
      if (slot >= 0 && slot === picked && !reduce && progress < .6) {
        const gap = view === 'expenses' ? Math.abs(Math.floor(i / 3) - Math.floor(slot / 3)) : distance
        const flash = smooth(1 - Math.abs(progress - .13 - gap * .035) / .13) * smooth(1 - gap / 9)
        lights[i] = Math.max(lights[i], flash)
        if (view === 'tasks') fin.position.y += .28 * flash
      }
      if (!wall && !reduce && (face || close)) {
        // Carry the break and its fragments with the track, before docking the sheet and tabs.
        const along = view === 'library' ? Math.floor(i / 6) / (count / 6)
          : view === 'expenses' ? Math.floor(i / 3) / links : u
        const wave = face * Math.sin(driftAge * 1.8 + tau * along) + close * Math.sin(time * .72 + tau * along)
        fin.position.y += unit * .035 * wave
        fin.rotateY(.055 * wave)
      }
      // A direct pick can be underneath the reader. Move only the landing point,
      // in track space so the entire spray still follows a turn of the lens.
      let landing
      if (i === slot && !reader && !bend && (view === 'tasks' || view === 'expenses')) {
        const clearance = (cardWidth * pixel / 2 + 1.55 * unit) / (pickupZoom(view) - .12)
        if (side * fin.position.x < clearance) {
          target.position.copy(fin.position)
          target.position.x = side * clearance
          if (framing) lens.apply(target)
          landing = target.position
        }
      }
      if (framing) lens.apply(fin)
      if (wall) {
        // Dock the sheet in screen pixels independently of the rack zoom.
        const { cell, scale, open } = wall
        fin.position.multiplyScalar(wall.fit)
        fin.scale.multiplyScalar(wall.fit)
        fin.position.y += wall.center
        if (i === wallSlot) {
          cell.anchor ??= new T.Vector3()
          cell.anchor.copy(fin.position)
          scatterDebris(open, unit, 0, side, open, 0, reduce, dt, wall)
          fin.position.lerp(target.position.set(0, (wall.height / 2 - cell.y) / scale, 5.6), open)
          fin.quaternion.slerp(flat, open)
          fin.scale.lerp(target.scale.set(cell.width / scale, cell.height / scale, .09), open)
        }
      }
      if (bend) fin.position.y += bend.dy * prepare * (1 - face)
      if (!fold.done) transit(i, i === wallSlot)
      if (intro < 1) {
        const deploy = smooth((intro - (i % 12) * .021) / .76)
        const theta = Math.PI / 2 - a + .32 * (1 - deploy)
        const radius = Math.min(width, height) * pixel * (.16 + .06 * smooth(intro / .35))
        target.position.set(radius * Math.cos(theta), radius * Math.sin(theta), 0)
        target.rotation.set(0, 0, theta)
        target.scale.set(i % dialStep ? .46 : .82, .04, .12)
        fin.position.lerp(target.position, 1 - deploy)
        if (!origins[i].turned) origins[i].rotation.copy(target.quaternion)
        rotateFrom(origins[i], deploy)
        fin.scale.lerp(target.scale, 1 - deploy)
        ink.lerp(paint.setHex(0xb7aa97), 1 - deploy)
      }
      if (lift && (selected >= 0 || view === 'library' || view === 'focus')) {
        const amount = view === 'focus' ? .48 * lift : lift
        fin.position.z += .74 * amount
        fin.position.y += (view === 'library' ? .42 : .21) * amount
        fin.rotateX(.26 * amount)
      }
      if (selected >= 0) lights[i] = Math.max(lights[i], lightOnly ? preview : lift)
      if (reader) {
        if (i === slot) {
          const follow = smooth((flight + .08) / .58)
          const roomX = Math.max(0, modelWidth * pixel / 2 - 1.65 * unit)
          const roomY = Math.max(0, modelHeight * pixel / 2 - 1.3 * unit)
          panX += (T.MathUtils.clamp(fin.position.x, -roomX, roomX) - fin.position.x) * follow
          panY += (T.MathUtils.clamp(fin.position.y, -roomY, roomY) - fin.position.y) * follow
        }
        fin.position.x += panX
        fin.position.y += panY
      }
      const flying = slot >= 0 && i >= first && i < first + 7
      if (i === slot) {
        // The break is already in camera space, just before the sheet leaves the track.
        scatterDebris(flight, unit, shift * pixel, side, face, pull, reduce, dt, null, landing)
        // Orthographic depth alone is invisible. Lift a banked, half-open sheet above the track.
        const bank = rise * (1 - face)
        const unfold = smooth((flight - .07) / .31)
        const depart = view === 'tasks' ? rise : smooth((flight + .08) / .55)
        const reach = view === 'library' ? .74 : view === 'expenses' ? 1.85 : 1.38
        if (bend) {
          fin.position.x -= side * .65 * rise
          fin.position.y += .28 * rise
          fin.position.z = mix(fin.position.z, 5.8, rise)
        } else fin.position.lerp(target.position.set(modelX * .6 + side * reach,
          cardY ? modelY * .6 : Math.min(camera.top * .54, 2.05), 5.8), depart)
        fin.position.lerp(target.position.set(cardX * pixel, -cardY * pixel, 8), face)
        turnSheet(i, smooth(flight / .48))
        fin.position.x += pull * cardWidth * pixel * .23
        fin.rotateZ(side * .27 * bank - pull * .1).rotateX(-.52 * bank).rotateY(side * .44 * bank - pull * 1.12)
        fin.scale.lerp(target.scale.set(126 * pixel, 80 * pixel, .1), unfold)
        fin.scale.lerp(target.scale.set(cardWidth * pixel, cardHeight * pixel, .085), smooth(face))
        if (transfer && flight > .2 && face < 1) {
          const join = smooth((flight - .2) / .12)
          fin.position.lerp(target.position.set((transfer.x * (1 - face) - shift) * pixel,
            -transfer.y * (1 - face) * pixel, 8), join)
          fin.scale.lerp(target.scale.set(mix(transfer.width, cardWidth, face) * pixel,
            mix(transfer.height, cardHeight, face) * pixel, .085), join)
          fin.quaternion.slerp(flat, join)
        }
        color.lerp(paint.setHex(accent), bank * .75)
        color.lerp(paint.setHex(night ? 0x30363b : 0xfffefa), face)
        ink.lerp(paint.setHex(accent), prepare)
      } else if (flying) {
        // The six nearest pieces become three staggered registration tabs on either side.
        const wing = i - first - Number(i > slot)
        const sign = wing < 3 ? -1 : 1
        const rank = sign < 0 ? 2 - wing : wing - 3
        const dock = smooth((flight - .21 - rank * .085) / .58)
        const snap = catchLight(rank, flight)
        const reach = Math.min(74, (width - cardWidth) * .42) * (1 - rank * .22) + 14 * snap
        lights[i] = Math.max(lights[i], snap)
        const x = sign * (cardWidth + reach - 8) / 2 + pull * reach * .42
        const y = sign * (rank - 1.6) * (cardHeight * .113 + 5 * snap)
        fin.position.lerp(target.position.set((cardX + x) * pixel, (y - cardY) * pixel, 5.2 - rank * .18), dock)
        fin.position.y += Math.sin(Math.PI * dock) * (.9 - rank * .23)
        turnSheet(i, dock)
        fin.rotateY(sign * .32 * dock)
        fin.scale.lerp(target.scale.set((reach + 8) * pixel, cardHeight * .079 * pixel, .09), dock)
        color.lerp(paint.setHex(rank === 0 ? 0xb3bcc0 : steel), dock)
        ink.lerp(paint.setHex(accent), dock)
      } else {
        color.multiplyScalar(1 - .54 * face)
        if (slot >= 0 && flight > 0 && (flight < 1 || pull || (latchAge > 0 && latchAge < 1))) {
          // Follow the outgoing slot even when a page turn has already selected the next one.
          const gap = view === 'expenses' ? Math.abs(Math.floor(i / 3) - Math.floor(slot / 3)) : slotDistance(i, slot)
          const reach = gap / (view === 'tasks' ? 14 : 7)
          if (reach < 1) {
            const weight = smooth(1 - reach)
            const release = smooth(1 - Math.abs(flight - .29 - .44 * reach) / .26)
            const echo = catchLight(2 * reach, flight)
            const strain = weight * (pull + side * (.58 * echo - .46 * release))
            const lift = weight * (.27 * release + .18 * echo + .14 * Math.abs(pull))
            fin.position.x += unit * .45 * strain
            fin.position.y += unit * lift
            fin.position.z += unit * 1.4 * lift
            fin.rotateY(-.48 * strain).rotateX(lift)
            lights[i] = Math.max(lights[i], 2.8 * lift)
          }
        }
      }
      fin.position.x += shift * pixel
      fin.updateMatrix()
      const m = fin.matrix.elements
      if (flying || (view !== 'library' && framing && !prepare && lens.scale === 1)) {
        // Only the reading sheet and tabs must stay in frame during a close-up.
        const room = (d, limit) => limit - pixel * 2 - (Math.abs(m[d]) + Math.abs(m[d + 4]) + Math.abs(m[d + 8])) / 2
        m[12] = T.MathUtils.clamp(m[12], -room(0, camera.right), room(0, camera.right))
        m[13] = T.MathUtils.clamp(m[13], -room(1, camera.top), room(1, camera.top))
      }
      if (i === slot && (picked === i || picked < 0 || label.style.opacity > 0)) {
        const w = cardWidth * pixel, h = cardHeight * pixel
        label.style.opacity = print
        label.style.pointerEvents = print === 1 ? '' : 'none'
        label.style.transform = `translate(-50%, -50%) matrix(${m[0] / w},${-m[1] / w},${-m[4] / h},${m[5] / h},${m[12] / pixel},${-m[13] / pixel})`
      }
      fin.matrix.toArray(poses, i * 16)
      color.toArray(tints, i * 3)
      if (splitFin(i, cutSlot, first, cutProgress, pull, unit, reduce, wall)) {
        // The intact inlays must not bridge the gaps between pieces.
        edge.makeScale(0, 0, 0)
        contacts.setMatrixAt(i, edge)
        tabs.setMatrixAt(i, edge)
        continue
      }
      const part = pieces[order.length]
      part.slot = i
      part.matrix.copy(fin.matrix)
      part.color.copy(color)
      part.light = lights[i]
      part.left = part.right = 0
      part.fracture.set(0, 0, 0, 0)
      part.poly.set(0, 0)
      order.push(part)
      const strip = mix(.033, .012, weights.archive)
      edge.makeScale(strip, .268, .268).setPosition(.4, .37, .37)
      edge.premultiply(fin.matrix)
      contacts.setMatrixAt(i, edge)
      contacts.setColorAt(i, ink)
      edge.makeScale(.08 + (i % 4) * .033, .085, .268).setPosition(-.31, .38, .37)
      tabs.setMatrixAt(i, edge.premultiply(fin.matrix))
      tabs.setColorAt(i, ink)
      // The fixed outer scale drains clockwise, independent of blade speed.
      if (gauge > 0) {
        const theta = Math.PI / 2 - a
        const lit = finished || (focus.active && u >= 1 - focus.remaining)
        const major = i % dialStep === 0
        const flash = finish ? strike(u) : 0
        const extension = major ? .21 * Math.max(lock, flash) : .09 * flash
        const length = (major ? .21 : .095) + extension
        const radius = 3.76 - extension / 2
        edge.makeRotationZ(theta).scale(target.scale.set(length * gauge, major ? .044 : .033, .048))
          .setPosition(radius * Math.cos(theta), radius * Math.sin(theta), 0)
        ticks.setMatrixAt(i, edge)
        const litInk = major || !running ? signal : night ? 0xbcb5a8 : 0x756d63
        const dimInk = night ? (major ? 0xafada7 : 0x494e4c) : (major ? 0x77756e : 0xc4c2bb)
        ticks.setColorAt(i, paint.setHex(lit ? litInk : dimInk))
      }
    }
    // Transparent instances share one draw. Sort only the GPU stream, never the record slots.
    order.push(...debris)
    order.sort((a, b) => a.matrix.elements[14] - b.matrix.elements[14] || a.slot - b.slot)
    plates.count = files.count = insert.count = order.length
    ticks.count = files.visible ? order.length : count
    for (let i = 0; i < order.length; i++) {
      const { slot: id, matrix, color, light, left, right, fracture, poly } = order[i]
      plates.setMatrixAt(i, matrix)
      plates.setColorAt(i, color)
      reflection.setX(i, light)
      slopes.setXY(i, left, right)
      shapes.setXYZW(i, fracture.x, fracture.y, fracture.z, fracture.w)
      polyShapes.setXY(i, poly.x, poly.y)
      if (files.visible) {
        const unfold = smooth((weights.archive - .5 - .27 * rowDistance(id)) / .23)
        const retract = wall ? (id === wallSlot ? smooth(wall.open / .25) : 0)
          : slot >= 0 && id >= first && id < first + 7 ? smooth(progress / .25) : 0
        const extent = unfold * reveal * (1 - retract)
        if (id < 0 || !extent) {
          edge.makeScale(0, 0, 0)
          files.setMatrixAt(i, edge)
          ticks.setMatrixAt(i, edge)
          continue
        }
        edge.copy(matrix)
        // The rotor scale and the archive's fine, unlit top edges never appear together.
        trim.makeScale(.96, .24 * extent, .23 * extent).setPosition(0, .45, .38)
        ticks.setMatrixAt(i, trim.premultiply(edge))
        const highlight = Math.max(light, depth * crests[id] * (1 - prepare))
        ticks.setColorAt(i, paint.setHex(0xd9dcda).lerp(flatWhite, highlight * 1.7))
        const m = edge.elements
        const height = extent * (wall ? wall.fit * mix(lens.scale, 1, wall.offset ? wall.open : 0) : lens.scale)
        edge.scale(target.scale.set(.995, height / Math.hypot(m[4], m[5], m[6]), .96))
        edge.setPosition(m[12] - m[4] / 2, m[13] - m[5] / 2, m[14] - m[6] / 2)
        files.setMatrixAt(i, edge)
        files.setColorAt(i, color)
        const resource = rows[rowAt(id)]
        insert.setColorAt(i, resource ? paint.set(resourceColors[resource.type] ?? graphite) : color)
      }
    }
    polyShapes.needsUpdate = shapes.needsUpdate = slopes.needsUpdate = reflection.needsUpdate = true
    for (const mesh of root.children) {
      if (!mesh.visible || !mesh.isInstancedMesh) continue
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
      mesh.boundingSphere = null
    }
    if (wall) {
      const card = wallSlot < 0 ? 'closed' : wall.open === 1 && wall.selected >= 0 ? 'open' : 'moving'
      return { phase, moving: !reduce, settled: fold.done, card, probe }
    }
    const card = slot < 0 ? 'closed' : slot === picked && print === 1 ? 'open' : 'moving'
    const busy = view === 'focus' ? moving || signals.moving || shine.moving : card === 'open' && !reduce
    return { phase, moving: busy, settled: fold.done, card, probe }
  }
  return {
    root, poses, order, debris, lens, project, advance: fold.advance, advancePickup, update,
    get foldProgress() { return fold.progress },
    get switching() { return signals.switching },
    setRows(next, nextView, filter, transition, activity) {
      view = nextView
      wallSelection = -1
      usage = activity?.usage ?? 0
      signals.sync(next, view, filter, recordAt, transition, activity)
      rows = next
      near = hover = -1
      if (selected < 0) lens.aim()
    },
    select(row, slot, source) {
      near = hover = -1
      mouse = null
      if (row < 0) {
        picked = -1
        nextBend = null
        lens.lead()
        lens.aim()
      } else if (row !== selected || slot !== undefined || recordAt(picked, rows.length, view) !== row) {
        paging = slot === undefined
        if (!paging && picked >= 0 && picked !== slot) {
          const [u, v] = project(slot)
          lens.lead(2 * u - 1, 1 - 2 * v)
        } else lens.lead()
        picked = slot ?? slotAt(row, rows.length)
        nextBend = view === 'tasks' && source ? taskBend(picked, source) : null
        if (nextBend) lens.aim()
        else frameSlot(picked)
        if (paging || label.hidden) label.style.opacity = 0
        label.style.pointerEvents = 'none'
      }
      selected = row
    },
    reset(stationChange) {
      picked = selected = near = hover = rotorHover = -1
      clutch.snap(0)
      hoverSlot = -1
      mouse = null
      shine.snap(0)
      bend = nextBend = null
      lens.reset()
      tug.snap(0)
      pickup(-1, 0, true)
      signals.clear()
      origins.forEach((from, i) => {
        from.turned = 0
        if (stationChange || !plates.instanceColor) return
        edge.fromArray(poses, i * 16).decompose(from.position, from.rotation, from.size)
        from.color.fromArray(tints, i * 3)
        contacts.getColorAt(i, from.ink)
      })
    },
    pull(value) {
      if (value === null) tug.target = 0
      else tug.snap(value)
    },
    hover(row, slot = -1, x, y) {
      hover = row
      near = slot
      mouse = x === undefined ? null : { x, y }
      if (selected >= 0 || view === 'focus') return
      if (x !== undefined) lens.aim(x, y, row >= 0)
      else frameSlot(row < 0 ? -1 : slotAt(row, rows.length))
    },
    hoverRotor(slot) {
      rotorHover = slot
      const hour = signals.hourAt(slot)
      return { hour, minutes: signals.hours[hour] }
    },
    anchor(row) {
      return project(row === hover && near >= 0 ? near : slotAt(row, rows.length))
    },
    hit(x, y, usePreview = false) {
      // The preview lifts the fin away from the cursor, exposing its neighbor.
      if (usePreview && near >= 0 && hover >= 0 && hover !== selected) return { slot: near, row: hover }
      if (view === 'library' && !rows.length) return null
      cursor.setFromCamera(pointer.set(x, y), camera)
      const pick = mesh => cursor.intersectObject(mesh, false).find(hit => order[hit.instanceId].slot >= 0)
      const hit = pick(plates) ?? (files.visible && pick(files))
      if (hit) {
        const direct = order[hit.instanceId].slot
        return { slot: direct, row: rowAt(direct) }
      }
      if (view === 'library') return null
      // Rhine accepts a small screen-space margin around a plate, which makes
      // picking usable on narrow layouts and when a fin is partly occluded.
      const reach = Math.min(.14, 60 / Math.max(1, camera.right * 2))
      let nearest = -1, distance = reach
      for (let i = 0; i < count; i++) {
        const dx = x - poses[i * 16 + 12] / camera.right
        const dy = y - poses[i * 16 + 13] / camera.top
        const next = Math.hypot(dx, dy)
        if (next < distance) {
          nearest = i
          distance = next
        }
      }
      return nearest < 0 ? null : { slot: nearest, row: recordAt(nearest, rows.length, view) }
    }
  }
}
