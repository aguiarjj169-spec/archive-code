---
id: dongle-emulator-hasp-sentinel
name: Dongle/HASP/Sentinel/FlexLM Lab
description: Ative quando o alvo usar dongle USB, HASP, Sentinel, FlexLM, LM-X, CodeMeter, WIBU, ou licenca por driver/servico de dongle. Foco em mapear API de licenca, hooks, emulacao local e boundary.
---

# Dongle / License Manager Lab

## Gatilhos
HASP, Sentinel, FlexLM, LM-X, CodeMeter/WIBU, dongle USB, aksusb/sys, hasplms.

## Fluxo
1. Identificar vendor/dll/driver (hasp_windows*.dll, sentinel, lmgr*, liblmx).
2. Mapear chamadas de login/encrypt/decrypt/get_info.
3. Capturar request/response (API trace / hook).
4. Escolher rota: hook retorno, replay local, emulador, ou patch no consumidor.
5. Validar features bloqueadas.

## Regras
- Trabalhar no boundary local (API do dongle/lic manager).
- Nao inventar seed/crypto sem evidencia.
- Se servidor remoto, tratar como mixed.

## Saida
- Vendor + DLL/driver
- Funcoes de decisao
- Hook/emulacao proposta
