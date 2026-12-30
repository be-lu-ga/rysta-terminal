import test from 'node:test'
import assert from 'node:assert/strict'
import { createSupabaseClient } from '../src/supabase.js'
import { fresh } from '../src/data.js'

const url = 'https://sync.example.test'
const key = 'sb_publishable_fixture'
const user = { id: '6503cb88-8e87-45b4-a0e5-861e42a2f365', email: 'reader@example.test' }
const session = { user, access_token: 'fixture', refresh_token: 'refresh', expires_in: 3600 }
const data = fresh()
const row = { user_id: user.id, data, revision: 1, updated_at: '2026-12-30T00:00:00Z' }

function setup() {
  const calls = [], responses = [], saved = new Map()
  const options = {
    url, key,
    sessionStorage: {
      getItem: name => saved.get(name),
      setItem: (name, value) => saved.set(name, value),
      removeItem: name => saved.delete(name)
    },
    fetchImpl: async (path, request) => {
      calls.push({ path: path.slice(url.length), ...request })
      const response = responses.shift()
      if (response instanceof Error) throw response
      return response instanceof Response ? response : Response.json(response)
    }
  }
  const client = createSupabaseClient(options)
  const login = async (result = session) => {
    responses.push(result)
    await client.signIn(user.email, 'fixture-password')
  }
  return { client, options, calls, responses, login }
}

test('未配置或未登录时不请求存档；注册待确认不创建会话', async () => {
  const { client, options, calls, responses } = setup()
  for (const invalid of [{ url: '' }, { url: 'http://sync.example.test' }, { key: '' }, { key: 'sb_secret_fixture' }]) {
    const disabled = createSupabaseClient({ ...options, ...invalid })
    assert.equal(disabled.configured, false)
    await assert.rejects(disabled.signIn(user.email, 'fixture-password'), { name: 'SupabaseConfigurationError' })
  }
  await assert.rejects(client.readSnapshot(), { name: 'SupabaseAuthError' })
  assert.equal(calls.length, 0)
  responses.push(user)
  assert.equal((await client.signUp(user.email, 'fixture-password')).session, null)
  assert.equal(await client.getSession(), null)
})

test('断网保留本标签页的会话，刷新后以新令牌读取；项目间隔离', async () => {
  const { client, options, login, calls, responses } = setup()
  await login({ ...session, expires_at: 1 })
  assert.equal(await createSupabaseClient({ ...options, url: 'https://other.example.test' }).getSession({ refresh: false }), null)
  responses.push(TypeError('offline'))
  await assert.rejects(client.readSnapshot(), /offline/)
  const reopened = createSupabaseClient(options)
  assert.equal((await reopened.getSession({ refresh: false })).user.id, user.id)
  responses.push({ ...session, access_token: 'renewed' }, [row])
  assert.deepEqual((await reopened.readSnapshot()).data, data)
  assert.equal(calls.at(-2).path, '/auth/v1/token?grant_type=refresh_token')
  assert.equal(calls.at(-1).headers.Authorization, 'Bearer renewed')
  assert.equal(calls.at(-1).headers.apikey, key)
  assert.ok(calls.at(-1).path.includes(`user_id=eq.${user.id}`))
  responses.push(TypeError('offline'))
  await assert.rejects(reopened.signOut(), /offline/)
  assert.equal(calls.at(-1).path, '/auth/v1/logout?scope=local')
  assert.equal(await createSupabaseClient(options).getSession(), null)
})

test('首传只插入，更新按原版本写入；两类竞争均报告冲突', async () => {
  const { client, calls, responses, login } = setup()
  await login()
  responses.push([], [row], Response.json({}, { status: 409 }), [], [{ ...row, revision: 2 }])
  assert.equal(await client.readSnapshot(), null)
  assert.equal((await client.saveSnapshot(data, 0)).revision, 1)
  assert.equal(calls.at(-1).method, 'POST')
  assert.deepEqual(JSON.parse(calls.at(-1).body), { data, user_id: user.id, revision: 1 })
  await assert.rejects(client.saveSnapshot(data, 0), { name: 'StorageConflictError' })
  await assert.rejects(client.saveSnapshot(data, 1), { name: 'StorageConflictError' })
  assert.equal((await client.saveSnapshot(data, 1)).revision, 2)
  assert.equal(calls.at(-1).method, 'PATCH')
  assert.ok(calls.at(-1).path.includes(`user_id=eq.${user.id}&revision=eq.1`))
})

test('拒绝无效存档、错误账号和异常版本，不把异常响应视为空账号', async () => {
  const { client, calls, responses, login } = setup()
  await login()
  for (const revision of [-1, null, 1.5, Number.MAX_SAFE_INTEGER, 'x']) {
    await assert.rejects(client.saveSnapshot(data, revision))
  }
  await assert.rejects(client.saveSnapshot({}))
  assert.equal(calls.length, 1)
  for (const value of [null, {}, [{ ...row, user_id: 'other' }], [{ ...row, data: {} }], [{ ...row, revision: 0 }]]) {
    responses.push(value)
    await assert.rejects(client.readSnapshot())
  }
})
