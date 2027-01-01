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
    assert.equal(await page.locator('#panel .period-modes').evaluate(el => el.getAnimations().length), 0)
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
    await page.waitForSelector('#panel .slip', { state: 'hidden' })
    assert.ok(await page.locator('#panel-title').isVisible(), 'zoom hid the panel heading')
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
    assert.ok(await page.locator('#figure-stat').evaluate(el => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return range.getClientRects().length === 1
    }), 'model name squeezed the empty task readout onto multiple lines')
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

async function checkPeriodPosition(page) {
  const bar = page.locator('#panel .panel-controls')
  const side = await bar.boundingBox()
  for (const opening of [true, false]) {
    const target = opening ? '#world.reading[data-card=open]' : '#world[data-card=closed]:not(.reading)'
    const sample = await bar.evaluateHandle((el, target) => {
      const row = document.querySelector('.entries > .slip')
      const source = row.getBoundingClientRect()
      const card = document.querySelector('#cassette')
      const buttons = [...el.querySelectorAll('button:enabled, input')]
      return () => {
        const box = el.getBoundingClientRect()
        const sheet = card.getBoundingClientRect()
        const gap = source.left - sheet.x - sheet.width / 2
        const face = document.querySelector('.transfer-face')?.getBoundingClientRect()
        return { x: box.x, y: box.y, width: box.width, height: box.height, scroll: el.closest('#panel').scrollLeft,
          done: !!document.querySelector(target),
          origin: face?.width ? face.x : null,
          expanding: face && face.width > source.width + 10 && face.width < 470 &&
            face.x < source.x - 20 && Math.abs(face.x - sheet.x) < 2 && Math.abs(face.width - sheet.width) < 2,
          beside: face?.width && sheet.width > 60 && sheet.height > 30 && gap > 0 && gap < 130 &&
            Math.abs(sheet.y + sheet.height / 2 - source.y - source.height / 2) < 60,
          live: buttons.every(button => {
            const r = button.getBoundingClientRect()
            return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          }) }
      }
    }, target)
    const read = () => sample.evaluate(fn => fn())
    const path = [await read()]
    if (opening) await page.locator('.slip > [data-act=extract]').first().press('Enter')
    else await page.keyboard.press('Escape')
    // Advance one scene frame, then read its DOM before the next frame can run.
    for (let ms = 0; ms < 2000 && !path.at(-1).done; ms += 16) {
      await page.clock.runFor(16)
      path.push(await read())
    }
    await sample.dispose()
    assert.ok(path.at(-1).done, `pickup did not reach ${target} within 2s of scene time`)
    assert.deepEqual(await bar.boundingBox(), side, 'the date controls left the upper right corner')
    assert.ok(path.every(p => Object.keys(side).every(key => Math.abs(side[key] - p[key]) < 1)),
      'the date controls moved during pickup')
    assert.ok(path.every(p => p.live), 'the date controls were blocked during pickup')
    assert.ok(path.some(p => p.expanding), 'side card never became the reading surface')
    if (opening) assert.ok(Math.abs(path.find(p => p.origin !== null).origin - side.x) < 2, 'side card jumped on its first frame')
    assert.ok(path.every(p => !p.scroll), 'the returning row scrolled the period controls sideways')
    if (opening) assert.ok(path.some(p => p.beside), 'the sheet did not unfold beside the visible task')
  }
}

export async function periodMotion(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })
  page.setDefaultTimeout(20000)
  try {
    await page.clock.install({ time: new Date('2026-12-31T19:00:00') })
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
    await page.waitForFunction(() => window.draws > 4 && document.querySelector('#world').dataset.idle === 'true')
    assert.ok(await clearOverlay(), 'period switch drew lines over the rotor')
    await page.evaluate(() => { window.draws = 0 })
    await page.waitForTimeout(320)
    assert.equal(await page.evaluate(() => window.draws), 0, 'period sweep left the idle rotor running')
    assert.ok(await clearOverlay())
    assert.equal(await page.textContent('.rotor-time .time-left'), '25:00')
    await page.click('nav a[href="#tasks"]')
    await page.waitForSelector('#world[data-form=mobius][data-fold=done]')
    await page.clock.pauseAt(new Date('2026-12-31T20:00:00'))
    await checkPeriodPosition(page)
    await page.clock.resume()
    // A low but clickable header should not pull the rest of its row into view on pickup.
    await page.setViewportSize({ width: 920, height: 600 })
    const low = page.locator('.slip > [data-act=extract]').nth(3)
    await low.evaluate(el => {
      el.scrollIntoView({ block: 'end' })
      el.closest('#panel').scrollTop += 16
    })
    const header = await low.boundingBox()
    const y = await page.locator('#panel').evaluate(el => el.scrollTop)
    await page.mouse.click(header.x + header.width / 2, header.y + header.height / 2)
    await page.waitForSelector('#world.reading')
    assert.equal(await page.locator('#panel').evaluate(el => el.scrollTop), y, 'pickup scrolled the list')
    await page.waitForSelector('#world[data-card=open]')
    assert.ok(await page.locator('#panel h2').evaluate(el => {
      const title = el.getBoundingClientRect()
      const period = document.querySelector('#panel .period-modes').getBoundingClientRect()
      return title.top >= document.querySelector('header').getBoundingClientRect().bottom &&
        title.bottom <= period.top && Math.abs(title.right - period.right) < 1 &&
        [...el.querySelectorAll('button')].every(button => {
          const r = button.getBoundingClientRect()
          return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        })
    }), 'scrolled pickup left the heading or its actions behind')
    await page.keyboard.press('Escape')
    await page.waitForSelector('#world[data-card=closed]:not(.reading)')
    await page.setViewportSize({ width: 1440, height: 900 })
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
    const peak = page.locator('.home-card-ledger .trace i.peak').first()
    await peak.hover()
    assert.equal(await page.getAttribute('.home-card-ledger em', 'data-reading'), await peak.getAttribute('data-reading'))
    await step('earlier')
    assert.deepEqual(await getTotals(), ['0 / 0', '00 MIN', '¥0.00', '00'])
    await step('present')
    await choose('week')
    assert.deepEqual(await getTotals(), ['4 / 10', '180 MIN', '¥135.30', '07'])
    const caption = page.locator('.home-card-notes em')
    // Adjacent empty weeks have identical counts, but their dates must still advance.
    for (const monday of ['01-04', '01-11']) {
      await step('later')
      await page.locator('.home-card-notes .trace i').first().hover()
      assert.equal(await caption.getAttribute('data-reading'), `${monday} · 0 篇`)
      await page.mouse.move(1, 1)
      assert.equal(await caption.getAttribute('data-reading'), null)
    }
    await step('present')
    for (const [view, n] of Object.entries({ tasks: 10, focus: 6, expenses: 6, notes: 7 })) {
      await page.click(`.home-card[href="#${view}"]`)
      await page.waitForSelector('#panel [data-period=week][aria-pressed=true]')
      if (view === 'notes') assert.ok(await page.locator('#world').isHidden())
      else await page.waitForSelector('#world[data-fold=done][data-intro=done]')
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
        const recap = page.locator('.session [data-act=recap]')
        assert.equal(await recap.count(), 2, 'earlier sessions lost their recap action while the timer ran')
        await recap.last().click()
        assert.match(await page.innerText('.recap-session'), /2026-12-30 · 16:15 结束 · 45 分钟/)
        await page.check('#editor [name=reviewDays][value="7"]')
        await page.click('#editor [type=submit]')
        await page.waitForSelector('#editor', { state: 'hidden' })
        assert.ok(await recap.last().evaluate(el => el === document.activeElement))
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
          const source = page.getByRole('combobox', { name: '档案来源' })
          assert.equal(await source.inputValue(), 'notes')
          for (const [kind, count] of [['tasks', 10], ['sessions', 6], ['notes', 7]]) {
            await source.selectOption(kind)
            assert.equal(await page.locator(`.slip[data-kind="${kind}"]`).count(), count)
            assert.ok(await source.evaluate(el => el === document.activeElement))
            assert.equal(await page.getAttribute('nav [aria-current=page]', 'href'), '#notes')
            assert.equal(await page.getAttribute('#panel [aria-pressed=true]', 'data-period'), 'week')
            if (kind !== 'notes') {
              const first = page.locator('.slip').first()
              const id = await first.getAttribute('data-id')
              await first.locator('> [data-act=extract]').click()
              await page.waitForSelector(`#cassette .paper-card[data-kind="${kind}"][data-id="${id}"] .paper-text:focus`)
              assert.equal(new URL(page.url()).hash, '#notes')
              await page.keyboard.press('Escape')
              await page.waitForSelector(`.slip[data-id="${id}"] > [data-act=extract]:focus`)
            }
          }
          await page.fill('.search input', '串口')
          assert.equal(await count(), 2)
        }
        const slide = page.locator('.slip').first()
        const id = await slide.getAttribute('data-id')
        await slide.locator('> [data-act=extract]').click()
        if (view === 'notes') {
          await page.waitForSelector(`.blog-article[data-id="${id}"] .post-title:focus`)
          await page.click('[data-act=back-notes]')
          await page.waitForSelector('#panel [data-period=week][aria-pressed=true]')
          assert.equal(await page.inputValue('.search input'), '串口')
        } else {
          await page.waitForSelector('#world[data-card=open]')
          assert.equal(await page.getAttribute('.paper-card', 'data-id'), id)
        }
        await step('later')
        if (view === 'notes') assert.ok(await page.locator('#cassette').isHidden())
        else await page.waitForSelector('#world[data-card=closed]')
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
