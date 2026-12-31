const tau = Math.PI * 2
export const orbitColors = { 网站: '#409a87', 论文: '#9883d5', 视频: '#d58459', 工具: '#5596c7' }

// Divide each track independently so one entry never straddles the two orbits.
export function orbitSegments(size, selected) {
  const rows = new Int32Array(240).fill(-1)
  const count = Math.min(size, 240), outer = Math.round(count * 132 / 240)
  let slot = -1
  for (let i = 0; i < count; i++) {
    const slots = i < outer ? 132 : 108, entries = i < outer ? outer : count - outer
    const anchor = ((i < outer ? i : i - outer) + .5) * slots
    const center = Math.floor(anchor / entries)
    const width = Math.min(12, Math.floor(slots / entries * .82))
    const start = (i < outer ? 0 : 132) + center - Math.floor(width / 2)
    // Fractional spacing can put the next segment one slot closer than the average.
    const length = Math.max(1, Math.min(width, Math.floor((anchor + slots) / entries) - center - 1))
    // In a collection larger than the mesh, always represent the item picked from the list.
    const row = Math.floor((selected + .5) * count / size) === i ? selected : Math.floor((i + .5) * size / count)
    rows.fill(row, start, start + length)
    if (row === selected) slot = start + Math.floor(length / 2)
  }
  return { rows, slot, size, selected }
}

export function orbitPose(fin, i, time, emphasis) {
  const outer = i < 132
  const turn = outer ? i / 132 : (i - 132) / 108
  const angle = turn * tau + time * (outer ? .085 : -.115)
  const sway = Math.sin(time * .23 + (outer ? 0 : 2))
  const tilt = (outer ? -1.1 : .92) + .038 * sway
  const slant = (outer ? .34 : -.46) + .032 * Math.sin(time * .19)
  const radius = outer ? 4.65 : 3.6
  // Turn in the inclined orbital plane before banking around each fin's radial axis.
  fin.rotation.set(tilt, 0, slant, 'ZXY')
  fin.rotateZ(angle)
  fin.position.set(radius + .12 * emphasis, 0, 0).applyQuaternion(fin.quaternion)
  const wave = Math.sin(2 * angle + time * .32)
  fin.rotateX(.36 + .13 * wave + .18 * emphasis).rotateY(.34 * wave)
  fin.scale.set((outer ? .8 : .68) + .15 * emphasis, .055, .24)
  return .53 + .45 * fin.position.z / radius + .04 * wave
}
