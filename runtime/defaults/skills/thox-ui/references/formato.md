# Contrato do pedido

| Campo | Tipo e valores |
| --- | --- |
| `style` | Obrigatório. `aether`, `tidal`, `vector`, `noctis` ou `onyx` |
| `lang` | Padrão `cpp`. Opções disponíveis. `web`, `cpp`, `csharp` ou `rust` |
| `dock` | `auto` mantém o desenho original. `left` e `right` usam abas verticais. `top` e `bottom` usam abas horizontais. Para horizontal sem lado prefira `bottom` |
| `placement` | `outside` por padrão. `inside` coloca o trilho no contorno da janela |
| `tabShape` | `auto` segue o estilo fora do painel e usa o retângulo dentro. `square` é reto, `underline` usa uma linha, `cut` usa chanfros. Consulte [Abas e indicador](abas.md) |
| `radius` | Raio do painel, inteiro de 0 a 32 px. Zero pede cantos retos. Para arredondar sem medida, sugira 22. Se omitido, preserve o estilo |
| `brand` | De 1 a 12 caracteres ASCII. Comece com letra ou número. Depois também cabem espaço, hífen e sublinhado |
| `theme` | Paleta da interface em `"#RRGGBB"` ou um dos nomes de cor abaixo |
| `accent` | Cor de destaque em `"#RRGGBB"`. Se omitida, segue `theme` ou o destaque original do estilo |
| `typography` | Opcional. Use `"condensed"` para títulos condensados. Omita para manter a tipografia do estilo |
| `hp` | Vida simulada inteira entre 1 e 100 |
| `meters` | Distância inteira entre 1 e 99 metros |
| `weight` | Traço de 1 a 4 px em passos de 0.5. Use ponto decimal |
| `box`, `name`, `health`, `weapon`, `distance` | Mostrar caixa, nome, vida, arma e distância. Use `true` ou `false` sem aspas |
| `motion` | Animações. O sistema pode exigir movimento reduzido |

Todos os booleanos começam em `true`. `health` controla visibilidade e `hp` controla o valor. `distance` liga o indicador e `meters` fornece a medida. `brand` altera a marca do menu. `name` mostra o nome do personagem.

```json
{"style":"onyx","lang":"csharp","hp":67,"distance":false,"motion":false}
```

## Cor da interface e da prévia

| Nomes aceitos em `theme` | Cor |
| --- | --- |
| `"roxo"`, `"roxa"` | `"#8B4DFF"` |
| `"carmesim"`, `"vermelho carmesim"`, `"crimson"` | `"#DC143C"` |
| `"verde-limão"`, `"verde limão"`, `"lime"` | `"#C6FF00"` |

Para uma interface carmesim animada, gere o [exemplo](../examples/carmesim.json). O campo `theme` adapta as tintas frias de painéis, gradientes e efeitos nas cópias web e nativas. Preserva a imagem do personagem, os neutros e os indicadores verdes e âmbar. O brilho varia conforme a superfície.

Para mudar apenas o destaque, envie só `accent` junto com `style` e `lang`. Para combinar uma paleta escura em tons de vermelho com destaque rosa, passe ambos.

```json
{"style":"aether","lang":"cpp","theme":"carmesim","accent":"#FF7188"}
```

Para mudar só a cor de um indicador do ESP, use o seletor desse indicador em Visuals. Esses campos do JSON têm alcance global. Confira se o seletor local muda a figura e preserva o fundo e a aba ativa.

## Títulos condensados

Para títulos condensados ou Barlow Condensed, use `"typography":"condensed"`. O [estilo Lunx](lunx.md) combina esses títulos com o tema verde-limão por padrão. Respeite a composição escolhida em `style` e dê prioridade a outra cor solicitada. Use `brand` apenas quando o pedido indicar uma marca.

```json
{"style":"aether","lang":"cpp","theme":"verde-limão","typography":"condensed"}
```

A prévia web incorpora os arquivos da fonte Barlow Condensed. Os projetos nativos usam alternativas. Confira a largura dos títulos e possíveis cortes em cada destino.

## Validação e edição

O validador rejeita tipos errados, valores fora da faixa, campos repetidos e opções desconhecidas. Compare os valores normalizados com o pedido antes de gerar. O validador não conhece a intenção do usuário.

Para substituir a figura, acrescente `--portrait caminho/figura.png`. Use transparência e pose inteira em 2:3. Não inclua um caminho no JSON do modelo. Abra `web/index.html` ao editar. Para atualizar o HTML único rode `python skills/thox-ui/scripts/thox.py --bundle MinhaUI`. Essa operação substitui `MinhaUI/Preview.html` a partir de `MinhaUI/web/`. A saída nativa é independente. Para trocar os valores iniciais, edite o pedido e gere em outra pasta ou ajuste os valores no código nativo.
