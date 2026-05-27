import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_SETTINGS, type AppSettings, type SettingsSaveResult, type Task } from '../types'

export function useTodoStore() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function load() {
      const [loadedTasks, loadedSettings] = await Promise.all([
        window.todoApi.getTasks(),
        window.todoApi.getSettings()
      ])
      if (cancelled) return
      setTasks(loadedTasks)
      setSettings(loadedSettings)
      setReady(true)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [])

  async function persistTasks(next: Task[]): Promise<void> {
    setTasks(next)
    await window.todoApi.saveTasks(next)
  }

  const syncTasks = useCallback((next: Task[]) => {
    setTasks(next)
  }, [])

  async function persistSettings(next: Partial<AppSettings>): Promise<SettingsSaveResult> {
    const result = await window.todoApi.saveSettings(next)
    setSettings(result.settings)
    return result
  }

  return { tasks, settings, ready, persistTasks, persistSettings, syncTasks }
}
