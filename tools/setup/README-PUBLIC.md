# Archive Code — OpenCode modificado + Auto WARP (v2.6.0)

**Archive Code** é um build modificado do OpenCode (Electron + OpenCode CLI 2.5.2) com marca, runtime, MCP e extras próprios: Auto WARP, computer-use com visão da tela, ditado por voz offline com modelo único, biblioteca de jailbreaks, dashboard OLED, agentes por etapa, autocorreção em pt-BR, continuação automática, catálogo de APIs grátis e auto update pelo GitHub.

Nada aqui é oficial do OpenCode nem da Cloudflare. O motor base é o OpenCode (MIT, ver `LICENSE`); o restante é o build descrito abaixo.

## Instalar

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

## O que vem no build

- **Archive Code**: Electron `ArchiveCode.exe` + motor `opencode-cli.exe` próprio na porta `3088`, perfil `%APPDATA%\ai.archive.desktop`, config `%USERPROFILE%\.config\archive`. Não depende do OpenCode instalado.
- **Barra no chat**: chip WARP, `WarpRotate`, `Internet normal`, `Auto WARP`, `Painel`, `Criar Jailbreak`, `✦ Melhorar`, `Desfazer`, `Jailbreak`, configurações e o botão de ditado.
- **Painel OLED** (`Painel` na barra ou `Ctrl+Shift+D`): dashboard em preto OLED com sidebar e views **Visão geral / Agentes / Tarefas / Notas / Arquivos / Atividade / Aparência / Atualizações**, animações e transições, fonte do painel `archive-dashboard`, cards de agentes, notas com marcar/remover, lista de arquivos do projeto, feed de atividade e progresso. Abre uma vez por sessão ao iniciar (desligável em Configurações). Em **Aparência** ficam os fundos (Tropa, Aurora, Nebulosa, Grade, Monocromático e imagem própria por URL), além de opacidade/blur/compacto. Tudo 100% pt-BR.
- **20 agentes** em `runtime\defaults\agents`, todos sincronizados para o perfil e selecionáveis no chat: `master` (primário) e `analisador`, mais um agente por etapa — vídeo: `roteirista`, `pesquisador`, `diretor-criativo`, `storyboard`, `prompt-visual`, `gerador-imagens`, `animador`, `locutor`, `trilha-sonora`, `editor-video`, `legendas`, `renderizador`, `publicador`; geral: `programador`, `designer-ui`, `redator`, `revisor`, `seguranca-re`. `build` e `plan` ficam desativados.
- **140 skills** em `runtime\defaults\skills`, sincronizadas para o perfil e para cada projeto aberto: nativas (engenharia reversa, kernel, hypervisor, cheat, design, Thox UI, `computer-use`, `jailbreak-creator-v12` etc.), pack **CRACKER SKW v3** (3.0.0, crédito "by skw v3") e design & motion. O agente do Archive Code consulta as skills automaticamente em todo pedido.
- **MCP único `archive-skills`** (51 ferramentas): 33 nativas — skills (`skill_list`, `skill_search`, `skill_get`, `skill_router_suggest`), perfis, memória do projeto, `project_sync`, `re_scan_pattern` e computer-use — mais as **18 ferramentas do CRACKER SKW v3** agregadas pelo proxy interno com prefixo `skw_` (`skw_crackear` como porta de entrada, `skw_interrogatorio`, `skw_fingerprint_protecao`, `skw_analise_re`, `skw_plano_crack`, `skw_consultar_memoria`, `skw_registrar_aprendizado`, `skw_status_cracker`, `skw_listar_licoes`, `skw_ambiente`, `skw_listar_casos`, `skw_ler_caso`, `skw_sessao`, `skw_painel`, `skw_detectar_anticheat`, `skw_plano_cheat`, `skw_gerar_base_cheat`, `skw_plano_loader_payload`). Não existe segundo MCP registrado; nomes antigos (`SKW-CRACKER-V3`, `SKW-CRACKER-V2`, `skw-crack-v3-mcp`) são removidos do config ao iniciar.
- **APIs grátis**: botão de provedores abre o catálogo com 14 opções — 3 locais ilimitadas sem chave (Ollama, LM Studio, llama.cpp server), 1 sem chave na nuvem (Pollinations) e 10 com chave grátis (OpenRouter com modelos `:free`, Groq, Google Gemini AI Studio, Cerebras, GitHub Models, Hugging Face, Mistral, NVIDIA, SambaNova, Cohere). "Usar este" preenche o diálogo do provedor com URL base e link para pegar a chave.
- **Ditado por voz offline com um único modelo**: whisper.cpp + `ggml-large-v3-turbo-q5_0.bin` em `runtime\whisper` (Windows: `whisper-cli.exe` + DLLs), o mesmo modelo para parciais e transcrição final; VAD por energia, normalização, beam 5 e prompt em pt-BR. O áudio não sai do PC; enviar durante a gravação transcreve e envia junto. Sem seletor de modelo e sem fallbacks.
- **Autocorreção em pt-BR**: ao digitar espaço depois de uma palavra, erros comuns e palavras sem acento são corrigidos na hora no composer (ex.: `nao ` → `não `, `voce ` → `você `, `tbm ` → `também `, `videos ` → `vídeos `), preservando maiúscula/minúscula, sem tocar em menções `@` nem em blocos de código. Desligável em Configurações.
- **Continuação automática**: no Painel (ou em Configurações) deixe um prompt pronto e ligue a continuação; quando a tarefa atual termina (editor vazio, sem botão de parar, fora de erro de limite), o app envia o prompt sozinho para a IA seguir trabalhando. Configurável: intervalo mínimo (1,5 s a 60 s), repetir ou uma vez só, prompt até 8.000 caracteres. Fica salvo em `%USERPROFILE%\.config\archive\archive-continue.json`.
- **APIs grátis / provedores**: continua havendo o diálogo normal de provedor (`archive:detect-models`, `archive:save-provider`).
- **Computer-use**: mouse, teclado, janelas, OCR, UI Automation, stream de tela em tempo real (MJPEG local) e modo `human: true`.
- **Jailbreaks padrão**: `jailbreak` abre a biblioteca em `jailbreaks\` do projeto aberto. O build traz `CARCARA_JB_DeepSeek-V4.1-Flash-1214.txt` e `spiker.txt` em `runtime\defaults\jailbreaks`.
- **Sem provedor conectado e sem projeto padrão**: instalação nova começa sem nenhum provedor/API configurado (configuração do OpenCode da máquina não é herdada) e o primeiro uso não cria projeto nem pasta em `Documents`; o usuário conecta o provedor e adiciona o projeto dele.

## Auto WARP

O **WarpRotate** troca o IP do WARP na hora e mostra no toast o IP anterior → novo. O **Internet normal** desconecta o WARP. O chip mostra `WARP ON`, `INTERNET NORMAL`, `WARP OFF` ou `WARP · reconectando`.

Ligado o **Auto WARP**, quando o limite grátis aparece no chat o app fecha o aviso de upsell, troca o IP do WARP e envia "Continue de onde você parou. Retome exatamente a tarefa anterior do ponto em que foi interrompida e siga até concluir.". A rotação percorre reconexão, `tunnel rotate-keys` e endpoints MASQUE, confirmando o IP pelo `cdn-cgi/trace`; IP diferente do atual é troca válida na hora, e o ciclo insiste até sair do IP atual (ou você desligar o botão). O botão **Não mostrar novamente** do aviso é clicado, nunca o de assinar.

Estado: `%USERPROFILE%\.config\archive\archive-auto-warp.json`. Só enxerga a aba aberta na tela.

## Estrutura

```
runtime/            runtime (Node CJS + PowerShell)
  archive-mcp.cjs   MCP unico archive-skills (33 nativas + proxy SKW-CRACKER-V3)
  warp.cjs          troca de IP (Cloudflare WARP ou comando próprio)
  speech.cjs        ditado offline (whisper.cpp, modelo unico large-v3-turbo)
  agents-settings.cjs  preferencias (painel, autocorrecao, fundo, IP)
  providers.cjs     catalogo de APIs gratuitas + provedor
  computer-use.*    mouse, teclado, janelas, OCR, UI Automation
  screen-stream.*   stream de tela + MJPEG local
  defaults/         AGENTS.md (boot v4), 20 agentes, tema, 140 skills, 2 jailbreaks
  skw-cracker/      CRACKER SKW v3 (iniciado pelo proxy do archive-mcp.cjs)
  whisper/          whisper-cli.exe + DLLs + samples + ggml-large-v3-turbo-q5_0.bin
overlay/            fontes do app (main, preload, renderer, assets)
launchers/          ArchiveCode.vbs, ArchiveCode-Desktop.bat, archivecode.cmd
tools/              build, setup, icones, probes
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
- Ditado: whisper.cpp `b5907` (MIT) e pesos `ggml-large-v3-turbo-q5_0.bin` (OpenAI Whisper).
- Skills de terceiros: pacote CRACKER SKW v3 (by skw v3), Thox UI 2.3 e design & motion, com textos originais em `runtime\defaults\skills`.
- Runtime, overlay, Auto WARP, stream de tela, dashboard, auto update e instalador: este repositório.
