---
id: usermode_client_prompt
name: usermode_client_prompt
description: Usermode external client architecture — driver comm, IL2CPP decrypt, entity loop, WorldToScreen, DX11 ImGui overlay. Trigger on usermode client, DriverComm, overlay loop, external cheat client.
---

# Usermode Client

## Goal
External client architecture on top of driver comm.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Ping → offsets → decrypt → entities → W2S → overlay loop; backoff on failure.

## Verification
Stable frame loop in lab.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Offsets are per-build.

## Combine with
`kernel-cheat-pipeline`, `silent-aim-engine`.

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
- Claiming undetectable without naming the AC surface considered
- Leaving temporary drivers, services, or test devices installed

## Agent load contract
When this skill is selected, the agent must:
1. State the skill id in one short line.
2. Follow Procedure order.
3. Emit complete files for the slice being asked when the user requests implementation.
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

## Mature expansion: Usermode external client architecture

### Prerequisites and environment matrix (this skill)

| Item | Required value | Why it gates the work |
|---|---|---|
| Driver transport | Proven `DriverComm` surface from `driver_prompts`: ping, attach-by-PID, versioned reads/writes, all returning status codes (never exceptions across the boundary) | This client is a loop over that transport; if ping/read conformance is unproven, every downstream symptom is ambiguous |
| Offsets source | Per-build version table keyed by module hash (body: "Offsets are per-build"), loaded at attach | A wrong-build table makes decrypt/entity code produce confident garbage; hash-keyed loading turns that into a clean feature-off |
| Process model | Thread inventory decided before coding: comm/entity thread, render thread, optional input thread, main/UI thread | The body's Procedure is a pipeline (ping → offsets → decrypt → entities → W2S → overlay loop) with different natural rates per stage; one mega-loop coupling them couples their failure modes |
| Snapshot contract | Double-buffered (or triple) frame snapshot with sequence counter, written only by the entity thread | Render and aim read snapshots; torn reads produce one-frame ghosts that look exactly like projection bugs |
| Failure policy | Backoff schedule + give-up conditions written down (consecutive ping failures, read-failure rate, process-exit detection) | Without it, a dead driver turns into a 100%-CPU retry spin — the body's explicit "backoff on failure" requirement |
| Timing model | Entity tick rate (e.g. 60–240 Hz, bounded by transport cost) vs render rate (display refresh) vs input polling rate | A single-rate loop either starves rendering (low tick) or hammers the driver (high tick); rates are config, measured with the harness below |

Add to `docs/ENVIRONMENT.md`: `transport (device|PTE|other)`, `entity tick Hz`, `render sync (vsync|uncapped)`, `max ping failures before give-up`, `offsets table path + keying (module sha256)`. The offsets keying row is not optional: body Limits says offsets are per-build, so the loader must be able to refuse an unknown build before reading a single field.

### Reference repositories — how to read them

Only repos already indexed in the body, read for the layer each one actually teaches:

- **https://github.com/build-cpp/wdk_template** — CMake C++ structure for a tree that contains both kernel and usermode halves sharing `protocol.h`. Read it for the shared-header discipline (`shared/protocol.h` compiled into both sides, packing/version asserted at startup), not for client logic.
- **https://github.com/microsoft/windows-drivers-rs** and **https://github.com/apriorit/wdm-driver-example-rs** — the driver side of the transport this client talks to: entry/unload/device lifecycle, and what a well-behaved ping response looks like. Read them to know what your client may assume about device lifetime and unload behaviour.
- **Canonical Microsoft documentation** — process/module enumeration (`CreateToolhelp32Snapshot`, `EnumProcessModules`), `QueryFullProcessImageName`, waitable timers/sleep granularity, and D3D11 swapchain rules (with `rust-esp-overlay` for the render half). Attach-by-name races (wrong PID reuse) are a Win32-semantics problem, solved with documented APIs, not heuristics.
- **Hypervisor repos in the body index (barevisor, hvpp, illusion-rs, matrix-rs, HyperPlatform, MiniVisorPkg, Bareflank)** — escalation only: if the transport itself is the blocker, the body's hypervisor playbook applies and the client's comm abstraction is what changes (same snapshot contract, different `IMemReader` implementation). Do not design the client around a hypervisor's quirks before the plain transport is proven.

Reading rule: this client's value is plumbing discipline (attach identity, snapshot ownership, backoff, shutdown order). Steal those ideas from anywhere; take no offsets, signatures, or entity layouts from any repo — those are `FILL:` per-build measurements per `il2cpp-decrypt-gc`.

### Implementation playbook

From the body Procedure — *Ping → offsets → decrypt → entities → W2S → overlay loop; backoff on failure* — expanded with the body's bring-up script as the outer frame:

1. **Ping before everything.** Loop the transport ping until 100 consecutive successes (body bring-up step 4), with a bounded timeout per call (e.g. 50–250 ms, config). Fewer successes or a version mismatch in the ping reply ⇒ do not attach, do not read; log once in lab, back off, retry on the schedule from Prerequisites. Ping is the client's contract test for "the thing on the other side is my driver, this version".
2. **Locate and pin the target process.** Find PID by image name, then pin identity: full image path + module list hash (`GameAssembly.dll` SHA-256) + creation time. PID alone is reusable after exit; the pinned tuple is what "attached" means. Cache module base only for this attach instance; process restart invalidates everything (re-run from step 2).
3. **Load offsets by hash, fail closed.** Look up the version table by the step-2 hash. Miss ⇒ feature disabled with one lab log line; the entity/render threads never start. Hit ⇒ copy the table into the client's owned config struct; the raw JSON is never consulted per-frame.
4. **Resolve the decrypt/class layer.** Hand the table to `il2cpp-decrypt-gc`'s resolution (patterns with unique-hit requirement, transform characterisation). Resolution failure ⇒ same feature-off path as step 3. No entity reading begins on partially resolved layout — partial layout is the crash path the body names.
5. **Entity thread: snapshot at tick rate.** Each tick: read container via batched/scatter reads where the transport supports them (one round-trip per batch beats one per field by an order of magnitude — measure, don't assume), validate per `il2cpp-decrypt-gc` rules (`klass` identity, bounded lengths), copy into the *back* buffer. Increment sequence, swap, publish. On read-failure streak: back off (step 8), publish nothing new, keep last good snapshot marked stale with its sequence/age.
6. **Render thread: read-only consumer.** Runs at display rate, reads only the published front buffer, projects (`rust-esp-overlay`), draws. It never calls the transport. If the snapshot age exceeds a config threshold (e.g. >100 ms stale), render thread draws nothing (or a declared stale indicator in lab builds) — drawing ghosts over a live match is the failure this prevents.
7. **Input/aim thread (optional, separate).** Polls input, asks `silent-aim-engine` for a decision over the current snapshot, performs at most the transport writes the engine approved, at tick rate. Input cadence is decoupled from render; a rendering hitch must not create an aim-write burst.
8. **Backoff state machine.** States: `OK → Degraded (failures < N) → BackingOff (sleep doubling, capped) → GiveUp (client exits clean or idles disabled, per config)`. Any success resets to OK. Every transition logged once in lab. This is the mechanism behind the body's one-line "backoff on failure" and the user-safety grading item.
9. **Watchdog/process-exit detection.** Entity thread checks pinned-process liveness (handle signalled / module hash re-read cheaply) at low frequency. Exit detected ⇒ stop all threads in shutdown order (step 10), free handles (`il2cpp-decrypt-gc` contract), zero snapshot buffers.
10. **Shutdown in reverse dependency order:** stop input writes → join input thread → stop entity thread (no new publishes) → join → render thread sees empty/stale snapshot and exits loop → release transport handle → zero buffers. Join with timeouts and log a stuck thread in lab; a client that cannot exit in 2 s will be force-killed by users, leaving drivers/devices behind — the exact anti-pattern the body lists.

Startup ordering invariant to encode in code review: ping ⇒ attach-pin ⇒ offsets ⇒ resolve ⇒ entity thread ⇒ render thread ⇒ input thread. Every arrow is a gate that can refuse with a status code. Teardown is the exact reverse. If a feature cannot name which stage it belongs to and which gate fails it, it does not belong in the client yet.

Error-code contract: every transport/attach/resolve function returns a `Status` enum (`Ok, Timeout, VersionMismatch, ProcessGone, BadBuild, ResolveFailed, TransportDead`) — no exceptions, no bare `bool` for multi-cause failures. The backoff machine and the lab log both key off this enum; a bare bool forces string-matching error messages later.

### Worked example 1 — DriverComm ping + attach-pin + offsets gate

```cpp
// usermode/comm/driver_comm.h — transport wrapper. Status, never exceptions, across this boundary.
enum class Status { Ok, Timeout, VersionMismatch, ProcessGone, BadBuild, ResolveFailed, TransportDead };

struct AttachInfo {
    uint32_t pid = 0;
    uint64_t moduleBase = 0;          // GameAssembly.dll, THIS attach only
    std::array<uint8_t, 32> moduleHash{}; // SHA-256, the offsets-table key
    uint64_t processCreatedTick = 0;  // distinguishes PID reuse
};

class DriverComm {
public:
    Status Ping(uint32_t timeoutMs);                       // FILL: bind to driver_prompts REQUEST_DATA ping
    Status AttachByImageName(const wchar_t* image, AttachInfo& out, uint32_t timeoutMs);
    Status Read(uint64_t addr, void* dst, size_t len, uint32_t timeoutMs) const;
    Status Write(uint64_t addr, const void* src, size_t len, uint32_t timeoutMs);
    // Batch/scatter read: one round trip for many fields. FILL: only if transport supports it.
    Status ReadBatch(const std::vector<ReadSpan>& spans, uint32_t timeoutMs) const;
private:
    HANDLE dev_ = INVALID_HANDLE_VALUE; // FILL: transport-specific handle (device or mapped channel)
};

// Gate sequence (playbook steps 1-3). Returns the first failing status; starts nothing on failure.
Status BringUpClient(DriverComm& comm, const wchar_t* image, ClientConfig& cfg, AttachInfo& attach) {
    for (int i = 0; i < 100; ++i) {                       // body bring-up: 100 consecutive pings
        Status s = comm.Ping(cfg.pingTimeoutMs);
        if (s != Status::Ok) return s;                    // caller backs off; do not attach on a sick transport
    }
    Status s = comm.AttachByImageName(image, attach, cfg.timeoutMs);
    if (s != Status::Ok) return s;
    s = LoadOffsetsByHash(attach.moduleHash, cfg.offsets); // FILL: hash-keyed JSON lookup (step 3)
    if (s != Status::Ok) return Status::BadBuild;          // unknown build => feature off, zero field reads
    return Status::Ok; // resolution (il2cpp-decrypt-gc) and thread start happen only past this gate
}
```

Why 100 pings here and not one: a transport that answers once then drops under load passes a single ping and fails in the entity loop. The 100-count is the body's bring-up criterion reused as an attach gate, and it costs <1 s in lab.

### Worked example 2 — snapshot publish + backoff loop (entity thread core)

```cpp
struct EntitySnap { Vec3 pos; Vec3 headBone; Vec3 velocity; float health, maxHealth; int team; bool alive; };
struct FrameSnapshot {
    uint64_t seq = 0;                 // increments per publish; consumers detect staleness/torn reads
    uint64_t tickTimeMs = 0;
    Mat4 viewProj{}; Vec3 camPos{}; Angles camAngles{};
    int screenW = 0, screenH = 0;
    std::vector<EntitySnap> entities; // producer-owned; swapped, never mutated while published
    bool stale = false;
};

struct SnapshotBus {
    std::mutex m; int front = 0; FrameSnapshot buf[2];
    void Publish(FrameSnapshot&& next) {                       // entity thread only
        std::lock_guard<std::mutex> lk(m);
        buf[front ^ 1] = std::move(next);
        buf[front ^ 1].seq = buf[front].seq + 1;
        front ^= 1;
    }
    FrameSnapshot CopyFront() {                                // render/aim threads: copy under lock, release fast
        std::lock_guard<std::mutex> lk(m);
        return buf[front]; // deep copy of a small snapshot; measure before optimising to triple-buffer views
    }
};

void EntityThreadMain(DriverComm& comm, const ClientConfig& cfg, SnapshotBus& bus,
                      std::atomic<bool>& running) {
    using namespace std::chrono;
    int consecFail = 0;
    auto nextTick = steady_clock::now();
    while (running.load(std::memory_order_relaxed)) {
        FrameSnapshot snap;
        Status s = BuildSnapshot(comm, cfg, snap);             // FILL: decrypt+walk per il2cpp-decrypt-gc
        if (s == Status::Ok) {
            consecFail = 0;
            bus.Publish(std::move(snap));
        } else {
            if (++consecFail >= cfg.maxConsecFailures) break;  // GiveUp state (playbook step 8)
            const auto backoff = std::min(cfg.backoffBaseMs << consecFail, cfg.backoffMaxMs);
            std::this_thread::sleep_for(milliseconds(backoff));
            nextTick = steady_clock::now();                    // reset cadence after backoff, no catch-up burst
            continue;
        }
        nextTick += milliseconds(cfg.entityTickMs);
        std::this_thread::sleep_until(nextTick);
        if (steady_clock::now() > nextTick + milliseconds(cfg.entityTickMs * 4))
            nextTick = steady_clock::now();                    // fell behind: drop missed ticks, never burst
    }
}
```

Two details reviewers miss: the falling-behind reset (without it, a hitch schedules N back-to-back snapshot builds — a self-inflicted driver hammer), and `CopyFront` deep-copying under a short lock (correct first; triple-buffering is an optimisation you earn with a profiler, per `cheat-programming`).

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Client attaches, entities garbage, no crash | Offsets table loaded by file name/date, wrong build | Hash-keyed lookup (Example 1); log loaded key in lab; feature-off on miss |
| Works 30 s, then freezes with CPU pinned | Transport died; retry loop without backoff, or `sleep_until` catch-up burst | Backoff state machine (Example 2); fell-behind reset; give-up after N failures |
| Boxes lag/ghost one frame | Render reading back buffer, or publish after render in same tick | Sequence counters end-to-end (Verification 2); single-writer snapshot bus |
| Attaches to wrong process after game restart | PID reuse; pinned tuple incomplete | Pin image path + module hash + creation tick (step 2); re-validate at low frequency |
| Ping passes, reads time out under entity load | Batch size or tick rate exceeds transport throughput | Measure round-trip vs batch size (Verification 4); lower tick or batch reads |
| Client won't exit; must be killed | Join order wrong (render joined before entity stopped publishing), or a thread blocked in unbounded transport call | Reverse-order shutdown (step 10) with per-call timeouts on every transport call |
| Overlay fine, aim writes burst after hitch | Aim decisions queued during hitch then flushed | Aim consumes latest snapshot only; decisions have no queue (playbook step 7) |
| Everything works in Debug, broken in Release | Uninitialized snapshot fields, iterator invalidation under optimisation | Zero-init snapshots; run Verification harness against Release with debug assertions enabled in lab |

### Verification harness / checklist

1. **Conformance pre-test:** ping ×100, then pattern R/W test on a known lab buffer (body bring-up steps 4–5) — must pass before any game attach in the harness.
2. **Sequence test:** producer publishes 10,000 snapshots; consumer asserts `seq` strictly increasing, never torn (mixed-frame detection via a checksum field in lab builds).
3. **Kill tests, three ways:** kill game mid-run (client idles/disables cleanly), kill driver/device (backoff engages, then give-up, CPU <5% during backoff), kill client mid-frame (no handle/thread leaks reported by subsequent attach).
4. **Load test:** measure snapshot-build cost distribution at target tick; p99 must fit inside the tick budget with batch reads enabled. Record numbers in ENVIRONMENT.md.
5. **Unknown-build test:** rename a wrong-hash `GameAssembly.dll` into place; assert BadBuild gate, zero field reads attempted (transport read counter in lab stays 0 after ping).
6. **Soak test:** 30 min lab run at shipping tick/render rates; assert no seq stalls, no stale-snapshot renders beyond threshold, memory flat.

Checklist: ping gate ☐ · attach pinned by hash+creation ☐ · offsets hash-keyed, fail-closed ☐ · resolution gate before threads ☐ · snapshot single-writer with seq ☐ · backoff + give-up ☐ · fell-behind tick reset ☐ · shutdown reverse order with timeouts ☐ · no transport calls from render thread ☐

### Limits and failure modes

- **Offsets are per-build (body Limits) — the client makes that structural.** Hash-keyed tables mean a game patch disables features until re-measurement (`rea-integration` owns that pipeline). A client that "just runs" on an unknown build is lying with the user's machine.
- **Transport throughput is a hard ceiling.** Entity tick rate is min(config, what ping+batch measurements support). Raising tick Hz past transport capacity converts directly into timeouts and backoff oscillation.
- **Snapshot freshness trades against cost.** Deeper copies and validation cost tick budget; staleness costs aim/projection accuracy. The numbers are measured (Verification 4), not chosen by feel.
- **Process identity races are permanent.** Between pin-checks the PID can be reused; low-frequency revalidation bounds the window, it does not eliminate it. Writes (aim) revalidate identity immediately before writing where the transport allows.
- **Failure = stale-labelled or empty snapshot, never partial.** A half-built frame is indistinguishable from a real one downstream; publishing partial frames is how one-frame ghosts and bad aim decisions are born.

### Combine matrix

| Pair with | What it contributes | Order |
|---|---|---|
| `driver_prompts` | Transport contract (`REQUEST_DATA`, ping semantics, error codes) this client wraps | Transport conformance → then Example 1 gates |
| `il2cpp-decrypt-gc` | Resolution + validated walks inside `BuildSnapshot` | Offsets gate → resolve → entity thread starts |
| `rust-esp-overlay` | Render consumer of the published snapshot | Snapshot bus live before first frame is drawn |
| `silent-aim-engine` | Decision consumer (latest snapshot only) + approved write path | Aim thread joins last, leaves first |
| `kernel-cheat-pipeline` | Umbrella: this client is its usermode half | Pipeline skill owns end-to-end sequencing |
| `cheat-programming` | C++ toolchain, CMake layout, optimisation discipline for the measured hot paths | Build flags frozen before harness numbers are trusted |
| `rea-integration` | Post-patch re-measurement feeding the offsets table | On unknown hash: measure → new table entry → feature re-enables |

### Rate-budget arithmetic (worked numbers for Example 2)

The tick/backoff numbers in Example 2 are config, but they must be derivable from a measurement, not picked: run the transport with the lab harness posting reads of increasing batch size, record round-trip time per batch, then set `entityTickMs` so that `p99_build_time <= 0.5 * entityTickMs` (leaving headroom for GC pauses in the target and OS scheduling jitter). Worked shape: a 200-span batch measuring 0.8 ms p99 supports a 4 ms tick (250 Hz) with 5x headroom; the same transport at 3 ms p99 for single-field reads supports only ~60 Hz within the same rule, which is the quantitative argument for batch reads rather than a preference. `backoffBaseMs` starts at one tick and doubles to `backoffMaxMs` (typically 250-1000 ms): at the cap, a dead transport costs at most ~4 retries/s of a bounded-timeout call, which is the CPU bound Verification 3 asserts. If measured numbers do not fit the desired tick, the honest moves are bigger batches, fewer fields per snapshot, or a lower tick with stale-labelling — never removing the timeout to "make it fit".
