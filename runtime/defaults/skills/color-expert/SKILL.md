---
id: color-expert
name: Color Expert
description: Ciencia de cor aplicada a UI, cobrindo espacos de cor, OKLCH, APCA e WCAG, paletas e rampas, gradientes, conversao, acessibilidade, mistura de pigmento e CSS. Use ao escolher, comparar, gerar, nomear, converter ou explicar cor. Trigger on cor, color, paleta, OKLCH, HSL, LAB, contraste, APCA, WCAG, gradiente, rampa, color space, P3, pigmento, color naming.
---

# Color Expert

## Espacos de cor
| Espaco | Uso | Cuidado |
|---|---|---|
| sRGB hex | web legado, design tool | gamut estreito |
| Display-P3 | tela moderna, cor viva | fallback sRGB obrigatorio |
| OKLCH | paletas e rampas perceptuais | suporte amplo em 2026 |
| OKLab | interpolacao e distancia | nao e intuitivo para leigos |
| CIELAB | industria, print | hue nao uniforme |
| HSL | ajuste rapido | luminosidade enganosa |

Para UI, gere em OKLCH e exporte sRGB. Nunca interpole gradiente em sRGB: use `in oklch` ou `in oklab`.

```css
background: linear-gradient(in oklch 90deg, oklch(0.72 0.16 40), oklch(0.55 0.18 300));
color: color(display-p3 0.2 0.6 0.9);
```

## Rampa perceptual
1. Fixe a matiz.
2. Escolha chroma maximo no meio da rampa e reduza nas pontas.
3. Distribua lightness em passos iguais: 0.98, 0.94, 0.88, 0.80, 0.70, 0.60, 0.50, 0.40, 0.30, 0.22, 0.15.
4. Reduza chroma perto do branco e do preto para evitar cor suja.
5. Valide contraste em cada par texto/fundo.

Exemplo de acento azul:
```
50  oklch(0.97 0.02 250)
100 oklch(0.93 0.04 250)
300 oklch(0.80 0.10 250)
500 oklch(0.62 0.16 250)
700 oklch(0.45 0.13 250)
900 oklch(0.25 0.07 250)
```

## Contraste
- **WCAG 2.x**: 4.5:1 texto normal, 3:1 texto grande (>=24 px ou 18.66 px bold), 3:1 componente e foco.
- **APCA**: mais fiel a percepcao; alvo Lc 75 para corpo, 60 para texto grande, 45 para elemento grafico. Use como segundo filtro, nao substitua a norma exigida.
- Texto sobre imagem: adicione scrim de 40-60% ou escolha area uniforme.
- Placeholder nao e label: contraste de placeholder >= 4.5:1 e label persistente.
- Cor de estado nunca sozinha: icone + texto.

## Paleta funcional
| Papel | Regra |
|---|---|
| canvas | lightness 0.96-0.99 no claro, 0.14-0.20 no escuro |
| surface | 2-4 pontos de lightness acima do canvas |
| border | 8-12 pontos de diferenca do surface |
| text | >= 12:1 contra canvas quando possivel |
| muted | >= 4.5:1 |
| accent | chroma 0.12-0.20, contraste validado nos dois usos |
| success/warn/danger | matiz 145/75/25, chroma moderado |

## Nomeacao
- Nomeie por papel (`accent`, `danger`), nao por aparencia (`purple`, `light-blue`).
- Em marca, nomeie por escala (`brand-500`) e mapeie para papel.
- Evite mais de 12 nomes de cor em um produto.

## Pigmento versus luz
- Tinta subtrai: misturar amarelo e azul da verde sujo; use modelo subtrativo (Kubelka-Munk simplificado) quando simular pigmento.
- Luz soma: vermelho e verde dao amarelo.
- Para ilustracao digital, misture em OKLab com ajuste de chroma para nao acinzentar.

## Armadilhas
- HSL com lightness 50% em amarelo e azul nao tem o mesmo brilho percebido.
- Gradiente arco-iris em texto.
- Cinza puro ao lado de cor saturada: parece morto; tinte a matiz.
- Preto puro `#000` em fundo escuro: use `#0B0D12`.
- Branco puro em fundo claro: use `#FCFCFA`.
- Cor de marca em texto pequeno: quase sempre falha contraste.

## Conversao rapida
- Hex para OKLCH: use `colorjs.io` ou `culori`.
- P3 para sRGB: `color(display-p3 ...)` com fallback declarado antes.
- Alpha: prefira `oklch(L C H / 0.6)` para mistura previsivel.

Fonte: adaptado de meodai/skill.color-expert.
