---
id: ssl-pinning-bypass-lab
name: SSL Pinning Bypass Lab
description: Ative quando houver pinning/TLS/HTTPS bloqueando analise, MITM falhando, app recusando proxy, ou necessidade de interceptar API para engenharia reversa/crack. Cobre Frida/Objection/Proxifier/hooks WinHTTP/Schannel/OpenSSL/BoringSSL.
---

# SSL Pinning Bypass Lab

## Quando usar
- Proxy/MITM nao pega trafego HTTPS
- App acusa certificado invalido
- Precisa ver requests de login/licenca/update

## Estrategias
- **Windows**: hook WinHTTP/WinINet/Schannel (`CertVerifyCertificateChainPolicy`, `WinHttpSetOption`, `SSL_CTX_set_verify` em OpenSSL/BoringSSL).
- **Android**: Frida/Objection sslpinning disable, patch Network Security Config, hook TrustManager/OkHttp.
- **iOS/macOS**: hook SecTrustEvaluate/NSURLSession delegate/AFNetworking.
- **Electron**: flags/debug hooks no Chromium/Node.

## Fluxo
1. Identificar stack TLS (OpenSSL/BoringSSL/Schannel/Java/CFNetwork).
2. Escolher hook runtime primeiro (menos invasivo).
3. Confirmar captura no proxy.
4. Mapear endpoints de licenca/login/update/telemetria.

## Saida
- Stack TLS identificado
- Script/hook de bypass
- Endpoints mapeados
