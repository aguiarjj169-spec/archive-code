---
id: unity-mono-cheat
name: Unity Mono Cheat/Crack
description: Ative quando o alvo Unity usar Mono (Assembly-CSharp.dll) e nao IL2CPP. Cobre dnSpy, patch de C#, hook, cheats, remover checagens e rebuild de managed DLL.
---

# Unity Mono Cheat/Crack

## Quando usar
Unity com `*_Data/Managed/Assembly-CSharp.dll` (Mono), nao IL2CPP.

## Fluxo
1. Confirmar Mono: existe `mono.dll`/Managed assemblies.
2. Abrir `Assembly-CSharp.dll` no dnSpy/ILSpy.
3. Localizar gate (licenca/auth/cheat checks/moedas/HP).
4. Patch direto em CIL (facil) ou hook runtime (BepInEx/MonoMod).
5. Salvar modulo e testar.

## Alvos comuns
- `IsPremium`, `IsLicensed`, `CheckLicense`, `CanUseFeature`
- Currency/stats getters
- Anti-cheat checks simples

## Saida
- metodo patchado
- DLL alterada
- risco de assinatura/hash check
