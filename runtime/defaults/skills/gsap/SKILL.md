---
id: gsap
name: GSAP
description: GSAP oficial para web, com tweens, easing, stagger, timelines, ScrollTrigger, plugins, React com useGSAP e performance. Use ao criar animacao JavaScript, scroll-driven, pinning, parallax, SVG, FLIP, drag ou sequencia complexa. Trigger on GSAP, ScrollTrigger, timeline, tween, stagger, pin, scrub, SplitText, Flip, Draggable, useGSAP, animacao web.
---

# GSAP

Versao de referencia: GSAP 3.13+ (todos os plugins oficiais gratuitos desde a aquisicao pela Webflow). Confirme a versao no `package.json` do projeto.

## Instalacao
```bash
npm install gsap
# React
npm install gsap @gsap/react
```

```js
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(ScrollTrigger);
```

## Core
```js
gsap.to(".box", { x: 120, opacity: 1, duration: 0.8, ease: "power2.out" });
gsap.from(".item", { y: 24, opacity: 0, duration: 0.6, stagger: 0.06 });
gsap.fromTo(".bar", { scaleX: 0 }, { scaleX: 1, transformOrigin: "left center" });
gsap.set(".panel", { autoAlpha: 0 });
```

- `autoAlpha` combina opacity e visibility.
- `defaults` no contexto evita repeticao.
- `gsap.matchMedia()` para responsivo e reduced-motion.
- `gsap.ticker` para loop sincronizado com o frame.

## Easing
```js
ease: "power1.out"   // suave
ease: "power3.inOut" // enfase
ease: "expo.out"     // entrada rapida, saida longa
ease: "back.out(1.6)"// overshoot
ease: "elastic.out(1, 0.4)"
ease: "steps(8)"     // discreto
ease: CustomEase.create("ui", "M0,0 C0.2,0 0,1 1,1")
```
`linear` so para scrub, progresso e loop.

## Timeline
```js
const tl = gsap.timeline({ defaults: { duration: 0.6, ease: "power2.out" } });
tl.from(".title", { y: 20, opacity: 0 })
  .from(".subtitle", { y: 12, opacity: 0 }, "-=0.35")
  .from(".cta", { scale: 0.96, opacity: 0 }, "<0.1")
  .to(".line", { scaleX: 1 }, 0.4);
```
Posicoes: `0` absoluto, `"+=0.2"` depois, `"-=0.3"` sobreposicao, `"<"` inicio do anterior, `">"` fim do anterior, `"<0.1"` 0.1 s depois do inicio do anterior, label `"intro"`.

Controle: `tl.pause()`, `tl.play()`, `tl.reverse()`, `tl.seek()`, `tl.progress()`, `tl.timeScale(1.5)`, `tl.kill()`.

## ScrollTrigger
```js
gsap.to(".panel", {
  xPercent: -100,
  ease: "none",
  scrollTrigger: {
    trigger: ".section",
    start: "top top",
    end: "+=1200",
    scrub: 0.5,
    pin: true,
    anticipatePin: 1,
    invalidateOnRefresh: true,
    markers: false
  }
});
```

- `toggleActions: "play none none reverse"` para reveal sem scrub.
- `once: true` para entrada unica.
- `batch` para muitos elementos.
- `ScrollTrigger.refresh()` depois de mudanca de layout/imagem.
- `ScrollTrigger.killAll()` no teardown.
- Nunca anime `top`/`height` em scrub; use transform.

## Plugins
| Plugin | Uso |
|---|---|
| ScrollToPlugin | scroll programatico |
| ScrollSmoother | smooth scroll (requer wrapper) |
| Flip | transicao entre layouts/estados |
| Draggable + Inertia | drag com momentum |
| Observer | normaliza wheel/touch/pointer |
| SplitText | divide texto em linhas/palavras/chars |
| DrawSVG | desenho de traco |
| MorphSVG | morph entre paths |
| MotionPath | movimento por path |
| CustomEase / CustomWiggle / CustomBounce | curvas autorais |
| GSDevTools | inspecao de timeline |

```js
const split = SplitText.create(".headline", { type: "lines,words", linesClass: "line" });
gsap.from(split.lines, { yPercent: 100, opacity: 0, stagger: 0.08, duration: 0.7 });
// acessibilidade: split.aria = "auto" ou revert() no cleanup
```

## React
```jsx
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

export function Hero() {
  const scope = useRef(null);
  useGSAP(() => {
    gsap.from(".item", { y: 24, opacity: 0, stagger: 0.08 });
  }, { scope });
  return <section ref={scope}><h1 className="item">...</h1></section>;
}
```
- `useGSAP` faz cleanup automatico e aceita `dependencies` e `revertOnUpdate`.
- Nao crie animacao no render; use hook/efeito.
- Em StrictMode, o cleanup evita animacao duplicada.
- Para animacao condicionada a estado, passe `dependencies: [state]`.

## Responsivo e reduced motion
```js
const mm = gsap.matchMedia();
mm.add("(min-width: 768px)", () => {
  gsap.to(".card", { x: 100, scrollTrigger: { trigger: ".card", scrub: true } });
});
mm.add("(prefers-reduced-motion: reduce)", () => {
  gsap.set(".card", { clearProps: "all" });
});
// cleanup: mm.revert()
```

## Performance
- Anime `transform` e `opacity`; evite `width`, `top`, `box-shadow`, `filter` em muitos elementos.
- `will-change` apenas durante a animacao.
- Use `gsap.quickTo` para valores repetidos (mouse, scroll).
- Agrupe leituras e escritas de DOM.
- `force3D: "auto"` e o padrao; nao force sem motivo.
- Em listas grandes, `batch` e virtualizacao.
- Meça com DevTools Performance, nao por impressao.

## Checklist
1. Plugin registrado uma vez.
2. Timeline com defaults.
3. ScrollTrigger com `invalidateOnRefresh` quando o layout muda.
4. Cleanup em React/SPA.
5. reduced-motion tratado.
6. Sem animacao em propriedade de layout no scrub.
7. `markers` desligado em producao.

Fonte: adaptado de greensock/gsap-skills (MIT).
