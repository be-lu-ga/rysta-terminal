import * as T from 'three'
import { ridgeHeatColor, ridgeProfile } from '../growth.js'

const rows = 32
const spine = 8
const depthRatio = .3

function ridgeMaterial() {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      dpi: { value: 1 },
      signal: { value: 1 },
      density: { value: 1 },
      highlight: { value: new Float32Array(12) },
      night: { value: false }
    },
    vertexShader: `
      attribute float heat;
      attribute float elevation;
      varying vec2 grid;
      varying float vHeat;
      varying float vElevation;
      void main() {
        grid = uv;
        vHeat = heat;
        vElevation = elevation;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float dpi;
      uniform float signal;
      uniform float density;
      uniform float highlight[12];
      uniform bool night;
      varying vec2 grid;
      varying float vHeat;
      varying float vElevation;

      float pixelSize(float n) {
        return max(.00001, length(vec2(dFdx(n), dFdy(n))) * dpi);
      }
      float stroke(float dist, float width) {
        return 1. - smoothstep(width * .5 - .39, width * .5 + .39, dist);
      }
      float rule(float n, float width) {
        float size = pixelSize(n);
        return stroke(abs(fract(n + .5) - .5) / size, width) * (1. - smoothstep(.34, .82, size));
      }
      vec3 heatRamp(float value) {
        vec3 cold = vec3(44., 95., 141.) / 255.;
        vec3 yellow = vec3(242., 193., 78.) / 255.;
        vec3 orange = vec3(228., 87., 46.) / 255.;
        vec3 red = vec3(139., 30., 30.) / 255.;
        float t = clamp(value, 0., 1.) * 3.;
        if (t < 1.) return mix(cold, yellow, t);
        if (t < 2.) return mix(yellow, orange, t - 1.);
        return mix(orange, red, t - 2.);
      }
      void main() {
        if (signal < .5) discard;
        float d = 1. - grid.y;
        float col = grid.x * 12.;
        float nearSide = smoothstep(.02, .75, d);
        float crossLines = rule(col * 8. * density, .64) * (.28 + .27 * nearSide);
        float strata = rule(d * 24. * density, .82) * (.50 + .28 * nearSide);
        float mainLine = rule(d * 4., 1.12) * (.68 + .23 * nearSide);
        float months = rule(col - .5, 1.) * (.45 + .27 * nearSide);
        float ridge = stroke(abs(d - .25) / pixelSize(d), 1.58);
        // Fade the foreshortened grid into the paper without dimming the data ridge.
        float mesh = max(max(crossLines, strata), max(mainLine, months));
        float fade = smoothstep(.11, .46, grid.y + vElevation) * smoothstep(0., .01, vHeat);
        float line = max(ridge, mesh * fade);
        vec3 heatColor = heatRamp(mix(vHeat, vElevation, .55));
        vec3 paper = (night ? vec3(11.,11.,12.) : vec3(246.,245.,240.)) / 255.;
        vec3 ink = night ? mix(heatColor, vec3(1.), .28) : heatColor * vec3(.79,.73,.82);
        float glow = highlight[int(clamp(col, 0., 11.))] * (1. - smoothstep(.06, .5, abs(fract(col) - .5)));
        ink = mix(ink, mix(heatColor, vec3(1.), night ? .68 : .28), glow);
        gl_FragColor = vec4(mix(paper, ink, min(1., line * 1.31)), 1.);
      }`
  })
}

export function createYearScene(canvas, onProject) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!gl) throw Error('WebGL 2 unavailable')
  const renderer = new T.WebGLRenderer({ canvas, context: gl })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(40, 1, .1, 80)
  const initial = ridgeProfile(Array(12).fill(0))
  const columns = initial.length - 1
  const geometry = new T.PlaneGeometry(1, 1, columns, rows)
  const vertexCount = (columns + 1) * (rows + 1)
  const heat = new T.Float32BufferAttribute(new Float32Array(vertexCount), 1)
  const elevation = new T.Float32BufferAttribute(new Float32Array(vertexCount), 1)
  geometry.setAttribute('heat', heat)
  geometry.setAttribute('elevation', elevation)
  const surface = new T.Mesh(geometry, ridgeMaterial())
  const { dpi, signal, density, night, highlight } = surface.material.uniforms
  const crestGeometry = new T.BufferGeometry()
  crestGeometry.setAttribute('position', new T.Float32BufferAttribute(new Float32Array((columns + 1) * 3), 3))
  const crest = new T.Line(crestGeometry, new T.LineBasicMaterial({ depthTest: false }))
  const dotGeometry = new T.CircleGeometry(1, 16)
  const dotMaterial = new T.MeshBasicMaterial({ vertexColors: true, depthTest: false })
  const fillMaterial = new T.MeshBasicMaterial({ vertexColors: true, depthTest: false })
  const dots = new T.InstancedMesh(dotGeometry, dotMaterial, 12)
  const fills = new T.InstancedMesh(dotGeometry, fillMaterial, 12)
  const part = new T.Object3D()
  surface.frustumCulled = crest.frustumCulled = false
  dots.frustumCulled = fills.frustumCulled = false
  crest.renderOrder = 1
  dots.renderOrder = 2
  fills.renderOrder = 3
  scene.add(surface, crest, dots, fills)

  let from = null
  let current = initial
  let target = initial
  let targetScale = 1
  let preview = null
  let highlightFrom = null
  let highlightStart = 0
  let dirty = true
  let values = Array(12).fill(0)
  let chosen = 0
  let start = 0
  let frame = 0
  let width = 0
  let height = 0
  let heatScale = 1
  let relief = 3.1
  let dark = false
  let selectedAccent = '#42b875'

  function pointAt(i, j) {
    const index = j * (columns + 1) + i
    return new T.Vector3().fromBufferAttribute(geometry.attributes.position, index)
  }

  function project(point) {
    const projected = point.clone().project(camera)
    return { x: width * (projected.x + 1) / 2, y: height * (1 - projected.y) / 2 }
  }

  function setDot(mesh, index, column, size, color) {
    const point = pointAt(column, spine)
    part.position.copy(point)
    part.quaternion.copy(camera.quaternion)
    part.scale.set(size * 12 / width, size * relief / (height - 64), 1)
    part.updateMatrix()
    mesh.setMatrixAt(index, part.matrix)
    mesh.setColorAt(index, color)
  }

  function renderProfile(profile) {
    if (!width || !height || gl.isContextLost()) return
    const hasSignal = Math.max(...profile) > .001
    surface.visible = true
    crest.visible = hasSignal
    dots.visible = fills.visible = true
    signal.value = hasSignal ? 1 : 0
    for (let j = 0; j <= rows; j++) {
      const t = j < spine ? (spine - j) / spine : (j - spine) / (rows - spine)
      const flank = (1 - t) * (1 + t - 1.45 * t * t)
      const offset = t * (j < spine ? -1 / 3 : 2 / 3) * depthRatio * 5.9
      for (let i = 0; i <= columns; i++) {
        const x = 12 * i / columns - 6
        const fold = Math.sin(t * Math.PI) *
          (.085 * Math.sin(x * 2.1 + t * 2.6) + .046 * Math.cos(x * 4.1 - t * 2.4))
        const rise = relief * flank * (1 + fold)
        const y = profile[i] * rise * flank
        const index = j * (columns + 1) + i
        // Keep the entire data ridge at z=0. Only the flanks recede and shear.
        const edge = 6 - Math.abs(x)
        const z = offset * Math.min(1, edge / 1.6)
        const inset = Math.max(0, 1 - 2 * edge) * Math.sign(x) * 36 / width
        geometry.attributes.position.setXYZ(index, x - inset + z * .34, y - z * .22, z)
        heat.setX(index, profile[i] * heatScale)
        elevation.setX(index, y / relief * heatScale)
      }
    }
    geometry.attributes.position.needsUpdate = true
    heat.needsUpdate = elevation.needsUpdate = true
    const crestPosition = crestGeometry.attributes.position
    for (let i = 0; i <= columns; i++) {
      const point = pointAt(i, spine)
      crestPosition.setXYZ(i, point.x, point.y, point.z)
    }
    crestPosition.needsUpdate = true

    const markers = values.map((_, i) => project(pointAt(Math.round((i + .5) * columns / 12), spine)))
    canvas.dataset.monthPoints = JSON.stringify(markers)
    const peak = values.indexOf(Math.max(...values))
    const outerColor = new T.Color(dark ? 0xe6ecee : 0x263137)
    for (let i = 0; i < 12; i++) {
      const column = Math.round((i + .5) * columns / 12)
      const normalized = profile[column] * heatScale
      const size = i === peak || i === chosen ? 5 : 3.5
      setDot(dots, i, column, size, outerColor)
      setDot(fills, i, column, size * (i === chosen ? .58 : .48),
        i === chosen ? new T.Color(selectedAccent) : new T.Color(ridgeHeatColor(normalized)))
    }
    dots.instanceMatrix.needsUpdate = fills.instanceMatrix.needsUpdate = true
    dots.instanceColor.needsUpdate = fills.instanceColor.needsUpdate = true
    onProject?.(markers)
    night.value = dark
    crest.material.color.set(dark ? 0xe6ecee : 0x263137)
    renderer.setClearColor(0x000000, 0)
  }

  function draw(now) {
    frame = 0
    if (!width || !height || gl.isContextLost()) return
    if (dirty || from) {
      const elapsed = now - start
      if (elapsed >= 520) from = null
      // Let the slope follow the first month by up to 80 ms, without overshooting the data.
      current = from ? target.map((value, i) => T.MathUtils.lerp(from.profile[i], value,
        T.MathUtils.smootherstep(elapsed - 80 * i / columns, 0, 440))) : target
      heatScale = from ? T.MathUtils.lerp(from.scale, targetScale, T.MathUtils.smootherstep(elapsed, 0, 520)) : targetScale
      renderProfile(current)
      dirty = false
    }
    if (highlightFrom) {
      const t = T.MathUtils.smoothstep(now - highlightStart, 0, 160)
      for (let i = 0; i < 12; i++) highlight.value[i] = T.MathUtils.lerp(highlightFrom[i], Number(i === preview), t)
      if (t === 1) highlightFrom = null
    }
    renderer.render(scene, camera)
    if (from || highlightFrom) request()
  }

  function request() {
    if (!frame) frame = requestAnimationFrame(draw)
  }

  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    relief = 3.1 + 1.1 * T.MathUtils.clamp((740 - width) / 410, 0, 1)
    const planeHeight = relief * height / (height - 64)
    camera.position.set(0, relief / 2, 11.7)
    camera.fov = 2 * T.MathUtils.radToDeg(Math.atan(planeHeight / (2 * camera.position.z)))
    camera.aspect = 12 / planeHeight
    camera.updateMatrixWorld()
    camera.updateProjectionMatrix()
    density.value = width < 620 ? .5 : 1
    const pixelRatio = Math.min(devicePixelRatio, 2)
    renderer.setPixelRatio(pixelRatio)
    renderer.setSize(width, height, false)
    dpi.value = pixelRatio
    dirty = true
    request()
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  canvas.addEventListener('webglcontextrestored', resize)

  return {
    update(nextValues, month, isDark, reduce, color, ceiling = Math.max(1, ...nextValues), hover = null) {
      const next = ridgeProfile(nextValues, ceiling)
      targetScale = ceiling / Math.max(1, ...nextValues)
      if (reduce) from = null
      else if (next.some((value, index) => value !== target[index])) {
        from = { profile: current, scale: heatScale }
        start = performance.now()
      }
      if (hover !== preview || (reduce && highlightFrom)) {
        preview = hover
        highlightFrom = highlight.value.slice()
        highlightStart = reduce ? -160 : performance.now()
      }
      values = nextValues.slice()
      target = next
      chosen = month
      dark = isDark
      selectedAccent = color
      dirty = true
      request()
    },
    dispose() {
      canvas.removeEventListener('webglcontextrestored', resize)
      observer.disconnect()
      cancelAnimationFrame(frame)
      for (const mesh of [surface, crest, dots, fills]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      renderer.dispose()
      if (!gl.isContextLost()) renderer.forceContextLoss()
    }
  }
}
