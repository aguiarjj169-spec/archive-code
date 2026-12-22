---
id: hypervisor-ring-minus1
name: hypervisor-ring-minus1
description: Ring -1 hypervisor cheat and VM-escape craft. Intel VT-x VMX root/non-root VMCS EPT nested paging, AMD-V SVM VMCB NPT, guest-to-host physical translation, VM-exit handling, hypercall and MMIO attack surfaces, EPT hooking for stealth, Secure Boot VBS HVCI aware load paths, VM escape primitives. Trigger on hypervisor, VT-x, EPT, VMCS, SVM, NPT, Ring -1, VM escape, nested paging, hypercall, EPT hook, VBS, HVCI, Blue Pill, Type-2.
---

# Hypervisor Ring -1

## Goal
VT-x/SVM HV for stealth and control.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Choose Type-2 vs UEFI; bring-up VMCS/VMCB; EPT/NPT; exit dispatch; optional stealth hooks.

## Verification
Guest runs; controlled exit path works.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Hyper-V/VBS may block.

## Combine with
`vmx-vmcs-control`, `ept-stealth-hooks`.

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

## Additional implementation requirements
- Provide complete file paths in the ship layout when generating code.
- Include unload/teardown for every install path.
- Prefer tables of Windows builds over prose when storing signatures.
- Cross-link `kernel-cheat-pipeline` as the umbrella when composing smaller engines.
- For HV work, cite which public repo pattern (barevisor, hvpp, illusion-rs, …) you are adapting.
- For trust-surface work, write ENVIRONMENT.md first.

## Additional implementation requirements
- Provide complete file paths in the ship layout when generating code.
- Include unload/teardown for every install path.
- Prefer tables of Windows builds over prose when storing signatures.
- Cross-link `kernel-cheat-pipeline` as the umbrella when composing smaller engines.
- For HV work, cite which public repo pattern (barevisor, hvpp, illusion-rs, …) you are adapting.
- For trust-surface work, write ENVIRONMENT.md first.

## Additional implementation requirements
- Provide complete file paths in the ship layout when generating code.
- Include unload/teardown for every install path.
- Prefer tables of Windows builds over prose when storing signatures.
- Cross-link `kernel-cheat-pipeline` as the umbrella when composing smaller engines.
- For HV work, cite which public repo pattern (barevisor, hvpp, illusion-rs, …) you are adapting.
- For trust-surface work, write ENVIRONMENT.md first.

---
## Mature expansion — hypervisor-ring-minus1

### Prerequisites and environment matrix

A Ring -1 design is not one decision but four, and conflating them is
where most bring-ups die:

| Question | Options to decide before code | Evidence to record |
|---|---|---|
| Load epoch | Type-2 (driver loads while Windows runs) vs UEFI-early (loaded before `ExitBootServices`) | Secure Boot state, signed EFI binary availability, lab-only vs field target |
| Vendor path | Intel VT-x + EPT, AMD SVM + NPT, or shared `hvcore` abstraction | CPUID leaf 1 ECX bits 5 (VMX) / SVM, CPUID `0x80000001` ECX SVM bit, MSR capability leaves |
| Hyper-V coexistence | Hyper-V/VBS absent (dev machine), Hyper-V present but HVCI off, or production with a competing hypervisor | `hypervisorpresent`, `bcdedit /enum` `hypervisorlaunchtype`, `msinfo32` Memory Integrity |
| Exit surface | CPUID-only pedagogical loop vs full dispatch (MSR, CR access, EPT violation, IO, VMCALL, MMIO) | Written exit-reason table; which exits are pass-through, emulated, or fatal |

Fill the environment matrix from the base body, then add the rows this
skill actually needs and refuse to start with blanks:

| Item | Value to record | How read |
|---|---|---|
| CPU model / family / model / stepping | | CPUID leaves 1 and `0x80000000`+ |
| VT-x / AMD-V present + firmware enabled | | CPUID; firmware setup screen photo in lab notes |
| `IA32_FEATURE_CONTROL` (Intel) lock + VMX-outside-SMX bits | hex value | MSR `0x3A` read in lab driver |
| Hyper-V present (`CPUID 0x40000000` vendor) | yes/no + vendor string | Lab hypercall probe, never assumed |
| Number of logical processors and APIC IDs | | `KeQueryActiveProcessorCountEx`, `%NUMBER_OF_PROCESSORS` |
| Windows build + `ntoskrnl.exe` timestamp | | `winver`, file version resource |
| IOMMU (VT-d / AMD-Vi) present | | Firmware / `msinfo32` |
| Secure Boot + TPM 2.0 state | | `Confirm-SecureBootUEFI`, `Get-Tpm` |

Prerequisite skills in order: the CPU vendor path from
`vmx-vmcs-control` (Intel) or the SVM/VMCB equivalent, EPT/NPT setup
from `ept-stealth-hooks`, and — only for the UEFI epoch —
`uefi-hypervisor-bridge`. Prerequisites in code, not just on paper:

1. A signed load path that works with **no hypervisor features enabled** first (driver entry/unload round-trip, device open/close, clean unload under Driver Verifier).
2. Non-pageable memory for every structure touched with interrupts
   disabled or at raised IRQL: host stacks, VMCS/VMCB regions,
   EPT/NPT root pointers, trampoline stubs. Allocate at
   `PASSIVE_LEVEL` with `NonPagedPoolNx`, then pin the choice in a
   comment against each allocation site.
3. A serial/`DbgPrint` lab channel that is compiled out of release
   builds. A hypervisor that prints from VMX root context corrupts
   timing and can itself fault on re-entrancy.
4. A snapshot of the lab VM taken **before** the first `VMLAUNCH` /
   `VMRUN`. First-launch bugs are triple faults, not clean bugs;
   the recovery mechanism is the snapshot, not a debugger retry.

### Reference repositories — how to read them

Only read these for the layer named; do not import a whole tree.

- **tandasat/barevisor** — read for the shared `hvcore` idea: the
  same small core serves the UEFI loader and the Windows driver
  loader. Read its Intel and AMD bring-up functions side by side to
  see which parts are genuinely vendor-neutral (per-CPU loop,
  exit dispatch skeleton) and which are not (VMCS field writes vs
  VMCB field writes, EPT vs NPT walk). Steal the seam, not the
  whole loader.
- **wbenny/hvpp** — the Type-2 C++ reference. Read the memory
  manager and EPT sections for 2 MB page strategy and the
  split-to-4K discipline needed before any hook; read the
  processor bring-up for how a production-leaning Type-2 handles
  per-CPU VMXON/VMCS regions and host stacks.
- **tandasat/HyperPlatform** — pedagogical Type-2 layout:
  identity-mapped EPT, multiprocessor virtualization, feature
  modules hung off the exit dispatcher. Best first read for the
  shape of `vmexit` handling before hvpp's abstractions.
- **memN0ps/illusion-rs** and **tandasat/MiniVisorPkg** — for the
  UEFI epoch only: pre-Windows EPT construction, MTRR handling in
  illusion-rs, EDK2 packaging in MiniVisorPkg. Do not mix their
  early-boot assumptions into a Type-2 driver.
- **memN0ps/matrix-rs** — Rust Type-2 reference for host-table
  isolation and MTRR awareness. Read it when the payload driver
  itself is Rust and you need the host/guest boundary drawn in
  Rust types.
- **Bareflank/hypervisor** — modular SDK. Extract individual
  components (exit handler registration, VMCS access helpers)
  rather than linking the SDK into a cheat-shaped codebase.
- **microsoft/windows-drivers-rs**, **apriorit/wdm-driver-example-rs**,
  **build-cpp/wdk_template** — the Ring-0 loader and build-system
  references. The hypervisor core does not care which loader
  virtualizes the CPUs; the loader decides signing, unload
  lifetime, and how the shared hypercall page is published.
- **Intel SDM Volume 3, chapters on VMX/EPT** and **AMD APM Volume 2
  (SVM/NPT)** — the authority for every field encoding, exit
  qualification bit, and capability MSR mentioned below. Where a
  repository and the SDM disagree, the SDM wins and the repository
  version is noted as stale.

### Implementation playbook

Ordered steps derived from the base `Procedure` (Type-2 vs UEFI;
VMCS/VMCB; EPT/NPT; exit dispatch; optional stealth hooks):

1. **Freeze the load epoch and vendor path in writing.** One line
   in `docs/ENVIRONMENT.md`: `Type-2, Intel VT-x/EPT, Hyper-V off,
   Secure Boot on, Windows <build>`. Every later decision (signing,
   memory lifetime, what "unload" means) follows from this line.
   UEFI epoch: hand off to `uefi-hypervisor-bridge` and do not
   proceed with a driver-shaped loader.
2. **Probe capability before touching any control.** Intel: read
   `IA32_VMX_BASIC` (`0x480`), feature-control MSRs (`0x48D`
   `IA32_VMX_TRUE_PINBASED_CTLS` family or the legacy `0x481`
   block), `IA32_VMX_EPT_VPID_CAP` (`0x48C`), and CR4/CR0 fixed
   bits. AMD: read SVM feature MSRs and confirm nested paging
   (`NestedPaging` in the SVM feature identification) and the
   NPT ASID feature. Record raw MSR hex in the lab log; a missing
   capability must abort with a distinct status code, never a
   partial launch.
3. **Allocate per-CPU structures, page-aligned and zeroed.**
   VMXON region, VMCS region per logical processor on Intel
   (revision ID from `IA32_VMX_BASIC` bits 30:0 written into the
   first dword — a wrong revision ID is a `#UD`/VMfail signature
   bug, see Troubleshooting); VMCB + host-save area per CPU on
   AMD (VMCB page-aligned and physically contiguous). Host stack
   of at least several pages on an NSCSS-style guard, host GDT/IDT
   describing only host state.
4. **Build the guest page tables (identity EPT/NPT first).**
   Start with a permissive identity map: guest-physical == host-
   physical for all RAM, large pages where the capability MSR
   allows, memory type from MTRR/default rules rather than a
   blanket UC. This is the HyperPlatform/hvpp starting point and
   it must run the OS correctly before any hook feature exists.
5. **Program guest state as "the CPU as Windows left it."**
   Segment selectors/limits/bases, CR0/CR3/CR4, GDTR/IDTR, RFLAGS,
   RIP/RSP from the return point of the launch stub, MSR bitmap /
   VMCB intercept vectors, and — Intel — the MSR-load/store areas
   and `VMCS_LINK_POINTER` set to `0xFFFFFFFFFFFFFFFF` for the
   Type-2 case. Capture guest state by reading it in the launch
   stub, never by inventing canonical values.
6. **Program host state as "the hypervisor's own world."**
   Host CR3 pointing at hypervisor-owned page tables that map
   only hypervisor memory, host RSP/RIP into the exit handler,
   host segment bases. On Intel, host CR4 VMXE must be set.
7. **Blend every control field with its capability MSR.**
   `desired_ctl = (desired & allowed1) | must1` using the
   `IA32_VMX_*_CTLS` true/legacy blocks; the identical
   mistake — writing a desired value directly — produces
   VM-entry failures with no guest progress. Treat each field
   this way and log before/after hex in lab builds.
8. **Launch per CPU, serially, lowest-numbered CPU first.**
   Broadcast is a later optimization. Intel: `VMXON`, `VMCLEAR`,
   `VMPTRLD`, `VMLAUNCH` (first entry) / `VMRESUME` (re-entry).
   AMD: write `VM_CR`/`EFER.SVME`, set `VMCB` control fields,
   `VMRUN`. Check CF/ZF and `VMCS_VM_INSTRUCTION_ERROR` (Intel)
   after every launch instruction; a launch failure on CPU *n*
   must tear down CPUs `0..n-1` already virtualized.
9. **Exit dispatch: classify, then handle or inject.**
   Read exit reason + qualification first, dispatch second.
   Emulate what you intercept (CPUID), pass through what you must
   (configure controls so the common path never exits), and
   inject `#GP`/`#UD` via the interrupt-information fields for
   everything else. Advance guest RIP by the instruction length
   from the exit-information field — never by a hardcoded 2.
10. **EPT violation / NPT fault handler is a separate module.**
    Decode the qualification (read/write/instruction-fetch,
    user/supervisor, page-walk bits), decide hook-view swap vs
    genuine fault, and only then touch EPT entries — followed by
    `INVEPT` (single-context or all-context per SDM) on Intel or
    TLB flush via VMCB `FlushTlb`/ASID on AMD. Detailed in
    `ept-stealth-hooks`.
11. **Define the VMCALL / VMMCALL ABI before any usermode code.**
    Frozen struct: magic (64-bit, not a plausible Windows
    constant), leaf number in a fixed register (convention:
    `RAX`/`RCX` per the chosen upstream pattern — pick one and
    pin it), argument registers documented, return in `RAX`,
    version field checked both directions. Unknown leaf = clean
    error return, never a crash from the hypervisor.
12. **MMIO and physical-translation surface.** If the design
    needs guest-physical → host-physical translation for the
    Ring-0 bridge, do it in the hypervisor with its own EPT/NPT
    walk over the guest tables it owns, bounded by the identity
    map built in step 4, and refuse non-RAM guest-physical
    ranges (device MMIO space excluded unless explicitly the
    feature under test).
13. **Teardown in reverse order.** Stop accepting hypercalls,
    `VMCALL` to devirtualize each CPU (Intel: clear VMX actives
    via the devirtualization path used by hvpp/HyperPlatform;
    restore guest segment/CR state exactly), `VMXOFF`, free
    regions, zero sensitive buffers. Teardown is exercised in
    the smoke test, not discovered in production.
14. **Re-test the trust assumptions.** With the hypervisor live,
    re-run the Secure Boot/HVCI checks from the base body:
    Hyper-V launchtype conflict is a hard stop, not a retry.

### Worked example 1 — Type-2 bring-up with a CPUID-only exit loop (Intel, hvpp pattern)

Goal: virtualize all CPUs, handle only CPUID exits by emulation,
and prove the guest OS still schedules normally. This is the
HyperPlatform-shaped skeleton before any feature module exists.

```cpp
// per-CPU, allocated at PASSIVE_LEVEL, NonPagedPoolNx, zeroed
struct Vcpu {
    void*   vmxon_region;   // 4 KiB, phys-contiguous, revision ID set
    void*   vmcs_region;    // 4 KiB, phys-contiguous, revision ID set
    void*   host_stack;     // >= 16 KiB, top aligned
    uint64_t eptp;          // VMCS EPTP: WB memory type, walk len 4
    uint64_t cpu_index;
};

// capability blend — the step everyone gets wrong once
static uint32_t blend(uint32_t desired, uint32_t msr_allow1, uint32_t msr_must1)
{
    return (desired & msr_allow1) | msr_must1;
}
// pinbased:  blend(PINBASED_EXT_INTR_MASK|PINBASED_NMI_EXITING,
//                  __readmsr(0x48D), __readmsr(0x48D) /* must1 in high dword */)
// procbased: read IA32_VMX_TRUE_PROCBASED_CTLS (0x48E) likewise
// secondary: read IA32_VMX_TRUE_PROCBASED_CTLS2 (0x48F); bit 1 = EPT enable

extern "C" void vmx_exit_handler();          // assembly stub, host stack
extern "C" NTSTATUS vmx_launch_vcpu(Vcpu* v); // asm: VMXON/VMCLEAR/VMPTRLD setup

// in the assembly stub, after VMLAUNCH succeeds and the first exit arrives:
Status guest_exit(CpuContext* g)  // g = guest register save area on host stack
{
    const uint64_t reason = vmread(VMCS_EXIT_REASON) & 0xFFFF;
    switch (reason) {
    case EXIT_CPUID: {
        __cpuid((int*)g->regs, g->regs[0]);           // real CPUID, then filter
        if (g->regs[0] == HYPERVISOR_LEAF_BASE)        // 0x40000000 range
            g->regs[1] = g->regs[2] = g->regs[3] = 0;  // hide non-Microsoft HV
        advance_guest_rip(g);                          // VMCS_GUEST_RIP += instr len
        return Status::Ok;
    }
    case EXIT_VMCALL:
        advance_guest_rip(g);
        return hypercall_dispatch(g);                  // step 11 ABI, below
    default:
        inject_gp(g);                                  // VM_ENTRY_INTR_INFO_FIELD
        return Status::Ok;
    }
}
```

Pass criteria, checked before any hook work: 100 consecutive
`CPUID` leaves from usermode return expected values on every CPU;
`GetSystemInfo` reports the same processor count as before the
load; machine survives 10 minutes of idle + one full
`shutdown /s /t 0` cycle in the VM snapshot. Failure on any CPU
tears down all CPUs (playbook step 8).

### Worked example 2 — AMD SVM bring-up and the same hypercall from the Ring-0 bridge

Goal: prove the vendor-neutral seam. The bridge driver must not
change between the Intel machine and the AMD machine except for
the launch stub — that reusability is the barevisor lesson.

```cpp
// VMCB control area fields that differ from VMCS thinking:
//  - intercept vectors: CPUID, MSR, VMMCALL, IOIO, CR/DR
//  - NP_ENABLE (bit 0) + N_CR3 pointing at NPT root (4-level)
//  - ASID 1 for the guest, TLB_CONTROL for flushes
//  - EVENTINJ for #GP injection instead of VMCS intr-info fields

static NTSTATUS svm_launch_vcpu(Vcpu* v)
{
    uint64_t efer = __readmsr(MSR_EFER);
    __writemsr(MSR_EFER, efer | EFER_SVME);            // SVM enable
    auto* c = (VmcbControl*)v->vmcb;
    c->intercept_cpuId = 1; c->intercept_vmrun = 0;    // never intercept VMRUN itself
    c->intercept_vmmcall = 1;
    c->np_enable = 1; c->npt_cr3 = v->npt_root_phys;
    c->asid = 1;
    return vmrun_launch(v);  // asm: VMLOAD/VMSAVE host area, VMRUN, handle #VMEXIT
}

// shared bridge ABI — identical on Intel (VMCALL) and AMD (VMMCALL)
struct HypercallRequest {          // registers: RAX=magic low, RCX=leaf, RDX/R8/R9=args
    uint64_t magic;                // 0x4856504C53310001ULL ("HVLS\1") — FILL per project, pin it
    uint32_t leaf;                 // 1=ping, 2=map_shared_page, 3=guest_phys_to_host
    uint32_t version;              // ABI version, checked both sides
    uint64_t arg0, arg1;
};
// guest (Ring-0 bridge) side:
uint64_t hv_ping()
{
    uint64_t ret;
    _disable();
    ret = hypercall_leaf(1, 0, 0);   // __vm_call / __svm_vmmcall per vendor asm
    _enable();
    return ret;                      // expected: echo magic ^ leaf ^ expected value
}
```

Pass criteria: `hv_ping` returns the documented echo on both
vendor machines with interrupts re-enabled exactly as found;
unknown leaf `0xFFFF` returns the documented error code, not a
bugcheck; driver unload after ping leaves `EFER.SVME` semantics
and CR4.VMX as Windows expects. Commands to record the matrix
before and after:

```powershell
Get-CimInstance Win32_ComputerSystem | Select-Object HypervisorPresent
bcdedit /enum | Select-String hypervisorlaunchtype
confirm-securebootuefi; Get-Tpm | Select-Object TpmPresent,TpmActivated
```

### Troubleshooting table

| Symptom | Cause | Fix |
|---|---|---|
| `VMLAUNCH` returns CF=1, VM-instruction error 7 (invalid control field) | Control written without capability blend (playbook step 7) | Blend against the `0x48D`–`0x48F` true MSRs; log desired/allow/must hex per field |
| VM-entry failure, guest never executes one instruction | Host/guest state field missing (host TR base, guest CS selector, CR0 PE+PG mismatch) | Diff against hvpp/HyperPlatform field list; read back every field with `VMREAD` after load in lab build |
| Triple fault on first exit, no handler reached | Host stack/IDT not loaded, or host CR3 does not map the exit handler page | Map host stack + handler in host tables; single-step the launch stub on CPU 0 only in the debugger |
| Only CPU 0 virtualized, others hang on load | Broadcast launch raced shared EPT construction | Build all EPT tables before launching any CPU; launch serially (step 8) |
| Windows boots, then bugchecks minutes later under load | Identity EPT marked a device/MMIO range as WB RAM, or MTRR type mismatch | Exclude MMIO holes from the RAM identity map; derive memory type from MTRR rules, not a constant |
| CPUID hypervisor leaves still visible to the game | Leaf range `0x40000000`+ not filtered in the CPUID exit handler | Zero/adjust only the leaves your design decision names; verify from usermode with a leaf-scanning probe |
| Hyper-V auto-enables after reboot and blocks Type-2 load | `hypervisorlaunchtype` set by HVCI/Memory Integrity feature | Record in the matrix and stop; this is a hard environment conflict (step 14), not a patch target |
| `VMRUN`/`VMLAUNCH` works on Intel test box, UD on AMD box | Vendor path selected by build flag, not by CPUID at runtime | Select vendor at runtime from CPUID; the barevisor seam exists precisely for this |
| Unload bugchecks | Guest state not restored before `VMXOFF` (segments, CR4.VMX still set, GDTR host-owned) | Restore from the saved pre-launch context per CPU; test unload in the loop, not once |
| Hypercall from usermode faults | Ring-0 bridge missing: usermode cannot execute `VMCALL` | Go through the signed Ring-0 bridge driver IOCTL → hypercall path; never expose the exit handler to ring 3 |

### Verification harness / checklist

Lab harness, run in order on every build; a failure stops the
sequence (never "continue and see"):

1. **Capability gate** — print/send-to-log all capability MSRs
   named in step 2; abort codes distinct per missing capability.
2. **Single-CPU launch** — CPU 0 only, CPUID exit counter > 0,
   guest RIP advances, returns to Windows intact on devirtualize.
3. **All-CPU launch** — every logical processor virtualized;
   `KeQueryActiveProcessorCountEx` unchanged; affinity sweep
   (pin a thread to each CPU, run CPUID, verify handler counter
   increments on that CPU index).
4. **Soak** — 10 min idle, 5 min busy-looped threads on all
   CPUs, one reboot. Screenshot the exit-reason histogram
   before and after; an unexpected rise in CR-access/MSR exits
   means a control bit changed, not "Windows updated."
5. **Hypercall ABI** — ping echo, unknown-leaf error, version
   mismatch rejection, called from the bridge with interrupts
   in both states.
6. **Teardown loop** — load/unload 50 consecutive times with a
   ping before each unload; any leak shows as pool growth or a
   failed 51st launch.
7. **Environment regression** — re-run the PowerShell probe
   block from Worked Example 2; Hyper-V/HVCI state must be what
   the matrix says.

```powershell
# runner sketch (lab only): fail the run on any non-zero step
for ($i=1; $i -le 50; $i++) {
    .\bridge.exe ping | Out-Null; if ($LASTEXITCODE) { throw "ping $i" }
    .\bridge.exe unload | Out-Null; if ($LASTEXITCODE) { throw "unload $i" }
    .\bridge.exe load | Out-Null;  if ($LASTEXITCODE) { throw "load $i" }
}
"loop ok"
```

### Limits and failure modes

- **A competing hypervisor wins absolutely.** If Hyper-V/VBS is
  launched, VMX root is already owned; a Type-2 driver cannot
  take it by retrying. UEFI-early loading changes who boots
  first, which is a different design (`uefi-hypervisor-bridge`),
  not a workaround flag.
- **Hypervisor presence is detectable in principle.** CPUID
  leaves, exit-timing deltas, and MSR behavior under
  interception are observable from the guest. This skill reduces
  naive signals (fixed leaf strings) and names the rest;
  "undetectable" without a named enumerator and date is a
  review reject per the base body.
- **AC kernel stackwalks remain a surface.** NMI/APC/DPC walks,
  PatchGuard timers, and integrity scans observe the guest, not
  the hypervisor — but they observe what the hypervisor exposes
  (hooks, shared pages, bridge driver). Map them with
  `ac-surface-map` instead of assuming Ring -1 is invisible.
- **VM escape is a research surface, not a feature.** The exit
  handler is the largest new code reachable from an unprivileged
  guest. Every handler path must treat guest registers, guest
  memory, and hypercall arguments as hostile: bounds-check
  before dereference, never index host tables with guest values
  unchecked, fail closed with `#GP` injection. Fuzz the hypercall
  leaves from the bridge in the lab before any game process is
  attached.
- **Large pages and MTRR interact.** Splitting 2 MB EPT entries
  for hooks (`ept-stealth-hooks`) invalidates the performance
  assumptions of the identity map; measure exit rates after the
  split rather than extrapolating.
- **Per-CPU state is not shared state.** Host stacks, VMCS
  regions, and exit counters are per-CPU; the EPT root and hook
  registry are the only shared structures, and they need the
  `INVEPT`/TLB discipline of the EPT skill. Lock-free assumptions
  about hook install/uninstall are forbidden.

### Combine matrix

| Need | Combine with | Handoff artifact |
|---|---|---|
| Intel VMCS field programming per CPU | `vmx-vmcs-control` | Capability-blend table + exit-reason dispatch skeleton from this skill |
| Split-view hooks on the identity map | `ept-stealth-hooks` | EPT root built here; hook registry and INVEPT policy there |
| Pre-Windows load epoch | `uefi-hypervisor-bridge`, `barevisor-patterns`, `illusion-rs-patterns`, `minivisorpkg-patterns` | Same `hvcore` seam; loader and memory-lifetime decisions there |
| Ring-0 bridge and physical R/W for the cheat client | `kernel-cheat-pipeline`, `physical-memory-rw` | Frozen hypercall ABI (step 11) is the contract both sides code against |
| What the AC can observe of all this | `ac-surface-map`, `kernel-ac-study` | Exit histogram + hook inventory feed the surface table |
| HWID queries answered below the hypervisor | `hwid-spoof-kernel` | Decide whether filtering lives in the Ring-0 bridge or the exit handler — never both for the same identifier |
