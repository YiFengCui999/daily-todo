import {
  DEFAULT_SETTINGS,
  mergeSettings,
  type AppSettings,
  type ShortcutSettings
} from '../shared/settingsDefaults'

export { DEFAULT_SETTINGS, mergeSettings }
export type { AppSettings, ShortcutSettings }

export function readSettings(storeGet: () => Partial<AppSettings> | undefined): AppSettings {
  return mergeSettings(storeGet())
}
