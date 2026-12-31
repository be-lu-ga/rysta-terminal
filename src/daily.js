import { checkInDates, day, shiftPeriod } from './data.js'
import { $, esc, heading, hydrate, icon } from './ui.js'
import { forecast, searchCities, validCity } from './weather.js'

const cityKey = 'rysta.weather.city'
const checkInKey = 'rysta.daily.checkin'
const readings = [
  ['开题', '先写下一个好问题，答案会比预想中来得早。'],
  ['散步', '换条路去食堂，绕远的那一段可能正好有风。'],
  ['动手', '纸上想不通的地方，接一根线试试看。'],
  ['提问', '把卡住你的那一步讲给别人听，线索就在半句话里。'],
  ['留白', '给日程留一点空隙，今天的灵感喜欢迟到。'],
  ['复盘', '翻一页旧笔记，会发现当时没看懂的那行已经很清楚。'],
  ['出发', '适合把收藏夹里搁了很久的计划变成第一次尝试。'],
  ['专注', '挑一道难题，给它完整的二十五分钟。'],
  ['整理', '清出桌面的一角，也给下一个念头腾个位置。'],
  ['分享', '今天学会的东西，讲给朋友听会记得更久。'],
  ['速写', '先把想法画下来，歪歪扭扭的草图也能指路。'],
  ['听风', '放下耳机走一段，听听校园里平时漏掉的声音。'],
  ['收尾', '把差最后一步的事情做完，晚上会格外轻松。']
]

function dailySign(date) {
  const n = Math.floor(Date.parse(date) / 86400000)
  const [aim, text] = readings[n % readings.length]
  const luck = ['大吉', '小吉', '中吉', '吉', '末吉'][n % 5]
  const color = ['松石绿', '日光黄', '水墨灰', '珊瑚橙', '雾霾蓝', '月白', '银杏金'][n % 7]
  return { aim, text, luck, color }
}

export function dailyBrief(demo, popup, closeEditor, onCheckIn) {
  let city = { name: '北京', latitude: 39.9, longitude: 116.4 }
  let date, request, summary, checkIns = new Set(), temporary = false
  if (!demo) {
    try {
      const saved = JSON.parse(localStorage.getItem(cityKey))
      if (validCity(saved)) city = saved
    } catch {}
    loadCheckIn()
    window.addEventListener('storage', event => {
      if (event.key !== checkInKey && event.key !== null) return
      loadCheckIn()
      if (date) showCheckIn()
      onCheckIn()
    })
  }
  function loadCheckIn() {
    temporary = false
    try {
      checkIns = checkInDates(JSON.parse(localStorage.getItem(checkInKey)))
    } catch { checkIns = new Set() }
  }
  function streak() {
    let days = 0
    for (let d = date; checkIns.has(d); d = shiftPeriod('day', d, -1)) days++
    return days
  }
  function showCheckIn() {
    const button = $('#fortune')
    if (checkIns.has(date)) {
      const { aim, luck } = dailySign(date)
      button.title = `连续签到 ${streak()} 天 · 查看今日运势`
      button.innerHTML = `${icon('CircleCheck')}已签到<b>${luck}</b><span>宜${aim}</span>`
    } else {
      button.title = '签到揭晓今日运势'
      button.innerHTML = `${icon('CalendarCheck')}<b>每日签到</b><span>揭晓今日运势</span>`
    }
    hydrate(button)
  }
  function showWeather(glyph, label, range = '') {
    const button = $('#weather')
    summary = `${city.name} · ${label} ${range}`
    button.title = `${summary} · 切换城市或刷新天气`
    button.innerHTML = `${icon(glyph)}<b>${esc(city.name)}</b><span>${label}</span><strong>${range}</strong>`
    hydrate(button)
    const detail = $('#editor .weather-summary')
    if (detail) detail.textContent = summary
  }
  async function refresh() {
    showWeather('Cloud', '更新中…')
    const pending = request = forecast(city, date)
    try {
      const { label, icon, low, high } = await pending
      if (request === pending) showWeather(icon, label, `${low} / ${high}°C`)
    } catch {
      if (request === pending) showWeather('Cloud', '天气暂不可用')
    }
  }
  function update(today) {
    if (date === today) return
    if ($('#editor[open] .daily-sign')) closeEditor()
    date = today
    showCheckIn()
    refresh()
  }
  function fortune() {
    update(day())
    if (!checkIns.has(date)) {
      checkIns.add(date)
      if (!demo) {
        try {
          localStorage.setItem(checkInKey, JSON.stringify([...checkIns]))
          temporary = false
        } catch { temporary = true }
      }
      showCheckIn()
    }
    const { aim, text, luck, color } = dailySign(date)
    popup(`${heading('Sparkles', '今日运势')}
      <div class="daily-sign">
        <small>${date.replaceAll('-', '.')}　/　连续签到 ${streak()} 天</small>
        <strong>${luck}</strong><b>宜 · ${aim}</b>
        <p>${text}</p><small>幸运色 · ${color}</small>
        ${temporary ? '<small>无法保存，本次签到仅本页有效。</small>' : ''}
      </div>`)
  }
  function weather() {
    popup(`${heading('CloudSun', '每日天气')}
      <div class="weather-current"><b class="weather-summary">${esc(summary)}</b>
        <button type="button" data-act="refresh-weather">${icon('RefreshCw')}刷新天气</button></div>
      <form data-kind="city">
        <label for="city">切换城市</label>
        <input id="city" name="city" required maxlength="100" autocomplete="off" placeholder="输入城市名" autofocus>
        <button class="primary" type="submit">搜索</button>
        <div class="city-results" role="status"></div>
      </form>
      <p class="weather-credit">预报 <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> ·
        地名 GeoNames · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> · 气温取整</p>`)
  }
  async function search(form) {
    const results = form.querySelector('.city-results')
    results.textContent = '正在搜索…'
    try {
      const cities = await searchCities(form.elements.city.value)
      results.textContent = cities.length ? '' : '没有找到这个城市，试试其他名称。'
      for (const item of cities) {
        const button = document.createElement('button')
        button.type = 'button'
        button.innerHTML = `<b>${esc(item.name)}</b><span>${esc(item.region)}</span>`
        button.onclick = () => {
          city = item
          if (!demo) {
            try { localStorage.setItem(cityKey, JSON.stringify(city)) } catch {}
          }
          closeEditor()
          refresh()
        }
        results.append(button)
      }
    } catch {
      results.textContent = '搜索失败，请检查城市名或网络后重试。'
    }
  }
  return { update, fortune, weather, search, refresh, get checkIns() { return checkIns } }
}
