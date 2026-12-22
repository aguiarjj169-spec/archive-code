---
id: ui-animation
name: UI Animation
description: Construcao, revisao e medicao de movimento de interface com springs, gestos, scroll, ajuste de curva a partir de gravacao, som discreto e varredura de oportunidades. Use ao adicionar animacao, igualar easing de referencia, reengenheirar movimento ou revisar motion. Trigger on ui animation, spring, gesture, easing, curva, animacao de interface, motion review, scroll effect, som de interface, animation opportunities.
---

# UI Animation

## 1. Deve animar?
| Frequencia de uso | Movimento |
|---|---|
| centenas de vezes/dia | nenhum ou <= 80 ms |
| dezenas/dia | 100-150 ms, so feedback |
| diario | 150-250 ms com proposito |
| raro / primeira vez | 250-500 ms, pode orquestrar |

Se a animacao existe so porque "fica bonito", remova.

## 2. Escolha o mecanismo
| Caso | Ferramenta |
|---|---|
| estado simples | CSS transition |
| entrada orquestrada unica | CSS keyframe ou WAAPI |
| gesto com fisica | Motion/spring ou `linear()` |
| sequencia complexa | GSAP timeline |
| scroll | ScrollTrigger ou `useScroll` |
| icone/vetor | Lottie ou SVG |
| lista reordenando | FLIP/layout |

## 3. Springs
```js
// Motion
transition: { type: "spring", stiffness: 320, damping: 30, mass: 1 }
```
- stiffness alto = resposta rapida; damping baixo = quique.
- Para UI: stiffness 250-400, damping 28-40, mass 1.
- Para sheet: stiffness 220, damping 30.
- Para drag: use `dragElastic={0.15}` e `dragMomentum`.
- Nunca use spring em propriedade de layout caro; use em transform.

## 4. Curva a partir de referencia
1. Grave a tela a 60 fps.
2. Extraia frames (ffmpeg: `fps=60`).
3. Marque posicao inicial, final e tempo.
4. Normalize o progresso 0-1.
5. Ajuste `cubic-bezier` ou spring por minimos quadrados.
6. Gere o codigo e compare lado a lado.
7. Documente: propriedade, duracao, curva, delay.

Ferramentas: `cubic-bezier.com`, `easings.net`, `spring.tools` (ou equivalente).

## 5. Gestos
- Inicie drag com 4-8 px.
- `dragSnapToOrigin` quando cancelar.
- Direcao dominante: se horizontal vence, bloqueie scroll vertical durante o gesto.
- `onDragEnd` decide por posicao + velocidade, nao so posicao.
- Devolva com mola, nao com transicao linear.

## 6. Scroll
- Reveal: opacity 0→1 + y 12→0, uma vez, 400-600 ms.
- Parallax: maximo 10-15% da altura; mais que isso causa nausea.
- Pin: so quando a narrativa exige; sempre com `anticipatePin: 1`.
- Scrub: `scrub: 0.5` para suavizar; `scrub: true` para vinculo direto.
- Nunca sequestre o scroll do usuario sem saida visivel.

## 7. Som
Som de interface e opcional e discreto.
- Clique: 8-20 ms, volume -24 a -18 dB.
- Sucesso: dois tons curtos, < 120 ms.
- Erro: tom grave unico, < 150 ms.
- Nunca som em hover, scroll ou loop.
- Sempre respeite `prefers-reduced-motion` e ofereca mute.

## 8. Varredura de oportunidades
Percorra o fluxo e marque:
- mudanca de estado sem feedback;
- elemento que aparece/some sem continuidade;
- lista que reordena com salto;
- erro que surge sem chamar atencao;
- transicao de pagina que perde contexto;
- acao destrutiva sem confirmacao visual.

## 9. Revisao
| Defeito | Correcao |
|---|---|
| parece lento | reduzir duracao 20-30%, aumentar damping |
| parece mecanico | adicionar stagger 20-40 ms, overlap 30% |
| parece exagerado | reduzir distancia, remover overshoot |
| salta ao interromper | partir do valor atual |
| trava | animar transform/opacity, remover filter |
| enjoa | reduzir parallax, remover loop |

Fonte: adaptado de mblode/agent-skills `ui-animation` e emilkowalski/skills `animate`, `choreograph`, `animation-vocabulary`.
