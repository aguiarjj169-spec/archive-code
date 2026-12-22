# Tooling — REA + MTA

## REA
Usar REA para analisar `netc.dll`, cliente MTA/GTA, strings, xrefs, imports, funcoes de AC e hooks.

## Bootstrap portatil (usuario atual)
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\ensure-rea.ps1 -CheckOnly
powershell -ExecutionPolicy Bypass -File .\scripts\ensure-rea.ps1 -Install
```

## Ferramentas uteis
| Ferramenta | Uso |
|---|---|
| Ghidra/IDA/REA | RE de netc.dll e cliente |
| x64dbg | debug/hook/trace |
| Cheat Engine | pointer scan/validacao rapida |
| MinHook/Detours | hooks internos |
| ImGui + D3D9 | overlay/menu |
| Process Hacker | handles/modulos/servicos |
| Wireshark | rede (quando aplicavel) |

## Fontes oficiais REA
- https://github.com/morluto/rea
- https://www.npmjs.com/package/rea-agents
