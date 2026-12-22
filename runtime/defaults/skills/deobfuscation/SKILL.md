---
id: deobfuscation
name: deobfuscation
description: Code deobfuscation and normalization — identifying flattening, MBA/opaque predicates, string/import encryption and VM virtualization, lifting to simplified notes/patches, verifying by re-execution. Trigger on deobfuscation, devirtualize, control flow flattening, MBA, opaque predicate, VMProtect, string decrypt.
---

# Deobfuscation

## Goal

Turn obfuscated code into a *verified simpler model* — normalized control flow, simplified arithmetic, recovered strings/imports, or a bounded negative result — without lying about what was proven. Deobfuscation here inherits the source pack's contracts unchanged: hash-first intake, VA/RVA/file-offset triples for every claim, behaviour-based names, observed/inferred/guessed confidence, protection notes separating *observed* from *bypassed*, and interventions written as reproducible procedures with original bytes asserted. Obfuscation adds one discipline on top: every simplification is a claim about semantics, and semantic claims are discharged by **verify-by-reexecution** — the simplified form must produce the same observable behaviour as the original on recorded inputs, or it is a hypothesis labelled as such. A clean-looking decompile of flattened/MBA/virtualized code is not a result; it is usually the obfuscator's own junk rendered legibly.

## Reference repositories and tools

Only canonical tools already referenced in the source skills or vendor documentation appear here. No second methodology is introduced; this skill is the focused extension of `reverse-engineering` + `cracking-workflow` + `rea-integration` to obfuscated targets.

- **`reverse-engineering` (this pack)** — triage identity card, lab layout `C:\lab\<sample>-<hash8>\`, entry-flow mapping, packer-vs-program distinction, dynamic confirmation rule (traces delete contradicted static claims). Deobfuscation consumes its hand-off; it does not start from a bare binary.
- **`cracking-workflow` (this pack)** — classify-before-touching, decision-point records, integrity-coverage mapping, intervention ranking by blast radius (patch / hook / forged input / reimplement), patch-as-procedure with original-bytes assertion. Normalization outputs are interventions and obey the same ranking.
- **`rea-integration` (this pack)** — pattern-record contract for anything that must survive rebuilds; normalized-site patterns are authored there, never as hardcoded RVAs in shipped code.
- **`ghidra-rea-workbench` + Ghidra (NSA)** — headless disassembly/decompile exports, function/call-graph indexes, per-run export directories. Deobfuscation analysis is scripted through the same pinned `analyzeHeadless` pipeline so lifted/simplified views are regenerable.
- **x64dbg** — dynamic confirmation and trace replay; breakpoint scripts generated from triples, per source method.
- **`frida-instrumentation` (this pack)** — runtime hooks for string/import decryption observation and hook-vector interventions when byte patches trip integrity coverage.
- **Detect It Easy, PE-bear / CFF Explorer, Microsoft Learn PE/COFF spec** — triage observations (entropy, sections, sparse imports, TLS) recorded raw beside every packer/obfuscator-family inference.
- **VMProtect / Themida vendor documentation (where the target family is named by triage evidence)** — read for the *documented* protection surface (mutation/virtualization classes the vendor publishes), exactly as `cracking-workflow` reads license-SDK docs: a map of where to look, verified against bytes, never trusted over bytes.
- **angr** — mentioned only as a referenced assist, not as pack methodology: angr does not appear in the source skills' workflows. Where a lab has independently pinned an angr-based symbolic assist, it may be used under this skill's rules (hash-pinned inputs, recorded tool version, symbolic results treated as *inferred* until discharged by concrete re-execution). No step below depends on angr; every symbolic-simplification claim must survive verify-by-reexecution without it.

## Prerequisites and environment matrix

Deobfuscation fails most often by misclassifying the family (normalizing junk code as if it were the program, or attempting devirtualization against a mutation-only target). Classification evidence is therefore a prerequisite row, filled from the identity card *before* any transform is chosen. Families compose — a VMProtect-style target typically layers string encryption + import encryption + flattening inside virtualized handlers — so the matrix records each family present separately, with its own evidence, rather than one label for the binary.

| Layer | Control-flow flattening + junk | MBA / opaque predicates | String encryption / encrypted imports | VM virtualization (VMProtect/Themida-style) |
|---|---|---|---|---|
| Triage evidence required | Dispatcher loop: central state variable, compare/branch cascade, many small blocks; block-count vs function-size anomaly in index | Arithmetic density on data paths; predicates whose outcome is constant but expressed via identities; solver-checkable samples taken | Few/no plaintext strings or imports vs obvious API use; decrypt loops writing buffers at runtime; `GetProcAddress` chains with hashed names | VM entry/dispatch handlers, bytecode-like data regions, handler-table indirection; vendor doc surface matched to observed entry shape |
| Static tools pinned | Ghidra build + option set; CFG/block export script versioned | Same; disassembly view named per claim (decompiler alone insufficient for identity claims) | Same; string/xref exports; import list from identity card | Same; handler inventory export; explicit note of which code is *not* virtualized (stub, I/O wrappers) |
| Dynamic tools pinned | x64dbg trace of one flattened function end-to-end (state sequence recorded) | Trace with concrete values at predicate sites (values the identity must reproduce) | Breakpoints at decrypt-loop exits / `WriteProcessMemory`-class sinks / API-call sites; buffer dumps hashed | Debugger/Frida vector pinned; trace at VM entry/exit boundaries only if the session's goal is boundary behaviour (see Limits) |
| Integrity coverage | Coverage map prerequisite if any byte patch is contemplated (`cracking-workflow` step 4); hooks preferred inside covered regions | Same | Same; decrypted-buffer patches-inside-process are session artifacts, not file patches | Same, plus anti-tamper/anti-debug probes recorded as observed-vs-bypassed |
| Normalization output | State-transition table + simplified CFG notes; optional patch procedure per site | Per-expression simplified form + equivalence evidence set | String table (bytes, RVA of decrypt site, plaintext hash) as derived artifact; import name table | Handler inventory + boundary notes; devirtualized form *only* if triage proves the session's target subset is tractable (see Limits) |
| Verification surface | Re-execution: simplified CFG walked against recorded trace state sequence | Re-execution / concrete evaluation on recorded inputs + edge cases (overflow, flags) | Plaintext re-derived from notes alone on fresh copy; consumer call sites exercised | Re-execution against boundary traces; partial-handler claims marked inferred, never whole-program claims |

Invariants: copies only, original hash in every derived artifact's header, dump/decrypted/normalized artifacts labelled *derived* with parent hash (a decrypted string table is not the sample; its addresses are decrypt-site RVAs in the parent). VM/network state recorded for every trace, because obfuscated license/telemetry checks branch on both. One family claim per evidence line: "dispatcher at RVA … with state compares at …" is a claim; "this binary is flattened" without addresses is folklore and is rejected at review the same way `rea-integration` rejects hash-less records.

## Obfuscation families — identification signatures

Identification is by *mechanism evidence at addresses*, recorded in the identity-card style: raw observations first, family name second. The signatures below select the normalization pass; none of them alone proves the family — confirm by disassembling the named site.

**Control-flow flattening.** Original blocks are chopped into small pieces and threaded through a central dispatcher: a state variable is set per block, the dispatcher compares it against constants and branches to the next block. Signatures: one oversized compare/branch cascade serving many tiny blocks; state constants that are arbitrary-looking but fixed per block; decompiler output full of `switch`-like chains and dead-looking assignments; a call graph that shows the function calling only itself (dispatcher) where domain logic expects callees. Junk blocks (never dispatched to) may be interleaved; distinguishing reachable-from-entry blocks requires following state assignments, not counting blocks.

**Junk code.** Dead arithmetic, bogus branches, side-effect-free sequences inflating size. Signature: executed-on-trace code whose results are never consumed — proven per sequence (trace + dataflow), since real predicates hide inside junk-shaped code. Junk removal is notes, almost never a patch: deleting bytes shifts every downstream triple.

**MBA expressions and opaque predicates.** Mixed boolean-arithmetic identities replace simple operations: `x + y` becomes `(x ^ y) + 2*(x & y)`-shaped trees; opaque predicates are conditions engineered always-true/always-false via arithmetic identities, pointer properties that always hold, or values fixed early and never changed. Signatures: arithmetic density far above the function's apparent purpose; identical subtrees recurring; predicates over values a trace shows constant across runs. Simplification claims here are algebraic — they must be evaluated symbolically *and* concretely (flags/overflow included), because MBA identities that hold for integers can differ in carry/overflow behaviour at the machine level, and x86 flags are observable to later instructions.

**String encryption.** Plaintexts are absent from `.rdata`; a decrypt loop (XOR/add/key-stream) materializes them at runtime, often just-in-time. Signatures: high-entropy blobs beside small decrypt loops; buffer writes just before API use; string-xref vacuum where behaviour plainly needs strings. The decrypt site's RVA is the anchor; plaintext is a derived, per-build artifact.

**Encrypted imports.** Sparse/stripped import table; APIs resolved at runtime by hashed-name lookup (`GetProcAddress`) or encrypted name tables. Signatures: near-zero imports yet obvious API behaviour; a resolver loop hashing candidate names. Recovered name↔address mappings are per-build-hash only — algorithms survive, addresses do not.

**Virtualization (VMProtect/Themida-style) — triage only.** Selected functions are compiled to custom bytecode executed by VM handlers; the decompiler sees dispatcher/handlers, not the original logic. Mutation without virtualization is tractable — conflating them wastes sessions. Triage, in order: (1) virtualized (VM-entry transition at its RVA) or merely mutated/flattened? (2) Which functions are non-virtualized (entry, I/O, decrypt loops) — usually the useful surface? (3) Session goal: boundary behaviour, handler semantics for a named subset, or full devirtualization (a per-build research project, not a pass; see Limits)? Vendor docs name the surface; bytes decide.

**Packer overlap.** Packed samples present as maximal obfuscation (entropy ~8.0, stub-only static map). The packer decision comes first (source `reverse-engineering` step 3): until the stub is dynamically unpacked and the dump hashed as a derived artifact, family claims describe the stub. Deobfuscation of packed-then-obfuscated targets happens on the unpacked stage, with stage labelled on every record.

## Workflow / playbook — the normalization pipeline

Ordered. Skipping identification to reach a favourite transform is the canonical failure this playbook exists to prevent.

1. **Intake, hash, identity card (source steps 1–3).** Lab dir by hash8, VM snapshot, PE facts, entropy, imports, TLS, strings sample. Record raw observations. If packed: stop and unpack as its own named task; resume on the derived dump with its own hash recorded as parented.
2. **Family identification per region.** For each task-relevant function/region, record family evidence with triples (playbook signatures above). Output: family map — region RVA → family(ies) → evidence pointer → confidence. Regions not yet classified stay unclassified; a binary-level label ("obfuscated") is not a family map.
3. **Disassemble → lift.** Export the region's disassembly and CFG (blocks, edges, state writes for flattening; expression trees for MBA; decrypt loops for strings/imports) into `exports\` under hash8 headers. Lifting means writing the region as an explicit intermediate list in notes (per-block: entry state, operations, exit state / successors; per-expression: operands, operators, flags-affecting ops) — a form a second analyst can check line-by-line against the disassembly. Decompiler C is a reading aid here, never the lift: lift from disassembly at every point where an obfuscation transform decides an argument, predicate, or state transition.
4. **Simplify (one family pass at a time).** Flattening: build the state-transition table (state constant → block RVA → next-state writes), resolve chains, and write the simplified CFG as notes (original block order recovered). MBA/opaque: rewrite each expression to its simplest claimed form, recording the identity used *and* the machine-level caveats (width, carry, flags). Strings/imports: emulate or trace the decrypt/resolver to recover plaintexts/names, recording the decrypt-site triple and algorithm summary per item. VM: restrict to the triage-approved goal (boundary behaviour, or handler semantics for the named subset) — no whole-program lift.
5. **Re-emit as notes or patches — deliberately chosen.** Default output is *notes*: simplified CFG tables, equivalences, string/import tables, headered with parent hash and confidence. Byte patches are the exception, chosen only through `cracking-workflow` ranking (coverage, downstream, blast radius) as procedures (fileoff, original/new bytes, reason, hash gate). Patching dispatchers wholesale is almost always wrong; a runnable deobfuscated binary is a derived artifact only when named, with triple shifts recorded.
6. **Verify by re-execution (the gate).** For each simplified claim: replay recorded inputs through the simplified model and through the original (trace, breakpoint log, or concrete emulation of the lifted form) and compare observables — outputs, API call sequences with arguments, state sequences for flattening, buffer contents for strings, resolved name sets for imports. Mismatch deletes or downgrades the claim (observed → inferred → discarded), per source rule. Edge cases are required where the transform touches them: arithmetic width/overflow and flags for MBA, every entry into a flattened function (alternative entries break recovered order), every decrypt site reusing a keystream (state carry-over).
7. **Protection notes update.** Anti-debug/anti-VM/integrity checks encountered during normalization are recorded observed-vs-bypassed with triples. If normalization required defeating a check, that intervention follows `cracking-workflow` (ranked, recorded, downstream flows exercised) — deobfuscation does not silently absorb bypasses.
8. **Hand off to consumers.** Normalized artifacts are shaped for their consumer: string/import tables and simplified decision points as `rea-integration` pattern records (anchors at decrypt/resolver/dispatcher sites with uniqueness proven); decision-point triples to `cracking-workflow` records (including coverage intervals for any patch candidate); function-level models to the RE notes with confidence marks. Nothing crosses the boundary as a bare RVA without its build hash.

Sequencing traps: normalizing before the packer decision; simplifying MBA by integer algebra while ignoring flags; recovering flattened order from entry-path tracing only, then missing alternate entries; patching bytes inside integrity coverage because the simplified CFG "looks clean"; presenting boundary traces of a VM as devirtualized semantics.

## Worked example 1 — flattening + MBA: lift, simplify, verify-by-reexecution

Target region (illustrative triples in source format): flattened worker at RVA `0x4A20`, actual computation `result = a*3 + b` hidden behind a dispatcher and MBA. Facts from lift: state variable in `ebp-0x14`; dispatcher compare cascade at RVA `0x4B10`; blocks `B1 0x4A40, B2 0x4A88, B3 0x4AC0, B4 0x4AF0`; MBA subtree at `0x4A9C` computing one operand.

Lift excerpt recorded in notes (per-block state writes are the evidence):

```
B1 @0x4A40:  t = MBA1(x)            ; state := 0x2C77 -> B3
B3 @0x4AC0:  t2 = t + (y ^ 0x19)    ; state := 0x51A0 -> B2
B2 @0x4A88:  t3 = MBA2(t2)          ; state := 0xBEEF -> B4
B4 @0x4AF0:  store t3               ; ret
opaque pred @0x4A9C: branch-if ((t|~t) != 0) -> always fallthrough (identity), junk block J1 @0x4B80 unreachable from entry states
```

Simplification claims written as records, one per claim, with the verification input set:

```
claim FLAT-1: execution order from entry is B1 -> B3 -> B2 -> B4 for all entries
  evidence: state constants {0x2C77,0x51A0,0xBEEF} unique to blocks; no other writer of ebp-0x14 in lift
  verify: x64dbg trace log (traces/flat1.log) state sequence 2C77,51A0,BEEF + alternate-entry probe: entry via callback xref @0x… also enters at B1
claim MBA-1: MBA1(x) == x*3  (32-bit, flags: ADD-chain, CF/ZF defined after; consumed only as value)
  verify: concrete eval vs original subtree for x in {0,1,0x7FFFFFFF,0x80000000,0xFFFFFFFF, recorded trace x} + flags check at consumer (consumer reads value only, not flags -- cited disasm addrs)
claim OPAQUE-1: predicate @0x4A9C always false-branchless; J1 unreachable
  verify: trace across {normal, error-path inputs} never enters J1; identity (t|~t)==0xFFFFFFFF proven at operand width 32
```

Re-execution gate: a small harness (Python) evaluates the *lifted original* block list and the *simplified* sequence `result = (x*3 + (y^0x19))` transformations step-by-step for the recorded input vectors, asserting identical intermediate values at block boundaries B1/B3/B2/B4 and identical final store. Any mismatch fails the claim, not the harness. Output form: notes (simplified order + equivalences) — no byte patch, because the session goal was pipeline RE (locating the computation for a pattern record anchored at the store site), and a dispatcher patch would trip the coverage interval recorded at the integrity site (cracking-workflow middle column) for zero benefit. The pattern record for the surviving anchor goes to `rea-integration` with `verified` naming the trace file and eval vectors, exactly as its contract requires.

## Worked example 2 — string/import encryption triage + VM negative-result record

Triage observations first (raw, identity card): imports = 11 (`kernel32` basics only) despite obvious file/registry behaviour; `.rdata` string sample empty; entropy `.rdata` 7.9, `.text` 6.8; resolver loop at RVA `0x12C0` hashing names and calling `GetProcAddress`; decrypt loop at RVA `0x18A0` (`xor` byte loop, key byte at `0x18C4`, length-prefixed blobs in `.rdata` RVA `0x9000+`); a function at RVA `0x2200` transitioning via indirect jump into a dense handler cluster (candidate virtualized region) — vendor-doc shape matched, bytes cited.

Normalization execution:

1. **Imports:** lift resolver `0x12C0`: hash algorithm recovered (summary recorded, constants cited). Emulate the name-hash over a candidate dictionary built from documented API surface of the 11 imported modules (vendor/spec-derived candidate list, recorded as method). Recovered mappings (14 names) written as derived table: `hash, name, resolver-site RVA, call-site RVAs[]` — each row confidence *inferred* until step 3.
2. **Strings:** decrypt loops lifted per site; plaintexts recovered by emulating the lifted loop on the blob bytes (derived artifact, hashed): 23 strings, each row `blob RVA, decrypt-site RVA, plaintext SHA-256, plaintext`. Keystream state noted: loop at `0x18A0` resets key per call (evidence: key reload cited) — so per-string independent recovery is valid; rows from a chained-keystream site would be marked order-dependent.
3. **Verify by re-execution:** fresh copy in VM; breakpoints at each `GetProcAddress` return and at decrypt-loop exits; logged names/buffers compared to tables — 14/14 import names and 23/23 strings match on recorded-path exercise (startup, config load, error path). One further resolver call reachable only on the update-check path did not fire offline: recorded as *not reached offline* finding, row stays inferred, routed to protocol pass — not silently promoted.
4. **VM region — triage decision recorded, devirtualization not claimed:** entry transition at `0x2200` confirmed; session goal re-scoped to boundary behaviour: inputs at entry (registers/stack cited) and outputs at exit for the two exercised paths recorded as traces. Handler semantics beyond dispatch roles marked *not attempted*: whole-program devirtualization against this build is out of session scope (see Limits), and the record says so with the handler inventory the triage produced, so the next session starts from evidence instead of re-triage.

Outputs crossing boundaries: import/string tables → `rea-integration` records anchored at resolver/decrypt sites (patterns from the loops' distinctive constants, uniqueness proven, `verified` naming trace files); VM boundary traces → RE notes as observed behaviour of region `0x2200`; the not-reached resolver row → open-question list. No file bytes were patched; one hook (session-only, at decrypt exit) was used purely as an observation vector and is recorded as such, not as an intervention.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Simplified CFG misses a path found later in traces | Alternate entry into flattened function, or state written by a second site the lift skipped | Re-lift with all state writers + all xrefs to blocks; verify claim must include entry enumeration (example 1) |
| MBA simplification matches in Python, differs in binary | Carry/overflow/flags behaviour ignored; integer identity ≠ machine semantics at width | Evaluate at machine width with flags; record which flags consumers read; downgrade claim until concrete vectors incl. overflow edges pass |
| "Junk" block turns out live on error path | Junk proven only on happy-path trace | Junk claims require path coverage (error/update/offline branches exercised) or stay inferred with flows named |
| Decrypted strings differ per run | Keystream state carry-over, ASLR-dependent key, per-install key from registry/file | Record key source and chaining in the row; re-derive method must name the runtime input, not just the loop bytes |
| Resolver emulation recovers names trace never shows | Candidate dictionary produced plausible-but-wrong hash collisions, or names resolved only on unexercised paths | Hash rows stay inferred until a call-site trace fires them; not-reached rows listed as findings (example 2) |
| Patch to dispatcher works, integrity exit follows | Bytes inside self-hash coverage | Coverage map before patching (cracking-workflow step 4); prefer notes/hooks, or make coverage-defeat the named task |
| Decompiler shows clean logic inside a virtualized region | Reading handler/dispatcher code as original logic | Re-check family map: region is VM handlers; claims downgrade to boundary behaviour until handler semantics are proven per handler |
| Pattern for decrypt loop matches many loops | Loop is a generic compiler idiom, constants not distinctive | Anchor on key constant + buffer reference together; uniqueness proven in full image (rea-integration rule) |
| Normalization valid on dump, wrong on packed original | Stage confusion: dump-relative addresses presented as sample addresses | Label every record with stage + parent hash; translate triples explicitly or keep dump-relative marking |
| Trace contradicts simplified predicate outcome | Opaque predicate depends on environment (timing, debugger presence, connectivity) | Predicate claim must name environment; re-trace under recorded matrix env; environment-relative result is the finding |

## Anti-patterns and pitfalls

- **Decompiling the obfuscation and calling it the program.** Flattened dispatchers, MBA trees, and VM handlers render as plausible code; without a lift + verification step that code is the protector's output, not recovered logic.
- **Algebra without machine semantics.** MBA identities proven over mathematical integers fail at 32-bit overflow and undefined-flags boundaries; every equivalence records width, overflow vector results, and flag consumers.
- **Whole-binary family labels.** "VMProtect binary" licenses nothing; claims are per-region with evidence, because wrappers/stubs/decrypt loops are usually non-virtualized and are the tractable surface.
- **Byte-patching normalized models into the file by default.** Deleting junk or collapsing dispatchers shifts triples and trips coverage; notes are the default emit form, patches go through cracking-workflow ranking with original-bytes assertions.
- **Promoting emulated decrypt output to observed.** Emulation is inference until a fresh-copy trace reproduces the buffer/name at the cited site.
- **Ignoring alternate entries and unexercised paths.** Flattened order proven from one entry, strings proven on one path — both are the standard incomplete-normalization failures; verification lists flows exercised by name.
- **Hash collisions accepted as recovered imports.** A matching candidate name promotes only when a call site fires it.
- **Stage confusion (packed/dump/sample).** Every triple names stage + parent hash; mixing stages manufactures wrong addresses.
- **Silent bypasses during normalization.** Anti-debug defeats en route are interventions: recorded and ranked, never absorbed into "we traced it."
- **Claiming devirtualization from boundary traces.** Entry/exit proves boundary behaviour only; handler semantics are per-handler claims.

## Verification harness / checklist

- [ ] Identity card raw observations recorded; family map is per-region with triples, evidence pointers, confidence — no bare binary-level label.
- [ ] Packed decision made before family claims; every artifact labelled by stage (sample / dump / decrypted / normalized) with parent SHA-256.
- [ ] Lift exists in notes per region (blocks/states, expression trees, decrypt loops) checkable line-by-line against disassembly exports.
- [ ] Simplification records: identity used, machine width/flags caveats, entry set for flattening, key source/chaining for strings, per claim.
- [ ] Verify-by-reexecution executed per claim class: trace state sequences, concrete eval vectors incl. overflow edges, fresh-copy decrypt/resolver observations; mismatches downgraded/deleted with citations.
- [ ] Flows exercised named (startup, error, save/load, update path, offline/online) and not-reached sites recorded as findings, rows left inferred.
- [ ] Integrity coverage mapped for any byte-patch candidate; patches expressed as hash-gated procedures with original-bytes assertions; rejected options recorded with reasons.
- [ ] Anti-debug/anti-VM encounters recorded observed-vs-bypassed; bypass interventions ranked per cracking-workflow.
- [ ] Exports to consumers shaped as records (pattern anchors unique, verified lines naming traces/vectors/build hash); zero bare RVAs crossing boundaries.
- [ ] VM regions: triage questions answered in writing; boundary-only results labelled boundary-only; devirtualization scope either proven tractable for a named subset or recorded as a bounded negative result.
- [ ] Second analyst, from lab dir + notes alone, re-derives one simplified claim and one recovered string/import row.

## Limits and failure modes

- **Devirtualization is per-build research, not a pass.** VMProtect/Themida-style virtualization (handler semantics, bytecode lifting, mutation reversing) does not normalize by the pipeline above at program scale; tractable session goals are boundary behaviour, non-virtualized surface recovery, and per-handler semantics for a named subset. Whole-program devirtualized output claimed without per-handler verification is fiction.
- **Mutation-only targets are the tractable contrast.** Instruction substitution/trains without a VM dispatcher normalize through lift→simplify→verify; misclassifying mutation as virtualization (or vice versa) mis-scopes the entire session — triage question (1) exists for this reason.
- **Environment-relative obfuscation.** Opaque predicates and decrypt keys may depend on timing, debugger/VM presence, connectivity, or install-time secrets; normalization results are statements about the recorded environment and inputs, and keys not derivable from the binary cannot be normalized away — they are recorded as runtime inputs with their source sites.
- **Semantic equivalence is sampled, not proven, at session scale.** Verify-by-reexecution covers recorded vectors and paths; unexercised entries/paths can invalidate flattened order, junk claims, and name tables. Confidence marks must reflect exercised coverage, and the harness lists unexercised surface explicitly.
- **Integrity coverage bounds patching.** Normalized models are notes; turning them into patched binaries inside covered regions is detected by design. Hooks (session-bound) or forged runtime inputs carry different blast radii and must be chosen/recorded as such.
- **Per-build validity.** Decrypt loops, resolver hashes, dispatcher state constants, and handler tables are per-build facts. Normalized notes transfer across builds only as hypotheses for the next triage — the `rea-integration` refresh drill, not copy-paste, converts them.
- **Symbolic assists bound, not discharge.** Solver results are inferred claims about the modelled slice; they enter at the same re-execution gate as hand algebra. Bound the slice first — unbounded symbolic execution of flattened/VM regions does not terminate usefully.

## Combine matrix

| Combine with | When | What crosses the boundary |
|---|---|---|
| `reverse-engineering` | Always prerequisite: triage, packer decision, dynamic confirmation, protection notes | Identity card + family-relevant observations in; normalized models + traces back into notes with confidence |
| `ghidra-rea-workbench` | Scripted lift/CFG/string exports and per-run reproducible views | Pinned exports supply disassembly/CFG/indexes; normalized artifacts re-imported only as derived, hash-labelled stages |
| `cracking-workflow` | Normalization output becomes an intervention (patch/hook/forged input) | Decision triples + coverage intervals + downstream consumption; ranking decides emit form (notes vs procedure) |
| `rea-integration` | Recovered sites (decrypt loops, resolvers, simplified decision points) must survive rebuilds | Pattern records anchored at normalized/confirmed sites; string/import tables as dated derived artifacts per build hash |
| `frida-instrumentation` | Decrypt/resolver observation vectors; hook interventions inside covered regions | Hooks at decrypt exits / resolver returns produce the traces that promote inferred rows to observed |
| `il2cpp-decrypt-gc` | "Encrypted" values are GC handles/XOR fields, not obfuscator string crypto | Algorithm recovery replaces string-decrypt normalization for those values; anchors may still be recorded |
| `auto-assembler` | CE-side verification of normalized-site patterns in a live lab target | AOB patterns from recovered sites; CE agreement counts as a second method in verified lines |
