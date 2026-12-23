---
id: fake-license-server-emulator
name: Fake License Server / Emulator
description: Ative automaticamente quando houver ativacao online, validacao por servidor, check-in remoto, endpoint de licenca, ou app que so ativa com internet. Cria emulador/proxy local e aponta o cliente para ele com evidencia.
---

# Fake License Server / Emulator

## Quando usar
- Ativacao depende de servidor.
- App envia serial/HWID e espera resposta.
- Sem internet o app bloqueia.

## Fluxo
1. Mapear endpoints (strings, imports HTTP, DNS, TLS SNI).
2. Capturar request/response real (quando possivel).
3. Identificar contrato minimo (campos obrigatorios, assinatura, status).
4. Implementar servidor local (mock) com resposta valida.
5. Redirecionar cliente: hosts, hook DNS/connect, proxy, patch de URL, certificado local.
6. Validar online/offline/restart.

## Entrega
- endpoint map
- mock server/script
- forma de redirect
- prova de ativacao

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
