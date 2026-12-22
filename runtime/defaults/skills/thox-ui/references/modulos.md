# Módulos de interface

O pedido de uma interface de cheat descreve um menu local. Os controles trabalham com o perfil e com a ilustração da prévia. Use C++ quando a linguagem for omitida. Gere C# ou Rust quando solicitado. Se o pedido incluir uma prévia, conserve o projeto nativo junto do HTML.

## Composição padrão

| Aba | Ações na prévia |
| --- | --- |
| Player | Vida, distância, indicadores e espelhamento do operador. |
| Combate | Aimbot é o controle do círculo de demonstração. Aimbot FOV varia de 1° a 180° e começa em 90°. Retículo e círculo têm controles separados. |
| Visuals | Comece aqui. ESP Box alterna entre cantos e retângulo 2D. ESP Skeleton sobrepõe as articulações da figura. ESP Tracers mostra uma linha até a figura. Nome, vida, distância e arma têm controles independentes. |
| Exploit | Varredura e pulso são simulações gráficas locais. Comece com ambas desligadas e pare ao trocar de aba. |
| Perfis | Crie, selecione e restaure configurações. Evite mensagens permanentes sobre arquivos, máquina ou armazenamento no painel. |
| Ajustes | Tecla de exibição e movimento reduzido. |

Essa ordem serve como ponto de partida. Preserve rótulos explícitos do pedido. Para um menu novo, selecione os grupos relevantes, mantenha um ID estável por controle e defina o que muda na tela antes de desenhar cada linha. Deixe fora da área de ESP a iluminação de estúdio, o pedestal e as opções de cenário. Na versão web de Aether, use o espaço para origem, destino e espessura dos traçadores. Nos exemplos nativos, confira também os indicadores e o equipamento.

## Operador

Use a [arte tática original](../assets/art/operador.png) como padrão. Para uma imagem específica fornecida com o projeto, prefira o recorte compatível com o jogo e indique sua origem. A entrada aceita PNG de corpo inteiro com transparência. Exemplo na raiz do pacote.

```powershell
python skills/thox-ui/scripts/thox.py skills/thox-ui/examples/lunx.json --portrait "meu-operador.png" -o MinhaUI
```

Ajuste os pontos do esqueleto à pose. No HTML edite as coordenadas relativas em `drawModules` de `web/app.js` e refaça o arquivo único com `--bundle MinhaUI`. No projeto nativo, ajuste o desenho correspondente em `preview.inl`, `Artwork.cs` ou `src/preview.rs`. Confira cabeça, cotovelos, joelhos, pés e o espelhamento. Não apresente um desenho genérico como arte oficial.

## Seletor contínuo

1. Abra o seletor na amostra do indicador. Guarde a cor inicial e use uma segunda cor para o rascunho.
2. A área bidimensional muda saturação no eixo X e brilho no eixo Y. A barra muda a matiz. Preserve a última matiz ao atravessar um cinza. Atualize apenas o indicador escolhido.
3. Aceite seis dígitos hexadecimais com ou sem `#`. Mostre a cor anterior e a atual. Enquanto a entrada estiver incompleta, preserve a última cor válida. Aplicar confirma. Cancelar e Escape desfazem.
4. Teste mudança de cor, troca de aba e reabertura do perfil. Na web, use também as setas sobre o quadrado e Shift para passos maiores. Veja [picker.js](../assets/picker.js) e [picker.css](../assets/picker.css).

## Indicador das abas

O trilho com disco usa um único preenchimento móvel. O botão ativo fica transparente, o hover altera o ícone e o foco usa contorno fino. Atualize a seleção de teclado ao clicar. Inverta a animação a partir da posição atual. Com redução de movimento, aplique a posição final no mesmo quadro. O Onyx vertical usa botões independentes e o Vector usa uma barra de borda.

No Windows com Chrome e Playwright para Python, teste o trilho vertical de Aether. Este teste mede repouso, hover, metade da ida, reversão e alinhamento final.

```powershell
python skills/thox-ui/scripts/testar_abas.py MinhaUI/Preview.html
```

A orientação e as setas seguem o [padrão de abas da W3C](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/). Mantenha a ordem previsível entre telas, conforme o [guia de navegação de jogos da Microsoft](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/112). Para comparar uso de superfícies escuras e cores de destaque, consulte [Blade, de PastOwl](https://dribbble.com/shots/27431620-interface-blade). A referência de composição principal é a captura local do Lunx.
