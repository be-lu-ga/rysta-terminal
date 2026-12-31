import * as T from 'three'

const tau = Math.PI * 2
const corners = [[-2.12, 1.22], [2.12, 1.22], [-2.12, -1.22], [2.12, -1.22]]

function outline(x, y, cut) {
  return new T.Shape([[-x + cut, -y], [x - cut, -y], [x, -y + cut], [x, y - cut],
    [x - cut, y], [-x + cut, y], [-x, y - cut], [-x, -y + cut]].map(([u, v]) => new T.Vector2(u, v)))
}

function relief(shape, depth, bevel = .006, curveSegments = 12) {
  return new T.ExtrudeGeometry(shape, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments })
}

// The traces and the index are printed on the substrate, underneath the optical assembly.
function printBoard(color, number, dark) {
  const canvas = document.createElement('canvas')
  canvas.width = 1320
  canvas.height = 780
  const ctx = canvas.getContext('2d')
  const ink = dark ? '#e3e9ec' : '#24333b'
  const accent = `#${new T.Color(color).getHexString()}`
  ctx.fillStyle = dark ? '#29343c' : '#e5e7e4'
  ctx.fillRect(0, 0, 1320, 780)
  ctx.translate(510, 390)
  ctx.lineWidth = 3
  for (let i = 0; i < 48; i++) {
    const major = i % 4 === 0
    ctx.strokeStyle = major ? accent : ink + '60'
    ctx.beginPath()
    ctx.moveTo(130, 0)
    ctx.lineTo(246, 0)
    ctx.lineTo(270, 24)
    ctx.lineTo(major ? 336 : 304, 24)
    ctx.stroke()
    ctx.fillStyle = ctx.strokeStyle
    ctx.fillRect(major ? 331 : 300, 19, 10, 10)
    ctx.rotate(tau / 48)
  }
  ctx.fillStyle = accent
  ctx.fillRect(394, -288, 75, 14)
  ctx.fillStyle = ink
  ctx.font = 'bold 28px monospace'
  ctx.fillText('RYSTA / ARC', 392, -219)
  ctx.font = 'bold 96px monospace'
  ctx.fillText(String(number).padStart(3, '0'), 387, -116, 288)
  ctx.fillRect(394, -78, 290, 3)
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 3 ? ink + '80' : accent
    ctx.fillRect(394, -38 + i * 21, 95 + (i * 109 + number) % 180, 6)
  }
  ctx.fillStyle = ink
  for (let x = 394; x < 680; x += 10) ctx.fillRect(x, 180, 2 + (x + number) % 7, 100)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function createSpecimen({ color, number, dark }) {
  const root = new T.Group()
  const layers = Array.from({ length: 6 }, () => new T.Group())
  const [hardware, cover, optics, core, board, carrier] = layers
  root.add(...layers)
  const metal = (color, metalness = .48) => new T.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: .13, metalness, roughness: .32
  })
  const silver = metal(0xe6ebed), steel = metal(0x8898a1), graphite = metal(0x33434c)
  const enamel = metal(color, .22)
  const map = printBoard(color, number, dark)
  function place(parent, geometry, material, x, y, z) {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  function repeat(parent, geometry, material, poses) {
    const mesh = new T.InstancedMesh(geometry, material, poses.length)
    const matrix = new T.Matrix4()
    poses.forEach(([x, y, z, turn = 0], i) => mesh.setMatrixAt(i, matrix.makeRotationZ(turn).setPosition(x, y, z)))
    parent.add(mesh)
  }
  const disc = (r, h) => new T.CylinderGeometry(r, r, h, 64).rotateX(Math.PI / 2)
  const box = (w, h, d) => new T.BoxGeometry(w, h, d)
  const holes = outline(2.365, 1.465, .21)
  for (const [x, y] of corners) holes.holes.push(new T.Path().absarc(x, y, .053, 0, tau))
  const atCorners = z => corners.map(([x, y], i) => [x, y, z, .56 + i * 1.3])
  repeat(hardware, disc(.046, .17), graphite, atCorners(.047))
  repeat(hardware, disc(.099, .04), silver, atCorners(.156))
  repeat(hardware, box(.122, .022, .004), graphite, atCorners(.177))

  const glass = new T.MeshPhysicalMaterial({
    color: 0xc6dfeb, transparent: true, depthWrite: false, side: T.DoubleSide,
    opacity: .13, roughness: .16, clearcoat: .85, clearcoatRoughness: .09
  })
  place(cover, relief(holes, .026), glass, 0, 0, .104)
  const seal = outline(2.326, 1.426, .182)
  seal.holes.push(outline(2.311, 1.411, .172))
  place(cover, relief(seal, .003, .001), dark ? silver : steel, 0, 0, .137)
  repeat(cover, new T.TorusGeometry(.107, .012, 8, 36), graphite, atCorners(.127))
  repeat(cover, box(.012, .13, .009), steel, Array.from({ length: 7 }, (_, i) => [-1.99, .3 - .1 * i, .134, -.44]))

  // Open races let the crystal show through the nested rings.
  for (const [radius, width, finish] of [[.94, .047, silver], [.82, .056, enamel], [.69, .022, graphite]]) {
    const race = new T.Shape().absarc(0, 0, radius, 0, tau)
    race.holes.push(new T.Path().absarc(0, 0, radius - width, 0, tau))
    place(optics, relief(race, .034, .004, 48), finish, -.5, 0, .055)
  }
  repeat(optics, box(.06, .015, .018), graphite, Array.from({ length: 60 }, (_, i) => {
    const a = tau * i / 60
    return [-.5 + .858 * Math.cos(a), .858 * Math.sin(a), .086, a]
  }))
  repeat(optics, box(.29, .046, .028), steel, Array.from({ length: 3 }, (_, i) => {
    const a = tau * (i / 3 + .25)
    return [-.5 + .803 * Math.cos(a), .803 * Math.sin(a), .071, a]
  }))

  place(core, disc(.628, .046), graphite, -.5, 0, -.017)
  place(core, new T.TorusGeometry(.58, .025, 12, 72), silver, -.5, 0, .007)
  // Compress the lens without flattening the reflections across its facets.
  const crystal = new T.IcosahedronGeometry(.54, 1)
  crystal.computeVertexNormals()
  const { position } = crystal.attributes
  for (let i = 0; i < position.count; i++) position.setZ(i, position.getZ(i) * .079)
  place(core, crystal, new T.MeshPhysicalMaterial({
    color, emissive: color, emissiveIntensity: .21, roughness: .14, clearcoat: 1
  }), -.5, 0, .007)

  place(board, relief(outline(2.25, 1.35, .084), .033), dark ? graphite : silver, 0, 0, -.087)
  place(board, new T.PlaneGeometry(4.4, 2.6), new T.MeshBasicMaterial({ map }), 0, 0, -.046)
  repeat(board, box(.123, .043, .014), enamel, Array.from({ length: 13 }, (_, i) => [-2.12, .84 - i * .14, -.038]))

  place(carrier, relief(outline(2.38, 1.48, .22), .036, .02), steel, 0, 0, -.14)
  const rim = outline(2.385, 1.485, .217)
  rim.holes.push(outline(2.29, 1.39, .134))
  place(carrier, relief(rim, .174, .015), silver, 0, 0, -.094)
  repeat(carrier, box(.052, .72, .025), graphite, Array.from({ length: 12 }, (_, i) => [1 + .09 * i, -.53, -.16, -.22]))
  place(carrier, disc(.78, .021), graphite, -.5, 0, -.16)
  place(carrier, new T.TorusGeometry(.65, .021, 10, 72), enamel, -.5, 0, -.171)

  function dispose() {
    const materials = new Set()
    root.traverse(mesh => {
      if (!mesh.isMesh) return
      if (mesh.isInstancedMesh) mesh.dispose()
      mesh.geometry.dispose()
      materials.add(mesh.material)
    })
    materials.forEach(material => material.dispose())
    map.dispose()
  }
  return { root, layers, dispose }
}
