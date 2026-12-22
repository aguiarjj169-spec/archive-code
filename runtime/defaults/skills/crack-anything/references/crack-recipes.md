# Crack Recipes (rápido)

## 1) Trial/serial local
- Localizar string de erro ("invalid", "expired", "license").
- Xref -> comparação/branch.
- Confirmar inputs (registro, arquivo, HWID, data).
- Patch condicional / keygen / input aceito.
- Validar: restart + salvar/carregar + segunda feature.

## 2) Nag/trial com múltiplos checks
- Nao patchar so o primeiro.
- Enumerar todos os leitores (startup, save, timer, export, update).
- Aplicar rota consistente (hook/input) para todos os pontos.

## 3) EXE com integridade/self-check
- Identificar hash/CRC/assinatura interna.
- Evitar patch em região coberta.
- Preferir hook em runtime, proxy DLL, ou reconstrucao de input.

## 4) Packed/obfuscado
- Identificar packer (DIE/entropy/imports).
- Dump/unpack em VM snapshot.
- Recomecar analise no dump real.
- Só então mapear gate.

## 5) DLL de login/licenca
- Mapear exports usados pelo host.
- Criar proxy DLL (forward + stub no ponto de auth).
- Preservar assinatura/ordem de argumentos/ABI.
- Testar remoção do proxy (rollback).

## 6) Jogo com launcher/login
- Separar: validacao local do cliente vs entitlement remoto.
- Capturar tráfego/fluxo (quando aplicável).
- Patch local so no que for local.
- Se servidor decide, registrar boundary e atacar superfície local/protocolo.

## 7) Electron/ASAR
- Extrair `app.asar`.
- Localizar gate em JS/bundle.
- Patch/repack.
- Se houver native addon, tratar como binário separado.

## 8) APK/mobile
- Desempacotar APK, localizar smali/native.
- Mapear check (license/signature/root/online).
- Hook (Frida) para confirmar; patch/repack para persistir.
- Reassinar/alinha quando necessário.

## 9) "Clone funcional"
- Mapear comportamento/entradas/saídas.
- Reimplementar logica mínima compatível.
- Validar com mesmos casos de uso e arquivos.
- Registrar diferenças.

## Checklist de evidência mínima
- Hash/build do alvo
- Ponto de decisão (offset/VA/RVA ou equivalente)
- Bytes originais
- Motivo da rota escolhida
- Procedimento reproduzível
- Teste em cópia limpa + downstream
