export type Priority = 'high' | 'medium' | 'low'

export type Task = {
  id: string
  title: string
  done: boolean
  priority: Priority
  createdAt: string
}

export type Filter = 'all' | 'high' | 'pending'

export type AppPage = 'home' | 'history' | 'summary'

export type {
  AppSettings,
  CaptureMode,
  IconMode,
  IconSettings,
  IconShape,
  ShortcutSettings,
  ThemeMode,
  WindowSize
} from '../../shared/settingsDefaults'

export {
  DEFAULT_ICON,
  DEFAULT_SETTINGS,
  DEFAULT_SHORTCUTS,
  DEFAULT_WINDOW_SIZE,
  WINDOW_SIZE_LIMITS,
  mergeSettings,
  normalizeWindowSize
} from '../../shared/settingsDefaults'

export type StorageInfo = {
  currentPath: string
  defaultPath: string
  isCustom: boolean
}

export type StoragePathResult = {
  ok: boolean
  error?: string
  restarting?: boolean
  cancelled?: boolean
}

export type SettingsSaveResult = {
  settings: import('../../shared/settingsDefaults').AppSettings
  shortcutError?: string
  restarting?: boolean
}

export type TodoApi = {
  getTasks: () => Promise<Task[]>
  saveTasks: (tasks: Task[]) => Promise<Task[]>
  getSettings: () => Promise<import('../../shared/settingsDefaults').AppSettings>
  saveSettings: (
    settings: Partial<import('../../shared/settingsDefaults').AppSettings>
  ) => Promise<SettingsSaveResult>
  setPinned: (pinned: boolean) => Promise<boolean>
  minimize: () => Promise<void>
  quit: () => Promise<void>
  refreshWindowShape: () => Promise<void>
  startWindowDrag: (screenX: number, screenY: number) => void
  moveWindowDrag: (screenX: number, screenY: number) => void
  endWindowDrag: () => void
  setWindowSize: (size: WindowSize) => Promise<WindowSize>
  getStorageInfo: () => Promise<StorageInfo>
  pickStoragePath: () => Promise<StoragePathResult>
  resetStoragePath: () => Promise<StoragePathResult>
  onQuickAdd: (callback: () => void) => () => void
  onTasksChanged: (callback: (tasks: Task[]) => void) => () => void
  onSelectionCaptured: (callback: (task: Task) => void) => () => void
  onSelectionCaptureFailed: (callback: () => void) => () => void
}

declare global {
  interface Window {
    todoApi: TodoApi
  }
}

export {}
