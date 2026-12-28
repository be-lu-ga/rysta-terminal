import { defineConfig } from 'vite'
import { validYear } from './src/github.js'

function githubCalendar(server) {
  server.middlewares.use('/api/github-calendar', async (req, res) => {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost')
    const year = Number(searchParams.get('year'))
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    const fail = status => res.writeHead(status).end('{}')
    if (req.method !== 'GET' || pathname !== '/' || searchParams.get('user') !== 'be-lu-ga' || !validYear(year)) {
      return fail(400)
    }
    const url = `https://github.com/users/be-lu-ga/contributions?from=${year}-01-01&to=${year}-12-31`
    try {
      const response = await fetch(url, {
        headers: { 'Accept-Language': 'en-US' }, redirect: 'error', signal: AbortSignal.timeout(8000)
      })
      if (!response.ok) return fail(response.status === 404 ? 404 : 502)
      const html = await response.text()
      res.setHeader('Cache-Control', 'private, max-age=300')
      res.end(JSON.stringify({ html }))
    } catch (error) {
      fail(error.name === 'TimeoutError' ? 504 : 502)
    }
  })
}

export default defineConfig({
  plugins: [{ name: 'github-calendar', configureServer: githubCalendar, configurePreviewServer: githubCalendar }],
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/_research/**', '**/.work/**'] },
    watch: { ignored: ['**/_research/**', '**/.work/**'] }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(path) {
          if (path.endsWith('/three/build/three.core.js')) return 'three-core'
          if (path.includes('/three/build/')) return 'three-renderer'
        }
      }
    }
  }
})
