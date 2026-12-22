// Ditado por voz do Archive Code: recebe PCM 16-bit mono (renderer -> IPC),
// grava um WAV temporário e transcreve com whisper.cpp local (runtime/whisper).
// Nada sai para a internet: o áudio e o texto ficam na máquina. A decodificação usa
// modo rápido (greedy, 1 beam / best-of 1) e o PCM é normalizado antes de virar WAV.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { resolvePaths } = require('./paths.cjs');

const TARGET_RATE = 16000;
const MIN_SECONDS = 0.1;
const MAX_SECONDS = 300;
const MAX_BASE64 = 16 * 1024 * 1024;
const DEFAULT_MODEL = 'ggml-small-q5_1.bin';
const PEAK_TARGET = 0.92;
const MAX_NORMALIZE_GAIN = 8;
const MODEL_DIRS = ['models'];
const HINT = 'Rode tools\\whisper-setup.js com o node do runtime para baixar o binário e o modelo, ou copie ggml-small-q5_1.bin para a pasta models indicada.';

function defaultThreads() {
  const cpus = typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length;
  return Math.min(8, Math.max(1, cpus || 4));
}

function listModels(dir) {
  try {
    return fs.readdirSync(dir)
      .filter(name => /^ggml-.*\.bin$/i.test(name))
      .map(name => path.join(dir, name))
      .filter(file => { try { return fs.statSync(file).size > 1024 * 1024; } catch { return false; } });
  } catch {
    return [];
  }
}

function resolveSpeech(options = {}) {
  const paths = options.paths || resolvePaths();
  const base = path.join(paths.install, 'runtime', 'whisper');
  const binaryCandidates = [
    process.env.ARCHIVE_WHISPER_BIN || '',
    path.join(base, 'whisper-cli.exe')
  ].filter(Boolean);
  const binary = binaryCandidates.find(file => fs.existsSync(file)) || binaryCandidates[binaryCandidates.length - 1];
  const modelDirs = [
    process.env.ARCHIVE_WHISPER_DIR || '',
    path.join(base, 'models'),
    path.join(paths.profile, 'whisper'),
    path.join(paths.config, 'whisper')
  ].filter(Boolean);
  const wanted = options.model || process.env.ARCHIVE_WHISPER_MODEL || '';
  const models = [];
  for (const dir of modelDirs) {
    for (const file of listModels(dir)) if (!models.includes(file)) models.push(file);
  }
  let model = '';
  if (wanted) model = fs.existsSync(wanted) ? wanted : '';
  if (!model) {
    for (const dir of modelDirs) {
      const preferred = path.join(dir, DEFAULT_MODEL);
      if (fs.existsSync(preferred) && fs.statSync(preferred).size > 1024 * 1024) { model = preferred; break; }
    }
  }
  if (!model) {
    model = models.find(file => path.basename(file) === DEFAULT_MODEL)
      || models.find(file => /small/i.test(path.basename(file)))
      || models[0]
      || '';
  }
  return {
    paths,
    base,
    binary,
    binaryExists: !!binary && fs.existsSync(binary),
    model: model || '',
    modelExists: !!model && fs.existsSync(model),
    models,
    modelDirs,
    threads: defaultThreads(),
    language: 'pt'
  };
}

function status(options = {}) {
  const info = resolveSpeech(options);
  return {
    engine: 'whisper.cpp',
    available: info.binaryExists && info.modelExists,
    binary: info.binary,
    binaryExists: info.binaryExists,
    model: info.model || null,
    modelExists: info.modelExists,
    models: info.models,
    modelDirs: info.modelDirs,
    threads: info.threads,
    language: info.language,
    local: true
  };
}

function floatToInt16(sample) {
  const s = Math.max(-1, Math.min(1, sample));
  return s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
}

// Converte PCM 16-bit mono (qualquer taxa entre 8k e 48k) para 16 kHz 16-bit mono.
function resamplePcm16(input, fromRate, toRate = TARGET_RATE) {
  const src = new Int16Array(input.buffer, input.byteOffset, Math.floor(input.byteLength / 2));
  if (fromRate === toRate) return Buffer.from(src.buffer, src.byteOffset, src.byteLength);
  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.floor(src.length / ratio));
  const out = new Int16Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio;
    const i0 = Math.floor(pos);
    const i1 = Math.min(src.length - 1, i0 + 1);
    const frac = pos - i0;
    const value = (src[i0] || 0) * (1 - frac) + (src[i1] || 0) * frac;
    out[i] = floatToInt16(value / 0x8000);
  }
  return Buffer.from(out.buffer, out.byteOffset, out.byteLength);
}

function wavHeader(dataBytes, sampleRate = TARGET_RATE) {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + dataBytes, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(dataBytes, 40);
  return header;
}

function buildWav(pcm16) {
  return Buffer.concat([wavHeader(pcm16.length, TARGET_RATE), pcm16]);
}

function peakOf(pcm16) {
  const samples = new Int16Array(pcm16.buffer, pcm16.byteOffset, Math.floor(pcm16.byteLength / 2));
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const value = Math.abs(samples[i]);
    if (value > peak) peak = value;
  }
  return peak / 0x8000;
}

// Normaliza o pico do PCM para ~0.92 com ganho limitado a 8x; silêncio fica intacto.
function normalizePcm16(input, targetPeak = PEAK_TARGET, maxGain = MAX_NORMALIZE_GAIN) {
  const count = Math.floor(input.byteLength / 2);
  const samples = new Int16Array(input.buffer, input.byteOffset, count);
  let peak = 0;
  for (let i = 0; i < count; i++) {
    const value = Math.abs(samples[i]);
    if (value > peak) peak = value;
  }
  if (!peak) return Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  const gain = Math.min(maxGain, (targetPeak * 0x8000) / peak);
  if (gain <= 1.01) return Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  const out = new Int16Array(count);
  for (let i = 0; i < count; i++) {
    const scaled = Math.round(samples[i] * gain);
    out[i] = scaled > 32767 ? 32767 : scaled < -32768 ? -32768 : scaled;
  }
  return Buffer.from(out.buffer, out.byteOffset, out.byteLength);
}

const NOISE_TAGS = /\[(?:blank_audio|silence|silêncio|silencio|music|música|musica|applause|aplausos|laughter|risos|inaudible|inaudível|inaudivel|noise|ruído|ruido|sound|som)[^\]]*\]|\((?:blank_audio|silence|silêncio|silencio|music|música|musica|applause|aplausos|laughter|risos|inaudible|inaudível|inaudivel|noise|ruído|ruido|sound|som)[^)]*\)/gi;

function cleanTranscript(raw) {
  return String(raw || '')
    .replace(/\r\n?/g, '\n')
    .replace(NOISE_TAGS, ' ')
    .split('\n')
    .map(line => line.replace(/^\s*\[[^\]]*\]\s*/g, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

function runWhisper(info, wavFile, outBase, options = {}) {
  return new Promise((resolve, reject) => {
    const language = String(options.language || info.language || 'pt').toLowerCase().replace(/[^a-z-]/g, '') || 'pt';
    const threads = Math.max(1, Math.min(16, Number(options.threads) || info.threads));
    const timeoutMs = Math.max(5000, Math.min(600000, Number(options.timeoutMs) || 180000));
    const args = ['-m', info.model, '-f', wavFile, '-l', language, '-t', String(threads), '-bs', '1', '-bo', '1', '-np', '-nt', '-otxt', '-of', outBase];
    let child;
    try {
      child = spawn(info.binary, args, { windowsHide: true, cwd: path.dirname(info.binary), stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      reject(Object.assign(new Error('Falha ao iniciar o whisper-cli: ' + error.message), { code: 'WHISPER_SPAWN' }));
      return;
    }
    let stdout = '';
    let stderr = '';
    let finished = false;
    const timer = setTimeout(() => {
      if (finished) return;
      try { child.kill(); } catch {}
    }, timeoutMs);
    timer.unref?.();
    child.stdout?.on('data', chunk => { if (stdout.length < 2 * 1024 * 1024) stdout += chunk.toString('utf8'); });
    child.stderr?.on('data', chunk => { if (stderr.length < 512 * 1024) stderr += chunk.toString('utf8'); });
    child.on('error', error => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      reject(Object.assign(new Error('whisper-cli não executou: ' + error.message), { code: 'WHISPER_ENOENT' }));
    });
    child.on('close', code => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      const txtFile = outBase + '.txt';
      let text = '';
      try { if (fs.existsSync(txtFile)) text = fs.readFileSync(txtFile, 'utf8'); } catch {}
      if (!text.trim() && stdout.trim()) {
        text = stdout.split(/\r?\n/).filter(line => !/^\s*\[[\d:.\s\->]+\]/.test(line)).join(' ');
      }
      if (code !== 0 && !text.trim()) {
        const detail = (stderr || stdout || '').replace(/\s+/g, ' ').trim().slice(-300);
        reject(Object.assign(new Error('whisper-cli saiu com código ' + code + (detail ? ': ' + detail : '')), { code: 'WHISPER_EXIT' }));
        return;
      }
      resolve({ text: cleanTranscript(text), language, code: code ?? 0 });
    });
  });
}

async function transcribeWavFile(wavFile, options = {}) {
  const started = Date.now();
  const info = resolveSpeech(options);
  if (!info.binaryExists) throw Object.assign(new Error('Binário do whisper.cpp ausente em ' + info.binary + '. ' + HINT), { code: 'NO_BINARY' });
  if (!info.modelExists) throw Object.assign(new Error('Modelo do whisper.cpp ausente em ' + path.join(info.base, 'models', DEFAULT_MODEL) + '. ' + HINT), { code: 'NO_MODEL' });
  const rel = String(options.language || 'pt').toLowerCase().replace(/[^a-z-]/g, '') || 'pt';
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'archive-speech-'));
  try {
    const source = path.join(dir, 'input.wav');
    const info2 = { ...info, language: rel };
    if (path.resolve(wavFile).toLowerCase() !== path.resolve(source).toLowerCase()) fs.copyFileSync(wavFile, source);
    const result = await runWhisper(info2, source, path.join(dir, 'out'), options);
    return { ok: true, text: result.text, language: result.language, ms: Date.now() - started, engine: 'whisper.cpp', model: path.basename(info.model), local: true };
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
}

async function transcribePcm(request = {}, options = {}) {
  const started = Date.now();
  const b64 = typeof request.pcm16Base64 === 'string' ? request.pcm16Base64.trim() : '';
  if (!b64) return { ok: false, code: 'EMPTY_AUDIO', error: 'Nenhum áudio foi recebido do microfone.' };
  if (b64.length > MAX_BASE64) return { ok: false, code: 'AUDIO_TOO_LONG', error: 'Áudio longo demais (máximo de 5 minutos por ditado).' };
  let raw;
  try { raw = Buffer.from(b64, 'base64'); } catch { return { ok: false, code: 'BAD_AUDIO', error: 'Áudio inválido.' }; }
  if (raw.length < 2) return { ok: false, code: 'EMPTY_AUDIO', error: 'Nenhum áudio foi recebido do microfone.' };
  const evenLength = raw.length - (raw.length % 2);
  const pcm = raw.subarray(0, evenLength);
  const rate = Math.max(8000, Math.min(48000, Math.round(Number(request.sampleRate) || TARGET_RATE)));
  const seconds = pcm.length / 2 / rate;
  if (seconds < MIN_SECONDS) return { ok: true, text: '', silent: true, tooShort: true, ms: Date.now() - started, language: request.language || 'pt', engine: 'whisper.cpp' };
  if (seconds > MAX_SECONDS) return { ok: false, code: 'AUDIO_TOO_LONG', error: 'Gravação longa demais (máximo de 5 minutos).' };
  if (peakOf(pcm) < 0.002) return { ok: true, text: '', silent: true, ms: Date.now() - started, seconds, language: request.language || 'pt', engine: 'whisper.cpp' };

  const info = resolveSpeech({ ...options, ...(request.model ? { model: request.model } : {}) });
  if (!info.binaryExists) return { ok: false, code: 'NO_BINARY', error: 'Binário do whisper.cpp ausente em ' + info.binary + '. ' + HINT };
  if (!info.modelExists) return { ok: false, code: 'NO_MODEL', error: 'Modelo do whisper.cpp ausente em ' + path.join(info.base, 'models', DEFAULT_MODEL) + '. ' + HINT };

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'archive-speech-'));
  try {
    const resampled = resamplePcm16(pcm, rate, TARGET_RATE);
    const wavFile = path.join(dir, 'input.wav');
    fs.writeFileSync(wavFile, buildWav(normalizePcm16(resampled)));
    const result = await runWhisper(info, wavFile, path.join(dir, 'out'), { ...request, language: request.language || 'pt' });
    return {
      ok: true,
      text: result.text,
      language: result.language,
      ms: Date.now() - started,
      audioMs: Math.round(seconds * 1000),
      engine: 'whisper.cpp',
      model: path.basename(info.model),
      local: true
    };
  } catch (error) {
    return { ok: false, code: error.code || 'TRANSCRIBE_FAILED', error: error.message || String(error), ms: Date.now() - started };
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
}

module.exports = {
  TARGET_RATE,
  DEFAULT_MODEL,
  resolveSpeech,
  status,
  resamplePcm16,
  normalizePcm16,
  buildWav,
  cleanTranscript,
  peakOf,
  transcribePcm,
  transcribeWavFile
};

if (require.main === module) {
  (async () => {
    const [cmd, ...rest] = process.argv.slice(2);
    if (cmd === '--status') {
      console.log(JSON.stringify(status(), null, 2));
      return;
    }
    if (cmd === '--transcribe-wav') {
      const file = rest[0];
      if (!file) throw new Error('uso: speech.cjs --transcribe-wav <arquivo.wav> [idioma]');
      const result = await transcribeWavFile(file, { language: rest[1] || 'pt' });
      console.log(JSON.stringify(result, null, 2));
      return;
    }
    if (cmd === '--transcribe-pcm') {
      const file = rest[0];
      if (!file) throw new Error('uso: speech.cjs --transcribe-pcm <arquivo.pcm> [taxa] [idioma]');
      const result = await transcribePcm({ pcm16Base64: fs.readFileSync(file).toString('base64'), sampleRate: Number(rest[1] || 16000), language: rest[2] || 'pt' });
      console.log(JSON.stringify(result, null, 2));
      return;
    }
    console.log('uso: speech.cjs --status | --transcribe-wav <wav> [idioma] | --transcribe-pcm <pcm> [taxa] [idioma]');
  })().catch(error => { console.error(error.message); process.exitCode = 1; });
}
