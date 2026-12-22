# Tooling — REA + VM/Themida

## REA
Usar REA para fingerprint, strings/imports, decompile, xrefs e evidencia.

## Bootstrap portatil (usuario atual)
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\ensure-rea.ps1 -CheckOnly
powershell -ExecutionPolicy Bypass -File .\scripts\ensure-rea.ps1 -Install
```

## Ferramentas
| Ferramenta | Uso |
|---|---|
| x64dbg / x64dbg plugin Scylla | debug, dump, IAT rebuild |
| Ghidra / IDA / REA | estatica, xrefs, decompile |
| Frida | hook runtime/boundary |
| DIE / ExeinfoPE | fingerprint de protetor |
| Process Hacker / ProcMon | comportamento/registro/arquivos/rede |
| dnSpy/de4dot | .NET |

## Fontes oficiais REA
- https://github.com/morluto/rea
- https://www.npmjs.com/package/rea-agents
