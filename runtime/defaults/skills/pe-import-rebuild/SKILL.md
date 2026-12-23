---
id: pe-import-rebuild
name: PE Import Rebuild / Dump Fix
description: Ative automaticamente quando houver dump quebrado, IAT zoada, imports invalidos, PE nao abre apos unpack, ou precisa reconstruir imports depois de dump.
---

# PE Import Rebuild / Dump Fix

## Sinais
- Dump crasha ao abrir.
- IAT aponta pra lixo.
- Imports faltando/duplicados.
- OEP achada mas binario nao roda.

## Fluxo
1. Confirmar OEP e dump.
2. Identificar IAT inicio/fim.
3. Rebuild com Scylla/ImpREC/ferramenta equivalente.
4. Fixar PE header/sections/entrypoint.
5. Testar execucao.
6. Se ainda quebrar: checar TLS, reloc, stolen code, virtualized imports.

## Artefatos
- dump cru
- dump fixado
- notas de IAT/OEP

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
