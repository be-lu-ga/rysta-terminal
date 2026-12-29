import assert from 'node:assert/strict'

export async function reviewChecks(browser, url) {
  const page = await browser.newPage({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true })
  page.setDefaultTimeout(20000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.clock.setFixedTime(new Date('2026-12-31T20:00:00'))
    await page.goto(`${url}?demo=1`)
    await page.waitForSelector('.home-dashboard [data-act=review]')
    await page.click('[data-act=review]')
    await page.waitForSelector('#editor .review-grid')
    assert.equal(await page.textContent('#editor .review-stat:nth-child(1) strong'), '4 / 10')
    assert.equal(await page.textContent('#editor .review-stat:nth-child(2) strong'), '180 min')
    assert.equal(await page.textContent('#editor .review-stat:nth-child(3) strong'), '¥135.30')
    assert.equal(await page.textContent('#editor .review-stat:nth-child(4) strong'), '4 天')
    assert.match(await page.textContent('#editor .review-section'), /下一步/)
    assert.ok(await page.locator('#editor').evaluate(el => el.scrollWidth <= el.clientWidth),
      'weekly review overflows the narrow mobile dialog')
    await page.click('#editor [data-act=review-go]')
    await page.waitForSelector('body[data-view=tasks] #panel [data-period=week][aria-pressed=true]')
    assert.equal(await page.getAttribute('#panel [data-act=filter][data-index="0"]', 'aria-pressed'), 'true')
    assert.ok(await page.locator('#panel .slip').count() > 0)
    assert.deepEqual(errors, [])
  } finally {
    await page.close()
  }
}
