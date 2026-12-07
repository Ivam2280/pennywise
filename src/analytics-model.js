import { numberOfDays, shiftMonth, summary } from './model.js'

export function monthlyAnalytics(transactions, month, account, today, historyMonth = month) {
  const through = (period, day) => period + '-' + String(day).padStart(2, '0')
  const todayMonth = today.slice(0, 7)
  const previousMonth = shiftMonth(month, -1)
  const previousDay = Math.min(Number(today.slice(-2)), numberOfDays(previousMonth))
  const matchedDay = month === todayMonth ? previousDay : null
  const groups = new Map()
  for (const row of transactions) {
    if (row.kind === 'transfer' || (account && row.accountId !== account)) continue
    const period = row.date.slice(0, 7)
    if (period > historyMonth || (period === todayMonth && row.date > today)) continue
    if (!groups.has(period)) groups.set(period, [])
    groups.get(period).push(row)
  }

  function entry(period, end) {
    const rows = groups.get(period) ?? []
    const included = end ? rows.filter(row => row.date <= end) : rows
    return { month: period, end, rows: included, ...summary(included) }
  }

  const current = entry(month, month === todayMonth ? today : null)
  const previous = entry(previousMonth, matchedDay !== null ? through(previousMonth, matchedDay) : null)
  const history = Array.from({ length: 12 }, (_, offset) => shiftMonth(historyMonth, -offset))
    .filter(period => period >= '1000-01')
    .map(period => entry(period, period === todayMonth ? today : null))
  return { current, previous, history }
}

function groupCategories(rows) {
  const byCategory = new Map()
  for (const row of rows) {
    if (!byCategory.has(row.categoryId)) byCategory.set(row.categoryId, { amount: 0, rows: [] })
    const group = byCategory.get(row.categoryId)
    group.amount += row.amount
    group.rows.push(row)
  }
  return byCategory
}

export function compareCategories(categories, current, previous, kind) {
  const first = groupCategories(current.rows)
  const second = groupCategories(previous.rows)
  const list = categories.filter(item => item.kind === kind && (first.has(item.id) || second.has(item.id)))
    .map(item => {
      const active = first.get(item.id)
      const past = second.get(item.id)
      const amount = active?.amount ?? 0
      return {
        ...item, amount, pastAmount: past?.amount ?? 0,
        rows: active?.rows ?? [], pastRows: past?.rows ?? [],
        difference: amount - (past?.amount ?? 0),
        share: current[kind] ? amount / current[kind] : 0,
      }
    })
    .sort((a, b) => b.amount - a.amount || b.pastAmount - a.pastAmount || a.name.localeCompare(b.name, 'ru'))
  return list
}

export function dailyAnalytics(period) {
  const days = Array.from({ length: numberOfDays(period.month) }, (_, index) => ({
    date: period.month + '-' + String(index + 1).padStart(2, '0'), income: 0, expense: 0, expenses: [],
  }))
  for (const row of period.rows) {
    const day = days[Number(row.date.slice(-2)) - 1]
    day[row.kind] += row.amount
    if (row.kind === 'expense') day.expenses.push(row)
  }
  return days
}

export function cumulativeFlow(days, kind, through) {
  const values = [0]
  for (const day of days) {
    if (through && day.date > through) break
    const amount = kind === 'net' ? day.income - day.expense : day[kind]
    values.push(values.at(-1) + amount)
  }
  return values
}
