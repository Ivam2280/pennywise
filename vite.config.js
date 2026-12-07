import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { api } from './server/api.mjs'
import { forward } from './server/node-http.mjs'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['DATABASE_URL', 'VITE_FIREBASE_PROJECT_ID'])
  return {
    plugins: [react(), {
      name: 'pennywise-api',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (!req.url?.startsWith('/api/')) return next()
          forward(req, res, request => api(request, env)).catch(() => res.writeHead(500).end())
        })
      },
    }],
    build: { outDir: 'dist/client' },
  }
})
