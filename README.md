# Archive Code

Archive Code é o OpenCode 2.5.2 (Electron + CLI) com marca própria e algumas coisas que o OpenCode não tem: Auto WARP, ditado por voz offline, computer-use com visão da tela, um hub de Configurações OLED no chat, agentes automáticos com skills, catálogo de APIs grátis na nuvem e atualização automática pelo GitHub. O motor continua sendo o OpenCode (MIT, `LICENSE`); o resto é este repositório. Nada aqui é oficial do OpenCode nem da Cloudflare.

## Instalar no Windows

Baixe o `ArchiveCode-Setup.exe` no [release v2.11.0](https://github.com/aguiarjj169-spec/archive-code/releases/tag/v2.11.0) (uns 900 MB, com o payload embutido) e dê duplo clique. Se o SmartScreen reclamar — o exe não tem assinatura digital — clique em **Mais informações** e depois **Executar assim mesmo**.

O instalador extrai tudo em `%LOCALAPPDATA%\Programs\ArchiveOpencode`, cria os atalhos `Archive Code.lnk` na Área de Trabalho e no Menu Iniciar, registra o app em Aplicativos instalados e confere o Cloudflare WARP: se estiver faltando, baixa o MSI oficial e pede UAC só para instalar em silêncio. Se tiver um Archive Code aberto na pasta de destino, ele fecha as instâncias antes de sobrescrever.

Precisa de Windows 10/11 x64 e uns 1,2 GB livres. Administrador só é necessário para o WARP — o resto roda por usuário.

Opções de linha de comando, se precisar:

| Opção | O que faz |
| --- | --- |
| `/dir=<pasta>` | instala em outro lugar (padrão `%LOCALAPPDATA%\Programs\ArchiveOpencode`) |
| `/silent` | roda sem janela; sai com 0 (ok), 1 (falha) ou 2 (argumento errado) |
| `/no-shortcuts` | não cria atalhos |
| `/no-warp` | não mexe com o Cloudflare WARP |
| `/no-launch` | esconde o botão "Abrir Archive Code" |
| `/wait-pid=<pid>` | espera o processo indicado (o app antigo) sair antes de extrair; mata depois de 20 s |
| `/log=<arquivo>` | grava o progresso em texto |

**Atualiza sozinho.** O app olha os releases do GitHub 12 s depois de abrir e a cada 6 h. Se achar uma versão estável mais nova com `ArchiveCode-Setup.exe`, baixa para `%TEMP%\archive-update`, confere o SHA-256 publicado, roda o setup com `/silent /no-launch /wait-pid=<pid>` e se fecha para a instalação terminar. Sem internet ele só ignora e tenta depois. Para desligar, `ARCHIVE_DISABLE_UPDATE=1`; para apontar para outra API, `ARCHIVE_UPDATE_API`. Também dá para checar na mão em **Configurações → Atualizações**.

**Desinstalar.** Aplicativos instalados → Archive Code (ou `uninstall.exe /silent`, com `/purge` para apagar também `%APPDATA%\ai.archive.desktop` e `%USERPROFILE%\.config\archive`).

## O que tem dentro

As **Configurações** abrem pelo wordmark `ARCHIVE CODE` clicável no centro da tela inicial (sobre a foto de fundo, sem blur nem escurecimento), por `Ctrl+Shift+D` ou por `Ctrl+,`, e aparecem uma vez quando o app inicia (dá para desligar). Não há mais botão `Configurações` nem engrenagem na barra, e a tela nativa de Preferências do OpenCode não é usada. É um hub OLED preto puro (`#000`), com transições curtas e cartões que entram em cascata, nas seções Geral, Provedores, Agentes, Skills, Tarefas, Notas, Atividade, Aparência e Atualizações — sem a antiga aba de arquivos. Todos os controles do hub (navegação, voltar, links de ação, botões do topo, formulários, notas e provedores) têm fundo em gradiente, borda, hover de menta, estado pressionado e foco visível, em vez de fundo transparente. Em Tarefas ficam fila de continuação, Auto WARP, troca de IP (Cloudflare WARP ou comando próprio, com restaurar internet normal) e status do ditado; em Aparência você troca o fundo entre Tropa, Aurora, Nebulosa, Grade, Monocromático ou uma imagem própria por URL e escolhe o **idioma do hub** (Português, English, Español) com troca ao vivo, sem reiniciar o app. O idioma fica em `archive-ui.json` (`language`, padrão `pt`).

São **20 agentes** em `runtime/defaults/agents`, mas o seletor do compositor mostra só `master`. Os outros 19 são subagentes que a própria IA aciona quando a etapa pede: `analisador`, treze do fluxo de vídeo (roteirista, pesquisador, diretor-criativo, storyboard, prompt-visual, gerador-imagens, animador, locutor, trilha-sonora, editor-video, legendas, renderizador, publicador) e cinco gerais (programador, designer-ui, redator, revisor, seguranca-re). Todo agente e subagente é obrigado a passar pelo roteador de skills e carregar as skills da tarefa. No hub, cada agente tem chip de origem (usuário ou instalação), busca por nome/descrição/etapa, botão para abrir o `.md` no editor e o card Sistema abre as pastas dos agentes (`runtime/defaults/agents`) e do perfil (`profile/agents`). O `master` orquestra em **chats paralelos** pela API local (`POST /api/session` por agente, `POST /api/session/{id}/prompt`, `POST /api/experimental/session/{id}/wait`, `GET /api/session/{id}/message`) e exige **revisão cruzada**: quando um chat termina, outro agente confere o artefato contra o critério de aceite e devolve veredito `PASSA` ou `FALHA`; em `FALHA`, o produtor refaz até passar.

Tem **um MCP só**, o `archive-skills`, com 51 ferramentas: as 33 nativas (skills, memória do projeto, computer-use, scan de padrão) mais as 18 do CRACKER SKW v3 com prefixo `skw_`, sendo `skw_crackear` a porta de entrada. O `AGENTS.md` (boot v6) manda a IA consultar as skills em todo pedido, e a biblioteca traz **2.406 skills** (11.820 arquivos, 117 MB) em `runtime/defaults/skills`; o hub pagina em lotes de 120 e filtra a busca em memória. O build gera `runtime/defaults/skills-index.json` (índice versionado por skill com nome, descrição, pasta e bytes; o texto só é lido do disco quando a skill é aberta), então a leitura fria cai de ~16 s para ~300 ms. As skills padrão ficam só na instalação e são lidas pelo MCP: a inicialização e o sync do projeto podam cópias integrais deixadas por builds antigos em `~/.config/archive/skills` e `<projeto>/.opencode/skills`, preservando skills próprias ou editadas — assim o CLI não injeta mais as 2.406 skills no system prompt e não estoura o contexto. Os nomes antigos de MCP são limpos do config ao iniciar.

O botão de provedores traz um **catálogo de APIs grátis só na nuvem** com 18 opções, cada uma com link direto para criar a chave: camada grátis de Gemini, Groq, OpenRouter (só modelos `:free`), Cloudflare Workers AI, Cohere, SambaNova, NVIDIA NIM, Z.ai, BigModel, ModelScope e AionLabs; Pollinations sem chave; créditos iniciais de Alibaba, Scaleway, Cerebras, Novita e AIHubMix; e **OpenCode Zen (API)** em `https://opencode.ai/inference/openai/v1`, com chave pública `public` pré-preenchida para listar os 145 modelos do gateway — para gerar respostas é só colar a chave própria criada em `https://opencode.ai/auth`. O botão "Usar este" já abre o diálogo do provedor preenchido (com a chave pública quando o provedor tem uma) e o formulário grava `archive-secrets/<id>.key` apenas quando há chave. Instalação nova continua sem provedor e sem projeto padrão — você conecta o que quiser.

O **ditado** usa whisper.cpp com um modelo só, `ggml-large-v3-turbo-q5_0.bin`, tanto para o parcial quanto para a transcrição final. Nada sai do PC, e dá para enviar enquanto ainda está gravando. Não tem seletor de modelo nem fallback.

No composer, ao digitar espaço depois de uma palavra, entra a **autocorreção** em pt-BR: `nao ` vira `não `, `voce ` vira `você `, `videos ` vira `vídeos `, mantendo maiúscula e minúscula e sem encostar em `@menção`. Dá para desligar. Já a **continuação automática** deixa um prompt salvo que é enviado sozinho quando a tarefa atual termina — com intervalo mínimo configurável (1,5 s a 60 s), para repetir ou uma vez só.

O **Auto WARP** funciona como antes: com o botão ligado, quando aparece o limite grátis no chat o app fecha o aviso, troca o IP do WARP e manda a IA continuar de onde parou. O WarpRotate troca o IP na hora, o Internet normal desconecta. O estado fica em `%USERPROFILE%\.config\archive\archive-auto-warp.json`. O resto do runtime segue igual: computer-use completo no Windows (mouse, teclado, janelas, OCR, UI Automation e stream de tela em MJPEG) e jailbreaks em `jailbreaks\` do projeto, com `CARCARA_JB_DeepSeek-V4.1-Flash-1214.txt` e `spiker.txt` nos padrões.

## Linux

O AppImage Linux continua no **release v2.5.4** e não foi mexido neste update. Para usar:

```bash
sha256sum -c ArchiveCode-linux-x86_64.AppImage.sha256
chmod +x ArchiveCode-linux-x86_64.AppImage
./ArchiveCode-linux-x86_64.AppImage
```

É o OpenCode Desktop 2.5.1 com o mod 2.5.4 (barra, WARP, jailbreaks, 140 skills e dois MCPs), sem updater. Precisa de FUSE 2; se faltar, `--appimage-extract` e depois `./squashfs-root/AppRun`. A versão Linux do ditado e o WARP via `warp-cli` do sistema continuam iguais aos do 2.5.4.

## Compilar do zero

No Windows, com Node 22+, .NET Framework 4.x e o `out` pristine do OpenCode 2.5.2 em `ARCHIVE_PRISTINE` (se não tiver, o build reaproveita o `out` já instalado):

```powershell
node tools/whisper-setup.js --install "%LOCALAPPDATA%\Programs\ArchiveOpencode"
node tools/build-archive.js
node tests/runtime.test.js "%LOCALAPPDATA%\Programs\ArchiveOpencode"
node tools/build-setup.cjs --install "%LOCALAPPDATA%\Programs\ArchiveOpencode" --out dist
```

O build Linux (AppImage 2.5.4) é feito no Windows com `node tools/build-linux.js` e `node tools/pack-linux.js`; as variáveis `ARCHIVE_LINUX_*` e os caminhos padrão estão comentados no topo dos dois scripts, e a saída vai para `dist\`. A validação dele é estática — nunca rodou em Linux de verdade aqui.

## Créditos

- Base: OpenCode 2.5.2 no Windows e OpenCode Desktop 2.5.1 no Linux (MIT).
- Ditado: whisper.cpp `b5907` (MIT) e os pesos do Whisper da OpenAI.
- Skills de terceiros: CRACKER SKW v3 (by skw v3), Thox UI 2.3 e o pacote de design & motion, com os originais em `runtime\defaults\skills`.
- Runtime, overlay, Auto WARP, stream de tela, painel, auto update, build Linux e instalador: este repositório.
