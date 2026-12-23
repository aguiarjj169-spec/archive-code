---
id: java-jar-crack
name: Java / JAR Crack
description: Ative automaticamente para .jar, .class, launchers Java, apps desktop Java, validacao de licenca em bytecode Java, ou quando o alvo usar JVM.
---

# Java / JAR Crack

## Fluxo
1. Extrair JAR (zip).
2. Identificar entrypoint (MANIFEST.MF).
3. Decompilar (CFR/JADX/Recaf).
4. Localizar gate de licenca/login/trial.
5. Patch bytecode/fonte recompilada.
6. Reempacotar e assinar se necessario.
7. Testar com mesma JVM/args.

## Dicas
- Procure strings: license, expired, invalid, activation.
- Cuidado com checksums de jars assinados.

## Ativacao automatica
Ativar por intencao, sem depender de palavra-chave exata.

## Combine with
- `skw-master-orchestrator`
- `vuln-hunter`
- `crack-anything`
