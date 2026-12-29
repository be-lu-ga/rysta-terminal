import assert from 'node:assert/strict'
import { json } from 'node:stream/consumers'
import { fresh } from '../src/data.js'
import { replaceStored, stored } from './storage-helper.mjs'

async function conflictingWrite(browser, url) {
  const page = await browser.newPage()
  try {
    await page.goto(url)
    await page.waitForSelector('body[data-view=home]')
    await page.click('.notes [data-act=add]')
    await page.fill('textarea', '此窗口的草稿')
    // Queue a competing commit just before the editor opens its write transaction.
    await page.evaluate(() => {
      const transaction = IDBDatabase.prototype.transaction
      IDBDatabase.prototype.transaction = function (...args) {
        if (args[1] === 'readwrite') {
          IDBDatabase.prototype.transaction = transaction
          const store = this.transaction('snapshots', 'readwrite').objectStore('snapshots')
          const read = store.get('current')
          read.onsuccess = () => {
            const row = read.result
            row.data.notes[0].text = '另一个窗口先保存'
            row.revision++
            store.put(row)
          }
        }
        return transaction.apply(this, args)
      }
    })
    await page.click('#editor [type=submit]')
    await page.waitForFunction(() => !document.querySelector('#editor [aria-busy=true]'))
    assert.equal((await stored(page)).notes[0].text, '另一个窗口先保存')
    assert.equal(await page.inputValue('textarea'), '此窗口的草稿')
    assert.match(await page.innerText('#toast'), /存档已更新/)
    await page.click('#editor [type=submit]')
    await page.waitForSelector('#editor', { state: 'hidden' })
    assert.deepEqual((await stored(page)).notes.slice(0, 2).map(n => n.text), ['此窗口的草稿', '另一个窗口先保存'])
  } finally {
    await page.close()
  }
}

async function storageRecovery(browser, url) {
  const page = await browser.newPage()
  try {
    await page.addInitScript(() => {
      if (!location.search) Object.defineProperty(window, 'indexedDB', { value: undefined })
    })
    await page.goto(url)
    await page.waitForSelector('body[data-view=home]')
    assert.match(await page.textContent('#storage'), /兼容存储/)
    for (const text of ['第一条', '第二条']) {
      await page.click('.notes [data-act=add]')
      await page.fill('textarea', text)
      await page.click('#editor [type=submit]')
      await page.waitForFunction(() => !document.querySelector('#editor [aria-busy=true]'))
      assert.ok(await page.isHidden('#editor'), await page.textContent('#toast'))
    }
    await page.goto(`${url}?recovered=1`)
    await page.waitForSelector('body[data-view=home]')
    const data = await stored(page)
    assert.deepEqual(data.notes.slice(0, 2).map(n => n.text), ['第二条', '第一条'])
    await page.goto(url)
    await page.waitForSelector('body[data-view=home]')
    assert.equal(await page.textContent('#storage'), '只读模式')
    assert.equal(await page.evaluate(() => localStorage.getItem('pirten.local.v1')), null)
    await page.goto(`${url}?recovered=1`)
    await page.waitForSelector('body[data-view=home]')
    assert.deepEqual(await stored(page), data)
    await replaceStored(page, { ...data, format: 'invalid' })
    await page.reload()
    await page.waitForSelector('body[data-view=home]')
    assert.equal(await page.textContent('#storage'), '只读模式')
    assert.equal((await stored(page)).format, 'invalid')
    assert.equal(await page.evaluate(() => localStorage.getItem('pirten.local.v1')), null)
    await page.click('[data-act=settings]')
    await page.setInputFiles('#restore', {
      name: 'recovery.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data))
    })
    await page.click('#editor [data-act=confirm]')
    await page.waitForSelector('#editor', { state: 'hidden' })
    assert.equal(await page.textContent('#storage'), '本地数据库')
    assert.deepEqual(await stored(page), data)
  } finally {
    await page.close()
  }
}

async function interruptedMigration(browser, url) {
  const page = await browser.newPage()
  const old = fresh('2026-12-28', true)
  old.notes[0].text = '迁移中断不能丢失的旧记录'
  try {
    await page.addInitScript(raw => {
      if (location.search) return
      localStorage.setItem('pirten.local.v1', raw)
      IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError') }
    }, JSON.stringify(old))
    await page.goto(url)
    await page.waitForSelector('body[data-view=home]')
    assert.match(await page.textContent('#storage'), /兼容存储/)
    assert.match(await page.textContent('#notes'), /迁移中断不能丢失的旧记录/)
    assert.equal(await stored(page), null)
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('pirten.local.v1'))), old)
    await page.click('[data-act=settings]')
    const download = page.waitForEvent('download')
    await page.click('#editor [data-act=export]')
    assert.deepEqual(await json(await (await download).createReadStream()), old)
    await page.goto(`${url}?retry=1`)
    await page.waitForSelector('body[data-view=home]')
    assert.deepEqual(await stored(page), old)
    assert.equal(await page.evaluate(() => localStorage.getItem('pirten.local.v1')), null)
  } finally {
    await page.close()
  }
}

export async function storageChecks(browser, url) {
  await conflictingWrite(browser, url)
  await storageRecovery(browser, url)
  await interruptedMigration(browser, url)
  const freshContext = await browser.newContext()
  try {
    const pages = await Promise.all([freshContext.newPage(), freshContext.newPage()])
    await Promise.all(pages.map(page => page.goto(url)))
    const ids = await Promise.all(pages.map(async page => {
      await page.waitForSelector('body[data-view=home]')
      assert.equal(await page.textContent('#storage'), '本地数据库')
      return page.getAttribute('#tasks .check', 'data-id')
    }))
    assert.equal(ids[0], ids[1])
  } finally {
    await freshContext.close()
  }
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
