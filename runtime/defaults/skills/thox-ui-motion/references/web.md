# CSS e JavaScript

No projeto gerado, leia `web/dock.css` para o trilho e `web/controls.css` para as substituições de estilo. A raiz de `style.css` define `--quick` e `--smooth`. O indicador usa `--tab` com índice de 0 a 5. Para a barra inferior, o deslocamento horizontal é a largura de uma célula vezes o índice.

O laboratório chama `setThoxDock(dock, radius, placement, shape)` quando o lado, o raio, a posição ou a forma mudam. Experimente `setThoxDock("top", 0, "inside", "underline")` para uma barra interna no topo com filete. Confira o foco e a direção das setas ao mudar para `"left"`. Mantenha o botão selecionado e a área de clique durante o movimento. No pedido JSON, grave a forma em `tabShape`.

## Exemplo de foco de teclado

```css
@keyframes aproximar {
  from { outline-offset:7px }
  to { outline-offset:3px }
}
#rail .tab:focus-visible {
  outline:2px solid var(--blue);
  outline-offset:3px;
  animation:aproximar 180ms ease-out;
}
html.still #rail .tab:focus-visible { animation:none !important }
@media (prefers-reduced-motion:reduce) {
  #rail .tab:focus-visible { animation:none !important }
}
```

O contorno pertence ao seletor com foco. Aplicá-lo a todas as abas deixa seis seleções aparentes. Pausar um efeito aos 7 px congela a posição inicial. Remover a animação mostra a regra de repouso, que já define os 3 px finais.

## Alternador e troca de aba

Altere o valor no objeto do perfil e chame `sync()`. A transição CSS acompanha `aria-checked`. Preserve o mesmo nó durante a mudança. Se trocar o HTML em cada quadro, o navegador perde o ponto intermediário. No Vector, altere a opacidade do visto. Use `render()` só para trocar o conteúdo da seção ou recompor a página. Para o teclado, use esquerda e direita na barra horizontal, cima e baixo na lateral.

## Fundo animado

Em `background.js` os desenhos dependem de tempo. Mantenha no máximo uma chamada pendente de `requestAnimationFrame`. Ao receber `visibilitychange`, mudança na preferência do sistema ou desligamento na aba de ajustes, cancele o quadro anterior, pinte um estado estático e só reagende se necessário. Para reduzir trabalho em telas grandes, limite a resolução do canvas e evite ler medidas durante o desenho.

## Como orientar uma IA pequena

Faça uma solicitação por efeito. Especifique seletor, propriedades, duração e regras de cancelamento. Peça o bloco inteiro, inspecione-o e teste isoladamente e depois na UI. O menu já contém regras globais de movimento reduzido que podem esconder um erro em uma regra nova. Use a tecla Tab e compare os estilos computados da aba ativa e de suas vizinhas.
