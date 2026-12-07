import { useFormat } from './locale.jsx'
import { ArrowLeftRight, Pencil, Wallet } from 'lucide-react'
import { accountNames, balances, colors } from './model.js'
import { CategoryIcon, Empty } from './ui.jsx'

function BalanceDistribution({ accounts, available, currency }) {
  const { t, money, percent } = useFormat()
  const positives = accounts.filter(account => account.balance > 0).sort((a, b) => b.balance - a.balance)
  const displayed = positives.length <= 4 ? positives : [
    ...positives.slice(0, 3),
    {
      id: '',
      name: t('Остальные счета'),
      color: 'slate',
      balance: positives.slice(3).reduce((total, account) => total + account.balance, 0),
    },
  ]

  return <div className="account-distribution">
    <h3>{t('Распределение средств')}</h3>
    <div className="account-distribution-bar" aria-hidden="true">
      {displayed.map(account => <span key={account.id}
        style={{ flexGrow: account.balance / available, background: colors[account.color] }}
        title={account.name + ' · ' + money(account.balance, currency)} />)}
    </div>
    <ul className="account-distribution-list">
      {displayed.map(account => <li key={account.id} title={account.name + ' · ' + money(account.balance, currency)}>
        <i style={{ background: colors[account.color] }} aria-hidden="true" />
        <span>{account.name}</span>
        <b>{percent(account.balance / available)}</b>
      </li>)}
    </ul>
  </div>
}

function AccountsSummary({ accounts, currency }) {
  const { t, money, accountCount } = useFormat()
  const total = accounts.reduce((sum, account) => sum + account.balance, 0)
  const available = accounts.reduce((sum, account) => sum + Math.max(0, account.balance), 0)
  const liabilities = available - total
  const showDistribution = accounts.some(account => account.balance > 0 && account.balance < available)

  return <section className="panel accounts-summary" aria-labelledby="accounts-summary-title">
    <div className="accounts-summary-main">
      <h2 id="accounts-summary-title">{t('Общий баланс')}</h2>
      <strong className={total < 0 ? 'amount-expense' : ''}>{money(total, currency)}</strong>
      <div className="accounts-summary-detail">
        <span>{accountCount(accounts.length)}</span>
        {liabilities > 0 && <span>{t('Отрицательные остатки')} <b className="amount-expense">{money(-liabilities, currency)}</b></span>}
      </div>
    </div>
    {showDistribution && <BalanceDistribution accounts={accounts} available={available} currency={currency} />}
  </section>
}

function AccountCard({ account, currency, onEdit }) {
  const { t, money } = useFormat()
  const type = accountNames[account.type]
  return <button type="button" className="panel account-card" onClick={onEdit}
    style={{ '--account-accent': colors[account.color] }}>
    <span className="account-card-header">
      <CategoryIcon item={account} size={19} />
      <span className="account-card-title">
        <strong>{account.name}</strong>
        {account.name !== type && <small>{t(type)}</small>}
      </span>
      <Pencil size={15} className="account-edit" aria-hidden="true" />
    </span>
    <strong className={'account-card-value' + (account.balance < 0 ? ' amount-expense' : '')}>{money(account.balance, currency)}</strong>
  </button>
}

export function Accounts({ data, openForm }) {
  const { t } = useFormat()
  const result = balances(data)
  const accounts = data.accounts.map(account => ({ ...account, balance: result.get(account.id) }))
  return <div className="accounts-layout">
    <AccountsSummary accounts={accounts} currency={data.currency} />
    {accounts.length ? <section aria-labelledby="account-list-title">
      <div className="accounts-heading">
        <h2 id="account-list-title">{t('Мои счета')}</h2>
        {accounts.length > 1 && <button type="button" className="button secondary"
          onClick={() => openForm('transaction', null, 'transfer')}>
          <ArrowLeftRight size={16} aria-hidden="true" />{t('Перевести')} </button>}
      </div>
      <div className="account-cards">
        {accounts.map(account => <AccountCard key={account.id} account={account} currency={data.currency}
          onEdit={() => openForm('account', account)} />)}
      </div>
    </section> : <div className="panel">
      <Empty title={t('Добавьте первый счёт')} detail={t('Укажите начальный остаток, чтобы отслеживать баланс.')} icon={Wallet} />
    </div>}
  </div>
}
