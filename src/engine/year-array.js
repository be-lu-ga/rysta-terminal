import * as T from 'three'
import { brushedMetal } from './surface.js'

const { smoothstep, degToRad } = T.MathUtils
const rack = new T.Quaternion().setFromEuler(new T.Euler(degToRad(28), degToRad(-54), 0))
  .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), degToRad(2)))
const flat = new T.Quaternion()
const wrap = (n, size) => n - size * Math.round(n / size)
const bell = n => Math.exp(-.5 * n * n)
const distance = (a, b) => Math.hypot(wrap(a.lane - b.lane, 6) * 3, wrap(a.row - b.row, 64))
const slot = (day, origin) => wrap(day.lane - origin.lane, 6) * 64 + wrap(day.row - origin.row, 64)

// Each lane holds two months. Wrap the rails outside the lens, never duplicate a date.
function cell(day) {
  const month = Number(day.date.slice(5, 7)) - 1
  return { ...day, heightRatio: day.rise, month, lane: Math.floor(month / 2), row: month % 2 * 32 + Number(day.date.slice(-2)), open: 0 }
}

function rackMetal(night) {
  const metal = brushedMetal(new T.Vector3(), { value: 0 }, { value: .48 })
  metal.depthWrite = true
  metal.roughness = .4
  // The next fin shades the face; diffuse light still travels through the frosted lip.
  const brush = metal.onBeforeCompile
  metal.onBeforeCompile = shader => {
    brush(shader)
    shader.uniforms.night = night
    shader.fragmentShader = 'uniform float night;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float crown = step(0.4999, platePoint.y);
      float depth = smoothstep(49.0, 62.0, vViewPosition.z);
      float lipLight = exp(-max(0.0, 0.5 - platePoint.y) * 18.0);
      float panel = 0.5 + 0.5 * cos(0.32 * vViewPosition.x + 0.22 * vViewPosition.y);
      float satin = 1.0 - 1.9 * platePoint.z * platePoint.z;
      float slot = (0.09 + 0.36 * lipLight) * (0.52 + 0.4 * panel);
      float exposure = mix(slot, (0.56 + 0.44 * panel) * satin, crown);
      float focus = smoothstep(0.1, 0.9, sweep);
      outgoingLight *= mix(exposure * (1.0 - 0.34 * night), 0.88, focus);
      outgoingLight = mix(outgoingLight, vec3(1.12, 0.96, 0.82) * outgoingLight.g, smoothstep(0.0, 0.32, sweep));
      // A thin polished cut catches the light; the face below it transmits the next slot.
      float rimDistance = 0.5 - max(abs(platePoint.x), abs(platePoint.z));
      float bevel = crown * (1.0 - smoothstep(0.0, max(fwidth(rimDistance), 0.016), rimDistance));
      float glint = pow(0.5 + 0.5 * cos(vViewPosition.x * 0.68 - vViewPosition.y * 0.39), 4.0);
      outgoingLight += vec3(1.0, 0.95, 0.87) * bevel * (0.13 + 0.42 * glint) * (1.0 - depth);
      outgoingLight += vec3(0.11, 0.067, 0.037) * (1.0 - crown) * lipLight * (panel + focus);
      outgoingLight += mix(vec3(0.13, 0.084, 0.053), vec3(0.013, 0.008, 0.005), night) * (0.44 + 0.56 * lipLight);
      vec3 mist = mix(vec3(0.84, 0.80, 0.75), vec3(0.013, 0.014, 0.015), night);
      outgoingLight = mix(outgoingLight, mist, 0.55 * depth);
      outgoingLight *= mix(vec3(1.03, 0.94, 0.835), vec3(1.0), night);
      diffuseColor.a = mix(0.71 + 0.16 * lipLight, 0.98, max(crown, focus));
      #include <opaque_fragment>
    `)
  }
  return metal
}

export function createYearArray(canvas, detail, linkPlate) {
  const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'low-power' })
  if (!gl) throw Error('WebGL 2 unavailable')
  const renderer = new T.WebGLRenderer({ canvas, context: gl })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(30, 1, 1, 100)
  camera.position.z = 54
  const light = new T.DirectionalLight(0xffefdf, 2.1)
  light.position.set(-10, 14, 7)
  scene.add(light, new T.HemisphereLight(0xfff8ef, 0xb79a82, 1.15))

  const geometry = new T.BoxGeometry()
  const reflection = new T.InstancedBufferAttribute(new Float32Array(366), 1)
  geometry.setAttribute('ledgerLight', reflection)
  const night = { value: 0 }
  const plates = new T.InstancedMesh(geometry, rackMetal(night), 366)
  const inlays = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 366 * 5)
  for (const mesh of [plates, inlays]) {
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
  }
  const fin = new T.Object3D(), target = new T.Vector3(), mark = new T.Matrix4()
  const color = new T.Color(), ink = new T.Color(), copper = new T.Color()
  const ray = new T.Raycaster(), pointer = new T.Vector2()
  let cells = [], source, center, selected, reading, hover, metric, dark, reduce, tracking
  let lane = 0, row = 0, pixel = 0, frame = 0, last = 0, time = 0, change = -Infinity
  let previous, monthStart = -Infinity, direction = 1
  let visible = true

  function request() {
    if (visible && !frame) frame = requestAnimationFrame(draw)
  }

  const aperture = canvas.parentElement
  function resize() {
    const width = canvas.clientWidth, height = canvas.clientHeight
    if (!width || !height) return
    const box = aperture.getBoundingClientRect()
    const { left, top } = canvas.getBoundingClientRect()
    const x = box.left - left, y = box.top - top
    canvas.style.setProperty('--west', x + 'px')
    canvas.style.setProperty('--east', x + box.width + 'px')
    canvas.style.setProperty('--north', y + 'px')
    canvas.style.setProperty('--south', y + box.height + 'px')
    // Keep the optical axis on the reading area even with asymmetric controls.
    pixel = Math.min(1 / 45, 26 / width, 26 / (.62 * width + 1.6 * box.height))
    camera.setViewOffset(width, height, (width - box.width) / 2 - x, (height - box.height) / 2 - y, width, height)
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(pixel * height / (2 * camera.position.z)))
    camera.updateProjectionMatrix()
    renderer.setDrawingBufferSize(width, height, Math.min(2, devicePixelRatio))
    request()
  }

  function draw(now) {
    frame = 0
    if (!visible || !pixel || !center || gl.isContextLost()) return
    if (!reduce && now - last < 1000 / 60 - 1) return request()
    const dt = Math.min(.08, (now - last) / 1000)
    last = now
    const idle = !selected && !tracking && !reduce
    if (idle && !reading) time += dt
    const follow = reduce ? 1 : 1 - Math.exp(-dt * 9)
    lane = wrap(lane + wrap(center.lane - lane, 6) * follow, 6)
    row = wrap(row + wrap(center.row - row, 64) * follow, 64)
    const crest = 10 * Math.sin(time * .42)
    const age = (now - change) / 1000
    const elapsed = (now - monthStart) / 1000
    if (reduce || elapsed >= .68) previous = null
    // There is one reading position: return the previous plate before extracting another.
    if (reading && reading !== selected) {
      reading.open = reduce ? 0 : Math.max(0, reading.open - dt * 3.4)
      if (!reading.open) reading = null
    }
    reading ??= selected
    if (selected && reading === selected) {
      reading.open = reduce ? 1 : Math.min(1, reading.open + dt * 1.9)
      reading.width = detail.offsetWidth
      reading.height = detail.offsetHeight
    }
    if (selected) detail.style.setProperty('--print', reading === selected ? smoothstep(reading.open, .8, 1) : 0)
    const clearance = reading ? smoothstep(reading.open, 0, .54) : 0
    const sweep = previous ? Math.sin(Math.PI * Math.max(0, elapsed) / .68) : 0
    const zoom = 1 + .12 * clearance - .055 * sweep
    if (camera.zoom !== zoom) {
      camera.zoom = zoom
      camera.updateProjectionMatrix()
    }
    let moving = previous || Math.abs(wrap(center.lane - lane, 6)) > .001 || Math.abs(wrap(center.row - row, 64)) > .01 ||
      (reading && reading.open < 1)
    camera.updateMatrixWorld()
    let count = 0
    const focus = reading || hover || center
    for (const [i, day] of cells.entries()) {
      const x = wrap(day.lane - lane, 6), z = wrap(day.row - row, 64)
      const glow = bell(distance(day, focus) / .74)
      const lift = smoothstep(day.open, .06, .58), turn = smoothstep(day.open, .38, 1)
      const wave = z - crest + x * .85
      const drift = .025 * Math.sin(.79 * time + z * .3 - x * .45)
      const patrol = bell(wave / 6) - .23 * bell((wave - 8) / 4.5)
      const retreat = clearance && day !== reading ? bell(distance(day, reading) / 3) * clearance : 0
      const delay = (day.lane * 3 + day.row) * .006
      const seat = reduce ? 0 : Math.sin(Math.PI * smoothstep(age - delay, 0, .5))
      // Turn each row in place, exchanging its markings at the crest of the wave.
      const phase = previous ? smoothstep(elapsed - .32 * smoothstep(direction * (z + x), -16, 16), 0, .36) : 1
      const flip = phase < 1 ? Math.sin(Math.PI * phase) : 0
      const from = previous?.[i] ?? day
      const face = phase < .5 ? from : day
      day.heightRatio = T.MathUtils.lerp(day.heightRatio, source[i].rise, follow)
      if (Math.abs(day.heightRatio - source[i].rise) > .001) moving = true
      const rise = T.MathUtils.lerp(from.heightRatio, day.heightRatio, phase)
      // Most of the wave travels in the light, not in the measured height.
      const relief = rise * .68
      const top = drift + .09 * patrol - .18 + relief - retreat * 1.1 + lift * 4 - clearance * 1.35 + seat * 1.5 + flip * 1.1
      const spread = retreat && retreat * Math.sign(wrap(day.row - reading.row, 64))
      fin.scale.set(5, 3.7 + relief, .31)
      fin.position.set(x * 5.2, top - fin.scale.y / 2, -z * .69 - spread * 1.4).applyQuaternion(rack)
      fin.quaternion.copy(rack)
      fin.rotateX(.06 * drift + .16 * spread + .22 * seat + .32 * direction * flip + .06 * direction * sweep)
      if (day.open) {
        const depth = 21
        const unit = pixel * (1 - depth / camera.position.z) / zoom
        fin.position.lerp(target.set(0, 0, depth), turn)
        fin.quaternion.slerp(flat, turn)
        fin.scale.lerp(target.set((day.width + 6) * unit, (day.height + 6) * unit, .09), turn)
      }
      fin.updateMatrix()
      plates.setMatrixAt(i, fin.matrix)
      if (day === focus) {
        target.set(0, .5 * (1 - turn), 0).applyMatrix4(fin.matrix).project(camera)
        const r = canvas.getBoundingClientRect()
        linkPlate(day.date, r.left + (1 + target.x) * r.width / 2, r.top + (1 - target.y) * r.height / 2,
          turn * (day.width || 0) / 2, day.open > 0)
      }
      const match = metric === 'count' || face.kinds.includes(metric)
      const inMonth = day.month === center.month
      color.setHex(dark ? (inMonth ? 0xcaa88b : 0x967759) : 0xf1d6bb)
      const monthLight = inMonth ? 1 : .64
      color.multiplyScalar((.8 + .36 * patrol + .42 * rise) * monthLight * (face.disabled ? .42 : match ? 1 : .46))
      color.lerp(copper, .38 * retreat)
      color.lerp(ink.setHex(dark ? 0x49392e : 0xf2ece8), turn)
      plates.setColorAt(i, color)
      reflection.setX(i, Math.max((tracking ? .86 : .48) * glow, .24 * seat, .38 * lift * (1 - turn), .4 * flip))
      for (let j = 0; j < face.kinds.length; j++) {
        if (!match || (metric !== 'count' && metric !== face.kinds[j])) continue
        mark.makeScale(.044, .028, .74).setPosition(-.418 + j * .058, .488, 0)
        inlays.setMatrixAt(count, mark.premultiply(fin.matrix))
        inlays.setColorAt(count++, copper)
      }
    }
    plates.count = cells.length
    inlays.count = count
    reflection.needsUpdate = true
    for (const mesh of [plates, inlays]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    plates.boundingSphere = null
    renderer.render(scene, camera)
    if (!canvas.hasAttribute('data-ready')) canvas.dataset.ready = ''
    if (idle || (!reduce && (age < 1 || moving))) request()
  }

  const size = new ResizeObserver(resize)
  size.observe(canvas)
  size.observe(aperture)
  size.observe(detail)
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    request()
  })
  visibility.observe(canvas)
  resize()

  return {
    request,
    update(next, aim, date, lit, key, settings, active) {
      tracking = active
      dark = settings.dark
      night.value = Number(dark)
      reduce = settings.reduce
      metric = key
      if (source !== next) {
        if (source && source[0].date !== next[0].date) change = performance.now()
        source = next
        cells = next.map(cell)
        reading = null
        previous = null
        center = null
      }
      const nextCenter = cells.find(day => day.date === aim)
      if (!center || center.month !== nextCenter.month) {
        if (center && !reduce) {
          const slots = new Map(cells.map(day => [slot(day, center), day]))
          previous = cells.map(day => slots.get(slot(day, nextCenter)))
          direction = Math.sign(nextCenter.month - center.month)
          monthStart = performance.now()
        }
        lane = nextCenter.lane
        row = nextCenter.row
      }
      center = nextCenter
      selected = cells.find(day => day.date === date)
      hover = cells.find(day => day.date === lit)
      copper.setHex(dark ? 0xe2965b : 0x8c4714)
      renderer.setClearColor(dark ? 0x121113 : 0x807265)
      request()
    },
    hit(event) {
      if (!last) return
      const rect = canvas.getBoundingClientRect()
      pointer.set(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height)
      ray.setFromCamera(pointer, camera)
      return ray.intersectObject(plates, false)[0]?.instanceId
    },
    dispose() {
      cancelAnimationFrame(frame)
      visibility.disconnect()
      size.disconnect()
      detail.style.removeProperty('--print')
      for (const mesh of [plates, inlays]) {
        mesh.dispose()
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      renderer.dispose()
      if (!gl.isContextLost()) renderer.forceContextLoss()
    }
  }
}
