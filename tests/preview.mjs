import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 4318, strictPort: true } })
try {
  process.env.BASE_URL = 'http://127.0.0.1:4318/'
  await import('./browser.mjs')
} finally {
  await server.close()
}
