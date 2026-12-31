// A shared lock advertises a workspace only while its tab is open. No session is copied.
const prefix = 'pirten.study:'
let release

export function shareStudyTarget(slot, email) {
  release?.()
  release = null
  if (!slot || !email || !navigator.locks?.query) return
  const name = prefix + slot + '|' + email.replace(/^(.).*?(@.*)$/, '$1…$2')
  const lifetime = new Promise(resolve => { release = resolve })
  navigator.locks.request(name, { mode: 'shared' }, () => lifetime).catch(() => {})
}

export async function studyTargets(url) {
  const project = `${prefix}supabase:${url}:`
  const targets = new Map()
  const locks = await navigator.locks?.query().catch(() => null)
  for (const { name } of locks?.held || []) {
    if (!name.startsWith(project)) continue
    const [slot, label] = name.slice(prefix.length).split('|')
    if (label) targets.set(slot, { slot, label })
  }
  if (targets.size > 1) {
    for (const item of targets.values()) item.label = `#${item.slot.slice(-6)} · ${item.label}`
  }
  return [...targets.values()]
}
