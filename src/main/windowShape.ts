import type { BrowserWindow } from 'electron'
import koffi from 'koffi'
import { isWindowDragging } from './windowDrag'

const WINDOW_CORNER_RADIUS = 18
const DWMWA_NCRENDERING_POLICY = 2
const DWMNCRP_DISABLED = 1
const DWMWA_WINDOW_CORNER_PREFERENCE = 33
const DWMWCP_DONOTROUND = 1
const DWMWA_BORDER_COLOR = 34
const DWMWA_VISIBLE_FRAME_BORDER_THICKNESS = 37
const DWMWA_SYSTEMBACKDROP_TYPE = 38
const DWMSBT_NONE = 1
const DWMWA_COLOR_NONE = 0xfffffffe

const WM_NCACTIVATE = 0x0086
const WM_NCPAINT = 0x0085

const gdi32 = koffi.load('gdi32.dll')
const user32 = koffi.load('user32.dll')
const dwmapi = koffi.load('dwmapi.dll')

const CreateRoundRectRgn = gdi32.func(
  'void* __stdcall CreateRoundRectRgn(int nLeftRect, int nTopRect, int nRightRect, int nBottomRect, int nWidthEllipse, int nHeightEllipse)'
)
const SetWindowRgn = user32.func('int __stdcall SetWindowRgn(void* hWnd, void* hRgn, bool bRedraw)')
const InvalidateRect = user32.func('bool __stdcall InvalidateRect(void* hWnd, void* lpRect, bool bErase)')
const DwmSetWindowAttribute = dwmapi.func(
  'long __stdcall DwmSetWindowAttribute(void* hwnd, uint32 dwAttribute, void* pvAttribute, uint32 cbAttribute)'
)

export function isWindows11OrLater(): boolean {
  if (process.platform !== 'win32') return false
  const build = Number(process.getSystemVersion().split('.')[2] ?? 0)
  return build >= 22000
}

const shapeUpdateTimers = new WeakMap<BrowserWindow, NodeJS.Timeout[]>()
const dwmAttrsApplied = new WeakSet<BrowserWindow>()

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

function readWParamTruthy(wParam: Buffer): boolean {
  if (wParam.length >= 8) {
    return wParam.readBigUInt64LE(0) !== 0n
  }
  if (wParam.length >= 4) {
    return wParam.readUInt32LE(0) !== 0
  }
  return false
}

function refreshTransparentWindowState(win: BrowserWindow): void {
  win.setBackgroundColor('#00000000')
  win.setOpacity(1)
  if (isWindows11OrLater()) {
    win.setBackgroundMaterial('none')
  }
}

function applyDwmFramelessAttrs(hwnd: unknown): void {
  const ncPolicy = Buffer.alloc(4)
  ncPolicy.writeInt32LE(DWMNCRP_DISABLED, 0)
  DwmSetWindowAttribute(hwnd, DWMWA_NCRENDERING_POLICY, ncPolicy, 4)

  const cornerPref = Buffer.alloc(4)
  cornerPref.writeInt32LE(DWMWCP_DONOTROUND, 0)
  DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, cornerPref, 4)

  const backdrop = Buffer.alloc(4)
  backdrop.writeInt32LE(DWMSBT_NONE, 0)
  DwmSetWindowAttribute(hwnd, DWMWA_SYSTEMBACKDROP_TYPE, backdrop, 4)

  const borderColor = Buffer.alloc(4)
  borderColor.writeUInt32LE(DWMWA_COLOR_NONE, 0)
  DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, borderColor, 4)

  const frameThickness = Buffer.alloc(4)
  frameThickness.writeInt32LE(0, 0)
  DwmSetWindowAttribute(hwnd, DWMWA_VISIBLE_FRAME_BORDER_THICKNESS, frameThickness, 4)
}

function applyWinRoundedRegion(
  win: BrowserWindow,
  hwnd: unknown,
  radius: number,
  refreshDwm = false
): void {
  if (refreshDwm || !dwmAttrsApplied.has(win)) {
    applyDwmFramelessAttrs(hwnd)
    dwmAttrsApplied.add(win)
  }

  const [width, height] = win.getContentSize()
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

  applyWinRoundedRegion(win, hwnd, radius)
}

export function scheduleRoundedWindowShape(win: BrowserWindow, radius = WINDOW_CORNER_RADIUS): void {
  if (!isWindowAlive(win)) return

  clearShapeUpdateTimers(win)

  const update = (): void => {
    if (!isWindowAlive(win)) return
    applyRoundedWindowShape(win, radius)
  }

  const timers: NodeJS.Timeout[] = []
  update()
  const delays = win.isFocused() ? [16, 80] : [16, 80, 200, 450]
  for (const delay of delays) {
    timers.push(setTimeout(update, delay))
  }
  shapeUpdateTimers.set(win, timers)
}

function refreshBlurTransparency(win: BrowserWindow, radius: number): void {
  if (!isWindowAlive(win)) return

  refreshTransparentWindowState(win)

  const hwnd = hwndFromWindow(win)
  if (hwnd) {
    applyWinRoundedRegion(win, hwnd, radius, true)
  }

  scheduleRoundedWindowShape(win, radius)
}

export function bindRoundedWindowShape(win: BrowserWindow, radius = WINDOW_CORNER_RADIUS): void {
  const update = (): void => {
    if (!isWindowAlive(win)) return
    applyRoundedWindowShape(win, radius)
  }

  const schedule = (): void => {
    if (!isWindowAlive(win)) return
    scheduleRoundedWindowShape(win, radius)
  }

  win.once('closed', () => {
    clearShapeUpdateTimers(win)
    dwmAttrsApplied.delete(win)
  })

  const revealWindow = (): void => {
    if (!isWindowAlive(win)) return
    scheduleRoundedWindowShape(win, radius)
    if (!win.isVisible()) {
      win.show()
      scheduleRoundedWindowShape(win, radius)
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
  win.on('blur', () => {
    refreshBlurTransparency(win, radius)
  })
  win.on('resize', () => {
    if (isWindowDragging()) return
    update()
  })
  win.on('restore', schedule)
  win.on('maximize', schedule)

  if (process.platform === 'win32') {
    win.hookWindowMessage(WM_NCACTIVATE, (wParam) => {
      if (!readWParamTruthy(wParam)) {
        refreshBlurTransparency(win, radius)
      }
      return 1
    })
    win.hookWindowMessage(WM_NCPAINT, () => {
      if (!win.isFocused()) {
        return 0
      }
    })
  }
}
