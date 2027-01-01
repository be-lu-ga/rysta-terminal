import { pad } from './data.js'
import { esc, hydrate, icon, tool } from './ui.js'
import { resourceColors, rackWidth, rackHeight } from './engine/archive.js'
import './library-wall.css'

function wallLayout(width, height, total) {
  const below = width < 700 && (width < 450 || height > 400)
  const pitch = height < 380 ? 60 : 68
  const room = below ? (height - Math.max(336, width * .62)) / pitch : (height - 6) / 62
  const rows = Math.max(1, Math.floor(room))
  const rail = below ? 0 : Math.min(304, Math.max(164, width * .205), (width - 304) / 2)
  const offset = below ? Math.min(rows, Math.ceil(total / 2)) * pitch / 2 : 0
  const space = height - 2 * offset
  const scale = Math.min((width - 2 * rail) / rackWidth, space / rackHeight)
  const middle = width - 2 * rail
  const compactReader = below ? height < 340 : middle < 390 && height < 360
  const roomY = compactReader ? height : space
  const cardHeight = below ? Math.min(258, roomY - 24, Math.max(140, roomY - 62), Math.max(200, roomY - 112))
    : Math.min(258, height - (height < 205 ? 4 : 12))
  const cell = { x: width / 2, y: below ? roomY - cardHeight / 2 - 4 : height / 2,
    width: Math.min(444, middle - (!below && !compactReader && height < 360 ? 100 : 24)), height: cardHeight }
  return { offset, scale, rail, capacity: 2 * rows, cell, compactReader }
}

function wallIndex({ rail, offset, capacity }, records, start) {
  const page = records.slice(start, start + capacity)
  const style = rail ? `--rail:${rail}px;--rows:${Math.ceil(page.length / 2)}` : `height:${2 * offset}px`
  return `<div class="wall-sheet"><span class="wall-mark" aria-hidden="true"></span></div>
    <div class="wall-index ${rail ? 'sides' : 'below'}" style="${style}">${page.map((item, i) =>
    `<button type="button" data-resource-row="${item.id}" style="--band:${resourceColors[item.type]}" title="${esc(item.text)}">
      <small><b>${pad(start + i + 1)}</b>${item.type}<em>${item.unread ? '待读' : '已读'}</em></small>
      <strong>${esc(item.text)}</strong>
    </button>`).join('')}</div>`
}

// The label marks the source slot while the selected fin unfolds into the reader.
export function projectReader({ cell, width, height, scale, marker, reader }, poses) {
  if (!reader) return
  if (cell.anchor) marker.style.transform = `translate(${cell.anchor.x * scale}px,${-cell.anchor.y * scale}px)`
  if (!(cell.slot >= 0)) return
  const j = cell.slot * 16
  const a = poses[j] * scale / cell.width, b = -poses[j + 1] * scale / cell.width
  const c = -poses[j + 4] * scale / cell.height, d = poses[j + 5] * scale / cell.height
  const x = width / 2 + poses[j + 12] * scale - cell.x
  const y = height / 2 - poses[j + 13] * scale - cell.y
  const extent = Math.sqrt(Math.max(0, a * d - b * c))
  reader.style.opacity = Math.min(1, Math.max(0, (extent - .16) / .62))
  reader.style.transform = `matrix(${a},${b},${c},${d},${x},${y})`
}

function readingCard(item, number, total, cell) {
  const { id, text, url, type, date, unread } = item
  const size = `top:${cell.y}px;width:${cell.width}px;height:${cell.height}px;`
  const disabled = total < 2 ? 'disabled' : ''
  return `<article class="library-reader paper-card" aria-label="收藏阅读卡"
      style="${size}--position:${100 * number / total}%;--signal:${resourceColors[type]}">
    <div class="paper-head">
      <b class="paper-code">${pad(number)}</b><span>${type}<i> · </i>${unread ? '待读' : '已读'}</span>
      <time>${date}</time>
      <button data-dismiss aria-label="收起阅读卡">${icon('X')}</button>
    </div>
    <div class="library-copy">
      <h2 class="paper-title">${esc(text)}</h2>
      <a href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="打开原文：${esc(text)}">
        <span>${esc(url)}</span>${icon('ArrowUpRight')}</a>
    </div>
    <div class="paper-foot">
      <button data-act="toggle-read" data-id="${id}">${unread ? '标为已读' : '标为待读'}</button>
      ${tool('edit', '编辑收藏', 'Pencil', `data-kind="resources" data-id="${id}"`)}
      <button data-step="-1" aria-label="上一条收藏" ${disabled}>${icon('ChevronLeft')}</button>
      <small>${number} / ${total}</small>
      <button data-step="1" aria-label="下一条收藏" ${disabled}>${icon('ChevronRight')}</button>
    </div>
  </article>`
}

export function mountWall(root, pages, select, redraw, options) {
  const layer = document.createElement('div')
  layer.className = 'wall-faces'
  root.append(layer)
  const model = { layer, records: [], selected: -1, hover: -1 }
  let records = [], index = -1, start = 0, press, dragged, restore

  function paint(rebuild) {
    const { cell, capacity: count } = model
    if (!cell) return
    const offset = index < 0 && !rebuild ? start : Math.max(0, Math.floor(index / count)) * count
    const refresh = rebuild || offset !== start
    if (refresh) {
      start = offset
      model.hover = -1
      model.hoverSlot = -1
      model.records = records
      layer.innerHTML = wallIndex(model, records, start)
      model.buttons = layer.lastElementChild.children
      model.marker = layer.querySelector('.wall-mark')
    }
    if (refresh || model.selected !== index) {
      model.marker.textContent = index < 0 ? '' : pad(index + 1)
      model.picked = null
      model.reader?.remove()
      model.reader = null
      if (index >= 0) {
        const sheet = layer.firstElementChild
        sheet.insertAdjacentHTML('beforeend', readingCard(records[index], index + 1, records.length, cell))
        model.reader = sheet.lastElementChild
        hydrate(model.reader)
      }
    }
    model.selected = index
    layer.lastElementChild.hidden = index >= 0 && model.compactReader
    for (let i = 0; i < model.buttons.length; i++) {
      model.buttons[i].setAttribute('aria-pressed', i === index - start)
    }
    root.classList.toggle('empty-wall', !records.length)
    pages.hidden = records.length <= count
    pages.querySelector('output').textContent = [pad(start / count + 1), pad(Math.ceil(records.length / count))].join('/')
    redraw()
  }
  function fit() {
    const width = root.clientWidth, height = root.clientHeight
    if (!width || !height || (model.width === width && model.height === height && model.records.length === records.length)) return false
    Object.assign(model, wallLayout(width, height, records.length), { width, height })
    paint(true)
    return true
  }
  const observer = new ResizeObserver(fit)
  observer.observe(root)

  root.addEventListener('click', e => {
    const card = e.target.closest('[data-resource-row]')
    if (card && (!dragged || !e.detail)) select(card.dataset.resourceRow)
  }, options)
  root.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || e.target.id === 'world') return
    dragged = false
    if (records.length) press = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }, options)
  root.addEventListener('pointermove', e => {
    if (e.pointerId === press?.id) {
      const dx = Math.abs(e.clientX - press.x)
      if (!dragged && dx > 7 && dx > Math.abs(e.clientY - press.y)) {
        dragged = true
        root.setPointerCapture(e.pointerId)
      }
    } else if (e.pointerType === 'mouse' && !e.buttons) {
      const rect = root.getBoundingClientRect()
      model.light = { x: e.clientX - rect.left, y: e.clientY - rect.top }
      const card = e.target.closest('button, .library-reader')
      const { buttons } = model
      const hit = !card && model.hit?.(e)
      model.hoverSlot = hit?.slot ?? -1
      const row = card?.dataset.resourceRow ? start + [...buttons].indexOf(card) : hit?.row ?? -1
      if (model.hover !== row) {
        buttons[model.hover - start]?.removeAttribute('data-over')
        buttons[row - start]?.setAttribute('data-over', '')
        model.hover = row
      }
      root.classList.toggle('pickable', model.hover >= 0)
      redraw()
    }
  }, options)
  // The canvas picks on pointerup. A synthetic tap can hit the newly opened link instead.
  root.addEventListener('touchstart', e => {
    if (e.target.id === 'world' && e.cancelable) e.preventDefault()
  }, { ...options, passive: false })
  // A native fling after a swipe can consume the next tap on a filtered result.
  root.addEventListener('touchmove', e => {
    if (press && dragged && e.cancelable) e.preventDefault()
  }, { ...options, passive: false })
  function release(e) {
    if (e.pointerId !== press?.id) return
    const dx = e.clientX - press.x
    press = null
    if (dragged && e.type === 'pointerup' && Math.abs(dx) > root.clientWidth * .08 && records.length > 1) {
      turn(-Math.sign(dx))
    }
  }
  for (const event of ['pointerup', 'pointercancel']) root.addEventListener(event, release, options)
  root.addEventListener('lostpointercapture', e => { if (e.target === root) release(e) }, options)
  root.addEventListener('pointerleave', e => {
    release(e)
    model.layer.querySelector('[data-over]')?.removeAttribute('data-over')
    model.hover = -1
    model.hoverSlot = -1
    model.light = null
    root.classList.remove('pickable')
    redraw()
  }, options)

  function turn(step) {
    if (!records.length) return
    const current = index < 0 && step < 0 ? 0 : index
    select(records[(current + step + records.length) % records.length].id)
  }
  return {
    turn,
    update(items, selected) {
      const rebuild = records !== items
      records = items
      index = selected
      root.classList.toggle('reading', index >= 0)
      if (!fit()) paint(rebuild)
    },
    page(step) {
      const count = model.capacity
      const total = Math.ceil(records.length / count)
      select(records[((start / count + step + total) % total) * count].id)
    },
    attach(layers, controls) {
      fit()
      if (!restore) {
        const next = layers.at(-1).nextSibling, figure = controls.parentElement
        restore = () => {
          next.before(...layers)
          figure.append(controls)
        }
        root.prepend(...layers)
        pages.before(controls)
        model.pick = hit => {
          if (!hit || !records[hit.row]) return
          select(records[hit.row].id)
          model.picked = hit.slot
        }
      }
      return model
    },
    frame() {
      const box = root.getBoundingClientRect()
      return { x: box.left + box.width / 2, y: box.top + box.height / 2, scale: model.scale }
    },
    dispose() {
      observer.disconnect()
      restore?.()
    }
  }
}
