---
id: license-patching
name: license-patching
description: Patching license and trial checks in lab-owned binaries: decision-point hunting, patch shapes, integrity interaction, keygen-algorithm analysis, reproducible patch records. Trigger on license patch, patch license check, trial bypass, keygen analysis, crack license.
---

# License Patching

## Goal

Turn a lab-owned or operator-supplied binary whose license or trial gate refuses into a documented, reproducible patch. The deliverable is a patch record — sample SHA-256, VA/RVA/file-offset triple, original bytes, new bytes, patch shape, semantic reason, integrity-coverage consequence, downstream sinks, verification flows — from which a second analyst can re-apply the intervention to a fresh copy of the identical build by script, and can see exactly which builds the record does not apply to. A flipped byte with no record is scouting, not a result.

This skill is the patch-execution half of `cracking-workflow` and sits on `reverse-engineering`: hash-first identity card before any patch hunting, VA/RVA/file-offset triples for every address, observed-versus-inferred confidence marks, decision points traced from failure behaviour rather than from strings, every reader enumerated, coverage mapped before ranking, interventions ranked by blast radius. It adds what those skills leave open: the four patch shapes and their length/register constraints, the integrity self-hash decision procedure, keygen-algorithm recovery with its asymmetric stop, and downstream verification through save/load, restart, and secondary checks. Scope is the lab copy in the disposable VM, under the `reverse-engineering` layout `C:\lab\sample-hash8\` with untouched `original\`, working `work\`, `notes.md`, `exports\`, `traces\`, plus `patches\` (records, appliers, generators), `vectors\` (lab license inputs with expected outcomes), and `derived\` (patched copies named by their own hash8). Every RVA in a record is valid for exactly one SHA-256.

## Reference repositories/tools

Only canonical references carried from the two source skills; no new repository is introduced.

- `reverse-engineering` (this pack) — triage, static map, dynamic confirmation, protection notes, hand-off artifact. Patch work consumes its identity card; it never starts on an unmodelled binary.
- `cracking-workflow` (this pack) — protection classification, decision-point records, reader enumeration, coverage mapping, blast-radius ranking, negative-result records for signed online verdicts.
- Ghidra (NSA) — decompiler and headless analysis; `analyzeHeadless` scripting re-derives decision-point addresses reproducibly on a fresh copy.
- x64dbg — dynamic debugging on Windows; conditional and logging breakpoints enumerate every reader of a license value and confirm which static candidates the running program executes.
- Microsoft Learn PE specification — section-table semantics behind every RVA-to-file-offset conversion, derived from the sample in hand, never from assumed alignment.
- Detect It Easy, PE-bear / CFF Explorer — triage fingerprints, packer evidence, and an independent RVA/file-offset cross-check against the decompiler.
- `frida-instrumentation` (this pack) — runtime hook vector when a byte patch would trip integrity coverage; census, pinned versions, live base resolution.
- Target-vendor documentation for the license SDK family in play — vendor map of consumed inputs and verdict delivery, verified against the binary, never taken as ground truth. Undocumented surface (extra integrity region, second trial reader) is recorded as a finding.

## Prerequisites/environment matrix

Patching starts from a completed `reverse-engineering` hand-off for the exact build hash. Missing rows are open tracing tasks, recorded as such, never filled by assumption.

| Layer | Offline file/registry license | Trial / clock gate | Integrity-hardened build | Online / server-signed |
|---|---|---|---|---|
| Hand-off consumed | Identity card, decision triples, input sources observed in trace | Same, plus every clock-read site located | Same, plus coverage map: covered intervals, stored expected values, failure actions | Same, plus protocol notes: send/recv wrappers, verdict offsets in captured payloads |
| Sample identity | SHA-256 in notes header matches `original\`; `work\` hash recorded separately | Same; VM wall-clock at trace time recorded, trial traces are time-relative | Same; Authenticode presence recorded, any byte patch invalidates a signature independently of self-hashes | Same; connectivity state per trace recorded, offline traces do not describe the online path |
| Input inventory | License file format, registry keys, HWID sources, each with all read sites | Stored trial-start location, clock source, readers at startup, save, load, print/export, restart | Hash sites, covered code and data intervals, expected-value location and protection (plain, signed, covered) | Endpoint shape, nonce/timestamp freshness, signature verify site, offline-grace behaviour |
| Verdict representation | Branch on comparison, validate-function return, or entitlement struct — decides which patch shapes exist | Elapsed-days comparison per reader, or one shared helper returning remaining days | Gate branch plus separate tamper branch; fixing the gate does not satisfy tamper | Signed verdict fields in a response buffer; no local boolean carries the decision |
| Shape candidates | Branch flip, return-value forge, input replacement, forged valid-shaped input, reimplemented acceptance | Branch flip per reader, forge at shared helper, clock-source or timestamp replacement | Hook or input replacement by default; patch only in uncovered bytes or with coverage defeat as named task | Protocol understanding and in-rules replay; local flips recorded non-surviving until reconnect disproves |
| Keygen surface | Acceptance algorithm possibly recoverable: parse, checksum element, HWID mixing, symmetric transform | Recoverable object is the elapsed-time computation and stored-value format, usually no key material | Algorithm may be recoverable but useless if expected hash is signed with a key not in the lab | Asymmetric verify (embedded public key) means no keygen-equivalent exists; forgeable surface is the verify-result site |
| Verification surface | Gate, second feature past gate, save, load, restart, kept rejection paths still reject | Gate, save, load, print/export, restart, clock moved forward and backward | Gate, restart, delayed tamper paths, save integrity, signature-status note | Gate, reconnect, expiry, clock change, offline-grace expiry, captured-response replay |

Two rows decide session shape. Verdict representation: a conditional branch invites a flip, a validate return invites a forge, an entitlement struct consumed by many features belongs at its producer or the validate return — one flipped branch leaves consumers reading unlicensed. Coverage: a candidate inside a self-hashed interval is not a patch candidate until defeated or replaced by hook/input vectors.

Pin tool versions in the notes header (Ghidra, x64dbg, Frida where used, PE-bear where used). VM snapshots bracket the work: clean before first execution, triaged after the identity card, fresh before a patched copy first runs. Every intervention applies to a copy, is re-hashed, and is recorded beside the flows exercised.

## Workflow/playbook — ordered steps

**1. Freeze and hash.** Copy the sample to `original\`, hash source and copy, confirm equality, record SHA-256, size, source path, acquisition date in `notes.md`. If no `reverse-engineering` hand-off exists for this hash, produce it first. Record every address from here as VA at linked base, RVA, and file offset converted through this sample's section table.

**2. Classify before touching.** Name the protection class with evidence: offline license, online license, trial/time, hardware-bound, integrity component, packer layer, or a named combination in execution order. Evidence is the consumed-input inventory and the coverage intervals. Ambiguous class (a dialog saying license driven by a server response) means trace one decision point to disambiguation before ranking anything; misclassification optimises every later step for the wrong surface.

**3. Hunt decision points from failure behaviour backward.** Start at the visible behaviour — exit, plugin unload, feature lock, export refusal — not at its string. Walk behaviour site, callers, the comparison or status test that selected it, and its data source. Four routes together: string/resource xrefs locate the error-display neighbourhood, whose callers lead to the choosing branch; API/import xrefs cluster the reads (registry, license file, HWID queries, clock wrappers, hashing and signature verify), with the decision where values meet a comparison; error-path xrefs give the stable far end of the edge; dynamic confirmation runs missing, malformed, and expired inputs (each recorded) with breakpoints at candidates, promoting executed candidates to observed and deleting unreached ones. Each survivor gets the `cracking-workflow` decision record: triple, bytes with disassembly, inputs, failure destination, coverage, downstream consumption.

**4. Enumerate every reader and re-check.** License strings, timestamps, entitlement structs, and hashes are re-read at save, load, print/export, restart, and feature entry. Enumerate by project xrefs plus a logging breakpoint on the read or comparison helper over a full tour: startup gate, one feature past the gate, save, load, print/export, restart. Complete means a second tour yields no new read sites. Record the tour flows; "found one reader" describes the search, not the binary, and intervening only at the startup reader while the save-path reader re-locks an hour later is the canonical failure.

**5. Map integrity coverage and apply the coverage procedure.** Locate every self-hash site, covered code and data intervals, expected-value location and protection, and failure action: immediate exit, delayed exit, corrupt-on-save, feature corruption. Per candidate site, in order: outside all intervals and outside signed hashed regions, proceed and record the evidence; inside, check whether the expected value is unsigned and writable outside coverage (plain CRC or hash in an uncovered data section) — then recompute-and-store is a viable named two-part task with assertions on both writes and the masking consequence stated; if the expected value is signed, key-derived, or itself covered, recomputation is unavailable, so choose input replacement, a hook, or an uncovered site serving the same readers. Record which branch fired. Also note data coverage: when the stored timestamp or license data is itself integrity-covered, input replacement trips integrity without changing code, and clock-source replacement below every integrity computation outranks it.

**6. Map downstream consumption past the gate.** Follow the license value, trial value, and entitlement struct into sinks: save-file checksums seeded from license data, RNG seeded from entitlement fields, per-feature flag reads, plugin loaders keyed on edition, export limits reading the timestamp. Each sink converts the intervention — a gate flip that leaves the save checksum seeded with rejected data produces a binary that starts and corrupts files, worse than clean failure. Sinks are also where input replacement beats branch flips, since a value downstream accepts satisfies gate and sinks together. Record sinks with sites and exercising flows.

**7. Choose the patch shape.** Four shapes cover nearly every case. Choose by verdict representation and blast radius; write rejected shapes with reasons.

| Shape | Mechanism | Best when | Constraints | Principal risk |
|---|---|---|---|---|
| Branch flip | Invert `Jcc` opcode, NOP the conditional jump, or replace with unconditional jump to accept path | Single conditional; uncovered bytes; arms reconverge cleanly | Opcode inversion (`0x74`/`0x75`, `0x0F84`/`0x0F85`) preserves length, safest. NOP/jump replacement must exactly fill original length (2 bytes rel8, 6 bytes rel32 near) with NOP padding, replacement re-disassembled before use | Covered bytes; comparison side-effects (registers set for later code) assumed by accept path |
| Return-value forge | Patch validate head or its status computation to return accept status; or patch caller's test | One validate function feeds many callers and readers; forge at shared helper covers all | MS x64 status in `RAX`; must preserve stack balance and every output the contract fills (pointers, globals, caches). Check no interior jump targets the overwritten span | Contract side-effects omitted: gate passes, struct empty, first real feature fails — the step-6 trap |
| Input replacement | Supply accepted value at its source: license string, stored timestamp, HWID input, clock wrapper return | Algorithm understood or valid-shaped lab input exists; downstream sinks consume same value | Match type, length, lifetime of original buffer; adjust length variables with bytes; registry encoding (ANSI vs UTF-16LE) preserved | Partial format: gate accepts, secondary reader rejects on unreproduced HWID mixing or checksum element |
| Call-site / flag neutralization | NOP validation call, or set the entitlement flag features actually test | Single call whose result is discarded; or one flag instance proven to gate features | NOP-ing a call leaves the following test reading stale state unless test addressed too; flag store must hit the instance features read | Stale-register and wrong-instance bugs surface at first feature, not at gate |

Vector ranking from `cracking-workflow` still governs: patch durable but integrity-visible, hook reversible but session-bound, forged input best when the algorithm is understood, reimplementation only when fully recovered.

**8. Recover the acceptance algorithm when forging inputs or keygen is chosen.** Collect lab vectors in `vectors\` first: inputs with exact bytes (encoding included) and expected accept/reject. Isolate the transform from the comparison backward: parse, charset/base conversion, checksum element, HWID mixing (order, truncation, case folding), hash/HMAC truncation; mark observed or inferred. Decisive split: signature verification under an embedded public key admits no keygen-equivalent (private key absent) — record asymmetric-negative and pivot to forging the verify result. Symmetric acceptance (serial hash with recovered secret string, checksum polynomial, custom mixer) is implemented in Python beside the vectors and differential-tested on every vector including wrong-HWID and mutated-checksum cases; mismatches return to tracing. State standing: fully recovered, partial with missing element named, or asymmetric-negative. A justified generator is a standalone lab artifact in `patches\`, never embedded into the target.

**9. Write the patch record before touching bytes.** Fields: sample SHA-256; decision name; fileoff/VA/RVA triple; original bytes copied from file bytes (never from a decompiler rendering) with disassembly; new bytes with disassembly; shape; one-sentence semantic reason ("NOPs the `jne` so both outcomes fall through to accept" survives rebuild conversations, "patched bytes" does not); consumed inputs; all readers with triples and enumeration flows; coverage interval or uncovered-with-evidence plus signature presence; downstream sinks; rejected shapes and vectors with reasons. Unknown means a named tracing task, never a blank implying none.

**10. Apply by applier script to a fresh copy.** Fail-closed procedure: assert target SHA-256 equals the record hash, assert original bytes at every site, refuse on any mismatch writing nothing, write only to the derived path, print the derived SHA-256. Re-running on an already-patched file must refuse. Hex-editor edits are scouting; the script in `patches\` is the durable intervention and what makes wrong-build application a refusal instead of silent corruption. Worked example 2 shows the shape.

**11. Verify downstream from a fresh snapshot.** On the derived copy: gate pass, a still-rejected negative control where neighbouring checks were kept, second feature past the gate, save, load of that save, restart, print/export where a reader lives there, clock moved both ways where trial-based, reconnect and expiry where online elements exist, integrity under delayed actions (save and restart flows surface deferred tamper). Record each flow against the record. Downstream failure returns work to steps 4–8 targeting the failing site; it is never fixed by adding gate patches.

**12. Close with the reproducible record.** Sample hash, derived hash, patch record, applier path, coverage consequence, downstream results, rejected options, algorithm standing where relevant, and for signed online verdicts the negative-result record (flip attempts enumerated, reconnect result, freshness findings). A future build invalidates the record as an application procedure; converting it forward is `rea-integration` work, not hand-editing old addresses.

## Worked examples

### Worked example 1 — patch record: covered gate rejected, uncovered HWID branch plus input replacement chosen

Sample: native PE, linked base `0x140000000`, SHA-256 `9F2C4A71B8E03D55C61A94F0D72B8E51A304F6C29D58B1740E6A3C52F90B148D`, unsigned. The gate reads a registry license string and a volume-serial HWID, verifies a format checksum, then branches to a fail path (RVA `0x2B10`) that unloads plugins and exits. Enumeration found the startup reader, a save-path reader at RVA `0x7A30`, and load through the same save helper. Step 6 found the save checksum seeded from the license string. Step 5 found a plain CRC32 self-hash at RVA `0x1900` covering `[0x2000, 0x3000)`, expected value at RVA `0x9100` outside coverage. The record:

```
decision: license_gate_startup   fileoff 0x2A40  va 0x140002A40  rva 0x2A40
  original: 75 0C   jne fail_path        proposed: 90 90 (nop nop)
  disposition: REJECTED — site inside CRC interval [0x2000,0x3000); patch would trip tamper check
decision: hwid_gate              fileoff 0x3108  va 0x140003108  rva 0x3108
  original: 75 07   jne fail_hw          new: 90 90 (nop nop)
  shape: branch flip (NOP-out), in uncovered interval [0x3000,0x4000)
  reason: HWID mismatch no longer selects fail_hw; format-checksum and expiry
          comparisons after the site still execute and still reject malformed values
consumes: HKCU\Software\Vendor\License (REG_SZ), HWID from volume serial
readers: startup RVA 0x2A40; save RVA 0x7A30; load via save helper RVA 0x7A30
  enumeration: xrefs to registry-read helper + logging breakpoint over startup, save, load, restart
coverage: CRC32 at RVA 0x1900 covers [0x2000,0x3000); patched site RVA 0x3108 uncovered;
  expected value RVA 0x9100; file unsigned; no covered byte written
downstream: save checksum seeded from license string at RVA 0x7A30 — therefore paired with
  input replacement so the seed value itself verifies, not only the gate branch
input replacement: vectors\lab-license-01.txt via the registry source above;
  format checksum valid and save-seed valid per vectors\expected-results.txt
rejected: patch at 0x2A40 (covered); CRC recompute-and-store (viable: unsigned expected
  value outside coverage — recorded fallback if a rebuild moves coverage over 0x3108);
  return-value forge at validate helper RVA 0x2190 (also inside covered interval)
verify: gate pass with lab input; gate pass with drifted HWID (lab VM volume serial changed);
  malformed input still rejected at format checksum RVA 0x2A90; save; load; restart;
  CRC path silent across all flows; second feature past gate (plugin load) exercised
```

Teaching points: coverage killed the obvious patch and the record preserves that rejection; downstream seeding forced pairing the flip with input replacement; verification includes a still-rejected malformed input, proving neighbouring checks survive. The harness checks neighbours, not only the target.

### Worked example 2 — applier script with hash gate, section-derived offsets, refusal paths

Executable form of the example-1 HWID patch. It derives the file offset from the PE section table rather than trusting a hardcoded offset, asserts the sample hash before reading any site, asserts original bytes before writing, writes only to the derived path, and prints the derived hash. It passes `python -m py_compile` before first use, and both refusal paths are exercised before the success path is trusted.

```python
#!/usr/bin/env python3
"""Apply worked-example-1 record: hwid_gate branch flip. Fails closed on any mismatch."""
import hashlib
import struct
import sys
from pathlib import Path

EXPECTED_SHA256 = "9F2C4A71B8E03D55C61A94F0D72B8E51A304F6C29D58B1740E6A3C52F90B148D"
# (rva, original, new, reason)
PATCHES = [
    (0x3108, bytes.fromhex("7507"), bytes.fromhex("9090"),
     "hwid_gate jne fail_hw -> nop nop; site in uncovered interval [0x3000,0x4000)"),
]

def u16(b, o): return struct.unpack_from("<H", b, o)[0]
def u32(b, o): return struct.unpack_from("<I", b, o)[0]

def rva_to_off(b, rva):
    pe = u32(b, 0x3C)
    nsec = u16(b, pe + 6)
    opt_size = u16(b, pe + 20)
    soff = pe + 24 + opt_size
    for i in range(nsec):
        o = soff + i * 40
        vsize, vaddr, rawsize, rawptr = struct.unpack_from("<IIII", b, o + 8)
        if vaddr <= rva < vaddr + max(vsize, rawsize):
            return rawptr + (rva - vaddr)
    return None

def main():
    if len(sys.argv) != 3:
        print("usage: apply_patch.py SAMPLE_EXE DERIVED_EXE")
        return 2
    src, dst = Path(sys.argv[1]), Path(sys.argv[2])
    data = bytearray(src.read_bytes())
    digest = hashlib.sha256(data).hexdigest().upper()
    if digest != EXPECTED_SHA256:
        print(f"RESULT: REFUSED build hash mismatch (got {digest})")
        return 2
    plan = []
    for rva, orig, new, _reason in PATCHES:
        off = rva_to_off(data, rva)
        if off is None or bytes(data[off:off + len(orig)]) != orig:
            print(f"RESULT: REFUSED original-bytes mismatch at RVA 0x{rva:X}")
            return 2
        plan.append((off, new))
    for off, new in plan:
        data[off:off + len(new)] = new
    dst.write_bytes(data)
    print(f"RESULT: wrote {dst}")
    print(f"derived sha256: {hashlib.sha256(data).hexdigest().upper()}")
    print("VERIFICATION STILL REQUIRED: gate, malformed-input rejection, save, load, "
          "restart, plugin feature, CRC path — per patch record")
    print("INPUT PART: place vectors\\lab-license-01.txt value at the registry "
          "source named in the record before exercising the gate")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
```

Session transcript shape, refusals first because a patcher that has never refused is untested:

```
> python -m py_compile apply_patch.py
> python apply_patch.py derived\vendorapp-3F7A91C2.exe derived\second.exe
RESULT: REFUSED build hash mismatch (got the derived-file hash, recorded in session record)
> python apply_patch.py work\vendorapp.exe derived\vendorapp-3F7A91C2.exe
RESULT: wrote derived\vendorapp-3F7A91C2.exe
derived sha256: printed by applier and recorded in full in session record
VERIFICATION STILL REQUIRED: gate, malformed-input rejection, save, load, restart, CRC path
```

The hash gate runs before any site is read; original-bytes assertion makes re-application a loud refusal; section-derived offsets keep the RVA record meaningful if raw layout shifts. If ranking chose a hook, no applier is written: the `frida-instrumentation` script is the procedure, with expected-base and expected-RVA checks.

## Anti-patterns/pitfalls

| Symptom | Likely cause | Fix |
|---|---|---|
| Patch applied at refusal-string site, nothing changes | String site is error display; choosing branch is a caller away | Trace failure behaviour backward to the comparison (step 3); record decision triple |
| Gate passes, tamper exit seconds later | Patched bytes inside self-hash interval | Map coverage first (step 5); move to uncovered bytes, input replacement, or hook; record covered candidate rejected |
| Gate passes, save corrupt or load rejects save | Downstream checksum/RNG seeded from gated value | Inventory sinks (step 6); supply downstream-accepted value; verify save/load explicitly |
| Works until restart | Startup/integrity re-check reader not enumerated | Re-run enumeration over restart-inclusive tour (step 4); cover shared helper or every reader |
| Trial extended, print/export still locked | Per-feature timestamp readers, no shared helper on that path | Enumerate readers per feature; verification flows name each feature reaching a reader |
| Flip works offline, lock returns at reconnect | Server-signed verdict, no surviving local boolean | Protocol RE (message map, verdict offsets, verify site); negative-result record with reconnect evidence |
| Forged return passes gate, first feature crashes | Validate contract outputs (entitlement struct) left empty by the forge | Read full output contract; forge must fill outputs or move intervention to struct producer |
| NOP-ed call, stale-register misbehaviour follows | Following test reads register the call was to set | Address call and test as one shape decision, or forge return in register; verify first feature |
| Forged input accepted at gate, rejected at save | HWID mixing or checksum element only partially reproduced | Complete algorithm recovery (step 8) with wrong-HWID and mutated-checksum differential vectors |
| Keygen effort against signature gate yields nothing | Asymmetric verification; private key absent from sample by design | Record asymmetric-negative; forge verify result or state the limit (step 8) |
| Patch script corrupts next build | Offsets trusted without hash/bytes gates | Hash gate plus original-bytes assertion (example 2); re-derive RVAs per build |
| Fine at launch, corrupt at save | Deferred tamper action (delayed exit, corrupt-on-save) | Exercise delayed paths; record failure action from protection notes |
| Clock change fixes trial once, restart relocks | Elapsed recomputed at every reader from stored timestamp | Intervene at shared helper or clock source covering all readers; verify both clock directions |
| Success only inside debugger session | Hook vector is session-bound; nothing durable produced | Record transient-by-choice, or persist via patch procedure/loader and re-verify fresh |

## Verification harness/checklist

Run on the derived copy from a fresh snapshot; every line checkable from the lab directory.

- [ ] Notes-header SHA-256 matches `original\`; RE hand-off exists for this hash; tool versions pinned in header.
- [ ] Classification written with evidence (inputs consumed, coverage intervals) before shape ranking.
- [ ] Every decision point recorded as fileoff/VA/RVA triple, original bytes from file bytes, disassembly, inputs, failure destination.
- [ ] Reader enumeration complete over named tour (startup, feature past gate, save, load, print/export, restart); second tour added no read sites.
- [ ] Coverage intervals mapped for code and data, hash sites and failure actions recorded; every patched byte marked uncovered with evidence or covered with recorded defeat.
- [ ] Downstream sinks inventoried (save checksums, RNG seeds, feature flags, plugin loaders) with exercising flows.
- [ ] Shape and vector ranking written, rejected options with reasons, covered candidates included.
- [ ] Patch record complete before application: triple, original bytes, new bytes, shape, semantic reason; unknowns written as tracing tasks, never blank.
- [ ] Applier passes `py_compile`; wrong-hash refusal and already-patched refusal both observed and recorded.
- [ ] Fresh-copy application at derived path; derived SHA-256 recorded beside record.
- [ ] Negative control: malformed/expired input still rejected where neighbouring checks were kept.
- [ ] Downstream flows named with results: gate, second feature, save, load of that save, restart, print/export where reader lives, clock both directions where trial, reconnect/expiry where online.
- [ ] Integrity path exercised through delayed actions; signature status noted where present.
- [ ] Keygen path where taken: differential vectors (valid, malformed, wrong-HWID, mutated checksum) all match binary outcomes; standing stated fully recovered, partial with missing element, or asymmetric-negative.
- [ ] Reproduction: second analyst applies from `patches\` alone to an unpatched copy, obtains recorded derived hash, re-runs one downstream flow to recorded result.
- [ ] Online verdicts where present: verdict offsets and verify site recorded; non-survival stated with reconnect/expiry evidence or disproven by those tests.

## Limits

- **Signed online verdicts bound local work.** Server-signed verdict verified by an embedded public key admits no surviving local flip and no keygen-equivalent. Achievable: protocol understanding, in-rules replay, a verify-result forge with recorded non-survival, or a negative-result record. Durable-patch claims without reconnect and expiry tests are the `cracking-workflow` "worked yesterday" failure in network form.
- **Coverage makes patches perishable by design.** Inside a self-hashed interval or a signed file, detection is construction, not bad luck. Alternatives are hooks, input replacement, uncovered sites, or defeating an unsigned expected value as a named task. Recomputing a signed expected hash is unavailable; no procedure here produces a valid signature.
- **Gate flips against downstream seeding corrupt data.** License-seeded checksums or RNG turn a gate-only flip into a program that starts today and destroys files tomorrow. Save/load/restart verification is the control; skipping it ships corruption as success.
- **Per-build brittleness is total.** Offsets, byte pairs, and intervals hold for one SHA-256. A rebuild makes the record history; forward conversion is `rea-integration` work. Hand-editing old addresses destroys evidentiary value.
- **Algorithm recovery has a hard asymmetric stop.** Symmetric predicates yield to differential vectors; asymmetric verification does not, regardless of session length, because the key material is absent from the sample. Identifying the stop early (verify site, public-key compare observed) is a successful step-8 outcome.
- **Partial recovery is a standing, not a patch.** Forged inputs from partial recovery fail at the unrecovered element. The record names the element and exposing vector; intervention waits for differential closure.
- **Traces are environment-relative.** A confirmation describes the sample in this VM, clock, connectivity, and input set. Trial traces especially do not transfer across wall-clock states; relied-upon traces carry their environment line.

## Combine matrix

| Combine with | When | What crosses the boundary |
|---|---|---|
| `reverse-engineering` | Always prerequisite: triage, identity card, static map, dynamic confirmation | Hand-off artifact consumed (hash, triples, protection notes); decision records extend protection notes with patch detail |
| `cracking-workflow` | Classification, enumeration, coverage, ranking | This skill executes the patch half; ranking and negative-result records flow back to its session record |
| `frida-instrumentation` | Ranking chooses a hook (covered bytes, transient experiment) | Census and hook scripts at comparison/validate-return sites; logs confirm every reader covered |
| `auto-assembler` | Live lab experiments before a durable patch is written | AOB patterns for candidate sites; CE-side byte confirmation before committing the applier |
| `rea-integration` | Defeated check must survive rebuilds | Patch-record triples converted to pattern records; derived-hash discipline enters offset pipelines |
