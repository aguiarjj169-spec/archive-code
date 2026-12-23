---
id: trial-reset-lab
name: Trial Reset Lab
description: Ative automaticamente quando o alvo tiver trial/expiracao/periodo de teste, contador de dias, reset de avaliacao, ou bloqueio por tempo. Mapeia onde o tempo/licenca trial e gravado (arquivo, registry, config, token) e aplica reset/patch/hook reproduzivel com backup.
---

# Trial Reset Lab

## Quando usar
- "trial expirou", "7 dias", "30 dias", "periodo de avaliacao", "reset trial", "voltar a funcionar".

## Fluxo
1. Confirmar alvo, build e sintoma (tela de trial/erro/data).
2. Mapear origem do tempo: registry, %APPDATA%, ProgramData, arquivos locais, servicos, drivers.
3. Capturar antes/depois (snapshot de arquivos/registros).
4. Identificar gate: comparacao de data, contador, token assinado, flag de expirado.
5. Rota minima: limpar estado + bloquear recriacao OU patch/hook do check.
6. Cobrir redundancia (startup + timer + reopen + update).

## Checklist
- [ ] Backup completo
- [ ] Evidencia do estado de trial (chave/arquivo)
- [ ] Ponto de decisao localizado
- [ ] Reset reproduzivel
- [ ] Validado apos restart

## Saida
- Onde o trial mora
- Como resetar
- Como impedir retorno
- Risco de integridade/online

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
