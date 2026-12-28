import test from 'node:test'
import assert from 'node:assert/strict'
import { onRequest } from '../functions/api/github-calendar.js'

const calendarUrl = 'https://rysta-terminal.pages.dev/api/github-calendar?user=be-lu-ga&year=2026'

test('Pages Function only accepts the expected GET request', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw Error('unexpected request') })
  const invalid = [
    new Request(calendarUrl, { method: 'POST' }),
    new Request(calendarUrl.replace('be-lu-ga', 'octocat')),
    new Request(calendarUrl.replace('year=2026', 'year=2007')),
    new Request(calendarUrl.replace('year=2026', 'year=abc')),
    new Request('https://rysta-terminal.pages.dev/api/github-calendar?year=2026')
  ]
  for (const request of invalid) {
    const response = await onRequest({ request })
    assert.equal(response.status, 400)
    assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8')
    assert.equal(await response.text(), '{}')
  }
  assert.equal(fetch.mock.callCount(), 0)
})

test('Pages Function proxies the public GitHub calendar without a token', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('<tool-tip>ok</tool-tip>'))
  const response = await onRequest({ request: new Request(calendarUrl) })
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8')
  assert.equal(response.headers.get('cache-control'), 'private, max-age=300')
  assert.deepEqual(await response.json(), { html: '<tool-tip>ok</tool-tip>' })
  const [url, options] = fetch.mock.calls[0].arguments
  assert.equal(url, 'https://github.com/users/be-lu-ga/contributions?from=2026-01-01&to=2026-12-31')
  assert.equal(options.headers['Accept-Language'], 'en-US')
  assert.equal(options.redirect, 'error')
  assert.ok(options.signal instanceof AbortSignal)
})

test('Pages Function reports upstream failures as empty JSON', async t => {
  let reply
  t.mock.method(globalThis, 'fetch', async () => {
    if (reply instanceof Error) throw reply
    return reply
  })
  reply = new Response('missing', { status: 404 })
  for (const [status, expected] of [[404, 404], [500, 502]]) {
    reply = new Response('failed', { status })
    const response = await onRequest({ request: new Request(calendarUrl) })
    assert.equal(response.status, expected)
    assert.equal(await response.text(), '{}')
  }
  const timeout = Error('timed out')
  timeout.name = 'TimeoutError'
  reply = timeout
  const response = await onRequest({ request: new Request(calendarUrl) })
  assert.equal(response.status, 504)
  assert.equal(await response.text(), '{}')
})
