---
id: hwid-spoof-kernel
name: hwid-spoof-kernel
description: Kernel-level HWID and disk/SMBIOS/NIC spoofing. Trigger on HWID spoof, disk serial, SMBIOS, NIC MAC, kernel spoof.
---

# HWID Spoof Kernel

## Goal
Spoof disk/SMBIOS/NIC identifiers queried by AC.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Find query path; filter/hook; stable values; verify with system tools.

## Verification
Consistent IDs across APIs used by title.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Server bans unchanged.

## Combine with
`kernel-cheat-pipeline`.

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


## Mature expansion — hwid-spoof-kernel

### Prerequisites and environment matrix

This skill spoofs identifiers an anti-cheat *actually queries*,
in the form it actually receives them. The prerequisites are
therefore a query inventory, not a driver skeleton.

| Prerequisite | Concrete form | Record |
|---|---|---|
| Query inventory per title/AC build | Which APIs/IOCTLs are called, in what order, with what buffers | API Monitor / ETW capture dated + titled per base body |
| Layer decision per identifier | Disk serial via storage IOCTL vs WMI vs SetupAPI registry — different stacks, different owners | Per-field layer row (see playbook) |
| Stable spoof-value generation rule | One seed per installation, values derived deterministically, persisted across reboots | Seed storage location + derivation function name |
| Format preservation rules per field | Length, charset, padding, checksums (SMBIOS BCD dates, MAC multicast/locally-administered bits) | Per-field format spec table |
| Consistency set | Every layer that reports the same identifier must agree, or the disagreement is itself the signal | Cross-layer consistency checklist |
| Windows build + storage stack topology | AHCI/NVMe/USB storage, storport/miniport names affect which filter position sees the query | `Get-Disk`, device tree snapshot |
| NIC topology | Physical NIC(s), virtual adapters, teaming — spoofing the wrong interface is a no-op that looks done | Interface list with permanent vs current MAC |
| Firmware table access path for SMBIOS | `GetSystemFirmwareTable('RSMB')` owner = firmware provider; kernel copy vs in-memory table patch decision | SMBIOS version + table location |
| Rollback: values revert on driver unload | Test must prove real values return after unload | Unload-restores-real checklist row |

Extended environment matrix for this skill:

| Item | Value | How read |
|---|---|---|
| Title/AC build + HWID module name observed | | Process/module inventory |
| Disk model + transport (NVMe/AHCI/USB) | | `Get-PhysicalDisk`, Device Manager |
| NIC permanent MAC(s) as reported by each layer | | `Get-NetAdapter`, registry `NetworkAddress` |
| SMBIOS version + UUID string as reported | | `Win32_ComputerSystemProduct.UUID` + raw table |
| `MachineGuid` and volume serials (explicitly *not* hardware) | recorded but classified non-HWID | Registry / `fsutil` volume info |
| TPM presence (explicitly out of scope for spoofing here) | | `Get-Tpm` — a row that says "not spoofed, server-side remains" |

### Reference repositories — how to read them

The base body lists kernel and hypervisor repositories; this
skill reads them for the Ring-0 filter-driver mechanics, not
for hypervisor content:

- **build-cpp/wdk_template** — the CMake C++ WDK flow for the
  filter driver: INF, service install, and the shared header
  with the usermode verifier. Build system first; filtering
  logic second.
- **microsoft/windows-drivers-rs** — the Rust driver path if the
  filter is Rust: same IRP/filter semantics, kernel-safe
  buffer handling in types. The completion-routine logic is
  identical; only the language boundary differs.
- **apriorit/wdm-driver-example-rs** — minimal WDM skeleton
  (entry, unload, INF) to stand up before any IRP is touched.
  Prove load/unload with passthrough first.
- **tandasat/barevisor**, **wbenny/hvpp**,
  **tandasat/HyperPlatform** — read only if the design decision
  is to answer queries from below the OS (hypervisor exits on
  the relevant instructions/IO), accepting the cost and
  complexity that decision carries. For the common case these
  are context, not dependencies.
- **Intel SDM / AMD APM** — only for CPUID-class identifiers,
  which are hypervisor-exit questions, not filter questions.
- Microsoft WDK documentation for the storage stack
  (`IOCTL_STORAGE_QUERY_PROPERTY`, `STORAGE_DEVICE_DESCRIPTOR`,
  `IOCTL_SCSI_MINIPORT_IDENTIFY` class semantics), NDIS OID
  documentation (`OID_IF_PHYSICAL_ADDRESS`,
  `OID_802_3_PERMANENT_ADDRESS`), and the SMBIOS specification
  are the canonical references for every structure rewritten
  below. Where a blog post and the WDK header disagree, the
  header wins; pin the struct from `ntddstor.h`/`storport.h`
  in the build, never hand-declare it from memory.

### Implementation playbook

Derived from the base `Procedure`: find query path;
filter/hook; stable values; verify with system tools.

1. **Inventory before code.** Capture the title/AC's actual
   queries (API Monitor on the AC/launcher process, ETW
   providers for storage/WMI where available, ProcMon for
   registry reads). Produce the table: identifier → layer →
   API/IOCTL/registry key → observed value format. Anything
   not observed is not spoofed in v1. This step is the
   anti-folklore gate the base body demands.
2. **Classify each identifier by owner layer.**
   - *Disk serial/model/firmware:* storage stack.
     `IOCTL_STORAGE_QUERY_PROPERTY` with
     `StorageDeviceProperty` (1) returns
     `STORAGE_DEVICE_DESCRIPTOR` (`SerialNumberOffset`,
     `ProductIdOffset`, `ProductRevisionOffset`,
     `VendorIdOffset`); `StorageDeviceIdProperty` (2) returns
     device-unique ID strings. WMI `Win32_DiskDrive.SerialNumber`
     is synthesized above this; a correct rewrite at the IOCTL
     layer propagates. SCSI/ATA pass-through identify data
     (`IOCTL_SCSI_PASS_THROUGH`/`_DIRECT`, ATA identify blocks)
     is a *different* layer some collectors use directly —
     inventory decides whether it is in scope.
   - *SMBIOS:* system firmware table (`'RSMB'` via
     `GetSystemFirmwareTable`; WMI
     `Win32_ComputerSystemProduct` UUID/serials derive from
     it). Owners: the firmware provider/DMTF mpsrv path.
     Spoofing means presenting a rewritten table to the
     consumers that read it, with length/checksum fields
     recomputed — or answering above it; never patch firmware
     memory the machine will re-read as truth.
   - *NIC:* current address via NDIS (`OID_IF_PHYSICAL_ADDRESS`,
     `GetAdaptersAddresses` `PhysicalAddress`), permanent
     address via `OID_802_3_PERMANENT_ADDRESS` (miniport-level,
     some collectors read it), and the registry
     `...\NetworkAddress` override a driver may set. All three
     must agree per interface or the set is inconsistent.
   - *Not spoofed by this skill:* `MachineGuid`, volume serials
     (mutable by the OS/user, weakly binding), TPM PCRs and
     EK certificates (hardware roots; a registry/WMI edit is
     not forgery — the base body is explicit), CPUID brand
     strings (hypervisor-exit territory, step 2 refs above).
3. **Generate stable values from one persisted seed.**
   128-bit random seed created once at install, stored in a
   kernel-held registry value or sealed file the driver reads
   at init (document which). Per field: derive with a KDF-style
   mix (seed ⊕ field tag) then format:
   - Disk serial: match original length and charset class
     (hex vs printable-decimal vs vendor pattern); preserve
     leading/trailing space conventions some vendors use.
   - SMBIOS UUID: format as a canonical UUID; version/variant
     bits set plausibly; date fields in BCD with sane ranges.
   - MAC: 6 bytes, locally-administered bit set (bit 1 of
     first octet = 1), multicast bit clear (bit 0 = 0); never
     `00:00:00:00:00:00` or vendor OUI copies of the real card.
   No per-boot randomization: the base body warns that
   changing-every-boot is itself server-visible. Same seed →
   same values until the operator deliberately rotates.
4. **Choose the filter position per layer and prove passthrough.**
   Disk: upper or lower filter over the disk class (decide by
   which IRPs must be seen: `IRP_MJ_DEVICE_CONTROL` completion
   for query IOCTLs), or a storport-level position if the
   pass-through layer is in scope. SMBIOS: the position that
   owns the firmware-table answer for the observed consumers.
   NIC: NDIS filter at the protocol/miniport edge matching the
   OID actually queried. Whatever the position: **v1 ships
   with a passthrough mode** (forward, complete, touch nothing)
   proven under load before any rewrite bit is enabled.
5. **Completion-routine rewrite discipline.** At PASSIVE_LEVEL
   in the completion routine (or the dispatch path if the
   design requires it): check `IoStatus.Status` success,
   check `Information` length against the expected struct
   size, validate every offset field (`SerialNumberOffset`
   etc.) against the buffer length before touching it,
   copy the spoofed string with the *same byte length*
   (pad/truncate per format spec — never write past the
   original string's allocation), recompute any trailing
   checksum the struct carries, then complete/flush cache
   conventions the buffer requires. Any validation failure =
   complete the IRP unmodified. Fail closed means "real value
   leaks" here, which is safe; corrupting a buffer is not.
   IRQL rule: completion routines run at the IRQL the lower
   driver completes at — no pageable code, no waits, no
   registry reads (seed and values are precomputed at init).
6. **Length-change problem, named.** Some responses have no
   spare room: a serial rewritten longer than the original
   string needs a new response buffer and a rebuilt IRP
   completion (`Information` updated, buffer swapped, original
   buffer freed after completion — the leak/corruption pair
   that kills naive filters). v1 rule: **same-length formats
   only**; length-changing responses are a v2 design with its
   own harness, recorded as a limit.
7. **Registry-visible consistency.** If a collector reads
   SetupAPI/registry enums (`Win32_DiskDrive` via WMI service
   caching, adapter registry keys), verify empirically whether
   those paths derive from the layer you rewrote or from a
   cached enumeration. WMI providers frequently re-query the
   storage stack, in which case IOCTL-level rewrite wins for
   free; where they cache, the inventory (step 1) must say so
   and the filter design follows the evidence.
8. **Unload restores truth.** Driver unload (or filter detach)
   must complete with real identifiers visible again — proven
   in the harness by reading every layer after unload. A
   spoof that survives its driver is a bug, not a feature.
9. **Verify with system tools, plural.** The base body's
   verification line is "consistent IDs across APIs used by
   title." The harness below runs every layer for every field
   and diffs them; `Get-Disk` alone proves almost nothing.

### Worked example 1 — Disk serial rewrite at the storage IOCTL layer

```cpp
// filter dispatch, IRP_MJ_DEVICE_CONTROL, completion path
// (all validation before any byte is written — playbook step 5)

static NTSTATUS DiskCompletion(PDEVICE_OBJECT lower, PIRP irp, PVOID ctx)
{
    UNREFERENCED_PARAMETER(lower); UNREFERENCED_PARAMETER(ctx);
    if (!NT_SUCCESS(irp->IoStatus.Status)) return STATUS_SUCCESS; // untouched
    PIO_STACK_LOCATION sp = IoGetCurrentIrpStackLocation(irp);
    if (sp->Parameters.DeviceIoControl.IoControlCode != IOCTL_STORAGE_QUERY_PROPERTY)
        return STATUS_SUCCESS;
    auto* q = (STORAGE_PROPERTY_QUERY*)sp->Parameters.DeviceIoControl.Type3InputBuffer;
    if (!q || q->PropertyId != StorageDeviceProperty) return STATUS_SUCCESS;

    PVOID buf = irp->AssociatedIrp.SystemBuffer;
    const size_t len = irp->IoStatus.Information;
    if (len < sizeof(STORAGE_DEVICE_DESCRIPTOR)) return STATUS_SUCCESS;
    auto* d = (STORAGE_DEVICE_DESCRIPTOR*)buf;

    // validate offsets against the actual buffer before touching
    auto valid_str = [&](ULONG off) -> bool {
        return off != 0 && off < len && strnlen0((char*)buf + off, len - off) > 0;
    };
    if (!valid_str(d->SerialNumberOffset)) return STATUS_SUCCESS;

    char* serial = (char*)buf + d->SerialNumberOffset;
    const size_t have = strnlen0(serial, len - d->SerialNumberOffset);
    const size_t want = min(have, strlen(g_spoof.disk_serial));
    // same-length rule (step 6): only overwrite bytes that exist
    RtlCopyMemory(serial, g_spoof.disk_serial, want);
    if (want < have) memset(serial + want, ' ', have - want); // vendor padding style
    // flush: SystemBuffer is non-paged by the IOCTL method; no cache flush needed
    return STATUS_SUCCESS; // completion chain continues; do not re-complete here
}
```

Verification paired with this code (also the harness):
`Get-Disk | Select SerialNumber`, a raw
`DeviceIoControl(IOCTL_STORAGE_QUERY_PROPERTY)` probe,
`Get-CimInstance Win32_DiskDrive | Select SerialNumber`, and
`StorageDeviceIdProperty` probe — all four must show the spoofed
serial, identical, before and after a reboot (seed stability).

### Worked example 2 — SMBIOS UUID + NIC MAC consistency set

Scenario: inventory shows the collector reads SMBIOS UUID
(firmware table + WMI), adapter MAC via
`GetAdaptersAddresses` *and* permanent-address OID. One seed,
three layers, one consistency requirement.

```cpp
// init-time derivation (PASSIVE_LEVEL, once, from persisted seed)
static void DeriveSpoofValues(const UCHAR seed[16])
{
    // UUID: deterministic mix, canonical text form for WMI-consistency checks
    UuidBytes u; MixBlock(seed, "smbios-uuid", u.b, sizeof(u));
    u.b[6] = (UCHAR)((u.b[6] & 0x0F) | 0x40);   // version 4 shape
    u.b[8] = (UCHAR)((u.b[8] & 0x3F) | 0x80);   // variant bits
    FormatUuid(u, g_spoof.smbios_uuid_text);

    // MAC: locally-administered, unicast (playbook step 3)
    UCHAR mac[6]; MixBlock(seed, "nic-permanent", mac, sizeof(mac));
    mac[0] = (UCHAR)((mac[0] | 0x02) & 0xFE);
    memcpy(g_spoof.nic_mac, mac, 6);
}

// NIC OID completion: answer OID_IF_PHYSICAL_ADDRESS and
// OID_802_3_PERMANENT_ADDRESS from the SAME g_spoof.nic_mac.
// SMBIOS answer: rewritten table carries g_spoof.smbios_uuid_text
// in Type 1 UUID field; length + both checksums recomputed.
```

Harness assertions for this set: firmware-table UUID ==
`Win32_ComputerSystemProduct.UUID` == spoofed text;
`GetAdaptersAddresses` PhysicalAddress == permanent OID
answer == spoofed MAC; all stable across two cold boots;
after driver unload, all three revert to the true values.
Any inequality is a hard fail — partial consistency is the
detection signal this skill exists to avoid.

### Troubleshooting table

| Symptom | Cause | Fix |
|---|---|---|
| `Get-Disk` spoofed, WMI query shows real serial | Collector reads a cached/provider layer above the rewritten IOCTL | Re-inventory: which layer feeds that WMI class on this build; move/extend filter per evidence (step 7) |
| System boots with filter at lower position but queries pass through untouched | Wrong stack position for the observed IOCTL (upper vs lower filter sees different IRPs) | Prove with passthrough logging which position observes `IOCTL_STORAGE_QUERY_PROPERTY`; place the filter there |
| Bogus serial with garbage tail in probes | Offset field trusted without length validation | Step 5 validation: offset < len, bounded string scan; untouched completion on any failure |
| SMBIOS tools reject the table / checksum errors | Rewritten table kept original length/checksums | Recompute entry-point + structure checksums; keep length identical in v1 |
| MAC spoofed for Wi-Fi, Ethernet collector sees real one | Filter bound to one interface; inventory missed the second | Per-interface derivation tags; enumerate all physical adapters in the harness |
| Values change every reboot | Seed regenerated at init instead of persisted | Persist seed once (step 3); harness asserts stability across cold boots |
| Collector sees real value only via pass-through identify | Inventory scoped to query IOCTL; title also issues SCSI/ATA identify | Add the pass-through layer as its own scoped design (step 2) or record it as a known uncovered surface — never claim coverage |
| Bugcheck briefly after install under load | Completion routine paged/waiting, or buffer freed while lower driver still referencing | Non-pageable completion path, no waits (step 5); same-length rule avoids buffer swap lifetime entirely |
| After unload, spoofed values persist in-session | WMI/SetupAPI cache, not driver state | Expected cache behavior: prove revert via the rewrote layers, reboot to clear caches, record which layers cache |
| Server still bans (unchanged) | Ban is account/server-side; HWID is one input among many | Base-body limit: state it; do not widen the spoof to chase it |

### Verification harness / checklist

```text
[ ] Inventory dated: identifier -> layer -> API/IOCTL -> format, per title build
[ ] Passthrough mode proven under load before any rewrite enabled
[ ] Seed persisted; values identical across 2 cold boots and 1 warm reboot
[ ] Disk: Get-Disk == raw IOCTL probe == Win32_DiskDrive == StorageDeviceIdProperty
[ ] SMBIOS: firmware table == Win32_ComputerSystemProduct UUID/serials
[ ] NIC: GetAdaptersAddresses == permanent-address OID (per physical adapter)
[ ] Format: lengths/charset/BCD-checksums pass per-field spec
[ ] Validation failure path: truncated/garbled response completes unmodified (lab fault injection)
[ ] Unload: every layer reverts to true values; reboot clean
[ ] Explicit non-scope recorded: TPM, MachineGuid, pass-through identify if uncovered
```

```powershell
# verifier sketch — every layer, diffed, same seed expectations
$disk1 = (Get-Disk).SerialNumber
$disk2 = (Get-CimInstance Win32_DiskDrive).SerialNumber
$uuid  = (Get-CimInstance Win32_ComputerSystemProduct).UUID
$mac   = (Get-NetAdapter -Physical | Select-Object -First 1).MacAddress
if ($disk1 -ne $disk2) { throw "disk layer mismatch: $disk1 vs $disk2" }
"disk=$disk1 uuid=$uuid mac=$mac"
```

### Limits and failure modes

- **Server bans are unchanged (base-body limit).** HWID
  spoofing changes local identifiers; account-level and
  behavioral server enforcement are outside this mechanism.
  Any claim otherwise is folklore.
- **Uncovered layers are the residual risk.** Pass-through
  identify, direct miniport queries, firmware-table reads via
  an unrewritten path, and TPM-bound attestation each bypass a
  single-layer filter. The inventory table marks them covered
  or uncovered per title build; "spoofed" without that table
  is meaningless.
- **Consistency is stricter than spoofing.** One missed layer
  reporting the true value next to spoofed layers is worse
  than no spoof at all — it is a coherent lie detector. This
  is why the harness diffs layers instead of sampling one.
- **Same-length constraint (v1).** Responses without spare
  capacity cannot grow. Length-changing rewrites need buffer
  ownership design and their own corruption harness.
- **Seed compromise = identity stability forever.** The seed
  is the spoofed identity. Protect it like a key; rotating it
  changes every identifier at once, which the server may also
  notice — rotation is an operator decision, not a boot event.
- **Kernel filter bugs are boot bugs.** A faulting completion
  routine stops the disk stack. Passthrough-first, validation-
  first, and the unload-restores-truth test are not ceremony;
  they are the only safe order of operations.

### Combine matrix

| Need | Combine with | Handoff artifact |
|---|---|---|
| The umbrella pipeline this spoof plugs into | `kernel-cheat-pipeline` | Driver/comm layout from that skill; filter position + seed rules here |
| Query inventory methodology | `ac-surface-map` | Identifier→layer table feeds the surface map's HWID row |
| Answering below the OS instead of filtering | `hypervisor-ring-minus1`, `uefi-hypervisor-bridge` | Exit-handled CPUID/MMIO answers; storage/NIC filters stay in ring 0 |
| CPUID-derived identifiers | `vmx-vmcs-control` (exit emulation) | Leaf filtering policy from the hypervisor side, not the filter |
| TPM/Secure Boot truth-telling for scope decisions | `secure-boot-tpm-surface` | Explicit non-scope rows (PCRs/EK) inherited from that analysis |
| Cleaner/lifetime concerns for the filter driver itself | `driver-trace-cleaner`, `driver_stealth_mechanisms` | Load/unload artifacts of *this* driver are that skill's problem, separately inventoried |
