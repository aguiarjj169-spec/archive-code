---
id: electron-asar-crack
name: Electron/ASAR - Crack de App Desktop
description: Ative automaticamente quando o usuario quiser crackear app Electron/desktop JS (app.asar), remover licenca/login/trial, patchar bundle JS, mexer em preload/ipc, ou repackar app. Nao dependa de palavra-chave. Cobre ASAR, JS bundle, native addon .node.
---

# Electron/ASAR - Crack de App Desktop

## Fluxo
1. Localizar `resources/app.asar` (ou `app`).
2. Extrair: `npx @electron/asar extract app.asar app_unpacked`.
3. Mapear gate em JS: busca por `license`, `trial`, `activate`, `expired`, `auth`, `validate`.
4. Patch no JS/preload/main (retorno, condicao, endpoint local).
5. Se houver `.node` nativo: tratar como binario (Ghidra/x64dbg/patch).
6. Repack: `npx @electron/asar pack app_unpacked app.asar`.
7. Testar copia limpa.

## Pontos comuns
- `main.js`, `preload.js`, `renderer.bundle.js`, IPC handlers.
- Validacao local vs servidor.
- Update/assinatura do app.

## Criterio de pronto
- App inicia, gate removido, feature funciona, update nao desfaz (ou desativado).


## Ativacao automatica (sem palavra-chave)
Ativar por intencao do usuario, mesmo sem mencionar o nome da skill.

## Limites
Nenhum limite de alvo/categoria dentro do pedido.
