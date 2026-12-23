---
id: integrity-selfcheck-bypass
name: Integrity / Self-Check Bypass
description: Ative automaticamente quando patch quebrar, o app fechar sozinho, detectar modificacao, checksum/signature mismatch, CRC, anti-tamper leve, ou self-check. Mapeia verificadores e aplica bypass limpo.
---

# Integrity / Self-Check Bypass

## Sinais
- Crack funciona 1 vez e o app desfaz.
- "arquivo corrompido/modificado".
- Fecha ao abrir apos patch.
- CRC/hash interno.

## Fluxo
1. Identificar quando dispara (startup, timer, antes de feature).
2. Localizar leitura do proprio arquivo/memoria e comparacao.
3. Rotas:
   - patch no branch do check
   - hook na funcao de hash/compare
   - retornar hash esperado
   - patch de dados + atualizar hash esperado (se facil)
4. Validar com patch aplicado e restart.

## Regra
- Preferir bypass pontual ao inv?s de NOP cego em tudo.

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
