import { z } from 'zod'

export const currencies = ['UAH', 'USD', 'EUR', 'PLN', 'GBP', 'CHF', 'CZK', 'CAD', 'RUB']
export const languages = { en: 'English', uk: 'Українська', ru: 'Русский' }
export const colors = {
  blue: '#3861ed', indigo: '#7389f8', mint: '#32b394', amber: '#eaa94c',
  lavender: '#ad8be8', coral: '#e97a86', teal: '#2aa8ba', slate: '#8a97ae',
}
export const kindNames = { expense: 'Расход', income: 'Доход', transfer: 'Перевод' }
export const accountNames = { card: 'Карта', cash: 'Наличные', savings: 'Накопления', bank: 'Банковский счёт' }
export const categoryIconNames = {
  tag: 'Другое', basket: 'Продукты', house: 'Жильё', coffee: 'Кофе', utensils: 'Еда', car: 'Транспорт',
  bag: 'Покупки', shirt: 'Одежда', heart: 'Здоровье', pill: 'Аптека', plane: 'Путешествия', fuel: 'Топливо',
  book: 'Образование', dumbbell: 'Спорт', music: 'Музыка', film: 'Кино', gamepad: 'Игры', paw: 'Питомцы',
  gift: 'Подарки', smartphone: 'Связь', bolt: 'Коммунальные услуги', wrench: 'Ремонт',
  briefcase: 'Работа', laptop: 'Фриланс', wallet: 'Кошелёк', coins: 'Деньги', piggy: 'Накопления', chart: 'Инвестиции',
  repeat: 'Подписки', family: 'Семья', receipt: 'Налоги и сборы', shield: 'Страхование',
  medal: 'Премия', refund: 'Возврат', benefits: 'Выплаты', key: 'Аренда',
}

export const baseCategories = [
  { id: 'groceries', name: 'Продукты', kind: 'expense', color: 'blue', icon: 'basket' },
  { id: 'home', name: 'Жильё', kind: 'expense', color: 'indigo', icon: 'house' },
  { id: 'food', name: 'Кафе и рестораны', kind: 'expense', color: 'mint', icon: 'coffee' },
  { id: 'transport', name: 'Транспорт', kind: 'expense', color: 'amber', icon: 'car' },
  { id: 'shopping', name: 'Покупки', kind: 'expense', color: 'lavender', icon: 'bag' },
  { id: 'health', name: 'Здоровье', kind: 'expense', color: 'coral', icon: 'heart' },
  { id: 'utilities', name: 'Коммунальные услуги', kind: 'expense', color: 'amber', icon: 'bolt' },
  { id: 'communications', name: 'Интернет и связь', kind: 'expense', color: 'blue', icon: 'smartphone' },
  { id: 'subscriptions', name: 'Подписки', kind: 'expense', color: 'indigo', icon: 'repeat' },
  { id: 'clothing', name: 'Одежда и обувь', kind: 'expense', color: 'lavender', icon: 'shirt' },
  { id: 'leisure', name: 'Развлечения', kind: 'expense', color: 'coral', icon: 'film' },
  { id: 'travel', name: 'Путешествия', kind: 'expense', color: 'teal', icon: 'plane' },
  { id: 'education', name: 'Образование', kind: 'expense', color: 'blue', icon: 'book' },
  { id: 'fitness', name: 'Спорт и фитнес', kind: 'expense', color: 'mint', icon: 'dumbbell' },
  { id: 'pets', name: 'Питомцы', kind: 'expense', color: 'amber', icon: 'paw' },
  { id: 'gifts', name: 'Подарки', kind: 'expense', color: 'lavender', icon: 'gift' },
  { id: 'family', name: 'Дети и семья', kind: 'expense', color: 'coral', icon: 'family' },
  { id: 'repairs', name: 'Ремонт и обслуживание', kind: 'expense', color: 'slate', icon: 'wrench' },
  { id: 'fees', name: 'Налоги и комиссии', kind: 'expense', color: 'slate', icon: 'receipt' },
  { id: 'insurance', name: 'Страхование', kind: 'expense', color: 'teal', icon: 'shield' },
  { id: 'otherExpense', name: 'Другие расходы', kind: 'expense', color: 'slate', icon: 'tag' },
  { id: 'salary', name: 'Зарплата', kind: 'income', color: 'mint', icon: 'briefcase' },
  { id: 'freelance', name: 'Фриланс', kind: 'income', color: 'teal', icon: 'laptop' },
  { id: 'bonus', name: 'Премии и бонусы', kind: 'income', color: 'amber', icon: 'medal' },
  { id: 'investments', name: 'Инвестиционный доход', kind: 'income', color: 'mint', icon: 'chart' },
  { id: 'rentalIncome', name: 'Доход от аренды', kind: 'income', color: 'indigo', icon: 'key' },
  { id: 'giftIncome', name: 'Денежные подарки', kind: 'income', color: 'lavender', icon: 'gift' },
  { id: 'refunds', name: 'Возвраты и кешбэк', kind: 'income', color: 'teal', icon: 'refund' },
  { id: 'benefits', name: 'Пособия и выплаты', kind: 'income', color: 'blue', icon: 'benefits' },
  { id: 'otherIncome', name: 'Другие доходы', kind: 'income', color: 'blue', icon: 'tag' },
]

const defaultCategoryIds = new Set(baseCategories.map(item => item.id))

export function isDefaultCategory(id) {
  return defaultCategoryIds.has(id)
}

export function withDefaultCategories(data) {
  const stored = new Map(data.categories.map(item => [item.id, item]))
  const reserved = new Set([...stored.keys(), ...defaultCategoryIds])
  const replaced = new Map()
  const defaults = baseCategories.map(preset => {
    const existing = stored.get(preset.id)
    if (!existing) return preset
    stored.delete(preset.id)
    if (existing.name === preset.name && existing.kind === preset.kind) return existing

    let alias = 'old-' + preset.id
    let suffix = 1
    while (reserved.has(alias)) {
      alias = 'old-' + preset.id + '-' + suffix
      suffix += 1
    }
    reserved.add(alias)
    replaced.set(preset.id, alias)
    stored.set(alias, { ...existing, id: alias })
    return preset
  })
  const relink = rows => rows.map(row => replaced.has(row.categoryId) ? { ...row, categoryId: replaced.get(row.categoryId) } : row)
  return {
    ...data, categories: [...defaults, ...stored.values()],
    transactions: replaced.size ? relink(data.transactions) : data.transactions,
    budgets: replaced.size ? relink(data.budgets) : data.budgets,
  }
}

export function allowedCategoryChanges(previous, next) {
  const known = new Map(previous.categories.map(item => [item.id, item]))
  if (next.categories.length !== known.size || next.categories.some(item => {
    const old = known.get(item.id)
    return !old || old.name !== item.name || old.kind !== item.kind
      || (!isDefaultCategory(item.id) && (old.color !== item.color || old.icon !== item.icon))
  })) return false

  const allowedLinks = (before, after) => {
    const links = new Map(before.map(row => [row.id, row.categoryId]))
    return after.every(row => !row.categoryId || isDefaultCategory(row.categoryId) || links.get(row.id) === row.categoryId)
  }
  return allowedLinks(previous.transactions, next.transactions) && allowedLinks(previous.budgets, next.budgets)
}

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/)
const name = z.string().trim().min(1).max(80)
const monthSchema = z.string().regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/)
const dateSchema = z.iso.date().refine(date => date.slice(0, 4) >= '1000')
const cents = z.number().int().min(-99999999999).max(99999999999)
const positive = cents.refine(amount => amount > 0)
const color = z.enum(Object.keys(colors))
const account = z.object({ id, name, type: z.enum(Object.keys(accountNames)), color, opening: cents })
const category = z.object({
  id, name, kind: z.enum(['expense', 'income']), color,
  icon: z.enum(Object.keys(categoryIconNames)),
})
const operation = z.object({
  id, title: name, amount: positive, date: dateSchema, accountId: id,
  note: z.string().max(400).optional().default(''),
}).and(z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('transfer'), toId: id }),
  z.object({ kind: z.literal('expense'), categoryId: id }),
  z.object({ kind: z.literal('income'), categoryId: id }),
]))
const budget = z.object({ id, categoryId: id, month: monthSchema, limit: positive })

export const dataSchema = z.object({
  currency: z.enum(currencies),
  preferences: z.object({
    language: z.enum(Object.keys(languages)).optional(),
    displayCurrency: z.enum(currencies).nullable().optional(),
    name: z.string().trim().max(60).optional(),
  }).optional(),
  accounts: z.array(account).max(100),
  categories: z.array(category).max(200 + baseCategories.length),
  transactions: z.array(operation).max(15000),
  budgets: z.array(budget).max(3000),
}).refine(data => {
  const accounts = new Set(data.accounts.map(row => row.id))
  const categories = new Map(data.categories.map(row => [row.id, row.kind]))
  const unique = rows => new Set(rows.map(row => row.id)).size === rows.length
  const budgetKeys = new Set(data.budgets.map(row => row.month + '/' + row.categoryId))
  return accounts.size === data.accounts.length && categories.size === data.categories.length
    && unique(data.transactions) && unique(data.budgets) && budgetKeys.size === data.budgets.length
    && data.transactions.every(row => accounts.has(row.accountId) && (
      row.kind === 'transfer'
        ? accounts.has(row.toId) && row.toId !== row.accountId
        : categories.get(row.categoryId) === row.kind
    ))
    && data.budgets.every(row => categories.get(row.categoryId) === 'expense')
}, { message: 'Проверьте счета, категории и бюджеты.' })

export function emptyData() {
  return { currency: 'UAH', accounts: [], categories: baseCategories, transactions: [], budgets: [] }
}

export function currencyLocked(data) {
  return Boolean(data.transactions.length || data.budgets.length || data.accounts.some(account => account.opening))
}

export function dateKey(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return year + '-' + month + '-' + day
}

export function shiftMonth(month, step) {
  const [year, index] = month.split('-').map(Number)
  return dateKey(new Date(year, index - 1 + step, 1)).slice(0, 7)
}

export function timeInMonth(month, day = 1) {
  return new Date(month + '-' + String(day).padStart(2, '0') + 'T12:00:00')
}

export function numberOfDays(month) {
  const [year, index] = month.split('-').map(Number)
  return new Date(year, index, 0).getDate()
}

export function monthLabel(month, language = 'ru') {
  const text = new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric' }).format(timeInMonth(month)).replace(/\s*(г|р)\.$/, '')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function dateLabel(date, withYear = false, language = 'ru') {
  return new Intl.DateTimeFormat(language, {
    day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}),
  }).format(new Date(date + 'T12:00:00')).replace(/\s*(г|р)\.$/, '')
}

const moneyFormats = new Map()
export function money(centsAmount, currency, fraction = false, language = 'ru') {
  fraction ||= centsAmount % 100 !== 0
  const key = language + currency + fraction
  if (!moneyFormats.has(key)) {
    moneyFormats.set(key, new Intl.NumberFormat(language, {
      style: 'currency', currency, currencyDisplay: currency === 'CAD' ? 'symbol' : 'narrowSymbol',
      minimumFractionDigits: fraction ? 2 : 0,
      maximumFractionDigits: 2,
    }))
  }
  return moneyFormats.get(key).format(centsAmount / 100)
}

export function toMinor(value) {
  const text = value.trim().replace(/\s/g, '').replace(',', '.')
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(text)) return null
  const [units, fraction = ''] = text.replace('-', '').split('.')
  const amount = Number(units) * 100 + Number(fraction.padEnd(2, '0'))
  return amount <= 99999999999 ? (text.startsWith('-') ? -amount : amount) : null
}

export function monthRows(data, month) {
  return data.transactions.filter(row => row.date.startsWith(month))
}

export function summary(rows) {
  let income = 0
  let expense = 0
  for (const row of rows) {
    if (row.kind === 'income') income += row.amount
    if (row.kind === 'expense') expense += row.amount
  }
  return { income, expense, net: income - expense }
}

export function balances(data) {
  const result = new Map(data.accounts.map(row => [row.id, row.opening]))
  for (const row of data.transactions) {
    result.set(row.accountId, (result.get(row.accountId) ?? 0) + (row.kind === 'income' ? row.amount : -row.amount))
    if (row.kind === 'transfer') result.set(row.toId, (result.get(row.toId) ?? 0) + row.amount)
  }
  return result
}

export function categoryTotals(data, rows) {
  const amounts = new Map()
  for (const row of rows) {
    if (row.kind === 'expense') amounts.set(row.categoryId, (amounts.get(row.categoryId) ?? 0) + row.amount)
  }
  return data.categories.filter(row => amounts.has(row.id))
    .map(row => ({ ...row, amount: amounts.get(row.id) }))
    .sort((a, b) => b.amount - a.amount)
}

export function sortTransactions(rows) {
  return [...rows].reverse().sort((a, b) => b.date.localeCompare(a.date))
}

export function demoData(month) {
  const data = emptyData()
  data.accounts = [
    { id: 'primary', name: 'Основная карта', opening: 4546000, type: 'card', color: 'blue' },
    { id: 'reserve', name: 'Накопления', opening: 4850000, type: 'savings', color: 'mint' },
    { id: 'cash', name: 'Наличные', opening: 950000, type: 'cash', color: 'amber' },
  ]
  const events = [
    [1, 'АТБ', 3160, 'groceries'], [2, 'Зарплата', 18800, 'salary'], [3, 'Коммунальные услуги', 2850, 'home'],
    [5, 'Кофейня', 660, 'food'], [5, 'Заказ из магазина', 1950, 'shopping'],
    [6, 'Оплата проекта', 8700, 'freelance'], [7, 'Сільпо', 2420, 'groceries'], [8, 'Пополнение проездного', 690, 'transport'],
    [9, 'Премия', 4400, 'salary'], [9, 'Ресторан', 1840, 'food'], [10, 'Продукты', 2250, 'groceries'],
    [12, 'Аренда', 10400, 'home'], [13, 'Оплата проекта', 12700, 'freelance'],
    [14, 'Аптека', 620, 'health'], [15, 'Автозаправка', 2140, 'transport'], [16, 'Пекарня', 510, 'food'],
    [16, 'Фриланс', 5100, 'freelance'], [17, 'Сільпо', 1670, 'groceries'],
    [18, 'Интернет', 390, 'home'], [19, 'Покупка техники', 2450, 'shopping'],
    [20, 'Оплата проекта', 9900, 'freelance'], [21, 'АТБ', 2210, 'groceries'], [22, 'Бранч', 1730, 'food'],
    [23, 'Маркет', 1450, 'shopping'], [24, 'Аптека', 540, 'health'], [25, 'Возврат покупки', 2720, 'otherIncome'],
    [25, 'Сільпо', 1760, 'groceries'], [26, 'Кино и кафе', 890, 'food'],
    [27, 'Такси', 390, 'transport'], [28, 'Супермаркет', 1280, 'groceries'],
    [28, 'Зарплата', 16100, 'salary'], [29, 'Кофе и завтрак', 420, 'food'],
    [30, 'Сільпо', 1245, 'groceries'],
  ]
  const last = numberOfDays(month)
  data.transactions = events.map(([day, title, amount, categoryId], index) => ({
    id: 'sample-' + index, title, amount: amount * 100, categoryId, note: '',
    kind: data.categories.find(row => row.id === categoryId).kind,
    date: month + '-' + String(Math.min(day, last)).padStart(2, '0'),
    accountId: [4, 15, 31].includes(index) ? 'cash' : 'primary',
  }))
  data.transactions.push({
    id: 'sample-transfer', title: 'В накопления', amount: 500000, kind: 'transfer',
    note: '', date: month + '-22', accountId: 'primary', toId: 'reserve',
  })
  const previous = shiftMonth(month, -1)
  const previousDays = numberOfDays(previous)
  const previousExpenses = { groceries: 1.05, home: 1.12, food: 0.87, shopping: 0.76, transport: 1.21, health: 0.74 }
  data.transactions.push(...data.transactions.filter(row => row.kind !== 'transfer').map((row, index) => ({
    ...row, id: 'prev-' + index,
    amount: Math.round(row.amount * (row.kind === 'income' ? 0.89 : previousExpenses[row.categoryId])),
    date: previous + '-' + String(Math.min(previousDays, Math.max(1, Number(row.date.slice(-2)) + (index % 3) - 1))).padStart(2, '0'),
  })))
  data.accounts[0].opening -= summary(monthRows(data, previous)).net
  const samples = data.transactions.filter(row => row.kind !== 'transfer' && row.date.startsWith(month))
  const historical = [
    { income: 0.70, expense: 1.12 }, { income: 0.47, expense: 0.89 },
    { income: 0.72, expense: 1.19 }, { income: 0.55, expense: 1.02 },
  ].flatMap((factors, index) => {
    const period = shiftMonth(month, -(index + 2))
    if (period < '1000-01') return []
    const days = numberOfDays(period)
    return samples.map((row, position) => {
      const day = Math.min(days, Math.max(1, Number(row.date.slice(-2)) + (position % 5) - 2))
      const variation = 1 + ((position * 7 + index * 3) % 13 - 6) * 0.035
      return {
        ...row, id: 'history-' + index + '-' + position,
        date: period + '-' + String(day).padStart(2, '0'),
        amount: Math.round(row.amount * factors[row.kind] * variation / 100) * 100,
      }
    })
  })
  for (const account of data.accounts) {
    account.opening -= summary(historical.filter(row => row.accountId === account.id)).net
  }
  data.transactions.push(...historical)
  data.budgets = [
    { id: 'limit-groceries', categoryId: 'groceries', month, limit: 1800000 },
    { id: 'limit-food', categoryId: 'food', month, limit: 850000 },
    { id: 'limit-shopping', categoryId: 'shopping', month, limit: 550000 },
  ]
  return data
}
