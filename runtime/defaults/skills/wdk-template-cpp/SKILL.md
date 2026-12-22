---
id: wdk-template-cpp
name: wdk-template-cpp
description: Modern CMake + WDK C++ driver template from build-cpp/wdk_template. Avoids legacy VS solution bloat. Trigger on wdk_template, CMake WDK, C++ driver template.
source: https://github.com/build-cpp/wdk_template
---

# WDK C++ Template (CMake)

## Goal
A reproducible C++ kernel-driver build that a reviewer can clone, configure, and compile to a `.sys` without hunting through a Visual Studio solution. This skill is the template contract: layout, build commands, and the code rules that keep it kernel-safe.

## Reference repositories and pages
- build-cpp/wdk_template — CMake + WDK toolchain files, DriverEntry skeleton, packaging (`source` field above)
- Microsoft Learn: WDK CMake integration, KMDF/WDM samples, INF packaging and signing — upstream truth for every knob the template exposes
- microsoft/windows-driver-samples — canonical samples for IOCTL, manual-map-adjacent lab patterns, and Verifier workflows

## Layout contract
- `driver/` — the kernel module only; no usermode code, no shared headers that drag in user APIs.
- `common/` — headers shared with usermode **only** for a stable IOCTL/protocol contract (e.g. the `REQUEST_DATA` layout in `kernel-cheat-pipeline`). If communication is a PTE bridge, `common/` may not exist at all.
- `CMakeLists.txt` + toolchain files pin the WDK/SDK pair; README records the exact versions that produced the last good build.
- `DriverEntry` / `DriverUnload` skeleton present from commit one, even if features arrive later.

## Build workflow
```powershell
# 1. Install matching Windows SDK + WDK (record both versions in README).
# 2. Configure with the VS generator, x64:
cmake -G "Visual Studio 17 2022" -A x64 -S . -B build
cmake --build build --config Release
# 3. Output: build\driver\Release\<name>.sys (+ .inf/.pdb when packaged)
```
- Treat `/W4` (or the template's warning level) as errors for driver code; kernel warnings are tomorrow's bugchecks.
- No C++ exceptions across kernel boundaries. The template builds without exception support in kernel targets; RAII is fine, throwing is not.
- Pool allocations carry a tag and every failure path unwinds in reverse allocation order. `ExAllocatePool2` zeroed variants are the default.

## Worked example (entry skeleton shape)
```cpp
extern "C" NTSTATUS DriverEntry(PDRIVER_OBJECT driver, PUNICODE_STRING registry) {
  UNREFERENCED_PARAMETER(registry);
  driver->DriverUnload = ArchiveUnload;
  // lab-only IOCTL device, or nothing at all for a PTE-bridge build:
  return ArchiveCreateDevice(driver); // must unwind fully on failure
}
// Unload frees in exact reverse order of acquisition. If it cannot run
// cleanly while mapped manually, the manual-map path owns unload instead —
// say which one in the README.
```

## Pitfalls and limits
- **Version skew is the #1 build failure.** SDK/WDK mismatch produces misleading errors deep in toolchain files; pin and document the pair.
- **Signing is not a build detail.** Test-signing (`bcdedit /set testsigning on`) is a lab posture with real security consequences; production loads need EV-backed signing or a BYOVD/manual-map story (`driver-signature-surface`). Never ship bcdedit instructions as the only boundary.
- **A template is not a driver.** The skeleton proves toolchain and packaging only; protocol, unload, and Verifier passes are the actual work.
- **HVCI machines reject unsigned/test-signed loads** even when the build is perfect — state the target posture in the README.

## Verify
- Clean-clone build from the README commands produces the `.sys` with zero warnings.
- `verifier.exe /standard /driver <name>.sys` runs in lab without issues through load/unload cycles.
- INF/package (when present) installs in a disposable VM; unload leaves no device or symlink behind.

## Combine with
`ring0-kernel-cheat` (bring-up order), `windows-drivers-rs` (when the operator wants Rust instead), `driver-signature-surface` (signing/HVCI posture), `kernel-cheat-pipeline` (protocol when the driver grows a usermode client).

## Prerequisites and environment matrix

The template is only reproducible when five versioned inputs are pinned together: the Windows SDK, the WDK, the Visual Studio / MSVC toolset behind the generator, CMake, and the target architecture. None of these is interchangeable after the fact. A kernel header from one WDK paired against libraries from a different SDK produces errors that surface inside toolchain files, imported `.props`/`.targets` fragments, or generated `ntddk.h` include chains — locations that look unrelated to the actual skew. The README in the cloned tree is the first deliverable, before any driver code is written, and it must record the exact tuple that produced the last clean `.sys`.

| Component | Required posture | How to confirm on the build machine | Failure if mismatched |
|---|---|---|---|
| Windows SDK | One SDK version selected in CMake cache; recorded in README with full version string, not "latest" | `cmake -L -N build` cache entries plus the SDK folder name under the Windows Kits directory | Missing `ntdef.h`-family headers, or declarations that disagree with the linked import libraries |
| WDK | The WDK release paired with that SDK; the template's toolchain file expects this pair | WDK version folder present alongside the SDK; `WDKContentRoot`-style cache values in the generated build agree with it | Toolchain-file errors deep in `CMakeDetermineSystem` / platform detection; misleading "compiler cannot identify the OS" failures |
| Visual Studio 2022 + MSVC v143 toolset (or the generator recorded in the template README) | Generator string in the configure command must exist on the machine; x64 architecture selected explicitly | `cmake --help` generator list contains the exact string used; `cl` banner reports the expected toolset | Configure aborts before generating, or generates for a toolset whose CRT assumptions the kernel target does not use |
| CMake | Version at or above the template's documented minimum; toolchain files use modern cache semantics | `cmake --version` recorded alongside the SDK/WDK pair | Silent cache-variable drops: a WDK path variable is set but never honoured, producing a build that "works" by accident against the wrong headers |
| Target architecture | `x64` for the template's documented flow; ARM64 is a separate configure, not a flag flipped onto an x64 cache | Architecture appears in the configure line (`-A x64`) and in the output path (`build\driver\Release\`) | A stale cache from the other architecture produces link errors that look like missing symbols |
| Windows for testing | A disposable VM or lab machine with test-signing enabled **or** a properly signed package; HVCI state known before load is attempted | `bcdedit` test-signing state read back, not assumed; HVCI/memory-integrity state recorded in the test notes | A correct build that cannot load, misdiagnosed as a driver bug (see Troubleshooting) |

Two environment rules follow from the layout contract in the body. First, `driver/` contains kernel code only: the moment a usermode header, a CRT-dependent type, or a Win32-only declaration enters that tree, the build stops being a kernel build even if it still compiles, because the symbols it resolves against are the wrong libraries. Second, `common/` exists only for a stable IOCTL/protocol contract shared with a usermode client. Types placed there must be plain layout structs (`REQUEST_DATA` and companions) with no pointers whose meaning depends on which side computed them, no `std::` types, and no packing surprises: both sides must agree on field widths being fixed-width integers, on alignment, and on `CTL_CODE` values. If the transport is a PTE bridge (see `pte-hook-engine`), `common/` may legitimately not exist, and the absence is a design statement, not a missing folder.

Install order matters on a fresh machine: Windows SDK first, then the matching WDK, then Visual Studio (or the Build Tools workload that provides the generator), then CMake if the template does not vendor it. After any one of them is upgraded, delete the `build/` directory entirely and reconfigure. Reusing a cache across an SDK or WDK change is the single most common cause of phantom failures in this template, because stale cache entries pointing at the old Kits folders survive long after the folders themselves are gone.

## Reference repositories — how to read them

Only three sources are authoritative for this skill, and each answers a different kind of question. Reading them in the wrong order wastes hours; reading them in this order resolves most template questions directly.

**1. build-cpp/wdk_template (the `source` field above).** Read this first, as a build system, not as driver code. The files worth reading in order are: the top-level `CMakeLists.txt` (project declaration, warning level, output layout), the toolchain files (how the WDK path, `KMDF`/WDM flavour, and kernel compile definitions are injected), the `driver/` skeleton (`DriverEntry`/`DriverUnload` shape and the device-creation stub), and the README (the recorded SDK/WDK pair and the exact configure/build commands that produced the maintainer's last clean build). What this repository does **not** teach: IOCTL protocol design, unload ordering under real feature load, Verifier interpretation, or signing. Those come from the next two sources. When a knob in the template is unclear (a cache variable, a compile definition, an output suffix), the answer is in the toolchain file that sets it — grep for the variable name across the tree before searching anywhere else.

**2. microsoft/windows-driver-samples.** Treat this as the canonical implementation reference for every mechanism the template skeleton leaves empty: device creation and symbolic links, IOCTL dispatch with buffered/DNE methods, `ExAllocatePool2` failure unwinding, unload-time cleanup, and INF packaging. The reading method that works: pick the sample whose mechanism matches the feature being added (not the sample whose driver "looks like" the final product), diff its entry/unload/dispatch structure against the template skeleton, and port the mechanism — entry trampoline, cleanup order, status propagation — rather than copying the sample wholesale with its feature surface attached. Samples also carry the Verifier and packaging workflows in their READMEs; follow those workflows verbatim for the first lab pass before adapting them.

**3. Microsoft Learn: WDK CMake integration, KMDF/WDM fundamentals, INF packaging and signing.** This is the semantics layer. Use it to answer "what does this flag/contract actually guarantee" questions: what a given `IOCTL` buffering method promises about buffer mapping, what test-signing does and does not authorise, what an INF must declare for a driver to install as a service, and why HVCI rejects test-signed binaries regardless of how clean the build is. When Learn and a sample disagree, Learn describes the contract and the sample describes one implementation of it; the contract wins, and the sample is re-read for the mechanism only.

What is deliberately not a reference here: blog-post CMake snippets for kernel targets, generated Visual Studio `.vcxproj` trees converted by hand, and any instruction that treats `bcdedit /set testsigning on` as a shipping boundary rather than a lab posture. The template exists specifically to avoid the first two and to force the third into the open (see `driver-signature-surface`).

## Implementation playbook

Ordered steps from clean clone to a loadable, verifiable lab driver. Each step names its check; do not advance past a failed check by "noting it for later," because kernel build failures compound silently — a wrong-arch cache or a skewed WDK pair diagnosed three features later costs the whole debugging session.

1. **Pin and record the toolchain tuple.** Install the SDK and matching WDK, confirm the Visual Studio generator string exists, and write the full version tuple (SDK, WDK, MSVC toolset, CMake) into the README before configuring. Check: `cmake --version` and the Kits folder names on disk match what the README claims; if either disagrees, fix the README or the install now, not after configuring.
2. **Configure in a fresh build directory.** Run the documented configure command with the x64 architecture explicit. Check: configure exits zero, the cache shows the intended SDK/WDK paths, and the generated solution/project files land under `build\` with no files written into the source tree.
3. **Build the untouched skeleton.** Build `Release` before writing any feature code. Check: `build\driver\Release\<name>.sys` exists and the build log shows zero warnings at the template's warning level. A skeleton that does not build clean is not a blank canvas; it is a broken toolchain, and feature code on top of it hides the break.
4. **Freeze the entry/unload contract.** `DriverEntry` registers `DriverUnload` first, before any allocation or device creation, and every failure path after that point unwinds in exact reverse acquisition order. Check by reading the skeleton: each acquire site (`ExAllocatePool2`, `IoCreateDevice`, `IoCreateSymbolicLink`, callback registration) has a matching release on both the failure path and the unload path, in reverse order of acquisition.
5. **Decide the transport before writing dispatch code.** Two designs, chosen in the README, never both half-wired: (a) lab IOCTL device with the shared `REQUEST_DATA` layout in `common/` for a usermode client, or (b) no device at all, with communication on the PTE-bridge path from `kernel-cheat-pipeline` / `pte-hook-engine`. Check: the README names the transport in one sentence, and the skeleton either creates the device (a) or provably does not (b) — see Worked Example 2 for the runtime check.
6. **Add features one acquisition at a time.** Each feature (a pool block, a callback, a device interface) lands with its cleanup in the same edit, and the driver is rebuilt and reloaded after each. Check: after each feature, load/unload cycles in the lab VM succeed and leave no device, symlink, or orphaned allocation behind; `verifier.exe` stays enabled throughout so a double-free or use-after-free is caught at the feature that introduced it, not at the end.
7. **Treat warnings as errors in driver code.** Kernel warnings (unreferenced parameters excepted via `UNREFERENCED_PARAMETER`, sign-conversion, discarded `NTSTATUS` returns) are tomorrow's bugchecks. Check: the build log for the driver target contains zero warnings; any warning suppressed deliberately is suppressed at one named line with a reason, never by lowering the project-wide level.
8. **Package only after the binary passes Verifier.** When an INF/package is part of the deliverable, stage it from the verified `.sys`, install it in the disposable VM via the documented flow, and cycle load/unload through the installed service rather than by manual `sc create` improvisation. Check: the installed service starts, stops, and starts again; no device or symlink survives unload.
9. **Write the posture statement.** The README ends with three explicit lines: transport chosen (step 5), unload owner (driver `DriverUnload` for service loads, manual-map path for mapped builds — see `driver-trace-cleaner` / `byovd-loader`), and load posture (test-signed lab, EV-signed production, or BYOVD/manual-map). Check: a reader who never saw the code can state all three from the README alone.

## Worked example 1 — IOCTL device skeleton with reverse-order teardown

Lab transport (playbook step 5a). The shape follows the body's skeleton: `DriverEntry` registers unload first, device creation is a single function that must unwind fully on failure, and pool allocations carry a tag with `ExAllocatePool2` zeroed allocation as the default. The shared `REQUEST_DATA` layout lives in `common/`; only the kernel side is shown.

```cpp
// common/protocol.h — shared with usermode; fixed-width fields only.
#pragma once
#include <cstdint>

enum : uint32_t { kIoctlBase = 0x8000 };

struct REQUEST_DATA {
  uint32_t code;      // operation selector within the protocol
  uint32_t reserved;  // must be zero on input; echoed nowhere
  uint64_t address;   // target VA or PA per `code` semantics
  uint64_t size;      // byte count, bounded by the handler
  uint64_t result;    // written by the kernel on STATUS_SUCCESS
};

// CTL_CODE(DEVICE_TYPE, function, METHOD_BUFFERED, FILE_ANY_ACCESS)
#define IOCTL_ARCHIVE_REQUEST \
  CTL_CODE(0x8000, 0x800, METHOD_BUFFERED, FILE_ANY_ACCESS)
```

```cpp
// driver/device.cpp — kernel side only.
#include <ntddk.h>
#include "../common/protocol.h"

namespace {

constexpr ULONG kPoolTag = 'kpsS';  // every allocation tagged, always

struct DeviceState {
  PDEVICE_OBJECT device = nullptr;
  UNICODE_STRING symlink{};
  bool symlink_created = false;
};

DeviceState g_state;

NTSTATUS CompleteIrp(PIRP irp, NTSTATUS status, ULONG_PTR information) {
  irp->IoStatus.Status = status;
  irp->IoStatus.Information = information;
  IoCompleteRequest(irp, IO_NO_INCREMENT);
  return status;
}

NTSTATUS DispatchControl(PDEVICE_OBJECT, PIRP irp) {
  auto* stack = IoGetCurrentIrpStackLocation(irp);
  NTSTATUS status = STATUS_INVALID_DEVICE_REQUEST;
  ULONG_PTR information = 0;

  if (stack->Parameters.DeviceIoControl.IoControlCode == IOCTL_ARCHIVE_REQUEST) {
    const ULONG in_len = stack->Parameters.DeviceIoControl.InputBufferLength;
    const ULONG out_len = stack->Parameters.DeviceIoControl.OutputBufferLength;
    if (in_len >= sizeof(REQUEST_DATA) && out_len >= sizeof(REQUEST_DATA)) {
      // METHOD_BUFFERED: SystemBuffer is one mapped buffer for both ways.
      auto* req = static_cast<REQUEST_DATA*>(irp->AssociatedIrp.SystemBuffer);
      if (req->size <= 0x10000) {  // hard bound before any copy touches memory
        req->result = DoProtocolOperation(*req);  // feature code, lab builds
        status = STATUS_SUCCESS;
        information = sizeof(REQUEST_DATA);
      } else {
        status = STATUS_INVALID_PARAMETER;
      }
    } else {
      status = STATUS_BUFFER_TOO_SMALL;
    }
  }
  return CompleteIrp(irp, status, information);
}

}  // namespace

void ArchiveUnload(PDRIVER_OBJECT) {
  // Reverse acquisition order: symlink, then device. Nothing else was
  // acquired in this build, so nothing else is released here.
  if (g_state.symlink_created) {
    IoDeleteSymbolicLink(&g_state.symlink);
    g_state.symlink_created = false;
  }
  if (g_state.device) {
    IoDeleteDevice(g_state.device);
    g_state.device = nullptr;
  }
}

NTSTATUS ArchiveCreateDevice(PDRIVER_OBJECT driver) {
  UNICODE_STRING name = RTL_CONSTANT_STRING(L"\\Device\\ArchiveLab");
  NTSTATUS status = IoCreateDevice(driver, 0, &name, FILE_DEVICE_UNKNOWN,
                                   FILE_DEVICE_SECURE_OPEN, FALSE,
                                   &g_state.device);
  if (!NT_STATUS_SUCCESS(status)) return status;  // nothing acquired yet

  g_state.device->Flags |= DO_BUFFERED_IO;
  driver->MajorFunction[IRP_MJ_DEVICE_CONTROL] = DispatchControl;
  driver->MajorFunction[IRP_MJ_CREATE] = [](PDEVICE_OBJECT, PIRP irp) {
    return CompleteIrp(irp, STATUS_SUCCESS, 0);
  };
  driver->MajorFunction[IRP_MJ_CLOSE] = driver->MajorFunction[IRP_MJ_CREATE];

  g_state.symlink = RTL_CONSTANT_STRING(L"\\DosDevices\\ArchiveLab");
  status = IoCreateSymbolicLink(&g_state.symlink, &name);
  if (!NT_STATUS_SUCCESS(status)) {
    IoDeleteDevice(g_state.device);  // unwind the one thing acquired
    g_state.device = nullptr;
    return status;
  }
  g_state.symlink_created = true;
  g_state.device->Flags &= ~DO_DEVICE_INITIALIZING;
  return STATUS_SUCCESS;
}
```

Reading the example against the contract: `DriverEntry` (body) registers `ArchiveUnload` before calling `ArchiveCreateDevice`; the create function unwinds the device if the symlink fails; unload releases symlink-then-device, the exact reverse of acquisition. The dispatcher bounds `size` before `DoProtocolOperation` sees it, returns `STATUS_BUFFER_TOO_SMALL` rather than copying into a short output buffer, and completes every IRP exactly once. Replacing `DoProtocolOperation` with a feature is the lab-build extension point; dropping the whole device path is the PTE-bridge build (Worked Example 2).

## Worked example 2 — Device-less (PTE-bridge) entry and the runtime absence check

Same skeleton, transport (b) from playbook step 5. The entry point registers unload, acquires only what the bridge needs, and *does not* create a device object or symlink. The worked content is the proof of absence: a mapped build that still creates `ArchiveLab` has failed the design, and the check below is how that is caught without reading kernel memory.

```cpp
// driver/entry.cpp — PTE-bridge build: no device, no symlink, by design.
extern "C" NTSTATUS DriverEntry(PDRIVER_OBJECT driver, PUNICODE_STRING) {
  driver->DriverUnload = BridgeUnload;  // registered before any state exists
  NTSTATUS status = BridgeInstall(driver);  // PTE hook install (pte-hook-engine)
  if (!NT_STATUS_SUCCESS(status)) {
    BridgeTeardown();  // partial installs unwind inside BridgeInstall instead
    return status;
  }
  return STATUS_SUCCESS;
}

void BridgeUnload(PDRIVER_OBJECT) {
  BridgeTeardown();  // only for service-loaded builds; a manual-map build
                     // assigns teardown to the mapper/cleaner path instead
}
```

Runtime absence check (lab VM, driver loaded, before any feature is exercised):

```powershell
# No device object under the lab name, no DosDevices symlink, no service
# artifact beyond the load itself. All three must come back empty.
Get-Item \\.\ArchiveLab -ErrorAction SilentlyContinue
cmd /c "dir C:\Windows\System32\drivers\ArchiveLab* 2>nul"
# WinDbg / kernel debugger on the lab box, if attached:
#   !object \Device\ArchiveLab        -> Object not found
#   !object \DosDevices\ArchiveLab    -> Object not found
```

If any check finds the device, the build is not transport (b): the IOCTL example from the template or from Worked Example 1 was left wired. Fix by deleting the device creation path (not `#if 0`-ing the call site while leaving `IoCreateDevice` reachable from another entry), rebuild, re-run the absence check, and only then enable the bridge transport. The unload-honesty rule from the body applies unchanged: if this binary is manual-mapped in its production posture, `BridgeUnload` is documentation of the teardown order, and the mapper/cleaner (`driver-trace-cleaner`) owns executing it; the README states which one (playbook step 9).

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Configure fails inside toolchain files with errors about OS/compiler detection | SDK/WDK version skew, or a stale cache from a previous Kits install | Delete `build/` entirely, confirm the SDK/WDK pair recorded in the README is the pair on disk, reconfigure fresh (playbook step 1–2) |
| Configure succeeds but the build uses headers from the wrong WDK | Stale cache variables pointing at a removed Kits folder survived an upgrade | Same purge-and-reconfigure; then grep the cache for the old version string to confirm no entry references it |
| Link errors about missing kernel symbols after adding a feature | Feature code called a usermode/CRT API, or a declaration entered `driver/` from a usermode header | Move shared types to `common/` as plain fixed-width structs; keep the implementation kernel-only; check the feature against the `windows-driver-samples` mechanism for the kernel entry point |
| Build succeeds, load fails with signature/HVCI errors on a clean machine | Test-signing posture does not match the machine: HVCI rejects test-signed binaries regardless of build quality | Confirm the load posture in the README matches the target: test-signed only on a lab VM with test-signing on and HVCI off; production posture is EV-signed or BYOVD/manual-map (`driver-signature-surface`) — do not debug the driver for a policy rejection |
| `.sys` loads, unload leaves a device or symlink behind | Unload does not release in reverse acquisition order, or a feature acquired state outside the entry/unload pair | Audit every acquire site against unload (playbook step 4); add the release in reverse order; re-run load/unload cycles in the lab VM until `!object` checks come back clean |
| Bugcheck under Driver Verifier that never reproduces without it | Real memory bug (double-free, use-after-free, bad pool tag/lifetime) that Verifier's pool poisoning exposes | Treat Verifier as correct: bisect features (playbook step 6) with Verifier left on; check tag discipline and failure-path unwinding first — most Verifier-only crashes are unwind-order bugs |
| IOCTL returns garbage or truncates the reply | Output buffer shorter than `REQUEST_DATA`, or handler copied without a length check | Check `InputBufferLength`/`OutputBufferLength` before touching `SystemBuffer`; return `STATUS_BUFFER_TOO_SMALL` (Worked Example 1); bound `size` before any copy |
| Build is clean on one machine, broken on a second with the same source | Unrecorded difference in SDK/WDK/toolset tuple, or a cache copied between machines | Reproduce from the README commands on a clean tree (`build/` deleted); if the tuple in the README is complete this cannot happen silently — update the tuple with whichever input actually differed |
| Manual-map build ignores `DriverUnload` and leaks state on reload | Unload owner was never assigned: mapped builds do not get service unload semantics for free | State the owner in the README (playbook step 9); teardown belongs to the mapper/cleaner path (`driver-trace-cleaner`), executed explicitly, in the same reverse order |

## Verification harness and checklist

Run in order; a failure at any gate stops the line. All load tests happen in a disposable lab VM with a snapshot taken before the first load, so a bugcheck costs a revert, not a machine.

**Gate 1 — clean-tree build.** Delete `build/`, run the README configure and build commands verbatim, confirm `build\driver\Release\<name>.sys` appears with zero warnings in the driver target. `cmake --build build --config Release` exit code and the warning count are the pass criteria; "it built with warnings" is a fail for kernel code.

**Gate 2 — skeleton load/unload.** With the untouched skeleton (or the current feature set, one feature at a time per playbook step 6), load and unload 10 consecutive times in the lab VM. Pass: no bugcheck, no leftover device/symlink (`!object` checks clean), no "driver failed to start" churn in the event log.

**Gate 3 — Driver Verifier.** `verifier.exe /standard /driver <name>.sys`, reboot, then exercise load/unload and (lab transport) a round-trip IOCTL from the usermode test client. Pass: Verifier survives the full cycle with no bugcheck on reboot or unload. Leave Verifier on through feature development; turn it off only for the final performance sanity pass, and record that in the test notes.

**Gate 4 — package install (when an INF exists).** Install via the documented INF flow in a fresh snapshot, start/stop the service twice, confirm no device survives a stop. Pass criteria are the service state transitions, not merely "install returned success."

**Gate 5 — transport honesty.** IOCTL build: a usermode client round-trips one valid request and one deliberately malformed request (short buffer / oversized `size`) and receives `STATUS_SUCCESS` and a parameter/buffer error respectively, with the driver alive afterward. PTE-bridge build: the Worked Example 2 absence checks all come back empty while the bridge transport itself functions.

**Gate 6 — README reproducibility.** A second machine (or a fresh VM snapshot) builds from the README commands alone, producing a `.sys` that passes Gates 1–3. This gate is what converts the template from "works here" into the reproducible contract the body promises. Record the output of Gate 6 — machine, tuple, date — in the README's version history.

## Limits and failure modes

- **The template proves toolchain and packaging only.** It carries no opinion on protocol correctness, bridge transport security, or cleaner coverage. Those are separate skills (`kernel-cheat-pipeline`, `pte-hook-engine`, `driver-trace-cleaner`) and separate verification gates; a green template build must never be reported as a working cheat pipeline.
- **x64 inertia.** The documented flow is x64. An ARM64 or WoW64-adjacent target is a new configure with its own SDK/WDK/toolset tuple and its own Verifier pass, not an `-A` flag on an existing cache. Architecture-specific assumptions (pointer widths in `common/`, `CTL_CODE` layouts) must be re-audited, not carried over.
- **HVCI and Secure Boot are load policy, not build settings.** No CMake option makes a test-signed binary load under HVCI. Builds that pass every gate above can still be unloadable on the operator's real machine; the posture statement (playbook step 9) exists so that failure is predicted in writing rather than discovered mid-session.
- **Kernel C++ subset.** No exceptions across kernel boundaries; RAII is fine only where construction/destruction cannot throw into the kernel and where the constructors used are themselves kernel-safe. STL facilities that allocate through usermode CRT paths do not belong in `driver/` regardless of whether they compile.
- **Manual-map posture voids parts of the contract.** Registry path, service unload, INF install, and Verifier-by-driver-name all assume a service load. Under manual mapping, entry semantics, teardown ownership, and trace cleaning transfer to the mapper story; the template's skeleton remains as a shape reference, and claiming Verifier coverage for a mapped load is a category error.
- **Version tuples rot.** SDK/WDK pairs deprecate; a README tuple that built in its year may be uninstallable later. The fix is a deliberate, recorded upgrade (new tuple, fresh cache, full gate pass), not a floating "latest" install discovered at build time.

## Combine matrix

| Need | Combine with | What it contributes that this template does not |
|---|---|---|
| Bring a real feature set up inside the skeleton | `ring0-kernel-cheat` | Bring-up order, callback/object-manager surface, and PatchGuard-aware technique selection once the skeleton builds |
| Full cheat pipeline around the driver (protocol, entity loop, overlay) | `kernel-cheat-pipeline`, `usermode_client_prompt` | The `REQUEST_DATA` client side, IL2CPP decrypt, entity iteration, and the DX11 overlay the lab IOCTL transport exists to serve |
| Device-less transport instead of the IOCTL example | `pte-hook-engine` | PTE remap mechanics for the dxgkrnl bridge; this template supplies only the entry/unload shape and the absence check |
| Signing, HVCI, and load-posture decisions | `driver-signature-surface`, `byovd-loader` | EV/test-signing trade-offs and the BYOVD manual-map load path when service loading is not the posture |
| Trace cleanup after a mapped load | `driver-trace-cleaner` | PiDDB / `MmUnloadedDrivers` / DriverObject cleanup that service-installed template builds never need |
| Rust instead of C++ for the same skeleton | `windows-drivers-rs`, `wdm-driver-rs` | Microsoft's `wdk-sys`/`wdk-build` crates or the apriorit template shape, with identical load-policy rules |
| Verifier-driven failure hunting during feature work | `ring0-kernel-cheat` (debugging surface), `kernel-ac-study` (what a defender's stackwalk looks for) | Bugcheck triage method, and the defender's-eye view of what the driver's frames reveal |
