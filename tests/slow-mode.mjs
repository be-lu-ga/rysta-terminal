// 模拟较慢的 CI / 软件渲染机器：SLOW=1 或 SLOW=4 为 4 倍 CPU 降速，SLOW=6 为 6 倍；SLOW=0 关闭。
// 降速期间默认超时与显式超时都按倍率放大，避免把“机器慢”误报成功能失败。

function parseRate(value) {
  const normalized = value.trim().toLowerCase()
  if (normalized === '' || normalized === '0' || normalized === 'false' || normalized === 'off') return 0
  if (normalized === '1' || normalized === 'true' || normalized === 'on') return 4
  const parsed = Number(normalized)
  if (!Number.isFinite(parsed)) return 4
  return Math.min(10, Math.max(2, parsed))
}

export const slowRate = parseRate(process.env.SLOW ?? '')
export const slowEnabled = slowRate > 1
export const slowLabel = slowEnabled ? `slow x${slowRate}` : 'normal speed'

export function scaledTimeout(ms) {
  if (!slowEnabled || !Number.isFinite(ms) || ms <= 0) return ms
  return Math.round(ms * slowRate)
}

function wrapPage(page) {
  if (!page || page.__slowMode) return page
  page.__slowMode = true
  for (const name of ['setDefaultTimeout', 'setDefaultNavigationTimeout']) {
    if (typeof page[name] !== 'function') continue
    const original = page[name].bind(page)
    page[name] = ms => original(scaledTimeout(ms))
  }
  return page
}

async function throttlePage(page) {
  wrapPage(page)
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setCPUThrottlingRate', { rate: slowRate })
  return page
}

function wrapContext(context) {
  if (!context || context.__slowMode) return context
  context.__slowMode = true
  for (const name of ['setDefaultTimeout', 'setDefaultNavigationTimeout']) {
    if (typeof context[name] !== 'function') continue
    const original = context[name].bind(context)
    context[name] = ms => original(scaledTimeout(ms))
  }
  const newPage = context.newPage.bind(context)
  context.newPage = async (...args) => throttlePage(await newPage(...args))
  return context
}

export function applySlowMode(browser) {
  if (!slowEnabled || browser.__slowMode) return browser
  browser.__slowMode = true
  const newPage = browser.newPage.bind(browser)
  browser.newPage = async (...args) => throttlePage(await newPage(...args))
  const newContext = browser.newContext.bind(browser)
  browser.newContext = async (...args) => wrapContext(await newContext(...args))
  return browser
}
