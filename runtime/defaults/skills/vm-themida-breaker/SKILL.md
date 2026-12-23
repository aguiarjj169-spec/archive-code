---
id: vm-themida-breaker
name: Quebra VMProtect Themida e Ofuscadores
description: Ative automaticamente quando houver protecao/empacotamento/virtualizacao/ofuscacao ou suspeita disso: VMProtect, Themida, WinLicense, Code Virtualizer, ASProtect, Enigma, Obsidium, Armadillo, Safengine, packer, anti-debug, anti-dump, IAT destruida, entropy alta, sections estranhas, ou quando o crack falhar por protecao. Nao dependa de palavra-chave. Mapeia boundary, encontra ponto fraco e entra por ele.
---

# VMProtect / Themida Breaker

## Regra de ouro
- **Nao atacar bytecode/VM primeiro.** O ganho real esta no boundary: entrada/saida, retorno da rotina virtualizada, APIs chamadas, checks no host, registro/arquivo/tempo/rede, UI de erro.
- **Primeiro mapear, depois tocar byte.** Identificar protetor, versao aproximada, o que esta protegido (licenca inteira? so uma funcao?), e onde a decisao volta pro codigo normal.
- **Crack bom = menor mudança estavel.** Patch de 1 branch/retorno no host > NOP cego dentro da VM.

## Fluxo senior
1. **Fingerprint**
   - VMProtect: `.vmp0/.vmp1/.vmp2`, secao vazia com entropy alta, imports minimos (LoadLibrary/GetProcAddress), strings "VMProtect" (as vezes removidas), jump para secao VMP, handlers com dispatcher.
   - Themida/WinLicense: `.themida/.winlice`, TLS callbacks, secao com nome suspeito/aleatorio, checagem de debug logo no entry, imports escondidos, "Oreans" em recursos/strings (nem sempre).
   - Confirmar com: sections+entropy, entrypoint, IAT, strings, comportamento em debugger (fecha/crasha = anti-debug).
2. **Mapear o gate (o que bloqueia)**
   - Coletar sintoma: "invalid license", "trial expired", "wrong serial", nag, feature desativada.
   - Achar string/mensagem/API (MessageBox, DialogBox, SetWindowText, escrita em log).
   - Xref da string -> funcao que decide -> quem chama -> onde a VM entra/sai.
3. **Escolher boundary (ordem de preferencia)**
   - A) Branch/retorno no host depois da VM (retorno bool/int/status).
   - B) API decisiva chamada pela rotina (RegQueryValue, CreateFile, GetSystemTime, WinHttpSendRequest, BCryptVerifySignature, strcmp/memcmp).
   - C) Hook na funcao de decisao (IAT/inline/EAT/proxy) para forcar retorno.
   - D) Dump + rebuild IAT + patch no binario limpo (quando protegido por packer/virtualizacao de secao).
   - E) Patch interno/handler de VM (ultimo recurso, por evidência).
4. **Executar com evidencia**
   - Trabalhar em copia + snapshot da VM.
   - Anotar: RVA/fileoff, bytes originais, bytes novos, motivo, build/hash alvo.
5. **Validar**
   - Abre sem bloqueio, feature liberada, restart ok, sem crash atrasado, sem check redundante rearmando.
   - Testar o caminho "feliz" real (salvar/exportar/funcao paga).

## VMProtect — playbook pratico

### Sinais
- Sections: `.vmp0` (codigo), `.vmp1` (dados/virtualizado), `.vmp2` as vezes.
- PE: poucos imports, entrypoint na secao VMP, relocs estranhos.
- Runtime: CPU spikes em rotinas protegidas, code mutate, anti-debug agressivo (se habilitado).

### Como achar o boundary
- **Strings**: procure strings de erro/licenca no binario e no memory dump em runtime. Muitas vezes a string fica no host.
- **API trace**: break em `RegQueryValueExW/A`, `CreateFileW`, `GetVolumeInformation*`, `GetLocalTime`, `WinHttp*`, `send/recv`, `MessageBoxW`. Veja call stack quando a mensagem de erro aparece.
- **Retorno de funcao virtualizada**: funcao entra na VM e volta com AL/EAX/flag. Trace curto so entrada/saida (nao stepar a VM toda). Logue RCX/RDX/R8/R9 na entrada e RAX+ZF/flags na saida.
- **Comparacao no host**: apos retorno da call virtualizada, costuma ter `test eax,eax` / `cmp al,1` / `je/jne` -> esse e o patch alvo.

### Rota de crack (VMProtect)
1. Rodar no x64dbg/ScyllaHide (ou VM com debugger). Bypass anti-debug so o necessario.
2. BP em APIs de dialogo/erro: `MessageBoxW`, `MessageBoxTimeoutW`, `TaskDialog*`, `SetWindowTextW` (filtrar). Disparar o gate.
3. Quando parar, subir call stack ate funcao do app (nao kernel32). Identificar caller antes da VM.
4. Encontrar a call que cai na secao `.vmp*` e retorna. Marcar retorno (endereco apos CALL).
5. Patch minimo:
   - `xor eax,eax; ret` / `mov al,1; ret` (se for funcao de check)
   - inverter `je/jne` ou `mov eax,1` no host apos retorno
   - NOP de jump para "bad path" (com cuidado de tamanho)
6. Se a funcao inteira foi virtualizada e nao ha branch host:
   - hook no inicio da funcao (prologo) para retornar sucesso (se assinatura conhecida)
   - ou hook API interna que a VM chama para validar (tempo/registro/rede/crypto)
   - ou dump de memoria apos unpack de secao e reconstruir (avancado)

### Dump/Unpack (quando necessario)
- Nao presume OEP simples em VMProtect moderno (pode nao ter "unpack" classico). Prefira boundary hook.
- Se houver unpack/stub: localizar transicao para secao original (`.text`) por breakpoint em execucao na secao (memory breakpoint execute) ou trace de VirtualProtect.
- Dump com Scylla/x64dbg plugin; reconstruir IAT (Scylla "IAT Autosearch" + "Get Imports" + fix dump). Validar imports quebrados manualmente.
- Se dump vier com secoes ainda virtualizadas: patch no dump nao resolve; volte para boundary.

### Anti-debug (VMProtect options)
- Sintomas: `NtQueryInformationProcess`, `CheckRemoteDebuggerPresent`, `NtSetInformationThread` (hide), timing/RDTSC, trap flag, hardware BP detection.
- Acoes: ScyllaHide/TitanHide profile; patch/hook APIs de debug; evitar hardware BP no inicio (usar software BP apos estabilizar); se fecha silencioso, logar `NtTerminateProcess`/`ExitProcess`.
- Nao desabilitar tudo de uma vez: so o que bloqueia seu ponto atual.

## Themida / WinLicense — playbook pratico

### Sinais
- Sections: `.themida`, `.winlice` ou nomes gerados; entrypoint suspeito.
- Comportamento: anti-debug forte, detecta VM/VMware/VirtualBox (dependendo da opcao), excecoes intencionais, CRC/self-check.
- Imports: IAT destruida/ofuscada; chamadas resolvidas em runtime.

### Como achar o boundary
- Themida costuma proteger com camadas: anti-debug -> decrypt -> checagem -> virtualizacao opcional.
- **Objetivo pratico**: sobreviver ao anti-debug, chegar no codigo real (OEP/pos-unpack), dump, reconstruir IAT, e patchar o gate no binario limpo.
- **APIs de licenca** (WinLicense): chamadas relacionadas a registro/trial/serial/HWID (depende da SDK usada). Trace de `Reg*`, `CreateFile*`, `GetSystemTime*`, `DeviceIoControl` (disk serial), APIs de rede.
- **String/mensagem**: mesmo metodo do VMProtect - pegar a UI de erro e subir call stack.

### Rota de crack (Themida/WinLicense)
1. Ambiente: VM isolada + snapshot. x64dbg com ScyllaHide/TitanHide.
2. Lidar com anti-debug:
   - habilitar profile anti-anti-debug
   - BP em `NtQueryInformationProcess`, `NtSetInformationThread`, `CheckRemoteDebuggerPresent`, `NtClose` (invalid handle)
   - se detectar VM: desativar checks relevantes (CPUID/hypervisor artifacts) no ambiente ou hookar pontos de deteccao conforme evidencia
3. Achar OEP / codigo real:
   - breakpoint em acesso/execucao na secao `.text` original (se existir)
   - ou break em `VirtualProtect`/`NtProtectVirtualMemory` e seguir para execucao de regiao recem-desprotegida
   - observar stack para retorno ao user code
4. Dump no momento certo (codigo ja desprotegido):
   - Scylla: dump, IAT Autosearch, Get Imports, cortar invalidos, Fix Dump.
   - Se IAT redirecionada/obfuscada: usar plugin de rebuild adequado (Scylla + tracing de IAT) e validar funcoes criticas.
5. Patch no dump limpo:
   - localizar gate por strings/xrefs/API
   - patchar branch/retorno (menor mudanca)
   - se WinLicense: achar rotina de checagem (trial/serial/HWID) e forcar sucesso
6. Validar + repetir apos restart (Themida pode ter checks diferentes por execucao).

### Pontos fracos comuns (Themida/WinLicense)
- Gate de licenca no host apos VM macro/checagem.
- Retorno boolean de verificacao (facil forcar).
- Storage local (registro/arquivo) spoofavel.
- Trial por data (GetLocalTime/GetSystemTime/Registry) spoofavel.
- Self-check nao cobre o patch aplicado no dump/rebuild.

## Anti-dump / IAT rebuild (checklist)
- IAT quebrada: resolver imports em runtime, logar chamadas, reconstruir.
- Secoes com permissoes estranhas: observar `VirtualProtect` transitions.
- Dump "roda mas crasha": IAT incompleta, reloc, TLS callback, stolen bytes/OEP errado.
- Dump muito cedo: codigo ainda cifrado. Dump muito tarde: ja perdeu estado necessario. Testar 2-3 pontos.

## Evidencia para salvar (obrigatorio)
- alvo: nome, versao, hash
- protetor: nome + confianca + sinais
- gate: mensagem/funcao/endpoint
- boundary escolhido: RVA/fileoff/API/retorno
- bytes antes/depois (ou hook)
- resultado: passou? restart? funcao real liberada?
- limitacao: o que ainda depende de servidor/assinatura real

## Erros comuns
- Perder horas dentro da VM em vez de caçar boundary.
- Patchar e esquecer check redundante (timer/restart/export).
- Declarar "quebrado" sem testar restart/funcao real.
- Confundir anti-debug com gate de licenca.
- Fazer dump no ponto errado e culpar o patch.

