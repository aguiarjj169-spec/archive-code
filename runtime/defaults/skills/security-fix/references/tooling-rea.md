# Tooling — REA + Essenciais (Security)

## REA (Reverse Engineer Anything)
Usar REA quando o alvo de seguranca envolver binario, pacote, firmware, APK/IPA, Electron/JS empacotado ou artefato que precise de RE.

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

## Ferramentas uteis
| Ferramenta | Uso | Checagem |
|---|---|---|
| rg/git/grep | busca de padroes | `rg --version` |
| Node/Python | scripts e SAST leve | `node -v; python --version` |
| npm/pip audit | dependencias | `npm audit --help` |
| Ghidra/REA | binarios | `Get-Command ghidraRun -ErrorAction SilentlyContinue` |
| Frida | runtime | `frida --version` |

## Fontes oficiais REA
- Repo: https://github.com/morluto/rea
- npm: https://www.npmjs.com/package/rea-agents
- Site: https://rea.tools/
