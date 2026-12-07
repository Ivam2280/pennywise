import { useFormat } from './locale.jsx'
import {
  ArrowDownLeft, ArrowUpRight, ListFilter, Target,
} from 'lucide-react'
import { balances, kindNames, monthRows, shiftMonth, sortTransactions, summary } from './model.js'
import { CategoryChart, FlowChart } from './charts.jsx'
import { BalanceCard, CategoryIcon, Empty } from './ui.jsx'

function Delta({ value, former, inverse = false }) {
  const { t } = useFormat()
  if (!former || value === former) return null
  const change = Math.round((value - former) / former * 100)
  if (!change) return null
  const good = inverse ? change < 0 : change > 0
  return <span className={'delta ' + (good ? 'positive' : 'negative')} title={t('К предыдущему месяцу')}>
    {change > 0 ? '+' : '−'}{Math.abs(change)}% <span>{t('к пред. месяцу')}</span>
  </span>
}

export function Metrics({ data, month, rows }) {
  const { t, money, accountCount } = useFormat()
  const balance = [...balances(data).values()].reduce((a, b) => a + b, 0)
  const stats = summary(rows)
  const previous = summary(monthRows(data, shiftMonth(month, -1)))
  const number = data.accounts.length
  return <div className="metrics">
    <BalanceCard label={t('Общий баланс')} amount={balance} currency={data.currency}
      detail={accountCount(number)} />
    <section className="metric-panel" aria-label={t('Доходы за месяц')}>
      <div className="metric-label"><span className="metric-icon income-icon"><ArrowDownLeft size={19} aria-hidden="true" /></span>{t('Доходы')}</div>
      <strong>{money(stats.income, data.currency)}</strong>
      <Delta value={stats.income} former={previous.income} />
    </section>
    <section className="metric-panel" aria-label={t('Расходы за месяц')}>
      <div className="metric-label"><span className="metric-icon expense-icon"><ArrowUpRight size={19} aria-hidden="true" /></span>{t('Расходы')}</div>
      <strong>{money(stats.expense, data.currency)}</strong>
      <Delta value={stats.expense} former={previous.expense} inverse />
    </section>
  </div>
}

export function LedgerTable({ rows, data, onEdit, compact = false, emptyTitle, action }) {
  const { t, money, dateLabel, categoryName } = useFormat()
  const accounts = new Map(data.accounts.map(item => [item.id, item]))
  const categories = new Map(data.categories.map(item => [item.id, item]))
  if (rows.length === 0) return <Empty title={emptyTitle ?? t('Операций пока нет')} action={action} icon={ListFilter} />
  return <table className={'ledger-table ' + (compact ? 'ledger-compact' : '')}>
    <thead><tr><th>{t('Операция')}</th>{!compact && <th className="account-col">{t('Счёт')}</th>}<th className="date-col">{t('Дата')}</th><th className="amount-col">{t('Сумма')}</th></tr></thead>
    <tbody>{rows.map(row => {
      const transfer = row.kind === 'transfer'
      const category = categories.get(row.categoryId)
      const account = accounts.get(row.accountId)?.name
      const accountLabel = transfer ? account + ' → ' + accounts.get(row.toId)?.name : account
      const sign = ({ income: '+', expense: '−' })[row.kind] ?? ''
      return <tr key={row.id}>
        <td><button type="button" className="transaction" onClick={() => onEdit(row)} aria-label={t('Изменить операцию «{name}»', { name: row.title })}>
          <CategoryIcon item={transfer ? { kind: 'transfer', color: 'indigo' } : category} />
          <span className="transaction-copy"><strong>{row.title}</strong><span>{categoryName(category) ?? t(kindNames[row.kind])}{!compact && <span className="mobile-account"> · {accountLabel}</span>}<span className="mobile-date"> · {dateLabel(row.date)}</span></span></span>
        </button></td>
        {!compact && <td className="account-col">{accountLabel}</td>}
        <td className="date-col">{dateLabel(row.date)}</td>
        <td className={'amount-col amount-' + row.kind}>{sign}{money(row.amount, data.currency)}</td>
      </tr>
    })}</tbody>
  </table>
}

export function BudgetRows({ data, rows, month, onEdit, compact = false, action }) {
  const { t, money, categoryName } = useFormat()
  const categories = new Map(data.categories.map(item => [item.id, item]))
  const spending = new Map()
  for (const row of rows) {
    if (row.kind === 'expense') spending.set(row.categoryId, (spending.get(row.categoryId) ?? 0) + row.amount)
  }
  const budgets = data.budgets.filter(item => item.month === month)
  if (budgets.length === 0) return <Empty title={t('Бюджеты ещё не заданы')} action={action} icon={Target} />
  return <div className={'budget-list ' + (compact ? 'budget-compact' : '')}>
    {budgets.slice(0, compact ? 3 : budgets.length).map(item => {
      const category = categories.get(item.categoryId)
      const spent = spending.get(item.categoryId) ?? 0
      const percent = Math.round(spent / item.limit * 100)
      const status = spent > item.limit ? 'over' : percent >= 80 ? 'near' : 'good'
      return <button type="button" className={'budget-row budget-' + status} key={item.id} onClick={() => onEdit(item)}
        aria-label={t('Изменить бюджет «{name}», использовано {percent}', { name: categoryName(category), percent: percent + '%' })}>
        <span className="budget-top"><span className="budget-name"><CategoryIcon item={category} size={16} /><strong>{categoryName(category)}</strong></span>
          <span className="budget-pct">{percent}%</span></span>
        <span className="progress-track" aria-hidden="true"><i style={{ width: Math.min(100, percent) + '%' }} /></span>
        <span className="budget-detail"><span><b>{money(spent, data.currency)}</b> {t('из')} {money(item.limit, data.currency)}</span>
          {!compact && <span>{t(spent > item.limit ? 'Сверх лимита' : 'Осталось')} {money(Math.abs(item.limit - spent), data.currency)}</span>}
        </span>
      </button>
    })}
  </div>
}

export function Dashboard({ data, month, rows, navigate, openForm }) {
  const { t } = useFormat()
  return <>
    <Metrics data={data} month={month} rows={rows} />
    <div className="dashboard-grid dashboard-charts">
      <FlowChart month={month} rows={rows} currency={data.currency} />
      <CategoryChart data={data} rows={rows} />
    </div>
    <div className="dashboard-grid dashboard-bottom">
      <section className="panel operations-panel">
        <div className="panel-heading">
          <h2>{t('Последние операции')}</h2>
          <button className="text-button" onClick={() => navigate('transactions')}>{t('Все операции')}</button>
        </div>
        <LedgerTable rows={sortTransactions(rows).slice(0, 5)} data={data} compact
          onEdit={row => openForm('transaction', row)} action={<button className="text-button" onClick={() => openForm('transaction')}>{t('Добавить операцию')}</button>} />
      </section>
      <section className="panel budgets-panel">
        <div className="panel-heading">
          <h2>{t('Бюджеты')}</h2>
          <button className="text-button" onClick={() => navigate('budgets')}>{t('Все бюджеты')}</button>
        </div>
        <BudgetRows data={data} rows={rows} month={month} compact onEdit={row => openForm('budget', row)}
          action={<button className="text-button" onClick={() => openForm('budget')}>{t('Создать бюджет')}</button>} />
      </section>
    </div>
  </>
}
