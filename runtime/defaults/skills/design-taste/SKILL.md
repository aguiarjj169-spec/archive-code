---
id: design-taste
name: Design Taste
description: Direcao de arte e gosto visual para sites e produtos, com brief, referencia, imagem e checagem no navegador em vez de pagina generica de IA. Use ao criar ou redesenhar site, landing page, portfolio ou dashboard. Trigger on taste, direcao de arte, art direction, referencia visual, design generico, AI slop, redesign, browser check, moodboard.
---

# Design Taste

## Principio
Gosto nao e preferencia pessoal: e a soma de decisoes justificadas. Cada escolha visual precisa responder "por que esta tela e assim" sem invocar "clean e moderno".

## Passo 1 — Brief em uma pagina
Antes de codigo, escreva:

- **Sujeito**: o que o produto faz, em linguagem concreta.
- **Publico**: quem usa e em que estado (pressa, exploracao, operacao).
- **Ideia visual**: uma metafora fisica ou sistema visual. Ex.: "folha de especificacao tecnica", "catalogo de arquivo", "painel de instrumento".
- **Referencia**: 2 a 4 imagens ou sites. Nomeie o que sera emprestado de cada um (grid, cor, tipo, ritmo).
- **Anti-referencia**: o que a tela nao pode parecer.
- **Movimento**: o que se move e por que.

Sem ideia visual, nao comece a implementar.

## Passo 2 — Referencia real
- Colete referencias em imagem, nao em adjetivo. Use o gerador de imagem quando faltar referencia: "fotografia editorial de ... luz lateral dura, fundo concreto, 50 mm".
- Extraia da referencia: paleta (5 cores), par tipografico, escala de espaco, raio, textura e um gesto de layout.
- Nunca copie layout inteiro. Copie o sistema e recomponha com o conteudo do produto.

## Passo 3 — Decisoes travadas
| Eixo | Decisao | Regra |
|---|---|---|
| Tipo display | familia + peso + tracking | maximo 2 familias |
| Tipo texto | familia + tamanho + line-height | 15-18 px, 1.5 |
| Paleta | 1 fundo, 2 neutros, 1 acento, 2 estados | OKLCH |
| Grid | colunas + gutter + margem | 12 col em 1440 |
| Raio | 0, 4, 8 ou 12 | um valor |
| Textura | grao, linha, papel, nenhum | sutil |
| Movimento | 1 entrada + 1 microinteracao | 150-300 ms |

Registre em `DESIGN.md` ou no topo do CSS.

## Passo 4 — Copy em linguagem simples
- Titulo diz o que o produto faz, sem superlativo.
- Subtitulo prova com numero, escopo ou mecanismo.
- Botao e verbo: "Abrir projeto", "Rodar analise".
- Sem "eleve", "desbloqueie", "revolucione", "proximo nivel".
- Remova adjetivo que nao muda a decisao do leitor.

## Passo 5 — Checagem no navegador
Rode local, abra em 375, 768 e 1440 px e responda:

1. A primeira dobra tem uma ideia ou so um titulo?
2. Existe hierarquia clara entre titulo, corpo e acao?
3. Algum elemento parece colado ou desalinhado?
4. A paleta tem acento unico?
5. A tipografia tem contraste de familia/peso ou esta toda igual?
6. O movimento ajuda a entender a mudanca de estado?
7. A tela funcionaria sem imagem? A imagem esta fazendo trabalho real?
8. O texto parece escrito por pessoa ou por gerador?

Falhou em 1, 2, 3 ou 5: volte para a direcao, nao para o polimento.

## Passo 6 — Uma correcao por vez
Ordem: direcao → hierarquia → grid → tipo → cor → detalhe → movimento. Nunca ajuste sombra antes de resolver hierarquia.

## Sinais de pagina generica
- Hero centralizado com gradiente, titulo de 64 px e dois botoes.
- Icones lineares genericos em tres cards.
- Secao "Features" com titulo e tres paragrafos iguais.
- Ilustracao 3D flutuante sem relacao com o produto.
- Espacamento uniforme em tudo, sem ritmo.
- Copy com "seamless", "powerful", "all-in-one".

Fonte: adaptado de Leonxlnx/taste-skill.
