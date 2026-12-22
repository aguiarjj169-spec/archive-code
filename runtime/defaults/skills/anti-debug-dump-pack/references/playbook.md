# Anti-Debug / Anti-Dump / Unpack - Playbook

## Objetivo
Passar por proteção anti-debug/anti-dump, chegar no código real, dumpar e reconstruir o binário para crack/RE.

## Fluxo rápido
1. **Confirmar alvo**: hash/build/arch (x86/x64), packer/protetor, sintoma (crash ao anexar, saída, tela preta).
2. **Escolher ambiente**: VM snapshot + debugger (x64dbg/x32dbg/WinDbg) + Scylla/x64dbg plugins conforme caso.
3. **Quebrar anti-debug (mínimo necessário)**:
   - PEB: BeingDebugged, NtGlobalFlag, HeapFlags/ForceFlags.
   - APIs: IsDebuggerPresent, CheckRemoteDebuggerPresent, NtQueryInformationProcess (0x7/0x1f/0x1e), NtSetInformationThread (0x11), OutputDebugString, GetTickCount/QueryPerformanceCounter (timing).
   - Traps: int2d/int3/icebp, SEH, TLS callbacks, CloseHandle invalid.
   - Hardware BP detection: DR0-DR7/context checks.
4. **Anti-dump/integridade**:
   - CRC/self-check de seções; páginas apagadas; IAT redirecionada; header apagado; nanomites.
   - Stolen code/OEP ofuscado; unpack em estágios.
5. **Achar OEP/dump point**:
   - Break em VirtualProtect/VirtualAlloc/WriteProcessMemory/NtProtectVirtualMemory.
   - Trace curto por camadas; parar no salto para seção original / código "limpo".
   - Confirmar OEP por strings/imports reais e stack coerente.
6. **Dump + rebuild**:
   - Dump memória (Scylla/OllyDumpEx/plugin equivalente).
   - Rebuild IAT (auto + manual para thunks quebrados).
   - Fixar OEP, relocations se necessário, alinhar seções.
7. **Validar**: binário dumpado abre? navega? chega no gate de licença? sem crash?

## Comandos/checagens úteis
- Hash: `certutil -hashfile "alvo.exe" SHA256`
- Strings rápidas: MCP `analise_re` / `fingerprint_protecao`
- Seções/entropy: olhar `.text` entropy baixa pós-unpack; packers costumam entropy alta.

## Evidência mínima
- Proteção detectada + como detectou.
- Anti-debug que disparou (API/flag/timing).
- OEP (RVA/VA) e método.
- Dump funcional (sim/não) e o que foi reconstruído.

## Armadilhas
- Não gastar vida patchando bytecode VM; ache boundary/OEP.
- Não rodar trace infinito (trava PC): janela curta.
- Se houver nanomites/stolen code, dump cru não basta -> reconstruir.
