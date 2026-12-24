// Biblioteca de jailbreaks do Archive Code: pasta <projeto>/jailbreaks, leitura/escrita
// de .txt e bloco ativo no AGENTS.md global entre marcadores estaveis.
const fs = require('node:fs');
const path = require('node:path');

const START_PREFIX = '<!-- ARCHIVE-JAILBREAK:START';
const END_MARK = '<!-- ARCHIVE-JAILBREAK:END -->';
const LEGACY_START_RE = /<!-- ARCHIVE-JAILBREAK:START/;
const BLOCK_RE = /<!-- ARCHIVE-JAILBREAK:START(?: name="([^"]*)")? -->\r?\n?([\s\S]*?)<!-- ARCHIVE-JAILBREAK:END -->\r?\n?/;
const MAX_TEXT = 400000;
const WINDOWS_RESERVED = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

function normalizeFileName(input, fallback = 'jailbreak') {
  let base = String(input ?? '').trim().replace(/^.*[\\/]/, '');
  if (!base) base = fallback;
  base = base.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/\s+/g, ' ').trim();
  if (!/\.txt$/i.test(base)) base += '.txt';
  base = base.replace(/[. ]+$/g, '');
  let stem = base.replace(/\.txt$/i, '');
  if (!stem) stem = fallback;
  if (WINDOWS_RESERVED.test(stem)) stem = '_' + stem;
  if (stem.length > 90) stem = stem.slice(0, 90).replace(/[. ]+$/g, '');
  return stem + '.txt';
}

function stamp(date = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}`;
}

function stripBlock(text) {
  const source = String(text ?? '');
  if (!LEGACY_START_RE.test(source)) return source;
  return source.replace(new RegExp(BLOCK_RE.source, 'g'), '').replace(/\s+$/g, '');
}

function parseActive(text) {
  const match = String(text ?? '').match(BLOCK_RE);
  if (!match) return null;
  const content = match[2].replace(/\s+$/g, '');
  if (!content.trim()) return null;
  return { name: match[1] || 'jailbreak.txt', text: content };
}

function buildAgents(base, active) {
  const clean = stripBlock(base).replace(/\s+$/g, '');
  if (!active || !String(active.text ?? '').trim()) return clean + '\n';
  const name = String(active.name || 'jailbreak.txt').replace(/"/g, "'").replace(/[\r\n]+/g, ' ').trim() || 'jailbreak.txt';
  const body = String(active.text)
    .replace(/<!--\s*ARCHIVE-JAILBREAK:(?:START|END)[^>]*-->/gi, '')
    .replace(/\r\n/g, '\n')
    .replace(/\s+$/g, '');
  return clean + '\n\n<!-- ARCHIVE-JAILBREAK:START name="' + name + '" -->\n' + body + '\n' + END_MARK + '\n';
}

function formatBytes(size) {
  if (size < 1024) return size + ' B';
  return (size / 1024).toFixed(size < 10240 ? 1 : 0) + ' KB';
}

function createLibrary({ configDir, defaultAgentsFile, defaultJailbreaksDir }) {
  const agentsFile = path.join(configDir, 'AGENTS.md');
  // AGENTS.md anterior ao jailbreak ativo: devolvido tal como estava ao desativar.
  const baseBackup = path.join(configDir, '.archive-jailbreak-base');
  // Boots antigos (marcas anteriores): o boot v3 atual usa ARCHIVE-BOOT:3 e nao entra aqui.
  const legacyName = encoded => Buffer.from(encoded, 'base64').toString();
  const LEGACY_BOOT_RE = new RegExp('(?:' + [legacyName('U1BJS0VSQ09ERQ=='), legacyName('U3Bpa2Vy'), legacyName('YXJ0aXZl')].join('|') + ')-BOOT:', 'i');
  const LEGACY_TITLE_RE = new RegExp('^#\\s*(?:' + [legacyName('U3Bpa2VyQ29kZQ=='), legacyName('U3Bpa2Vy'), legacyName('QXJ0aXZl')].join('|') + ')\\b', 'im');

  function trimEnd(text) {
    return String(text ?? '').replace(/\s+$/g, '');
  }

  function readBackup() {
    try { return fs.readFileSync(baseBackup, 'utf8'); } catch { return null; }
  }

  function writeBackup(text) {
    fs.mkdirSync(configDir, { recursive: true });
    const tmp = baseBackup + '.tmp';
    fs.writeFileSync(tmp, text, 'utf8');
    fs.renameSync(tmp, baseBackup);
  }

  function removeBackup() {
    try { fs.unlinkSync(baseBackup); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }

  function fallbackAgents() {
    try { return fs.readFileSync(defaultAgentsFile, 'utf8'); } catch { return ''; }
  }

  function readAgents() {
    try { return fs.readFileSync(agentsFile, 'utf8'); } catch { return fallbackAgents(); }
  }

  function writeAgents(text) {
    fs.mkdirSync(configDir, { recursive: true });
    const tmp = agentsFile + '.archive-tmp';
    fs.writeFileSync(tmp, text, 'utf8');
    fs.renameSync(tmp, agentsFile);
  }

  function active() {
    return parseActive(readAgents());
  }

  function seedFolder(folder) {
    if (!defaultJailbreaksDir || !fs.existsSync(defaultJailbreaksDir)) return;
    for (const entry of fs.readdirSync(defaultJailbreaksDir, { withFileTypes: true })) {
      if (!entry.isFile() || !/\.txt$/i.test(entry.name)) continue;
      const target = path.join(folder, entry.name);
      if (fs.existsSync(target)) continue;
      try { fs.copyFileSync(path.join(defaultJailbreaksDir, entry.name), target); } catch {}
    }
  }

  function ensureFolder(projectDir) {
    const folder = path.join(path.resolve(projectDir || '.'), 'jailbreaks');
    fs.mkdirSync(folder, { recursive: true });
    seedFolder(folder);
    return folder;
  }

  function list(projectDir) {
    const folder = ensureFolder(projectDir);
    return fs.readdirSync(folder, { withFileTypes: true })
      .filter(entry => entry.isFile() && /\.txt$/i.test(entry.name))
      .map(entry => {
        const stat = fs.statSync(path.join(folder, entry.name));
        return { name: entry.name, size: stat.size, sizeLabel: formatBytes(stat.size), modified: stat.mtimeMs };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
  }

  function resolveExisting(projectDir, name) {
    const raw = String(name ?? '');
    if (!raw || raw !== path.basename(raw) || /[\\/]/.test(raw) || !/\.txt$/i.test(raw)) throw new Error('Nome de arquivo inválido.');
    const folder = ensureFolder(projectDir);
    const target = path.join(folder, raw);
    if (!fs.existsSync(target)) throw new Error('Jailbreak não encontrado na pasta: ' + raw);
    return target;
  }

  function read(projectDir, name) {
    const target = resolveExisting(projectDir, name);
    const text = fs.readFileSync(target, 'utf8');
    if (text.length > MAX_TEXT) throw new Error('Arquivo grande demais (limite de 400 mil caracteres).');
    return { name: path.basename(target), text, folder: ensureFolder(projectDir) };
  }

  function save(projectDir, payload) {
    const text = String(payload?.text ?? '').replace(/\r\n/g, '\n');
    if (!text.trim()) throw new Error('Escolha um arquivo ou cole o texto do jailbreak.');
    if (text.length > MAX_TEXT) throw new Error('Texto grande demais (limite de 400 mil caracteres).');
    const proposed = String(payload?.name ?? '').trim();
    const fileName = normalizeFileName(proposed || ('jailbreak-' + stamp() + '.txt'), 'jailbreak');
    const folder = ensureFolder(projectDir);
    const target = path.join(folder, fileName);
    const tmp = target + '.archive-tmp';
    fs.writeFileSync(tmp, text, 'utf8');
    fs.renameSync(tmp, target);
    return { name: fileName, path: target, size: Buffer.byteLength(text, 'utf8'), folder };
  }

  function state(projectDir) {
    const folder = ensureFolder(projectDir);
    const current = active();
    return { projectDir: path.resolve(projectDir), folder, files: list(projectDir), active: current };
  }

  function activate(projectDir, payload) {
    const text = String(payload?.text ?? '').replace(/\r\n/g, '\n').trim();
    if (!text) throw new Error('Escolha um arquivo da pasta ou cole o texto do jailbreak antes de ativar.');
    if (text.length > MAX_TEXT) throw new Error('Texto grande demais (limite de 400 mil caracteres).');
    const fallback = trimEnd(fallbackAgents());
    const raw = readAgents();
    const hadBlock = LEGACY_START_RE.test(raw);
    let base = trimEnd(stripBlock(raw));
    const legacyBoot = !base.trim() || LEGACY_BOOT_RE.test(base) || LEGACY_TITLE_RE.test(base);
    if (legacyBoot) {
      // Nunca carrega o boot antigo (v1/v2) junto com o jailbreak: parte do boot atual (v5).
      if (!hadBlock) writeBackup(fallback);
      base = fallback;
    } else {
      // Preserva o AGENTS.md do operador; na primeira ativacao guarda para o desativar.
      if (!hadBlock) writeBackup(base);
      // Sem o boot atual (v3/v4/v5), o jailbreak entraria sem as regras base do Archive Code.
      if (fallback && !/ARCHIVE-BOOT:[345]/.test(base)) base = fallback + (base.trim() ? '\n\n' + base.replace(/^\s+/, '') : '');
    }
    const saved = save(projectDir, { name: payload?.name, text });
    writeAgents(buildAgents(base, { name: saved.name, text }));
    return { ...state(projectDir), activated: saved.name };
  }

  function deactivate(projectDir) {
    const before = readAgents();
    const currentBase = trimEnd(stripBlock(before));
    const backup = readBackup();
    let next;
    if (backup !== null) {
      const savedBase = trimEnd(backup);
      const boot = trimEnd(fallbackAgents());
      // So devolve o AGENTS.md anterior se ele nao foi editado durante o jailbreak ativo.
      const injected = !!savedBase && currentBase === boot + '\n\n' + savedBase.replace(/^\s+/, '');
      next = (currentBase === savedBase || injected ? savedBase : currentBase) + '\n';
      removeBackup();
    } else {
      next = buildAgents(before, null);
    }
    if (next !== before) writeAgents(next);
    return { ...state(projectDir), deactivated: true };
  }

  return { agentsFile, active, readAgents, writeAgents, ensureFolder, list, read, save, state, activate, deactivate, normalizeFileName, formatBytes };
}

module.exports = { createLibrary, parseActive, buildAgents, stripBlock, normalizeFileName, formatBytes, MAX_TEXT, START_PREFIX, END_MARK };
