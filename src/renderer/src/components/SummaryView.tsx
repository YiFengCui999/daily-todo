import { useMemo, useState } from 'react'
import CalendarPicker from './CalendarPicker'
import DayTaskList from './DayTaskList'
import type { Priority, Task } from '../types'
import { countTasksByDate, formatDateLabel, localDateKey } from '../utils/date'

type SummaryViewProps = {
  tasks: Task[]
  onToggle: (id: string) => void
  onDelete: (id: string) => void
  onSave: (id: string, title: string, priority: Priority) => void
  onClearHistory: () => void
}

export default function SummaryView({
  tasks,
  onToggle,
  onDelete,
  onSave,
  onClearHistory
}: SummaryViewProps) {
  const [selectedDate, setSelectedDate] = useState(localDateKey())
  const counts = useMemo(() => countTasksByDate(tasks), [tasks])
  const selectedCount = selectedDate ? counts[selectedDate] ?? 0 : 0
  const today = localDateKey()
  const historyCount = useMemo(
    () => tasks.filter((task) => localDateKey(task.createdAt) !== today).length,
    [tasks, today]
  )

  const dayTasks = useMemo(() => {
    if (!selectedDate) return []
    return tasks
      .filter((task) => localDateKey(task.createdAt) === selectedDate)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }, [tasks, selectedDate])

  return (
    <div className="summary-view">
      <CalendarPicker
        counts={counts}
        selectedDate={selectedDate}
        onSelectDate={(dateKey) => {
          if (dateKey) setSelectedDate(dateKey)
        }}
        footer={
          selectedDate ? (
            <>
              <strong>{formatDateLabel(selectedDate)}</strong>
              <span>
                {selectedCount > 0 ? `共 ${selectedCount} 项任务` : '这一天没有任务记录'}
              </span>
            </>
          ) : (
            <span>点击日期查看当天任务</span>
          )
        }
      />

      {selectedDate && (
        <DayTaskList
          dateKey={selectedDate}
          tasks={dayTasks}
          onToggle={onToggle}
          onDelete={onDelete}
          onSave={onSave}
        />
      )}

      <div className="summary-footer">
        <button
          type="button"
          className="btn-ghost btn-danger-ghost summary-clear-history"
          disabled={historyCount === 0}
          onClick={onClearHistory}
        >
          清空历史
        </button>
        {historyCount > 0 && (
          <span className="summary-footer-hint">将删除今天以外的 {historyCount} 项任务</span>
        )}
      </div>
    </div>
  )
}
