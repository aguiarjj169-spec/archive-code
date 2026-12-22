---
id: nothing-design
name: Nothing Design
description: Sistema visual Nothing: monocromatico, tipografico, industrial, com grade exposta, dot matrix e acento vermelho unico. Use somente quando o pedido citar Nothing, Nothing style, Nothing design ou /nothing-design. Trigger on Nothing design, Nothing style, monocromatico, tipografia industrial, dot matrix, minimalismo industrial.
---

# Nothing Design

## Quando usar
Somente por pedido explicito. Nao aplique em UI generica: o sistema e reconhecivel e datado de proposito.

## Principios
1. **Monocromo primeiro** — preto, branco e cinzas. Cor e excecao.
2. **Tipografia como estrutura** — a letra carrega hierarquia, nao o card.
3. **Estrutura exposta** — grade, linha, coordenada e label visiveis.
4. **Industrial** — numero de serie, unidade, medida, codigo.
5. **Reducao** — cada elemento precisa justificar presenca.

## Tokens
```css
:root {
  --n-bg: #0A0A0A;
  --n-surface: #141414;
  --n-line: #2A2A2A;
  --n-text: #F2F2F2;
  --n-muted: #8A8A8A;
  --n-accent: #D71921;
  --n-radius: 0px;
  --n-font-display: "Space Grotesk", "Helvetica Neue", sans-serif;
  --n-font-mono: "JetBrains Mono", "IBM Plex Mono", monospace;
}
```

Modo claro: `#F4F4F2` de fundo, `#0A0A0A` de texto, mesma linha e acento.

## Tipografia
- Display: grotesk neutra em caixa alta, tracking -0.02 a -0.04em, tamanho 40-120 px.
- Corpo: mono ou grotesk 14-16 px, line-height 1.5.
- Label: mono 10-11 px, caixa alta, tracking 0.12-0.18em.
- Numero grande como elemento grafico: 120-240 px, peso 500, tabular.
- Maximo de duas familias.

## Layout
- Grade de 12 colunas visivel por linha de 1 px ou por label de coordenada.
- Blocos alinhados a esquerda; nada centralizado.
- Muito espaco negativo entre secoes (96-160 px).
- Linhas horizontais separando blocos, sem card.
- Um elemento pode sangrar a borda e ser cortado de proposito.
- Cantos retos. Raio 0, exceto circulo funcional (dot, avatar).

## Componentes
- **Botao**: retangulo 1 px de borda, fundo transparente, label mono caixa alta. Hover inverte fundo e texto.
- **Input**: so linha inferior de 1 px. Label acima em mono. Foco muda a linha para o texto.
- **Tabela**: cabecalho mono, linhas de 1 px, numeros tabulares, sem zebra.
- **Badge**: retangulo 1 px, texto mono 10 px. Vermelho so em estado critico.
- **Dot matrix**: grade de pontos 2-3 px para textura, loading ou indicador.
- **Icone**: traco 1.5 px, geometria simples, sem preenchimento.

## Movimento
- Discreto: 120-180 ms, `ease-out`.
- Aparecimento por clip-path ou opacidade, sem bounce.
- Dot matrix pode animar em passo discreto (steps), nunca fluido.
- Reduced-motion: sem animacao, so troca de estado.

## Imagem
- Preto e branco com grao.
- Produto em fundo neutro, luz dura, sombra definida.
- Sem ilustracao colorida, sem 3D glossy, sem blob.

## Nao fazer
- Gradiente colorido, glow, vidro.
- Card com sombra e raio 16 px.
- Emoji, icone colorido, ilustracao cartoon.
- Texto centralizado em hero.
- Mais de um acento.
- Fonte script ou serifada decorativa.

Fonte: adaptado de dominikmartn/nothing-design-skill.
