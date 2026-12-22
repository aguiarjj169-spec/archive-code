---
id: impeccable
name: Impeccable
description: Vocabulario de design para modelar, criticar, auditar, polir, simplificar, endurecer, animar ou documentar uma interface frontend, incluindo DESIGN.md e tokens. Use em site, landing, dashboard, componente, formulario, onboarding, empty state, iOS e Android. Trigger on impeccable, critique, audit, polish, bolder, quieter, typeset, colorize, delight, layout, overdrive, harden, design system, DESIGN.md.
---

# Impeccable

## Modos de operacao
Escolha um modo por pedido. Nao misture auditoria com redesenho no mesmo passe.

| Modo | Entrega |
|---|---|
| `shape` | direcao visual + estrutura antes do codigo |
| `audit` | lista de defeitos por severidade, com arquivo e correcao |
| `critique` | julgamento de hierarquia, clareza e carater, sem patch |
| `polish` | ajuste fino de espaco, alinhamento, estado e detalhe |
| `bolder` | mais carater: tipo, contraste, escala, gesto de layout |
| `quieter` | menos ruido: remove decoracao, reduz paleta e movimento |
| `typeset` | sistema tipografico completo |
| `colorize` | paleta e papeis de cor |
| `animate` | movimento com proposito e orcamento |
| `harden` | estados extremos, erro, vazio, texto longo, i18n |
| `adapt` | responsivo e toque |
| `distill` | reduz para a menor expressao que ainda comunica |
| `onboard` | primeira experiencia e progresso |
| `document` | DESIGN.md + tokens |
| `extract` | deriva tokens do que ja existe |

## Auditoria: rubrica
Avalie cada eixo de 1 a 5. Abaixo de 4 vira achado.

1. **Hierarquia** — olho sabe onde pousar primeiro, segundo e terceiro.
2. **Clareza** — cada elemento tem funcao nomeavel.
3. **Tipografia** — escala, medida, ritmo e contraste de peso.
4. **Cor** — papeis definidos, acento unico, contraste real.
5. **Espaco** — escala consistente, agrupamento por proximidade.
6. **Layout** — grade, alinhamento, tensao, primeira dobra.
7. **Estado** — hover, foco, ativo, disabled, carregando, vazio, erro.
8. **Movimento** — proposito, duracao, easing, reduced-motion.
9. **Copy** — titulo, acao, microcopy, tom.
10. **Acessibilidade** — foco, contraste, alvo de toque, semantica.
11. **Consistencia** — raio, sombra, borda, icone, espaco.
12. **Carater** — a tela seria reconhecivel sem o logo?

Formato de achado:

```
[severidade] eixo — arquivo:linha
Problema: ...
Correcao: ...
```

Severidade: `blocker` (impede uso), `major` (confunde), `minor` (inconsistencia), `nit` (refinamento).

## Vocabulario de direcao
- **Polish**: alinhar optico, normalizar raio, corrigir baseline, ajustar peso de icone, suavizar transicao.
- **Bolder**: aumentar contraste de escala (2x no display), trocar display, introduzir sangria, usar cor de fundo com massa.
- **Quieter**: remover gradiente, glow, sombra difusa, segundo acento e animacao em loop.
- **Typeset**: definir 5 niveis (display, titulo, subtitulo, corpo, label) com tamanho, peso, tracking e line-height.
- **Colorize**: definir 7 papeis (canvas, surface, border, text, muted, accent, danger).
- **Delight**: uma microinteracao autoral no ponto de maior frequencia, nao em tudo.
- **Overdrive**: efeito visual assumido, com fallback estatico e respeito a reduced-motion.

## DESIGN.md
Toda intervencao grande termina com um documento curto:

```md
# <produto> — Design
## Direcao
<uma frase>
## Paleta
| papel | valor | uso |
## Tipografia
| nivel | familia | tamanho | peso | tracking | line-height |
## Espaco
escala: 4 8 12 16 24 32 48 64 96 128
## Raio / borda / sombra
## Movimento
| interacao | duracao | easing | propriedade |
## Componentes
| componente | estados | regra |
## Nao fazer
- ...
```

## Regras de julgamento
- Nao elogie nem critique sem apontar o eixo.
- Nao proponha redesign quando o pedido e polimento.
- Nao adicione movimento para esconder hierarquia fraca.
- Nao use "moderno" como justificativa.
- Toda recomendacao precisa caber em uma mudanca verificavel.

Fonte: adaptado de pbakaus/impeccable (Apache 2.0).
