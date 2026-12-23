<#
 CRACKER SKW MCP - Instalador simples (console)
#>
[CmdletBinding()]
param(
 [string]$ProjectRoot
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if (-not $ProjectRoot) {
 $ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
} else {
 $ProjectRoot = $ProjectRoot.Trim().Trim('"')
 $ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
}

function Get-Clients {
 return @(
    @{ Key="Claude";      Name="Claude Desktop";       Selected=$true  },
    @{ Key="OpenCode";    Name="OpenCode";             Selected=$true  },
    @{ Key="Codex";       Name="Codex";                Selected=$true  },
    @{ Key="Antigravity"; Name="Antigravity (Gemini)"; Selected=$true  },
    @{ Key="Windsurf";    Name="Windsurf";             Selected=$false },
    @{ Key="Cursor";      Name="Cursor";               Selected=$false }
 )
}

function Show-Menu($clients) {
 $sel = @($clients | Where-Object { $_.Selected }).Count
 $nodeVer = "NAO ENCONTRADO"
 try { $nodeVer = (& node -v 2>$null) } catch {}
 Write-Host ""
 Write-Host "============================================================"
 Write-Host "  SKW CRACKER V2 - MCP (Instalador rapido)  // v2.6"
 Write-Host "============================================================"
 Write-Host ""
 Write-Host "Usuario    : $env:USERDOMAIN\$env:USERNAME"
 Write-Host "Computador : $env:COMPUTERNAME"
 Write-Host "Perfil     : $env:USERPROFILE"
 Write-Host "Node       : $nodeVer"
 Write-Host "Projeto    : $ProjectRoot"
 Write-Host ("Selecionados: {0}/{1}" -f $sel, $clients.Count)
 Write-Host ""
 Write-Host "Escolha onde registrar o MCP:"
 Write-Host ""
 for ($i = 0; $i -lt $clients.Count; $i++) {
    $n = $i + 1
    $mark = if ($clients[$i].Selected) { "[X]" } else { "[ ]" }
    Write-Host ("  {0} {1}  {2}" -f $mark, $n, $clients[$i].Name)
 }
 Write-Host ""
 Write-Host " A = selecionar todos"
 Write-Host " N = limpar selecao"
 Write-Host " I = instalar/registrar"
 Write-Host " Q = sair"
 Write-Host ""
}

function Run-Install($clients) {
 $selected = @($clients | Where-Object { $_.Selected } | ForEach-Object { $_.Key })
 if ($selected.Count -eq 0) {
    Write-Host "Nenhum cliente selecionado."
    return 1
 }

 $distEntry = Join-Path $ProjectRoot "dist\index.js"
 $nodeModules = Join-Path $ProjectRoot "node_modules"
 $installScript = Join-Path $PSScriptRoot "install.ps1"
 $npm = (Get-Command npm.cmd -ErrorAction SilentlyContinue | Select-Object -First 1).Source
 if (-not $npm) { $npm = "npm.cmd" }

 if (-not (Test-Path -LiteralPath $nodeModules)) {
    Write-Host ""
    Write-Host "node_modules nao encontrado. Rodando npm install..."
    $p0 = Start-Process -FilePath $npm -ArgumentList "install" -WorkingDirectory $ProjectRoot -NoNewWindow -Wait -PassThru
    if ($p0.ExitCode -ne 0) { Write-Host "Falha no npm install."; return 1 }
 }

 if (-not (Test-Path -LiteralPath $distEntry)) {
    Write-Host ""
    Write-Host "Build nao encontrado. Rodando npm run build..."
    $p2 = Start-Process -FilePath $npm -ArgumentList "run","build" -WorkingDirectory $ProjectRoot -NoNewWindow -Wait -PassThru
    if ($p2.ExitCode -ne 0) { Write-Host "Falha no build."; return 1 }
 }

 Write-Host ""
 Write-Host "Instalando em: $($selected -join ', ')"
 Write-Host ""

 & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $installScript -ProjectRoot $ProjectRoot -Clients $selected
 $code = $LASTEXITCODE

 Write-Host ""
 if ($code -eq 0) {
    Write-Host "Concluido. Reinicie o(s) cliente(s) para carregar o MCP."
    Write-Host "Teste rapido: pede 'crackeia esse programa' e o SKW entra sozinho, porra."
 } else {
    Write-Host "Instalacao terminou com erros (exit $code)."
 }
 return $code
}

$clients = Get-Clients
while ($true) {
 Show-Menu $clients
 $inputRaw = Read-Host "Digite uma opcao (1-6 / A / N / I / Q)"
 $cmd = ([string]$inputRaw).Trim().ToUpper()

 if ($cmd -eq "Q") {
    Write-Host "Saindo."
    break
 }
 elseif ($cmd -eq "A") {
    foreach ($c in $clients) { $c.Selected = $true }
 }
 elseif ($cmd -eq "N") {
    foreach ($c in $clients) { $c.Selected = $false }
 }
 elseif ($cmd -eq "I") {
    $code = Run-Install $clients
    Write-Host ""
    Read-Host "Pressione Enter para continuar"
    exit $code
 }
 elseif ($cmd -match '^\d+$') {
    $idx = [int]$cmd - 1
    if ($idx -ge 0 -and $idx -lt $clients.Count) {
      $clients[$idx].Selected = -not $clients[$idx].Selected
    } else {
      Write-Host "Opcao invalida."
    }
 }
 else {
    Write-Host "Opcao invalida."
 }
}

