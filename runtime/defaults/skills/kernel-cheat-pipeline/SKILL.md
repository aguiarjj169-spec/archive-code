---
id: kernel-cheat-pipeline
name: kernel-cheat-pipeline
description: Full production external kernel-mode cheat pipeline for multiplayer games under EAC/BE. Covers PTE-hooked dxgkrnl communication, physical CR3 page-walk R/W, return-address spoofing via ntoskrnl gadgets, PiDDB MmUnloadedDrivers DriverObject cleaning, IL2CPP decryption GC-handle resolution, entity iteration, WorldToScreen ESP, DirectX11 ImGui overlay. Trigger on rust cheat, kernel driver, PTE hook, physical memory, CR3, EAC bypass, IL2CPP, GameAssembly, ESP overlay, driver_comm, kdmapper.
---

# Kernel Cheat Pipeline — Production External Stack

## Goal
Ship a **coherent** kernel + usermode external cheat for Windows 10/11 titles protected primarily by usermode anti-cheat, with optional escalation notes when kernel AC is present. Prefer compile-ready layout over blog fragments.


## Reference repositories and pages (read before inventing structure)
- Microsoft WDK / kernel development docs (DriverEntry, IOCTL, KMDF/WDM)
- microsoft/windows-drivers-rs — official Rust WDM/KMDF crates (wdk-sys, wdk-build)
- apriorit/wdm-driver-example-rs — minimal Rust WDM template (entry, unload, INF)
- build-cpp/wdk_template — CMake + WDK C++ driver template
- kdmapper-style manual map loaders (public research; adapt, do not paste blindly)
- ntoskrnl pattern databases / PDB symbols for the exact Windows build under test
- Open educational kernel AC samples (e.g. donnaskiez/ac-style projects) for surface study only


## Hypervisor reference repositories
- tandasat/barevisor — minimal Rust HV core shared by UEFI (.efi) and Windows (.sys), Intel + AMD
- memN0ps/illusion-rs — UEFI Type-1 style Blue Pill, VT-x, EPT, MTRR
- tandasat/MiniVisorPkg — EDK2 UEFI HV intercepting Windows boot
- wbenny/hvpp — modern C++ Type-2 HV, 2MB pages, high-IRQL memory manager, EPT hook examples
- tandasat/HyperPlatform — classic Type-2 research platform
- memN0ps/matrix-rs — Rust Type-2 Blue Pill, table isolation, MTRR
- Bareflank/hypervisor — modular HV SDK (UEFI + Windows), MicroV-related designs
- Intel SDM (VMX, EPT, VMCS fields) / AMD APM (SVM, NPT, VMCB)


## Architecture overview
```
Usermode client (C++/Rust)
  └─ DriverComm (shared REQUEST_DATA + magic)
       └─ win32u / composition path → PTE-hooked dxgkrnl handler
            └─ Kernel driver (manual-mapped preferred)
                 ├─ Physical R/W via CR3 walk
                 ├─ Module base resolve
                 ├─ Optional alloc/protect helpers
                 └─ Stealth: cleaner + return spoof
Usermode game logic
  ├─ IL2CPP decrypt / native offsets
  ├─ Entity iteration + WorldToScreen
  └─ DX11/12 ImGui overlay
```

## Shared protocol (normative)
Define a single header consumed by both sides:

```cpp
// shared.h — illustrative layout; keep ABI stable
static const unsigned int ARCHIVE_MAGIC = 0x44524B4E; // 'DRKN' example

enum DriverCommand : unsigned int {
  CMD_PING = 1,
  CMD_READ = 2,
  CMD_WRITE = 3,
  CMD_MODULE_BASE = 4,
  CMD_READ64 = 5,
  CMD_WRITE64 = 6,
  // lab-only verify ops must be compiled out of release
};

struct RequestData {
  unsigned int magic;
  unsigned int command;
  unsigned long long pid;
  unsigned long long address;
  unsigned long long buffer; // usermode VA in caller process OR kernel temp depending on design
  unsigned long long size;
  unsigned long long result;
  wchar_t module_name[64];
};
```

Rules:
- Reject `magic != ARCHIVE_MAGIC` with pass-through on the hooked path so legitimate callers keep working.
- Cap `size` hard (e.g. ≤ 0x1000 per request or explicit multi-page loop with quota).
- Never trust usermode-supplied kernel addresses.

## Kernel bring-up order (mandatory)
1. **Resolve** ntos helpers / patterns for this exact Windows build (PTE helper, EPROCESS fields, unloaded list).
2. **Install PTE hook** on chosen dxgkrnl export (see `pte-hook-engine`).
3. **Ping** from usermode probe until stable.
4. **Physical R/W smoke** against a known usermode buffer (`physical-memory-rw`).
5. **Stealth cleaners** after map (`driver-trace-cleaner` / `driver_stealth_mechanisms`).
6. Only then attach game-specific offset DB and ESP.

## Manual-map vs service driver
- Contested titles: prefer manual-map via BYOVD research path (`byovd-loader`), then immediate unload of the vulnerable helper.
- Lab: service-loaded `.sys` with test-signing is acceptable for iteration speed.
- Never leave intermediate drivers resident “because debugging is easier”.

## Usermode client modules
| Module | Responsibility |
|--------|----------------|
| `comm` | fill RequestData, invoke bridge, interpret result codes |
| `offsets` | per-game-build constants; fail if version mismatch |
| `decrypt` | IL2CPP or native pointer decode |
| `entities` | iterate actors; team/dead filters |
| `render` | DX + ImGui; click-through; optional capture exclusion |
| `aim` | optional; only after ESP stable |

## ESP path
1. Ping driver.
2. Resolve local player + camera.
3. Decrypt pointers if Unity IL2CPP (`il2cpp-decrypt-gc`).
4. Iterate entities; WorldToScreen; discard behind-camera / NaN.
5. Draw; rate-limit text.

## Aim path (optional)
Use `silent-aim-engine` rules: clamp angles, avoid NaN, rate-limit target switches, respect title cmd structure.

## Stealth bundle
- `return-address-spoof` on stack-sampled edges
- `driver-trace-cleaner` for PiDDB / unloaded
- Optional `callback-stripper` only with evidence that notify routines matter for this title
- Optional HWID layer is separate (`hwid-spoof-kernel`) and does not replace server-side bans

## Hypervisor escalation (when usermode+kernel hooks are insufficient)
If guest-visible integrity or kernel AC requires it, escalate using HV skills:
- Type-2: `hvpp-patterns`, `hyperplatform-patterns`, `matrix-rs-patterns`
- Early load: `barevisor-patterns`, `illusion-rs-patterns`, `minivisorpkg-patterns`
- Stealth pages: `ept-stealth-hooks`
- Bridge: `uefi-hypervisor-bridge`

## Secure Boot / CI / TPM awareness
Cheats that assume “just load unsigned .sys” fail on many field machines. Record:
- Secure Boot on/off
- HVCI / Memory Integrity on/off
- Hyper-V / VBS presence
- Whether test-signing is enabled (lab only)

TPM/Secure Boot spoofing is **not** a casual checkbox — see `secure-boot-tpm-surface` and `driver-signature-surface` skills. Prefer designs that work within measured constraints or EFI-early HV load rather than fake PCR theatre.

## Ship checklist
- [ ] shared header identical both sides
- [ ] PTE install + teardown paths tested
- [ ] physical R/W tested under Driver Verifier basic settings in lab
- [ ] cleaner verified on PiDDB/unloaded dumps
- [ ] offsets versioned per game build
- [ ] no lab-only IOCTLs in release
- [ ] README states Windows builds + HVCI assumptions

## Agent contract
When selected, implement **vertical slices** (comm first, then R/W, then ESP) with full files. Do not invent offsets; require a version table or measurement plan.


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



## Expansion v2 — Pipeline integration manual

### Prerequisites and environment matrix

This pipeline is the integration contract for the sibling engines. It is not
safe to start game logic until every row below is filled from measurement,
not copied from another machine:

| Item | How to obtain it | Why this pipeline cares |
|---|---|---|
| Windows build (`winver`, `ntoskrnl` timestamp) | Lab VM snapshot info; `signatures/<build>.json` header | One `MiGetPteAddress`, EPROCESS layout, and PiDDB layout per build |
| Secure Boot / HVCI / VBS state | `msinfo32`; ENVIRONMENT.md row | Determines manual-map vs lab service load, trampoline executability |
| Test-signing | Lab only; never a field assumption | Service-loaded `.sys` iteration speed vs contested-title manual map |
| Game build / changelist | Game binary timestamp + module sizes | Offsets table key; a mismatched entry must fail closed |
| IL2CPP vs native | Presence of `GameAssembly.dll` and metadata the title ships | Selects `il2cpp-decrypt-gc` path or native pointer chains |
| AC name + observed modules | `ac-surface-map` inventory, dated | Decides whether kernel AC considerations or HV escalation apply at all |
| Display mode | Borderless vs exclusive fullscreen; DPI scale | Overlay window strategy; exclusive mode breaks layered windows |
| DX version | Title's swapchain version | DX11 overlay code does not substitute for a DX12 target |

Toolchain prerequisites, in bring-up order: a WDK-matched kernel build (C++
via the CMake template named in the body, or Rust via the Microsoft
`windows-drivers-rs` crates), a usermode build that shares the exact
`shared/protocol.h`, WinDbg attached to the lab VM, and a snapshot taken
before any load attempt. If the snapshot cannot be restored, the lab is not
ready for PTE or cleaner work.

### Reference repositories — how to read them

Read these for structure, not for offsets. Every signature, EPROCESS field,
and PiDDB layout in this pipeline must be re-derived per Windows build.

- https://github.com/microsoft/windows-drivers-rs — Read the samples for
  `DriverEntry` packaging and `build.rs`/WDK integration if the payload is
  Rust. Weight: authoritative for Rust WDM/KMDF shape; signing/HVCI rules
  are identical to C++.
- https://github.com/apriorit/wdm-driver-example-rs — Minimal WDM skeleton
  (entry, unload, INF). Weight: use as the driver skeleton before adding
  the PTE bridge, physical R/W, and cleaner subsystems; do not grow game
  logic inside it.
- https://github.com/build-cpp/wdk_template — CMake + WDK C++ flow. Weight:
  preferred when `shared/protocol.h` must be consumed by both a C++ `.sys`
  and a C++ usermode client with one ABI.
- https://github.com/tandasat/barevisor ,
  https://github.com/memN0ps/illusion-rs ,
  https://github.com/tandasat/MiniVisorPkg ,
  https://github.com/wbenny/hvpp ,
  https://github.com/tandasat/HyperPlatform ,
  https://github.com/memN0ps/matrix-rs ,
  https://github.com/Bareflank/hypervisor — Read only when the HV
  escalation section is triggered by measured evidence (integrity checks
  or callbacks that a Ring-0 external cannot answer). Extract the load
  model and EPT discipline; do not import a whole hypervisor for a
  usermode-AC title.
- Microsoft WDK / kernel development docs (DriverEntry, IOCTL, KMDF/WDM,
  IRQL, NTSTATUS) and the Intel SDM (VMX/EPT/VMCS) / AMD APM (SVM/NPT)
  manuals — Canonical for IRQL rules, POOL_TYPE choices, and any EPT
  claims. Where a blog and the SDM disagree, the SDM wins.

### Implementation playbook

Derive the build in vertical slices; each slice must pass its own gate
before the next is enabled. Do not debug ESP and the driver bridge in the
same session.

1. **Freeze the shared protocol.** One `shared/protocol.h` defining
   `ARCHIVE_MAGIC`, `DriverCommand`, and `RequestData` exactly as in the
   body. Kernel and usermode include the same file from the repo. Any
   field reorder is an ABI break: bump nothing silently, rebuild both
   sides, re-run the ping gate.
2. **Kernel skeleton first.** From `apriorit/wdm-driver-example-rs` or
   `build-cpp/wdk_template`, produce a `.sys` whose `DriverEntry` only
   resolves signatures, caches function pointers, and installs the PTE
   hook, plus a `DriverUnload`/teardown that restores the PFN before
   freeing the trampoline. No R/W yet.
3. **Install the PTE bridge (`pte-hook-engine`).** Pattern-resolve
   `MiGetPteAddress` for this build, split any 2MB backing page to 4KB,
   build the trampoline, publish the PTE atomically, `invlpg`, and
   implement magic pass-through: a caller without `ARCHIVE_MAGIC` must
   reach the original dxgkrnl handler with unchanged behaviour.
4. **Ping gate.** `CMD_PING` from the usermode probe, 100 consecutive
   successes, no bugcheck, legitimate composition callers still working.
   Failure here stops the pipeline; do not add R/W.
5. **Physical R/W slice (`physical-memory-rw`).** Wire `CMD_READ`,
   `CMD_WRITE`, `CMD_READ64`, `CMD_WRITE64`, `CMD_MODULE_BASE` onto the
   CR3 walk. Cap `size` per request. Run the known-buffer pattern test
   (Worked Example 1) before attaching any game.
6. **Cleaner slice (`driver-trace-cleaner`).** After manual map only:
   PiDDB unlink, `MmUnloadedDrivers` slot cleanup, then the chosen
   DriverObject/module-list policy, then the optional PE-header wipe
   after all exports/patterns are resolved and cached. Return-spoof
   stubs (`return-address-spoof`) are added only on edges observed in AC
   stack samples.
7. **Game slice.** Versioned offsets table keyed by game build; decrypt
   step (IL2CPP GC handles via `il2cpp-decrypt-gc`, or native chains);
   one static pointer chain validated against a live known read; only
   then entity iteration and WorldToScreen.
8. **Overlay slice.** DX11 (or the title's DX) ImGui overlay, click-through
   when the menu is closed, DPI-aware projection, NaN/behind-camera
   rejection, overlay FPS decoupled from the game tick. Aim (`silent-aim-engine`)
   is last and gated on stable ESP.

### Worked Example 1 — comm + physical R/W smoke slice

Usermode side: fill `RequestData`, invoke the bridge, treat the result
code as data, never as a crash. Kernel side already defined the same
struct; `buffer` is a usermode VA in the caller process per the body.

```cpp
// usermode/comm/comm.cpp — slice 1 gate: ping, then READ64 pattern test
#include "shared/protocol.h"
#include <cstdint>
#include <cstring>
#include <cstdio>

static bool Send(RequestData& rq) {
    rq.magic = ARCHIVE_MAGIC;
    // Bridge invocation is title/pipeline-specific (win32u composition
    // family reaching the PTE-hooked dxgkrnl handler). Wrap that single
    // call here so the rest of the client never sees it.
    return BridgeInvoke(rq); // returns false on timeout / bad result
}

bool PingOk() {
    RequestData rq{}; rq.command = CMD_PING; rq.pid = 0;
    return Send(rq) && rq.result == 1;
}

bool Read64(unsigned long long pid, unsigned long long va, void* out) {
    RequestData rq{};
    rq.command = CMD_READ64; rq.pid = pid; rq.address = va;
    rq.buffer = reinterpret_cast<unsigned long long>(out);
    rq.size = 8;
    return Send(rq) && rq.result == 8;
}
```

Gate procedure: spawn a lab target you own (`notepad.exe` is fine),
allocate a buffer, write `0xDEADBEEFCAFEBABE`, read it through
`CMD_READ64`, require an exact match 100 times, then write
`0x1122334455667788` through `CMD_WRITE64` from kernel and confirm the
target observes it. Only after this does `CMD_MODULE_BASE` for the real
game module get trusted.

### Worked Example 2 — versioned offsets + one-chain validation before ESP

```json
// offsets/rust_<game_build>.json — fail closed on mismatch
{
  "game_build": "<fill from binary timestamp>",
  "gameassembly_rva": null,
  "static_chain": ["GameAssembly+0x<fill>", 0x<fill>, 0x<fill>],
  "note": "null means not yet measured on this build; client must refuse ESP"
}
```

```cpp
// usermode/game/entities.cpp — validate one chain, then iterate
bool ValidateStaticChain(Comm& comm, const Offsets& off, unsigned long long& root) {
    if (!off.GameAssemblyBase) return false;          // version mismatch
    unsigned long long cur = off.GameAssemblyBase + off.StaticRva;
    for (unsigned long long step : off.StaticChain) {
        unsigned long long next = 0;
        if (!comm.Read64(off.Pid, cur + step, &next) || !next) return false;
        cur = next;
    }
    root = cur; return true;                          // now, and only now, iterate
}
```

ESP loop discipline from the body: reject entities with NaN transform
components, reject `w <= 0` in view space before dividing by it, clamp
box coordinates to the swapchain rect, and rate-limit printed entity
counts. If the chain validation fails after a game patch, the correct
fix is re-measurement into the offsets table — never widening the
validator to accept garbage roots.

### Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Ping never succeeds, game/OS unaffected | Magic mismatch, hook not installed, or pattern resolved to the wrong build's helper | Re-check `ARCHIVE_MAGIC` both sides; confirm PTE verify table (virtual = trampoline, old PFN = pristine); re-derive signature for this `winver` |
| Ping ok, `CMD_READ64` returns error | Stale/dead PID, wrong CR3 source, or non-canonical VA | Re-resolve EPROCESS in kernel; mask CR3 to page alignment; reject non-canonical VAs before walking |
| Ping ok, reads return zeros/garbage | Walking the wrong address space (kernel DTB for a user VA) or treating a large-page PDE as a PT pointer | Use DirectoryTableBase for user VAs; honour PS bits at PDPT (1GB) and PD (2MB) levels |
| Bugcheck shortly after load | Large page not split before PFN remap, or trampoline page non-executable under HVCI policy | Split to 4KB and re-read the PTE to confirm; detect/report HVCI executability instead of forcing the write |
| Legitimate app breaks (composition glitch) | Pass-through missing: handler consumed a non-magic caller | On `magic != ARCHIVE_MAGIC`, call the saved original handler; this is a release blocker, not a tuning issue |
| ESP boxes drift with DPI scaling | Overlay not DPI-aware or swapchain size stale | Re-read backbuffer size on resize; scale projection by DPI; re-validate one entity against a known screen point |
| Cleaner runs, next boot still shows helper | Only one structure cleaned, or timestamps left unique in PiDDB | Clean PiDDB + `MmUnloadedDrivers` + chosen module policy as one `PerformCleanup()`; see `driver-trace-cleaner` |
| Everything worked yesterday | Windows cumulative update changed a signature/layout | New `signatures/<build>.json` + offsets re-measure; fail closed until prongs re-validate |

### Verification harness / checklist

Lab harness, in order, each step a hard gate:

1. Snapshot restored; ENVIRONMENT.md filled; WDK/toolchain versions noted.
2. Clean build of kernel + usermode from one shared header; hash both
   binaries into the sign-off note.
3. `CMD_PING` × 100 consecutive, plus a no-magic legitimate composition
   call at least once between pings.
4. Known-buffer R/W pattern test from Worked Example 1, including a
   cross-page range and a deliberate bad-PID request expecting an error
   code, not a bugcheck.
5. Cleaner check: lab dump of PiDDB/`MmUnloadedDrivers` shows no mapper
   helper name while ping still succeeds (`driver-trace-cleaner`).
6. Attach game: module-base resolve, one static chain, one entity's
   WorldToScreen spot-checked by hand.
7. Teardown smoke: restore PFN, free trampoline after quiesce, unload,
   5 minutes idle — no bugcheck, no hung device close.
8. Release sweep: no lab-only commands, no debug prints, README states
   Windows builds + HVCI/Secure Boot assumptions. Any unchecked box
   keeps the build in lab.

### Limits and failure modes

- This pipeline assumes a kernel execution context is already achievable
  (manual-map research path or lab service load). It does not solve
  signing trust; BYOVD trust rots as blocklists grow, and test-signing is
  lab-only by definition.
- PTE remapping keeps the original physical page clean for scanners that
  read the old PFN; it does not hide the hook from a checker that reads
  through the live VA, walks page tables, or compares TLB-visible code.
  HVCI may block executable trampoline mappings outright.
- Physical R/W has residual TOCTOU: page tables and process lifetime
  change under a walk. Short requests, one re-walk on failure, partial
  length + error — never blind continuation.
- Exact PI DB/module-list cleanliness is a consistency problem, not a
  single unlink. Half-hidden linkage is itself a signal.
- IL2CPP offsets, gadget VAs, and every signature are per-build facts.
  A pipeline that "still works" after an update without re-measuring
  them is usually reading the wrong memory confidently.
- Server-side bans and attestation-style checks are outside what any
  client/kernel edit here can honestly claim to remove.

### Combine matrix

| Need | Combine with | Order |
|---|---|---|
| Kernel execution for the whole stack | `byovd-loader`, `kernel-cheat-pipeline` (this skill) | Load path first; cleaner immediately after map |
| Communication bridge | `pte-hook-engine` | Install + ping before any R/W |
| Target memory access | `physical-memory-rw` | Pattern gate before game attach |
| Stack-sample exposure | `return-address-spoof` | Only on observed AC edges, after cleaner |
| Forensic leftovers | `driver-trace-cleaner`, `driver_stealth_mechanisms` | Once, post-map, strict structure order |
| Callbacks mattering for the title | `callback-stripper` | Only with measured evidence; not a default |
| Unity title | `il2cpp-decrypt-gc`, `rust-esp-overlay` | Decrypt before entity iteration |
| Native title + aim | `silent-aim-engine` | Aim last, ESP stable first |
| Kernel AC / integrity wall | `ept-stealth-hooks`, `uefi-hypervisor-bridge`, HV skills named in the body | Escalate only on measured blocker; freeze VMCALL ABI first |
