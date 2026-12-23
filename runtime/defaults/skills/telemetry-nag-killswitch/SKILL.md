---
id: telemetry-nag-killswitch
name: Telemetry/Nag/Update Killswitch
description: Ative quando o objetivo for remover nag screen, popup de compra, watermark, telemetria, auto-update, ads, ou kill-switch em app/jogo. Foco em patch/hook seguro sem quebrar funcionalidade.
---

# Telemetry / Nag / Update Killswitch

## Alvos
Nags, "buy now", watermark, ads, update forçado, telemetry, splash de expiração.

## Fluxo
1. Achar strings/UI resource do nag/update.
2. Xref para funcao que decide exibir/bloquear.
3. Escolher menor mudança: return early / NOP call / force flag false.
4. Bloquear update sem quebrar core (as vezes so desviar URL/check).
5. Validar fluxo principal.

## Cuidado
- Nao remover check que tambem inicializa estado necessario.
- Se update for embutido, patch no ponto de decisao, nao no downloader cego.

## Saida
- nag/update desativado
- funcionalidade principal intacta
