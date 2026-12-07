import { useFormat } from './locale.jsx'
import { useMemo, useState } from 'react'
import { CalendarDays, ChartBar, ChartNoAxesCombined, ChartPie } from 'lucide-react'
import { cumulativeFlow, dailyAnalytics } from './analytics-model.js'
import { Empty } from './ui.jsx'
import { useCanvas } from './charts.jsx'
import { colors, timeInMonth } from './model.js'

const measures = { net: 'Чистый поток', expense: 'Расходы', income: 'Доходы' }
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

function scaleFor(values) {
  const min = Math.min(0, ...values)
  const max = Math.max(100, ...values)
  const raw = (max - min) / 4
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 2.5, 5, 10].find(value => raw / power <= value) ?? 10) * power
  const low = Math.floor(min / step) * step
  const high = Math.ceil(max / step) * step
  const marks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, index) => high - index * step)
  return { low, high, marks }
}

const margins = { left: 51, right: 16, top: 13, bottom: 26 }

function FlowPlot({ current, previous, currency, kind }) {
  const { t, money, dateLabel, shortMonth, compactMoney } = useFormat()
  const [day, setDay] = useState(null)
  const plot = useMemo(() => {
    const days = dailyAnalytics(current)
    const priorDays = dailyAnalytics(previous)
    return {
      days, priorDays,
      main: cumulativeFlow(days, kind, current.end),
      comparison: priorDays.length ? cumulativeFlow(priorDays, kind, previous.end) : [],
    }
  }, [current, previous, kind])
  const hasComparison = previous.rows.length > 0
  const dayCount = Math.max(plot.days.length, hasComparison ? plot.priorDays.length : 0)
  const selected = day === null ? null : Math.min(day, Math.max(plot.main.length - 1, hasComparison ? plot.comparison.length - 1 : 0))
  const scale = scaleFor(plot.main.concat(hasComparison ? plot.comparison : []))
  const canvas = useCanvas((ctx, width, height, style) => {
    const { left, right, top, bottom } = margins
    const x = index => left + (width - left - right) * index / dayCount
    const y = amount => top + (height - top - bottom) * (scale.high - amount) / (scale.high - scale.low)
    const muted = style.getPropertyValue('--muted').trim()
    const grid = style.getPropertyValue('--line-strong').trim()
    const line = style.getPropertyValue('--report-' + kind).trim()
    const comparisonLine = style.getPropertyValue('--report-prior').trim()
    ctx.font = '11px Manrope Variable, sans-serif'
    ctx.textBaseline = 'middle'
    for (const mark of scale.marks) {
      ctx.beginPath()
      ctx.setLineDash(mark ? [3, 4] : [])
      ctx.strokeStyle = grid
      ctx.moveTo(x(0), y(mark))
      ctx.lineTo(x(dayCount), y(mark))
      ctx.stroke()
      ctx.fillStyle = muted
      ctx.textAlign = 'right'
      ctx.fillText(compactMoney(mark, currency), left - 9, y(mark))
    }
    ctx.setLineDash([])
    ctx.textAlign = 'center'
    const labels = width > 460 ? [1, 5, 10, 15, 20, 25] : [1, 8, 15, 22]
    for (const label of [...labels, dayCount]) ctx.fillText(label, x(label), height - 11)

    function path(values) {
      ctx.moveTo(x(0), y(values[0]))
      for (let index = 1; index < values.length; index += 1) {
        ctx.lineTo(x(index), y(values[index]))
      }
    }
    const zero = y(0)
    const end = x(plot.main.length - 1)
    ctx.beginPath()
    path(plot.main)
    ctx.lineTo(end, zero)
    ctx.lineTo(x(0), zero)
    ctx.closePath()
    const wash = ctx.createLinearGradient(0, top, 0, height - bottom)
    wash.addColorStop(0, line + '29')
    wash.addColorStop(1, line + '07')
    ctx.fillStyle = wash
    ctx.fill()

    if (hasComparison) {
      ctx.beginPath()
      path(plot.comparison)
      ctx.setLineDash([5, 5])
      ctx.strokeStyle = comparisonLine
      ctx.lineWidth = 1.8
      ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.beginPath()
    path(plot.main)
    ctx.strokeStyle = line
    ctx.lineWidth = 2.4
    ctx.lineJoin = 'round'
    ctx.stroke()

    if (selected) {
      ctx.beginPath()
      ctx.moveTo(x(selected), top)
      ctx.lineTo(x(selected), height - bottom)
      ctx.strokeStyle = muted
      ctx.lineWidth = 1
      ctx.setLineDash([3, 4])
      ctx.stroke()
      ctx.setLineDash([])
      for (const [values, color] of [[plot.main, line], ...(hasComparison ? [[plot.comparison, comparisonLine]] : [])]) {
        if (values[selected] === undefined) continue
        ctx.beginPath()
        ctx.arc(x(selected), y(values[selected]), 4, 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.fill()
        ctx.strokeStyle = style.getPropertyValue('--surface').trim()
        ctx.lineWidth = 2
        ctx.stroke()
      }
    }
  }, [plot, dayCount, selected, scale.high, scale.low, kind, hasComparison, compactMoney, currency])

  return <div className="report-flow-plot">
    <canvas ref={canvas} role="img" tabIndex={0} aria-label={t('{measure} накопительно по дням. Стрелки влево и вправо меняют день.', { measure: t(measures[kind]) })}
      onPointerMove={event => {
        const rect = event.currentTarget.getBoundingClientRect()
        setDay(Math.max(1, Math.round((event.clientX - rect.left - margins.left) / (rect.width - margins.left - margins.right) * dayCount)))
      }}
      onPointerLeave={() => setDay(null)} onBlur={() => setDay(null)}
      onKeyDown={event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        event.preventDefault()
        setDay(Math.max(1, (selected ?? 0) + (event.key === 'ArrowRight' ? 1 : -1)))
      }} />
    {selected > 0 && <div className="report-tooltip" role="status" style={{ '--hover-position': selected / dayCount }}>
      <strong>{dateLabel((plot.days[selected - 1] ?? plot.priorDays[selected - 1]).date)}</strong>
      <span>{shortMonth(timeInMonth(current.month))} <b>{plot.main[selected] === undefined ? '—' : money(plot.main[selected], currency)}</b></span>
      {hasComparison && <span>{shortMonth(timeInMonth(previous.month))} <b>{plot.comparison[selected] === undefined ? '—' : money(plot.comparison[selected], currency)}</b></span>}
    </div>}
  </div>
}

export function CumulativeChart({ current, previous, currency }) {
  const { t, monthLabel } = useFormat()
  const [kind, setKind] = useState('net')
  return <section className="panel report-flow">
    <div className="panel-heading report-chart-heading">
      <div><h2>{t('Динамика по дням')}</h2><p className="report-note">{t('Накопительно с начала месяца')}</p></div>
      <div className="segmented report-controls" aria-label={t('Показатель динамики')}>
        {Object.entries(measures).map(([value, label]) => <button key={value} type="button"
          aria-pressed={kind === value} onClick={() => setKind(value)}>{t(label)}</button>)}
      </div>
    </div>
    {current.rows.length || previous.rows.length ? <>
      <div className="report-chart-legend">
        <span><i className={'report-flow-key report-key-' + kind} />{monthLabel(current.month)}</span>
        {previous.rows.length > 0 && <span><i className="report-prior-key" />{monthLabel(previous.month)}</span>}
      </div>
      <FlowPlot key={kind + current.month} current={current} previous={previous} currency={currency} kind={kind} />
    </> : <Empty title={t('За эти месяцы нет операций')} icon={ChartNoAxesCombined} />}
  </section>
}

const ringColors = ['#526bec', '#4c9b9f', '#a889dc', '#dd9b4d', '#d97789', '#6d8bbf']

export function AllocationChart({ list, period, currency, openCategory, kind, setKind }) {
  const { t, money, percent, categoryName } = useFormat()
  const [activeId, setActive] = useState(null)
  const [segmentOpen, setSegmentOpen] = useState(false)
  const total = period[kind]
  const live = list.filter(item => item.amount)
  const rest = live.slice(5)
  const grouped = rest.length > 1 ? [...live.slice(0, 5), {
    id: '', name: t('Остальные категории'), amount: rest.reduce((sum, item) => sum + item.amount, 0),
  }] : live
  const items = grouped.map((item, index) => ({ ...item, fill: ringColors[index] }))
  const active = items.find(item => item.id === activeId)
  const segments = items.map((item, index) => {
    const before = items.slice(0, index).reduce((sum, value) => sum + value.amount, 0) / total * 100
    const till = before + item.amount / total * 100
    const gap = items.length === 1 ? 0 : Math.min((till - before) / 4, 0.34)
    const fill = active && item.id !== activeId ? item.fill + '55' : item.fill
    return 'var(--surface) ' + before + '% ' + (before + gap) + '%, ' + fill + ' ' + (before + gap) + '% ' + till + '%'
  }).join(', ')
  return <section className="panel report-allocation">
    <div className="panel-heading report-chart-heading">
      <h2>{t('Структура операций')}</h2>
      <div className="segmented report-controls" aria-label={t('Структура операций')}>
        {['expense', 'income'].map(value => <button key={value} type="button" aria-pressed={kind === value}
          onClick={() => { setKind(value); setActive(null); setSegmentOpen(false) }}>{t(measures[value])}</button>)}
      </div>
    </div>
    {total ? <>
      <div className="report-allocation-body">
        <div className="report-donut" role="img" aria-label={t('{measure} по категориям, всего {total}', { measure: t(measures[kind]), total: money(total, currency) })}
          style={{ backgroundImage: 'conic-gradient(' + segments + ')' }}>
          <span className="report-donut-center"><span>{categoryName(active) ?? t(kind === 'expense' ? 'Всего расходов' : 'Всего доходов')}</span>
            <strong>{money(active?.amount ?? total, currency)}</strong></span>
        </div>
        <ul className="report-allocation-list">
          {items.map(item => <li key={item.id}>
            <button type="button" onFocus={() => setActive(item.id)} onBlur={() => setActive(null)}
              onPointerEnter={() => setActive(item.id)} onPointerLeave={() => setActive(null)}
              onClick={() => item.id ? openCategory(item.id) : setSegmentOpen(open => !open)}
              aria-expanded={item.id ? undefined : segmentOpen} aria-label={categoryName(item) + ', ' + money(item.amount, currency) + ', ' + percent(item.amount / total)}>
              <i style={{ background: item.fill }} aria-hidden="true" />
              <span>{categoryName(item)}</span><b>{percent(item.amount / total)}</b>
            </button>
            {!item.id && segmentOpen && <ul className="report-allocation-rest">{rest.map(entry => <li key={entry.id}>
              <button type="button" onClick={() => openCategory(entry.id)}><i style={{ background: colors[entry.color] }} />
                <span>{categoryName(entry)}</span><b>{percent(entry.amount / total)}</b></button>
            </li>)}</ul>}
          </li>)}
        </ul>
      </div>
    </> : <Empty title={kind === 'expense' ? t('В этом месяце расходов нет') : t('В этом месяце доходов нет')} icon={ChartPie} />}
  </section>
}

export function MonthlyChart({ history, month, range, setRange, setMonth, currency }) {
  const { t, money, monthLabel, shortMonth, dateLabel, compactMoney } = useFormat()
  const [hover, setHover] = useState(null)
  const data = history.slice(0, range).reverse()
  const active = data.find(item => item.month === hover) ?? data.find(item => item.month === month)
  const scale = scaleFor(data.flatMap(item => [item.expense, item.income]))
  return <section className="panel report-monthly">
    <div className="panel-heading report-chart-heading"><div><h2>{t('Доходы и расходы по месяцам')}</h2>
      <div className="report-chart-legend"><span><i className="report-key-income" />{t('Доходы')}</span><span><i className="report-key-expense" />{t('Расходы')}</span></div></div>
      <select className="compact-select" aria-label={t('Длина истории')} value={range} onChange={event => setRange(Number(event.target.value))}>
        <option value={3}>{t('3 месяца')}</option><option value={6}>{t('6 месяцев')}</option><option value={12}>{t('12 месяцев')}</option>
      </select>
    </div>
    {!data.some(item => item.rows.length) ? <Empty title={t('В этом периоде нет операций')} icon={ChartBar} /> : <>
      <div className="report-monthly-plot" style={{ '--month-count': data.length }}>
        <div className="report-monthly-grid" aria-hidden="true">
          {scale.marks.map(mark => <div key={mark}><span>{compactMoney(mark, currency)}</span><i /></div>)}
        </div>
        <div className="report-month-columns" data-dense={data.length > 8 || undefined}>
          {data.map((item, index) => <button type="button" key={item.month} aria-pressed={item.month === month} onClick={() => setMonth(item.month)}
            onPointerEnter={() => setHover(item.month)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(item.month)} onBlur={() => setHover(null)}
            aria-label={t('{month}: доходы {income}, расходы {expense}', { month: monthLabel(item.month), income: money(item.income, currency), expense: money(item.expense, currency) })}>
            <span className="report-month-bars" aria-hidden="true">
              {['income', 'expense'].map(kind => <i key={kind} className={'report-key-' + kind} style={{ height: item[kind] / scale.high * 100 + '%' }} />)}
            </span>
            <span className="report-month-label" aria-hidden="true">{shortMonth(timeInMonth(item.month)).replace('.', '')}
              <small>{index === 0 || data[index - 1].month.slice(0, 4) !== item.month.slice(0, 4) ? item.month.slice(0, 4) : '\u00a0'}</small>
            </span>
          </button>)}
        </div>
      </div>
      {active && <div className="report-month-total" aria-live="polite">
        <strong>{monthLabel(active.month)}{active.end && <small> · {t('По {date}', { date: dateLabel(active.end) })}</small>}</strong>
        <span>{t('Доходы')} <b className="amount-income">{money(active.income, currency)}</b></span>
        <span>{t('Расходы')} <b className="amount-expense">{money(active.expense, currency)}</b></span>
      </div>}
    </>}
  </section>
}

export function SpendingCalendar({ period, currency, openDay }) {
  const { t, dateLabel, money } = useFormat()
  const [hover, setHover] = useState(null)
  const days = useMemo(() => dailyAnalytics(period), [period])
  const firstDay = (timeInMonth(period.month).getDay() + 6) % 7
  const maximum = Math.max(...days.map(day => day.expense))
  const active = days.find(day => day.date === hover) ?? days.find(day => maximum && day.expense === maximum)
  return <section className="panel report-calendar">
    <div className="panel-heading report-chart-heading"><h2>{t('Календарь расходов')}</h2><CalendarDays size={18} className="panel-symbol" aria-hidden="true" /></div>
    {maximum ? <>
      <div className="report-calendar-grid">
        {weekdays.map(day => <span key={day} className="report-weekday" aria-hidden="true">{t(day)}</span>)}
        {Array.from({ length: firstDay }, (_, index) => <span key={'gap-' + index} aria-hidden="true" />)}
        {days.map((day, index) => {
          const intensity = day.expense ? Math.max(1, Math.ceil(day.expense / maximum * 4)) : 0
          return <button type="button" key={day.date} className={'report-calendar-day report-heat-' + intensity}
            aria-label={t('{date}, расходы {amount}', { date: dateLabel(day.date), amount: money(day.expense, currency) })}
            title={dateLabel(day.date) + ' · ' + money(day.expense, currency)}
            disabled={!day.expense} onClick={() => openDay(day)} onPointerEnter={() => setHover(day.date)} onPointerLeave={() => setHover(null)}
            onFocus={() => setHover(day.date)} onBlur={() => setHover(null)}>{index + 1}</button>
        })}
      </div>
      <div className="report-calendar-foot">
        <span>{active && <>{dateLabel(active.date)} <b>{money(active.expense, currency)}</b></>}</span>
        <span className="report-heat-legend" aria-label={t('Меньше и больше расходов')}>{t('Меньше')} {[0, 1, 2, 3, 4].map(level => <i className={'report-heat-' + level} key={level} aria-hidden="true" />)} {t('Больше')}</span>
      </div>
    </> : <Empty title={t('В этом месяце расходов нет')} icon={CalendarDays} />}
  </section>
}
