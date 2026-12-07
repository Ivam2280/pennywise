import { useFormat } from './locale.jsx'
import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, Plus, Search, Pencil } from 'lucide-react'
import { isDefaultCategory, kindNames, sortTransactions, summary } from './model.js'
import { BudgetRows, LedgerTable } from './dashboard.jsx'
import { CategoryIcon, Empty, IconButton } from './ui.jsx'

function csvCell(value, protect = true) {
  let text = String(value ?? '')
  if (protect && /^[\u0000-\u0020]*[=+\-@]/.test(text)) text = "'" + text
  return '"' + text.replace(/"/g, '""') + '"'
}

export function exportCsv(data, rows, suffix, { t, categoryName, language }) {
  const accounts = new Map(data.accounts.map(item => [item.id, item.name]))
  const categories = new Map(data.categories.map(item => [item.id, categoryName(item)]))
  const header = ['Дата', 'Тип', 'Название', 'Категория', 'Счёт', 'Счёт получения', 'Сумма', 'Валюта', 'Заметка'].map(label => t(label))
  const amount = new Intl.NumberFormat(language, { useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const lines = [header.map(value => csvCell(value)).join(';')]
  for (const row of sortTransactions(rows)) {
    const values = [row.date, t(kindNames[row.kind]), row.title, categories.get(row.categoryId), accounts.get(row.accountId),
      accounts.get(row.toId), amount.format(row.amount / 100), data.currency, row.note]
    lines.push(values.map((value, index) => csvCell(value, index !== 6)).join(';'))
  }
  const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'pennywise-' + suffix + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Transactions({ data, month, rows, openForm, all, setAll }) {
  const { t, money, categoryName, language } = useFormat()
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('')
  const [account, setAccount] = useState('')
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 18
  const filtered = useMemo(() => {
    const word = query.trim().toLocaleLowerCase(language)
    return sortTransactions(rows.filter(row => (
      (!kind || row.kind === kind)
      && (!account || row.accountId === account || row.toId === account)
      && (!category || row.categoryId === category)
      && (!word || [row.title, row.note].some(value => value?.toLocaleLowerCase(language).includes(word)))
    )))
  }, [rows, query, kind, account, category, language])
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const activePage = Math.min(page, pages)
  const counts = summary(filtered)
  const changeFilter = setValue => event => {
    setValue(event.target.value)
    setPage(1)
  }
  return <section className="panel full-ledger">
    <div className="ledger-filters">
      <label className="search-field">
        <Search size={18} aria-hidden="true" />
        <input type="search" placeholder={t('Поиск операций')} aria-label={t('Поиск операций')} value={query} onChange={changeFilter(setQuery)} />
      </label>
      <select aria-label={t('Тип операции')} value={kind} onChange={event => { changeFilter(setKind)(event); setCategory('') }}>
        <option value="">{t('Все типы')}</option>
        {Object.entries(kindNames).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
      </select>
      <select aria-label={t('Фильтр по счёту')} value={account} onChange={changeFilter(setAccount)}>
        <option value="">{t('Все счета')}</option>
        {data.accounts.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select>
      <select aria-label={t('Фильтр по категории')} value={category} onChange={changeFilter(setCategory)} disabled={kind === 'transfer'}>
        <option value="">{t('Все категории')}</option>
        {data.categories.filter(row => !kind || row.kind === kind).map(row => <option key={row.id} value={row.id}>{categoryName(row)}</option>)}
      </select>
      <button className="button secondary export-button" disabled={!filtered.length}
        onClick={() => exportCsv(data, filtered, all ? 'all' : month, { t, categoryName, language })}><Download size={16} aria-hidden="true" />CSV</button>
    </div>
    <div className="ledger-summary">
      <label className="switch-label"><input type="checkbox" checked={all} onChange={event => {
        setAll(event.target.checked)
        setPage(1)
      }} />{t('За всё время')}</label>
      <div><span><b className="amount-income">{money(counts.income, data.currency)}</b> {t('доходы')}</span>
        <span><b className="amount-expense">{money(counts.expense, data.currency)}</b> {t('расходы')}</span></div>
    </div>
    <LedgerTable data={data} rows={filtered.slice((activePage - 1) * pageSize, activePage * pageSize)}
      onEdit={row => openForm('transaction', row)} emptyTitle={query || kind || account || category ? t('Операции не найдены') : t('В этом периоде нет операций')} />
    {filtered.length > 0 && <div className="pagination">
      <span>{(activePage - 1) * pageSize + 1}–{Math.min(activePage * pageSize, filtered.length)} {t('из')} {filtered.length}</span>
      <span><IconButton icon={ChevronLeft} label={t('Предыдущая страница')} onClick={() => setPage(activePage - 1)} disabled={activePage === 1} />
        <IconButton icon={ChevronRight} label={t('Следующая страница')} onClick={() => setPage(activePage + 1)} disabled={activePage === pages} /></span>
    </div>}
  </section>
}

export function Budgets({ data, rows, month, openForm }) {
  const { t, money } = useFormat()
  const limits = data.budgets.filter(row => row.month === month)
  const total = limits.reduce((sum, row) => sum + row.limit, 0)
  const ids = new Set(limits.map(row => row.categoryId))
  const spent = rows.reduce((sum, row) => row.kind === 'expense' && ids.has(row.categoryId) ? sum + row.amount : sum, 0)
  return <div className="budgets-layout">
    <section className="panel budget-overview">
      <div><span>{t('Лимит на месяц')}</span><strong>{money(total, data.currency)}</strong></div>
      <div><span>{t('Расходы по бюджетам')}</span><strong>{money(spent, data.currency)}</strong></div>
      <div><span>{spent > total ? t('Сверх лимита') : t('Доступно')}</span><strong className={spent > total ? 'amount-expense' : 'amount-income'}>{money(Math.abs(total - spent), data.currency)}</strong></div>
    </section>
    <section className="panel">
      <div className="panel-heading"><h2>{t('Лимиты по категориям')}</h2></div>
      <BudgetRows data={data} rows={rows} month={month} onEdit={row => openForm('budget', row)}
        action={<button type="button" className="button secondary" onClick={() => openForm('budget')}><Plus size={17} aria-hidden="true" />{t('Создать бюджет')}</button>} />
    </section>
  </div>
}

function Categories({ data, openForm }) {
  const { t, categoryName } = useFormat()
  const [kind, setKind] = useState('expense')
  const categories = data.categories.filter(item => isDefaultCategory(item.id) && item.kind === kind)
  return <section className="panel categories-panel" aria-labelledby="categories-heading">
    <div className="panel-heading categories-heading">
      <h2 id="categories-heading">{t('Категории')}</h2>
      <div className="segmented" aria-label={t('Тип категории')}>
        <button type="button" aria-pressed={kind === 'expense'} onClick={() => setKind('expense')}>{t('Расходы')}</button>
        <button type="button" aria-pressed={kind === 'income'} onClick={() => setKind('income')}>{t('Доходы')}</button>
      </div>
    </div>
    <ul className="category-grid">
      {categories.map(item => <li key={item.id}>
        <button type="button" className="category-row" onClick={() => openForm('category', item)}>
          <CategoryIcon item={item} size={17} /><strong>{categoryName(item)}</strong><Pencil size={15} className="row-edit-symbol" aria-hidden="true" />
        </button>
      </li>)}
    </ul>
  </section>
}

export function Operations({ categoriesActive, data, openForm, month, rows, all, setAll }) {
  const { t } = useFormat()
  return <>
    <nav className="operations-navigation" aria-label={t('Раздел операций')}>
      <a href="#transactions" aria-current={categoriesActive ? undefined : 'page'}>{t('Журнал')}</a>
      <a href="#categories" aria-current={categoriesActive ? 'page' : undefined}>{t('Категории')}</a>
    </nav>
    <div hidden={categoriesActive}>
      <Transactions data={data} month={month} rows={rows} all={all} setAll={setAll} openForm={openForm} />
    </div>
    <div hidden={!categoriesActive}>
      <Categories data={data} openForm={openForm} />
    </div>
  </>
}
