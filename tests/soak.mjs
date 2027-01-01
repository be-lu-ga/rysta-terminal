import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 4318, strictPort: true } })
let browser
try {
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'msedge' }),
    args: ['--enable-unsafe-swiftshader']
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(20000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const cdp = await page.context().newCDPSession(page)
  await page.addInitScript(() => {
    window.draws = 0
    window.losses = 0
    const proto = WebGL2RenderingContext.prototype
    const draw = proto.drawElementsInstanced
    let last
    proto.drawElementsInstanced = function (...args) {
      if (this.canvas.id === 'world' && last !== document.timeline.currentTime) {
        last = document.timeline.currentTime
        window.draws++
      }
      return draw.apply(this, args)
    }
    document.addEventListener('webglcontextlost', e => {
      if (e.target.isConnected) window.losses++
    }, true)
  })
  await page.goto('http://127.0.0.1:4318/?demo=1&growth-demo=1')
  await page.waitForSelector('body[data-view=home]')
  const start = Date.now()
  for (let cycle = 1; cycle <= 24; cycle++) {
    for (const [view, form] of Object.entries({ tasks: 'mobius', focus: 'turbine', expenses: 'helix', library: 'archive' })) {
      await page.click(`nav a[href="#${view}"]`)
      await page.waitForSelector(`#world[data-form=${form}][data-intro=done][data-fold=done]`)
      if (view === 'tasks' && (cycle === 1 || cycle === 24)) {
        const fps = await page.evaluate(async () => {
          const before = window.draws, time = performance.now()
          await new Promise(resolve => setTimeout(resolve, 1500))
          return (window.draws - before) * 1000 / (performance.now() - time)
        })
        assert.ok(fps > 0, 'no animated task frames')
        console.log('Task FPS:', fps.toFixed(1))
      }
    }
    await page.click('nav a[href="#notes"]')
    await page.waitForSelector('#panel.blog[open] .post')
    assert.ok(await page.locator('#world').isHidden())
    await page.click('nav a[href="#growth"]')
    await page.waitForSelector('.year-canvas canvas[data-month-points]')
    await page.click('nav a[href="#home"]')
    await page.waitForSelector('body[data-view=home]')
    assert.equal(await page.locator('.year-canvas canvas').count(), 0)
    assert.equal(await page.evaluate(() => window.losses), 0)
    assert.deepEqual(errors, [])
    if (cycle % 6 === 0) {
      await cdp.send('HeapProfiler.collectGarbage')
      const { usedSize } = await cdp.send('Runtime.getHeapUsage')
      console.log(`Cycle ${cycle}: ${(usedSize / 1048576).toFixed(2)} MiB JS heap after GC`)
    }
  }
  console.log(`168 view changes in ${Math.round((Date.now() - start) / 1000)}s, no active context loss`)
} finally {
  await browser?.close()
  await server.close()
}
