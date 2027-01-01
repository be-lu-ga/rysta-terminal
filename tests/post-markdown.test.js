import test from 'node:test'
import assert from 'node:assert/strict'
import { renderPostBody } from '../src/post-markdown.js'

test('随记兼容五种 GitHub 提示、仓库、悬停文字和两种公式', () => {
  const kinds = ['NOTE', 'TIP', 'WARNING', 'IMPORTANT', 'CAUTION']
  const { body } = renderPostBody([
    ...kinds.map(kind => `> [!${kind}]\n> 正文`),
    '::github{repo="octocat/Hello-World"}', '答案:spoiler[42]', '$x^2$', '$$\ny=1\n$$'
  ].join('\n\n'))
  for (const kind of kinds) assert.ok(body.includes(`markdown-alert-${kind.toLowerCase()}`))
  assert.match(body, /data-repo="octocat\/Hello-World"/)
  assert.match(body, /class="spoiler"[^>]*>42</)
  assert.equal(body.match(/class="katex"/g).length, 2)
  assert.ok(body.includes('katex-display'))
})

test('围栏内的指令、标题和公式都是源码，行号折叠范围保留', () => {
  const { body, headings } = renderPostBody('## 正文\n```js collapse={1-2}\n# 假标题\n:spoiler[原文]\n$x$\n::github{repo="a/b"}\n```')
  assert.deepEqual(headings.map(h => h.text), ['正文'])
  assert.match(body, /data-collapse="collapse=\{1-2\}"/)
  assert.doesNotMatch(body, /class="(?:github-card|spoiler|katex)"/)
})

test('多段折叠保留有效范围，拒绝从零开始、倒序或残缺的参数', () => {
  const fence = option => renderPostBody(`~~~js ${option}\na\nb\nc\nd\ne\n~~~`).body
  assert.match(fence('collapse={1-2,4-5}'), /data-collapse="collapse=\{1-2,4-5\}"/)
  for (const invalid of ['{0-1}', '{3-1}', '{1-2}x', '{1-}', '{a-b}']) {
    assert.match(fence(`collapse=${invalid}`), /data-collapse=""/)
  }
})

test('随记中的 HTML、非法仓库名和不完整指令保留为文本', () => {
  for (const repo of ['owner/..', 'owner/repo/other', 'a b/c', 'owner/', 'owner/a?x=1']) {
    assert.doesNotMatch(renderPostBody(`::github{repo="${repo}"}`).body, /data-repo/)
  }
  const { body } = renderPostBody('> [!NOTE] <b>标题</b>\n> 正文\n\n:spoiler[<img>]\n\n:spoiler[未结束')
  assert.doesNotMatch(body, /<b>|<img>/)
  assert.ok(body.includes(':spoiler[未结束'))
})
