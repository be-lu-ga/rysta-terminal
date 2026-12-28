import assert from 'node:assert/strict'
import { fresh } from '../src/data.js'
import { stored } from './storage-helper.mjs'

export async function storageChecks(browser, url) {
  const context = await browser.newContext({ viewport: { width: 1024, height: 760 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  const legacy = fresh('2026-12-28', true)
  legacy.settings.dark = true
  await context.addInitScript(raw => localStorage.setItem('pirten.local.v1', raw), JSON.stringify(legacy))
  try {
    await page.goto(url)
    await page.waitForSelector('body[data-view=home]')
    assert.equal(await page.textContent('#storage'), '本地数据库')
    assert.equal(await page.evaluate(() => localStorage.getItem('pirten.local.v1')), null)
    assert.deepEqual(await stored(page), legacy)
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('pirten.local.v1.pref')).dark), true)

    await page.click('[data-act=add][data-kind=notes]')
    await page.fill('#editor textarea', '迁移后的新随记')
    await page.click('#editor [type=submit]')
    await page.waitForSelector('#editor', { state: 'hidden' })
    assert.equal((await stored(page)).notes[0].text, '迁移后的新随记')

    await page.click('[data-act=add][data-kind=notes]')
    await page.fill('#editor textarea', '写入失败仍保留')
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (...args) {
        IDBObjectStore.prototype.put = put
        throw new DOMException('full', 'QuotaExceededError')
      }
    })
    await page.click('#editor [type=submit]')
    await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('本地空间已满'))
    assert.match(await page.textContent('#toast'), /本地空间已满/)
    assert.equal(await page.inputValue('#editor textarea'), '写入失败仍保留')
    assert.equal((await stored(page)).notes[0].text, '迁移后的新随记')
  } finally {
    await context.close()
  }
}
