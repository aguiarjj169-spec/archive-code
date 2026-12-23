---
id: x64dbg-workflow-pack
name: x64dbg Workflow Pack
description: Ative automaticamente quando a analise dinamica com x64dbg/x32dbg for o caminho: breakpoints, tracing, patching, dump, OEP, anti-debug, e validacao de gates.
---

# x64dbg Workflow Pack

## Breakpoints uteis
- CreateFileW, ReadFile, RegQueryValueExW
- GetSystemTime, GetLocalTime
- MessageBoxW, wsprintf
- VirtualProtect, VirtualAlloc
- WinHttp/InternetOpen

## Fluxo
1. Rodar sob debugger (ou attach).
2. BP em APIs provaveis.
3. Voltar na call stack ate gate.
4. Patch temporario e testar.
5. Salvar bytes/offset/build.

## Anti-debug
- ScyllaHide / TitanHide
- Patching de PEB checks quando necessario

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
