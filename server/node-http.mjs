import { Readable } from 'node:stream'

export async function forward(req, res, handler) {
  const origin = 'http://localhost'
  const url = new URL(req.url, origin)
  if (url.origin !== origin) {
    res.writeHead(400).end()
    return
  }

  const method = req.method ?? 'GET'
  const body = ['GET', 'HEAD'].includes(method) ? undefined : Readable.toWeb(req)
  const request = new Request(url, { method, headers: req.headers, ...(body && { body, duplex: 'half' }) })
  const response = await handler(request)
  res.writeHead(response.status, Object.fromEntries(response.headers))
  if (response.body) Readable.fromWeb(response.body).pipe(res)
  else res.end()
}
