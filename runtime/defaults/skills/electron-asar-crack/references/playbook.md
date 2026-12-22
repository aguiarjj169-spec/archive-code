# Electron / ASAR Crack - Playbook

## Objetivo
Liberar gates em apps Electron (licença/trial/login/feature flag) via patch em JS/ASAR/native.

## Fluxo
1. Localizar app: `resources/app.asar` / `app.asar.unpacked` / bundle.
2. Extrair:
   - `npx @electron/asar extract app.asar app_src`
3. Mapear gate:
   - procurar `license`, `activate`, `trial`, `expired`, `isPro`, `auth`, `token`.
   - entry: `main.js`, `preload.js`, `renderer`, `package.json`.
4. Patch:
   - JS: inverter condição/retornar true/forçar flag.
   - Se lógica em `.node` (nativo): tratar como binário (Ghidra/x64dbg).
5. Repack:
   - `npx @electron/asar pack app_src app.asar`
6. Validar: abrir app, acionar fluxo bloqueado, restart.

## Dicas
- Às vezes o gate está no main process (IPC) e não no renderer.
- Checar `app.asar.unpacked` (nativos/recursos).
- Se há update automático, pode sobrescrever patch.
- Se há verificação de integridade/assinatura, documentar.

## Validação
- App inicia
- Tela de licença/trial não bloqueia
- Feature real funciona (não só UI)
