# Substitui RT_ICON/RT_GROUP_ICON do executavel pelo ICO do Archive, sem assinatura.
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File tools\patch-exe-icon.ps1 -Exe <exe> -Icon <ico> [-PreviewPng <png>]
param(
    [Parameter(Mandatory = $true)][string]$Exe,
    [Parameter(Mandatory = $true)][string]$Icon,
    [string]$PreviewPng = ''
)
$ErrorActionPreference = 'Stop'
Add-Type -Namespace Archive -Name Resource -MemberDefinition @'
[DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
public static extern IntPtr BeginUpdateResource(string pFileName, bool bDeleteExistingResources);
[DllImport("kernel32.dll", SetLastError = true)]
public static extern bool UpdateResource(IntPtr hUpdate, IntPtr lpType, IntPtr lpName, ushort wLanguage, byte[] lpData, uint cbData);
[DllImport("kernel32.dll", SetLastError = true)]
public static extern bool EndUpdateResource(IntPtr hUpdate, bool fDiscard);
'@

$bytes = [System.IO.File]::ReadAllBytes($Icon)
if ([BitConverter]::ToUInt16($bytes, 0) -ne 0 -or [BitConverter]::ToUInt16($bytes, 2) -ne 1) { throw 'ICO invalido: cabecalho inesperado.' }
$count = [BitConverter]::ToUInt16($bytes, 4)
if ($count -lt 1) { throw 'ICO vazio.' }
$entries = @()
for ($i = 0; $i -lt $count; $i++) {
    $o = 6 + 16 * $i
    $size = [BitConverter]::ToUInt32($bytes, $o + 8)
    $off = [BitConverter]::ToUInt32($bytes, $o + 12)
    $data = New-Object byte[] $size
    [Array]::Copy($bytes, $off, $data, 0, $size)
    $entries += [pscustomobject]@{
        w = $bytes[$o]; h = $bytes[$o + 1]; cc = $bytes[$o + 2]
        planes = [BitConverter]::ToUInt16($bytes, $o + 4)
        bpp = [BitConverter]::ToUInt16($bytes, $o + 6)
        size = $size; data = $data; id = $i + 1
    }
}

$ms = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter($ms)
$bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]$entries.Count)
foreach ($e in $entries) {
    $bw.Write([byte]$e.w); $bw.Write([byte]$e.h); $bw.Write([byte]$e.cc); $bw.Write([byte]0)
    $bw.Write([uint16]$e.planes); $bw.Write([uint16]$e.bpp)
    $bw.Write([uint32]$e.size); $bw.Write([uint16]$e.id)
}
$bw.Flush()
$group = $ms.ToArray()
$bw.Close(); $ms.Close()

$h = [Archive.Resource]::BeginUpdateResource($Exe, $false)
if ($h -eq [IntPtr]::Zero) { throw ('BeginUpdateResource falhou: ' + [Runtime.InteropServices.Marshal]::GetLastWin32Error()) }
$done = $false
try {
    foreach ($e in $entries) {
        $ok = [Archive.Resource]::UpdateResource($h, [IntPtr]3, [IntPtr]$e.id, 1033, $e.data, [uint32]$e.size)
        if (-not $ok) { throw ('UpdateResource RT_ICON ' + $e.id + ' falhou: ' + [Runtime.InteropServices.Marshal]::GetLastWin32Error()) }
    }
    $ok = [Archive.Resource]::UpdateResource($h, [IntPtr]14, [IntPtr]1, 1033, $group, [uint32]$group.Length)
    if (-not $ok) { throw ('UpdateResource RT_GROUP_ICON falhou: ' + [Runtime.InteropServices.Marshal]::GetLastWin32Error()) }
    $ok = [Archive.Resource]::EndUpdateResource($h, $false)
    if (-not $ok) { throw ('EndUpdateResource falhou: ' + [Runtime.InteropServices.Marshal]::GetLastWin32Error()) }
    $done = $true
} finally {
    if (-not $done -and $h -ne [IntPtr]::Zero) { [Archive.Resource]::EndUpdateResource($h, $true) | Out-Null }
}

if ($PreviewPng) {
    Add-Type -AssemblyName System.Drawing
    $ico = [System.Drawing.Icon]::ExtractAssociatedIcon($Exe)
    $bmp = $ico.ToBitmap()
    $bmp.Save($PreviewPng, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose(); $ico.Dispose()
}
Write-Host ('icone aplicado: {0} ({1} entradas)' -f $Exe, $entries.Count)
