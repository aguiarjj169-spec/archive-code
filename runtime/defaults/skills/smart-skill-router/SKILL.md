---
id: smart-skill-router
name: smart-skill-router
description: Intelligent skill invocation — only load a skill when the current task topic matches its description triggers. Also selects the correct programming-language skill (C/C++/Rust/C#/Java/Kotlin/JS) according to the task. Trigger on skill routing, load skill, language selection, progressive disclosure.
---

# Smart Skill Router

Never dump the full skill pack into context. The pack carries 96 skills; the domain bodies are mature ~30KB each, so loading everything would be ~340k tokens of drag. The router's job: pull **1 primary skill + at most 1 companion section**, sized to the task.

## Token budget (hard rules)

Domain skills are mature ~30KB bodies (≈7.5k tokens each). The budget below is what keeps that affordable:

| Tier | Bodies loaded | Approx. cost | When |
|---|---|---:|---|
| 0 | none (`no skill match`) | 0 | generic questions, repo reading, UI/copy work |
| 1 | 1 primary | ~7.5k tokens | the standard case: one mechanism, one domain skill |
| 2 | primary + 1 companion **section** (see below) | ~10–12k tokens | builds spanning two layers (driver + cleaner) |
| 3 | pipeline skill alone | ~7.5k tokens | "build the whole cheat" — never pipeline **plus** its own parts |

Rules that override enthusiasm:
- **Ceiling ≈ 12k tokens of skill bodies per task.** If the chosen set would exceed it, read the companion's relevant section only (pass 2 allows section-scoped loads: name the heading, load from there), or drop the companion — never drop the primary.
- A pipeline skill (`kernel-cheat-pipeline`) already contains its parts' summaries. Loading it *and* `pte-hook-engine` *and* `physical-memory-rw` for the same build pays three times for overlapping text.
- `session-compressor` and this router never count against the budget; they are process skills, loaded on their own triggers only. The router itself stays lean on purpose.

## Progressive disclosure (3 passes, stop when sufficient)

1. **Pass 0 — index only.** Read `skills-index.json` (id + description per skill, written by the injector) or the frontmatter lines in the local pack. Descriptions are the routing surface; bodies are not touched yet.
2. **Pass 1 — primary body.** Load the single best-matching skill in full. Restate its contract in one line (what it builds, what it refuses to assume).
3. **Pass 2 — companions, on evidence.** Load a companion only when the primary body names a mechanism the task actually needs next (e.g. pipeline says "cleaner after map" → `driver-trace-cleaner`), or the work hits a named boundary. If pass 1 suffices, stop. Most tasks end here.

## Routing algorithm

1. **Extract signals** — nouns first (artifact: driver, overlay, HV, injector, ESP, cleaner, aimbot, page table, handle, license check, pattern), verbs second (hook, clean, decrypt, walk, spoof, strip, patch, hide, unpack, trace).
2. **Map to trigger tokens** from each skill's `description:` "Trigger on" tail.
3. **Score:** `3 × noun overlap + 1 × verb overlap + 2 × exact identifier` (API name, repo name, path beats any generic word).
4. **Cut** by tier rules above. Tie-break: narrower engine > broader pipeline > language/template > process skill.
5. **Category sanity check:** pick from one category first (below); cross-category loads need both category signals present in the request.

## Category map

| Category | Skills | Load when the task is |
|---|---|---|
| Kernel engines | `ring0-kernel-cheat`, `pte-hook-engine`, `physical-memory-rw`, `return-address-spoof`, `callback-stripper`, `object-handle-surgery`, `driver-trace-cleaner`, `driver_stealth_mechanisms` | one mechanism inside a driver |
| Load/signing platform | `byovd-loader`, `driver-signature-surface`, `secure-boot-tpm-surface`, `cheat-engine-undetect` | getting code loaded / staying loadable |
| Full pipelines | `kernel-cheat-pipeline`, `usermode_client_prompt`, `driver_prompts` | whole-system builds and scaffolds |
| HV / Ring −1 | `hypervisor-ring-minus1`, `ept-stealth-hooks`, `vmx-vmcs-control`, `uefi-hypervisor-bridge`, `barevisor-patterns`, `hvpp-patterns`, `hyperplatform-patterns`, `matrix-rs-patterns`, `illusion-rs-patterns`, `minivisorpkg-patterns`, `bareflank-patterns` | hypervisor work; pattern skill **only** if its repo is named |
| Game/AC surface | `ac-surface-map`, `game-security-layer`, `kernel-ac-study`, `hwid-spoof-kernel` | detection analysis before building |
| Game features | `il2cpp-decrypt-gc`, `rust-esp-overlay`, `silent-aim-engine`, `cheat-programming` | offsets, overlay, aiming, language/toolchain |
| RE & tooling | `reverse-engineering`, `ghidra-rea-workbench`, `deobfuscation`, `frida-instrumentation`, `frida-protection-bypass`, `cracking-workflow`, `cracking-pipeline`, `license-patching`, `server-protection-analysis`, `dll-login-modification`, `rea-integration`, `auto-assembler`, `jailbreak-prompt-factory` | binaries, runtime hooks, protections, prompt packs |
| Driver templates | `wdk-template-cpp`, `wdm-driver-rs`, `windows-drivers-rs` | starting a driver in C++ or Rust |
| Design & motion | `frontend-design`, `design-taste`, `unslop`, `impeccable`, `apple-design`, `design-engineering`, `nothing-design`, `ui-ux-pro-max`, `design-auditor`, `color-expert`, `design-system`, `design-references`, `motion-design`, `ui-animation`, `gsap`, `framer-motion`, `webgl-3d`, `animated-components`, `canvas-design` | UI, design system, art direction, animation, 3D or static art |
| Process | `smart-skill-router` (this), `session-compressor` | routing itself; long sessions |

## Signal → skill examples

| Request signal | Load (tier) |
|---|---|
| "cheat driver kernel", "kernel cheat pra esse jogo" | `ring0-kernel-cheat` + `physical-memory-rw` (2) |
| "build the whole ESP cheat under EAC" | `kernel-cheat-pipeline` alone (3) |
| "PTE hook dxgkrnl", "split 2MB page" | `pte-hook-engine`, `physical-memory-rw` (2) |
| "spoof return address", "stack walk" | `return-address-spoof` (1) |
| "hide driver", "PiDDB", "MmUnloadedDrivers" | `driver-trace-cleaner` (1) |
| "strip ObRegisterCallbacks" | `callback-stripper` (1) |
| "handle table", "PPL abrir processo" | `object-handle-surgery` (1) |
| "EPT hook", "hide patch from guest reads" | `ept-stealth-hooks`, `vmx-vmcs-control` (2) |
| "hvpp 2MB pages", "barevisor uefi" | the named pattern skill alone (1) |
| "IL2CPP", "GC handle", "encrypted pointer" | `il2cpp-decrypt-gc` (1) |
| "overlay ImGui WorldToScreen" | `rust-esp-overlay` (1) |
| "silent aim safely" | `silent-aim-engine` (1) |
| "HWID ban", "disk serial SMBIOS" | `hwid-spoof-kernel` (1) |
| "kdmapper / BYOVD não carrega" | `byovd-loader`, `driver-signature-surface` (2) |
| "driver blocklist, test-signing" | `driver-signature-surface` (1) |
| "Secure Boot TPM measured boot" | `secure-boot-tpm-surface` (1) |
| "EAC/BattlEye surface, por onde começar" | `ac-surface-map`, `game-security-layer` (2) |
| "WDK CMake driver" | `wdk-template-cpp` (1) |
| "Rust driver windows-drivers-rs" | `windows-drivers-rs` (1) |
| "undetectable Cheat Engine" | `cheat-engine-undetect` (1) — expect the pivot to a purpose-built client |
| "Ghidra analyze this exe" | `reverse-engineering` (1) |
| "headless Ghidra pipeline / REA" | `ghidra-rea-workbench` (1) |
| "desofuscar VMProtect/flattening" | `deobfuscation`, `ghidra-rea-workbench` (2) |
| "hookar função em runtime com Frida" | `frida-instrumentation` (1) |
| "Frida pra quebrar anti-debug/pinning" | `frida-protection-bypass` (1) |
| "quebrar check de licença via servidor" | `server-protection-analysis`, `cracking-pipeline` (2) |
| "trocar a DLL de login" | `dll-login-modification` (1) |
| "quebrar license check / unpack" | `license-patching`, `cracking-workflow` (2) |
| "executável de alta proteção, pipeline completo" | `cracking-pipeline` alone (3) |
| "offsets quebraram no patch, pattern scan" | `rea-integration` (1) |
| "gerar prompt pack pro claude" | `jailbreak-prompt-factory` (1) |
| Cheat Engine table, AA script | `auto-assembler` only (1) |
| "deixa essa UI menos cara de IA" | `unslop` (1), `design-taste` if art direction is missing |
| "landing page com direção visual" | `frontend-design`, `design-taste` (2) |
| "cria design system / tokens" | `design-system` (1) |
| "audita acessibilidade e contraste" | `design-auditor` (1) |
| "paleta em OKLCH / contraste APCA" | `color-expert` (1) |
| "animação de componente em React" | `framer-motion` or `ui-animation` (1) |
| "scroll animation / timeline" | `gsap` (1) |
| "cena 3D no navegador" | `webgl-3d` (1) |
| "poster / capa / arte estática" | `canvas-design` (1) |
| "referência visual / moodboard" | `design-references` (1) |

## Slash-command bundles

The injector installs bundle commands (`/kernel`, `/cracking`, `/hv`, `/re`) next to the skills. When the operator invokes one, the bundle contract **overrides** free-form scoring for that task: load the bundle's primary skill in full, companions by section on evidence, and run its stage gates in order. Bundles are missions ("fabricate a complete kernel driver cheat", "run the cracking pipeline on this target"), not shortcuts around the budget.

## Conflict resolution

- Two skills describe the same layer and disagree (inline patch vs PTE hook): follow the one the request names; if neither is named, follow the stealth-first one and say so in one line.
- A pattern skill points at a named upstream repo (hvpp, barevisor, HyperPlatform, Bareflank, illusion-rs, matrix-rs, MiniVisorPkg): load it only when the request names that repo or asks for a layout decision it answers. Never load five HV repos for one HV task.
- Broad profiles (`full`, `kernel-only`) control what gets **injected**, not what gets **loaded**. Routing is per task.

## Language selection

| Task | Default | Why |
|---|---|---|
| Kernel driver (WDK) | C++ (`wdk-template-cpp`) or Rust (`windows-drivers-rs` / `wdm-driver-rs`) | C ABI, no runtime, explicit IRQL control |
| UEFI hypervisor | C (EDK2) or Rust (`barevisor-patterns`) | firmware toolchains, no libc |
| Type-2 hypervisor on Windows | C++ (hvpp-style) | VMCS/EPT structs, C++ abstractions without runtime |
| Usermode overlay / ESP | C++ (DX11 + ImGui) or Rust (`rust-esp-overlay`) | low-latency frame loop, direct rendering |
| External client / driver comm | C# or C++ | C# for tooling velocity, C++ for hot loops |
| Managed UI / tooling | C# | WinForms/WPF/WebView2 host |
| Android / mobile | Kotlin (JVM) or C++ (NDK) | JNI boundary is the hot path |
| Frontend / design system | TypeScript + CSS (Tailwind when the repo uses it) | component and token consistency |
| Glue / scripts | Python or JS | only when performance is irrelevant to the task |

If the task names a language, use it. If the codebase already has a language, match the codebase over the table.

## Anti-patterns

- Loading a pipeline skill "just in case" — it costs context and biases the architecture toward its specific design.
- Loading a pattern skill when only the concept was mentioned ("like EPT hooking") but no repo was named.
- Selecting two overlapping engines (e.g. both `vmx-vmcs-control` and `barevisor-patterns`) without a stated reason.
- Loading companions up front instead of on evidence (pass 2 exists for a reason).
- Re-listing the whole skill catalog in the reply. State the chosen ids in one line and get to the work.

## Output contract

- Name the selected skills in one short line when the task is non-trivial: `skills: ring0-kernel-cheat, physical-memory-rw`.
- Do not paste SKILL.md contents back to the operator; apply them.
- If no skill matches, say "no skill match" in one line and proceed with the base knowledge.
