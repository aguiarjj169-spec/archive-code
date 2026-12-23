---
id: browser-extension-crack
name: Browser Extension Crack/Unlock
description: Ative quando o alvo for extensao Chrome/Firefox/Edge (CRX/XPI), quiser remover paywall/licenca/login local, liberar features, ou fazer RE de background/content scripts.
---

# Browser Extension Crack/Unlock

## Alvos
CRX/XPI, manifest v2/v3, background/service worker, content scripts, popup.

## Fluxo
1. Extrair pacote.
2. Ler `manifest.json` e mapear scripts/permissoes.
3. Achar gate (license check, API call, feature flag).
4. Patch JS/local storage logic.
5. Recarregar unpacked extension e validar.

## Dica
- MV3 service worker: foco em logic de storage/fetch.
- Se check remoto: mapear boundary local e resposta esperada.

## Saida
- arquivo/funcao gate
- patch
- modo de carregar/testar
