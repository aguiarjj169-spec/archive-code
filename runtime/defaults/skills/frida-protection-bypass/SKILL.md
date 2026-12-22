---
id: frida-protection-bypass
name: frida-protection-bypass
description: Using Frida to break protections at runtime: anti-debug and anti-Frida neutralization, certificate pinning bypass, integrity-check hooks, timing checks, spawn gating, Gadget embedding. Trigger on Frida bypass, anti-debug bypass, pinning bypass, anti-Frida, hook license check runtime.
---

# Frida Protection Bypass

## Goal
Defeat runtime protections from inside the process with Frida — anti-debug checks, anti-Frida detection, certificate pinning, integrity self-checks, timing traps — in a way that is **enumerated first, neutralized narrowly, and verified by the target's own downstream behavior**. Frida is the scalpel for cases where a debugger is fought or a patch would trip integrity hashing (`cracking-pipeline` Stage 6 intervention choice).

## Reference repositories and tools
- frida/frida + frida/frida-gum — core runtime; pin versions as a set with frida-tools
- frida/frida-gum `Interceptor`/`Stalker` APIs (frida.re docs) — the primitives every recipe below composes
- Objection (sensepost/objection) — REPL automation for mobile targets; useful census commands, same caveats as raw Frida
- `frida-instrumentation` (this pack) — spawn/attach discipline, hook hygiene, version pinning this skill assumes

## Prerequisites and environment matrix

| Requirement | Minimum | Why |
|---|---|---|
| Frida set pinned (core/tools/gadget same major) | exact versions recorded | skew kills sessions mid-investigation |
| Lab target copy + hash | yes (`cracking-pipeline` Stage 0) | hooks are per-build; bases are logged per session |
| Static map of protections | Stage 2/3 output | you bypass checks you have enumerated, not vibes |
| Settlement rule | spawn-gate when early checks matter | attaching late misses the checks that already ran |

## Step 0 — Enumerate before you neutralize
Never hook blind. Inventory the protection surface first:
1. **Static sweep:** imports and strings for `IsDebuggerPresent`, `CheckRemoteDebuggerPresent`, `NtQueryInformationProcess` (ProcessDebugPort/Flags/ObjectHandle classes), `GetTickCount`/`QueryPerformanceCounter` timing pairs, `Frida`/`gadget`/`gum-js-loop` strings, `/proc` paths on mobile, `ptrace` self-checks, certificate-store and pinning APIs (`SSL_CTX_set_verify`, `TrustManager` on Android, `SecTrustEvaluate*` on iOS).
2. **Dynamic census:** `frida-trace -i` on the candidate exports to see which checks actually execute on the path you care about. Dead imports are not protections.
3. **Write the neutralization list** in the notes: check → evidence (address/trace) → planned neutralize shape. Anything not on the list does not get hooked "just in case".

## Neutralization shapes (choose per check)

| Shape | When | Risk |
|---|---|---|
| Return-value forge (Interceptor `onLeave` replaces retval) | boolean/count checks with one decision point | downstream may re-check; verify Stage 8 flows |
| Argument rewrite (`onEnter` mutates args) | checks that compare caller-supplied buffers/flags | must match the producer's real format |
| Function replacement (`Interceptor.replace`) | whole-check functions (verify-integrity, isDebuggerPresent chains) | replacement must be signature-exact |
| Thread/timing suppression (Stalker-scoped or clock hooks) | timing delta traps | narrow scope only; global clock hooks melt the process |
| Environment scrub (hide frida artifacts) | anti-Frida scans for ports/threads/names | arms race; enumerate the *specific* probe, scrub that |

## Workflow
1. Pin versions; record in notes with target hash. Choose vector: spawn-gated (`frida -f ... --no-pause` only after hooks installed in `setTimeout`/early script) when checks run at launch; attach when the checked path is reachable post-launch.
2. Neutralize in dependency order: anti-debug first (so your census hooks survive), anti-Frida second, pinning/integrity last — each verified by the next census still logging.
3. Hook the decision point (license compare, pinning callback, integrity verdict consumer) with onEnter/onLeave structured logging (`send({...})`).
4. Exercise the protected flow end-to-end under hooks; log downstream forks (save/load, reconnect, expiry paths).
5. Detach test: unload hooks (`Interceptor.detachAll()` / session detach), confirm target returns to baseline behavior without crashing — a hook you cannot remove cleanly is not a lab tool, it is a landmine.

## Worked example 1 — certificate pinning bypass (native)
```javascript
// Pinning lives in the HTTP stack's verify callback. Census first:
//   frida-trace -p <pid> -i "SSL_CTX_set_verify" -i "verify_peer"
// Then neutralize the verdict, not the handshake:
const verify = Module.findExportByName("libssl.so", "verify_peer") ||
               Module.getExportByName(null, "verify_peer");
Interceptor.attach(verify, {
  onEnter(args) { this.buf = args[1]; },
  onLeave(retval) {
    // preverify_ok is args[0] in OpenSSL-style callbacks; forcing 1 here
    // is the classic shape — confirm against YOUR binary's disassembly
    // (reverse-engineering notes) before trusting it.
    retval.replace(1);
    send({event: "pinning verdict forced", ret: retval.toInt32()});
  }
});
send({event: "pinning hook installed", addr: verify.toString()});
```
Rule carried over from `frida-instrumentation`: resolve from the live module base + RVA from RE notes; log base at attach. If the symbol is stripped, pattern-scan from the disassembly signature — never guess an offset.

## Worked example 2 — anti-debug neutralization set
```javascript
// Windows target, spawn-gated. Each line is a named check from the
// Step-0 inventory; keep them individually toggleable in the script.
const ntdll = Module.getModuleByName("ntdll.dll");
const NtQIP = Module.getExportByName("ntdll.dll", "NtQueryInformationProcess");
Interceptor.attach(NtQIP, {
  onEnter(args) { this.cls = args[1].toInt32(); this.out = args[2]; },
  onLeave(retval) {
    // 7=ProcessDebugPort, 0x1f=ProcessDebugFlags, 0x1e=ProcessDebugObjectHandle
    if (this.cls === 7) this.out.writePointer(ptr(0));
    else if (this.cls === 0x1f) this.out.writeU32(1); // NoDebugInherit-ish "not debugged" shape — verify per build
    send({cls: this.cls, retval: retval.toInt32()});
  }
});
Interceptor.attach(Module.getExportByName("kernel32.dll", "IsDebuggerPresent"), {
  onLeave(retval) { retval.replace(0); }
});
```
## Anti-Frida probes (enumerate, then scrub exactly those)

Common probe families — neutralize the specific probe observed, not the category:
- **Port scan:** listeners on Frida's default ports. Shape: hook the connect/bind path or run the server on a non-default port from the spawn command (`--listen` port choice) — prefer not creating the artifact over scrubbing its sightings.
- **Thread/name scan:** threads named `gum-js-loop`, `pool-frida`, module entries containing `frida`/`gadget` in memory maps. Shape: rename-spawn discipline (Gadget with a neutral name in lab builds), or hook the enumeration API the target uses.
- **String/self scan:** the process reads its own maps looking for `frida` substrings. Shape: hook the read/compare at the decision point, not every string function.
- **Inline-hook detection:** checksums over `ntdll`/libc function prologues catch Interceptor trampolines. Shape: hook *above* the checked layer (higher-level API the check itself calls), which is also the general rule: **hook the decision consumer, not the lowest primitive.**

## Spawn gating (protected launches)

1. `frida -f <target> -l hooks.js` — process starts suspended at the entry trampoline.
2. Hooks install while suspended; anti-debug set first, then census hooks, then decision hooks.
3. Resume only when the log shows every planted hook: `send({event:"all hooks live"})` from the script's tail, then resume from the CLI/agent side.
4. If the target checks *before* the entry point you can reach (TLS callbacks, loader lock tricks), the vector changes: Gadget preload or debugger-first census (`cracking-pipeline` Stage 5), recorded as the reason.

## Gadget embedding (closed targets)

For targets you cannot spawn/attach to in the lab setup: embed Frida Gadget (library form) via the load path the binary already honors (app-dir DLL search in lab copies only), configure it to listen on a lab-only endpoint or run a script at load, and treat the Gadget build itself as part of the recorded procedure. Gadget artifacts are the loudest anti-Frida signal there is — fine in lab, disqualifying as a shipping design (export knowledge to `rea-integration`, not hooks).

## Integrity-check hooks

Integrity verdicts are consumed somewhere: a comparison, a branch, a license struct field. Hook the **consumer**:
- Find the verdict's address/register at the decision (Stage 3/5 of `cracking-pipeline`).
- Forge the consumed value (return replacement or argument rewrite), never the hasher itself unless the hasher is the only seam — hook-the-consumer survives hasher updates; hook-the-hasher breaks on every rebuild.
- Log what the hasher *would* have said alongside the forged verdict. If downstream code re-hashes the forged region, you have a loop to break explicitly — record it.

## Timing checks

Delta-time traps compare `GetTickCount`/`QueryPerformanceCounter`/`clock_gettime` pairs around a suspicious region. Neutralization shapes, in order of preference:
1. Hook the *comparison's inputs* (the two timestamps as consumed) — narrow, surgical.
2. Hook one clock source to return a consistent virtual progression inside the checked region only (Stalker-scoped).
3. Global clock hooks: last resort, timeboxed, documented — they warp the whole process's sense of time and produce bizarre secondary failures that look like protection success.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Hooks install, census goes silent | anti-debug killed the session or the target forked | anti-debug set first; check for `fork`/child-process gating, follow children explicitly or spawn the child path |
| Target crashes on resume | hook on a hot function (`memcpy` class) or wrong signature | census first; narrow to the decision function; verify calling convention in disassembly |
| Bypass works, then dies at next feature | re-check downstream (second verifier, expiry re-read) | trace all consumers of the verdict; hook the shared decision, not the first site |
| Pinning still fails after verdict force | pin stored/compared elsewhere (cert pin set comparison in app code) | hook the compare site found in RE notes, not the SSL primitive |
| Anti-Frida closes the app instantly | probe outside your scrub list (port/thread/map scan) | enumerate live: which probe, unique to this build; scrub that one |
| Spawn hangs pre-resume | script error before hooks completed | script must `send` progress per hook; a silent script is a suspended target forever |

## Verification harness

- [ ] Protection inventory written before any hook (Step 0 list with evidence).
- [ ] Each neutralization toggles independently; disabling one restores that check's original verdict in logs.
- [ ] Protected flow exercised end-to-end under hooks (login, save/load, reconnect as applicable).
- [ ] Detach test passed: baseline behavior restored, no trampoline residue crashes.
- [ ] Versions pinned (frida set), module bases + RVAs logged, target hash recorded.
- [ ] Knowledge exported: decision points written as `rea-integration` records; hooks themselves are lab-only artifacts.

## Anti-patterns and pitfalls

- **Hooking everything "to be safe".** Each unnecessary hook is a fingerprint and a crash surface; the inventory list is the budget.
- **Forcing verdicts without logging originals.** You lose the ability to tell "bypass worked" from "check never ran". Always log real vs forged.
- **Shipping hooks as the crack.** Frida-dependent deliveries die with the next Frida-major or target rebuild; export the finding (patch record, proxy DLL, protocol record) per `cracking-pipeline` Stage 7.
- **Global clock/entropy hooks.** Warping process time or randomness creates failures that masquerade as protection. Scope or abandon.
- **Fighting the loader from inside.** If checks run in the loader/TLS before your script lands, no amount of in-process hooking fixes the order — change vector (spawn-gate earlier, Gadget, debugger census) and say why.

## Limits

- Server-signed verdicts are not Frida-bypassable into validity: forcing the local consumer buys a session whose server-side state still expires (`server-protection-analysis` boundary proof applies).
- Kernel-enforced integrity (driver/HV hashing the process) sees trampolines Frida planted; runtime hooking is the wrong ring there (`cracking-pipeline` escalation rules).
- Anti-Frida is an arms race per build; a neutralization script is a dated artifact tied to the target hash, not a permanent tool.

## Combine with

`frida-instrumentation` (discipline this skill specializes), `cracking-pipeline` (stage gates and intervention choice), `license-patching` (when the hook should become a durable patch), `server-protection-analysis` (pinning/entitlement boundaries), `reverse-engineering` (maps the checks first), `rea-integration` (exporting what you learned into records).

## Appendix E — Java and Objective-C bridge patterns

Mobile targets move the same fight into managed layers, where the primitives differ but the discipline does not: census first, hook the decision consumer, log real-vs-forged.

**Android (Java bridge).** Pinning typically lives in one of three shapes: `TrustManager` implementations in app code, OkHttp `CertificatePinner`/`HostnameVerifier`, or WebView `onReceivedSslError`. Census with `frida-trace`/class enumeration first — which shape this build uses decides the hook site; applying a generic TrustManager script to an OkHttp-pinned app hooks a code path that never runs. Anti-Frida on Android also probes `/proc/self/maps` and the default Frida ports: prefer spawn vectors and non-default endpoints (Appendix A) over scrubbing every probe after the fact.

```javascript
Java.perform(() => {
  const CertPinner = Java.use("okhttp3.CertificatePinner");
  CertPinner.check.overload("java.lang.String", "java.util.List")
    .implementation = function (host, peerCerts) {
      send({event: "pinning check", host: host, real: "would-compare"});
      return; // forged verdict: consumed downstream as a match
    };
});
```
Verify against the actual OkHttp version in the APK (`check` overloads changed across versions); the log line — not the absence of a crash — proves the hook fired on the live path.

**iOS/macOS (ObjC bridge).** Pinning and jailbreak/anti-Frida checks live in ObjC methods and C functions mixed together. Enumerate classes/methods containing `Trust`, `Pin`, `Jailbreak`, `Frida` strings from the binary first (`reverse-engineering` strings pass), then hook the decision method with `Interceptor.attach` on the impl or `ObjC.classes[...]` replacement. `SecTrustEvaluate` returning a forced success is the native shape — same consumer rule: log the real status, force only the consumed copy, and check whether a second evaluator (WebKit/network stack) re-decides downstream.

## Appendix F — Reading a bypass session transcript

A healthy session log has a shape; deviations are diagnoses:

```
{"src":"bypass","event":"target base","base":"0x7ff6…"}          <- vector established
{"src":"bypass","mod":"anti-debug","installed":true}            <- Step order respected
{"src":"bypass","cls":7,"retval":0}                              <- real values logged
{"src":"bypass","event":"pinning verdict forced","ret":1}       <- forged, with original implied by prior line
{"src":"bypass","event":"all modules attempted"}                <- script completed its inventory
```

- Missing "installed" lines for a module = it threw; the session is lying by omission until fixed.
- Forced verdicts without a preceding real-value line = you cannot prove the check ever ran; treat the bypass as unproven.
- Detach lines absent at session end = the detach test (Verification harness) was not actually run.
- A transcript that ends mid-flow with no error is the target dying silently between hooks: bisect by toggling modules (each is independent by design in Appendix B) until the lethal one confesses.

## Appendix G — Decision records for runtime bypasses

Export every successful runtime bypass as a record in `rea-integration` shape, or it evaporates with the session:

```
decision: pinning_consumer          module: libssl.so (sample sha256 <prefix>)
site: RVA 0x54A10 (verify callback return consumed at 0x54B77)
shape: retval.replace(1) onLeave; original logged first
covers: HTTPS login path only; WebSocket path re-decides at RVA 0x61C00 (second consumer, hooked separately)
detach_verified: yes (<date>)   frida: <pinned set>   confidence: observed
```

Two consumers for one decision is the norm, not the exception — the record's `covers` field is where that gets written down before the next session rediscovers it the hard way.

## Appendix H — Full session transcript (worked example, annotated)

A complete protected-launch bypass, spawn-gated, annotated with what each line proves:

```
$ frida -f .\target.exe -l hooks.js        # vector: spawn; target suspended
[archive] base=0x7ff6a1b40000 rva_gate=0x2A40 sha256=9f2c…a41b
[archive] {"mod":"anti-debug","installed":true}
[archive] {"mod":"anti-frida","installed":true,"probes":["port-scan"]}
[archive] {"mod":"pinning","installed":true}
[archive] {"event":"all modules attempted"}
[gating] process resumed by operator
[archive] {"cls":7,"retval":0}                <- debug-port query answered honestly (0), logged
[archive] {"event":"pinning verdict","real":0,"forged":1}   <- real-vs-forged pair, the proof shape
[archive] {"event":"license gate","real":false,"served":true}
[app]    logged in (lab account); config saved; restarted manually x2
[archive] detachAll() ok; target exited cleanly on its own close
```

Reading it: line 1 proves the vector and pins base+hash; lines 2–4 prove inventory-ordered installation; the `real`/`forged` pairs prove each check actually executed before being neutralized (the difference between a bypass and a placebo); the manual restart + save/load lines are the Stage-8 downstream evidence; the final line is the detach test. A session missing any of those shapes has a hole exactly where the missing line belongs. Archive transcripts with the decision records (Appendix G) — they are the evidence half of the pair.

Version pinning matrix for the session header: frida-core, frida-tools, Gadget (if any), target build hash, OS build. When a future session reports "hooks do nothing", the first differential is almost always one of those four — the header turns a mystery into a diff.

## Appendix I — Objection census commands and their limits

Objection (the Frida REPL framework) is a census accelerator, not a bypass engine. Its value in this workflow is the first fifteen minutes against an unfamiliar mobile target:

```
objection -g com.lab.target                    # attach by package
android root disable                           # lab device only; recorded in notes
android hooking list classes                   # census: which pinning/trust classes exist
android hooking watch_class <fqcn>             # observe constructors/methods on the path
android sslpinning disable                     # generic pinning shortcuts: STARTING points only
android intent list activities                 # map the login flow's entry activities
```

Discipline: anything Objection disables generically (`sslpinning disable` and friends) is a *hypothesis* about where the decision lives. The deliverable is still a named hook at the named consumer (Appendix C) written in your own script with real-vs-forged logging — generic scripts fail silently on the next target revision, and a silent failure in this domain reads exactly like success until the server disagrees. Census with Objection, bypass with your own inventory-listed hooks, verify by transcript (Appendix H). Anything less is borrowing someone else's placebo.

## Appendix J — Session script skeleton (copy-paste starting point)

```javascript
// hooks.js — bypass session skeleton. Fill modules from the Step-0 inventory only.
"use strict";
const LOG = (o) => send(Object.assign({src: "bypass"}, o));
const session = { base: {}, installed: {}, forged: 0, real: 0 };

function resolve(moduleName, rvaHex) {            // live base + RE-notes RVA
  const m = Module.getModuleByName(moduleName);
  const addr = m.base.add(parseInt(rvaHex, 16));
  session.base[moduleName] = m.base.toString();
  return addr;
}
function mod(name, install) {
  try { install(); session.installed[name] = true; LOG({mod: name, installed: true}); }
  catch (e) { session.installed[name] = false; LOG({mod: name, installed: false, err: String(e)}); }
}
function forge(retval, realVal, forgedVal, what) { // the only sanctioned forge shape
  session.real++; session.forged++;
  LOG({event: "verdict", what: what, real: realVal, forged: forgedVal});
  retval.replace(forgedVal);
}

mod("anti-debug", () => { /* inventory items only */ });
mod("anti-frida", () => { /* inventory probes only */ });
mod("decision",   () => { /* the consumer hook from RE notes */ });
LOG({event: "session ready", bases: session.base, installed: session.installed});
```

Skeleton rules: (1) `resolve()` is the only place RVAs enter the script — one audit point for every address; (2) `forge()` is the only place a return value is replaced, so every forgery is logged real-vs-forged by construction; (3) a module that throws reports itself and the session continues — you learn which protection fought back from the log, not from a dead process; (4) the final `session ready` line is the spawn-gate resume signal used in Appendix H's transcript. A script built this way can be diffed against the Step-0 inventory line by line, which is exactly the review a bypass session deserves before anyone trusts its output. Pin the Frida set in the header comment of every script you keep.

## Appendix A — Anti-Frida probe catalog (enumerate, then scrub exactly those)

Each row is a probe family seen in the wild. The discipline is identical for all: **prove the probe exists in your build (census/trace), scrub that one, log before/after.** Scrubbing probes that do not exist only adds fingerprint.

| Probe | What it looks at | Scrub shape |
|---|---|---|
| Default-port connect | TCP connect to 27042 (+1) | run server/Gadget on a lab-chosen non-default port; or hook the connect call site the probe uses |
| Thread-name scan | threads named `gum-js-loop`, `pool-frida-*` | hook the enumeration the target uses; or execute hooks from a renamed thread in Gadget setups |
| Module/map scan | own maps contain `frida`, `gadget`, `linjector` | hook the decision compare; in lab, prefer spawn vectors that avoid a named injected module |
| Named-pipe/endpoint scan | `\\.\pipe\` Frida endpoints, abstract socket names on mobile | choose endpoint names deliberately at spawn; hook the probe's open call if it persists |
| Prologue checksum | hashes of `ntdll`/libc function heads where Interceptor trampolines sit | hook above the checked layer (higher-level API), per the consumer rule |
| Inline trampoline scan | bytes at hooked exports vs. expected prologue | same answer: move the hook up a layer; trampoline checks and trampolines are mutually exclusive by design |
| Timing (debugger/hook latency) | delta around a hooked region explodes when Stalker follows hot code | never Stalker hot paths; bound follow windows to the decision region |
| Self-integrity over own image | the target hashes the module Frida injected into it | hook the verdict consumer; do not fight the hasher head-on |

## Appendix B — Moduled session script architecture

A bypass script that survives a session is organized, not a pile of hooks. Canonical layout:

```javascript
// hooks.js — modular bypass session. Each module: one protection, one toggle.
const LOG = (o) => send(Object.assign({src: "bypass"}, o));
const cfg = { antiDebug: true, antiFrida: true, pinning: true, integrity: true };

function mod(name, fn) {           // every module reports its own install
  try { fn(); LOG({mod: name, installed: true}); }
  catch (e) { LOG({mod: name, installed: false, err: String(e)}); }
}
mod("anti-debug", () => { /* NtQIP / IsDebuggerPresent set */ });
mod("anti-frida", () => { /* only probes from the Step-0 inventory */ });
mod("pinning",    () => { /* verdict consumer, logged real-vs-forged */ });
mod("integrity",  () => { /* verdict consumer hook */ });
LOG({event: "all modules attempted", cfg});
```

Rules: (1) a module that throws must not kill the others — `mod()` isolation is the point; (2) every forced verdict logs the original value first; (3) flags at the top so a session can A/B a neutralization in seconds; (4) `Interceptor.detachAll()` on unload path in the agent host script, with the detach logged — the verification harness's detach test depends on it.

## Appendix C — Case patterns (decision-consumer shapes)

**License verdict consumer.** The check computes a bool deep in a vendor library; the app branches on it at one call site. Hook the branch's *input* (the returned struct/bool as consumed), log the real verdict, forge only the consumed copy. Downstream re-reads (expiry at save time) usually re-call the same function — the hook covers them for free, which a one-time patch would not.

**Integrity verdict consumer.** Hasher writes a verdict struct; feature gates read fields of it. Forge the fields at the consumer, keep the hasher running untouched (its log output stays honest and comparable). If a second consumer re-hashes the hooked bytes, that loop is a named finding: record both sites, hook both consumers, never the hasher.

**Pinning consumer.** Do not force the TLS verify callback globally (breaks every connection's error handling and stands out). Force the *application* pin comparison result — the memcmp/decision after the cert chain is built — and log chain-valid vs pin-match separately; targets that conflate them behave differently downstream (retry loops vs hard fail) and the log tells you which.

**Expiry/time consumer.** Trial expiry is usually compared at startup *and* re-checked at save/export. Forge at the shared `isExpired()`-style consumer found by census; if each feature re-derives time itself (raw `GetSystemTimeAsFileTime` reads), the inventory grows — that is the signal to scope the time hook to the feature thread, per Appendix A's timing row.

## Appendix D — Spawn-gating per platform shape

- **Windows desktop:** `frida -f target.exe -l hooks.js`; hooks install on the agent thread while suspended. TLS-callback checks run before your script's first line only when the target registers them — those show up in census as "already passed before spawn resume", and the fix is a debugger census pass or Gadget preload, recorded as the vector change.
- **Android (Java bridge):** spawn with `-f` package name; Java hooks (`Java.perform`) must wait for the VM-ready callback — forcing early throws in the bridge, not the target. Pinning in Java layer (`TrustManager`/`OkHostnameVerifier` impls) is app-code: census the classes actually loaded before writing replacements.
- **iOS/macOS:** spawn/attach symmetry differs (launchd-managed processes, entitlement checks on attach). Assume attach may be denied on hardened targets; Gadget-injected lab builds are the fallback, with the fingerprint caveat from the Limits section.
- **Child processes:** targets that fork/spawn helpers (updaters, crash handlers, service relays) re-enter without hooks. Either follow explicitly (`--aux`/`child-gating` equivalents per pinned version) or record the child as out of scope — silently losing the child is how "bypass worked" turns into "worked until the updater relaunched it".

