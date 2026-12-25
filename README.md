# Archive Code

Archive Code é o OpenCode 2.5.2 (Electron + CLI) com marca própria e algumas coisas que o OpenCode não tem: Auto WARP, ditado por voz offline, computer-use com visão da tela, agentes automáticos com skills, jailbreaks e a barra clássica da UI 2.5.4 no compositor. O motor continua sendo o OpenCode (MIT, `LICENSE`); o resto é este repositório. Nada aqui é oficial do OpenCode nem da Cloudflare.

## Instalar no Windows

Baixe o `ArchiveCode-Setup.exe` no [release v2.11.2](https://github.com/aguiarjj169-spec/archive-code/releases/tag/v2.11.2) (uns 900 MB, com o payload embutido) e dê duplo clique. Se o SmartScreen reclamar — o exe não tem assinatura digital — clique em **Mais informações** e depois **Executar assim mesmo**.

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

**Atualizações manuais.** Esta build não consulta o GitHub nem baixa instalador — o estado do atualizador responde `disabled: true`. Para atualizar, baixe o `ArchiveCode-Setup.exe` do release novo e rode por cima; `ARCHIVE_DISABLE_UPDATE=1` continua aceito para builds antigas.

**Desinstalar.** Aplicativos instalados → Archive Code (ou `uninstall.exe /silent`, com `/purge` para apagar também `%APPDATA%\ai.archive.desktop` e `%USERPROFILE%\.config\archive`).

## O que tem dentro

A interface é a da barra única do Archive Code 2.5.4 no compositor — sem o hub OLED, sem a tela nativa de Preferências e sem o indicador de uso de tokens/custo no cabeçalho. A barra traz `WarpRotate`, `Internet normal`, `Auto WARP`, `Criar Jailbreak`, `Melhorar`, `Desfazer` e `Jailbreak` (biblioteca do projeto); o microfone fica ao lado de Enviar; o wordmark `ARCHIVE CODE` aparece na tela inicial. As Configurações de provedor ficam no modal "Adicionar provedor customizado" (nome, URL, chave e modelo; `Detectar modelos` e `Salvar`).

O motor de runtime é o da linha 2.11.x. São **20 agentes** em `runtime/defaults/agents`, mas o seletor do compositor mostra só `master`. Os outros 19 são subagentes que a própria IA aciona quando a etapa pede: `analisador`, treze do fluxo de vídeo (roteirista, pesquisador, diretor-criativo, storyboard, prompt-visual, gerador-imagens, animador, locutor, trilha-sonora, editor-video, legendas, renderizador, publicador) e cinco gerais (programador, designer-ui, redator, revisor, seguranca-re). Todo agente e subagente é obrigado a passar pelo roteador de skills e carregar as skills da tarefa.

Tem **um MCP só**, o `archive-skills`, com 51 ferramentas: as 33 nativas (skills, memória do projeto, computer-use, scan de padrão) mais as 18 do CRACKER SKW v3 com prefixo `skw_`, sendo `skw_crackear` a porta de entrada. O `AGENTS.md` (boot v6) manda a IA consultar as skills em todo pedido, e a biblioteca traz **2.406 skills** (11.820 arquivos, 117 MB) em `runtime/defaults/skills`; o build gera `runtime/defaults/skills-index.json` (índice versionado por skill com nome, descrição, pasta e bytes; o texto só é lido do disco quando a skill é aberta). As skills padrão ficam só na instalação e são lidas pelo MCP: a inicialização e o sync do projeto podam cópias integrais deixadas por builds antigos em `~/.config/archive/skills` e `<projeto>/.opencode/skills`, preservando skills próprias ou editadas — assim o CLI não injeta mais as 2.406 skills no system prompt e não estoura o contexto. Os nomes antigos de MCP são limpos do config ao iniciar.

O **ditado** usa whisper.cpp com um modelo só, `ggml-large-v3-turbo-q5_0.bin`, grava PCM mono a 16 kHz pelo ScriptProcessor (2048 amostras), envia pelo IPC `archive:speech-transcribe` e insere o texto no compositor; clicar em Enviar durante a gravação termina de transcrever e envia em seguida.

O **Auto WARP** funciona como antes: com o botão ligado, quando aparece o limite grátis no chat (a resposta real do gateway `Free usage limit reached...`, o erro de compactação ou os avisos antigos em linhas `Error`/`Notice` desde a última mensagem do usuário), o app fecha o aviso, troca o IP do WARP e manda a IA continuar de onde parou. O WarpRotate troca o IP na hora, o Internet normal desconecta. O estado fica em `%USERPROFILE%\.config\archive\archive-auto-warp.json`. O resto do runtime segue igual: computer-use completo no Windows (mouse, teclado, janelas, OCR, UI Automation e stream de tela em MJPEG) e jailbreaks em `jailbreaks\` do projeto, com `CARCARA_JB_DeepSeek-V4.1-Flash-1214.txt` e `spiker.txt` nos padrões.

Não há catálogo de APIs grátis, autocorreção de digitação, continuação automática nem atualização automática pelo GitHub nesta build; novas versões são instaladas rodando o `ArchiveCode-Setup.exe` novo.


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
- Runtime, overlay, Auto WARP, stream de tela, build Linux e instalador: este repositório.
