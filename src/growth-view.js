import { money, pad, shiftPeriod } from './data.js'
import { annualReport, calendarDays, contributionReport, growthShowcaseReport, ridgeHeatColor, ridgeProfile, ridgeScale } from './growth.js'
import { githubCalendar } from './github.js'
import { esc, icon, hydrate, labels } from './ui.js'

const login = 'be-lu-ga'
const metrics = {
  count: ['活动', '次', '#50af89'], done: ['完成任务', '项', '#a3c84a'],
  minutes: ['专注', '分钟', '#ff893e'], notes: ['随记', '篇', '#e680a8'],
  checkins: ['签到', '天', '#d6a62f'], cents: ['支出', '', '#4db7ce']
}
const format = (key, n) => key === 'cents' ? money(n) : `${n} ${metrics[key][1]}`
const difference = (key, delta) => delta ? `${delta > 0 ? '+' : '-'}${format(key, Math.abs(delta))}` : '持平'
const hasMonth = month => month.daily.some(Boolean)
const button = (name, title, glyph) =>
  `<button data-nav="${name}" data-tip="${title}">${icon(glyph)}</button>`

function daySummary(date, entry, github) {
  const count = entry?.count ?? 0
  if (github) return `${date} · ${count} 次贡献`
  const parts = [date, `${count} 次活动`]
  if (entry?.done) parts.push(`完成 ${entry.done} 项`)
  if (entry && entry.tasks > entry.done) parts.push(`待办 ${entry.tasks - entry.done} 项`)
  if (entry?.minutes) parts.push(`专注 ${entry.minutes} 分钟`)
  if (entry?.cents) parts.push(`支出 ${money(entry.cents)}`)
  if (entry?.notes) parts.push(`随记 ${entry.notes} 篇`)
  return parts.join(' · ')
}

function yearInsights(report, year, today) {
  const { busiest, focus, spending, longest } = report.insights
  const current = year === Number(today.slice(0, 4))
  const through = current ? `截至 ${today}` : `${year} 年全年`
  const heading = `<h2 id="insights-title">年度成长洞察<small>${through}</small></h2>`
  if (!busiest) return `${heading}<p class="muted">本年暂无活动记录</p>`
  const md = date => date.slice(5).replace('-', '/')
  const item = (name, title, key, value, detail, unit) => {
    const entry = report.insights[name]
    const label = `<span>${title}${entry ? icon('ArrowUpRight') : ''}</span>`
    if (!entry) return `<div>${label}<small>${detail}</small></div>`
    const tie = entry.ties > 1 ? `<small>${entry.ties} ${unit}并列</small>` : ''
    return `<button data-insight="${name}" data-series="${key}" style="--series:${metrics[key][2]};--chars:${value.length}">
      ${label}<span><strong>${value}</strong>${tie}</span><small>${detail}</small></button>`
  }
  const noTrend = current && Number(today.slice(5, 7)) < 3 ? '年内不足两个完整月' : '最近两个完整月无支出记录'
  return `${heading}<div class="insight-list">
    ${item('busiest', '最活跃月份', 'count', `${pad(busiest.index + 1)} 月`,
      `${busiest.count} 次活动 · 活跃 ${report.months[busiest.index].active} 天`, '个月')}
    ${item('focus', '单日专注高峰', 'minutes', focus && format('minutes', focus.minutes), focus ? md(focus.date) : '暂无专注记录', '天')}
    ${item('spending', '消费趋势', 'cents', spending && difference('cents', spending.delta),
      spending ? `${spending.index + 1} 月较 ${spending.index} 月` : noTrend)}
    ${item('longest', '最长连续活跃', 'count', `${longest.days} 天`,
      longest.days === 1 ? md(longest.start) : `${md(longest.start)} 至 ${md(longest.end)}`, '段')}
  </div>`
}

function monthTrend(daily, key) {
  const values = daily.map(day => day?.[key])
  const peak = Math.max(...values.filter(n => n !== undefined))
  const name = key === 'count' ? '贡献' : metrics[key][0]
  const bars = values.map((n, i) => {
    if (n === undefined) return ''
    const height = n ? Math.max(2, 20 * n / peak) : 1
    return `<rect x="${3 * i}" y="${20 - height}" width="2" height="${height}"${n ? '' : ' class="zero"'}/>`
  }).join('')
  return `<svg class="month-trend" role="img" aria-label="每日${name}，单日最高 ${format(key, peak)}"
    viewBox="0 0 ${3 * daily.length} 20" preserveAspectRatio="none" style="--series:${metrics[key][2]}">${bars}</svg>`
}

function monthReport(report, month, github) {
  const now = report.months[month]
  const before = report.months[month - 1] || report.previous
  const heading = `${pad(month + 1)} 月报告`
  if (!hasMonth(now)) return `<h2>${heading}<small>暂无数据</small></h2>`
  const header = `<h2>${heading}<small>${now.active} 个活跃日</small></h2>`
  const change = key => before ? difference(key, now[key] - before[key]) : '暂无对比'
  if (github) return `${header}<p class="monthly-count">${now.count} 次贡献
    ${before?.daily.every(Boolean) ? `<small>较上月 ${change('count')}</small>` : ''}</p>${monthTrend(now.daily, 'count')}`
  const rows = ['done', 'minutes', 'notes', 'checkins', 'cents'].map(key =>
    `<tr><th scope="row">${metrics[key][0]}${monthTrend(now.daily, key)}</th>
      <td>${format(key, now[key])}</td><td>${change(key)}</td></tr>`).join('')
  const rate = now.tasks ? 100 * now.done / now.tasks : null
  return `${header}<table><thead><tr><th>项目 / 日趋势</th><th>当月</th><th>较上月</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <p class="monthly-rate">任务完成率 ${rate === null ? '<span>无任务</span>' :
      `<b>${Math.round(rate)}%</b><span>${now.done} / ${now.tasks}</span>
      <i role="progressbar" aria-label="任务完成" aria-valuenow="${now.done}" aria-valuemax="${now.tasks}"
        style="--rate:${rate}%"></i>`}</p>
    <h3>专注投入</h3>${now.leaders.slice(0, 3).map((item, i) =>
      `<div class="study-rank"><small>${pad(i + 1)}</small><span title="${esc(item.name)}">${esc(item.name)}</span>
        <b>${item.minutes} min</b><i style="--share:${100 * item.minutes / now.minutes}%"></i></div>`).join('') ||
      '<p class="muted">当月还没有专注记录</p>'}`
}

const historyIcons = { tasks: 'ListChecks', sessions: 'Timer', expenses: 'Wallet', notes: 'NotebookPen' }

function historyRows(report, prefix, github) {
  const days = [...report.days].filter(([date, day]) => date.startsWith(prefix) && (day.count || day.checkins || day.records?.length))
  return days.sort(([a], [b]) => b.localeCompare(a)).map(([date, day]) => {
    const time = `<time datetime="${date}">${date.slice(5).replace('-', '/')}</time>`
    if (github) return `<div class="contribution-row">${time}<i style="--share:${100 * day.count / report.peak}%"></i>
      <b>${day.count} 次</b></div>`
    const checkIn = day.checkins ? `<p>${icon('CalendarCheck')}已签到</p>` : ''
    return `<div class="day-events">${time}<div>${checkIn}${day.records.map(({ kind, row, name }) => {
      const info = { tasks: row.done ? '已完成' : '待办', sessions: `${row.minutes} 分钟`,
        expenses: money(row.cents), notes: `${name.length} 字` }
      return `<button data-open="${kind}" data-date="${date}" aria-label="${date} ${labels[kind] || '专注'} ${esc(name)} ${info[kind]}">
        ${icon(historyIcons[kind])}<span>${esc(name.split('\n')[0])}</span><b>${info[kind]}</b>${icon('ArrowUpRight')}</button>`
    }).join('')}</div></div>`
  }).join('') || '<p class="muted">暂无记录</p>'
}

const heatMap = kind => `<section class="${kind}-heat" aria-labelledby="${kind}-title">
  <div class="heat-title"><h2 id="${kind}-title"></h2><small></small></div>
  <div class="heat-calendar">
    <div class="heat-week" aria-hidden="true"><span>一</span><span>三</span><span>五</span><span>日</span></div>
    <div class="heat-viewport"><div class="heat-grid" role="group" aria-labelledby="${kind}-title"></div></div>
  </div>
  <div class="heat-foot"><output></output><span></span></div>
</section>`

export function mountGrowth(root, demo, openDay, showcase = false) {
  root.hidden = false
  root.innerHTML = `<div class="growth-head">
    <h1 id="growth-title">成长档案</h1>
    <div class="year-nav">${button('prev', '上一年', 'ChevronLeft')}<strong></strong>${button('next', '下一年', 'ChevronRight')}</div>
    <div class="growth-tabs"><a href="#growth">${icon('ChartNoAxesCombined')}本地记录</a>
      <a href="#github">${icon('Github')}GitHub</a></div>
    </div>
    <div class="growth-source"><span></span><span role="status"></span>${button('refresh', '刷新贡献', 'RefreshCw')}</div>
    <div class="growth-layout">
      <section class="year-field">
        <div class="growth-metrics"></div>
        <div class="year-plot">
          <div class="year-legend"><span class="year-caption"></span><span class="year-reading"></span></div>
          <div class="year-canvas">
            <canvas aria-hidden="true"></canvas>
            <div class="year-annotations"></div>
            <div class="year-axis" aria-hidden="true"></div>
            <div class="year-flat" aria-hidden="true" hidden></div>
            <div class="month-scale" role="group" aria-label="选择月份"></div>
          </div>
        </div>
        ${heatMap('activity')}${heatMap('checkin')}
        <section class="year-insights" aria-labelledby="insights-title" hidden></section>
      </section>
      <aside class="year-report"><div class="monthly"></div>
        <div class="history-head"><h3>历史时间轴</h3><button data-nav="month">整月</button></div>
        <div class="history"></div>
      </aside>
    </div>`
  hydrate(root)
  const find = s => root.querySelector(s)
  const canvas = find('canvas'), scale = find('.month-scale')
  const calendars = ['activity', 'checkin'].map(kind => {
    const section = find(`.${kind}-heat`)
    return { section, grid: section.querySelector('.heat-grid'), output: section.querySelector('output'), signed: kind === 'checkin' }
  })
  const annotations = find('.year-annotations'), axis = find('.year-axis'), flat = find('.year-flat')
  const status = find('[role=status]'), refresh = find('[data-nav=refresh]')
  const controller = new AbortController()
  const options = { signal: controller.signal }
  let data, today, checkIns, github, year, month, report, scene, request, selectedDay, source
  let metric = 'count'
  let preview = null
  const localReport = () => showcase && demo ? growthShowcaseReport(year, today, checkIns) :
    annualReport(data, year, today, demo, checkIns)

  function centerDay() {
    for (const { grid } of calendars) {
      const day = grid.querySelector('button[aria-pressed=true]') || grid.querySelector('button.in-month')
      const viewport = grid.parentElement
      if (day && viewport.clientWidth) viewport.scrollLeft = day.offsetLeft + (day.offsetWidth - viewport.clientWidth) / 2
    }
  }
  const observer = new ResizeObserver(() => {
    centerDay()
    if (!flat.hidden) plot()
  })
  observer.observe(calendars[0].grid.parentElement)
  observer.observe(flat)

  function selectMonth(index, date) {
    month = index
    preview = null
    const prefix = `${String(year).padStart(4, '0')}-${pad(index + 1)}`
    if (date && !calendars[0].grid.querySelector(`[data-day="${date}"]:enabled`)) date = null
    selectedDay = date
    for (const el of scale.children) el.setAttribute('aria-pressed', +el.dataset.month === index)
    const available = hasMonth(report.months[index])
    for (const calendar of calendars) {
      const { grid, section, signed, output } = calendar
      if (section.hidden) continue
      for (const el of grid.children) {
        el.classList.remove('preview')
        el.classList.toggle('in-month', +el.dataset.heatMonth === index)
        if (!el.dataset.day) continue
        el.setAttribute('aria-pressed', el.dataset.day === date)
        el.tabIndex = el.dataset.day === (date || `${prefix}-01`) ? 0 : -1
      }
      const day = grid.querySelector('[tabindex="0"]')
      if (day.disabled) {
        day.tabIndex = -1
        const last = grid.querySelectorAll('button:enabled')
        if (last.length) last[last.length - 1].tabIndex = 0
      }
      const summary = signed ? `签到 ${report.months[index].checkins} 天` : `${report.months[index].count} 次${github ? '贡献' : '活动'}`
      calendar.readout = date ? day.getAttribute('aria-label') : `${pad(index + 1)} 月 · ${available ? summary : '暂无数据'}`
      output.textContent = calendar.readout
    }
    find('.monthly').innerHTML = monthReport(report, index, github)
    find('.history-head').hidden = !available
    find('.history-head h3').textContent = date || '历史时间轴'
    find('[data-nav=month]').hidden = !date
    find('.history').innerHTML = available ? historyRows(report, date || prefix, github) : ''
    find('.history').scrollTop = 0
    hydrate(find('.history'))
    centerDay()
    plot()
  }

  function placeLabels(markers) {
    const { width } = annotations.getBoundingClientRect()
    const height = scale.offsetTop
    const active = markers[preview ?? month]
    if (!active) return
    annotations.style.setProperty('--x', `${active.x}px`)
    annotations.style.setProperty('--y', `${active.y}px`)
    const boxes = []
    const pins = [...annotations.children].map(el => markers[el.dataset.month])
    for (const label of annotations.children) {
      const { x, y } = markers[label.dataset.month]
      const { width: w, height: h } = label.getBoundingClientRect()
      const clamp = left => Math.max(0, Math.min(left, width - w))
      const above = Math.max(0, y - h - 17)
      const choices = []
      // Prefer a short vertical leader. Slide the text sideways before moving it further away.
      for (let offset = 0; offset < height; offset += h + 4) {
        for (const top of [Math.max(0, above - offset), y + 17 + offset]) {
          if (top + h > height) continue
          for (const left of [clamp(x - w / 2), clamp(x - 5), clamp(x - w + 5)]) {
            const right = left + w, bottom = top + h
            if (boxes.some(b => left < b.right + 2 && right > b.left - 2 && top < b.bottom + 2 && bottom > b.top - 2)) continue
            choices.push({ left, right, top, bottom })
          }
        }
        if (offset >= above && y + 17 + offset + h > height) break
      }
      const clear = choices.filter(r => markers.every(p => p.x < r.left - 5 || p.x > r.right + 5 ||
        p.y < r.top - 6 || p.y > r.bottom + 6))
      const free = clear.find(r => pins.every(p => p.x === x || p.x < r.left - 2 || p.x > r.right + 2 ||
        p.y < r.top || boxes.some(b => b.x === p.x && r.bottom < b.top)))
      const left = clamp(x - w / 2)
      const box = free ?? clear[0] ?? choices[0] ?? { left, right: left + w, top: above, bottom: above + h }
      boxes.push({ label, x, y, ...box })
    }
    for (const { label, left, top, bottom, x, y } of boxes) {
      label.style.left = `${left}px`
      label.style.top = `${top}px`
      label.classList.toggle('below', top > y)
      label.style.setProperty('--pin', `${x - left}px`)
      label.style.setProperty('--stem', `${Math.max(top - y, y - bottom) - 8}px`)
    }
  }

  function plot() {
    if (!report) return
    const key = github ? 'count' : metric
    const color = github ? '#42b875' : metrics[key][2]
    const values = report.months.map(m => m[key])
    const reading = i => hasMonth(report.months[i]) ? format(key, values[i]) : '暂无数据'
    const peak = Math.max(...values)
    const { ceiling, ticks } = ridgeScale(peak)
    const active = preview ?? month
    root.style.setProperty('--metric', color)
    find('.year-caption').textContent = `逐月${github ? '贡献' : metrics[key][0]} / 峰值 ${format(key, peak)}`
    find('.year-reading').textContent = `${pad(active + 1)} 月 · ${reading(active)}`
    for (const el of root.querySelectorAll('[data-metric]')) el.setAttribute('aria-pressed', el.dataset.metric === key)
    for (const el of scale.children) {
      const i = Number(el.dataset.month)
      el.classList.toggle('preview', i === preview)
      el.setAttribute('aria-label', `${i + 1} 月 · ${reading(i)}`)
    }
    const number = key === 'cents' ? money : String
    const highest = values.indexOf(peak)
    const available = values.map((value, i) => hasMonth(report.months[i]) ? value : Infinity)
    const lowest = available.indexOf(Math.min(...available))
    const important = new Set(highest === lowest ? [active] : [active, highest, lowest])
    annotations.style.setProperty('--levels', ticks.length - 1)
    annotations.innerHTML = [...important].map(i => {
      const type = i === active ? 'selected' : i === highest ? 'peak' : 'low'
      if (i === preview) return `<span data-month="${i}" role="tooltip">${pad(i + 1)} 月 · <b>${reading(i)}</b></span>`
      const title = i === active ? '选中' : i === highest ? '峰值' : '最低'
      return `<span data-month="${i}" class="${type}">${title} <b>${hasMonth(report.months[i]) ? number(values[i]) : '暂无数据'}</b></span>`
    }).join('')
    axis.innerHTML = ticks.map((value, i) => `<span data-level="${i}">${number(value)}</span>`).join('')
    scene?.update(values, active, data.settings.dark, data.settings.reduce, color, ceiling, preview)
    if (!flat.hidden) {
      const profile = ridgeProfile(values, ceiling)
      const points = profile.map((v, i) => `${12 * i / (profile.length - 1)},${100 - 100 * v}`).join(' ')
      const stops = values.map((value, i) =>
        `<stop offset="${100 * (i + .5) / 12}%" stop-color="${ridgeHeatColor(value / (peak || 1))}"/>`).join('')
      flat.innerHTML = `<svg viewBox="0 0 12 100" preserveAspectRatio="none">
        <defs><linearGradient id="year-heat" x1="0" x2="1">${stops}</linearGradient></defs>
        <polyline points="${points}" stroke="url(#year-heat)" vector-effect="non-scaling-stroke"/></svg>
        ${values.map((value, i) => `<i class="${i === active ? 'active' : ''}"
          style="left:${100 * (i + .5) / 12}%;bottom:${100 * value / ceiling}%"></i>`).join('')}`
      const markers = values.map((value, i) => ({
        x: flat.clientWidth * (i + .5) / 12,
        y: flat.offsetTop + flat.clientHeight * (1 - value / ceiling)
      }))
      canvas.dataset.monthPoints = JSON.stringify(markers)
      placeLabels(markers)
    }
  }

  function paint() {
    find('.growth-layout').hidden = !report
    calendars[1].section.hidden = github
    if (github) calendars[1].grid.replaceChildren()
    const insights = find('.year-insights')
    insights.hidden = !report?.insights
    insights.innerHTML = insights.hidden ? '' : yearInsights(report, year, today)
    hydrate(insights)
    if (!report) return
    const { total, streak, peak } = report
    // Fade out at the end of calendar coverage without changing the twelve hit areas.
    const covered = report.months.findLastIndex(hasMonth) + 1
    canvas.style.maskImage = flat.style.maskImage = covered === 12 ? '' :
      `linear-gradient(to right, black ${100 * (covered - .25) / 12}%, transparent ${100 * covered / 12}%)`
    find('.growth-metrics').innerHTML = github ?
      [['年度贡献', total.count], ['活跃天数', total.active], ['最长连续天数', streak], ['单日最高', peak]].map(
        ([key, n]) => `<div><span>${key}</span><strong>${n}</strong></div>`).join('') :
      Object.entries(metrics).map(([key, [label, unit]]) =>
        `<button data-metric="${key}"><span>${label}${unit ? ` / ${unit}` : ''}</span>
          <strong>${key === 'cents' ? money(total.cents) : total[key]}</strong></button>`).join('')
    scale.innerHTML = report.months.map((_, i) => `<button data-month="${i}">${pad(i + 1)}</button>`).join('')
    const dates = calendarDays(year)
    for (const calendar of calendars) {
      if (!calendar.section.hidden) paintCalendar(calendar, dates)
    }
    selectMonth(month, selectedDay)
  }

  function paintCalendar({ section, grid, signed }, dates) {
    const { total, streak, peak } = report
    section.querySelector('h2').textContent = github ? '贡献热力图' : signed ? '签到热力图' : '年度活动'
    section.querySelector('small').textContent = signed ? `本年 ${total.checkins} 天 · 累计签到 ${report.allCheckins} 天` :
      `活跃 ${total.active} 天 · 最长连续 ${streak} 天`
    section.querySelector('.heat-foot span').innerHTML = signed ?
      '未签<i></i><i></i>1<i></i>2<i></i>3–6<i></i>7+ 天' : '少<i></i><i></i><i></i><i></i><i></i>多'
    let run = 0
    if (signed && checkIns.has(dates[0].date)) {
      for (let d = shiftPeriod('day', dates[0].date, -1); checkIns.has(d); d = shiftPeriod('day', d, -1)) run++
    }
    grid.style.setProperty('--weeks', dates.at(-1).column)
    grid.innerHTML = dates.map(({ date, column, row }) => {
      const entry = report.days.get(date)
      const count = entry?.count
      const disabled = date > today || (github && count === undefined)
      let level, text
      if (signed) {
        run = entry?.checkins ? run + 1 : 0
        level = run >= 7 ? 4 : Math.min(3, run)
        text = `${date} · ${run ? `已签到 · 连续 ${run} 天` : '未签到'}`
      } else {
        level = !count ? 0 : count === peak ? 4 : 1 + Math.round(3 * Math.log(count) / Math.log(peak))
        text = daySummary(date, entry, github)
      }
      if (disabled) text = `${date} · 暂无数据`
      const index = Number(date.slice(5, 7)) - 1
      const label = date.endsWith('-01') ?
        `<small data-heat-month="${index}" style="grid-column:${column}" aria-hidden="true">${index + 1}月</small>` : ''
      return `${label}<button data-day="${date}" data-heat-month="${index}" data-level="${level}"
        style="grid-area:${row + 1}/${column}" aria-label="${text}" ${disabled ? 'disabled' : ''}></button>`
    }).join('')
  }

  async function loadGitHub() {
    request?.abort()
    request = new AbortController()
    const { signal } = request
    refresh.disabled = true
    status.textContent = source ? `${source} · 正在更新…` : '正在更新…'
    if (year === 2026 && !report) {
      try {
        const snapshot = await (await fetch('/github-2026.json', { signal })).json()
        if (signal.aborted) return
        if (snapshot.user !== login || !snapshot.asOf?.startsWith('2026-')) throw Error()
        const values = calendarDays(year).filter(d => d.date <= snapshot.asOf && d.date <= today)
          .map(({ date }) => [date, snapshot.days[date] || 0])
        report = contributionReport(values, year)
        source = `快照 ${snapshot.asOf}`
        status.textContent = `${source} · 正在更新…`
        paint()
      } catch {
        if (signal.aborted) return
      }
    }
    try {
      const counts = await githubCalendar(login, year, signal)
      if (signal.aborted) return
      report = contributionReport(new Map([...counts].filter(([date]) => date <= today)), year)
      source = status.textContent = 'GitHub 公开日历'
      paint()
    } catch (error) {
      if (signal.aborted) return
      status.textContent = report ? `更新失败 · ${source}` : error.message
    } finally {
      if (!signal.aborted) refresh.disabled = false
    }
  }

  function updateYearNav() {
    find('.year-nav strong').textContent = year
    find('[data-nav=prev]').disabled = year <= (github ? 2008 : 1)
    find('[data-nav=next]').disabled = year >= Number(today.slice(0, 4))
  }

  function changeYear(next) {
    if (next !== year) selectedDay = null
    year = next
    request?.abort()
    report = github ? null : localReport()
    source = status.textContent = ''
    updateYearNav()
    paint()
    if (github) void loadGitHub()
  }

  function previewMonth(index) {
    if (index === preview) return
    preview = index
    for (const el of root.querySelectorAll('.heat-grid .preview')) el.classList.remove('preview')
    if (index !== null) {
      for (const el of root.querySelectorAll(`[data-heat-month="${index}"]`)) el.classList.add('preview')
    }
    plot()
  }
  function monthAt(e) {
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    return Math.max(0, Math.min(11, Math.floor(12 * x / rect.width)))
  }
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch') previewMonth(monthAt(e))
  }, options)
  canvas.addEventListener('pointerleave', () => previewMonth(null), options)
  canvas.addEventListener('click', e => selectMonth(monthAt(e)), options)
  scale.addEventListener('focusin', e => previewMonth(Number(e.target.dataset.month)), options)
  scale.addEventListener('focusout', () => previewMonth(null), options)
  scale.addEventListener('pointerover', e => {
    if (e.pointerType !== 'touch' && e.target.matches('button')) previewMonth(Number(e.target.dataset.month))
  }, options)
  scale.addEventListener('pointerleave', () => previewMonth(null), options)
  root.addEventListener('click', e => {
    const b = e.target.closest('button')
    if (!b) return
    const { nav, month: index, day, metric: key, open, date, insight } = b.dataset
    if (key || insight) metric = key || b.dataset.series
    if (key) plot()
    if (insight) {
      const entry = report.insights[insight]
      const target = entry.date || entry.start
      selectMonth(entry.index ?? Number(target.slice(5, 7)) - 1, target)
      const heading = find(target ? '.history-head h3' : '.monthly h2')
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
      heading.scrollIntoView({ block: matchMedia('(max-width: 900px)').matches ? 'start' : 'nearest' })
    }
    if (nav === 'refresh') void loadGitHub()
    if (nav === 'prev' || nav === 'next') changeYear(year + (nav === 'next' ? 1 : -1))
    if (nav === 'month') selectMonth(month)
    if (index !== undefined) selectMonth(Number(index))
    if (day) selectMonth(Number(day.slice(5, 7)) - 1, day)
    if (open) openDay(open, date)
  }, options)
  function moveDay(e) {
    const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key]
    if (!step || !e.target.dataset.day) return
    e.preventDefault()
    const date = shiftPeriod('day', e.target.dataset.day, step)
    const next = e.currentTarget.querySelector(`[data-day="${date}"]:enabled`)
    if (next) {
      next.focus()
      next.click()
    }
  }
  for (const calendar of calendars) {
    const { grid, output } = calendar
    function previewDay({ target, pointerType }) {
      if (pointerType === 'touch' || !target.dataset.day) return
      const summary = target.getAttribute('aria-label')
      if (output.textContent !== summary) output.textContent = summary
      previewMonth(target.disabled ? null : Number(target.dataset.heatMonth))
    }
    function restoreDay() {
      output.textContent = calendar.readout
      previewMonth(null)
    }
    grid.addEventListener('keydown', moveDay, options)
    grid.addEventListener('pointermove', previewDay, options)
    grid.addEventListener('pointerleave', restoreDay, options)
    grid.addEventListener('focusin', previewDay, options)
    grid.addEventListener('focusout', restoreDay, options)
  }
  function fallback() {
    if (controller.signal.aborted) return
    flat.hidden = false
    plot()
  }
  canvas.addEventListener('webglcontextlost', fallback, options)
  canvas.addEventListener('webglcontextrestored', () => {
    flat.hidden = true
    plot()
  }, options)
  import('./engine/year.js').then(({ createYearScene }) => {
    if (controller.signal.aborted) return
    scene = createYearScene(canvas, placeLabels)
    plot()
  }).catch(fallback)

  return {
    update(next, date, dates, showGitHub = github) {
      data = next
      today = date
      checkIns = dates
      if (github !== showGitHub) {
        github = showGitHub
        year ??= Number(today.slice(0, 4))
        month ??= Number(today.slice(5, 7)) - 1
        for (const a of root.querySelectorAll('.growth-tabs a')) {
          const active = a.hash === (github ? '#github' : '#growth')
          if (active) a.setAttribute('aria-current', 'page')
          else a.removeAttribute('aria-current')
        }
        find('.growth-source span').innerHTML = github ?
          `<a href="https://github.com/${login}" target="_blank" rel="noopener noreferrer">@${login}${icon('ArrowUpRight')}</a>` :
          `${demo ? '演示' : '个人'}记录 · 已完成任务、已归档专注、随记、签到与支出`
        hydrate(find('.growth-source'))
        refresh.hidden = !github
        return changeYear(github && year < 2008 ? Number(today.slice(0, 4)) : year)
      }
      updateYearNav()
      if (github) return plot()
      report = localReport()
      paint()
    },
    dispose() {
      controller.abort()
      observer.disconnect()
      request?.abort()
      scene?.dispose()
      root.replaceChildren()
      root.hidden = true
    }
  }
}
