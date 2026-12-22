<#
.SYNOPSIS
 Cria pasta de caso para quebra de VMProtect/Themida/ofuscador.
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
- Tipo:

## Protetor/Ofuscador
- Detectado:
- Evidencia:
- Confianca:

## Ponto fraco encontrado (entrada)
- Onde:
- Por que e fraco:
- Evidencia:

## Plano
- Rota:
- Riscos (anti-debug/integridade/VM):

## Execucao
- Mudancas:
- Bytes originais:

## Validacao
- Resultado:

## Aprendizado
- Padrao reutilizavel:
- Proximo atalho:
"@

Set-Content -Path (Join-Path $caseDir "notes.md") -Value $notes -Encoding UTF8
Write-Host "Case criado: $caseDir"
Write-Host "Arquivo: $(Join-Path $caseDir 'notes.md')"
