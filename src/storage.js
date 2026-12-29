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

async function readIndexed() {
  const db = await openDatabase()
  return requestResult(db.transaction(storeName, 'readonly').objectStore(storeName).get(current))
}

function conflict() {
  const error = Error('存档已更新，请核对后重试。')
  error.name = 'StorageConflictError'
  return error
}

async function writeIndexed(record, revision) {
  const db = await openDatabase()
  const transaction = db.transaction(storeName, 'readwrite')
  const store = transaction.objectStore(storeName)
  // Keep the revision check and replacement under the same IndexedDB write lock.
  const previous = await requestResult(store.get(current))
  if ((previous?.revision ?? 0) !== revision) throw conflict()
  store.put(record)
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

export function loadSnapshot(create) {
  return withLegacyLock(async () => {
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

export async function readSnapshot(backend) {
  if (backend === 'local') return legacySnapshot()
  const record = await readIndexed()
  return record ? normalize(record) : null
}

function writeLocal(data, revision) {
  if (localStorage.getItem(key) !== revision) throw conflict()
  const raw = JSON.stringify(data)
  localStorage.setItem(key, raw)
  writePreferences(data.settings)
  pulse()
  return { raw, revision: raw, backend: 'local' }
}

export async function saveSnapshot(data, backend, revision) {
  const checked = validate(data)
  if (backend === 'local') return withLegacyLock(() => writeLocal(checked, revision))
  const next = { revision: revision + 1, updatedAt: Date.now() }
  await writeIndexed({ id: current, data: checked, ...next }, revision)
  writePreferences(checked.settings)
  pulse()
  return { ...next, raw: JSON.stringify(checked), backend }
}
