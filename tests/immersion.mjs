import assert from 'node:assert/strict'

export async function immersionChecks(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, hasTouch: true, reducedMotion: 'reduce' })
  const play = page.locator('.rotor-time button')
  const opacity = () => page.locator('header, #panel, .figure, .focus-rail').evaluateAll(
    els => els.map(el => Number(getComputedStyle(el).opacity)))
  const awake = async () => assert.deepEqual(await opacity(), [1, 1, 1, 1])
  const idle = async () => {
    // Scrolling can make the browser dispatch a synthetic pointermove under the cursor a frame later,
    // which legitimately wakes the controls. Let real frames drain, then allow one more idle window.
    await page.waitForTimeout(150)
    for (let round = 0; round < 3; round++) {
      await page.clock.fastForward(6000)
      if ((await opacity()).every(value => value < .2)) return
    }
    assert.fail('idle focus controls stayed bright')
  }
  try {
    await page.clock.install()
    await page.goto(`${url}#focus`)
    await page.waitForSelector('#world[data-dial=true]')
    await page.evaluate(() => document.fonts.ready)
    await play.click()
    await page.waitForSelector('#world[data-phase=running]')
    await awake()
    const world = await page.locator('#world').boundingBox()
    await idle()
    assert.deepEqual(await page.locator('#world').boundingBox(), world)
    assert.equal(await page.locator('.rotor-time').evaluate(el => getComputedStyle(el).opacity), '1')
    await page.mouse.move(5, 5)
    await awake()
    await idle()
    await page.keyboard.press('Tab')
    await awake()
    await page.clock.fastForward(6000)
    await awake()
    await page.click('#panel [data-act=minutes]')
    await page.waitForSelector('#editor[open]')
    await page.clock.fastForward(6000)
    await awake()
    await page.keyboard.press('Escape')
    await play.click()
    await page.waitForSelector('#world[data-phase=paused]')
    await page.clock.fastForward(6000)
    await awake()
    await page.setViewportSize({ width: 390, height: 844 })
    await play.tap()
    await page.waitForSelector('#world[data-phase=running]')
    await idle()
    await page.touchscreen.tap(5, 100)
    await awake()
    await idle()
    await play.tap()
    await page.waitForSelector('#world[data-phase=paused]')
    await awake()
    await play.tap()
    await page.waitForSelector('#world[data-phase=running]')
    await idle()
    await page.evaluate(() => { location.hash = 'tasks' })
    await page.waitForSelector('body[data-view=tasks]')
    await awake()
    await page.tap('nav a[href="#focus"]')
    await page.waitForSelector('#world[data-dial=true]')
    await idle()
    await page.reload()
    await page.waitForSelector('#world[data-dial=true][data-phase=running]')
    await idle()
    await page.setViewportSize({ width: 568, height: 320 })
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
    await page.waitForSelector('body:not([data-immersive])')
    assert.ok(await play.evaluate(el => el.getBoundingClientRect().bottom < 0), 'timer still in view')
    await page.clock.fastForward(6000)
    await awake()
    await page.evaluate(() => scrollTo(0, 0))
    await page.waitForFunction(() => window.scrollY === 0)
    await idle()
    await page.evaluate(() => {
      IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError') }
    })
    await page.clock.fastForward(25 * 60000)
    await page.waitForSelector('body[data-retry]')
    await awake()
  } finally {
    await page.close()
  }
}
