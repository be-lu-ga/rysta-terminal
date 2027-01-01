import * as T from 'three'
import { esc, hydrate, icon } from './ui.js'
import { recordColor } from './engine/ribbon.js'
import { createSpecimen } from './engine/specimen.js'
import './specimen.css'

const parts = ['紧固件', '透明盖板', '光学环组', '晶体内芯', '信息基板', '金属背框']
const offsets = [4.8, 2.52, .69, -.69, -2.48, -4.8]
const { clamp, lerp, smoothstep } = T.MathUtils

export function inspectFile(dialog, row, index, { dark, reduce }) {
  const color = recordColor(row, index)
  const number = index + 1
  dialog.innerHTML = `
    <div class="specimen-bar">
      <button data-part="close" autofocus>${icon('ChevronLeft')}返回档案</button>
      <div><small>ARCHIVE / ${String(number).padStart(3, '0')}</small>
        <h2 id="specimen-title">${esc(row.text.split('\n', 1)[0])}</h2></div>
      <output aria-live="polite"></output>
    </div>
    <div class="specimen-stage">
      <canvas tabindex="0" aria-label="三维档案叶片。拖动或方向键旋转，滚轮、双指或加减键缩放，Home 复位"></canvas>
      <div class="specimen-labels">${parts.map((name, i) => `<span><b>0${i + 1}</b>${name}</span>`).join('')}</div>
    </div>
    <div class="specimen-tools">
      <small>拖动旋转　/　滚轮或双指缩放</small>
      <div><button data-part="explode">${icon('Layers')}拆解</button>
        <button data-part="assemble">${icon('PanelsTopLeft')}重组</button></div>
      <div><button data-part="out" aria-label="缩小">${icon('Minus')}</button>
        <button data-part="in" aria-label="放大">${icon('Plus')}</button>
        <button data-part="reset">${icon('RotateCcw')}复位</button></div>
    </div>`
  hydrate(dialog)
  dialog.style.setProperty('--file-ink', `#${new T.Color(color).getHexString()}`)
  const canvas = dialog.querySelector('canvas')
  const labels = dialog.querySelector('.specimen-labels')
  const output = dialog.querySelector('output')
  const button = part => dialog.querySelector(`[data-part="${part}"]`)
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-5, 5, 4, -4, .1, 60)
  camera.position.z = 20
  const key = new T.DirectionalLight(0xfff5e7, 2.45)
  const rim = new T.DirectionalLight(0xe4f4ff, 1.65)
  key.position.set(-5, 7, 5)
  rim.position.set(4, 3, -5)
  const model = createSpecimen({ color, number, dark })
  scene.add(model.root, new T.HemisphereLight(0xf5faff, 0xafb5c2, 2.1), key, rim)

  let width, height, portrait, frame, last, progress = 0, target = 0
  let yaw = 0, tilt = 0, zoom = 1
  function draw() {
    const t = smoothstep(progress, 0, 1)
    const rx = lerp(-.28, portrait ? -1.16 : -.34, t)
    const ry = lerp(-.43, portrait ? -.26 : -1.14, t)
    model.root.rotation.set(rx + tilt, ry + yaw, -.055 * (1 - t))
    const scale = Math.min(width / lerp(6.6, portrait ? 6.9 : 13.4, t),
      height / lerp(4.9, portrait ? 13.6 : 6.5, t)) * zoom
    camera.right = width / (2 * scale)
    camera.top = height / (2 * scale)
    camera.left = -camera.right
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    labels.hidden = t < 1 || yaw !== 0 || tilt !== 0 || zoom !== 1
    model.layers.forEach((layer, i) => {
      layer.position.z = offsets[i] * smoothstep(progress, i * .034, .83 + i * .034)
      if (labels.hidden) return
      const v = layer.position.clone().applyEuler(model.root.rotation)
      const pos = (portrait ? height : width) / 2 + (portrait ? -v.y : v.x) * scale
      labels.children[i].style.setProperty('--pos', `${pos}px`)
    })
    renderer.render(scene, camera)
    const state = progress !== target ? 'moving' : target ? 'exploded' : 'assembled'
    if (dialog.dataset.state !== state) {
      dialog.dataset.state = state
      output.textContent = state === 'moving' ? (target ? '拆解中' : '重组中') : target ? '已拆解 · 06' : '已组装'
    }
  }
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    portrait = height > width
    labels.classList.toggle('portrait', portrait)
    renderer.setDrawingBufferSize(width, height, Math.min(2, devicePixelRatio))
    draw()
  }
  function advance(now) {
    const dt = clamp(now - last, 0, 65) / 910
    last = now
    progress = reduce ? target : clamp(progress + (target ? dt : -dt), 0, 1)
    draw()
    frame = progress === target ? 0 : requestAnimationFrame(advance)
  }
  function separate(value) {
    target = value
    button('explode').setAttribute('aria-pressed', !!target)
    button('assemble').setAttribute('aria-pressed', !target)
    if (!frame) advance(performance.now())
  }
  function reset() {
    yaw = tilt = 0
    zoom = 1
    draw()
  }
  function magnify(factor) {
    zoom = clamp(zoom * factor, .55, 3)
    draw()
  }
  const actions = { explode: () => separate(1), assemble: () => separate(0), reset,
    in: () => magnify(1.2), out: () => magnify(1 / 1.2), close: () => dialog.close() }
  for (const [part, action] of Object.entries(actions)) button(part).onclick = action
  const fingers = new Map()
  const distance = () => {
    const [a, b] = fingers.values()
    return Math.max(8, Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY))
  }
  canvas.onpointerdown = e => {
    if (e.button !== 0 || fingers.size >= 2) return
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, e)
  }
  // A native fling after a drag can consume the next tap on the tools. Claim the gesture.
  canvas.addEventListener('touchmove', e => {
    if (fingers.size && e.cancelable) e.preventDefault()
  }, { passive: false })
  canvas.onlostpointercapture = e => fingers.delete(e.pointerId)
  canvas.onpointermove = e => {
    const old = fingers.get(e.pointerId)
    if (!old) return
    const gap = fingers.size === 2 && distance()
    fingers.set(e.pointerId, e)
    if (gap) return magnify(distance() / gap)
    yaw += (e.clientX - old.clientX) * .011
    tilt += (e.clientY - old.clientY) * .011
    draw()
  }
  canvas.onwheel = e => {
    if (e.ctrlKey || e.metaKey) return
    e.preventDefault()
    magnify(Math.exp(-clamp(e.deltaY, -180, 180) * .002))
  }
  dialog.onkeydown = e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'ArrowLeft') yaw -= .15
    else if (e.key === 'ArrowRight') yaw += .15
    else if (e.key === 'ArrowUp') tilt -= .15
    else if (e.key === 'ArrowDown') tilt += .15
    else if (e.key === '+' || e.key === '=') return actions.in()
    else if (e.key === '-') return actions.out()
    else if (e.key === 'Home' || e.key === '0') return reset()
    else return
    e.preventDefault()
    draw()
  }
  const observer = new ResizeObserver(resize)
  dialog.onclose = () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    model.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    dialog.onkeydown = dialog.onclose = null
    delete dialog.dataset.state
    dialog.replaceChildren()
  }
  dialog.showModal()
  observer.observe(canvas)
  resize()
  last = performance.now()
  separate(0)
}
