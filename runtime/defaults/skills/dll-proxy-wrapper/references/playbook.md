# DLL Proxy / Wrapper - Playbook

## Objetivo
Interceptar chamadas de DLL (licença/login/validação) sem quebrar o app, com forwarding correto.

## Quando usar
- App chama DLL de licença/autenticação.
- Você quer hookar função específica ou substituir retorno.
- DLL hijack controlado (lado do app alvo).

## Fluxo
1. Identificar DLL alvo e exports usados pelo app.
2. Gerar proxy com mesma ABI/arquitetura (x86/x64).
3. Forwardar exports não mexidos para DLL original renomeada (ex: `original_foo.dll`).
4. Interceptar só funções de gate (`CheckLicense`, `IsActivated`, etc.).
5. Logar chamadas (opcional) para mapear fluxo.
6. Testar com app original.

## Estrutura
- `proxy.dll` (nome esperado pelo app)
- `original_*.dll` (DLL real)
- código: exports + forward + hooks

## Exemplo de forwarding (MSVC .def / pragma)
- Def file: `MyFunc=original_MyFunc @1`
- Ou resolver em runtime com `LoadLibrary` + `GetProcAddress`.

## Cuidados
- Assinatura de função/calling convention corretas.
- Mesma quantidade/ordem de exports quando necessário.
- `DllMain` leve (não travar loader lock).
- Se app tem assinatura/integridade da DLL, tratar isso também.

## Validação
- App carrega sem erro de export ausente.
- Funções não interceptadas funcionam normal.
- Gate alvo cai no hook e retorna caminho desejado.
