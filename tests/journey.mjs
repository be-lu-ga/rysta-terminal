import assert from 'node:assert/strict'
import { replaceStored, stored } from './storage-helper.mjs'

const saved = page => stored(page)
const save = '#editor [type=submit]'
const view = (page, name) => page.click(`nav a[href="#${name}"]`)

async function watchReceipt(page) {
  await page.evaluate(() => {
    window.__taskReceipt = null
    const list = document.querySelector('#panel .entries')
    const watch = new MutationObserver(() => {
      const node = list.querySelector('[inert]')
      if (!node) return
      const mark = node.querySelector('svg')
      let visible = false
      if (mark) {
        const box = mark.getBoundingClientRect()
        visible = box.bottom <= innerHeight && box.top >= document.querySelector('#panel').getBoundingClientRect().top
      }
      window.__taskReceipt = {
        text: node.innerText, height: node.offsetHeight, check: !!mark,
        focus: document.activeElement.dataset.id, count: document.querySelectorAll('#panel .slip').length, visible
      }
      watch.disconnect()
    })
    watch.observe(list, { childList: true, subtree: true })
  })
}

async function taskFeedback(page) {
  await view(page, 'tasks')
  await page.waitForSelector('#world[data-intro=done]')
  await page.click('[data-act=filter][data-index="1"]')
  const first = page.locator('#panel .check').first()
  const { tasks } = await saved(page)
  await first.focus()
  await watchReceipt(page)
  await first.press('Space')
  await page.waitForFunction(() => window.__taskReceipt)
  const frame = await page.evaluate(() => window.__taskReceipt)
  assert.ok((await saved(page)).tasks[0].done)
  assert.ok(frame.text?.includes(tasks[0].text) && frame.height && frame.check, 'pending task disappeared before completion feedback')
  assert.equal(frame.focus, tasks[1].id)
  assert.equal(frame.count, 2)
  await page.waitForSelector('#panel .entries [inert]', { state: 'detached' })
  await page.click('#toast button')
  assert.deepEqual((await saved(page)).tasks, tasks)
  await page.setViewportSize({ width: 901, height: 480 })
  await watchReceipt(page)
  await page.locator('#panel .check').last().evaluate(button => {
    button.focus()
    button.scrollIntoView({ block: 'end' })
    button.click()
  })
  await page.waitForFunction(() => window.__taskReceipt)
  const visible = await page.evaluate(() => window.__taskReceipt.visible)
  assert.ok(visible, 'last completion mark scrolled out of view')
  await page.click('#toast button')
  await page.setViewportSize({ width: 1440, height: 900 })
  const last = page.locator('.port .check').last()
  await last.focus()
  await watchReceipt(page)
  await last.click()
  await page.waitForFunction(() => window.__taskReceipt)
  assert.ok(await page.locator('#panel :is(.check,[data-act=filter]):focus').count(),
    'completion lost keyboard focus')
  await page.waitForSelector('#panel .entries [inert]', { state: 'detached' })
  await page.click('#toast button')
  assert.equal(await page.locator('#panel .entries [inert]').count(), 0)
  const before = await saved(page)
  assert.deepEqual(before.tasks.filter(t => !t.done).map(t => t.id),
    tasks.filter(t => !t.done).map(t => t.id))
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError') }
    window.allowWrites = () => { IDBObjectStore.prototype.put = put }
  })
  await first.press('Space')
  await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('未保存'))
  assert.match(await page.innerText('#toast'), /未保存/)
  assert.equal(await page.locator('#panel .entries [inert]').count(), 0)
  assert.deepEqual(await saved(page), before)
}

async function manualScroll(page) {
  const seeded = await stored(page)
  seeded.tasks = Array.from({ length: 40 }, (_, i) => ({ ...seeded.tasks[0], id: `t-${i}`, text: `任务 ${i}` }))
  await replaceStored(page, seeded)
  await page.reload()
  await view(page, 'tasks')
  await page.waitForSelector('#leaders g[data-index="23"]')
  // Sample both wings away from the two overlapping fins at the crossing.
  const anchors = await page.evaluate(() => [3, 23].map(i => {
    const dot = document.querySelector(`#leaders g[data-index="${i}"] circle`)
    return { id: `t-${i}`, x: dot.cx.baseVal.value, y: dot.cy.baseVal.value }
  }))
  const positions = () => page.locator('#panel, .port').evaluateAll(rails => rails.map(el => el.scrollTop))
  for (const [side, { id, x, y }] of anchors.entries()) {
    await page.mouse.move(1, 1)
    await page.mouse.move(x, y)
    assert.equal(await page.getAttribute('.slip.linked', 'data-id'), id)
    // Let a pending hover reveal finish (or cancel it) before measuring that a
    // later manual scroll is not pulled back by that hover. Slow CI can take
    // longer than the 160 ms reveal window before the next protocol call.
    await page.evaluate(() => {
      const panel = document.querySelector('#panel')
      panel.dispatchEvent(new Event('scroll'))
      document.querySelector('.port').scrollTop = 700
      panel.scrollTop = 700
    })
    await page.locator(side ? '.port' : '#panel').evaluate(el => { el.scrollTop += 80 })
    await page.waitForTimeout(250)
    assert.deepEqual(await positions(), side ? [700, 780] : [780, 700], 'hover overrode manual scrolling')
    await page.mouse.move(1, 1)
    await page.mouse.move(x, y)
    await page.waitForFunction(id => {
      const row = document.querySelector('.slip.linked')
      if (row?.dataset.id !== id) return false
      const list = row.closest('.port, #panel').getBoundingClientRect()
      const rect = row.getBoundingClientRect()
      return rect.top >= list.top - 1 && rect.bottom <= list.bottom + 1
    }, id)
    assert.equal((await positions())[1 - side], 700, 'auto reveal scrolled the other column')
  }
  await page.mouse.move(1, 1)
  const before = await positions()
  const { x, y, width, height } = await page.locator('#world').boundingBox()
  const enlarge = (point, center) => center + 1.25 * (point - center)
  await page.keyboard.press('+')
  await page.waitForSelector('#world[data-zoom="1.25"]')
  await page.mouse.click(enlarge(anchors[0].x, x + width / 2), enlarge(anchors[0].y, y + height / 2))
  await page.waitForSelector('#world[data-card=open]')
  assert.equal(await page.getAttribute('.paper-card', 'data-id'), anchors[0].id)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#world[data-card=closed]:focus')
  assert.ok(await page.locator('#panel').isHidden())
  await page.keyboard.press('Escape')
  await page.waitForSelector('#leaders g')
  assert.deepEqual(await positions(), before, 'close-up disturbed the overview scroll positions')
}

async function tasks(page) {
  await view(page, 'tasks')
  await page.waitForSelector('#world[data-ready]')
  await page.click('[data-act=filter][data-index="1"]')
  await page.locator('.slip .check').first().click()
  assert.equal(await page.locator('#panel .entries [inert]').count(), 0)
  await page.waitForFunction(() => /撤销/.test(document.querySelector('#toast')?.textContent ?? ''))
  assert.match(await page.textContent('#toast'), /撤销/)
  await page.click('#toast button')
  assert.equal((await saved(page)).tasks[0].done, false)
  await view(page, 'home')
  await page.click('.home-dashboard [data-period=week]')
  await view(page, 'tasks')
  await page.waitForSelector('#panel [data-period=day][aria-pressed=true]')
  assert.equal(await page.getAttribute('[data-act=filter][aria-pressed=true]', 'data-index'), '1')
  await view(page, 'home')
  await page.click('.home-card-tasks')
  await page.waitForSelector('body[data-view=tasks]')
  await page.waitForSelector('#panel [data-period=week][aria-pressed=true]')
  assert.equal(await page.getAttribute('[data-act=filter][aria-pressed=true]', 'data-index'), '0')
  await view(page, 'home')
  await page.click('.tasks .more')
  await page.waitForSelector('#panel [data-period=all][aria-pressed=true]')
  const start = page.locator('.port .focus-task').last()
  const taskId = await start.getAttribute('data-id')
  await start.click()
  await page.waitForSelector('body[data-view=focus]')
  const { timer } = await saved(page)
  await page.clock.setFixedTime(new Date(timer.until - 65000))
  await view(page, 'home')
  const resume = page.getByRole('link', { name: /返回专注/ })
  await resume.press('Enter')
  await page.waitForSelector('#panel [data-period=week][aria-pressed=true]')
  assert.deepEqual((await saved(page)).timer, timer)
  await page.click('.rotor-time button')
  await page.waitForSelector('.rotor-time [aria-label="继续专注"]')
  const paused = (await saved(page)).timer
  assert.equal(paused.remaining, 65000)
  assert.equal(paused.until, 0)
  await view(page, 'home')
  await resume.click()
  await page.waitForSelector('.rotor-time [aria-label="继续专注"]')
  assert.deepEqual((await saved(page)).timer, paused)
  await page.reload()
  await page.waitForSelector('.rotor-time [aria-label="继续专注"]')
  assert.equal(await page.textContent('.rotor-time .time-left'), '01:05')
  assert.deepEqual((await saved(page)).timer, paused)
  await page.click('.rotor-time [aria-label="继续专注"]')
  await page.waitForSelector('.rotor-time [aria-label="暂停专注"]')
  await page.click('[data-act=return-task]')
  await page.waitForSelector(`.slip[data-id="${taskId}"] .focus-task:focus`)
  await page.waitForSelector('[data-act=filter][aria-pressed=true][data-index="0"]')
  assert.equal(await page.getAttribute('#panel [data-period][aria-pressed=true]', 'data-period'), 'all')
  assert.equal(await page.getAttribute('[data-act=filter][aria-pressed=true]', 'data-index'), '0')
  await page.locator('#panel .focus-task').first().click()
  assert.match(await page.innerText('#editor'), /01:05/)
  await page.keyboard.press('Escape')
  assert.equal((await saved(page)).timer.taskId, taskId)
  await view(page, 'focus')
  const other = await page.context().newPage()
  await other.clock.setFixedTime(new Date(timer.until - 1000))
  await other.goto(page.url())
  await other.waitForSelector('#world[data-ready]')
  await page.clock.setFixedTime(new Date(timer.until + 1))
  await Promise.all([page, other].map(p => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))))
  await page.waitForSelector('.session')
  await other.waitForSelector('.session')
  assert.deepEqual((await saved(page)).sessions, [{ date: '2027-01-01', minutes: 25, until: timer.until, taskId }])
  await page.click('#panel [data-act=recap]')
  await page.fill('textarea', '专注结束后的记录')
  await page.check('#editor [name=complete]')
  await page.check('#editor [name=reviewDays][value="7"]')
  await other.click('[data-act=return-task]')
  await other.click(`#panel [data-act=edit][data-id="${taskId}"]`)
  await other.fill('#editor [name=text]', '另一窗口修改了原任务')
  await other.click(save)
  await page.waitForSelector('#panel .focus-context :text("另一窗口修改了原任务")')
  await other.close()
  const edited = await saved(page)
  await page.click(save)
  await page.waitForSelector('#editor #toast:text("关联任务已变更")')
  assert.deepEqual(await saved(page), edited, 'a stale recap wrote part of its changes')
  assert.equal(await page.inputValue('#editor textarea'), '专注结束后的记录')
  await page.uncheck('#editor [name=complete]')
  await page.click(save)
  await page.click('[data-act=return-task]')
  await page.waitForSelector(`.slip[data-id="${taskId}"] .focus-task:focus`)
  await page.reload()
  await page.waitForSelector('body[data-view=tasks]')
  const data = await saved(page)
  assert.equal(data.sessions.length, 1)
  assert.deepEqual(data.tasks.slice(1), edited.tasks)
  assert.equal(data.tasks[0].review, true)
  assert.equal(data.tasks[0].date, '2027-01-08')
  assert.equal(data.notes.length, edited.notes.length + 1)
  assert.equal(data.notes[0].text, '专注结束后的记录')
}

async function archiveFailure(page) {
  await page.click('#timer [data-act=play]')
  await page.waitForSelector('#timer [data-act=play]:has-text("暂停专注")')
  const before = await saved(page)
  await page.evaluate(() => {
    const write = IDBObjectStore.prototype.put
    window.allowWrites = () => { IDBObjectStore.prototype.put = write }
    IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError') }
  })
  await page.clock.setFixedTime(new Date(before.timer.until + 1))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.waitForSelector('body[data-retry]')
  assert.deepEqual(await saved(page), before)
  assert.match(await page.innerText('#timer [data-act=play]'), /重试归档/, 'no persistent retry on the workspace')
  assert.equal(await page.innerText('#home-study .primary'), '重试归档')
  assert.equal(await page.locator('main .primary:visible').count(), 1)
  assert.match(await page.innerText('.home-card-focus'), /尚未归档/)
  await page.click('.home-card-focus')
  await page.waitForSelector('#world[data-ready]')
  assert.equal(await page.getAttribute('.rotor-time button', 'aria-label'), '重试归档')
  await page.click('#panel [data-act=restart]')
  assert.ok(await page.locator('#editor').isHidden(), 'reset could overwrite an unarchived timer')
  await page.click('#panel [data-act=minutes]')
  assert.ok(await page.locator('#editor').isHidden(), 'duration change could overwrite an unarchived timer')
  await page.evaluate(() => window.allowWrites())
  await page.click('.rotor-time button')
  await page.waitForSelector('.session')
  assert.deepEqual((await saved(page)).sessions, [{ date: '2027-01-01', minutes: 25, until: before.timer.until }])
  await page.reload()
  await page.waitForSelector('.session')
  assert.equal((await saved(page)).sessions.length, 1)
}

async function notes(page) {
  const seeded = await stored(page)
  seeded.notes = Array.from({ length: 241 }, (_, i) => ({
    id: `n-${i}`, date: seeded.tasks[0].date, text: `串口\n${i}\n${i < 31 ? '第一批' : ''}${'实验数据'.repeat(160)}`
  }))
  seeded.notes[0].source = seeded.notes[240].source = 'https://rysta.pages.dev/knowledge/topics/signal-impedance-sampling'
  await replaceStored(page, seeded)
  await page.reload()
  await view(page, 'notes')
  await page.waitForSelector('#panel.blog[open] .post')
  const search = page.locator('.search input')
  const count = () => page.locator('.slip').count()
  await search.evaluate(el => {
    el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    el.value = 'chuan'
    el.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
  })
  assert.equal(await count(), 241, 'IME composition rearranged records')
  await search.evaluate(el => {
    el.value = '串口'
    el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
  })
  await search.fill('不存在')
  assert.equal(await count(), 0)
  await search.fill('第一批')
  assert.equal(await count(), 31)
  await page.click('#panel [data-period=day]')
  await view(page, 'home')
  await page.click('.notes .more')
  await page.waitForSelector('#panel [data-period=all][aria-pressed=true]')
  assert.equal(await search.inputValue(), '')
  assert.equal(await count(), 241)
  await search.fill('240')
  assert.equal(await count(), 1)
  await search.fill('串口')
  const button = page.locator('.slip[data-id=n-240] > [data-act=extract]')
  await button.focus()
  await button.press('Enter')
  await page.waitForSelector('.blog-article[data-id=n-240] .post-title:focus')
  assert.equal(new URL(page.url()).hash, '#notes/n-240')
  const viewport = page.viewportSize()
  await page.setViewportSize({ width: 320, height: 640 })
  assert.ok(await page.locator('.post-toolbar').evaluate(el => el.getBoundingClientRect().bottom <=
    document.querySelector('header nav').getBoundingClientRect().top && el.scrollWidth <= el.clientWidth),
    'article actions overlap the main navigation or overflow at 320px')
  assert.ok(await page.locator('.blog-article').evaluate(el => el.scrollWidth <= el.clientWidth))
  await page.setViewportSize(viewport)
  assert.equal(await page.locator('.post-nav button').count(), 1)
  await page.click('.post-nav button:has-text("下一篇")')
  await page.waitForSelector('.blog-article[data-id=n-239] .post-title:focus')
  await page.click('.post-nav button:has-text("上一篇")')
  await page.waitForSelector('.blog-article[data-id=n-240]')
  await page.click('.post-related [data-id=n-0]')
  await page.waitForSelector('.blog-article[data-id=n-0] .post-title:focus')
  assert.match(await page.innerText('.post-body'), /^0\s+第一批/)
  await page.click('.blog-article [data-act=edit]')
  await page.fill('textarea', '串口\n修改过的正文')
  await page.click(save)
  await page.waitForSelector('#editor', { state: 'hidden' })
  assert.equal(await page.innerText('.post-body'), '修改过的正文')
  assert.equal(await page.textContent('#toast'), '已保存')
  assert.equal(new URL(page.url()).hash, '#notes/n-0')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.slip[data-id=n-240] > [data-act=extract]:focus')
  await page.locator('.slip[data-id=n-0] .note-row').click()
  await page.fill('textarea', '不再匹配')
  await page.click(save)
  await page.waitForSelector('#editor', { state: 'hidden' })
  assert.equal(await search.inputValue(), '串口')
  assert.equal(await count(), 240)
  await page.click('#toast button')
  assert.equal(await search.inputValue(), '')
  assert.ok(await page.locator('.slip[data-id=n-0] .note-row:focus').count())
  assert.equal((await saved(page)).notes[0].text, '不再匹配')
}

export async function journey(browser, url) {
  const errors = []
  for (const check of [tasks, taskFeedback, manualScroll, archiveFailure, notes]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 },
      reducedMotion: check === taskFeedback ? 'no-preference' : 'reduce' })
    context.setDefaultTimeout(20000)
    context.on('weberror', event => errors.push(event.error()))
    const page = await context.newPage()
    try {
      await page.clock.setFixedTime(new Date('2026-12-31T23:50:00'))
      await page.goto(url)
      await page.waitForSelector('body[data-view=home]')
      await check(page)
    } catch (error) {
      errors.push(error)
    } finally {
      await context.close()
    }
  }
  if (errors.length) throw new AggregateError(errors, 'Task and archive journeys')
}
