# Tidal · Prévia à esquerda

Faixa de personagem com ondas ocupa 45% da janela. A direita recebe os controles e o trilho externo. Três subabas em Visuals reduzem a densidade.

Comece pela divisão vertical sob o cabeçalho. Na metade de controles reserve 22 px de margem, 46 para a subnav e 16 de vão. Compartilhe o estado entre Jogadores, Aparência e Equipamento.

## Medidas da [captura v2.2](tidal.png)

Área de 1344 × 840 em pixels lógicos. Origem no canto superior esquerdo. Medidas arredondadas. Grupo indica o primeiro conjunto de controles. ESP indica a moldura do personagem.

| Região | X | Y | Largura | Altura |
| --- | ---: | ---: | ---: | ---: |
| Trilho | 1120 | 178 | 84 | 484 |
| Painel | 140 | 107 | 960 | 627 |
| Prévia | 141 | 184 | 431 | 549 |
| ESP | 262 | 286 | 188 | 373 |
| Cabeçalho | 141 | 108 | 958 | 76 |
| Grupo | 594 | 268 | 483 | 447 |
| Controle | 616 | 386 | 22 | 22 |
| Amostra | 967 | 382 | 88 | 30 |
| Aba | 1129 | 347 | 66 | 68 |

Base `#06101F`, relevo `#0A1B30`, destaque `#38DCFF`. Geist 14 e Plex 11 para hexadecimal. Use marca circular antes do rótulo. Código de cor alinhado à direita. Dê ao trilho 84 px e deixe 20 px de fundo visível.

## Exercício

Quando uma subaba ganhar muitas linhas, role só o grupo de controles. Preserve a leitura do personagem à esquerda.

Ative a barra de vida, altere o grupo de ajustes e volte. A barra e o indicador de seleção devem concordar.

Use o [recorte transparente](../assets/art/operador.png) e o [pedido inicial](../examples/tidal.json). Com outros personagens, preserve a razão de aspecto e confira a linha dos pés.
