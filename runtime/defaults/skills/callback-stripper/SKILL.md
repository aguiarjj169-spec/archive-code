---
id: callback-stripper
name: callback-stripper
description: Surgical neutralization of kernel notify/object/registry callbacks used by AC. Trigger on ObRegisterCallbacks, PsSetCreateProcessNotifyRoutine, CmRegisterCallback, callback strip.
---

# Callback Stripper

## Goal
Reduce anti-cheat visibility into process/thread/image/object/registry events by removing **their** callbacks, not random system callbacks.

## Families
- Process/thread/image notify routines
- ObRegisterCallbacks pre/post operations
- Cm registry callbacks

## Method
1. Resolve kernel structures holding registrations (build-specific).
2. Identify callback owners by module range belonging to AC.
3. Prefer official unregister APIs when possible.
4. Unlink only with verified entry layouts.

## Verification
In lab, generate the event and confirm AC callback no longer runs (test driver/log). Production claims without evidence are forbidden.

## Risks
Removing the wrong Ob callback can brick handle operations. Always filter by module.

## Agent contract
Implement enumerate+filter+remove with a dry-run mode listing targets before mutation.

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


## Mature expansion — callback enumeration and surgical removal

### Prerequisites and environment matrix

Removal is only as safe as its module filter and per-build pack: filter by owner range, prefer official unregister APIs, unlink only verified layouts, dry-run first.

| Field | How to obtain | Gate it controls |
|---|---|---|
| Windows build (`CurrentBuildNumber` + `UBR`) | Registry under `Windows NT\CurrentVersion` | Selects the layout pack: global array addresses, entry strides, count fields, and `OB_CALLBACK` field offsets all move between builds |
| Kernel symbols for this build | Matching PDB via WinDbg symbol server in lab | `x nt!PspCreateProcessNotifyRoutine*`, `dt nt!_OB_CALLBACK`, `!object` / `!reg` inspection; without symbols the pack is pattern-derived and must be validated twice |
| AC module list with ranges | `lm` in WinDbg, cross-checked against the AC service/driver processes observed in `ac-surface-map` | The allowlist of ranges to remove; everything outside it is untouchable, including Microsoft's own callbacks |
| Registration inventory (lab baseline) | Dry-run enumeration on a clean snapshot before the AC loads, then again after | The delta is the AC's registrations; removing from a single snapshot confuses pre-existing system callbacks with AC callbacks |
| IRQL context of the stripper | Stripper is a PASSIVE_LEVEL IOCTL handler or work item; never a DPC | List unlinking under the owning spinlock requires the correct lock and IRQL; calling at the wrong level deadlocks or corrupts |
| Locking discipline per family | WinDbg `!locks` / source reading for `PspNotifyEnableMask` guards, Ob callback lock, Cm callback lock | Each family has its own synchronization; borrowing one family's lock for another family's list is a corruption bug with a delay fuse |
| Rollback capture | Dry-run output saved before mutation: array base, index, entry bytes, owner module | The only way back from a wrong unlink is reinsertion of the captured entry; without capture, rollback means snapshot restore |
| Test event generator | Lab test driver that creates a process/thread, loads an image, opens a handle, writes a registry value, logging delivery | Verification per the base body: generate the event and confirm the AC callback no longer runs |

Lab discipline unchanged: snapshot first, test-signing only in lab, HVCI/VBS recorded; PatchGuard-protected writes fail closed, never half-unlink.

### Reference repositories — how to read them

- Microsoft WDK documentation for `PsSetCreateProcessNotifyRoutineEx` / `PsRemoveCreateProcessNotifyRoutine`, `PsSetLoadImageNotifyRoutine` / `PsRemoveLoadImageNotifyRoutine`, `ObRegisterCallbacks` / `ObUnRegisterCallbacks`, and `CmRegisterCallbackEx` / `CmUnRegisterCallback`: read for the *official* unregister contract per family, including which families expose a remove API at all. Process notify (Ex variant) and image-load notify have documented removal; thread notify and the Ob/Cm lists are where verified-layout unlinking becomes necessary, and the docs define the registration-handle semantics you must respect when you do unlink.
- `microsoft/windows-drivers-rs` and `apriorit/wdm-driver-example-rs`: read for the stripper driver's own skeleton — `DriverEntry`, device creation, IOCTL dispatch at PASSIVE_LEVEL, unload ordering. The stripper is a normal WDM driver; its own callbacks (if any) must be registered through the same APIs so the target list stays clean.
- `build-cpp/wdk_template`: read for producing the stripper in C/C++ with the per-build pack as a compiled-in table keyed by `CurrentBuildNumber`/`UBR`, so a wrong-build load refuses to enumerate instead of unlinking the wrong stride.
- WinDbg kernel debugging (already named in the body): read `!callback` equivalents, `x nt!*NotifyRoutine*`, `dt _OB_CALLBACK`, and `dt _CM_CALLBACK` on the lab target. This is where layout packs are *derived*; a pack copied from a writeup for another build is the invented-offset anti-pattern the base manual rejects.
- Hypervisor references in the body (`tandasat/HyperPlatform`, `wbenny/hvpp`): read only when the decision is to move enforcement below the callbacks (EPT dual-view so the AC callback never fires on the cheat's events rather than removing the callback). That is a different mechanism with different failure modes; do not conflate "callback removed" with "callback shadowed" in reports.

### Callback families — what each list actually is

| Family | Registration API | Kernel storage (build-specific names) | Official removal | Enumeration notes |
|---|---|---|---|---|
| Process create/exit | `PsSetCreateProcessNotifyRoutine` (legacy) / `PsSetCreateProcessNotifyRoutineEx` | `PspCreateProcessNotifyRoutine` array (count-capped, historically 64 slots) plus `PspCreateProcessNotifyRoutineCount`; entries may be flagged with the notify-disable/enable mask bits | `PsRemoveCreateProcessNotifyRoutine(Routine)` | Legacy array entries are raw pointers; Ex entries carry context flags in low bits — decode before comparing to a module range |
| Thread create/exit | `PsSetCreateThreadNotifyRoutine` | `PspCreateThreadNotifyRoutine` array + count | No general documented remove for the legacy API; removal in practice is verified-layout nulling of the slot | Slot nulling must respect the count and any thread currently dispatching through that slot; quiesce by generation test first |
| Image load | `PsSetLoadImageNotifyRoutine` | `PspLoadImageNotifyRoutine` array + count | `PsRemoveLoadImageNotifyRoutine(Routine)` | Loader-lock sensitive: image loads take `PsLoadedModuleResource` paths; remove at PASSIVE_LEVEL with no loader lock held by the stripper |
| Object (handle) | `ObRegisterCallbacks` with `OB_CALLBACK_REGISTRATION` / per-operation `OB_OPERATION_REGISTRATION` | Global doubly-linked `ObCallbackList` (via `Obp` globals) of `_OB_CALLBACK` entries: `ListEntry`, `ObjectType`, `Operations`, `PreOperation`, `PostOperation`, `RegistrationHandle`, altitude string | `ObUnRegisterCallbacks(RegistrationHandle)` | The registration handle is the safe key. Unlinking `_OB_CALLBACK` nodes without accounting for in-flight handle operations is the bricking risk the base body warns about |
| Registry | `CmRegisterCallback` / `CmRegisterCallbackEx` | `CMA callbacks` list (`_CM_CALLBACK` / callback list head in the configuration manager), filtered by altitude and `REG_*` notify class bits | `CmUnRegisterCallback(Cookie)` | Cookie is the safe key; Cm callbacks run in the context of the thread touching the key, so a removed-but-running callback must drain before its module unloads |

The pattern across families: where a handle/cookie exists (`ObUnRegisterCallbacks`, `CmUnRegisterCallback`, `PsRemove*`), use it — the kernel then handles in-flight dispatch correctly. Direct list surgery is the fallback for families without a remove API, and only with a verified pack.

### Implementation playbook

1. **Derive the build pack on the lab target.** With symbols loaded, record for this exact build: each notify array address and capacity, count variable address, `_OB_CALLBACK` field offsets, Cm callback list head address and `_CM_CALLBACK` field offsets. Store as `signatures/<build>.json` per the base manual's signature discipline; multiple pattern matches or a build with no pack entry aborts enumeration.
2. **Baseline inventory.** Snapshot, boot without the AC, run the enumerator (dry-run), save JSON: family, index/slot, routine address, owning module (range lookup against `lm` output), raw entry bytes. This is the "known-good system callbacks" set.
3. **AC-delta inventory.** Load the AC in the lab, re-enumerate, diff against baseline. The delta, filtered to AC module ranges, is the candidate removal set. Anything already in baseline is excluded even if its module is unknown — unknown-module entries are reported, never removed.
4. **Dry-run report.** Emit the removal plan: family, slot/list position, routine address, module name + range, removal method (official API vs unlink vs null-slot), and the captured entry bytes for rollback. Human or harness review sign-off required before step 6 exists as a callable path.
5. **Generate events pre-removal.** Fire the test generator (process create, thread create, image load of a lab DLL, `OpenProcess` handle creation, registry write) and confirm the AC-side log/test driver observed each event. This proves the callbacks are live and attributable before touching them.
6. **Remove via official API where available.** `PsRemoveCreateProcessNotifyRoutine`, `PsRemoveLoadImageNotifyRoutine`, `ObUnRegisterCallbacks(handle)`, `CmUnRegisterCallback(cookie)` — in that preference order per family. Check return `NTSTATUS`; a failure leaves that entry in place and is reported, not retried blindly.
7. **Unlink/null only where no API exists, under the family's lock.** For thread-notify slots and any remaining entries: acquire the family's lock at the correct IRQL (per pack), verify the slot still holds the captured address, null or unlink, bump nothing else, release. Re-verify the count variable semantics for this build in the pack — some builds cache a count that must stay consistent with the array.
8. **Regenerate events.** Repeat step 5's generator. Required result: AC-side observation absent for removed families, present for untouched control families (a deliberately retained test callback of your own, registered through the official API, proves the event path itself still works).
9. **Handle-operation soak.** Exercise the operations the Ob callbacks guarded: open handles to the target process, duplicate handles, open registry keys the Cm callback watched. Required: no bugcheck, no hang, `STATUS_SUCCESS` or the documented access result — a hang here means an in-flight operation was stranded by step 7.
10. **Capture rollback data.** Persist pre-removal entry bytes + slot indices + registration handles (handles for API-removed entries cannot be re-registered by the stripper, so rollback for those is snapshot restore — say so in the report rather than pretending reinsertion is symmetric).
11. **Re-enumeration audit.** Full re-enumerate and diff against the dry-run plan: removed set equals planned set exactly, baseline system callbacks intact, no new unknown-module entries appeared during the soak.

### Worked example 1 — module-filtered dry-run enumeration of process notify slots (kernel C++)

```cpp
// Build-pack driven (offsets/addresses filled from WinDbg derivation, step 1).
// Read-only: this code never writes a slot. PASSIVE_LEVEL only.
struct NotifyArrayPack {
    ULONG32 Build;              // CurrentBuildNumber this pack was derived on
    PVOID*  Array;              // PspCreateProcessNotifyRoutine (this build)
    PLONG   Count;              // PspCreateProcessNotifyRoutineCount
    ULONG32 Capacity;           // historical cap for this array on x64
};

static bool InModuleRange(ULONG64 Addr, const MODULE_RANGE* Ranges, ULONG32 n) {
    for (ULONG32 i = 0; i < n; ++i)
        if (Addr >= Ranges[i].Base && Addr < Ranges[i].Base + Ranges[i].Size) return true;
    return false;
}

// Emits candidates whose decoded routine lands in an AC-owned range.
// Legacy entries are raw pointers; Ex entries set low-bit flags -- decode
// by masking before the range test, per this build's pack notes.
static NTSTATUS EnumerateProcessNotifyDryRun(const NotifyArrayPack& Pack,
                                             const MODULE_RANGE* AcRanges, ULONG32 nRanges,
                                             void (*Emit)(ULONG32 Slot, ULONG64 Routine, bool InAcRange)) {
    if (Pack.Build != CurrentBuild()) return STATUS_NOT_SUPPORTED; // wrong pack: refuse
    const LONG count = *Pack.Count;
    if (count < 0 || (ULONG32)count > Pack.Capacity) return STATUS_INVALID_PARAMETER;
    for (LONG i = 0; i < count; ++i) {
        ULONG64 raw = (ULONG64)Pack.Array[i];
        ULONG64 routine = raw & ~0xFULL; // strip Ex flag bits for this build's encoding
        Emit((ULONG32)i, routine, InModuleRange(routine, AcRanges, nRanges));
    }
    return STATUS_SUCCESS;
}
```

The load-bearing details are the refusals: wrong-build pack returns `STATUS_NOT_SUPPORTED`, implausible count returns `STATUS_INVALID_PARAMETER`, and the filter is a range test against inventoried AC modules — never "remove every non-Microsoft pointer."

### Worked example 2 — removal preferring the official API, with slot fallback gated (kernel C++)

```cpp
// Removal path. Official remove first; direct slot nulling only when the
// pack says this family has no remove API on this build AND the slot still
// holds the captured address under the family lock.
static NTSTATUS RemoveProcessNotifyEntry(const NotifyArrayPack& Pack, ULONG32 Slot,
                                         ULONG64 ExpectedRoutine, bool* UsedFallback) {
    *UsedFallback = false;
    // Preferred: documented removal (handles Ex-flag decoding and masks).
    NTSTATUS st = PsRemoveCreateProcessNotifyRoutine(
        (PCREATE_PROCESS_NOTIFY_ROUTINE)ExpectedRoutine);
    if (NT_SUCCESS(st)) return st;
    if (!Pack.AllowsSlotNullFallback) return st; // report and stop for this entry
    // Fallback (thread-notify-style arrays): PASSIVE_LEVEL, family lock in pack.
    KeEnterCriticalRegion();
    ExAcquirePushLockExclusive(&Pack.FamilyLock);
    if ((ULONG64)Pack.Array[Slot] == ExpectedRoutine) {
        Pack.Array[Slot] = nullptr;              // captured bytes already saved (step 4)
        *UsedFallback = true;
        st = STATUS_SUCCESS;
    } else {
        st = STATUS_REVISION_MISMATCH;           // slot changed under us: do not force it
    }
    ExReleasePushLockExclusive(&Pack.FamilyLock);
    KeLeaveCriticalRegion();
    return st;
}
```

`STATUS_REVISION_MISMATCH` on a changed slot is the correct outcome, not an error to override: it means the inventory is stale and enumeration must rerun before any further removal.

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Dry-run lists Microsoft/system callbacks as candidates | Module ranges for the AC are too broad, or baseline diff was skipped | Re-derive ranges from `lm`; require baseline-vs-AC delta. Unknown-module entries are report-only |
| `PsRemoveCreateProcessNotifyRoutine` returns failure for a listed entry | Entry is an Ex registration whose masked routine differs from the stored raw value, or already removed | Mask per pack encoding before comparing; re-enumerate to confirm state instead of re-calling blind |
| Handle opens hang after Ob callback removal | `_OB_CALLBACK` unlinked while an operation was in flight, or registration handle freed but pre-op still dispatching | Prefer `ObUnRegisterCallbacks(handle)`; if unlinking, drain by generation test (step 9 soak) before declaring success; snapshot-restore if hung |
| Registry writes bugcheck after Cm removal | Callback cookie freed while a thread was inside the Cm callback | Use `CmUnRegisterCallback(cookie)` and let the kernel drain; never unlink `_CM_CALLBACK` nodes of a module that is still loaded |
| Thread-create events still reach the AC after "removal" | Wrong array encoded (legacy vs Ex), or count variable not honored by dispatch on this build | Re-derive array + count from symbols on this build; confirm with the step-5 generator that the specific AC routine address is the one nulled |
| Removal worked, then AC re-registers on next event/heartbeat | AC treats missing callbacks as tamper and re-registers or flags the session | This is a detection-surface fact, not a stripper bug: record it via `ac-surface-map`; consider the hypervisor-shadow alternative instead of fighting re-registration |
| Enumerator reads plausible but wrong routines | Pack stride/count from a different build (single global RVA reused) | Abort on build mismatch (Worked example 1); rebuild pack per build and keep `signatures/<build>.json` discipline |

### Verification harness and checklist

- [ ] Build pack derived from symbols on this build; pack refuses wrong builds.
- [ ] Baseline inventory (no AC) and AC-delta inventory saved; candidate set = delta ∩ AC ranges only.
- [ ] Dry-run report emitted with captured entry bytes per candidate; review sign-off recorded.
- [ ] Pre-removal generator run: AC observed process/thread/image/handle/registry events.
- [ ] Removal executed: official APIs first, fallback only where pack permits; every `NTSTATUS` logged.
- [ ] Post-removal generator run: removed families silent, retained control callback still fires.
- [ ] Soak: handle opens/duplicates and registry writes complete without hang or bugcheck.
- [ ] Re-enumeration diff equals plan exactly; baseline system callbacks intact.
- [ ] Rollback honesty check: API-removed entries documented as snapshot-restore-only; slot-nulled entries have captured bytes.
- [ ] Re-registration watch: 10-minute lab soak confirms whether the AC re-registers; result written into the surface map, not hidden.

### Limits and failure modes

- **Absence is a signal.** A missing AC callback is itself observable by an AC that audits its own registrations; removal trades event visibility for tamper visibility. The base body's verification demand (generate the event, prove the callback no longer runs) cuts both ways — prove also whether the AC notices.
- **Wrong-filter removal bricks the machine.** The base body warns that removing the wrong Ob callback can break handle operations system-wide. The module-range filter and baseline diff are not optimizations; they are the safety mechanism.
- **In-flight dispatch is the hard problem.** Official unregister APIs drain correctly; hand unlinking does not automatically. Any family without a remove API carries a race window that the soak test can shrink but not logically eliminate.
- **Counts and masks are build-specific folklore until derived.** Notify enable masks, Ex flag bits, and count semantics differ across builds in ways writeups routinely get wrong; the pack-derivation step exists because of this.
- **Removal does not cover usermode/ETW/hypervisor observation.** `ac-surface-map` decides whether callbacks are even the right layer.

### Combine matrix

| Pairing | How they compose | Watch-out |
|---|---|---|
| `callback-stripper` + `byovd-loader` | Strip before/after mapping so the load and first handle opens generate less AC telemetry | Stripper itself must be loaded first; order the pipeline explicitly and dry-run both |
| `callback-stripper` + `driver_stealth_mechanisms` | Cleaner handles module-list residue; stripper handles event visibility — independent layers, same post-map window | Do not PE-wipe the stripper before its verification soak; you lose your own debug surface |
| `callback-stripper` + `return-address-spoof` | Spoofed stacks reduce the value of remaining callbacks that do fire | Spoofing does not resurrect a wrongly removed Ob pre-op; filter discipline still governs |
| `callback-stripper` + `ac-surface-map` | Surface map inventories which families the AC actually uses before any removal | Stripping unused families adds tamper signal with zero benefit |
| `callback-stripper` + `pte-hook-engine` | EPT/PTE shadowing can neutralize a callback's effect without removing its registration | Shadowed ≠ removed; verification (event generator) must distinguish the two outcomes |
| `callback-stripper` + `object-handle-surgery` | Handle-table surgery obtains handles the Ob callback would have denied | Surgery route is for PPL-class targets; do not use it to bypass your own filter mistakes |
