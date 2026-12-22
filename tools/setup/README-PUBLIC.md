# Archive Code — OpenCode modificado + mod WARP

**Archive Code** é um build modificado do OpenCode (Electron + OpenCode CLI 2.5.2) com visual e nome próprios, runtime próprio e alguns extras: mod WARP (com Auto WARP), MCPs embutidos, computer-use com visão da tela, ditado por voz offline, biblioteca de jailbreaks e uma barra de ações nova no chat.

Nada aqui é oficial do OpenCode nem da Cloudflare. O motor base é o OpenCode (MIT, ver `LICENSE`); o restante é o mod descrito abaixo.

## Instalar

Baixe o `ArchiveCode-Setup.exe` na aba **Releases** deste repositório e execute (duplo clique). O instalador é um executável único com o payload embutido e faz tudo sozinho:

1. O Windows pede permissão de administrador (UAC): clique **Sim**. A elevação é necessária para instalar o Cloudflare WARP por padrão; o Archive Code em si roda sem admin.
2. Extrai o Archive Code para `%LOCALAPPDATA%\Programs\ArchiveOpencode` (instalação por usuário).
3. Cria os atalhos `Archive Code.lnk` na Área de Trabalho e no Menu Iniciar.
4. Verifica se o cliente **Cloudflare WARP** está instalado (`warp-cli.exe`); se não estiver, baixa e instala o MSI oficial em silêncio (`msiexec /qn`). Sem internet o app instala igual e o WARP fica para depois (ou use `/no-warp` para não instalar).
5. Se já houver um Archive Code rodando a partir do destino, fecha antes de sobrescrever.

Requisitos: Windows 10/11 x64, conta de administrador para instalar, ~1,2 GB livres (o instalador precisa de ~2x durante a extração) e internet para o primeiro login no OpenCode.

### Opções de linha de comando

| Opção | Efeito |
| --- | --- |
| `/dir=<pasta>` | Instala em outra pasta (default `%LOCALAPPDATA%\Programs\ArchiveOpencode`) |
| `/silent` | Sem janela; código de saída 0 = sucesso, 1 = falha, 2 = argumento inválido (rode de um prompt elevado) |
| `/no-shortcuts` | Não cria atalhos |
| `/no-warp` | Não verifica/instala o cliente Cloudflare WARP |
| `/no-launch` | Na janela, não mostra o botão "Abrir Archive Code" |
| `/log=<arquivo>` | Grava o progresso e o resultado em texto (útil com `/silent`) |

Exemplo silencioso: `ArchiveCode-Setup.exe /silent /dir=D:\ArchiveCode /no-shortcuts /no-warp /log=%TEMP%\archive-setup.log`

### Desinstalar

Feche o app e apague a pasta de instalação, os dois atalhos `Archive Code.lnk`, e (se quiser remover também os dados) `%APPDATA%\ai.archive.desktop` e `%USERPROFILE%\.config\archive`. O Cloudflare WARP, se foi instalado pelo setup, é um programa separado e desinstala pelos Aplicativos do Windows.

## O que vem no build

- **Archive Code**: Electron `ArchiveCode.exe` + motor `opencode-cli.exe` próprio na porta `3088`, perfil `%APPDATA%\ai.archive.desktop`, config `%USERPROFILE%\.config\archive`. Não depende do OpenCode instalado na máquina.
- **Barra de ações no chat**: chip WARP, `WarpRotate`, `Internet normal`, `Auto WARP`, `Criar Jailbreak`, `✦ Melhorar`, `Desfazer`, `Jailbreak` e o botão de ditado por voz.
- **103 skills** em `runtime\defaults\skills` (design & motion, Thox UI, CRACKER SKW 2.3.0, `computer-use`, `jailbreak-creator-v12`, engenharia reversa, kernel, etc.), já sincronizadas para o perfil e para os projetos abertos.
- **Agente `master` como primário**: `runtime\defaults\agents` traz `master.md` (agente principal) e `analisador.md` (subagente). `build` e `plan` ficam desativados; também ficam disponíveis `general` e `explore`.
- **MCP `archive-skills`**: 33 ferramentas de skills, perfis, memória do projeto, `re_scan_pattern` e computer-use.
- **MCP `SKW-CRACKER-V2`**: pacote CRACKER SKW 2.3.0 embutido.
- **Computer-use com visão da tela**: mouse, teclado, janelas, OCR e UI Automation, com stream da tela em tempo real e modo `human: true` (movimento e digitação com ritmo natural).
- **Ditado por voz 100% offline**: whisper.cpp + modelo `ggml-small-q5_1.bin` em `runtime\whisper`. O áudio é capturado pelo microfone, transcrito na própria máquina e inserido no prompt — nada sai do PC. Se mandar a mensagem durante a gravação, o ditado termina, insere o texto e envia junto.
- **Biblioteca de jailbreaks**: modal no app lê `jailbreaks\` do projeto aberto, permite colar/salvar `.txt`, ativar (grava no `AGENTS.md` do perfil) e desativar. O build acompanha apenas `CARCARA_JB_DeepSeek-V4.1-Flash-1214.txt` em `runtime\defaults\jailbreaks`.
- **Sem updater**: nenhuma checagem de atualização, nenhum instalador baixado.

## Mod WARP (WarpRotate v2 + Auto WARP)

O mod opera o cliente oficial Cloudflare WARP (`warp-cli.exe`) por trás de dois controles na barra:

- **WarpRotate** (`runtime\warp.cjs`): troca o IP público de saída com estratégias em sequência — `disconnect`/`connect`, `tunnel rotate-keys` e `tunnel endpoint set` em endpoints MASQUE alternativos. A cada tentativa mede o IP real em `https://www.cloudflare.com/cdn-cgi/trace`, descarta IP repetido ou já queimado (`warp-burned.json` no perfil, com janela de expiração) e entrega o primeiro IP novo. No sucesso mostra `IP novo verificado`; em falha, `Não foi possível trocar o IP do WARP.`
- **Auto WARP — trabalha a noite toda sozinho** (toggle persistido em `%USERPROFILE%\.config\archive\archive-auto-warp.json`): ligue o toggle, mande o prompt e pode ir dormir. Quando a mensagem de limite grátis aparece no chat, ele fecha o aviso de upsell, chama o WarpRotate — que vai de estratégia em estratégia (`reconnect`, `rotate-keys`, endpoints MASQUE) descartando IP repetido, recente ou queimado até achar um IP novo — e, quando o IP muda de verdade, escreve sozinho no campo de texto a continuação "Continue de onde você parou. Retome exatamente a tarefa anterior do ponto em que foi interrompida e siga até concluir." e clica em Enviar. A IA volta a trabalhar. Se bater o limite de novo, o ciclo se repete, quantas vezes for preciso, sem timer e sem você na frente do PC.

Arquivos: `runtime\warp.cjs` (controller), `runtime\network.cjs` (configura o controller com o perfil real), `overlay\renderer\archive-custom.js` (chip, botões e ciclo do Auto WARP), `overlay\main\archive-custom.js` + `overlay\preload\index.cjs` (IPC `archive:warp`, `archive:rotate`, `archive:system`, `archive:auto-warp-get`, `archive:auto-warp-set`).

## Estrutura da pasta

```
ArchiveCode-Setup.exe        instalador (asset da Release, fora do git)
runtime/                     runtime do app (Node CJS + PowerShell)
  archive-mcp.cjs             MCP archive-skills (33 ferramentas)
  warp.cjs / network.cjs     mod WARP
  computer-use.cjs/.ps1      mouse, teclado, janelas, OCR, UI Automation (human:true)
  screen-stream.cjs/.ps1     stream de tela em tempo real + MJPEG local
  speech.cjs                 ditado offline (whisper.cpp)
  paths.cjs / project.cjs / providers.cjs / jailbreaks.cjs / archive-skills.cjs / ...
  defaults/                  AGENTS.md, agentes (master, analisador), tema, 103 skills, jailbreak CARCARA
  plugins/                   plugin agents-control
  skw-cracker/               pacote CRACKER SKW 2.3.0 (MCP próprio, dist + node_modules)
  whisper/                   whisper-cli.exe + DLLs (b5907) + samples (o modelo vai no payload)
overlay/                     fontes do app (main, preload, renderer, assets)
launchers/                   ArchiveCode.vbs, ArchiveCode-Desktop.bat, archivecode.cmd
tools/                       build, patch de marca/ícone, probe CDP, whisper-setup, setup/
tests/runtime.test.js        suíte de testes do runtime
README.md                    este arquivo
LICENSE                      MIT (OpenCode)
```

## Build a partir das fontes

Pré-requisitos: Windows x64, Node.js 22+ (o runtime embutido tem `node:sqlite`), .NET Framework 4.x (`csc.exe`) e uma instalação do motor OpenCode 2.5.2 com o `out` pristine extraído (o `build-archive.js` restaura o `out` do Electron a partir dele via `ARCHIVE_PRISTINE`, default `%TEMP%\archive_pristine_app\out`).

```powershell
# 1. motor de ditado (baixa whisper.cpp b5907 + modelo ~190 MB) e modelo na instalacao
node tools/whisper-setup.js --install "%LOCALAPPDATA%\Programs\ArchiveOpencode"

# 2. build do app (rebrand, patches de runtime, overlay, ícone, atalhos, validação)
$env:ARCHIVE_PRISTINE = "<caminho do out pristine>"
node tools/build-archive.js

# 3. testes do runtime (temporários, MCP, SKW, sync .opencode, WARP v2, launcher)
node tests/runtime.test.js "%LOCALAPPDATA%\Programs\ArchiveOpencode"

# 4. instalador (payload embutido em ArchiveCode-Setup.exe)
node tools/build-setup.cjs --install "%LOCALAPPDATA%\Programs\ArchiveOpencode" --out .
```

O passo 4 usa `robocopy`, `tar.exe` (bsdtar) e `csc.exe` do .NET Framework; gera `ArchiveCode-Setup.exe` na pasta indicada em `--out`. Teste de instalação limpa sem tocar no perfil: `ArchiveCode-Setup.exe /silent /dir=%TEMP%\archive-test /no-shortcuts /no-warp /log=%TEMP%\archive-setup.log`.

## Créditos e licenças

- Base: OpenCode 2.5.2 (Electron + OpenCode CLI) — MIT (`LICENSE`).
- Ditado: whisper.cpp `b5907` (MIT) e modelo `ggml-small-q5_1.bin` (MIT, weights OpenAI Whisper).
- Skills de terceiros: pack CRACKER SKW 2.3.0, Thox UI 2.3, pack de design & motion — mantidas com seus textos originais em `runtime\defaults\skills`.
- Runtime, overlay, mod WARP, stream de tela e instalador: parte deste repositório.
