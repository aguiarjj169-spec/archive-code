---
id: anti-tamper-patcher
name: Anti-Tamper/Integrity Patcher
description: Ative quando houver self-checksum, CRC, assinatura interna, hash check, auto-reparo, ou o crack quebra ao rodar por integridade. Cobre mapeamento de checks e patch/hook do verificador.
---

# Anti-Tamper / Integrity Patcher

## Sinais
CRC, checksum, signature verify, hash mismatch, "file corrupted", auto-exit apos patch.

## Fluxo
1. Reproduzir: patch simples quebra? quando dispara?
2. Achar rotina de integridade (ReadFile+hash, mmap+crc, Query DOS header).
3. Mapear cobertura: ela checa arquivo em disco, memoria, ou ambos?
4. Rotas: hook retorno do verificador, ajustar checksum esperado, patch check, ou virtual patch runtime.
5. Cobrir checks redundantes.

## Dica
- Prefira hook runtime se check cobre muitas regioes.
- Em PE, cuidado com Authenticode/loader expectations.

## Saida
- verificador mapeado
- rota escolhida
- validação pós-patch
