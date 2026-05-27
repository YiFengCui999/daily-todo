$ErrorActionPreference = 'Stop'

$root = Split-Path $PSScriptRoot -Parent
$outDir = Join-Path $root 'resources'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

Add-Type -AssemblyName System.Drawing

$size = 256
$bmp = New-Object System.Drawing.Bitmap $size, $size
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.Clear([System.Drawing.Color]::Transparent)

$rect = New-Object System.Drawing.Rectangle 0, 0, $size, $size
$brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  $rect,
  [System.Drawing.Color]::FromArgb(255, 139, 92, 246),
  [System.Drawing.Color]::FromArgb(255, 236, 72, 153),
  135
)

$padding = [int][Math]::Round($size * 0.08)
$g.FillEllipse($brush, $padding, $padding, $size - $padding * 2, $size - $padding * 2)

$fontSize = [single]([Math]::Round($size * 0.38))
$font = New-Object System.Drawing.Font(
  'Segoe UI',
  $fontSize,
  [System.Drawing.FontStyle]::Bold,
  [System.Drawing.GraphicsUnit]::Pixel
)
$format = New-Object System.Drawing.StringFormat
$format.Alignment = [System.Drawing.StringAlignment]::Center
$format.LineAlignment = [System.Drawing.StringAlignment]::Center
$textRect = New-Object System.Drawing.RectangleF 0, 0, $size, $size
$g.DrawString('T', $font, [System.Drawing.Brushes]::White, $textRect, $format)

$pngPath = Join-Path $outDir 'icon.png'
$bmp.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png)

$font.Dispose()
$brush.Dispose()
$g.Dispose()
$bmp.Dispose()

Write-Host "Generated $pngPath"
