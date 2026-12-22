# Security Checklist (caca de vulnerabilidades)

## Base
- Identificar stack, versao, superficie e dados sensiveis.
- Separar: observacao, hipotese, confirmada.
- Toda confirmada precisa de evidencia e local.

## Web/API
- Auth/AuthZ: IDOR/BOLA/BFLA, privilege escalation, missing ownership check.
- Sessao/token: JWT fraco, expiracao, revogacao, cookie flags, CSRF.
- Injecao: SQL/NoSQL/command/template/LDAP/path traversal.
- XSS: reflected/stored/DOM, encoding/sanitizacao.
- SSRF/upload: URL interna, metadata, tipo/tamanho/path do arquivo.
- Negocio/logica: race, replay, bypass de fluxo, limite/preco/quantidade.

## Codigo/Backend
- Validacao de input e output encoding.
- Erros/exception: leak de stack/segredos.
- Segredos hardcoded, env exposto, logs sensiveis.
- Crypto insegura, random fraco, comparacao timing.
- File handling: traversal, overwrite, symlink/TOCTOU.
- SSRF/RCE/deserializacao insegura.

## Frontend/Mobile/Desktop
- XSS, postMessage inseguro, storage de segredo.
- Deep link/IPC/exported components.
- TLS/pinning/cleartext, certificate validation.
- Permissoes excessivas, dados em backup/log.

## Infra/Config
- CORS, CSP, HSTS, headers de seguranca.
- Debug/admin endpoints expostos.
- Credenciais default, portas/servicos abertos.
- Permissoes de arquivo/pasta/servico.

## Dependencias
- CVEs conhecidas, versoes desatualizadas.
- Scripts de install/build inseguros.
- Typosquatting/confusao de pacote.

## Saida por achado
- ID (V001)
- Severidade
- Local
- Evidencia
- Impacto
- Correcao recomendada/aplicada
- Como validar
