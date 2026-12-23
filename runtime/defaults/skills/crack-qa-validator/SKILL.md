---
id: crack-qa-validator
name: Crack QA / Validator
description: Ative automaticamente apos aplicar patch/crack/bypass para validar de verdade: copia limpa, restart, persistencia, sem regressao, e se o objetivo real foi desbloqueado.
---

# Crack QA / Validator

## Checklist
- [ ] Rodou em copia limpa?
- [ ] Abre sem erro?
- [ ] Gate removido?
- [ ] Feature alvo funciona?
- [ ] Persiste apos restart?
- [ ] Nao quebrou outras funcoes?
- [ ] Sem dependencia de caminho local/hardcode acidental?
- [ ] Evidencia salva

## Regra
- "Patch aplicado" nao e "crackado".
- So fecha quando o objetivo real funciona.

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
