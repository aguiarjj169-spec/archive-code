---
name: thox-ui-motion
description: Implemente e teste animações de menus Thox em C++, C#, Rust e CSS. Use para entrada e saída, seletor de abas, foco de teclado, alternadores, sliders, diálogos, fundos animados e redução de movimento.
---

# Movimento de interfaces

Respeite a linguagem indicada no pedido. Sem linguagem explícita, gere o projeto em C++ com a prévia HTML associada.

Para uma interface de cheat, mostre primeiro a prévia local com dados simulados, sem conexão com jogo. Identifique a origem da captura. Para demonstrar movimento, registre uma sequência ou meça o estado em vários instantes.

Leia apenas o exemplo do destino. Comece pelo controle pedido. Use o componente que já aparece na tela como base.

| Destino | Guia prático |
| --- | --- |
| C++ · ImGui | [Estado por ID e tempo por quadro](../thox-ui-cpp/references/animacao.md) |
| C# · WPF | [Relógio por propriedade](../thox-ui-csharp/references/animacao.md) |
| Rust · egui | [Interpolação e repintura](../thox-ui-rust/references/animacao.md) |
| Prévia HTML | [Foco, transições e fundo](references/web.md) |

## Plano curto para a IA

1. Escreva uma linha com evento, ID, propriedade visual, início, fim, duração e curva. Exemplo de alternador, `clique | box | posição X | atual | 15 ou 0 | 160 ms | cúbica de saída`.
2. Mude o estado lógico uma vez no evento. A prévia e o perfil leem esse estado. A animação lê o valor desenhado e segue até o novo destino. Separe a área de clique do desenho móvel.
3. Reserve um valor por controle e propriedade. Em uma inversão, amostre o valor atual e redefina a origem. Em um controle novo, mostre o valor correto do perfil sem animar desde zero.
4. Para transições de duração fixa, use tempo monotônico. Calcule `u = clamp((agora - início) / duração, 0, 1)` e `valor = origem + (destino - origem) × (1 - (1-u)³)`. O adapter Rust usa `u²(3-2u)` para uma partida gradual. Com duração zero ou movimento reduzido, aplique o destino antes de fazer a divisão.
5. Termine no valor exato, descarte o relógio e pare de solicitar quadros quando nada mais mudar. Não grave o progresso da animação no perfil.

## Escolher um efeito

- Menu. Revele o conteúdo por opacidade em 180 a 240 ms. Até 10 px de deslocamento. O primeiro carregamento web usa 450 ms. Inative a interação no início da saída.
- Aba. Mantenha o trilho parado. Mova o indicador no eixo da navegação ou interpole a cor da aba selecionada. Troque o conteúdo sem empilhar controles clicáveis. Duração de 180 a 240 ms.
- Alternador. Deslize a alavanca e ajuste o preenchimento em 160 ms. Se for quadrado, revele o visto. Mantenha caixa, nome e vida independentes.
- Slider. A posição acompanha o dedo ou o mouse a cada evento. Anime só o destaque ou o tamanho da alça.
- Foco. Mantenha contraste e contorno visíveis desde o primeiro quadro. Uma aproximação de 4 px em 180 ms basta. Para toque ou pressão, use 1 a 2 px em 75 a 125 ms.
- Cenário. Mova ondas, órbitas ou linhas atrás do conteúdo. Preserve a figura e a leitura dos números. Pause o ciclo quando a tela não estiver visível.

## Testar

Alterne aos 80 ms, antes do término. Confira continuidade, posição final, clique único e ausência de atrasos acumulados. Se houver atalho de visibilidade, aguarde a entrada, oculte o menu, confira que sumiu e reabra. Repita com dois toques rápidos. Desligue animações durante uma transição. Inicie outra sessão com movimento reduzido e confira o fundo antes de pausar qualquer quadro. Verifique o mesmo estado final com movimento ligado e desligado. Teste 30, 60 e 144 quadros por segundo com [curvas.py](scripts/curvas.py).

Abra `Laboratorio.html` na raiz do pacote para testar as prévias. Para reconstruir use `python skills/thox-ui-motion/scripts/montar.py OutraPrevia.html` em um nome novo. A velocidade do laboratório afeta as transições de interface. O cenário usa seu próprio relógio.

Escolha o estilo, depois o tema Original, Lunx, Carmesim ou Roxo. Em **Internas**, confirme que o trilho faz parte do painel. Em **Externas**, confira o vão entre as duas peças. Troque o lado e compare abas retas, sublinhadas e chanfradas. O raio controla os cantos do painel. **Gerar pedido** registra `placement`, `dock` e `tabShape` junto com o tema. Roxo usa `#8B4DFF`.

## Um indicador por seleção

Ao trocar de aba no Aether, preserve o fundo transparente do botão. Desloque apenas o indicador existente e dê ao hover um realce de ícone. Confira a [reversão e o contraste](../thox-ui/references/modulos.md) com [testar_abas.py](../thox-ui/scripts/testar_abas.py).
