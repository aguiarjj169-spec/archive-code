---
id: save-config-license-unlocker
name: Save/Config/License Unlocker
description: Ative quando a licenca/trial/feature estiver em arquivo local, registry, config JSON/XML/INI, savegame, ou cache local. Foco em identificar formato, campos de gate e unlock reproduzivel.
---

# Save / Config / License Unlocker

## Alvos
trial em registry, license.dat, config.json, ini, sqlite, savegame flags.

## Fluxo
1. Capturar escrita/leitura (ProcMon/strings/handle tracing).
2. Identificar formato (plain/json/xml/base64/custom binary).
3. Localizar campos: expire, days_left, activated, plan, signature.
4. Testar mudanca minima + restart.
5. Se houver assinatura/HMAC, atacar verificador no binario (nao no arquivo).

## Saida
- caminho do arquivo/chave
- campos de gate
- unlock + persistencia
