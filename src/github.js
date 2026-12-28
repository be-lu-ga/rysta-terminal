export const validLogin = user => typeof user === 'string' && /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){0,38}$/i.test(user)
export const validYear = year => Number.isInteger(year) && year >= 2008 && year <= new Date().getFullYear()

function parseCalendar(html, year) {
  const invalid = () => { throw Error('GitHub 贡献数据不完整。') }
  if (typeof html !== 'string' || !html) invalid()
  // GitHub reports counts in tooltips, not the colour bands in data-level.
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const counts = new Map()
  for (const tip of doc.querySelectorAll('tool-tip[for]')) {
    const cell = doc.getElementById(tip.getAttribute('for'))
    const date = cell?.dataset.date
    if (!date?.startsWith(`${year}-`)) continue
    const match = /^(No|\d{1,3}(?:,\d{3})+|\d+) contributions?\b/i.exec(tip.textContent.trim())
    if (!match || counts.has(date)) invalid()
    counts.set(date, /^no$/i.test(match[1]) ? 0 : Number(match[1].replaceAll(',', '')))
  }
  const today = new Date().toISOString().slice(0, 10)
  for (let d = Date.UTC(year, 0, 1); d < Date.UTC(year + 1, 0, 1); d += 86400000) {
    const date = new Date(d).toISOString().slice(0, 10)
    if (date <= today && !counts.has(date)) invalid()
  }
  return counts
}

export async function githubCalendar(user, year, signal) {
  if (!validLogin(user)) throw Error('GitHub 账号无效。')
  if (!validYear(year)) throw Error('GitHub 年份无效。')
  let response
  try {
    const timeout = AbortSignal.timeout(10000)
    response = await fetch(`/api/github-calendar?user=${user}&year=${year}`, {
      credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw Error(error.name === 'TimeoutError' ? '获取 GitHub 贡献超时。' : '无法连接 GitHub 日历服务。')
  }
  if (response.status === 404) throw Error('未找到 GitHub 账号或日历服务。')
  if (response.status === 504) throw Error('获取 GitHub 贡献超时。')
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
    throw Error('GitHub 日历服务暂不可用。')
  }
  const result = await response.json().catch(() => null)
  return parseCalendar(result?.html, year)
}
