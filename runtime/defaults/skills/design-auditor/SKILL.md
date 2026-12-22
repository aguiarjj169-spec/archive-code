---
id: design-auditor
name: Design Auditor
description: Auditoria de design contra 19 regras em codigo HTML/CSS/React/Vue/Tailwind e Figma, cobrindo ARIA, foco, contraste, tokens, responsivo, movimento, formularios, navegacao, espaco, estados, microcopy, elevacao, iconografia, daltonismo, dark patterns e heuristicas de Nielsen. Use ao revisar UI, checar acessibilidade ou validar layout. Trigger on design audit, auditoria de design, a11y, acessibilidade, contraste, WCAG, focus, dark pattern, Nielsen, revisao de UI, pixel perfect.
---

# Design Auditor

## Entrada
- Codigo: HTML, CSS, JSX/TSX, Vue, Svelte, Tailwind.
- Design: print, link ou arquivo Figma.
- Detecte framework e design system antes de auditar: MUI, Chakra, shadcn/ui, Ant, Radix, Bootstrap, Tailwind puro.

## As 19 categorias
1. **ARIA e semantica** — landmark, heading em ordem, botao versus link, label associado, `aria-*` so quando necessario.
2. **Foco** — visivel, ordem logica, sem armadilha, skip link, retorno apos modal.
3. **Contraste** — 4.5:1 texto, 3:1 grande e componente, 3:1 foco, verificar sobre imagem.
4. **Tokens** — cor, espaco, raio, sombra e tipo vem de token, nao valor solto.
5. **Responsivo** — 320, 375, 768, 1024, 1440; sem scroll horizontal; texto a 200%.
6. **Movimento** — proposito, duracao, sem loop decorativo, reduced-motion.
7. **Formularios** — label persistente, erro inline, autocomplete, tipo de teclado, preservar dados.
8. **Navegacao** — estado ativo, breadcrumb, voltar, deep link, maximo 7 itens.
9. **Espaco** — escala consistente, proximidade, alinhamento, ritmo vertical.
10. **Estados** — hover, press, focus, disabled, loading, empty, error, success.
11. **Microcopy** — verbo no botao, erro com correcao, sem culpar o usuario, sem jargao.
12. **Elevacao** — sombra corresponde a camada real; sem sombra decorativa.
13. **Iconografia e SVG** — familia unica, traco consistente, `aria-hidden` em decorativo, titulo em informativo.
14. **Daltonismo** — nunca cor sozinha; icone, texto ou padrao junto.
15. **Dark patterns** — opt-out escondido, urgencia falsa, confirmacao vergonhosa, pre-selecao enganosa.
16. **Etica** — dados minimos, consentimento claro, sem manipular decisao.
17. **Heuristicas de Nielsen** — visibilidade de status, linguagem do usuario, controle, consistencia, prevencao de erro, reconhecer em vez de lembrar, flexibilidade, estetica, recuperacao de erro, ajuda.
18. **Dark mode** — superficies elevadas mais claras, imagens tratadas, contraste revalidado.
19. **Handoff** — especificacao de estado, medida, token e comportamento.

## Severidade
| Nivel | Criterio | Prazo |
|---|---|---|
| blocker | impede tarefa ou exclui usuario | antes de publicar |
| major | confunde ou custa tempo | proxima iteracao |
| minor | inconsistencia visivel | backlog |
| nit | refinamento | opcional |

## Formato do relatorio
```md
# Auditoria — <tela>
Escopo: <arquivos / frames>
Framework: <...>
## Resumo
| severidade | total |
## Achados
### [blocker] Contraste do botao primario
- Onde: src/components/Button.tsx:42
- Evidencia: #7C5CFF sobre #FFFFFF = 3.1:1
- Regra: WCAG 1.4.3
- Correcao: usar #5B3FD6 (5.2:1) ou texto branco sobre #6A4BE0
- Antes/depois: <diff>
## Checklist
| categoria | status | nota |
```

## Regras de evidencia
- Todo achado aponta arquivo e linha, frame ou seletor.
- Contraste vem de calculo, nao de impressao visual.
- Nao reporte o que nao foi verificado.
- Nao misture preferencia estetica com violacao de regra.
- Se a correcao depende de decisao de produto, diga o trade-off em uma linha.

## Passada rapida (15 min)
1. Heading unico e em ordem.
2. Foco navegavel por Tab.
3. Contraste de texto e botao.
4. Labels de formulario.
5. Alvos de toque.
6. Scroll horizontal em 375.
7. Estados de erro e vazio.
8. reduced-motion.
9. Dark mode.
10. Cor usada sozinha.

Fonte: adaptado de Ashutos1997/claude-design-auditor-skill.
