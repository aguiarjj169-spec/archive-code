import fs from "node:fs";
import path from "node:path";
const LEVEL_NAMES = {
    1: "Basico",
    2: "Intermediario",
    3: "Avancado",
    4: "Elite"
};
function nowIsoDate() {
    return new Date().toISOString().slice(0, 10);
}
export function dataDir(root) {
    return path.join(root, "data");
}
export function lessonsPath(root) {
    return path.join(dataDir(root), "lessons.md");
}
export function statePath(root) {
    return path.join(dataDir(root), "state.json");
}
export function ensureDataFiles(root) {
    const dir = dataDir(root);
    fs.mkdirSync(dir, { recursive: true });
    fs.mkdirSync(path.join(dir, "cases"), { recursive: true });
    const lp = lessonsPath(root);
    if (!fs.existsSync(lp)) {
        fs.writeFileSync(lp, `# CRACKER SKW - Lessons Log

Registro cumulativo de aprendizado. Nunca apagar entradas; apenas acrescentar.

## Nivel atual
- Nivel: 1 (Basico)
- Casos concluidos: 0
- Ultima atualizacao: ${nowIsoDate()}
- Criterio: subir nivel somente com evidencia de casos reais mais dificeis resolvidos.

## Entradas
- (vazio - primeira entrada sera adicionada no proximo caso)
`, "utf8");
    }
    const sp = statePath(root);
    if (!fs.existsSync(sp)) {
        const initial = {
            level: 1,
            levelName: "Basico",
            casesCompleted: 0,
            successCount: 0,
            lastUpdate: nowIsoDate(),
            history: []
        };
        fs.writeFileSync(sp, JSON.stringify(initial, null, 2), "utf8");
    }
}
export function readState(root) {
    ensureDataFiles(root);
    try {
        const raw = fs.readFileSync(statePath(root), "utf8");
        const parsed = JSON.parse(raw);
        return {
            level: parsed.level || 1,
            levelName: parsed.levelName || LEVEL_NAMES[parsed.level || 1] || "Basico",
            casesCompleted: parsed.casesCompleted || 0,
            successCount: parsed.successCount || 0,
            lastUpdate: parsed.lastUpdate || nowIsoDate(),
            history: Array.isArray(parsed.history) ? parsed.history : []
        };
    }
    catch {
        return { level: 1, levelName: "Basico", casesCompleted: 0, successCount: 0, lastUpdate: nowIsoDate(), history: [] };
    }
}
export function writeState(root, state) {
    ensureDataFiles(root);
    fs.writeFileSync(statePath(root), JSON.stringify(state, null, 2), "utf8");
}
function difficultyWeight(d) {
    switch ((d || "").toLowerCase()) {
        case "elite": return 4;
        case "avancado": return 3;
        case "intermediario": return 2;
        default: return 1;
    }
}
export function computeLevel(state) {
    // Evidence-based progression: requires enough cases and harder-case evidence.
    const maxDiff = Math.max(1, ...state.history.map((h) => difficultyWeight(h.difficulty)));
    const n = state.casesCompleted;
    const wins = state.successCount;
    let level = 1;
    if (n >= 2 && wins >= 1 && maxDiff >= 2)
        level = 2;
    if (n >= 5 && wins >= 2 && maxDiff >= 3)
        level = 3;
    if (n >= 10 && wins >= 4 && maxDiff >= 4)
        level = 4;
    // never go above evidenced max difficulty by too much
    if (level > maxDiff + 0)
        level = Math.min(level, Math.max(1, maxDiff));
    return { level, levelName: LEVEL_NAMES[level] || "Basico" };
}
export function appendLesson(root, rec) {
    ensureDataFiles(root);
    const date = rec.date || nowIsoDate();
    const entry = `
### ${date} - ${rec.target || "(alvo sem nome)"}${rec.type ? ` (${rec.type})` : ""}
- **Hash:** ${rec.hash || "-"}
- **Tipo:** ${rec.type || "-"}
- **Protecao detectada:** ${rec.protection || "-"}
- **O que o usuario sabia:** ${rec.userKnowledge || "-"}
- **Objetivo:** ${rec.objective || "-"}
- **Engenharia reversa (resumo):** ${rec.reSummary || "-"}
- **Rota tentada:** ${rec.attemptedRoute || "-"}
- **Rota que funcionou:** ${rec.workedRoute || "-"}
- **Bloqueios/erros:** ${rec.blockers || "-"}
- **Validacao:** ${rec.validation || "-"}
- **Padrao reutilizavel:** ${rec.reusablePattern || "-"}
- **Proximo atalho:** ${rec.nextShortcut || "-"}
- **Nivel sugerido apos caso:** ${rec.difficulty || "basico"}
`;
    const lp = lessonsPath(root);
    let content = fs.readFileSync(lp, "utf8");
    if (content.includes("- (vazio - primeira entrada sera adicionada no proximo caso)")) {
        content = content.replace("- (vazio - primeira entrada sera adicionada no proximo caso)", entry.trimStart());
    }
    else {
        content += "\n" + entry;
    }
    const state = readState(root);
    state.casesCompleted += 1;
    const ok = /ok|sucesso|passou|funcionou|validado/i.test(rec.validation || "") || (!!rec.workedRoute && !/falhou/i.test(rec.workedRoute));
    if (ok)
        state.successCount += 1;
    state.lastUpdate = date;
    state.history.push({
        date,
        target: rec.target || "(alvo sem nome)",
        protection: rec.protection,
        difficulty: rec.difficulty || "basico",
        result: rec.validation || (rec.workedRoute ? "registrado" : "pendente")
    });
    if (state.history.length > 500)
        state.history = state.history.slice(-500);
    const lvl = computeLevel(state);
    state.level = lvl.level;
    state.levelName = lvl.levelName;
    // Update header in lessons.md
    content = content.replace(/## Nivel atual[\s\S]*?## Entradas/, `## Nivel atual
- Nivel: ${state.level} (${state.levelName})
- Casos concluidos: ${state.casesCompleted}
- Sucessos registrados: ${state.successCount}
- Ultima atualizacao: ${state.lastUpdate}
- Criterio: subir nivel somente com evidencia de casos reais mais dificeis resolvidos.

## Entradas`);
    fs.writeFileSync(lp, content, "utf8");
    writeState(root, state);
    return { state, entry };
}
export function readLessons(root) {
    ensureDataFiles(root);
    return fs.readFileSync(lessonsPath(root), "utf8");
}
//# sourceMappingURL=lessons.js.map