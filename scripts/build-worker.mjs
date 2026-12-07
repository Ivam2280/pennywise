import { build } from 'esbuild'
import { readFile, readdir } from 'node:fs/promises'
import { extname, join } from 'node:path'

const directory = 'dist/client'
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png',
}
const assets = {}
for (const file of (await readdir(directory, { recursive: true })).sort()) {
  const type = types[extname(file)]
  if (!type) continue
  const key = file === 'index.html' ? '/' : '/' + file
  assets[key] = {
    type,
    immutable: file.startsWith('assets/'),
    content: (await readFile(join(directory, file))).toString('base64'),
  }
}

await build({
  entryPoints: ['server/worker.mjs'],
  outfile: 'dist/server/index.js',
  bundle: true,
  minify: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2025',
  plugins: [{
    name: 'pennywise-assets',
    setup(builder) {
      builder.onResolve({ filter: /^pennywise:assets$/ }, args => ({ path: args.path, namespace: 'pennywise' }))
      builder.onLoad({ filter: /.*/, namespace: 'pennywise' }, () => ({
        contents: 'export const assets = Object.assign(Object.create(null), ' + JSON.stringify(assets) + ')',
        loader: 'js',
      }))
    },
  }],
})
