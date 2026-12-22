---
name: computer-use
description: Opere a tela do Windows com visão em tempo real (stream contínuo JPEG/MJPEG), OCR, mouse, teclado e UI Automation pelo MCP archive-skills. Use para jogar ou operar um jogo/app, navegar menus, extrair valores visíveis, achar offsets na memória e testar visualmente o resultado. Trigger on computer-use, controlar a tela, screenshot, OCR, mouse, teclado, clicar, digitar, operar jogo, jogar, ver tela, tempo real, stream de tela, achar offset, offset no jogo, game cheat, automacao de tela.
---

# Computer Use — olhos e mãos na tela

O MCP `archive-skills` controla o desktop real. Para jogos e loops de ação, **use o stream contínuo**: um único processo persistente captura a tela a 15 fps (configurável) e codifica JPEG em baixa latência; `screen_look` devolve o frame mais recente em poucos milissegundos, sem spawnar PowerShell por ação.

## Visão em tempo real (caminho principal)

| Ferramenta | Para que serve |
| --- | --- |
| `screen_stream_start` | Inicia o stream persistente (`fps` 1–30, `scale` 0.1–1, `quality` 10–95, `idleTimeoutSec`). Reutiliza se já estiver ativo; devolve `port`, `width/height`, `fps`, `streamUrl`. |
| `screen_stream_status` | `running`, `seq`, `frames`, `frameAgeMs`, `fps`, `jpegBytes`, `error`, `streamUrl`. Use para saber se o stream está vivo e qual a idade do último frame. |
| `screen_stream_stop` | Encerra o processo do stream (também encerra sozinho por ociosidade ou quando a sessão MCP fecha). |
| `screen_look` | Lê o **último frame já pronto** do stream (JPEG inline + meta `seq`, `frameAgeMs`, `width/height`). Aceita `region {x,y,width,height}` em pixels reais da tela e `scale`/`quality` para recorte fino e rápido. |
| `screen_burst` | N frames rápidos (`frames` 1–12, `intervalMs` 20–3000) para movimento/queda/animacão; devolve as imagens em sequência. |
| `screen_watch` | Observa a tela por `durationMs` (até 15000) e devolve **só os frames em que a imagem mudou** (`seq` novo) com `offsetMs` — espera transição, carregamento, animação ou reação do jogo. |

Loop de jogo: `screen_stream_start` → `screen_look` → decide → age (`keyboard_state`/`mouse_click` com `human:true`) → `screen_watch {durationMs: 250, intervalMs: 50}` ou `screen_look` para verificar a reação → repete. `screen_capture` (PNG) continua disponível para janela específica, recorte de alta fidelidade ou evidência salva em disco.

## Entrada humanizada (anti-detecção de bot)

`mouse_move`, `mouse_click`, `mouse_drag`, `mouse_scroll`, `keyboard_type` e `keyboard_key` aceitam `human: true`:

- Mouse: curva de Bézier com desvio lateral, ease-in-out, micro-jitter decrescente e pausas variáveis por passo; clique com duração e intervalo irregulares.
- Teclado: ritmo irregular por caractere (55 ms base ± variação) com pausas maiores em espaço/pontuação; teclas com tempo de pressão e intervalo variáveis.
- Em jogo, prefira `human: true` em cliques e digitação; para andar/segurar use `keyboard_state` `down`/`up` e solte tudo no fim. Não repita o mesmo clique em intervalos idênticos: varie 60–250 ms.

## Demais ferramentas

| Ferramenta | Para que serve |
| --- | --- |
| `screen_info` | Tamanho da tela virtual e monitores, cursor atual, janela em foco, DPI. |
| `screen_capture` | PNG de `mode`: `screen` virtual, `monitor`, `window` por `hwnd`/`pid`/`title`, ou `region` `{x,y,width,height}`; aceita `path` e `scale` (0–1); devolve imagem inline + caminho. |
| `screen_ocr` | OCR do Windows (`Windows.Media.Ocr`) sobre tela, janela ou região; devolve texto e palavras com coordenadas originais. Use para achar números/HUD/menus e converter para clique. |
| `window_list` | Lista janelas visíveis com `hwnd`, `pid`, `process`, `title`, `rect`, `foreground`, `minimized`. |
| `window_focus` | Traz a janela para frente e devolve se ficou em foco. |
| `window_action` | `minimize`, `maximize`, `restore` ou `close`. |
| `mouse_move` | Move para `x`,`y` absolutos ou relativo (`dx`,`dy`). |
| `mouse_click` | Clica em `x`,`y` (ou posição atual) com `button` `left`/`right`/`middle` e `count` (1–5). |
| `mouse_drag` | Arrasta de (`fromX`,`fromY`) até (`toX`,`toY`) com duração. |
| `mouse_scroll` | Rola a roda em `x`,`y`; `amount` positivo sobe, negativo desce. |
| `keyboard_type` | Digita texto Unicode (inclui acentos) no foco atual; use `\n` para Enter e `\t` para Tab. |
| `keyboard_key` | Pressiona combinações: `"enter"`, `"ctrl+s"`, `["alt","f4"]`, `"f5"`; `repeat` e `holdMs`. |
| `keyboard_state` | Segura (`state:"down"`) ou solta (`"up"`) teclas por scancode — andar/segurar botão em jogos. |
| `clipboard` | `op:"get"` ou `op:"set"` com `text`. |
| `ui_find` | Lista controles acessíveis (nome, tipo, `automationId`, `rect`, `center`, padrões) na janela em foco, por `hwnd`/`pid`/`title` ou `allWindows:true`. |
| `ui_invoke` | Aciona um controle por `name`/`query`/`controlType`/`index`: tenta `ValuePattern` (se `value`), `InvokePattern`, `SelectionItemPattern`, `TogglePattern`, `ExpandCollapsePattern` e, sem padrão, clica no centro. |

## Procedimento padrão

1. `screen_stream_start` (ou `screen_info` para resolução/DPI/janela em foco).
2. Para um jogo/app específico: `window_list` → `window_focus` pelo título ou `pid`. Se o alvo não expõe texto (jogo DirectX), leia a imagem com `screen_look`; se a janela não pode ser trazida à frente, `screen_capture` com `title`/`hwnd` captura a região dela.
3. `screen_look` (ou `screen_ocr` quando o alvo tem texto nativo) e identifique o alvo: botão, item de menu, valor do HUD, coordenada de tela.
4. Aja com a ferramenta certa: `ui_invoke` quando houver UI Automation; `mouse_click`/`keyboard_key` com `human:true` para o resto.
5. Espere a UI reagir (`screen_watch` com `durationMs` 200–600, ou `sleep` + `screen_look`) e **verifique o efeito no frame novo** (`seq` mudou). Se não mudou, recalcule as coordenadas — não repita o mesmo clique às cegas.
6. Em jogo: sempre `keyboard_state` `down` + ação + `up` para não deixar tecla presa; solte tudo no fim.

## Regras de coordenadas

- As coordenadas são de tela virtual em pixels físicos (o helper é DPI-aware). Se `screen_look`/`screen_capture` usaram `scale`, converta: `tela = pixel_da_imagem / scale + origem_da_regiao`; com `region {x,y,width,height}`, some `region.x/y` e divida por `scale`.
- `screen_ocr` devolve `words[].x/y/width/height` já na escala original e relativos à captura (região/janela). Some a origem (`region.x/y` ou `window.rect.x/y`) antes de clicar.
- Em monitores múltiplos, prefira `region` ou `window` para não acertar o monitor errado.
- Nunca clique na região da própria barra de tarefas ou em outro app por engano: confirme `foreground` com `screen_info` antes de séries de cliques.

## Jogo + memória (achar offsets sozinho)

Combine o computer-use com a leitura de memória e as skills de RE (`cheat-engine`, `reverse-engineering`, `re_scan_pattern`):

1. Opere o jogo pela tela (`keyboard_state`/`mouse_click` humanizados) e observe o valor visível: `screen_look` + `screen_ocr` (ex.: munição `30`, vida `100`, ouro).
2. Leia a memória do processo alvo com a ferramenta de leitura/scan disponível na sessão (Cheat Engine, script próprio ou driver de leitura) e procure o valor observado; filtre pelo tipo (`int32`, `float`, `double`).
3. Faça uma ação na tela que mude o valor (atire, tome dano, colete): observe o novo valor com `screen_look`/`screen_ocr` e refine o scan (`changed`/`unchanged`/`new value`).
4. Repita até 1–3 endereços candidatos. Escreva o novo valor e confirme o efeito **visual** pelo stream (`seq` novo + leitura do frame).
5. Ache o ponteiro/estrutura: pare a ação, reinicie o jogo pela tela e veja o que permanece estável; use pointer scan ou padrão (`re_scan_pattern`) para achar a base estática.
6. Salve offsets, assinatura, versão do jogo e evidência em `.archive/memory` (`memory_write`).

## Segurança operacional

- O helper controla o mouse/teclado reais do desktop. Antes de `keyboard_type`, confirme a janela em foco; para texto sensível use `clipboard` + `keyboard_key` `ctrl+v`.
- `window_action close` e combinações como `alt+f4` fecham janelas: verifique `title`/`pid` antes.
- `keyboard_type` tem limite de 20 mil caracteres por chamada; para textos longos use `clipboard set` e cole.
- O stream escuta só em `127.0.0.1` e encerra sozinho após ociosidade, no `screen_stream_stop` ou quando o processo MCP termina.
- Se uma captura falhar com "Janela minimizada ou sem área visível", restaure/focalize a janela ou use `mode:"screen"`/`screen_look`.
- Ferramentas retornam status de erro do MCP com a causa; leia a mensagem e corrija o parâmetro em vez de repetir.
