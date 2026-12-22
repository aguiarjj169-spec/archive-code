# Protection Points (VMProtect / Themida / Obfuscators)

## Objetivo
Encontrar por onde entrar. O ponto fraco vale mais que atacar a VM inteira.

## VMProtect - pontos de entrada comuns
- **Boundary call:** funcao host chama trecho VM e recebe bool/status. Hookar/patchar retorno no host.
- **API calls ao redor da VM:** registro, arquivo, tempo, rede, crypto. Interceptar dados de entrada/saida.
- **Checks duplicados:** um virtualizado, outro normal. Pegar o normal.
- **Strings/config fora da VM:** nome de produto, trial days, URLs, flags.
- **Pos-VM branch:** `test/al,jz/jnz` logo apos retorno da rotina protegida.
- **Anti-debug local:** neutralizar apenas o necessario para trace/dump.

## Themida/WinLicense - pontos de entrada comuns
- **OEP real / codigo restaurado:** dump apos descompressao/desvirtualizacao.
- **IAT rebuild:** recuperar imports para analise/patch.
- **Licenca/HWID:** geralmente consulta registro/arquivo/API; seguir fonte do estado.
- **Timing/anti-debug:** patch seletivo, snapshot VM, evitar deteccao por excesso.
- **Integridade:** identificar ranges checados; patch fora do range ou hook runtime.

## Ofuscadores .NET
- Control flow flattening: de4dot/deobfuscator, restaurar fluxo.
- Strings criptografadas: hook decrypt/trace retorno.
- Anti-tamper: remover check antes de patch estatico.
- Metodos dinamicos: capturar IL em runtime.

## JS/Electron
- ASAR/bundle minificado: extrair, beautify, localizar gate.
- Strings/keys hardcoded: achar endpoint/flag.
- Native addon: tratar como binario (VMProtect/Themida possivel).

## Sinais de vulnerabilidade de crack
- "License valid/invalid" decidido em 1 branch.
- Retorno de funcao unico (0/1) controlando acesso.
- Leitura de arquivo/registro antes do bloqueio.
- Recheck por timer (da para matar no ponto certo).
- Feature flag local.
- Checagem remota mas com fallback local inseguro.

## Evidencia minima
- Protetor detectado + confianca
- Ponto fraco (onde/por que e fraco)
- Entrada escolhida
- Bytes/offset/funcao/API
- Risco de integridade/anti-debug
- Validacao
