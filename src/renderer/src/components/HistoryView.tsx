import { useMemo, useState } from 'react'
import TaskItem from './TaskItem'
import CalendarPicker from './CalendarPicker'
import type { Priority, Task } from '../types'
import { countTasksByDate, formatDateLabel, formatHistoryDateHeader, groupTasksByDate, localDateKey } from '../utils/date'

type HistoryViewProps = {
  tasks: Task[]
  onToggle: (id: string) => void
  onDelete: (id: string) => void
  onSave: (id: string, title: string, priority: Priority) => void
  onClearHistory: () => void
}

function isDayExpanded(dateKey: string, expandedByDate: Record<string, boolean>): boolean {
  return expandedByDate[dateKey] ?? false
}

export default function HistoryView({
  tasks,
  onToggle,
  onDelete,
  onSave,
  onClearHistory
}: HistoryViewProps) {
  const [expandedByDate, setExpandedByDate] = useState<Record<string, boolean>>({})
  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  const today = localDateKey()
  const historyTasks = tasks.filter((task) => localDateKey(task.createdAt) !== today)
  const grouped = groupTasksByDate(historyTasks)
  const dates = [...grouped.keys()].sort((a, b) => b.localeCompare(a))
  const counts = useMemo(() => countTasksByDate(historyTasks), [historyTasks])
  const visibleDates = selectedDate ? dates.filter((dateKey) => dateKey === selectedDate) : dates
  const visibleTaskCount = visibleDates.reduce(
    (total, dateKey) => total + (grouped.get(dateKey)?.length ?? 0),
    0
  )
  const selectedCount = selectedDate ? grouped.get(selectedDate)?.length ?? 0 : 0

  function toggleDay(dateKey: string): void {
    setExpandedByDate((prev) => ({
      ...prev,
      [dateKey]: !isDayExpanded(dateKey, prev)
    }))
  }

  if (dates.length === 0) {
    return (
      <div className="empty-state">
        <strong>暂无历史记录</strong>
        今天之前创建的任务会按日期显示在这里
      </div>
    )
  }

  return (
    <div className="history-view">
      <div className="history-toolbar">
        <span className="history-toolbar-label">
          共 {visibleDates.length} 天 · {visibleTaskCount} 项
        </span>
        <button type="button" className="btn-ghost btn-danger-ghost" onClick={onClearHistory}>
          清空历史
        </button>
      </div>

      <CalendarPicker
        className="history-calendar"
        counts={counts}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        toggleSelection
        footer={
          <div className="history-calendar-footer">
            <div className="history-calendar-footer-text">
              {selectedDate ? (
                <>
                  <strong>{formatDateLabel(selectedDate)}</strong>
                  <span>
                    {selectedCount > 0
                      ? `历史任务 ${selectedCount} 项`
                      : '这一天没有历史任务'}
                  </span>
                </>
              ) : (
                <span>点击日历日期筛选历史，再次点击已选日期可取消</span>
              )}
            </div>
            {selectedDate && (
              <button type="button" className="btn-ghost history-calendar-clear" onClick={() => setSelectedDate(null)}>
                显示全部
              </button>
            )}
          </div>
        }
      />

      {visibleDates.length === 0 ? (
        <div className="empty-state">
          <strong>没有匹配的历史记录</strong>
          {selectedDate ? '这一天没有历史任务，试试选择其他日期' : '试试选择其他日期，或清除筛选'}
        </div>
      ) : (
        visibleDates.map((dateKey) => {
          const dayTasks = grouped.get(dateKey) ?? []
          const done = dayTasks.filter((t) => t.done).length
          const expanded = selectedDate ? true : isDayExpanded(dateKey, expandedByDate)

          return (
            <section key={dateKey} className={`history-day ${expanded ? 'is-expanded' : 'is-collapsed'}`}>
              <button
                type="button"
                className="history-day-header"
                aria-expanded={expanded}
                onClick={() => toggleDay(dateKey)}
              >
                <span className={`history-day-chevron ${expanded ? 'is-expanded' : ''}`} aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path
                      d="M3 4.5 6 7.5 9 4.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <div className="history-day-summary">
                  <div className="history-day-title">{formatHistoryDateHeader(dateKey)}</div>
                  <div className="history-day-meta">
                    {dayTasks.length} 项任务 · 已完成 {done} 项
                  </div>
                </div>
                <span className="history-day-badge">{dateKey}</span>
              </button>
              {expanded && (
                <div className="history-day-list">
                  {dayTasks.map((task, taskIndex) => (
                    <TaskItem
                      key={task.id}
                      task={task}
                      index={taskIndex + 1}
                      onToggle={onToggle}
                      onDelete={onDelete}
                      onSave={onSave}
                    />
                  ))}
                </div>
              )}
            </section>
          )
        })
      )}
    </div>
  )
}
