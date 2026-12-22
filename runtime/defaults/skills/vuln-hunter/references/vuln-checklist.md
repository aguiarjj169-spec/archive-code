# Crack Failure / Vulnerability Checklist

## Regra base
- Identificar versao/build/hash e superficie real.
- Mapear TODAS as falhas/gates; nao parar no primeiro.
- Separar: observacao, hipotese, confirmacao.
- Cada falha confirmada precisa de evidencia e local.

## Gates de licenca / trial / ativacao
- Strings: license, trial, expired, invalid, activated, serial, key, HWID, machine, subscription.
- Funcoes: verify/validate/check/license/auth/activate/isLicensed.
- Storage: registro, arquivo local, servico, DB local, token, certificado.
- Tempo: data do sistema, contador, dias restantes, N usos, primeira execucao.
- Feature flags: menu, export, save, qualidade, modulos premium, limite de projeto.

## Login / servidor / protocolo
- Auth local vs remota (quem decide de verdade).
- Token/sessao/assinatura/HMAC/nonce/replay.
- Resposta do servidor spoofavel no cliente?
- Endpoints de license/entitlement/update/telemetria.
- Fallback offline ou modo degradado.

## Integridade / anti-tamper / anti-debug
- CRC/hash/self-check de arquivo/section/memoria.
- Signature check, certificate pinning, packer, virtualizador.
- Anti-debug, anti-attach, anti-dump, timing, IsDebuggerPresent, syscall checks.
- Checks redundantes (startup, timer, antes de salvar/exportar).

## Binario / desktop
- Inputs: args, arquivos, clipboard, IPC, named pipes, sockets, env vars.
- Parsers: projeto, imagem, pacote, update, plugin.
- Memoria: overflow/OOB/UAF/format/double free (quando aplicavel).
- Privilégio/instalador: ACL fraca, service path, DLL hijack, updater inseguro.

## DLL / plugin / loader
- Exports usados pelo host.
- Search order / DLL hijack / proxy candidate.
- Funcoes de auth/init/licenca por nome e ordinal.
- Validacao de assinatura do modulo.

## Jogos / launchers
- Trust boundary cliente-servidor.
- Arquivos/config/save locais.
- Login, entitlement, DLC, unlock, currency, inventory, cooldowns.
- Launcher/updater/mod loader/plugin points.

## Web / Electron / mobile
- Web/Electron: ASAR, bundle JS, API local, CSP, preload, IPC.
- Mobile: storage, exported components, deeplinks, TLS/pinning, lib nativa.
- API: IDOR/BOLA/BFLA, input injection, SSRF, auth/session, logic/race.

## Saida minima por falha
- ID (F001...)
- Tipo
- Local exato
- Evidencia
- Gatilho
- Impacto no crack
- Contornavel? (sim/parcial/nao/depende-servidor)
- Rota recomendada (patch/hook/proxy/repack/keygen/forged-input/protocolo)

## Fechamento
- Listar todas as falhas encontradas.
- Listar redundancias (o mesmo gate em varios pontos).
- Marcar cobertura e pontos nao analisados.
- Entregar ordem recomendada para crack-anything.
