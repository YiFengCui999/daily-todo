import type { Task } from '../types'

export function localDateKey(date: Date | string = new Date()): string {
  const d = typeof date === 'string' ? new Date(date) : date
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function isToday(iso: string): boolean {
  return localDateKey(iso) === localDateKey(new Date())
}

export function formatHistoryDateHeader(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return `${y}年${m}月${d}日 · ${weekdays[date.getDay()]}`
}

export function formatDateLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  const today = localDateKey()
  const prefix = dateKey === today ? '今天 · ' : ''
  return `${prefix}${m}月${d}日 ${weekdays[date.getDay()]}`
}

export function formatMonthTitle(year: number, month: number): string {
  return `${year}年${month}月`
}

export function groupTasksByDate(tasks: Task[]): Map<string, Task[]> {
  const map = new Map<string, Task[]>()
  const sorted = [...tasks].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )

  for (const task of sorted) {
    const key = localDateKey(task.createdAt)
    const list = map.get(key) ?? []
    list.push(task)
    map.set(key, list)
  }

  return map
}

export function countTasksByDate(tasks: Task[]): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const task of tasks) {
    const key = localDateKey(task.createdAt)
    counts[key] = (counts[key] ?? 0) + 1
  }
  return counts
}

export type CalendarCell = {
  dateKey: string | null
  day: number | null
  count: number
  isToday: boolean
  isCurrentMonth: boolean
}

export function buildCalendarGrid(
  year: number,
  month: number,
  counts: Record<string, number>
): CalendarCell[] {
  const firstDay = new Date(year, month - 1, 1)
  const startWeekday = firstDay.getDay()
  const daysInMonth = new Date(year, month, 0).getDate()
  const today = localDateKey()
  const cells: CalendarCell[] = []

  for (let i = 0; i < startWeekday; i++) {
    cells.push({
      dateKey: null,
      day: null,
      count: 0,
      isToday: false,
      isCurrentMonth: false
    })
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    cells.push({
      dateKey,
      day,
      count: counts[dateKey] ?? 0,
      isToday: dateKey === today,
      isCurrentMonth: true
    })
  }

  while (cells.length % 7 !== 0) {
    cells.push({
      dateKey: null,
      day: null,
      count: 0,
      isToday: false,
      isCurrentMonth: false
    })
  }

  return cells
}
