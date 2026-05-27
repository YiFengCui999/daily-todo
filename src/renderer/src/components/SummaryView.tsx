import { useMemo, useState } from 'react'
import type { Task } from '../types'
import {
  buildCalendarGrid,
  countTasksByDate,
  formatDateLabel,
  formatMonthTitle,
  localDateKey
} from '../utils/date'

type SummaryViewProps = {
  tasks: Task[]
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

export default function SummaryView({ tasks }: SummaryViewProps) {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [selectedDate, setSelectedDate] = useState(localDateKey())

  const counts = useMemo(() => countTasksByDate(tasks), [tasks])
  const cells = useMemo(() => buildCalendarGrid(year, month, counts), [year, month, counts])
  const monthTotal = useMemo(() => {
    const prefix = `${year}-${String(month).padStart(2, '0')}-`
    return Object.entries(counts).reduce((sum, [key, count]) => {
      return key.startsWith(prefix) ? sum + count : sum
    }, 0)
  }, [counts, year, month])

  const selectedCount = selectedDate ? counts[selectedDate] ?? 0 : 0

  function shiftMonth(delta: number): void {
    const date = new Date(year, month - 1 + delta, 1)
    setYear(date.getFullYear())
    setMonth(date.getMonth() + 1)
  }

  return (
    <div className="summary-view">
      <div className="summary-header">
        <button type="button" className="icon-btn" title="上个月" onClick={() => shiftMonth(-1)}>
          ‹
        </button>
        <div className="summary-title">
          <strong>{formatMonthTitle(year, month)}</strong>
          <span>共 {monthTotal} 个任务</span>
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
              onClick={() => setSelectedDate(cell.dateKey!)}
            >
              <span className="calendar-day">{cell.day}</span>
              {cell.count > 0 && <span className="calendar-count">{cell.count}</span>}
            </button>
          )
        })}
      </div>

      <div className="summary-detail">
        {selectedDate ? (
          <>
            <strong>{formatDateLabel(selectedDate)}</strong>
            <span>
              {selectedCount > 0 ? `创建了 ${selectedCount} 个 Todo` : '这一天没有 Todo 记录'}
            </span>
          </>
        ) : (
          <span>点击日期查看当天 Todo 数量</span>
        )}
      </div>
    </div>
  )
}
