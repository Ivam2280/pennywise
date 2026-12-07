import { StrictMode, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ChartNoAxesCombined, Check, CircleAlert, Coins, LayoutDashboard, List, LoaderCircle,
  Plus, Settings as SettingsIcon, Target, UserRound, Wallet,
} from 'lucide-react'
import '@fontsource-variable/manrope/wght.css'
import './style.css'
import { Dashboard } from './dashboard.jsx'
import { Analytics } from './analytics.jsx'
import { Accounts } from './accounts.jsx'
import { Budgets, Operations } from './pages.jsx'
import { Settings } from './settings.jsx'
import { Profile } from './auth.jsx'
import { Rates } from './rates.jsx'
import { Brand, Dialog, Empty, MonthPicker } from './ui.jsx'
import { Editor } from './forms.jsx'
import { languages, monthRows } from './model.js'
import { useLedger } from './session.js'
import { useRates } from './rate-session.js'
import { LocaleProvider, useFormat } from './locale.jsx'

const pages = {
  overview: { title: 'Обзор', icon: LayoutDashboard, period: true, action: 'Добавить операцию', form: 'transaction' },
  transactions: { title: 'Операции', navTitle: 'Журнал', icon: List, period: true, action: 'Добавить операцию', form: 'transaction' },
  categories: { title: 'Категории', parent: 'transactions' },
  accounts: { title: 'Счета', icon: Wallet, action: 'Добавить счёт', form: 'account' },
  budgets: { title: 'Бюджеты', icon: Target, period: true, action: 'Создать бюджет', form: 'budget' },
  analytics: { title: 'Аналитика', icon: ChartNoAxesCombined, period: true },
  rates: { title: 'Курсы валют', navTitle: 'Курсы', icon: Coins },
  settings: { title: 'Настройки', icon: SettingsIcon },
}
const primaryPages = Object.keys(pages).filter(page => page !== 'settings' && !pages[page].parent)
const getPage = () => Object.hasOwn(pages, location.hash.slice(1)) ? location.hash.slice(1) : 'overview'

function NavLink({ page, active, compact = false }) {
  const { t } = useFormat()
  const { title, navTitle = title, icon: Icon } = pages[page]
  return <a className="nav-link" href={'#' + page} aria-current={active ? 'page' : undefined} aria-label={t(title)}>
    <Icon size={19} strokeWidth={1.85} aria-hidden="true" /><span>{t(compact ? navTitle : title)}</span>
  </a>
}

function ProfileMark({ user, name }) {
  return <span className="avatar" aria-hidden="true">{user ? (name || user.email || 'P').trim().charAt(0).toUpperCase() : <UserRound size={17} strokeWidth={2} />}</span>
}

function ProfileActions({ user, name, settingsActive, openProfile, compact = false }) {
  const { t } = useFormat()
  return <div className={compact ? 'mobile-profile-actions' : 'sidebar-footer'}>
    <button type="button" className="sidebar-profile" aria-label={user ? t('Аккаунт') : t('Войти в аккаунт')} onClick={openProfile}>
      <ProfileMark user={user} name={name} />
      <span className="sidebar-profile-text"><strong>{name || (user ? t('Мой аккаунт') : t('Демо-режим'))}</strong>
        <small>{user?.email || t('Войти')}</small></span>
    </button>
    <a className="icon-button settings-link" href="#settings" aria-label={t('Настройки')} title={t('Настройки')}
      aria-current={settingsActive ? 'page' : undefined}><SettingsIcon size={19} strokeWidth={1.85} aria-hidden="true" /></a>
  </div>
}

function App() {
  const ledger = useLedger()
  const rates = useRates()
  const [browserLanguage, setBrowserLanguage] = useState(() => {
    try {
      const stored = localStorage.getItem('pennywise-language')
      return Object.hasOwn(languages, stored) ? stored : 'ru'
    } catch {
      return 'ru'
    }
  })
  const language = ledger.data?.preferences?.language ?? browserLanguage
  const currency = ledger.data?.currency ?? 'UAH'
  const displayCurrency = ledger.data?.preferences?.displayCurrency ?? currency
  function rememberLanguage(value) {
    setBrowserLanguage(value)
    try { localStorage.setItem('pennywise-language', value) } catch { /* The current language stays in memory. */ }
  }
  return <LocaleProvider language={language} currency={currency} displayCurrency={displayCurrency} snapshot={rates.snapshot}>
    <Workspace key={ledger.key} ledger={ledger} rates={rates} language={language} rememberLanguage={rememberLanguage} displayCurrency={displayCurrency} />
  </LocaleProvider>
}

function Workspace({ ledger, rates, language, rememberLanguage, displayCurrency }) {
  const { t, visibleCurrency } = useFormat()
  const { data, user, loadError, refresh, save } = ledger
  const profileName = user ? data?.preferences?.name || user.displayName : ''
  const [page, setPage] = useState(getPage)
  const [month, setMonth] = useState(ledger.initialMonth)
  const [all, setAll] = useState(false)
  const [reportAccount, setReportAccount] = useState('')
  const [reportEnd, setReportEnd] = useState(null)
  const [form, setForm] = useState(null)
  const [profile, setProfile] = useState(false)
  const [reset, setReset] = useState(false)
  const [notification, setNotification] = useState('')
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('pennywise-theme') === 'dark' ? 'dark' : 'light' }
    catch { return 'light' }
  })

  useEffect(() => {
    const update = () => {
      setPage(getPage())
      window.scrollTo({ top: 0, left: 0 })
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#121621' : '#f5f7fb')
    try { localStorage.setItem('pennywise-theme', theme) } catch { /* Theme remains active for this tab. */ }
  }, [theme])

  useEffect(() => {
    document.documentElement.lang = language
    document.title = t(pages[page].title) + ' · Pennywise'
  }, [language, page, t])

  useEffect(() => {
    if (!notification) return
    const timer = setTimeout(() => setNotification(''), 4200)
    return () => clearTimeout(timer)
  }, [notification])

  const view = pages[page]
  const section = view.parent ?? page
  const rows = useMemo(() => data ? monthRows(data, month) : [], [data, month])
  const activeReportAccount = data?.accounts.some(item => item.id === reportAccount) ? reportAccount : ''
  const setPeriod = value => { setMonth(value); setAll(false); setReportEnd(null) }
  const selectReportMonth = value => { setReportEnd(reportEnd ?? month); setMonth(value); setAll(false) }
  const navigate = target => {
    if (page === target) window.scrollTo({ top: 0, left: 0 })
    else location.hash = target
  }
  const openForm = (type, item = null, kind = null) => setForm({ type, item, kind })

  function saved(type, deleted, item, draft) {
    setForm(null)
    if (!deleted && (type === 'transaction' || type === 'budget')) {
      const updatedMonth = (draft.date ?? draft.month).slice(0, 7)
      if (!all && month !== updatedMonth) setPeriod(updatedMonth)
    }
    setNotification(deleted ? 'Запись удалена' : item ? 'Изменения сохранены' : ({
      transaction: 'Операция добавлена', account: 'Счёт добавлен', budget: 'Бюджет создан',
    })[type])
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand-link" href="#overview" aria-label={t('Pennywise, обзор')}><Brand /></a>
      <nav className="desktop-nav" aria-label={t('Основная навигация')}>
        {primaryPages.map(id => <NavLink key={id} page={id} active={section === id} />)}
      </nav>
      <ProfileActions user={user} name={profileName} settingsActive={page === 'settings'} openProfile={() => setProfile(true)} />
    </aside>

    <div className="workspace">
      <main className="main-content" id="main-content">
        <div className="page-heading">
          <h1>{t(pages[section].title)}</h1>
          <ProfileActions user={user} name={profileName} settingsActive={page === 'settings'} openProfile={() => setProfile(true)} compact />
          <div className="page-tools">
            {view.period && <MonthPicker month={month} setMonth={setPeriod} />}
            {page === 'analytics' && data && <select className="analysis-account" aria-label={t('Счёт для аналитики')}
              value={activeReportAccount}
              onChange={event => setReportAccount(event.target.value)}>
              <option value="">{t('Все счета')}</option>
              {data.accounts.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>}
            {view.action && <button className="button primary page-action" disabled={!data} onClick={() => openForm(view.form)}>
              <Plus size={19} aria-hidden="true" />{t(view.action)}</button>}
          </div>
        </div>
        {!data && page !== 'rates' ? <section className="panel">
          {loadError ? <Empty icon={CircleAlert} title={t('Не удалось загрузить данные')} detail={t(loadError)}
            action={<button className="button secondary" onClick={refresh}>{t('Повторить')}</button>} />
            : <div className="loading" role="status"><LoaderCircle className="spinner" size={22} aria-hidden="true" />{t('Загрузка данных')}</div>}
        </section> : <div className="page-content" key={section}>
          {!['rates', 'settings'].includes(page) && displayCurrency !== visibleCurrency && <div className="fx-notice" role="status">
            {rates.loading ? t('Загружаем курсы валют') : t('Курс недоступен. Суммы показаны в {currency}.', { currency: visibleCurrency })}
          </div>}
          {!['rates', 'settings'].includes(page) && displayCurrency !== data.currency && displayCurrency === visibleCurrency
            && (rates.error || rates.snapshot?.stale) && <div className="fx-notice" role="status">{t('Используется последний доступный курс.')}</div>}
          {page === 'overview' && <Dashboard data={data} month={month} rows={rows} navigate={navigate} openForm={openForm} />}
          {section === 'transactions' && <Operations categoriesActive={page === 'categories'} data={data} month={month}
            rows={all ? data.transactions : rows} all={all} setAll={setAll} openForm={openForm} />}
          {page === 'accounts' && <Accounts data={data} openForm={openForm} />}
          {page === 'budgets' && <Budgets data={data} month={month} rows={rows} openForm={openForm} />}
          {page === 'analytics' && <Analytics data={data} month={month} historyMonth={reportEnd ?? month}
            setMonth={selectReportMonth} openForm={openForm} account={activeReportAccount} />}
          {page === 'rates' && <Rates rates={rates} currency={displayCurrency} />}
          {page === 'settings' && <Settings data={data} language={language} rememberLanguage={rememberLanguage}
            theme={theme} setTheme={setTheme} save={save} toast={setNotification}
            user={user} openProfile={() => setProfile(true)} onReset={() => setReset(true)} />}
        </div>}
      </main>
    </div>

    <nav className="mobile-nav" aria-label={t('Основная навигация')}>
      {primaryPages.map(id => <NavLink key={id} page={id} active={section === id} compact />)}
    </nav>

    {form && data && <Editor key={form.type + (form.item?.id ?? form.kind ?? '')} form={form} data={data} month={month} save={save}
      onSaved={saved} onClose={() => setForm(null)} openForm={openForm} />}
    {profile && <Profile user={user} name={profileName} close={() => setProfile(false)} />}
    {reset && <Dialog title={t('Сбросить демо-данные?')} onClose={() => setReset(false)}>
      <div className="dialog-body"><p>{t('Ваши изменения в демо будут заменены примерами.')}</p></div>
      <div className="dialog-footer"><div className="dialog-actions">
        <button className="button secondary" onClick={() => setReset(false)}>{t('Отмена')}</button>
        <button className="button danger" onClick={() => {
          try { setPeriod(ledger.resetDemo()); setNotification('Демо-данные восстановлены') }
          catch { setNotification('Не удалось сбросить данные') }
          setReset(false)
        }}>{t('Сбросить')}</button>
      </div></div>
    </Dialog>}
    {notification && <div className="toast" role="status"><Check size={18} aria-hidden="true" />{t(notification)}</div>}
  </div>
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
