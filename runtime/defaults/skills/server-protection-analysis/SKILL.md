---
id: server-protection-analysis
name: server-protection-analysis
description: Breaking/analyzing server-side protections: client protocol RE (handshake, session keys, signing/HMAC, token formats), traffic capture in lab, replay/tamper analysis, offline-mode fallbacks, entitlement checks that are client-enforced vs server-enforced decision mapping, what CANNOT be bypassed locally and how to prove it. Trigger on server protection, online license check, protocol RE, session token, HMAC signing, server-side entitlement.
---

# Server Protection Analysis

## Goal

Determine, with evidence, where a protection decision lives: in a local conditional, in a signed message the client merely verifies, or on the server in state the client never holds. Three outcomes are routinely conflated and must be separated per entitlement (products mix all three): **client-enforced** — a local flip survives restart and reconnect because nothing re-asserts the verdict; **server-signed** — the verdict arrives signed, a flip survives at most until reconnect/refresh/expiry re-asserts lockout; **server-enforced** — the wanted resource, content key, or data is never released to an unentitled account, so there is nothing local to flip. Only the first is locally intervenable. The second yields protocol understanding, replay inside its measured freshness window, and a negative-result record. The third yields a proof of non-bypassability: named key location, named freshness mechanism, named server check inferred from controlled experiments. Reuses the hash-first identity card and VA/RVA/file-offset triples of `reverse-engineering`, the decision record (site, consumed inputs, coverage, downstream, rejected interventions) of `cracking-workflow`, live resolution and census-first hooking of `frida-instrumentation`, and the record-with-build-hash admission rule of `rea-integration`. No finding enters the map without the sample SHA-256, the message offsets, and the flow that exercised it.

## Reference repositories/tools

Only tools already referenced in the source skills or canonical vendor/standards docs; anything else does not enter the record.

- `reverse-engineering` — hash-first identity card, VA/RVA/file-offset triples, call graph, and protocol recovery at the send/recv wrappers: boundaries at constructed buffers, verified against captures, never inferred from a sender stack alone
- `cracking-workflow` — decision-point record format, "online checks are protocols, not booleans," downstream-consumption rule, and the negative-result record for server-signed verdicts
- `frida-instrumentation` — spawn/attach/gadget vector choice, live resolution (`Module.findExportByName`, base+RVA logged at attach), census before hooking, structured `send({fn, args, ret})` logs, bounded Stalker only in a named window
- `rea-integration` — integration contract (name, resolution rule, fallback, `verified:` date + build hash + methods) adapted to message/verdict records; hash-less records are folklore
- Ghidra (NSA), x64dbg — static map of send/recv, crypto, and verification functions; scripted/exported breakpoints so traces replay on a fresh copy
- Microsoft Learn — PE/COFF spec (RVA↔file-offset); WinHTTP/WinINet docs (transport surface, certificate-error callbacks); BCrypt docs (`BCryptHashData`, `BCryptVerifySignature`) for crypto call shapes observed in the binary
- IETF RFC 8446 (TLS 1.3), RFC 2104/4231 (HMAC + test vectors), RFC 7519 (JWT: `exp`/`iat`/`nbf`/`iss`/`aud`/`sub`/`jti`), RFC 4648 (base64url) — exact field semantics, never recipes
- Python 3.12 stdlib (`hashlib`, `hmac`/`compare_digest`, `base64`, `json`, `http.server`, `socket`) — lab bench: recomputing MACs over captures, dissecting tokens, running a fake endpoint the analyst owns

Deliberately absent: any intercepting-proxy product or browser workflow. Capture is either hooks on constructed buffers inside the lab process, or a relay/fake server the analyst wrote. If TLS hides plaintext at a tap, that is recorded as a pinning/encryption finding and capture moves in-process.

## Prerequisites and environment matrix

`reverse-engineering` pins the binary environment and `frida-instrumentation` the dynamic one; this skill adds the network row, which decides whether a trace describes the online path at all, and the clock row, which decides whether any expiry/replay claim means anything. A trace with networking blocked does not describe the online path; a trace through a TLS-terminating relay does not describe the shipped handshake.

| Layer | Lab-owned endpoint (fake server) | Vendor endpoint, observation only | Offline run | Signed/pinned build |
|---|---|---|---|---|
| Binary | Identity card: SHA-256, size, arch, linked base, entry RVA; wrapper/crypto/verify sites with VA/RVA/file-offset triples | Same, plus vendor protocol docs read for the documented surface (binary is authority; undocumented fields are the finding) | Same; connectivity branch recorded as environment fact | Same, plus integrity-coverage map (`cracking-workflow`): covered pages decide patch-vs-hook first |
| Instrumentation | Vector + reason stated (spawn for early handshake, attach for steady state), versions pinned, census saved; or exported x64dbg script | Same; hooks observe only — no forged traffic to the vendor endpoint in this column | Same; spawn matters most, early probes decide the offline branch | Hook over patch by default under coverage; script asserts build hash before installing |
| Network | Disposable VM, analyst relay/`http.server` fake on recorded interface, snapshot before first run; routing recorded so "the server" is unambiguous | Networking recorded exactly (host-only/blocked/proxied); every request is the client's own | Block mechanism recorded (no interface vs firewall drop differ in error paths) | Same as lab, plus pinning observations: custom verify callbacks, SPKI/hash comparisons by address |
| Time | Clock logged per capture; clock change is a named experiment with before/after pair | Same | Same; grace measured against recorded clock | Same, plus wall vs monotonic source per expiry site where RE found both |
| Evidence | Hash, tool versions, live bases, buffer offsets, full hex both directions, verdict offset, outcome | Same, minus anything the analyst generated | Same, plus exact offline/grace behaviour | Same, plus coverage interval per patch candidate in the protocol path |

Lab layout per `reverse-engineering`: `C:\lab\<sample>-<hash8>\` with `original\` untouched, `work\` loaded into tools, `notes.md` header carrying hash, tool versions, date, analyst, network state, clock; `exports\` scripts/decompile; `traces\` captures named `YYYY-MM-DD_<vector>_<scenario>.bin|jsonl`. A capture without scenario/network/clock in its record is scratch, not evidence.

## Workflow / playbook

1. **Freeze and hash first.** Copy to the lab root, SHA-256 source and copy, snapshot `clean`. Every record carries this hash or is a candidate. Prior notes without a hash are folklore until re-derived.
2. **Classify before touching the wire.** Name the class — offline license, online license, signed-response gate, session-token gate, server-released resource, or combination — with evidence (inputs consumed, verify sites, failure destinations). Misclassification invalidates later steps (`cracking-workflow` step 1); if ambiguous, trace one decision point to disambiguate.
3. **Locate protocol functions statically.** From the RE call graph: send wrapper, recv wrapper, parser/verifier (field extraction, MAC/signature verify, entitlement branch), transport setup (TLS context, certificate callback/pin comparison if present). Record VA/RVA/file-offset triples. Boundaries at the wrappers, not raw sockets; a layout from a sender stack is a hypothesis until a capture confirms it.
4. **Capture one complete valid pair per message type.** Hook the wrappers (spawn when the handshake is early-init, attach for steady state; census first — hook the narrow caller if the wrapper is hot). Log structured events with live bases; save full constructed request and received response under recorded network state and clock.
5. **Map the message.** Align static construction with captured bytes: offset, length, name, source, role. Separate the *verdict carrier* (entitlement/error), *freshness carrier* (nonce echo, timestamp, sequence), *integrity carrier* (MAC/signature and exactly the bytes it covers), *identity carrier* (account/device/token id). Recover the signature input at the verify site, confirm by recomputation in step 6. Record what is absent: an entitlement never on the wire is enforced where its absence is felt.
6. **Recompute the integrity carrier.** With stdlib only, reproduce verification over captured bytes (HMAC via `hmac.compare_digest`; hash-then-verify with embedded public key where the binary does). Check the bench against RFC 4231 vectors first. Decide key location factually: symmetric key present in the client (extractable, lab owns the layer) vs public-key-only in client (verifies but cannot produce — that asymmetry is the non-bypassability proof in one line). Cite the key buffer's writer site, not its reader.
7. **Tamper matrix — lab endpoint or locally replayed capture only, never forged vendor traffic.** One variable at a time, expectation recorded first: (a) verdict field only; (b) byte inside signed region; (c) byte outside it; (d) verbatim replay — same session, after nonce rotation, after clock past expiry; (e) truncate/extend. Record accept/reject, failure destination, and whether downstream still works. Verdict flip accepted offline but re-locked at reconnect = signed-gate signature.
8. **Offline/reconnect sequence.** Offline gate (block mechanism recorded), offline restart, reconnect/revalidation (is the cached token presented? fresh challenge?), clock steps to the measured grace boundary. Record clock source per expiry site and each flow's verdict. Grace length is measured in recorded increments, never guessed.
9. **Classify each entitlement.** *Client-enforced* iff a flip survives restart **and** reconnect **and** the behaviour needs no server-released bytes. *Server-signed* iff verdict arrives signed (verify site + signed region mapped) and a flip survives at most until next validation. *Server-enforced* iff the paired-account test (step 10) shows the resource check lives server-side. Classification is per entitlement, not per product.
10. **Run the paired-account discriminator for every server-enforced claim.** Two lab accounts on the lab endpoint differing only in entitlement, identical client state (including a flipped-local-state pass): entitled fetch succeeds, unentitled fails, flip changes nothing → server-enforced, observed. Both succeed → endpoint does not check (record exactly that). Both fail → lab pair broken, fix before concluding; a discriminator with no positive control proves nothing. This paired table is the only accepted evidence for "server-enforced" in the map.
11. **Prove negatives with enumerated attempts.** Per entitlement that is not locally intervenable: negative-result record (verify site, signed region, key location, freshness inputs tested, flows where the flip failed). "Cannot be bypassed" rests on named mechanisms and failed flows, not on a classification guess.
12. **Close with the decision map.** One row per entitlement: class, verdict location (RVA + message offset), integrity carrier + key location, freshness inputs + measured window, offline behaviour, experiments, intervention or negative result. Fresh-copy reproduction from notes alone, including reproduction of rejected flips' failures. Archive captures, scripts, tamper logs under the build hash.

## Worked example 1 — HMAC-signed license response: tamper matrix and key-location finding

Scenario (addresses illustrative, RE triple format): `POST /license/check`; response `resp[00]u8 verdict [01]u8 flags [02]u32 expiry [06]u16 grace_min [08]nonce_echo(16B) [24]hmac_sha256(32B)`, signed region `resp[00..24)`. Static map: recv wrapper RVA `0x3B10`, verdict read RVA `0x3E70`, verify (BCrypt hash + compare) RVA `0x3F20`. Spawn capture against the lab endpoint (clock recorded) gave one complete pair per message type.

Recomputation bench — stdlib only, RFC 4231 case 1 asserted before trusting it on captures:

```python
#!/usr/bin/env python3
"""Verify HMAC-SHA-256 over a captured response's signed region."""
import hashlib, hmac, sys
from pathlib import Path

assert hmac.new(b"\x0b" * 20, b"Hi There", hashlib.sha256).hexdigest() == \
    "b0344c61d8db38535ca8afce1b750c42858eeaf1bd12fb2a73796f3470c3cdb9a1a47"  # RFC 4231 case 1

def verify(resp: bytes, key: bytes) -> bool:
    signed, tag = resp[:0x18], resp[0x18:0x38]
    return hmac.compare_digest(hmac.new(key, signed, hashlib.sha256).digest(), tag)

resp = Path(sys.argv[1]).read_bytes(); key = Path(sys.argv[2]).read_bytes()
print("in-capture tag:", resp[0x18:0x38].hex()); print("verify:", verify(resp, key))
```

Tamper rows (expectation first, lab endpoint): verdict `0→1`, tag untouched → **rejected at verify RVA `0x3F20`**, failure = lock path (integrity covers the verdict — the row that kills the naive flip); `flags` byte → rejected identically; verbatim replay same session → accepted (nonce echo matches live challenge; window recorded); replay after fresh handshake rotated nonce → rejected at nonce compare before verify; replay after clock past `expiry` → rejected at expiry read. Key-location finding: key is session-issued by the lab endpoint at handshake, held in memory only; RE found no static key in the image; the buffer's only writer is the handshake parser. Conclusion: **server-signed gate**; achievable surface = measured nonce/expiry windows. The negative record lists these five rows with mechanism addresses.

Capture shape (census-proven narrow wrapper, capped structured log):

```javascript
// capture.js — frida -f .\client.exe -l .\capture.js
const MOD = "client.exe"; const base = Module.getBaseAddress(MOD);
send({event: "base", module: MOD, base: base.toString()});
Interceptor.attach(base.add(0x3B10), {          // recv wrapper RVA from RE notes
  onEnter() { this.buf = this.context.rcx; },   // wrapper ABI per RE notes — record it
  onLeave(retval) {
    const n = retval.toInt32();
    if (n > 0) send({fn: "recv.wrap.leave", len: n,
      hex: hexdump(this.buf, {length: Math.min(n, 512)}).replace(/\n/g, " ")});
  }
});
setTimeout(() => {}, 0);
```

## Worked example 2 — session token, offline grace, and the server-enforced discriminator

Scenario: login stores a token (startup file reader found by RE reader enumeration — the second reader `cracking-workflow` warns about); premium additionally fetches server-held content. Questions: format, local checks, grace, premium class.

```python
#!/usr/bin/env python3
"""Dissect a three-segment base64url token (RFC 7519). Stdlib only."""
import base64, json, sys, time
def seg(s): return json.loads(base64.urlsafe_b64decode(s + "=" * (-len(s) % 4)))
h, p, sig = sys.argv[1].strip().split(".")
claims = seg(p); now = int(time.time())
print("header:", seg(h)); print("claims:", claims)
for k in ("exp", "nbf", "iat"):
    if k in claims: print(f"{k}: {claims[k] - now:+d}s from now")
print("sig bytes:", len(base64.urlsafe_b64decode(sig + "=" * (-len(sig) % 4))),
      " jti:", claims.get("jti"), " aud:", claims.get("aud"))
```

Observed (recorded): `alg: HS256`; `sub` lab account, `aud` client id, `exp` = iat+3600, random `jti`. Client-local checks (RE + hook-confirmed): structure, `exp` vs recorded clock, `aud` equality, HMAC verify with a client-held symmetric key (key-location: symmetric-in-client, so client acceptance is lab-reproducible; the server additionally checks `jti` revocation the client cannot see). Offline sequence: network blocked by recorded mechanism → accepted locally to `exp`, then 300 s grace (clock stepped 60 s at a time; boundary + clock source recorded); offline restart preserves stored token; reconnect presents token, server rotates `jti`, replay of pre-rotation token → server rejects, client shows re-login. Discriminator: local premium flag flipped → UI unlocks → lab-endpoint content fetch with unentitled account token → 403, no content key; entitled account → 200 + content. Identical client state, different server state, different outcome: **content server-enforced** (proved by the paired fetch); **login server-signed** (signature + server revocation); **grace window client-enforced** of measured 300 s. Three entitlements, three classes, one product.

## Anti-patterns and pitfalls

- **First denied screen = decision point.** Trace from failure behaviour to the comparison and message field it consumed; strings only locate the neighbourhood.
- **Offline flip declared success.** A signed verdict re-asserts at reconnect/refresh/expiry. Reconnect is part of the first intervention test, not a final courtesy check.
- **Assumed key location.** Symmetric-in-client vs public-only look identical at the verify call ("returned true") and are opposite conclusions. Writer-site citation is mandatory.
- **Socket-level capture.** Framing/compression/canonicalisation sit between socket and constructed buffer; field maps from raw socket bytes misattribute offsets.
- **Hot-wrapper hooking.** Census first; per-packet hooks melt the target and timeouts masquerade as server behaviour.
- **Unrecorded clock.** Every expiry/grace/replay claim is clock-relative; log clock state per capture, treat changes as named experiments.
- **Forged vendor traffic as "experiment".** Tamper/replay runs against the lab endpoint or a locally consumed capture only. Vendor column is observation-only.
- **Missing field = unenforced.** An entitlement absent from the wire is enforced where its absence is felt. Run the paired fetch before concluding from a missing field.
- **Offsets carried across builds.** Message offsets are per-SHA-256 facts like RVAs; assert hash before reuse or re-derive.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Flip works offline, relocks on reconnect | Server-signed verdict; validation re-asserts | Record server-signed + revalidation flow; map signed region/freshness (steps 5–8) |
| Verdict flip rejected instantly, no UI-string xref fires | Integrity covers verdict; failure destination is verify site | Trace verify compare site; key-location + signed-region mapping is the work |
| Recomputed HMAC never matches an accepted capture | Wrong signed region/framing/key assumed | Re-derive inclusion at verify site; RFC 4231-check the bench; find key buffer's writer |
| Ciphertext where static map predicted fields | Capture below TLS/framing layer | Move capture to constructed-buffer wrapper; record encryption layer + setup site |
| Replay accepted once, rejected after restart | Nonce/session rotation (freshness working) | Record rotation site + measured window; in-window replay is the surface |
| Grace never expires in session length | Boundary beyond stepped range, or monotonic clock | Extend clock steps; identify clock source per expiry site first |
| UI unlocks, feature data empty/garbage | Server-enforced: believed entitled, released nothing; or downstream gated-value consumption | Paired-account fetch; follow gated value downstream (keys/checksums) |
| Token ok locally, all server calls 401 | Server `jti` revocation / `aud` policy client cannot see | Contrast client criteria (RE record) with lab-server behaviour; record asymmetry |
| Early handshake missing in attach capture | Attach blind spot (constructors/TLS already ran) | Re-capture spawn-gated; record attach-vs-spawn diff as evidence |
| Cert errors only under relay | Pinning/custom verification observed | Locate verify callback/pin compare statically; capture in-process |
| Field map misaligns on new build | Per-build offset rot | Re-derive from new wrappers; per-build hash on every record |

## Verification harness / checklist

- [ ] SHA-256 recorded; every record carries its build hash; hash-less notes rejected or re-derived.
- [ ] Class named with evidence before any entitlement ranked.
- [ ] Complete pair per message type at wrappers, bases + triples logged, captures named with vector/scenario/network/clock.
- [ ] Field map: verdict/freshness/integrity/identity carriers at offsets, sources, observed-vs-inferred confidence.
- [ ] Integrity recomputed with a test-vector-checked bench; key location factual with writer site cited.
- [ ] Tamper matrix one-variable-at-a-time on lab surface only: verdict, signed-region, outside, replay (in-window/post-rotation/post-expiry), truncate.
- [ ] Offline sequence: gate, restart, reconnect, clock steps to measured grace boundary; clock source recorded.
- [ ] Per-entitlement class by steps 9–10, paired-account fetch run for every server-enforced claim.
- [ ] Negative records for non-local entitlements: verify site, region, key location, freshness tested, failed flows.
- [ ] Downstream flows past each gate exercised (fetch, save/load, restart, second feature), each named.
- [ ] Fresh-copy reproduction from notes alone, including rejected flips' failures; no forged vendor traffic sent.

## Limits

- **Asymmetric signing, server-held private key: not forgeable, full stop.** No client byte change produces a valid signature over chosen fields. Achievable: protocol map, measured replay windows, negative record. Claims beyond a live lab demonstration are fabrication.
- **Server-held state is invisible by construction.** Revocation, entitlement flags, nonce counters exist server-side; the client record proves their *effects* (paired divergence, post-rotation rejection), not their contents or update rules. Label server-side inference as such.
- **Server-released secrets bound local work absolutely.** Content encrypted under a server-released key defeats every local flip; the client believes, holds nothing. Feature-fetch verification is therefore part of classification.
- **Freshness caps replay; windows are measured, dated, per-build.** A window observed today is not a durable property under server policy change.
- **Pinning moves capture in-process; it does not end analysis.** Pinning bypass, if attempted, is a separately named task with its own coverage record — not a side effect of protocol reading.
- **Offline grace is designed exposure with a measured edge.** Extending it is a finding only where expiry is genuinely local, proved by clock steps — not assumed from offline acceptance.
- **Lab results transfer as mechanisms, not vendor facts.** Fake-server outcomes prove client acceptance logic; vendor policy is observed only in the read-only column. Conflating columns writes a confident false map.
- **Per-build everything.** Offsets, regions, key locations, windows: facts of one SHA-256, carried forward only via `rea-integration` refresh (re-hash, re-derive, re-verify).

## Combine matrix

| Combine with | When | What crosses the boundary |
|---|---|---|
| `reverse-engineering` | Always prerequisite: card, call graph, wrapper/crypto sites | Consumes triples/confidence claims; message maps and capture pairs flow back as hand-off artifacts |
| `cracking-workflow` | Observation turns to intervention ranking | Decision records gain message-offset/key-location fields; its negative-result record is this skill's signed endpoint |
| `frida-instrumentation` | Live wrapper/crypto observation, spawn gating, census | Session records + structured logs; hooks stay lab-side, only maps/verdicts cross out |
| `rea-integration` | Map must survive client updates | Verdict/message records become per-build refreshable records; windows re-measured per build |
| `auto-assembler` | CE cross-check of a verify site in a live lab target | AOB patterns with uniqueness discipline; second method, not primary evidence |
| `dll-login-modification` | Protocol's client half sits behind a vendor login/license DLL | DLL export/IAT surface is the capture/intervention point; this map defines what it must produce/consume |

## Expansion: protocol decision-record template

Copy per entitlement; empty fields written `unknown — tracing task`, never blank:

```
entitlement: <name>  build sha256: <hash>  class: <client|signed|server-enforced>
client site: fileoff 0x<…> va 0x<…> rva 0x<…>  bytes: <decisive instruction(s)>
message: <type> verdict@<off,len> freshness@<off,len> integrity@<off,len> signed-region <a..b>
verify site: RVA 0x<…> algorithm: <as recomputed, bench path> key location: <client-symmetric @writer | public-only | session-issued @writer>
freshness: <inputs; window measured: value/method/date>  offline: <source; grace measured; clock source>
reads: <ALL token/verdict readers with triples; enumeration method>  downstream: <key/checksum/flags consumption + flows>
experiments: tamper <rows> · replay <rows> · paired fetch entitled:…/unentitled:…
intervention: <negative record | hook@site | replay-in-window> rejected: <flip>: <rejecting mechanism>
verify: <flows pass/fail; fresh-copy reproduction yes/no + hash>
```

Negative-result form for server-signed verdicts (complete deliverable, not a failure): `protocol/verdict field/signed region/verify RVA/key location/private key server-side (inferred from paired fetch or recomputation asymmetry)/flip tried + flow it died in/freshness tested (nonce, timestamp, restart, replay-in-window accepted with measured window)/paired-account outcomes/exercised-flows list`. The exercised list is the evidence: each line a test the flip failed, so the next session works the named achievable surface instead of re-attempting the flip.

## Expansion: session-key handshake analysis

Handshake rows are where key-location findings are actually decided, so they get their own field discipline beyond the message map. For each handshake message record: the client contribution (random, ephemeral public value, device identity, timestamp — with the generating site's RVA and the entropy source RE observed: BCryptGenRandom-class call, clock-derived value, or counter — a counter-derived "nonce" that increments predictably is recorded as weak freshness, because replay experiments against it mean something different than against a random challenge); the server contribution (challenge, issued session key wrapped/encrypted under what, expiry); and the derivation (the KDF/hash site that turns contributions into the session key, recorded as the exact input concatenation order from the disassembly, not guessed from lengths). Confirm derivation by recomputation in the bench over a captured handshake whose session key the lab client legitimately held (hook the derived-key buffer at the KDF site, save it to the lab record with its writer RVA, recompute offline, compare). Three handshake findings recur and each flips the classification of everything downstream: (1) the session key is static across sessions (same derived bytes after restart against the fake endpoint) — recorded as effectively client-held, because the lab can derive it at will; (2) the server contribution is echoed but never verified on a later message within the same session — the nonce is decorative after handshake one, and the replay window is the session lifetime, measured by holding a session open across clock steps instead of assuming the token `exp` is the binding constraint; (3) key confirmation exists in one direction only (server proves itself to client, client never proves possession of the derived key to the server) — recorded because it bounds what a tampered lab endpoint can learn, which matters when the analyst's own fake server is the tamper surface. None of these is inferred from message lengths; each requires the recomputation or the controlled variation (hold the server contribution constant across two handshakes, vary one client field, observe derived-key equality at the hooked buffer). Handshake records join the decision map as the `key location` and `freshness` evidence lines — prose in the map that cannot point at a handshake capture and a recomputation output is downgraded to hypothesis in review.

## Expansion: token-format forensics and storage readers

Token findings fail in two places: format assumptions (`alg` read as truth) and storage enumeration (first reader mistaken for the only reader). Format discipline: dissect every segment (header, claims, signature) from a captured token with the stdlib bench; record segment encodings (base64url without padding per RFC 4648, or a bespoke binary layout whose field offsets come from the parser sites); never trust the header's `alg` — record the algorithm the *verifier actually executes* (the BCrypt provider opened at the verify site, or the HMAC construction recomputed in step 6), because parser/verifier disagreement on algorithm is a named finding class with its own record row. Claim discipline: for each claim, record who checks it (client-local site, server inferred from lab rejection, or unchecked — proved by varying that one claim against the lab endpoint and observing acceptance, a positive experiment, not an absence in RE notes), and the comparison semantics (exact bytes vs case-folded vs numeric-window — `exp` checked as `now < exp` vs `now <= exp + leeway` differs by exactly the leeway the clock-step sequence measures). Storage discipline reuses `cracking-workflow` reader enumeration verbatim: the token file, registry value, DPAPI/config blob, or memory cache is read at startup, at refresh, and often at save/export; enumerate every reader with xrefs plus a logging breakpoint across startup → login → feature fetch → restart → offline restart, and record each reader's triple. An intervention or observation covering only the startup reader misses the refresh-path reader that re-reads the mutated or expired token — the token-shaped version of the time-bomb trap. Storage protection itself (plaintext file, DPAPI-bound blob, machine-bound encryption) is recorded as an observed property with its API sites; it bounds which lab manipulations are even expressible (a DPAPI-bound token cannot be moved across the recorded machine/account boundary, and a replay test that ignores that boundary measures the binding, not the protocol). All token rows enter the map with the token's own hash (SHA-256 of the captured token bytes) beside the sample hash: tokens rotate, and a finding that cannot name which token specimen produced it cannot be reproduced.
