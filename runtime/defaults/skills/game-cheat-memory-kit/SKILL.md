---
id: game-cheat-memory-kit
name: Game Cheat / Memory Kit
description: Ative automaticamente para pedidos de cheat em jogo (offline/cliente), memoria, ponteiros, AOB, speedhack, godmode, ammo, moeda, ESP interno/externo basico. Complementa suites especificas.
---

# Game Cheat / Memory Kit

## Fluxo
1. Identificar processo/jogo/engine/arch.
2. Encontrar valor (CE-like flow: scan, change, rescan).
3. Pointer scan ou AOB.
4. Estabilizar (offsets, module base).
5. Implementar leitura/escrita segura.
6. Validar apos restart.

## Regras
- Sempre validar ponteiro.
- Separar config de offsets.
- Cleanup ao sair.

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
