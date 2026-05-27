export function formatShortcutLabel(accelerator: string): string {
  return accelerator
    .split('+')
    .map((part) => {
      if (part === 'CommandOrControl') return 'Ctrl'
      if (part === 'Command') return 'Cmd'
      return part
    })
    .join('+')
}

export function keyboardEventToAccelerator(event: KeyboardEvent): string | null {
  const key = event.key
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(key)) return null

  const parts: string[] = []
  if (event.ctrlKey || event.metaKey) parts.push('CommandOrControl')
  if (event.altKey) parts.push('Alt')
  if (event.shiftKey) parts.push('Shift')

  if (key === ' ') parts.push('Space')
  else if (key.length === 1) parts.push(key.toUpperCase())
  else parts.push(key)

  if (parts.length < 2) return null
  return parts.join('+')
}
