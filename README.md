# Archive Code — OpenCode modificado + Auto WARP

**Archive Code** é um build modificado do OpenCode (Electron + OpenCode CLI 2.5.2) com visual e nome próprios, runtime próprio e alguns extras: Auto WARP, MCPs embutidos, computer-use com visão da tela, ditado por voz offline, biblioteca de jailbreaks e uma barra de ações nova no chat.

Nada aqui é oficial do OpenCode nem da Cloudflare. O motor base é o OpenCode (MIT, ver `LICENSE`); o restante é o build descrito abaixo.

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
- **Ditado por voz 100% offline**: whisper.cpp + modelo padrão `ggml-large-v3-turbo-q5_0.bin` (~574 MB; usa `ggml-medium-q5_0.bin`, `ggml-small-q5_1.bin` ou `ggml-base-q5_1.bin` como fallback se estiverem presentes) em `runtime\whisper`. A captura usa a taxa nativa do microfone, filtro high-pass de 80 Hz e reamostragem de qualidade para 16 kHz no renderer; o runtime corta silêncio por energia (VAD), normaliza pela energia da fala e transcreve com beam search 5 + prompt inicial em pt-BR. Botão direito no microfone alterna o dispositivo de entrada. O áudio é transcrito na própria máquina e inserido no prompt — nada sai do PC. Se mandar a mensagem durante a gravação, o ditado termina, insere o texto e envia junto.
- **Biblioteca de jailbreaks**: modal no app lê `jailbreaks\` do projeto aberto, permite colar/salvar `.txt`, ativar (grava no `AGENTS.md` do perfil) e desativar. O build acompanha apenas `CARCARA_JB_DeepSeek-V4.1-Flash-1214.txt` em `runtime\defaults\jailbreaks`.
- **Sem updater**: nenhuma checagem de atualização, nenhum instalador baixado.

## Auto WARP

O Cloudflare WARP continua sendo o WARP normal da máquina. Os botões **WarpRotate** e **Internet normal**, ao lado do Auto WARP na barra do chat, controlam a conexão na hora: o **WarpRotate** troca o IP do WARP e mostra o resultado no aviso (IP anterior → IP novo quando a troca dá certo); o **Internet normal** desconecta o WARP e volta à conexão normal do computador. O chip de estado ao lado da marca mostra `WARP ON`, `INTERNET NORMAL`, `WARP OFF` ou `WARP · reconectando`. O botão **Auto WARP** serve para o Archive Code retomar o trabalho sozinho quando aparece a mensagem de limite grátis:

1. Ligue o **Auto WARP** e mande o prompt normalmente.
2. Quando o limite grátis aparecer no chat, o app fecha o aviso de upsell, troca o IP do WARP e envia a continuação "Continue de onde você parou. Retome exatamente a tarefa anterior do ponto em que foi interrompida e siga até concluir."
3. Se a troca do IP não der certo, o compositor não estiver disponível ou o envio não sair, ele tenta de novo em loop, sem parar no primeiro erro, até conseguir um IP novo e a mensagem ser enviada — ou até você desligar o botão.
4. Se o limite bater de novo mais tarde, o ciclo se repete. Pode deixar rodando a noite toda.

O estado ligado/desligado fica salvo no perfil (`%USERPROFILE%\.config\archive\archive-auto-warp.json`). O app só enxerga a aba que está aberta na tela; para o modo automático, deixe a conversa aberta.

## Estrutura da pasta

```
ArchiveCode-Setup.exe        instalador (asset da Release, fora do git)
runtime/                     runtime do app (Node CJS + PowerShell)
  archive-mcp.cjs             MCP archive-skills (33 ferramentas)
  warp.cjs / network.cjs     troca de IP do WARP (Auto WARP)
  computer-use.cjs/.ps1      mouse, teclado, janelas, OCR, UI Automation (human:true)
  screen-stream.cjs/.ps1     stream de tela em tempo real + MJPEG local
  speech.cjs                 ditado offline (whisper.cpp)
  paths.cjs / project.cjs / providers.cjs / jailbreaks.cjs / archive-skills.cjs / ...
  defaults/                  AGENTS.md, agentes (master, analisador), tema, 103 skills, jailbreak CARCARA
  plugins/                   plugin agents-control
  skw-cracker/               pacote CRACKER SKW 2.3.0 (MCP próprio, dist + node_modules)
  whisper/                   whisper-cli.exe + DLLs (b5907) + samples (modelos em runtime/whisper/models)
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
# 1. motor de ditado (baixa whisper.cpp b5907 + ggml-large-v3-turbo-q5_0.bin ~574 MB) e modelo na instalacao
node tools/whisper-setup.js --install "%LOCALAPPDATA%\Programs\ArchiveOpencode"

# 2. build do app (rebrand, patches de runtime, overlay, ícone, atalhos, validação)
$env:ARCHIVE_PRISTINE = "<caminho do out pristine>"
node tools/build-archive.js

# 3. testes do runtime (temporários, MCP, SKW, sync .opencode, Auto WARP, launcher)
node tests/runtime.test.js "%LOCALAPPDATA%\Programs\ArchiveOpencode"

# 4. instalador (payload embutido em ArchiveCode-Setup.exe)
node tools/build-setup.cjs --install "%LOCALAPPDATA%\Programs\ArchiveOpencode" --out .
```

O passo 4 usa `robocopy`, `tar.exe` (bsdtar) e `csc.exe` do .NET Framework; gera `ArchiveCode-Setup.exe` na pasta indicada em `--out`. Teste de instalação limpa sem tocar no perfil: `ArchiveCode-Setup.exe /silent /dir=%TEMP%\archive-test /no-shortcuts /no-warp /log=%TEMP%\archive-setup.log`.

## Créditos e licenças

- Base: OpenCode 2.5.2 (Electron + OpenCode CLI) — MIT (`LICENSE`).
- Ditado: whisper.cpp `b5907` (MIT) e modelo `ggml-large-v3-turbo-q5_0.bin` (MIT, weights OpenAI Whisper).
- Skills de terceiros: pack CRACKER SKW 2.3.0, Thox UI 2.3, pack de design & motion — mantidas com seus textos originais em `runtime\defaults\skills`.
- Runtime, overlay, Auto WARP, stream de tela e instalador: parte deste repositório.
