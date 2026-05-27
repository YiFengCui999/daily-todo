import type { BrowserWindow } from 'electron'
import koffi from 'koffi'

const WINDOW_CORNER_RADIUS = 18
const DWMWA_NCRENDERING_POLICY = 2
const DWMNCRP_DISABLED = 1
const DWMWA_WINDOW_CORNER_PREFERENCE = 33
const DWMWCP_DONOTROUND = 1
const DWMWCP_ROUND = 2
const DWMWA_BORDER_COLOR = 34
const DWMWA_VISIBLE_FRAME_BORDER_THICKNESS = 37
const DWMWA_COLOR_NONE = 0xfffffffe

const SWP_NOMOVE = 0x0002
const SWP_NOSIZE = 0x0001
const SWP_NOZORDER = 0x0004
const SWP_FRAMECHANGED = 0x0020
const SWP_NOACTIVATE = 0x0010

const gdi32 = koffi.load('gdi32.dll')
const user32 = koffi.load('user32.dll')
const dwmapi = koffi.load('dwmapi.dll')

const RECT = koffi.struct('RECT', {
  left: 'int32',
  top: 'int32',
  right: 'int32',
  bottom: 'int32'
})

const CreateRoundRectRgn = gdi32.func(
  'void* __stdcall CreateRoundRectRgn(int nLeftRect, int nTopRect, int nRightRect, int nBottomRect, int nWidthEllipse, int nHeightEllipse)'
)
const SetWindowRgn = user32.func('int __stdcall SetWindowRgn(void* hWnd, void* hRgn, bool bRedraw)')
const GetClientRect = user32.func('bool __stdcall GetClientRect(void* hWnd, _Out_ RECT* lpRect)')
const InvalidateRect = user32.func('bool __stdcall InvalidateRect(void* hWnd, void* lpRect, bool bErase)')
const SetWindowPos = user32.func(
  'bool __stdcall SetWindowPos(void* hWnd, void* hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags)'
)
const DwmSetWindowAttribute = dwmapi.func(
  'long __stdcall DwmSetWindowAttribute(void* hwnd, uint32 dwAttribute, void* pvAttribute, uint32 cbAttribute)'
)

export function isWindows11OrLater(): boolean {
  if (process.platform !== 'win32') return false
  const build = Number(process.getSystemVersion().split('.')[2] ?? 0)
  return build >= 22000
}

const shapeUpdateTimers = new WeakMap<BrowserWindow, NodeJS.Timeout[]>()

function isWindowAlive(win: BrowserWindow): boolean {
  return !win.isDestroyed()
}

function clearShapeUpdateTimers(win: BrowserWindow): void {
  const timers = shapeUpdateTimers.get(win)
  if (!timers) return
  for (const timer of timers) clearTimeout(timer)
  shapeUpdateTimers.delete(win)
}

function hwndFromWindow(win: BrowserWindow): unknown {
  if (!isWindowAlive(win)) return null
  return win.getNativeWindowHandle()
}

function refreshWindowFrame(hwnd: unknown): void {
  SetWindowPos(
    hwnd,
    null,
    0,
    0,
    0,
    0,
    SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED | SWP_NOACTIVATE
  )
}

function applyDwmFramelessAttrs(hwnd: unknown): void {
  const ncPolicy = Buffer.alloc(4)
  ncPolicy.writeInt32LE(DWMNCRP_DISABLED, 0)
  DwmSetWindowAttribute(hwnd, DWMWA_NCRENDERING_POLICY, ncPolicy, 4)

  const cornerPref = Buffer.alloc(4)
  cornerPref.writeInt32LE(DWMWCP_DONOTROUND, 0)
  DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, cornerPref, 4)
}

function applyWin11NativeRoundedCorners(hwnd: unknown): void {
  const ncPolicy = Buffer.alloc(4)
  ncPolicy.writeInt32LE(DWMNCRP_DISABLED, 0)
  DwmSetWindowAttribute(hwnd, DWMWA_NCRENDERING_POLICY, ncPolicy, 4)

  const cornerPref = Buffer.alloc(4)
  cornerPref.writeInt32LE(DWMWCP_ROUND, 0)
  DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, cornerPref, 4)

  const borderColor = Buffer.alloc(4)
  borderColor.writeUInt32LE(DWMWA_COLOR_NONE, 0)
  DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, borderColor, 4)

  const frameThickness = Buffer.alloc(4)
  frameThickness.writeInt32LE(0, 0)
  DwmSetWindowAttribute(hwnd, DWMWA_VISIBLE_FRAME_BORDER_THICKNESS, frameThickness, 4)

  // Win11 manages rounded corners via DWM; a custom region fights inactive-state painting.
  SetWindowRgn(hwnd, null, true)
  refreshWindowFrame(hwnd)
  InvalidateRect(hwnd, null, true)
}

function applyWin10RoundedRegion(win: BrowserWindow, hwnd: unknown, radius: number): void {
  applyDwmFramelessAttrs(hwnd)

  const rect = {
    left: 0,
    top: 0,
    right: 0,
    bottom: 0
  }

  if (!GetClientRect(hwnd, rect)) {
    const [width, height] = win.getContentSize()
    rect.right = width
    rect.bottom = height
  }

  const width = rect.right - rect.left
  const height = rect.bottom - rect.top
  if (width <= 0 || height <= 0) return

  const ellipse = Math.max(radius * 2, 2)
  const rgn = CreateRoundRectRgn(0, 0, width + 1, height + 1, ellipse, ellipse)
  if (!rgn) return

  SetWindowRgn(hwnd, rgn, true)
  InvalidateRect(hwnd, null, true)
}

export function applyRoundedWindowShape(win: BrowserWindow, radius = WINDOW_CORNER_RADIUS): void {
  if (process.platform !== 'win32') return
  if (!isWindowAlive(win)) return

  const hwnd = hwndFromWindow(win)
  if (!hwnd) return

  if (isWindows11OrLater()) {
    applyWin11NativeRoundedCorners(hwnd)
    return
  }

  applyWin10RoundedRegion(win, hwnd, radius)
}

function scheduleShapeUpdates(win: BrowserWindow, radius: number): void {
  if (!isWindowAlive(win)) return

  clearShapeUpdateTimers(win)

  const update = (): void => {
    if (!isWindowAlive(win)) return
    applyRoundedWindowShape(win, radius)
  }

  const timers: NodeJS.Timeout[] = []
  update()
  const delays = win.isFocused() ? [16, 80, 200, 400] : [16, 80, 200, 400, 800, 1200]
  for (const delay of delays) {
    timers.push(setTimeout(update, delay))
  }
  shapeUpdateTimers.set(win, timers)
}

export function bindRoundedWindowShape(win: BrowserWindow, radius = WINDOW_CORNER_RADIUS): void {
  const update = (): void => {
    if (!isWindowAlive(win)) return
    applyRoundedWindowShape(win, radius)
  }

  const schedule = (): void => {
    if (!isWindowAlive(win)) return
    scheduleShapeUpdates(win, radius)
  }

  win.once('closed', () => {
    clearShapeUpdateTimers(win)
  })

  const revealWindow = (): void => {
    if (!isWindowAlive(win)) return
    scheduleShapeUpdates(win, radius)
    if (!win.isVisible()) {
      win.show()
      scheduleShapeUpdates(win, radius)
    }
  }

  win.once('ready-to-show', schedule)

  if (win.webContents.isLoading()) {
    win.webContents.once('did-finish-load', revealWindow)
  } else {
    revealWindow()
  }

  win.webContents.on('did-finish-load', schedule)
  win.webContents.on('dom-ready', schedule)
  win.on('show', schedule)
  win.on('focus', schedule)
  win.on('blur', schedule)
  win.on('resize', update)
  win.on('restore', schedule)
  win.on('maximize', schedule)

  if (process.platform === 'win32') {
    win.hookWindowMessage(0x0006, schedule)
    win.hookWindowMessage(0x0086, schedule)
  }
}
