import * as T from 'three'
import { buildField } from './engine/field.js'
import { pigment } from './vendor/yhmx/architecture/pigment.js'

export const stations = [
  { name: '青岚观测站', code: 'QINGLAN', land: [0x87b996, 0xaccb8e, 0x567f75], stone: 0x9aaea6,
    trees: [0x145c51, 0x28836c, 0x539574, 0x215f5c], sea: 0x45bebc,
    ring: { radius: 1.91, shell: 0x28444b, guide: 0x779297, taskIdle: 0x236571, focusIdle: 0x28444b,
      phase: -.025, drift: .012 } },
  { name: '赤峡研究所', code: 'CHIXIA', land: [0xe4ad72, 0xf2ce91, 0xc4724c], stone: 0xb16b53,
    trees: [0x597165, 0x648774, 0x69885b, 0xa39f52], sea: 0x389da2,
    ring: { radius: 1.76, shell: 0x3c353b, guide: 0x9c8074, taskIdle: 0x6d5148, focusIdle: 0x342c32,
      phase: .08, drift: -.018 } },
  { name: '霁雪中继站', code: 'JIXUE', land: [0xe3f4ff, 0xdbe8ed, 0xb6c9dc], stone: 0x889aaf,
    trees: [0x1c4856, 0x427186, 0x38647a, 0x284e61], sea: 0x73c9d7,
    ring: { radius: 1.91, shell: 0x29434f, guide: 0x88a6b4, taskIdle: 0x326d7d, focusIdle: 0x263b4a,
      phase: -.12, drift: .02 } }
]
const tau = Math.PI * 2
const { cos, sin } = Math
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const white = 0xf5f5f3, light = 0xe3e6e5, dark = 0x171819, glass = 0x344046
const orange = 0xb67b5c, steel = 0x777a7d
const vec = (x, y, z) => new T.Vector3(x, y, z)
const up = vec(0, 1, 0)
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}

// Keep all stationary pieces of a layer in one batch per primitive, including the forest.
function kit(parent, paint) {
  const shapes = new Map()
  const dummy = new T.Object3D()
  function piece(kind, color, pos, size, rotation = [0, 0, 0]) {
    if (!shapes.has(kind)) shapes.set(kind, [])
    dummy.position.set(...pos)
    dummy.scale.set(...size)
    if (rotation.isQuaternion) dummy.quaternion.copy(rotation)
    else dummy.rotation.set(...rotation)
    dummy.updateMatrix()
    shapes.get(kind).push([dummy.matrix.clone(), new T.Color(color)])
  }
  const box = (c, pos, size, rot) => piece('box', c, pos, size, rot)
  const cylinder = (c, pos, r, h, rot) => piece('round', c, pos, [r, h, r], rot)
  function pole(c, a, b, r) {
    const axis = b.clone().sub(a)
    cylinder(c, a.clone().lerp(b, 0.5).toArray(), r, axis.length(),
      new T.Quaternion().setFromUnitVectors(up, axis.normalize()))
  }
  function bake() {
    const primitives = {
      box: () => new T.BoxGeometry(),
      round: () => new T.CylinderGeometry(1, 1, 1, 16),
      pine: () => new T.ConeGeometry(1, 1, 6),
      rock: () => new T.DodecahedronGeometry(1, 0),
      dome: () => new T.SphereGeometry(1, 32, 12, 0, tau, 0, Math.PI / 2)
    }
    for (const [name, items] of shapes) {
      const mesh = new T.InstancedMesh(primitives[name](), paint, items.length)
      items.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color)
      })
      mesh.receiveShadow = mesh.castShadow = true
      parent.add(mesh)
    }
    shapes.clear()
  }
  return { piece, box, cylinder, pole, bake }
}

function terrain(layer, base, paint, index) {
  const theme = stations[index]
  let seed = 721 + index * 211
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const k = kit(layer, paint)
  const foot = kit(base, paint)
  const bump = (x, z, cx, cz, w, h) => Math.max(0, 1 - Math.hypot((x - cx) / w, (z - cz) / h))
  function elevation(x, z) {
    const ridge = Math.max(
      bump(x, z, -1.9, -1.52, 2.25, 2.25) * (index === 1 ? 1.9 : 2.72),
      bump(x, z, -3, -0.75, 1.45, 1.72) * 1.78,
      bump(x, z, -0.65, -2.18, 1.5, 1.15) * 1.83,
      bump(x, z, 2.33, -1.23, 2.05, 1.7) * 1.57,
      bump(x, z, 3.51, -0.34, 1.5, 1.35) * 0.89,
      bump(x, z, -2.3, 1.36, 1.48, 1.15) * 0.74,
      bump(x, z, 2.15, 1.08, 1.8, 1.16) * 0.69
    )
    const noise = .12 * sin(5 * x + 3 * z) + .08 * cos(9 * z - 4 * x) + .052 * sin(15 * x - 7 * z)
    const shore = .22 - .57 * Math.pow(Math.hypot(x / 4.4, z / 3.17), 5)
    const river = .48 * Math.exp(-(((x + .76 - .4 * sin(3 * z)) / .67) ** 2))
    const y = shore + ridge + noise * (.38 + ridge * .82) - river
    return index === 1 ? Math.floor(y * 4) / 4 : y
  }
  const pos = [], color = []
  const sides = 108
  function panel(a, b, c, tint, factor = 1) {
    const col = new T.Color(tint).multiplyScalar(factor)
    pos.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) color.push(col.r, col.g, col.b)
  }
  function ring(t, y) {
    return Array.from({ length: sides }, (_, i) => {
      const a = i * tau / sides
      const n = t * (1 + .027 * sin(a * 5) + .018 * sin(a * 11 + index) + .009 * cos(a * 19))
      const x = 4.43 * cos(a) * n, z = 3.22 * sin(a) * n
      return [x, y ?? elevation(x, z), z]
    })
  }
  function surface(inset, outer, tint) {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      const y = inset[i][1]
      const tone = tint ?? (y > 2.16 && index !== 1 ? 0xf2f5f0 : y > 1.34
        ? theme.stone : y < .075 ? 0xe3dac0 : theme.land[y > 1 ? 2 : random() > .7 ? 1 : 0])
      panel(inset[i], inset[j], outer[i], tone, .88 + random() * .17)
      panel(outer[i], inset[j], outer[j], tone, .93 + random() * .12)
    }
  }
  function flush(parent) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }))
    mesh.receiveShadow = mesh.castShadow = true
    parent.add(mesh)
    pos.length = color.length = 0
  }
  let last = ring(0)
  for (let i = 1; i <= 42; i++) {
    const next = ring(i / 42)
    surface(last, next)
    last = next
  }
  surface(last, ring(1, -.41), theme.stone)
  flush(layer)
  const water = ring(1.005, 0)
  surface(ring(0, 0), water, theme.sea)
  surface(water, ring(1.005, -.21), 0x308e95)
  surface(ring(1.005, -.21), ring(1.006, -.39), 0x94baaf)
  flush(layer)
  let previous = ring(1.009, -.39)
  for (const [width, y, tone] of [[1.01, -.48, white], [1, -.54, steel], [1, -.75, light],
    [.99, -.8, 0x718e90], [.975, -.84, white], [.965, -.95, light], [.906, -1.04, dark],
    [.882, -1.11, 0x788b89], [.86, -1.2, light], [0, -1.2, dark]]) {
    const next = ring(width, y)
    surface(previous, next, tone)
    previous = next
  }
  flush(base)
  for (let i = 0; i < 80; i++) {
    const a = (i + 0.5) * tau / 80
    const n = 1.008 + .027 * sin(a * 5) + .018 * sin(a * 11 + index) + .009 * cos(a * 19)
    foot.box(i % 10 === 3 ? orange : dark, [4.43 * n * cos(a), -.644, 3.22 * n * sin(a)],
      [i % 10 === 3 ? .26 : .032, .104, .054], [0, -a - Math.PI / 2, 0])
  }
  foot.bake()
  for (let i = 0; i < 1300; i++) {
    const x = (random() - .5) * 8.55, z = (random() - .5) * 6.18
    if (Math.hypot(x / 4.42, z / 3.21) > .975) continue
    const y = elevation(x, z)
    if (y < -.055) {
      if (random() > .71) k.box(0x91ded3, [x, .012, z], [random() * .25 + .035, .008, .014])
      continue
    }
    if (y < .12 || y > 1.48 || random() < .19) {
      const r = random() * .135 + .026
      k.piece('rock', random() < .36 ? light : theme.stone, [x, y - .02, z],
        [r * 1.4, r, r], [0, random() * 6, random()])
    } else if ((x < -.82 || x > 2.32 || z < -1.2) &&
        Math.abs(Math.hypot(x / 3.98, z / 2.45) - 1) > .14 &&
        (index !== 1 || random() > .83)) {
      const h = .17 + random() * .48
      const tint = theme.trees[Math.floor(random() * 4)]
      k.piece('pine', tint, [x, y + h * .27, z], [h * .26, h * .79, h * .26])
      k.piece('pine', index === 2 ? white : tint, [x, y + h * .62, z], [h * .2, h * .74, h * .2])
    }
  }
  k.bake()
  return elevation
}

function buildings(layer, paint) {
  const k = kit(layer, paint)
  const { cylinder, pole, box } = k
  function building(x, y, z, w, h, d) {
    box(light, [x, y / 2, z], [w * .84, y + .18, d * .84])
    box(dark, [x, y, z], [w, .1, d])
    box(white, [x, y + h * .35, z], [w, h * .65, d])
    box(glass, [x, y + h * .78, z], [w * .974, h * .32, d * .98])
    box(white, [x, y + h, z], [w + .035, .1, d + .04])
    box(light, [x, y + h + .085, z], [w * .82, .085, d * .76])
    for (let i = 1; i < 7; i++) box(dark, [x + w * (i / 7 - .5), y + h * .78, z + d * .498],
      [.018, h * .34, .032])
    box(orange, [x - .31 * w, y + h * .35, z + d * .502], [w * .23, h * .54, .024])
    for (let i = 0; i < 4; i++) box(steel, [x + .18 * w + i * .054, y + h + .14, z], [.03, .04, d * .45])
  }
  building(.24, .44, .53, 1.8, .49, .89)
  building(1.53, .76, .85, 1.25, .7, .96)
  building(-1.16, .39, .66, .72, .35, .62)
  building(2.35, .49, .44, .56, .5, .84)
  for (let i = 0; i < 9; i++) box(white, [.64, .45 - i * .05, 1 + i * .053], [.34, .085, .082])
  for (const [x, y, z] of [[2.05, 2.78, .42], [1.77, 2.36, .31], [-1.27, 1.55, .62], [-2.1, 3.42, -1.5]]) {
    cylinder(dark, [x, y * .5, z], .02, y)
    for (let i = 0; i < 5; i++) cylinder(i % 2 ? white : orange, [x, y - i * .114, z], .031, .114)
    box(white, [x + .067, y - .37, z], [.18, .048, .05])
  }
  cylinder(dark, [1.3, 1.62, .85], .235, .11)
  k.piece('dome', white, [1.3, 1.67, .85], [.242, .218, .242])
  for (const x of [-1.35, 2.05]) {
    box(white, [x, .6, -.42], [.67, 1.2, .86])
    box(steel, [x, 1.18, -.42], [.51, .11, .83])
    box(orange, [x, 1.04, .02], [.54, .115, .055])
    pole(light, vec(x, 1.1, -.42), vec(x * 1.24, .05, .38), .104)
  }
  k.bake()
}

function observatory(layer, paint, index, field) {
  const halo = field ? group(layer, -.12, 2.02, -1.32) : group(layer, .36, 2.04, -.5)
  halo.rotation.set(-.12, field ? -.16 : -.38, -.12)
  const ring = stations[field ? [2, 0, 1][index] : index].ring
  const radius = ring.radius
  const shellAxis = group(halo)
  const taskAxis = group(halo)
  const focusAxis = group(halo)
  const armAxis = group(halo)
  shellAxis.rotation.z = ring.phase
  taskAxis.rotation.z = .035
  focusAxis.rotation.z = -.08
  armAxis.rotation.z = .16
  const arch = kit(shellAxis, paint)
  const taskLights = []
  const focusLights = []
  const band = (parent, r, tube, color, z, angle = 0, length = tau) => {
    const mesh = new T.Mesh(new T.TorusGeometry(r, tube, 8, Math.ceil(144 * length / tau), length),
      new T.MeshStandardMaterial({ color }))
    mesh.rotation.z = angle
    mesh.position.z = z
    mesh.receiveShadow = mesh.castShadow = true
    parent.add(mesh)
    return mesh
  }
  const shellBand = band(shellAxis, radius, .136, ring.shell, 0)
  const outerGuideBand = band(shellAxis, radius + .182, .018, ring.guide, -.14)
  const innerGuideBand = band(shellAxis, radius - .18, .018, light, .15)
  band(focusAxis, radius - .174, .036, glass, .012)
  band(taskAxis, radius + .162, .025, steel, -.13)
  band(taskAxis, radius + .032, .069, white, -.185)
  band(focusAxis, radius - .292, .014, steel, -.025)
  const segmentCount = 24
  for (let i = 0; i < segmentCount; i++) {
    const start = i * tau / segmentCount
    taskLights.push(band(taskAxis, radius - .17, .029, 0x005d64, .062,
      start, tau / segmentCount - .014).material)
    focusLights.push(band(focusAxis, radius - .29, .025, 0x28444b, .026,
      start, tau / segmentCount - .014).material)
  }
  for (let i = 0; i < 144; i++) {
    const a = i / 144 * tau
    const at = (r, z) => [r * cos(a), r * sin(a), z]
    const rot = [0, 0, a]
    const accent = i % 36 === 5 || i % 36 === 6
    arch.box(accent ? orange : (i % 12 === 0 ? steel : white), at(radius + .015, 0),
      [.244, (radius * tau / 144) * .982, .35], rot)
    if (i % 12 < 2) {
      arch.box(i % 12 === 0 ? white : light, at(radius + .021, .006), [.35, .087, .44], rot)
      arch.box(dark, at(radius + .037, .23), [.11, .048, .018], rot)
    } else {
      arch.box(i % 3 === 0 ? steel : light, at(radius + .083, .181), [.022, .065, .021], rot)
    }
    if (i % 3 === 0) arch.box(steel, at(radius - .125, 0), [.105, .019, .19], rot)
  }
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12
    const rot = [0, 0, a]
    const outer = vec((radius + .18) * cos(a), (radius + .18) * sin(a), -.12)
    const inner = vec((radius - .17) * cos(a), (radius - .17) * sin(a), .14)
    arch.pole(i % 3 === 0 ? orange : ring.guide, outer, inner, i % 3 === 0 ? .026 : .019)
    if (i % 3 === 0) arch.box(orange, [outer.x, outer.y, -.118], [.16, .045, .035], rot)
  }
  arch.bake()
  const arm = kit(armAxis, paint)
  arm.pole(steel, vec(radius + .03, 0, .02), vec(radius - .58, .01, .13), .041)
  arm.pole(dark, vec(radius - .58, .01, .13), vec(radius - .94, .01, -.12), .054)
  arm.cylinder(orange, [radius + .03, 0, .02], .082, .064, [Math.PI / 2, 0, 0])
  arm.cylinder(white, [radius - .58, .01, .13], .092, .06, [Math.PI / 2, 0, 0])
  arm.cylinder(orange, [radius - .94, .01, -.12], .07, .052, [Math.PI / 2, 0, 0])
  arm.box(orange, [radius - .99, .01, -.13], [.18, .075, .13], [0, 0, -.28])
  arm.box(white, [radius - .52, .075, .14], [.25, .11, .14], [0, 0, .34])
  arm.bake()
  let focusActive = false
  let focusRunning = false
  let taskValue = 0, focusRemaining = 0, night = false
  const setSegments = (segments, fraction, active, idle, glow = active) => {
    const amount = clamp(fraction, 0, 1) * segments.length
    segments.forEach((material, i) => {
      const level = clamp(amount - i, 0, 1)
      material.color.setHex(level ? active : idle)
      material.emissive.setHex(level ? glow : idle)
      material.emissiveIntensity = level ? .22 + level * .72 : night ? .15 : .08
    })
  }
  const repaintSegments = () => {
    setSegments(taskLights, taskValue, 0xcbb594, ring.taskIdle)
    setSegments(focusLights, focusActive ? focusRemaining : 0, focusRunning ? orange : 0x88afbb, ring.focusIdle)
  }
  return {
    progress(value, remaining, active, running) {
      taskValue = clamp(value, 0, 1)
      focusRemaining = clamp(remaining, 0, 1)
      focusActive = !!active
      focusRunning = !!running
      repaintSegments()
    },
    setNight(value) {
      night = !!value
      for (const material of [shellBand.material, outerGuideBand.material, innerGuideBand.material]) {
        material.emissive.setHex(material.color.getHex())
        material.emissiveIntensity = night ? .11 : 0
      }
      repaintSegments()
    },
    animate(time) {
      shellAxis.rotation.z = ring.phase + time * ring.drift
      taskAxis.rotation.z = .035 + time * .028
      focusAxis.rotation.z = -.08 - time * (focusRunning ? .19 : .032)
      armAxis.rotation.z = .16 + time * (focusActive ? .12 : .035)
    }
  }
}

function windmill(parent, paint, x, y, z, size) {
  const stand = group(parent, x, y, z)
  stand.scale.setScalar(size)
  stand.rotation.y = x < 0 ? .32 : -.53
  const tower = kit(stand, paint)
  tower.cylinder(white, [0, .74, 0], .046, 1.58)
  tower.cylinder(steel, [0, .21, 0], .07, .47)
  tower.cylinder(orange, [0, .45, 0], .071, .085)
  tower.box(white, [0, 1.55, -.05], [.174, .16, .32])
  tower.bake()
  const blades = group(stand, 0, 1.55, .128)
  const b = kit(blades, paint)
  for (let i = 0; i < 3; i++) {
    const a = tau * i / 3
    b.box(white, [.428 * cos(a), .428 * sin(a), 0], [.84, .073, .043], [0, 0, a])
    b.box(orange, [.812 * cos(a), .812 * sin(a), .004], [.068, .077, .05], [0, 0, a])
  }
  b.cylinder(orange, [0, 0, .05], .089, .137, [Math.PI / 2, 0, 0])
  b.bake()
  blades.rotation.z = x
  return blades
}

function railway(parent, paint, index) {
  const k = kit(parent, paint)
  const point = a => vec(3.98 * cos(a), .82 + .055 * cos(a * 2), 2.45 * sin(a) + .24 * sin(3 * a + index))
  for (let i = 0; i < 168; i++) {
    const a = i / 168 * tau
    const p = point(a), q = point(a + tau / 168)
    const mid = p.clone().lerp(q, .5)
    const rot = [0, -Math.atan2(q.z - p.z, q.x - p.x), 0]
    const length = p.distanceTo(q) * 1.08
    k.box(white, mid.toArray(), [length, .14, .38], rot)
    k.box(dark, [mid.x, mid.y + .075, mid.z], [length, .027, .262], rot)
    k.box(steel, [mid.x, mid.y - .086, mid.z], [length, .054, .28], rot)
    if (i % 6 === 0) {
      k.box(light, [p.x, p.y * .44, p.z], [.134, p.y, .2], rot)
      k.box(steel, [p.x, .047, p.z], [.22, .12, .266], rot)
      k.box(white, [p.x, p.y - .144, p.z], [.206, .096, .326], rot)
    }
  }
  k.bake()
  const cars = Array.from({ length: 5 }, (_, i) => {
    const car = group(parent)
    const c = kit(car, paint)
    c.box(dark, [0, .125, 0], [.481, .072, .204])
    c.box(orange, [0, .208, 0], [.487, .152, .237])
    c.box(orange, [0, .318, 0], [.475, .087, .232])
    c.box(dark, [0, .261, 0], [.457, .075, .24])
    c.box(white, [0, .37, 0], [.2, .022, .116])
    for (let j = 0; j < 4; j++) c.box(orange, [j * .115 - .171, .261, 0], [.016, .084, .246])
    if (!i) c.box(orange, [.23, .209, 0], [.116, .154, .234], [0, 0, -.38])
    c.bake()
    car.scale.set(1, 1.18, 1.1)
    return car
  })
  // Arc-length lookup keeps the carriages joined around the narrower bends.
  const curve = new T.CatmullRomCurve3(Array.from({ length: 128 }, (_, i) => point(tau * i / 128)), true)
  const length = curve.getLength()
  return distance => cars.forEach((car, i) => {
    const t = (1.02 - (distance - i * .525) / length % 1) % 1
    car.position.copy(curve.getPointAt(t))
    const tangent = curve.getTangentAt(t)
    car.rotation.y = Math.atan2(tangent.z, -tangent.x)
  })
}

export function makeIsland(index, field = false) {
  const root = new T.Group()
  const lab = group(root)
  const paint = pigment()
  paint.vertexColors = false // The kit supplies instance colors, not vertex colors.
  paint.side = T.FrontSide
  paint.flatShading = true
  const observatoryModel = observatory(lab, paint, index, field)
  const landscape = field ? buildField(root, index) : classic()
  function classic() {
    const base = group(root), land = group(root), rails = group(root)
    const height = terrain(land, base, paint, index)
    buildings(lab, paint)
    const train = railway(rails, paint, index)
    const mills = [[-3.24, -.36, .91], [3, -.55, 1.08], [3.56, -.13, .69]]
      .map(([x, z, s]) => windmill(land, paint, x, height(x, z) - .12, z, s))
    return {
      anchors: [[lab, vec(.36, 3.92, -.5)], [lab, vec(1.7, 1.4, 1)],
        [land, vec(-2.1, 1.16, .44)], [base, vec(1.8, -.74, 2.94)]],
      animate(time, spread) {
        base.position.y = -1.1 * spread
        rails.position.y = .87 * spread
        mills.forEach((m, i) => { m.rotation.z = i * 1.3 + time * (.7 + i * .09) })
        train(-4.8 + time * .44)
      }
    }
  }
  return {
    root, anchors: landscape.anchors,
    progress(value, remaining, active, running) {
      observatoryModel.progress(value, remaining, active, running)
    },
    animate(time, spread) {
      lab.position.y = (field ? 1.16 : 1.75) * spread
      landscape.animate(time, spread)
      observatoryModel.animate(time)
    },
    setNight(value) {
      observatoryModel.setNight(value)
    },
    dispose() {
      const materials = new Set(), geometries = new Set()
      root.traverse(mesh => {
        if (mesh.geometry) geometries.add(mesh.geometry)
        if (mesh.isReflector) mesh.dispose()
        else if (mesh.material) materials.add(mesh.material)
        if (mesh.isInstancedMesh) mesh.dispose()
      })
      geometries.forEach(g => g.dispose())
      materials.forEach(m => m.dispose())
    }
  }
}
