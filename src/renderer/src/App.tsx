import { useEffect, useMemo, useRef, useState } from 'react'

import Header from './components/Header'

// import HistoryView from './components/HistoryView'

import NavTabs from './components/NavTabs'

import QuickAdd from './components/QuickAdd'

import SettingsPanel from './components/SettingsPanel'

import StatsBar from './components/StatsBar'

import SummaryView from './components/SummaryView'

import TaskList from './components/TaskList'

import LoadingScreen from './components/LoadingScreen'

import { useTodoStore } from './hooks/useTodoStore'

import type { AppPage, Filter, Priority, Task } from './types'

import { createId, formatDate, isToday, sortTasksByPriority } from './utils/task'
import { localDateKey } from './utils/date'

import { formatShortcutLabel } from './utils/shortcuts'
import { applyAppearance } from './utils/appearance'



export default function App() {

  const { tasks, settings, ready, persistTasks, persistSettings, syncTasks } = useTodoStore()

  const [page, setPage] = useState<AppPage>('home')

  const [filter, setFilter] = useState<Filter>('all')

  const [draft, setDraft] = useState('')

  const [quickAddOpen, setQuickAddOpen] = useState(false)

  const [settingsOpen, setSettingsOpen] = useState(false)

  const [toast, setToast] = useState<string | null>(null)

  const addInputRef = useRef<HTMLInputElement>(null)



  const captureShortcutLabel = formatShortcutLabel(settings.shortcuts.captureSelection)

  const quickAddShortcutLabel = formatShortcutLabel(settings.shortcuts.quickAdd)



  const todayTasks = useMemo(() => tasks.filter((task) => isToday(task.createdAt)), [tasks])



  const visibleTasks = useMemo(() => {

    const filtered = todayTasks.filter((task) => {

      if (filter === 'high') return task.priority === 'high'

      if (filter === 'pending') return !task.done

      return true

    })

    if (filter === 'all') return sortTasksByPriority(filtered)

    return filtered

  }, [todayTasks, filter])



  const pendingCount = todayTasks.filter((t) => !t.done).length

  const doneCount = todayTasks.filter((t) => t.done).length



  useEffect(() => {
    applyAppearance(settings)
  }, [settings.theme, settings.backgroundColor, settings.titleColor])

  useEffect(() => {
    if (!ready) return
    void window.todoApi.refreshWindowShape()
  }, [ready])



  useEffect(() => {

    return window.todoApi.onQuickAdd(() => {

      setPage('home')

      setQuickAddOpen(true)

    })

  }, [])



  useEffect(() => {

    const unsubTasks = window.todoApi.onTasksChanged((next) => {

      syncTasks(next)

    })

    const unsubCaptured = window.todoApi.onSelectionCaptured((task) => {

      setPage('home')

      setToast(`已添加：${task.title.length > 24 ? `${task.title.slice(0, 24)}…` : task.title}`)

    })

    const unsubFailed = window.todoApi.onSelectionCaptureFailed(() => {

      setToast('未读取到内容。可先选中文字直接按添加快捷键，或 Ctrl+C 后再按')

    })



    return () => {

      unsubTasks()

      unsubCaptured()

      unsubFailed()

    }

  }, [syncTasks])



  useEffect(() => {

    if (!toast) return

    const timer = window.setTimeout(() => setToast(null), 2600)

    return () => window.clearTimeout(timer)

  }, [toast])



  useEffect(() => {

    function onKeyDown(e: KeyboardEvent) {

      if (e.ctrlKey && e.key === 'n' && !e.shiftKey) {

        e.preventDefault()

        setPage('home')

        addInputRef.current?.focus()

      }

    }

    window.addEventListener('keydown', onKeyDown)

    return () => window.removeEventListener('keydown', onKeyDown)

  }, [])



  async function addTask(title: string, priority: Priority = 'medium') {

    const trimmed = title.trim()

    if (!trimmed) return

    const next: Task = {

      id: createId(),

      title: trimmed,

      done: false,

      priority,

      createdAt: new Date().toISOString()

    }

    const today = localDateKey()

    const history = tasks.filter((task) => localDateKey(task.createdAt) !== today)

    const updatedToday = sortTasksByPriority([next, ...todayTasks])

    await persistTasks([...updatedToday, ...history])

    setDraft('')

    setPage('home')

  }



  async function toggleTask(id: string) {

    await persistTasks(tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))

  }



  async function deleteTask(id: string) {

    await persistTasks(tasks.filter((t) => t.id !== id))

  }



  async function saveTask(id: string, title: string, priority: Priority) {
    const today = localDateKey()
    const updated = tasks.map((t) => (t.id === id ? { ...t, title, priority } : t))
    const updatedToday = sortTasksByPriority(updated.filter((task) => localDateKey(task.createdAt) === today))
    const history = updated.filter((task) => localDateKey(task.createdAt) !== today)

    await persistTasks([...updatedToday, ...history])
  }



  async function handlePinChange(pinned: boolean) {

    await window.todoApi.setPinned(pinned)

    await persistSettings({ pinned })

  }



  async function clearHistory(): Promise<void> {

    const today = localDateKey()

    const historyCount = tasks.filter((task) => localDateKey(task.createdAt) !== today).length

    if (historyCount === 0) return

    const confirmed = window.confirm(

      `确定清空 ${historyCount} 条历史任务吗？今天的任务会保留。`

    )

    if (!confirmed) return

    await persistTasks(tasks.filter((task) => localDateKey(task.createdAt) === today))

  }



  if (!ready) {
    return <LoadingScreen />
  }



  return (

    <div className="app-window">

      <div className="app-shell" style={{ opacity: settings.opacity }}>

        <Header

          title={settings.appTitle}

          dateLabel={formatDate(new Date())}

          pinned={settings.pinned}

          icon={settings.icon}

          onPinChange={handlePinChange}

          onMinimize={() => window.todoApi.minimize()}

          onQuit={() => void window.todoApi.quit()}

          onOpenSettings={() => setSettingsOpen(true)}

        />



        <NavTabs active={page} onChange={setPage} />



        <div className="app-content">

          {page === 'home' && (

            <>

              <StatsBar

                pending={pendingCount}

                done={doneCount}

                filter={filter}

                onFilterChange={setFilter}

              />



              {visibleTasks.length === 0 ? (

                <div className="empty-state">

                  <strong>今天还没有任务</strong>

                  在下方输入，或选中文字后直接按 {captureShortcutLabel}

                </div>

              ) : (

                <TaskList

                  tasks={visibleTasks}

                  onToggle={toggleTask}

                  onDelete={deleteTask}

                  onSave={saveTask}

                />

              )}



              <div className="add-bar">

                <input

                  ref={addInputRef}

                  className="text-input"

                  placeholder="添加新任务…"

                  value={draft}

                  onChange={(e) => setDraft(e.target.value)}

                  onKeyDown={(e) => {

                    if (e.key === 'Enter') addTask(draft)

                  }}

                />

                <button type="button" className="btn-primary" onClick={() => addTask(draft)}>

                  添加

                </button>

              </div>



              <QuickAdd

                open={quickAddOpen}

                onClose={() => setQuickAddOpen(false)}

                onSubmit={addTask}

                shortcutLabel={quickAddShortcutLabel}

              />



              <div className="footer-hint">

                {settings.pinned

                  ? `选中文字 · ${captureShortcutLabel} 一键添加`

                  : `${captureShortcutLabel} 添加选中文字 · ${quickAddShortcutLabel} 快速输入`}

              </div>

            </>

          )}



          {/* {page === 'history' && (
            <HistoryView
              tasks={tasks}
              onToggle={toggleTask}
              onDelete={deleteTask}
              onSave={saveTask}
              onClearHistory={() => void clearHistory()}
            />
          )} */}

          {page === 'summary' && (
            <SummaryView
              tasks={tasks}
              onToggle={toggleTask}
              onDelete={deleteTask}
              onSave={saveTask}
              onClearHistory={() => void clearHistory()}
            />
          )}

        </div>



        <SettingsPanel

          open={settingsOpen}

          settings={settings}

          onClose={() => setSettingsOpen(false)}

          onSave={persistSettings}

        />



        {toast && <div className="capture-toast">{toast}</div>}

      </div>

    </div>

  )

}


