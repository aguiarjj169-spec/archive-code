---
id: framer-motion
name: Framer Motion
description: Motion (antigo Framer Motion) para React e JavaScript, com componentes motion, variants, gestures, layout animations, AnimatePresence, springs e scroll. Use ao criar microinteracao, transicao de pagina, lista animada, gesto de arrastar ou animacao declarativa em React. Trigger on framer motion, motion react, AnimatePresence, variants, layout animation, layoutId, useScroll, useTransform, drag, spring, page transition.
---

# Framer Motion / Motion

## Instalacao
```bash
npm install motion
```
```jsx
import { motion, AnimatePresence } from "motion/react";
```
O pacote antigo `framer-motion` ainda funciona; em projeto novo use `motion` e importe de `motion/react`.

## Básico
```jsx
<motion.button
  whileHover={{ scale: 1.02 }}
  whileTap={{ scale: 0.97 }}
  transition={{ type: "spring", stiffness: 400, damping: 30 }}
>
  Abrir
</motion.button>
```

Propriedades: `initial`, `animate`, `exit`, `transition`, `variants`, `whileHover`, `whileTap`, `whileFocus`, `whileDrag`, `layout`, `layoutId`, `drag`, `dragConstraints`, `dragElastic`, `dragMomentum`, `onDragEnd`.

## Variants e orquestracao
```jsx
const list = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06, delayChildren: 0.1 } }
};
const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 320, damping: 30 } }
};

<motion.ul variants={list} initial="hidden" animate="show">
  {items.map(i => <motion.li key={i.id} variants={item}>{i.label}</motion.li>)}
</motion.ul>
```
O pai orquestra; o filho herda o estado. Nao passe `animate` em cada filho se o pai ja controla.

## AnimatePresence
```jsx
<AnimatePresence mode="wait" initial={false}>
  {open && (
    <motion.div
      key="panel"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      transition={{ duration: 0.2 }}
    />
  )}
</AnimatePresence>
```
- `mode="wait"`: sai antes de entrar; bom para troca de conteudo.
- `mode="popLayout"`: remove do fluxo imediatamente; bom para listas.
- `mode="sync"`: padrao, entrada e saida juntas.
- Toda condicional animada precisa de `key` estavel.

## Layout
```jsx
<motion.div layout layoutId="card" transition={{ type: "spring", stiffness: 300, damping: 32 }} />
```
- `layout` anima mudanca de tamanho/posicao com FLIP.
- `layoutId` compartilha elemento entre componentes (card → modal).
- Evite `layout` em listas grandes; use `layout="position"` quando so a posicao muda.
- `LayoutGroup` isola grupos.

## Scroll
```jsx
const ref = useRef(null);
const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
const y = useTransform(scrollYProgress, [0, 1], [40, -40]);
const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });

<motion.div ref={ref} style={{ y }} />
```
- `useScroll` nao causa re-render; `useTransform` deriva motion values.
- Para barra de progresso: `style={{ scaleX: scrollYProgress }}`.
- `useInView` para reveal unico.

## Gestos
```jsx
<motion.div
  drag="x"
  dragConstraints={{ left: -120, right: 0 }}
  dragElastic={0.12}
  dragMomentum
  onDragEnd={(_, info) => {
    if (info.offset.x < -80 || info.velocity.x < -500) close();
  }}
/>
```
- `dragSnapToOrigin` quando cancela.
- `dragDirectionLock` para nao misturar eixos.
- `whileDrag={{ scale: 1.02, cursor: "grabbing" }}`.

## Reduced motion
```jsx
import { useReducedMotion } from "motion/react";
const reduce = useReducedMotion();
<motion.div animate={{ opacity: 1, y: reduce ? 0 : 12 }} />
```
Ou `<MotionConfig reducedMotion="user">` no topo da arvore.

## Performance
- Anime `transform` e `opacity`.
- `layout` e caro; use com parcimonia.
- `LazyMotion` + `domAnimation` reduz bundle:
```jsx
import { LazyMotion, domAnimation, m } from "motion/react";
<LazyMotion features={domAnimation}><m.div animate={{ opacity: 1 }} /></LazyMotion>
```
- Nao crie objetos de transicao inline em listas grandes; memoize.
- `will-change` e gerenciado pela lib; nao duplique.

## Checklist
1. `key` estavel em AnimatePresence.
2. Modo de saida escolhido.
3. Spring em vez de duracao para gesto.
4. `layoutId` unico.
5. reduced-motion tratado.
6. Cleanup automatico (a lib faz).
7. Sem animar `height` quando `layout` resolve.

Fonte: adaptado de freshtechbro/claudedesignskills `motion-framer` e framer/motion.
