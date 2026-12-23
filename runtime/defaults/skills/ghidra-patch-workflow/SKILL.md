---
id: ghidra-patch-workflow
name: Ghidra Patch Workflow
description: Ative automaticamente quando precisar usar Ghidra/REA para localizar gate, xref, decompilar, patchar bytes, exportar patch, ou mapear funcao de licenca.
---

# Ghidra Patch Workflow

## Fluxo
1. Importar binario correto (build/arch).
2. Auto-analyze.
3. Buscar strings de erro/licenca.
4. Xrefs -> funcao decisora.
5. Renomear funcoes/variaveis.
6. Identificar branch/retorno.
7. PatchInstruction / exportar bytes.
8. Validar no binario real.

## Dica
- Em PE, confirmar file offset vs VA/RVA antes de patch.

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
