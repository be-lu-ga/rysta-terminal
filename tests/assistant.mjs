import assert from 'node:assert/strict'
import { replaceStored, stored } from './storage-helper.mjs'

export async function assistantChecks(browser, url) {
  const context = await browser.newContext({ viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  context.setDefaultTimeout(20000)
  const saved = async () => JSON.stringify(await stored(page))
  const action = name => page.locator(`#editor [data-act="${name}"]`)
  const answer = text => page.locator('#editor .answer, #editor .model-result').filter({ hasText: text }).waitFor()
  const submit = () => page.click('#editor [type=submit]')
  const choose = value => page.setInputFiles('#restore', {
    name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(value)
  })
  try {
    await page.goto(url)
    await page.waitForSelector('body[data-view=home]')
    const seeded = await stored(page)
    seeded.tasks.push({ ...seeded.tasks[1], id: 'duplicate' })
    await replaceStored(page, seeded)
    await page.reload()
    await page.waitForSelector('body[data-view=home]')
    const original = await saved()
    const source = JSON.parse(original)
    const query = page.locator('#query')
    await query.fill('记账 午餐 18.50')
    await query.press('Enter')
    await answer('18.50')
    assert.ok((await page.textContent('#editor .answer')).includes(source.tasks[0].date), 'missing command date')
    await page.keyboard.press('Escape')
    assert.equal(await query.inputValue(), '记账 午餐 18.50')
    await query.fill('完成 整理项目')
    await query.press('Enter')
    await answer('多项匹配')
    assert.equal(await action('confirm').count(), 0)
    await page.keyboard.press('Escape')
    assert.equal(await query.inputValue(), '完成 整理项目')
    assert.equal(await saved(), original)

    // Deliberately ignore AbortSignal: late replies must never affect the next request.
    await page.evaluate(() => {
      const fetch = window.fetch
      window.fetch = async (url, options) => {
        if (!String(url).startsWith('http://127.0.0.1:11434/')) return fetch(url, options)
        if (window.stub === 'offline') throw TypeError('offline')
        if (window.stub === 'timeout') throw new DOMException('timed out', 'TimeoutError')
        if (window.stub === 'slow') {
          return new Promise(resolve => { window.late = () => resolve(Response.json({ message: { content: '旧回复' } })) })
        }
        if (url.endsWith('/tags')) return Response.json({ models: window.stub === 'empty' ? [] : [{ name: 'local' }] })
        if (url.endsWith('/embed')) return Response.json({ embeddings: [[1, 0], [0, 1], [1, 0]] })
        window.chat = JSON.parse(options.body)
        return Response.json({ message: { content: window.stub === 'blank' ? '' : '当前回复' } })
      }
    })
    const stub = value => page.evaluate(mode => { window.stub = mode }, value)
    await stub('offline')
    await page.click('[data-act=assistant]')
    await action('model').click()
    await answer('未能连接')
    await stub('empty')
    await action('model').click()
    await answer('未找到')
    await stub('slow')
    await action('model').click()
    await action('stop-model').click()
    await answer('已取消')
    await stub('ok')
    await action('model').click()
    await page.waitForSelector('[name=question]')
    await page.evaluate(() => window.late())
    assert.equal(await page.inputValue('[name=question]'), '完成 整理项目')
    assert.equal(await page.isChecked('[name=summary]'), false)
    await stub('timeout')
    await submit()
    await answer('超时')
    await stub('blank')
    await submit()
    await answer('没有返回内容')
    await stub('slow')
    await submit()
    await action('stop-model').click()
    await answer('已取消')
    await page.selectOption('[name=mode]', 'search')
    assert.ok(await page.isVisible('#disclosure'))
    await stub('ok')
    await submit()
    await page.waitForSelector('.model-result .note-row')
    await page.evaluate(() => window.late())
    assert.equal(await page.locator('.model-result .note-row').count(), 2)
    await page.selectOption('[name=mode]', 'chat')
    await page.press('[name=question]', 'Enter')
    await answer('当前回复')
    assert.ok(await page.locator('#editor [type=submit]').evaluate(el => el === document.activeElement))
    const system = await page.evaluate(() => window.chat.messages[0].content)
    assert.match(system, /「Rysta 的数字终端」/)
    assert.doesNotMatch(system, /今日任务完成/)
    await page.keyboard.press('Escape')
    assert.equal(await saved(), original)

    await page.click('[data-act=settings]')
    assert.ok((await page.innerText('#editor')).includes(await page.title()))
    assert.equal(await page.locator('[data-setting=field]').count(), 0)
    await choose('{"format":"invalid"}')
    await page.locator('#toast').filter({ hasText: '备份无效' }).waitFor()
    assert.equal(await saved(), original)
    source.notes = []
    source.settings.field = false
    source.timer.until = Date.now() + 600000
    await choose(JSON.stringify(source))
    const table = page.locator('#editor table')
    await table.waitFor()
    assert.deepEqual(await table.locator('tr').filter({ hasText: '随记' }).locator('td').allTextContents(), ['2', '0'])
    assert.match(await table.innerText(), /进行中/)
    assert.ok(await table.evaluate(el => el.closest('dialog').scrollWidth <= el.closest('dialog').clientWidth))
    const download = page.waitForEvent('download')
    await action('export').click()
    const file = await download
    assert.match(file.suggestedFilename(), /^Rysta-\d{4}-\d{2}-\d{2}\.json$/)
    const stream = await file.createReadStream()
    const blocks = []
    for await (const chunk of stream) blocks.push(chunk)
    assert.equal(Buffer.concat(blocks).toString(), original)
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function () {
        IDBObjectStore.prototype.put = put
        throw new DOMException('full', 'QuotaExceededError')
      }
    })
    await action('confirm').click()
    await page.locator('#toast').filter({ hasText: '本地空间已满' }).waitFor()
    assert.equal(await saved(), original)
    assert.ok(await table.isVisible())
    await action('confirm').click()
    await table.waitFor({ state: 'hidden' })
    assert.deepEqual(JSON.parse(await saved()), source)
    await page.click('[data-act=settings]')
    await choose(original)
    await table.waitFor()
    const other = await context.newPage()
    await other.goto(url)
    await other.click('[data-act=theme]')
    await page.waitForSelector('#editor [data-act=confirm]:disabled')
    assert.deepEqual(JSON.parse(await saved()).notes, [])
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

export async function smartCaptureChecks(browser, url) {
  const page = await browser.newPage({ viewport: { width: 390, height: 760 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(20000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const saved = () => stored(page)
  try {
    await page.goto(url)
    await page.waitForSelector('body[data-view=home]')
    const before = await saved()
    const query = page.locator('#query')
    await quickCapture(page)
    assert.deepEqual(await saved(), before)
    const longNote = '实验观察'.repeat(1250)
    for (const [input, kind, text, amount, category] of [
      ['今天中饭花了十八块五', 'expenses', '中饭', '18.5', '餐饮'],
      ['点了2杯奶茶共26元', 'expenses', '2杯奶茶', '26', '餐饮'],
      ['自助打印五毛', 'expenses', '自助打印', '0.5', '学习'],
      ['明早九点开会', 'tasks', '早上九点开会'],
      ['明天记得交电费', 'tasks', '交电费'],
      ['收到退款30元', 'notes', '收到退款30元'],
      ['外卖还没到', 'notes', '外卖还没到'],
      [longNote, 'notes', longNote]
    ]) {
      await query.fill(input)
      await query.press('Enter')
      await page.waitForSelector(`#editor form[data-kind="${kind === 'notes' ? 'notes' : 'capture'}"]`)
      assert.equal(await page.inputValue('#editor [name=text]'), text)
      if (kind !== 'notes') assert.equal(await page.inputValue('#editor [name=kind]'), kind)
      if (kind === 'expenses') {
        assert.equal(await page.inputValue('#editor [name=amount]'), amount)
        assert.equal(await page.inputValue('#editor [name=category]'), category)
      }
      await page.keyboard.press('Escape')
      assert.equal(await query.inputValue(), input)
    }
    assert.deepEqual(await saved(), before)

    await query.fill('午餐 18.50')
    await query.press('Enter')
    await page.waitForSelector('#editor form[data-kind="capture"]')
    assert.equal(await page.locator('[data-act="capture-kind"][data-kind="expenses"]').getAttribute('aria-pressed'), 'true')
    assert.equal(await page.inputValue('#editor [name=amount]'), '18.50')
    assert.equal(await page.inputValue('#editor [name=category]'), '餐饮')
    assert.deepEqual(await saved(), before)
    await page.click('#editor [type=submit]')
    await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('账单'))
    assert.equal((await saved()).expenses.at(-1).cents, 1850)

    await query.fill('中餐')
    await query.press('Enter')
    await page.waitForSelector('#editor form[data-kind="capture"]')
    assert.equal(await page.inputValue('#editor [name=amount]'), '')
    assert.equal(await page.inputValue('#editor [name=category]'), '餐饮')
    await page.fill('#editor [name=amount]', '18.50')
    await page.click('#editor [type=submit]')
    await page.locator('#editor').waitFor({ state: 'hidden' })
    await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('账单'))

    await query.fill('明天整理项目文档')
    await query.press('Enter')
    await page.waitForSelector('#editor form[data-kind="capture"]')
    assert.equal(await page.locator('[data-act="capture-kind"][data-kind="tasks"]').getAttribute('aria-pressed'), 'true')
    assert.equal(await page.inputValue('#editor [name=text]'), '整理项目文档')
    await page.click('#editor [type=submit]')
    await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('任务'))
    assert.ok((await saved()).tasks.some(row => row.text === '整理项目文档'))

    await page.click('nav a[href="#focus"]')
    await page.waitForSelector('body[data-view=focus]')
    await page.keyboard.press('/')
    await query.fill('今天的实验观察：波形有噪声')
    await query.press('Enter')
    const note = page.locator('#editor form[data-kind=notes] textarea')
    await note.press('End')
    await note.press('Enter')
    await page.keyboard.insertText('明日复测')
    assert.equal(await note.inputValue(), '今天的实验观察：波形有噪声\n明日复测')
    await note.press('Control+Enter')
    await page.locator('#editor').waitFor({ state: 'hidden' })
    await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('已保存'))
    assert.equal((await saved()).notes[0].text, '今天的实验观察：波形有噪声\n明日复测')
    assert.equal(await page.getAttribute('body', 'data-view'), 'focus')
    assert.equal(await query.inputValue(), '', 'saved note still in the command bar')
    assert.ok(await query.isHidden(), 'the command bar covered the focus scene after saving')

    await page.keyboard.press('/')
    await query.fill('电阻 0')
    await query.press('Enter')
    await page.waitForSelector('#editor form[data-kind="capture"]')
    await page.click('#editor [type=submit]')
    assert.ok(await page.locator('#editor #amount-error').isVisible())
    assert.equal((await saved()).expenses.at(-1).cents, 1850)
    assert.deepEqual(errors, [])
  } finally {
    await page.close()
  }
}

async function quickCapture(page) {
  const query = page.locator('#query')
  const open = async (key = '/') => {
    await page.keyboard.press(key)
    assert.ok(await query.evaluate(el => el === document.activeElement), `quick capture unavailable at ${page.url()}`)
  }
  const text = '明天整理实验报告'
  await page.dispatchEvent('body', 'keydown', { key: '/', isComposing: true })
  assert.ok(!await query.evaluate(el => el === document.activeElement), 'shortcut interrupted IME composition')
  await open()
  assert.equal(await query.inputValue(), '')
  await query.fill(text)
  await page.keyboard.press('Escape')
  for (const view of ['tasks', 'focus', 'expenses', 'notes', 'library', 'growth']) {
    await page.click(`nav a[href="#${view}"]`)
    await page.waitForSelector(`body[data-view=${view}]`)
    if (view === 'tasks') {
      await page.waitForSelector('#world[data-intro=done]')
      await page.locator('.slip > [data-act=extract]').first().press('Enter')
      await page.waitForSelector('#world[data-card=open]')
    }
    await open()
    assert.equal(await query.inputValue(), text)
    await page.keyboard.press('Escape')
    assert.equal(await page.getAttribute('body', 'data-view'), view)
    assert.equal(await page.locator('footer #command').count(), 1, `command bar left the footer on ${view}`)
    if (view === 'tasks') assert.equal(await page.getAttribute('#world', 'data-card'), 'open')
    if (view === 'library') {
      await page.keyboard.press('Control+k')
      await page.keyboard.press('/')
      assert.equal(await page.inputValue('#library-search'), '/', 'shortcut intercepted a search')
      await page.click('.library-scale [data-index]')
      await page.keyboard.press('/')
      assert.ok(await page.isHidden('#editor'))
      await page.keyboard.press('Escape')
    } else if (view === 'tasks') {
      await open('Control+k')
      await query.press('Enter')
      assert.equal(await page.inputValue('#editor [name=text]'), '整理实验报告')
      await page.locator('#editor [type=submit]').focus()
      await page.keyboard.press('/')
      assert.ok(await page.isVisible('#editor form[data-kind=capture]'), 'shortcut replaced a draft')
      await page.keyboard.press('Escape')
    }
  }
  await page.click('nav a[href="#home"]')
  await page.waitForSelector('body[data-view=home]')
  await open('Meta+k')
  assert.equal(await query.inputValue(), text)
}
