---
id: macos-app-crack
name: macOS App Crack/RE Lab
description: Ative quando o alvo for app macOS (.app/.pkg/.dmg, Mach-O), quiser remover licenca/trial/login/assinatura, bypass de notarizacao local checks, patchar binario, hookar com Frida, ou analisar plist/entitlements. Nao dependa de palavra-chave.
---

# macOS App Crack/RE Lab

## Gatilhos
.dmg, .pkg, .app, Mach-O, LC_ENCRYPTION_INFO, codesign, Gatekeeper checks locais, Keychain license, plist.

## Fluxo
1. Extrair app (mount dmg / pkgutil expand).
2. Mapear binarios Mach-O (`file`, `otool -L`, `strings`, `codesign -dv`).
3. Achar gates: serial/license/trial/login/update.
4. Trace com LLDB/Frida/dtrace (quando disponivel) ou RE estatico.
5. Patch minimo no branch/retorno; respeitar assinatura (re-sign ad-hoc no lab).
6. Validar em copia.

## Checks comuns
- License plist/keychain/file
- Trial timestamp/NSUserDefaults
- NSURLSession validation endpoint
- Hardened runtime + signature checks locais

## Saida
- Arquivo-alvo + offset/arm64 patch
- Comando de re-sign/teste
