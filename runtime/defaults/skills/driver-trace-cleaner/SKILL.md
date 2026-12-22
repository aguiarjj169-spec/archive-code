---
id: driver-trace-cleaner
name: driver-trace-cleaner
description: Post-map cleaner for PiDDBCache, MmUnloadedDrivers, and DriverObject/module list consistency after BYOVD/manual-map. Trigger on PiDDB, MmUnloadedDrivers, driver cleaner, iqvw64e.
---

# Driver Trace Cleaner

## Goal
After manual-map, remove forensic leftovers of intermediate drivers (vulnerable helper names, timestamps) from well-known kernel tracking structures.

## Order (strict)
1. Hooks and imports fully resolved; basic ping works.
2. PiDDB cache entry removal under the proper lock.
3. MmUnloadedDrivers slot cleanup for the helper driver.
4. Optional DriverObject / PsLoadedModuleList policy (all-in or all-out).
5. Optional PE header wipe in kernel VA after exports resolved.

## PiDDB
- Locate cache and lock via ntos patterns for the build.
- Match entry by name/timestamp/hash per structure layout.
- Unlink carefully; free only if ownership rules allow.

## MmUnloadedDrivers
- Find array/count.
- Clear or compact the record for the intermediate driver.
- Keep count consistent.

## Module lists
Half-hidden module linkage is itself a signal. Choose a consistent strategy and document it.

## Verification
Lab dumps of PiDDB/unloaded/module lists must not show mapper helper names while cheat still runs.

## Limits
Races with AC scanners; HVCI may block writes; not a full hide.

## Agent contract
Implement per-structure unlink with build-specific resolve stubs and a single `PerformCleanup()` entry called once post-map.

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



## Expansion v2 — Post-map cleanup implementation manual

### Prerequisites and environment matrix

| Item | How to obtain it | Why the cleaner cares |
|---|---|---|
| Windows build + PiDDB / `MmUnloadedDrivers` layouts | PDB for the exact `ntoskrnl`; `signatures/<build>.json` | Entry shape, hash fields, and lock locations are per-build facts |
| Mapper helper actually used | Loader outcome log: helper name (e.g. the `iqvw64e`-family driver in the description trigger), its timestamp, load/unload times | You clean the entries that exist; guessing names cleans nothing |
| Payload fully live first | Ping gate + R/W smoke passing (`kernel-cheat-pipeline` steps 3–4) | Cleaning before imports/patterns resolve can strand the payload without its own machinery |
| HVCI / memory-integrity state | `msinfo32`; ENVIRONMENT.md | May make target-structure writes fail; detect, report, do not force loops |
| WinDbg attached to lab VM | Kernel session ready before signing off | Before/after dumps of the three structures are the verification; no dump, no claim |
| Snapshot + restore rehearsed | Lab VM tooling | A botched unlink teaches fast and corrupts the session; rollback must be boring |
| AC scanner timing observed | `ac-surface-map` notes | The cleaner races scanners (body limit): know whether the title's AC reads these structures on a timer before choosing sleep/wake behaviour |

### Reference repositories — how to read them

- Microsoft WDK documentation (IRQL, spin locks/`ExAcquireFastMutex`-family
  locking discipline per structure, `DriverObject` lifetime, module-load
  notify semantics) — Canonical for the lock ordering the body's cleaner
  notes demand: acquire/release order must mirror the OS paths that
  insert and enumerate these structures, or the cleaner deadlocks with
  a system thread.
- https://github.com/microsoft/windows-drivers-rs — Read for the Rust
  spelling of the same WDK locking/allocation APIs if the payload is
  Rust; unlink logic is identical.
- https://github.com/apriorit/wdm-driver-example-rs — Skeleton hosting
  `PerformCleanup()`; its unload discipline is the model for deciding
  what the cleaner must *not* free (structures the OS still owns).
- https://github.com/build-cpp/wdk_template — C++ build home for the
  per-build structure pack (`signatures/<build>.json` + layout headers).
- https://github.com/wbenny/hvpp — Read for its memory-manager care at
  high IRQL; cleaner code runs at the IRQL the target lock dictates,
  and hvpp's discipline is the reference for not allocating or waiting
  under a spin lock.
- Public kdmapper-style loader writeups/code (body's research references)
  — Read for the canonical PiDDB/`MmUnloadedDrivers` cleanup sequence
  and the helper-name/timestamp matching these loaders perform. Re-verify
  every structure offset against your build's PDB; loader code from an
  older Windows release is a template, not a layout.
- Intel SDM Vol 3 / AMD APM — Only tangentially relevant (TLB effects do
  not apply to data-structure unlinks beyond normal cache coherence);
  listed for completeness of the reference map, not for cleaner maths.

### Implementation playbook

Strict order from the body — do not re-sequence:

0. **Preconditions (hard gates).** Manual map complete; imports resolved;
   every pattern the payload will ever need resolved into cached function
   pointers (`MiGetPteAddress`, gadgets, phys-R/W helpers); PTE bridge
   installed; `CMD_PING` succeeding. The cleaner runs once, at the end
   of bring-up, inside a single `PerformCleanup()` entry.
1. **Snapshot the target entry facts.** Record the helper driver's name
   (as the OS stored it), its timestamp value as recorded at load, and
   size if the structure carries it. These three values are the match
   key for every structure below; matching on name alone collides with
   legitimately reloaded drivers, matching on timestamp alone survives
   a rename.
2. **PiDDB cache removal.** Resolve the cache head and its lock via
   per-build signatures. Acquire the cache lock exactly as the OS insert
   path does. Walk the bucket/list for an entry matching name +
   timestamp (+ hash field if the layout carries one — per the body's
   expanded notes, wiping names alone is insufficient when timestamps
   remain unique, because forensic readers key on them). Unlink the
   entry from its list links; free the entry's allocations only if the
   ownership rules for that layout say the cache owns them. Release the
   lock. Never free while holding the lock if a system thread may be
   queued on it — unlink under lock, free after release where ownership
   allows.
3. **MmUnloadedDrivers slot cleanup.** Resolve array base and count.
   Find the slot for the helper (name + timestamp + unload time as the
   layout provides). Clear the record (zero name/timestamp fields) and
   keep the count consistent with the body's rule: if you compact, move
   the last valid slot down and decrement; if you clear in place, zero
   thoroughly so a memcmp-style scanner finds neither name nor the
   unique timestamp. Do not shrink the array or touch neighbours.
4. **DriverObject / `PsLoadedModuleList` policy — all-in or all-out.**
   The body is explicit: half-hidden linkage is itself a signal. Choose
   one written policy before touching anything: (a) leave the payload's
   own entry exactly as a normally-loaded driver would appear (service-load
   lab posture), or (b) unlink the payload's module-list entry fully,
   accepting that `PsLoadedModuleList` walkers, module-enumeration APIs,
   and unwind/symbol lookups will not find it — which also means your
   own crash dumps lose your frames. Document the choice in
   `docs/ENVIRONMENT.md`; never unlink the *helper's* already-unloaded
   entry halfway (remove its list links completely or leave the record
   for `MmUnloadedDrivers` handling above — it is already out).
5. **PE header wipe (optional, last).** Only after step 0 cached every
   pointer/offset the payload needs from its own image: zero the header
   page fields that fingerprint the image (DOS/NT headers) in kernel VA.
   If any later code path re-reads its own headers (relocation fixups,
   export walks, unwind registration), the wipe breaks it — that is why
   it is last and optional, and why step 0 is a gate, not advice.
6. **Verify by dump, then go quiet.** Run the § harness dumps; confirm
   no helper name/timestamp in PiDDB or unloaded slots, module policy
   consistent with the written choice, and ping still green. No retries
   in a loop: a cleaner that keeps re-running is a cleaner that is
   racing a scanner and losing loudly.

Matching discipline summary: name + timestamp together, per-structure
layout from the PDB-derived pack, count/list invariants restored after
every mutation, lock order copied from the OS path for that structure.

### Worked Example 1 — `PerformCleanup()` skeleton with per-structure stubs

```cpp
// kernel/src/cleaner/cleaner.cpp — called ONCE, after ping gate passes.
#include <ntifs.h>

struct HelperFacts {           // recorded at load time (playbook step 1)
    wchar_t  name[64];         // as the OS stored it (e.g. helper .sys name)
    uint32_t timeDateStamp;    // from the helper image header at load
    uint64_t unloadTime;       // filled by MmUnloadedDrivers slot when found
};
static HelperFacts g_helper = {};

NTSTATUS PerformCleanup() {
    // Per-build resolve pack; any nullptr here aborts cleaning, not the driver.
    auto* pid   = ResolvePiDDB();            // { cacheHead, lock } for this build
    auto* unl   = ResolveMmUnloaded();       // { array, count } for this build
    if (!pid || !unl) return STATUS_NOT_FOUND;

    NTSTATUS st = STATUS_SUCCESS;
    st |= CleanPiDDB(pid, g_helper);         // lock -> unlink -> release -> free?
    st |= CleanMmUnloaded(unl, g_helper);    // clear/compact, keep count sane
    ApplyModulePolicy();                     // all-in or all-out, per ENVIRONMENT.md
    // PE header wipe comes last and only if requested in the build config:
    // WipeOwnPeHeader();                    // after every pointer is cached
    return st;
}

static NTSTATUS CleanPiDDB(PiDDBInfo* pid, const HelperFacts& h) {
    // Ownership per layout: unlink under the insert path's lock; entries
    // the cache allocated are freed only after the lock is dropped.
    PiDDBEntry* victim = nullptr;
    AcquireCacheLock(pid->lock);
    for (auto* e = FirstEntry(pid); e; e = NextEntry(e)) {
        if (NameEquals(e, h.name) && e->timeDateStamp == h.timeDateStamp) {
            UnlinkEntry(e); victim = e; break;   // one match only; else fail closed
        }
    }
    ReleaseCacheLock(pid->lock);
    if (victim) FreePiDDBEntryIfOwned(victim);
    return victim ? STATUS_SUCCESS : STATUS_NOT_FOUND;
}

static NTSTATUS CleanMmUnloaded(MmUnloadedInfo* u, const HelperFacts& h) {
    for (ULONG i = 0; i < *u->count; ++i) {
        auto* slot = &u->array[i];
        if (slot->timeDateStamp == h.timeDateStamp && NameEquals(slot, h.name)) {
            RtlZeroMemory(slot, sizeof(*slot));  // name AND timestamp, per body note
            return STATUS_SUCCESS;
        }
    }
    return STATUS_NOT_FOUND;
}
```

`ResolvePiDDB`/`ResolveMmUnloaded`/entry accessors come from the
per-build pack derived from the PDB (offsets are `FILL:` values obtained
from `dt` on the exact build — never borrowed from another release's
loader). The skeleton's value is the order and the failure contract:
missing resolve or missing entry returns a code, driver keeps running,
nothing half-unlinked.

### Worked Example 2 — verification dump (before/after, lab)

```cpp
// Lab-only test command (compiled out of release): print the three views.
// Run BEFORE PerformCleanup(), then after, and diff the two logs.
void DumpCleanerState(const char* phase) {
    DbgPrint("[cleaner:%s] PiDDB entries matching helper: ", phase);
    int n = 0; WalkPiDDB([&](const PiDDBEntry* e) {
        if (NameEquals(e, g_helper.name)) { ++n;
            DbgPrint(" stamp=%08X", e->timeDateStamp); } });
    DbgPrint("%d\n", n);

    DbgPrint("[cleaner:%s] MmUnloaded slots matching helper: ", phase);
    n = 0; WalkMmUnloaded([&](const auto* s) {
        if (s->timeDateStamp == g_helper.timeDateStamp) ++n; });
    DbgPrint("%d\nSecond module-list policy: %s\n", n,
             ModulePolicyIsAllOut() ? "all-out (payload unlinked)"
                                    : "all-in (payload listed normally)");
}
// Expected: before = PiDDB 1, Unloaded 1. After = 0 / 0, ping still 1.
```

WinDbg cross-check on the same session:

```
kd> !dimension ...        (your lab reader's output is the primary artifact)
kd> lm t <helper>         ; module-by-name lookup for the helper: expect "no match" after unload+clean
kd> !object \Driver\<helper>   ; device/driver object still present => helper still loaded: unload it first
```

If `lm` still resolves the helper, the helper was never actually
unloaded — cleaning records of a live driver is not a state the OS
supports. Unload first, clean second, verify third.

### Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Helper name gone, timestamp still present everywhere | Name-only wipe; PiDDB/unloaded entries matched on filename string | Match and clear name + `timeDateStamp` together (body's expanded note); re-dump to confirm both fields |
| Deadlock hang right at cleanup | Lock acquired in the wrong order vs an inserting system thread, or freed under lock a waiter holds | Copy the OS insert path's lock order from the PDB-derived notes; unlink under lock, free after release |
| Bugcheck shortly after unlink | Freed an entry the cache still references from a bucket chain, or corrupted list links (`Flink`/`Blink` mismatch) | Unlink means fixing both neighbours and any bucket head pointing at the entry; walk the full list in lab dumps before shipping |
| `MmUnloadedDrivers` count off by one / garbage slots | Compaction without count fixup, or partial zero of a record | Either clear-in-place fully or compact+decrement; dump count and last slot after every run |
| Cleaner "worked" but scanner still flags the helper | Scanner reads a structure you did not clean (module list, object directory, ETW load events, pool tags) | Re-run the surface inventory (`ac-surface-map`); the body's limit applies: this is not a full hide |
| Half-hidden payload: `lm` misses it, dumps reference it | Mixed module policy — payload unlinked but its DriverObject/threads still enumerate | Pick all-in or all-out per playbook step 4 and document it; consistency is the feature |
| Header wipe breaks payload days later | Payload re-read its own PE headers (export walk, exception registration) | Header wipe is last+optional; if the payload needs headers resident, config it off — cached pointers are the precondition, not a hope |
| Writes to target structures fail on this machine | HVCI/Code Integrity policy blocks the writes | Report the machine state; there is no retry-loop fix. Change load posture upstream |
| Entry not found, everything else fine | Helper already cleaned by a previous run, or never inserted (loaded before the cache existed in this boot) | `STATUS_NOT_FOUND` is a clean outcome, not an error to retry-loop on; idempotence is required since cleanup runs once per map |

### Verification harness / checklist

1. Before-dump captured: helper present in PiDDB and `MmUnloadedDrivers`
   with its recorded name + timestamp (proves the match key is real).
2. Payload live gate: ping ×100, R/W smoke, all patterns resolved and
   cached — before `PerformCleanup()` is invoked (playbook step 0).
3. Post-cleanup dump: 0 matching entries in both structures; count and
   list invariants intact (walk both structures to their ends in the
   debugger without faulting).
4. Module policy check: list walk agrees with the documented choice;
   no dangling neighbour links (a partial unlink faults the next walk).
5. Functionality after cleanup: ping + one R/W pattern read + one
   `CMD_MODULE_BASE` resolve all succeed (cleaning broke nothing live).
6. Load/unload cycle ×3 on the lab VM: each cycle's before/after dumps
   identical in shape; second cleanup of an already-clean state returns
   not-found cleanly (idempotent).
7. Stress: deliberately trigger unrelated driver loads/unloads after
   cleanup (lab) and re-walk both structures — neighbours uncorrupted.
8. Timing check: AC scanner cadence from surface notes vs cleanup
   instant; document the race honestly (body limit), do not claim a
   permanent window.
9. Release sweep: lab dump command compiled out; no debug prints; the
   per-build layout pack is the only place offsets live.

### Limits and failure modes

- Races with AC scanners are structural: the OS re-inserts records on
  future loads, and a scanner that reads PiDDB before cleanup (or on a
  timer shorter than your map-to-clean window) already has the name.
  Minimise the window; do not claim it is zero.
- HVCI/Code Integrity can refuse the writes outright. A cleaner that
  cannot write is a report, not a retry loop.
- Name-only cleanup leaves the unique timestamp as a forensic key (body
  warning). Conversely timestamp-only cleanup that leaves the name is
  equally incomplete; the pair is the unit of removal.
- Module-list policy is a trade, not a free win: all-out hides the
  payload from enumerators and from your own crash analysis; all-in is
  honest but visible. Half-measures combine both costs.
- ETW driver-load events, object-directory entries while the helper is
  loaded, pool allocations, and on-disk artifacts (`.sys` file, service
  keys from sloppy loaders) are outside these three structures. The
  `byovd-loader` skill owns unload/litter discipline for the helper;
  this cleaner owns cache records.
- Unlinking under the wrong lock, or freeing cache-owned entries under
  the wrong rules for a given layout, corrupts kernel lists that the
  next driver load will traverse. Every layout change per Windows build
  is a re-derivation event, not a recompile.

### Combine matrix

| Need | Combine with | Order / gate |
|---|---|---|
| Helper exists to be cleaned | `byovd-loader` | Map payload, unload helper, then `PerformCleanup()` once |
| Whole bring-up order | `kernel-cheat-pipeline` | Cleaner is slice after bridge+R/W smoke passes |
| Structures the cleaner uses | `ring0-kernel-cheat` lock/IRQL posture | Lock order copied from OS paths; lab dumps via WinDbg |
| Name/timestamp also in other records | `driver_stealth_mechanisms` | Header wipe + PE evasion layers only after cleaner verifies |
| Scanner timing / what the AC reads | `ac-surface-map`, `kernel-ac-study` | Measure cadence before claiming a clean window |
| Stack frames surviving module all-out | `return-address-spoof` | Spoofing matters more when the module is unlisted; neither replaces the other |
| Payload visible via callbacks regardless | `callback-stripper` | Separate surface; cleaning caches does not touch notify lists |
| Escalation when dumps are watched | `ept-stealth-hooks`, `uefi-hypervisor-bridge` | HV view of the structures is a different mechanism entirely |
