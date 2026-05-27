import { useEffect, useState } from 'react'
import type { Priority } from '../types'

type QuickAddProps = {
  open: boolean
  onClose: () => void
  onSubmit: (title: string, priority: Priority) => void
  shortcutLabel?: string
}

export default function QuickAdd({ open, onClose, onSubmit, shortcutLabel = 'Ctrl+Shift+N' }: QuickAddProps) {
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState<Priority>('medium')

  useEffect(() => {
    if (open) {
      setTitle('')
      setPriority('medium')
    }
  }, [open])

  if (!open) return null

  function handleSubmit() {
    const trimmed = title.trim()
    if (!trimmed) return
    onSubmit(trimmed, priority)
    onClose()
  }

  return (
    <div className="quick-add-overlay">
      <div className="quick-add-title">快速添加任务</div>
      <div className="quick-add-hint">快捷键 {shortcutLabel}</div>
      <input
        className="text-input"
        placeholder="输入任务标题，Enter 确认"
        value={title}
        autoFocus
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') handleSubmit()
          if (e.key === 'Escape') onClose()
        }}
      />
      <div className="quick-add-actions">
        <select
          className="text-input"
          style={{ flex: 1 }}
          value={priority}
          onChange={(e) => setPriority(e.target.value as Priority)}
        >
          <option value="high">高优先级</option>
          <option value="medium">中优先级</option>
          <option value="low">低优先级</option>
        </select>
        <button type="button" className="btn-primary" onClick={handleSubmit}>
          确认
        </button>
        <button type="button" className="btn-ghost" onClick={onClose}>
          取消
        </button>
      </div>
    </div>
  )
}
