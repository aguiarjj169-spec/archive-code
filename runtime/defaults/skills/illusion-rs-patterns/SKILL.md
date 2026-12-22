---
id: illusion-rs-patterns
name: illusion-rs-patterns
description: Patterns from memN0ps/illusion-rs — Type-1 Blue Pill UEFI hypervisor in Rust with full VT-x, EPT, MTRR. Trigger on illusion-rs, memN0ps, UEFI Blue Pill, EPT pre-Windows.
---

# illusion-rs Patterns

## Goal
UEFI Blue Pill Rust with EPT/MTRR.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Pre-Windows EPT; exits sustained into Windows; bridge ABI.

## Verification
Boot virtualized successfully in lab.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Tooling/nightly constraints.

## Combine with
`ept-stealth-hooks`.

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


## Mature expansion — illusion-rs (Type-1 Blue Pill, UEFI-first Rust, EPT + MTRR)

This expansion follows the illusion-rs shape stated above: a Rust Type-1
hypervisor applied *before* Windows boots (the Blue Pill moment in UEFI),
which constructs EPT (with explicit MTRR handling) and then sustains VM-exit
handling into the running OS. It is Intel VT-x in this shape — there is no AMD
SVM backend to fall back on (contrast `barevisor-patterns`, whose whole point
is one core over both vendors). Toolchain constraints (nightly Rust features
for UEFI/freestanding targets) are part of the design, not an accident.

### Repo map (module/file responsibilities as described in the body)

| Role (map to your clone) | Responsibility | What it must never do |
|---|---|---|
| UEFI entry / Blue Pill trigger | First code to run: locate CPU physical memory map, allocate hypervisor image + per-CPU host stacks, check VT-x/EPT capability, execute the pill (VMXON + first VMLAUNCH) | Must not touch Windows structures; before `ExitBootServices` there is no OS to talk to |
| Per-CPU VMX bring-up | VMCS setup per processor: guest state (firmware/Windows entry RIP/RSP), host state (hypervisor stack/CR3), control fields (exit bitmaps, pin/primary/secondary controls) | Must not share one VMCS across CPUs; VMCS pointer is per-CPU hardware state |
| EPT construction | Identity-mapping EPT page tables over host physical memory, page-size choices, permissions; the tables every later hook or split builds on | Must not use host page tables as EPT; EPT walks guest-physical addresses with its own formats |
| MTRR handling | Read firmware/OS-programmed MTRRs (and MSR range registers) and fold UC/WC/WT memory-type intentions into EPT memory-type encodings so device/MMIO regions are not accidentally cached | Must not assume "all RAM, cacheable everywhere" — framebuffer/MMIO hole regions are the counterexample |
| Exit dispatch loop | Decode VM-exit reason, handle or emulate, advance/set guest RIP, resume (`VMRESUME`/`VMLAUNCH` as appropriate) | Must not call UEFI Boot Services at exit time before they exist; post-`ExitBootServices` only allocated-memory logic is legal |
| Boot-chain hand-off | Preserve the Windows boot path: after the pill, execution continues into the normal UEFI boot flow (bootmgfw/winload) now running as guest | Must not "own" the boot manager by patching it in place; the design is virtualize-then-continue |
| Hypercall bridge | Guest → hypervisor requests after Windows is up, carried by an instruction that exits (VMCALL in this shape), with the same freeze-first ABI discipline as any VM-exit carrier | Must not expose host pointers in the ABI; guests pass guest-physical or guest-virtual addresses the HV validates |

Reading rule: separate *firmware-era* code (Boot Services available) from
*guest-era* code (Windows running, exits sustained). The classic bug is a
firmware-era call (Boot Service, firmware allocation) reached from the
sustained exit handler.

### Prerequisites and environment matrix

| Item | illusion-rs requirement | How to check |
|---|---|---|
| CPU / firmware | Intel x86-64 with VT-x **and** EPT (secondary controls), UEFI firmware, VMX programmable in ring 0/firmware context; record stepping | CPUID feature bits; firmware setup screens; SDM Vol. 3 processor-identification leaves |
| Rust toolchain | Nightly, pinned: freestanding/UEFI targets in this shape use unstable features (naked/asm helpers, custom panic/abort handlers). A stable-toolchain build failing is expected, not a regression | `rustc +nightly --version`, `rustup target list --installed`; record exact nightly date in `BRINGUP.md` |
| Target triple | UEFI target (`x86_64-unknown-uefi` in the usual Rust spelling) for the `.efi` artefact; do not reuse a GNU/Linux userland configuration and hope | `rustc --print target-list` + your build script output; artefact must be a PE/COFF EFI binary whose entry the firmware will call |
| Firmware services lifetime | Code executed between pill and `ExitBootServices` may use Boot Services; the sustained exit handler may not rely on them after exit — plan allocations up front | Memory map snapshot taken pre-pill; allocations for EPT/host stacks reserved before hand-off |
| OS after boot | Windows x64 as guest; exact build recorded because winload behaviour, HVCI defaults and driver signing all vary by build | `winver`; matrix rows for Secure Boot / HVCI / Hyper-V copied from the body template |
| Hyper-V / VBS | Off on the test machine. If Hyper-V loads, it owns VMX and the pill either fails to enable or races a second hypervisor | `msinfo32` VBS status; `bcdedit /set hypervisorlaunchtype off` is a *lab* toggle recorded in the matrix |
| Secure Boot | Gate for loading the EFI binary at all; with enforcement on and no valid signature chain the firmware refuses the image before any illusion code runs | `Confirm-SecureBootUEFI`; firmware PK/KEK/db state recorded, not assumed |
| Debugging pre-OS | Serial-only or firmware-debugger path required for pill-stage faults; no Windows dump exists yet | QEMU `-serial`/OVMF with debug, or physical serial console; decide before first pill attempt |

AMD note: VT-x/EPT here means an AMD lab needs a port (SVM/VMCB/NPT), not a
flag — start from `barevisor-patterns` there and borrow illusion-rs's
pre-Windows EPT/MTRR sequencing as design input only.

### How to read the repo (entry points, order of study)

1. **UEFI entry point.** Find the function firmware calls (`EfiMain`-shaped).
   Inventory what it reads first: CPU count, memory map, capability checks.
   Everything the pill needs must be allocated from this snapshot.
2. **Capability gate.** The explicit checks for VMX, EPT, and required
   secondary controls. Note the failure behaviour — a silent continue here
   becomes a #GP or triple fault ten instructions later with no message.
3. **EPT builder.** Follow it page by page: root allocation, page-size policy,
   where MMIO holes sit, and where MTRR-derived memory types are applied.
   This is the module every downstream feature (hooks, splits) modifies.
4. **MTRR reader.** Read it next to the EPT builder, not as an afterthought.
   Identify which MSRs/ranges are consulted and what the builder does when
   MTRRs say UC for a region the identity map would call WB.
5. **Per-CPU VMCS setup + first launch.** Guest entry state (where does the
   firmware resume?), host state (stack, CR3, MSR bitmaps), controls
   (which exits are armed initially — minimal set at first, widen later).
6. **Exit loop.** Reason dispatch order: hypercall first or emulation first?
   Where is RIP advanced? What happens on an unhandled reason (inject event,
   panic-in-hypervisor, or shutdown guest)? That policy defines the failure
   surface for the entire life of the OS.
7. **Post-boot bridge.** Last: how a Windows-era caller reaches the HV, and
   what the HV assumes about guest paging by then (it must not assume the
   guest VA it was handed means anything without a walk).

### Implementation playbook (bring-up sequence from the body)

1. **Pin nightly + target.** Record `rustc +nightly` version string and the
   UEFI target triple; build the unmodified `.efi`. Check: file is a valid
   EFI PE image (`dumpbin`/PE headers sane) and firmware attempts to load it
   instead of reporting a corrupt image.
2. **Lab boot media with snapshot.** OVMF/QEMU VM first (nested VMX documented
   as indicative), then bare metal. Check: firmware menu/boot entry reaches
   your binary (serial banner or screen marker under a lab-only build flag).
3. **Capability gate passes loudly.** Instrument each check (VMX present,
   EPT present, required controls) as a distinct lab-build failure code.
   Check: on a VM without nested EPT the failure names EPT, not a hang.
4. **Memory-map snapshot + allocation.** Grab the UEFI memory map, reserve
   hypervisor image pages, per-CPU host stacks, VMCS pages, and the full EPT
   tree *before* the pill. Check: reservation count = CPUs from the map;
   region types (conventional, MMIO, runtime) recorded for step 5.
5. **Build identity EPT with MTRR-correct types.** Identity GPA→HPA over RAM;
   for each MTRR-governed non-RAM region set the EPT memory type from the
   MTRR (UC/WC as programmed), never default-WB. Check: read firmware memory
   map rows for the framebuffer/MMIO hole and confirm matching EPT encodings
   in a tree dump (lab tooling) before any launch.
6. **First pill on CPU 0 only, exits maximally armed.** Launch one CPU, arm
   exits for CPUID/VMCALL/MSR and unexpected reasons with a logging handler.
   Check: firmware continues, a guest CPUID executes through the exit handler
   (counter increments), machine still boots Windows. Single-CPU first is
   deliberate: multiprocessor races are a step-8 problem.
7. **Sustain through Windows boot.** Boot the full OS as guest. Check: winload,
   kernel init, logon all complete; exit counters show sane mix (CPUID-heavy
   early, then steady state); no exit storm from a mis-armed control.
8. **Roll out to all CPUs.** Per-CPU VMCS/EPT-root (shared roots are legal if
   read-only after build; per-CPU roots are the simpler mental model), IPI
   the pill to APs. Check: started-CPU count == firmware CPU count == OS
   online count; a CPUID ping on each CPU hits its own handler.
9. **Freeze the bridge ABI.** Magic/version + leaf table over VMCALL
   (see `barevisor-patterns` for the pattern; here the carrier is VMX exit on
   VMCALL with guest registers per VMCS). Check: version-mismatch and
   bad-magic return defined codes, guest never faults.
10. **Add exactly one EPT-mediated feature behind a flag.** E.g. a single
    4 KB-split page with execute-only guest view + read view, or a watch on
    one GPA range. Check: feature on → behaviour changes; feature off → byte
    identical baseline; INVEPT issued on every EPT mutation (step in playbook
    order, never "later").

### Worked example 1 — pre-Windows EPT build that respects an MMIO hole

Scenario: firmware memory map (illustrative values, measure yours) reports
RAM 0x0–0x8000_0000, reserved hole 0x8000_0000–0xE000_0000 (includes the
framebuffer aperture), RAM above. MTRRs mark the hole UC.

```rust
// EPT builder role — adapt names to the clone; semantics are the point.
// Identity map RAM cacheable; hole honouring MTRR; large pages for RAM only.
fn build_identity_ept(map: &MemoryMap, mtrrs: &MtrrTable) -> EptRoot {
    let mut ept = EptRoot::new();
    for region in map.usable_regions() {
        let mtype = mtrrs.memory_type_for(region.base); // WB expected for RAM
        ept.map_range_2mb(region.base, region.size, region.base,
                          perm_rw(), mtype);           // fast path, RAM only
    }
    for region in map.non_ram_regions() {              // MMIO hole etc.
        let mtype = mtrrs.memory_type_for(region.base); // UC/WC from MTRR — not WB
        ept.map_range_4k(region.base, region.size, region.base,
                         perm_rw_noexec(), mtype);     // fine grain, no exec
    }
    ept
}
```

Why the split matters: 2 MB leaves make RAM cheap (~4096 leaves per 8 GB vs
~2M 4 KB PTEs), but a 2 MB WB entry over the hole makes device accesses
cacheable — corruption appears only when Windows loads its GPU driver, long
after the EPT bug. Verification: dump leaves at the framebuffer base and the
hole's last page (boundary pages are where range loops drop regions) and
assert 4 KB/split granularity, memory type != WB, execute clear.

### Worked example 2 — sustained exit loop: CPUID pass-through + hypercall leaf

The exit loop must survive the whole OS lifetime, from firmware guest to
Windows guest, with no Boot Services and no OS APIs. Minimal correct shape:

```rust
// Exit dispatch role — handle, advance, resume. ILLUSTRATIVE API names.
fn handle_exit(vmcs: &Vmcs, ctx: &mut CpuCtx) -> Resume {
    match vmcs.exit_reason() {
        ExitReason::Cpuid => {
            // Hypervisor may pass through (VMCS CPUID exiting off) or
            // emulate. Emulation path: run CPUID on host, write guest regs.
            let r = host_cpuid(guest_leaf(vmcs), guest_subleaf(vmcs));
            vmcs.write_guest(&r);
            vmcs.advance_guest_rip();
            Resume::Vmresume
        }
        ExitReason::Vmcall => {
            let regs = vmcs.read_guest_regs();
            let outcome = hypercall_dispatch(&mut ctx.bridge, regs);
            vmcs.write_guest(&outcome.regs);
            vmcs.advance_guest_rip();      // skip the VMCALL itself
            Resume::Vmresume
        }
        ExitReason::EptViolation => {
            // NPF analogue does not exist on Intel; log GPA + access + RIP
            // in lab builds, inject #PF-style failure policy in release.
            handle_ept_violation(vmcs, ctx)  // must end in resume or inject
        }
        other => unexpected_exit_policy(vmcs, ctx, other), // never fall through
    }
}
```

Two concrete rules this example encodes: (1) every handled path ends in
exactly one of *advance-and-resume*, *inject-event-and-resume*, or
*deliberate HV panic* — a handler that returns without deciding loops on the
same exit forever (exit storm: CPU pinned at 100% in VMX root, guest frozen,
looks like a hang not a crash). (2) `VMCALL` handling decides RIP advancement
in the backend, but leaf semantics live in one dispatch function
(`hypercall_dispatch`) shared with any future carrier — the same seam as
barevisor's shared core, arrived at from the UEFI-first direction.
Verification: from a Windows guest, issue CPUID in a tight loop (counter
rises, results match host CPUID run outside HV), then 1000 VMCALL pings
(magic/version/status per the frozen ABI), then trigger one deliberate EPT
violation on a scratch GPA and confirm the lab log names GPA/access/RIP
before the guest is failed. Exit-counter deltas must equal issued operations;
an off-by-one is a double-advance bug.

### Troubleshooting table

| Symptom | Likely cause | Fix |
|---|---|---|
| Firmware won't load image at all | Wrong target triple / not a valid EFI PE; or Secure Boot rejects unsigned binary | Verify PE headers + entry point; record Secure Boot policy in matrix; lab signing/test policy is a firmware config decision, not a code patch |
| Build fails on stable Rust, fine on nightly | Unstable freestanding features used (naked functions, asm) | Pin the nightly from step 1; CI/lab script must name `+nightly` and date — "latest nightly" rots silently |
| Triple fault at first launch, CPU 0 | VMCS guest state wrong (entry RIP/RSP/CR0/CR4), or EPT root not yet programmed in VMCS EPTP | Dump VMCS fields pre-launch in lab build; verify EPTP points at the finished tree from Example 1; launch only after tree complete |
| Boots under OVMF, fails on bare metal (or reverse) | MTRR/MMIO assumptions differ; firmware memory map types misread | Re-run Example 1 checks on the failing platform; dump map + MTRRs + EPT leaves side by side |
| Windows boots, GPU/display corrupts minutes later | MMIO hole mapped WB or 2 MB-cached in EPT (MTRR ignored) | Apply MTRR memory types per region; assert hole leaves are UC + 4 KB (Example 1 verification) |
| One CPU runs bare metal (hooks/exits missing there) | AP pill IPI lost/failed silently during all-CPU rollout | Started-count gate (playbook step 8): refuse to declare success until count == firmware count; log per-CPU start results |
| Guest freezes at 100%: exit storm | Handler neither advanced RIP nor injected; same exit re-fires forever | Audit every reason path for exactly-one outcome (Example 2 rule 1); add lab-build per-reason rate limiter that panics with reason+count |
| Exit handler crashes after Windows loads, fine in firmware | Handler called a Boot Service (or firmware-allocated, now-reclaimed memory) post-exit | Audit exit path for Boot Service calls; all handler memory must be from the pre-pill reservation (step 4) |
| Hypercall from Windows guest faults guest | RIP not advanced past VMCALL, or reply written to host-side register state | Compare firmware-era and Windows-era register access paths; run the 1000-ping + bad-magic tests (Example 2) |

### Verification harness/checklist

- [ ] Pinned nightly string + UEFI triple recorded; clean build produces valid EFI PE.
- [ ] Firmware loads image and reaches pill banner (lab build) on VM *and* bare metal.
- [ ] Capability-gate failure codes distinct per missing feature (VMX vs EPT vs controls).
- [ ] Pre-pill reservations cover image, stacks, VMCSs, full EPT tree (accounting printed).
- [ ] EPT dump: RAM identity + WB, MMIO hole UC/WC + 4 KB + NX, verified at first/last/boundary pages.
- [ ] Single-CPU pill → Windows boots as guest; exit counters sane (CPUID mix, no storm).
- [ ] All-CPU rollout: started == firmware == OS online counts.
- [ ] CPUID loop equivalence guest-vs-host; 1000 VMCALL pings with magic/version/status assertions.
- [ ] Deliberate EPT violation on scratch GPA logged with GPA/access/RIP, guest failed cleanly.
- [ ] Exit-path audit: zero Boot Service references reachable from the sustained handler.
- [ ] Secure Boot / HVCI / Hyper-V matrix rows filled for the exact test machine; snapshot restore tested.

### Limits and failure modes

- **Intel-only shape.** VT-x/EPT assumptions pervade entry, tables and exits.
  There is no configuration in which this artefact virtualizes an AMD CPU
  (see Prerequisites). Budget a real port, or choose barevisor for AMD labs.
- **Nightly fragility is a lifecycle cost.** Each nightly bump can break
  freestanding/UEFI assumptions (panic handlers, target specs, asm syntax).
  Pin, and treat toolchain upgrades like Windows-build upgrades: re-run the
  full checklist, especially the pre-OS boot test that only hardware answers.
- **Pre-OS failure opacity.** Pill faults before Windows produce firmware
  hangs/triple faults. Without serial debug the failure mode is "machine
  doesn't boot" with no dump — the MTRR/EPT class of bug (Example 1) is
  specifically designed by nature to hide until a driver touches the hole.
- **Firmware variance.** Memory-map types, MTRR programming and AP startup
  differ across vendors; record firmware vendor + version in every report.
- **Boot-chain trust.** Virtualize-then-continue puts your loader in the
  measured boot chain (PCR-visible) while the guest sees itself as normal;
  measure attestation effects on the target (`secure-boot-tpm-surface`).
- **Sustained-handler lifetime.** The exit loop outlives every firmware
  structure; the pre-pill reservation (step 4) is the contract — a handler
  that cached a firmware pointer fails late, after Windows reclaims it.

### Combine matrix

| Partner skill | illusion-rs supplies | Partner supplies | Seam to freeze first |
|---|---|---|---|
| `uefi-hypervisor-bridge` | Pre-Windows launch + sustained exit loop | Ring-0/3 client for the VMCALL bridge | Leaf table + magic/version (Example 2) |
| `ept-stealth-hooks` | Pre-built identity EPT tree, split-ready PD entries | Dual-view hook design on top of that tree | Which PD entries start as 2 MB and the split procedure + INVEPT point |
| `hypervisor-ring-minus1` | Blue Pill timing (pre-OS entry into root mode) | VMCS field/exit taxonomy as reference depth | Which exits the sustained handler owns vs. passes through |
| `vmx-vmcs-control` | Where VMCS programming happens in this repo's flow | Field-level VMCS construction | Guest-state defaults inherited from firmware entry |
| `barevisor-patterns` | MTRR-first EPT sequencing to compare against | Dual-loader .sys adoption pattern + AMD backend | Borrow the adopt-vs-launch flag idea for the Windows-stage re-entry |
| `physical-memory-rw` | A hypervisor already resident from boot | CR3-walk R/W algorithms to expose/service | ABI leaf for GPA/VA translation; who walks guest tables |
| `miniVisorPkg-patterns` (MiniVisorPkg) | Rust-native pill alternative | EDK2 packaging/boot-app interception comparison | Choose one boot path per machine; never chain two pills |
| `secure-boot-tpm-surface` | Where PCR-visible measurement enters (EFI load) | Measured-boot/attestation analysis | What the loader's presence does to PCR policy on the test titles |
