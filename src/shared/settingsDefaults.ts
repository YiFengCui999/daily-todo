export function normalizeBackgroundColor(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!/^#[0-9a-fA-F]{6}$/.test(trimmed)) return null
  return trimmed.toLowerCase()
}

export type ThemeMode = 'light' | 'dark'

export type WindowSize = {
  width: number
  height: number
}

export const WINDOW_SIZE_LIMITS = {
  minWidth: 320,
  minHeight: 440,
  maxWidth: 720,
  maxHeight: 960
} as const

export const DEFAULT_WINDOW_SIZE: WindowSize = {
  width: 420,
  height: 600
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.round(Math.min(max, Math.max(min, parsed)))
}

export function normalizeWindowSize(value: unknown): WindowSize {
  if (!value || typeof value !== 'object') return DEFAULT_WINDOW_SIZE
  const candidate = value as Partial<WindowSize>
  return {
    width: clampNumber(
      candidate.width,
      WINDOW_SIZE_LIMITS.minWidth,
      WINDOW_SIZE_LIMITS.maxWidth,
      DEFAULT_WINDOW_SIZE.width
    ),
    height: clampNumber(
      candidate.height,
      WINDOW_SIZE_LIMITS.minHeight,
      WINDOW_SIZE_LIMITS.maxHeight,
      DEFAULT_WINDOW_SIZE.height
    )
  }
}

export type CaptureMode = 'selection' | 'clipboard'

export type IconShape = 'rounded' | 'circle' | 'square'

export type IconMode = 'letter' | 'image'

export type IconSettings = {
  mode: IconMode
  letter: string
  colorStart: string
  colorEnd: string
  shape: IconShape
  size: number
  imageData?: string
}

export type ShortcutSettings = {
  quickAdd: string
  captureSelection: string
}

export type AppSettings = {
  appTitle: string
  pinned: boolean
  opacity: number
  theme: ThemeMode
  backgroundColor: string | null
  titleColor: string | null
  windowSize: WindowSize
  launchAtStartup: boolean
  captureMode: CaptureMode
  icon: IconSettings
  shortcuts: ShortcutSettings
}

export const DEFAULT_ICON: IconSettings = {
  mode: 'letter',
  letter: 'T',
  colorStart: '#8b5cf6',
  colorEnd: '#ec4899',
  shape: 'rounded',
  size: 28
}

export const DEFAULT_SHORTCUTS: ShortcutSettings = {
  quickAdd: 'CommandOrControl+Shift+N',
  captureSelection: 'CommandOrControl+Alt+P'
}

export const DEFAULT_SETTINGS: AppSettings = {
  appTitle: 'Daily Todo',
  pinned: false,
  opacity: 0.96,
  theme: 'light',
  backgroundColor: null,
  titleColor: null,
  windowSize: DEFAULT_WINDOW_SIZE,
  launchAtStartup: false,
  captureMode: 'selection',
  icon: DEFAULT_ICON,
  shortcuts: DEFAULT_SHORTCUTS
}

export function mergeSettings(stored?: Partial<AppSettings> | null): AppSettings {
  const value = stored ?? {}
  const mergedIcon = { ...DEFAULT_ICON, ...value.icon }
  if (mergedIcon.imageData && mergedIcon.mode !== 'image') {
    mergedIcon.mode = 'image'
  }
  if (!mergedIcon.imageData && !value.icon?.mode) {
    mergedIcon.mode = 'letter'
  }
  return {
    ...DEFAULT_SETTINGS,
    ...value,
    appTitle: value.appTitle?.trim() || DEFAULT_SETTINGS.appTitle,
    theme: value.theme === 'dark' ? 'dark' : DEFAULT_SETTINGS.theme,
    backgroundColor: normalizeBackgroundColor(value.backgroundColor),
    titleColor: normalizeBackgroundColor(value.titleColor),
    windowSize: normalizeWindowSize(value.windowSize),
    launchAtStartup:
      typeof value.launchAtStartup === 'boolean'
        ? value.launchAtStartup
        : DEFAULT_SETTINGS.launchAtStartup,
    icon: mergedIcon,
    shortcuts: { ...DEFAULT_SHORTCUTS, ...value.shortcuts }
  }
}
