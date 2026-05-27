import type { Priority, Task } from '../types'

export const PRIORITY_LABEL: Record<Priority, string> = {
  high: '高',
  medium: '中',
  low: '低'
}

const PRIORITY_RANK: Record<Priority, number> = {
  high: 0,
  medium: 1,
  low: 2
}

export function compareTasksByPriority(a: Task, b: Task): number {
  const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
  if (rankDiff !== 0) return rankDiff
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
}

export function sortTasksByPriority(tasks: Task[]): Task[] {
  return [...tasks].sort(compareTasksByPriority)
}

export function formatDate(date: Date): string {
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  const month = date.getMonth() + 1
  const day = date.getDate()
  return `${month}月${day}日 ${weekdays[date.getDay()]}`
}

export function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export { isToday, localDateKey } from './date'
