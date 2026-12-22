---
id: cracking-workflow
name: cracking-workflow
description: Software protection analysis and defeat workflow: license checks, tamper checks, unpacking, patching strategy, keygen analysis. Trigger on cracking, license check, keygen, unpack, patch binary, protection removal.
---

# Cracking Workflow

## Goal
Move from "this binary checks something" to a written, reproducible understanding of the protection: where the checks live, what they consume, how they fail — and only then choose the smallest intervention (patch, hook, keygen-equivalent logic) with its side effects named.

## Reference repositories and pages
- `reverse-engineering` (this pack) — triage/static/dynamic method this skill builds on; do not start patching before it
- x64dbg / Ghidra scripting references — breakpoint and patch automation for repeatability
- Target-vendor documentation for the protection family in play (license SDKs publish integration docs that describe their own checks)

## Workflow
1. **Classify the protection before touching it.** License (online/offline/file), trial time-bomb, integrity self-hash, packer/obfuscator, hardware binding. Each class has a different defeat surface; misclassification wastes the whole session (patching a time check does nothing against a server-first license).
2. **Find the decision points, not the strings.** Trace from the visible failure ("invalid license") backward: callers → comparison → data source. Record VA/RVA/file-offset triples for every decision point (method in `reverse-engineering`).
3. **Map inputs.** What does the check consume — file, registry, hardware ID, time, server response? A patch that ignores a consumed input the program re-reads later just moves the failure.
4. **Choose the intervention by blast radius:**
   - **Patch** (flip the conditional): smallest, but brittle across rebuilds and visible to integrity checks.
   - **Hook** (runtime, `frida-instrumentation` or debugger): reversible, no file modification; dies with the session.
   - **Data replay / forged input**: feed valid-shaped inputs the check accepts; best when the algorithm is understood.
   - **Reimplement** (keygen-equivalent): only when the algorithm is fully recovered and deterministic.
5. **Write the patch as a procedure, not a memory edit.** Byte offset, original bytes, new bytes, and the semantic reason — recorded so the next build can be patched by script, not by rediscovery.

## Worked example (decision-point record)
```
check: license_gate            fileoff 0x2A40  va 0x140002A40  rva 0x2A40
  bytes: 75 0C 48 8B ...        ; jne fail_path
  reads: HKCU\Software\Vendor\License (REG_SZ), HWID from volume serial
  fails to: 0x140002B10 (unload plugins, exit(1))
intervention: hook instead of patch — integrity self-hash at 0x140001900
  covers this page. Patch would trip tamper check; hook the comparison
  result register at 0x140002A52 in the loader (frida-instrumentation).
```
The middle column (integrity coverage) is the part amateurs skip and the reason their patches "worked yesterday".

## Pitfalls and limits
- **Patching the first check you find.** Protections layer: license + integrity + unpacking stubs watch each other. Enumerate all decision points before editing any.
- **Time bombs re-check.** A trial timer verified once at startup is also verified at save/load/print. Trace all readers, not the first.
- **Online checks are protocols, not booleans.** If the server signs responses, there is no local conditional to flip that survives contact; the work becomes protocol RE (`reverse-engineering`) first.
- **Patch ≠ crack.** A binary that runs today and corrupts data tomorrow (checksums in saved files, seeded RNG from license data) is a worse outcome than a clean failure. Verify downstream behavior, not just the gate.

## Verify
- The intervention is reproducible from notes alone on a fresh copy (hash recorded).
- Downstream flows exercised: save/load, restart, second feature past the gate.
- Integrity self-checks identified and either satisfied or explicitly bypassed with the consequence written down.

## Combine with
`reverse-engineering` (method), `frida-instrumentation` (runtime hooks), `auto-assembler` (CE-side live patching experiments in lab), `rea-integration` (turning a defeated call into a stable pipeline hook).

---

## Prerequisites and environment matrix

Protection work is RE work with a decision attached (the body's framing), so the environment record stacks on the `reverse-engineering` identity card and adds the protection-specific rows: which checks exist, what they consume, and what covers them. An intervention chosen without this matrix — especially the integrity-coverage row — is the body's "worked yesterday" failure in its purest form.

| Layer | Offline file/trial license | Online / server-signed license | Integrity-hardened build | Packed + protected build |
|---|---|---|---|---|
| RE prerequisites | `reverse-engineering` hand-off for the exact build hash: decision points, input sources, downstream readers | Same, plus protocol notes for the request/response pair that carries the decision | Same, plus a coverage map: which pages/regions each self-hash covers (body's worked example middle column) | Same, plus unpacked-stage addresses kept distinct from packed-stage addresses |
| Dynamic prerequisites | Debugger or Frida vector pinned (`frida-instrumentation` rules: versions, census, live resolution) | Same, plus a captured valid-shaped request/response pair per message type as replay material | Same; hook-vector sessions preferred when patches would trip coverage | Same; breakpoint set from the packer identity card first |
| Input inventory | License file format, registry keys, HWID sources, clock sources — each reader located, not just the first | Endpoint, signing/verification site, nonce/timestamp handling, offline-grace behaviour | Hash algorithm site, stored-checksum location, failure action (exit, corrupt, delay) | Unpack stub behaviour separated from protection behaviour; checks usually live in the unpacked stage |
| Intervention candidates | Patch, hook, forged input, reimplemented acceptance logic | Protocol RE first; local flips treated as non-surviving until proven otherwise | Hook or data-level intervention by default; byte patches only outside covered regions or with coverage explicitly defeated | Intervene in the unpacked stage; record dump hash as the patch target's parent |
| Verification surface | Gate + downstream features (save/load, second feature past the gate, restart) | Gate + reconnect, expiry, clock-change, offline-grace paths | Gate + restart + self-check path exercised under the intervention | Gate + restart from the packed original through the documented procedure |
| Record per decision point | VA/RVA/file-offset triple, original bytes, consumed inputs, failure destination (body's format) | Same, plus message offsets in the captured payload that carry the verdict | Same, plus coverage interval containing the point, or "uncovered" with evidence | Same, plus stage (packed stub vs unpacked image) for every point |

Two environment entries deserve emphasis because they decide session shape. First, **the integrity-coverage map is a prerequisite, not a discovery**: before any patch candidate is ranked, the analyst knows whether the candidate bytes sit inside a self-hashed region, because that single fact reverses the patch-versus-hook ranking (the body's worked example chooses a hook for exactly this reason). Second, **downstream readers are part of prerequisites**: a license value consumed only at the gate is a patch candidate; the same value consumed by save-file checksums or RNG seeding is a data problem, and the inventory must say which case holds before intervention selection begins.

Lab hygiene follows the RE skill: interventions happen on copies in a disposable VM, every intervention is recorded as a procedure (body step 5) that can be re-applied to a fresh copy by script, and the sample hash in the record is the hash of the file the procedure was derived from. A patch described only as "changed the JE at the license check" without offsets, original bytes, and hash is not a result; it is a rumour.

## Reference repositories — how to read them

**`reverse-engineering` (this pack) — the method underneath.** Read it for the hand-off contract this skill consumes: hash-first identity card, VA/RVA/file-offset triples, protection notes that separate *observed* from *bypassed*. The cracking-specific reading habit: consume the RE notes' confidence marks. A decision point marked "inferred" is a tracing task before it is a patch task; only "observed" points (dynamic trace saw the comparison consume the input) enter intervention ranking.

**x64dbg / Ghidra scripting references — breakpoint and patch automation.** Read for the repeatability mechanics only: conditional and logging breakpoints (to enumerate *every* reader of a consumed input, per the body's time-bomb warning), and scripted byte patching so the intervention procedure (offset, original bytes, new bytes, reason) replays on a fresh copy. The extraction target is a breakpoint/patch script file under version control in the lab directory; a manual debugger session with no exported script is a scouting session, not evidence. Distrust any scripting example that patches without first verifying the original bytes match expectations — a patch script that does not assert the original bytes will happily corrupt the next build.

**Target-vendor documentation for the protection family.** License SDKs publish integration docs describing their own checks (the body's reference note), and those docs are read for the *documented* check surface: which inputs the SDK consumes (file, registry, hardware binding, time), where the verdict is delivered to the host program, and what the documented failure behaviour is. This is a map of where to look, written by the vendor: verify every documented claim against the binary (the binary is the authority), but use the doc's input inventory as the checklist for the body's step 3 input mapping. Where the binary checks more than the doc describes — extra integrity regions, secondary time readers — the undocumented surface is the finding, and it goes in the record as such.

## Implementation / analysis playbook

1. **Classify before touching (body step 1).** From the RE identity card and vendor docs, name the protection class: offline license, online license, trial/time-based, integrity self-hash, packer/obfuscator layer, hardware binding, or a named combination. Write the classification with its evidence (which inputs the gate consumes, which regions are covered). Misclassification invalidates every later step; if the class is ambiguous, trace one decision point to disambiguate before ranking interventions.
2. **Trace from the visible failure backward (body step 2).** Start at the user-visible failure string/behaviour ("invalid license", exit, feature lock) and walk callers → comparison → data source. Every decision point gets the body's record format: file offset, VA, RVA, original bytes, consumed inputs, failure destination. Strings locate the neighbourhood; the comparison is the decision point.
3. **Enumerate all decision points and all readers.** Time/trial values, license values, and integrity hashes are re-read at save/load/print/restart (body's pitfall). For each consumed input, list every read site found by x-ref and by conditional-breakpoint logging across a full feature exercise (gate pass, save, load, restart). The enumeration is complete when a fresh feature exercise produces no new read sites.
4. **Map the integrity coverage.** Locate self-hash computation sites, their covered intervals, the stored expected values, and the failure action. Record the coverage intervals explicitly (the middle column of the body's worked example). Any patch candidate inside a covered interval is reclassified: hook, forged input, or coverage-defeat — in that preference order — unless the coverage itself is the named target of the session.
5. **Map downstream consumption of the gated value.** Follow the license/trial value past the gate: saved-file checksums, seeded RNG, feature flags, plugin loading (the body's example fails to "unload plugins, exit(1)" — that kind of downstream action is what this step inventories). A value consumed downstream converts the intervention from "flip the gate" to "supply a value the downstream accepts" (body pitfall: patch ≠ crack).
6. **Rank interventions by blast radius (body step 4) and write the ranking down.** Patch (smallest, brittle, integrity-visible), hook (reversible, session-bound), data replay/forged input (best when the algorithm is understood), reimplementation (only when fully recovered and deterministic). The ranking record names the rejected options and the reason each lost — coverage, downstream consumption, server signing, rebuild brittleness — so the next analyst does not re-derive a settled decision.
7. **Express the chosen intervention as a procedure (body step 5).** Byte offset, original bytes, new bytes, semantic reason — or, for hooks, the exact function/register/site plus the Frida/debugger script file. The procedure asserts original bytes before writing (for patches) and asserts the target build hash before applying (for all vectors).
8. **Apply to a fresh copy and exercise downstream flows.** Gate pass is not success. Exercise save/load, restart, the second feature past the gate, and the integrity self-check path (body's Verify). Record each exercised flow and its result; a downstream failure sends the work back to step 5 or 6, not to more patching.
9. **Handle online checks as protocols (body pitfall 3).** If the verdict is server-signed, the local work is protocol RE: message map at the send/recv wrappers, verdict-carrying offsets in captured payloads, signature verification site. A local conditional flip is recorded as non-surviving until a reconnect/expiry test proves otherwise.
10. **Close with the reproducible record.** Fresh-copy hash, intervention procedure, coverage consequences, downstream exercise results, and the named-blast-radius table from step 6. The record must let another analyst reproduce the result from notes alone (body's Verify) — including reproducing the *failure* of the rejected interventions where that was observed.

## Worked example 1 — offline license with integrity coverage: hook over patch

Extends the body's decision-point record into a complete ranked decision. Sample facts (illustrative addresses in the body's format): `license_gate` at fileoff `0x2A40`, VA `0x140002A40`, bytes `75 0C` (`jne fail_path`), reads `HKCU\Software\Vendor\License` and a volume-serial HWID, fails to `0x140002B10`. Enumeration (playbook step 3) found a second reader of the license string at save time; coverage mapping (step 4) found a self-hash at `0x140001900` covering the page containing `0x140002A40`.

```
decision: license_gate_read1   fileoff 0x2A40  rva 0x2A40  bytes 75 0C
  inputs: HKCU\Software\Vendor\License (REG_SZ), HWID=volume serial
  fails to: 0x140002B10 (unload plugins, exit(1))
decision: license_gate_read2 (save path)  <save-site x-ref, same inputs>
  downstream: saved-file checksum seeded from license string  -> gate flip insufficient
coverage: self-hash @0x140001900 covers [0x140002000,0x140003000) -> patch at 0x2A40 trips it
ranking:
  patch      REJECTED  covered bytes + downstream checksum consumption
  hook       CHOSEN   comparison-result register at 0x140002A52, loader script frida-instrumentation
  forged in  VIABLE   valid-shaped REG_SZ accepted, but read2 checksum must also accept it
  reimplement DEFERRED algorithm not fully recovered (HWID mixing) — needs protocol-grade RE pass
verification: gate pass, save, load, restart, checksum-valid save reopened, integrity path silent
```

The teaching shape, per the body: the bytes were never the hard part. Coverage (step 4) killed the patch, downstream consumption (step 5) demoted forged input to viable-but-costly, and the hook won on blast radius. A record that shows only "patched 0x2A40, works" omits the two facts that decide whether the result survives contact with the next session.

## Worked example 2 — time-trial re-check: enumerate readers before intervening

A trial gate that checks the clock once at startup is the body's canonical trap ("a trial timer verified once at startup is also verified at save/load/print"). Worked shape: startup gate at RVA `0x51C0` compares a stored trial-start timestamp against the system clock and branches to a nag/lock path. The naive intervention flips that branch; the session then fails at save, because the save path re-reads the timestamp at RVA `0x7A30` and recomputes elapsed days. Correct playbook execution:

1. Classify: trial/time-based, offline (no server round-trip observed in the RE trace; connectivity state recorded).
2. Trace from the visible lock backward to the comparison at `0x51C0`; record the triple and bytes.
3. Enumerate readers with a logging breakpoint on the timestamp-read helper across a full exercise (startup → save → load → restart): read sites at `0x51C0` (startup), `0x7A30` (save), `0x7A30` again via a shared helper at load, plus a third reader in the export/print path found only when that feature is exercised. The enumeration is the deliverable; stopping after the first reader is the failure mode.
4. Map inputs: timestamp file + system clock. Note the clock is read at each site (no cached verdict), so freezing a *value* cannot work; the intervention must cover the comparison or the clock source.
5. Rank: patching three sites is brittle and coverage-dependent; hooking the shared comparison helper (one site, all readers) or the clock-read wrapper wins on blast radius. Chosen: hook the shared helper's return/comparison result, script saved under the Frida/debugger rules.
6. Verify: startup past gate, save, load, restart, export — all flows, because each exercises a distinct reader. Restart matters doubly: it is the flow most likely to re-run the integrity/startup path against a mutated timestamp file.

Record format mirrors example 1: every reader site listed with its triple, the shared-helper decision named, and the exercised flows checked off. The generalisable lesson is the body's pitfall restated as procedure: *trace all readers, not the first* — and the verification harness below makes "all" checkable by requiring the exercised-flow list to name the features that reach each reader.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Patch applies cleanly, program exits seconds later with a tamper/integrity message | Bytes sit inside a self-hash coverage interval (body's middle column) | Map coverage (playbook step 4); switch to hook/forged-input, or make coverage-defeat the named task with its consequence recorded |
| Gate passes, then save/load corrupts data or fails checksum | Downstream consumption of the gated value (file checksum, RNG seed) | Follow the value past the gate (step 5); supply an accepted value or intervene at the consumption site, not only the gate |
| Intervention works until restart, then fails | A re-check reader (startup/integrity path) was not enumerated | Re-run the reader enumeration across a restart-inclusive exercise (steps 3, 8); cover every reader or the shared helper |
| Flipping the comparison has no effect on the online build | Server-signed verdict: there is no surviving local boolean (body pitfall) | Stop patching; do protocol RE on the request/response (step 9) and record the verdict-carrying offsets |
| Hook works in the debugger session, gone next run | Hook vector is session-bound by design | That is the hook row of blast radius, not a bug: persist via the chosen durable intervention (patch procedure or loader script) and record which was chosen |
| Patch procedure corrupts the next build | Original bytes not asserted; offsets carried across builds | Add the original-bytes assertion and build-hash gate to the procedure (step 7); re-derive offsets per build via RE/`rea-integration` patterns |
| Trial appears extended but features still locked | Only the startup reader was covered; print/export reader still locks | Enumerate readers per feature (example 2); the verification flow list must name each feature that reaches a reader |
| Forged license string accepted at gate, rejected later | HWID mixing or checksum in the string format not reproduced | Recover the full acceptance algorithm (steps 2–3 input mapping, including HWID sources) before forging; partial formats fail downstream |
| Integrity check passes but a delayed self-destruct/correction triggers | Self-hash failure action is deferred (delay, corrupt-on-save) rather than immediate exit | Exercise delayed paths in verification (save, restart, timed flows); record the failure action from RE notes, not from the first symptom |
| "Invalid license" string xref leads to dead code | Visible failure string is shown by a generic error path, not the decision site | Trace callers backward from the failure *behaviour* (exit/plugin unload), not from the string (body step 2) |

## Verification harness / checklist

- [ ] Protection classified with evidence (inputs consumed named) before any intervention was ranked.
- [ ] Every decision point recorded as fileoff/VA/RVA triple with original bytes and failure destination; every consumed input's readers enumerated across a full feature exercise.
- [ ] Integrity coverage intervals mapped; each patch candidate marked covered/uncovered with evidence.
- [ ] Downstream consumption of the gated value inventoried (checksums, seeds, feature flags).
- [ ] Intervention ranking written with rejected options and reasons (blast radius per body step 4).
- [ ] Intervention expressed as a procedure (bytes + reason, or hook site + script file) that asserts original bytes / build hash before applying.
- [ ] Applied to a fresh copy (hash recorded) and reproduced from notes alone.
- [ ] Downstream flows exercised: gate pass, save, load, restart, second feature past the gate, integrity path — each named with its result.
- [ ] Online verdicts treated as protocol: verdict offsets in captured payloads recorded; local-flip non-survival stated or disproven by a reconnect test.
- [ ] Layered protections enumerated before editing: license + integrity + unpacking each accounted for, in the order they watch each other.

## Limits and failure modes

- **Signed online verdicts bound local work.** When the server signs the verdict and the binary verifies the signature, there is no local conditional whose flip survives; the achievable results are protocol understanding, replay within the protocol's own freshness rules, or a recorded negative result. Claiming a local crack against a signed verdict without a reconnect/expiry test is the body's "worked yesterday" in network form.
- **Coverage makes patches perishable.** A patch inside a self-hashed region is not merely brittle across builds; it is *detected* by design. The honest alternatives are hooks, forged inputs, or defeating coverage as its own named task — each with a different blast radius that the record must state.
- **Downstream seeding converts gate flips into data corruption.** When license/trial data seeds checksums or RNG, flipping the gate produces a program that runs today and corrupts tomorrow (body pitfall). Verification must exercise the downstream flows, or the corruption ships as a success.
- **Re-checks are the norm, not the exception.** Timers, license strings, and hashes are re-read at save/load/print/restart. Any intervention covering only the first reader is incomplete by construction.
- **Algorithm recovery is the expensive honest path.** Keygen-equivalent reimplementation (body step 4) is only available when the algorithm is fully recovered and deterministic; partial recovery yields forged inputs that fail at the mixing step (HWID, checksum) — which is still progress, but must be recorded as partial.
- **Layering order matters.** Packer stubs, integrity watchers, and gates watch each other; intervening at the wrong layer produces symptoms (exits, corruption) attributed to the wrong cause. Enumerate all layers before editing any (body pitfall 1).

## Combine matrix

| Combine with | When | What crosses the boundary |
|---|---|---|
| `reverse-engineering` | Always prerequisite: triage, static map, dynamic confirmation, protection notes | Cracking consumes the hand-off artifact; its decision-point records extend the RE protection notes |
| `frida-instrumentation` | Runtime hook intervention chosen on blast-radius ranking | Census + hook scripts at comparison sites; structured logs confirm the hook covers every reader |
| `auto-assembler` | Lab-side live patching experiments or CE-side verification of a decision point | AOB patterns for the decision site; CE confirms bytes before a durable patch procedure is written |
| `rea-integration` | A defeated check becomes a stable pipeline hook | Decision-point triples converted to pattern records so the intervention survives rebuilds |
| `il2cpp-decrypt-gc` (pack skill) | Checks consume encrypted-pointer/game-state values rather than plain fields | Algorithm recovery replaces plain input mapping for those inputs |

## Expansion: the decision record as a reusable template

The body's worked example shows one decision record; sessions need the template in full, because the fields amateurs skip (coverage, downstream consumption, rejected interventions) are exactly the fields that decide whether a result survives. Copy this template per decision point; a record with an empty coverage or downstream field is explicitly marked `unknown — tracing task`, never left blank to imply "none":

```
decision: <name>                     build sha256: <hash>  class: <protection class>
site:      fileoff 0x<…>  va 0x<…>  rva 0x<…>
bytes:     <original bytes, hex>    ; <disassembly of the decisive instruction(s)>
reads:     <every consumed input with source: file path / registry key / HWID source / clock / server field>
readers:   <ALL read sites of each consumed input, with triples; how enumerated: xrefs + logging bp over <flows exercised>>
fails to:  <destination behaviour: exit / feature lock / plugin unload / corrupt-on-save / delayed>
coverage:  <integrity region containing the site, or "uncovered" + evidence; hash site address>
downstream:<consumption of the gated value past the gate: checksum / RNG seed / flags / none found + flows exercised>
intervention chosen: <patch | hook | forged input | reimplement>  procedure/script: <path>
rejected:  <option>: <reason>  ·  <option>: <reason>     (blast-radius ranking, body step 4)
verify:    <flows exercised after intervention, each pass/fail; fresh-copy reproduction: yes/no + hash>
```

Two fields carry most of the template's value. `readers` must state *how enumerated* (xrefs across the project plus a logging breakpoint exercised through named flows) — "found one reader" is a statement about the search, not about the binary, and the body's time-bomb pitfall is precisely an enumeration that stopped at one. `coverage` must name the interval or prove its absence; the body's example chooses a hook over a patch solely on this field, and a record without it forces the next analyst to redo the coverage map before trusting any patch. Keep rejected options with reasons: six months later, the ranking is the institutional memory that stops a fresh session from re-attempting the covered patch because "the bytes look easy."

## Expansion: patch procedure with original-byte assertion

Body step 5 requires offset + original bytes + new bytes + reason. Executable form — a small Python applier that refuses to write unless the build hash and the original bytes match expectations exactly. It implements no protection logic; it makes the recorded procedure safe to replay on a fresh copy and impossible to replay silently against the wrong build.

```python
#!/usr/bin/env python3
"""Apply a recorded byte patch procedure. Fails closed on any mismatch."""
import hashlib, sys
from pathlib import Path

# Procedure record (body step 5): offset, original bytes, new bytes, reason.
PATCHES = [
    # fileoff, original, new, reason
    (0x2A40, bytes.fromhex("75 0C".replace(" ", "")), bytes.fromhex("90 90"),
     "license_gate jne->nop; REJECTED in session record (coverage) -- example shape only"),
]
EXPECTED_SHA256 = "<fill from session record: sha256 of the fresh copy to be patched>"

def main():
    target = Path(sys.argv[1]); data = bytearray(target.read_bytes())
    digest = hashlib.sha256(data).hexdigest()
    if EXPECTED_SHA256 != "<fill from session record: sha256 of the fresh copy to be patched>" \
            and digest != EXPECTED_SHA256:
        print(f"RESULT: REFUSED build hash mismatch ({digest} != {EXPECTED_SHA256})"); return 2
    for off, orig, new, _reason in PATCHES:
        if bytes(data[off:off+len(orig)]) != orig:
            print(f"RESULT: REFUSED original-bytes mismatch at 0x{off:X}"); return 2
    for off, _orig, new, _reason in PATCHES:
        data[off:off+len(new)] = new
    target.write_bytes(data)
    print(f"RESULT: patched {target}; new sha256 {hashlib.sha256(data).hexdigest()}")
    print("VERIFICATION STILL REQUIRED: downstream flows (save/load/restart/integrity) per session record")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
```

Notes on the shape: the hash gate runs before any byte comparison, so a procedure derived for build A can never half-apply to build B; the original-bytes assertion makes re-running the applier on an already-patched file a loud refusal instead of a silent double-patch; and the success line prints the new hash because the patched file is a *derived artifact* (RE discipline) whose hash belongs in the verification record next to the flows exercised. If a session's ranking chose a hook instead, this applier is not written at all — the hook script under `frida-instrumentation` rules is the procedure, with the same assert-before-apply discipline expressed as script + expected-base/RVA checks.

## Expansion: online verdicts — recording a negative result properly

When step 9 protocol RE concludes the verdict is server-signed (signature verification site located; a flipped local branch survives until reconnect/expiry and then the server re-asserts lockout), the session deliverable is a *negative-result record*, and it must be as concrete as a successful crack record, or the next analyst re-attempts the flip because no record says it was tried:

```
protocol: license_check_v2   verdict field: <offset in captured response>  signed: yes (verify site RVA 0x…)
local flip tried: RVA 0x… jne->nop   result: gate passed offline; lockout re-asserted at reconnect (flow: handshake #2)
freshness: nonce+timestamp both in signed envelope; replay of captured response rejected (stale nonce) — tested <date>
conclusion: no local intervention survives; achievable surface = protocol understanding (message map appended)
exercised: offline pass, reconnect relock, clock-change still relocks, expired-response replay rejected
```

The exercised-flows list is the evidence: each line is a test the flip failed, named so the conclusion "no local intervention survives" rests on enumerated attempts rather than on a classification guess. This is the body's "online checks are protocols" pitfall converted into record form — the protocol map (send/recv wrappers, verdict offsets, verification site from `reverse-engineering` step 11) is the hand-off, and the negative record is what prevents the next session from spending its first week rediscovering that a boolean flip does not survive contact with a signed verdict.
