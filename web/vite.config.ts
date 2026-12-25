import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const version = process.env.APP_VERSION ?? readFileSync(root + 'VERSION', 'utf8').trim()

export default defineConfig({
  plugins: [react()],
  define: { __VERSION__: JSON.stringify(version) },
  resolve: { dedupe: ['react', 'react-dom', 'three'] },
  build: { outDir: root + 'host/webdist', emptyOutDir: true, chunkSizeWarningLimit: 900, target: 'es2022' },
  // Khi dev: chạy server Go ở cổng 8080 rồi mở cổng 5173.
  server: { host: true, proxy: { '/api': 'http://localhost:8080', '/ws': { target: 'ws://localhost:8080', ws: true, changeOrigin: true, rewriteWsOrigin: true } } },
})
