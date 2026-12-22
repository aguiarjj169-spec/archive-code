# Offset / Pattern Workflow (MTA)

## Regra
Nunca hardcodar offset sem build/hash. Cada valor precisa de origem.

## Formato
```text
name: CPedPool
module: gta_sa.exe (ou modulo real)
build: <versao/hash>
pattern: "xx xx ?? xx"
offset: 0x...
kind: fileoff | RVA | VA
confidence: alta|media|baixa
notes: como validar
```

## Fluxo
1. Hash do binario/modulo.
2. Achar ponteiro/funcao por string/xref/uso.
3. Criar pattern com wildcards estaveis.
4. Resolver base + RVA.
5. Validar em runtime (ponteiro plausivel, struct correta).
6. Salvar em config (JSON/INI) com hot-reload.

## Leitura segura
- VirtualQuery antes de ler.
- Checar MEM_COMMIT + protecao legivel.
- Limitar tamanho/contagem.
- Snapshot por frame.

## Pointer chain
- Resolver passo a passo.
- Se qualquer elo invalido: abortar frame (nao crashar).
- Re-resolver quando modulo/objeto muda.

## Render/ESP
- WorldToScreen com check behind-camera.
- Usar matriz view/projection da build atual.
- Nao desenhar entidade stale.

## Config
- `offsets/<build>.json`
- campos: name, module, pattern, offsets, kind, notes, source
- hot-reload por tecla/menu
