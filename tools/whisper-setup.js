// Instala o motor de ditado do Archive Code (whisper.cpp) e o modelo ggml no local esperado.
// Uso: <node> tools/whisper-setup.js [--install <dir>] [--model ggml-large-v3-turbo-q5_0.bin] [--force]
// - Binario + DLLs vao para <source>/runtime/whisper (o build copia para a instalacao).
// - Modelo vai para <install>/runtime/whisper/models (o build nao apaga essa pasta).
// O padrao e o large-v3-turbo q5_0 (~574 MB): melhor acuracia em pt-BR. small/medium/base ficam
// como opcoes de fallback quando o modelo maior nao estiver presente.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { spawnSync } = require('node:child_process');

const RELEASE = 'b5907';
const BIN_URL = `https://github.com/ggml-org/whisper.cpp/releases/download/${RELEASE}/whisper-bin-x64.zip`;
const MODELS = {
  'ggml-large-v3-turbo-q5_0.bin': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q5_0.bin',
  'ggml-medium-q5_0.bin': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-medium-q5_0.bin',
  'ggml-small-q5_1.bin': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin',
  'ggml-base-q5_1.bin': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin'
};
const KEEP = /^(whisper-cli\.exe|whisper\.dll|ggml\.dll|ggml-base\.dll|ggml-cpu-.*\.dll)$/i;

const project = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(name); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : null; };
const install = typeof flag('--install') === 'string' ? flag('--install') : (process.env.ARCHIVE_INSTALL || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Programs', 'ArchiveOpencode'));
const modelName = typeof flag('--model') === 'string' ? flag('--model') : 'ggml-large-v3-turbo-q5_0.bin';
const force = !!flag('--force');
const binDir = path.join(project, 'runtime', 'whisper');
const modelDir = path.join(install, 'runtime', 'whisper', 'models');

async function download(url, target, label) {
  const head = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(30000) }).catch(() => null);
  const expected = head ? Number(head.headers.get('content-length') || 0) : 0;
  if (!force && fs.existsSync(target) && (!expected || fs.statSync(target).size === expected)) {
    console.log('[whisper] ' + label + ' ja existe:', target, '(' + fs.statSync(target).size + ' bytes)');
    return target;
  }
  console.log('[whisper] baixando ' + label + (expected ? ' (' + (expected / 1048576).toFixed(1) + ' MB)' : '') + '...');
  const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(900000) });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' ao baixar ' + url);
  const part = target + '.part';
  fs.mkdirSync(path.dirname(target), { recursive: true });
  await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(part));
  fs.renameSync(part, target);
  console.log('[whisper] salvo:', target, '(' + fs.statSync(target).size + ' bytes)');
  return target;
}

(async () => {
  const cli = path.join(binDir, 'whisper-cli.exe');
  const dll = path.join(binDir, 'whisper.dll');
  if (force || !fs.existsSync(cli) || !fs.existsSync(dll)) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'archive-whisper-'));
    try {
      const zip = path.join(tmp, 'whisper-bin-x64.zip');
      await download(BIN_URL, zip, 'whisper-bin-x64.zip');
      const out = path.join(tmp, 'x');
      const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Expand-Archive -LiteralPath '${zip.replace(/'/g, "''")}' -DestinationPath '${out.replace(/'/g, "''")}' -Force`], { encoding: 'utf8' });
      if (r.status !== 0) throw new Error('Expand-Archive falhou: ' + (r.stderr || r.stdout || '').slice(0, 400));
      const release = path.join(out, 'Release');
      const src = fs.existsSync(release) ? release : out;
      fs.mkdirSync(binDir, { recursive: true });
      let copied = 0;
      for (const name of fs.readdirSync(src)) {
        if (!KEEP.test(name)) continue;
        fs.copyFileSync(path.join(src, name), path.join(binDir, name));
        copied++;
      }
      if (!fs.existsSync(cli) || !fs.existsSync(dll)) throw new Error('whisper-cli.exe/whisper.dll nao encontrados no zip');
      console.log('[whisper] binario instalado em', binDir, '(' + copied + ' arquivos)');
    } finally {
      try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
    }
  } else {
    console.log('[whisper] binario ja existe:', binDir);
  }

  const url = MODELS[modelName];
  if (!url) throw new Error('Modelo desconhecido: ' + modelName + ' (opcoes: ' + Object.keys(MODELS).join(', ') + ')');
  const modelPath = path.join(modelDir, modelName);
  const existing = fs.existsSync(modelPath) ? fs.statSync(modelPath).size : 0;
  const head = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(30000) }).catch(() => null);
  const expected = head ? Number(head.headers.get('content-length') || 0) : 0;
  if (!force && existing && (!expected || existing === expected)) {
    console.log('[whisper] modelo ja existe:', modelPath, '(' + existing + ' bytes)');
  } else {
    await download(url, modelPath, modelName);
  }
  const total = fs.readdirSync(binDir).reduce((sum, name) => sum + fs.statSync(path.join(binDir, name)).size, 0);
  console.log('[whisper] pronto: binario=' + (total / 1048576).toFixed(1) + ' MB, modelo=' + (fs.statSync(modelPath).size / 1048576).toFixed(1) + ' MB');
})().catch(error => { console.error('[whisper] ERRO:', error.message); process.exit(1); });
