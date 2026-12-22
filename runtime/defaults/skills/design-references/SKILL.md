---
id: design-references
name: Design References
description: Indice curado de referencias visuais e de movimento (GSAP, Design Spells, Motion Sites, Spell, Cult UI, Refero, Uber Designer, Rebrand Gallery, Layers, Unlumen, Uiverse, 21st.dev, React Bits, Motion) e metodo de style sampling para extrair sistema sem copiar asset. Use ao buscar referencia, montar moodboard ou traduzir um estilo para tokens. Trigger on design references, referencia visual, moodboard, style sampling, hyperframes, inspiracao, Design Spells, Motion Sites, Refero, Cult UI, 21st.dev, React Bits.
---

# Design References

## Indice
| Fonte | O que tem | Use para |
|---|---|---|
| https://gsap.com/ | docs, demos, showcases | animacao e scroll |
| https://designspells.com/ | microinteracoes catalogadas | detalhe de interacao |
| https://motionsites.ai/ | sites com movimento | referencia de motion |
| https://spell.sh/ | efeitos e componentes | inspiracao de efeito |
| https://www.cult-ui.com/ | componentes React autorais | UI com carater |
| https://styles.refero.design/ | estilos de produto reais | paleta, tipo, layout |
| https://uberdesigner.ai/ | referencias e direcao | briefing visual |
| https://www.rebrand.gallery/ | antes/depois de rebrand | identidade e sistema |
| https://www.getlayers.ai/ | componentes e patterns | biblioteca de UI |
| https://ui.unlumen.com/ | componentes minimalistas | UI contida |
| https://uiverse.io/ | botoes, loaders, cards | microdetalhe |
| https://21st.dev/ | componentes e patterns | implementacao rapida |
| https://reactbits.dev/ | componentes animados | movimento pronto |
| https://motion.dev/ | docs e exemplos Motion | animacao React |

## Metodo de style sampling (hyperframes)
Hyperframes e o metodo, nao um pacote: capturar quadros de referencia e reconstruir o sistema.

1. **Coleta** — 3 a 5 referencias do mesmo territorio visual. Print ou gravacao.
2. **Decomposicao** — para cada uma, extraia:
   - paleta (5 cores dominantes, em hex/OKLCH);
   - tipografia (display, texto, escala, tracking);
   - grid (colunas, gutter, margem, max-width);
   - espaco (valores recorrentes);
   - raio, borda, sombra;
   - movimento (o que entra, o que sai, duracao, easing);
   - textura e imagem.
3. **Sintese** — escolha o que se repete em pelo menos duas referencias. Isso e o sistema, nao o estilo de uma.
4. **Tokens** — escreva `tokens.css` com os valores sintetizados.
5. **Reconstrucao** — implemente a tela com conteudo do produto, sem copiar layout, copy ou asset.
6. **Diferenca** — a tela final precisa ser reconhecivel como o produto, nao como a referencia.
7. **Registro** — salve as referencias e a justificativa em `design/references.md`.

## Como olhar uma referencia
- Nao pergunte "como faco igual"; pergunte "qual decisao produziu este efeito".
- Isole um eixo por vez: so tipografia, so grid, so cor.
- Identifique o que foi omitido: a referencia e boa tanto pelo que tem quanto pelo que nao tem.
- Verifique se o efeito depende de imagem, video ou WebGL. Sem o asset, o layout ainda funciona?

## Uso legal
- Copie sistema, ritmo e principios. Nao copie asset, ilustracao, fonte licenciada, copy ou layout inteiro.
- Verifique licenca de componente antes de usar em producao.
- Guarde a URL e a data da referencia.
- Em trabalho de cliente, entregue a lista de referencias usadas.

## Anti-referencia
Toda direcao precisa de duas anti-referencias. Ex.: "nao quero SaaS roxo com tres cards" e "nao quero dashboard cinza sem hierarquia". A anti-referencia evita que a sintese volte ao default.

## Checklist
1. Referencias coletadas e nomeadas.
2. Sistema extraido em tokens.
3. Nenhum asset copiado.
4. Anti-referencia declarada.
5. Tela final tem carater proprio.
6. Movimento medido, nao adivinhado.
