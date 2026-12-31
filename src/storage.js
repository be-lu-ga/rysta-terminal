import { key, validate } from './data.js'

const database = 'pirten.local'
const storeName = 'snapshots'
const current = 'current'
export const signalKey = `${key}.signal`
export const preferenceKey = `${key}.pref`

let opening

const requestResult = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error || Error('IndexedDB 请求失败。'))
})

function openDatabase() {
  if (!('indexedDB' in globalThis)) throw Error('IndexedDB 不可用。')
  opening ||= new Promise((resolve, reject) => {
    const request = indexedDB.open(database, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(storeName)) {
        request.result.createObjectStore(storeName, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || Error('无法打开本地数据库。'))
    request.onblocked = () => reject(Error('本地数据库被其他窗口占用。'))
  })
  return opening
}

async function readIndexed(slot = current) {
  const db = await openDatabase()
  return requestResult(db.transaction(storeName, 'readonly').objectStore(storeName).get(slot))
}

function conflict() {
  const error = Error('存档已更新，请核对后重试。')
  error.name = 'StorageConflictError'
  return error
}

async function writeIndexed(slot, write) {
  const db = await openDatabase()
  const transaction = db.transaction(storeName, 'readwrite')
  const store = transaction.objectStore(storeName)
  // Keep the revision check and replacement under the same IndexedDB write lock.
  const previous = await requestResult(store.get(slot))
  try {
    write(store, previous)
  } catch (error) {
    // A synchronous put failure does not roll back earlier requests by itself.
    transaction.abort()
    throw error
  }
  await new Promise((resolve, reject) => {
    transaction.oncomplete = resolve
    transaction.onerror = () => reject(transaction.error || Error('本地数据库写入失败。'))
    transaction.onabort = () => reject(transaction.error || Error('本地数据库写入已回滚。'))
  })
}

function legacySnapshot() {
  const raw = localStorage.getItem(key)
  if (!raw) return null
  const data = validate(JSON.parse(raw))
  return { data, raw: JSON.stringify(data), revision: raw, backend: 'local' }
}

function withLegacyLock(operation) {
  return navigator.locks ? navigator.locks.request(key, operation) : operation()
}

function pulse() {
  try {
    localStorage.setItem(signalKey, `${Date.now()}:${Math.random()}`)
  } catch {}
}

export function writePreferences(settings) {
  try {
    localStorage.setItem(preferenceKey, JSON.stringify({
      dark: !!settings.dark, reduce: !!settings.reduce
    }))
  } catch {}
}

function normalize(record) {
  const data = validate(record.data)
  return {
    data, raw: JSON.stringify(data), revision: record.revision || 0,
    updatedAt: record.updatedAt || 0, backend: 'indexeddb'
  }
}

export function loadSnapshot(create, account) {
  return withLegacyLock(async () => {
    if (account) {
      const saved = await readIndexed(account)
      if (saved) {
        try {
          return { ...normalize(saved), slot: account }
        } catch {
          return { invalid: true, revision: saved.revision ?? 0, backend: 'indexeddb', slot: account }
        }
      }
    }
    let record
    try {
      record = await readIndexed()
    } catch (error) {
      const legacy = legacySnapshot()
      if (legacy) return legacy
      // A previous database must not be shadowed by an empty fallback save.
      if (localStorage.getItem(preferenceKey) || localStorage.getItem(signalKey)) throw error
      const data = create()
      return { data, ...writeLocal(data, null) }
    }
    if (record) {
      try {
        return normalize(record)
      } catch {
        return { invalid: true, revision: record.revision ?? 0, backend: 'indexeddb' }
      }
    }
    const legacy = legacySnapshot()
    const data = legacy?.data || create()
    let saved
    try {
      saved = await saveSnapshot(data, 'indexeddb', 0)
    } catch (error) {
      if (error.name === 'StorageConflictError') return normalize(await readIndexed())
      return legacy || { data, ...writeLocal(data, null) }
    }
    if (legacy) {
      try {
        if (localStorage.getItem(key) === legacy.revision) localStorage.removeItem(key)
      } catch {}
    }
    return { data, ...saved }
  })
}

export async function readSnapshot(backend, slot = current) {
  if (backend === 'local' && slot === current) return legacySnapshot()
  const record = await readIndexed(slot)
  return record ? normalize(record) : null
}

function backupSlot(slot, kind) {
  if (!/^supabase:.+:[^:]+$/.test(slot) || !['upload', 'download'].includes(kind)) throw Error('无效的账号恢复点。')
  return `${kind}:${slot}`
}

export async function readBackup(slot, kind) {
  return readSnapshot('indexeddb', backupSlot(slot, kind))
}

export async function backupCloud(slot, remote) {
  const id = backupSlot(slot, 'upload')
  const data = validate(remote?.data)
  if (!Number.isSafeInteger(remote.revision) || remote.revision < 1) throw Error('无效的云端版本。')
  await writeIndexed(id, (store, previous) => {
    if (previous && previous.revision >= remote.revision) return
    store.put({ id, data, revision: remote.revision, updatedAt: Date.now() })
  })
}

function writeLocal(data, revision) {
  if (localStorage.getItem(key) !== revision) throw conflict()
  const raw = JSON.stringify(data)
  localStorage.setItem(key, raw)
  writePreferences(data.settings)
  pulse()
  return { raw, revision: raw, backend: 'local' }
}

export async function saveSnapshot(data, backend, revision, slot = current, { backup = false } = {}) {
  const checked = validate(data)
  const point = backup && backupSlot(slot, 'download')
  if (backend === 'local' && slot === current) return withLegacyLock(() => writeLocal(checked, revision))
  const next = { revision: revision + 1, updatedAt: Date.now() }
  await writeIndexed(slot, (store, previous) => {
    if ((previous?.revision ?? 0) !== revision) throw conflict()
    if (point && previous) {
      store.put({ id: point, data: validate(previous.data), revision: previous.revision, updatedAt: next.updatedAt })
    }
    store.put({ id: slot, data: checked, ...next })
  })
  if (slot === current) writePreferences(checked.settings)
  pulse()
  return { ...next, raw: JSON.stringify(checked), backend }
}
