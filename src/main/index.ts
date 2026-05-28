import { app, BrowserWindow, dialog, globalShortcut, ipcMain, screen } from 'electron'
import { join } from 'path'
import { captureDirectSelectionSync, captureForegroundHwnd, captureSelectedText, type CaptureMode } from './captureSelection'
import { applyDataPath, getDataStore, getStorageInfo, initDataStore } from './dataStore'
import { mergeSettings, readSettings, type AppSettings, type ShortcutSettings } from './settings'
import { DEFAULT_WINDOW_SIZE, normalizeWindowSize, WINDOW_SIZE_LIMITS, type WindowSize } from '../shared/settingsDefaults'
import { bindRoundedWindowShape, applyRoundedWindowShape, scheduleRoundedWindowShape } from './windowShape'
import { beginWindowDrag, endWindowDrag, isWindowDragging, moveWindowDrag } from './windowDrag'
import { applyWindowIcon } from './windowIcon'
import {
  shouldRestartForIconChange,
  syncCustomIconFromSettings
} from './iconStorage'
import { applyLaunchAtStartup } from './autoLaunch'
import { migrateLegacyDailyTodoStore } from './migrateLegacyStore'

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

let mainWindow: BrowserWindow | null = null

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function pushTasks(tasks: Task[]): void {
  getDataStore<StoreSchema>().set('tasks', tasks)
  mainWindow?.webContents.send('tasks-changed', tasks)
}

function addTaskFromSelection(title: string): Task | null {
  const trimmed = title.trim()
  if (!trimmed) return null

  const task: Task = {
    id: createId(),
    title: trimmed,
    done: false,
    priority: 'medium',
    createdAt: new Date().toISOString()
  }
  const next = [task, ...getDataStore<StoreSchema>().get('tasks')]
  pushTasks(next)
  return task
}

function applyWindowSize(size: WindowSize): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  const next = normalizeWindowSize(size)
  mainWindow.setSize(next.width, next.height, true)
  applyRoundedWindowShape(mainWindow)
}

function createWindow(): void {
  const settings = readSettings(() => getDataStore<StoreSchema>().get('settings'))
  const { width: workAreaWidth } = screen.getPrimaryDisplay().workAreaSize
  const windowSize = settings.windowSize

  syncCustomIconFromSettings(settings.icon)

  mainWindow = new BrowserWindow({
    width: windowSize.width,
    height: windowSize.height,
    minWidth: WINDOW_SIZE_LIMITS.minWidth,
    minHeight: WINDOW_SIZE_LIMITS.minHeight,
    x: workAreaWidth - windowSize.width - 20,
    y: 40,
    show: false,
    frame: false,
    transparent: true,
    thickFrame: false,
    backgroundColor: '#00000000',
    roundedCorners: false,
    backgroundMaterial: 'none',
    hasShadow: false,
    resizable: true,
    alwaysOnTop: settings.pinned,
    skipTaskbar: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })

  mainWindow.setBackgroundColor('#00000000')
  mainWindow.setOpacity(1)
  applyWindowIcon(mainWindow, settings.icon)
  bindRoundedWindowShape(mainWindow)

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    const devUrl = process.env['ELECTRON_RENDERER_URL']
    void mainWindow.loadURL(devUrl).catch(() => {
      mainWindow?.loadFile(join(__dirname, '../renderer/index.html'))
    })
    mainWindow.webContents.once('did-fail-load', (_event, _code, _desc, url) => {
      if (url === devUrl) {
        mainWindow?.loadFile(join(__dirname, '../renderer/index.html'))
      }
    })
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function applyPinned(pinned: boolean): void {
  if (!mainWindow) return
  mainWindow.setAlwaysOnTop(pinned, 'screen-saver')
  const current = readSettings(() => getDataStore<StoreSchema>().get('settings'))
  getDataStore<StoreSchema>().set('settings', { ...current, pinned })
}

function triggerQuickAdd(): void {
  mainWindow?.show()
  mainWindow?.focus()
  mainWindow?.webContents.send('quick-add')
}

function finishSelectionCapture(text: string): void {
  const task = addTaskFromSelection(text)
  if (!task) {
    mainWindow?.webContents.send('selection-capture-failed')
    return
  }
  mainWindow?.webContents.send('selection-captured', task)
}

function triggerSelectionCapture(): void {
  const targetHwnd = captureForegroundHwnd()
  const settings = readSettings(() => getDataStore<StoreSchema>().get('settings'))
  const excludeHwnd = mainWindow?.getNativeWindowHandle() ?? null
  const mode = settings.captureMode as CaptureMode

  if (mode !== 'clipboard') {
    const direct = captureDirectSelectionSync(excludeHwnd, targetHwnd)
    if (direct) {
      finishSelectionCapture(direct)
      return
    }
  }

  void handleSelectionCapture(targetHwnd)
}

function registerShortcut(accelerator: string, handler: () => void): boolean {
  if (!accelerator) return false
  return globalShortcut.register(accelerator, handler)
}

function registerShortcutsFromSettings(settings: AppSettings): string | null {
  globalShortcut.unregisterAll()

  const quickOk = registerShortcut(settings.shortcuts.quickAdd, triggerQuickAdd)
  const captureOk = registerShortcut(settings.shortcuts.captureSelection, triggerSelectionCapture)

  if (!quickOk || !captureOk) {
    globalShortcut.unregisterAll()
    const fallback = mergeSettings({})
    registerShortcut(fallback.shortcuts.quickAdd, triggerQuickAdd)
    registerShortcut(fallback.shortcuts.captureSelection, triggerSelectionCapture)
    getDataStore<StoreSchema>().set('settings', { ...settings, shortcuts: fallback.shortcuts })

    if (!quickOk && !captureOk) {
      return '快捷键注册失败，已恢复默认设置，请检查是否与其他软件冲突'
    }
    if (!quickOk) {
      return `快速添加快捷键 ${settings.shortcuts.quickAdd} 注册失败，已恢复默认`
    }
    return `选中添加快捷键 ${settings.shortcuts.captureSelection} 注册失败，已恢复默认`
  }

  return null
}

async function handleSelectionCapture(targetHwnd: unknown): Promise<void> {
  const settings = readSettings(() => getDataStore<StoreSchema>().get('settings'))
  const excludeHwnd = mainWindow?.getNativeWindowHandle() ?? null
  const text = await captureSelectedText(
    excludeHwnd,
    targetHwnd,
    settings.captureMode as CaptureMode
  )
  if (!text) {
    mainWindow?.webContents.send('selection-capture-failed')
    return
  }

  finishSelectionCapture(text)
}

function restartApp(): void {
  setImmediate(() => {
    app.relaunch()
    app.exit(0)
  })
}

app.whenReady().then(() => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.karin.todo-list')
  }

  initDataStore()
  migrateLegacyDailyTodoStore(getDataStore())
  const settings = readSettings(() => getDataStore<StoreSchema>().get('settings'))
  applyLaunchAtStartup(settings.launchAtStartup)
  createWindow()
  registerShortcutsFromSettings(settings)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

ipcMain.handle('tasks:get', () => getDataStore<StoreSchema>().get('tasks'))

ipcMain.handle('tasks:save', (_event, tasks: Task[]) => {
  pushTasks(tasks)
  return tasks
})

ipcMain.handle('settings:get', () => readSettings(() => getDataStore<StoreSchema>().get('settings')))

ipcMain.handle('settings:save', (_event, partial: Partial<AppSettings>) => {
  const current = readSettings(() => getDataStore<StoreSchema>().get('settings'))
  const next = mergeSettings({ ...current, ...partial })

  let shortcutError: string | undefined

  if (partial.shortcuts) {
    shortcutError = registerShortcutsFromSettings(next) ?? undefined
    if (shortcutError) {
      const rolledBack = readSettings(() => getDataStore<StoreSchema>().get('settings'))
      getDataStore<StoreSchema>().set('settings', mergeSettings({ ...next, shortcuts: rolledBack.shortcuts }))
      return { settings: readSettings(() => getDataStore<StoreSchema>().get('settings')), shortcutError }
    }
  }

  getDataStore<StoreSchema>().set('settings', next)

  if (typeof partial.pinned === 'boolean') applyPinned(partial.pinned)

  if (partial.windowSize) applyWindowSize(next.windowSize)

  if (typeof partial.launchAtStartup === 'boolean') {
    applyLaunchAtStartup(next.launchAtStartup)
  }

  let restarting = false

  if (partial.icon) {
    restarting = shouldRestartForIconChange(current.icon, next.icon)
    try {
      syncCustomIconFromSettings(next.icon)
      applyWindowIcon(mainWindow, next.icon)
    } catch (error) {
      return {
        settings: readSettings(() => getDataStore<StoreSchema>().get('settings')),
        shortcutError: error instanceof Error ? error.message : '图标保存失败',
        restarting: false
      }
    }
  }

  const result = {
    settings: readSettings(() => getDataStore<StoreSchema>().get('settings')),
    shortcutError,
    restarting
  }

  if (restarting && !shortcutError) {
    restartApp()
  }

  return result
})

ipcMain.handle('storage:get-info', () => getStorageInfo())

ipcMain.handle('storage:pick-and-apply', async () => {
  if (!mainWindow) return { ok: false, error: '窗口未就绪' }

  const picked = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'createDirectory'],
    title: '选择数据存储目录'
  })

  if (picked.canceled || !picked.filePaths[0]) {
    return { ok: false, cancelled: true }
  }

  const targetPath = picked.filePaths[0]
  const confirmed = await dialog.showMessageBox(mainWindow, {
    type: 'question',
    buttons: ['取消', '确认迁移'],
    defaultId: 1,
    cancelId: 0,
    title: '迁移数据',
    message: '确定将数据迁移到新目录吗？',
    detail: `目标路径：\n${targetPath}\n\n迁移完成后应用会自动重启。`
  })

  if (confirmed.response !== 1) {
    return { ok: false, cancelled: true }
  }

  const result = applyDataPath(targetPath)
  if (result.ok && result.restarting) {
    restartApp()
  }

  return result
})

ipcMain.handle('storage:reset-path', async () => {
  const info = getStorageInfo()
  if (!info.isCustom) {
    return { ok: true }
  }

  if (!mainWindow) return { ok: false, error: '窗口未就绪' }

  const confirmed = await dialog.showMessageBox(mainWindow, {
    type: 'question',
    buttons: ['取消', '恢复默认'],
    defaultId: 1,
    cancelId: 0,
    title: '恢复默认存储路径',
    message: '确定恢复到默认数据目录吗？',
    detail: `默认路径：\n${info.defaultPath}\n\n当前数据会迁移回去，完成后应用会自动重启。`
  })

  if (confirmed.response !== 1) {
    return { ok: false, cancelled: true }
  }

  const result = applyDataPath(null)
  if (result.ok && result.restarting) {
    restartApp()
  }

  return result
})

ipcMain.handle('window:set-pinned', (_event, pinned: boolean) => {
  applyPinned(pinned)
  return pinned
})

ipcMain.handle('window:minimize', () => {
  mainWindow?.minimize()
})

ipcMain.handle('window:quit', () => {
  app.quit()
})

ipcMain.handle('window:refresh-shape', () => {
  if (mainWindow && !mainWindow.isDestroyed()) applyRoundedWindowShape(mainWindow)
})

ipcMain.on('window:drag-start', (event, screenX: number, screenY: number) => {
  const win = BrowserWindow.fromWebContents(event.sender)
  if (win && !win.isDestroyed()) beginWindowDrag(win, screenX, screenY)
})

ipcMain.on('window:drag-move', (_event, screenX: number, screenY: number) => {
  if (!isWindowDragging()) return
  moveWindowDrag(screenX, screenY)
})

ipcMain.on('window:drag-end', (event) => {
  const win = endWindowDrag() ?? BrowserWindow.fromWebContents(event.sender)
  if (win && !win.isDestroyed()) {
    scheduleRoundedWindowShape(win)
  }
})

ipcMain.handle('window:set-size', (_event, size: WindowSize) => {
  const next = normalizeWindowSize(size)
  applyWindowSize(next)
  return next
})
