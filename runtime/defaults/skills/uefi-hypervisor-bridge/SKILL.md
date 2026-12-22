---
id: uefi-hypervisor-bridge
name: uefi-hypervisor-bridge
description: Architecture for UEFI-loaded Ring -1 hypervisor + Windows Ring-0 bridge via VMCALL and shared physical/EPT memory. Trigger on UEFI hypervisor, VMCALL bridge, pre-boot HV, Ring -1 to Ring 0 communication.
---

# UEFI HV Bridge

## Goal
EFI HV + Windows VMCALL bridge.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
EFI load → Windows driver VMCALL ABI → shared page.

## Verification
Round-trip hypercall works after boot.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Secure Boot policy dependent.

## Combine with
`barevisor-patterns`, `illusion-rs-patterns`.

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


## Mature expansion — uefi-hypervisor-bridge

### Prerequisites and environment matrix

The bridge exists because one design problem has two halves:
memory and code that survive from firmware into a running
Windows, and a Windows-side caller that can reach them only
through a hypercall. Every prerequisite below protects one half.

| Prerequisite | Concrete form | Record |
|---|---|---|
| Signed/acceptable EFI load path | The EFI image must load under the machine's Secure Boot policy, or the lab must document test-signing/debug policy explicitly | `SecureBoot` state, enrolled keys summary, image signature chain |
| EDK2 (or equivalent) build environment producing the EFI binary | MiniVisorPkg pattern: EDK2 package, the HV core as a library/application, reproducible build | Toolchain versions, build command |
| Memory allocation that survives `ExitBootServices` | Pages allocated as boot-time data are reclaimable by the OS loader after EBS; hypervisor pages must use a memory type the OS loader preserves, or be re-registered before Windows owns the map | EFI memory type chosen per allocation + rationale |
| Memory map captured before EBS | The map at `ExitBootServices` time is the only reliable ground truth for RAM ranges, MMIO holes, and ACPI/runtime regions | Saved map (address/count/attributes) in a persistent page |
| Firmware runtime constraints understood | Watchdog timer, interrupts state at EBS, console/GOP ownership, timer services after exit | EBS checklist below |
| Windows Ring-0 bridge driver with frozen VMCALL ABI | The bridge is a normal signed driver; it finds the shared page and issues hypercalls; it does not contain the hypervisor | ABI struct version, shared-page discovery mechanism |
| Shared-page publication mechanism | UEFI configuration table GUID, or a physical address the bridge reads from a documented location, or registry value written by the loader | Mechanism + GUID/address, versioned |
| CPU virtualization capability on the target board | VMX/SVM + EPT/NPT from firmware, before any OS exists to enable it | CPUID dump from the EFI app itself |
| Rollback that does not require reflashing | USB fallback boot entry, signed previous EFI image, snapshot of the VM/lab disk | Rollback steps in BRINGUP.md |

Extended environment matrix for this skill:

| Item | Value | How read |
|---|---|---|
| Secure Boot + Setup/Device Owner mode | | Firmware setup screen + `Confirm-SecureBootUEFI` after boot |
| `ExitBootServices` key/CRC stability | map key recorded per boot | Log `MapKey` returned by `GetMemoryMap` |
| Runtime-services memory ranges (must never be stomped) | | Saved UEFI map, `EfiRuntimeServicesCode/Data` rows |
| ACPI tables location (RSDP) | phys address | `EfiAcpiTableGuid` config table / saved map |
| GOP/console mode at EBS | mode number + framebuffer | GOP protocol query before exit |
| Windows boot-loader path in use | `bootmgfw.efi` default vs custom entry | `bcdedit /enum` after boot |

### Reference repositories — how to read them

- **tandasat/barevisor** — the load-bearing reference for this
  skill: one `hvcore` serving both the UEFI loader and the
  Windows loader. Read the loader split first: what lives in the
  EFI app (capability probe, memory map capture, allocation,
  virtualization on all CPUs, hand-off page publication) versus
  what lives in `hvcore` (unchanged). That split *is* the bridge
  architecture.
- **tandasat/MiniVisorPkg** — the EDK2 packaging reference.
  Read it for package layout, how the hypervisor application is
  hooked into the boot flow relative to `bootmgfw.efi`, and how
  its EDK2 build produces a loadable image. Use it when EDK2
  build friction is the problem to solve.
- **memN0ps/illusion-rs** — the Rust UEFI-first reference.
  Read for pre-Windows EPT construction and MTRR handling:
  allocating and typing EPT memory before the OS memory map is
  final, and carrying that state into full OS runtime. Its
  Blue Pill framing names the exact moment the firmware CPU
  becomes a guest.
- **wbenny/hvpp** and **tandasat/HyperPlatform** — read only for
  the exit-dispatch and VMCS/EPT details that `hvcore` shares
  with the UEFI path; do not import their Type-2 loaders into an
  EFI design.
- **microsoft/windows-drivers-rs**, **apriorit/wdm-driver-example-rs**,
  **build-cpp/wdk_template** — for the Ring-0 bridge driver:
  entry/unload, device/IOCTL surface to usermode, and the build
  system that ships beside the EFI image in one layout.
- **UEFI Platform Specification** (boot services, memory map,
  `ExitBootServices` contract, configuration tables) and the
  **Intel SDM Vol. 3 / AMD APM Vol. 2** for the virtualization
  instructions the EFI app executes — both are canonical vendor
  docs, and both outrank any repository's comments where they
  disagree.

### Implementation playbook

Derived from the base `Procedure`: EFI load → Windows driver
VMCALL ABI → shared page.

1. **Freeze both ABIs before coding either side.** (a) Hypercall
   ABI: magic, leaf numbers, register convention, version field
   (same contract as `hypervisor-ring-minus1` step 11; Intel
   `VMCALL`, AMD `VMMCALL`). (b) Publication ABI: where the
   bridge finds the hypervisor — a UEFI configuration-table GUID
   the Windows bridge reads through a firmware-table query, or a
   published physical address in a reserved page the EFI app
   marks and the bridge locates via its physical-memory path.
   Pin GUID bytes and struct version; bump on change, check both
   directions.
2. **EFI app: probe capability and print it (lab builds).**
   CPUID vendor leaves, VMX/SVM + EPT/NPT capability MSRs,
   memory-map summary, Secure Boot state if queryable. A board
   that cannot virtualize must fail here — loudly, on the
   console — not after `ExitBootServices`.
3. **Capture the memory map and allocate persistent memory.**
   `GetMemoryMap` to a persistent buffer; then allocate
   hypervisor pages with a memory type that survives EBS. The
   UEFI spec's contract: allocations of type
   `EfiBootServicesData` are reclaimable after EBS; the OS
   loader builds the Windows memory map from the map handed to
   `ExitBootServices`. Hypervisor code/data must therefore
   either use `EfiRuntimeServicesCode/Data` (preserved by
   convention, with the discipline that runtime code is never
   called again after EBS unless you own the runtime entry
   points) or a reserved/`EfiReservedMemoryType` region recorded
   in the saved map so the bridge and the loader both skip it.
   Whichever type is chosen, the *saved map* is the authority,
   and Worked Example 1 shows the copy discipline.
4. **Build host tables and the EPT/NPT identity map from the
   captured map** — RAM ranges only, MMIO holes excluded,
   runtime-services ranges mapped with their required types.
   Memory typing from MTRRs (illusion-rs lesson), not constants.
5. **Virtualize every CPU in the EFI app.** Per-CPU VMCS/VMCB,
   host stacks, launch stubs (Intel: `VMXON` path via
   `vmx-vmcs-control`; AMD: SVM path). At this epoch there is
   no Windows scheduler to hide behind: use MP services /
   AP startup to bring secondary CPUs through the same
   sequence, with startup complete before continuing.
6. **Execute the `ExitBootServices` contract exactly.**
   Raise/lower TPL correctly, disable the watchdog
   (`SetWatchdogTimer(0,0,0,NULL)` or the firmware's
   requirement), close protocols you own, final
   `GetMemoryMap` + `ExitBootServices` with the matching map
   key, handle the one-retry case the spec allows (map changed
   → re-capture → retry once; loop-bounding is mandatory).
   After successful EBS: no boot-services calls, ever — the
   hypervisor's remaining firmware interaction is none.
7. **Publish the hand-off page.** One reserved 4K page (or the
   allocation from step 3 designated for it) containing: ABI
   magic + version, hypervisor physical base, EPT/NPT root
   physical, shared communication buffer physical address(es),
   CPU count, vendor code, saved memory-map pointer/count.
   Write it last, after a memory barrier (`MFENCE`/locked op),
   so a bridge reader never sees a half-published page.
8. **Chain-load Windows unchanged.** The normal boot path
   (`bootmgfw.efi` → WINLOAD → kernel) must run with the
   hypervisor already underneath, guest state captured
   correctly at each `VMLAUNCH`/`VMRUN` the EFI app performed.
   Console/GOP is handed back cleanly or left dark by recorded
   design — decide in the matrix, not by accident.
9. **Windows bridge driver: discover, verify, then call.**
   DriverEntry (non-pageable init path): locate the hand-off
   page via the frozen mechanism, verify magic/version/vendor,
   map the shared communication buffer into its own locked,
   non-pageable allocation (never trust the guest-physical copy
   as writable host state without a copy-in/copy-out rule),
   expose a device/IOCTL to usermode. Only now issue the first
   hypercall — leaf `ping` — and compare against the expected
   echo computed from the hand-off data.
10. **Shared-page protocol.** Ring buffer or request/response
    slots with sequence numbers: producer writes slot, memory
    barrier, hypercall doorbell leaf; hypervisor copies in,
    executes, copies out, barrier, bumps completion sequence;
    bridge waits on sequence (with timeout at PASSIVE_LEVEL,
    never spins at DISPATCH holding resources). Every slot
    carries magic + version + length; stale-sequence detection
    is a hard error, not a retry-with-hope.
11. **Verify below the OS, then through it.** Round-trip
    hypercall from ring 0 (base-body Verification). Then the
    harness below: reboot loop (EFI load → Windows boot →
    ping → shutdown), sleep/resume, and update the matrix with
    Secure Boot results per board.
12. **Teardown semantics differ by epoch — state them.** A
    Type-2 hypervisor unloads; a UEFI hypervisor persists for
    the boot session. The bridge driver unload must therefore
    mean "bridge stops calling," never "hypervisor removed."
    Document this in BRINGUP.md so nobody builds a test that
    expects the impossible.

### Worked example 1 — EFI-side: capture map, allocate persistent pages, publish hand-off

EDK2-shaped pseudocode consistent with the standards called out
in `uefi-hypervisor-bridge` (MiniVisorPkg packaging, barevisor
loader split). Types are EDK2 (`EFI_STATUS`, `AllocatePages`).

```c
// hv_efi_publish.c — runs before ExitBootServices
#define HV_HANDOFF_MAGIC 0x48564F4646443101ULL  // "HVOFF1+" — FILL per project, pin it

typedef struct {
    UINT64 magic, version;
    UINT64 hv_base_phys, ept_root_phys, comm_buf_phys;
    UINT32 cpu_count, vendor;          // 1=Intel, 2=AMD
    UINT64 memmap_ptr; UINT32 memmap_count;
    UINT64 rspd_phys;                  // ACPI RSDP as found, for the bridge's own checks
} HV_HANDOFF;

EFI_STATUS HvPublishHandOff(HV_HANDOFF** out)
{
    UINTN map_size = 0; UINTN key = 0; UINT32 desc_size = 0; UINT32 desc_ver = 0;
    gBS->GetMemoryMap(&map_size, NULL, &key, &desc_size, &desc_ver); // size probe
    EFI_MEMORY_DESCRIPTOR* map = HvAllocRuntime(map_size);           // persistent type!
    if (!map) return EFI_OUT_OF_RESOURCES;
    map_size = HvAllocSize(map_size);
    EFI_STATUS st = gBS->GetMemoryMap(&map_size, map, &key, &desc_size, &desc_ver);
    if (EFI_ERROR(st)) return st;

    // Persistent allocation: runtime/reserved type per playbook step 3.
    // BootServicesData here would be RECLAIMED after ExitBootServices —
    // the classic "hypervisor vanishes mid-boot" bug.
    HV_HANDOFF* h = (HV_HANDOFF*)HvAllocRuntime(sizeof(HV_HANDOFF));
    EFI_PHYSICAL_ADDRESS comm = HvAllocRuntimePhys(COMM_BUF_PAGES);
    if (!h || !comm) return EFI_OUT_OF_RESOURCES;

    h->magic = HV_HANDOFF_MAGIC; h->version = HV_ABI_VERSION;
    h->hv_base_phys = (UINT64)HvCoreBase(); h->ept_root_phys = HvEptRootPhys();
    h->comm_buf_phys = comm; h->cpu_count = HvCpuCount(); h->vendor = HvVendor();
    h->memmap_ptr = (UINT64)map; h->memmap_count = (UINT32)(map_size / desc_size);
    MemoryFence();                       // publish last, fully written
    *out = h;
    return EFI_SUCCESS;
}
```

Pass: hand-off page survives EBS with identical magic/version,
runtime-services rows untouched, cold boot reaches Windows.

### Worked example 2 — Windows bridge: discover hand-off page, ping hypervisor, copy through shared buffer

```cpp
// bridge_driver.cpp — PASSIVE_LEVEL init, then IOCTL dispatch
NTSTATUS BridgeInit(_In_ PDRIVER_OBJECT drv)
{
    const PHYSICAL_ADDRESS handoff_pa = FindHandOffPage(); // frozen GUID/addr mechanism
    if (!handoff_pa.QuadPart) return STATUS_NOT_FOUND;
    // copy-in under our own lock: never hold a raw pointer into
    // guest-physical memory as driver state
    HV_HANDOFF h;
    RtlCopyMemory(&h, MmMapIoSpace(handoff_pa, sizeof(h), MmNonCached), sizeof(h));
    if (h.magic != HV_HANDOFF_MAGIC || h.version != HV_ABI_VERSION)
        return STATUS_REVISION_MISMATCH;
    g_comm = (SharedSlots*)MmMapIoSpaceEx(
        (PHYSICAL_ADDRESS)h.comm_buf_phys, COMM_BYTES, PAGE_READWRITE | PAGE_NOCACHE);
    if (!g_comm) return STATUS_INSUFFICIENT_RESOURCES;

    uint64_t echo = 0;
    NTSTATUS st = HvCallLeaf(HV_LEAF_PING, 0xC0FFEE, &echo);  // VMCALL or VMMCALL
    if (!NT_SUCCESS(st) || echo != (0xC0FFEEULL ^ h.magic))
        return STATUS_HV_INVALID_PARTITION_STATE;            // distinct code, logged
    return STATUS_SUCCESS;
}

// request/response through the shared slots (playbook step 10)
NTSTATUS HvSharedRequest(uint32_t leaf, const void* in, size_t in_len,
                         void* out, size_t out_len)
{
    SharedSlot* s = &g_comm->slots[0];
    s->magic = HV_SLOT_MAGIC; s->version = HV_ABI_VERSION;
    s->seq++; s->leaf = leaf; s->in_len = (uint32_t)in_len;
    RtlCopyMemory(s->payload, in, in_len);
    KeMemoryBarrier();
    uint64_t done = 0;
    NTSTATUS st = HvCallLeaf(HV_LEAF_SHARED_DOORBELL, s->seq, &done);
    if (!NT_SUCCESS(st)) return st;
    // poll completion at PASSIVE_LEVEL with timeout; hypervisor
    // bumps s->done_seq after copy-out + barrier
    LARGE_INTEGER deadline; KeQuerySystemTime(&deadline);
    deadline.QuadPart += 2LL * 10 * 1000 * 1000;  // 2 s budget, FILL per leaf
    while (s->done_seq != s->seq) {
        if (KeQuerySystemTimePrecise(&deadline) > deadline.QuadPart)
            return STATUS_IO_TIMEOUT;
        KeStallExecutionProcessor(100);
    }
    KeMemoryBarrier();
    if (s->status != 0) return (NTSTATUS)s->status;
    RtlCopyMemory(out, s->payload, min(out_len, s->out_len));
    return STATUS_SUCCESS;
}
```

Pass: ping echo matches on normal and Secure Boot boots;
corrupted hand-off magic fails with `STATUS_REVISION_MISMATCH`
before any hypercall; shared requests complete in budget;
bridge reload re-verifies without rebooting.

### Troubleshooting table

| Symptom | Cause | Fix |
|---|---|---|
| Windows boots, bridge finds no hand-off page | Allocated as `EfiBootServicesData`; reclaimed/relocated by the OS loader | Persistent memory type (step 3); verify by reading back the page post-boot |
| `ExitBootServices` returns `EFI_INVALID_PARAMETER` repeatedly | Map key changed between `GetMemoryMap` and exit (late allocations/prints) | Final sequence with no allocations between map fetch and exit; one bounded retry per spec |
| Machine hangs at EBS, black screen | Watchdog not disabled, or timer/AP state left inconsistent | Disable watchdog per firmware requirement; complete AP startup/join before guest launch |
| Hypercall from bridge faults immediately | ABI register convention mismatch, or bridge called before hypervisor finished virtualizing a CPU | Pin the convention (VMCALL `RAX` magic/`RCX` leaf); ping only after hand-off publish + barrier |
| Works on dev board, refused on Secure Boot board | EFI image not signed for that policy; debug policy assumptions leaked in | Sign per policy or document the lab policy as a lab-only matrix row; never present it as a field path |
| AMD board: EFI app probes fine, Windows never boots | NPT root built from a stale map range, or SVM enable lost across AP startup | Rebuild NPT from the final captured map; enable SVME per CPU in the AP path |
| Bridge reads hand-off but version mismatches after update | EFI image and bridge driver shipped from different builds | Version checks both directions (step 9); ship EFI+driver as one artifact with one version stamp |
| Shared request completes with stale data | Sequence check skipped; reader consumed previous response | Done-sequence equality is mandatory (Worked Example 2); stale = hard error |
| Sleep/resume hangs | Bridge holds the shared mapping across power transitions it does not survive | Re-verify hand-off and re-ping on resume notification; fail closed until ping succeeds |
| GOP/console never returns | Mode changed by EFI app not restored | Restore recorded GOP mode, or record dark console by design |

### Verification harness / checklist

```text
[ ] EFI probe: CPUID + capability MSRs printed; incapable board aborts pre-EBS
[ ] Memory map captured; persistent allocations use a surviving type (read back post-boot)
[ ] EBS contract: watchdog, TPL, final map+key, bounded retry — cold boot 10x clean
[ ] Hand-off page: magic/version/vendor stable across reboots; publish-after-barrier checked
[ ] Windows boot unchanged: bootmgfw path boots to desktop with hypervisor underneath
[ ] Bridge: discovery + version check + ping echo, before any feature leaf
[ ] Shared buffer: seq-correct request/response, timeout path exercised by bad leaf
[ ] Secure Boot pass documented per board (or lab-policy row explicitly marked lab-only)
[ ] Reboot loop 20x: EFI -> Windows -> ping -> shutdown, zero hangs
[ ] Sleep/resume: re-verify + re-ping path passes or fails closed cleanly
[ ] Rollback: fallback boot entry used once in the lab and timed
```

```powershell
# harness loop (lab): each iteration is a full cold boot
for ($i=1; $i -le 20; $i++) {
    # (operator triggers the reboot / power cycle for the lab board)
    .\bridge.exe ping; if ($LASTEXITCODE) { throw "boot $i ping failed" }
}
```

### Limits and failure modes

- **Secure Boot is a policy gate, not a suggestion.** An
  unsigned or wrongly signed EFI hypervisor does not load on a
  Secure Boot-enforced production machine, full stop. The lab
  paths (test signing, MOK enrollment, debug policy) are
  recorded lab matrix rows; presenting any of them as a field
  deployment story is a review reject.
- **Firmware variance is real.** EBS memory-type preservation,
  watchdog, and AP startup differ by vendor within the spec;
  the saved-map/read-back checks exist for exactly that gap.
- **Runtime-services memory is a loaded gun.** Map it; never
  repurpose it as hypervisor private RAM.
- **The hypervisor outlives every driver.** Bridge unload does
  not remove Ring -1; power cycle is the reset. Tests must
  reflect that epoch difference.
- **TPM measurements change.** A pre-OS hypervisor alters PCRs;
  attestation-bound policies see a different machine. Name it
  in the surface map.
- **Competing hypervisors win at boot.** If another HV claims
  VMX first, this design fails at the EFI probe: print, abort,
  document — never race firmware.

### Combine matrix

| Need | Combine with | Handoff artifact |
|---|---|---|
| The `hvcore` both loaders share | `barevisor-patterns` | Loader/hvcore split from that skill; publication ABI here |
| Rust UEFI hypervisor core | `illusion-rs-patterns`, `windows-drivers-rs` | EPT/MTRR construction there; Windows bridge driver in Rust here |
| EDK2 packaging and boot-flow hooking | `minivisorpkg-patterns` | Package layout; EBS discipline here |
| Intel/AMD launch internals under the bridge | `vmx-vmcs-control`, `hypervisor-ring-minus1`, `ept-stealth-hooks` | VMCS/VMCB + EPTP built pre-OS; hypercall ABI shared with those skills |
| Bridge driver carrying game features | `kernel-cheat-pipeline`, `physical-memory-rw` | Ping/shared-buffer contract is the boundary; R/W features consume it |
| Trust-surface consequences (Secure Boot, TPM, attestation) | `ac-surface-map`, `secure-boot-tpm-surface` | Board-by-board policy rows feed the surface table |
