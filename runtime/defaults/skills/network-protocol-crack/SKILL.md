---
id: network-protocol-crack
name: Network Protocol Crack / RE
description: Ative automaticamente quando a validacao/licenca/login depender de protocolo de rede, API, socket, TLS, UDP/TCP, ou resposta remota. Foca em mapear e quebrar o boundary cliente-servidor com evidencia.
---

# Network Protocol Crack / RE

## Fluxo
1. Identificar endpoints, portas, protocolos.
2. Capturar trafego (proxy/mitm local/fiddler/wireshark conforme caso).
3. Mapear request/response e campos de decisao.
4. Localizar no cliente onde resposta e parseada.
5. Rotas: hook parser, mock server, patch URL, replay, forged response.

## Regra
- Nao prometer bypass remoto sem evidencia.
- Priorizar boundary local.

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
