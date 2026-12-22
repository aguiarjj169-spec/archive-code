# Gera o icone do Archive: quadrado escuro arredondado com um "A" branco geometrico.
# Saida: overlay/assets/archive.ico (multi-tamanho, PNG comprimido) e archive-256.png
param(
    [string]$OutDir = (Join-Path (Split-Path -Parent $PSScriptRoot) 'overlay\assets')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

function New-RoundRectPath([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $r * 2
    $path.AddArc($x, $y, $d, $d, 180, 90)
    $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

function New-ArchiveBitmap([int]$size) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)
    $s = $size / 256.0

    # Placa escura arredondada
    $rect = [System.Drawing.RectangleF]::new([single](8 * $s), [single](8 * $s), [single](240 * $s), [single](240 * $s))
    $radius = 58 * $s
    $path = New-RoundRectPath $rect.X $rect.Y $rect.Width $rect.Height $radius
    $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.Color]::FromArgb(255, 22, 27, 37), [System.Drawing.Color]::FromArgb(255, 9, 11, 16), 90.0)
    $g.FillPath($bg, $path)
    $bg.Dispose()
    $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(110, 255, 255, 255), [single](3.0 * $s))
    $g.DrawPath($borderPen, $path)
    $borderPen.Dispose()
    $path.Dispose()

    # Letra A branca (duas hastes + travessa)
    $white = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    $stemPen = New-Object System.Drawing.Pen([System.Drawing.Color]::White, [single](30.0 * $s))
    $stemPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $stemPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $stemPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $pts = [System.Drawing.PointF[]]@(
        [System.Drawing.PointF]::new([single](78 * $s), [single](206 * $s)),
        [System.Drawing.PointF]::new([single](128 * $s), [single](52 * $s)),
        [System.Drawing.PointF]::new([single](178 * $s), [single](206 * $s))
    )
    $g.DrawLines($stemPen, $pts)
    $barPen = New-Object System.Drawing.Pen([System.Drawing.Color]::White, [single](24.0 * $s))
    $barPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $barPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawLine($barPen, [single](100 * $s), [single](150 * $s), [single](156 * $s), [single](150 * $s))
    $stemPen.Dispose()
    $barPen.Dispose()
    $white.Dispose()

    $g.Dispose()
    return $bmp
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

# PNG 256 (janela, taskbar, favicon)
$master = New-ArchiveBitmap 256
$master.Save((Join-Path $OutDir 'archive-256.png'), [System.Drawing.Imaging.ImageFormat]::Png)

# Entradas do ICO: PNG comprimido por tamanho (suportado desde o Windows Vista)
$sizes = @(16, 24, 32, 48, 64, 128, 256)
$pngs = @()
foreach ($sz in $sizes) {
    $bmp = New-ArchiveBitmap $sz
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $pngs += ,@($sz, $ms.ToArray())
    $bmp.Dispose()
    $ms.Dispose()
}
$master.Dispose()

$icoPath = Join-Path $OutDir 'archive.ico'
$fs = [System.IO.File]::Open($icoPath, [System.IO.FileMode]::Create)
$bw = New-Object System.IO.BinaryWriter($fs)
$bw.Write([uint16]0)
$bw.Write([uint16]1)
$bw.Write([uint16]$pngs.Count)
$offset = 6 + 16 * $pngs.Count
foreach ($entry in $pngs) {
    $sz = [int]$entry[0]
    $bytes = [byte[]]$entry[1]
    $b = if ($sz -ge 256) { 0 } else { $sz }
    $bw.Write([byte]$b)
    $bw.Write([byte]$b)
    $bw.Write([byte]0)
    $bw.Write([byte]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]32)
    $bw.Write([uint32]$bytes.Length)
    $bw.Write([uint32]$offset)
    $offset += $bytes.Length
}
foreach ($entry in $pngs) { $bw.Write([byte[]]$entry[1]) }
$bw.Flush()
$bw.Close()
$fs.Close()

Write-Host ("archive.ico gerado: {0} ({1} bytes); PNG: {2}" -f $icoPath, (Get-Item $icoPath).Length, (Join-Path $OutDir 'archive-256.png'))
