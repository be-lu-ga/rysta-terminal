import { limit, nearestAngle, smooth } from '../vendor/yhmx/kinetics.js'

export const decks = [
  { count: 3, radius: 1.89, height: 4.02, start: 0, home: 0 },
  { count: 7, radius: 2.48, height: 2.32, start: 3, home: -18 },
  { count: 10, radius: 2.97, height: .62, start: 10, home: 14 }
]
export const bayAngle = (level, slot) => level === 0 ? (slot - 1) * 58 : slot * 360 / decks[level].count
export const pageFor = row => Math.max(0, Math.floor(row / 10) - 1)

// Keep the first three cards around the front window, then continue around the ring.
const order = [0, 1, 3, 4, 5, 6, 7, 8, 9, 2]
export const bayFor = row => row < 20 ? row : 10 + order.indexOf(row % 10)

export function rowFor(bay, page) {
  if (!page || bay < 10) return bay
  return (page + 1) * 10 + order[bay - 10]
}

// A full index mirrors all three decks. Narrower title pages stop at each change of stock.
export function indexPages(total, capacity) {
  const rows = Array.from({ length: total }, (_, i) => i)
  const pages = []
  if (total > 20 && capacity === 20) {
    for (let i = 10; i < total; i += 10) pages.push(rows.slice(0, 10).concat(rows.slice(i, i + 10)))
  } else {
    for (let i = 0; i < total;) {
      const end = total > 20 ? Math.min(i + capacity, (Math.floor(i / 10) + 1) * 10) : i + capacity
      pages.push(rows.slice(i, end))
      i = end
    }
  }
  return pages.length ? pages : [[]]
}

export function createDrive() {
  const angles = decks.map(deck => deck.home)
  const pages = Array(10).fill(0)
  let page = 0, active = -1, pickup = 0, motion
  function advance(target, targetPage, dt, reduce) {
    const delta = reduce ? Infinity : Math.min(.05, dt)
    if (active >= 0 && (target !== active || page !== targetPage)) {
      pickup = Math.max(0, pickup - delta / .58)
      if (pickup) return
      active = -1
    }
    if (!motion && targetPage !== page) {
      const direction = Math.sign(page - targetPage)
      motion = { start: angles[2], direction, next: targetPage, time: 0 }
    }
    if (motion) {
      const { start, direction, next } = motion
      const reverse = targetPage === page
      motion.time = limit(motion.time + (reverse ? -delta : delta) / 1.65, 0, 1)
      const t = motion.time
      const u = t < .12 ? t * t / .24 : t > .88 ? .88 - (1 - t) ** 2 / .24 : t - .06
      const travel = 360 * u / .88
      angles[2] = start + direction * travel
      for (let i = 0; i < 10; i++) {
        const crossing = (direction * (180 - start - i * 36) % 360 + 360) % 360
        pages[i] = t && travel >= crossing ? next : page
      }
      if (t > 0 && t < 1) return
      if (t === 1) page = next
      angles[2] = start
      motion = null
      if (page !== targetPage) return
    }
    if (target < 0) return
    const bay = bayFor(target)
    const level = bay < 3 ? 0 : bay < 10 ? 1 : 2
    const goal = nearestAngle(angles[level], -bayAngle(level, bay - decks[level].start))
    const gap = goal - angles[level]
    const step = Math.min(300, 36 + 9 * Math.abs(gap)) * delta
    if (Math.abs(gap) > step) {
      angles[level] += Math.sign(gap) * step
      return
    }
    angles[level] = goal
    active = target
    pickup = Math.min(1, pickup + delta / .9)
  }
  return {
    angles, pages,
    update(target, targetPage, dt, reduce) {
      if (reduce && motion) {
        angles[2] = motion.start
        motion = null
        pages.fill(page)
      }
      advance(target, targetPage, dt, reduce)
      return {
        active, page: motion && motion.time >= .5 ? motion.next : page,
        turn: page + (motion ? (motion.next - page) * smooth(motion.time) : 0),
        draw: smooth(pickup / .34), lift: smooth((pickup - .34) / .28), read: smooth((pickup - .62) / .38),
        moving: !!motion || targetPage !== page || active !== target || pickup !== Number(target >= 0)
      }
    }
  }
}
