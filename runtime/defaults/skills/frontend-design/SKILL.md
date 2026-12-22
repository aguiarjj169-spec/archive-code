---
id: frontend-design
name: Frontend Design
description: Direcao visual intencional para UI nova ou redesenho, com tipografia, cor, layout e detalhe que nao parecem template. Use ao criar landing page, dashboard, portfolio, app web ou ao reformular uma tela existente. Trigger on frontend design, direcao visual, landing page, redesign, tipografia, paleta, hero, layout, visual design, anti-template.
---

# Frontend Design

## Contrato
Toda tela precisa de uma ideia visual que possa ser dita em uma frase. Se a frase e "dashboard limpo com cards", ainda nao existe direcao. Escolha a direcao antes de escrever CSS.

## Brief de direcao (5 eixos)
Defina e registre no topo do arquivo de estilo:

1. **Temperatura** — frio industrial, neutro editorial, quente artesanal.
2. **Densidade** — respirado (muito espaco, pouca informacao por tela) ou compacto (painel de operacao).
3. **Epoca** — referencia fisica: terminal anos 80, impresso suico, catalogo industrial, software de instrumento.
4. **Material** — papel, metal escovado, vidro, tinta, fosforo.
5. **Acento** — uma cor de acao, uma cor de estado. Nada mais.

Sem os cinco, o resultado cai no default de framework.

## Tipografia
- Escolha **duas familias**: uma display com personalidade (grotesk condensada, serifada de titulo, mono) e uma de texto com boa altura-x.
- Nao use Inter/Roboto/Open Sans como display sem motivo declarado. Se usar, diferencie por peso, tamanho e tracking.
- Escala: razao 1.25 em app, 1.333 em site. Base 16 px, corpo 15-18 px, display 40-96 px.
- Tracking: negativo (-0.02 a -0.04em) em titulo grande; positivo (0.04-0.12em) so em label curto em caixa alta.
- Line-height: 1.05-1.15 em display, 1.45-1.6 em corpo, 1.2 em UI densa.
- Numeros tabulares em tabela, preco, metricas e contadores: `font-variant-numeric: tabular-nums`.
- Maximo de 68-75 caracteres por linha de texto corrido.

## Cor
- Trabalhe em OKLCH para rampas perceptuais: `oklch(0.62 0.14 250)`.
- Neutros tintados na matiz do acento (chroma 0.005-0.02), nunca cinza puro.
- Uma cor de acento com 3 papeis: texto sobre fundo, fundo de botao, borda de foco. Verifique contraste nos tres.
- Contraste minimo: 4.5:1 para texto normal, 3:1 para texto grande e componente de UI.
- Fundo nao e sempre branco: papel `#F4F1EA`, carvao `#111311`, tinta `#0B0D12` mudam a leitura inteira.
- Gradiente so quando simula luz ou material; nunca roxo-azul decorativo.

## Layout
- Escolha uma tensao: assimetria 2/3 + 1/3, coluna unica larga, grid quebrado por um elemento que sangra a borda.
- Use uma unidade de espaco (4 ou 8 px) e uma escala: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- Hero: uma mensagem, uma prova, uma acao. Sem tres botoes competindo.
- Cards so quando o conteudo e realmente colecao. Lista, tabela, split e faixa tambem sao layout.
- Alinhe a primeira dobra a uma linha de grade visivel. Nada de elemento "quase" alinhado.
- Deixe o vazio trabalhar: margem externa maior que o gutter interno.

## Detalhe que separa
- Borda de 1 px com cor derivada do fundo, nao `#ddd` universal.
- Raio consistente: escolha 0, 4, 8 ou 12 e nao misture.
- Sombra em duas camadas: contato curto e ambiente longo, com baixa opacidade.
- Icone desenhado no mesmo peso de traco do texto (1.5 ou 2 px), tamanho optico 16/20/24.
- Imagem com tratamento: grao, duotone, recorte ou moldura. Foto crua de banco de imagem e tell.
- Microestado: hover muda cor e posicao no maximo 2 px; foco tem anel visivel; disabled perde contraste, nao opacidade apenas.

## Anti-padroes
- Tres cards iguais com icone no topo e titulo de duas palavras.
- Eyebrow em caixa alta com tracking largo em toda secao.
- Gradiente de texto, glow e blob de fundo.
- Emoji como icone de feature.
- Badge "Novo" pulsando.
- Espacamento aleatorio entre secoes (72, 88, 120 px sem sistema).
- Fonte default do framework com peso 700 em tudo.

## Entrega
1. Declare a direcao em uma frase.
2. Defina tokens (cor, tipo, espaco, raio, sombra) antes dos componentes.
3. Implemente a primeira dobra completa, depois o resto.
4. Verifique em 375, 768 e 1440 px; hover, foco, disabled e vazio.
5. Entregue com a frase de direcao e a lista de fontes usadas.

Fonte: adaptado de anthropics/skills `frontend-design` (Apache 2.0).
