const readDatabase = page => page.evaluate(async () => new Promise((resolve, reject) => {
  const request = indexedDB.open('pirten.local')
  request.onerror = () => reject(request.error)
  request.onsuccess = () => {
    const transaction = request.result.transaction('snapshots', 'readonly')
    const get = transaction.objectStore('snapshots').get('current')
    get.onerror = () => reject(get.error)
    get.onsuccess = () => resolve(get.result || null)
  }
}))

export const stored = async page => (await readDatabase(page))?.data || null
export const storedRaw = async page => {
  const data = await stored(page)
  return data && JSON.stringify(data)
}

export const replaceStored = (page, data) => page.evaluate(next => new Promise((resolve, reject) => {
  const request = indexedDB.open('pirten.local')
  request.onerror = () => reject(request.error)
  request.onsuccess = () => {
    const db = request.result
    const transaction = db.transaction('snapshots', 'readwrite')
    const store = transaction.objectStore('snapshots')
    const get = store.get('current')
    get.onerror = () => reject(get.error)
    get.onsuccess = () => {
      const previous = get.result || { revision: 0 }
      store.put({ id: 'current', data: next, revision: previous.revision + 1, updatedAt: Date.now() })
    }
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
  }
}), data)
