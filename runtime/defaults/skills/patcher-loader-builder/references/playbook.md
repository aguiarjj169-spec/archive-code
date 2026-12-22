# Patcher / Loader / Ativador - Playbook

## Objetivo
Empacotar crack em patcher/loader reproduzível, seguro de aplicar (com backup) e fácil de distribuir.

## Princípios
- Nunca destruir original sem backup.
- Patch por offset/bytes + verificação de hash/build.
- Idempotente: detectar se já está patchado.
- Log claro do que fez.

## Fluxo
1. Definir alvo exato (nome, versão, hash).
2. Mapear patches (offset, original bytes, patched bytes).
3. Implementar:
   - checar arquivo existe
   - checar hash/tamanho/bytes originais
   - backup (`.bak`)
   - aplicar patch
   - verificar bytes pós-patch
4. UI/console:
   - mostrar usuário/PC/data (opcional)
   - mostrar status de cada patch
   - mensagem final objetiva
5. Modo restore (desfazer).

## Formato de patch (sugestão JSON)
```json
{
  "target": "app.exe",
  "sha256": "...",
  "patches": [
    {"rva":"0x1234","orig":"74 0A","patch":"EB 0A","note":"bypass trial"}
  ]
}
```

## Validação
- Em cópia limpa aplica OK
- Reaplicar não corrompe (detecta já patchado)
- Restore volta original
- Hash/confirmação bate
