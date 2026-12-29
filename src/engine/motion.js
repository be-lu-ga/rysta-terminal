import { Spring, smooth, mix, limit } from '../vendor/yhmx/kinetics.js'

const tau = Math.PI * 2
const step = (spring, dt, reduce) => reduce ? spring.snap() : spring.step(dt)

// The rotor is decorative. Its angle and spring position never drive the clock.
export function createDrive() {
  const clutch = new Spring(0, 1.48, .84)
  const brake = new Spring(0, 2.4, .88)
  let angle = 0
  return (focus, dt, reduce) => {
    const phase = focus.running ? 'running' : focus.active ? 'paused' : focus.finished ? 'finished' : 'idle'
    clutch.target = phase === 'running' ? 1 : phase === 'paused' ? .32 : 0
    brake.target = Number(phase === 'paused')
    const lock = limit(step(brake, dt, reduce), 0, 1)
    const pitch = step(clutch, dt, reduce)
    if (!reduce && phase === 'running') angle = (angle + dt * pitch * (1 - lock) * tau / 60) % tau
    return { angle, pitch, lock, phase, moving: clutch.moving || brake.moving }
  }
}

// A single plate owns the reading surface. Reopening it mid-return reverses
// the same timeline; switching slots first sends the previous plate home.
export function createPickup() {
  let slot = -1, progress = 0, duration = .82
  return (target, dt, reduce, arrival = .82, paging = false) => {
    if (reduce) {
      slot = target
      duration = arrival
      progress = Number(slot >= 0)
    } else if (slot >= 0 && slot !== target) {
      progress = Math.max(0, progress - dt / (paging && target >= 0 ? .24 : .48))
      if (!progress) {
        slot = target
        duration = .58
      }
    } else if (target >= 0) {
      if (slot < 0) duration = arrival
      slot = target
      progress = Math.min(1, progress + dt / duration)
    }
    // Extra travel belongs to the approach. The lift and the print stay equally legible.
    const seek = Math.max(.22, 1 - .54 / duration)
    const flight = (progress - seek) / (1 - seek)
    return { slot, progress, flight, prepare: smooth(progress / seek), rise: smooth(flight / .38),
      face: smooth((flight - .32) / .68), print: smooth((flight - .67) / .33) }
  }
}

// Periodic delays keep neighbours in step across the closing seam of each loop.
function periodOrder(view, i, count) {
  if (view === 'tasks' || view === 'focus') {
    const lobes = view === 'tasks' ? 2 : 3
    return .5 - .5 * Math.cos(tau * lobes * i / count)
  }
  if (view === 'expenses') return 1 - Math.floor(i / 3) / (count / 3 - 1)
  return .88 * Math.floor(i / 6) / (count / 6 - 1) + .12 * (i % 6) / 5
}

// Edits and searches keep their local feedback, independent of a period change.
export function createSignals(count) {
  const hours = new Float64Array(24)
  const blades = count / hours.length
  const hourAt = i => Math.floor(i / blades)
  const slots = Array.from({ length: count }, () => ({
    level: new Spring(0, 2.4, .9), highlight: new Spring(0, 4, .84),
    lift: new Spring(0, 2.55, .88), wave: 1, key: null, turn: 0, age: 1
  }))
  let identity = '', duration, stagger, direction, form
  function sync(rows, view, filter, recordAt, period, { date, sessions = [] } = {}) {
    const next = `${view}:${filter}`
    const changed = next !== identity
    identity = next
    // Group by local finish hour once per list update, never on a timer tick.
    hours.fill(0)
    for (const session of sessions) hours[new Date(session.until).getHours()] += session.minutes
    const peak = Math.max(60, ...hours)
    if (period) {
      form = view
      duration = period.unit === 'month' ? .82 : period.unit === 'week' ? .72 : .6
      stagger = { tasks: .64, focus: .46, expenses: .63, notes: .52 }[view]
      direction = period.direction
    }
    for (let i = 0; i < count; i++) {
      const slot = slots[i]
      const index = recordAt(i, rows.length, view)
      const row = rows[index]
      let value = Number(!!row)
      if (view === 'focus') value = limit(blades * hours[hourAt(i)] / peak - i % blades, 0, 1)
      else if (view === 'expenses') value = Math.sqrt(row?.weight ?? 0)
      else if (view === 'tasks') value = row?.done ? 1 : row?.date < date ? -1 : 0
      else if (row?.kind === 'notes') value = Math.log2(1 + (row.text?.length || 0)) / 12
      const key = row ? `${row.kind}:${row.id}:${row.date}:${row.accent}:${row.detail}:${row.text}` : ''
      if (period) {
        const order = periodOrder(view, i, count)
        slot.delay = stagger * (direction > 0 ? order : 1 - order)
        slot.from = slot.turn
        slot.age = 0
      }
      if (slot.key === null) slot.level.snap(value)
      else if (period) slot.wave = 1
      else if (changed || slot.key !== key || slot.level.target !== value) {
        const progress = view === 'notes' ? (Math.floor(i / 6) + i % 6) / (count / 6 - 1 + 5)
          : view === 'expenses' ? Math.floor(i / 3) / (count / 3 - 1)
          : ((i + .5) * rows.length / count) % 1
        slot.wave = -.42 * progress
      }
      slot.level.target = value
      slot.key = key
    }
  }
  function advance(i, dt, reduce, highlighted, preview) {
    const slot = slots[i]
    if (slot.age < 1) {
      slot.age = reduce ? 1 : Math.min(1, slot.age + dt / duration)
      const t = (slot.age - slot.delay) / (1 - stagger)
      // A reflection or a lift travels the other way without inverting the surface.
      const glide = form === 'expenses' || form === 'notes'
      const target = (glide ? 1 : direction) * smooth(1 - Math.abs(2 * t - 1))
      const blend = smooth(slot.age / .18)
      slot.turn = slot.age === 1 ? 0 : mix(slot.from, target, blend)
    }
    slot.wave = reduce ? 1 : Math.min(1, slot.wave + dt / .61)
    slot.highlight.target = Number(highlighted)
    slot.lift.target = Number(preview)
    const waiting = slot.wave < 0 || (form === 'expenses' && slot.age < slot.delay)
    const level = waiting ? slot.level.value : step(slot.level, dt, reduce)
    const hot = step(slot.highlight, dt, reduce)
    const lift = Math.min(1, Math.max(0, step(slot.lift, dt, reduce)))
    const pulse = slot.wave === 1 ? 0 : Math.sin(Math.PI * smooth(slot.wave))
    return { level, hot, lift, pulse, turn: slot.turn }
  }
  function clear() {
    for (const slot of slots) {
      slot.key = null
      slot.wave = 1
      slot.age = 1
      slot.turn = 0
      slot.highlight.snap(0)
      slot.lift.snap(0)
    }
  }
  return {
    sync, advance, clear, hours, hourAt,
    get switching() { return slots[0].age < 1 },
    get moving() { return this.switching || slots.some(s => s.wave < 1 || s.level.moving || s.highlight.moving || s.lift.moving) }
  }
}
