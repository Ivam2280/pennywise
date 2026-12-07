import { api } from './api.mjs'
import { assets } from 'pennywise:assets'

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname
    if (path.startsWith('/api/')) return api(request, env)
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 })
    const asset = assets[path] ?? (request.headers.get('accept')?.includes('text/html') ? assets['/'] : undefined)
    if (!asset) return new Response('Not found', { status: 404 })

    const headers = {
      'Content-Type': asset.type,
      'Cache-Control': asset.type.startsWith('text/html') ? 'no-cache' : asset.immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    }
    const body = request.method === 'HEAD' ? null : Uint8Array.from(atob(asset.content), char => char.charCodeAt(0))
    return new Response(body, { headers })
  },
}
