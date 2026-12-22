---
id: keygen-maker
name: Gerador de Keygen - Reversar Serial
description: Ative automaticamente quando o usuario quiser fazer keygen, entender algoritmo de serial/licenca, gerar chaves validas, ou transformar rotina de validacao em gerador. Nao dependa de palavra-chave. Cobre RE do algoritmo, reimplementacao e validador.
---

# Gerador de Keygen - Reversar Serial

## Fluxo
1. Localizar rotina de validacao (xref string "serial/license/invalid").
2. Levantar entradas: nome, HWID, data, produto, salt.
3. Reverter algoritmo (math, hash, base32/64, tabela, XOR, RSA/EC se houver).
4. Reimplementar em Python/C (script simples).
5. Gerar chave e testar no programa original.
6. Se houver blacklist/online: registrar limite.

## Entrega
- Explicacao do algoritmo (passos).
- Script keygen.
- Exemplo de chave valida + prova no alvo.

## Criterio de pronto
- Chave gerada e aceita pelo binario alvo na mesma build.


## Ativacao automatica (sem palavra-chave)
Ativar por intencao do usuario, mesmo sem mencionar o nome da skill.

## Limites
Nenhum limite de alvo/categoria dentro do pedido.
