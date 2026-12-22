# Abas e indicador

Decida primeiro onde termina a moldura do menu. Depois escolha a borda, a forma de seleção e o raio do painel. A posição da prévia do personagem pode ser decidida separadamente.

| Pedido | Ajuste | Resultado visual |
| --- | --- | --- |
| Integradas, internas, dentro da UI | `"placement":"inside"` | O contorno do painel envolve a faixa e os controles. Há só um divisor entre eles. |
| Soltas, flutuantes, fora da UI | `"placement":"outside"` | O trilho fica em uma peça independente. Deixe um vão visível. |
| No topo, embaixo, à esquerda ou à direita | `"dock":"top"`, `"bottom"`, `"left"` ou `"right"` | A direção das setas do teclado acompanha o eixo. |
| Retas, sem arredondamento | `"tabShape":"square"` | Seleção retangular com cantos de 90 graus. |
| Traço sob a aba, filete | `"tabShape":"underline"` | A linha acompanha a seleção junto aos rótulos. Em uma coluna, corre pela borda vertical. |
| Chanfradas | `"tabShape":"cut"` | Dois cantos recortados. Mantenha a área de clique retangular. |
| Painel de cantos retos | `"radius":0` | A moldura principal perde o raio. Escolha a forma do seletor em separado. |

Em `auto`, a seleção interna é reta e a externa segue a identidade da composição. O lado automático é direito no Tidal e esquerdo nas demais bases. Quando o pedido pede uma UI nova e dá liberdade, varie também a navegação. Para reproduzir um pedido antigo sem esses campos, preserve as abas externas originais.

## Três escolhas para testar

1. Para seis nomes curtos e pouco espaço lateral, use [Rob Run](../examples/rob-run.json). O filete roxo atravessa a barra superior. O painel conserva raio de 22 px.
2. Se o conteúdo central precisa de altura, use [Aether com seleção reta](../examples/reta.json). Reserve a coluna esquerda dentro da janela. Reduza para ícones em larguras menores e mantenha os nomes acessíveis.
3. Para uma leitura mais angular, use [Vector com chanfros](../examples/corte.json). A barra inferior fica no mesmo contorno. O rodapé e a faixa não podem dividir a mesma área de clique.

Há exemplos específicos de [C#](../examples/filete-csharp.json) e [Rust](../examples/trilho-rust.json). Para mudar a linguagem, edite apenas `lang`. Se o pedido não indicar linguagem, omita o campo ou use `cpp`.

## Construir uma forma própria

1. Desenhe a moldura, a faixa e a área de conteúdo como três retângulos. Reserve o espaço da faixa antes de colocar cabeçalho, rodapé e figura. Calcule as medidas com [thox-ui-layout](../../thox-ui-layout/SKILL.md).
2. Divida a faixa em seis áreas de clique fixas. Use os mesmos centros para ícone, texto, foco e ponto final da animação. Teste primeiro o primeiro e o último item.
3. Desenhe um seletor único por baixo dos ícones. Para uma aba em trapézio, por exemplo, desloque as duas pontas superiores para dentro 8 px. Para uma linha dupla, desenhe dois segmentos dentro do mesmo seletor. Mude apenas o contorno, sem clonar um botão.
4. Ao clicar de novo durante o percurso, leia a posição atual do seletor e redirecione-o para o novo centro. Faça a troca de página uma vez. Com movimento reduzido, mostre o estado final de imediato. Confira [Animação](../../thox-ui-motion/SKILL.md).
5. Novos desenhos livres exigem editar o componente da linguagem escolhida e a prévia que o acompanha. Use `chrome.inl` em C++, `Navigation.cs` em C# e a função de desenho das abas em Rust. Mantenha o JSON nos valores aceitos pelo gerador.

## Conferência

Troque de Visuals para Ajustes e volte antes do fim da transição. A aba anterior perde o destaque sem deixar um segundo preenchimento. Teste também alternância por teclado e foco. Em uma janela estreita, confira a primeira e a última aba, o título e o botão de fechar. Na versão web, rode `python skills/thox-ui/scripts/testar_abas.py MinhaUI/Preview.html` com Playwright e Chrome para medir a ida e a inversão com movimento ligado.
