import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { smooth, Spring } from '../vendor/yhmx/kinetics.js'
import { createDrive, createPickup, createSignals } from './motion.js'
import { createLens } from './camera.js'
import { brushedMetal } from './surface.js'

const count = 144
const tau = Math.PI * 2
export const FOLD_DURATION = 1.22
const mix = T.MathUtils.lerp
export const formFor = view => ({ tasks: 'mobius', focus: 'turbine', expenses: 'helix', notes: 'archive' })[view] ?? 'station'
export function recordAt(slot, size, view) {
  if (!size) return -1
  // Keep the two strands and their bridge together while there is room for every bill.
  if (view === 'expenses' && size <= count / 3) slot = Math.floor(slot / 3) * 3 + 1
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
  function motion(i) {
    if (form === 'archive' || source === 'archive') {
      const edge = Math.abs(Math.floor(i / 6) - 11.5) / 11.5
      const row = form === 'archive' ? edge : 1 - edge
      const t = (age - row * .21 - (i % 6) * .009) / .74
      return { travel: smooth(t * 1.22), turn: smooth(t * 1.12), size: smooth(t) }
    }
    if (form === 'turbine' || source === 'turbine') {
      const t = (age - (i % 12) * .014) / .84
      return { travel: smooth(t), turn: smooth(t), size: smooth((t - .12) / .88) }
    }
    // Keep each pair of strands and its bridge in step.
    const t = (age - Math.floor(i / 3) % 8 * .022) / .48
    return { travel: smooth(t), turn: smooth(t), size: smooth((age - .65) / .35) }
  }
  return { advance, weights, motion, get done() { return age === 1 } }
}

// Equal arc-length stations keep the gaps between plates even through the bends.
// At the crossing the two branches are separated along the viewing axis.
function mobiusFrames() {
  const half = [[0, 0, .85], [1.45, 1.02, .72], [2.66, 1.41, .45], [3.91, 1.02, .21],
    [4.38, 0, 0], [3.91, -1.02, -.21], [2.66, -1.41, -.45], [1.45, -1.02, -.72]]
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

function batch(parent, material, geometry = new T.BoxGeometry()) {
  const mesh = new T.InstancedMesh(geometry, material, count)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parent.add(mesh)
  return mesh
}

export function createRibbon(camera, label) {
  const root = new T.Group()
  root.position.z = -16
  camera.add(root)
  const plates = batch(root, brushedMetal(), new RoundedBoxGeometry(1, 1, 1, 2, .038))
  const reflection = new T.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(T.DynamicDrawUsage)
  plates.geometry.setAttribute('ledgerLight', reflection)
  const lights = new Float32Array(count)
  const poses = new Float32Array(count * 16), tints = new Float32Array(count * 3)
  const order = Array.from({ length: count }, (_, i) => i)
  const inlay = new T.MeshStandardMaterial({ color: 0x7f898d, roughness: .28, metalness: .72 })
  const contacts = batch(root, inlay)
  const tabs = batch(root, inlay)
  const ticks = batch(root, new T.MeshBasicMaterial())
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
  const color = new T.Color(), ink = new T.Color(), paint = new T.Color()
  const flat = new T.Quaternion()
  let rows = [], view, selected = -1, hover = -1, picked = -1, near = -1, rotorHover = -1
  let ledgerAngle = 0, cardWidth, cardHeight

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
  function transit(i) {
    const from = origins[i]
    const { travel, turn, size } = fold.motion(i)
    const arc = travel * (1 - travel)
    const dx = fin.position.x - from.position.x, dy = fin.position.y - from.position.y
    fin.position.lerp(from.position, 1 - travel)
    fin.position.x -= dy * arc * .38
    fin.position.y += dx * arc * .38
    fin.position.z += (i % 3 - 1) * arc * 1.6
    rotateFrom(from, turn)
    fin.scale.lerp(from.size, 1 - size)
    color.lerp(from.color, 1 - travel)
    ink.lerp(from.ink, 1 - travel)
  }
  function advancePickup(dt, reduce) {
    return pickup(fold.done ? picked : -1, dt, reduce)
  }
  function update({ time, dt, reduce, width, height, night, focus, intro, weights, shift = 0,
    reading = advancePickup(dt, reduce), approach = 1 }) {
    const span = camera.right - camera.left
    const pixel = span / width
    const { slot, progress, prepare, rise, face, print } = reading
    const pull = reduce || slot < 0 ? tug.snap(0) : tug.step(dt) * face
    const framing = lens.update(view, dt, reduce, prepare * approach, face * approach, pull)
    if (picked >= 0) {
      cardWidth = label.offsetWidth
      cardHeight = label.offsetHeight
    }
    const { angle: spin, pitch, phase, moving } = drive(focus, dt, reduce)
    const running = phase === 'running', paused = phase === 'paused', finished = phase === 'finished'
    const signal = night ? (finished ? 0x9ec5ad : paused ? 0x9bbac7 : 0xd1aa7c)
      : (finished ? 0x436f5b : paused ? 0x507386 : 0x986435)
    const gauge = smooth((weights.turbine - .92) / .08) * smooth((intro - .6) / .4)
    ticks.visible = gauge > 0
    if (!reduce && slot < 0 && selected < 0 && hover < 0) ledgerAngle += dt * .31
    const active = selected >= 0 ? selected : hover
    const probe = active < 0 ? rotorHover : picked >= 0 ? picked : near >= 0 ? near : slotAt(active, rows.length)
    // Feed the chosen fin to the closer of the two crossings.
    const half = count / 2
    const feed = (Math.round(slot / half) * half - slot) * prepare
    const first = Math.max(0, Math.min(count - 7, slot - 3))
    const accent = night ? 0xc9c6c0 : 0x515955
    const side = view === 'notes' ? Math.sign(slot % 6 - 2.5) : slot < half ? 1 : -1
    for (let i = 0; i < count; i++) {
      const u = (i + .5) / count
      const a = tau * u
      const n = recordAt(i, rows.length, view)
      const distance = probe < 0 ? Infinity : Math.min(Math.abs(i - probe), count - Math.abs(i - probe))
      const halo = distance < 7 ? Math.max(0, 1 - distance / 7) * .28 : 0
      const highlighted = (n >= 0 && n === active) || i === probe
      const preview = selected < 0 && active >= 0 && distance < 4 ? 1 / (1 + distance * 2) : 0
      const { level, hot, pulse, lift, turn } = signals.advance(i, dt, reduce, highlighted, preview)
      const strength = Math.abs(turn)
      lights[i] = view === 'expenses' ? strength * (1 - prepare) : 0
      const glow = Math.max(hot, halo)
      const pointed = i === probe
      const mark = rows[n]?.accent ?? (night ? 0xafada7 : 0x615f59)
      if (view === 'tasks') {
        const indexMark = i % 18 === 0
        const gap = (i - slot + 1.5 * count) % count - count / 2
        const spread = Math.sign(gap) * smooth(1 - Math.abs(gap) / 13) * rise
        const station = (i + feed + 2.1 * spread + count) % count
        const from = frames[Math.floor(station)], to = frames[(Math.floor(station) + 1) % count]
        fin.position.copy(from.center).lerp(to.center, station % 1)
        fin.quaternion.copy(from.rotation).slerp(to.rotation, station % 1)
        const roll = a / 2 + .32 + time * .35 + pulse * .64 + turn * .74
        fin.rotateY(roll + .16 * Math.sin(2 * roll)).rotateX(.34 * Math.sin(roll))
        fin.position.z += glow * .2 + pulse * .3 + strength * .21 - Math.abs(spread) * .5
        fin.scale.set(.66 + .07 * glow + .24 * lift + .1 * pulse + .09 * strength - .1 * level, .064, .29)
        color.setHex(indexMark ? 0x52606d : night ? 0x8799a5 : 0xebe9e2)
        color.lerp(paint.setHex(level < 0 ? 0xb36b45 : 0x658482), .8 * Math.abs(level))
        color.lerp(paint.setHex(0xf6f5f2), .34 * pulse + .48 * strength)
        ink.setHex(indexMark ? 0xc7b294 : mark)
        if (level < 0) ink.lerp(paint.setHex(0xe59654), -level)
      } else if (view === 'expenses') {
        const step = Math.floor(i / 3), lane = i % 3
        const t = step / 47
        const gap = step - Math.floor(slot / 3)
        const part = prepare * smooth(1 - Math.abs(gap) / 8)
        const angle = t * tau * 3 + ledgerAngle + .64 * part
        const sign = lane === 0 ? 1 : lane === 1 ? -1 : 0
        const extent = .82 + .085 * hot + .09 * pulse + .27 * part
        radial.set(-axis.y * Math.cos(angle), axis.x * Math.cos(angle), Math.sin(angle))
        fin.position.copy(axis).multiplyScalar((.5 - t) * 9.46 - .31 * Math.sign(gap) * part)
          .addScaledVector(radial, sign * extent)
        // Orient each link along its own strand, not parallel to the rungs.
        tangent.crossVectors(axis, radial).multiplyScalar(sign * .82 * tau * 3).addScaledVector(axis, -9.46).normalize()
        across.crossVectors(tangent, radial)
        fin.quaternion.setFromRotationMatrix(edge.makeBasis(tangent, radial, across))
        fin.scale.set(sign ? .365 : .026 + .044 * level, sign ? .145 : 2 * extent, sign ? .29 : .095 + .08 * level)
        color.setHex(sign ? (sign > 0 ? 0xf1ede4 : night ? 0x88959e : 0x515955) : 0xacb8c0)
        ink.setHex(rows[n]?.accent ?? (sign ? 0x807c74 : 0xc9bbaa))
        if (rows[n]) color.lerp(paint.setHex(mark), (sign ? .22 : .76) + pulse * .22)
        // The light strand gauges the full month; rungs retain the filtered category colours.
        if (lane === 0 && step < 48 * usage) {
          color.lerp(paint.setHex(usage > 1 ? 0xb36b45 : 0x438893), .64 * Math.min(1, 48 * usage - step))
        }
        const drift = Math.max(0, Math.cos(t * 14 - ledgerAngle * 3.6))
        color.lerp(paint.setHex(0xf6f5f2), sign > 0 ? .18 * drift : .44 * drift ** 6)
        ink.lerp(paint, strength * .6)
      } else if (view === 'notes') {
        const lane = i % 6 - 2.5, row = Math.floor(i / 6) - 11.5
        const wave = Math.sin(.79 * time - row * .31 + lane * .42)
        const distance = (row + lane * .72 - 8 * Math.sin(time * .45)) / 4
        const crest = Math.exp(-distance * distance)
        const gap = Math.floor(i / 6) - Math.floor(slot / 6)
        const column = i % 6 - slot % 6
        const adjacent = smooth(1 - Math.hypot(gap / 6, column / 2)) * prepare
        const part = Math.sin(Math.PI * smooth(prepare * 1.5 - Math.abs(gap) * .11))
        fin.position.set(lane * 1.48 - row * .068 + .18 * Math.sign(column) * adjacent,
          row * .2 + lane * .28 + wave * .032 + Math.sign(gap) * adjacent * .31
            - .34 * prepare + .12 * part * (1 - rise) + (.12 * crest + .12 * strength) * (1 - prepare),
          -row * .32 + .27 * hot + pulse * .48 - .69 * adjacent)
        fin.rotation.set(-1.493 + level * .017 + wave * .012 + .14 * pulse + .1 * hot, -.13, .186, 'ZXY')
        fin.scale.set(rows[n]?.kind === 'notes' ? 1 + .31 * level : 1.31, .78, .035 + .009 * level)
        color.setHex(night ? 0x9baab2 : 0x49555d)
        color.lerp(paint.setHex(night ? 0x455056 : 0xa6b1b3), (row + 11.5) / 23)
        if (rows[n]?.kind === 'notes') color.lerp(paint.setHex(0xfff2db), .54 * level)
        color.lerp(paint.setHex(0xedece6), .16 * crest + .48 * strength)
        ink.setHex(rows[n] ? mark : 0x494e4c)
        color.lerp(paint.setHex(0xbca88e), Math.max(adjacent, pulse * .46))
      } else {
        const theta = Math.PI / 2 - a - spin
        const wave = Math.sin(3 * a + spin * 2)
        const flash = finished && !reduce ? Math.sin(Math.PI * smooth((focus.finishAge - u * .45) / .8)) : 0
        const radius = 2.5 + .13 * pitch + .06 * wave + .17 * flash + .07 * strength
        const spoke = i % 12 === 0
        fin.position.set(radius * Math.cos(theta), radius * Math.sin(theta), (.12 + .26 * pitch) * wave + glow * .34)
        fin.rotation.set(.32 + .33 * pitch + .14 * wave + glow * .12 + pulse * .24 + .32 * strength,
          .21 * wave, theta + .19 + .28 * pitch + .32 * turn, 'ZXY')
        fin.scale.set((spoke ? 1.13 : .96) + .33 * pitch + glow * .16 + .18 * level, .042, .126 + .018 * pitch)
        color.setHex(spoke ? 0xb6bec3 : running ? 0x88959e : 0x52606d)
        color.lerp(paint.setHex(0xe7b579), .9 * level)
        color.lerp(paint.setHex(0xd4dce0), pulse * .64 + strength * .38)
        color.lerp(paint.setHex(signal), flash * .65)
        ink.setHex(spoke ? signal : 0x8a9294)
      }
      if (hot > 0) {
        ink.lerp(paint.setHex(0xe6bc88), hot)
        color.lerp(paint.setHex(night || view === 'notes' ? 0xf4f4ef : 0x52606d), glow * (pointed ? .88 : .47))
      }
      if (framing) lens.apply(fin)
      if (!fold.done) transit(i)
      if (intro < 1) {
        const deploy = smooth((intro - (i % 12) * .021) / .76)
        const theta = Math.PI / 2 - a + .32 * (1 - deploy)
        const radius = Math.min(width, height) * pixel * (.16 + .06 * smooth(intro / .35))
        target.position.set(radius * Math.cos(theta), radius * Math.sin(theta), 0)
        target.rotation.set(0, 0, theta)
        target.scale.set(i % 12 ? .46 : .82, .052, .12)
        fin.position.lerp(target.position, 1 - deploy)
        if (!origins[i].turned) origins[i].rotation.copy(target.quaternion)
        rotateFrom(origins[i], deploy)
        fin.scale.lerp(target.scale, 1 - deploy)
        ink.lerp(paint.setHex(0xb7aa97), 1 - deploy)
      }
      if (lift) {
        fin.position.z += .74 * lift
        fin.position.y += (view === 'notes' ? .42 : .21) * lift
        fin.rotateX(.26 * lift)
      }
      const flying = slot >= 0 && i >= first && i < first + 7
      if (i === slot) {
        // Orthographic depth alone is invisible. Lift a banked, half-open sheet above the track.
        const bank = rise * (1 - face)
        const unfold = smooth((progress - .25) / .26)
        fin.position.lerp(target.position.set(side * 1.38, Math.min(camera.top * .54, 2.05), 5.8), rise)
        fin.position.lerp(target.position.set(0, 0, 8), face)
        turnSheet(i, smooth((progress - .16) / .42))
        fin.position.x += pull * cardWidth * pixel * .23
        fin.rotateZ(side * .27 * bank - pull * .1).rotateX(-.52 * bank).rotateY(side * .44 * bank - pull * 1.12)
        fin.scale.lerp(target.scale.set(126 * pixel, 80 * pixel, .1), unfold)
        fin.scale.lerp(target.scale.set(cardWidth * pixel, cardHeight * pixel, .085), smooth(face))
        color.lerp(paint.setHex(accent), bank * .75)
        color.lerp(paint.setHex(night ? 0x30363b : 0xfffefa), face)
        ink.lerp(paint.setHex(accent), prepare)
      } else if (flying) {
        // The six nearest pieces become three staggered registration tabs on either side.
        const wing = i - first - Number(i > slot)
        const sign = wing < 3 ? -1 : 1
        const rank = sign < 0 ? 2 - wing : wing - 3
        const dock = smooth((progress - .36 - rank * .065) / .48)
        const reach = Math.min(74, (width - cardWidth) * .42) * (1 - rank * .22)
        const x = sign * (cardWidth + reach - 8) / 2 + pull * reach * .42
        const y = sign * (rank - 1.6) * cardHeight * .113
        fin.position.lerp(target.position.set(x * pixel, y * pixel, 5.2 - rank * .18), dock)
        fin.position.y += Math.sin(Math.PI * dock) * (.9 - rank * .23)
        turnSheet(i, dock)
        fin.rotateY(sign * .32 * dock)
        fin.scale.lerp(target.scale.set((reach + 8) * pixel, cardHeight * .079 * pixel, .09), dock)
        color.lerp(paint.setHex(rank === 0 ? 0xb3bcc0 : 0x52606d), dock)
        ink.lerp(paint.setHex(accent), dock)
      } else color.multiplyScalar(1 - .54 * face)
      fin.position.x += shift * pixel
      fin.updateMatrix()
      const m = fin.matrix.elements
      if (flying || (framing && !prepare && lens.scale === 1)) {
        // Only the reading sheet and tabs must stay in frame during a close-up.
        const room = (d, limit) => limit - pixel * 2 - (Math.abs(m[d]) + Math.abs(m[d + 4]) + Math.abs(m[d + 8])) / 2
        m[12] = T.MathUtils.clamp(m[12], -room(0, camera.right), room(0, camera.right))
        m[13] = T.MathUtils.clamp(m[13], -room(1, camera.top), room(1, camera.top))
      }
      if (i === slot && picked === i) {
        const w = cardWidth * pixel, h = cardHeight * pixel
        label.style.opacity = print
        label.style.pointerEvents = print === 1 ? '' : 'none'
        label.style.transform = `translate(-50%, -50%) matrix(${m[0] / w},${-m[1] / w},${-m[4] / h},${m[5] / h},${m[12] / pixel},${-m[13] / pixel})`
      }
      fin.matrix.toArray(poses, i * 16)
      color.toArray(tints, i * 3)
      const strip = mix(.033, .012, weights.archive)
      edge.makeScale(strip, 1.008, 1.008).setPosition(.4, 0, 0)
      edge.premultiply(fin.matrix)
      contacts.setMatrixAt(i, edge)
      contacts.setColorAt(i, ink)
      edge.makeScale(.08 + (i % 4) * .033, .085, 1.008).setPosition(-.31, .38, 0)
      tabs.setMatrixAt(i, edge.premultiply(fin.matrix))
      tabs.setColorAt(i, ink)
      // The fixed outer scale drains clockwise, independent of blade speed.
      if (ticks.visible) {
        const theta = Math.PI / 2 - a
        const lit = finished || (focus.active && u >= 1 - focus.remaining)
        const major = i % 12 === 0
        const length = major ? .21 : .095
        edge.makeRotationZ(theta).scale(target.scale.set(length * gauge, major ? .044 : .033, .048))
          .setPosition(3.62 * Math.cos(theta), 3.62 * Math.sin(theta), 0)
        ticks.setMatrixAt(i, edge)
        const litInk = major || !running ? signal : night ? 0xbcb5a8 : 0x756d63
        const dimInk = night ? (major ? 0xafada7 : 0x494e4c) : (major ? 0x77756e : 0xc4c2bb)
        ticks.setColorAt(i, paint.setHex(lit ? litInk : dimInk))
      }
    }
    // Transparent instances share one draw. Sort only the GPU stream, never the record slots.
    order.sort((a, b) => poses[a * 16 + 14] - poses[b * 16 + 14] || a - b)
    for (let i = 0; i < count; i++) {
      plates.setMatrixAt(i, edge.fromArray(poses, order[i] * 16))
      plates.setColorAt(i, color.fromArray(tints, order[i] * 3))
      reflection.setX(i, lights[order[i]])
    }
    reflection.needsUpdate = true
    for (const mesh of root.children) {
      if (!mesh.visible) continue
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
      mesh.boundingSphere = null
    }
    const card = slot < 0 ? 'closed' : slot === picked && print === 1 ? 'open' : 'moving'
    const busy = view === 'focus' ? moving || signals.moving : card === 'open' && (tug.moving || lens.moving || signals.moving)
    return { phase, moving: busy, settled: fold.done, card, probe }
  }
  return {
    root, poses, lens, project, advance: fold.advance, advancePickup, update,
    get switching() { return signals.switching },
    setRows(next, nextView, filter, transition, activity) {
      view = nextView
      usage = activity?.usage ?? 0
      signals.sync(next, view, filter, recordAt, transition, activity)
      rows = next
      near = hover = -1
      if (selected < 0) lens.aim()
    },
    select(row, slot) {
      near = hover = -1
      if (row < 0) {
        picked = -1
        lens.aim()
      } else if (row !== selected || slot !== undefined || recordAt(picked, rows.length, view) !== row) {
        picked = slot ?? slotAt(row, rows.length)
        frameSlot(picked)
        label.style.opacity = 0
        label.style.pointerEvents = 'none'
      }
      selected = row
    },
    reset(stationChange) {
      picked = selected = near = hover = rotorHover = -1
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
      if (selected >= 0) return
      if (x !== undefined) lens.aim(x, y, row >= 0)
      else frameSlot(row < 0 ? -1 : slotAt(row, rows.length))
    },
    hoverRotor(slot) {
      rotorHover = slot
      return signals.hours[Math.floor(slot / 6)]
    },
    anchor(row) {
      return project(row === hover && near >= 0 ? near : slotAt(row, rows.length))
    },
    hit(x, y, usePreview = false) {
      // The preview lifts the fin away from the cursor, exposing its neighbor.
      if (usePreview && selected < 0 && near >= 0 && hover >= 0) return { slot: near, row: hover }
      cursor.setFromCamera(pointer.set(x, y), camera)
      const direct = order[cursor.intersectObject(plates, false)[0]?.instanceId]
      if (direct !== undefined) return { slot: direct, row: recordAt(direct, rows.length, view) }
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
