import { createLocalJWKSet, jwtVerify } from 'jose'
import { allowedCategoryChanges, currencyLocked, dataSchema } from '../src/model.js'
import { exchangeRates } from '../src/reference-rates.js'
import { database, readLedger, writeLedger } from './store.mjs'

const googleKeys = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
const allowedProviders = new Set(['password', 'google.com'])
const bodyLimit = 16 * 1024 * 1024
let verifier
let validUntil = 0
let refreshedAt = 0

async function getVerifier(refresh = false) {
  const now = Date.now()
  if (verifier && now < validUntil && (!refresh || now - refreshedAt < 30_000)) return verifier
  const response = await fetch(googleKeys, { signal: AbortSignal.timeout(5000) })
  if (!response.ok) throw new Error('firebase-key-fetch')
  const keys = await response.json()
  const maxAge = Number(response.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1] ?? 300)
  verifier = createLocalJWKSet(keys)
  validUntil = now + maxAge * 1000
  refreshedAt = now
  return verifier
}

async function identity(request, project) {
  const token = request.headers.get('authorization')?.match(/^Bearer ([\w.-]+)$/i)?.[1]
  if (!token || token.length > 8192) return null

  const verify = async refresh => jwtVerify(token, await getVerifier(refresh), {
    algorithms: ['RS256'], issuer: 'https://securetoken.google.com/' + project, audience: project,
    requiredClaims: ['iat', 'exp', 'sub', 'auth_time'],
  })
  let claims
  try {
    try {
      claims = (await verify(false)).payload
    } catch (error) {
      if (error.code !== 'ERR_JWKS_NO_MATCHING_KEY') throw error
      claims = (await verify(true)).payload
    }
  } catch (error) {
    if (error.code?.startsWith('ERR_J') || error.code === 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED') return null
    throw error
  }

  const now = Math.floor(Date.now() / 1000)
  if (claims.iat > now || typeof claims.auth_time !== 'number' || claims.auth_time > now
    || !claims.sub || claims.sub.length > 128 || !allowedProviders.has(claims.firebase?.sign_in_provider)) return null
  return claims.sub
}

function json(body, status = 200, headers = {}) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  })
}

async function requestData(request) {
  const reader = request.body?.getReader()
  if (!reader) return null
  const decoder = new TextDecoder()
  const fragments = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > bodyLimit) {
      await reader.cancel()
      return null
    }
    fragments.push(decoder.decode(value, { stream: true }))
  }
  fragments.push(decoder.decode())
  try {
    return JSON.parse(fragments.join(''))
  } catch {
    return null
  }
}

export async function api(request, env) {
  const path = new URL(request.url).pathname
  if (path === '/api/rates') {
    if (request.method !== 'GET') return json({ error: 'Метод недоступен.' }, 405, { Allow: 'GET' })
    const snapshot = await exchangeRates()
    return snapshot ? json(snapshot, 200, { 'Cache-Control': 'public, max-age=60' }) : json({ error: 'Курсы пока недоступны.' }, 503)
  }
  if (path !== '/api/ledger') return json({ error: 'Страница не найдена.' }, 404)
  if (!['GET', 'PUT'].includes(request.method)) {
    return json({ error: 'Метод недоступен.' }, 405, { Allow: 'GET, PUT' })
  }

  try {
    const project = env.VITE_FIREBASE_PROJECT_ID
    if (!project) return json({ error: 'Вход недоступен. Проверьте настройки Firebase.' }, 503)
    const uid = await identity(request, project)
    if (!uid) return json({ error: 'Войдите в аккаунт.' }, 401)
    if (!env.DATABASE_URL) return json({ error: 'Хранилище пока недоступно.' }, 503)

    const sql = database(env.DATABASE_URL)
    if (request.method === 'GET') return json(await readLedger(sql, uid))

    const body = await requestData(request)
    const parsed = dataSchema.safeParse(body?.data)
    if (!parsed.success || !Number.isInteger(body?.revision) || body.revision < 0 || body.revision >= 2147483647) {
      return json({ error: 'Проверьте введённые данные.' }, 400)
    }

    const previous = await readLedger(sql, uid)
    const current = previous.revision === body.revision
    if (current && !allowedCategoryChanges(previous.data, parsed.data)) {
      return json({ error: 'Для новых записей доступны готовые категории.' }, 400)
    }
    if (current && previous.revision > 0 && previous.data.currency !== parsed.data.currency
      && (currencyLocked(previous.data) || currencyLocked(parsed.data))) {
      return json({ error: 'Валюта учёта уже используется в записях.' }, 400)
    }
    const record = current ? await writeLedger(sql, uid, body.revision, parsed.data) : null
    if (!record) return json({ error: 'Данные изменились в другой вкладке. Проверьте обновлённые записи и повторите действие.' }, 409)
    return json(record)
  } catch (error) {
    console.error('Pennywise API', error.code ?? error.name)
    return json({ error: 'Не удалось связаться с хранилищем. Попробуйте ещё раз.' }, 503)
  }
}
