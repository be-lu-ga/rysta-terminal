// `npm run test:flaky`：在默认 4 倍 CPU 降速下重复运行易受 CI 时序影响的用例。
// 可用环境变量：FLAKY_RUNS（默认 3）、FLAKY_CASES（默认 intro,study,immersion）、SLOW（0 关闭降速）。
// 每个用例失败后仍继续跑后续轮次，最后统一汇总；任一轮失败则进程退出码为 1。
import { preview } from 'vite'

process.env.SLOW = process.env.SLOW || '1'
process.env.CASES = process.env.CASES || process.env.FLAKY_CASES || 'intro,study,immersion'
const runs = Math.max(1, Math.trunc(Number(process.env.FLAKY_RUNS) || 3))
const { slowLabel } = await import('./slow-mode.mjs')

console.log(`flaky run: ${runs} round(s), cases=${process.env.CASES}, ${slowLabel}`)
const server = await preview({ preview: { host: '127.0.0.1', port: 4318, strictPort: true } })
const failures = []
try {
  process.env.BASE_URL = 'http://127.0.0.1:4318/'
  for (let round = 1; round <= runs; round++) {
    console.log(`flaky round ${round}/${runs}: ${process.env.CASES}`)
    try {
      await import(`./browser.mjs?flaky=${round}-${Date.now()}`)
    } catch (error) {
      failures.push({ round, error })
      console.error(`flaky round ${round}/${runs} failed: ${error.stack || error.message}`)
    }
  }
} finally {
  await server.close()
}

if (failures.length) {
  console.error(`flaky summary: ${failures.length}/${runs} round(s) failed`)
  process.exitCode = 1
} else {
  console.log(`flaky summary: all ${runs} round(s) passed`)
}
