import assert from 'node:assert/strict'

export async function gestures(browser, url) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  page.setDefaultTimeout(20000)
  const failures = []
  page.on('pageerror', error => failures.push(error.message))
  try {
    await page.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype
      const draw = proto.drawElementsInstanced
      window.framesDrawn = 0
      proto.drawElementsInstanced = function (...args) {
        if (this.canvas.id === 'world') window.framesDrawn++
        return draw.apply(this, args)
      }
    })
    await page.goto(`${url}?demo=1#tasks`)
    const closed = '#world[data-card=closed][data-intro=done][data-fold=done]'
    await page.waitForSelector(closed)
    const box = await page.locator('#world').boundingBox()
    const x = box.x + box.width / 2, y = box.y + box.height / 2
    const card = page.locator('#cassette')
    const settle = async () => {
      for (let attempt = 0; attempt < 20; attempt++) {
        await page.evaluate(() => { window.framesDrawn = 0 })
        await page.waitForTimeout(150)
        if (!(await page.evaluate(() => window.framesDrawn))) return
      }
    }
    const idle = async state => {
      await settle()
      await page.evaluate(() => { window.framesDrawn = 0 })
      await page.waitForTimeout(1050)
      const count = await page.evaluate(() => window.framesDrawn)
      if (count) failures.push(`${state}: ${count} unexpected draws`)
    }

    for (const type of ['blur', 'pointercancel']) {
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.evaluate(type => {
        if (type === 'blur') window.dispatchEvent(new Event(type))
        else document.querySelector('#world').dispatchEvent(new PointerEvent(type, { pointerId: 1 }))
      }, type)
      await page.mouse.up()
      if (await card.isVisible()) {
        failures.push(`${type} opened a card`)
        await page.keyboard.press('Escape')
        await page.waitForSelector(closed)
      }
    }

    const cdp = await page.context().newCDPSession(page)
    const touch = (type, xs, top = y) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: xs.map((x, id) => ({ x, y: top, id }))
    })
    await touch('touchStart', [x - 30])
    await touch('touchStart', [x - 30, x + 30])
    await touch('touchMove', [x - 53, x + 53])
    await touch('touchCancel', [])
    await page.waitForFunction(() => Number(document.querySelector('#world').dataset.zoom) > 1.5)
    await page.waitForTimeout(520)
    assert.ok(await card.isHidden(), 'pinch opened a card')
    assert.ok(await page.locator('.plate').last().evaluate(el =>
      !el.getContext('2d').getImageData(0, 0, el.width, el.height).data.some(n => n)), 'pinch triggered survey')
    // A queued frame can be timestamped before a newly received survey click.
    await page.locator('[data-act=survey]').evaluate(button => {
      const start = performance.now() + 100
      performance.now = () => start
      try { button.click() } finally { delete performance.now }
    })
    await page.waitForTimeout(180)
    assert.deepEqual(failures, [], 'survey failed on an earlier frame timestamp')
    await page.tap('[data-act=survey]')
    await page.waitForFunction(() => {
      const overlay = document.querySelectorAll('.plate')[1]
      return overlay.getContext('2d').getImageData(0, 0, overlay.width, overlay.height).data
        .reduce((n, v, i) => n + Number(i % 4 === 3 && !!v), 0) > 1000
    })
    assert.ok(await card.isHidden(), 'survey opened a card')
    await page.touchscreen.tap(x, y)
    await page.waitForSelector('#world[data-card=open]')
    const checkReader = async () => {
      const world = await page.locator('#world').boundingBox()
      const paper = await card.boundingBox()
      const nav = await page.locator('nav').boundingBox()
      if (world) {
        const above = paper.y - Math.max(0, world.y)
        assert.ok(above >= 100 || paper.x - world.x >= 250, 'reading card covers the break')
      } else {
        const header = await page.locator('body > header').boundingBox()
        assert.ok(paper.y >= header.y + header.height, 'header covers the reader')
      }
      assert.ok(paper.y >= 0 && paper.x >= 0 && paper.x + paper.width <= page.viewportSize().width, 'reader outside viewport')
      assert.ok(paper.y + paper.height <= nav.y, 'navigation covers the reading controls')
      return paper
    }
    const position = await checkReader()
    await page.waitForTimeout(3400)
    await page.evaluate(() => { window.framesDrawn = 0 })
    await page.waitForTimeout(650)
    assert.ok(await page.evaluate(() => window.framesDrawn > 4), 'reading froze after the launch')
    assert.deepEqual(await card.boundingBox(), position, 'background drift moved the reading surface')
    const record = () => page.getAttribute('#cassette article', 'data-id')
    const first = await record()
    const swipe = async (dx, end) => {
      await touch('touchStart', [x], position.y + 24)
      await touch('touchMove', [x + dx], position.y + 24)
      await touch(end, [])
    }
    await swipe(100, 'touchCancel')
    await swipe(14, 'touchEnd')
    assert.equal(await record(), first, 'a cancelled or short swipe turned the page')
    await swipe(-100, 'touchEnd')
    await page.waitForSelector('#cassette:not([inert])')
    assert.notEqual(await record(), first)
    await swipe(100, 'touchEnd')
    await page.waitForSelector('#cassette:not([inert])')
    assert.equal(await record(), first)
    await page.tap('[data-act=eject]')
    await page.waitForSelector(closed)
    await page.tap('nav a[href="#focus"]')
    await page.waitForSelector('#world[data-form=turbine][data-fold=done]')
    await settle()
    await page.evaluate(() => {
      window.progressChanges = 0
      const observer = new MutationObserver(records => { window.progressChanges += records.length })
      observer.observe(document.querySelector('#world'), { attributeFilter: ['data-focus-progress', 'data-task-progress'] })
      window.stopObserving = () => observer.disconnect()
    })
    await idle('focus standby')
    assert.equal(await page.evaluate(() => {
      window.stopObserving()
      return window.progressChanges
    }), 0, 'standby rewrote the progress indicators')
    await page.tap('.rotor-time button')
    await page.waitForSelector('#world[data-phase=running]')
    await page.tap('.rotor-time button')
    await page.waitForSelector('#world[data-phase=paused]')
    await page.waitForTimeout(1300)
    await idle('focus paused')
    await page.tap('nav a[href="#home"]')
    await page.waitForSelector('body[data-view=home]')
    await idle('home')

    await page.setViewportSize({ width: 320, height: 640 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 34 } })
    const touchTargets = buttons => buttons.length > 0 && buttons.every(b => b.offsetWidth >= 44 && b.offsetHeight >= 44)
    const periodButtons = page.locator('.period-modes:visible button')
    await page.tap('.home-dashboard [data-period=week]')
    assert.ok(await periodButtons.evaluateAll(touchTargets), 'workspace period button shrank on selection')
    await page.goto(`${url}?demo=1#notes`)
    // A hash change alone does not reload the demo's motion preference.
    await page.reload()
    await page.waitForSelector('#panel.blog[open] .post')
    assert.ok(await page.locator('#world').isHidden())
    const fits = el => el.scrollWidth <= el.clientWidth + 1
    assert.ok(await page.locator('#panel.blog').evaluate(fits), 'blog overflows at 320px')
    await page.tap('#panel [data-period=month]')
    assert.ok(await periodButtons.evaluateAll(touchTargets), 'panel period button shrank on selection')
    assert.ok(await page.locator('.post > button').evaluateAll(touchTargets), 'small article control at 320px')
    await page.locator('.slip > [data-act=extract]').last().tap()
    const article = page.locator('.blog-article')
    await article.waitFor()
    const post = () => article.getAttribute('data-id')
    const original = await post()
    assert.ok(await card.isHidden())
    assert.ok(await page.locator('.post-toolbar button').evaluateAll(touchTargets))
    assert.equal(await page.innerText('.post-note strong'), 'Rysta')
    assert.ok(await page.locator('.post-note').isVisible())
    assert.ok(await page.locator('.post-title').evaluate(el => el.getBoundingClientRect().bottom <
      document.querySelector('header nav').getBoundingClientRect().top), 'article title below the fold')
    assert.equal(await page.locator('.post-nav').evaluate(el => getComputedStyle(el).position), 'static')
    const next = await page.locator('.post-nav button').last().getAttribute('data-id')
    await touch('touchStart', [210], 292)
    await touch('touchMove', [100], 292)
    await touch('touchEnd', [])
    await page.waitForSelector(`.blog-article[data-id="${next}"]`)
    assert.notEqual(await post(), original, 'swiping the article did not turn the page')
    await page.keyboard.press('ArrowLeft')
    await page.waitForSelector(`.blog-article[data-id="${original}"]`)
    await idle('reduced-motion reading')
    await page.tap('.post-toolbar [data-act=edit]')
    assert.ok(await page.locator('#editor textarea').evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 16),
      'mobile editor text is smaller than 16px')
    await page.setViewportSize({ width: 320, height: 330 })
    await page.fill('#editor textarea', '长随记\n# 采样\n' + '纵向滚动测试\n'.repeat(30) +
      '\n## 结果\n' + '测试正文\n'.repeat(30))
    assert.ok(await page.locator('#editor').evaluate(fits), 'editor overflows the narrow viewport')
    await page.tap('#editor [type=submit]')
    await page.waitForSelector('#editor', { state: 'hidden' })
    await page.setViewportSize({ width: 320, height: 640 })
    assert.ok(await page.evaluate(() => document.querySelector('#toast').getBoundingClientRect().bottom <=
      document.querySelector('nav').getBoundingClientRect().top), 'toast overlaps navigation in the safe area')
    assert.deepEqual(await page.locator('.post-toc button').allTextContents(), ['采样', '结果'])
    await page.tap('.post-toc button:has-text("结果")')
    await page.waitForFunction(() => {
      const heading = document.querySelector('.post-body h2:last-of-type').getBoundingClientRect()
      return heading.top >= document.querySelector('body > header').getBoundingClientRect().bottom && heading.bottom < innerHeight
    })
    const beforeDrag = await page.evaluate(() => scrollY)
    assert.ok(beforeDrag > 0)
    const drag = (type, offset) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: offset === undefined ? [] : [{ x: 160, y: 340 - offset, id: 0 }]
    })
    await drag('touchStart', 0)
    await drag('touchMove', 30)
    await drag('touchMove', 70)
    await drag('touchEnd')
    await page.waitForFunction(y => scrollY > y, beforeDrag)
    assert.equal(await post(), original)
    await page.setViewportSize({ width: 667, height: 375 })
    assert.equal(await post(), original)
    assert.ok(await article.evaluate(fits))
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} })
    await cdp.detach()
    for (const width of [900, 901, 1119, 1120, 1440, 1920, 361, 320]) {
      await page.setViewportSize({ width, height: 680 })
      await page.waitForFunction(() => {
        const box = document.querySelector('.blog-article').getBoundingClientRect()
        return Math.abs(box.x + box.width / 2 - innerWidth / 2) < 1 && box.width > 280
      })
      assert.equal(await post(), original)
      assert.ok(await article.evaluate(fits), `article overflows at ${width}px`)
      assert.ok(await page.locator('.post-toolbar').evaluate(fits))
      assert.ok(await page.locator('.post-nav').evaluate(fits))
      if (width === 1440) {
        assert.ok(await page.evaluate(() => {
          const toc = document.querySelector('.post-toc')
          scrollTo(0, document.querySelector('.post-layout').getBoundingClientRect().top + scrollY)
          return toc.getBoundingClientRect().bottom <= document.querySelector('.post-note').getBoundingClientRect().top
        }), 'sticky table of contents covers the author')
      }
    }
    assert.deepEqual(failures, [])
  } finally {
    await page.close()
  }
}
