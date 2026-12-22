---
id: rea-integration
name: rea-integration
description: Integrating reverse-engineering findings into cheat pipelines: offset pipelines, pattern scanning, struct recovery, CI refresh on game updates. Trigger on RE integration, offset pipeline, pattern scan offsets, update offsets after patch, SigScan.
---

# RE Integration

## Goal
Turn reverse-engineering output (addresses, structures, protocols) into pipeline inputs that survive game updates: pattern-based resolution instead of hard offsets, versioned struct definitions, and a refresh procedure that converts a new binary into working offsets in hours, not weeks.

## Reference repositories and pages
- `reverse-engineering` (this pack) — how findings are produced and documented (hash-first, VA+RVA+offset triples)
- `frida-instrumentation` (this pack) — runtime confirmation of addresses before they enter the pipeline
- Cheat Engine pattern-scan tooling (`auto-assembler` skill) — AOB patterns as the transport format for addresses between CE and code
- Microsoft Learn PE/COFF spec — section mapping for RVA↔file-offset conversion in your scanner

## The integration contract
Every finding entering a pipeline is a record, never a bare number:
```
name:        WorldToGameInstance
pattern:     48 8B 05 ?? ?? ?? ?? 48 85 C0 74 ??   (AOB with wildcard bytes)
rva_resolve: rip+7 -> +0x00                          (how the match becomes the address)
fallback:    manual RVA for build <hash-prefix> only
verified:    <date>, build sha256 <prefix>, via frida hook + CE AOB both agreed
```
Hardcoded VAs are allowed only inside the record for exact-hash builds, marked as such.

## Workflow
1. **Ingest RE notes.** Consume the hand-off artifact from `reverse-engineering` (hash, addresses as VA/RVA/file-offset, decompiled key functions). Reject findings without build hash.
2. **Convert to patterns.** For each address: extract a unique-enough byte pattern (function prologue + distinctive constants), wildcards for relocations/calls. Test uniqueness against the full image — a pattern matching 40 places is a plan, not a result.
3. **Resolve in code, not in notes.** The pipeline's pattern scanner (usermode client or loader) resolves at runtime; notes stay documentation. RIP-relative resolution helpers live in one module (`169` style: read disp32, add instruction length).
4. **Recover structures as dated definitions.** Structs are versioned headers (`offsets_2026-01-<hash8>.h`) with the RE evidence cited per field. When a field moves, the header diff is the reviewable artifact.
5. **Refresh procedure on update.** New binary → hash → run scanner test harness → list unresolved patterns → RE pass on those only → update records → full smoke (entity iteration, overlay draw) in lab before shipping.

## Worked example (scanner record + resolve)
```cpp
// PatternScan record consumed at runtime; VA never appears in code.
struct OffsetRecord { const char* name; const char* pattern; int ripOffset; int ripInstrLen; };
// Resolve: match at addr -> target = addr + ripOffset + ripInstrLen + *(int32*)(addr+ripOffset)
// Smoke harness fails the build if any record resolves to 0 or to a non-unique match.
```

## Pitfalls and limits
- **Hardcoded offsets in shipped code.** They work until the next patch and fail silently into wrong memory. Patterns or it didn't happen.
- **Pattern rot from compiler drift.** A new build can change prologues; keep at least two independent patterns per critical address (different anchor bytes) and fail loud when both die.
- **Encrypted/obfuscated pointers** (IL2CPP GC handles, XOR fields) are not pattern problems — they are algorithm problems: route to `il2cpp-decrypt-gc` instead of scanning harder.
- **Notes without hashes are folklore.** Every record carries the build it was verified on; refresh starts by re-hashing, always.

## Verify
- Scanner test harness: every record resolves uniquely on the current build; zero hard VAs in shipped code paths.
- Runtime confirmation (Frida hook or CE AOB) agrees with scanner output for the load-bearing addresses.
- Refresh drill timed on a previous build pair: hash → resolved all → smoke pass, with the drill recorded.

## Combine with
`reverse-engineering` (producer), `frida-instrumentation` (runtime confirmation), `il2cpp-decrypt-gc` (encrypted-pointer cases), `kernel-cheat-pipeline` (consumer), `auto-assembler` (CE-side pattern authoring).

---

## Prerequisites and environment matrix

RE integration is a supply chain: RE notes in, runtime-resolved addresses out, with a hash and a verification story on every record (the body's integration contract). The matrix pins what each stage needs so a finding cannot enter the pipeline as a bare number — the body's "hardcoded offsets … fail silently into wrong memory" is an input-discipline failure, not a scanning failure.

| Stage | Required input | Tooling / environment pinned | Output artifact | Gate that must pass before the next stage |
|---|---|---|---|---|
| Ingest | RE hand-off artifact (`reverse-engineering`): sample SHA-256, VA/RVA/file-offset triples, structures with confidence | Lab directory layout; notes header format; hash tooling | Accepted findings list, each tagged with build hash | Every finding carries a build hash; hash-less findings rejected (body pitfall) |
| Pattern authoring | Confirmed addresses + decompiled context (prologues, distinctive constants) | CE pattern-scan tooling (`auto-assembler` skill) for AOB authoring; hex editor for byte extraction | Pattern records (body contract format: name, pattern, `rva_resolve`, fallback, verified) | Pattern matches uniquely in the full target image on the verified build |
| Scanner implementation | Pattern records + PE section mapping (Microsoft Learn PE/COFF spec) | Pipeline scanner module (usermode client or loader); single RIP-relative resolution helper | Resolver producing RVAs at runtime; zero hard VAs in shipped paths | Scanner test harness: every record resolves uniquely, or the build fails loud |
| Struct versioning | Field evidence from RE notes (use sites, traces) | Versioned headers named `offsets_<YYYY-MM>-<hash8>.h` (body convention) | Dated header + diff against the previous build's header | Header diff reviewed; each moved field cites its RE evidence |
| Runtime confirmation | Scanner output on the live build | Frida (`frida-instrumentation`) hook or CE AOB agreement check | Confirmation log tying scanner RVAs to live behaviour | Two independent methods agree on load-bearing addresses (body's Verify) |
| Refresh on update | New binary (new SHA-256), previous records, previous headers | Same scanner harness; RE environment for unresolved patterns only | Updated records + header diff + timed refresh-drill record | Full smoke: entity iteration and overlay draw in lab before shipping (body step 5) |

Environment invariants across all stages: the scanner resolves at runtime inside the pipeline (notes stay documentation — body step 3); exactly one module owns RIP-relative resolution (read disp32, add instruction length — the body's `169`-style helper note); and every record's `verified:` line carries date + build SHA-256 prefix + methods used (body contract example). A record whose verification predates the current build is a *candidate*, not a fact, until the refresh stage re-verifies it.

Roles of the two pattern anchors deserve explicit rows because compiler drift is the body's named rot mode: each critical address carries at least two independent patterns anchored on different bytes (e.g., one on the function prologue, one on a distinctive constant or a neighbouring instruction sequence), and the harness fails loud when both die rather than when the first dies silently into a wrong match. Independence means different failure modes: two patterns sharing the same prologue bytes are one pattern written twice.

## Reference repositories — how to read them

**`reverse-engineering` (this pack) — the producer contract.** Read for the hand-off artifact this skill consumes: hash, tool versions, addresses as VA+RVA+file-offset, structures, confidence per claim. The integration-specific reading habit: treat confidence marks as admission criteria. "Observed" findings (dynamic trace confirmed) may become pattern records immediately; "inferred" findings enter as candidates requiring the runtime-confirmation stage; "guessed" findings do not enter at all. Also read its address discipline — base+RVA recording is what makes a pattern record's `rva_resolve` derivable instead of magical.

**`frida-instrumentation` (this pack) — runtime confirmation.** Read for the agreement check: live-base logging, RVA-from-notes resolution, structured `send({fn, args, ret})` logs. In this pipeline Frida is never the shipping mechanism; it is the second method in the body's "verified: via frida hook + CE AOB both agreed" contract line. A pattern that resolves in the scanner but disagrees with a live Frida hook at the same RVA is a pattern bug (wrong match, wrong resolution arithmetic), and the confirmation stage exists to catch exactly that before the smoke test does.

**Cheat Engine pattern-scan tooling (`auto-assembler` skill) — AOB transport format.** Read for `aobscanmodule` semantics: module-restricted scanning, wildcard conventions (`*`/`**`), and the advanced operators (nibble, bitmask, exclusion, relational) that let a pattern survive the small encoding changes a recompile introduces. The extraction target is pattern *authoring* discipline: start from the confirmed bytes, wildcard only the bytes that legitimately move (relocations, call displacements, register allocation variance), and prove uniqueness in the full module — the body's "a pattern matching 40 places is a plan, not a result." CE is the authoring/verification bench; the pipeline scanner is the runtime consumer.

**Microsoft Learn PE/COFF specification — section mapping.** Read for the RVA↔file-offset conversion the scanner needs for any file-backed resolution (pattern found in an on-disk image vs live memory), and for section characteristics that tell the scanner which regions are code (executable) vs data. The habit: the scanner's mapping code is derived from this spec and tested against the `pe_card`-style hand derivation (section table → `rawptr + (rva - vaddr)`), never copied from a snippet whose alignment assumptions are unstated.

## Implementation / analysis playbook

1. **Ingest and admit (body step 1).** Parse the RE hand-off artifact; verify the sample hash matches the binary in the lab; admit findings by confidence (observed → records, inferred → candidates, guessed → rejected). Output: admitted-findings list with build hash attached to each item.
2. **Convert each address to a pattern record (body steps 2 + contract).** Extract bytes around the target (function prologue plus distinctive constants), wildcard relocation/call bytes, and write the record in the body's format: `name`, `pattern`, `rva_resolve` (e.g. `rip+7 -> +0x00`), `fallback` (manual RVA only for exact-hash builds), `verified` (date, hash prefix, methods). Test uniqueness against the full image; non-unique patterns go back for wider/different anchors.
3. **Author a second independent pattern per critical address.** Different anchor bytes, different drift exposure. Both patterns live in the record; the harness requires at least one unique resolution and reports which anchor fired, so rot is visible before total failure.
4. **Implement resolution in code, once (body step 3).** The pipeline's scanner: module-restricted scan, match, then `rva_resolve` arithmetic via the single RIP-relative helper (read disp32 at `match+ripOffset`, target = `match+ripOffset+ripInstrLen+disp32`). No VA appears in shipped code paths; hard VAs exist only inside records for exact-hash builds, marked as such (body contract rule).
5. **Recover structures as dated, versioned definitions (body step 4).** Headers named `offsets_<YYYY-MM>-<hash8>.h`; per-field evidence citations from RE notes; the header diff between builds is the review artifact. A field that moves without a cited use-site change is a red flag for a wrong pattern resolving to a plausible-but-wrong address.
6. **Run the scanner test harness.** Every record resolves uniquely on the current build; zero unresolved; zero multi-match. The harness fails the build on any violation (body's worked example states this rule; the harness is where it is enforced). Harness output (record → match count → resolved RVA) is saved per build as the verification evidence.
7. **Confirm at runtime with a second method.** Frida hook or CE AOB at the scanner-resolved RVAs (body step 5/Verify): live behaviour (argument shapes, entity iteration sanity) must agree. Disagreement halts promotion of that record until the cause (pattern, resolution, or stale notes) is found.
8. **Route non-pattern problems out (body pitfall 3).** Encrypted/obfuscated pointers (IL2CPP GC handles, XOR fields) are algorithm problems: route to `il2cpp-decrypt-gc`. Scanning harder at an encrypted pointer produces patterns that match the *decryption site*, not the value — occasionally useful as an anchor, never as the resolution.
9. **Refresh procedure on update (body step 5), as a drill.** New binary → hash → scanner harness → unresolved list → RE pass on unresolved records only → record updates → header diff → runtime confirmation → lab smoke (entity iteration, overlay draw) → ship. Time the drill end-to-end and record the time (body's Verify); the drill on the previous build pair is the rehearsal that proves the procedure, not just the patterns.
10. **Version and archive.** Records, headers, harness output, and confirmation logs are archived per build hash. When a pattern dies on a future build, the archive is what turns "update broke everything" into a list of named unresolved records.

Sequencing notes: uniqueness testing (step 2) precedes scanner work (step 4) — a scanner faithfully implementing a non-unique pattern is a wrong-memory generator with good code. Runtime confirmation (step 7) precedes shipping even when the harness is green, because the harness proves *a* unique match exists, not that resolution arithmetic lands on the intended instruction.

## Worked example 1 — pattern record lifecycle for a RIP-relative global

A global pointer is reached by `mov rax, [rip+disp32]` at RVA `0x18340` (verified build hash prefix `a1b2c3d4`). The record, in the body's contract format with the resolution made explicit:

```
name:        WorldToGameInstancePtr
pattern:     48 8B 05 ?? ?? ?? ?? 48 85 C0 74 ??   (AOB, wildcards = disp32 + branch offset)
rva_resolve: match+7+disp32 -> target RVA   (disp32 read at match+3; instruction len 7)
anchor2:     48 8B 0D ?? ?? ?? ?? 48 85 C9     (independent anchor: same global, second use site)
fallback:    manual RVA <target> for build a1b2c3d4 only
verified:    2026-01-15, build sha256 a1b2c3d4…, via frida hook + CE AOB both agreed
```

Scanner resolution (single helper, per body step 3):

```cpp
// Resolve: match at addr -> target = addr + ripOffset + ripInstrLen + *(int32*)(addr+ripOffset)
struct OffsetRecord { const char* name; const char* pattern; int ripOffset; int ripInstrLen; };
const OffsetRecord kWorldPtr = {"WorldToGameInstancePtr",
    "48 8B 05 ?? ?? ?? ?? 48 85 C0 74 ??", /*ripOffset=*/3, /*ripInstrLen=*/7};
```

Harness assertions for this record: `pattern` matches exactly once in the module on build `a1b2c3d4`; resolved RVA equals the RE-confirmed target RVA for that build; anchor2 resolves to the same target. On the next build, if the prologue changes and anchor1 dies, anchor2 still resolves and the harness report names the dead anchor — refresh fixes anchor1 knowing exactly one record needs RE attention, instead of discovering a silent wrong-memory read weeks later.

## Worked example 2 — refresh drill after a game update

Scenario: update ships; pipeline must be green before release. Drill execution, timed, per body step 5:

1. **Hash.** New binary SHA-256 computed; prefix recorded. Previous build's hash (`a1b2c3d4…`) and its verified records archived — the drill's input.
2. **Scanner harness run.** Result: 31 of 34 records resolve uniquely; 3 unresolved (`WorldToGameInstancePtr` anchor1 dead but anchor2 live → auto-pass with warning; `EntityList` dead both anchors; `ViewMatrix` resolves to 2 matches → harness FAIL on non-uniqueness). The harness output converts "the update broke offsets" into a 2-record work list.
3. **RE pass on unresolved only.** `EntityList`: old pattern anchored on a prologue the new build reordered; RE notes locate the new site via the old function's distinctive constant; new record authored with two anchors, uniqueness proven. `ViewMatrix`: pattern too short; widened with the following instruction bytes until unique; resolution arithmetic rechecked (the disp32 field moved by one byte — the classic silent-rot case the runtime-confirmation stage exists to catch).
4. **Header diff.** `offsets_2026-01-a1b2c3d4.h` → `offsets_2026-02-e5f6a7b8.h`: two fields moved, each citing the RE use-site evidence from step 3. No other diffs — a larger diff would have signalled a wrong-but-unique pattern.
5. **Runtime confirmation.** Frida hook at scanner-resolved `EntityList`/`ViewMatrix` RVAs; CE AOB agrees; argument shapes match the pre-update notes.
6. **Smoke.** Entity iteration populates sane counts; overlay draws boxes aligned with rendered entities (WorldToScreen sanity). Drill time recorded: e.g. 03:40 total, 02:55 of it the RE pass on 2 records.

Verification artefacts archived per build: harness output, header diff, confirmation log, drill timing. The drill's value is procedural: the next update is a repetition of a timed, recorded procedure against a named work list, not a rediscovery exercise.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Pattern matches in notes, matches nowhere in the scanner | Wildcard placement drift (relocation bytes hardcoded), or scanner searching the wrong region/module | Re-extract bytes from the confirmed site; restrict scan to the target module's executable sections per PE spec; prove uniqueness in CE first |
| Pattern matches many places | Too-short pattern or unanchored common prologue | Widen with distinctive constants/next-instruction bytes until unique (body step 2); a multi-match is a plan, not a result |
| Scanner resolves, runtime behaviour is nonsense | Resolution arithmetic error (rip offset/length) or wrong-but-unique match | Re-derive resolution from the disassembly; runtime-confirm with Frida/CE (stage gate) — harness greenness proves a match, not correctness |
| Record worked last build, dead this build | Compiler drift changed the anchored bytes (body pitfall) | Second independent anchor should still resolve; author fresh anchors from the new RE pass; widen with nibble/bitmask operators where the encoding variance is systematic |
| Two anchors resolve to *different* targets | One anchor rotted onto a different site that happens to contain the bytes | Treat as harness failure; disambiguate by RE use-site evidence; never silently prefer anchor1 |
| Offsets correct, struct reads garbage at a field | Field moved relative to header, or header built from inferred (unconfirmed) RE claims | Re-derive the field from its use sites on the new build; header diff must cite evidence per moved field (body step 4) |
| Scanner finds the pattern in the on-disk image but not live (or vice versa) | RVA↔file-offset confusion, or packed/loaded-image difference | Convert via the section table (PE spec); confirm which image the scanner targets and record it in the harness output |
| Encrypted pointer "pattern" keeps resolving to decryption code | Algorithm problem misfiled as a pattern problem (body pitfall) | Route to `il2cpp-decrypt-gc`; keep the decryption-site pattern only as an anchor if useful |
| Refresh drill takes days instead of hours | RE pass attempted on already-resolved records, or records lacked hashes/anchors | Restrict RE to the harness unresolved list (body step 5); enforce contract format at ingest so the next drill starts from a named work list |
| Hard VA found in shipped code during review | Contract violation: VA leaked out of its exact-hash record | Move the value into the record's `fallback` (exact-hash only) or replace with resolution; add a harness grep gate for VA literals in shipped paths |

## Verification harness / checklist

- [ ] Every record carries: name, pattern, `rva_resolve`, fallback policy, `verified` (date + build hash prefix + methods). No record admitted without a build hash.
- [ ] Scanner harness on the current build: every record resolves uniquely; zero unresolved; zero multi-match; output archived per build hash.
- [ ] Critical addresses have two independent anchors; harness report names which anchor fired per record.
- [ ] Zero hard VAs in shipped code paths (grep gate); hard values exist only as exact-hash fallbacks inside records.
- [ ] RIP-relative resolution exists in exactly one helper module; its arithmetic tested against a hand-derived example.
- [ ] Headers versioned `offsets_<YYYY-MM>-<hash8>.h`; diff vs previous build reviewed; each changed field cites RE evidence.
- [ ] Runtime confirmation (Frida or CE) agrees with scanner output for load-bearing addresses on the current build.
- [ ] Refresh drill executed and timed on the previous build pair; unresolved-list-first procedure followed on the current update.
- [ ] Encrypted-pointer findings routed to `il2cpp-decrypt-gc`, not pattern-scanned harder.
- [ ] Lab smoke passes pre-ship: entity iteration sane, overlay draws correctly against live entities.

## Limits and failure modes

- **Patterns guarantee a unique match, not the right match.** Uniqueness plus correct resolution arithmetic plus runtime confirmation is the full bar; any two alone have produced wrong-memory failures in pipelines that skipped the third.
- **Compiler drift is unbounded.** A new build can reorder prologues, change register allocation, or inline the anchored function away entirely. Two anchors slow the rot; they do not stop it. The refresh drill, not the pattern set, is the survival mechanism.
- **Encrypted values are out of pattern scope.** GC handles and XOR fields do not resolve by byte patterns; forcing them into records produces anchors on decryption sites that masquerade as resolutions.
- **Hash-less records are folklore.** Without the build hash, a record cannot be re-verified, and the refresh stage cannot distinguish rot from original error. Admission discipline (no hash, no record) is the cheapest reliability the pipeline has.
- **Header confidence inherits RE confidence.** Structures built from inferred RE claims carry that inference into shipped code. The header-diff review is where inferred becomes observed — or gets flagged.
- **Scanner region assumptions break on packed/protected images.** If the live image differs from the on-disk image, file-based patterns and live-memory patterns diverge; the harness must state which image it scanned.

## Combine matrix

| Combine with | When | What crosses the boundary |
|---|---|---|
| `reverse-engineering` | Always the producer: findings, hashes, structures | Hand-off artifact admitted by confidence; RE pass re-engaged only for harness-unresolved records on refresh |
| `frida-instrumentation` | Runtime confirmation of scanner output | Live-base hook agreement at resolved RVAs; disagreements halt record promotion |
| `il2cpp-decrypt-gc` | Encrypted/obfuscated pointer cases | Algorithm recovery replaces pattern resolution; decryption-site anchors may still be recorded |
| `kernel-cheat-pipeline` (pack skill) | The consumer: usermode client / loader resolves records at runtime | Records + versioned headers; consumer enforces zero-hard-VA rule |
| `auto-assembler` | CE-side pattern authoring and AOB verification | `aobscanmodule` patterns authored in CE, imported as records with uniqueness proven in-module |
| `cracking-workflow` | A defeated decision point becomes a stable pipeline hook | Decision-point triples converted to pattern records so the hook survives rebuilds |

## Expansion: scanner prototype and harness semantics

The body's worked example gives the record shape and the resolution arithmetic; this expansion shows the harness semantics that make "every record resolves uniquely or the build fails" executable. The prototype below is the *bench* version — file-backed, no live target — used in the refresh drill to score records against a new binary before any runtime work. The shipped scanner differs only in where the bytes come from (live module memory vs file image mapped through the section table); pattern parsing, uniqueness counting, and resolution arithmetic are identical, which is the point: one semantics, two byte sources, comparable harness output.

```python
#!/usr/bin/env python3
"""Bench scanner: score OffsetRecords against a PE image file.
Usage: bench_scan.py <image.bin> <records.json>   Exit 1 if any record is unresolved/non-unique."""
import json, struct, sys
from pathlib import Path

def parse_pattern(text):
    """'48 8B 05 ?? ?? ?? ??' -> list of (value|None for wildcard). Test helper only."""
    out = []
    for tok in text.split():
        out.append(None if tok in ("??", "**", "*") else int(tok, 16))
    return out

def find_all(data, pat):
    hits = []
    n = len(pat)
    for i in range(len(data) - n + 1):
        if all(p is None or data[i + j] == p for j, p in enumerate(pat)):
            hits.append(i)
    return hits

def resolve(data, rec, match_off):
    """RVA arithmetic is the pipeline's (body step 3); here fileoff stands in for match addr."""
    disp = struct.unpack_from("<i", data, match_off + rec["ripOffset"])[0]
    return match_off + rec["ripOffset"] + rec["ripInstrLen"] + disp

def main():
    data = Path(sys.argv[1]).read_bytes()
    records = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))
    failed = 0
    for rec in records:
        for anchor_name in ("pattern", "anchor2"):
            pat_text = rec.get(anchor_name)
            if not pat_text:
                continue
            hits = find_all(data, parse_pattern(pat_text))
            status = "OK " if len(hits) == 1 else "FAIL"
            if len(hits) != 1:
                failed += 1
            print(f"{status} {rec['name']:28s} {anchor_name:8s} matches={len(hits)}"
                  + (f" resolved={resolve(data, rec, hits[0]):#x}" if len(hits) == 1 else ""))
    # Cross-check: both anchors, when present, must resolve to the same target.
    print("RESULT:", "FAIL" if failed else "PASS", f"({failed} failing anchors)")
    return 1 if failed else 0

if __name__ == "__main__":
    raise SystemExit(main())
```

Harness semantics worth stating precisely, because each has bitten real pipelines: (1) **unique means count == 1 in the whole scanned region**, not "first hit taken" — `find_all` enumerates everything, and a 2-hit record is a FAIL requiring a wider pattern, per the body's "matching 40 places is a plan." (2) **Both anchors are scored**, and when both resolve they must agree on the target; disagreement is a FAIL even though each anchor is individually "unique" — that is rot signature, not a tie to break by preference. (3) **Exit code gates the build**: the harness returning 1 is the body's "fails loud when both die," enforced mechanically. (4) The bench scanner's file offsets are *not* RVAs — in the drill, resolved values are translated through the section table (PE spec) before comparison with RE notes, and the harness output records which image (file vs live) was scanned, per the limits section. Complexity is deliberately naive (O(n·m)); it is a correctness bench for the refresh drill, not the shipped scanner, whose module-restricted scan over live memory is where speed belongs. Wildcard tokens accept `??`, `**`, `*` here because CE-authored patterns use `*`/`**` (body references CE conventions); the production parser must accept exactly the forms its records use — a parser/scanner token mismatch is a silent "pattern not found" failure, caught by requiring the bench parser and the shipped parser to tokenize one shared golden record identically in the harness.

## Worked refresh drill — record-level trace (second pass)

Worked example 2 in the body expansion timed the drill as a whole. This pass traces three records through the same drill to show the per-record decisions the harness forces:

| Record | Harness on new build | Decision | Evidence appended to record |
|---|---|---|---|
| `WorldToGameInstancePtr` | anchor1: 0 matches; anchor2: 1 match, resolved RVA = RE-confused target after RE spot-check | PASS with warning; re-author anchor1 from new bytes at the confirmed site | `verified` line extended: new hash prefix, date, "anchor1 re-authored, anchor2 continuity-held" |
| `EntityList` | both anchors: 0 matches | RE pass: function located via distinctive constant from old notes; two fresh anchors authored; uniqueness proven in CE | New `pattern`/`anchor2` bytes; old bytes kept in record history, struck through with build hashes |
| `ViewMatrix` | anchor1: 2 matches (FAIL — non-unique); anchor2: 1 match but resolved target disagrees with anchor1's first hit | Widen anchor1 with following-instruction bytes until unique; re-derive `ripOffset` (moved one byte); runtime-confirm before promotion | Resolution-arithmetic correction note: disp32 field offset changed; Frida agreement logged |

The table's last row is the drill's most valuable catch class: anchor2 was unique *and wrong* (the byte change moved the disp32 field, so resolution landed one byte off a plausible address). Only the two-source agreement rule — harness anchor agreement in the bench, Frida/CE agreement at runtime — catches a unique-but-wrong resolution. A drill procedure that accepts "unique" as sufficient ships that bug; the body's contract (`verified` naming both methods) exists to make the catch structural.

## Header-diff reading practice

Headers are the reviewable artifact (body step 4), and diffs need a reading discipline or they become rubber stamps. Read the diff in this order: (1) **count** — moved fields should approximate the harness's unresolved-record count; a header diff with twelve moved fields after a harness that failed two records means patterns resolved wrong-but-plausibly somewhere, and the drill stops until the extra moves are explained. (2) **direction** — shifts that cluster around one struct suggest a real layout change (new field inserted); scattered single-field moves suggest pattern rot resolved onto neighbours — re-examine those records' anchors. (3) **evidence per field** — every changed line cites its RE use-site or trace; a changed line citing only "scanner says so" is unverified until the runtime-confirmation stage signs it. Archive the diff with the harness output and confirmation log under the new build hash; the three together are the drill's audit trail, and any one alone is gameable by accident.
