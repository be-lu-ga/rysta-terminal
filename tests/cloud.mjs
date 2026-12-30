import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { stored } from './storage-helper.mjs'

export async function cloudChecks(browser) {
  const api = 'https://sync.example.test'
  const key = 'sb_publishable_fixture'
  const user = { id: '6503cb88-8e87-45b4-a0e5-861e42a2f365', email: 'reader@example.test' }
  const other = { id: '446ed21e-3476-4d5b-b81f-d4fa327dc10c', email: 'second@example.test' }
  const server = await createServer({
    envFile: false,
    server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false, watch: null },
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(api),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(key)
    }
  })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  const errors = [], requests = []
  let row, account
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(20000)
  const click = action => page.click(`[data-act="${action}"]`)
  const closed = () => page.waitForSelector('#editor', { state: 'hidden' })
  const open = async () => {
    await click('settings')
    await click('cloud')
  }
  const sync = async action => {
    await click(action)
    await click('confirm')
    await closed()
  }
  const login = async (identity = user) => {
    await open()
    await page.fill('#editor [name=email]', identity.email)
    await page.fill('#editor [name=password]', 'test-password')
    await page.click('#editor [type=submit]')
    await page.waitForSelector('[data-act=cloud-upload]')
  }
  const logout = async () => {
    await click('cloud-logout')
    await closed()
  }
  try {
    await server.listen()
    const url = server.resolvedUrls.local[0]
    await context.route(`${api}/**`, route => {
      const request = route.request()
      const { pathname, searchParams } = new URL(request.url())
      const method = request.method()
      const headers = request.headers()
      requests.push(`${method} ${pathname}`)
      if (headers.apikey !== key) return route.abort()
      if (pathname === '/auth/v1/signup') return route.fulfill({ json: user })
      if (pathname === '/auth/v1/token' && searchParams.get('grant_type') === 'password') {
        account = request.postDataJSON().email === user.email ? user : other
        return route.fulfill({ json: { user: account, access_token: 'fixture', refresh_token: 'refresh', expires_in: 3600 } })
      }
      if (headers.authorization !== 'Bearer fixture') return route.abort()
      if (pathname === '/auth/v1/logout' && searchParams.get('scope') === 'local') return route.fulfill({ status: 204 })
      if (pathname !== '/rest/v1/snapshots') return route.abort()
      if (method !== 'POST' && searchParams.get('user_id') !== `eq.${account.id}`) return route.abort()
      if (method === 'GET') return route.fulfill({ json: row ? [row] : [] })
      if (method === 'POST' && row) return route.fulfill({ status: 409, json: {} })
      if (method === 'PATCH' && searchParams.get('revision') !== `eq.${row?.revision}`) return route.fulfill({ json: [] })
      row = { ...request.postDataJSON(), updated_at: new Date().toISOString() }
      return route.fulfill({ json: [row] })
    })

    await page.goto(url)
    await page.waitForSelector('body[data-view=home]')
    assert.deepEqual(requests, [])
    await open()
    await click('cloud-mode')
    await page.fill('#editor [name=email]', user.email)
    await page.fill('#editor [name=password]', 'test-password')
    await page.click('#editor [type=submit]')
    await page.waitForSelector('#editor [data-mode=login]')
    assert.deepEqual(requests, ['POST /auth/v1/signup'])
    await click('close')
    await login()
    assert.ok(await page.isDisabled('[data-act=cloud-download]'))
    await click('cloud-upload')
    await page.waitForSelector('[data-act=confirm]')
    await click('close')
    await closed()
    assert.equal(row, undefined)

    await open()
    await click('cloud-upload')
    const peer = await context.newPage()
    try {
      await peer.goto(url)
      await peer.waitForSelector('body[data-view=home]')
      await peer.click('[data-act=theme]')
      await page.waitForSelector('#editor [data-act=confirm]:disabled')
      assert.equal(row, undefined)
    } finally {
      await peer.close()
    }
    await click('close')
    const original = await stored(page)
    await open()
    await click('cloud-upload')
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function () {
        IDBObjectStore.prototype.put = put
        throw new DOMException('full', 'QuotaExceededError')
      }
    })
    await click('confirm')
    await page.locator('.cloud-status').filter({ hasText: '云端已上传，本机副本未切换' }).waitFor()
    assert.deepEqual(row.data, original)
    assert.equal(row.revision, 1)
    assert.equal(await page.textContent('#storage'), '本地数据库')
    await click('close')

    await open()
    await sync('cloud-download')
    assert.equal(row.user_id, user.id)
    assert.equal(row.revision, 1)
    assert.deepEqual(row.data, original)
    await page.context().setOffline(true)
    await page.click('.notes [data-act=add]')
    await page.fill('#editor textarea', '断网时的随记')
    await page.click('#editor [type=submit]')
    await closed()
    await page.context().setOffline(false)
    await page.reload()
    await page.waitForSelector('body[data-view=home]')
    assert.match(await page.innerText('#notes'), /断网时的随记/)
    assert.deepEqual(await stored(page), original)
    assert.deepEqual(row.data, original)
    await open()
    await sync('cloud-upload')
    assert.equal(row.revision, 2)
    assert.equal(row.data.notes[0].text, '断网时的随记')

    await open()
    await click('cloud-upload')
    row.data.notes[0].text = '另一台设备的随记'
    row.revision++
    await click('confirm')
    await page.getByRole('status').filter({ hasText: '云端存档已更新' }).waitFor()
    assert.equal(row.data.notes[0].text, '另一台设备的随记')
    await click('close')
    await open()
    await page.waitForSelector('[data-act=cloud-download]:enabled')
    assert.match(await page.textContent('#notes'), /断网时的随记/)
    await click('cloud-download')
    row.revision++
    await click('confirm')
    await page.locator('.cloud-status').filter({ hasText: '云端存档已更新' }).waitFor()
    assert.match(await page.innerText('#notes'), /断网时的随记/)
    await click('cloud')
    await sync('cloud-download')
    assert.match(await page.innerText('#notes'), /另一台设备的随记/)
    const count = requests.length
    await page.goto(`${url}?demo=1`)
    await page.waitForSelector('.demo-exit')
    await click('settings')
    await page.waitForSelector('#editor[open]')
    assert.equal(await page.locator('[data-act=cloud]').count(), 0)
    assert.equal(requests.length, count)
    await page.goto(url)
    await page.waitForSelector('body[data-view=home]')
    assert.match(await page.innerText('#notes'), /另一台设备的随记/)
    await open()
    await logout()
    assert.doesNotMatch(await page.innerText('#notes'), /另一台设备的随记/)
    assert.deepEqual(await stored(page), original)
    assert.equal(requests.at(-1), 'POST /auth/v1/logout')

    row = { ...row, user_id: other.id, data: structuredClone(original) }
    row.data.notes[0].text = '第二个账号的云端记录'
    await login(other)
    await sync('cloud-download')
    assert.match(await page.innerText('#notes'), /第二个账号的云端记录/)
    assert.deepEqual(await stored(page), original)
    row.data = { format: 'invalid' }
    await open()
    await page.locator('.cloud-status').filter({ hasText: '无效' }).waitFor()
    assert.equal(await page.locator('[data-act=cloud-download]').count(), 0)
    assert.match(await page.innerText('#notes'), /第二个账号的云端记录/)
    await logout()

    row = null
    await page.fill('#query', '留在访客工作台的指令')
    await login()
    assert.match(await page.innerText('#notes'), /另一台设备的随记/)
    assert.equal(await page.inputValue('#query'), '')
    await logout()
    const fallback = await browser.newPage()
    try {
      await fallback.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }))
      await fallback.goto(url)
      await fallback.waitForSelector('body[data-view=home]')
      assert.equal(await fallback.innerText('#storage'), '兼容存储')
      await fallback.click('[data-act=settings]')
      await fallback.click('[data-act=cloud]')
      assert.equal(await fallback.locator('form[data-kind=auth]').count(), 0)
      assert.match(await fallback.innerText('#editor'), /本机数据库/)
    } finally {
      await fallback.close()
    }
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
    await server.close()
  }
}
