# Criar e revisar a UI no Cursor

Leia [thox-ui/SKILL.md](../SKILL.md) pelo caminho do pacote extraído. O uso por caminho direto dispensa instalação. Se o pedido incluir instalar, preserve as seis pastas irmãs e confirme em qual destino elas ficaram. Só declare que o agente descobriu as skills quando tiver verificado isso.

## Testar a escolha de linguagem

Em um projeto novo, informe o caminho da versão em teste e peça uma interface sem indicar linguagem, biblioteca ou extensão. Registre o pedido original. Confira a primeira versão de `pedido.json`, o `menu.json` normalizado e a pasta gerada.

- Se o agente gravou `"lang":"cpp"` antes de rodar o gerador, ele escolheu C++ explicitamente.
- Se o campo ficou ausente, a escolha veio do padrão do gerador. Confirme `cpp/CMakeLists.txt`, `cpp/thox_preset.hpp` e `cpp/win32.cpp`.
- Abra o HTML e confira a marca e o nome da primeira aba antes do primeiro clique. Se compilar, teste o executável. Use `--capture` no C++ v2.3 para obter `Thox-Preview.png`. Informe o que foi de fato executado e quem gerou cada imagem.

Repita em uma pasta nova com C# ou Rust explícito. A pasta e a configuração devem acompanhar a escolha. Uma execução isolada só demonstra o que aconteceu naquele pedido.

## Primeira entrega

1. Em um pedido de interface de cheat, trabalhe só na tela local e use dados simulados, sem conexão com jogo. Descreva a simulação no relato de entrega, mantendo o painel livre de avisos técnicos. Não crie integrações ou projetos adicionais.
2. Preserve a linguagem pedida. Sem linguagem definida, use C++. Abra em Visuals com o personagem e escolha a [posição e a forma das abas](abas.md) conforme a referência. A faixa interna compartilha a moldura. A externa preserva um vão. Para uma forma inédita, desenhe outra [grade](../../thox-ui-layout/references/grade.md).
3. Mostre a prévia antes de expandir o trabalho. Em cada captura, informe a origem, o arquivo ou executável e a aba. Distinga a tela do agente, o exemplo do pacote e uma eventual versão corrigida. Se o agente ainda não salvou uma tela, diga isso.

## Testes manuais

| Ação | Resultado esperado |
| --- | --- |
| Em Visuals, trocar a cor da caixa do ESP | Apenas a moldura do personagem muda de cor. As abas, o fundo e os demais controles conservam a paleta. |
| Ocultar o nome e ajustar a vida | O nome continua oculto e a barra responde sobre a figura. |
| Iniciar a edição de um atalho, selecionar outro campo e pressionar J | Só o segundo campo recebe J. Escape cancela uma nova edição e preserva o valor anterior. |
| Reduzir a janela para 1024 × 600 | Abas e rodapé continuam acessíveis. Se faltar altura, role o conteúdo dentro do painel. |
| Ativar movimento reduzido e reabrir | A janela aparece no estado final. Partículas e efeitos contínuos ficam parados. |
| Salvar um perfil e recarregar, quando houver persistência | Os controles e o personagem recuperam os valores salvos. |

Registre o passo que falhou, o resultado observado e o esperado. Repita o mesmo teste após a correção. Em uma revisão do pacote, preserve o projeto observado. Para testar o HTML, veja o [inspetor](do-zero.md).
