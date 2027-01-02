import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { applySlowMode, scaledTimeout, slowEnabled, slowLabel } from './slow-mode.mjs'
import { editing } from './editing.mjs'
import { journey } from './journey.mjs'
import { studyChecks } from './study.mjs'
import { libraryChecks } from './library.mjs'
import { gestures } from './gestures.mjs'
import { ledgerChecks } from './ledger.mjs'
import { assistantChecks, smartCaptureChecks } from './assistant.mjs'
import { reviewChecks } from './review.mjs'
import { growthChecks, growthFallback } from './growth.mjs'
import { stored, storedRaw } from './storage-helper.mjs'
import { storageChecks } from './storage.mjs'
import { cloudChecks } from './cloud.mjs'
import { periodChecks, periodMotion, zoomFilters } from './periods.mjs'
import { metalChecks } from './metal.mjs'
import { specimenChecks } from './specimen.mjs'
import { immersionChecks } from './immersion.mjs'
import { dailyChecks, weatherFixture } from './daily.mjs'

const url = process.env.BASE_URL || 'http://127.0.0.1:4317/'
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'msedge' }),
  args: ['--enable-unsafe-swiftshader']
})
applySlowMode(browser)
if (slowEnabled) console.log(`browser regression slow mode: ${slowLabel}`)
browser.on('context', context => context.route('https://api.open-meteo.com/**', weatherFixture))
const errors = []

async function open(viewport, hash = '', mobile = false) {
  const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile })
  page.setDefaultTimeout(30000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  await page.goto(`${url}${hash}`)
  await page.waitForSelector('body[data-view]')
  return page
}

async function home(page, name, cold = true) {
  await page.waitForSelector('.home-dashboard')
  await page.waitForSelector('#startup', { state: 'hidden', timeout: scaledTimeout(5000) })
  const demo = new URL(page.url()).searchParams.get('demo') === '1'
  assert.equal(await page.locator('a[href^="#"]:visible').count(), demo ? 14 : 13, 'duplicate workspace links')
  assert.equal(await page.locator('.notes .more').isVisible(), demo)
  assert.ok(await page.locator('.tasks .more').isVisible())
  assert.equal(await page.title(), 'Rysta 的数字终端')
  assert.equal(await page.textContent('.brand-copy b'), await page.title())
  await page.waitForFunction(() => document.querySelector('#world').dataset.ready === undefined)
  if (cold) {
    const sceneLoads = await page.evaluate(() => performance.getEntriesByType('resource')
      .map(entry => new URL(entry.name).pathname)
      .filter(path => /\/(?:scene|island|field|three)(?:[-.]|$)/.test(path)))
    assert.deepEqual(sceneLoads, [], 'workspace loaded the 3D modules')
  }
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(() => Promise.all(document.querySelector('.home-dashboard').getAnimations({ subtree: true })
    .filter(a => a.animationName === 'home-rise').map(a => a.finished)))
  const state = await page.evaluate(() => ({
    view: document.body.dataset.view,
    world: getComputedStyle(document.querySelector('#world')).display,
    dashboard: getComputedStyle(document.querySelector('.home-dashboard')).display,
    cards: document.querySelectorAll('.home-card').length,
    timer: !!document.querySelector('#timer .time-left')?.offsetWidth,
    overlap: innerWidth <= 900 && document.querySelector('.home-dashboard').getBoundingClientRect().bottom >
      document.querySelector('.tasks').getBoundingClientRect().top,
    sceneTools: !!document.querySelector('.tools').offsetWidth,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
  }))
  assert.deepEqual(state, { view: 'home', world: 'none', dashboard: 'grid', cards: 4,
    timer: true, overlap: false, sceneTools: false, overflow: 0 })
  await page.screenshot({ path: `.work/${name}-workspace.png`, fullPage: true })
}

async function modelNavigation(page, view, caption) {
  assert.equal(await page.locator('a[href^="#"]:visible').count(), 8, `duplicate ${view} navigation`)
  assert.deepEqual(await page.locator('nav a[aria-current=page]').evaluateAll(links => links.map(a => a.hash)), [`#${view}`])
  assert.equal(await page.innerText('#figure-name'), caption)
}

async function focus(page, name) {
  await page.goto(`${url}#focus`)
  await page.waitForSelector('body[data-view=focus] #world[data-ready]')
  await page.waitForSelector('#world[data-dial=true]')
  await modelNavigation(page, 'focus', '02 / TURBINE · 计时叶轮')
  const state = await page.evaluate(() => ({
    times: [...document.querySelectorAll('.time-left')].filter(el => {
      const style = getComputedStyle(el)
      return style.display !== 'none' && el.getBoundingClientRect().width > 0
    }).map(el => el.textContent),
    play: [...document.querySelectorAll('[data-act=play]')].filter(el => {
      const style = getComputedStyle(el)
      return style.display !== 'none' && el.getBoundingClientRect().width > 0
    }).length,
    railHasTime: !!document.querySelector('.focus-rail .time-left'),
    panelTimerMarkup: document.querySelector('#panel .time-left')?.textContent || '',
    panelSetting: !!document.querySelector('.focus-panel-setting'),
    minutes: [...document.querySelectorAll('[data-act=minutes]')].filter(el => {
      const style = getComputedStyle(el)
      return style.display !== 'none' && el.getBoundingClientRect().width > 0
    }).length,
    history: document.querySelector('.entries h3')?.textContent || '',
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
  }))
  assert.deepEqual(state, {
    times: ['25:00'], play: 1, railHasTime: false, panelTimerMarkup: '',
    panelSetting: true, minutes: 1, history: '已完成的专注', overflow: 0
  })
  await page.click('.rotor-time button')
  await page.waitForSelector('#world[data-phase=running]')
  await page.screenshot({ path: `.work/${name}-focus.png`, fullPage: true, timeout: scaledTimeout(60000) })
  const restart = page.getByRole('button', { name: '重置计时' })
  assert.equal(await restart.count(), 1, 'missing focus timer reset')
  await restart.click()
  assert.match(await page.innerText('#editor'), /重置后本轮不计入档案/)
  await page.keyboard.press('Escape')
  assert.equal(await page.getAttribute('#world', 'data-phase'), 'running')
  if (name === 'mobile') {
    await page.click('.rotor-time button')
    await page.waitForSelector('#world[data-phase=paused]')
  }
  await restart.click()
  await page.click('#editor [data-act=confirm]')
  await page.waitForSelector('#world[data-phase=idle]')
  assert.equal(await page.textContent('.rotor-time .time-left'), '25:00')
  const data = await stored(page)
  assert.deepEqual(data.timer, { minutes: 25, remaining: 1500000, until: 0 })
  assert.deepEqual(data.sessions, [])
}

async function wings(page) {
  return page.evaluate(() => {
    const rect = s => document.querySelector(s).getBoundingClientRect()
    const left = rect('.port .slip'), right = rect('.entries > .slip'), world = rect('#world')
    return { left: left.right, right: right.left, center: world.x + world.width / 2, width: world.width }
  })
}

async function checkRetreat(page, action) {
  const rest = await wings(page)
  await action()
  await page.waitForSelector('#world:is(.reading,.magnified)')
  const motion = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#panel .slip')]
    return rows.map(row => ({
      delay: parseFloat(getComputedStyle(row).transitionDelay.split(',')[0]),
      source: row.classList.contains('active')
    }))
  })
  assert.ok(new Set(motion.map(m => m.delay)).size > 1, 'side lists vanished without a staggered retreat')
  if (await page.locator('#world.reading').count()) {
    const source = motion.find(m => m.source)
    assert.ok(source && motion.every(m => m.delay <= source.delay), 'source left before its neighbours')
  }
  await page.waitForSelector('#panel .slip', { state: 'hidden' })
  const away = await wings(page)
  assert.ok(rest.left - away.left > 100 && away.right - rest.right > 100, 'lists did not separate')
}

async function checkReadingSpace(page) {
  const result = await page.evaluate(() => {
    const world = document.querySelector('#world')
    const box = world.getBoundingClientRect()
    const controls = document.querySelector('#panel .panel-controls').getBoundingClientRect()
    const sheet = document.querySelector('#cassette').getBoundingClientRect()
    const y = box.top + box.height / 2
    return {
      width: box.width, expected: innerWidth, buffer: world.width,
      centered: Math.abs(sheet.x + sheet.width / 2 - innerWidth / 2) < 1,
      clear: [60, innerWidth - 60].every(x => document.elementFromPoint(x, y) === world),
      toolbar: controls.top >= document.querySelector('header').getBoundingClientRect().bottom &&
        controls.right <= innerWidth && controls.right >= innerWidth - 48 &&
        (controls.bottom <= sheet.top || controls.left >= sheet.right)
    }
  })
  assert.ok(result.width === result.expected && result.buffer === result.width && result.centered &&
    result.clear && result.toolbar, `pickup blocked by sidebars: ${JSON.stringify(result)}`)
}

async function previewNote(page) {
  await page.click('nav a[href="#notes"]')
  await page.waitForSelector('#panel.blog[open] .post')
  assert.equal(await page.getAttribute('nav [aria-current=page]', 'href'), '#notes')
  await page.locator('.blog .entries').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)))
  const viewport = page.viewportSize()
  const world = page.locator('#world')
  assert.ok(await world.isHidden(), 'model visible behind articles')
  const zoom = await world.getAttribute('data-zoom')
  const posts = page.locator('#panel.blog .entries > .slip')
  const column = await posts.evaluateAll(rows => rows.map(row => row.getBoundingClientRect().toJSON()))
  assert.equal(column.length, 8)
  const side = await page.locator('.blog-side').boundingBox()
  const months = await page.locator('.blog-months').boundingBox()
  assert.ok(column[0].right <= side.x && months.x >= side.x && column[0].top < viewport.height,
    'articles are not visible beside the blog sidebar')
  assert.ok(column.every((box, i) => box.left === column[0].left && (!i || box.top >= column[i - 1].bottom)),
    'articles are not in a single column')
  assert.equal(await page.locator('#panel [data-act=matrix]').count(), 0)
  const search = page.locator('.search input')
  await search.fill('电')
  await page.waitForFunction(() => document.querySelectorAll('#panel.blog .entries > .post').length > 0)
  const row = page.locator('#panel.blog .entries > .post').nth(1)
  const id = await row.getAttribute('data-id')
  const title = await row.locator('strong').textContent()
  const before = await page.evaluate(() => scrollY)
  await page.mouse.move(viewport.width / 2, viewport.height / 2)
  await page.mouse.wheel(0, 300)
  await page.waitForFunction(y => scrollY > y, before)
  assert.ok(await world.isHidden())
  assert.equal(await world.getAttribute('data-zoom'), zoom)
  const read = row.locator('> [data-act=extract]')
  await read.hover()
  await page.waitForSelector(`.slip.linked[data-id="${id}"]`)
  assert.ok((await page.textContent('#figure-preview')).includes(await read.locator('strong').textContent()))
  await page.waitForTimeout(250)
  assert.ok(await page.locator('#cassette').isHidden(), 'hover blocked the article list')
  const listScroll = await page.evaluate(() => scrollY)
  assert.ok(listScroll > 0)
  await read.click()
  await page.waitForURL(new RegExp(`#notes/${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`))
  await page.waitForSelector(`.blog-article[data-id="${id}"]:visible`)
  assert.equal(await page.locator('#cassette').isHidden(), true)
  assert.equal((await page.locator('.blog-article .post-title').textContent()).trim(), title.trim())
  assert.ok(await page.locator('.blog-article .post-body').isVisible(), 'article body is not visible')
  assert.ok(await page.locator('.post-meta time').isVisible())
  assert.ok(await page.locator('.post-meta').innerText().then(text => text.includes('阅读约')))
  assert.ok(await page.locator('.post-title').evaluate(el => el.getBoundingClientRect().bottom < innerHeight))

  const articleUrl = page.url()
  await page.goBack()
  await page.waitForSelector(`.post[data-id="${id}"] > [data-act=extract]:focus`)
  assert.equal(await search.inputValue(), '电')
  assert.ok(Math.abs(await page.evaluate(() => scrollY) - listScroll) < 4)
  await page.goForward()
  await page.waitForSelector('.post-title:focus')
  await page.reload()
  await page.waitForSelector(`.blog-article[data-id="${id}"]:visible`)
  assert.equal(page.url(), articleUrl)
  assert.equal(await page.locator('.blog-article .post-title').textContent(), title)

  await page.click('.blog-article [data-act=back-notes]')
  await page.waitForURL(/#notes$/)
  await page.waitForSelector('#panel.blog[open] .post')
  assert.equal(await search.inputValue(), '电')
  assert.ok(Math.abs(await page.evaluate(() => scrollY) - listScroll) < 4, '返回文章列表没有保留滚动位置')

  await read.click()
  await page.click('.blog-article [data-act=edit]')
  await page.click('#editor [data-act=delete]')
  await page.click('#editor [data-act=discard]')
  await page.waitForURL(/#notes$/)
  assert.equal(await search.inputValue(), '电')
  assert.equal(await page.locator(`.post[data-id="${id}"]`).count(), 0)
  for (const invalid of ['missing-note-id', '', '%E0%A4']) {
    await page.goto(`${url}?demo=1#notes/${invalid}`)
    await page.waitForURL(/#notes$/)
    await page.waitForSelector('#panel.blog[open] .post')
    assert.equal(await page.locator('.blog-article').count(), 0)
  }
  assert.ok(await world.isHidden())
}

async function inspectModel(page, name) {
  await page.click('.home-card-tasks')
  await page.waitForSelector('#world[data-form=mobius][data-intro=done]', { timeout: scaledTimeout(60000) })
  await modelNavigation(page, 'tasks', '01 / MOBIUS · 莫比乌斯环')
  const box = await page.locator('#world').boundingBox()
  const scroll = await page.evaluate(() => scrollY)
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  const snap = async (phase, clip = box) => {
    const png = await page.screenshot({ path: `.work/${name}-${phase}.png`, clip, scale: 'css' })
    return page.evaluate(async bytes => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(bytes), c => c.charCodeAt(0))]))
      const canvas = document.createElement('canvas')
      canvas.width = 160
      canvas.height = 120
      const ctx = canvas.getContext('2d')
      ctx.drawImage(image, 0, 0, 160, 120)
      return Array.from(ctx.getImageData(0, 0, 160, 120).data.filter((_, i) => i % 4 === 0))
    }, png.toString('base64'))
  }
  const start = await snap('rest')
  assert.ok(start.filter(n => n < 210).length > 350, `blank model: ${name}`)
  const paper = await page.evaluate(() => {
    const c = document.querySelector('.plate')
    const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height)
    let opaque = 0, blue = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 128) opaque++
      if (data[i + 3] > 48 && data[i + 2] - data[i] > 32) blue++
    }
    const center = c.getContext('2d').getImageData(c.width * .1, c.height * .1, c.width * .8, c.height * .8)
    return { coverage: opaque / (c.width * c.height), blue, clear: !center.data.some((n, i) => i % 4 === 3 && n) }
  })
  assert.ok(paper.coverage < .01 && !paper.blue && paper.clear, `dominant backdrop: ${JSON.stringify(paper)}`)
  await page.screenshot({ path: `.work/${name}-tasks.png` })
  await page.click('[data-act=loupe]')
  await page.mouse.move(x, y)
  await page.waitForSelector('.loupe:visible')
  const loupe = page.locator('.loupe')
  assert.ok(await loupe.evaluate(c => {
    const { data } = c.getContext('2d').getImageData(80, 80, 160, 160)
    return data.some((v, i) => i % 4 === 0 && v < 180)
  }), 'loupe missed the metallic crossing')
  await page.screenshot({ path: `.work/${name}-loupe.png` })
  if (name === 'mobile') {
    await page.touchscreen.tap(box.x + box.width * .95, y)
    await page.waitForFunction(right => Math.abs(document.querySelector('.loupe').getBoundingClientRect().right - right) < 1,
      box.x + box.width)
    assert.ok(await page.locator('#cassette').isHidden())
  }
  await page.click('[data-act=loupe]')
  await page.mouse.move(box.x + 3, box.y - 2)
  const zoom = () => page.locator('#world').getAttribute('data-zoom').then(Number)
  if (name === 'desktop') {
    await page.mouse.move(x, y)
    await page.waitForSelector('#leaders g.linked')
    const labels = await page.evaluate(() => {
      const css = s => getComputedStyle(document.querySelector(s))
      return [css('#figure-name').color === css('.figure').color,
        css('.figure .bars').backgroundColor === 'rgba(0, 0, 0, 0)',
        css('#leaders .linked circle').fill !== css('nav a[aria-current] svg').backgroundColor]
    })
    await checkRetreat(page, () => page.mouse.wheel(0, -165))
    await page.waitForTimeout(650)
    assert.deepEqual({ labels, zoomed: await zoom() > 1.25 },
      { labels: [true, true, true], zoomed: true }, 'neon labels or wheel ignored')
    assert.ok(await page.evaluate(() => {
      const canvas = document.querySelector('#world')
      const { left, right, y, height } = canvas.getBoundingClientRect()
      return left < 1 && right >= innerWidth - 1 && !document.querySelector('#leaders g') &&
        [60, innerWidth - 60].every(x => document.elementFromPoint(x, y + height / 2) === canvas)
    }), 'zoom is still confined between the sidebars')
  } else {
    const cdp = await page.context().newCDPSession(page)
    const pinch = (type, gap) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: gap ? [-1, 1].map((sign, id) => ({ x: x + sign * gap, y, id })) : []
    })
    await pinch('touchStart', 40)
    await pinch('touchMove', 67)
    await pinch('touchEnd')
    await page.waitForTimeout(150)
    assert.ok(await zoom() > 1.5, 'pinch ignored')
    assert.ok(await page.locator('#cassette').isHidden())
    await cdp.detach()
  }
  const close = await snap('near')
  assert.ok(start.filter((n, i) => Math.abs(n - close[i]) > 25).length > 600, 'unchanged projection')
  const layerPixels = () => page.evaluate(() => Array.from(document.querySelectorAll('.plate'), el => {
    const { data } = el.getContext('2d').getImageData(0, 0, el.width, el.height)
    let pixels = 0
    for (let i = 3; i < data.length; i += 4) if (data[i]) pixels++
    return pixels
  }))
  const waitForLayerPixels = (index, minimum) => page.waitForFunction(({ index, minimum }) => {
    const el = document.querySelectorAll('.plate')[index]
    if (!el) return false
    const { data } = el.getContext('2d').getImageData(0, 0, el.width, el.height)
    let pixels = 0
    for (let i = 3; i < data.length; i += 4) if (data[i]) pixels++
    return pixels > minimum
  }, { index, minimum }, { polling: 100, timeout: scaledTimeout(10000) })
  const [print, empty] = await layerPixels()
  assert.ok(print > 0 && !empty, 'missing registration marks or stale lock')
  await page.click('[data-act=blueprint]')
  await page.waitForSelector('[data-act=blueprint][aria-pressed=true]')
  assert.equal(await page.locator('#world').evaluate(c => getComputedStyle(c).filter), 'none', 'drawing mode tints the model')
  await page.evaluate(() => Promise.all([...document.querySelectorAll('.plate')].flatMap(c =>
    c.getAnimations().map(animation => animation.finished))))
  await page.screenshot({ path: `.work/${name}-blueprint.png` })
  const [guides, projection] = await layerPixels()
  assert.ok(guides > print && projection > 120, 'missing construction lines or live projection')
  await page.click('[data-act=blueprint]')
  await page.waitForFunction(() => {
    const el = document.querySelectorAll('.plate')[1]
    if (!el) return true
    const { data } = el.getContext('2d').getImageData(0, 0, el.width, el.height)
    let pixels = 0
    for (let i = 3; i < data.length; i += 4) if (data[i]) pixels++
    return pixels < 200
  }, null, { polling: 100, timeout: scaledTimeout(5000) })
  const near = await zoom()
  const rest = await wings(page)
  if (name === 'desktop') {
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.waitForTimeout(850)
    const surveyed = await waitForLayerPixels(1, 1200).then(() => true, () => false)
    await page.mouse.up()
    assert.ok(surveyed, 'missing long-press survey')
    assert.ok(await page.locator('#cassette').isHidden())
    await page.mouse.click(x, y)
  } else await page.touchscreen.tap(x, y)
  await page.waitForSelector('#world[data-card=open]')
  const reading = await wings(page)
  if (name === 'desktop') {
    assert.deepEqual(reading, rest, 'hidden lists moved again during pickup')
    await page.keyboard.press('ArrowRight')
    await page.waitForSelector('#world[data-card=moving]')
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(280)
    assert.deepEqual(await wings(page), reading, 'wings bounced between pages')
    await page.waitForSelector('#world[data-card=open]')
  } else assert.deepEqual(reading, rest, 'stacked list shifted sideways')
  await page.click('[data-act=eject]')
  await page.waitForSelector('#world[data-card=closed]')
  assert.deepEqual(await wings(page), rest, 'wings did not dock on return')
  assert.equal(await zoom(), near)
  await page.click('[data-act=fit]')
  await page.waitForSelector('#world[data-zoom="1.00"]')
  const restored = await page.locator('#world').boundingBox()
  // Mobile returns focus to the source row, which may scroll the document.
  const scrolled = name === 'mobile' ? await page.evaluate(() => scrollY) - scroll : 0
  assert.deepEqual({ ...restored, y: restored.y + scrolled }, box)
  assert.ok(await page.locator('#panel').isVisible())
  if (name === 'mobile') {
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: y - scrolled }] : [] })
    await touch('touchStart', x)
    await touch('touchMove', x + 85)
    await page.waitForTimeout(350)
    const clip = { ...restored, y: restored.y + await page.evaluate(() => scrollY) }
    const moved = await snap('drag', clip)
    assert.ok(start.filter((n, i) => Math.abs(n - moved[i]) > 25).length > 200)
    await touch('touchEnd')
    assert.ok(await page.locator('#cassette').isHidden())
  } else {
    const end = page.locator('#leaders g').first().locator('circle')
    const before = Number(await end.getAttribute('cx'))
    await page.locator('#panel .slip').first().hover()
    await page.waitForSelector('#leaders g.linked')
    await page.waitForFunction(x => Math.abs(document.querySelector('#leaders circle').cx.baseVal.value - x) > 1, before)
    await page.mouse.move(x, y)
    await page.waitForSelector('#panel .slip.linked')
    const title = await page.textContent('#panel .linked .row-link span')
    await page.mouse.down()
    await page.mouse.up()
    await page.waitForSelector('#world[data-card=open]')
    assert.equal(await page.textContent('.paper-title'), title)
    await checkReadingSpace(page)
    const png = await page.screenshot({ path: '.work/desktop-task-pickup.png' })
    const sides = await page.evaluate(async ({ bytes, box }) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(bytes), c => c.charCodeAt(0))]))
      const ctx = document.createElement('canvas').getContext('2d')
      return [0, box.x + box.width].map(x => {
        ctx.drawImage(image, x, box.y, box.x, box.height, 0, 0, 80, 120)
        return ctx.getImageData(0, 0, 80, 120).data.filter((v, i) => !(i % 4) && v < 210).length
      })
    }, { bytes: png.toString('base64'), box })
    assert.ok(sides.every(n => n > 50), `no model in the old gutters: ${sides}`)
    const summary = page.locator('#figure-preview')
    let targetX
    for (const side of [1, -1]) {
      targetX = x + side * box.width * .6
      await page.mouse.move(targetX, y)
      if (await summary.isVisible()) break
    }
    assert.ok(await summary.isVisible(), 'no target preview beside the open card')
    const target = page.locator('.slip.linked')
    const next = await target.getAttribute('data-id')
    assert.ok((await summary.textContent()).includes(await target.locator('.row-link span').textContent()))
    assert.equal(await page.textContent('.paper-title'), title)
    assert.equal(await page.locator('#cassette :focus').count(), 1)
    await page.waitForTimeout(220)
    await page.mouse.move(targetX + 1, y)
    assert.equal(await target.getAttribute('data-id'), next, 'small movement lost the preview')
    await page.mouse.down()
    await page.mouse.up()
    await page.waitForSelector('#world[data-card=open] ~ #cassette:not([inert])')
    assert.equal(await page.getAttribute('.paper-card', 'data-id'), next, 'click missed the lifted preview')
    assert.ok(await summary.isHidden())
    await page.evaluate(() => {
      window.__closingFrames = []
      const world = document.querySelector('#world')
      const sheet = document.querySelector('#cassette')
      const sample = () => {
        window.__closingFrames.push({ card: world.dataset.card, width: world.getBoundingClientRect().width,
          ink: sheet.hidden ? 0 : Number(getComputedStyle(sheet).opacity), inert: sheet.inert })
        if (world.dataset.card !== 'closed') requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    await page.keyboard.press('Escape')
    await page.waitForSelector('#world[data-card=moving]')
    await page.mouse.move(x, y)
    await page.waitForSelector('#world[data-card=closed]')
    assert.equal(await page.locator('.slip > [data-act=extract]:focus').count(), 1,
      'moving over a returning sheet cancelled focus restoration')
    const closingFrames = await page.evaluate(() => window.__closingFrames)
    const movingFrames = closingFrames.filter(frame => frame.card === 'moving')
    assert.ok(movingFrames.length > 0, 'closing skipped the moving state')
    assert.ok(movingFrames.some(frame => frame.ink > 0 && frame.ink < 1 && frame.inert),
      'reading face vanished before the sheet began returning')
    assert.ok(await page.locator('#cassette').isHidden())
    assert.ok(movingFrames.every(frame => frame.width === page.viewportSize().width),
      `canvas collapsed before the sheet returned: ${JSON.stringify(movingFrames)}`)
    assert.deepEqual(await page.locator('#world').boundingBox(), box)
    await page.waitForSelector('#leaders g')
  }
  await page.click('nav a[href="#home"]')
  await page.waitForSelector('.home-card-ledger')
}

async function demo(page, name) {
  const saved = () => storedRaw(page)
  const original = await saved()
  await page.click('[data-act=settings]')
  await page.click('#editor a[href="?demo=1"]')
  await page.waitForSelector('.demo-exit')
  await home(page, `${name}-demo`)
  if (name === 'mobile') {
    const navTop = (await page.locator('nav').boundingBox()).y
    const cardsBottom = await page.locator('.home-card').evaluateAll(cards =>
      Math.max(...cards.map(card => card.getBoundingClientRect().bottom)))
    assert.ok(cardsBottom <= navTop, `mobile navigation covers ${cardsBottom - navTop}px of the home cards`)
    const actions = await page.locator('#home-study :is(a,button)').evaluateAll(controls => controls.map(el => {
      const { x, y, width, height } = el.getBoundingClientRect()
      return height >= 44 && el.contains(document.elementFromPoint(x + width / 2, y + height / 2))
    }))
    assert.deepEqual(actions, [true, true, true], 'study actions must be tappable on the first screen')
  }
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.textContent('#toast'), '')
  assert.deepEqual(await page.locator('.home-card strong').allTextContents(), ['3 / 8', '60 MIN', '¥236.80', '08'])
  await page.locator('#tasks .check').first().click()
  assert.equal(await page.textContent('#home-task-count'), '4 / 8')
  assert.equal(await saved(), original)
  await page.reload()
  await page.waitForSelector('.demo-exit')
  assert.equal(await page.textContent('#home-task-count'), '3 / 8')
  await inspectModel(page, name)
  await page.click('.home-card-ledger')
  await page.waitForSelector('#world[data-form=helix][data-intro=done]', { timeout: scaledTimeout(60000) })
  await modelNavigation(page, 'expenses', '03 / HELIX · 双螺旋')
  assert.equal(await page.locator('#panel .slip').count(), 10)
  await page.locator('#panel [data-act=extract]').first().click()
  await page.waitForSelector('#world[data-card=open]')
  assert.equal(await page.textContent('.paper-title'), '食堂午餐')
  if (name === 'desktop') await checkReadingSpace(page)
  await page.screenshot({ path: `.work/${name}-reading.png` })
  if (name === 'desktop') await previewNote(page)
  await page.locator('.demo-exit').click({ noWaitAfter: true })
  await page.waitForURL(url, { timeout: scaledTimeout(60000) })
  await page.waitForSelector('body[data-view=home]')
  assert.equal(await saved(), original)
  assert.equal(await page.textContent('#home-expense-total'), '¥0.00')
}

async function workspaceChecks() {
  const desktop = await open({ width: 1440, height: 900 })
  await home(desktop, 'desktop')
  await demo(desktop, 'desktop')
  await desktop.waitForSelector('#startup', { state: 'hidden', timeout: scaledTimeout(5000) })
  await desktop.locator('.home-card-tasks').press('Enter')
  await desktop.waitForSelector('body[data-view=tasks] #world[data-ready]')
  assert.equal(await desktop.locator('.panel').isVisible(), true)
  await focus(desktop, 'desktop')
  await desktop.click('nav a[href="#home"]')
  await home(desktop, 'desktop-return', false)
  await desktop.close()

  const mobile = await open({ width: 390, height: 844 }, '', true)
  await home(mobile, 'mobile')
  await demo(mobile, 'mobile')
  await focus(mobile, 'mobile')
  await mobile.close()

  assert.deepEqual(errors, [])
}

async function introChecks() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(30000)
  const pageErrors = []
  page.on('pageerror', error => pageErrors.push(error.message))
  try {
    await page.goto(`${url}#tasks`)
    await page.waitForSelector('body[data-view=tasks]')
    await page.waitForSelector('#world[data-form=mobius][data-intro=done]', { timeout: scaledTimeout(60000) })
    await page.goto(`${url}#expenses`)
    await page.waitForSelector('body[data-view=expenses]')
    await page.waitForSelector('#world[data-form=helix][data-intro=done]', { timeout: scaledTimeout(60000) })
    assert.deepEqual(pageErrors, [])
  } finally {
    await page.close()
  }
}

const checkList = [dailyChecks, metalChecks, specimenChecks, immersionChecks, periodChecks, periodMotion, zoomFilters, editing, journey, studyChecks, libraryChecks, gestures, ledgerChecks, assistantChecks, smartCaptureChecks, reviewChecks, growthChecks, growthFallback, storageChecks, cloudChecks]
const cases = [
  ['workspace', workspaceChecks, 'Workspace, lazy 3D, zoom, blueprint, survey, pickup, focus and mobile layout passed'],
  ['intro', introChecks, 'introChecks passed'],
  ...checkList.map(check => [check.name, check, `${check.name} passed`])
]
const aliases = { study: 'studyChecks', immersion: 'immersionChecks' }
const requested = (process.env.CASES || '').split(',').map(name => name.trim()).filter(Boolean)

try {
  const selected = requested.length
    ? requested.map(name => {
        const key = aliases[name] || name
        const entry = cases.find(([id]) => id === key)
        if (!entry) throw new Error(`Unknown CASES entry: ${name}`)
        return entry
      })
    : cases.filter(([id]) => id !== 'intro')
  for (const [, run, label] of selected) {
    await run(browser, url)
    console.log(label)
  }
} finally {
  await browser.close()
}
