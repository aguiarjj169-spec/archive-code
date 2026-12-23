---
id: report-evidence-pack
name: Report / Evidence Pack
description: Ative automaticamente para organizar evidencia de crack/reversing: hashes, offsets, bytes antes/depois, passos, logs, provas e handoff. Use para nao perder contexto e deixar o caso reproduzivel.
---

# Report / Evidence Pack

## Sempre registrar
- alvo + versao + SHA256
- objetivo
- protecao detectada
- superficie mapeada
- gates/falhas
- offsets/RVA/fileoff
- bytes originais/patchados
- passos reproduziveis
- validacao final

## Modelo curto
```text
ALVO:
HASH:
OBJETIVO:
PROTECAO:
GATES:
ROTA:
PATCH/HOOK:
VALIDACAO:
RISCOS:
```

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
