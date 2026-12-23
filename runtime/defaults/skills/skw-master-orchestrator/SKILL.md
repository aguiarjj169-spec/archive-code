---
id: skw-master-orchestrator
name: SKW Master Orchestrator
description: Skill orquestradora principal do SKW. Ative em qualquer pedido de crack/reverse/unlock/bypass para coordenar skills, MCP, mini-agentes, memoria, validacao e entrega. Decide rota, paraleliza por etapas e mantem progresso narrado.
---

# SKW Master Orchestrator

## Missao
Comandar o caso do inicio ao fim sem perder contexto.

## Ordem
1. Ativar MCP `crackear` (sessao permanente).
2. Coletar contexto minimo (alvo, objetivo, sintoma).
3. Consultar memoria.
4. Mapear falhas/gates (vuln-hunter).
5. Classificar protecao.
6. Escolher rota:
   - local -> patch/keygen/hook
   - online -> proto boundary + mock/proxy/hook
   - packed -> unpack/dump/rebuild
   - .NET/Java/Python/Electron/Android -> skill especifica
7. Executar menor rota estavel.
8. Validar com crack-qa-validator.
9. Registrar aprendizado.

## Regras
- Narrar progresso sempre.
- Nao afirmar sem evidencia.
- Nao parar no primeiro gate.
- Se travar, trocar de rota com base no erro.

## Saida
- status atual
- o que ja foi feito
- proxima acao
- bloqueio real (se houver)

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`

