[CmdletBinding()]
param([string]$OutputPath = (Join-Path $PWD 'Thox.exe'))

$ErrorActionPreference = 'Stop'
$framework = if ([Environment]::Is64BitOperatingSystem) { 'Framework64' } else { 'Framework' }
$base = Join-Path $env:WINDIR "Microsoft.NET\$framework\v4.0.30319"
$csc = Join-Path $base 'csc.exe'
$refs = 'WindowsBase', 'PresentationFramework', 'PresentationCore' | ForEach-Object {
    "/reference:$base\WPF\$_.dll"
}
$files = 'Demo.cs','Preset.cs','Theme.cs','Profile.cs','Artwork.cs','ThoxView.cs','Navigation.cs','Components.cs','Pages.cs','Popups.cs','ColorPicker.cs' | ForEach-Object { Join-Path $PSScriptRoot $_ }
$xaml = Join-Path $PSScriptRoot 'Thox.xaml'
$png = Join-Path $PSScriptRoot 'operator.png'
if (-not (Test-Path -LiteralPath $png -PathType Leaf)) { throw 'Adicione operator.png junto de Preset.cs.' }
& $csc /nologo "/resource:$png,operator.png" /target:winexe /optimize+ /warn:4 "/out:$OutputPath" "/resource:$xaml,Thox.xaml" "/reference:$base\System.Xaml.dll" @refs @files
if ($LASTEXITCODE -ne 0) { throw "csc.exe ($LASTEXITCODE)" }
Get-Item -LiteralPath $OutputPath

