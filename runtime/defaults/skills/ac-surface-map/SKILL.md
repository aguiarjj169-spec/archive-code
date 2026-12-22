---
id: ac-surface-map
name: ac-surface-map
description: Anti-cheat surface mapping for EAC/BE/VAC and custom kernel ACs. Trigger on EAC, BattlEye, VAC, AC surface, detection vector.
---

# AC Surface Map

## Goal
Enumerate AC surfaces before design.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Usermode/kernel/HV/network inventory with evidence.

## Verification
Table of surfaces→mitigations.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
No folklore.

## Combine with
`kernel-ac-study`, `game-security-layer`.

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


## Mature expansion — ac-surface-map

### Prerequisites and environment matrix

This skill produces evidence, not mitigations. Its
prerequisites are therefore about measurement hygiene: a
surface table built from folklore is worse than none, because
every downstream skill (`hypervisor-ring-minus1`,
`ept-stealth-hooks`, `hwid-spoof-kernel`, the kernel pipeline)
will trust it.

| Prerequisite | Concrete form | Record |
|---|---|---|
| Named target build | AC name + module versions + game/launcher build + date | Inventory header (see below) |
| Clean-room baseline | Same machine/VM before the cheat exists: modules, drivers, services, callbacks as shipped | Baseline capture hash/timestamp |
| Instrumentation set ready | ProcMon, ETW (where providers exist), WinObj-class object views, module/driver enumeration, API observation on the AC process | Tool + version list |
| Windows environment matrix filled | Build, Secure Boot, HVCI, Hyper-V, test-signing from the base body | `SYSTEMINFO`/bcdedit snapshot |
| Kernel surface enumerators | Loaded drivers, notify routines, object callbacks, minifilter list — enumerable read-only in the lab | Script output archived with the capture |
| Network observation point | DNS/TLS endpoints the AC/launcher contacts at launch and in-game, from the lab network log | Endpoint list with timestamps |
| Server-observable vs local-only labeling rule | Every surface gets a "where is it enforced" column before any mitigation discussion | Template header, not per-row invention |
| Reproducibility: same capture script, second run | One run is an anecdote; the harness requires a repeat | Run-2 diff = empty |

Extended environment matrix for this skill (append to base):

| Item | Value | How read |
|---|---|---|
| AC usermode modules (name, path, version, signature) | | Module enumeration of game + AC processes |
| AC kernel drivers (service name, file, signer) | | `driverquery /v`, service registry |
| Boot-start drivers / early-launch components | | Service `Start` values, ELAM presence |
| Notify/object/minifilter registrations observed | | Enumeration scripts (read-only) |
| Handle-access behavior (open attempts on game process) | observed/obstruction result | ProcMon / handle enumeration diff |
| Integrity mechanisms observed (module hashes read, `.text` reads) | | API/ETW capture + read-pattern log |
| Screenshot/capture mechanisms | | Capture-API observation, overlay interactions |
| Input mechanisms | | Raw-input/HID observation points |
| Network telemetry timing (launch vs periodic vs match-end) | | Lab network log aligned to process timeline |

### Reference repositories — how to read them

The base body references the kernel/hypervisor skill family;
for surface mapping they are read as *what a defender must
assume the attacker has*, i.e. as the attacker's known toolkit:

- **tandasat/HyperPlatform**, **wbenny/hvpp** — read the exit
  handling and EPT code as the defender: what a Type-2
  hypervisor changes observably (exit rates, CPUID behavior,
  TLB/timing deltas) goes into the hypervisor row of the
  surface table with the enumerator named.
- **tandasat/barevisor**, **memN0ps/illusion-rs**,
  **tandasat/MiniVisorPkg** — read for the UEFI-epoch rows:
  measured-boot/TPM changes, pre-OS virtualization signals,
  and why "the driver loaded late" is a different surface
  than "the hypervisor was there from reset."
- **memN0ps/matrix-rs** and **Bareflank/hypervisor** — for the
  Rust/modular variants of the same observable set; surface
  rows describe behavior, not implementation language.
- **microsoft/windows-drivers-rs**,
  **apriorit/wdm-driver-example-rs**,
  **build-cpp/wdk_template** — read for what a *normal* signed
  driver footprint looks like (service, device object, loaded
  module entries), because the map's driver row is judged
  against that baseline: PiDDB, `MmUnloadedDrivers`,
  DriverObject linkage are the enumerators, inventoried
  read-only here and owned by the cleaner skills elsewhere.
- **Intel SDM Vol. 3 / AMD APM** — for the hardware rows:
  VMX/SVM presence leaves, EPT/NPT behaviors, timing sources
  (`RDTSC`, CPUID serialization) an enumerator can use.
  Kernel AC stackwalk behavior (NMI/APC/DPC) is mapped from
  observed registrations and documented Windows callback
  semantics (`PsSetCreateProcessNotifyRoutine[Ex]`,
  `ObRegisterCallbacks`, `CmRegisterCallbackEx`, FltMgr
  minifilters), not from repository claims.

No upstream repository documents a specific commercial AC's
checks. Rows for EAC/BattlEye/VAC/custom ACs come from the
lab inventory procedure below, dated and versioned — that is
the "no folklore" rule from the base body, operationalized.

### Implementation playbook

Derived from the base `Procedure`: usermode/kernel/HV/network
inventory with evidence. Output is a table: surface →
enumerator (who can observe it) → evidence (capture ref) →
owner skill → mitigation status (covered / partial /
uncovered / not-applicable, with the mechanism named).

1. **Header before rows.** Title, AC name + module versions,
   game/launcher build, Windows build, date, machine/VM id,
   capture-tool versions, operator. A table without this
   header is discarded unread.
2. **Baseline capture (no cheat present).** Run the inventory
   script; archive output. Every later diff is against this.
3. **Module and driver inventory.** Enumerate game-process
   modules, AC usermode services/processes, kernel drivers
   (`driverquery /v` + service registry + loaded-module
   enumeration from a read-only lab view), boot-start/ELAM
   components, signer chains. Record file hashes. This is
   the static surface: what is present, who signed it, when
   it loads relative to the game.
4. **Callback and registration inventory (read-only).** For
   each mechanism, record present/absent and the registering
   module where enumerable:
   - Process/thread/image notify (`PsSetCreateProcessNotifyRoutineEx`)
   - Object callbacks (`ObRegisterCallbacks` — handle stripping)
   - Registry callbacks (`CmRegisterCallbackEx`)
   - Minifilters (FltMgr altitude list)
   - Minifilter/driver load events, WFP callouts for network
   Enumeration method and its limits go in the evidence
   column; a mechanism that cannot be enumerated from the lab
   is marked "enumerator-limited," not "absent."
5. **Handle and memory-access probes (observe, don't attack).**
   From a separate lab process, attempt the access classes a
   cheat would need (VM read/write to the game, handle open
   with common rights masks) and record which succeed, which
   are stripped, and what the AC process does in response
   (log lines, termination, delayed ban markers in the lab
   account's state). The *observation* is the surface data.
6. **Integrity surface.** Capture reads of game `.text`/module
   images (ProcMon/ETW read patterns, page-fault patterns),
   code-signing checks, driver-volume scans. Record timing:
   launch-only, periodic, on-demand. This row decides
   whether EPT split-view hooks (`ept-stealth-hooks`) or
   external-only designs are even candidates.
7. **Stackwalk / kernel-telemetry surface.** Document from
   observed registrations + Windows semantics: NMI/APC/DPC
   walks see driver stacks; return-address and frame anomalies
   are the observable. The mitigation owner is
   `return-address-spoof`/`kernel-ac-study`; this skill only
   records that the surface exists and which driver frames
   were present during capture.
8. **Hypervisor-presence surface.** CPUID leaves
   (`0x40000000` range), timing deltas around CPUID/`RDTSC`,
   MSR behavior under interception, EPT/NPT artifacts. Test
   with a Type-2 lab hypervisor present and absent; diff the
   enumerator outputs. Rows name the enumerator, never
   "hypervisor detected: yes/no" without method.
9. **HWID surface.** Run the query inventory method from
   `hwid-spoof-kernel` step 1 against the AC/launcher:
   identifiers, layers, formats, timing (launch vs periodic),
   and which are server-bound. Output rows here; spoof
   mechanics live in that skill.
10. **Screenshot / overlay / input surface.** Observe
    capture-API use against the game window, overlay-window
    enumeration, input-device/raw-input interception points.
    Record exclusive-fullscreen behavior separately — it
    changes which capture paths exist.
11. **Network and server surface.** Lab network log: endpoints,
    timing aligned to launch/match/teardown, payload sizes
    (not content invention). Mark every server-enforced row
    explicitly: local mitigations do not reach server-side
    statistics, replay review, or account actions. This
    column exists to kill "undetectable" claims at review.
12. **Emit the table and assign owners.** Each row →
    owning skill (`kernel-cheat-pipeline`,
    `hypervisor-ring-minus1`, `ept-stealth-hooks`,
    `callback-stripper`, `physical-memory-rw`,
    `hwid-spoof-kernel`, `driver-trace-cleaner`, …) →
    status with mechanism named. Uncovered rows stay
    uncovered in the shipped document; a row promoted to
    "covered" requires re-capture evidence, not a commit.

### Worked example 1 — Kernel AC: callback + handle-stripping map

Scenario (lab): custom kernel AC + game. Inventory finds a
boot-start driver, object callbacks present (enumerated image
notify + object callback registrations attributed to the AC
driver), and a periodic `.text` read pattern from the AC
usermode process.

Capture commands/sketch (read-only, archived with the header):

```powershell
driverquery /v /fo csv | Export-Csv drivers.csv
Get-CimInstance Win32_SystemDriver | Select Name,State,StartMode,PathName
# callback registrations: enumerated from the lab driver-view script
# (read-only enumeration of Ps/Ob/Cm lists), output archived as callbacks.txt
# handle probe: lab prober attempts OpenProcess(rights) classes
.\probe.exe openprocess --rights 0x001F0FFF --pid $gamePid
.\probe.exe openprocess --rights 0x1000     --pid $gamePid   # QUERY_LIMITED only
```

Resulting table excerpt:

| Surface | Enumerator | Evidence | Owner skill | Status |
|---|---|---|---|---|
| Object callbacks strip VM rights | AC kernel driver | `callbacks.txt` + probe: full-rights open fails, limited succeeds | `object-handle-surgery` / `callback-stripper` (adjunct) | Mitigation designed; reprobe pending |
| Image/process notify sees load events | AC kernel driver | Registration attributed in capture | `kernel-cheat-pipeline` (load-path choice) | Covered by load-path decision, evidence: rerun capture |
| Periodic `.text` reads by AC usermode | AC usermode process | ProcMon read pattern, 60 s period | `ept-stealth-hooks` if HV route; else external-only | Route decision recorded: external read-only until HV map exists |
| Stackwalk sees bridge driver frames | AC kernel (NMI/APC/DPC) | Driver present during capture; frames visible in lab walk | `return-address-spoof`, `kernel-ac-study` | Partial — gadget path unproven on this build |

The discipline on display: every "covered" cites a capture,
and handle-stripping is a reprobe-pending row rather than a
claim copied from another title's notes.

### Worked example 2 — EAC/BattlEye-class title: HV + HWID + server rows on one page

Scenario (lab): kernel AC title where the inventory shows
launch-time HWID collection (disk serial via storage IOCTL,
SMBIOS UUID via firmware table, NIC via adapters API), a
timing-sensitive integrity check, and server-side match
telemetry (endpoints/timing from the network log; content
not analyzed).

```text
Header: GameBuild <x>, AC modules <versions>, Win11 <build>,
        SecureBoot on, HVCI off, Hyper-V off, captured <date>.

| Surface            | Enumerator              | Evidence ref        | Owner                    | Status |
|--------------------|-------------------------|---------------------|--------------------------|--------|
| CPUID HV leaves    | AC usermode/kernel      | leaf-scan probe diff | hypervisor-ring-minus1   | Partial: leaf filter designed, timing row below open |
| CPUID/RDTSC timing | AC kernel timing checks | timing probe +/- HV  | hypervisor-ring-minus1   | Uncovered: delta measured, no honest fix claimed |
| Disk serial query  | AC collector (IOCTL)    | API capture log      | hwid-spoof-kernel        | Covered by filter design; harness diff required |
| SMBIOS UUID query  | AC collector (fw table) | API capture log      | hwid-spoof-kernel        | Covered same way; consistency set applies |
| TPM/attestation    | Server policy           | SecureBoot/TPM rows  | secure-boot-tpm-surface  | Not spoofable here; recorded as residual |
| Match telemetry    | Server stats/replay     | network timing log   | (none — server-side)     | Uncovered by construction; named in every claim |
```

The reusable output is the shape, not the rows: enumerator +
evidence + owner + honest status, with timing and server rows
left uncovered on purpose. A design review reads this page
before it reads any code.

### Troubleshooting table

| Symptom | Cause | Fix |
|---|---|---|
| Table claims a surface "absent" that a later capture finds | Absence inferred from a failed enumeration | Mark enumerator-limited; fix the enumerator, rerun baseline |
| Two captures disagree on modules/drivers | AC updates between runs, or capture raced launch phases | Pin versions in header; capture at defined phases (pre-launch, in-menu, in-match) |
| Handle probe hangs or crashes the lab game | Probe performed access the AC punishes during live play | Probe in the lab account only, minimal classes first, timeouts everywhere; record the reaction as data |
| Callback inventory empty on a title known to register notify routines | Enumeration requires the right privilege/view or the list semantics changed on this build | Use a second method (ETW provider events for load notifications); record method limits |
| HWID rows list identifiers the AC never queries | Copied from another title's inventory | Re-run step 9 capture on *this* build; delete unobserved rows |
| "Covered" rows with no evidence ref | Mitigation exists in another project, not measured here | Downgrade to partial/uncovered until reprobe evidence exists |
| Network rows claim payload semantics | Size/timing log over-read as content | Rows record endpoints + timing only; content claims need their own lab basis |
| Table reused across a game patch unchanged | Header/version discipline skipped | Patch = new header + new baseline capture; old table archived, not edited |

### Verification harness / checklist

```text
[ ] Header complete: builds, versions, date, machine, tools
[ ] Baseline (clean) capture archived before any cheat artifact loads
[ ] Run-2 repeat capture diffs empty (same build, same phases)
[ ] Modules/drivers: hashes + signers + start modes recorded
[ ] Callbacks: Ps/Ob/Cm/minifilter rows present-or-limited with method named
[ ] Handle probe: rights classes tested read-only in lab, reactions recorded
[ ] Integrity: read patterns + timing recorded
[ ] HV row: leaf + timing probes run with/without lab hypervisor
[ ] HWID rows: identifier->layer->format from capture, non-scope rows explicit
[ ] Capture/overlay/input rows with full-screen mode noted
[ ] Network/server rows: endpoints+timing, server-enforced column filled
[ ] Every row: enumerator + evidence + owner skill + honest status
[ ] No "undetectable" text anywhere without AC+version+date attached
```

```powershell
# inventory runner sketch (read-only; archived per run)
$stamp = Get-Date -Format yyyyMMdd-HHmm
New-Item -ItemType Directory -Force "capture\$stamp" | Out-Null
driverquery /v /fo csv | Out-File "capture\$stamp\drivers.csv"
Get-CimInstance Win32_SystemDriver |
  Select Name,State,StartMode,PathName |
  Export-Csv "capture\$stamp\services.csv" -NoTypeInformation
Get-Process | Select Id,ProcessName,Path |
  Export-Csv "capture\$stamp\processes.csv" -NoTypeInformation
bcdedit /enum | Out-File "capture\$stamp\bcdedit.txt"
"confirm-securebootuefi=$(Confirm-SecureBootUEFI)"
```

### Limits and failure modes

- **"No folklore" is the limit and the method.** Anything not
  observed on the named build is a hypothesis row, labeled as
  such. The base body's anti-pattern — claiming coverage
  without naming the surface considered — is enforced by the
  evidence column, not by reviewer vigilance.
- **Enumeration limits create false negatives.** Some
  registrations are not enumerable without cooperation from
  the OS structures involved. Those rows say
  "enumerator-limited," which downstream skills must treat as
  *unknown*, never as *absent*.
- **Server-side enforcement is unreachable.** Statistics,
  replay review, delayed bans, and account actions are
  enforced where local code cannot follow. Every local
  mitigation claim inherits this ceiling; the table's
  server column is where it is stated, per title.
- **ACs update silently.** Module versions in the header are
  the table's expiry date. A surface map older than the
  current AC build is archaeology, labeled with its date.
- **Lab-account probes have blast radius.** Handle/integrity
  probes against a live AC can burn the lab account and, in
  the worst case, the machine's HWID reputation with the
  publisher. Probe discipline (lab accounts, timeouts,
  minimal classes) is part of the method, not caution theater.
- **This skill grants no mitigations.** It assigns owners.
  A completed map with every row "uncovered" is a correct
  output for a title not yet engineered against; promoting
  rows requires the owner skills' harnesses, cited as
  evidence.

### Combine matrix

| Need | Combine with | Handoff artifact |
|---|---|---|
| Why rows exist at all (layered model) | `game-security-layer` | Layer frame for the inventory phases |
| Kernel callback/stackwalk row depth | `kernel-ac-study` | Callback + stackwalk enumerators and evidence forms |
| HV-presence rows (leaves, timing, EPT) | `hypervisor-ring-minus1`, `vmx-vmcs-control`, `ept-stealth-hooks` | Probe diffs with/without lab hypervisor |
| Handle/object row | `object-handle-surgery`, `callback-stripper` | Probe results become their design input |
| HWID rows | `hwid-spoof-kernel`, `secure-boot-tpm-surface` | Identifier→layer table; TPM non-scope rows |
| Driver footprint rows (PiDDB, unloaded, linkage) | `driver-trace-cleaner`, `driver_stealth_mechanisms` | Baseline driver artifacts inventoried here, cleaned there |
| The pipeline those mitigations assemble into | `kernel-cheat-pipeline` | Status column is its design input checklist |
