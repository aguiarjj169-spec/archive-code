# C# · WPF

Em `Components.cs` a função `Tween` lê `GetValue` antes de substituir o relógio. Ela usa `DoubleAnimation`, `CubicEase` e `SnapshotAndReplace`. Enquanto o primeiro quadro não chega, a propriedade base preserva a posição visível. Ao terminar, apenas o relógio atual pode efetivar o destino. Isso impede que uma saída antiga esconda o menu reaberto.

Dentro de `Toggle`, use a propriedade do fundo e da alavanca.

```csharp
double ms = animate ? 160 : 0;
Tween(bg, OpacityProperty, on ? 1 : 0, ms);
if (square) Tween(mark, OpacityProperty, on ? 1 : 0, ms);
else Tween(shift, TranslateTransform.XProperty, on ? 15 : 0, ms);
```

Em `ThoxView.cs` o menu usa 180 ms para opacidade e 220 ms para a entrada em Y. A saída usa 140 ms e inativa os cliques. A página entra em 160 e 240 ms. Mantenha o `TranslateTransform` já existente. Ao trocar de aba repetidamente, teste `Running` antes de recolocar a página na posição inicial.

Em `Navigation.cs`, posicione cada botão em `TabBounds` e anime só `tabOffset` em 210 ms. O indicador recorta a camada com a tinta de alto contraste, mantendo os rótulos alinhados. O filete fica abaixo de uma aba horizontal e na lateral de uma aba vertical. Na troca rápida de direção, use a posição exibida como origem. Confirme que o centro de cada botão recebe o clique enquanto o indicador passa.

`FinishMotion` conclui as propriedades ao desligar as animações. `SystemParameters.ClientAreaAnimation` também governa o movimento. O botão precisa continuar aplicando a mudança lógica com tudo desligado.

Compile como `Thox.exe`. Execute em PowerShell na pasta gerada.

```powershell
powershell.exe -NoProfile -STA -File .\TestMotion.ps1
```

O teste abre uma superfície WPF oculta, lê o valor intermediário e inverte a intenção. Ele verifica alternador, página, menu, cancelamento e cliques após reabrir. Use [Test.ps1](../assets/Test.ps1) para as capturas normais.
