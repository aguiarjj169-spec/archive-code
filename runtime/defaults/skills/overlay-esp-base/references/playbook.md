# Overlay / ESP / ImGui Base - Playbook

## Objetivo
Criar base limpa de overlay/ESP/menu para plugar features (não foco no gate de crack).

## Escolhas
- **External overlay**: janela transparente + DX9/DX11 + ImGui.
- **Internal hook**: hook Present/EndScene/ResizeBuffers.
- **Render**: ImGui (menu) + draw list (ESP/linhas/boxes).

## Fluxo
1. Definir arquitetura: internal vs external.
2. Capturar processo/janela alvo.
3. Setup render:
   - DX11: swapchain/device/context + hook Present.
   - DX9: device + hook EndScene.
4. ImGui:
   - init uma vez
   - Win32 WndProc hook
   - frame begin/end
5. ESP base:
   - world_to_screen
   - loop entidades (stub/adapter)
   - box/line/health/name
6. Menu toggles + config.
7. Cleanup/unload seguro.

## Regras
- Não travar render thread.
- Checar ponteiros/SRV/resize.
- Fallback seguro se `world_to_screen` falhar.
- Unhook em ordem correta.

## Checklist
- [ ] Overlay abre
- [ ] Input funciona
- [ ] Resize não crasha
- [ ] Unload limpo
- [ ] Sem leak óbvio de handles
