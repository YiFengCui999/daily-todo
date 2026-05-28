$ErrorActionPreference = 'Stop'
$releasePath = Join-Path $PSScriptRoot '..\release' | Resolve-Path -ErrorAction SilentlyContinue

if (-not $releasePath) {
  exit 0
}

$projectRoot = (Join-Path $PSScriptRoot '..') | Resolve-Path
$releaseDir = Join-Path $projectRoot 'release'

function Stop-AppProcesses {
  $names = @('Daily Todo', 'electron')
  foreach ($name in $names) {
    Get-Process -Name $name -ErrorAction SilentlyContinue | ForEach-Object {
      $path = $_.Path
      if ($null -eq $path) { return }
      if ($path -like '*karin-todo-list*') {
        Write-Host "Stopping $($_.ProcessName) (PID $($_.Id))"
        Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue
      }
    }
  }

  Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
    Where-Object {
      $_.ExecutablePath -and $_.ExecutablePath -like '*karin-todo-list\release*'
    } |
    ForEach-Object {
      Write-Host "Stopping locked process $($_.Name) (PID $($_.ProcessId))"
      Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
    }
}

function Remove-ReleaseDirectory {
  param([string]$Path)

  if (-not (Test-Path $Path)) {
    return $true
  }

  for ($attempt = 1; $attempt -le 5; $attempt++) {
    try {
      Remove-Item -LiteralPath $Path -Recurse -Force -ErrorAction Stop
      return $true
    } catch {
      if ($attempt -lt 5) {
        Write-Host "Release folder locked, retrying in 1s ($attempt/5)..."
        Start-Sleep -Seconds 1
        Stop-AppProcesses
      } else {
        Write-Error @"
Cannot delete '$Path'. Close Daily Todo completely (including tray/background), then run:
  npm run clean-release
Or manually end task for 'Daily Todo.exe' in Task Manager.
"@
        return $false
      }
    }
  }

  return $false
}

Stop-AppProcesses
Start-Sleep -Milliseconds 800

if (-not (Remove-ReleaseDirectory -Path $releaseDir)) {
  exit 1
}

Write-Host "Removed $releaseDir"
