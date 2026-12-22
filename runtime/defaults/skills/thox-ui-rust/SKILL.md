---
name: thox-ui-rust
description: Crie, adapte e teste menus gráficos Thox em Rust com egui e eframe, abas internas ou externas, retas, sublinhadas ou chanfradas. Use para executar os estilos Aether, Tidal, Vector, Noctis ou Onyx em código nativo e integrar componentes ou referências visuais em projetos Rust.
---

# Thox · Rust

Para uma interface de cheat, entregue primeiro uma prévia local com dados simulados, sem conectar ao jogo. Identifique cada captura como HTML ou janela egui e indique sua origem.

1. Leia o projeto de entrada e preserve a biblioteca que ele usa. Para um novo painel local, identifique o estilo pelos traços da composição. Aether centraliza o personagem. Tidal posiciona o trilho à direita. Vector usa recortes e controles quadrados. Noctis separa a janela de prévia. Onyx compacta os controles em grade.
2. No pacote completo, escolha a ficha em `../thox-ui/references/` pelo nome em minúsculas e salve um pedido curto com `"lang":"rust"`. Confira [campos e faixas](../thox-ui/references/formato.md) no pacote completo. Exemplo na raiz do pacote.

```json
{"style":"aether","lang":"rust","hp":92,"weapon":false}
```

```powershell
python skills/thox-ui/scripts/thox.py pedido.json --check
python skills/thox-ui/scripts/thox.py pedido.json -o MinhaUI
```

3. Entre em `MinhaUI/rust`. Para usar esta skill sozinha, faça uma cópia de [assets](assets/). Essa pasta já contém uma demonstração Aether com personagem. Veja a [referência de composição em HTML](references/aether.png). Ajuste [src/preset.rs](assets/src/preset.rs) e troque `operator.png` se mudar a figura. Use os índices de 0 a 4 na ordem acima.
4. Siga [Compilar e adaptar](references/compilar.md). `src/layouts.rs` define a composição, `src/widgets.rs` cria controles e `src/preview.rs` desenha o modelo. Preserve um Panel por janela e IDs estáveis. O egui trabalha em pontos lógicos. Evite aplicar pixels_per_point duas vezes. Mantenha a textura entre quadros.
5. Nas abas externas confira o espaço até o painel. Nas internas confira a moldura única e a divisória contínua. Alterne a caixa e mude a vida sobre o personagem. Troque de aba sem perder os valores. Confira o perfil depois de restaurar. Compare o executável com a referência. Identifique quais telas foram testadas e o que foi inferido da imagem.

## Menu gráfico local

Use a ordem Player, Combate, Visuals, Exploit, Perfis e Ajustes. A tela abre em Visuals. Em Combate, o controle Aimbot exibe um círculo de demonstração. Aimbot FOV ajusta seu raio de 1° a 180° e começa em 90°. Em Visuals, teste ESP Box em 2D e Cantos. ESP Skeleton e ESP Tracers ficam abaixo da figura. Em Exploit, varredura e pulsação animam a ilustração local. Confira os estados com animações desligadas em Ajustes.

Para representar o jogador, use uma figura tática realista de frente, com braços baixos e botas visíveis. Deixe o fundo limpo e mantenha a silhueta inteira dentro da caixa. Ao trocar o PNG ou a pose, adapte os pontos normalizados em `guides` dentro de `src/preview.rs`. Teste o espelhamento e a ampliação. A coluna da direita em Aether reúne o formato da caixa, a espessura, a opacidade e os indicadores de colete, cabeça e munição. Reserve o feedback de erros do perfil para a aba Perfis.

## Escolha de cor

Use `tone` para abrir o [seletor HSV](assets/src/picker.rs) sobre a coluna de controles. Cada amostra indica o campo de destino. Atualize a figura ao arrastar a matiz ou o plano de saturação e brilho. Mostre as cores anterior e nova e sincronize o HEX. Teste Aplicar, Cancelar e Esc. A navegação deve conservar a cor do tema quando o usuário altera um indicador.

## Movimento e variações

Leia [Animações da linguagem](references/animacao.md) ao criar ou alterar transições. Para trocar a forma, leia [Composição](../thox-ui-layout/SKILL.md). No preset nativo, escolha a posição, o lado e a forma em separado.

| Campo em `src/preset.rs` | Valores |
| --- | --- |
| `PLACEMENT` | 0 externa, 1 interna |
| `DOCK` | 0 lado do estilo, 1 esquerda, 2 direita, 3 topo, 4 base |
| `TAB_SHAPE` | 0 automática, 1 reta, 2 linha de seleção, 3 chanfro |
| `RADIUS` | −1 padrão do estilo, 0 cantos retos, 1 a 32 raio da moldura e dos cartões grandes |

Para uma barra interna inferior com linha de seleção e cantos retos, use `PLACEMENT = 1`, `DOCK = 4`, `TAB_SHAPE = 2` e `RADIUS = 0`. A forma automática usa abas retas no modo interno. A posição automática conserva o lado direito em Tidal e o esquerdo nos demais estilos.
