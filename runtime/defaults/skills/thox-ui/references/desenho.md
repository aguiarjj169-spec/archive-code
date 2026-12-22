# Construir uma variação de Thox

## Ler um print

1. Recorte mentalmente a margem externa e as sombras. Delimite trilho, painel, prévia e grupos. Meça o espaço vazio entre irmãos. Se há um vão, preserve a separação externa. Se a moldura envolve abas e controles, reserve uma faixa interna. Defina o [formato das abas](abas.md) de modo independente.
2. Tome a largura do painel como referência. Para cada retângulo anote `(x - origemX) / largura`, `(y - origemY) / altura`, largura relativa e altura relativa. Use o centro da figura, não a margem transparente do PNG, como âncora visual.
3. Identifique a hierarquia. Uma faixa horizontal com filtros de equipe muda um conjunto de dados. O trilho muda a seção. Um botão de cor abre uma paleta e o alternador ao lado muda a visibilidade. Preserve três ações independentes.
4. Amostre fundo, painel e superfície elevada longe de contornos e sombras. Registre as pontas do gradiente. Derive foco e pressão a partir do destaque. Textos sobre azul-claro podem precisar de tinta escura.
5. Escolha a ficha mais próxima. Troque uma decisão estrutural por vez. Exemplo para uma variação entre Tidal e Vector, mantenha as coordenadas e o trilho de Tidal, substitua o marcador circular por uma caixa de Vector e preserve a área de clique existente.

## Desenhar em qualquer biblioteca

No desktop, adote 1344 × 840 como tela lógica de referência. Para caber em uma área maior ou equivalente, calcule `s = min(largura / 1344, altura / 840)` e `origem = (área - telaLógica * s) / 2`. Converta cada canto com `origem + ponto * s`. Em bibliotecas que já usam DIPs ou pontos lógicos, conte a escala do monitor uma vez. Use o mesmo retângulo no desenho e na interação. Em telas estreitas, reorganize as colunas ou role o conteúdo antes de comprimir os alvos.

Ordem de pintura da prévia

1. Fundo, gradiente e motivo do estilo.
2. Sombra e personagem PNG contido na área útil. Reserve uma linha superior para o nome e duas inferiores para arma e distância.
3. Caixa inteira ou cantos. Para cantos, use segmentos com comprimento de 10% a 16% da largura da caixa.
4. Barra de vida no lado esquerdo. Use `alturaCheia * hp / 100` e desenhe do rodapé para cima. O texto do número precisa continuar visível em 1 e em 100.
5. Nome, arma, distância. Teste cada item desligado e o controle geral desligado.

## Um componente completo

Exemplo de extensão com o indicador de proteção. Defina `mostrarColete` e `protecao` no perfil, dê a cada opção um ID fixo e nomes acessíveis, adicione um botão e um controle de 0 a 100. No desenho, condicione a segunda barra a `espAtivo && mostrarColete`. Ancore à direita, espelhe a fórmula da vida e deixe 8 px de distância da caixa. Copie o estado para o perfil e restaure ambos os campos. Com dois perfis, confirme que alterar um preserva o outro.

Para animação interrompível use o valor visível como origem, destino 0 ou 1 e `u = clamp(tempo / duração, 0, 1)`. Interpole com `1 - (1 - u)^3`. Use 160 ms no alternador e 240 ms para troca de aba como ponto de partida. Com movimento reduzido, desenhe o destino imediatamente. A ação lógica acontece no clique.

## Onde mexer na versão web

| Tarefa | Primeiro arquivo |
| --- | --- |
| Reordenar superfícies | `index.html`, depois a grade em `controls.css` |
| Mudar fontes, base e foco | `style.css` |
| Criar estado ou ajustar a prévia | `app.js` em `sections`, `sample` e `sync()` |
| Ações, teclado e perfis | `actions.js` |
| Pictogramas e fundo animado | `icons.js` e `background.js` |

Para poupar contexto, leia uma função e seus chamadores por vez. Compare o resultado a 100% e 150%, com movimento ligado e desligado. Use uma captura no mesmo enquadramento. Liste mudanças observáveis e diga quando os efeitos do nativo diferirem da prévia web.
