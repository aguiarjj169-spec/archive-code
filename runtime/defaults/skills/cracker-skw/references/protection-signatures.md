# Protection Signatures / Fingerprints (CRACKER SKW)

Usar como guia de identificacao. Confirmar com evidencia (sections, imports, strings, entropy, runtime, arquivos).

## Packers / Protectors nativos

| Protecao | Sinais comuns | Confirmacao rapida |
|---|---|---|
| VMProtect (VMP) | `.vmp0/.vmp1/.vmp2`, poucos imports, entrypoint "estranho", handlers VM, entropy alta | strings/sections + xrefs para handlers virtuais; runtime trace |
| Themida / WinLicense | `.themida`, `.winlice`, anti-debug/VM pesado, drivers, virtualizacao | sections + comportamento anti-debug; dump em OEP real |
| ASProtect | stub de unpack, recursos comprimidos, API redirection | breakpoint em VirtualAlloc/WriteProcessMemory/OEP |
| Enigma Protector | sections/overlay Enigma, licenciamento/registro embutido, checks HWID | strings/sections + analise de rotina de registro |
| Obsidium | sections/strings Obsidium, anti-debug, licenca integrada | fingerprint por sections/imports |
| Armadillo | nanomites (antigo), protection DLL, certificado | imports/strings + comportamento |
| Safengine / Shielden | seções custom, VM/anti-debug | sections/entropy + runtime |
| UPX (packer simples) | `UPX0/UPX1`, unpack facil | `upx -t` / sections |
| MPRESS / ASPack / Petite | sections caracteristicas, compressor | DIE/sections/entropy |

## Protecoes .NET / managed
| Protecao | Sinais | Acao |
|---|---|---|
| ConfuserEx | nomes ofuscados, control flow, anti-tamper | de4dot/deobfuscator especifico |
| .NET Reactor | metadata/cflow/string encryption | dump + deobfuscate |
| Eazfuscator / SmartAssembly | strings/resources cifrados | de4dot/plugins |

## Jogos / apps modernos
| Protecao | Sinais | Acao |
|---|---|---|
| Denuvo | steamstub + triggers, licenciamento online/entitlements | mapear checks locais/remotos; nao assumir bypass local |
| SteamStub/DRM | `.bind`, steam_api | identificar wrapper vs protecao real |
| Arxan / custom anti-tamper | guards, checksums, integrity checks | mapear guards e patch/hook por cobertura |
| Electron/JS | `app.asar`, bundles | extrair ASAR, analisar JS, repack |

## Mobile / scripts
| Protecao | Sinais | Acao |
|---|---|---|
| Android packers | classes stub, lib nativa, dex cifrado | frida dump + jadx/apktool |
| iOS obfuscation | objc/swift stripped/encrypted | class-dump/frida/runtime trace |
| JS obfuscator | strings array, control flow flattening | deobfuscate AST/runtime hooks |

## Heuristicas gerais
- **Entropy alta** (>7.0 em sections): packer/criptado.
- **Poucos imports** (LoadLibrary/GetProcAddress apenas): IAT escondida/packer.
- **Sections anormais**: nomes estranhos, RWX, tamanho virtual != raw.
- **Anti-debug APIs**: IsDebuggerPresent, NtQueryInformationProcess, CheckRemoteDebuggerPresent, timing.
- **Syscalls diretas / VM handlers**: comum em VMP/Themida.
- **Strings de licenca** perto de xrefs: bom ponto para gate local.

## Evidencia minima de identificacao
- Nome da protecao (ou "desconhecida/custom")
- Evidencia (section/import/string/comportamento)
- Confianca: alta/media/baixa
- Impacto no crack: unpack necessario? virtualizado? anti-debug? integrity?
