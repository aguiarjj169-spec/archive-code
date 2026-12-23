---
id: dotnet-deobfuscation-crack
name: .NET Crack / Deobfuscation
description: Ative automaticamente para apps .NET (C#/VB), DLL/EXE managed, ConfuserEx, Eazfuscator, SmartAssembly, DNGuard, obfuscacao .NET, ou quando o alvo for clr/mscorlib.
---

# .NET Crack / Deobfuscation

## Ferramentas comuns
- dnSpy/dnSpyEx, de4dot, ILSpy, Detect It Easy.

## Fluxo
1. Confirmar se e .NET (mscoree.dll/CLR metadata).
2. Identificar ofuscador.
3. Desofuscar (de4dot/modulos especificos) em copia.
4. Achar gate (license check, trial, auth).
5. Patch IL/metodo/condicao ou gerar key.
6. Salvar modulo e testar.

## Pontos fracos
- String comparison simples
- bool IsLicensed()
- DateTime check local
- hardcoded key

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
