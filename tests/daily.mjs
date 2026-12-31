import assert from 'node:assert/strict'
import { stored } from './storage-helper.mjs'
import { scaledTimeout } from './slow-mode.mjs'

export function weatherFixture(route) {
  const params = new URL(route.request().url()).searchParams
  return route.fulfill({ json: { daily: { time: [params.get('start_date')], weather_code: [2],
    temperature_2m_min: [-3.1], temperature_2m_max: [6.7] } } })
}

export async function dailyChecks(browser, url) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', hasTouch: true })
  const page = await context.newPage()
  const weather = page.locator('#weather')
  const fortune = page.locator('#fortune')
  const unsigned = async () => {
    assert.match(await fortune.innerText(), /每日签到/)
    assert.doesNotMatch(await fortune.textContent(), /吉|宜/)
  }
  const checkIn = async days => {
    await fortune.tap()
    const reading = await page.innerText('#editor')
    assert.match(reading, /今日运势.*吉.*宜.*幸运色/s)
    assert.match(reading, new RegExp(`连续签到\\s*${days}\\s*天`))
    await page.keyboard.press('Escape')
    assert.match(await fortune.innerText(), /已签.*吉/s)
    return reading
  }
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(8000)
  try {
    await page.clock.setFixedTime(new Date('2026-12-31T12:00:00'))
    let offline = false
    const requests = []
    const longCity = 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch'
    await page.route('https://api.open-meteo.com/**', route => {
      const params = new URL(route.request().url()).searchParams
      requests.push([params.get('start_date'), params.get('latitude')])
      if (params.get('latitude') === '53.22') return route.fulfill({ json: { daily: {
        time: [params.get('start_date')], weather_code: [99], temperature_2m_min: [-15], temperature_2m_max: [-12]
      } } })
      return offline ? route.abort() : weatherFixture(route)
    })
    await page.route('https://geocoding-api.open-meteo.com/**', route => route.fulfill({ json: { results: [
      { name: '南京', admin1: '江苏省', country: '中国', latitude: 32.06, longitude: 118.8 },
      { name: longCity, admin1: 'Cymru', country: 'United Kingdom', latitude: 53.22, longitude: -4.2 }
    ] } }))
    await page.goto(url)
    await page.waitForSelector('body[data-view=home]')
    assert.equal(await weather.count(), 1, 'today’s weather is missing from the workspace')
    await weather.filter({ hasText: '多云' }).waitFor()
    assert.match(await weather.textContent(), /北京.*-3.*7°C/s)
    const before = await stored(page)
    await unsigned()
    const other = await context.newPage()
    await other.route('https://api.open-meteo.com/**', weatherFixture)
    await other.goto(url)
  await other.locator('#fortune').filter({ hasText: '每日签到' }).waitFor({ timeout: scaledTimeout(8000) })
    const reading = await checkIn(1)
    const sign = await fortune.innerText()
  await other.locator('#fortune').filter({ hasText: '已签到' }).waitFor({ timeout: scaledTimeout(8000) })
    await other.locator('#fortune').press('Enter')
    assert.equal(await other.innerText('#editor'), reading)
    await other.keyboard.press('Escape')
    await other.tap('nav a[href="#growth"]')
    const nextYear = other.locator('.year-nav [data-nav=next]')
    await nextYear.waitFor()
    assert.ok(await nextYear.isDisabled())
    await weather.tap()
    await page.fill('#editor [name=city]', '南京')
    await page.press('#editor [name=city]', 'Enter')
    await page.getByRole('button', { name: /南京.*江苏/ }).tap()
    await weather.filter({ hasText: '多云' }).waitFor()
    assert.equal(await fortune.innerText(), sign)
    assert.deepEqual(requests.at(-1), ['2026-12-31', '32.06'])
    await page.reload()
    await weather.filter({ hasText: '南京' }).waitFor()
    assert.equal(await fortune.innerText(), sign)
    assert.equal(await checkIn(1), reading)
    await fortune.tap()
    offline = true
    await page.clock.setFixedTime(new Date('2027-01-01T00:05:00'))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await weather.filter({ hasText: '暂不可用' }).waitFor()
    assert.equal(await page.locator('#editor').isVisible(), false, 'yesterday’s draw stayed open after midnight')
    await unsigned()
    const next = await checkIn(2)
    await other.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    assert.ok(await nextYear.isEnabled(), '跨年后应能切到新年查看签到')
    await nextYear.tap()
    const newYear = other.locator('.checkin-heat [data-day="2027-01-01"]')
    await newYear.tap()
    assert.match(await newYear.getAttribute('aria-label'), /连续 2 天/)
    assert.equal(await other.getAttribute('.activity-heat [aria-pressed=true]', 'data-day'), '2027-01-01')
    await other.close()
    assert.doesNotMatch(await weather.textContent(), /7°C/)
    offline = false
    await weather.tap()
    await page.getByRole('button', { name: '刷新天气' }).tap()
    await weather.filter({ hasText: '多云' }).waitFor()
    assert.deepEqual(requests.at(-1), ['2027-01-01', '32.06'])
    assert.deepEqual(await stored(page), before)
    await page.goto(`${url}?demo=1`)
    await weather.filter({ hasText: '北京' }).waitFor()
    await weather.filter({ hasText: '多云' }).waitFor()
    await unsigned()
    await page.setViewportSize({ width: 320, height: 568 })
    await weather.tap()
    await page.fill('#editor [name=city]', 'Llan')
    await page.getByRole('button', { name: '搜索', exact: true }).tap()
    const result = page.getByRole('button', { name: /Llanfair.*Cymru/ })
    await result.waitFor()
    assert.ok(await result.evaluate(b => b.clientHeight >= 44 && b.scrollWidth <= b.clientWidth))
    await result.tap()
    await weather.filter({ hasText: '雷暴伴冰雹' }).waitFor()
    await weather.tap()
    assert.ok((await page.innerText('.weather-summary')).includes(`${longCity} · 雷暴伴冰雹 -15 / -12°C`))
    assert.ok(await page.locator('#editor').evaluate(el => el.scrollWidth <= el.clientWidth))
    await page.keyboard.press('Escape')
    const checkWidth = async width => {
      await page.setViewportSize({ width, height: 844 })
      assert.ok(await weather.evaluate(button => {
        const em = parseFloat(getComputedStyle(button).fontSize)
        const range = button.querySelector('strong')
        return button.querySelector('svg').getBoundingClientRect().width >= em &&
          button.querySelector('b').clientWidth >= 2 * em && button.querySelector('span').clientWidth >= 2 * em &&
          range.scrollWidth <= range.clientWidth
      }), `long city name hid the forecast at ${width}px`)
      assert.ok(await page.locator('#daily').evaluate(el => {
        const buttons = [...el.children]
        const [weather, source, fortune] = buttons.map(b => b.getBoundingClientRect())
        if (weather.right > source.left + 1 || (innerWidth <= 900 && source.right > fortune.left + 1)) return false
        const grid = document.querySelector('.home-grid').getBoundingClientRect()
        const nav = document.querySelector('nav').getBoundingClientRect()
        return el.scrollWidth <= el.clientWidth && buttons.every(b => {
          const r = b.getBoundingClientRect()
          return b.scrollWidth <= b.clientWidth && (innerWidth > 900 || (r.height >= 44 && r.width >= 44)) &&
            b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        }) && (innerWidth !== 390 || grid.bottom <= nav.top)
      }), `daily strip overflow or lost target at ${width}px`)
    }
    for (const width of [320, 360, 390, 901, 1440]) await checkWidth(width)
    await checkIn(1)
    for (const width of [320, 360, 390, 901, 1440]) await checkWidth(width)
    await page.tap('nav a[href="#growth"]')
    await page.waitForSelector('.growth-metrics strong')
    const metric = '[data-metric=checkins]'
    assert.equal(await page.locator(metric).count(), 1, '成长页缺少签到天数')
    assert.match(await page.innerText('.checkin-heat .heat-title'), /累计签到 1 天/, '演示页读取了个人签到')
    await page.goto(url)
    await weather.filter({ hasText: '南京' }).waitFor()
    assert.equal(await checkIn(2), next, 'demo sign-in changed the personal streak')
    await page.clock.setFixedTime(new Date('2027-01-03T10:00:00'))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await unsigned()
    const growth = await context.newPage()
    growth.setDefaultTimeout(8000)
    await growth.goto(`${url}#growth`)
    const yearly = growth.locator(`${metric} strong`)
    assert.equal(await yearly.innerText(), '1')
    await growth.tap(metric)
    await checkIn(1)
    await yearly.filter({ hasText: /^2$/ }).waitFor()
    assert.equal(await growth.innerText('.year-reading'), '01 月 · 2 天')
    assert.match(await growth.innerText('.checkin-heat .heat-title'), /签到热力图.*累计签到 3 天/s)
    const month = growth.locator('.monthly tr').filter({ hasText: '签到' })
    assert.deepEqual(await month.locator('td').allTextContents(), ['2 天', '+1 天'])
    assert.equal(await growth.locator('.history p').filter({ hasText: '已签到' }).count(), 2)
    const day = date => growth.locator(`.checkin-heat [data-day="${date}"]`)
    assert.match(await day('2027-01-03').getAttribute('aria-label'), /已签到/)
    assert.equal(await day('2027-01-03').getAttribute('data-level'), '1')
    assert.equal(await day('2027-01-02').getAttribute('data-level'), '0')
    await day('2027-01-03').tap()
    assert.equal(await growth.getAttribute('.activity-heat [aria-pressed=true]', 'data-day'), '2027-01-03')
    assert.match(await growth.innerText('.activity-heat .heat-foot output'), /0 次活动/)
    assert.match(await growth.innerText('.checkin-heat .heat-foot output'), /已签到/)
    await growth.reload()
    assert.equal(await yearly.innerText(), '2')
    await growth.tap('.year-nav [data-nav=prev]')
    assert.equal(await yearly.innerText(), '1')
    assert.match(await day('2026-12-31').getAttribute('aria-label'), /已签到/)
    await growth.close()
    for (const bad of ['{', JSON.stringify({ date: '2027-01-03', days: -1 }), JSON.stringify({ date: '2027-01-02', days: '9' })]) {
      await page.evaluate(value => localStorage.setItem('rysta.daily.checkin', value), bad)
      await page.reload()
      await weather.filter({ hasText: '南京' }).waitFor()
      await unsigned()
      await checkIn(1)
    }
    await page.evaluate(() => {
      Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError') }
    })
    await page.clock.setFixedTime(new Date('2027-01-04T10:00:00'))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await unsigned()
    const temporary = await checkIn(2)
    assert.match(temporary, /仅本页有效/)
    assert.equal(await checkIn(2), temporary)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}
