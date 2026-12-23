---
id: golang-binary-reverse
name: Golang Binary Reverse/Crack
description: Ative quando o binario for Go (go build id, runtime symbols, pclntab). Cobre mapeamento de strings, packages, paths, interfaces e gates de licenca/login em Go.
---

# Golang Binary Reverse/Crack

## Sinais
`Go build ID`, `runtime.main`, `go:build`, pclntab, strings com paths de pacote.

## Fluxo
1. Confirmar Go (strings/simbolos/pclntab).
2. Recuperar func names/packages (GoReSym/ghidra scripts/IDA plugins quando houver).
3. Achar strings de erro/licenca/login e xrefs.
4. Entender calling convention/ABI do Go (versao importa).
5. Patch retorno/branch no ponto certo; cuidado com inlining e wrappers.

## Dicas
- Busque `main.main`, `license`, `verify`, `auth`, `trial`.
- Strings Go podem ser (ptr,len).
- Nao confiar em decompile cego; valide no asm.

## Saida
- package/func
- gate
- patch/estrategia
