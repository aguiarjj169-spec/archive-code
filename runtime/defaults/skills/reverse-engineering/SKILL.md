---
id: reverse-engineering
name: reverse-engineering
description: Professional reverse-engineering workflow for binaries: triage, static analysis, dynamic debugging, unpacking notes, protocol recovery. Trigger on reverse engineering, RE, decompile, disassembly, Ghidra, IDA, x64dbg, unpack, analyze binary.
---

# Reverse Engineering

## Goal
Turn an unknown binary into a documented model — format, entry points, protections, key functions, data structures — with reproducible notes another engineer (or agent session) can continue from. RE here is a method, not a vibe: every claim in the notes cites an address, a hash, or a trace.

## Reference repositories and pages
- Ghidra (NSA) — decompiler and headless analysis; `analyzeHeadless` scripting is the reproducibility backbone
- x64dbg — dynamic debugging on Windows; its scripting and plugin ecosystem for trace automation
- PE formats / import-resolution references (Microsoft Learn PE spec) — parse before you debug
- Detect It Easy, PE-bear/CFF Explorer — triage format/packer identification
- `frida-instrumentation` (this pack) — when static reading is not enough

## Workflow (in order; do not skip triage)
1. **Preserve and hash.** Copy the sample to a lab path; record SHA-256, size, source. All work happens on copies; VM snapshots bracket the session.
2. **Triage (10 minutes, written).** Format (PE/ELF/.NET), architecture, entropy, imports/exports, strings, packer/compiler fingerprints, TLS callbacks, manifest. Output: one-paragraph identity card in the notes file.
3. **Static map.** Load into Ghidra/IDA; rename by behavior, not guesses; mark entry points and every external call. Document call graph around the functions that matter to the task (protocol, crypto, license checks, rendering).
4. **Dynamic confirmation.** Breakpoints on the functions static analysis flagged; record actual argument/return values. Static claims that dynamic traces contradict are deleted from notes, not averaged.
5. **Protection notes.** Packer, obfuscator, anti-debug checks (IsDebuggerPresent, timing, NtGlobalFlag), integrity checks — each with the address and the observed behavior. Bypassing is a separate, named task, not a side effect of reading.
6. **Hand-off artifact.** Decompiled key functions saved, structures defined in the project file, notes file with: sample hash, tool versions, addresses (VA + RVA + file offset), and confidence per claim.

## Worked example (headless triage, reproducible)
```powershell
# Ghidra headless: import + auto-analyze + scripted decompile export.
& "$env:GHIDRA_HOME\support\analyzeHeadless.bat" C:\lab\proj SampleProj `
  -import C:\lab\sample.exe -postScript DecompileToFile.java `
  -scriptPath C:\lab\scripts -deleteProject
# Notes header every run:
# sample sha256: <hash>  ghidra: <version>  date: <iso>  analyst: <id>
```
Addresses in notes are recorded as both VA and RVA (`base 0x140000000; func RVA 0x2A40`) so a rebase or ASLR rebuild does not orphan the work.

## Pitfalls and limits
- **Running unknown samples on the host.** RE happens in a disposable VM with networking controlled; "just open it" is how workstations die.
- **Renaming by hope.** A function is named what it *does* (observed), with `FUN_xxx` kept until evidence arrives; wrong names poison every later session.
- **Packer blindness.** High entropy + few imports means the static map is mostly the unpacker stub. Identify the packer in triage before reading tea leaves.
- **Version drift.** Addresses are per-build. Hash first, map second, always.

## Verify
- Notes reproduce: sample hash matches, tool versions recorded, key claims re-derivable from listed addresses.
- Decompiled output compiles mentally: types and structures are consistent, not paste artifacts.
- Dynamic traces confirm at least the load-bearing static claims (entry flow, key function arguments).

## Combine with
`frida-instrumentation` (dynamic hooks when debuggers are fought), `cracking-workflow` (when the task turns to defeating a check), `rea-integration` (folding findings into a cheat pipeline), `auto-assembler` (CE-side verification of addresses).

---

## Prerequisites and environment matrix

Reverse engineering fails most often at the boundary between the sample and the analyst's assumptions, not inside the decompiler. Pin the environment before the sample is opened: the same binary analysed under two different tool versions, in two different VM snapshots, with different default options produces two different address maps, and the notes stop being comparable. The matrix below is the minimum record for every session. Fields marked `record` must appear in the hand-off artifact described in the body; a session that cannot fill a row has an open question, not a footnote.

| Layer | Windows PE / native target | .NET target | Packed or obfuscated sample | Driver / kernel-adjacent sample |
|---|---|---|---|---|
| Analyst host | Any host; analysis tools only, sample never executed on host | Same; .NET decompiler runs on host, sample code is read not run | Same, plus offline VM preferred | Same; never load the sample on the host to "test" it |
| Execution environment | Disposable VM, snapshot before first run, host-only or blocked networking | VM as left; managed debuggers attach inside the VM | VM; expect anti-VM and anti-debug probes, record hypervisor and tooling visible to the sample | Dedicated test VM or test machine with driver signing accommodated; snapshots before load |
| Static tools pinned | Ghidra or IDA version + build, Detect It Easy, PE-bear or CFF Explorer, a hex editor | Ghidra/IDA plus a .NET-aware decompiler view; IL disassembly available | Same static set; expect the decompiler map to be the stub until unpacked | Same static set; kernel header/SDK version recorded for struct sizes |
| Dynamic tools pinned | x64dbg (or 32-bit sibling) build, symbols path, Frida version if that vector is chosen | Managed debugger matching the target runtime major version | x64dbg with the packer's documented breakpoint set; Frida as fallback vector | Kernel debugger setup recorded separately; user-mode debugging is not a substitute |
| Symbol and PDB handling | Record whether PDB symbols exist, their path/age/GUID match, and whether addresses were shifted by rebasing | Managed metadata is the symbol source; record assembly MVIDs where relevant | PDB absent by default; record image base as loaded, not as linked | PDB match is load-bearing; a mismatched PDB produces confidently wrong field names |
| Evidence written per run | SHA-256, size, architecture, image base used, ASLR state observed at runtime | SHA-256, target framework string, entry-point token | Packer name + version + evidence (section names, entropy, stub imports) before any unpack claim | SHA-256, signer thumbprint if present, load method used in the test environment |
| Snapshot discipline | Snapshot `clean` before first execution, snapshot `triaged` after the written identity card | Same | Same, plus snapshot before any unpacking dump so the packed original stays pristine | Same, plus a known-good boot snapshot before any driver load |

Environment rules that apply to every column: copies only (the original sample path is never the analysis path), one sample per VM snapshot lineage, and tool versions recorded in the notes header on the first line, following the body's hand-off format (`sample sha256: … ghidra: … date: … analyst: …`). If a tool is upgraded mid-investigation, the notes record both versions and which claims were produced under which; silently upgrading Ghidra halfway through a rename pass is a classic source of "the function moved" folklore. Network state is part of the environment: record whether the VM had host-only networking, no networking, or proxied networking, because license, update, and telemetry code paths branch on connectivity and a dynamic trace taken offline does not describe the online path. Record the VM's visible tooling too (debugger present, analyst tools installed, default username) once anti-VM checks are in scope; the sample may be branching on exactly that.

The analyst workstation itself needs one discipline the matrix does not show: a scratch lab directory with a fixed layout so notes from different sessions remain composable. Use one root per sample build — `C:\lab\<sample>-<hash8>\` containing `original\` (untouched copy), `work\` (the file actually loaded into tools), `notes.md`, `exports\` (decompile/script output), and `traces\` (dynamic logs). Hash8 is the first eight hex characters of the sample SHA-256. This layout is what makes the body's "copy the sample to a lab path" step auditable a month later: any address in the notes can be re-derived because the exact bytes that produced it are still in `original\` under that hash.

## Reference repositories — how to read them

Read tool documentation for *mechanism*, not for recipes, and read it in this order: the format specification first, the tool's own scripting reference second, community material last. Each reference below is one already named in the body; the notes here say what to extract from each and what to distrust.

**Ghidra (NSA) — decompiler and headless analysis.** Read the headless/analyzer documentation for three things: how `analyzeHeadless` takes project, import, post-script, and script-path arguments (the reproducibility backbone the body relies on); how auto-analysis options change the function/disassembly split, because switching an option set later invalidates earlier renaming; and the decompiler's handling of calling conventions, because a wrong convention assumption silently mislabels arguments in every later note. Distrust decompiler output as ground truth for types: Ghidra *invents* parameter types from usage, and the invented types are hypotheses. The reading habit that pays off: for each load-bearing function, compare the decompiled view against the disassembly at the points where a type or a call argument is decided, and record in notes which side won. Headless scripts committed to the lab directory (`DecompileToFile.java` in the body's example) are part of the evidence; a decompile export with no script version recorded is not reproducible.

**x64dbg — dynamic debugging on Windows.** Read its scripting and breakpoint documentation for conditional/logged breakpoints and trace recording, not for features. The extraction target is repeatability: a breakpoint set exported to a script file, with conditions and log expressions, can be replayed on a fresh copy and produces the same trace; a hand-clicked breakpoint session cannot. Distrust the debugger's view of a packed sample's early execution: the first breakpoints that matter are usually at the packer's API-resolution and memory-solely-writable transitions, and the documentation will not tell you where those are for a given packer — the triage identity card (Detect It Easy / PE-bear output) is what selects the breakpoint set. Record the debugger build in notes; breakpoint-script compatibility and plugin behaviour drift between builds.

**Microsoft Learn PE specification (and PE/COFF references).** This is the canonical parsing reference the body points at, and it is read for one purpose: grounding every RVA↔file-offset conversion and every section/entropy claim in the actual field definitions (section table entries, data directories, import descriptors, TLS directory). Two habits: convert addresses by the section table of the sample in hand, never by assumed alignment constants; and when a tool disagrees with the spec reading, believe the bytes and record the tool quirk. Import-resolution notes (bound imports, delay-load descriptors, forwarders) belong here because "few imports" triage claims are meaningless without knowing which directory was read.

**Detect It Easy, PE-bear / CFF Explorer — triage identification.** Read these tools' output as *evidence with provenance*, not as verdicts. Entropy per section, overlay presence, compiler/packer signatures, rich-header remnants, and TLS callback presence are observations; the packer name they suggest is an inference. The notes discipline: record the raw observations (section entropies, import count, overlay size) alongside the inferred name, so a later analyst can re-derive or overturn the inference when the stub is actually disassembled. PE-bear/CFF Explorer is also the tool used to re-derive RVA↔file-offset triples independently of the decompiler — when the decompiler's address triple and the PE editor disagree, the hand-off artifact is wrong until one of them is shown to have misread the section table.

## Implementation / analysis playbook

The body's six-step workflow is the spine; the steps below expand each stage into checkable operations, in the order they must happen. Do not skip triage, and do not let a later stage's finding quietly rewrite an earlier stage's record — append a correction with its evidence instead.

1. **Freeze the sample.** Copy to `C:\lab\<sample>-<hash8>\original\`, compute SHA-256 and size, record source path and acquisition date in `notes.md`. Verify the copy hashes identically to the source (hash both; a truncated copy is worse than no copy because triage will describe the copy). Take the VM snapshot now, before any tool opens the file.
2. **Write the identity card before opening a decompiler.** Format and architecture from the PE/ELF headers read directly (not from file extension); entry point RVA; image base as linked; section table with per-section entropy; import and export counts with the full import list for small-import binaries; strings sample (first meaningful strings, not a dump); TLS callbacks if the directory is present; overlay size; packer/compiler fingerprint with the raw observations behind it (see Reference repositories). This card is the body's step 2 output and it decides every later tool choice.
3. **Classify the protection surface from the card.** Packed, obfuscated, .NET, native-clean, or mixed. If packed: the static map will describe the unpacker stub; plan the unpacking/dynamic stage before spending rename effort. If .NET: plan metadata/IL reading in parallel with native triage. If clean native: proceed to static mapping.
4. **Create the project and import under recorded options.** Ghidra/IDA project created in the lab directory; import the `work\` copy; record tool version, auto-analysis option set, and whether PDB symbols loaded and matched (age/GUID). The import log is evidence — save it to `exports\`.
5. **Map entry flow first.** From the documented entry point, follow the first calls: CRT/init, TLS callbacks in order, main-equivalent. Rename by observed behaviour only (body's rule: unknown functions stay `FUN_xxx` until evidence arrives). Mark every external call with the resolved API name and, for dynamic resolution (`GetProcAddress` chains), the string or hash the sample uses — packer stubs live here.
6. **Build the task-relevant call graph.** Only around functions the task names (protocol, crypto, license checks, rendering — the body's examples). For each node record: VA, RVA, file offset (triple, per the body's hand-off format), one-line observed behaviour, confidence (observed / inferred / guessed), and evidence pointer (disassembly address, trace line, or string xref).
7. **Recover data structures at use sites.** A struct field is named when a read/write site shows its role (index, flag, pointer, length). Define the struct in the project file incrementally; a field with the wrong type poisons every decompiled view that touches it, so flag-type and pointer-type decisions get a dynamic confirmation in stage 9 before they are treated as settled.
8. **Handle the packer, if triaged.** Breakpoints at the stub's memory-protection and API-resolution transitions (selected from the identity card, not from a generic list); dump the unpacked image at the transition to the original entry point; rebuild the import table if the dump requires it; re-hash the dump and record it as a *derived* artifact — the dump is never the sample, and every address taken from it must be translated back or clearly marked as dump-relative.
9. **Dynamic confirmation pass.** Breakpoints on the functions static analysis flagged (body step 4); record actual argument and return values for at least the load-bearing claims: entry flow, key function arguments, and every struct field whose type was guessed. A static claim contradicted by a trace is deleted from notes (body's rule), with the trace line cited. Save traces to `traces\` with sample hash and tool version in the filename header.
10. **Protection notes as their own artifact.** Anti-debug checks (IsDebuggerPresent-class APIs, `NtGlobalFlag` reads, timing loops), integrity checks, VM-detection probes — each with address, observed behaviour, and whether it was bypassed during the session or merely observed. Bypassing is a separately named task (body step 5); notes must not blur "we saw it" with "we defeated it."
11. **Protocol recovery, when in scope.** When the task touches a wire format: identify the socket/crypto call sites from the call graph, record message boundaries at the send/recv wrappers (not at the raw socket calls), and capture one full request/response pair per message type with the static addresses that produced the buffers. Protocol notes record field offsets from the *constructed buffer*, verified against a captured payload — a struct recovered from the sender's stack is a hypothesis until a capture confirms the byte layout.
12. **Hand off.** Assemble the body's artifact: notes file (hash, tool versions, identity card, address triples, confidence per claim), saved decompiled key functions, project-file structures, trace pointers. Run the verification harness below. A hand-off that another engineer cannot reproduce from the lab directory alone is not finished.

Sequencing traps worth naming explicitly: renaming before the packer decision (step 3) wastes the session on stub code; trusting decompiled parameter types before step 9 confirmation propagates a guess into every dependent note; and recording only VAs (the body's base+RVA example exists precisely because ASLR rebuilds orphan VA-only notes).

## Worked example 1 — PE triage and RVA↔file-offset derivation in Python

Consistent with the body's triage step and its VA+RVA+offset triple rule. This script reads the PE section table directly (Microsoft Learn PE spec semantics), prints the identity-card facts, and converts between RVA and file offset. It never executes the sample.

```python
#!/usr/bin/env python3
"""PE identity card + RVA<->file-offset conversion. Reads bytes only."""
import hashlib, struct, sys
from pathlib import Path

def u16(b, o): return struct.unpack_from("<H", b, o)[0]
def u32(b, o): return struct.unpack_from("<I", b, o)[0]

def main():
    p = Path(sys.argv[1])
    b = p.read_bytes()
    print(f"sha256: {hashlib.sha256(b).hexdigest()}  size: {len(b)}")
    if b[:2] != b"MZ":
        print("not a PE (no MZ)"); return 2
    pe = u32(b, 0x3C)
    assert b[pe:pe+4] == b"PE\0\0", "no PE signature"
    machine, nsec = u16(b, pe+4), u16(b, pe+6)
    opt_size = u16(b, pe+20)
    opt = pe + 24
    magic = u16(b, opt)
    is64 = magic == 0x20B
    image_base = struct.unpack_from("<Q" if is64 else "<I", b, opt + (24 if is64 else 28))[0]
    entry_rva = u32(b, opt + 16)
    print(f"machine: 0x{machine:04X}  sections: {nsec}  PE32+: {is64}")
    print(f"image_base(linked): 0x{image_base:X}  entry RVA: 0x{entry_rva:X}")
    secs = []
    soff = opt + opt_size
    for i in range(nsec):
        o = soff + i * 40
        name = b[o:o+8].rstrip(b"\0").decode("ascii", "replace")
        vsize, vaddr, rawsize, rawptr = struct.unpack_from("<IIII", b, o + 8)
        secs.append((name, vaddr, vsize, rawptr, rawsize))
        data = b[rawptr:rawptr + rawsize]
        ent = 0.0
        if data:
            from collections import Counter
            import math
            ent = -sum((c/len(data)) * math.log2(c/len(data)) for c in Counter(data).values())
        print(f"  {name:8s} RVA 0x{vaddr:06X} vsize 0x{vsize:X} "
              f"fileoff 0x{rawptr:X} rawsize 0x{rawsize:X} entropy {ent:.2f}")
    def rva_to_off(rva):
        for _n, va, vs, rp, rs in secs:
            if va <= rva < va + max(vs, rs):
                return rp + (rva - va)
        return None
    def off_to_rva(off):
        for _n, va, vs, rp, rs in secs:
            if rp <= off < rp + rs:
                return va + (off - rp)
        return None
    for rva in (entry_rva, secs[0][1] if secs else 0):
        print(f"RVA 0x{rva:X} -> fileoff {rva_to_off(rva)}")
    if len(sys.argv) > 2:
        q = int(sys.argv[2], 0)
        print(f"query 0x{q:X}: as RVA -> off {rva_to_off(q)}, as off -> RVA {off_to_rva(q)}")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
```

Run: `python pe_card.py C:\lab\sample-1a2b3c4d\work\sample.exe 0x2A40`. Check against the body's rule: the entry point is reported as RVA (`0x…`) and converted through the section table, never assumed. Cross-check one value by hand in PE-bear — the section containing the entry RVA, its `PointerToRawData`, and the arithmetic `rawptr + (rva - vaddr)` — before the card is trusted in notes. Entropy near 8.0 in a code section plus a small import count is the packer-blindness warning from the body expressed numerically; record the numbers, then name the suspected packer.

## Worked example 2 — headless decompile export and dynamic confirmation checklist

Extends the body's headless example into a two-stage artefact. Stage A is the body's `analyzeHeadless` invocation, kept verbatim in shape, with the export directory and script pinned. Stage B is the dynamic confirmation the body requires, expressed as an x64dbg-replayable breakpoint list file so the trace can be regenerated on a fresh copy.

Stage A (PowerShell, run inside the VM or on the analyst host — static analysis does not execute the sample):

```powershell
$lab = "C:\lab\sample-1a2b3c4d"
& "$env:GHIDRA_HOME\support\analyzeHeadless.bat" "$lab\proj" SampleProj `
  -import "$lab\work\sample.exe" -postScript DecompileToFile.java `
  -scriptPath "$lab\scripts" -deleteProject
# Verify first lines of every export:
Get-Content "$lab\exports\*.c" -TotalCount 3
# notes.md header (body format):
# sample sha256: <hash>  ghidra: <version>  date: <iso>  analyst: <id>
# image base (linked): 0x140000000   entry RVA: 0x<from pe_card.py>
```

Stage B — breakpoint script the analyst generates from RE notes, one line per load-bearing static claim (format: address triple, condition, log expression; exact command spelling follows the pinned x64dbg build's scripting reference — record the build in notes and keep the script file in `traces\`):

```
# bplist: sample sha256 <hash>  base(linked) 0x140000000  x64dbg <build>
# claim: license_gate compares registry string at RVA 0x2A40; breakpoint at comparison, log args
bp 0x140002A40
# claim: entry flow reaches main-equivalent via RVA 0x3B10; log return address chain
bp 0x140003B10
```

Confirmation rule applied to the log: for each breakpoint, the trace must show the argument/return values the static notes predicted. Where it does not, the static claim is deleted and replaced by the traced behaviour with the trace file and line cited (body step 4). Where a breakpoint never fires in the offline VM, that is itself a finding — record "not reached offline; connectivity/licence path suspected" rather than silently dropping the claim, and flag it for the protocol-recovery pass (playbook step 11).

Address discipline demonstrated: every address in both stages is VA + RVA (the script uses VA because the debugger session is against one known image base; notes carry the RVA so the claim survives a rebase). File offsets come from `pe_card.py` / PE-bear, closing the triple.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Decompiler shows one giant function with no callees at the entry point | Packed sample: the static map is the stub, or auto-analysis mis-split the entry flow | Re-read the identity card entropy/imports; if packed, go to playbook step 8 before renaming anything |
| Import count is near zero but the program obviously calls APIs | Dynamic resolution in the stub (`GetProcAddress` chains) or import table rebuilt at runtime | Follow the resolver chain from the entry flow (step 5); record resolved names from the trace, not from guesses |
| Addresses from a previous session do not land on the claimed instructions | VA-only notes orphaned by ASLR/rebase, or notes taken against a different build hash | Re-derive from RVA via the section table; verify sample SHA-256 matches the notes header before trusting any triple |
| PDB function names disagree with observed behaviour | Mismatched PDB (wrong age/GUID) loaded silently | Check PDB match recorded at import (step 4); discard names, keep addresses, re-derive behaviour from use sites |
| Breakpoint from static notes never fires | Wrong build, offline-only path divergence, or the function is reached via a different caller than the static graph suggested | Confirm hash and base; record not-reached as a finding; check the connectivity branch before blaming the address |
| x64dbg trace contradicts decompiled argument types | Decompiler-invented types (calling-convention or guess) | Trust the trace (body step 4); fix the type in the project file and re-export dependent functions |
| PE-bear and the decompiler disagree on an RVA↔offset conversion | One tool misread the section table (alignment/raw vs virtual size) | Hand-derive from the section bytes with `pe_card.py`; record the tool quirk in notes so the next analyst does not re-litigate it |
| Sample exits immediately under the debugger but runs standalone in the VM | Anti-debug check tripped by debugger presence | This is a protection note (step 10), not a tool failure: record the check address and observed behaviour; bypassing is a separately named task |
| Headless run produces an empty or paneless export | Script path/version mismatch, or auto-analysis options differ from the interactive session | Pin script path and tool version in the invocation; diff the option set against the recorded import options (step 4) |
| TLS callback code runs before entry-point breakpoints and changes state | TLS callbacks execute ahead of the documented entry point | Add the TLS callbacks from the identity card to the entry-flow map (step 5) with their directory addresses; breakpoint them explicitly |

## Verification harness / checklist

Run before hand-off; every line is checkable from the lab directory alone.

- [ ] `original\` copy hash equals the SHA-256 in the notes header; `work\` copy hash recorded separately if modified by tools.
- [ ] Identity card present: format, architecture, entry RVA, linked image base, section entropies, import/export counts, TLS presence, overlay size, packer evidence with raw observations.
- [ ] Every load-bearing address recorded as VA + RVA + file offset, with the conversion derivable from the section table (`pe_card.py` or PE-bear output saved in `exports\`).
- [ ] Tool versions recorded (Ghidra/IDA build, x64dbg build, Detect It Easy / PE-bear versions) and auto-analysis option set noted; headless script files versioned in `scripts\`.
- [ ] No function renamed on a guess: names are behaviour-based; unknowns remain `FUN_xxx`; confidence per claim marked observed/inferred/guessed.
- [ ] Dynamic traces confirm entry flow and key function arguments; contradicted static claims deleted (not averaged) with trace citations.
- [ ] Struct fields typed only where a use site or a trace supports the type; guessed fields flagged.
- [ ] Protection notes separate observed checks from bypassed checks, each with address and behaviour.
- [ ] Derived artifacts (unpack dumps, exports) labelled derived, with parent sample hash recorded; no dump address presented as a sample address.
- [ ] A second analyst, given only the lab directory and notes, can re-derive the identity card and one load-bearing address triple without asking the author.

## Limits and failure modes

- **Packed samples cap static RE.** Until the stub is dynamically unpacked, the decompiler map describes the packer, not the program. Notes must say so; a rename pass over stub code is negative progress because wrong names propagate.
- **Anti-debug and anti-VM code makes dynamic traces environment-relative.** A trace is a statement about the sample *in this VM under this debugger*, not about the sample universally. Record the environment (matrix above) or the trace cannot be interpreted later.
- **Decompiled types are hypotheses.** Parameter counts, struct layouts, and calling conventions invented by the decompiler fail silently downstream — in RE-integration records, in protocol notes, in patches. Confirmation (step 9) is the only cure.
- **Per-build addresses.** Every RVA is valid for exactly one SHA-256. The moment the sample changes, the notes are a historical document; the integration pipeline (`rea-integration`) exists to convert them forward, but raw notes do not transfer.
- **Managed and native views can disagree.** In mixed samples the managed metadata and the native stub describe different entry behaviour; record which view each claim came from.
- **Entropy and fingerprint tools infer, they do not prove.** A packer name from a signature is a lead for the breakpoint set, not evidence. Confirm by disassembling the stub.

## Combine matrix

| Combine with | When | What crosses the boundary |
|---|---|---|
| `frida-instrumentation` | Debuggers are fought (anti-debug) or early-init behaviour must be observed spawn-gated | RVA + base-resolution method from RE notes; hooks return argument/return traces that confirm or delete static claims |
| `cracking-workflow` | The task turns from reading a check to defeating it | Triage identity card, decision-point address triples, protection notes — cracking starts where the RE model is documented |
| `rea-integration` | Findings enter a cheat pipeline that must survive updates | Hand-off artifact: hash, address triples, structures with evidence; converted there into pattern records |
| `auto-assembler` | CE-side verification of addresses in a live lab target | AOB patterns derived from confirmed addresses; CE confirms what the decompiler claimed |
| `il2cpp-decrypt-gc` (pack skill) | Unity/IL2CPP targets where pointers are encrypted handles, not plain fields | Confirmed module/RVA anchors; decryption algorithm recovery replaces plain struct reading |
