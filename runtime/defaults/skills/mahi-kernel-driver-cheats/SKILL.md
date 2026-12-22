---
id: mahi-kernel-driver-cheats
name: mahi-kernel-driver-cheats
description: Developing kernel-mode cheat drivers for Windows — bypassing all usermode anti-cheat protections.
---

# mahi-kernel-driver-cheats

## Overview

Kernel-mode cheat drivers operate at Ring 0, the highest CPU privilege level. This allows them to bypass all usermode anti-cheat protections, manipulate system structures directly, and hide from detection. This skill covers driver development, loading, and evasion techniques.

## Scope

- Windows driver architecture (WDM, KMDF)
- Driver loading methods (signed, test mode, BYOVD)
- Kernel memory read/write
- Process/thread manipulation from kernel
- SSDT (System Service Descriptor Table) hooking
- Inline hooking in kernel
- Callback registration (ObRegisterCallbacks, PsSetCreateProcessNotifyRoutine)
- PatchGuard bypass
- Driver signature enforcement bypass

## Key Techniques

### Basic Kernel Driver

```cpp
// driver.c
#include <ntddk.h>

DRIVER_INITIALIZE DriverEntry;

NTSTATUS DriverEntry(PDRIVER_OBJECT DriverObject, PUNICODE_STRING RegistryPath) {
    UNREFERENCED_PARAMETER(RegistryPath);

    DriverObject->DriverUnload = DriverUnload;

    DbgPrint("[MAHI] Driver loaded at Ring 0\n");

    // Your cheat logic here

    return STATUS_SUCCESS;
}

VOID DriverUnload(PDRIVER_OBJECT DriverObject) {
    UNREFERENCED_PARAMETER(DriverObject);
    DbgPrint("[MAHI] Driver unloaded\n");
}
```

### Kernel Memory Read/Write

```cpp
// Read memory from any process from kernel mode
NTSTATUS KernelReadMemory(PEPROCESS targetProcess, PVOID sourceAddr,
                          PVOID targetBuffer, SIZE_T size) {
    KAPC_STATE apcState;
    KeStackAttachProcess(targetProcess, &apcState);

    NTSTATUS status = STATUS_SUCCESS;
    __try {
        RtlCopyMemory(targetBuffer, sourceAddr, size);
    }
    __except (EXCEPTION_EXECUTE_HANDLER) {
        status = STATUS_ACCESS_VIOLATION;
    }

    KeUnstackDetachProcess(&apcState);
    return status;
}

// Write memory to any process from kernel mode
NTSTATUS KernelWriteMemory(PEPROCESS targetProcess, PVOID targetAddr,
                           PVOID sourceBuffer, SIZE_T size) {
    KAPC_STATE apcState;
    KeStackAttachProcess(targetProcess, &apcState);

    NTSTATUS status = STATUS_SUCCESS;
    __try {
        RtlCopyMemory(targetAddr, sourceBuffer, size);
    }
    __except (EXCEPTION_EXECUTE_HANDLER) {
        status = STATUS_ACCESS_VIOLATION;
    }

    KeUnstackDetachProcess(&apcState);
    return status;
}
```

### SSDT Hooking

```cpp
// Hook NtReadVirtualMemory in the SSDT
// This allows intercepting all memory read operations

typedef NTSTATUS(*NtReadVirtualMemory_t)(HANDLE, PVOID, PVOID, SIZE_T, PSIZE_T);
NtReadVirtualMemory_t oNtReadVirtualMemory = nullptr;

NTSTATUS hkNtReadVirtualMemory(HANDLE ProcessHandle, PVOID BaseAddress,
                               PVOID Buffer, SIZE_T BufferSize, PSIZE_T NumberOfBytesRead) {
    // Check if anti-cheat is reading our memory
    if (IsAntiCheatProcess(ProcessHandle)) {
        // Return fake data
        return STATUS_ACCESS_DENIED;
    }

    return oNtReadVirtualMemory(ProcessHandle, BaseAddress, Buffer, BufferSize, NumberOfBytesRead);
}

void HookSSDT() {
    // Find SSDT base
    ULONG_PTR ssdtBase = GetSSDTBase();

    // Find NtReadVirtualMemory index
    ULONG index = GetSyscallIndex("NtReadVirtualMemory");

    // Replace function pointer
    oNtReadVirtualMemory = (NtReadVirtualMemory_t)InterlockedExchangePointer(
        (PVOID*)(ssdtBase + index * sizeof(PVOID)), hkNtReadVirtualMemory);
}
```

### ObRegisterCallbacks (Handle Filtering)

```cpp
// Anti-cheat uses ObRegisterCallbacks to filter handle access
// We can register our own callback to allow access

OB_PREOP_CALLBACK_STATUS PreOperationCallback(PVOID RegistrationContext,
                                               POB_PRE_OPERATION_INFORMATION OperationInformation) {
    UNREFERENCED_PARAMETER(RegistrationContext);

    if (OperationInformation->ObjectType == *PsProcessType) {
        PEPROCESS process = (PEPROCESS)OperationInformation->Object;

        // If this is our cheat process, grant full access
        if (IsOurCheatProcess(process)) {
            if (OperationInformation->Operation == OB_OPERATION_HANDLE_CREATE) {
                OperationInformation->Parameters->CreateHandleInformation.DesiredAccess = PROCESS_ALL_ACCESS;
                OperationInformation->Parameters->CreateHandleInformation.OriginalDesiredAccess = PROCESS_ALL_ACCESS;
            }
        }
    }

    return OB_PREOP_SUCCESS;
}

void RegisterHandleCallback() {
    OB_OPERATION_REGISTRATION operations[] = {
        { PsProcessType, OB_OPERATION_HANDLE_CREATE | OB_OPERATION_HANDLE_DUPLICATE, PreOperationCallback, NULL },
        { PsThreadType, OB_OPERATION_HANDLE_CREATE | OB_OPERATION_HANDLE_DUPLICATE, PreOperationCallback, NULL }
    };

    OB_CALLBACK_REGISTRATION registration = {
        OB_FLT_REGISTRATION_VERSION,
        sizeof(registration),
        RTL_CONSTANT_STRING(L"12345"),
        NULL,
        sizeof(operations) / sizeof(operations[0]),
        operations
    };

    ObRegisterCallbacks(&registration, &g_CallbackHandle);
}
```

### PatchGuard Bypass

```cpp
// PatchGuard (Kernel Patch Protection) detects kernel modifications
// Bypassing it is required for persistent hooks

// Method 1: Trigger PatchGuard early, then hook before it re-enables
// Method 2: Use hypervisor to hide modifications from PatchGuard
// Method 3: Disable PatchGuard via boot configuration

// Disable PatchGuard via bcdedit (requires admin, reboot):
// bcdedit /set {current} disabledynamictick yes
// bcdedit /set {current} nx AlwaysOff
// bcdedit /set {current} pae ForceDisable
// bcdedit /set {current} disabledynamictick yes
// bcdedit /set {current} bootmenupolicy legacy
// bcdedit /set {current} recoveryenabled no
```

## Driver Loading Methods

| Method | Requirements | Detection Risk |
|---|---|---|
| Signed driver | EV code signing certificate | Low |
| Test mode | `bcdedit /set testsigning on` | Medium (flagged by some anti-cheat) |
| BYOVD | Vulnerable driver | Low (if driver is whitelisted) |
| DSE bypass | Disable Driver Signature Enforcement | High (requires PatchGuard bypass) |
| Windows Update | Exploit Windows Update to load driver | Very Low |

## Operational Notes

- **Blue screens are common:** Kernel development is unforgiving. One bad pointer = BSOD.
- **Debugging:** Use WinDbg with a second machine or VM for kernel debugging.
- **Anti-cheat kernel modules:** Modern anti-cheats also have kernel drivers. You're fighting at their level.
- **PatchGuard:** Windows actively tries to prevent kernel modifications. Bypassing it is a separate skill.
- **Driver signature:** Windows 10/11 requires signed drivers. Options: buy certificate, use test mode, BYOVD, or bypass DSE.

## Integration

- Combine with `mahi-dma-hardware-cheats` for hardware + kernel hybrid
- Combine with `mahi-eac-bypass` for EAC-specific kernel techniques
- Combine with `mahi-vanguard-bypass` for Vanguard kernel evasion

## References

- Windows Driver Kit (WDK) documentation
- Windows Internals by Mark Russinovich
- PatchGuard analysis by Skywing
- Kernel driver development tutorials

## Prerequisites and environment matrix

This skill's techniques assume a lab that can absorb blue screens, because the body's own operational notes open there: kernel development is unforgiving, one bad pointer is a BSOD, and debugging means WinDbg against a second machine or VM. Treat the matrix below as gating — a technique attempted on the wrong row (an SSDT write on a PatchGuard-enforced, HVCI-protected machine, a test-signed load where HVCI rejects it) fails in ways that look like code bugs and are actually posture bugs.

| Component | Required posture | How to confirm | Failure if mismatched |
|---|---|---|---|
| Windows x64 + matching WDK/SDK | Paired install, versions recorded; driver built for the OS family it will load on | Kits folders match the README tuple; build architecture is x64 (all body examples are x64-shaped: `ULONG_PTR` SSDT entries, `KAPC_STATE` attach) | Version-skew build errors, or a binary that loads and misbehaves because structure layouts (`EPROCESS`, `OB_CALLBACK_REGISTRATION`) drifted between WDKs |
| Kernel debugger | WinDbg attached over network/serial to a second machine or VM, break-ins set before first load | `!process 0 0` answers from the target; a deliberate `DbgBreakPoint()`/first-load break hits the debugger, not a frozen console | An undebuggable bugcheck loop: the machine dies, the dumps (if kernel dump is even configured) are hours of archaeology instead of a live stack |
| Crash-dump configuration | Kernel or automatic dump enabled on the lab target | A forced crash (`!crash` from the debugger, or KeBugCheck via a scratch build) produces a readable dump | "It blue-screened" with no artifact — the most expensive failure mode in kernel work, repeated per bug |
| Load posture (choose one, record it) | Signed / test-signing / BYOVD per the body's loading-methods table; the row chosen determines every later step | `bcdedit` test-signing state, HVCI/memory-integrity state, and Secure Boot state read back and written into test notes before first load | Policy rejections misdiagnosed as driver bugs; worse, DSE-bypass attempts on a machine whose posture never needed them, adding PatchGuard exposure for nothing (`driver-signature-surface`) |
| PatchGuard exposure | Known per target build: what is hooked, what PatchGuard periodically verifies, and what the plan is when it fires (body: bypass is a separate skill) | The test notes name the hooked structures and the rollback path (restore originals, reload clean) before any hook is installed | A hook that works until PatchGuard's timer fires, then a bugcheck with the hook's fingerprints all over the stack — in the field, that is a detection and stability failure in one |
| Disposable target | VM snapshot or sacrificial machine; the anti-cheat under test, if any, in its lab/vacuum form | Snapshot taken before first load; restore procedure rehearsed once | Kernel experiments on a daily-driver OS: one bad `InterlockedExchangePointer` away from an unbootable workstation |
| Privilege for lab commands | Admin on the lab box for `bcdedit`, driver service creation, and debugger setup | Commands run elevated; failures are permission errors on screen, not silent no-ops | Half-applied posture: test-signing "set" by a non-elevated shell, reboot, binary still refused |

## Reference repositories — how to read them

The body names four references; this section states what each is for, so reading time goes to the page that answers the actual question.

**Windows Driver Kit documentation (canonical Microsoft docs).** The API contract layer: `KeStackAttachProcess`/`KeUnstackDetachProcess` pairing rules and IRQL constraints, `ObRegisterCallbacks` registration structure (`OB_CALLBACK_REGISTRATION`, `OB_OPERATION_REGISTRATION`, altitude/version fields the body snippet uses), `PsProcessType`/`PsThreadType` object-type semantics, and load/signing requirements. Read the function page before calling the function — in kernel work, the remarks section ("the caller must be at IRQL ≤ APC_LEVEL", "this handle must be unregistered before driver unload") is where the crashes are described in advance. When a body snippet and the WDK docs disagree on a precondition, the docs win and the snippet is adapted.

**Windows Internals (Russinovich).** The mechanism layer: how the Object Manager dispatches pre-operation callbacks and in what order registrations fire, how process attachment actually swaps the address space (and why `__try`/`__except` around the copy is load-bearing, not decorative), how EPROCESS lifetimes work under attach, and what PatchGuard's checks cover conceptually. Reach for this when the question is "why did it behave this way," not "what is the signature."

**PatchGuard analysis by Skywing.** The dedicated reference the body cites for the PatchGuard problem specifically: what the periodic checks verify, why direct SSDT writes are the canonical tripwire on x64, and the shape of the bypass families the body lists (early-trigger windows, hypervisor-hidden modifications, boot-configuration approaches). Read it before choosing a hook strategy under PatchGuard, and read the limits section of this skill before citing any of it as a production plan — the analysis explains the mechanism; it does not make a specific bypass persist across builds.

**Kernel driver development tutorials (body's fourth reference, generic).** Useful once, for build/load/debug workflow mechanics (WDK project shape, `sc create`/`net start` service loading in lab, WinDbg first-break setup). Deliberately the weakest authority of the four: where a tutorial's convenience pattern (hardcoded offsets, magic syscall indices, `bcdedit` lines copied without their effects understood) conflicts with the WDK docs or this skill's limits, the tutorial loses. The body's PatchGuard `bcdedit` block is the standing example: those lines adjust boot/display settings, they do not disable PatchGuard, and copying them as a PatchGuard bypass is the failure the matrix row above exists to prevent.

## Implementation playbook

Ordered from empty driver to a loaded, debuggable, unloadable module, following the body's own sequence (basic driver → kernel R/W → callbacks/hooks → loading → operational discipline). Each step's check must pass before the next; kernel work punishes deferred verification with bugchecks that arrive several features late.

1. **Stand up the debuggable lab first.** WinDbg attached, dumps configured, snapshot taken, load posture recorded (matrix). Check: a deliberate break on first load hits the debugger; a forced crash produces a readable dump. Do not load a ring-0 binary into an unobserved machine as a debugging strategy.
2. **Bring up the basic driver skeleton.** `DriverEntry` sets `DriverUnload` before any other work, logs via `DbgPrint`, returns `STATUS_SUCCESS` (body's first example). Check: loads via the chosen posture, prints appear in the debugger, unloads cleanly, 10 cycles in a row. A skeleton that cannot cycle is not a platform for R/W or hooks.
3. **Locate the target process object by PID.** Resolve `PEPROCESS` via `PsLookupProcessByProcessId` (reference-counted — dereference with `ObDereferenceObject` on every exit path) rather than walking `EPROCESS` lists by hand. Check: PID → EPROCESS resolution succeeds for a known lab process and fails returns `STATUS_INVALID_CID` for a dead PID, with no leak (loader/unloader cycles stay stable).
4. **Add attached read, then attached write — separately.** `KeStackAttachProcess` → `__try` copy → `__except` mapping to `STATUS_ACCESS_VIOLATION` → `KeUnstackDetachProcess` (body's `KernelReadMemory`/`KernelWriteMemory` shape exactly: detach on *both* paths, no early return between attach and detach). Read first, against a lab process whose bytes are known; write second, against a sacrificial buffer in a lab process. Check: read of a known self-process buffer matches the expected bytes; read of an invalid address returns the status and the driver is still alive; write to a lab-owned buffer lands byte-exact. See Worked Example 1.
5. **Resolve, don't hardcode, anything build-specific.** SSDT base, syscall indices, callback types, EPROCESS offsets: solve per target build and record the build id beside every resolved value (the `session-compressor` schema's offsets table is the right home). Check: re-solving on a second lab build with a different `ntoskrnl` revision either reproduces the value or explains the difference — a value carried across builds on faith fails this step by definition.
6. **Register callbacks with their unregister in the same edit.** `ObRegisterCallbacks` (body's example: process + thread types, create+duplicate) lands together with `ObUnRegisterCallbacks(g_CallbackHandle)` in unload, executed *before* any other teardown that could let a new handle operation race the deregistration. Check: load/unload cycles with handles being opened against target processes by other lab processes produce no bugcheck and no callback-into-unloaded-code window (Worked Example 2).
7. **Treat SSDT hooking as the PatchGuard-exposed option, not the default.** The body's SSDT example (solve base + index, `InterlockedExchangePointer` the entry, chain to the original) is presented with its own caveat section; on modern x64 the table is PatchGuard-verified, so the design question is asked before the hook is written: hypervisor-hidden (EPT) or PTE-remap approaches (`ept-stealth-hooks`, `pte-hook-engine`) keep the original bytes verifiable, SSDT writes do not. Check: the design note names the PatchGuard posture and the rollback (`InterlockedExchangePointer` back to the saved original) before any hook installs.
8. **Choose the load method from the body's table, deliberately.** Signed (EV cert, lowest risk, real-world cost) / test mode (`bcdedit /set testsigning on`, flagged, lab-honest) / BYOVD (whitelisted carrier, the production-shaped path — `byovd-loader`) / DSE-bypass and Windows-Update routes (the table's high-risk rows, requiring PatchGuard work per the body). Check: the README states the row, its requirements, and its detection risk in the body's own terms; "it loads on my test-signed VM" is never reported as the production answer.
9. **Debug like the OS is trying to kill you, because it is.** WinDbg on the second machine for every new code path; `!analyze -v` on every dump, read before the next change; one feature per load cycle so the crashing feature is the one just added. Check: the test log maps every bugcheck to a feature and a fix, or explicitly to "ruled out, see dump N" — an unmapped bugcheck blocks the next feature.

## Worked example 1 — Attached read/write with PID resolution and full failure-path discipline

Extends the body's `KernelReadMemory`/`KernelWriteMemory` with the process-object acquisition they presuppose (`PEPROCESS targetProcess` arrives from somewhere — here, done correctly) and the detach-on-every-path rule made explicit. No new API families beyond `PsLookupProcessByProcessId`/`ObDereferenceObject`, the standard counterparts to the body's attach primitives.

```cpp
// Resolve PID -> EPROCESS (referenced), then attached copy.
// Caller dereferences nothing; this helper owns the reference end-to-end.
NTSTATUS ReadProcessMemoryByPid(ULONG pid, PVOID src, PVOID dst, SIZE_T size) {
    PEPROCESS process = nullptr;
    NTSTATUS status = PsLookupProcessByProcessId(
        reinterpret_cast<HANDLE>(static_cast<ULONG_PTR>(pid)), &process);
    if (!NT_SUCCESS(status)) return status;  // e.g. STATUS_INVALID_CID

    status = KernelReadMemory(process, src, dst, size);  // body shape, below
    ObDereferenceObject(process);  // released on every path past this point
    return status;
}

// Body's KernelReadMemory, with the invariant stated: after a successful
// KeStackAttachProcess, KeUnstackDetachProcess runs before ANY return.
NTSTATUS KernelReadMemory(PEPROCESS targetProcess, PVOID sourceAddr,
                          PVOID targetBuffer, SIZE_T size) {
    KAPC_STATE apcState;
    KeStackAttachProcess(targetProcess, &apcState);

    NTSTATUS status = STATUS_SUCCESS;
    __try {
        RtlCopyMemory(targetBuffer, sourceAddr, size);
    }
    __except (EXCEPTION_EXECUTE_HANDLER) {
        status = STATUS_ACCESS_VIOLATION;
    }

    KeUnstackDetachProcess(&apcState);
    return status;
}
```

Discipline notes, each one a crash avoided: the reference from `PsLookupProcessByProcessId` is dropped with `ObDereferenceObject` unconditionally after the copy — skipping it leaks a process reference per call and pins dead processes alive; the `__except` converts a bad source address into a status the caller can log instead of a bugcheck, but it does **not** make probing arbitrary addresses safe to retry blindly (an access violation inside attach often means the address or the process is wrong, and the fix is validation, not a bigger handler); and no return, `break`, or `goto` may cross the attach/detach pair — the body's structure (single status variable, single detach, single return) is the pattern to preserve when this is adapted. Write mirrors read exactly, with the lab-owned-buffer check from playbook step 4 applied before any write ships.

## Worked example 2 — ObRegisterCallbacks with symmetric unload

The body's registration example completed with the teardown half it omits, plus the body’s own internal/external distinction made operational: the callback alters `DesiredAccess` for the *operator's* cheat process (granting full access the filter would otherwise strip), and — the part the raw snippet leaves implicit — must leave every other process's pre-operation untouched.

```cpp
static PVOID g_CallbackHandle = nullptr;

OB_PREOP_CALLBACK_STATUS PreOperationCallback(
    PVOID, POB_PRE_OPERATION_INFORMATION info) {
    if (info->ObjectType == *PsProcessType && info->Operation == OB_OPERATION_HANDLE_CREATE) {
        if (IsOurCheatProcess((PEPROCESS)info->Object)) {
            info->Parameters->CreateHandleInformation.DesiredAccess = PROCESS_ALL_ACCESS;
            info->Parameters->CreateHandleInformation.OriginalDesiredAccess = PROCESS_ALL_ACCESS;
        }
    }
    return OB_PREOP_SUCCESS;  // every other caller: untouched, always
}

NTSTATUS RegisterHandleCallback() {
    OB_OPERATION_REGISTRATION ops[] = {
        { PsProcessType, OB_OPERATION_HANDLE_CREATE | OB_OPERATION_HANDLE_DUPLICATE, PreOperationCallback, nullptr },
        { PsThreadType,   OB_OPERATION_HANDLE_CREATE | OB_OPERATION_HANDLE_DUPLICATE, PreOperationCallback, nullptr },
    };
    OB_CALLBACK_REGISTRATION reg = {
        OB_FLT_REGISTRATION_VERSION, sizeof(reg), RTL_CONSTANT_STRING(L"12345"),
        nullptr, ARRAYSIZE(ops), ops,
    };
    return ObRegisterCallbacks(&reg, &g_CallbackHandle);
}

VOID DriverUnload(PDRIVER_OBJECT) {
    // Unregister FIRST: after this call no new pre-op callback can fire
    // into this image. Any hook restore / state teardown comes after.
    if (g_CallbackHandle) {
        ObUnRegisterCallbacks(g_CallbackHandle);
        g_CallbackHandle = nullptr;
    }
    // ... remaining teardown in reverse acquisition order ...
}
```

The checks that make this example safe to adapt: `IsOurCheatProcess` resolves identity by a stable property (the operator's own process ID recorded at registration time, or image name checked in the process object) — never by handle value, which is per-process and meaningless kernel-side; the altitude string (`L"12345"` in the body) is registered in the README so two builds never collide silently; and unload unregisters before the driver image can be unmapped, closing the callback-into-freed-code window that the registration-only snippet leaves open. The defender's mirror image — an anti-cheat's own registrations stripping your handles — is the `callback-stripper` skill's problem; this skill's callback is the offensive registration, and the two must never be conflated in a design note.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Instant bugcheck on first load, machine restarts before any log | No debugger attached/panic path unobserved; entry faults before `DriverUnload` discipline matters | Matrix row 2: attach WinDbg, first-break on load, `!analyze -v` the dump; never iterate blind on ring-0 load failures |
| Attached copy bugchecks instead of returning `STATUS_ACCESS_VIOLATION` | Fault outside the `__try` (bad attach target, fault at APC_LEVEL violation), or an early return skipped detach | Audit the attach/detach pair (Worked Example 1): single exit, detach on both paths, EPROCESS from `PsLookupProcessByProcessId` not a stale pointer |
| Process objects accumulate / dead processes won't exit | `ObDereferenceObject` skipped on a `PsLookupProcessByProcessId` path | Release on every path past resolution; cycle-test repeated lookups in the lab and watch process counts |
| Read works, returned bytes are the caller's own context | Attach/detach inverted, or copy executed detached against the wrong address space | Re-check playbook step 4 ordering: attach, copy, detach — and validate against a lab process with known bytes before trusting any value |
| SSDT hook works, then bugchecks minutes later with no code change | PatchGuard timer firing on the modified table (body's PatchGuard section) | This is the expected failure of direct SSDT writes on modern x64: move the design to EPT/PTE-hidden hooking (`ept-stealth-hooks`, `pte-hook-engine`) or accept lab-only status; do not "fix" it by re-hooking faster |
| `bcdedit` lines from the body applied, PatchGuard still enforced | Those lines do not disable PatchGuard (see References: tutorials are the weakest authority) | Correct the record: PatchGuard posture is a design input (playbook step 7), not a boot flag; test-signing lines and PatchGuard are different mechanisms entirely |
| Load rejected despite clean build | Load-policy row mismatch: test-signed binary on HVCI machine, unsigned where DSE requires signing | Match posture to machine per the loading-methods table; record the row; never present test-signed lab success as production loading |
| Callback grants access but anti-cheat still strips the handle | Registration order/altitude: the filter's pre-op runs after yours and overwrites `DesiredAccess`, or your process-identity check misses | Debug with the debugger on the callback entry: log (lab build) the identity check result and final `DesiredAccess` per operation; altitude disputes are resolved by registration semantics in the WDK docs, not by retry loops |
| Unload bugchecks / system unstable after driver unload | Callback still registered into unloaded code, or hooks not restored before unload returns | Worked Example 2 order: unregister/restore first, teardown after; `DriverUnload` must leave zero pointers into its image (playbook steps 6–7) |
| Offsets/index work on lab build, break on the next Windows update | Build-specific values carried across builds (`GetSyscallIndex` result, SSDT base pattern) | Playbook step 5: re-solve per build id, record beside the build; an offset without a build id is a future bug |

## Verification harness and checklist

Disposable lab target, snapshot per gate; a bugcheck costs a restore, not the workstation. WinDbg attached for every gate that loads code.

- **Gate 0 — lab readiness.** Debugger answers, dump configured (forced-crash proof done once), snapshot taken, load posture + PatchGuard exposure written down. No gate below meaningfully exists without Gate 0.
- **Gate 1 — skeleton cycles.** Body's basic driver: 10 load/unload cycles, `DbgPrint` observed, zero residue. Fail here = toolchain/posture problem; fix before features (playbook step 2).
- **Gate 2 — attached R/W proof.** Against a lab process with known bytes: read-back equality, write-to-lab-buffer equality, invalid-address read returns `STATUS_ACCESS_VIOLATION` with the driver alive, dead-PID lookup returns its status with no leaked reference across repetitions (Worked Example 1).
- **Gate 3 — callback symmetry.** Register → exercise handle opens from the operator process and an unrelated lab process (grant applies to one, untouched to the other) → unload under concurrent lab handle traffic → reload, repeat. Zero bugchecks, zero callbacks into unloaded code (gdb/WinDbg break on unload set to observe `ObUnRegisterCallbacks` ordering).
- **Gate 4 — hook rollback (if any hook exists).** Install → exercise → restore originals via the saved pointers → unload → reload clean driver. Pass: restored table/bytes compare equal to the pre-hook capture taken at solve time (playbook step 5's recorded resolution).
- **Gate 5 — load-posture honesty.** The chosen row from the body's loading table reproduced from a clean snapshot by following only the README: signed path proven with the actual certificate chain, test-signing path only on a test-signing-enabled lab row, BYOVD path through `byovd-loader`'s own gates. A row proven only on a differently-postured machine is recorded as unproven.
- **Gate 6 — dump review.** Every bugcheck encountered across Gates 1–5 has an `!analyze -v` entry in the test log mapped to a feature and a fix (or an explicit ruled-out note). Shipping (even lab-shipping) with an unmapped bugcheck on record fails this gate regardless of green cycles since.

## Limits and failure modes

- **SSDT hooking is PatchGuard-exposed by construction on modern x64.** The body's example is a mechanism demonstration; the surrounding text in this skill (playbook step 7, troubleshooting row 5) is the operational truth: direct table writes are periodically verified and the failure arrives on PatchGuard's schedule, not the operator's. Production-shaped designs hide modifications below PatchGuard (EPT/PTE — `ept-stealth-hooks`, `pte-hook-engine`) or do not hook the table at all.
- **The body's PatchGuard `bcdedit` block does not disable PatchGuard.** `disabledynamictick`, `nx`, `pae`, `bootmenupolicy`, `recoveryenabled` adjust boot behaviour; none of them turns off kernel patch protection, and presenting them as a bypass produces a false-verification record (Gate 6 exists partly for this). PatchGuard bypass is, as the body itself says, a separate skill's problem — referred out in the Combine matrix below rather than solved here with boot flags.
- **Attached copy is a capability and a crash surface.** `KeStackAttachProcess` + `__try` turns bad addresses into statuses; it does not validate that the address *should* be touched, that the target process is the intended one, or that IRQL rules held at the call site. Every caller of the Worked Example 1 helpers owns those validations; the helpers alone are not a safe memory API.
- **Callback registration is symmetric warfare.** The same `ObRegisterCallbacks` mechanism the body uses offensively is what anti-cheats use to strip the cheat's handles; registration order and altitude decide who writes `DesiredAccess` last. A grant callback that loses the ordering race is silently inert — Gate 3's two-process check is the only honest proof it works, and even then only for the tested anti-cheat registration set.
- **Offsets and indices rot per build.** `GetSSDTBase` patterns, syscall indices, and any EPROCESS-adjacent resolution are per-`ntoskrnl`-build values. The moment they are compiled in as constants they become time bombs keyed to the next Windows update; solve-and-record (playbook step 5) is a permanent operating cost of this skill's approach, not a bring-up detail.
- **Loading-method rows are not interchangeable conveniences.** Test-signing is flagged by anti-cheats (body's table), BYOVD depends on a whitelisted carrier's continued trust, DSE bypass requires the PatchGuard work the table prices in, and EV-signed is the only row whose risk the table calls low without qualification. Choosing a row is a detection-risk decision recorded in the README, not a build convenience discovered at load time.
- **Manual-map and trace-cleaning are out of scope here.** This body's snippets assume a normally loaded driver with a working `DriverUnload`; mapped builds transfer entry semantics and teardown ownership to `byovd-loader`/`driver-trace-cleaner`, and traces left by any row of the loading table are cleaned there, not by unregistering callbacks faster.

## Combine matrix

| Need | Combine with | Contribution beyond this skill |
|---|---|---|
| Production-shaped kernel pipeline around these primitives (PTE comms, physical R/W, entity loop, overlay) | `ring0-kernel-cheat`, `kernel-cheat-pipeline` | Bring-up sequencing, CR3 walk, spoofed calls, and the client half of the protocol |
| BYOVD load row done properly, with trace cleanup | `byovd-loader`, `driver-trace-cleaner` | Vulnerable-driver primitive handling, PiDDB/`MmUnloadedDrivers` cleanup — the loading table's production row, executed correctly |
| Hooking without PatchGuard tripwires | `ept-stealth-hooks`, `pte-hook-engine` | EPT/PTE-hidden hooks replacing direct SSDT writes; original bytes stay verifiable |
| Stripping an anti-cheat's callbacks instead of registering your own | `callback-stripper` | Defensive-side callback neutralization; pairs with Worked Example 2's registration discipline |
| Signing/HVCI posture for the load decision | `driver-signature-surface` | Why each table row loads or refuses on a given machine, including HVCI rejection of test-signed builds |
| EAC / Vanguard-specific kernel evasion (body's Integration pairs) | `mahi-eac-bypass`, `mahi-vanguard-bypass` | Title-specific kernel-AC surface work layered on the primitives here; the body names these as its integration partners |
| Hardware + kernel hybrid designs (body's Integration pairs) | `mahi-dma-hardware-cheats` | DMA-device half of a hybrid; this skill covers the ring-0 half only |
| Modern build packaging for the same driver shape | `wdk-template-cpp`, `windows-drivers-rs` | CMake/WDK and Rust-crate templates with pinned tuples, replacing tutorial-grade project setups |
| Remembering solved offsets/indices across builds | `session-compressor` | Build-id-keyed offset/pattern log so Gate 4 captures and step-5 resolutions survive context loss |
