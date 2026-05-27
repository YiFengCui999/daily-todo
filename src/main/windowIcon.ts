import { app, BrowserWindow, nativeImage } from 'electron'
import type { NativeImage } from 'electron'
import { existsSync } from 'fs'
import { join } from 'path'
import type { IconSettings } from '../shared/settingsDefaults'
import { getCustomIconPath, hasCustomIconFile } from './iconStorage'

function getDefaultIconPath(): string {
  const candidates = app.isPackaged
    ? [join(process.resourcesPath, 'icon.png')]
    : [join(__dirname, '../../resources/icon.png'), join(process.cwd(), 'resources/icon.png')]

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }

  return ''
}

function resolveWindowIcon(icon: IconSettings): NativeImage | null {
  if (icon.mode === 'image') {
    if (hasCustomIconFile()) {
      const customImage = nativeImage.createFromPath(getCustomIconPath())
      if (!customImage.isEmpty()) return customImage
    }

    if (icon.imageData) {
      const dataImage = nativeImage.createFromDataURL(icon.imageData)
      if (!dataImage.isEmpty()) return dataImage
    }
  }

  const defaultPath = getDefaultIconPath()
  if (!defaultPath) return null

  const defaultImage = nativeImage.createFromPath(defaultPath)
  return defaultImage.isEmpty() ? null : defaultImage
}

export function applyWindowIcon(win: BrowserWindow | null, icon: IconSettings): void {
  if (!win || win.isDestroyed()) return

  const image = resolveWindowIcon(icon)
  if (image) {
    win.setIcon(image)
  }
}
