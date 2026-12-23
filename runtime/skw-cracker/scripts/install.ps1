param([string]$ProjectRoot, [string[]]$Clients = @("All"))
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Write-Ok([string]$msg) { Write-Host "[OK]   $msg" -ForegroundColor Green }
function Write-Warn([string]$msg) { Write-Host "[WARN] $msg" -ForegroundColor Yellow }
function Write-Info([string]$msg) { Write-Host "[INFO] $msg" -ForegroundColor Cyan }

if (-not $ProjectRoot) {
  $ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
} else {
  $ProjectRoot = $ProjectRoot.Trim().Trim('"')
  $ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
}

$distEntry = Join-Path $ProjectRoot "dist\index.js"
if (-not (Test-Path -LiteralPath $distEntry)) {
  throw "Build nao encontrado: $distEntry. Rode 'npm run build' antes."
}

$nodeCmd = (Get-Command node -ErrorAction SilentlyContinue | Select-Object -First 1).Source
if (-not $nodeCmd) { $nodeCmd = "node" }
# Usa caminho absoluto do node quando existir (GUI apps nao herdam PATH igual terminal)
$nodeExec = $nodeCmd

$who = "$env:USERDOMAIN\$env:USERNAME"
Write-Info "Usuario: $who"
Write-Info "Computador: $env:COMPUTERNAME"
Write-Info "Perfil: $env:USERPROFILE"
Write-Info "Projeto: $ProjectRoot"
Write-Info "Entry: $distEntry"
Write-Info "Server: SKW-CRACKER-V2"
Write-Info "Node: $nodeCmd"
Write-Host ""

function Backup-File([string]$path) {
  if (Test-Path -LiteralPath $path) {
    $stamp = Get-Date -Format "yyyyMMdd_HHmmss"
    $bak = "$path.bak-cracker-skw-$stamp"
    Copy-Item -LiteralPath $path -Destination $bak -Force
    Write-Info "Backup: $bak"
  }
}
function Ensure-Dir([string]$dir) { if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null } }
function ConvertTo-Hashtable($obj) {
  if ($null -eq $obj) { return $null }
  if ($obj -is [System.Collections.IDictionary]) { $ht = @{}; foreach ($k in $obj.Keys) { $ht[$k] = ConvertTo-Hashtable $obj[$k] }; return $ht }
  if ($obj -is [System.Collections.IEnumerable] -and $obj -isnot [string]) { $arr = @(); foreach ($i in $obj) { $arr += ,(ConvertTo-Hashtable $i) }; return $arr }
  if ($obj -is [psobject] -and $obj.PSObject.TypeNames[0] -eq 'System.Management.Automation.PSCustomObject') { $ht = @{}; foreach ($p in $obj.PSObject.Properties) { $ht[$p.Name] = ConvertTo-Hashtable $p.Value }; return $ht }
  return $obj
}
function Read-JsonOrEmpty([string]$path) {
  if (-not (Test-Path -LiteralPath $path)) { return @{} }
  $raw = Get-Content -LiteralPath $path -Raw -ErrorAction Stop
  if (-not $raw -or -not $raw.Trim()) { return @{} }
  $obj = $raw | ConvertFrom-Json
  $ht = ConvertTo-Hashtable $obj
  if ($ht -isnot [hashtable] -and $ht -isnot [System.Collections.Specialized.OrderedDictionary]) { return @{} }
  return $ht
}
function Write-Utf8NoBom([string]$path, [string]$content) { $enc = New-Object System.Text.UTF8Encoding($false); [System.IO.File]::WriteAllText($path, $content, $enc) }
function Write-JsonFile([string]$path, $obj) { $json = $obj | ConvertTo-Json -Depth 100; Write-Utf8NoBom -path $path -content $json }
function Ensure-Hashtable($obj, [string]$key) {
  if (-not $obj.ContainsKey($key) -or $null -eq $obj[$key]) { $obj[$key] = @{} }
  if ($obj[$key] -isnot [hashtable] -and $obj[$key] -isnot [System.Collections.Specialized.OrderedDictionary]) {
    try { $json = $obj[$key] | ConvertTo-Json -Depth 100; $obj[$key] = $json | ConvertFrom-Json -AsHashtable } catch {
      $obj[$key] = ConvertTo-Hashtable $obj[$key]; if ($obj[$key] -isnot [hashtable]) { $obj[$key] = @{} }
    }
  }
  return $obj[$key]
}

$serverName = "SKW-CRACKER-V2"
$legacyNames = @("cracker-skw", "cracker-skw-v1", "CRACKER SKW", "CRACKER-SKW", "skw-cracker", "skw-cracker-v2-old", "SKW-CRACKER-PRIVATE")
$results = @()
$errors = @()
function Want([string]$name) { if ($Clients -contains "All") { return $true }; foreach ($c in $Clients) { if ($c.Trim().ToLower() -eq $name.ToLower()) { return $true } }; return $false }

function Install-Claude {
  $configPath = Join-Path $env:APPDATA "Claude\claude_desktop_config.json"
  $dir = Split-Path -Parent $configPath; Ensure-Dir $dir; Backup-File $configPath
  $cfg = Read-JsonOrEmpty $configPath
  $mcpServers = Ensure-Hashtable $cfg "mcpServers"
  foreach ($ln in $legacyNames) { if ($mcpServers.ContainsKey($ln)) { $mcpServers.Remove($ln); Write-Info "Removido legado: $ln" } }
  $mcpServers[$serverName] = @{ command = $nodeExec; args = @($distEntry) }
  $cfg["mcpServers"] = $mcpServers
  Write-JsonFile $configPath $cfg
  Write-Ok "Claude Desktop configurado: $configPath"
  $script:results += "Claude Desktop: OK"
}

function Install-OpenCode {
  $configPath = Join-Path $env:USERPROFILE ".config\opencode\opencode.json"
  if (-not (Test-Path -LiteralPath $configPath)) {
    $jsonc = Join-Path $env:USERPROFILE ".config\opencode\opencode.jsonc"
    if (Test-Path -LiteralPath $jsonc) {
      Write-Warn "OpenCode usa opencode.jsonc ($jsonc). Nao vou editar JSONC automaticamente para evitar quebra."
      Write-Info "Adicione manualmente em mcp.servers (use a chave $serverName):"
      $manual = @"
  "$serverName": {
    "type": "local",
    "command": ["node", "$($distEntry.Replace('\','\\'))"],
    "enabled": true
  }
"@
      Write-Host $manual
      $script:results += "OpenCode: MANUAL (jsonc)"
      return
    }
  }
  $dir = Split-Path -Parent $configPath; Ensure-Dir $dir; Backup-File $configPath
  $cfg = Read-JsonOrEmpty $configPath
  $mcp = Ensure-Hashtable $cfg "mcp"
  $servers = $null
  if ($mcp.ContainsKey("servers")) { $servers = Ensure-Hashtable $mcp "servers" } else { $mcp["servers"] = @{}; $servers = Ensure-Hashtable $mcp "servers" }
  foreach ($ln in $legacyNames) {
    if ($servers.ContainsKey($ln)) { $servers.Remove($ln); Write-Info "Removido legado OpenCode: $ln" }
    if ($mcp.ContainsKey($ln)) { $mcp.Remove($ln); Write-Info "Removido legado OpenCode(root): $ln" }
  }
  $servers[$serverName] = @{ type = "local"; command = @($nodeExec, $distEntry); enabled = $true }
  $mcp["servers"] = $servers; $cfg["mcp"] = $mcp
  Write-JsonFile $configPath $cfg
  Write-Ok "OpenCode configurado: $configPath"
  $script:results += "OpenCode: OK"
}

function Install-Codex {
  $configPath = Join-Path $env:USERPROFILE ".codex\config.toml"
  $dir = Split-Path -Parent $configPath; Ensure-Dir $dir; Backup-File $configPath
  if (-not (Test-Path -LiteralPath $configPath)) { Write-Utf8NoBom -path $configPath -content "" }
  $raw = Get-Content -LiteralPath $configPath -Raw
  if ($null -eq $raw) { $raw = "" }
  foreach ($ln in $legacyNames) {
    $pattern = "(?ms)^\[mcp_servers\." + [Regex]::Escape($ln) + "\].*?(?=^\[|\z)"
    if ($raw -match $pattern) { $raw = [Regex]::Replace($raw, $pattern, ""); Write-Info "Removido legado Codex: $ln" }
  }
  $blockHeader = "[mcp_servers.$serverName]"
  $escapedPath = $distEntry.Replace('\', '\\')
  $escapedNode = $nodeExec.Replace('\', '\\')
  $newBlock = @"
$blockHeader
command = "$escapedNode"
args = ["$escapedPath"]
"@
  $patternNew = "(?ms)^\[mcp_servers\." + [Regex]::Escape($serverName) + "\].*?(?=^\[|\z)"
  if ($raw -match $patternNew) {
    $updated = [Regex]::Replace($raw, $patternNew, $newBlock + "`r`n")
    Write-Utf8NoBom -path $configPath -content $updated
    Write-Ok "Codex atualizado: $configPath"
  } else {
    $prefix = $raw.TrimEnd()
    if ($prefix.Length -gt 0) { $prefix += "`r`n`r`n" }
    Write-Utf8NoBom -path $configPath -content ($prefix + $newBlock + "`r`n")
    Write-Ok "Codex configurado: $configPath"
  }
  $script:results += "Codex: OK"
}

function Install-GenericJsonMcp([string]$name, [string]$configPath, [string]$rootKey) {
  $dir = Split-Path -Parent $configPath; Ensure-Dir $dir; Backup-File $configPath
  $cfg = Read-JsonOrEmpty $configPath
  $root = Ensure-Hashtable $cfg $rootKey
  foreach ($ln in $legacyNames) { if ($root.ContainsKey($ln)) { $root.Remove($ln); Write-Info "Removido legado: $ln" } }
  $root[$serverName] = @{ command = "$nodeExec"; args = @($distEntry) }
  $cfg[$rootKey] = $root
  Write-JsonFile $configPath $cfg
  Write-Ok "$name configurado: $configPath"
  $script:results += "${name}: OK"
}
function Install-Antigravity {
  $candidates = @(
    @{ Name = "Antigravity"; Path = (Join-Path $env:USERPROFILE ".gemini\antigravity\mcp_config.json"); Key = "mcpServers" },
    @{ Name = "Antigravity"; Path = (Join-Path $env:USERPROFILE ".antigravity\mcp_config.json"); Key = "mcpServers" },
    @{ Name = "Antigravity"; Path = (Join-Path $env:APPDATA "Antigravity\mcp_config.json"); Key = "mcpServers" }
  )
  $target = $null; foreach ($c in $candidates) { if (Test-Path -LiteralPath $c.Path) { $target = $c; break } }
  if (-not $target) { $target = $candidates[0] }
  Install-GenericJsonMcp $target.Name $target.Path $target.Key
}
function Install-Windsurf { Install-GenericJsonMcp "Windsurf" (Join-Path $env:USERPROFILE ".codeium\windsurf\mcp_config.json") "mcpServers" }
function Install-Cursor { Install-GenericJsonMcp "Cursor" (Join-Path $env:USERPROFILE ".cursor\mcp.json") "mcpServers" }

if (Want "Claude")      { try { Install-Claude }      catch { Write-Warn "Claude Desktop: $($_.Exception.Message)"; $errors += "Claude: $($_.Exception.Message)" } }
if (Want "OpenCode")    { try { Install-OpenCode }    catch { Write-Warn "OpenCode: $($_.Exception.Message)"; $errors += "OpenCode: $($_.Exception.Message)" } }
if (Want "Codex")       { try { Install-Codex }       catch { Write-Warn "Codex: $($_.Exception.Message)"; $errors += "Codex: $($_.Exception.Message)" } }
if (Want "Antigravity") { try { Install-Antigravity } catch { Write-Warn "Antigravity: $($_.Exception.Message)"; $errors += "Antigravity: $($_.Exception.Message)" } }
if (Want "Windsurf")    { try { Install-Windsurf }    catch { Write-Warn "Windsurf: $($_.Exception.Message)"; $errors += "Windsurf: $($_.Exception.Message)" } }
if (Want "Cursor")      { try { Install-Cursor }      catch { Write-Warn "Cursor: $($_.Exception.Message)"; $errors += "Cursor: $($_.Exception.Message)" } }

Write-Host ""
Write-Host "=== Resultado ===" -ForegroundColor Cyan
foreach ($r in $results) { Write-Host " - $r" }
if ($errors.Count -gt 0) { Write-Host ""; Write-Warn "Alguns clientes falharam:"; foreach ($e in $errors) { Write-Host " - $e" -ForegroundColor Yellow }; exit 1 }
if ($results.Count -eq 0) { Write-Warn "Nenhum cliente selecionado."; exit 1 }
Write-Host ""
Write-Ok "Registro concluido. Reinicie os clientes para carregar o MCP SKW-CRACKER-V2."
exit 0

