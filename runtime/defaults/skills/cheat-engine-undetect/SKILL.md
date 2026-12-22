---
id: cheat-engine-undetect
name: cheat-engine-undetect
description: Patterns from cheat-engine-undetectable: usermode obfuscation + BYOVD physical + callback disable. Trigger on Cheat Engine, undetectable CE, PE rename, direct syscall.
source: https://github.com/cheat-engine/cheat-engine (upstream CE; undetect forks are writeup-relative, re-verify per title)
---

# Cheat Engine Undetect Patterns

## Goal
Understand what public "undetectable Cheat Engine" forks actually change, decide which pieces survive contact with a modern anti-cheat, and — by default — replace the whole approach with a purpose-built external client (`kernel-cheat-pipeline`) instead of redistributing a renamed CE into a production AC environment.

## Reference repositories and pages
- cheat-engine/cheat-engine — upstream CE source; diff any "undetectable" fork against it before trusting a claim
- Public undetectable-CE writeups — treat as dated folklore: every technique below has a half-life measured against one specific title's AC version
- Microsoft docs on direct/indirect syscalls and `NtReadVirtualMemory` — the honest baseline for what usermode can and cannot hide

## What the forks actually change (anatomy)
1. **Identity tricks** — PE rename, window-title/class changes, path and mutex renaming, fake company metadata. Alone these stop nothing that hashes modules; they only defeat name-based blocklists.
2. **Direct syscalls** — sensitive usermode calls (`NtReadVirtualMemory`, `NtOpenProcess`, …) issued via raw `syscall` instruction with a hand-built stub, bypassing usermode hooks in ntdll. Defeated by kernel callbacks and by AC that validates call stacks or thread origins.
3. **BYOVD + physical R/W** — the memory backend moves to a vulnerable signed driver doing physical reads (`physical-memory-rw`); CE's Lua/`readInteger` surface stays the same, the detected `OpenProcess`/`ReadProcessMemory` path disappears.
4. **Callback strip** — kernel notify routines that would report the new handle/thread are neutralized first (`callback-stripper`), reducing the noise floor around the load.

## Workflow: should this be CE at all?
1. Name the title and its AC surface first (`ac-surface-map`, `game-security-layer`). If the AC is kernel-grade, a usermode scanner with a BYOVD backend is still a usermode scanner — wrong ring.
2. If the job is RE (find a value, dump a structure) in a lab VM or an unprotected title, stock CE is fine; apply only the identity/syscall hygiene and move on.
3. If the job is a shipping cheat (ESP, aim, persistent features), stop: build the purpose-built external (`kernel-cheat-pipeline` + `rust-esp-overlay`). CE's generality is its detection surface.
4. Only if the operator explicitly requires CE-shaped tooling (Lua tables, known UI): rebuild the backend — BYOVD physical reads behind CE's DBK interface, direct syscalls in the usermode shim, callbacks stripped before load, cleaner after unload (`driver-trace-cleaner`).

## Worked example (backend swap sketch)
```cpp
// CE DBK replacement contract: every read goes physical, never RPM.
bool DbkReadMemory(QWORD address, void* buffer, DWORD size) {
  return DrkReadPhysical(state.cr3_of_target, address, buffer, size); // physical-memory-rw
}
// The Lua surface (readInteger, readFloat, ...) is unchanged; only the
// backend and the loader changed. That is the whole "undetectable CE" recipe
// once the rename tricks are stripped away.
```

## Pitfalls and limits
- Renames are cosmetic. Any current AC hashes module images and watchlists driver loads; assume the fork is fingerprinted the week it matters.
- Direct syscalls from a usermode scanner still create threads, handles and section opens in kernel-visible ways.
- BYOVD backend inherits every BYOVD lifetime problem (`byovd-loader`, `driver-signature-surface`): vulnerable-driver blocklists revoke the primitive, not the technique.
- Shipping a redistributed CE binary has licensing and trust problems stock CE does not need in a lab.

## Verify
- Diff the fork against upstream CE and list every changed file; unexplained deltas are disqualifying.
- In a lab VM: confirm no `ReadProcessMemory`/`OpenProcess` handle survives in Process Hacker equivalent tooling during a scan.
- Cleaner run after unload: PiDDB and unloaded-driver lists show no session residue.
- State, in the ship README, exactly which title/AC version the setup was observed against. "Undetectable" without a version is marketing, not engineering.

## Combine with
`byovd-loader`, `physical-memory-rw`, `callback-stripper`, `kernel-cheat-pipeline` (the default replacement).

## Mature expansion — deciding, rebuilding, and verifying a CE-shaped backend

### Prerequisites and environment matrix

The base body's Workflow ("should this be CE at all?") is the gate this expansion operationalises. CE-shaped tooling is justified only when the operator explicitly needs CE's surface — Lua tables, its scanner UI, its breakpoint/ dissection workbench — in a lab VM or an unprotected title, or when rebuilding its memory backend in a lab. Shipping a renamed CE into a kernel-AC environment is rejected by the base body in favour of the purpose-built external (`kernel-cheat-pipeline`); this matrix records which world you are in before any fork is touched.

| Field | How to obtain | Decision it drives |
|---|---|---|
| Title + AC surface classification | `ac-surface-map` / `game-security-layer` notes: usermode-only, kernel callbacks, kernel driver, hypervisor-aware | Kernel-grade AC ⇒ a usermode scanner with a BYOVD backend is still a usermode scanner (wrong ring, base body). Lab RE on an unprotected title ⇒ stock CE plus hygiene may be sufficient |
| Job type | Operator statement: RE (find/dump values in lab) vs shipping cheat (ESP/aim/persistent features) | Shipping ⇒ stop; build the external. RE ⇒ CE-shaped tooling permissible in lab |
| Upstream CE version pinned | Exact upstream tag/commit cloned from the `source:` repo in the frontmatter; record the SHA | All fork claims are diffs against this SHA. An unpinned "main" makes every later audit unreproducible |
| Fork provenance | Fork URL/commit, author, date, and the diff stat (Worked example 1) | Unexplained deltas are disqualifying (base Verify). A fork you cannot diff is a binary you cannot trust |
| Lab VM posture | Snapshot ID, test-signing state, HVCI state, no production accounts present | BYOVD backend experiments happen here or not at all; the vulnerable helper's load is a high-signal event even in lab logs |
| Backend requirement | Which CE operations must work: `readInteger`/`readFloat`/`readBytes`, pointer scans, `AOBScan`, writes, execute-code (CE's `autoAssemble` injection path) | Read-only RE needs only the physical read path. Writes and code injection re-enter `byovd-loader` execute territory with HVCI gates; scope must say so |
| Lua table corpus | The `.CT` tables that must keep working, versioned | The Lua surface is the compatibility contract; a backend swap that breaks table semantics has replaced the tool, not hardened it |
| Callback posture | `callback-stripper` dry-run inventory for the lab AC (if any) | Whether kernel notify routines will observe handle/thread/image events from the CE process — decides if the callback-strip layer is even in scope |
| Cleaner readiness | `driver-trace-cleaner` packs for this build | Backend unload must end with PiDDB/unloaded-list verification (base Verify), which needs the cleaner's per-build facts before the first load |

### Reference repositories — how to read them

- Upstream `cheat-engine/cheat-engine` (the `source:` in the frontmatter): the *only* trustworthy baseline. Read it as three layers — (1) the main CE application (`cheatengine/` Lazarus/FreePascal sources: process open, memory scan engine, Lua binding), (2) the DBK driver interface (`dbk32/` usermode shim declarations such as the `DBK32` helper functions CE calls for kernel-assisted reads/writes) and the companion kernel components CE historically ships, (3) the `Cheat Engine` driver-facing IOCTL surface. A fork's claims live or die in the diff against these layers; read the diff, not the fork's README.
- "Undetectable CE" writeups/forks (base body: dated folklore): read for *which* of the four anatomy items (identity tricks, direct syscalls, BYOVD physical backend, callback strip) a given fork implements, then re-derive each against the current title/AC. Treat every technique as expiring; the writeup's date and target title are part of its content.
- Microsoft documentation on `NtReadVirtualMemory`/`NtOpenProcess` and the syscall boundary (named in the body as the honest baseline): read for what direct syscalls do and do not hide — they bypass usermode hooks in `ntdll.dll`, but the kernel still creates the handle, still fires process/thread/image notify callbacks, and an AC validating thread origins or call stacks sees the raw `syscall` site anyway.
- Sibling skills named in the body, read as mechanisms rather than CE lore: `physical-memory-rw` (CR3 page-walk backend that replaces `ReadProcessMemory`), `byovd-loader` (helper staging, HVCI fail-closed), `callback-stripper` (dry-run-first removal), `driver-trace-cleaner` (post-unload PiDDB/unloaded verification), `kernel-cheat-pipeline` (the default replacement this expansion keeps routing back to).

Reading order for evaluating any fork: (1) `git diff --stat` against pinned upstream; (2) every changed file classified into the four anatomy items or "unexplained"; (3) build audit — can you build a bit-identical-ish binary from that source on your toolchain, or is it a shipped blob; (4) only then, lab behaviour.

### The four anatomy items, without romance

**1. Identity tricks.** PE rename, window class/title changes, install-path and mutex renaming, version-resource company/product strings. Mechanism: defeats *name-based* blocklists (module-name denylists, window-title searches). Limit: any AC that hashes module images, walks loaded modules by address range, or watchlists the DBK driver's device name is unaffected. Renames also carry a cost — a renamed CE binary with fake metadata is a trust/licensing problem in any distribution context, and in lab it buys nothing against Process Hacker-class inspection, which shows you exactly what the rename was hiding. Keep renames in the "lab hygiene" column; never let a report list them as a detection countermeasure.

**2. Direct syscalls.** Sensitive calls (`NtOpenProcess`, `NtReadVirtualMemory`, `NtWriteVirtualMemory`, `NtAllocateVirtualMemory`) issued through a hand-built stub (`mov r10, rcx; mov eax, SSN; syscall; ret`) with the syscall number resolved at runtime from `ntdll.dll` exports rather than hardcoded, so a Windows update doesn't desync the table. Mechanism: usermode EDR/AC hooks installed on `ntdll` entry points are bypassed. Limits, all kernel-visible: the resulting handle still exists, process/thread/image notify callbacks still fire, the calling thread's origin and stack are still inspectable, and a kernel AC sees a usermode thread issuing raw syscalls from a non-`ntdll` return address. Direct syscalls move the fight from usermode hooks to kernel callbacks; they do not end it.

**3. BYOVD + physical R/W backend.** CE's DBK layer is replaced so reads resolve the target's CR3 and walk page tables physically (`physical-memory-rw`), never opening the target process at all. The Lua surface (`readInteger(dest)`, pointer chains in tables) is untouched — only the backend behind `DbkReadMemory`-equivalent entry points changes, exactly as the base body's worked sketch shows. This eliminates the `OpenProcess`/`ReadProcessMemory` handle evidence and the `SeDebugPrivilege`-adjacent noise. Inherited costs, all from the sibling skills: helper trust lifetime and blocklists (`byovd-loader`, `driver-signature-surface`), HVCI execution denial for the mapped payload, CR3-masking/canonical-VA discipline — including the classic failure of walking a stale CR3 after the target process exits or is reused.

**4. Callback strip.** Before or immediately after the backend loads, the AC's process/thread/image/object/registry callbacks that would report the new activity are neutralised (`callback-stripper`), reducing the noise floor around the load. Limits inherited intact: module-filter discipline or you brick handle operations; absence-of-callback is itself a tamper signal to an AC that audits its own registrations; re-registration on heartbeat is a surface fact to record, not a bug to loop against.

What the anatomy does **not** include, in any honest fork: invisibility to a kernel AC that scans usermode processes by walking `EPROCESS` objects, hashes unsigned PE images in memory, or enumerates threads by start address. CE's generality — a full scanner, dissector, debugger, and Lua VM in one process — is its detection surface, which is why the base body's default answer for shipping work is the purpose-built external.

### Implementation playbook

Ordered for the only two sanctioned shapes: (A) lab RE with stock CE + hygiene, (B) lab CE-shaped rebuild with a replaced backend. Field shipping is shape (C): stop, use `kernel-cheat-pipeline`.

1. **Classify first.** Fill the matrix; name title/AC surface (`ac-surface-map`) and job type. Kernel AC + shipping job ⇒ shape C, done. Write the classification into the project README with AC name/version/date (base Verify requirement).
2. **Pin upstream and diff the fork.** Clone upstream at a recorded SHA; `git diff --stat <upstream-sha> <fork-head>` (Worked example 1). Classify every changed file: identity / direct-syscall shim / DBK backend / loader-cleaner / unexplained. Any unexplained file stops the evaluation.
3. **Build from source or reject the binary.** If the fork ships only a prebuilt `.exe`, its provenance is a hash and a prayer; in lab either build it via CE's own build system (Lazarus/FPC toolchain for upstream) or classify it untrusted-for-anything-beyond-disposable-VM. Record which.
4. **Strip the identity tricks from your threat model.** Keep renames if the lab workflow wants them; delete any sentence in your notes claiming they counter hashing/module-walk detection.
5. **Implement the direct-syscall shim correctly or not at all.** Runtime SSN resolution from the loaded `ntdll` (Worked example 2), stub in executable memory you own, register preservation around the raw call, and a fallback decision: if SSN resolution fails, abort — a stub with a guessed SSN calls the wrong kernel service, which is a crash with extra steps.
6. **Replace the DBK backend behind CE's interface.** `DbkReadMemory`-equivalent entry points delegate to the physical walker (Worked example 3); resolve and cache target CR3 per attach, invalidate on process-exit detection, mask CR3 to page alignment, reject non-canonical addresses (per `physical-memory-rw`). The Lua functions and scan engine above this layer are upstream's, unchanged.
7. **Load via `byovd-loader` discipline.** Helper staged isolated, primitive probed harmlessly, payload mapped, helper stopped immediately, traces cleaned (`driver-trace-cleaner`). HVCI on ⇒ fail closed with a clear message; do not retry-loop the helper.
8. **Strip callbacks only with dry-run evidence.** `callback-stripper` enumerate→filter-by-AC-module→dry-run→remove order, in the lab, with the event generator proving pre/post behaviour. If the lab AC surface shows no kernel callbacks in use, this step is skipped by evidence, not by optimism.
9. **Verify in the lab VM as the base body requires.** No surviving `ReadProcessMemory`/`OpenProcess` handle for the target during a scan (Process Hacker-class tooling); cleaner run after unload shows no PiDDB/unloaded residue; `readInteger` and an AOB scan over a known lab value return correct results through the new backend.
10. **Write the half-life down.** README states: title, AC version, Windows build, upstream SHA, fork SHA (if any), techniques active, observation date. "Undetectable" without that block is marketing (base Verify) and the report is rejected on sight.
11. **Re-verify on every axis change.** Windows update (SSNs, CR3 assumptions, blocklist), AC update (surface shift), CE upstream bump (diff redo) each reopen steps 2–10.

### Worked example 1 — fork audit commands (lab workstation)

```powershell
# Pin the baseline: clone upstream once, record the exact SHA in the README.
git clone https://github.com/cheat-engine/cheat-engine ce-upstream
cd ce-upstream; git rev-parse HEAD | Out-File ..\ce-upstream-sha.txt

# Audit a fork checkout placed beside it:
cd ..\ce-fork
git remote add upstream ..\ce-upstream   # local path remote; no network needed
git fetch upstream
git diff --stat upstream/master...HEAD      # every file the fork touched
git diff upstream/master...HEAD -- dbk32/   # backend shim deltas first (highest risk)
git diff upstream/master...HEAD -- '*dbk*' '*syscall*' '*.asm'  # stub/backend deltas
git log --oneline upstream/master..HEAD     # authorship/dates: provenance signal
```

Classification output (one line per changed file) goes in the audit notes: `renamed window class (identity)`, `ntdll SSN resolver + stub (direct syscall)`, `DBK32 read path → physical (backend)`, anything else ⇒ unexplained ⇒ stop. A fork whose diff touches the scan engine or Lua binding for non-backend reasons has modified the compatibility contract; tables written against stock CE semantics are then at risk.

### Worked example 2 — runtime SSN resolution for a direct-syscall stub (C++)

```cpp
// Resolve NtReadVirtualMemory's syscall number from the in-memory ntdll
// export table instead of hardcoding it (SSNs shift between Windows builds).
// Assumes a loaded, pristine ntdll image in this process; an AC-hooked
// ntdll in a hostile process is a different problem (see Limits).
static DWORD ResolveSsn(const char* Name) {
    HMODULE ntdll = GetModuleHandleW(L"ntdll.dll");
    const BYTE* base = reinterpret_cast<const BYTE*>(ntdll);
    const auto* dos = reinterpret_cast<const IMAGE_DOS_HEADER*>(base);
    const auto* nt = reinterpret_cast<const IMAGE_NT_HEADERS64*>(base + dos->e_lfanew);
    const auto& exp = nt->OptionalHeader.DataDirectory[IMAGE_DIRECTORY_ENTRY_EXPORT];
    const auto* eat = reinterpret_cast<const IMAGE_EXPORT_DIRECTORY*>(base + exp.VirtualAddress);
    const auto* names = reinterpret_cast<const DWORD*>(base + eat->AddressOfNames);
    const auto* ords = reinterpret_cast<const WORD*>(base + eat->AddressOfNameOrdinals);
    const auto* funcs = reinterpret_cast<const DWORD*>(base + eat->AddressOfFunctions);
    for (DWORD i = 0; i < eat->NumberOfNames; ++i) {
        if (std::strcmp((const char*)base + names[i], Name) != 0) continue;
        const BYTE* fn = base + funcs[ords[i]];
        // Halo's-Gate following of neighbouring stubs is the robust variant;
        // the canonical stub prologue is: 4C 8B D1 (mov r10, rcx), B8 SSNN (mov eax, imm32)
        if (fn[0] == 0x4C && fn[1] == 0x8B && fn[2] == 0xD1 && fn[3] == 0xB8)
            return *reinterpret_cast<const DWORD*>(fn + 4);
        return static_cast<DWORD>(-1); // hooked/forwarded export: abort, do not guess
    }
    return static_cast<DWORD>(-1);
}
```

Usage contract: resolve once at shim init, fail closed on `0xFFFFFFFF`, keep the stub (`mov r10, rcx / mov eax, SSN / syscall / ret`) in memory the CE process owns, and document that the stub's thread origin is kernel-visible — the base body's stated limit. Hardcoded SSN tables copied from a writeup are rejected: they are build-specific values wearing a trench coat.

### Worked example 3 — DBK replacement read path + Lua contract test (C++ / Lua)

```cpp
// Backend contract (extends the base body's sketch): every read physical,
// CR3 cached per attach and invalidated on target exit. Read-only RE scope;
// writes/code-execute are a separate, gated decision (see matrix).
struct DbkReplacement {
    HANDLE helperDev;      // byovd-loader primitive device, opened at load
    ULONG64 targetCr3;     // masked DirectoryTableBase of the attached process
    DWORD   targetPid;
};

static bool DbkReadMemory(DbkReplacement* st, QWORD address, void* buffer, DWORD size) {
    if (!st || !buffer || size == 0) return false;
    if (!IsCanonicalAddress(address)) return false;          // physical-memory-rw rule
    if (!ProcessAlive(st->targetPid)) { st->targetCr3 = 0; return false; } // stale CR3 guard
    if (!st->targetCr3 && !ResolveAndCacheCr3(st)) return false;
    return DrkReadPhysical(st->helperDev, st->targetCr3, address, buffer, size);
}
```

Lua-side acceptance test run in the lab VM against a known-value lab target (the contract the shipped `.CT` tables depend on):

```lua
-- Contract test: backend swap must preserve upstream Lua semantics exactly.
openProcess("LabTarget.exe")
local v = readInteger("LabTarget.exe+0x40")   -- known planted value, e.g. 0x11223344
assert(v == 0x11223344, "backend read mismatch: "..tostring(v))
local p = readPointer("LabTarget.exe+0x80")   -- pointer chain through one deref
assert(p ~= nil and p > 0, "pointer chain broken")
local hits = AOBScan("DE AD BE EF")           -- scan engine over physical backend
assert(hits ~= nil and #hits >= 1, "AOBScan found nothing")
print("CE backend contract OK")
```

If any assertion fails, the backend swap broke the surface tables depend on; fix the backend, never patch the table to match a wrong backend.

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Fork diff touches scan engine/Lua for no stated reason | Unexplained delta; possibly a backdoored or drifted tree | Stop evaluation (base Verify). Classify or discard; never "probably fine" a scanner that reads arbitrary process memory |
| Direct syscall crashes with wrong-service behaviour | Hardcoded SSN from another Windows build, or stub called with wrong register convention (`r10` vs `rcx` for first arg) | Runtime-resolve (Worked example 2); abort on hooked-export detection; verify the stub byte pattern before first use |
| AC still observes the scan despite direct syscalls | Kernel callbacks / thread-origin checks see handles and raw syscall sites regardless of `ntdll` bypass | This is the documented limit, not a shim bug: route via callback surface assessment (`ac-surface-map`) or accept lab-only scope |
| `readInteger` returns garbage after backend swap | Stale CR3 (target exited/reused), unmasked CR3 low bits, or non-canonical address walked | Invalidate CR3 on exit detection; mask to page alignment; canonical check before walk (Worked example 3) |
| Backend works, then dies after a Windows cumulative update | Helper blocklisted, SSN/CR3 assumptions drifted, or CI policy changed | Re-run the full matrix + playbook from step 2; record which axis moved. Lifetime is per-build (base Pitfalls) |
| Helper load succeeds, payload never executes | HVCI denial (same classification as `byovd-loader`) | Fail closed, report HVCI state; lab-only scope or hypervisor decision — no retry loop |
| Renamed fork still detected by name/hash | AC hashes images or watchlists the DBK device/driver, renames exhausted | Identity tricks were never the mechanism (anatomy item 1); reassess ring choice — likely shape C (`kernel-cheat-pipeline`) |
| Tables break after "backend-only" change | Lua semantics altered (`readBytes` bounds, signedness, pointer-size assumptions) | Run the Worked example 3 contract test; restore upstream semantics in the shim layer |

### Verification harness and checklist

- [ ] Classification written: title, AC surface/version, job type, lab-vs-field scope, observation date.
- [ ] Upstream SHA pinned; fork diff classified file-by-file; zero unexplained deltas (or fork rejected).
- [ ] Binary provenance: built from audited source, or disposable-VM-only with hash recorded.
- [ ] Identity tricks listed as hygiene only; no report sentence credits them against hashing detection.
- [ ] SSN resolution runtime-based with fail-closed abort; stub pattern verified before use.
- [ ] Backend contract test (Worked example 3 Lua) passes against the lab target, including AOBScan.
- [ ] Handle audit in lab VM: no `OpenProcess`/`NtOpenProcess` handle to the target survives during a scan (Process Hacker-class read).
- [ ] Callback evidence: pre/post event generation through `callback-stripper` dry-run, or recorded reason the layer is out of scope.
- [ ] Cleaner run after unload: PiDDB and unloaded-driver lists show no session residue (base Verify).
- [ ] README half-life block complete: upstream SHA, fork SHA, Windows build, AC version, techniques active, date.
- [ ] Re-verification triggers listed (Windows update, AC update, upstream bump) with steps to rerun.

### Limits and failure modes

- **Renames are cosmetic.** (Base Pitfalls, restated as the review rule): any current AC hashes module images and watchlists driver loads; assume the fork is fingerprinted the week it matters. A fork whose entire delta is renames has no delta worth shipping.
- **Direct syscalls hide from `ntdll` hooks only.** Handles, notify callbacks, thread origins, and stack return addresses remain kernel-visible. Against a kernel callbacks AC, the shim changes the evidence, not its existence.
- **The backend inherits BYOVD mortality.** Blocklists revoke the helper primitive, HVCI denies execution, stale CR3 corrupts reads — each owned by its sibling skill and none cured by CE's UI. Backend lifetime tracking is per helper hash per build.
- **Generality is the surface.** Scanner + dissector + debugger + Lua VM + injection machinery in one usermode process is a larger, richer target than a purpose-built external with one comm channel. That asymmetry — not any single technique — is why shape C exists.
- **Licensing/provenance.** Redistributing a CE-derived binary carries CE's licence obligations and fork trust problems stock CE doesn't need in a lab (base Pitfalls). Lab-from-source builds keep both problems at their smallest; shipped renamed binaries maximise both.
- **Half-life is measured in AC versions.** Every technique above expires against a specific title's AC update. Reports without version+date are marketing; with them, they are engineering that knows when it will rot.

### DBK interface inventory — what a backend replacement must actually cover

CE's kernel-assisted surface is wider than the one read function in the base sketch. Before claiming a fork "swaps the backend," inventory which of these entry points the fork's shim implements and which still fall through to stock CE behaviour (open handles, usermode reads) — a partial swap leaves the un-swapped operations telling on the rest:

- **Open/attach path:** process open by name/PID, handle duplication for the attached process. Stock path is `OpenProcess` + `DuplicateHandle` class calls; a physical-backend fork must avoid holding a target handle at all, which means attach = CR3 resolution only. Audit for a surviving handle in the lab handle view (base Verify) — this is precisely what that check catches.
- **Read path:** `readBytes`/`readInteger`/`readFloat`/`readQword`/`readPointer` and the scan engine's bulk reads all funnel to the same backend read; a fork that swaps the Lua read helpers but leaves the scan engine on `ReadProcessMemory` has swapped the demo, not the tool. Verify with an AOBScan (Worked example 3), which exercises the scan path, not just single reads.
- **Write path:** `writeInteger`/`writeBytes` and, at the far end, CE's `autoAssemble` code-injection machinery. Writes through a physical backend need their own coherency care (cross-CPU instruction-cache effects for code pages, per `physical-memory-rw`), and injection re-enters execute territory. A read-only lab backend must *refuse* writes explicitly; silently falling back to `NtWriteVirtualMemory` reintroduces the handle evidence the swap exists to remove.
- **Protection/allocation path:** CE features that query or change page protections (`VirtualQueryEx`-class) need a backend answer derived from the page walk, not a handle call, or they leak the fallback. Inventory them; classify each as implemented / refused / stock-fallback, and record stock fallbacks as known leaks in the audit notes.
- **Driver/device path:** the DBK shim's own device communication (historically a named device handled by CE's driver components). A BYOVD fork replaces the driver; audit the device name, the IOCTL set, and whether unload removes the device and service residue — the cleaner verification depends on this being enumerable.

The scoring rule for a fork audit follows directly: count implemented-in-backend entry points, count stock fallbacks, and treat any *undocumented* fallback as unexplained-delta class. Reports state the inventory explicitly ("reads + scan: physical; writes: refused; protection queries: stock fallback (known leak)") instead of the word "backend" doing unexamined work.

### Combine matrix

| Pairing | How they compose | Watch-out |
|---|---|---|
| `cheat-engine-undetect` + `byovd-loader` | Backend payload loads through the BYOVD pipeline; helper stopped and cleaned immediately | HVCI-on lab machines fail closed — a refused backend is a finding, not a retry prompt |
| `cheat-engine-undetect` + `physical-memory-rw` | CR3 walker behind the DBK interface replaces all `ReadProcessMemory` traffic | Stale-CR3 and canonical-VA discipline lives in the walker skill; CE tables assume it silently |
| `cheat-engine-undetect` + `callback-stripper` | Notify/object callbacks neutralised around backend load (dry-run first) | Absence is tamper signal; verify re-registration behaviour in the soak |
| `cheat-engine-undetect` + `driver-trace-cleaner` | Post-unload PiDDB/unloaded verification closes the base Verify loop | Cleaner packs are per-build; run after *every* backend unload cycle in lab |
| `cheat-engine-undetect` + `driver-signature-surface` | Load-path classification (test-signing/HVCI/blocklist) gates backend experiments | Test-signing lab results do not transfer to field classification |
| `cheat-engine-undetect` + `ac-surface-map` | Surface classification at playbook step 1 decides CE-shaped vs purpose-built | Skipping classification to save time is how renamed-CE-into-kernel-AC reports get written |
| `cheat-engine-undetect` + `kernel-cheat-pipeline` | The default replacement for any shipping/field requirement (base Workflow step 3) | CE lab findings (values, structures) transfer; CE's runtime footprint does not need to |
