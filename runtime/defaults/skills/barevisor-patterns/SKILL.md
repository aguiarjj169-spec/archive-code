---
id: barevisor-patterns
name: barevisor-patterns
description: Patterns from tandasat/barevisor — minimalist Rust UEFI + Windows kernel hypervisor core. Same hvcore for .efi and .sys, Intel + AMD. Trigger on barevisor, tandasat, UEFI hypervisor, Rust HV, hvcore.
---

# barevisor Patterns

## Goal
Minimal Rust hvcore for EFI+SYS, Intel+AMD.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Vendor pin; dual vendor paths; shared core; VMCALL ABI.

## Verification
Both loaders build.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Not a full feature HV.

## Combine with
`uefi-hypervisor-bridge`.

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


## Mature expansion — barevisor hvcore (shared EFI/SYS core, Intel + AMD)

This expansion is specific to the barevisor shape described above: one minimal
Rust `hvcore` linked into both a UEFI application and a Windows kernel driver,
with vendor-specific Intel VT-x and AMD SVM backends behind a common exit
policy and a single VMCALL/hypercall ABI. Everything below assumes that shape.
Where upstream names are not given in the body, modules are named by role;
map each role to the crate/file you actually cloned before writing code.

### Repo map (module/file responsibilities as described in the body)

| Role (map to your clone) | Responsibility | What it must never do |
|---|---|---|
| Shared hvcore (core bring-up) | Per-CPU virtualization bring-up, guest/host state definition, exit dispatch loop, common policy (advance RIP, inject event, fail-closed abort) | Must not call UEFI Boot Services or WDK APIs directly; that would break the second loader |
| Intel vendor backend | VMXON/VMPTRLD, VMCS setup, EPT construction, VM-exit decoding for VMX reasons, INVEPT/INVVPID discipline | Must not own the hypercall ABI semantics beyond decoding the instruction that carries it |
| AMD vendor backend | SVM enable (EFER.SVME), VMCB setup, NPT construction, VMEXIT decoding, TLB flush (`INVLPGA`/ASID discipline per APM) | Must not assume EPT bit layouts; NPT PTE encodings differ from EPT and mixing them corrupts memory attributes silently |
| UEFI loader (`.efi`) | Runs before Windows: locates memory map, allocates hvcore image + per-CPU stacks/pages, virtualizes every processor, then `ExitBootServices` path and hand-off to the OS loader image | Must not rely on a filesystem, registry, or device objects; firmware services disappear after exit |
| Windows loader (`.sys`) | `DriverEntry`/`DriverUnload` lifecycle, dispatch device or IOCTL surface in the lab, IRQL-aware second-stage entry, orderly devirtualization on unload | Must not re-initialize a CPU the EFI path already virtualized without checking the virtualized flag |
| Hypercall/VMCALL ABI layer | Numbered leaf functions, register/stack argument convention, magic/version negotiation, status codes returned to ring 0/3 | Must not trust caller pointers; validate guest-physical ranges before any host dereference |
| Per-CPU context | VMCS/VMCB pointer, host stack, EPT/NPT root, exit counters, vendor state struct | Must not be shared writable across CPUs; cross-CPU signalling goes through IPIs/hypercall, never a shared mutable struct |

Reading rule: if a file mentions both `UEfi`/`BootServices` and WDK types, it
is in the wrong layer for this design. The whole value of barevisor over a
Type-2-only core is that the core compiles once and both loaders are thin.

### Prerequisites and environment matrix

| Item | barevisor requirement | How to check |
|---|---|---|
| CPU | Either Intel VT-x + EPT, or AMD SVM + NPT — one machine uses one backend; do not expect both on one host | Firmware setup + CPUID leaf 1 ECX VMX bit (Intel) / SVM bit (AMD); read the SDM/APM feature leaves, not a marketing page |
| Firmware | UEFI (not legacy BIOS/CSM) for the `.efi` path; Secure Boot policy decided before first boot attempt — see failure modes | `Confirm-SecureBootUEFI` in PowerShell; firmware vendor/version recorded |
| OS | Windows x64 for the `.sys` path; record exact build (`winver`) because loader behaviour and signing policy differ per build | `winver`, `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion` `CurrentBuildNumber` |
| Rust toolchain | One pinned toolchain for both targets; the `.efi` target is a UEFI target triple, the `.sys` target builds as a kernel binary — they are not the same `cargo build` invocation | `rustc --version`, `rustup show`; record in `BRINGUP.md` |
| Hyper-V / VBS / HVCI | Must be **off** for barevisor to own VMX/SVM. If Hyper-V is present it already owns the hardware; a second `VMXON`/SVM enable fails or triple-faults | `systeminfo`, `msinfo32` → Virtualization-based security; Device Guard/HVCI toggles |
| Memory | Enough contiguous/low guest-physical memory for EPT/NPT tables — barevisor's minimalism means identity-mapped EPT/NPT over all RAM, so table size scales with RAM | Host RAM size from firmware/OS; compute identity-map table pages before coding (2 MB pages where available cut this drastically) |
| Debug | Serial/UEFI debug output available pre-OS; kernel debugger attachable for the `.sys` path. A fault before `ExitBootServices` leaves no Windows crash dump | QEMU/OVMF or real second machine with serial; WinDbg over net/serial for the driver stage |

Intel vs AMD decision is per-machine, made at build/load time by selecting the
backend, never by runtime probing inside the exit loop. Both backends must
produce the same exit-policy outcomes (e.g. "missed hypercall → inject #UD or
skip per ABI") so the loaders and callers stay vendor-blind.

### How to read the repo (entry points, order of study)

1. **The shared core entry first.** Find where hvcore exposes one
   `init`-shaped function taking per-CPU callbacks/context. Read its parameter
   list before either loader: it defines exactly what the two loaders must
   agree on (stack, pages, vendor selection).
2. **One vendor backend end-to-end** (whichever matches your lab CPU). Follow
   enable → root table build → per-CPU launch → exit decode → resume. Note
   every place the backend returns a generic outcome to the core.
3. **The other vendor backend, diff-only.** Read it looking for semantic
   mismatches: same outcome codes? same hypercall decoding point? Different
   flush instructions are expected; different policy is a bug farm.
4. **The EFI loader.** Trace memory allocation (where do hvcore pages come
   from?), the all-CPU virtualization loop, and what state is deliberately
   left for the `.sys` loader vs. rebuilt by it.
5. **The SYS loader.** `DriverEntry` order, unload/devirtualize order, and how
   it detects "already virtualized by EFI" — that check is the seam where
   double-virtualization bugs live.
6. **The hypercall dispatch.** Last, because it sits on top of all of the
   above. List leaf numbers, argument registers, and status codes into a table
   before writing any caller.

Do not start from the hypercall and work down; in a minimal core the exit
loop and vendor decode determine what ABI leaves are even safe to offer.

### Implementation playbook (bring-up sequence from the body)

1. **Pin and inventory.** Clone the revision you will ship, record the commit
   and toolchain in `docs/ENVIRONMENT.md`, and fill the matrix above plus:
   CPU model/stepping, firmware version, RAM, Secure Boot on/off.
   Check: both `.efi` and `.sys` build from a clean checkout before any edit.
2. **Build both loaders unmodified.** Boot the EFI build on a scratch disk/VM
   snapshot with Hyper-V off. Check: machine reaches the OS boot manager with
   the hypervisor active (firmware screen completes; no triple fault loop).
3. **Verify per-CPU coverage.** Instrument (lab only) a counter incremented on
   every CPU during bring-up; expected value equals online processor count.
   Check: count matches `bcdedit`/OS processor count on the same boot.
   Failure here means one CPU runs bare-metal while others are virtualized —
   any later EPT/NPT hook on that CPU silently does nothing.
4. **Freeze the hypercall ABI.** Write the leaf table (number, inputs,
   outputs, error codes, vendor behaviour) as a shared header/struct used by
   both loaders and the usermode caller. Version it; a magic + ABI version
   check is leaf 0, before any privileged leaf.
5. **Round-trip a ping leaf.** Ring-0 caller issues hypercall with magic and
   version; core replies with status + backend id (Intel vs AMD) + per-CPU id.
   Check: 1000 consecutive calls, replies stable, exit counter increments by
   exactly the call count on the calling CPU.
6. **Add one memory service, read-only first.** E.g. guest-physical → host
   translation query for a known firmware/OS page. Validate the supplied GPA
   range against the identity map before returning anything. Check: known
   page round-trips; out-of-range GPA returns a defined error, no fault.
7. **Only then add mutation leaves.** Writes, hook install, or page-protection
   changes go behind the negotiated ABI version and a lab-only build flag.
   Each mutation leaf lists its invalidation step (INVEPT type / ASID flush)
   explicitly; "no invalidation needed" must be justified per vendor.
8. **Exercise both unload paths.** `.sys` unload devirtualizes cleanly while
   EFI-launched state is either adopted or torn down in a documented order —
   pick one and test it. Check: reboot after unload is clean; loading,
   unloading, reloading the `.sys` does not fault on stale VMCS/VMCB state.
9. **Cross-vendor regression.** Repeat steps 3–7 on the other vendor's machine
   (or VM with nested SVM/VTX firmly documented as "nested, indicative only").
   Check: ping + read-only leaf results match; timing/performance may differ,
   semantics must not.

### Worked example 1 — EFI-first bring-up with per-CPU coverage proof

Goal state: boot a lab machine where the EFI loader virtualizes every CPU and
the Windows loader later adopts that state without re-launching.

Skeleton (adapt names to your clone; structure follows the body: thin loader,
thick shared core):

```rust
// UEFI loader role — pseudocode-shaped Rust, name-map to upstream items
fn efi_entry(image: Handle, table: *mut SystemTable) -> Status {
    let boot = unsafe { &*(*table).BootServices };
    let cpus = enumerate_processors(boot);            // firmware count
    let ctx = alloc_per_cpu_contexts(boot, cpus)?;    // pages, stacks, roots
    let vendor = detect_vendor();                      // Intel VMX or AMD SVM
    match vendor {
        Vendor::Intel => intel_backend::build_identity_ept(&mut ctx)?,
        Vendor::Amd   => amd_backend::build_identity_npt(&mut ctx)?,
    }
    for cpu in 0..cpus {
        hvcore::virtualize_cpu(cpu, &ctx[cpu], vendor)?; // VMXON/SVM per CPU
        signal_cpu_started(cpu);                          // IPI to next CPU
    }
    // Physical count gate: every CPU must report in before ExitBootServices.
    wait_all_started(cpus, TIMEOUT_MS)?;
    hvcore::mark_virtualized_flag(); // what the .sys loader checks later
    exit_boot_services(table)
}
```

Concrete checks that make this more than a sketch:

- `enumerate_processors` result is cross-checked after boot against the OS
  count (step 3 of the playbook). A mismatch discovered in Windows means the
  firmware enumeration missed a CPU — fix enumeration, never "virtualize the
  rest from the driver" as a silent fallback, because hot-plug/offline CPUs
  then have undefined state.
- The identity EPT/NPT is built **before** the first launch. Building it after
  the first `VMLAUNCH`/`VMRUN` means the first guest instructions execute
  with a half-built root — a classic source of "boots on one machine, triple
  faults on another with more RAM".
- `mark_virtualized_flag` lives in a page allocated by the loader and mapped
  where both loaders can find it (same allocation handed to the OS, or a
  documented ACPI/config handoff). The `.sys` loader's first act is reading
  it: set → adopt-and-skip-launch; clear → full launch path. Getting this
  backwards is the double-launch fault.

### Worked example 2 — vendor-neutral hypercall ping across Intel and AMD

ABI first, then the two decode points. One leaf, frozen before callers:

```text
Leaf 0x0001  HV_PING
  in : RCX = magic (fixed constant, shared header)
       RDX = expected ABI version (u32)
  out: RAX = status (0 OK; 1 bad magic; 2 version mismatch; 3 unknown leaf)
       RBX = backend id (1 Intel, 2 AMD)
       RCX = calling-CPU index (must equal caller's expectation in tests)
       RDX = ABI version actually implemented
```

Intel side (`VMCALL` exit): read RCX/RDX from the guest register state in the
VMCS, dispatch on magic+leaf, write results to the guest registers, advance
guest RIP past `VMCALL` by its instruction length, `VMRESUME`. AMD side
(`#VMEXIT` VMEXIT_VMMCALL): same register convention read from the VMCB,
identical dispatch function in hvcore, advance RIP past `VMMCALL` per VMCB
control area. The dispatch body lives in the **shared core**; backends only
translate "what happened + registers" into the core's call. That is the
testable seam:

```rust
// shared core dispatch — one implementation, both vendors
fn hypercall(regs: &mut GuestRegs) -> Outcome {
    if regs.rcx != MAGIC { regs.rax = 1; return Outcome::Advance; }
    if regs.rdx != ABI_VERSION { regs.rax = 2; regs.rdx = ABI_VERSION as u64;
                                 return Outcome::Advance; }
    match leaf(regs) {
        HV_PING => { regs.rax = 0;
                     regs.rbx = BACKEND_ID as u64;   // set per backend
                     regs.rcx = current_cpu() as u64;
                     Outcome::Advance }
        _ => { regs.rax = 3; Outcome::Advance }
    }
}
```

Verification for this example: a ring-0 lab caller loops 1000 pings per CPU
(pinned threads), asserts status 0, backend id matches the machine, CPU index
matches the pin, and an exit counter on the host side increments by exactly
1000 per CPU. Then bump only the caller's expected version → status 2 with no
fault. Then corrupt the magic → status 1. Any fault instead of a status means
a backend forgot the RIP advance or wrote results to host registers — the two
bugs this example exists to catch.

### Troubleshooting table

| Symptom | Likely cause | Fix |
|---|---|---|
| Triple fault immediately, before OS loader screen | EPT/NPT root incomplete at first launch; or VMX/SVM enabled on one CPU while root pages not yet globally visible | Build full identity map before any launch; publish roots, then launch all CPUs; re-check RAM-size table math |
| Boots, but hypercall works from some threads only | A CPU was never virtualized (firmware enumeration missed it or IPI start timed out and was ignored) | Enforce the all-CPU count gate at EFI stage; fail boot loudly in lab instead of continuing |
| `.sys` load faults with VMX/SVM error | Driver tried to launch an already-virtualized CPU (EFI flag unread/mislocated) | Implement adopt-vs-launch check on the shared flag; log (lab) which path was taken per CPU |
| Ping returns fault (#UD/gpf) not status | Backend didn't advance RIP past VMCALL/VMMCALL, or wrote reply to wrong register file | Compare Intel/AMD decode paths side by side; run the status-code tests from Example 2 |
| Works on Intel lab box, triple-faults on AMD | Shared code assumed EPT encodings (e.g. large-page bit position) valid for NPT, or flush used INVEPT on SVM | Audit every table-bit and flush site for vendor guards; NPT uses ASID/TLB discipline, not INVEPT |
| Machine boots only with Secure Boot off, hangs with it on | Unsigned `.efi` rejected, or boot services allocation policy differs under Secure Boot | Document as lab-only config; do not "fix" by weakening firmware settings silently — record the required policy in the matrix |
| Hyper-V present: enable fails or instant bugcheck | Hyper-V already owns VMX/SVM; second root competitor | Disable Hyper-V/VBS for this HV (matrix row); never attempt co-existence in this design |
| Unload/reload of `.sys` faults | Stale VMCS/VMCB or root pages freed while a CPU still references them | Devirtualize order: stop exits → quiesce CPUs → free roots last; no page freed while any CPU's VMCS/VMCB names it |

### Verification harness/checklist

- [ ] Clean-checkout builds: `.efi` and `.sys`, pinned toolchain recorded.
- [ ] Cold boot to OS with EFI hypervisor active; firmware + OS screens complete.
- [ ] Per-CPU virtualization count == online CPU count (firmware count == OS count).
- [ ] Hyper-V/VBS/HVCI confirmed off for the test boot; recorded in matrix.
- [ ] Ping leaf: 1000 calls/CPU, status/backend/CPU-index assertions pass (Example 2).
- [ ] Bad magic → status 1; wrong version → status 2; unknown leaf → status 3; no faults.
- [ ] Read-only GPA leaf: valid query round-trips; out-of-range query errors cleanly.
- [ ] `.sys` adopt-vs-launch path printed/logged per CPU in lab build; matches boot mode.
- [ ] Unload → reload → reboot cycle clean; no orphan roots/stacks (page accounting).
- [ ] Cross-vendor repeat of ping + read-only leaf on the other CPU family.
- [ ] Snapshot taken before first EFI boot attempt; restore path tested once.

### Limits and failure modes

- **Minimal core by design.** barevisor draws the line at bring-up, exit loop,
  identity (or near-identity) second-level tables and the hypercall seam.
  Dereferencing guest memory from the hypervisor, MMIO emulation, interrupt
  virtualization polish, device passthrough: all are your additions, with
  their own failure modes. Do not attribute upstream guarantees to them.
- **Identity-map cost.** Full-RAM identity EPT/NPT at 4 KB granularity is
  table-heavy (roughly one PTE per page); at 2 MB granularity it is ~512×
  smaller per region but a 2 MB entry cannot be split for per-page hooks
  without rebuilding that subtree. Choose granularity before RAM sizes force it.
- **No co-existence.** An already-loaded Hyper-V (including HVCI/VBS) owns the
  hardware. There is no supported "barevisor under Hyper-V" mode in this
  shape; nested virtualization in a VM is a lab convenience with extra exits
  and different failure signatures, never a proof for bare metal.
- **Secure Boot is binary.** With Secure Boot enforced and an unsigned EFI
  binary, the loader simply does not run. That is firmware policy working as
  designed; the lab answer is a documented test policy/signing story, not a
  code change inside hvcore.
- **Hot-plug/offline CPUs.** Firmware-time enumeration freezes a CPU set.
  CPUs brought online later by the OS are outside the original launch unless
  the `.sys` loader explicitly handles "new CPU appears" — if it doesn't,
  that CPU runs unvirtualized and silently bypasses every HV-mediated
  mechanism. State which behaviour your build has; test by offlining a CPU.
- **Faults pre-OS leave no dump.** EFI-stage faults produce a triple fault or
  firmware hang, not a Windows bugcheck. Budget for serial/firmware debug
  before debugging the driver stage; the two stages fail differently.

### Combine matrix

| Partner skill | barevisor supplies | Partner supplies | Seam to freeze first |
|---|---|---|---|
| `uefi-hypervisor-bridge` | EFI-stage launch + hvcore exit loop | Ring-0/Ring-3 bridge client over the hypercall ABI | Leaf table + version/magic (Example 2) |
| `ept-stealth-hooks` | Per-CPU virtualized baseline, identity NPT on AMD | Dual-view EPT/NPT hook mechanics (Intel path proven; AMD port is new work: split 2 MB NPT entries, ASID flush instead of INVEPT) | Page-tracking ownership + invalidation leaf |
| `hypervisor-ring-minus1` | Minimal shared core as the `-1` resident | VMCS/VMCB field discipline, exit-reason taxonomy | Backend outcome codes shared by both vendors |
| `vmx-vmcs-control` | Where VMCS setup lives (Intel backend only) | Field-by-field VMCS construction detail | Which fields hvcore sets vs. leaves guest-default |
| `physical-memory-rw` | Virtualized host to run it from | CR3 walk from a ring-0 caller | Whether R/W goes through a hypercall leaf or a driver-side walk of a guest it can already see |
| `driver-trace-cleaner` / `driver_stealth_mechanisms` | Loader lifecycle (`.sys` DriverEntry/Unload ordering) | PiDDB/MmUnloadedDrivers hygiene for the SYS loader image | Unload order vs. cleaner lock order — agree one sequence |
| `hvpp-patterns` | Nothing at runtime; comparison baseline | HIGH_LEVEL-safe C++ memory manager ideas | Borrow allocator discipline, not its API — cores do not link together |
| `illusion-rs-patterns` | Rust dual-target build discipline shared problems | Pre-Windows EPT + MTRR construction depth | MTRR handling: barevisor minimal core expects firmware MTRRs honoured by identity map choice — verify, don't assume |
