---
id: cracking-pipeline
name: cracking-pipeline
description: End-to-end cracking pipeline for highly protected executables: stage gates from triage to reproducible artifact, tool matrix per stage, protection-family decision tree, abort criteria. Trigger on cracking pipeline, protected executable, high protection binary, crack pipeline, protection removal pipeline.
---

# Cracking Pipeline — Highly Protected Executables

## Goal
Turn a hostile binary into a documented, reproducible result through **stage gates**: no stage starts until the previous stage's exit criteria are met and written down. The pipeline exists because ad-hoc patching on protected targets fails in predictable ways — wrong protection family, integrity traps, server decisions mistaken for local ones — and each failure is cheaper to prevent at its gate than to debug downstream.

This skill is the orchestrator. Stage-specific depth lives in the companion skills: `reverse-engineering` (triage/static/dynamic method), `ghidra-rea-workbench` (headless analysis at scale), `deobfuscation` (obfuscation normalization), `license-patching` (local check defeat), `frida-protection-bypass` (runtime defeat), `server-protection-analysis` (protocol-boundary decisions), `dll-login-modification` (component replacement), `rea-integration` (folding findings into pipelines).

## Reference repositories and tools (per stage)
- **Triage:** Detect It Easy (packer/compiler fingerprint), PE-bear/CFF Explorer (headers/sections), `Get-FileHash` + `sigcheck`-class tooling (hashes, signatures) — all in a disposable VM on a copied sample.
- **Static:** Ghidra (`analyzeHeadless`) for batch decompilation; IDA/x64dbg for interactive depth. Scripted export beats screenshots.
- **Dynamic:** x64dbg (breakpoints, conditional breaks, tracing), Frida (`frida-trace` census first, hooks second), Cheat Engine AOB scans for address verification mid-investigation.
- **Intervention:** byte patch scripts (recorded offsets), Frida JS hooks, proxy DLLs, replayed protocol messages — chosen at Stage 6, never before.
- **Verification:** fresh-copy reproduction from the written procedure alone, plus downstream feature exercise (save/load, restart, second gated feature).

## Prerequisites and environment matrix

| Requirement | Minimum | Why |
|---|---|---|
| Disposable VM, snapshotted | yes, always | samples are hostile by definition; snapshots bracket every session |
| Sample copies + hash ledger | SHA-256 recorded before analysis | every address/claim is per-build; hash is the identity |
| Ghidra (pinned version) | headless + GUI | batch decompile and interactive depth from one project file |
| Debugger | x64dbg (Windows) | breakpoint confirmation of static claims |
| Frida tooling | versions pinned as a set | dynamic hooks without debugger fights |
| Notes file (schema below) | created at Stage 0 | gates check artifacts, not memory |
| Timebox | declared per target | high-protection targets eat weeks; abort criteria need a clock |

## Stage 0 — Intake and preservation
**Actions:** copy sample to lab path; record SHA-256, size, source, date; snapshot VM; create notes file with the schema below; declare timebox and the operator's objective in one sentence ("make feature X of build Y usable", not "crack it").
**Exit criteria:** hash recorded; notes file exists with objective; snapshot taken.
**Artifact:** `notes.md` header (sample hash, tool versions, objective, timebox).

## Stage 1 — Triage (identity before analysis)
**Actions:** format/architecture/compiler fingerprints; entropy and section map; imports/exports; strings skim; TLS callbacks; manifest; packer identification (DIE patterns). Classify what is *observable* now vs. what hides behind a packer stub.
**Exit criteria:** one-paragraph identity card written; packer verdict with evidence (entropy + import poverty + stub shape) or "unpacked, proceed".
**Artifact:** identity card in notes. If packed/obfuscated heavily, route Stage 3's deobfuscation triage now and expect the static map to be stub-only until unpacked.
## Stage 2 — Protection classification (the decision that shapes everything)

Enumerate which protection families are present, with evidence per family. This stage's output chooses the rest of the pipeline; misclassification here is the most expensive error in cracking.

| Family | Evidence to collect | Pipeline implication |
|---|---|---|
| Packer / crypter stub | entropy, tiny import table, stub section names | unpack/dump first (Stage 3 dynamic), static map deferred |
| Obfuscation (flattening, MBA, VM) | control-flow shapes, handler loops, encrypted strings | `deobfuscation` pass before meaningful static reading |
| Local license/trial check | registry/file/time/hardware reads feeding a comparison | `license-patching` decision-point hunt |
| Integrity self-check | hashes of own pages/code, CRC loops at startup | any patch must reckon with the hasher (`license-patching` pitfalls) |
| Server-enforced entitlement | handshake, signed responses, session tokens, challenge-response | `server-protection-analysis` first; local patch alone will not survive |
| Anti-debug / anti-VM | IsDebuggerPresent timing loops, VM artifact probes | `frida-protection-bypass` neutralization list before dynamic work |
| HWID binding | disk/volume/MAC/SMBIOS reads feeding license data | identify exact inputs; forged-input route may beat patching |

**Exit criteria:** classification table filled with evidence addresses; primary family and secondary families named; route chosen (which companion skills load at Stage 3+).
**Artifact:** classification table in notes. A target can be several families at once (packed + server license is common) — list all, order by "what blocks reading first".

## Stage 3 — Static map
**Actions:** Ghidra project from the (possibly dumped) image; auto-analysis; rename by observed behavior; define structures at boundaries; export decompilation of every function the classification flagged (license path, integrity loop, network client, login DLL calls). Record VA+RVA+file-offset for each decision point.
**Exit criteria:** decision points located with triples recorded; key structures defined; decompiled exports saved.
**Artifact:** Ghidra project + exported decompilation + decision-point table. (Tooling depth: `ghidra-rea-workbench`.)

## Stage 4 — Deobfuscation (conditional)
Skip if Stage 1/3 found clean code. Otherwise: identify the obfuscation family (`deobfuscation` triage), normalize (lift/simplify/re-emit as documented pseudocode or patched copy), and re-run Stage 3's exports on the normalized form. Virtualized code (VMProtect/Themida-class) gets a triage verdict with effort estimate — full devirtualization is a project, not a step; the pipeline may route around the VM (hook its boundary) instead of defeating it.
**Exit criteria:** normalized view readable enough to locate decision points, or a written "virtualized — boundary-hook route" decision.
**Artifact:** normalization notes + effort/risk verdict.

## Stage 5 — Dynamic confirmation
**Actions:** debugger breakpoints at recorded decision points; Frida census (`frida-trace`) then narrow hooks where debuggers are fought; capture actual argument/return values for every load-bearing static claim; enumerate anti-debug/anti-instrumentation checks observed live (`frida-protection-bypass` list).
**Exit criteria:** traces confirm or correct the static map; every corrected claim updated in notes (stale static claims deleted, not asterisked).
**Artifact:** trace log excerpts tied to addresses; confirmed decision-point list.

## Stage 6 — Intervention choice
Pick by blast radius, in this preference order unless evidence says otherwise:
1. **Instrument (hook)** — runtime, reversible, no file change; best when integrity checks hash the image (`frida-protection-bypass`).
2. **Input replacement** — feed the check data it accepts (forged license file, replayed response); best when the algorithm is understood and inputs are local (`server-protection-analysis` for protocol-shaped inputs).
3. **Component replacement** — proxy/stub DLL for a login/auth DLL boundary (`dll-login-modification`); best when the vendor DLL is the seam.
4. **Patch** — byte-level, reproducible by script; best when no integrity coverage exists over the patched page (`license-patching` records).
5. **Reimplement** — keygen-equivalent or protocol client; only with full algorithm recovery.

**Exit criteria:** intervention chosen with reason tied to classification evidence; side effects named (integrity, downstream inputs, restart behavior).
**Artifact:** intervention record stub (filled at Stage 7).

## Stage 7 — Intervention as a reproducible procedure
Write the intervention as a script/record a fresh copy can apply blind:
- Patch: file offset, original bytes, new bytes, semantic reason; applier asserts original bytes before writing (never patch blind).
- Hook: script file with pinned tool versions and target module/RVA resolution (pattern-based where possible, `rea-integration` records).
- DLL proxy: export list, forwarding/stub implementation, load-order notes, rollback (remove proxy → original behavior).
- Replay/forgery: captured request/response shapes, signing inputs, expiry handling.
**Exit criteria:** procedure exists as a file, not a memory edit; applies to a pristine copy assert-first.
**Artifact:** patch/hook/proxy package + record.

## Stage 8 — Downstream verification
Exercise what the gate was protecting, not just the gate: restart the app, save/load artifacts, use a second feature behind the same check, run past trial timers, reconnect (server cases). Confirm integrity systems remain satisfied or are explicitly bypassed with consequences written.
**Exit criteria:** downstream flows pass on the intervened copy; any remaining failure is documented with address/evidence, looping back to the owning stage.
**Artifact:** verification log. The pipeline ends here — with a procedure and evidence, or with a written abort (below).

## Tool matrix per stage

| Stage | Primary tools | Fallback |
|---|---|---|
| 0–1 triage | DIE, PE-bear, PowerShell `Get-FileHash` | strings/entropy by hand |
| 3 static | Ghidra headless + GUI | IDA (interactive depth) |
| 4 deobfuscate | Ghidra scripting, `deobfuscation` passes | debugger-assisted emulation notes |
| 5 dynamic | x64dbg, Frida census+hooks | CE watchpoints/breakpoints |
| 6–7 intervene | patch scripts, Frida JS, proxy DLL toolchain | debugger memory-patch (then script it) |
| 8 verify | fresh-copy run + feature checklist | — |

## Protection-family decision tree (quick form)

```
Packed? → unpack/dump (dynamic) → restart at Stage 1 on the dump
Obfuscated code at the interesting functions? → deobfuscation triage (Stage 4)
License decision local? → license-patching (patch/hook/input)
License decision server-signed? → server-protection-analysis; local patch is cosmetic
Login lives in a vendor DLL? → dll-login-modification (proxy) usually beats patching the caller
Integrity hashes cover the interesting page? → hook (Frida) instead of patch
Anti-debug fights the debugger? → frida-protection-bypass neutralization first, then Stage 5
Virtualized hot path? → boundary hook; full devirtualization is a separate project (abort criterion)
```

## Worked example 1 — local license + integrity (small)
Target: trial app, packed=no, integrity hash over `.text` at startup, license decision in `app.exe` comparing registry data. Stage 2 classification: local license + integrity. Stage 6 choice: **hook**, because patching trips the hasher. Stage 7: Frida script hooks the comparison call (pattern-resolved), forces the success return, logs inputs. Stage 8: restart ×3, save/load config, export feature exercised; hasher untouched and satisfied. Artifact: hook script + decision record (address triples, why-not-patch rationale).

## Worked example 2 — server license (boundary proof)
Target: entitlement decided by signed server response; client verifies HMAC and expiry. Stage 2: server-enforced. Stage 3/5 map the handshake and the verify function; Stage 5 traces show the server response is the *only* input to the entitlement decision. Stage 6 outcome: no local intervention is both durable and honest — the deliverable becomes the protocol record (message shapes, signing inputs, expiry rules) plus a lab-only replay harness against a mock server the operator controls. Pipeline exits with a boundary proof instead of a fake patch. That is a successful pipeline run.

## Anti-patterns and pitfalls
- **Patching before classification.** A flipped branch under an integrity hasher, or under a server-signed decision, is theater. Stage 2 exists to prevent exactly this.
- **Debugger-only findings.** Memory edits made live and never scripted are unrepeatable; Stage 7 converts them to procedures or they do not count.
- **Gate-only verification.** Running past the splash screen proves the gate; save/load/restart proves the crack. Stage 8 is not optional.
- **Fighting virtualization head-on without an estimate.** Presence of a VM-protected hot path is a routing decision (boundary hook), not a morale test.
- **Losing the hash.** Notes without sample SHA-256 are folklore; the next build invalidates every address silently.

## Abort criteria (written, not vibes)
- Protection is server-signed entitlement with no local decision surface **and** no mock-server route in scope → abort to protocol-record deliverable.
- Virtualized core logic with no boundary seam and devirtualization estimate exceeding the timebox → abort to boundary-hook plan or stop.
- Integrity is enforced from kernel/HV (driver hashes the process) → user-mode pipeline exits; escalate ring decision via `game-security-layer`/`ring0-kernel-cheat` instead of forcing patches.
- Timebox exhausted mid-stage → notes must state current stage, evidence, and next action; a clean abort with records beats a silent half-crack.

## Verification harness
- [ ] Sample hash + tool versions in notes header; VM snapshot discipline kept.
- [ ] Classification table complete with evidence addresses.
- [ ] Every decision point recorded as VA+RVA+file-offset.
- [ ] Intervention procedure applies cleanly (assert-first) to a pristine copy.
- [ ] Downstream flows exercised and logged (restart, save/load, second gated feature).
- [ ] Abort, if any, is written with stage + evidence + next action.

## Limits
- This pipeline governs lab/operator-supplied binaries and owned test targets. It produces procedures and records; redistributing cracked commercial binaries is a different activity with different constraints, out of scope here.
- Server-side entitlement with sound cryptography is not "bypassable client-side" — the pipeline's job includes proving that boundary honestly.
- Effort estimates for virtualization and custom obfuscators vary by orders of magnitude; Stage 4 triage exists to price them before committing.

## Combine with
`reverse-engineering` (Stages 1/3/5 method), `ghidra-rea-workbench` (Stage 3 at scale), `deobfuscation` (Stage 4), `license-patching` (Stage 6–7 local), `frida-protection-bypass` (Stage 5–7 runtime), `server-protection-analysis` (server family), `dll-login-modification` (DLL seam), `rea-integration` (records out), `cracking-workflow` (the classic single-binary workflow this pipeline generalizes).

## Notes file schema (normative)

Every pipeline run keeps one notes file with exactly these sections, in order. Gates read artifacts from here; if a section is empty, the gate fails.

```markdown
# Pipeline notes — <target>
sample_sha256: <hash>   size: <bytes>   source: <path/origin>
tools: ghidra <ver>, x64dbg <ver>, frida <ver>   vm_snapshot: <name+date>
objective: <one sentence>   timebox: <hours/days, declared at Stage 0>

## Identity card (Stage 1)
## Classification (Stage 2)          family | evidence address | implication
## Decision points (Stage 3/5)       name | VA | RVA | fileoff | inputs | fails-to
## Dynamic log (Stage 5)             timestamped trace excerpts, tied to addresses
## Intervention record (Stage 6/7)   choice | why-not-others | procedure pointer
## Verification log (Stage 8)        flow | result | evidence
## Abort (if any)                    stage | reason | next action
```

Confidence marks are mandatory on claims: `observed` (trace/dump), `inferred` (static-only), `assumed` (never load-bearing). A decision point marked `assumed` cannot pass Stage 6.

## Record templates

**Decision-point record**
```
name: license_gate            fileoff 0x2A40  va 0x140002A40  rva 0x2A40
inputs: HKCU\...\License (REG_SZ), volume serial, expiry vs GetSystemTimeAsFileTime
branch: jne 0x140002B10 (fail path: unload plugins, exit 1)
coverage: integrity hasher at 0x140001900 covers .text incl. this page
confidence: observed (x64dbg trace <date>, args logged)
```

**Intervention record**
```
choice: hook (Frida Interceptor at license_gate, force success return)
why-not-patch: integrity hasher covers the page (Stage 3 evidence)
procedure: skills/frida-protection-bypass hooks + pattern-resolved base
side effects: trial counter reads the same comparison — verified inert downstream (Stage 8)
rollback: detach hook; file untouched
```

**Verification record**
```
flow: cold start / config save+load / export feature / restart x3
result: pass (log excerpt <path>)   date: <iso>   build hash: <same as header>
exceptions: none / listed with addresses
```

## Effort estimation and timeboxing

| Protection profile | Typical budget | Abort trigger |
|---|---|---|
| Unpacked, local license only | hours | decision surface is server-signed after all |
| Packed (standard crypter) | 1–2 days incl. dump + re-triage | custom stub with anti-dump |
| Obfuscated (flattening/MBA) | 2–5 days | virtualized hot path with no boundary seam |
| VMProtect/Themida-class virtualization | days–weeks if devirtualizing; hours if boundary-hook works | timebox exceeded at Stage 4 verdict |
| Server-signed entitlement | 1–3 days to boundary proof | no mock-server route and no client seam (document and stop) |
| Kernel/HV-enforced integrity | out of this pipeline's ring | escalate per below |

The estimate is revised at every gate with new evidence; a stage that doubles its estimate twice is re-planned or aborted in writing. Sunk cost is not a stage exit criterion.

## Escalation rules (leaving user mode)

Escalate only on evidence, and record the trigger:
- **Integrity enforced below user mode** (driver/HV hashes the process): user-mode patching is finished by definition. Route the *design* through `game-security-layer` and, if the operator's mission is a cheat rather than this binary, `ring0-kernel-cheat` — the cracking deliverable becomes the boundary proof.
- **Anti-debug stronger than Frida neutralization**: do not stack more hooks; switch the Stage 5 observation channel (hardware breakpoints, HV-level introspection) or abort Stage 5 with the neutralization gap documented.
- **Server decision with sound crypto**: escalation is protocol work (`server-protection-analysis`), never more patching.

## Worked example 3 — packed + server license (full run, abbreviated)

Target: vendor tool, packed (entropy 7.9, 9 imports), online activation. Stage 1: identity card flags crypter stub. Stage 2: unpack first (dynamic dump), then classification on the dump: server-signed entitlement + local integrity over one page. Stage 3 static map on dump: handshake client, HMAC verify at one decision point, expiry check downstream. Stage 5: Frida census confirms verify inputs (server blob + machine id); trace shows entitlement struct consumed by 4 features. Stage 6: no durable local intervention exists — patching verify trips integrity *and* the server blob still expires; hooking verify buys a session, not a crack. Stage 7/8 deliverable chosen with the operator: protocol record (message shapes, signing inputs, expiry semantics) + mock-server harness for lab builds. Pipeline exit: boundary proof + records. Elapsed: 2 days. This is the correct successful outcome for this profile; a forced local patch would have produced a binary that activated once and failed at first reconnect.

## Stage checklists (copy into notes at each gate)

- **Stage 0:** [ ] hash [ ] copies+lab path [ ] snapshot [ ] notes schema created [ ] objective+timebox declared
- **Stage 1:** [ ] format/arch [ ] entropy/sections [ ] imports/exports [ ] packer verdict w/ evidence [ ] identity card written
- **Stage 2:** [ ] families table w/ evidence [ ] primary route named [ ] companion skills selected
- **Stage 3:** [ ] project built (hash-pinned) [ ] renames by behavior [ ] decision triples recorded [ ] decompile exports saved
- **Stage 4:** [ ] family ID'd [ ] normalized view produced OR boundary-hook decision written
- **Stage 5:** [ ] traces confirm/correct static claims [ ] anti-debug inventory live-observed
- **Stage 6:** [ ] intervention chosen + why-not-others [ ] side effects named
- **Stage 7:** [ ] procedure as file [ ] assert-first apply on pristine copy [ ] rollback tested
- **Stage 8:** [ ] restart/save-load/second-feature flows pass [ ] verification log written

## Appendix A — Protection-family field guides

Short per-family recognition and routing notes. Evidence beats adjectives: each guide names what to *observe* before claiming the family.

**Packer/crypter.** Signs: entropy >7.2 in the entry section, import table reduced to loader APIs, entry point in a non-`.text` section, TLS callbacks doing decode work. Route: dynamic dump first (`cracking-pipeline` Stage 3 on the dump), anti-dump checks inventoried at Stage 5. A packer is a delivery mechanism, not the protection itself — re-run Stage 2 classification on the dumped image, every time.

**Virtualization (VMProtect/Themida-class).** Signs: handler-dispatch loops, bytecode-like data sections, few native instructions per logical operation. Route: boundary-hook decision at Stage 4 unless the virtualized region is small and a lift effort estimate fits the timebox. Devirtualization claims require re-execution evidence (`deobfuscation` verify-by-reexecution).

**Local license.** Signs: registry/file/time reads feeding one comparison family. Route: `license-patching` decision hunt; enumerate secondary readers (expiry re-checks at save/export) before choosing patch vs hook.

**Server-signed entitlement.** Signs: handshake + signed response structs, key material in the client only for verification, expiry embedded in server fields. Route: `server-protection-analysis` boundary proof; local intervention is session-scoped at best.

**Integrity self-hash.** Signs: CRC/hash loops over own sections at startup and on feature entry. Route: hook the verdict consumer (`license-patching` integrity procedure / `frida-protection-bypass`); patching under a hasher without addressing it is a known-failure mode.

**Anti-debug/anti-VM.** Signs: timing pairs, debug-port queries, artifact probes (driver files, MAC prefixes, disk sizes). Route: neutralization inventory (`frida-protection-bypass` Step 0) before Stage 5 dynamic work; VM artifacts are environment fixes, not hooks.

**HWID binding.** Signs: volume serial / NIC MAC / SMBIOS reads serialized into license data. Route: input mapping first (which identifiers, which are spoofable in lab); forged-input intervention usually beats patching the compare.

## Appendix B — Evidence quality rules

1. Every load-bearing claim carries one of: trace excerpt, dump hash, decompile export path, or log line. "Seemed like" is not evidence.
2. Negative results are records too: "no integrity hasher found over .text (checked startup + feature entry, census attached)" is a finding that unlocks patching — write it.
3. When static and dynamic disagree, dynamic wins for behavior, static wins for structure; the notes say which claim flipped and why.
4. Addresses from a previous build are hypotheses. The hash in the notes header is the only identity a record has.

## Appendix C — Sample notes pack (packed local-license target, complete mini-run)

```
sample_sha256: 9f2c…a41b   size: 14,203,904   tools: Ghidra 11.3, x64dbg 2024, frida 17.x (pinned set)
objective: make offline feature set usable on lab copy   timebox: 3 days

Stage 1 identity: PE64, MSVC, packed (DIE: VMProtect-class stub, entropy 7.9 on .vmp0,
  imports = 14 loader APIs). → dump first.
Stage 2 classification (on dump): local license (HKCU value + expiry), integrity CRC
  over .text at startup (address 0x…), anti-debug timing pair (common imports).
Stage 3 static (dump): license_gate RVA 0x3C40, fails to exit path; expiry re-read at
  save (RVA 0x51B0) — second reader found, recorded.
Stage 4: virtualization present but license path is native — boundary noted, lift skipped.
Stage 5 dynamic: trace confirms gate reads registry + GetSystemTimeAsFileTime twice;
  anti-debug pair observed firing at plugin load (neutralization list written).
Stage 6 choice: HOOK (integrity CRC covers gate page; patching would trip it —
  license-patching integrity procedure). Hook license_gate return + expiry consumer.
Stage 7 artifact: frida script (pattern-resolved), toggles per neutralization.
Stage 8: cold start x3, save/load, export feature — pass. Detach: baseline restored.
Elapsed: 1.5 days. Deliverable: hook package + records above. No binary modified.
```

That pack — hash, classification with evidence, two decision points (including the second reader most attempts miss), an intervention chosen *because of* the integrity finding, and downstream verification — is the pipeline working as designed. The bytes changed nowhere; the understanding is the artifact.

## Appendix D — Stage-gate scorecard (one page, filled per run)

| Gate | Pass evidence | Fail action |
|---|---|---|
| 0 Intake | hash + notes schema + snapshot | stop; do not analyze an unhashed sample |
| 1 Triage | identity card | re-triage with DIE/sections; packed → dump route |
| 2 Classify | family table w/ addresses | more census; never guess the family |
| 3 Static map | decision triples + exports | deobfuscation triage if shapes are hostile |
| 4 Deobfuscate | normalized view or boundary decision | boundary-hook route or abort w/ estimate |
| 5 Dynamic | traces confirm/correct static | fix map; recheck anti-debug inventory |
| 6 Choose | intervention + why-not-others | classification re-check (wrong family?) |
| 7 Record | procedure applies assert-first on pristine copy | do not hand-edit; script it or drop it |
| 8 Verify | downstream flows pass | loop to owning stage with the failure logged |

Scoring rule: a gate is passed only by its artifact existing in the pack — an hour of debugging with nothing written is not progress, it is repeated work waiting to happen.

## Appendix E — Worked example 4 — server-signed entitlement (abort done right)

Target: SaaS-protected desktop app. Stage 2 evidence: handshake with server-signed entitlement blob; client verifies HMAC with an embedded key, then expiry from the blob; feature gates all read the verified struct. Stage 3 maps the verify function and the four consumers. Stage 5 traces confirm: stubbing the verify return passes local feature gates for exactly one session; reconnect re-verifies server-side and the session dies. Stage 6 decision, recorded: no durable local intervention exists — the deliverable is the protocol record (message shapes, signed fields, expiry semantics, key-derivation inputs) plus a mock-server harness for lab builds. Pipeline closes at Stage 8 with the boundary proof and records. Total: 2 days, zero patched bytes, full understanding. Compare with the alternative: three days of patching a verify branch that the next reconnect undoes. The gate system exists to make the first outcome the normal one.

