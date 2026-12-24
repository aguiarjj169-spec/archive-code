// Biblioteca nativa de skills do Archive Code: lista, busca, roteia, carrega e injeta
// as skills no .opencode de qualquer projeto.
const fs = require('node:fs');
const path = require('node:path');

function installRoot() {
  return process.env.ARCHIVE_INSTALL_ROOT || path.resolve(__dirname, '..');
}

function skillsDirs() {
  const dirs = [path.join(installRoot(), 'runtime', 'defaults', 'skills')];
  if (process.env.ARCHIVE_CONFIG_ROOT) dirs.push(path.join(process.env.ARCHIVE_CONFIG_ROOT, 'skills'));
  const home = process.env.USERPROFILE || process.env.HOME || '';
  if (home) {
    const cfg = path.join(home, '.config', 'archive', 'skills');
    if (!dirs.includes(cfg)) dirs.push(cfg);
  }
  return dirs.filter(dir => fs.existsSync(dir));
}

function parseFrontmatter(text) {
  const meta = {};
  const m = String(text || '').replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return meta;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
  }
  return meta;
}

let cache = null;
function loadSkills(force = false) {
  if (cache && !force) return cache;
  const found = new Map();
  for (const dir of skillsDirs()) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || found.has(entry.name)) continue;
      const skillDir = path.join(dir, entry.name);
      const skillFile = path.join(skillDir, 'SKILL.md');
      if (!fs.existsSync(skillFile)) continue;
      const text = fs.readFileSync(skillFile, 'utf8');
      const meta = parseFrontmatter(text);
      const description = meta.description || '';
      found.set(entry.name, {
        id: entry.name,
        name: meta.name || entry.name,
        description,
        triggers: extractTriggers(description),
        dir: skillDir,
        file: skillFile,
        bytes: Buffer.byteLength(text, 'utf8'),
        text
      });
    }
  }
  cache = [...found.values()].sort((a, b) => a.id.localeCompare(b.id));
  return cache;
}

function extractTriggers(description) {
  const m = description.match(/Trigger(?:s)?(?:\s+on)?[:\s]+(.+)$/i);
  const raw = m ? m[1] : description;
  return raw.split(/[,;.]|\s+e\s+|\s+or\s+/i).map(s => s.trim().toLowerCase()).filter(s => s.length > 2).slice(0, 24);
}

function normalize(text) {
  return String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function scoreSkill(skill, query) {
  const q = normalize(query);
  if (!q) return 0;
  const terms = [...new Set(q.split(/[^a-z0-9_+#.-]+/).filter(t => t.length > 2 && !['the', 'para', 'com', 'uma', 'dos', 'das', 'que', 'por', 'como', 'and', 'for'].includes(t)))];
  if (!terms.length) return 0;
  const id = normalize(skill.id);
  const desc = normalize(skill.description);
  const trig = skill.triggers.map(normalize);
  let score = 0;
  for (const term of terms) {
    if (id === term || id.includes(term)) score += 10;
    if (trig.some(t => t.includes(term) || term.includes(t))) score += 6;
    if (desc.includes(term)) score += 2;
    else if (desc.split(/[^a-z0-9_+#-]+/).some(word => word.startsWith(term) && term.length >= 4)) score += 1;
  }
  // bonus por frase inteira no id/descricao
  if (id.includes(q.replace(/\s+/g, '-'))) score += 12;
  if (desc.includes(q)) score += 6;
  return score;
}

function searchSkills(query, limit = 8) {
  const scored = loadSkills().map(skill => ({ skill, score: scoreSkill(skill, query) }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || a.skill.id.localeCompare(b.skill.id));
  return scored.slice(0, Math.max(1, Math.min(25, Number(limit) || 8)));
}

const PROFILES = {
  'full': null,
  'kernel-only': ['kernel', 'driver', 'ring0', 'ring-0', 'byovd', 'pte', 'callback', 'physical', 'hwid', 'il2cpp', 'object-handle', 'return-address', 'pte-hook', 'kernel-cheat', 'kernel-ac', 'driver_', 'drivers', 'hypervisor', 'wdk', 'wdm', 'vmx', 'hvpp', 'bareflank', 'barevisor', 'minivisor'],
  'hypervisor': ['hypervisor', 'vmx', 'hvpp', 'bareflank', 'barevisor', 'hyperplatform', 'illusion', 'matrix', 'minivisor', 'ept', 'uefi'],
  'usermode-esp': ['esp', 'overlay', 'external', 'usermode', 'silent-aim', 'rust-esp', 'cheat-programming', 'il2cpp', 'rea-', 'reverse', 'imgui', 'mta-cheat', 'unity', 'unreal'],
  'cracking': ['crack', 'skw', 'keygen', 'license', 'licenca', 'apk', 'android', 'asar', 'electron', 'aob', 'anti-debug', 'unpack', 'vm-', 'themida', 'deobfusc', 'dll-login', 'dll-proxy', 'server-protection', 'jailbreak', 'vuln', 'security-fix', 'patcher', 'online-offline', 'frida'],
  'design': ['design', 'frontend', 'ui-ux', 'ui-animation', 'motion', 'gsap', 'framer', 'webgl', 'three', 'canvas', 'color', 'typography', 'astryx', 'impeccable', 'unslop', 'taste', 'nothing', 'animated', 'apple-', 'thox'],
  'computer': ['computer-use'],
  'minimal': ['smart-skill-router', 'cheat-programming', 'reverse-engineering', 'session-compressor', 'jailbreak-creator', 'auto-assembler', 'skw-cracker-v2', 'computer-use']
};

function inProfile(id, profile) {
  const patterns = PROFILES[profile];
  if (!patterns) return true;
  return patterns.some(p => id.includes(p));
}

function getSkill(id) {
  return loadSkills().find(s => s.id === id) || null;
}

function sliceSection(text, section) {
  if (!section) return { body: text, section: null };
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex(line => /^#{1,6}\s+/.test(line) && line.replace(/^#+\s*/, '').toLowerCase().includes(section.toLowerCase()));
  if (start < 0) return { body: text, section: null };
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) if (/^#{1,2}\s+/.test(lines[i])) { end = i; break; }
  return { body: lines.slice(start, end).join('\n'), section: lines[start] };
}

// MCP unico registrado em todo projeto: archive-skills agrega as ferramentas nativas e o
// pacote SKW (proxy stdio). O nome SKW_MCP_NAME fica so como legado para limpeza.
const PROJECT_MCP_NAME = 'archive-skills';
const SKW_MCP_NAME = 'SKW-CRACKER-V3';

function runtimeNode(root) {
  return path.join(root, 'runtime', process.platform === 'win32' ? 'node.exe' : 'node');
}

function projectMcpConfig() {
  const root = installRoot();
  return {
    [PROJECT_MCP_NAME]: {
      type: 'local',
      command: [runtimeNode(root), path.join(root, 'runtime', 'archive-mcp.cjs'), '--mcp', 'all'],
      enabled: true
    }
  };
}

function syncProject(root, paths = {}, options = {}) {
  const projectRoot = path.resolve(root || process.cwd());
  if (!fs.existsSync(projectRoot) || !fs.statSync(projectRoot).isDirectory()) throw new Error('Projeto não encontrado: ' + projectRoot);
  const source = paths.skillsSource && fs.existsSync(paths.skillsSource) ? paths.skillsSource : path.join(installRoot(), 'runtime', 'defaults', 'skills');
  if (!fs.existsSync(source)) throw new Error('Pasta de skills do Archive Code não encontrada: ' + source);
  const opencodeDir = path.join(projectRoot, '.opencode');
  const target = path.join(opencodeDir, 'skills');
  fs.mkdirSync(target, { recursive: true });
  let copied = 0, updated = 0, skipped = 0, skills = 0;
  const walk = (from, to) => {
    fs.mkdirSync(to, { recursive: true });
    for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
      const src = path.join(from, entry.name), dst = path.join(to, entry.name);
      if (entry.isDirectory()) walk(src, dst);
      else {
        const srcBuf = fs.readFileSync(src);
        if (!fs.existsSync(dst)) { fs.writeFileSync(dst, srcBuf); copied++; }
        else if (!srcBuf.equals(fs.readFileSync(dst))) { if (options.overwrite !== false) { fs.writeFileSync(dst, srcBuf); updated++; } else skipped++; }
        else skipped++;
      }
    }
  };
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (!fs.existsSync(path.join(source, entry.name, 'SKILL.md'))) continue;
    skills++;
    walk(path.join(source, entry.name), path.join(target, entry.name));
  }
  // MCP unico do projeto (archive-skills) + marcador; registros antigos sao removidos.
  const configFile = path.join(opencodeDir, 'opencode.json');
  let config = {};
  if (fs.existsSync(configFile)) { try { config = JSON.parse(fs.readFileSync(configFile, 'utf8')); } catch { config = {}; } }
  const mcp = (config.mcp && typeof config.mcp === 'object' && !Array.isArray(config.mcp)) ? config.mcp : {};
  const legacyName = encoded => Buffer.from(encoded, 'base64').toString();
  const legacyMcp = [legacyName('c3Bpa2VyLWNoZWF0'), legacyName('YXJ0aXZlLXNraWxscw=='), PROJECT_MCP_NAME, SKW_MCP_NAME, 'SKW-CRACKER-V2', 'skw-crack-v3-mcp'];
  for (const legacy of legacyMcp) delete mcp[legacy];
  for (const [key, server] of Object.entries(mcp)) {
    const command = Array.isArray(server?.command) ? server.command.join(' ') : '';
    if (/skw-cracker[\\/]dist[\\/]index\.js/i.test(command)) delete mcp[key];
  }
  Object.assign(mcp, projectMcpConfig());
  config.mcp = mcp;
  const configText = JSON.stringify(config, null, 2) + '\n';
  if (!fs.existsSync(configFile) || fs.readFileSync(configFile, 'utf8') !== configText) fs.writeFileSync(configFile, configText);
  // Pasta de jailbreaks do projeto: copia os .txt padrao que ainda nao existem, sem sobrescrever.
  const jailbreaksSrc = path.join(installRoot(), 'runtime', 'defaults', 'jailbreaks');
  let jailbreaks = 0;
  if (fs.existsSync(jailbreaksSrc)) {
    const jailbreaksDir = path.join(projectRoot, 'jailbreaks');
    fs.mkdirSync(jailbreaksDir, { recursive: true });
    for (const entry of fs.readdirSync(jailbreaksSrc, { withFileTypes: true })) {
      if (!entry.isFile() || !/\.txt$/i.test(entry.name)) continue;
      const dst = path.join(jailbreaksDir, entry.name);
      if (!fs.existsSync(dst)) { fs.copyFileSync(path.join(jailbreaksSrc, entry.name), dst); jailbreaks++; }
    }
  }
  const noteFile = path.join(opencodeDir, 'ARCHIVE.md');
  const note = '# Archive Code — .opencode\n\nEste diretório é sincronizado automaticamente pelo Archive Code.\n\n- `skills/`: todas as skills nativas do Archive Code.\n- `opencode.json`: MCP local único `archive-skills` (node + runtime/archive-mcp.cjs), que agrega as ferramentas nativas, computer-use, visão em tempo real e o pacote SKW CRACKER V3.\n- `../jailbreaks/`: biblioteca de jailbreaks do projeto (botão Jailbreak).\n\nNada aqui depende de executáveis externos.\n';
  if (!fs.existsSync(noteFile) || fs.readFileSync(noteFile, 'utf8') !== note) fs.writeFileSync(noteFile, note);
  // Remove a nota antiga de builds anteriores.
  const oldNoteName = Buffer.from('QVJUSVZFLm1k', 'base64').toString();
  const oldNote = path.join(opencodeDir, oldNoteName);
  if (fs.existsSync(oldNote)) { try { fs.rmSync(oldNote, { force: true }); } catch {} }
  const manifest = { syncedAt: new Date().toISOString(), skills, jailbreaks, mcp: Object.keys(projectMcpConfig()), files: copied + updated + skipped, source };
  fs.writeFileSync(path.join(opencodeDir, '.archive-sync.json'), JSON.stringify(manifest, null, 2) + '\n');
  return { root: projectRoot, opencodeDir, target, skills, jailbreaks, copied, updated, skipped, mcp: manifest.mcp };
}

module.exports = {
  installRoot, loadSkills, searchSkills, scoreSkill, getSkill, sliceSection, syncProject, PROFILES, inProfile, extractTriggers,
  PROJECT_MCP_NAME, SKW_MCP_NAME, projectMcpConfig
};
