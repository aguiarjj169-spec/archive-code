---
id: hyperplatform-patterns
name: hyperplatform-patterns
description: Patterns and structures from tandasat/HyperPlatform Type-2 hypervisor. Trigger on HyperPlatform, tandasat, Type-2 research platform.
---

# HyperPlatform Patterns

## Goal
Classic Type-2 research layout.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Virtualize all CPUs; identity EPT; feature modules.

## Verification
System stable under HV.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Research oriented.

## Combine with
`hvpp-patterns`.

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


## Mature expansion — HyperPlatform (tandasat/HyperPlatform, classic Type-2 research layout)

Anchor: the shape above — a pedagogical C++ Type-2 hypervisor that
virtualizes *all* CPUs of a running Windows, maps guest-physical memory with
an identity EPT, arms a deliberately visible set of VM exits, and composes
behaviour from optional feature modules. Its value for cheat-adjacent work is
structural: it is the clearest public layout of "virtualize every CPU,
identity-map everything, then hang features off the exit loop" before a fork
thins it into something specific. Read it as a teaching codebase you will
adapt, not a product you will ship unmodified.

### Repo map (module/file responsibilities as described in the body)

| Role (map to your clone) | Responsibility | Never its job |
|---|---|---|
| Driver entry + unload | Create device/symlink (lab surface), enumerate processors, run the all-CPU virtualization sequence via IPI, own unload: devirtualize every CPU in reverse order | Leaving any CPU in VMX non-root after unload returns |
| Per-CPU virtualization core | VMXON per CPU, VMCS setup (pin-based, primary/secondary processor-based, VM-entry/exit controls), host stack/CR3, launch, and the resume loop | Sharing a VMCS or host stack between CPUs |
| Identity EPT | EPT page tables mapping guest-physical == host-physical for all RAM (large pages where the design chooses), built before first launch; the baseline every feature that touches memory stands on | Using Windows page tables as EPT, or building the tree lazily per-CPU with different content |
| Exit dispatch | Reason-based handler table: CPUID, MSR, CR access, EPT violation, VMCALL/hypercall-shaped leaves, external-interrupt and interrupt-window handling per the armed controls; default path for unhandled reasons | Blocking, pageable allocation, or OS service calls from root context |
| Feature modules | Optional, toggleable behaviours hung off the exit loop / EPT (the research-platform point: each module can be studied and disabled independently) | Mutating EPT or VMCS state owned by another module without coordination/invalidation |
| Logging | Lab-visible exit/event logging (debug build, serial or debugger output) — the platform's main teaching instrument | Logging from release/fast paths through pageable buffers |
| Hypercall surface | The guest→HV leaf set exposed for experiments; in a fork this becomes the frozen ABI (see playbook) | Trusting guest-supplied pointers/lengths from the hypercall alone |

Structural rule from the body: HyperPlatform composes by module. When you
thin it for a target, keep that property — a feature you cannot disable
independently is a feature you cannot bisect when the guest destabilizes.

### Prerequisites and environment matrix

| Item | HyperPlatform requirement | Check |
|---|---|---|
| CPU | Intel VT-x + EPT (this shape is VMX/EPT; SVM/NPT is a fork-sized port) | CPUID VMX/EPT bits; CPU model/stepping recorded |
| OS | Windows x64 running bare-metal at load time (Type-2); lab signing/test-signing per policy; exact build recorded | `winver`; `bcdedit` signing state |
| Toolchain | MSVC + WDK pair the clone pins (Visual Studio solution shape in this era of codebase — record versions; do not modernize the toolchain and the HV in the same change) | `cl` + WDK version in `BRINGUP.md`; clean build before edits |
| Hyper-V/VBS/HVCI | Off. Hyper-V owns VMX; attempting launch beneath it fails by design | `msinfo32` VBS row, Memory Integrity state |
| Debugger | Kernel debugger strongly recommended: the platform's logging is designed to be read live while exits are studied | WinDbg attach tested before first virtualization |
| RAM/EPT sizing | Identity map over all host RAM: table memory scales with RAM and chosen page size (2 MB leaves ≪ 4 KB tables) | Compute leaf count = RAM / page size before first boot; record result |
| Coworker processes | Nothing else competing for the machine during bring-up (no second test HV, no nested-VMX VM expecting to own VMX) | One HV per boot, stated in the lab log |

### How to read the repo (entry points, order of study)

1. **Driver entry/unload pair.** Order only: what is created, what the
   virtualize-all call is, and the exact reverse sequence on unload.
2. **All-CPU virtualization sequence.** How CPUs are enumerated, synchronized
   (IPI rendezvous), and launched; where "started count" is verified.
3. **Identity EPT construction.** When the tree is built relative to first
   launch, page size, permissions for RAM vs MMIO/runtime regions.
4. **VMCS setup for one CPU**, field group by field group: pin-based,
   primary (which exits armed), secondary (EPT enables, controls), entry,
   exit, host/guest state. Note defaults you would change and why.
5. **Exit dispatch table.** Every handled reason and the unhandled-reason
   policy. This table *is* the platform's behaviour definition.
6. **Feature modules, one at a time.** For each: which exits/EPT paths it
   hooks, what state it owns, how it is toggled. Study order matters less
   than completing the inventory table before modifying any module.
7. **Hypercall leaves.** Freeze candidates for your fork here, last, once the
   dispatch that must serve them is understood.

### Implementation playbook (bring-up sequence from the body)

1. **Pin and clean-build.** Record commit, MSVC, WDK. Check: `.sys` builds
   unmodified; driver loads and unloads on the lab box *without*
   virtualizing (if a build flag allows) — separates driver-shell faults
   from HV faults.
2. **Virtualize all CPUs, minimal exits.** Launch every CPU with identity EPT
   complete beforehand and only mandatory exits armed (EPT violation,
   unexpected-reason path, your future hypercall carrier). Check:
   started-count == online-CPU count; OS idles stably under HV; exit
   counters near-zero except scheduled events.
3. **Inventory the exit table into a document.** Reason → handler → module →
   disable switch. Check: every VMCS-armed exit appears; every handler is
   reachable from some armed control. Gaps found here are tomorrow's storms.
4. **Enable research features one at a time.** Turn on one module, soak 10
   minutes idle + 10 minutes loaded (CPU/GPU/disk), record exit-counter mix,
   disable, confirm counters return to step-2 baseline. Any module that
   cannot return to baseline is not understood yet.
5. **Freeze the hypercall ABI for your fork.** Leaf enum + shared header +
   status codes (magic/version first). Check: 1000 pings/CPU from a pinned
   ring-0 caller; bad magic/version → defined codes, guest unharmed.
6. **Prove identity EPT permissions region-by-region.** Dump leaves for RAM,
   MMIO hole, firmware runtime regions. Check: matches the design's intent
   per region — "identity" describes addresses, not blanket RWX permissions.
7. **Exercise unload under load.** Virtualized system, spawn load, unload,
   instant reload, second unload. Check: all clean; started-count returns
   to 0 before driver image frees; no orphan VMCS/root pages (accounting).
8. **Thin for the target, one module at a time.** Remove/disable research
   surface that the target does not need (logging, unused exits, unused
   feature modules), re-running steps 2/5/7 after each removal. Check: the
   thinned build passes the same counters/ping/unload tests as step 7.

### Worked example 1 — all-CPU virtualization with a started-count gate

The body's core guarantee — "virtualize all CPUs" — is only true if it is
checked. Skeleton (adapt names to the clone):

```cpp
// Driver entry role — IPI rendezvous, then assert, never assume.
NTSTATUS virtualize_all_cpus()
{
    const ULONG count = KeQueryActiveProcessorCountEx(ALL_PROCESSOR_GROUPS);
    auto* ctx = allocate_per_cpu_contexts(count);      // VMCS, stacks, roots
    if (!ctx) return STATUS_INSUFFICIENT_RESOURCES;
    build_identity_ept(ctx);                           // BEFORE any launch

    KeIpiGenericCall(ipi_launch-all, ctx);             // every CPU: VMXON+launch
    // ipi_launch-all stores per-CPU status into ctx[cpu].result

    ULONG started = 0;
    for (ULONG i = 0; i < count; ++i)
        if (NT_SUCCESS(ctx[i].result)) ++started;
    if (started != count) {                            // fail closed, lab-loud
        devirtualize_started(ctx, started);
        free_contexts(ctx);
        return STATUS_UNSUCCESSFUL;                    // recorded per-CPU codes in lab
    }
    return STATUS_SUCCESS;
}
```

Why the gate is the feature: without it, a CPU whose launch failed (VMX
already owned on that CPU, APIC/IPI race, capability variance on a hybrid
part) runs bare-metal while its siblings are virtualized. Every later
guarantee silently excludes that CPU — hooks don't fire there, exits don't
count there, and the symptom is "intermittent, thread-dependent" behaviour
that survives weeks of debugging. Verification beyond the count: from the
guest, run a hypercall ping pinned to each CPU in turn and assert the reply's
CPU index matches the pin (Example 2). Count + per-CPU ping together prove
coverage; either alone can lie (count lies if a CPU reports success then
exits VMX life; ping from one CPU proves nothing about the others).

### Worked example 2 — adding one feature module behind the exit table

Scenario: your fork needs an EPT-violation watch on one guest-physical range
(the research-platform pattern: a module, toggled independently). Correct
shape: the module registers interest, the dispatch consults it, state lives
in pre-allocated memory, and disabling restores step-2 baseline counters.

```cpp
// Feature-module role — registration, not scattered ifs in the dispatcher.
struct WatchModule {
    GuestPhys lo, hi;               // inclusive GPA range, 4K-aligned
    volatile LONG hits;             // root-context-safe: no locks, no allocation
    bool enabled;
};

ExitAction dispatch_ept_violation(Vmcs& vmcs, CpuCtx& cpu)
{
    const GuestPhys gpa = vmcs.guest_physical_address();
    if (g_watch.enabled && g_watch.lo <= gpa && g_watch.hi >= gpa) {
        InterlockedIncrement(&g_watch.hits);
        cpu.stats.ept_watch_hits++;            // per-CPU, pre-allocated
        return handle_watch_policy(vmcs, cpu); // resume/inject: written policy
    }
    return default_violation_policy(vmcs, cpu); // never fall through undecided
}
```

Verification, concrete: (1) module disabled → guest reads/writes across the
range, `hits == 0`, counters identical to playbook step 2. (2) Enabled →
scripted guest accesses at lo−4K, lo, mid, hi, hi+4K produce hits exactly at
lo/mid/hi (boundary arithmetic is the bug this catches). (3) Ten-thousand
accesses from two pinned threads: `hits` == scripted count, no guest fault
other than the documented policy outcome, and disabling mid-soak freezes
`hits` immediately with the guest still stable. (4) Unload during watch:
module state freed only after devirtualization (playbook step 7 order) —
pool accounting back to baseline. If (2) fails at the hi boundary, your range
check used `<` where the contract said inclusive on a 4 KB-page basis; fix
the contract in the module header, not at the call site.

### Troubleshooting table

| Symptom | Cause | Fix |
|---|---|---|
| Driver loads, then instant bugcheck on virtualize | EPT tree incomplete at launch, or a CPU failed VMXON (Hyper-V present, capability absent) | Build complete identity EPT before launch; per-CPU result codes from Example 1 printed (lab) before declaring failure |
| "Mostly virtualized": behaviour differs by thread/CPU | One CPU never launched, started-count gate missing or ignored | Example 1 gate + per-CPU pinned ping; fix launch for the lagging CPU, never paper over with "launch the rest from the driver later" silently |
| Guest freezes with CPU at 100% in root mode | Exit storm: handler returned without advance/inject decision | Audit dispatch vs Example 2 rule: every reason path ends advance-resume, inject-resume, or deliberate panic |
| Works idle, corrupts under GPU/disk load | Identity EPT permissions wrong for MMIO/runtime region (address-identity mistaken for permission-identity) | Playbook step 6 leaf dump per region; correct permissions/memory types, INVEPT after change |
| Feature module breaks another feature | Modules mutate shared EPT/VMCS state without a coordinator | Centralize EPT mutation + invalidation in the core; modules register intent, core applies (Example 2 shape) |
| Unload/reload bugchecks | Freed roots/VMCS while a CPU still references them; reverse-order violation | Devirtualize all → verify count 0 → free EPT → free contexts; test unload-under-load in the harness |
| Hypercall from guest faults instead of status | ABI not frozen (packing/leaf mismatch), or carrier exit not advancing RIP | Playbook step 5: one shared header, bad-magic/version tests before any real leaf |
| Build bit-rots after "quick toolchain modernization" | Toolchain and HV changed together; failure attribution impossible | One axis per change: pin both, bump toolchain alone with full harness, then HV changes |

### Verification harness/checklist

- [ ] Pinned commit + MSVC + WDK; clean build; driver shell load/unload sane pre-HV.
- [ ] Hyper-V/VBS/HVCI off; VMX/EPT capability recorded for the exact CPU.
- [ ] Identity EPT fully built before first launch (leaf count vs RAM arithmetic recorded).
- [ ] Started-count == online count; per-CPU pinned hypercall ping (backend + index asserted).
- [ ] Exit-table inventory document complete (armed ↔ handled, no orphans either way).
- [ ] Hypercall: 1000/CPU pass; bad magic/version/unknown-leaf defined codes.
- [ ] EPT leaf dump per region type (RAM / MMIO / runtime) matches design intent.
- [ ] Feature-module cycle (Example 2): off-baseline, boundary hits, 10k soak, disable-freeze.
- [ ] Unload-under-load → reload → reboot clean; pool/context accounting at baseline.
- [ ] Thinned target build re-passes ping + unload + counters after each module removal.

### Limits and failure modes

- **Research-oriented, per the body.** Expect debug logging paths, permissive
  defaults, and modules written to be studied rather than hardened. Thinning
  (playbook step 8) is mandatory work, and each removal is a change that
  needs the harness re-run — deleted exit handlers for still-armed controls
  are the specific way a "cleanup" creates an exit storm.
- **Identity EPT is a starting point with a cost.** Full-RAM identity mapping
  is simple and correct for addresses, but at 4 KB granularity tables consume
  real memory and TLB reach; at 2 MB granularity, fine-grained memory
  features pay split costs design-wide. Pick granularity consciously (hvpp's
  2 MB-default + split-on-demand is the comparison point, `hvpp-patterns`).
- **All-CPU at load time ≠ all CPUs forever.** Offline/online transitions and
  hotplug after virtualization are outside the launch sequence unless your
  fork handles them; a CPU onlined later runs bare-metal. Test by offlining
  and onlining a CPU under load and re-running the per-CPU ping.
- **Intel VMX/EPT shape.** VMCS fields, exit reasons and EPT encodings do not
  translate to SVM/NPT by renaming; AMD requires a port (barevisor's dual-
  vendor core is the alternative starting point). State the vendor assumption
  in every report derived from this skill.
- **Type-2 trust boundary.** The launching driver is ordinary kernel code to
  PatchGuard/HVCI; the hypervisor's existence does not exempt the driver
  shell from signing, integrity, or unload discipline. Scope any stealth or
  protection claim to the observers actually measured (`ac-surface-map`).

### Combine matrix

| Partner skill | HyperPlatform gives | Partner gives | Freeze first |
|---|---|---|---|
| `hvpp-patterns` | Teaching Type-2 layout to diff against | HIGH_LEVEL allocator + 2 MB/split EPT as the production-leaning counterpart | Which allocator contract your fork adopts |
| `ept-stealth-hooks` | Identity EPT baseline + all-CPU launch to build hooks on | Dual-view hook mechanics | Split ownership + INVEPT transaction point |
| `uefi-hypervisor-bridge` | Exit-dispatch + hypercall surface inside a running OS | Bridge client + ABI discipline from the firmware side | Leaf table (Example 2 prerequisite, playbook step 5) |
| `hypervisor-ring-minus1` | Concrete module composition for root-mode code | VMCS/exit taxonomy reference | Armed-exit set vs handled-reason set (playbook step 3) |
| `barevisor-patterns` | C++ single-vendor baseline for contrast | Rust hvcore shared across EFI/SYS and Intel/AMD | Pick one core per machine; do not chain two HVs |
| `vmx-vmcs-control` | Where VMCS setup sits in a driver-launched flow | Field-level construction detail | Control defaults (minimal armed set) |
| `ac-surface-map` | What a Type-2 HV does/does not hide from kernel observers | Which AC checks actually observe Type-2 launch artefacts | Observer list before any stealth claim |
