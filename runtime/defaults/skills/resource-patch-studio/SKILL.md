---
id: resource-patch-studio
name: Resource / String Patch Studio
description: Ative automaticamente quando o bloqueio for texto/recurso/UI/dialogo/limite visual, ou quando patch de string/recurso resolver sem mexer em codigo pesado.
---

# Resource / String Patch Studio

## Bom para
- nag screens
- "unregistered"
- limites de UI
- labels/botoes bloqueados
- menus escondidos

## Fluxo
1. Localizar recurso/string (Resource Hacker, strings, PE resources).
2. Confirmar se e so visual ou gate real.
3. Patch de recurso/string.
4. Se gate real, combinar com patch de codigo.

## Cuidado
- String alterada pode quebrar assinatura/CRC.

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
