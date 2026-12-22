---
id: ept-stealth-hooks
name: ept-stealth-hooks
description: EPT-based stealth hooks for hypervisor cheats. Trigger on EPT hook, nested paging, EPT violation, shadow page, Type-2.
---

# EPT Stealth Hooks

## Goal
Split exec vs read views via EPT.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Dual HFN; violation handler; INVEPT; tight path.

## Verification
Reads see original; exec hits trampoline.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Wrong access-type classification leaks patches.

## Combine with
`hypervisor-ring-minus1`.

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


## Mature expansion — ept-stealth-hooks

### Prerequisites and environment matrix

The base body states the mechanism in four words — dual HFN,
violation handler, INVEPT, tight path — and every prerequisite
below is what those four words silently assume:

| Prerequisite | Why it gates the design | Record |
|---|---|---|
| EPT (Intel) or NPT (AMD) present with 4K page support | A 2 MB-only implementation cannot split a page around one function | `IA32_VMX_EPT_VPID_CAP` (`0x48C`) 4K/2M/1G bits; AMD NPT/ASID feature bits |
| Large-page identity map already running | Hooks split entries in a map that must first be correct | `hypervisor-ring-minus1` playbook steps 4–9 completed |
| Memory-type correctness (WB vs UC) from MTRRs | Wrong type on the trampoline page is a machine check, not a wrong value | MTRR dump per CPU; EPT memory-type fields per entry |
| Trampoline page allocation that stays executable + readable | The trampoline lives in pages the guest must fetch; HVCI/W^X may refuse naive RWX | Allocation type, page attributes, whether the page is hypervisor-owned memory mapped into guest RAM |
| Hook target inventory (address, size, existing detour check) | Overlapping or already-hooked targets are a hard abort, per base-body patch discipline | Target VA→GPA per hooked page, instruction-length decode result |
| Per-CPU TLB invalidation plan | An entry change invisible on another CPU is a split-brain hook | INVEPT scope decision (single-context vs all-context) recorded |
| Windows/HVCI state | HVCI does not block EPT hooks from VMX root, but it affects where trampoline code may live and what PatchGuard scans in guest view | Matrix from base body; `hypervisorlaunchtype` |

Environment matrix additions specific to this skill (append to
the base matrix, do not replace it):

| Item | Value | How read |
|---|---|---|
| EPT walk lengths supported (4/5-level) | | `0x48C` bits 6:4 |
| Page-walk length 4 enforced in EPTP | | VMCS `EPT_POINTER` low bits |
| 2 MB / 1 GB large pages in current identity map | count per level | Walk the EPT root in the lab debugger |
| CPUs sharing one EPT root (single vs per-CPU roots) | | Design record — decides INVEPT scope |
| AMD: NPT page size + ASID count | | SVM feature MSRs |
| Invept support (Intel) | | `0x48C` bit 25 (INVEPT) / bit 26 (INVVPID) |

### Reference repositories — how to read them

- **wbenny/hvpp** — read first for this skill. Its EPT memory
  manager is the reference for 2 MB pages, splitting to 4K when
  a hook needs sub-page granularity, and for doing that splitting
  under the memory-manager constraints the base body warns about
  (no pageable allocations in the violation path). Note its
  approach to tracking which entries it split; your hook
  registry needs the same bookkeeping.
- **tandasat/HyperPlatform** — read the EPT-violation handling in
  its feature-module layout. HyperPlatform is the pedagogical
  version: identity EPT, then a module that intercepts specific
  guest-physical ranges. Use it to learn the violation-decode
  order (qualification → faulting GPA → handler decision → entry
  update → INVEPT → resume) before hvpp's abstractions hide it.
- **memN0ps/illusion-rs** — read for EPT built pre-Windows with
  MTRR-aware memory typing. Relevant when hook pages are created
  before the OS memory map is final; its lesson is "type pages
  from the firmware/MTRR view you actually have at that epoch."
- **memN0ps/matrix-rs** — Rust Type-2 read for host-table
  isolation: hook trampolines and registries are host-side data;
  the guest should never be able to write them through the
  identity map. Check how matrix-rs keeps host structures out of
  guest-physical RAM.
- **tandasat/barevisor** — read the EPT/NPT construction shared
  between its UEFI and Windows loaders; useful for the split
  operation when the same core must serve both epochs.
- **Intel SDM Volume 3, EPT chapter** (entry format, violation
  qualification bits 0–7 semantics, INVEPT types 1/2, memory
  typing rules, "misconfigured entry" conditions) — the
  authority for every bit decoded below. **AMD APM Volume 2,
  Nested Paging** for the NPT equivalent (exitcode `NPF`,
  `EXITINFO1` permission bits, TLB flush via `TLB_CONTROL`).

No repository in the base body ships a "hook anything" utility
that survives contact with an AC integrity scanner; treat every
upstream hook example as a diagram, then re-derive the
qualification decoding and race handling yourself.

### Implementation playbook

Derived from the base `Procedure`: dual HFN; violation handler;
INVEPT; tight path.

1. **Choose the hook target set and prove it clean.** For each
   target: resolve VA → GPA within the guest, read the bytes in
   the *read view* (original page), check for an existing detour
   (`E9`/`FF 25` prologue, jump into an unexpected page) and
   abort the feature if one exists. Instruction-length decode
   until at least 5 bytes (or the chosen patch width) are
   covered without splitting an instruction; RIP-relative
   instructions in the copied range need relocation fixups in
   the trampoline (base-body PTE notes apply unchanged).
2. **Split the containing large page to 4K.** Walk to the
   2 MB (or 1 GB) entry covering the target GPA, allocate a
   4K page table, populate 512 entries preserving the original
   rights and memory type, clear the large-page bit. This is a
   host-side operation on shared tables: if other vCPUs are
   running, pause them or accept that the intermediate state is
   still correct because every new entry is semantically
   identical to the large entry it replaces.
3. **Allocate the trampoline page (host-owned).**
   `NonPagedPoolNx` is wrong for guest-fetched code; allocate
   with execution allowed in the *guest* view via the EPT entry,
   keep the host's own view NX. Copy the displaced instructions,
   fix up RIP-relative operands, append the handler logic or a
   jump back to `target + stolen_len` in the original page.
   The trampoline's GPA must be a page the identity map can
   point at — record it like any other hook page.
4. **Create the two EPT views for the target 4K page.**
   - *Read/data view (default):* EPT entry → original HFN,
     R=1, W=1, X=0. Scanners and data reads see pristine bytes.
   - *Execute view (on violation):* EPT entry → trampoline HFN,
     R=0, W=0, X=1 — or, in the cheaper single-entry design,
     R=1, X=1 pointing at the trampoline with the understanding
     (a limit, named below) that reads then also see the
     trampoline.
   The dual-HFN design in the base body is the R=0/W=0/X=1
   exec view with a violation on **execute** flipping to it,
   and flipping back on the next read/write fault. Prefer it;
   the single-entry design is the fallback when exit rate makes
   the flip-flop too expensive, and the choice is recorded.
5. **Decode the EPT violation qualification before deciding.**
   Bits: 0 read, 1 write, 2 instruction fetch, 3–5 advanced
   decode equivalents, 6 user, 7 non-user (supervisor),
   8 present (1 = entry present but permissions denied),
   9–10 read/write lengths, 11 fetch length, 12 nexus, 13 ID,
   15 EF. A present-bit clear fault is a genuine mapping bug,
   not a hook event — log it differently (see Troubleshooting).
   AMD NPF: decode `EXITINFO1` permission/error bits the same way.
6. **Violation handler (the tight path — keep it allocation-free).**
   In VMX root / host context: read qualification + exit
   guest-physical address, look up the GPA in the hook registry
   (hash/array keyed by 4K-aligned GPA, no locks that can block
   at this context), apply step 4's flip, `INVEPT`, optionally
   advance nothing (the faulting access replays after the entry
   fix), `VMRESUME`. Budget: this handler runs on the faulting
   CPU with guest progress stalled; every cache miss here is
   guest-visible latency and a timing signal.
   The handler must never: allocate pool, wait on a lock held at
   PASSIVE_LEVEL in the guest, print, or call back into Windows.
7. **INVEPT discipline.** After any entry change on a shared
   EPT root: Intel `INVEPT` type 1 (single-context, by EPTP) can
   be executed with the *current* context invalidated on the
   local CPU; other CPUs need the invalidation too — IPI-based
   shootdown or all-context type 2 on each CPU at next exit.
   Simplify in v1: all-context INVEPT broadcast via IPI handler
   that each CPU acknowledges before the installer resumes.
   AMD: set `TLB_CONTROL` flush on next `VMRUN` for the affected
   ASID/CPU set. Skipping this is the classic "hook works on
   CPU 0, intermittent wrong bytes on CPU 3" bug.
8. **Race-safe install order.** Build trampoline → split page →
   flip read view to X=0 → INVEPT → flip exec view → INVEPT →
   mark registry live. Uninstall is the exact reverse, and the
   registry entry is removed only after the final INVEPT
   completes everywhere. Never patch guest bytes in EPT designs:
   there is no byte patch, which is the entire point.
9. **Write-access hooks are a separate design.** Data-page
   hooks need a single-backing-store rule between views; do
   not bolt them onto a code hook found by accident.
10. **Exit-rate instrumentation.** Per-hook counters: exec-view
    entries, read-view entries, genuine faults, INVEPTs issued.
    Expose them to the lab harness only. A hook whose read view
    faults constantly (scanner-friendly but hot) is too hot for
    the exception-style design; that measurement feeds the
    Limits section, not a tuning guess.
11. **Teardown.** Flip all entries back to the original HFN with
    default rights, INVEPT everywhere, remove registry entries,
    free trampoline pages last (a CPU may still be executing in
    one until its next exit — quiesce via the IPI barrier).

### Worked example 1 — Split a 2 MB page and hook one lab function

Scenario: Type-2 hypervisor from Worked Example 1 of
`hypervisor-ring-minus1`, identity EPT with 2 MB entries. Hook
target: a function inside the lab bridge driver itself (address
known exactly, no signature needed — deliberately boring), read
view must keep it pristine for a test scanner.

```cpp
struct HookEntry {
    uint64_t gpa_page;        // 4K-aligned guest-physical page
    uint64_t orig_hfn;        // host frame, original page
    uint64_t tramp_hfn;       // host frame, trampoline page
    uint64_t target_gpa;      // first hooked instruction
    size_t   stolen_len;      // >= patch needs, instruction-aligned
    volatile long exec_hits, read_hits, genuine_faults;
};

// install (PASSIVE_LEVEL, all vCPUs paused or IPI-quiesced):
NTSTATUS ept_hook_install(HookEntry* h)
{
    NTSTATUS st = split_large_page(h->gpa_page);   // step 2, preserves rights/type
    if (!NT_SUCCESS(st)) return st;
    st = build_trampoline(h);                      // step 3: copy+fixup+return jmp
    if (!NT_SUCCESS(st)) return st;
    ept_set_entry(h->gpa_page, h->orig_hfn, /*R*/1, /*W*/1, /*X*/0); // read view
    ept_invept_all();                              // step 7 broadcast
    h->live = TRUE;                                // registry publish last
    return STATUS_SUCCESS;
}

// violation path (VMX root context, no allocation, no locks):
void on_ept_violation(CpuContext* g, uint64_t qual, uint64_t exit_gpa)
{
    HookEntry* h = hook_lookup(exit_gpa & ~0xFFFULL);
    const bool is_fetch = (qual & 0x4) != 0;
    const bool is_read  = (qual & 0x1) != 0;
    if (!h || !(qual & 0x100 /*present*/)) {
        InterlockedIncrement(&h ? &h->genuine_faults : &g_faults_global);
        inject_epf(g);                               // real fault — do not swallow
        return;
    }
    if (is_fetch) {
        ept_set_entry(h->gpa_page, h->tramp_hfn, 0, 0, 1); // exec view
        InterlockedIncrement(&h->exec_hits);
    } else if (is_read) {
        ept_set_entry(h->gpa_page, h->orig_hfn, 1, 1, 0);  // read view
        InterlockedIncrement(&h->read_hits);
    }
    invept_single_local();                           // local CPU now; broadcast on install/uninstall
    // resume: faulting access replays against the new entry
}
```

Verification for this example: from the guest, read the target
bytes through a normal pointer → original prologue bytes.
Call the target → trampoline executes (counter increments),
behavior identical to unhooked. Scan the page from a second
thread while calling in a loop → readers never observe the
trampoline bytes. `exec_hits`/`read_hits` both > 0 under the
concurrent test, `genuine_faults` == 0.

### Worked example 2 — INVEPT shootdown across all CPUs, and the nested-hook abort

Scenario: hook installs on the booting CPU but other CPUs
intermittently execute the original page (stale TLB).

```cpp
// runs on the installing CPU at PASSIVE_LEVEL
NTSTATUS ept_invept_all_broadcast()
{
    // IPI to every other logical processor; each runs, at
    // DISPATCH_LEVEL or in its next VM-exit, then acknowledges:
    //   __vmx_invept(2 /*all contexts*/, &eptp_desc);  // SDM type 2
    // AMD equivalent: set TLB_CONTROL = FLUSH_ASID on next VMRUN.
    KeIpiGenericCall(ipi_invept_worker, /*context*/ g_ept_root);
    return STATUS_SUCCESS;   // generic call returns only after all CPUs ack
}

NTSTATUS ept_hook_install_checked(HookEntry* h)
{
    UCHAR first[16];
    ProbeReadGuest(h->target_gpa, first, sizeof(first));   // read view
    if (first[0] == 0xE9 ||                     // jmp rel32 — somebody's detour
        (first[0] == 0xFF && first[1] == 0x25)) // jmp [rip+..]
        return STATUS_ALREADY_REGISTERED;       // base-body rule: abort feature
    NTSTATUS st = ept_hook_install(h);
    if (NT_SUCCESS(st)) ept_invept_all_broadcast();
    return st;
}
```

Lab test: pin readers per CPU, install while they loop, call
the target on each CPU. Each CPU sees the trampoline once per
call, readers always see original bytes, 60 s soak has zero
`genuine_faults`. Removing the broadcast reproduces stale-view
failures on non-boot CPUs — keep that A/B in the harness.

### Troubleshooting table

| Symptom | Cause | Fix |
|---|---|---|
| Executions still hit original code after install | Stale TLB on executing CPU; local INVEPT only | Broadcast invalidation (playbook step 7); verify with per-CPU exec-hit counters |
| Readers intermittently see trampoline bytes | Read hit the exec view without a flip; view state leaked across CPUs sharing one root | Per-CPU roots, or flip-to-read on any data qualification regardless of current view; single-entry R+X design accepted only with the exposure recorded |
| Guest triple-faults on first hooked call | Trampoline page mapped NX in guest view, or stolen-length split an instruction | EPT exec view must set X=1 on the trampoline entry; re-decode length with a real decoder, fix RIP-relative operands |
| Genuine faults counter climbs, guest page-faults | Qualification present-bit misread; treated permission fault as mapping fault (or vice versa) | Bit 8 of qualification decides; genuine faults inject `#PF` semantics, never resume blindly |
| Hook works, then stops after the target page is paged/repurposed | GPA recycled by Windows while registry still keyed on it | Key hooks on validated GPA lifetimes; on teardown remove registry before freeing; do not assume GPA stability across process teardown for usermode targets — kernel targets only in v1 |
| Machine check / UC memory-type fault on trampoline | Memory type copied from a device page, or trampoline allocated in a UC hole by the identity map | Allocate trampoline from normal RAM; copy type from the original page entry, not from a constant |
| Exit latency spikes visible in game timings | Violation handler allocates, locks, or prints; or read view faults on every scanner cycle | Allocation-free handler (step 6); if read-fault rate is structural, switch design and record it in Limits |
| AMD/NPT test box: hook never fires | NPF exit not intercepted, or `np_enable` unset | Enable NPT + intercept vector; decode `EXITINFO1`/`EXITINFO2` (faulting GPA) instead of Intel qualification |
| Split left a hole in the old 2 MB range | <512 entries populated or neighbor rights dropped | Replicate rights/type for all 512; walk-verify in harness |
| Nested hook attempt corrupts trampoline | Second install overwrote stolen bytes of the first | Registry check is a hard abort (Worked Example 2); uninstall-then-install is the only supported path |

### Verification harness / checklist

```text
[ ] Capability gate: 0x48C decoded, 4K support + INVEPT confirmed (or AMD NPT/ASID)
[ ] Target clean: no existing detour in read view; decode >= needed bytes
[ ] Split verified: walk new PT, all 512 entries match old large entry rights/type
[ ] Read view: guest read of target == original bytes, 10k iterations
[ ] Exec view: call target 10k times, trampoline counter == calls, behavior diff == 0
[ ] Concurrency: readers pinned per-CPU during install/uninstall loop x20, no wrong-view reads
[ ] Counters: exec_hits>0, read_hits>0 under scanner loop, genuine_faults==0
[ ] INVEPT: removing broadcast reproduces stale-view failure; with broadcast, gone
[ ] Exit-rate: violations/sec recorded idle and under scanner; budget written in docs
[ ] Teardown: entries restored, registry empty, trampoline freed after quiesce, 20x loop clean
[ ] Reboot soak: hypervisor load + hook install + 5 min guest load + unload + reboot
```

Harness shape (lab): bridge exposes `hooktest install|exec|read|stats|remove`;
fails on any wrong-view byte, genuine fault, or behavior diff.
Exit rates are recorded, not asserted — budgets are machine-dependent.

### Limits and failure modes

- **Access-type classification is the whole security property.**
  The base body says it plainly: wrong classification leaks the
  patch. A "one entry, R+X, trampoline for everyone" shortcut
  gives perfect read invisibility to nobody — every reader sees
  the trampoline. The dual-view design costs a violation per
  view switch; that cost is the price, and the harness measures
  whether the target's access pattern can afford it.
- **Self-modifying/JIT targets break the model.** They need a
  write-view design plus cross-view coherence; kernel lab code
  is the v1 scope.
- **Timing is a detection surface.** A violation exit is
  measurable from the guest (`RDTSC` deltas around the hooked
  call). Reducing handler cost reduces the delta; it does not
  make it zero. Name the enumerator (timing around target X)
  in any stealth claim.
- **GPA lifetime.** Kernel-image GPAs are stable per boot;
  usermode GPAs are not — hooking them without a lifetime
  supervisor is a dangling-registry bug.
- **EPT misconfiguration is a hard fault class.** Reserved bits
  or bad memory types produce exits no handler can paper over.
  Validate entries against SDM reserved-bit rules first.
- **PatchGuard/intergrity scanners in the guest see the read
  view — by design.** That is the feature. The corresponding
  risk is the *handler's* footprint: registry, trampoline pages,
  and the EPT difference itself are host-side state an AC with
  hypervisor-aware checks (timing, TLB behavior, exit-rate
  probing) can still infer. Map with `ac-surface-map`.

### Combine matrix

| Need | Combine with | Handoff artifact |
|---|---|---|
| EPT root, identity map, VM-exit delivery | `hypervisor-ring-minus1`, `vmx-vmcs-control` | EPTP written to VMCS; violation exits routed to this handler |
| Split/rebuild of large entries | `hypervisor-ring-minus1` (hvpp memory-manager notes) | Split operation leaves a fully populated 4K table |
| Pre-Windows EPT with hooks installed early | `uefi-hypervisor-bridge`, `illusion-rs-patterns` | Memory typing from firmware view; hook registry lifetime = boot lifetime |
| Guest-physical translation for R/W features | `physical-memory-rw`, `kernel-cheat-pipeline` | Translation walks the same EPT the hooks split — one walker, one owner |
| What an AC can infer from violations/timing | `ac-surface-map`, `kernel-ac-study` | Exit-rate + counter data feed the surface table |
| Hooks that must survive callbacks/integrity scans on kernel functions | `callback-stripper` (adjunct only) | Callback neutralization is guest-visible patching; EPT hooks are not — do not mix the two mechanisms on one target |
