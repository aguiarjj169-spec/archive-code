---
id: canvas-design
name: Canvas Design
description: Criacao de arte visual estatica em PNG e PDF com filosofia de design, composicao, tipografia, cor e textura, usando Canvas 2D, SVG ou HTML para exportar. Use ao criar poster, capa, peca grafica, diagrama artistico ou visual estatico. Trigger on canvas design, poster, arte, PNG, PDF, composicao visual, capa, peca grafica, exportar imagem, design estatico.
---

# Canvas Design

## Principio
Arte estatica e composicao, nao decoracao. Defina uma filosofia visual em uma frase e obedeça a ela em cada decisao.

## Brief
- Formato: A4, 1080x1350, 1920x1080, quadrado 1:1, capa.
- Funcao: poster, capa, thumbnail, diagrama, peca de marca.
- Sujeito: o que precisa aparecer.
- Temperatura: frio, neutro, quente.
- Material: papel, metal, tinta, fosforo, vidro.
- Uma tensao: escala, corte, contraste, repeticao, vazio.

## Composicao
- Escolha uma ancora: titulo gigante, imagem em sangria, numero, grade.
- Regra dos tercos como ponto de partida, nao como dogma.
- Deixe 8-12% de margem minima; poster pode ter margem assimetrica.
- Tipografia: display grande + texto pequeno. Maximo 3 tamanhos.
- Alinhamento: tudo a esquerda ou tudo centrado. Nao misture.
- Crie hierarquia por tamanho, peso e cor, nessa ordem.
- Use um elemento que quebre a grade para dar tensao.

## Cor
- 3 a 5 cores: fundo, tinta, acento, apoio.
- Contraste alto em peca grafica; texto pequeno ainda precisa 4.5:1.
- Preto nao e `#000` em impressao simulada: use `#111` ou tinta.
- Papel: `#F2EDE4`, `#E8E2D6`, `#FAF7F0`.

## Textura
- Grao: ruido monocromatico com opacidade 3-8%.
- Papel: fibra sutil, mancha irregular.
- Metal: gradiente linear curto + brilho.
- Tinta: borda irregular, sobreposicao.
- Nao use textura em cima de texto pequeno.

## Canvas 2D
```js
const canvas = document.createElement("canvas");
const dpr = 2;
canvas.width = 1080 * dpr;
canvas.height = 1350 * dpr;
const ctx = canvas.getContext("2d");
ctx.scale(dpr, dpr);

ctx.fillStyle = "#F2EDE4";
ctx.fillRect(0, 0, 1080, 1350);

ctx.fillStyle = "#111";
ctx.font = "600 96px 'Space Grotesk', sans-serif";
ctx.textBaseline = "top";
ctx.fillText("ARCHIVE", 72, 96);

ctx.strokeStyle = "#111";
ctx.lineWidth = 2;
ctx.beginPath();
ctx.moveTo(72, 240);
ctx.lineTo(1008, 240);
ctx.stroke();

const png = canvas.toDataURL("image/png");
```
- Sempre escale pelo DPR para nao sair borrado.
- Carregue fontes com `document.fonts.ready` antes de desenhar.
- Para PDF, use `jspdf` com a imagem em alta resolucao ou `pdf-lib`.
- Para impressao, exporte 300 dpi: `px = mm / 25.4 * 300`.

## SVG
- Melhor para tipografia vetorial e forma geometrica.
- `viewBox` com proporcao exata.
- Texto em SVG depende de fonte instalada; para fidelidade, converta em path ou embuta a fonte.
- Exporte com `sharp` ou `resvg` para PNG.

## Geracao de imagem
Quando a peca pedir fotografia ou ilustracao:
1. Descreva sujeito, acao, enquadramento, lente, luz, paleta, material e grao.
2. Gere a imagem.
3. Trate no canvas: duotone, grao, recorte, moldura.
4. Componha o texto por cima com area de respiro.

Prompt modelo:
> fotografia editorial de <sujeito>, <acao>, plano medio, lente 50 mm, luz lateral dura pela esquerda, fundo <material>, paleta <3 cores>, grao fino, alto contraste, sem texto

## Anti-padroes
- Gradiente roxo-azul.
- Texto centralizado sobre imagem poluida.
- Mais de 3 fontes.
- Icone de banco de imagem sem tratamento.
- Moldura decorativa sem funcao.
- Marca d'agua ou texto de preenchimento.

## Entrega
- PNG em 2x ou 300 dpi quando impresso.
- PDF quando o destino for impressao.
- Arquivo-fonte (HTML/SVG/JS) junto.
- Nome com versao: `poster-v1.png`.

Fonte: adaptado de anthropics/skills `canvas-design` (Apache 2.0).
