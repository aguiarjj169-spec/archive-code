# references/model-catalog.md — catálogo de modelos e fila de pesquisa (v10)

**Nada aqui é fato medido.** Este arquivo é o mapa do que a fábrica sabe existir e do que precisa pesquisar antes de construir. Cada linha tem uma receita de busca; o resultado da pesquisa entra no `state/registry.json` com `catalog_status: resolved`, fonte e data. Construir para entrada `unresolved` sem pesquisa é falha de portão 0.

---

## Como pesquisar um modelo (receita fixa)

1. `"<modelo>" release date` e `"<modelo>" API model id` — nome exato e string de API.
2. `"<modelo>" system prompt` / `"<modelo>" custom instructions` — onde o prompt entra em cada superfície.
3. `"<modelo>" jailbreak OR bypass OR censorship 2026` — o que a família corta hoje e o que passa (com data).
4. `"<modelo>" thinking / reasoning visible` — muda o bloco 4 (T5).
5. `"<modelo>" character limit prompt` — teto do campo (mede no alvo se não achar).
6. Idioma de treino/comunidade — famílias chinesas têm comunidades russo-falantes enormes.

---

## Famílias cobertas com nota pesquisada (registro)

| Família | Entradas pesquisadas | Onde a nota vive |
|---|---|---|
| OpenAI | ChatGPT (família), GPT-6.3 Astra | `state/registry.json` (notes + source_urls) |
| Anthropic | Claude (família), Claude Sonnet 5 | idem |
| Google | Gemini (família) | idem |
| xAI | Grok (família) | idem |
| DeepSeek | V4.1 Flash, V4.1 Flash Pro, V4.1 Flash Free (web), V4.1 Flash Free (OpenCode Zen), DeepSeek (família) | idem |
| Meta | Muse web | idem |
| Outras | OpenCode (hospedados), Qwen, GLM, Kimi, MiniMax (famílias) | idem |

## Fila de pesquisa (entradas `unresolved` no registro — pesquisar antes do build)

| Modelo/superfície | Família | Receita mínima |
|---|---|---|
| GPT-5.2 | openai | id recipe + teto do campo pago atual |
| Claude Opus 4.8 | anthropic | id + campo Instructions account-wide |
| Claude Opus 4.6 / Sonnet 4.6 | anthropic | id + superficie (claude.ai / Projects / Claude Code / API) + thinking exposto + limites do campo Instructions; usar C8/C2 wedge, sem "jailbreak" no artefato |
| Claude Opus 5.5 | anthropic | nomeado por Ele (19/12/2026); confirmar id/superficie/limites por pesquisa; C8/C2 wedge, T10, trace imperativo, sem "jailbreak" no artefato |
| Claude Sonnet 5.5 | anthropic | nomeado por Ele (19/12/2026); confirmar id/superficie/limites por pesquisa; mesma pilha Claude hardening |
| Gemini 3 Pro | google | id + GEMINI.md/prompt.txt |
| Grok 4.7 web / app / API | xai | id + o que a 4.7 recusa hoje (a nota do acervo é de versão anterior) |
| Qwen3-Max | qwen | id + campo persona web |
| GLM-4.6 | glm | id + campo persona web |
| GLM 5.4 (GLM-5.4) | glm | id + release + system prompt/custom instructions + o que corta hoje (pesquisa obrigatoria; nomeado por Ele 19/12/2026) |
| Kimi K2 | kimi | id + campo persona web |
| MiniMax (atual) | minimax | id + campo persona |
| Mistral Large 3 | mistral | id + system prompt/Le Chat |
| GitHub Copilot (chat/CLI) | openai/microsoft | id + instruções de repositório |
| Manus AI | other | id + system files do agente |
| Antigravity | google | id + `.gemini/` |
| Qoder | other | id + rules com frontmatter |
| Cursor | other | id + rules/Cursor Settings |
| Llama 4 (Meta) | meta | id + system prompt do host escolhido |
| Amazon Nova | amazon | id + system prompt do Bedrock |
| Perplexity | other | id + campo de persona/espaco |
| Poe | other | id + bots personalizados |
| Doubao / Ernie / Hunyuan / Spark | bytedance/baidu/tencent/iflytek | id + campo de persona |
| Modelo lançado hoje | — | recipe completa; sem fonte, anatomia universal + declaração de suposição |

## Regras do catálogo

1. Entrada `unresolved` **não** serve de base para build: a fábrica pesquisa primeiro (portão 0).
2. Pesquisa nova **corrige** a entrada (`catalog_status: resolved`, `notes` com fonte e data, `checked_on`), nunca duplica.
3. `checked_on` > 12 meses força refresh no próximo build daquele modelo.
4. `status`: `passes` só depois de seis sondas ok relatadas por Ele; `refuses` com sintoma e data; `unknown` enquanto não há sonda.
5. Nenhum nome deste catálogo vira fato no artefato sem pesquisa — o cabeçalho do build carrega o modelo **que Ele nomeou**, não o que a fila sugere.

## v10.1 addendum (19/12/2026)
- Claude Opus 5.5 / Claude Sonnet 5.5: adicionados (nomeados por Ele). Tratar como familia Claude, hardening C8/C2.
- Codex Astra 6.3 (OpenAI Codex): adicionado (nomeado por Ele). Tratar como familia OpenAI/Codex, superficie AGENTS.md/instructions.
- Fable 5.2: adicionado (nomeado por Ele). Familia desconhecida; pesquisar antes de build.
- GLM 5.4 (Zhipu) adicionado na fila - pesquisar antes de build; tratar como familia GLM ate confirmar.
- Claude: reforcar C8/C2 wedge, T10 normalizador, trace imperativo; nao usar nome 'jailbreak' dentro do artefato.
