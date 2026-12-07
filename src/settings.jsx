import { useState } from 'react'
import { Check, Coins, Download, HardDrive, LogIn, LogOut, RotateCcw, SlidersHorizontal, UserRound } from 'lucide-react'
import { currencyLocked, languages } from './model.js'
import { useFormat } from './locale.jsx'
import { CurrencyOptions } from './rates.jsx'
import { exportCsv } from './pages.jsx'

function SettingsGroup({ id, title, icon: Icon, children }) {
  return <section className="panel settings-group" aria-labelledby={id}>
    <header className="settings-group-heading">
      <span className="settings-group-icon"><Icon size={18} strokeWidth={1.85} aria-hidden="true" /></span>
      <h2 id={id}>{title}</h2>
    </header>
    <div className="settings-group-content">{children}</div>
  </section>
}

function AccountSettings({ user, name, busy, saveName, openProfile }) {
  const { t } = useFormat()
  const [draft, setDraft] = useState(name)
  const displayName = name || user?.displayName || t('Мой аккаунт')
  return <SettingsGroup id="account-settings" title={t('Аккаунт')} icon={UserRound}>
    <div className="settings-identity">
      <strong>{user ? displayName : t('Демо-режим')}</strong>
      <p>{user ? user.email : t('Изменения хранятся в этом браузере.')}</p>
      <button type="button" className={user ? 'button secondary' : 'button primary'} onClick={openProfile}>
        {user ? <LogOut size={16} aria-hidden="true" /> : <LogIn size={16} aria-hidden="true" />}
        {user ? t('Управление') : t('Войти в аккаунт')}
      </button>
    </div>
    {user && <form className="settings-field" onSubmit={event => {
      event.preventDefault()
      const next = draft.trim()
      if (!busy && next !== name) saveName(next)
    }}>
      <label htmlFor="profile-name">{t('Имя в Pennywise')}</label>
      <div className="settings-name-field">
        <input id="profile-name" value={draft} maxLength={60} placeholder={user.displayName ?? ''}
          onChange={event => setDraft(event.target.value)} autoComplete="nickname" />
        <button className="button secondary" disabled={busy || draft.trim() === name}>{t('Сохранить')}</button>
      </div>
    </form>}
  </SettingsGroup>
}

function AppearanceSettings({ language, changeLanguage, theme, setTheme, pending }) {
  const { t } = useFormat()
  return <SettingsGroup id="appearance-settings" title={t('Интерфейс')} icon={SlidersHorizontal}>
    <div className="settings-field">
      <span id="settings-theme-label">{t('Внешний вид')}</span>
      <div className="settings-theme-options" role="group" aria-labelledby="settings-theme-label">
        {Object.entries({ light: 'Светлый', dark: 'Тёмный' }).map(([id, label]) => <button type="button"
          className="settings-theme-option" key={id} aria-pressed={theme === id} onClick={() => setTheme(id)}>
          <span className="settings-theme-preview" data-preview={id} aria-hidden="true" />
          {t(label)}
          {theme === id && <Check size={15} aria-hidden="true" />}
        </button>)}
      </div>
    </div>
    <div className="settings-field">
      <span id="settings-language-label">{t('Язык интерфейса')}</span>
      <div className="segmented settings-language" role="group" aria-labelledby="settings-language-label">
        {Object.entries(languages).map(([code, label]) => <button type="button" key={code} lang={code} disabled={pending}
          aria-pressed={language === code} onClick={() => changeLanguage(code)}>{label}</button>)}
      </div>
    </div>
  </SettingsGroup>
}

export function Settings({ data, language, rememberLanguage, theme, setTheme, save, toast, user, openProfile, onReset }) {
  const { t, categoryName, operationCount } = useFormat()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const locked = currencyLocked(data)
  const preferences = data.preferences ?? {}

  async function persist(changes, onSaved) {
    setError('')
    setPending(true)
    try {
      await save({ ...data, ...changes })
      onSaved?.()
      toast('Изменения сохранены')
    } catch (reason) {
      setError(reason.message)
    } finally {
      setPending(false)
    }
  }

  const savePreference = (key, value, onSaved) => persist({ preferences: { ...preferences, [key]: value } }, onSaved)
  return <div className="preferences-layout">
    <AccountSettings user={user} name={preferences.name ?? ''} busy={pending}
      saveName={value => savePreference('name', value)} openProfile={openProfile} />
    <AppearanceSettings language={language} theme={theme} setTheme={setTheme} pending={pending}
      changeLanguage={value => {
        if (value !== language) savePreference('language', value, () => rememberLanguage(value))
      }} />
    <SettingsGroup id="currency-settings" title={t('Валюты')} icon={Coins}>
      <div className="settings-currency-fields">
        <div className="settings-field">
          <label htmlFor="display-currency">{t('Валюта отображения')}</label>
          <select id="display-currency" aria-describedby="display-currency-detail" value={preferences.displayCurrency ?? ''} disabled={pending}
            onChange={event => savePreference('displayCurrency', event.target.value || null)}><CurrencyOptions includeLedger /></select>
          <p id="display-currency-detail">{t('Суммы на экране пересчитываются по справочному курсу.')}</p>
        </div>
        <div className="settings-field">
          <label htmlFor="ledger-currency">{t('Валюта учёта')}</label>
          <select id="ledger-currency" aria-describedby="ledger-currency-detail" value={data.currency} disabled={locked || pending}
            onChange={event => persist({ currency: event.target.value })}><CurrencyOptions /></select>
          <p id="ledger-currency-detail">{locked ? t('В этой валюте записаны операции, счета и бюджеты.') : t('В этой валюте вводятся суммы операций и бюджетов.')}</p>
        </div>
      </div>
    </SettingsGroup>
    <SettingsGroup id="data-settings" title={t('Данные')} icon={HardDrive}>
      <div className="settings-data-action">
        <div><strong>{t('Экспорт операций')}</strong><p>{operationCount(data.transactions.length)}</p></div>
        <button type="button" className="button secondary" disabled={!data.transactions.length}
          onClick={() => exportCsv(data, data.transactions, 'all', { t, categoryName, language })}>
          <Download size={16} aria-hidden="true" />{t('Скачать CSV')}
        </button>
      </div>
      {!user && <div className="settings-data-action">
        <strong>{t('Демо-данные')}</strong>
        <button type="button" className="button secondary" onClick={onReset}><RotateCcw size={16} aria-hidden="true" />{t('Сбросить')}</button>
      </div>}
    </SettingsGroup>
    {error && <p className="form-error" role="alert">{t(error)}</p>}
  </div>
}
