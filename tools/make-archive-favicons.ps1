# Gera favicons do Archive a partir do PNG 256 e do ICO mestre.
# Saida em overlay/renderer: favicon-96x96-v3.png, apple-touch-icon-v3.png, social-share.png, favicon-v3.ico
param(
    [string]$Source = (Join-Path (Split-Path -Parent $PSScriptRoot) 'overlay\assets\archive-256.png'),
    [string]$Ico = (Join-Path (Split-Path -Parent $PSScriptRoot) 'overlay\assets\archive.ico'),
    [string]$OutDir = (Join-Path (Split-Path -Parent $PSScriptRoot) 'overlay\renderer')
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$master = [System.Drawing.Image]::FromFile($Source)
function Save-Resized([int]$size, [string]$name) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)
    $g.DrawImage($master, 0, 0, $size, $size)
    $g.Dispose()
    $bmp.Save((Join-Path $OutDir $name), [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
}
Save-Resized 96 'favicon-96x96-v3.png'
Save-Resized 180 'apple-touch-icon-v3.png'
Save-Resized 512 'social-share.png'
$master.Dispose()
Copy-Item $Ico (Join-Path $OutDir 'favicon-v3.ico') -Force
Write-Host ('favicons gerados em {0}' -f $OutDir)
