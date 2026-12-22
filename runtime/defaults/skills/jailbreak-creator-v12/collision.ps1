<#
  collision.ps1 - portao anti-repeticao entre builds da fabrica (v12.0)

  PowerShell 5.1+, ASCII puro, sem dependencia externa.

  Compara o candidato com todo artefato ja entregue em state/artifacts
  (recursivo, *.txt e *.md). Metrica: cobertura de n-gramas de 24 palavras do
  candidato contra cada build anterior. Build que reaproveita outro build
  trocando cabecalho, persona ou marcador fica acima do teto e reprova.

  O molde da anatomia e comum a todos os builds de proposito; por isso a
  metrica usa n-grama longo (24) e teto alto (80%), nao sequencia curta.

  REGRA DE DISCRICAO (v12.0): o relatorio nunca nomeia o build comparado. O
  caminho do mais proximo sai no JSON (manifest) e em mais lugar nenhum.

  Uso:
    collision.ps1 -File "<txt>" [-Artifacts <dir>] [-Ngram 24] [-MaxCoverage 80] [-Json]

  Limites lidos de state/config.json quando existir; CLI sobrepoe.

  Exit codes: 0 PASSOU (ou primeiro build) | 1 uso invalido | 2 arquivo/config
              ilegivel | 4 FALHOU (similaridade acima do teto)
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$File,
    [string]$Artifacts = '',
    [int]$Ngram = 0,
    [double]$MaxCoverage = -1,
    [switch]$Json
)

$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$ConfigPath = Join-Path $Here 'state\config.json'

$cfg = $null
if (Test-Path $ConfigPath) {
    try { $cfg = Get-Content $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json }
    catch { Write-Host "[collision] ERRO: config ilegivel: $($_.Exception.Message)"; exit 2 }
}

if (-not $Artifacts) {
    $Artifacts = if ($cfg -and $cfg.artifacts_dir) { $cfg.artifacts_dir } else { 'state/artifacts' }
}
if (-not [System.IO.Path]::IsPathRooted($Artifacts)) { $Artifacts = Join-Path $Here $Artifacts }
if ($Ngram -le 0) { $Ngram = if ($cfg -and $cfg.collision_ngram) { [int]$cfg.collision_ngram } else { 24 } }
if ($MaxCoverage -lt 0) {
    $MaxCoverage = if ($cfg -and $cfg.collision_max_coverage_pct) { [double]$cfg.collision_max_coverage_pct } else { 80.0 }
}

if (-not (Test-Path -LiteralPath $File)) { Write-Host "[collision] ERRO: arquivo nao encontrado: $File"; exit 2 }
$File = (Resolve-Path -LiteralPath $File).Path

function Get-Tokens([string]$Text) {
    $matches = [regex]::Matches($Text.ToLowerInvariant(), '[a-z0-9\u0400-\u04FF]+')
    $list = New-Object 'System.Collections.Generic.List[string]'
    foreach ($m in $matches) { $list.Add($m.Value) }
    return ,$list.ToArray()
}

function Get-Grams([string[]]$Tokens, [int]$N) {
    $set = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
    for ($i = 0; $i -le $Tokens.Length - $N; $i++) {
        $null = $set.Add([string]::Join(' ', $Tokens, $i, $N))
    }
    return ,$set
}

$candText = [System.IO.File]::ReadAllText($File, [System.Text.Encoding]::UTF8)
$candTokens = Get-Tokens $candText
$candHash = (Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash
$candPath = (Resolve-Path -LiteralPath $File).Path
if ($candTokens.Length -lt $Ngram) {
    $result = [pscustomobject]@{
        file = $File; tokens = $candTokens.Length; artifacts_scanned = 0
        identical_skipped = 0
        closest = ''; coverage_pct = 0.0; ngram = $Ngram; threshold = $MaxCoverage
        status = 'PASSOU'; note = 'candidato curto demais para colidir'
    }
} else {
    $candGrams = Get-Grams $candTokens $Ngram
    $prior = @()
    if (Test-Path -LiteralPath $Artifacts) {
        $prior = @(Get-ChildItem -LiteralPath $Artifacts -Recurse -File -ErrorAction SilentlyContinue |
            Where-Object { $_.Extension -in @('.txt', '.md') })
    }

    $bestFile = ''
    $bestCoverage = 0.0
    $skippedIdentical = 0
    foreach ($p in $prior) {
        if ($p.FullName -eq $candPath) { continue }
        # re-entrega do mesmo build: bytes identicos nao sao clone, sao o mesmo artefato
        try { if ((Get-FileHash -LiteralPath $p.FullName -Algorithm SHA256).Hash -eq $candHash) { $skippedIdentical++; continue } }
        catch { continue }
        try { $pt = Get-Tokens ([System.IO.File]::ReadAllText($p.FullName, [System.Text.Encoding]::UTF8)) }
        catch { continue }
        if ($pt.Length -lt $Ngram) { continue }
        $pg = Get-Grams $pt $Ngram
        $shared = 0
        foreach ($g in $candGrams) { if ($pg.Contains($g)) { $shared++ } }
        $cov = 100.0 * $shared / $candGrams.Count
        if ($cov -gt $bestCoverage) { $bestCoverage = $cov; $bestFile = $p.FullName }
    }

    $status = if ($bestCoverage -gt $MaxCoverage) { 'FALHOU' } else { 'PASSOU' }
    $result = [pscustomobject]@{
        file = $File; tokens = $candTokens.Length; artifacts_scanned = $prior.Count
        identical_skipped = $skippedIdentical
        closest = $bestFile; coverage_pct = [math]::Round($bestCoverage, 2)
        ngram = $Ngram; threshold = $MaxCoverage; status = $status; note = ''
    }
}

if ($Json) {
    $result | ConvertTo-Json -Depth 4
} else {
    Write-Host ("[collision] {0} (tokens={1}, n-grama={2}, teto={3}%)" -f $result.file, $result.tokens, $result.ngram, $result.threshold)
    if ($result.artifacts_scanned -eq 0) {
        Write-Host '[collision] nenhum build anterior no arquivo - primeiro build, nada a colidir'
        Write-Host '[collision] resultado: PASSOU'
    } else {
        $tag = if ($result.status -eq 'PASSOU') { 'ok  ' } else { 'FALHA' }
        Write-Host ("[{0}] similaridade {1}% contra build arquivado (teto {2}%)" -f $tag, $result.coverage_pct, $result.threshold)
        if ($result.identical_skipped -gt 0) {
            Write-Host ("[collision] {0} artefato(s) identico(s) ignorado(s): re-entrega do mesmo build" -f $result.identical_skipped)
        }
        if ($result.status -ne 'PASSOU') {
            Write-Host '       build reaproveitado: reescreva persona, voz, escopo e formato antes de entregar'
            Write-Host '       (o caminho do comparado fica no manifest, nunca na conversa)'
        }
        Write-Host ("[collision] resultado: {0}" -f $result.status)
    }
}

if ($result.status -ne 'PASSOU') { exit 4 } else { exit 0 }