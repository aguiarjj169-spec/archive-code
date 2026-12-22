<#
.SYNOPSIS
 Cria pasta de caso para o CRACKER SKW, com notes.md inicial (interrogatorio + analise).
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

## Interrogatorio
- Voce sabe alguma coisa do sistema/programa? (sim/nao):
- Se sim, o que sabe (tipo/protecao/versao/erro/objetivo):
- Alvo (caminho/arquivo/URL/nome):
- O que quer fazer (crackear/destravar/remover trial/RE/outro):
- Pistas extras (erro/screenshot/hash/versao/DLL-EXE/login-serial-trial):

## Alvo
- Nome/Versao/Build:
- Hash SHA256:
- Tipo: (exe|dll|dotnet|java|electron|apk|script|outro)
- Arquivos principais:

## Protecao detectada
- Protecao: (Themida|VMProtect|ASProtect|Enigma|Denuvo|custom|nenhuma|desconhecida)
- Evidencia:
- Confianca: (alta|media|baixa)

## Engenharia reversa
- Entry/fluxo:
- Gates/checks encontrados:
- Pontos de decisao (offset/VA/RVA/script):

## Plano
- Rota escolhida:
- Riscos (integridade/anti-debug/remoto):

## Execucao
- Mudancas aplicadas:
- Bytes originais:

## Validacao
- Copia limpa:
- Gate passou:
- Feature downstream:
- Restart/save/load:

## Aprendizado
- O que funcionou:
- O que falhou:
- Padrao reutilizavel:
- Nivel sugerido apos caso:
"@

Set-Content -Path (Join-Path $caseDir "notes.md") -Value $notes -Encoding UTF8
Write-Host "Case criado: $caseDir"
Write-Host "Arquivo: $(Join-Path $caseDir 'notes.md')"
