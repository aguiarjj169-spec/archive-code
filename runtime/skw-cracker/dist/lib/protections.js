function hasAny(hay, needles) {
    const hits = [];
    for (const n of needles)
        if (hay.includes(n))
            hits.push(n);
    return hits;
}
function makeCtx(a) {
    const sectionNames = a.sections.map((s) => s.name.toLowerCase());
    const strings = [...a.stringsSample, ...a.licenseStrings, ...a.suspiciousStrings].map((s) => s.toLowerCase());
    const imports = a.imports.flatMap((i) => [i.dll.toLowerCase(), ...i.functions.map((f) => f.toLowerCase())]);
    const dlls = a.importedDlls.map((d) => d.toLowerCase());
    return {
        a,
        sectionNames,
        sectionNamesJoined: sectionNames.join("|"),
        importsJoined: imports.join("|"),
        stringsJoined: strings.join("\n"),
        dllsJoined: dlls.join("|"),
        highEntropySections: a.sections.filter((s) => s.entropy >= 7.0 && s.rawSize > 0).map((s) => `${s.name}(${s.entropy})`),
        importCount: a.imports.reduce((n, i) => n + i.functions.length, 0)
    };
}
const RULES = [
    {
        name: "VMProtect",
        crackHints: [
            "Evitar patch dentro da VM; atacar boundary antes/depois do check virtualizado.",
            "Trace dinamico para capturar entrada/saida do check (x64dbg/Frida).",
            "Se necessario, dump apos desvirtualizacao parcial e reconstruir fluxo.",
            "Buscar comparacoes/licenca fora do trecho virtualizado."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const secHits = c.sectionNames.filter((n) => n.includes(".vmp") || n.startsWith("vmp"));
            if (secHits.length) {
                score += 50;
                evidence.push(`sections: ${secHits.join(", ")}`);
            }
            const strHits = hasAny(c.stringsJoined, ["vmprotect", "vmp", "protected by vmprotect"]);
            if (strHits.length) {
                score += 25;
                evidence.push(`strings: ${strHits.join(", ")}`);
            }
            if (c.importCount > 0 && c.importCount <= 20 && c.a.isPe) {
                score += 15;
                evidence.push(`imports muito baixos (${c.importCount})`);
            }
            if (c.highEntropySections.some((s) => s.toLowerCase().includes("vmp"))) {
                score += 10;
                evidence.push(`entropy alta em section VMP`);
            }
            return { score, evidence };
        }
    },
    {
        name: "Themida/WinLicense",
        crackHints: [
            "Esperar anti-debug/anti-dump/virtualizacao; usar VM/snapshot.",
            "Dump em OEP real ou apos camada de unpack; reconstruir IAT.",
            "Mapear checks de licenca/HWID no modulo desprotegido.",
            "Evitar NOP cego; preferir hook/patch no ponto de decisao real."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const secHits = c.sectionNames.filter((n) => n.includes("themida") || n.includes("winlice"));
            if (secHits.length) {
                score += 55;
                evidence.push(`sections: ${secHits.join(", ")}`);
            }
            const strHits = hasAny(c.stringsJoined, ["themida", "winlicense", "oreans", "himem", "vbox", "vmware"]);
            if (strHits.length) {
                score += 15;
                evidence.push(`strings: ${Array.from(new Set(strHits)).slice(0, 6).join(", ")}`);
            }
            if (c.importCount > 0 && c.importCount <= 25 && c.a.isPe) {
                score += 10;
                evidence.push(`imports muito baixos (${c.importCount})`);
            }
            const anti = c.a.suspiciousStrings.filter((s) => /IsDebuggerPresent|NtQueryInformationProcess|CheckRemoteDebuggerPresent|NtSetInformationThread/i.test(s));
            if (anti.length) {
                score += 10;
                evidence.push(`APIs anti-debug: ${anti.slice(0, 5).join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "ASProtect",
        crackHints: [
            "Achar OEP apos unpack (break em VirtualProtect/VirtualAlloc).",
            "Dump e rebuild de imports.",
            "Localizar rotina de registro/license no codigo real."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const secHits = c.sectionNames.filter((n) => n.includes(".aspack") || n.includes("asprotect") || n.includes(".adata"));
            if (secHits.length) {
                score += 55;
                evidence.push(`sections: ${secHits.join(", ")}`);
            }
            const strHits = hasAny(c.stringsJoined, ["asprotect", "aspack"]);
            if (strHits.length) {
                score += 25;
                evidence.push(`strings: ${strHits.join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "Enigma Protector",
        crackHints: [
            "Mapear check de registro/HWID/nome+serial.",
            "Interceptar API de validacao (hook) ou patch de branch apos validacao.",
            "Verificar checks redundantes em startup/timer/save."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const secHits = c.sectionNames.filter((n) => n.includes("enigma"));
            if (secHits.length) {
                score += 55;
                evidence.push(`sections: ${secHits.join(", ")}`);
            }
            const strHits = hasAny(c.stringsJoined, ["enigma protector", "enigma", "registration", "hardware id"]);
            if (strHits.includes("enigma protector")) {
                score += 35;
                evidence.push("string: enigma protector");
            }
            else if (strHits.includes("enigma")) {
                score += 20;
                evidence.push("string: enigma");
            }
            return { score, evidence };
        }
    },
    {
        name: "UPX",
        crackHints: [
            "Tentar `upx -d` (se nao modificado).",
            "Se modificado, dump manual no OEP e rebuild imports."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const secHits = c.sectionNames.filter((n) => n.includes("upx"));
            if (secHits.length) {
                score += 70;
                evidence.push(`sections: ${secHits.join(", ")}`);
            }
            const strHits = hasAny(c.stringsJoined, ["upx!", "upx"]);
            if (strHits.includes("upx!")) {
                score += 20;
                evidence.push("string: UPX!");
            }
            return { score, evidence };
        }
    },
    {
        name: "MPRESS",
        crackHints: ["Dump em OEP e rebuild imports; verificar se e MPRESS modificado."],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const secHits = c.sectionNames.filter((n) => n.includes(".mpress") || n.includes("mpress"));
            if (secHits.length) {
                score += 70;
                evidence.push(`sections: ${secHits.join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "Armadillo",
        crackHints: ["Identificar protection DLL/certificado; atacar check de registro/licenca."],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const strHits = hasAny(c.stringsJoined, ["armadillo", "silicon realms", "armaccess"]);
            if (strHits.length) {
                score += 60;
                evidence.push(`strings: ${strHits.join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "Obsidium",
        crackHints: ["Quebrar anti-debug e localizar validacao de licenca; patch/hook no boundary."],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const strHits = hasAny(c.stringsJoined, ["obsidium"]);
            if (strHits.length) {
                score += 60;
                evidence.push("string: obsidium");
            }
            return { score, evidence };
        }
    },
    {
        name: "Denuvo/SteamDRM (sinal)",
        crackHints: [
            "Separar o que e cliente local vs servidor/entitlement.",
            "Nao assumir bypass local total sem evidencia; mapear checks e triggers locais."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const strHits = hasAny(c.stringsJoined, ["denuvo", "steamstub", "steam_api", "steamentitlement"]);
            if (strHits.length) {
                score += 35;
                evidence.push(`strings: ${Array.from(new Set(strHits)).slice(0, 5).join(", ")}`);
            }
            const dllHits = hasAny(c.dllsJoined, ["steam_api.dll", "steam_api64.dll"]);
            if (dllHits.length) {
                score += 10;
                evidence.push(`dlls: ${dllHits.join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: ".NET Obfuscation (generico)",
        crackHints: [
            "Abrir em dnSpy/ILSpy; se ofuscado, usar de4dot/deobfuscator adequado.",
            "Buscar strings/licenca por xref no managed code."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const isDotNet = c.dllsJoined.includes("mscoree.dll") || c.stringsJoined.includes("#strings") || c.stringsJoined.includes("clr");
            if (isDotNet) {
                score += 20;
                evidence.push(".NET/CLR indicators");
            }
            const conf = hasAny(c.stringsJoined, ["confuser", "dotnetreactor", "eazfuscator", "smartassembly", "babel obfuscator"]);
            if (conf.length) {
                score += 55;
                evidence.push(`strings: ${conf.join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "Electron/ASAR (app empacotado)",
        crackHints: [
            "Extrair app.asar e localizar gate em JS/bundle.",
            "Patch e repack; se houver addon nativo, analisar binario separado."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const hits = hasAny(c.stringsJoined, ["electron.asar", "app.asar", "node.dll", "chrome_elf.dll"]);
            if (hits.length) {
                score += 45;
                evidence.push(`strings: ${Array.from(new Set(hits)).slice(0, 6).join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "Code Virtualizer / Oreans (VM)",
        crackHints: [
            "Tratar como VM: atacar boundary/retorno, nao patchar bytecode interno.",
            "Trace de entrada/saida da funcao virtualizada; hook no caller."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const secHits = c.sectionNames.filter((n) => n.includes("vlizer") || n.includes("oreans"));
            if (secHits.length) {
                score += 55;
                evidence.push(`sections: ${secHits.join(", ")}`);
            }
            const strHits = hasAny(c.stringsJoined, ["code virtualizer", "oreans technologies"]);
            if (strHits.length) {
                score += 35;
                evidence.push(`strings: ${strHits.join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "Safengine / SafeEngine Shielden",
        crackHints: [
            "Unpack em VM/snapshot; identificar OEP e reconstruir IAT.",
            "Anti-debug forte: neutralizar checks seletivamente."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const secHits = c.sectionNames.filter((n) => n.includes(".sedat") || n.includes("safengine"));
            if (secHits.length) {
                score += 60;
                evidence.push(`sections: ${secHits.join(", ")}`);
            }
            const strHits = hasAny(c.stringsJoined, ["safengine", "shielden"]);
            if (strHits.length) {
                score += 30;
                evidence.push(`strings: ${strHits.join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "Arxan / GuardIT",
        crackHints: [
            "Mapear guards de integridade e checks redundantes.",
            "Patch/hook apenas apos mapear cobertura; preferir hook runtime seletivo."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const strHits = hasAny(c.stringsJoined, ["arxan", "guardit", "guard-it"]);
            if (strHits.length) {
                score += 55;
                evidence.push(`strings: ${strHits.join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "SecuROM / SafeDisc / StarForce (sinal)",
        crackHints: [
            "Identificar trigger (CD/disc/auth/service); mapear checks locais.",
            "Trabalhar em VM/snapshot; preferir hook de API de validacao."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const strHits = hasAny(c.stringsJoined, ["securom", "safedisc", "starforce", "secdrv"]);
            if (strHits.length) {
                score += 45;
                evidence.push(`strings: ${Array.from(new Set(strHits)).join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "Dongle/License Manager (HASP/Sentinel/FlexLM/LM-X)",
        crackHints: [
            "Mapear API de licenca/dongle (Hasp/Sentinel/FlexLM) e hookar retorno.",
            "Identificar challenge/response; considerar emulador/forged response so com evidencia."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const dllHits = hasAny(c.dllsJoined, ["hasp_windows", "sentinel", "lmgr", "flexlm", "lmx"]);
            if (dllHits.length) {
                score += 45;
                evidence.push(`dlls: ${Array.from(new Set(dllHits)).join(", ")}`);
            }
            const strHits = hasAny(c.stringsJoined, ["sentinel", "hasp", "flexlm", "lm-x", "dongle", "license manager"]);
            if (strHits.length) {
                score += 25;
                evidence.push(`strings: ${Array.from(new Set(strHits)).slice(0, 6).join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "PyInstaller / Python empacotado",
        crackHints: [
            "Extrair payload (pyinstxtractor), descompilar .pyc, localizar gate em Python.",
            "Se houver modulo nativo, analisar binario separado."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const strHits = hasAny(c.stringsJoined, ["pyinstaller", "pyi-archive", "python3", "python.dll", "_mei"]);
            const dllHits = hasAny(c.dllsJoined, ["python3.dll", "python39.dll", "python310.dll", "python311.dll", "python312.dll"]);
            if (strHits.includes("pyinstaller") || strHits.includes("pyi-archive")) {
                score += 60;
                evidence.push("strings: pyinstaller");
            }
            if (dllHits.length) {
                score += 20;
                evidence.push(`dlls: ${dllHits.join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "Inno Setup / NSIS / Installer",
        crackHints: [
            "Extrair instalador (7z/innounp), analisar payload real (EXE/DLL).",
            "Nao crackear wrapper se o alvo real estiver dentro."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const strHits = hasAny(c.stringsJoined, ["inno setup", "innosetup", "nullsoft", "nsis error", "install script"]);
            if (strHits.length) {
                score += 55;
                evidence.push(`strings: ${Array.from(new Set(strHits)).slice(0, 5).join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "AutoIt / Script empacotado",
        crackHints: [
            "Extrair script (AutoIt extractor), localizar gate/validacao no script.",
            "Reempacotar apos patch se necessario."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const strHits = hasAny(c.stringsJoined, ["autoit", "au3!", "aut2exe"]);
            if (strHits.length) {
                score += 55;
                evidence.push(`strings: ${Array.from(new Set(strHits)).join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "Java/JAR launcher",
        crackHints: [
            "Extrair JAR, descompilar (jadx/cfr), localizar check de licenca.",
            "Patch bytecode/smali-like java e rejar/assinar conforme necessario."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const strHits = hasAny(c.stringsJoined, [".jar", "javaw.exe", "jvm.dll", "main-class"]);
            if (strHits.length) {
                score += 35;
                evidence.push(`strings: ${Array.from(new Set(strHits)).slice(0, 5).join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "Go binary (sinal)",
        crackHints: [
            "Usar analisadores Go-aware (Ghidra/IDA scripts); strings/simbolos podem ajudar.",
            "Focar no fluxo de licenca/erro por xrefs."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const strHits = hasAny(c.stringsJoined, ["go build id", "runtime.main", "go:buildid"]);
            if (strHits.length) {
                score += 45;
                evidence.push(`strings: ${Array.from(new Set(strHits)).slice(0, 4).join(", ")}`);
            }
            return { score, evidence };
        }
    },
    {
        name: "Rust binary (sinal)",
        crackHints: [
            "Procurar strings panic/paths; mapear fluxo por xrefs para mensagens.",
            "Usar simbolos se presentes; senao focar em boundary de validacao."
        ],
        check: (c) => {
            let score = 0;
            const evidence = [];
            const strHits = hasAny(c.stringsJoined, ["rustc", ".rs", "core::panicking", "std::panicking"]);
            if (strHits.length) {
                score += 35;
                evidence.push(`strings: ${Array.from(new Set(strHits)).slice(0, 4).join(", ")}`);
            }
            return { score, evidence };
        }
    }
];
function toConfidence(score) {
    if (score >= 60)
        return "alta";
    if (score >= 30)
        return "media";
    return "baixa";
}
export function detectProtections(a) {
    const ctx = makeCtx(a);
    const hits = [];
    for (const rule of RULES) {
        const { score, evidence } = rule.check(ctx);
        if (score <= 0)
            continue;
        hits.push({
            name: rule.name,
            score,
            confidence: toConfidence(score),
            evidence,
            crackHints: rule.crackHints
        });
    }
    // Generic heuristics
    const genericEvidence = [];
    if (ctx.highEntropySections.length)
        genericEvidence.push(`sections com entropy alta: ${ctx.highEntropySections.slice(0, 5).join(", ")}`);
    if (ctx.importCount > 0 && ctx.importCount <= 15)
        genericEvidence.push(`poucos imports (${ctx.importCount})`);
    if (a.suspiciousStrings.length)
        genericEvidence.push(`APIs suspeitas: ${a.suspiciousStrings.slice(0, 8).join(", ")}`);
    if (a.licenseStrings.length)
        genericEvidence.push(`strings de licenca/trial: ${a.licenseStrings.slice(0, 8).join(", ")}`);
    if (genericEvidence.length) {
        const score = Math.min(55, genericEvidence.length * 12);
        hits.push({
            name: "Heuristica: possivel packer/protecao/licenciamento custom",
            score,
            confidence: toConfidence(score),
            evidence: genericEvidence,
            crackHints: [
                "Confirmar com analise estatica/dinamica (DIE, strings, xrefs, debug).",
                "Mapear gates de licenca/trial/ativacao antes de patch.",
                "Se houver packer, dump/unpack e reanalisar binario real."
            ]
        });
    }
    hits.sort((x, y) => y.score - x.score);
    const primary = hits.length ? hits[0] : null;
    const tags = [];
    if (a.isPe)
        tags.push("pe");
    if (a.arch)
        tags.push(a.arch);
    if (ctx.highEntropySections.length)
        tags.push("high-entropy");
    if (ctx.importCount <= 15 && a.isPe)
        tags.push("few-imports");
    if (a.licenseStrings.length)
        tags.push("license-strings");
    const summary = primary
        ? `Protecao provavel: ${primary.name} (confianca ${primary.confidence}, score ${primary.score}).`
        : "Nenhuma protecao conhecida detectada por assinatura; verificar heuristicas/manual.";
    return { target: a.path, detected: hits, primary, tags, summary };
}
//# sourceMappingURL=protections.js.map