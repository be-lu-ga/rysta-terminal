const repository = /^::github\{repo="([a-z\d](?:[a-z\d-]{0,37}[a-z\d])?\/[\w.-]{1,100})"\}$/i

function collapseOption(info) {
  const match = /(?:^|\s)(collapse=\{(\d+-\d+(?:,\s*\d+-\d+)*)\})(?=\s|$)/.exec(info)
  if (!match) return ''
  for (const range of match[2].split(',')) {
    const [start, end] = range.split('-').map(Number)
    if (start < 1 || end < start || !Number.isSafeInteger(end)) return ''
  }
  return match[1]
}

export function articleSyntax(md) {
  const fence = md.renderer.rules.fence
  md.renderer.rules.fence = (tokens, i, ...args) => {
    const info = tokens[i].info.trim()
    const language = /^[\w.+#-]+/.exec(info)?.[0] || 'text'
    const html = fence(tokens, i, ...args)
    const collapse = collapseOption(info)
    return `<div data-article-code="${language}" data-collapse="${collapse}">${html}</div>\n`
  }

  md.block.ruler.before('paragraph', 'github_card', (state, line, end, silent) => {
    if (state.sCount[line] - state.blkIndent >= 4) return false
    const text = state.src.slice(state.bMarks[line] + state.tShift[line], state.eMarks[line]).trimEnd()
    const repo = repository.exec(text)?.[1]
    if (!repo || /\/\.{1,2}$/.test(repo)) return false
    if (silent) return true
    const token = state.push('github_card', '', 0)
    token.content = repo
    token.map = [line, line + 1]
    state.line = line + 1
    return true
  }, { alt: ['paragraph'] })
  md.renderer.rules.github_card = (tokens, i) => {
    const repo = tokens[i].content
    return `<a class="github-card" data-repo="${repo}" href="https://github.com/${repo}" target="_blank" rel="noopener noreferrer"><strong>${repo}</strong><small>在 GitHub 查看</small></a>\n`
  }

  md.inline.ruler.before('text', 'spoiler', (state, silent) => {
    if (!state.src.startsWith(':spoiler[', state.pos)) return false
    const end = state.src.indexOf(']', state.pos + 9)
    if (end <= state.pos + 9 || end >= state.posMax) return false
    const text = state.src.slice(state.pos + 9, end)
    if (text.includes('\n')) return false
    if (!silent) state.push('spoiler', '', 0).content = text
    state.pos = end + 1
    return true
  })
  md.renderer.rules.spoiler = (tokens, i) =>
    `<span class="spoiler" tabindex="0">${md.utils.escapeHtml(tokens[i].content)}</span>`
}

const repos = new Map()
async function metadata(repo) {
  const response = await fetch(`https://api.github.com/repos/${repo}`, {
    referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000)
  })
  if (!response.ok) throw new Error('GitHub unavailable')
  const { stargazers_count: stars, forks_count: forks, license } = await response.json()
  if (![stars, forks].every(n => Number.isSafeInteger(n) && n >= 0)) throw new Error('Invalid counters')
  const id = license?.spdx_id
  return `Star ${stars.toLocaleString()} · Fork ${forks.toLocaleString()} · ${id && id !== 'NOASSERTION' ? id : license?.name || '未声明许可'}`
}

export function enhanceArticle(root) {
  for (const card of root.querySelectorAll('.github-card[data-repo]')) {
    const repo = card.dataset.repo
    if (!repos.has(repo)) repos.set(repo, metadata(repo).catch(() => {
      repos.delete(repo)
      return '统计暂不可用 · 在 GitHub 查看'
    }))
    repos.get(repo).then(text => { card.querySelector('small').textContent = text })
  }
  const blocks = root.querySelectorAll('[data-article-code]')
  if (blocks.length) import('./article-code.js').then(({ renderCode }) =>
    Promise.all([...blocks].filter(block => block.isConnected).map(renderCode))
  ).catch(() => { /* 离线时保留原始代码块。 */ })
}
