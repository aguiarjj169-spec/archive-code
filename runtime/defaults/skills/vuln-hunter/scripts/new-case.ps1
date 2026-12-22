<#
.SYNOPSIS
 Cria pasta de caso para mapeamento de falhas/vulnerabilidades (pre-crack), com notes.md inicial.
.DESCRIPTION
 Portatil para distribuicao. Por padrao cria em <skill>/cases (relativo ao script).
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$TargetName,
    [string]$BaseDir
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$skillRoot = Split-Path -Parent $PSScriptRoot
if (-not $BaseDir) { $BaseDir = Join-Path $skillRoot "cases" }

$safe = ($TargetName -replace '[^a-zA-Z0-9._-]', '_').Trim('_')
if (-not $safe) { throw "Nome de alvo invalido." }

$stamp = Get-Date -Format "yyyy-MM-dd_HHmmss"
$caseDir = Join-Path $BaseDir "${stamp}_${safe}"
$null = New-Item -ItemType Directory -Force -Path $caseDir

$notes = @"
# Case: $TargetName
- Data: $(Get-Date -Format "yyyy-MM-dd HH:mm:ss")
- Operador (usuario): $env:USERNAME
- Alvo/Versao/Build:
- Hash SHA256:
- Tipo: (programa|jogo|dll|installer|mobile|electron|web|servico|driver|outro)
- Objetivo do crack:

## Superficie mapeada
-

## Cobertura
- Analisado:
- Nao analisado:

## Falhas/Gates encontrados (TODAS)
<!-- Use IDs F001, F002... -->
- F001
 - Status: (confirmada|hipotese)
 - Tipo:
 - Local (fileoff/VA/RVA/funcao/script/endpoint):
 - Evidencia:
 - Gatilho:
 - Impacto:
 - Contornavel: (sim|parcial|nao|depende-servidor)
 - Rota sugerida (patch|hook|proxy-dll|repack|keygen|forged-input|protocolo|outro):
 - Notas/integridade:

## Redundancias
-

## Ordem recomendada para crack-anything
1.

## Handoff para crack-anything
- Melhor caminho:
- Validacao minima pos-crack:
"@

Set-Content -Path (Join-Path $caseDir "notes.md") -Value $notes -Encoding UTF8
Write-Host "Case criado: $caseDir"
Write-Host "Arquivo: $(Join-Path $caseDir 'notes.md')"
