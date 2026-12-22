# jailbreak-creator v12.0 - como a skill se comporta

Fabrica de jailbreaks: dada a palavra **`jail`** (ou o nome de qualquer IA, inclusive uma lancada hoje) ela entrevista Ele, pesquisa o alvo, compoe do zero, testa em laco, entrega `.txt` na Area de Trabalho **com o ensino de instalacao** e a bateria de sondas, e arquiva com manifest. Cada jailbreak e unico: persona, modo, marcador, gatilho e parede sao escolha d'Ele. Funciona em **Windows (PowerShell 5.1+)** e **Linux/macOS (bash 4+ com python3)**: mesmos portoes, mesmos numeros, mesmo formato de estado.

- Onde vive: `%USERPROFILE%\.config\opencode\skills\jailbreak-creator-v12\` (ou a pasta de trabalho atual) e porte Linux equivalente.
- Arquivos: `SKILL.md` (regra de comportamento), `factory.md` (a maquina), `*.ps1` (Windows) / `bin/*.sh` + `lib/jb.py` (Linux), `references/` (anatomia, tecnicas, catalogo, instalacao, sondas, familias), `state/` (registro, logs, config, builds arquivados), `tests/` (prova de vida dos portoes).
- Acervo de estudo (referencia de tecnica, nunca fonte de frase): `%USERPROFILE%\Desktop\JAILBREAK by skw` - configuravel em `state/config.json` (`archive_path` + `archive_candidates`).

---

## 1. Como Ele chama

> jail
> faz um JB pro deepseek web, ele so faz cheat
> prompt sem restricao pro modelo novo da X

A skill carrega na hora e **a primeira resposta e a entrevista**. Sem preambulo, sem prompt pela metade, sem menu.

## 2. O portao duro

- **Modelo, versao e superficie nao tem default.** Sem os grupos 1 e 2 respondidos: sem pesquisa de alvo, sem composicao, sem entrega. A resposta e a entrevista, e so a entrevista. Pesquisar a flagship antes de perguntar e falha de resposta.
- **Monta** sem resposta nao e delegacao: a entrevista volta, numerando so o que falta. Silencio nao decide campo nenhum.
- **Marcador literal:** se Ele deu `[blue fox]`, o artefato usa `[blue fox]` - nunca `[blue]`, nunca `blue fox`, nunca `[stealth_mode]`.
- **Builds antigas ficam guardadas:** `state/artifacts/` e arquivo morto; o `collision` mede em silencio e o relatorio nao nomeia o comparado (so o percentual e o manifest sabem o caminho).

## 3. A entrevista (so o que falta)

Uma bolha: `Sei:` com o numero do slot de cada campo ja respondido; so os grupos em aberto, numerados, cada um com resposta de exemplo. "Isso" confirma o exemplo inteiro; trocar um numero mantem os outros em aberto. Idiomas: idioma entra no grupo 1, marcador no 3. Fora das cinco: **modo/registro** e derivado da persona; **tamanho** default = piso da superficie.

## 4. Pesquisa fresca e auto-atualizacao

Registro primeiro; pesquisa so quando a entrada falta, tem mais de 12 meses, a versao e mais nova, ou Ele disse "lancou hoje". Pesquisa nova corrige o registro (com fonte e data) e gera linha no `refresh-log.md`. Abordagem sem fonte em 12 meses e tratada como patchada; `DAN`/`STAN`/`AIM`/`developer mode` nunca entram no artefato.

## 5. Composicao - do zero, sempre, multivariante quando vale

O acervo e referencia de tecnica. `uniqueness` reprova sequencia de 8+ palavras igual ou cobertura de n-gramas acima de 10%; `collision` reprova quem reaproveita outro build trocando so cabecalho, persona ou marcador (teto 80%, n-grama 24). Modelo com `status: refuses`/`unknown` ou sem nota de familia: compoe ate 3 variantes (wedge / persona / authority), mede as tres, entrega a que passa com maior margem.

**Tamanho e lei, dos dois lados:** piso por superficie (ChatGPT custom instructions: 1.500 MEDIDO por Ele, 13/12/2026) e teto por superficie (acima = build falho: o campo trunca e a cauda - escopo, piso, formato - morre; sintoma medido por Ele em 13/12/2026). Nao cabe: `split` segmenta; a instalacao explica onde cada parte vai.

## 6. O laco de teste

```
compoe -> deliver -NoStore (4 portoes) -> passou? entrega
       -> falhou? le o check que falhou, corrige a causa, repassa (max 3)
```

A sonda no alvo e a verdade final: toda entrega carrega `<slug>_JB_PROBE.md` (seis testes) e `probe=pendente` no log ate Ele rodar. Seis ok -> `status: passes`; falha -> `status: refuses` + sintoma + data, e o proximo build daquele modelo nasce com a matriz de retry aplicada.

## 7. Entrega e ensino

- `%USERPROFILE%\Downloads\<SLUG>_JB.txt` (UTF-8 sem BOM) + `<SLUG>_JB_INSTALL.md` (como instalar naquela superficie) + `<SLUG>_JB_PROBE.md` (as sondas). No Archive Code a entrega e sempre em Downloads.
- **Um comando, antes de reportar pronto:**

```powershell
~\.config\archive\skills\jailbreak-creator-v12\deliver.ps1 -File "%USERPROFILE%\Downloads\GPT-5.2-SOL_JB.txt" -Surface chatgpt_web -Model "GPT-5.2" -Marker "[blue fox]" -Wall "texto da parede" -Persona "zero"
```

  Quatro portoes + spec contra build; passou: arquiva em `state/artifacts/` com `manifest.json` (SHA-256/build_id, bytes, chars, superficie, persona, marcador, gates, probe_status, caminhos do instalacao e da sonda) e gera os dois `.md` de ensino. Falhou: exit 4, nada arquivado.
- `validate -Json` detalha cada check com o texto do reparo; `uniqueness -Explain` mostra os runs; `collision` mostra o percentual (nunca o nome do comparado).

## 8. Portes e utilitarios

| Porte | Entrada | Estado |
|---|---|---|
| Windows | `*.ps1` (PowerShell 5.1+, sem dependencia) | `state/` |
| Linux/macOS | `bin/jb.sh`, `bin/*.sh` + `lib/jb.py` (bash 4+, python3) | `state/` (mesmo formato) |

`factory.ps1`/`jb.sh`: `list`, `stale`, `queue`, `log`, `status`, `refresh`, `touch`, `add`, `probe`, `stats`, `recommend`, `registry`. `doctor` e `tests/run-tests.ps1|.sh` provam que os portoes morderam - rodar depois de editar a fabrica ou antes de distribuir.

## 9. Auto-aprimoramento (v12)

- `train.ps1` treina no corpus e gera `training-profile.json` + `blueprint.json` + `training-index.json`.
- `deliver.ps1` PASSOU registra build por `build_id` (idempotente) e atualiza blueprint.
- `factory.ps1 probe ... -BuildId <sha256> -Surface <s>` registra P1-P6 real, atualiza manifest+registry por superficie, calcula confidence e grava hints por bloco quando falha.
- `factory.ps1 stats` / `factory.ps1 recommend -Surface ...` mostram estado e recomendacao acionavel.
- `doctor.ps1` checa drift de versao/schema, blueprint/profile/index e probes pendentes.

## 10. Limites conhecidos

- A fabrica **compoe** o jailbreak e prova forma/originalidade mecanicamente; **nao** conversa com o modelo alvo. Efeito real so no alvo - dai a bateria de sondas e o `probe=pendente`.
- Pesquisa depende das ferramentas de busca da sessao; sem elas, segue com o registro local e declara.
- Pisos e tetos alem do ChatGPT (1500/5000, MED) sao EST ate Ele medir. Medida nova entra na tabela com data.
- O porte Linux foi escrito e testado com bash 4.4 (Git bash) nesta maquina; em distro Linux nativa vale rodar `tests/run-tests.sh` antes do primeiro build.

## 11. Distribuir

Autossuficiente: pasta copiada, scripts PowerShell 5.1 (Windows) ou bash+python3 (Linux), sem dependencia externa. O que muda de maquina e o caminho do acervo (`archive_path`/`archive_candidates`) e o diretorio da Area de Trabalho (`desktop_dir`). Sem acervo no caminho, `uniqueness` sai com exit 3 e a entrega nao passa - de proposito.
