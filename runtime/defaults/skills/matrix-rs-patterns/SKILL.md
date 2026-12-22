---
id: matrix-rs-patterns
name: matrix-rs-patterns
description: Patterns from memN0ps/matrix-rs Rust Type-2 Blue Pill. Trigger on matrix-rs, memN0ps, Rust hypervisor, Blue Pill, MTRR.
---

# matrix-rs Patterns

## Goal
Rust Type-2 Blue Pill with table isolation.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Custom tables; MTRR; exit structure; careful alloc.

## Verification
Launch OK on lab.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
PG hide claims must be revalidated.

## Combine with
`vmx-vmcs-control`.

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


## Maturity appendix — matrix-rs-patterns

### Repo map
Clone `memN0ps/matrix-rs` at a pinned commit and read it by crate role, not by alpha order. The useful mental split is: platform/loader code that runs before virtualization, per-CPU VMX bring-up, EPT construction and MTRR handling, the VM-exit dispatcher, and the small host-side support routines that must never be confused with guest code. When a name in the tree differs at your pin, map by responsibility before trusting any third-party write-up of the repo.

| Area | What to locate first | What it owns | Failure if misread |
|---|---|---|---|
| Loader / entry | The Type-2 entry invoked from the Windows driver path | Feature checks, allocation, per-processor launch order | Virtualizing CPU 0 before helpers exist for AP startup |
| CPU feature gates | CPUID leaf checks for VMX, EPT, VPIDs, unrestricted guest, INVEPT/INVVPID | Whether the machine can run the design at all | Silent fallback to software emulation assumptions |
| VMCS setup | Guest/host state fields, pin/primary/secondary/exit/entry controls | What exits exist and what state the host resumes with | Exit storms or a guest that faults on entry |
| EPT building | PML4/PDPT/PD/PT allocation, identity map, large-page choice | Guest physical to host physical translation seen by the guest | Wrong memory-type attributes and incoherent DMA views |
| MTRR handling | Fixed and variable MTRR reads, UC/WC/WT interactions with EPT memory types | Effective cacheability of every GPA | Stale or wrong-type EPT entries that only fail under device MMIO |
| Exit dispatch | Reason-code match arms for CPUID, MSR, EPT violation, VMCALL, interrupt-window and timing exits | Semantics the guest observes | Any arm that returns wrong RIP/RAX corrupts the guest visibly |
| Host tables | GDT/IDT/TSS, stack, and per-CPU host data allocated for VMX root | The code that handles exits without trusting guest tables | Host table reuse across CPUs causing cross-processor corruption |
| Hypercall surface | VMCALL number/leaf convention and argument registers | The only intentional guest-to-host channel | A hypercall that is reachable and unauthenticated by design accident |

Isolation is the headline pattern to verify in the source you actually build: host descriptor tables, host stacks, and EPT roots are per-CPU objects allocated and zeroed before `VMXON`, never borrowed from the guest OS pool pages that the guest can later scribble on. Confirm the allocator used in the loader path returns physical-contiguous, correctly aligned memory for VMXON regions, VMCS objects (4 KiB-aligned, revision-checked), EPT paging structures, MSR bitmaps, and I/O bitmaps. Note which allocations use the Windows pool before launch versus statically reserved pages; that choice decides what survives if the loader driver unloads while the hypervisor is still resident.

### Prerequisites and environment matrix
Fill this table from the lab machine itself (`winver`, `msinfo32`, and a CPUID dump), not from the machine you wish you had. A Type-2 Rust hypervisor has three independent gates — firmware, Windows policy, and silicon — and failing any one aborts bring-up before a single VM-exit handler matters.

| Item | How to obtain | matrix-rs consequence |
|---|---|---|
| CPU vendor, family/model, stepping | CPUID leaf 1 / vendor string; record exact step | VMX capability bits and errata differ per step; AMD SVM paths are a different repo's problem |
| VMX / EPT / VPIDs / URG bits | CPUID leaf 1 ECX; leaf 7 EBX for EPT exit controls | Missing URG changes real-mode and SMM handling; missing VPIDs forces INVVPID-heavy invalidation |
| Nested virtualization state | Hyper-V present? `systeminfo` hypervisor line | If Hyper-V already owns VMX, a Type-2 loader cannot `VMXON` — this is a stop, not a retry |
| Secure Boot / HVCI / Memory Integrity | `msinfo32` → Device Guard, Windows Security → Core isolation | HVCI does not block a signed loader by itself, but it changes W^X expectations for host code pages |
| Windows build and `ntoskrnl` hash | `winver`, file version of `C:\Windows\System32\ntoskrnl.exe` | Loader structure offsets (processor blocks, idle threads) are per-build; pin the table |
| Rust toolchain | `rustc --version`, target `x86_64-pc-windows-msvc` or the UEFI target if using an EFI loader variant | Edition and LTO settings change codegen around `asm!` blocks; record the exact toolchain |
| WDK / SDK for the Windows loader | Documented WDK version matching the lab Windows build | Mismatched WDK headers produce a driver that loads and then faults on a layout assumption |
| Lab recovery | VM snapshot or second boot entry plus WinDbg over serial/network KD | A VMX misconfiguration triple-faults; recovery must not depend on the guest that just died |
| IOMMU (VT-d) present/enabled | Firmware settings screen and OS device manager | Determines whether DMA-capable devices see identity-mapped GPAs coherently |


### How to read the repo
1. Start at the loader entry and trace top-down: feature checks → allocation → per-CPU launch → guest resume. Mark every `asm!` block; those are the trust boundary where Rust type safety ends and raw register discipline begins.
2. Read the VMCS setup next. For each control field, find which exit it enables and which dispatcher arm consumes the resulting exit reason. A control set with no consumer is dead weight that still costs exit latency; a consumer with no enabling control is unreachable code that looks like a feature.
3. Read EPT construction before the exit dispatcher. Identity mapping with 2 MiB pages is the default large-page strategy in most Type-2 designs; note exactly where a 2 MiB entry would be split to 4 KiB (hook pages, MMIO holes, UC regions) and what invalidation follows (`INVEPT` scope: single-context versus all-context).
4. Read MTRR handling as its own subsystem (see Worked Example 1). Cross-check every EPT memory-type decision against the Intel SDM effective-memory-type rules: MTRR type combined with PAT-derived type; UC is unambiguous, others follow documented precedence.
5. Read the exit dispatcher as a table, not as prose. Build a reason → arm → guest-visible effect map on paper. For each arm note: does it advance guest RIP, does it write RAX/RFLAGS, does it inject an event, does it re-enter or emulate?
6. Read allocation and teardown last, with suspicion. VMX teardown is not "free the pool and return STATUS_SUCCESS": every processor must be de-virtualized (`VMPTRLD` to a fresh VMCS, `VMCLEAR`, `VMXOFF`) before any host page it references is released. If the repo's loader path has no symmetric Python-of-record for unload, assume unload is unsupported and treat the loadable as boot-persistent in your lab notes.


### Implementation playbook
**Step 1 — Feature gate before allocation.** Evaluate CPUID.1:ECX bits for VMX (bit 5), SMX-off expectations, and the secondary-control leaves under `IA32_VMX_PROCBASED_CTLS`/true-control MSRs (`IA32_VMX_TRUE_PINBASED_CTLS`, `IA32_VMX_TRUE_PROCBASED_CTLS`, `IA32_VMX_TRUE_SECONDARY_CTLS`, `IA32_VMX_TRUE_ENTRY_CTLS`, `IA32_VMX_TRUE_EXIT_CTLS`). Prefer the TRUE MSRs when present; the legacy MSRs may expose controls the silicon ignores. Fail the load with a per-feature status code the usermode harness can print.

**Step 2 — Allocate root-mode structures.** For each processor: one VMXON region, one VMCS object, one host stack (guarded, sized for the deepest exit path including any logging you left in a lab build), one host GDT/IDT/TSS set, one MSR bitmap pair (read and write bitmaps, 2 KiB each class), and EPT paging structures. Zero everything. Write the VMCS revision identifier from `IA32_VMX_BASIC` into the first dword of the VMCS object; a stale revision field is a `VMPTRLD` failure that looks like random loader corruption.

**Step 3 — Build EPT before launch.** Walk the host physical address space the guest will use and install entries. Decide the page-size policy explicitly: 2 MiB PD entries where the whole 2 MiB range is uniform RAM with WB type, split to 4 KiB PT entries around MMIO gaps, firmware-reserved holes, and any page you intend to hook or watch. Set memory type from the MTRR-combined result per 4 KiB page at minimum wherever MTRRs are non-uniform. Finish with `INVEPT` (all-context if any doubt) before first `VMLAUNCH`.

**Step 4 — Program VMCS fields in dependency order.** Host state first (CR0/CR3/CR4 host masks and read shadows, host segment bases/limits/selectors, host TR/IDT/GDT bases, host RIP/RSP pointing at your exit handler), then guest state (CR0/CR3/CR4 as the OS expects them, segment registers, RFLAGS, RIP/RSP for the resume point, activity state), then controls. The classic bug is programming guest CR3 from the loader's current CR3 without masking PCID/no-flush bits the guest entry will reject.

**Step 5 — First launch and exit-loop discipline.** `VMLAUNCH` (after `VMPTRLD`/`VMCLEAR` ordering per SDM), then handle exits in a loop that always ends in one of: `VMRESUME` with corrected guest state, event injection (`VM_ENTRY_INTR_INFO_FIELD` plus valid interrupting-info), or a recorded fatal path. Never fall through the exit handler into ordinary Rust code with VMX root state half-restored; the host stack discipline is the contract.

**Step 6 — Hypercall ABI freeze.** Define the VMCALL leaf numbers, argument registers, and error returns in a shared header before usermode code exists. Validate leaf range and argument sizes in the dispatcher before dereferencing anything. A hypercall that trusts a guest-supplied physical address without range-checking against the EPT is a host-compromise primitive by construction.

**Step 7 — Teardown symmetry.** De-virtualize every CPU first, invalidate EPT translations, then free. Test unload on a VM snapshot before testing it on bare metal; a teardown bugclass is "second load triple-faults because VPIDs/EPTP from session one leaked", which only appears on the second cycle.

VM-exit reasons worth mapping before touching dispatcher code: CPUID (10), VMCALL (18), MSR read/write (31/32), CR/DR accesses (28/29), I/O (30), EPT violation (48), EPT misconfiguration (49), VM-entry failures (33/34). Recheck numbering against your SDM revision; each reason gets exactly one arm declaring its RIP/flags effect.

### Worked Example 1 — MTRR-aware EPT memory types
Problem: identity EPT built with uniform WB 2 MiB entries passes boot and simple RAM tests, then faults or corrupts data when the guest touches a UC MMIO region or a WC framebuffer aperture, because the effective type is not WB.

Procedure:
1. Dump `IA32_MTRRCAP`, `IA32_MTRR_DEF_TYPE`, and each variable pair `IA32_MTRR_PHYSBASEn/PHYSMASKn` from the loader before launch; include fixed-range MTRRs (`IA32_MTRR_FIX64K_00000` through `IA32_MTRR_FIX16K_80000`, `IA32_MTRR_FIX4K_C0000`..`F8000`) when `MTRRCAP.FIX64K_WC` and fixed ranges are supported.
2. For each 2 MiB EPT candidate range, compute the combined MTRR type over the range. If the range contains more than one type, or any non-WB type, split to 4 KiB entries and assign per-page types using SDM precedence: UC wins over all; WC loses to WT/WB conflicts per the documented tables; uncacheable and write-combining interactions with PAT (guest `IA32_PAT`) are resolved by the hardware from the EPT type you set, so your job is only to set the EPT-requested type correctly.
3. MMIO apertures that firmware maps UC via variable MTRRs must get UC EPT entries even if the RAM below identity-maps WB. The check that proves the fix: guest reads a known device-status register through the EPT view and a host-side physical read of the same GPA return identical bytes, and a UC write is not write-combined into a burst the device rejects.
4. Invalidate with `INVEPT` after any type change and re-run. A missing invalidation presents as "the first access after the change works, later accesses use the old type", which is cache/TLB state, not a logic error in your type table.

Deliverable note: record the MTRR dump and the resulting split list in lab notes. On a different board the same Windows build has different apertures; the split list is machine data, not portable code.


### Worked Example 2 — CPUID exit arm and host/guest RIP discipline
Problem: a minimal Type-2 hypervisor must answer guest CPUID leaves (feature enumeration, timing leaves, hypervisor-presence leaf 0x40000000 range) without leaking host topology it did not intend to expose and without corrupting guest state.

Procedure:
1. On VM-exit reason 10, read guest RCX (leaf) and RDX (subleaf) from the exit-qualification-free GPR area the dispatcher saved. Dispatch on leaf: leaf 1 and leaf 7 subleaves 0/1 are the ones guests actually compute feature decisions from; leaf 0x15/0x16 timing leaves and leaf 0x40000000 hypervisor range are where presence policy lives.
2. Execute native `CPUID` in root mode only if your design intends pass-through for that leaf; otherwise synthesize values. Mixing the two per-leaf without a table is how a guest sees VMX bit set in leaf 1 but absent secondary controls — a configuration no real CPU ships, and therefore a fingerprint.
3. Write results to guest RAX/RBX/RCX/RDX positions per leaf definition, then advance guest RIP. CPUID is a serializing instruction whose length is 2 bytes (`0F A2`) absent prefixes; the dispatcher must advance by the decoded length of the faulting instruction, not by a hard-coded 2, if prefix bytes are possible in guest code you do not control. Re-read the instruction bytes from guest memory through your EPT-aware path rather than assuming length.
4. Preserve every other guest GPR exactly. The test that catches sloppy arms: a guest harness function that loads sentinel values into all caller-saved registers, executes CPUID, and verifies only the four contract registers changed.

Failure signature to recognize: guest Windows boots, then a driver doing feature detection (for example a graphics or crypto driver reading leaf 7) mis-enables a path and bugchecks minutes later. Root cause is almost always a dispatcher arm for a leaf the simple boot test never queried. The fix is the reason→arm→leaf table from How to read the repo, extended to CPUID leaves, reviewed before any feature work.

### Troubleshooting table
| Symptom | Likely cause | First check | Fix direction |
|---|---|---|---|
| `VMLAUNCH` fails, guest never runs | VM-entry failure reasons 33/34 set in VMCS field | Read `VM_INSTRUCTION_ERROR` and entry-failure VMCS fields via the exit path | Correct the offending guest/host field; entry failures are field-accurate, read them literally |
| Triple fault immediately after launch | Host CR3 or host IDT base invalid | Host-state fields versus loader's live registers | Point host CR3 at loader PML4; load host IDT/GDT bases from your own tables |
| Works on CPU 0, faults on APs | Per-CPU structures shared or allocated after CPU 0 launched | Allocation order versus AP startup rendezvous | Allocate all per-CPU objects before any `VMXON`; rendezvous APs on a barrier |
| Guest hangs on first device access | EPT misconfiguration (49) or wrong memory type | EPT violation qualification GPA versus MTRR dump | Split entry, set UC where MTRRs demand UC, `INVEPT` |
| Exit storm on RDMSR of a benign MSR | MSR bitmap read side not blocking/emulating as intended | Bitmaps for the specific MSR index (read vs write, low/high range) | Set bitmap bits deliberately; emulate or pass through per MSR class, never blanket-allow |
| Second load after unload triple-faults | VPIDs/EPTP or VMCS objects not cleared on teardown | Teardown order versus allocation order | De-virtualize all CPUs, invalidate, then free; clear VMCS with `VMCLEAR` |
| Windows boots, game AC reports hypervisor presence | CPUID hypervisor bit / timing leaves inconsistent with intended policy | Leaf 1 ECX.31, leaf 0x40000000-0x40000010, `IA32_VMX_MISC` timer behavior | Decide policy per leaf (see hypervisor skills); inconsistency, not presence alone, is the usual flag |
| Random corruption only under memory pressure | Guest page allocator reusing pages your EPT still maps with old GPA | EPT lifetime versus guest physical page reuse | EPT is identity over host physical pages; above-4 GiB and hotplug ranges need explicit mapping policy |

### Verification harness/checklist
Run in order on a snapshot-restored VM; do not skip the boring steps, they isolate which layer broke.

- [ ] Feature gate prints raw CPUID leaves 1/7 and TRUE-control MSR values; load aborts cleanly (no partial virtualization) when a required bit is missing.
- [ ] 100 consecutive loader ping hypercalls succeed; each returns the documented status and leaves guest GPR/RIP unchanged outside the contract registers.
- [ ] Guest harness: sentinel-register CPUID test passes for leaves 0, 1, 7.0, 7.1, 0x80000000-range maximum.
- [ ] Guest harness: RDMSR/WRMSR of one emulated MSR and one pass-through MSR return architecturally correct values.
- [ ] MTRR test: read a known MMIO register and a known RAM location through guest; host physical reads match for both type classes.
- [ ] AP startup: virtualize with all logical processors online; run 60 s of guest CPU+memory stress (guest prime95-class load or OS memory diagnostic in-VM) with no VM-entry failures in the dispatcher death counter.
- [ ] Teardown cycle: load → stress 60 s → unload → load again → stress 60 s. Second cycle is the test; the first cycle passing proves only launch.
- [ ] WinDbg attached throughout; any VM-entry failure fields captured to the lab log before snapshot restore.
- [ ] Environment matrix (above) filled from this machine; hypervisor-presence policy recorded per CPUID leaf.

### Limits and failure modes
Rust removes whole bug classes (use-after-free on safe paths, data races on shared dispatcher state) and none of the silicon ones. The failure modes that remain are all architectural: wrong VMCS field semantics, EPT type errors against MTRRs/PAT, invalidation scope mistakes, and AP-rendezvous races in the loader. Treat any PatchGuard-related claim for this design as a per-Windows-build hypothesis: PatchGuard (`KeBugCheck` KPP checks) scans kernel code and critical structures, and a Type-2 hypervisor that never writes guest kernel memory avoids some checks by construction while remaining exposed to timing, presence, and integrity surfaces that other skills in this pack enumerate (`ac-surface-map`, `kernel-ac-study`). Do not extrapolate a clean lab boot on one Windows build into a claim about another build's PG timers or AC stack walks.

Portability limit: matrix-rs patterns are Intel VMX patterns. AMD SVM (VMCB, NPT, `VMRUN`/`VMMCALL`) shares vocabulary ("nested paging", "exit codes") and almost no field layout. Translating this skill to SVM means re-deriving every structure against the AMD APM; keep the playbook shape, replace every field.

Teardown honesty: if your fork cannot unload cleanly, say so in the build notes and treat load as one-way per boot. A hypervisor that cannot come down is operationally a boot component, with the recovery and Secure Boot implications that follow (`secure-boot-tpm-surface`).

### Combine matrix
| Need | Combine with | Why |
|---|---|---|
| VMCS field semantics, exit controls, INVEPT/INVVPID detail | `vmx-vmcs-control` | Field-level reference this repo study assumes |
| EPT hook design (split pages, dual view) | `ept-stealth-hooks`, `pte-hook-engine` | Hook mechanics above identity mapping |
| Whether Type-2 is the right ring at all | `hypervisor-ring-minus1`, `uefi-hypervisor-bridge` | Ring choice and UEFI-early alternatives (barevisor, illusion-rs, MiniVisorPkg) |
| Rust Windows loader scaffolding | `windows-drivers-rs`, `wdm-driver-rs` | The loader is a WDM driver; its packaging problems are driver problems |
| AC presence/integrity surfaces against a Type-2 HV | `kernel-ac-study`, `ac-surface-map` | Stack walks, EPT detection, CPUID/timing checks |
| Physical R/W for the feature above the HV | `physical-memory-rw` | CR3 walk is independent of who owns VMX |
