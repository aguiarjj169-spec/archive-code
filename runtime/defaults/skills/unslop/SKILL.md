---
id: unslop
name: Unslop
description: Remove a aparencia de UI gerada por IA e reconstroi a tela com carater proprio, corrigindo espaco, cor, icone, copy, tipo, layout, detalhe, visual e movimento nessa ordem. Use quando a interface parece vibecoded, generica ou cheia de tells de IA. Trigger on unslop, AI slop, UI generica, limpar interface, redesign, purple gradient, glassmorphism, emoji label, polish.
---

# Unslop

## Diagnostico: os tells
Marque cada item presente antes de mexer em qualquer pixel.

- Gradiente roxo/azul em hero, botao ou texto.
- Glow, blur e blob atras de titulo.
- Vidro translucido em card comum, sem funcao de camada.
- Emoji como icone de feature ou bullet.
- Badge "Novo", "Beta", "✨" pulsando.
- Eyebrow em caixa alta com tracking largo repetido em toda secao.
- Tres cards iguais com icone, titulo e paragrafo.
- Raio 16-24 px em tudo, inclusive input e botao pequeno.
- Sombra difusa grande em elemento sem elevacao real.
- Fonte default do framework, tudo em peso 600-700.
- Espacamento sem escala (13, 27, 42 px).
- Copy com "seamless", "supercharge", "unlock", "next-gen".
- Ilustracao 3D generica flutuando sem contexto.
- Icone de biblioteca em tamanho e traco diferentes do texto.
- Hover que so muda opacidade.

## Ordem de correcao
Nao pule etapa. Cada uma depende da anterior.

### 1. Direcao
Olhe o produto e nomeie uma direcao fisica: arquivo, instrumento, editorial, terminal, catalogo, laboratorio. A direcao decide o resto. Sem direcao, qualquer correcao vira outro template.

### 2. Espaco
- Escala unica: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- Margem externa > gutter interno.
- Agrupe por proximidade: o que pertence ao titulo fica a 8-12 px; o que e bloco novo fica a 32-64 px.
- Remova padding simetrico universal. Titulo precisa de mais ar embaixo do que em cima quando ha eyebrow.
- Alinhe baseline de texto entre colunas.

### 3. Cor
- Reduza para: fundo, superficie, 2 neutros de texto, 1 acento, 2 estados.
- Neutro tintado na matiz do acento.
- Elimine gradiente decorativo. Se manter, use para simular luz com direcao.
- Acento so em acao e estado. Nunca em titulo inteiro.
- Contraste 4.5:1 em texto, 3:1 em componente.

### 4. Icone
- Uma familia, um peso de traco (1.5 ou 2 px), tamanhos 16/20/24.
- Icone so quando comunica mais rapido que palavra. Remova o resto.
- Alinhe optico com a linha de texto, nao com a caixa.

### 5. Copy
- Titulo: funcao concreta. Subtitulo: mecanismo ou numero.
- Botao: verbo + objeto.
- Remova adjetivo de marketing e emoji de titulo.
- Microcopy de estado: vazio, erro, carregando, sucesso.

### 6. Tipo
- Duas familias no maximo. Display com personalidade, texto legivel.
- Corpo 15-18 px, line-height 1.5, medida 65-75ch.
- Tracking negativo em display grande, positivo so em label curto.
- Numeros tabulares em dado.

### 7. Layout
- Quebre a grade dos tres cards: lista, tabela, split assimetrico, faixa horizontal.
- Uma ideia por dobra.
- Hero com uma acao primaria.
- Deixe um elemento sangrar a borda ou ocupar 2 colunas.

### 8. Detalhe
- Borda 1 px derivada do fundo.
- Raio unico.
- Sombra em duas camadas com baixa opacidade.
- Divisor de 1 px em vez de card quando o conteudo e lista.
- Estado de foco visivel com anel de 2 px e offset de 2 px.

### 9. Visual
- Se nao houver imagem real, gere uma direcao de foto ou textura coerente. Nunca blob 3D generico.
- Trate imagem: grao, duotone, recorte, moldura.
- Use o gerador de imagem com prompt fisico (luz, lente, material, fundo).

### 10. Movimento
- Uma entrada orquestrada e microinteracoes de 120-200 ms.
- Sem animacao em loop decorativa.
- Respeite `prefers-reduced-motion`.

## Regra de ouro
Se voce remover todos os gradientes, sombras e emojis e a tela continuar tendo hierarquia, a direcao esta certa. Se desabar, o problema era decoracao.

Fonte: adaptado de heydamir/unslop (CC-BY-4.0).
