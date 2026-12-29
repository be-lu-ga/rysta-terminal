import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'msedge' }),
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const requests = []
  page.on('request', r => { if (r.url().startsWith('http://127.0.0.1:11434/')) requests.push(r.url()) })
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:4317/')
  await page.waitForSelector('body[data-view=home]')
  for (const note of ['Study Fourier transforms and analog circuits', 'Piano practice and concert schedule']) {
    await page.click('.notes [data-act=add]')
    await page.fill('textarea', note)
    await page.click('#editor [type=submit]')
  }
  await page.click('[data-act=assistant]')
  assert.deepEqual(requests, [])
  await page.click('[data-act=model]')
  await page.waitForSelector('select[name=model]', { timeout: 20000 })
  await page.selectOption('select[name=model]', 'nomic-embed-text:latest')
  assert.equal(await page.inputValue('select[name=mode]'), 'search')
  await page.fill('[name=question]', 'electrical engineering signal processing circuits')
  await page.click('#editor [type=submit]')
  const top = page.locator('.model-result .note-row span').first()
  await top.waitFor({ timeout: 60000 })
  console.log('Local embedding top match:', await top.textContent())
  assert.match(await top.textContent(), /Fourier/)
  assert.equal(requests.filter(r => r.endsWith('/chat')).length, 0)
  await page.click('.model-result .note-row:first-child')
  assert.match(await page.inputValue('textarea'), /Fourier/)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
