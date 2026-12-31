function canonical(data) {
  return JSON.stringify(data, (_, value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
  })
}

function records(data) {
  const rows = []
  for (const kind of ['tasks', 'notes', 'expenses', 'sessions', 'resources']) {
    for (const row of data?.[kind] ?? []) {
      if (row.sample) continue
      // 专注记录没有 ID，旧存档还可能有多条同日、同结束时间的记录。
      const id = row.id ?? `${row.date}:${row.until}`
      rows.push({ key: `${kind}:${id}`, content: `${kind}:${canonical(row)}` })
    }
  }
  return rows
}

function shared(local, remote, field) {
  const counts = new Map()
  for (const row of local) counts.set(row[field], (counts.get(row[field]) || 0) + 1)
  let total = 0
  for (const row of remote) {
    const count = counts.get(row[field])
    if (!count) continue
    counts.set(row[field], count - 1)
    total++
  }
  return total
}

export function syncSummary(local, remote) {
  const here = records(local), there = records(remote)
  const localCount = here.length, remoteCount = there.length
  const matched = shared(here, there, 'key')
  const snapshot = data => canonical({ ...data, resources: data.resources ?? [] })
  return {
    localCount, remoteCount,
    onlyLocal: localCount - matched,
    onlyRemote: remoteCount - matched,
    changed: matched - shared(here, there, 'content'),
    identical: !!remote && snapshot(local) === snapshot(remote),
    protectUpload: !localCount && remoteCount > 0,
    protectDownload: !!remote && !remoteCount && localCount > 0
  }
}
