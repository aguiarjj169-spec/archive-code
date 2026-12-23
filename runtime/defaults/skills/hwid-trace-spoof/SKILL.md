---
id: hwid-trace-spoof
name: HWID Trace & Spoof Lab
description: Ative automaticamente quando houver bloqueio por HWID/machine id/device id/fingerprint de maquina, ativacao por hardware, ou ban por hardware. Traceia fontes de HWID e cria spoof consistente/patch de comparacao.
---

# HWID Trace & Spoof Lab

## Fontes comuns
- SMBIOS/UUID, disco/volume serial, MAC, registry MachineGuid, CPUID, username/hostname, WMI, arquivos locais.

## Fluxo
1. Confirmar mensagem/gate de HWID.
2. Trace de APIs (GetVolumeInformation, GetAdaptersInfo, RegQueryValue, WMI, DeviceIoControl).
3. Encontrar funcao que monta o fingerprint.
4. Escolher rota: spoof no retorno da API, patch da comparacao, gerar HWID aceito, ou hook local.
5. Garantir consistencia (mesmo HWID durante a sessao e apos restart se necessario).

## Criterio de pronto
- HWID coletado (fontes)
- Gate localizado
- Spoof/patch aplicado
- Login/ativacao passa com evidencia

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
