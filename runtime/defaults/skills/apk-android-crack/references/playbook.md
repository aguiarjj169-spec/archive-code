# APK / Android Crack - Playbook

## Objetivo
Destravar/licença/login/assinatura/feature em app Android com evidência e pacote funcional.

## Fluxo
1. **Triagem**: APK/AAB, package, versão, arquitetura (arm64/armv7/x86), se tem split APK.
2. **Análise estática**:
   - `jadx` para Java/Kotlin (gate de licença/login/premium).
   - `apktool` para smali/resources/manifest.
   - procurar: `license`, `premium`, `isPro`, `verify`, `signature`, `trial`, `purchase`, `login`.
3. **Proteções comuns**:
   - assinatura/integridade (Signature check, Play Integrity, SafetyNet/Play Integrity API).
   - root/debug/emu detection.
   - SSL pinning.
   - native `.so` com validação.
4. **Escolher rota**:
   - Smali patch (branch/return true/false) quando gate local.
   - Hook runtime (Frida/Objection) pra confirmar e/ou bypass dinâmico.
   - Patch em `.so` (Ghidra/IDA/rizin) quando lógica nativa.
   - Repack + re-sign (debug key) para teste local.
5. **Repack**:
   - `apktool d app.apk -o app_src`
   - patch
   - `apktool b app_src -o app_mod.apk`
   - `zipalign` + `apksigner` (ou uber-apk-signer).
6. **Validar**: instala, abre, fluxo bloqueado liberado, sem crash.

## Comandos base (exemplos)
```bash
jadx -d out_jadx app.apk
apktool d app.apk -o app_src
apktool b app_src -o app_mod_unsigned.apk
zipalign -p 4 app_mod_unsigned.apk app_mod.apk
apksigner sign --ks debug.keystore app_mod.apk
```

## Frida (confirmação rápida)
```js
Java.perform(() => {
  const Cls = Java.use('com.app.LicenseManager');
  Cls.isPremium.implementation = function() { return true; }
});
```

## Armadilhas
- Split APK: precisa instalar conjunto certo (bundletool/apks).
- Integrity remota: mapear boundary local vs servidor.
- Ofuscação (R8/ProGuard): usar fluxo/strings/runtime, não nome.
