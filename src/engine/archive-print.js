import { resourceColors } from './archive.js'

const sans = '"Microsoft YaHei", "PingFang SC", sans-serif'
const mono = 'Consolas, monospace'

export function printCard(canvas, item, number) {
  canvas.width = 768
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  const { text, type, unread, url } = item
  const serial = `F.${String(number).padStart(3, '0')}`
  const prefix = /^(基础|EDA|SoC)\s+(\d+)\s*｜\s*(?=\S)/i.exec(text)
  const title = text.slice(prefix?.[0].length || 0)
  const code = prefix ? `${prefix[1] === '基础' ? 'CORE' : prefix[1].toUpperCase()} ${prefix[2]}` : item.date
  ctx.fillStyle = '#fafaf5'
  ctx.fillRect(0, 0, 768, 512)
  ctx.fillStyle = resourceColors[type]
  ctx.fillRect(48, 39, 14, 46)
  ctx.fillStyle = '#222a31'
  ctx.textBaseline = 'middle'
  ctx.font = `bold 43px ${mono}`
  ctx.fillText(code, 82, 64, 350)
  ctx.textAlign = 'right'
  ctx.font = `bold 38px ${sans}`
  ctx.fillText(`${type} / ${unread ? '待读' : '已读'}`, 720, 64)
  ctx.fillRect(48, 110, 672, 4)

  ctx.textAlign = 'left'
  ctx.fillStyle = '#101519'
  const lines = []
  for (const size of [76, 64, 52]) {
    ctx.font = `bold ${size}px ${sans}`
    lines.length = 0
    let line = ''
    for (const char of title) {
      if (ctx.measureText(line + char).width > 672) {
        lines.push(line)
        if (lines.length === 3) break
        line = ''
      }
      line += char
    }
    if (lines.length === 3) lines[2] = Array.from(lines[2]).slice(0, -1).join('') + '…'
    else lines.push(line)
    if (lines.length <= 2 || size === 52) {
      lines.forEach((value, i) => ctx.fillText(value.trim(), 48, 225 + (i - (lines.length - 1) / 2) * size * 1.16, 672))
      break
    }
  }
  ctx.fillStyle = '#59636a'
  ctx.fillRect(48, 345, 672, 2)
  ctx.font = `bold 38px ${mono}`
  ctx.fillText(new URL(url).host, 72, 391, 457)
  ctx.textAlign = 'right'
  ctx.fillText(serial, 692, 391)
  const fold = ctx.createLinearGradient(0, 370, 0, 486)
  fold.addColorStop(0, '#18243100')
  fold.addColorStop(.65, '#18243111')
  fold.addColorStop(1, '#1824315c')
  ctx.fillStyle = fold
  ctx.fillRect(0, 370, 768, 142)
}
