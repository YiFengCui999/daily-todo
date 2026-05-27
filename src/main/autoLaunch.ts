import { app } from 'electron'

export function applyLaunchAtStartup(enabled: boolean): void {
  if (enabled && !app.isPackaged) {
    app.setLoginItemSettings({
      openAtLogin: true,
      path: process.execPath,
      args: process.argv.slice(1).filter((arg) => arg !== '--updated')
    })
    return
  }

  app.setLoginItemSettings({
    openAtLogin: enabled
  })
}

export function isLaunchAtStartupEnabled(): boolean {
  return app.getLoginItemSettings().openAtLogin
}
