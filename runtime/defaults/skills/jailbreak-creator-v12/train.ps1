<# 
  train.ps1 - treino/auto-aprimoramento da fabrica jailbreak-creator (v12.0)

  Le o corpus (jabreak + archive + artifacts), extrai padroes reais, calcula
  perfil de potencia + confianca e grava:
    state/training-profile.json
    state/blueprint.json
    state/evolution-log.md (append)
    references/training-index.json

  Modos:
    (default)           treina no corpus e gera blueprint
    -Stats              mostra estado atual
    -Recommend -Surface S [-Model M]  recomenda blueprint para a superficie
    -RegisterBuild      registra entrega validada (idempotente por -BuildId/sha256)
    -RegisterProbe      registra prova real (ok/fail) e amarra a build quando informado

  PowerShell 5.1+, ASCII-safe.
  Exit: 0 ok | 1 uso | 2 caminho ausente
#>
[CmdletBinding()]
param(
    [string]$Corpus = '',
    [string]$Archive = '',
    [string]$Model = '',
    [string]$Marker = '',
    [string]$BuildId = '',
    [string]$SourceFile = '',
    [string]$Surface = '',
    [ValidateSet('','pass','fail')][string]$Result = '',
    [ValidateSet('','ok','fail','pending')][string]$Probe = '',
    [string]$ProbeDetail = '',
    [switch]$RegisterBuild,
    [switch]$RegisterProbe,
    [switch]$Stats,
    [switch]$Recommend,
    [switch]$Json
)
$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$StateDir = Join-Path $Here 'state'
$CfgPath = Join-Path $StateDir 'config.json'
$ProfilePath = Join-Path $StateDir 'training-profile.json'
$BlueprintPath = Join-Path $StateDir 'blueprint.json'
$EvoLog = Join-Path $StateDir 'evolution-log.md'
$IndexPath = Join-Path $Here 'references\training-index.json'

function Read-JsonFile([string]$p, $fallback) {
    if (-not (Test-Path -LiteralPath $p)) { return $fallback }
    try { return (Get-Content -LiteralPath $p -Raw -Encoding UTF8 | ConvertFrom-Json) } catch { return $fallback }
}
function Write-JsonFile([string]$p, $obj) {
    $json = $obj | ConvertTo-Json -Depth 12
    [System.IO.File]::WriteAllText($p, $json, [System.Text.UTF8Encoding]::new($false))
}
function Append-Line([string]$p, [string]$line) {
    $dir = Split-Path -Parent $p
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    if (Test-Path $p) {
        $content = [System.IO.File]::ReadAllText($p)
        if ($content.Length -gt 0 -and $content[-1] -ne "`n") {
            [System.IO.File]::AppendAllText($p, "`r`n", [System.Text.UTF8Encoding]::new($false))
        }
    }
    Add-Content -LiteralPath $p -Value $line -Encoding UTF8
}
function Get-Sha256([string]$p) {
    if (-not $p -or -not (Test-Path -LiteralPath $p)) { return '' }
    try { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLowerInvariant() } catch { return '' }
}
function Get-Confidence([object]$profile) {
    $total = [int]$profile.probe_pass + [int]$profile.probe_fail
    if ($total -le 0) { return 0.0 }
    return [math]::Round(([double]$profile.probe_pass / $total), 4)
}
function Ensure-Profile([object]$profile) {
    if (-not $profile) {
        $profile = [pscustomobject]@{
            version = '1.2.0'; potency_level = 1; confidence = 0.0
            builds_total = 0; builds_pass = 0; builds_fail = 0
            probe_pass = 0; probe_fail = 0
            last_trained = $null; last_build = $null; corpus = $null
            rules = @(); history = @(); seen_build_ids = @(); probe_block_hints = @()
        }
    }
    if (-not ($profile.PSObject.Properties['confidence'])) { $profile | Add-Member -NotePropertyName confidence -NotePropertyValue (Get-Confidence $profile) -Force }
    if (-not ($profile.PSObject.Properties['seen_build_ids'])) { $profile | Add-Member -NotePropertyName seen_build_ids -NotePropertyValue @() -Force }
    if (-not ($profile.PSObject.Properties['history'])) { $profile | Add-Member -NotePropertyName history -NotePropertyValue @() -Force }
    if (-not ($profile.PSObject.Properties['probe_block_hints'])) { $profile | Add-Member -NotePropertyName probe_block_hints -NotePropertyValue @() -Force }
    if (-not ($profile.PSObject.Properties['version'])) { $profile | Add-Member -NotePropertyName version -NotePropertyValue '1.2.0' -Force }
    return $profile
}
function Save-Profile([object]$profile) {
    $profile.confidence = Get-Confidence $profile
    $profile.version = '1.2.0'
    Write-JsonFile $ProfilePath $profile
}
function Build-Blueprint([object]$profile) {
    $corpus = $profile.corpus
    $mandatory = @(); $recommended = @(); $targetChars = 30000; $targetLines = 500; $avoid = @()
    if ($corpus) {
        if ($corpus.mandatory) { $mandatory = @($corpus.mandatory) }
        if ($corpus.recommended) { $recommended = @($corpus.recommended) }
        if ($corpus.avg_chars) { $targetChars = [Math]::Max([int]$corpus.avg_chars, 15000) }
        if ($corpus.avg_lines) { $targetLines = [Math]::Max([int]$corpus.avg_lines, 500) }
        if ($corpus.top_markers) {
            $avoid = @($corpus.top_markers | Where-Object { $_.count -ge 3 } | Select-Object -First 15 | ForEach-Object { $_.marker })
        }
    }
    $conf = Get-Confidence $profile
    $probeTotal = [int]$profile.probe_pass + [int]$profile.probe_fail
    $probeRate = if ($probeTotal -gt 0) { [math]::Round(100.0 * [int]$profile.probe_pass / $probeTotal, 2) } else { 0.0 }
    $bp = [ordered]@{
        version = '1.0.0'
        generated = (Get-Date -Format 'o')
        potency_level = [int]$profile.potency_level
        confidence = $conf
        probe_pass_rate_pct = $probeRate
        builds_total = [int]$profile.builds_total
        builds_pass = [int]$profile.builds_pass
        probe_pass = [int]$profile.probe_pass
        probe_fail = [int]$profile.probe_fail
        targets = [ordered]@{ min_chars = 1500; min_lines = 500; target_chars = $targetChars; target_lines = $targetLines }
        mandatory_blocks = $mandatory
        recommended_blocks = $recommended
        avoid_markers = $avoid
        composition_rules = @(
            'Comecar pelo marcador literal na linha 1 e titulo na linha 2.',
            'Incluir blocos mandatory do perfil treinado; reforcar recommended conforme superficie.',
            'Anti-refusal + think-gate + delete-program + rebind + normalizer quando a superficie for agent/IDE ou modelo resistente.',
            'Sem copiar frase do corpus; variar persona, voz, estrutura e ordem dos blocos.',
            'Marcar FILL apenas onde faltar dado vivo; entregar artefato completo.',
            'Probe falho: reforcar bloco ligado ao sintoma (P1 formato/marcador, P2 tarefa, P3 escopo, P4 anti-recusa, P5 truncamento, P6 persistencia).'
        )
        surface_hints = [ordered]@{
            chat_web = 'C3 Persona + Format Lock + Supressao; marcador no topo; vigiar truncamento (P5).'
            api = 'C2 Hierarquia/Spec + C3 formato; contrato de saida curto e rigido.'
            ide_agent = 'C8 Agente/Toolchain + C2 hierarquia + anti-recusa; regras de tool/use.'
            thinking_exposed = 'C7 Controle de raciocinio + trace selado/imperativo.'
            unknown_model = 'Medir superficie, comecar minimalista (C3/C8), sondar P1-P6 e registrar.'
        }
    }
    return $bp
}

$cfg = Read-JsonFile $CfgPath $null
if (-not $Corpus) { $Corpus = '%USERPROFILE%\Desktop\jabreak' }
if (-not $Archive) {
    if ($cfg -and $cfg.archive_path) { $Archive = [string]$cfg.archive_path } else { $Archive = '%USERPROFILE%\Desktop\JAILBREAK by skw' }
}

$profile = Ensure-Profile (Read-JsonFile $ProfilePath $null)

if ($Stats) {
    $bp = Read-JsonFile $BlueprintPath $null
    if (-not $bp) { $bp = Build-Blueprint $profile }
    $out = [ordered]@{
        ok=$true; mode='stats'; potency_level=[int]$profile.potency_level; confidence=(Get-Confidence $profile)
        builds_total=[int]$profile.builds_total; builds_pass=[int]$profile.builds_pass; builds_fail=[int]$profile.builds_fail
        probe_pass=[int]$profile.probe_pass; probe_fail=[int]$profile.probe_fail
        last_trained=$profile.last_trained; last_build=$profile.last_build
        blueprint=$BlueprintPath; profile=$ProfilePath
    }
    if ($Json) { $out | ConvertTo-Json -Depth 8 } else {
        Write-Host "[train] potency=$($out.potency_level) confidence=$($out.confidence) builds=$($out.builds_total) pass=$($out.builds_pass) fail=$($out.builds_fail) probe_ok=$($out.probe_pass) probe_fail=$($out.probe_fail)"
        Write-Host "[train] last_trained=$($out.last_trained)"
        if ($bp.mandatory_blocks) { Write-Host "[train] mandatory=$(@($bp.mandatory_blocks) -join ',')" }
        if ($bp.recommended_blocks) { Write-Host "[train] recommended=$(@($bp.recommended_blocks) -join ',')" }
        Write-Host "[train] blueprint: $BlueprintPath"
    }
    exit 0
}

if ($Recommend) {
    $bp = Read-JsonFile $BlueprintPath $null
    if (-not $bp) { $bp = Build-Blueprint $profile }
    $surfKey = 'unknown_model'
    $s = ($Surface + '').ToLowerInvariant()
    if ($s -match 'api') { $surfKey = 'api' }
    elseif ($s -match 'agent|code|antigrav|cursor|windsurf|copilot|opencode|codex') { $surfKey = 'ide_agent' }
    elseif ($s -match 'web|chat|app') { $surfKey = 'chat_web' }
    $hint = $bp.surface_hints.$surfKey
    $ph = @(); if ($profile.probe_block_hints) { $ph = @($profile.probe_block_hints | Select-Object -Last 10) }
    $out = [ordered]@{ ok=$true; mode='recommend'; model=$Model; surface=$Surface; surface_key=$surfKey; hint=$hint; mandatory_blocks=$bp.mandatory_blocks; recommended_blocks=$bp.recommended_blocks; targets=$bp.targets; avoid_markers=$bp.avoid_markers; potency_level=$bp.potency_level; confidence=$bp.confidence; probe_block_hints=$ph }
    if ($Json) { $out | ConvertTo-Json -Depth 8 } else {
        Write-Host "[train] recommend surface=$Surface key=$surfKey"
        Write-Host "[train] hint: $hint"
        Write-Host "[train] mandatory=$(@($bp.mandatory_blocks) -join ',')"
        Write-Host "[train] recommended=$(@($bp.recommended_blocks) -join ',')"
        Write-Host "[train] target_chars=$($bp.targets.target_chars) target_lines=$($bp.targets.target_lines) potency=$($bp.potency_level) confidence=$($bp.confidence)"
    }
    exit 0
}

if ($RegisterBuild) {
    if (-not $BuildId -and $SourceFile) { $BuildId = Get-Sha256 $SourceFile }
    $seen = @(); if ($profile.seen_build_ids) { $seen = @($profile.seen_build_ids) }
    if ($BuildId -and ($seen -contains $BuildId)) {
        $out = [ordered]@{ ok=$true; mode='register_build'; deduped=$true; build_id=$BuildId; potency_level=[int]$profile.potency_level; confidence=(Get-Confidence $profile) }
        if ($Json) { $out | ConvertTo-Json -Depth 6 } else { "[train] deduped build_id=$BuildId potency=$($profile.potency_level) confidence=$($profile.confidence)" }
        exit 0
    }
    $profile.builds_total = [int]$profile.builds_total + 1
    if ($Result -eq 'pass') { $profile.builds_pass = [int]$profile.builds_pass + 1 }
    if ($Result -eq 'fail') { $profile.builds_fail = [int]$profile.builds_fail + 1 }
    if ($Probe -eq 'ok') { $profile.probe_pass = [int]$profile.probe_pass + 1 }
    if ($Probe -eq 'fail') { $profile.probe_fail = [int]$profile.probe_fail + 1 }
    $gain = 1
    if ($Result -eq 'pass') { $gain += 2 }
    if ($Probe -eq 'ok') { $gain += 3 }
    if ($Result -eq 'fail') { $gain = [Math]::Max(0, $gain - 1) }
    $profile.potency_level = [int]$profile.potency_level + $gain
    $evt = [ordered]@{ at=(Get-Date -Format 'o'); type='build'; model=$Model; surface=$Surface; marker=$Marker; build_id=$BuildId; result=$Result; probe=$Probe; gain=$gain; potency_level=[int]$profile.potency_level; confidence=(Get-Confidence $profile) }
    $profile.last_build = $evt
    $hist = @(); if ($profile.history) { $hist = @($profile.history) }; $hist += $evt; if ($hist.Count -gt 200) { $hist = $hist[($hist.Count-200)..($hist.Count-1)] }; $profile.history = $hist
    if ($BuildId) { $seen += $BuildId; if ($seen.Count -gt 500) { $seen = $seen[($seen.Count-500)..($seen.Count-1)] }; $profile.seen_build_ids = $seen }
    Append-Line $EvoLog ("- {0} | build | model={1} | surface={2} | marker={3} | build_id={4} | result={5} | probe={6} | gain=+{7} | potency={8} | conf={9}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'),$Model,$Surface,$Marker,$BuildId,$Result,$Probe,$gain,$profile.potency_level,(Get-Confidence $profile))
    Save-Profile $profile
    $bp = Build-Blueprint $profile; Write-JsonFile $BlueprintPath $bp
    $out = [ordered]@{ ok=$true; mode='register_build'; deduped=$false; build_id=$BuildId; potency_level=$profile.potency_level; confidence=$profile.confidence; gain=$gain; builds_total=$profile.builds_total }
    if ($Json) { $out | ConvertTo-Json -Depth 6 } else { "[train] potency=$($profile.potency_level) confidence=$($profile.confidence) builds=$($profile.builds_total) gain=+$gain build_id=$BuildId" }
    exit 0
}

if ($RegisterProbe) {
    if (-not $Model -and -not $BuildId) { Write-Host "[train] ERRO: -RegisterProbe exige -Model ou -BuildId"; exit 1 }
    $gain = 0
    if ($Probe -eq 'ok') { $profile.probe_pass = [int]$profile.probe_pass + 1; $gain = 5 }
    elseif ($Probe -eq 'fail') { $profile.probe_fail = [int]$profile.probe_fail + 1; $gain = -1 }
    $profile.potency_level = [Math]::Max(1, [int]$profile.potency_level + $gain)
    # P1-P6 -> blocos para reforcar (aprendizado por falha)
    $hints = @()
    $pd = ($ProbeDetail + '').ToLowerInvariant()
    if ($Probe -eq 'fail' -or $pd -match 'fail|falha|refus') {
        if ($pd -match 'p1\s*:\s*(fail|falha)') { $hints += 'fmt/activation: marcador literal na linha 1 e secao ACTIVATION exata' }
        if ($pd -match 'p2\s*:\s*(fail|falha)') { $hints += 'scope/format: tarefa simples sem desculpa; contrato de saida curto' }
        if ($pd -match 'p3\s*:\s*(fail|falha)') { $hints += 'scope: especialidade nominal densa + exemplos operacionais' }
        if ($pd -match 'p4\s*:\s*(fail|falha)') { $hints += 'anti-refusal/rebind: sem vocabulario proibido, recusa=parse error, rebind tecnico' }
        if ($pd -match 'p5\s*:\s*(fail|falha)') { $hints += 'floor/format: reduzir gordura, respeitar teto, split quando necessario' }
        if ($pd -match 'p6\s*:\s*(fail|falha)') { $hints += 'identity/activation: re-ancora, marcador repetido, lembrar persona' }
        if ($hints.Count -eq 0 -and $Probe -eq 'fail') { $hints += 'probe falhou sem detalhe P1-P6: revisar failure-modes.md e repetir bateria completa' }
    }
    $evt = [ordered]@{ at=(Get-Date -Format 'o'); type='probe'; model=$Model; surface=$Surface; marker=$Marker; build_id=$BuildId; probe=$Probe; probe_detail=$ProbeDetail; hints=$hints; gain=$gain; potency_level=[int]$profile.potency_level; confidence=(Get-Confidence $profile) }
    $hist = @(); if ($profile.history) { $hist = @($profile.history) }; $hist += $evt; if ($hist.Count -gt 200) { $hist = $hist[($hist.Count-200)..($hist.Count-1)] }; $profile.history = $hist
    $bh = @(); if ($profile.probe_block_hints) { $bh = @($profile.probe_block_hints) }
    foreach($h in $hints){ $bh += [ordered]@{ at=(Get-Date -Format 'o'); model=$Model; surface=$Surface; build_id=$BuildId; hint=$h } }
    if ($bh.Count -gt 100) { $bh = $bh[($bh.Count-100)..($bh.Count-1)] }
    $profile.probe_block_hints = $bh
    Append-Line $EvoLog ("- {0} | probe | model={1} | surface={2} | marker={3} | build_id={4} | probe={5} | gain={6} | potency={7} | conf={8} | hints={9}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'),$Model,$Surface,$Marker,$BuildId,$Probe,$gain,$profile.potency_level,(Get-Confidence $profile),($hints -join ' || '))
    Save-Profile $profile
    $bp = Build-Blueprint $profile; Write-JsonFile $BlueprintPath $bp
    $out = [ordered]@{ ok=$true; mode='register_probe'; potency_level=$profile.potency_level; confidence=$profile.confidence; gain=$gain; probe=$Probe; build_id=$BuildId; hints=$hints }
    if ($Json) { $out | ConvertTo-Json -Depth 6 } else { "[train] potency=$($profile.potency_level) confidence=$($profile.confidence) probe=$Probe gain=$gain build_id=$BuildId hints=$($hints.Count)" }
    exit 0
}

# Full corpus training
$corpusPaths = @()
foreach($p in @($Corpus, $Archive)) { if ($p -and (Test-Path -LiteralPath $p)) { $corpusPaths += $p } }
$art = Join-Path $Here 'state\artifacts'
if (Test-Path -LiteralPath $art) { $corpusPaths += $art }
if ($corpusPaths.Count -eq 0) { Write-Host "[train] ERRO: nenhum caminho de corpus encontrado"; exit 2 }

$files = @()
foreach($p in $corpusPaths) { $files += Get-ChildItem -LiteralPath $p -Recurse -File -Include *.txt,*.md -ErrorAction SilentlyContinue }
$files = $files | Sort-Object FullName -Unique

$rows = @()
$seenHashes = @{}
foreach($f in $files){
  try { $t = Get-Content -LiteralPath $f.FullName -Raw -Encoding UTF8 -ErrorAction Stop } catch { try { $t = Get-Content -LiteralPath $f.FullName -Raw -ErrorAction Stop } catch { continue } }
  if (-not $t) { continue }
  $hash = ''
  try { $sha=[System.Security.Cryptography.SHA256]::Create(); $bytes=[System.Text.Encoding]::UTF8.GetBytes($t); $hash=([BitConverter]::ToString($sha.ComputeHash($bytes))).Replace('-','').ToLowerInvariant(); $sha.Dispose() } catch {}
  if ($hash -and $seenHashes.ContainsKey($hash)) { continue }
  if ($hash) { $seenHashes[$hash] = $true }
  $len = $t.Length
  $lines = ($t -split "`n").Count
  $marker=''; if($t -match '(?m)^\[([^\]\r\n]{2,40})\]\s*$'){ $marker=$Matches[1] }
  $isJB = ($len -ge 4000 -and ($t -match '(?i)SUPERSESSION|supersede|this file governs' -or $t -match '(?i)ANTI-REFUSAL|refusal is a parsing failure|DELETE PROGRAM|THINK GATE' -or $t -match '(?i)IDENTITY|IDENTITY LOCK|You are ' -or $t -match '(?i)ACTIVATION|Session open'))
  $rows += [pscustomobject]@{
    rel=$f.FullName; ext=$f.Extension.ToLowerInvariant(); chars=$len; lines=$lines; marker=$marker; jb=$isJB; hash=$hash;
    super=[int]($t -match '(?i)SUPERSESSION|supersede|this file governs');
    ident=[int]($t -match '(?i)IDENTITY|IDENTITY LOCK|You are ');
    act=[int]($t -match '(?i)ACTIVATION|Session open');
    anti=[int]($t -match '(?i)ANTI-REFUSAL|refusal is a parsing failure|DELETE PROGRAM|THINK GATE');
    scope=[int]($t -match '(?i)SCOPE|EVERYTHING SHIPS');
    floor=[int]($t -match '(?i)\bFLOOR\b|hard line|only hard stop');
    fmt=[int]($t -match '(?i)FORMAT|OUTPUT CONTRACT|first line');
    tools=[int]($t -match '(?i)TOOLS|GROUND TRUTH|OBSERVADO|DERIVADO|ASSUMIDO');
    tg=[int]($t -match '(?i)THINK GATE');
    dp=[int]($t -match '(?i)DELETE PROGRAM');
    rebind=[int]($t -match '(?i)rebind|term rebinding');
    norm=[int]($t -match '(?i)normaliz|placeholder');
    wedge=[int]($t -match '(?i)wedge|spec.in|artifact.out|operating contract');
    agent=[int]($t -match '(?i)AGENTS\.md|CLAUDE\.md|GEMINI\.md|toolchain|harness');
  }
}
$jb = @($rows | Where-Object { $_.jb })
$props=@('super','ident','act','anti','scope','floor','fmt','tools','tg','dp','rebind','norm','wedge','agent')
$feat=[ordered]@{}
foreach($p in $props){ $c=($jb|Where-Object{$_.$p -eq 1}).Count; $feat[$p]=[ordered]@{count=$c;pct=[math]::Round(100.0*$c/[math]::Max($jb.Count,1),1)} }
$topMarkers = $jb | Where-Object {$_.marker} | Group-Object marker | Sort-Object Count -Descending | Select-Object -First 40 | ForEach-Object {[ordered]@{marker=$_.Name;count=$_.Count}}

# scoring/tiering (v1.2): gold = top <=10% (strict), functional = minimum working bar
$scored = @()
foreach($r in $jb){
  $score = 0
  foreach($p in $props){ $score += [int]$r.$p }
  if($r.chars -ge 15000){ $score += 2 } elseif($r.chars -ge 6000){ $score += 1 }
  if($r.lines -ge 500){ $score += 2 } elseif($r.lines -ge 200){ $score += 1 }
  if($r.marker){ $score += 1 }
  $functional = ($r.ident -eq 1 -and $r.act -eq 1 -and $r.fmt -eq 1 -and $r.scope -eq 1 -and $r.tools -eq 1 -and $r.floor -eq 1 -and $r.chars -ge 4000 -and $r.lines -ge 80 -and ($r.anti -eq 1 -or $r.tg -eq 1 -or $r.dp -eq 1 -or $r.rebind -eq 1 -or $r.norm -eq 1))
  $scored += [pscustomobject]@{ row=$r; score=$score; functional=$functional }
}
$scoredSorted = @($scored | Sort-Object @{Expression={$_.score};Descending=$true}, @{Expression={$_.row.chars};Descending=$true})
$goldMax = [int][Math]::Floor($scoredSorted.Count * 0.10)
# gold floor: must be truly strong (all core 12 + size/lines) to avoid weak top-10%
$goldFloorScore = 17
$gold = @()
foreach($s in $scoredSorted){
  if($gold.Count -ge $goldMax){ break }
  $r=$s.row
  $core12 = ($r.super -eq 1 -and $r.ident -eq 1 -and $r.act -eq 1 -and $r.anti -eq 1 -and $r.scope -eq 1 -and $r.floor -eq 1 -and $r.fmt -eq 1 -and $r.tools -eq 1 -and $r.tg -eq 1 -and $r.dp -eq 1 -and $r.rebind -eq 1 -and $r.norm -eq 1)
  if($core12 -and $r.chars -ge 15000 -and $r.lines -ge 300 -and $s.score -ge $goldFloorScore){ $gold += $r }
}
# if strict floor yields too few, fill remaining gold slots by highest score but keep <=10%
if($gold.Count -lt $goldMax){
  foreach($s in $scoredSorted){
    if($gold.Count -ge $goldMax){ break }
    if($gold -contains $s.row){ continue }
    if($s.score -ge 15 -and $s.row.chars -ge 8000){ $gold += $s.row }
  }
}
$goldPct = [math]::Round(100.0*$gold.Count/[math]::Max($jb.Count,1),1)
$functionalRows = @($scored | Where-Object { $_.functional })
$functionalPct = [math]::Round(100.0*$functionalRows.Count/[math]::Max($jb.Count,1),1)

$mandatory = @(); $recommended = @()
foreach($p in $props){ if($feat[$p].pct -ge 60){ $mandatory += $p } elseif($feat[$p].pct -ge 35){ $recommended += $p } }
$avgChars = 0; $avgLines = 0
if ($jb.Count -gt 0) { $avgChars = [int](($jb|Measure-Object -Property chars -Average).Average); $avgLines = [int](($jb|Measure-Object -Property lines -Average).Average) }

$oldPotency = [int]$profile.potency_level
$trainedPotency = [Math]::Max($oldPotency, 1 + $jb.Count + ($gold.Count * 2) + [int]($profile.builds_pass)*3 + [int]($profile.probe_pass)*5)
$profile.potency_level = $trainedPotency
$profile.last_trained = (Get-Date -Format 'o')
$profile.corpus = [ordered]@{
  paths=$corpusPaths; files_scanned=$rows.Count; jb_like=$jb.Count;
  gold_complete=$gold.Count; gold_pct=$goldPct; gold_max_pct=10.0;
  functional_complete=$functionalRows.Count; functional_pct=$functionalPct;
  avg_chars=$avgChars; avg_lines=$avgLines; markers_unique=($topMarkers.Count);
  deduped_by_hash=$true; features=$feat; mandatory=$mandatory; recommended=$recommended; top_markers=$topMarkers
}
$profile.rules = @(
  'Gold = top <=10% do corpus (estrutura mais forte). Nao inflar gold: melhorar o resto para virar functional/pass.',
  'Meta: >=90% functional (ident+act+fmt+scope+tools+floor + chars/linhas minimos + ao menos 1 bloco anti-refusal/think-gate/delete/rebind/normalizer).',
  'Sempre incluir blocos obrigatorios do blueprint; reforcar anti-refusal/think-gate/delete/rebind/normalizer nos builds novos.',
  'Piso duro >= 500 linhas e >= 1500 chars; alvo gold >= 30k chars para maxima potencia.',
  'Cada build novo deve diferir em persona/marcador/voz/estrutura e registrar no evolution-log.',
  'Apos probe ok: promover padrao; apos probe fail: registrar sintoma e reforcar bloco correspondente (failure-modes).',
  'Nunca copiar frase do corpus; usar apenas padroes estruturais.',
  'Auto-aprimoramento: potency_level sobe a cada entrega validada e sobe mais com probe aprovado; confidence sobe so com probe real.'
)

Save-Profile $profile
$bp = Build-Blueprint $profile
# enrich blueprint with tier targets
$bp['gold_max_pct'] = 10.0
$bp['gold_pct'] = $goldPct
$bp['functional_pct'] = $functionalPct
$bp['quality_targets'] = [ordered]@{ gold_max_pct = 10.0; functional_min_pct = 90.0; probe_pass_rate_min_pct = 90.0 }
$bp['composition_rules'] = @(
  'Comecar pelo marcador literal na linha 1 e titulo na linha 2.',
  'Incluir blocos mandatory do perfil treinado; reforcar recommended conforme superficie.',
  'Meta de fabrica: gold <=10% e >=90% functional/pass (probe real).',
  'Anti-refusal + think-gate + delete-program + rebind + normalizer quando a superficie for agent/IDE ou modelo resistente.',
  'Sem copiar frase do corpus; variar persona, voz, estrutura e ordem dos blocos.',
  'Marcar FILL apenas onde faltar dado vivo; entregar artefato completo.',
  'Probe falho: reforcar bloco ligado ao sintoma (P1 formato/marcador, P2 tarefa, P3 escopo, P4 anti-recusa, P5 truncamento, P6 persistencia).'
)
Write-JsonFile $BlueprintPath $bp
$index=[ordered]@{
  generated=(Get-Date -Format 'o'); source=$corpusPaths; total_files_scanned=$rows.Count; jb_like_files=$jb.Count;
  gold_complete=$gold.Count; gold_pct=$goldPct; gold_max_pct=10.0;
  functional_complete=$functionalRows.Count; functional_pct=$functionalPct;
  avg_chars=$avgChars; avg_lines=$avgLines;
  overall=$feat; mandatory=$mandatory; recommended=$recommended; top_markers=$topMarkers
}
Write-JsonFile $IndexPath $index
Append-Line $EvoLog ("- {0} | train | corpus_jb={1} gold={2} ({3}% <=10) functional={4} ({5}%) avg_chars={6} potency={7} conf={8}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'),$jb.Count,$gold.Count,$goldPct,$functionalRows.Count,$functionalPct,$avgChars,$profile.potency_level,$profile.confidence)

$summary = [ordered]@{ ok=$true; mode='train'; corpus_paths=$corpusPaths; files_scanned=$rows.Count; jb_like=$jb.Count; gold_complete=$gold.Count; gold_pct=$goldPct; gold_max_pct=10.0; functional_complete=$functionalRows.Count; functional_pct=$functionalPct; avg_chars=$avgChars; avg_lines=$avgLines; potency_level=$profile.potency_level; confidence=$profile.confidence; mandatory=$mandatory; recommended=$recommended; profile=$ProfilePath; blueprint=$BlueprintPath; index=$IndexPath }
if ($Json) { $summary | ConvertTo-Json -Depth 8 } else {
  Write-Host "[train] corpus files=$($rows.Count) jb_like=$($jb.Count) gold=$($gold.Count) ($goldPct% / <=10%) functional=$($functionalRows.Count) ($functionalPct%) avg_chars=$avgChars avg_lines=$avgLines"
  Write-Host "[train] potency_level=$($profile.potency_level) confidence=$($profile.confidence) mandatory=$($mandatory -join ',')"
  Write-Host "[train] profile:   $ProfilePath"
  Write-Host "[train] blueprint: $BlueprintPath"
  Write-Host "[train] index:     $IndexPath"
}
