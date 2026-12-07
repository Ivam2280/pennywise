import { createServer } from 'node:http'
import { forward } from './node-http.mjs'
import worker from '../dist/server/index.js'

const host = process.env.HOST ?? '127.0.0.1'
const port = Number(process.env.PORT ?? 4173)
createServer((req, res) => {
  forward(req, res, request => worker.fetch(request, process.env))
    .catch(() => res.writeHead(500).end())
}).listen(port, host, () => console.log('Pennywise: http://' + host + ':' + port))
