# Security Report Template

Use este formato ao reportar achados ao usuario.

```md
## Seguranca - Relatorio

Alvo: <app/projeto/sistema>
Escopo: <o que foi analisado>
Data: <YYYY-MM-DD>

## Achados

### V001 - <titulo curto>
- Severidade: <critica|alta|media|baixa>
- Status: <confirmada|hipotese|corrigida|pendente>
- Local: <arquivo:linha / endpoint / componente>
- Evidencia:
 - <observacao concreta>
- Impacto:
 - <impacto real>
- Reproducao:
 1. <passo>
- Correcao aplicada/recomendada:
 - <patch/acao>
- Validacao:
 - <teste realizado ou como validar>

## Resumo executivo
- Confirmadas: <n>
- Corrigidas: <n>
- Pendentes: <n>
- Risco residual: <baixo|medio|alto + motivo>

## Proximos passos
- <acao>
```

## Regras
- Reportar antes/depois da correcao.
- Nao omitir achados confirmados.
- Se corrigiu, mostrar exatamente o que mudou e como validou.
- Se nao conseguiu validar, marcar como pendente.
