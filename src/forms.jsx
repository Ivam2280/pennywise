import { useFormat } from './locale.jsx'
import { cloneElement, useId, useState } from 'react'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, LoaderCircle, Trash2 } from 'lucide-react'
import { accountNames, categoryIconNames, colors, dateKey, isDefaultCategory, kindNames, toMinor } from './model.js'
import { CategoryIcon, Dialog } from './ui.jsx'

const definitions = {
  transaction: { title: 'Операция', newTitle: 'Новая операция', collection: 'transactions' },
  account: { title: 'Счёт', newTitle: 'Новый счёт', collection: 'accounts' },
  budget: { title: 'Бюджет', newTitle: 'Новый бюджет', collection: 'budgets' },
  category: { title: 'Категория', collection: 'categories' },
}

function draftFor(type, item, data, month, preset) {
  const today = dateKey()
  const values = {
    transaction: {
      kind: preset ?? 'expense', title: '', amount: '', date: today.startsWith(month) ? today : month + '-01',
      accountId: data.accounts[0]?.id ?? '', toId: data.accounts[1]?.id ?? '', categoryId: '', note: '',
    },
    account: { name: '', type: 'card', opening: '0', color: 'blue' },
    budget: { month, categoryId: '', limit: '' },
  }
  return { ...values[type], ...item, ...(item && Object.fromEntries(
    ['opening', 'amount', 'limit'].filter(key => key in item).map(key => [key, String(item[key] / 100)]),
  )) }
}

function Field({ label, children }) {
  const id = useId()
  return <div className="field"><label htmlFor={id}>{label}</label>{cloneElement(children, { id })}</div>
}

function ColorPicker({ value, onChange }) {
  const { t } = useFormat()
  const colorNames = {
    blue: 'Синий', indigo: 'Индиго', mint: 'Мятный', amber: 'Янтарный',
    lavender: 'Сиреневый', coral: 'Коралловый', teal: 'Бирюзовый', slate: 'Серый',
  }
  return <fieldset className="color-picker"><legend>{t('Цвет')}</legend>
    <div>{Object.keys(colors).map(color => <button type="button" key={color} className="color-option"
      style={{ '--option': colors[color] }} aria-label={t(colorNames[color])} aria-pressed={value === color}
      onClick={() => onChange(color)} />)}</div>
  </fieldset>
}

function CategoryIconPicker({ value, color, onChange }) {
  const { t } = useFormat()
  return <fieldset className="category-icon-picker">
    <legend>{t('Значок')} <span>{t(categoryIconNames[value])}</span></legend>
    <div className="category-icon-options">
      {Object.entries(categoryIconNames).map(([icon, label]) => <button type="button" key={icon}
        aria-label={t(label)} title={t(label)} aria-pressed={value === icon} onClick={() => onChange(icon)}>
        <CategoryIcon item={{ icon, color: value === icon ? color : 'slate' }} size={19} />
      </button>)}
    </div>
  </fieldset>
}

const moneyInput = { inputMode: 'decimal', maxLength: 22, placeholder: '0,00', required: true }
const typeIcons = { expense: ArrowUpRight, income: ArrowDownLeft, transfer: ArrowLeftRight }

export function Editor({ form, data, month, save, onClose, onSaved, openForm }) {
  const { t, categoryName } = useFormat()
  const { type, item } = form
  const [draft, setDraft] = useState(() => draftFor(type, item, data, month, form.kind))
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const definition = definitions[type]
  const title = type === 'category' && item ? categoryName(item) : t(item ? definition.title : definition.newTitle ?? definition.title)
  const transfer = draft.kind === 'transfer'
  const availableCategories = data.categories.filter(category => isDefaultCategory(category.id) || category.id === item?.categoryId)
  const kindCategories = availableCategories.filter(category => category.kind === draft.kind)
  const budgetCategories = availableCategories.filter(category => category.kind === 'expense'
    && !data.budgets.some(budget => budget.categoryId === category.id && budget.month === draft.month && budget.id !== item?.id))
  const eligibleCategories = type === 'budget' ? budgetCategories : kindCategories
  const categoryId = eligibleCategories.some(row => row.id === draft.categoryId)
    ? draft.categoryId : eligibleCategories[0]?.id ?? ''
  const destinations = data.accounts.filter(account => account.id !== draft.accountId)
  const toId = destinations.some(row => row.id === draft.toId) ? draft.toId : destinations[0]?.id ?? ''
  const set = (key, value) => { setDraft(current => ({ ...current, [key]: value })); setError('') }
  const bind = (key, value = draft[key]) => ({ value, onChange: event => set(key, event.target.value) })
  const blocked = type === 'transaction' && (data.accounts.length === 0 || (transfer && !toId) || (!transfer && !categoryId))
    || type === 'budget' && !categoryId
    || type === 'category' && !isDefaultCategory(item?.id)

  function removeError() {
    if (type === 'account' && data.transactions.some(row => row.accountId === item.id || row.toId === item.id)) {
      return 'На этом счёте есть операции. Перенесите или удалите их перед удалением счёта.'
    }
    return ''
  }

  async function apply(remove = false) {
    setError('')
    const list = data[definition.collection]
    let next
    if (remove) {
      const reason = removeError()
      if (reason) { setError(reason); setConfirm(false); return }
      next = list.filter(row => row.id !== item.id)
    } else {
      const row = { ...draft, id: item?.id ?? crypto.randomUUID() }
      const amountKey = { transaction: 'amount', account: 'opening', budget: 'limit' }[type]
      if (amountKey) {
        const amount = toMinor(draft[amountKey])
        if (amount === null || (type !== 'account' && amount <= 0)) {
          setError('Введите корректную сумму с точностью до двух знаков.')
          return
        }
        row[amountKey] = amount
      }
      if (type === 'transaction' && transfer) row.toId = toId
      else if (type === 'transaction' || type === 'budget') row.categoryId = categoryId
      next = item ? list.map(old => old.id === item.id ? row : old) : [...list, row]
    }

    setPending(true)
    try {
      await save({ ...data, [definition.collection]: next })
      onSaved(type, remove, item, draft)
    } catch (reason) {
      setError(reason.message)
    } finally {
      setPending(false)
    }
  }

  return <Dialog title={title} onClose={onClose} busy={pending}>
    <form onSubmit={event => { event.preventDefault(); if (!blocked && !pending) apply() }}>
      <div className="dialog-body">
        {confirm ? <p className="confirmation">{t('Удалить запись? Это действие нельзя отменить.')}</p> : <>
          {type === 'transaction' && <>
            <div className="segmented form-segments" aria-label={t('Тип операции')}>
              {Object.keys(kindNames).map(kind => {
                const Icon = typeIcons[kind]
                return <button type="button" key={kind} aria-pressed={draft.kind === kind} onClick={() => set('kind', kind)}>
                  <Icon size={16} aria-hidden="true" />{t(kindNames[kind])}
                </button>
              })}
            </div>
            {data.accounts.length === 0 ? <div className="inline-notice">
              <p>{t('Добавьте счёт для первой операции.')}</p><button type="button" className="button secondary" onClick={() => openForm('account')}>{t('Добавить счёт')}</button>
            </div> : <>
              <Field label={t('Название')}><input {...bind('title')} maxLength={80} placeholder={transfer ? t('Например, в накопления') : t('Например, покупка продуктов')} required /></Field>
              <div className="field-grid">
                <Field label={t('Сумма, {currency}', { currency: data.currency })}><input {...moneyInput} {...bind('amount')} /></Field>
                <Field label={t('Дата')}><input type="date" {...bind('date')} min="1000-01-01" max="9999-12-31" required /></Field>
              </div>
              <div className="field-grid">
                <Field label={transfer ? t('Со счёта') : t('Счёт')}><select {...bind('accountId')} required>
                  {data.accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}
                </select></Field>
                {transfer
                  ? <Field label={t('На счёт')}><select {...bind('toId', toId)} required>
                    {!toId && <option value="">{t('Добавьте второй счёт')}</option>}
                    {destinations.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}
                  </select></Field>
                  : <Field label={t('Категория')}><select {...bind('categoryId', categoryId)} required>
                    {!categoryId && <option value="">{t('Нет категорий')}</option>}
                    {kindCategories.map(category => <option key={category.id} value={category.id}>{categoryName(category)}</option>)}
                  </select></Field>}
              </div>
              <Field label={t('Заметка')}><textarea {...bind('note')} maxLength={400} rows={2} placeholder={t('Необязательно')} /></Field>
            </>}
          </>}
          {type === 'account' && <>
            <Field label={t('Название')}><input {...bind('name')} maxLength={80} placeholder={t('Например, основная карта')} required /></Field>
            <Field label={t('Тип счёта')}><select {...bind('type')}>{Object.entries(accountNames).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></Field>
            <Field label={t('Начальный остаток, {currency}', { currency: data.currency })}><input {...moneyInput} {...bind('opening')} /></Field>
            <ColorPicker value={draft.color} onChange={color => set('color', color)} />
          </>}
          {type === 'budget' && <>
            <Field label={t('Месяц')}><input type="month" min="1000-01" max="9999-12" {...bind('month')} required /></Field>
            <Field label={t('Категория')}><select {...bind('categoryId', categoryId)} required>
              {!categoryId && <option value="">{t('Нет доступных категорий')}</option>}
              {budgetCategories.map(category => <option key={category.id} value={category.id}>{categoryName(category)}</option>)}
            </select></Field>
            <Field label={t('Лимит расходов, {currency}', { currency: data.currency })}><input {...moneyInput} {...bind('limit')} /></Field>
          </>}
          {type === 'category' && item && <>
            <ColorPicker value={draft.color} onChange={color => set('color', color)} />
            <CategoryIconPicker value={draft.icon} color={draft.color} onChange={icon => set('icon', icon)} />
          </>}
        </>}
        {error && <p className="form-error" role="alert">{t(error)}</p>}
      </div>
      <div className="dialog-footer">
        {!confirm && item && type !== 'category' && <button type="button" className="delete-button" disabled={pending} onClick={() => {
          const reason = removeError()
          if (reason) setError(reason)
          else { setError(''); setConfirm(true) }
        }}><Trash2 size={16} aria-hidden="true" />{t('Удалить')}</button>}
        <div className="dialog-actions">
          <button type="button" className="button secondary" disabled={pending} onClick={() => confirm ? setConfirm(false) : onClose()}>{t('Отмена')}</button>
          {confirm
            ? <button type="button" className="button danger" disabled={pending} onClick={() => apply(true)}>{t('Удалить')}</button>
            : <button type="submit" className="button primary" disabled={blocked || pending}>
              {pending && <LoaderCircle className="spinner" size={16} aria-hidden="true" />}{t('Сохранить')}</button>}
        </div>
      </div>
    </form>
  </Dialog>
}
