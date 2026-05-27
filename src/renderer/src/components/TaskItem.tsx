import { useEffect, useRef, useState } from 'react'
import type { Priority, Task } from '../types'
import { PRIORITY_LABEL } from '../utils/task'

type TaskItemProps = {
  task: Task
  index?: number
  sortable?: boolean
  dragging?: boolean
  dropTarget?: boolean
  onToggle: (id: string) => void
  onDelete: (id: string) => void
  onSave: (id: string, title: string, priority: Priority) => void
  onDragStart?: () => void
  onDragEnd?: () => void
  onDragOver?: (event: React.DragEvent<HTMLDivElement>) => void
  onDrop?: () => void
}

export default function TaskItem({
  task,
  index,
  sortable = false,
  dragging = false,
  dropTarget = false,
  onToggle,
  onDelete,
  onSave,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop
}: TaskItemProps) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(task.title)
  const [priority, setPriority] = useState(task.priority)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  function startEdit() {
    setTitle(task.title)
    setPriority(task.priority)
    setEditing(true)
  }

  function cancelEdit() {
    setTitle(task.title)
    setPriority(task.priority)
    setEditing(false)
  }

  function commitEdit() {
    const trimmed = title.trim()
    if (!trimmed) return
    onSave(task.id, trimmed, priority)
    setEditing(false)
  }

  if (editing) {
    return (
      <div className="task-row">
        {index != null && <span className="task-index">{index}</span>}
        <input
          ref={inputRef}
          className="text-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitEdit()
            if (e.key === 'Escape') cancelEdit()
          }}
        />
        <select
          className="text-input"
          style={{ flex: '0 0 72px', padding: '0 8px' }}
          value={priority}
          onChange={(e) => setPriority(e.target.value as Priority)}
        >
          <option value="high">高</option>
          <option value="medium">中</option>
          <option value="low">低</option>
        </select>
        <button type="button" className="btn-primary" onClick={commitEdit}>
          保存
        </button>
        <button type="button" className="btn-ghost" onClick={cancelEdit}>
          取消
        </button>
      </div>
    )
  }

  return (
    <div
      className={`task-row ${task.done ? 'done' : ''} ${dragging ? 'dragging' : ''} ${dropTarget ? 'drop-target' : ''}`}
      onDragOver={onDragOver}
      onDrop={(event) => {
        event.preventDefault()
        onDrop?.()
      }}
    >
      {sortable && (
        <button
          type="button"
          className="task-drag-handle"
          title="拖拽排序"
          draggable
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = 'move'
            event.dataTransfer.setData('text/plain', task.id)
            onDragStart?.()
          }}
          onDragEnd={() => onDragEnd?.()}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M4 2h1v1H4V2zm3 0h1v1H7V2zM4 5h1v1H4V5zm3 0h1v1H7V5zM4 8h1v1H4V8zm3 0h1v1H7V8z" fill="currentColor" />
          </svg>
        </button>
      )}
      {index != null && <span className="task-index">{index}</span>}
      <span className="task-title" title={task.title} onDoubleClick={startEdit}>
        {task.title}
      </span>
      <span className={`priority-badge ${task.priority}`}>{PRIORITY_LABEL[task.priority]}</span>
      <div className="task-actions">
        <button type="button" className="icon-btn" title="编辑" onClick={startEdit}>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <path d="M8.5 1.5l2 2L4 10H2V8z" stroke="currentColor" strokeWidth="1.2" />
          </svg>
        </button>
        <button type="button" className="icon-btn" title="删除" onClick={() => onDelete(task.id)}>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <path
              d="M3 3l6 6M9 3L3 9"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
      <button
        type="button"
        className={`task-done-btn ${task.done ? 'checked' : ''}`}
        title={task.done ? '标记为未完成' : '标记为完成'}
        aria-pressed={task.done}
        onClick={() => onToggle(task.id)}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.3" />
          {task.done && (
            <path
              d="M4.2 7.1l1.8 1.8 3.8-3.8"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>
      </button>
    </div>
  )
}
