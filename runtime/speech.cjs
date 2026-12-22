// Ditado por voz do Archive Code: recebe PCM 16-bit mono (renderer -> IPC),
// corta silêncio, normaliza pela energia da fala, grava um WAV temporário e transcreve
// com whisper.cpp local (runtime/whisper). Nada sai para a internet.
// Qualidade: modelo grande por padrão (large-v3-turbo) com fallback pelos modelos presentes,
// busca em feixe (5 candidatos), suppress de tokens não-fala e prompt inicial em pt-BR.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { resolvePaths } = require('./paths.cjs');

const TARGET_RATE = 16000;
const MIN_SECONDS = 0.1;
const MAX_SECONDS = 300;
const MAX_BASE64 = 16 * 1024 * 1024;
const DEFAULT_MODEL = 'ggml-large-v3-turbo-q5_0.bin';
// Preferência de modelo quando o padrão não está presente: maior acurácia primeiro.
const MODEL_PREFERENCE = [DEFAULT_MODEL, 'ggml-medium-q5_0.bin', 'ggml-small-q5_1.bin', 'ggml-base-q5_1.bin'];
const BEAM_SIZE = 5;
const BEST_OF = 5;
const TARGET_RMS = 0.1;
const MAX_NORMALIZE_GAIN = 12;
const PEAK_CAP = 0.97;
const PROMPT_PT = 'Ditado em português do Brasil. Termos técnicos: Archive Code, OpenCode, Cloudflare WARP, prompt, chat, GitHub, Linux, Windows, terminal, arquivo, pasta, build, teste.';
const PROMPT_EN = 'Dictation in English. Technical terms: Archive Code, OpenCode, Cloudflare WARP, prompt, chat, GitHub, Linux, Windows, terminal, file, folder, build, test.';
const MODEL_DIRS = ['models'];
const HINT = 'Rode tools/whisper-setup.js com o node do runtime para baixar o binário e o modelo, ou copie ' + DEFAULT_MODEL + ' para a pasta models indicada.';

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

function binaryNames() {
  return process.platform === 'win32'
    ? ['whisper-cli.exe', 'whisper-cli']
    : ['whisper-cli', 'whisper-cli.exe'];
}

function resolveSpeech(options = {}) {
  const paths = options.paths || resolvePaths();
  const base = path.join(paths.install, 'runtime', 'whisper');
  const binaryCandidates = [
    process.env.ARCHIVE_WHISPER_BIN || '',
    ...binaryNames().map(name => path.join(base, name))
  ].filter(Boolean);
  const binary = binaryCandidates.find(file => fs.existsSync(file)) || binaryCandidates[1];
  const modelDirs = [
    process.env.ARCHIVE_WHISPER_DIR || '',
    path.join(base, 'models'),
    path.join(paths.profile, 'whisper'),
    path.join(paths.config, 'whisper')
  ].filter(Boolean);
  const models = [];
  for (const dir of modelDirs) {
    for (const file of listModels(dir)) if (!models.includes(file)) models.push(file);
  }
  const wanted = options.model || process.env.ARCHIVE_WHISPER_MODEL || '';
  const usable = file => { try { return fs.existsSync(file) && fs.statSync(file).size > 1024 * 1024; } catch { return false; } };
  let model = '';
  if (wanted && usable(wanted)) model = wanted;
  if (!model) {
    for (const name of MODEL_PREFERENCE) {
      for (const dir of modelDirs) {
        const preferred = path.join(dir, name);
        if (usable(preferred)) { model = preferred; break; }
      }
      if (model) break;
    }
  }
  if (!model) {
    const rank = file => {
      const name = path.basename(file).toLowerCase();
      if (/large-v3-turbo/.test(name)) return 0;
      if (/large/.test(name)) return 1;
      if (/medium/.test(name)) return 2;
      if (/small/.test(name)) return 3;
      if (/base/.test(name)) return 4;
      return 5;
    };
    model = [...models].sort((a, b) => rank(a) - rank(b))[0] || '';
  }
  return {
    paths,
    base,
    binary,
    binaryExists: !!binary && fs.existsSync(binary),
    model: model || '',
    modelExists: !!model && usable(model),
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
    beamSize: BEAM_SIZE,
    bestOf: BEST_OF,
    defaultModel: DEFAULT_MODEL,
    local: true
  };
}

function clampInt16(value) {
  const rounded = Math.round(value);
  return rounded > 32767 ? 32767 : rounded < -32768 ? -32768 : rounded;
}

function floatToInt16(sample) {
  const s = Math.max(-1, Math.min(1, sample));
  return s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
}

function asSamples(input) {
  return new Int16Array(input.buffer, input.byteOffset, Math.floor(input.byteLength / 2));
}

// Converte PCM 16-bit mono (qualquer taxa entre 8k e 48k) para 16 kHz 16-bit mono.
// Redução usa média com peso triangular na largura de um período de saída (filtro antialias);
// aumento usa interpolação linear.
function resamplePcm16(input, fromRate, toRate = TARGET_RATE) {
  const src = asSamples(input);
  if (fromRate === toRate) return Buffer.from(src.buffer, src.byteOffset, src.byteLength);
  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.floor(src.length / ratio));
  const out = new Int16Array(outLength);
  if (ratio > 1) {
    const half = ratio / 2;
    for (let i = 0; i < outLength; i++) {
      const center = i * ratio;
      const start = Math.max(0, Math.floor(center - half));
      const end = Math.min(src.length - 1, Math.ceil(center + half));
      let sum = 0;
      let weight = 0;
      for (let j = start; j <= end; j++) {
        const w = 1 - Math.abs(j - center) / (half + 1);
        if (w <= 0) continue;
        sum += src[j] * w;
        weight += w;
      }
      out[i] = clampInt16(weight ? sum / weight : 0);
    }
  } else {
    for (let i = 0; i < outLength; i++) {
      const pos = i * ratio;
      const i0 = Math.floor(pos);
      const i1 = Math.min(src.length - 1, i0 + 1);
      const frac = pos - i0;
      out[i] = clampInt16((src[i0] || 0) * (1 - frac) + (src[i1] || 0) * frac);
    }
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
  const samples = asSamples(pcm16);
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const value = Math.abs(samples[i]);
    if (value > peak) peak = value;
  }
  return peak / 0x8000;
}

// RMS por quadro de 20 ms (valores normalizados em 0..1).
function frameRms(samples, sampleRate) {
  const frame = Math.max(1, Math.round(sampleRate * 0.02));
  const rms = [];
  for (let start = 0; start < samples.length; start += frame) {
    const end = Math.min(samples.length, start + frame);
    let sum = 0;
    for (let i = start; i < end; i++) {
      const v = samples[i] / 32768;
      sum += v * v;
    }
    rms.push(Math.sqrt(sum / Math.max(1, end - start)));
  }
  return { frame, rms };
}

function speechThreshold(rmsValues) {
  const sorted = [...rmsValues].sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.2)] || 0;
  return Math.max(0.004, Math.min(0.04, floor * 3 + 0.002));
}

// VAD de energia: acha o primeiro e o último quadro com fala acima do ruído de fundo,
// mantém 150 ms de folga dos dois lados e devolve o trecho cortado + a duração da fala.
function trimSilence(input, sampleRate = TARGET_RATE, options = {}) {
  const samples = asSamples(input);
  const copy = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  if (!samples.length) return { pcm: copy, speechMs: 0, trimmedMs: 0, silent: true };
  const { frame, rms } = frameRms(samples, sampleRate);
  const threshold = speechThreshold(rms);
  const voiced = [];
  for (let i = 0; i < rms.length; i++) if (rms[i] >= threshold) voiced.push(i);
  if (!voiced.length) return { pcm: copy, speechMs: 0, trimmedMs: 0, silent: true };
  const padFrames = Math.max(1, Math.round((options.padMs ?? 150) / 20));
  const first = Math.max(0, voiced[0] - padFrames);
  const last = Math.min(rms.length - 1, voiced[voiced.length - 1] + padFrames);
  const startSample = first * frame;
  const endSample = Math.min(samples.length, (last + 1) * frame);
  const speechMs = Math.round((voiced.length * frame / sampleRate) * 1000);
  const trimmedMs = Math.round(((endSample - startSample) / sampleRate) * 1000);
  const pcm = Buffer.from(samples.buffer, samples.byteOffset + startSample * 2, (endSample - startSample) * 2);
  const minSpeechMs = options.minSpeechMs ?? 120;
  return { pcm: Buffer.from(pcm), speechMs, trimmedMs, silent: speechMs < minSpeechMs };
}

// Normaliza pela energia da fala (RMS dos quadros ativos) em vez do pico: um estalo não
// domina o ganho e o ruído de fundo não é amplificado. Ganho limitado a MAX_NORMALIZE_GAIN;
// o pico final fica limitado a PEAK_CAP para não clipar. Silêncio fica intacto.
function normalizePcm16(input, options = {}) {
  const samples = asSamples(input);
  if (!samples.length) return Buffer.alloc(0);
  const sampleRate = options.sampleRate || TARGET_RATE;
  const targetRms = options.targetRms ?? TARGET_RMS;
  const maxGain = options.maxGain ?? MAX_NORMALIZE_GAIN;
  const peakCap = options.peakCap ?? PEAK_CAP;
  const { rms } = frameRms(samples, sampleRate);
  const threshold = speechThreshold(rms);
  let active = rms.filter(value => value >= threshold);
  if (!active.length) active = rms;
  const activeRms = Math.sqrt(active.reduce((sum, value) => sum + value * value, 0) / Math.max(1, active.length));
  if (!activeRms) return Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const value = Math.abs(samples[i]);
    if (value > peak) peak = value;
  }
  let gain = Math.min(maxGain, targetRms / activeRms);
  if (gain < 1) gain = 1;
  if (peak > 0 && peak * gain > peakCap * 0x8000) gain = Math.min(gain, (peakCap * 0x8000) / peak);
  if (gain <= 1.001) return Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) out[i] = clampInt16(samples[i] * gain);
  return Buffer.from(out.buffer, out.byteOffset, out.byteLength);
}

function promptForLanguage(language) {
  const lang = String(language || 'pt').toLowerCase();
  if (lang === 'pt' || lang.startsWith('pt-')) return PROMPT_PT;
  if (lang === 'en' || lang.startsWith('en-')) return PROMPT_EN;
  return '';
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

function whisperArgs(info, wavFile, outBase, options = {}) {
  const language = String(options.language || info.language || 'pt').toLowerCase().replace(/[^a-z-]/g, '') || 'pt';
  const threads = Math.max(1, Math.min(16, Number(options.threads) || info.threads));
  const args = [
    '-m', info.model, '-f', wavFile, '-l', language, '-t', String(threads),
    '-bs', String(BEAM_SIZE), '-bo', String(BEST_OF), '-sns', '-np', '-nt', '-otxt', '-of', outBase
  ];
  const prompt = options.prompt === false || options.prompt === null
    ? ''
    : String(options.prompt ?? promptForLanguage(language)).trim();
  if (prompt) args.push('--prompt', prompt.slice(0, 800));
  return { args, language, threads };
}

function runWhisper(info, wavFile, outBase, options = {}) {
  return new Promise((resolve, reject) => {
    const { args, language } = whisperArgs(info, wavFile, outBase, options);
    const timeoutMs = Math.max(5000, Math.min(600000, Number(options.timeoutMs) || 180000));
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
  const language = request.language || 'pt';
  if (seconds < MIN_SECONDS) return { ok: true, text: '', silent: true, tooShort: true, ms: Date.now() - started, language, engine: 'whisper.cpp' };
  if (seconds > MAX_SECONDS) return { ok: false, code: 'AUDIO_TOO_LONG', error: 'Gravação longa demais (máximo de 5 minutos).' };
  if (peakOf(pcm) < 0.002) return { ok: true, text: '', silent: true, ms: Date.now() - started, seconds, language, engine: 'whisper.cpp' };

  const info = resolveSpeech({ ...options, ...(request.model ? { model: request.model } : {}) });
  if (!info.binaryExists) return { ok: false, code: 'NO_BINARY', error: 'Binário do whisper.cpp ausente em ' + info.binary + '. ' + HINT };
  if (!info.modelExists) return { ok: false, code: 'NO_MODEL', error: 'Modelo do whisper.cpp ausente em ' + path.join(info.base, 'models', DEFAULT_MODEL) + '. ' + HINT };

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'archive-speech-'));
  try {
    const resampled = resamplePcm16(pcm, rate, TARGET_RATE);
    const trimmed = trimSilence(resampled, TARGET_RATE);
    if (trimmed.silent) {
      return {
        ok: true, text: '', silent: true, ms: Date.now() - started, seconds,
        speechMs: trimmed.speechMs, language, engine: 'whisper.cpp', model: path.basename(info.model), local: true
      };
    }
    const wavFile = path.join(dir, 'input.wav');
    fs.writeFileSync(wavFile, buildWav(normalizePcm16(trimmed.pcm)));
    const result = await runWhisper(info, wavFile, path.join(dir, 'out'), { ...request, language });
    return {
      ok: true,
      text: result.text,
      language: result.language,
      ms: Date.now() - started,
      audioMs: Math.round((trimmed.trimmedMs / 1000) * 1000),
      speechMs: trimmed.speechMs,
      seconds: trimmed.trimmedMs / 1000,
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
  MODEL_PREFERENCE,
  BEAM_SIZE,
  BEST_OF,
  PROMPT_PT,
  PROMPT_EN,
  resolveSpeech,
  status,
  resamplePcm16,
  normalizePcm16,
  trimSilence,
  promptForLanguage,
  whisperArgs,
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
