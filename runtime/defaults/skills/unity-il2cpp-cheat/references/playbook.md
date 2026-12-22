# Unity IL2CPP / Mono - Playbook (Cheat/Offsets/Hook)

## Objetivo
Encontrar offsets, classes, métodos e aplicar hook/patch em jogos Unity (IL2CPP/Mono).

## Identificação
- IL2CPP: `GameAssembly.dll` + `il2cpp_data/Metadata/global-metadata.dat`
- Mono: `MonoBleedingEdge/` ou `*_Data/Managed/Assembly-CSharp.dll`

## Fluxo IL2CPP
1. Dump metadata (Il2CppDumper) -> `dump.cs` / script.json.
2. Achar classe/método alvo (Health, Ammo, Currency, IsPremium).
3. Pegar RVA/offset do método.
4. Confirmar em runtime (debugger/frida/hook).
5. Implementar hook (internal) ou patch bytes (cuidado com integridade).

## Fluxo Mono
1. Abrir `Assembly-CSharp.dll` no dnSpy.
2. Encontrar método.
3. Editar IL / hook / loader.

## Dicas
- Atualização de jogo quebra offset: prefira pattern no GameAssembly ou assinatura.
- Campos obfuscados: trace por comportamento/valor.
- Se anticheat: separar análise offline do teste.

## Validação
- Offset bate na versão.
- Hook não crasha.
- Efeito real no jogo (vida/moeda/feature).
