---
id: silent-aim-engine
name: silent-aim-engine
description: Silent aim and angle manipulation for external/internal cheats. Trigger on silent aim, aimbot, angle write, view angles, bone matrix.
---

# Silent Aim Engine

## Goal
Angle/cmd manipulation for aim assist.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Select target → compute angles → write cmd/view per title rules → clamp/rate-limit.

## Verification
Hits register without obvious snap when configured soft.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Netcode can still flag impossible shots.

## Combine with
`usermode_client_prompt`.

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


## Mature expansion: Silent aim / angle engine

### Prerequisites and environment matrix (this skill)

| Item | Required value | Why it gates the work |
|---|---|---|
| Writable angle path | Per-title answer, measured: view-angle field, command-angle field, or input-injection path — and which one the server actually trusts for hit registration | Writing the wrong surface produces a camera snap with no hit effect, or a hit effect with an impossible camera — two different failures that look identical from the chair |
| Camera state | Current view angles + sensitivity + FOV at decision time, from the same snapshot as entity data | Angle math against a stale camera (previous frame, pre-recoil) misses by exactly that delta; "silent" becomes "visibly wrong" |
| Target geometry | Bone positions (at minimum one aim bone) or a capsule approximation, plus velocity per entity | Head-bone vs chest aim point changes hit rates more than any smoothing constant; velocity is required for prediction at range |
| Tick model | Game tick rate / command rate and the point in the frame where angle writes land relative to fire | A perfect angle written one tick late is a miss at high strafe speeds; the write slot is part of the design, not an afterthought |
| Visibility signal | Whether the snapshot knows occlusion (raycast result, bone visibility, or nothing) | Without it, "silent" aim fires through walls in decision space — the server-side impossibility the body Limits warns about |
| Limits config | Max turn rate (deg/s), FOV gate (deg), smoothing curve, deadzone — as named config, not literals scattered in code | These four numbers *are* the feature's behaviour; they get reviewed, logged in lab, and tuned per title, never hardcoded invisibly |

Add to `docs/ENVIRONMENT.md`: `angle write surface (view|cmd|input)`, `tick rate`, `aim bone`, `max turn deg/s`, `fov gate`, `visibility source`. Rows marked `FILL:` must be measured on the lab build (playbook steps 1–2) before any write ships.

Terminology used below: **visible aim** rotates the camera (view angles change, the player sees the snap). **Silent aim** registers hits with angles the camera does not follow — achievable only where hit registration consumes a separate cmd/angle path from the rendered view. If your title has only view angles, this skill reduces to a rate-limited visible aimbot; calling that "silent" is a naming bug the body Limits already foreswarns ("netcode can still flag impossible shots").

### Reference repositories — how to read them

Only material already referenced in the body or canonical vendor docs:

- **Canonical Unity documentation** (Transform/bone hierarchy, `Camera` field of view, physics raycasting semantics) — defines what a bone world position *is* in a Unity title and what FOV means for the angle gate. It does not define any title's write surface; that is measured, per Prerequisites.
- **https://github.com/build-cpp/wdk_template** — only for the kernel half if angle writes go through the driver transport (shared `protocol.h`); the angle math itself is usermode and needs no WDK.
- **https://github.com/microsoft/windows-drivers-rs** / `apriorit/wdm-driver-example-rs` — same limited role: packaging of the transport that carries the write, chosen in `driver_prompts`. Neither teaches aiming.
- **Hypervisor repos in the body index** — read only if the blocker is whether the angle write is observable/blocked at integrity level (escalation playbook), never for angle math.
- **Sibling skill `usermode_client_prompt`** (body Combine-with) — owns snapshot cadence and the thread that calls this engine; this skill is a pure function over snapshots plus one write.

Reading rule: blog "silent aim source" posts for other titles are anti-references for constants and write surfaces. The only portable parts are the math (angle deltas, normalization, prediction), which is reproduced from first principles in the worked examples.

### Implementation playbook

From the body Procedure — *Select target → compute angles → write cmd/view per title rules → clamp/rate-limit* — expanded:

1. **Measure the write surface (lab, one variable at a time).** With a single stationary lab target: (a) write view angles only, fire, observe hit registration and camera; (b) write cmd-surface only (if the title has one), observe; (c) note which surface the *server* (lab match / offline bot) credits. Record the answer in ENVIRONMENT.md. This experiment decides the whole design; everything after is arithmetic.
2. **Freeze the snapshot inputs.** Current angles, FOV, aim-bone world pos, target velocity, visibility flag — same frame sequence number (reject mixed-frame snapshots; a torn snapshot aims at a ghost).
3. **Select target — FOV gate first, then scoring.** Compute angular delta to every candidate bone; discard beyond the FOV gate; discard not-visible if visibility is known; discard dead/teammates per title rules. Score survivors (Example 2). No candidate ⇒ no write, no partial turn toward "best effort". Target stickiness: keep the current target while it remains valid and within a slightly wider hysteresis FOV, to avoid flicker between near-equal targets.
4. **Compute desired angles from geometry.** `d = aimPoint − camPos`; `yaw = atan2(d.x, d.z)` (axis convention per title — verify with the known-target test in Verification); `pitch = atan2(d.y, len(d.xz))`; normalize yaw to (−180, 180], clamp pitch to [−89, 89]. Apply recoil/punch compensation *from measured punch values in the snapshot*, scaled by a per-title factor — never a copied constant.
5. **Predict.** `aimPoint += targetVel × (tickInterval × leadTicks)` where `leadTicks` is measured (playbook step 1's write-to-hit latency), capped so prediction never exceeds the target's close-range unpredictability. Prediction off at point-blank range (velocity noise dominates); blend factor by distance is a config row.
6. **Clamp/rate-limit toward desired.** Visible-aim mode: step current angles toward desired by at most `maxTurnDegPerSec × dt`, with a smoothing curve (linear step is honest; ease curves are cosmetic — pick one, log it). Silent mode: the *written cmd angles* snap to desired within the same tick budget the title tolerates, while view angles are left untouched — the rate limit applies to how often/how far cmd angles may diverge from view, which is the detectable quantity. Deadzone: below ~0.1° delta, write nothing (avoids micro-jitter writes every frame).
7. **Gate the fire decision separately from aim.** Aim-selected ≠ should-fire. Fire only if: target still selected this tick, visibility (if known) true, angular delta after clamp below the hit threshold for the weapon's spread, and no weapon-switch/reload state in snapshot. Conflating aim and fire is how impossible first-shot snaps happen.
8. **Write once per tick, read back in lab.** One write per command tick to the measured surface. Lab builds read back and log `(desired, written, readback)` for the first N engagements — silent failures (write to a field the game overwrites before use) are invisible without readback.
9. **Human-timing layer (optional, honest).** Reaction delay after target acquisition (config ms), and turn-rate variation — implemented as config curves applied in step 6, logged in lab. This reduces snap signatures; per body Limits it does not make impossible shots possible-to-hide. Server-side angle/shots-per-second analysis is an `ac-surface-map` surface, named as such.
10. **Teardown = stop writing.** On target loss, disable, or process exit: no restore-write is needed for view angles (game owns them next frame) but cmd-surface writes must stop cleanly; never leave a loop writing stale angles at a dead target.

### Worked example 1 — angle computation, normalization, rate-limited step

```cpp
struct Vec3 { float x, y, z; };
struct Angles { float pitch, yaw; }; // yaw normalised to (-180,180], pitch to [-89,89]

static float NormYaw(float y) {
    while (y >  180.f) y -= 360.f;
    while (y <= -180.f) y += 360.f;
    return y;
}
static float DeltaYaw(float from, float to) { return NormYaw(to - from); }

// Axis convention: yaw = atan2(dx, dz) — VERIFY on your title with the known-target test.
// Some titles use atan2(dx, dz) offset by 90 or 180, or pitch sign flipped. One lab test settles it.
Angles CalcAngles(const Vec3& from, const Vec3& to) {
    const Vec3 d{ to.x - from.x, to.y - from.y, to.z - from.z };
    const float lenXZ = std::sqrt(d.x * d.x + d.z * d.z);
    Angles a;
    a.yaw   = NormYaw(std::atan2(d.x, d.z) * 57.295779513f);
    a.pitch = std::atan2(d.y, lenXZ) * 57.295779513f;
    a.pitch = std::clamp(a.pitch, -89.f, 89.f);
    return a;
}

// Visible-aim step; silent mode writes `desired` to the cmd surface instead (playbook step 6).
Angles StepToward(const Angles& cur, const Angles& desired, float maxDegPerSec, float dt) {
    const float maxStep = maxDegPerSec * dt;
    Angles out = cur;
    const float dy = DeltaYaw(cur.yaw, desired.yaw);
    out.yaw = NormYaw(cur.yaw + std::clamp(dy, -maxStep, maxStep));
    const float dp = desired.pitch - cur.pitch;
    out.pitch = std::clamp(cur.pitch + std::clamp(dp, -maxStep, maxStep), -89.f, 89.f);
    return out;
}

// Punch/recoil compensation, applied to DESIRED before the step (measured punch from snapshot):
//   desired.pitch -= punch.pitch * recoilScale;  desired.yaw -= punch.yaw * recoilScale;
// recoilScale is per-title, measured (FILL:), 1.0 = full compensation.
```

The common silent-aim bug this structure prevents: computing angles from eye position while the game fires from muzzle/camera-forward with spread — the first lab test (Verification 1) with a stationary target at known range exposes the offset immediately.

### Worked example 2 — target selection with FOV gate, scoring, hysteresis

```cpp
struct AimCandidate {
    uint64_t id;          // stable entity id from snapshot (not a raw address — readback-safe)
    Vec3 bonePos;         // aim bone world position, this frame
    Vec3 velocity;        // snapshot velocity
    bool visible;         // false = known-occluded; unknown is modelled as visible=true + flag
    bool alive, teammate;
};

uint64_t SelectTarget(const std::vector<AimCandidate>& cands, const Vec3& camPos,
                      const Angles& curAngles, float fovGateDeg, float hysteresisDeg,
                      uint64_t currentId, const AimConfig& cfg) {
    uint64_t best = 0; float bestScore = FLT_MAX;
    for (const AimCandidate& c : cands) {
        if (!c.alive || c.teammate) continue;
        if (cfg.requireVisible && !c.visible) continue;
        Vec3 aim = c.bonePos;
        // Prediction: lead by measured write-to-hit latency, distance-blended (playbook step 5).
        const float dist = Length(aim - camPos);
        const float lead = cfg.leadTicks * cfg.tickInterval * cfg.predictBlend(dist);
        aim = { aim.x + c.velocity.x * lead, aim.y + c.velocity.y * lead, aim.z + c.velocity.z * lead };
        const Angles want = CalcAngles(camPos, aim);
        const float angDelta = std::sqrt(Pow2(DeltaYaw(curAngles.yaw, want.yaw)) +
                                         Pow2(want.pitch - curAngles.pitch));
        const float gate = (c.id == currentId) ? fovGateDeg + hysteresisDeg : fovGateDeg;
        if (angDelta > gate) continue;
        // Score: angular delta dominates; distance breaks ties. Lower is better.
        const float score = angDelta + dist * cfg.distWeight; // distWeight FILL: per-title, start 0.01
        if (score < bestScore) { bestScore = score; best = c.id; }
    }
    return best; // 0 = no target: caller writes nothing this tick
}
```

Fire gating (playbook step 7) sits after this: even with a selected target, fire only when the *post-clamp* delta is within the weapon's effective cone. Selection returning an id is aiming intent, not a trigger.

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Camera snaps, shots miss | Writing view surface on a cmd-authoritative title (or vice versa) | Re-run playbook step 1; write the surface the server credits, identified by experiment |
| Consistent offset at range, hits up close | Prediction wrong, or velocity stale by one tick | Check snapshot sequence numbers; measure write-to-hit latency; blend prediction by distance |
| Hits register only when perfectly still target | Aim point ignores spread/recoil; punch uncompensated | Apply measured punch compensation; accept spread-limited hit rate — do not "fix" by snapping harder |
| Flicker between two targets at similar angle | No hysteresis; scores tie-break by iteration order | Hysteresis gate for current target (Example 2); stable tie-break by entity id |
| Aims at head height through crouching targets | Aim bone constant wrong for stance; capsule fallback used | Use bone snapshot when present; per-stance aim point from measured bone offsets |
| Known-occluded targets get engaged | Visibility flag absent or inverted | Determine visibility source (Prerequisites); if none exists, declare aim-through-cover a known limit, gate by team/death only |
| Angle writes land but next-frame readback shows game values | Game overwrites field before command consumption; wrong slot in frame | Move write to the measured consumption point (playbook step 8 readback logging finds this) |
| Sudden 180° turns on spawn/target swap | Stale target id reused after respawn; yaw normalization seam crossed | Validate id + alive + team every tick; unit-test `DeltaYaw` across the ±180 seam |

### Verification harness / checklist

1. **Known-target geometry test (offline/lab bots):** stationary target at 10 m, 50 m, 100 m on cardinal bearings; assert `CalcAngles` lands crosshair on the aim bone in the game's own debug draw (or hit marker) on all 12 cases — this settles axis/pitch-sign conventions once.
2. **Write-surface test:** repeat step 1 writing each candidate surface alone; record which credits hits server-side. File the result in ENVIRONMENT.md.
3. **Rate-limit test:** 90° target swap; measure resulting deg/s from readback log; assert ≤ configured max, and silent-mode cmd/view divergence stays within the configured budget.
4. **Seam test:** target crossing ±180° yaw; assert shortest-path turns, no 360 spins.
5. **Prediction test:** strafing bot at fixed speed/range; hit rate with lead=0 vs measured lead; keep the measured value, discard the lore value.
6. **Visibility test:** target behind cover with visibility source known; assert no selection/fire.
7. **Teardown test:** disable mid-engagement; assert zero further writes within one tick.

Checklist: write surface measured ☐ · axis convention tested at 12 bearings ☐ · snapshot sequence-checked ☐ · FOV gate + hysteresis ☐ · prediction measured, not copied ☐ · punch scale measured ☐ · fire gated separately from aim ☐ · readback logging in lab ☐

### Limits and failure modes

- **Netcode is the ceiling (body Limits).** Server-side shot/angle plausibility (turn rate between commands, divergence between view and cmd angles, hits from impossible lines) can flag engagements no client-side smoothing hides. This skill controls the client surface only; the server surface is `ac-surface-map` territory and must be named, not hand-waved.
- **Spread and recoil are physics, not bugs.** Perfect angles still miss under weapon spread; compensation values are per-weapon measurements that rot on balance patches.
- **Silent aim requires a separate trusted cmd path.** View-only titles cap this skill at rate-limited visible aim. Shipping the label "silent" without the step-1 experiment is a false claim by the body's own anti-pattern rule.
- **Snapshot staleness bounds accuracy.** At 64+ tick titles with linear prediction, a 2-tick stale velocity is a miss at range; there is no smoothing constant that recovers information you did not read.
- **Failure = no write.** Unknown write surface, torn snapshot, or failed readback disables aiming. Partial aiming at confidently wrong angles is the detectable/corrupting path.

### Combine matrix

| Pair with | What it contributes | Order |
|---|---|---|
| `usermode_client_prompt` | Snapshot cadence/thread the engine runs on; entity + bone fields | Client loop publishes snapshot → engine decides → one write/tick |
| `il2cpp-decrypt-gc` | Validated bone/velocity fields on Unity targets; bone offsets per class | Decrypt/validate first; aim never reads raw managed memory |
| `rust-esp-overlay` | Shared projection (screen-space FOV test, target highlighting) | Overlay shows selection state; engine must not depend on draw results |
| `driver_prompts` | Transport for external writes; readback path for step 8 | Write path proven by conformance test before aim tuning |
| `ac-surface-map` | Server-side angle/shot plausibility surface this engine exposes | Surface named in ENVIRONMENT.md; config limits chosen against it |
| `kernel-cheat-pipeline` | Umbrella sequencing transport → snapshot → aim | This engine is a leaf consumer of the pipeline's snapshot |
