# Keygen / Serial Analysis - Playbook

## Objetivo
Entender algoritmo de serial/licença e gerar chave válida (ou validador equivalente).

## Fluxo
1. Capturar input: serial, nome, HWID, email, data, versão.
2. Localizar rotina de validação:
   - strings "invalid key/license"
   - xrefs -> função de decisão
3. Levantar algoritmo:
   - charset/base32/base64/hex
   - checksum (CRC/Adler/custom)
   - transformações (xor/rol/ror/add/mul/sub)
   - crypto real (RSA/ECDSA/AES) vs custom
4. Classificar:
   - **Keygen viável**: algoritmo reversível/replicável sem chave privada secreta.
   - **Patch/hook melhor**: assinatura assimétrica com chave privada ausente.
5. Implementar keygen (Python/C/etc) com vetores.
6. Validar com várias entradas/versões.

## Saída obrigatória
- Formato da chave
- Restrições (tamanho, charset, blocos)
- Algoritmo passo-a-passo
- Implementação do gerador
- Vetores de teste

## Heurísticas
- Se comparar string direta: patch trivial / gerador trivial.
- Se usa RSA/ECDSA verify com pubkey embutida: keygen real inviável -> patch verificador.
- Se usa HWID: incluir HWID no gerador.
