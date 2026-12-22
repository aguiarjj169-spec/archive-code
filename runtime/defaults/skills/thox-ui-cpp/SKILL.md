---
name: thox-ui-cpp
description: Crie, adapte e teste menus gráficos Thox em C++ com Dear ImGui, Win32 e Direct3D 11. Use para executar os estilos Aether, Tidal, Vector, Noctis ou Onyx em código nativo e integrar componentes ou referências visuais em projetos C++.
---

# Thox · C++

Para uma interface de cheat, entregue primeiro uma prévia local com dados simulados, sem conectar ao jogo. Identifique cada captura como HTML ou janela Dear ImGui e indique sua origem.

1. Leia o projeto de entrada e preserve a biblioteca que ele usa. Para um novo painel local, identifique o estilo pelos traços da composição. Aether centraliza o personagem. Tidal posiciona o trilho à direita. Vector usa recortes e controles quadrados. Noctis separa a janela de prévia. Onyx compacta os controles em grade.
2. No pacote completo, escolha a ficha em `../thox-ui/references/` pelo nome em minúsculas e salve um pedido curto com `"lang":"cpp"`. Confira [campos e faixas](../thox-ui/references/formato.md) no pacote completo. Exemplo na raiz do pacote.

```json
{"style":"aether","lang":"cpp","hp":92,"weapon":false}
```

```powershell
python skills/thox-ui/scripts/thox.py pedido.json --check
python skills/thox-ui/scripts/thox.py pedido.json -o MinhaUI
```

3. Entre em `MinhaUI/cpp`. Para usar esta skill sozinha, faça uma cópia de [assets](assets/). Essa pasta já contém uma demonstração Aether com personagem. Veja a [referência de composição em HTML](references/aether.png). Ajuste [thox_preset.hpp](assets/thox_preset.hpp) e troque `operator.png` se mudar a figura. Use os índices de 0 a 4 na ordem acima.
4. Siga [Compilar e adaptar](references/compilar.md). `chrome.inl` organiza as áreas, `controls.inl` monta as linhas e `preview.inl` desenha a figura. Use a origem do viewport e recarregue o atlas de fontes na troca de DPI. Mantenha os IDs de navegação estáveis e separe o estado funcional da interpolação.
5. Nas abas internas confira o contorno único ao redor de todo o menu. Nas externas confira o vão até o painel. Alterne a caixa e mude a vida sobre o personagem. Troque de aba sem perder os valores. Confira o perfil depois de restaurar. Compare o executável com a referência. Identifique quais telas foram testadas e o que foi inferido da imagem.

## Movimento e variações

Leia [Animações da linguagem](references/animacao.md) ao criar ou alterar transições. Para trocar a forma, leia [Composição](../thox-ui-layout/SKILL.md). Na cópia nativa editável, configure cada propriedade de `thox_preset.hpp` separadamente.

| Campo nativo | Valores |
| --- | --- |
| `dock` | 0 lado do estilo, 1 esquerda, 2 direita, 3 topo, 4 base |
| `placement` | 0 fora do painel, 1 dentro do mesmo contorno |
| `tab_shape` | 0 automático, 1 reto, 2 sublinhado, 3 chanfrado |
| `radius` | -1 padrão, 0 cantos retos do painel, 1 a 32 raio em pontos |

Para abas no topo, internas e sublinhadas, use `dock = 3`, `placement = 1` e `tab_shape = 2`. O modo automático usa seleção reta em abas internas e conserva o desenho do estilo em abas externas. O contorno do painel pode continuar arredondado quando os seletores têm cantos retos.

## Teste das seis abas nativas

1. Comece em **Visuals**. Ative **ESP Skeleton** e **ESP Tracers** separadamente. Altere **ESP Box** entre Cantos e 2D. Em Tidal, o formato fica em Aparência. Espelhe a figura e confira se os segmentos e a linha acompanham a pose.
2. Em **Combate**, ative **Aimbot** para mostrar o círculo ilustrativo. Arraste **Aimbot FOV** de 1° a 180°. Desligue o círculo e confira se a cruz e o ponto conservam seus estados.
3. Em **Player**, alterne nome, barra de vida e equipamento. Mantenha o operador tático sobre um fundo simples. Em **Exploit**, ligue a varredura ou o pulso para testar a velocidade. Ambos começam desligados. Teste um quadro estático desativando as animações em **Ajustes**.
4. Em **Perfis**, mude para um segundo perfil e retorne. A versão de arquivo `THOX02` guarda os novos controles e o leitor também aceita a anterior, `THOX01`.

A prévia usa coordenadas da ilustração local. Ao trocar `operator.png`, ajuste os pontos `joint` em [preview.inl](assets/preview.inl) e confira ombros, quadris e botas. Em [chrome.inl](assets/chrome.inl), derive a geometria de `PageCount` para manter as seis abas centralizadas.
