---
id: delphi-vb-legacy-crack
name: Delphi/VB6/MFC Legacy Crack
description: Ative quando o alvo for binario legado Delphi/VB6/MFC/BCB/Win32 antigo com serial/trial/registro. Use mapas de forms, strings, recursos, imports, e rotinas tipicas dessas stacks.
---

# Delphi / VB6 / MFC Legacy Crack

## Gatilhos
Delphi forms/DFM, VCL, `TForm`, VB6 `MSVBVM60.DLL`, MFC42, BCB.

## Fluxo
1. Identificar runtime (VB6/Delphi/MFC).
2. Extrair forms/strings/recursos (DEDE/Resource Hacker/dnSpy-like tooling equivalente).
3. Achar rotinas de validação (OnClick, serial compare, registry date).
4. Patch branch/retorno ou reconstruir serial.
5. Validar restart/registry.

## Pistas comuns
- VB6: `__vbaStrCmp`, `__vbaVarTstEq`, `rtcMsgBox`
- Delphi: `TControl.OnClick`, `SysUtils`, strings UTF-16/ansi no form
- MFC: dialog proc, `GetDlgItemText`, comparacao CString

## Saida
- ponto de decisao
- patch/serial
- como validar
