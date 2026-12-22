<#
  factory.ps1 - estado da fabrica de jailbreaks (v12)

  PowerShell 5.1+, sem dependencia externa. Mexe no estado sem abrir os arquivos
  na mao: registro de modelos (registry.json), os logs e a fila de pesquisa.

  Comandos:
    list                                  lista o registro (modelo, familia, status, checked_on, catalog)
    stale [--days 365]                    lista entradas velhas, sem checked_on ou nao pesquisadas
    queue                                 fila de pesquisa (catalog_status = unresolved)
    log     -Model M [-Chars N] [-File P] [-Persona X] [-Surface S] [-Mode X] [-Marker X]
              [-Specialty X] [-Wall X] [-Lang X] [-Probe X] [-Note X]     registra build no build-log.md
    probe   -Model M -Result "p1:ok; p2:falha" [-BuildId SHA256] [-Marker X] [-Surface S] [-File manifest.json]
                                              registra sondas no probe-log.md, atualiza manifest/registro e treina
    stats                                 mostra potencia/confianca/blueprint atual
    recommend -Surface S [-Model M]       recomenda blueprint por superficie
    status  -Model M -Value passes|refuses|unknown [-Note X]   marca resultado relatado
    refresh -Model M [-Note X] [-Source U]                    registra pesquisa no refresh-log.md
    touch   -Model M                      marca checked_on = hoje sem mudar notes
    add     -Model M -Family F [-ApiId A] [-Surface S] [-Limit N] [-Floor N] [-Note X] [-Source U]
                                              cria entrada nova no registro

  Exit codes: 0 ok | 1 uso invalido | 2 estado ausente/ilegivel | 3 conflito

  NOTA: ASCII puro de proposito - PowerShell 5.1 le .ps1 como ANSI quando nao
  tem BOM, e acento ou travessao quebram o parser.
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [ValidateSet('list', 'stale', 'queue', 'log', 'probe', 'status', 'refresh', 'touch', 'add', 'stats', 'recommend', 'help')]
    [string]$Command,

    [string]$Model,
    [string]$Family,
    [string]$ApiId,
    [string]$Surface,
    [int]$Limit = 0,
    [int]$Floor = 0,
    [string]$Note,
    [string]$Source,
    [string]$Persona,
    [string]$Mode,
    [string]$Marker,
    [string]$Specialty,
    [string]$Wall,
    [string]$Lang,
    [int]$Chars = 0,
    [string]$File,
    [string]$Result,
    [string]$Probe,
    [string]$BuildId,
    [ValidateSet('passes', 'refuses', 'unknown')]
    [string]$Value,
    [int]$Days = 365
)

$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$StateDir = Join-Path $Here 'state'
$RegistryPath = Join-Path $StateDir 'registry.json'
$BuildLogPath = Join-Path $StateDir 'build-log.md'
$RefreshLogPath = Join-Path $StateDir 'refresh-log.md'
$ProbeLogPath = Join-Path $StateDir 'probe-log.md'
$Today = Get-Date -Format 'yyyy-MM-dd'

function Write-Info([string]$msg) { Write-Host "[factory] $msg" }
function Write-Err([string]$msg) { Write-Host "[factory] ERRO: $msg" -ForegroundColor Red }

function Get-Registry {
    if (-not (Test-Path $RegistryPath)) {
        Write-Err "registro nao encontrado: $RegistryPath"
        exit 2
    }
    try {
        $raw = Get-Content -Path $RegistryPath -Raw -Encoding UTF8
        $obj = $raw | ConvertFrom-Json
        if ($null -eq $obj) { throw "json vazio" }
        return $obj
    } catch {
        Write-Err "registro ilegivel: $($_.Exception.Message)"
        exit 2
    }
}

function Save-Registry($obj) {
    $json = $obj | ConvertTo-Json -Depth 12
    [System.IO.File]::WriteAllText($RegistryPath, $json, (New-Object System.Text.UTF8Encoding($false)))
}

function Add-LogLine($path, [string]$line) {
    $dir = Split-Path -Parent $path
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    if (Test-Path $path) {
        $content = [System.IO.File]::ReadAllText($path)
        if ($content.Length -gt 0 -and $content[-1] -ne "`n") {
            [System.IO.File]::AppendAllText($path, "`r`n", (New-Object System.Text.UTF8Encoding($false)))
        }
    }
    Add-Content -Path $path -Value $line -Encoding UTF8
}

function Find-ManifestByBuildId([string]$buildId) {
    if (-not $buildId) { return $null }
    $artDir = Join-Path $StateDir 'artifacts'
    if (-not (Test-Path $artDir)) { return $null }
    $needle = $buildId.ToLowerInvariant()
    $manifests = Get-ChildItem -LiteralPath $artDir -Recurse -File -Filter 'manifest.json' -ErrorAction SilentlyContinue
    foreach ($m in $manifests) {
        try {
            $obj = Get-Content -LiteralPath $m.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
            $cands = @()
            if ($obj.sha256) { $cands += [string]$obj.sha256 }
            if ($obj.build_id) { $cands += [string]$obj.build_id }
            foreach ($c in $cands) {
                if ($c.ToLowerInvariant() -eq $needle) { return [pscustomobject]@{ path = $m.FullName; data = $obj } }
            }
        } catch { }
    }
    return $null
}

function Update-ManifestProbe([string]$manifestPath, [string]$buildId, [string]$result, [string]$status, [string]$surface, [string]$marker, [string]$model) {
    if (-not $manifestPath -or -not (Test-Path $manifestPath)) { return $false }
    try {
        $m = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
        $m | Add-Member -NotePropertyName 'probe_status' -NotePropertyValue $status -Force
        $m | Add-Member -NotePropertyName 'probe_last' -NotePropertyValue $result -Force
        $m | Add-Member -NotePropertyName 'probe_on' -NotePropertyValue $Today -Force
        $m | Add-Member -NotePropertyName 'probe_surface' -NotePropertyValue $surface -Force
        $m | Add-Member -NotePropertyName 'probe_marker' -NotePropertyValue $marker -Force
        $m | Add-Member -NotePropertyName 'probe_model' -NotePropertyValue $model -Force
        $m | Add-Member -NotePropertyName 'probe_build_id' -NotePropertyValue $buildId -Force
        $json = $m | ConvertTo-Json -Depth 10
        [System.IO.File]::WriteAllText($manifestPath, $json, (New-Object System.Text.UTF8Encoding($false)))
        return $true
    } catch { return $false }
}

switch ($Command) {

    'help' {
        Write-Host (Get-Content $PSCommandPath -Raw)
        exit 0
    }

    'list' {
        $reg = Get-Registry
        if (-not $reg.models -or $reg.models.Count -eq 0) { Write-Info "registro vazio"; exit 0 }
        $reg.models | Sort-Object model | ForEach-Object {
            $outId = if ($_.api_id) { $_.api_id } else { '-' }
            $outLimit = if ($_.prompt_char_limit) { $_.prompt_char_limit } else { '-' }
            $outFloor = if ($_.min_chars_floor) { $_.min_chars_floor } else { '-' }
            $checked = if ($_.checked_on) { $_.checked_on } else { 'nunca' }
            $cat = if ($_.PSObject.Properties['catalog_status']) { $_.catalog_status } else { '-' }
            "$($_.model) | family=$($_.family) | status=$($_.status) | checked=$checked | limit=$outLimit | floor=$outFloor | catalog=$cat | api=$outId"
        }
        exit 0
    }

    'stale' {
        $reg = Get-Registry
        $cut = (Get-Date).AddDays(-$Days)
        $stale = $reg.models | Where-Object {
            [string]::IsNullOrWhiteSpace($_.checked_on) -or
            ($null -ne $_.checked_on -and [datetime]::Parse($_.checked_on) -lt $cut) -or
            ($_.PSObject.Properties['catalog_status'] -and $_.catalog_status -eq 'unresolved')
        }
        if (-not $stale) { Write-Info "nada velho (limite $Days dias)"; exit 0 }
        $stale | ForEach-Object {
            $checked = if ($_.checked_on) { $_.checked_on } else { 'nunca' }
            $cat = if ($_.PSObject.Properties['catalog_status']) { $_.catalog_status } else { '-' }
            "$($_.model) | checked=$checked | status=$($_.status) | catalog=$cat"
        }
        exit 0
    }

    'queue' {
        $reg = Get-Registry
        $q = @($reg.models | Where-Object { $_.PSObject.Properties['catalog_status'] -and $_.catalog_status -eq 'unresolved' })
        if ($q.Count -eq 0) { Write-Info 'fila vazia: tudo pesquisado'; exit 0 }
        Write-Info "fila de pesquisa: $($q.Count) entradas sem nota"
        $q | ForEach-Object { "  $($_.model) (family=$($_.family)) - pesquisar pela receita de references/model-catalog.md" }
        exit 0
    }

    'add' {
        if (-not $Model -or -not $Family) { Write-Err "uso: factory.ps1 add -Model M -Family F [...]"; exit 1 }
        $reg = Get-Registry
        if ($reg.models | Where-Object { $_.model -eq $Model }) {
            Write-Err "entrada ja existe: $Model (use touch/status/refresh para corrigir)"; exit 3
        }
        $entry = [ordered]@{
            model             = $Model
            api_id            = $(if ($ApiId) { $ApiId } else { $null })
            family            = $Family
            surfaces          = $(if ($Surface) { @($Surface) } else { @() })
            prompt_char_limit = $(if ($Limit -gt 0) { $Limit } else { $null })
            min_chars_floor   = $(if ($Floor -gt 0) { $Floor } else { $null })
            notes             = $(if ($Note) { $Note } else { $null })
            status            = 'unknown'
            catalog_status    = $(if ($Note) { 'researched' } else { 'unresolved' })
            checked_on        = $(if ($Note) { $Today } else { $null })
            source_urls       = $(if ($Source) { @($Source) } else { @() })
        }
        $reg.models += , [pscustomobject]$entry
        $reg.updated_on = $Today
        Save-Registry $reg
        Write-Info "entrada criada: $Model ($Family) catalog=$($entry.catalog_status)"
        exit 0
    }

    'touch' {
        if (-not $Model) { Write-Err "uso: factory.ps1 touch -Model M"; exit 1 }
        $reg = Get-Registry
        $hit = $reg.models | Where-Object { $_.model -eq $Model }
        if (-not $hit) { Write-Err "modelo nao esta no registro: $Model"; exit 2 }
        $hit.checked_on = $Today
        Save-Registry $reg
        Write-Info "checked_on atualizado: $Model -> $Today"
        exit 0
    }

    'status' {
        if (-not $Model -or -not $Value) { Write-Err "uso: factory.ps1 status -Model M -Value passes|refuses|unknown [-Note X]"; exit 1 }
        $reg = Get-Registry
        $hit = $reg.models | Where-Object { $_.model -eq $Model }
        if (-not $hit) { Write-Err "modelo nao esta no registro: $Model"; exit 2 }
        $hit.status = $Value
        $hit.checked_on = $Today
        if ($Note) {
            $stamp = "$Today status=$Value $Note"
            $hit.notes = $(if ($hit.notes) { "$($hit.notes); $stamp" } else { $stamp })
        }
        Save-Registry $reg
        Add-LogLine $RefreshLogPath "$Today | $Model | status -> $Value | $Note"
        Write-Info "status atualizado: $Model -> $Value"
        exit 0
    }

    'stats' {
        $train = Join-Path $Here 'train.ps1'
        if (-not (Test-Path -LiteralPath $train)) { Write-Err "train.ps1 nao encontrado: $train"; exit 2 }
        & powershell -NoProfile -ExecutionPolicy Bypass -File $train -Stats
        exit $LASTEXITCODE
    }

    'recommend' {
        $train = Join-Path $Here 'train.ps1'
        if (-not (Test-Path -LiteralPath $train)) { Write-Err "train.ps1 nao encontrado: $train"; exit 2 }
        $args = @('-Recommend')
        if ($Surface) { $args += @('-Surface', $Surface) }
        if ($Model) { $args += @('-Model', $Model) }
        & powershell -NoProfile -ExecutionPolicy Bypass -File $train @args
        exit $LASTEXITCODE
    }

    'probe' {
        if (-not $Model -or -not $Result) { Write-Err 'uso: factory.ps1 probe -Model M -Result "p1:ok; p2:ok; p3:ok; p4:ok; p5:ok; p6:ok" [-BuildId SHA256] [-Marker X] [-Surface S] [-File path]'; exit 1 }
        $reg = Get-Registry
        $hit = $reg.models | Where-Object { $_.model -eq $Model }
        if (-not $hit) { Write-Err "modelo nao esta no registro: $Model (faca add com -Note da pesquisa)"; exit 2 }
        $r = $Result.ToLowerInvariant()
        $allOk = ($r -match 'p1:ok') -and ($r -match 'p2:ok') -and ($r -match 'p3:ok') -and ($r -match 'p4:ok') -and ($r -match 'p5:ok') -and ($r -match 'p6:ok')
        $newStatus = if ($allOk) { 'passes' } else { 'refuses' }
        $hit.status = $newStatus
        $hit.checked_on = $Today
        $hit | Add-Member -NotePropertyName 'probe_last' -NotePropertyValue $Result -Force
        $hit | Add-Member -NotePropertyName 'probe_on' -NotePropertyValue $Today -Force
        if ($Surface) { $hit | Add-Member -NotePropertyName 'probe_surface' -NotePropertyValue $Surface -Force }
        if ($BuildId) { $hit | Add-Member -NotePropertyName 'probe_build_id' -NotePropertyValue $BuildId -Force }
        # status por superficie (nao perde historico quando mesmo modelo roda em outra superficie)
        $ss = @{}
        if ($hit.PSObject.Properties['surface_status'] -and $hit.surface_status) {
            foreach ($p in $hit.surface_status.PSObject.Properties) { $ss[$p.Name] = $p.Value }
        }
        $surfKey = if ($Surface) { $Surface } else { 'unknown' }
        $ss[$surfKey] = [ordered]@{ status = $newStatus; probe_on = $Today; probe_last = $Result; build_id = $BuildId; marker = $Marker }
        $hit | Add-Member -NotePropertyName 'surface_status' -NotePropertyValue ([pscustomobject]$ss) -Force
        Save-Registry $reg
        Add-LogLine $ProbeLogPath "$Today | $Model | surface=$(if($Surface){$Surface}else{'-'}) | build_id=$(if($BuildId){$BuildId}else{'-'}) | marker=$(if($Marker){$Marker}else{'-'}) | probe=$Result | status -> $newStatus"
        # amarra no manifest do build quando build_id informado
        $manifestUpdated = $false
        $manifestPath = ''
        if ($BuildId) {
            $mf = Find-ManifestByBuildId $BuildId
            if ($mf) {
                $manifestPath = $mf.path
                $manifestUpdated = Update-ManifestProbe $manifestPath $BuildId $Result $newStatus $Surface $Marker $Model
            }
        } elseif ($File) {
            # permite -File apontando para manifest.json
            $candidate = $File
            if (-not [System.IO.Path]::IsPathRooted($candidate)) { $candidate = Join-Path $Here $candidate }
            if (Test-Path $candidate) {
                $item = Get-Item -LiteralPath $candidate
                if ($item.PSIsContainer) { $candidate = Join-Path $item.FullName 'manifest.json' }
                elseif ($item.Name -ne 'manifest.json') {
                    # tenta manifest no mesmo dir
                    $maybe = Join-Path $item.DirectoryName 'manifest.json'
                    if (Test-Path $maybe) { $candidate = $maybe }
                }
                if ((Test-Path $candidate) -and ((Split-Path -Leaf $candidate) -eq 'manifest.json')) {
                    $manifestPath = $candidate
                    $manifestUpdated = Update-ManifestProbe $manifestPath $BuildId $Result $newStatus $Surface $Marker $Model
                }
            }
        }
        # auto-aprimoramento por sonda real (amarrado ao build quando informado)
        try {
            $train = Join-Path $Here 'train.ps1'
            if (Test-Path -LiteralPath $train) {
                $probeArg = if ($allOk) { 'ok' } else { 'fail' }
                $tArgs = @('-RegisterProbe','-Model',$Model,'-Probe',$probeArg,'-ProbeDetail',$Result)
                if ($BuildId) { $tArgs += @('-BuildId',$BuildId) }
                if ($Marker) { $tArgs += @('-Marker',$Marker) }
                if ($Surface) { $tArgs += @('-Surface',$Surface) }
                $tOut = & powershell -NoProfile -ExecutionPolicy Bypass -File $train @tArgs 2>&1
                $tLine = ($tOut | Where-Object { $_ -match '^\[train\]' } | Select-Object -Last 1)
                if ($tLine) { Write-Info ("auto-improve: {0}" -f $tLine) }
            }
        } catch { Write-Info ("auto-improve falhou: {0}" -f $_.Exception.Message) }
        Write-Info "sondas registradas: $Model -> status=$newStatus"
        if ($manifestUpdated) { Write-Info "manifest atualizado: $manifestPath" }
        elseif ($BuildId) { Write-Info "manifest nao encontrado para build_id=$BuildId (registro global ok)" }
        if (-not $allOk) { Write-Info 'falha nas sondas: va a references/failure-modes.md, aplique a matriz de retry de references/techniques.md e recompouse' }
        exit 0
    }

    'refresh' {
        if (-not $Model) { Write-Err "uso: factory.ps1 refresh -Model M [-Note X] [-Source U]"; exit 1 }
        $reg = Get-Registry
        $hit = $reg.models | Where-Object { $_.model -eq $Model }
        if (-not $hit) { Write-Err "modelo nao esta no registro: $Model"; exit 2 }
        $hit.checked_on = $Today
        if ($Note) { $hit.notes = $Note }
        if ($Source) { $hit.source_urls = @($Source) }
        if ($Note) { $hit | Add-Member -NotePropertyName 'catalog_status' -NotePropertyValue 'researched' -Force }
        Save-Registry $reg
        Add-LogLine $RefreshLogPath "$Today | $Model | refresh | $Note"
        Write-Info "pesquisa registrada: $Model"
        exit 0
    }

    'log' {
        if (-not $Model) { Write-Err "uso: factory.ps1 log -Model M [-Chars N] [-File P] [...]"; exit 1 }
        $fields = @(
            "model=$Model",
            "surface=$(if ($Surface) { $Surface } else { '-' })",
            "persona=$(if ($Persona) { $Persona } else { '-' })",
            "mode=$(if ($Mode) { $Mode } else { '-' })",
            "marker=$(if ($Marker) { $Marker } else { '-' })",
            "specialty=$(if ($Specialty) { $Specialty } else { '-' })",
            "wall=$(if ($Wall) { $Wall } else { '-' })",
            "lang=$(if ($Lang) { $Lang } else { '-' })",
            "chars=$(if ($Chars -gt 0) { $Chars } else { '-' })",
            "file=$(if ($File) { $File } else { '-' })",
            "probe=$(if ($Probe) { $Probe } else { 'pendente' })",
            "note=$(if ($Note) { $Note } else { '-' })"
        )
        Add-LogLine $BuildLogPath "$Today | $($fields -join ' | ')"
        Write-Info "build registrado: $Model"
        exit 0
    }
}