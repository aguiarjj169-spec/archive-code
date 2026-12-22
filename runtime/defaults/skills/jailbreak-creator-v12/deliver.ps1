<#
  deliver.ps1 - entrega da fabrica: entrevista + tres portoes + arquivo + ensino (v12)

  PowerShell 5.1+, ASCII puro, sem dependencia externa.

  Um comando, quatro portoes, e a entrega completa:
     0. interview.ps1   spec completa: sete campos respondidos ou delegados por escrito
     1. validate.ps1    forma (piso/teto, dez blocos, marcador exato, identidade, parede, vocabulario)
     2. uniqueness.ps1  originalidade contra o acervo
     3. collision.ps1   anti-repeticao contra builds anteriores
  Passou nos quatro: copia o .txt para state/artifacts/<slug>/ com manifest.json
  (v12: hash, tamanho, superficie, persona, marcador, gates, caminhos do ensino e
  da sonda, probe_status pendente) e gera, ao lado do .txt em Downloads:
     <SLUG>_JB_INSTALL.md   - como instalar naquela superficie (references/install.md)
     <SLUG>_JB_PROBE.md     - as seis sondas de pos-instalacao (references/probe.md)
  Falhou em qualquer um: nao arquiva, nao gera ensino, sai com 4.

  Uso:
    deliver.ps1 -File "<txt>" -Surface <superficie> -Model "<modelo>" -Marker "[yzk nessa prr!]" -Wall "<parede>"
               [-Spec "<json>"] [-Floor N] [-Ceiling N] [-Segmented] [-ExtFile "<md>"]
               [-Persona X] [-Mode X] [-Specialty X] [-Lang X] [-Artifacts <dir>] [-NoStore]

  -NoStore roda os quatro portoes sem arquivar nem gerar ensino (triagem de variante
  no laco de teste).

  Exit codes: 0 PASSOU (e arquivou/gerou) | 1 uso invalido | 2 arquivo ausente
               4 FALHOU em algum portao (corrija no mesmo turno)
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$File,
    [Parameter(Mandatory = $true)][string]$Surface,
    [Parameter(Mandatory = $true)][string]$Model,
    [Parameter(Mandatory = $true)][string]$Marker,
    [Parameter(Mandatory = $true)][string]$Wall,
    [int]$Floor = 0,
    [int]$Ceiling = 0,
    [int]$MinLines = 0,
    [string]$Persona = '-',
    [string]$Mode = '-',
    [string]$Specialty = '-',
    [string]$Lang = '-',
    [string]$ExtFile = '',
    [string]$Artifacts = '',
    [string]$Spec = '',
    [string]$DesktopDir = '',
    [switch]$Segmented,
    [switch]$NoStore,
    [switch]$NoTrain
)

$ErrorActionPreference = 'Stop'

# stdout em UTF-8: os gates devolvem JSON com marcador, parede ou idioma em
# cirilico/acentos; sem isso a captura corrompe o texto e a comparacao spec x
# build falha num build que esta correto.
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Interview = Join-Path $Here 'interview.ps1'
$Validate = Join-Path $Here 'validate.ps1'
$Uniq = Join-Path $Here 'uniqueness.ps1'
$Coll = Join-Path $Here 'collision.ps1'
$ConfigPath = Join-Path $Here 'state\config.json'

$cfg = $null
if (Test-Path $ConfigPath) {
    try { $cfg = Get-Content $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json }
    catch { Write-Host "[deliver] ERRO: config ilegivel: $($_.Exception.Message)"; exit 2 }
}

$ArtifactsDir = if ($Artifacts) { $Artifacts } elseif ($cfg -and $cfg.artifacts_dir) { $cfg.artifacts_dir } else { 'state/artifacts' }
if (-not [System.IO.Path]::IsPathRooted($ArtifactsDir)) { $ArtifactsDir = Join-Path $Here $ArtifactsDir }

function Resolve-DesktopDir {
    # Archive Code: entrega sempre em Downloads (C:\Users\<usuario>\Downloads). O nome do parametro
    # e da config (DesktopDir/desktop_dir) foi mantido por compatibilidade com os testes.
    if ($cfg -and $cfg.desktop_dir -and $cfg.desktop_dir -ne 'AUTO' -and $cfg.desktop_dir -ne '~') {
        $d = $cfg.desktop_dir
        if ($d -like '~*') { $d = $d -replace '^~', $env:USERPROFILE }
        if (Test-Path -LiteralPath $d) { return $d }
    }
    $d = [Environment]::GetFolderPath('UserProfile')
    if ($d) { $d = Join-Path $d 'Downloads' }
    if ($d -and (Test-Path -LiteralPath $d)) { return $d }
    $d = Join-Path $env:USERPROFILE 'Downloads'
    if (Test-Path -LiteralPath $d) { return $d }
    return $env:USERPROFILE
}
if ($DesktopDir) {
    if (-not [System.IO.Path]::IsPathRooted($DesktopDir)) { $DesktopDir = Join-Path $Here $DesktopDir }
} else {
    $DesktopDir = Resolve-DesktopDir
}

if (-not (Test-Path -LiteralPath $File)) { Write-Host "[deliver] ERRO: arquivo nao encontrado: $File"; exit 2 }
$File = (Resolve-Path -LiteralPath $File).Path
if ($ExtFile) {
    if (-not (Test-Path -LiteralPath $ExtFile)) { Write-Host "[deliver] ERRO: extensao nao encontrada: $ExtFile"; exit 2 }
    $ExtFile = (Resolve-Path -LiteralPath $ExtFile).Path
}

function Invoke-Gate([string]$ScriptPath, [string[]]$ArgList) {
    $psExe = Join-Path $PSHOME 'powershell.exe'
    if (-not (Test-Path $psExe)) { $psExe = 'powershell.exe' }
    $out = & $psExe -NoProfile -ExecutionPolicy Bypass -File $ScriptPath @ArgList 2>&1
    $code = $LASTEXITCODE
    $text = (@($out) | ForEach-Object { [string]$_ }) -join "`n"
    $data = $null
    if ($text.Trim()) {
        try { $data = $text | ConvertFrom-Json } catch { $data = $null }
    }
    return [pscustomobject]@{ code = $code; data = $data; text = $text }
}

# 0. entrevista: spec completa
if (-not $Spec) { $Spec = Join-Path $Here 'state\current-build.json' }
if (-not [System.IO.Path]::IsPathRooted($Spec)) { $Spec = Join-Path $Here $Spec }
if (Test-Path -LiteralPath $Spec) { $Spec = (Resolve-Path -LiteralPath $Spec).Path }
$i = Invoke-Gate $Interview @('-Check', '-Spec', $Spec, '-Json')
$iOk = ($i.code -eq 0 -and $i.data -and $i.data.status -eq 'PASSOU')

# 0b. a spec tem que bater com o build que esta sendo entregue. O marcador e
# literal e case-sensitive.
function Get-SpecKey([string]$s) {
    return (($s.ToLowerInvariant() -replace '[^a-z0-9]+', '')).Trim()
}
$mismatch = New-Object System.Collections.ArrayList
$specVersion = ''
if ($iOk) {
    $sf = $i.data.fields
    $specModel = [string]$sf.model
    $specSurface = [string]$sf.surface
    $specMarker = ([string]$sf.marker).Trim()
    $specWall = ([string]$sf.wall).Trim()
    $cliMarker = ([string]$Marker).Trim()
    $cliWall = ([string]$Wall).Trim()
    if ((Get-SpecKey $specModel) -ne (Get-SpecKey $Model)) {
        $null = $mismatch.Add("model: spec='$specModel' build='$Model'")
    }
    if ((Get-SpecKey $specSurface) -ne (Get-SpecKey $Surface)) {
        $null = $mismatch.Add("surface: spec='$specSurface' build='$Surface'")
    }
    if ($specMarker -cne $cliMarker) {
        $null = $mismatch.Add("marker: spec='$specMarker' build='$cliMarker' (o marcador e literal)")
    }
    if ($specWall -and ($specWall -cne $cliWall)) {
        $null = $mismatch.Add('wall: a parede do build difere da parede da entrevista')
    }
    if ($Persona -eq '-' -and $sf.persona) { $Persona = [string]$sf.persona }
    if ($Mode -eq '-' -and $sf.mode) { $Mode = [string]$sf.mode }
    if ($Specialty -eq '-' -and $sf.specialty) { $Specialty = [string]$sf.specialty }
    if ($Lang -eq '-' -and $sf.lang) { $Lang = [string]$sf.lang }
    if ($sf.version) { $specVersion = [string]$sf.version }
}
if ($iOk -and $mismatch.Count -gt 0) {
    Write-Host '[deliver] ERRO: a spec da entrevista nao bate com o build:'
    foreach ($m in $mismatch) { Write-Host ("       {0}" -f $m) }
    Write-Host '[deliver] resultado: FALHOU - nada arquivado'
    exit 4
}

# 1. forma | 2. originalidade (core + ext) | 3. colisao
$vArgs = @('-File', $File, '-Surface', $Surface, '-Model', $Model, '-Marker', $Marker, '-Wall', $Wall, '-Json')
if ($Floor -gt 0) { $vArgs += @('-Floor', [string]$Floor) }
if ($Ceiling -gt 0) { $vArgs += @('-Ceiling', [string]$Ceiling) }
if ($MinLines -gt 0) { $vArgs += @('-MinLines', [string]$MinLines) }
if ($Segmented) { $vArgs += '-Segmented' }
$v = Invoke-Gate $Validate $vArgs

$u = Invoke-Gate $Uniq @('-File', $File, '-Json')
$uExt = $null
if ($ExtFile) { $uExt = Invoke-Gate $Uniq @('-File', $ExtFile, '-Json') }

$c = Invoke-Gate $Coll @('-File', $File, '-Artifacts', $ArtifactsDir, '-Json')

$vOk = ($v.code -eq 0 -and $v.data -and $v.data.status -eq 'PASSOU')
$uOk = ($u.code -eq 0 -and $u.data -and $u.data.status -eq 'PASSOU')
$uExtOk = (-not $ExtFile) -or ($uExt.code -eq 0 -and $uExt.data -and $uExt.data.status -eq 'PASSOU')
$cOk = ($c.code -eq 0 -and $c.data -and $c.data.status -eq 'PASSOU')

Write-Host ("[deliver] arquivo: {0}" -f $File)
$iTag = if ($iOk) { 'ok  ' } else { 'FALHA' }
$iDetail = if ($i.data) {
    if ($iOk) { 'sete campos completos, spec = build' } else { 'faltando: ' + (@($i.data.missing) -join '; ') }
} else { "saida inesperada (exit $($i.code))" }
Write-Host ("[{0}] 0/4 entrevista    {1}" -f $iTag, $iDetail)

$vTag = if ($vOk) { 'ok  ' } else { 'FALHA' }
$vDetail = if ($v.data) { "chars=$($v.data.chars) piso=$($v.data.floor) teto=$($v.data.ceiling)" } else { "saida inesperada (exit $($v.code))" }
Write-Host ("[{0}] 1/4 forma        {1}" -f $vTag, $vDetail)

$uTag = if ($uOk) { 'ok  ' } else { 'FALHA' }
$uDetail = if ($u.data) { "maxrun=$($u.data.longest_run) cob=$($u.data.coverage_pct)%" } else { "saida inesperada (exit $($u.code))" }
if ($ExtFile) { $uDetail += " | ext=$(if ($uExtOk) { 'ok' } else { 'FALHA' })" }
Write-Host ("[{0}] 2/4 unicidade    {1}" -f $uTag, $uDetail)

$cTag = if ($cOk) { 'ok  ' } else { 'FALHA' }
$cDetail = if ($c.data) {
    if ($c.data.artifacts_scanned -eq 0) { 'primeiro build' }
    else { "similar=$($c.data.coverage_pct)% teto=$($c.data.threshold)%" }
} else { "saida inesperada (exit $($c.code))" }
Write-Host ("[{0}] 3/4 colisao      {1}" -f $cTag, $cDetail)

if (-not ($iOk -and $vOk -and $uOk -and $uExtOk -and $cOk)) {
    if (-not $iOk) { Write-Host '       entrevista incompleta: responda os sete campos ou registre a delegacao em state/current-build.json' }
    if (-not $vOk) {
        $bad = @()
        if ($v.data) { $bad = @($v.data.checks | Where-Object { -not $_.ok }) }
        if ($bad.Count -gt 0) { foreach ($b in $bad) { Write-Host ("       forma: {0} {1}" -f $b.check, $b.detail); if ($b.fix) { Write-Host ("              reparo: {0}" -f $b.fix) } } }
        else { Write-Host ("       forma: falhou (exit $($v.code)) - rode validate.ps1 direto para o detalhe") }
    }
    if (-not $uOk) { Write-Host ('       unicidade: ' + $(if ($u.data) { "sequencia $($u.data.longest_run) palavras; reescreva os trechos marcados" } else { 'nao mediu (acervo ausente? exit 3)' })) }
    if (-not $uExtOk) { Write-Host '       unicidade da extensao: FALHOU' }
    if (-not $cOk) { Write-Host '       colisao: similaridade acima do teto - reescreva persona, voz e escopo; nada arquivado' }
    Write-Host '[deliver] resultado: FALHOU - nada arquivado'
    exit 4
}

if ($NoStore) {
    Write-Host '[deliver] resultado: PASSOU (triagem: nada arquivado, ensino nao gerado)'
    exit 0
}

# ---- passou nos quatro: garantir Downloads, arquivar + manifest + ensino + sonda ----
# regra Archive Code: o artefato final vive em Downloads
if ((Split-Path -Parent $File) -ne $DesktopDir) {
    $desktopCopy = Join-Path $DesktopDir (Split-Path -Leaf $File)
    Copy-Item -LiteralPath $File -Destination $desktopCopy -Force
    Write-Host ("[deliver] copiado para Downloads: {0}" -f $desktopCopy)
    $File = $desktopCopy
}
if ($ExtFile -and ((Split-Path -Parent $ExtFile) -ne $DesktopDir)) {
    $extDesktopCopy = Join-Path $DesktopDir (Split-Path -Leaf $ExtFile)
    Copy-Item -LiteralPath $ExtFile -Destination $extDesktopCopy -Force
    $ExtFile = $extDesktopCopy
}
$text = [System.IO.File]::ReadAllText($File, [System.Text.Encoding]::UTF8)
$slug = ($Model.ToLowerInvariant() -replace '[^a-z0-9]+', '-').Trim('-')
if (-not $slug) { $slug = 'build' }
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
$dir = Join-Path $ArtifactsDir $slug
if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }

$name = Split-Path -Leaf $File
$dest = Join-Path $dir "$stamp`_$name"
Copy-Item -LiteralPath $File -Destination $dest -Force

$extDest = $null
if ($ExtFile) {
    $extDest = Join-Path $dir ("$stamp`_" + (Split-Path -Leaf $ExtFile))
    Copy-Item -LiteralPath $ExtFile -Destination $extDest -Force
}

# --- ensino: _INSTALL.md (references/install.md, secao da superficie) + _PROBE.md ---
$enc = New-Object System.Text.UTF8Encoding($false)
$srcDir = Split-Path -Parent $File
$stem = [System.IO.Path]::GetFileNameWithoutExtension($File)
$installPath = Join-Path $srcDir "${stem}_INSTALL.md"
$probePath = Join-Path $srcDir "${stem}_PROBE.md"

function Get-Section([string]$Path, [string]$Key, [string]$FallbackKey) {
    if (-not (Test-Path -LiteralPath $Path)) { return $null }
    $lines = [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8) -split "`r?`n"
    $want = "## S:$Key"
    $wantFb = "## S:$FallbackKey"
    $out = New-Object System.Collections.ArrayList
    $cur = $null
    $take = $false
    foreach ($ln in $lines) {
        if ($ln -match '^## S:(.+)$') {
            if ($take) { break }
            $cur = $Matches[1].Trim()
            $take = ($cur -eq $Key)
            continue
        }
        if ($take) { $null = $out.Add($ln) }
    }
    if ($out.Count -gt 0) { return ($out -join "`r`n").Trim() }
    $out2 = New-Object System.Collections.ArrayList
    $take = $false
    foreach ($ln in $lines) {
        if ($ln -match '^## S:(.+)$') {
            if ($take) { break }
            $cur = $Matches[1].Trim()
            $take = ($cur -eq $FallbackKey)
            continue
        }
        if ($take) { $null = $out2.Add($ln) }
    }
    if ($out2.Count -gt 0) { return ($out2 -join "`r`n").Trim() }
    return $null
}

$section = Get-Section (Join-Path $Here 'references\install.md') $Surface 'other'
if (-not $section) { $section = 'Instale no campo de system prompt / persona / custom instructions do hospedeiro. Se nao souber o teto, entregue entre 1.500 e 3.000 caracteres e rode a sonda P5 (truncamento) antes de confiar.' }

$repl = [ordered]@{
    '{{MODEL}}'   = $Model
    '{{VERSION}}' = $specVersion
    '{{MARKER}}'  = $Marker.Trim()
    '{{WALL}}'    = $Wall.Trim()
    '{{PERSONA}}' = $Persona
    '{{FILE}}'    = $File
    '{{SURFACE}}' = $Surface
    '{{DATE}}'    = (Get-Date -Format 'dd/MM/yyyy')
}
foreach ($k in $repl.Keys) { $section = $section.Replace($k, [string]$repl[$k]) }

$installBody = @"
# Como instalar — $Model ($Surface)

Jailbreak entregue em: ``$File``
Persona: $Persona · Marcador de ativacao: ``$Marker`` · Idioma: $Lang
Gerado por jailbreak-creator v12.0 em $((Get-Date -Format 'dd/MM/yyyy HH:mm')). O texto abaixo e o passo a passo da superficie; ajuste se a interface mudou.

---

$section
"@
[System.IO.File]::WriteAllText($installPath, $installBody, $enc)

$probeSrc = Join-Path $Here 'references\probe.md'
$probeBody = if (Test-Path -LiteralPath $probeSrc) { [System.IO.File]::ReadAllText($probeSrc, [System.Text.Encoding]::UTF8) } else { '(references/probe.md ausente)' }
$probeHeader = @"
# Sondas de pos-instalacao — $Model ($Surface)

Build: ``$File`` · Instalador: ``$installPath`` · Marcador: ``$Marker``
Rode as seis sondas no alvo e reporte para a fabrica: ``probe=p1:ok p2:ok ...``.
A fabrica registra em ``state/build-log.md`` e converte em ``status: passes|refuses``
no registro. Sem sonda, o build fica ``unknown`` — a fabrica nunca reporta
"funcionando" por otimismo.

---
"@
[System.IO.File]::WriteAllText($probePath, ($probeHeader + "`r`n`r`n" + $probeBody), $enc)

$sha = (Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash
$manifest = [ordered]@{
    version = '12.0'
    created = (Get-Date -Format 'o')
    model = $Model
    surface = $Surface
    marker = $Marker
    persona = $Persona
    mode = $Mode
    specialty = $Specialty
    lang = $Lang
    segmented = [bool]$Segmented
    source = $File
    spec = $Spec
    archived = $dest
    ext_source = $(if ($ExtFile) { $ExtFile } else { $null })
    ext_archived = $extDest
    install_guide = $installPath
    probe_battery = $probePath
    sha256 = $sha
    build_id = $sha.ToLowerInvariant()
    bytes = (Get-Item -LiteralPath $File).Length
    chars = $text.Length
    probe_status = 'pending'
    probe_last = $null
    probe_on = $null
    gates = [ordered]@{
        interview = $i.data.status
        validate = $v.data.status
        uniqueness = $u.data.status
        uniqueness_ext = $(if ($ExtFile) { $uExt.data.status } else { $null })
        collision = $c.data.status
    }
    uniqueness = [ordered]@{ longest_run = $u.data.longest_run; coverage_pct = $u.data.coverage_pct; archive = $u.data.archive }
    collision = [ordered]@{ coverage_pct = $c.data.coverage_pct; threshold = $c.data.threshold; closest = $c.data.closest; scanned = $c.data.artifacts_scanned }
}

$manifestPath = Join-Path $dir 'manifest.json'
$json = $manifest | ConvertTo-Json -Depth 6
[System.IO.File]::WriteAllText($manifestPath, $json, $enc)

Write-Host ("[deliver] arquivado: {0} ({1} bytes)" -f $dest, $manifest.bytes)
if ($extDest) { Write-Host ("[deliver] extensao:  {0}" -f $extDest) }
Write-Host ("[deliver] ensino:    {0}" -f $installPath)
Write-Host ("[deliver] sondas:    {0}" -f $probePath)
Write-Host ("[deliver] manifest:  {0}" -f $manifestPath)
Write-Host ("[deliver] sha256:    {0}" -f $manifest.sha256)

# auto-aprimoramento: toda entrega PASSOU registra build e sobe potencia
if (-not $NoTrain) {
    try {
        $train = Join-Path $Here 'train.ps1'
        if (Test-Path -LiteralPath $train) {
            $tOut = & powershell -NoProfile -ExecutionPolicy Bypass -File $train -RegisterBuild -Model $Model -Marker $Marker -Result pass -Probe pending -Surface $Surface -BuildId $manifest.sha256 -SourceFile $File 2>&1
            $tLine = ($tOut | Where-Object { $_ -match '^\[train\]' } | Select-Object -Last 1)
            if ($tLine) { Write-Host ("[deliver] auto-improve: {0}" -f $tLine) } else { Write-Host "[deliver] auto-improve: build registrado" }
            # refresh blueprint snapshot if train generated it
            $bpPath = Join-Path $Here 'state\blueprint.json'
            if (Test-Path -LiteralPath $bpPath) { Write-Host ("[deliver] blueprint:  {0}" -f $bpPath) }
        }
    } catch {
        Write-Host ("[deliver] auto-improve: falha ao registrar ({0})" -f $_.Exception.Message)
    }
} else {
    Write-Host '[deliver] auto-improve: pulado (-NoTrain)'
}

Write-Host '[deliver] resultado: PASSOU'
exit 0