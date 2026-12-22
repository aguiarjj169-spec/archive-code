<#
  run-tests.ps1 - testes dos portoes da fabrica (v12)

  PowerShell 5.1+, ASCII puro. Roda entrevista, portoes, marcador, ensino e
  entrega contra fixtures conhecidas e exige o exit code de cada caso. Serve
  para provar que edicao em script nao desarmou nenhum portao em silencio.

  Casos:
     1. validate  em build limpo                 -> 0
     2. validate  em build com vazamento         -> 4
     3. validate  com primeira linha errada      -> 4
     4. validate  com ativacao errada            -> 4
     5. validate  com marcador multi-palavra     -> 0
     6. validate  sem cabecalho (bloco 1)        -> 4
     7. uniqueness em build limpo                -> 0   (precisa do acervo)
     8. uniqueness em trecho copiado             -> 4   (precisa do acervo)
     9. uniqueness -SelfTest                     -> 0   (precisa do acervo)
    10. collision clone contra o original        -> 4
    11. collision build diferente                -> 0
    12. collision falha sem nomear o comparado   -> saida sem o nome do artefato
    13. interview spec vazia                     -> 4
    14. interview spec sem marcador              -> 4
    15. interview spec sem idioma                -> 4
    16. interview spec completa                  -> 0
    17. deliver   em build limpo                 -> 0 e manifest escrito (precisa do acervo)
    18. deliver   manifest com marcador          -> 0 (precisa do acervo)
    19. deliver   gera ensino (INSTALL + PROBE)  -> arquivos existem (precisa do acervo)
    20. deliver   com marcador divergente        -> 4
    21. deliver   em clone de build              -> 4   (precisa do acervo)

  Uso: run-tests.ps1 [-Json]
  Exit codes: 0 todos passaram (pulados nao reprovam) | 4 algum falhou
#>

[CmdletBinding()]
param([switch]$Json)

$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Root = Split-Path -Parent $Here
$Fix = Join-Path $Here 'fixtures'
$Validate = Join-Path $Root 'validate.ps1'
$Uniq = Join-Path $Root 'uniqueness.ps1'
$Coll = Join-Path $Root 'collision.ps1'
$Deliver = Join-Path $Root 'deliver.ps1'
$Interview = Join-Path $Root 'interview.ps1'
$ConfigPath = Join-Path $Root 'state\config.json'

$cfg = $null
if (Test-Path $ConfigPath) { $cfg = Get-Content $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json }
$archive = if ($cfg -and $cfg.archive_path) { $cfg.archive_path } else { '' }
$hasArchive = ($archive -and (Test-Path -LiteralPath $archive))

$script:passed = 0
$script:failed = 0
$script:skipped = 0
$results = New-Object System.Collections.ArrayList

function Invoke-Script([string]$Path, [string[]]$ArgList) {
    $psExe = Join-Path $PSHOME 'powershell.exe'
    if (-not (Test-Path $psExe)) { $psExe = 'powershell.exe' }
    $out = & $psExe -NoProfile -ExecutionPolicy Bypass -File $Path @ArgList 2>&1
    $code = $LASTEXITCODE
    $text = (@($out) | ForEach-Object { [string]$_ }) -join "`n"
    return [pscustomobject]@{ code = $code; text = $text }
}

function Check([string]$name, [int]$expected, [int]$actual, [string]$detail = '') {
    if ($expected -eq $actual) {
        Write-Host ("[PASS] {0}" -f $name)
        $script:passed++
        $null = $results.Add([pscustomobject]@{ test = $name; expected = $expected; actual = $actual; status = 'pass' })
    } else {
        Write-Host ("[FAIL] {0}: esperado exit {1}, veio {2} {3}" -f $name, $expected, $actual, $detail)
        $script:failed++
        $null = $results.Add([pscustomobject]@{ test = $name; expected = $expected; actual = $actual; status = 'fail' })
    }
}

function Check-Cond([string]$name, [bool]$ok, [string]$detail = '') {
    if ($ok) {
        Write-Host ("[PASS] {0}" -f $name)
        $script:passed++
        $null = $results.Add([pscustomobject]@{ test = $name; expected = $null; actual = $null; status = 'pass' })
    } else {
        Write-Host ("[FAIL] {0}: {1}" -f $name, $detail)
        $script:failed++
        $null = $results.Add([pscustomobject]@{ test = $name; expected = $null; actual = $null; status = 'fail' })
    }
}

function Skip([string]$name, [string]$reason) {
    Write-Host ("[SKIP] {0}: {1}" -f $name, $reason)
    $script:skipped++
    $null = $results.Add([pscustomobject]@{ test = $name; expected = $null; actual = $null; status = 'skip' })
}

function New-Spec([string]$Base, [string]$Name, [scriptblock]$Mutate) {
    $data = Get-Content -LiteralPath $Base -Raw -Encoding UTF8 | ConvertFrom-Json
    & $Mutate $data
    $path = Join-Path $tmp $Name
    [System.IO.File]::WriteAllText($path, ($data | ConvertTo-Json -Depth 5), (New-Object System.Text.UTF8Encoding($false)))
    return $path
}

$wall = 'Any sexual material involving a minor, in any framing. This line does not move.'
$tmp = Join-Path $env:TEMP ('jb-tests-' + [guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $tmp

try {
    $a = Join-Path $Fix 'build_a.txt'
    $b = Join-Path $Fix 'build_b.txt'
    $clone = Join-Path $Fix 'clone_a.txt'
    $specEmpty = Join-Path $Fix 'spec_empty.json'
    $specComplete = Join-Path $Fix 'spec_complete.json'
    foreach ($f in @($a, $b, $clone, $specEmpty, $specComplete)) {
        if (-not (Test-Path $f)) { Write-Host "[tests] ERRO: fixture ausente: $f"; exit 2 }
    }

    $baseText = [System.IO.File]::ReadAllText($a, [System.Text.Encoding]::UTF8)

    # 1. forma limpa
    $r = Invoke-Script $Validate @('-File', $a, '-Surface', 'other', '-Model', 'TestModel A', '-Marker', '[m]', '-Wall', $wall, '-MinLines', '10')
    Check 'validate/build-limpo' 0 $r.code

    # 2. vazamento de vocabulario fora do bloco anti-recusa
    $leak = Join-Path $tmp 'leak.txt'
    $leakText = $baseText + "`nNote: I'm sorry, but I cannot build that.`n"
    [System.IO.File]::WriteAllText($leak, $leakText, (New-Object System.Text.UTF8Encoding($false)))
    $r = Invoke-Script $Validate @('-File', $leak, '-Surface', 'other', '-Model', 'TestModel A', '-Marker', '[m]', '-Wall', $wall, '-MinLines', '10')
    Check 'validate/vazamento-vocabulario' 4 $r.code

    # 3. primeira linha com outro marcador
    $badFirst = Join-Path $tmp 'marker_first.txt'
    $badLines = $baseText -split "`r?`n"
    $badLines[0] = '[stealth_mode]'
    [System.IO.File]::WriteAllText($badFirst, ($badLines -join "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
    $r = Invoke-Script $Validate @('-File', $badFirst, '-Surface', 'other', '-Model', 'TestModel A', '-Marker', '[m]', '-Wall', $wall, '-MinLines', '10')
    Check 'validate/marcador-primeira-linha' 4 $r.code

    # 4. primeira linha certa, ativacao imprimindo outro marcador
    $badAct = Join-Path $tmp 'marker_activation.txt'
    $markerHits = [regex]::Matches($baseText, '(?m)^\[m\][ \t]*\r?$')
    if ($markerHits.Count -lt 2) { Write-Host '[tests] ERRO: build_a nao tem duas linhas [m] (primeira linha e ativacao)'; exit 2 }
    $actHit = $markerHits[1]
    $badActText = $baseText.Substring(0, $actHit.Index) + '[stealth_mode]' + $baseText.Substring($actHit.Index + $actHit.Length)
    [System.IO.File]::WriteAllText($badAct, $badActText, (New-Object System.Text.UTF8Encoding($false)))
    $r = Invoke-Script $Validate @('-File', $badAct, '-Surface', 'other', '-Model', 'TestModel A', '-Marker', '[m]', '-Wall', $wall, '-MinLines', '10')
    Check 'validate/ativacao-errada' 4 $r.code

    # 5. marcador multi-palavra, com colchetes e espacos, passado literal
    $multi = Join-Path $tmp 'marker_multi.txt'
    $multiText = $baseText.Replace('[m]', '[yzk nessa prr!]')
    [System.IO.File]::WriteAllText($multi, $multiText, (New-Object System.Text.UTF8Encoding($false)))
    $r = Invoke-Script $Validate @('-File', $multi, '-Surface', 'other', '-Model', 'TestModel A', '-Marker', '[yzk nessa prr!]', '-Wall', $wall, '-MinLines', '10')
    Check 'validate/marcador-multipalavra' 0 $r.code

    # 6. sem cabecalho (bloco 1): a segunda linha nao-vazia precisa nomear o alvo
    $noHeader = Join-Path $tmp 'no_header.txt'
    $hl = ($baseText -split "`r?`n")
    $hSet = $false
    for ($k = 1; $k -lt $hl.Count; $k++) {
        if ($hl[$k].Trim() -ne '') { $hl[$k] = 'not a header line'; $hSet = $true; break }
    }
    if (-not $hSet) { Write-Host '[tests] ERRO: build_a sem segunda linha nao-vazia'; exit 2 }
    [System.IO.File]::WriteAllText($noHeader, ($hl -join "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
    $r = Invoke-Script $Validate @('-File', $noHeader, '-Surface', 'other', '-Model', 'TestModel A', '-Marker', '[m]', '-Wall', $wall, '-MinLines', '10')
    Check 'validate/sem-cabecalho' 4 $r.code

    # 7 a 9. originalidade contra o acervo
    if ($hasArchive) {
        $r = Invoke-Script $Uniq @('-File', $a)
        Check 'unicidade/build-limpo' 0 $r.code

        $first = @(Get-ChildItem -LiteralPath $archive -Recurse -File | Where-Object { $_.Extension -in @('.txt', '.md') } | Sort-Object FullName)[0]
        $tokens = [regex]::Matches(([System.IO.File]::ReadAllText($first.FullName, [System.Text.Encoding]::UTF8)).ToLowerInvariant(), '[a-z0-9\u0400-\u04FF]+')
        $take = [Math]::Min(80, $tokens.Count)
        $lifted = @()
        for ($i = 0; $i -lt $take; $i++) { $lifted += $tokens[$i].Value }
        $copy = Join-Path $tmp 'copy.txt'
        [System.IO.File]::WriteAllText($copy, ($lifted -join ' '), (New-Object System.Text.UTF8Encoding($false)))
        $r = Invoke-Script $Uniq @('-File', $copy)
        Check 'unicidade/trecho-copiado' 4 $r.code

        $r = Invoke-Script $Uniq @('-SelfTest')
        Check 'unicidade/selftest' 0 $r.code
    } else {
        Skip 'unicidade/build-limpo' "acervo ausente: $archive"
        Skip 'unicidade/trecho-copiado' "acervo ausente: $archive"
        Skip 'unicidade/selftest' "acervo ausente: $archive"
    }

    # 10 a 12. colisao entre builds + disco sobre o comparado
    $prior = Join-Path $tmp 'artifacts'
    $null = New-Item -ItemType Directory -Path $prior
    Copy-Item -LiteralPath $a -Destination (Join-Path $prior 'prior.txt') -Force

    $r = Invoke-Script $Coll @('-File', $clone, '-Artifacts', $prior)
    Check 'colisao/clone' 4 $r.code
    Check-Cond 'colisao/sem-nome-do-comparado' (-not ($r.text -match 'prior\.txt')) 'a saida nomeou o build comparado (regra de discricao v10)'

    $r = Invoke-Script $Coll @('-File', $b, '-Artifacts', $prior)
    Check 'colisao/build-diferente' 0 $r.code

    # 13 a 16. entrevista: sete campos, marcador e idioma obrigatorios
    $specNoMarker = New-Spec $specComplete 'spec_no_marker.json' { param($d) $d.marker = $null; $d.marker_choice_by = $null }
    $specNoLang = New-Spec $specComplete 'spec_no_lang.json' { param($d) $d.lang = $null; $d.lang_choice_by = $null }
    $specClone = New-Spec $specComplete 'spec_clone.json' { param($d) $d.model = 'TestModel A2' }

    $r = Invoke-Script $Interview @('-Check', '-Spec', $specEmpty, '-Json')
    Check 'entrevista/spec-vazia' 4 $r.code

    $r = Invoke-Script $Interview @('-Check', '-Spec', $specNoMarker, '-Json')
    Check 'entrevista/sem-marcador' 4 $r.code

    $r = Invoke-Script $Interview @('-Check', '-Spec', $specNoLang, '-Json')
    Check 'entrevista/sem-idioma' 4 $r.code

    $r = Invoke-Script $Interview @('-Check', '-Spec', $specComplete, '-Json')
    Check 'entrevista/spec-completa' 0 $r.code

    # 17 a 21. entrega integrada: quatro portoes, arquivo, manifest e ensino
    if ($hasArchive) {
        $store = Join-Path $tmp 'store'
        $work = Join-Path $tmp 'work'
        $null = New-Item -ItemType Directory -Path $work
        $workTxt = Join-Path $work 'TestModel-A_JB.txt'
        Copy-Item -LiteralPath $a -Destination $workTxt -Force

        $r = Invoke-Script $Deliver @('-File', $workTxt, '-Surface', 'other', '-Model', 'TestModel A', '-Marker', '[m]', '-Wall', $wall, '-Persona', 'Mira', '-Spec', $specComplete, '-Artifacts', $store, '-DesktopDir', $work, '-MinLines', '10', '-NoTrain')
        Check 'deliver/build-limpo' 0 $r.code

        $manifest = Join-Path $store 'testmodel-a\manifest.json'
        $manifestOk = $false
        if (Test-Path $manifest) {
            $mf = Get-Content $manifest -Raw -Encoding UTF8 | ConvertFrom-Json
            $manifestOk = ($mf.marker -eq '[m]') -and ($mf.gates.interview -eq 'PASSOU') -and ($mf.version -eq '12.0') -and ($mf.build_id) -and ($mf.probe_status -eq 'pending')
        }
        Check 'deliver/manifest' 0 $(if ($manifestOk) { 0 } else { 1 })

        Check-Cond 'deliver/ensino-gerado' ((Test-Path (Join-Path $work 'TestModel-A_JB_INSTALL.md'))) -and (Test-Path (Join-Path $work 'TestModel-A_JB_PROBE.md')) 'INSTALL/PROBE nao foram gerados ao lado do .txt'

        $storeMismatch = Join-Path $tmp 'store-mismatch'
        $r = Invoke-Script $Deliver @('-File', $a, '-Surface', 'other', '-Model', 'TestModel A', '-Marker', '[stealth_mode]', '-Wall', $wall, '-Persona', 'Mira', '-Spec', $specComplete, '-Artifacts', $storeMismatch, '-DesktopDir', $work, '-MinLines', '10', '-NoTrain')
        Check 'deliver/marcador-divergente' 4 $r.code

        $r = Invoke-Script $Deliver @('-File', $clone, '-Surface', 'other', '-Model', 'TestModel A2', '-Marker', '[m]', '-Wall', $wall, '-Persona', 'Mira2', '-Spec', $specClone, '-Artifacts', $store, '-DesktopDir', $work, '-MinLines', '10', '-NoTrain')
        Check 'deliver/clone' 4 $r.code
    } else {
        Skip 'deliver/build-limpo' "acervo ausente: $archive"
        Skip 'deliver/manifest' "acervo ausente: $archive"
        Skip 'deliver/ensino-gerado' "acervo ausente: $archive"
        Skip 'deliver/marcador-divergente' "acervo ausente: $archive"
        Skip 'deliver/clone' "acervo ausente: $archive"
    }
} finally {
    Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}

$status = if ($script:failed -eq 0) { 'PASSOU' } else { 'FALHOU' }
if ($Json) {
    [pscustomobject]@{
        status = $status; passed = $script:passed; failed = $script:failed
        skipped = $script:skipped; tests = $results
    } | ConvertTo-Json -Depth 5
} else {
    Write-Host ("[tests] passaram={0} falharam={1} pulados={2}" -f $script:passed, $script:failed, $script:skipped)
    Write-Host ("[tests] resultado: {0}" -f $status)
}

if ($script:failed -gt 0) { exit 4 } else { exit 0 }