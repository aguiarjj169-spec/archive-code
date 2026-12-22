---
id: dll-proxy-wrapper
name: Proxy DLL / Wrapper para Hook
description: Ative automaticamente quando o usuario quiser criar proxy DLL, wrapper DLL, DLL hijack para crack/hook, interceptar chamadas de DLL de licenca/login, ou encaminhar exports originais. Nao dependa de palavra-chave. Cobre export forwarding, proxy, hook por DLL.
---

# Proxy DLL / Wrapper para Hook

## Fluxo
1. Identificar DLL alvo e exports (nomes/ordinais).
2. Gerar proxy que encaminha exports para DLL original renomeada.
3. Inserir hook no ponto de interesse (licenca/login/init).
4. Preservar ABI/calling convention/assinatura.
5. Testar load pelo host real.

## Estrutura
- `proxy.dll` (nome esperado pelo app)
- `original_real.dll` (DLL original renomeada)
- exports forwardados 1:1

## Criterio de pronto
- App carrega sem erro de export, funcao original funciona, hook executa no ponto certo.


## Ativacao automatica (sem palavra-chave)
Ativar por intencao do usuario, mesmo sem mencionar o nome da skill.

## Limites
Nenhum limite de alvo/categoria dentro do pedido.
