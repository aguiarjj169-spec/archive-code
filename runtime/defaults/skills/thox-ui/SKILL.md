---
name: thox-ui
description: Crie ou adapte uma interface de cheat ou menu gráfico Thox com abas internas ou externas, personagem e controles animados. Use para desenhar uma composição original, aplicar a identidade Lunx, seguir uma referência, gerar prévias locais ou iniciar uma UI em C++, C# ou Rust.
---

# Thox UI

**Linguagem primeiro.** Se o pedido indicar C++, C# ou Rust, gere o projeto nessa linguagem. Se omitir, gere **C++**. Inclua o código nativo, `Compilar.md` e `Preview.html`. Use somente HTML quando for expressamente pedido. Confira o projeto e a prévia separadamente.

**Navegação.** Separe o contorno (`placement`), o lado (`dock`), o desenho da seleção (`tabShape`) e o raio do painel (`radius`). Para "abas internas sem arredondamento", use `"placement":"inside","tabShape":"square"`. Para uma nova composição, varie também a posição ou a forma das abas. Veja [Abas e indicador](references/abas.md) e o [exemplo roxo com sublinhado no topo](examples/rob-run.json).

Para definir as abas, o seletor HSV e os indicadores sobre o operador, siga [Módulos do menu](references/modulos.md). Anuncie a origem da imagem e preserve dados locais fora do painel.

Para um pedido de interface de cheat, crie apenas a UI local com dados simulados, sem conexão com jogo. Mostre primeiro a prévia. Identifique o arquivo ou executável de cada captura. Ao revisar a criação de outro agente, siga o [roteiro do Cursor](references/cursor.md).

Para reposicionar abas, redesenhar a grade ou criar um formato novo, leia [Layout](../thox-ui-layout/SKILL.md). Para implementar ou ajustar transições, leia [Animação](../thox-ui-motion/SKILL.md).

Comece em Visuals com o personagem. Ao mudar a caixa, o nome ou a vida, atualize só o elemento correspondente sobre a figura. Mantenha Player, Combate, Visuals, Exploit, Perfis e Ajustes e preserve o fundo visível entre a navegação e o painel. O pedido atual decide quais partes mudar.

## Criação livre

Para criar uma UI de cheat do zero ou testar um modelo pequeno sem presets, siga a [oficina de criação livre](references/do-zero.md). Preserve os controles e a figura de Visuals na abertura, salvo pedido diferente. Trabalhe por componentes e confira a interação com [inspecionar.py](scripts/inspecionar.py). O gerador de presets é opcional neste modo.

## 1. Escolha uma composição

Leia só a ficha mais próxima. Para uma imagem nova, compare primeiro a posição da figura, o lado das abas e a quantidade de superfícies.

| Pedido ou traço dominante | Ficha |
| --- | --- |
| Três colunas, modelo central | [aether](references/aether.md) |
| Modelo à esquerda, abas à direita | [tidal](references/tidal.md) |
| Recortes e seletores quadrados | [vector](references/vector.md) |
| Prévia destacada e abas circulares | [noctis](references/noctis.md) |
| Compacto com grade de controles | [onyx](references/onyx.md) |

Na ausência de pistas use Aether. Para inventar uma variação ou ajustar uma referência, consulte [Composição e interação](references/desenho.md).

Para Lunx, leia a [ficha de identidade visual](references/lunx.md). Use `style` para a composição escolhida e combine `"theme":"verde-limão"` com `"typography":"condensed"`. Comece com [Aether central](examples/lunx.json) ou [Onyx com abas embaixo](examples/lunx-horizontal.json).

## 2. Escreva um pedido curto

Salve `pedido.json` em UTF-8. Use `web` para a prévia sozinha, `cpp` para Dear ImGui, `csharp` para WPF ou `rust` para egui. No projeto novo, siga a linguagem do pedido e use C++ por padrão.

```json
{"style":"tidal","lang":"rust","brand":"NEXO","hp":84,"weapon":false}
```

Para um menu vermelho carmesim animado, use [carmesim.json](examples/carmesim.json). O campo `theme` adapta a paleta a partir de `#DC143C`. Use `accent` sozinho se o pedido mudar apenas o destaque.

Exija `style`. A chave `lang` assume `cpp` quando omitida. Ao copiar um exemplo, troque `lang` pelo alvo pedido. Sem linguagem definida, use `cpp`. Omita os extras ausentes. Consulte as faixas em [Formato](references/formato.md). Para um modelo pequeno, use as [mensagens com exemplos](references/mensagens.json) ou o [prompt para colar](references/prompt.txt). Mantenha a galeria HTML fora do contexto.

Para ensinar o modelo a desenhar uma variante além do preset, use uma das [tarefas guiadas](references/oficina.md) com uma única ficha. Se houver imagem nova, meça-a ou forneça uma descrição com dimensões. Não atribua a um modelo de texto a leitura de pixels.

## 3. Gere e refine

Use os caminhos do usuário e o caminho real desta skill. Exemplo na raiz do pacote com Python 3.10 ou posterior.

```powershell
python skills/thox-ui/scripts/thox.py pedido.json --check
python skills/thox-ui/scripts/thox.py pedido.json -o MinhaUI
```

A saída contém `Preview.html`, `web/` editável e, por padrão, o projeto C++ ou o alvo nativo solicitado com `Compilar.md`. Cada linguagem precisa da pasta irmã correspondente. Para uma UI existente, gere ao lado, leia o componente relevante e incorpore apenas a mudança solicitada.

Compile e teste o alvo solicitado quando o ambiente permitir. Alterne nome e vida separadamente, mova o slider, mude de aba e retorne. Confira a figura inteira e o contorno. Para abas internas, reserve a faixa dentro do painel. Para externas, preserve o vão. Em C++ no Windows, rode `Thox.exe --capture` para exportar o quadro nativo seguindo [Compilar](../thox-ui-cpp/references/compilar.md). Diga qual renderização foi observada e o que ficou sem teste.

## 4. Conferir respostas

Para comparar o texto original com a saída, use `python skills/thox-ui/scripts/revisar.py pedido.json "Tidal em Rust, marca NEXO, vida 84 e sem arma"`. Confira a sugestão antes de salvá-la com `-o revisado.json`. O script reconhece termos em português e pode perder sinônimos. Confira se a saída inclui o código do destino pedido e o guia de compilação.

Rode `python skills/thox-ui/scripts/testes.py` ao editar o gerador. Para avaliar outra IA, passe apenas o campo `input` de cada [caso](references/casos.jsonl) ao modelo. Salve um objeto por linha e execute `python skills/thox-ui/scripts/avaliar.py respostas.jsonl`.
