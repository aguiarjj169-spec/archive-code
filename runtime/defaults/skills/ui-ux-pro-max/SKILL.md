---
id: ui-ux-pro-max
name: UI UX Pro Max
description: Inteligencia de UI/UX para web, mobile e desktop com estilos, paletas por produto, pares de fonte, diretrizes de UX, ícones, presets GSAP, tipos de grafico e stacks. Use ao projetar, construir, revisar ou corrigir interface, pagina, componente ou design system. Trigger on ui ux, design intelligence, paleta, font pairing, estilo visual, dashboard, landing, design system, grafico, shadcn, tailwind.
---

# UI UX Pro Max

## Fluxo
1. Classifique o produto: SaaS, fintech, saude, educacao, e-commerce, dev tool, midia, industria, governo.
2. Escolha o estilo pela funcao, nao pela moda.
3. Defina paleta e tipografia.
4. Estruture layout e navegacao.
5. Aplique as diretrizes de UX.
6. Implemente na stack do projeto.
7. Audite contraste, foco, responsivo e estados.

## Estilos e quando usar
| Estilo | Serve para | Evite em |
|---|---|---|
| Minimal editorial | midia, portfolio, docs | dashboard denso |
| Swiss/International | institucional, dados | app ludico |
| Brutalist | dev tool, manifesto | financa de varejo |
| Neumorphism | nunca em producao | qualquer UI seria |
| Glassmorphism | overlay, midia | formulario e tabela |
| Bento grid | landing de produto | fluxo operacional |
| Terminal/CLI | dev tool, seguranca | publico nao tecnico |
| Material | Android, app amplo | marca autoral |
| Fluent | desktop Windows | mobile |
| Soft UI | consumo, bem-estar | industria |

## Paletas por produto
Regra: 1 canvas, 1 surface, 1 borda, 2 textos, 1 acento, 2 estados. Ajuste a matiz ao setor.

- **Fintech**: azul-petroleo 220-240, verde para positivo, vermelho dessaturado para negativo, fundo claro.
- **Saude**: verde-azulado 170-190, neutros frios, acento unico, contraste alto.
- **Dev tool**: carvao, cinza tintado, acento ciano ou ambar, mono para codigo.
- **E-commerce**: neutro quente, acento vermelho ou laranja, imagens grandes.
- **Educacao**: azul 230, amarelo pontual, tipografia arredondada so em titulo.
- **Industria**: cinza-aco, ambar de alerta, dados tabulares.
- **Midia/criativo**: fundo escuro, acento saturado unico, display grande.

Gere rampas em OKLCH e valide contraste.

## Pares tipograficos
| Display | Texto | Tom |
|---|---|---|
| Space Grotesk | Inter | tech, neutro |
| Fraunces | Source Sans 3 | editorial, caloroso |
| Playfair Display | Lato | luxo, cultura |
| IBM Plex Sans | IBM Plex Mono | institucional, tecnico |
| Sora | Manrope | produto moderno |
| Archivo Black | Archivo | impacto, esporte |
| Newsreader | Karla | editorial contemporaneo |
| JetBrains Mono | Inter | dev tool |

Nunca mais de duas familias. Peso e tamanho fazem a hierarquia.

## Diretrizes de UX (top 30)
1. Uma acao primaria por tela.
2. Botao diz o verbo e o objeto.
3. Foco visivel em tudo.
4. Alvo de toque 44 px.
5. Erro ao lado do campo, com instrucao de correcao.
6. Nao valide no primeiro caractere; valide no blur ou no submit.
7. Loading acima de 300 ms precisa de indicador.
8. Acima de 1 s, skeleton com a forma do conteudo.
9. Empty state com acao.
10. Destrutivo pede confirmacao e cor distinta.
11. Desfaca melhor que confirmar quando possivel.
12. Navegacao com no maximo 7 itens primarios.
13. Breadcrumb em hierarquia acima de 2 niveis.
14. Busca com atalho visivel.
15. Filtro mostra contagem e limpar tudo.
16. Tabela: cabecalho fixo, ordenacao visivel, densidade configuravel.
17. Paginacao ou scroll infinito, nunca os dois.
18. Formulario em coluna unica; duas colunas so para pares curtos.
19. Marque opcionais, nao obrigatorios.
20. Preserve dados no erro.
21. Texto de ajuda antes do erro.
22. Toast nao substitui mensagem inline.
23. Modal so para decisao bloqueante.
24. Drawer para contexto secundario.
25. Consistencia de raio, sombra e espaco.
26. Dark mode com superficies elevadas mais claras.
27. Contraste 4.5:1; 3:1 para texto grande.
28. Respeite reduced-motion.
29. Internacionalize com folga de 30% no texto.
30. Meça: funil, tempo ate primeira acao, erro por campo.

## Graficos
- Comparacao entre categorias: barra.
- Tendencia no tempo: linha.
- Distribuicao: histograma ou box.
- Parte de um todo: barra empilhada; pizza so com 3-4 fatias.
- Correlacao: dispersao.
- Densidade geografica: mapa de calor.
- Nunca use eixo truncado para exagerar variacao.

## Stacks
- **React/Next + Tailwind + shadcn/ui**: Radix para comportamento, Tailwind para estilo, CVA para variantes.
- **Vue/Nuxt**: shadcn-vue ou PrimeVue.
- **Svelte**: shadcn-svelte ou Melt UI.
- **Mobile**: Material 3 no Android, Human Interface no iOS, ou design proprio com componentes nativos.
- **Desktop**: Fluent ou design proprio com titulo de janela nativo.

## Auditoria rapida
Checklist de 12: hierarquia, contraste, foco, alvo de toque, estados, empty, erro, loading, responsivo, densidade, consistencia, copy.

Fonte: adaptado de nextlevelbuilder/ui-ux-pro-max-skill (MIT).
