---
id: loader-server-payload-crack
name: Loader + Payload no Servidor (Assinatura/Server-Gated)
description: Ative quando o cheat/programa usa loader que baixa o payload/modulo/cheat do servidor depois do login, e o servidor so entrega para assinatura paga/conta autorizada. Cobre captura de trafego, engenharia do protocolo/auth, dump do payload em sessao legitima, emulacao de servidor, patch do loader para carregar payload local, hook de download/decrypt/map e validacao. Use para cracks onde o binario real nao vem no instalador.
---

# Loader com Payload no Servidor (Server-Gated)

## Quando usar
- Loader pequeno faz login/licenca e so depois baixa o cheat (DLL/EXE/shellcode/sys/driver).
- O servidor valida assinatura paga/conta/HWID/token antes de entregar o payload.
- Sem login valido o loader nao recebe o binario real (so erro, nada, ou stub).
- Atualizacoes frequentes: cada login baixa versao nova.

## Verdade operacional (mapear antes)
Separar em 3 coisas:
1. **Auth/entitlement** (quem pode) - local ou remoto.
2. **Entrega do payload** (o que e entregue) - URL/API, formato, criptografia, compressao, assinatura.
3. **Carga local** (o que o loader faz com o payload) - salva em disco, decrypt em memoria, manual map, injecao, driver load.

Se o servidor NUNCA entrega o payload sem assinatura real, nao existe bypass magico local para "inventar" o payload. A rota vira: obter payload legitimo 1 vez (sessao autorizada) e depois crackear o loader para aceitar payload local/replay.

## Fluxo de ataque (ordem)
1. **Recon do loader**
   - Hash, imports (WinHTTP/WinINet/curl/WS2_32/Crypt*/BCrypt), strings (URL, /api, login, license, download, token, hwid, version).
   - Identificar se e packado/protegido (Themida/VMProtect etc) antes de RE.
2. **Capturar trafego (ambiente controlado)**
   - Proxy (Fiddler/mitmproxy/Burp) + Wireshark; logar DNS/TLS SNI/endpoints.
   - Se tiver pinning: hook `WinHttpSendRequest/WinHttpReceiveResponse`, `HttpSendRequest*`, `SSL_read/SSL_write`, `BCryptDecrypt`, ou funcoes de verify cert.
   - Registrar: request de login, resposta (token/session), request de download, resposta (bytes/JSON/base64/chunked).
3. **Mapear protocolo**
   - Campos: user/pass, HWID, serial, token, version, game/build, assinatura/HMAC.
   - Onde o token nasce e onde e validado.
   - Se resposta e JSON com URL assinada, blob base64, ou binario criptografado.
4. **Identificar gate real (local vs remoto)**
   - **Local**: loader decide por `if (licensed) download();` ou confere flag local -> patch/hook.
   - **Remoto**: servidor decide e so manda bytes se valido -> precisa payload capturado/replay/emulador.
   - Provar com evidencia: sem token valido servidor retorna 401/403/empty; com token retorna blob.
5. **Obter payload (quando servidor gateia)**
   - Em sessao legitima/autorizada: quebrar no ponto apos download e antes de decrypt/map; dump dos bytes.
   - Pontos comuns: `BCryptDecrypt/CryptDecrypt`, `VirtualAlloc/VirtualProtect/WriteProcessMemory`, `CreateFileWrite` temporario, manual mapper.
   - Salvar: payload bruto, payload decifrado, metadata (versao, hash, endpoint, key/iv se visivel).
6. **Rotas de crack (escolher a menor que fecha)**
   - **A. Loader carrega arquivo local** (melhor quando payload ja foi obtido): patch/hook no caminho de download para ler `payload.bin` local; pular request.
   - **B. Emulador de servidor local**: subir server local que responde o mesmo protocolo; redirecionar host (hosts file/proxy/hook `connect/getaddrinfo/WinHttpConnect`) para `127.0.0.1`; devolver payload capturado.
   - **C. Hook de resposta**: interceptar funcao que recebe body/decifra e substituir por buffer do payload capturado.
   - **D. Replay**: se token/URL e reutilizavel e payload nao muda, replay do request capturado (raro; geralmente expira).
   - **E. Patch de gate local**: se o loader so checa "assinatura ativa" localmente mas payload vem junto/estatico, patchar check.
   - **F. Dump+repack**: dumpar modulo final mapeado/injetado e criar loader proprio (ou patchar loader original para mapear dump).
7. **Lidar com criptografia/assinatura do payload**
   - Se payload cifrado com chave fixa no loader: extrair chave/IV do binario (xref em BCrypt/Crypt/AES routines).
   - Se chave vem do servidor: capturar em sessao legitima (hook decrypt API / log buffer).
   - Se payload assinado: bypass verificador local (patch verify) ou substituir por payload cujo hash/confere com o esperado.
8. **Persistencia da quebra (updates)**
   - Guardar assinatura/padrao do gate (AOB) e offset do "load local / skip download".
   - Se loader auto-atualiza: desativar update ou patchar updater tambem.
   - Documentar: endpoint, formato, como extrair payload, como aplicar.

## Pontos de hook/breakpoint (Windows)
- Rede: `WinHttpConnect`, `WinHttpOpenRequest`, `WinHttpSendRequest`, `WinHttpReadData`, `InternetConnect*`, `HttpOpenRequest*`, `InternetReadFile`, `send/recv`, `WSAConnect`.
- TLS/pinning: `CertVerifyCertificateChainPolicy`, `WinVerifyTrust`, `SSL_CTX_set_verify` (OpenSSL), callbacks de pin.
- Cripto: `BCryptDecrypt/Encrypt`, `CryptDecrypt/Encrypt`, `CryptImportKey`.
- Memoria/carga: `VirtualAlloc`, `VirtualProtect`, `WriteProcessMemory`, `CreateThread`, `LoadLibrary*`, `GetProcAddress`.
- Arquivo/temp: `CreateFileW/WriteFile` (payload dropado).

## Artefatos para salvar
- `capture.pcapng` / HAR / log de proxy.
- `requests.txt` com endpoint, headers, body, response.
- `payload_encrypted.bin` e `payload_decrypted.bin` (se obtido em sessao autorizada).
- `notes.md`: hash do loader, versao, endpoints, key/iv (se houver), ponto de patch/hook.

## Validacao
- Loader modificado carrega payload local/emulado sem pedir assinatura.
- Funciona offline (se rota local/emulador).
- Funciona apos restart.
- Se atualizou, AOB/padrao ainda acha o gate (ou documentar o que mudou).

## Erros comuns
- Confundir "precisa de internet" com "nao da pra crackear localmente": muitas vezes da pra emular servidor.
- Tentar patchar auth e esquecer que o payload nem veio.
- Nao dumpar payload decifrado (so criptografado) sem pegar a chave.
- Quebrar pinning e nao logar o body real.
- Esquecer integridade do loader (self-check) ao patchar.
