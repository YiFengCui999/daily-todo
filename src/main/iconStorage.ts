import { existsSync, unlinkSync, writeFileSync } from 'fs'
import { join } from 'path'
import type { IconSettings } from '../shared/settingsDefaults'
import { getDataDirectory } from './dataStore'

const CUSTOM_ICON_FILE = 'app-icon.png'

export function getCustomIconPath(): string {
  return join(getDataDirectory(), CUSTOM_ICON_FILE)
}

export function hasCustomIconFile(): boolean {
  return existsSync(getCustomIconPath())
}

export function saveCustomIconFromDataUrl(dataUrl: string): void {
  const match = /^data:image\/[\w+.-]+;base64,(.+)$/.exec(dataUrl)
  if (!match) {
    throw new Error('无效的图片数据')
  }

  writeFileSync(getCustomIconPath(), Buffer.from(match[1], 'base64'))
}

export function removeCustomIconFile(): void {
  const path = getCustomIconPath()
  if (existsSync(path)) {
    unlinkSync(path)
  }
}

export function syncCustomIconFromSettings(icon: IconSettings): void {
  if (icon.mode === 'image' && icon.imageData) {
    saveCustomIconFromDataUrl(icon.imageData)
    return
  }

  removeCustomIconFile()
}

export function shouldRestartForIconChange(current: IconSettings, next: IconSettings): boolean {
  if (current.mode !== next.mode) {
    return current.mode === 'image' || next.mode === 'image'
  }

  if (next.mode === 'image') {
    return current.imageData !== next.imageData
  }

  return false
}
