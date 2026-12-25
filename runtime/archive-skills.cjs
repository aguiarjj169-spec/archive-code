// Biblioteca nativa de skills do Archive Code: lista, busca, roteia, carrega e sincroniza
// o .opencode do projeto (MCP archive-skills) sem copiar as skills padrao para dentro dele.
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

const INDEX_VERSION = 1;

// Indice das skills da instalacao: evita ler milhares de SKILL.md a cada processo novo.
// Fica em runtime/defaults/skills-index.json e so vale para a pasta da instalacao (root 0);
// skills do usuario/configuracao sao sempre lidas do disco para refletir edicao ao vivo.
function skillsIndexFile() {
  return path.join(installRoot(), 'runtime', 'defaults', 'skills-index.json');
}

function discoverSkills(dirs) {
  const out = [];
  const seen = new Set();
  dirs.forEach((dir, root) => {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (!entry.isDirectory() || seen.has(entry.name)) continue;
      const skillDir = path.join(dir, entry.name);
      const skillFile = path.join(skillDir, 'SKILL.md');
      if (!fs.existsSync(skillFile)) continue;
      seen.add(entry.name);
      out.push({ id: entry.name, root, dir: skillDir, file: skillFile });
    }
  });
  return out;
}

function readSkillFile(item) {
  const text = fs.readFileSync(item.file, 'utf8');
  const meta = parseFrontmatter(text);
  return {
    id: item.id,
    name: meta.name || item.id,
    description: meta.description || '',
    triggers: extractTriggers(meta.description || ''),
    dir: item.dir,
    file: item.file,
    bytes: Buffer.byteLength(text, 'utf8'),
    root: item.root,
    text
  };
}

// text so e lido do disco quando alguem pede o corpo da skill; o hub so usa metadados.
function fromIndexEntry(entry, item) {
  const description = typeof entry.description === 'string' ? entry.description : '';
  let body;
  const skill = {
    id: item.id,
    name: typeof entry.name === 'string' && entry.name ? entry.name : item.id,
    description,
    triggers: extractTriggers(description),
    dir: item.dir,
    file: item.file,
    bytes: Number(entry.bytes) > 0 ? Number(entry.bytes) : 0,
    root: item.root
  };
  Object.defineProperty(skill, 'text', {
    enumerable: true,
    configurable: true,
    get() {
      if (body === undefined) body = fs.readFileSync(skill.file, 'utf8');
      return body;
    },
    set(value) { body = String(value); }
  });
  return skill;
}

function readSkillsIndex(file = skillsIndexFile()) {
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!data || data.version !== INDEX_VERSION || !Array.isArray(data.skills)) return null;
    const map = new Map();
    for (const entry of data.skills) {
      if (!entry || typeof entry.id !== 'string' || !entry.id) continue;
      map.set(entry.id, entry);
    }
    return map;
  } catch { return null; }
}

// Indice de qualquer pasta de skills: instalacao grava em runtime/defaults/skills-index.json
// (vem do build); config do usuario grava ao lado da pasta de skills (skills-index.json).
function indexFileFor(dir) {
  return path.join(path.dirname(dir), 'skills-index.json');
}

// Raiz diferente da instalacao (pasta editavel do usuario): entrada so vale se o SKILL.md
// mantem o mtime registrado; caso contrario o arquivo e relido do disco.
function indexEntryFresh(entry, file) {
  if (typeof entry.mtimeMs !== 'number') return false;
  try { return Math.abs(fs.statSync(file).mtimeMs - entry.mtimeMs) < 2; } catch { return false; }
}

function writeSkillsIndex(outFile = skillsIndexFile(), rootDir) {
  const expected = path.resolve(path.join(installRoot(), 'runtime', 'defaults', 'skills'));
  const dir = rootDir ? path.resolve(rootDir) : (skillsDirs()[0] ? path.resolve(skillsDirs()[0]) : '');
  if (!rootDir && dir !== expected) return { file: outFile, skills: 0 };
  if (!dir || !fs.existsSync(dir)) return { file: outFile, skills: 0 };
  const skills = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(dir, entry.name, 'SKILL.md');
    let stat;
    try { stat = fs.statSync(file); } catch { continue; }
    const text = fs.readFileSync(file, 'utf8');
    const meta = parseFrontmatter(text);
    skills.push({
      id: entry.name,
      name: meta.name || entry.name,
      description: meta.description || '',
      bytes: Buffer.byteLength(text, 'utf8'),
      mtimeMs: Math.round(stat.mtimeMs)
    });
  }
  skills.sort((a, b) => a.id.localeCompare(b.id));
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile + '.tmp', JSON.stringify({ version: INDEX_VERSION, skills }));
  fs.renameSync(outFile + '.tmp', outFile);
  return { file: outFile, skills: skills.length };
}

let cache = null;
let cacheSignature = '';
function loadSkills(force = false) {
  if (cache && !force) return cache;
  const dirs = skillsDirs();
  const items = discoverSkills(dirs);
  const signature = dirs.join('\u0000') + '\u0001' + items.map(item => item.root + ':' + item.id).sort().join('\u0002');
  if (cache && signature === cacheSignature) return cache;
  const installSkillsDir = path.resolve(path.join(installRoot(), 'runtime', 'defaults', 'skills'));
  const rootIndexes = new Map();
  const missedRoots = new Set();
  const list = items.map(item => {
    const dir = dirs[item.root];
    const isInstall = path.resolve(dir) === installSkillsDir;
    if (!rootIndexes.has(item.root)) rootIndexes.set(item.root, readSkillsIndex(isInstall ? skillsIndexFile() : indexFileFor(dir)));
    const index = rootIndexes.get(item.root);
    const entry = index && index.get(item.id);
    if (entry && (isInstall || indexEntryFresh(entry, item.file))) return fromIndexEntry(entry, item);
    missedRoots.add(item.root);
    return readSkillFile(item);
  });
  cache = list.sort((a, b) => a.id.localeCompare(b.id));
  cacheSignature = signature;
  // Sem indice, skill nova ou arquivo editado: regrava o indice daquela raiz para o proximo processo abrir rapido.
  for (const root of missedRoots) {
    const dir = dirs[root];
    if (!dir) continue;
    const isInstall = path.resolve(dir) === installSkillsDir;
    try { writeSkillsIndex(isInstall ? skillsIndexFile() : indexFileFor(dir), dir); } catch {}
  }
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

// Confere se a copia e identica byte a byte a pasta default, inclusive arquivos e subpastas.
function sameSkillTree(source, target) {
  let fromEntries, toEntries;
  try {
    fromEntries = fs.readdirSync(source, { withFileTypes: true });
    toEntries = fs.readdirSync(target, { withFileTypes: true });
  } catch { return false; }
  if (fromEntries.length !== toEntries.length) return false;
  const peers = new Map(toEntries.map(entry => [entry.name, entry]));
  for (const entry of fromEntries) {
    const peer = peers.get(entry.name);
    if (!peer) return false;
    const from = path.join(source, entry.name);
    const to = path.join(target, entry.name);
    if (entry.isDirectory()) {
      if (!peer.isDirectory() || !sameSkillTree(from, to)) return false;
    } else if (entry.isFile()) {
      if (!peer.isFile()) return false;
      try {
        if (fs.statSync(from).size !== fs.statSync(to).size) return false;
        if (!fs.readFileSync(from).equals(fs.readFileSync(to))) return false;
      } catch { return false; }
    } else {
      return false;
    }
  }
  return true;
}

// Remove de `skillsDir` apenas copias integrais (byte a byte) de skills em `defaultsDir`.
// Skill editada ou criada pelo usuario, e qualquer outro arquivo, ficam intactos.
function pruneDefaultSkills(defaultsDir, skillsDir) {
  let removed = 0, kept = 0, failed = 0;
  if (!fs.existsSync(defaultsDir) || !fs.existsSync(skillsDir)) return { removed, kept, failed };
  let entries;
  try { entries = fs.readdirSync(skillsDir, { withFileTypes: true }); } catch { return { removed, kept, failed }; }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const source = path.join(defaultsDir, entry.name);
    const copy = path.join(skillsDir, entry.name);
    const isDefaultCopy = fs.existsSync(path.join(source, 'SKILL.md')) && fs.existsSync(path.join(copy, 'SKILL.md')) && sameSkillTree(source, copy);
    if (isDefaultCopy) {
      try { fs.rmSync(copy, { recursive: true, force: true }); removed++; continue; } catch { failed++; }
    }
    kept++;
  }
  return { removed, kept, failed };
}

function syncProject(root) {
  const projectRoot = path.resolve(root || process.cwd());
  if (!fs.existsSync(projectRoot) || !fs.statSync(projectRoot).isDirectory()) throw new Error('Projeto não encontrado: ' + projectRoot);
  const defaultsSkills = path.join(installRoot(), 'runtime', 'defaults', 'skills');
  if (!fs.existsSync(defaultsSkills)) throw new Error('Pasta de skills do Archive Code não encontrada: ' + defaultsSkills);
  const opencodeDir = path.join(projectRoot, '.opencode');
  const target = path.join(opencodeDir, 'skills');
  fs.mkdirSync(opencodeDir, { recursive: true });
  // Skills default ficam so na instalacao e sao lidas pelo MCP archive-skills; copias
  // integrais em .opencode/skills (builds ate 2.10.0) sao podadas, skill do projeto fica.
  const pruned = pruneDefaultSkills(defaultsSkills, target);
  let remaining = 0;
  if (fs.existsSync(target)) {
    try {
      remaining = fs.readdirSync(target, { withFileTypes: true }).filter(entry => entry.isDirectory() && fs.existsSync(path.join(target, entry.name, 'SKILL.md'))).length;
      if (!remaining && fs.readdirSync(target).length === 0) fs.rmdirSync(target);
    } catch { remaining = 0; }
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
  const note = '# Archive Code — .opencode\n\nEste diretório é sincronizado automaticamente pelo Archive Code.\n\n- `opencode.json`: MCP local único `archive-skills` (node + runtime/archive-mcp.cjs), que agrega as ferramentas nativas, computer-use, visão em tempo real e o pacote SKW CRACKER V3. As skills da instalação são consultadas por esse MCP, sem cópia local.\n- `../jailbreaks/`: biblioteca de jailbreaks do projeto (botão Jailbreak).\n- `skills/` (opcional): apenas skills próprias do projeto; cópias idênticas às skills padrão são removidas na sincronização.\n\nNada aqui depende de executáveis externos.\n';
  if (!fs.existsSync(noteFile) || fs.readFileSync(noteFile, 'utf8') !== note) fs.writeFileSync(noteFile, note);
  // Remove a nota antiga de builds anteriores.
  const oldNoteName = Buffer.from('QVJUSVZFLm1k', 'base64').toString();
  const oldNote = path.join(opencodeDir, oldNoteName);
  if (fs.existsSync(oldNote)) { try { fs.rmSync(oldNote, { force: true }); } catch {} }
  const manifest = { syncedAt: new Date().toISOString(), skills: remaining, removed: pruned.removed, jailbreaks, mcp: Object.keys(projectMcpConfig()) };
  fs.writeFileSync(path.join(opencodeDir, '.archive-sync.json'), JSON.stringify(manifest, null, 2) + '\n');
  return { root: projectRoot, opencodeDir, target, skills: remaining, removed: pruned.removed, jailbreaks, mcp: manifest.mcp };
}

module.exports = {
  installRoot, loadSkills, searchSkills, scoreSkill, getSkill, sliceSection, syncProject, PROFILES, inProfile, extractTriggers,
  writeSkillsIndex, skillsIndexFile, pruneDefaultSkills,
  PROJECT_MCP_NAME, SKW_MCP_NAME, projectMcpConfig
};
