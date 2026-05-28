import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { buildCalendarGrid, formatMonthTitle } from '../utils/date'

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

type CalendarPickerProps = {
  counts: Record<string, number>
  selectedDate: string | null
  onSelectDate: (dateKey: string | null) => void
  toggleSelection?: boolean
  className?: string
  footer?: ReactNode
}

function parseMonthParts(dateKey: string | null): { year: number; month: number } {
  const now = new Date()
  if (!dateKey) {
    return { year: now.getFullYear(), month: now.getMonth() + 1 }
  }
  const [year, month] = dateKey.split('-').map(Number)
  return { year, month }
}

export default function CalendarPicker({
  counts,
  selectedDate,
  onSelectDate,
  toggleSelection = false,
  className,
  footer
}: CalendarPickerProps) {
  const initial = parseMonthParts(selectedDate)
  const [year, setYear] = useState(initial.year)
  const [month, setMonth] = useState(initial.month)

  useEffect(() => {
    if (!selectedDate) return
    const next = parseMonthParts(selectedDate)
    setYear(next.year)
    setMonth(next.month)
  }, [selectedDate])

  const cells = useMemo(() => buildCalendarGrid(year, month, counts), [year, month, counts])
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`
  const monthTotal = useMemo(
    () =>
      Object.entries(counts).reduce((sum, [key, count]) => {
        return key.startsWith(monthPrefix) ? sum + count : sum
      }, 0),
    [counts, monthPrefix]
  )

  function shiftMonth(delta: number): void {
    const date = new Date(year, month - 1 + delta, 1)
    setYear(date.getFullYear())
    setMonth(date.getMonth() + 1)
  }

  function handleSelect(dateKey: string): void {
    if (toggleSelection && dateKey === selectedDate) {
      onSelectDate(null)
      return
    }
    onSelectDate(dateKey)
  }

  return (
    <div className={`calendar-picker ${className ?? ''}`.trim()}>
      <div className="summary-header">
        <button type="button" className="icon-btn" title="上个月" onClick={() => shiftMonth(-1)}>
          ‹
        </button>
        <div className="summary-title">
          <strong>{formatMonthTitle(year, month)}</strong>
          <span>{monthTotal > 0 ? `本月 ${monthTotal} 项` : '本月暂无记录'}</span>
        </div>
        <button type="button" className="icon-btn" title="下个月" onClick={() => shiftMonth(1)}>
          ›
        </button>
      </div>

      <div className="calendar-weekdays">
        {WEEKDAYS.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>

      <div className="calendar-grid">
        {cells.map((cell, index) => {
          if (!cell.dateKey) {
            return <div key={`empty-${index}`} className="calendar-cell empty" />
          }

          const active = cell.dateKey === selectedDate
          return (
            <button
              key={cell.dateKey}
              type="button"
              className={`calendar-cell ${cell.isToday ? 'today' : ''} ${active ? 'active' : ''} ${cell.count > 0 ? 'has-data' : ''}`}
              onClick={() => handleSelect(cell.dateKey!)}
            >
              <span className="calendar-day">{cell.day}</span>
              {cell.count > 0 && <span className="calendar-count">{cell.count}</span>}
            </button>
          )
        })}
      </div>

      {footer ? <div className="calendar-picker-footer">{footer}</div> : null}
    </div>
  )
}
