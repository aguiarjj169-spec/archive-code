---
id: design-engineering
name: Design Engineering
description: Filosofia de polimento de componente e interacao, cobrindo press, hover, foco, origem de popover, timing de tooltip, transicao versus keyframe, clip-path e detalhe de drag. Use ao construir ou revisar componente de UI e quando nenhuma skill mais estreita se aplica. Trigger on design engineering, component polish, press state, hover, popover origin, tooltip delay, clip-path, transition, keyframe, drag detail, UI polish.
---

# Design Engineering

## Regra central
O componente parece bom quando cada estado responde a uma pergunta do usuario. Polimento nao e enfeite: e remover ambiguidade.

## Estados obrigatorios
| Estado | Resposta visual | Duracao |
|---|---|---|
| repouso | legivel, sem sombra falsa | — |
| hover | muda cor de superficie ou borda, no maximo 2 px de deslocamento | 120-160 ms |
| press | scale 0.97 ou deslocamento 1 px, sem mudar layout | 80-120 ms |
| foco | anel 2 px com offset 2 px, sempre visivel | imediato |
| disabled | perde contraste e cursor, nao apenas opacidade | — |
| carregando | mantem geometria, troca conteudo por skeleton | — |
| erro | cor + icone + texto, nunca so cor | — |

## Press e hover
- `transform: scale(0.97)` em botao; nunca `width`/`padding`.
- Hover em touch nao existe: use `@media (hover: hover)`.
- Em lista, hover de linha inteira e melhor que hover de texto.
- Nao anime `box-shadow`; anime `opacity` de uma pseudo-camada de sombra.
- Em botao com icone, o icone desloca 1-2 px na direcao da acao.

## Popover e tooltip
- Popover nasce do elemento que o abriu: `transform-origin` no canto correspondente.
- Se nao couber abaixo, abre acima mantendo a origem.
- Tooltip: atraso de 300-500 ms na primeira abertura, 0 ms enquanto o ponteiro esta na mesma familia de alvos.
- Tooltip nao rouba foco, nao bloqueia clique e fecha com Esc.
- Menu: 8 px de offset do gatilho, 4 px entre itens, largura minima do gatilho.

## Transicao versus keyframe
- Transicao para estado que o usuario controla (hover, foco, aberto/fechado).
- Keyframe para entrada orquestrada que precisa acontecer uma vez.
- Nunca use keyframe com `forwards` para estado que precisa ser interrompido.
- `transition: all` e proibido: liste propriedades.
- Saida mais rapida que entrada (ex.: entrada 220 ms, saida 140 ms).

## Clip-path
- Use para revelar, mascarar e recortar sem mudar layout.
- `clip-path: inset(0 0 100% 0)` revela de cima para baixo; anime para `inset(0)`.
- Para circulo: `circle(0% at 50% 50%)` ate `circle(75%)`.
- Sempre teste com conteudo de altura variavel.
- Forneca fallback: sem suporte, o elemento aparece sem animacao.

## Drag
- Inicie depois de 4-8 px.
- Durante o drag: `cursor: grabbing`, `user-select: none`, `touch-action: none` na area.
- Elemento arrastado sobe 1 nivel de sombra e 1-2% de escala.
- Solte com mola; se a velocidade passar do limite, dispare a acao.
- Restaure a posicao com a mesma geometria se cancelar.

## Detalhes invisiveis
- Icone alinhado optico, nao matematico.
- Texto de botao com `text-wrap: balance` so em titulo; nunca em label.
- Numero em contador com `tabular-nums`.
- Skeleton com a mesma altura do conteudo final.
- Empty state com acao, nao so texto.
- Toast empilhado no maximo 3; o resto agrupa.
- Scroll lock sem salto de layout: compensar a barra.

## Checklist de revisao
1. Todo estado tem resposta visual?
2. Alguma transicao usa `all`?
3. A animacao parte do valor atual quando interrompida?
4. O foco de teclado e visivel e nao e cortado por `overflow: hidden`?
5. O componente funciona com texto 200% maior?
6. O componente funciona sem hover?
7. O componente funciona com reduced-motion?

Fonte: adaptado de emilkowalski/skills `emil-design-eng`.
