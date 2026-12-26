import * as T from 'three'
import { makeIsland } from './island.js'

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
export function createScene(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!gl) throw Error('WebGL 2 unavailable')
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-5, 5, 4, -4, .1, 60)
  const sun = new T.DirectionalLight(0xfff5df, 2.38)
  sun.position.set(-5, 9, 5)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 7, bottom: -5, near: .5, far: 26 })
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.normalBias = .012
  sun.shadow.bias = -.00024
  const sky = new T.HemisphereLight(0xf1faff, 0xb0cbd2, 1.73)
  const edge = new T.DirectionalLight(0xe9fbff, .83)
  edge.position.set(3, 4, -3)
  scene.add(sky, sun, edge)

  let spin = false, spread = false, index = -1, island, reduce = false
  let rotation = -.18, tilt = .45, zoom = 1, targetZoom = 1, open = 0, running = false
  let width, height, time = 0, last = 0, requested = false
  let yaw = rotation, pitch = tilt
  const touches = new Map()
  const pins = document.querySelector('.pins')
  const wires = pins.querySelector('svg')
  const points = [...pins.querySelectorAll('a')].map(label => {
    const wire = document.createElementNS(wires.namespaceURI, 'path')
    const end = document.createElementNS(wires.namespaceURI, 'circle')
    end.setAttribute('r', '4')
    wires.append(wire, end)
    return { label, wire, end }
  })
  const projected = new T.Vector3()
  function projectPins() {
    pins.hidden = !spread
    if (!spread) return
    island.anchors.forEach(([parent, location], i) => {
      const { label, wire, end } = points[i]
      projected.copy(location).applyMatrix4(parent.matrixWorld).project(camera)
      const x = (projected.x + 1) * width / 2, y = (1 - projected.y) * height / 2
      const left = label.offsetLeft + (i % 2 ? 0 : label.offsetWidth)
      const top = label.offsetTop + label.offsetHeight / 2
      wire.setAttribute('d', `M${left} ${top} H${(left + x) / 2} L${x} ${y}`)
      end.setAttribute('cx', x)
      end.setAttribute('cy', y)
    })
  }
  function request() {
    if (requested || document.hidden || gl.isContextLost()) return
    requested = true
    requestAnimationFrame(render)
  }
  function render(now) {
    requested = false
    if (!island || !width || !height || document.hidden) return
    const elapsed = Math.min(.09, (now - last) / 1000)
    if (!reduce && elapsed < 1 / 34 && !touches.size) return request()
    last = now
    const follow = reduce ? 1 : 1 - Math.exp(-elapsed * 9)
    if (!reduce) time += elapsed * (running ? 1.9 : 1)
    if (spin && !touches.size) yaw += elapsed * .22
    open += (Number(spread) - open) * follow
    zoom += (targetZoom - zoom) * follow
    rotation += (yaw - rotation) * follow
    tilt += (pitch - tilt) * follow
    const aspect = width / height
    const span = Math.max(10.22, (8.35 + open * 2.6) * aspect) / zoom
    const center = .99 + open * .38
    Object.assign(camera, { left: -span / 2, right: span / 2, top: span / 2 / aspect, bottom: -span / 2 / aspect })
    camera.position.set(0, center + 16 * Math.sin(tilt), 16 * Math.cos(tilt))
    camera.lookAt(0, center, 0)
    camera.updateProjectionMatrix()
    island.root.rotation.y = rotation
    island.root.position.y = Math.sin(time * .72) * .032
    island.animate(time, open)
    renderer.render(scene, camera)
    projectPins()
    canvas.dataset.ready = 'true'
    if (!reduce || spin) request()
  }
  new ResizeObserver(() => {
    width = canvas.clientWidth
    height = canvas.clientHeight
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    renderer.setSize(width, height, false)
    request()
  }).observe(canvas)
  document.addEventListener('visibilitychange', request)
  canvas.addEventListener('webglcontextrestored', request)
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, e)
  })
  const distance = () => {
    const [a, b] = touches.values()
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
  }
  canvas.addEventListener('pointermove', e => {
    const old = touches.get(e.pointerId)
    if (!old) return
    const before = touches.size === 2 ? distance() : 0
    touches.set(e.pointerId, e)
    if (before) targetZoom = clamp(targetZoom * distance() / before, .76, 1.48)
    else {
      yaw += (e.clientX - old.clientX) * .009
      pitch = clamp(pitch + (e.clientY - old.clientY) * .006, .19, .93)
    }
    request()
  })
  canvas.addEventListener('lostpointercapture', e => touches.delete(e.pointerId))
  canvas.addEventListener('wheel', e => {
    if (e.ctrlKey || window.innerWidth <= 900) return
    e.preventDefault()
    targetZoom = clamp(targetZoom * Math.exp(-e.deltaY * .001), .76, 1.48)
    request()
  }, { passive: false })
  function reset() {
    yaw = -.18
    pitch = .45
    targetZoom = 1
    spin = spread = false
    request()
  }
  return {
    reset,
    toggle(action) {
      if (action === 'spin') spin = !spin
      if (action === 'explode') {
        spread = !spread
        if (spread) targetZoom = 1
      }
      request()
    },
    state: () => ({ spin, explode: spread }),
    sync(settings, progress, focus) {
      if (index !== settings.scene) {
        const next = makeIsland(settings.scene)
        if (island) {
          scene.remove(island.root)
          island.dispose()
        }
        island = next
        index = settings.scene
        scene.add(island.root)
        reset()
        time = 0
      }
      reduce = settings.reduce
      if (reduce) spin = false
      sky.intensity = settings.dark ? 1.04 : 1.73
      sun.intensity = settings.dark ? 1.6 : 2.38
      running = focus
      island.progress(progress, running)
      request()
    }
  }
}
