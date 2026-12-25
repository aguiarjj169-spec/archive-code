# Archive Code 2.11.0

Archive Code é o OpenCode 2.5.2 (Electron + CLI) com marca própria e alguns extras: Auto WARP, ditado por voz offline, computer-use com visão da tela, hub de Configurações OLED no chat, agentes automáticos com skills, catálogo de APIs grátis na nuvem e atualização automática pelo GitHub. O motor é o OpenCode (MIT, `LICENSE`); o resto é este build. Nada aqui é oficial do OpenCode nem da Cloudflare.

## Instalar

Baixe o `ArchiveCode-Setup.exe` no [release mais recente](https://github.com/aguiarjj169-spec/archive-code/releases) e dê duplo clique; se o SmartScreen avisar que o exe não é reconhecido, clique em **Mais informações** → **Executar assim mesmo**.

O instalador extrai em `%LOCALAPPDATA%\Programs\ArchiveOpencode`, cria o atalho `Archive Code.lnk` na Área de Trabalho e no Menu Iniciar, registra o app em Aplicativos instalados e instala o Cloudflare WARP se ele estiver faltando (pede UAC só para isso). Se houver um Archive Code aberto na pasta de destino, ele fecha antes de sobrescrever — ou passe `/wait-pid=<pid>` para esperar o app sair.

Precisa de Windows 10/11 x64 e uns 1,2 GB livres.

| Opção | O que faz |
| --- | --- |
| `/dir=<pasta>` | instala em outro lugar |
| `/silent` | sem janela; sai com 0 (ok), 1 (falha) ou 2 (argumento errado) |
| `/no-shortcuts` | não cria atalhos |
| `/no-warp` | não mexe com o WARP |
| `/no-launch` | não mostra o botão "Abrir Archive Code" |
| `/wait-pid=<pid>` | espera o processo indicado sair antes de extrair |
| `/log=<arquivo>` | grava o progresso em texto |

**Atualiza sozinho.** O app confere os releases do GitHub 12 s depois de abrir e a cada 6 h, baixa o `ArchiveCode-Setup.exe` mais novo, valida o SHA-256, instala com `/silent /no-launch /wait-pid=<pid>` e se fecha. Offline não quebra nada. `ARCHIVE_DISABLE_UPDATE=1` desliga; Configurações → Atualizações também tem botão de checar na hora.

**Desinstalar.** Aplicativos instalados → Archive Code (ou `uninstall.exe /silent`, com `/purge` para apagar também os dados do usuário).

## O que tem aqui dentro

- **Configurações OLED** (wordmark `ARCHIVE CODE` clicável sobre a foto, `Ctrl+Shift+D` ou `Ctrl+,`): preto puro, foto de fundo sem blur nem escurecimento, animações curtas e seções Geral, Provedores, Agentes, Skills, Tarefas, Notas, Atividade, Aparência e Atualizações — sem aba de arquivos e sem a tela nativa de Preferências do OpenCode. Todos os botões do hub têm fundo em gradiente, borda, hover de menta e foco visível. Fundos Tropa, Aurora, Nebulosa, Grade, Monocromático ou imagem própria por URL. Em Aparência também fica o **idioma do hub** (Português, English, Español), trocado ao vivo. Em Tarefas ficam Auto WARP, troca de IP (WARP ou comando próprio) e status do ditado.
- **20 agentes**: só `master` no seletor; os outros 19 (analisador, treze do fluxo de vídeo, cinco gerais) são subagentes acionados pela própria IA, e todos passam pelo roteador de skills. No hub cada agente mostra a origem (usuário ou instalação), tem busca, abre o `.md` no editor e os botões do card Sistema abrem as pastas dos agentes e do perfil. O `master` orquestra em chats paralelos pela API local e faz revisão cruzada: quando um chat termina, outro agente confere o resultado e devolve `PASSA` ou `FALHA`; se falhar, o produtor refaz.
- **MCP único `archive-skills`** com 51 ferramentas: 33 nativas + 18 do CRACKER SKW v3 com prefixo `skw_` (`skw_crackear` é a porta de entrada). Mais nada de MCP separado. A biblioteca traz **2.406 skills** (11.820 arquivos, 117 MB) com índice em `runtime/defaults/skills-index.json` gerado no build: abertura em ~300 ms e hub paginado em lotes de 120. As skills padrão ficam só na instalação: a inicialização e o sync do projeto removem cópias integrais antigas de `~/.config/archive/skills` e `<projeto>/.opencode/skills`, mantendo skills próprias ou editadas, e o CLI não injeta mais as 2.406 skills no system prompt.
- **APIs grátis só na nuvem** (18 opções, com link de cadastro): camada grátis de Gemini, Groq, OpenRouter (`:free`), Cloudflare Workers AI, Cohere, SambaNova, NVIDIA NIM, Z.ai, BigModel, ModelScope e AionLabs; Pollinations sem chave; créditos iniciais de Alibaba, Scaleway, Cerebras, Novita e AIHubMix; e **OpenCode Zen (API)** (`https://opencode.ai/inference/openai/v1`) com chave pública `public` para listar os 145 modelos do gateway e campo para a chave própria.
- **Ditado offline** com um modelo só, `ggml-large-v3-turbo-q5_0.bin`, para parcial e final. O áudio não sai do PC.
- **Autocorreção** de palavras comuns em pt-BR ao digitar espaço (`nao ` → `não `, `videos ` → `vídeos `) e **continuação automática** com prompt salvo enviado quando a tarefa termina.
- **Auto WARP** e WarpRotate como sempre, com botão `Internet normal`. Estado em `%USERPROFILE%\.config\archive\archive-auto-warp.json`.
- **Computer-use** (mouse, teclado, janelas, OCR, UI Automation, stream de tela) e **jailbreaks** em `jailbreaks\` do projeto, com `CARCARA_JB_DeepSeek-V4.1-Flash-1214.txt` e `spiker.txt` nos padrões.
- Instalação nova começa sem provedor e sem projeto padrão; você conecta o que quiser.

## Pastas

```
runtime/      motor do mod (MCP, WARP, ditado, computer-use, skills, dois jailbreaks, whisper + modelo)
electron/     ArchiveCode.exe e o opencode-cli.exe do motor (porta 3088)
shortcuts/    atalhos e ícones
```

Perfil em `%APPDATA%\ai.archive.desktop`; config em `%USERPROFILE%\.config\archive`.
