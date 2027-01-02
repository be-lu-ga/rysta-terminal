import { money, pad, shiftPeriod } from './data.js'
import { annualReport, calendarDays, contributionReport, dayPlate, growthShowcaseReport, ridgeHeatColor, ridgeProfile, ridgeScale } from './growth.js'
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
    <div class="growth-tabs"><a href="#growth" aria-label="本地记录" title="${demo ? '演示' : '个人'}记录 · 已完成任务、已归档专注、随记、签到与支出">
      ${icon('ChartNoAxesCombined')}<span>本地记录</span><small class="array-id"></small></a>
      <a href="#github">${icon('Github')}GitHub</a></div>
    </div>
    <div class="growth-metrics"></div>
    <div class="growth-source">
      <time class="array-clock"></time>
      <div class="year-modes" role="group" aria-label="年度视图">
        <button data-view-mode="ridge">年度山脊</button><button data-view-mode="array">时间阵列</button>
      </div>
      <div class="github-source" hidden>
        <a href="https://github.com/${login}" target="_blank" rel="noopener noreferrer">@${login}${icon('ArrowUpRight')}</a>
        <span role="status"></span>${button('refresh', '刷新贡献', 'RefreshCw')}
      </div>
    </div>
    <div class="growth-layout">
      <section class="year-field">
        <div class="year-plot">
          <div class="year-legend"><span class="year-caption"></span><span class="year-reading"></span></div>
          <div class="year-canvas" id="month-index">
            <h2 class="array-only">月份索引<small></small></h2>
            <canvas aria-hidden="true"></canvas>
            <div class="year-annotations"></div>
            <div class="year-axis" aria-hidden="true"></div>
            <div class="year-flat" aria-hidden="true" hidden></div>
            <div class="month-scale" role="group" aria-label="选择月份"></div>
          </div>
          <div class="year-array" role="group" aria-label="时间阵列，左右切月，上下切日，回车查看当天记录" hidden>
            <div class="array-days"></div>
            <svg class="array-guide" aria-hidden="true"><path/><rect width="7" height="7"/><text/></svg>
          </div>
        </div>
        <section class="array-probe array-only" aria-label="单日读数">
          <h2><time></time>单日读数</h2>
          <div class="probe-value"><strong></strong><span></span></div>
          <h3>本月高值日</h3><div class="probe-days"></div>
        </section>
        <div class="array-drawers array-only">
          <button data-drawer="index" aria-controls="month-index">${icon('ListChecks')}月份索引</button>
          <button data-drawer="report" aria-controls="month-report">${icon('ChartNoAxesCombined')}月报与洞察</button>
        </div>
        <div class="year-timeline" data-track="days">
          <div class="track-controls array-only" role="group" aria-label="时间轴">
            ${button('month-before', '上个月', 'ChevronLeft')}<strong></strong>${button('month-after', '下个月', 'ChevronRight')}
            <button data-track="days" aria-pressed="true">逐日</button>
            <button data-track="activity" aria-pressed="false">年度活动</button>
            <button data-track="checkin" aria-pressed="false">签到</button>
          </div>
          <div class="day-rail array-only" role="group" aria-label="按日查看"></div>
          ${heatMap('activity')}${heatMap('checkin')}
        </div>
        <section class="year-insights" aria-labelledby="insights-title" hidden></section>
      </section>
      <aside class="year-report" id="month-report"><div class="monthly"></div>
        <div class="year-detail">
          <div class="history-head"><h3>历史时间轴</h3>
            <div class="day-nav">${button('day-before', '前一天', 'ChevronLeft')}${button('day-after', '后一天', 'ChevronRight')}</div>
            <button data-nav="month">整月</button>
          </div>
          <div class="plate-reading" role="status"><span>已锁定</span><strong></strong></div>
          <div class="history"></div>
        </div>
      </aside>
    </div>`
  hydrate(root)
  const find = s => root.querySelector(s)
  const canvas = find('canvas'), scale = find('.month-scale')
  const array = find('.year-array'), detail = find('.year-detail'), aside = find('.year-report')
  const rail = find('.day-rail'), timeline = find('.year-timeline'), insights = find('.year-insights')
  const guide = find('.array-guide'), [wire, terminal, address] = guide.children
  const clock = find('.array-clock'), probe = find('.array-probe'), peaks = find('.probe-days')
  const arrayDemo = showcase && demo && new URLSearchParams(location.search).get('view') === 'array'
  let mode = arrayDemo ? 'array' : 'ridge'
  const days = find('.array-days')
  let arrayScene, plates, lit, aim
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
    for (const viewport of root.querySelectorAll('.day-rail, .heat-viewport')) {
      if (!viewport.clientWidth) continue
      const day = viewport.querySelector('[aria-pressed=true]') || viewport.querySelector('button.in-month, [tabindex="0"]')
      if (day) viewport.scrollLeft = day.offsetLeft + (day.offsetWidth - viewport.clientWidth) / 2
    }
  }
  const observer = new ResizeObserver(() => {
    centerDay()
    if (!flat.hidden) plot()
  })
  observer.observe(calendars[0].grid.parentElement)
  observer.observe(calendars[1].grid.parentElement)
  observer.observe(rail)
  observer.observe(flat)

  function drawer(name) {
    root.dataset.panel = name || ''
    arrayScene?.request()
    for (const el of root.querySelectorAll('[data-drawer]')) el.setAttribute('aria-expanded', el.dataset.drawer === name)
  }

  function drawRail(prefix, date) {
    find('.track-controls strong').textContent = `${prefix.slice(-2)} 月`
    find('[data-nav=month-before]').disabled = month === 0
    find('[data-nav=month-after]').disabled = month === 11
    if (rail.dataset.month !== prefix || rail.dataset.metric !== metric) {
      rail.dataset.metric = metric
      rail.dataset.month = prefix
      rail.innerHTML = plates.filter(p => p.date.startsWith(prefix)).map(p =>
        `<button data-day="${p.date}" aria-label="${p.label}" ${p.disabled ? 'disabled' : ''}
          style="--rise:${p.rise}">${p.date.slice(-2)}</button>`).join('')
    }
    for (const el of rail.children) {
      el.setAttribute('aria-pressed', el.dataset.day === date)
      el.tabIndex = el.dataset.day === (date || aim) ? 0 : -1
    }
    if (!date) return
    find('[data-nav=day-before]').disabled = date === plates[0].date
    find('[data-nav=day-after]').disabled = date === today || date === plates.at(-1).date
    if (detail.parentElement !== array) array.append(detail)
    if (arrayScene && !data.settings.reduce && guide.dataset.day !== date) detail.style.setProperty('--print', 0)
  }

  function selectMonth(index, date) {
    if (!array.hidden && index !== month) aside.scrollTop = 0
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
    if (!array.hidden) {
      const current = calendars[0].grid.querySelector('[tabindex="0"]').dataset.day
      for (const el of days.children) {
        el.tabIndex = el.dataset.day === current ? 0 : -1
        el.setAttribute('aria-pressed', el.dataset.day === date)
      }
      lit = null
      aim = date || (today.startsWith(prefix) ? today : `${prefix}-15`)
      if (array.dataset.metric === metric) drawRail(prefix, date)
    }
    if ((!date || array.hidden) && detail.parentElement !== aside) aside.append(detail)
    find('.history-head').hidden = !available
    find('.history-head h3').textContent = date || '历史时间轴'
    find('[data-nav=month]').hidden = !date
    find('[data-nav=month]').textContent = array.hidden ? '整月' : '归位'
    find('.history').innerHTML = available ? historyRows(report, date || prefix, github) : ''
    find('.history').scrollTop = 0
    hydrate(find('.history'))
    centerDay()
    plot()
  }

  function placeLabels(markers) {
    if (!array.hidden) return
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

  // Use the projected edge of the actual plate, including during extraction and return.
  function linkPlate(date, x, y, half, opened) {
    const row = scale.children[Number(date.slice(5, 7)) - 1].getBoundingClientRect()
    const value = probe.querySelector('.probe-value').getBoundingClientRect()
    const box = array.getBoundingClientRect()
    const mid = row.y + row.height / 2
    const left = x - half, right = x + half
    let path = ''
    if (row.width && mid >= box.top && mid <= box.bottom && left > row.right) {
      const bend = Math.min(Math.abs(y - mid), (left - row.right) * .45)
      const joint = row.right + (left - row.right - bend) * .5
      path = `M${row.right} ${mid} H${joint} L${joint + bend} ${y} H${left}`
    }
    const end = value.y + value.height / 2
    if (value.width && end > box.top && end < box.bottom && right < value.x) {
      const bend = Math.min(Math.abs(y - end), (value.x - right) * .45)
      const joint = value.x - (value.x - right - bend) * .5
      path += `M${value.x} ${end} H${joint} L${joint - bend} ${y} H${right}`
    }
    wire.setAttribute('d', path)
    terminal.setAttribute('x', left - 3.5)
    terminal.setAttribute('y', y - 3.5)
    address.setAttribute('x', Math.max(28, Math.min(innerWidth - 28, x)))
    address.setAttribute('y', y - 11)
    const label = opened ? '' : date.slice(5).replace('-', ' / ')
    if (address.textContent !== label) address.textContent = label
    if (guide.dataset.day !== date) guide.dataset.day = date
  }

  function plateValue(date) {
    if (date > today) return '暂无数据'
    const value = report.days.get(date)?.[metric] || 0
    return metric === 'checkins' ? (value ? '已签到' : '未签到') : format(metric, value)
  }

  function readArray(index, date) {
    const prefix = date.slice(0, 7)
    const stamp = prefix + metric
    if (peaks.dataset.stamp !== stamp) {
      peaks.dataset.stamp = stamp
      const ranked = plates.filter(p => p.date.startsWith(prefix) && p.rise)
        .sort((a, b) => b.rise - a.rise).slice(0, 5)
      peaks.innerHTML = ranked.map(p =>
        `<button data-day="${p.date}" aria-label="${p.label}"><span>${plateValue(p.date)}</span>
          <i style="--share:${100 * p.rise}%"></i><time>${p.date.slice(5).replace('-', '/')}</time></button>`).join('') ||
        `<p class="muted">${hasMonth(report.months[index]) ? '本月暂无' + metrics[metric][0] + '记录' : '暂无数据'}</p>`
    }
    probe.querySelector('h2 time').textContent = date.replaceAll('-', ' / ')
    probe.querySelector('strong').textContent = plateValue(date)
    probe.querySelector('span').textContent = metrics[metric][0]
    for (const el of peaks.querySelectorAll('button')) {
      el.setAttribute('aria-pressed', el.dataset.day === selectedDay)
      el.classList.toggle('lit', el.dataset.day === date)
    }
    if (selectedDay) detail.querySelector('.plate-reading strong').textContent = metrics[metric][0] + ' · ' + plateValue(date)
  }

  function plot() {
    if (!report) return
    const key = github ? 'count' : metric
    const color = github ? '#42b875' : metrics[key][2]
    const values = report.months.map(m => m[key])
    const reading = i => hasMonth(report.months[i]) ? format(key, values[i]) : '暂无数据'
    const peak = Math.max(...values)
    const active = !array.hidden && selectedDay ? month : preview ?? month
    root.style.setProperty('--metric', color)
    find('.year-caption').textContent = array.hidden ?
      `逐月${github ? '贡献' : metrics[key][0]} / 峰值 ${format(key, peak)}` :
      `片高 · ${metrics[key][0]} / 单日峰值 ${format(key, report.peaks[key])}`
    const date = selectedDay || lit?.dataset.day
    find('.year-reading').textContent = !array.hidden && date ? `${date} · ${plateValue(date)}` : `${pad(active + 1)} 月 · ${reading(active)}`
    for (const el of root.querySelectorAll('[data-metric]')) el.setAttribute('aria-pressed', el.dataset.metric === key)
    for (const el of scale.children) {
      const i = Number(el.dataset.month)
      el.classList.toggle('preview', i === preview && (array.hidden || !selectedDay))
      el.classList.toggle('lit', !array.hidden && active === i)
      el.setAttribute('aria-label', `${i + 1} 月 · ${reading(i)}`)
      if (!array.hidden && array.dataset.metric !== key) {
        const m = report.months[i]
        el.innerHTML = `<b>${pad(i + 1)}</b><small>${hasMonth(m) ? `${m.active} 天` : '—'}</small>
          <i style="--share:${100 * values[i] / (peak || 1)}%"></i><span>${hasMonth(m) ? key === 'cents' ? money(m.cents) : values[i] : '—'}</span>`
      }
    }
    if (!array.hidden) {
      if (array.dataset.metric !== key) {
        measurePlates(key)
        array.dataset.metric = key
        drawRail(aim.slice(0, 7), selectedDay)
        centerDay()
        find('.year-canvas h2 small').textContent = `活跃日 / ${metrics[key][0]}${metrics[key][1] ? `（${metrics[key][1]}）` : ''}`
        delete peaks.dataset.stamp
      }
      const cursor = date || (active === month ? aim : aim.slice(0, 5) + pad(active + 1) + '-15')
      readArray(Number(cursor.slice(5, 7)) - 1, cursor)
      for (const el of rail.children) el.classList.toggle('lit', el.dataset.day === cursor)
      const track = lit && (lit.parentElement !== days || lit.matches(':focus-visible'))
      const origin = selectedDay || (track || !lit ? cursor : aim)
      arrayScene?.update(plates, origin, selectedDay, cursor, metric, data.settings, !!date || preview !== null)
      return
    }
    const { ceiling, ticks } = ridgeScale(peak)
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

  function paintMode(dates) {
    const showArray = !github && mode === 'array'
    find('.year-modes').hidden = github
    find('.github-source').hidden = !github
    for (const el of root.querySelectorAll('[data-view-mode]')) el.setAttribute('aria-pressed', el.dataset.viewMode === mode)
    if (array.hidden || !showArray) drawer()
    root.classList.toggle('with-array', showArray)
    array.hidden = !showArray
    if (detail.parentElement !== aside) aside.append(detail)
    lit = null
    if (showArray) {
      if (insights.parentElement !== aside) aside.insertBefore(insights, detail)
      paintArray(dates ?? calendarDays(year))
    } else {
      if (insights.parentElement === aside) find('.year-field').append(insights)
      for (const el of scale.children) el.textContent = pad(+el.dataset.month + 1)
      disposeArray()
      days.replaceChildren()
      loadRidge()
    }
  }

  function paint() {
    const dates = report && calendarDays(year)
    clock.textContent = document.querySelector('#clock').textContent
    if (!github) find('.array-id').textContent = `${demo ? '演示' : '个人'}档案 / NO. ${year}–${dates.length}`
    paintMode(dates)
    find('.growth-layout').hidden = !report
    calendars[1].section.hidden = github
    if (github) calendars[1].grid.replaceChildren()
    insights.hidden = !report?.insights
    insights.innerHTML = insights.hidden ? '' : yearInsights(report, year, today)
    hydrate(insights)
    const total = report?.total
    find('.growth-metrics').innerHTML = github ?
      [['年度贡献', total?.count], ['活跃天数', total?.active], ['最长连续天数', report?.streak], ['单日最高', report?.peak]].map(
        ([key, n], i) => `<div${i < 2 ? ' class="primary-metric"' : ''}><span>${key}</span><strong>${n ?? '—'}</strong></div>`).join('') :
      Object.entries(metrics).map(([key, [label, unit]]) =>
        `<button data-metric="${key}"${key === 'minutes' ? ' class="primary-metric"' : ''}><span>${key === 'minutes' ? '年度' : ''}${label}${unit ? ` / ${unit}` : ''}</span>
          <strong>${key === 'cents' ? money(total.cents) : total[key]}</strong></button>`).join('') +
        `<div class="primary-metric"><span>活跃天数</span><b>${total.active}</b></div>`
    if (!report) return
    // Fade out at the end of calendar coverage without changing the twelve hit areas.
    const covered = report.months.findLastIndex(hasMonth) + 1
    canvas.style.maskImage = flat.style.maskImage = covered === 12 ? '' :
      `linear-gradient(to right, black ${100 * (covered - .25) / 12}%, transparent ${100 * covered / 12}%)`
    scale.innerHTML = report.months.map((_, i) => `<button data-month="${i}">${pad(i + 1)}</button>`).join('')
    for (const calendar of calendars) {
      if (!calendar.section.hidden) paintCalendar(calendar, dates)
    }
    selectMonth(month, selectedDay)
  }

  function measurePlates(key) {
    for (const [i, plate] of plates.entries()) {
      const entry = report.days.get(plate.date)
      const { kinds, rise } = dayPlate(entry, key, report.peaks[key])
      plate.kinds = kinds
      plate.rise = rise
      const el = days.children[i]
      el.style.setProperty('--rise', rise)
      el.classList.toggle('dim', !rise)
    }
  }

  function paintArray(dates) {
    delete rail.dataset.month
    delete array.dataset.metric
    plates = dates.map(({ date }) => {
      const entry = report.days.get(date)
      const label = date > today ? `${date} · 暂无数据` : daySummary(date, entry) + (entry?.checkins ? ' · 已签到' : '')
      return { date, label, disabled: date > today }
    })
    days.innerHTML = plates.map(({ date, label, disabled }) =>
      `<button data-day="${date}" aria-label="${label}" ${disabled ? 'disabled' : ''}
        style="grid-area:${+date.slice(-2)}/${+date.slice(5, 7)}">${date.slice(-2)}</button>`).join('')
    if (array.querySelector('canvas')) return
    const field = document.createElement('canvas')
    field.setAttribute('aria-hidden', 'true')
    array.prepend(field)
    const fallback = () => {
      if (field.parentElement === array) disposeArray()
    }
    field.addEventListener('webglcontextlost', fallback, { once: true })
    import('./engine/year-array.js').then(({ createYearArray }) => {
      if (field.parentElement !== array) return
      arrayScene = createYearArray(field, detail, linkPlate)
      plot()
    }).catch(fallback)
  }

  function disposeArray() {
    array.querySelector('canvas')?.remove()
    arrayScene?.dispose()
    arrayScene = null
    delete guide.dataset.day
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
    month ??= (arrayDemo && report?.insights.busiest) ? report.insights.busiest.index : Number(today.slice(5, 7)) - 1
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
    const button = e.target.closest('button')
    if (e.pointerType !== 'touch' && button) previewMonth(Number(button.dataset.month))
  }, options)
  scale.addEventListener('pointerleave', () => previewMonth(null), options)
  function lightPlate(target) {
    if (selectedDay) return
    const next = target?.dataset.day ? target : null
    if (lit === next) return
    lit = next
    const index = lit ? Number(lit.dataset.day.slice(5, 7)) - 1 : null
    if (index === preview) plot()
    else previewMonth(index)
  }
  array.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || selectedDay) return
    lightPlate(e.target.matches('canvas') ? days.children[arrayScene?.hit(e)] : e.target)
  }, options)
  array.addEventListener('click', e => {
    if (!e.target.matches('canvas')) return
    const target = days.children[arrayScene?.hit(e)]
    target?.click()
  }, options)
  array.addEventListener('pointerleave', () => lightPlate(null), options)
  array.addEventListener('focusin', e => {
    if (e.target.matches('[data-day]:focus-visible')) {
      lightPlate(e.target)
    }
  }, options)
  array.addEventListener('focusout', () => lightPlate(null), options)
  array.addEventListener('keydown', e => {
    const date = e.target.dataset.day
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key]
    if (!date || !step) return
    e.preventDefault()
    const unit = e.key === 'ArrowUp' || e.key === 'ArrowDown' ? 'day' : 'month'
    const next = shiftPeriod(unit, date, step)
    days.querySelector(`[data-day="${next}"]:enabled`)?.focus()
  }, options)
  rail.addEventListener('keydown', e => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = shiftPeriod('day', e.target.dataset.day, step)
    rail.querySelector(`[data-day="${next}"]:enabled`)?.focus()
  }, options)
  for (const list of [peaks, rail]) {
    list.addEventListener('pointerover', e => {
      if (e.pointerType !== 'touch') lightPlate(e.target.closest('button'))
    }, options)
    list.addEventListener('pointerleave', () => lightPlate(null), options)
    list.addEventListener('focusin', e => lightPlate(e.target), options)
    list.addEventListener('focusout', () => lightPlate(null), options)
  }
  for (const el of [scale, probe]) el.addEventListener('scroll', () => arrayScene?.request(), options)
  root.addEventListener('click', e => {
    const b = e.target.closest('button')
    if (!b) return
    const { nav, month: index, day, metric: key, open, date, insight, viewMode, track, drawer: panel } = b.dataset
    if (panel) drawer(root.dataset.panel === panel ? '' : panel)
    if (track) {
      timeline.dataset.track = track
      for (const el of timeline.querySelectorAll('button[data-track]')) el.setAttribute('aria-pressed', el === b)
      centerDay()
    }
    if (viewMode && viewMode !== mode) {
      mode = viewMode
      paintMode()
      selectMonth(month, selectedDay)
      window.scrollTo(0, 0)
    }
    if (key || insight) metric = key || b.dataset.series
    if (key) plot()
    if (insight) {
      const entry = report.insights[insight]
      const target = entry.date || entry.start
      if (target) drawer()
      selectMonth(entry.index ?? Number(target.slice(5, 7)) - 1, target)
      const heading = find(target ? '.history-head h3' : '.monthly h2')
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
      if (array.hidden) heading.scrollIntoView({ block: matchMedia('(max-width: 900px)').matches ? 'start' : 'nearest' })
      else aside.scrollTop = 0
    }
    if (nav === 'refresh') void loadGitHub()
    if (nav === 'prev' || nav === 'next') changeYear(year + (nav === 'next' ? 1 : -1))
    if (nav === 'month') returnToMonth()
    if (nav === 'day-before' || nav === 'day-after') {
      const next = shiftPeriod('day', selectedDay, nav === 'day-before' ? -1 : 1)
      selectMonth(Number(next.slice(5, 7)) - 1, next)
    }
    if (nav === 'month-before' || nav === 'month-after') selectMonth(month + (nav === 'month-before' ? -1 : 1))
    if (index !== undefined) {
      drawer()
      selectMonth(Number(index))
    }
    if (day) {
      drawer()
      selectMonth(Number(day.slice(5, 7)) - 1, day)
    }
    if (open) openDay(open, date)
  }, options)
  function returnToMonth() {
    if (!array.hidden) days.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true })
    selectMonth(month)
  }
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
      if (array.hidden) previewMonth(target.disabled ? null : Number(target.dataset.heatMonth))
      else lightPlate(target)
    }
    function restoreDay() {
      output.textContent = calendar.readout
      if (array.hidden) previewMonth(null)
      else lightPlate(null)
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
  let loading = false
  function loadRidge() {
    if (scene || loading || !flat.hidden) return
    loading = true
    import('./engine/year.js').then(({ createYearScene }) => {
      if (controller.signal.aborted || !array.hidden) return
      scene = createYearScene(canvas, placeLabels)
      plot()
    }).catch(fallback).finally(() => { loading = false })
  }

  return {
    setTime(time) {
      if (clock.textContent !== time) clock.textContent = time
    },
    dismiss() {
      if (root.dataset.panel && find('.array-drawers').offsetWidth) {
        find(`[data-drawer="${root.dataset.panel}"]`).focus({ preventScroll: true })
        drawer()
        return true
      }
      if (array.hidden || !selectedDay) return false
      returnToMonth()
      return true
    },
    update(next, date, dates, showGitHub = github) {
      data = next
      today = date
      checkIns = dates
      if (github !== showGitHub) {
        github = showGitHub
        year ??= Number(today.slice(0, 4)) - (arrayDemo && !github ? 1 : 0)
        for (const a of root.querySelectorAll('.growth-tabs a')) {
          const active = a.hash === (github ? '#github' : '#growth')
          if (active) a.setAttribute('aria-current', 'page')
          else a.removeAttribute('aria-current')
        }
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
      disposeArray()
      scene?.dispose()
      root.classList.remove('with-array')
      delete root.dataset.panel
      root.replaceChildren()
      root.hidden = true
    }
  }
}
