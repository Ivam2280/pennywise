import { currencies } from './model.js'

export const exchangeSources = {
  NBU: { name: 'НБУ', url: 'https://bank.gov.ua/en/markets/exchangerates' },
  Frankfurter: { name: 'Frankfurter', url: 'https://frankfurter.dev/' },
}
export const rateRefresh = 15 * 60 * 1000
const reference = { units: 1, source: null, date: null }

export function exchangePair(snapshot, from, to) {
  if (from === to) return { factor: 1, date: null, sources: [] }
  const left = from === 'UAH' ? reference : snapshot?.rates?.[from]
  const right = to === 'UAH' ? reference : snapshot?.rates?.[to]
  if (!left || !right) return null
  return {
    factor: right.units / left.units,
    date: [left.date, right.date].filter(Boolean).sort()[0] ?? null,
    sources: [...new Set([left.source, right.source].filter(Boolean))],
  }
}

export function validSnapshot(value) {
  if (!value || !Number.isFinite(value.fetchedAt) || !value.rates || !Object.keys(value.rates).length) return false
  return Object.keys(value.rates).every(code => {
    const entry = value.rates[code]
    return currencies.includes(code) && entry && Number.isFinite(entry.units) && entry.units > 0
      && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(entry.date) && Object.hasOwn(exchangeSources, entry.source)
  })
}
