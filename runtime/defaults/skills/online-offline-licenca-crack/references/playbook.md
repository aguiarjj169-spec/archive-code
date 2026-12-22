# Licença Online/Offline - Playbook

## Objetivo
Quebrar gate de licença/trial/login de forma evidenciada, respeitando boundary local/remoto.

## Classificação
- **Local**: validação no binário/arquivo/registro.
- **Online**: servidor decide.
- **Misto**: servidor valida, cliente aplica (melhor alvo).

## Fluxo
1. Identificar sintoma: expirado, inválido, sem login, feature bloqueada.
2. Mapear chamadas: arquivo, registry, tempo, rede, crypto.
3. Achar decisão: bool/enum/exception/branch.
4. Escolher rota:
   - Local: patch/keygen/hook/patch de retorno.
   - Misto: hook resposta/parsing/flag local/proxy local.
   - Online puro: documentar limite real; atacar cache/fallback local se existir.
5. Validar restart/rede ligada/desligada.

## Sinais úteis
- APIs: `GetSystemTime`, `RegQueryValue`, `WinHttp*`, `curl`, `SSL_read`.
- Strings: `expired`, `trial`, `invalid license`, `unauthorized`, `subscription`.

## Evidência
- gate (função/RVA)
- tipo (local/online/misto)
- rota aplicada
- teste antes/depois
