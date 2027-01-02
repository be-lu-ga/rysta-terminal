import * as T from 'three'
import { makeIsland } from './island.js'
import { frameStation, frameRibbon } from './engine/camera.js'
import { createRibbon, formFor } from './engine/ribbon.js'
import { createPlate } from './engine/plate.js'
import { smooth, Spring } from './vendor/yhmx/kinetics.js'

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
export function createScene(canvas, onPick, onHover, projectRows, readyToRead) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!gl) throw Error('WebGL 2 unavailable')
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-5, 5, 4, -4, .1, 60)
  scene.add(camera)
  const sheet = document.querySelector('#cassette')
  const specimen = document.querySelector('#specimen')
  const ribbon = createRibbon(camera, sheet)
  const { lens } = ribbon
  const plate = createPlate(canvas, ribbon, camera)
  let tower, loadingTower
  function loadTower() {
    loadingTower ??= import('./engine/archive-tower.js').then(({ createTower }) => createTower(camera, lens))
      .then(model => {
        tower = model
        tower.root.visible = false
        camera.add(tower.root)
        request()
      }).catch(() => {
        loadingTower = null
        request()
      })
  }
  const controls = document.querySelector('.lens-controls')
  const scaleLabel = document.querySelector('#magnification')
  const blueprintButton = controls.querySelector('[data-act=blueprint]')
  const loupeButton = controls.querySelector('[data-act=loupe]')
  let stage = canvas.parentElement
  const reveal = new Spring(0, 3.5, 1)
  let view = 'home', night = false, press, longPress, lastProbe = -1, preview = false
  const sun = new T.DirectionalLight(0xfff2df, 2.366)
  sun.position.set(-12.7, 13.4, 6.2)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 7, bottom: -5, near: .5, far: 26 })
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.normalBias = .012
  sun.shadow.bias = -.00024
  const sky = new T.HemisphereLight(0xeaf4ff, 0x929da8, 1.335)
  const edge = new T.DirectionalLight(0xdcecff, .581)
  edge.position.set(9, 8, -8)
  scene.add(sky, sun, edge)

  let spin = false, spread = false, index = -1, island, reduce = false, field, active = false
  let rotation = -.18, tilt = .45, zoom = 1, targetZoom = 1, open = 0, running = false
  let width, height, overviewWidth, overviewHeight, gutter, time = 0, ribbonTime = 0, last = 0, requested = false
  let intro = 0, completedAt = -Infinity, passage, wall
  let yaw = rotation, pitch = tilt
  let taskProgress = 0
  let focusProgress = { remaining: 0, active: false, running: false }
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
    pins.hidden = !spread || view !== 'home'
    if (pins.hidden) return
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
    if (!active || requested || document.hidden || gl.isContextLost()) return
    requested = true
    requestAnimationFrame(render)
  }
  function skipIntro() {
    if (intro === 1) return false
    intro = 1
    request()
    return true
  }
  function stationFrame(aspect, elapsed, follow) {
    if (!island) {
      island = makeIsland(index, field)
      island.setNight(night)
      island.progress(taskProgress, focusProgress.remaining, focusProgress.active, focusProgress.running)
      scene.add(island.root)
    }
    if (!reduce) time += elapsed * (running ? 1.9 : 1)
    if (spin && !touches.size) yaw += elapsed * .22
    open += (Number(spread) - open) * follow
    zoom += (targetZoom - zoom) * follow
    rotation += (yaw - rotation) * follow
    tilt += (pitch - tilt) * follow
    const assembling = 1 - smooth(intro)
    const separation = open + (1 - open) * .78 * assembling
    island.root.rotation.y = rotation - assembling * .46
    island.root.position.y = Math.sin(time * .72) * .032 - .26 * assembling
    island.animate(time, separation)
    return frameStation({ tilt, zoom: zoom * (1 - .19 * assembling), open: separation, aspect, field })
  }
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.75)
    const w = canvas.clientWidth, h = canvas.clientHeight
    overviewWidth = passage || wall ? w : stage.clientWidth
    if (!canvas.dataset.reader) overviewHeight = h
    gutter = passage || wall ? 0 : (overviewWidth - w) / 2 - canvas.offsetLeft
    if (w === width && h === height && ratio === renderer.getPixelRatio()) return
    width = w
    height = h
    renderer.setDrawingBufferSize(w, h, ratio)
  }
  // The wall and the main stage have different centres. Project the same metal
  // into viewport space while it travels, then hand it back to the local canvas.
  function stageFrame(next) {
    const box = canvas.getBoundingClientRect()
    const span = next ? frameRibbon(box.width / box.height, {
      turbine: Number(next === 'focus'), helix: Number(next === 'expenses'), archive: 0
    }).span : camera.right * 2
    return { x: box.left + box.width / 2, y: box.top + box.height / 2, scale: box.width / span }
  }
  function endPassage() {
    if (!passage) return
    passage = null
    delete document.body.dataset.indexFold
    canvas.style.opacity = ''
    ribbon.root.position.set(0, 0, -16)
    if (wall) wall.layer.removeAttribute('style')
    resize()
  }
  function finishPassage() {
    if (!passage) return
    ribbon.advance(formFor(view), 0, true)
    endPassage()
    request()
  }
  window.addEventListener('resize', finishPassage)
  window.addEventListener('scroll', () => {
    if (passage && scrollY !== passage.scroll) finishPassage()
  })
  canvas.addEventListener('webglcontextlost', endPassage)
  function staggerRails() {
    if (reduce || innerWidth <= 900) return
    const { top, bottom } = canvas.getBoundingClientRect()
    const source = document.querySelector('#panel .slip.active')?.getBoundingClientRect()
    const origin = source ? source.top + source.height / 2 : (top + bottom) / 2
    const rows = []
    for (const row of document.querySelectorAll('#panel .slip')) {
      const box = row.getBoundingClientRect()
      if (box.bottom < 0 || box.top >= innerHeight) continue
      const offset = clamp((box.top + box.height / 2 - origin) / (bottom - top), -1, 1)
      const across = source && Math.abs(source.left - box.left) > innerWidth / 2
      const delay = source ? 72 * Math.abs(offset) + (across ? 32 : 0) : 90 * Math.min(1, Math.abs(offset) * 2)
      rows.push([row, Math.round(delay), Math.round(offset * 22)])
    }
    for (const [row, delay, dy] of rows) {
      row.style.setProperty('--yield-delay', `${delay}ms`)
      row.style.setProperty('--yield-y', `${dy}px`)
    }
  }
  const panel = document.querySelector('#panel')
  let transfer
  function clearTransfer() {
    if (!transfer) return
    transfer.row.classList.remove('transferring')
    transfer.cover.remove()
    transfer = null
  }
  function startTransfer(row, rect, box) {
    // The original row stays in its scrollport. Its inert face can cross either clipping edge.
    const cover = row.cloneNode(true)
    cover.className = 'transfer-face'
    cover.inert = true
    cover.removeAttribute('data-row')
    cover.removeAttribute('data-id')
    for (const button of cover.querySelectorAll('[data-act]')) button.removeAttribute('data-act')
    const { width, height } = rect
    Object.assign(cover.style, { left: `${rect.left + width / 2}px`, top: `${rect.top + height / 2}px`,
      width: `${width}px`, height: `${height}px` })
    const center = box.top + box.height / 2
    transfer = { row, cover, width, height, center, x: rect.left + width / 2 - innerWidth / 2,
      y: rect.top + height / 2 - center }
    row.classList.add('transferring')
    document.body.append(cover)
  }
  window.addEventListener('resize', clearTransfer)
  function render(now) {
    requested = false
    if (!active || index < 0 || !width || !height || document.hidden || specimen.open || gl.isContextLost()) return
    const elapsed = clamp((now - last) / 1000, 0, .09)
    const interval = canvas.dataset.card === 'moving' || lens.moving || reveal.moving || ribbon.switching ? 1 / 70 : 1 / 34
    if (!reduce && elapsed < interval && !touches.size && intro === 1 && canvas.dataset.fold !== 'moving') return request()
    const firstFrame = !last
    if (reduce) intro = 1
    else if (!firstFrame && intro < 1) intro = Math.min(1, intro + elapsed / .92)
    last = now
    const follow = reduce ? 1 : 1 - Math.exp(-elapsed * 9)
    const home = view === 'home'
    const form = formFor(view)
    const weights = home ? null : ribbon.advance(form, elapsed, reduce || firstFrame)
    if (passage && ribbon.foldProgress === 1) endPassage()
    const reading = ribbon.advancePickup(elapsed, reduce)
    // A hover preview keeps its trigger. A pinned sheet owns the gutters until the fin docks.
    const pinned = !preview && reading.slot >= 0
    const reader = !pinned || innerWidth > 900 ? '' : innerWidth >= 568 && innerHeight < 540 ? 'side' : 'below'
    reveal.target = Number((innerWidth > 900 && lens.target > 1) || (pinned && !sheet.hidden && !sheet.classList.contains('returning')))
    const progress = reduce ? reveal.snap() : reveal.step(elapsed)
    const magnified = lens.target > 1 || (canvas.classList.contains('magnified') && progress > .015)
    const readingWide = pinned && !magnified
    if (canvas.classList.contains('magnified') !== magnified || canvas.classList.contains('reading') !== readingWide ||
      (canvas.dataset.reader || '') !== reader) {
      if (!wall && (magnified || readingWide) && !canvas.matches('.magnified, .reading')) staggerRails()
      canvas.classList.toggle('magnified', magnified)
      canvas.classList.toggle('reading', readingWide)
      if (reader) canvas.dataset.reader = reader
      else delete canvas.dataset.reader
      resize()
      if (reader) canvas.scrollIntoView({ block: 'nearest' })
    }
    const aspect = overviewWidth / height
    // Fit the model in the exposed region, keeping the card and its tabs in the same projection.
    const cardX = reader === 'side' ? (width - sheet.offsetWidth) / 2 - 14 : 0
    const cardY = reader === 'below' ? (height - sheet.offsetHeight) / 2 - 4 : 0
    const modelWidth = cardX ? width + (2 * cardX - width) * progress : overviewWidth
    const modelHeight = reader ? overviewHeight + ((2 * cardY || height) - overviewHeight) * progress : height
    const pose = home ? stationFrame(aspect, elapsed, follow) : frameRibbon(modelWidth / modelHeight, weights)
    const dial = view === 'focus' && weights.turbine > .975 && intro > .8
    if (canvas.dataset.dial !== String(dial)) canvas.dataset.dial = String(dial)
    // Reclaim the gutters without applying a second zoom when the canvas widens.
    const { span, center } = pose
    let half = wall ? width / (2 * wall.scale) : span / 2 * width / modelWidth
    if (passage) {
      const { from, to, frame } = passage
      const t = ribbon.foldProgress
      frame.x = T.MathUtils.lerp(from.x, to.x, t)
      frame.y = T.MathUtils.lerp(from.y, to.y, t)
      // Long strips swing beyond both silhouettes halfway through the turn.
      frame.scale = T.MathUtils.lerp(from.scale, to.scale, t) * (1 - .32 * t * (1 - t))
      half = width / (2 * frame.scale)
      ribbon.root.position.set((frame.x - width / 2) / frame.scale, (height / 2 - frame.y) / frame.scale, -16)
      if (wall) {
        const style = wall.layer.style
        style.visibility = 'visible'
        style.opacity = smooth((t - .58) / .2)
        // Only the reader travels with the metal. The title index fades in at its final position.
        style.setProperty('--passage', `translate(${frame.x - to.x}px, ${frame.y - to.y}px) scale(${frame.scale / wall.scale})`)
      }
    }
    Object.assign(camera, { left: -half, right: half, top: half * height / width, bottom: -half * height / width })
    camera.position.set(0, center + 16 * Math.sin(pose.tilt), 16 * Math.cos(pose.tilt))
    camera.lookAt(0, center, 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    if (island) island.root.visible = home
    const arrival = passage ? ribbon.foldProgress : 1
    const pending = wall && !tower && loadingTower
    const archive = wall && tower
    ribbon.root.visible = !home && !wall
    if (tower) tower.root.visible = !!archive
    if (archive) canvas.dataset.archive = 'tower'
    else if (pending) canvas.dataset.archive = 'loading'
    else if (wall) canvas.dataset.archive = 'list'
    else delete canvas.dataset.archive
    if (passage) {
      canvas.style.opacity = smooth((arrival - .12) / .65)
    }
    let animate = !reduce || spin
    if (!home) {
      if (!reduce) ribbonTime += elapsed
      const finishAge = (now - completedAt) / 1000
      const focus = { ...focusProgress, finished: finishAge < 2.4, finishAge }
      // In the single-column layout, finish centering only after the task has left the ring.
      const pan = view === 'tasks' && readingWide ? .2 * reading.prepare + .8 * reading.face : progress
      const shift = gutter * (1 - pan)
      const approach = preview ? 0 : readingWide && width > overviewWidth ? progress : 1
      const pressed = !press?.survey && press?.plate?.row >= 0 ? press.plate.slot : -1
      const { phase, moving, settled, card, probe } = archive ? tower.update(wall, elapsed, reduce, ribbonTime)
        : wall ? { phase: 'archive', moving: false, settled: !pending, card: wall.reader ? 'open' : 'closed', probe: -1 }
        : ribbon.update({ time: ribbonTime, dt: elapsed, reduce,
        width, height, night, focus, intro, weights, shift, reading, approach, pressed, pinned, transfer, wall, outgoingSlot: passage?.outgoingSlot,
        reader: reader && { cardX, cardY, modelWidth, modelHeight } })
      if (wall) {
        if (archive && passage) {
          tower.root.position.x += ribbon.root.position.x
          tower.root.position.y += ribbon.root.position.y
        }
        if (wall.reader && stage.classList.contains('inspecting')) loupeButton.click()
      }
      if (transfer) {
        const { cover, x, y, center, width: w, height: h } = transfer
        const t = reading.face
        cover.hidden = reading.print === 1
        if (!cover.hidden) Object.assign(cover.style, {
          left: `${innerWidth / 2 + x * (1 - t)}px`, top: `${center + y * (1 - t)}px`,
          width: `${w + (sheet.offsetWidth - w) * t}px`, height: `${h + (sheet.offsetHeight - h) * t}px`,
          opacity: 1 - reading.print
        })
        if (card === 'closed') clearTransfer()
      }
      if (reading.print > 0 && reading.print < 1) sheet.style.setProperty('--print', reading.print)
      const fold = settled && !passage ? 'done' : 'moving'
      if (canvas.dataset.fold !== fold) canvas.dataset.fold = fold
      if (canvas.dataset.card !== card) canvas.dataset.card = card
      if (card !== 'moving' || !reading.print) readyToRead(card)
      const scale = lens.scale.toFixed(2)
      if (canvas.dataset.zoom !== scale) {
        canvas.dataset.zoom = scale
        scaleLabel.textContent = `${Math.round(lens.scale * 100)}%`
      }
      const visible = intro === 1 && !passage && settled && card === 'closed' && (!wall || !!tower)
      if (probe >= 0) lastProbe = probe
      if (controls.hidden !== !visible) controls.hidden = !visible
      const scanning = !passage && plate.draw(view, width, height, night, reduce, now, visible, probe, wall, archive ? tower : ribbon)
      projectRows(visible && !wall ? ribbon.anchor : null)
      if (canvas.dataset.phase !== phase) canvas.dataset.phase = phase
      const standby = view === 'focus' && phase !== 'running' && phase !== 'finished'
      if (settled && intro === 1 && !moving && (standby || card === 'open')) animate = false
      if (wall) animate = !!passage || moving
      if (reveal.moving || (scanning && !reduce)) animate = true
    }
    renderer.render(scene, camera)
    plate.magnify(width, height, !passage && !controls.hidden && stage.classList.contains('inspecting'))
    if (firstFrame || intro < 1 || canvas.dataset.intro !== 'done') {
      canvas.dataset.intro = intro < 1 ? 'assembling' : 'done'
      canvas.style.opacity = intro < 1 ? smooth(intro / .42) : ''
    }
    projectPins()
    if (canvas.dataset.form !== form) canvas.dataset.form = form
    if (!canvas.dataset.ready) {
      canvas.dataset.resources = JSON.stringify(renderer.info.memory)
      canvas.dataset.ready = 'true'
    }
    const idle = String(!animate)
    if (canvas.dataset.idle !== idle) canvas.dataset.idle = idle
    if (animate) request()
  }
  new ResizeObserver(() => {
    resize()
    request()
  }).observe(canvas)
  window.addEventListener('resize', request)
  specimen.addEventListener('close', request)
  document.addEventListener('visibilitychange', () => document.hidden ? cancelGesture() : request())
  window.addEventListener('blur', cancelGesture)
  canvas.addEventListener('webglcontextlost', cancelGesture)
  canvas.addEventListener('webglcontextrestored', request)
  function position(x, y) {
    const r = canvas.getBoundingClientRect()
    return [(x - r.x) / r.width * 2 - 1, 1 - (y - r.y) / r.height * 2]
  }
  function zoomPoint(x, y) {
    const [u, v] = position(x, y)
    return [u, wall ? v - 2 * wall.offset / height : v]
  }
  let pickX = 0, pickY = 0
  function hit(e) {
    if (view === 'home' || canvas.dataset.fold !== 'done' || canvas.dataset.intro !== 'done' || !canvas.dataset.ready) return null
    if (wall) return wall.hit(e)
    if (e.type === 'pointermove' && canvas.dataset.card === 'moving') return null
    const [x, y] = position(e.clientX, e.clientY)
    // A rising plate can expose a different record under a nearly stationary pointer.
    const steady = canvas.dataset.card === 'open' && Math.hypot(e.clientX - pickX, e.clientY - pickY) < 4
    const over = ribbon.hit(x, y, e.pointerType === 'mouse' && (e.type === 'pointerdown' || steady))
    if (e.type === 'pointermove') {
      if (!steady) {
        pickX = e.clientX
        pickY = e.clientY
      }
      if (view === 'focus') ribbon.hover(-1, -1, x, y)
      else ribbon.hover(over?.row ?? -1, over?.slot, x, y)
    }
    return over
  }
  function canZoom() {
    return active && (!wall || !!tower) && view !== 'focus' && canvas.dataset.fold === 'done' &&
      canvas.dataset.intro === 'done' && canvas.dataset.card === 'closed'
  }
  function zoomBy(...args) {
    if (!canZoom()) return
    press = null
    onHover(-1)
    ribbon.hover(-1)
    canvas.classList.remove('pickable')
    lens.zoomBy(...args)
    controls.querySelector('[data-act=zoom-in]').disabled = lens.target >= 2.8
    controls.querySelector('[data-act=zoom-out]').disabled = lens.target <= 1
    request()
  }
  function inspectAt(e) {
    const [x, y] = position(e.clientX, e.clientY)
    plate.point((x + 1) / 2, (1 - y) / 2)
    if (!stage.classList.contains('inspecting')) return false
    request()
    return true
  }
  function hoverRotor(slot) {
    if (view !== 'focus' || canvas.dataset.hoverSlot === String(slot)) return
    canvas.dataset.hoverSlot = String(slot)
    const { hour, minutes } = ribbon.hoverRotor(slot)
    const label = document.querySelector('#figure-preview')
    document.querySelector('#figure-stat').hidden = slot >= 0
    label.hidden = slot < 0
    if (slot >= 0) {
      const time = h => `${String(h).padStart(2, '0')}:00`
      label.textContent = `${time(hour)} 至 ${time(hour + 1)} · ${minutes} 分钟`
    }
  }
  function survey(x, y) {
    if (!canZoom()) return
    if (x === undefined && lastProbe >= 0) {
      const [u, v] = (wall && tower ? tower : ribbon).project(lastProbe)
      if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
        x = u * width
        y = v * height
      }
    }
    plate.scan(x ?? width / 2, y ?? height / 2 - (wall?.offset || 0))
    request()
    if (reduce) setTimeout(request, 1720)
  }
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 || touches.size >= 2) return
    const skipped = skipIntro()
    canvas.setPointerCapture(e.pointerId)
    if (inspectAt(e)) return
    touches.set(e.pointerId, e)
    // Snapshot before the panel loses focus and clears the hover.
    press = touches.size === 1 && !skipped && view !== 'focus' ? { start: e, plate: hit(e) } : null
    request()
    clearTimeout(longPress)
    if (press && canZoom()) longPress = setTimeout(() => {
      if (press?.start !== e || !canZoom()) return
      press.survey = true
      const box = canvas.getBoundingClientRect()
      survey(e.clientX - box.left, e.clientY - box.top)
    }, 470)
  })
  const pair = () => {
    const [a, b] = touches.values()
    return {
      gap: Math.max(8, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
      center: zoomPoint((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2)
    }
  }
  canvas.addEventListener('pointermove', e => {
    if (inspectAt(e) || press?.survey) return
    const old = touches.get(e.pointerId)
    if (!old) {
      if (wall || e.pointerType !== 'mouse') return
      const over = hit(e)
      if (view === 'focus') {
        hoverRotor(over?.slot ?? -1)
        request()
        return
      }
      canvas.classList.toggle('pickable', !!over && over.row >= 0)
      onHover(over?.row ?? -1)
      if (reduce) request()
      return
    }
    if (press && Math.hypot(e.clientX - press.start.clientX, e.clientY - press.start.clientY) > 6) press = null
    const before = touches.size === 2 ? pair() : null
    if (view !== 'home') {
      if (press || !canZoom()) return
      if (before) {
        touches.set(e.pointerId, e)
        const after = pair()
        zoomBy(after.gap / before.gap, ...before.center, ...after.center, true)
      } else if (lens.target > 1) {
        touches.set(e.pointerId, e)
        zoomBy(1, 0, 0, (e.clientX - old.clientX) * 2 / width, (old.clientY - e.clientY) * 2 / height, true)
      } else if (!reduce) {
        onHover(-1)
        ribbon.hover(-1)
        lens.aim((old.clientX - e.clientX) * 4 / width, (e.clientY - old.clientY) * 4 / height)
      }
      return
    }
    touches.set(e.pointerId, e)
    if (before) targetZoom = clamp(targetZoom * pair().gap / before.gap, .76, 1.48)
    else {
      yaw += (e.clientX - old.clientX) * .009
      pitch = clamp(pitch + (e.clientY - old.clientY) * .006, .19, .93)
    }
    request()
  })
  canvas.addEventListener('pointerup', e => {
    clearTimeout(longPress)
    if (press && !press.survey && press.start.pointerId === e.pointerId &&
        Math.hypot(e.clientX - press.start.clientX, e.clientY - press.start.clientY) <= 6) {
      if (wall) wall.pick(press.plate)
      else onPick(press.plate)
    }
    press = null
  })
  canvas.addEventListener('pointerleave', () => {
    if (!stage.classList.contains('inspecting')) plate.point(.5, .5)
    onHover(-1)
    ribbon.hover(-1)
    hoverRotor(-1)
    canvas.classList.remove('pickable')
    if (reduce || view === 'focus') request()
  })
  function cancelGesture(e) {
    clearTimeout(longPress)
    press = null
    if (e?.pointerId !== undefined) {
      if (!touches.delete(e.pointerId) || touches.size) return
    } else {
      touches.clear()
      onHover(-1)
      hoverRotor(-1)
      canvas.classList.remove('pickable')
    }
    ribbon.hover(-1)
    request()
  }
  canvas.addEventListener('pointercancel', cancelGesture)
  canvas.addEventListener('lostpointercapture', cancelGesture)
  canvas.addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey || !e.deltaY || touches.size) return
    if (canZoom()) {
      if (window.innerWidth <= 900 && lens.target === 1 && e.deltaY > 0) return
      e.preventDefault()
      const pixels = e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? height : 1)
      zoomBy(Math.exp(-clamp(pixels, -180, 180) * .0022), ...zoomPoint(e.clientX, e.clientY))
      return
    }
    if (view !== 'home' || window.innerWidth <= 900) return
    e.preventDefault()
    skipIntro()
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
  function setProgress(progress, focus = {}) {
    taskProgress = clamp(Number(progress) || 0, 0, 1)
    const remaining = typeof focus === 'number' ? focus : focus.remaining
    const previous = focusProgress
    focusProgress = {
      remaining: clamp(Number(remaining) || 0, 0, 1),
      active: typeof focus === 'number' ? !!focus : !!focus.active,
      running: typeof focus === 'number' ? !!focus : !!focus.running
    }
    if (focusProgress.active) completedAt = -Infinity
    canvas.dataset.taskProgress = taskProgress.toFixed(6)
    canvas.dataset.focusProgress = focusProgress.remaining.toFixed(6)
    canvas.dataset.focusActive = String(focusProgress.active)
    canvas.dataset.focusRunning = String(focusProgress.running)
    island?.progress(taskProgress, focusProgress.remaining, focusProgress.active, focusProgress.running)
    if (view === 'focus' && (previous.active !== focusProgress.active || previous.running !== focusProgress.running ||
      previous.remaining !== focusProgress.remaining)) request()
  }
  return {
    skipIntro, zoomBy, request,
    survey() {
      if (stage.classList.contains('inspecting')) this.loupe()
      survey()
    },
    zoomed: () => lens.target > 1,
    loupe() {
      press = null
      const enabled = stage.classList.toggle('inspecting')
      loupeButton.setAttribute('aria-pressed', enabled)
      plate.point(.5, .5 - (wall?.offset || 0) / height)
      request()
    },
    blueprint() {
      if (controls.hidden) return
      blueprintButton.setAttribute('aria-pressed', stage.classList.toggle('blueprint'))
      request()
    },
    reset() { skipIntro(); reset() },
    complete() {
      completedAt = performance.now()
      request()
      // Reduced motion has no continuous frames to retire the finish indicator.
      setTimeout(request, 2450)
    },
    setRows(rows, filter, transition, activity) {
      clearTransfer()
      press = null
      hoverRotor(-1)
      ribbon.setRows(rows, view, filter, transition, activity)
      request()
    },
    refreshRows() {
      projectRows(view === 'home' || canvas.dataset.card !== 'closed' || canvas.dataset.fold !== 'done' || canvas.dataset.intro !== 'done'
        ? null : ribbon.anchor)
    },
    select(row, slot, hovering = false) {
      // Start the return at the action time, even after a pause in rendering.
      if (canvas.dataset.card === 'open') last = performance.now()
      if (row >= 0) {
        finishPassage()
        skipIntro()
        preview = hovering
      }
      if (row >= 0 && stage.classList.contains('inspecting')) this.loupe()
      let source
      const activeRow = panel.querySelector('.slip.active')
      if (row >= 0 && activeRow !== transfer?.row) clearTransfer()
      if (row >= 0 && activeRow && innerWidth > 900 && !canvas.classList.contains('magnified')) {
        const slip = activeRow.getBoundingClientRect()
        const box = canvas.getBoundingClientRect()
        if (box.height && !reduce && !hovering && !transfer && canvas.dataset.fold === 'done' && !canvas.classList.contains('reading') &&
          canvas.dataset.card !== 'open') startTransfer(activeRow, slip, box)
        if (view === 'tasks' && box.height) {
          const unit = 2 * camera.top / box.height
          source = {
            side: slip.left + slip.width / 2 < innerWidth / 2 ? -1 : 1,
            edge: overviewWidth * unit / 2,
            y: (box.top + box.height / 2 - slip.top - slip.height / 2) * unit,
            single: stage.offsetLeft === 0
          }
        }
      }
      ribbon.select(row, slot, source)
      request()
    },
    hover(row) { ribbon.hover(row); request() },
    pull(value) { ribbon.pull(value); request() },
    indexOrigin(toIndex) {
      if (passage) return passage.frame
      if ((toIndex || wall) && active && width && canvas.dataset.ready) return stageFrame()
    },
    setView(next, origin, libraryWall) {
      const outgoingSlot = wall?.cell?.slot ?? passage?.outgoingSlot
      const previous = wall
      endPassage()
      wall = libraryWall?.attach(plate.layers, controls)
      if (view !== next || previous !== wall) {
        clearTransfer()
        hoverRotor(-1)
        lastProbe = -1
        clearTimeout(longPress)
        press = null
        touches.clear()
        const stationChange = !origin && (next === 'home' || view === 'home' || view === 'library' || next === 'library')
        ribbon.reset(stationChange)
        reveal.snap(0)
        delete canvas.dataset.card
        if (stationChange) {
          delete canvas.dataset.ready
          delete canvas.dataset.form
          delete canvas.dataset.fold
          canvas.style.opacity = ''
          intro = reduce || next === 'home' || wall ? 1 : 0
          if (next !== 'home') ribbon.advance(formFor(next), 0, true)
        } else skipIntro()
        pins.hidden = true
        renderer.shadowMap.enabled = next === 'home'
        controls.hidden = true
        if (stage.classList.contains('inspecting')) this.loupe()
        stage = canvas.parentElement
        stage.classList.toggle('blueprint', blueprintButton.getAttribute('aria-pressed') === 'true')
        plate.point(.5, .5)
        controls.classList.toggle('fixed', next === 'focus')
        controls.querySelector('[data-act=zoom-in]').disabled = false
        controls.querySelector('[data-act=zoom-out]').disabled = true
        canvas.classList.remove('pickable')
        if (canvas.matches('.magnified, .reading')) {
          canvas.classList.remove('magnified', 'reading')
          delete canvas.dataset.reader
          resize()
        }
      }
      view = next
      active = next !== 'home'
      if (wall) {
        loadTower()
        ribbon.setRows([], next)
        wall.hit = e => {
          if (passage || !wall.records.length || !tower) return
          return tower.hit(...position(e.clientX, e.clientY))
        }
      }
      if (origin) {
        const to = wall ? libraryWall.frame() : stageFrame(next)
        passage = { from: origin, to, frame: { ...origin }, scroll: scrollY, outgoingSlot }
        if (wall) wall.layer.style.visibility = 'hidden'
        document.body.dataset.indexFold = next
        canvas.dataset.fold = 'moving'
        canvas.style.opacity = ''
        last = performance.now()
      }
      if (active) resize()
      request()
    },
    toggle(action) {
      skipIntro()
      if (action === 'spin') spin = !spin
      if (action === 'explode') {
        spread = !spread
        if (spread) targetZoom = 1
      }
      request()
    },
    state: () => ({ spin, explode: spread }),
    sync(settings, progress, focus = {}) {
      const useField = settings.field !== false
      if (index !== settings.scene || field !== useField) {
        if (index >= 0) skipIntro()
        if (view === 'home') delete canvas.dataset.ready
        if (island) {
          scene.remove(island.root)
          island.dispose()
          island = undefined
        }
        index = settings.scene
        field = useField
        canvas.dataset.landscape = field ? 'field' : 'classic'
        reset()
        time = 0
      }
      reduce = settings.reduce
      night = settings.dark
      if (reduce) spin = false
      sky.intensity = settings.dark ? 1.04 : 1.335
      sun.intensity = settings.dark ? 1.6 : 2.366
      island?.setNight(settings.dark)
      running = !!focus.running
      setProgress(progress, focus)
      request()
    },
    setProgress
  }
}
