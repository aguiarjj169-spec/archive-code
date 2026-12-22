# Failure Map Template (handoff para crack-anything)

Use este template como saida principal do `vuln-hunter`.

```text
alvo: <nome> <versao/build>
hash_sha256: <hash>
tipo: <programa|jogo|dll|installer|mobile|electron|web|servico|driver|outro>
objetivo_do_crack: <o que destravar/crackear>
superficie_mapeada:
 - <arquivo/modulo/endpoint/fluxo>
cobertura:
 analisado: <...>
 nao_analisado: <...>
 confianca: <alta|media|baixa>

falhas:
 - id: F001
    status: <confirmada|hipotese>
    tipo: <licenca|trial|login|integridade|anti-debug|anti-tamper|protocolo|logica|memoria|ui|nag|feature-flag|outro>
    severidade_para_crack: <alta|media|baixa>
    local: <fileoff/VA/RVA/funcao/simbolo/script/endpoint/regkey/arquivo>
    bytes_originais: <se aplicavel>
    evidencia: <xref/string/comportamento/log/trace/request>
    gatilho: <como dispara>
    impacto: <o que bloqueia>
    contornavel: <sim|parcial|nao|depende-servidor>
    rota_sugerida: <patch|hook|proxy-dll|repack|keygen|forged-input|bypass-protocolo|patch-data|outro>
    dependencias: <integridade/servidor/outros gates>
    nota: <riscos>

redundancias:
 - <gate repetido em outros pontos>

ordem_recomendada:
 1. <F00x - motivo>
 2. <F00y - motivo>

melhor_caminho_para_crack_anything: <1 paragrafo objetivo>
validacao_minima_pos_crack:
 - <gate passa>
 - <feature downstream funciona>
 - <restart/save/load/rede conforme caso>
```

## Criterio
- "Todas as falhas" = todas as falhas/gates/barreiras encontradas no escopo analisado.
- Se o escopo nao cobriu tudo, declarar explicitamente em `cobertura.nao_analisado`.
- Nao omitir gate redundante.
- Nao inventar endereco/bytes.
