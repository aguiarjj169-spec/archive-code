# AOB / Pattern / Signature - Playbook

## Objetivo
Criar pattern/AOB estável que sobreviva update pequeno e localize função/gate sem offset fixo.

## Fluxo
1. Achar instrução alvo no disassembler/debugger (o gate real, não UI).
2. Capturar bytes ao redor (janela 16-64 bytes).
3. Tornar pattern resiliente:
   - Manter opcodes estruturais.
   - Wildcard (`??`) em: offsets relativos (call/jmp/jcc), endereços absolutos, immediates que mudam por build, registradores voláteis se mudarem.
   - Não wildcardar demais (pattern vira falso positivo).
4. Testar unicidade: buscar no módulo inteiro (deve bater 1x ou conjunto controlado).
5. Documentar: módulo, versão, RVA, bytes originais, pattern, máscara, motivo dos wildcards.

## Formatos
- CE AOB: `48 8B ?? ?? ?? ?? ?? 74 ?? 48 85 C0`
- IDA style: `48 8B ? ? ? ? ? 74 ? 48 85 C0`
- C++/C#: `\x48\x8B\x00\x00` + mask `xx??`
- Rust: `&[Some(0x48), Some(0x8B), None, None]` (ou padrão do projeto)

## Receita rápida
- `E8 ?? ?? ?? ??` = call rel32 (wildcard endereço)
- `0F 84 ?? ?? ?? ??` = jz rel32
- `48 8D 0D ?? ?? ?? ??` = lea rip-rel
- `FF 15 ?? ?? ?? ??` = call [rip-rel]

## Validação
- Testar no binário atual (hit único).
- Se tiver versão antiga/nova, testar nas duas.
- Confirmar que o hit cai na função certa (xref/contexto).

## Anti-fragilidade
- Ancore em prologue + 2-3 instruções características.
- Evite bytes só de literal de string/address.
- Se módulo tem ASLR (normal), nunca usar VA fixa; usar module+RVA ou pattern.
