import MarkdownIt from 'markdown-it'
import alerts from 'markdown-it-github-alerts'
import { katex } from '@mdit/plugin-katex'
import { articleSyntax } from './article.js'

const md = new MarkdownIt({ breaks: true })
  .disable(['image', 'lheading'])
  .use(alerts)
  .use(katex, { trust: false, maxSize: 20 })
  .use(articleSyntax)

const alertOpen = md.renderer.rules.alert_open
md.renderer.rules.alert_open = (tokens, i) => {
  tokens[i].meta.title = md.utils.escapeHtml(tokens[i].meta.title)
  return alertOpen(tokens, i)
}

export function renderPostBody(text) {
  const env = {}
  const tokens = md.parse(text, env)
  const headings = []
  for (const [i, token] of tokens.entries()) {
    if (token.type === 'heading_open' && token.level === 0) {
      const id = `post-section-${headings.length + 1}`
      token.attrSet('id', id)
      headings.push({ id, text: tokens[i + 1].content })
    }
    if (token.tag === 'h1') token.tag = 'h2'
  }
  return { body: md.renderer.render(tokens, md.options, env), headings }
}
