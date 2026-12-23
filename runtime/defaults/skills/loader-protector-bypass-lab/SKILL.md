---
id: loader-protector-bypass-lab
name: Loader / Protector Bypass Lab
description: Ative automaticamente para packers/protectors genericos, loader com verifica???o, staged payload, shellcode loader, ou quando o app desembrulha codigo em runtime.
---

# Loader / Protector Bypass Lab

## Alvos
- UPX, ASPack, custom packer, loader propio.

## Fluxo
1. Detectar camada de loader (imports, entropy, RWX, VirtualAlloc).
2. BP em VirtualAlloc/VirtualProtect/WriteProcessMemory/LoadLibrary.
3. Encontrar payload real/OEP.
4. Dump.
5. Rebuild imports.
6. Analisar crack no payload real.

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
