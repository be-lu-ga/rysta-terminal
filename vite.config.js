import { defineConfig } from 'vite'

export default defineConfig({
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
