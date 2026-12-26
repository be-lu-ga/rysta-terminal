import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { key } from '../src/data.js'

const url = process.env.BASE_URL || 'http://127.0.0.1:4317/'
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'msedge' }),
  args: ['--enable-unsafe-swiftshader']
})
await mkdir('.work', { recursive: true })
const errors = []
async function open(width, height, mobile = false) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile })
  page.setDefaultTimeout(10000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  await page.goto(url)
  await page.waitForSelector('#world[data-ready]')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
  return page
}
const state = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), key)
async function frame(page, name) {
  const canvas = page.locator('#world')
  const clip = await canvas.boundingBox()
  const image = await page.screenshot({ clip, scale: 'css',
    style: '.left,.right,.station,.shadow,.orbit,.tools { visibility: hidden !important }' })
  const stats = await page.evaluate(async base64 => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob())
    const c = document.createElement('canvas')
    const w = c.width = bitmap.width, h = c.height = bitmap.height
    const ctx = c.getContext('2d')
    ctx.drawImage(bitmap, 0, 0)
    const data = ctx.getImageData(0, 0, w, h).data
    let left = w, right = 0, top = h, bottom = 0, count = 0, orange = 0
    const samples = []
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        if (x % 4 === 0 && y % 4 === 0) samples.push(data[i])
        if (data[i] > 175 && data[i] > data[i + 1] * 1.55) orange++
        if (data[i + 1] - data[i] < 28 && data[i] - data[i + 2] < 50) continue
        count++
        left = Math.min(x, left); right = Math.max(x, right)
        top = Math.min(y, top); bottom = Math.max(y, bottom)
      }
    }
    return { ratio: count / (w * h), orange, margins: [left, w - right, top, h - bottom], samples }
  }, image.toString('base64'))
  const { samples, ...report } = stats
  console.log(name, report)
  assert.ok(stats.ratio > .023 && stats.orange > 22, `blank model: ${name}`)
  assert.ok(Math.min(...stats.margins) > 1, `clipped model: ${name}`)
  return samples
}
function difference(a, b) {
  assert.equal(a.length, b.length)
  return a.filter((value, i) => Math.abs(b[i] - value) > 20).length
}
async function layout(p) {
  const sizes = await p.evaluate(() => {
    const rect = s => document.querySelector(s).getBoundingClientRect()
    const overlap = (a, b) => a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      collision: [['.notes', '.focus'], ['.time-block', '.tasks'], ['.station', '#command'], ['header', '.time-block']]
        .filter(([a, b]) => overlap(rect(a), rect(b)))
    }
  })
  assert.deepEqual(sizes, { overflow: 0, collision: [] })
}
async function checkScene(p, name) {
  await layout(p)
  await p.screenshot({ path: `.work/${name}.png` })
  const before = await frame(p, name)
  await p.waitForTimeout(680)
  const after = await frame(p, name + '-moving')
  assert.ok(difference(before, after) > 15, 'animation stopped')
  const r = await p.locator('#world').boundingBox()
  const x = r.x + r.width * .52, y = r.y + r.height * .52
  if (name === 'mobile') {
    const cdp = await p.context().newCDPSession(p)
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
    await touch('touchStart', [{ x, y }])
    await touch('touchMove', [{ x: x + 71, y }])
    await touch('touchEnd', [])
  } else {
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 97, y, { steps: 4 })
    await p.mouse.up()
  }
  await p.waitForTimeout(540)
  const turned = await frame(p, name + '-turned')
  assert.ok(difference(after, turned) > after.length * .06, 'orbit did not respond')
  await p.click('[data-act=reset]')
  await p.click('[data-act=next]')
  assert.equal((await state(p)).settings.scene, 1)
  await p.click('[data-act=prev]')
  await p.keyboard.press('c')
  await p.waitForSelector('.pins:not([hidden])')
  await p.waitForTimeout(500)
  await p.screenshot({ path: `.work/${name}-layers.png` })
  await p.click('.pins a[href="#tasks"]')
  await p.waitForSelector('#panel[open]')
  await p.keyboard.press('Escape')
  await p.keyboard.press('Escape')
}
async function workflow(p) {
  const click = s => p.click(s)
  await click('#tasks .check')
  await click('.tasks [data-act=add]')
  await p.fill('[name=text]', '浏览器回归任务')
  await click('#editor [type=submit]')
  await p.reload()
  await p.waitForSelector('#world[data-ready]')
  assert.equal((await state(p)).tasks[0].text, '浏览器回归任务')
  assert.equal((await state(p)).tasks[1].done, true)
  await click('#timer [data-act=play]')
  await p.reload()
  await p.waitForSelector('#world[data-ready]')
  assert.ok((await state(p)).timer.until > 0)
  await click('#timer [data-act=play]')
  assert.ok((await state(p)).timer.remaining < 1500000)
  await click('#timer [data-act=restart]')
  await click('[data-act=confirm]')
  assert.equal((await state(p)).timer.remaining, 1500000)
  await p.fill('#query', '记账 午餐 18.50')
  await p.press('#query', 'Enter')
  await p.waitForSelector('#editor[open]')
  assert.equal((await state(p)).expenses.length, 0)
  await click('[data-act=confirm]')
  await click('nav [href="#expenses"]')
  await p.waitForSelector('.expense-row')
  assert.equal(await p.textContent('.total strong'), '¥18.50')
  await click('.expense-row')
  await p.fill('[name=amount]', '20.03')
  await click('#editor [type=submit]')
  assert.equal(await p.textContent('.total strong'), '¥20.03')
  await p.keyboard.press('Escape')
  await p.keyboard.press('j')
  await click('#panel [data-act=add]')
  await p.fill('[name=text]', '<strong>测试</strong>\n换行记录')
  await click('#editor [type=submit]')
  await p.fill('input[type=search]', '换行')
  assert.equal(await p.locator('.entries .note-row').count(), 1)
  assert.equal(await p.locator('.entries .note-row strong').count(), 0)
  await p.keyboard.press('Escape')
  if (await p.isVisible('#panel')) await p.keyboard.press('Escape')
  const snapshot = await state(p)
  await click('[data-act=settings]')
  const download = p.waitForEvent('download')
  await click('[data-act=export]')
  const path = await (await download).path()
  await p.setInputFiles('#restore', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await p.waitForSelector('#toast.show:has-text("备份无效")')
  assert.deepEqual(await state(p), snapshot)
  await click('[data-act=samples]')
  await click('[data-act=confirm]')
  assert.ok((await state(p)).notes.length < snapshot.notes.length)
  await click('[data-act=settings]')
  await p.setInputFiles('#restore', path)
  await click('[data-act=confirm]')
  assert.deepEqual(await state(p), snapshot)
  await p.route('http://127.0.0.1:11434/api/**', async route => {
    const req = route.request()
    const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' }
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (req.url().endsWith('tags')) {
      return route.fulfill({ headers, json: { models: [{ name: 'test-chat' }, { name: 'test:cloud' }] } })
    }
    assert.ok(req.url().endsWith('chat'))
    const body = req.postDataJSON()
    assert.equal(body.model, 'test-chat')
    assert.equal(body.stream, false)
    assert.ok(!JSON.stringify(body).includes('浏览器回归任务'))
    return route.fulfill({ headers, json: { message: { content: '<b>模拟回答</b>' } } })
  })
  await click('[data-act=assistant]')
  await click('[data-act=model]')
  await p.waitForSelector('[name=model]')
  assert.equal(await p.locator('[name=model] option').count(), 1)
  await p.fill('[name=question]', '帮我梳理一个新思路')
  await click('#editor [type=submit]')
  await p.waitForSelector('.model-result:has-text("模拟回答")')
  assert.equal(await p.locator('.model-result b').count(), 0)
  assert.deepEqual(await state(p), snapshot)
  await p.keyboard.press('Escape')
  await click('[data-act=theme]')
  await p.screenshot({ path: '.work/dark.png' })
  console.log('CRUD, focus, reload, assistant, search, restore and mock chat passed')
}
try {
  const desktop = await open(1440, 900)
  await checkScene(desktop, 'desktop')
  await workflow(desktop)
  for (const width of [1920, 1280, 1024, 920, 768]) {
    await desktop.setViewportSize({ width, height: 768 })
    await layout(desktop)
  }
  await desktop.close()
  const mobile = await open(390, 844, true)
  await checkScene(mobile, 'mobile')
  for (const width of [320, 375, 430]) {
    await mobile.setViewportSize({ width, height: 760 })
    await layout(mobile)
  }
  assert.deepEqual(errors, [])
  console.log('Desktop and touch layouts passed')
} finally {
  await browser.close()
}
