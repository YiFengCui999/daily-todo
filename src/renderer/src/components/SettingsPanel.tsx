import { useEffect, useRef, useState } from 'react'
import type { AppSettings, CaptureMode, IconSettings, SettingsSaveResult, StorageInfo, ShortcutSettings, ThemeMode, WindowSize } from '../types'
import {
  DEFAULT_ICON,
  DEFAULT_SETTINGS,
  DEFAULT_SHORTCUTS,
  DEFAULT_WINDOW_SIZE,
  WINDOW_SIZE_LIMITS,
  normalizeWindowSize
} from '../types'
import { readIconImageSource, isSvgDataUrl } from '../utils/iconImage'
import { formatShortcutLabel, keyboardEventToAccelerator } from '../utils/shortcuts'
import { applyAppearance, THEME_BACKGROUND_COLORS, THEME_TITLE_COLORS } from '../utils/appearance'
import AppLogo from './AppLogo'
import ImageCropModal from './ImageCropModal'

type SettingsPanelProps = {
  open: boolean
  settings: AppSettings
  onClose: () => void
  onSave: (partial: Partial<AppSettings>) => Promise<SettingsSaveResult>
}

type RecordingTarget = keyof ShortcutSettings | null

export default function SettingsPanel({ open, settings, onClose, onSave }: SettingsPanelProps) {
  const [icon, setIcon] = useState<IconSettings>(settings.icon)
  const [appTitle, setAppTitle] = useState(settings.appTitle)
  const [shortcuts, setShortcuts] = useState<ShortcutSettings>(settings.shortcuts)
  const [captureMode, setCaptureMode] = useState<CaptureMode>(settings.captureMode)
  const [theme, setTheme] = useState<ThemeMode>(settings.theme)
  const [backgroundColor, setBackgroundColor] = useState<string | null>(settings.backgroundColor)
  const [titleColor, setTitleColor] = useState<string | null>(settings.titleColor)
  const [windowSize, setWindowSize] = useState<WindowSize>(settings.windowSize)
  const [launchAtStartup, setLaunchAtStartup] = useState(settings.launchAtStartup)
  const [recording, setRecording] = useState<RecordingTarget>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [cropSource, setCropSource] = useState<string | null>(null)
  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null)
  const [storageBusy, setStorageBusy] = useState(false)
  const imageInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) {
      applyAppearance(settings)
      void window.todoApi.setWindowSize(settings.windowSize)
      return
    }
    setIcon(settings.icon)
    setAppTitle(settings.appTitle)
    setShortcuts(settings.shortcuts)
    setCaptureMode(settings.captureMode)
    setTheme(settings.theme)
    setBackgroundColor(settings.backgroundColor)
    setTitleColor(settings.titleColor)
    setWindowSize(settings.windowSize)
    setLaunchAtStartup(settings.launchAtStartup)
    setMessage(null)
    setRecording(null)
    void window.todoApi.getStorageInfo().then(setStorageInfo)
  }, [open, settings])

  function previewAppearance(next: {
    theme?: ThemeMode
    backgroundColor?: string | null
    titleColor?: string | null
  }): void {
    applyAppearance({
      theme: next.theme ?? theme,
      backgroundColor:
        next.backgroundColor !== undefined ? next.backgroundColor : backgroundColor,
      titleColor: next.titleColor !== undefined ? next.titleColor : titleColor
    })
  }

  function selectTheme(next: ThemeMode): void {
    setTheme(next)
    previewAppearance({ theme: next })
  }

  function handleBackgroundColorChange(color: string): void {
    setBackgroundColor(color)
    previewAppearance({ backgroundColor: color })
  }

  function resetBackgroundColor(): void {
    setBackgroundColor(null)
    previewAppearance({ backgroundColor: null })
  }

  function handleTitleColorChange(color: string): void {
    setTitleColor(color)
    previewAppearance({ titleColor: color })
  }

  function resetTitleColor(): void {
    setTitleColor(null)
    previewAppearance({ titleColor: null })
  }

  function previewWindowSize(next: WindowSize): void {
    const normalized = normalizeWindowSize(next)
    setWindowSize(normalized)
    void window.todoApi.setWindowSize(normalized)
  }

  function handleWindowSizeChange(key: 'width' | 'height', value: string): void {
    previewWindowSize({ ...windowSize, [key]: Number(value) })
  }

  function resetWindowSize(): void {
    previewWindowSize(DEFAULT_WINDOW_SIZE)
  }

  const isDefaultWindowSize =
    windowSize.width === DEFAULT_WINDOW_SIZE.width &&
    windowSize.height === DEFAULT_WINDOW_SIZE.height

  async function handleImagePick(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    try {
      const source = await readIconImageSource(file)
      if (isSvgDataUrl(source)) {
        setIcon((prev) => ({ ...prev, mode: 'image', imageData: source }))
        setMessage(null)
        return
      }
      setCropSource(source)
      setMessage(null)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '图片读取失败')
    }
  }

  function useLetterIcon(): void {
    setIcon((prev) => ({ ...prev, mode: 'letter', imageData: undefined }))
    setMessage(null)
  }

  async function handlePickStoragePath(): Promise<void> {
    setStorageBusy(true)
    setMessage(null)
    const result = await window.todoApi.pickStoragePath()
    setStorageBusy(false)

    if (result.cancelled) return
    if (result.error) {
      setMessage(result.error)
      return
    }
    if (result.restarting) {
      setMessage('数据已迁移，正在重启应用…')
    }
  }

  async function handleResetStoragePath(): Promise<void> {
    setStorageBusy(true)
    setMessage(null)
    const result = await window.todoApi.resetStoragePath()
    setStorageBusy(false)

    if (result.cancelled) return
    if (result.error) {
      setMessage(result.error)
      return
    }
    if (result.restarting) {
      setMessage('已恢复默认路径，正在重启应用…')
      return
    }
    setStorageInfo(await window.todoApi.getStorageInfo())
    setMessage('当前已是默认存储路径')
  }

  if (!open) return null

  async function handleSave(): Promise<void> {
    setSaving(true)
    setMessage(null)
    const result = await onSave({
      appTitle: appTitle.trim() || DEFAULT_SETTINGS.appTitle,
      icon,
      shortcuts,
      captureMode,
      theme,
      backgroundColor,
      titleColor,
      windowSize,
      launchAtStartup
    })
    setSaving(false)
    if (result.shortcutError) {
      setMessage(result.shortcutError)
      return
    }
    if (result.restarting) {
      setMessage('图标已保存，正在重启应用…')
      return
    }
    onClose()
  }

  function handleShortcutKeyDown(target: RecordingTarget, event: React.KeyboardEvent<HTMLButtonElement>) {
    if (recording !== target) return
    event.preventDefault()
    event.stopPropagation()

    if (event.key === 'Escape') {
      setRecording(null)
      return
    }

    const accelerator = keyboardEventToAccelerator(event.nativeEvent)
    if (!accelerator) return

    setShortcuts((prev) => ({ ...prev, [target!]: accelerator }))
    setRecording(null)
  }

  return (
    <>
      <ImageCropModal
        open={cropSource != null}
        imageSrc={cropSource}
        onConfirm={(croppedDataUrl) => {
          setIcon((prev) => ({ ...prev, mode: 'image', imageData: croppedDataUrl }))
          setCropSource(null)
        }}
        onCancel={() => setCropSource(null)}
      />

      <div className="settings-overlay" onClick={onClose}>
      <div className="settings-panel" onClick={(e) => e.stopPropagation()}>
        <div className="settings-header">
          <div>
            <div className="settings-title">设置</div>
            <div className="settings-subtitle">自定义标题、图标与快捷键</div>
          </div>
          <button type="button" className="icon-btn settings-close-btn" title="关闭" onClick={onClose}>
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path
                d="M3 3l6 6M9 3L3 9"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <section className="settings-section">
          <div className="settings-section-title">应用标题</div>
          <label className="settings-field settings-field-wide">
            <span>显示在窗口顶部的名称</span>
            <input
              className="text-input"
              maxLength={20}
              placeholder={DEFAULT_SETTINGS.appTitle}
              value={appTitle}
              onChange={(e) => setAppTitle(e.target.value)}
            />
          </label>
          <label className="settings-field settings-field-wide">
            <span>标题颜色</span>
            <div className="background-color-row">
              <input
                type="color"
                className="color-input background-color-input"
                value={titleColor ?? THEME_TITLE_COLORS[theme]}
                onChange={(event) => handleTitleColorChange(event.target.value)}
              />
              <button
                type="button"
                className="btn-ghost"
                disabled={titleColor === null}
                onClick={resetTitleColor}
              >
                恢复默认
              </button>
            </div>
          </label>
        </section>

        <section className="settings-section">
          <div className="settings-section-title">外观</div>
          <p className="settings-help">切换浅色 / 深色界面背景</p>
          <div className="capture-mode-row">
            <button
              type="button"
              className={`filter-pill ${theme === 'light' ? 'active' : ''}`}
              onClick={() => selectTheme('light')}
            >
              浅色模式
            </button>
            <button
              type="button"
              className={`filter-pill ${theme === 'dark' ? 'active' : ''}`}
              onClick={() => selectTheme('dark')}
            >
              深色模式
            </button>
          </div>
          <label className="settings-field settings-field-wide">
            <span>背景色</span>
            <div className="background-color-row">
              <input
                type="color"
                className="color-input background-color-input"
                value={backgroundColor ?? THEME_BACKGROUND_COLORS[theme]}
                onChange={(event) => handleBackgroundColorChange(event.target.value)}
              />
              <button
                type="button"
                className="btn-ghost"
                disabled={backgroundColor === null}
                onClick={resetBackgroundColor}
              >
                恢复默认
              </button>
            </div>
          </label>
          <p className="settings-help">可自定义窗口背景色；恢复默认后将跟随浅色 / 深色模式</p>
        </section>

        <section className="settings-section">
          <div className="settings-section-title">窗口大小</div>
          <p className="settings-help">
            宽度 {WINDOW_SIZE_LIMITS.minWidth}–{WINDOW_SIZE_LIMITS.maxWidth}px，高度{' '}
            {WINDOW_SIZE_LIMITS.minHeight}–{WINDOW_SIZE_LIMITS.maxHeight}px
          </p>
          <div className="settings-grid">
            <label className="settings-field">
              <span>宽度</span>
              <input
                type="number"
                className="text-input"
                min={WINDOW_SIZE_LIMITS.minWidth}
                max={WINDOW_SIZE_LIMITS.maxWidth}
                value={windowSize.width}
                onChange={(event) => handleWindowSizeChange('width', event.target.value)}
              />
            </label>
            <label className="settings-field">
              <span>高度</span>
              <input
                type="number"
                className="text-input"
                min={WINDOW_SIZE_LIMITS.minHeight}
                max={WINDOW_SIZE_LIMITS.maxHeight}
                value={windowSize.height}
                onChange={(event) => handleWindowSizeChange('height', event.target.value)}
              />
            </label>
          </div>
          <button
            type="button"
            className="btn-ghost settings-reset-btn"
            disabled={isDefaultWindowSize}
            onClick={resetWindowSize}
          >
            恢复默认
          </button>
        </section>

        <section className="settings-section">
          <div className="settings-section-title">启动</div>
          <div className="settings-toggle-row">
            <div>
              <div className="shortcut-label">开机自动启动</div>
              <p className="settings-help settings-help-inline">
                登录 Windows 后自动打开 Daily Todo
              </p>
            </div>
            <button
              type="button"
              className={`toggle ${launchAtStartup ? 'on' : ''}`}
              aria-pressed={launchAtStartup}
              aria-label="开机自动启动"
              onClick={() => setLaunchAtStartup((value) => !value)}
            >
              <span className="toggle-thumb" />
            </button>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section-title">图标样式</div>
          <div className="settings-preview-row">
            <AppLogo icon={icon} />
            <span className="settings-preview-label">实时预览</span>
          </div>

          <div className="icon-mode-row">
            <button
              type="button"
              className={`filter-pill ${icon.mode === 'letter' ? 'active' : ''}`}
              onClick={useLetterIcon}
            >
              文字图标
            </button>
            <button
              type="button"
              className={`filter-pill ${icon.mode === 'image' ? 'active' : ''}`}
              onClick={() => setIcon((prev) => ({ ...prev, mode: 'image' }))}
            >
              图片图标
            </button>
          </div>

          {icon.mode === 'image' ? (
            <>
              <div className="icon-image-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => imageInputRef.current?.click()}
                >
                  选择图片
                </button>
                {icon.imageData && (
                  <button type="button" className="btn-ghost" onClick={useLetterIcon}>
                    恢复文字图标
                  </button>
                )}
                <input
                  ref={imageInputRef}
                  type="file"
                  className="icon-file-input"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                  onChange={(event) => void handleImagePick(event)}
                />
              </div>
              <p className="settings-help">
                支持 PNG、JPG、WebP、GIF、SVG，最大 512KB。选图后可裁剪，保存后会自动重启并更新任务栏图标。
              </p>
            </>
          ) : (
            <div className="settings-grid">
              <label className="settings-field">
                <span>文字</span>
                <input
                  className="text-input"
                  maxLength={2}
                  value={icon.letter}
                  onChange={(e) => setIcon((prev) => ({ ...prev, letter: e.target.value }))}
                />
              </label>

              <label className="settings-field">
                <span>形状</span>
                <select
                  className="text-input"
                  value={icon.shape}
                  onChange={(e) =>
                    setIcon((prev) => ({
                      ...prev,
                      shape: e.target.value as IconSettings['shape']
                    }))
                  }
                >
                  <option value="rounded">圆角</option>
                  <option value="circle">圆形</option>
                  <option value="square">方形</option>
                </select>
              </label>

              <label className="settings-field">
                <span>起始色</span>
                <input
                  type="color"
                  className="color-input"
                  value={icon.colorStart}
                  onChange={(e) => setIcon((prev) => ({ ...prev, colorStart: e.target.value }))}
                />
              </label>

              <label className="settings-field">
                <span>结束色</span>
                <input
                  type="color"
                  className="color-input"
                  value={icon.colorEnd}
                  onChange={(e) => setIcon((prev) => ({ ...prev, colorEnd: e.target.value }))}
                />
              </label>
            </div>
          )}

          <label className="settings-field settings-field-wide">
            <span>大小：{icon.size}px</span>
            <input
              type="range"
              min={20}
              max={40}
              value={icon.size}
              onChange={(e) => setIcon((prev) => ({ ...prev, size: Number(e.target.value) }))}
            />
          </label>

          {icon.mode === 'image' && (
            <label className="settings-field settings-field-wide">
              <span>图片形状</span>
              <select
                className="text-input"
                value={icon.shape}
                onChange={(e) =>
                  setIcon((prev) => ({
                    ...prev,
                    shape: e.target.value as IconSettings['shape']
                  }))
                }
              >
                <option value="rounded">圆角</option>
                <option value="circle">圆形</option>
                <option value="square">方形</option>
              </select>
            </label>
          )}
        </section>

        <section className="settings-section">
          <div className="settings-section-title">数据存储</div>
          <p className="settings-help">
            任务、设置和自定义图标保存在本地目录。修改路径后会自动迁移数据并重启应用。
          </p>
          <label className="settings-field settings-field-wide">
            <span>当前存储路径</span>
            <input className="text-input storage-path-input" readOnly value={storageInfo?.currentPath ?? '加载中…'} />
          </label>
          <div className="storage-path-actions">
            <button
              type="button"
              className="btn-ghost"
              disabled={storageBusy}
              onClick={() => void handlePickStoragePath()}
            >
              选择目录
            </button>
            <button
              type="button"
              className="btn-ghost"
              disabled={storageBusy || !storageInfo?.isCustom}
              onClick={() => void handleResetStoragePath()}
            >
              恢复默认
            </button>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section-title">钉钉 / 微信抓取</div>
          <p className="settings-help">
            钉钉、微信聊天消息有时无法被外部程序直接读取选区。若自动抓取失败，可先 Ctrl+C 再按添加快捷键，或切换到「剪贴板模式」。
          </p>
          <div className="capture-mode-row">
            <button
              type="button"
              className={`filter-pill ${captureMode === 'selection' ? 'active' : ''}`}
              onClick={() => setCaptureMode('selection')}
            >
              自动抓取选中
            </button>
            <button
              type="button"
              className={`filter-pill ${captureMode === 'clipboard' ? 'active' : ''}`}
              onClick={() => setCaptureMode('clipboard')}
            >
              剪贴板模式
            </button>
          </div>
          {captureMode === 'clipboard' && (
            <p className="settings-help">
              用法：在钉钉/微信里选中文字 → 按 Ctrl+C → 再按添加快捷键（无需切换模式也可）
            </p>
          )}
        </section>

        <section className="settings-section">
          <div className="settings-section-title">快捷键</div>
          <p className="settings-help">点击按钮后按下新的组合键，Esc 取消</p>

          <div className="shortcut-row">
            <div>
              <div className="shortcut-label">快速添加任务</div>
              <div className="shortcut-value">
                {recording === 'quickAdd' ? '请按下快捷键…' : formatShortcutLabel(shortcuts.quickAdd)}
              </div>
            </div>
            <button
              type="button"
              className={`btn-ghost ${recording === 'quickAdd' ? 'recording' : ''}`}
              onClick={() => setRecording('quickAdd')}
              onKeyDown={(e) => handleShortcutKeyDown('quickAdd', e)}
            >
              修改
            </button>
          </div>

          <div className="shortcut-row">
            <div>
              <div className="shortcut-label">添加选中文字</div>
              <div className="shortcut-value">
                {recording === 'captureSelection'
                  ? '请按下快捷键…'
                  : formatShortcutLabel(shortcuts.captureSelection)}
              </div>
            </div>
            <button
              type="button"
              className={`btn-ghost ${recording === 'captureSelection' ? 'recording' : ''}`}
              onClick={() => setRecording('captureSelection')}
              onKeyDown={(e) => handleShortcutKeyDown('captureSelection', e)}
            >
              修改
            </button>
          </div>

          <button
            type="button"
            className="btn-ghost settings-reset-btn"
            onClick={() => setShortcuts(DEFAULT_SHORTCUTS)}
          >
            恢复默认快捷键
          </button>
        </section>

        {message && <div className="settings-message">{message}</div>}

        <div className="settings-actions">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setIcon(DEFAULT_ICON)}
          >
            重置图标
          </button>
          <button type="button" className="btn-primary" disabled={saving} onClick={handleSave}>
            {saving ? '保存中…' : '保存设置'}
          </button>
        </div>
      </div>
    </div>
    </>
  )
}
