// Extrator de app.asar (formato Electron/Chromium pickle) sem dependencias externas.
// Uso: node asar-extract.js <arquivo.asar> <diretorio-saida> [diretorio-app.asar.unpacked]
const fs = require('node:fs');
const path = require('node:path');

const [archivePath, outDir, unpackedDir] = process.argv.slice(2);
if (!archivePath || !outDir) {
  console.error('uso: node asar-extract.js <app.asar> <saida> [app.asar.unpacked]');
  process.exit(2);
}

const fd = fs.openSync(archivePath, 'r');
const head = Buffer.alloc(8);
fs.readSync(fd, head, 0, 8, 0);
const headerSize = head.readUInt32LE(4);
const headerBuf = Buffer.alloc(headerSize);
fs.readSync(fd, headerBuf, 0, headerSize, 8);
const jsonSize = headerBuf.readUInt32LE(4);
const header = JSON.parse(headerBuf.subarray(8, 8 + jsonSize).toString('utf8'));
const dataBase = 8 + headerSize;

let files = 0;
let bytes = 0;
let unpacked = 0;

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function walk(node, rel) {
  if (node.files) {
    ensureDir(path.join(outDir, rel));
    for (const [name, child] of Object.entries(node.files)) {
      walk(child, path.join(rel, name));
    }
    return;
  }
  const target = path.join(outDir, rel);
  ensureDir(path.dirname(target));
  if (node.unpacked) {
    unpacked++;
    if (unpackedDir) {
      const source = path.join(unpackedDir, rel);
      if (fs.existsSync(source)) {
        fs.copyFileSync(source, target);
        files++;
      } else {
        console.warn('unpacked ausente: ' + rel);
      }
    }
    return;
  }
  const size = Number(node.size);
  const offset = dataBase + Number(node.offset);
  const buf = Buffer.alloc(size);
  let read = 0;
  while (read < size) {
    const n = fs.readSync(fd, buf, read, size - read, offset + read);
    if (!n) break;
    read += n;
  }
  fs.writeFileSync(target, buf);
  files++;
  bytes += size;
}

walk(header, '');
fs.closeSync(fd);
console.log(JSON.stringify({ files, unpacked, mb: +(bytes / 1048576).toFixed(1) }, null, 2));
