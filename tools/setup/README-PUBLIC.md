# Archive Code 2.11.2

Archive Code é o OpenCode 2.5.2 (Electron + CLI) com marca própria e alguns extras: Auto WARP, ditado por voz offline, computer-use com visão da tela, agentes automáticos com skills, jailbreaks e a barra clássica da UI 2.5.4 no compositor. O motor é o OpenCode (MIT, `LICENSE`); o resto é este build. Nada aqui é oficial do OpenCode nem da Cloudflare.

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

**Atualizações manuais.** Esta build não consulta o GitHub nem baixa instalador — o estado do atualizador responde `disabled: true`. Para atualizar, rode o `ArchiveCode-Setup.exe` do release novo por cima.

**Desinstalar.** Aplicativos instalados → Archive Code (ou `uninstall.exe /silent`, com `/purge` para apagar também os dados do usuário).

## O que tem aqui dentro

- **Barra única no compositor** (UI 2.5.4): `WarpRotate`, `Internet normal`, `Auto WARP`, `Criar Jailbreak`, `Melhorar`, `Desfazer` e `Jailbreak`; botão de microfone ao lado de Enviar; wordmark `ARCHIVE CODE` na tela inicial; sem hub OLED, sem Configurações nativas do OpenCode e sem indicador de uso de tokens/custo no cabeçalho.
- **MCP único `archive-skills`** com 51 ferramentas: 33 nativas + 18 do CRACKER SKW v3 com prefixo `skw_` (`skw_crackear` é a porta de entrada). A biblioteca traz **2.406 skills** (11.820 arquivos, 117 MB) com índice em `runtime/defaults/skills-index.json` gerado no build. As skills padrão ficam só na instalação: a inicialização e o sync do projeto removem cópias integrais antigas de `~/.config/archive/skills` e `<projeto>/.opencode/skills`, mantendo skills próprias ou editadas, e o CLI não injeta mais as 2.406 skills no system prompt.
- **20 agentes** em `runtime/defaults/agents`: `master` no seletor do compositor e mais 19 subagentes acionados pela própria IA (analisador, treze do fluxo de vídeo, cinco gerais), todos passando pelo roteador de skills.
- **Provedores**: modal "Adicionar provedor customizado" (nome, URL, chave, modelo, detectar modelos e salvar). Sem catálogo de APIs grátis nem cadastro de chaves na nuvem.
- **Ditado offline** com um modelo só, `ggml-large-v3-turbo-q5_0.bin`; PCM mono 16 kHz, transcrição pelo `whisper.cpp` local e envio no Enviar durante a gravação. O áudio não sai do PC.
- **Auto WARP** e WarpRotate como sempre, com botão `Internet normal`. Estado em `%USERPROFILE%\.config\archive\archive-auto-warp.json`.
- **Computer-use** (mouse, teclado, janelas, OCR, UI Automation, stream de tela) e **jailbreaks** em `jailbreaks\` do projeto, com `CARCARA_JB_DeepSeek-V4.1-Flash-1214.txt` e `spiker.txt` nos padrões.
- Instalação nova começa sem provedor e sem projeto padrão; você conecta o que quiser.
- **Atualizações manuais**: o app não consulta o GitHub nem baixa instalador (`disabled: true`); instale o `ArchiveCode-Setup.exe` novo por cima.


## Pastas

```
runtime/      motor do mod (MCP, WARP, ditado, computer-use, skills, dois jailbreaks, whisper + modelo)
electron/     ArchiveCode.exe e o opencode-cli.exe do motor (porta 3088)
shortcuts/    atalhos e ícones
```

Perfil em `%APPDATA%\ai.archive.desktop`; config em `%USERPROFILE%\.config\archive`.
