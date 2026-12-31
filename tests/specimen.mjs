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
      await page.waitForSelector('#world[data-intro=done][data-fold=done]')
      const row = page.locator('.slip > [data-act=extract]').first()
      if (mobile) await row.tap()
      else {
        await row.focus()
        await page.keyboard.press('Enter')
      }
      await page.waitForSelector('#world[data-card=open] ~ #cassette:not([inert])')
      const record = () => page.getAttribute('#cassette .paper-card', 'data-id')
      const selected = await record()
      const inspect = page.locator('#cassette [data-act=inspect-file]')
      assert.ok(await inspect.isVisible(), 'no inspection entry on the pinned archive card')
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
      assert.equal(await page.getAttribute('#world', 'data-card'), 'open')
      assert.equal(await record(), selected)
      assert.ok(await inspect.evaluate(el => el === document.activeElement), 'lost focus on return to the reader')
      assert.deepEqual(errors, [])
    } finally {
      await page.close()
    }
  }
}
