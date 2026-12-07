import { currencies } from '../src/model.js'
import { rateRefresh } from '../src/exchange.js'

const codes = currencies.filter(code => code !== 'UAH')
const calendar = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' })
const staleLimit = 7 * 24 * 60 * 60 * 1000
let cached
let pending
let retryAfter = 0

async function remote(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(5500), headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error('exchange-feed')
  const rows = await response.json()
  if (!Array.isArray(rows)) throw new Error('exchange-feed-format')
  return rows
}

function rateEntry(units, date, source, expectedDate) {
  const actual = Date.parse(date)
  if (!Number.isFinite(units) || units <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(actual) || date > expectedDate) return null
  if (Date.parse(expectedDate) - actual > staleLimit) return null
  return { units, date, source }
}

async function download(date, now) {
  const [nbu, frankfurter] = await Promise.allSettled([
    remote('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?date=' + date.replaceAll('-', '') + '&json'),
    remote('https://api.frankfurter.dev/v2/rates?base=UAH&quotes=' + codes.join(',') + '&date=' + date),
  ])
  const rates = {}
  if (nbu.status === 'fulfilled') {
    for (const row of nbu.value) {
      if (!codes.includes(row.cc) || typeof row.exchangedate !== 'string') continue
      const entry = rateEntry(1 / row.rate, row.exchangedate.split('.').reverse().join('-'), 'NBU', date)
      if (entry) rates[row.cc] = entry
    }
  }
  if (frankfurter.status === 'fulfilled') {
    for (const row of frankfurter.value) {
      if (row.base !== 'UAH' || !codes.includes(row.quote) || rates[row.quote]) continue
      const entry = rateEntry(row.rate, row.date, 'Frankfurter', date)
      if (entry) rates[row.quote] = entry
    }
  }
  if (Object.keys(rates).length === 0) {
    retryAfter = now + 60_000
    return cached && now - cached.fetchedAt <= staleLimit ? { ...cached, stale: true } : null
  }
  cached = { fetchedAt: now, requestedDate: date, rates, stale: false }
  retryAfter = 0
  return cached
}

export async function exchangeRates() {
  const now = Date.now()
  const date = calendar.format(now)
  if (cached?.requestedDate === date && now - cached.fetchedAt < rateRefresh) return cached
  if (now < retryAfter) return cached && now - cached.fetchedAt <= staleLimit ? { ...cached, stale: true } : null
  pending ??= download(date, now).finally(() => { pending = null })
  return pending
}
