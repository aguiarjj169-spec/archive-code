---
id: vmx-vmcs-control
name: vmx-vmcs-control
description: Intel VT-x VMCS setup and control for Type-2 hypervisors. Trigger on VMCS, VMXON, VMLAUNCH, VM-exit, host-state, guest-state.
---

# VMX/VMCS Control

## Goal
Intel VMX bring-up and exit handling.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
FEATURE_CONTROL → VMXON → VMCS → controls → EPT → launch → exit dispatch.

## Verification
CPUID exit reflected correctly in lab.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Per-CPU only.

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
- Claiming undetectable without naming the AC surface considered
- Leaving temporary drivers, services, or test devices installed

## Agent load contract
When this skill is selected, the agent must:
1. State the skill id in one short line.
2. Follow Procedure order.
3. Emit complete files for the slice being asked when the user requests implementation.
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


## Mature expansion — vmx-vmcs-control

### Prerequisites and environment matrix

This skill owns exactly one thing: Intel VMCS state, per CPU,
from `VMXON` to `VMRESUME`. Everything below is a prerequisite
because a VMCS field error presents as a VM-entry failure, a
triple fault, or — worst — a silently wrong guest.

| Prerequisite | Concrete form | Record |
|---|---|---|
| Intel CPU with VMX + EPT | CPUID.1:ECX.VMX (bit 5), `IA32_VMX_EPT_VPID_CAP` (`0x48C`), `IA32_VMX_BASIC` (`0x480`) | Raw MSR hex per test machine |
| Firmware VMX enabled, `IA32_FEATURE_CONTROL` (`0x3A`) lock bits known | Bit 0 lock, bit 1 VMX outside SMX, bit 2 VMX inside SMX; locked-with-VMX-off is a hard stop | MSR value read at PASSIVE_LEVEL |
| No competing hypervisor | Hyper-V launched ⇒ VMX root owned elsewhere; `VMXON` will fail by design | `HypervisorPresent`, `hypervisorlaunchtype` |
| Per-CPU VMXON + VMCS regions, 4K-aligned, zeroed, revision ID from `IA32_VMX_BASIC[29:0]` | Wrong revision ID = entry failure with no guest progress | Allocation addresses + written revision dword |
| Host stack, GDT, IDT, TSS per CPU, non-pageable | Exit handler runs with no Windows available to fault in pages | Stack size (≥16 KiB lab default), host TR selector |
| Guest-state snapshot taken in the launch path | Segments, CR0/CR3/CR4, GDTR/IDTR, RFLAGS, RIP/RSP read from the live CPU, not constants | Launch-stub capture list |
| Capability MSRs decoded and logged | True CTL blocks `0x48D`–`0x48F` preferred; legacy `0x481`–`0x483` only when true MSRs absent | Blend table (desired/allow/must per field) |
| Debugger attached to the single-CPU lab case first | Multi-CPU first-launch debugging hides which CPU failed | CPU index in every lab log line |

Extended environment matrix (append to the base matrix):

| Item | Value | How read |
|---|---|---|
| `IA32_VMX_BASIC` revision ID + mem type + `VMCS` phys width | | `__readmsr(0x480)`|
| True pinbased/proc-based/secondary/exit/entry CTL MSRs present | `0x48D` / `0x48E` / `0x48F` / `0x490` / `0x491` | `__readmsr`; `#GP` if absent |
| CR0/CR4 fixed-0/fixed-1 mask involvement | | `0x488`/`0x489` (+ `0x48A`/`0x48B` for CR4) |
| TSC offsetting / `TSC_OFFSET` field plan | | Design record (usually 0 in v1) |
| APIC virtualization: x2APIC MSR bitmap vs APIC-access page | | Secondary CTL bit decision |
| VMCS link pointer value | `0xFFFFFFFFFFFFFFFF` for no chaining | Recorded per CPU |

### Reference repositories — how to read them

- **tandasat/HyperPlatform** — read it as the field-programming
  textbook: `vmx.cpp` region allocation, guest/host state setup
  functions, and the control-blend helpers are laid out to be
  read top-to-bottom once. Its pedagogical structure is why this
  skill cites it for the "what fields exist" question.
- **wbenny/hvpp** — read the processor/VMCS abstraction after
  HyperPlatform: how hvpp wraps `VMREAD`/`VMWRITE` with field
  enums, how it structures per-processor objects, and how its
  memory manager feeds the EPTP field. This is the code to
  imitate for a maintainable control table.
- **memN0ps/matrix-rs** — Rust read: VMCS access expressed in
  types, host tables isolated from guest RAM. Read when the
  loader is Rust (`windows-drivers-rs`) and you want the
  compiler, not a comment, enforcing region alignment.
- **tandasat/barevisor** — read the Intel path for the minimal
  field set: barevisor proves how few fields a working core
  actually writes, which is the fastest cure for cargo-culted
  VMCS programming copied from a larger tree.
- **Bareflank/hypervisor** — extract individual field/encoding
  helpers only; its modular VMCS access design is a dictionary,
  not a template.
- **memN0ps/illusion-rs** — for VMCS fields written pre-Windows
  (host state that must survive the firmware→OS handoff).
- **Intel SDM Vol. 3, Ch. 23–28 (VMX)** — the sole authority for
  field encodings, control MSRs, exit qualification fields,
  VM-entry failure reasons, and the "checks on guest state"
  rules. Every `VMWRITE` in your code should be traceable to an
  SDM table row; where hvpp and the SDM differ, note the SDM
  version and win.

### Implementation playbook

Derived from the base `Procedure`: FEATURE_CONTROL → VMXON →
VMCS → controls → EPT → launch → exit dispatch.

1. **Check FEATURE_CONTROL before anything.** Read MSR `0x3A`.
   Bit 0 (lock) clear: you may set bits 1/2 then lock — in a
   Type-2 driver, locking a VMX-off configuration bricks VMX
   until reboot for *all* software, so only set VMX-enable bits
   you have verified, and never lock from a code path that can
   fail afterward. Bit 0 set with bit 1 clear: VMX outside SMX
   is disabled by firmware/policy — abort with a distinct code.
   Bit 1 set with bit 0 clear is also a defined state (VMX on,
   not yet locked); record which state you found.
2. **Set CR4.VMXE (bit 13)** locally when the launch stub runs;
   ensure CR0 PE/NE/PG and CR4 fixed bits respect `0x488`–`0x48B`
   (`CR0_FIXED0/1`, `CR4_FIXED0/1`) — a guest CR4 write that
   clears a fixed-1 bit is a VM-entry failure class.
3. **Allocate and initialize the VMXON region.** 4K-aligned,
   physically contiguous, zeroed; write the revision ID
   (`IA32_VMX_BASIC` bits 30:0) into its first dword at the
   physical address — `VMXON` takes the physical address in a
   register, and the region contents are matched by hardware.
   `VMXON` failure (CF=1, and `#UD` if CR4.VMXE clear or MXCSR
   state wrong — the SDM lists the exact conditions) must be
   distinguished in the log.
4. **Allocate the VMCS region per CPU, same revision ID,
   different physical page.** Lifecycle: `VMCLEAR` (marks
   not-current, zeroes on next activation), `VMPTRLD` (makes
   current), `VMWRITE` fields, `VMLAUNCH`. On re-entry use
   `VMRESUME`; `VMLAUNCH` after a launch is an error the SDM
   defines precisely — track launched state per CPU in software.
5. **Controls: blend, never assign.** For pin-based, proc-based,
   secondary proc-based, VM-exit, and VM-entry controls, read
   the true MSRs (`0x48D`, `0x48E`, `0x48F`, `0x490`, `0x491`) —
   or legacy (`0x481`–`0x488` block) only if true MSRs report
   absent — and compute `(desired & allow1) | must1` per field.
   The v1 design point: secondary controls enable EPT (bit 1)
   and, if chosen, MSR bitmaps / `RDTSC` exiting off; exit
   controls keep host-state saving minimal but explicit;
   entry controls keep load-debug-controls per the hypervisor
   design, not by habit.
6. **Guest state group.** Selectors (`CS`, `SS`, `DS`, `ES`,
   `FS`, `GS`, `TR`, `LDTR`) with bases/limits/AR bytes read
   from the live CPU in 64-bit mode; `GDTR`/`IDTR` base+limit;
   `CR0`/`CR3`/`CR4` (guest CR3 = Windows' current DirectoryTableBase
   at launch), `DR7`, `RFLAGS`, `RIP`/`RSP` = return point into
   guest code after launch, `SYSENTER_*`, MSR-load/store counts
   zeroed for v1, activity state = active (`0`), interruptibility
   state = 0, pending debug exceptions = 0. `VMCS_LINK_POINTER`
   = `~0ULL`.
7. **Host state group.** Host CR0/CR3/CR4 (host CR3 maps only
   hypervisor memory — stack, VMCS regions, EPT tables, handler
   code), host GDTR/IDTR describing host tables, host TR and
   segment bases, host RIP = exit handler entry, host RSP = top
   of host stack. Host CR4 must include VMXE. A host CR3 that
   also maps the whole identity RAM "for convenience" is a
   design smell matrix-rs exists to refute.
8. **EPTP and pointers.** `EPT_POINTER`: bits 2:0 memory type
   (6 = WB), bits 5:3 page-walk length − 1 (3 for 4-level),
   bit 7 enable AD bits per capability, bits 30:12 physical
   address of PML4. Write it only after the root table exists
   (`hypervisor-ring-minus1` step 4); validate the root address
   is host-physical RAM you allocated.
9. **Launch, single CPU.** In the assembly stub: push guest
   register context, `VMXON`, `VMCLEAR`, `VMPTRLD`, all
   `VMWRITE`s (or a C helper called with VMCS current — pick one
   structure and keep it), `VMLAUNCH`. Check flags after every
   VM instruction: CF/ZF semantics differ per instruction
   (SDM), and the VM-instruction error field
   (`VMCS_VM_INSTRUCTION_ERROR`, read before any `VMREAD` that
   could clobber state) explains launch failures such as
   invalid control field (7) or invalid guest state (4).
10. **Exit handling basics.** `VMREAD` exit reason (mask low
    16 bits; bit 31 = VM-entry failure vs VM-exit), exit
    qualification, exit guest-physical address / instruction
    length / instruction info as the reason requires. Advance
    guest RIP from `VMCS_GUEST_RIP` + `VMCS_EXIT_INSTRUCTION_LENGTH`
    for instructions you emulate. `VMRESUME` to re-enter;
    count entries/exits per CPU in lab builds only.
11. **Failure triage order.** (a) Was it a VM-entry failure
    (reason bit 31) or a VM-instruction error? They are logged
    in different fields — conflating them wastes the whole
    debugging session. (b) Read back every written field with
    `VMREAD` and diff against intent. (c) Check fixed-bit MSRs
    for CR0/CR4. (d) Check revision IDs. Only then suspect
    guest state.
12. **Devirtualize.** Restore guest segments/CRs from the saved
    pre-launch snapshot, clear CR4.VMXE as the hvpp pattern
    requires, `VMXOFF`, `VMCLEAR` the region. The guest must
    not resume with host segment bases under any path.

### Worked example 1 — Minimal single-CPU launch that handles only CPUID

```cpp
// assembly stub responsibility: VMXON/VMCLEAR/VMPTRLD/VMLAUNCH/VMRESUME,
// register save/restore around C helpers. C responsibility: fields.

NTSTATUS vmx_vmcs_setup(Vcpu* v)   // PASSIVE_LEVEL, target CPU current
{
    uint64_t basic = __readmsr(IA32_VMX_BASIC);          // 0x480
    uint32_t rev   = (uint32_t)(basic & 0x7FFFFFFF);
    *(volatile uint32_t*)v->vmxon_pa_va = rev;
    *(volatile uint32_t*)v->vmcs_pa_va  = rev;

    if (__vmx_on(&v->vmxon_pa))            return STATUS_UNSUCCESSFUL; // VMXON
    if (__vmx_vmclear(&v->vmcs_pa))        return STATUS_UNSUCCESSFUL; // VMCLEAR
    if (__vmx_vmptrld(&v->vmcs_pa))        return STATUS_UNSUCCESSFUL; // VMPTRLD

    const ULONG_PTR pin = blend32(0, __readmsr(0x48D));
    const ULONG_PTR proc = blend32(PROC_CR3_LOAD_EXITING, __readmsr(0x48E));
    const ULONG_PTR sec  = blend32(SEC_EPT /*bit1*/ | SEC_MSr_BITMAP, __readmsr(0x48F));
    const ULONG_PTR exitc = blend32(EXIT_HOSTADDR_SPACE_SIZE, __readmsr(0x490));
    const ULONG_PTR entryc = blend32(0, __readmsr(0x491));

    VMWRITE(VMCS_CTRL_PIN_BASED,        pin);
    VMWRITE(VMCS_CTRL_PROC_BASED,       proc);
    VMWRITE(VMCS_CTRL_SEC_PROC_BASED,   sec);
    VMWRITE(VMCS_CTRL_EXIT,             exitc);
    VMWRITE(VMCS_CTRL_ENTRY,            entryc);
    VMWRITE(VMCS_EPT_POINTER,           v->eptp);      // WB, walk=4, bit7 per cap
    VMWRITE(VMCS_LINK_POINTER,          ~0ULL);

    // host state: CR0/3/4, GDTR/IDTR, TR, segments, RIP=handler, RSP=stack top
    // guest state: from capture in launch stub (see playbook step 6)
    if (__vmx_vmlaunch()) {                            // first entry only
        ULONG err = 0; __vmx_vmread(VMCS_VM_INSTRUCTION_ERROR, &err);
        LogLab("VMLAUNCH fail err=%lu pin=%llx proc=%llx sec=%llx", err, pin, proc, sec);
        return STATUS_HV_INVALID_VP_STATE;
    }
    return STATUS_SUCCESS;
}

void on_exit(Vcpu* v, GuestRegs* g)                    // VMX root context
{
    uint64_t reason = vmread64(VMCS_EXIT_REASON);
    if (reason & 0x80000000ULL) {                      // VM-entry failure
        LogLab("entry-fail reason=%llx qual=%llx", reason, vmread64(VMCS_EXIT_QUALIFICATION));
        terminate_vcpu(v); return;
    }
    switch (reason & 0xFFFF) {
    case 10: /* CPUID */ {
        int r[4]; __cpuid(r, (int)g->rax);
        g->rax=r[0]; g->rbx=r[1]; g->rcx=r[2]; g->rdx=r[3];
        vmwrite64(VMCS_GUEST_RIP, vmread64(VMCS_GUEST_RIP) + vmread64(VMCS_EXIT_INSTRUCTION_LENGTH));
        break;
    }
    default:
        inject_gp(v, g);  // VM_ENTRY_INTR_INFO_FIELD = vector 13, type/hw, valid
        break;
    }
    __vmx_vmresume();
}
```

Pass: `__cpuid` from ring 0 on the virtualized CPU returns sane
leaves, exit counter increments only for CPUID (no CR/MSR storm
— that would mean procbased bits you did not intend survived
the blend), devirtualize returns the CPU to Windows cleanly.

### Worked example 2 — Diagnosing a VM-entry failure with readback diff

Scenario: launch works on the hvpp-based branch, fails on a new
branch after "just" adding MSR-bitmap exiting. The harness
below is the reusable diagnostic, not a one-off fix.

```cpp
struct FieldExpect { uint64_t field; uint64_t expect; const char* name; };

NTSTATUS vmcs_verify_readback(Vcpu* v, const FieldExpect* t, size_t n)
{
    for (size_t i = 0; i < n; i++) {
        uint64_t got = 0;
        if (__vmx_vmread(t[i].field, &got)) return STATUS_INVALID_PARAMETER;
        if (got != t[i].expect) {
            LogLab("VMCS mismatch %s field=0x%llx expect=0x%llx got=0x%llx",
                   t[i].name, t[i].field, t[i].expect, got);
            return STATUS_HV_INVALID_VP_STATE;
        }
    }
    return STATUS_SUCCESS;
}
// call site: after VMPTRLD + all VMWRITEs, before VMLAUNCH,
// restricted to the lab build. Fields to include: every control
// field, EPTP, link pointer, host RIP/RSP, guest CR3, guest RIP.
```

```powershell
# lab triage commands recorded with every failure:
# 1) feature-control + basic MSRs from the bridge probe
.\bridge.exe msr 0x3A; .\bridge.exe msr 0x480; .\bridge.exe msr 0x48C
# 2) hypervisor presence must still be "absent" at this layer
Get-CimInstance Win32_ComputerSystem | Select HypervisorPresent
```

In the worked case the readback caught two things the launch
error (7, invalid control) hid: secondary-control bit for the
MSR bitmap was blended against the legacy MSR because the true
MSR read was deleted during a refactor, and `VMCS_EPT_POINTER`
bit 7 (AD enable) was set on a CPU whose `0x48C` lacks it —
either alone guarantees entry failure class 7. Fix path: restore
the `0x48F` blend, mask bit 7 by capability, re-run: entry
succeeds, CPUID exits still handled, MSR exits now appear in
the histogram at the expected rate. That sequence — readback
diff before control guessing — is the skill.

### Troubleshooting table

| Symptom | Cause | Fix |
|---|---|---|
| `VMXON` CF=1 with CR4.VMXE set | Region misaligned/non-contiguous, or MXCSR/FPU state invalid per SDM preconditions | 4K-align + contiguous allocation; follow SDM VMXON precondition list in the stub |
| VM-instruction error 7 at `VMLAUNCH` | Unblended control field or reserved bit (EPT AD bit, secondary bit) set beyond capability | Blend every field (step 5); readback-diff controls |
| VM-instruction error 4 | Invalid guest state (AR bytes, selector, CR0/CR4 fixed bits) | Recapture guest state live; check CR fixed MSRs |
| VM-entry failure (reason bit 31), error field empty | Entry checks failed: host/guest state combination the SDM rejects, often host TR/GDTR | Diff host-state group against HyperPlatform's list field by field |
| Works with `VMRESUME`, fails with `VMLAUNCH` on second CPU | Per-CPU launched-state tracked globally, not per CPU | State is an array indexed by CPU; first launch per CPU is `VMLAUNCH` |
| Guest runs but segment registers are host values after exit | Exit handler clobbered guest segment saves on the host stack | Save/restore around the handler stub exactly as hvpp does; never let C helpers assume guest segments |
| After devirtualize, Windows faults on next instruction | Guest GDTR/IDTR or FS base not restored | Restore snapshot from step 6 before `VMXOFF`; FS/GS base MSRs included |
| MSR exits storm after enabling bitmap | Bitmap range covers model-specific MSRs Windows touches constantly | Bitmap only the leaves the design names; count exits per MSR in lab |
| `__readmsr(0x48F)` bugchecks in current product | True MSRs absent on this CPU (legacy-only) | Capability-branch to legacy blocks `0x481`+ and record in matrix |
| CPU 0 fine, APs triple-fault | AP host stack/IDT shared with CPU 0, or VMCS region reused | Every per-CPU structure is per-CPU: regions, stacks, IDTs |

### Verification harness / checklist

```text
[ ] FEATURE_CONTROL state recorded (lock, VMX-in/outside-SMX) per machine
[ ] Revision IDs: VMXON and VMCS dwords == IA32_VMX_BASIC[29:0]
[ ] Blend table printed in lab build: desired/allow/must/result per control field
[ ] Readback diff clean before every VMLAUNCH in lab builds
[ ] Single-CPU CPUID-only loop: 10k exits, values sane, resume path stable
[ ] All-CPU: per-CPU launched state, per-CPU stacks/IDTs, affinity sweep passes
[ ] Exit histogram idle vs loaded recorded; no unintended CR/MSR exit categories
[ ] Failure injection: corrupt one control bit in lab build -> error 7 path logs correctly
[ ] Devirtualize: segments/CRs/FPU restored; 50x load/unload loop clean
[ ] No-competing-HV regression: HypervisorPresent unchanged before load
```

### Limits and failure modes

- **VMCS programming is unforgiving and silent.** A wrong field
  rarely produces a useful error at the write site; it produces
  an entry failure at launch or undefined guest behavior later.
  The readback diff in the harness is the mitigation, and it is
  cheap enough to keep in lab builds permanently.
- **FEATURE_CONTROL locking is irreversible until reboot.**
  Code that locks after a failed probe can permanently disable
  VMX for the boot session. Treat the lock as a commit point
  with the same ceremony as a release tag.
- **True vs legacy control MSRs differ across generations.**
  Writing code against only one block silently drops intended
  enables on the other. Capability-branch at runtime and log
  which block was used.
- **Guest state captured at launch ages.** A CR3 captured at
  load is correct for launch; any feature that later switches
  guest CR3 (process-switch-sensitive paths, physical R/W via
  guest walk) must re-read it. Stale guest-state assumptions
  are a named failure class in `physical-memory-rw`.
- **Host-state minimalism has a floor.** Host IDT/GDT/TR and CR3
  can be tiny, but they must complete: an exit taken while the
  host has no valid IDT is an unrecoverable double fault in the
  worst possible place.
- **Per-CPU only (base-body limit), really.** There is no
  shared VMCS, no shared host stack, no global launched flag.
  Every convenience variable in this layer is indexed by CPU
  or it is a bug with a timer on it.

### Combine matrix

| Need | Combine with | Handoff artifact |
|---|---|---|
| The exit dispatcher this VMCS feeds | `hypervisor-ring-minus1` | Exit-reason table + RIP-advance/injection helpers |
| EPTP validity, violations, INVEPT | `ept-stealth-hooks` | EPT root pointer + entry format from that skill |
| Fields written before Windows exists | `uefi-hypervisor-bridge`, `illusion-rs-patterns` | Host-state lifetime rules for the pre-OS epoch |
| AMD equivalent of every field here | `hypervisor-ring-minus1` (SVM/VMCB section) | Vendor seam: one dispatcher, two launch stubs |
| Observability of exits by an AC | `ac-surface-map` | Exit histogram becomes a surface-map row |
| Rust loader calling this layer | `windows-drivers-rs` pattern via `wdm-driver-rs` | VMCS helpers behind the driver's PASSIVE_LEVEL init path |
