import { app } from 'electron'
import Store from 'electron-store'
import {
  accessSync,
  constants,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync
} from 'fs'
import { join, resolve } from 'path'

const STORE_NAME = 'karin-todo-data'
const STORAGE_CONFIG_FILE = 'storage-location.json'
const DATA_FILES = ['karin-todo-data.json', 'app-icon.png'] as const

type StoreSchema = {
  tasks: unknown[]
  settings: Record<string, unknown>
}

type StorageLocationConfig = {
  dataPath?: string
}

let dataStore: Store<StoreSchema> | null = null

function getConfigPath(): string {
  return join(app.getPath('userData'), STORAGE_CONFIG_FILE)
}

export function getDefaultDataPath(): string {
  return app.getPath('userData')
}

function readConfiguredDataPath(): string | null {
  const configPath = getConfigPath()
  if (!existsSync(configPath)) return null

  try {
    const parsed = JSON.parse(readFileSync(configPath, 'utf8')) as StorageLocationConfig
    if (!parsed.dataPath) return null
    const normalized = resolve(parsed.dataPath)
    if (!existsSync(normalized)) return null
    return normalized
  } catch {
    return null
  }
}

export function getCurrentDataPath(): string {
  return readConfiguredDataPath() ?? getDefaultDataPath()
}

export function getDataDirectory(): string {
  return getCurrentDataPath()
}

export type StorageInfo = {
  currentPath: string
  defaultPath: string
  isCustom: boolean
}

export function getStorageInfo(): StorageInfo {
  const defaultPath = getDefaultDataPath()
  const currentPath = getCurrentDataPath()
  return {
    currentPath,
    defaultPath,
    isCustom: resolve(currentPath) !== resolve(defaultPath)
  }
}

function writeConfiguredDataPath(dataPath: string | null): void {
  const configPath = getConfigPath()
  if (!dataPath || resolve(dataPath) === resolve(getDefaultDataPath())) {
    if (existsSync(configPath)) unlinkSync(configPath)
    return
  }

  writeFileSync(configPath, JSON.stringify({ dataPath: resolve(dataPath) }, null, 2), 'utf8')
}

function ensureWritableDirectory(dirPath: string): void {
  mkdirSync(dirPath, { recursive: true })
  accessSync(dirPath, constants.W_OK)
}

function copyDataFiles(fromDir: string, toDir: string): void {
  ensureWritableDirectory(toDir)

  for (const fileName of DATA_FILES) {
    const source = join(fromDir, fileName)
    if (!existsSync(source)) continue
    copyFileSync(source, join(toDir, fileName))
  }
}

export function initDataStore(): Store<StoreSchema> {
  const cwd = getCurrentDataPath()
  ensureWritableDirectory(cwd)

  dataStore = new Store<StoreSchema>({
    name: STORE_NAME,
    cwd,
    defaults: {
      tasks: [],
      settings: {}
    }
  })

  return dataStore
}

export function getDataStore<T extends StoreSchema = StoreSchema>(): Store<T> {
  if (!dataStore) {
    throw new Error('Data store is not initialized')
  }

  return dataStore as Store<T>
}

export type StoragePathResult = {
  ok: boolean
  error?: string
  restarting?: boolean
  cancelled?: boolean
}

export function applyDataPath(nextPath: string | null): StoragePathResult {
  const currentPath = getCurrentDataPath()
  const defaultPath = getDefaultDataPath()
  const targetPath = nextPath ? resolve(nextPath) : defaultPath

  if (resolve(targetPath) === resolve(currentPath)) {
    return { ok: true }
  }

  try {
    ensureWritableDirectory(targetPath)
  } catch {
    return { ok: false, error: '无法写入所选目录，请换一个位置试试' }
  }

  try {
    copyDataFiles(currentPath, targetPath)
    writeConfiguredDataPath(resolve(targetPath) === resolve(defaultPath) ? null : targetPath)
    return { ok: true, restarting: true }
  } catch {
    return { ok: false, error: '迁移数据失败，请检查目录权限或磁盘空间' }
  }
}
