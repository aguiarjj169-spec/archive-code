# Oficina para uma IA pequena

Faça uma tarefa por vez. Carregue só o pedido, uma referência e a função relevante. Use `prompt.txt` apenas para extrair parâmetros. Para desenhar, implementar uma forma nova ou animar, use os exercícios abaixo.

## 1. Ler uma imagem e dar nome às partes

**Entrada** — Um fundo preto, painel de 1070 × 633, figura central, duas listas laterais, seis botões de abas no lado de fora, uma faixa azul inclinada no topo.

**Saída esperada** — Comece em Aether. A arte é o recorte central. A caixa e a vida são desenhos separados. A amostra de cor abre uma escolha e o botão da linha controla visibilidade. A aba selecionada é Visuals. Preserve 20 px entre a lateral e o painel. Separe medidas inferidas de valores observados.

**Conferência** — Consulte [Aether](aether.md). Desligue a caixa. Se a figura ou a barra sumir, a condição de pintura está errada.

## 2. Gerar uma forma solicitada

**Pedido** — “Aether em Rust, com abas fora do painel embaixo e bordas arredondadas de 22 px. Sem arma.”

```json
{"style":"aether","lang":"rust","dock":"bottom","radius":22,"weapon":false}
```

O modelo deve omitir marca, cor, vida e outros dados ausentes. Abra a prévia, escolha Player e volte. A arma continua oculta. Use a tecla de navegação horizontal na prévia.

## 3. Criar uma grade própria

**Pedido** — “Use as ondas do Tidal, porém quero um bloco largo de controles à esquerda e o personagem em um cartão à direita. Coloque a navegação em cima.”

Leia [Grade](../../thox-ui-layout/references/grade.md). Peça à IA a posição, o tamanho e o pai de cada região. Compare com o exercício de grade e com [o CSS completo](../../thox-ui-layout/assets/tidal-invertido.css). O pedido inicial só escolhe o estilo e a barra. A alteração de colunas é uma edição adicional. Preserve a regra móvel, a ampliação do personagem e as ações existentes.

## 4. Programar a animação

**Pedido para copiar** — “Leia a função do alternador e a ficha de animação da minha linguagem. Mude o deslocamento para 180 ms. Faça o valor lógico mudar no clique. Inverta a partir do ponto visível se houver novo clique. Trate movimento reduzido separadamente. Mostre a mudança e o teste para uma inversão aos 80 ms.”

[Animação](../../thox-ui-motion/SKILL.md) identifica a função e o teste de cada linguagem. Atualize os testes que dependem da duração antiga. Confirme que uma aba não consegue mover o botão de outra com o mesmo rótulo.

## 5. Avaliar o resultado

Dê um ponto por item observado. Marque como pendente cada item sem evidência.

- A posição, a orientação e o vão da barra correspondem ao pedido.
- O recorte fica inteiro, com nome e distância dentro da prévia.
- Os controles alteram só os elementos associados.
- O perfil e as escolhas sobrevivem à troca de aba.
- A entrada rápida inverte a animação sem salto.
- Com movimento reduzido, os controles chegam ao mesmo estado final.
- O projeto compila e a captura vem do destino informado.

Para corrigir, informe à IA o primeiro item que falhou, a medida observada e a função relevante. Evite reenviar o projeto inteiro.
