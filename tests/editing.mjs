import assert from 'node:assert/strict'
import { stored } from './storage-helper.mjs'

const save = '#editor [type=submit]'

async function sync(a, url) {
  const b = await a.context().newPage()
  await b.goto(url)
  await a.click('.notes [data-act=add]')
  const text = a.locator('#editor textarea')
  await text.fill('未保存的记录')
  await text.evaluate(el => el.setSelectionRange(1, 4))
  await b.click('[data-act=theme]')
  await a.waitForSelector('html[data-theme=dark]')
  assert.deepEqual(await text.evaluate(el => [el.closest('dialog').open, el.value, el.selectionStart, el.selectionEnd]),
    [true, '未保存的记录', 1, 4], 'theme sync interrupted the draft')
  await a.click(save)
  assert.equal((await stored(a)).settings.dark, true)
  await b.waitForSelector('#notes :text("未保存的记录")')
  await a.locator('#notes button').first().click()
  await text.fill('本机草稿')
  await b.locator('#notes button').nth(1).click()
  await b.fill('textarea', '其他记录')
  await b.click(save)
  await a.waitForSelector('#notes :text("其他记录")')
  assert.equal(await text.inputValue(), '本机草稿')
  const original = (await stored(a)).notes[0].id
  await b.locator('#notes button').first().click()
  await b.fill('textarea', '对端修改')
  await b.click(save)
  await a.waitForSelector('#editor .conflict:visible')
  assert.match(await a.innerText('.conflict'), /对端修改/)
  assert.equal(await text.inputValue(), '本机草稿')
  await a.click('[data-act=latest]')
  assert.equal(await text.inputValue(), '对端修改')
  await text.fill('另存这一份')
  await b.locator('#notes button').first().click()
  await b.click('[data-act=delete]')
  await b.getByRole('button', { name: '删除', exact: true }).click()
  await a.waitForSelector('.conflict:visible')
  assert.match(await a.innerText('.conflict'), /删除/)
  await a.click(save)
  await a.waitForSelector('#editor', { state: 'hidden' })
  const { notes } = await stored(a)
  assert.ok(!notes.some(r => r.id === original))
  assert.deepEqual(notes.slice(0, 2).map(r => r.text), ['另存这一份', '其他记录'])
}

async function draft(page) {
  await page.click('nav a[href="#notes"]')
  await page.waitForSelector('#panel.blog[open] .post')
  assert.equal(await page.getByRole('dialog', { name: '记录档案', exact: true }).count(), 1, 'unnamed archive panel')
  await page.locator('#panel .note-row').first().click()
  assert.equal(await page.getByRole('dialog', { name: '编辑随记', exact: true }).count(), 1, 'unnamed editor')
  const text = page.locator('textarea')
  const before = await text.inputValue()
  await text.fill('草稿 B')
  for (const exit of [() => page.keyboard.press('Escape'), () => page.click('#editor [data-act=close]'),
    () => page.mouse.click(8, 8), () => page.goBack()]) {
    await exit()
    await page.waitForFunction(() => !document.querySelector('#editor').open || document.querySelector('[data-act=keep]'))
    assert.ok(await page.isVisible('#editor'), 'draft silently discarded')
    await page.click('[data-act=keep]')
    assert.equal(await text.inputValue(), '草稿 B')
    assert.equal(new URL(page.url()).hash, '#notes')
  }
  await text.fill(before)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#editor', { state: 'hidden' })
  await page.click('#panel [data-act=add]')
  await text.fill('放弃这一份')
  await page.goBack()
  await page.click('[data-act=discard]')
  await page.waitForSelector('body[data-view=home]')
  assert.equal((await stored(page)).notes.length, 2)
  await page.click('.notes [data-act=add]')
  await text.fill('存储失败保留输入')
  const raw = await stored(page)
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      IDBObjectStore.prototype.put = put
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  await page.click(save)
  assert.equal(await text.inputValue(), '存储失败保留输入')
  assert.ok(await text.isVisible())
  assert.deepEqual(await stored(page), raw)
}

async function keyboard(page, url) {
  await page.goto(`${url}?demo=1#tasks`)
  await page.waitForSelector('#world[data-ready]')
  await page.locator('#panel .check').first().focus()
  await page.keyboard.press('Space')
  assert.ok(await page.locator('#panel .check[aria-checked=true]:focus').count(), 'task lost keyboard focus')
  await page.click('[data-act=filter][data-index="1"]')
  assert.equal(await page.locator('#panel .check').count(), 4)
  await page.click('#panel [data-period=all]')
  assert.equal(await page.locator('#panel .check').count(), 5)
  await page.locator('#panel .check').first().focus()
  for (let i = 0; i < 5; i++) {
    const count = await page.locator('#panel .check').count()
    await page.keyboard.press('Space')
    assert.equal(await page.locator('#panel .check').count(), count - 1)
    assert.ok(await page.locator('#panel :is(.check,[data-act=filter]):focus').count())
  }
}

async function fallback(page, url) {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      return name === 'webgl2' ? null : get.call(this, name, ...args)
    }
  })
  await page.goto(`${url}?fallback=1#focus`)
  await page.waitForSelector('#fallback:visible')
  assert.equal(await page.locator('[data-act=play]:visible').count(), 1, 'timer unavailable without WebGL')
  await page.click('.rotor-time button')
  await page.waitForSelector('.rotor-time [aria-label="暂停专注"]')
  assert.ok((await stored(page)).timer.until)
  await page.click('nav a[href="#notes"]')
  await page.locator('.post > [data-act=extract]').first().click()
  await page.waitForSelector('.blog-article .post-title:focus')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.post > [data-act=extract]:focus')
  await page.click('#panel [data-act=add]')
  await page.fill('textarea', '无 WebGL')
  await page.click(save)
  await page.waitForSelector('#editor', { state: 'hidden' })
  assert.equal((await stored(page)).notes[0].text, '无 WebGL')
  await page.click('[data-act=settings]')
  await page.uncheck('[data-setting=reduce]')
  await page.keyboard.press('Escape')
  await page.click('nav a[href="#tasks"]')
  await page.click('[data-act=filter][data-index="1"]')
  // The receipt only lives for the length of its animation, so record its seat while it is there.
  await page.evaluate(() => {
    window.__receipt = null
    const list = document.querySelector('#panel .entries')
    new MutationObserver(() => {
      const receipt = list.querySelector('.task-exit')
      if (receipt && !window.__receipt) {
        const children = [...list.children]
        window.__receipt = { index: children.indexOf(receipt), count: children.length }
      }
    }).observe(list, { childList: true, subtree: true })
  })
  await page.locator('#panel .check').last().evaluate(button => {
    button.focus()
    button.click()
  })
  await page.waitForFunction(() => window.__receipt)
  const receipt = await page.evaluate(() => window.__receipt)
  assert.equal(receipt.index, receipt.count - 1, 'completion feedback moved away from the last task without WebGL')
}

async function interruptedScene(page) {
  let release
  const wait = new Promise(resolve => { release = resolve })
  await page.route(/\/scene(?:-[\w-]+)?\.js(?:\?.*)?$/, async route => {
    await wait
    await route.continue()
  })
  await page.click('nav a[href="#focus"]')
  const play = page.locator('.rotor-time button')
  try {
    await page.waitForSelector('body[data-scene=loading]')
    await play.click()
    await page.waitForSelector('body[data-scene=loading] .rotor-time [aria-label="暂停专注"]')
    assert.ok((await stored(page)).timer.until)
  } finally {
    release()
  }
  await page.waitForSelector('#world[data-phase=running][data-dial=true]')
  await page.evaluate(() => {
    window.loss = document.querySelector('#world').getContext('webgl2').getExtension('WEBGL_lose_context')
    window.loss.loseContext()
  })
  await page.waitForSelector('body[data-scene=offline]')
  assert.equal(await page.locator('[data-act=play]:visible').count(), 1)
  await play.click()
  await page.waitForFunction(() => document.querySelector('#focus-rail-state')?.textContent.includes('PAUSED'))
  assert.equal((await stored(page)).timer.until, 0)
  await page.click('nav a[href="#notes"]')
  await page.click('#panel [data-act=add]')
  await page.fill('textarea', '中断时的草稿')
  await page.evaluate(() => window.loss.restoreContext())
  await page.waitForSelector('body[data-scene=ready][data-view=notes]')
  assert.ok(await page.locator('#world').isHidden())
  assert.equal(await page.inputValue('textarea'), '中断时的草稿')
  await page.click(save)
  await page.waitForSelector('#editor', { state: 'hidden' })
  assert.equal((await stored(page)).notes[0].text, '中断时的草稿')
  await page.locator('.post > [data-act=extract]').first().click()
  await page.waitForSelector('.blog-article .post-title:focus')
  await page.evaluate(() => window.loss.loseContext())
  await page.waitForSelector('body[data-scene=offline] .post-title:focus')
  assert.equal(await page.textContent('.post-title'), '中断时的草稿')
  await page.evaluate(() => window.loss.restoreContext())
  await page.waitForSelector('body[data-scene=ready] .post-title:focus')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.post > [data-act=extract]:focus')
  assert.notEqual(await page.locator('#panel .panel-controls').evaluate(el => getComputedStyle(el).position), 'fixed')
  await page.locator('.post > [data-act=extract]').first().click()
  await page.waitForSelector('.blog-article .post-title:focus')
  assert.equal(await page.textContent('.post-title'), '中断时的草稿')
}

export async function editing(browser, url) {
  const failures = []
  for (const check of [sync, draft, keyboard, fallback, interruptedScene]) {
    const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } })
    const page = await context.newPage()
  page.context().setDefaultTimeout(20000)
    page.context().on('weberror', error => failures.push(error.error()))
    try {
      await page.goto(url)
      await check(page, url)
    } catch (error) {
      failures.push(error)
    } finally {
      await page.context().close()
    }
  }
  if (failures.length) throw new AggregateError(failures, 'Editor and recovery')
}
