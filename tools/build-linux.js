// Build do Archive Code para Linux (AppDir staging a partir do AppImage oficial v2.5.1).
// Substitui resources/app.asar por resources/app desempacotado, aplica rebrand/overlay/runtime
// e deixa o AppDir pronto para tools/pack-linux.js gerar o AppImage.
//
// Uso: <node> tools/build-linux.js
// Variaveis: ARCHIVE_LINUX_BASE, ARCHIVE_LINUX_APPDIR, ARCHIVE_LINUX_PRISTINE,
//   ARCHIVE_LINUX_NODE, ARCHIVE_LINUX_WHISPER, ARCHIVE_WHISPER_MODELS, ARCHIVE_LINUX_OUT.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const project = path.resolve(__dirname, '..');
const base = process.env.ARCHIVE_LINUX_BASE || path.join(os.tmpdir(), 'opencode', 'linux-base');
const originalAppDir = process.env.ARCHIVE_LINUX_APPDIR || path.join(base, 'v2.5.1', 'AppDir');
const pristine = process.env.ARCHIVE_LINUX_PRISTINE || path.join(base, 'v2.5.1', 'app-unpacked');
const nodeLinux = process.env.ARCHIVE_LINUX_NODE || path.join(base, 'node-linux', 'bin', 'node');
const whisperSrc = process.env.ARCHIVE_LINUX_WHISPER || path.join(base, 'whisper-linux', 'whisper-bin-ubuntu-x64');
const modelsSrc = process.env.ARCHIVE_WHISPER_MODELS || path.join(
  process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
  'Programs', 'ArchiveOpencode', 'runtime', 'whisper', 'models'
);
const stage = process.env.ARCHIVE_LINUX_OUT || path.join(base, 'build', 'AppDir');

const overlay = path.join(project, 'overlay');
const runtimeSrc = path.join(project, 'runtime');
const appDir = path.join(stage, 'resources', 'app');
const outDir = path.join(appDir, 'out');
const runtimeDst = path.join(stage, 'runtime');

const APP_VERSION = '2.5.4';
const CLI_VERSION = '2.5.1';

function log(...args) { console.log('[build-linux]', ...args); }
function fail(message) { console.error('[build-linux] ERRO:', message); process.exit(1); }
function exists(target) { return fs.existsSync(target); }
function readText(target) { return fs.readFileSync(target, 'utf8'); }
function writeText(target, text) { fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, text); }
function copyFile(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}
function removeIfExists(target) {
  if (!fs.existsSync(target)) return false;
  fs.rmSync(target, { recursive: true, force: true });
  return true;
}
function countOf(text, needle) { return text.split(needle).length - 1; }
function swapOnce(text, from, to, label) {
  const n = countOf(text, from);
  if (n !== 1) fail(`${label}: ancora encontrada ${n} vezes (esperado 1): ${JSON.stringify(from.slice(0, 120))}`);
  return text.split(from).join(to);
}
function swapAll(text, from, to, expected, label) {
  const n = countOf(text, from);
  if (n !== expected) fail(`${label}: ancora encontrada ${n} vezes (esperado ${expected}): ${JSON.stringify(from.slice(0, 120))}`);
  return text.split(from).join(to);
}
function walk(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}
function isElf(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const head = Buffer.alloc(4);
    fs.readSync(fd, head, 0, 4, 0);
    return head.equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46]));
  } finally {
    fs.closeSync(fd);
  }
}
function requireFile(file, label) {
  if (!exists(file)) fail(`${label || 'arquivo'} ausente: ${file}`);
  return file;
}
function requireElf(file, label) {
  requireFile(file, label);
  if (!isElf(file)) fail(`${label || 'binario'} nao e ELF: ${file}`);
  return fs.statSync(file).size;
}
function copyTree(src, dst, skip = new Set(), depth = 0) {
  let count = 0;
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    // skip so vale na raiz de runtime/ (node_modules do runtime); subpastas como
    // runtime/skw-cracker/node_modules precisam ser copiadas.
    if (depth === 0 && skip.has(entry.name)) continue;
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    if (entry.isDirectory()) count += copyTree(from, to, skip, depth + 1);
    else {
      fs.copyFileSync(from, to);
      count++;
    }
  }
  return count;
}
function checkSyntax(file, label = path.basename(file)) {
  const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (r.status !== 0) fail('sintaxe invalida em ' + file + ' (' + label + ')\n' + (r.stderr || r.stdout));
}

// ---------- 1. Fontes ----------
log('origem :', originalAppDir);
log('pristine:', pristine);
log('destino :', stage);
requireFile(path.join(originalAppDir, 'AppRun'), 'AppRun original');
requireFile(path.join(originalAppDir, 'ai.opencode'), 'ai.opencode original');
requireFile(path.join(originalAppDir, 'resources', 'opencode-cli'), 'opencode-cli original');
requireFile(path.join(originalAppDir, 'resources', 'opencode-cli.version'), 'opencode-cli.version original');
if (readText(path.join(originalAppDir, 'resources', 'opencode-cli.version')).trim() !== CLI_VERSION) fail('opencode-cli.version original difere de ' + CLI_VERSION);
requireFile(path.join(pristine, 'out', 'main', 'index.js'), 'out/main/index.js pristine');
requireFile(path.join(pristine, 'package.json'), 'package.json pristine');
const nodeLinuxSize = requireElf(nodeLinux, 'node Linux');
if (nodeLinuxSize < 50_000_000) fail('node Linux pequeno demais: ' + nodeLinuxSize);
requireElf(path.join(originalAppDir, 'ai.opencode'), 'ai.opencode');
requireElf(path.join(originalAppDir, 'resources', 'opencode-cli'), 'opencode-cli');
const whisperFiles = {
  bin: path.join(whisperSrc, 'whisper-cli'),
  whisper: path.join(whisperSrc, 'libwhisper.so.1.9.6'),
  ggml: path.join(whisperSrc, 'libggml.so.1.0.0'),
  ggmlBase: path.join(whisperSrc, 'libggml-base.so.1.0.0')
};
for (const [name, file] of Object.entries(whisperFiles)) requireElf(file, 'whisper ' + name);
const cpuLibs = fs.readdirSync(whisperSrc).filter(name => /^libggml-cpu-.*\.so$/.test(name)).sort();
if (cpuLibs.length === 0) fail('libggml-cpu-*.so ausente em ' + whisperSrc);
for (const name of cpuLibs) requireElf(path.join(whisperSrc, name), 'whisper ' + name);
const modelNames = ['ggml-large-v3-turbo-q5_0.bin', 'ggml-small-q5_1.bin'];
for (const name of modelNames) {
  const file = requireFile(path.join(modelsSrc, name), 'modelo Whisper ' + name);
  if (fs.statSync(file).size < 1_000_000) fail('modelo Whisper suspeito (pequeno demais): ' + file);
}
const sampleSource = requireFile(path.join(runtimeSrc, 'whisper', 'samples', 'jfk.wav'), 'amostra jfk.wav');
for (const rel of ['assets/archive-256.png', 'assets/linux/32x32.png', 'assets/linux/64x64.png', 'assets/linux/128x128.png']) requireFile(path.join(overlay, rel), 'asset do overlay');
for (const rel of ['main/archive-env.js', 'main/archive-custom.js', 'main/archive-updates.js', 'preload/index.cjs', 'renderer/index.html', 'renderer/archive-custom.css', 'renderer/archive-custom.js']) requireFile(path.join(overlay, rel), 'overlay');

// ---------- 2. Copia o AppDir original (sem app.asar/app.asar.unpacked/app-update.yml) ----------
removeIfExists(stage);
fs.mkdirSync(stage, { recursive: true });
const skipResources = new Set(['resources/app.asar', 'resources/app.asar.unpacked', 'resources/app-update.yml']);
fs.cpSync(originalAppDir, stage, {
  recursive: true,
  filter(source) {
    const rel = path.relative(originalAppDir, source).replaceAll('\\', '/');
    if (!rel) return true;
    if (skipResources.has(rel)) return false;
    if (rel.startsWith('resources/app.asar.unpacked/')) return false;
    return true;
  }
});
for (const rel of skipResources) if (exists(path.join(stage, rel))) fail('entrada que deveria ter sido omitida do AppDir: ' + rel);
log('AppDir base copiado do original');

// ---------- 3. Empacotamento Electron em resources/app ----------
fs.cpSync(pristine, appDir, { recursive: true });
log('app pristine copiado para resources/app');

// package.json do app
const appPkgPath = path.join(appDir, 'package.json');
const appPkg = JSON.parse(readText(appPkgPath));
if (appPkg.type !== 'module') fail('package.json pristine sem type=module');
appPkg.name = 'archive-desktop';
appPkg.productName = 'Archive Code';
appPkg.version = APP_VERSION;
appPkg.desktopName = 'ai.archive.desktop.desktop';
appPkg.author = { name: 'Archive' };
delete appPkg.homepage;
writeText(appPkgPath, JSON.stringify(appPkg, null, 2) + '\n');
log('package.json do app:', appPkg.name, appPkg.productName, appPkg.version);

// Captura as referencias do HTML pristine antes de sobrescrever com o overlay.
const pristineHtml = readText(path.join(outDir, 'renderer', 'index.html'));
const entryMatch = pristineHtml.match(/<script type="module" crossorigin src="\.\/(assets\/main-[^"]+\.js)"><\/script>/);
if (!entryMatch) fail('entry module do renderer pristine nao encontrado');
const rendererEntryRel = entryMatch[1];
const rendererEntryPath = path.join(outDir, 'renderer', rendererEntryRel);
const cssMatch = pristineHtml.match(/<link rel="stylesheet" crossorigin href="\.\/(assets\/main-[^"]+\.css)">/);
if (!cssMatch) fail('stylesheet principal do renderer pristine nao encontrado');
log('renderer entry pristine:', rendererEntryRel);

// ---------- 4. Rebrand e patches no app ----------
// index.js: debug, nome de exibicao, imports do overlay e chamada do updater neutro.
const indexPath = path.join(outDir, 'main', 'index.js');
let index = readText(indexPath);
index = swapOnce(
  index,
  'function A(e){return!e.packaged||e.channel===`beta`}',
  'function A(e){return!e.packaged||e.channel===`beta`||process.env.ARCHIVE_DEBUG===`1`||!!process.env.OPENCODE_DESKTOP_REMOTE_DEBUGGING_PORT}',
  'index debug anchor'
);
index = swapOnce(index, 'prod:`OpenCode`', 'prod:`Archive Code`', 'index prod');
index = swapOnce(index, 'title:`OpenCode`', 'title:`Archive Code`', 'index title');
if (index.includes("'./archive-env.js'")) fail('index.js pristine ja importa archive-env');
index = "import './archive-env.js';\nimport './archive-custom.js';\nimport {registerArchiveUpdates} from './archive-updates.js';\n" + index + '\nregisterArchiveUpdates();\n';
writeText(indexPath, index);
log('index.js patchado (debug + imports archive + registerArchiveUpdates + titulo Archive Code)');

// Chunk desktop: XDG_STATE_HOME, porta 3088, onboarding sem projeto padrao e titulo da janela.
const desktopFiles = fs.readdirSync(path.join(outDir, 'main')).filter(name => /^desktop-.*\.js$/.test(name));
if (desktopFiles.length !== 1) fail('chunk desktop-*.js esperado 1, encontrado ' + desktopFiles.length);
const desktopName = desktopFiles[0];
const desktopPath = path.join(outDir, 'main', desktopName);
let desktop = readText(desktopPath);
const xdgAnchor = 'delete process.env.XDG_STATE_HOME,';
const xdgPatched = 'delete process.env.XDG_STATE_HOME,globalThis.archivePaths&&(process.env.XDG_STATE_HOME=globalThis.archivePaths.state),';
desktop = swapOnce(desktop, xdgAnchor, xdgPatched, 'desktop XDG anchor (' + desktopName + ')');
desktop = swapOnce(
  desktop,
  '...n.isolated?[`--hostname`,`0.0.0.0`,`--port`,`3084`]:[]',
  '...n.isolated?[`--hostname`,`0.0.0.0`,`--port`,`3084`]:[`--port`,`3088`]',
  'desktop porta anchor'
);
desktop = swapOnce(
  desktop,
  'AppFinishFirstLaunchOnboarding:({createDefaultProject:e})=>Kg(e).pipe(Mt)',
  'AppFinishFirstLaunchOnboarding:()=>Kg(false).pipe(Mt)',
  'desktop onboarding anchor'
);
desktop = swapOnce(desktop, 'title:`OpenCode`', 'title:`Archive Code`', 'desktop title');
writeText(desktopPath, desktop);
log('desktop patchado:', desktopName, '(XDG_STATE_HOME + porta 3088 + onboarding sem projeto + titulo)');

// Renderer: store de projetos sem a home, titulo da janela, cabecalho do menu e titulos dinamicos.
let rendererMain = readText(rendererEntryPath);
const projectStoreAnchor = 'project:{list(){return Object.values(c.project.info).filter(e=>e.time.archived===void 0).toSorted((e,t)=>t.time.active-e.time.active)},get(e){return c.project.info[e]},sync(){return v.run(`project`,async()=>{let e=await t().project.list();l(`project`,`info`,di(Object.fromEntries(e.map(e=>[e.id,e]))))})}';
const projectStorePatched = 'project:{list(){return Object.values(c.project.info).filter(e=>e.time.archived===void 0&&!archiveHomeProject(e)).toSorted((e,t)=>t.time.active-e.time.active)},get(e){return c.project.info[e]},sync(){return v.run(`project`,async()=>{let e=(await t().project.list()).filter(e=>!archiveHomeProject(e));l(`project`,`info`,di(Object.fromEntries(e.map(e=>[e.id,e]))))})}';
rendererMain = swapOnce(rendererMain, projectStoreAnchor, projectStorePatched, 'renderer projectStore anchor');
const homeHelper = '\nfunction archiveHomeProject(e){let t=String(e?.canonical??e?.worktree??\'\').replaceAll(\'\\\\\',\'/\').replace(/\\/+$/, \'\');return /^(?:\\/Users\\/[^/]+|\\/home\\/[^/]+|\\/root|[A-Za-z]:\\/Users\\/[^/]+)$/.test(t)}\n';
if (!rendererMain.includes('function archiveHomeProject(')) rendererMain += homeHelper;
rendererMain = swapOnce(rendererMain, 'I(zK,{children:`OpenCode`})', 'I(zK,{children:`Archive Code`})', 'renderer title');
rendererMain = swapOnce(rendererMain, 'desktop-app-menu-heading`,children:`OpenCode`', 'desktop-app-menu-heading`,children:`Archive Code`', 'renderer menu heading');
rendererMain = swapOnce(rendererMain, ' · OpenCode`', ' · Archive Code`', 'renderer dot title');
writeText(rendererEntryPath, rendererMain);
// O outro titulo dinamico fica no chunk de route (fora do entry).
let otherDots = 0;
for (const file of walk(path.join(outDir, 'renderer'))) {
  if (!file.endsWith('.js') || file === rendererEntryPath) continue;
  const text = readText(file);
  const n = countOf(text, ' · OpenCode`');
  if (n === 0) continue;
  otherDots += n;
  writeText(file, text.split(' · OpenCode`').join(' · Archive Code`'));
}
if (otherDots !== 1) fail('titulos dinamicos " · OpenCode" fora do entry do renderer: ' + otherDots + ' (esperado 1)');
log('renderer patchado:', rendererEntryRel, '+ 1 chunk de route');

// ---------- 5. Overlay (main/preload/renderer) ----------
const overlayFiles = [
  ['main/archive-env.js', 'main/archive-env.js'],
  ['main/archive-custom.js', 'main/archive-custom.js'],
  ['main/archive-updates.js', 'main/archive-updates.js'],
  ['preload/index.cjs', 'preload/index.cjs'],
  ['renderer/index.html', 'renderer/index.html'],
  ['renderer/archive-custom.css', 'renderer/archive-custom.css'],
  ['renderer/archive-custom.js', 'renderer/archive-custom.js'],
  ['renderer/archive-providers.js', 'renderer/archive-providers.js'],
  ['renderer/archive-tokens.css', 'renderer/archive-tokens.css'],
  ['renderer/archive-bg.jpg', 'renderer/archive-bg.jpg'],
  ['renderer/favicon-v3.svg', 'renderer/favicon-v3.svg'],
  ['renderer/favicon-v3.ico', 'renderer/favicon-v3.ico'],
  ['renderer/favicon-96x96-v3.png', 'renderer/favicon-96x96-v3.png'],
  ['renderer/apple-touch-icon-v3.png', 'renderer/apple-touch-icon-v3.png'],
  ['renderer/social-share.png', 'renderer/social-share.png']
];
for (const [from, to] of overlayFiles) copyFile(path.join(overlay, from), path.join(outDir, to));
log('overlay copiado:', overlayFiles.length, 'arquivos');

// O index.html do overlay referencia o entry do build Windows; aponta para o entry Linux.
const overlayIndexPath = path.join(outDir, 'renderer', 'index.html');
let html = readText(overlayIndexPath);
const htmlEntryRe = /<script type="module" crossorigin src="\.\/assets\/main-[^"]+\.js"><\/script>/;
if ((html.match(new RegExp(htmlEntryRe.source, 'g')) || []).length !== 1) fail('index.html do overlay sem script module principal unico');
html = html.replace(htmlEntryRe, () => `<script type="module" crossorigin src="./${rendererEntryRel}"></script>`);
const htmlCssRe = /<link rel="stylesheet" crossorigin href="\.\/assets\/main-[^"]+\.css">/;
if ((html.match(new RegExp(htmlCssRe.source, 'g')) || []).length !== 1) fail('index.html do overlay sem stylesheet principal unico');
html = html.replace(htmlCssRe, () => `<link rel="stylesheet" crossorigin href="./${cssMatch[1]}">`);
writeText(overlayIndexPath, html);
const refs = [...html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map(m => m[1]);
for (const ref of refs) {
  if (/^(?:https?:)?\/\//.test(ref)) continue;
  if (!exists(path.join(outDir, 'renderer', ref))) fail('index.html do renderer referencia arquivo ausente: ' + ref);
}
log('index.html do overlay apontado para o entry Linux:', rendererEntryRel);

// ---------- 6. Icones, desktop file, AppRun, executavel ----------
const iconSizes = { '32x32': '32x32.png', '64x64': '64x64.png', '128x128': '128x128.png' };
for (const [size, file] of Object.entries(iconSizes)) {
  const dir = path.join(stage, 'usr', 'share', 'icons', 'hicolor', size, 'apps');
  removeIfExists(path.join(dir, 'ai.opencode.png'));
  copyFile(path.join(overlay, 'assets', 'linux', file), path.join(dir, 'ai.archive.desktop.png'));
}
for (const old of ['ai.opencode.png', '.DirIcon']) removeIfExists(path.join(stage, old));
copyFile(path.join(overlay, 'assets', 'archive-256.png'), path.join(stage, 'resources', 'icons', 'icon.png'));

removeIfExists(path.join(stage, 'ai.opencode.desktop.desktop'));
const desktopEntry = [
  '[Desktop Entry]',
  'Name=Archive Code',
  'Exec=AppRun --no-sandbox %U',
  'Terminal=false',
  'Type=Application',
  'Icon=ai.archive.desktop',
  'StartupWMClass=archive-code',
  'X-AppImage-Version=' + APP_VERSION,
  'MimeType=x-scheme-handler/opencode;',
  'Categories=Development;',
  ''
].join('\n');
writeText(path.join(stage, 'ai.archive.desktop.desktop'), desktopEntry);

let appRun = readText(path.join(stage, 'AppRun')).replaceAll('\r\n', '\n');
if (appRun.includes('ARCHIVE_INSTALL_ROOT')) fail('AppRun original ja contem ARCHIVE_INSTALL_ROOT');
appRun = swapOnce(appRun, 'BIN="$APPDIR/ai.opencode"', 'export ARCHIVE_INSTALL_ROOT="$APPDIR"\nBIN="$APPDIR/archive-code"', 'AppRun BIN');
writeText(path.join(stage, 'AppRun'), appRun);

const aiBinary = path.join(stage, 'ai.opencode');
const archiveBinary = path.join(stage, 'archive-code');
if (exists(archiveBinary)) fail('archive-code ja existe no AppDir base');
fs.renameSync(aiBinary, archiveBinary);
log('executavel renomeado: ai.opencode -> archive-code');

// ---------- 7. Runtime + Node Linux + Whisper Linux ----------
const copiedRuntime = copyTree(runtimeSrc, runtimeDst, new Set(['node.exe', 'node_modules', 'package-lock.json', 'whisper']));
removeIfExists(path.join(runtimeDst, 'package-lock.json'));
removeIfExists(path.join(runtimeDst, 'node_modules'));
writeText(path.join(runtimeDst, 'package.json'), JSON.stringify({
  name: 'archive-runtime',
  version: APP_VERSION,
  private: true,
  type: 'commonjs',
  dependencies: { 'jsonc-parser': '3.3.1' }
}, null, 2) + '\n');
copyFile(nodeLinux, path.join(runtimeDst, 'node'));

const whisperDst = path.join(runtimeDst, 'whisper');
fs.mkdirSync(whisperDst, { recursive: true });
copyFile(whisperFiles.bin, path.join(whisperDst, 'whisper-cli'));
copyFile(whisperFiles.whisper, path.join(whisperDst, 'libwhisper.so.1.9.6'));
copyFile(whisperFiles.ggml, path.join(whisperDst, 'libggml.so.1.0.0'));
copyFile(whisperFiles.ggmlBase, path.join(whisperDst, 'libggml-base.so.1.0.0'));
for (const name of cpuLibs) copyFile(path.join(whisperSrc, name), path.join(whisperDst, name));
for (const [soname, target] of [['libwhisper.so.1', 'libwhisper.so.1.9.6'], ['libggml.so.1', 'libggml.so.1.0.0'], ['libggml-base.so.1', 'libggml-base.so.1.0.0']]) {
  copyFile(path.join(whisperDst, target), path.join(whisperDst, soname));
}
if (exists(path.join(whisperSrc, 'LICENSE'))) copyFile(path.join(whisperSrc, 'LICENSE'), path.join(whisperDst, 'LICENSE'));
copyFile(sampleSource, path.join(whisperDst, 'samples', 'jfk.wav'));
for (const name of modelNames) copyFile(path.join(modelsSrc, name), path.join(whisperDst, 'models', name));
log('runtime sincronizado:', copiedRuntime, 'arquivos + node Linux + whisper Linux (' + cpuLibs.length + ' libs cpu, ' + modelNames.length + ' modelos)');

// ---------- 8. Validacao estatica do AppDir ----------
const desktopPathFinal = desktopPath;
for (const rel of [
  'main/index.js', 'main/' + desktopName, 'main/archive-env.js', 'main/archive-custom.js', 'main/archive-updates.js',
  'main/service-Cvpkkwh_.js', 'preload/index.cjs', 'renderer/archive-custom.js', 'renderer/archive-providers.js',
  'renderer/' + rendererEntryRel
]) {
  const file = path.join(outDir, rel);
  requireFile(file, 'arquivo do app');
  checkSyntax(file, rel);
}
// route patchado tambem precisa parsear
for (const file of walk(path.join(outDir, 'renderer'))) {
  if (!file.endsWith('.js') || file === rendererEntryPath) continue;
  if (readText(file).includes(' · Archive Code`')) checkSyntax(file, path.basename(file));
}

// runtime: sintaxe de todos os .cjs/.js fora de node_modules; plugins em ESM.
let runtimeJsChecked = 0;
for (const file of walk(runtimeDst).filter(f => f.endsWith('.cjs') || f.endsWith('.js'))) {
  const rel = path.relative(runtimeDst, file);
  const parts = rel.split(path.sep);
  if (parts.includes('node_modules')) continue;
  const isPlugin = parts[0] === 'plugins';
  const r = isPlugin
    ? spawnSync(process.execPath, ['--input-type=module', '--check'], { encoding: 'utf8', input: fs.readFileSync(file, 'utf8') })
    : spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (r.status !== 0) fail('sintaxe invalida em ' + file + '\n' + (r.stderr || r.stdout));
  runtimeJsChecked++;
}
const skwEntry = path.join(runtimeDst, 'skw-cracker', 'dist', 'index.js');
const skwSdk = path.join(runtimeDst, 'skw-cracker', 'node_modules', '@modelcontextprotocol', 'sdk', 'package.json');
if (!exists(skwEntry) || !exists(skwSdk)) fail('MCP SKW-CRACKER-V3 incompleto em runtime/skw-cracker (dist ou node_modules ausente)');
for (const skillName of ['skw-cracker-v2', 'cracker-skw', 'crack-anything', 'vuln-hunter']) {
  if (!exists(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill do pacote SKW ausente: ' + skillName);
}
for (const skillName of ['frontend-design', 'design-taste', 'unslop', 'impeccable', 'design-system', 'color-expert', 'motion-design', 'gsap', 'framer-motion', 'webgl-3d', 'canvas-design']) {
  if (!exists(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill de design/motion ausente: ' + skillName);
}
for (const skillName of ['thox-ui', 'thox-ui-cpp', 'thox-ui-csharp', 'thox-ui-layout', 'thox-ui-motion', 'thox-ui-rust', 'computer-use']) {
  if (!exists(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill ausente: ' + skillName);
}
const thoxUiSkill = readText(path.join(runtimeDst, 'defaults', 'skills', 'thox-ui', 'SKILL.md'));
if (thoxUiSkill.charCodeAt(0) === 0xFEFF || /\uFFFD/.test(thoxUiSkill)) fail('thox-ui/SKILL.md com BOM ou caractere invalido');
if (!exists(path.join(runtimeDst, 'defaults', 'skills', 'thox-ui', 'references', 'validacao-lunx-referencia.png'))) fail('referencia Lunx do thox-ui ausente');
const runtimeSkillsCount = fs.readdirSync(path.join(runtimeDst, 'defaults', 'skills'), { withFileTypes: true })
  .filter(e => e.isDirectory() && exists(path.join(runtimeDst, 'defaults', 'skills', e.name, 'SKILL.md'))).length;
if (runtimeSkillsCount < 140) fail('esperadas 140 skills em runtime/defaults/skills, encontradas ' + runtimeSkillsCount);
for (const skillName of ['skw-master-orchestrator', 'anti-tamper-patcher', 'autohotkey-autoit-script-crack', 'binary-diffing-update-port', 'frida-hook-recipes', 'game-cheat-memory-kit', 'x64dbg-workflow-pack']) {
  if (!exists(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill do pacote SKW v3 ausente: ' + skillName);
}
if (!readText(path.join(runtimeDst, 'archive-skills.cjs')).includes('archive-skills')) fail('archive-skills.cjs sem MCP archive-skills');
const pathsFinal = readText(path.join(runtimeDst, 'paths.cjs'));
if (!pathsFinal.includes("SKW_MCP_NAME = 'SKW-CRACKER-V3'") || !pathsFinal.includes("'SKW-CRACKER-V2'")) fail('paths.cjs sem registro do SKW-CRACKER-V3 ou sem limpeza do SKW-CRACKER-V2 legado');
if (!pathsFinal.includes("'resources', 'opencode-cli'")) fail('paths.cjs sem caminho Linux do opencode-cli');
if (!pathsFinal.includes("isWindows ? 'node.exe' : 'node'")) fail('paths.cjs sem node Linux do runtime');
if (!readText(path.join(runtimeDst, 'archive-skills.cjs')).includes("SKW_MCP_NAME = 'SKW-CRACKER-V3'")) fail('archive-skills.cjs sem SKW_MCP_NAME V3');
for (const rel of ['computer-use.cjs', 'computer-use.ps1', 'screen-stream.cjs', 'screen-stream.ps1', 'speech.cjs']) {
  if (!exists(path.join(runtimeDst, rel))) fail('helper ausente: ' + rel);
}
const computerUseFinal = readText(path.join(runtimeDst, 'computer-use.cjs'));
if (!computerUseFinal.includes('UNSUPPORTED_PLATFORM') || !computerUseFinal.includes("process.platform !== 'win32'")) fail('computer-use.cjs sem guarda Linux');
const screenStreamFinal = readText(path.join(runtimeDst, 'screen-stream.cjs'));
if (!screenStreamFinal.includes('UNSUPPORTED_PLATFORM') || !screenStreamFinal.includes("process.platform !== 'win32'")) fail('screen-stream.cjs sem guarda Linux');
const speechFinal = readText(path.join(runtimeDst, 'speech.cjs'));
if (!speechFinal.includes('LD_LIBRARY_PATH')) fail('speech.cjs sem LD_LIBRARY_PATH para o Whisper Linux');
if (!speechFinal.includes('transcribePcm') || !speechFinal.includes('whisper.cpp') || !speechFinal.includes('ggml-large-v3-turbo-q5_0.bin') || !speechFinal.includes('normalizePcm16') || !speechFinal.includes('trimSilence') || !speechFinal.includes('--prompt') || !speechFinal.includes("'-bs', String(BEAM_SIZE)") || !speechFinal.includes("'-bo', String(BEST_OF)") || !speechFinal.includes('BEAM_SIZE = 5')) fail('speech.cjs sem normalizacao/VAD, prompt inicial ou flags de qualidade (beam 5)');
const mcpFinal = readText(path.join(runtimeDst, 'archive-mcp.cjs'));
if (!mcpFinal.includes("require('./computer-use.cjs')") || !mcpFinal.includes("require('./screen-stream.cjs')") || !mcpFinal.includes("name: 'screen_capture'") || !mcpFinal.includes("name: 'screen_stream_start'") || !mcpFinal.includes("name: 'screen_look'") || !mcpFinal.includes("name: 'screen_burst'") || !mcpFinal.includes("name: 'screen_watch'") || !mcpFinal.includes("name: 'ui_invoke'") || !mcpFinal.includes("computer: ['computer-use']")) fail('ferramentas computer-use/stream ausentes no archive-mcp.cjs');
const cuPs1Final = readText(path.join(runtimeDst, 'computer-use.ps1'));
if (!cuPs1Final.includes('ArchiveNative') || !cuPs1Final.includes("'window_list'") || !cuPs1Final.includes('Invoke-ScreenOcr') || !cuPs1Final.includes('MouseMoveHuman')) fail('computer-use.ps1 incompleto');
const streamPs1Final = readText(path.join(runtimeDst, 'screen-stream.ps1'));
if (!streamPs1Final.includes('ArchiveScreenStream') || !streamPs1Final.includes('/frame.jpg') || !streamPs1Final.includes('/stream')) fail('screen-stream.ps1 incompleto');
const warpFinal = readText(path.join(runtimeDst, 'warp.cjs'));
if (!warpFinal.includes('rotate-keys') || !warpFinal.includes('warp-burned.json') || !warpFinal.includes("reason: 'rate-limit'") || !warpFinal.includes('IP novo verificado') || !warpFinal.includes('WARP reconectado; IP atual: ') || warpFinal.includes('ip-burned') || warpFinal.includes('Nenhum IP novo conseguiu') || /account-limit|ResetAt|formatDuration/.test(warpFinal)) fail('warp.cjs v3 incompleto');
if (!warpFinal.includes('WARP_CLI_BIN') || !warpFinal.includes('/usr/bin/warp-cli')) fail('warp.cjs sem deteccao Linux do warp-cli');
log('runtime validado:', runtimeSkillsCount, 'skills, MCP archive-skills + SKW-CRACKER-V3 + computer-use,', runtimeJsChecked, 'arquivos JS checados');

// Whisper Linux no staging
const whisperFinalDir = path.join(runtimeDst, 'whisper');
for (const rel of ['whisper-cli', 'libwhisper.so.1', 'libggml.so.1', 'libggml-base.so.1', 'samples/jfk.wav']) {
  if (!exists(path.join(whisperFinalDir, rel))) fail('Whisper Linux incompleto: runtime/whisper/' + rel);
}
for (const rel of ['whisper-cli', 'libwhisper.so.1', 'libggml.so.1', 'libggml-base.so.1']) requireElf(path.join(whisperFinalDir, rel), 'runtime/whisper/' + rel);
const cpuFinal = fs.readdirSync(whisperFinalDir).filter(n => /^libggml-cpu-.*\.so$/.test(n));
if (cpuFinal.length !== cpuLibs.length) fail('libggml-cpu-*.so no staging: ' + cpuFinal.length + ' (esperado ' + cpuLibs.length + ')');
for (const name of modelNames) {
  const file = path.join(whisperFinalDir, 'models', name);
  if (!exists(file)) fail('modelo Whisper ausente no staging: ' + name);
  if (fs.statSync(file).size !== fs.statSync(path.join(modelsSrc, name)).size) fail('modelo Whisper copiado com tamanho diferente: ' + name);
}
for (const file of walk(whisperFinalDir)) {
  if (/\.(?:exe|dll)$/i.test(file)) fail('binario Windows sobrou em runtime/whisper: ' + file);
}
for (const rel of ['node', 'whisper/whisper-cli']) requireElf(path.join(runtimeDst, rel), 'runtime/' + rel);
if (fs.statSync(path.join(runtimeDst, 'node')).size !== nodeLinuxSize) fail('runtime/node com tamanho diferente do node Linux');

// App/overlay final
for (const file of [path.join(outDir, 'main', 'index.js'), path.join(outDir, 'main', desktopName), path.join(outDir, 'main', 'service-Cvpkkwh_.js')]) {
  const text = readText(file);
  if (/Spiker|spikercode|SpikeCode|LarpCode|larpcode/i.test(text)) fail('marca antiga restante em ' + file);
}
if (readText(path.join(outDir, 'main', 'archive-env.js')) !== readText(path.join(overlay, 'main', 'archive-env.js'))) fail('archive-env.js no app difere do overlay');
if (!readText(path.join(outDir, 'main', 'archive-env.js')).includes("process.platform==='linux'?path.resolve(process.resourcesPath,'..')")) fail('archive-env.js sem fallback Linux de resourcesPath');
const indexFinal = readText(path.join(outDir, 'main', 'index.js'));
const updatesFinal = readText(path.join(outDir, 'main', 'archive-updates.js'));
if (!/import\s*\{[^}]*\bregisterArchiveUpdates\b[^}]*\}\s*from\s*['"]\.\/archive-updates\.js['"]/.test(indexFinal) || !/\bregisterArchiveUpdates\s*\(\)/.test(indexFinal) || !/export\s+function\s+registerArchiveUpdates\b/.test(updatesFinal)) fail('export registerArchiveUpdates divergente entre index.js e archive-updates.js');
if (!indexFinal.includes('process.env.ARCHIVE_DEBUG')) fail('patch ARCHIVE_DEBUG ausente em index.js');
if (!indexFinal.includes('prod:`Archive Code`') || !indexFinal.includes('title:`Archive Code`')) fail('titulo de produto Archive Code ausente em index.js');
if (/prod:`OpenCode`|title:`OpenCode`/.test(indexFinal)) fail('titulo OpenCode restante em index.js');
const desktopFinal = readText(desktopPathFinal);
if (!desktopFinal.includes('globalThis.archivePaths&&(process.env.XDG_STATE_HOME')) fail('patch XDG_STATE_HOME ausente em ' + desktopName);
if (!desktopFinal.includes(':[`--port`,`3088`]')) fail('patch de porta 3088 ausente em ' + desktopName);
if (!desktopFinal.includes('AppFinishFirstLaunchOnboarding:()=>Kg(false).pipe(Mt)')) fail('patch de onboarding sem projeto ausente em ' + desktopName);
if (!desktopFinal.includes('title:`Archive Code`') || desktopFinal.includes('title:`OpenCode`')) fail('titulo de janela Archive Code ausente em ' + desktopName);
const customMainFinal = readText(path.join(outDir, 'main', 'archive-custom.js'));
const customPreloadFinal = readText(path.join(outDir, 'preload', 'index.cjs'));
const customRendererFinal = readText(path.join(outDir, 'renderer', 'archive-custom.js'));
const customCssFinal = readText(path.join(outDir, 'renderer', 'archive-custom.css'));
if (!customMainFinal.includes("ipcMain.handle('archive:auto-warp-get'") || !customMainFinal.includes("ipcMain.handle('archive:auto-warp-set'") || !customMainFinal.includes('archive-auto-warp.json')) fail('Auto WARP sem handlers no main');
if (!customPreloadFinal.includes("invoke('archive:auto-warp-get')") || !customPreloadFinal.includes("invoke('archive:auto-warp-set'")) fail('Auto WARP sem ponte no preload');
if (!customRendererFinal.includes('class="archive-autowarp"') || !customRendererFinal.includes('Auto WARP') || !customRendererFinal.includes('Continue de onde você parou') || !customRendererFinal.includes('[data-timeline-row]') || !customRendererFinal.includes('dialog-stack')) fail('Auto WARP sem chip/detector no renderer');
if (!customCssFinal.includes('.archive-autowarp')) fail('Auto WARP sem estilo no CSS');
if (!customMainFinal.includes("ipcMain.handle('archive:speech-status'") || !customMainFinal.includes("ipcMain.handle('archive:speech-transcribe'") || !customMainFinal.includes("'speech.cjs'")) fail('ditado por voz sem handlers no main');
if (!customPreloadFinal.includes("invoke('archive:speech-status')") || !customPreloadFinal.includes("invoke('archive:speech-transcribe'")) fail('ditado por voz sem ponte no preload');
if (!customRendererFinal.includes("className = 'archive-mic'") || !customRendererFinal.includes('speechTranscribe') || !customRendererFinal.includes('getUserMedia') || !customRendererFinal.includes('insertDictation') || !customRendererFinal.includes('[data-slot="composer-actions"]')) fail('botao de microfone/ditado ausente no renderer');
if (!customRendererFinal.includes('queueDictationSend') || !customRendererFinal.includes('DICTATION_TAIL_MS') || !customRendererFinal.includes("state.Reason !== 'ok' || !state.Address") || customRendererFinal.includes('!state.Changed') || customRendererFinal.includes('Não foi possível trocar o IP do WARP') || customRendererFinal.includes('Continuação não enviada')) fail('renderer sem fila de envio do ditado ou com checagem/toast antigo do Auto WARP');
if (!customCssFinal.includes('.archive-mic')) fail('botao de microfone sem estilo no CSS');
const rendererFinal = readText(rendererEntryPath);
if (!rendererFinal.includes('archiveHomeProject(e)') || !rendererFinal.includes('function archiveHomeProject(')) fail('filtro do projeto home ausente na store project do renderer');
if (!rendererFinal.includes('I(zK,{children:`Archive Code`})')) fail('titulo da janela (solid-meta) sem Archive Code no renderer');
if (!rendererFinal.includes('desktop-app-menu-heading`,children:`Archive Code`')) fail('cabecalho do menu do app sem Archive Code no renderer');
if (/I\(zK,\{children:`OpenCode`\}\)/.test(rendererFinal)) fail('titulo da janela ainda esta OpenCode no renderer');
let dotCount = 0;
for (const file of walk(path.join(outDir, 'renderer'))) {
  if (!file.endsWith('.js')) continue;
  const text = readText(file);
  if (text.includes(' · OpenCode`')) fail('titulo dinamico ainda termina em OpenCode: ' + path.basename(file));
  dotCount += countOf(text, ' · Archive Code`');
}
if (dotCount !== 2) fail('titulos dinamicos " · Archive Code" no renderer: ' + dotCount + ' (esperado 2)');
const finalHtml = readText(overlayIndexPath);
if (!finalHtml.includes('<title data-sm>Archive Code</title>')) fail('index.html do renderer sem titulo Archive Code');
if (!finalHtml.includes('./' + rendererEntryRel)) fail('index.html do renderer nao aponta para o entry Linux ' + rendererEntryRel);
if (finalHtml.includes('main-BRR-kxQm.js')) fail('index.html do renderer ainda aponta para o entry Windows');
if (!finalHtml.includes('./assets/main-BRR-kxQm.js') && /assets\/main-[^"]+\.js/.test(finalHtml) && !finalHtml.includes('./' + rendererEntryRel)) fail('entry do renderer inconsistente no index.html');
const finalPkg = JSON.parse(readText(appPkgPath));
if (finalPkg.name !== 'archive-desktop' || finalPkg.productName !== 'Archive Code' || finalPkg.version !== APP_VERSION || finalPkg.desktopName !== 'ai.archive.desktop.desktop' || finalPkg.type !== 'module') fail('package.json do app fora do esperado');
if (finalPkg.homepage !== undefined) fail('homepage ainda presente no package.json do app');

// Arquivos/icones/executaveis do AppDir
if (exists(path.join(stage, 'ai.opencode'))) fail('ai.opencode antigo ainda existe no AppDir');
if (exists(path.join(stage, 'ai.opencode.desktop.desktop'))) fail('desktop file antigo ainda existe no AppDir');
if (!exists(path.join(stage, 'archive-code'))) fail('archive-code ausente no AppDir');
if (fs.statSync(path.join(stage, 'archive-code')).size !== fs.statSync(path.join(originalAppDir, 'ai.opencode')).size) fail('archive-code com tamanho diferente do ai.opencode original');
if (readText(path.join(stage, 'resources', 'opencode-cli.version')) !== CLI_VERSION) fail('opencode-cli.version mudou no staging');
if (exists(path.join(stage, 'resources', 'app.asar')) || exists(path.join(stage, 'resources', 'app.asar.unpacked')) || exists(path.join(stage, 'resources', 'app-update.yml'))) fail('sobra de app.asar/app-update.yml no staging');
if (!exists(path.join(stage, 'resources', 'icons', 'icon.png'))) fail('resources/icons/icon.png ausente');
for (const size of Object.keys(iconSizes)) {
  const dir = path.join(stage, 'usr', 'share', 'icons', 'hicolor', size, 'apps');
  if (!exists(path.join(dir, 'ai.archive.desktop.png'))) fail('icone Linux ausente: ' + size);
  if (exists(path.join(dir, 'ai.opencode.png'))) fail('icone antigo ai.opencode.png ainda presente: ' + size);
}
const desktopFileFinal = readText(path.join(stage, 'ai.archive.desktop.desktop'));
for (const expected of ['Name=Archive Code', 'Exec=AppRun --no-sandbox %U', 'Icon=ai.archive.desktop', 'StartupWMClass=archive-code', 'X-AppImage-Version=' + APP_VERSION]) {
  if (!desktopFileFinal.includes(expected)) fail('desktop file sem linha esperada: ' + expected);
}
const appRunFinal = readText(path.join(stage, 'AppRun'));
if (!appRunFinal.startsWith('#!/usr/bin/env bash\n') || appRunFinal.includes('\r')) fail('AppRun sem shebang ou com CRLF');
if (!appRunFinal.includes('export ARCHIVE_INSTALL_ROOT="$APPDIR"\nBIN="$APPDIR/archive-code"')) fail('AppRun sem ARCHIVE_INSTALL_ROOT/BIN = archive-code');
if (appRunFinal.includes('ai.opencode')) fail('AppRun ainda menciona ai.opencode');

// Prefixo ELF do AppImage original (para o pack)
const originalAppImage = path.join(base, 'v2.5.1', 'opencode-desktop-linux-x86_64.AppImage');
if (!exists(originalAppImage)) fail('AppImage original ausente em ' + originalAppImage + ' (necessario para o prefixo ELF)');
log('validacao OK');
log('AppDir pronto em', stage);
