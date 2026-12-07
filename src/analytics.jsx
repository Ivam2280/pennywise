import { useFormat } from './locale.jsx'
import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, ListFilter } from 'lucide-react'
import { dateKey, sortTransactions } from './model.js'
import { compareCategories, monthlyAnalytics } from './analytics-model.js'
import { AllocationChart, CumulativeChart, MonthlyChart, SpendingCalendar } from './analytics-charts.jsx'
import { LedgerTable } from './dashboard.jsx'
import { CategoryIcon, Dialog, Empty, IconButton } from './ui.jsx'

function formatDelta(value, currency, money) {
  return (value > 0 ? '+' : value < 0 ? '−' : '') + money(Math.abs(value), currency)
}

function comparisonLabel(period, { dateLabel, monthLabel }) {
  return period.end ? '1–' + dateLabel(period.end) : monthLabel(period.month)
}

function tone(amount, inverted = false) {
  if (!amount) return ''
  return (inverted ? amount < 0 : amount > 0) ? 'amount-income' : 'amount-expense'
}

function ReportTotals({ current, previous, currency }) {
  const format = useFormat()
  const { t, money, percent, dateLabel } = format
  const savingRate = current.income ? percent(current.net / current.income) : '—'
  return <section className="report-totals" aria-label={t('Итоги месяца')}>
    {[
      { key: 'net', label: t('Чистый поток'), value: formatDelta(current.net, currency, money) },
      { key: 'income', label: t('Доходы'), value: money(current.income, currency) },
      { key: 'expense', label: t('Расходы'), value: money(current.expense, currency) },
      { key: 'rate', label: t('Доля сбережений'), value: savingRate },
    ].map(({ key, label, value }) => {
      const difference = current[key] - previous[key]
      const compared = key !== 'rate' && previous.rows.length > 0
      return <div className="report-metric" key={key}>
        <span>{label}</span>
        <strong className={key === 'net' ? tone(current.net) : ''}>{value}</strong>
        {compared && <small title={comparisonLabel(previous, format)}><b className={tone(difference, key === 'expense')}>{formatDelta(difference, currency, money)}</b>
          {' '}{current.end ? t('к тому же периоду') : t('к прошлому месяцу')}</small>}
        {key === 'rate' && current.end && <small>{t('По {date}', { date: dateLabel(current.end) })}</small>}
      </div>
    })}
  </section>
}

function CategoryVariance({ list, kind, current, previous, currency, openCategory }) {
  const format = useFormat()
  const { t, money, categoryName } = format
  const [expanded, setExpanded] = useState(false)
  const differences = list.filter(item => item.difference).sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference))
  const maximum = Math.max(1, Math.abs(differences[0]?.difference ?? 0))
  const increase = t(kind === 'expense' ? 'Рост расходов' : 'Рост доходов')
  const decrease = t(kind === 'expense' ? 'Снижение расходов' : 'Снижение доходов')
  return <section className="panel report-variance">
    <div className="panel-heading report-chart-heading">
      <div><h2>{t('Изменения по категориям')}</h2><p className="report-note">{comparisonLabel(current, format)} {t('и')} {comparisonLabel(previous, format)}</p></div>
      <div className="report-chart-legend">
        <span><i className={kind === 'expense' ? 'report-key-income' : 'report-key-expense'} />{decrease}</span>
        <span><i className={kind === 'expense' ? 'report-key-expense' : 'report-key-income'} />{increase}</span>
      </div>
    </div>
    {previous.rows.length && differences.length ? <>
      <ul className="report-variance-list">
        {(expanded ? differences : differences.slice(0, 5)).map(item => {
          const direction = item.difference > 0 ? 'increase' : 'decrease'
          return <li key={item.id}><button type="button" className="report-variance-row" onClick={() => openCategory(item.id)}>
            <span className="report-variance-label"><CategoryIcon item={item} size={15} /><strong>{categoryName(item)}</strong></span>
            <span className="report-variance-track" aria-hidden="true">
              <i className={direction + ' report-key-' + (tone(item.difference, kind === 'expense') === 'amount-income' ? 'income' : 'expense')}
                style={{ width: Math.abs(item.difference) / maximum * 50 + '%' }} />
            </span>
            <b className={tone(item.difference, kind === 'expense')}>{formatDelta(item.difference, currency, money)}</b>
          </button></li>
        })}
      </ul>
      {differences.length > 5 && <button type="button" className="text-button report-extra-categories" aria-expanded={expanded}
        onClick={() => setExpanded(value => !value)}>{expanded ? t('Показать пять категорий') : t('Показать все категории')}</button>}
    </> : <Empty title={previous.rows.length ? t('Суммы по категориям совпали') : t('За предыдущий период нет операций')} icon={ListFilter} />}
  </section>
}

function DetailRows({ rows, data, onEdit }) {
  const { t } = useFormat()
  const [page, setPage] = useState(1)
  const pageSize = 10
  const totalPages = Math.ceil(rows.length / pageSize)
  const activePage = Math.min(page, Math.max(1, totalPages))
  const sorted = useMemo(() => sortTransactions(rows), [rows])
  return <>
    <LedgerTable rows={sorted.slice((activePage - 1) * pageSize, activePage * pageSize)} data={data} compact onEdit={onEdit}
      emptyTitle={t('За этот период операций нет')} />
    {totalPages > 1 && <div className="pagination"><span>{activePage} {t('из')} {totalPages}</span>
      <span><IconButton icon={ChevronLeft} label={t('Предыдущая страница')} disabled={activePage === 1} onClick={() => setPage(activePage - 1)} />
        <IconButton icon={ChevronRight} label={t('Следующая страница')} disabled={activePage === totalPages} onClick={() => setPage(activePage + 1)} /></span>
    </div>}
  </>
}

function ReportDetail({ category, day, current, previous, data, onClose, onEdit }) {
  const format = useFormat()
  const { t, money, dateLabel, operationCount, categoryName } = format
  const [past, setPast] = useState(Boolean(category && !category.rows.length && category.pastRows.length))
  const rows = day ? day.expenses : past ? category.pastRows : category.rows
  const amount = day ? day.expense : past ? category.pastAmount : category.amount
  return <Dialog title={day ? t('Расходы за {date}', { date: dateLabel(day.date) }) : categoryName(category)} onClose={onClose}>
    <div className="dialog-body report-dialog-head">
      {category && <div className="segmented report-detail-period" aria-label={t('Период операций')}>
        {[current, previous].map((period, index) => <button type="button" key={period.month} aria-pressed={past === Boolean(index)}
          onClick={() => setPast(Boolean(index))}>{comparisonLabel(period, format)}</button>)}
      </div>}
      <div className="report-detail-total"><span>{operationCount(rows.length)}</span><strong>{money(amount, data.currency)}</strong></div>
    </div>
    <DetailRows key={String(past)} rows={rows} data={data} onEdit={onEdit} />
  </Dialog>
}

export function Analytics({ data, month, historyMonth, setMonth, openForm, account }) {
  const [range, setRange] = useState(6)
  const [kind, setKind] = useState('expense')
  const [detail, setDetail] = useState(null)
  const today = dateKey()
  const { current, previous, history } = useMemo(
    () => monthlyAnalytics(data.transactions, month, account, today, historyMonth),
    [data.transactions, month, account, today, historyMonth],
  )
  const list = useMemo(() => compareCategories(data.categories, current, previous, kind), [data.categories, current, previous, kind])
  const category = list.find(item => item.id === detail?.categoryId)
  const day = detail?.day
  const openCategory = categoryId => setDetail({ categoryId })
  return <div className="finance-report">
    <ReportTotals current={current} previous={previous} currency={data.currency} />
    <div className="report-grid">
      <CumulativeChart current={current} previous={previous} currency={data.currency} />
      <AllocationChart list={list} period={current} currency={data.currency} openCategory={openCategory} kind={kind} setKind={setKind} />
      <MonthlyChart history={history} month={month} range={range} setRange={setRange} setMonth={setMonth} currency={data.currency} />
      <SpendingCalendar period={current} currency={data.currency} openDay={selected => setDetail({ day: selected })} />
    </div>
    <CategoryVariance key={kind} list={list} kind={kind} current={current} previous={previous} currency={data.currency} openCategory={openCategory} />
    {(category || day) && <ReportDetail key={category?.id ?? day.date} category={category} day={day} current={current}
      previous={previous} data={data} onClose={() => setDetail(null)}
      onEdit={row => { setDetail(null); openForm('transaction', row) }} />}
  </div>
}
