---
id: il2cpp-decrypt-gc
name: il2cpp-decrypt-gc
description: IL2CPP pointer decryption and GC handle resolution for Unity/Rust games. Trigger on IL2CPP, decrypt, GC handle, GameAssembly, TypeInfo, encrypted pointer.
---

# IL2CPP Decrypt + GC

## Goal
Decrypt Unity IL2CPP pointers and resolve GC handles.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Find decrypt sequence per GameAssembly version; apply on field reads; resolve handles; iterate entities with filters.

## Verification
Known object graph walks without AV.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Constants change every game build.

## Combine with
`usermode_client_prompt`, `rust-esp-overlay`.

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


## Mature expansion: IL2CPP decrypt + GC handles

### Prerequisites and environment matrix (this skill)

| Item | Required value | Why it gates the work |
|---|---|---|
| `GameAssembly.dll` build | Exact file hash + Unity version string read from the module, not a folder name | Decrypt sequences, `Il2CppClass` layout, and GC-handle table location are build-pinned; a Unity minor bump can move every field |
| Metadata source | `global-metadata.dat` from the same install, version-matched to the DLL timestamp/size | Class/field names from a mismatched metadata file resolve confidently and wrongly |
| Access path | External read path already proven (driver ping + R/W conformance from `driver_prompts`), or an in-process lab reader | Decrypt debugging is impossible if raw reads themselves fault or return torn data |
| Architecture | x64, pointer size 8, page size read from the target, never assumed from host defaults | `Il2CppObject` header is two pointers (`klass`, `monitor`); a 32-bit assumption halves every walk |
| Thread state | Know whether the target process main/manage threads are attached to the IL2CPP domain (`il2cpp_thread_attach` semantics) | Calling class-from-name resolvers from an unattached thread returns null or garbage in internal-call paths; external readers must instead walk already-published statics |
| Symbol strategy | One of: (a) version table keyed by `GameAssembly.dll` hash, (b) byte patterns with unique-hit requirement, (c) metadata-driven resolution re-derived per build | The body's rule — refuse invented offsets — applies literally: every RVA below is `FILL:` until measured on the lab build |
| Snapshot discipline | Single-process snapshot or VM snapshot taken before the first test run | A bad decrypt write (if writes are ever enabled) corrupts live objects; recovery is process restart, and you want the pristine addresses kept |

Fill the matrix into `docs/ENVIRONMENT.md` with four extra rows for this skill: `GameAssembly sha256`, `Unity version`, `metadata.dat sha256`, and `resolve strategy (table|pattern|metadata)`. If any row is blank, the correct behaviour is the body's: abort the feature, do not guess.

IL2CPP facts the rest of this expansion relies on (verify on your build, do not copy as constants):

- Every managed object starts with `Il2CppObject { Il2CppClass* klass; void* monitor; }`. Validating `klass` against the expected class pointer is the cheapest sanity check on a decrypted pointer.
- `Il2CppType`/`Il2CppClass` carry `static_fields` storage for static members; instance fields follow the header at class-defined offsets that metadata (or a dumped field layout) names.
- Arrays prepend a bounds/length header before element data; `Il2CppString` prepends a length before UTF-16 characters. Offsets for these headers are build-stable in shape but must be re-measured per Unity version.
- GC handles are opaque 32-bit-ish indices (stored in handle slots) that the runtime resolves to live object pointers; a handle is a capability, not an object address, and freeing it invalidates every alias.
- Encrypted pointer fields in some titles are not raw `Il2CppObject*`: the stored value is transformed (xor/add/rotate) by a per-build decrypt routine embedded in `GameAssembly.dll`, often keyed by a neighbouring field or a global. The transform family is discoverable; the constants are not portable.

### Reference repositories — how to read them

Only repositories already indexed in the body, read for the layer they actually teach:

- **https://github.com/microsoft/windows-drivers-rs** — not an IL2CPP source. Read it only for the driver half: how the read path that feeds decrypted addresses is packaged (`DriverEntry`, build glue). If your reader is in-process for lab work, skip it rather than contorting the design.
- **https://github.com/apriorit/wdm-driver-example-rs** — minimal WDM skeleton (entry/unload/INF). Same use: prove the transport first, then spend your effort on class walks.
- **https://github.com/build-cpp/wdk_template** — CMake C++ WDK flow. Use when the external reader's kernel half is C++; the shared `protocol.h` pattern is what keeps usermode decrypt code and kernel code from drifting apart.
- **Hypervisor repos in the body index (barevisor, illusion-rs, hvpp, HyperPlatform, matrix-rs, MiniVisorPkg, Bareflank)** — read only if the blocker is read access itself (integrity/callbacks), per the body's escalation playbook. None of them teach IL2CPP layout; do not cite them as decrypt references.
- **Canonical Unity/IL2CPP documentation** (vendor Unity documentation on scripting backends and the `Il2CppClass`/`Il2CppType` API surface: `il2cpp_class_from_name`, `il2cpp_class_get_field_from_name`, `il2cpp_field_get_offset`, `il2cpp_gchandle_new/free/get_target`, `il2cpp_domain_get`, `il2cpp_thread_attach`) — use the API names and object model as the vocabulary, then confirm each offset against metadata on your build.

Reading rule for this skill: a third-party "Rust IL2CPP dumper" or offset repo is a lead for *where to look in disassembly*, never a source of constants. Constants come from your binary (pattern + surrounding code) or your metadata file.

### Implementation playbook

Derived from the body Procedure — *find decrypt sequence per GameAssembly version; apply on field reads; resolve handles; iterate entities with filters* — expanded into executable order:

1. **Fingerprint the build.** Record SHA-256 of `GameAssembly.dll` and `global-metadata.dat`, Unity version, and module base at attach time. Look the hash up in your version table (`signatures/gameassembly/<sha256>.json`). Miss ⇒ stop; produce a table entry from measurement first (step 2), never borrow a neighbouring build's entry.
2. **Recover the layout for this build.** From disassembly of the decrypt site(s) and the metadata file, fill a per-build file: `{ typeInfoSlot candidate pattern, klass->static_fields offset, array length offset, string length offset, decrypt transform description }`. Transforms are recorded as a small enum (`XorAdd`, `AddRol`, `FieldKeyedXor`, ...) plus the key source — not as a copied byte blob.
3. **Prove raw reads transport a known object.** Read the local player's object header directly. Check: `klass` is a canonical, readable, page-aligned-ish pointer; `monitor` is null or plausible. If the raw header does not validate, the bug is transport/layout, not decrypt — fix that before writing any transform code.
4. **Resolve the class without guessing RVAs.** Prefer, in order: (a) metadata-driven class-from-name via the runtime's own exports if you are in-process; (b) a unique byte pattern for the `TypeInfo` global consumed by generated C++ code, with the pattern's disassembly context noted in the JSON; (c) a static-field chain walked from a known singleton. Pattern resolves to zero or multiple hits ⇒ fail closed (body signature discipline).
5. **Characterise the decrypt transform on one field.** Pick one encrypted pointer field whose plaintext you can verify independently (e.g. the local player object you already validated in step 3, or an object whose `klass` you can predict). Record stored value, expected plaintext, and candidate transform; test the transform family against at least two distinct objects. A transform that fits one sample is a coincidence until it fits three.
6. **Validate every decrypted pointer the same way.** `Decrypt(stored)` ⇒ check non-null, canonical, readable page, header `klass` equals the expected class (or is a known subclass), and — for arrays/strings — length within a sane bound before any element read. Any check fails ⇒ drop that object, count the failure, do not dereference further.
7. **Use GC handles only through their contract.** Allocate with the runtime's handle API (in-process) or walk the already-published handle table (external, per-build layout re-derived). Pin semantics: a non-weak handle keeps the object alive; a weak handle may go null after GC. Free every handle on teardown and on target-process exit detection; never cache a resolved `get_target` pointer across frames without revalidating (step 6).
8. **Iterate entities with filters.** Walk the container (array/`List<T>` backing array) using measured length offsets; skip null/failed-validation entries; snapshot into usermode-owned structs (positions, health, team) so rendering never touches live game memory. Filter by `klass` identity first, field plausibility second — never by raw address ranges.
9. **Publish a per-build offsets file, then wire the client.** The client loads the JSON from step 2 keyed by hash; behaviour on hash mismatch is "feature disabled, one lab log line", matching the body's fail-closed rule.
10. **Teardown.** Free handles, drop cached class pointers (ASLR/module reload invalidates them), zero snapshot buffers. Reattach (process restart) re-runs step 1 from scratch.

### Worked example 1 — decrypt + validate one object pointer

External-reader sketch. `Read<T>` is your proven transport (driver or lab in-process reader); `offs` is the per-build JSON from playbook step 2 — every field is `FILL:` until measured.

```cpp
// usermode/game/il2cpp_decrypt.h — per-build layout, loaded by GameAssembly hash
struct Il2CppLayout {
    uint32_t klassStaticFields;   // FILL: Il2CppClass -> static_fields, measured this build
    uint32_t arrayLength;         // FILL: Il2CppArray bounds/length offset
    uint32_t stringLength;        // FILL: Il2CppString length offset
    uint32_t nameField;          // FILL: example encrypted field offset on the target class
    uint64_t expectedTypeInfo;    // FILL: resolved TypeInfo* RVA (pattern-verified, unique hit)
};

struct ObjectHeader { uint64_t klass; uint64_t monitor; };

// Transform family is per-build; constants come from disassembly of THIS GameAssembly.
// Placeholder shape only — replace with the measured family (see playbook step 5).
static uint64_t DecryptPtr(uint64_t stored) {
    return stored; // FILL: apply measured transform (e.g. ror/xor/add) here
}

bool ReadValidatedObject(const IMemReader& mem, uint64_t storedPtr,
                         uint64_t expectedKlass, uint64_t& outObj) {
    const uint64_t obj = DecryptPtr(storedPtr);
    if (!obj || (obj & 0xFFFF000000000000ULL) == 0xFFFF000000000000ULL) return false; // non-canonical lo check
    ObjectHeader h{};
    if (!mem.Read(obj, &h, sizeof(h))) return false;
    if (h.klass != expectedKlass) return false;   // klass identity is the strong check
    outObj = obj;
    return true;
}
```

Why this shape: the transform is isolated in one function you replace per build; validation (canonical → readable → `klass` match) is build-independent. If `klass` never matches, your transform or your `expectedKlass` is wrong — debug there, not in the iterator.

### Worked example 2 — resolve GC handle target, then walk a `List<T>`-shaped container

In-process lab variant (handle APIs exist only inside the process). The external variant replaces step (a) with a measured handle-table walk; the iteration logic is identical.

```cpp
// (a) handle discipline: new -> get_target -> validate -> free, every path
void* target = nullptr;
uint32_t handle = Il2CppGchandleNew(obj, /*pinned=*/false); // FILL: bind to il2cpp_gchandle_new on this build
if (handle) {
    target = Il2CppGchandleGetTarget(handle);                // may be null for weak handles after GC
    Il2CppGchandleFree(handle);                              // free immediately if you only needed the snapshot
}

// (b) container walk using measured layout — never dereference unvalidated length
bool WalkList(const IMemReader& mem, uint64_t obj, const Il2CppLayout& offs,
              uint64_t itemsField, uint32_t maxCount, uint64_t expectedKlass) {
    uint64_t items = 0;
    if (!mem.Read(obj + itemsField, &items, sizeof(items)) || !items) return false;
    int32_t len = 0;
    if (!mem.Read(items + offs.arrayLength, &len, sizeof(len))) return false;
    if (len < 0 || len > static_cast<int32_t>(maxCount)) return false; // torn/stale snapshot guard
    for (int32_t i = 0; i < len; ++i) {
        uint64_t elem = 0;
        const uint64_t elemAddr = items + /* header size, FILL: measured */ 0 + i * sizeof(uint64_t);
        if (!mem.Read(elemAddr, &elem, sizeof(elem)) || !elem) continue;
        uint64_t valid = 0;
        if (!ReadValidatedObject(mem, elem, expectedKlass, valid)) continue;
        // snapshot fields from `valid` into owned structs here; do not store `valid` across frames
    }
    return true;
}
```

Handle rules that fall out of this example: allocate handles at attach/teardown boundaries, not per frame; treat a null target as "GC collected it", not as an error worth retrying in a spin; and never publish a handle integer into the other-process snapshot — publish the validated + copied fields.

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Class pattern resolves, but `static_fields` reads as 0 | Pattern hit the wrong global (generated code references several TypeInfos nearby) or `klass->static_fields` offset drifted | Require unique hit + disassembly context check; re-derive the offset from a known static's access site; fail closed on ambiguity |
| Decrypt fits the local player, fails on every other entity | Transform is keyed by a per-object field (e.g. neighbouring value) or by index, not constant | Re-characterise with ≥3 samples from different objects (playbook step 5); look for the key field read in the decrypt site's disassembly |
| Title runs, then all pointers go null mid-session | Weak handle collected, or module rebased after process restart and cached `TypeInfo*` is stale | Re-resolve on attach; treat null target as collected; never cache across process boundaries |
| Length reads as 2^31-ish garbage on a live container | Array header offset wrong for this Unity version, or snapshot torn while GC moved the array | Re-measure header layout; bound-check before use (example 2); snapshot in one transport batch where possible |
| Everything validates in lab, wrong build ships | Version table keyed by file name instead of hash; metadata from a different install | Key by SHA-256 of both files; refuse to run on unknown hash |
| `klass` matches but instance fields are shifted by 8/16 bytes | Header size assumption wrong (monitor slot present/absent per build/config) | Measure header from a known object (step 3); fields are `header + fieldOffset` with the measured header, never a hardcoded constant |

### Verification harness / checklist

Lab-only harness (release path stays silent per body):

1. Transport pre-test: read the local player header 1,000 times; assert `klass` stable and readable every time.
2. Pattern test: report hit count for every pattern in the per-build JSON; require exactly 1 for each before proceeding.
3. Transform test: decrypt 3+ independently-verifiable objects; require `klass` match on all 3.
4. Container test: walk the entity container 500 frames; assert length never negative/oversized, skipped-element counter printed once per second in lab builds.
5. Handle test (in-process): allocate/free 10,000 handles in a loop; assert no leak growth and no crash on double-teardown.
6. Restart test: kill and relaunch the game; assert the client re-fingerprints, re-resolves, and does not reuse any cached address.
7. Unknown-build test: point the client at a wrong-hash DLL; assert clean "feature disabled" with zero reads attempted.

Checklist: hash recorded ☐ · metadata version-matched ☐ · patterns unique-hit ☐ · transform verified on ≥3 objects ☐ · `klass` validation on every pointer ☐ · length bounds before iteration ☐ · handles freed on all paths ☐ · nothing cached across attach ☐

### Limits and failure modes

- **Per-build everything.** Transform constants, `TypeInfo` slots, header offsets, and handle-table layout change with each game/Unity build. The reusable asset is the *method* (fingerprint → measure → validate), never the numbers.
- **External vs in-process asymmetry.** GC-handle APIs (`new/free/get_target`) are in-process concepts. An external reader can only observe already-published handles; it cannot safely allocate new ones. Designs must not silently assume handle allocation from usermode-other-process.
- **GC nondeterminism.** Weak handles and even held object references can be invalidated by GC between your read batches. Validation-per-use (step 6) is the mitigation; there is no lock that freezes the managed heap from outside.
- **Encrypted pointers may be integrity-checked server-side.** Some titles validate client state server-side; a locally-correct decrypt does not imply the resulting view is accepted. That is an `ac-surface-map` question, not a decrypt bug.
- **Failure = feature off.** Per body signature discipline: unknown hash, ambiguous pattern, or failed validation disables resolution entirely. Partial resolution that "mostly works" is the crash/corruption path.

### Combine matrix

| Pair with | What it contributes | Order |
|---|---|---|
| `driver_prompts` | Proven transport (`REQUEST_DATA` reads, ping) that this skill's `IMemReader` sits on | Transport first (playbook step 3), decrypt second |
| `usermode_client_prompt` | Attach/version-table loading, snapshot publishing, backoff loop that calls the walks here | Client skeleton loads this skill's per-build JSON at attach |
| `rust-esp-overlay` | Consumes validated entity snapshots; needs this skill's output to be Unity-correct (positions are managed fields) | Decrypt → snapshot → overlay, never overlay→raw pointers |
| `silent-aim-engine` | Consumes bone/target fields from validated objects | Same snapshot; aim code never re-walks raw managed memory |
| `rea-integration` | Re-derives patterns/offsets after a game update; owns the "measure, don't copy" pipeline feeding step 2 | On every game patch, rerun measurement before touching constants |
| `kernel-cheat-pipeline` | Umbrella composition of all of the above | This skill is a leaf; pipeline skill owns sequencing |
