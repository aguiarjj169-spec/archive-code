---
id: dll-login-modification
name: dll-login-modification
description: Modifying DLL login flows: proxy DLLs (export forwarding, original-name hijack in lab), IAT/EAT hooking of login/license DLLs, replacing a vendor auth DLL with a compatible stub implementation, authenticode/signature side effects, load-order and side-by-side notes, crash-safe rollback. Trigger on DLL login, proxy dll, export forwarding, IAT hook login, replace auth dll, side-by-side dll.
---

# DLL Login Modification

## Goal

Intervene at the DLL boundary of a login/license flow — the point where the host executable's questions ("is this license valid, when does it expire, which features are unlocked") become calls into a vendor auth DLL — with the smallest, reversible, fully recorded change: a proxy DLL that forwards untouched exports to the original and implements only the hooked ones, an IAT/EAT hook inside the lab process, or a compatible stub that replaces the vendor DLL wholesale. The deliverable is not "the login prompt went away" but a procedure another analyst can apply to a fresh copy and roll back from, crash-safely, with every side effect named: export-surface compatibility, calling-convention and struct-layout agreement, the Authenticode/signature consequences of an unsigned or differently-signed module at that path, load-order facts (search path, side-by-side activation, delay-load), and the downstream consumers of the values the DLL returns. Reuses the hash-first identity card and VA/RVA/file-offset triples of `reverse-engineering`, the decision record and rejected-intervention ranking of `cracking-workflow`, live resolution and census-first placement of `frida-instrumentation`, and the per-build record admission rule of `rea-integration`. No DLL is modified, proxied, or replaced before the host and the original DLL are both hashed and the export/IAT surface is enumerated from bytes.

## Reference repositories/tools

Only references already in the source skills or canonical vendor documentation.

- `reverse-engineering` — hash-first identity card for host *and* DLL (SHA-256, architecture, image base, entry RVA), PE import/export/delay-load directory reading via the section table, Ghidra/x64dbg static and dynamic method, headless reproducibility
- `cracking-workflow` — classify-before-touching, decision records with consumed inputs and downstream readers, intervention ranking by blast radius (patch < hook < data < reimplement, adjusted for coverage), procedure-as-record with original-bytes assertion
- `frida-instrumentation` — census before hooking, live export resolution, structured `send({fn, args, ret})` logging at the DLL boundary to recover signatures before writing any replacement; spawn vector when the login DLL loads at early init
- `rea-integration` — per-build records: export name → forwarded/implemented disposition, signature evidence, `verified:` date + host/DLL hash pair; two-anchor discipline adapted to two-method verification (dumpbin enumeration + live hook observation)
- Microsoft Learn — PE/COFF specification (export table, import descriptors, delay-load descriptors, forwarder strings, section characteristics); dynamic-linking and DLL search-order documentation (application directory, side-by-side assembly/activation-context manifests, KnownDLLs); Authenticode documentation and SignTool (`signtool verify`/`sign`) for signature side effects; `dumpbin`/`lib`/`link` (MSVC) documentation for export enumeration, `.def` files, and proxy builds
- Target-vendor SDK documentation for the auth DLL family — the documented export set, struct layouts, error codes, and versioning policy; every documented claim verified against the binary (the binary is the authority, per `cracking-workflow`)
- Python 3.12 stdlib (`hashlib`, `struct`) — PE export/IAT bench and hash-verified swap/rollback scripts

Deliberately absent: any injection-framework/loader product. Interventions are load-order facts, link-time `.def` forwarders, or in-process IAT/EAT facts — reproducible without a loader dependency.

## Prerequisites and environment matrix

DLL-boundary work stacks the RE identity discipline on two modules at once (host + DLL, each with its own hash and architecture — a 32/64 mismatch is the commonest silent failure), plus load-order facts that decide whether a placed proxy is even the module that loads. Pin all rows before building anything.

| Layer | Proxy DLL (forwarding) | Stub replacement (wholesale) | IAT/EAT hook (in-process, lab) | Side-by-side / SxS packaged host |
|---|---|---|---|---|
| Identity | Host + original DLL hashes, arch each; original renamed copy hashed separately (the forwarder target is a distinct file — hash it) | Same, plus vendor version resource values from the original (file/product version the host may check) | Host hash + live module list from the running lab process (which DLL path actually loaded) | Same, plus manifest contents: assemblyIdentity, dependentAssembly entries, activation-context applicability |
| Export surface | Full export enumeration (`dumpbin /exports` + PE bench): name/ordinal, forwarder string if any, `dumpbin /headers` characteristics | Same enumeration is the compatibility contract — every export the host imports must exist in the stub with matching ordinal/name/forwarding shape | Import enumeration of the host (`dumpbin /imports` for the target DLL): which names/thunks the host actually binds, incl. delay-load | Manifest may redirect the DLL name/version; enumeration must run on the *resolved* module, logged by path |
| Signatures | Authenticode state of host, original DLL, proxy path: who verifies (host self-check, catalog, installer), recorded before placing unsigned code | Same, plus the stub's expected signing status and the check site address if RE found one | N/A to disk state; hook script + host hash are the record | SxS package signature/catalog state recorded; a replaced payload invalidates package verification where checked |
| Load order | Search-order facts for the DLL name: app dir vs System32 vs PATH, KnownDLLs membership, delay-load vs static import, in the lab copy's actual layout | Same; side-by-side activation context may pin a specific version — a stub elsewhere never loads (recorded, not "fixed" by PATH tweaks) | N/A (module already loaded); hook install point relative to first call recorded (spawn-gated if login is early-init) | Activation context creation site (CreateActCtx-class) and manifest resource RVA recorded from RE notes |
| Rollback | Hash-verified atomic swap script; original bytes preserved under `original\`; rename-then-replace ordering recorded | Same, plus version-check gate: stub refuses to load for an unrecorded host/DLL hash pair (fail-closed stub) | Detach/restore discipline from Frida records; target alive-unhooked confirmed | Same atomic discipline per package file; partial package swaps are refused by the script's hash gate |

Two rows decide the session. **Export surface is the contract**: enumerated from both tables before writing code, re-verified with `dumpbin` after. **Signature state is a prerequisite**: a host/catalog verification site must be in the record before the build, with ranking adjusted (in-process hook instead of file replacement). Lab layout per `reverse-engineering`: `C:\lab\<host>-<hash8>\` — `original\` untouched host+DLL, `work\` copies tools load, `notes.md` header with both hashes and arch pair, `traces\` logs/snapshots.

## Workflow / playbook

1. **Freeze both binaries and hash.** Host and DLL copies to the lab root, SHA-256 each, snapshot `clean`. Record the pair — every later record cites both hashes, because a DLL finding is meaningless without the host build that binds it. Verify architecture agreement explicitly (`dumpbin /headers` Machine field of each).
2. **Classify the boundary.** Is login logic in the DLL (host calls `CheckLicense`, consumes struct/BOOL/error), split (DLL does crypto/transport, host decides), or nominal (DLL present, host ignores its verdict)? Trace one login call end-to-end (Ghidra call graph + x64dbg/Frida confirmation) before ranking interventions. Include the DLL's own protections: integrity self-hash, signature verification of itself, anti-debug — each with address (RE protection notes, observed vs bypassed kept distinct).
3. **Enumerate the export contract.** From bytes, not docs: DLL exports (name, ordinal, forwarder target if any) via `dumpbin /exports` cross-checked by the PE bench; host imports of that DLL via `dumpbin /imports`, including delay-load descriptors (a delay-loaded login DLL loads at first call, not at process start — placement and hook timing differ). The contract row per export: host binds it statically / delay-loads it / resolves it dynamically (`GetProcAddress` chain found in RE) — dynamically resolved names are part of the contract even though no import entry exists.
4. **Recover signatures at use sites.** For every export the intervention will touch: calling convention (per arch ABI), argument types and struct layouts at the call sites (field roles from reads/writes, confirmed dynamically), return-value semantics (BOOL, error enum, HRESULT-style, out-struct fill), and ownership rules (who frees returned buffers/strings). Frida census + structured hook logs at each export give live argument/return shapes; decompiler types are hypotheses until a trace confirms them. Guessed signatures in a stub are corruption deferred to the first downstream reader.
5. **Enumerate downstream consumers of returned values.** License/expiry/feature values are re-read at save/load, feature gates, and sometimes used as seeds/checksum inputs (`cracking-workflow` downstream rule). Every reader gets a record row. A stub that returns "valid, no expiry" while a downstream checksum consumes the license string produces a program that passes login and corrupts data — the intervention must supply values downstream accepts, or intervene at the consumption site, recorded explicitly.
6. **Map signature/load protections.** Authenticode verification sites in the host (WinVerifyTrust-class calls, catalog checks, SxS package verification), the DLL's self-integrity (hash of its own image at a site RE found), version checks (`GetFileVersionInfo` comparisons against expected vendor version), and loader facts: search order for the DLL name in the shipped layout, KnownDLLs membership, SxS activation context and any `dependentAssembly` pinning the DLL name/version. Each fact with its site RVA or its recorded negative ("no signature check found in exercised flows" + flows exercised).
7. **Rank interventions by blast radius and write the ranking.** Patch host binary at the decision site (smallest file change, brittle, trips host integrity if covered); in-process IAT/EAT hook (reversible, session-bound, no signature consequence); proxy DLL with selective forwarding (durable, needs export-complete build, signature consequence at that path); stub replacement (durable, largest surface to keep compatible, signature consequence maximal). Ranking names rejected options and the deciding fact (coverage, signature check, dynamic resolution, SxS pin). Per `cracking-workflow`: the ranking is institutional memory.
8. **Build the smallest artifact that satisfies the contract.**
   - *Proxy*: `.def` forwarding every untouched export to the renamed original (`ExportName=OrigDll.ExportName`), locally implemented bodies only for hooked exports. Forwarder strings are exact — a misspelled target fails resolution at load, loudly, in the loader snapshot (step 9), not silently.
   - *Stub*: implementations for the full export contract, version resource copied from the original's recorded values, fail-closed behaviour for unrecorded host/DLL hash pairs (return a documented error, never fabricate success for the wrong build).
   - *Hook*: IAT walk (import descriptors → thunks for the target DLL → `VirtualProtect`/swap/restore) or EAT patch (export address table entry) inside the lab process; install spawn-gated when login is early-init; detach restores bytes and confirms the target alive.
9. **Verify loading before exercising login.** Loader snapshot first: `dumpbin /dependents` on the host, the running process's loaded-module list from the live session (path + hash of the module at the DLL name — proving the proxy/stub is the module that loaded, not a lookalike elsewhere in the search order), and one clean start with untouched exports exercised (a forwarded call returning the original's value, logged). A proxy that never loads is a load-order finding, recorded with the actual loaded path — not a code bug to debug blind.
10. **Exercise login and downstream flows.** Login success/failure paths, expiry edge (values at boundary), offline path if the DLL owns it, save/load, second feature past the gate, restart with the intervention in place. Each flow named with result; a downstream failure returns work to step 5, not to more patching. Delayed self-checks (integrity re-verification at save/restart) are exercised deliberately — they are where DLL interventions usually die second.
11. **Record the procedure as crash-safe swap/rollback.** Placement script: assert host + original-DLL hashes, assert original bytes at the target path, write to a temp name in the same directory, flush, atomic rename over the target, verify new hash, print the derived-artifact hash. Rollback script: the exact inverse, hash-gated, refusing to run if the current file is neither the recorded original nor the recorded intervention artifact (a third state means something else changed the file — stop and look). Test rollback on the lab copy before the record is closed; an untested rollback is a hope, not a procedure.
12. **Close with the boundary record.** Host/DLL hash pair, export disposition table (forwarded / implemented / hooked, per export, with signature evidence), signature/load facts with sites, ranking with rejections, verification flows, swap + rollback script paths and their test results. Reproducible from notes on a fresh copy, including the failure mode of each rejected option where observed.

## Worked example 1 — proxy DLL with selective forwarding, hash-gated placement

Scenario (illustrative names/hashes): host `App.exe` imports `VendorAuth.dll` statically; exports (enumerated, `dumpbin /exports` + bench agree): `CheckLicense`, `GetExpiry`, `GetFeatureMask`, `FreeAuthBuffer`, `AuthVersion` (ordinal 5). Frida census + hook logs at the three value exports recovered signatures: `CheckLicense(const char* key)->BOOL`, `GetExpiry()->uint64 unix`, `GetFeatureMask()->uint32`, struct-free; `FreeAuthBuffer(void*)` ownership: caller frees via this export. Downstream readers: feature mask consumed at two gates and as a save-file checksum seed (step 5) — so the proxy returns a *consistent* value set (mask + expiry + a license string the checksum accepts, recovered shape from the save path), not a bare BOOL flip. Signature check: none found in host over exercised flows (recorded with flows; host itself unsigned in this build). Ranking: patch REJECTED (host page covered by self-hash at RVA found by RE; also brittle); IAT hook viable but session-bound; **proxy CHOSEN** (durable, contract is five exports, no signature gate).

Original preserved as `VendorAuthOrig.dll` (hash recorded); proxy `.def` forwards everything except the implemented surface (license-string-free exports forwarded by name; `CheckLicense`/`GetExpiry`/`GetFeatureMask` implemented locally with the recovered signatures):

```def
; VendorAuth.def — proxy build. Forwarded exports keep the original's behaviour byte-for-byte.
LIBRARY "VendorAuth"
EXPORTS
    CheckLicense
    GetExpiry
    GetFeatureMask
    FreeAuthBuffer = VendorAuthOrig.FreeAuthBuffer
    AuthVersion    = VendorAuthOrig.AuthVersion
```

```cpp
// proxy.cpp — MSVC x64. Signatures recovered at use sites + live hook logs (record cites both).
#include <cstdint>
#include <cstring>
// Consistent value set: mask must match the save-checksum seed the host derives (step 5 record).
extern "C" __declspec(dllexport) int CheckLicense(const char* /*key*/) { return 1; }
extern "C" __declspec(dllexport) uint64_t GetExpiry() { return 4102444800ULL; } // 2100-01-01 UTC, recorded value
extern "C" __declspec(dllexport) uint32_t GetFeatureMask() { return 0xFFFFFFFFu; }
```

Build (pinned toolset version recorded in notes):

```powershell
cl /LD /O2 /MD proxy.cpp VendorAuth.def /Fe:VendorAuth.dll
dumpbin /exports VendorAuth.dll        # contract check: 5 exports, 2 forwarders present
dumpbin /dependents VendorAuth.dll     # must list VendorAuthOrig.dll (forwarder target is a dependency at load)
```

Crash-safe placement (temp-file + atomic rename; hash gates before and after; rollback is the inverse and refuses unknown third states):

```powershell
# place_proxy.ps1 — asserts recorded hashes, swaps atomically, verifies; fails closed.
$ErrorActionPreference = 'Stop'
function Sha($p) { (Get-FileHash -Algorithm SHA256 -LiteralPath $p).Hash.ToLower() }
$hostHash = '<recorded host sha256>'; $origHash = '<recorded VendorAuthOrig.dll sha256>'
$proxyHash = '<recorded built proxy sha256>'
if ((Sha '.\App.exe') -ne $hostHash) { throw "REFUSED: host hash mismatch" }
if ((Sha '.\VendorAuthOrig.dll') -ne $origHash) { throw "REFUSED: original DLL hash mismatch" }
Move-Item '.\VendorAuth.dll' '.\VendorAuth.proxy.tmp' -Force
Copy-Item '.\build\VendorAuth.dll' '.\VendorAuth.proxy.tmp'
if ((Sha '.\VendorAuth.proxy.tmp') -ne $proxyHash) { throw "REFUSED: proxy hash mismatch" }
Move-Item '.\VendorAuth.proxy.tmp' '.\VendorAuth.dll' -Force   # same-volume rename: atomic
if ((Sha '.\VendorAuth.dll') -ne $proxyHash) { throw "RESULT: placement verification FAILED" }
Write-Output "RESULT: placed; rollback = restore VendorAuthOrig.dll over VendorAuth.dll (hash-gated inverse script)"
```

Verification exercised: loader snapshot shows `VendorAuth.dll` at the app-dir path with the proxy hash (not System32's) and `VendorAuthOrig.dll` loaded beneath it; forwarded `AuthVersion` returns the original's recorded string; login passes; save → reopen checksum valid (consistent-value-set requirement, caught in testing exactly as step 5 predicts); restart with proxy in place passes; rollback script applied → host hash-pair restored, login behaves as stock, re-placement reproduced from notes.

## Worked example 2 — IAT hook of the login DLL in a signed host, and why file replacement loses

Scenario: host is Authenticode-signed (recorded) and RE located a `WinVerifyTrust`-class verification of `VendorAuth.dll` at host RVA `0x4A10`, failure destination = refuse-to-load prompt. Ranking changes: proxy/stub placement trips the signature site (unsigned module at the vendor path) — the deciding fact, recorded. **IAT hook CHOSEN** (no file changes, signature state untouched, session-bound by design). Census (Frida) proved `CheckLicense` narrow and infrequent; spawn vector chosen because RE showed the DLL delay-loading at first login call — actually static-imported here, with the first call from early init, so spawn-gated install precedes resume.

IAT walk in the lab loader (x64 PE, import descriptors via the host's own section table; originals saved, `PAGE_READWRITE` window bracketed, restored after swap):

```cpp
// iat_hook.cpp — lab loader fragment. Walks the host IAT for VendorAuth.dll!CheckLicense.
// PE offsets derived from the host section table (Microsoft Learn PE spec), host-hash asserted by caller.
#include <windows.h>
#include <cstdint>
static void* origCheck = nullptr;
static int HookCheck(const char* /*key*/) { return 1; }  // signature per use-site record

bool HookIat(HMODULE host, const char* dllName, const char* procName) {
    auto* dos = (IMAGE_DOS_HEADER*)host;
    auto* nt  = (IMAGE_NT_HEADERS*)((BYTE*)host + dos->e_lfanew);
    auto& dir = nt->OptionalHeader.DataDirectory[IMAGE_DIRECTORY_ENTRY_IMPORT];
    auto* desc = (IMAGE_IMPORT_DESCRIPTOR*)((BYTE*)host + dir.VirtualAddress);
    for (; desc->Name; ++desc) {
        const char* name = (char*)host + desc->Name;
        if (_stricmp(name, dllName) != 0) continue;
        auto* thunk = (IMAGE_THUNK_DATA*)((BYTE*)host + desc->FirstThunk); // IAT (live addresses)
        auto* orig  = (IMAGE_THUNK_DATA*)((BYTE*)host + desc->OriginalFirstThunk);
        for (; orig->u1.AddressOfData; ++orig, ++thunk) {
            if (orig->u1.Ordinal & IMAGE_ORDINAL_FLAG) continue;              // by-name only here
            auto* ibn = (IMAGE_IMPORT_BY_NAME*)((BYTE*)host + orig->u1.AddressOfData);
            if (strcmp((char*)ibn->Name, procName) != 0) continue;
            DWORD old; VirtualProtect(&thunk->u1.Function, 8, PAGE_READWRITE, &old);
            origCheck = (void*)thunk->u1.Function;
            thunk->u1.Function = (ULONGLONG)&HookCheck;
            VirtualProtect(&thunk->u1.Function, 8, old, &old);
            return origCheck != nullptr;
        }
    }
    return false;
}
```

Honest edges: the walk assumes walkable descriptors (packed hosts route to RE first); delay-load imports need the separate delay-load walk (same swap discipline); per-call `GetProcAddress` re-resolution defeats IAT hooking — step-3 enumeration detects it before building, and ranking falls to proxy/inline hook, recorded. Verification: hook log shows enter/leave pairs with replaced returns, signature site silent, detach restores the thunk with target alive, fresh-copy reproduction from loader script + host hash. Negative half recorded with equal weight: proxy REJECTED at signature-site RVA with observed refuse-to-load of a lab-copy unsigned module.

## Anti-patterns and pitfalls

- **Guessing signatures from names.** `CheckLicense` returning BOOL vs error-code is decided at use sites and live traces. A stub with a wrong convention corrupts the stack or truncates a 64-bit return silently — the worst failure class here because login "works."
- **Forwarding by memory.** Export strings, ordinals, and forwarder targets come from enumeration (`dumpbin` + PE bench agreeing), never from vendor docs alone or a previous build's list. One missed export is a loader failure at first use, possibly deep in a feature.
- **Probing with the proxy before the loader snapshot.** If the placed module is not the loaded module (search order, SxS pin, KnownDLLs), every subsequent observation is about the original DLL. Prove loaded path + loaded hash first.
- **BOOL-only success.** Returned license strings/masks/expiries are consumed downstream (checksums, seeds, feature gates). Supply a consistent set or intervene at the consumption site; record which.
- **Ignoring the version resource.** Hosts that call `GetFileVersionInfo` on the auth DLL compare against expectations; a built proxy with no version resource (or `0.0.0.0`) fails checks that have nothing to do with exports. Copy recorded values or record the check's absence over exercised flows.
- **Non-atomic in-place overwrite.** Writing the target file in place can leave a torn module if the session dies mid-write, and a running host holding the original image makes in-place writes fail unpredictably. Temp-file + same-volume rename, always; rollback tested, always.
- **IAT hook without the census.** Hooking a hot export (per-call buffer free, string hash) melts the lab target; census first, hook the narrow login function, or move observation to the caller.
- **Forgetting dynamically resolved exports.** `GetProcAddress` chains/delay-loads bind names no import table lists; they are in the contract and the loader snapshot confirms coverage.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Host refuses to start / "invalid signature" after placement | Authenticode/catalog verification of the DLL path (site recorded in step 6) | Signature check is the deciding fact: switch to in-process hook (worked example 2) or make the check site the named task with consequence recorded |
| Proxy never appears in loaded-module list | Load order: SxS pin, KnownDLLs, different search location wins | Record actual loaded path; placement follows loader facts (app-dir/SxS), never PATH forcing as a substitute for understanding |
| Load failure: procedure entry point not found | Export contract mismatch (name/ordinal/forwarder typo) | Re-enumerate both tables; `dumpbin /exports` on host imports vs proxy exports; forwarder targets exact |
| Crash on first login call only | Signature/convention/struct mismatch in implemented export | Re-derive from use sites + live trace; check 64-bit return width and out-struct ownership (`FreeAuthBuffer` discipline) |
| Login passes, save corrupts or checksum fails | Downstream consumption of returned values (seed/string) | Consistent value set (step 5) or intervene at consumption site; exercise save/load in verification |
| Delay-loaded DLL hooks never fire | Hook installed after first call / wrong descriptor directory | Spawn-gated install, or delay-load descriptor walk; census timing recorded |
| Version check rejects stub | `GetFileVersionInfo` comparison vs expected vendor version | Copy recorded version resource values into the build; gate on the recorded host/DLL pair |
| Rollback refuses / forwarder loops | Third-state file, or renamed original missing/wrong hash at forwarder path | Refusal is correct: hash the unexpected file and stop; verify renamed original hash + target export in loader snapshot |

## Verification harness / checklist

- [ ] Host and DLL (and renamed-original copy, for proxies) SHA-256 recorded; arch pair verified; every record cites the hash pair.
- [ ] Boundary classified (DLL-decides / split / nominal) from a traced login call, with DLL self-protections listed by site.
- [ ] Export contract enumerated from bytes by two methods (`dumpbin` + PE bench agree): host binds statically / delay-loads / resolves dynamically, per export.
- [ ] Signatures for implemented/hooked exports confirmed at use sites + live traces (convention, structs, ownership); no guessed types.
- [ ] Downstream consumers of every returned value enumerated; consistent-value-set requirement recorded where seeds/checksums consume them.
- [ ] Signature, version-check, and load-order facts (search path, KnownDLLs, SxS/context) recorded with sites or recorded negatives over named flows.
- [ ] Intervention ranking written with rejected options + deciding facts (coverage, signature site, SxS pin, dynamic resolution).
- [ ] Built artifact re-enumerated (`dumpbin /exports`): contract complete, forwarders correct, version resource as recorded.
- [ ] Loader snapshot proves path + hash of the loaded module at the DLL name equals the placed artifact (proxies/stubs) or hook log proves the swap (IAT/EAT).
- [ ] Flows exercised: login pass/fail, expiry edge, offline if DLL-owned, save/load, second feature, restart, delayed self-check paths.
- [ ] Placement + rollback scripts hash-gated, atomic, and *tested* on the lab copy; fresh-copy reproduction from notes alone.

## Limits

- **Signature-gated hosts bound file interventions.** Where the host verifies the DLL's Authenticode signature/SxS catalog, proxy/stub placement is detected by design at a named site. Alternatives: in-process hooks (session-bound) or the verification site as its own named task. Verification flows must include the check path; a proxy that loads only because it was never exercised is unproven.
- **Server-signed verdicts inside the DLL are not cured by replacing the DLL's shell.** If the DLL verifies a server-signed response and the host consumes that verdict downstream, a stub returning success locally still faces step-5 downstream consumption and any server-released resource checks. The classification (client / signed / server-enforced, per `server-protection-analysis`) bounds DLL work exactly as it bounds patching; the DLL boundary changes the intervention surface, not the cryptography.
- **Export contracts are per-build and per-host.** Forwarders, ordinals, struct layouts, and version expectations are facts of one host/DLL hash pair. The `rea-integration` refresh (re-enumerate, re-verify, re-record) is the only sanctioned carry-forward; a proxy built for build A placed against build B fails closed via the hash gate — by design.
- **Struct/ownership guessing is silent corruption.** Returned-buffer ownership, callback interfaces (exported function-pointer tables), and COM-style interfaces raise the surface beyond name matching; any of these present in enumeration moves the work from "proxy" to full signature recovery, recorded as such before building.
- **SxS/KnownDLLs can make placement irrelevant.** A pinning activation context or KnownDLLs entry decides the loaded module regardless of app-dir contents; record file interventions as non-viable with the pinning site cited.
- **In-process hooks are session artifacts.** They die with the process and fingerprint the target while installed; durable claims require the durable artifact and its own verification.

## Combine matrix

| Combine with | When | What crosses the boundary |
|---|---|---|
| `reverse-engineering` | Always prerequisite: both identity cards, export/import enumeration, signature recovery sites | Consumes triples, confidence marks, protection notes; boundary record (dispositions, loader facts) flows back |
| `cracking-workflow` | Intervention ranking at the boundary (patch vs hook vs proxy vs stub) | Decision records gain export-disposition and signature-site fields; rejected options carry their deciding facts |
| `frida-instrumentation` | Signature recovery at live exports; spawn-gated hook install for early-init login | Census + structured logs define signatures; hook scripts stay lab-side, recovered shapes cross into the build |
| `rea-integration` | Boundary must survive host/DLL updates | Per-hash-pair boundary records become refreshable; re-enumeration replaces carried assumptions |
| `server-protection-analysis` | The DLL implements (part of) an online protocol | Its message map/verdict classification bounds what a stub may honestly return; DLL surface is its capture point |
| `auto-assembler` | CE-side confirmation of a decision/verify site in the host | AOB patterns authored with uniqueness discipline; second-method agreement for load-bearing sites |

## Expansion: export-disposition record (boundary contract)

One row per export, per host/DLL hash pair; this table is the build specification and the review artifact:

```
export: <name>  ordinal: <n>  disposition: forwarded | implemented | hooked | stubbed
  host binds: static-import | delay-load | dynamic-resolve @<site RVA>
  signature evidence: use sites <RVAs> + trace <file>  convention: <…>  returns: <…>  ownership: <…>
  forwarder target (if forwarded): <OrigDllName.ExportName>  verified in loader snapshot: <path+hash, file>
  downstream readers of return value: <sites; seed/checksum/flag/none found + flows exercised>
  version expectation (DLL-level): <recorded version resource / check site RVA / none found in <flows>>
```

Reading discipline: `implemented` without evidence from both a use site and a live trace is a guess — recover the signature before building. `forwarded` without loader-snapshot verification is an assumption about load order, the commonest "proxy does nothing" cause. Rows must cover the union of DLL exports and host binds (incl. dynamic resolutions); `dumpbin /exports` on the artifact must reproduce them. On the next build pair, this table's diff is the refresh work list.

**SxS/load-order facts (recorded once, beside the hash pair):** host manifest resource (`dependentAssembly` pins), activation-context creation site, and the live snapshot's resolved path+hash for the DLL name (the snapshot, never disk layout, is the answer); KnownDLLs membership for the name. A placement script that does not assert the recorded resolved path is incomplete.

