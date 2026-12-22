---
id: hvpp-patterns
name: hvpp-patterns
description: Patterns from wbenny/hvpp modern C++ Type-2 hypervisor. Trigger on hvpp, wbenny, 2MB pages, HIGH_LEVEL memory manager.
---

# hvpp Patterns

## Goal
C++ Type-2 HV with high-IRQL MM and 2MB EPT pages.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Extract MM+EPT+exit modules; adapt to target.

## Verification
Type-2 launch on lab Windows.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Upstream API drift.

## Combine with
`hyperplatform-patterns`.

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


## Mature expansion — hvpp (wbenny/hvpp, modern C++ Type-2, 2 MB EPT, HIGH_LEVEL memory manager)

Anchor: a production-leaning C++ Type-2 hypervisor virtualizing a running
Windows from a driver, built on (a) a memory manager callable at HIGH_LEVEL
IRQL — from VM-exit context, without waiting — and (b) 2 MB EPT by default,
split to 4 KB only for hooks/fine permissions. The body says extract MM +
EPT + exit modules; this expansion is doing that without hvpp's accidentals.

### Repo map (module/file responsibilities as described in the body)

| Role (map to your clone) | Responsibility | What it must never do |
|---|---|---|
| `memory_manager` (HIGH_LEVEL-safe) | Owns all host physical allocations the HV needs (EPT trees, host stacks, VMCS pages, hook trampolines); allocation/free paths valid at HIGH_LEVEL: pre-reserved pools, no pageable memory, no locks that can block on a PASSIVE_LEVEL owner | Must not call `ExAllocatePoolWithTag`-style pageable allocators from exit context; must not sleep, must not take a spinlock also held across a blocking call at low IRQL |
| `ept` manager | Builds/walks/modifies EPT: 2 MB leaves by default; split a 2 MB leaf into a 4 KB PT (preserving the other 511 entries' permissions) when a hook lands; install/remove hook views (execute-XOR-read); issue INVEPT with correct type (single-context vs all-context) | Must not modify a live leaf without the invalidation that follows it in the same critical sequence; must not lose the original permissions of sibling entries when splitting |
| `vmx` / per-CPU context | VMXON, VMCS setup, launch loop, per-CPU host stack, VMCS, VPID, exit counters | Must not share mutable per-CPU state; the memory manager is the only sanctioned shared structure, and it is lock-scheduled by design |
| Exit handling (`vmexit` handlers) | Reason dispatch: hypercall, EPT violation/misconfiguration, MSR, CPUID, interrupt-window, etc.; writes guest state via VMCS/VMSR accesses; decides resume vs inject | Must not allocate pageable memory, must not call WDK routines requiring IRQL ≤ DISPATCH, must not log through pageable buffers — output, if any, goes to pre-allocated ring buffers |
| Driver entry / virtualization driver | `DriverEntry`: enumerate processors, raise/own the virtualization sequence (IPI to all CPUs, launch), create the control device/IOCTL or hypercall-only surface, `DriverUnload`: devirtualize in order | Must not leave a CPU virtualized after unload returns; must not virtualize a CPU ≥ DISPATCH_LEVEL where the launch sequence needs to block |
| Hypercall layer | Numbered leaves (C++ enum/struct shared with usermode), argument validation, status returns | Must not dereference guest pointers without the kernel-side validation the driver boundary already owes (the hypercall does not make an unvalidated pointer safe) |
| Hook support (`ept` hooks) | Split-page hook installation: save original bytes/permissions, install execute-view trampoline page, read-view original page, INVEPT, restore on removal | Must not hook a page whose 2 MB parent holds a *different* pre-existing hook without counting split ownership (see Limits) |

Extraction rule: take `memory_manager`, `ept` and exit dispatch as a unit —
they share pool-sizing, INVEPT and IRQL invariants. EPT tables without their
allocator work until the first exit-context allocation.

### Prerequisites and environment matrix

| Item | hvpp requirement | How to check |
|---|---|---|
| CPU | Intel VT-x + EPT with 2 MB page support (verify the 2 MB leaf bit in VMX capability MSRs; a CPU with EPT but no large-page support forces a 4 KB-tree slow path or fails the build's assumptions) | CPUID + `IA32_VMX_EPT_VPID_CAP` MSR read in lab tooling; record CPU model/stepping |
| OS | Windows x64, Type-2 load from a running OS: signed/test-signed driver per lab policy; record build (`winver`) — driver entry, signing and HVCI defaults are build-sensitive | `winver`; `bcdedit` test-signing state recorded |
| Toolchain | MSVC + WDK pair that the clone pins (hvpp is a Visual Studio/WDK C++ project in this shape; do not substitute Clang/GCC without revalidating intrinsics wrappers and WDK headers) | `cl` version, WDK version in `BRINGUP.md`; clean build from scratch before edits |
| IRQL environment | Virtualization sequence runs at PASSIVE_LEVEL from `DriverEntry`; exit handling runs at effectively HIGH_LEVEL (VMX root, interrupts controlled by VMCS). The allocator must be proven lock-free-enough for that contract *before* it carries EPT pages | Static audit: grep exit-path call graph for pageable allocations, waits, `KeWait*`, file/registry calls |
| Hyper-V / VBS / HVCI | Off. Hyper-V owns VMX; HVCI additionally restricts unsigned kernel code paths. hvpp launching under either is an immediate, expected failure | `msinfo32` VBS row; Memory Integrity toggle |
| Memory sizing | 2 MB EPT granularity: identity tree cost ≈ RAM/2 MB leaves; HIGH_LEVEL pool must be sized for worst-case split count, not average hooks | Compute: leaves for host RAM + reserved split budget (each split = one 4 KB PT page + hook pages) |
| Debug | WinDbg kernel attach recommended; exit-context faults bugcheck with hypervisor frames — dump analysis needs the hvpp PDBs matching the built binary | Driver Verifier off for HV bring-up (it fights VMX), on later for the driver shell only |

AMD caveat: Intel VT-x/EPT in this shape; SVM/NPT is a port — on an AMD fleet
use `barevisor-patterns` and re-derive the allocator/split discipline there.

### How to read the repo (entry points, order of study)

1. **`DriverEntry` first, but skim.** Note order only: device creation,
   processor enumeration, virtualize call, failure unwind. Return after
   understanding the allocator; entry order is meaningless without it.
2. **Memory manager contract.** Read top to bottom: pool initialization,
   allocation size classes, the HIGH_LEVEL argument (why no lock can wait),
   free path, and what happens on pool exhaustion. Write down the exact
   contract sentence your fork inherits.
3. **EPT manager operations.** `map`, `split`, `install_hook`-shaped entry
   points in that order. For each, note: page-size in/out, permission
   arguments, and where INVEPT is issued (inside the operation, or left to
   the caller — the difference decides whether extraction is safe).
4. **Per-CPU launch (`vmx` module).** VMCS field setup, host stack allocation
   source (must be the memory manager), entry/exit control defaults.
5. **Exit dispatch table.** Enumerate handled reasons plus the unhandled-
   reason default — under a live OS, "panic host" vs "inject #UD" differ hugely.
6. **Hypercall enumeration.** The public leaf list is your ABI-freeze
   candidate; leaves outside the enum do not exist.
7. **Unload/devirtualization, last.** Reverse entry order; EPT roots freed
   only after every CPU exits VMX root, pools last. Most post-bring-up
   Type-2 bugchecks live here.

### Implementation playbook (bring-up sequence from the body)

1. **Pin toolchain + WDK, clean-build unmodified.** Check: `.sys` builds with
   zero warnings-as-errors suppressed; record `cl`/WDK versions. Any
   pre-existing warning in the memory manager is a stop sign, not noise.
2. **Static IRQL audit of the extraction boundary.** Before importing modules,
   trace every function reachable from the exit dispatch: allocations must
   resolve to the memory manager, locks must be proven HIGH_LEVEL-safe, no
   pageable data. Check: written call-graph list, each entry annotated with
   its allocation source. Unannotated = not imported.
3. **Size the HIGH_LEVEL pool from arithmetic, not hope.** Identity 2 MB
   leaves for host RAM + per-CPU VMCS/stacks + split budget (one PT page per
   hooked 2 MB region + trampoline pages). Check: pool sizing formula in
   `BRINGUP.md` with your RAM and hook-count numbers plugged in; exhaustion
   path tested by deliberately shrinking the pool in a lab build (must fail
   hook install cleanly, never bugcheck in exit context).
4. **Virtualize with minimal exits.** Launch all CPUs with exits armed only
   for hypercall + EPT-violation + an unexpected-reason logger. Check:
   started-CPU count == online count; OS boots and idles under HV; a CPUID
   from the guest does not exit (pass-through) unless deliberately armed.
5. **Freeze hypercall ABI (C++ shared header).** Leaf enum, struct packing
   (`#pragma pack` discipline stated), status enum. Check: usermode lab
   caller + driver built from the same header; ping leaf status/backend/CPU
   assertions pass 1000× per CPU.
6. **Prove the 2 MB identity map permissions.** Dump leaves for RAM, MMIO
   hole, and firmware runtime regions. Check: RAM RWX-as-designed, MMIO not
   installed as ordinary WB cacheable memory beyond what the design states
   (hvpp's identity strategy must be verified per region, not trusted).
7. **One split, one hook, INVEPT discipline.** Split one 2 MB leaf containing
   a lab-chosen target function; install execute-view trampoline; confirm
   read-view returns original bytes; remove hook; confirm leaf re-coalescable
   or documented as permanently split. Check: INVEPT issued between *every*
   permission change and resumption — grep-able in the diff.
8. **Stress exits, then unload.** Hypercall flood + hook path flood for a
   timed soak; then `DriverUnload`. Check: no bugcheck, no pool leak
   (pool accounting returns to baseline), reboot clean, reload works.
9. **Only now adapt to the cheat target.** Hook targets, communication path
   (`dxgkrnl` composition vs lab device), and cleaner integration land behind
   the proven steps above, per body discipline: signature miss → abort whole
   feature; partial apply → full teardown.

### Worked example 1 — splitting a 2 MB EPT leaf for one hook, without losing its siblings

The operation hvpp's design exists to make safe. A 2 MB leaf covers 512 guest
pages; hooking one function inside it forces a split into a 4 KB page table.
Every sibling entry inherits the parent leaf's permissions/HPA offset —
dropping or altering them is the classic corruption.

```cpp
// EPT manager role — adapt names to the clone. Semantics are contractual.
bool install_hook(EptManager& ept, GuestPhys target_gpa /* 4K-aligned page */,
                  GuestPhys trampoline_hpa, GuestPhys original_hpa)
{
    // 1. Walk to the 2MB leaf covering target_gpa.
    EptLeaf2M* leaf = ept.find_2m_leaf(target_gpa);
    if (!leaf || !leaf->is_large()) return false;      // already split? handle per policy

    // 2. Allocate the 4K PT from the HIGH_LEVEL memory manager — never ExAllocate*.
    PageTable4K* pt = mm_alloc_highlevel(sizeof(PageTable4K));
    if (!pt) return false;                              // fail clean, guest untouched

    // 3. Populate 512 entries: same HPA base + i*4K, same perms as parent.
    for (int i = 0; i < 512; ++i) {
        pt->entry[i] = make_4k_entry(leaf->hpa() + i * 0x1000, leaf->perms());
    }

    // 4. Dual-view the hooked page: execute view -> trampoline,
    //    read/data view -> original page. (Encoding per hvpp's hook scheme.)
    pt->entry[index_in_2m(target_gpa)] =
        hook_view_entry(trampoline_hpa, /*exec*/ true, /*read*/ false);

    ept.replace_leaf_with_pt(leaf, pt);                 // atomic-ish publish step
    ept.invept_all();                                   // INVEPT *before* any resume
    return true;
}
```

Verification, in order: (a) checksum all 512 sibling pages pre-install;
(c) re-read — only the hooked page's *execute* behaviour may differ, reads
still return original bytes; (d) call the target — trampoline runs, original
semantics complete; (e) remove hook — permissions restored, INVEPT re-issued,
PT page back to the pool (accounting catches leaks). Sibling mismatch at (c)
= populate loop lost a bit (diff against parent dump). #PF at (d) = INVEPT
ordering: it must complete on *every* CPU before resume (all-context INVEPT
or IPI rendezvous, per the clone).

### Worked example 2 — HIGH_LEVEL-safe allocation inside an EPT-violation handler

Scenario: a guest access violates EPT (hooked page data-read, or watchpoint).
The handler runs in VMX root. It must obtain a scratch/log descriptor without
a pageable allocation or a blocking lock — the exact problem hvpp's memory
manager was built to solve.

```cpp
// Exit handler role — every call below must be HIGH_LEVEL-safe by construction.
ExitAction on_ept_violation(Vmcs& vmcs, CpuCtx& cpu)
{
    const auto qual = vmcs.exit_qualification();
    const GuestPhys gpa = vmcs.guest_physical_address();

    // Fixed-size slot from a pre-reserved ring: no allocation, no lock wait.
    auto* rec = cpu.violation_ring.next_slot();       // memory_manager-owned
    if (rec) rec->fill(gpa, qual, vmcs.guest_rip());  // lab ring only; release builds may sink it

    if (cpu.hooks.is_data_watch(gpa)) {
        cpu.hooks.note_access(gpa, qual);             // in-memory counters only
        return resume_next_instruction(vmcs);         // policy decision, documented
    }
    // Unknown violation = design error surfacing. Fail in a defined way:
    return inject_event_or_panic_per_policy(vmcs, cpu, qual); // never fall through
}
```

Teaching points: (1) ring/counters are pre-allocated, so the worst case is a
dropped record, never a NULL-allocation panic; (2) every structure reachable
from the handler must be pool-only — one heap-allocating container voids the
HIGH_LEVEL claim; (3) the final return is a written policy (which
qualifications inject, which panic). Verification: forced violations at
10k/s for 60 s under hypercall load — zero bugchecks, ring accounting
consistent (written == dropped + consumed); any pageable `Mm`/`Ex` call in
the handler profile fails on inspection before the soak.

### Troubleshooting table

| Symptom | Likely cause | Fix |
|---|---|---|
| VMX enable fails at load, works with Hyper-V off | Hyper-V/VBS owns VMX (expected) | Matrix: Hyper-V off for hvpp boots; record as environment requirement, not a code bug |
| Exit-context bugcheck mentioning pageable allocation / IRQL | Extracted code path allocated pageable memory or waited in VMX root | Re-run playbook step 2 audit; route the allocation to the memory manager at virtualization time; pool-exhaustion must return failure, never wait |
| Hook works on one CPU, guest reverts on another | INVEPT single-context on wrong CPU, or split published without all-context invalidation | All-context INVEPT (or per-CPU rendezvous) after every EPT mutation before resume; test deliberately from every CPU |
| Sibling pages corrupted after installing a hook | Split populate loop lost parent permissions/HPA offsets for untouched entries | Example 1 checks (a)/(c): checksum all 512 before/after; fix populate to copy parent encodings, then override only the hooked entry |
| Second hook in same 2 MB region fails or corrupts first | Split ownership assumed exclusive; second install re-splits or frees a live PT | Track split ownership per 2 MB region in the EPT manager; second hook edits existing PT entries + INVEPT, never re-allocates/frees |
| Pool exhaustion bugchecks under hook-heavy load | Split budget sized by average case; HIGH_LEVEL pool too small | Recompute playbook step 3 formula with worst-case hook count; lab-test the shrink case: install must fail cleanly |
| Unload bugchecks / reload fails | Roots/stacks freed while a CPU still in VMX root references them; unload order inverted | Devirtualize: quiesce exits → devirtualize all CPUs → free EPT → free pools last; verify started-count returns to 0 before any free |
| Performance cliff after hvpp load (guest slow, no faults) | Over-armed exits (CPUID/MSR exiting left on), or identity map forced to 4 KB path | Audit VMCS secondary controls against playbook step 4 minimal set; confirm 2 MB leaves actually installed (capability bit checked) |
| Hypercall returns garbage registers | ABI struct packing mismatch between usermode and driver, or exit wrote host regs | Single shared header (playbook step 5); static_assert sizes; ping test asserts every field, including CPU index |

### Verification harness/checklist

- [ ] Pinned MSVC + WDK recorded; clean build, warnings treated as errors.
- [ ] IRQL audit list complete: every exit-reachable allocation/lock annotated HIGH_LEVEL-safe.
- [ ] Pool sizing formula with machine RAM + worst-case split budget in `BRINGUP.md`; shrink-test fails cleanly.
- [ ] Hyper-V/VBS/HVCI off recorded; VMX + EPT + 2 MB capability bits verified in lab tooling.
- [ ] All-CPU virtualization count == online count; minimal-exit idle boot stable.
- [ ] Hypercall ping: 1000/CPU, status + backend + CPU-index assertions; bad magic/version defined codes.
- [ ] EPT leaf dump: RAM/MMIO/runtime regions as designed (2 MB identity).
- [ ] Example 1 full cycle: 512-page checksums, hook execute/read views, removal + INVEPT + pool accounting.
- [ ] Example 2 soak: 60 s violation + hypercall flood, zero bugchecks, ring accounting consistent.
- [ ] Unload → reload → reboot clean; pool baseline restored.
- [ ] Signature/abort discipline: wrong-build miss aborts with no partial hook left.

### Limits and failure modes

- **Upstream API drift (body's own limit).** Module boundaries move between
  revisions; extracting against an unaudited revision silently changes the
  IRQL contract or INVEPT placement. Pin a commit; re-run playbook steps 2–3
  on every bump with the call-graph diff attached.
- **2 MB granularity is a policy, not a free win.** Every hook pays a split,
  and the split is sticky (coalescing races make many forks never coalesce —
  state your behaviour and budget PT pages, playbook step 3).
- **HIGH_LEVEL means no second chances.** Features needing blocking calls
  must be architected "record descriptor in root context → process at
  PASSIVE_LEVEL"; retrofitting that after handlers are written is the most
  expensive hvpp lesson — hence the step-2 audit.
- **Type-2 means the OS was already running bare-metal.** Boot-chain
  measurements did not include this HV; PatchGuard/HVCI apply in full to the
  launching driver. Scope hiding claims to measured kernel-runtime observers
  (`ac-surface-map`).
- **Intel-only in this shape.** EPT/INVEPT/exit-reason encodings do not port
  to SVM/NPT by renaming; an AMD fleet means a different core (barevisor)
  with this discipline re-derived, not linked.
- **Split-hook stomping.** Two features hooking one 2 MB region corrupt each
  other unless split ownership is centralized (Example 1). The body's
  partial-apply failure is this: abort, tear down the split, re-apply as one
  transaction.

### Combine matrix

| Partner skill | hvpp supplies | Partner supplies | Seam to freeze first |
|---|---|---|---|
| `hyperplatform-patterns` | HIGH_LEVEL memory manager + 2 MB EPT operations to compare line-by-line | Pedagogical Type-2 layout (all-CPU virtualization, identity EPT, feature modules) as the teaching baseline | Where hvpp's allocator replaces HyperPlatform's allocation points |
| `ept-stealth-hooks` | Split/INVEPT machinery and hook-view installation point | Dual-view page design (execute vs read) policy | Split ownership + invalidation transaction (Example 1) |
| `pte-hook-engine` | EPT-level alternative to PTE remapping for the same target functions | PTE-remap mechanics for comparison/contrast | Choose per target page type; never both on one page |
| `hypervisor-ring-minus1` | Type-2 launch from a loaded driver (no firmware stage to hide behind) | VMX/EPT field reference depth | VMCS control defaults (minimal-exit set, playbook step 4) |
| `vmx-vmcs-control` | Per-CPU VMCS setup location in a real driver | Field-by-field VMCS construction | Host-state/stack sourcing from the memory manager |
| `physical-memory-rw` | Virtualized host + (optionally) hypercall memory leaves | CR3 walk implementation run from ring 0 | Whether target reads go hypercall-leaf or driver-side walk |
| `driver_prompts` | Driver entry/unload ordering under a real HV | `DRIVER_COMMAND`/`REQUEST_DATA` protocol shape | Command enum alignment with the frozen hypercall header |
| `barevisor-patterns` | C++ Type-2 allocator discipline to port as checklist | Rust dual-loader core for AMD/UEFI cases | Never link both cores; pick per CPU vendor + load stage |
