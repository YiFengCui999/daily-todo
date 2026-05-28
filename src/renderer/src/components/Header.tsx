import { useEffect, useRef, type MouseEvent } from 'react'
import AppLogo from './AppLogo'
import type { AppSettings } from '../types'

type HeaderProps = {
  title: string
  dateLabel: string
  pinned: boolean
  icon: AppSettings['icon']
  onPinChange: (pinned: boolean) => void
  onMinimize: () => void
  onQuit: () => void
  onOpenSettings: () => void
}

export default function Header({
  title,
  dateLabel,
  pinned,
  icon,
  onPinChange,
  onMinimize,
  onQuit,
  onOpenSettings
}: HeaderProps) {
  const draggingRef = useRef(false)

  useEffect(() => {
    function onMouseMove(event: globalThis.MouseEvent): void {
      if (!draggingRef.current) return
      window.todoApi.moveWindowDrag(event.screenX, event.screenY)
    }

    function onMouseUp(): void {
      if (!draggingRef.current) return
      draggingRef.current = false
      window.todoApi.endWindowDrag()
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [])

  function handleTitlebarMouseDown(event: MouseEvent<HTMLElement>): void {
    if (event.button !== 0) return
    const target = event.target as HTMLElement
    if (target.closest('.titlebar-actions') || target.closest('button')) return

    draggingRef.current = true
    window.todoApi.startWindowDrag(event.screenX, event.screenY)
  }

  return (
    <header className="titlebar" onMouseDown={handleTitlebarMouseDown}>
      <div className="titlebar-main">
        <AppLogo icon={icon} />
        <div className="titlebar-text">
          <div className="app-title">{title}</div>
          <div className="app-date">{dateLabel}</div>
        </div>
      </div>
      <div className="titlebar-drag-spacer" aria-hidden="true" />
      <div className="titlebar-actions">
        <button
          type="button"
          className={`icon-btn icon-btn-header ${pinned ? 'active' : ''}`}
          title={pinned ? '已钉住' : '钉住到桌面'}
          aria-pressed={pinned}
          aria-label={pinned ? '已钉住' : '钉住到桌面'}
          onClick={() => onPinChange(!pinned)}
        >
          <span className="header-icon-graphic header-icon-graphic-pin" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path
                d="M12 6v3.5M8.5 9.5h7M9.75 9.5l-.7 6.8a1.2 1.2 0 001.18 1.32h3.14a1.2 1.2 0 001.18-1.32l-.7-6.8"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </button>
        <button type="button" className="icon-btn icon-btn-header" title="设置" onClick={onOpenSettings}>
          <span className="header-icon-graphic" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z"
              />
              <path
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
              />
            </svg>
          </span>
        </button>
        <button type="button" className="icon-btn" title="最小化" onClick={onMinimize}>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2 6h8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </button>
        <button type="button" className="icon-btn icon-btn-danger" title="退出" onClick={onQuit}>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </header>
  )
}
