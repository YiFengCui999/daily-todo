import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import { app } from 'electron'
import type Store from 'electron-store'
import { mergeSettings, type AppSettings } from '../shared/settingsDefaults'

type Priority = 'high' | 'medium' | 'low'

type Task = {
  id: string
  title: string
  done: boolean
  priority: Priority
  createdAt: string
}

type StoreSchema = {
  tasks: Task[]
  settings: Partial<AppSettings>
}

const LEGACY_APP_DIR = 'daily-todo'
const LEGACY_STORE_FILE = 'config.json'

function readLegacyStore(): StoreSchema | null {
  const legacyPath = join(app.getPath('appData'), LEGACY_APP_DIR, LEGACY_STORE_FILE)
  if (!existsSync(legacyPath)) return null

  try {
    const raw = readFileSync(legacyPath, 'utf8')
    const parsed = JSON.parse(raw) as Partial<StoreSchema>
    if (!parsed || (!Array.isArray(parsed.tasks) && !parsed.settings)) return null
    return {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      settings: parsed.settings ?? {}
    }
  } catch {
    return null
  }
}

function mergeTasks(current: Task[], incoming: Task[]): Task[] {
  const seen = new Set(current.map((task) => task.id))
  const merged = [...current]

  for (const task of incoming) {
    if (!task?.id || seen.has(task.id)) continue
    merged.push(task)
    seen.add(task.id)
  }

  return merged.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
}

export function migrateLegacyDailyTodoStore(store: Store<StoreSchema>): boolean {
  const legacy = readLegacyStore()
  if (!legacy) return false

  const currentTasks = store.get('tasks')
  const currentSettings = store.get('settings')
  const hasCurrentTasks = currentTasks.length > 0
  const hasCurrentSettings = Object.keys(currentSettings).length > 0
  const hasLegacyTasks = legacy.tasks.length > 0
  const hasLegacySettings = Object.keys(legacy.settings).length > 0

  if (!hasLegacyTasks && !hasLegacySettings) return false
  if (hasCurrentTasks && hasCurrentSettings) return false

  if (hasLegacyTasks) {
    store.set('tasks', hasCurrentTasks ? mergeTasks(currentTasks, legacy.tasks) : legacy.tasks)
  }

  if (hasLegacySettings && !hasCurrentSettings) {
    store.set('settings', mergeSettings(legacy.settings))
  }

  return true
}
