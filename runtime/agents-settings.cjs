const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DEFAULT_OPACITY = 0.72;

module.exports = function createSettings(profile) {
  const preferences = path.join(profile, 'archive-ui.json');
  const instructionsFile = path.join(profile, 'AGENTS.md');
  const hash = text => crypto.createHash('sha256').update(text).digest('hex');
  const clamp = (value, lo, hi, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
  };
  function read() {
    let saved = {};
    try { saved = JSON.parse(fs.readFileSync(preferences, 'utf8')); } catch {}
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
      instructionsPath: instructionsFile
    };
  }
  function save(value) {
    if (!value || typeof value.instructions !== 'string' || value.instructions.length > 256000) throw new Error('Instruções inválidas (limite de 256 mil caracteres).');
    const current = read();
    const changed = current.instructions !== value.instructions;
    if (changed && value.instructionsRevision !== current.instructionsRevision) throw new Error('O AGENTS.md foi alterado fora do aplicativo. Reabra o editor antes de salvar.');
    fs.mkdirSync(profile, { recursive: true });
    if (changed) {
      fs.writeFileSync(instructionsFile + '.archive-tmp', value.instructions, 'utf8');
      fs.renameSync(instructionsFile + '.archive-tmp', instructionsFile);
    }
    const next = {
      opacity: clamp(value.opacity ?? current.opacity, .05, 1, DEFAULT_OPACITY),
      blur: clamp(value.blur ?? current.blur, 0, 16, 0),
      wallpaper: value.wallpaper === undefined ? current.wallpaper : !!value.wallpaper,
      compact: value.compact === undefined ? current.compact : !!value.compact,
      instructionsEnabled: value.instructionsEnabled === undefined ? current.instructionsEnabled : !!value.instructionsEnabled
    };
    fs.writeFileSync(preferences + '.tmp', JSON.stringify(next, null, 2));
    fs.renameSync(preferences + '.tmp', preferences);
    return read();
  }
  return { read, save };
};
