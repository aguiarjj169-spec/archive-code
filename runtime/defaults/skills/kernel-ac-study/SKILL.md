---
id: kernel-ac-study
name: kernel-ac-study
description: Study patterns from open kernel AC (donnaskiez/ac): integrity, NMI/APC/DPC stackwalk, EPT detection, DMA scan, handle stripping. Trigger on kernel AC, stackwalk, EPT detection, DMA scan.
---

# Kernel AC Study

## Goal
Mechanisms in kernel AC: integrity, stackwalk, EPT detect.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Map mechanisms to mitigations; write residual risk.

## Verification
Checklist complete before coding hooks.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Open AC ≠ vendor AC.

## Combine with
`return-address-spoof`.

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


## Maturity appendix — kernel-ac-study

### Prerequisites and environment matrix
This skill is an analysis skill: its output is a mechanism inventory with residual-risk lines, produced before any hook or driver is written. The matrix below records the lab facts that make the inventory interpretable. An inventory without the AC build it was written against expires silently.

| Item | How to obtain | Why kernel-ac-study needs it |
|---|---|---|
| Windows build (`winver`, `ntoskrnl` version) | `winver`; file properties on `ntoskrnl.exe` | Kernel structures the AC walks (EPROCESS, handle tables, callback lists) are per-build; a mechanism note against build A does not transfer offsets to build B |
| AC name, driver/service names, versions observed | Lab process/service enumeration; driver file versions on disk | "Kernel AC present" is not a mechanism. Names+versions make the inventory falsifiable and re-runnable |
| Loaded driver list at analysis time | `driverquery`, WinDbg `lm`, or Process Hacker/System Informer modules view | Baseline for PiDDB/module-list comparisons; your own test driver must be distinguishable from AC components |
| HVCI / Memory Integrity, Secure Boot, Hyper-V state | `msinfo32` Device Guard section; `Confirm-SecureBootUEFI` | Determines whether EPT-based and PTE-based mitigations are even loadable in the lab config |
| Symbols source for the exact build | Microsoft symbol server path configured in WinDbg (`srv*C:\symbols*https://msdl.microsoft.com/download/symbols`) | Stackwalk and handle-table analysis without matching PDBs produces confident garbage; record symbol server and whether `!sym noisy` was clean |
| Debugger setup | KD over network/serial to a lab VM; `!analyze`, `dt`, `!process`, `!handle` fluency | NMI/stackwalk behavior is observed live; you cannot study a stackwalk from a datasheet |
| Open-AC reference pin | Commit hash of the donnaskiez/ac tree (or equivalent open kernel AC you cloned) | Open-AC code is the hypothesis source; pin it like any other dependency, re-derive on bump |
| Test process/process tree | A sacrificial lab process you may open, protect (PPL simulation where applicable), and inspect | Handle-stripping and callback behavior need a defined target; never first-test against the game process |

Minimum vocabulary before starting: IRQL levels and what each forbids (pageable vs nonpaged, blocking calls), APC/DPC deferred execution context, NMI delivery, `KAPC`/thread alertability for kernel APCs (`KeInsertQueueApc` family), callback registration APIs (`PsSetCreateProcessNotifyRoutineEx`, `PsSetCreateThreadNotifyRoutine`, `PsSetLoadImageNotifyRoutine`, `ObRegisterCallbacks`, `CmRegisterCallbackEx`), and the handle manager's granted-access semantics. If any of these is unfamiliar, study that mechanism's Microsoft Learn page first; the open AC source assumes them.

### Reference repositories — how to read them
**donnaskiez/ac (open kernel AC study tree).** Read it as a catalog of mechanisms, not as a vendor AC. For each subsystem directory/file, answer four questions in notes: (1) What does it register or allocate at driver load? (2) What event causes its callback/handler to run, at what IRQL, on which processor? (3) What does it compare against (hash baselines, allowlists, structure snapshots)? (4) What is the failure action (log, strip, bugcheck, silently continue)? A mechanism you cannot answer (2) for is a mechanism whose race conditions you do not understand yet.

Read order that works:
1. `DriverEntry`-equivalent and load path: every registration call, in order. This is the inventory skeleton; later sections hang off it.
2. Callback bodies, in registration order. For each: IRQL at entry, what it locks, what it reads, what it writes, whether it can block.
3. Integrity routines: what memory is hashed/scanned, when (periodic timer? notify-driven? on-demand IOCTL?), and how the expected value is obtained (embedded constant, computed at load, queried from usermode).
4. Stackwalk routines: which trigger (NMI handler, APC/DPC injection, watchdog), which threads' stacks are walked, what frames are accepted/rejected, and what happens on walk failure (ignore, log, escalate).
5. EPT/DMA detection routines: what CPUID/timing/MSR state is probed, what bus/device enumeration is performed, and the exact comparison that turns a probe into a verdict.
6. Handle-protection routines: which access masks are stripped, for which caller/target pairs, via `ObRegisterCallbacks` pre-operation callbacks and/or direct handle-table work, and under what lock.

Cross-reference discipline: the open AC is a *study target*. Vendor ACs (EAC/BE-class) implement overlapping mechanisms with different triggers, IRQLs, and verdict thresholds. Every mechanism note gets two columns: "observed in open AC at pin X" and "observed in lab vendor AC build Y (how obtained)". A cell filled from a blog post is marked as such; unmarked hearsay is how inventories rot.

Supporting references already in this pack's index: Microsoft Learn for callback/handle APIs, Intel SDM Vol. 3 for EPT/VMX probe semantics, `ac-surface-map` for per-title surface enumeration format, `object-handle-surgery` for handle-table mechanics the AC manipulates, `return-address-spoof` for the frame-level mitigation the stackwalk sections motivate.

### Implementation/analysis playbook
**Step 1 — Load-path inventory.** Enumerate every registration the AC study driver makes, with API, callback function, and context. Output: a table, one row per registration. If a mechanism has no registration (pure periodic scan), note the timer/work-item/DPC that drives it instead.

**Step 2 — Trigger and IRQL map.** For each callback/handler row, add: trigger event, IRQL, processor affinity (any CPU / specific), lock state, and whether the path can fault in pageable memory. Kernel mechanisms that run at DISPATCH_LEVEL or in NMI context operate under constraints your mitigations must respect — a mitigation that requires PASSIVE_LEVEL locks is dead on arrival in an NMI handler.

**Step 3 — Integrity mechanism classification.** Classify each integrity check into exactly one bucket: (a) code-byte hashing of a driver/game image, (b) callback-list membership/ordering checks, (c) module-list consistency (loaded module list vs PiDDB vs directory entries), (d) stack-frame validation (return addresses must land in expected images/ranges), (e) handle/access-mask policy checks. Each bucket has a different mitigation family; mixing them in one "integrity" line hides the design decision.

**Step 4 — Stackwalk deep-read.** For the stackwalk subsystem, trace: trigger → target thread selection → walk mechanism (frame-pointer chain, unwind metadata via `RtlLookupFunctionEntry`/`RtlVirtualUnwind` equivalents, or manual `CONTEXT` capture) → acceptance predicate → verdict action. Note explicitly whether the walk runs in the walked thread's context (APC/DPC injected) or remotely (NMI on another processor reading the target's stack memory). Remote walks see a stack that is concurrently mutating; acceptance predicates must tolerate that, and your mitigations inherit the tolerance window — record it.

**Step 5 — EPT-presence probe classification.** Enumerate each probe: CPUID hypervisor bit (leaf 1 ECX bit 31), hypervisor leaf range 0x40000000+, timing deltas (CPUID/RDTSC serialization costs), VMX MSR accessibility (`IA32_VMX_BASIC` etc. readable?), EPT misconfiguration/violation handling differences. For each, record what a *correctly configured Type-2 hypervisor* (your lab's matrix-rs/hvpp-class build) returns versus bare metal. Probes you have not run against your own HV are unknowns, not passes.

**Step 6 — DMA/device scan classification.** Note enumeration source (PCI configuration space, setupapi-equivalent kernel queries, firmware tables), what device classes are flagged, and the IOMMU assumption. Software-mechanism translation: DMA detection is a policy/capability statement (IOMMU on/off, device authorization); a Ring 0 mitigation cannot make a DMA device invisible to a kernel enumerating bus devices. Record this as a hard limit in the inventory, not as a deferred item.

**Step 7 — Handle-stripping map.** For handle protection: caller identity test (image name? signer? process ID list?), target test (protected process list), access-mask operation (grant reduced mask in pre-operation callback, or post-hoc table edit), and failure mode when the callback itself is stripped (`callback-stripper` territory — note the interaction, do not duplicate that skill here).

**Step 8 — Residual-risk lines.** One line per mechanism: "If we do X, mechanism M still observes Y at trigger T." No mechanism gets a pass without a trigger. This step's output is the input to choosing mitigations in sibling skills (return-address spoofing for stackwalk rows, callback stripping for callback rows, cleaner work for module-list rows).

Mechanism-to-mitigation quick map (detail lives in the sibling skills):
| Mechanism bucket | Primary mitigation skills | Residual that survives mitigation |
|---|---|---|
| Code-byte hashing | `pte-hook-engine`, `ept-stealth-hooks` | Timing of hash vs hook view; execute-view vs read-view divergence probes |
| Callback-list checks | `callback-stripper` | Re-registration; missing-callback as signal |
| Module-list/PiDDB consistency | `driver-trace-cleaner` | Timestamp/forensic residue; memory-scan for unlinked code |
| Stackwalk (NMI/APC/DPC) | `return-address-spoof` | Walk-depth limits; walks of idle/system threads you do not control |
| EPT-presence probes | `hypervisor-ring-minus1` family | Timing channels; CPUID consistency across leaves |
| DMA scan | Platform policy (`secure-boot-tpm-surface`) | Hardware capability; no software mitigation |
| Handle stripping | `object-handle-surgery` | Kernel-path-only access; callback telemetry on the table |


### Worked Example 1 — Reading a stackwalk subsystem end to end
Setup: lab VM, study AC driver loaded, WinDbg KD attached, symbols verified against the exact `ntoskrnl`.

Trace to perform and record:
1. From the load-path inventory, find the stackwalk trigger registration. Common shapes: an NMI handler registered via the kernel's NMI support, a periodic DPC/work item, or APC injection into a chosen thread. Record which processor the handler runs on and whether the target thread is stopped, frozen, or live during the walk.
2. In WinDbg, break on the walk entry (symbol or signature-resolved address from your version table — never a remembered RVA). Capture: IRQL, current processor, target thread (`!thread`, `ETHREAD` with `Cid`, `Win32StartAddress`), and the walker's first frames.
3. Step the acceptance predicate. For each frame, record the image the return address lands in (module base+RVA via `lm`), and whether `RtlLookupFunctionEntry`-class unwind succeeds for that frame. Note the depth limit and the first frame that would fail your own driver's frames.
4. Verdict test: in the lab only, place a call through a test driver frame whose return address is your manually mapped image. Observe whether the study AC logs, strips a handle, or ignores — and whether the verdict differs for NMI-triggered versus periodic-triggered walks. That difference is a design input for `return-address-spoof`: spoofing that satisfies a periodic walk but not an NMI walk is partial coverage, stated plainly.

Deliverable: the Step-2/3 trace table plus the verdict matrix (trigger × frame origin × outcome). This table, not intuition, sizes the spoofing work.

### Worked Example 2 — EPT-presence probe diff: bare metal vs lab hypervisor
Goal: replace folklore ("EPT hooks are invisible") with a per-probe diff table.

Procedure:
1. Build the probe harness in a lab driver/usermode pair: CPUID leaves 1, 7 (sub 0/1), 0x40000000–0x40000010 (max hypervisor leaf and vendor string), 0x15/0x16 timing leaves; `RDTSCP`/`CPUID` timing loop (serialized, median of N); RDMSR attempts on VMX capability MSRs with exception handling around each (a faulting RDMSR is itself data — record fault vs value); `IA32_MTRRCAP`/`IA32_PAT` reads.
2. Run bare-metal (Hyper-V off, no Type-2 HV) and capture full output. This is baseline B.
3. Load your lab Type-2 hypervisor (matrix-rs/hvpp-class per ENVIRONMENT.md) and re-run. Diff field by field. Classify each diff: (a) presence-revealing by design (hypervisor bit set — decide policy deliberately with `hypervisor-ring-minus1`), (b) inconsistency (leaf 1 claims a feature leaf 7 contradicts — fixable defect), (c) timing (deltas within noise vs an order of magnitude — measure distribution, not single samples).
4. For every (b), fix the dispatcher/VMCS emulation before any feature work; inconsistency between leaves is the probe vendors actually threshold on, because real silicon never ships it.
5. Re-run after fixes; the diff table with zero (b) rows is the verification artifact. Remaining (a)/(c) rows become residual-risk lines in Step 8 of the playbook.

Numbers discipline: timing rows report median and p95 over at least 1000 serialized iterations per configuration, same binary, same machine, AC study driver present in both runs (its own overhead is part of baseline noise).

### Troubleshooting table
| Symptom in analysis | Likely cause | First check | Correct response |
|---|---|---|---|
| Symbols mismatch, `dt` fields garbage | PDB for different build than loaded `ntoskrnl` | `!version`/file version vs symbol path; `lm` timestamps | Fix symbol path/build pin before any conclusion; discard traces taken under mismatched symbols |
| Stackwalk verdict irreproducible | Walk races live thread mutation; outcome depends on when in the walk the thread ran | Trigger type (NMI remote vs APC in-context) recorded per run? | Re-run with trigger column; treat single-run verdicts as samples, need the matrix |
| Integrity alarm fires with no hooks installed | Baseline drift: Windows update changed a hashed image | Hash targets vs current file hashes on disk | Re-baseline per build; an inventory against stale baselines flags Windows itself |
| Handle test: OpenProcess fails, table shows access granted | Ob callback denying or PPL signer gate before table consultation | Pre-operation callback presence; target protection level (`PsIsProtectedProcess` equivalent in debugger) | Mechanism is policy-layer, not table-layer; route to `object-handle-surgery` classification, do not edit the table to "fix" policy |
| EPT probe diff huge on one leaf only | Dispatcher arm synthesizing that leaf inconsistently with pass-through leaves | Leaf table in dispatcher vs baseline B | Fix per-leaf consistency (Worked Example 2 step 4); never patch one leaf by folklore |
| AC study driver bugchecks the lab VM on load | Study driver built for different Windows build / missing feature gate in YOUR lab config | Environment matrix vs driver build notes | Treat as environment defect; a crashed study baseline teaches nothing about mechanisms |
| DMA scan flags lab VM's virtual devices | Enumeration sees hypervisor-provided PCI devices in VM | Device list vs bare-metal device list | Record as VM-environment artifact; bare-metal re-test required before any DMA claim |

### Verification harness/checklist
- [ ] Environment matrix complete; symbol cleanliness proven (`!sym noisy` quiet, one `dt` of a known structure sane).
- [ ] Load-path inventory table exists: every registration, trigger, IRQL, verdict action — no mechanism described only by brand name.
- [ ] Each mechanism classified into exactly one bucket (Step 3); unclassifiable mechanisms listed as open questions, not silently dropped.
- [ ] Stackwalk verdict matrix measured (trigger × frame origin), not inferred from source alone.
- [ ] EPT-probe diff table measured bare-metal vs lab HV, zero inconsistency-class rows, timing rows with distributions.
- [ ] Handle map tested on a sacrificial process: caller/target/mask rows match debugger get/WinDbg observations.
- [ ] Residual-risk line written per mechanism naming the surviving observation and its trigger.
- [ ] Inventory header records: Windows build, AC name+version, study-tree pin, date. Older inventories are marked superseded, never edited in place to look current.

### Limits and failure modes
Open AC ≠ vendor AC is the standing limit of this skill, and it is quantitative, not rhetorical: triggers, thresholds, and verdict actions differ, and vendor drivers add mechanisms (server-attested telemetry, hardware-backed checks) with no open-source analogue. The inventory method transfers; specific verdicts do not. Any sentence of the form "EAC/BE does not do X because the study AC doesn't" is a review-rejectable defect in work produced under this skill.

Race-condition limit: NMI-remote and periodic walks observe concurrently mutating stacks and lists. Mechanism notes must state the synchronization the AC uses (freeze, snapshot, tolerance) or record "unknown — races unresolved in lab time available". Mitigations designed against a snapshot model fail against a live-walk model and vice versa.

Scale limit: this skill inventories kernel mechanisms. Usermode scanning services, screenshot/overlay checks, and server-side statistics are `game-security-layer`/`ac-surface-map` territory; a kernel-only inventory presented as a whole-title assessment understates layers 5–6 by construction.

### Combine matrix
| Need | Combine with | Why |
|---|---|---|
| Frame-level spoofing design from stackwalk rows | `return-address-spoof` | Gadget selection and walk-depth trade-offs |
| Handle-table mechanics behind stripping rows | `object-handle-surgery` | Table layout, PPL policy, safe enumeration |
| Callback neutralization design | `callback-stripper` | Registration-side surgery for callback rows |
| Per-title surface list this inventory feeds | `ac-surface-map`, `game-security-layer` | Brand/build enumeration format and ring choice |
| EPT-hook mitigations for integrity rows | `ept-stealth-hooks`, `pte-hook-engine` | Execute/read view divergence design |
| Module/PiDDB residue for consistency rows | `driver-trace-cleaner` | Cleaner structure packs per build |
| Hypervisor presence policy for probe rows | `hypervisor-ring-minus1`, `matrix-rs-patterns` | CPUID/timing policy is a hypervisor design decision |
