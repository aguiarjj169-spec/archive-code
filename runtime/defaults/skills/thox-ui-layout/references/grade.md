# Criar uma grade nova

Estabeleça uma tela lógica. Meça a área do conjunto, incluindo uma eventual prévia solta. Reserve a largura ou altura da navegação. Se as abas forem externas, deixe um vão de fundo livre. Se forem internas, pinte uma única moldura ao redor do painel e do trilho. Centralize o conjunto inteiro.

| Decisão | Como implementar |
| --- | --- |
| Figura à esquerda e lista à direita | Separe os grupos em subabas na mesma coluna e preserve o objeto de estado |
| Figura central com duas colunas laterais | Dê à figura a altura útil e empilhe grupos por assunto em cada lado |
| Prévia solta | Tire a prévia do recorte do painel, reserve um vão e posicione a navegação contra os limites do conjunto |
| Cartões em duas colunas | Calcule a largura da célula após descontar o vão. Agrupe nome, cor e alternador. Distribua as linhas pelo índice inteiro |
| Barra externa abaixo | Defina o topo da barra em `y + altura + vão`, centralize no conjunto e atribua seis alvos iguais |
| Abas internas à esquerda | Reserve 100 px de toda a altura do painel para a navegação. Comece o cabeçalho e o rodapé depois dessa faixa |
| Abas internas no topo | Reserve os primeiros 64 px da moldura para o trilho. Comece o cabeçalho na linha seguinte |

## Ler o cálculo da grade

O script `compor.py` calcula retângulos na ordem x, y, largura, altura. Use `--dock` com o lado concreto do desenho. Para o lado original de Tidal use `right` e para os outros estilos use `left`. Sem esse argumento o exercício usa `bottom`. A opção `--tab-shape` corresponde a `tabShape` no pedido do gerador.

| Campo calculado | Uso no desenho |
| --- | --- |
| `painel`, `trilho` e `vao_externo` | O contorno inclui o trilho interno e exclui o externo. `--gap` também separa colunas em ambas as composições |
| `cabecalho`, `conteudo` e `rodape` | Três áreas livres de interferência da navegação. Distribua a marca, o título e as ações dentro do cabeçalho |
| `grupos` e `previa` | Colunas internas que ocupam a largura útil após descontar os vãos |
| `abas` e `destinos_seletor` | Seis caixas clicáveis e as seis posições de um único destaque animado. Desenhe apenas o destaque atual |
| `tab_shape` e `chanfro` | A linha sublinhada ocupa 3 px na base da aba. Para `cut`, recorte 10 px nos cantos superior direito e inferior esquerdo da pintura e preserve a caixa de clique |

Em 1024 × 600, com barra externa na base e vão de 16 px, o cálculo reserva 10 px de margem superior e inferior, um painel de 960 × 500 e a barra de 64 px. O cabeçalho compacto ocupa 60 px e o rodapé 40. Distribua o conteúdo restante por rolagem interna se os grupos precisarem de mais altura. Para outros tamanhos, respeite a área mínima de 720 × 500 separada da navegação.

## Exercício com trilho externo

Parta do personagem e das ondas do Tidal. Inverta a composição. Use o personagem à direita em 40% da área útil, controles à esquerda e trilho horizontal no alto. Mantenha os motivos, a paleta e a arte. Use 26 px de raio e 18 de vão.

```powershell
python skills/thox-ui-layout/scripts/compor.py --dock top --figure right --ratio 40 --gap 18 --radius 26
```

Em 1344 × 840 o trilho começa em (310,32). O painel ocupa (32,114,1280,694). A área útil tem 1236 px. Desconte o vão de 18, reserve 487 px para a figura e 731 para controles. Posicione o grupo em (54,208,731,536) e a figura em (803,208,487,536). Os lados internos fecham em 1290 px. Estes retângulos usam a ordem x, y, largura, altura.

1. Gere Tidal com `"dock":"top","radius":26`. A troca interna é uma edição no projeto. No HTML, em `web/controls.css`, mude as colunas de `#content` e ponha `#page` na primeira e `#preview` na segunda. Use a proporção `731fr 487fr`, `minmax(0, …)` e mantenha a regra de tela estreita. Mova a borda divisória para o lado interno.
2. Em WPF, altere os retângulos `Theme.Menu`, `Stage` e `Left` na entrada do estilo. Em Rust altere a tupla de `Layout::new`. Em C++ use `Area left` e `scene` em `chrome.inl`. Converta para o espaço lógico de cada implementação antes de aplicar. A base C++ é 1180 × 704, com mais 76 na horizontal. Evite somar a translação do trilho duas vezes.
3. Se criar um sexto estilo reutilizável, dê-lhe uma chave nova e trate cada seleção por índice. Expanda as tabelas em cada linguagem e as validações que aceitam 0 a 4. Adicione a figura, a ficha, um exemplo e um teste. Para uma única variante, basta editar o projeto gerado.
4. Preserve os IDs. O retângulo clicável deve acompanhar o novo desenho. Ajuste os testes de posição. Valide as bordas sem interseção e o último controle visível ou alcançável por rolagem.

O código nativo codifica `auto, left, right, top, bottom` como `0, 1, 2, 3, 4`. Para `placement`, `outside` vale 0 e `inside` vale 1. A ordem de `tabShape` é `auto, square, underline, cut`, de 0 a 3. O raio nativo `-1` indica o padrão do estilo. No pedido JSON omita o raio para usar esse padrão. A ordem de pintura e as áreas de toque são descritas em [Desenho](../../thox-ui/references/desenho.md).

## Mesmo exercício com trilho interno

```powershell
python skills/thox-ui-layout/scripts/compor.py --dock top --placement inside --tab-shape underline --figure right --ratio 40 --gap 18 --radius 26
```

A moldura ocupa (32,32,1280,776), a navegação (32,32,1280,64) e o cabeçalho (32,96,1280,76). A figura agora ocupa (803,190,487,554). Aproveite os 18 px recuperados do vão externo. O primeiro botão continua com 114 × 50 px, mas só a linha em (323,86,102,3) se move. Ao usar `square`, preencha o retângulo da seleção. Ao usar `cut`, desenhe o polígono de seis vértices dentro dele.

Confira os dois exercícios com `python skills/thox-ui-layout/scripts/testes.py`. O teste percorre três tamanhos, quatro direções, três posições de figura, duas colocações e quatro formas. Ele mede limites e sobreposições. Confira também o texto e o contraste em uma captura do projeto gerado.

## Experimento web pronto

Para experimentar a inversão, salve `{"style":"tidal","lang":"web","dock":"top","radius":26}` em `pedido.json` na raiz do pacote e execute o bloco uma vez. A [folha de estilos](../assets/tidal-invertido.css) implementa a proporção do exercício, com adaptação à largura disponível e às alturas da tipografia. Abaixo de 980 px conserva a versão compacta original.

```powershell
python skills/thox-ui/scripts/thox.py pedido.json -o Mar
Get-Content -Raw -Encoding UTF8 skills/thox-ui-layout/assets/tidal-invertido.css | Add-Content -Encoding UTF8 Mar/web/controls.css
python skills/thox-ui/scripts/thox.py --bundle Mar
Start-Process .\Mar\Preview.html
```
