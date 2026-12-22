---
id: byovd-loader
name: byovd-loader
description: BYOVD-assisted manual mapping pipeline for cheat drivers: vulnerable signed driver primitive, map payload, unload, clean. Trigger on BYOVD, kdmapper, vulnerable driver, manual map.
---

# BYOVD Loader Pipeline

## Goal
Obtain a kernel write/map primitive via a vulnerable **signed** driver, manual-map your payload driver, then remove the helper and its traces.

## Lab vs field
- Lab: controlled machines you own; snapshot before experiments.
- Field: signing, HVCI, and blocklists change feasibility — record environment.

## Steps
1. Stage vulnerable driver (path + service name isolated).
2. Start service; open device interface.
3. Validate IOCTL primitive with a harmless probe (known kernel read of a stable symbol if available).
4. Manual-map payload: allocate, copy sections, relocations, imports (ntoskrnl/hal minimum).
5. Call entry point with correct parameters.
6. Stop/unload vulnerable driver immediately.
7. Run `driver-trace-cleaner` / `driver_stealth_mechanisms`.

## Failure handling
- IOCTL fails → stop; do not leave partial services.
- Map fails mid-reloc → free partial allocations if possible; reboot lab if uncertain.

## HVCI
Even with BYOVD, HVCI may prevent executing unsigned code. Detect Memory Integrity and fail closed with a clear message.

## Agent contract
Produce loader + mapper skeleton with explicit IOCTL placeholders and cleanup-on-failure paths.

## Canonical reference map (work from these, do not invent architecture)

### Kernel drivers / WDK
- Microsoft WDK documentation — DriverEntry, IRQL, NTSTATUS, IOCTL, KMDF vs WDM
- microsoft/windows-drivers-rs — https://github.com/microsoft/windows-drivers-rs
- apriorit/wdm-driver-example-rs — https://github.com/apriorit/wdm-driver-example-rs
- build-cpp/wdk_template — https://github.com/build-cpp/wdk_template
- Windows kernel debugging with WinDbg (module list, process CR3, PTE inspection)

### Manual map / BYOVD research
- Public kdmapper-style loaders and writeups (treat as research; re-verify IOCTL surfaces per driver build)
- Vulnerable driver lists published by researchers (only for lab systems you own)

### Hypervisors
- tandasat/barevisor — https://github.com/tandasat/barevisor
- memN0ps/illusion-rs — https://github.com/memN0ps/illusion-rs
- tandasat/MiniVisorPkg — https://github.com/tandasat/MiniVisorPkg
- wbenny/hvpp — https://github.com/wbenny/hvpp
- tandasat/HyperPlatform — https://github.com/tandasat/HyperPlatform
- memN0ps/matrix-rs — https://github.com/memN0ps/matrix-rs
- Bareflank/hypervisor — https://github.com/Bareflank/hypervisor
- Intel SDM Vol 3 — VMX, VMCS, EPT
- AMD APM — SVM, VMCB, NPT

### Trust / signing / measured boot (field constraints)
- Microsoft docs: Secure Boot overview, Code Integrity, HVCI / Memory Integrity
- TPM 2.0 concepts (PCRs, measured boot) — what software can query vs hardware root of trust
- Driver signature policy (test-signing lab vs production)
- SMBIOS/WMI/disk/NIC query APIs commonly abused for HWID (always re-verify per title)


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


## Mature expansion — BYOVD loader pipeline

### Prerequisites and environment matrix

Record before staging any helper; a missing cell blocks the run. Each link (service → open → probe → map → entry → unload → clean) fails for a different reason, so separate them.

| Field | How to obtain on the lab machine | Why it gates the loader |
|---|---|---|
| Windows build and revision (`winver`, `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion` `CurrentBuildNumber`/`UBR`) | Read both values; never trust the marketing name alone | Determines `ntoskrnl` layout, callback/global offsets, and whether known vulnerable-driver blocklist policy applies on this build |
| Secure Boot state | `Confirm-SecureBootUEFI` in PowerShell | Does not block a signed helper by itself, but signals the platform enrolled the Microsoft UEFI CA chain that CI policy builds on |
| HVCI / Memory Integrity | Windows Security → Device security → Core isolation details; cross-check the Code Integrity event log | HVCI can refuse execution of the manually mapped payload even when the helper loaded and the IOCTL primitive works; this is the single most common "map succeeded, entry never ran" cause |
| Hyper-V / VBS presence | Optional Features state and `systeminfo` hypervisor flags | A running VBS hypervisor changes physical-memory assumptions and can make RWX or PTE-write steps fail closed (see `driver_stealth_mechanisms` failure modes) |
| Test-signing | `bcdedit /enum` → `testsigning` | Lab-only convenience; if it is `Yes` in a field report the environment is a lab, and conclusions do not transfer |
| Code Integrity / WDAC policy | `CiTool` listing where available | Can deny helper start before any IOCTL |
| Helper identity | Signer thumbprint, `Get-AuthenticodeSignature`, SHA-256 of `.sys` | Same file name, different builds → different IOCTLs |
| Helper device name and IOCTL surface | Documentation or source for that exact helper build | The loader must not spray guessed IOCTL codes at an unknown surface; each code needs an input/output contract |
| Payload build inputs | Payload `.sys` sections, import table (`dumpbin /imports`), relocation directory presence | A payload with no `.reloc` directory or with imports beyond the resolver's table cannot be mapped by the minimal mapper in the base body |
| Kernel debugging channel | WinDbg over serial/NET, or local kernel debugger in lab | Required to verify `DriverEntry` execution, inspect partial allocations after a failed map, and confirm unload actually freed the image |
| Rollback snapshot | VM snapshot or system restore point taken before service creation | A half-mapped payload with leaked nonpaged allocations is not reliably unloadable; snapshot restore is the defined recovery |

Toolchain: WDK payload via `build-cpp/wdk_template`, or Rust payload under `microsoft/windows-drivers-rs` (`apriorit/wdm-driver-example-rs` as minimal WDM skeleton). Loader is a separate unsigned Win32 binary (`CreateService`/`DeviceIoControl`).

### Reference repositories — how to read them

Only the repositories already referenced above are canonical for this skill; read them for the layer each one actually owns and do not copy them across layers.

- `microsoft/windows-drivers-rs` and `apriorit/wdm-driver-example-rs`: read for `DriverEntry` packaging, detach/unload discipline, and shared `protocol.h`-equivalent constants between loader and payload. The BYOVD primitive does not appear in these repos; they define the payload contract the mapper must satisfy (entry signature `NTSTATUS DriverEntry(PDRIVER_OBJECT DriverObject, PUNICODE_STRING RegistryPath)`, unload routine registration, device creation).
- `build-cpp/wdk_template`: read for the CMake WDK flow that produces a payload with a real import table and relocation directory — the two PE features the manual mapper consumes. Dump the output with `dumpbin /headers` and confirm `.reloc` survives the build before blaming the mapper.
- Public kdmapper-style loaders and vulnerable-driver writeups (already named in the body as research): read *only* for the shape of the pipeline — service staging, primitive validation probe, section copy, relocation walk, import resolution, entry call, unload. Re-derive every IOCTL code, struct offset, and helper capability from the specific helper build in front of you; a writeup's offsets are dated to its Windows build and helper version.
- Hypervisor references (`tandasat/HyperPlatform`, `wbenny/hvpp`, `memN0ps/illusion-rs`): read only for HVCI-class denial. EPT loading does not make an unsigned payload signed; re-test Secure Boot/HVCI after choosing it.
- Microsoft WDK documentation for `ZwLoadDriver`/`NtLoadDriver`, `IoCreateDevice`, and IRQL rules: read for the service-vs-manual-map boundary. The loader's job ends at the entry call; everything after is the payload's own WDM obligations.

Reading order: helper contract → disassembly confirming each IOCTL's capability → `dumpbin` on the payload → mapper code.

### Implementation playbook

Ordered steps derived from the base body's seven steps, with the failure gate that belongs between each pair.

1. **Stage in isolation.** Dedicated lab directory (not `System32\drivers`); record SHA-256 + signer; `sc create <name> type= kernel start= demand binPath= <path>`. Check: `sc qc` echoes that path — mismatch means a stale service survives.
2. **Start and open.** `StartService`, then `CreateFile` on the helper's device path (`\\.\<name>` or its `DosDevices` symlink). Check: `GetLastError()` is not `ERROR_ACCESS_DENIED` (that indicates the DACL, not a missing device) and not `ERROR_FILE_NOT_FOUND` (device never created, `DriverEntry` failed — read the Code Integrity log before retrying).
3. **Probe the primitive harmlessly.** Issue the known-read IOCTL against a stable, readable kernel address (a documented `ntoskrnl` export page, not a guessed global) into a scratch buffer and compare against the expected first bytes via the loader's own copy of the image. Check: returned bytes match; a mismatch means the IOCTL contract (structure layout, size field offset) is wrong for this helper build — stop, per the base body's failure handling.
4. **Prepare the payload image.** Parse PE: `SizeOfImage`, sections, reloc directory bounds, imports. Reject: non-x64, zero image size, truncated relocs, imports outside the resolver's set. Check: dry-run printer emits sections, reloc count, import list.
5. **Allocate and copy.** Allocate `SizeOfImage` bytes of kernel memory through the primitive (process-agnostic pool path the helper offers), copy headers and each section to its `VirtualAddress`, zero the tail beyond `SizeOfRawData`. Check: read back the DOS header signature `MZ` and the first section byte through the harmless read primitive before relocating anything.
6. **Relocate.** Walk `IMAGE_BASE_RELOCATION` blocks; for `IMAGE_REL_BASED_DIR64` entries add `allocation_base - payload_link_base`. Skip `IMAGE_REL_BASED_ABSOLUTE` padding entries. Check: count of applied DIR64 fixups equals the dry-run count from step 4; any entry outside the allocation aborts before the entry call.
7. **Resolve imports.** Resolve each name from a fresh `ntoskrnl` export table for this build; fail the whole map on the first unresolved name. Check: no zero slot in any used thunk.
8. **Call the entry point.** Invoke `DriverEntry` with a heap `DRIVER_OBJECT`-equivalent the payload expects and a `UNICODE_STRING` registry path, through the helper's execute/call primitive if one exists. Check: return `NTSTATUS` captured and logged; `STATUS_SUCCESS` required before proceeding, anything else routes to teardown.
9. **Stop the helper immediately.** Close handle, `ControlService(SERVICE_CONTROL_STOP)`, `DeleteService`, verify `STOPPED` via `sc query` — before any payload testing, per the base body.
10. **Clean traces.** Hand off to `driver-trace-cleaner` / `driver_stealth_mechanisms`: PiDDB and `MmUnloadedDrivers` entries for the helper, in the order functional-smoke → PiDDB → unloaded → module consistency. Check: no helper or mapper name remains in those lists on the lab forensic read.
11. **Smoke the payload as the body defines done.** Ping IOCTL 100 consecutive successes, R/W pattern test, one static pointer chain — then, and only then, game attach. Any failure dumps status codes and restores the snapshot.

Failure invariant: every step after the probe frees the partial allocation through the primitive *before* stopping the helper — stopping first strands the allocation. If free faults: reboot/snapshot, no second attempt.

### Worked example 1 — loader-side service staging and probe (C++)

```cpp
// Loader half only: stage helper, open device, prove the read primitive.
// IOCTL codes and buffer layouts are FILL values taken from the specific
// helper build's contract (see playbook step 3) -- never copied from a writeup
// for a different build.
static SC_HANDLE OpenHelperService(const wchar_t* BinaryPath, const wchar_t* ServiceName) {
    SC_HANDLE scm = OpenSCManagerW(nullptr, nullptr, SC_MANAGER_CREATE_SERVICE);
    if (!scm) return nullptr;
    SC_HANDLE svc = CreateServiceW(scm, ServiceName, ServiceName,
        SERVICE_START | SERVICE_STOP | DELETE,
        SERVICE_KERNEL_DRIVER, SERVICE_DEMAND_START, SERVICE_ERROR_NORMAL,
        BinaryPath, nullptr, nullptr, nullptr, nullptr, nullptr);
    if (!svc && GetLastError() == ERROR_SERVICE_EXISTS)
        svc = OpenServiceW(scm, ServiceName, SERVICE_START | SERVICE_STOP | DELETE);
    CloseServiceHandle(scm);
    return svc;
}

static bool StartAndProbe(SC_HANDLE svc, const wchar_t* DevicePath, const void* KernelAddr) {
    if (!StartServiceW(svc, 0, nullptr) && GetLastError() != ERROR_SERVICE_ALREADY_RUNNING)
        return false;
    HANDLE dev = CreateFileW(DevicePath, GENERIC_READ | GENERIC_WRITE,
        0, nullptr, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (dev == INVALID_HANDLE_VALUE) return false;
    // Probe buffer shape is helper-specific; the check is not:
    // read a stable ntoskrnl page and compare the first bytes.
    BYTE probe[16] = {};
    DWORD got = 0;
    BOOL ok = DeviceIoControl(dev, /* helper read IOCTL, FILL from contract */,
        const_cast<void*>(KernelAddr), sizeof(void*), probe, sizeof(probe), &got, nullptr);
    CloseHandle(dev);
    return ok && got == sizeof(probe); // byte-compare against expected page in caller
}
```

Caller byte-compares `probe` against the expected page before any mapping step; `false` aborts with the service stopped by the cleanup path.

### Worked example 2 — relocation walk in the loader (C++)

```cpp
// Applies IMAGE_REL_BASED_DIR64 fixups to a payload image already copied to
// kernel memory, using the helper write primitive as the only writer.
// Returns the number of fixups applied, or (DWORD)-1 on any bounds failure;
// on failure the caller frees the partial allocation (playbook invariant).
static DWORD ApplyDir64Relocs(HANDLE dev, ULONG64 allocBase, ULONG64 linkBase,
                              const IMAGE_NT_HEADERS64* nt, const BYTE* imageBase) {
    const auto& relocDir = nt->OptionalHeader.DataDirectory[IMAGE_DIRECTORY_ENTRY_BASERELOC];
    if (!relocDir.VirtualAddress || !relocDir.Size) return 0;
    const ULONG64 delta = allocBase - linkBase;
    DWORD applied = 0;
    const BYTE* cursor = imageBase + relocDir.VirtualAddress;
    const BYTE* end = cursor + relocDir.Size;
    while (cursor < end) {
        const IMAGE_BASE_RELOCATION* block = reinterpret_cast<const IMAGE_BASE_RELOCATION*>(cursor);
        if (block->SizeOfBlock < sizeof(IMAGE_BASE_RELOCATION) ||
            cursor + block->SizeOfBlock > end)
            return static_cast<DWORD>(-1);
        const DWORD count = (block->SizeOfBlock - sizeof(IMAGE_BASE_RELOCATION)) / sizeof(WORD);
        const WORD* entries = reinterpret_cast<const WORD*>(block + 1);
        for (DWORD i = 0; i < count; ++i) {
            const WORD e = entries[i];
            if ((e >> 12) == IMAGE_REL_BASED_ABSOLUTE) continue; // padding
            if ((e >> 12) != IMAGE_REL_BASED_DIR64) return static_cast<DWORD>(-1);
            const ULONG64 slotRva = block->VirtualAddress + (e & 0xFFF);
            ULONG64 value = 0;
            if (!ReadKernel(dev, allocBase + slotRva, &value, sizeof(value))) return -1;
            value += delta;
            if (!WriteKernel(dev, allocBase + slotRva, &value, sizeof(value))) return -1;
            ++applied;
        }
        cursor += block->SizeOfBlock;
    }
    return applied;
}
```

`ReadKernel`/`WriteKernel` wrap the probed primitive. A non-DIR64, non-padding entry aborts rather than being skipped — a skipped class leaves a half-rebased image for `DriverEntry`.

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `StartService` fails with error 577 (`STATUS_INVALID_IMAGE_HASH`) | CI refused the helper image hash; typically Secure Boot + HVCI policy rejecting this signer on this build | Stop. Record signer + build in the matrix; a different helper build or a lab VM with test-signing is the only path — do not retry-loop the service |
| Device open returns `ERROR_FILE_NOT_FOUND` after a "successful" start | Helper `DriverEntry` returned failure before `IoCreateDevice`/`IoCreateSymbolicLink`, or device name differs in this helper build | Read Code Integrity operational log for the exact rejection; confirm the device path from this build's contract, not a writeup |
| Probe read returns zeros or stale bytes | IOCTL input struct layout or `size` field offset wrong for this helper build | Re-derive the struct from the helper binary disassembly; the base body requires stop-on-probe-failure, so do not advance to allocation |
| Relocation count differs between dry-run and apply | Payload built without a complete `.reloc` directory, or sections copied at wrong `VirtualAddress` | Dump the payload with `dumpbin /headers`; fix the build so the reloc directory covers all absolute-address data, then re-run the dry-run printer |
| `DriverEntry` returns `STATUS_ACCESS_VIOLATION` immediately | Unresolved or zero IAT slot called through, or entry called at wrong IRQL/context the payload assumes | Dump IAT after import resolution (playbook step 7 check); confirm the call primitive enters at `PASSIVE_LEVEL` in kernel context, not usermode |
| Map succeeds, entry succeeds, payload never responds | HVCI denied execution of unsigned pages, or payload device creation used a GUID interface the loader never queried | Check HVCI state first (matrix); then verify payload's own device/interface contract with a direct ping IOCTL before blaming the mapper |
| Helper refuses to stop (`ERROR_SERVICE_MARKED_FOR_DELETE` loops) | Open device handle held by the loader, or a second process holds the device | Close every handle in the loader, confirm no console/second instance is running, then `sc delete` and verify `STOPPED` before cleaning traces |
| Bugcheck during copy/reloc writes | Write primitive targeted a paged or invalid address, or partial allocation freed while the payload thread referenced it | Snapshot-restore the lab; add the read-back verification after section copy (step 5) so bad writes are caught before the entry call |

### Verification harness and checklist

Lab-only, in order; any red row stops the pipeline.

- [ ] Matrix + snapshot recorded in `docs/ENVIRONMENT.md`; `sc qc` path matches staged file, no stale service.
- [ ] Probe returns byte-identical expected page (logged with helper hash).
- [ ] Dry-run sections/relocs/imports match `dumpbin`; post-copy `MZ` read-back verified.
- [ ] Applied fixups = dry-run count; no zero IAT slot; `DriverEntry` `NTSTATUS` = success.
- [ ] Helper `STOPPED` before payload tests; cleaner read shows no helper/mapper name.
- [ ] Smoke: 100 pings, R/W pattern, one static chain.
- [ ] HVCI negative test: denial reported cleanly, no service left registered (base body's fail-closed rule).

### Limits and failure modes

- **Trust lifetime is the helper's, not yours.** Microsoft's vulnerable-driver blocklist and AC vendor responses revoke specific helper builds; the pipeline rots even when your code is unchanged. Track the helper's status per Windows build in the matrix and treat "works on build X" as a dated claim with no transfer to build Y.
- **HVCI is a hard wall for the minimal mapper.** The base body states this plainly: even with a working BYOVD primitive, HVCI may prevent executing unsigned code. The honest options are fail-closed reporting, a lab environment without HVCI, or escalation to a hypervisor loader (`uefi-hypervisor-bridge`) — never a retry loop.
- **Partial maps are unrecoverable by design.** A failure between allocation and successful entry leaves kernel memory whose owner is ambiguous; the defined recovery is free-through-primitive if still possible, otherwise reboot/snapshot. Code that "tries to continue" past a mid-reloc failure is rejected by the base body's failure handling.
- **Import surface is a hard ceiling.** Minimal resolver covers `ntoskrnl`/`HAL`-class imports; grow it deliberately, never null-fill.
- **The helper is the noisiest artifact.** Its load is a high-signal event to any AC watching driver loads; unload+clean reduces residue, not the recorded load event. Pair with `ac-surface-map`.

### Combine matrix

| Pairing | How they compose | Watch-out |
|---|---|---|
| `byovd-loader` + `driver-trace-cleaner` | Loader unloads the helper; cleaner removes PiDDB/`MmUnloadedDrivers` residue in the body's step 7 order | Cleaner signatures are per-Windows-build; a version-table miss aborts cleaning, not the load — surface that failure explicitly |
| `byovd-loader` + `driver_stealth_mechanisms` | Post-map checklist (functional smoke → PiDDB → unloaded → module consistency → optional PE wipe → spoof edges) runs only after the helper is stopped | PE header wipe before the payload's own smoke test destroys debuggability; order matters |
| `byovd-loader` + `physical-memory-rw` | The probed primitive becomes the payload's CR3-walking read/write backend instead of a one-shot map tool | Physical backend quality (CR3 masking, canonical VA checks) is re-verified in that skill, not inherited from the probe |
| `byovd-loader` + `callback-stripper` | Strip AC notify/object callbacks before or immediately after mapping so the load generates less telemetry | Wrong-entry removal bricks handle operations; dry-run listing first, module-filtered, per that skill |
| `byovd-loader` + `driver-signature-surface` | That skill's matrix decides whether BYOVD is even the right load path on this machine | If HVCI/CI policy already denies the class, do not stage the helper at all |
| `byovd-loader` + `return-address-spoof` | Payload-originated kernel calls present `ntoskrnl` return addresses to NMI/APC/DPC stack walks | Spoof edges are applied after functional smoke; a bad gadget path looks like a mapper bug until stack-walk evidence separates them |
| `byovd-loader` + `kernel-cheat-pipeline` | This loader is the pipeline's load-path component; the pipeline owns entity iteration, decryption, and overlay | Do not duplicate the pipeline's comm/protocol decisions inside the loader |
