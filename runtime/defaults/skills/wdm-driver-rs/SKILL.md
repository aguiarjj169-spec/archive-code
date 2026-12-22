---
id: wdm-driver-rs
name: wdm-driver-rs
description: Clean WDM driver template in Rust from apriorit/wdm-driver-example-rs. DriverEntry, DriverUnload, auto .inf, cargo-make ready. Trigger on wdm-driver-example-rs, apriorit, Rust WDM template.
source: https://github.com/apriorit/wdm-driver-example-rs
---

# WDM Driver Template (Rust)

## Goal
A minimal, buildable Rust WDM driver — entry, unload, optional device/IOCTL surface, generated INF — that can serve as the skeleton under a real pipeline (`kernel-cheat-pipeline`) without fighting the language. Use the template shape; replace the transport when the design says so.

## Reference repositories and pages
- apriorit/wdm-driver-example-rs — the template: entry/unload, crate layout, build automation (`source` field above)
- microsoft/windows-drivers-rs — the official crates underneath (`wdk-sys`, `wdk-build`); see `windows-drivers-rs` skill for crate-level guidance
- Microsoft Learn: writing a WDM driver, IOCTL transport, Driver Verifier — behavior the template must still satisfy

## Skeleton contract
- `DriverEntry` registers unload immediately; unload releases exactly what entry acquired, in reverse.
- Optional device object + symbolic link **only** when a usermode IOCTL transport is actually part of the design.
- Build automation (cargo-make or documented cargo commands) produces `.sys` + `.inf` from a clean clone; prerequisites (WDK version, toolchain, target) pinned in README.

## Adapt for cheats (the two transports)
1. **IOCTL transport (lab/debug builds):** device + `CTL_CODE` handler implementing the shared `REQUEST_DATA` protocol from `kernel-cheat-pipeline`. Fast to develop, visible in device trees — lab only.
2. **No device at all (PTE-bridge builds):** strip the device object; communication rides the PTE-hooked dxgkrnl path (`pte-hook-engine`). The template's entry/unload skeleton stays; its IOCTL example is deleted, not left half-wired.

## Build workflow
```powershell
# Prerequisites pinned per template README (WDK + Rust toolchain + target).
cargo make            # or the template's documented cargo build flow
# Output: .sys + generated .inf; verify both appear from a clean tree.
```
- Pin crate versions in `Cargo.toml`; `wdk-sys` bindings track the installed WDK — record the pair that built successfully.
- `unsafe` blocks at the FFI boundary only; safe Rust handles all logic above the entry trampoline.

## Worked example (entry shape)
```rust
#[export_name = "DriverEntry"]
pub unsafe extern "system" fn driver_entry(
    driver: *mut DRIVER_OBJECT, registry: *mut UNICODE_STRING,
) -> NTSTATUS {
    (*driver).DriverUnload = Some(driver_unload);
    // IOCTL device (lab) or silent start (PTE bridge) — one of them, chosen
    // in the design doc, not both half-done.
    status
}
unsafe extern "system" fn driver_unload(driver: *mut DRIVER_OBJECT) {
    // Release in reverse acquisition order; same contract as the C++ template.
}
```

## Pitfalls and limits
- **Template ≠ transport.** Shipping the example IOCTL device into a mapped build adds a named device and a symlink for zero benefit; delete it when the bridge is PTE.
- **Rust builds are slower to iterate in kernel** (bindgen + LTO quirks per WDK version). That is the price of the language; budget for it or pick C++ (`wdk-template-cpp`).
- **Signing/HVCI rules are identical to C drivers.** Rust changes nothing about load policy (`driver-signature-surface`).
- **Unload honesty:** if the driver is manual-mapped in production posture, unload semantics belong to the mapper/cleaner story, not the template. Document which path owns teardown.

## Verify
- Clean-clone build via the documented commands yields `.sys` + `.inf`.
- Driver Verifier load/unload cycles pass in lab before any PTE hook is enabled.
- If IOCTL transport was removed, confirm no device object/symlink is created at runtime.

## Combine with
`windows-drivers-rs` (crate guidance), `kernel-cheat-pipeline` (protocol), `pte-hook-engine` (device-less transport), `ring0-kernel-cheat` (bring-up order).

## Prerequisites and environment matrix

A Rust WDM build stands on four versioned legs — WDK, Rust toolchain, kernel target, and the `wdk-sys`/`wdk-build` crate pair — and the template is honest only when all four are pinned in the README together. The body's rule is the starting point: pin crate versions in `Cargo.toml`; `wdk-sys` bindings track the installed WDK; record the pair that built successfully. Everything below expands what "recorded" has to mean for a second machine, or a fresh clone six months later, to reproduce the `.sys` and generated `.inf`.

| Component | Required posture | How to confirm | Failure if mismatched |
|---|---|---|---|
| Windows WDK + SDK | One paired SDK/WDK install; its version is an input to bindgen, not ambient environment | WDK version folder on disk matches the README tuple; build output shows the expected include paths being consumed | Bindgen generates bindings for the wrong headers: missing functions, wrong struct layouts, or errors deep in generated code that look like Rust errors but are version skew |
| Rust toolchain (stable unless the pinned template README says otherwise) | Exact toolchain recorded; the template's MSRV and any `-Z` nightly flags, if the pin uses them, are part of the contract | `rustc --version` and `cargo --version` match the README; `rust-toolchain.toml` present if the template ships one | Nightly-only features rejected on stable, or stable-only guarantees silently lost on nightly; panic/unwind configuration drift (see `windows-drivers-rs`) |
| Kernel target | The `cargo make` (or documented cargo) flow selects the kernel target for the pinned WDK; never a usermode target with kernel flags pasted on | Build log names the kernel target; output is a `.sys`, not an `.exe`/`.dll` with a kernel extension | A binary that links as usermode code and fails at load with loader errors that masquerade as driver bugs |
| `wdk-sys` + `wdk-build` crates | Exact `=`-pinned or lockfile-frozen revisions matching the installed WDK (crate-level detail in `windows-drivers-rs`) | `Cargo.lock` committed; `cargo tree` shows the recorded revisions | Floating `wdk-sys` against a fixed WDK (or the reverse) breaks builds in generated-bindings noise, not at a clean version error |
| cargo-make (when the template uses it) | Pinned or version-recorded; its task definitions are the documented build entry point | `cargo make --list` (or template equivalent) shows the tasks the README names | "Works with cargo build, fails with cargo make" divergence: two different flag sets producing two different binaries from one source tree |
| Lab load environment | Disposable VM with known test-signing / HVCI state, recorded before first load | Test-signing and memory-integrity state read back and written into test notes | Signature-policy rejections misdiagnosed as Rust/driver defects (`driver-signature-surface`) |

Two layout rules from the body's skeleton contract govern everything added on top. First, optional means optional: the device object and symbolic link exist **only** when a usermode IOCTL transport is actually in the design. A template clone that keeps the example device wired while the production design is a PTE bridge has acquired a named device and a symlink for zero benefit, and both are visible artifacts a mapped build should not carry. Second, `unsafe` lives at the FFI boundary only — the entry trampoline, the unload trampoline, and the IOCTL dispatch seam. All logic above that seam is safe Rust with explicit error values mapped to `NTSTATUS` in one place at the boundary. A safe-Rust helper that internally contains an `unsafe` block is a design smell to be resolved by moving the seam, not by normalising the nesting.

## Reference repositories — how to read them

Three sources, each answering a different question, in this order.

**1. apriorit/wdm-driver-example-rs (the `source` field above).** Read as a template, not as a driver. The reading order that extracts its value fastest: the README's pinned prerequisites and build commands (the tuple above), the crate layout (`src/` entry module, any lib/bin split, `build.rs`), the cargo-make task definitions if present (they encode the real build flags — read them before trusting a bare `cargo build`), and only then the entry/unload/device code, which is there to be adapted or deleted per the two-transports decision below. What this repository does not settle: which transport the final driver uses, IOCTL protocol semantics beyond the example, or Verifier/signing posture. Those decisions are this skill's playbook and `kernel-cheat-pipeline`'s protocol, applied to the template — not properties of the template.

**2. microsoft/windows-drivers-rs.** The official crates underneath (`wdk-sys`, `wdk-build`) and their samples. Read its README and the closest sample for the crate-wiring questions this template delegates upward: how `build.rs` configures WDK paths, which target triple the pin expects, and how panics/abort configuration is set per current upstream guidance. The `windows-drivers-rs` skill carries the crate map; this skill consumes it and should not fork its rules. When a needed function is absent from the generated bindings for the pinned WDK, the upstream-sanctioned move — one small hand-written FFI declaration in one module, not a fork of `wdk-sys` — applies here unchanged.

**3. Microsoft Learn: WDM driver fundamentals, IOCTL transport, Driver Verifier.** The semantics layer, identical to the C++ case: what buffered IOCTL guarantees, what unload must release, what signing/HVCI actually enforce. Rust changes the implementation language at every seam and the load-policy semantics at none of them. When Learn and the template example disagree, Learn is the contract and the example is adapted.

Deliberately not references: hand-rolled `extern "C"` declarations copied from other Rust kernel projects without checking them against the pinned `wdk-sys` generation, and any build instruction that bypasses the template's documented automation (`cargo make` or its README equivalent) — bypassing it produces a binary whose flags nobody recorded.

## Implementation playbook

1. **Pin the four-leg tuple before cloning features.** WDK/SDK pair, Rust toolchain, kernel target, crate revisions in a committed `Cargo.lock`. Write all four into the README. Check: a second clean clone builds from the README commands alone (Gate 6 below); if it does not, the tuple is incomplete — fix the record, not the second machine.
2. **Build the untouched template.** Run the documented automation (`cargo make`, or the template's cargo flow) on the pristine clone. Check: `.sys` **and** generated `.inf` both appear; a `.sys` without an `.inf` means the automation was bypassed or half-run, and whichever half ran is now the unrecorded configuration.
3. **Freeze entry/unload symmetry.** `DriverEntry` registers unload before any other state exists; unload releases in exact reverse acquisition order. Check by reading the entry module: every acquire site (device, symlink, pool block, callback registration) has a release on the failure path *and* in unload, ordered as the mirror image of acquisition. In Rust this means the failure paths return `NTSTATUS` values from one mapping function, not scattered `return Err` sites that each forget different subsets.
4. **Choose exactly one transport, in writing.** (a) **IOCTL (lab/debug):** keep the device + `CTL_CODE` handler implementing the shared `REQUEST_DATA` protocol from `kernel-cheat-pipeline`. (b) **No device (PTE bridge):** delete the device object, symlink, and dispatch registration entirely; the entry/unload skeleton stays, communication rides the `pte-hook-engine` path. Check: the README names the transport; the code provably matches it (Gate 5 runtime check for (b)). "Both, with the device disabled by a flag nobody flips" is not a choice and fails this step.
5. **Contain `unsafe` at the seam.** Entry trampoline and dispatch signatures are `unsafe extern "system"`; everything above takes owned/borrowed safe types and returns a crate-local error enum mapped to `NTSTATUS` at the boundary. Check: `grep -rn "unsafe" src/` returns only seam sites (trampolines, FFI calls, one `STATUS`-mapping helper). Any other hit is reviewed and either moved to the seam or justified in a comment naming the invariant it upholds.
6. **Panic-proof the kernel surface.** Audit the panic configuration for the pin (abort-style, no unwinding out of entry, per current upstream guidance in `windows-drivers-rs`); audit `unwrap`/`expect`/`panic!`/`todo!` out of reachable paths — a panic in kernel context is a bugcheck, not a recoverable error. Check: `grep -rn -E "unwrap\(\)|expect\(|panic!|todo!|unimplemented!" src/` is empty outside `#[cfg(test)]`; build warnings for the driver crate are zero.
7. **Add features one acquisition at a time, Verifier on.** Each feature lands with its release in the same edit; rebuild via the documented automation; load/unload cycle in the lab VM. Check: Verifier (`verifier.exe /standard /driver <name>.sys`) survives each feature's cycles before the next feature is attempted — Rust's borrow checker prevents whole bug classes at compile time, but FFI-seam lifetime and pool-ownership mistakes remain runtime bugs Verifier exists to catch.
8. **Resolve the unload-owner question explicitly.** Service-loaded: `DriverUnload` owns teardown. Manual-mapped: teardown belongs to the mapper/cleaner story (`driver-trace-cleaner`), and the template's unload is the documented order, not an executed guarantee. Check: the README states the owner in one line; nobody later discovers the ambiguity from a leaked device or a half-torn-down bridge.
9. **Package and posture, last.** Confirm the generated INF installs in a disposable VM through the service path; record the load posture (test-signed lab vs EV-signed vs BYOVD/manual-map, per `driver-signature-surface`). Check: install → start → stop → start succeeds from a clean snapshot, and the posture line in the README matches the machine state the tests ran under.

## Worked example 1 — Entry trampoline, device path (IOCTL lab transport)

Transport (a). The shape follows the body's worked example: `#[export_name = "DriverEntry"]`, unload registered first, one of the two transports chosen rather than both half-done. Safe logic sits above the seam; `NTSTATUS` mapping happens once.

```rust
// src/lib.rs — IOCTL lab build. The device path is deleted wholesale
// for a PTE-bridge build (Worked Example 2), never flag-disabled.
#![no_std]

use wdk_sys::{NTSTATUS, PDRIVER_OBJECT, PUNICODE_STRING, STATUS_SUCCESS};

/// Crate-local error; mapped to NTSTATUS in exactly one place (the seam).
enum DriverError {
    DeviceCreate(NTSTATUS),
    SymlinkCreate(NTSTATUS),
}

impl DriverError {
    fn to_status(self) -> NTSTATUS {
        match self {
            DriverError::DeviceCreate(s) | DriverError::SymlinkCreate(s) => s,
        }
    }
}

#[export_name = "DriverEntry"]
pub unsafe extern "system" fn driver_entry(
    driver: *mut DRIVER_OBJECT,
    _registry: *mut UNICODE_STRING,
) -> NTSTATUS {
    // Unload registered before any state exists: the first thing entry
    // guarantees is that teardown has an owner from this line onward.
    (*driver).DriverUnload = Some(driver_unload);
    match create_device(driver) {
        Ok(()) => STATUS_SUCCESS,
        Err(e) => e.to_status(),  // create_device already unwound its partials
    }
}

unsafe extern "system" fn driver_unload(_driver: *mut DRIVER_OBJECT) {
    // Reverse acquisition order: symlink, then device (mirror of
    // create_device). Same contract as the C++ template.
    delete_device();
}

fn create_device(_driver: *mut DRIVER_OBJECT) -> Result<(), DriverError> {
    // Safe-side logic above the seam: name construction, protocol checks.
    // The IoCreateDevice / IoCreateSymbolicLink FFI calls live in one
    // small unsafe block each, immediately followed by their NTSTATUS
    // test. On symlink failure the device is deleted before returning
    // Err(SymlinkCreate(..)) — partial acquisition never escapes.
    ffi_create_device_and_link()  // the one FFI seam block; see playbook 5
}

fn delete_device() {
    // Mirror-image release; guarded so a never-created device is a no-op,
    // which is what makes the failure path in create_device safe to share.
}
```

The discipline being demonstrated, beyond the signatures: the error enum carries the failing `NTSTATUS` out of the safe layer, the seam maps it once, and partial-acquisition unwinding happens *inside* `create_device` before the error propagates, so `driver_entry` never needs cleanup logic of its own beyond what unload already does. `ffi_create_device_and_link` is the single seam block: it performs the template's device-creation FFI calls and tests each `NTSTATUS` immediately. Implement it from the template's entry module (which names the exact calls); do not inline raw FFI into the safe functions above it.

## Worked example 2 — Device-less entry (PTE bridge) and the absence proof

Transport (b): the template's IOCTL example is **deleted**, not left half-wired. Entry registers unload, installs the bridge (`pte-hook-engine`), and creates no device object and no symbolic link.

```rust
#[export_name = "DriverEntry"]
pub unsafe extern "system" fn driver_entry(
    driver: *mut DRIVER_OBJECT,
    _registry: *mut UNICODE_STRING,
) -> NTSTATUS {
    (*driver).DriverUnload = Some(driver_unload);
    match bridge_install() {
        Ok(()) => STATUS_SUCCESS,
        Err(s) => {
            bridge_teardown();  // partial install unwinds here, once
            s
        }
    }
}

unsafe extern "system" fn driver_unload(_driver: *mut DRIVER_OBJECT) {
    // Service-loaded builds: this runs. Manual-mapped builds: the
    // mapper/cleaner executes this order (playbook step 8); the README
    // states which owner applies.
    bridge_teardown();
}
```

Absence proof, run in the lab VM with the driver loaded and the bridge functional — all three must be empty, or the build is not transport (b):

```powershell
Get-Item \\.\ArchiveLab -ErrorAction SilentlyContinue   # expect: nothing
# Kernel debugger, if attached:
#   !object \Device\ArchiveLab     -> Object not found
#   !object \DosDevices\ArchiveLab -> Object not found
```

Also confirm the deletion is real, not dormant: searching the built source for `IoCreateDevice` / `IoCreateSymbolicLink` returns no reachable call site. A dormant device path behind a runtime flag still ships the strings, the dispatch table entries, and the review burden of a transport the design rejected; a mapped build is judged on what its binary can do, not on what its flags currently select. If the absence check finds a device, delete the path, rebuild through the documented automation, and re-run the proof before enabling the bridge.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Bindgen fails with pages of errors in generated files | WDK upgraded (or reinstalled) without upgrading `wdk-sys`, or vice versa | Upgrade both deliberately, together, in lab (`windows-drivers-rs`); purge `target/`; rebuild from the recorded new tuple — do not patch generated bindings by hand |
| `cargo make` fails but plain `cargo build` "works" | The automation was bypassed: flags differ between the two paths and only one is the recorded configuration | Treat the documented automation as canonical; find which task diverges (read the task definitions) and fix or record the divergence — a build that only works the undocumented way is unrecorded |
| `.sys` appears but no `.inf` | Automation half-run, or the packaging task was skipped | Re-run the full documented flow from a clean tree (playbook step 2); both artifacts are Gate 1 pass criteria |
| Build succeeds, load rejected for signature/HVCI | Load policy, not code: Rust changes nothing about signing (`driver-signature-surface`) | Match posture to machine: test-signed only in a lab VM with test-signing on and HVCI state as recorded; production is EV-signed or BYOVD/manual-map |
| Load works, unload leaks a device/symlink | Release order is not the mirror of acquisition, or a feature acquired outside the entry/unload pair | Audit acquire sites against unload (playbook step 3); fix the order; cycle load/unload in the lab VM until `!object` checks are clean |
| Bugcheck on a code path containing `unwrap`/`expect` | Panic in kernel context = bugcheck; a reachable panic path survived review | Remove the panic path (playbook step 6 grep must be empty outside tests); return a `DriverError` and map it at the seam |
| Needed WDK function missing from bindings | The pinned `wdk-sys` generation predates (or postdates) the function's declaration | Add one small hand-written FFI declaration in a single module, matching the pinned headers; do not fork `wdk-sys` (`windows-drivers-rs`) |
| Slow iteration tempts bypassing Verifier or the automation | Bindgen + LTO costs per WDK pin are real (body: budget for it or pick C++) | Cache `target/` between iterations; keep Verifier on — the time saved by skipping it is repaid as a runtime bug hunt; if iteration speed is the binding constraint, the honest move is `wdk-template-cpp`, not a weaker process |
| Mapped build ignores unload and leaks on reload | Unload owner never assigned (playbook step 8) | Assign ownership in the README; mapper/cleaner executes teardown explicitly (`driver-trace-cleaner`) |

## Verification harness and checklist

All load testing in a disposable VM behind a pre-first-load snapshot. A failure at any gate stops the line; later gates assume earlier ones passed.

- **Gate 1 — clean-clone build.** Fresh clone, README tuple on the machine, documented automation run end-to-end. Pass: `.sys` **and** `.inf` produced, zero warnings in the driver crate, `.inf` present as an artifact rather than assumed.
- **Gate 2 — seam audit.** `grep -rn "unsafe" src/` returns seam sites only; the panic-path grep (playbook step 6) is empty outside tests; `Cargo.lock` is committed and `cargo tree` matches the README revisions.
- **Gate 3 — load/unload cycles.** 10 consecutive cycles in the lab VM under Driver Verifier (`verifier.exe /standard /driver <name>.sys`, enabled before Gate 3, reboot, then cycles). Pass: no bugcheck, no device/symlink residue after unload.
- **Gate 4 — INF service install.** From a clean snapshot: install via the generated INF, start/stop/start the service. Pass: all state transitions succeed; a stop leaves nothing behind. (Skipped only when the design is manual-map posture, in which case the README says so and Gate 4 is replaced by the mapper's own install proof.)
- **Gate 5 — transport honesty.** IOCTL build: usermode client round-trips one valid `REQUEST_DATA` and one malformed request (short buffer / oversized size), receiving success and a parameter error respectively, driver alive after both. PTE build: Worked Example 2 absence proof is empty while the bridge works.
- **Gate 6 — second-machine reproducibility.** A clean machine or fresh VM builds from the README tuple and commands alone and passes Gates 1–3. Record machine, tuple, and date in the README. This gate converts "builds on my box" into the template's actual promise.

## Limits and failure modes

- **Template ≠ transport, and ≠ pipeline.** The example device, the protocol behind it, bridge transport security, and cleaner coverage are all external decisions (`kernel-cheat-pipeline`, `pte-hook-engine`, `driver-trace-cleaner`). A clean template build proves the skeleton and the automation; reporting it as a working driver system overclaims by exactly those layers.
- **Iteration cost is a real constraint.** Bindgen regeneration per WDK pin plus LTO behaviour makes the edit/build/load loop slower than the C++ template's. The body's guidance stands: budget for it, cache `target/`, or choose `wdk-template-cpp` for the driver in question. Choosing Rust for identity while quietly skipping Verifier to recover the time inverts the actual trade.
- **Crate/WDK skew fails confusingly.** Version mismatches surface as generated-code noise, not as a version error at the point of mismatch. The tuple discipline (playbook step 1) is the mitigation; a build that "mostly works" after a one-sided upgrade is carrying unrecorded skew into every later gate.
- **KMDF depth from Rust is thinner than the C++ ecosystem.** Samples exist for the common shapes; exotic filter/streaming scenarios may still favour C++. Deciding per-driver is the skill's position — this template does not argue every driver into Rust.
- **Panic surface is an audit obligation, not a configuration flag.** Abort-style configuration removes unwinding; it does not remove the bugcheck. The grep gate exists because `unwrap` in a rarely-hit error path is precisely where a panic hides until production.
- **Manual-map posture voids template guarantees.** Service unload, INF install, and Verifier-by-name assume a service load. Under manual mapping, entry semantics and teardown ownership transfer to the mapper/cleaner; claiming template verification coverage for a mapped load is a category error the README's owner line (playbook step 8) exists to prevent.

## Combine matrix

| Need | Combine with | Contribution beyond this template |
|---|---|---|
| Crate-level wiring (`wdk-build` config, binding gaps, panic config) | `windows-drivers-rs` | The upstream crate map and upgrade discipline this template consumes |
| IOCTL protocol the lab device implements | `kernel-cheat-pipeline` | `REQUEST_DATA` semantics, client side, entity/overlay pipeline |
| Device-less bridge transport | `pte-hook-engine` | PTE remap mechanics; this template supplies entry/unload shape and the absence proof |
| Load posture: signing, HVCI, BYOVD | `driver-signature-surface`, `byovd-loader` | Why a correct Rust `.sys` still fails to load, and the manual-map alternative |
| Post-map trace cleanup | `driver-trace-cleaner` | PiDDB/`MmUnloadedDrivers`/DriverObject cleanup for mapped builds |
| Bring-up order and kernel surface | `ring0-kernel-cheat` | Sequencing and technique selection once the skeleton builds |
| C++ instead, when iteration cost binds | `wdk-template-cpp` | CMake/WDK template with the same entry/unload contract and faster loop |
| Separate UEFI/HV companion binary | `uefi-hypervisor-bridge` | Ring −1 load path; this skill covers the Windows driver only |

## Extended runbook — template surgery in order

The playbook chooses the transport; this runbook is the mechanical sequence for performing that deletion or retention without leaving either half-wired, using only the template's documented automation (`cargo make` or the README cargo flow, body) and its entry/unload shape.

**Surgery A — retain the device (IOCTL lab build).**

1. Build the untouched template; record artifact names and sizes in the lab log. Check: `.sys` and generated `.inf` both present (Gate 1).
2. Locate every device-creation site by searching the crate for the WDK device/symlink entry points named in the template's entry module. Check: the search returns the seam sites only — any device creation outside the entry module is moved behind the seam functions from Worked Example 1 before proceeding, because unload symmetry (playbook step 3) can only be audited when acquisition is concentrated.
3. Replace the example protocol payload with the shared `REQUEST_DATA` layout from `kernel-cheat-pipeline`: fixed-width fields, bounded length checks before any copy, `NTSTATUS` mapping in the one boundary function. Check: a malformed-request unit path exists in safe Rust above the seam (oversized length, unknown code) and is exercised on the build machine before any load, so the first IOCTL test in the VM is validating integration, not discovering the validation logic is wrong.
4. Rebuild through the documented automation, not a bare cargo invocation, and diff the task graph output against step 1's log. Check: same tasks, same flags, new binary; any task whose output changed is explained in the log before loading.

**Surgery B — delete the device (PTE-bridge build).**

1. Remove the device object creation, symbolic-link creation, and dispatch registration as one edit — including the strings that name them — rather than gating the call site. Check: searching the crate for the device/symlink entry points returns no reachable site (Worked Example 2's dormant-path rule).
2. Keep exactly two things from the template's device code: the unload-registration-first ordering in entry, and the reverse-order release habit. Both transfer verbatim to bridge acquire/release. Check: the entry module still reads as register-unload-first, then one install call, then success — the skeleton contract survives the transport swap unchanged.
3. Rebuild through the documented automation; confirm the generated `.inf` now describes a device-less driver or is absent per the template's flow for that shape, and that the README says which. Check: a stale INF describing the deleted device is a failed surgery — packaging artifacts must match the binary's actual surface (Gate 4).
4. Run the Worked Example 2 absence proof before enabling any bridge feature. Check: all three absence probes empty. A present device at this point means Surgery B is incomplete, and proceeding to bridge work ships both transports — the exact half-wired state playbook step 4 forbids.

**Load-cycle logging template (both surgeries).** For every load in the lab VM, the log line records: build identifier (tuple + git revision or file hash of the `.sys`), transport selected, Verifier state, cycle number, and outcome (clean unload / bugcheck code / policy rejection). Ten clean cycles of the *same* build identifier are Gate 3; cycles accumulated across different binaries prove nothing about any of them, and a log that cannot name the binary that bugchecked cannot be bisected. This is the Rust-template instance of the body's "record the pair that built successfully" rule, extended from the toolchain pair to the artifact: the pair that *loaded* successfully is the one worth recording.

**Automation-pathology checks.** Two failure signatures specific to this template's automation deserve named checks while the template is still pristine. First, the half-run: if `.sys` exists but `.inf` does not, a task in the middle of the documented flow failed or was skipped; re-running everything from a clean tree (not just the missing task) is the recovery, because partially regenerated artifacts are how a stale INF ends up describing a fresh binary. Second, the flag fork: if a manual `cargo build` succeeds where the documented automation fails, the automation encodes flags (target selection, profile, packaging steps) the manual invocation lacks — read the task definitions, find the divergence, and record the canonical path; do not "fix" the automation by deleting the task that disagrees until its purpose is understood from the template README. Both checks are cheap on day one and expensive after a week of feature builds has been layered over an unrecorded flag fork.
