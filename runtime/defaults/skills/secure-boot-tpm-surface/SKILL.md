---
id: secure-boot-tpm-surface
name: secure-boot-tpm-surface
description: Secure Boot, measured boot, TPM PCRs vs software HWID queries for cheat design.
---

# Secure Boot & TPM Surface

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

## Mature expansion — Secure Boot, measured boot, and TPM versus software HWID queries

### Prerequisites and environment matrix

The base Procedure for this skill is short and load-bearing: record Secure Boot, HVCI, Hyper-V/VBS, and test-signing; choose the load path consistent with the measurements; track BYOVD blocklist reality; inventory actual HWID queries before spoofing anything; do not claim TPM hardware forgery via registry edits. Each clause maps to a measurable row below. The last two rows are where most cheat-design errors live, so they get probes, not adjectives.

| Row | Probe | What the values actually decide |
|---|---|---|
| Secure Boot state | `Confirm-SecureBootUEFI` | Whether the firmware boot chain is enforcing enrolled keys at all |
| Key enrolment variables (lab, admin) | SecureBoot PowerShell module: `Get-SecureBootUEFI -Name PK`, `-Name KEK`, `-Name db`, `-Name dbx` | Whose keys anchor chains — an EFI load strategy is a claim about `db` contents, stated this way or not at all |
| TPM presence/readiness | `Get-Tpm` → `TpmPresent`, `TpmReady`, `TpmEnabled`, `ManufacturerIdTxt`, `FirmwareVersion` | Whether there is hardware to measure with, and whether Windows has initialised it (`TpmReady` false after a firmware toggle means reboot/initialise before concluding anything) |
| Measured boot logs | `C:\Windows\Logs\MeasuredBoot\*.log` (created when measured boot logging is enabled); `Get-WinEvent -LogName 'Microsoft-Windows-TPM-WMI'` | The recorded PCR story for the last boots: what was measured, in what order, with what digests |
| BitLocker TPM protector PCR binding | `manage-bde -protectors -get C:` → TPM protector's PCR list | Why changing boot components can lock a volume: BitLocker unseals only when the bound PCR values match. A cheat design that alters early boot components inherits this as a field-failure mode, not a curiosity |
| Windows build + HVCI/VBS + test-signing | As in `driver-signature-surface` matrix | Load-path classification; test-signing reclassifies the report as lab-scoped |
| Helper blocklist reality | `Get-AuthenticodeSignature` + SHA-256 for the helper; CI log check | Whether the BYOVD path exists on this machine today (owned by the signature skill; recorded here because this skill's Procedure names it too) |
| **HWID query inventory (the decisive row)** | API Monitor / Process Monitor / ETW tracing of the AC + launcher processes on a lab machine, capturing: disk serial path (`IOCTL_STORAGE_QUERY_PROPERTY` / `StorageDeviceProperty`, WMI `Win32_DiskDrive`, SetupAPI), SMBIOS path (firmware raw table `RSMB` vs `Win32_ComputerSystemProduct`), NIC path (current MAC via `GetAdaptersAddresses` vs permanent address), machine GUID (`HKLM\SOFTWARE\Microsoft\Cryptography\MachineGuid`), volume serials | Which software-visible layer the title actually reads. Spoofing a layer nobody queries is decoration; missing the layer queried is failure. The inventory, not a generic "HWID spoofer," is the deliverable |
| Server-side binding evidence | Observed ban/rechallenge behaviour correlation with single-variable changes (one lab variable at a time) | Whether identity is bound server-side to a composite the client merely reports. If yes, no client-layer edit is a forgery, and the report must say so |

Firmware variables note: `PK` is the single platform key; `KEK` authorises `db`/`dbx` updates; `db` is the allow list (Microsoft's Windows Production CA and OEM keys live here on enrolled systems); `dbx` is the deny list. An EFI hypervisor strategy (`MiniVisorPkg`, `barevisor`, `illusion-rs` in the body) makes a promise about these variables at the moment its loader runs — pre-OS, before Windows CI exists — which is a different promise from runtime driver signing, and the matrix must not blur them.

### Reference repositories — how to read them

- Microsoft documentation named in the body for Secure Boot overview, Code Integrity, HVCI/Memory Integrity, and TPM 2.0 concepts (PCRs, measured boot): read for the semantics that cheat folklore routinely inverts — PCRs are extended by each boot component with its measurement (`PCRnew = Hash(PCRold || measurement)`), so values are order-dependent composites, not checklists; Secure Boot *verifies signatures* against `db`, while measured boot *records measurements* into PCRs whether or not verification passed. Verified-but-unexpected and unverified-but-measured are both real states, and which one an AC reads decides the design.
- `tandasat/MiniVisorPkg` (EDK2): read for boot-interception packaging — what runs before `winload`, what the firmware variables must contain for it to run, and therefore what the PCR0–PCR7 measurements will show. Any EFI-stage component is visible in measured boot by construction; design with that sentence, not against it.
- `tandasat/barevisor` and `memN0ps/illusion-rs`: read for the trust assumption at entry — both are UEFI-stage hypervisors whose presence is, by design, part of the measured chain. Their READMEs' Secure Boot notes are load-path facts for this skill, to be re-verified per firmware, not vibes.
- `wbenny/hvpp`, `tandasat/HyperPlatform`, `memN0ps/matrix-rs`, `Bareflank/hypervisor`: read as Type-2 (runtime) loaders — their trust question is Windows CI/HVCI at load time (`driver-signature-surface`), not firmware keys. Citing an EFI-stage repo for a runtime-load claim (or vice versa) is a category error this skill exists to catch.
- `microsoft/windows-drivers-rs` / `apriorit/wdm-driver-example-rs` / `build-cpp/wdk_template`: read for payload packaging only; none of them changes the measured-boot surface, and none should be cited as if it did.

### The surfaces, precisely separated

**Secure Boot (verification).** Firmware checks each boot component's signature against `db` (and absence from `dbx`) before executing it. Failure means the component does not run. This is a gate, not a log: nothing about a refused EFI binary appears in PCRs beyond the measurements of the components that *did* run.

**Measured boot (recording).** Each component extends PCRs with hashes of itself and of the next stage. Typical allocation: PCR0 firmware code, PCR1 firmware configuration, PCR2 option ROMs, PCR3 option ROM execution/config, PCR4 boot manager code (MBR/GPT path), PCR5 GPT, PCR6 resume events, PCR7 Secure Boot state / `db` measurements, with Windows using PCR11 for its boot-policy measurements (exact semantics are documented per platform generation — derive from this machine's measured-boot log, not from memory). Because extension is cumulative hashing, *any* change to an early component changes every later value of that PCR; there are no "small" measured-boot changes.

**TPM 2.0 (the hardware that holds the values).** The TPM holds PCR banks (SHA-1 and SHA-256 banks at minimum on modern firmware), a manufacturer-provisioned Endorsement Key whose certificate chains to the TPM vendor, and Attestation Keys derived under the EK for signing quotes over PCR values. A *quote* is the TPM signing current PCR values with an AK — that is the primitive behind device attestation. Note what this means for forgery claims: modifying what software *reports* about PCRs does not modify PCRs, does not produce valid quotes, and is detectable by any verifier that asks the TPM directly or checks attestation server-side (base rule: do not claim TPM hardware forgery via registry edits).

**BitLocker binding (the operational trap).** A TPM-only BitLocker protector seals the volume key to a PCR set. Change boot firmware, Secure Boot state, or an early measured component and the unseal fails — the machine prompts for the recovery key. For cheat design this is a deployment constraint: any strategy touching boot-path components must state its BitLocker expectation (recovery-key possession, protector PCRs re-bound, or lab-only scope) or it will brick field boots in the most literal available way.

**Software HWID queries (the layer most titles actually use).** Disk serials, SMBIOS UUID/serials, NIC MACs, machine GUID, volume serials — each reachable at several layers (firmware table, IOCTL, WMI, SetupAPI, registry), and an AC typically reads one or two specific layers through specific APIs. These are report-values produced by software/firmware interfaces; they can be intercepted at the layer read. They are not PCRs, they are not attested by default, and spoofing them is a categorically different operation from forging measured boot — the base manual's HWID expanded notes (enumerate real queries with API Monitor/ETW; distinguish permanent vs current NIC address; firmware SMBIOS vs WMI) are the working method.

### Implementation playbook

1. **Fill the trust rows by probe.** SecureBoot state, key variables, `Get-Tpm`, measured-boot log presence, BitLocker protector PCR list. Paste output into `docs/ENVIRONMENT.md`.
2. **Classify the machine** lab vs field (test-signing row decides). EFI-stage experiments are lab-scoped unless the Secure Boot enrolment facts say the loader can run under `db` as-is — state which.
3. **State the boot-path footprint before touching anything.** If the design includes an EFI component, list exactly which PCRs its presence changes and whether a BitLocker TPM protector binds any of them. No footprint statement, no boot-path work.
4. **Inventory HWID queries on the lab target.** Trace the AC/launcher; record per query: API, layer, exact field read, stability across reboots. This table is the spoof design input (see Worked example 2 shape).
5. **Separate the claims.** Write two columns: software-layer values (spoofable at the read layer, server may still correlate composites) vs hardware-root signals (PCRs/quotes/attestation, not forgeable from software). Any sentence mixing the columns is rewritten until it doesn't.
6. **Choose the spoof layer per inventoried query.** Intercept where read: e.g., kernel/storage layer for `IOCTL_STORAGE_QUERY_PROPERTY` answers, SMBIOS table path for firmware-table readers, WMI provider path only if the AC demonstrably reads WMI (and then the WMI answer, not the firmware table, is the target).
7. **Stability design.** Per the base HWID notes: randomising every boot can itself be a signal when the server expects stability. Pick per-identity values that persist across reboots within a persona, change only on deliberate new-persona events, and keep the persona table consistent across *all* readers (disk serial seen via IOCTL and via WMI must agree if both are read).
8. **Verify from the reader's side.** Re-trace the AC processes post-spoof: confirm the values they receive are the spoofed set, consistently across every inventoried query, across a reboot, and across AC restart.
9. **Attestation check.** If the title presents attestation-style signals (quote verification, Device Health Attestation class checks, platform-certificate validation), stop and report the boundary honestly: software spoofing does not address server-verified quotes. Record the observed check so the limitation is evidence, not speculation.
10. **Re-derive on change.** Firmware update, Secure Boot toggle, Windows feature update, or AC update invalidates rows; re-run probes and the query inventory before the next claim.

### Worked example 1 — trust-surface inventory (PowerShell, read-only, admin for key variables)

```powershell
# Trust rows: paste output verbatim into docs/ENVIRONMENT.md
Confirm-SecureBootUEFI
Get-Tpm | Select-Object TpmPresent, TpmReady, TpmEnabled, ManufacturerIdTxt, FirmwareVersion
Get-SecureBootUEFI -Name db  | Select-Object -ExpandProperty SignatureOwners  # admin; enrolment facts
Get-SecureBootUEFI -Name dbx | Select-Object -ExpandProperty SignatureOwners

# BitLocker PCR binding: the trap row for any boot-path design
manage-bde -protectors -get C: | Select-String -Pattern 'PCR|TPM'

# Measured boot artefacts: presence/absence is itself a row
Get-ChildItem C:\Windows\Logs\MeasuredBoot\ -ErrorAction SilentlyContinue | Select-Object Name, LastWriteTime
Get-WinEvent -LogName 'Microsoft-Windows-TPM-WMI' -MaxEvents 5 -ErrorAction SilentlyContinue |
  Select-Object TimeCreated, Id

# Windows-side classification rows (shared with driver-signature-surface)
bcdedit /enum '{current}' | Select-String 'testsigning'
```

Reading the output: `TpmReady:$false` on a machine whose firmware TPM was just toggled means "initialise and reboot, then re-probe," not "no TPM." A TPM protector listing PCRs that include early-boot PCRs means step 3 of the playbook (footprint statement) is mandatory before any EFI experiment.

### Worked example 2 — HWID query inventory logger (C++, usermode lab tool)

```cpp
// Lab-only tracer: records WHICH layer answers each HWID read, so the
// spoof design targets the read layer instead of guessing. Run against
// the AC/launcher on a lab machine; output feeds playbook step 4.
struct HwidReading { const char* Layer; char Value[128]; };

static void LogReading(const char* layer, const char* value) {
    printf("[hwid] %-28s %s\n", layer, value);
}

static void InventoryPass() {
    // 1) Disk serial via storage IOCTL (the kernel/storage layer).
    HANDLE disk = CreateFileW(L"\\\\.\\PhysicalDrive0", 0, FILE_SHARE_READ | FILE_SHARE_WRITE,
                              nullptr, OPEN_EXISTING, 0, nullptr);
    if (disk != INVALID_HANDLE_VALUE) {
        STORAGE_PROPERTY_QUERY q{ StorageDeviceProperty, PropertyStandardQuery, 0 };
        BYTE buf[sizeof(STORAGE_DEVICE_DESCRIPTOR) + 512] = {};
        DWORD got = 0;
        if (DeviceIoControl(disk, IOCTL_STORAGE_QUERY_PROPERTY, &q, sizeof(q),
                            buf, sizeof(buf), &got, nullptr)) {
            auto* d = reinterpret_cast<STORAGE_DEVICE_DESCRIPTOR*>(buf);
            LogReading("storage-ioctl serial",
                d->SerialNumberOffset ? (char*)buf + d->SerialNumberOffset : "(none)");
        }
        CloseHandle(disk);
    }
    // 2) SMBIOS firmware-table path (RSMB) -- distinct layer from WMI below.
    char smbios[4096] = {};
    DWORD n = GetSystemFirmwareTable('RSMB', 0, smbios, sizeof(smbios));
    LogReading("smbios raw table", n ? "present (parse UUID field in lab notes)" : "(absent)");
    // 3) NIC current MAC via GetAdaptersAddresses; permanent address is a
    //    different query (OID_802_3_PERMANENT_ADDRESS) -- record both if the
    //    AC traces show the OID path. 4) MachineGuid registry read:
    HKEY h{};
    if (RegOpenKeyExW(HKEY_LOCAL_MACHINE,
            L"SOFTWARE\\Microsoft\\Cryptography", 0, KEY_READ, &h) == ERROR_SUCCESS) {
        wchar_t guid[64] = {}; DWORD sz = sizeof(guid);
        RegQueryValueExW(h, L"MachineGuid", nullptr, nullptr, (BYTE*)guid, &sz);
        char narrow[128]{}; WideCharToMultiByte(CP_ACP, 0, guid, -1, narrow, 128, nullptr, nullptr);
        LogReading("registry MachineGuid", narrow);
        RegCloseKey(h);
    }
}
```

The tracer's purpose is the *layer column*: a spoof design that patches the WMI answer while this AC reads the storage IOCTL (row 1) or the raw SMBIOS table (row 2) fools nobody. Extend the pass with the WMI queries (`Win32_DiskDrive` serial, `Win32_ComputerSystemProduct` UUID) only if tracing shows the AC issuing them — inventoried queries get spoof rows; unobserved layers get none.

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| EFI loader refused, machine "Secure Boot on" | Loader not signed into `db`, or its signer is in `dbx` | Read key enrolment rows; this is a firmware-gate fact. Options are lab enrolment or a signed boot path — never "the loader is undetectable so it will run" |
| Machine boots to BitLocker recovery after an EFI experiment | TPM protector bound PCRs that the experiment changed | Recover with the recovery key; record the bound PCR list; footprint statement (playbook step 3) before any repeat; consider lab-only scope |
| `Get-Tpm` says present but not ready | Firmware TPM toggled without Windows initialisation, or pending-clear state | Reboot/initialise per firmware flow, re-probe; do not conclude "no TPM" from a not-ready reading |
| AC ban persists despite spoofed disk serial | AC reads a different layer (SMBIOS UUID, NIC permanent, MachineGuid, or server composite) than the one spoofed | Return to the inventory (playbook step 4); spoof the traced layers as a consistent set; single-layer spoofs against multi-layer readers fail by construction |
| Spoofed values differ between two AC queries of "the same" disk serial | IOCTL, WMI, and SetupAPI were patched inconsistently (or only one was) | Persona table as single source of truth (step 7); every inventoried reader of that field returns the persona value byte-identically |
| Values unstable across reboots, AC flags persona churn | Randomisation per boot where server expects stability | Persist persona values across reboots; rotate only on deliberate new-persona events |
| Claims about "TPM spoofing" via registry/WMI edits in a design doc | Category error: PCRs/quotes untouched by reporting-layer edits | Rewrite per the two-column rule (step 5); use attestation check (step 9) to bound what is honestly addressable |
| Measured-boot log missing where the design assumed it | Logging not enabled on this build/configuration | Record absence as a row; do not infer PCR values from other machines — derive on-target or state unknown |

### Verification harness and checklist

- [ ] Trust rows probed and pasted into `docs/ENVIRONMENT.md` (Secure Boot, keys, TPM state, BitLocker PCRs, measured-boot presence).
- [ ] Lab/field classification stated; test-signing row read and acted on.
- [ ] Boot-path footprint statement exists for any EFI component, including BitLocker expectation.
- [ ] HWID inventory complete: per query — API, layer, field, cross-reboot stability.
- [ ] Two-column claim separation reviewed (software values vs hardware-root signals); no mixed sentences remain.
- [ ] Spoof set covers every inventoried reader consistently; persona persists across reboot.
- [ ] Reader-side re-trace post-spoof shows intended values on all inventoried queries, after reboot and AC restart.
- [ ] Attestation boundary checked and recorded (present/absent, evidence), with limits stated where present.
- [ ] Re-derivation triggers listed (firmware, Windows, AC updates) with the probe set to rerun.

### Limits and failure modes

- **PCRs cannot be edited into a lie.** Extension is hash-chained inside the TPM; software can choose *not to ask*, can alter what early components measure themselves by being a different (measured) component, but cannot set PCR values to arbitrary states or forge quotes. Designs must route around attestation (avoid needing it) rather than pretend to satisfy it.
- **Secure Boot off is not a product.** It changes the trust facts of the machine and is visible to any reader of the state; lab-scoped conclusions only.
- **BitLocker is a boot-path landmine.** Any early-boot change against a TPM-bound protector is a recovery-key event on field machines. The protector PCR list is a required read, not trivia.
- **Server-side correlation beats client-layer sets.** Even a perfectly consistent client spoof set reports values the client chose; a server maintaining its own history can treat abrupt composite change as signal. Stability design (step 7) mitigates; it does not repeal server observation.
- **Measured ≠ verified, verified ≠ expected.** An AC requiring specific PCR values cares about the measurement chain; an AC requiring quotes cares about AK validity. Know which question the title asks before designing answers (inventory + attestation check).

### Combine matrix

| Pairing | How they compose | Watch-out |
|---|---|---|
| `secure-boot-tpm-surface` + `driver-signature-surface` | Signature skill owns CI/HVCI load gates; this skill owns firmware/TPM gates and the HWID inventory | Adjacent but distinct: HVCI-on is not a Secure Boot fact, PCRs are not signatures |
| `secure-boot-tpm-surface` + `hwid-spoof-kernel` | This skill inventories queries and bounds honesty; that skill implements kernel-layer answers | Implement only inventoried layers; persona consistency table lives in the spoof skill, sourced from this inventory |
| `secure-boot-tpm-surface` + `uefi-hypervisor-bridge` | EFI hypervisor presence is a measured-boot footprint decision here, a mechanism there | Footprint statement + BitLocker expectation precede any bridge work |
| `secure-boot-tpm-surface` + `byovd-loader` | Helper trust lifetime is recorded by both skills' matrices | One recorded helper identity (signer+hash), two consumers; do not fork the fact |
| `secure-boot-tpm-surface` + `ac-surface-map` | Surface map says whether the title reads HWID layers at all, and which | If the title binds server-side composites or attestation, this skill's step 9 is the exit ramp |
| `secure-boot-tpm-surface` + `kernel-cheat-pipeline` | Pipeline consumes the ENVIRONMENT classification for its load-path choice | Pipeline reports must inherit lab/field scoping from these rows, not silently upgrade lab results |
