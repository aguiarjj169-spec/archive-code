# MTA AC Map (superficie pratica)

## Componentes
- **FairPlayKD**: driver/servico kernel-side (load/drop/start/heartbeat).
- **netc.dll**: modulo user-mode com checks, reports e inicializacao.
- **Cliente MTA/GTA**: processo alvo, hooks D3D9/rede, entidades/ponteiros.

## Funcoes/pontos citados (confirmar por build)
- `AC_ValidateLua`
- `AntiCheat__CheckHookingFunction`
- `AC__SendClientKick`
- `AC_InitCrashAntiCheatNewFunctionByXoreit`
- `NetC_AddNetReportLogRaw`
- `AddACLogPathHook`
- `GenerateSerial`

> Regra: nomes podem variar por build. Confirmar por strings/xrefs/assinatura, nao por nome apenas.

## Vetores de bypass

### FairPlayKD
- Kill antes do load.
- Bloquear drop do `.sys`.
- Patchear caller no `netc.dll` que inicia/carrega.
- Driver proprio para neutralizar (risco/visibilidade maior; validar ambiente).

### netc.dll
- Patch retorno/branch das funcoes de check.
- Hook inline (salvar original) nas funcoes alvo.
- Desviar report/log para no-op.
- Nao remover checks cegamente se houver dependencia de init.

### Telemetria
- Cortar envio/log no ponto de coleta (raw/log path).
- Verificar se ha multiplos sinks (arquivo, rede, callback).

### HWID/serial
- Interceptar `GenerateSerial` e fontes (mount point, volume id, adapters, handles).
- Spoof consistente na mesma sessao.

## Sinais de deteccao
- Hook detection (prologo alterado).
- Integridade/checksum de regiao.
- Heap scan.
- VEH/call stack estranha.
- Handle scan / ObRegisterCallbacks.
- Mismatch de serial/hwid.

## Checklist rapido
- [ ] Build identificado (hashes)
- [ ] FairPlayKD status mapeado
- [ ] netc.dll base/endpoints mapeados
- [ ] report/log desativado
- [ ] hooks com cleanup
- [ ] spoof consistente
- [ ] write UD validado
