import { resourceTypes, pad } from './data.js'
import { esc, icon, hydrate, tool } from './ui.js'
import { mountWall } from './library-wall.js'

function filters(id) {
  return `<div class="library-filters">
    <label class="search">${icon('Search')}<input id="${id}" type="search" autocomplete="off"
      aria-label="搜索收藏" placeholder="标题、链接或标签"></label>
    <div role="group" aria-label="资源类型">${['', ...resourceTypes].map(t =>
      `<button data-type="${t}">${t || '全部'}</button>`).join('')}</div>
    <button data-unread>待读</button>
  </div>`
}

function item(row, index, tag) {
  const { id, text, url, type, unread, tags } = row
  return `<article class="library-item" data-id="${id}">
    <button data-pick="${id}" aria-label="定位 ${esc(text)}">
      <span>${pad(index + 1)}</span><strong>${esc(text)}</strong>
      <small>${type} · ${esc(new URL(url).host)}</small>
    </button>
    ${tags.length ? `<div class="library-tags">${tags.map(t =>
      `<button data-tag="${esc(t)}" aria-pressed="${t === tag}">#${esc(t)}</button>`).join('')}</div>` : ''}
    <div class="library-actions">
      <button data-act="toggle-read" data-id="${id}" data-state="${unread ? 'unread' : 'read'}"
        aria-label="${unread ? '标为已读' : '标为待读'}">${unread ? '待读' : '已读'}</button>
      ${tool('edit', '编辑收藏', 'Pencil', `data-kind="resources" data-id="${id}"`)}
      <a href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="打开 ${esc(text)}">${icon('ArrowUpRight')}</a>
    </div>
  </article>`
}

export function mountLibrary(root, redraw) {
  const controller = new AbortController()
  const options = { signal: controller.signal }
  const find = selector => root.querySelector(selector)
  root.hidden = false
  root.innerHTML = `<section class="library-stage" aria-label="旋转档案塔">
      <div class="library-head">
        <div class="desk-head">
          <div class="desk-name">
            <div class="desk-id library-scale"><b>05 / ARCHIVE</b></div>
            <h1 id="library-title">资源收藏馆</h1>
          </div>
          <div class="desk-readings">
            <div><strong class="library-count"></strong><span>全部收藏</span></div>
            <div><strong class="library-unread"></strong><span>待读</span></div>
          </div>
          <div class="desk-source">
            <time class="desk-clock"></time>
            <button class="primary" data-act="add" data-kind="resources">${icon('Plus')}新增收藏</button>
          </div>
        </div>
        ${filters('library-search')}
      </div>
      <div class="library-scale">
        <span role="status"></span>
        <button data-clear aria-label="清除筛选">清除筛选${icon('X')}</button>
        <div class="library-pages">
          <button data-page="-1" aria-label="上一页收藏">${icon('ChevronLeft')}</button>
          <output aria-label="收藏标题页"></output>
          <button data-page="1" aria-label="下一页收藏">${icon('ChevronRight')}</button>
        </div>
        <button data-index aria-haspopup="dialog" aria-controls="library-index">${icon('LayoutGrid')}总览</button>
      </div>
      <div class="library-wall"></div>
    </section>
    <dialog class="library-index" id="library-index" aria-labelledby="index-title" closedby="any">
      <div class="library-status">
        <h2 id="index-title">${icon('LayoutGrid')}收藏总览</h2>
        <span role="status"></span>
        <button data-clear aria-label="清除筛选">清除筛选${icon('RotateCcw')}</button>
        <button data-wall aria-label="关闭收藏总览" autofocus>${icon('X')}</button>
      </div>
      ${filters('index-search')}
      <div class="library-list"></div>
    </dialog>`
  hydrate(root)
  const overview = find('.library-index'), list = find('.library-list')
  const searches = root.querySelectorAll('.library-filters input')
  const wall = mountWall(find('.library-wall'), find('.library-pages'), select, redraw, options)
  let records = [], visible = [], selected, query = '', type = '', tag = '', unread = false

  function select(id) {
    const index = visible.findIndex(r => r.id === id)
    selected = visible[index]?.id
    wall.update(visible, index)
    list.querySelector('[aria-current]')?.removeAttribute('aria-current')
    list.children[index]?.setAttribute('aria-current', 'true')
  }
  function paint() {
    const term = query.trim().toLowerCase()
    visible = records.filter(r => (!type || r.type === type) && (!unread || r.unread) &&
      (!tag || r.tags.includes(tag)) && (!term || [r.text, r.url, ...r.tags].some(v => v.toLowerCase().includes(term))))
    for (const input of searches) if (input.value !== query) input.value = query
    for (const b of root.querySelectorAll('[data-type]')) b.setAttribute('aria-pressed', b.dataset.type === type)
    for (const b of root.querySelectorAll('[data-unread]')) b.setAttribute('aria-pressed', unread)
    for (const b of root.querySelectorAll('[data-clear]')) b.hidden = !(type || unread || term || tag)
    for (const status of root.querySelectorAll('span[role=status]')) {
      status.textContent = `${tag ? `#${tag} · ` : ''}${visible.length} 条收藏`
    }
    find('.library-wall').dataset.empty = records.length ? '没有符合条件的收藏' : '还没有收藏，点击「新增收藏」保存第一条链接。'
    const active = document.activeElement
    const origin = active.closest('.library-item')
    list.innerHTML = visible.map((row, i) => item(row, i, tag)).join('') ||
      `<p class="empty">${records.length ? '没有符合条件的收藏' : '还没有收藏。点击「新增收藏」，保存网站、论文、视频或工具链接。'}</p>`
    hydrate(list)
    select(selected)
    if (origin && active.dataset.tag) {
      const next = list.querySelector(`[data-id="${origin.dataset.id}"] [data-tag="${CSS.escape(active.dataset.tag)}"]`)
      const target = next || find('[data-wall]')
      target.focus()
    } else if (origin && active.dataset.act === 'toggle-read') {
      const next = list.querySelector(`[data-act=toggle-read][data-id="${active.dataset.id}"]`) || find('[data-wall]')
      next.focus({ preventScroll: true })
    }
  }
  function reset() {
    query = type = tag = ''
    unread = false
    selected = null
  }
  function dismiss() {
    if (!selected) return false
    const source = find('.library-wall [aria-pressed=true]')
    select(null)
    source?.focus({ preventScroll: true })
    return true
  }
  root.addEventListener('click', e => {
    const button = e.target.closest('button')
    if (!button) return
    const d = button.dataset
    if (d.index !== undefined) {
      overview.showModal()
      const entry = list.querySelector('[aria-current]')
      if (entry) entry.scrollIntoView({ block: entry.offsetHeight > list.clientHeight ? 'start' : 'nearest' })
      return
    }
    if (d.wall !== undefined) return overview.close()
    if (d.pick) {
      overview.close()
      select(d.pick)
      find('.library-reader a').focus({ preventScroll: true })
      return
    }
    if (d.dismiss !== undefined) return dismiss()
    if (d.page) return wall.page(Number(d.page))
    if (d.step) {
      wall.turn(Number(d.step))
      find(`[data-step="${d.step}"]`)?.focus({ preventScroll: true })
      return
    }
    if (d.type !== undefined) type = d.type
    else if (d.unread !== undefined) unread = !unread
    else if (d.tag) tag = tag === d.tag ? '' : d.tag
    else if (d.clear !== undefined) {
      reset()
      if (overview.open) find('[data-wall]').focus()
    } else return
    list.scrollTop = 0
    paint()
  }, options)
  find('.library-stage').addEventListener('keydown', e => {
    if (e.target.closest('.library-head') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      const reading = e.target.closest('.library-reader')
      wall.turn(e.key === 'ArrowRight' ? 1 : -1)
      if (reading) find('.library-reader a')?.focus({ preventScroll: true })
      if (e.target.dataset.resourceRow) find('[data-resource-row][aria-pressed=true]')?.focus({ preventScroll: true })
    }
  }, options)
  function search(e) {
    if (e.isComposing || query === e.target.value) return
    query = e.target.value
    list.scrollTop = 0
    paint()
  }
  for (const input of searches) {
    input.addEventListener('input', search, options)
    input.addEventListener('compositionend', search, options)
  }
  return {
    wall,
    overview,
    dismiss,
    update(next = []) {
      records = next
      find('.library-count').textContent = pad(records.length)
      find('.library-unread').textContent = pad(records.filter(r => r.unread).length)
      paint()
    },
    reset,
    reveal(id) {
      if (overview.open) return
      if (!visible.some(r => r.id === id)) {
        reset()
        paint()
      }
      select(id)
    },
    dispose() {
      overview.close()
      controller.abort()
      wall.dispose()
      root.replaceChildren()
      root.hidden = true
    }
  }
}
