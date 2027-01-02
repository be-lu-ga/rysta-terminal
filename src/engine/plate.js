const tau = 2 * Math.PI

// Print once per size/theme. The foreground is a separate, live projection.
function print(ctx, w, h, view, ink, blueprint) {
  const unit = Math.min(w, h)
  const margin = unit < 400 ? 12 : 24
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = ctx.strokeStyle = ink
  ctx.lineWidth = 1
  ctx.beginPath()
  for (const x of [margin, w - margin]) {
    for (const y of [margin, h - margin]) {
      ctx.moveTo(x - 7, y)
      ctx.lineTo(x + 7, y)
      ctx.moveTo(x, y - 7)
      ctx.lineTo(x, y + 7)
    }
  }
  ctx.globalAlpha = blueprint ? .7 : .4
  ctx.stroke()
  ctx.globalAlpha = blueprint ? .55 : .22
  for (let i = 0; i <= 16; i++) {
    const length = i % 4 ? 3 : 7
    const x = margin + 18 + Math.round(i * unit / 80)
    ctx.fillRect(x, margin, 1, length)
    ctx.fillRect(w - x, h - margin - length, 1, length)
  }
  if (!blueprint) return
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < 16 - j * 2; i++) {
      ctx.beginPath()
      ctx.arc(w - margin - i * 5, margin + 12 + j * 5, 1.4 * (1 - (i + j * 2) / 16), 0, tau)
      ctx.fill()
    }
  }
  ctx.save()
  ctx.translate(w / 2, h / 2)
  const radius = unit * .34
  ctx.globalAlpha = .23
  ctx.lineWidth = .8
  ctx.beginPath()
  if (view === 'library') {
    ctx.moveTo(0, -unit * .46)
    ctx.lineTo(0, unit * .46)
    const scale = Math.min(w / 7.5, h / 7.6)
    const tilt = Math.atan(6.45 / 16)
    for (const [height, outer] of [[4.02, 2.14], [2.32, 2.73], [.62, 3.22]]) {
      const y = (2.55 - height) * Math.cos(tilt) * scale
      ctx.moveTo(outer * scale, y)
      ctx.ellipse(0, y, outer * scale, outer * scale * Math.sin(tilt), 0, 0, tau)
    }
  } else if (view === 'expenses') {
    ctx.rotate(-.297)
    for (const y of [-.4, 0, .4]) {
      ctx.moveTo(-w / 2, y * radius)
      ctx.lineTo(w / 2, y * radius)
    }
    for (let i = -6; i <= 6; i++) {
      ctx.moveTo(i * w / 14, -.45 * radius)
      ctx.lineTo(i * w / 14, .45 * radius)
    }
  } else {
    const dial = view === 'focus'
    const r = dial ? unit * .29 : Math.min(w * .19, h * .34)
    for (const x of dial ? [0] : [-w * .23, w * .23]) {
      for (const shift of [0, 1.6]) {
        ctx.moveTo(x + r + shift, 0)
        ctx.ellipse(x + shift, 0, r, r + shift, 0, 0, tau)
      }
      for (let i = 0; i < 72; i++) {
        const a = i * tau / 72
        const end = r + (i % 6 ? 5 : 15)
        ctx.moveTo(x + r * Math.cos(a), r * Math.sin(a))
        ctx.lineTo(x + end * Math.cos(a), end * Math.sin(a))
      }
    }
  }
  ctx.stroke()
  ctx.restore()
}

export function createPlate(canvas, ribbon, camera) {
  const paper = document.createElement('canvas'), overlay = document.createElement('canvas')
  const loupe = document.createElement('canvas')
  loupe.className = 'loupe'
  loupe.hidden = true
  loupe.setAttribute('aria-hidden', 'true')
  loupe.width = loupe.height = 320
  const glass = loupe.getContext('2d')
  for (const layer of [paper, overlay]) {
    layer.className = 'plate'
    layer.setAttribute('aria-hidden', 'true')
  }
  canvas.before(paper)
  canvas.after(overlay, loupe)
  const ctx = overlay.getContext('2d')
  let printed, ink, ground, survey, drawn = false
  function draw(view, w, h, night, reduce, now, visible, probe, wall, model = ribbon) {
    const stage = canvas.parentElement
    const blueprint = stage.classList.contains('blueprint')
    const ratio = Math.min(2, devicePixelRatio)
    const rail = wall?.rail || 0, space = h - 2 * (wall?.offset || 0)
    const key = `${view}:${w}:${h}:${ratio}:${night}:${blueprint}:${space}`
    if (key !== printed) {
      for (const layer of [paper, overlay]) {
        layer.width = w * ratio
        layer.height = h * ratio
        layer.getContext('2d').scale(ratio, ratio)
      }
      const style = getComputedStyle(stage)
      ink = style.getPropertyValue('--ink')
      ground = style.getPropertyValue('--paper')
      const back = paper.getContext('2d')
      back.translate(rail, 0)
      print(back, w - 2 * rail, space, view, ink, blueprint)
      printed = key
    }
    if (drawn) ctx.clearRect(0, 0, w, h)
    if (!visible || (survey && now - survey.time > 1700)) survey = null
    drawn = visible && (blueprint || !!survey || probe >= 0)
    if (!drawn) return false
    const poses = model.poses, px = w / (2 * camera.right)
    const x = i => w / 2 + poses[16 * i + 12] * px
    const y = i => h / 2 - poses[16 * i + 13] * px
    ctx.strokeStyle = ctx.fillStyle = ink
    ctx.lineWidth = 1
    if (blueprint) {
      const stride = { tasks: 1, focus: 1, expenses: 3, library: 6 }[view]
      ctx.beginPath()
      function trace(first, end, step) {
        ctx.moveTo(x(first), y(first))
        for (let i = first + step; i < end; i += step) ctx.lineTo(x(i), y(i))
      }
      if (wall && model !== ribbon) {
        trace(0, 3, 1)
        trace(3, 10, 1)
        ctx.closePath()
        trace(10, 20, 1)
        ctx.closePath()
      } else for (let col = 0; col < stride; col++) {
        trace(col, poses.length / 16, stride)
        if (stride === 1) ctx.closePath()
      }
      ctx.globalAlpha = .65
      ctx.setLineDash([4, 4])
      ctx.stroke()
      ctx.setLineDash([])
      ctx.globalAlpha = 1
    }
    function mark(i, detail) {
      const row = model.rowAt ? model.rowAt(i) : i
      if (row < 0) return
      const a = x(i), b = y(i)
      if (a < 0 || a > w || b < 0 || b > h) return
      const sign = a > w / 2 ? -1 : 1
      const dy = b < 42 ? 25 : -25
      ctx.save()
      ctx.translate(a, b)
      ctx.beginPath()
      ctx.arc(0, 0, 4, 0, tau)
      ctx.moveTo(sign * 9, dy * .36)
      ctx.lineTo(sign * 25, dy)
      ctx.lineTo(sign * 72, dy)
      ctx.stroke()
      ctx.font = 'bold 11px Consolas, monospace'
      ctx.textAlign = sign < 0 ? 'right' : 'left'
      const label = `F.${String(row + 1).padStart(3, '0')}`
      ctx.strokeStyle = ground
      ctx.lineWidth = 3
      ctx.strokeText(label, sign * 28, dy - 4)
      ctx.fillText(label, sign * 28, dy - 4)
      if (detail) {
        ctx.strokeStyle = ink
        ctx.lineWidth = 1.4
        ctx.rotate(reduce ? 0 : now * .00072)
        ctx.beginPath()
        for (let j = 0; j < 3; j++) {
          ctx.moveTo(16, 0)
          ctx.arc(0, 0, 16, 0, 1.6)
          ctx.rotate(tau / 3)
        }
        ctx.stroke()
      }
      ctx.restore()
    }
    if (survey) {
      const { a, b, time } = survey
      const elapsed = Math.max(0, now - time)
      const radius = Math.min(w - 2 * rail, space) * .48 * (reduce ? 1 : Math.min(1, elapsed / 450))
      ctx.globalAlpha = reduce ? 1 : Math.min(1, (1700 - elapsed) / 400)
      ctx.beginPath()
      ctx.arc(a, b, radius, 0, tau)
      ctx.stroke()
      const used = []
      for (let i = 0; i < poses.length / 16; i++) {
        if (model.rowAt?.(i) < 0) continue
        if (Math.hypot(x(i) - a, y(i) - b) > radius || x(i) < 0 || x(i) > w || y(i) < 0 || y(i) > h) continue
        if (used.some(j => Math.abs(x(j) - x(i)) < 153 && Math.abs(y(j) - y(i)) < 72)) continue
        mark(i, false)
        used.push(i)
        if (used.length >= 8) break
      }
      ctx.globalAlpha = 1
    } else if (probe >= 0) mark(probe, true)
    return !!survey
  }
  let u = .5, v = .5
  function point(x, y) {
    u = Math.max(0, Math.min(1, x))
    v = Math.max(0, Math.min(1, y))
  }
  // Sample the live WebGL buffer immediately after the frame is rendered.
  function magnify(w, h, active) {
    if (!active) {
      loupe.hidden = true
      return
    }
    const size = Math.min(162, h * .43, w * .36)
    const radius = size / 2
    const x = Math.min(w - radius, Math.max(radius, u * w))
    const y = Math.min(h - radius, Math.max(radius, v * h))
    loupe.hidden = false
    loupe.style.width = `${size}px`
    loupe.style.transform = `translate(${x - radius}px, ${y - radius}px)`
    glass.fillStyle = ground
    glass.fillRect(0, 0, 320, 320)
    for (const source of [paper, canvas]) {
      const span = size / 2.15 * source.width / w
      glass.drawImage(source, u * source.width - span / 2, v * source.height - span / 2, span, span, 0, 0, 320, 320)
    }
    glass.fillStyle = ink
    for (let i = 0; i < 4; i++) {
      glass.fillRect(159, 13, 2, 26)
      glass.translate(320, 0)
      glass.rotate(Math.PI / 2)
    }
  }
  return { layers: [paper, canvas, overlay, loupe], draw, point, magnify,
    scan(a, b) { survey = { a, b, time: performance.now() } } }
}
