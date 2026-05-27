import { useState } from 'react'
import TaskItem from './TaskItem'
import type { Priority, Task } from '../types'

type TaskListProps = {
  tasks: Task[]
  sortable?: boolean
  onToggle: (id: string) => void
  onDelete: (id: string) => void
  onSave: (id: string, title: string, priority: Priority) => void
  onReorder?: (tasks: Task[]) => void
}

export default function TaskList({
  tasks,
  sortable = false,
  onToggle,
  onDelete,
  onSave,
  onReorder
}: TaskListProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)

  function reorderTasks(sourceId: string, targetId: string): void {
    if (!onReorder || sourceId === targetId) return

    const fromIndex = tasks.findIndex((task) => task.id === sourceId)
    const toIndex = tasks.findIndex((task) => task.id === targetId)
    if (fromIndex < 0 || toIndex < 0) return

    const next = [...tasks]
    const [moved] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, moved)
    onReorder(next)
  }

  return (
    <div className="task-list">
      {tasks.map((task, index) => (
        <TaskItem
          key={task.id}
          task={task}
          index={index + 1}
          sortable={sortable}
          dragging={draggingId === task.id}
          dropTarget={overId === task.id && draggingId !== task.id}
          onToggle={onToggle}
          onDelete={onDelete}
          onSave={onSave}
          onDragStart={() => setDraggingId(task.id)}
          onDragEnd={() => {
            setDraggingId(null)
            setOverId(null)
          }}
          onDragOver={(event) => {
            if (!sortable || !draggingId) return
            event.preventDefault()
            setOverId(task.id)
          }}
          onDrop={() => {
            if (!sortable || !draggingId) return
            reorderTasks(draggingId, task.id)
            setDraggingId(null)
            setOverId(null)
          }}
        />
      ))}
    </div>
  )
}
