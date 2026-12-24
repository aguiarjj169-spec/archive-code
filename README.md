# Archive Code — OpenCode modificado + Auto WARP (v2.6.0 Windows)

**Archive Code** é um build modificado do OpenCode (Electron + OpenCode CLI) com marca, runtime, MCP e extras próprios: Auto WARP, computer-use com visão da tela, ditado por voz offline com modelo único, biblioteca de jailbreaks, dashboard OLED, agentes por etapa, autocorreção em pt-BR, continuação automática, catálogo de APIs grátis e auto update pelo GitHub.

Distribuições no repositório:

- **Windows** (release `v2.6.0`): base OpenCode 2.5.2 (Electron + CLI) e build Archive Code 2.6.0, instalador `ArchiveCode-Setup.exe`.
- **Linux x86_64** (release `v2.5.4`): base OpenCode Desktop 2.5.1 (Electron 2.5.1 + CLI 2.5.1) e mod Archive Code 2.5.4, AppImage `ArchiveCode-linux-x86_64.AppImage`. Não foi alterado neste update.

Nada aqui é oficial do OpenCode nem da Cloudflare. O motor base é o OpenCode (MIT, ver `LICENSE`); o restante é o build descrito abaixo.

## Instalar (Windows)

Baixe o `ArchiveCode-Setup.exe` na aba **Releases** e execute. O instalador é um executável único com o payload embutido:

1. Abre direto, sem administrador: a instalação é por usuário. Se o Windows SmartScreen avisar que o executável não é reconhecido (sem assinatura digital), clique em **Mais informações** → **Executar assim mesmo**.
2. Extrai para `%LOCALAPPDATA%\Programs\ArchiveOpencode`.
3. Cria os atalhos `Archive Code.lnk` na Área de Trabalho e no Menu Iniciar.
4. Registra o **Archive Code** em Aplicativos instalados / Programas e Recursos (`HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\ArchiveCode`), com `uninstall.exe` na pasta de instalação.
5. Verifica o cliente **Cloudflare WARP** (`warp-cli.exe`); se faltar, baixa o MSI oficial e pede elevação (UAC) só para instalar o WARP em silêncio (`msiexec /qn`). Sem internet ou sem admin o app instala igual e o WARP fica para depois (ou use `/no-warp`).
6. Fecha um Archive Code que esteja rodando a partir do destino antes de sobrescrever (ou passe `/wait-pid=<pid>` para esperar o app antigo fechar antes de extrair).

Requisitos: Windows 10/11 x64, ~1,2 GB livres e internet para o primeiro login no OpenCode. Administrador só é necessário para instalar o Cloudflare WARP pelo setup.

### Atualização automática

O app consulta os releases do GitHub (`aguiarjj169-spec/archive-code`) 12 s após abrir e a cada 6 h, escolhe a maior versão estável que tenha `ArchiveCode-Setup.exe`, baixa para `%TEMP%\archive-update`, confere o SHA-256 publicado (asset `.sha256` ou `digest` do GitHub), executa o setup com `/silent /no-launch /wait-pid=<pid do app>` e fecha o app para a instalação terminar. Offline não quebra nada: a checagem é silenciosa e tenta de novo depois. `ARCHIVE_DISABLE_UPDATE=1` desliga; `ARCHIVE_UPDATE_API` sobrescreve a URL da API. O estado também aparece no Painel → **Atualizações**, com botão de verificar/instalar na hora.

### Opções de linha de comando

| Opção | Efeito |
| --- | --- |
| `/dir=<pasta>` | Instala em outra pasta (default `%LOCALAPPDATA%\Programs\ArchiveOpencode`) |
| `/silent` | Sem janela; saída 0 = sucesso, 1 = falha, 2 = argumento inválido (rode de um prompt elevado) |
| `/no-shortcuts` | Não cria atalhos |
| `/no-warp` | Não verifica/instala o Cloudflare WARP |
| `/no-launch` | Na janela, não mostra o botão "Abrir Archive Code" |
| `/wait-pid=<pid>` | Espera o processo indicado (o app antigo) sair antes de extrair; mata após 20 s se preciso |
| `/log=<arquivo>` | Grava progresso e resultado em texto (útil com `/silent`) |

Exemplo: `ArchiveCode-Setup.exe /silent /dir=D:\ArchiveCode /no-shortcuts /no-warp /log=%TEMP%\archive-setup.log`

### Desinstalar

Abra **Configurações → Aplicativos → Aplicativos instalados** (ou **Painel de Controle → Programas e Recursos**), procure **Archive Code** e clique em Desinstalar. O `uninstall.exe` remove o programa, os atalhos e o registro de desinstalação, e pergunta se remove também os dados do usuário (`%APPDATA%\ai.archive.desktop` e `%USERPROFILE%\.config\archive`). Sem interface: `"%LOCALAPPDATA%\Programs\ArchiveOpencode\uninstall.exe" /silent` (acrescente `/purge` para apagar os dados também). O Cloudflare WARP, se instalado pelo setup, desinstala pelos Aplicativos do Windows.

## Instalar no Linux (AppImage) — release `v2.5.4`, inalterado

Baixe o `ArchiveCode-linux-x86_64.AppImage` e o `ArchiveCode-linux-x86_64.AppImage.sha256` no release **`v2.5.4`**, na mesma aba de assets do `ArchiveCode-Setup.exe` (Windows).

Requisitos: Linux x86_64 com interface gráfica (X11 ou Wayland via XWayland), FUSE 2 para executar o AppImage direto, ~1,2 GB livres e internet para o primeiro login no OpenCode. O ambiente gráfico precisa ser capaz de rodar Electron/Chromium x86_64.

1. Confira o SHA-256, na mesma pasta do AppImage: `sha256sum -c ArchiveCode-linux-x86_64.AppImage.sha256`.
2. Torne executável: `chmod +x ArchiveCode-linux-x86_64.AppImage`.
3. Execute: `./ArchiveCode-linux-x86_64.AppImage`. Sem FUSE 2 (`libfuse.so.2`) o runtime do AppImage não monta: rode `./ArchiveCode-linux-x86_64.AppImage --appimage-extract` e depois `./squashfs-root/AppRun` (ou instale `libfuse2`/`fuse2` da sua distro).
4. O AppRun também adiciona `--no-sandbox` sozinho quando `unshare -Ur true` não está disponível (binário ausente ou user namespaces desabilitados). O desktop entry embutido é `ai.archive.desktop.desktop` (`Exec=AppRun --no-sandbox %U`, `Icon=ai.archive.desktop`, `StartupWMClass=archive-code`); os ícones ficam em `usr/share/icons/hicolor/{32x32,64x64,128x128}/apps/ai.archive.desktop.png` e a raiz traz os symlinks `.DirIcon` e `ai.archive.desktop.png`.

Dados e caminhos no Linux (XDG):

| O quê | Caminho |
| --- | --- |
| Perfil do app | `${XDG_DATA_HOME:-~/.local/share}/ai.archive.desktop` |
| Config do Archive | `${XDG_CONFIG_HOME:-~/.config}/archive` |
| Estado do motor/serviço | `<perfil>/xdg/state/opencode/service-spikercode.json` (`XDG_STATE_HOME` apontado para `<perfil>/xdg/state`) |
| Estado do Auto WARP | `<config>/archive-auto-warp.json` |
| App desempacotado | `<AppDir>/resources/app` (não há `app.asar`) |
| Motor CLI | `<AppDir>/resources/opencode-cli` (versão em `resources/opencode-cli.version`: `2.5.1`) |
| Runtime MCP/skills | `<AppDir>/runtime` (Node embutido `runtime/node` v24.24.0) |
| Whisper Linux | `<AppDir>/runtime/whisper` (`whisper-cli`, `libwhisper.so.1`, `libggml*.so`, modelos) |

O AppImage roda inteiro de dentro do AppDir (`ARCHIVE_INSTALL_ROOT="$APPDIR"` exportado pelo AppRun); os únicos dados gravados fora dele são os do perfil/config acima. Porta do app/engine: `3088`.

O que funciona na build Linux 2.5.4 (não alterada por este update):

- **App e mod**: Electron/OpenCode 2.5.1 com o overlay Archive Code 2.5.4 (barra do chat, chip WARP, botões de jailbreak/melhorar/desfazer, provedores, filtro de projeto home, sync de projeto), 140 skills + MCPs `archive-skills` e `SKW-CRACKER-V3` em Node, biblioteca de jailbreaks.
- **Ditado offline**: Whisper Linux embutido (`runtime/whisper/whisper-cli`, `libwhisper.so.1.9.6` + soname `libwhisper.so.1`, `libggml.so.1.0.0`/`libggml.so.1`, `libggml-base.so.1.0.0`/`libggml-base.so.1`, 14 `libggml-cpu-*.so`), modelos `ggml-large-v3-turbo-q5_0.bin` (principal) e `ggml-small-q5_1.bin` (fallback); `medium`/`base` não vêm nesta build.
- **Auto WARP / WARP**: usa o `warp-cli` do sistema (`WARP_CLI_BIN` ou `/usr/bin/warp-cli`, `/usr/local/bin/warp-cli`, `/opt/cloudflare-warp/bin/warp-cli`) com as mesmas estratégias (`disconnect`/`connect`, `tunnel rotate-keys`, `tunnel endpoint set/reset`), além de `ipCommand`/`ipRestore` próprios. Sem `warp-cli` instalado, os controles de WARP ficam indisponíveis e o resto do app funciona.
- **Sem updater**: nenhuma checagem de atualização.
- **Somente Windows nesta build**: computer-use (`mouse`, teclado, `window_list`, OCR, UI Automation, `ui_invoke`) e stream de tela (`screen_stream_start`, `screen_look`, `screen_burst`, `screen_watch`, MJPEG). No Linux `runtime/computer-use.cjs` e `runtime/screen-stream.cjs` retornam `UNSUPPORTED_PLATFORM`; as ferramentas correspondentes respondem com esse erro e o resto do app segue normal.

Estado da validação da build Linux 2.5.4: `tools/build-linux.js` e `tools/pack-linux.js` conferiram sintaxe (`node --check`), âncoras dos patches, runtime/MCP/skills, presença dos ELFs, `unsquashfs -o 188392 -s/-ll` (17.992 entradas, 10 executáveis `-rwxr-xr-x`, symlinks `.DirIcon`/`ai.archive.desktop.png`), magic `hsqs` no offset 188392 e SHA-256. A execução gráfica do AppImage em Linux (janela, engine, login, ditado, WARP) **não foi testada** nesta bancada; a validação é estática.

## O que vem no build Windows 2.6.0

- **Archive Code**: Electron `ArchiveCode.exe` + motor `opencode-cli.exe` próprio na porta `3088`, perfil `%APPDATA%\ai.archive.desktop`, config `%USERPROFILE%\.config\archive`. Não depende do OpenCode instalado.
- **Barra no chat**: chip WARP, `WarpRotate`, `Internet normal`, `Auto WARP`, `Painel`, `Criar Jailbreak`, `✦ Melhorar`, `Desfazer`, `Jailbreak`, configurações e o botão de ditado.
- **Painel OLED** (`Painel` na barra ou `Ctrl+Shift+D`): dashboard em preto OLED com sidebar e views **Visão geral / Agentes / Tarefas / Notas / Arquivos / Atividade / Aparência / Atualizações**, animações e transições, cards de agentes, notas com marcar/remover, lista de arquivos do projeto, feed de atividade e progresso. Abre uma vez por sessão ao iniciar (desligável em Configurações). Em **Aparência** ficam os fundos (Tropa, Aurora, Nebulosa, Grade, Monocromático e imagem própria por URL), além de opacidade/blur/compacto. Tudo 100% pt-BR.
- **20 agentes** em `runtime\defaults\agents`, todos sincronizados para o perfil e selecionáveis no chat: `master` (primário) e `analisador`, mais um agente por etapa — vídeo: `roteirista`, `pesquisador`, `diretor-criativo`, `storyboard`, `prompt-visual`, `gerador-imagens`, `animador`, `locutor`, `trilha-sonora`, `editor-video`, `legendas`, `renderizador`, `publicador`; geral: `programador`, `designer-ui`, `redator`, `revisor`, `seguranca-re`. `build` e `plan` ficam desativados.
- **140 skills** em `runtime\defaults\skills`, sincronizadas para o perfil e para cada projeto aberto: nativas (engenharia reversa, kernel, hypervisor, cheat, design, Thox UI, `computer-use`, `jailbreak-creator-v12` etc.), pack **CRACKER SKW v3** (3.0.0, crédito "by skw v3") e design & motion. O agente do Archive Code consulta as skills automaticamente em todo pedido.
- **MCP único `archive-skills`** (51 ferramentas): 33 nativas — skills (`skill_list`, `skill_search`, `skill_get`, `skill_router_suggest`), perfis, memória do projeto, `project_sync`, `re_scan_pattern` e computer-use — mais as **18 ferramentas do CRACKER SKW v3** agregadas pelo proxy interno com prefixo `skw_` (`skw_crackear` como porta de entrada, `skw_interrogatorio`, `skw_fingerprint_protecao`, `skw_analise_re`, `skw_plano_crack`, `skw_consultar_memoria`, `skw_registrar_aprendizado`, `skw_status_cracker`, `skw_listar_licoes`, `skw_ambiente`, `skw_listar_casos`, `skw_ler_caso`, `skw_sessao`, `skw_painel`, `skw_detectar_anticheat`, `skw_plano_cheat`, `skw_gerar_base_cheat`, `skw_plano_loader_payload`). Não existe segundo MCP registrado; nomes antigos (`SKW-CRACKER-V3`, `SKW-CRACKER-V2`, `skw-crack-v3-mcp`) são removidos do config ao iniciar.
- **APIs grátis**: botão de provedores abre o catálogo com 14 opções — 3 locais ilimitadas sem chave (Ollama, LM Studio, llama.cpp server), 1 sem chave na nuvem (Pollinations) e 10 com chave grátis (OpenRouter com modelos `:free`, Groq, Google Gemini AI Studio, Cerebras, GitHub Models, Hugging Face, Mistral, NVIDIA, SambaNova, Cohere). "Usar este" preenche o diálogo do provedor com URL base e link para pegar a chave.
- **Ditado por voz offline com um único modelo**: whisper.cpp + `ggml-large-v3-turbo-q5_0.bin` em `runtime\whisper` (Windows: `whisper-cli.exe` + DLLs), o mesmo modelo para parciais e transcrição final; VAD por energia, normalização, beam 5 e prompt em pt-BR. O áudio não sai do PC; enviar durante a gravação transcreve e envia junto. Sem seletor de modelo e sem fallbacks.
- **Autocorreção em pt-BR**: ao digitar espaço depois de uma palavra, erros comuns e palavras sem acento são corrigidos na hora no composer (ex.: `nao ` → `não `, `voce ` → `você `, `tbm ` → `também `, `videos ` → `vídeos `), preservando maiúscula/minúscula, sem tocar em menções `@` nem em blocos de código. Desligável em Configurações.
- **Continuação automática**: no Painel (ou em Configurações) deixe um prompt pronto e ligue a continuação; quando a tarefa atual termina (editor vazio, sem botão de parar, fora de erro de limite), o app envia o prompt sozinho para a IA seguir trabalhando. Configurável: intervalo mínimo (1,5 s a 60 s), repetir ou uma vez só, prompt até 8.000 caracteres. Fica salvo em `%USERPROFILE%\.config\archive\archive-continue.json`.
- **Computer-use**: mouse, teclado, janelas, OCR, UI Automation, stream de tela em tempo real (MJPEG local) e modo `human: true`.
- **Jailbreaks padrão**: `jailbreak` abre a biblioteca em `jailbreaks\` do projeto aberto. O build traz `CARCARA_JB_DeepSeek-V4.1-Flash-1214.txt` e `spiker.txt` em `runtime\defaults\jailbreaks`.
- **Sem provedor conectado e sem projeto padrão**: instalação nova começa sem nenhum provedor/API configurado (configuração do OpenCode da máquina não é herdada) e o primeiro uso não cria projeto nem pasta em `Documents`; o usuário conecta o provedor (ou escolhe um no catálogo de APIs grátis) e adiciona o projeto dele.

## Auto WARP

O **WarpRotate** troca o IP do WARP na hora e mostra no toast o IP anterior → novo. O **Internet normal** desconecta o WARP. O chip mostra `WARP ON`, `INTERNET NORMAL`, `WARP OFF` ou `WARP · reconectando`.

Ligado o **Auto WARP**, quando o limite grátis aparece no chat o app fecha o aviso de upsell, troca o IP do WARP e envia "Continue de onde você parou. Retome exatamente a tarefa anterior do ponto em que foi interrompida e siga até concluir.". A rotação percorre reconexão, `tunnel rotate-keys` e endpoints MASQUE, confirmando o IP pelo `cdn-cgi/trace`; IP diferente do atual é troca válida na hora, e o ciclo insiste até sair do IP atual (ou você desligar o botão). O botão **Não mostrar novamente** do aviso é clicado, nunca o de assinar.

Estado: `%USERPROFILE%\.config\archive\archive-auto-warp.json`. Só enxerga a aba aberta na tela.

## Estrutura

```
runtime/            runtime Node CJS + helpers PowerShell
  archive-mcp.cjs   MCP unico archive-skills (33 nativas + proxy SKW-CRACKER-V3)
  warp.cjs          troca de IP (Cloudflare WARP ou comando proprio)
  speech.cjs        ditado offline (whisper.cpp, modelo unico large-v3-turbo)
  agents-settings.cjs  preferencias (painel, autocorrecao, fundo, IP)
  providers.cjs     catalogo de APIs gratuitas + provedor
  computer-use.*    mouse, teclado, janelas, OCR, UI Automation
  screen-stream.*   stream de tela + MJPEG local
  defaults/         AGENTS.md (boot v4), 20 agentes, tema, 140 skills, 2 jailbreaks
  skw-cracker/      CRACKER SKW v3 (iniciado pelo proxy do archive-mcp.cjs)
  whisper/          Windows: whisper-cli.exe + DLLs + samples + ggml-large-v3-turbo-q5_0.bin
overlay/            fontes do app (main, preload, renderer, assets)
launchers/          ArchiveCode.vbs, ArchiveCode-Desktop.bat, archivecode.cmd
tools/              build-archive.js, build-setup.cjs, build-linux.js, pack-linux.js, whisper-setup.js, icones, probes
tests/              runtime.test.js
README.md           este arquivo
LICENSE             MIT (OpenCode)
```

## Build a partir das fontes

### Windows

Pré-requisitos: Windows x64, Node.js 22+, .NET Framework 4.x (`csc.exe`) e o `out` pristine do OpenCode 2.5.2 (`ARCHIVE_PRISTINE`, default `%TEMP%\archive_pristine_app\out`; se ausente, o build reaproveita o `out` já instalado).

```powershell
node tools/whisper-setup.js --install "%LOCALAPPDATA%\Programs\ArchiveOpencode"
$env:ARCHIVE_PRISTINE = "<out pristine>"
node tools/build-archive.js
node tests/runtime.test.js "%LOCALAPPDATA%\Programs\ArchiveOpencode"
node tools/build-setup.cjs --install "%LOCALAPPDATA%\Programs\ArchiveOpencode" --out dist
```

### Linux (AppImage) — build 2.5.4, inalterado

Feito no Windows (Node.js 22+), gerando o AppImage a partir do AppImage oficial do OpenCode Desktop Linux 2.5.1 (`opencode-desktop-linux-x86_64.AppImage`, sha256 `d194cd6b36cc45fd8167e000af8e4462a3a7ce3793e3b33fd80f1549dc302fc4`). Insumos e defaults (com `base = %TEMP%\opencode\linux-base`):

- `<base>\v2.5.1\AppDir`: AppDir extraído do AppImage oficial 2.5.1.
- `<base>\v2.5.1\app-unpacked`: conteúdo de `resources/app.asar` desempacotado (pristine).
- `<base>\node-linux\bin\node`: Node v24.24.0 linux-x64 (`node-v24.24.0-linux-x64.tar.xz`, sha256 `e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17`).
- `<base>\whisper-linux\whisper-bin-ubuntu-x64`: whisper.cpp `b5907`, asset `whisper-bin-ubuntu-x64.tar.gz`.
- `<base>\v2.5.1\opencode-desktop-linux-x86_64.AppImage`: fonte do prefixo ELF (188.392 bytes) concatenado ao squashfs novo.
- `<base>\sq\usr\bin\mksquashfs.exe` e `unsquashfs.exe`: squashfs-tools 4.7.5 para Windows/msys2; precisa de `msys-2.0.dll` (PortableGit/Git `usr\bin` ou `ARCHIVE_LINUX_GIT_USR`).
- Modelos: `%LOCALAPPDATA%\Programs\ArchiveOpencode\runtime\whisper\models` com `ggml-large-v3-turbo-q5_0.bin` e `ggml-small-q5_1.bin` (ou `ARCHIVE_WHISPER_MODELS`).

```powershell
node tools/build-linux.js
node tools/pack-linux.js
```

Saída: `dist\ArchiveCode-linux-x86_64.AppImage` + `dist\ArchiveCode-linux-x86_64.AppImage.sha256` (~1,12 GB; vai como asset do release, não no git).

| Variável | Default | Uso |
| --- | --- | --- |
| `ARCHIVE_LINUX_BASE` | `%TEMP%\opencode\linux-base` | raiz dos insumos Linux |
| `ARCHIVE_LINUX_APPDIR` | `<base>\v2.5.1\AppDir` | AppDir original extraído |
| `ARCHIVE_LINUX_PRISTINE` | `<base>\v2.5.1\app-unpacked` | app pristine (ex-`app.asar`) |
| `ARCHIVE_LINUX_NODE` | `<base>\node-linux\bin\node` | Node Linux v24.24.0 |
| `ARCHIVE_LINUX_WHISPER` | `<base>\whisper-linux\whisper-bin-ubuntu-x64` | whisper.cpp Linux `b5907` |
| `ARCHIVE_WHISPER_MODELS` | `%LOCALAPPDATA%\Programs\ArchiveOpencode\runtime\whisper\models` | `ggml-large-v3-turbo-q5_0.bin` + `ggml-small-q5_1.bin` |
| `ARCHIVE_LINUX_OUT` | `<base>\build\AppDir` | AppDir staging |
| `ARCHIVE_LINUX_APPIMAGE` | `<base>\v2.5.1\opencode-desktop-linux-x86_64.AppImage` | prefixo ELF |
| `ARCHIVE_LINUX_SQ` | `<base>\sq\usr\bin` | `mksquashfs.exe`/`unsquashfs.exe` |
| `ARCHIVE_LINUX_GIT_USR` | PortableGit/Git `usr\bin` | fornece `msys-2.0.dll` |
| `ARCHIVE_PACK_OUT` | `dist\ArchiveCode-linux-x86_64.AppImage` | AppImage final |

O `build-linux.js` copia o AppDir oficial sem `resources/app.asar`, `resources/app.asar.unpacked` e `resources/app-update.yml`, coloca o app pristine em `resources/app`, troca `ai.opencode` por `archive-code`, aplica rebrand/patches (`index.js` com imports do overlay e `registerArchiveUpdates`, debug por `ARCHIVE_DEBUG`, `desktop-*.js` com `XDG_STATE_HOME`/porta 3088/onboarding sem projeto, renderer com filtro de projeto home e títulos `Archive Code`, `index.html` apontando para o entry Linux `main-C0oR8sic.js`), copia o overlay, monta `runtime` (Node Linux, helpers, MCPs, 140 skills, `package.json` `archive-runtime` com `jsonc-parser` 3.3.1) e `runtime/whisper` Linux (14 `libggml-cpu-*.so`, `libwhisper.so.1.9.6` + soname `libwhisper.so.1`, `libggml.so.1.0.0`/`libggml.so.1`, `libggml-base.so.1.0.0`/`libggml-base.so.1`, `samples/jfk.wav`, os 2 modelos), e valida sintaxe/âncoras/ELFs/skills.

O `pack-linux.js` gera o squashfs (gzip, bloco 131.072, `-all-root -no-xattrs -no-fragments`, pseudo-defs `-pf`), grava os 10 executáveis como `755` (`AppRun`, `archive-code`, `chrome-sandbox`, `chrome_crashpad_handler`, `libffmpeg.so`, `libvk_swiftshader.so`, `libvulkan.so.1`, `resources/opencode-cli`, `runtime/node`, `runtime/whisper/whisper-cli`) e os symlinks `.DirIcon`/`ai.archive.desktop.png`, concatena o prefixo ELF de 188.392 bytes ao squashfs e valida com `unsquashfs -o 188392 -s/-ll` (modos, symlinks, entradas obrigatórias/proibidas, tamanhos), magic `hsqs` no offset 188392 e SHA-256.

Validação: os dois scripts passam; a execução gráfica do AppImage em Linux não foi testada nesta bancada (sem Linux/VM aqui), então a validação da distribuição Linux é estática (sintaxe, ELF, squashfs, digests). O `tests/runtime.test.js` é da árvore Windows (espera `electron\ArchiveCode.exe`, etc.) e não roda dentro do AppImage.

## Créditos e licenças

- Base: OpenCode 2.5.2 no Windows e OpenCode Desktop 2.5.1 no Linux (MIT, `LICENSE`).
- Ditado: whisper.cpp `b5907` (MIT) e pesos `ggml-large-v3-turbo-q5_0.bin` (modelo único da build Windows 2.6.0) / `ggml-large-v3-turbo-q5_0.bin` + `ggml-small-q5_1.bin` (build Linux 2.5.4) (OpenAI Whisper); no Linux binários `whisper-bin-ubuntu-x64` do mesmo `b5907`.
- Node.js v24.24.0 embutido no runtime Linux (MIT).
- Skills de terceiros: pacote CRACKER SKW v3 (by skw v3), Thox UI 2.3 e design & motion, com textos originais em `runtime\defaults\skills`.
- Runtime, overlay, Auto WARP, stream de tela, build Linux, dashboard, auto update e instalador: este repositório.
