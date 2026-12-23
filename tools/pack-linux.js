// Empacota o AppDir Linux em AppImage: prefixo ELF do AppImage oficial v2.5.1 +
// squashfs proprio (mksquashfs do msys2), com validacao de superblock, listing,
// modos de execucao e symlinks da raiz.
//
// Uso: <node> tools/pack-linux.js
// Variaveis: ARCHIVE_LINUX_BASE, ARCHIVE_LINUX_OUT (AppDir staging),
//   ARCHIVE_LINUX_APPIMAGE (fonte do prefixo ELF), ARCHIVE_LINUX_SQ (bin do squashfs-tools),
//   ARCHIVE_LINUX_GIT_USR (bin com msys-2.0.dll), ARCHIVE_PACK_OUT.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const project = path.resolve(__dirname, '..');
const base = process.env.ARCHIVE_LINUX_BASE || path.join(os.tmpdir(), 'opencode', 'linux-base');
const appDir = process.env.ARCHIVE_LINUX_OUT || path.join(base, 'build', 'AppDir');
const originalAppImage = process.env.ARCHIVE_LINUX_APPIMAGE || path.join(base, 'v2.5.1', 'opencode-desktop-linux-x86_64.AppImage');
const sqBinDir = process.env.ARCHIVE_LINUX_SQ || path.join(base, 'sq', 'usr', 'bin');
const outFile = process.env.ARCHIVE_PACK_OUT || path.join(project, 'dist', 'ArchiveCode-linux-x86_64.AppImage');
const workDir = path.join(path.dirname(appDir), 'pack');
const squashFile = path.join(workDir, 'ArchiveCode-linux.squashfs');
const pseudoFile = path.join(workDir, 'pseudo.txt');

const PREFIX_SIZE = 188392;
const SQUASHFS_OFFSET = 188392;
const ICON_TARGET = 'usr/share/icons/hicolor/128x128/apps/ai.archive.desktop.png';
const EXECUTABLES = [
  'AppRun',
  'archive-code',
  'chrome-sandbox',
  'chrome_crashpad_handler',
  'libffmpeg.so',
  'libvk_swiftshader.so',
  'libvulkan.so.1',
  'resources/opencode-cli',
  'runtime/node',
  'runtime/whisper/whisper-cli'
];
const REQUIRED = [
  '.DirIcon',
  'ai.archive.desktop.png',
  'ai.archive.desktop.desktop',
  'AppRun',
  'archive-code',
  'resources/app/package.json',
  'resources/app/out/main/index.js',
  'resources/app/out/main/archive-env.js',
  'resources/app/out/main/archive-custom.js',
  'resources/app/out/main/archive-updates.js',
  'resources/app/out/renderer/index.html',
  'resources/opencode-cli',
  'resources/opencode-cli.version',
  'resources/icons/icon.png',
  'runtime/node',
  'runtime/paths.cjs',
  'runtime/whisper/whisper-cli',
  'runtime/whisper/libwhisper.so.1',
  'runtime/whisper/libggml.so.1',
  'runtime/whisper/libggml-base.so.1',
  'runtime/whisper/samples/jfk.wav',
  'runtime/whisper/models/ggml-large-v3-turbo-q5_0.bin',
  'runtime/whisper/models/ggml-small-q5_1.bin',
  'usr/share/icons/hicolor/32x32/apps/ai.archive.desktop.png',
  'usr/share/icons/hicolor/64x64/apps/ai.archive.desktop.png',
  'usr/share/icons/hicolor/128x128/apps/ai.archive.desktop.png'
];
const FORBIDDEN = [
  'ai.opencode',
  'ai.opencode.png',
  'ai.opencode.desktop.desktop',
  'resources/app.asar',
  'resources/app.asar.unpacked',
  'resources/app-update.yml'
];

function log(...args) { console.log('[pack-linux]', ...args); }
function fail(message) { console.error('[pack-linux] ERRO:', message); process.exit(1); }
function exists(target) { return fs.existsSync(target); }
function posixPath(target) { return target.replaceAll('\\', '/'); }
function sha256(buffer) { return crypto.createHash('sha256').update(buffer).digest('hex'); }
function findGitUsrBin() {
  const candidates = [
    process.env.ARCHIVE_LINUX_GIT_USR,
    path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'PortableGit', 'usr', 'bin'),
    'C:\\Program Files\\Git\\usr\\bin',
    'C:\\Program Files (x86)\\Git\\usr\\bin'
  ].filter(Boolean);
  return candidates.find(dir => exists(path.join(dir, 'msys-2.0.dll')));
}

// ---------- 1. Pre-condicoes ----------
for (const [label, target] of [['AppDir staging', appDir], ['AppImage original', originalAppImage]]) {
  if (!exists(target)) fail(label + ' ausente: ' + target);
}
const mksquashfs = path.join(sqBinDir, 'mksquashfs.exe');
const unsquashfs = path.join(sqBinDir, 'unsquashfs.exe');
for (const target of [mksquashfs, unsquashfs]) if (!exists(target)) fail('ferramenta ausente: ' + target);
const gitUsrBin = findGitUsrBin();
if (!gitUsrBin) fail('msys-2.0.dll nao encontrado (defina ARCHIVE_LINUX_GIT_USR com o usr/bin do Git/PortableGit)');
const toolEnv = { ...process.env, PATH: sqBinDir + ';' + gitUsrBin + ';' + (process.env.PATH || '') };
for (const rel of ['AppRun', 'archive-code', 'resources/app/out/main/index.js']) {
  if (!exists(path.join(appDir, rel))) fail('AppDir incompleto (ausente ' + rel + '); rode tools/build-linux.js antes');
}
if (exists(path.join(appDir, 'resources', 'app.asar'))) fail('AppDir ainda contem resources/app.asar');
fs.mkdirSync(workDir, { recursive: true });
fs.mkdirSync(path.dirname(outFile), { recursive: true });

// ---------- 2. Prefixo ELF do AppImage oficial ----------
const origFd = fs.openSync(originalAppImage, 'r');
const prefix = Buffer.alloc(PREFIX_SIZE);
const magicAt = Buffer.alloc(4);
const origSize = fs.fstatSync(origFd).size;
if (origSize < PREFIX_SIZE + 4) { fs.closeSync(origFd); fail('AppImage original pequeno demais: ' + origSize); }
fs.readSync(origFd, prefix, 0, PREFIX_SIZE, 0);
fs.readSync(origFd, magicAt, 0, 4, SQUASHFS_OFFSET);
fs.closeSync(origFd);
if (!prefix.subarray(0, 4).equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46]))) fail('prefixo do AppImage original nao comeca com ELF');
if (magicAt.toString('latin1') !== 'hsqs') fail('AppImage original sem squashfs em ' + SQUASHFS_OFFSET + ': ' + magicAt.toString('hex'));
const prefixSha = sha256(prefix);
log('prefixo ELF:', PREFIX_SIZE, 'bytes, sha256', prefixSha);

// ---------- 3. Pseudo-defs (modos e symlinks da raiz) ----------
const pseudoLines = [
  '.DirIcon s 777 0 0 ' + ICON_TARGET,
  'ai.archive.desktop.png s 777 0 0 ' + ICON_TARGET
];
for (const rel of EXECUTABLES) pseudoLines.push(rel + ' m 755 0 0');
fs.writeFileSync(pseudoFile, pseudoLines.join('\n') + '\n', 'ascii');
log('pseudo-defs:', pseudoLines.length, 'entradas em', pseudoFile);

// ---------- 4. mksquashfs ----------
if (exists(squashFile)) fs.rmSync(squashFile, { force: true });
const mkArgs = [
  posixPath(appDir), posixPath(squashFile),
  '-noappend', '-comp', 'gzip', '-b', '131072',
  '-all-root', '-no-xattrs', '-no-fragments',
  '-pf', posixPath(pseudoFile),
  '-quiet', '-no-progress'
];
log('mksquashfs iniciado:', appDir);
const mk = spawnSync(mksquashfs, mkArgs, { env: toolEnv, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
if (mk.error) fail('falha ao executar mksquashfs: ' + mk.error.message);
if (mk.status !== 0) fail('mksquashfs saiu com ' + mk.status + '\nstdout: ' + (mk.stdout || '') + '\nstderr: ' + (mk.stderr || ''));
if (!exists(squashFile) || fs.statSync(squashFile).size < 1_000_000) fail('squashfs nao foi gerado corretamente: ' + squashFile);
const squashSize = fs.statSync(squashFile).size;
log('mksquashfs OK:', squashSize, 'bytes');

// ---------- 5. Concatena prefixo + squashfs ----------
const outFd = fs.openSync(outFile, 'w');
fs.writeSync(outFd, prefix, 0, prefix.length);
const readFd = fs.openSync(squashFile, 'r');
const chunk = Buffer.alloc(8 * 1024 * 1024);
let copied = 0;
try {
  while (copied < squashSize) {
    const n = fs.readSync(readFd, chunk, 0, Math.min(chunk.length, squashSize - copied), copied);
    if (n <= 0) fail('leitura curta do squashfs em ' + copied);
    let off = 0;
    while (off < n) off += fs.writeSync(outFd, chunk, off, n - off);
    copied += n;
  }
} finally {
  fs.closeSync(readFd);
  fs.closeSync(outFd);
}
const outSize = fs.statSync(outFile).size;
if (outSize !== PREFIX_SIZE + squashSize) fail('tamanho final inesperado: ' + outSize + ' (esperado ' + (PREFIX_SIZE + squashSize) + ')');
log('AppImage escrito:', outFile, outSize, 'bytes');

// ---------- 6. Validacao do arquivo final ----------
const outFd2 = fs.openSync(outFile, 'r');
const outHead = Buffer.alloc(4);
const outMagic = Buffer.alloc(4);
fs.readSync(outFd2, outHead, 0, 4, 0);
fs.readSync(outFd2, outMagic, 0, 4, SQUASHFS_OFFSET);
fs.closeSync(outFd2);
if (!outHead.equals(prefix.subarray(0, 4))) fail('AppImage final nao comeca com ELF');
if (outMagic.toString('latin1') !== 'hsqs') fail('AppImage final sem hsqs em ' + SQUASHFS_OFFSET);

function runUnsquashfs(args, label) {
  const r = spawnSync(unsquashfs, args, { env: toolEnv, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error) fail(label + ': falha ao executar unsquashfs: ' + r.error.message);
  if (r.status !== 0) fail(label + ': unsquashfs saiu com ' + r.status + '\nstdout: ' + (r.stdout || '') + '\nstderr: ' + (r.stderr || ''));
  return r.stdout || '';
}
const superOut = runUnsquashfs(['-o', String(SQUASHFS_OFFSET), '-s', outFile], 'superblock');
if (!superOut.includes('Found a valid SQUASHFS 4:0 superblock')) fail('superblock invalido no AppImage final:\n' + superOut);
if (!/Compression gzip/.test(superOut) || !/Block size 131072/.test(superOut)) fail('compressao/bloco do squashfs fora do esperado:\n' + superOut);
const listing = runUnsquashfs(['-o', String(SQUASHFS_OFFSET), '-ll', outFile], 'listing');

const entries = new Map();
for (const raw of listing.split(/\r?\n/)) {
  const line = raw.trimEnd();
  if (!line) continue;
  const m = line.match(/^(\S+)\s+(\S+)\s+(\d+)\s+\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(?::\d{2})?\s+(.*)$/);
  if (!m) fail('linha de listing nao reconhecida: ' + JSON.stringify(line));
  const [, perms, owner, sizeText, nameField] = m;
  const arrow = nameField.indexOf(' -> ');
  const rawName = arrow >= 0 ? nameField.slice(0, arrow) : nameField;
  const target = arrow >= 0 ? nameField.slice(arrow + 4) : null;
  const rel = rawName.replace(/^squashfs-root\/?/, '');
  if (!rel) continue;
  entries.set(rel, { perms, owner, size: Number(sizeText), target, line });
}
log('listing do AppImage final:', entries.size, 'entradas');

for (const rel of EXECUTABLES) {
  const e = entries.get(rel);
  if (!e) fail('executavel ausente no AppImage: ' + rel);
  if (e.perms !== '-rwxr-xr-x') fail('modo errado em ' + rel + ': ' + e.perms + ' (esperado -rwxr-xr-x)');
  if (e.owner !== '0/0') fail('owner errado em ' + rel + ': ' + e.owner);
}
for (const rel of ['.DirIcon', 'ai.archive.desktop.png']) {
  const e = entries.get(rel);
  if (!e) fail('symlink ausente no AppImage: ' + rel);
  if (!e.perms.startsWith('l')) fail(rel + ' nao e symlink: ' + e.perms);
  if (e.target !== ICON_TARGET) fail(rel + ' aponta para ' + e.target + ' (esperado ' + ICON_TARGET + ')');
}
for (const rel of REQUIRED) {
  if (!entries.has(rel)) fail('arquivo obrigatorio ausente no AppImage: ' + rel);
}
for (const rel of FORBIDDEN) {
  if (entries.has(rel)) fail('entrada proibida presente no AppImage: ' + rel);
}
for (const rel of entries.keys()) {
  if (/\.(?:exe|dll)$/i.test(rel)) fail('binario Windows dentro do AppImage: ' + rel);
  if (/(?:^|\/)app\.asar(?:$|\.)/.test(rel) || rel.endsWith('app-update.yml')) fail('sobra de app.asar/app-update.yml no AppImage: ' + rel);
}
for (const [rel, expectedSize] of [
  ['resources/opencode-cli', fs.statSync(path.join(appDir, 'resources', 'opencode-cli')).size],
  ['runtime/node', fs.statSync(path.join(appDir, 'runtime', 'node')).size],
  ['runtime/whisper/whisper-cli', fs.statSync(path.join(appDir, 'runtime', 'whisper', 'whisper-cli')).size],
  ['resources/app/out/main/index.js', fs.statSync(path.join(appDir, 'resources', 'app', 'out', 'main', 'index.js')).size],
  ['runtime/whisper/models/ggml-large-v3-turbo-q5_0.bin', fs.statSync(path.join(appDir, 'runtime', 'whisper', 'models', 'ggml-large-v3-turbo-q5_0.bin')).size],
  ['runtime/whisper/models/ggml-small-q5_1.bin', fs.statSync(path.join(appDir, 'runtime', 'whisper', 'models', 'ggml-small-q5_1.bin')).size]
]) {
  const e = entries.get(rel);
  if (e.size !== expectedSize) fail('tamanho divergente em ' + rel + ': ' + e.size + ' (esperado ' + expectedSize + ')');
}
for (const rel of ['runtime', 'runtime/whisper', 'runtime/whisper/models', 'resources/app/out/main', 'usr/share/icons/hicolor/128x128/apps']) {
  const e = entries.get(rel);
  if (!e || !e.perms.startsWith('d')) fail('diretorio ausente ou sem modo de diretorio: ' + rel);
}

// sha256 do arquivo final (streaming)
const hash = crypto.createHash('sha256');
const hfd = fs.openSync(outFile, 'r');
const hbuf = Buffer.alloc(8 * 1024 * 1024);
let readTotal = 0;
for (;;) {
  const n = fs.readSync(hfd, hbuf, 0, hbuf.length, readTotal);
  if (n <= 0) break;
  hash.update(hbuf.subarray(0, n));
  readTotal += n;
}
fs.closeSync(hfd);
if (readTotal !== outSize) fail('sha256 leu ' + readTotal + ' de ' + outSize + ' bytes');
const outSha = hash.digest('hex');
const shaFile = outFile + '.sha256';
fs.writeFileSync(shaFile, outSha + '  ' + path.basename(outFile) + '\n', 'ascii');

log('validacao OK');
log(JSON.stringify({
  appImage: outFile,
  bytes: outSize,
  sha256: outSha,
  sha256File: shaFile,
  suffixBytes: SQUASHFS_OFFSET,
  squashfsBytes: squashSize,
  prefixSha256: prefixSha,
  entries: entries.size,
  executables: EXECUTABLES.length,
  symlinks: 2,
  compression: 'gzip',
  blockSize: 131072,
  superblock: superOut.trim().split(/\r?\n/).slice(0, 2).join(' | ')
}, null, 2));
