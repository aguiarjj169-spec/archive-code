---
id: pte-hook-engine
name: pte-hook-engine
description: PTE-based code hooking engine for kernel stealth. Remap physical pages so original code stays clean for integrity scanners while CPU executes trampoline. Trigger on PTE hook, MiGetPteAddress, page remap, large page split, dxgkrnl hook.
---

# PTE Hook Engine

## Goal
Change what the CPU **fetches** at a virtual address without leaving patched bytes on the original physical page that many integrity scanners read.


## Reference repositories and pages (read before inventing structure)
- Microsoft WDK / kernel development docs (DriverEntry, IOCTL, KMDF/WDM)
- microsoft/windows-drivers-rs — official Rust WDM/KMDF crates (wdk-sys, wdk-build)
- apriorit/wdm-driver-example-rs — minimal Rust WDM template (entry, unload, INF)
- build-cpp/wdk_template — CMake + WDK C++ driver template
- kdmapper-style manual map loaders (public research; adapt, do not paste blindly)
- ntoskrnl pattern databases / PDB symbols for the exact Windows build under test
- Open educational kernel AC samples (e.g. donnaskiez/ac-style projects) for surface study only


## Background
x64 Windows uses hardware page tables. A PTE encodes PFN + flags. If you point the PTE at a different physical page that contains your trampoline, instruction fetch sees your code while a physical read of the old PFN can still show the pristine image.

## Resolve MiGetPteAddress (or equivalent)
- Pattern-scan `ntoskrnl.exe` for the internal helper used by the build.
- Do **not** hardcode one RVA across 22H2/23H2/24H2 and Server SKUs.
- Cache the function pointer at DriverEntry; never resolve on the hot path.

## Large pages
- If VA is covered by a 2MB page, **split** to 4KB before remapping a single instruction page.
- Failure to split → wrong granularity → bugcheck or silent miss.
- After split, re-read PTE and confirm 4K mapping.

## Install sequence
1. Allocate NonPaged executable page (align as required).
2. Copy original bytes from target VA (≥ stolen instruction length; account for partial opcodes).
3. Disassemble length carefully; do not truncate an instruction.
4. Write trampoline: typically `mov rax, imm64` + `jmp rax`, or a relative form if layout allows.
5. Build new PTE: preserve NX/U/S/etc. flags intentionally; replace PFN.
6. Atomic publish into the PTE slot.
7. `invlpg` on VA; consider TLB shootdown concerns on multicore (IPI strategy as needed).

## Communication target selection
Prefer a **rarely integrity-scraped** but reachable path from usermode, commonly discussed in public pipelines:
- dxgkrnl export used via `NtQueryCompositionSurfaceStatistics` / win32u composition family
- Always implement magic pass-through so non-cheat callers still function

## Verify
| Check | Expected |
|-------|----------|
| Read VA virtually after hook | trampoline bytes |
| Read old physical PFN | original content |
| Legitimate OS caller without magic | unchanged behavior |
| Multicore stress | no stale TLB execution of old path |

## Teardown
1. Restore original PFN.
2. invlpg / ensure remote CPUs observe restore.
3. Free trampoline page only after quiesce.
4. Fail closed if restore cannot be confirmed.

## PatchGuard / HVCI notes
- PTE games are still subject to higher-level integrity and HVCI policy.
- Do not assume “physical clean ⇒ invisible”.
- On HVCI systems, executable mapping rules may block your trampoline page — detect and report.

## Agent contract
Emit complete resolve + install + verify + teardown code paths. Include signature placeholders as named constants with a clear “fill per build” comment, never silent fake RVAs.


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



## Expansion v2 — PTE remap implementation manual

### Prerequisites and environment matrix

| Item | How to obtain it | Why the remap cares |
|---|---|---|
| Windows build (`winver`, `ntoskrnl`/`dxgkrnl` timestamps) | Lab VM info; signatures file header | `MiGetPteAddress` equivalent and export layout move per build; 22H2→24H2 RVAs are not portable |
| Page coverage of the target VA | WinDbg `!pte` on the target export | Determines whether a 2MB→4KB split is required before any single-page remap |
| HVCI / VBS state | `msinfo32`; ENVIRONMENT.md | May refuse the executable trampoline page outright — detect and report, do not force |
| Secure Boot / test-signing | Lab settings | Load-model constraints upstream (`kernel-cheat-pipeline`) |
| Legitimate callers of the target | Title/OS observation; composition call frequency | Pass-through correctness is a release gate, not an afterthought |
| CPU count | Lab VM settings | TLB shootdown / stale-execution risk scales with cores |
| Existing hooks on the target | Prologue byte check at install | Nested detours are unsupported in v1 (body): detect and abort |

Prerequisites in code terms: a live driver that has already resolved and
cached every helper at entry (no resolution on the hot path), a nonpaged
executable trampoline allocation strategy compatible with the machine's
HVCI policy, and a length disassembler for the stolen prologue. If any
of the three is missing, install nothing.

### Reference repositories — how to read them

- Microsoft WDK documentation (memory management, `Mi`-family internal
  usage notes where documented, IRQL, pool types) — Canonical for
  allocation IRQL and nonpaged executable memory rules. Internal helpers
  like `MiGetPteAddress` are pattern-resolved per build precisely
  because they are not stable exports.
- Intel SDM Vol 3, paging chapter (PTE format: PFN, NX, U/S, R/W, A/D,
  PAT; `INVLPG`; TLB shootdown obligations) — Ground truth for which
  flag bits you must preserve when you replace only the PFN, and for
  why a multicore publish needs more than a local `invlpg`.
- AMD APM, paging/NPT sections — Cross-check NX/PAT semantics on AMD;
  guest paging rules match, but confirm no vendor flag surprise before
  publishing a synthetic PTE.
- https://github.com/microsoft/windows-drivers-rs — Read for how Rust
  payloads bind the same WDK allocation/mapping calls; the PTE maths is
  language-identical.
- https://github.com/apriorit/wdm-driver-example-rs — Skeleton whose
  entry/unload you extend; teardown order (restore PFN → shootdown →
  free) belongs in its unload shape.
- https://github.com/build-cpp/wdk_template — C++ build home when the
  shared header and usermode probe compile together.
- https://github.com/wbenny/hvpp — Read its large-page/EPT-hook handling
  for the split-to-4K discipline: the same "wrong granularity = silent
  miss or bugcheck" failure exists in guest PTEs.
- https://github.com/tandasat/HyperPlatform — Identity-EPT and
  multiprocessor bring-up reading; useful model for reasoning about
  remote-CPU TLB observation delays.
- ntoskrnl pattern databases / PDB symbols for the exact build (named
  in the body) — Your source for the `MiGetPteAddress` signature. One
  verified signature per build in `signatures/<build>.json`; never a
  global RVA.

### Implementation playbook

1. **Resolve once, cache the pointer.** Pattern-scan `ntoskrnl.exe` for
   the build's PTE-address helper at `DriverEntry`; store the function
   pointer; fail closed on zero or multiple matches. The same rule
   applies to the dxgkrnl target export resolution.
2. **Inspect the target VA's coverage.** Walk or `!pte`-check: is the
   export backed by a 4KB page or inside a 2MB large page? If large,
   split to 4KB first (using the OS-supported split mechanism for the
   build), then re-read the PTE and confirm a 4K mapping exists before
   obtaining its address. Failure to split means wrong granularity:
   the remap would retarget 2MB, not one instruction page.
3. **Check for an existing detour.** Read the prologue bytes; if a
   jump/detour is already present (another product, a debugger, a prior
   failed install), abort. Nested hooks are unsupported in v1.
4. **Measure stolen bytes properly.** Length-decode from the entry
   point until at least the size of your inline jump/trampoline
   transfer, never truncating a multi-byte instruction (prefixes and
   VEX/EVEX forms included). Copy at least that many original bytes
   into the trampoline's replay tail, with RIP-relative fixups if the
   copied instructions reference RIP-relative operands — a verbatim
   copy executed from a different VA computes the wrong address.
5. **Build the trampoline page.** Allocate a nonpaged executable page,
   zero it, lay out: handler entry (your bridge logic or a stub that
   reaches it), then the replayed stolen instructions, then a jump back
   to `target + stolen_len`. The classic transfer form from the body is
   `mov rax, imm64` / `jmp rax` (12 bytes: `48 B8 <imm64> FF E0`) when
   a relative form does not fit; preserve/document every register the
   sequence clobbers — `rax` included — and save it if the handler
   needs the caller's value.
6. **Publish a new PTE, not a patched page.** Take the existing PTE
   value, replace only the PFN field with the trampoline page's PFN,
   and keep NX/U/S/R/W/A/D deliberately: if you clear NX on a page the
   policy expects non-executable (or set it on your trampoline), fetch
   faults or policy checks follow. Write the slot atomically (single
   aligned 8-byte store / interlocked exchange), so no CPU observes a
   torn entry.
7. **Shoot down TLBs.** `invlpg` locally, then handle the multicore
   reality the body flags: remote CPUs may still execute through a
   stale TLB entry pointing at the old PFN. Use an IPI-based shootdown
   strategy sized to the machine, and verify with a multicore stress
   call loop (each core invoking the target) before declaring install.
8. **Magic pass-through.** The handler's first act mirrors
   `kernel-cheat-pipeline`: without `ARCHIVE_MAGIC` in the expected
   argument slot, replay/transfer to the original implementation with
   untouched arguments and registers. Legitimate composition callers
   (`NtQueryCompositionSurfaceStatistics` family via win32u, per the
   body) must observe unchanged behaviour.
9. **Teardown is the mirror image.** Restore the original PFN by atomic
   exchange, `invlpg` + remote observation, quiesce in-flight handler
   executions (count or gate), only then free the trampoline page. If
   restore cannot be confirmed, fail closed and leave the hook inert
   rather than freeing memory CPUs may still fetch.

### Worked Example 1 — resolve, split-check, and publish

```cpp
// kernel/src/ptehook.cpp — install path (PASSIVE_LEVEL, entry-time only)
using MiGetPteAddress_t = PVOID (*)(PVOID Va);

static MiGetPteAddress_t g_MiGetPte = nullptr;   // cached once in DriverEntry
static volatile uint64_t* g_PteSlot = nullptr;    // slot for the target VA
static uint64_t            g_OrigPte = 0;
static PVOID               g_Trampoline = nullptr; // nonpaged exec page

NTSTATUS PteHookInstall(PVOID targetVa, SIZE_T trampolineSize) {
    // a) helper was resolved per-build; never hardcode an RVA fleet-wide
    PVOID pte = g_MiGetPte(targetVa);
    if (!pte) return STATUS_NOT_FOUND;
    g_PteSlot = (volatile uint64_t*)pte;
    g_OrigPte = *g_PteSlot;
    if (!(g_OrigPte & 1)) return STATUS_NOT_FOUND;            // not present

    // b) large-page check: PDE with PS set means 2MB coverage.
    //    Split to 4KB via the build's mechanism, then re-read the slot.
    if (IsLargePagePte(targetVa)) {                            // PD level, PS bit
        NTSTATUS st = SplitLargePage(targetVa);
        if (!NT_SUCCESS(st)) return st;
        g_OrigPte = *g_PteSlot;                                // now a 4K PTE
        if (g_OrigPte & 0x80) return STATUS_NOT_SUPPORTED;     // split failed
    }

    // c) existing detour => abort (nested hooks unsupported in v1)
    if (LooksLikeDetour(targetVa)) return STATUS_NOT_SUPPORTED;

    // d) trampoline: stolen prologue (length-decoded) + replay + jmp back
    g_Trampoline = ExAllocatePoolZero(NonPagedPoolNx /* per policy */,
                                      PAGE_SIZE, 'kThp');
    if (!g_Trampoline) return STATUS_INSUFFICIENT_RESOURCES;
    BuildTrampoline(g_Trampoline, targetVa);   // mov rax,imm64 / jmp rax in,
                                               // stolen insns + fixups, jmp back

    // e) publish: same flags, new PFN, one atomic 8-byte exchange
    uint64_t newPte = (g_OrigPte & ~0x000FFFFFFFFFF000ULL)
                    | (PhysOf(g_Trampoline) & 0x000FFFFFFFFFF000ULL);
    InterlockedExchange64((volatile LONG64*)g_PteSlot, (LONG64)newPte);

    // f) local invalidate now; remote shootdown before returning success
    __invlpg(targetVa);
    ShootdownVa(targetVa);                     // IPI strategy; verify under stress
    return STATUS_SUCCESS;
}
```

Names like `IsLargePagePte`/`SplitLargePage`/`ShootdownVa` are the
build-specific helpers your signature pack resolves; the contract —
split, confirm 4K, atomic publish, invalidate everywhere — is the
portable part.

### Worked Example 2 — verify the split-brain property, then tear down

The engine's entire claim is the body's verify table. Test it literally:

```cpp
// lab verification (kernel test command, compiled out of release)
bool VerifyPteHook(PVOID targetVa, uint64_t origPa) {
    // 1) Virtual read through the live VA must fetch trampoline bytes.
    if (memcmp(targetVa, ExpectedTrampolineBytes, 12) != 0) return false;
    // 2) Physical read of the ORIGINAL PFN must still be pristine.
    uint8_t physHead[16];
    if (!ReadPhysical(origPa, physHead, sizeof physHead)) return false;
    if (memcmp(physHead, OriginalPrologue, StolenLen) != 0) return false;
    // 3) A no-magic legitimate call must behave exactly as unhooked.
    if (!CallOriginalCompositionPath()) return false;
    // 4) Multicore: hammer the target from every logical CPU; any thread
    //    still executing the old PFN shows up as a pass-through anomaly.
    return StressAllCores(targetVa, /*magicCall=*/true);
}

NTSTATUS PteHookRemove(PVOID targetVa) {
    // restore first, free last — never the other order
    uint64_t prev = (uint64_t)InterlockedExchange64(
        (volatile LONG64*)g_PteSlot, (LONG64)g_OrigPte);
    __invlpg(targetVa);
    ShootdownVa(targetVa);
    if (*g_PteSlot != g_OrigPte) return STATUS_UNSUCCESSFUL;  // fail closed
    QuiesceHandlers();            // in-flight magic calls finish on this page
    ExFreePoolWithTag(g_Trampoline, 'kThp');
    g_Trampoline = nullptr;
    (void)prev;
    return STATUS_SUCCESS;
}
```

Release rule from the body: the verify command is a lab-only op and is
compiled out of release builds (the pipeline's "lab-only verify ops must
be compiled out" rule). Shipping it is a finding in review.

### Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Install returns success, target unchanged | PFN published for the wrong slot (large page unsplit, or helper resolved for another build) | Confirm 4K PTE after split; re-derive the helper signature; check `*g_PteSlot` PFN after publish |
| Bugcheck on first hooked call | Truncated instruction in stolen bytes, missing RIP-relative fixup, or trampoline NX under policy | Length-decode to an instruction boundary; fix up RIP-relative operands; match NX to the machine's executable policy and HVCI state |
| Random crashes on other cores only | Stale TLB still fetching old/new page inconsistently = incomplete shootdown | IPI shootdown for the VA on install and remove; multicore stress in the harness, not single-thread hope |
| Legitimate apps glitch after install | Pass-through missing; handler ate a non-magic caller | Compare magic first; non-magic → transfer to original with registers intact |
| Physical scan shows hook anyway | Scanner reads through the live VA, not the old PFN | Expected limit (see below): PTE remap defeats old-PFN readers only; do not oversell it in reports |
| Free-pool bugcheck at unload | Trampoline freed while a remote CPU was still inside the handler | Quiesce/count in-flight executions between restore and free; teardown order is non-negotiable |
| Works on 23H2 lab, dead on 24H2 | Helper RVAs/signatures drifted | Per-build signature pack; pattern must match exactly once or load fails closed |
| Nested-hook refusals forever | Another product or debugger detoured the target first | Abort is correct v1 behaviour; coordinate removal or choose another target — never stack |

### Verification harness / checklist

1. Signature pack: helper + target resolve to exactly one match each on
   this build; load aborts cleanly when a signature is deliberately
   broken in lab (negative test).
2. `!pte` before/after in WinDbg: 4KB coverage confirmed post-split,
   PFN changed, flags (NX/U/S) as intended.
3. Body verify table, all four rows: virtual = trampoline, old PFN =
   pristine, no-magic caller unchanged, multicore stress clean.
4. Ping ×100 through the magic path (`kernel-cheat-pipeline` gate).
5. Remove/reinstall cycle ×3 with syscalls flowing between; PFN and
   slot value return to the exact original PTE each time.
6. Negative tests: existing-detour target aborts; large-page target
   splits or aborts — no third outcome.
7. Driver Verifier basic soak with the hook live and callers hammering.
8. Teardown under load: remove while calls are in flight; zero
   use-after-free bugchecks; trampoline freed only after quiesce log.
9. Release sweep: verify op compiled out; no debug prints; signatures
   file versioned per Windows build.

### Limits and failure modes

- "Physical clean ⇒ invisible" is false, and the body says so: a checker
  reading via the live VA, walking page tables, or comparing against a
  known-good image through its own mapping sees the trampoline. The
  engine wins against old-PFN physical readers only.
- PatchGuard/HVCI policy sits above PTE mechanics. Executable-memory
  rules can refuse the trampoline page; PG can time its own integrity
  sweeps. Detect and report these instead of retrying writes.
- TLB shootdown on a busy multicore machine is a race window, not a
  formality: between publish and remote invalidation, cores diverge.
  Shorten the window (atomic publish, immediate shootdown) and measure
  it under stress rather than assuming it away.
- Large-page splits are one-way-ish operational events: re-merging is
  not assumed. Repeated split/remap cycles need idempotent bookkeeping
  (`g_OrigPte` is only meaningful once, per target).
- RIP-relative stolen instructions and position-dependent prologues are
  the classic silent-corruption path. If the prologue cannot be replayed
  faithfully, the correct outcome is abort, not a best-effort copy.
- The engine changes fetch behaviour; it does not hide the driver,
  its pool, its threads, or its callbacks (see `return-address-spoof`
  limits and `driver-trace-cleaner` consistency rules).

### Combine matrix

| Need | Combine with | Order / gate |
|---|---|---|
| Bridge for the whole pipeline | `kernel-cheat-pipeline` | This engine is step 2 of bring-up; ping gate follows |
| Commands carried over the hook | `physical-memory-rw` (via `RequestData`) | Register R/W only after magic pass-through proven |
| Stack-sample exposure on the handler edge | `return-address-spoof` | Spoof only edges observed in AC samples |
| Load path creating the driver | `byovd-loader`, `driver-trace-cleaner` | Cleaner after map; hook install before or after per pipeline order, never interleaved blind |
| Integrity scanner defeats PTE view | `ept-stealth-hooks` | Escalate on evidence; EPT dual-view is a different mechanism, not a PTE flag |
| Callback-based detection of the handler | `ac-surface-map`, `callback-stripper` | Measure first; strip only proven routines |
| Wrong-build helper resolution | `ring0-kernel-cheat` signature discipline | Per-build pack; fail closed on multiple matches |
