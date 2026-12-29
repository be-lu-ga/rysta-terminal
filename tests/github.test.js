import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { githubCalendar, validLogin } from '../src/github.js'

test('public GitHub snapshot matches the published total and last active date', async () => {
  const snapshot = JSON.parse(await readFile(new URL('../public/github-2026.json', import.meta.url)))
  assert.equal(snapshot.user, 'be-lu-ga')
  const entries = Object.entries(snapshot.days)
  assert.equal(entries.length, 25)
  assert.equal(entries.reduce((sum, [, count]) => sum + count, 0), 160)
  assert.equal(entries.at(-1)[0], snapshot.asOf)
  for (const [date, count] of entries) {
    assert.equal(new Date(date).toISOString().slice(0, 10), date)
    assert.ok(date.startsWith('2026-') && date <= snapshot.asOf)
    assert.ok(Number.isInteger(count) && count > 0)
  }
})

test('GitHub calendar only accepts a login and a valid numeric year', async t => {
  const request = t.mock.method(globalThis, 'fetch', () => { throw Error('unexpected request') })
  for (const name of ['be-lu-ga', 'octocat', 'A1', 'x'.repeat(39)]) assert.ok(validLogin(name))
  for (const name of ['', '@be-lu-ga', 'a--b', '-a', 'a-', 'a/b', 'a?b', 'a ', 'x'.repeat(40), null]) {
    assert.equal(validLogin(name), false)
    await assert.rejects(githubCalendar(name, 2025), /账号/)
  }
  for (const year of [0, 2007, 2025.5, '2025', Infinity, 10000]) {
    await assert.rejects(githubCalendar('be-lu-ga', year), /年份/)
  }
  assert.equal(request.mock.callCount(), 0)
})

test('GitHub calendar uses a same-origin request and distinguishes unavailable data from zero', async t => {
  let response
  const request = t.mock.method(globalThis, 'fetch', async () => response)
  response = Response.json({}, { status: 404 })
  await assert.rejects(githubCalendar('be-lu-ga', 2025), /未找到/)
  const [path, options] = request.mock.calls[0].arguments
  assert.equal(path, '/api/github-calendar?user=be-lu-ga&year=2025')
  assert.equal(options.credentials, 'omit')
  assert.equal(options.redirect, 'error')
  response = Response.json({}, { status: 504 })
  await assert.rejects(githubCalendar('be-lu-ga', 2025), /超时/)
  response = new Response('<!doctype html><title>Rysta 的数字终端</title>')
  await assert.rejects(githubCalendar('be-lu-ga', 2025), /服务/)
  response = Response.json({ html: '' })
  await assert.rejects(githubCalendar('be-lu-ga', 2025), /数据/)
})
