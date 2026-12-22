---
id: cheat-programming
name: cheat-programming
description: Language and toolchain craft for cheat development. C C++ for kernel and high-performance usermode, C# for managed overlays or injectors, Java Kotlin for Android/mobile game targets, JavaScript for browser or Electron based tools. Focus on performance, obfuscation, direct syscalls, ImGui DX overlays, reflective loading. Trigger on C++, C#, Java, Kotlin, JavaScript, ImGui, overlay, injector, reflective DLL, syscall, cheat code, managed cheat.
---

# Cheat Programming

## Goal
Language/toolchain defaults for shipping cheats.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Pick language by layer; full build commands; fail-closed comms; no stubs.

## Verification
Project builds clean.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Managed code not for kernel.

## Combine with
`kernel-cheat-pipeline`, `rust-esp-overlay`.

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

## Mature expansion: Cheat programming — language & toolchain craft

### Prerequisites and environment matrix (this skill)

| Item | Required value | Why it gates the work |
|---|---|---|
| Layer assignment | Each component pinned to exactly one language before code: kernel = C/C++ or Rust (WDK), usermode hot path = C++, managed UI/injector = C#, mobile target logic = Java/Kotlin, browser/Electron tooling = JavaScript/TypeScript | The body Procedure ("pick language by layer") is an architecture decision; mixing layers mid-file (C# calling kernel-shaped logic, JS touching offsets) produces untestable hybrids |
| Toolchain pins | Exact versions: MSVC toolset + Windows SDK + WDK (kernel), CMake generator, .NET SDK (C#), JDK/Android Gradle (mobile), Node (JS) — recorded in ENVIRONMENT.md | "Builds clean" (body Verification) is meaningless without pins; WDK and SDK mismatches are the #1 cause of "compiles on my machine" kernel trees |
| Shared contract | `shared/protocol.h` (or language equivalent) as the *only* cross-language data contract, with size/alignment asserts both sides | Every cross-boundary bug in this field's history is, at root, two languages disagreeing about a struct |
| Build entry point | One documented command per component from a clean tree (body: ship the build system with the code) | A skill that cannot give the exact command has not finished its work; "open the solution and press F5" is not a build |
| Warning policy | `/W4 /WX` (MSVC), `-Wall -Wextra -Werror` equivalents, kernel `/GS` retained — warnings as errors in the documented build | Suppressed warnings in memory code are tomorrow's corruption bugs with the lights off |
| Runtime constraints | Per layer: kernel latency/IRQL rules (body), usermode hot-loop allocation rules, managed GC pause budget, mobile thermal/JNI cost | Language choice without the constraint budget it must live inside is astrology; the budget rows above are where each example below is judged |

Body Limits restated as the matrix's spine: **managed code is not for kernel.** C# (CLR), Java/Kotlin (ART/JVM), and JavaScript (V8/SpiderMonkey) never enter Ring 0; their role is usermode/UI/injector/tooling. Kernel is C/C++ (WDK) or Rust (windows-drivers-rs). Everything below follows from that one row.

### Reference repositories — how to read them

Only repos already indexed in the body, read for the toolchain layer each teaches:

- **https://github.com/build-cpp/wdk_template** — the C++ default: CMake-first WDK tree, shared header placement, no legacy monolithic solution. Read it as the template for both kernel and usermode C++ targets in one tree; Example 1 is shaped after it.
- **https://github.com/microsoft/windows-drivers-rs** — the Rust kernel default: crate layout, `wdk-sys`/`wdk-build` glue, sample drivers. Read for packaging discipline (`.inf`, signing hooks, `cargo` profiles for kernel) when the team chooses Rust for the payload.
- **https://github.com/apriorit/wdm-driver-example-rs** — the minimal Rust WDM entry/unload/INF skeleton with cargo-make. Read as the "smallest thing that builds and unloads" baseline before any subsystem (PTE/physical/cleaner) is added.
- **Hypervisor repos in the body index (barevisor, hvpp, illusion-rs, matrix-rs, HyperPlatform, MiniVisorPkg, Bareflank)** — relevant to this skill only as *language/toolchain evidence*: hvpp shows production C++ Type-2 structure, illusion-rs/barevisor/matrix-rs show Rust HV structure. Read for project layout and build hygiene, not for cheat features.
- **Canonical vendor docs**: Microsoft Learn (WDK/MSVC/CMake integration, P/Invoke marshaling, Direct3D 11), the Rust Windows crate docs for usermode interop, Android NDK/JNI documentation for mobile, Node/V8 API docs for JS tooling. Language-interop rules (string marshaling, struct packing, calling conventions) come from these, never from copied snippets.

Reading rule for this skill: before adopting any repo's build files, rebuild it from a clean checkout with the documented command. If it does not build clean with warnings-as-errors, it is a reference for *reading*, not a foundation for shipping.

### Implementation playbook

From the body Procedure — *Pick language by layer; full build commands; fail-closed comms; no stubs* — as a decision procedure:

1. **Assign layers first, write the matrix.** Kernel driver: C++ (wdk_template) unless the project already standardises on Rust (windows-drivers-rs). External client hot path (entity reads, projection, aim): C/C++ — predictable latency, zero GC, direct `protocol.h` sharing. Overlay *rendering*: C++ DX11+ImGui (per `rust-esp-overlay`); overlay *shell/config UI*: optionally C# hosting a native render surface, but never two renderers fighting over one window. Injector/loader tooling: C# acceptable (Win32 via P/Invoke, fast to write) provided the *payload* boundary is C++ and marshalling is explicit (Example 2). Android/mobile targets: Kotlin UI + Java/Kotlin logic, native (NDK C++) only where per-frame math demands it, JNI crossings batched. Browser/Electron tools: TypeScript/JS for automation/UI, native addons only behind a narrow, tested interface.
2. **Freeze the shared contract before either side.** `shared/protocol.h` (C/C++) or its generated equivalent for C# (`[StructLayout(LayoutKind.Sequential, Pack = 8)]` + `Marshal.SizeOf` asserts in a startup self-test) and Rust (`#[repr(C)]` + `core::mem::size_of` asserts). Contract change process: bump version, update asserts, rebuild both sides — the `driver_prompts` ping negotiation is the runtime backstop.
3. **Scaffold the build, prove empty-green.** Single root command per component (Example 1) building Debug and Release from clean, warnings-as-errors. Kernel: CMake + WDK (wdk_template shape) producing `.sys`; Rust kernel: `cargo build` via windows-drivers-rs/wdm-driver-example-rs flow. Do not add features to a tree that is not yet empty-green.
4. **Hot-path rules by language.** C++ usermode: no allocations in the entity/render loops after warm-up (reserve once), no exceptions across module boundaries, RAII for every handle/device, `std::span`-style bounds-checked views at API edges. Kernel C++: body IRQL/pageability rules, `/GS`, non-pageable hot sections. Rust kernel: `unsafe` blocks individually justified in comments; safe-Rust idioms do not transfer to raw kernel pointers — audit accordingly. C#: no per-frame allocations in any loop that touches the game at rate; P/Invoke signatures hand-checked against `protocol.h` sizes; `Span<T>`/`Memory<T>` at boundaries instead of `byte[]` churn. Kotlin/Java: batch JNI/native crossings; never per-entity JNI calls in a frame loop. JS: no native-addon call per entity per frame; batch into typed arrays.
5. **Direct syscalls — deliberate, not decorative.** Relevant where usermode↔kernel visibility matters (body description names it). Rules: syscall numbers resolved at runtime from a clean `ntdll` copy on the *current* Windows build (never a hardcoded table from another build); stubs generated/assembled in the C++ component only (managed layers cannot issue raw syscalls — calling them "direct syscall" in C# is a category error); fallback to Win32 API on resolution failure, logged in lab. If the threat model does not name a usermode-hook surface the syscall bypasses (`ac-surface-map`), do not pay the fragility cost.
6. **Reflective/manual loading — boundary rules.** Where the load path is manual-map/reflective (body description), the loader is C++ (position-independent payload constraints, no CRT assumptions in the mapped image), and the *tooling* that drives it may be C#. Payload entry contract (`DllMain`-equivalent with explicit init/teardown exports) is part of the shared contract from step 2. Teardown symmetry is reviewed like the driver's: a loader with no unload path fails body Definition of done.
7. **Obfuscation posture — honest scope.** Compiler-level: `/O2` (or `/Os` where size matters), symbol stripping for release binaries, separate PDB handling. Source-level string/constant obfuscation only where a named surface justifies it (`ac-surface-map`): blanket obfuscators break kernel signing/debug flows and multiply build fragility. Renaming your own binary/`DeviceName` strings is hygiene, not invisibility, and is documented as such.
8. **ImGui/DX overlay toolchain.** Pin Dear ImGui version (vendored submodule or package with exact version), pin DX11 backend files from that version's examples, build fonts once. C# overlays hosting ImGui need a native binding layer — that binding is C++ (step 1); do not hand-roll a second renderer in managed code for per-frame draws.
9. **Fail-closed comms in every language.** Timeouts on every cross-boundary call, status enums not exceptions/booleans at the protocol edge, backoff owned by the client loop (`usermode_client_prompt`), lab-only logging compiled behind a flag that release builds cannot enable by accident (separate CMake option, asserted off in Release).
10. **Ship check.** From a clean clone in a fresh VM matching ENVIRONMENT.md pins: run the documented commands, run the verification harness, record outputs. If step 10 needs a machine state step 3 did not create, the documentation is wrong — fix the docs, not the reader's machine.

Language-selection quick reference (the matrix from step 1, condensed):

| Layer | Default | Alternative | Never |
|---|---|---|---|
| Kernel driver | C++ (WDK/CMake) | Rust (windows-drivers-rs) | C#, Java/Kotlin, JS |
| External client core | C++ | Rust (usermode, `windows` crate) | JS per-frame loops |
| Overlay render | C++ DX11 + ImGui | C++ DX9/DX12 where title demands | Managed per-frame draws |
| Injector/loader UI | C# | C++ console | JS driving kernel writes |
| Android game logic | Kotlin/Java + NDK hotspots | Pure native NDK | Per-entity JNI in frame loop |
| Browser/Electron automation | TypeScript/JS | Native addon (narrow) | JS reading raw structs by offset math |

### Worked example 1 — full build command set (C++ tree, wdk_template shape)

```cmake
# CMakeLists.txt (root) — one tree, kernel + usermode + shared contract. Shape after build-cpp/wdk_template.
cmake_minimum_required(VERSION 3.24)
project(archive LANGUAGES CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Shared contract: ONE header, both sides. Asserts in it fail the build on drift.
add_library(shared_contract INTERFACE)
target_include_directories(shared_contract INTERFACE ${CMAKE_CURRENT_SOURCE_DIR}/shared)

# Usermode client (external). Warnings as errors; Release is the shipped artefact.
add_executable(client src/main.cpp src/driver_comm.cpp src/snapshot.cpp)
target_link_libraries(client PRIVATE shared_contract d3d11 dxgi)
target_compile_options(client PRIVATE /W4 /WX /permissive-)

# Kernel payload (lab build via test-signing; production signing is a documented external step).
# FILL: enable only with the matching WDK:  find_package(WDK REQUIRED) per wdk_template.
# add_library(payload SHARED kernel/driver_entry.cpp)  # .sys via WDK toolchain rules in wdk_template
# target_link_libraries(payload PRIVATE shared_contract)
# target_compile_options(payload PRIVATE /W4 /WX /GS)
```

```powershell
# Documented commands (from clean tree, version pins in ENVIRONMENT.md):
cmake -S . -B build -A x64 -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release --parallel
# Expected: client.exe + (with WDK) payload.sys link with ZERO warnings (/WX).
# Rust kernel alternative (windows-drivers-rs / wdm-driver-example-rs shape):
#   cargo build --release        # produces the driver via wdk-build glue; same zero-warning bar.
# C# tooling alternative:
#   dotnet build -c Release      # injector UI only; never the payload.
```

The example's point is the *contract*, not the target list: one CMake configure, warnings-as-errors everywhere, and the shared header as an `INTERFACE` target so neither side can accidentally vendor its own copy.

### Worked example 2 — C# injector shell calling the C++ boundary safely

```csharp
// InjectorTool/Program.cs — C# drives tooling; the mapped payload + protocol stay C++ (step 1, 6).
using System.Runtime.InteropServices;

static class Native {
    // FILL: exact signatures from shared/protocol.h — sizes asserted at startup below.
    [DllImport("payload_loader.dll", EntryPoint = "LoaderMap", CallingConvention = CallingConvention.Cdecl)]
    public static extern int LoaderMap(string imagePath, uint pid);

    [DllImport("payload_loader.dll", EntryPoint = "LoaderUnload", CallingConvention = CallingConvention.Cdecl)]
    public static extern int LoaderUnload(uint pid);
}

static class SelfTest {
    public static void AssertContract() {
        // The C# side of the step-2 contract: if these ever disagree with protocol.h, fail before any call.
        if (Marshal.SizeOf<RequestHeader>() != 20)
            throw new InvalidOperationException("RequestHeader drift vs shared/protocol.h — rebuild both sides.");
    }
}
[StructLayout(LayoutKind.Sequential, Pack = 8)]
struct RequestHeader { public uint Magic, Version, Command, PayloadSize, Status; }

// Usage: SelfTest.AssertContract(); int rc = Native.LoaderMap(args[0], pid);
// rc != 0 => fail closed: print ONE lab line, exit non-zero, attempt NO retry-with-different-args.
// Teardown symmetry: every successful LoaderMap pairs with LoaderUnload before exit (step 6).
```

What this example deliberately does *not* do: no `byte[]` struct-by-hand packing (use the marshalled struct), no P/Invoke into kernel-shaped functions (there are none — kernel is reached via the C++ loader/driver boundary), and no catch-and-continue around the contract assert. Managed convenience ends exactly where the native contract begins.

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Builds in VS GUI, fails from documented CMake command | Solution carried hidden state (extra defines/paths) the CMake does not | CMake is the source of truth (Example 1); port the hidden setting or delete the GUI-only step |
| `/W4 /WX` suddenly floods errors after SDK update | New SDK headers trip higher warnings | Pin SDK in ENVIRONMENT.md; fix real warnings, scope-disable only named header warnings with justification |
| C#↔native struct reads garbage | Packing/marshal mismatch (`Pack` default, `bool` size, string encoding) | Sequential+Pack=8, explicit types, startup size asserts (Example 2), prefer `byte[]`-free `Span<T>` buffers |
| Kernel tree builds, `sc start` refuses | Test-signing/policy state, wrong `.inf` catalog, or x64/x86 mismatch — not a code bug | Check ENVIRONMENT matrix rows first (load path, HVCI, arch); code second |
| Per-frame GC pauses in C# tooling at game rate | Managed layer placed on a hot path (step 1 violated) | Move loop to C++; C# keeps configuration/low-rate duties; batch crossings |
| Direct syscall crashes after Windows update | Hardcoded syscall numbers from another build | Runtime resolution from current `ntdll` (playbook step 5); fallback to Win32 on failure |
| Reflectively loaded payload runs, never unloads | Entry contract defined init only; DLL detach assumptions under manual-map | Explicit init/teardown exports (step 6); teardown exercised in harness |
| Rust kernel build green, usermode client cannot talk to it | `#[repr(C)]` layout vs `protocol.h` drift | Size asserts both sides + ping version negotiation (`driver_prompts`) |

### Verification harness / checklist

1. **Clean-build test:** fresh VM/checkout at ENVIRONMENT pins → documented commands only → zero-warning build of every shipped component. Record tool versions + output.
2. **Contract test:** client and driver (or loader) exchange ping with deliberately mismatched protocol version (lab) → both refuse with the documented status, no corruption.
3. **Hot-path budget test:** client entity loop at shipping tick for 60 s → allocations/frame ≈ 0 after warm-up (C++), GC collections ≈ 0 in any C# component on the path (perf counters in lab).
4. **Syscall resolution test (if used):** fresh-boot lab VM, current build → resolution succeeds or clean Win32 fallback; repeat after a Windows cumulative update.
5. **Load/unload symmetry test:** map/load → exercise → unload ×10 (loader and driver paths) → no leaked handles/devices, no bugcheck.
6. **Release audit:** lab logging/debug IOCTLs absent from Release artefacts (strings scan + CMake flag assert), PDBs handled per policy, binary names match ENVIRONMENT record.

Checklist: layer matrix written ☐ · toolchain pins recorded ☐ · shared contract with asserts both sides ☐ · documented commands build clean from scratch ☐ · warnings-as-errors on ☐ · hot-path language rules obeyed ☐ · syscall numbers resolved at runtime (if any) ☐ · loader/driver teardown symmetry proven ☐

### Limits and failure modes

- **Managed code is not for kernel (body Limits) — non-negotiable boundary.** Any design needing CLR/ART/V8 semantics in Ring 0 is redesigned around a C++/Rust kernel component and a thin, slow, explicit crossing.
- **Toolchain rot is feature rot.** WDK/SDK/.NET/JDK bumps break builds and invalidate measured layouts; pins + the clean-build harness are the mitigation, and unpinned trees decay silently.
- **Interop is a permanent tax.** Every language boundary needs contract asserts and version negotiation forever; skipping them once creates the garbage-read failure mode above.
- **Direct syscalls trade robustness for a named surface.** Numbers churn per build; the technique earns its place only against a documented usermode-hook surface, with runtime resolution + fallback.
- **Obfuscation does not create stealth.** Stripped symbols and renamed artefacts reduce friction; they do not change kernel/user surfaces. Claims beyond that belong to `ac-surface-map`, stated with its evidence rules.
- **Failure = refuse to ship the component.** A tree that fails the clean-build or contract test is downgraded to reference material. Shipping around a red harness is how every other skill's troubleshooting table gets its rows.

### Combine matrix

| Pair with | What it contributes | Order |
|---|---|---|
| `driver_prompts` | `protocol.h`/`REQUEST_DATA` contract this skill compiles into both sides | Header frozen first; both toolchains prove size agreement |
| `usermode_client_prompt` | Client threads/loops whose hot-path rules step 4 constrains | Architecture from that skill, language discipline from this one |
| `rust-esp-overlay` | DX11+ImGui pinned-version backend build | Backend vendored before overlay code is written |
| `il2cpp-decrypt-gc` | Per-build data consumed through the shared contract (offsets module) | Offsets are data files loaded by the C++ client, never compiled literals from tutorials |
| `silent-aim-engine` | Pure-math component; language is C++ client-side per step 1 | Math unit-tested in C++ harness regardless of caller language |
| `byovd-loader` / `kernel-cheat-pipeline` | Loader/kernel composition this skill's step 6 boundaries serve | Loader contract defined here, load operation owned there / pipeline sequences both |
| `wdk-template-cpp` / `windows-drivers-rs` / `wdm-driver-rs` | Concrete build trees for the kernel rows of the matrix | Tree adopted → empty-green build (step 3) → features |

### Cross-language boundary sizing note

Every boundary in the step-1 matrix gets a size assertion on *both* sides, for the same reason `driver_prompts` asserts `protocol.h`: a C# `Marshal.SizeOf<RequestHeader>()` check (Example 2), a Rust `size_of` assert, and the C++ `static_assert` must all agree before any live call. Kotlin/Java boundaries add the JNI signature check (`GetMethodID` failures are load-time, not call-time, if you resolve eagerly). JS/native-addon boundaries assert `ArrayBuffer` byte lengths the same way. The rule is uniform: contract disagreement is a startup failure with both sizes printed in lab, never a runtime field-shift mystery.
