---
id: physical-memory-rw
name: physical-memory-rw
description: Physical process memory R/W via CR3 page-table walk; bypass monitored virtual copy APIs. Trigger on physical R/W, CR3, page walk, DirectoryTableBase, MmCopyVirtualMemory alternative.
---

# Physical Memory R/W via CR3

## Goal
Read and write memory in a target process using **page-table translation** from a kernel-acquired CR3/DirectoryTableBase, instead of higher-level APIs that some anti-cheats monitor.

## When to use
- External kernel cheats under usermode AC that watch `ReadProcessMemory` / `MmCopyVirtualMemory` style paths.
- You already have a kernel execution context (mapped driver).

## When not to use
- You only have usermode — escalate via driver first (`kernel-cheat-pipeline`).
- HVCI forbids your executable mapping strategy — fix load model before R/W features.

## Inputs
- Target process ID or EPROCESS
- Virtual address + size in that process
- Kernel output/input buffer with explicit capacity

## CR3 acquisition
1. Resolve EPROCESS for PID using the correct OS method for the build.
2. Read DirectoryTableBase / KernelDirectoryTableBase fields as appropriate for user vs kernel address spaces.
3. Never accept a CR3 solely from usermode without verifying the process still exists.

## Page walk (x64, 4-level)
For each VA:
1. Index PML4 from VA[47:39]; read PML4E at physical `CR3 + index*8` (mask low flags per architecture rules).
2. If not present → error.
3. PDPT from VA[38:30]; if large-page PS at this level, compute PA from remaining bits and stop.
4. PD from VA[29:21]; handle 2MB pages via PS bit.
5. PT from VA[20:12]; 4KB page → PA + offset VA[11:0].

## Copy operations
- Bound length; process in page-sized chunks when ranges cross pages.
- Use a controlled physical map helper consistent with your driver model.
- On translation failure mid-range, return partial length + error; do not continue blindly.

## Concurrency
Page tables can change under you. Strategy:
- Re-walk on failure once.
- Prefer short requests from usermode.
- Document residual TOCTOU risk.

## Verification suite
1. Allocate usermode buffer with unique pattern.
2. Kernel read path must return identical bytes.
3. Kernel write path transforms pattern; usermode confirms.
4. Repeat under CPU stress.

## Integration
Wire as `CMD_READ` / `CMD_WRITE` in `kernel-cheat-pipeline` shared protocol.

## Agent contract
Provide full walk + copy implementation with explicit masking constants and error codes. No pseudo-PA math without bit ranges.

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



## Expansion v2 — CR3 walk implementation manual

### Prerequisites and environment matrix

| Item | How to obtain it | Why the walk cares |
|---|---|---|
| Windows build + EPROCESS layout | PDB for the exact `ntoskrnl` build; `winver` recorded | `DirectoryTableBase` / `KernelDirectoryTableBase` offsets move between builds |
| Target process identity | PID from usermode, re-verified in kernel against EPROCESS | A recycled PID must never receive another process's CR3 |
| Kernel execution context | Mapped/service driver already live, ping gate passing | This skill assumes Ring 0; it does not create it |
| Page size in use | 4KB base; 2MB/1GB large pages possible above PD/PDPT | PS-bit handling is not optional on real machines |
| HVCI / VBS state | `msinfo32`; ENVIRONMENT.md | Governs the load model, not the walk maths; a blocked load is fixed upstream (`kernel-cheat-pipeline`) |
| Test pattern target process | A lab process you own (e.g. `notepad.exe`) with a known buffer | Verification (§ harness) needs a ground-truth reader independent of the game |
| CPU count / stress tooling | Lab VM settings | TLB/TOCTOU behaviour only shows up under multicore churn |

Prerequisite skills in order: the driver is loaded and answering
`CMD_PING` through the PTE bridge (`pte-hook-engine`), and the shared
`RequestData` header is byte-identical on both sides. Do not debug the
page walk and the bridge in the same session.

### Reference repositories — how to read them

- Intel SDM Vol 3, paging chapters (4-level paging, PML4E/PDPTE/PDE/PTE
  formats, PS bit, canonical form) — Ground truth for every mask and bit
  range in this manual. Where a public cheat writeup and the SDM
  disagree on a flag bit, the SDM wins.
- AMD APM, paging/NPT sections — Read for the equivalent SVM/NPT view;
  guest paging under AMD-V follows the same 4-level guest tables, but
  flag semantics (e.g. NX availability) should be cross-checked here.
- Microsoft WDK documentation (IRQL, `MmMapIoSpace`-family physical
  mapping helpers per your driver model, NTSTATUS conventions) —
  Canonical for how a kernel driver maps a physical page, which IRQL
  each helper requires, and how partial-copy status is reported.
- https://github.com/microsoft/windows-drivers-rs — Read the wdk-sys
  bindings for the physical-mapping and memory APIs if the payload is
  Rust; the walk logic is identical, only the call spelling changes.
- https://github.com/apriorit/wdm-driver-example-rs — Skeleton to host
  the walk: entry/unload discipline you must preserve when adding the
  R/W subsystem.
- https://github.com/build-cpp/wdk_template — CMake/WDK home for this
  subsystem when the client is C++ and shares `protocol.h`.
- https://github.com/wbenny/hvpp — Read the memory-manager section for
  large-page (2MB) handling discipline. Its HIGH_LEVEL constraints are
  stricter than this walk needs, but the split/PS awareness transfers
  directly.
- Windows kernel debugging with WinDbg (named in the body) — `!process`,
  `dt nt!_EPROCESS`, and `!pte` for spot-checking a translation against
  the debugger's own walk before trusting yours.

### Implementation playbook

1. **Resolve processes in kernel, never trust usermode CR3.** Accept a
   PID, resolve the EPROCESS with the correct build-specific method,
   read `DirectoryTableBase` for user VAs (and
   `KernelDirectoryTableBase` only for kernel VAs), and mask the result
   to page alignment: `cr3 & ~0xFFFULL` clears PCID/PWT/PCD control bits
   that are not part of the PML4 physical base. If the EPROCESS is gone
   or the DTB reads as zero, return an error — do not walk zeros.
2. **Validate the VA before walking.** Reject non-canonical addresses
   (bits 47..63 not a sign-extension of bit 47 for the target half) and
   sizes that overflow `va + size`. Reject kernel-half VAs on the
   user-read command unless a separate, deliberate command exists.
3. **Walk four levels with PS handling** (Worked Example 1): PML4 →
   PDPT (PS ⇒ 1GB page) → PD (PS ⇒ 2MB page) → PT (4KB). At every level:
   check Present, extract the PFN with the correct mask for that level,
   and stop with the right remainder offset for large pages.
4. **Copy in page-bounded chunks.** Each chunk ends at the next page
   boundary of the *host physical mapping you create*, translates VA →
   PA independently, maps the PA with the driver model's helper, copies,
   and unmaps. A range crossing a page boundary is multiple walks.
5. **Partial failure is a result, not a crash.** On a mid-range
   translation failure: stop, report bytes completed + NTSTATUS, and let
   usermode decide. Never continue blindly into the next page after a
   not-present entry.
6. **Concurrency contract.** Page tables mutate under concurrent walks.
   Per the body: re-walk once on failure, keep usermode requests short,
   and document the residual TOCTOU window where it can be seen — a
   walk that races a `VirtualFree` can read a reused page; the caller
   owns that risk, the walker owns reporting it honestly.
7. **Wire the protocol.** `CMD_READ`/`CMD_WRITE` (arbitrary VA+buffer)
   and `CMD_READ64`/`CMD_WRITE64` (single qword convenience) over the
   shared `RequestData` from `kernel-cheat-pipeline`. Cap `size`
   (≤0x1000 per request in the body's example, or an explicit chunked
   loop with quota) and never accept a kernel VA as `buffer`.
8. **Write coherency note.** For writes into target *code* pages,
   consider instruction-cache coherency obligations when another CPU may
   execute the modified bytes (SDM cross-modifying-code sequences).
   Data-page writes in the ESP use case do not need this; code writes
   without it can execute stale bytes on a remote core.

Bit-level walk (x64, 4-level, canonical VA):

| Level | Index bits | Entry | PFN mask (high bits) | PS stop |
|---|---|---|---|---|
| PML4 | VA[47:39] | `cr3 + idx*8` | `& ~0xFFF` | — |
| PDPT | VA[38:30] | `pml4_pa + idx*8` | `& ~0xFFF` | PS ⇒ 1GB: PA = entry&~0x3FFFFFULL … + VA[29:0] low remainder |
| PD | VA[29:21] | `pdpt_pa + idx*8` | `& ~0xFFF` | PS ⇒ 2MB: PA = entry&~0x1FFFFFULL + VA[20:0] |
| PT | VA[20:12] | `pd_pa + idx*8` | `& ~0xFFF` | 4KB: PA = entry&~0xFFF + VA[11:0] |

### Worked Example 1 — single-VA translation

```cpp
// kernel/src/physrw.cpp — one VA -> one PA. Companion to the copy loop.
#include <ntifs.h>
#include <stdint.h>

static bool ReadPhys64(uint64_t pa, uint64_t& out) {
    // Use your driver model's physical-map helper here (mapped view of
    // pa, copy 8 bytes, unmap). Returns false on mapping failure.
    void* va = MapPhysical(pa, 8);
    if (!va) return false;
    out = *(volatile uint64_t*)va;
    UnmapPhysical(va, 8);
    return true;
}

bool TranslateVA(uint64_t cr3, uint64_t va, uint64_t& pa) {
    const uint64_t pml4 = cr3 & ~0xFFFULL;              // mask PCID/control bits
    uint64_t e = 0;
    // PML4E  VA[47:39]
    if (!ReadPhys64(pml4 + ((va >> 39) & 0x1FF) * 8, e) || !(e & 1)) return false;
    uint64_t pdpt = e & ~0xFFFULL;
    // PDPTE  VA[38:30]
    if (!ReadPhys64(pdpt + ((va >> 30) & 0x1FF) * 8, e) || !(e & 1)) return false;
    if (e & 0x80) {                                     // PS: 1GB page
        pa = (e & ~0x3FFFFFFFULL) + (va & 0x3FFFFFFFULL);
        return true;
    }
    uint64_t pd = e & ~0xFFFULL;
    // PDE  VA[29:21]
    if (!ReadPhys64(pd + ((va >> 21) & 0x1FF) * 8, e) || !(e & 1)) return false;
    if (e & 0x80) {                                     // PS: 2MB page
        pa = (e & ~0x1FFFFFULL) + (va & 0x1FFFFFULL);
        return true;
    }
    uint64_t pt = e & ~0xFFFULL;
    // PTE  VA[20:12]
    if (!ReadPhys64(pt + ((va >> 12) & 0x1FF) * 8, e) || !(e & 1)) return false;
    pa = (e & ~0xFFFULL) + (va & 0xFFF);                // 4KB page + offset
    return true;
}
```

Error contract: `false` means not-present or map failure at a stated
level (log the level in lab builds). The caller must not retry with the
other address space's DTB "just in case" — that hides layout bugs.

### Worked Example 2 — chunked read + usermode pattern harness

```cpp
// kernel: page-chunked read used by CMD_READ. Returns bytes completed.
SIZE_T PhysRead(uint64_t cr3, uint64_t va, void* dst, SIZE_T size) {
    auto* out = (uint8_t*)dst; SIZE_T done = 0;
    while (done < size) {
        uint64_t pa = 0;
        if (!TranslateVA(cr3, va + done, pa)) break;          // partial result
        SIZE_T chunk = (SIZE_T)min<ULL>(size - done,
                                        0x1000 - ((va + done) & 0xFFF));
        void* view = MapPhysical(pa & ~0xFFFULL, 0x1000);
        if (!view) break;
        RtlCopyMemory(out + done,
                      (uint8_t*)view + (pa & 0xFFF), chunk);
        UnmapPhysical(view, 0x1000);
        done += chunk;
    }
    return done;   // caller compares against requested size; mismatch = error
}
```

```cpp
// usermode lab target harness — ground truth independent of the game
alignas(16) static uint8_t g_buf[0x2000];
for (int i = 0; i < (int)sizeof(g_buf); ++i) g_buf[i] = (uint8_t)(i * 31 + 7);
// kernel-read (void*)g_buf, 0x2000 bytes via CMD_READ in two requests;
// require byte-identical result across the page boundary at 0x1000.
// then CMD_WRITE a transformed pattern and confirm g_buf changed in-place.
```

Gate: identical bytes, full size, 100 iterations, then repeat while a
lab CPU-stress thread churns allocations in the target. A mismatch
clustered at page boundaries means the containter-chunk maths is wrong;
a mismatch everywhere means DTB/EPROCESS resolution is wrong. Fix the
cluster you actually have.

### Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Every translation fails at PML4 | CR3 not masked (PCID bits consumed as PA), DTB offset wrong for this build, or process dead | Mask with `& ~0xFFF`; re-derive the EPROCESS field for this build; re-resolve EPROCESS per request, never cache a usermode CR3 |
| Works for low addresses, fails above a threshold | Large page treated as pointer table, or canonical check rejecting valid user VAs | Honour PS at PDPT/PD; canonical test is sign-extension of bit 47 within the user half |
| First bytes right, rest garbage after 4KB | Copied past the mapped page instead of re-walking the next VA | Chunk at `0x1000 - (va & 0xFFF)`; translate each chunk's start VA independently |
| Returns error mid-range after N bytes | Page freed/not-present under the walk (TOCTOU) | Return partial length + NTSTATUS per contract; usermode re-walks once (body rule) and then fails the read honestly |
| Values correct in debugger, wrong via driver | Reading through the wrong DTB half (kernel vs user), or ASLR/base confusion in the caller | User VA ⇒ DirectoryTableBase; cross-check one VA with `!pte` in WinDbg on the same build |
| Sporadic zeros under stress only | Walk racing page-table updates; reused page after free | Short requests; one re-walk; treat mismatch under churn as the documented TOCTOU risk, validate quiescent cases strictly |
| Read ok, write "ok" but target unchanged | Write went to a copy-on-write/stale mapping view, or wrong physical page via PS remainder error | Re-check 2MB remainder mask `~0x1FFFFF`; confirm with the pattern harness write-back check |
| Bugcheck in map helper | Mapping at wrong IRQL, or mapping length crossing the helper's limit | Respect the helper's IRQL contract (WDK docs); map page-sized, unmap per chunk |

### Verification harness / checklist

1. Lab target (own process) pattern read/write, byte-identical, per
   Worked Example 2 — including the 0x1000-boundary case and an unaligned
   start (`va & 0xFFF != 0`).
2. Known-pointer-chain read: module base via `CMD_MODULE_BASE`, then a
   3-level deref chain, each step a separate `CMD_READ64`. Any step
   failing stops the chain; no partial-chain ESP.
3. Error paths: dead PID, zero DTB, not-present VA, size over the cap —
   each must return an error code to usermode, never a bugcheck.
4. Large-page spot check: find a 2MB-backed region in the lab target
   (WinDbg `!pte`), read a known value inside it through the walk.
5. Stress: continuous reads while the target reallocates; log partial
   results; require zero bugchecks and zero silent full-success lies
   (compare returned lengths).
6. Driver Verifier basic settings soak (lab) with R/W active.
7. Cross-check one translation against WinDbg `!pte <target> <va>` on the
   same build and record both PAs — they must agree after masking.
8. Teardown: bridge removed, no in-flight requests, 5-minute idle.

### Limits and failure modes

- The walk bypasses monitored virtual-copy APIs; it does not bypass a
  kernel AC that walks the same tables, watches page faults, or scans
  for unexpected physical mappings. "Not `MmCopyVirtualMemory`" is a
  narrower claim than "invisible".
- TOCTOU is structural: between-resolve and between-chunk, the process
  can exit, free, or reuse pages. Mitigations (short requests, one
  re-walk, partial reporting) bound the damage; they do not eliminate
  the race against a hostile or merely busy target.
- KVA-shadow / Meltdown-era page-table isolation means the user and
  kernel DTBs genuinely differ on affected builds — using the wrong one
  is a correctness bug, not a stylistic choice.
- 5-level paging (LA57) and 1GB pages are build/hardware dependent;
  this manual's 4-level masks are correct for the mainstream x64
  Windows configuration and must be revisited if the target enables
  57-bit translation.
- Physical-map helpers have IRQL and size contracts; violating them
  bugchecks even when the walk maths is perfect.
- Reading kernel addresses through this path is a separate, deliberate
  capability. Conflating the user-read command with kernel reads widens
  blast radius for no pipeline benefit.

### Combine matrix

| Need | Combine with | Order / gate |
|---|---|---|
| Whole cheat stack | `kernel-cheat-pipeline` | R/W is slice 2; pattern gate before game attach |
| Bridge carrying the commands | `pte-hook-engine` | Ping gate before any R/W registration |
| Process/CR3 facts per build | `ring0-kernel-cheat` (EPROCESS posture), WinDbg/PDB | Resolve in kernel per request; never usermode CR3 |
| Unity pointer chains | `il2cpp-decrypt-gc` | Decrypt output feeds READ64 steps; validate one chain first |
| Observed-memory monitoring by AC | `ac-surface-map` | If the AC also walks tables, escalate to `ept-stealth-hooks` per evidence |
| CPU executes your bytes instead | `pte-hook-engine` | Same page-table literacy; opposite direction (publish PFN, shoot down TLB) |
| Load path / map policy blocks execution | `byovd-loader`, `driver-signature-surface` | Fix load model upstream; walk maths unchanged |
