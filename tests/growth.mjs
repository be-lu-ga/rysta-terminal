import assert from 'node:assert/strict'
import { fresh } from '../src/data.js'
import { calendarDays } from '../src/growth.js'
import { replaceStored } from './storage-helper.mjs'

async function checkLabels(page, peak) {
  await page.locator('.year-annotations span', { hasText: peak }).first().waitFor()
  const problems = await page.locator('.year-canvas').evaluate(plot => {
    const area = plot.getBoundingClientRect()
    const bounds = [...plot.querySelectorAll('.year-axis span, .year-annotations span')].map(el => el.getBoundingClientRect())
    return bounds.filter((r, i) => r.left < area.left || r.right > area.right || r.top < area.top || r.bottom > area.bottom ||
      bounds.slice(0, i).some(b => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top))
      .map(r => [r.x - area.x, r.y - area.y, r.width, r.height])
  })
  assert.deepEqual(problems, [], `clipped or overlapping labels: ${JSON.stringify(problems)}`)
}

async function checkRidgeFoot(canvas) {
  const png = await canvas.screenshot({ scale: 'css' })
  const [slope, foot] = await canvas.evaluate(async (_, bytes) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(bytes), c => c.charCodeAt(0))]))
    const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')
    ctx.drawImage(image, 0, 0)
    const paper = ctx.getImageData(0, 0, 1, 1).data[1]
    const contrast = (offset, height) => {
      const { data } = ctx.getImageData(image.width * .15, image.height - 32 + offset, image.width * .7, height)
      let sum = 0
      for (let i = 1; i < data.length; i += 4) sum += Math.abs(data[i] - paper)
      return 4 * sum / data.length
    }
    return [contrast(-16, 16), contrast(8, 24)]
  }, png.toString('base64'))
  assert.ok(slope > 5 && foot < slope * .34, `dense band above months: slope=${slope}, foot=${foot}`)
}

async function checkScale(page) {
  const counts = [12, 28, 18, 42, 24, 36, 87, 31, 16, 54, 72, 45]
  await page.waitForSelector('.year-canvas canvas[data-month-points]')
  const { errors, gap } = await page.evaluate(counts => {
    const canvas = document.querySelector('.year-canvas canvas')
    const area = canvas.getBoundingClientRect()
    const points = JSON.parse(canvas.dataset.monthPoints)
    const ticks = [...document.querySelectorAll('.year-axis span')]
    const center = el => el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2
    const baseline = center(ticks[0])
    const unit = (baseline - center(ticks.at(-1))) / Number(ticks.at(-1).textContent)
    const buttons = [...document.querySelectorAll('.month-scale button')]
    const errors = buttons.map((el, i) => {
      const { left, width } = el.getBoundingClientRect()
      return [area.left + points[i].x - left - width / 2, area.top + points[i].y - baseline + counts[i] * unit]
    })
    return { errors, gap: center(buttons[0]) - baseline }
  }, counts)
  assert.ok(gap >= 34 && gap <= 40, `month centre is ${gap}px below zero`)
  assert.ok(errors.flat().every(d => Math.abs(d) < 1), `month alignment errors: ${JSON.stringify(errors)}`)
  assert.deepEqual(await page.locator('.year-axis span').allTextContents(), ['0', '20', '40', '60', '80', '100'])
  assert.match(await page.innerText('.year-annotations .low'), /最低.*12/)
  assert.match(await page.innerText('.year-annotations .peak'), /峰值.*87/)
  assert.match(await page.innerText('.year-annotations .selected'), /选中.*45/)
  const stems = await page.locator('.year-annotations span').evaluateAll(labels => {
    const canvas = document.querySelector('.year-canvas canvas')
    const points = JSON.parse(canvas.dataset.monthPoints)
    return labels.every(el => {
      const stem = getComputedStyle(el, '::after')
      const marker = points[el.dataset.month]
      const x = el.getBoundingClientRect().left + parseFloat(stem.left) - canvas.getBoundingClientRect().left
      return getComputedStyle(el).borderWidth === '0px' && parseFloat(stem.height) > 0 && Math.abs(x - marker.x) < 1
    })
  })
  assert.ok(stems, 'value labels should have fine leaders aligned with their markers, without boxes')
  const active = page.locator('.month-scale [aria-pressed=true]')
  assert.equal(await active.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)')
}

async function checkHeat(page) {
  const grid = page.locator('.activity-heat .heat-grid')
  const output = page.locator('.activity-heat .heat-foot output')
  const checkins = page.locator('.checkin-heat')
  const day = date => grid.locator(`[data-day="2026-${date}"]`)
  const selected = day('12-20')
  const july = day('07-20')
  const opacity = el => el.evaluate(b => +getComputedStyle(b).opacity)
  await selected.click()
  const original = await output.innerText()
  const report = await page.innerText('.year-report')
  await july.hover()
  assert.equal(await page.innerText('.year-reading'), '07 月 · 87 次')
  assert.match(await output.innerText(), /2026-07-20.*4 次活动.*完成 1 项.*专注 26 分钟.*支出 ¥22.82.*随记 1 篇/)
  assert.equal(await page.innerText('.year-report'), report)
  assert.equal(await selected.getAttribute('aria-pressed'), 'true')
  assert.equal(await page.getAttribute('.month-scale [aria-pressed=true]', 'data-month'), '11')
  assert.equal(await opacity(day('07-19')), 1)
  assert.equal(await opacity(checkins.locator('[data-day="2026-07-19"]')), 1)
  await page.mouse.move(1, 1)
  assert.equal(await output.innerText(), original)
  assert.equal(await page.innerText('.year-reading'), '12 月 · 45 次')
  assert.equal(await opacity(selected), 1)
  assert.ok(await opacity(july) < 1 && await opacity(july) >= .5)
  assert.equal(await grid.locator('small').count(), 12)
  assert.equal(await grid.locator('button').evaluateAll(els => new Set(els.map(el => el.dataset.level)).size), 5)
  assert.equal(await grid.evaluate(el => el.getAnimations({ subtree: true }).length), 0)
  await day('07-31').focus()
  assert.match(await output.innerText(), /2026-07-31.*0 次活动/)
  assert.equal(await page.innerText('.year-report'), report)
  await page.keyboard.press('ArrowDown')
  assert.equal(await day('08-01').getAttribute('aria-pressed'), 'true')
  assert.equal(await checkins.locator('[aria-pressed=true]').getAttribute('data-day'), '2026-08-01')
  assert.equal(await page.innerText('.year-reading'), '08 月 · 31 次')
  assert.equal(await grid.locator('button[tabindex="0"]').count(), 1)
  await page.locator('.month-scale [data-month="11"]').hover()
  assert.equal(await opacity(selected), 1)
  await page.setViewportSize({ width: 901, height: 850 })
  await page.click('.month-scale [data-month="6"]')
  await july.click()
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  assert.match(await output.innerText(), /2026-07-20/, 'centering a selection must not preview a different date')
  assert.equal(await page.innerText('.year-reading'), '07 月 · 87 次')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.click('.month-scale [data-month="11"]')
}

async function enterArray(page, action) {
  const layout = () => page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    const buttons = [...document.querySelectorAll('.year-modes button')].map(button => {
      const { x, y, width, height } = button.getBoundingClientRect()
      return [x, y, width, height]
    })
    return { buttons, paper: getComputedStyle(document.body).backgroundColor }
  })
  const ridge = await layout()
  await page.locator('[data-view-mode=array]')[action]()
  const array = await layout()
  assert.equal(array.paper, ridge.paper, 'switching year views must preserve the page background')
  assert.equal(array.buttons.length, 2)
  assert.ok(array.buttons.every((box, i) => box.every((n, j) => Math.abs(n - ridge.buttons[i][j]) <= 1)),
    `year mode buttons shifted: ${JSON.stringify([ridge.buttons, array.buttons])}`)
}

async function checkGrowthHeader(page, url) {
  const navigation = () => page.locator('body > header :is(.brand, nav, .utilities)').evaluateAll(items =>
    items.map(el => el.getBoundingClientRect().x))
  await page.goto(`${url}?demo=1&growth-demo=1&view=array#home`)
  await page.waitForSelector('body[data-view=home]')
  await page.evaluate(() => document.fonts.ready)
  const home = await navigation()
  await page.click('nav a[href="#growth"]')
  await page.waitForSelector('.year-array canvas[data-ready]')
  assert.deepEqual(await navigation(), home, 'opening the array must not shift the main navigation')
  const header = () => page.evaluate(() => {
    const boxes = selector => [...document.querySelectorAll(selector)].map(el => {
      const { x, y, width, height } = el.getBoundingClientRect()
      return [x, y, width, height]
    })
    return {
      shared: boxes('body > header nav, #growth-title, .year-nav, .growth-tabs a, .array-clock'),
      github: boxes('.github-source a, [data-nav=refresh]'),
      modes: boxes('.year-modes button'),
      scroll: scrollY
    }
  })
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    const array = await header()
    await page.click('[data-view-mode=ridge]')
    assert.deepEqual(await header(), array, 'returning to the ridge must not move the header')
    assert.equal(await page.locator('#archive-view').evaluate(el => el.getAnimations().length), 0)
    await page.waitForSelector('.year-canvas canvas[data-month-points]')
    assert.deepEqual(await header(), array)

    const response = Promise.withResolvers()
    await page.route('**/api/github-calendar*', async route => {
      await response.promise
      await route.fulfill({ status: 504, json: {} })
    }, { times: 1 })
    await page.click('.growth-tabs [href="#github"]')
    await page.waitForSelector('[data-nav=refresh]:disabled')
    const loading = await header()
    const status = await page.innerText('.growth-source [role=status]')
    response.resolve()
    assert.match(status, /正在更新/)
    assert.deepEqual(loading.shared, array.shared, 'loading GitHub must preserve the header')
    await page.waitForSelector('[data-nav=refresh]:enabled')
    assert.match(await page.innerText('.growth-source'), /@be-lu-ga.*超时/s)
    assert.ok(await page.isHidden('.year-modes'))
    assert.deepEqual(await page.locator('.growth-metrics strong').allTextContents(), ['—', '—', '—', '—'])
    assert.deepEqual(await header(), loading, 'GitHub errors must preserve the header and account link')
    await page.getByRole('link', { name: '本地记录' }).click()
    await page.waitForSelector('[data-view-mode=ridge][aria-pressed=true]')
    assert.deepEqual(await header(), array)
    await enterArray(page, 'click')
    await page.waitForSelector('.year-array canvas[data-ready]')
    assert.deepEqual(await header(), array)
  }
}

async function checkYearArray(page) {
  const field = page.locator('.year-array')
  const canvas = field.locator('canvas[data-ready]')
  const day = date => field.locator(`button[data-day="${date}"]`)
  const mode = name => page.locator(`[data-view-mode=${name}]`)
  assert.equal(await mode('ridge').getAttribute('aria-pressed'), 'true')
  await enterArray(page, 'click')
  await canvas.waitFor()
  const stage = await canvas.boundingBox()
  const viewport = page.viewportSize()
  assert.ok(stage.width >= viewport.width * .96 && stage.height >= viewport.height * .95,
    'array must extend under the controls across the viewport: ' + JSON.stringify(stage))
  assert.equal(await field.locator('button[data-day]').count(), 365)
  assert.equal(await field.locator('button[data-day][tabindex="0"]').count(), 1)
  assert.ok(await day('2026-12-29').isDisabled())
  assert.ok(await page.isHidden('.year-report'))
  const before = await page.textContent('.year-report')
  const aperture = await field.boundingBox()
  const center = { x: aperture.x + aperture.width / 2, y: aperture.y + aperture.height / 2 + 18 }
  await canvas.hover({ position: center })
  const hovered = (await page.innerText('.year-reading')).slice(0, 10)
  assert.match(hovered, /^2026-\d\d-\d\d$/)
  assert.equal(await field.evaluate(el => el.getAnimations({ subtree: true }).length), 0)
  assert.equal(await page.textContent('.year-report'), before)
  await canvas.click({ position: center })
  assert.equal(await field.locator('.history-head h3').innerText(), hovered)
  assert.equal(await day(hovered).getAttribute('aria-pressed'), 'true')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => location.hash !== '#growth' || !document.querySelector('.year-array .year-detail'))
  assert.equal(new URL(page.url()).hash, '#growth', 'Escape should return the plate before leaving growth')
  assert.ok(await page.isHidden('.year-report'))
  await page.click('[data-drawer=report]')
  assert.ok(await page.locator('.year-report .year-detail').isVisible())
  assert.ok(await page.evaluate(() => {
    const visible = selector => {
      const box = document.querySelector(selector).getBoundingClientRect()
      return box.width && box.height && box.top >= 0 && box.bottom <= innerHeight
    }
    return visible('.growth-metrics [data-metric=minutes] strong') && visible('.monthly h2')
  }), 'annual focus and current month must be readable alongside the array without scrolling')
  await page.keyboard.press('Escape')
  assert.ok(await page.isHidden('.year-report'))
  await page.locator('.month-scale [data-month="3"] b').hover()
  assert.equal(await page.innerText('.year-reading'), '04 月 · 42 次')
  assert.match(await page.innerText('.monthly h2'), /12 月报告/)
  // July 19 has 63 minutes. Its crest must not hide the shorter July 20 plate.
  await page.click('.month-scale [data-month="6"]')
  const july = page.locator('.day-rail [data-day="2026-07-20"]')
  const heights = new Set()
  for (const [key, value] of Object.entries({ done: '1 项', minutes: '26 分钟', notes: '1 篇', checkins: '未签到', cents: '¥22.82', count: '4 次' })) {
    await page.click(`[data-metric=${key}]`)
    await july.hover()
    assert.ok((await page.innerText('.year-reading')).includes(value), key)
    heights.add(await july.evaluate(el => getComputedStyle(el, '::before').height))
  }
  assert.ok(heights.size >= 4, 'day heights must change with the selected metric')
  const guide = page.locator('.array-guide')
  await page.waitForSelector('.array-guide[data-day="2026-07-20"]')
  assert.ok(await guide.locator('path').evaluate(path => path.getTotalLength() > 50))
  assert.equal(await page.locator('.day-rail .lit').getAttribute('data-day'), '2026-07-20')
  await page.click('[data-metric=minutes]')
  const area = await canvas.boundingBox()
  let hit
  for (let y = .3; y <= .5; y += .01) {
    const position = { x: area.width * .6, y: area.height * y }
    await canvas.hover({ position })
    if ((await page.innerText('.year-reading')).startsWith('2026-07-20')) {
      hit = position
      break
    }
  }
  assert.ok(hit, 'July 20 must be pickable between the neighboring plates')
  await canvas.click({ position: hit })
  assert.equal(await page.innerText('.history-head h3'), '2026-07-20')
  assert.match(await field.locator('.plate-reading').innerText(), /专注.*26 分钟/s)
  assert.equal(await page.locator('.history [data-open]').count(), 4)
  const bounds = await canvas.boundingBox()
  const detail = await field.locator('.year-detail').boundingBox()
  assert.ok(bounds.x <= detail.x && detail.x + detail.width <= bounds.x + bounds.width &&
    bounds.y <= detail.y && detail.y + detail.height <= bounds.y + bounds.height)
  assert.equal(await page.locator('.heat-grid [data-day="2026-07-20"][aria-pressed=true]').count(), 2)
  assert.equal(await page.getAttribute('.month-scale [aria-pressed=true]', 'data-month'), '6')
  await page.hover('.day-rail [data-day="2026-07-19"]')
  assert.equal(await page.innerText('.year-reading'), '2026-07-20 · 26 分钟')
  assert.equal(await guide.getAttribute('data-day'), '2026-07-20')
  const marker = await guide.locator('rect').boundingBox()
  assert.ok(Math.abs(marker.x + marker.width / 2 - detail.x) < 1 &&
    Math.abs(marker.y + marker.height / 2 - detail.y - detail.height / 2) < 1, 'leader must meet the edge of the open plate')
  assert.equal(await field.locator('.year-detail').evaluate(el => +getComputedStyle(el).opacity), 1)
  await page.click('[data-nav=day-before]')
  assert.equal(await page.innerText('.history-head h3'), '2026-07-19')
  await page.click('[data-nav=day-after]')
  assert.equal(await page.innerText('.history-head h3'), '2026-07-20')
  await day('2026-07-20').press('ArrowDown')
  assert.ok(await day('2026-07-21').evaluate(el => el === document.activeElement))
  assert.equal(await page.innerText('.history-head h3'), '2026-07-20')
  await page.keyboard.press('Enter')
  assert.equal(await page.innerText('.history-head h3'), '2026-07-21')
  await page.click('[data-nav=month]')
  assert.equal(await page.locator('.history [data-open]').count(), 87)
  await page.click('[data-nav=prev]')
  await page.click('[data-nav=prev]')
  await day('2024-02-29').press('Enter')
  assert.equal(await field.locator('button[data-day]').count(), 366)
  assert.equal(await page.innerText('.history-head h3'), '2024-02-29')
  assert.match(await page.innerText('.history'), /暂无记录/)
  await page.click('[data-nav=next]')
  assert.equal(await field.locator('[data-day][aria-pressed=true]').count(), 0)
  await page.click('[data-nav=next]')
  await page.click('.month-scale [data-month="11"]')
  await page.click('.day-rail [data-day="2026-12-28"]')
  assert.ok(await page.isDisabled('[data-nav=day-after]'))
  await page.click('[data-nav=month]')
  await mode('ridge').click()
  assert.equal(await field.locator('canvas').count(), 0)
  // Desktop scrollbars still reserve space when the window uses the mobile layout.
  await page.setViewportSize({ width: 390, height: 844 })
  await enterArray(page, 'click')
  await mode('ridge').click()
  await page.setViewportSize({ width: 1440, height: 900 })
}

async function checkInsights(page) {
  const section = page.locator('.year-insights')
  const item = key => section.locator(`[data-insight=${key}]`)
  assert.equal(await section.locator('button').count(), 4)
  const summary = await section.innerText()
  for (const [key, value, detail, metric, month, date] of [
    ['focus', '65 分钟', '03/13', 'minutes', 3, '2026-03-13'],
    ['spending', '+¥60.61', '11 月较 10 月', 'cents', 11],
    ['longest', '24 天', '04/03 至 04/26', 'count', 4, '2026-04-03'],
    ['busiest', '07 月', '87 次活动', 'count', 7]
  ]) {
    const button = item(key)
    const text = await button.innerText()
    assert.ok(text.includes(value) && text.includes(detail), text)
    if (key === 'focus') {
      assert.match(text, /3 天并列/)
      await button.focus()
      await page.keyboard.press('Enter')
    } else await button.click()
    assert.equal(await page.getAttribute('.growth-metrics [aria-pressed=true]', 'data-metric'), metric)
    assert.equal(await page.getAttribute('.month-scale [aria-pressed=true]', 'data-month'), String(month - 1))
    assert.deepEqual(await page.locator('.heat-grid [aria-pressed=true]').evaluateAll(els => els.map(el => el.dataset.day)),
      date ? [date, date] : [])
    assert.ok(await page.locator(date ? '.history-head h3:focus' : '.monthly h2:focus').count())
    assert.equal(await section.innerText(), summary)
  }
  await page.click('.month-scale [data-month="11"]')
}

async function checkMonthly(page, url) {
  const data = fresh('2026-12-28', true)
  const bill = (id, date, cents) => ({ id, date, cents, text: '实验耗材', category: '学习' })
  data.expenses = [bill('prior', '2025-12-31', 801), bill('tiny', '2026-01-02', 12),
    ...Array.from({ length: 12 }, (_, i) => bill(`last-${i}`, '2025-11-01', 999999999)),
    ...Array.from({ length: 12 }, (_, i) => bill(`big-${i}`, '2026-01-01', 999999999))]
  await page.goto(`${url}#growth`)
  await page.waitForSelector('body[data-view=growth]')
  assert.match(await page.innerText('.year-insights'), /暂无活动/)
  assert.equal(await page.locator('.year-insights button').count(), 0)
  await replaceStored(page, data)
  await page.evaluate(() => localStorage.setItem('rysta.daily.checkin', JSON.stringify({ date: '2026-12-28', days: 90 })))
  await page.reload()
  await page.waitForSelector('.checkin-heat [data-day]')
  const levels = await page.locator('.checkin-heat [data-day]').evaluateAll(days => [...new Set(days.map(d => d.dataset.level))])
  assert.deepEqual(levels, ['0', '1', '2', '3', '4'])
  await page.setViewportSize({ width: 320, height: 700 })
  await page.click('.month-scale [data-month="0"]')
  const last = page.locator('.monthly tbody tr').last()
  assert.deepEqual(await last.locator('td').allTextContents(), ['¥120000000.00', '+¥119999991.99'])
  for (const width of [901, 320]) {
    await page.setViewportSize({ width, height: 700 })
    const singleLine = await page.locator('.monthly tbody tr:last-child td, [data-metric=cents] strong').evaluateAll(
      cells => cells.every(el => {
        const range = document.createRange()
        range.selectNodeContents(el)
        return el.scrollWidth <= el.clientWidth && range.getClientRects().length === 1
      }))
    assert.ok(singleLine, `wrapped monetary amounts at ${width}px`)
  }
  assert.match(await page.innerText('.monthly-rate'), /无任务/)
  assert.equal(await page.locator('.monthly [role=progressbar],.study-rank').count(), 0)
  assert.equal(await last.locator('.month-trend rect').count(), 31)
  assert.equal(await page.locator('.history [data-open=expenses]').count(), 13)
  assert.equal(await page.locator('.year-insights button').count(), 2)
  assert.match(await page.innerText('.year-insights'), /暂无专注/)
  assert.equal(await page.locator('.year-insights button[data-insight=spending]').count(), 0)
  await page.click('[data-nav=prev]')
  assert.match(await page.innerText('.year-insights'), /12 月较 11 月/)
  const delta = page.locator('[data-insight=spending] strong')
  assert.equal(await delta.innerText(), '-¥119999991.87')
  for (const width of [1140, 430, 320]) {
    await page.setViewportSize({ width, height: 700 })
    assert.ok(await delta.evaluate(el => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return range.getClientRects().length === 1 && el.scrollWidth <= el.parentElement.clientWidth
    }), `insight amount wrapped at ${width}px`)
  }
  await page.click('[data-nav=next]')
  await page.click('.month-scale [data-month="1"]')
  assert.deepEqual(await last.locator('td').allTextContents(), ['¥0.00', '-¥120000000.00'])
  assert.equal(await last.locator('.month-trend rect').count(), 28)
  assert.match(await page.innerText('.history'), /暂无记录/)

  await page.route('**/github-2026.json', route => route.fulfill({
    json: { user: 'be-lu-ga', asOf: '2026-02-03', days: { '2026-02-03': 3 } }
  }))
  await page.click('.growth-tabs [href="#github"]')
  await page.waitForSelector('[data-nav=refresh]:enabled')
  assert.ok(await page.locator('.year-insights').isHidden())
  assert.equal(await page.locator('.year-insights').textContent(), '')
  assert.equal(await page.locator('.month-trend rect').count(), 3)
  assert.match(await page.innerText('.monthly'), /3 次贡献/)
  await page.click('.month-scale [data-month="2"]')
  assert.match(await page.innerText('.monthly'), /暂无数据/)
  assert.doesNotMatch(await page.innerText('.year-report'), /0 次贡献|0 个活跃日|任务|支出/)
  assert.match(await page.innerText('.activity-heat .heat-foot output'), /暂无数据/)
  assert.match(await page.innerText('.year-reading'), /暂无数据/)
  assert.equal(await page.locator('.month-trend').count(), 0)
  assert.ok(await page.locator('.year-canvas canvas').evaluate(el => getComputedStyle(el).maskImage !== 'none'),
    'unavailable months must not show zero markers')
}

export async function growthChecks(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })
  const errors = [], requests = []
  page.setDefaultTimeout(20000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error' && m.text().includes('THREE.')) errors.push(m.text()) })
  await page.clock.setFixedTime(new Date('2026-12-28T12:00:00'))
  const status = page.locator('.growth-source [role=status]')
  const refresh = page.locator('[data-nav=refresh]')
  const grid = page.locator('.activity-heat .heat-grid')
  const checkins = page.locator('.checkin-heat')
  const totals = () => page.locator('.growth-metrics strong').allTextContents()
  const selected = () => grid.locator('[aria-pressed=true]').getAttribute('data-day')
  const day = date => grid.locator(`[data-day="${date}"]`)
  const visibleDay = el => {
    const box = el.getBoundingClientRect(), viewport = el.parentElement.parentElement.getBoundingClientRect()
    return box.left >= viewport.left && box.right <= viewport.right
  }
  let live = false
  await page.route('**/api/github-calendar*', route => {
    const path = new URL(route.request().url())
    requests.push(path.search)
    if (!live) return route.fulfill({ status: 504, json: {} })
    const html = calendarDays(2026).map(({ date }) =>
      `<div id="d${date}" data-date="${date}"></div><tool-tip for="d${date}">${
        date === '2026-12-28' ? '1 contribution' : date === '2026-02-01' ? '1,234 contributions' : 'No contributions'
      } on ${date}</tool-tip>`).join('')
    return route.fulfill({ json: { html } })
  })
  try {
    await checkGrowthHeader(page, url)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`${url}?demo=1`)
    await page.click('nav a[href="#growth"]')
    await grid.waitFor()
    assert.equal(await page.locator('a[href^="#"]:visible').count(), 10)
    assert.deepEqual(await totals(), ['28', '4', '180', '8', '0', '¥236.80'])
    assert.match(await page.innerText('.monthly'), /44%/)
    assert.equal(await page.locator('.monthly .month-trend').count(), 5)
    assert.equal(await page.locator('.month-trend').first().locator('rect').count(), 28)
    assert.equal(await page.getAttribute('.monthly [role=progressbar]', 'aria-valuenow'), '4')
    assert.equal(await page.getAttribute('.monthly [role=progressbar]', 'aria-valuemax'), '9')
    assert.match(await page.innerText('.study-rank:first-of-type'), /65 min/)
    assert.equal(await page.locator('.study-rank').count(), 3)
    assert.equal(await page.locator('.day-events time[datetime]').count(), 8)
    assert.equal(await grid.locator('button').count(), 365)
    assert.ok(await day('2026-12-29').isDisabled())
    assert.ok(await checkins.isVisible())
    assert.match(await checkins.locator('.heat-title').innerText(), /签到热力图.*累计签到 0 天/s)
    assert.match(await checkins.locator('[data-day="2026-12-28"]').getAttribute('aria-label'), /未签到/)
    assert.match(await checkins.locator('[data-day="2026-12-29"]').getAttribute('aria-label'), /暂无数据/)
    await page.click('[data-metric=checkins]')
    assert.match(await page.innerText('.activity-heat .heat-title'), /年度活动/)
    await page.click('[data-metric=minutes]')
    assert.ok(await checkins.isVisible())
    assert.match(await day('2026-12-28').getAttribute('aria-label'), /次活动/)
    assert.match(await page.innerText('.year-caption'), /180 分钟/)
    const canvas = page.locator('.year-plot canvas')
    const box = await canvas.boundingBox()
    await page.waitForSelector('.year-plot canvas[data-month-points]')
    assert.ok(await page.locator('.year-annotations [data-month]').count() >= 2)
    assert.equal(await page.locator('.year-axis [data-level]').count(), 5)
    const reading = page.locator('.year-reading')
    const monthPoint = index => page.evaluate(i => {
      const point = JSON.parse(document.querySelector('.year-plot canvas').dataset.monthPoints)[i]
      return { x: point.x, y: point.y }
    }, index)
    const february = await monthPoint(1)
    await canvas.hover({ position: february })
    assert.match(await page.innerText('.year-plot'), /02 月 · 0 分钟/)
    assert.match(await page.innerText('.monthly h2'), /12 月/)
    await page.mouse.move(1, 1)
    assert.equal(await reading.innerText(), '12 月 · 180 分钟')
    await canvas.click({ position: february })
    assert.equal(await page.getAttribute('.month-scale [data-month="1"]', 'aria-pressed'), 'true')
    await page.locator('.month-scale [data-month="0"]').focus()
    assert.equal(await reading.innerText(), '01 月 · 0 分钟')
    await page.keyboard.press('Enter')
    assert.match(await page.innerText('.monthly h2'), /01 月/)
    await page.click('.month-scale [data-month="11"]')
    await day('2026-12-27').click()
    await page.keyboard.press('ArrowDown')
    assert.equal(await selected(), '2026-12-28')
    assert.equal(await page.locator('.history [data-open=expenses]').count(), 2)
    assert.deepEqual(requests, [], 'local records should not request GitHub')
    await page.screenshot({ path: '.work/growth-desktop.png', fullPage: true })
    await page.locator('.growth-tabs [href="#github"]').press('Enter')
    await page.waitForSelector('[data-nav=refresh]:enabled')
    assert.ok(await checkins.isHidden())
    assert.equal(await page.getAttribute('nav [aria-current=page]', 'href'), '#growth')
    assert.equal(await page.getAttribute('.growth-tabs [aria-current=page]', 'href'), '#github')
    assert.deepEqual(requests, ['?user=be-lu-ga&year=2026'])
    assert.deepEqual(await totals(), ['160', '25', '8', '19'])
    assert.equal(await reading.innerText(), '12 月 · 154 次')
    assert.match(await status.innerText(), /快照 2026-12-28/)
    assert.equal(await grid.locator('[aria-pressed=true]').count(), 1)
    assert.equal(await selected(), '2026-12-28')
    assert.equal(await page.locator('.history [data-open]').count(), 0)
    assert.equal(await page.locator('.monthly .month-trend').count(), 1)
    assert.match(await page.innerText('.monthly'), /154 次贡献/)
    assert.doesNotMatch(await page.innerText('.monthly'), /任务|专注|支出|随记|签到/)
    await refresh.click()
    await page.waitForSelector('[data-nav=refresh]:enabled')
    assert.match(await status.innerText(), /快照 2026-12-28/)
    await page.click('[data-act=theme]')
    await page.setViewportSize({ width: 320, height: 640 })
    await page.waitForFunction(() => document.querySelector('.activity-heat .heat-viewport').scrollLeft > 0)
    assert.ok(await day('2026-12-28').evaluate(visibleDay))
    const growthSizes = await page.locator('#archive-view,.growth-head,.growth-source,.growth-metrics,.year-report').evaluateAll(
      els => els.map(el => ({ id: el.id, className: el.className, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth })))
    assert.ok(growthSizes.every(el => el.scrollWidth <= el.clientWidth + 1),
      `growth page overflows at 320px: ${JSON.stringify(growthSizes)}`)
    await page.screenshot({ path: '.work/github-mobile.png', fullPage: true })
    await page.click('[data-nav=prev]')
    await page.waitForSelector('[data-nav=refresh]:enabled')
    assert.match(await status.innerText(), /超时/)
    assert.ok(await page.locator('.growth-layout').isHidden())
    await page.click('[data-nav=next]')
    await page.waitForSelector('[data-nav=refresh]:enabled')
    live = true
    await refresh.click()
    await page.waitForSelector('[data-nav=refresh]:enabled')
    assert.match(await status.innerText(), /公开日历/)
    assert.deepEqual(await totals(), ['1235', '2', '1', '1234'])
    await day('2026-12-27').click()
    await page.click('.growth-tabs [href="#growth"]')
    await checkins.waitFor()
    assert.equal(await selected(), '2026-12-27')
    assert.ok(await checkins.isVisible())
    await page.click('.history [data-open=notes]')
    await page.waitForSelector('body[data-view=notes] #panel .slip')
    assert.equal(await page.inputValue('#panel input[type=date]'), '2026-12-27')
    assert.match(await page.innerText('.entries'), /原理图核对/)

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`${url}?demo=1&growth-demo=1#growth`)
    await grid.waitFor()
    assert.equal(await page.getAttribute('body', 'data-view'), 'growth', await page.textContent('#toast'))
    assert.ok(await page.locator('.home-dashboard').isHidden())
    assert.ok((await canvas.boundingBox()).width > 800)
    assert.equal(await page.locator('.history [data-open]').count(), 45)
    assert.ok(await page.locator('.history [data-open=expenses] span').first().innerText())
    await checkLabels(page, '87')
    await checkScale(page)
    await checkRidgeFoot(canvas)
    await checkHeat(page)
    await checkYearArray(page)
    await checkInsights(page)
    await canvas.hover({ position: await monthPoint(6) })
    await page.waitForSelector('.year-annotations [role=tooltip]')
    assert.match(await page.innerText('.year-annotations [role=tooltip]'), /07 月 · 87 次/)
    assert.match(await page.innerText('.monthly h2'), /12 月/)
    await page.mouse.move(1, 1)
    assert.equal(await page.locator('.year-annotations [role=tooltip]').count(), 0)
    await page.click('.month-scale [data-month="6"]')
    assert.equal(await reading.innerText(), '07 月 · 87 次')
    assert.equal(await page.locator('.history [data-open]').count(), 87)
    await page.setViewportSize({ width: 390, height: 844 })
    assert.ok((await canvas.boundingBox()).y < 600)
    assert.ok(await page.locator('.home-dashboard').isHidden())
    await page.click('.month-scale [data-month="11"]')
    await checkLabels(page, '87')
    await checkScale(page)
    await checkRidgeFoot(canvas)
    await page.click('.month-scale [data-month="6"]')
    await page.click('[data-metric=cents]')
    await checkLabels(page, '¥214.76')
    assert.equal(await page.locator('.year-axis span').last().innerText(), '¥250.00')
    assert.equal(await reading.innerText(), '07 月 · ¥214.76')
    live = false
    await checkMonthly(page, url)
    assert.deepEqual(errors, [])
  } finally { await page.close() }
}

export async function growthFallback(browser, url) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  page.setDefaultTimeout(20000)
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind === 'webgl2' ? null : getContext.call(this, kind, ...args)
    }
  })
  try {
    await page.clock.setFixedTime(new Date('2026-12-28T12:00:00'))
    await page.goto(`${url}?demo=1&growth-demo=1#growth`)
    await page.waitForSelector('.year-flat:visible')
    await checkLabels(page, '87')
    await checkScale(page)
    const day = page.locator('.activity-heat [data-day="2026-07-20"]')
    assert.ok((await day.boundingBox()).width >= 20)
    await day.tap()
    assert.match(await page.innerText('.activity-heat .heat-foot output'), /2026-07-20.*专注 26 分钟/)
    assert.equal(await page.innerText('.year-reading'), '07 月 · 87 次')
    assert.equal(await page.locator('.history [data-open]').count(), 4)
    assert.equal(await page.locator('.year-annotations [role=tooltip]').count(), 0)
    await page.tap('[data-metric=cents]')
    await checkLabels(page, '¥214.76')
    await page.tap('.year-insights [data-insight=focus]')
    assert.equal(await page.innerText('.history-head h3'), '2026-03-13')
    assert.equal(await page.locator('.history [data-open=sessions]').count(), 1)
    assert.equal(await page.innerText('.year-reading'), '03 月 · 194 分钟')
    await enterArray(page, 'tap')
    await page.waitForSelector('.year-array [data-day="2026-03-13"][aria-pressed=true]')
    await page.waitForSelector('.year-array canvas', { state: 'detached' })
    assert.ok(await page.locator('.year-array').evaluate(el => el.scrollWidth <= el.clientWidth + 1))
    await page.tap('.year-array [data-day="2026-07-20"]')
    assert.equal(await page.locator('.history [data-open]').count(), 4)
    await page.tap('[data-nav=month]')
    await page.tap('[data-drawer=report]')
    assert.match(await page.innerText('.monthly h2'), /07 月报告/)
    await page.tap('[data-drawer=index]')
    await page.tap('.month-scale [data-month="1"]')
    assert.ok(await page.isHidden('.year-report'))
    assert.ok(await page.isHidden('.month-scale'))
    const rail = page.locator('.day-rail')
    assert.equal(await rail.locator('button').count(), 28)
    await page.tap('[data-drawer=index]')
    await page.tap('.month-scale [data-month="6"]')
    const target = rail.locator('[data-day="2026-07-20"]')
    const box = await target.boundingBox()
    assert.ok(box.width >= 44 && box.height >= 44 && box.y + box.height <= (await page.locator('nav').boundingBox()).y)
    await target.tap()
    assert.equal(await page.innerText('.history-head h3'), '2026-07-20')
    assert.equal(await page.locator('.history [data-open]').count(), 4)
    await page.tap('[data-drawer=report]')
    await page.keyboard.press('Escape')
    assert.ok(await page.isHidden('.year-report'))
    assert.equal(await page.innerText('.history-head h3'), '2026-07-20')
    await page.tap('button[data-track=activity]')
    await page.setViewportSize({ width: 320, height: 640 })
    const fit = await page.evaluate(() => {
      const link = document.querySelector('.growth-tabs [href="#github"]')
      const { x, y, width, height } = link.getBoundingClientRect()
      const timeline = document.querySelector('.year-timeline')
      const heat = timeline.querySelector('.activity-heat .heat-viewport')
      return [link.contains(document.elementFromPoint(x + width / 2, y + height / 2)),
        timeline.scrollWidth <= timeline.clientWidth + 1, heat.scrollHeight <= heat.clientHeight + 1]
    })
    assert.deepEqual(fit, [true, true, true], 'GitHub must be tappable and the full heatmap week must fit on narrow screens')
    await page.tap('[data-drawer=index]')
    const monthCells = await page.locator('.month-scale button').evaluateAll(buttons =>
      buttons.map(b => b.getBoundingClientRect()))
    assert.ok(monthCells.every((r, i) => r.height >= 44 && (i < 2 || r.top >= monthCells[i - 2].bottom)))
    await page.tap('[data-drawer=index]')
    await page.tap('button[data-track=checkin]')
    await page.tap('.checkin-heat [data-day="2026-07-21"]')
    assert.equal(await page.innerText('.history-head h3'), '2026-07-21')
    await page.tap('[data-nav=day-before]')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.tap('[data-view-mode=ridge]')
    await page.waitForSelector('.year-flat:visible')
    assert.equal(await page.innerText('.history-head h3'), '2026-07-20')
    await page.goto(`${url}?demo=1#growth`)
    await page.waitForSelector('.year-flat:visible')
    assert.equal(await page.locator('.year-flat polyline').count(), 1)
    const canvas = page.locator('.year-plot canvas')
    const { width } = await canvas.boundingBox()
    await canvas.tap({ position: { x: width * 7.5 / 12, y: 95 } })
    assert.match(await page.innerText('.monthly h2'), /08 月/)
    await page.tap('.month-scale [data-month="0"]')
    assert.match(await page.innerText('.monthly h2'), /01 月/)
    await page.keyboard.press('Escape')
    await page.waitForSelector('.home-dashboard:visible')
    assert.equal(await page.locator('.home-card').count(), 4)
    await page.route('**/api/github-calendar*', route => route.fulfill({ status: 504, json: {} }))
    await page.goto(`${url}?demo=1&growth-demo=1#github`)
    await page.waitForSelector('.growth-tabs [href="#github"][aria-current=page]')
    await page.waitForSelector('[data-nav=refresh]:enabled')
    await page.waitForSelector('.year-flat:visible')
    assert.match(await page.innerText('.growth-source'), /快照 2026-12-28/)
  } finally { await page.close() }
}
