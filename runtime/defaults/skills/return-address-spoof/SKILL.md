---
id: return-address-spoof
name: return-address-spoof
description: Return-address spoofing using ntoskrnl gadgets to reduce driver frames on NMI/APC/DPC stack walks. Trigger on return spoof, gadget, stack walk, spoof call.
---

# Return Address Spoof

## Goal
When anti-cheat or system code captures stacks from NMI/APC/DPC, avoid presenting your driver `.text` as the immediate return address on sensitive call edges.

## Method overview
1. Locate a stable **epilogue gadget** inside `ntoskrnl` (classic pattern family: stack adjust + `ret`).
2. Build a tiny NonPaged executable stub that sets up the CPU so walkers observe the gadget/ntos frame.
3. Transfer control to the real function; return through the spoofed path.

## Gadget resolution
- Scan ntos bytes each boot (or per known build table).
- Reject multiple ambiguous matches without pinning build.
- Store gadget VA; invalidate on major cumulative update.

## Stub requirements
- Executable, nonpaged.
- Minimal register clobber surface; document preserved vs volatile.
- Only used on edges that appear in AC samples — not every internal call.

## Verification
- Trigger a stack capture in lab (driver-owned test or kernel debugger).
- Confirm top frames are ntos/gadget, not `yourdriver!function`.

## Limits
- Does not hide module lists, pool tags, threads, or callbacks.
- Combine with PTE communication, cleaners, and reduced export surface.

## Agent contract
Ship gadget scanner + stub + before/after stack example comments. No “magic spoof” one-liners.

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



## Expansion v2 — Gadget/stub implementation manual

### Prerequisites and environment matrix

| Item | How to obtain it | Why the spoof cares |
|---|---|---|
| Windows build + `ntoskrnl` timestamp | `winver`; signature pack header | Gadget byte patterns and VAs are build facts; a cumulative update invalidates the cache |
| Evidence of stack sampling | `ac-surface-map` + `kernel-ac-study` notes: which AC, which context (NMI/APC/DPC), dated | Spoofing unmeasured edges is pure risk with no observed benefit |
| Driver already mapped and pinging | Pipeline gates 1–4 (`kernel-cheat-pipeline`) | The stub is a call-edge refinement, never a bring-up tool |
| PDB/symbols for `ntoskrnl` | Lab symbol setup | Needed to validate a gadget lives in ntos epilogue code, not in data or a hot patch stub |
| WinDbg kernel connection | Lab VM | Before/after capture (`k`, `kv`) is the only honest verification |
| HVCI / executable-page policy | `msinfo32`; ENVIRONMENT.md | Stub page must be executable under the machine's policy, same constraint as the PTE trampoline |
| Register contract of the target function | WDK/undocumented callee prototype as used by your driver | A stub that clobbers a live argument register corrupts the call it was meant to disguise |

### Reference repositories — how to read them

- Microsoft WDK documentation (kernel stack, IRQL, calling conventions
  for x64 Windows, unwind rules `.pdata`/`.xdata`) — Canonical for why
  walkers trust frame chains and where a synthetic frame must remain
  unwind-coherent. A spoofed return address that breaks unwind info
  turns a stack sample into a crash sample.
- Intel SDM Vol 3, `call`/`ret`/stack chapters — Ground truth for what
  `call` pushes, what `ret imm16` pops, and how a gadget's stack adjust
  composes with a synthetic frame.
- https://github.com/microsoft/windows-drivers-rs — Read for how Rust
  payloads declare the same calling conventions; the stub is
  hand-written assembly either way, but the FFI contract spelling differs.
- https://github.com/apriorit/wdm-driver-example-rs — Host skeleton; the
  gadget cache belongs in its entry-time resolution phase.
- https://github.com/build-cpp/wdk_template — C++ home for the scanner +
  stub when the payload is C++; MASM/`.asm` files slot into the same CMake
  flow.
- https://github.com/wbenny/hvpp — Read for memory-manager discipline at
  high IRQL; spoof stubs invoked from DPC/APC contexts inherit those
  constraints even though the stub itself is tiny.
- Windows kernel debugging with WinDbg (named in the body) — `k`, `kv`,
  `!chkimg`-style module checks, and `u` disassembly of a candidate
  gadget are your validation tools; a gadget you have not disassembled
  in the debugger is a guess.
- Open educational kernel AC samples (body's surface-study references
  such as donnaskiez/ac-style projects) — Read for *how* stack walks are
  captured (NMI/APC/DPC contexts) so you spoof the walker that exists,
  not an imagined one.

### Implementation playbook

1. **Name the edge before building anything.** From the AC surface notes,
   pick the exact transition that samples stacks with your driver's
   return address on top — e.g. your code calling a sensitive ntos helper
   from an APC/DPC context. Write it down: caller, callee, context, IRQL.
   No named edge, no stub.
2. **Resolve the gadget per build, once.** Scan `ntoskrnl` `.text` for
   the epilogue family from the body (stack adjust — commonly
   `pop rbx`-style sequences or `add rsp, imm8/imm32` — followed by
   `ret`). Disassemble every candidate in WinDbg/IDA-class tooling:
   confirm the bytes are a real function epilogue tail, confirm the
   registers it pops are ones your synthetic frame can supply, and
   confirm the stack-adjust size your stub must pre-compensate.
   Multiple ambiguous matches without a pinned build ⇒ abort (body rule).
3. **Cache with a build key.** Store `gadgetVa` alongside the Windows
   build string in the signature pack; invalidate on any mismatch or
   major cumulative update. Never resolve on the call path.
4. **Design the stub's register contract.** Document, in the stub
   header: registers preserved, registers the target expects as inputs
   (x64 Windows: `rcx, rdx, r8, r9` + stack args), registers the stub
   itself clobbers (`rax` in the classic transfer, the gadget's popped
   set), and the stack layout at the moment of transfer. The stub
   allocates its frame, saves what the callee contract requires, places
   the gadget VA where the walker's `ret` slot will be read, then
   transfers to the real function so that the *return* path's first
   frame reads as ntos.
5. **Keep the synthetic frame unwind-plausible.** The walker
   (RtlWalkFrameChain-family or NMI capture logic) follows return
   addresses from the stack. Flooding the stack with a gadget VA whose
   "caller" frame does not exist produces top frames that look right
   and deeper frames that look fabricated. Match the gadget's adjust
   exactly so the walk continues into a coherent ntos chain above it.
6. **Apply surgically.** Route only the named edge(s) through the stub.
   Internal calls, the PTE handler's bulk paths, and non-sampled
   contexts keep direct calls — every spoofed edge is a hand-built frame
   that must survive that context's IRQL and reentrancy rules.
7. **Verify with a real capture** (Worked Example 2): a lab stack
   capture on the same thread context (or kernel debugger) showing
   before/after top frames. "The gadget VA is in the binary" is not
   verification.
8. **Fail closed.** No unique gadget, wrong build, non-executable stub
   page under HVCI, or a register contract you cannot satisfy ⇒ call
   directly (or not at all) and log the refusal in lab. A half-spoofed
   frame is worse than an honest one.

Gadget anatomy (what to look for when disassembling a candidate):

```
; one common epilogue shape inside ntoskrnl (.text):
pop     rbx            ; 5B                      restore callee-saved
add     rsp, 20h       ; 48 83 C4 20            release locals
ret                    ; C3
; your stub pre-loads the stack so this sequence lands the walker
; on the next frame as if the caller chain were pure ntos.
```

The exact `add rsp` size is read off the disassembly of *your* build's
chosen gadget — never copied from a writeup for another build.

### Worked Example 1 — gadget scanner with fail-closed rules

```cpp
// kernel/src/gadget.cpp — resolve once at DriverEntry (PASSIVE_LEVEL)
#include <ntifs.h>
#include <stdint.h>

struct GadgetInfo {
    uint64_t va = 0;          // ntos VA of the epilogue entry point
    uint8_t  rspAdjust = 0;   // imm8 of `add rsp, imm8` before the ret
    uint32_t popMask = 0;     // callee-saved regs popped before the adjust
};

static bool TryParseEpilogue(const uint8_t* p, GadgetInfo& g) {
    // Decode a short window: optional pops (0x58..0x5F, with REX.B
    // variants) then `48 83 C4 imm8` then `C3`. Anything else rejects.
    // Full length decoding lives in your disassembler helper; this
    // sketch shows the acceptance contract, not a shortcut decoder.
    uint32_t mask = 0; int i = 0;
    while (p[i] >= 0x58 && p[i] <= 0x5F) { mask |= 1u << (p[i] - 0x58); ++i; }
    if (!(p[i] == 0x48 && p[i+1] == 0x83 && p[i+2] == 0xC4 && p[i+4] == 0xC3))
        return false;
    g.popMask = mask; g.rspAdjust = p[i+3];
    return true;
}

bool ResolveGadget(const uint8_t* ntosText, SIZE_T textSize,
                   uint64_t ntosBase, GadgetInfo& out) {
    GadgetInfo found; int matches = 0;
    for (SIZE_T off = 0; off + 8 < textSize; ++off) {
        GadgetInfo g{};
        if (TryParseEpilogue(ntosText + off, g)) {
            ++matches;
            found = g; found.va = ntosBase + off;
        }
    }
    if (matches != 1) return false;   // body rule: ambiguous => refuse
    out = found;                       // cache with the build key (step 3)
    return true;
}
```

In production the window decode is done by a real length disassembler
over section-bounded `.text` only (never a raw dump scan that can match
data), and the winner is eyeballed once in WinDbg (`u nt+<rva>`) before
the build ships a signature entry for it.

### Worked Example 2 — stub call site and before/after stack capture

```cpp
// kernel/src/stub.asm (MASM sketch) — contract: rcx..r9/stack args in,
// callee-saved preserved, rax documented as clobbered by the transfer.
; SpoofCall:  rcx = target fn, rdx/r8/r9 = first args (already set by caller)
; Frame:      [rsp]      return slot := gadget VA (the frame walkers will read)
;             [rsp+8..]  slots for the gadget's pops + rspAdjust compensation
SpoofCall PROC
    push    rbx                     ; save callee-saved we will touch
    sub     rsp, 28h                ; shadow space + frame slots (per contract)
    mov     rax, qword ptr [GadgetVa]   ; resolved at entry, in data
    mov     qword ptr [rsp + 20h], rax  ; synthetic return address
    ; place target in a register the transfer may use, then jmp (not call):
    ; the real function's `ret` pops the gadget VA, and the gadget's
    ; pops/add-rsp unwind into the caller's ntos-looking chain above.
    mov     rax, rcx
    jmp     rax
SpoofCall ENDP
```

Verification capture (lab, kernel debugger attached):

```
0: kd> .reload
0: kd> bp yourdriver!LabCaptureStack      ; your test routine triggers a walk
0: kd> g
breakpoint hit                          ; direct-call baseline first:
0: kd> k                                 ; top frame = yourdriver!...  (documented "before")
0: kd> bp yourdriver!LabCaptureViaSpoof
0: kd> g
0: kd> k                                 ; top frames = ntos/gadget (documented "after")
```

Ship the before/after `k` output in the design note. The body's agent
contract requires exactly this: scanner + stub + before/after example,
no one-liner "magic spoof".

### Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Stack shows your driver anyway | Spoofed edge is not the sampled edge, or capture happens in a context above the stub (NMI interrupt frame shows the interrupted thread's *current* RIP chain) | Re-check the named edge from AC surface notes; capture in the same context the AC uses (APC/DPC/NMI) in lab |
| Crash on return from the spoofed call | `rspAdjust` mismatch: gadget pops/adds a different amount than your frame reserved | Read the adjust imm8 off *this* build's gadget disassembly; align frame slots to `popMask + rspAdjust` exactly |
| Callee receives garbage arguments | Transfer clobbered an argument register (classic `rax` mistake is harmless; clobbering `r8`/`r9` is not) | Audit the stub against the target's prototype; save/restore every non-argument register you touch |
| Deeper frames look fabricated after the gadget | Synthetic chain does not continue into a real ntos caller | Choose a gadget whose epilogue belongs to a function with a plausible caller chain at that IRQL/context; do not invent frames beyond the gadget |
| Resolver finds zero gadgets after update | Pattern/byte shape changed with the cumulative update | New per-build signature entry after disassembling the new `ntoskrnl`; fail closed until then |
| Resolver finds many gadgets | Window pattern too loose (data matches, short pops everywhere) | Restrict to `.text`, require the full pops+adjust+ret shape, length-decode; still refuse if >1 candidate survives pinning |
| Works at PASSIVE, breaks from DPC | Frame uses pageable memory or waits at raised IRQL | Stub and its data must be nonpaged; no allocation or waits inside the spoofed path |
| HVCI machine refuses stub execution | Executable page policy blocks the stub mapping | Detect and report (body's PTE note applies identically); do not retry with weaker page flags |

### Verification harness / checklist

1. Gadget provenance: `u` disassembly of the chosen VA recorded in the
   signature pack note; exactly one match on this build; build key stored.
2. Register-contract unit test (lab): call a test callee through the stub
   with sentinel values in every argument register and callee-saved
   register; all sentinels intact on return, return value correct.
3. Before/after capture: `k` output in the *sampled* context shows the
   driver frame gone from the top of the stack and an ntos/gadget chain
   in its place; deeper frames remain coherent (no fabricated jumps).
4. Stress: named edge hammered from multiple threads/APCs for 5 minutes;
   zero crashes, zero stack-corruption bugchecks.
5. Negative tests: break the signature in lab → load/call refuses
   cleanly; point the stub at a wrong-build gadget VA in lab → fails
   closed, machine survives (snapshot ready).
6. Driver Verifier basic soak with the spoofed edge active.
7. Regression: ping gate and body verify table still pass (`pte-hook-engine`);
   spoofing must not change protocol behaviour.
8. Release sweep: scanner/stub present, debug capture routine compiled
   out, no "undetectable" language in any artifact.

### Limits and failure modes

- The spoof hides *return frames on named edges*. It does not hide
  module lists, pool tags, loaded-module records, threads, callbacks,
  device objects, or the PTE trampoline — the body lists these
  explicitly, and the combine matrix below is how they are addressed.
- A walker that validates frames against unwind info (`.pdata`) can
  still flag a synthetic chain: the gadget VA belongs to a real ntos
  function, but the *call site relationship* between that function and
  your caller is invented. Capable walkers cross-check; expect the
  spoof to raise the cost of detection, not to end it.
- NMI capture observes the interrupted state of a thread; if the sampled
  thread is inside your handler (not at the spoofed call edge), the
  top frames are yours regardless of return-address cosmetics.
- Frame forgery is unforgiving: one wrong slot and the "return" lands
  in the middle of stack data. Every spoofed edge is a permanent
  maintenance obligation per Windows build.
- Deep stacks through the stub complicate crash analysis: a bugcheck
  dump may show a misleading top frame. Keep a lab-only
  `SpoofCall -> real caller` mapping note so dumps stay debuggable.

### Combine matrix

| Need | Combine with | Order / gate |
|---|---|---|
| Walked edges on the comm path | `pte-hook-engine` | Bridge first; spoof the handler's sensitive calls after ping gate |
| Overall stack posture | `kernel-cheat-pipeline`, `ring0-kernel-cheat` | Spoof is a refinement slice, after cleaner |
| Forensic leftovers spoofing cannot fix | `driver-trace-cleaner` | Cleaner once post-map; spoof does not substitute |
| AC that also inspects modules/threads | `ac-surface-map`, `kernel-ac-study` | Measure the full surface; spoof covers one row of it |
| Integrity-based detection instead | `ept-stealth-hooks` | Different mechanism; escalate on evidence, not by stacking both blindly |
| Callback-delivered sampling | `callback-stripper` | If the walker is callback-driven, removing the sampler may obsolete the spoof |

### Addendum — gadget acceptance checklist (fill per build)

| Check on the chosen VA | Pass condition |
|---|---|
| Location | Inside 
toskrnl .text, in signatures/<build>.json with its RVA |
| Shape | pops (recorded mask) -> dd rsp, imm8 (recorded imm8) -> 
et |
| Uniqueness | Exactly one candidate passes the full decoder on this build |
| Frame fit | Stub frame slots = popped registers + 
spAdjust, no overlap with shadow space |
| Capture | Before/after k frames recorded in the sampled context (APC/DPC/NMI as named) |
