# Tooling — REA + Essenciais (CRACKER SKW)

## REA (Reverse Engineer Anything)
Usar REA para analise estatica/runtime de binarios, pacotes, JS/Electron, Android, firmware e evidencias.

## Bootstrap portatil (usuario atual)
```powershell
# Checar
powershell -ExecutionPolicy Bypass -File .\scripts\ensure-rea.ps1 -CheckOnly

# Instalar/configurar para o usuario atual
powershell -ExecutionPolicy Bypass -File .\scripts\ensure-rea.ps1 -Install

# Instalar em diretorio customizado
powershell -ExecutionPolicy Bypass -File .\scripts\ensure-rea.ps1 -Install -InstallDir "C:\tools\rea"
```

## Ferramentas essenciais para crack/RE
| Ferramenta | Uso | Checagem |
|---|---|---|
| Ghidra | decompile/estatica | `Get-Command ghidraRun -ErrorAction SilentlyContinue` |
| x64dbg | debug dinamico | `Get-Command x64dbg -ErrorAction SilentlyContinue` |
| Frida | hook/runtime | `frida --version` |
| DIE | detectar packer/protecao | `Get-Command diec -ErrorAction SilentlyContinue` |
| 7-Zip | extrair pacotes | `Get-Command 7z -ErrorAction SilentlyContinue` |
| dnSpy/ILSpy | .NET | conforme instalacao |
| apktool/jadx | Android | conforme instalacao |
| Python/Node | scripts | `python --version; node -v` |

## Fontes oficiais REA
- Repo: https://github.com/morluto/rea
- npm: https://www.npmjs.com/package/rea-agents
- Site: https://rea.tools/
