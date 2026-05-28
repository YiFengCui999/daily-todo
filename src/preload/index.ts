import { contextBridge, ipcRenderer } from 'electron'
import type { AppSettings, SettingsSaveResult, StorageInfo, StoragePathResult, Task, WindowSize } from '../renderer/src/types'

const todoApi = {
  getTasks: (): Promise<Task[]> => ipcRenderer.invoke('tasks:get'),
  saveTasks: (tasks: Task[]): Promise<Task[]> => ipcRenderer.invoke('tasks:save', tasks),
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings: Partial<AppSettings>): Promise<SettingsSaveResult> =>
    ipcRenderer.invoke('settings:save', settings),
  setPinned: (pinned: boolean): Promise<boolean> => ipcRenderer.invoke('window:set-pinned', pinned),
  minimize: (): Promise<void> => ipcRenderer.invoke('window:minimize'),
  quit: (): Promise<void> => ipcRenderer.invoke('window:quit'),
  refreshWindowShape: (): Promise<void> => ipcRenderer.invoke('window:refresh-shape'),
  startWindowDrag: (screenX: number, screenY: number): void =>
    ipcRenderer.send('window:drag-start', screenX, screenY),
  moveWindowDrag: (screenX: number, screenY: number): void =>
    ipcRenderer.send('window:drag-move', screenX, screenY),
  endWindowDrag: (): void => ipcRenderer.send('window:drag-end'),
  setWindowSize: (size: WindowSize): Promise<WindowSize> => ipcRenderer.invoke('window:set-size', size),
  getStorageInfo: (): Promise<StorageInfo> => ipcRenderer.invoke('storage:get-info'),
  pickStoragePath: (): Promise<StoragePathResult> => ipcRenderer.invoke('storage:pick-and-apply'),
  resetStoragePath: (): Promise<StoragePathResult> => ipcRenderer.invoke('storage:reset-path'),
  onQuickAdd: (callback: () => void): (() => void) => {
    const listener = (): void => callback()
    ipcRenderer.on('quick-add', listener)
    return () => ipcRenderer.removeListener('quick-add', listener)
  },
  onTasksChanged: (callback: (tasks: Task[]) => void): (() => void) => {
    const listener = (_event: unknown, tasks: Task[]): void => callback(tasks)
    ipcRenderer.on('tasks-changed', listener)
    return () => ipcRenderer.removeListener('tasks-changed', listener)
  },
  onSelectionCaptured: (callback: (task: Task) => void): (() => void) => {
    const listener = (_event: unknown, task: Task): void => callback(task)
    ipcRenderer.on('selection-captured', listener)
    return () => ipcRenderer.removeListener('selection-captured', listener)
  },
  onSelectionCaptureFailed: (callback: () => void): (() => void) => {
    const listener = (): void => callback()
    ipcRenderer.on('selection-capture-failed', listener)
    return () => ipcRenderer.removeListener('selection-capture-failed', listener)
  }
}

contextBridge.exposeInMainWorld('todoApi', todoApi)
