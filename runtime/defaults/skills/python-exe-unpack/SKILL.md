---
id: python-exe-unpack
name: Python EXE Unpack / Crack
description: Ative automaticamente para executaveis Python empacotados (PyInstaller, py2exe, cx_Freeze), scripts .pyc, ou gate em codigo Python compilado.
---

# Python EXE Unpack / Crack

## Fluxo
1. Identificar empacotador (strings: PyInstaller, python3x.dll).
2. Extrair (pyinstxtractor ou ferramenta equivalente).
3. Recuperar .pyc e descompilar.
4. Localizar gate (licenca/login/trial).
5. Patch e reempacotar quando preciso.

## Cuidado
- Versao do Python importa para descompilar.
- Pode haver modulo nativo (.pyd) separado.

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
