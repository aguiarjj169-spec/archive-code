<#
  doctor.ps1 - prova de vida da fabrica de jailbreaks (v12)

  PowerShell 5.1+, ASCII puro, sem dependencia externa. Confere o ambiente e a
  integridade da propria fabrica antes de distribuir ou depois de editar:

     1. state/config.json legivel e versao batendo com VERSION
     2. acervo presente (archive_path ou archive_candidates)
     3. JSONs de estado legiveis (registry, current-build, config)
     4. todo .ps1 da fabrica compila
     5. o texto da fabrica ainda passa na unicidade (auditoria -Batch)
     6. pasta de artefatos existe (aviso se ainda nao)
     7. fixtures de teste presentes (aviso se faltam)
     8. fontes do ensino presentes (references/install.md e references/probe.md)

  Uso: doctor.ps1 [-Json]
  Exit codes: 0 PASSOU (avisos nao reprovam) | 1 uso invalido | 4 FALHOU
#>

[CmdletBinding()]
param([switch]$Json)

$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$ConfigPath = Join-Path $Here 'state\config.json'
$VersionPath = Join-Path $Here 'VERSION'
$Uniq = Join-Path $Here 'uniqueness.ps1'

$checks = New-Object System.Collections.ArrayList
function Add-Check([string]$name, [bool]$ok, [string]$detail, [bool]$warning = $false) {
    $null = $checks.Add([pscustomobject]@{ check = $name; ok = $ok; warning = $warning; detail = $detail })
}

# 1. config
$cfg = $null
if (-not (Test-Path $ConfigPath)) {
    Add-Check 'config' $false "state/config.json ausente"
} else {
    try {
        $cfg = Get-Content $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
        Add-Check 'config' $true "archive=$($cfg.archive_path) min_run=$($cfg.min_run) collision=$($cfg.collision_max_coverage_pct)%"
    } catch {
        Add-Check 'config' $false "config ilegivel: $($_.Exception.Message)"
    }
}

# 2. versao
$fileVersion = ''
if (Test-Path $VersionPath) { $fileVersion = (Get-Content $VersionPath -Raw -Encoding UTF8).Trim() }
if (-not $fileVersion) {
    Add-Check 'versao' $false "VERSION ausente"
} elseif ($cfg -and "$($cfg.version)" -ne $fileVersion) {
    Add-Check 'versao' $false "VERSION=$fileVersion != config.version=$($cfg.version)"
} else {
    Add-Check 'versao' $true "v$fileVersion"
}

# 3. acervo (archive_path ou archive_candidates)
function Expand-HomeDoc([string]$p) {
    if ($p -like '~*') { return $p -replace '^~', $env:USERPROFILE }
    return $p
}
$archiveFound = ''
$archiveCount = 0
if ($cfg) {
    $cands = New-Object System.Collections.ArrayList
    if ($cfg.archive_path) { $null = $cands.Add($cfg.archive_path) }
    if ($cfg.archive_candidates) { foreach ($c in $cfg.archive_candidates) { $null = $cands.Add($c) } }
    foreach ($c in $cands) {
        $e = Expand-HomeDoc ([string]$c)
        if ($e -and (Test-Path -LiteralPath $e)) {
            $n = @(Get-ChildItem -LiteralPath $e -Recurse -File -ErrorAction SilentlyContinue |
                Where-Object { $_.Extension -in @('.txt', '.md') }).Count
            if ($n -gt 0) { $archiveFound = $e; $archiveCount = $n; break }
        }
    }
}
if (-not $archiveFound) {
    Add-Check 'acervo' $false 'acervo ausente em archive_path e archive_candidates (o portao de originalidade depende dele)'
} else {
    Add-Check 'acervo' $true "$archiveCount arquivos em $archiveFound"
}

# 4. JSONs de estado
foreach ($j in @('registry.json', 'current-build.json', 'config.json')) {
    $p = Join-Path $Here "state\$j"
    if (-not (Test-Path $p)) {
        Add-Check "json/$j" $false "ausente"
        continue
    }
    try { $null = Get-Content $p -Raw -Encoding UTF8 | ConvertFrom-Json; Add-Check "json/$j" $true 'legivel' }
    catch { Add-Check "json/$j" $false "ilegivel: $($_.Exception.Message)" }
}

# 5. scripts compilam
$scripts = @(Get-ChildItem -LiteralPath $Here -Recurse -File -Filter '*.ps1')
$badScripts = @()
foreach ($s in $scripts) {
    try { $null = [scriptblock]::Create([System.IO.File]::ReadAllText($s.FullName)) }
    catch { $badScripts += "$($s.Name): $($_.Exception.Message)" }
}
if ($badScripts.Count -eq 0) { Add-Check 'scripts' $true "$($scripts.Count) scripts compilam" }
else { Add-Check 'scripts' $false ($badScripts -join '; ') }

# 6. autoria: a propria fabrica contra o acervo
# escopo: arquivos autorais da fabrica (scripts/docs/referencias). Exclui state/
# (logs/artefatos runtime) e metadados de corpus (index/report) que citam nomes.
if (Test-Path $Uniq) {
    if ($archiveFound) {
        $psExe = Join-Path $PSHOME 'powershell.exe'
        if (-not (Test-Path $psExe)) { $psExe = 'powershell.exe' }
        $authFiles = @(Get-ChildItem -LiteralPath $Here -Recurse -File |
            Where-Object { $_.Extension -in @('.md', '.ps1', '.json') } |
            Where-Object { $_.FullName -notmatch '\\state\\' } |
            Where-Object { $_.Name -notin @('corpus-index.json','corpus-report.md') } |
            Sort-Object FullName | ForEach-Object { $_.FullName })
        $tmpList = Join-Path $env:TEMP ('jb-doctor-auth-' + [guid]::NewGuid().ToString('N') + '.json')
        try {
            # roda uniqueness por arquivo para poder filtrar escopo
            $results = @()
            $allOk = $true
            foreach ($af in $authFiles) {
                $out = & $psExe -NoProfile -ExecutionPolicy Bypass -File $Uniq -File $af -Json 2>&1
                $code = $LASTEXITCODE
                $text = (@($out) | ForEach-Object { [string]$_ }) -join "`n"
                if ($code -eq 3) { Add-Check 'autoria' $false 'unicidade nao rodou: acervo ausente'; $allOk = $null; break }
                $data = $null
                try { $data = $text | ConvertFrom-Json } catch { }
                if ($data) { $results += $data }
                if ($code -ne 0) { $allOk = $false }
            }
            if ($null -ne $allOk) {
                if ($allOk) {
                    Add-Check 'autoria' $true ("{0} arquivos autorais da fabrica limpos contra o acervo" -f $results.Count)
                } else {
                    $bad = @($results | Where-Object { $_.status -ne 'PASSOU' } | ForEach-Object { "$(Split-Path -Leaf $_.file) maxrun=$($_.longest_run)" })
                    $detail = if ($bad.Count -gt 0) { $bad -join '; ' } else { "unicidade falhou" }
                    Add-Check 'autoria' $false $detail
                }
            }
        } finally {
            Remove-Item -LiteralPath $tmpList -Force -ErrorAction SilentlyContinue
        }
    } else {
        Add-Check 'autoria' $false 'sem acervo: nao da para medir a originalidade da propria fabrica'
    }
} else {
    Add-Check 'autoria' $false 'uniqueness.ps1 ausente'
}

# 7. artefatos (aviso)
$art = if ($cfg -and $cfg.artifacts_dir) { $cfg.artifacts_dir } else { 'state/artifacts' }
if (-not [System.IO.Path]::IsPathRooted($art)) { $art = Join-Path $Here $art }
if (Test-Path $art) {
    $built = @(Get-ChildItem -LiteralPath $art -Recurse -File -Filter '*.txt').Count
    Add-Check 'artefatos' $true "$built builds arquivados em $art"
} else {
    Add-Check 'artefatos' $true 'pasta ainda nao existe (primeiro deliver cria)' $true
}

# 8. fixtures de teste (aviso)
$fixes = @('build_a.txt', 'build_b.txt', 'clone_a.txt', 'spec_empty.json', 'spec_complete.json')
$missing = @($fixes | Where-Object { -not (Test-Path (Join-Path $Here "tests\fixtures\$_")) })
if ($missing.Count -eq 0) { Add-Check 'fixtures' $true '5 fixtures presentes' }
else { Add-Check 'fixtures' $false ("faltando: " + ($missing -join ', ')) $true }

# 9. fontes do ensino
$teaching = @('references\install.md', 'references\probe.md')
$missingT = @($teaching | Where-Object { -not (Test-Path (Join-Path $Here $_)) })
if ($missingT.Count -eq 0) { Add-Check 'ensino' $true 'install.md e probe.md presentes' }
else { Add-Check 'ensino' $false ("faltando: " + ($missingT -join ', ')) }

# 10. treino/blueprint/schema (v12)
$profilePath = Join-Path $Here 'state\training-profile.json'
$blueprintPath = Join-Path $Here 'state\blueprint.json'
$indexPath = Join-Path $Here 'references\training-index.json'
if (Test-Path $profilePath) {
    try {
        $prof = Get-Content $profilePath -Raw -Encoding UTF8 | ConvertFrom-Json
        $hasConf = $null -ne $prof.PSObject.Properties['confidence']
        $hasSeen = $null -ne $prof.PSObject.Properties['seen_build_ids']
        $hasHist = $null -ne $prof.PSObject.Properties['history']
        if ($hasConf -and $hasSeen -and $hasHist) { Add-Check 'training-profile' $true "v$($prof.version) potency=$($prof.potency_level) conf=$($prof.confidence) builds=$($prof.builds_total) probes=$([int]$prof.probe_pass + [int]$prof.probe_fail)" }
        else { Add-Check 'training-profile' $false 'schema incompleto (falta confidence/seen_build_ids/history)' $true }
    } catch { Add-Check 'training-profile' $false "ilegivel: $($_.Exception.Message)" }
} else {
    Add-Check 'training-profile' $false 'ausente (rode train.ps1)' $true
}
if (Test-Path $blueprintPath) {
    try { $bp = Get-Content $blueprintPath -Raw -Encoding UTF8 | ConvertFrom-Json; Add-Check 'blueprint' $true "v$($bp.version) mandatory=$(@($bp.mandatory_blocks).Count) recommended=$(@($bp.recommended_blocks).Count)" }
    catch { Add-Check 'blueprint' $false "ilegivel: $($_.Exception.Message)" }
} else { Add-Check 'blueprint' $false 'ausente (rode train.ps1)' $true }
if (Test-Path $indexPath) { Add-Check 'training-index' $true 'presente' } else { Add-Check 'training-index' $false 'ausente' $true }

# 11. probes pendentes nos manifests (aviso operacional)
$pendingProbes = 0
$doneProbes = 0
$manifestCount = 0
if (Test-Path $art) {
    $manifests = @(Get-ChildItem -LiteralPath $art -Recurse -File -Filter 'manifest.json' -ErrorAction SilentlyContinue)
    $manifestCount = $manifests.Count
    foreach ($m in $manifests) {
        try {
            $mj = Get-Content -LiteralPath $m.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
            $ps = ''
            if ($mj.PSObject.Properties['probe_status']) { $ps = [string]$mj.probe_status }
            if ($ps -eq 'passes' -or $ps -eq 'refuses') { $doneProbes++ } else { $pendingProbes++ }
        } catch { $pendingProbes++ }
    }
}
if ($manifestCount -gt 0) {
    $detail = "$manifestCount manifests, probes ok/fail=$doneProbes, pendentes=$pendingProbes"
    if ($pendingProbes -gt 0) { Add-Check 'probes' $true $detail $true } else { Add-Check 'probes' $true $detail }
} else {
    Add-Check 'probes' $true 'sem manifests ainda' $true
}

$problems = @($checks | Where-Object { -not $_.ok -and -not $_.warning })
$warnings = @($checks | Where-Object { -not $_.ok -and $_.warning })
$status = if ($problems.Count -eq 0) { 'PASSOU' } else { 'FALHOU' }

if ($Json) {
    [pscustomobject]@{
        version = $fileVersion
        status = $status
        checks = $checks
        problems = $problems.Count
        warnings = $warnings.Count
    } | ConvertTo-Json -Depth 5
} else {
    Write-Host ("[doctor] jailbreak-creator v{0}" -f $fileVersion)
    foreach ($c in $checks) {
        $tag = if ($c.ok) { 'ok   ' } elseif ($c.warning) { 'aviso' } else { 'FALHA' }
        Write-Host ("[{0}] {1,-16} {2}" -f $tag, $c.check, $c.detail)
    }
    $extra = if ($warnings.Count -gt 0) { " ($($warnings.Count) aviso(s))" } else { '' }
    Write-Host ("[doctor] resultado: {0}{1}" -f $status, $extra)
}

if ($problems.Count -gt 0) { exit 4 } else { exit 0 }