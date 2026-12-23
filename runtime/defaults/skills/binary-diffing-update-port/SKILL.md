---
id: binary-diffing-update-port
name: Binary Diffing / Port Patch
description: Ative automaticamente quando o crack era de outra versao e precisa portar para update novo, ou quando o usuario mandar binario antigo+novo e pedir para reaplicar o crack.
---

# Binary Diffing / Port Patch

## Quando usar
- "quebrou depois do update"
- "funcionava na versao antiga"
- tem patch antigo mas binario novo

## Fluxo
1. Obter binario velho, novo e patch antigo.
2. Diff (BinDiff/Diaphora/Ghidra Version Tracking).
3. Localizar funcao equivalente.
4. Reaplicar logica do patch (nao so bytes cegos).
5. Validar no novo build.
6. Atualizar pattern/AOB se possivel.

## Entrega
- funcao antiga -> nova
- novo offset
- patch atualizado

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
