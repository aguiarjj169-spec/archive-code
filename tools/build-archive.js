// Build do Archive Code.
// Restaura out/ pristine do motor 2.5.2, aplica rebrand, patches de runtime,
// copia o overlay (main/preload/renderer), sincroniza runtime e launchers na instalacao.
//
// Uso: <node> tools/build-archive.js
// Variaveis: ARCHIVE_INSTALL (destino), ARCHIVE_PRISTINE (out pristine).
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const legacyName = encoded => Buffer.from(encoded, 'base64').toString();
const OLD_LOWER = legacyName('c3Bpa2Vy');
const OLD_BRAND = legacyName('U3Bpa2Vy');
const OLD_LEGACY = legacyName('YXJ0aXZl');
const OLD_SERVICE = legacyName('c2VydmljZS1zcGlrZXJjb2RlLmpzb24=');
const SERVICE_EXPR = '${Buffer.from("' + Buffer.from(OLD_SERVICE).toString('base64') + '","base64").toString()}';
const OLD_BRAND_RE = new RegExp([
  legacyName('U3Bpa2VyQ29kZQ=='), legacyName('U1BJS0VSQ09ERQ=='), legacyName('TGFycENvZGU='), legacyName('bGFycGNvZGU='),
  OLD_BRAND, OLD_LOWER, OLD_LEGACY, 'ArchiveOpencode', 'archiveopencode'
].join('|'), 'i');

const project = path.resolve(__dirname, '..');
const install = process.env.ARCHIVE_INSTALL || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Programs', 'ArchiveOpencode');
const pristine = process.env.ARCHIVE_PRISTINE || path.join(os.tmpdir(), 'archive_pristine_app', 'out');
const appDir = path.join(install, 'electron', 'resources', 'app');
const outDir = path.join(appDir, 'out');
const overlay = path.join(project, 'overlay');
const runtimeSrc = path.join(project, 'runtime');
const runtimeDst = path.join(install, 'runtime');

function log(...args) { console.log('[build]', ...args); }
function fail(message) { console.error('[build] ERRO:', message); process.exit(1); }

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

function copyFile(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function copyTree(src, dst, skip = new Set(), depth = 0) {
  let count = 0;
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    // skip so vale na raiz de runtime/ (node.exe, node_modules do runtime); subpastas como
    // runtime/skw-cracker/node_modules precisam ser copiadas.
    if (depth === 0 && skip.has(entry.name)) continue;
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    if (entry.isDirectory()) count += copyTree(from, to, skip, depth + 1);
    else {
      const before = fs.existsSync(to) ? fs.statSync(to).size : -1;
      fs.copyFileSync(from, to);
      if (before !== fs.statSync(to).size) count++;
    }
  }
  return count;
}

function removeIfExists(target) {
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
    return true;
  }
  return false;
}

function runPowerShell(script, args = [], optional = false) {
  const result = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, ...args], { encoding: 'utf8' });
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || '').trim().slice(0, 600);
    if (optional) { log('AVISO: ' + path.basename(script) + ' falhou: ' + detail); return false; }
    fail(path.basename(script) + ' falhou: ' + detail);
  }
  if (result.stdout.trim()) log(result.stdout.trim());
  return true;
}

// ---------- 1. Validacao e base do out ----------
// O build e idempotente: com pristine disponivel, restaura do zero; sem pristine, reaproveita
// o out ja existente na instalacao (rebrand e patches ja aplicados viram no-op nas ancoras).
const pristineReady = fs.existsSync(path.join(pristine, 'main', 'index.js'));
const outReady = fs.existsSync(path.join(outDir, 'main', 'index.js'));
if (!fs.existsSync(path.join(install, 'electron', 'resources', 'opencode-cli.exe')) && !fs.existsSync(path.join(install, 'electron', 'ArchiveCode.exe'))) fail('instalacao invalida: ' + install);
log('destino :', outDir);
if (pristineReady) {
  log('pristine:', pristine);
  removeIfExists(outDir);
  fs.cpSync(pristine, outDir, { recursive: true });
  log('out restaurado do pristine');
} else if (outReady) {
  log('modo idempotente: reutilizando out existente (pristine ausente em', pristine + ')');
} else {
  fail('pristine nao encontrado em ' + pristine + ' e out inexistente em ' + outDir);
}

// ---------- 2. Rebrand ----------
const SERVICE_PLACEHOLDER = '\u0000ARCHIVE_SERVICE_FILE\u0000';
const REBRAND_MAP = [
  [OLD_BRAND + 'Code', 'Archive'],
  [OLD_LOWER + 'code', 'archive'],
  [OLD_BRAND.toUpperCase() + 'CODE', 'ARCHIVE'],
  [OLD_BRAND, 'Archive'],
  [legacyName('TGFycENvZGU='), 'Archive'],
  [legacyName('bGFycGNvZGU='), 'archive'],
  ['Archive Opencode', 'Archive'],
  ['ArchiveOpencode', 'Archive'],
  ['archiveopencode', 'archive'],
  ['ARCHIVEOPENCODE', 'ARCHIVE']
];
function rebrandText(text) {
  let t = text.replaceAll(OLD_SERVICE, SERVICE_PLACEHOLDER);
  for (const [from, to] of REBRAND_MAP) t = t.replaceAll(from, to);
  return t.replaceAll(SERVICE_PLACEHOLDER, SERVICE_EXPR);
}

const textExt = /\.(?:js|cjs|mjs|html|css|json|md|txt|svg)$/i;
let filesVisited = 0;
let filesChanged = 0;
let replacements = 0;
for (const file of walk(outDir)) {
  if (!textExt.test(file)) continue;
  filesVisited++;
  const text = fs.readFileSync(file, 'utf8');
  const next = rebrandText(text);
  if (next !== text) {
    filesChanged++;
    replacements++;
    fs.writeFileSync(file, next);
  }
  if (filesVisited % 1000 === 0) log('rebrand:', filesVisited, 'arquivos de texto');
}
log('rebrand concluido:', filesVisited, 'arquivos lidos,', filesChanged, 'alterados');

// Marca de exibicao: tudo que o rebrand acima escreveu como `Archive` (maiusculo) e texto
// visivel do produto e vira Archive / Archive Code. Identificadores internos (archive-*,
// ARCHIVE_*, ai.archive.desktop) ficam intactos para preservar perfil, config e runtime.
// O titulo da janela (<Title> do solid-meta), o cabecalho do menu do app e os titulos
// dinamicos (`<...> · Archive`) usam o nome completo Archive Code.
let brandFiles = 0;
let brandApplied = 0;
const brandTargets = [
  ['I(zK,{children:`Archive`})', 'I(zK,{children:`Archive Code`})'],
  ['desktop-app-menu-heading`,children:`Archive`', 'desktop-app-menu-heading`,children:`Archive Code`']
];
for (const file of walk(outDir)) {
  if (!textExt.test(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  if (!text.includes('Archive')) continue;
  let next = text;
  for (const [from, to] of brandTargets) {
    const parts = next.split(from);
    brandApplied += parts.length - 1;
    next = parts.join(to);
  }
  const dotParts = next.split(' · Archive`');
  brandApplied += dotParts.length - 1;
  next = dotParts.join(' · Archive Code`');
  if (next !== text) { fs.writeFileSync(file, next); brandFiles++; }
}
// Idempotencia: numa rebuild o texto ja esta na forma final; confere a forma final no out inteiro.
let finalProductTitles = 0;
let finalDotTitles = 0;
for (const file of walk(outDir)) {
  if (!textExt.test(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  for (const [, to] of brandTargets) finalProductTitles += text.split(to).length - 1;
  finalDotTitles += text.split(' · Archive Code`').length - 1;
}
if (finalProductTitles !== 2) fail('marcas de titulo/menu do produto encontradas ' + finalProductTitles + ' vezes (esperado 2)');
if (finalDotTitles !== 2) fail('titulos dinamicos · Archive Code encontrados ' + finalDotTitles + ' vezes (esperado 2)');
log('marca de exibicao:', brandApplied, 'novas aplicacoes em', brandFiles, 'arquivos (titulo/menu/janela: Archive Code)');

// ---------- 3. Patches pontuais ----------
const indexPath = path.join(outDir, 'main', 'index.js');
let index = fs.readFileSync(indexPath, 'utf8');
const anchorA = 'function A(e){return!e.packaged||e.channel===`beta`}';
const patchedA = 'function A(e){return!e.packaged||e.channel===`beta`||process.env.ARCHIVE_DEBUG===`1`||!!process.env.OPENCODE_DESKTOP_REMOTE_DEBUGGING_PORT}';
if (index.includes(patchedA)) log('index.js: patch ARCHIVE_DEBUG ja aplicado');
else if (index.includes(anchorA)) index = index.replace(anchorA, patchedA);
else fail('ancora A(e) nao encontrada em index.js');
const importPatches = [
  ['./' + OLD_LOWER + '-env.js', './archive-env.js'],
  ['./' + OLD_LOWER + '-custom.js', './archive-custom.js'],
  ['./' + OLD_LOWER + '-updates.js', './archive-updates.js'],
  // O export do overlay segue o nome Archive.
  ['register' + OLD_BRAND + 'Updates', 'registerArchiveUpdates']
];
for (const [from, to] of importPatches) {
  if (index.includes(from)) { index = index.split(from).join(to); log('index.js patch aplicado'); }
}
if (index.includes(OLD_LOWER + '-')) fail('sobrou import do motor antigo em index.js');
// Nome de exibicao do produto (identificadores ficam sem espaco).
for (const [from, to] of [['prod:`Archive`', 'prod:`Archive Code`'], ['title:`Archive`', 'title:`Archive Code`']]) {
  if (index.includes(from)) index = index.replace(from, to);
  else if (!index.includes(to)) fail('ancora de exibicao ausente em index.js: ' + from);
}
fs.writeFileSync(indexPath, index);
log('index.js patchado (debug + imports archive + titulo Archive Code)');

const desktopIndex = fs.readdirSync(path.join(outDir, 'main')).find(name => /^desktop-.*\.js$/.test(name));
if (!desktopIndex) fail('chunk desktop-*.js nao encontrado');
const desktopPath = path.join(outDir, 'main', desktopIndex);
let desktop = fs.readFileSync(desktopPath, 'utf8');
const xdgAnchor = 'delete process.env.XDG_STATE_HOME,';
const xdgPatched = xdgAnchor + 'globalThis.archivePaths&&(process.env.XDG_STATE_HOME=globalThis.archivePaths.state),';
if (desktop.includes(xdgPatched)) log(desktopIndex + ': patch XDG_STATE_HOME ja aplicado');
else {
  const xdgCount = desktop.split(xdgAnchor).length - 1;
  if (xdgCount !== 1) fail('ancora XDG_STATE_HOME encontrada ' + xdgCount + ' vezes em ' + desktopIndex);
  desktop = desktop.replace(xdgAnchor, xdgPatched);
}
// Fixa a porta do servico local do Archive (3088).
const portAnchor = '...n.isolated?[`--hostname`,`0.0.0.0`,`--port`,`3084`]:[]';
const portReplacement = '...n.isolated?[`--hostname`,`0.0.0.0`,`--port`,`3084`]:[`--port`,`3088`]';
if (desktop.includes(portReplacement)) log(desktopIndex + ': patch de porta 3088 ja aplicado');
else {
  if (desktop.split(portAnchor).length - 1 !== 1) fail('ancora de porta do servico nao encontrada em ' + desktopIndex);
  desktop = desktop.replace(portAnchor, portReplacement);
}
// Onboarding sem projeto padrao: mesmo com createDefaultProject=true na UI, o primeiro
// uso nao cria pasta (Documents\<defaultProject>) nem registra projeto nenhum.
const onboardingAnchor = 'AppFinishFirstLaunchOnboarding:({createDefaultProject:e})=>Kg(e).pipe(Mt)';
const onboardingPatched = 'AppFinishFirstLaunchOnboarding:()=>Kg(false).pipe(Mt)';
if (desktop.includes(onboardingPatched)) log(desktopIndex + ': onboarding sem projeto padrao ja aplicado');
else {
  if (desktop.split(onboardingAnchor).length - 1 !== 1) fail('ancora AppFinishFirstLaunchOnboarding ausente em ' + desktopIndex);
  desktop = desktop.replace(onboardingAnchor, onboardingPatched);
}
fs.writeFileSync(desktopPath, desktop);
log('patch XDG_STATE_HOME + porta 3088 + onboarding sem projeto padrao aplicados');

// Sem projeto home: no boot o desktop resolve a location default (home do usuario) e o
// motor registra esse diretorio como projeto. A store de projetos do renderer descarta o
// projeto cujo canonical/worktree e a propria home, entao a UI nasce sem projeto padrao.
const rendererEntryName = 'main-BRR-kxQm.js';
const rendererMainPath = path.join(outDir, 'renderer', 'assets', rendererEntryName);
let rendererMain = fs.readFileSync(rendererMainPath, 'utf8');
const projectStoreAnchor = 'project:{list(){return Object.values(c.project.info).filter(e=>e.time.archived===void 0).toSorted((e,t)=>t.time.active-e.time.active)},get(e){return c.project.info[e]},sync(){return v.run(`project`,async()=>{let e=await t().project.list();l(`project`,`info`,di(Object.fromEntries(e.map(e=>[e.id,e]))))})}';
const projectStorePatched = 'project:{list(){return Object.values(c.project.info).filter(e=>e.time.archived===void 0&&!archiveHomeProject(e)).toSorted((e,t)=>t.time.active-e.time.active)},get(e){return c.project.info[e]},sync(){return v.run(`project`,async()=>{let e=(await t().project.list()).filter(e=>!archiveHomeProject(e));l(`project`,`info`,di(Object.fromEntries(e.map(e=>[e.id,e]))))})}';
const homeHelper = '\nfunction archiveHomeProject(e){let t=String(e?.canonical??e?.worktree??\'\').replaceAll(\'\\\\\',\'/\').replace(/\\/+$/, \'\');return /^(?:\\/Users\\/[^/]+|\\/home\\/[^/]+|\\/root|[A-Za-z]:\\/Users\\/[^/]+)$/.test(t)}\n';
if (rendererMain.includes(projectStorePatched)) log('renderer: filtro do projeto home ja aplicado');
else if (rendererMain.split(projectStoreAnchor).length - 1 === 1 && !rendererMain.includes('archiveHomeProject(')) {
  rendererMain = rendererMain.replace(projectStoreAnchor, projectStorePatched);
} else fail('ancora da store project ausente em ' + rendererEntryName);
if (!rendererMain.includes('function archiveHomeProject(')) rendererMain += homeHelper;
fs.writeFileSync(rendererMainPath, rendererMain);
log('renderer: projeto home filtrado da store de projetos');

// ---------- 4. Overlay ----------
if (!fs.existsSync(path.join(overlay, 'main', 'archive-env.js'))) fail('overlay ausente em ' + overlay);
runPowerShell(path.join(project, 'tools', 'make-archive-favicons.ps1'), [], false);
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
for (const old of ['main/' + OLD_LOWER + '-env.js', 'main/' + OLD_LOWER + '-custom.js', 'main/' + OLD_LOWER + '-updates.js',
  'renderer/' + OLD_LOWER + '-banner.png', 'renderer/' + OLD_LOWER + '-custom.css', 'renderer/' + OLD_LOWER + '-custom.js',
  'renderer/' + OLD_LOWER + '-providers.js', 'renderer/' + OLD_LOWER + '-tokens.css']) {
  if (removeIfExists(path.join(outDir, old))) log('removido:', old);
}
log('overlay copiado:', overlayFiles.length, 'arquivos');

// ---------- 5. Icones e favicons ----------
const ico = path.join(overlay, 'assets', 'archive.ico');
const png256 = path.join(overlay, 'assets', 'archive-256.png');
for (const dir of [path.join(install, 'electron', 'resources', 'icons'), path.join(appDir, 'resources', 'icons')]) {
  copyFile(ico, path.join(dir, 'icon.ico'));
  copyFile(png256, path.join(dir, 'icon.png'));
}
copyFile(ico, path.join(install, 'shortcuts', 'icon.ico'));

// ---------- 6. package.json do app ----------
const appPkgPath = path.join(appDir, 'package.json');
const appPkg = JSON.parse(fs.readFileSync(appPkgPath, 'utf8'));
// `name` e identidade interna (userData/atalhos do Electron); o nome visivel e productName.
appPkg.name = 'archive-desktop';
appPkg.productName = 'Archive Code';
appPkg.version = '2.11.0';
appPkg.desktopName = 'ai.archive.desktop.desktop';
appPkg.author = { name: 'Archive' };
delete appPkg.homepage;
fs.writeFileSync(appPkgPath, JSON.stringify(appPkg, null, 2) + '\n');
log('package.json do app:', appPkg.name, appPkg.productName, appPkg.version);
for (const old of ['archiveopencode-install-scope.txt', OLD_LEGACY + '-install-scope.txt']) removeIfExists(path.join(appDir, old));
fs.writeFileSync(path.join(appDir, 'archive-install-scope.txt'), 'archive\n');

// ---------- 7. Executavel ----------
const newExe = path.join(install, 'electron', 'ArchiveCode.exe');
for (const oldName of ['ArchiveOpencode.exe', legacyName('QXJ0aXZlQ29kZS5leGU=')]) {
  const oldExe = path.join(install, 'electron', oldName);
  if (!fs.existsSync(oldExe)) continue;
  try {
    if (!fs.existsSync(newExe)) {
      fs.renameSync(oldExe, newExe);
      log('executavel renomeado: ' + oldName + ' -> ArchiveCode.exe');
    } else {
      fs.rmSync(oldExe, { force: true });
      log('executavel antigo removido: ' + oldName);
    }
  } catch (error) {
    log('AVISO: nao foi possivel mover ' + oldName + ' (feche o app e rode de novo): ' + error.message);
  }
}
if (fs.existsSync(newExe)) {
  const preview = path.join(os.tmpdir(), 'archive-icon-preview.png');
  runPowerShell(path.join(project, 'tools', 'patch-exe-icon.ps1'), ['-Exe', newExe, '-Icon', ico, '-PreviewPng', preview], true);
} else {
  fail('ArchiveCode.exe ausente em ' + path.join(install, 'electron') + '; rode o build com o app fechado');
}

// ---------- 8. Launchers e atalhos ----------
for (const name of ['ArchiveCode-Desktop.bat', 'archivecode.cmd', 'ArchiveCode.vbs']) {
  copyFile(path.join(project, 'launchers', name), path.join(install, 'shortcuts', name));
}
const OLD_EXE_BASE = legacyName('QXJ0aXZlQ29kZQ==');
for (const old of [OLD_EXE_BASE + '-Desktop.bat', OLD_EXE_BASE.toLowerCase() + '.cmd', OLD_EXE_BASE + '.vbs', 'ArchiveOpencode-Desktop.bat', 'archiveopencode.cmd', 'ArchiveOpencode.vbs']) {
  if (removeIfExists(path.join(install, 'shortcuts', old))) log('launcher antigo removido:', old);
}
runPowerShell(path.join(project, 'tools', 'make-archive-shortcuts.ps1'), ['-InstallRoot', install], true);

// ---------- 9. Runtime ----------
const copiedRuntime = copyTree(runtimeSrc, runtimeDst, new Set(['node.exe', 'node_modules', 'package-lock.json']));
// Os locks da instalacao antiga trazem o nome do motor no campo name; nao sao usados em runtime.
removeIfExists(path.join(runtimeDst, 'package-lock.json'));
removeIfExists(path.join(runtimeDst, 'node_modules', '.package-lock.json'));
for (const old of [OLD_LOWER + '-injector', OLD_LEGACY + '-mcp.cjs', OLD_LEGACY + '-skills.cjs', path.join('defaults', 'prompts'), path.join('plugins', 'archiveopencode-agents-control.js'), path.join('plugins', OLD_LEGACY + '-agents-control.js'), path.join('defaults', 'themes', 'archiveopencode.json'), path.join('defaults', 'themes', OLD_LEGACY + '.json')]) {
  if (removeIfExists(path.join(runtimeDst, old))) log('runtime removido:', old);
}
fs.writeFileSync(path.join(runtimeDst, 'package.json'), JSON.stringify({
  name: 'archive-runtime',
  version: '2.11.0',
  private: true,
  type: 'commonjs',
  dependencies: { 'jsonc-parser': '3.3.1' }
}, null, 2) + '\n');
log('runtime sincronizado:', copiedRuntime, 'arquivos atualizados');
if (fs.existsSync(path.join(project, 'README.md'))) copyFile(path.join(project, 'README.md'), path.join(install, 'README.md'));

// ---------- 10. Validacao ----------
const checkTargets = [
  'main/index.js', 'main/' + desktopIndex, 'main/archive-env.js', 'main/archive-custom.js', 'main/archive-updates.js',
  'preload/index.cjs', 'renderer/archive-custom.js', 'renderer/archive-providers.js'
];
for (const rel of checkTargets) {
  const file = path.join(outDir, rel);
  if (!fs.existsSync(file)) fail('arquivo esperado ausente: ' + file);
  const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (r.status !== 0) fail('sintaxe invalida em ' + file + '\n' + (r.stderr || r.stdout));
}
const rendererEntry = path.join(outDir, 'renderer', 'assets', 'main-BRR-kxQm.js');
if (fs.existsSync(rendererEntry)) {
  const r = spawnSync(process.execPath, ['--check', rendererEntry], { encoding: 'utf8' });
  if (r.status !== 0) fail('sintaxe invalida no entry do renderer: ' + rendererEntry + '\n' + (r.stderr || r.stdout).slice(-800));
  log('renderer entry validado:', path.basename(rendererEntry));
}
for (const file of walk(runtimeDst).filter(f => f.endsWith('.cjs') || f.endsWith('.js'))) {
  const rel = path.relative(runtimeDst, file);
  const parts = rel.split(path.sep);
  if (parts.includes('node_modules')) continue;
  // Skills trazem scripts de exemplo (CJS e ESM) que sao dados da skill, nao codigo do runtime.
  if (parts[0] === 'defaults' && parts[1] === 'skills') continue;
  const isPlugin = parts[0] === 'plugins';
  const r = isPlugin
    ? spawnSync(process.execPath, ['--input-type=module', '--check'], { encoding: 'utf8', input: fs.readFileSync(file, 'utf8') })
    : spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (r.status !== 0) fail('sintaxe invalida em ' + file + '\n' + (r.stderr || r.stdout));
}
const skwEntry = path.join(runtimeDst, 'skw-cracker', 'dist', 'index.js');
const skwSdk = path.join(runtimeDst, 'skw-cracker', 'node_modules', '@modelcontextprotocol', 'sdk', 'package.json');
if (!fs.existsSync(skwEntry) || !fs.existsSync(skwSdk)) fail('MCP SKW-CRACKER-V3 incompleto em runtime/skw-cracker (dist ou node_modules ausente)');
for (const skillName of ['skw-cracker-v2', 'cracker-skw', 'crack-anything', 'vuln-hunter']) {
  if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill do pacote SKW ausente: ' + skillName);
}
for (const skillName of ['frontend-design', 'design-taste', 'unslop', 'impeccable', 'design-system', 'color-expert', 'motion-design', 'gsap', 'framer-motion', 'webgl-3d', 'canvas-design']) {
  if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill de design/motion ausente: ' + skillName);
}
for (const skillName of ['thox-ui', 'thox-ui-cpp', 'thox-ui-csharp', 'thox-ui-layout', 'thox-ui-motion', 'thox-ui-rust', 'computer-use']) {
  if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill ausente: ' + skillName);
}
const thoxUiSkill = fs.readFileSync(path.join(runtimeDst, 'defaults', 'skills', 'thox-ui', 'SKILL.md'), 'utf8');
if (thoxUiSkill.charCodeAt(0) === 0xFEFF || /\uFFFD/.test(thoxUiSkill)) fail('thox-ui/SKILL.md com BOM ou caractere invalido');
if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', 'thox-ui', 'references', 'validacao-lunx-referencia.png'))) fail('referencia Lunx do thox-ui ausente');
const runtimeSkillsCount = fs.readdirSync(path.join(runtimeDst, 'defaults', 'skills'), { withFileTypes: true }).filter(e => e.isDirectory() && fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', e.name, 'SKILL.md'))).length;
if (runtimeSkillsCount < 140) fail('esperadas 140 skills em runtime/defaults/skills, encontradas ' + runtimeSkillsCount);
// Indice das skills da instalacao: o hub e o MCP abrem em ~300 ms em vez de reler milhares de SKILL.md.
process.env.ARCHIVE_INSTALL_ROOT = install;
const skillsModule = require(path.join(runtimeDst, 'archive-skills.cjs'));
const skillsIndexInfo = skillsModule.writeSkillsIndex(path.join(runtimeDst, 'defaults', 'skills-index.json'));
if (skillsIndexInfo.skills !== runtimeSkillsCount) fail('indice de skills incompleto: ' + skillsIndexInfo.skills + ' de ' + runtimeSkillsCount);
log('indice de skills gerado:', skillsIndexInfo.skills, 'entradas em runtime/defaults/skills-index.json');
if (!skillsModule.skillsIndexFile().endsWith(path.join('runtime', 'defaults', 'skills-index.json'))) fail('skillsIndexFile aponta para fora de runtime/defaults');
for (const skillName of ['skw-master-orchestrator', 'anti-tamper-patcher', 'autohotkey-autoit-script-crack', 'binary-diffing-update-port', 'frida-hook-recipes', 'game-cheat-memory-kit', 'x64dbg-workflow-pack']) {
  if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill do pacote SKW v3 ausente: ' + skillName);
}
if (!fs.readFileSync(path.join(runtimeDst, 'archive-skills.cjs'), 'utf8').includes('archive-skills')) fail('archive-skills.cjs sem MCP archive-skills');
const pathsFinal = fs.readFileSync(path.join(runtimeDst, 'paths.cjs'), 'utf8');
if (!pathsFinal.includes("const VERSION = '2.11.0'") || !pathsFinal.includes("ARCHIVE-BOOT:6") || !pathsFinal.includes('normalizeAgentModes') || !pathsFinal.includes("normalizeAgentModes(paths)") || !pathsFinal.includes("mode: subagent") || !pathsFinal.includes("'SKW-CRACKER-V3'") || !pathsFinal.includes("'SKW-CRACKER-V2'") || !pathsFinal.includes("'skw-crack-v3-mcp'") || !pathsFinal.includes('skw-cracker')) {
  fail('paths.cjs sem VERSION 2.11.0, boot v6, trava de mode subagent ou limpeza dos MCPs SKW legados');
}
if (pathsFinal.includes("mcp:{'archive-skills':")) fail('paths.cjs ainda grava bloco mcp duplicado legado');
const skillsModuleFinal = fs.readFileSync(path.join(runtimeDst, 'archive-skills.cjs'), 'utf8');
if (!skillsModuleFinal.includes("const PROJECT_MCP_NAME = 'archive-skills'") || !skillsModuleFinal.includes('projectMcpConfig()') || !skillsModuleFinal.includes('archive-mcp.cjs')) fail('archive-skills.cjs sem MCP unico archive-skills');
if (!skillsModuleFinal.includes('writeSkillsIndex') || !skillsModuleFinal.includes('skillsIndexFile') || !skillsModuleFinal.includes('INDEX_VERSION') || !skillsModuleFinal.includes('fromIndexEntry') || !skillsModuleFinal.includes('Object.defineProperty(skill')) fail('archive-skills.cjs sem indice de skills ou text lazy');
if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills-index.json'))) fail('indice de skills ausente em runtime/defaults/skills-index.json');
const agentsDefaultsDir = path.join(runtimeDst, 'defaults', 'agents');
for (const agentName of ['master', 'analisador', 'roteirista', 'pesquisador', 'diretor-criativo', 'storyboard', 'prompt-visual', 'gerador-imagens', 'animador', 'locutor', 'trilha-sonora', 'editor-video', 'legendas', 'renderizador', 'publicador', 'programador', 'designer-ui', 'redator', 'revisor', 'seguranca-re']) {
  if (!fs.existsSync(path.join(agentsDefaultsDir, agentName + '.md'))) fail('agente ausente em runtime/defaults/agents: ' + agentName);
}
const agentsDefaultsText = fs.readFileSync(path.join(runtimeDst, 'defaults', 'AGENTS.md'), 'utf8');
if (!agentsDefaultsText.includes('ARCHIVE-BOOT:6') || !agentsDefaultsText.includes('archive-skills') || !agentsDefaultsText.includes('skw_crackear') || !agentsDefaultsText.includes('Agentes por etapa') || !agentsDefaultsText.includes('Skills automáticas') || !agentsDefaultsText.includes('Orquestração em chats paralelos') || !agentsDefaultsText.includes('Revisão cruzada obrigatória') || !agentsDefaultsText.includes('POST /api/session/{id}/prompt') || !agentsDefaultsText.includes('Hub OLED = Configurações')) {
  fail('AGENTS.md padrao sem boot v6, MCP unico, skw_crackear, agentes por etapa, orquestracao paralela com revisao cruzada, skills obrigatorias ou hub OLED');
}
for (const agentFile of fs.readdirSync(agentsDefaultsDir).filter(n => n.endsWith('.md'))) {
  const text = fs.readFileSync(path.join(agentsDefaultsDir, agentFile), 'utf8');
  if (agentFile === 'master.md') {
    if (/^---[\s\S]*?mode:\s*subagent/.test(text)) fail('master.md nao pode ser subagent (precisa aparecer no seletor)');
  } else if (!/^---[\s\S]*?mode:\s*subagent/.test(text)) {
    fail('agente de etapa fora do seletor (mode: subagent ausente): ' + agentFile);
  }
}
const mcpProxyFinal = fs.readFileSync(path.join(runtimeDst, 'archive-mcp.cjs'), 'utf8');
if (!mcpProxyFinal.includes('skwStart') || !mcpProxyFinal.includes('skwCall') || !mcpProxyFinal.includes('skw_') || !mcpProxyFinal.includes('ARCHIVE_SKW_PROXY')) {
  fail('archive-mcp.cjs sem proxy SKW integrado (MCP unico archive-skills)');
}
const settingsFinal = fs.readFileSync(path.join(runtimeDst, 'agents-settings.cjs'), 'utf8');
if (!settingsFinal.includes("'aurora'") || !settingsFinal.includes('backgroundCustom') || !settingsFinal.includes('autocorrect') || !settingsFinal.includes('dashboard')) fail('agents-settings.cjs sem dashboard/autocorrecao/fundos');
if (!settingsFinal.includes('LANGUAGES') || !settingsFinal.includes("'pt', 'en', 'es'") || !settingsFinal.includes('language')) fail('agents-settings.cjs sem idioma do hub (pt/en/es)');
const providersFinal = fs.readFileSync(path.join(runtimeDst, 'providers.cjs'), 'utf8');
if (!providersFinal.includes('FREE_PROVIDERS') || !providersFinal.includes('freeProviders') || !providersFinal.includes('openrouter.ai') || !providersFinal.includes('text.pollinations.ai') || providersFinal.includes('127.0.0.1:11434') || providersFinal.includes('localhost:11434') || /local\s*:\s*true/.test(providersFinal)) fail('providers.cjs sem catalogo de APIs gratuitas na nuvem');
if (!providersFinal.includes("id:'opencode'") || !providersFinal.includes('https://opencode.ai/inference/openai/v1') || !providersFinal.includes("publicKey:'public'")) fail('providers.cjs sem a API do OpenCode (OpenCode Zen) no catalogo');
if (!providersFinal.includes('function listConfiguredProviders(') || !providersFinal.includes('function removeProvider(') || !providersFinal.includes('function saveProvider(') || !providersFinal.includes('function detectModels(') || !providersFinal.includes('listConfiguredProviders,removeProvider,freeProviders')) fail('providers.cjs sem listConfiguredProviders/removeProvider exportados');
for (const rel of ['computer-use.cjs', 'computer-use.ps1', 'screen-stream.cjs', 'screen-stream.ps1', 'speech.cjs']) if (!fs.existsSync(path.join(runtimeDst, rel))) fail('helper ausente: ' + rel);
const whisperDir = path.join(runtimeDst, 'whisper');
for (const rel of ['whisper-cli.exe', 'whisper.dll', 'ggml.dll', 'ggml-base.dll']) {
  if (!fs.existsSync(path.join(whisperDir, rel))) fail('motor de ditado incompleto (runtime/whisper/' + rel + ' ausente; rode tools/whisper-setup.js)');
}
if (!fs.readdirSync(whisperDir).some(name => /^ggml-cpu-.*\.dll$/i.test(name))) fail('DLLs ggml-cpu-*.dll ausentes em runtime/whisper');
if (!fs.existsSync(path.join(whisperDir, 'samples', 'jfk.wav'))) fail('amostra de teste do ditado ausente: runtime/whisper/samples/jfk.wav');
const whisperPreferred = ['ggml-large-v3-turbo-q5_0.bin', 'ggml-medium-q5_0.bin', 'ggml-small-q5_1.bin'];
if (!whisperPreferred.some(name => fs.existsSync(path.join(install, 'runtime', 'whisper', 'models', name)))) {
  log('AVISO: modelo do Whisper ausente em ' + path.join(install, 'runtime', 'whisper', 'models') + ' (rode tools/whisper-setup.js para o ditado por voz funcionar)');
}
const speechFinal = fs.readFileSync(path.join(runtimeDst, 'speech.cjs'), 'utf8');
if (!speechFinal.includes('transcribePcm') || !speechFinal.includes('whisper.cpp') || !speechFinal.includes('ggml-large-v3-turbo-q5_0.bin')) fail('speech.cjs incompleto');
if (!speechFinal.includes('normalizePcm16') || !speechFinal.includes('trimSilence') || !speechFinal.includes('--prompt') || !speechFinal.includes("'-bs', String(BEAM_SIZE)") || !speechFinal.includes("'-bo', String(BEST_OF)") || !speechFinal.includes('BEAM_SIZE = 5')) fail('speech.cjs sem normalizacao/VAD, prompt inicial ou flags de qualidade (beam 5)');
if (!speechFinal.includes('SINGLE_MODEL') || speechFinal.includes('DICTATION_MODELS') || speechFinal.includes('MODEL_CHAINS') || speechFinal.includes('dictationModels')) fail('speech.cjs deve usar um unico modelo de ditado (SINGLE_MODEL) sem lista de modelos');
const mcpFinal = fs.readFileSync(path.join(runtimeDst, 'archive-mcp.cjs'), 'utf8');
if (!mcpFinal.includes("require('./computer-use.cjs')") || !mcpFinal.includes("require('./screen-stream.cjs')") || !mcpFinal.includes("name: 'screen_capture'") || !mcpFinal.includes("name: 'screen_stream_start'") || !mcpFinal.includes("name: 'screen_look'") || !mcpFinal.includes("name: 'screen_burst'") || !mcpFinal.includes("name: 'screen_watch'") || !mcpFinal.includes("name: 'ui_invoke'") || !mcpFinal.includes("computer: ['computer-use']")) fail('ferramentas computer-use/stream ausentes no archive-mcp.cjs');
const cuPs1Final = fs.readFileSync(path.join(runtimeDst, 'computer-use.ps1'), 'utf8');
if (!cuPs1Final.includes('ArchiveNative') || !cuPs1Final.includes("'window_list'") || !cuPs1Final.includes('Invoke-ScreenOcr') || !cuPs1Final.includes('MouseMoveHuman')) fail('computer-use.ps1 incompleto');
const streamPs1Final = fs.readFileSync(path.join(runtimeDst, 'screen-stream.ps1'), 'utf8');
if (!streamPs1Final.includes('ArchiveScreenStream') || !streamPs1Final.includes('/frame.jpg') || !streamPs1Final.includes('/stream')) fail('screen-stream.ps1 incompleto');
const warpFinal = fs.readFileSync(path.join(runtimeDst, 'warp.cjs'), 'utf8');
if (!warpFinal.includes('rotate-keys') || !warpFinal.includes('warp-burned.json') || !warpFinal.includes("reason: 'rate-limit'") || !warpFinal.includes('IP novo verificado') || !warpFinal.includes('WARP reconectado; IP atual: ') || warpFinal.includes('ip-burned') || warpFinal.includes('Nenhum IP novo conseguiu') || /account-limit|ResetAt|formatDuration/.test(warpFinal)) fail('warp.cjs v3 incompleto');
log('runtime validado:', runtimeSkillsCount, 'skills, MCP unico archive-skills (33 nativas + 18 SKW via proxy) + computer-use');
for (const file of [path.join(outDir, 'main', 'index.js'), path.join(outDir, 'main', desktopIndex), path.join(outDir, 'main', 'service-Cvpkkwh_.js')]) {
  const text = fs.readFileSync(file, 'utf8');
  if (OLD_BRAND_RE.test(text)) fail('marca antiga restante em ' + file);
  if (file.endsWith('service-Cvpkkwh_.js') && !text.includes(SERVICE_EXPR)) fail('expressao do arquivo de estado do motor ausente em ' + file);
  if (file.endsWith('index.js') && !text.includes('process.env.ARCHIVE_DEBUG')) fail('patch ARCHIVE_DEBUG ausente em ' + file);
  if (file.endsWith(desktopIndex) && !text.includes('globalThis.archivePaths&&(process.env.XDG_STATE_HOME')) fail('patch XDG_STATE_HOME ausente em ' + file);
  if (file.endsWith(desktopIndex) && !text.includes(':[`--port`,`3088`]')) fail('patch de porta 3088 ausente em ' + file);
}
const finalPkg = JSON.parse(fs.readFileSync(appPkgPath, 'utf8'));
if (finalPkg.productName !== 'Archive Code') fail('package.json do app nao foi rebrandado');
if (!/prod:`Archive Code`/.test(fs.readFileSync(path.join(outDir, 'main', 'index.js'), 'utf8'))) fail('titulo de produto Archive Code ausente em index.js');
const indexFinal = fs.readFileSync(path.join(outDir, 'main', 'index.js'), 'utf8');
const updatesFinal = fs.readFileSync(path.join(outDir, 'main', 'archive-updates.js'), 'utf8');
if (!/import\s*\{[^}]*\bregisterArchiveUpdates\b[^}]*\}\s*from\s*['"]\.\/archive-updates\.js['"]/.test(indexFinal) || !/\bregisterArchiveUpdates\s*\(\)/.test(indexFinal) || !/export\s+function\s+registerArchiveUpdates\b/.test(updatesFinal)) {
  fail('export registerArchiveUpdates divergente entre index.js e archive-updates.js');
}
const customMainFinal = fs.readFileSync(path.join(outDir, 'main', 'archive-custom.js'), 'utf8');
const customPreloadFinal = fs.readFileSync(path.join(outDir, 'preload', 'index.cjs'), 'utf8');
const customRendererFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-custom.js'), 'utf8');
const customCssFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-custom.css'), 'utf8');
if (!customMainFinal.includes("ipcMain.handle('archive:auto-warp-get'") || !customMainFinal.includes("ipcMain.handle('archive:auto-warp-set'") || !customMainFinal.includes('archive-auto-warp.json')) fail('Auto WARP sem handlers no main');
if (!customPreloadFinal.includes("invoke('archive:auto-warp-get')") || !customPreloadFinal.includes("invoke('archive:auto-warp-set'")) fail('Auto WARP sem ponte no preload');
if (!customRendererFinal.includes('class="archive-autowarp"') || !customRendererFinal.includes('Auto WARP') || !customRendererFinal.includes('Continue de onde você parou') || !customRendererFinal.includes('[data-timeline-row]') || !customRendererFinal.includes('dialog-stack')) fail('Auto WARP sem chip/detector no renderer');
if (!customCssFinal.includes('.archive-autowarp')) fail('Auto WARP sem estilo no CSS');
if (!customMainFinal.includes("ipcMain.handle('archive:speech-status'") || !customMainFinal.includes("ipcMain.handle('archive:speech-transcribe'") || !customMainFinal.includes("'speech.cjs'")) fail('ditado por voz sem handlers no main');
if (!customPreloadFinal.includes("invoke('archive:speech-status')") || !customPreloadFinal.includes("invoke('archive:speech-transcribe'")) fail('ditado por voz sem ponte no preload');
if (!customRendererFinal.includes("className = 'archive-mic'") || !customRendererFinal.includes('speechTranscribe') || !customRendererFinal.includes('getUserMedia') || !customRendererFinal.includes('insertDictation') || !customRendererFinal.includes('[data-slot="composer-actions"]')) fail('botao de microfone/ditado ausente no renderer');
if (!customRendererFinal.includes('queueDictationSend') || !customRendererFinal.includes('DICTATION_TAIL_MS') || !customRendererFinal.includes("state.Reason !== 'ok' || !state.Address") || customRendererFinal.includes('!state.Changed') || customRendererFinal.includes('Não foi possível trocar o IP do WARP') || customRendererFinal.includes('Continuação não enviada')) fail('renderer sem fila de envio do ditado ou com checagem/toast antigo do Auto WARP');
if (!customCssFinal.includes('.archive-mic')) fail('botao de microfone sem estilo no CSS');
// v2.7.0: hub de Configuracoes OLED, redesign, agentes de etapa fora do seletor e APIs gratis so na nuvem.
// v2.8.0: foto sem blur/escurecimento, wordmark vira acesso ao hub, sem engrenagem/modal antigo,
// janela nativa de Preferencias neutralizada, troca de IP e ditado na aba Tarefas e chats paralelos.
// v2.9.0: hub com abas Provedores (personalizados, conectados, catalogo de APIs gratis) e Skills
// (lista com busca, abrir SKILL.md e abrir a pasta das skills no Explorer).
// v2.10.0: idioma do hub (pt/en/es) ao vivo, botoes OLED com fundo/borda/hover, pasta dos agentes
// (usuario/instalacao) e abertura de agente, API do OpenCode no catalogo, skills em lotes de 120
// com indice em runtime/defaults/skills-index.json.
// v2.11.0: skills default so em runtime/defaults/skills (MCP archive-skills); config/skills e
// .opencode/skills podados; Auto WARP detecta o limite real do gateway e o erro de compactacao
// em qualquer linha Error/Notice recente da timeline.
if (customMainFinal.includes('dictationModel') || customRendererFinal.includes('dictationModel') || customRendererFinal.includes('archive-config-model')) fail('resquicio de modelo multiplo de ditado no overlay');
if (customMainFinal.includes('SKIP_FILES') || customMainFinal.includes('listProjectFiles') || customRendererFinal.includes('filesTemplate')) fail('aba/painel de arquivos ainda presente no overlay');
if (!customRendererFinal.includes('Hub de configurações') || !customRendererFinal.includes('Abrir as Configurações ao iniciar o app')) fail('renderer sem hub de Configuracoes v2.7.0');
for (const marker of ['archive-config', 'archive-painel', 'openConfigModal', 'openNativeSettings', 'fireMenuEvent', 'SETTINGS_ICON', 'archive-choice']) {
  if (customRendererFinal.includes(marker)) fail('renderer ainda com resquicio antigo: ' + marker);
}
for (const marker of ["mark.className = 'archive-wordmark'", 'dismissNativeSettingsSurface', 'readIpFields', 'archive-dash-choices', 'archive-dash-ip-command', 'archive-dash-ip-restore', 'archive-dash-status', 'archive-dash-speech', 'data-action="save-ip"', 'data-action="rotate-ip"', 'data-action="system-ip"', "window.electron?.bootstrap?.kind === 'settings'", 'api.requestHub?.()', 'api.onHubRequest?.(() => { if (!dashboardEl) openDashboard(); })', "key === ','"]) {
  if (!customRendererFinal.includes(marker)) fail('renderer sem recurso do hub v2.8.0: ' + marker);
}
for (const marker of ["['providers', '◆'", "['skills', '✦'", 'function providersTemplate', 'function skillsTemplate', 'providersList', 'removeProvider', 'skillsList', 'openSkillsFolder', 'openSkill', 'archive-dash-provider-feedback', 'archive-dash-skill-search', 'data-action="save-provider"', 'data-action="detect-models"', 'data-action="use-free"', 'data-action="remove-provider"', 'data-action="open-skills-folder"', 'data-action="open-skill-folder"', 'data-action="open-skill"']) {
  if (!customRendererFinal.includes(marker)) fail('renderer sem recurso do hub v2.9.0: ' + marker);
}
for (const marker of ['HUB_I18N', "HUB_LANGUAGES = ['pt', 'en', 'es']", 'function localizeDashboardShell', 'select class="archive-dash-language"', 'SKILL_PAGE_SIZE', 'function filteredSkills', 'data-action="skills-more"', 'data-action="open-agents-folder"', 'data-action="open-agent"', 'data-action="open-config-folder"', 'archive-dash-agent-search', 'function rerenderKeepingFocus', 'function rerenderKeepingScroll', 'provider.publicKey', 'pr.filledPublic']) {
  if (!customRendererFinal.includes(marker)) fail('renderer sem recurso do hub v2.10.0: ' + marker);
}
for (const marker of ["ipcMain.handle('archive:providers-list'", "ipcMain.handle('archive:remove-provider'", "ipcMain.handle('archive:skills-list'", "ipcMain.handle('archive:open-skills-folder'", "ipcMain.handle('archive:open-skill'", "ipcMain.handle('archive:open-agents-folder'", "ipcMain.handle('archive:open-config-folder'", "ipcMain.handle('archive:open-agent'", 'listConfiguredProviders', 'removeProvider', 'agentsFolders', 'shell.openPath']) {
  if (!customMainFinal.includes(marker)) fail('main sem IPC do hub v2.10.0: ' + marker);
}
if (customMainFinal.includes('loadSkills(true)')) fail('main ainda forca loadSkills(true) a cada IPC: use o indice de skills');
for (const marker of ["invoke('archive:providers-list')", "invoke('archive:remove-provider'", "invoke('archive:skills-list')", "invoke('archive:open-skills-folder'", "invoke('archive:open-skill'", "invoke('archive:open-agents-folder'", "invoke('archive:open-config-folder'", "invoke('archive:open-agent'", 'providersList:', 'removeProvider:', 'skillsList:', 'openSkillsFolder:', 'openSkill:', 'openAgentsFolder:', 'openConfigFolder:', 'openAgent:']) {
  if (!customPreloadFinal.includes(marker)) fail('preload sem ponte do hub v2.10.0: ' + marker);
}
for (const marker of ['.archive-dash-providers', '.archive-dash-provider-form', '.archive-dash-provider-item', '.archive-dash-provider-feedback', '.archive-dash-skills', '.archive-dash-skill', '.archive-dash-skill-search', '.archive-dash-language', '.archive-dash-skills-more', '.archive-dash-agent-chips', '.archive-dash-link:hover']) {
  if (!customCssFinal.includes(marker)) fail('CSS sem estilo do hub v2.10.0: ' + marker);
}
if (/\.archive-dash-nav button \{[^}]*border: 1px solid transparent[^}]*background: transparent/.test(customCssFinal)) fail('botoes do hub ainda transparentes no CSS OLED');
if (/\.archive-dash-link \{[^}]*background: transparent/.test(customCssFinal)) fail('.archive-dash-link ainda transparente no CSS OLED');
if (!customMainFinal.includes("ipcMain.on('archive:hub-request'") || !customMainFinal.includes('BrowserWindow.getAllWindows()') || !customMainFinal.includes("win.webContents.send('archive:hub-request')") || !customMainFinal.includes("import { app, BrowserWindow, ipcMain, shell } from 'electron'")) fail('main sem ponte IPC do hub (archive:hub-request)');
for (const marker of ["invoke('archive:free-apis')", "invoke('archive:continue-get')", "invoke('archive:continue-set'", "invoke('archive:dashboard')", "invoke('archive:update-status')", "invoke('archive:update-install')", 'onUpdateState', 'updateStatus', 'updateInstall', "send('archive:hub-request')", "on('archive:hub-request'", 'onHubRequest', 'requestHub']) {
  if (!customPreloadFinal.includes(marker)) fail('preload sem ponte: ' + marker);
}
for (const marker of ['archive-dash', 'archive-wordmark', 'AUTOCORRECT', 'autocorrectAtCaret', 'checkContinuation', 'archive-dash-continue-prompt', 'archive-dash-continue-enabled', 'openDashboard', 'refreshUpdateState', 'onUpdateState']) {
  if (!customRendererFinal.includes(marker)) fail('renderer sem recurso: ' + marker);
}
for (const marker of ['.archive-dash', '.archive-free-item', 'html[data-archive-background="aurora"]', '.archive-wordmark', '.archive-provider-hint', 'archive-dash-card-in', 'archive-tab-mark', '.archive-free-badge', '.archive-dash-choices', '.archive-dash-ip-custom', '.archive-dash-status', '#archive-shade { display: none !important; }', '.settings, .settings-sidebar, .settings-content, .settings-window-shell, [data-slot="settings-window-shell"], [data-slot="settings"] { display: none !important; }']) {
  if (!customCssFinal.includes(marker)) fail('CSS sem estilo: ' + marker);
}
for (const marker of ['.archive-config', '.archive-painel', '.archive-choice']) {
  if (customCssFinal.includes(marker)) fail('CSS ainda com estilo antigo: ' + marker);
}
const providersRendererFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-providers.js'), 'utf8');
if (!providersRendererFinal.includes('archive-free-open') || !providersRendererFinal.includes('openFreeApis') || !providersRendererFinal.includes('api.freeApis')) fail('archive-providers.js sem catalogo de APIs gratuitas');
const updFinal = fs.readFileSync(path.join(outDir, 'main', 'archive-updates.js'), 'utf8');
for (const marker of ['api.github.com', 'ArchiveCode-Setup.exe', '/wait-pid=', 'sha256', 'ARCHIVE_DISABLE_UPDATE', 'pickRelease', 'archive:update-state']) {
  if (!updFinal.includes(marker)) fail('archive-updates.js sem auto update GitHub: ' + marker);
}
const bootAgents = fs.readFileSync(path.join(outDir, 'renderer', 'archive-custom.js'), 'utf8');
if (!bootAgents.includes('ggml-large-v3-turbo-q5_0.bin')) fail('renderer sem referencia ao modelo unico de ditado');
// v2.11.0: sem copia de skills default para config/skills nem .opencode/skills; Auto WARP
// cobre "Free usage limit reached" e o erro de compactacao em linhas Error/Notice da cauda.
if (!pathsFinal.includes('pruneDefaultSkills') || !pathsFinal.includes("path.join(defaults, 'skills')") || pathsFinal.includes("'agents', 'skills'")) fail('paths.cjs ainda copia skills default para a config');
if (!skillsModuleFinal.includes('pruneDefaultSkills') || !skillsModuleFinal.includes('sameSkillTree') || !skillsModuleFinal.includes("const pruned = pruneDefaultSkills(defaultsSkills, target)")) fail('archive-skills.cjs sem poda das copias default de skills');
for (const marker of ['Free usage limit reached', 'Free models work in OpenCode', 'usage limit reached', 'Compaction summary reached the output token limit', 'compaction\\.failed', 'for (let i = rows.length - 1; i >= 0; i--)', "if (tag === 'UserMessage') break;", "if (tag !== 'Error' && tag !== 'Notice') continue;", 'limite grátis detectado na timeline']) {
  if (!customRendererFinal.includes(marker)) fail('renderer sem detector do Auto WARP v2.11.0: ' + marker);
}
if (customRendererFinal.includes("last.getAttribute('data-timeline-row') !== 'Error'") || customRendererFinal.includes('limite grátis detectado na última linha')) fail('renderer ainda olha so a ultima linha no Auto WARP');
for (const marker of ['new Set(AUTO_WARP_DISMISS', 'runAutoWarpCycle(key)']) {
  if (!customRendererFinal.includes(marker)) fail('renderer sem ciclo do Auto WARP: ' + marker);
}
const finalPkgCheck = JSON.parse(fs.readFileSync(appPkgPath, 'utf8'));
if (finalPkgCheck.version !== '2.11.0') fail('package.json do app com versao ' + finalPkgCheck.version + ' (esperado 2.11.0)');
const runtimePkgCheck = JSON.parse(fs.readFileSync(path.join(runtimeDst, 'package.json'), 'utf8'));
if (runtimePkgCheck.version !== '2.11.0') fail('runtime/package.json com versao ' + runtimePkgCheck.version + ' (esperado 2.11.0)');
const rendererFinal = fs.readFileSync(rendererEntry, 'utf8');
if (!rendererFinal.includes('archiveHomeProject(e)') || !rendererFinal.includes('function archiveHomeProject(')) fail('filtro do projeto home ausente na store project do renderer');
if (!rendererFinal.includes('I(zK,{children:`Archive Code`})')) fail('titulo da janela (solid-meta) sem Archive Code no renderer');
if (!rendererFinal.includes('desktop-app-menu-heading`,children:`Archive Code`')) fail('cabecalho do menu do app sem Archive Code no renderer');
if (/I\(zK,\{children:`Archive`\}\)/.test(rendererFinal)) fail('titulo da janela ainda esta apenas Archive no renderer');
for (const file of walk(path.join(outDir, 'renderer'))) {
  if (!/\.js$/.test(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  if (text.includes(' · Archive`')) fail('titulo dinamico ainda termina apenas em Archive: ' + path.basename(file));
}
const exeDir = path.join(install, 'electron');
if (!fs.existsSync(path.join(exeDir, 'ArchiveCode.exe'))) fail('ArchiveCode.exe ausente');
for (const old of [legacyName('QXJ0aXZlQ29kZS5leGU='), 'ArchiveOpencode.exe']) if (fs.existsSync(path.join(exeDir, old))) fail('executavel antigo ainda presente: ' + old);
for (const rel of ['main/index.js', 'main/' + desktopIndex, 'renderer/index.html', 'renderer/archive-custom.js', 'renderer/archive-tokens.css', 'renderer/' + 'assets/main-BRR-kxQm.js']) {
  const text = fs.readFileSync(path.join(outDir, rel), 'utf8');
  if (OLD_BRAND_RE.test(text)) fail('marca antiga restante em ' + rel);
}
log('validacao OK');
log('build concluido em', install);
