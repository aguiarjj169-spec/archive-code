---
id: driver_stealth_mechanisms
name: driver_stealth_mechanisms
description: Stealth mechanisms for mapped kernel drivers — PiDDB, MmUnloadedDrivers, DriverObject, PE header erase, return spoof. Trigger on driver stealth, hide driver, PiDDB, unloaded drivers.
---

# Driver Stealth Mechanisms

## Goal
Bundle cleaner + spoof + optional callback hygiene as a post-map checklist.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Functional smoke → PiDDB → unloaded → module consistency → optional PE wipe → optional spoof edges.

## Verification
No mapper name in common forensic lists.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Not full AC defeat.

## Combine with
`callback-stripper`, `return-address-spoof`.

## Implementation notes
- Prefer explicit Windows build tables over single hard-coded RVAs.
- Every public entry validates sizes, pointers, and alignment before use.
- Logging in lab builds only; release paths stay silent and fail closed.
- When patterns fail to resolve, abort the whole feature rather than patching the wrong site.
- Document the exact test machine (Windows version, HVCI on/off, Hyper-V on/off).

## Operator checklist
- [ ] Target version recorded
- [ ] Lab reproduce steps written
- [ ] Smoke test defined before hooks
- [ ] Teardown path exercised once
- [ ] Residual risk acknowledged

## Anti-patterns
- Pasting unrelated GitHub trees without adapting to the running build
- Mixing usermode assumptions into kernel IRQL paths
- Claiming "undetectable" without naming the AC surface considered
- Leaving temporary drivers, services, or test devices installed

## Agent load contract
When this skill is selected, the agent must:
1. State the skill `id` in one short line.
2. Follow **Procedure** order.
3. Emit complete files for the slice being asked (not pseudocode-only) when the user requests implementation.
4. Refuse to invent offsets — require measurement or a version table.


## Extended field manual (cheat engineering)

### Environment matrix (always fill)
| Item | Value |
|------|-------|
| Windows build (winver) | |
| Secure Boot | on/off |
| HVCI / Memory Integrity | on/off |
| Hyper-V / VBS | on/off |
| Test-signing | on/off (lab) |
| Game build / changelist | |
| AC name + modules observed | |

### Directory layout to ship
```
cheat/
  shared/
    protocol.h
  kernel/
    src/
    signatures/
    cleaner/
  usermode/
    comm/
    game/
    overlay/
  docs/
    ENVIRONMENT.md
    BRINGUP.md
```

### Bring-up script (lab)
1. Snapshot VM.
2. Enable whatever lab policy you need (test-signing only in lab).
3. Load path under test (manual-map or service).
4. Run `ping` until 100 consecutive successes.
5. Run R/W pattern test.
6. Attach game; validate one static pointer chain.
7. Only then enable ESP draw.
8. On failure: dump status codes, unload, restore snapshot.

### Signature discipline
- Maintain `signatures/<windows_build>.json` with pattern name → bytes/mask → notes.
- CI-less projects still need a human process: never commit a single global RVA as universal truth.
- When a pattern matches multiple times, fail closed.

### IRQL and memory rules
- Hot path: no pageable addresses, no passive waits inside high IRQL.
- Allocate at PASSIVE/DISPATCH as appropriate; free on teardown.
- Zero sensitive buffers on exit.

### Usermode safety
- Time out driver calls.
- Back off on repeated failures (avoid interrupt storms / log spam).
- Overlay FPS independent of game tick when possible.

### Anti-patterns (automatic reject in review)
1. “Undetectable” claims without naming AC + date
2. SSDT patches on modern PG systems without EPT strategy
3. Leaving vulnerable driver loaded
4. Invented offsets
5. Mixing debug prints into release
6. Creating `.sys` projects that do not build under documented WDK

### Hypervisor escalation playbook
If external kernel R/W is insufficient:
1. Confirm whether the blocker is integrity, callbacks, or HV presence checks.
2. Choose Type-2 (hvpp/HyperPlatform/matrix-rs) vs UEFI-early (barevisor/illusion/MiniVisorPkg).
3. Define VMCALL ABI before coding usermode.
4. Use EPT dual-view only with INVEPT discipline.
5. Re-test Secure Boot/HVCI assumptions.

### Secure Boot / driver signature / TPM (cheat-relevant)
**Driver signature**
- Production: drivers need appropriate signing story; blocklists exist for abused certs/drivers.
- Lab: test-signing is a development convenience, not a field plan.
- BYOVD relies on *still-trusted* signatures — these rot as Microsoft and AC vendors respond.

**Secure Boot**
- Affects boot-time HV load and CI policy.
- EFI HV strategies must document platform key reality; “just disable Secure Boot” is a lab instruction, not a product feature.

**TPM**
- PCR measurements reflect boot components; usermode “TPM spoof” that only patches WMI/registry is not the same as forging hardware roots.
- Many game AC HWID paths never touch TPM; measure first (`ac-surface-map`).
- If a title binds to attestation-style signals, expect server-side checks you cannot honestly “patch away” with a usermode edit.

### Repository index (clone and read)
Kernel / drivers:
- https://github.com/microsoft/windows-drivers-rs
- https://github.com/apriorit/wdm-driver-example-rs
- https://github.com/build-cpp/wdk_template

Hypervisor:
- https://github.com/tandasat/barevisor
- https://github.com/memN0ps/illusion-rs
- https://github.com/tandasat/MiniVisorPkg
- https://github.com/wbenny/hvpp
- https://github.com/tandasat/HyperPlatform
- https://github.com/memN0ps/matrix-rs
- https://github.com/Bareflank/hypervisor

Intel/AMD manuals (search vendor site):
- Intel SDM Volume 3 (VMX/EPT/VMCS)
- AMD64 Architecture Programmer’s Manual (SVM/NPT)

### Definition of done (per feature slice)
- Builds with documented toolchain
- Lab bring-up steps in BRINGUP.md
- Failure paths return codes to usermode
- Teardown does not bugcheck under smoke test
- No known infinite loop on device close

### Agent load contract (cheat skills)
When any cheat skill is active:
1. Print selected skill ids.
2. Follow numbered procedure order.
3. Prefer editing/shipping real files in the layout above.
4. Ask for ENVIRONMENT matrix values when missing rather than inventing.
5. Cross-link sibling skills instead of duplicating conflicting advice.

## Extended field manual (cheat engineering)

### Environment matrix (always fill)
| Item | Value |
|------|-------|
| Windows build (winver) | |
| Secure Boot | on/off |
| HVCI / Memory Integrity | on/off |
| Hyper-V / VBS | on/off |
| Test-signing | on/off (lab) |
| Game build / changelist | |
| AC name + modules observed | |

### Directory layout to ship
```
cheat/
  shared/protocol.h
  kernel/src signatures cleaner
  usermode/comm game overlay
  docs/ENVIRONMENT.md BRINGUP.md
```

### Bring-up script (lab)
1. Snapshot VM.
2. Lab policy only (test-signing in lab).
3. Load path under test (manual-map or service).
4. Ping until 100 consecutive successes.
5. R/W pattern test.
6. Attach game; validate one static pointer chain.
7. Enable ESP only after that.
8. On failure: dump codes, unload, restore snapshot.

### Signature discipline
- Maintain signatures/<windows_build>.json with pattern name, bytes/mask, notes.
- Never commit one global RVA as universal truth.
- Multiple matches => fail closed.

### IRQL and memory rules
- Hot path: no pageable addresses, no passive waits at high IRQL.
- Allocate at correct IRQL; free on teardown; zero sensitive buffers.

### Usermode safety
- Timeout driver calls; backoff on failure; keep overlay FPS independent when possible.

### Anti-patterns (reject)
1. Undetectable claims without AC + date
2. SSDT patches on modern PG without EPT strategy
3. Leaving vulnerable driver loaded
4. Invented offsets
5. Debug prints in release
6. .sys projects that do not build under documented WDK

### Hypervisor escalation playbook
1. Identify blocker (integrity vs callbacks vs HV checks).
2. Choose Type-2 (hvpp/HyperPlatform/matrix-rs) vs UEFI-early (barevisor/illusion/MiniVisorPkg).
3. Freeze VMCALL ABI before usermode work.
4. EPT dual-view only with INVEPT discipline.
5. Re-test Secure Boot/HVCI assumptions.

### Secure Boot / driver signature / TPM (cheat-relevant)
Driver signature: production needs a real signing story; abused certs get blocklisted; BYOVD trust rots.
Secure Boot: affects EFI HV load and CI policy; "disable Secure Boot" is lab guidance, not a product feature.
TPM: PCR measures boot components; WMI/registry tweaks are not hardware forgery; many AC HWID paths never touch TPM — measure first.

### Repository index
Kernel:
- https://github.com/microsoft/windows-drivers-rs
- https://github.com/apriorit/wdm-driver-example-rs
- https://github.com/build-cpp/wdk_template

Hypervisor:
- https://github.com/tandasat/barevisor
- https://github.com/memN0ps/illusion-rs
- https://github.com/tandasat/MiniVisorPkg
- https://github.com/wbenny/hvpp
- https://github.com/tandasat/HyperPlatform
- https://github.com/memN0ps/matrix-rs
- https://github.com/Bareflank/hypervisor

Manuals: Intel SDM Vol 3 (VMX/EPT/VMCS); AMD APM (SVM/NPT)

### Definition of done
Builds with documented toolchain; BRINGUP.md exists; failure codes to usermode; teardown smoke OK.

### Agent load contract
State skill ids; follow procedure order; ship real files; request ENVIRONMENT matrix when missing; cross-link sibling skills.


### Deep repo notes (what to read first)

#### microsoft/windows-drivers-rs
Official path for Rust kernel drivers with WDK. Read samples for DriverEntry packaging, build.rs integration, and how crates map to WDM/KMDF. Use when the payload driver is Rust. Still subject to the same signing and HVCI rules as C drivers.

#### apriorit/wdm-driver-example-rs
Minimal WDM skeleton: entry, unload, INF, cargo-make. Best starting template before adding PTE/physical subsystems.

#### build-cpp/wdk_template
CMake-centered C++ WDK flow without legacy monolithic solution noise. Use for C/C++ payload drivers and shared headers with usermode.

#### tandasat/barevisor
Minimal HV core shared across UEFI and Windows loaders. Study bring-up, dual vendor paths, and how small the trusted computing base can stay.

#### memN0ps/illusion-rs
UEFI-first Blue Pill with EPT and MTRR. Read for pre-Windows EPT setup and exit handling that continues into full OS runtime.

#### tandasat/MiniVisorPkg
EDK2 packaging and boot interception relative to Windows boot apps. Use when EFI packaging matters more than Rust aesthetics.

#### wbenny/hvpp
Production-leaning C++ Type-2: pay attention to memory manager constraints at high IRQL and large-page EPT strategies with split-to-4K for hooks.

#### tandasat/HyperPlatform
Pedagogical Type-2 layout: multiprocessor virtualization, identity EPT, feature modules. Good structural reference before thinning into a cheat-specific HV.

#### memN0ps/matrix-rs
Rust Type-2 with isolation of host tables and MTRR awareness. Validate any PatchGuard-related claims against the current Windows build.

#### Bareflank/hypervisor
Modular SDK. Prefer extracting components rather than linking the universe into a game cheat.

### Physical R/W expanded algorithm notes
- Always mask CR3 to page alignment before use as a physical base for PML4.
- On PAE-era knowledge: irrelevant for pure x64 long mode targets; do not mix.
- Canonical VA checks: reject non-canonical user VAs early.
- For writes to target process code pages, consider instruction cache coherency requirements on cross-CPU modification (vendor recommended sequences).

### PTE hook expanded notes
- Instruction length decoding must handle prefixes and multi-byte opcodes; never assume 5-byte JMP fits without analysis.
- Relative IP-based trampolines need runtime fixups when copying out-of-line.
- Consider NX bit: trampoline page must be executable under the effective policy (HVCI aware).
- Nested hooks: unsupported in v1 pipelines — detect existing detour and abort.

### Cleaner expanded notes
- PiDDB layouts differ; keep a per-build structure pack.
- Unloaded driver timestamps can be used by forensics; wiping names alone may be insufficient if timestamps remain unique — understand the structure fully.
- Order lock acquire/release to avoid deadlocks with system threads.

### Communication path expanded notes
- Composition/dxgkrnl paths appear in multiple public pipelines; still signature and integrity scan them on the current build before trusting.
- Alternative lab path: dedicated device IOCTL — simpler, noisier.
- Magic collision: choose magic unlikely to appear in legitimate structs; still verify size.

### Overlay expanded notes
- Prefer exclusive fullscreen awareness; exclusive mode may break layered windows — plan fallback.
- DPI awareness for box alignment.
- Input passthrough vs capture for menu toggles.

### HWID expanded notes
- Enumerate real queries with API Monitor / ETW on the AC and game launcher.
- Disk serial through IOCTL_STORAGE_QUERY_PROPERTY vs WMI vs setupapi — different layers.
- NIC: permanent address vs current address.
- SMBIOS: firmware table vs WMI Win32_ComputerSystemProduct.
- Spoof stability: randomizing every boot can itself be a signal if server expects stability.


## Mature expansion — post-map stealth bundle, in dependency order

### Prerequisites and environment matrix

This skill is a bundle with an internal order — functional smoke, then PiDDB, then `MmUnloadedDrivers`, then module consistency, then optional PE-header wipe, then optional return-spoof edges — and every step before the first mutation answers a question the later steps depend on. The base body's prerequisites (target build identified, symbols/patterns strategy chosen, rollback plan) expand into the following measurable matrix.

| Field | How to obtain | Decision it drives |
|---|---|---|
| Windows build + UBR | `CurrentBuildNumber`/`UBR` registry values | Selects PiDDB entry stride/hash offset pack and `MmUnloadedDrivers` array/entry layout; a pack from another build corrupts the cache it touches |
| Strategy chosen: PDB vs pattern vs version table | Lab notes | PDBs give field offsets directly (`dt _HASH_ENTRY`-equivalent PiDDB node shapes per build); patterns give array addresses; version tables give both. Mixing strategies mid-bundle is how a resolve miss becomes a partial patch |
| Scan/resolve result already in hand | The `signatures/<windows_build>.json` from the base manual | If any anchor resolved zero or multiple times, the bundle aborts before patching — a wrong PiDDB bucket write is worse than a visible driver |
| Rollback mechanism | Snapshot ID, plus per-entry captured bytes for every list mutation | PiDDB/`MmUnloadedDrivers` edits are reversible only with captured entry bytes and bucket linkage; PE-header wipe is **not** reversible in place (original header must be saved by the loader before mapping) |
| HVCI/VBS state | Memory Integrity status + Code Integrity log | HVCI/VBS denying RWX or PTE writes (base failure mode) must be detected at the smoke step, not discovered as a half-applied cleaner |
| DriverObject situation | How the payload was loaded: service (real `DriverObject` exists) vs manual map (synthesized or absent) | Determines whether there is a `DriverObject` to unlink/rename or whether module consistency means only `PsLoadedModuleList` absence; treating a manual-mapped image as if it had service bookkeeping invents state |
| Forensic read tooling | WinDbg `!drvobj`, `lm`, `.reload` state, plus a userspace lister (Process Hacker-class) for `MmUnloadedDrivers` visibility | Verification is a forensic read, not the driver's own claim: "No mapper name in common forensic lists" (base Verification) must be shown from outside the driver |
| Locking/order constraints | Pack notes per build: PiDDB bucket lock, `MmUnloadedDrivers` write access via `MmSet`* paths or direct array under lock, `PsLoadedModuleList` lock | Cleaner expanded notes in the base manual: order lock acquire/release to avoid deadlocks with system threads that enumerate modules concurrently |

### Reference repositories — how to read them

- Microsoft WDK documentation for `PsLoadedModuleList` semantics, `DRIVER_OBJECT` lifecycle, and module enumeration (`NtQuerySystemInformation(SystemModuleInformation)`): read for what "module consistency" can honestly mean — a manually mapped driver is absent from the loaded-module list by construction, and the consistency work is ensuring no *other* structure contradicts that absence (device objects remain, `DriverObject` back-pointers, section objects).
- `microsoft/windows-drivers-rs` / `apriorit/wdm-driver-example-rs`: read for payload `DriverEntry`/`DriverUnload` shape so the bundle knows which fields exist to clean (device name, symbolic link, unload routine) versus which were never created.
- `build-cpp/wdk_template`: read for the payload build's PE layout, because PE-header wipe decisions depend on which headers the running image still needs (relocations already applied, imports resolved — after that point the header's remaining consumers are forensic scanners and your own debugger, in that order).
- `driver-trace-cleaner` (sibling skill, cross-linked by `byovd-loader`): read its PiDDB/`MmUnloadedDrivers` packs as the data source; this skill orchestrates order and verification, the cleaner skill owns per-build layout facts. Do not maintain two drifting copies of the same offsets.
- WinDbg: `dt` on the cache entry type for this build, `!drvobj <addr>`, `lm m <name>`, and walking the hash bucket chain by hand in lab before automating any of it. The first derivation of every pack entry is interactive; automation only replays a derivation someone watched succeed.

### The three residue lists, precisely

**PiDDBCacheTable.** A kernel hash table keyed by driver name hash + timestamp, populated when an image load is processed. Entries carry driver name (uppercase, `.sys`-suffixed as loaded), `TimeDateStamp` from the PE header, load status, and hash-linkage fields whose offsets are per-build pack data. Forensic tools that want "was this driver ever loaded" read either this cache or the unloaded list below. Cleaning means unlinking the entry for *this* load's exact name+timestamp from its bucket chain under the table's lock discipline — unlinking by name alone when two loads share a name leaves the twin entry, and unlinking by bucket position alone can remove a neighbour. Cleaner expanded notes in the base body add the subtlety: timestamps can themselves be forensic signals, so wiping a name while leaving a uniquely recognisable timestamp pattern is incomplete in a way a reviewer can check.

**MmUnloadedDrivers.** A fixed-size ring/array of the most recently unloaded drivers: name, start address, end address, timestamp. Entries persist after unload precisely so later loads can check reuse/conflicts, and AC/forensic scanners read it. Removal here is zeroing or unlinking the specific slot(s) for the helper/driver name under the array's access rules for this build. Because it is a bounded ring, an entry can also age out naturally; the bundle's job is to make the post-map read clean *without* zeroing neighbouring legitimate unloads, which would itself be an anomaly a scanner can flag.

**Loaded-module consistency.** `PsLoadedModuleList` is the canonical loaded list; a manual-mapped payload never enters it. Consistency problems arise from the payload's other footprints: a `DRIVER_OBJECT` a scanner reaches via device stack or object directory, a device object with the helper's name still present, a section object (created via `ZwCreateSection` by some mappers) enumerable by handle. The bundle checks each footprint that *this* payload actually created — measured in lab, not assumed from a checklist.

**PE header.** Wiping the in-memory PE header (DOS stub signature area, `NT_HEADERS`) removes the easiest scan anchor (`MZ`/`PE\0\0` walk) but also destroys the image's self-description. Only wipe after: imports resolved, relocations applied, payload smoke passed, and the *loader* has retained a pristine copy (hash + headers) for its own diagnostics. Wiping before those steps turns every later bug into an undebuggable one, and wiping a header that a remaining code path still parses (exception directory walkers, for instance) is a crash with a plausible-deniability costume.

**Return-address spoof edges.** Referenced in the bundle as the final optional step and owned by `return-address-spoof`: when the payload calls kernel APIs, the return address on the stack should present as inside `ntoskrnl` rather than inside the unlisted payload range, because an NMI/APC/DPC stack walk that encounters an address in no module is a one-line detection. The stealth bundle verifies the spoof is *active* (stack-walk the payload's own call in lab and confirm the frames), it does not reimplement gadget selection.

### Implementation playbook

1. **Functional smoke first, always.** Ping 100×, R/W pattern test, clean unload/reload of the payload in lab. Per the base Procedure this precedes every cleanup step; a driver that does not work should be debugged as a visible driver.
2. **Resolve and verify all anchors.** Version-table lookup by build; pattern scan must return exactly one hit per anchor (PiDDB table, unloaded array, module list head, header base); any 0-hit or multi-hit aborts the whole bundle (base failure mode). Validate each anchor against a known-good entry (e.g., the helper's own fresh PiDDB entry is findable by name+timestamp before you remove anything).
3. **Capture rollback state.** Save bucket linkage + full entry bytes for every PiDDB/`MmUnloadedDrivers` entry to be touched, slot indices, and the original PE header bytes (loader-side). Check: capture size equals entry size × count from the pack; a short capture aborts.
4. **PiDDB removal.** Under the pack's lock/IRQL discipline, unlink this load's entry (name **and** timestamp match) from its bucket chain, then neutralise the entry bytes in the captured-size region. Order per base Procedure: PiDDB before unloaded list. Check: re-walk the bucket; neighbouring entries' linkage still traverses end-to-end (walk the whole bucket, not just the removed slot).
5. **MmUnloadedDrivers removal.** Zero/unlink only slots matching this load's name (and address range if the helper unloaded at the same base), leaving other entries byte-identical. Check: full array dump diff shows changes confined to the targeted slots.
6. **Module-consistency sweep.** Enumerate what this payload created (device objects, symlinks, section object if any, `DriverObject` if service-loaded) and remove/rename per its actual footprint. Check: `!drvobj` and object-directory walks in WinDbg show no payload-owned object; `lm` shows no payload module (by construction) and no dangling name.
7. **Optional PE-header wipe.** Only now, and only if the loader retained the pristine header: zero the DOS/`NT_HEADERS` region in the mapped image. Check: payload ping still succeeds after the wipe (a ping failure here means something still parses the header — restore from capture and record which consumer).
8. **Optional spoof-edge activation.** Enable return-address spoofing per `return-address-spoof`. Check: lab stack walk of a payload-originated kernel call shows `ntoskrnl` return frames and no payload-range frame.
9. **External forensic verification.** From WinDbg/userspace forensic tooling — not from the driver — confirm: no mapper/helper name in PiDDB read, `MmUnloadedDrivers` read, module list, or object directory. "No mapper name in common forensic lists" (base Verification) is the pass criterion, stated with the tool and build used.
10. **Teardown drill.** Unload path exercised once under the bundle (if the payload supports unload): confirm the bundle's own artifacts (device, symlinks, hooks) remove cleanly and the forensic read stays clean after unload too — a driver that is stealthy loaded but leaves its name in the unloaded list on exit has moved the residue, not removed it.

### Worked example 1 — anchor-gated PiDDB entry removal (kernel C++)

```cpp
// Pack fields are per-build FILLs derived in WinDbg (playbook step 2).
// Entry shape is abstracted behind the pack so a wrong build cannot
// reinterpret one build's entry as another's.
struct PiDdbPack { ULONG32 Build; PVOID Table; ULONG32 BucketCount;
                   ULONG32 EntryLinkOff, EntryNameOff, EntryStampOff, EntrySize; };

static bool NameEquals(const UNICODE_STRING* Name, PCWSTR Want) {
    UNICODE_STRING w = {};
    RtlInitUnicodeString(&w, Want);
    return RtlEqualUnicodeString(Name, &w, /*CaseInsensitive*/ TRUE);
}

// Removes ONLY the entry matching both name and PE TimeDateStamp.
// Returns STATUS_NOT_FOUND if absent -- absent is success for callers,
// because a prior partial run may have already removed it; the caller
// logs the distinction rather than treating it as failure.
static NTSTATUS RemovePiDdbEntry(const PiDdbPack& Pack, PCWSTR DriverName, ULONG TimeStamp,
                                 PVOID* CapturedEntry /*out, Pack.EntrySize bytes*/) {
    if (Pack.Build != CurrentBuild()) return STATUS_NOT_SUPPORTED; // refuse wrong pack
    // 1) hash DriverName per this build's PiDDB hash (pack-provided Hasher or
    //    iterate all buckets when the hash variant is unconfirmed in lab).
    // 2) under the pack lock: walk bucket, unlink on (name && timestamp) match,
    //    memcpy entry to CapturedEntry BEFORE unlinking (rollback, step 3).
    // 3) re-walk bucket to prove neighbours still chain (step 4 check).
    return STATUS_NOT_FOUND; // replaced by the walk result in the real build
}
```

The example's contract, not its placeholder walk: name+timestamp dual match, capture-before-unlink, whole-bucket re-walk, and wrong-pack refusal. A cleaner that matches on name alone fails review even if the lab demo "worked."

### Worked example 2 — PE-header wipe gated on smoke + retained pristine copy (C++)

```cpp
// Loader-side pristine header is the rollback. Wipe is the LAST mutation.
// Signature: wipe only after smoke (playbook step 7) and after confirming
// the payload no longer parses its own header on any hot path.
static bool WipeMappedPeHeader(HANDLE dev, const char* /*helper*/,
                               ULONG64 ImageBase, const BYTE* PristineHeader, SIZE_T HeaderSize,
                               bool (*PingOnce)(void*), void* PingCtx) {
    if (!PingOnce(PingCtx)) return false;          // smoke gate: never wipe a broken driver
    if (!WriteKernel(dev, ImageBase, PristineHeader, 0)) return false; // no-op guard example
    BYTE zeros[1024] = {};                          // HeaderSize <= sizeof(zeros) checked by caller
    if (!WriteKernelRange(dev, ImageBase, zeros, HeaderSize)) return false;
    if (!PingOnce(PingCtx)) {                       // something still parses the header:
        WriteKernelRange(dev, ImageBase, PristineHeader, HeaderSize); // restore from capture
        return false;                               // and record the consumer in lab notes
    }
    return true;
}
```

`WriteKernel`/`WriteKernelRange` are the loader's wrappers over the probed primitive (see `byovd-loader`); the load-bearing logic is the three-step gate — ping before, wipe, ping after, restore-on-failure — because a header consumer discovered in the field is a crash, while one discovered here is a lab note.

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Pattern scan returns 0 or 2+ hits for PiDDB/unloaded anchors | Build drifted (UBR bump) or pattern too loose/tight | Abort bundle (base failure mode); re-derive pack for the new build; never pick "the first hit" |
| PiDDB entry gone but forensic tool still names the driver | Tool reads `MmUnloadedDrivers` or the module list, or a second load created a second entry | Run steps 4→5→6 as a set; match by name+timestamp for *each* load event, including the helper's |
| Bucket walk hangs/crashes after removal | Neighbour linkage damaged: unlinked entry's neighbours not re-chained, or entry size in pack wrong | Restore captured entry under lock; re-derive entry stride; whole-bucket re-walk is mandatory after every unlink |
| Payload bugchecks after PE wipe | Remaining code path parses headers (exception handling, self-unload, diagnostic walker) | Restore header from loader capture; identify the consumer in WinDbg; wipe a reduced region or skip the step for this payload |
| HVCI/VBS build denies the cleaner writes | `STATUS_HV_…`/access failure on PTE or protected writes (base failure mode) | Detect at smoke step and report-and-stop; do not retry with broader rights — the platform decision is the answer |
| Partial apply: PiDDB clean, unloaded list dirty | Failure between steps 4 and 5 treated as endpoint | Bundle is atomic-or-reported: on mid-bundle failure, either complete remaining steps from captured state or restore all captures; a half-cleaned driver is the worst state |
| Stack walk still shows payload-range frames | Spoof edges not active, or active only on the ping path | Activate per `return-address-spoof` on all payload-originated call sites; verify with a walk of each site, not one |
| Cleaner leaves its own device/symlink visible | Bundle removed load residue but added its own footprint | Cleaner runs from the payload's existing comm channel or unloads itself after; audit its own artifacts in step 6 sweep |

### Verification harness and checklist

- [ ] Build/UBR pack selected; every anchor resolves exactly once; wrong-pack load refused in a negative test.
- [ ] Rollback captures saved (entry bytes, linkage, pristine PE header) with sizes checked against pack.
- [ ] Smoke passed before any mutation: 100 pings, R/W pattern, teardown drill once.
- [ ] PiDDB: targeted entry (name+timestamp) absent; bucket re-walk traverses neighbours cleanly.
- [ ] `MmUnloadedDrivers`: targeted slots neutralised; diff confined to those slots.
- [ ] Module consistency: no payload device/symlink/section/`DriverObject` residue per actual footprint.
- [ ] PE wipe (if used): headers zeroed, post-wipe ping passed, pristine copy retained loader-side.
- [ ] Spoof (if used): lab stack walk shows `ntoskrnl` returns on every payload call site.
- [ ] External read: WinDbg + userspace forensic tool show no mapper/helper name — tool names and build recorded.
- [ ] Post-unload read: residue does not reappear in the unloaded list after a clean unload cycle.

### Limits and failure modes

- **Not full AC defeat** (base Limits, kept verbatim in spirit): the bundle removes *load residue lists*. It does not hide the load event from a kernel callback that fired during mapping, does not forge a signature, and does not survive an AC that hashes the payload's code pages directly. Claims must name the surface considered.
- **Per-build packs rot on every cumulative update.** A UBR bump can move a field; the bundle's value is the refuse-on-mismatch discipline, not any particular offset. Budget pack re-derivation into every Windows-update cycle.
- **Partial apply is worse than no apply.** The base failure mode is stated as a procedure rule: prefer full teardown or full completion from captured state over an inconsistent middle.
- **PE wipe is one-way in practice.** Without the loader-retained pristine header, diagnostics, crash analysis, and even self-unload can degrade; treat the retained copy as a required part of the step, not an accessory.
- **Timestamp uniqueness cuts both ways.** The cleaner notes in the base manual warn timestamps remain forensic signals; a bundle that wipes names but leaves a distinctive timestamp in any surviving structure has renamed the evidence.

### Combine matrix

| Pairing | How they compose | Watch-out |
|---|---|---|
| `driver_stealth_mechanisms` + `driver-trace-cleaner` | This skill orders smoke→PiDDB→unloaded→consistency→wipe→spoof; the cleaner owns per-build layouts | One pack source of truth — do not fork offsets between the two skills |
| `driver_stealth_mechanisms` + `byovd-loader` | Loader stops/unloads the helper; bundle then cleans both helper and payload residue | Helper unload creates its own `MmUnloadedDrivers` entry moments before cleaning; capture after unload, not before |
| `driver_stealth_mechanisms` + `callback-stripper` | Bundle handles load residue; stripper handles event visibility | Independent layers: a clean module list with live AC callbacks is still observed |
| `driver_stealth_mechanisms` + `return-address-spoof` | Spoof edges are the bundle's final step, verified by stack walk | Verify per call site; one spoofed path does not cover the payload |
| `driver_stealth_mechanisms` + `driver-signature-surface` | Signature surface decides load path; stealth bundle only runs on a path that already loaded | Stealth never converts an unsigned load into a trusted one; HVCI denial stops the bundle |
| `driver_stealth_mechanisms` + `pte-hook-engine` | PTE hooks keep original pages clean for integrity scanners — complementary to header wipe | PTE-remapped trampolines are executable pages a scanner may still walk; verify under the hook, not before it |
