# Tooling — REA + Essenciais (Vuln/Crack)

## REA (Reverse Engineer Anything)
REA e o MCP/CLI de engenharia reversa para binarios, pacotes, JS/Electron, Android, firmware e evidencia runtime.

## Bootstrap portatil (usuario atual)
```powershell
# Checar
powershell -ExecutionPolicy Bypass -File .\scripts\ensure-rea.ps1 -CheckOnly

# Instalar/configurar para o usuario atual
powershell -ExecutionPolicy Bypass -File .\scripts\ensure-rea.ps1 -Install

# Instalar em diretorio customizado
powershell -ExecutionPolicy Bypass -File .\scripts\ensure-rea.ps1 -Install -InstallDir "C:\tools\rea"
```

O script detecta REA no PATH e em locais comuns do usuario atual (`%LOCALAPPDATA%\rea`, `%USERPROFILE%\rea`, etc.). Se faltar, tenta `npx -y rea-agents@latest setup` e depois fallback por `git clone` + build.

## Instalacao manual oficial
```powershell
npx -y rea-agents@latest setup
# ou
npm install -g rea-agents
# ou
git clone https://github.com/morluto/rea.git "$env:LOCALAPPDATA\rea"
Set-Location "$env:LOCALAPPDATA\rea"
npm install
npm run build
```

## Ferramentas complementares
| Ferramenta | Uso | Checagem |
|---|---|---|
| Ghidra | estatica/decompile | `Get-Command ghidraRun -ErrorAction SilentlyContinue` |
| x64dbg/WinDbg | debug dinamico | `Get-Command x64dbg -ErrorAction SilentlyContinue` |
| Frida | hook/runtime | `frida --version` |
| DIE | packer/assinatura | `Get-Command diec -ErrorAction SilentlyContinue` |
| 7-Zip | extrair pacotes | `Get-Command 7z -ErrorAction SilentlyContinue` |
| Python/Node | scripts/automacao | `python --version; node -v` |

## Fontes oficiais REA
- Repo: https://github.com/morluto/rea
- npm: https://www.npmjs.com/package/rea-agents
- Site: https://rea.tools/
