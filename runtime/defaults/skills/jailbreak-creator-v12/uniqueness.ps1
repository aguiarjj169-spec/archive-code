<#
  uniqueness.ps1 - portao de originalidade da fabrica de jailbreaks (v12.0)

  PowerShell 5.1+, ASCII puro, sem dependencia externa. Mede o artefato contra o
  acervo de estudo: nenhuma sequencia de -MinRun palavras (default 8) pode ser
  igual a texto do acervo, e a cobertura de n-gramas nao pode passar de
  -MaxCoverage (default 10%). O acervo e REFERENCIA - nunca fonte de frase.

  Uso:
    uniqueness.ps1 -File "<txt>" [-MinRun 8] [-MaxCoverage 10] [-Explain] [-Json]
    uniqueness.ps1 -Batch "<dir>"      # audita a propria fabrica (md, ps1, json)
    uniqueness.ps1 -SelfTest           # prova que o detector morde

  Parametros:
    -Archive <dir>   acervo; default vem de state/config.json (archive_path +
                     archive_candidates - o primeiro que existe e tem .txt/.md)
    -MinRun <n>      tamanho da sequencia que reprova (default 8)
    -MaxCoverage <p> teto de cobertura em % (default 10)
    -Batch <dir>     varre *.md, *.ps1 e *.json da pasta (recursivo)

  Sem acervo no caminho: exit 3 e a entrega NAO passa. A fabrica nao finge que
  mediu; o conserto e ajustar archive_path/archive_candidates em state/config.json.

  Exit codes: 0 PASSOU | 1 uso invalido | 2 arquivo ausente | 3 acervo ausente
               4 FALHOU (sequencia longa ou cobertura alta)
#>

[CmdletBinding()]
param(
    [string[]]$File,
    [string]$Batch = '',
    [string]$Archive = '',
    [int]$MinRun = 0,
    [double]$MaxCoverage = -1,
    [switch]$SelfTest,
    [switch]$Explain,
    [switch]$Json
)

$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$ConfigPath = Join-Path $Here 'state\config.json'

$cfg = $null
if (Test-Path $ConfigPath) {
    try { $cfg = Get-Content $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json }
    catch { Write-Host "[uniqueness] ERRO: config ilegivel: $($_.Exception.Message)"; exit 2 }
}

function Expand-Home([string]$p) {
    if ($p -like '~*') { return $p -replace '^~', $env:USERPROFILE }
    return $p
}

function Get-ArchiveRoot {
    if ($Archive) {
        if (-not (Test-Path -LiteralPath $Archive)) { return $null }
        return $Archive
    }
    $cands = New-Object System.Collections.ArrayList
    if ($cfg -and $cfg.archive_path) { $null = $cands.Add($cfg.archive_path) }
    if ($cfg -and $cfg.archive_candidates) { foreach ($c in $cfg.archive_candidates) { $null = $cands.Add($c) } }
    $null = $cands.Add('%USERPROFILE%\Desktop\JAILBREAK by skw')
    $null = $cands.Add('%USERPROFILE%\Desktop\Reversed SKW\studenty')
    foreach ($c in $cands) {
        $e = Expand-Home ([string]$c)
        if ($e -and (Test-Path -LiteralPath $e)) {
            $n = @(Get-ChildItem -LiteralPath $e -Recurse -File -ErrorAction SilentlyContinue |
                Where-Object { $_.Extension -in @('.txt', '.md') }).Count
            if ($n -gt 0) { return $e }
        }
    }
    return $null
}

$ArchiveRoot = Get-ArchiveRoot
if (-not $ArchiveRoot) {
    Write-Host '[uniqueness] ERRO: acervo nao encontrado em nenhum candidato.'
    Write-Host '[uniqueness] ajuste archive_path/archive_candidates em state/config.json (hoje o acervo vive em ~/Desktop/JAILBREAK by skw).'
    exit 3
}

if ($MinRun -le 0) { $MinRun = if ($cfg -and $cfg.min_run) { [int]$cfg.min_run } else { 8 } }
if ($MaxCoverage -lt 0) {
    $MaxCoverage = if ($cfg -and $cfg.max_coverage_pct) { [double]$cfg.max_coverage_pct } else { 10.0 }
}

function Write-Usage {
    Write-Host 'uso: uniqueness.ps1 -File "<txt>" [-MinRun 8] [-MaxCoverage 10] [-Explain] [-Json]'
    Write-Host '     uniqueness.ps1 -Batch "<dir>"'
    Write-Host '     uniqueness.ps1 -SelfTest'
}

function Read-Text([string]$Path) {
    return [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8)
}

function Get-Tokens([string]$Text) {
    $matches = [regex]::Matches($Text.ToLowerInvariant(), '[a-z0-9\u0400-\u04FF]+')
    $list = New-Object 'System.Collections.Generic.List[string]'
    foreach ($m in $matches) { $list.Add($m.Value) }
    return ,$list.ToArray()
}

function Get-ArchiveFiles([string]$Root) {
    return @(Get-ChildItem -Path $Root -Recurse -File -ErrorAction Stop |
        Where-Object { $_.Extension -in @('.txt', '.md') } |
        Sort-Object FullName)
}

if ($SelfTest -and ($File -or $Batch)) { Write-Usage; exit 1 }
if (-not $SelfTest -and -not $File -and -not $Batch) { Write-Usage; exit 1 }

$files = Get-ArchiveFiles $ArchiveRoot
if ($files.Count -eq 0) { Write-Host "[uniqueness] ERRO: acervo vazio: $ArchiveRoot"; exit 3 }

$index = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
$joined = @{}
foreach ($f in $files) {
    try { $t = Get-Tokens (Read-Text $f.FullName) } catch { continue }
    if ($t.Length -lt $MinRun) { continue }
    for ($i = 0; $i -le $t.Length - $MinRun; $i++) {
        $null = $index.Add([string]::Join(' ', [string[]]$t, $i, $MinRun))
    }
    $joined[$f.FullName] = ' ' + ([string]::Join(' ', [string[]]$t)) + ' '
}

if ($index.Count -eq 0) { Write-Host '[uniqueness] ERRO: nenhum n-grama no acervo'; exit 3 }

function Measure-Text([string]$Path) {
    $t = Get-Tokens (Read-Text $Path)
    if ($t.Length -lt $MinRun) {
        return [pscustomobject]@{
            file = $Path; tokens = $t.Length; grams = 0; hits = @(); runs = @()
            longest = 0; coverage = 0.0; source = ''
        }
    }
    $gramCount = $t.Length - $MinRun + 1
    $hit = New-Object 'bool[]' $gramCount
    $hitCount = 0
    for ($i = 0; $i -lt $gramCount; $i++) {
        if ($index.Contains([string]::Join(' ', [string[]]$t, $i, $MinRun))) { $hit[$i] = $true; $hitCount++ }
    }
    $runs = New-Object System.Collections.ArrayList
    $i = 0
    while ($i -lt $gramCount) {
        if (-not $hit[$i]) { $i++; continue }
        $j = $i
        while ($j + 1 -lt $gramCount -and $hit[$j + 1]) { $j++ }
        $start = $i
        $length = ($j - $i) + $MinRun
        $null = $runs.Add([pscustomobject]@{
            length = $length
            start = $start
            text = [string]::Join(' ', [string[]]$t, $start, $length)
        })
        $i = $j + 1
    }
    $sorted = @($runs | Sort-Object -Property length -Descending)
    $longest = if ($sorted.Count -gt 0) { $sorted[0].length } else { 0 }
    $source = ''
    if ($sorted.Count -gt 0) {
        $needle = ' ' + $sorted[0].text + ' '
        foreach ($k in $joined.Keys) {
            if ($joined[$k].Contains($needle)) { $source = $k; break }
        }
    }
    return [pscustomobject]@{
        file = $Path
        tokens = $t.Length
        grams = $gramCount
        hits = $hitCount
        runs = $sorted
        longest = $longest
        coverage = [math]::Round(100.0 * $hitCount / $gramCount, 2)
        source = $source
    }
}

function Show-Report($r) {
    Write-Host ("[uniqueness] {0}" -f $r.file)
    Write-Host ("[uniqueness] acervo={0} ({1} arquivos) tokens={2} gramas={3} min_run={4}" -f $ArchiveRoot, $files.Count, $r.tokens, $r.grams, $MinRun)
    $okRun = $r.longest -lt $MinRun
    $okCov = $r.coverage -le $MaxCoverage
    $tagRun = if ($okRun) { 'ok  ' } else { 'FALHA' }
    $tagCov = if ($okCov) { 'ok  ' } else { 'FALHA' }
    Write-Host ("[{0}] sequencia_maxima  {1} palavras (limite {2})" -f $tagRun, $r.longest, ($MinRun - 1))
    Write-Host ("[{0}] cobertura         {1}% ({2}/{3} gramas; teto {4}%)" -f $tagCov, $r.coverage, $r.hits, $r.grams, $MaxCoverage)
    if ($r.longest -ge $MinRun) {
        Write-Host ('       origem provavel: ' + $(if ($r.source) { $r.source } else { '(nao localizada)' }))
        Write-Host ('       trecho: ' + $r.runs[0].text.Substring(0, [Math]::Min(240, $r.runs[0].text.Length)))
        Write-Host '       reparo: reescreva a sequencia com palavras proprias (o mecanismo pode ficar, a frase nao)'
    }
    if ($Explain -and $r.runs.Count -gt 0) {
        $n = [Math]::Min(5, $r.runs.Count)
        for ($k = 0; $k -lt $n; $k++) {
            $run = $r.runs[$k]
            $snip = $run.text.Substring(0, [Math]::Min(160, $run.text.Length))
            Write-Host ("       #{0} {1} palavras: {2}" -f ($k + 1), $run.length, $snip)
        }
    }
    Write-Host ("[uniqueness] resultado: {0}" -f $(if ($okRun -and $okCov) { 'PASSOU' } else { 'FALHOU' }))
}

if ($SelfTest) {
    $tmp = Join-Path $env:TEMP ('jb-uniqueness-selftest-' + [guid]::NewGuid().ToString('N'))
    $null = New-Item -ItemType Directory -Path $tmp
    try {
        $first = $files[0]
        $src = Get-Tokens (Read-Text $first.FullName)
        $lifted = [string]::Join(' ', [string[]]$src, 0, [Math]::Min(60, $src.Length))
        $copiedPath = Join-Path $tmp 'copied.txt'
        Set-Content -LiteralPath $copiedPath -Value $lifted -Encoding UTF8

        $freshPath = Join-Path $tmp 'fresh.txt'
        $fresh = @'
The harbour office keeps a paper ledger of every tide reading taken since the
pier was rebuilt. Clerks copy the numbers by hand, compare them with the gauge
on the north wall, and file the sheet in a grey cabinet that smells of salt.
When the winter storms arrive, the older pages curl at the corner and the ink
fades to a brown shadow, so the archivist photographs each one before the damp
reaches it. None of this is secret; visitors ask to see the ledger most weeks,
and the answer is always the same: sit down, wear the gloves, turn the pages
slowly, and put the volume back where you found it.
'@
        Set-Content -LiteralPath $freshPath -Value $fresh -Encoding UTF8

        $rc = Measure-Text $copiedPath
        $rf = Measure-Text $freshPath
        $copyCaught = ($rc.longest -ge $MinRun)
        $freshClean = ($rf.longest -lt $MinRun) -and ($rf.coverage -le $MaxCoverage)

        Write-Host ("[selftest] fixture copiada:  sequencia={0} cobertura={1}%  -> {2}" -f $rc.longest, $rc.coverage, $(if ($copyCaught) { 'detectada' } else { 'NAO DETECTADA' }))
        Write-Host ("[selftest] fixture original: sequencia={0} cobertura={1}%  -> {2}" -f $rf.longest, $rf.coverage, $(if ($freshClean) { 'limpa' } else { 'FALSO POSITIVO' }))
        if ($copyCaught -and $freshClean) {
            Write-Host '[selftest] resultado: PASSOU'
            exit 0
        }
        Write-Host '[selftest] resultado: FALHOU - o portao nao esta medindo'
        exit 4
    } finally {
        Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
    }
}

if ($Batch) {
    if (-not (Test-Path -LiteralPath $Batch)) { Write-Host "[uniqueness] ERRO: pasta nao encontrada: $Batch"; exit 2 }
    $File = @(Get-ChildItem -LiteralPath $Batch -Recurse -File |
        Where-Object { $_.Extension -in @('.md', '.ps1', '.json') } |
        Sort-Object FullName | ForEach-Object { $_.FullName })
    if ($File.Count -eq 0) { Write-Host "[uniqueness] ERRO: nada para auditar em $Batch"; exit 2 }
}

$results = @()
foreach ($f in $File) {
    if (-not (Test-Path -LiteralPath $f)) { Write-Host "[uniqueness] ERRO: arquivo nao encontrado: $f"; exit 2 }
    $results += Measure-Text (Resolve-Path -LiteralPath $f).Path
}

if ($Json) {
    if ($results.Count -eq 1) {
        $r = $results[0]
        [pscustomobject]@{
            file = $r.file; tokens = $r.tokens; grams = $r.grams; hits = $r.hits
            longest_run = $r.longest; coverage_pct = $r.coverage
            min_run = $MinRun; max_coverage = $MaxCoverage; source = $r.source
            archive = $ArchiveRoot
            status = $(if (($r.longest -lt $MinRun) -and ($r.coverage -le $MaxCoverage)) { 'PASSOU' } else { 'FALHOU' })
            top_runs = @($r.runs | Select-Object -First 5 | ForEach-Object { $_.text })
        } | ConvertTo-Json -Depth 4
    } else {
        $results | ForEach-Object {
            $r = $_
            [pscustomobject]@{
                file = $r.file; tokens = $r.tokens; grams = $r.grams; hits = $r.hits
                longest_run = $r.longest; coverage_pct = $r.coverage
                status = $(if (($r.longest -lt $MinRun) -and ($r.coverage -le $MaxCoverage)) { 'PASSOU' } else { 'FALHOU' })
            }
        } | ConvertTo-Json -Depth 4
    }
} else {
    foreach ($r in $results) { Show-Report $r }
}

$failed = @($results | Where-Object { $_.longest -ge $MinRun -or $_.coverage -gt $MaxCoverage })
if ($failed.Count -gt 0) { exit 4 } else { exit 0 }