const conditions = [
  [[0], '晴', 'Sun'], [[1], '晴间多云', 'CloudSun'], [[2], '多云', 'CloudSun'],
  [[3], '阴', 'Cloud'], [[45, 48], '雾', 'CloudFog'],
  [[51, 53, 55], '毛毛雨', 'CloudRain'], [[56, 57, 66, 67], '冻雨', 'CloudRain'],
  [[61], '小雨', 'CloudRain'], [[63], '中雨', 'CloudRain'], [[65], '大雨', 'CloudRain'],
  [[71], '小雪', 'CloudSnow'], [[73], '中雪', 'CloudSnow'], [[75], '大雪', 'CloudSnow'],
  [[77], '雪粒', 'CloudSnow'], [[80, 81, 82], '阵雨', 'CloudRain'], [[85, 86], '阵雪', 'CloudSnow'],
  [[95, 97], '雷雨', 'CloudLightning'], [[96, 99], '雷暴伴冰雹', 'CloudLightning']
]

export const validCity = city => typeof city?.name === 'string' && !!city.name.trim() && city.name.length <= 100 &&
  (city.region === undefined || (typeof city.region === 'string' && city.region.length <= 300)) &&
  Number.isFinite(city.latitude) && Math.abs(city.latitude) <= 90 &&
  Number.isFinite(city.longitude) && Math.abs(city.longitude) <= 180

async function request(url, params) {
  const response = await fetch(`${url}?${new URLSearchParams(params)}`, {
    credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000)
  })
  if (!response.ok) throw Error('天气服务暂不可用。')
  return response.json()
}

export async function searchCities(query) {
  const name = typeof query === 'string' && query.trim()
  if (!name || name.length > 100) throw Error('请输入城市名称。')
  const data = await request('https://geocoding-api.open-meteo.com/v1/search', { name, count: 5, language: 'zh' })
  if (data?.results === undefined && Number.isFinite(data?.generationtime_ms)) return []
  if (!Array.isArray(data?.results)) throw Error('城市数据不完整。')
  return data.results.slice(0, 5).map(row => {
    if (!validCity(row)) throw Error('城市数据不完整。')
    const { name, latitude, longitude, admin1, admin2, country } = row
    const parts = [admin2, admin1, country].filter(s => typeof s === 'string' && s && s !== name)
    return { name, latitude, longitude, region: [...new Set(parts)].join(' · ') }
  })
}

export async function forecast(city, date) {
  if (!validCity(city)) throw Error('城市无效。')
  if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) throw Error('日期无效。')
  const { latitude, longitude } = city
  const { daily } = await request('https://api.open-meteo.com/v1/forecast', {
    latitude, longitude, timezone: 'auto', start_date: date, end_date: date,
    daily: 'weather_code,temperature_2m_min,temperature_2m_max'
  })
  const low = daily?.temperature_2m_min?.[0], high = daily?.temperature_2m_max?.[0]
  const condition = conditions.find(([codes]) => codes.includes(daily?.weather_code?.[0]))
  if (daily?.time?.[0] !== date || !condition || !Number.isFinite(low) || !Number.isFinite(high) || low > high) {
    throw Error('天气数据不完整。')
  }
  return { label: condition[1], icon: condition[2], low: Math.round(low), high: Math.round(high) }
}
