---
id: minivisorpkg-patterns
name: minivisorpkg-patterns
description: Patterns from tandasat/MiniVisorPkg — UEFI EDK2 hypervisor that intercepts Windows boot and stays in Ring -1. Trigger on MiniVisorPkg, MiniVisor, EDK2 hypervisor, boot interception.
---

# MiniVisorPkg Patterns

## Goal
EDK2 boot-intercept HV patterns.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Package build; boot insertion documented; VMX root lifetime.

## Verification
Windows boots under HV.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Platform specific.

## Combine with
`vmx-vmcs-control`.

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


## Maturity appendix — minivisorpkg-patterns

### Repo map
MiniVisorPkg is studied as an EDK II *package* that produces a UEFI application/firmware component, intercepts the Windows boot chain, virtualizes the processors, and hands `winload.efi` (or the boot manager path) a machine that is already under a hypervisor. Read it in boot order, because correctness depends on firmware phase:

| Phase / area | EDK2 names to locate | Lifetime | What breaks if misread |
|---|---|---|---|
| Package scaffolding | `MiniVisorPkg.dec`, `.dsc`, `.fdf`, library classes/`INF` files | Build-time structure | Package silently excluded from the firmware image or built for the wrong arch |
| DXE entry | `DXE_DRIVER` / `UEFI_APPLICATION` module entry (`UefiMain` / `DriverEntrypoint` style) | Runs under DXE core with boot services available | Calling ExitBootServices-era APIs before they exist, or paging assumptions from a secure-boot image built differently |
| Boot-device / protocol use | `EFI_BOOT_SERVICES`, loaded-image protocol, device path for the Windows EFI system partition | Pre-`ExitBootServices` only | Protocol handles invalidated after `ExitBootServices` cause immediate faults with no OS console to explain them |
| Boot handoff interception | Chain-load or patch of `Bootmgfw.efi` / path to `winload.efi`, `EFI_LOADED_IMAGE_PROTOCOL` for the image being started | The interception moment | Starting the wrong image, or starting `winload` twice with inconsistent memory map |
| Memory-map capture | `EFI_MEMORY_DESCRIPTOR` array from `GetMemoryMap`, `ExitBootServices` retry loop | Must be final before virtualization | Virtualizing with a stale map: OS later allocates a page your hypervisor also owns |
| Virtualization core | VMXON/VMCS/EPT setup here or in a linked hypervisor library | Root mode for the machine's life after handoff | Core assumes firmware paging still exists after `winload` rebuilt page tables |
| ExitBootServices hook point | Implementation that runs at/after the point `winload` calls `ExitBootServices` | One-shot to runtime transition | If you miss the real call, firmware boot services memory is reclaimed under you |

The package-level discipline is the point of this repo family: an EDK2 package declares dependencies, library classes, and GUIDs in `.dec`/`.inf` files, and firmware correctness is a linking/packaging property, not only a C-code property. When you read a MiniVisorPkg-derived tree, read the `.dsc` for `ACTIVE_PLATFORM`/`TARGET`/`TARGET_ARCH`, the `.fdf` for what actually lands in the flash/ESP image, and the module `INF` for `BASE_NAME`, `FILE_GUID`, `MODULE_TYPE`, and library list before reading any handler code. A handler that is not in the FDF flash map does not exist at runtime, however correct it looks.

### Prerequisites and environment matrix
| Item | How to obtain | Consequence for this pattern |
|---|---|---|
| Firmware type (UEFI vs legacy/CSM) | `msinfo32` BIOS mode; firmware setup screen | EDK2 UEFI application path is meaningless on legacy boot; stop at the gate |
| Secure Boot state and enrolled keys | `msinfo32` Secure Boot State; `Confirm-SecureBootUEFI` in PowerShell | An unsigned/OVMF-signed `EFI_APPLICATION` will not chain-load under enforced Secure Boot — lab images normally use OVMF with Secure Boot off or test keys enrolled by the operator |
| VMX/EPT processor support | CPUID leaves 1/7 from a lab loader or firmware log | No VMX → the interception builds and boots Windows, then fails at the first `VMXON` with no useful OS-level error |
| EDK2 build environment | Python 3, NASM (IA32/X64 assembler), C compiler for the host tools, `BaseTools` for your EDK2 pin | BaseTools version skew produces inscrutable `.dsc` parse failures; pin the EDK2 tree to the package's era |
| Target firmware image | OVMF `.fd` (QEMU) or vendor firmware with a writable ESP path for lab | Vendor firmware writing is a brick risk; develop against OVMF/QEMU first, always |
| Windows boot chain layout | ESP `EFI\Microsoft\Boot\bootmgfw.efi`, `BCD` store, `winload.efi` location after BCD resolves | Your interception target is whichever image the boot manager actually starts; BCD edits are machine state, record them |
| ExitBootServices caller | `winload.efi` (and `winresume.efi` on resume paths) | Hibernation/resume re-enters firmware services differently; a hypervisor installed only on cold boot has a resume hole |
| Lab recovery | QEMU snapshot, ESP backup on removable media, firmware settings screenshot | A bad boot entry that loops firmware is recoverable only from outside the guest |


### How to read the repo
1. Read `MiniVisorPkg.dec` first: package GUID, library-class declarations, PCDs (Protocol/Feature/Debug). PCD defaults are where boot-path switcheshide (for example, which boot image name to intercept). If a switch is a PCD, the FDF/DSC value at build time — not the `.dec` default — is the truth.
2. Read the module INF: `MODULE_TYPE` (`UEFI_APPLICATION` vs `DXE_DRIVER` vs `DXE_RUNTIME_DRIVER`), entry-point library (`UefiApplicationEntryPoint` etc.), and the `Protocols`/`Guids`/`Pcd` sections. The entry-point library tells you who calls your first line of code and what runtime context you are in.
3. Trace DXE execution order: the DXE core dispatches drivers by dependency (DEPEX) and protocol availability. A hypervisor component that needs a protocol produced by a storage or network driver must declare that dependency or tolerate running before it exists.
4. Find every `gBS->` call (BootServices table) and classify it: pre-`ExitBootServices` only, or callable in a runtime hook. BootServices pointers (`AllocatePages`, `LoadImage`, `StartImage`, `GetMemoryMap`, `ExitBootServices` itself) become invalid the moment the OS takes over; any code path that can execute after handoff must not touch them.
5. Read the interception sequence as a state machine: locate boot image → load/chain it → capture memory map → `ExitBootServices` (with the EDK2 retry pattern: map-key invalidation means re-fetch map and retry) → virtualize → start image. Mark which step owns error recovery; after `ExitBootServices` succeeds there is no firmware to call for help.
6. Read the virtualization core as a guest it will no longer see: after handoff, firmware paging, firmware memory allocations, and UEFI runtime services are the OS's view. Your EPT/identity assumptions must be built from the captured memory map and CPUID, not from `AllocatePages` results you can no longer trust.


### Implementation playbook
**Step 1 — Package before code.** Create/verify the `.dec` (package GUID, library classes, PCDs), the module `.inf` (entry point, libraries, protocols consumed/produced, depex), the `.dsc` build rules for your TARGET_ARCH, and the `.fdf` flash/ESP layout. Build an empty application that prints via `PrintLib`/`DebugLib` and exits; only then add interception. The empty build proves BaseTools, compiler, and image signing/layout in one step.

**Step 2 — Enumerate boot services explicitly.** In DXE before handoff, resolve: loaded-image protocol for the executing image (your own device path), `SimpleFileSystem` on the ESP volume, and the boot-manager image path from the boot order / BCD. Do not assume `\EFI\Microsoft\Boot\bootmgfw.efi` is the executed path on every install; Windows Boot Manager can chain through `bootmgfw.efi` → `winload.efi` resolved by BCD, and your hook must be on the image that actually starts the OS kernel.

**Step 3 — Capture the memory map with the retry loop.** Call `GetMemoryMap` with a generously sized buffer; `ExitBootServices(mapKey, descriptor)`. On `EFI_INVALID_PARAMETER` from a stale map key, re-fetch and retry — a bounded number of times (firmware events can invalidate repeatedly; unbounded retry is a hang with a log line). Preserve the final descriptor array, descriptor size (`DescriptorSize` from the map call, never hard-code `sizeof(EFI_MEMORY_DESCRIPTOR)`), and map key in your reserved region. Descriptor size differs across firmware; hard-coding it is the classic EDK2 porting bug.

**Step 4 — Reserve hypervisor memory below the map's reclaim line.** Allocate hypervisor images, EPT structures, stacks, and VMCS objects from memory typed so `winload`/the OS will not reuse them (loader/runtime regions per the captured map and your allocation calls made *before* the final `ExitBootServices`). After the final map is frozen, your allocations must already be reflected in it; allocating afterward means the OS page allocator can hand your VMCS page to a driver.

**Step 5 — Virtualize at the handoff boundary.** Execute VMX bring-up (feature checks, per-CPU VMCS/EPT construction from the frozen map, `VMXON`/`VMLAUNCH` or hypervisor-library equivalent) at the point where firmware execution is ending and OS execution has not yet rebuilt state. From this point, no BootServices calls, no `Print`, no firmware paging assumptions. Every diagnostic after this line goes to a preallocated serial/IO buffer or nowhere.

**Step 6 — Chain-load semantics.** If intercepting via `LoadImage`/`StartImage` on the boot image: preserve the loaded-image device path and system table you were handed, start the image exactly once, and treat `StartImage` return as terminal (a returned boot image means boot failed; log to your preallocated buffer, because the console may already be gone). If intercepting by replacing/wrapping the boot file on the ESP, record the original filename/state in lab notes and provide the one-line restore (`ren` back on the ESP from a recovery environment) before first test boot.

**Step 7 — Runtime services boundary.** UEFI runtime services (`gRT`) survive `ExitBootServices` with restrictions (runtime regions in the map, runtime-driver attributes). A hypervisor that needs to persist across OS runtime must respect which firmware regions are runtime-callable; scribbling over a runtime-services region to store hypervisor state is discovered later as a Windows bugcheck in code that looks unrelated.

EDK2 protocol/service names to keep straight while reading: `gBS->LocateProtocol`, `gBS->HandleProtocol`/`OpenProtocol`, `gBS->LoadImage`, `gBS->StartImage`, `gBS->GetMemoryMap`, `gBS->ExitBootServices`, `gBS->AllocatePages`/`FreePages`, `gBS->SetWatchdogTimer` (a hung boot with watchdog enabled reboots without a trace — in lab images, disabling or petting the watchdog during bring-up is legitimate diagnostic hygiene), `gRT->GetVariable`/`SetVariable` for BootOrder/BCD-adjacent state, and `EFI_LOADED_IMAGE_PROTOCOL` fields `ParentHandle`, `SystemTable`, `DeviceHandle`, `FilePath`, `ImageBase`, `ImageSize` when reasoning about who started whom.


### Worked Example 1 — Interception point selection: bootmgfw vs winload
Problem: two different interception points both "work" in screenshots. Only one survives BCD changes, hibernation resume, and Windows updates replacing the boot files.

Analysis:
- Hooking/wrapping `bootmgfw.efi` (Boot Manager) intercepts early: you see BCD parsing and can redirect the OS loader path. Costs: Boot Manager owns the transition to `winload.efi` and to `winresume.efi`; a hibernated system resumes through the resume path, and an interception that only handles the cold-boot branch leaves resume unvirtualized or broken.
- Hooking at `winload.efi` start (OS loader) is later and closer to kernel handoff: memory map, boot parameters, and the kernel image are all in play, and `ExitBootServices` is imminent and owned by this image. The hypervisor installed here sees the machine in almost-OS state, which is what most Ring -1 designs actually need.

Decision procedure:
1. On the lab machine, dump the boot chain (`bcdedit /enum all`, ESP file listing with hashes) and record which files Microsoft's servicing replaced at the last cumulative update. Any interception that overwrites a servicing-replaced file will be silently reverted by the next update — plan for re-application or choose the point that survives file replacement.
2. Test both cold boot and hibernate→resume in QEMU. The resume test is the discriminator: note exactly which firmware image executes on resume and whether your virtualization runs there.
3. Pick the point that (a) executes on both paths or explicitly documents the resume gap, (b) survives a Windows update file replacement or has a re-apply step in BRINGUP.md, and (c) still precedes the final `ExitBootServices`.

Check that settles it: after boot, a hypercall/presence probe from a guest driver returns success on cold boot *and* after resume, with the same hypervisor build ID. Anything less is a partial interception.

### Worked Example 2 — ExitBootServices memory-map freeze
Problem: virtualizing from a memory map fetched minutes earlier (or with a hard-coded descriptor size) produces a hypervisor whose EPT omits a just-allocated region; Windows then allocates that region and the EPT view and OS view diverge.

Procedure:
1. Before the handoff sequence, allocate all hypervisor memory (images already loaded, EPT tables, stacks, VMCS, log ring) via `AllocatePages` so the allocations appear in the map.
2. Fetch the map into a preallocated buffer sized with headroom (descriptor count grows between calls as firmware allocates; `GetMemoryMap` returning `EFI_BUFFER_TOO_SMALL` with a required size is normal — grow and retry, bounded).
3. Call `ExitBootServices` with the fresh map key. On failure, loop to step 2 with a hard bound (for example 8 attempts) and log the map key and descriptor count per attempt to the DEBUG serial port in lab builds.
4. On success, copy the final map (using the returned `DescriptorSize` and `DescriptorVersion`) into your reserved region and build EPT/identity structures from the copy. Never retain the firmware's pointer.
5. Sanity-check the frozen map: total usable RAM regions cover the range `winload` will place the kernel in; runtime-reserved regions are marked and excluded from general EPT RAM assumptions where your design requires it; no hypervisor allocation overlaps a `LoaderData`/`LoaderCode` region the OS believes it owns for boot parameters.

Failure signature this prevents: "boots fine in QEMU with the small OVMF memory map, triple-faults on the vendor firmware image" — almost always a DescriptorSize or stale-map-key bug, exposed only when the real firmware's map is larger and busier.

### Troubleshooting table
| Symptom | Likely cause | First check | Fix direction |
|---|---|---|---|
| Package builds, not present in firmware image | Module not referenced in FDF/DSC or wrong `MODULE_TYPE` | FDF flash map / ESP contents for your `FILE_GUID` | Add module to the correct FDF section; verify with the built image listing, not the build log alone |
| `LoadImage` returns Security Violation | Secure Boot policy rejects the image (unsigned or wrong signer) | `Confirm-SecureBootUEFI`, image signature (`signtool`/`sbverify` class tooling on the ESP file) | Lab: OVMF + test keys or Secure Boot off, recorded in ENVIRONMENT.md — never "fix" by patching firmware policy in notes meant for another machine |
| Hang with no serial output after some point | DEBUG output after `ExitBootServices`, or watchdog expiry | Last DEBUG line versus the handoff step in playbook | Move diagnostics to preallocated buffer before freeze; handle watchdog explicitly in lab |
| `ExitBootServices` keeps failing | Map key invalidated by an event/allocation between fetch and call | Allocation calls and timer/event activity in the loop | Bounded retry loop; remove allocations between final fetch and call |
| Works in QEMU, faults on vendor firmware | `DescriptorSize` hard-coded; firmware memory layout differs | Print `DescriptorSize`/`DescriptorVersion` per firmware | Use returned descriptor size everywhere; re-derive reserved regions from that machine's map |
| Cold boot virtualized, resume not | Interception only on `winload` cold path, resume uses `winresume` path | Hibernate→resume boot-chain trace | Handle resume image or document the gap as a hard limit |
| Windows update breaks boot interception | Servicing replaced `bootmgfw.efi`/`winload.efi` on ESP | ESP file hashes versus BRINGUP.md baseline | Re-apply interception step; add hash check to the bring-up script |
| OS allocates over hypervisor memory weeks later (lab) | Hypervisor pages typed as reclaimable in the frozen map | Map types for your allocations after freeze | Allocate before freeze with types the OS loader respects; audit post-update maps |

### Verification harness/checklist
- [ ] Empty `UEFI_APPLICATION` builds for X64 DEBUG, appears in the produced image (FDF check), and prints one DEBUG line on serial under QEMU/OVMF.
- [ ] BootServices enumeration logged pre-handoff: loaded-image device path, ESP volume, boot image path actually started.
- [ ] Memory-map freeze logs `DescriptorSize`, `DescriptorVersion`, region count, and attempt count; no hypervisor allocation made after the final fetch.
- [ ] Interception runs on cold boot and on hibernate→resume; guest presence probe returns the same build ID both times.
- [ ] Windows boots to desktop under the hypervisor; `winver`/build and Secure Boot state recorded for the exact image tested.
- [ ] ESP restore tested: remove interception (rename/restore original boot file) and boot clean Windows firmware path.
- [ ] Servicing resilience: apply a cumulative update in the lab VM (or simulate by replacing ESP boot files with stock copies) and confirm the BRINGUP re-apply step works.
- [ ] Watchdog behavior recorded (enabled/disabled in lab image); no unexplained reboot loops during a 10-minute idle soak.

### Limits and failure modes
Firmware is the least portable layer in this stack. OVMF/QEMU success proves the EDK2 logic; it proves nothing about a vendor AMI/Insyde firmware's DEPEX ordering, protocol production, console behavior, or memory-map quirks. Treat vendor-firmware bring-up as a separate qualification with its own ENVIRONMENT.md. Secure Boot is a hard gate, not a speed bump: an interception design that requires disabling Secure Boot is a lab-only design, and claiming otherwise in ship notes is a defect this skill's reviewers should reject on sight (see `secure-boot-tpm-surface`).

Persistence limit: hypervisor residence across firmware phases depends on the memory map and on Windows not reclaiming your pages. Any Windows feature that re-initializes firmware runtime state (firmware update capsule processing, HVCI enablement at runtime, certain resume paths) is a re-qualification trigger. Hibernate/resume is a first-class test case, not an afterthought, because it re-executes firmware code paths your cold-boot interception may never see.

### Combine matrix
| Need | Combine with | Why |
|---|---|---|
| VMCS/EPT field correctness once virtualized | `vmx-vmcs-control`, `hypervisor-ring-minus1` | This package gets you to Ring -1; those keep you correct there |
| Small shared HV core used by the firmware component | `barevisor-patterns` | Same-core UEFI+Windows loaders; avoids duplicating VMX bring-up |
| Type-2 alternative when firmware interception is unnecessary | `matrix-rs-patterns`, `hvpp-patterns` (via repo index) | A Windows-loaded HV avoids boot-chain fragility entirely |
| Secure Boot / signing reality for the produced image | `secure-boot-tpm-surface`, `driver-signature-surface` | Which signatures the firmware will accept is platform policy |
| Guest-side driver/hypercall client | `uefi-hypervisor-bridge` | Ring -1 to Ring 0 ABI once Windows is up |
| Deciding whether boot interception is justified | `game-security-layer` | Cheapest-ring analysis; firmware interception is rarely the cheapest answer |
