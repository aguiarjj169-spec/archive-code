# Crack Playbook (CRACKER SKW)

## 1) Triagem
- Confirmar alvo, hash, arquitetura (x86/x64), tipo.
- Rodar fingerprint: sections, entropy, imports, strings, packer.
- Definir: protegido? qual? gate local/remoto?

## 2) Rota por cenario

### Sem packer / gate local simples
- xref em strings de erro/sucesso.
- Encontrar compare/branch.
- Patch minimo / keygen / forged input.
- Validar em copia limpa.

### VMProtect
- Identificar se VM cobre funcao inteira ou trecho.
- Tentar bypass no boundary (antes/depois da VM), nao dentro da VM quando possivel.
- Usar tracing dinamico para capturar input/output do check.
- Se preciso: dump + rebuild + patch em imagem reconstruida.

### Themida / WinLicense
- Esperar anti-debug/VM/syscalls.
- Usar ambiente controlado e snapshot.
- Mapear OEP/unpack stage.
- Dump depois de desprotegido; reconstruir IAT.
- Aplicar crack no binario limpo/dumpado quando viavel.

### Trial/licenca local
- Encontrar fonte do estado (registro, arquivo, API, funcao).
- Patch de retorno/branch ou hook de funcao.
- Cobrir checks redundantes (startup, timer, save, export).

### DLL login/licenca
- Identificar exports chamados pelo host.
- Proxy DLL com forward + hook no ponto de decisao.
- Preservar ABI/assinatura.

### Electron/JS
- Extrair app.asar.
- Achar gate em JS.
- Patch e repack.
- Se native node addon: tratar como binario.

### Android
- APKTool/JADX para mapa.
- Frida para confirmar.
- Patch smali/lib nativa + repack/assinar.

### Remoto/server-side
- Separar o que e local do que e remoto.
- Crackear apenas boundary local comprovado.
- Se decisao e 100% servidor, reportar limite real e atacar superficie local/protocolo.

## 3) Regras de execucao
- Sempre preservar original.
- Registrar bytes originais antes de patch.
- Nao confiar em um unico patch point se houver redundancia.
- Validar: abre, passa gate, usa feature, reinicia.

## 4) Escalada
- Nivel 1: strings + patch.
- Nivel 2: debug + hook.
- Nivel 3: unpack/dump/devirt.
- Nivel 4: cadeia multi-camada + automacao.
