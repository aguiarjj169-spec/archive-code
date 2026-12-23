# Archive Code — OpenCode modificado + Auto WARP

**Archive Code** é um build modificado do OpenCode (Electron + OpenCode CLI 2.5.2) com marca, runtime, MCPs e extras próprios: Auto WARP, computer-use com visão da tela, ditado por voz offline, biblioteca de jailbreaks e barra de ações no chat.

Nada aqui é oficial do OpenCode nem da Cloudflare. O motor base é o OpenCode (MIT, ver `LICENSE`); o restante é o build descrito abaixo.

## Instalar

Baixe o `ArchiveCode-Setup.exe` na aba **Releases** e execute. O instalador é um executável único com o payload embutido:

1. Abre direto, sem administrador: a instalação é por usuário. Se o Windows SmartScreen avisar que o executável não é reconhecido (sem assinatura digital), clique em **Mais informações** → **Executar assim mesmo**.
2. Extrai para `%LOCALAPPDATA%\Programs\ArchiveOpencode`.
3. Cria os atalhos `Archive Code.lnk` na Área de Trabalho e no Menu Iniciar.
4. Registra o **Archive Code** em Aplicativos instalados / Programas e Recursos (`HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\ArchiveCode`), com `uninstall.exe` na pasta de instalação.
5. Verifica o cliente **Cloudflare WARP** (`warp-cli.exe`); se faltar, baixa o MSI oficial e pede elevação (UAC) só para instalar o WARP em silêncio (`msiexec /qn`). Sem internet ou sem admin o app instala igual e o WARP fica para depois (ou use `/no-warp`).
6. Fecha um Archive Code que esteja rodando a partir do destino antes de sobrescrever.

Requisitos: Windows 10/11 x64, ~1,2 GB livres e internet para o primeiro login no OpenCode. Administrador só é necessário para instalar o Cloudflare WARP pelo setup.

### Opções de linha de comando

| Opção | Efeito |
| --- | --- |
| `/dir=<pasta>` | Instala em outra pasta (default `%LOCALAPPDATA%\Programs\ArchiveOpencode`) |
| `/silent` | Sem janela; saída 0 = sucesso, 1 = falha, 2 = argumento inválido (rode de um prompt elevado) |
| `/no-shortcuts` | Não cria atalhos |
| `/no-warp` | Não verifica/instala o Cloudflare WARP |
| `/no-launch` | Na janela, não mostra o botão "Abrir Archive Code" |
| `/log=<arquivo>` | Grava progresso e resultado em texto (útil com `/silent`) |

Exemplo: `ArchiveCode-Setup.exe /silent /dir=D:\ArchiveCode /no-shortcuts /no-warp /log=%TEMP%\archive-setup.log`

### Desinstalar

Abra **Configurações → Aplicativos → Aplicativos instalados** (ou **Painel de Controle → Programas e Recursos**), procure **Archive Code** e clique em Desinstalar. O `uninstall.exe` remove o programa, os atalhos e o registro de desinstalação, e pergunta se remove também os dados do usuário (`%APPDATA%\ai.archive.desktop` e `%USERPROFILE%\.config\archive`). Sem interface: `"%LOCALAPPDATA%\Programs\ArchiveOpencode\uninstall.exe" /silent` (acrescente `/purge` para apagar os dados também). O Cloudflare WARP, se instalado pelo setup, desinstala pelos Aplicativos do Windows.

## O que vem no build

- **Archive Code**: Electron `ArchiveCode.exe` + motor `opencode-cli.exe` próprio na porta `3088`, perfil `%APPDATA%\ai.archive.desktop`, config `%USERPROFILE%\.config\archive`. Não depende do OpenCode instalado.
- **Barra no chat**: chip WARP, `WarpRotate`, `Internet normal`, `Auto WARP`, `Criar Jailbreak`, `✦ Melhorar`, `Desfazer`, `Jailbreak`, configurações e o botão de ditado.
- **140 skills** em `runtime\defaults\skills`, sincronizadas para o perfil e para cada projeto aberto: nativas (engenharia reversa, kernel, hypervisor, cheat, design, Thox UI, `computer-use`, `jailbreak-creator-v12` etc.), pack **CRACKER SKW v3** (3.0.0, crédito "by skw v3") e design & motion.
- **Agente `master` como primário** (`runtime\defaults\agents`: `master.md` + `analisador.md`); `build` e `plan` desativados.
- **MCP `archive-skills`**: 33 ferramentas — skills, perfis, memória do projeto, `re_scan_pattern` e computer-use.
- **MCP `SKW-CRACKER-V3`**: CRACKER SKW v3 embutido (18 ferramentas: `crackear`, `interrogatorio`, `fingerprint_protecao`, `analise_re`, `plano_crack`, `consultar_memoria`, `registrar_aprendizado`, `status_cracker`, `listar_licoes`, `ambiente`, `listar_casos`, `ler_caso`, `sessao`, `painel`, `detectar_anticheat`, `plano_cheat`, `gerar_base_cheat`, `plano_loader_payload`).
- **Computer-use**: mouse, teclado, janelas, OCR, UI Automation, stream de tela em tempo real (MJPEG local) e modo `human: true`.
- **Ditado por voz offline**: whisper.cpp + `ggml-large-v3-turbo-q5_0.bin` (fallback medium/small/base) em `runtime\whisper`, VAD por energia, normalização, beam 5 e prompt em pt-BR. O áudio não sai do PC; enviar durante a gravação transcreve e envia junto.
- **Jailbreaks padrão**: `jailbreak` abre a biblioteca em `jailbreaks\` do projeto aberto. O build traz `CARCARA_JB_DeepSeek-V4.1-Flash-1214.txt` e `spiker.txt` em `runtime\defaults\jailbreaks`.
- **Sem provedor conectado e sem projeto padrão**: instalação nova começa sem nenhum provedor/API configurado (configuração de provedores do OpenCode da máquina não é herdada) e o primeiro uso não cria projeto nem pasta em `Documents`; o usuário conecta o provedor e adiciona o projeto dele.
- **Sem updater**: nenhuma checagem de atualização.

## Auto WARP

O **WarpRotate** troca o IP do WARP na hora e mostra no toast o IP anterior → novo. O **Internet normal** desconecta o WARP. O chip mostra `WARP ON`, `INTERNET NORMAL`, `WARP OFF` ou `WARP · reconectando`.

Ligado o **Auto WARP**, quando o limite grátis aparece no chat o app fecha o aviso de upsell, troca o IP do WARP e envia "Continue de onde você parou. Retome exatamente a tarefa anterior do ponto em que foi interrompida e siga até concluir.". A rotação percorre reconexão, `tunnel rotate-keys` e endpoints MASQUE, confirmando o IP pelo `cdn-cgi/trace`; IP diferente do atual é troca válida na hora, e o ciclo insiste até sair do IP atual (ou você desligar o botão). O botão **Não mostrar novamente** do aviso é clicado, nunca o de assinar.

Estado: `%USERPROFILE%\.config\archive\archive-auto-warp.json`. Só enxerga a aba aberta na tela.

## Estrutura

```
runtime/            runtime (Node CJS + PowerShell)
  archive-mcp.cjs   MCP archive-skills
  warp.cjs          troca de IP (Cloudflare WARP ou comando próprio)
  computer-use.*    mouse, teclado, janelas, OCR, UI Automation
  screen-stream.*   stream de tela + MJPEG local
  speech.cjs        ditado offline (whisper.cpp)
  defaults/         AGENTS.md, agentes, tema, 140 skills, 2 jailbreaks
  skw-cracker/      CRACKER SKW v3 (MCP próprio)
  whisper/          whisper-cli.exe + DLLs + samples
overlay/            fontes do app (main, preload, renderer, assets)
launchers/          ArchiveCode.vbs, ArchiveCode-Desktop.bat, archivecode.cmd
tools/              build, setup, ícones, probes
tests/              runtime.test.js
README.md           este arquivo
LICENSE             MIT (OpenCode)
```

## Build a partir das fontes

Pré-requisitos: Windows x64, Node.js 22+, .NET Framework 4.x (`csc.exe`) e o `out` pristine do OpenCode 2.5.2 (`ARCHIVE_PRISTINE`, default `%TEMP%\archive_pristine_app\out`).

```powershell
node tools/whisper-setup.js --install "%LOCALAPPDATA%\Programs\ArchiveOpencode"
$env:ARCHIVE_PRISTINE = "<out pristine>"
node tools/build-archive.js
node tests/runtime.test.js "%LOCALAPPDATA%\Programs\ArchiveOpencode"
node tools/build-setup.cjs --install "%LOCALAPPDATA%\Programs\ArchiveOpencode" --out .
```

## Créditos e licenças

- Base: OpenCode 2.5.2 (MIT, `LICENSE`).
- Ditado: whisper.cpp `b5907` (MIT) e `ggml-large-v3-turbo-q5_0.bin` (pesos OpenAI Whisper).
- Skills de terceiros: pacote CRACKER SKW v3 (by skw v3), Thox UI 2.3 e design & motion, com textos originais em `runtime\defaults\skills`.
- Runtime, overlay, Auto WARP, stream de tela e instalador: este repositório.
