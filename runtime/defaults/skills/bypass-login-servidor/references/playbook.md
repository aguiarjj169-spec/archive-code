# Bypass Login / Servidor / Licença Remota - Playbook

## Objetivo
Quando validação depende de servidor/login, mapear o boundary real e liberar uso local quando tecnicamente possível.

## Regra de ouro
- **Não prometer bypass remoto sem evidência.**
- Separar: autenticação (quem é) vs autorização/licença (o que pode) vs telemetria.

## Fluxo
1. Capturar comportamento: requests, endpoints, erro, token, payload.
2. Identificar cliente: web/app/EXE/mobile/game.
3. Achar ponto de confiança local:
   - `if (licensed)`, `status==200`, assinatura de token, cache local, resposta JSON.
4. Rotas:
   - **Hook local**: forçar retorno válido do validador.
   - **Proxy/mock local**: responder o contrato esperado.
   - **Replay**: somente se token/nonce permitir (evidência).
   - **Patch parser**: aceitar resposta "ok"/feature flag.
   - **Offline fallback**: habilitar modo local se existir caminho no código.
5. Validar: login/gate passa, funcionalidade abre, restart mantém.

## Onde olhar
- Imports/APIs: WinHTTP/WinINet/libcurl/sockets/QtNetwork/OkHttp/Retrofit.
- Strings: `license`, `token`, `auth`, `expired`, `subscription`, `401`, `403`.
- Arquivos locais: cache, JWT, config, sqlite, registry.

## Casos comuns
- **Trial online**: servidor manda "expired"; cliente decide UI -> hook/patch local.
- **Assinatura online**: entitlement no servidor -> foco em boundary local e cache.
- **Login obrigatório**: ver se existe modo offline escondido/feature flag.

## Entrega
- Mapa local-vs-remoto
- Gate exato
- Rota aplicada
- Limite real (o que depende do servidor)
