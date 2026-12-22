# C# · WPF

Execute o PowerShell na pasta do projeto gerado, onde ficam `Preset.cs`, `operator.png` e `Build.ps1`. Use Windows com .NET Framework 4.x e WPF.

```powershell
.\Build.ps1 -OutputPath .\Thox.exe
.\Thox.exe
```

O script chama o compilador do Windows e incorpora o XAML e a imagem PNG ao executável. Não há restauração de pacotes. A prévia usa dados simulados. Os três perfis de cada estilo ficam em `%LOCALAPPDATA%\Thox\Wpf\`. O nome leva o índice do estilo e, em projetos com tema personalizado, a cor do tema. Para testar os padrões sem ler ou gravar perfis, use `new ThoxView(false)` em `Demo.cs`.

## Mapa para edições pequenas

| Arquivo | Responsabilidade |
| --- | --- |
| `Preset.cs` | Estilo, marca, cor de destaque, valores iniciais e indicadores visíveis |
| `Theme.cs` | Retângulos lógicos, paletas, ícones e marcas vetoriais |
| `ThoxView.cs` | Moldura, cabeçalho e atualização da prévia |
| `Navigation.cs` | Trilho interno ou externo, formato do indicador, foco e áreas de clique |
| `Pages.cs` | Controle de cada seção e variações de layout |
| `Components.cs`, `Thox.xaml` | Componentes, estados, animações e foco |
| `ColorPicker.cs` | Gradientes de matiz, saturação e valor, edição HEX e prévia temporária |
| `Artwork.cs` | Operador, mira, círculo de demonstração, indicadores e efeitos opcionais de Exploit |
| `Profile.cs`, `Popups.cs` | Estado, validação, persistência, busca, cores e ampliação |

## Como adaptar

1. Altere apenas o arquivo responsável pela solicitação. Para mudar a arte, substitua `operator.png` por um recorte transparente 2:3 de um operador tático de frente com os braços baixos e recompile. Se a pose mudar, ajuste os pontos ilustrativos em `Skeleton` dentro de `Artwork.cs`. Confira o alinhamento ao espelhar.
2. Use a ordem Aether, Tidal, Vector, Noctis, Onyx nos cinco argumentos de `Theme.Pick`. Os índices começam em zero. Preserve os índices existentes de `Profile.Labels`, `Visible` e `Colors`.
3. Para adicionar um controle, declare o valor no perfil, conecte o controle em `Pages.cs` e leia o valor em `Artwork.cs`. Confirme o resultado em 1344 × 840. A janela mantém a proporção pelo `Viewbox`.
4. Para integrar as abas, reserve uma faixa na moldura `Theme.Frame`. Preserve a área `Theme.Body` para o cabeçalho e o conteúdo. `Theme.Rail()` retorna a faixa das abas. Ao usar Noctis com abas internas, inclua a prévia na moldura e alinhe sua altura aos controles.

Teste uma cor, alterne a caixa, mova a espessura e confira dois perfis. No Tidal, a espessura está em **Aparência**. Use **Ctrl + K** para buscar seções, **Insert** para ocultar e **Esc** para fechar diálogos.

Ao criar um seletor, receba a cor anterior e uma função que edita o perfil recebido. Durante o arraste, altere a cópia usada pela prévia. Assim, o salvamento automático preserva o perfil aplicado até a confirmação. Os gradientes aceitam as setas do teclado. Use Shift com as setas para passos de dez unidades. Ao digitar um HEX incompleto, o botão Aplicar deve permanecer desativado.

Para testar e salvar cinco capturas depois de compilar, execute `powershell.exe -NoProfile -STA -File .\Test.ps1 -OutputDir .\capturas`. O teste usa uma instância em memória e mantém os perfis pessoais intactos. Use uma pasta nova para as capturas. Rode `powershell.exe -NoProfile -STA -File .\TestMotion.ps1` para verificar o cancelamento por Esc, interrupções de animação e a pausa dos efeitos ao sair de Exploit.
