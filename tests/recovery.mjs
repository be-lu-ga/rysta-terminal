import assert from 'node:assert/strict'

export async function recoveryChecks(browser, url) {
  const page = await browser.newPage()
  try {
    await page.route(url, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
    await page.goto(url)
    const result = await page.evaluate(async () => {
      const { fresh } = await import('/src/data.js')
      const { saveSnapshot, readSnapshot, backupCloud, readBackup } = await import('/src/storage.js')
      const slot = 'supabase:https://sync.example.test:a'
      const data = fresh('2026-12-30', true)
      const record = text => ({ ...data, notes: [{ ...data.notes[0], text }] })
      const save = (text, revision, target = slot) =>
        saveSnapshot(record(text), 'indexeddb', revision, target, { backup: true })
      const remote = (revision, text = String(revision)) => ({ data: record(text), revision })
      const outcome = promise => promise.then(() => 'saved', error => error.name)
      const text = row => row.data.notes[0].text
      await save('初始', 0)
      await save('当前', 1)

      // A stale write or failure of either put must preserve both the copy and the previous point.
      const attempts = []
      const check = async promise => attempts.push([
        await outcome(promise), text(await readSnapshot('indexeddb', slot)), text(await readBackup(slot, 'download'))
      ])
      await check(save('冲突', 1))
      const put = IDBObjectStore.prototype.put
      for (const failAt of [1, 2]) {
        let writes = 0
        IDBObjectStore.prototype.put = function (...args) {
          if (++writes === failAt) throw new DOMException('full', 'QuotaExceededError')
          return put.apply(this, args)
        }
        try {
          await check(save('写入中断', 2))
        } finally {
          IDBObjectStore.prototype.put = put
        }
      }

      await Promise.all([7, 9, 8].map(revision => backupCloud(slot, remote(revision))))
      await backupCloud(slot, remote(9, '相同版本'))
      const other = ['supabase:https://sync.example.test:b', 'supabase:https://other.example.test:a']
      const foreign = await Promise.all(other.flatMap(id => [readBackup(id, 'download'), readBackup(id, 'upload')]))
      const invalid = await Promise.allSettled([
        save('访客', 0, 'current'), backupCloud('current', remote(10)), readBackup(slot, 'unknown'),
        backupCloud(slot, remote(0)), backupCloud(slot, { revision: 10, data: {} })
      ])
      return { attempts, foreign, rejected: invalid.every(item => item.status === 'rejected'),
        upload: text(await readBackup(slot, 'upload')), download: text(await readBackup(slot, 'download')) }
    })
    assert.deepEqual(result.attempts, [
      ['StorageConflictError', '当前', '初始'],
      ['QuotaExceededError', '当前', '初始'],
      ['QuotaExceededError', '当前', '初始']
    ])
    assert.deepEqual(result.foreign, [null, null, null, null])
    assert.ok(result.rejected)
    assert.equal(result.upload, '9')
    assert.equal(result.download, '初始')
  } finally {
    await page.close()
  }
}
