# Oficina de criação livre · revisão 2.2

Use este fluxo quando o pedido for um menu novo, diferente das referências. Ao testar outra IA, registre cada resposta bruta antes de corrigir. Separe o que a IA criou, o que foi montado por outra pessoa e o que veio de arquivos existentes.

## Fixar a identidade do menu

Comece a prévia em Visuals, com figura inteira, nome, barra numérica de vida, arma, distância, moldura e controles associados. A navegação deve mostrar o tipo de menu de imediato. Organize Player, Combate, Visuals, Exploit, Perfis e Ajustes conforme a [ficha de módulos](modulos.md). Crie a diferença pela silhueta, pela grade, pelos grupos e pelo movimento. Preserve o contexto do pedido ao trocar a composição.

## Uma resposta por componente

1. Defina em texto a marca, os elementos obrigatórios, a grade e a posição das abas. Descreva a figura disponível e escolha quais informações precisam ficar visíveis com o menu em repouso.
2. Peça só a marcação da primeira seção. Depois peça a navegação separadamente. Para a estrutura em HTML, combine `nav button[data-tab]` com `aside section[id]`. Mantenha um botão para cada ID.
3. Peça até cinco regras CSS por vez, informando os seletores e a unidade. Use hexadecimal e valores de CSS válidos. Sempre diferencie `#radar`, o painel, de `figure.radar`, o desenho. Dê uma classe a cada elemento do ESP.
4. Solicite a animação em dois passos. Primeiro a curva e os quadros-chave, depois o seletor que aplica o efeito. Use exatamente o mesmo nome. Teste movimento reduzido inclusive nos pseudo-elementos.
5. Para cada controle, indique evento, seletor, propriedade e estado final. Ocultar a caixa só remove o contorno. Não esconda o contêiner do personagem. Para a vida, nome e arma, use a visibilidade do elemento correspondente.
6. Teste uma coisa de cada vez antes de juntar os trechos. Se a IA inventar classes ou se repetir, reduza a tarefa. Um pedido de correção deve conter apenas o trecho com erro e o comportamento esperado. Confira se outros comportamentos não mudaram.

## Verificação

O [inspetor](../scripts/inspecionar.py) usa biblioteca padrão no primeiro comando. Aceita respostas brutas em texto. O teste de navegador opcional exige Python com Playwright e um Chromium local. Execute o HTML depois de ler o código. A prévia usada no segundo exemplo fica no pacote completo.

```powershell
python skills/thox-ui/scripts/inspecionar.py resposta.txt
python skills/thox-ui/scripts/inspecionar.py Validacao/Thrax/Thrax-ESP.html --browser --chrome "C:\Program Files\Google\Chrome\Application\chrome.exe"
```

O inspetor procura HTML incompleto, repetições comuns, IDs repetidos e abas sem destino. No navegador, alterna abas, compara capturas do desenho ao clicar nos controles e verifica animações. Use `--preview` com o seletor do desenho e `--abas` com o dos botões para outras estruturas. O teste reconhece `data-tab`, `data-page` com o prefixo opcional `page-` e `aria-controls`. Leia `avisos` e `erros`. Uma lista vazia de abas exige revisar os seletores. Em `cortes_px`, confira bordas inacessíveis. `com_rolagem` mostra tamanhos que permitem alcançar a base da janela.

Para testar um menu próprio com as classes abaixo, adapte os seletores. Indique em `--atalhos` apenas os campos editáveis e em `--paleta-local` as amostras de um único indicador. Escolha em `--janela` o elemento que some ao ocultar a interface.

```powershell
python skills/thox-ui/scripts/inspecionar.py MinhaUI/Preview.html --browser --janela ".window" --atalhos ".hotkey" --paleta-local ".box-colors button" --alternar Insert
```

O teste de movimento reduzido usa uma nova carga antes de pausar quadros e confere também os pixels de canvas. Se uma animação de entrada impedir que a janela suma, deixe o estado de repouso no CSS base e use `animation-fill-mode: backwards` para a entrada. Para cada atalho mantenha uma única captura e restaure o valor anterior em Escape. Em um seletor de cor local, altere o valor só no desenho alvo. Veja a [lista de testes](cursor.md).

Uma mudança nos pixels não garante que o efeito seja o correto. Compare com o pedido. Um resultado “conferir” pede uma medição adicional. Por exemplo, variar a suavização muda a duração de uma transição e pausar o radar interrompe uma rotação. Para ambos, compare valores computados em dois instantes. Faça uma última rodada de testes sem pausar os quadros.
