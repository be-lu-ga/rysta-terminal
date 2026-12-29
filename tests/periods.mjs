import assert from 'node:assert/strict'

export async function zoomFilters(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(20000)
  const choose = async (selector, count) => {
    const button = page.locator(`#panel ${selector}`)
    assert.ok(await button.evaluate(el => {
      const r = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    }), `close-up filter unreachable: ${selector}`)
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('#panel .slip').count(), count)
    assert.ok(await button.evaluate(el => el === document.activeElement))
  }
  try {
    await page.clock.setFixedTime(new Date('2026-12-31T20:00:00'))
    await page.goto(`${url}?demo=1#tasks`)
    await page.waitForSelector('#world[data-intro=done][data-fold=done]')
    const first = page.locator('.slip').first()
    const id = await first.getAttribute('data-id')
    await first.locator('> [data-act=extract]').press('ArrowDown')
    assert.equal(await page.getAttribute('.slip.linked > :focus', 'data-index'), '1')
    await page.keyboard.press('ArrowUp')
    assert.equal(await page.getAttribute('.slip.linked > :focus', 'data-index'), '0')
    const number = await first.locator('.slip-index').boundingBox()
    await page.mouse.click(number.x + number.width / 2, number.y + number.height / 2)
    await page.waitForSelector('#world.reading[data-card=open]')
    const check = page.locator('#cassette [data-act=check]')
    await check.press('Space')
    await page.waitForSelector('#cassette [aria-checked=true]:focus')
    assert.equal(await check.getAttribute('data-id'), id)
    assert.equal(await first.getAttribute('data-state'), 'done')
    await page.click('#toast button')
    assert.equal(await check.getAttribute('aria-checked'), 'false')
    await choose('[data-period=week]', 10)
    await choose('[data-act=filter][data-index="1"]', 6)
    assert.deepEqual(await page.locator('[data-act=filter] small').allTextContents(), ['10', '6', '4'])
    assert.equal(await page.getAttribute('.paper-card', 'data-id'), id)
    assert.equal(await page.textContent('.paper-foot small'), '1 / 6')
    await choose('[data-act=filter][data-index="2"]', 4)
    await page.waitForSelector('#world[data-card=closed]')
    await page.click('[data-act=zoom-in]')
    await page.waitForSelector('#world.magnified[data-zoom="1.25"]')
    await choose('[data-act=filter][data-index="0"]', 10)
    await choose('[data-period=month]', 9)
    await choose('[data-period=day]', 8)
    await choose('[data-act=filter][data-index="1"]', 5)
    assert.equal(await page.innerText('#figure-stat'), '待办 5 项')
    await page.setViewportSize({ width: 901, height: 680 })
    await choose('[data-period=all]', 6)
    await choose('[data-period=week]', 6)
    await page.click('#panel [data-act=later]')
    assert.equal(await page.locator('#panel .slip').count(), 0)
    assert.equal(await page.innerText('#figure-stat'), '没有符合条件的任务')
    assert.ok(await page.locator('.figure-readout').evaluate(el => el.scrollWidth <= el.clientWidth),
      'empty task readout overlaps the lens controls')
    await page.click('#panel [data-act=present]')
    assert.equal(await page.getAttribute('#world', 'data-zoom'), '1.25')
    await page.locator('#world').click()
    await page.waitForSelector('#world.magnified[data-card=open]')
    const picked = await page.getAttribute('.paper-card', 'data-id')
    assert.equal(picked, await page.getAttribute('.slip.active', 'data-id'))
    assert.match(await page.textContent('.paper-detail'), /待办/)
    await choose('[data-period=all]', 6)
    assert.equal(await check.getAttribute('data-id'), picked)
    await check.click()
    await page.waitForSelector('#world.magnified[data-card=closed]')
    assert.equal(await page.locator(`.slip[data-id="${picked}"]`).count(), 0)
    assert.equal(await page.getAttribute('[data-act=filter]:focus', 'data-index'), '1')
    await page.click('#toast button')
    assert.equal(await page.locator(`.slip[data-id="${picked}"]`).count(), 1)
    await choose('[data-period=day]', 5)
    await page.click('[data-act=fit]')
    await page.waitForSelector('#panel .slip:visible')
    assert.equal(await page.locator('.slip[data-state=done]').count(), 0)
  } finally {
    await page.close()
  }
}

export async function periodMotion(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })
  page.setDefaultTimeout(20000)
  try {
    await page.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype
      const draw = proto.drawElementsInstanced
      window.draws = 0
      proto.drawElementsInstanced = function (...args) {
        if (this.canvas.id === 'world') window.draws++
        return draw.apply(this, args)
      }
    })
    await page.goto(`${url}?demo=1`)
    await page.waitForSelector('.home-dashboard [data-period=day]')
    const switchTo = unit => page.evaluate(unit => {
      const root = document.querySelector(document.body.classList.contains('deck') ? '#panel' : '.home-dashboard')
      root.querySelector(`[data-period=${unit}]`).click()
      return root.getAnimations({ subtree: true }).filter(a => a.id === 'period').length
    }, unit)
    assert.equal(await switchTo('day'), 5)
    await page.waitForTimeout(75)
    assert.equal(await switchTo('month'), 5)
    assert.equal(await page.locator('.period-field').count(), 0, 'unexpected ring over dashboard cards')
    assert.equal(await switchTo('week'), 5)
    assert.ok(await page.locator('.home-card .trace').evaluateAll(charts =>
      charts.every(chart => chart.getAnimations({ subtree: true }).some(a => a.id === 'chart'))))
    const thumb = async () => page.locator('.home-dashboard .period-modes').evaluate(el => {
      const style = getComputedStyle(el, '::before')
      return new DOMMatrix(style.transform).m41 / parseFloat(style.width)
    })
    await page.waitForTimeout(400)
    assert.ok(Math.abs(await thumb() - 2) < .01)
    await page.click('.home-card-focus')
    await page.waitForSelector('#world[data-intro=done][data-fold=done][data-dial=true]')
    const clearOverlay = () => page.locator('#world + .plate').evaluate(c =>
      !c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(n => n > 0))
    await page.evaluate(() => { window.draws = 0 })
    assert.ok(await switchTo('month') > 0)
    await page.waitForTimeout(320)
    assert.ok(await clearOverlay(), 'period switch drew lines over the rotor')
    assert.ok(await page.evaluate(() => window.draws > 4), 'idle rotor missed the aperture change')
    await page.waitForTimeout(750)
    await page.evaluate(() => { window.draws = 0 })
    await page.waitForTimeout(320)
    assert.equal(await page.evaluate(() => window.draws), 0, 'period sweep left the idle rotor running')
    assert.ok(await clearOverlay())
    assert.equal(await page.textContent('.rotor-time .time-left'), '25:00')
    await page.click('nav a[href="#tasks"]')
    await page.waitForSelector('#world[data-form=mobius][data-fold=done]')
    assert.ok(await page.evaluate(() => {
      document.querySelector('#panel [data-period=month]').click()
      const button = document.querySelector('.slip-body .focus-task')
      const r = button.getBoundingClientRect()
      return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    }), 'period animation blocked the task action')
    await page.click('nav a[href="#focus"]')
    await page.waitForSelector('#world[data-form=turbine][data-fold=done]')
    await page.click('[data-act=settings]')
    await page.check('[data-setting=reduce]')
    await page.keyboard.press('Escape')
    assert.equal(await switchTo('day'), 0)
    await page.waitForTimeout(180)
    assert.ok(await clearOverlay())
    assert.equal(await page.textContent('#panel .total strong'), '60 min')
  } finally {
    await page.close()
  }
}

export async function periodChecks(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(20000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const choose = unit => page.click(`[data-period="${unit}"]:visible`)
  const step = action => page.click(`.period-nav [data-act="${action}"]:visible`)
  const goHome = () => page.click('nav a[href="#home"]')
  const getTotals = () => page.locator('.home-card strong').allTextContents()
  const count = () => page.locator('#panel .slip').count()
  const total = () => page.textContent('#panel .total strong')
  try {
    await page.clock.setFixedTime(new Date('2026-12-31T20:00:00'))
    await page.goto(`${url}?demo=1`)
    await choose('day')
    assert.deepEqual(await getTotals(), ['3 / 8', '60 MIN', '¥20.50', '04'])
    await choose('month')
    assert.deepEqual(await getTotals(), ['4 / 9', '180 MIN', '¥236.80', '08'])
    await step('earlier')
    assert.deepEqual(await getTotals(), ['0 / 0', '00 MIN', '¥0.00', '00'])
    await step('present')
    await choose('week')
    assert.deepEqual(await getTotals(), ['4 / 10', '180 MIN', '¥135.30', '07'])
    for (const [view, n] of Object.entries({ tasks: 10, focus: 6, expenses: 6, notes: 7 })) {
      await page.click(`.home-card[href="#${view}"]`)
      await page.waitForSelector('#panel [data-period=week][aria-pressed=true]')
      await page.waitForSelector('#world[data-fold=done][data-intro=done]')
      assert.equal(await page.getAttribute('#panel .period-nav time', 'title'), '2026-12-28 至 2027-01-03')
      if (view === 'focus') {
        assert.equal(await page.locator('.session').count(), n)
        assert.equal(await total(), '180 min')
        assert.equal(await page.textContent('#focus-rail-minutes'), '180 MIN / WEEK')
        await page.click('.rotor-time button')
        await choose('day')
        assert.equal(await total(), '60 min')
        await step('earlier')
        assert.equal(await total(), '65 min')
        assert.equal(await page.getAttribute('#world', 'data-focus-running'), 'true')
        await page.click('.rotor-time button')
      } else {
        assert.equal(await count(), n, view)
        if (view === 'expenses') {
          assert.equal(await total(), '¥135.30')
          await page.click('.stat[data-category="餐饮"]')
          assert.equal(await count(), 2)
          assert.match(await page.textContent('.subtotal'), /¥24.50/)
        }
        if (view === 'tasks') {
          await page.click('[data-act=filter][data-index="1"]')
          assert.equal(await count(), 6)
        }
        if (view === 'notes') {
          await page.fill('.search input', '串口')
          assert.equal(await count(), 2)
        }
        const slide = page.locator('.slip').first()
        const id = await slide.getAttribute('data-id')
        await slide.locator('> [data-act=extract]').click()
        await page.waitForSelector('#world[data-card=open]')
        assert.equal(await page.getAttribute('.paper-card', 'data-id'), id)
        await step('later')
        await page.waitForSelector('#world[data-card=closed]')
        assert.equal(await count(), 0)
        assert.ok(await page.locator('#panel [data-act=later]').evaluate(el => el === document.activeElement))
        await step('present')
        if (view === 'expenses') {
          await page.click('#panel [data-act=add]')
          await page.fill('#editor [name=text]', '跨年午餐')
          await page.fill('#editor [name=amount]', '10.00')
          await page.fill('#editor [name=date]', '2027-01-01')
          await page.click('#editor [type=submit]')
          assert.equal(await total(), '¥145.30')
          assert.equal(await page.locator('[data-act=return-month]').count(), 0)
          await page.locator('.expense-row').first().click()
          await page.fill('#editor [name=date]', '2027-01-04')
          await page.click('#editor [type=submit]')
          assert.equal(await total(), '¥10.00')
          await page.click('[data-act=return-month]')
          assert.equal(await total(), '¥135.30')
        }
        if (view === 'notes') {
          assert.equal(await page.inputValue('.search input'), '串口')
          await choose('day')
          assert.equal(await count(), 1)
        }
      }
      await goHome()
      await page.waitForSelector('.home-dashboard [data-period=week][aria-pressed=true]')
    }
    await choose('day')
    await page.clock.setFixedTime(new Date('2027-01-01T00:00:01'))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    const dateInput = '.home-dashboard input[type=date]'
    assert.equal(await page.inputValue(dateInput), '2027-01-01')
    assert.deepEqual(await getTotals(), ['0 / 1', '00 MIN', '¥0.00', '00'])
    await step('earlier')
    await page.clock.setFixedTime(new Date('2027-01-02T00:00:01'))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    assert.equal(await page.inputValue(dateInput), '2026-12-31')
    await page.click('.home-card-notes')
    await page.click('#panel [data-act=add]')
    assert.equal(await page.inputValue('#editor input[type=date]'), '2026-12-31')
    await page.fill('#editor textarea', '新年随记')
    await page.fill('#editor [name=date]', '2027-01-02')
    await page.click('#editor [type=submit]')
    await page.click('#toast button')
    assert.equal(await count(), 1)
    assert.equal(await page.inputValue('#panel input[type=date]'), '2027-01-02')
    assert.equal(await page.textContent('.slip .note-row:focus span'), '新年随记')
    assert.deepEqual(errors, [])
    assert.equal(await page.evaluate(() => localStorage.getItem('pirten.local.v1')), null)
  } finally {
    await page.close()
  }
}
