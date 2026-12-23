// Archive Code - visao em tempo real: stream continuo de tela em processo persistente.
// Mantem um unico PowerShell (screen-stream.ps1) capturando em thread propria e servindo
// JPEG/MJPEG em 127.0.0.1; frame() le o ultimo frame ja codificado (sem spawn por acao).
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const http = require('node:http');
const { spawn } = require('node:child_process');

const PS1 = path.join(__dirname, 'screen-stream.ps1');
const DEFAULTS = { fps: 15, scale: 0.75, quality: 70, idleTimeoutSec: 900 };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

let current = null; // { child, port, info, options, stderr, ready }

function powershellExe() {
  const root = process.env.SystemRoot || process.env.windir || 'C:\\Windows';
  const full = path.join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  return fs.existsSync(full) ? full : 'powershell.exe';
}

function clamp(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
  });
}

function httpGet(port, route, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path: route, timeout: timeoutMs }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode || 0, headers: res.headers, body: Buffer.concat(chunks) }));
      res.on('error', reject);
    });
    req.on('timeout', () => { req.destroy(new Error('Tempo limite (' + timeoutMs + 'ms) no stream de tela.')); });
    req.on('error', reject);
  });
}

function parseJson(buffer) {
  try { return JSON.parse(buffer.toString('utf8')); } catch { return null; }
}

function queryString(params) {
  const parts = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(value)));
  }
  return parts.length ? '?' + parts.join('&') : '';
}

function normalizeFrameOptions(args = {}) {
  const out = {};
  if (args.scale !== undefined) out.scale = clamp(args.scale, 0.1, 1, DEFAULTS.scale);
  if (args.quality !== undefined) out.quality = Math.round(clamp(args.quality, 10, 100, DEFAULTS.quality));
  if (args.region && typeof args.region === 'object') {
    const r = args.region;
    const x = Math.round(Number(r.x) || 0);
    const y = Math.round(Number(r.y) || 0);
    const w = Math.round(Number(r.width ?? r.w) || 0);
    const h = Math.round(Number(r.height ?? r.h) || 0);
    if (w > 0 && h > 0) out.region = [x, y, w, h].join(',');
  }
  return out;
}

async function start(options = {}) {
  if (process.platform !== 'win32') {
    throw Object.assign(new Error('A visão em tempo real da tela está disponível apenas no Windows nesta build.'), { code: 'UNSUPPORTED_PLATFORM' });
  }
  if (current && current.child && current.child.exitCode === null) {
    await current.ready;
    return { running: true, reused: true, ...current.info };
  }
  if (current && current.ready) {
    try { await current.ready; } catch {}
    if (current && current.child && current.child.exitCode === null) return { running: true, reused: true, ...current.info };
  }
  if (!fs.existsSync(PS1)) throw new Error('Helper do stream ausente: ' + PS1);
  const cfg = {
    fps: clamp(options.fps, 1, 30, DEFAULTS.fps),
    scale: clamp(options.scale, 0.1, 1, DEFAULTS.scale),
    quality: Math.round(clamp(options.quality, 10, 95, DEFAULTS.quality)),
    idleTimeoutSec: Math.round(clamp(options.idleTimeoutSec, 30, 7200, DEFAULTS.idleTimeoutSec))
  };
  const port = Number.isInteger(options.port) && options.port > 0 ? options.port : await freePort();
  const argsB64 = Buffer.from(JSON.stringify({ port, ...cfg }), 'utf8').toString('base64');
  const argv = ['-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', PS1, '-ArgsB64', argsB64];
  const child = spawn(powershellExe(), argv, { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  const entry = { child, port, info: null, stderr: '', exited: false };
  current = entry;
  child.stderr.on('data', chunk => { entry.stderr = (entry.stderr + chunk.toString('utf8')).slice(-2000); });
  child.on('exit', () => { entry.exited = true; if (current === entry) current = null; });

  let settled = false;
  let stdoutBuf = '';
  let stderrSeen = '';
  entry.ready = new Promise((resolve, reject) => {
    const finish = (error, info) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) {
        try { child.kill(); } catch {}
        if (current === entry) current = null;
        reject(error);
      } else {
        entry.info = info;
        resolve(info);
      }
    };
    const timer = setTimeout(() => finish(new Error('Tempo limite ao iniciar o stream de tela. ' + (stderrSeen || entry.stderr || '').trim().slice(0, 400))), 20000);
    let outBuf = '';
    child.stdout.on('data', chunk => {
      outBuf += chunk.toString('utf8');
      let idx;
      while ((idx = outBuf.indexOf('\n')) >= 0) {
        const line = outBuf.slice(0, idx).trim();
        outBuf = outBuf.slice(idx + 1);
        if (!line.startsWith('{')) continue;
        const parsed = parseJson(Buffer.from(line, 'utf8'));
        if (!parsed) continue;
        if (parsed.ok) {
          let stderrTail = '';
          child.stderr.on('data', c => { stderrTail += c.toString('utf8'); });
          finish(null, { running: true, port, pid: child.pid, ...parsed });
        } else {
          finish(new Error(parsed.error || 'Falha ao iniciar o stream de tela.'));
        }
      }
    });
    child.stderr.on('data', chunk => { stderrSeen = (stderrSeen + chunk.toString('utf8')).slice(-2000); });
    child.on('error', error => finish(new Error('Falha ao executar o PowerShell do stream: ' + error.message)));
    child.on('exit', code => { if (!settled) finish(new Error('O processo do stream encerrou (codigo ' + code + '). ' + (stderrSeen || '').trim().slice(0, 400))); });
  });
  const info = await entry.ready;
  return { running: true, reused: false, ...info, port: entry.port };
}

async function status() {
  if (!current || !current.child || current.child.exitCode !== null) return { running: false };
  try {
    const res = await httpGet(current.port, '/status', 3000);
    const data = parseJson(res.body) || {};
    return { ...data, port: current.port, pid: current.child.pid, streamUrl: 'http://127.0.0.1:' + current.port + '/stream' };
  } catch (error) {
    return { running: false, port: current.port, error: error.message };
  }
}

async function stop() {
  const entry = current;
  if (!entry) return { running: false, stopped: false };
  try { await httpGet(entry.port, '/stop', 1200); } catch {}
  try { entry.child.stdin.end('stop\n'); } catch {}
  const deadline = Date.now() + 1500;
  while (entry.child.exitCode === null && Date.now() < deadline) await sleep(50);
  if (entry.child.exitCode === null) { try { entry.child.kill(); } catch {} }
  if (current === entry) current = null;
  return { running: false, stopped: true };
}

function headersToMeta(headers, bytes) {
  const num = name => Number(headers[name]) || 0;
  const ticks = num('x-time-ms');
  return {
    seq: num('x-seq'),
    timeMs: ticks,
    capturedAt: ticks ? new Date(ticks).toISOString() : null,
    frameAgeMs: num('x-frame-age-ms'),
    width: num('x-width'),
    height: num('x-height'),
    originalWidth: num('x-orig-width'),
    originalHeight: num('x-orig-height'),
    scale: Number(headers['x-scale']) || 0,
    fps: num('x-fps'),
    bytes
  };
}

async function frame(args = {}) {
  await start(args.stream || {});
  const q = normalizeFrameOptions(args);
  const res = await httpGet(current.port, '/frame.jpg' + queryString(q), Math.max(1500, Number(args.timeoutMs) || 8000));
  if (res.status !== 200 || !res.body.length) {
    const detail = parseJson(res.body);
    throw new Error('Falha ao obter frame da tela (HTTP ' + res.status + ')' + (detail?.error ? ': ' + detail.error : ''));
  }
  const meta = headersToMeta(res.headers, res.body.length);
  return { buffer: res.body, meta };
}

async function burst(args = {}) {
  const count = Math.round(clamp(args.frames, 1, 12, 4));
  const intervalMs = Math.round(clamp(args.intervalMs, 20, 3000, 120));
  await start(args.stream || {});
  const frames = [];
  for (let i = 0; i < count; i++) {
    const started = Date.now();
    const shot = await frame(args);
    frames.push({ index: i, ...shot });
    if (i < count - 1) {
      const wait = Math.max(1, intervalMs - (Date.now() - started));
      await sleep(wait);
    }
  }
  return { count: frames.length, intervalMs, frames };
}

async function watch(args = {}) {
  const durationMs = Math.round(clamp(args.durationMs, 100, 15000, 3000));
  const intervalMs = Math.round(clamp(args.intervalMs, 40, 5000, 250));
  const maxFrames = Math.round(clamp(args.maxFrames, 1, 24, 12));
  await start(args.stream || {});
  const startedAt = Date.now();
  const frames = [];
  let lastSeq = -1;
  const deadline = startedAt + durationMs;
  while (frames.length < maxFrames && Date.now() < deadline) {
    const shotStart = Date.now();
    const shot = await frame(args);
    if (shot.meta.seq !== lastSeq || frames.length === 0) {
      frames.push({ index: frames.length, offsetMs: shotStart - startedAt, ...shot });
      lastSeq = shot.meta.seq;
    }
    const wait = Math.max(1, Math.min(intervalMs - (Date.now() - shotStart), deadline - Date.now()));
    if (wait > 0) await sleep(wait);
  }
  // Se a duracao terminou mas nenhum frame novo chegou, devolve ao menos o ultimo quadro.
  if (!frames.length) {
    const shot = await frame(args);
    frames.push({ index: 0, offsetMs: Date.now() - startedAt, ...shot });
  }
  return { durationMs: Date.now() - startedAt, intervalMs, count: frames.length, frames };
}

async function streamSample(durationMs = 1000, maxFrames = 4) {
  await start();
  const entry = current;
  if (!entry) throw new Error('Stream de tela nao iniciado.');
  const wanted = Math.round(clamp(maxFrames, 1, 24, 4));
  const timeout = Math.round(clamp(durationMs, 100, 10000, 1000));
  return new Promise((resolve, reject) => {
    const frames = [];
    let buffer = Buffer.alloc(0);
    const startedAt = Date.now();
    const req = http.get({ host: '127.0.0.1', port: entry.port, path: '/stream', timeout: timeout + 1500 }, res => {
      if (res.statusCode !== 200) { req.destroy(); reject(new Error('MJPEG HTTP ' + res.statusCode)); return; }
      res.on('data', chunk => {
        buffer = Buffer.concat([buffer, chunk]);
        // multipart: --frame\r\nheaders\r\n\r\n<jpeg>\r\n
        while (true) {
          const headEnd = buffer.indexOf('\r\n\r\n');
          if (headEnd < 0) break;
          const head = buffer.slice(0, headEnd).toString('ascii');
          const lenMatch = /Content-Length:\s*(\d+)/i.exec(head);
          if (!lenMatch) { buffer = buffer.slice(headEnd + 4); continue; }
          const len = Number(lenMatch[1]);
          const start = headEnd + 4;
          if (buffer.length < start + len) break;
          const jpeg = buffer.slice(start, start + len);
          const seq = Number(/X-Seq:\s*(\d+)/i.exec(head)?.[1]) || 0;
          const timeMs = Number(/X-Time-Ms:\s*(\d+)/i.exec(head)?.[1]) || 0;
          frames.push({ index: frames.length, offsetMs: Date.now() - startedAt, buffer: Buffer.from(jpeg), meta: { seq, timeMs, capturedAt: timeMs ? new Date(timeMs).toISOString() : null, bytes: jpeg.length } });
          buffer = buffer.slice(start + len + 2);
          if (frames.length >= wanted || Date.now() - startedAt >= timeout) { req.destroy(); resolve({ durationMs: Date.now() - startedAt, count: frames.length, frames }); return; }
        }
      });
      res.on('end', () => { if (!frames.length) reject(new Error('MJPEG encerrou sem frames.')); else resolve({ durationMs: Date.now() - startedAt, count: frames.length, frames }); });
      res.on('error', () => { if (frames.length) resolve({ durationMs: Date.now() - startedAt, count: frames.length, frames }); });
    });
    req.on('timeout', () => { req.destroy(); if (frames.length) resolve({ durationMs: Date.now() - startedAt, count: frames.length, frames }); else reject(new Error('Tempo limite no MJPEG.')); });
    req.on('error', error => { if (frames.length) resolve({ durationMs: Date.now() - startedAt, count: frames.length, frames }); else reject(error); });
  });
}

function shutdown() {
  if (!current) return;
  try { current.child.stdin.end('stop\n'); } catch {}
  try { current.child.kill(); } catch {}
  current = null;
}
process.on('exit', shutdown);
process.on('SIGINT', () => { shutdown(); process.exit(0); });

module.exports = { DEFAULTS, PS1, start, stop, status, frame, burst, watch, streamSample, shutdown };
