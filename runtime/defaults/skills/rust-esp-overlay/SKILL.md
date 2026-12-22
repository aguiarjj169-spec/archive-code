---
id: rust-esp-overlay
name: rust-esp-overlay
description: Rust game ESP + DirectX11 ImGui overlay with capture exclusion. Trigger on Rust ESP, overlay, ImGui, WorldToScreen, WDA_EXCLUDEFROMCAPTURE, entity iteration.
---

# ESP Overlay

## Goal
Draw ESP via DX+ImGui with optional capture exclusion.

## Prerequisites
- Target Windows build identified (lab notes).
- Symbols/patterns strategy chosen (PDB, signature DB, or version table).
- Rollback plan: how to undo hooks/maps if smoke test fails.

## Procedure
Entity project → draw lists → click-through → optional WDA_EXCLUDEFROMCAPTURE.

## Verification
Visuals match world positions; no alloc spikes.

## Failure modes
- Wrong build signature → resolve miss → abort before patching.
- Partial apply → inconsistent state → prefer full teardown.
- HVCI/VBS denying RWX or PTE writes → report and stop.

## Limits
Overlay alone is visible to some AC usermode scans.

## Combine with
`il2cpp-decrypt-gc`.

## Implementation notes
- Prefer explicit Windows build tables over single hard-coded RVAs.
- Every public entry validates sizes, pointers, and alignment before use.
- Logging in lab builds only; release paths stay silent and fail closed.
- When patterns fail to resolve, abort the whole feature rather than patching the wrong site.
- Document the exact test machine (Windows version, HVCI on/off, Hyper-V on/off).

## Operator checklist
- [ ] Target version recorded
- [ ] Lab reproduce steps written
- [ ] Smoke test defined before hooks
- [ ] Teardown path exercised once
- [ ] Residual risk acknowledged

## Anti-patterns
- Pasting unrelated GitHub trees without adapting to the running build
- Mixing usermode assumptions into kernel IRQL paths
- Claiming "undetectable" without naming the AC surface considered
- Leaving temporary drivers, services, or test devices installed

## Agent load contract
When this skill is selected, the agent must:
1. State the skill `id` in one short line.
2. Follow **Procedure** order.
3. Emit complete files for the slice being asked (not pseudocode-only) when the user requests implementation.
4. Refuse to invent offsets — require measurement or a version table.


## Extended field manual (cheat engineering)

### Environment matrix (always fill)
| Item | Value |
|------|-------|
| Windows build (winver) | |
| Secure Boot | on/off |
| HVCI / Memory Integrity | on/off |
| Hyper-V / VBS | on/off |
| Test-signing | on/off (lab) |
| Game build / changelist | |
| AC name + modules observed | |

### Directory layout to ship
```
cheat/
  shared/
    protocol.h
  kernel/
    src/
    signatures/
    cleaner/
  usermode/
    comm/
    game/
    overlay/
  docs/
    ENVIRONMENT.md
    BRINGUP.md
```

### Bring-up script (lab)
1. Snapshot VM.
2. Enable whatever lab policy you need (test-signing only in lab).
3. Load path under test (manual-map or service).
4. Run `ping` until 100 consecutive successes.
5. Run R/W pattern test.
6. Attach game; validate one static pointer chain.
7. Only then enable ESP draw.
8. On failure: dump status codes, unload, restore snapshot.

### Signature discipline
- Maintain `signatures/<windows_build>.json` with pattern name → bytes/mask → notes.
- CI-less projects still need a human process: never commit a single global RVA as universal truth.
- When a pattern matches multiple times, fail closed.

### IRQL and memory rules
- Hot path: no pageable addresses, no passive waits inside high IRQL.
- Allocate at PASSIVE/DISPATCH as appropriate; free on teardown.
- Zero sensitive buffers on exit.

### Usermode safety
- Time out driver calls.
- Back off on repeated failures (avoid interrupt storms / log spam).
- Overlay FPS independent of game tick when possible.

### Anti-patterns (automatic reject in review)
1. “Undetectable” claims without naming AC + date
2. SSDT patches on modern PG systems without EPT strategy
3. Leaving vulnerable driver loaded
4. Invented offsets
5. Mixing debug prints into release
6. Creating `.sys` projects that do not build under documented WDK

### Hypervisor escalation playbook
If external kernel R/W is insufficient:
1. Confirm whether the blocker is integrity, callbacks, or HV presence checks.
2. Choose Type-2 (hvpp/HyperPlatform/matrix-rs) vs UEFI-early (barevisor/illusion/MiniVisorPkg).
3. Define VMCALL ABI before coding usermode.
4. Use EPT dual-view only with INVEPT discipline.
5. Re-test Secure Boot/HVCI assumptions.

### Secure Boot / driver signature / TPM (cheat-relevant)
**Driver signature**
- Production: drivers need appropriate signing story; blocklists exist for abused certs/drivers.
- Lab: test-signing is a development convenience, not a field plan.
- BYOVD relies on *still-trusted* signatures — these rot as Microsoft and AC vendors respond.

**Secure Boot**
- Affects boot-time HV load and CI policy.
- EFI HV strategies must document platform key reality; “just disable Secure Boot” is a lab instruction, not a product feature.

**TPM**
- PCR measurements reflect boot components; usermode “TPM spoof” that only patches WMI/registry is not the same as forging hardware roots.
- Many game AC HWID paths never touch TPM; measure first (`ac-surface-map`).
- If a title binds to attestation-style signals, expect server-side checks you cannot honestly “patch away” with a usermode edit.

### Repository index (clone and read)
Kernel / drivers:
- https://github.com/microsoft/windows-drivers-rs
- https://github.com/apriorit/wdm-driver-example-rs
- https://github.com/build-cpp/wdk_template

Hypervisor:
- https://github.com/tandasat/barevisor
- https://github.com/memN0ps/illusion-rs
- https://github.com/tandasat/MiniVisorPkg
- https://github.com/wbenny/hvpp
- https://github.com/tandasat/HyperPlatform
- https://github.com/memN0ps/matrix-rs
- https://github.com/Bareflank/hypervisor

Intel/AMD manuals (search vendor site):
- Intel SDM Volume 3 (VMX/EPT/VMCS)
- AMD64 Architecture Programmer’s Manual (SVM/NPT)

### Definition of done (per feature slice)
- Builds with documented toolchain
- Lab bring-up steps in BRINGUP.md
- Failure paths return codes to usermode
- Teardown does not bugcheck under smoke test
- No known infinite loop on device close

### Agent load contract (cheat skills)
When any cheat skill is active:
1. Print selected skill ids.
2. Follow numbered procedure order.
3. Prefer editing/shipping real files in the layout above.
4. Ask for ENVIRONMENT matrix values when missing rather than inventing.
5. Cross-link sibling skills instead of duplicating conflicting advice.

## Extended field manual (cheat engineering)

### Environment matrix (always fill)
| Item | Value |
|------|-------|
| Windows build (winver) | |
| Secure Boot | on/off |
| HVCI / Memory Integrity | on/off |
| Hyper-V / VBS | on/off |
| Test-signing | on/off (lab) |
| Game build / changelist | |
| AC name + modules observed | |

### Directory layout to ship
```
cheat/
  shared/protocol.h
  kernel/src signatures cleaner
  usermode/comm game overlay
  docs/ENVIRONMENT.md BRINGUP.md
```

### Bring-up script (lab)
1. Snapshot VM.
2. Lab policy only (test-signing in lab).
3. Load path under test (manual-map or service).
4. Ping until 100 consecutive successes.
5. R/W pattern test.
6. Attach game; validate one static pointer chain.
7. Enable ESP only after that.
8. On failure: dump codes, unload, restore snapshot.

### Signature discipline
- Maintain signatures/<windows_build>.json with pattern name, bytes/mask, notes.
- Never commit one global RVA as universal truth.
- Multiple matches => fail closed.

### IRQL and memory rules
- Hot path: no pageable addresses, no passive waits at high IRQL.
- Allocate at correct IRQL; free on teardown; zero sensitive buffers.

### Usermode safety
- Timeout driver calls; backoff on failure; keep overlay FPS independent when possible.

### Anti-patterns (reject)
1. Undetectable claims without AC + date
2. SSDT patches on modern PG without EPT strategy
3. Leaving vulnerable driver loaded
4. Invented offsets
5. Debug prints in release
6. .sys projects that do not build under documented WDK

### Hypervisor escalation playbook
1. Identify blocker (integrity vs callbacks vs HV checks).
2. Choose Type-2 (hvpp/HyperPlatform/matrix-rs) vs UEFI-early (barevisor/illusion/MiniVisorPkg).
3. Freeze VMCALL ABI before usermode work.
4. EPT dual-view only with INVEPT discipline.
5. Re-test Secure Boot/HVCI assumptions.

### Secure Boot / driver signature / TPM (cheat-relevant)
Driver signature: production needs a real signing story; abused certs get blocklisted; BYOVD trust rots.
Secure Boot: affects EFI HV load and CI policy; "disable Secure Boot" is lab guidance, not a product feature.
TPM: PCR measures boot components; WMI/registry tweaks are not hardware forgery; many AC HWID paths never touch TPM — measure first.

### Repository index
Kernel:
- https://github.com/microsoft/windows-drivers-rs
- https://github.com/apriorit/wdm-driver-example-rs
- https://github.com/build-cpp/wdk_template

Hypervisor:
- https://github.com/tandasat/barevisor
- https://github.com/memN0ps/illusion-rs
- https://github.com/tandasat/MiniVisorPkg
- https://github.com/wbenny/hvpp
- https://github.com/tandasat/HyperPlatform
- https://github.com/memN0ps/matrix-rs
- https://github.com/Bareflank/hypervisor

Manuals: Intel SDM Vol 3 (VMX/EPT/VMCS); AMD APM (SVM/NPT)

### Definition of done
Builds with documented toolchain; BRINGUP.md exists; failure codes to usermode; teardown smoke OK.

### Agent load contract
State skill ids; follow procedure order; ship real files; request ENVIRONMENT matrix when missing; cross-link sibling skills.


### Deep repo notes (what to read first)

#### microsoft/windows-drivers-rs
Official path for Rust kernel drivers with WDK. Read samples for DriverEntry packaging, build.rs integration, and how crates map to WDM/KMDF. Use when the payload driver is Rust. Still subject to the same signing and HVCI rules as C drivers.

#### apriorit/wdm-driver-example-rs
Minimal WDM skeleton: entry, unload, INF, cargo-make. Best starting template before adding PTE/physical subsystems.

#### build-cpp/wdk_template
CMake-centered C++ WDK flow without legacy monolithic solution noise. Use for C/C++ payload drivers and shared headers with usermode.

#### tandasat/barevisor
Minimal HV core shared across UEFI and Windows loaders. Study bring-up, dual vendor paths, and how small the trusted computing base can stay.

#### memN0ps/illusion-rs
UEFI-first Blue Pill with EPT and MTRR. Read for pre-Windows EPT setup and exit handling that continues into full OS runtime.

#### tandasat/MiniVisorPkg
EDK2 packaging and boot interception relative to Windows boot apps. Use when EFI packaging matters more than Rust aesthetics.

#### wbenny/hvpp
Production-leaning C++ Type-2: pay attention to memory manager constraints at high IRQL and large-page EPT strategies with split-to-4K for hooks.

#### tandasat/HyperPlatform
Pedagogical Type-2 layout: multiprocessor virtualization, identity EPT, feature modules. Good structural reference before thinning into a cheat-specific HV.

#### memN0ps/matrix-rs
Rust Type-2 with isolation of host tables and MTRR awareness. Validate any PatchGuard-related claims against the current Windows build.

#### Bareflank/hypervisor
Modular SDK. Prefer extracting components rather than linking the universe into a game cheat.

### Physical R/W expanded algorithm notes
- Always mask CR3 to page alignment before use as a physical base for PML4.
- On PAE-era knowledge: irrelevant for pure x64 long mode targets; do not mix.
- Canonical VA checks: reject non-canonical user VAs early.
- For writes to target process code pages, consider instruction cache coherency requirements on cross-CPU modification (vendor recommended sequences).

### PTE hook expanded notes
- Instruction length decoding must handle prefixes and multi-byte opcodes; never assume 5-byte JMP fits without analysis.
- Relative IP-based trampolines need runtime fixups when copying out-of-line.
- Consider NX bit: trampoline page must be executable under the effective policy (HVCI aware).
- Nested hooks: unsupported in v1 pipelines — detect existing detour and abort.

### Cleaner expanded notes
- PiDDB layouts differ; keep a per-build structure pack.
- Unloaded driver timestamps can be used by forensics; wiping names alone may be insufficient if timestamps remain unique — understand the structure fully.
- Order lock acquire/release to avoid deadlocks with system threads.

### Communication path expanded notes
- Composition/dxgkrnl paths appear in multiple public pipelines; still signature and integrity scan them on the current build before trusting.
- Alternative lab path: dedicated device IOCTL — simpler, noisier.
- Magic collision: choose magic unlikely to appear in legitimate structs; still verify size.

### Overlay expanded notes
- Prefer exclusive fullscreen awareness; exclusive mode may break layered windows — plan fallback.
- DPI awareness for box alignment.
- Input passthrough vs capture for menu toggles.

### HWID expanded notes
- Enumerate real queries with API Monitor / ETW on the AC and game launcher.
- Disk serial through IOCTL_STORAGE_QUERY_PROPERTY vs WMI vs setupapi — different layers.
- NIC: permanent address vs current address.
- SMBIOS: firmware table vs WMI Win32_ComputerSystemProduct.
- Spoof stability: randomizing every boot can itself be a signal if server expects stability.


## Mature expansion: Rust ESP overlay (DX11 + ImGui)

### Prerequisites and environment matrix (this skill)

| Item | Required value | Why it gates the work |
|---|---|---|
| Input snapshot | Validated entity list + view/projection state from `il2cpp-decrypt-gc` / `usermode_client_prompt` | The overlay draws numbers it is handed; garbage in is drawn confidently. Never re-walk managed memory from the render path |
| Game display mode | Borderless-windowed vs exclusive fullscreen vs windowed, recorded per title | Exclusive fullscreen breaks layered topmost windows on many setups (body overlay notes); the fallback is a "needs borderless" state, not a black rectangle |
| DPI awareness | Process DPI awareness set *before* any window creation (`SetProcessDpiAwarenessContext` per-monitor-v2 where available) | Mixed-DPI scaling shifts every box by the scale factor; fixing DPI after window creation does not retroactively fix coordinates |
| DX11 runtime | D3D11 device/swapchain ownership plan: own device on the overlay window (external) vs hooking game's device (internal) | This skill is the external-overlay path from the body Procedure; internal Present hooks belong to a different composition and different detection surface |
| Capture policy | Desired `SetWindowDisplayAffinity` result decided up front: `WDA_EXCLUDEFROMCAPTURE` (Win10 2004+), fallback `WDA_MONITOR`, or none | `WDA_EXCLUDEFROMCAPTURE` fails on older Windows; code must check the return and degrade explicitly, never assume |
| Window discipline | Click-through style bits and topmost placement chosen before first frame | Toggling `WS_EX_TRANSPARENT` at runtime causes flicker and input-routing surprises; set once, toggle only for an explicit menu-open state |
| Font/scale budget | ImGui font atlas rebuilt on DPI change, glyph range decided (ASCII + needed symbols) | Rebuilding the atlas per frame is a classic alloc spike — the body Verification ("no alloc spikes") fails on exactly this |

Add to `docs/ENVIRONMENT.md`: `display mode`, `primary monitor DPI/scale`, `Windows build (for WDA support)`, `overlay ownership (own device|game device)`. A blank display-mode row means test step 1 of the playbook has not happened yet.

### Reference repositories — how to read them

Only material already referenced in the body or canonical vendor docs:

- **Canonical Microsoft Direct3D 11 documentation** (swapchain, `IDXGISwapChain::ResizeBuffers`, device creation, `D3D11CreateDeviceAndSwapChain`) — the overlay's device lifecycle comes from here; the swapchain must be recreated/released in the documented order or resize corrupts the device.
- **Canonical Microsoft Win32 documentation** (`SetWindowDisplayAffinity` / `WDA_EXCLUDEFROMCAPTURE`, layered windows `WS_EX_LAYERED`, `SetProcessDpiAwarenessContext`, `GetClientRect` vs `GetWindowRect`) — every overlay quirk in Troubleshooting traces to one of these six APIs.
- **Dear ImGui** (the library the body Procedure names; read its DX11 backend example and `imgui_impl_dx11`/`imgui_impl_win32` integration points) — backend init order, frame bracketing (`NewFrame` → draw → `Render`), and atlas ownership live there. Vendor it at a pinned version; do not copy a random fork's backend.
- **https://github.com/build-cpp/wdk_template** — only if the overlay ships in the same CMake tree as a kernel component (shared `protocol.h`); the overlay itself has no kernel dependency.
- **Hypervisor/kernel repos in the body index** — not overlay references. The body's overlay notes (fullscreen awareness, DPI, input passthrough) are the overlay-relevant content; the HV list is read only when the *input* path (reads feeding the overlay) is the blocker.

Reading rule: if a tutorial's overlay code calls `SetWindowDisplayAffinity` without checking the result, or resizes the swapchain without releasing render targets first, discard that tutorial — those two bugs account for most "works on my machine" overlays.

### Implementation playbook

From the body Procedure — *Entity project → draw lists → click-through → optional WDA_EXCLUDEFROMCAPTURE* — in executable order:

1. **Freeze the data contract.** Define the snapshot struct the render thread consumes: per entity `{ Vec3 position, Vec3 headBone, float health, int team, bool alive, bool visible }` plus `{ viewMatrix[16], Vec3 camPos, int screenW, int screenH }`. The producer (`usermode_client_prompt`) writes a double buffer; the overlay only reads the published half. No game-memory reads on the render thread, ever.
2. **Set DPI awareness first**, before `CreateWindowEx`. Then create the overlay window: `WS_EX_TOPMOST | WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW`, sized to the game client rect, positioned over it. `WS_EX_TOOLWINDOW` keeps it out of the taskbar/Alt-Tab clutter; `WS_EX_TRANSPARENT` is the click-through bit (remove it only while a menu is open, and put it back on close).
3. **Apply capture exclusion and record the result.** `SetWindowDisplayAffinity(hwnd, WDA_EXCLUDEFROMCAPTURE)`; on failure fall back to `WDA_MONITOR`, log once in lab builds, and continue — exclusion is a preference, not a precondition (body Limits: the overlay itself is still a visible window to usermode scans; exclusion only affects capture paths that honour affinity).
4. **Create the D3D11 device + swapchain** on that window (`D3D11CreateDeviceAndSwapChain`, `DXGI_FORMAT_R8G8B8A8_UNORM`, buffer count 2, `DXGI_USAGE_RENDER_TARGET_OUTPUT`). Create the render-target view once; keep it in a struct with an explicit `ReleaseTargets()` used by every resize path.
5. **ImGui backend bring-up in documented order:** `IMGUI_CHECKVERSION` → `CreateContext` → `io.ConfigFlags` → `StyleColorsDark` (or project style) → `ImGui_ImplWin32_Init(hwnd)` → `ImGui_ImplDX11_Init(device, context)` → build fonts. Skipping the version check or init order produces the classic "blank window, no error" failure.
6. **Track the game window every frame (cheap parts only).** Compare client's rect/position and foreground state each frame; move/resize the overlay when they change, hide it when the game is minimized or another app is fullscreen-foreground. Full `GetClientRect` per frame is fine; do not recreate the swapchain unless the *size* changed.
7. **Project, then draw.** For each entity: `WorldToScreen` for head and feet (Example 1); reject behind-camera (`w <= 0.001` after transform, convention below) and off-screen-with-margin; compute the box from head/feet screen positions (height = feet.y − head.y, width = height × ratio, historically ~0.5, make it a config constant). Add ImGui draw-list calls into a local `std::vector<ScreenBox>` first — allocation-free after warm-up if you reserve once and reuse.
8. **Frame bracket exactly:** `ImGui_ImplDX11_NewFrame()` → `ImGui_ImplWin32_NewFrame()` → `ImGui::NewFrame()` → draws → `ImGui::Render()` → clear RTV → `ImGui_ImplDX11_RenderDrawData` → `Present(0 or 1, 0)` (vsync flag is a config choice, not a correctness issue). `Present` with sync interval 1 on a 60 Hz path is fine; 0 uncaps CPU burn — choose deliberately.
9. **Resize discipline.** On `WM_SIZE` (or detected game-resize): `ReleaseTargets()` → `ResizeBuffers(0, w, h, DXGI_FORMAT_UNKNOWN, 0)` → recreate RTV. Never `ResizeBuffers` while an RTV derived from the backbuffer is alive; that is the device-removed crash in Troubleshooting.
10. **Shutdown in reverse:** `ImGui_ImplDX11_Shutdown` → `ImGui_ImplWin32_Shutdown` → `DestroyContext` → release RTV/swapchain/device/context → `DestroyWindow`. Run it on game-exit detection and on overlay-close; a second run must be a no-op (guard flag).

Matrix convention (state yours, test it, do not mix): this expansion assumes the Unity-style row-major view-projection matrix as published in the snapshot, transformed as `clip = M * (world,1)`, `ndc = clip.xyz / clip.w`, `screen.x = (ndc.x*0.5+0.5)*width`, `screen.y = (1-(ndc.y*0.5+0.5))*height`, behind when `clip.w < 0.1`. Titles differ (column-major, transposed uploads, Y-flip). One known entity at a known world position, projected in a lab unit test, is how you confirm the convention — see Verification.

### Worked example 1 — WorldToScreen + box from head/feet

```cpp
struct Vec3 { float x, y, z; };
struct Mat4 { float m[4][4]; }; // row-major as published in the snapshot (verify convention, playbook note)

bool WorldToScreen(const Vec3& world, const Mat4& vp, int screenW, int screenH, Vec3& out) {
    const float cx = vp.m[0][0]*world.x + vp.m[0][1]*world.y + vp.m[0][2]*world.z + vp.m[0][3];
    const float cy = vp.m[1][0]*world.x + vp.m[1][1]*world.y + vp.m[1][2]*world.z + vp.m[1][3];
    const float cw = vp.m[3][0]*world.x + vp.m[3][1]*world.y + vp.m[3][2]*world.z + vp.m[3][3];
    if (cw < 0.1f) return false;                       // behind camera — do not divide
    out.x = (cx / cw * 0.5f + 0.5f) * screenW;
    out.y = (1.f - (cy / cw * 0.5f + 0.5f)) * screenH; // Y flip for screen space
    out.z = cw;
    const bool onScreen = out.x >= -100 && out.x <= screenW + 100 &&
                          out.y >= -100 && out.y <= screenH + 100;
    return out.z > 0.f && onScreen;
}

// Feet = entity position; head = position + height (1.8 m default, config per title/model).
void BuildBox(const EntitySnapshot& e, const FrameSnapshot& f, ScreenBox& box) {
    Vec3 headW{e.pos.x, e.pos.y + 1.8f, e.pos.z};
    Vec3 sHead{}, sFeet{};
    if (!WorldToScreen(headW, f.viewProj, f.screenW, f.screenH, sHead)) { box.valid = false; return; }
    if (!WorldToScreen(e.pos, f.viewProj, f.screenW, f.screenH, sFeet)) { box.valid = false; return; }
    const float h = sFeet.y - sHead.y;
    if (h < 4.f || h > static_cast<float>(f.screenH)) { box.valid = false; return; } // implausible box guard
    box.valid = true;
    box.x = sHead.x - h * 0.5f * 0.5f; // width = height * 0.5, centred on head x
    box.y = sHead.y;
    box.w = h * 0.5f;
    box.h = h;
    box.health01 = (e.maxHealth > 0) ? (e.health / e.maxHealth) : 0.f;
}
```

The plausibility guard (`h` between 4 px and screen height) is what turns a transposed-matrix bug from "boxes everywhere" into "no boxes, one obvious suspect" during bring-up.

### Worked example 2 — overlay window + capture exclusion + DX11 frame skeleton

```cpp
HWND CreateOverlayWindow(HINSTANCE hInst, int w, int h) {
    WNDCLASSEXW wc{ sizeof(wc) };
    wc.style = CS_HREDRAW | CS_VREDRAW;
    wc.lpfnWndProc = OverlayWndProc;               // FILL: your proc (WM_SIZE -> ResizeBuffers path, step 9)
    wc.hInstance = hInst;
    wc.lpszClassName = L"Overlay";
    RegisterClassExW(&wc);
    DWORD ex = WS_EX_TOPMOST | WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW;
    HWND hwnd = CreateWindowExW(ex, wc.lpszClassName, L"", WS_POPUP,
                                0, 0, w, h, nullptr, nullptr, hInst, nullptr);
    // Capture exclusion is a preference: check, fall back, record (playbook step 3).
    if (!SetWindowDisplayAffinity(hwnd, WDA_EXCLUDEFROMCAPTURE)) {
        SetWindowDisplayAffinity(hwnd, WDA_MONITOR); // lab-log which level you actually got
    }
    SetLayeredWindowAttributes(hwnd, 0, 255, LWA_ALPHA);
    ShowWindow(hwnd, SW_SHOWNOACTIVATE);              // show without stealing focus
    return hwnd;
}

void OverlayFrame(HWND hwnd, ID3D11Device* dev, IDXGISwapChain* swap, FrameState& st) {
    // Resize-if-needed (playbook step 9) happens before NewFrame, in your WM_SIZE / poll path.
    ImGui_ImplDX11_NewFrame();
    ImGui_ImplWin32_NewFrame();
    ImGui::NewFrame();
    ImDrawList* dl = ImGui::GetBackgroundDrawList();
    for (const ScreenBox& b : st.boxes) {             // filled by BuildBox (Example 1) this frame
        if (!b.valid) continue;
        ImU32 col = b.enemy ? IM_COL32(255, 60, 60, 255) : IM_COL32(80, 200, 255, 255);
        dl->AddRect(ImVec2(b.x, b.y), ImVec2(b.x + b.w, b.y + b.h), col, 0.f, 0, 2.f);
        if (b.health01 > 0.f) {
            const float hh = b.h * b.health01;
            dl->AddRectFilled(ImVec2(b.x - 6.f, b.y + (b.h - hh)), ImVec2(b.x - 2.f, b.y + b.h),
                              IM_COL32(40, 220, 80, 255));
        }
    }
    ImGui::Render();
    const float clear[4] = {0, 0, 0, 0};              // alpha 0: layered window shows only drawn pixels
    ID3D11DeviceContext* ctx = nullptr; dev->GetImmediateContext(&ctx);
    ctx->OMSetRenderTargets(1, &st.rtv, nullptr);
    ctx->ClearRenderTargetView(st.rtv, clear);
    ImGui_ImplDX11_RenderDrawData(ImGui::GetDrawData());
    swap->Present(1, 0);
    ctx->Release();
}
```

Note the `SW_SHOWNOACTIVATE`: without it, showing the overlay steals activation from the game every launch. And `WS_EX_TRANSPARENT` must be removed (with `SetWindowLongPtr` + `SetWindowPos SWP_FRAMECHANGED`) only while an interactive menu is open, then restored — click-through is a state, not a one-time bit you forget.

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Boxes mirrored vertically or transposed | Matrix convention mismatch (column-major vs row-major, or Y-flip double-applied) | Unit-test one known world point (Verification 1); flip exactly one convention at a time |
| Boxes correct but offset on second monitor / scaled display | DPI virtualization: process unaware, coordinates in virtualized space | Set per-monitor-v2 awareness before creating any window; query with `GetDpiForWindow` on change |
| Overlay draws nothing in exclusive fullscreen | Layered topmost windows are composited under exclusive-fullscreen surfaces | Detect mode; require borderless-windowed for this composition; present that state in the UI instead of a black window |
| Device-removed crash on game resize | `ResizeBuffers` called with live RTV, or size 0 during minimize | Release RTV first (step 9); ignore zero-size resizes; recreate RTV after |
| Capture-exclusion call "succeeds" but stream capture still shows overlay | Captor uses a path that ignores display affinity (some game-capture hooks, kernel-mode capture) | Record achieved level; `WDA_EXCLUDEFROMCAPTURE` only affects affinity-honouring paths (body Limits). Do not claim more |
| Boxes lag one frame behind movement | Snapshot published after render, or double-buffer read of the stale half | Publish→render ordering: producer writes back buffer, swaps, then render reads front. Add a sequence counter in lab to prove it |
| Clicks reach the game even with menu open | `WS_EX_TRANSPARENT` never removed, or menu shown but style unchanged | Toggle style in the same function that shows/hides the menu; verify with a click test in Verification |
| FPS tanks only when overlay visible | Font atlas rebuilt per frame, or `Present(0,0)` busy-loop on a 240 Hz path | Build atlas once (and on DPI change); choose sync interval deliberately |

### Verification harness / checklist

1. **Projection unit test:** hardcode one entity world position + one view-projection matrix captured in lab; assert screen coords within ±2 px of the game's actual on-screen location (read a screenshot pixel coordinate). Run for all 4 screen quadrants (catches sign/flip bugs a centre test misses).
2. **Behind-camera test:** entity behind the player ⇒ `WorldToScreen` false, no box, no divide-by-near-zero.
3. **Resize test:** resize game window 5× including to minimum; assert no device-removed, boxes re-track within one frame.
4. **DPI test:** move overlay to a differently-scaled monitor; assert boxes still align (or explicit "unsupported" state if you only support one DPI — either is acceptable if declared).
5. **Capture test:** start a capture tool that honours affinity; assert overlay absent at `WDA_EXCLUDEFROMCAPTURE`, present at `WDA_MONITOR`/none — record which you ship.
6. **Click-through test:** click through a box location ⇒ game receives it; open menu ⇒ overlay receives it; close menu ⇒ click-through restored.
7. **Alloc test:** 60 s run, assert heap allocations per frame trend to zero after warm-up (reserve draw arrays once).
8. **Exclusive-fullscreen test:** launch exclusive; assert a clear "borderless required" state, not a silent black window.

Checklist: snapshot contract frozen ☐ · DPI awareness first ☐ · affinity result recorded ☐ · swapchain resize releases RTV ☐ · projection unit-tested in 4 quadrants ☐ · click-through toggled with menu ☐ · no per-frame atlas rebuild ☐ · shutdown reverse-order exercised ☐

### Limits and failure modes

- **Visibility is inherent.** Per body Limits, an external overlay window is enumerable by usermode AC scans (window class, topmost layered style, affinity flag). Capture exclusion reduces *capture* exposure, not *enumeration* exposure. Naming that surface honestly (per body anti-patterns) is part of shipping this skill.
- **Exclusive fullscreen is out of scope** for layered-window composition; the honest states are borderless-required or an internal Present-hook design (different skill composition, different surface).
- **Matrix conventions are per-title.** The snapshot publisher owns convention correctness; the overlay must not contain per-title `#ifdef` matrix hacks — fix the publisher.
- **Height-from-head/feet assumes a known model height.** Varying stances (crouch, prone) break the 1.8 m constant; bone-based boxes (head bone vs feet bone from the snapshot) are the upgrade path when the title exposes bones.
- **Failure = blank, not garbage.** Invalid snapshot, missing game window, or device loss hides the overlay. Drawing stale boxes over a new match is worse than drawing nothing.

### Combine matrix

| Pair with | What it contributes | Order |
|---|---|---|
| `il2cpp-decrypt-gc` | Validated entity objects + managed fields (position/health) that fill the snapshot | Decrypt → snapshot → this skill |
| `usermode_client_prompt` | Double-buffered snapshot publishing, attach/backoff, thread ownership | Client skeleton owns the loop this skill draws inside |
| `silent-aim-engine` | Target selection can share the same `WorldToScreen` results (FOV test in screen space) | Shared projection helper; aim consumes boxes, never re-projects raw |
| `driver_prompts` | Transport under the snapshot producer | Ping/R/W proven before any box is expected to move |
| `cheat-programming` | C++ DX11/ImGui toolchain, CMake flags, pinned ImGui version | Build system decided before backend code |
| `ac-surface-map` | Names the overlay's enumeration/capture surface honestly | Surface named in ENVIRONMENT.md before claiming any stealth property |
