---
id: driver_prompts
name: driver_prompts
description: Production kernel driver build prompts and architecture for cheat drivers — PTE communication, physical R/W, spoof, cleaner. Trigger on driver prompt, kernel driver architecture, DRIVER_COMMAND, REQUEST_DATA.
---

# Driver Prompts / Protocol

## Goal
Shared driver↔client protocol and responsibilities.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Define header; validate; document map method; symmetric structs.

## Verification
Ping/read/write conformance tests pass.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
No lab IOCTLs in release.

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

## Mature expansion: Driver protocol & architecture (PTE comm, physical R/W, spoof, cleaner)

### Prerequisites and environment matrix (this skill)

| Item | Required value | Why it gates the work |
|---|---|---|
| Windows build + WDK | Exact `winver` build and matching WDK/Visual Studio version recorded; driver built with documented toolchain (body Definition of done) | Kernel struct layouts (EPROCESS fields, PiDDB entry shape, handle-table internals) are per-build; a driver built for build N probing build M layouts corrupts kernel memory |
| Load path | Chosen and documented: test-signed service (lab), BYOVD manual-map, or another signed path — with its trust lifetime understood | The protocol below is load-path-agnostic, but every failure in Troubleshooting changes meaning by path: "device open fails" is policy on one path, a bug on another |
| HVCI / Secure Boot / Hyper-V state | All three recorded (body environment matrix) | HVCI denies the RWX/PTE writes several paths need (body Failure modes); the correct response is report-and-stop, which requires knowing the state *before* the failure |
| Communication path | One primary chosen: dedicated device + IOCTL (lab-simple, noisier) or the PTE/dxgkrnl-style composition path (body comm notes) — each with its signature strategy | Path choice decides where magic/size validation lives and what an integrity scanner sees; mixing two half-implemented paths doubles the surface for neither benefit |
| Shared header | Single `shared/protocol.h` (or `.rs` module) compiled into both sides, with version + static size/alignment asserts | Symmetric structs are the body's Procedure core; drift between copies is silent data corruption, not a compile error, unless asserts make it one |
| Rollback | Unload/teardown path exercised *before* features: hooks removed, device deleted, allocations freed, cleaner state consistent | A driver that loads but cannot unload cleanly fails the body's Definition of done regardless of feature completeness |

Add rows to `docs/ENVIRONMENT.md`: `WDK version`, `load path`, `comm path`, `protocol version`, `HVCI state`. "Protocol version" bumps on any struct change; ping negotiates it (Example 1) so a stale client fails loudly instead of misreading replies.

### Reference repositories — how to read them

Only repos already indexed in the body, each for its layer:

- **https://github.com/build-cpp/wdk_template** — the C++ CMake WDK flow. Read for: project layout, how `shared/protocol.h` enters both kernel and usermode targets, and how the `.sys` + `.inf` (lab) are produced without legacy solution bloat. Default choice when the payload driver is C/C++.
- **https://github.com/microsoft/windows-drivers-rs** — official Rust WDM/KMDF path. Read for: crate-to-WDK mapping, `build.rs` glue (`wdk-sys`/`wdk-build` in the sibling skill's terms), and sample packaging. Choose Rust only if the team/toolchain already commits to it; the protocol in this expansion is language-neutral, the *layout* is not.
- **https://github.com/apriorit/wdm-driver-example-rs** — minimal WDM skeleton (entry, unload, INF, cargo-make). Best *starting* tree: prove ping/IOCTL/teardown on the skeleton before adding PTE, physical-walk, or physmem subsystems. Smallness is the feature.
- **Hypervisor repos (https://github.com/wbenny/hvpp, https://github.com/tandasat/HyperPlatform, https://github.com/memN0ps/matrix-rs, https://github.com/Bareflank/hypervisor, https://github.com/tandasat/barevisor, https://github.com/memN0ps/illusion-rs, https://github.com/tandasat/MiniVisorPkg)** — escalation references per the body's playbook (blocker = integrity/callbacks/HV checks ⇒ Type-2 vs UEFI-early decision). They inform *whether* this driver architecture suffices; they do not define the protocol. hvpp's large-page/EPT split discipline and HyperPlatform's feature-module layout are the structural reads.
- **Intel SDM Vol. 3 / AMD APM (canonical vendor manuals, body index)** — paging-structure formats for the physical walk (PML4→PDPT→PD→PT, 4-level and 5-level notes), CR3 semantics, and large-page rules. Any claim about a PTE bit or CR3 mask in code traces to these, not to a blog.

Reading rule: public "kernel cheat" trees (including dxgkrnl-composition pipelines) are *leads for where to look*, and the body already warns: signature and integrity-scan the comm path on the current Windows build before trusting it. Nothing from those trees enters `protocol.h` unmeasured.

### Implementation playbook

From the body Procedure — *Define header; validate; document map method; symmetric structs* — and the body's subsystem notes, in executable order:

1. **Write `protocol.h` first, change it rarely.** Contents: magic, protocol version, `DRIVER_COMMAND` enum (`Ping, Attach, Read, Write, BatchRead, ...` — extend by appending, never renumber), `REQUEST_DATA` header (`magic, version, command, payloadSize, status out`), symmetric request/reply structs per command, and compile-time asserts (`static_assert(sizeof(...) == expected)`, alignment == 8 for pointer-bearing structs). One header, both sides, no copies.
2. **Define validation once, apply at every entry.** Kernel side, before touching any payload: magic match; version match (or defined negotiation); `payloadSize` ≤ buffer length AND ≤ a hard cap (e.g. 64 KiB per request; larger transfers chunk client-side); pointer alignment; user-address canonicality for target VAs (body physical-R/W notes: reject non-canonical early). Any failure ⇒ `STATUS_INVALID_PARAMETER` (or protocol status), zero side effects, no partial copies. This is the body's "every public entry validates sizes, pointers, and alignment".
3. **DriverEntry skeleton → ping → teardown, before features.** Follow the wdm-driver-example-rs/wdk_template shape: create device/symlink (lab IOCTL path) or register the composition hook (PTE path), set unload routine, allocate nothing feature-sized yet. Implement `Ping` (returns protocol version + build tag) and prove 100 consecutive pings from the client (`usermode_client_prompt` gate). Unload must reverse entry exactly; exercise it 10× in lab before step 4.
4. **Document the map/load method in the header comment.** How the image gets kernel-resident (test-signed service vs manual-map), who cleans traces (step 8 order), and what happens on load failure. If this paragraph cannot be written honestly, the load path is not chosen — stop (Prerequisites).
5. **Physical R/W via CR3 walk (read path first).** Per body notes: mask CR3 to page alignment for the PML4 physical base; walk 4-level (check LA57/5-level flag on the build — if CR4.LA57 set, the walk gains a level; measure, don't assume); translate VA→PA per page, copy per-page with bounds checks, handle cross-page spans by chunking at page boundaries. Reject kernel-half target VAs for usermode requests. Writes come only after reads pass the conformance harness (Verification); code-page writes additionally respect cross-CPU coherency sequences from the SDM notes.
6. **Spoofed-call path (if used) — narrow and logged.** Return-address spoofing (body subsystem list) exists to reduce driver frames on stack walks (NMI/APC/DPC). Rules: gadgets only from `ntoskrnl` on the exact build (signature-resolved, unique hit); spoof applied around the *minimum* call set; never used to hide the protocol dispatch itself. If the gadget pattern is ambiguous on this build ⇒ feature off, plain calls, accepted visibility. The `return-address-spoof` sibling skill owns gadget selection detail; this protocol only carries the command.
7. **Cleaner, last and ordered.** PiDDB / MmUnloadedDrivers / DriverObject-list cleanup runs only after load path and traces are understood, with per-build entry layouts (body cleaner notes: layouts differ, lock order matters, timestamps are themselves forensic signal). Cleaner bugs deadlock or corrupt; it is gated behind lab verification (Verification 5) and is never part of first bring-up.
8. **IRQL discipline per body rules.** Hot path (walk/copy/dispatch under lock): non-pageable memory only, no passive waits at DISPATCH+, allocations at the IRQL the subsystem allows, freed on teardown, sensitive buffers zeroed. Pageable code sections marked correctly or not used in callbacks. A bugcheck on unload is a protocol failure, not a reboot-and-move-on event — snapshot-restore and fix.
9. **Version-negotiate in ping, feature-flag the rest.** Ping reply carries `protocolVer`, `winBuild`, `featureMask` (batch reads? physical writes? cleaner present?). Client disables features whose bit is absent instead of probing with live commands. Unknown command ⇒ `STATUS_NOT_SUPPORTED`, state untouched.
10. **Release hygiene.** Lab IOCTLs/debug prints compiled out (body Limits: no lab IOCTLs in release); magic unchanged; every command in the enum reachable only through the validated dispatch; teardown zeros the request buffer. Record final struct sizes in ENVIRONMENT.md.

### Worked example 1 — shared protocol header + validated dispatch (kernel edge)

```cpp
// shared/protocol.h — compiled into BOTH kernel and usermode. Bump PROTOCOL_VER on any change.
#pragma once
#include <cstdint>
static constexpr uint32_t kProtocolMagic = 0x52454B4C; // 'KERL'-ish; FILL: pick yours, check collisions in your structs
static constexpr uint32_t kProtocolVer   = 3;
static constexpr uint32_t kMaxPayload    = 64 * 1024;    // hard cap; chunk larger transfers client-side

enum class DriverCommand : uint32_t {
    Ping = 0, Attach = 1, Read = 2, Write = 3, BatchRead = 4, // append-only; never renumber
};

struct RequestHeader {                 // REQUEST_DATA prefix, identical both sides
    uint32_t magic = kProtocolMagic;
    uint32_t version = kProtocolVer;
    DriverCommand command = DriverCommand::Ping;
    uint32_t payloadSize = 0;          // bytes AFTER this header
    uint32_t status = 0;               // kernel writes NTSTATUS-like code here
};
struct PingReply { uint32_t protocolVer; uint32_t winBuild; uint32_t featureMask; };
struct MemRequest { uint64_t pid; uint64_t va; uint32_t size; uint32_t flags; }; // payload for Read/Write
struct BatchSpan  { uint64_t va; uint32_t size; uint32_t pad; };
static_assert(sizeof(RequestHeader) == 20, "RequestHeader layout drift");
static_assert(alignof(MemRequest) == 8, "MemRequest alignment drift");
// FILL: static_assert every payload struct; update kProtocolVer when any size changes.
```

```cpp
// kernel dispatch edge — validate EVERYTHING before touching payload (playbook step 2).
NTSTATUS DispatchValidated(const RequestHeader* req, size_t totalLen, void* payload /*in*/, void* reply /*out*/) {
    if (!req || totalLen < sizeof(RequestHeader)) return STATUS_INVALID_PARAMETER;
    if (req->magic != kProtocolMagic) return STATUS_INVALID_PARAMETER;
    if (req->version != kProtocolVer) return STATUS_NOT_SUPPORTED;   // negotiate in Ping, refuse here
    if (req->payloadSize > kMaxPayload) return STATUS_INVALID_PARAMETER;
    if (sizeof(RequestHeader) + req->payloadSize > totalLen) return STATUS_INVALID_PARAMETER; // truncated
    switch (req->command) {
        case DriverCommand::Ping: {
            if (req->payloadSize != 0) return STATUS_INVALID_PARAMETER;
            auto* r = static_cast<PingReply*>(reply);
            r->protocolVer = kProtocolVer; r->winBuild = CurrentBuildNumber(); // FILL: RtlGetVersion-based
            r->featureMask = FEATURE_BATCH_READS;                               // FILL: your mask
            return STATUS_SUCCESS;
        }
        case DriverCommand::Read: {
            if (req->payloadSize != sizeof(MemRequest)) return STATUS_INVALID_PARAMETER;
            const auto* m = static_cast<const MemRequest*>(payload);
            if (m->size == 0 || m->size > kMaxPayload) return STATUS_INVALID_PARAMETER;
            if (!IsCanonicalUserVa(m->va)) return STATUS_INVALID_PARAMETER;     // reject kernel VAs early
            return PhysReadProcess(m->pid, m->va, reply, m->size);              // FILL: walk below
        }
        default: return STATUS_NOT_SUPPORTED;
    }
}
```

The asserts at the bottom of the header are not decoration: they are what turns "client and driver disagree about struct size" from silent corruption into a build error on the side that drifted.

### Worked example 2 — CR3 physical read, one page at a time

```cpp
// kernel/phys_rw.cpp — 4-level walk; 5-level (LA57) handled by FILL branch after measuring CR4 on the build.
static uint64_t MaskPageAligned(uint64_t cr3) { return cr3 & ~0xFFFULL; } // body rule: page-align CR3 first

bool TranslateVa(uint64_t cr3Phys, uint64_t va, uint64_t& paOut) {
    if (!IsCanonicalUserVa(va)) return false;
    const uint64_t pml4Base = MaskPageAligned(cr3Phys);                    // FILL: +LA57 level when CR4.LA57 set
    auto entry = [&](uint64_t tablePhys, unsigned shift) -> uint64_t {
        uint64_t e = 0;                                                         // FILL: PhysRead64(tablePhys + index*8)
        const uint64_t idx = (va >> shift) & 0x1FFULL;                        // 512 entries per table level
        if (!PhysRead64(tablePhys + idx * 8, e)) return 0;
        return e;
    };
    uint64_t pml4e = entry(pml4Base, 39); if (!(pml4e & 1)) return false;
    uint64_t pdpt  = entry(pml4e & ~0xFFFULL, 30); if (!(pdpt & 1)) return false;
    if (pdpt & 0x80) { paOut = (pdpt & ~0x3FFFFFFFULL) | (va & 0x3FFFFFFFULL); return true; } // 1 GiB page
    uint64_t pde   = entry(pdpt & ~0xFFFULL, 21); if (!(pde & 1)) return false;
    if (pde & 0x80)  { paOut = (pde & ~0x1FFFFFULL) | (va & 0x1FFFFFULL); return true; }        // 2 MiB page
    uint64_t pte   = entry(pde & ~0xFFFULL, 12);  if (!(pte & 1)) return false;
    paOut = (pte & ~0xFFFULL) | (va & 0xFFFULL);
    return true;
}

// Cross-page read: chunk at page boundaries, copy per page, fail clean (no partial success flag).
NTSTATUS PhysReadProcess(uint32_t pid, uint64_t va, void* out, uint32_t size) {
    uint64_t cr3 = 0;
    if (!LookupCr3(pid, cr3)) return STATUS_INVALID_PARAMETER;             // FILL: EPROCESS->DirectoryTableBase, per-build offset
    uint32_t done = 0;
    while (done < size) {
        const uint32_t pageRemain = 0x1000 - static_cast<uint32_t>((va + done) & 0xFFF);
        const uint32_t chunk = (std::min)(pageRemain, size - done);
        uint64_t pa = 0;
        if (!TranslateVa(cr3, va + done, pa)) return done ? STATUS_PARTIAL_COPY : STATUS_INVALID_ADDRESS;
        if (!PhysCopyOut(pa, static_cast<uint8_t*>(out) + done, chunk)) return STATUS_IO_DEVICE_ERROR; // FILL:
        done += chunk;
    }
    return STATUS_SUCCESS;
}
```

`PhysRead64`/`PhysCopyOut` are the load-path-specific physical primitives (mapped PFN access for test-signed builds; whatever the composition path uses in production builds) — deliberately behind two functions so the walk logic above is testable against a fake physical memory in the harness below.

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Ping OK, every Read returns INVALID_PARAMETER | Client/driver struct drift (pack differs under `/Zp` or different compilers) | Header static_asserts; ping version negotiation; diff `sizeof` dumps from both sides in lab |
| Read works, cross-page reads corrupt | Chunking missed a boundary (2 MiB/1 GiB flag mishandled) | Page-boundary chunking (Example 2); harness test spanning 4 KiB + 2 MiB regions |
| Bugcheck on unload, never on load | Teardown order: freed memory still referenced by pending dispatch/callback, or pageable code in unload path | Reverse-order teardown (playbook step 3/8); unload soak test (Verification 3) |
| Works test-signed, dead on target load path | Path-specific physical primitive assumed (PFN mapping unavailable under chosen path/HVCI) | Isolate primitive behind `PhysRead64`; re-measure under the real path; report HVCI denial, stop (body rule) |
| Five-level platforms walk garbage | CR4.LA57 set; extra PML5 level skipped | Measure LA57 on the build; add level behind a FILL branch with harness coverage |
| Cleaner hangs the box intermittently | Lock-order inversion vs system threads touching PiDDB | Body cleaner rule: documented acquire order, lab stress under concurrent driver loads (Verification 5) |
| Spoofed call crashes only under NMI/stackwalk load | Gadget resolved on wrong build, or spoof scope wider than the logged minimum | Unique-hit signature per build; narrow scope (playbook step 6); feature-off on ambiguity |
| Partial copies reported as success | `done > 0` then failure swallowed by caller | Return PARTIAL_COPY explicitly (Example 2); client treats partial as failure for snapshot purposes |

### Verification harness / checklist

1. **Protocol conformance (lab):** valid ping; bad magic; wrong version; oversized payload; truncated payload; unknown command; unaligned VA. Assert each returns the documented status with zero state change (driver-side counters in lab build).
2. **Physical-walk unit test:** fake physical memory fixture implementing `PhysRead64`/`PhysCopyOut`; assert translations for 4 KiB, 2 MiB, 1 GiB pages, not-present entries, and cross-page spans.
3. **Load/unload soak:** load → ping ×100 → unload ×10 cycles; assert no bugcheck, no leaked device objects, `sc query` clean between cycles (lab path).
4. **Live R/W pattern test:** write pattern to a lab target buffer via driver, read back, compare — including boundary-spanning sizes (body bring-up step 5).
5. **Cleaner test (if shipped):** load/unload lab driver, enumerate PiDDB/MmUnloadedDrivers before/after; assert documented end state; concurrent-load stress 50 cycles.
6. **HVCI negative test:** enable HVCI lab VM; assert RWX/PTE-dependent features report-and-stop cleanly, plain read path either works (documented) or refuses — never bugchecks.
7. **Release audit:** grep the release build for debug IOCTLs/printf paths; confirm lab-only commands absent from the enum dispatch.

Checklist: protocol asserts both sides ☐ · validation before payload touch ☐ · version negotiated in ping ☐ · CR3 masked + canonical checks ☐ · page-boundary chunking ☐ · LA57 measured ☐ · teardown reverse-order soak ☐ · cleaner ordered + stress-tested ☐ · no lab IOCTLs in release ☐

### Limits and failure modes

- **Per-build kernel layouts are the expiry date.** `DirectoryTableBase` offset, PiDDB entry shape, and gadget signatures all rot on Windows updates. The version table (`signatures/<windows_build>.json`, body discipline) is part of the deliverable; a driver without per-build resolution data is lab-only by definition.
- **HVCI/VBS is a hard boundary for some mechanisms.** Where the body failure mode triggers (RWX/PTE writes denied), the deliverable is a clear status to usermode and a stopped feature — not escalating cleverness inside this driver. Escalation means the hypervisor playbook, a different composition.
- **Physical R/W is read-mostly by prudence.** Writes to live pages (especially code) carry coherency and integrity consequences the protocol cannot paper over; write commands stay narrow, validated, and lab-proven per target section type.
- **The cleaner cleans lists, not history.** Per body notes, timestamps and other artifacts can outlive name removal. Shipping cleaner claims beyond what Verification 5 actually enumerated is a false claim.
- **No lab paths in release (body Limits).** Test-signing conveniences, debug IOCTLs, and verbose logging are compile-time separated. A release driver carrying lab surfaces fails review on sight.

### Combine matrix

| Pair with | What it contributes | Order |
|---|---|---|
| `usermode_client_prompt` | Client gates (ping ×100, attach-pin) consuming this protocol | Protocol frozen → client bring-up against it |
| `il2cpp-decrypt-gc` | Reads that must be validated/physical-safe (Example 2 semantics) | Transport proven → decrypt layer above it |
| `pte-hook-engine` | PTE comm path variant this protocol can ride (signature discipline per build) | Path chosen in Prerequisites; one path, fully validated |
| `physical-memory-rw` | CR3 walk detail beyond Example 2 (batching, TLB/coherency notes) | Walk unit-tested before live use |
| `driver-trace-cleaner` | PiDDB/MmUnloadedDrivers/DriverObject cleanup ordering behind step 7 | Cleaner last, stressed separately |
| `return-address-spoof` | Gadget selection/scoping rules for step 6 | Spoof features flag-gated in `featureMask` |
| `wdk-template-cpp` / `windows-drivers-rs` / `wdm-driver-rs` | Build/packaging trees from Reference repositories | Tree chosen before `protocol.h` is compiled anywhere |
| `kernel-cheat-pipeline` | Umbrella sequencing driver → client → features | This skill is the pipeline's kernel half |
