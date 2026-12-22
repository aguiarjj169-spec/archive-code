---
name: thox-ui-csharp
description: Crie, adapte e teste menus Thox em C# com WPF e .NET Framework. Use para desenhar abas internas ou externas, retas, sublinhadas ou chanfradas e integrar os estilos Aether, Tidal, Vector, Noctis ou Onyx em projetos C#.
---

# Thox · C#

Para uma interface de cheat, entregue primeiro uma prévia local com dados simulados, sem conectar ao jogo. Identifique cada captura como HTML ou janela WPF e indique sua origem.

1. Leia o projeto de entrada e preserve a biblioteca que ele usa. Para um novo painel local, identifique o estilo pelos traços da composição. Aether centraliza o personagem. Tidal posiciona o trilho à direita. Vector usa recortes e controles quadrados. Noctis separa a janela de prévia. Onyx compacta os controles em grade.
2. No pacote completo, escolha a ficha em `../thox-ui/references/` pelo nome em minúsculas e salve um pedido curto com `"lang":"csharp"`. Confira [campos e faixas](../thox-ui/references/formato.md) no pacote completo. Exemplo na raiz do pacote.

```json
{"style":"aether","lang":"csharp","hp":92,"weapon":false}
```

```powershell
python skills/thox-ui/scripts/thox.py pedido.json --check
python skills/thox-ui/scripts/thox.py pedido.json -o MinhaUI
```

3. Entre em `MinhaUI/csharp`. Para usar esta skill sozinha, faça uma cópia de [assets](assets/). Essa pasta já contém uma demonstração Aether com personagem. Veja a [captura WPF de Lunx](references/aether.png). Ajuste [Preset.cs](assets/Preset.cs) e troque `operator.png` se mudar a figura. Use os índices de 0 a 4 na ordem acima.
4. Siga [Compilar e adaptar](references/compilar.md). `Theme.cs` define as áreas, `Components.cs` e `Thox.xaml` definem os controles e `Artwork.cs` desenha o personagem. Defina os retângulos em DIPs. O Viewbox escala a tela lógica. Preserve os alvos de clique e nomes de automação. Em projetos MVVM vincule os estados aos modelos de apresentação existentes.
5. Nas abas externas, confirme o vão entre o trilho e o painel. Nas internas, confira a moldura única e a separação entre a navegação e o conteúdo. Alterne a caixa e mude a vida sobre o personagem. Troque de aba sem perder os valores. Confira o perfil depois de restaurar. Compare o executável com a referência. Identifique quais telas foram testadas e o que foi inferido da imagem.

## Controles da prévia

O modelo WPF abre em **Visuals**. A ordem das abas é Player, Combate, Visuals, Exploit, Perfis e Ajustes. Preserve os IDs de cada controle ao mudar a posição das abas.

- **Player** ajusta vida, distância, colete, proteção e orientação da figura.
- **Combate** mostra um círculo de demonstração quando Aimbot está ligado. Aimbot FOV varia de 1° a 180° e começa em 90°. A mira é independente.
- **Visuals** usa ESP Box nos modos 2D e Cantos. ESP Skeleton e ESP Tracers ficam abaixo do personagem. Os desenhos usam coordenadas da ilustração.
- **Exploit** controla a varredura e a pulsação somente na prévia dessa aba. Ambos começam desativados. Com movimento reduzido, preserve uma amostra estática dos efeitos escolhidos.

Use um operador tático de frente com os braços baixos, sobre um fundo escuro simples. Mantenha a gravação automática dos perfis em segundo plano.

Abra a amostra de cor de ESP Box. Arraste a faixa de matiz e ajuste a saturação na horizontal e o valor na vertical. Confira a mudança na moldura do personagem enquanto o painel mantém a paleta. Aceite HEX de seis dígitos com ou sem `#`. Só **Aplicar** ou Enter no campo HEX confirma a cor. Cancelar, Esc e o botão de fechar restauram o original.

## Movimento e variações

Leia [Animações da linguagem](references/animacao.md) ao ajustar transições e [Composição](../thox-ui-layout/SKILL.md) ao trocar a forma. No arquivo `Preset.cs`, combine os quatro parâmetros.

| Constante | Valores |
| --- | --- |
| `Placement` | 0 externo, 1 interno |
| `Dock` | 0 original, 1 esquerda, 2 direita, 3 topo, 4 base |
| `TabShape` | 0 automático, 1 reto, 2 filete, 3 chanfro |
| `Radius` | De 0 a 32 para o painel, -1 mantém o raio do estilo |

Para abas internas no topo com filete, use `Placement = 1`, `Dock = 3` e `TabShape = 2`. A forma automática usa abas retas dentro do painel. Para uma aba reta e um painel arredondado, use `TabShape = 1` e conserve o raio desejado. Mude de aba com as setas no eixo do trilho.
