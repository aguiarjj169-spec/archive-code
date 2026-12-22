// Resolve o projeto ativo do Archive Code para a biblioteca de jailbreaks.
// Ordem: dica do renderer (se existir) -> projeto mais recente no banco do motor -> pasta padrao.
const fs = require('node:fs');
const path = require('node:path');

function isDirectory(dir) {
  try { return typeof dir === 'string' && dir.length > 0 && fs.statSync(dir).isDirectory(); } catch { return false; }
}

function recentFromDatabase(dbFile) {
  if (!dbFile || !fs.existsSync(dbFile)) return null;
  let DatabaseSync;
  try { ({ DatabaseSync } = require('node:sqlite')); } catch { return null; }
  if (!DatabaseSync) return null;
  let db;
  try {
    db = new DatabaseSync(dbFile, { readOnly: true });
    const rows = db.prepare('select worktree from project where time_archived is null order by time_active desc limit 12').all();
    for (const row of rows) {
      const dir = String(row?.worktree || '').replace(/\//g, path.sep);
      if (isDirectory(dir)) return path.resolve(dir);
    }
  } catch {
    return null;
  } finally {
    try { db?.close(); } catch {}
  }
  return null;
}

function resolveProjectDir(paths, hint) {
  if (isDirectory(hint)) return path.resolve(hint);
  const recent = recentFromDatabase(paths.database);
  if (recent) return recent;
  const fallback = path.join(paths.home || process.cwd(), 'Documents', 'archive-opencode');
  if (isDirectory(fallback)) return path.resolve(fallback);
  return path.resolve(paths.home || process.cwd());
}

module.exports = { resolveProjectDir, recentFromDatabase, isDirectory };
