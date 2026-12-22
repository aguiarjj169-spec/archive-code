---
id: session-compressor
name: session-compressor
description: Intelligent session/context compressor. Summarizes older turns into a durable memory log without destroying critical state (offsets, patterns, open tasks). Trigger on compress session, context full, memory log, summarize history, save context.
---

# Session Compressor

Compression is a checkpoint, not a summary essay. The log must let a fresh context resume the build without re-deriving anything that was already proven.

## When

- Context pressure is high, or the operator asks to compress, or after a complete multi-file ship.
- Before a long-running build/test loop where the earlier design discussion will scroll out.

## Never

- Mid multi-file build before every file has been written to disk.
- While a live debugging hypothesis is still being tested — wait for the result, then log the outcome.
- Instead of writing the code. The log records decisions and facts; artifacts stay on disk.

## Memory log location

```
.archive/memory/session-YYYYMMDD-HHMM.md
```

One file per checkpoint. Never overwrite an earlier log; the latest by timestamp is the head. (Agent-specific memory paths like `.claude/memory` may mirror it, but `.archive/memory` is canonical because every agent can read it.)

## Schema

```markdown
# session-YYYYMMDD-HHMM

## Target state
- game / binary / build id:
- module base + size:
- OS build + arch:
- anti-cheat present:

## Offsets / constants (verified)
| name | value | how verified | build |
|------|-------|--------------|-------|

## Patterns
- `AA BB CC ?? DD` → resolves to <symbol>, found at <rva> in build <id>
- pattern that failed and why

## Open tasks
- [ ] exact next action, file path, acceptance check

## Decisions
- D1: chose X over Y because Z (one line each; never re-litigate settled choices)

## Files touched
- path — one-line state (complete / partial / needs test)

## Failed approaches
- what was tried, the error or observation, why it is ruled out

## Build / run commands
- exact commands that worked, in order
```

## What must survive compression

1. Every verified offset and pattern, with the build id it belongs to. An offset without a build id is a future bug.
2. Every open task with its acceptance check.
3. Every settled decision and the reason — so the next context does not reopen it.
4. Paths of artifacts on disk, including incomplete ones.
5. The current bring-up stage (e.g. "PTE hook installs, R/W works, cleaner not started").

What can be dropped: exploratory dialogue, superseded drafts, tool output already reflected in code, reasoning that led to a logged decision.

## After writing

- Replace the bulky history in context with a short state block:

```
STATE → .archive/memory/session-YYYYMMDD-HHMM.md
stage: <one line>
next: <one line>
open offsets: <count> (all in log)
```

- On the next turn or in a fresh session, read the latest log **before** answering, proposing offsets, or re-architecting anything.
- If the log conflicts with the code on disk, the code and a fresh dump win; update the log.

## Redaction

Never write API keys, tokens, passwords, or session cookies into the log. Machine-specific HWID values may be recorded only when the task is HWID work, and then as labels plus source field, not as copy-paste secrets.

## Agent rule

If a memory log exists for the active project, read it before proposing offsets or re-architecting the driver pipeline. Treat its "Failed approaches" section as hard-won: do not retry a ruled-out path without saying what changed.
