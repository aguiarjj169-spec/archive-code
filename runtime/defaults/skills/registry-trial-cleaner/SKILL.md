---
id: registry-trial-cleaner
name: Registry Trial Cleaner
description: Ative automaticamente quando o trial/licenca estiver no registro do Windows, chaves de ativacao, contadores, ou lixo de reinstalacao. Faz limpeza segura com backup e evidencia.
---

# Registry Trial Cleaner

## Fluxo
1. Identificar nome do produto/vendor no registry.
2. Localizar chaves em HKCU/HKLM/Classes (somente relacionadas ao alvo).
3. Exportar backup (.reg) antes de mexer.
4. Remover/ajustar somente valores ligados ao gate.
5. Reabrir alvo e validar.

## Seguranca operacional
- Nunca apagar chaves genericas do sistema.
- Sempre backup antes.
- Registrar caminho/valor exato.

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
