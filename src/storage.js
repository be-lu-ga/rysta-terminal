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

async function writeIndexed(record) {
  const db = await openDatabase()
  const transaction = db.transaction(storeName, 'readwrite')
  transaction.objectStore(storeName).put(record)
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
  return { data, raw: JSON.stringify(data), revision: 0, updatedAt: 0, backend: 'local' }
}

function pulse(revision) {
  try {
    localStorage.setItem(signalKey, `${revision}:${Date.now()}`)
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

export async function loadSnapshot() {
  try {
    const record = await readIndexed()
    if (record) return normalize(record)
    const legacy = legacySnapshot()
    if (legacy) {
      const migrated = {
        id: current, data: legacy.data, revision: 1, updatedAt: Date.now()
      }
      await writeIndexed(migrated)
      writePreferences(legacy.data.settings)
      try { localStorage.removeItem(key) } catch {}
      pulse(migrated.revision)
      return normalize(migrated)
    }
    return { data: null, raw: null, revision: 0, updatedAt: 0, backend: 'indexeddb' }
  } catch (error) {
    const legacy = legacySnapshot()
    if (legacy) return { ...legacy, warning: error }
    return { data: null, raw: null, revision: 0, updatedAt: 0, backend: 'local', warning: error }
  }
}

export async function readSnapshot(backend) {
  if (backend === 'local') return legacySnapshot()
  const record = await readIndexed()
  return record ? normalize(record) : null
}

export async function saveSnapshot(data, backend, revision) {
  const checked = validate(data)
  const next = { revision: revision + 1, updatedAt: Date.now() }
  if (backend === 'local') {
    const raw = JSON.stringify(checked)
    localStorage.setItem(key, raw)
    writePreferences(checked.settings)
    pulse(next.revision)
    return { ...next, raw, backend }
  }
  const previous = await readIndexed()
  if ((previous?.revision || 0) !== revision) {
    const error = Error('存档已更新，请核对后重试。')
    error.name = 'StorageConflictError'
    throw error
  }
  await writeIndexed({ id: current, data: checked, ...next })
  writePreferences(checked.settings)
  pulse(next.revision)
  return { ...next, raw: JSON.stringify(checked), backend }
}
