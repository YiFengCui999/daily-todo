import TaskItem from './TaskItem'
import type { Priority, Task } from '../types'
import { formatHistoryDateHeader, groupTasksByDate, localDateKey } from '../utils/date'

type HistoryViewProps = {
  tasks: Task[]
  onToggle: (id: string) => void
  onDelete: (id: string) => void
  onSave: (id: string, title: string, priority: Priority) => void
  onClearHistory: () => void
}

export default function HistoryView({
  tasks,
  onToggle,
  onDelete,
  onSave,
  onClearHistory
}: HistoryViewProps) {
  const today = localDateKey()
  const historyTasks = tasks.filter((task) => localDateKey(task.createdAt) !== today)
  const grouped = groupTasksByDate(historyTasks)
  const dates = [...grouped.keys()].sort((a, b) => b.localeCompare(a))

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
        <span className="history-toolbar-label">共 {dates.length} 天 · {historyTasks.length} 项</span>
        <button type="button" className="btn-ghost btn-danger-ghost" onClick={onClearHistory}>
          清空历史
        </button>
      </div>

      {dates.map((dateKey) => {
        const dayTasks = grouped.get(dateKey) ?? []
        const done = dayTasks.filter((t) => t.done).length
        return (
          <section key={dateKey} className="history-day">
            <div className="history-day-header">
              <div>
                <div className="history-day-title">{formatHistoryDateHeader(dateKey)}</div>
                <div className="history-day-meta">
                  {dayTasks.length} 项任务 · 已完成 {done} 项
                </div>
              </div>
              <span className="history-day-badge">{dateKey}</span>
            </div>
            <div className="history-day-list">
              {dayTasks.map((task, index) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  index={index + 1}
                  onToggle={onToggle}
                  onDelete={onDelete}
                  onSave={onSave}
                />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
