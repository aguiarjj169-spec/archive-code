---
id: animated-components
name: Animated Components
description: Selecao e integracao de bibliotecas de componentes animados, incluindo Magic UI, React Bits, Aceternity, Lottie, AOS, anime.js, react-spring, Barba e Locomotive. Use ao montar landing page, portfolio ou dashboard com animacao pronta sem reimplementar do zero. Trigger on animated components, magic ui, react bits, aceternity, lottie, dotlottie, aos, animejs, react spring, barba, locomotive scroll, scroll reveal.
---

# Animated Components

## Escolha da biblioteca
| Biblioteca | Forca | Custo |
|---|---|---|
| Magic UI | 150+ componentes React/Tailwind/Motion | dependencia de Tailwind e Motion |
| React Bits | 90+ componentes leves, copia e cola | estilo variado |
| Aceternity UI | efeitos visuais chamativos | peso visual alto |
| shadcn/ui | base solida e acessivel | nao e animada por padrao |
| Lottie | animacao de designer | arquivo JSON e licenca |
| AOS | reveal simples no scroll | pouco controle |
| anime.js | timeline leve em JS | API propria |
| react-spring | fisica em React | curva de aprendizado |
| Barba.js | transicao entre paginas | requer markup |
| Locomotive Scroll | smooth scroll e parallax | conflita com scroll nativo |

Regra: use biblioteca quando o componente e periferico. Reimplemente quando e identidade do produto.

## Integracao
1. Copie o componente para `components/` (padrao shadcn), nao instale pacote gigante.
2. Adapte tokens de cor, raio e tipo ao design system.
3. Remova dependencia nao usada.
4. Verifique licenca do componente e da fonte.
5. Teste em mobile e reduced-motion.
6. Meça bundle antes/depois.

## Magic UI
- Componentes: marquee, bento grid, spotlight, meteors, border beam, animated list.
- Requer `motion` e Tailwind.
- Prefira os sutis: marquee, animated list, number ticker.
- Evite spotlight + beam + gradient no mesmo hero.

## React Bits
- Componentes: text animations, backgrounds, cards, scroll.
- Copia e cola, sem dependencia de runtime.
- Ajuste `prefers-reduced-motion` manualmente.

## Lottie
```jsx
import Lottie from "lottie-react";
import animation from "./loading.json";
<Lottie animationData={animation} loop autoplay style={{ width: 160 }} />
```
- Prefira `.lottie`/dotLottie para arquivo menor.
- Exporte do After Effects com Bodymovin, sem expressoes pesadas.
- Nao use Lottie para icone que pode ser SVG.
- Respeite licenca da animacao.
- Em reduced-motion, pause no primeiro frame.

## AOS
```js
AOS.init({ duration: 500, once: true, offset: 80, disable: () => matchMedia("(prefers-reduced-motion: reduce)").matches });
```
- Reveal de 12-24 px, uma vez.
- Nunca em elemento acima da dobra.
- `data-aos-delay` maximo 200 ms.

## anime.js
```js
import { animate, stagger } from "animejs";
animate(".item", { translateY: [16, 0], opacity: [0, 1], delay: stagger(60), duration: 500, ease: "outQuad" });
```
Bom para SVG e sequencias pequenas sem framework.

## react-spring
```jsx
const styles = useSpring({ opacity: 1, y: 0, from: { opacity: 0, y: 16 }, config: { tension: 280, friction: 30 } });
<animated.div style={styles} />
```
Use quando a fisica e parte do comportamento (drag, lista, gesture).

## Barba e Locomotive
- Barba: transicao entre documentos; exige `data-barba` e servidor com paginas reais.
- Locomotive: smooth scroll com parallax; pode quebrar `position: sticky` e acessibilidade.
- Em app SPA, prefira View Transitions API ou Motion.
- Sempre ofereca fallback sem JS.

## Checklist
1. Componente adaptado aos tokens, nao cru.
2. Licenca verificada.
3. Bundle medido.
4. reduced-motion.
5. Mobile testado.
6. Sem empilhar tres efeitos no mesmo bloco.
7. Animacao nao bloqueia interacao.

Fonte: adaptado de freshtechbro/claudedesignskills `animated-component-libraries`, `lottie-animations`, `scroll-reveal-libraries`.
