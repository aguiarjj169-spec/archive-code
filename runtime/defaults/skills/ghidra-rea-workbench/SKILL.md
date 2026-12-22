---
id: ghidra-rea-workbench
name: ghidra-rea-workbench
description: Ghidra headless REA workbench — analyzeHeadless pipelines, scripting, decompiler output, function/vtable/struct recovery, call-graph and patch-diff exports feeding REA records. Trigger on Ghidra, REA, headless analysis, decompile pipeline, analyzeHeadless, function recovery.
---

# Ghidra REA Workbench

## Goal

Make Ghidra a reproducible production line instead of a place an analyst clicks: hash-first sample intake, pinned project/import options, scripted `analyzeHeadless` runs, versioned script exports, recovered functions/vtables/structures with evidence, call graphs and patch-diffs between builds — and an output that `rea-integration` can admit without re-asking the analyst what a number means. The workbench inherits its contracts unchanged from the source pack: SHA-256 before mapping, VA/RVA/file-offset triples for every load-bearing address, behaviour-based names with `FUN_xxx` kept until evidence arrives, confidence per claim (observed / inferred / guessed), and dynamic confirmation before a static claim is treated as settled. Ghidra automates the *repetition* of that method; it does not replace any step of it. A decompile export with no sample hash, tool version, option set, and script version is not evidence — it is a screenshot.

## Reference repositories and tools

Only canonical tools already referenced in the source skills or vendor documentation appear here:

- **Ghidra (NSA)** — decompiler and headless analysis; `analyzeHeadless` scripting is the reproducibility backbone (`reverse-engineering`). Vendor docs for headless invocation, auto-analysis options, decompiler calling conventions, and the Java/GhidraScript API are the primary references; read them for mechanism, not recipes.
- **`reverse-engineering` (this pack)** — producer contract this workbench implements mechanically: lab layout `C:\lab\<sample>-<hash8>\` with `original\ work\ notes.md exports\ traces\`, identity card before decompiler, rename-by-behaviour, protection notes separated from bypass notes, hand-off artifact format.
- **`rea-integration` (this pack)** — consumer contract: pattern records (`name`, `pattern`, `rva_resolve`, `fallback`, `verified`), two independent anchors per critical address, versioned headers `offsets_<YYYY-MM>-<hash8>.h`, scanner harness + never-hardcoded-VA rule. Every workbench export is shaped to be admitted there.
- **`cracking-workflow` (this pack)** — decision-point record format (fileoff/VA/RVA, original bytes, consumed inputs, failure destination, integrity coverage, downstream consumption). Patch-diff output feeds this record; the workbench locates and proves bytes, the cracking workflow ranks interventions.
- **Microsoft Learn PE/COFF specification** — section table, data directories, import/TLS descriptors; grounds every RVA↔file-offset conversion independently of the decompiler.
- **Detect It Easy, PE-bear / CFF Explorer** — triage fingerprints and independent RVA↔file-offset derivation; observations recorded raw, packer names recorded as inference.
- **x64dbg** — dynamic confirmation vector in the source method; workbench breakpoint lists are generated *from* exported triples so traces can be replayed on a fresh copy.
- **`frida-instrumentation` (this pack)** — second-method runtime confirmation when debuggers are fought; scripted workbench exports supply RVAs it hooks.
- **`auto-assembler` (this pack)** — Cheat Engine AOB transport format and `aobscanmodule` semantics for pattern authoring/verification on the bench side.
- **PyGhidra (Ghidra vendor bridge)** — mentioned only as an alternate scripting surface over the same Ghidra APIs where a lab has already pinned it. It is not part of the source pack's core method: the canonical scripts in this skill are Java/GhidraScript because the source worked example (`DecompileToFile.java`) is Java. A PyGhidra script must satisfy the same pinning rules (version recorded, hash-gated, output headered) or it is not workbench evidence.

## Prerequisites and environment matrix

The matrix is filled in the notes header *before* the first import. A run whose row cannot be filled has an open question, not a footnote. Tool upgrades mid-investigation are recorded with both versions; claims produced under each are labelled, because silently upgrading Ghidra halfway through a rename pass manufactures "the function moved" folklore (source `reverse-engineering` environment discipline).

| Layer | Clean native PE (.exe/.dll) | Packed / obfuscated sample | .NET / mixed sample | Driver / kernel-adjacent sample |
|---|---|---|---|---|
| Sample intake | Copy to `original\`, SHA-256 + size, source path/date; verify copy hashes identically | Same, plus snapshot before unpacking work; packed hash and any dump hash kept distinct forever | Same; record target framework string and entry token | Same; record signer thumbprint if present, load method for test environment |
| Execution env | Analysis on host is static-only; execution only in disposable VM, snapshot `clean` before first run | VM pinned with hypervisor/tooling visibility recorded; expect anti-VM/anti-debug probes | VM; managed debugger matches runtime major version | Dedicated test VM/machine; known-good boot snapshot before any load |
| Ghidra pin | Version + build, JDK version `analyzeHeadless` requires, project path, auto-analysis option set exported to `exports\` | Same; record that stub analysis is expected until unpack stage | Same; note which claims come from managed view vs native view | Same; kernel SDK/header version recorded for struct sizes |
| Import options | Image base as linked, PDB presence + age/GUID match, relocation/ASLR state, loader used | Same; entropy + import-count observations from identity card attached | Same; metadata/MVIDs recorded | Same; PDB match is load-bearing — mismatched PDB produces confidently wrong names |
| Script pin | Every `-postScript`/`-preScript` file under `scripts\` with version/date; script path passed explicitly, never defaulted from memory | Same; unpack-stage scripts labelled derived-artifact producers | Same | Same |
| Output contract | `exports\` per run: import log, decompile `.c`, function index, call edges, notes header (hash/ghidra/date/analyst) | Same, plus dump-relative vs sample-relative address labelling | Same, plus view provenance per claim | Same |
| Consumer gate | Admissible to `rea-integration` only with hash + triples + confidence | Consumer receives unpacked-stage records only, dump hash as parent | Consumer receives behaviour claims, not metadata guesses | Consumer receives PDB-cross-checked names only |

Invariants across every column: copies only (original path is never the import path); one sample build per lab directory (`<sample>-<hash8>`); notes header on the first line of every export (`sample sha256: … ghidra: … date: … analyst: …`); addresses as triples, never VA alone, because ASLR/rebase orphans VA-only notes exactly as the source method warns. Network state of any VM used for confirmation is recorded (host-only / none / proxied), because license/update/telemetry paths branch on connectivity and an offline trace does not describe the online path.

Project setup discipline: one Ghidra project per lab sample-build (`C:\lab\<sample>-<hash8>\proj\SampleProj`) so a project never accumulates two builds' symbols. When a new build arrives, a *new* project is created beside the old one — migration of names/structs between projects is done by scripted, reviewed transfer (see patch-diff workflow), never by opening the new binary inside the old project and letting stale symbols sit on new code. Project backup/archive is an export step: a `.gpr`/archive copy plus the exported index (below) is what survives a workstation rebuild; the binary project alone is not a hand-off artifact another engineer can audit without the same Ghidra version.

## Workflow / playbook

Ordered; do not skip triage, and do not let a later stage silently rewrite an earlier record — append corrections with evidence.

1. **Intake and hash (source step 1).** Copy sample to `<lab>\original\`, hash source and copy, confirm equality, snapshot VM `clean`. Record SHA-256, size, source, date in `notes.md`. Everything downstream cites this hash; hash-less findings are rejected at the `rea-integration` gate, so reject them here first.
2. **Identity card before opening Ghidra (source step 2).** Format/architecture/entropy/imports/exports/strings/TLS/overlay/packer fingerprint read from headers and PE tooling, with raw observations beside every inference. This card chooses the import option set and decides whether static mapping describes the program or only a packer stub. Renaming before this decision is negative progress.
3. **Create project, import under recorded options.** Headless or GUI import of the `work\` copy into the per-build project. Record Ghidra build, JDK, option set (save the analyzer options file), image base as linked, PDB match verdict. Save the import log to `exports\import_<hash8>.log` — it is evidence, not console noise.
4. **First headless pass: analyze + baseline exports.** Run `analyzeHeadless` with `-import`, no post-script yet on first contact if analysis options need inspection, then a pinned export pass (Worked example 1). Baseline exports: function index (name, VA, RVA, file offset, size, signature hypothesis), external/call edges, strings with xrefs, imports resolved. These CSV/JSON indexes — not raw `.c` dumps — are the machine-readable layer the rest of the workbench consumes.
5. **Entry-flow map.** From the documented entry point plus TLS callbacks in directory order, follow CRT/init to the main-equivalent. Rename by observed behaviour only; unknowns stay `FUN_xxx`. Mark every external call resolved, and for `GetProcAddress` chains record the string/hash the sample uses — packer stubs and encrypted-import families live here (triage for `deobfuscation` when this stage finds them).
6. **Function recovery pass (script-assisted, human-judged).** Auto-analysis splits/merges are hypotheses. Recovery work, in order: (a) fix calling conventions at load-bearing functions first — a wrong convention silently mislabels every argument downstream; (b) re-split giant functions (packed stub symptom, or genuine merged code) only at evidence points: indirect-call targets, exception/eh frames, vtable slots, duplicated prologues; (c) recover functions auto-analysis missed (obfuscated/unreachable-by-fallthrough code) via call-target and vtable evidence, recording *how* each recovered function was found; (d) thunk/import-thunk labelling kept distinct from real bodies. Every change is recorded in the function index diff between export runs — the diff *is* the audit trail.
7. **Vtable recovery.** Locate vtables from constructor use sites (pointer stores predicated on an object allocation/init), not by scanning for pointer-shaped data alone — data-region pointer runs are candidates until a virtual call site (`call [rax+off]`) or constructor store confirms. For each confirmed vtable: record RVA, slot count actually evidenced, per-slot target triple + confidence, and the call sites per slot. Slots with no call site and no constructor evidence stay `unconfirmed_slot_N` — naming them from data shape alone poisons every derived-class struct built on them. RTTI/complete-object-locator evidence, when present, is recorded with its address and treated as a claim to cross-check against call sites, not as a naming oracle.
8. **Struct recovery at use sites.** A field earns a name/type when a read/write site shows its role (index, flag, pointer, length). Define incrementally in the project; export the struct definitions to `exports\structs_<hash8>.h` with per-field use-site citations. Wrong field types poison every decompiled view touching them, so pointer-vs-integer and flag-vs-enum decisions get dynamic confirmation (step 11) before promotion to `rea-integration` headers. Structs in exports carry the build hash8 in the filename; a struct copied across builds without re-evidence is a candidate, never a fact.
9. **Decompiler output management.** Decompiled `.c` is a *view*, regenerated per run, never hand-edited as source of truth. Rules: exports land in `exports\decomp\<hash8>\` per run (never overwritten in place — a rerun creates a sibling directory so diffs survive); every file header carries sample hash, Ghidra build, script version, and export date; function selection for export is by the function index (task-relevant set), not "export everything" dumps nobody diffs; invented parameter types are hypotheses — where a type decides a load-bearing claim, disassembly wins or a trace confirms, and the notes say which side won and at what address. Hand corrections live in the project (renames, types, structs), which re-exports; corrections pasted into exported `.c` are lost on rerun and forbidden as the record.
10. **Call-graph exports.** Export edges from the project (caller → callee triples, call kind direct/indirect/vtable/import, site address) to `exports\callgraph_<hash8>.csv`. Build the *task-relevant* subgraph (protocol, crypto, license checks, rendering — the source examples) rather than publishing the whole graph as insight. Indirect and vtable edges are labelled with their evidence (step 7) or marked unresolved-target; an unresolved indirect edge presented as resolved is worse than no edge. Call graphs are the input to `cracking-workflow` decision-point tracing (callers → comparison → source) and to `rea-integration` anchor selection (distinctive neighbours of confirmed sites).
11. **Dynamic confirmation pass.** Generate the breakpoint list *from* exported triples (source Worked example 2 pattern): one entry per load-bearing static claim, VA for the pinned debugger session + RVA in notes, condition/log expression, script saved to `traces\` with x64dbg build recorded. Traces contradicting static claims *delete* the claim (replaced by traced behaviour with citation), never averaged. A breakpoint that never fires offline is a finding ("not reached offline; connectivity path suspected"), recorded and routed, not silently dropped.
12. **Patch-diff between builds.** When build N+1 arrives: hash it, new lab dir/project, import under the *same recorded option set*, export the same indexes, then diff (Worked example 2): function-by-behaviour matching (signature shape, callees, constants, strings) rather than address proximity; struct diff; call-edge diff around changed functions. Output is a diff report listing: matched functions (old triple → new triple, confidence), moved/changed functions, new/dead functions, struct field moves with use-site evidence. This report is the work list for `rea-integration` refresh — RE effort goes to unresolved records only, per that skill's drill. Address proximity matching is forbidden as sole evidence: compilers reorder, and nearest-address is the classic wrong-but-plausible match.
13. **Hand-off assembly.** `notes.md` (header, identity card, triples, confidence), function index, struct header, call-graph CSV, decompile of key functions, diff report if a prior build exists, traces pointer list, script versions. Run the verification harness. Gate: another engineer, given only the lab directory, re-derives the identity card and one triple without asking the author.

Sequencing traps: upgrading Ghidra mid-rename-pass; exporting decompile before fixing calling conventions at load-bearing functions; recovering structs from decompiler-invented types without use-site evidence; treating a patch-diff "matched" row as observed when the matcher only compared addresses; saving exports over previous runs so the only copy of last build's evidence is destroyed by this run.

## Worked example 1 — pinned headless pipeline (import, analyse, export indexes + key decompile)

PowerShell, run on the analyst host (static analysis never executes the sample). Shape follows the source headless example exactly, extended with pre-flight pinning and index exports. Script bodies are Java GhidraScript in `<lab>\scripts\`; keep them versioned there.

```powershell
$lab = "C:\lab\gameclient-a1b2c3d4"
$sample = "$lab\work\gameclient.exe"
# 0. Hash gate: refuse to run against a sample the notes do not describe.
$hash = (Get-FileHash $sample -Algorithm SHA256).Hash.ToLower()
if ($hash -notlike "a1b2c3d4*") { throw "hash mismatch: notes describe a1b2c3d4, file is $hash" }
"$env:GHIDRA_HOME\support\analyzeHeadless.bat" | Out-Null
& "$env:GHIDRA_HOME\support\analyzeHeadless.bat" "$lab\proj" SampleProj `
  -import $sample `
  -scriptPath "$lab\scripts" `
  -preScript "AssertImageBase.java" `
  -postScript "ExportIndexes.java" `
  -postScript "DecompileKeyFunctions.java" `
  -log "$lab\exports\headless_<date>.log" `
  -deleteProject:$false
# Check every export header before trusting it:
Get-Content "$lab\exports\decomp\a1b2c3d4\*.c" -TotalCount 4
```

`ExportIndexes.java` (GhidraScript, sketch of the exact contract — adapt API calls to the pinned Ghidra build's docs and record that build): iterate `FunctionManager`, write `functions_<hash8>.csv` rows `name,va,rva,fileoff,size,caller_count,confidence`; iterate references for `callgraph_<hash8>.csv` rows `caller_rva,site_rva,callee_rva,kind`; write `imports_<hash8>.txt` resolved externals; print a header block into every file: sample SHA-256, Ghidra version (`GhidraApplication.getVersion()` equivalent for the pinned build), script name+version, UTC date, analyst id. RVA = VA − imageBase; file offset via the section mapping function shared with `pe_card.py` logic (section table from the sample bytes, `rawptr + (rva − vaddr)`), cross-checked once against PE-bear and the check recorded. File-offset conversion inside Java must handle `rva` in virtual-size-vs-raw-size gaps by returning `unmapped` — an invented offset is worse than a blank, because blanks are visible in review.

Acceptance checks for the run: import log shows the recorded option set and PDB verdict; function index row count is sane against the identity card (a near-zero function count on a large clean binary = analysis failure, investigate before proceeding); every export header hash equals the gate hash; `-deleteProject` is *not* used during active investigation (project persists for renames/structs) — the source example's `-deleteProject` is for one-shot reproducible dumps, and the choice is recorded either way.

## Worked example 2 — patch-diff + call-graph slice for a game update

Scenario: `rea-integration` harness reports 3 unresolved records on build `e5f6a7b8` (previous `a1b2c3d4`). The workbench diff produces the RE work list; no RE time is spent on the 31 records that already resolve.

Stage A — matched indexes (Python, reads exported CSVs only; never executes either binary):

```python
#!/usr/bin/env python3
"""Diff two ExportIndexes function CSVs. Matching evidence: name(if renamed),
signature shape, callee RVA set size, string xrefs -- never address proximity alone."""
import csv, sys
from pathlib import Path

def load(p):
    rows = list(csv.DictReader(Path(p).open(newline="", encoding="utf-8")))
    return {r["name"]: r for r in rows}, rows

old_by_name, old_rows = load(sys.argv[1])   # functions_a1b2c3d4.csv
new_by_name, new_rows = load(sys.argv[2])   # functions_e5f6a7b8.csv
for name in sorted(set(old_by_name) & set(new_by_name)):
    o, n = old_by_name[name], new_by_name[name]
    moved = o["rva"] != n["rva"]
    print(f"{'MOVED' if moved else 'SAME '} {name:32s} {o['rva']} -> {n['rva']} "
          f"size {o['size']}->{n['size']} callers {o['caller_count']}->{n['caller_count']}")
print("-- only in old:", sorted(set(old_by_name) - set(new_by_name))[:20])
print("-- only in new:", sorted(set(new_by_name) - set(old_by_name))[:20])
```

Stage B — human judgement on the diff output, recorded per row: a `MOVED` row with same name + same size + same caller count is *inferred-matched* until a call-graph slice (callers of the old RVA vs callers of the new RVA, exported CSV filtered on those nodes) or a distinctive-constant/string check confirms identity; size-changed or caller-changed rows get a decompile side-by-side of the two bodies in `exports\decomp\<hash8>\` dirs, and the diff report cites the differing instructions by RVA. Vtable-bearing functions: slot-target moves are checked slot-by-slot, because one slot's target moving does not license renumbering the class. Struct diffs follow the `rea-integration` header-diff reading practice: moved-field count should approximate unresolved-record count; a large discrepancy means wrong-but-plausible matches and the drill stops.

Stage C — output records, in `rea-integration` contract format, e.g. for a RIP-relative global whose containing function moved:

```
name:        WorldToGameInstancePtr
pattern:     48 8B 05 ?? ?? ?? ?? 48 85 C0 74 ??    (re-extracted at new site, uniqueness proven)
rva_resolve: match+7+disp32 -> target RVA
anchor2:     <second use site pattern, independent bytes>
fallback:    manual RVA <new target> for build e5f6a7b8 only
verified:    <date>, build sha256 e5f6a7b8…, ghidra <build> ExportIndexes vN, diff-matched + frida/CE agreed
```

The `verified` line is where workbench provenance lives: which Ghidra build, which script version, which diff evidence, which second method. A record whose verification predates the current build is a candidate until refresh re-verifies it — the workbench's job is to make that re-verification a diff, not a rediscovery.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Headless export empty/paneless, GUI looks fine | Script path/version mismatch, or option set differs from interactive session | Pin `-scriptPath` explicitly; diff recorded option set vs GUI defaults; check `<lab>\exports\headless_*.log` first |
| Function count collapses after Ghidra upgrade | New analyzer defaults split/merge differently; stale project symbols on new analysis | New per-build project under recorded options; never silently convert an in-progress project across versions mid-pass |
| Arg counts in decompile disagree with traces | Decompiler-invented types / wrong calling convention assumption | Trust trace (source rule); fix convention at that function, re-export dependents, record which side won |
| Patch-diff matches a function to a neighbour | Address-proximity or name-only matching | Require ≥2 evidence kinds (callees, constants, strings, callers); mark single-evidence matches inferred |
| Vtable slot names wrong on derived class | Vtable named from data shape, slots never call-site-confirmed | Demote unconfirmed slots to `unconfirmed_slot_N`; confirm via constructor stores / virtual call sites |
| Struct field type breaks every consumer view | Type guessed from one use site, propagated by export | Re-derive at all use sites; dynamic-confirm pointer/flag fields before `rea-integration` promotion |
| RVA↔file-offset disagrees with PE-bear | Virtual vs raw size gap mishandled, or one tool misread section table | Hand-derive from section bytes (`pe_card.py` pattern); record tool quirk in notes |
| `FUN_xxx` renamed everywhere but names feel invented | Renaming by hope under deadline pressure | Revert to `FUN_xxx` where evidence pointer is absent; names require behaviour evidence + citation |
| Second build imported into first build's project | Project-per-build rule violated; stale symbols mask new code | Fresh project per hash8; transfer names by reviewed scripted diff only |
| Export `.c` edited by hand, rerun loses fixes | Decompile treated as source of truth | Move corrections into project (rename/type/struct), re-export; ban hand-edits in exported files |
| Breakpoints from triples never fire | Wrong build hash, VA-only addressing, or offline path divergence | Verify hash + base; carry RVA in notes; record not-reached as finding, check connectivity branch |

## Anti-patterns and pitfalls

- **GUI-only analysis with no script.** Anything done by clicking and not recorded in a script/index export cannot be replayed, diffed, or handed off. GUI is for judgement; scripts are for evidence.
- **Renaming by hope / by PDB guess.** Mismatched PDB (wrong age/GUID) yields confidently wrong names; guessed names poison later sessions and `rea-integration` records built on them.
- **Decompiler types as ground truth.** Ghidra invents parameter/struct types from usage. Every load-bearing type decision is cross-checked against disassembly or a trace, with the winner recorded.
- **One project, many builds.** Stale symbols on new code produce plausible, wrong mappings — the failure mode patch-diff exists to prevent.
- **Overwriting exports.** Each run writes a new dated/hash8 directory. Destroying last run's export destroys the diff baseline.
- **Whole-program decompile dumps.** Unfiltered dumps bury the task-relevant functions and are never reviewed; select by function index against the task (protocol/crypto/license/rendering).
- **Address-proximity patch matching.** Compilers reorder; proximity is a hint for where to look, never evidence of identity.
- **Vtable naming from pointer-shape scanning alone.** Unconfirmed slots stay unconfirmed until a constructor store or virtual call site evidences them.
- **Struct copying across builds without re-evidence.** A moved field with a stale struct reads garbage confidently downstream.
- **Unpinned scripts.** A post-script whose version is unrecorded makes the export irreproducible; script files live in `<lab>\scripts\` and are cited in headers.

## Verification harness / checklist

Run before hand-off; every line checkable from the lab directory alone:

- [ ] `original\` hash equals notes/export headers; `work\` hash recorded separately; per-build lab dir + project named by hash8.
- [ ] Identity card present with raw observations beside inferences; packer decision made before rename effort.
- [ ] Import log + option set + PDB verdict saved in `exports\`; Ghidra/JDK/script versions in every export header.
- [ ] Every load-bearing address as VA + RVA + file offset, conversion derivable from the section table and spot-checked in PE-bear/`pe_card.py`.
- [ ] No guessed renames: behaviour-based names or `FUN_xxx`; confidence per claim marked.
- [ ] Calling conventions fixed at load-bearing functions; decompiler types cross-checked vs disassembly/trace with winner recorded.
- [ ] Vtable slots: confirmed (constructor/call-site evidence cited) vs `unconfirmed_slot_N` explicitly separated.
- [ ] Struct fields: named/typed only with use-site evidence; pointer/flag decisions dynamically confirmed before promotion.
- [ ] Call-graph CSV: indirect/vtable edges labelled with evidence or marked unresolved-target.
- [ ] Decompile exports: per-run directories, headers complete, no hand-edits as record; corrections live in project.
- [ ] Dynamic traces confirm entry flow + key arguments; contradicted claims deleted with trace citation; not-reached breakpoints recorded as findings.
- [ ] Patch-diff (when prior build exists): match evidence per row, struct diff reviewed, report cites differing instructions by RVA.
- [ ] Handoff re-derivable: second analyst reproduces identity card + one triple + one record from lab dir alone.

## Limits and failure modes

- **Packed/obfuscated samples cap the workbench.** Until the stub is unpacked (separate named task; `deobfuscation` for triage limits), indexes and graphs describe the stub. Exports must label the stage; rename effort on stub code is negative progress.
- **Auto-analysis is a hypothesis generator.** Splits, merges, conventions, and types are all revisable; workbench discipline is what keeps revisions auditable (index diffs between runs), not what makes first-pass output true.
- **Patch-diff matching degrades under heavy recompilation.** Inlining, outlining, and LTO can erase the evidence kinds matching relies on; the honest output for such rows is "unmatched — RE pass required," feeding the `rea-integration` unresolved list, not a forced match.
- **Decompiler output is per-version.** The same binary decompiles differently across Ghidra builds; cross-version decompile diffs are tool diffs until proven semantic. Pin versions per build lineage.
- **Headless ≠ semantics-free.** `analyzeHeadless` does not execute the sample, but scripts run with analyst-host privileges and parse attacker-controlled bytes — run in the lab VM/host discipline the source method requires for tooling, and hash-gate inputs.
- **Scale limits.** Whole-program exports and naive graph dumps hit practical limits on large binaries; task-relevant slicing is a requirement, not an optimisation nicety.
- **Managed/native disagreement.** In mixed samples, managed metadata and native view describe different entry behaviour; every claim carries its view provenance.

## Combine matrix

| Combine with | When | What crosses the boundary |
|---|---|---|
| `reverse-engineering` | Always the producer method: triage, lab layout, dynamic confirmation, hand-off format | Identity card + hashes select import options; workbench exports implement its hand-off artifact mechanically |
| `rea-integration` | Findings become pipeline records; updates trigger refresh | Function index + triples + structs → pattern records with `verified` provenance (Ghidra build, script version, diff evidence); diff report = refresh work list |
| `cracking-workflow` | Decision points found in decompile/call graph need intervention ranking | Decision triples + bytes → decision records; patch procedures carry original-bytes assertions derived from workbench exports |
| `deobfuscation` | Identity card / import stage shows flattening, MBA, VM, encrypted imports/strings | Workbench supplies clean indexes of the *host* binary; deobfuscation supplies normalized notes/patches; re-import normalized artifacts as derived, hash-labelled stages |
| `frida-instrumentation` | Runtime confirmation of workbench RVAs, anti-debug fights | Exported RVAs + breakpoint lists → hooks; trace logs delete/confirm static claims back in the project |
| `auto-assembler` | CE-side AOB authoring/verification of exported patterns | Confirmed sites → patterns proven unique in CE bench before entering records |
| `il2cpp-decrypt-gc` | Encrypted pointers masquerading as struct fields | Workbench marks decryption-site functions; GC-handle explanation replaces plain struct reading for those fields |
