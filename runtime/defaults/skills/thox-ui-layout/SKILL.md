---
name: thox-ui-layout
description: Componha menus Thox em C++, C#, Rust e HTML. Use para criar abas internas ou externas, barras verticais ou horizontais, seletores retos, sublinhados ou chanfrados, ajustar bordas, redesenhar colunas ou adaptar uma referência.
---

# Composição de menus Thox

Respeite a linguagem indicada no pedido. Sem linguagem explícita, gere o projeto em C++ com a prévia HTML associada.

Para uma interface de cheat, mostre primeiro uma prévia local com dados simulados, sem conexão com jogo. Identifique a origem da captura. Abra em Visuals com o personagem, salvo pedido diferente. Use a posição das abas observada ou solicitada. A grade pode ser inédita.

## Distinguir forma e estilo

1. Separe a composição interna da navegação. Uma figura central entre duas colunas de controles sugere Aether mesmo com abas embaixo. Escolha pela figura, pelo agrupamento e pelo motivo de fundo.
2. Extraia a direção pedida para `dock`. Use `left` e `right` para a vertical ou `top` e `bottom` para a horizontal. Na ausência de direção, omita. Para “horizontal” sem lado, assuma `bottom` e informe.
3. Escolha `placement` pelo contorno. Use `inside` se as abas compartilham a moldura do menu e `outside` se há fundo visível entre o painel e a navegação. Sem indicação, preserve o projeto existente. O gerador usa `outside` por padrão.
4. Defina `tabShape` de forma independente. Use `square` para seleção reta, `underline` para um traço e `cut` para cantos chanfrados. `auto` usa seleção reta nas abas internas e a forma do estilo nas externas.
5. Extraia o raio do painel em `radius`. Aceite inteiros de 0 a 32. Use 22 para painel arredondado sem medida, 0 para painel reto. Um pedido de “abas quadradas” muda só `tabShape`. A espessura da moldura do personagem é `weight`.
6. Gere um primeiro resultado com [thox-ui](../thox-ui/SKILL.md). Confira o [formato](../thox-ui/references/formato.md).

```json
{"style":"aether","lang":"cpp","dock":"bottom","placement":"inside","tabShape":"underline","radius":22}
```

## Criar outra forma

Quando o pedido mudar a estrutura interna, leia [Compor uma grade](references/grade.md) e desenhe os retângulos antes de editar. Calcule uma composição nova com [compor.py](scripts/compor.py) e implemente-a na cópia de trabalho. O script produz coordenadas de desenho. Use o JSON curto acima como entrada do gerador.

```powershell
python skills/thox-ui-layout/scripts/compor.py --dock bottom --placement inside --tab-shape underline --radius 22
python skills/thox-ui-layout/scripts/testes.py
```

Para adaptar a animação ao novo eixo leia [Movimento](../thox-ui-motion/SKILL.md). Mova um único indicador no eixo X da barra horizontal ou no eixo Y da vertical. Mantenha as seis áreas de clique fixas. Teste mouse, foco e teclado quando disponível. Verifique a prévia ampliada e a janela de 1024 × 600. Reserve as abas, o cabeçalho e o rodapé antes de distribuir os controles. A troca de posição deve preservar o perfil e os valores de cada controle.
