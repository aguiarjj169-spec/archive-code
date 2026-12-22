# Tooling — REA + Essenciais de Crack

## REA (Reverse Engineer Anything)
REA é o MCP/CLI de engenharia reversa para binários, pacotes, JS/Electron, Android, firmware e evidência runtime.

## Bootstrap portatil (usuario atual)
Use o script da skill (nao hardcoded para outro usuario):
```powershell
# Checar
powershell -ExecutionPolicy Bypass -File .\scripts\ensure-rea.ps1 -CheckOnly

# Instalar/configurar para o usuario atual
powershell -ExecutionPolicy Bypass -File .\scripts\ensure-rea.ps1 -Install
```

O script detecta REA no PATH e em locais comuns do usuario atual (`%LOCALAPPDATA%\rea`, `%USERPROFILE%\rea`, etc.). Se faltar, tenta `npx -y rea-agents@latest setup` e depois fallback por `git clone` + build.

## Checagem manual
```powershell
# Comando
Get-Command rea -ErrorAction SilentlyContinue
Get-Command rea-agents -ErrorAction SilentlyContinue

# Node/npm
node -v
npm -v

# Repo local (exemplo genérico)
Test-Path "$env:LOCALAPPDATA\rea\package.json"
```

## Instalação manual oficial
```powershell
# Opção A (recomendada): setup oficial
npx -y rea-agents@latest setup

# Opção B: CLI global
npm install -g rea-agents

# Opção C: repo oficial no diretório do usuario atual
git clone https://github.com/morluto/rea.git "$env:LOCALAPPDATA\rea"
Set-Location "$env:LOCALAPPDATA\rea"
npm install
npm run build
```

## Uso rápido (CLI fallback)
```powershell
npx -y rea-agents@latest analyze-javascript-application "C:\caminho\app" --json
```

## Regras
- Preferir REA ja instalado no usuario atual antes de baixar de novo.
- Se MCP REA estiver conectado, usar direto (sem setup/doctor repetido).
- Nao hardcodar caminhos de outro usuario; usar `$env:USERPROFILE`, `$env:LOCALAPPDATA` ou parâmetro `-InstallDir`.

## Ferramentas complementares (crack/RE)
| Ferramenta | Uso | Checagem |
|---|---|---|
| Ghidra | estatica/decompile/headless | `Get-Command ghidraRun -ErrorAction SilentlyContinue` / pasta local do usuario |
| x64dbg | debug dinâmico | `Get-Command x64dbg -ErrorAction SilentlyContinue` |
| Frida | hook/runtime | `frida --version` |
| DIE | fingerprint/packer | `Get-Command diec -ErrorAction SilentlyContinue` |
| 7-Zip | extrair pacotes | `Get-Command 7z -ErrorAction SilentlyContinue` |
| Python | scripts de apoio | `python --version` |
| Node/npm | REA/tooling JS | `node -v; npm -v` |

## Fontes oficiais REA
- Repo: https://github.com/morluto/rea
- npm: https://www.npmjs.com/package/rea-agents
- Site: https://rea.tools/
