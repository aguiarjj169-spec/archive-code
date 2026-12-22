---
id: driver-signature-surface
name: driver-signature-surface
description: Driver signature enforcement, CI, test-signing, BYOVD trust lifetime for cheat load paths.
---

# Driver Signature Surface

## Goal
Operational constraints for cheat driver load and platform trust. Measure environment before promising load strategies.

## Procedure
1. Record Secure Boot, HVCI, Hyper-V/VBS, test-signing.
2. Choose load path (lab service vs manual-map vs EFI HV) consistent with measurements.
3. For BYOVD, track blocklist reality of the helper driver.
4. For HWID, inventory actual queries before spoofing.
5. Do not claim TPM hardware forgery via registry edits.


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

## Mature expansion — measuring the signature surface before choosing a load path

### Prerequisites and environment matrix

This skill exists to stop load-path promises that the platform will refuse. The base Procedure — record Secure Boot, HVCI, Hyper-V/VBS, test-signing; choose lab service vs manual-map vs EFI hypervisor consistently with measurements; track BYOVD blocklist reality; inventory HWID queries; never claim TPM forgery via registry edits — becomes concrete only when each recorded item has a named probe and a named consequence. Fill the matrix with probe output, not impressions.

| Surface | Probe (run as administrator where noted) | Values that change the decision |
|---|---|---|
| Windows build + UBR | `winver`; `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion` (`CurrentBuildNumber`, `UBR`) | Selects which CI/blocklist reality applies; conclusions never transfer across builds unverified |
| Secure Boot | `Confirm-SecureBootUEFI` (PowerShell) | On: boot chain anchored in enrolled UEFI keys; EFI-load strategies must reckon with it. Off in the field is itself a recorded deviation, not a default |
| Test-signing | `bcdedit /enum {current}` → `testsigning` line | `Yes` = lab machine, full stop. Any field claim sourced from a test-signing box is invalid on arrival |
| HVCI / Memory Integrity | Windows Security → Device security → Core isolation; corroborate with the Code Integrity operational event log | On: unsigned/manual-mapped code execution may be denied even with a working load primitive; fail closed per `byovd-loader` |
| VBS / Hyper-V | Optional Features state (`Get-WindowsOptionalFeature -Online` for Hyper-V components); Device Guard registry (`HKLM\SYSTEM\CurrentControlSet\Control\DeviceGuard`, `EnableVirtualizationBasedSecurity`) | Running VBS changes what Ring-0 code can do and how it is observed; Type-2 hypervisor strategies must check for an occupant |
| Code Integrity / WDAC policy | `CiTool -lp` (policy listing) where present; review `Microsoft-Windows-CodeIntegrity/Operational` log for policy enforcement events | An enforced WDAC policy can deny service start outright; the loader must read this before staging, not after a 577-class failure |
| Driver blocklist state | Review whether the specific helper `.sys` (by signer + hash) is refused on this build; check the Code Integrity log entry naming the image | This is the BYOVD trust-lifetime question in its operational form: a helper that loaded last month on this build may be refused today, and the log, not folklore, is the evidence |
| Helper signature facts | `Get-AuthenticodeSignature <helper.sys>` → `SignerCertificate`, `Status`; `certutil -hashfile <helper.sys> SHA256` | Signer identity + hash are the unit that blocklists revoke; record both per helper build |
| Payload signing story | Same two commands on the payload `.sys`; `signtool verify /kp /v <payload.sys>` for kernel-policy verification | Determines whether the service load path is even available without BYOVD; test-signed payloads are lab-only artifacts |
| INF/catalog state (service path) | `sc qc <service>`; `driverquery /v` for the loaded module's signer/path row | A visible service-loaded driver carries catalog+service residue the manual-map path avoids; choose knowingly |
| Snapshot + log capture | VM snapshot name; exported Code Integrity log path | Every load-path experiment must be replayable from its log, especially refusals — a refusal with no log line is an anecdote |

Two recording rules from the base body, enforced here: (1) "disable Secure Boot" is a lab instruction, never a product feature — any matrix row depending on it marks the whole report lab-scoped; (2) HWID work inventories actual queries first (`ac-surface-map`) — signature-surface rows must not silently absorb HWID spoofing claims.

### Reference repositories — how to read them

No new repositories are introduced for this skill; the ones already in the body each answer a different layer of the signature question.

- Microsoft WDK documentation on driver signing, Code Integrity, HVCI/Memory Integrity, and test-signing (named in the body's canonical material as Microsoft docs on Secure Boot overview, Code Integrity, HVCI): read for the *policy semantics* — what test-signing actually relaxes (it does not relax HVCI), what a CI policy denial looks like in the event log, and why production kernel drivers need a real signing story. This is the authority; writeups paraphrase it wrong at exactly the load-bearing details.
- `microsoft/windows-drivers-rs`, `apriorit/wdm-driver-example-rs`, `build-cpp/wdk_template`: read for how the payload is *built and packaged* before signing questions arise — INF presence, catalog generation, and (for Rust) how the `.sys` is assembled. A payload that cannot be produced reproducibly by one of these templates has a signing story built on sand.
- Hypervisor repositories in the body (`tandasat/barevisor`, `memN0ps/illusion-rs`, `tandasat/MiniVisorPkg`, `wbenny/hvpp`, `tandasat/HyperPlatform`): read for the EFI/boot-path side of the surface — what each loader assumes about Secure Boot state at the moment it runs, and whether that assumption is "Secure Boot on with enrolled keys" (signed shim/boot app reality) or an unst-enrolled lab assumption. The signature question for an EFI hypervisor is answered at boot time, before Windows CI exists.
- Public kdmapper-style/BYOVD writeups (already in the body as research): read *only* for helper-driver identification — which signed-but-vulnerable helpers exist and what primitive each exposes. Their load-success claims are dated to a build and a blocklist state; re-verify both on the target before staging (matrix rows above).

### The surface, mechanism by mechanism

**Code Integrity (CI) at load time.** When a kernel driver image is loaded through the service path, CI verifies the signature chain and applies policy (including the vulnerable-driver blocklist) before the image runs. A refusal surfaces as service-start failure in the loader and a named-image event in the Code Integrity log. Manual mapping does not "bypass CI" in any durable sense — it declines to ask CI's load question and instead faces HVCI's execute question, which is why the base body pairs every BYOVD discussion with HVCI detection and fail-closed behaviour.

**Test-signing.** `bcdedit /set testsigning on` (lab reboot required) permits test-signed drivers and displays the test-mode watermark. It is a development convenience with three hard edges: it does not weaken HVCI's unsigned-execution denial, it is visible in every forensic read of the boot configuration, and a field machine found in test-signing mode is a machine whose report must be discarded. Test-signing results prove your driver *logic*; they prove nothing about field loadability.

**HVCI / Memory Integrity.** With VBS-backed HVCI on, the hypervisor enforces code integrity for kernel execution: unsigned pages are not executable regardless of how they were allocated or mapped. For this skill the operational point is classification: separate "image refused at load" (CI/blocklist, log-visible) from "image mapped but never executed" (HVCI) from "image executed but writes denied" (VBS-protected resources). Each class routes to a different sibling skill; conflating them produces retry loops against a platform decision.

**Secure Boot.** Anchors the boot chain in firmware-enrolled keys (PK/KEK/db). It governs whether boot-path components (boot manager, EFI hypervisor loaders) may run, and it is the reason UEFI-hypervisor strategies must document their platform-key reality. It does not, by itself, sign or refuse a runtime service-loaded driver — that is CI's job — but the two are enrolled together on modern installs and must be recorded together.

**Blocklist lifetime for BYOVD helpers.** BYOVD relies on a *still-trusted* signature (base manual). Trust rots along two axes: Microsoft's vulnerable-driver blocklist revokes specific helper hashes/signers, and AC vendors watchlist helper loads independently. Operationally this means the helper identity (signer + SHA-256) is a perishable asset with an unknown expiry, tracked per Windows build in the matrix, re-verified before every field cycle, and never marketed as a durable capability. When the blocklist wins, the correct report is "primitive revoked on build X as of date Y," with the Code Integrity log line attached.

**WDAC / enterprise CI policy.** On managed machines an enforced WDAC policy replaces default allow rules; a driver can be refused even with a valid signature if the policy does not allow it. `CiTool` policy listing plus the event log differentiate "policy denied" from "signature invalid" — the fix paths (policy exception vs signing story) are entirely different, and only one of them is the operator's to make.

### Implementation playbook

1. **Write `docs/ENVIRONMENT.md` first** (base requirement for trust-surface work). The matrix above, filled by probe output pasted verbatim, before any loader code is discussed.
2. **Classify the machine.** Lab (test-signing permitted, snapshot discipline) or field (no test-signing, no Secure Boot tampering)? The classification gates which load paths may be *proposed*, per the base Procedure step 2.
3. **Probe the helper, not the folklore.** `Get-AuthenticodeSignature` + SHA-256 for the exact helper build; check the Code Integrity log for any prior refusal of that hash on this build. A helper with a logged refusal is dead on this machine until the matrix says otherwise.
4. **Choose the load path from measurements.** Service load (real signing story, visible residue, cleaner handles it) vs BYOVD manual map (helper trust lifetime, HVCI gate) vs EFI hypervisor (boot-path keys, earliest trust question). Write the choice and its deciding matrix rows into ENVIRONMENT.md.
5. **Preflight in the loader.** The loader runs the probe set itself and refuses to stage on a failing classification (Worked example 2) — preflight is code, not a wiki page, because the next operator will not re-read the wiki.
6. **Attempt once, log everything.** One staging attempt with full log capture: service result/`GetLastError`, device open result, first CI log line naming the image. Retry loops against CI refusals are forbidden; a refusal is data.
7. **Classify the outcome** into exactly one bucket — loaded, CI/blocklist-refused, HVCI-execution-denied, policy-denied, helper-primitive-failed — and route: refusal classes to this skill's report, primitive failures to `byovd-loader`, execution denial to the hypervisor/loader decision.
8. **Re-verify on every build change.** Windows cumulative update, helper swap, or policy change invalidates the matrix; re-run steps 1–7. Date every claim with build + helper hash.

### Worked example 1 — environment probe producing the matrix row set (PowerShell, lab/field read-only)

```powershell
# Run elevated. Read-only: records facts, changes nothing.
$ci = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion'
$ubr = (Get-ItemProperty $ci).UBR
$build = (Get-ItemProperty $ci).CurrentBuildNumber

[pscustomobject]@{
  Build        = "$build.$ubr"
  SecureBoot   = Confirm-SecureBootUEFI
  TestSigning  = ((bcdedit /enum '{current}') -match 'testsigning\s+(\w+)')[0] -replace '.*\s',''
  VbsRegistry  = (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\DeviceGuard' -ErrorAction SilentlyContinue).EnableVirtualizationBasedSecurity
} | Format-List

# Helper facts: signer + hash are the blocklist unit. Record both.
Get-AuthenticodeSignature .\helper.sys | Select-Object Status, @{n='Signer';e={$_.SignerCertificate.Subject}}, @{n='Thumbprint';e={$_.SignerCertificate.Thumbprint}}
certutil -hashfile .\helper.sys SHA256

# Kernel-policy verification for a service-load candidate payload:
signtool verify /kp /v .\payload.sys

# Refusal evidence: most recent Code Integrity events naming images.
Get-WinEvent -LogName 'Microsoft-Windows-CodeIntegrity/Operational' -MaxEvents 20 |
  Select-Object TimeCreated, Id, Message | Format-List
```

Output of this block lands verbatim in `docs/ENVIRONMENT.md`; the `TestSigning` row reading `Yes` reclassifies the entire report as lab-scoped regardless of intent.

### Worked example 2 — loader preflight refusing a doomed staging (C++)

```cpp
// Preflight runs before CreateService. It encodes the playbook's rule:
// a classification failure is reported once, with the deciding fact,
// and nothing is staged. No retry loop exists below this function.
enum class LoadVerdict { ServicePath, ByovdPath, Refuse };

struct PreflightFacts {
    bool SecureBootOn; bool TestSigning; bool HvciOn; bool VbsOn;
    bool HelperRefusedInLog;   // CI log names this helper hash on this build
    bool HelperSignatureValid; // Get-AuthenticodeSignature-equivalent check
};

static LoadVerdict Preflight(const PreflightFacts& f, bool WantManualMap, const wchar_t** Why) {
    if (f.TestSigning) { *Why = L"test-signing on: lab machine, no field conclusions"; return LoadVerdict::Refuse; }
    if (f.HvciOn && WantManualMap) {
        *Why = L"HVCI on: manually mapped unsigned payload will not execute; fail closed";
        return LoadVerdict::Refuse;
    }
    if (WantManualMap && (!f.HelperSignatureValid || f.HelperRefusedInLog)) {
        *Why = L"helper signature invalid or already refused by CI on this build";
        return LoadVerdict::Refuse;
    }
    return WantManualMap ? LoadVerdict::ByovdPath : LoadVerdict::ServicePath;
}
```

`PreflightFacts` are filled by the loader from the same probes as Worked example 1 (registry, `bcdedit` parse via `BCDEdit` library or child-process output, CI log query via `EvtQuery`/`EvtNext`); the example's point is structural — every `Refuse` carries its deciding fact in `Why`, so the log after a refusal is self-explaining.

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Service start fails, error 577-class, driver "is signed" | CI refused the image: blocklisted vulnerable helper, or policy does not allow this signer | Read the Code Integrity log line naming the image; classify blocklist vs policy using Worked example 1 output; do not re-sign-and-retry blindly |
| Works in lab, refused on field machine | Lab was test-signing or non-HVCI; field machine is neither | Discard the lab conclusion for field purposes; re-run the matrix on the field machine and re-choose the path (playbook step 4) |
| Manual map "succeeds," entry never runs, HVCI on | HVCI execution denial, not a mapper bug | Preflight should have refused (Worked example 2); classify as HVCI-denied and route to hypervisor decision or lab-only scope |
| Helper loaded yesterday, refused today, same build | Blocklist/policy updated between runs (revocation applied) | Record helper hash + date + log line; the primitive is revoked — report lifetime, do not hunt for a settings toggle that un-revokes it |
| `signtool verify /kp` passes but service load still refused | WDAC policy allows the signature class but not this image/policy rule | List policies (`CiTool`), read the denial event; this is a policy-denied bucket, not a signing defect |
| Secure Boot off reported by a "field" machine | Machine was deliberately de-enrolled for lab work or firmware was reset | Reclassify the report lab-scoped; Secure Boot state is a matrix fact with consequences, not a nuisance to omit |
| TPM/attestation claims in a load-path proposal | Category error: registry/WMI edits do not forge PCR measurements (base rule) | Remove the claim; use `secure-boot-tpm-surface` to measure what the title actually queries |

### Verification harness and checklist

- [ ] `docs/ENVIRONMENT.md` exists, filled by probe output (not prose), dated, with build+UBR.
- [ ] Machine classified lab vs field; test-signing row explicitly read.
- [ ] Helper signer + SHA-256 recorded; CI log checked for prior refusal of that hash.
- [ ] Load path chosen from matrix rows, with deciding rows cited in ENVIRONMENT.md.
- [ ] Loader preflight exercised in both directions (refuse path on a deliberately bad fact, proceed path on known-good lab facts).
- [ ] Exactly one staging attempt per experiment, with service result + CI log capture attached.
- [ ] Outcome bucketed (loaded / CI-refused / HVCI-denied / policy-denied / primitive-failed) and routed.
- [ ] Re-verification date set: next WINDOWS update, helper swap, or policy change reopens steps 1–8.

### Limits and failure modes

- **Signature validity is not loadability.** A valid chain can still be blocklisted, policy-denied, or HVCI-blocked at execute. Reports must name which gate decided, with log evidence.
- **Helper trust is perishable and externally revoked.** The operator does not control the expiry; the honest deliverable is a dated lifetime record per helper hash per build.
- **Test-signing proves logic, not deployability.** Any capability only demonstrated under test-signing is a lab capability until re-demonstrated under field classification.
- **Secure Boot and CI are separate questions** that share an enrolment history; answering one from the other is the commonest matrix error.
- **No registry edit forges hardware trust.** TPM PCRs, measured boot, and attestation are outside what usermode/registry manipulation can honestly claim (base Procedure step 5); HWID spoofing questions belong to inventory-first measurement, not this surface.

### Reading the Code Integrity log like evidence

Every refusal worth reporting has a corresponding log record; every report without one is downgraded to anecdote. Practical reading rules for the `Microsoft-Windows-CodeIntegrity/Operational` log:

1. **Filter by image, not by time alone.** The message names the refused image; match it against the helper/payload hash recorded in the matrix. A refusal line for a *different* driver in the same minute is not your evidence.
2. **Separate policy from signature.** Policy-denial language (not allowed under policy) routes to the WDAC bucket; signature/blocklist language (invalid, untrusted, revoked-equivalent) routes to the CI-refusal bucket. The fix paths, owners, and re-test procedures differ completely.
3. **Correlate with the loader's own result.** Service-start error, timestamp, and log-record timestamp must agree within the experiment window. A log line predating the snapshot is prior-run residue and must be labelled as such.
4. **Capture before reboot.** The log is the experiment's primary artifact; export it (`Get-WinEvent ... | Export-Clixml` or `wevtutil epl`) into the lab evidence folder before any reboot, snapshot restore, or `bcdedit` change destroys the correlation.
5. **Negative evidence counts.** A successful load has no refusal line for that hash post-dating the attempt start; stating "no refusal recorded for hash H after time T on build B" is a precise, checkable claim — phrase field results that way.

Signing lifecycle, for the service path: build reproducibly from `build-cpp/wdk_template` or the Rust templates → sign with the operator's real signing story → verify with `signtool verify /kp /v` → record signer thumbprint + SHA-256 in the matrix → load once with log capture. A test-signed artifact skips the middle two steps and is therefore a lab artifact by construction, however the report wishes otherwise. Certificate expiry/revocation is a calendar risk tracked in the matrix: record thumbprint and expiry alongside the hash, because a helper/payload that verified last quarter can fail verification this quarter with no code change at all.

### Combine matrix

| Pairing | How they compose | Watch-out |
|---|---|---|
| `driver-signature-surface` + `byovd-loader` | This skill supplies the preflight classification the loader obeys | Loader must refuse on Refuse verdicts, not warn-and-proceed |
| `driver-signature-surface` + `driver_stealth_mechanisms` | Service-path loads leave catalog/service residue the stealth bundle cleans | Manual-map path has a different residue set; clean the path you actually took |
| `driver-signature-surface` + `secure-boot-tpm-surface` | Adjacent trust surfaces: this skill owns CI/signing/HVCI gates, that one owns Secure Boot/PCR measurement depth | Do not let either skill absorb the other's claims (e.g., HVCI ≠ Secure Boot) |
| `driver-signature-surface` + `uefi-hypervisor-bridge` | EFI path moves the trust question to boot-time keys | Hypervisor loading does not repeal HVCI for the Windows-side payload by assertion; re-measure |
| `driver-signature-surface` + `ac-surface-map` | AC module/driver-load watchlists are the second revocation axis for helpers | Microsoft permitting a load and the AC ignoring it are independent facts; record both |
| `driver-signature-surface` + `kernel-cheat-pipeline` | Pipeline consumes this skill's verdict as its load-path input | A pipeline report citing no ENVIRONMENT.md classification is incomplete by construction |
