import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
const AC_SIGNATURES = [
    {
        name: "Easy Anti-Cheat (EAC)",
        tipo: "hibrido",
        files: ["easyanticheat.exe", "easyanticheat_eos.exe", "easyanticheat_setup.exe", "eac_launcher.exe", "start_protected_game.exe", "easyanticheat.sys", "easyanticheat_eos.sys"],
        strings: ["easyanticheat", "easy anti-cheat", "eac launcher", "eosanticheat", "start_protected_game", "[eac]"],
        dlls: ["easyanticheat.dll", "easyanticheat_x64.dll", "easyanticheat_eos.dll", "eossdk-win64-shipping.dll"],
        services: ["EasyAntiCheat", "EasyAntiCheat_EOS", "EAC"],
        drivers: ["EasyAntiCheat", "EasyAntiCheat_EOS", "EasyAntiCheatSys"],
        processes: ["EasyAntiCheat.exe", "EasyAntiCheat_EOS.exe", "EasyAntiCheat_Setup.exe"],
        bypass_resumo: [
            "User-mode: overlay externo + leitura de memoria com handle minimo; evitar hooks no jogo; polling suave.",
            "Kernel (se user-mode bloqueado): driver read-only para ler memoria; NUNCA escrever em regioes protegidas sem entender CRC; esconder handle/thread.",
            "Bypass de integridade: nao injetar DLL no processo protegido; usar processo externo ou driver; evitar CreateRemoteThread/LoadLibrary.",
            "Confirmar servico/driver EAC ativo em runtime antes de montar bypass."
        ],
        bypass_tipo_recomendado: "Externo (user-mode) primeiro; se bloqueado, driver kernel read-only + overlay externo. Evitar internal DLL injection.",
        risco: "Alto em online/ranked: ban por telemetria/heartbeat/integridade. Testar offline/conta alt."
    },
    {
        name: "BattlEye (BE)",
        tipo: "hibrido",
        files: ["beservice.exe", "beservice_x64.exe", "belauncher.exe", "bedaisy.sys", "beclient.dll", "beclient_x64.dll"],
        strings: ["battleye", "battlEye launcher", "beservice", "bedaisy", "belib", "beclient"],
        dlls: ["beclient.dll", "beclient_x64.dll", "bedaisy.dll"],
        services: ["BEService", "BattlEye Service"],
        drivers: ["BEDaisy", "BEDaisy.sys"],
        processes: ["BEService.exe", "BEService_x64.exe"],
        bypass_resumo: [
            "User-mode: externo, sem injecao; leitura via RPM/driver; overlay separado; jitter de leitura.",
            "Kernel: BE usa BEDaisy.sys. Para acesso serio: driver proprio com leitura fisica/CR3, cuidado com callbacks/handles.",
            "Evitar: hooks inline no game, DLL injection, threads suspeitas no processo alvo.",
            "Heartbeat/report: manter footprint minimo."
        ],
        bypass_tipo_recomendado: "Externo + driver kernel read-only (physical/CR3) para leitura; overlay externo. Sem internal injection.",
        risco: "Muito alto online. BE tem bans delayed/hwid. Usar ambiente isolado/conta alt."
    },
    {
        name: "Riot Vanguard",
        tipo: "kernel",
        files: ["vgk.sys", "vgc.exe", "vgc.ico", "vgtray.exe", "vanguard.dll"],
        strings: ["riot vanguard", "vgk.sys", "vgc.exe", "vanguard tray", "vgk"],
        dlls: ["vgk.sys"],
        services: ["vgc", "vgk", "Riot Vanguard"],
        drivers: ["vgk"],
        processes: ["vgc.exe", "vgtray.exe"],
        bypass_resumo: [
            "Anti-cheat boot-start/kernel (vgk.sys) com componente user-mode (vgc). Superficie agressiva.",
            "User-mode puro geralmente insuficiente para leitura protegida; exige abordagem kernel/boot/hipervisor muito especifica.",
            "DMA/hardware e hipervisor sao caminhos comuns de pesquisa, mas complexos e de alto risco.",
            "Nao prometer bypass seguro online: tratar como alvo de pesquisa controlada/lab."
        ],
        bypass_tipo_recomendado: "Pesquisa/lab: DMA ou hypervisor (alto custo). User-mode externo so para dados nao protegidos.",
        risco: "Extremo. Kernel boot-start, bans agressivos (inclui HWID)."
    },
    {
        name: "Valve Anti-Cheat (VAC)",
        tipo: "user-mode",
        files: ["steamservice.exe"],
        strings: ["valve anti-cheat", "vac ban", "vac authentication", "vac3", "vac secure mode"],
        dlls: ["steamservice.dll"],
        services: ["Steam Client Service"],
        drivers: [],
        processes: ["steamservice.exe"],
        bypass_resumo: [
            "VAC roda user-mode (modulos streamed). Foca em detectar cheats conhecidos/assinaturas/hooks.",
            "User-mode externo: evitar hooks no processo; leitura cuidadosa; randomizar padroes.",
            "Nao usar cheats publicos/assinados; build unico ajuda contra assinatura.",
            "Bans delayed: teste em conta alt."
        ],
        bypass_tipo_recomendado: "Externo user-mode (read-only) + overlay externo; evitar injecao/hook interno.",
        risco: "Medio/alto. Bans delayed e por assinatura."
    },
    {
        name: "Ricochet (Call of Duty)",
        tipo: "kernel",
        files: ["randgrid.sys", "cod.exe"],
        strings: ["ricochet", "activision anti-cheat", "randgrid"],
        dlls: [],
        services: ["Randgrid", "atvi-randgrid_srvc"],
        drivers: ["Randgrid", "atvi-randgrid_srvc"],
        processes: [],
        bypass_resumo: [
            "Driver kernel + telemetria server-side. Mitigacoes incluem cloaking/ofuscacao de dados do cliente.",
            "Leitura externa simples pode pegar dados falsos/cloaked; precisa validar o que e real.",
            "Kernel/DMA/hipervisor para leitura real; ainda ha analise server-side de comportamento.",
            "Nao confiar so em aim/ESP obvio: server-side tambem pega estatistica."
        ],
        bypass_tipo_recomendado: "Kernel read-only/DMA + cuidado com cloaking; limitar features para reduzir flag server-side.",
        risco: "Muito alto (kernel + server-side + shadowban)."
    },
    {
        name: "ACE / Anti-Cheat Expert (Tencent)",
        tipo: "hibrido",
        files: ["ace-service64.exe", "ace-service.exe", "ace_tray.exe", "anti-cheatexpert", "ace_guard.sys"],
        strings: ["anti-cheat expert", "anticheatexpert", "ace-service", "tencent ace", "ace_guard", "ace_base"],
        dlls: [],
        services: ["AntiCheatExpert Service", "AntiCheatExpert Protection", "ACE-GAME"],
        drivers: ["ACE-BASE", "ACE-GAME"],
        processes: ["ACE-Service64.exe", "SGuard64.exe"],
        bypass_resumo: [
            "Comum em mobile e alguns PC. Tem componentes user/kernel conforme produto.",
            "Mobile: hook nativo (Frida) so em lab; bypass de integridade/assinatura; emulador detectado.",
            "PC: tratar como hibrido; externo + driver read-only; evitar injecao."
        ],
        bypass_tipo_recomendado: "Mobile: Frida/patch local em lab. PC: externo/driver read-only.",
        risco: "Alto. Pode incluir deteccao de emulador/root/hook."
    },
    {
        name: "FACEIT/ESEA Anti-Cheat",
        tipo: "kernel",
        files: ["faceitservice.exe", "faceitclient.exe", "faceit.sys"],
        strings: ["faceit anti-cheat", "faceit client", "esea client", "esea anti-cheat"],
        dlls: [],
        services: ["FACEIT Service"],
        drivers: ["faceit"],
        processes: ["FACEITService.exe", "FACEITClient.exe"],
        bypass_resumo: [
            "Anti-cheats de torneio geralmente kernel-level e agressivos.",
            "Requer abordagem kernel/DMA/hipervisor; user-mode injection e suicidio.",
            "Superficie reduzida para lab/pesquisa."
        ],
        bypass_tipo_recomendado: "DMA/hipervisor (pesquisa). Evitar qualquer injecao user-mode.",
        risco: "Extremo."
    },
    {
        name: "nProtect GameGuard",
        tipo: "kernel",
        files: ["gameguard.des", "gamemon.des", "ggerror.des", "gamemon64.des"],
        strings: ["nprotect gameguard", "gameguard.des", "gamemon.des", "npggsvc"],
        dlls: [],
        services: ["npggsvc"],
        drivers: ["npggNT", "GameGuard"],
        processes: ["GameMon.des", "GameMon64.des"],
        bypass_resumo: [
            "Anti-cheat kernel antigo mas intrusivo (driver).",
            "Externo pode funcionar para leitura basica; hooks/injecao detectados.",
            "Para contorno serio: driver read-only, esconder modulo, timing cuidadoso."
        ],
        bypass_tipo_recomendado: "Externo user-mode; se necessario kernel read-only.",
        risco: "Alto."
    },
    {
        name: "XIGNCODE3",
        tipo: "hibrido",
        files: ["x3.xem", "xhunter1.sys", "xcorona.xem", "xcorona64.xem"],
        strings: ["xigncode", "wellbia", "xhunter", "x3.xem"],
        dlls: [],
        services: [],
        drivers: ["xhunter1"],
        processes: [],
        bypass_resumo: [
            "Hibrido (user+kernel em algumas configs). Fingerprint de modulos e heartbeat.",
            "Externo sem injecao; evitar overlays injetados; driver read-only se preciso."
        ],
        bypass_tipo_recomendado: "Externo + kernel read-only quando necessario.",
        risco: "Alto."
    },
    {
        name: "Hyperion / Byfron (Roblox)",
        tipo: "hibrido",
        files: ["robloxplayerbeta.exe", "hyperion", "byfron"],
        strings: ["hyperion", "byfron", "robloxplayerbeta"],
        dlls: [],
        services: [],
        drivers: [],
        processes: ["RobloxPlayerBeta.exe"],
        bypass_resumo: [
            "Protecao moderna com ofuscacao/anti-tamper e componentes user/kernel.",
            "Foco em analise local (offsets/estruturas) e modo externo quando possivel; injecao e muito arriscada.",
            "Requer atualizacao por build."
        ],
        bypass_tipo_recomendado: "Externo read-only / pesquisa de offsets por build.",
        risco: "Alto; muda com frequencia."
    },
    {
        name: "HoYoProtect / mhyprot",
        tipo: "kernel",
        files: ["mhyprot2.sys", "mhyprot3.sys", "mhypbase.dll", "hoYoverse.exe"],
        strings: ["mhyprot", "mihoyo", "hoyoverse", "mhypbase"],
        dlls: ["mhypbase.dll"],
        services: ["mhyprot2", "mhyprot3"],
        drivers: ["mhyprot2", "mhyprot3"],
        processes: [],
        bypass_resumo: [
            "Driver kernel (mhyprot). Superficie de leitura/escrita kernel historicamente abusada; versoes modernas endurecidas.",
            "Preferir externo sem tocar driver; para pesquisa, ambiente isolado."
        ],
        bypass_tipo_recomendado: "Externo user-mode; pesquisa kernel apenas em lab isolado.",
        risco: "Alto."
    },
    {
        name: "PunkBuster",
        tipo: "user-mode",
        files: ["pbsvc.exe", "pbagent.exe", "pbcl.dll", "pbcls.dll"],
        strings: ["punkbuster", "even balance", "pbsvc"],
        dlls: ["pbcl.dll", "pbcls.dll"],
        services: ["PnkBstrA", "PnkBstrB"],
        drivers: [],
        processes: ["PnkBstrA.exe", "PnkBstrB.exe"],
        bypass_resumo: ["Scanner user-mode classico; externo read-only e evitar injecao/hooks conhecidos.", "Assinaturas de modulos e screenshots; manter footprint baixo."],
        bypass_tipo_recomendado: "Externo user-mode read-only.",
        risco: "Medio."
    },
    {
        name: "Anti-Cheat mobile (Tencent/ACE/Anogs/mtg2)",
        tipo: "mobile",
        files: ["libanogs.so", "libanort.so", "libacegame.so", "libtersafe.so", "libtersafe2.so", "libmtpclient.so", "libtprt.so", "libshella.so", "libshellx.so"],
        strings: ["anogs", "anort", "acegame", "tersafe", "mtpclient", "tprt", "mobile.tencent", "anti-cheat expert", "com.tencent", "kgame", "igl", "antilog"],
        dlls: ["libanogs.so", "libacegame.so", "libtersafe.so"],
        services: [],
        drivers: [],
        processes: [],
        bypass_resumo: [
            "Mobile: validar se alvo e APK/IPA e se lib nativa do AC esta embarcada (lib/arm64-v8a, armeabi-v7a).",
            "Bypass em lab: Frida/ptrace hook em checks de integridade, assinatura, root/emulador; patch smali/native; reempaque+assinatura de teste.",
            "Nao confiar so em string: confirmar libs reais no APK (unzip) e classes.dex; testar em dispositivo/emulador autorizado.",
            "Se servidor valida estado, separar gate local (integridade/root detection) de telemetria/remota."
        ],
        bypass_tipo_recomendado: "Mobile lab: Frida + patch smali/native + repack (somente alvo autorizado).",
        risco: "Alto. Deteccao de root/emulador/hook/integridade e ban por conta/ID."
    },
    {
        name: "Unity/IL2CPP hardening (mobile/PC)",
        tipo: "desconhecido",
        files: ["libil2cpp.so", "global-metadata.dat", "libunity.so", "GameAssembly.dll", "UnityPlayer.dll"],
        strings: ["il2cpp", "gameassembly", "unityplayer", "global-metadata.dat"],
        dlls: ["libil2cpp.so", "libunity.so", "GameAssembly.dll", "UnityPlayer.dll"],
        services: [],
        drivers: [],
        processes: [],
        bypass_resumo: [
            "Nao e anti-cheat por si, mas indica stack Unity/IL2CPP - relevante para cheat (offsets, dump, metadata).",
            "Usar Il2CppDumper/Frida/metadata parsing; se houver AC junto, combinar com bypass do AC.",
            "Para APK: extrair libil2cpp.so + global-metadata.dat e reconstruir symbols/offsets."
        ],
        bypass_tipo_recomendado: "Mapear engine (IL2CPP/Mono) + extrair offsets; depois decidir externo/interno.",
        risco: "Variavel (depende do AC real junto)."
    }
];
function makeCtx(a) {
    const strings = [...(a.stringsSample || []), ...(a.licenseStrings || []), ...(a.suspiciousStrings || []), ...(a.stringHits || []).map((s) => s.value || "")].map(s => String(s).toLowerCase());
    const imports = (a.imports || []).flatMap(i => [i.dll.toLowerCase(), ...(i.functions || []).map(f => f.toLowerCase())]);
    const dlls = (a.importedDlls || []).map(d => d.toLowerCase());
    const pathLower = (a.path || "").toLowerCase();
    const fileName = pathLower.split(/[\\/]/).pop() || pathLower;
    return { stringsJoined: strings.join("\n"), dllsJoined: dlls.join("|"), importsJoined: imports.join("|"), fileName, pathLower };
}
function hasAny(hay, needles) {
    const hits = [];
    for (const n of needles) {
        const nl = n.toLowerCase();
        if (hay.includes(nl))
            hits.push(n);
    }
    return Array.from(new Set(hits)).slice(0, 8);
}
function conf(score) {
    if (score >= 70)
        return "alta";
    if (score >= 35)
        return "media";
    return "baixa";
}
function safeExec(cmd, timeoutMs = 4000) {
    try {
        return execSync(cmd, { encoding: "utf8", timeout: timeoutMs, stdio: ["ignore", "pipe", "pipe"], windowsHide: true }).toString();
    }
    catch (e) {
        const out = (e?.stdout || "") + "\n" + (e?.stderr || "");
        return out.toString();
    }
}
function norm(s) { return (s || "").toLowerCase().trim(); }
function listDirSafe(dir) {
    try {
        return fs.readdirSync(dir);
    }
    catch {
        return [];
    }
}
function collectFolderEvidence(targetPath) {
    const checked = [];
    const foundFiles = [];
    try {
        const abs = path.resolve(targetPath);
        const dir = fs.existsSync(abs) && fs.statSync(abs).isDirectory() ? abs : path.dirname(abs);
        const dirsToScan = [dir, path.join(dir, "EasyAntiCheat"), path.join(dir, "BattlEye"), path.join(dir, "AntiCheat"), path.join(dir, "CommonRedist"), path.dirname(dir)];
        const seen = new Set();
        for (const d of dirsToScan) {
            const nd = norm(path.resolve(d));
            if (seen.has(nd))
                continue;
            seen.add(nd);
            if (!fs.existsSync(d))
                continue;
            checked.push(d);
            for (const name of listDirSafe(d)) {
                const lower = name.toLowerCase();
                for (const sig of AC_SIGNATURES) {
                    for (const f of sig.files) {
                        if (lower === f.toLowerCase() || lower.includes(f.toLowerCase())) {
                            foundFiles.push(path.join(d, name));
                        }
                    }
                }
            }
        }
        return { scannedDir: dir, foundFiles: Array.from(new Set(foundFiles)).slice(0, 60), checked: Array.from(new Set(checked)).slice(0, 20) };
    }
    catch {
        return { scannedDir: null, foundFiles: [], checked };
    }
}
export function collectRuntimeAntiCheatEvidence(targetPath) {
    const result = { foundFiles: [], foundServices: [], foundDrivers: [], foundProcesses: [], scannedDir: null, checked: [], errors: [] };
    const folder = collectFolderEvidence(targetPath);
    result.scannedDir = folder.scannedDir;
    result.foundFiles = folder.foundFiles;
    result.checked.push(...folder.checked.map(d => `dir:${d}`));
    if (process.platform !== "win32") {
        result.errors.push("runtime check de servico/driver/processo so no Windows; no Linux/macOS apenas scan de pasta");
        return result;
    }
    // Processes
    try {
        const t = safeExec("tasklist /FO CSV /NH", 5000);
        result.checked.push("tasklist");
        const lower = t.toLowerCase();
        for (const sig of AC_SIGNATURES) {
            for (const p of sig.processes) {
                if (lower.includes(p.toLowerCase()))
                    result.foundProcesses.push(`${sig.name}: ${p}`);
            }
        }
    }
    catch (e) {
        result.errors.push(`tasklist: ${e?.message || e}`);
    }
    // Services
    try {
        const t = safeExec('powershell -NoProfile -Command "Get-Service | Select-Object -ExpandProperty Name"', 6000);
        result.checked.push("Get-Service");
        const lines = t.split(/\r?\n/).map(norm).filter(Boolean);
        const set = new Set(lines);
        for (const sig of AC_SIGNATURES) {
            for (const svc of sig.services) {
                const ls = norm(svc);
                if (set.has(ls) || lines.some(l => l.includes(ls)))
                    result.foundServices.push(`${sig.name}: ${svc}`);
            }
        }
    }
    catch (e) {
        result.errors.push(`services: ${e?.message || e}`);
    }
    // Drivers
    try {
        const t = safeExec('powershell -NoProfile -Command "Get-CimInstance Win32_SystemDriver | Select-Object -ExpandProperty Name"', 8000);
        result.checked.push("Win32_SystemDriver");
        const lines = t.split(/\r?\n/).map(norm).filter(Boolean);
        for (const sig of AC_SIGNATURES) {
            for (const drv of sig.drivers) {
                const ld = norm(drv);
                if (lines.some(l => l === ld || l.includes(ld)))
                    result.foundDrivers.push(`${sig.name}: ${drv}`);
            }
        }
    }
    catch (e) {
        result.errors.push(`drivers: ${e?.message || e}`);
    }
    // Common driver file presence (strong signal)
    const sysPaths = [
        "C:\\Windows\\System32\\drivers\\EasyAntiCheat.sys",
        "C:\\Windows\\System32\\drivers\\EasyAntiCheat_EOS.sys",
        "C:\\Windows\\System32\\drivers\\BEDaisy.sys",
        "C:\\Windows\\System32\\drivers\\vgk.sys",
        "C:\\Windows\\System32\\drivers\\atvi-randgrid_srvc.sys",
        "C:\\Windows\\System32\\drivers\\xhunter1.sys",
        "C:\\Windows\\System32\\drivers\\mhyprot2.sys",
        "C:\\Windows\\System32\\drivers\\mhyprot3.sys"
    ];
    result.checked.push("known-driver-paths");
    for (const sp of sysPaths) {
        try {
            if (fs.existsSync(sp))
                result.foundDrivers.push(`driver-file: ${sp}`);
        }
        catch { }
    }
    result.foundServices = Array.from(new Set(result.foundServices)).slice(0, 40);
    result.foundDrivers = Array.from(new Set(result.foundDrivers)).slice(0, 40);
    result.foundProcesses = Array.from(new Set(result.foundProcesses)).slice(0, 40);
    result.foundFiles = Array.from(new Set(result.foundFiles)).slice(0, 60);
    return result;
}
export function detectAntiCheat(a, runtime) {
    const ctx = makeCtx(a);
    const hits = [];
    for (const sig of AC_SIGNATURES) {
        const evStatic = [
            ...hasAny(ctx.fileName + "\n" + ctx.pathLower, sig.files),
            ...hasAny(ctx.stringsJoined, sig.strings),
            ...hasAny(ctx.dllsJoined, sig.dlls),
        ];
        const evRuntime = [];
        if (runtime) {
            for (const f of runtime.foundFiles) {
                const lf = f.toLowerCase();
                if (sig.files.some(x => lf.includes(x.toLowerCase())) || sig.strings.some(x => lf.includes(x.toLowerCase())))
                    evRuntime.push(`file:${f}`);
            }
            for (const s of runtime.foundServices) {
                if (s.toLowerCase().startsWith(sig.name.toLowerCase()) || sig.services.some(x => s.toLowerCase().includes(x.toLowerCase())))
                    evRuntime.push(`service:${s}`);
            }
            for (const d of runtime.foundDrivers) {
                if (sig.drivers.some(x => d.toLowerCase().includes(x.toLowerCase())))
                    evRuntime.push(`driver:${d}`);
            }
            for (const p of runtime.foundProcesses) {
                if (sig.processes.some(x => p.toLowerCase().includes(x.toLowerCase())))
                    evRuntime.push(`process:${p}`);
            }
        }
        const ev = Array.from(new Set([...evStatic.map(x => `static:${x}`), ...evRuntime])).slice(0, 20);
        const staticScore = Math.min(60, evStatic.length * 20);
        const runtimeScore = Math.min(60, evRuntime.length * 25);
        const score = Math.min(100, staticScore + runtimeScore);
        if (score <= 0)
            continue;
        hits.push({
            name: sig.name,
            confidence: conf(score),
            evidence: ev,
            tipo: sig.tipo,
            bypass_resumo: sig.bypass_resumo,
            bypass_tipo_recomendado: sig.bypass_tipo_recomendado,
            risco: sig.risco,
        });
    }
    // Generic heuristics
    if (hits.length === 0) {
        const generic = [...hasAny(ctx.stringsJoined, ["anticheat", "anti-cheat", "anti cheat", "anti_tamper", "integrity check", "hack detected", "cheat detected", "screenshot", "heartbeat"]), ...hasAny(ctx.fileName + "\n" + ctx.pathLower, ["anticheat", "anti_cheat"])];
        if (generic.length > 0) {
            hits.push({
                name: "Anti-cheat/anti-tamper (generico)", confidence: "baixa", evidence: generic.map(x => `static:${x}`), tipo: "desconhecido",
                bypass_resumo: [
                    "Sinais genericos detectados, mas sem assinatura forte de produto conhecido.",
                    "Confirmar em runtime: processos/servicos/drivers e modulos carregados no jogo.",
                    "Comecar por mapeamento e rota segura: externo read-only primeiro; kernel so se necessario."
                ],
                bypass_tipo_recomendado: "Mapear primeiro; padrao seguro: externo read-only + overlay externo.",
                risco: "Desconhecido ate confirmar produto."
            });
        }
    }
    hits.sort((a, b) => (b.confidence === "alta" ? 3 : b.confidence === "media" ? 2 : 1) - (a.confidence === "alta" ? 3 : a.confidence === "media" ? 2 : 1) || (b.evidence.length - a.evidence.length));
    const primary = hits[0] || null;
    const summary = primary
        ? `Anti-cheat provavel: ${primary.name} (${primary.confidence}, ${primary.tipo}). Bypass recomendado: ${primary.bypass_tipo_recomendado}`
        : "Nenhuma assinatura forte de anti-cheat conhecida detectada. Pode ser AC custom, server-side, ou sem AC.";
    return {
        target: a.path,
        kind: a.kind,
        detected: hits,
        primary,
        summary,
        next_steps: [
            "Confirmar em runtime: processos/servicos/drivers (EasyAntiCheat*.sys, BEDaisy.sys, vgk.sys etc).",
            "Se houver AC kernel, preferir externo read-only; kernel/DMA so em lab controlado.",
            "Definir objetivo do cheat (ESP/aim/trigger/radar/misc) e modo (externo/interno/kernel/dma).",
            "Se quiser, eu monto a base do cheat agora (pergunta_montar_cheat)."
        ],
        validation: {
            mode: runtime ? "static+runtime" : "static",
            checked: runtime?.checked || ["static-pe-strings-imports"],
            folder_scan: { scanned_dir: runtime?.scannedDir || null, hits: runtime?.foundFiles || [] },
            runtime: { services: runtime?.foundServices || [], drivers: runtime?.foundDrivers || [], processes: runtime?.foundProcesses || [], errors: runtime?.errors || [] },
            notes: [
                runtime ? "Validacao REAL: scan de pasta + checagem de servicos/drivers/processos no Windows." : "Somente analise estatica do arquivo; rode detectar_anticheat para validacao REAL.",
                "Assinatura estatica sozinha nao prova AC ativo; confirmacao forte = driver/servico/processo/arquivo do AC presente."
            ]
        }
    };
}
//# sourceMappingURL=anticheat.js.map