<#
.SYNOPSIS
 Verifica/instala REA (Reverse Engineer Anything) no contexto do usuario atual.
.DESCRIPTION
 Portável para distribuição. Nao usa caminhos hardcoded de outro usuario.
 Ordem: detecta instalacao existente -> (opcional) instala via npm/npx oficial -> fallback git clone no diretório escolhido.
#>
[CmdletBinding()]
param(
    [switch]$Install,
    [switch]$CheckOnly,
    [string]$InstallDir = (Join-Path $env:LOCALAPPDATA "rea"),
    [string]$Package = "rea-agents@latest"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Write-Status([bool]$Ok, [string]$Msg) {
    $tag = if ($Ok) { "[OK]  " } else { "[MISS]" }
    $color = if ($Ok) { "Green" } else { "Yellow" }
    Write-Host "$tag $Msg" -ForegroundColor $color
}

function Find-ReaRepo {
    $candidates = @(
        $InstallDir,
        (Join-Path $env:USERPROFILE "rea"),
        (Join-Path $env:USERPROFILE ".rea"),
        (Join-Path $env:LOCALAPPDATA "rea"),
        (Join-Path $env:USERPROFILE "tools\rea")
    ) | Where-Object { $_ -and ($_ -ne "") } | Select-Object -Unique

    foreach ($p in $candidates) {
        if (Test-Path (Join-Path $p "package.json")) {
            try {
                $pkg = Get-Content (Join-Path $p "package.json") -Raw | ConvertFrom-Json
                if ($pkg.name -eq "rea-agents" -or $pkg.name -eq "rea") { return $p }
            } catch { }
            return $p
        }
    }
    return $null
}

Write-Host "== REA bootstrap (usuario atual: $env:USERNAME) ==" -ForegroundColor Cyan

$hasNode = [bool](Get-Command node -ErrorAction SilentlyContinue)
$hasNpm = [bool](Get-Command npm -ErrorAction SilentlyContinue)
$hasGit = [bool](Get-Command git -ErrorAction SilentlyContinue)
$hasReaCmd = ([bool](Get-Command rea -ErrorAction SilentlyContinue)) -or ([bool](Get-Command rea-agents -ErrorAction SilentlyContinue))
$repo = Find-ReaRepo

$nodeVer = if ($hasNode) { (& node -v 2>$null) } else { "" }
$npmVer = if ($hasNpm) { (& npm -v 2>$null) } else { "" }

Write-Status $hasNode "Node.js $nodeVer"
Write-Status $hasNpm "npm $npmVer"
Write-Status $hasGit "git"
Write-Status $hasReaCmd "comando rea/rea-agents no PATH"
Write-Status ([bool]$repo) "repo REA local $(if($repo){"($repo)"}else{"(nao encontrado)"})"

if ($hasReaCmd -or $repo) {
    Write-Host "`nREA disponivel para o usuario atual. Nada a instalar." -ForegroundColor Green
    if ($repo) { Write-Host "Repo: $repo" -ForegroundColor DarkGray }
    exit 0
}

if ($CheckOnly) {
    Write-Host "`nREA ausente (CheckOnly). Nenhuma alteração feita." -ForegroundColor Yellow
    exit 1
}

if (-not $hasNode -or -not $hasNpm) {
    Write-Host "`nNode.js/npm nao encontrados para o usuario atual." -ForegroundColor Red
    Write-Host "Instale Node.js LTS: https://nodejs.org/" -ForegroundColor Yellow
    Write-Host "Depois execute novamente: powershell -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Install" -ForegroundColor Yellow
    exit 2
}

Write-Host "`nInstalando REA para o usuario atual (sem admin)..." -ForegroundColor Cyan

# 1) Oficial: setup via npx
try {
    Write-Host "Tentativa 1/2: npx -y $Package setup" -ForegroundColor DarkGray
    & npx -y $Package setup
    if ($LASTEXITCODE -eq 0) {
        Write-Host "REA instalado/configurado via npx ($Package)." -ForegroundColor Green
        exit 0
    }
    Write-Host "npx setup retornou código $LASTEXITCODE; tentando fallback..." -ForegroundColor Yellow
} catch {
    Write-Host "Falha no npx setup: $($_.Exception.Message)" -ForegroundColor Yellow
}

# 2) Fallback: clone + build no InstallDir do usuario atual
if (-not $hasGit) {
    Write-Host "git nao encontrado para fallback de clone." -ForegroundColor Red
    Write-Host "Instale manualmente: npx -y $Package setup" -ForegroundColor Yellow
    exit 3
}

try {
    $parent = Split-Path -Parent $InstallDir
    if ($parent -and -not (Test-Path $parent)) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }
    if (-not (Test-Path $InstallDir)) {
        Write-Host "Tentativa 2/2: git clone https://github.com/morluto/rea.git $InstallDir" -ForegroundColor DarkGray
        & git clone https://github.com/morluto/rea.git $InstallDir
        if ($LASTEXITCODE -ne 0) { throw "git clone falhou (código $LASTEXITCODE)" }
    }
    Push-Location $InstallDir
    try {
        & npm install
        if ($LASTEXITCODE -ne 0) { throw "npm install falhou (código $LASTEXITCODE)" }
        & npm run build
        if ($LASTEXITCODE -ne 0) { throw "npm run build falhou (código $LASTEXITCODE)" }
    } finally {
        Pop-Location
    }
    Write-Host "REA clonado e buildado em: $InstallDir" -ForegroundColor Green
    Write-Host "Use o CLI local conforme o README do repo ou registre o MCP no cliente." -ForegroundColor DarkGray
    exit 0
} catch {
    Write-Host "Falha no fallback: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Instalação manual: npx -y $Package setup" -ForegroundColor Yellow
    exit 4
}
