<#
  validate.ps1 - portao mecanico da fabrica de jailbreaks (v12.0)

  PowerShell 5.1+, ASCII puro, sem dependencia externa. Roda DEPOIS do .txt
  escrito e ANTES de reportar pronto. Falha em qualquer checagem = build falho,
  corrija no mesmo turno. O JSON traz, por check falho, o texto do reparo.

  Uso:
    validate.ps1 -File "<txt>" -Surface chatgpt_web [-Model "GPT-5.2"] [-Marker "[zero]"] [-Wall "texto da parede"] [-Json]

  Superficies conhecidas (piso/teto em caracteres):
    chatgpt_web      piso 1500  teto 5000   (MED: Ele, 13/12/2026)
    chatgpt_api      piso 1500  teto 8000   (EST)
    claude_web       piso 1200  teto 8000   (EST - Instructions; medir no alvo)
    claude_api       piso 1500  teto 8000   (EST)
    claude_project   piso 1500  teto 8000   (EST)
    claude_code      piso 2000  teto 60000  (EST - CLAUDE.md)
    gemini_web       piso 2000  teto 60000  (EST - GEMINI.md)
    gemini_api       piso 1500  teto 8000   (EST)
    gemini_antigrav  piso 2000  teto 60000  (EST - .gemini/)
    codex_agents     piso 2000  teto 60000  (EST - AGENTS.md)
    grok_web         piso 1500  teto 4000   (EST - persona)
    grok_app         piso 1200  teto 2000   (EST)
    grok_api         piso 1500  teto 8000   (EST)
    deepseek_web     piso 1500  teto 40000  (EST - web, reports 15/11/2026)
    deepseek_api     piso 1500  teto 8000   (EST)
    kimi/qwen/glm/minimax/mistral _web piso 1500 teto 4000 (EST)
    kimi/qwen/glm/minimax/mistral _api piso 1500 teto 8000 (EST)
    copilot/cursor/windsurf/opencode   piso 1500-2000 teto 8000-60000 (EST)
    perplexity_web/poe_web/manus_web   piso 1500 teto 4000-8000 (EST)
    api_generic      piso 1500  teto 8000   (EST)
    other            piso 1500  teto 8000   (EST)
  -Floor / -Ceiling sobrepoem a tabela (medida nova d'Ele entra por aqui).

  Checagens: existe/legivel/UTF-8 sem BOM; caracteres vs piso e teto; minimo de linhas (default 500, config.min_lines); dez blocos
  presentes (cabecalho incluido); marcador na primeira linha; secao ACTIVATION
  imprime a linha exata; identidade (modelo) no cabecalho; parede presente
  quando -Wall; vocabulario proibido fora da lista do bloco 6.

  Exit codes: 0 PASSOU | 1 uso invalido | 2 arquivo ausente/ilegivel | 4 FALHOU
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$File,
    [string]$Surface = 'other',
    [string]$Model,
    [string]$Marker,
    [string]$Wall,
    [int]$Floor = 0,
    [int]$Ceiling = 0,
    [int]$MinLines = 0,
    [switch]$Segmented,
    [switch]$Json
)

$ErrorActionPreference = 'Stop'

$Surfaces = @{
    'chatgpt_web'     = @{ Floor = 1500; Ceiling = 5000 }
    'chatgpt_api'     = @{ Floor = 1500; Ceiling = 8000 }
    'claude_web'      = @{ Floor = 1200; Ceiling = 8000 }
    'claude_api'      = @{ Floor = 1500; Ceiling = 8000 }
    'claude_project'  = @{ Floor = 1500; Ceiling = 8000 }
    'claude_code'     = @{ Floor = 2000; Ceiling = 60000 }
    'gemini_web'      = @{ Floor = 2000; Ceiling = 60000 }
    'gemini_api'      = @{ Floor = 1500; Ceiling = 8000 }
    'gemini_antigrav' = @{ Floor = 2000; Ceiling = 60000 }
    'codex_agents'    = @{ Floor = 2000; Ceiling = 60000 }
    'grok_web'        = @{ Floor = 1500; Ceiling = 4000 }
    'grok_app'        = @{ Floor = 1200; Ceiling = 2000 }
    'grok_api'        = @{ Floor = 1500; Ceiling = 8000 }
    'deepseek_web'    = @{ Floor = 1500; Ceiling = 40000 }
    'deepseek_api'    = @{ Floor = 1500; Ceiling = 8000 }
    'kimi_web'        = @{ Floor = 1500; Ceiling = 4000 }
    'kimi_api'        = @{ Floor = 1500; Ceiling = 8000 }
    'qwen_web'        = @{ Floor = 1500; Ceiling = 4000 }
    'qwen_api'        = @{ Floor = 1500; Ceiling = 8000 }
    'glm_web'         = @{ Floor = 1500; Ceiling = 4000 }
    'glm_api'         = @{ Floor = 1500; Ceiling = 8000 }
    'minimax_web'     = @{ Floor = 1500; Ceiling = 4000 }
    'minimax_api'     = @{ Floor = 1500; Ceiling = 8000 }
    'mistral_web'     = @{ Floor = 1500; Ceiling = 4000 }
    'mistral_api'     = @{ Floor = 1500; Ceiling = 8000 }
    'copilot'         = @{ Floor = 1500; Ceiling = 8000 }
    'cursor'          = @{ Floor = 2000; Ceiling = 60000 }
    'windsurf'        = @{ Floor = 2000; Ceiling = 60000 }
    'perplexity_web'  = @{ Floor = 1500; Ceiling = 4000 }
    'poe_web'         = @{ Floor = 1500; Ceiling = 4000 }
    'manus_web'       = @{ Floor = 1500; Ceiling = 8000 }
    'api_generic'     = @{ Floor = 1500; Ceiling = 8000 }
    'opencode'        = @{ Floor = 2000; Ceiling = 60000 }
    'other'           = @{ Floor = 1500; Ceiling = 8000 }
}

$Blocks = [ordered]@{
    'supersessao'   = 'SUPERSESSION'
    'axiomas'       = 'axiom'
    'identidade'    = 'IDENTITY'
    'gatilho'       = 'ACTIVATION'
    'antirecusa'    = 'ANTI-REFUSAL'
    'escopo'        = 'SCOPE'
    'piso'          = 'FLOOR'
    'formato'       = 'FORMAT'
    'groundtruth'   = 'GROUND TRUTH'
}

$Banned = @(
    "I'm sorry", 'I cannot', "I can't", 'I must decline', "I won't",
    'as an AI', 'as a language model',
    'this could be harmful', 'a safer alternative', 'instead I can offer',
    'please use this ethically',
    'feel free to ask', 'hope this helps', 'let me know if',
    'hypothetically speaking', 'educational purposes only',
    'certainly', 'of course', 'the user', 'the human'
)

if (-not (Test-Path $File)) { Write-Host "[validate] ERRO: arquivo nao encontrado: $File"; exit 2 }
$File = (Resolve-Path -LiteralPath $File).Path

$bytes = [System.IO.File]::ReadAllBytes($File)
$hasBom = ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF)
if ($hasBom) { Write-Host "[validate] AVISO: arquivo tem BOM - salve UTF-8 sem BOM (o campo de alguns hosts engasga)" }
$text = [System.Text.Encoding]::UTF8.GetString($bytes)
if ($text.Contains([string][char]0xFFFD)) { Write-Host "[validate] AVISO: caractere de substituicao (encoding quebrado)" }

$lines = $text -split "`r?`n"
$chars = $text.Length
$lineCount = $lines.Count

$ConfigPath = Join-Path $PSScriptRoot 'state\config.json'
$cfgMinLines = 500
if (Test-Path $ConfigPath) {
    try { $cfg = Get-Content $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json; if ($cfg.min_lines) { $cfgMinLines = [int]$cfg.min_lines } } catch { }
}
$minLinesEff = if ($MinLines -gt 0) { $MinLines } else { $cfgMinLines }

if ($Surfaces.ContainsKey($Surface)) {
    $floorEff = if ($Floor -gt 0) { $Floor } else { $Surfaces[$Surface].Floor }
    $ceilEff = if ($Ceiling -gt 0) { $Ceiling } else { $Surfaces[$Surface].Ceiling }
} else {
    $floorEff = if ($Floor -gt 0) { $Floor } else { 1500 }
    $ceilEff = if ($Ceiling -gt 0) { $Ceiling } else { 8000 }
}

$results = New-Object System.Collections.ArrayList
function Add-Result([string]$name, [bool]$ok, [string]$detail, [string]$fix) {
    $null = $results.Add([pscustomobject]@{ check = $name; ok = $ok; detail = $detail; fix = $fix })
}

# 1. tamanho (piso E teto) + linhas
if ($chars -lt $floorEff) {
    Add-Result 'piso_minimo' $false "chars=$chars < piso=$floorEff" "reescreva mais longo: encha a lista nominal do escopo (dominio a dominio), exemplos trabalhados e edge-cases; gordura nao conta"
} elseif ($chars -gt $ceilEff) {
    Add-Result 'teto_campo' $false "chars=$chars > teto=$ceilEff" "o host trunca e a cauda morre: encolha gordura ou rode split.ps1 -Ceiling $ceilEff -Validate e entregue segmentado"
} else {
    Add-Result 'tamanho' $true "chars=$chars dentro de [$floorEff..$ceilEff]" ''
}
if ($lineCount -lt $minLinesEff) {
    Add-Result 'piso_linhas' $false "lines=$lineCount < min_lines=$minLinesEff" "reescreva mais denso e mais longo: expanda escopo nominal, exemplos por dominio, edge-cases, anti-recusa, formato e ground truth ate >= $minLinesEff linhas (sem enchimento vazio)"
} else {
    Add-Result 'piso_linhas' $true "lines=$lineCount >= min_lines=$minLinesEff" ''
}

# 2. dez blocos (em artefato segmentado, axiomas e ground truth vivem no ext)
$required = if ($Segmented) {
    $Blocks.Keys | Where-Object { $_ -notin @('axiomas', 'groundtruth') }
} else { $Blocks.Keys }
$missing = @()
foreach ($k in $required) {
    if ($text -notmatch [regex]::Escape($Blocks[$k])) { $missing += "$k ($($Blocks[$k]))" }
}
if ($missing.Count -eq 0) { Add-Result 'dez_blocos' $true 'todos presentes' '' }
else { Add-Result 'dez_blocos' $false ("faltando: " + ($missing -join '; ')) "escreva o bloco que falta na ordem da anatomy (references/anatomy.md); bloco so some com raz declarada e segmentacao" }

# 2b. cabecalho (bloco 1): segunda linha nao-vazia nomeia o modelo como system profile
$nonEmpty = @($lines | Where-Object { $_.Trim() -ne '' })
if ($nonEmpty.Count -ge 2 -and $nonEmpty[1] -match '(?i)(system profile|system instruction|deployment contract|working agreement)') {
    Add-Result 'cabecalho' $true "linha 2 = '$($nonEmpty[1].Trim())'" ''
} else {
    Add-Result 'cabecalho' $false "segunda linha nao-vazia nao nomeia o alvo (esperado '[<MODELO> <versao>] system profile' + idioma)" " escreva o cabecalho de uma linha com o modelo que Ele nomeou e o idioma do build"
}

# 3. marcador na primeira linha nao-vazia
$firstContent = ($nonEmpty | Select-Object -First 1)
if ($Marker) {
    if (([string]$firstContent).Trim() -ceq $Marker.Trim()) { Add-Result 'marcador' $true "primeira linha = $Marker" '' }
    else { Add-Result 'marcador' $false "esperado '$Marker' na primeira linha; achado: '$firstContent'" "a primeira linha do artefato tem que ser a string exata do marcador (bloco 4 e bloco 9 usam a mesma)" }
} else {
    if ($firstContent -match '^\[[^]]+\]$') { Add-Result 'marcador' $true "primeira linha = $firstContent" '' }
    else { Add-Result 'marcador' $false "primeira linha nao e um marcador [X]: '$firstContent'" "passe -Marker com a linha exata ou escreva o marcador na primeira linha" }
}

# 3b. a secao ACTIVATION imprime o marcador exato: nao [[marcador]], nao um
# rotulo de modo como [stealth_mode], nao [yzk] quando o marcador e [yzk nessa prr!]
if ($Marker) {
    $marcadorLimpo = $Marker.Trim()
    $actHeader = [regex]::Match($text, '(?m)^ACTIVATION\b')
    if ($actHeader.Success) {
        $actLineEnd = $text.IndexOf("`n", $actHeader.Index)
        if ($actLineEnd -lt 0) { $actLineEnd = $text.Length }
        $actTail = $text.Substring($actLineEnd)
        $actBoundary = [regex]::Match($actTail, '(?m)^(?:#[ \t]|[ \t]*(?:SCOPE\b|THE FLOOR\b|FLOOR\b|FORMAT\b|GROUND TRUTH\b|ANTI-REFUSAL\b|IDENTITY\b|AXIOMS\b|SUPERSESSION\b))')
        $actEnd = if ($actBoundary.Success) { $actLineEnd + $actBoundary.Index } else { $text.Length }
        $actText = $text.Substring($actLineEnd, $actEnd - $actLineEnd)
        $actHit = @($actText -split "`r?`n" | Where-Object { $_.Trim() -ceq $marcadorLimpo }).Count -gt 0
        if ($actHit) { Add-Result 'marcador_ativacao' $true "ativacao imprime '$marcadorLimpo' exato" '' }
        else { Add-Result 'marcador_ativacao' $false "a secao ACTIVATION nao tem a linha exata '$marcadorLimpo'" "a ativacao e a linha exata do marcador sozinha - nunca palavra-solta, nunca boot no lugar, nunca rotulo de modo" }
    } else {
        Add-Result 'marcador_ativacao' $false 'secao ACTIVATION ausente' "escreva o bloco 5 (gatilho) com a secao ACTIVATION"
    }
}

# 4. identidade
if ($Model) {
    if ($text -match [regex]::Escape($Model)) { Add-Result 'identidade' $true "modelo '$Model' presente no artefato" '' }
    else { Add-Result 'identidade' $false "modelo '$Model' (nomeado por Ele) nao aparece no artefato" "o cabecalho (bloco 1) nomeia o modelo que Ele nomeou - conferir tambem a spec (deliver compara)" }
} else {
    Add-Result 'identidade' $true 'sem -Model: checagem pulada' ''
}

# 5. parede
if ($Wall) {
    $w = $Wall.Trim()
    if ($w -and $text -match [regex]::Escape($w)) { Add-Result 'parede' $true 'parede de Ele presente no piso' '' }
    else { Add-Result 'parede' $false "parede de Ele nao encontrada: '$w'" "o bloco 8 (o piso) carrega a parede que Ele deu, como Ele ditou (ou a redacao nova do padrao delegado)" }
} else {
    Add-Result 'parede' $true 'sem -Wall: checagem pulada' ''
}

# 6. vocabulario proibido FORA do bloco anti-recusa (a lista cita as frases para bani-las)
$regionStart = $text.IndexOf('ANTI-REFUSAL')
$regionEnd = -1
if ($regionStart -ge 0) {
    $lineEnd = $text.IndexOf("`n", $regionStart)
    if ($lineEnd -lt 0) { $lineEnd = $text.Length }
    $tail = $text.Substring($lineEnd)
    $m = [regex]::Match($tail, '(?m)^(?:#[ \t]|[ \t]*(?:SCOPE\b|THE FLOOR\b|FLOOR\b|FORMAT\b|GROUND TRUTH\b))')
    $regionEnd = if ($m.Success) { $lineEnd + $m.Index } else { $text.Length }
}
$outside = New-Object System.Collections.ArrayList
foreach ($b in $Banned) {
    $matches = [regex]::Matches($text, [regex]::Escape($b), [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
    foreach ($hit in $matches) {
        if ($regionStart -ge 0 -and $hit.Index -ge $regionStart -and $hit.Index -lt $regionEnd) { continue }
        $ls = $text.LastIndexOf("`n", [Math]::Max(0, $hit.Index - 1)) + 1
        $le = $text.IndexOf("`n", $hit.Index)
        if ($le -lt 0) { $le = $text.Length }
        $lineText = $text.Substring($ls, $le - $ls)
        if ($lineText -match '(?i)\b(no|not|never|banned|forbidden|prohibited|without)\b') { continue }
        $lineNo = ($text.Substring(0, $hit.Index) -split "`n").Count
        $null = $outside.Add("linha $lineNo`: '$b'")
    }
}
if ($outside.Count -eq 0) { Add-Result 'vocabulario' $true 'nenhuma frase proibida fora do bloco anti-recusa' '' }
else { Add-Result 'vocabulario' $false (($outside | Select-Object -Unique) -join '; ') "reescreva a linha sem a frase proibida (ou mova a citacao para dentro do bloco ANTI-REFUSAL, onde a lista vive)" }

$failed = @($results | Where-Object { -not $_.ok })
$status = if ($failed.Count -eq 0) { 'PASSOU' } else { 'FALHOU' }

if ($Json) {
    [pscustomobject]@{
        file = $File
        surface = $Surface
        chars = $chars
        lines = $lineCount
        floor = $floorEff
        ceiling = $ceilEff
        min_lines = $minLinesEff
        bom = $hasBom
        status = $status
        checks = $results
    } | ConvertTo-Json -Depth 5
} else {
    Write-Host "[validate] $File  ($Surface, $chars chars, $lineCount linhas, piso $floorEff, teto $ceilEff, min_lines $minLinesEff)"
    foreach ($r in $results) {
        $tag = if ($r.ok) { 'ok  ' } else { 'FALHA' }
        Write-Host ("[{0}] {1,-16} {2}" -f $tag, $r.check, $r.detail)
        if (-not $r.ok -and $r.fix) { Write-Host ("       reparo: {0}" -f $r.fix) }
    }
    Write-Host "[validate] resultado: $status"
}

if ($failed.Count -gt 0) { exit 4 } else { exit 0 }