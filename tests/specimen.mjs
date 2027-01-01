import assert from 'node:assert/strict'

// Sample the composited canvas: a stopped WebGL renderer may have released its drawing buffer.
async function frame(canvas) {
  await canvas.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const png = await canvas.screenshot({ scale: 'css' })
  return canvas.evaluate(async (_, bytes) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(bytes), c => c.charCodeAt(0))]))
    const ctx = document.createElement('canvas').getContext('2d')
    ctx.drawImage(image, 0, 0, 96, 72)
    return Array.from(ctx.getImageData(0, 0, 96, 72).data.filter((_, i) => i % 4 === 1))
  }, png.toString('base64'))
}

export async function specimenChecks(browser, url) {
  for (const mobile of [false, true]) {
    const viewport = mobile ? { width: 320, height: 640 } : { width: 1440, height: 900 }
    const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile,
      reducedMotion: mobile ? 'reduce' : 'no-preference' })
    page.setDefaultTimeout(30000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const dialog = page.locator('#specimen')
    const canvas = dialog.locator('canvas')
    const state = value => page.waitForSelector(`#specimen[open][data-state=${value}]`)
    const click = button => mobile ? button.tap() : button.click()
    const action = part => click(dialog.locator(`[data-part=${part}]`))
    const changed = (a, b) => a.filter((n, i) => Math.abs(n - b[i]) > 20).length
    try {
      await page.goto(`${url}?demo=1#notes`)
      await page.waitForSelector('#panel.blog[open] .post')
      assert.ok(await page.locator('#world').isHidden(), 'blog still has a 3D background')
      assert.equal(await page.locator('body:is([data-scene=loading],[data-scene=ready])').count(), 0,
        'opening the blog initialized the model renderer')
      const row = page.locator('.slip > [data-act=extract]').first()
      const selected = await page.locator('.post').first().getAttribute('data-id')
      if (mobile) await row.tap()
      else {
        await row.focus()
        await page.keyboard.press('Enter')
      }
      const article = page.locator(`.blog-article[data-id="${selected}"]`)
      await article.waitFor()
      assert.deepEqual(await article.locator('.post-toolbar button').allTextContents(), ['返回随记', '编辑'])
      assert.equal(await article.locator('[data-act=inspect-file]').count(), 0)
      await click(article.locator('[data-act=back-notes]'))
      await page.selectOption('.search select', 'tasks')
      const task = await page.locator('.slip').first().getAttribute('data-id')
      await click(row)
      const card = page.locator(`#cassette .paper-card[data-id="${task}"]`)
      const inspect = card.locator('[data-act=inspect-file]')
      await click(inspect)
      await state('assembled')
      assert.ok(await dialog.evaluate(el => el.matches(':modal') && el.contains(document.activeElement) &&
        el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1))
      const closed = await frame(canvas)
      await action('explode')
      await state('exploded')
      const open = await frame(canvas)
      assert.ok(changed(closed, open) > 160, 'exploding the file did not separate visible layers')
      await action('assemble')
      await state('assembled')
      assert.ok(changed(closed, await frame(canvas)) < 100, 'reassembly left displaced parts')

      const box = await canvas.boundingBox()
      const x = box.x + box.width / 2, y = box.y + box.height / 2
      if (mobile) {
        const cdp = await page.context().newCDPSession(page)
        const touch = (type, dx) => cdp.send('Input.dispatchTouchEvent', {
          type, touchPoints: dx === undefined ? [] : [{ x: x + dx, y, id: 0 }]
        })
        await touch('touchStart', 0)
        await touch('touchMove', 30)
        await touch('touchMove', 80)
        await touch('touchEnd')
        await cdp.detach()
      } else {
        await page.mouse.move(x, y)
        await page.mouse.down()
        await page.mouse.move(x + 140, y - 60, { steps: 8 })
        await page.mouse.up()
      }
      assert.ok(changed(closed, await frame(canvas)) > 160, 'drag did not rotate the file')
      await action('reset')
      assert.ok(changed(closed, await frame(canvas)) < 100, 'view reset missed the initial pose')
      if (mobile) await action('close')
      else await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
      assert.ok(await card.isVisible())
      assert.equal(new URL(page.url()).hash, '#notes')
      assert.ok(await inspect.evaluate(el => el === document.activeElement), 'lost focus on return to the reader')
      assert.deepEqual(errors, [])
    } finally {
      await page.close()
    }
  }
}
