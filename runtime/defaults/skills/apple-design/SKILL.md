---
id: apple-design
name: Apple Design
description: Abordagem Apple de interface e movimento fisico para a web, com springs, gestos, sheets, momentum, materiais translucidos, tipografia optica e reduced-motion. Use em UI dirigida por gesto, animacao com mola, drag, swipe, transicao interrompivel ou camada de profundidade. Trigger on apple design, spring, gesture, drag, swipe, sheet, momentum, interruptible, translucent, vibrancy, optical sizing, rubber band.
---

# Apple Design

## Fundacao
1. **Feedback** — toda acao responde em menos de 100 ms, mesmo que o resultado demore.
2. **Consistencia espacial** — o objeto sai de onde entrou e volta para o mesmo lugar.
3. **Restricao** — uma ideia por tela; o sistema e silencioso para o conteudo aparecer.

## Movimento fisico
Nao use duracao fixa para gesto. Use mola.

| Parametro | Efeito | Faixa |
|---|---|---|
| response | tempo percebido | 0.25-0.5 s |
| dampingFraction | quique | 0.7-1.0 |
| mass | inercia | 1 padrao |

- Entrada de sheet: response 0.35, damping 0.86.
- Botao: scale 0.97 no press, volta com response 0.2, damping 1.
- Transicao interrompivel: a animacao parte do valor atual, nunca do zero.
- Momentum: depois do arrasto, velocidade decide a saida; nao corte com duracao arbitraria.
- Rubber-banding: resistencia progressiva ao passar do limite, fator 0.55 e aumentando.

## Gesto
- Alvo de toque minimo 44x44 pt (44 px CSS em tela 1x).
- Drag inicia depois de 4-8 px para nao roubar clique.
- Swipe horizontal nao compete com scroll vertical: direcao dominante vence.
- Sheet tem tres estados: peek, meio, cheio. Snap por velocidade e posicao.
- Sempre ofereca saida por botao, nao so por gesto.
- Durante o gesto, desligue transicao CSS da propriedade arrastada.

## Materiais e profundidade
- Translucido so quando ha conteudo atras que importa. `backdrop-filter: blur(20px) saturate(1.4)`.
- Camada de material tem: fundo com alfa 0.6-0.8, blur, borda superior clara de 1 px e sombra ambiente.
- Vibrancy: texto sobre material usa contraste proprio, nao herda cor do fundo.
- Profundidade por escala e sombra, nao por borda grossa.
- Evite empilhar mais de duas camadas translucidas.

## Tipografia
- Optical sizing: `font-optical-sizing: auto` em fonte variavel.
- Tracking por tamanho: display grande negativo, texto pequeno levemente positivo.
- Leading apertado em titulo (1.05-1.15), confortavel em corpo (1.45-1.55).
- Peso como hierarquia antes de tamanho. Semibold em titulo, regular em corpo.
- Numeros tabulares em relogio, preco, metrica.

## Web
- Prefira `transform` e `opacity`; nunca anime `width`, `top` ou `box-shadow` em gesto.
- `will-change` so durante a animacao, remova depois.
- Use `@media (prefers-reduced-motion: reduce)`: troque mola por crossfade de 120 ms e remova parallax.
- Para mola real, use Motion/Framer (`useSpring`) ou Web Animations com `linear()` aproximando a curva.
- `touch-action: pan-y` em componente de drag horizontal.
- Respeite `prefers-reduced-transparency` quando disponivel: fundo solido.

## Revisao
- A animacao pode ser interrompida no meio sem saltar?
- O gesto cancela com movimento contrario?
- A saida usa a mesma geometria da entrada?
- O foco de teclado e visivel em todos os controles?
- Sem movimento, a interface ainda comunica a mudanca de estado?

Fonte: adaptado de emilkowalski/skills `apple-design`.
