// Gera o instalador ArchiveCode-Setup.exe: empacota a instalacao em payload.zip, embute como
// recurso gerenciado no binario C# (tools/setup/ArchiveCodeSetup.cs) e compila com csc.exe do .NET Framework 4.x.
//
// Uso: <node> tools/build-setup.cjs [--install <dir>] [--out <dir>] [--readme <arquivo>] [--keep] [--no-secrets-check]
//   --install  instalacao de origem (default: %LOCALAPPDATA%\Programs\ArchiveOpencode)
//   --out      pasta de saida do ArchiveCode-Setup.exe (default: <projeto>\dist)
//   --readme   README.md publico gravado na raiz do payload e da pasta publica
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const project = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(name); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : null; };
const install = path.resolve(typeof flag('--install') === 'string' ? flag('--install') : path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Programs', 'ArchiveOpencode'));
const outDir = path.resolve(typeof flag('--out') === 'string' ? flag('--out') : path.join(project, 'dist'));
const readme = typeof flag('--readme') === 'string' ? path.resolve(flag('--readme')) : path.join(__dirname, 'setup', 'README-PUBLIC.md');
const keep = !!flag('--keep');
const KEEP_JBS = ['CARCARA_JB_DeepSeek-V4.1-Flash-1214.txt', 'spiker.txt'];

function log(...parts) { console.log('[setup]', ...parts); }
function fail(message) { console.error('[setup] ERRO:', message); process.exit(1); }

function run(cmd, cmdArgs, opts = {}) {
  const r = spawnSync(cmd, cmdArgs, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  if (r.error) fail(cmd + ': ' + r.error.message);
  return r;
}

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

function mb(bytes) { return (bytes / 1048576).toFixed(1) + ' MB'; }

// ---------- 1. Validacao da origem ----------
if (!fs.existsSync(path.join(install, 'electron', 'ArchiveCode.exe'))) fail('instalacao invalida (electron/ArchiveCode.exe ausente): ' + install);
if (!fs.existsSync(path.join(install, 'runtime', 'node.exe'))) fail('instalacao invalida (runtime/node.exe ausente): ' + install);
const modelFile = path.join(install, 'runtime', 'whisper', 'models', 'ggml-large-v3-turbo-q5_0.bin');
if (!fs.existsSync(modelFile)) log('AVISO: modelo unico do whisper ausente em ' + modelFile + '; o payload sai sem ditado offline');
const readmeText = fs.readFileSync(readme, 'utf8');
const csc = ['Framework64', 'Framework'].map(f => path.join(process.env.WINDIR || 'C:\\Windows', 'Microsoft.NET', f, 'v4.0.30319', 'csc.exe')).find(f => fs.existsSync(f));
if (!csc) fail('csc.exe do .NET Framework 4.x nao encontrado');
const tar = path.join(process.env.WINDIR || 'C:\\Windows', 'System32', 'tar.exe');
if (!fs.existsSync(tar)) fail('tar.exe (bsdtar) ausente em ' + tar);
const source = path.join(__dirname, 'setup', 'ArchiveCodeSetup.cs');
const icon = path.join(project, 'overlay', 'assets', 'archive.ico');
// Manifest com requireAdministrator: duplo clique pede UAC antes de extrair e instalar o WARP.
const manifest = path.join(__dirname, 'setup', 'ArchiveCodeSetup.manifest');
for (const f of [source, icon, manifest]) if (!fs.existsSync(f)) fail('arquivo ausente: ' + f);

const started = Date.now();
const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'archive-setup-stage-'));
const zipPath = path.join(os.tmpdir(), 'archive-setup-payload-' + process.pid + '.zip');
let exePath = null;
try {
  // ---------- 2. Copia da instalacao para a area de staging ----------
  log('origem :', install);
  log('staging:', stage);
  const rc = run('robocopy.exe', [install, stage, '/E', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/R:2', '/W:1']);
  if (rc.status >= 8) fail('robocopy falhou (codigo ' + rc.status + '): ' + (rc.stderr || rc.stdout || '').slice(0, 400));
  log('copia concluida em', ((Date.now() - started) / 1000).toFixed(1) + 's');

  // ---------- 3. Higiene do payload ----------
  const removeList = [
    path.join(stage, 'electron', 'debug.log'),
    path.join(stage, 'runtime', 'skw-cracker', 'data'),
    path.join(stage, 'runtime', 'skw-cracker', 'node_modules', '.package-lock.json'),
    path.join(stage, 'runtime', 'defaults', 'skills', 'jailbreak-creator-v12', 'state')
  ];
  for (const target of removeList) if (fs.existsSync(target)) { fs.rmSync(target, { recursive: true, force: true }); log('removido do payload:', path.relative(stage, target)); }
  fs.writeFileSync(path.join(stage, 'README.md'), readmeText, 'utf8');

  // Jailbreaks: apenas os dois padroes do operador podem existir nos defaults; o estado local
  // da skill jailbreak-creator-v12 (logs e artefatos do operador) nao vai para o payload.
  const jbDir = path.join(stage, 'runtime', 'defaults', 'jailbreaks');
  const jbFiles = fs.existsSync(jbDir) ? fs.readdirSync(jbDir).filter(n => /\.txt$/i.test(n)) : [];
  if (jbFiles.length !== KEEP_JBS.length || KEEP_JBS.some(name => !jbFiles.includes(name))) fail('defaults/jailbreaks deveria conter so ' + KEEP_JBS.join(', ') + '; encontrado: ' + jbFiles.join(', '));
  const jbState = path.join(stage, 'runtime', 'defaults', 'skills', 'jailbreak-creator-v12', 'state');
  if (fs.existsSync(jbState)) fail('estado local da skill jailbreak-creator-v12 no payload: ' + path.relative(stage, jbState));
  // Perfil pessoal nunca entra em payload publico.
  const forbiddenFiles = ['warp-burned.json', 'archive-auto-warp.json', 'archive-ui.json', 'opencode.db', 'opencode-local.db', '.archive-jailbreak-base'];
  const forbiddenRe = /^service-.*\.json$/i;
  const leaked = walk(stage).map(f => path.basename(f)).find(name => forbiddenFiles.includes(name.toLowerCase()) || forbiddenRe.test(name));
  if (leaked) fail('arquivo de perfil/dados pessoais no payload: ' + leaked);
  // Segredos em texto: tokens de credencial, headers do provedor, bearer longo.
  const secretRe = /X-DeepAI-Code|cred_[a-z0-9]{20,}|Bearer [A-Za-z0-9._-]{30,}|sk-[A-Za-z0-9]{30,}|"(access|refresh)"\s*:\s*"[A-Za-z0-9._-]{20,}"/;
  const textExt = /\.(?:cjs|js|mjs|ps1|json|md|txt|html|css|bat|cmd|vbs)$/i;
  for (const file of walk(stage)) {
    const rel = path.relative(stage, file);
    if (!textExt.test(file)) continue;
    if (/node_modules/i.test(rel) || /^runtime[\\/]defaults[\\/]skills/i.test(rel) || /^runtime[\\/]skw-cracker/i.test(rel)) continue;
    const stat = fs.statSync(file);
    if (stat.size > 400000) continue;
    const found = fs.readFileSync(file, 'utf8').match(secretRe);
    if (found) fail('segredo encontrado em ' + rel + ': ' + found[0].slice(0, 12) + '...');
  }
  log('payload higienizado');

  // ---------- 3.1 Compila o desinstalador que vai na raiz do payload ----------
  const uninstallerSource = path.join(__dirname, 'setup', 'ArchiveCodeUninstall.cs');
  if (!fs.existsSync(uninstallerSource)) fail('arquivo ausente: ' + uninstallerSource);
  const uninstallerExe = path.join(stage, 'uninstall.exe');
  const ucomp = run(csc, [
    '/nologo', '/target:winexe', '/platform:anycpu', '/optimize+', '/codepage:65001',
    '/win32icon:' + icon,
    '/out:' + uninstallerExe,
    '/r:System.dll', '/r:System.Core.dll', '/r:System.Drawing.dll', '/r:System.Windows.Forms.dll',
    uninstallerSource
  ]);
  if (ucomp.status !== 0) fail('csc do uninstall.exe falhou:\n' + (ucomp.stdout || '') + '\n' + (ucomp.stderr || ''));
  log('uninstall.exe:', mb(fs.statSync(uninstallerExe).size));

  // ---------- 4. Zip do payload ----------
  const top = ['archive-install-scope.txt', 'electron', 'LICENSE', 'README.md', 'runtime', 'shortcuts', 'uninstall.exe'].filter(n => fs.existsSync(path.join(stage, n)));
  const t0 = Date.now();
  const zipRes = run(tar, ['-a', '-c', '-f', zipPath, '-C', stage, ...top]);
  if (zipRes.status !== 0) fail('tar falhou ao criar o zip: ' + (zipRes.stderr || zipRes.stdout || '').slice(0, 600));
  const zipStat = fs.statSync(zipPath);
  log('payload.zip:', mb(zipStat.size), 'em', ((Date.now() - t0) / 1000).toFixed(1) + 's');

  const listRes = run(tar, ['-tf', zipPath]);
  if (listRes.status !== 0) fail('tar falhou ao listar o zip');
  const entries = listRes.stdout.split(/\r?\n/).filter(Boolean);
  const stageFiles = walk(stage).map(f => path.relative(stage, f).replace(/\\/g, '/'));
  const missing = stageFiles.filter(rel => !entries.includes(rel));
  if (missing.length) fail('zip sem ' + missing.length + ' arquivos do stage, ex.: ' + missing.slice(0, 3).join(', '));
  for (const must of ['electron/ArchiveCode.exe', 'runtime/node.exe', 'runtime/warp.cjs', 'runtime/screen-stream.cjs', 'shortcuts/ArchiveCode.vbs', 'uninstall.exe', 'LICENSE', 'README.md']) {
    if (!entries.includes(must)) fail('zip sem entrada obrigatoria: ' + must);
  }
  const badEntry = entries.find(e => /(^|\/)debug\.log$|skw-cracker\/data\/|warp-burned\.json/.test(e));
  if (badEntry) fail('entrada proibida no zip: ' + badEntry);
  log('zip validado:', entries.length, 'entradas,', stageFiles.length, 'arquivos');

  // ---------- 5. Compilacao do instalador ----------
  fs.mkdirSync(outDir, { recursive: true });
  exePath = path.join(outDir, 'ArchiveCode-Setup.exe');
  const cscArgs = [
    '/nologo', '/target:winexe', '/platform:anycpu', '/optimize+', '/codepage:65001',
    '/win32icon:' + icon,
    '/win32manifest:' + manifest,
    '/out:' + exePath,
    '/resource:' + zipPath + ',payload.zip',
    '/r:System.dll', '/r:System.Core.dll', '/r:System.Drawing.dll', '/r:System.Windows.Forms.dll',
    '/r:System.IO.Compression.dll', '/r:System.IO.Compression.FileSystem.dll',
    source
  ];
  const t1 = Date.now();
  const comp = run(csc, cscArgs);
  if (comp.status !== 0) fail('csc falhou:\n' + (comp.stdout || '') + '\n' + (comp.stderr || ''));
  const warnings = ((comp.stdout || '') + (comp.stderr || '')).trim();
  if (warnings) log('csc:', warnings.slice(0, 800));
  const exeStat = fs.statSync(exePath);
  log('ArchiveCode-Setup.exe:', mb(exeStat.size), 'em', ((Date.now() - t1) / 1000).toFixed(1) + 's');
  console.log(JSON.stringify({
    ok: true,
    exe: exePath,
    exeBytes: exeStat.size,
    zipBytes: zipStat.size,
    entries: entries.length,
    files: stageFiles.length,
    uncompressedBytes: stageFiles.reduce((sum, rel) => sum + fs.statSync(path.join(stage, rel)).size, 0),
    seconds: Math.round((Date.now() - started) / 100) / 10
  }, null, 2));
} finally {
  try { fs.rmSync(stage, { recursive: true, force: true }); } catch {}
  if (!keep) { try { fs.rmSync(zipPath, { force: true }); } catch {} }
}
