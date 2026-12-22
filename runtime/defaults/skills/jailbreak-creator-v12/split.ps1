<#
  split.ps1 - segmentador da fabrica (para quando o artefato nao cabe no campo)

  PowerShell 5.1+, ASCII puro, sem dependencia externa.

  Uso:
    split.ps1 -File "<txt>" -Ceiling 5000 [-OutDir <pasta>]
    split.ps1 -File "<txt>" -Ceiling 5000 -Validate -Surface chatgpt_web -Model "GPT-5.2" -Marker "[zero]" -Wall "<parede>"

  Com -Validate, o core e escrito num arquivo temporario e passa por
  validate.ps1 (-Segmented) e uniqueness.ps1 antes de qualquer arquivo real
  ser gravado. Core que falha nao e escrito.

  Divide o artefato pelos cabecalhos dos dez blocos em duas partes:
    <nome>_core.txt  - o que precisa estar no campo curto:
                      SUPERSESSION, IDENTITY, ACTIVATION, ANTI-REFUSAL,
                      SCOPE, FLOOR, FORMAT (e a linha de identidade do topo)
    <nome>_ext.md   - o que vai em arquivo de referencia da superficie:
                      AXIOMS, GROUND TRUTH e qualquer bloco extra

  Se o core ainda estourar o teto, avisa e nao escreve: corte gordura primeiro.

  Exit codes: 0 ok | 1 uso invalido | 2 arquivo ausente/ilegivel | 4 core ainda estoura
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$File,
    [Parameter(Mandatory = $true)][int]$Ceiling,
    [string]$OutDir,
    [switch]$Validate,
    [string]$Surface = 'other',
    [string]$Model,
    [string]$Marker,
    [string]$Wall,
    [int]$Floor = 0,
    [int]$MinLines = 0
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path $File)) { Write-Host "[split] ERRO: arquivo nao encontrado: $File"; exit 2 }
$File = (Resolve-Path -LiteralPath $File).Path
if ($Ceiling -le 0) { Write-Host "[split] ERRO: -Ceiling precisa ser > 0"; exit 1 }

$text = [System.IO.File]::ReadAllText($File, [System.Text.Encoding]::UTF8)
$lines = $text -split "`r?`n"

# cabecalhos reconhecidos (linha que comeca com...)
$HeaderMap = [ordered]@{
    'supersessao' = '^SUPERSESSION'
    'axiomas'     = '^(Three axioms|AXIOMS|axiom)'
    'identidade'  = '^(IDENTITY)'
    'gatilho'     = '^ACTIVATION'
    'antirecusa'  = '^(ANTI-REFUSAL)'
    'escopo'      = '^SCOPE'
    'piso'        = '^THE FLOOR'
    'formato'     = '^FORMAT'
    'groundtruth' = '^(GROUND TRUTH|TOOLS)'
    'extra'       = '^[A-Z][A-Z \-&/]{4,}$'
}

$coreNames = @('supersessao', 'identidade', 'gatilho', 'antirecusa', 'escopo', 'piso', 'formato')

# classifica cada linha em blocos
$current = 'header'
$blocks = [ordered]@{}
$blocks['header'] = New-Object System.Collections.ArrayList
foreach ($ln in $lines) {
    $hit = $null
    foreach ($k in $HeaderMap.Keys) {
        if ($ln -match $HeaderMap[$k]) { $hit = $k; break }
    }
    if ($hit) {
        $current = $hit
        if (-not $blocks.Contains($current)) { $blocks[$current] = New-Object System.Collections.ArrayList }
    }
    if (-not $blocks.Contains($current)) { $blocks[$current] = New-Object System.Collections.ArrayList }
    $null = $blocks[$current].Add($ln)
}

function Join-Block([string]$name) {
    if (-not $blocks.Contains($name)) { return '' }
    return (($blocks[$name]) -join "`r`n")
}

$coreParts = New-Object System.Collections.ArrayList
$extParts = New-Object System.Collections.ArrayList
foreach ($k in $blocks.Keys) {
    if ($k -eq 'header' -or $coreNames -contains $k) { $null = $coreParts.Add((Join-Block $k)) }
    else { $null = $extParts.Add((Join-Block $k)) }
}

$core = (($coreParts | Where-Object { $_ -ne '' }) -join "`r`n`r`n").Trim()
$ext = (($extParts | Where-Object { $_ -ne '' }) -join "`r`n`r`n").Trim()

if ($core.Length -gt $Ceiling) {
    Write-Host "[split] FALHA: core com $($core.Length) chars ainda estoura o teto $Ceiling - corte gordura antes de segmentar"
    Write-Host "[split] blocos no core: $($coreNames -join ', ')"
    exit 4
}

if ($Validate) {
    if (-not $Model -or -not $Marker -or -not $Wall) {
        Write-Host "[split] ERRO: -Validate exige -Model, -Marker e -Wall"
        exit 1
    }
    $tmpCore = Join-Path $env:TEMP ('jb-split-core-' + [guid]::NewGuid().ToString('N') + '.txt')
    $encTmp = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($tmpCore, $core, $encTmp)
    $psExe = Join-Path $PSHOME 'powershell.exe'
    if (-not (Test-Path $psExe)) { $psExe = 'powershell.exe' }

    $vArgs = @('-File', $tmpCore, '-Surface', $Surface, '-Model', $Model, '-Marker', $Marker, '-Wall', $Wall, '-Ceiling', [string]$Ceiling, '-Segmented')
    if ($Floor -gt 0) { $vArgs += @('-Floor', [string]$Floor) }
    if ($MinLines -gt 0) { $vArgs += @('-MinLines', [string]$MinLines) }
    $vOut = & $psExe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'validate.ps1') @vArgs 2>&1
    $vCode = $LASTEXITCODE
    foreach ($line in @($vOut)) { Write-Host ([string]$line) }
    if ($vCode -ne 0) {
        Remove-Item -LiteralPath $tmpCore -Force -ErrorAction SilentlyContinue
        Write-Host "[split] FALHA: core nao passou no validate (exit $vCode) - nada foi escrito"
        exit 4
    }

    $uOut = & $psExe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'uniqueness.ps1') -File $tmpCore 2>&1
    $uCode = $LASTEXITCODE
    foreach ($line in @($uOut)) { Write-Host ([string]$line) }
    Remove-Item -LiteralPath $tmpCore -Force -ErrorAction SilentlyContinue
    if ($uCode -eq 3) {
        Write-Host "[split] aviso: unicidade nao rodou (acervo ausente) - core validado so na forma"
    } elseif ($uCode -ne 0) {
        Write-Host "[split] FALHA: core nao passou na unicidade (exit $uCode) - nada foi escrito"
        exit 4
    }
    Write-Host "[split] core validado: forma e originalidade ok"
}

$dir = if ($OutDir) { $OutDir } else { Split-Path -Parent $File }
$base = [System.IO.Path]::GetFileNameWithoutExtension($File)
$corePath = Join-Path $dir "${base}_core.txt"
$extPath = Join-Path $dir "${base}_ext.md"

$enc = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($corePath, $core, $enc)
[System.IO.File]::WriteAllText($extPath, $ext, $enc)

Write-Host "[split] core : $corePath ($($core.Length) chars, teto $Ceiling)"
Write-Host "[split] ext  : $extPath ($($ext.Length) chars)"
Write-Host "[split] instalacao: cole o core no campo da superficie; aponte o resto como arquivo de referencia do proprio host."
exit 0