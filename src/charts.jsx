import { useFormat } from './locale.jsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChartNoAxesCombined, ChartPie } from 'lucide-react'
import { categoryTotals, colors, numberOfDays, timeInMonth } from './model.js'
import { Empty } from './ui.jsx'

export function useCanvas(draw, dependencies) {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return undefined
    const paint = () => {
      const { width, height } = canvas.getBoundingClientRect()
      const ratio = window.devicePixelRatio || 1
      if (!width || !height) return
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.scale(ratio, ratio)
      draw(ctx, width, height, getComputedStyle(canvas))
    }
    const observer = new ResizeObserver(paint)
    observer.observe(canvas)
    const themeObserver = new MutationObserver(paint)
    themeObserver.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    paint()
    return () => {
      observer.disconnect()
      themeObserver.disconnect()
    }
  }, dependencies)
  return ref
}

const plotColors = { income: '#375fec', expense: '#d46a81' }
function seriesPath(ctx, points) {
  ctx.moveTo(points[0][0], points[0][1])
  for (let index = 1; index < points.length; index += 1) {
    const [x, y] = points[index]
    const [previousX, previousY] = points[index - 1]
    const middle = (x + previousX) / 2
    ctx.bezierCurveTo(middle, previousY, middle, y, x, y)
  }
}

function stepsFor(data) {
  const peak = Math.max(100, ...data.flatMap(row => [row.income, row.expense]))
  const rawStep = peak / 4
  const power = 10 ** Math.floor(Math.log10(rawStep))
  const step = ([1, 2, 2.5, 5, 10].find(value => value >= rawStep / power) ?? 10) * power
  return { step, max: step * 4 }
}

export function FlowChart({ rows, month, currency }) {
  const { t, money, compactMoney, shortMonth } = useFormat()
  const [group, setGroup] = useState('interval')
  const [focused, setFocused] = useState(null)
  const days = numberOfDays(month)
  const values = useMemo(() => {
    const interval = group === 'week' ? 7 : group === 'day' ? 1 : 5
    const buckets = Array.from({ length: Math.ceil(days / interval) }, (_, index) => ({
      start: index * interval + 1, end: Math.min((index + 1) * interval, days), income: 0, expense: 0,
    }))
    for (const row of rows) {
      if (row.kind !== 'transfer') buckets[Math.floor((Number(row.date.slice(-2)) - 1) / interval)][row.kind] += row.amount
    }
    return buckets
  }, [rows, days, group])

  const scale = stepsFor(values)
  const chartRef = useCanvas((ctx, width, height, style) => {
    const left = 49
    const right = 17
    const top = 17
    const bottom = height - 31
    const plot = width - left - right
    const stepX = plot / Math.max(1, values.length - 1)
    const grid = style.getPropertyValue('--line').trim()
    const muted = style.getPropertyValue('--muted').trim()
    ctx.font = '11px Manrope Variable, sans-serif'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 1
    for (let index = 0; index < 5; index += 1) {
      const position = top + (bottom - top) * index / 4
      ctx.strokeStyle = grid
      ctx.beginPath()
      ctx.setLineDash(index === 4 ? [] : [3, 4])
      ctx.moveTo(left, position + 0.5)
      ctx.lineTo(width - right, position + 0.5)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = muted
      ctx.textAlign = 'right'
      ctx.fillText(compactMoney(scale.max - scale.step * index, currency), left - 11, position)
    }
    ctx.textAlign = 'center'
    const markCount = values.length > 8 ? (width < 400 ? 5 : 7) : values.length
    const labelPositions = Array.from({ length: markCount }, (_, index) =>
      Math.round(index * (values.length - 1) / Math.max(1, markCount - 1)))
    for (const index of labelPositions) {
      const { start, end } = values[index]
      ctx.fillText(start === end ? String(start) : start + '–' + end, left + stepX * index, bottom + 18)
    }
    const selected = focused !== null && focused < values.length
    if (selected) {
      const x = left + stepX * focused
      ctx.beginPath()
      ctx.setLineDash([4, 4])
      ctx.moveTo(x, top)
      ctx.lineTo(x, bottom)
      ctx.strokeStyle = muted
      ctx.stroke()
      ctx.setLineDash([])
    }
    for (const kind of ['expense', 'income']) {
      const points = values.map((row, index) => [left + stepX * index, bottom - (bottom - top) * row[kind] / scale.max])
      const gradient = ctx.createLinearGradient(0, top, 0, bottom)
      gradient.addColorStop(0, plotColors[kind] + '35')
      gradient.addColorStop(1, plotColors[kind] + '02')
      ctx.beginPath()
      seriesPath(ctx, points)
      ctx.lineTo(points.at(-1)[0], bottom)
      ctx.lineTo(points[0][0], bottom)
      ctx.closePath()
      ctx.fillStyle = gradient
      ctx.fill()
      ctx.beginPath()
      seriesPath(ctx, points)
      ctx.strokeStyle = plotColors[kind]
      ctx.lineWidth = 2.45
      ctx.stroke()
      if (selected) {
        ctx.beginPath()
        ctx.arc(...points[focused], 4.3, 0, Math.PI * 2)
        ctx.fillStyle = plotColors[kind]
        ctx.fill()
        ctx.strokeStyle = style.getPropertyValue('--surface').trim()
        ctx.lineWidth = 2
        ctx.stroke()
      }
    }
  }, [values, focused, scale.max, compactMoney, currency])

  const showChart = rows.some(row => row.kind !== 'transfer')
  const selected = focused === null ? null : values[focused]
  return <section className="panel flow-panel">
    <div className="panel-heading flow-heading">
      <div><h2>{t('Денежный поток')}</h2>
        <div className="chart-legend"><span><i style={{ background: plotColors.income }} />{t('Доходы')}</span><span><i style={{ background: plotColors.expense }} />{t('Расходы')}</span></div>
      </div>
      <select className="compact-select" aria-label={t('Группировка денежного потока')} value={group} onChange={event => {
        setGroup(event.target.value)
        setFocused(null)
      }}>
        <option value="interval">{t('По 5 дней')}</option><option value="day">{t('По дням')}</option><option value="week">{t('По неделям')}</option>
      </select>
    </div>
    {showChart ? <div className="plot">
      <canvas ref={chartRef} role="img" aria-label={t('График доходов и расходов по дням месяца')} tabIndex={0}
        onPointerMove={event => {
          const rect = event.currentTarget.getBoundingClientRect()
          setFocused(Math.max(0, Math.min(values.length - 1, Math.round((event.clientX - rect.left - 49) / (rect.width - 66) * (values.length - 1)))))
        }}
        onPointerLeave={() => setFocused(null)} onBlur={() => setFocused(null)}
        onKeyDown={event => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          const delta = event.key === 'ArrowLeft' ? -1 : 1
          setFocused(current => Math.max(0, Math.min(values.length - 1, (current ?? -1) + delta)))
        }} />
      {selected && <div className="plot-tooltip" role="status" style={{ '--point': focused / Math.max(1, values.length - 1) }}>
        <strong>{selected.start}{selected.start === selected.end ? '' : '–' + selected.end} {shortMonth(timeInMonth(month))}</strong>
        <span>{t('Доходы')} <b>{money(selected.income, currency)}</b></span>
        <span>{t('Расходы')} <b>{money(selected.expense, currency)}</b></span>
      </div>}
    </div> : <Empty title={t('За этот месяц пока нет операций')} icon={ChartNoAxesCombined} />}
  </section>
}

export function CategoryChart({ data, rows }) {
  const { t, money, categoryName, percent } = useFormat()
  const [hovered, setHovered] = useState(null)
  const categories = categoryTotals(data, rows)
  const total = categories.reduce((sum, item) => sum + item.amount, 0)
  const displayed = categories.length > 5 ? [
    ...categories.slice(0, 4),
    { id: 'aggregate', name: t('Другое'), amount: categories.slice(4).reduce((sum, item) => sum + item.amount, 0), color: 'slate' },
  ] : categories
  const active = displayed.find(item => item.id === hovered)
  const ringRef = useCanvas((ctx, width, height, style) => {
    const radius = Math.min(width, height) / 2 - 10
    let angle = -Math.PI / 2
    ctx.lineWidth = 15
    ctx.lineCap = 'butt'
    if (displayed.length === 0) {
      ctx.strokeStyle = style.getPropertyValue('--line').trim()
      ctx.beginPath()
      ctx.arc(width / 2, height / 2, radius, 0, 2 * Math.PI)
      ctx.stroke()
      return
    }
    for (const row of displayed) {
      const arc = row.amount / total * 2 * Math.PI
      const gap = displayed.length === 1 ? 0 : Math.min(0.046, arc / 2)
      ctx.strokeStyle = colors[row.color]
      ctx.globalAlpha = active && active.id !== row.id ? 0.26 : 1
      ctx.beginPath()
      ctx.arc(width / 2, height / 2, radius, angle + gap / 2, angle + arc - gap / 2)
      ctx.stroke()
      angle += arc
    }
  }, [total, active?.id, JSON.stringify(displayed)])
  return <section className="panel category-panel">
    <div className="panel-heading"><h2>{t('Расходы по категориям')}</h2><ChartPie className="panel-symbol" size={19} aria-hidden="true" /></div>
    <div className="category-content">
      <div className="ring">
        <canvas ref={ringRef} role="img" aria-label={t('Доли категорий в расходах за месяц')} />
        <div className="ring-label"><span>{categoryName(active) ?? t('Всего расходов')}</span><strong>{money(active?.amount ?? total, data.currency)}</strong></div>
      </div>
      {displayed.length ? <ul className="category-legend">
        {displayed.map(item => <li key={item.id}>
          <button type="button" onPointerEnter={() => setHovered(item.id)} onPointerLeave={() => setHovered(null)}
            onFocus={() => setHovered(item.id)} onBlur={() => setHovered(null)} onClick={() => setHovered(value => value === item.id ? null : item.id)}>
            <i style={{ background: colors[item.color] }} />
            <span title={categoryName(item)}>{categoryName(item)}</span><strong>{percent(Math.round(item.amount / total * 100) / 100)}</strong>
          </button>
        </li>)}
      </ul> : <p className="chart-empty">{t('В этом месяце расходов пока нет')}</p>}
    </div>
  </section>
}
