---
id: game-security-layer
name: game-security-layer
description: Layered game security and anti-cheat architecture analysis from awesome-game-security. Trigger on game security, AC layers, attack vector map, DMA, kernel AC.
source: https://github.com/0xDbgMan/awesome-game-security (curated references; verify per-title before relying on any entry)
---

# Game Security Layer Map

## Goal
Before writing a single hook, place the target's defenses on the stack and choose the cheapest ring that satisfies the feature. Most failed cheats pick the ring by folklore ("kernel = safe") instead of by where the checks actually run.

## Reference repositories and pages
- 0xDbgMan/awesome-game-security — curated index of AC research, bypass writeups, and detection notes; entry point, not evidence
- Microsoft: Secure Boot, VBS/HVCI, driver blocklist, and PatchGuard documentation — the platform constraints under every game layer
- `ac-surface-map` (this pack) and `kernel-ac-study` (this pack) — concrete mechanisms per surface; this skill is the map, they are the territory

## The stack (bottom → top)
1. **Hardware / DMA** — devices reading memory below the OS (PCIe DMA attacks), IOMMU policy, firmware/boot integrity. Countered by IOMMU enablement, Secure Boot, and device authorization, not by anything in the game process.
2. **Platform trust** — Secure Boot, measured boot/TPM (`secure-boot-tpm-surface`), HVCI driver blocklists (`driver-signature-surface`), vulnerable-driver revocation lists.
3. **Hypervisor** — VBS/HVCI and kernel AC assumptions about what Ring 0 can see write into guest memory; EPT-based hooks live or die here (`hypervisor-ring-minus1`).
4. **Kernel AC** — notify/obj/reg callbacks, handle stripping, PiDDB and module-list integrity, stack walks, NMI scrutiny (`kernel-ac-study`).
5. **Usermode AC service** — module/handle/thread scans, integrity hashing of game binaries, injected-code hunts, screenshot and overlay capture checks.
6. **Game layer** — client-side sanity (movement, fire rate, economy), server-side statistics and replay review. No ring bypasses a statistical ban; design features to stay plausible.

## Workflow: layer-first design note
1. Identify the title's AC and version; list which layers are present with evidence (driver files, services, callback registrations observed in lab).
2. For the requested feature, write the attack path in one line per layer it crosses, with the privilege each crossing needs.
3. Choose the ring: external usermode read if value-only; kernel physical R/W if handles are stripped; PTE/HV techniques only when guest-visible integrity (hashed pages, stack walks) makes lower rings impossible.
4. List residual detection surfaces per layer before implementation (`ac-surface-map` format), then load exactly the engine skills that answer them.
5. Revisit after each feature: a new capability (write, hook, input injection) can move the design up a layer even if reads were fine.

## Worked example (design note produced by this skill)
```
Feature: external ESP box positions only.
Layers crossed: usermode read → (handles stripped by kernel AC) → kernel physical R/W.
Ring chosen: Ring 0 read-only via CR3 walk (physical-memory-rw); no writes, no hooks.
Residual: PiDDB entry from manual map (cleaner required), cadence of reads (batch, jitter),
server-side plausibility (positions only, no input synthesis).
Escalation trigger: if entity pointers get encrypted per-frame, add il2cpp-decrypt-gc —
still read-only; HV is not justified by this feature set.
```

## Pitfalls and limits
- "Kernel AC present" is not one thing: callback registration ≠ handle stripping ≠ stack walking. Enumerate mechanisms, not brands.
- DMA is a hardware-capability statement, not a software design: it needs physical access and IOMMU-off luck; do not plan a software pipeline around it.
- Server-side detection does not care what ring you used. Features that move the character (silent aim overreach, teleport) fail at layer 6 regardless of layers 1–5.
- awesome-game-security entries age fast. Any detection claim older than the current AC build is a hypothesis to retest in lab.

## Verify
- The design note names the AC build it was written against.
- Every layer crossing has a privilege statement and a residual-risk line.
- The chosen ring is the lowest that satisfies the feature list — if a higher ring is chosen, the note says which lower-ring check forced it.

## Combine with
`ac-surface-map` (mechanisms), `kernel-ac-study` (open AC internals), `secure-boot-tpm-surface` and `driver-signature-surface` (platform trust), then the engine skill for the chosen ring.

## Maturity appendix — game-security-layer

### Prerequisites and environment matrix
A layer claim is only as good as the machine and title build it was observed on. Fill this matrix before drawing any stack diagram; "the AC has a kernel driver" without version, load state, and platform policy is a rumor with a diagram attached.

| Item | How to obtain | Layer(s) it constrains |
|---|---|---|
| Title + build/changelist, launcher version | Launcher properties, game binary file version | Determines AC version pairing; layer notes expire on title updates as often as on AC updates |
| AC product and version (usermode + kernel components separately) | Installed files/services/drivers with file versions; service configuration | A title can ship usermode components of version N and a kernel driver of version M; inventory them separately |
| Windows build, Secure Boot state | `winver`; `Confirm-SecureBootUEFI`; `msinfo32` | Layer 2 (platform trust): which drivers may load at all, whether a boot-level component is feasible |
| HVCI / Memory Integrity, Hyper-V/VBS | Windows Security → Device security → Core isolation details; `systeminfo` | Layers 2–3: HVCI policy on driver code signing/integrity; VBS-present changes what Ring 0 assumptions hold |
| Driver blocklist posture | Microsoft vulnerable-driver blocklist state (Windows Security → Device security), WDAC/App Control policy if present | Layer 2: BYOVD candidates and test driver load paths live or die here (`driver-signature-surface`) |
| IOMMU presence + enablement | Firmware settings; OS device manager ("Virtualization-based security" details); vendor utility reporting VT-d/AMD-Vi state | Layer 1: DMA feasibility is a firmware/OS policy fact, readable off this row — not a software feature to design around blindly |
| TPM presence/version and measured-boot state | `tpm.msc` / Get-Tpm PowerShell; PCR values where attestation is claimed | Layer 2: attestation-style signals, if the title uses them, are hardware-rooted; usermode tweaks do not forge them |
| Graphics API and display mode | Title settings; present-mode capture in lab | Layer 5: overlay feasibility (exclusive fullscreen vs borderless) is a layer-5 design constraint, discovered here, not during overlay coding |
| Input path | Title input settings (raw input on/off), anti-cheat input scrutiny notes from lab observation | Layer 6-adjacent: input synthesis visibility is decided by game+AC input handling, enumerated before any aim/input feature |
| Lab network posture | Offline/lab server vs production matchmaking, clearly separated | Layer 6: server-side statistics exist only against production backends; lab-only conclusions about layer 6 are explicitly marked unmeasured |

Evidence grading used throughout this appendix: **observed** (seen on the lab machine with the tool/method named), **documented** (vendor/Microsoft documentation for the mechanism class), **reported** (awesome-game-security or community entry — hypothesis until reproduced). Every layer row in a design note carries one grade. Ungraded claims are the most common defect in layer maps.

### Reference repositories — how to read them
**awesome-game-security (0xDbgMan).** Read as a curated index (the frontmatter `source:` URL), never as evidence. For each entry you intend to rely on: record entry title, date or last-verified marker if present, AC/product and version it discusses, and reproduce or downgrade. Entries decay at the speed of AC updates; an entry against a two-year-old AC build is a lead for what to test, with zero transfer to the current build until tested. Index-reading workflow: (1) extract candidate mechanisms per layer; (2) for each, write the lab observation that would confirm/refute it on the current build; (3) run the cheapest observation first (file/service enumeration before driver loading experiments).

**Microsoft platform documentation (Secure Boot, VBS/HVCI, driver blocklists, PatchGuard).** These define layer 2–3 constraints that no game-specific write-up can override. Read the HVCI and driver-signing/blocklist pages before load-path design; read Secure Boot/measured-boot pages before any boot-component or HWID claim. Vendor-doc statements are versioned: record the doc's Windows-version scope alongside the claim.

**Sibling skills in this pack (territory, not map).** `ac-surface-map` enumerates mechanisms per title; `kernel-ac-study` gives open-AC internals for the kernel layer; `secure-boot-tpm-surface` and `driver-signature-surface` cover platform trust; `hypervisor-ring-minus1` covers layer 3/4 boundary techniques. This skill's outputs (layer inventory, ring choice, escalation triggers) are inputs to those skills — if a design note needs mechanism detail, it cites the sibling rather than paraphrasing it into drift.

**Other public research linked from the index.** Treat every linked write-up as **reported** grade until reproduced. Note the write-up's AC build and date in your inventory row; when your lab observation disagrees with the write-up, your observation wins and the disagreement is recorded (write-ups describing older builds are the normal case, not an anomaly).

Per-title evidence bundle (what "enumerated" means concretely for layers 4–5): driver/service names and versions from the installed title; modules loaded in the game process at runtime (lab snapshot via Process Hacker/System Informer-class tooling); services running and their start state; files on disk with hashes for the AC binaries you will compare after updates. Store hashes with dates: after a title update, a hash diff tells you exactly which components changed, which is the cheapest re-qualification signal available.

### Implementation/analysis playbook
**Step 1 — Title/AC identification.** Record title build, AC product(s), and component versions (user and kernel separately). If multiple AC products ship with one title (launcher + game), inventory each; layered design fails when the second product is discovered mid-implementation.

**Step 2 — Layer inventory with evidence grades.** Walk layers 1–6 from the body stack. For each: present/absent/unknown, evidence (tool + observation), grade (observed/documented/reported). "Unknown" is a valid, explicit state — it generates a lab task, not a guess. Typical cheap observations per layer: L1 IOMMU row from the matrix; L2 Secure Boot/HVCI/blocklist rows; L3 Hyper-V presence via `systeminfo`; L4 kernel driver files + loaded-module list; L5 usermode service + in-process modules snapshot; L6 server: mark unmeasured unless production-backend observation was actually performed under the operator's own account policy.

**Step 3 — Feature-to-layer crossing map.** For the requested feature, one line per layer crossed, with privilege needed at the crossing and the check expected there. Example shape (expanded in Worked Examples): "read entity positions: L5 OpenProcess denied by L4 handle policy → L4 physical read via CR3 walk (no handle) → L5 none (no injection) → L6 positions-only is inside plausible human observation envelope." A feature whose crossing map cannot be written in this form is not designed yet.

**Step 4 — Lowest-ring selection with forced-escalation reasons.** Choose the cheapest ring satisfying the crossing map. Every ring above the cheapest needs a named forcing check: "handles stripped (observed: PROCESS_VM_READ denied to non-AC callers, L4)" forces kernel read; "guest code pages hashed by L4/L5 integrity (observed hash mismatch on write)" forces view-splitting techniques (PTE/EPT) via the owning skills; no forcing check named → descend a ring. This step is the skill's core discipline and the one most often skipped under deadline folklore.

**Step 5 — Residual surface list per layer.** Before implementation, list what remains observable at each crossed layer after mitigation: load artifacts (L2/L4), handle/callback telemetry (L4), module/thread scans (L5), input/statistical plausibility (L6). Format follows `ac-surface-map`; residuals are stated as observations an examiner could make, with the lab test that checks each.

**Step 6 — Escalation triggers defined in advance.** Write the conditions that would move the design up a layer (new encryption of pointers → read-side decrypt skill; integrity hashing observed → PTE/EPT skill; stackwalk observed → spoofing skill). Triggers defined in advance prevent both under-engineering (discovering halfway) and over-engineering (building HV capability for a read-only ESP). Each trigger names its observation method, so "no trigger fired" is checkable.

**Step 7 — Re-inventory triggers.** Title update, AC component hash change, Windows feature update, or HVCI/Secure Boot policy change on the target machine each invalidate the inventory header. Re-run Step 2's cheap observations (hashes, versions, service states) on any of these events before trusting prior ring choices.

Layer-mechanism reference (one line each, detail in siblings): L1 — PCIe DMA under IOMMU policy, firmware integrity; countered by IOMMU enablement and device authorization, observed via matrix row, never assumed. L2 — Secure Boot chain, measured boot/TPM, HVCI driver integrity, vulnerable-driver blocklist; decides loadability of every component below. L3 — VBS/HVCI hypervisor presence and guest-view assumptions; EPT techniques must be designed against the actual L3 state on the machine. L4 — notify/object/registry callbacks, handle stripping, module/PiDDB integrity, stack walks, NMI scrutiny (`kernel-ac-study`). L5 — in-process module/handle/thread scans, binary hashing, overlay/screenshot checks, injected-code hunts. L6 — movement/fire-rate/economy sanity, replay and statistical review; ring-independent.


### Worked Example 1 — ESP feature: full layer-first design note (expanded)
Feature set: external ESP (entity boxes, health, distance) for a title with a kernel AC. No aim, no input, no writes.

Inventory (observed, lab VM, this week): L4 kernel driver present (named, version recorded); `OpenProcess(PROCESS_VM_READ)` from a standard usermode tool denied against the game process while succeeding against a sacrificial process — handle policy observed, not assumed. L5 usermode service running; in-process module snapshot shows AC usermode module. L2: Secure Boot on, HVCI off (matrix rows). L1: IOMMU present+enabled. L6: unmeasured (lab backend).

Crossing map:
- L5-only attempt: open/read via handles → blocked at L4 policy. Forcing check named: handle denial observed above.
- L4 read-only physical read (CR3 walk, `physical-memory-rw`): crosses into kernel for translation only; no handle acquired, no callback surface beyond the loader's own load artifacts.
- L2 residual: loader driver load is the load-path event (signing/blocklist surface, `driver-signature-surface`); manual-map vs service-load choice recorded with its L2/L4 artifacts.
- L4 residuals: manual-map image absence from module lists is itself an L4-observable (cleaner skill decides PiDDB/module handling; residual line written, not waved).
- L5 residuals: none from injection (none performed); read cadence is L4/physical-bus observable only in aggregate — batch reads, no tight polling loop (design constraint written here).
- L6: ESP positions derive from game state the server already knows; feature adds no input and no movement. Plausibility residual: none specific to ESP; recorded as such rather than padded.

Ring chosen: Ring 0 read-only. Escalation triggers written now: pointer encryption observed per-frame → add decrypt skill (still read-only); entity list integrity-hashed → reassess (likely stop and re-inventory rather than jump rings). HV explicitly unjustified by this feature set; the note says which lower-ring check would have to fail to justify it (handle-policy bypass via direct table access is a policy violation design, not an escalation — `object-handle-surgery` classification applies).

Verification for the note itself: every layer row has an evidence grade; the forcing check was observed, not quoted; residuals name the examiner observation. A note missing L6 grading (here: honestly "unmeasured") is incomplete, not cautious.

### Worked Example 2 — Aim-adjacent feature: where layer 6 decides
Feature set: silent-aim-class feature (angle manipulation on fire) for the same title class. The ring analysis is deliberately boring — and that is the lesson.

Crossing map:
- Data path: entity/bone reads as in Example 1 (kernel read-only suffices for data).
- Effect path: writing view angles or firing-direction state is a guest-memory write crossing L4 integrity (if the written fields sit in hashed structures — unknown until inventoried per-build) and landing directly in L6: server-visible firing geometry inconsistent with client view/camera telemetry.
- Input path (alternative designs): synthesizing input events crosses L5/L6 input scrutiny; raw-input titles and AC input checks make synthetic-event designs observable in ways angle writes are not. The design note records which write path was chosen and which L5/L6 checks were actually inventoried (observed) vs assumed.

Decision the layer map forces: no ring choice fixes L6. A Ring -1 write and a usermode write produce identical server-visible geometry. Therefore the design constraints that matter are L6 constraints: angle deltas within human-plausible envelopes per shot and per engagement, no instantaneous large rotations, behavior distribution indistinguishable-in-shape from the documented human envelope the operator targets. Quantify "plausible" from replay/lab observation of legitimate play on the operator's own account (recorded envelope numbers in inventory), not from folklore ("move slowly"). Features that cannot be expressed within the measured envelope are cut at design-note stage — the note records the cut and which L6 observation forced it.

Escalation trap this example exists to prevent: "detection risk → go kernel/HV" applied to an L6 problem. Kernel/HV changes L2–L5 observability and does nothing for L6 geometry. The design note's residual list therefore shows L6 as the dominant residual regardless of ring, and implementation effort goes to envelope discipline (`silent-aim-engine` for mechanics) rather than ring escalation.

### Troubleshooting table
| Symptom | Likely cause | First check | Correct response |
|---|---|---|---|
| Layer map says kernel AC; no driver found on disk | AC driver is loaded early/boot-start or delivered by launcher per-session | Loaded-module list at runtime, service/driver start types, launcher file activity | Inventory by runtime observation; absent-on-disk ≠ absent-in-memory |
| Design assumed handles available; OpenProcess denied | L4 handle policy (stripping/PPL-class) not inventoried | Access test vs sacrificial process (Example 1) | Forcing check now named; ring choice revisited with evidence |
| awesome-game-security entry contradicts lab | Entry predates current AC build | Entry date vs component version/hash | Lab observation wins; downgrade entry to reported-historical in inventory |
| Windows update silently changes L2 posture | Feature update altered HVCI/blocklist defaults | Matrix rows re-read after update | Re-inventory header invalidated (Step 7); ring/load choices re-derived |
| Feature works in lab, flagged in production play | L6 statistical layer, unmeasured in lab | L6 row grade in inventory ("unmeasured"?) | Film was predictable from the note; envelope discipline (Example 2), not ring change |
| Overlay invisible under exclusive fullscreen | L5 display-path constraint discovered late | Title display mode row in matrix | Borderless-windowed fallback or capture-path redesign (`rust-esp-overlay`); mode is L5 fact, check first |
| "DMA is the answer" proposed for a software feature | L1 capability treated as design | IOMMU row + physical-access requirement stated? | Reject as plan: DMA needs hardware presence + IOMMU-off luck; redesign at software rings or record as unavailable |
| AC has two products; map covers one | Launcher AC vs game AC conflated | Component inventory (Step 1) lists both with versions | Separate inventories; crossings must satisfy both products' layers |

### Verification harness/checklist
- [ ] Matrix complete for this machine/title build; every value obtained by the named method (no copied values from another machine).
- [ ] Inventory rows for L1–L6 each carry present/absent/unknown + evidence + grade; unknowns listed as lab tasks.
- [ ] Component hashes recorded with date; update-detection method (hash diff) defined for re-inventory.
- [ ] Crossing map written one line per layer with privilege and expected check per crossing.
- [ ] Ring = lowest satisfying the map; any higher ring names its forcing check (observed).
- [ ] Residual list per layer states examiner-observable artifacts and the lab test for each; L6 graded honestly (unmeasured is acceptable, absent is not).
- [ ] Escalation triggers written with observation methods before implementation starts.
- [ ] Design note header: title build, AC component versions, Windows build, date. Superseded notes archived, not edited.

### Limits and failure modes
Layer maps decay faster than code. AC components update independently of title updates and of each other; a map's shelf life is "until the next component hash change", which Step 7's re-inventory triggers exist to catch. Presenting an undated layer map as current is the primary failure mode of work under this skill.

Brand-vs-mechanism limit (from the body, restated as review rule): "EAC present" predicts nothing actionable. Mechanism-level rows (callbacks present? handle stripping observed? integrity hashing of what, when?) are the only rows that drive design. Inventories written at brand level are returned for rework.

DMA limit: layer 1 is a hardware-capability statement. Plans that require DMA devices, IOMMU misconfiguration, or physical access are not software designs and cannot be scheduled as features; record the capability facts (matrix L1 row) and design at L2+.

Server-opacity limit: L6 mechanisms are observed only through outcomes on production backends. Lab analysis can bound plausibility envelopes; it cannot enumerate server thresholds. Design notes must keep L6 at "envelope discipline + unmeasured residuals" unless outcome data was actually collected under the operator's account and policy.

### Combine matrix
| Need | Combine with | Why |
|---|---|---|
| Per-title mechanism enumeration feeding the map | `ac-surface-map` | Surface format and evidence discipline |
| Kernel-layer (L4) mechanism internals | `kernel-ac-study` | Open-AC inventory method and verdict matrices |
| Platform trust (L2) loadability/signing/blocklist | `driver-signature-surface`, `secure-boot-tpm-surface` | Which components may load, attestation reality |
| HV-layer (L3) design when justified | `hypervisor-ring-minus1` | VMX/EPT/SVM technique family |
| Handle/PPL facts behind L4 rows | `object-handle-surgery` | Policy vs table classification |
| Feature mechanics at the chosen ring | `physical-memory-rw`, `pte-hook-engine`, `ept-stealth-hooks`, `silent-aim-engine` (as applicable) | Engine skills execute what this map justifies |
| Overlay/display constraints (L5) | `rust-esp-overlay`, `usermode_client_prompt` | Present-mode and capture-exclusion design |

## Layer deep-dives (game-security-layer, continued)

### Layer 1 deep-dive — DMA and IOMMU, honestly scoped
Enumeration facts to record (lab machine): IOMMU present (Intel VT-d / AMD-Vi in firmware setup + OS reporting), enabled or disabled in firmware, OS dynamic-domain policy where observable, PCIe devices present including any the operator owns for lab hardware work, Secure Boot interaction with device authorization policies where firmware exposes them. The design consequence is binary and should be written that way: with IOMMU enforced, arbitrary-device DMA reads are blocked by translation policy and layer-1 plans are unavailable on this machine; with IOMMU absent/disabled, layer-1 capability exists as hardware fact but still requires physical device presence and carries its own bus-level observability (device enumeration at L4, firmware policy at L2). Neither state is a software feature: no driver, hook, or hypervisor component in layers 2–5 creates or removes DMA capability. Design notes that list "DMA fallback" under a software milestone are defective; the correct note is a capability table like the matrix L1 row, with the feature designed at L2+ regardless.

Counter-check against marketing claims: "IOMMU bypass" write-ups typically describe specific firmware bugs, specific device errata, or IOMMU-off configurations — each is machine-specific evidence to re-derive on the lab machine (firmware version row added to ENVIRONMENT.md), never a portable layer-1 fact. Record firmware version alongside any L1 claim for exactly this reason.

### Layer 2 deep-dive — platform trust enumeration
Enumerate, don't assume: Secure Boot state and whether custom keys are enrolled; HVCI/Memory Integrity state and the specific policies active (driver blocklist enforcement, WDAC/App Control user or system policy if present via `CiTool`-class reporting on the lab machine); vulnerable-driver blocklist freshness (Windows Security device-security page states); test-signing state (lab machines only, recorded, because test-signing changes every L2 conclusion); TPM spec version and whether measured boot is enabled. Each row maps to a design constraint: test-signed lab driver loadability proves nothing about production loadability; WDAC presence changes the loader conversation entirely; blocklist state decides whether a BYOVD candidate from a write-up is even loadable today (`byovd-loader`, `driver-signature-surface` own the mechanics; this skill owns recording the gate). Measured-boot/attestation claims get the same treatment: if the title's AC is documented to consume attestation signals, that is a layer-2 dependency with hardware-rooted evidence; if no lab observation supports it, the row is "reported, unmeasured" and no feature design may depend on defeating it from usermode.

### Layer 5 deep-dive — usermode AC enumeration method
Cheap, repeatable enumeration on the lab machine: (1) services and scheduled tasks installed by the title/launcher/AC with start states; (2) DLLs/modules loaded in the game process (snapshot tooling, recorded with timestamps — load timing vs match start matters for scan cadence hypotheses); (3) threads created in the game process by non-game modules (snapshot comparison across runs); (4) window/overlay environment (title display mode, capture APIs in use inferred from observed behavior — stated as observed behavior, not API claims without tracing); (5) integrity hashing scope inferred from which file modifications (in lab copies only) produce observable responses. Each observation is dated and build-tagged. The output feeds Step 2's L5 row and Step 5's residual list; the mechanics of responding to L5 checks (external-only design, overlay technique choice) live in the overlay/usermode skills.

### Layer 6 deep-dive — plausibility envelopes as measurable design inputs
Method for building an envelope the operator can defend in a design note: (1) collect legitimate-play telemetry on the operator's own account in lab/offline or permitted contexts per title policy — sessions, engagements, aim/movement traces summarized as distributions (per-shot angle delta, time-to-target, movement speed histograms), not anecdotes; (2) summarize as numbers with sample sizes and dates; (3) express feature constraints against those numbers (Example 2's cuts reference these rows); (4) re-measure after title updates that change movement/shooting feel. Limits stated in the note: envelopes describe the operator's sample, server thresholds are unmeasured and unknowable from client data, and envelope-matching reduces — never eliminates — L6 residual. Any feature whose value proposition requires leaving the measured envelope is recorded as an L6-accepted-risk feature with the countersignature line "operator-accepted L6 exposure" rather than laundered into ring escalation.

### Title-update re-qualification drill
Trigger: any component hash change (Step 7). Drill, in order: (1) diff file hashes/versions for title, launcher, AC user+kernel components against the inventory; (2) re-run cheap observations only (service states, module snapshot, OpenProcess access test, Secure Boot/HVCI rows); (3) mark each inventory row confirmed-changed, confirmed-same, or needs-deep-retest; (4) re-derive ring choice only if a forcing-check row changed; (5) archive the superseded inventory with its date range. Deep mechanism re-study (`kernel-ac-study` inventory refresh) is triggered only by changed forcing rows — re-running the full study on every patch makes the study the bottleneck, and stale inventories persist while everyone waits.

### Anti-patterns specific to layer design (review rejects)
1. Ring chosen by folklore ("kernel = safe", "HV = undetectable") with no forcing check named.
2. Brand-level inventory ("EAC present") driving mechanism-level decisions.
3. awesome-game-security (or any write-up) cited at observed grade without lab reproduction on the current build.
4. DMA listed as a software fallback milestone.
5. L6 omitted, or graded "handled by kernel design".
6. Loader artifacts (L2/L4 load events) absent from residuals because the feature code itself is ring-clean.
7. Inventory undated, or edited in place after an update instead of superseded.
8. Test-signing lab results quoted as production loadability evidence.

### Design-note template (copy into docs/DESIGN.md per feature)
```
Feature:
Title build / AC components (user+kernel versions) / Windows build / date:
Layer inventory (L1-L6: present/absent/unknown, evidence, grade):
Crossing map (layer: privilege, expected check):
Ring chosen + forcing check (observed) for any ring above cheapest:
Residuals per layer (examiner observation + lab test):
Escalation triggers (condition + observation method):
L6 envelope rows used (numbers, sample, date) or "unmeasured":
Re-inventory triggers that invalidate this note:
```
A note with any blank field above the residual list is not ready for implementation. The template is deliberately strict: most layer-design failures in production work trace to a blank that was filled in by assumption during coding instead.

### Evidence bundle checklist (attach to inventory)
- [ ] Component file list with versions and hashes, dated.
- [ ] Service/driver states at enumeration time.
- [ ] Runtime module snapshot of the game process (lab).
- [ ] Access tests vs game process and sacrificial process (handle policy evidence).
- [ ] Matrix rows (Secure Boot, HVCI, Hyper-V, IOMMU, TPM, blocklist) with method per row.
- [ ] Display/input mode rows from title settings (observed, not assumed).
- [ ] L6 sample summary or explicit "unmeasured" with reason.
