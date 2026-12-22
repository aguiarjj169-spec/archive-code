# C++17 com Dear ImGui e Direct3D 11

## Compilar o menu gerado

Execute na pasta que contém `CMakeLists.txt`, `thox_preset.hpp` e `operator.png`. Use Windows, CMake 3.24+ e Visual Studio 2022 com desenvolvimento desktop em C++. A primeira configuração baixa o Dear ImGui 1.91.9b com SHA-256 fixado. Se já tiver essa versão extraída, acrescente `-DFETCHCONTENT_SOURCE_DIR_IMGUI="C:/deps/imgui-1.91.9b"` ao primeiro comando.

```powershell
cmake -S . -B build -G "Visual Studio 17 2022" -A x64
cmake --build build --config Release
ctest --test-dir build -C Release --output-on-failure
.\build\Release\Thox.exe
```

Mantenha o PNG e a licença do ImGui junto ao executável. Insert oculta e reabre o menu. Ctrl K filtra as abas por nome. O botão + amplia a prévia e Esc volta. Os perfis Principal e Alternativo são salvos em `thox.profiles` ao fechar a janela. Use Perfis para restaurar os valores do modelo.

## Conferir a imagem nativa

Rode `.\build\Release\Thox.exe --capture` e confira o código de saída. O programa desenha o estado inicial com Direct3D 11, sem abrir a janela, e substitui `Thox-Preview.png` na pasta do executável. Ele não carrega nem salva perfis nesse modo. A captura estática permite comparar a marca, o tema e a composição com a prévia HTML. Para avaliar o movimento, abra o executável normalmente e troque de direção durante a transição.

Se `Get-Command cmake` não encontrar a ferramenta, procure o CMake do Visual Studio com `vswhere` em `${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer`. Use `vswhere.exe -latest -products * -find "Common7\IDE\CommonExtensions\Microsoft\CMake\CMake\bin\cmake.exe"` e execute o caminho obtido com `&`. Confira se o componente C++ está instalado. Se faltar uma dependência, registre qual etapa ficou pendente. Separe no relatório o projeto gerado, a compilação, os testes e a captura nativa.

## Editar um componente por vez

1. Para alterar o visual inicial, leia só `thox_preset.hpp`. Escolha 0 Aether, 1 Tidal, 2 Vector, 3 Noctis ou 4 Onyx. Mantenha marca, cor RGB e personagem coerentes.
2. Consulte `thox.hpp` para o estado. `thox.cpp` concentra as primitivas de desenho, cores, controles e escala.
3. Ajuste `Navigation` em `thox.hpp` para mudar a posição dos botões. Em `chrome.inl`, mantenha um contorno único quando `placement` vale 1 e uma área separada quando vale 0. Ajuste `controls.inl` para mudar os painéis e `preview.inl` para mudar a ilustração local e os indicadores. Os três arquivos fazem parte da unidade `thox.cpp`.
4. Mantenha o carregamento WIC em `image.hpp` e o ciclo de janela em `win32.cpp`. Para adicionar propriedades persistentes, atualize leitura, escrita, versão e limites em `profiles.hpp`.
5. Atualize coordenadas em `test.cpp` quando mover controles. Teste os cinco estilos, a troca de perfil e os seletores de cor. O teste de interação usa três escalas. O teste DX11 renderiza o estilo gerado em uma janela oculta.

O teste de geometria verifica limites e sobreposições em 200 combinações dos cinco estilos, cinco posições, duas colocações e quatro formatos. O teste de clique usa os parâmetros de navegação compilados. Recompile após mudar `dock`, `placement`, `tab_shape` ou `radius` em `thox_preset.hpp`.

## Cor contínua na prévia

1. Em Visuals, abra a amostra de ESP Box. Arraste a barra de matiz e escolha a saturação e o valor na área contínua. O contorno e o campo HEX acompanham o arraste. As duas faixas inferiores mostram a cor anterior à esquerda e a nova à direita.
2. Cole `#C6FF00` ou `C6FF00`. Remova um dígito e confira que Aplicar fica indisponível. Cancele com Escape e confira se a cor anterior volta.
3. Repita e clique em Aplicar. Troque de perfil, volte e reabra a aplicação. Confira se somente a cor escolhida no perfil atual mudou.

Mantenha a edição em `ColorDraft`. A prévia consulta `displayed` enquanto a janela está aberta. Apenas `finish` com confirmação e HEX válido grava a cor no perfil. A mesma regra vale para a barra de vida, o título e a mira.
