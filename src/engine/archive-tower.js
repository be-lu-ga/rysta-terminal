import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import modelUrl from './archive.glb.gz?url'
import { printCard } from './archive-print.js'
import { decks, createDrive, bayAngle, bayFor, rowFor, pageFor } from './archive-motion.js'
import { smooth } from '../vendor/yhmx/kinetics.js'

const rad = T.MathUtils.degToRad

function machinedSteel(pointer) {
  const metal = new T.MeshStandardMaterial({ vertexColors: true, metalness: .78, roughness: .31 })
  metal.onBeforeCompile = shader => {
    shader.uniforms.pointer = { value: pointer }
    shader.fragmentShader = 'uniform vec3 pointer;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', `
        // The turned edges catch two narrow strip lights. The dark slot between
        // them stays visible as the carriage slides across the field.
        vec3 ray = reflect(vec3(0., 0., -1.), normal);
        float panel = ray.x + .14 * ray.y - .055 * vViewPosition.x;
        float strip = 1. - smoothstep(.025, .22, abs(panel + .56));
        float edge = 1. - smoothstep(.015, .12, abs(panel - .73));
        float sheen = .18 + .46 * smoothstep(-.65, .85, ray.y) + .28 * smoothstep(-.28, .25, panel);
        float rim = pow(1. - abs(normal.z), 3.);
        vec3 light = vec3(.94, .97, 1.) * (sheen + 1.25 * strip + .84 * edge);
        outgoingLight += diffuseColor.rgb * light + .12 * rim;
        vec2 delta = pointer.xy + vViewPosition.xy;
        float spot = pointer.z * (1. - smoothstep(.0, 1.65, length(delta)));
        outgoingLight += vec3(.75,.89,1.) * spot * (.035 + .32 * smoothstep(.7, 1., dot(ray, normalize(vec3(delta, 1.)))));
        vec3 excess = max(outgoingLight - .70, 0.);
        outgoingLight = min(outgoingLight, .70) + excess / (1. + 3.5 * excess);
        #include <opaque_fragment>
      `)
  }
  return metal
}

function contactShadow(base) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  const shade = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (const [stop, alpha] of [[0, .42], [.75, .36], [.81, .19], [.9, .05], [1, 0]]) {
    shade.addColorStop(stop, `rgba(15, 22, 28, ${alpha})`)
  }
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, 256, 256)
  const shadow = new T.Mesh(new T.PlaneGeometry(7.6, 7.6),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false }))
  shadow.rotation.x = -Math.PI / 2
  shadow.raycast = () => {}
  base.add(shadow)
}

async function geometry() {
  const response = await fetch(modelUrl)
  if (!response.ok) throw Error('无法加载档案塔')
  const bytes = await response.arrayBuffer()
  const buffer = new Uint8Array(bytes)[0] === 0x1f
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : bytes
  const { scene } = await new GLTFLoader().parseAsync(buffer, '')
  return Object.fromEntries(scene.children.map(mesh => [mesh.name, mesh.geometry]))
}

function display(parent, w, h, x, y, z, width = 256, height = 64, paper = false) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = paper ? new T.MeshLambertMaterial({ map, emissiveMap: map, color: 0xe4e4e4 })
    : new T.MeshBasicMaterial({ map })
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), material)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  let last
  function label(text, color = '#182027') {
    if (last === text + color) return
    last = text + color
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = color
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = '#eef3f6'
    ctx.font = `bold ${Math.round(height * .77)}px Consolas, monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, width / 2, height * .52, width * .95)
    map.needsUpdate = true
  }
  return { mesh, map, canvas, label }
}

export async function createTower(camera, lens) {
  const parts = await geometry()
  const root = new T.Group(), body = new T.Group(), base = new T.Group()
  root.add(body)
  body.add(base)
  body.rotation.x = Math.atan(6.45 / 16)
  base.position.y = -2.55
  const pointer = new T.Vector3()
  const metal = machinedSteel(pointer)
  contactShadow(base)
  function part(name, parent, y = 0, z = 0) {
    const mesh = new T.Mesh(parts[name], metal)
    mesh.position.set(0, y, z)
    parent.add(mesh)
    return mesh
  }
  const frame = part('tower', base)
  const dial = part('dial', base, 5.507)
  const counter = display(base, .54, .166, 0, 5.888, 0)
  counter.mesh.rotation.x = -Math.PI / 2
  const marker = new T.Group()
  marker.rotation.y = rad(12)
  base.add(marker)
  const pageLabel = display(marker, .89, .164, 0, .542, 3.26)
  const bays = []
  const wheels = decks.map(({ count, height, radius }, level) => {
    const rotor = part(`rotor${level}`, base, height)
    const plaque = new T.Group()
    plaque.rotation.y = rad(6 - 9 * level)
    base.add(plaque)
    const band = display(plaque, 1.16, .158, 0, height - .078, radius + .292, 384)
    for (let i = 0; i < count; i++) {
      const mount = new T.Group()
      mount.rotation.y = rad(bayAngle(level, i))
      rotor.add(mount)
      part(`track${level}`, mount)
      const rail = part(`rail${level}`, mount)
      const pocket = part('pocket', mount, .083, radius)
      const hinge = new T.Group()
      hinge.position.y = .051
      hinge.rotation.x = rad(-5)
      pocket.add(hinge)
      const leaf = part('stock', hinge, .644)
      const face = display(leaf, 1.63, 1.069, 0, 0, .048, 768, 512, true)
      const tab = display(leaf, .572, .153, -.45, .589, .054)
      const back = display(leaf, .67, .183, 0, .025, -.059)
      back.mesh.rotation.y = Math.PI
      pocket.userData.bay = bays.length
      bays.push({ rail, pocket, leaf, face, tab, back, radius })
    }
    return { rotor, band }
  })
  const ray = new T.Raycaster()
  const point = new T.Vector3(), turnToCamera = new T.Quaternion()
  const poses = new Float32Array(20 * 16)
  let drive, previous, busy = false
  function hit(x, y) {
    ray.setFromCamera({ x, y }, camera)
    const first = ray.intersectObject(base).find(({ object }) => object.parent.visible && object.visible)
    if (!first) return
    let obj = first.object
    if (obj === dial || obj === counter.mesh || obj === pageLabel.mesh ||
      (obj === frame && base.worldToLocal(first.point).y >= 5.56)) {
      if (previous?.records.length > 20) return { page: true }
      return
    }
    if (busy) return
    while (obj) {
      const slot = obj.userData.bay
      if (slot !== undefined) {
        const { row, leaf } = bays[slot]
        if (leaf.visible) return { slot, row }
        return
      }
      obj = obj.parent
    }
  }
  function update(wall, dt, reduce, time) {
    const { selected, records, offset, height, cell, scale, targetPage } = wall
    if (wall.light) pointer.set((wall.light.x - wall.width / 2) / scale, (height / 2 - wall.light.y) / scale, 1)
    else pointer.z = 0
    if (previous !== wall) {
      drive = createDrive()
      previous = wall
    }
    const total = pageFor(records.length - 1) + 1
    const { active, draw, lift, read, moving, page, turn } = drive.update(selected, targetPage, dt, reduce)
    busy = moving
    const zoom = lens.update('library', dt, reduce, draw, 0, 0)
    root.position.set(0, 0, 0)
    root.quaternion.identity()
    root.scale.setScalar(1)
    if (zoom) lens.apply(root)
    const room = cell.y - cell.height / 2
    const retreat = offset ? read : 0
    root.scale.multiplyScalar(T.MathUtils.lerp(1, T.MathUtils.clamp(room / (7.6 * scale), .01, 1), retreat))
    root.position.y += T.MathUtils.lerp(offset, (height - room) / 2, retreat) / scale
    root.position.z = -16
    body.rotation.y = reduce || moving || selected >= 0 ? 0 : .025 * Math.sin(time * .6)
    dial.rotation.y = turn * Math.PI / 3
    const digits = `${String(page + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`
    counter.label(digits)
    pageLabel.label(digits, '#363750')
    wheels.forEach(({ rotor, band }, i) => {
      rotor.rotation.y = rad(drive.angles[i])
      const { start } = decks[i]
      const first = i === 2 ? 10 + page * 10 : start
      const prefix = records[first]?.text.match(/^(基础|EDA|SoC)\s+\d+\s*｜/i)?.[1]
      band.label(`0${i + 1} / ${prefix === '基础' ? 'CORE' : prefix || ['TOP', 'MID', 'BASE'][i]}`)
    })
    let probe = -1
    const picked = bayFor(active)
    bays.forEach((bay, slot) => {
      const { leaf, pocket, rail, radius, face, tab, back } = bay
      const row = rowFor(slot, drive.pages[slot - 10])
      const item = records[row]
      const amount = slot === picked ? draw : 0
      pocket.position.z = radius + 1.1 * amount
      rail.position.z = .55 * amount
      leaf.position.set(0, .644 + (slot === picked ? lift * .78 : 0), 0)
      leaf.scale.setScalar(1)
      leaf.quaternion.identity()
      leaf.visible = !!item
      if (!item) {
        bay.item = null
        bay.row = -1
        return
      }
      if (item !== bay.item || row !== bay.row) {
        printCard(face.canvas, item, row + 1)
        face.map.needsUpdate = true
        const serial = `F.${String(row + 1).padStart(3, '0')}`
        tab.label(serial)
        back.label(serial)
        bay.item = item
        bay.row = row
      }
      const over = row === wall.hover
      if (over) probe = slot
      face.mesh.material.emissive.setScalar(over ? .73 : .46)
      tab.mesh.material.color.setHex(over ? 0xb4abff : 0xffffff)
    })
    root.updateMatrixWorld(true)
    bays.forEach(({ leaf }, slot) => {
      point.setFromMatrixPosition(leaf.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
      poses[slot * 16 + 12] = point.x
      poses[slot * 16 + 13] = point.y
    })
    // Move the printed stock out of its tilted pocket into the reader's screen plane.
    // Keeping the flight on the leaf also runs it backwards after the DOM reader closes.
    if (picked >= 0 && read) {
      const { leaf } = bays[picked]
      const unit = scale * root.scale.x
      const target = point.set(0, (height / 2 - cell.y) / scale, -9).applyMatrix4(camera.matrixWorld)
      leaf.position.lerp(leaf.parent.worldToLocal(target), read)
      leaf.parent.getWorldQuaternion(turnToCamera).invert().multiply(camera.quaternion)
      leaf.quaternion.slerp(turnToCamera, read)
      leaf.scale.lerp(point.set(cell.width / (1.696 * unit), cell.height / (1.142 * unit), 1), read)
      leaf.visible = leaf.visible && read < 1
    }
    if (wall.reader) {
      const visible = active === selected ? smooth((read - .68) / .32) : 0
      wall.reader.style.opacity = visible
      wall.reader.style.pointerEvents = visible === 1 ? '' : 'none'
      if (active === selected) {
        const x = poses[picked * 16 + 12] * scale, y = -poses[picked * 16 + 13] * scale
        const dx = x * (1 - read), dy = (height / 2 + y - cell.y) * (1 - read)
        const sx = T.MathUtils.lerp(1.696 * scale * root.scale.x / cell.width, 1, read)
        const sy = T.MathUtils.lerp(1.142 * scale * root.scale.x / cell.height, 1, read)
        wall.reader.style.transform = `translate(${dx}px,${dy}px) scale(${sx},${sy})`
        wall.marker.style.transform = `translate(${x}px,${y}px)`
      } else wall.marker.removeAttribute('style')
    }
    return { phase: 'archive', moving: moving || !reduce, settled: true, probe,
      card: moving ? 'moving' : selected < 0 ? 'closed' : 'open' }
  }
  return { root, update, hit, poses, rowAt: i => bays[i].row, project: i => [
    .5 + poses[i * 16 + 12] / (2 * camera.right), .5 - poses[i * 16 + 13] / (2 * camera.top)
  ] }
}
