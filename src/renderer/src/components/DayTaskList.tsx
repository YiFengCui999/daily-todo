import TaskItem from './TaskItem'
import type { Priority, Task } from '../types'
import { formatHistoryDateHeader } from '../utils/date'

type DayTaskListProps = {
  dateKey: string
  tasks: Task[]
  onToggle: (id: string) => void
  onDelete: (id: string) => void
  onSave: (id: string, title: string, priority: Priority) => void
}

export default function DayTaskList({
  dateKey,
  tasks,
  onToggle,
  onDelete,
  onSave
}: DayTaskListProps) {
  const done = tasks.filter((task) => task.done).length

  if (tasks.length === 0) {
    return (
      <div className="empty-state summary-day-empty">
        <strong>这一天没有任务</strong>
        选择其他日期查看记录
      </div>
    )
  }

  return (
    <section className="history-day is-expanded summary-day-panel">
      <div className="summary-day-header">
        <div className="history-day-summary">
          <div className="history-day-title">{formatHistoryDateHeader(dateKey)}</div>
          <div className="history-day-meta">
            {tasks.length} 项任务 · 已完成 {done} 项
          </div>
        </div>
        <span className="history-day-badge">{dateKey}</span>
      </div>
      <div className="history-day-list">
        {tasks.map((task, index) => (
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
}
