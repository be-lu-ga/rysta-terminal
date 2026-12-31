import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, resourceLink, resourceTags, resourceTypes, validate } from '../src/data.js'
import { demoData } from '../src/demo.js'

const date = '2026-12-30'
const resource = { id: 'r1', date, text: '电路基础', type: '视频', url: 'https://example.org/',
  tags: ['电路', '入门'], unread: true }

test('收藏链接规范化主机、端口和中文路径，保留参数和章节', () => {
  assert.equal(resourceLink(' HTTPS://Example.org:443/章节?q=1&v=2#例题 '),
    'https://example.org/%E7%AB%A0%E8%8A%82?q=1&v=2#%E4%BE%8B%E9%A2%98')
  assert.equal(resourceLink('http://Example.org'), 'http://example.org/')
  for (const bad of ['', 23, null, '//example.org', '/tmp', 'file:///tmp', 'https:///example.org',
    'javascript:alert(1)', 'data:text/html,hello', 'https://user:pass@example.org',
    'http://user@example.org', 'http://exa\nmple.org', 'https://example.org\\foo',
    `https://example.org/${'a'.repeat(2048)}`, `https://example.org/${'中'.repeat(250)}`]) {
    assert.equal(resourceLink(bad), '')
  }
})

test('标签支持中英文分隔、去重和空输入，超过上限明确报错', () => {
  assert.deepEqual(resourceTags(' 电路, 数学、信号，电路  C++ '), ['电路', '数学', '信号', 'C++'])
  assert.deepEqual(resourceTags(' ,， '), [])
  assert.throws(() => resourceTags('1 2 3 4 5 6 7 8 9'), /8/)
  assert.throws(() => resourceTags('A'.repeat(21)), /20/)
})

test('兼容无收藏的老存档，演示覆盖各类资源与两种阅读状态', () => {
  const legacy = fresh(date)
  delete legacy.resources
  const before = structuredClone(legacy)
  assert.deepEqual(validate(legacy), before)
  assert.deepEqual(fresh(date).resources, [])
  const { resources } = validate(demoData(date, true))
  assert.deepEqual(new Set(resources.map(r => r.type)), new Set(resourceTypes))
  assert.deepEqual(new Set(resources.map(r => r.unread)), new Set([true, false]))
  const data = { ...legacy, resources: [resource] }
  assert.deepEqual(validate(JSON.parse(JSON.stringify(data))), data)
})

test('拒绝损坏的收藏、跨类型重复 ID 和重复网址', () => {
  const data = fresh(date)
  const fails = resources => assert.throws(() => validate({ ...data, resources }), /无效/)
  for (const invalid of [null, {}, [null], [resource, { ...resource, id: 'r2' }]]) fails(invalid)
  for (const fields of [{ id: data.notes[0].id }, { date: '2026-02-29' }, { text: ' ' }, { text: 'a'.repeat(121) },
    { type: '其它' }, { unread: 1 }, { sample: true }, { url: '' }, { url: 'javascript:alert(1)' }, { url: 'https://Example.org' },
    { tags: '' }, { tags: [''] }, { tags: ['a b'] }, { tags: [1] }, { tags: ['a', 'a'] },
    { tags: ['a'.repeat(21)] }, { tags: '123456789'.split('') }]) fails([{ ...resource, ...fields }])
})
