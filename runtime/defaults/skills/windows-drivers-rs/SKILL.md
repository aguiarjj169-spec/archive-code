---
id: windows-drivers-rs
name: windows-drivers-rs
description: Official Microsoft windows-drivers-rs crates for pure Rust WDM/KMDF drivers with WDK. Trigger on windows-drivers-rs, wdk-sys, wdk-build, Rust driver, Microsoft WDK Rust.
source: https://github.com/microsoft/windows-drivers-rs
---

# windows-drivers-rs (Microsoft, Rust WDM/KMDF)

## Goal
Build production-shaped Windows drivers in Rust on Microsoft's maintained crates (`wdk-sys` bindings, `wdk-build` integration, sample drivers) instead of hand-rolling FFI. This skill is the crate-level map: what to use, how the pieces fit, and where the seams hurt.

## Reference repositories and pages
- microsoft/windows-drivers-rs — the crates and samples (`source` field above); pin to a recorded release, not floating HEAD
- apriorit/wdm-driver-example-rs — smaller template shape built on the same stack (`wdm-driver-rs` skill)
- Microsoft Learn: WDM/KMDF driver fundamentals, IOCTL transport, signing — the semantics stay Microsoft's regardless of language

## Crate map
- **`wdk-sys`** — generated bindings to the WDK (ntifs, fltmgr, etc.). Regenerated per WDK version; the installed WDK is the ABI, so record the pair.
- **`wdk-build`** — `build.rs` integration: include paths, libraries, cfg flags for kernel targets. Read its README before fighting include errors.
- **Samples in-repo** — start from the closest sample (simple WDM, KMDF) and delete features; do not write entry/device code from memory.

## Workflow
1. Pin versions first: WDK + SDK + Rust toolchain + crate revisions, recorded in README. Version skew here fails as bindgen noise, not as a clean error.
2. `cargo build --target <kernel-target>` per upstream docs; expect the first build to be slow (bindgen). Cache `target/` between iterations.
3. Keep `unsafe` at the FFI seam: entry trampoline, pool/IOCTL dispatch. Everything above the seam is safe Rust with explicit error types mapped to `NTSTATUS` at the boundary.
4. Package with the sample INF flow; signing/HVCI posture is identical to C drivers (`driver-signature-surface`) — Rust buys safety, not trust.

## Worked example (crate wiring shape)
```toml
# Cargo.toml — illustrative; pin exact versions from a known-good build.
[dependencies]
wdk-sys = { version = "=X.Y.Z" }

[build-dependencies]
wdk-build = { version = "=X.Y.Z" }
```
```rust
// build.rs
fn main() {
    wdk_build::configure_wdk_bin_path(); // per upstream docs for your pin
}
```
If a function you need is missing from the generated bindings for your WDK pin, the fix is a small hand-written FFI declaration in one module — not a fork of `wdk-sys`.

## Pitfalls and limits
- **WDK/crate skew:** new WDK without matching `wdk-sys` regeneration breaks builds in confusing places. Upgrade both deliberately, together, in lab.
- **KMDF from Rust is thinner than the C++ ecosystem.** Samples exist; exotic filter/streaming scenarios may still favor C++. Choose per-driver, not per-identity.
- **Panics are bugchecks.** No unwinding out of kernel entry; audit `panic = "abort"`-style configuration per current upstream guidance and never let a panic path cross into the driver.
- **UEFI/HV subsystems are separate binaries** (EDK2 C or Rust bare-metal crates) — this skill covers the Windows driver companion only (`uefi-hypervisor-bridge`).

## Verify
- Clean-clone build with pinned versions produces `.sys` + package artifacts.
- Driver Verifier passes load/unload/IOCTL smoke in lab.
- README records the WDK/SDK/crate triple that built; a second machine reproduces it.

## Combine with
`wdm-driver-rs` (template shape), `kernel-cheat-pipeline` (protocol and transports), `wdk-template-cpp` (when C++ is the better tool), `uefi-hypervisor-bridge` (if a separate HV binary exists).

## Prerequisites and environment matrix

This skill is crate-level: it assumes the reader can already build *a* Rust WDM driver (see `wdm-driver-rs` for the template shape) and is here to wire Microsoft's maintained crates correctly instead of hand-rolling FFI. The prerequisites are therefore sharper than a generic template's. The governing fact from the body: `wdk-sys` bindings are regenerated per WDK version, and the installed WDK is the ABI. Every row below is a consequence of that sentence.

| Component | Required posture | How to confirm | Failure if mismatched |
|---|---|---|---|
| Windows SDK + WDK pair | Paired install; the WDK version recorded in the README is the one `wdk-sys` was generated against | Kits folder version on disk = README tuple = the WDK `wdk-build` resolved at configure time | Bindgen noise: missing symbols, layout mismatches, or builds that succeed against stale headers and fail at load |
| `wdk-sys` crate | Exact pin (lockfile-frozen) whose generation targets the installed WDK | `Cargo.lock` committed; `cargo tree` shows the recorded revision; upstream README for the pin states its WDK target | Floating `wdk-sys` against a fixed WDK: same symptom class as SDK skew, one layer up, and harder to see because `Cargo.toml` looks stable |
| `wdk-build` crate | Version paired with the chosen `wdk-sys`; its `build.rs` integration is the only sanctioned way include paths, libraries, and kernel cfg flags enter the build | `build.rs` calls the upstream configuration entry point for the pin (body's worked example shape); build log shows kernel target selection | Hand-assembled include paths that work on the author's machine and nowhere else; missing cfg flags producing usermode-flavoured codegen for a kernel target |
| Rust toolchain | Recorded exactly (stable, or nightly if the pin's upstream guidance requires it); panic configuration audited per pin | `rustc --version` recorded; profile/dev/release panic settings read in `Cargo.toml` and matched against upstream guidance for the pin | Unwind configuration drift: a panic path that crosses into the driver (a bugcheck, per the body), or nightly-only features rejected on the recorded stable |
| Kernel target | The upstream-documented target for the pin, selected via the documented cargo invocation | Build log names the kernel target; artifact is a `.sys` produced by the sample INF/packaging flow | A usermode binary with a `.sys` name: loader failures at install time misdiagnosed as signing or INF problems |
| Sample baseline | The in-repo sample closest to the target driver, cloned as the starting tree (body: start from the closest sample and delete features) | Starting tree builds its sample `.sys` before any feature deletion begins | Writing entry/device code from memory and discovering, at Verifier time, which assumptions the samples encode for free |

The matrix has one non-obvious row worth stating plainly: the lockfile is a build input, not a generated convenience. Committing `Cargo.lock` and pinning `wdk-sys`/`wdk-build` with `=` revisions (the body's worked example uses illustrative `=X.Y.Z` pins — substitute the real recorded revisions) is what makes "recorded in README" checkable rather than aspirational. A README that names versions the lockfile does not contain is documentation drift, and Gate 6 below exists to catch it.

## Reference repositories — how to read them

**1. microsoft/windows-drivers-rs (the `source` field above).** The authoritative source for everything in this skill. Read in this order: the repository README (supported WDK versions, toolchain requirements, the documented build invocation for each sample — these paragraphs are the contract, and the version-support table is the first thing to check when any build step misbehaves), then the crate-level documentation for `wdk-sys` and `wdk-build` (how bindings are generated, what `wdk_build::configure_wdk_bin_path()`-style entry points expect, which cfg flags the build script sets), then the sample tree, choosing the sample by *mechanism* (simple WDM vs KMDF shape, IOCTL-bearing vs minimal) rather than by surface resemblance to the final driver. Samples are read by deletion: build the sample untouched, then remove feature surface until only the mechanism under study remains, then add the driver's own logic inside that remainder. What this repository does not provide: protocol design, transport choice, signing posture, or Verifier interpretation beyond the samples' own workflows — those live in `kernel-cheat-pipeline`, `driver-signature-surface`, and Microsoft Learn.

**2. apriorit/wdm-driver-example-rs.** The smaller template built on the same stack (`wdm-driver-rs` skill). Read it when the question is "what does a minimal, opinionated crate layout on these crates look like" — entry module shape, build automation, generated-INF flow — rather than "how do the crates work." Where the two disagree on wiring, the Microsoft repository wins: it is the upstream the template consumes, and template convenience never outranks crate contract.

**3. Microsoft Learn: WDM/KMDF fundamentals, IOCTL transport, signing.** The semantics layer, unchanged by language choice. Rust buys compile-time safety above the FFI seam; it buys nothing about load policy, buffer rules, or unload obligations. Every Learn statement about buffered IOCTL, pool lifetime, or INF requirements applies verbatim to a Rust driver, and a Rust-specific workaround that violates a Learn contract is a bug with good types.

Canonical-document boundary: Microsoft Learn and the upstream repository above are the only external authorities this skill cites. Third-party blog wiring (hand-copied `build.rs` fragments, `extern` blocks harvested from unrelated projects) is treated as unverified until checked against the pinned `wdk-sys` generation — and when a needed function is missing from the bindings, the sanctioned fix is one small hand-written FFI declaration in one module (body), checked against the installed WDK headers, not a copied block of unknown provenance.

## Implementation playbook

1. **Pin the triple first, together.** WDK + SDK + crate revisions, recorded in the README *and* frozen in `Cargo.lock` with `=` pins in `Cargo.toml`. Upgrade rule (body): WDK and `wdk-sys` move together, deliberately, in lab — never one without the other. Check: `cargo tree` output matches the README tuple character-for-character; purge any pre-existing `target/` from a previous pin before the first build (stale generated bindings in the cache are indistinguishable from current ones until they are not).
2. **Start from the closest sample and build it untouched.** Clone the sample by mechanism, run the documented invocation (`cargo build --target <kernel-target>` per upstream docs for the pin), produce the sample `.sys`. Check: the sample builds and loads (Gate 1–3) *before* a single line is deleted. A sample that does not build on this machine is a tuple problem (step 1), and feature work on top of it buries the evidence.
3. **Wire `build.rs` exactly as upstream documents for the pin.** The body's shape — `wdk_build::configure_wdk_bin_path()` per upstream docs for your pin — is the starting point; read the pin's `wdk-build` README for the current entry points, include-path handling, and cfg flags before writing the build script from memory. Check: build log shows the WDK include paths and kernel cfg actually being applied; a silent no-op build script produces a usermode-flavoured build that fails later at link/load.
4. **Delete features down to the mechanism.** Remove sample feature surface (extra devices, example IOCTLs, demo dispatch cases) until the tree contains only the mechanism the real driver needs. Check: after each deletion batch the sample still builds; the final remainder builds its `.sys` with no example-only strings, device names, or IOCTL codes left in the binary.
5. **Contain `unsafe` at the FFI seam.** Entry trampoline, pool calls, IOCTL dispatch: `unsafe` there, with do-not-cross comments naming the invariant each block upholds. Everything above the seam is safe Rust returning a crate-local error enum, mapped to `NTSTATUS` in one function at the boundary. Check: `grep -rn "unsafe" src/` returns seam sites only; each site's comment states what the caller must guarantee.
6. **Panic-proof before feature work.** Audit the profile configuration for the pin (abort-style, no unwinding out of kernel entry, per current upstream guidance — body: panics are bugchecks). Grep out `unwrap`/`expect`/`panic!`/`todo!`/`unimplemented!` from reachable paths. Check: the grep is empty outside `#[cfg(test)]`, and the `Cargo.toml` profile section matches the recorded upstream guidance for this pin, cited in the README.
7. **Fill missing bindings the sanctioned way.** When a needed WDK function is absent from the generated bindings for the pin: one hand-written FFI declaration module, signatures checked against the installed WDK headers on disk, `unsafe` contained at its call sites. Check: the module is small, named for what it declares, and the README records which pin gap it compensates — so the next deliberate upgrade (step 1) can delete it if the new generation includes the function.
8. **Add driver logic feature-by-feature, Verifier on.** Each feature lands with its release path; rebuild (`target/` cached between iterations — body), reload, cycle. Check: `verifier.exe /standard /driver <name>.sys` survives load/unload/IOCTL smoke for each feature before the next begins.
9. **Package through the sample flow; state the posture.** INF generation/install follows the sample's flow; signing/HVCI posture recorded as in `driver-signature-surface` (Rust buys safety, not trust — body). Check: clean-snapshot install → start → stop → start succeeds; README records WDK/SDK/crate triple, transport choice, and load posture in one place.

## Worked example 1 — Crate wiring and the build script, done by the book

The body's illustrative wiring, filled in as a procedure with checks. Pins shown as recorded values (substitute the real tuple from step 1; the shape is the deliverable).

```toml
# Cargo.toml — exact pins; Cargo.lock committed alongside.
[package]
name = "archive-driver"
edition = "2021"

[dependencies]
wdk-sys = { version = "=0.3.0" }        # FILL: revision generated for your WDK; verify in upstream README

[build-dependencies]
wdk-build = { version = "=0.3.0" }      # FILL: paired revision; wdk-sys and wdk-build move together

[profile.release]
panic = "abort"                          # per upstream guidance for the pin; audit, don't copy blindly
```

```rust
// build.rs — entry point verified against the pinned wdk-build README.
fn main() {
    wdk_build::configure_wdk_bin_path(); // per upstream docs for your pin
    // If the pin's README documents additional calls (cfg flags, lib
    // selection), they belong here, added from that README — not from
    // memory or from another project's build.rs.
}
```

Build and confirm, in order:

```powershell
cargo build --target <kernel-target>   # exact target string from the pin's upstream docs
# Check 1: build log shows kernel target + WDK paths applied (step 3).
# Check 2: commenting out configure_wdk_bin_path() breaks the build.
#          If it does not, the WDK paths are leaking in from somewhere
#          unrecorded (environment, stale cache) — purge target/ and
#          find the leak before proceeding; an accidental include path
#          is an unrecorded tuple leg.
cargo tree                             # Check 3: revisions match README + lockfile
```

Check 2 is the one operators skip, and it is the step that proves the build script is load-bearing rather than decorative. A build that succeeds with and without `wdk-build` configuration is being configured by accident — a machine-level environment variable, a stale generated file, or headers resolved from a different Kits install — and will fail on the next machine for reasons nobody can see in the source tree.

## Worked example 2 — Sample-to-driver: KMDF-shaped IOCTL feature on the seam

Shape: start from the closest in-repo sample (playbook step 2), delete to the IOCTL mechanism (step 4), then implement one feature above the seam. The transport here is the lab IOCTL path carrying the shared `REQUEST_DATA` protocol (`kernel-cheat-pipeline`); the KMDF-vs-WDM choice is made per-driver (body: KMDF from Rust is thinner; exotic scenarios may favour C++), and the example deliberately shows the seam discipline rather than a specific framework flavour.

```rust
// Safe logic above the seam: no unsafe, no raw pointers, NTSTATUS-free.
pub struct Request {
    pub code: u32,
    pub address: u64,
    pub size: u64,
}

pub enum DispatchError {
    Oversized,          // size bound violated before any copy
    UnsupportedCode,    // code not in the protocol table
}

pub fn handle_request(req: &Request, out_result: &mut u64) -> Result<(), DispatchError> {
    if req.size > MAX_TRANSFER {
        return Err(DispatchError::Oversized);
    }
    match supported(req.code) {
        true => { *out_result = do_operation(req); Ok(()) }
        false => Err(DispatchError::UnsupportedCode),
    }
}
```

```rust
// The seam: exactly one NTSTATUS mapping, exactly one copy site.
unsafe fn dispatch_seam(buffer: *mut u8, in_len: u32, out_len: u32) -> NTSTATUS {
    // SAFETY: caller (the framework callback) guarantees `buffer` is
    // valid for in_len read / out_len write for the call duration;
    // length checks below enforce the protocol struct size before
    // any field is read.
    if (in_len as usize) < size_of::<RequestWire>() || (out_len as usize) < size_of::<RequestWire>() {
        return STATUS_BUFFER_TOO_SMALL;
    }
    let wire = &*(buffer as *const RequestWire);
    let req = Request { code: wire.code, address: wire.address, size: wire.size };
    let mut result = 0u64;
    match handle_request(&req, &mut result) {
        Ok(()) => {
            (*(buffer as *mut RequestWire)).result = result;
            STATUS_SUCCESS
        }
        Err(DispatchError::Oversized) => STATUS_INVALID_PARAMETER,
        Err(DispatchError::UnsupportedCode) => STATUS_INVALID_DEVICE_REQUEST,
    }
}
```

Reading it against the playbook: bounds and code validation happen in testable safe code (unit-test `handle_request` with oversized and unknown-code inputs on the build machine, no driver load required); the seam owns the only raw-pointer dereference and the only `NTSTATUS` decisions; buffer-too-small is returned before any struct is read. If `RequestWire`'s layout needs a declaration the pinned bindings lack, it goes in the one FFI module from step 7 — sized and aligned against the installed headers, with the pin gap recorded.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| First build floods errors inside generated `wdk-sys` output | Bindgen running against a WDK the crate pin was not generated for (one-sided upgrade) | Move WDK and `wdk-sys` together (playbook step 1); purge `target/`; rebuild. Do not edit generated bindings — they regenerate |
| Build succeeds with `configure_wdk_bin_path()` removed | WDK paths leaking from environment or stale cache; the build script is decorative | Worked Example 1, Check 2: purge `target/`, unset stray env, prove the build script is load-bearing before trusting any build |
| Missing function the C++ headers declare | The pinned bindings generation predates/postdates the declaration | One hand-written FFI module checked against installed headers (playbook step 7); record the pin gap for the next upgrade |
| Panic reaches kernel entry / bugcheck on an error path | Panic configuration not audited for the pin, or a reachable `unwrap`/`expect` survived review | Playbook step 6: profile audit against upstream-for-pin guidance; grep gate empty outside tests; return errors, map at the seam |
| Usermode-flavoured binary: loads as wrong subsystem or fails loader checks | Kernel target not selected, or `wdk-build` cfg flags not applied | Confirm the documented `--target <kernel-target>` invocation and build-log cfg application (step 3); a `.sys` name on a usermode binary is a target bug, not a signing bug |
| `cargo build` works, documented sample invocation fails (or raises a different error set) | Two flag paths diverge; only the one in the upstream docs for the pin is recorded | Use the upstream-documented invocation as canonical; diff the flag sets and record the canonical one — divergence is unrecorded configuration |
| KMDF scenario needs an API the Rust samples don't reach | KMDF-from-Rust coverage is thinner than C++ (body) — a real ecosystem edge, not a wiring bug | First look for the missing binding gap (step 7); if the *framework* surface is the gap, decide per-driver: C++ via `wdk-template-cpp` may be the right tool (body) |
| Second machine fails where the first succeeds | Tuple drift: lockfile, toolchain, or WDK differs and the README didn't capture which leg | Gate 6 discipline: diff `cargo tree`, `rustc --version`, and Kits folders between machines; fix the record so the drift becomes impossible to miss |
| Correct `.sys`, load rejected | Load policy (signing/HVCI), identical for Rust and C++ | `driver-signature-surface`: match posture to machine; never debug crate wiring for a policy rejection |

## Verification harness and checklist

Disposable VM, snapshot before first load; gates in order, stop at first failure.

- **Gate 1 — sample-first proof.** The untouched closest sample builds its `.sys` and loads/unloads in the lab VM before any deletion (playbook step 2). This isolates tuple/wiring faults from feature faults permanently: every later failure is either a deletion or a feature, never "the crates never worked here."
- **Gate 2 — wiring proof.** Worked Example 1 checks: kernel target and WDK paths in the build log; build breaks when the `wdk-build` configuration is removed; `cargo tree` = README tuple = lockfile. All three, or the wiring is accidental.
- **Gate 3 — seam and panic audit.** `unsafe` grep returns seam sites only, each with its invariant comment; panic grep empty outside tests; profile panic setting matches recorded upstream-for-pin guidance.
- **Gate 4 — Verifier smoke.** `verifier.exe /standard /driver <name>.sys`; load/unload plus one valid and one malformed IOCTL (lab transport) or bridge bring-up (device-less). Pass: no bugcheck across cycles; malformed input yields the mapped error status, driver alive.
- **Gate 5 — package flow.** Sample INF flow from a clean snapshot: install → start → stop → start. Pass: all transitions succeed, no residue after stop.
- **Gate 6 — second-machine reproduction.** Fresh machine/VM, README tuple and lockfile from the repo, documented invocation. Pass: identical artifact class (`.sys` + package) and Gates 1–4 green there. Record the WDK/SDK/crate triple that built, per the body's Verify line — in the README, where the next operator reads it before touching anything.

## Limits and failure modes

- **Skew fails as noise, not as error.** The body's central warning stands over every section above: WDK/crate mismatch produces bindgen and generated-code failures far from the cause. The paired-upgrade rule and the lockfile are the entire mitigation; there is no warning flag that substitutes for them.
- **Rust buys safety above the seam only.** Foreign-function lifetime mistakes, pool-ownership errors, and unload-order bugs survive the borrow checker because they live at the seam. Verifier remains mandatory; "it compiles" is not evidence about the `unsafe` blocks, which is where the remaining bug class concentrates.
- **KMDF depth is the known thin edge.** Common WDM/KMDF shapes are covered by samples; exotic filter/streaming scenarios may still favour C++. Choosing C++ for such a driver is the skill working as intended, not a failure of the Rust path.
- **Panic configuration is pin-relative.** Upstream guidance evolves with crate revisions; a profile copied from an older pin (or another project) may not match the current pin's requirements. Audit per pin, record per pin, re-audit on upgrade.
- **This skill is the Windows-companion layer only.** UEFI/HV subsystems are separate binaries (EDK2 C or Rust bare-metal crates — body); nothing here loads, measures, or bridges a hypervisor. Designs needing that layer combine with `uefi-hypervisor-bridge`, and conflating the two load paths produces verification claims neither half earned.
- **Generated bindings are a cached artifact, not source.** Editing them, or letting a stale `target/` stand in for a regeneration, silently un-pins the tuple. Purge on every deliberate upgrade; treat any build that cannot name its bindings generation as unrecorded.

## Combine matrix

| Need | Combine with | Contribution beyond this skill |
|---|---|---|
| Minimal template shape on these crates | `wdm-driver-rs` | apriorit template layout, automation, and the two-transports adaptation |
| Protocol and client pipeline above the driver | `kernel-cheat-pipeline`, `usermode_client_prompt` | `REQUEST_DATA` semantics, entity loop, overlay |
| Device-less transport | `pte-hook-engine` | PTE bridge mechanics replacing the IOCTL seam shown here |
| Signing / HVCI / BYOVD load posture | `driver-signature-surface`, `byovd-loader` | Why correct Rust binaries still fail to load, and the alternative load paths |
| C++ driver where Rust coverage or iteration cost binds | `wdk-template-cpp` | CMake + WDK template, same contract, faster loop |
| UEFI-loaded hypervisor companion | `uefi-hypervisor-bridge` | Ring −1 binary and VMCALL bridge; separate load path, separate verification |
| Defender's-eye view of driver frames | `kernel-ac-study`, `ring0-kernel-cheat` | Stackwalk surface analysis and bring-up sequencing around the driver |
| Post-map cleanup of the loaded driver | `driver-trace-cleaner` | Trace artifacts a service-loaded Rust driver never creates but a mapped one does |

## Extended runbook — pin upgrades and sample deletion, mechanically

The playbook owns the decisions (paired upgrades, sample-first, seam containment); this runbook is the ordered mechanics for the two operations operators actually repeat: upgrading the WDK/crate pin, and deleting a sample down to a driver. Both are byte-countable, checkable procedures rather than judgement calls.

**Pin upgrade procedure (WDK + `wdk-sys` + `wdk-build`, together).**

1. Record the old tuple from the README and `cargo tree` into the lab log before touching anything. Check: the log names WDK version, SDK version, toolchain, and both crate revisions — this is the rollback target.
2. Install the new paired SDK/WDK; confirm the upstream version-support table for the target `wdk-sys` revision explicitly lists that WDK (the repository README of `windows-drivers-rs` is the authority; a crate that merely *resolves* is not a crate that is *supported* for the pair). Check: the support table line is quoted into the log, not paraphrased from memory.
3. Update the `=` pins and regenerate the lockfile; purge `target/` completely. Check: `cargo tree` shows exactly the new recorded revisions and no stragglers from the old pin (a mixed-generation tree is the upgrade failing silently — see the Limits section on cached bindings).
4. Build the current driver with no source changes. Check outcomes in order: (a) clean build — proceed to step 6; (b) failures confined to generated-bindings noise (missing/renamed declarations) — the sanctioned fix is the step-7 FFI module for genuinely absent functions plus call-site updates for renamed ones, each recorded; (c) failures in driver logic against changed struct layouts — stop, this is a semantics change in the WDK, and the upgrade is now a port, planned as such rather than patched as noise.
5. Run Gates 3–5 (seam/panic audit, Verifier smoke, package flow) on the upgraded pin before declaring the upgrade done. Check: Verifier cycles pass on the new generation; the panic configuration is re-audited against the new pin's upstream guidance (playbook step 6 is per-pin, and an upgrade silently voids the previous pin's audit).
6. Rewrite the README tuple and the upgrade log entry: old tuple, new tuple, support-table citation, any step-7 FFI modules added or deleted because the new generation changed what it declares. Check: a reader can reconstruct both pins from the log — the rollback path (reinstall old WDK, restore old pins and lockfile, purge, rebuild) is written down while it is still cheap to test, and ideally smoke-tested once by the second machine of Gate 6.

**Sample-deletion procedure (closest sample → driver skeleton).**

1. Build and load the untouched sample (Gate 1). Record its device names, IOCTL codes, and strings as the *deletion manifest* — everything on this list must be gone from the final binary or deliberately retained with a reason. Check: the manifest exists before the first deletion, because after the first deletion nobody remembers what the sample shipped.
2. Delete by feature surface, smallest first: example-only IOCTL cases, demo dispatch branches, auxiliary devices. Rebuild after each batch through the documented invocation. Check per batch: still builds, still loads; `strings` (or equivalent inspection) on the `.sys` shows the deleted batch's markers gone. A batch that breaks the build is reverted and split — sample code is usually interdependent in exactly the places the manifest predicts.
3. When only the target mechanism remains, introduce the driver's own safe layer above the seam (Worked Example 2's shape) one feature at a time, each with its unit-testable validation on the build machine. Check: the deletion manifest is fully struck through or justified item-by-item in the README; the binary contains no example device name and no example IOCTL code that the design did not choose.
4. Close with the package flow from the sample (playbook step 9) and Gate 6 on a second machine. Check: the second machine's build comes from the README tuple plus lockfile alone; if it needs anything that only exists on the first machine, that thing is an unrecorded tuple leg and goes into the README before the driver is called reproducible.

**Binding-gap ledger.** Playbook step 7's hand-written FFI modules accumulate across upgrades if nobody keeps the list. Maintain, in the README, a short table: declaration, why the pinned generation lacks it, header line it was checked against, date/pin added. On each pin upgrade (procedure above, step 4b), walk the ledger and delete every entry the new generation now declares — a stale hand-written declaration shadowing a generated one is a layout-divergence bug waiting for its first caller. The ledger is also the audit trail that distinguishes this skill's sanctioned small FFI module from the unverified copied blocks the References section warns against: provenance is the difference.
