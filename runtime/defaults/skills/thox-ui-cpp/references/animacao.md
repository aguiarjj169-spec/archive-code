# C++ · Dear ImGui

`Tween::step` em `thox.cpp` guarda origem, destino, valor visível e tempo decorrido. `UI::animate` localiza essa curva por `ImGuiID` dentro de `State::effects`. Um item que voltou depois de um quadro ausente assume o valor atual do perfil. Evite usar o rótulo traduzido como único identificador de um controle novo.

Dentro de `UI::toggle`, depois de atualizar o booleano no clique, a alavanca é desenhada assim no modo arredondado.

```cpp
ImGui::PushID(id);
const float f = animate("switch", value ? 1.f : 0.f, switchTime);
ImGui::PopID();
disk(x - 10.f + 20.f*f, y, 7.f, contrastInk(a,0x30374b,f));
```

Os tempos estão em segundos. Pressão 0,08, destaque 0,12, botão 0,16, menu 0,18 e aba 0,24. Os botões quadrados modulam o alfa. `chrome.inl` resolve cliques antes de pintar o destaque. Para uma barra horizontal leia `tabX` e `tabY` em `thox.hpp`. Não mova o retângulo de clique ao animar a seleção.

Use `Navigation` para calcular os centros das seis abas. Cada botão recebe um índice inteiro para o clique. O seletor usa a posição fracionária de `State::selector` nos mesmos eixos. Se o destino mudar durante o percurso, retome da posição visível e pinte o seletor uma só vez. O estado de foco usa uma linha fina e o de hover só uma tinta translúcida.

O seletor sublinhado desliza sob o texto e mantém as letras claras. Nas opções reta e chanfrada, recorte a segunda passagem dos ícones à área selecionada para preservar o contraste enquanto a faixa cruza as abas. Em movimento reduzido, fixe o índice de destino já no primeiro quadro.

Calcule a luminância da superfície visível com `contrastInk`. Um preenchimento verde-limão pede ícones escuros. Quando o fundo continua escuro, conserve o texto claro. Em Combate, o círculo usa o mesmo tempo de entrada do menu. O raio segue o slider imediatamente. A fase da varredura de Exploit só avança durante a exibição dessa aba com o movimento ativado.

Os controles da página entram com 65% de opacidade e chegam a 100% em 240 ms. A função `fade` usa a curva da aba selecionada somente nos vértices de `visuals` ou `controls`. A prévia mantém a opacidade e as áreas de clique ficam fixas. Ao voltar rapidamente para a aba anterior, a transição continua do valor atual daquela aba.

O menu usa `State::reveal`. A função `fade` aplica a opacidade aos vértices novos, preservando o cenário. `win32.cpp` consulta a preferência de animação do sistema. Se `s.motion` ou a preferência bloquear o efeito, o próximo desenho fixa o destino.

Execute CTest conforme [Compilar](compilar.md). O teste `Interacoes` inverte a curva após 80 ms, verifica continuidade e simula um quadro longo. Também mede a opacidade dos controles ao mudar de página, voltar rapidamente e desativar o movimento pelo sistema ou pelo menu. O teste `RenderDX11` confere o caminho de renderização. Para validar o aspecto, compare abas, perfil e alternadores em 100% e 150%.
