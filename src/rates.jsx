import { useState } from 'react'
import { CircleAlert, RotateCw } from 'lucide-react'
import { exchangePair, exchangeSources } from './exchange.js'
import { useFormat } from './locale.jsx'
import { currencies, toMinor } from './model.js'
import { Empty } from './ui.jsx'

export function CurrencyOptions({ includeLedger = false }) {
  const { t, currencyName } = useFormat()
  return <>
    {includeLedger && <option value="">{t('Валюта учёта')}</option>}
    {currencies.map(code => <option key={code} value={code}>{code} · {currencyName(code)}</option>)}
  </>
}

function Converter({ snapshot, base, quote, setQuote }) {
  const { t, moneyIn } = useFormat()
  const [amount, setAmount] = useState('100')
  const sourceAmount = toMinor(amount)
  const pair = exchangePair(snapshot, base, quote)
  const result = pair && sourceAmount !== null && sourceAmount >= 0 ? Math.round(sourceAmount * pair.factor) : null
  return <section className="panel rate-converter">
    <div className="panel-heading"><h2>{t('Конвертер валют')}</h2></div>
    <div className="converter-body">
      <label className="field"><span>{t('Сумма, {currency}', { currency: base })}</span>
        <input type="text" inputMode="decimal" maxLength={22} value={amount} onChange={event => setAmount(event.target.value)} /></label>
      <label className="field"><span>{t('В какую валюту')}</span>
        <select value={quote} onChange={event => setQuote(event.target.value)}><CurrencyOptions /></select></label>
      <output className="converter-output" aria-live="polite">
        <span>{t('Результат')}</span><strong>{result === null ? '—' : moneyIn(result, quote)}</strong>
      </output>
    </div>
  </section>
}

export function Rates({ rates, currency }) {
  const { t, currencyName, dateLabel, number, language } = useFormat()
  const [base, setBase] = useState(currency)
  const [quote, setQuote] = useState(currency === 'USD' ? 'EUR' : 'USD')
  const { snapshot, loading, error, refresh } = rates
  const status = error || snapshot?.stale ? t('Показаны последние доступные курсы.') : t('Курсы обновляются автоматически.')
  const updated = snapshot ? new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(snapshot.fetchedAt) : null
  return <div className="rates-layout">
    <section className="panel rate-table-panel">
      <div className="panel-heading">
        <h2>{t('Справочные курсы')}</h2>
        <div className="rate-tools">
          <label className="rate-select"><span>{t('Базовая валюта')}</span>
            <select value={base} onChange={event => setBase(event.target.value)}><CurrencyOptions /></select></label>
          <button type="button" className="button secondary" onClick={refresh} disabled={loading}>
            <RotateCw size={16} className={loading ? 'spinner' : undefined} aria-hidden="true" />{t('Обновить')}</button>
        </div>
      </div>
      {snapshot ? <>
        <table className="rates-table">
          <thead><tr><th scope="col">{t('Валюта')}</th><th scope="col">{t('Курс в {currency}', { currency: base })}</th>
            <th scope="col" className="rate-date-col">{t('Дата курса')}</th><th scope="col">{t('Источник')}</th></tr></thead>
          <tbody>{currencies.filter(code => code !== base).map(code => {
            const pair = exchangePair(snapshot, code, base)
            return <tr key={code}>
              <th scope="row"><strong>{code}</strong><span>{currencyName(code)}</span>
                {pair && <small className="rate-mobile-date">{dateLabel(pair.date, true)}</small>}</th>
              <td className="rate-value">{pair ? number(pair.factor) : '—'}</td>
              <td className="rate-date-col">{pair ? dateLabel(pair.date, true) : '—'}</td>
              <td className="rate-source">{pair?.sources.map(source => <a key={source}
                href={exchangeSources[source].url} target="_blank" rel="noreferrer">{t(exchangeSources[source].name)}</a>) ?? '—'}</td>
            </tr>
          })}</tbody>
        </table>
        <div className="rate-status" role="status">{status} {t('Получено {date}', { date: updated })}</div>
      </> : loading ? <div className="loading" role="status">{t('Загружаем курсы валют')}</div>
        : <Empty title={t('Курсы пока недоступны.')} icon={CircleAlert} />}
    </section>
    <Converter snapshot={snapshot} base={base} quote={quote} setQuote={setQuote} />
  </div>
}
