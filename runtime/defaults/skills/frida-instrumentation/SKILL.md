---
id: frida-instrumentation
name: frida-instrumentation
description: Dynamic instrumentation with Frida: spawn/attach, Interceptor, Stalker, Java/ObjC bridges, anti-Frida notes. Trigger on Frida, frida-trace, Interceptor.attach, hook function at runtime, GumJS, objection.
source: https://frida.re (docs and Gadget releases; pin versions, API moves between majors)
---

# Frida Instrumentation

## Goal
Observe and, in lab builds, steer a running process at function granularity: spawn controlled, attach to IDs, hook natives, trace calls, and read back clean structured logs — without turning the target into a crash loop or leaking hooks into production design.

## Reference repositories and pages
- frida/frida — core runtime (GumJS + Gum); `frida-tools` for CLI (`frida`, `frida-trace`, `frida-ps`, `frida-discover`)
- frida/frida-gum — the low-level instrumentation engine behind Interceptor/Stalker
- Objection (sensepost/objection) — REPL automation on top of Frida for mobile RE workflows
- Official Frida docs (frida.re/docs) — Java/ObjC bridges, spawn gating, Gadget embedding; check the version you pin

## Workflow
1. **Pick the vector deliberately.** Spawn (`frida -f`) when early-init behavior matters and you can gate-resume; attach (`-p`, `-n`) against a running lab target; Gadget/embedded when no injection channel exists. State which, and why.
2. **Resolve symbols from the live process**, not from a stale database: `Module.findExportByName`, `Module.getBaseAddress` + RVA from your RE notes (`reverse-engineering`). Log base + offsets at attach time.
3. **Hook narrowly.** `Interceptor.attach` on the exact functions, `onEnter` saves args, `onLeave` formats the return. Print structured lines (`send({fn, args, ret})`), never raw pointer spam.
4. **Trace with Stalker only when needed.** `Stalker.follow` on a single thread for a bounded window; unbounded following is a self-DoS.
5. **Unpack the anti-instrumentation surface first** if hooks vanish: anti-Frida checks (port scans, `/proc` maps, named pipes, thread names) are target-specific; enumerate them in notes before fighting each one.

## Worked example (native hook, spawn)
```javascript
// hook.js — frida -f ./target -l hook.js
const base = Module.getBaseAddress("target.exe");
const fn = base.add(0x2A40); // RVA from RE notes, not a guessed offset
send({event: "target base", base: base.toString()});
Interceptor.attach(fn, {
  onEnter(args) { this.arg0 = args[0]; send({fn: "check", arg0: args[0].toInt32()}); },
  onLeave(retval) { send({fn: "check.ret", ret: retval.toInt32()}); }
});
setTimeout(() => {}, 0); // keep session shape explicit in scripts
```
```powershell
frida -f .\target.exe -l .\hook.js --no-pause   # spawn gating off once hooks are in
frida-trace -p <pid> -i "checkLicense"          # quick call census before writing JS
```

## Pitfalls and limits
- **Version skew kills sessions.** frida-core, frida-tools, and any Gadget must match majors; pin all three in the notes.
- **Attach ≠ spawn.** Attaching mid-flow misses constructors and TLS; if behavior differs between modes, that difference *is* data — record it.
- **Interceptor on hot functions** (memcpy-class) melts the target. Census first (`frida-trace -i`), hook the narrow function.
- **Frida is loud.** A Frida-instrumented process is trivially fingerprintable; never carry hooks into a production cheat design — export the *knowledge* (addresses, structures, protocols) into the real pipeline (`rea-integration`).

## Verify
- Hook log shows entry+return pairs with sane argument values matching static RE notes.
- Detach leaves the target alive and unhooked (no stuck trampolines in lab crash checks).
- Session notes record: frida versions, vector (spawn/attach/gadget), module bases, RVAs used.

## Combine with
`reverse-engineering` (static map first), `cracking-workflow` (when hooks become check-defeat), `rea-integration` (exporting findings into kernel/user tooling), `il2cpp-decrypt-gc` (Unity targets where Frida often scouts the offsets first).

---

## Prerequisites and environment matrix

Frida sessions fail in repeatable ways: version skew between core, tools, and Gadget; the wrong vector for the question being asked; and hooks placed on symbols resolved in a database instead of in the live process. The matrix pins all three before the first hook is written. The body's rule — resolve from the live process, log base + offsets at attach time — only works if the session record captures enough to replay the session on a fresh target.

| Decision | Spawn (`frida -f`) | Attach (`-p` / `-n`) | Gadget / embedded | `frida-trace` census |
|---|---|---|---|---|
| Use when | Early-init, constructors, TLS callbacks, or load-order behaviour is the question | Target already running in its normal state; mid-flow behaviour is the question | No injection channel (locked-down platform, embedded load) | Before writing any hook: which functions exist and how hot are they |
| Frida version pinning | `frida-tools` CLI version + injected core version must match majors; record both | Same; plus target process architecture (x86/x64/ARM) must match the agent build | Gadget build must match the `frida-tools` major that will speak to it; record Gadget filename/hash | CLI version only; still record it — output format drifts |
| Symbol source | Live: `Module.getBaseAddress` + RVA from RE notes, or `Module.findExportByName` | Live: same, resolved after attach because bases differ per run | Live inside the Gadget runtime; log bases from the Gadget session itself | Export names as the target publishes them; RVAs for non-exported functions come from RE notes and are verified by a narrow hook |
| Session record | Command line, PID after spawn, module bases, RVAs used, resume point | PID/name, attach time relative to target start, bases, RVAs | Gadget config (listen/connect, script path), bases, RVAs | Pattern used (`-i`), PID, output file; census is evidence for hook placement |
| Exit cleanliness | Detach before the gated target is allowed to run free; record detach point | Detach and confirm target alive and unhooked (body's Verify) | Gadget remains resident by design; unload path recorded explicitly | Census process is the tracer, not the target; no target state to restore |

Platform rows that change the mechanics: on mobile targets the Java/ObjC bridges appear (`Java.use`, `ObjC.classes`) and Objection (named in the body) provides REPL automation over the same runtime; on desktop native targets the bridge is absent and `Interceptor`/`Stalker` carry everything. Record which bridge, if any, the scripts use — a Java bridge script replayed against a native target fails with bridge errors that look like target problems. Architecture mismatches are the other silent killer: a 64-bit agent cannot attach to a 32-bit process, and the error presented is often a connection failure rather than an architecture statement, so the matrix row "target architecture confirmed from the PE/RE identity card" is checked before `frida-ps` output is trusted.

Version discipline (the body's first pitfall, expanded into a procedure): record `frida --version`, the tools version, and any Gadget version in the session notes before the target launches. If any component is upgraded mid-investigation, old hook logs are marked with the old version set; API behaviour — notably around `Interceptor.attach` argument handling, `Module` APIs, and bridge availability — moves between majors, and a log line that was meaningful under one major may be noise under another.

## Reference repositories — how to read them

**frida/frida (core runtime, GumJS + Gum).** Read the core/Gum documentation for the `Interceptor` and `Stalker` semantics the body relies on: `Interceptor.attach` delivers `onEnter`/`onLeave` with the target's argument registers/stack slots by platform ABI, and `Stalker.follow` trades coverage for slowdown per-thread. The extraction targets are the exact lifetime rules: when a hook is removed, what happens to in-flight `onLeave` callbacks, and what `Stalker` does to exceptions and nested follows. Distrust any sample code that ignores the ABI row for the target platform — argument indices that are correct on Windows x64 are wrong on SysV or ARM, and the failure looks like garbage arguments, not an error.

**frida-tools (`frida`, `frida-trace`, `frida-ps`, `frida-discover`).** Read the CLI documentation for spawn gating (`--no-pause` semantics versus the default paused spawn), attach selectors (`-p` PID versus `-n` name ambiguity when several processes share a name), and `frida-trace` pattern syntax. The census discipline in the body comes from here: `frida-trace -i "name"` before writing JS, because the census output (call frequency, argument shapes) is what tells you whether a function is hookable at all. Distrust name-based attach on multi-instance targets: record the resolved PID from `frida-ps` output in the session notes, every time.

**frida-gum.** Read only for the low-level questions the high-level APIs hide: why `Interceptor.attach` on a hot function melts the target (trampoline cost per call), what `Stalker` actually follows (a thread's executed blocks, with a transformer cost per block), and how relocation/trampoline generation constrains where hooks can land. This is background reading; session work uses Interceptor/Stalker spellings from the core docs.

**Objection (sensepost/objection).** A REPL layer over Frida for mobile RE workflows — runtime exploration of classes, methods, and memory without writing a script file per question. Read its command surface for the exploration phase (enumerate classes/methods, dump instances), and treat anything Objection performs interactively as scouting: the finding is then re-expressed as a versioned script (`hook.js`) with pinned versions before it enters notes as evidence. Interactive REPL state is not reproducible evidence.

**Official Frida docs (frida.re/docs).** The canonical reference for Java/ObjC bridges, spawn gating, and Gadget embedding named in the body. Read the version-applicable page for the pinned major — the body warns the API moves between majors, and bridge examples in particular age quickly. Extraction targets: bridge class-loading timing on Android (classes not yet loaded at spawn), `Java.perform` scheduling, and Gadget listen/connect configuration. When a doc example and the pinned runtime disagree, the runtime wins and the discrepancy goes in the session notes.

## Implementation / analysis playbook

1. **State the question and pick the vector (body step 1).** Early-init behaviour → spawn with gating. Running-state behaviour → attach. No injection channel → Gadget. Write the vector and the reason into session notes before launching anything; "attach ≠ spawn" (body) means the vector is part of the result.
2. **Pin versions.** Record frida-tools version, core/agent version for the target architecture, and Gadget version/hash if applicable. Confirm `frida-ps` lists the target (or the spawn target's expected name) before scripting.
3. **Census before hooking.** `frida-trace -p <pid> -i "<pattern>"` (or `-f` under spawn) on the narrowest pattern that covers the functions of interest. Record call frequency and argument shapes. A function called thousands of times per second is a Stalker/census subject, not an Interceptor subject (body's hot-function pitfall).
4. **Resolve symbols live.** `Module.findExportByName(module, name)` for exported functions; `Module.getBaseAddress(module).add(RVA)` for internal functions, with the RVA taken from RE notes (`reverse-engineering` hand-off artifact: hash + VA/RVA triples). Log every resolved base and RVA via `send(...)` as the first script output. Never resolve from a stale database while the live process is available.
5. **Hook narrowly with structured logging (body step 3).** `Interceptor.attach` on the exact functions; `onEnter` saves only the arguments that will be formatted; `onLeave` formats the return value; every line is `send({fn, args, ret})` — structured, so the host side can parse, count, and diff runs. Raw pointer dumps are debugging noise, not logs.
6. **Bound every trace.** `Stalker.follow` on a single named thread, started and stopped by explicit conditions (entry/exit of the target function), with a hard stop count. Unbounded following is a self-DoS (body step 4); the stop condition is written into the script, not left to the analyst's interrupt key.
7. **Handle bridges deliberately.** Java targets: schedule work inside `Java.perform`, expect class-loading races at spawn, and re-resolve classes on retry rather than caching a failed lookup. ObjC targets: resolve classes by name at hook-install time and record the class/method strings used. Bridge failures are session errors, not target findings.
8. **Enumerate the anti-instrumentation surface before fighting it (body step 5).** If hooks vanish or the target behaves differently instrumented: check for port listeners, `/proc` maps entries, named pipes, thread-name probes — each found check gets its address/mechanism in notes before any countermeasure is attempted. Fighting checks one symptom at a time without the enumeration produces whack-a-mole sessions.
9. **Detach cleanly and verify.** Remove hooks, stop Stalker, detach; confirm the target survives and behaves unhooked. Record detach outcome in the session notes (body's Verify). A target that crashes on detach had in-flight trampoline state — that is a finding about hook placement, usually "hooked too hot."
10. **Export knowledge, not hooks (body's loudness rule).** The session output that leaves the lab is: module bases per run, RVAs confirmed, argument/return shapes, protocol or structure findings. Those go into RE notes / `rea-integration` records. Hook scripts stay in the lab; a Frida-instrumented process is fingerprintable and must never become the production design.
11. **Record the session as replayable evidence.** Notes contain: versions (step 2), vector and command lines, PID/name resolution, bases, RVAs, script files by path, log files by path, attach/detach timing relative to target start. A session that cannot be replayed on a fresh target from its notes is an anecdote.

## Worked example 1 — spawn-gated native hook with structured log

Consistent with the body's worked example (same RVA discipline, `send({fn, args, ret})` shape), extended with export resolution, a leave-side return capture, and an explicit keep-alive. Run: `frida -f .\target.exe -l .\hook.js` (spawn stays gated until hooks install; add `--no-pause` only once the script is proven).

```javascript
// hook.js — frida -f .\target.exe -l .\hook.js
const MOD = "target.exe";
const base = Module.getBaseAddress(MOD);
send({event: "base", module: MOD, base: base.toString()});

// Exported path: resolve live, never from a database.
const exported = Module.findExportByName(MOD, "checkLicense");
if (exported) {
  Interceptor.attach(exported, {
    onEnter(args) { send({fn: "checkLicense.enter", arg0: args[0].toString(), arg1: args[1].toInt32()}); },
    onLeave(retval) { send({fn: "checkLicense.leave", ret: retval.toInt32()}); }
  });
} else {
  send({event: "export-missing", name: "checkLicense"});
}

// Internal path: RVA from RE notes for this exact build hash. Log it.
const fn = base.add(0x2A40);
send({event: "internal", rva: "0x2A40", addr: fn.toString()});
Interceptor.attach(fn, {
  onEnter(args) { this.saved = args[0]; send({fn: "check.enter", arg0: args[0].toInt32()}); },
  onLeave(retval) { send({fn: "check.leave", ret: retval.toInt32()}); }
});
setTimeout(() => {}, 0); // keep session shape explicit (body)
```

Host side: pipe `send` payloads to a JSONL log (`frida -f .\target.exe -l .\hook.js --runtime=v8 -o hook.jsonl` per the pinned tools version's options; record the exact command in notes). Acceptance: every `enter` has a matching `leave` with plausible values matching the RE notes' predicted argument shapes; a mismatch deletes the static claim (per `reverse-engineering` step 4 discipline), it does not get averaged.

## Worked example 2 — bounded Stalker trace inside one function window

The body's step 4 puts Stalker behind a need test and a single-thread bound. This worked example shows the bounded shape: follow only while inside the target function, stop on its return, cap executed blocks so a runaway target cannot turn the trace into the denial of service.

```javascript
// stalk.js — attach after census proves the function is narrow and infrequent.
const base = Module.getBaseAddress("target.exe");
const WINDOW_FN = base.add(0x3B10);          // RVA from RE notes
let blocks = 0;
const MAX_BLOCKS = 200000;                    // hard stop: the trace is bounded by construction

Interceptor.attach(WINDOW_FN, {
  onEnter() {
    const tid = this.threadId;
    send({event: "stalker.start", tid, fn: "0x3B10"});
    Stalker.follow(tid, {
      transform(iterator) {
        let insn;
        while ((insn = iterator.next()) !== null) {
          blocks++;
          if (blocks > MAX_BLOCKS) { Stalker.unfollow(tid); send({event: "stalker.cap"}); }
          iterator.keep();
        }
      }
    });
  },
  onLeave() {
    Stalker.unfollow(this.threadId);
    send({event: "stalker.stop", blocks});
    blocks = 0;
  }
});
```

Precondition checklist before running: census (playbook step 3) showed the window function is infrequent; RE notes supply the RVA for the current build hash; the session record names the thread-selection basis. Postcondition: `stalker.stop` reports a block count; absence of `stop` with a present `start` means the follow leaked past the window — unfollow explicitly and record the leak as a finding about the target's control flow (the function returned through an unexpected path, e.g. exception or longjmp).

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `frida -p` cannot connect / agent load fails | Version skew among tools, core, and Gadget (body pitfall 1), or architecture mismatch | Pin all three majors and the target architecture from the RE identity card; re-record versions in notes before retrying |
| Attach succeeds but early behaviour is missing from the log | Attach mid-flow: constructors/TLS already ran (body: attach ≠ spawn) | Re-run under spawn gating if early-init is the question; otherwise record attach offset as a known blind spot |
| Hook log shows garbage arguments | Wrong ABI assumption, or RVA taken for the wrong build/base | Resolve base live and log it; verify RVA against the current build hash; check argument indices for the target platform ABI |
| Target melts (CPU pegged, timeouts) after hooking | Hot function hooked with `Interceptor.attach` (memcpy-class) | Census first, hook the narrow caller instead (body); move bulk observation to a bounded Stalker window |
| `Stalker.follow` never stops / log explodes | Unbounded follow or missed `onLeave` (exception path) | Add the playbook's hard block cap and an unfollow on every exit path; treat leaked follow as a control-flow finding |
| Hooks install but target behaves as if unhooked | Anti-Frida check detected the agent (port, `/proc` maps, pipe, thread name) | Enumerate the surface per body step 5 before countermeasures; record each check found with its mechanism |
| Java bridge: class not found at spawn, works later | Classes load after the script runs under spawn gating | Schedule inside `Java.perform`; retry resolution on class-load instead of caching the failure; record the retry in the session log |
| Name-based attach hooks the wrong instance | Multiple processes share the target name (`-n` ambiguity) | Resolve PID via `frida-ps`, attach with `-p <pid>`, record the PID in notes |
| Detach crashes the target | In-flight trampoline calls at detach, usually a too-hot hook | Quiesce hot hooks before detach (remove or gate them), then detach; record detach outcome either way |
| `Module.findExportByName` returns null for a documented export | Forwarded export, wrong module name for the loaded copy, or stripped export table | Log loaded module list from the live process; resolve via the actual loaded module path; fall back to base+RVA from RE notes with the discrepancy recorded |
| Spawned target hangs before any hook output | Spawn gating paused it and the script errored before resume | Check script load errors first (they print before resume); fix the script, then re-run; keep `--no-pause` off until proven (per the body's example) |

## Verification harness / checklist

- [ ] Session notes record: frida-tools version, core/agent version for the target architecture, Gadget version/hash if used, and target architecture from the RE identity card.
- [ ] Vector stated (spawn/attach/gadget/trace) with the reason; command lines recorded verbatim; PID resolved and recorded for attach.
- [ ] Census output saved before hook placement; every hooked function justified as narrow/infrequent by the census or by RE notes.
- [ ] Every resolved symbol logged with live module base + RVA (or export address); RVAs traceable to an RE hand-off artifact carrying the build hash.
- [ ] Hook log shows entry+return pairs with sane values matching static RE expectations; mismatches resolved by deleting the static claim, not by editing the log.
- [ ] Stalker, if used: single thread, explicit start/stop conditions, hard block cap, `stop` event present in the log for every `start`.
- [ ] Detach performed and target confirmed alive/unhooked (or the crash recorded as a finding with the hook set named).
- [ ] Anti-instrumentation checks encountered are enumerated in notes with mechanisms, before any countermeasure claim.
- [ ] Exported output is knowledge (bases, RVAs, shapes, structures) — no hook script or Frida dependency carried toward production design.
- [ ] The session replays from notes + scripts + logs on a fresh target copy: same bases modulo ASLR, same RVA hits, same structured events.

## Limits and failure modes

- **Frida is loud by construction.** Agent threads, ports, maps entries, and trampolines are fingerprintable; any conclusion of the form "the target behaves normally when instrumented" is suspect until the anti-instrumentation enumeration says otherwise.
- **Attach blind spot.** Anything before attach — constructors, TLS, early anti-debug — is invisible. Spawn gating closes it at the cost of paused-start artefacts. The blind spot is always recorded, never assumed away.
- **Version churn.** Bridge and Module/Interceptor APIs move between majors; a script written against one major is evidence only under that major. Pinned versions are part of the result, not bookkeeping.
- **Hot-path economics.** Interceptor cost is per-call; Stalker cost is per-block. Both scale with target behaviour you do not control, which is why census-first and hard caps are structural, not cautionary theatre.
- **Structured logs are only as good as the formatting.** `send({fn, args, ret})` lines with unformatted pointers are unreviewable; argument interpretation (string? struct? int?) comes from RE notes and must be cited per field.
- **Gadget persistence.** A Gadget session leaves a resident agent by design; the unload path is part of the session record, and Gadget findings do not transfer to a stock-install target without re-verification.

## Combine matrix

| Combine with | When | What crosses the boundary |
|---|---|---|
| `reverse-engineering` | Always first: static map supplies RVAs, argument shapes, and the build hash | Frida confirms or deletes static claims; bases+RVAs logged live close the loop back into RE notes |
| `cracking-workflow` | Hooks become check-defeat rather than observation | Census and hook logs locate decision points; the cracking decision (patch vs hook vs replay) is made there, not in the Frida session |
| `rea-integration` | Confirmed addresses/structures enter a survivable pipeline | Exported knowledge (RVA + shape + hash) becomes pattern records; hook machinery itself never crosses |
| `il2cpp-decrypt-gc` | Unity targets where Frida scouts offsets before the decryption algorithm is recovered | Live module bases and candidate RVAs feed the GC-handle resolution work |
| `auto-assembler` | CE-side cross-check of a Frida-confirmed address | AOB patterns authored from the same RVAs; agreement of two tools is the verification bar |

## Session-note template (copy into the lab notes)

A Frida finding without its session frame cannot be re-derived. The template below is the minimum frame; it exists because bases move with ASLR, versions move between majors, and the vector (spawn/attach/gadget) changes what could have been observed. Fill it before the first hook fires, then append results under it.

```
session: <iso timestamp>  analyst: <id>
question: <one sentence — the behaviour this session must answer>
vector: spawn | attach | gadget | trace-only     command: <verbatim CLI>
versions: frida-tools <x.y.z>  core/agent <x.y.z> (<arch>)  gadget <file/hash or n/a>
target: <path/name>  sha256 <hash>  arch <x86/x64/arm>  pid resolved: <pid or n/a>
modules: <name> base <live base> rva-basis <RE notes file + hash>
hooks: <fn> @ <base+RVA or export addr>  args formatted as <types per RE notes>
trace: <stalker window/thread/cap or n/a>
anti-instrumentation: <checks enumerated, or "none observed" with census basis>
detach: <clean | target crashed (hook set: …) | gadget resident by design>
exported knowledge: <RVAs, shapes, structures handed to RE/rea-integration>
logs: <jsonl/trace file paths>
```

Two rules for the template: the `question` line is written before hooking, so the session cannot drift into undirected tracing; and the `exported knowledge` line is the only part allowed to leave the lab — scripts and logs stay as lab evidence (body's loudness rule), while RVAs and shapes move into RE notes with the build hash attached.

## Bridge-specific notes (Java / ObjC)

**Java (Android targets).** Hook installation is scheduled work: `Java.perform(() => { ... })` runs the callback when the bridge is ready, and class resolution inside it can still race class loading under spawn. The robust pattern is resolve-or-retry: look up the class/method, and if absent, register for repeated resolution until the class appears, logging each attempt. Method overloads are distinct hook targets — hooking the wrong overload produces a clean-looking empty log, which is worse than an error, so the session notes record the exact overload signatures hooked, taken from the census/enumeration output, not from memory. Objection (body reference) is the scouting layer for these enumerations; the evidence-grade hook is still a scripted, versioned `Interceptor.attach` (or bridge equivalent) in a file.

**ObjC (iOS/macOS targets).** Class and selector resolution is string-based (`ObjC.classes.<Name>` / selector lookup by name), so the enumeration equivalent is naming the class and verifying the method exists before attaching. The same overload/selector discipline applies: record the selector strings verbatim. Where the target is a Unity/IL2CPP build, the bridge work scouts candidate addresses, but the durable finding belongs to `il2cpp-decrypt-gc` — Frida confirms a live handle resolves; it does not replace the decryption algorithm.

## Log replay, diffing, and session comparison

Structured `send(...)` logs earn their keep only when two sessions can be compared. The comparison that matters is never byte-identical output — ASLR moves bases, timing moves interleavings — it is *event-shape* identity: same functions entered, same argument interpretations, same return-value classes, in an order consistent with the RE call graph. The harness below parses the JSONL host log the worked examples produce, normalizes addresses to RVAs against the logged live base, and diffs the event sequences of two sessions. A diff that survives normalization is a finding about the target (different build, different path, anti-instrumentation branch); a diff that disappears under normalization was measurement noise and must not be written into RE notes as behaviour.

```python
#!/usr/bin/env python3
"""Normalize + diff two frida JSONL logs. Usage: frida_diff.py a.jsonl b.jsonl"""
import json, sys
from pathlib import Path

def load(p):
    events, base = [], None
    for line in Path(p).read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            e = json.loads(line)
        except json.JSONDecodeError:
            continue  # host-side noise lines are not events; count them out loud in real use
        if e.get("event") == "base":
            base = int(e["base"], 16)
        events.append(e)
    return base, events

def shape(e, base):
    """Event shape: fn name + argument classes, addresses as RVAs."""
    out = {}
    for k, v in e.items():
        if isinstance(v, str) and v.startswith("0x") and base:
            try:
                out[k] = f"RVA_0x{int(v, 16) - base:X}"
                continue
            except ValueError:
                pass
        out[k] = v
    return out

def main():
    ba, ea = load(sys.argv[1]); bb, eb = load(sys.argv[2]);
    sa = [shape(e, ba) for e in ea if "fn" in e]
    sb = [shape(e, bb) for e in eb if "fn" in e]
    print(f"A: base={ba:#x} fn-events={len(sa)}   B: base={bb:#x} fn-events={len(sb)}")
    for i, (x, y) in enumerate(zip(sa, sb)):
        if x != y:
            print(f"first divergence at fn-event {i}:\n  A {x}\n  B {y}")
            return 1
    print("event shapes identical up to min length" if len(sa) == len(sb)
          else f"common prefix identical; lengths differ {len(sa)} vs {len(sb)}")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
```

Run it on the spawn-vs-attach pair the matrix warns about: attach-session logs missing the constructor/`check`-entry events that the spawn session shows is the attach blind spot made visible — record that diff in the session notes verbatim (`first divergence at fn-event 0`), because "attach misses early init" as a sentence is weaker evidence than the two normalized sequences. The reverse diff (spawn shows an extra anti-instrumentation branch the attach session never reaches) is equally a finding: the instrumented-start path differs, and env-matrix rows for the next session change accordingly. Bases are taken from each log's own `event: "base"` line (worked example 1 emits it first for exactly this reason); a log without a base line cannot be normalized and is downgraded to anecdote — fix the script, rerun, do not hand-normalize.

Practical harness rules: keep one JSONL per session under the lab `traces\` (frida counterpart of the RE layout), filename carrying date + vector (`2026-01-15_spawn.jsonl`), and parse failures printed, not swallowed — a host line that fails JSON is either tracer noise to be counted or a malformed `send` payload to be fixed in the script. Replay the diff after every script change: if a formatting change alters event shapes, the diff tool says so before anyone mistakes it for target behaviour.

## Attach-versus-spawn decision, worked through once

The body's vector rule deserves one concrete pass because it is the most common session-shape error. Question: "does the target check for a debugger before `checkLicense` ever runs?" An attach session cannot answer it — attach lands after constructors and TLS, so a clean attach log is consistent with both "no early check" and "early check already passed/failed." Spawn gating is the only vector that observes the pre-`checkLicense` window: hooks install while the target is paused at spawn, resume happens only after `Interceptor.attach` returns, and the census of `IsDebuggerPresent`-class calls in that window is the answer. Conversely, question "what arguments does `checkLicense` receive during a normal user save?" wants attach against a target driven to the save flow by a human — spawn gating would freeze the very state under study and the save path may never be exercised. Decision procedure, stated once: name the earliest behaviour that matters; if it precedes any reliable attach point, spawn; if it requires an evolved runtime state, attach; if neither channel exists, Gadget, with its persistence recorded. The session-notes `vector:` line and the diff harness above are the audit trail that the chosen vector could actually see the behaviour claimed.
