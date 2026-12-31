// `npm run test:slow`：构建后在默认 4 倍 CPU 降速下跑完整浏览器回归。
// 如需指定倍率，先在 PowerShell 设置 `$env:SLOW = '6'` 再运行。
process.env.SLOW = process.env.SLOW || '1'
await import('./preview.mjs')
