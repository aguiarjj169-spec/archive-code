---
id: ring0-kernel-cheat
name: ring0-kernel-cheat
description: Deep Ring-0 kernel cheat development and exploitation. WDK drivers, physical memory, PTE manipulation, callback stripping, object manager surgery, handle table, token, CR3, return-address spoofing, BYOVD loaders, PatchGuard-aware techniques, EAC/BE kernel surface. Trigger on kernel driver, Ring 0, WDK, PTE, callback, ObRegisterCallbacks, PsSetCreateProcessNotifyRoutine, physical R/W, CR3, BYOVD, kdmapper, spoof call, cleaner.
---

# Ring-0 Kernel Cheat Posture

## Goal
Define the default kernel-mode stance for Archive cheat work: minimal surface, verified bring-up, stealth as post-condition.

## Default stack
1. Manual-map payload driver
2. PTE communication bridge
3. Physical R/W
4. Cleaners + optional return spoof
5. Usermode client for game logic

## PatchGuard
Avoid reckless SSDT/inline patches on critical ntos paths. Prefer EPT-assisted or narrowly scoped techniques when PG is in play.

## HVCI / VBS
Document on/off. Designs requiring unsigned executable kernel memory must state this up front.

## Agent contract
Start from `kernel-cheat-pipeline` and specialize; do not open with random hooks.

## Canonical reference map (work from these, do not invent architecture)

### Kernel drivers / WDK
- Microsoft WDK documentation — DriverEntry, IRQL, NTSTATUS, IOCTL, KMDF vs WDM
- microsoft/windows-drivers-rs — https://github.com/microsoft/windows-drivers-rs
- apriorit/wdm-driver-example-rs — https://github.com/apriorit/wdm-driver-example-rs
- build-cpp/wdk_template — https://github.com/build-cpp/wdk_template
- Windows kernel debugging with WinDbg (module list, process CR3, PTE inspection)

### Manual map / BYOVD research
- Public kdmapper-style loaders and writeups (treat as research; re-verify IOCTL surfaces per driver build)
- Vulnerable driver lists published by researchers (only for lab systems you own)

### Hypervisors
- tandasat/barevisor — https://github.com/tandasat/barevisor
- memN0ps/illusion-rs — https://github.com/memN0ps/illusion-rs
- tandasat/MiniVisorPkg — https://github.com/tandasat/MiniVisorPkg
- wbenny/hvpp — https://github.com/wbenny/hvpp
- tandasat/HyperPlatform — https://github.com/tandasat/HyperPlatform
- memN0ps/matrix-rs — https://github.com/memN0ps/matrix-rs
- Bareflank/hypervisor — https://github.com/Bareflank/hypervisor
- Intel SDM Vol 3 — VMX, VMCS, EPT
- AMD APM — SVM, VMCB, NPT

### Trust / signing / measured boot (field constraints)
- Microsoft docs: Secure Boot overview, Code Integrity, HVCI / Memory Integrity
- TPM 2.0 concepts (PCRs, measured boot) — what software can query vs hardware root of trust
- Driver signature policy (test-signing lab vs production)
- SMBIOS/WMI/disk/NIC query APIs commonly abused for HWID (always re-verify per title)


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



## Expansion v2 — Ring-0 posture manual

### Prerequisites and environment matrix

Ring 0 is where a mistaken assumption becomes a bugcheck, not a failed
process exit. Fill this matrix from the lab machine before choosing any
technique; every row changes which techniques are even available:

| Item | How to obtain it | Posture consequence |
|---|---|---|
| Windows build + `ntoskrnl` timestamp | `winver`; recorded in `signatures/<build>.json` | EPROCESS/CR3 fields, PiDDB layout, gadget and `MiGetPteAddress` signatures are per-build |
| PatchGuard presence | Assume present on supported client/server x64 unless the exact build is proven otherwise | No SSDT or critical-path inline patching as a default; narrow PTE/EPT-scoped techniques only |
| HVCI / Memory Integrity | `msinfo32` → Device Security; ENVIRONMENT.md | Unsigned executable kernel memory, and some mapping strategies, are refused — state this up front |
| Secure Boot | Firmware/lab VM setting | Affects EFI-early HV load and CI policy; not a field toggle |
| Hyper-V / VBS | `msinfo32`, `bcdedit` hypervisorlaunchtype in lab notes | VBS/HVCI policy stack, possible Type-1 conflicts with a Type-2 HV |
| Test-signing | Lab only | Permits service-load iteration; says nothing about field load path |
| Game build + AC modules observed | `ac-surface-map` inventory, dated | Decides whether EAC/BE-style kernel surface is usermode-only or kernel-resident in practice |
| Crash-dump configuration | Lab VM settings | Kernel work without dumps is blind work; confirm a dump path before first load |

Toolchain: one WDK for the kernel build (C++ template or Rust crates named
in the body), WinDbg with a working kernel connection to a snapshot-able
lab VM, and PDB symbols for the exact Windows build under test. A second
machine or VM at the same build is the rollback plan; a snapshot that has
never been restored is not.

### Reference repositories — how to read them

- https://github.com/microsoft/windows-drivers-rs — Official Rust path.
  Read for `DriverEntry` packaging, `build.rs`/WDK wiring, and WDM/KMDF
  surface mapping. The resulting `.sys` obeys the same CI/HVCI rules as a
  C++ driver; Rust changes the authoring language, not the trust model.
- https://github.com/apriorit/wdm-driver-example-rs — Minimal WDM skeleton
  (entry, unload, INF, cargo-make). Use as the starting skeleton; add
  resolve-cache, PTE bridge, and physical R/W subsystems one at a time,
  each behind its own gate.
- https://github.com/build-cpp/wdk_template — CMake + WDK C++ template
  without legacy solution bloat. Preferred when one `shared/protocol.h`
  is compiled into both `.sys` and the usermode client.
- Microsoft WDK documentation (DriverEntry, IRQL, NTSTATUS, IOCTL,
  POOL_TYPE, KMDF vs WDM) — Canonical for allocation IRQL, pageable vs
  nonpaged rules, and object/handle lifetime. Any subsystem design that
  contradicts WDK IRQL rules is rejected at review.
- https://github.com/wbenny/hvpp — Modern C++ Type-2 HV. Read for the
  high-IRQL memory-manager constraints and the 2MB→4K split discipline
  that Ring-0 PTE work also needs. This is reference posture for the
  escalation path, not a default dependency.
- https://github.com/tandasat/HyperPlatform — Pedagogical Type-2 layout;
  read the multiprocessor bring-up and identity-EPT structure before
  thinning anything into a cheat-specific HV.
- https://github.com/tandasat/barevisor ,
  https://github.com/memN0ps/illusion-rs ,
  https://github.com/tandasat/MiniVisorPkg ,
  https://github.com/memN0ps/matrix-rs ,
  https://github.com/Bareflank/hypervisor — Escalation references only.
  Pick exactly one load model (Type-2 vs UEFI-early) when evidence
  demands it; do not stack hypervisors.
- Intel SDM Vol 3 (VMX, VMCS, EPT) / AMD APM (SVM, VMCB, NPT) — Ground
  truth for EPT/NPT claims, `INVEPT`/`INVLPGA` discipline, and TLB
  shootdown obligations that also apply to guest PTE remapping.
- Public kdmapper-style loaders (named in the body as research): read
  for the manual-map sequence and the vulnerable-driver primitive
  contract only. Re-verify every IOCTL surface against the exact helper
  driver build on your own lab system; never paste a loader's IoControl
  codes into a pipeline unchecked.

### Implementation playbook

Derived from the default stack in the body: manual-map payload, PTE
bridge, physical R/W, cleaners + optional return spoof, usermode client.
The Ring-0 posture adds the audit and guard steps around that stack.

1. **Write the ENVIRONMENT.md row first.** Windows build, Secure Boot,
   HVCI/VBS, test-signing, game build, AC modules. If HVCI is on and the
   design needs unsigned executable kernel memory, the design is wrong
   for that machine — change the load model, do not "try it anyway".
2. **Skeleton with a resolve cache.** `DriverEntry` resolves every
   pattern once (PTE helper, EPROCESS offsets, PiDDB/unloaded locations,
   gadget), caches function pointers, and fails closed on any
   multiple/ambiguous match. Nothing pattern-scans on a hot path.
3. **IRQL contract per subsystem.** State, in code comments at the top of
   each file, the IRQL the code runs at, whether its memory is pageable,
   and which allocations happen at PASSIVE_LEVEL before raising. No
   pageable dereference, no passive wait at elevated IRQL.
4. **Install the bridge narrowly.** PTE-hook the chosen dxgkrnl path
   (`pte-hook-engine`): split 2MB→4KB first, reject nested/existing
   detours, atomic PFN publish, `invlpg` plus shootdown consideration.
   Non-magic callers pass through to the original handler unchanged.
5. **Physical R/W behind the bridge** (`physical-memory-rw`): CR3 from a
   kernel-verified EPROCESS, canonical-VA rejection, page-chunked copies,
   partial length + NTSTATUS on mid-range failure.
6. **PatchGuard audit before any patch-shaped step.** Enumerate what
   would be written, where, and whether the write targets a PG-protected
   structure or code page. SSDT/inline patching of critical ntos paths is
   rejected by default; if a technique needs it, the escalation answer is
   EPT-scoped (`ept-stealth-hooks`), not a quieter SSDT write.
7. **Callback and object surface, measured not assumed.** Use WinDbg and
   the WDK object documentation to inventory `PsSetCreateProcessNotifyRoutine`
   callbacks, `ObRegisterCallbacks` altitude entries, and handle tables
   relevant to the title. Stripping (`callback-stripper`,
   `object-handle-surgery`) is applied only where a measured AC surface
   justifies it, with the before/after inventory saved.
8. **Stealth as post-condition.** Cleaner (`driver-trace-cleaner`) once,
   post-map, strict order; return spoof (`return-address-spoof`) only on
   edges seen in AC stack samples. Verify with dumps, not assertions.
9. **Ordered teardown.** Stop accepting bridge requests, restore original
   PFN, confirm remote CPUs observe the restore, quiesce threaded
   submitters, then free trampoline/pool. Zero sensitive buffers.

### Worked Example 1 — guarded DriverEntry/unload skeleton

```cpp
// kernel/src/entry.cpp — resolve-once, fail-closed, ordered teardown
#include <ntifs.h>

extern "C" DRIVER_UNLOAD   g_Unload;
extern "C" NTSTATUS DriverEntry(PDRIVER_OBJECT DriverObject, PUNICODE_STRING) {
    DriverObject->DriverUnload = g_Unload;

    // 1) Resolve for THIS build; any failure aborts the load.
    if (!ResolveSignaturesForBuild())        // MiGetPteAddress, EPROCESS, PiDDB...
        return STATUS_NOT_SUPPORTED;          // caller learns nothing half-installed
    if (!FindSingleGadget())                  // return-address-spoof prerequisite
        return STATUS_NOT_SUPPORTED;

    // 2) Bridge before R/W; pass-through is part of correctness, not polish.
    NTSTATUS st = PteBridgeInstall();         // split large pages, atomic publish
    if (!NT_SUCCESS(st)) return st;

    // 3) Physical R/W is registered only after the bridge answers ping.
    return PhysicalRwRegister();              // CMD_READ/WRITE/... per shared header
}

extern "C" void DriverCleanup(PDRIVER_OBJECT) {
    PteBridgeRemove();                        // restore PFN, invlpg/shootdown
    PhysicalRwQuiesce();                      // stop submitters before frees
    PerformCleanupRestorePoint();             // undo cleaner policy if it owned state
    // trampoline/pool freed only by the owners above, after quiesce
}
```

Key invariants: resolution happens once at PASSIVE_LEVEL in entry;
`DriverCleanup` reverses install order; a failed `PteBridgeInstall`
returns before R/W registration so the usermode client never sees a
half-live protocol.

### Worked Example 2 — pre-install surface audit (WinDbg, lab)

Before enabling any callback/object technique, capture the surface:

```
kd> lm t ntoskrnl dxgkrnl            // exact build under test; record timestamps
kd> !process 0 0 <game.exe>          // EPROCESS, DirectoryTableBase (masked: & ~0xFFF)
kd> !handle 0xffffffffffffffff 7 <pid> performancetrace   // lab handle listing spot-check
kd> dt nt!_EPROCESS <addr> DirectoryTableBase KernelDirectoryTableBase
```

Save the output into `docs/SURFACE_<date>.md` with the AC module list.
Then, and only then, decide: are notify callbacks actually present for
this title (`callback-stripper`)? Is a handle-stripping posture needed
(`object-handle-surgery`)? Is the blocker integrity rather than
callbacks (→ EPT escalation)? An audit that ends in "install everything
anyway" is a failed audit. Re-run the same commands after the build is
live and diff: the delta list is the review artifact.

### Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Bugcheck minutes after load, no clear faulting frame | PG-timed structure patch, or pageable memory touched at raised IRQL | Audit writes against PG-protected structures; move dereferences to PASSIVE or nonpaged pools; re-test under Driver Verifier basic settings |
| Load refused on this machine, works in lab VM | HVCI/Code Integrity blocking executable mapping or the load path itself | Record HVCI state; change load model (manual-map research path / signed story); never present test-signing as the field fix |
| Bridge ping works, legitimate OS graphics path glitches | Missing magic pass-through consumed a real caller | Non-magic requests must reach the saved original handler; add a no-magic regression call to the harness |
| `STATUS_NOT_SUPPORTED` at entry every boot | Signature pack stale after cumulative update, or multiple matches | New per-build signature entry; fail-closed is correct behaviour — re-measure, do not widen masks blindly |
| Reads through CR3 return kernel-looking junk for a user address | KernelDirectoryTableBase used for a user VA, or CR3 PCID/PWT bits not masked | Mask CR3 to page alignment; use DirectoryTableBase for user VAs, kernel DTB only for kernel VAs |
| Callback strip applied, game/AC now crashes on notify | Stripped a routine the title or OS still dispatches | Restore from the saved before-inventory; strip is evidence-gated, one routine family at a time, with unload restore |
| Teardown hangs on close | Submitter threads still active while pools freed | Quiesce producers first, join/wait, then free — the entry.cpp order above exists for this |
| "Undetectable" in a report | Claim without AC name, date, and dump evidence | Reject in review; posture output is an inventory + verification dump, not an adjective |

### Verification harness / checklist

1. ENVIRONMENT.md complete; snapshot taken and one restore rehearsed.
2. Clean WDK build from the named template; no invented offsets anywhere
   in the tree (grep for hardcoded RVAs outside `signatures/*.json`).
3. Driver Verifier (basic: pool tracking, IRQL checks, deadlock detection
   as appropriate for the build) enabled for one soak cycle in lab —
   verifier findings are bugs to fix, not noise to disable.
4. Bridge: ping ×100, no-magic pass-through call, multicore stress with
   no stale-TLB execution of the old path.
5. R/W: known-buffer pattern test, cross-page range, dead-PID error path.
6. Surface diff: WinDbg before/after inventories match the intended
   delta and nothing else; cleaner dump shows no mapper helper.
7. Stack check (`return-address-spoof` verification) on the observed edge.
8. Ordered teardown ×3 load/unload cycles, 5-minute idle each, dumps
   configured and empty of new bugchecks.
9. Release sweep: no debug prints, no lab-only commands, README states
   the Windows/HVCI assumptions honestly.

### Limits and failure modes

- Ring 0 does not confer invisibility. Module lists, pool tags, threads,
  callbacks, ETW, and hypervisor-level checks all survive a clean PTE
  hook; the posture is minimal surface plus verified consistency, not
  absence.
- PatchGuard and HVCI are policy engines with timers and integrity
  sweeps, not single checks at install time. A write that survives minute
  one can still be the bugcheck at minute twenty.
- Callback/handle surgery has blast radius beyond the target title:
  removing a notify routine affects every consumer of that list.
  Evidence-gated, reversible, inventoried — or not done.
- BYOVD/manual-map trust and vulnerable-driver availability rot over
  time (blocklists, revoked certs). A Ring-0 design that names no
  fallback load story is incomplete.
- Token/process-object manipulation from the description's trigger list
  is high-blast-radius surgery on live OS objects: process lifetime,
  rundown refs, and handle-table locks must be modelled first, ideally
  via `object-handle-surgery`, or the technique stays out of the build.
- Server-side and attestation-style decisions are not reachable from
  Ring 0 edits; do not claim otherwise in any report.

### Combine matrix

| Need | Combine with | Order / gate |
|---|---|---|
| Whole cheat stack | `kernel-cheat-pipeline` | This skill is the posture inside that pipeline; pipeline order still governs bring-up |
| Load path | `byovd-loader` | Primitive verified on lab system; helper unloaded, then cleaner |
| Bridge | `pte-hook-engine` | Install + ping gate before R/W registration |
| Memory access | `physical-memory-rw` | Known-buffer gate before game attach |
| Stack exposure | `return-address-spoof` | Only on measured NMI/APC/DPC edges |
| Forensic traces | `driver-trace-cleaner` | Once post-map, strict order, dump-verified |
| AC callbacks proven present | `callback-stripper` | After surface audit; reversible inventory saved |
| PPL/protected process access | `object-handle-surgery` | EPROCESS/handle model first; lab-only until proven |
| Integrity wall / PG pressure | `ept-stealth-hooks`, `uefi-hypervisor-bridge`, `hypervisor-ring-minus1` | Escalate on evidence; freeze the bridge ABI before HV work |
| Surface measurement | `ac-surface-map`, `kernel-ac-study` | Measure first; this skill's playbook consumes the inventory |

### Addendum — technique decision log (template to ship in docs)

Record one row per Ring-0 technique actually enabled, so review can reject
techniques that were never justified by the surface inventory:

| Technique | Measured trigger (AC module / surface note + date) | OS structure touched | Reversible? | Verification artifact |
|---|---|---|---|---|
| PTE bridge | pipeline bring-up order | guest PTE slot, trampoline page | yes: PFN restore in unload | body verify table + ping x100 |
| Physical R/W | CMD_READ gate | none written on host; target pages read | n/a (read); write is target data | known-buffer pattern harness |
| Callback strip | only if named in inventory | notify-routine list for that family | yes, from saved before-inventory | WinDbg before/after callback dump |
| Return spoof | named NMI/APC/DPC edge only | synthetic stack frame on that edge | yes: direct-call fallback | before/after `k` capture |

IRQL guard idiom used by every row above: capture KeGetCurrentIrql() at
subsystem entry in lab builds, DbgPrint it once per call site during the
soak, and assert pageable access only at PASSIVE_LEVEL and nonpaged
access at DISPATCH_LEVEL or below. A subsystem that cannot state its
IRQL in one sentence does not ship.
