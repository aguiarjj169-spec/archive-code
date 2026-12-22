# Lunx · Verde-limão e títulos condensados

A [captura de referência](validacao-lunx-referencia.png) mostra a composição original. Identifique cada releitura pelo arquivo gerado e pela aba exibida. Compare a hierarquia, o contraste e os espaços.

## 1. Escolha a forma

Na releitura de 1344 × 840, o trilho fica 20 px à esquerda do painel. Entre as colunas há 16 px. À esquerda ficam os indicadores, no centro o personagem inteiro e à direita os ajustes de caixa e traçadores. Deixe espaço acima da cabeça para o nome e abaixo dos pés para arma e distância.

Use o [pedido central](../examples/lunx.json) como ponto de partida.

```json
{"style":"aether","lang":"cpp","brand":"Lunx","theme":"verde-limão","typography":"condensed","radius":22,"hp":87,"meters":24}
```

Mude `style` para `tidal` se quiser o personagem à esquerda, `vector` para recortes, `noctis` para uma prévia separada ou `onyx` para compactar os controles. Experimente [Onyx com abas embaixo](../examples/lunx-horizontal.json). Para criar uma [grade inédita](../../thox-ui-layout/references/grade.md), desenhe os grupos e implemente a nova geometria na cópia de trabalho. Preserve as cores e a hierarquia abaixo.

## 2. Aplique a identidade

| Elemento | Tratamento da referência |
| --- | --- |
| Fundo e painel | Fundo `#050704`, painel em gradiente de `#14200C` a `#070B05` e cartões `#10160C`. |
| Seleção | Destaque `#C6FF00`. Sobre ele, use `#0A1008` para ícones, textos e alavancas. Deixe os ícones inativos em `#9AAB78` sobre fundo escuro. |
| Tipografia | Marca em maiúsculas de 30 px, título de 24 px e seções de 16 px. Use Barlow Condensed na web para esses títulos. Mantenha rótulos em Geist 14 px e números monoespaçados de 12 px. |
| Personagem | Mantenha o operador em escala natural e retire os efeitos de cenário. Preserve as cores da figura e a leitura dos números. |

Nos destinos nativos, use fontes locais e confira a largura dos títulos. Ajuste primeiro o espaçamento entre letras se o título encostar nos controles.

## 3. Teste a releitura

Percorra as seis abas e volte a Visuals. O indicador segue o eixo das abas em 180 a 240 ms. Confira o contraste do ícone selecionado e o foco de teclado. Mude a cor da caixa e confirme que a navegação conserva o verde-limão. Com movimento reduzido, a seleção deve aparecer de imediato e o fundo deve ficar parado.
