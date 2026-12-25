const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DEFAULT_OPACITY = 0.72;
const IP_METHODS = ['warp', 'custom'];
const BACKGROUNDS = ['tropa', 'aurora', 'nebula', 'grid', 'mono', 'custom'];
const LANGUAGES = ['pt', 'en', 'es'];
const MAX_COMMAND = 2000;

module.exports = function createSettings(profile) {
  const preferences = path.join(profile, 'archive-ui.json');
  const instructionsFile = path.join(profile, 'AGENTS.md');
  const hash = text => crypto.createHash('sha256').update(text).digest('hex');
  const clamp = (value, lo, hi, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
  };
  const command = value => {
    if (typeof value !== 'string') return '';
    return value.replace(/[\r\n]+/g, ' ').trim().slice(0, MAX_COMMAND);
  };
  function read() {
    let saved = {};
    try { saved = JSON.parse(fs.readFileSync(preferences, 'utf8')); } catch {}
    if (!saved || typeof saved !== 'object') saved = {};
    let text = '';
    try { text = fs.readFileSync(instructionsFile, 'utf8'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    return {
      opacity: clamp(saved.opacity ?? DEFAULT_OPACITY, .05, 1, DEFAULT_OPACITY),
      blur: clamp(saved.blur ?? 0, 0, 16, 0),
      wallpaper: saved.wallpaper !== false,
      compact: !!saved.compact,
      instructionsEnabled: saved.instructionsEnabled !== false,
      instructions: text,
      instructionsRevision: hash(text),
      instructionsPath: instructionsFile,
      // Troca de IP: 'warp' usa o Cloudflare WARP; 'custom' executa um comando do operador.
      ipMethod: IP_METHODS.includes(saved.ipMethod) ? saved.ipMethod : 'warp',
      ipCommand: command(saved.ipCommand),
      ipRestore: command(saved.ipRestore),
      // Interface: dashboard OLED inicial, autocorreção ao digitar e plano de fundo.
      dashboard: saved.dashboard !== false,
      autocorrect: saved.autocorrect !== false,
      background: BACKGROUNDS.includes(saved.background) ? saved.background : 'tropa',
      backgroundCustom: typeof saved.backgroundCustom === 'string' ? saved.backgroundCustom.slice(0, 500) : '',
      // Imagem de fundo escolhida pelo operador (caminho absoluto no PC); vazio usa a arte padrao.
      wallpaperImage: typeof saved.wallpaperImage === 'string' ? saved.wallpaperImage.trim().slice(0, 1000) : '',
      // Idioma do hub de Configuracoes: pt, en ou es.
      language: LANGUAGES.includes(saved.language) ? saved.language : 'pt'
    };
  }
  function save(value) {
    if (!value || typeof value !== 'object') throw new Error('Preferências inválidas.');
    const hasInstructions = value.instructions !== undefined;
    if (hasInstructions && (typeof value.instructions !== 'string' || value.instructions.length > 256000)) {
      throw new Error('Instruções inválidas (limite de 256 mil caracteres).');
    }
    const current = read();
    if (hasInstructions) {
      const changed = current.instructions !== value.instructions;
      if (changed && value.instructionsRevision !== current.instructionsRevision) throw new Error('O AGENTS.md foi alterado fora do aplicativo. Reabra o editor antes de salvar.');
      if (changed) {
        fs.mkdirSync(profile, { recursive: true });
        fs.writeFileSync(instructionsFile + '.archive-tmp', value.instructions, 'utf8');
        fs.renameSync(instructionsFile + '.archive-tmp', instructionsFile);
      }
    }
    const next = {
      opacity: clamp(value.opacity ?? current.opacity, .05, 1, DEFAULT_OPACITY),
      blur: clamp(value.blur ?? current.blur, 0, 16, 0),
      wallpaper: value.wallpaper === undefined ? current.wallpaper : !!value.wallpaper,
      compact: value.compact === undefined ? current.compact : !!value.compact,
      instructionsEnabled: value.instructionsEnabled === undefined ? current.instructionsEnabled : !!value.instructionsEnabled,
      ipMethod: value.ipMethod === undefined ? current.ipMethod : (IP_METHODS.includes(value.ipMethod) ? value.ipMethod : 'warp'),
      ipCommand: value.ipCommand === undefined ? current.ipCommand : command(value.ipCommand),
      ipRestore: value.ipRestore === undefined ? current.ipRestore : command(value.ipRestore),
      dashboard: value.dashboard === undefined ? current.dashboard : value.dashboard !== false,
      autocorrect: value.autocorrect === undefined ? current.autocorrect : value.autocorrect !== false,
      background: value.background === undefined ? current.background : (BACKGROUNDS.includes(value.background) ? value.background : 'tropa'),
      backgroundCustom: typeof value.backgroundCustom === 'string' ? value.backgroundCustom.trim().slice(0, 500) : current.backgroundCustom,
      wallpaperImage: typeof value.wallpaperImage === 'string' ? value.wallpaperImage.trim().slice(0, 1000) : current.wallpaperImage,
      language: value.language === undefined ? current.language : (LANGUAGES.includes(value.language) ? value.language : current.language)
    };
    fs.mkdirSync(profile, { recursive: true });
    fs.writeFileSync(preferences + '.tmp', JSON.stringify(next, null, 2));
    fs.renameSync(preferences + '.tmp', preferences);
    return read();
  }
  return { read, save, LANGUAGES };
};
module.exports.LANGUAGES = LANGUAGES;
