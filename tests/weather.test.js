import test from 'node:test'
import assert from 'node:assert/strict'
import { forecast, searchCities, validCity } from '../src/weather.js'

const city = { name: '北京', latitude: 39.9, longitude: 116.4 }
const date = '2026-12-31'

test('天气查询拒绝无效城市、坐标和日期，不发出请求', async t => {
  const request = t.mock.method(globalThis, 'fetch', () => { throw Error('unexpected request') })
  assert.ok(validCity(city))
  for (const row of [null, { name: ' ' }, { region: 3 }, { latitude: null }, { longitude: -181 },
    { latitude: 91 }, { longitude: '0' }, { latitude: NaN }]) {
    const bad = row && { ...city, ...row }
    assert.equal(validCity(bad), false)
    await assert.rejects(forecast(bad, date))
  }
  for (const value of ['', null, '2026-13-01', '2026-02-29']) await assert.rejects(forecast(city, value))
  for (const name of [null, '   ', 'x'.repeat(101)]) await assert.rejects(searchCities(name))
  assert.equal(request.mock.callCount(), 0)
})

test('城市搜索保留同名地点的行政区，区分无匹配和接口错误', async t => {
  let results = Array.from({ length: 6 }, (_, i) => ({ ...city, admin1: `区域${i}`, country: '中国' }))
  results[1].admin1 = '中国'
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json({ results, generationtime_ms: 1 }))
  const rows = await searchCities(' 北京 ')
  assert.equal(rows.length, 5)
  assert.deepEqual(rows[0], { ...city, region: '区域0 · 中国' })
  assert.equal(rows[1].region, '中国')
  const url = new URL(request.mock.calls[0].arguments[0])
  assert.equal(url.searchParams.get('name'), '北京')
  assert.equal(url.searchParams.get('language'), 'zh')
  results = undefined
  assert.deepEqual(await searchCities('不存在'), [])
  results = [{ ...city, longitude: 300 }]
  await assert.rejects(searchCities('北京'))
})

test('预报使用指定日期和城市时区，校验晴天零度、雷雨及异常数据', async t => {
  const daily = { time: [date], weather_code: [0], temperature_2m_min: [-2.7], temperature_2m_max: [0] }
  let response = Response.json({ daily })
  const request = t.mock.method(globalThis, 'fetch', async () => response)
  assert.deepEqual(await forecast(city, date), { label: '晴', icon: 'Sun', low: -3, high: 0 })
  const [path, options] = request.mock.calls[0].arguments
  const params = new URL(path).searchParams
  for (const key of ['start_date', 'end_date']) assert.equal(params.get(key), date)
  assert.equal(params.get('timezone'), 'auto')
  assert.ok(options.signal instanceof AbortSignal)
  response = Response.json({ daily: { ...daily, weather_code: [97] } })
  assert.equal((await forecast(city, date)).icon, 'CloudLightning')
  for (const bad of [{ time: ['2027-01-01'] }, { weather_code: [4] }, { weather_code: [null] },
    { temperature_2m_max: [null] }, { temperature_2m_min: [15] }, { temperature_2m_min: [] }]) {
    response = Response.json({ daily: { ...daily, ...bad } })
    await assert.rejects(forecast(city, date))
  }
  response = Response.json({ daily }, { status: 503 })
  await assert.rejects(forecast(city, date))
})
