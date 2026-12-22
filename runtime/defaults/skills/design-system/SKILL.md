---
id: design-system
name: Design System
description: Construcao e documentacao de design system com DESIGN.md, tokens em tres camadas, especificacao de componente e extracao a partir de UI existente, incluindo Astryx. Use ao criar tokens, padronizar componentes, documentar marca ou portar DESIGN.md de referencia. Trigger on design system, DESIGN.md, tokens, design tokens, componente, tema, Astryx, brand system, style guide.
---

# Design System

## Estrutura de arquivos
```
design/
  DESIGN.md          # contrato visual legivel por agente
  tokens.css         # primitivos + semanticos
  components.css     # ou componentes do framework
  motion.md          # tempos, curvas, coreografia
```

## DESIGN.md
Documento curto, factual, sem adjetivo. Modelo:

```md
# <produto> — DESIGN
## Marca
- Personalidade: <3 palavras concretas>
- Referencia: <2 nomes>
- Anti-referencia: <2 nomes>
## Cor
| token | valor | papel | contraste |
| --canvas | oklch(0.98 0.005 250) | fundo | — |
| --surface | oklch(1 0 0) | cartao | — |
| --text | oklch(0.22 0.01 250) | texto | 13.1:1 |
| --muted | oklch(0.50 0.01 250) | secundario | 5.4:1 |
| --accent | oklch(0.55 0.16 250) | acao | 5.0:1 |
## Tipografia
| nivel | familia | tamanho | peso | tracking | line-height |
| display | ... | 56 | 600 | -0.03em | 1.05 |
| body | ... | 16 | 400 | 0 | 1.55 |
## Espaco
4 8 12 16 24 32 48 64 96 128
## Raio
sm 4 / md 8 / lg 12 / full 999
## Elevacao
| nivel | sombra | uso |
## Movimento
| interacao | duracao | easing |
## Componentes
| componente | variantes | estados | regra |
## Nao fazer
- ...
```

## Tokens em tres camadas
1. **Primitivo** — valor bruto, sem intencao.
```css
--blue-500: oklch(0.62 0.16 250);
--space-4: 16px;
--radius-md: 8px;
```
2. **Semantico** — papel na interface.
```css
--color-accent: var(--blue-500);
--color-text: var(--gray-900);
--surface-raised: var(--gray-0);
--space-inline: var(--space-4);
```
3. **Componente** — decisao local.
```css
--button-bg: var(--color-accent);
--button-fg: var(--gray-0);
--button-radius: var(--radius-md);
--button-height: 40px;
```

Regra: componente consome token semantico ou de componente; nunca primitivo direto.

## Especificacao de componente
Toda entrada tem:
- anatomia (partes e ordem)
- variantes (primary, secondary, ghost, danger)
- tamanhos (sm 32, md 40, lg 48)
- estados (hover, press, focus, disabled, loading)
- tokens usados
- comportamento (teclado, ARIA, foco)
- conteudo (label curto, sem icone obrigatorio)

## Astryx
Design system React open source da Meta, agent-ready. Para usar:
1. Consulte a documentacao do pacote e a versao no repositorio `meta/astryx`.
2. Instale o pacote e o CLI conforme o README do projeto.
3. Importe o tema base e sobrescreva tokens, nao estilos internos.
4. Gere/valide a documentacao com o CLI quando disponivel.
5. Nao copie componentes para dentro do app; consuma o pacote para manter atualizacao.

Se o projeto nao usa React, use Astryx como referencia de API e tokens, nao como dependencia.

## Extracao a partir de UI existente
1. Colha 10 telas.
2. Conte cores, tamanhos, raios e espacos usados.
3. Agrupe em clusters com diferenca <= 2 px ou 2% de lightness.
4. Nomeie por papel.
5. Marque outliers como debito.
6. Gere tokens e substitua por busca e replace.
7. Valide visualmente tela a tela.

## Checklist
- Nenhum valor de cor fora de token.
- Escala de espaco unica.
- Raio unico por familia de componente.
- Foco definido no token, nao por componente.
- Dark mode derivado, nao invertido.
- Documento cabe em uma pagina.
- Toda regra e verificavel no codigo.

Fonte: adaptado de voltagent/awesome-design-md, meta/astryx e nextlevelbuilder/ui-ux-pro-max-skill.
