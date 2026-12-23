---
id: firmware-bin-recon-crack
name: Firmware / BIN Recon & Crack
description: Ative automaticamente para firmware, .bin, router/IoT images, bootloader, update package, ou quando o alvo nao for PE comum e precisar extracao/recon.
---

# Firmware / BIN Recon & Crack

## Fluxo
1. Identificar tipo (binwalk/file/strings/entropy).
2. Extrair filesystem/particoes.
3. Achar servicos de licenca/auth/update.
4. Localizar scripts/binarios de gate.
5. Patch/repack quando possivel.

## Cuidado
- Checar checksum de imagem/boot.
- Manter layout de particao.

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
