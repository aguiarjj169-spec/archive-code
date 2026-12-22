# Mini-Agentes - Playbook Operacional

## Objetivo
Dividir crack difícil em agentes curtos, com evidência, sem travar o PC.

## Papeis (fixos)
- **Recon**: hash/build/tipo/arch/imports/strings/seções/entropia/sinais de rede.
- **VulnHunter**: mapa de falhas/gates (F001..). Sem patch.
- **RE-Trace**: xref + caminho até decisão real.
- **Unpack-VM**: só se protegido/virtualizado. Boundary/OEP/IAT/dump.
- **Proto-Spy**: só se online. Request/response/contrato local.
- **Bruteforce-Lab**: só gate local e keyspace pequeno. Budgetado.
- **Bypass-Builder**: menor rota que funciona.
- **Validator**: cópia limpa + restart + feature real.

## Regras de performance
- 1 tarefa pesada por vez.
- Scan parcial; hash em stream.
- Tracing por janela curta.
- Sem loop infinito.
- Registrar tudo (pra aprender no próximo).

## Saída padrão
1. Contexto do alvo
2. Mini-agentes acionados + status
3. Falhas/gates
4. Rota escolhida
5. Evidência antes/depois
6. Lição registrada
