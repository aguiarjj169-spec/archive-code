---
id: frida-hook-recipes
name: Frida Hook Recipes
description: Ative automaticamente quando hook runtime com Frida ajudar: bypass de check, trace de funcao, interceptar retorno, SSL pinning, licenca, anti-debug, ou validacao em apps/desktop/mobile.
---

# Frida Hook Recipes

## Uso rapido
- Anexar: `frida -p <pid> -l script.js`
- Spawn: `frida -f <exe> -l script.js --no-pause`

## Receitas
- Hook retorno boolean (forcar true/false)
- Interceptar strcmp/memcmp
- Hook CreateFile/RegQueryValue/GetSystemTime
- Log de argumentos/retorno
- Bypass SSL pinning (mobile)

## Regra
- Confirmar gate com hook antes de patch definitivo.

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
