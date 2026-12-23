---
id: subscription-auth-bypass-local
name: Subscription/Auth Bypass Local
description: Ative quando houver assinatura/login/paywall com checagem local fraca ou resposta de API manipulavel. Foco em boundary local: token parsing, resposta JSON, cache de entitlement, feature flags.
---

# Subscription/Auth Bypass Local

## Escopo
Bypass no cliente/boundary local quando o app confia demais no estado local/resposta.

## Fluxo
1. Identificar onde entitlement e decidido (local parse, cache, response handler).
2. Mapear request/response (pinning/proxy/hooks).
3. Forjar resposta local / hook parser / set flag.
4. Cobrir refresh/restart.

## Limites
- Se servidor valida a cada acao critica, documentar e atacar apenas o que for local.
- Nao fingir acesso remoto sem evidencia.

## Saida
- boundary
- patch/hook/proxy
- o que ficou local vs remoto
