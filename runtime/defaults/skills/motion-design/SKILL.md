---
id: motion-design
name: Motion Design
description: Principios universais de motion design para UI, com timing, easing, coreografia, principios Disney e reduced-motion, aplicaveis a CSS, Framer Motion, GSAP, Lottie e Spring. Use ao criar animacao, transicao, microinteracao, loading, page transition ou efeito de scroll. Trigger on motion design, animacao, timing, easing, choreography, stagger, Disney principles, microinteraction, page transition, reduced motion.
---

# Motion Design

## Decisao antes da curva
1. **Deve animar?** So se comunica mudanca, relacao ou causa.
2. **Qual proposito?** Orientar, confirmar, explicar continuidade ou dar prazer.
3. **Qual elemento?** Anime o container, nao cada filho.
4. **Qual propriedade?** `transform` e `opacity`; depois `filter`, `clip-path`, cor.
5. **Quanto tempo?** Pela distancia e frequencia.
6. **Como sai?** Saida mais curta que entrada.

## Timing
| Interacao | Duracao |
|---|---|
| press / toggle | 80-120 ms |
| hover / foco | 120-180 ms |
| tooltip / popover | 150-220 ms |
| dropdown / menu | 180-240 ms |
| modal / sheet | 240-360 ms |
| page transition | 300-500 ms |
| entrada orquestrada | 400-800 ms total |
| saida | 60-70% da entrada |

Distancia longa pede mais tempo; elemento frequente pede menos. Animacao repetida mais de 20x por sessao deve ser quase instantanea.

## Easing
| Curva | Uso |
|---|---|
| `cubic-bezier(0.2, 0, 0, 1)` | entrada padrao, sai rapido e desacelera |
| `cubic-bezier(0.4, 0, 1, 1)` | saida, acelera para fora |
| `cubic-bezier(0.34, 1.56, 0.64, 1)` | overshoot curto, usar com parcimonia |
| `linear` | progresso, loop, scroll scrub |
| `steps(n)` | dot matrix, terminal, contador discreto |

Spring: `response` 0.3-0.45, `damping` 0.75-0.9 para UI; bounce alto so em gesto ludico.

## Coreografia
- **Stagger**: 20-40 ms entre itens; maximo 8 itens; o resto entra junto.
- **Overlap**: o proximo comeca antes do anterior terminar em 30-50%.
- **Ordem**: de cima para baixo e da esquerda para a direita; ou do ponto de origem do clique.
- **Saida em grupo**: o que sai abre espaco para o que entra; irmaos fecham o gap juntos.
- **Um foco**: em uma tela, uma coisa se move por vez.
- **Continuidade**: o mesmo objeto mantem identidade entre estados (shared element).

## Principios Disney adaptados
| Principio | Na UI |
|---|---|
| Antecipacao | botao afunda antes de disparar; menu cresce da origem |
| Follow-through | elemento ultrapassa 2-4% e volta |
| Staging | so o elemento relevante se move; fundo escurece |
| Overlap | entrada escalonada, nao simultanea |
| Slow in/out | ease-out na entrada, ease-in na saida |
| Arcs | trajetoria curva em drag e voo de card |
| Exaggeration | so em delight, nunca em fluxo critico |
| Secondary action | icone reage junto com o botao |
| Timing | ritmo constante no sistema |
| Appeal | movimento legivel, sem excesso |

## Entrada, saida e troca
- Entrada: opacity 0→1 + translateY 8-16 px ou scale 0.96→1.
- Saida: opacity 1→0 + scale 1→0.98, mais rapida.
- Troca de conteudo: crossfade com altura animada so se o layout permitir; caso contrario, corte seco.
- Lista: `layout`/FLIP para reordenar; nao anime `top`.
- Modal: backdrop 0→0.4, painel scale 0.96→1 + translateY 8→0.

## Reduced motion
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```
Nao remova feedback de estado; troque movimento por cor, opacidade ou corte.

## Revisao
- A animacao explica algo?
- O tempo e proporcional a distancia?
- A saida e mais rapida?
- Interrompe sem saltar?
- Funciona sem hover e sem movimento?
- O olho sabe onde olhar?

Fonte: adaptado de lottiefiles/motion-design-skill.
