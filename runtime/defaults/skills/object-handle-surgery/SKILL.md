---
id: object-handle-surgery
name: object-handle-surgery
description: Object Manager and handle table surgery for PPL and protected targets. Trigger on handle table, EPROCESS, Object Manager, PPL, protected process.
---

# Object Handle Surgery

## Goal
Read and, in controlled lab work, adjust an EPROCESS handle table: enumerate who holds what access to a protected process, understand why usermode `OpenProcess` fails under PPL, and clean up handle exposure without corrupting the table.

## Reference repositories and pages
- Microsoft Learn: Protected Process Light (PPL), `PsIsProtectedProcess`, handle access rights — the policy layer above the raw table
- Process Hacker / System Informer source (processhacker) — handle-table enumeration UI and `NtQuerySystemInformation` handle snapshots for lab comparison
- Geoff Chappell and Process Explorer documentation on EPROCESS/handle-table layouts — offsets are per-build; never hardcode without `ntoskrnl` symbols for the exact target build
- `callback-stripper` (this pack) — the ObRegisterCallbacks side of the same fight

## Background in one paragraph
Every process owns a handle table (pointed to by `EPROCESS.ObjectTable`) whose entries map handle values to `EXHANDLE` records referencing objects (`KPROCESS`, file, section, …) with granted-access masks. Whether a caller may open a target is decided before the table is consulted: ObRegisterCallbacks can grant/deny, and PPL signer levels gate non-caller processes by capability. Kernel code at sufficient privilege walks the table directly — which is precisely why table writes are bugcheck-grade surgery.

## Workflow
1. **Snapshot first (read-only).** From a lab driver or WinDbg: resolve `EPROCESS` for the target, walk `ObjectTable` via `ExpLookupHandleTableEntry`-equivalent logic for the build, and dump handle → object type, granted access, referencer process. Compare against a usermode snapshot (`SystemHandleInformation`) to see what the kernel hides from user mode.
2. **Classify exposure.** Which processes hold `PROCESS_VM_READ/WRITE/OPERATION` on the target? Which of those does the AC own? That list — not guesswork — decides whether surgery is even the right tool (often callback stripping is cleaner).
3. **PPL check.** Read the target's protection (`PsIsProtectedProcess`, signer level). If PPL blocks the intended caller, decide explicitly: operate from an already-privileged kernel path (and obey policy), or pick a target/approach that does not fight PPL. Do not "temporarily" strip protection bits and forget — PatchGuard and AC integrity watch them.
4. **Minimum edit.** If an edit is justified in lab: adjust granted-access masks or close specific entries, one entry at a time, snapshotting before/after. Never zero entries wholesale: the object manager recycles handle slots, and a stale zero becomes a use-after-free with extra steps.
5. **Restore and document.** Every mask change is logged with handle, object, old/new access; restore on unload or leave a signed note in the ship README. Handle tables are shared kernel state — other drivers (including the AC's) read them too.

## Worked example (enumeration sketch)
```
// Lab sketch, offsets resolved from symbols for the exact build — illustrative.
HANDLE_ENTRY* table = ExpLookupHandleTableEntry(target-eprocess->ObjectTable, handle);
if (table && table->Object == target_process_object) {
  // granted access lives in the entry's access mask; log before touching.
  LogHandleExposure(owner_pid, handle, table->GrantedAccess);
}
```
The deliverable of this skill in most engagements is the exposure list from step 2, not an edit.

## Pitfalls and limits
- **Random entry zeroing = bugcheck risk.** Reused slots, rundown protection, and reference counts make blind writes a crash schedule, not a technique.
- **Usemode `OpenProcess` success proves nothing.** It proves the caller passed Ob/ PPL policy at that instant; it says nothing about AC callbacks observing the handle afterwards.
- **Offsets are per-build.** An EPROCESS layout from Windows 10 22H2 applied to 11 23H2 is a BSOD with confidence. Resolve via PDB every time.
- **PPL is policy, not a bug.** Fighting it from kernel still leaves signer checks, PG, and callback telemetry looking at the same table.

## Verify
- Before/after handle snapshots diff to exactly the intended entries.
- No bugcheck under Driver Verifier handle-table stress in lab (open/close churn while patched).
- The lab note records build number, symbol source, and every mask changed.

## Combine with
`callback-stripper` (the policy side), `kernel-ac-study` (how AC uses the table), `ring0-kernel-cheat` (bring-up order). Load this skill when the question is specifically about handles/PPL, not for generic kernel work.

## Maturity appendix — object-handle-surgery

### Prerequisites and environment matrix
Handle surgery is bugcheck-grade work on shared kernel state. The matrix below is the minimum record that makes any handle observation interpretable or reproducible. Skipping rows does not make the work faster; it makes crashes unexplainable.

| Item | How to obtain | Why it gates handle work |
|---|---|---|
| Windows build + `ntoskrnl` file version | `winver`; version tab on `C:\Windows\System32\ntoskrnl.exe` | `EPROCESS.ObjectTable`, handle-table entry layout, and granted-access field offsets are per-build. One row here decides which PDB struct pack applies. |
| Symbol source + cleanliness | WinDbg symbol path to the Microsoft symbol server; `!sym noisy` run, `dt nt!_EPROCESS` sanity | Offsets without matching symbols are guesses. Record symbol server and whether the load was clean for this build. |
| Target process identity | PID, image path, session, integrity level, protection state (below) | Handle policy is per-caller/target pair; "the game process" without PID/session/protection is not a target specification. |
| Target protection level | Debugger inspection of the EPROCESS protection field (`PsProtectedSigner`-class decoding via symbols for the build) | PPL signer level decides which callers policy allows before any table is consulted. Record signer + scope values as decoded for this build. |
| Caller identity | Your lab caller's PID, image, signer/protection, driver load path | Exposure analysis is meaningless without knowing which side of the policy check your caller sits on. |
| Existing Ob callback registrations | Debugger enumeration of callback lists for the build (`!obcallback`-class extensions where available, or symbol-guided list walk), AC driver presence | Whether a callback pre-grants, strips, or denies determines if table surgery is even the relevant layer. |
| AC presence on the machine | AC driver/service names + versions (lab inventory) | The AC reads the same table; edits are observable by a second party. Inventory before edits, not after anomalies. |
| Debugger + snapshot capability | KD to lab VM; VM snapshot before any write test | Handle-table writes that fault do not leave a responsive guest. Recovery must be external. |
| Driver Verifier availability | Verifier GUI/`verifier.exe` in the lab VM, handle-tracking options known | Verifier handle checks are the stress harness for any edit claim (Verification section). |

Vocabulary floor before touching the table: `EXHANDLE` encoding (index shifted/tagged into the handle value), handle-table levels (single-level vs multi-level tables as table size grows — the lookup logic differs and your walker must match the build's), rundown protection on table entries, object reference counting (`ObReferenceObject*` discipline and what a zeroed entry does to a live referencer), and the distinction between *granted access in the entry* and *desired access at open time after ObRegisterCallbacks pre-operation processing*. The Microsoft Learn pages on PPL and handle access rights (named in the body) plus Geoff Chappell's EPROCESS/handle write-ups (named in the body, per-build warnings apply) are the reading set; offsets always come from your build's PDB, never from a write-up's table.

### Reference repositories — how to read them
**Microsoft Learn: PPL, `PsIsProtectedProcess`, handle rights.** Read for the policy layer: signer levels, which rights each level gates (token manipulation, VM operations, thread creation are distinct rights with distinct gates), and the documented semantics of `ObRegisterCallbacks` pre/post operations. Extract into notes: right → gate → which kernel API enforces it. This table decides, before any table walk, whether your intended caller is policy-blocked (then surgery on the table does not help and the design must change — see playbook Step 3).

**Process Hacker / System Informer source.** Read for handle-enumeration practice: how usermode handle snapshots are obtained (`NtQuerySystemInformation` with handle-information classes), how object-type names and granted-access masks are decoded for display, and how the tool distinguishes kernel-visible from usermode-visible entries. Use the running tool in the lab as the usermode snapshot baseline your kernel walk is diffed against (Step 1). Note its limitations as a *source*: usermode snapshots are filtered by what the caller may query; absence in the snapshot is not absence in the table.

**Geoff Chappell EPROCESS/handle documentation.** Read for structure archaeology: how `ObjectTable` relates to `EPROCESS`, how handle-table internals evolved across Windows versions, which fields are stable vs build-specific. Treat every offset in any such documentation as a hypothesis keyed to a specific build; confirm against your PDB (`dt`) before use. The value of these references is the *map of what to look for*, never the numbers.

**`ntoskrnl` PDB for the exact lab build (primary source).** `dt nt!_EPROCESS`, `dt nt!_HANDLE_TABLE`, `dt nt!_HANDLE_TABLE_ENTRY`-class types (names per build — resolve via `x nt!*handle*`-style symbol queries in WinDbg rather than memory). Record the struct definitions your lab notes depend on, with build number. When the lab Windows build changes, this reference is re-dumped before any prior offset is reused; see Limits.

**`callback-stripper` (this pack).** The policy-side counterpart: Ob callback registration, pre-operation mask manipulation, removal/neutralization trade-offs. Read its registrations inventory method first; handle surgery questions that are actually callback questions get routed there (playbook Step 3 classification).

Reading order for a new build: PDB structs → policy table (Microsoft Learn) → usermode baseline snapshot → kernel walk. Reversing this order (walking first, understanding later) is how confident, wrong exposure lists get written.

### Implementation/analysis playbook
**Step 1 — Dual snapshot (read-only).** Capture the usermode-visible picture first: handle snapshot for the target's referencers via Process Hacker/System Informer or a lab usermode tool using `SystemHandleInformation`-class queries. Then capture the kernel picture from the debugger/lab driver: resolve target `EPROCESS.ObjectTable`, enumerate entries with build-correct lookup logic (level-aware walk), and for each entry record: handle value (as the owning process sees it), object pointer/type, granted-access mask, owning process (whose table this is). The *diff* between the two snapshots is itself a finding: entries the kernel holds that usermode cannot see, and masks usermode displays that policy filtered. Deliverable of Step 1 is the diff, dated and build-tagged.

**Step 2 — Exposure classification.** From the kernel snapshot, classify every holder of the target process object by granted rights: who holds `PROCESS_VM_READ`, `PROCESS_VM_WRITE`, `PROCESS_VM_OPERATION`, `PROCESS_CREATE_THREAD`, `PROCESS_DUP_HANDLE`, token/query rights. Mark AC-owned referencers (by image/driver attribution from the lab inventory) versus system versus your lab tooling. This classified list — not a technique — is usually the engagement deliverable, and it decides Step 3.

**Step 3 — Policy gate check (decide the layer honestly).** For the access you actually need: (a) Does PPL signer level permit your caller class at all? (b) Does an Ob pre-operation callback rewrite/deny the mask? (c) Is the table entry granting less than policy would allow (prior stripping)? Exactly one of these is your blocker in a given case, and each has a different correct tool: (a) → change design (operate from an already-privileged kernel path under policy, or pick a feature that needs no handle); (b) → `callback-stripper`; (c) → table-level work in Step 4, lab-only. Editing the table to fight (a)/(b) fights the enforcement layer with the data layer; enforcement re-runs on the next open and your edit is both ineffective and observable.

**Step 4 — Minimum, logged, reversible edit (lab only, when Step 3 says table-layer).** Preconditions: snapshot saved, target sacrificial or lab game process only, debugger attached, single-entry scope written down before the write. Rules: adjust granted-access masks or close specific entries one at a time; never zero a page of entries; never edit an entry whose object you have not identified; log handle, owner PID, object type/pointer, old mask, new mask, timestamp/sequence, per edit. After each single edit, re-read the entry through the table walk (not through your cached copy) to confirm the write landed where intended — handle-table slot reuse means "the entry I meant" must be re-verified by object identity, not by index arithmetic alone.

**Step 5 — Reference and rundown discipline.** Any entry edit interacts with live referencers: rundown-protected entries, in-flight opens in other drivers (including the AC's), and object lifetime. Before editing, check whether the entry is rundown-gated in this build's layout and whether the target object could be freed concurrently. The safe lab pattern is: identify → snapshot → single edit → re-walk verify → functional test → document. Batch edits ("fix all entries in a loop") violate this pattern and are the classic path from "worked in demo" to "bugcheck under churn".

**Step 6 — Restore semantics.** Define restore before editing: original masks logged per entry are the restore data. On driver unload, either restore every touched mask or deliberately leave the documented end-state with a signed note in BRINGUP.md explaining why restore-on-unload is unsafe for that machine state (for example, target process lifetime ended). Silent non-restore is a defect: the next engineer inherits a machine whose table differs from stock with no record.

**Step 7 — Verification under churn.** Handle tables are live: processes open/close handles continuously. Any edit claim survives only a churn test — rapid open/close cycling on the target and neighbors while edits are applied, under Driver Verifier handle stress in the lab — with before/after snapshots diffing to exactly the intended entries and no bugcheck. A static test (edit, look, done) proves the write landed; it proves nothing about safety. See Verification harness.

WinDbg handles worth knowing by name (resolve exact syntax for your debugger version at use): `!handle` for a process's handles (with and without the force/kernel variants your version offers — force variants exist precisely because usermode-filtered views hide entries), `!process` for `EPROCESS` and protection decoding, `dt` for struct dumps from PDB, `!obcallback`-class extensions where the environment provides them for callback enumeration. Record which debugger version produced each capture; `!handle` output formats differ across versions and your diff method must match the format you captured.


### Worked Example 1 — Exposure enumeration for a protected game process (deliverable: the list)
Scenario: lab title process runs under PPL-class protection; operator's usermode tool gets `ACCESS_DENIED` on `OpenProcess`. Question posed to this skill: "who actually holds access, and is table surgery even relevant?"

Procedure and record:
1. **Usermode baseline.** Snapshot handles system-wide; filter to entries whose object is the game process object (identified by the tool's process-object matching). Record holders + displayed granted masks. Expected result: AC components and system processes listed; your tool absent; the game process's own handles listed separately (self-references are normal and must not be misread as exposure).
2. **Kernel walk.** In WinDbg on the lab VM: resolve game `EPROCESS` (`!process` by PID), read `ObjectTable`, walk entries level-aware per this build's PDB layout. For each entry in *other* processes' tables pointing at the game process object: owner PID/image, handle value in owner, granted mask decoded to rights names. Cross-check a sample of entries against the usermode snapshot: agreements validate your walker; disagreements are listed (filtered usermode view vs kernel truth) — never silently resolved in favor of either.
3. **Classification.** Bucket holders: AC-owned (image/driver attribution), Windows system (known system images), operator lab tooling, unknown. Rights matrix: attach each bucket to `VM_READ`/`VM_WRITE`/`VM_OPERATION`/`CREATE_THREAD`/`DUP_HANDLE` columns. The unknown bucket is a named open question with an owner, not a footnote.
4. **Policy check (Step 3 routing).** Decode game protection signer/scope from the EPROCESS dump; enumerate Ob pre-operation callbacks targeting process objects (debugger callback listing for this build). Outcomes branch: caller-class blocked by PPL → conclusion is "no handle-based design from this caller; kernel-path feature or read-only physical design (`physical-memory-rw`) — table surgery not applicable"; callback stripping observed → route to `callback-stripper` with the callback inventory attached; masks stripped below policy grant → table-layer candidate, proceed only as a lab experiment under Steps 4–7.

Deliverable (the usual one): dated exposure matrix (holder × rights × attribution × evidence), the policy-routing conclusion, and the Step-1 usermode/kernel diff. No table write has occurred. In most engagements this example *is* the finished work product; the edit path (Example 2) is the exception requiring its own justification.

### Worked Example 2 — Granted-access adjustment on a sacrificial process (lab experiment)
Scenario: sacrificial lab process `labtarget.exe` (not the game, not a system process). A lab driver has legitimately opened a handle whose granted mask lacks `PROCESS_VM_READ`. Step-3 routing concluded table-layer (no PPL block for this caller class on this sacrificial target; no callback rewriting observed). Purpose: validate the walk/edit/verify/restore cycle before any real target discussion.

Procedure:
1. Snapshot: kernel walk records the exact entry (owner, handle, object = labtarget process object, old mask) and the debugger capture is saved to the lab log with build number and PDB source.
2. Single write: adjust only the granted-access bits for `PROCESS_VM_READ` in that entry's mask (mask arithmetic recorded: old value, new value, bits changed). No other field touched; entry's object pointer and flags untouched.
3. Re-walk verify: fresh table walk shows the same handle value now resolves to the same object pointer with the new mask. If object identity differs, slot was recycled — stop, restore nothing (you did not edit the current occupant), and record the race as the finding.
4. Functional test: lab caller performs the now-granted operation (a benign `ReadProcessMemory` of one documented byte from the sacrificial process) and the sacrificial process's own integrity self-check still passes.
5. Churn test: 60 s of rapid handle open/close against sacrificial + neighbor processes (scripted churn in lab) with the edit in place; debugger watches for bugcheck/fault; re-walk shows no unintended drift.
6. Restore: write back the logged old mask, re-walk verify equality with the Step-1 snapshot for every entry touched, churn briefly again, then unload. Final diff vs Step-1 snapshot must be empty; the lab note records the empty-diff result.

Failure modes this example is built to surface safely: slot recycling between snapshot and edit (Step 3 identity check catches it), wrong-level table walk on a large multi-level table (object identity mismatches on verify), and mask-field offset drift after a Windows update (PDB re-dump requirement — the same code path with last build's pack fails Step 3 and must not proceed to Step 2).

### Troubleshooting table
| Symptom | Likely cause | First check | Correct response |
|---|---|---|---|
| `OpenProcess` denied; kernel walk shows full mask granted | Ob pre-operation callback denying/rewriting, or PPL signer gate ahead of the table | Callback inventory; target protection decode | Policy-layer blocker (Step 3): route to callback/PPL design; table edit would not persist or help |
| Usermode snapshot and kernel walk disagree on masks | Usermode view filtered by caller rights; different capture times under churn | Capture timestamps; same-owner sample entries | Kernel walk (same-instant) is truth for the table; usermode snapshot is a filtered projection. Re-capture both back-to-back. |
| Entry object changed between snapshot and edit | Handle slot recycled by owner process churn | Object-pointer identity re-check (Example 2 step 3) | Abort that edit; re-snapshot; this race is normal, not an error to code around blindly |
| Bugcheck soon after a mask edit, in unrelated driver | Live referencer/rundown interaction; object lifetime raced the edit | Bugcheck stack (`!analyze`): which driver, which object type | Restore from log if machine survives; treat as Step-5 discipline failure; no further edits until root-caused in debugger |
| Walker returns garbage object pointers | Wrong build's struct pack; multi-level table walked as single-level | PDB build vs `winver`; table level fields in `dt` dump | Re-dump structs for this build (Laboratory rule: offsets from this build's PDB only); fix walker level logic |
| PPL target: even SYSTEM-class lab caller denied | Signer-level policy, not lack of privilege | Protection decode vs Microsoft Learn rights table | Design change (kernel-path feature/read-only design), documented in routing conclusion; stripping protection bits is out of scope and PG/AC-observable |
| Mask edit "works" until process reopens handle | Policy re-applies on next open (callback re-grants reduced mask) | Fresh open after edit; callback list still registered | Confirms enforcement-layer ownership; table edit was never the controlling layer for opens |
| Verifier flags handle misuse with NO edits applied | Lab driver itself mishandles references | Verifier stop code + allocation tags | Fix lab driver first; Verifier baseline must be clean before edit experiments mean anything |

### Verification harness/checklist
- [ ] Environment matrix complete; struct pack dumped from THIS build's PDB and archived with build number.
- [ ] Dual snapshot captured back-to-back; diff classified (filtered view vs kernel truth), sample entries hand-verified in debugger.
- [ ] Exposure matrix complete: every holder of the target object attributed or explicitly unknown-owned.
- [ ] Step-3 routing conclusion written (PPL / callback / table-layer) with the observation that forced it.
- [ ] If edits performed: per-edit log (handle, owner, object, old/new mask); each edit identity-reverified by re-walk; restore executed or signed exception noted.
- [ ] Post-edit diff vs pre-edit snapshot equals exactly the intended entries — no drift after churn test.
- [ ] Driver Verifier handle stress run (churn while patched) with no bugcheck; verifier baseline (no edits) also clean.
- [ ] Lab note records: build, symbol source, debugger version, every mask changed, restore outcome. Note archived per machine/build; never edited to retroactively cover a new build.

### Limits and failure modes
**Per-build layout risk is the dominant limit.** Handle-table internals, entry flags, rundown fields, and multi-level thresholds change across Windows releases. Every offset, struct definition, and walker in a lab note is keyed to one build; the re-qualification drill after any Windows update is: re-dump PDB structs, re-run read-only enumeration (Example 1), diff walker output sanity (known entries must still resolve), only then consider writes. Skipping straight to writes on a new build with last build's pack is the fastest reproducible bugcheck in this skill's repertoire.

**Policy-vs-data limit.** The table stores outcomes; policy (PPL signer checks, ObRegisterCallbacks) produces them. Surgery on stored outcomes cannot defeat a live policy layer that re-decides on every open, and fights that insist on trying leave edits that are simultaneously ineffective and maximally observable (the AC reads the same table — exposure from the other direction). Correct layer selection (Step 3) is the skill; the write itself is the easy part.

**Concurrency limit.** Handle tables mutate constantly under normal system load. Every snapshot is a sample, every edit races churn. Workflows that pretend otherwise (batch edits, long-lived cached entry pointers, index-only identity) fail under exactly the load real targets generate. The identity-by-object re-verification pattern (Example 2) is not paranoia; it is the minimum viable correctness condition.

**Protection-integrancy limit.** PPL protection fields and callback lists are watched by PatchGuard-class integrity and by AC telemetry. Designs that strip protection bits or unregister callbacks to "make handle work easier" trade a classified, documented routing decision for an integrity event. This skill's scope is enumeration, classification, and — in the lab — minimal logged mask work; protection stripping belongs to no skill in this pack and appears here only as a named non-goal.

**Usemode-success fallacy (restated operationally).** A successful `OpenProcess` from your lab caller proves policy allowed that open at that instant. It does not prove the AC did not observe it (callback post-operation logging is the normal design), does not prove the handle remains valid under AC stripping, and does not transfer across builds. Lab notes must grade OpenProcess results as single-instant policy samples.


## Combine matrix
| Need | Combine with | Why |
|---|---|---|
| Callback-side policy (the layer that usually owns the blocker) | `callback-stripper` | ObRegisterCallbacks inventory, pre-operation semantics, neutralization trade-offs |
| How kernel ACs use the table (stripping, enumeration) | `kernel-ac-study` | Handle-protection mechanism classification and verdict matrices |
| Handle-free feature designs when policy closes the handle path | `physical-memory-rw` | CR3-walk reads need no handle at all — often the correct Step-3 conclusion |
| Ring-0 bring-up order and lab driver hygiene for the enumerating driver | `ring0-kernel-cheat` | Load/verify/teardown discipline around any table-touching code |
| Per-title layer placement of handle findings | `game-security-layer`, `ac-surface-map` | Handle policy is an L4 row in the title's layer map |
| PPL/protection-field integrity context | `kernel-ac-study` (integrity buckets), `secure-boot-tpm-surface` (platform trust) | What watches the fields this skill reads |
| Clean lab-driver references (avoid handle bugs in your own tooling) | `driver-trace-cleaner` (load hygiene), `wdk-template-cpp` / `windows-drivers-rs` (driver scaffolding) | Verifier-clean baseline driver first, experiments second |

## Field notes — recurring lab patterns

**The self-handle trap.** Every process holds handles to itself and to objects that look, in a naive dump, like exposure. Filter self-references and known system relationships before classifying; exposure matrices that list the target's own table entries as "holders with full access" have misread table ownership (entry lives in the owner's table; the *object* is the target). Owner-of-table vs object-of-entry is the first columns check in review.

**Mask decoding discipline.** Granted-access masks are bitfields over the standard rights plus process-specific rights (`PROCESS_VM_OPERATION` 0x0008, `PROCESS_VM_READ` 0x0010, `PROCESS_VM_WRITE` 0x0020, `PROCESS_DUP_HANDLE` 0x0040, `PROCESS_CREATE_THREAD` 0x0002, `PROCESS_QUERY_INFORMATION` 0x0400, `PROCESS_QUERY_LIMITED_INFORMATION` 0x1000, `SYNCHRONIZE` 0x00100000 — verify values against the lab SDK headers for your build era, do not trust this list over `winnt.h` on the build machine). Decode to names in every exposure row; raw hex invites misclassification, and reviewers cannot audit hex at reading speed.

**dup-handle exposure.** A holder with only `PROCESS_DUP_HANDLE` plus read access elsewhere is a different exposure class than a holder with direct VM rights: duplication capability becomes VM access if any suitable source handle exists. Classification tables should carry a dup-column verdict ("dup-capable holder present: yes/no, source handles: n") because Step-3 routing for dup-mediated paths differs from direct-grant paths. This is an analysis column, not a technique recommendation.

**Session and integrity comparators.** Same-machine handles across sessions and integrity levels behave differently under policy (UAC integrity separation for usermode callers; kernel callers mostly above it, but AC caller-identity tests often key on image/session). Record session + integrity for every caller in the exposure matrix; "same tool, different session, different result" observations belong in the matrix, explained, not averaged away.

**Enumeration tooling cross-check.** When Process Hacker/System Informer and your kernel walk disagree, the resolution order is: (1) timestamps (churn?), (2) caller-filtering (usermode snapshot taken by an unprivileged caller?), (3) walker correctness (known-entry sample resolves?), (4) build pack mismatch. Only after (1)–(3) pass is a genuine table anomaly worth escalating. Most disagreements die at (1) or (2), and the notes should say so rather than leaving mystery rows.

**Re-qualification after Windows update (drill).** (1) Re-dump `EPROCESS`/`HANDLE_TABLE` structs from the new PDB; diff field offsets vs archived pack. (2) Read-only walk (Example 1 steps 1–2) on sacrificial process; known entries must resolve to sane types/masks. (3) If offsets changed, walker update + full re-verify; if only protection/callback surface changed, routing conclusions re-checked. (4) Archive prior pack + prior exposure matrix as superseded with date ranges. Writes resume only after step 2 passes on the new build.

**What "clean" looks like in review.** A handle-surgery lab note that passes review contains: build + PDB provenance, dual snapshots with diff explained, exposure matrix with attribution, Step-3 routing with forcing observation, and (if edits occurred) the edit log + empty post-restore diff + Verifier churn result. Notes missing the routing section, or that jump from snapshot to writes, are returned — the routing is where this skill earns its keep.
