import { createContext, useContext, useMemo } from 'react'
import { exchangePair } from './exchange.js'
import { dateLabel, isDefaultCategory, monthLabel, money } from './model.js'
import { messages } from './messages.js'

const formatContext = createContext(null)

export function LocaleProvider({ language, currency, displayCurrency, snapshot, children }) {
  const format = useMemo(() => {
    const number = new Intl.NumberFormat(language, { maximumFractionDigits: 4 })
    const percentage = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 1 })
    const compact = new Intl.NumberFormat(language, { notation: 'compact', maximumFractionDigits: 1 })
    const time = new Intl.DateTimeFormat(language, { month: 'short', day: 'numeric' })
    const month = new Intl.DateTimeFormat(language, { month: 'short' })
    const displayNames = new Intl.DisplayNames([language], { type: 'currency' })
    const plural = new Intl.PluralRules(language)
    const t = (message, values) => {
      const translated = messages[language]?.[message] ?? message
      return values ? translated.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match) : translated
    }
    const visibleCurrency = exchangePair(snapshot, currency, displayCurrency) ? displayCurrency : currency
    const factorFor = base => exchangePair(snapshot, base, visibleCurrency)?.factor ?? 1
    function count(value, words) {
      return number.format(value) + ' ' + t(words[plural.select(value)] ?? words.other)
    }

    return {
      language, t, visibleCurrency,
      money: (amount, base = currency, fraction = false) => {
        const pair = exchangePair(snapshot, base, visibleCurrency)
        const converted = pair ? Math.round(Math.abs(amount) * pair.factor) * Math.sign(amount) : amount
        return money(converted, pair ? visibleCurrency : base, fraction, language)
      },
      moneyIn: (amount, code, fraction = false) => money(amount, code, fraction, language),
      number: value => number.format(value),
      percent: value => percentage.format(value),
      compactMoney: (amount, base = currency) => compact.format(amount / 100 * factorFor(base)),
      dateLabel: (date, withYear = false) => dateLabel(date, withYear, language),
      monthLabel: value => monthLabel(value, language),
      shortDate: date => time.format(date),
      shortMonth: date => month.format(date),
      currencyName: code => displayNames.of(code),
      categoryName: item => item && (isDefaultCategory(item.id) ? t(item.name) : item.name),
      accountCount: value => count(value, { one: 'счёт', few: 'счёта', many: 'счетов', other: 'счетов' }),
      operationCount: value => count(value, { one: 'операция', few: 'операции', many: 'операций', other: 'операций' }),
    }
  }, [language, currency, displayCurrency, snapshot])

  return <formatContext.Provider value={format}>{children}</formatContext.Provider>
}

export function useFormat() {
  return useContext(formatContext)
}
