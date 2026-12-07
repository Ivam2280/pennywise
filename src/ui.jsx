import { useFormat } from './locale.jsx'
import { useEffect, useRef } from 'react'
import {
  ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Banknote, BriefcaseBusiness, CarFront, Coffee,
  CreditCard, HeartPulse, House, Landmark, Laptop, PiggyBank, ShoppingBag, ShoppingBasket, Tag,
  CalendarDays, ChevronLeft, ChevronRight, X, Inbox, BookOpen, ChartNoAxesCombined, Coins, Dumbbell,
  Film, Fuel, Gamepad2, Gift, Music2, PawPrint, Pill, Plane, Shirt, Smartphone, Utensils, Wallet, Wrench, Zap,
  HandCoins, KeyRound, Medal, ReceiptText, Repeat2, RotateCcw, Shield, UsersRound,
} from 'lucide-react'
import { colors, shiftMonth } from './model.js'

const icons = {
  basket: ShoppingBasket, house: House, coffee: Coffee, car: CarFront, bag: ShoppingBag,
  heart: HeartPulse, briefcase: BriefcaseBusiness, laptop: Laptop, tag: Tag,
  card: CreditCard, cash: Banknote, savings: PiggyBank, bank: Landmark, transfer: ArrowLeftRight,
  expense: ArrowDownLeft, income: ArrowUpRight,
  utensils: Utensils, shirt: Shirt, pill: Pill, plane: Plane, fuel: Fuel, book: BookOpen, dumbbell: Dumbbell,
  music: Music2, film: Film, gamepad: Gamepad2, paw: PawPrint, gift: Gift, smartphone: Smartphone, bolt: Zap,
  wrench: Wrench, wallet: Wallet, coins: Coins, piggy: PiggyBank, chart: ChartNoAxesCombined,
  repeat: Repeat2, family: UsersRound, receipt: ReceiptText, shield: Shield,
  medal: Medal, refund: RotateCcw, benefits: HandCoins, key: KeyRound,
}

export function CategoryIcon({ item, size = 18 }) {
  const Icon = icons[item?.icon ?? item?.type ?? item?.kind] ?? Tag
  return <span className="category-icon" style={{ '--category': colors[item?.color] ?? colors.slate }}>
    <Icon size={size} strokeWidth={1.85} aria-hidden="true" />
  </span>
}

export function BalanceCard({ label, amount, currency, detail }) {
  const { money } = useFormat()
  return <section className="balance-panel" aria-label={label}>
    <span className="balance-decoration" aria-hidden="true"><i /><i /><i /></span>
    <span className="metric-label">
      <span className="metric-icon"><Wallet size={18} aria-hidden="true" /></span>
      <span>{label}</span>
    </span>
    <strong className="balance-value">{money(amount, currency)}</strong>
    {detail && <span className="balance-caption">{detail}</span>}
  </section>
}

export function Brand() {
  return <span className="brand"><span className="brand-icon" aria-hidden="true"><i /><i /><i /></span>Pennywise<span className="brand-period">.</span></span>
}

export function IconButton({ icon: Icon, label, className = '', ...props }) {
  return <button type="button" className={'icon-button ' + className} aria-label={label} title={label} {...props}>
    <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
  </button>
}

export function MonthPicker({ month, setMonth }) {
  const { t, monthLabel } = useFormat()
  return <div className="month-control" aria-label={t('Отчётный период')}>
    <IconButton icon={ChevronLeft} label={t('Предыдущий месяц')} onClick={() => setMonth(shiftMonth(month, -1))} disabled={month === '1000-01'} />
    <label className="month-label">
      <CalendarDays size={16} aria-hidden="true" />
      <span>{monthLabel(month)}</span>
      <input type="month" aria-label={t('Месяц отчёта')} value={month} min="1000-01" max="9999-12" onChange={event => {
        if (/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(event.target.value)) setMonth(event.target.value)
      }} />
    </label>
    <IconButton icon={ChevronRight} label={t('Следующий месяц')} onClick={() => setMonth(shiftMonth(month, 1))} disabled={month === '9999-12'} />
  </div>
}

export function Empty({ title, detail, action, icon: Icon = Inbox }) {
  return <div className="empty">
    <span className="empty-icon"><Icon size={21} aria-hidden="true" /></span>
    <strong>{title}</strong>
    {detail && <p>{detail}</p>}
    {action}
  </div>
}

export function Dialog({ title, onClose, children, busy = false }) {
  const { t } = useFormat()
  const ref = useRef(null)
  useEffect(() => {
    const element = ref.current
    element.showModal()
    return () => element.close()
  }, [])
  return <dialog ref={ref} className="dialog" aria-labelledby="dialog-title" onCancel={event => {
    event.preventDefault()
    if (!busy) onClose()
  }} onClick={event => {
    if (!busy && event.target === event.currentTarget) {
      const bounds = event.currentTarget.getBoundingClientRect()
      if (event.clientX < bounds.left || event.clientX > bounds.right
        || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose()
    }
  }}>
    <div className="dialog-header"><h2 id="dialog-title">{title}</h2>
      <IconButton icon={X} label={t('Закрыть')} disabled={busy} onClick={onClose} />
    </div>
    {children}
  </dialog>
}
