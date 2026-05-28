import { BrowserWindow } from 'electron'

type DragSession = {
  win: BrowserWindow
  offsetX: number
  offsetY: number
  width: number
  height: number
}

let dragSession: DragSession | null = null

export function beginWindowDrag(win: BrowserWindow, screenX: number, screenY: number): void {
  if (win.isDestroyed()) return

  const bounds = win.getBounds()
  dragSession = {
    win,
    offsetX: screenX - bounds.x,
    offsetY: screenY - bounds.y,
    width: bounds.width,
    height: bounds.height
  }
}

export function moveWindowDrag(screenX: number, screenY: number): void {
  if (!dragSession || dragSession.win.isDestroyed()) {
    dragSession = null
    return
  }

  dragSession.win.setBounds({
    x: Math.round(screenX - dragSession.offsetX),
    y: Math.round(screenY - dragSession.offsetY),
    width: dragSession.width,
    height: dragSession.height
  })
}

export function endWindowDrag(): BrowserWindow | null {
  const win = dragSession?.win ?? null
  dragSession = null
  if (win && win.isDestroyed()) return null
  return win
}

export function isWindowDragging(): boolean {
  return dragSession != null
}
