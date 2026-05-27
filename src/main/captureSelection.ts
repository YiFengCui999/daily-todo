import { clipboard } from 'electron'
import koffi from 'koffi'
import { execFileSync } from 'child_process'
import { SELECTION_READER_PS1 } from './selectionReaderScript'

const CAPTURE_DELAY_MS = 400
const FOREGROUND_DELAY_MS = 120
const MAX_TITLE_LENGTH = 500
const WM_COPY = 0x0301
const WM_KEYDOWN = 0x0100
const WM_KEYUP = 0x0101
const ASFW_ANY = 0xffffffff

const user32 = koffi.load('user32.dll')
const kernel32 = koffi.load('kernel32.dll')

const GetForegroundWindow = user32.func('void* __stdcall GetForegroundWindow()')
const SetForegroundWindow = user32.func('bool __stdcall SetForegroundWindow(void* hWnd)')
const SetFocus = user32.func('void* __stdcall SetFocus(void* hWnd)')
const BringWindowToTop = user32.func('bool __stdcall BringWindowToTop(void* hWnd)')
const AllowSetForegroundWindow = user32.func('bool __stdcall AllowSetForegroundWindow(uint32 dwProcessId)')
const GetWindowThreadProcessId = user32.func(
  'uint32 __stdcall GetWindowThreadProcessId(void* hWnd, void* lpdwProcessId)'
)
const AttachThreadInput = user32.func(
  'bool __stdcall AttachThreadInput(uint32 idAttach, uint32 idAttachTo, bool fAttach)'
)
const GetCurrentThreadId = kernel32.func('uint32 __stdcall GetCurrentThreadId()')
const SendMessageW = user32.func(
  'intptr __stdcall SendMessageW(void* hWnd, uint32 Msg, uintptr wParam, intptr lParam)'
)
const PostMessageW = user32.func(
  'bool __stdcall PostMessageW(void* hWnd, uint32 Msg, uintptr wParam, intptr lParam)'
)
const EnumChildWindows = user32.func(
  'bool __stdcall EnumChildWindows(void* hWndParent, void* lpEnumFunc, intptr lParam)'
)
const IsWindow = user32.func('bool __stdcall IsWindow(void* hWnd)')
const keybd_event = user32.func(
  'void __stdcall keybd_event(uint8 bVk, uint8 bScan, uint32 dwFlags, uintptr dwExtraInfo)'
)

const GUITHREADINFO = koffi.struct('GUITHREADINFO', {
  cbSize: 'uint32',
  flags: 'uint32',
  hwndActive: 'void*',
  hwndFocus: 'void*',
  hwndCapture: 'void*',
  hwndMenuOwner: 'void*',
  hwndMoveSize: 'void*',
  hwndCaret: 'void*',
  rcCaret: koffi.struct({
    left: 'int32',
    top: 'int32',
    right: 'int32',
    bottom: 'int32'
  })
})

const GetGUIThreadInfo = user32.func('bool __stdcall GetGUIThreadInfo(uint32 idThread, _Inout_ GUITHREADINFO* lpgui)')

const EnumChildProc = koffi.proto('bool __stdcall EnumChildProc(void* hWnd, intptr lParam)')
const childHandles: unknown[] = []
const enumChildCallback = koffi.register((hwnd: unknown) => {
  childHandles.push(hwnd)
  return true
}, koffi.pointer(EnumChildProc))

const VK_CONTROL = 0x11
const VK_MENU = 0x12
const VK_SHIFT = 0x10
const VK_C = 0x43
const KEYEVENTF_KEYUP = 0x0002
const KEY_RELEASE_DELAY_MS = 120

export type CaptureMode = 'selection' | 'clipboard'

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function sleepSync(ms: number): void {
  const end = Date.now() + ms
  while (Date.now() < end) {
    // Busy wait
  }
}

function hwndToBigInt(hwnd: Buffer): bigint {
  return hwnd.readBigUInt64LE(0)
}

function isSameHwnd(a: unknown, excludeHwnd: Buffer | null | undefined): boolean {
  if (!excludeHwnd || a == null) return false
  try {
    return hwndToBigInt(excludeHwnd) === BigInt(koffi.address(a))
  } catch {
    return false
  }
}

function isValidTargetHwnd(targetHwnd: unknown, excludeHwnd?: Buffer | null): boolean {
  if (!targetHwnd || !IsWindow(targetHwnd)) return false
  return !isSameHwnd(targetHwnd, excludeHwnd)
}

export function captureForegroundHwnd(): unknown {
  return GetForegroundWindow()
}

function collectWindowHandles(root: unknown): unknown[] {
  childHandles.length = 0
  const handles: unknown[] = [root]
  EnumChildWindows(root, enumChildCallback, 0)
  return handles.concat(childHandles)
}

function createMarker(): string {
  return `__DAILY_TODO_${Date.now()}_${Math.random().toString(36).slice(2)}__`
}

function restoreClipboard(previousText: string): void {
  clipboard.writeText(previousText)
}

function isMarkerText(text: string): boolean {
  return text.startsWith('__DAILY_TODO_') && text.endsWith('__')
}

function normalizeCaptured(text: string): string {
  const trimmed = text.replace(/\r\n/g, '\n').trim()
  if (trimmed.length > MAX_TITLE_LENGTH) {
    return trimmed.slice(0, MAX_TITLE_LENGTH)
  }
  return trimmed
}

function resolveTargetHwnd(targetHwnd: unknown, excludeHwnd?: Buffer | null): unknown {
  if (isValidTargetHwnd(targetHwnd, excludeHwnd)) {
    return targetHwnd
  }
  const fallback = GetForegroundWindow()
  if (isValidTargetHwnd(fallback, excludeHwnd)) {
    return fallback
  }
  return null
}

function hwndToPtrString(targetHwnd: unknown): string {
  return BigInt(koffi.address(targetHwnd as object)).toString()
}

function getProcessIdFromHwnd(targetHwnd: unknown): number {
  const pidBuffer = Buffer.alloc(4)
  GetWindowThreadProcessId(targetHwnd, pidBuffer)
  return pidBuffer.readUInt32LE(0)
}

function getProcessName(processId: number): string {
  if (processId <= 0) return ''

  try {
    return execFileSync(
      'powershell',
      [
        '-NoProfile',
        '-WindowStyle',
        'Hidden',
        '-Command',
        `(Get-Process -Id ${processId} -ErrorAction SilentlyContinue).ProcessName`
      ],
      { encoding: 'utf8', timeout: 2000, windowsHide: true }
    )
      .trim()
      .toLowerCase()
  } catch {
    return ''
  }
}

function isWeChatProcess(processName: string): boolean {
  return processName === 'wechat' || processName === 'weixin'
}

function isDingTalkProcess(processName: string): boolean {
  return processName === 'dingtalk'
}

function isChatAppProcess(processName: string): boolean {
  return isWeChatProcess(processName) || isDingTalkProcess(processName)
}

function readCapturedFromMarker(before: string, marker: string): string | null {
  const captured = clipboard.readText().trim()
  if (!captured || captured === marker || captured === before || isMarkerText(captured)) {
    return null
  }
  return normalizeCaptured(captured)
}

function postCtrlC(hwnd: unknown): void {
  PostMessageW(hwnd, WM_KEYDOWN, VK_CONTROL, 0x00000001)
  PostMessageW(hwnd, WM_KEYDOWN, VK_C, 0x00000001)
  PostMessageW(hwnd, WM_KEYUP, VK_C, 0xC0000001)
  PostMessageW(hwnd, WM_KEYUP, VK_CONTROL, 0xC0000001)
}

function captureViaWmCopyBlast(targetHwnd: unknown): string | null {
  const before = clipboard.readText()
  const marker = createMarker()
  clipboard.writeText(marker)

  for (const hwnd of collectWindowHandles(targetHwnd)) {
    SendMessageW(hwnd, WM_COPY, 0, 0)
    const captured = readCapturedFromMarker(before, marker)
    if (captured) {
      restoreClipboard(before)
      return captured
    }

    postCtrlC(hwnd)
    sleepSync(40)
    const posted = readCapturedFromMarker(before, marker)
    if (posted) {
      restoreClipboard(before)
      return posted
    }
  }

  restoreClipboard(before)
  return null
}

function captureViaUiAutomation(targetHwnd: unknown, processId?: number): string | null {
  if (process.platform !== 'win32') return null

  const hwndValue = hwndToPtrString(targetHwnd)
  const pid = processId ?? getProcessIdFromHwnd(targetHwnd)

  try {
    const output = execFileSync(
      'powershell',
      [
        '-NoProfile',
        '-STA',
        '-WindowStyle',
        'Hidden',
        '-Command',
        SELECTION_READER_PS1,
        '-HwndPtr',
        hwndValue,
        '-ProcessId',
        String(pid)
      ],
      { encoding: 'utf8', timeout: 15000, windowsHide: true }
    ).trim()
    return output || null
  } catch {
    return null
  }
}

function captureViaSilentCopy(targetHwnd: unknown): string | null {
  const before = readClipboardRobust()

  releaseModifierKeys()
  sleepSync(KEY_RELEASE_DELAY_MS)

  withAttachedInput(targetHwnd, () => {
    const focusHwnd = getFocusHwnd(targetHwnd) || targetHwnd
    SendMessageW(focusHwnd, WM_COPY, 0, 0)
    sendCtrlC()

    for (const hwnd of collectWindowHandles(targetHwnd)) {
      SendMessageW(hwnd, WM_COPY, 0, 0)
      postCtrlC(hwnd)
    }
  })

  sleepSync(200)
  const after = readClipboardRobust()
  if (!after) return null
  if (before && after === before) return null
  return after
}

export function captureDirectSelectionSync(
  excludeHwnd?: Buffer | null,
  preferredHwnd?: unknown
): string | null {
  if (process.platform !== 'win32') return null

  const targetHwnd = resolveTargetHwnd(preferredHwnd ?? GetForegroundWindow(), excludeHwnd)
  if (!targetHwnd) return null

  const processId = getProcessIdFromHwnd(targetHwnd)
  const processName = getProcessName(processId)

  const uiaText = captureViaUiAutomation(targetHwnd, processId)
  if (uiaText) return normalizeCaptured(uiaText)

  if (isChatAppProcess(processName)) {
    const silent = captureViaSilentCopy(targetHwnd)
    if (silent) return silent
  }

  return null
}

function getFocusHwnd(targetHwnd: unknown): unknown {
  const threadId = GetWindowThreadProcessId(targetHwnd, null)
  const info = {
    cbSize: koffi.sizeof(GUITHREADINFO),
    flags: 0,
    hwndActive: null,
    hwndFocus: null,
    hwndCapture: null,
    hwndMenuOwner: null,
    hwndMoveSize: null,
    hwndCaret: null,
    rcCaret: { left: 0, top: 0, right: 0, bottom: 0 }
  }

  if (!GetGUIThreadInfo(threadId, info)) {
    return targetHwnd
  }

  return info.hwndFocus || info.hwndCaret || info.hwndActive || targetHwnd
}

function withAttachedInput<T>(targetHwnd: unknown, fn: () => T): T {
  const targetThreadId = GetWindowThreadProcessId(targetHwnd, null)
  const currentThreadId = GetCurrentThreadId()
  const attached =
    targetThreadId !== currentThreadId
      ? AttachThreadInput(currentThreadId, targetThreadId, true)
      : false

  try {
    return fn()
  } finally {
    if (attached) {
      AttachThreadInput(currentThreadId, targetThreadId, false)
    }
  }
}

function activateTargetWindow(targetHwnd: unknown): unknown {
  AllowSetForegroundWindow(ASFW_ANY)
  BringWindowToTop(targetHwnd)
  SetForegroundWindow(targetHwnd)
  sleepSync(FOREGROUND_DELAY_MS)
  const focusHwnd = getFocusHwnd(targetHwnd)
  if (focusHwnd && IsWindow(focusHwnd)) {
    SetFocus(focusHwnd)
    sleepSync(80)
  }
  return focusHwnd || targetHwnd
}

function releaseModifierKeys(): void {
  keybd_event(VK_SHIFT, 0, KEYEVENTF_KEYUP, 0)
  keybd_event(VK_MENU, 0, KEYEVENTF_KEYUP, 0)
  keybd_event(VK_CONTROL, 0, KEYEVENTF_KEYUP, 0)
}

function sendCtrlC(): void {
  keybd_event(VK_CONTROL, 0, 0, 0)
  keybd_event(VK_C, 0, 0, 0)
  keybd_event(VK_C, 0, KEYEVENTF_KEYUP, 0)
  keybd_event(VK_CONTROL, 0, KEYEVENTF_KEYUP, 0)
}

function captureViaFocusedCopy(targetHwnd: unknown): string | null {
  releaseModifierKeys()
  sleepSync(KEY_RELEASE_DELAY_MS)

  const before = clipboard.readText()
  const marker = createMarker()
  clipboard.writeText(marker)

  withAttachedInput(targetHwnd, () => {
    const focusHwnd = activateTargetWindow(targetHwnd)
    SendMessageW(focusHwnd, WM_COPY, 0, 0)
    sleepSync(80)
    sendCtrlC()
    sleepSync(120)
  })

  sleepSync(CAPTURE_DELAY_MS)
  const captured = readCapturedFromMarker(before, marker)
  restoreClipboard(before)
  return captured
}

function stripHtml(html: string): string {
  const start = html.indexOf('<!--StartFragment-->')
  const end = html.indexOf('<!--EndFragment-->')
  const fragment =
    start >= 0 && end > start
      ? html.slice(start + '<!--StartFragment-->'.length, end)
      : html

  return fragment
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function readClipboardViaPowerShell(): string {
  if (process.platform !== 'win32') return ''

  try {
    return execFileSync(
      'powershell',
      [
        '-NoProfile',
        '-STA',
        '-WindowStyle',
        'Hidden',
        '-Command',
        `
Add-Type -AssemblyName System.Windows.Forms
$text = [System.Windows.Forms.Clipboard]::GetText([System.Windows.Forms.TextDataFormat]::UnicodeText)
if ([string]::IsNullOrWhiteSpace($text)) {
  $text = [System.Windows.Forms.Clipboard]::GetText([System.Windows.Forms.TextDataFormat]::Text)
}
if ([string]::IsNullOrWhiteSpace($text)) {
  $text = [System.Windows.Forms.Clipboard]::GetText()
}
if ([string]::IsNullOrWhiteSpace($text)) {
  $html = [System.Windows.Forms.Clipboard]::GetText([System.Windows.Forms.TextDataFormat]::Html)
  if (-not [string]::IsNullOrWhiteSpace($html)) {
    $start = $html.IndexOf('<!--StartFragment-->')
    $end = $html.IndexOf('<!--EndFragment-->')
    if ($start -ge 0 -and $end -gt $start) {
      $html = $html.Substring($start + 20, $end - $start - 20)
    }
    $text = ($html -replace '<br[^>]*>', ' ' -replace '<[^>]+>', '' -replace '&nbsp;', ' ').Trim()
  }
}
if ([string]::IsNullOrWhiteSpace($text)) {
  $data = [System.Windows.Forms.Clipboard]::GetDataObject()
  if ($null -ne $data) {
    foreach ($format in $data.GetFormats($true)) {
      if ($format -match '(?i)bitmap|audio|drop|file|image|metafile|dib|tiff|png|gif|jpeg|jpg|wav|wave') { continue }
      try {
        $value = $data.GetData($format)
        if ($value -is [string] -and -not [string]::IsNullOrWhiteSpace($value)) {
          if ($format -match '(?i)html') {
            $start = $value.IndexOf('<!--StartFragment-->')
            $end = $value.IndexOf('<!--EndFragment-->')
            if ($start -ge 0 -and $end -gt $start) {
              $value = $value.Substring($start + 20, $end - $start - 20)
            }
            $value = ($value -replace '<br[^>]*>', ' ' -replace '<[^>]+>', '' -replace '&nbsp;', ' ').Trim()
          }
          if (-not [string]::IsNullOrWhiteSpace($value)) {
            $text = $value
            break
          }
        }
      } catch { }
    }
  }
}
if ($null -eq $text) { $text = '' }
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Write-Output $text
`
      ],
      { encoding: 'utf8', timeout: 5000, windowsHide: true }
    ).trim()
  } catch {
    return ''
  }
}

function readClipboardRobust(): string | null {
  const candidates: string[] = []

  try {
    const electronText = clipboard.readText().trim()
    if (electronText) candidates.push(electronText)
  } catch {
    // ignore
  }

  try {
    const html = clipboard.readHTML().trim()
    if (html) {
      const plain = stripHtml(html)
      if (plain) candidates.push(plain)
    }
  } catch {
    // ignore
  }

  const psText = readClipboardViaPowerShell()
  if (psText) candidates.push(psText)

  for (const candidate of candidates) {
    if (!candidate || isMarkerText(candidate)) continue
    return normalizeCaptured(candidate)
  }

  return null
}

function captureFromClipboardOnly(): string | null {
  return readClipboardRobust()
}

export function captureSelectedTextSync(
  excludeHwnd?: Buffer | null,
  preferredHwnd?: unknown,
  mode: CaptureMode = 'selection'
): string | null {
  if (process.platform !== 'win32') return null

  if (mode === 'clipboard') {
    return readClipboardRobust()
  }

  const direct = captureDirectSelectionSync(excludeHwnd, preferredHwnd)
  if (direct) return direct

  const fromClipboard = readClipboardRobust()
  if (fromClipboard) return fromClipboard

  const targetHwnd = resolveTargetHwnd(preferredHwnd ?? GetForegroundWindow(), excludeHwnd)
  if (!targetHwnd) return null

  const blasted = captureViaWmCopyBlast(targetHwnd)
  if (blasted) return blasted

  return null
}

async function captureWindowsSelection(
  excludeHwnd?: Buffer | null,
  preferredHwnd?: unknown,
  mode: CaptureMode = 'selection'
): Promise<string | null> {
  if (mode === 'clipboard') {
    return readClipboardRobust()
  }

  const targetHwnd = resolveTargetHwnd(preferredHwnd ?? GetForegroundWindow(), excludeHwnd)
  if (!targetHwnd) return null

  const direct = captureDirectSelectionSync(excludeHwnd, preferredHwnd)
  if (direct) return direct

  const fromClipboard = readClipboardRobust()
  if (fromClipboard) return fromClipboard

  const blasted = captureViaWmCopyBlast(targetHwnd)
  if (blasted) return blasted

  await sleep(60)
  const copied = captureViaFocusedCopy(targetHwnd)
  if (copied) return copied

  return readClipboardRobust()
}

function simulateCopyMac(): void {
  execFileSync(
    'osascript',
    ['-e', 'tell application "System Events" to keystroke "c" using command down'],
    { timeout: 3000 }
  )
}

export async function captureSelectedText(
  excludeHwnd?: Buffer | null,
  preferredHwnd?: unknown,
  mode: CaptureMode = 'selection'
): Promise<string | null> {
  if (process.platform === 'darwin') {
    if (mode === 'clipboard') {
      return captureFromClipboardOnly()
    }

    const before = clipboard.readText()
    const marker = createMarker()

    try {
      clipboard.writeText(marker)
      await sleep(40)
      simulateCopyMac()
      await sleep(CAPTURE_DELAY_MS)
      const captured = readCapturedFromMarker(before, marker)
      restoreClipboard(before)
      return captured
    } catch {
      restoreClipboard(before)
      return null
    }
  }

  if (process.platform !== 'win32') {
    return null
  }

  return captureWindowsSelection(excludeHwnd, preferredHwnd, mode)
}
