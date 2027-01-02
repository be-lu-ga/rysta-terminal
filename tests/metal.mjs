import assert from 'node:assert/strict'

// Render the same instances in isolation: an undeformed box overestimates the
// size of a cut, and a screenshot of the scene includes overlapping neighbours.
export async function metalChecks(browser) {
  const page = await browser.newPage()
  try {
    const root = 'http://127.0.0.1/'
    const modules = ['src/engine/ribbon.js', 'src/engine/motion.js', 'src/engine/camera.js',
      'src/engine/archive.js',
      'src/engine/surface.js', 'src/vendor/yhmx/kinetics.js', 'node_modules/three/build/three.module.js',
      'node_modules/three/build/three.core.js', 'node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js']
    for (const path of modules) await page.route(root + path, route => route.fulfill({ path }))
    await page.route(root, route => route.fulfill({ contentType: 'text/html', body: `<script type="importmap">
      {"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}
    </script>` }))
    await page.goto(root)
    const samples = await page.evaluate(async () => {
      const T = await import('three')
      const { createRibbon, formFor } = await import('/src/engine/ribbon.js')
      const renderer = new T.WebGLRenderer({ alpha: true })
      const size = 128, width = 4 * size, height = 3 * size
      renderer.setSize(width, height)
      const scene = new T.Scene()
      const camera = new T.OrthographicCamera(-9, 9, 5, -5, .1, 60)
      scene.add(camera, new T.HemisphereLight(0xeaf4ff, 0x929da8, 1.335))
      const r = createRibbon(camera, { style: {}, offsetWidth: 480, offsetHeight: 306 })
      const [plates, contacts, tabs, ticks, files, substrate] = r.root.children
      const gl = renderer.getContext()
      const pixels = new Uint8Array(width * height * 4)
      // Measure the whole wave, including the overlapping translucent bodies below the spines.
      r.setRows([{ type: '视频', unread: true }], 'library', '')
      const archive = r.advance('archive', 0, true)
      const blueShare = [false, true].map(night => {
        r.update({ time: 0, dt: 0, reduce: true, width, height, night, focus: {}, intro: 1, weights: archive })
        renderer.render(scene, camera)
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        let visible = 0, blue = 0
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] < 102) continue
          visible++
          if (pixels[i + 2] - pixels[i] > 26) blue++
        }
        return blue / visible
      })
      // A face-on file should have a solid optical insert inside a translucent perimeter.
      plates.visible = contacts.visible = tabs.visible = ticks.visible = false
      files.instanceMatrix.array.fill(0)
      files.setMatrixAt(0, new T.Matrix4().makeScale(9, 6, .3))
      files.instanceMatrix.needsUpdate = true
      renderer.render(scene, camera)
      gl.readPixels(width / 2 - 110, height / 2, 220, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      const opaque = x => pixels[x * 4 + 3] > 245
      const window = pixels[3]
      const core = Array.from({ length: 84 }, (_, i) => i + 42).filter(opaque)
      const detail = core.map(i => pixels[i * 4 + 1])
      const insert = { window, solid: core.length, contrast: Math.max(...detail) - Math.min(...detail) }
      plates.visible = true
      const measure = angle => {
        plates.instanceMatrix.array.fill(0)
        r.debris.forEach((part, i) => {
          const pose = angle === undefined ? part.matrix.clone() : new T.Matrix4().makeRotationY(angle)
          pose.setPosition((i % 4 - 1.5) * 1.6, (Math.floor(i / 4) - 1) * 1.6, 0)
          plates.setMatrixAt(r.order.indexOf(part), pose)
        })
        plates.instanceMatrix.needsUpdate = true
        renderer.render(scene, camera)
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        return r.debris.map((_, i) => {
          const start = size * (Math.floor(i / 4) * width + i % 4)
          let area = 0, clear = 0, rim = 0, left = size, right = 0, top = size, bottom = 0
          for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
            const alpha = pixels[(start + y * width + x) * 4 + 3]
            if (!alpha) continue
            area++
            if (alpha < 160) clear++
            if (alpha > 195) rim++
            left = Math.min(left, x)
            right = Math.max(right, x)
            top = Math.min(top, y)
            bottom = Math.max(bottom, y)
          }
          const fill = area / ((right - left + 1) * (bottom - top + 1))
          return { area, fill, clear: clear / area, rim: rim / area }
        })
      }
      const results = []
      for (const view of ['tasks', 'expenses', 'library']) {
        r.reset(true)
        r.setRows([{ kind: view }], view, '')
        const weights = r.advance(formFor(view), 0, true)
        for (const slot of [24, 96, 165]) {
          Object.assign(camera, { left: -9, right: 9, top: 5, bottom: -5 })
          r.select(0, slot)
          r.update({ time: 0, dt: 0, reduce: true, width: 1440, height: 800, focus: {}, intro: 1, weights })
          contacts.visible = tabs.visible = ticks.visible = files.visible = substrate.visible = false
          // Centre each shard at the original scale of 80 pixels per model unit.
          Object.assign(camera, { left: -3.2, right: 3.2, top: 2.4, bottom: -2.4 })
          camera.updateProjectionMatrix()
          const areas = measure().map(p => p.area)
          const back = measure(Math.PI)
          const triangles = back.filter((_, i) => r.debris[i].poly.x === 3).map(p => p.fill)
          const faces = view === 'library' ? [] : [measure(0), back].flatMap(side =>
            side.filter((_, i) => r.debris[i].poly.x <= 4))
          results.push({ view, slot, areas, triangles, faces })
        }
      }
      // Look across the middle of an intact plate, stopping just before its bevel.
      plates.instanceMatrix.array.fill(0)
      const id = r.order.findIndex(part => !part.poly.x)
      plates.setMatrixAt(id, new T.Matrix4().makeScale(2, 2, .2))
      plates.setColorAt(id, new T.Color(0x8799a5))
      plates.instanceMatrix.needsUpdate = plates.instanceColor.needsUpdate = true
      renderer.render(scene, camera)
      gl.readPixels(width / 2, height / 2, 70, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      const profile = Array.from({ length: 70 }, (_, x) => pixels[x * 4 + 1] + (255 - pixels[x * 4 + 3]) * .96)
      // Move the pointer between two identical stationary plates. Sample both the flat and the bevel.
      r.reset(true)
      r.setRows([], 'focus', '')
      const weights = r.advance('turbine', 0, true)
      const light = x => {
        r.hover(-1, -1, x, 0)
        r.update({ time: 0, dt: 0, reduce: true, width, height, focus: {}, intro: 1, weights })
        ticks.visible = false
        plates.count = 2
        for (const i of [0, 1]) {
          plates.setMatrixAt(i, new T.Matrix4().makeScale(1.6, 1, .2).setPosition(i ? 1.6 : -1.6, 0, 0))
          plates.setColorAt(i, new T.Color(0x52606d))
        }
        renderer.render(scene, camera)
        gl.readPixels(0, height / 2, width, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        return [128, 189, 384, 445].map(i => pixels[i * 4 + 1])
      }
      const base = light(), left = light(-.5), right = light(.5), rest = light()
      renderer.dispose()
      return { results, blueShare, insert, contrast: Math.max(...profile) - Math.min(...profile), base, left, right, rest }
    })
    const { window, solid, contrast } = samples.insert
    assert.ok(window > 40 && window < 220 && solid > 50 && contrast > 26,
      `archive file lost its window, solid insert or optical rings: ${JSON.stringify(samples.insert)}`)
    assert.ok(samples.blueShare.every(share => share < .05), `blue cast on archive fins: ${samples.blueShare}`)
    assert.ok(samples.contrast < 8, `painted shadow on a flat plate: ${samples.contrast}`)
    for (const [side, offset] of [['left', 0], ['right', 2]]) {
      const gain = samples[side].map((v, i) => v - samples.base[i])
      assert.ok(gain[offset] > 7 && gain[offset + 1] > 12, `weak ${side} face or bevel reflection: ${gain}`)
      assert.deepEqual(gain.slice(2 - offset, 4 - offset), [0, 0], 'pointer lit a distant plate')
    }
    assert.deepEqual(samples.rest, samples.base, 'pointer light remained after leaving')
    for (const { view, slot, areas, triangles, faces } of samples.results) {
      assert.ok(areas.filter(a => a > 300).length >= 2, `${view}: no broad cuts at ${slot}: ${areas}`)
      assert.ok(areas.filter(a => a > 0 && a < 55).length >= 4, `${view}: no fine chips at ${slot}: ${areas}`)
      // A triangle fills at most half its bounding rectangle, plus raster rounding.
      assert.ok(triangles.length && triangles.every(fill => fill > .25 && fill < .53),
        `triangular bases still cover a box: ${triangles}`)
      // A pyramid projects the same silhouette from both sides, but its sloping walls obscure the front.
      for (const { clear, rim } of faces) {
        assert.ok(clear > .65 && rim > .005 && rim < .25,
          `${view}: expected a translucent flat with a narrow rim at ${slot}, got ${clear} clear, ${rim} rim`)
      }
    }
  } finally {
    await page.close()
  }
}
