import type { AppSettings, ThemeMode } from '../types'

export const THEME_TITLE_COLORS: Record<ThemeMode, string> = {
  light: '#1e1b4b',
  dark: '#ece8fa'
}

export const THEME_BACKGROUND_COLORS: Record<ThemeMode, string> = {
  light: '#f5f0ff',
  dark: '#18152a'
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const value = parseInt(hex.slice(1), 16)
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255
  }
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((channel) => clamp(Math.round(channel), 0, 255).toString(16).padStart(2, '0'))
    .join('')}`
}

function mixColor(hex: string, ratio: number): string {
  const { r, g, b } = hexToRgb(hex)
  const target = ratio >= 0 ? 255 : 0
  const factor = Math.abs(ratio)
  return rgbToHex(r + (target - r) * factor, g + (target - g) * factor, b + (target - b) * factor)
}

export function buildBackgroundGradient(color: string, theme: ThemeMode): string {
  if (theme === 'dark') {
    return `linear-gradient(160deg, ${mixColor(color, 0.06)} 0%, ${color} 45%, ${mixColor(color, -0.18)} 100%)`
  }
  return `linear-gradient(160deg, ${mixColor(color, 0.12)} 0%, ${color} 45%, ${mixColor(color, -0.06)} 100%)`
}

export function applyAppearance(
  settings: Pick<AppSettings, 'theme' | 'backgroundColor' | 'titleColor'>
): void {
  const root = document.documentElement
  root.dataset.theme = settings.theme

  if (settings.backgroundColor) {
    root.style.setProperty('--bg-app', buildBackgroundGradient(settings.backgroundColor, settings.theme))
  } else {
    root.style.removeProperty('--bg-app')
  }

  if (settings.titleColor) {
    root.style.setProperty('--app-title-color', settings.titleColor)
  } else {
    root.style.removeProperty('--app-title-color')
  }
}
