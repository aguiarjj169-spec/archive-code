---
id: bareflank-patterns
name: bareflank-patterns
description: Patterns from Bareflank/hypervisor — modular C++/Rust hypervisor SDK with native UEFI and Windows support, capable of separate VMs. Trigger on Bareflank, MicroV, modular hypervisor SDK.
---

# Bareflank Patterns

## Goal
Modular HV SDK components.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Use only needed components; pin submodule; document backend.

## Verification
Selected component builds.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Heavy if fully linked.

## Combine with
`hypervisor-ring-minus1`.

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


## Maturity appendix — bareflank-patterns

### Repo map
Bareflank/hypervisor is a modular hypervisor SDK (C++ core with Rust components in newer trees — verify at your pin which language owns which directory). Its value for cheat-adjacent research is not "a hypervisor to link whole" but separately buildable pieces: a hypervisor core, loaders/backends for UEFI and Windows, and example guests/virtual machines. Read it as a parts catalog with a build system, not as a monolith.

| Component family | Typical location/names to find at your pin | Role | Integration warning |
|---|---|---|---|
| Core hypervisor library | `core` / hv core sources: VMCS/VMCB setup, EPT/NPT, exit handling | The virtualization engine, vendor-split Intel/AMD | Link only the vendor path you build for; dead vendor code still enlarges the trusted computing base you must audit |
| Architecture abstraction | `arch` / platform headers: memory, CPU, interrupt abstractions | Portability seam between core and loader | The abstraction is where backend assumptions leak; note every stub marker at your pin |
| UEFI loader/backend | EFI application entry under `loader`/`uefi` style paths | Loads core from firmware before OS | Firmware-phase memory and paging rules (see `minivisorpkg-patterns`); a Windows-assuming core init will fault here |
| Windows loader/driver backend | Kernel driver entry under `loader`/`windows`/driver paths | Loads core from Ring 0 in a running OS | Driver signing, HVCI, and already-running-Hyper-V gates are this backend's problem |
| Example guests / MicroV-style minimal VM | Example VM definitions and the minimal guest ("MicroV" in project vocabulary) | Proves the core can run a trivial payload | The example guest is a test harness, not a Windows guest; confusing the two produces false "it boots" claims |
| Hypercall / VM-call interface | Hypercall number definitions shared between core and guests | Guest↔host contract | Freeze numbers and argument layout before any second component consumes them |
| Build system | CMake presets / scripts at repo root; submodule manifests | Pins which components build by default | Default preset often builds more than a cheat driver should ship; audit the preset, not just `main` |

At your pin, record: commit hash, submodule list (`git submodule status`), which presets exist, and which backend you actually built. Bareflank trees move components between directories across releases; a path in a blog post from two years ago is a hypothesis. The repo map in your lab notes should be generated from `git ls-files` at your pin, with the table above annotated to match.

### Prerequisites and environment matrix
| Item | How to obtain | Bareflank consequence |
|---|---|---|
| CPU vendor + VMX/EPT or SVM/NPT bits | CPUID dump (Intel leaf 1/7; AMD SVM feature leaves) | Selects the vendor code path; building the wrong-vendor core wastes bring-up days |
| Build backend target | UEFI (OVMF/QEMU) vs Windows driver (WDK) vs Linux-hosted test per your pin's supported loaders | Each backend has a disjoint toolchain; do not start UEFI work with a WDK-only machine |
| CMake + compiler | `cmake --version`; MSVC for Windows backend, GCC/Clang + NASM as the UEFI path requires | SDK component builds are preset-driven; compiler drift shows up as assembler errors in VMX entry stubs |
| Submodule state | `git submodule update --init --recursive` at your pin; record resulting hashes | Uninitialized submodules produce missing-header errors deep in the build that look like code bugs |
| Firmware for UEFI backend | OVMF image matching the build target arch (X64) | Wrong OVMF (IA32) boots nothing and wastes a session |
| Windows build + driver policy | `winver`, Secure Boot/HVCI state, test-signing state of the LAB machine | Windows backend loadability is policy-gated before any hypervisor code runs |
| Hyper-V / VBS already owning VMX? | `systeminfo` hypervisor line; optional-features list | If Hyper-V is active, the Windows backend cannot VMXON; stop and record, do not debug the core |
| Separate-VM requirement | Written statement: does the feature need a *second* VM (MicroV-style payload) or merely virtualize Windows itself? | Bareflank's separate-VM capability is powerful and usually unnecessary; requiring it changes the whole design (see Worked Example 2) |

Component-selection prerequisite: write the one-sentence capability you need from the SDK (EPT management? exit handling? a second VM? just the loader?) before cloning. "Use Bareflank" is not a requirement; "use Bareflank's EPT and VM-exit core under our own Windows loader" is.

### How to read the repo
1. Start from the build presets/scripts, not from `main`. List what the default build produces (binaries, images, drivers) and map each artifact to the backend that consumes it. Artifacts you will never load are cost centers to prune, with the pruning recorded.
2. Read the hypercall/interface headers second. They define the stable contract between components; internal core headers change freely. If two components in your design disagree on hypercall numbers, the shared header wins and both rebuild.
3. Read the vendor split: find where Intel VMX and AMD SVM paths diverge (usually arch directories or `#if` regions). Confirm which path your build compiles. Reading the un-compiled vendor path for an hour is the most common wasted hour in this repo.
4. Read the loader entry for your backend and trace allocation of core structures: who allocates VMCS/EPT/host stacks, from which memory type, before which synchronization point (AP rendezvous). Bareflank's abstraction layer means the *loader* owns these decisions per backend — that is the seam where Windows-pool assumptions leak into UEFI code and vice versa.
5. Read the example guest last. It shows the intended minimal contract (entry point, page tables, hypercall use) and is the fastest way to smoke-test a core build without Windows. Note explicitly what the example guest does *not* prove about running Windows as the guest.
6. Study the exit-handler registration/dispatch mechanism at your pin: hardcoded switch, handler table, or policy objects. Your extension points as a consumer of the SDK are determined here. If exits are a fixed switch in core, your customization is fork-and-patch; if they are registered handlers, your customization is a component. Do not assume one from another release's description.

Reading discipline: for every claim in a secondary write-up ("Bareflank supports X"), find the compiling code path at your pin or downgrade the claim to unverified in ENVIRONMENT.md. This repo's modularity means support statements are per-component and per-backend, rarely global.

### Implementation playbook
**Step 1 — Pin and prune.** Pin a commit, init submodules, record hashes. Build the default preset unchanged once. Then write the component list you intend to ship (core vendor path + one loader + your feature component) and prune the build to exactly that. A hypervisor SDK linked whole into a cheat driver imports example guests, test harnesses, and unused backends into your audit surface and your binary.

**Step 2 — Choose backend by load context, not preference.** UEFI backend when the hypervisor must precede the OS (or when studying pre-OS state); Windows backend when a signed/lab driver load is acceptable and faster to iterate. Switching backends later is a loader rewrite, not a recompile flag, because allocation, paging, and console assumptions differ at the seam.

**Step 3 — Wire the core through the loader seam.** Implement/verify the backend's allocation functions: contiguous, correctly typed memory for VMXON/VMCS/EPT/MSR-bitmaps; per-CPU host stacks and descriptor tables; AP rendezvous before any processor launches a VM. On the Windows backend, allocate at PASSIVE_LEVEL in the loader and never page in root mode; on the UEFI backend, allocate before `ExitBootServices` with types the OS loader respects (see `minivisorpkg-patterns`).

**Step 4 — Freeze the hypercall ABI in a shared header.** Numbers, register conventions, status returns, version field. Validate leaf and size in the host dispatcher before any pointer dereference. Bump the version field on any layout change; usermode and guest components from different builds must fail version check, not corrupt each other.

**Step 5 — Add exactly one feature component at a time.** EPT hook, watchpoint, or second VM (examples below). Each lands with: enable path, observable guest-visible effect, teardown path, and a lab test that fails if the component is absent. Core-first, feature-second ordering prevents attributing loader bugs to your new code.

**Step 6 — Vendor-path verification.** After any rebuild, confirm the compiled vendor path matches the lab CPU (check the build log artifact list and, on Intel, that SVM symbols are absent rather than merely unused). Cross-vendor contamination is silent until runtime feature checks fail on the other vendor's bit definitions.

Key SDK concepts to keep distinct while reading: *hypervisor core* (runs in root mode, owns VMCS/VMCB and EPT/NPT), *loader/backend* (runs before virtualization in firmware or Ring 0, hands the core a machine), *guest* (the virtualized execution — Windows itself, or an example payload VM), *separate VM* (an additional guest the core supervises, in Bareflank vocabulary a MicroV-style payload running beside the host OS), and *hypercall* (the deliberate guest→host channel). Collapsing "guest" and "separate VM" into one concept is the design error Worked Example 2 guards against.


### Worked Example 1 — Extracting an EPT component under your own loader
Goal: reuse Bareflank's EPT construction/policy logic from a Windows driver loader you control, without linking the UEFI backend or example guests.

Procedure:
1. Build stock Bareflank for the Windows backend at your pin and boot it in QEMU/VM. Record the artifact list. This is your known-good core reference.
2. Identify the EPT allocation and population functions the Windows loader already calls. List their memory-type assumptions (pool allocations? contiguous allocations? page-size policy?) in notes.
3. Replace the loader entry with yours, keeping the core calls in the same order the stock loader makes them: feature gate → EPT build → per-CPU VMCS → launch. Any step you cannot map to a stock-loader equivalent is new code; write it before the feature, test it with the stock core.
4. Split 2 MiB entries to 4 KiB only where your feature needs it (hook pages). After any EPT change: `INVEPT` with the narrowest correct scope, then re-run the guest RAM/MMIO readback test (host physical read versus guest read of the same GPA, both a RAM page and a UC MMIO page).
5. Ship only: core (your vendor path), your loader, feature component. Verify by artifact inspection — `dumpbin /headers` class check on the produced driver plus your component list diffed against the build log. Example-guest and other-backend artifacts absent from the image is the pass condition.

Failure this avoids: linking the full SDK "because the example built" and discovering months later that an unused backend's entry point is also reachable in your driver.

### Worked Example 2 — Separate VM (MicroV-style) vs virtualizing Windows
Decision: Bareflank can run a *separate* minimal VM alongside the host, or virtualize the host OS itself. These are different products.

| Question | Separate VM answer | Virtualize-Windows answer |
|---|---|---|
| What runs as guest? | Small payload with its own page tables/entry, written by you | Windows, unmodified, unaware (from its view) |
| Feature fit | Isolated sensor/harness that must not depend on Windows internals | EPT hooks, memory hiding, integrity games against a Windows-running AC |
| Debugging | Payload faults are yours; add serial output freely | Faults present as Windows bugchecks; WinDbg guest debugging required |
| Interface to feature code | Hypercalls from payload to core/host | Hypercalls from a guest driver, or host-side state only |
| Risk | Low to host stability if core is correct | Every core bug is a host crash |

Worked decision: for a lab harness that polls host physical memory on a schedule and exposes results to a usermode tool, run the harness as a separate VM only if you also need it to survive arbitrary Windows state (for example, operating before drivers load). If Windows is always up when the feature runs, a Ring 0 driver component plus the core's EPT services is the smaller design — the separate VM buys isolation you will pay for in payload-development time. Record the decision and the rejected alternative in the design note; "Bareflank can do separate VMs" is a capability statement, not a requirement.

Verification for the separate-VM path: payload prints its build ID over serial, hypercalls the core for one host-physical read, and returns — all while Windows runs its normal workload on the host VM. For the virtualize-Windows path: Windows boots, idles 10 minutes, and survives a guest-driver hypercall ping ×100.

### Troubleshooting table
| Symptom | Likely cause | First check | Fix direction |
|---|---|---|---|
| Build fails on missing headers deep in core | Submodules not initialized, or preset/backend mismatch | `git submodule status`; preset name versus toolchain | Init submodules at pin; rebuild via the documented preset for your backend |
| UEFI backend builds, does nothing at boot | Module present in EFI image build but not started (boot order / wrong FDF placement) | ESP/FDF contents; boot entry list | Place/start per `minivisorpkg-patterns` playbook; confirm with serial DEBUG line |
| Windows backend: VMXON fails though CPUID shows VMX | Hyper-V/VBS already owns VMX on the lab machine | `systeminfo` hypervisor line; optional features | Disable Hyper-V/VBS for the lab config (recorded in ENVIRONMENT.md) or move to UEFI backend; do not debug core code |
| Core boots example guest, Windows guest triple-faults | Guest assumptions from example payload carried into OS guest (paging, APIC, firmware state) | Example guest's page-table/entry assumptions versus Windows requirements | Use the Windows-guest path/tests; example guest proves core only |
| Hypercall works from example guest, faults from Windows driver | ABI mismatch: register convention or version field differs per component build | Shared header hash/version across guest driver and core builds | Rebuild both from one header; enforce version check in dispatcher |
| Binary size far larger than expected | Whole-SDK link including unused backends/examples | Artifact/component list versus build log | Prune preset to core+own loader+feature (Worked Example 1, step 5) |
| Works after pin bump, then APs fault | Vendor/backend path changed at new pin | `git log` for arch/loader dirs between pins | Re-derive repo map at new pin; re-run AP rendezvous test before features |

### Verification harness/checklist
- [ ] Pin recorded: commit, submodule hashes, preset, compiler/CMake versions.
- [ ] Component manifest written: shipped components only; other-backend/example artifacts verified absent from the produced driver/image.
- [ ] Stock build boots once before any modification (known-good baseline in lab log with serial capture).
- [ ] Backend gates pass: CPUID vendor path matches lab CPU; Hyper-V ownership state recorded; firmware/driver policy state recorded.
- [ ] Hypercall ping: 100 consecutive calls, contract registers only changed, version mismatch returns error (tested by deliberately mismatching one side in lab).
- [ ] Guest test appropriate to path: example-guest serial build-ID (separate VM) or Windows boot+idle+ping (virtualized Windows).
- [ ] EPT readback: RAM page and UC MMIO page read identically host-side and guest-side after a split/`INVEPT` cycle.
- [ ] Teardown/second-load cycle test if unload is claimed; if unload is unsupported, notes say so and load is treated as one-way per boot.
- [ ] AP test: all logical processors virtualized, 60 s guest stress, zero VM-entry failures in dispatcher counters.

### Limits and failure modes
Modularity is an audit obligation, not a free win: every component you keep is code whose backend assumptions (allocation, paging, logging, console) must be re-verified in *your* loader context. The most dangerous Bareflank failure mode in cheat work is compositional — each piece defensible alone, the linked whole exposing a hypercall or loader path no single component review would approve. Review the linked artifact's entry points and hypercall surface as a unit.

Support-matrix limit: "Bareflank supports UEFI and Windows" means loaders exist for both at reviewed pins; it does not mean every core feature works identically under both, nor that AMD and Intel paths are equally exercised at your pin. Your ENVIRONMENT.md must state backend + vendor + pin for every test result, or the result does not transfer.

Size/footprint honesty: a pruned Bareflank-based driver is a legitimate engineering artifact; an unpruned whole-SDK link with example guests is review-rejectable for footprint alone, before any detection-surface discussion (`ac-surface-map`).

### Combine matrix
| Need | Combine with | Why |
|---|---|---|
| Field-level VMCS/EPT correctness in core usage | `vmx-vmcs-control` | SDK abstracts fields; this skill is the field reference |
| Choosing Bareflank vs a single-purpose HV (hvpp/HyperPlatform/matrix-rs/barevisor) | `hypervisor-ring-minus1`, `game-security-layer` | Cheapest-ring and maintenance-cost analysis |
| UEFI backend packaging/boot details | `minivisorpkg-patterns` | EDK2 package discipline the UEFI loader inherits |
| Windows backend driver scaffolding | `windows-drivers-rs`, `wdm-driver-rs`, `wdk-template-cpp` | Loader is a driver; packaging is a driver problem |
| Ring -1 ↔ Ring 0 feature bridge | `uefi-hypervisor-bridge` | Hypercall/shared-memory ABI design |
| EPT hook feature built on the core | `ept-stealth-hooks` | Hook mechanics above SDK topology |
| AC surfaces against a modular HV | `kernel-ac-study`, `ac-surface-map` | Presence, timing, integrity checks do not care which SDK |
