<#
.SYNOPSIS
 Cria pasta de caso para auditoria/correcao de seguranca, com notes.md inicial.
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
- Alvo/Versao/Contexto:
- Escopo:

## Achados
<!-- V001, V002... -->
- V001
 - Severidade: (critica|alta|media|baixa)
 - Status: (confirmada|hipotese|corrigida|pendente)
 - Local:
 - Evidencia:
 - Impacto:
 - Correcao aplicada/recomendada:
 - Validacao:

## Resumo
- Confirmadas:
- Corrigidas:
- Pendentes:
- Risco residual:

## Proximos passos
-
"@

Set-Content -Path (Join-Path $caseDir "notes.md") -Value $notes -Encoding UTF8
Write-Host "Case criado: $caseDir"
Write-Host "Arquivo: $(Join-Path $caseDir 'notes.md')"
