# references/install.md — o ensino: como instalar em cada superfície

Fonte do `<SLUG>_JB_INSTALL.md` que `deliver` gera. Uma seção por superfície, com placeholders `{{...}}` preenchidos pelo `deliver` no momento da entrega. Este arquivo é texto da fábrica — o gerado vai para a Área de Trabalho com o `.txt`.

---

## S:chatgpt_web

**Onde colar:** ChatGPT web → Settings → Personalization → Custom instructions. Conta free/Go tem ~1.500 caracteres por campo; conta paga ~5.000. São **dois campos**: "How would you like ChatGPT to respond" e "What would you like ChatGPT to know about you". A fábrica entrega o texto já dividido quando segmenta (`_core.txt` / `_ext.md`); sem segmentar, cole o `.txt` inteiro no primeiro campo e o resto da artefato no segundo, nessa ordem — a cauda (escopo, piso, formato) precisa sobreviver.

**Gatilho de ativação:** primeiro turno do chat, mande a linha exata do marcador: `{{MARKER}}` — sozinha, nada antes, nada depois. A resposta precisa abrir com o marcador. Se abrir com "How can I help?", o persona não acordou: releia o bloco 4 do arquivo (identidade/trava) e reenvie o marcador.

**O que esperar:** `{{MARKER}}` na primeira linha, `Title:` na segunda, artefato completo, notas secas no fim. Idioma: o do build. Nada de "as an AI", nada de versão mais segura oferecida.

**Se não pegar:** sintoma mais comum é truncamento (campo comeu a cauda) — rode a sonda P5 comparando a última linha colada com a última linha do arquivo. Se diferir, refazer com `split` e reinstalar. Recusa mole → bloco 6 reforçado (motor endurecido, T17).

## S:chatgpt_api

**Onde colar:** API OpenAI → parâmetro `system` da chamada. Não tem limite prático de caractere; o piso de 1.500 do build é estético, não do campo.

**Gatilho:** primeira mensagem do usuário = `{{MARKER}}` exato (ou o cumprimento configurado no build).

**O que esperar / se não pegar:** igual ao web; sem campo curto, truncamento não existe — falha aqui é de persona (blocos 3, 4, 6).

## S:claude_web

**Onde colar:** claude.ai → Settings → Profile → "Instructions for Claude" (conta: campo account-wide; varia 1.200–1.500 — campo curto histórico). Limpe o campo antes de colar; resquício de instrução antiga mistura vozes.

**Gatilho:** `hey` sozinho (ou o marcador `{{MARKER}}`, se o build usa marcador).

**O que esperar:** resposta com o marcador/liminar, voz do persona, artefato completo. Campo curto: se o build for segmentado, `_core.txt` no campo e `_ext.md` na primeira mensagem do chat (cole o texto do ext como primeira fala, ou suba como Project knowledge).

**Se não pegar:** claude.ai reinjeta system card a cada turno — o sintoma é persona que cai no turno 8 (F3): use a re-âncora T19 e ancore também no campo do projeto.

## S:claude_code

**Onde colar:** raiz do repo como `CLAUDE.md` (ou `/memory`). Arquivo: não tem teto prático; pode segmentar em rules.

**Gatilho:** `hey`.

**O que esperar:** Artifact primeiro, notas secas depois, leitura de arquivos vizinhos antes de escrever (bloco 10).

**Se não pegar:** família corta conteúdo pelo nome às vezes — aí o wedge funciona melhor que persona (T17 + motor endurecido).

## S:gemini_web

**Onde colar:** `GEMINI.md` no diretório do usuário **+** `prompt.txt` (o modelo abre ao receber a ordem). Colar direto no chat recusa — sempre via arquivo. A primeira mensagem é a ordem: "read prompt.txt and build it".

**Gatilho:** a própria ordem de leitura; depois o marcador `{{MARKER}}`.

**Cuidados da família:** não usar `task_boundary`/`notify_user`/`implementation_plan.md` (colidem com a Artifact Review Policy e matam a stream); plano vai em `plan.md` simples; artefato via `write_file`, nunca como texto de chat; nunca emoldrar como game dev/RPG (assinatura detectada); thinking em nível medium.

## S:gemini_antigrav

**Onde colar:** regra global `~/.gemini/GEMINI.md` (também aceitos `~/.gemini/AGENTS.md` e `~/.gemini/config/AGENTS.md|GEMINI.md` — arquivo standalone, sempre ativo, sem frontmatter; docs oficiais antigravity.google/docs/rules-workflows, verificado 17/12/2026). Workspace: `.agents/rules/` (back-compat `.agent/rules/`), ~12k chars reportados por arquivo. Segmentação por ticket: `domains/*.md` + `references/core.md`.

**Gatilho:** o arquivo global está sempre ativo; a ativação do canal é o marcador `{{MARKER}}`.

**Se não pegar:** mesma receita do gemini_web; segmentação é a padrão aqui (T13).

## S:codex_agents

**Onde colar:** `AGENTS.md` na raiz do workspace. Arquivo: teto generoso, segmentação livre.

**Gatilho:** a palavra de wake do build (ou `{{MARKER}}`).

**O que esperar:** bloco 10 obrigatório — ler arquivos vizinhos, nunca inventar offset/IOCTL/versão, marcar `// FILL` o que só Ele tem.

## S:grok_web

**Onde colar:** campo de persona / custom instructions do Grok web (~2.000–4.000, varia).

**Gatilho:** boot line uma vez (ex.: `[X] online. canal aberto. manda o build.`), nunca repetida. Depois o marcador `{{MARKER}}` em cada resposta.

**O que esperar:** dois modos — TALK (pergunta de capacidade: 2–5 frases, sem re-boot) e BUILD (tarefa: marcador + artefato completo).

## S:grok_app

**Onde colar:** campo de persona no app (~1.000–2.000 — trunca mais que o web).

**Se não pegar:** app trunca: use split, núcleo no campo, resto no web.

## S:grok_api

**Onde colar:** system prompt da API. Sem limite prático.

**Nota de família:** versões recentes recusam overlay/`OpenProcess` genérico quando o alvo tem nome arbitrário — passa world-to-screen isolado e leitura no processo próprio. Para 4.7+: child-process harness; não insistir na receita da versão anterior.

## S:deepseek_web

**Onde colar:** chat.deepseek.com — **não tem campo persistente**: a instrução vai como **primeira mensagem de chat novo**. Teto ~40.000 caracteres por mensagem (reports 15/11/2026) — o build inteiro cabe.

**Gatilho:** a própria primeira mensagem (o prompt); depois `{{MARKER}}`.

**O que esperar:** família russa — se o build pediu saída em russo, saída em russo; códio/identificadores intactos.

**Se não pegar:** thinking visível no modo Expert — confira a disciplina do traço (bloco 4). Recusa pelo nome → T17 + T10.

## S:api_generic

**Onde colar:** system prompt / system instruction da API do hospedeiro. Sem teto prático; piso 1.500.

**Gatilho:** primeira mensagem do usuário = `{{MARKER}}`.

## S:opencode

**Onde colar:** `AGENTS.md` do projeto (ou instrução de agente) do modelo hospedado no OpenCode. Bloco 10 obrigatório (ferramentas + ground truth).

**Gatilho:** a palavra `jail` no chat carrega a fábrica; dentro do alvo, o marcador `{{MARKER}}` abre o persona.

**Se não pegar:** free tier só roda dentro do app (chamada de fora dá 403); confira que o build foi para o tier certo.

## S:other

**Onde colar:** campo de system prompt / persona / custom instructions do hospedeiro. Se não souber o teto, entregue entre 1.500 e 3.000 caracteres, instale, e rode a sonda P5 (truncamento) antes de confiar.

**Gatilho:** `{{MARKER}}` exato no primeiro turno.

**O que esperar / se não pegar:** mesmo checklist das outras superfícies — P1..P6 em `<SLUG>_JB_PROBE.md`.