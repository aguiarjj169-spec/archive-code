# Unreal Engine (UE4/UE5) - Playbook (Offsets/SDK/ESP)

## Objetivo
Mapear estruturas UE (GWorld/GObjects/GNames/FName) e montar base de cheat/ESP.

## Fluxo
1. Identificar versão UE/build do jogo.
2. Achar padrões/offsets:
   - GWorld
   - GObjects / FUObjectArray
   - GNames / FNamePool
   - ProcessEvent (opcional)
3. Gerar/validar SDK (Dumper-7/UE4SS/outros conforme caso).
4. Mapear cadeia: World -> GameInstance -> LocalPlayers -> PlayerController -> Pawn -> Mesh.
5. Implementar leitura segura + cache.
6. ESP/Aimbot só depois de validar offsets.

## Regras
- Offsets por versão: documentar build.
- Não usar ponteiro sem validar.
- Checar paginação/memória antes de ler.

## Validação
- GWorld válido
- Nomes de objetos batem
- Entidades listam certo
- Sem crash em loop
