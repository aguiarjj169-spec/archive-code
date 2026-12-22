// Cloudflare WARP: rotacao real de IP + sonda diagnostica do gateway OpenCode.
// A sonda usa a credencial OAuth do perfil local (tabela credential do opencode.db) e
// classifica o resultado: ok | rate-limit | auth | network | no-credential.
// Qualquer IP novo (diferente do atual e fora da janela de vistos) e entregue; a sonda e
// diagnostica e nunca bloqueia a troca. 429 (inclusive FreeUsageLimitError) e classificado
// como rate-limit no diagnostico, sem parar a rotacao nem agendar reset.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const TRACE_URL = 'https://www.cloudflare.com/cdn-cgi/trace';
const GATEWAY_URL = 'https://opencode.ai/inference/openai/v1/chat/completions';
const PROBE_MODEL = 'deepseek-v4.1-flash-free';
// Endpoints MASQUE que conectam no pool atual (GRU). Sempre restaurados com `tunnel endpoint reset`.
// OBSERVADO em 2026-12-21 (warp-lab.cjs / warp-token-lab.cjs).
const ROTATION_ENDPOINTS = [
  '162.159.198.3:443',
  '162.159.198.4:443',
  '162.159.198.5:443',
  '162.159.198.6:443',
  '162.159.198.7:443',
  '162.159.198.8:443',
  '162.159.199.2:443'
];
const RECENT_MS = 6 * 60 * 60 * 1000;
const BURN_MS = 12 * 60 * 60 * 1000;

function defaultProfile() {
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  return process.env.ARCHIVE_PROFILE_ROOT || path.join(appData, 'ai.archive.desktop');
}

function executable() {
  const file = path.join(process.env.ProgramW6432 || process.env.ProgramFiles || 'C:\\Program Files', 'Cloudflare', 'Cloudflare WARP', 'warp-cli.exe');
  if (!fs.existsSync(file)) throw Error('Cloudflare WARP nao esta instalado. Instale o cliente oficial da Cloudflare e conecte uma vez.');
  return file;
}

function run(args) {
  return new Promise((resolve, reject) => {
    execFile(executable(), ['--no-ansi', ...args], { windowsHide: true, timeout: 15000, maxBuffer: 256000 }, (error, stdout, stderr) => {
      if (error) return reject(Error((stderr || stdout || error.message).trim()));
      resolve(stdout.trim());
    });
  });
}

function readCredential(profile) {
  let DatabaseSync;
  try { ({ DatabaseSync } = require('node:sqlite')); } catch { return null; }
  const dir = path.join(profile, 'xdg', 'data', 'opencode');
  for (const name of ['opencode.db', 'opencode-local.db']) {
    const file = path.join(dir, name);
    if (!fs.existsSync(file)) continue;
    let db;
    try {
      db = new DatabaseSync(file, { readOnly: true });
      const row = db.prepare("select value from credential where integration_id='opencode' and active=1 order by rowid desc limit 1").get();
      if (!row || !row.value) continue;
      const parsed = JSON.parse(row.value);
      if (!parsed || typeof parsed.access !== 'string' || !parsed.access) continue;
      return {
        access: parsed.access,
        org: String(parsed.metadata?.orgID || parsed.orgID || ''),
        email: String(parsed.email || parsed.metadata?.email || '')
      };
    } catch {
      // banco ausente, bloqueado ou sem a tabela: tenta o proximo
    } finally {
      try { db?.close(); } catch {}
    }
  }
  return null;
}

async function defaultProbe({ credential, request = fetch, model = PROBE_MODEL, timeoutMs = 45000 } = {}) {
  let cred = credential;
  if (typeof cred === 'function') cred = await cred();
  if (cred === undefined) return { ok: false, status: 0, reason: 'no-credential', message: 'Sem credencial OAuth do OpenCode no perfil.' };
  if (!cred || !cred.access) return { ok: false, status: 0, reason: 'no-credential', message: 'Sem credencial OAuth do OpenCode no perfil.' };
  try {
    const response = await request(GATEWAY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + cred.access,
        'x-opencode-org-id': cred.org || '',
        'User-Agent': 'opencode/2.5.2'
      },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: 'ok' }], max_tokens: 1, stream: false }),
      signal: AbortSignal.timeout(timeoutMs)
    });
    let type = '';
    let message = '';
    try {
      const text = await response.text();
      try {
        const body = JSON.parse(text);
        type = String(body?.error?.type || body?.type || '');
        message = String(body?.error?.message || body?.message || '');
      } catch { message = String(text || '').slice(0, 200); }
    } catch {}
    const retryAfter = Math.max(0, Number(response.headers?.get?.('retry-after') || 0) || 0);
    if (response.ok) return { ok: true, status: response.status, reason: 'ok', type, retryAfter };
    if (response.status === 429) {
      // 429 (inclusive FreeUsageLimitError) e diagnosticado como rate-limit; nao bloqueia a troca.
      return { ok: false, status: 429, reason: 'rate-limit', type, message, retryAfter };
    }
    if (response.status === 401 || response.status === 403) return { ok: false, status: response.status, reason: 'auth', type, message, retryAfter };
    return { ok: false, status: response.status, reason: 'error', type, message, retryAfter };
  } catch (error) {
    return { ok: false, status: 0, reason: 'network', message: error?.message || String(error), retryAfter: 0 };
  }
}

function createController({ command = run, sleep = delay, request = fetch, now = Date.now, profile = defaultProfile(), credential = () => readCredential(profile), probe, traceUrl = TRACE_URL, endpoints = ROTATION_ENDPOINTS } = {}) {
  let pending, operation;
  const stateFile = path.join(profile, 'warp-burned.json');

  function loadState() {
    try {
      const raw = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      if (!raw || typeof raw !== 'object') throw Error('estado invalido');
      return {
        seen: Array.isArray(raw.seen) ? raw.seen : [],
        burned: Array.isArray(raw.burned) ? raw.burned : [],
        lastAddress: typeof raw.lastAddress === 'string' ? raw.lastAddress : '',
        updatedAt: raw.updatedAt || ''
      };
    } catch {
      return { seen: [], burned: [], lastAddress: '', updatedAt: '' };
    }
  }

  function saveState(state) {
    try {
      state.seen = state.seen.slice(-60);
      state.burned = state.burned.slice(-60);
      state.updatedAt = new Date(now()).toISOString();
      fs.mkdirSync(profile, { recursive: true });
      fs.writeFileSync(stateFile + '.tmp', JSON.stringify(state, null, 2));
      fs.renameSync(stateFile + '.tmp', stateFile);
    } catch {}
  }

  async function status() {
    try {
      const message = await command(['status']);
      const connected = /Status update:\s*Connected\b/i.test(message);
      const cached = loadState();
      return {
        Mode: connected ? 'warp' : /Status update:\s*Disconnected\b/i.test(message) ? 'system' : 'unavailable',
        Connected: connected,
        Busy: !!pending,
        Address: cached.lastAddress || '',
        Reason: '',
        Message: message
      };
    } catch (error) {
      return { Mode: 'unavailable', Connected: false, Busy: !!pending, Address: '', Reason: '', Message: error.message };
    }
  }

  async function trace() {
    const response = await request(traceUrl, { signal: AbortSignal.timeout(8000), cache: 'no-store' });
    if (!response.ok) throw Error('Falha ao verificar o tunel WARP: HTTP ' + response.status);
    const fields = Object.fromEntries((await response.text()).trim().split(/\r?\n/).map(line => {
      const i = line.indexOf('=');
      return [line.slice(0, i), line.slice(i + 1)];
    }));
    if (!['on', 'plus'].includes(fields.warp) || !fields.ip) throw Error('A conexao ainda nao esta passando pelo WARP.');
    return fields.ip;
  }

  async function traceRetry(attempts = 8) {
    let lastError;
    for (let i = 0; i < attempts; i++) {
      try { return await trace(); } catch (error) { lastError = error; await sleep(700); }
    }
    throw lastError || Error('Nao foi possivel verificar o IP do tunel WARP.');
  }

  async function isConnected() {
    const message = await command(['status']);
    return /Status update:\s*Connected\b/i.test(message);
  }

  async function disconnectConnect() {
    try { await command(['disconnect']); } catch {}
    const deadline = now() + 12000;
    while (await isConnected()) {
      if (now() >= deadline) throw Error('O WARP nao confirmou a desconexao.');
      await sleep(350);
    }
    await command(['connect']);
    const connectDeadline = now() + 35000;
    while (now() < connectDeadline) {
      if (await isConnected()) return;
      await sleep(500);
    }
    throw Error('O WARP nao conectou dentro do tempo limite.');
  }

  async function ensureConnected() {
    try {
      if (await isConnected()) return;
      await command(['connect']);
      const deadline = now() + 35000;
      while (now() < deadline) {
        if (await isConnected()) return;
        await sleep(500);
      }
    } catch {}
  }

  function rememberSeen(state, ip, reason) {
    state.seen.push({ ip, at: new Date(now()).toISOString(), reason: reason || 'seen' });
  }

  function describeProbe(probeResult) {
    return {
      Status: probeResult?.status || 0,
      Reason: probeResult?.reason || 'error',
      Type: probeResult?.type || '',
      RetryAfter: Number(probeResult?.retryAfter) || 0
    };
  }

  async function rotateInternal() {
    const state = loadState();
    const previous = await trace().catch(() => '');
    const recentCutoff = now() - RECENT_MS;
    const burnCutoff = now() - BURN_MS;
    state.seen = state.seen.filter(entry => (Date.parse(entry.at) || 0) >= recentCutoff);
    state.burned = state.burned.filter(entry => (Date.parse(entry.at) || 0) >= burnCutoff);
    const recent = new Set(state.seen.map(entry => entry.ip));
    const burned = new Set(state.burned.map(entry => entry.ip));

    const strategies = [
      { name: 'reconnect' },
      { name: 'rotate-keys' },
      ...endpoints.map(endpoint => ({ name: 'endpoint', endpoint }))
    ];

    let endpointTouched = false;
    let attempts = 0;
    let lastIp = previous;
    let lastProbe = null;

    const probeFn = typeof probe === 'function'
      ? probe
      : options => defaultProbe({ credential, request, ...options });

    try {
      for (const strategy of strategies) {
        attempts++;
        let probedIp = '';
        try {
          if (strategy.name === 'reconnect') {
            await disconnectConnect();
            probedIp = await traceRetry(8);
          } else if (strategy.name === 'rotate-keys') {
            await command(['tunnel', 'rotate-keys']);
            await disconnectConnect();
            probedIp = await traceRetry(8);
          } else if (strategy.name === 'endpoint') {
            await command(['tunnel', 'endpoint', 'set', strategy.endpoint]);
            endpointTouched = true;
            await disconnectConnect();
            await traceRetry(8); // confirma que o endpoint alternativo conecta
            // Devolve a configuracao original e mede o IP real sob ela: e esse IP que sera entregue.
            await command(['tunnel', 'endpoint', 'reset']);
            endpointTouched = false;
            await disconnectConnect();
            probedIp = await traceRetry(8);
          }
        } catch (error) {
          lastProbe = { ok: false, status: 0, reason: 'network', message: error?.message || String(error), retryAfter: 0 };
          if (endpointTouched) {
            try { await command(['tunnel', 'endpoint', 'reset']); } catch {}
            endpointTouched = false;
            await ensureConnected();
          }
          continue;
        }
        if (!probedIp) continue;
        lastIp = probedIp;
        if (probedIp === previous || burned.has(probedIp) || recent.has(probedIp)) {
          // IP repetido, ja usado na janela ou queimado: tenta a proxima estrategia.
          recent.add(probedIp);
          continue;
        }
        // IP novo de verdade: entrega. A sonda roda so como diagnostico e nunca bloqueia a troca.
        const label = strategy.name + (strategy.endpoint ? ':' + strategy.endpoint : '');
        let probeResult = null;
        try {
          probeResult = await probeFn({ ip: probedIp, model: PROBE_MODEL });
        } catch (error) {
          probeResult = { ok: false, status: 0, reason: 'network', message: error?.message || String(error), retryAfter: 0 };
        }
        lastProbe = probeResult;
        rememberSeen(state, probedIp, probeResult?.reason || 'ok');
        state.lastAddress = probedIp;
        saveState(state);
        return {
          Mode: 'warp',
          Connected: true,
          Busy: false,
          Address: probedIp,
          PreviousAddress: previous,
          Changed: !previous || probedIp !== previous,
          Reason: 'ok',
          Probed: !!probeResult,
          Attempts: attempts,
          Strategy: label,
          Probe: probeResult ? describeProbe(probeResult) : null,
          Message: 'IP novo verificado'
        };
      }
    } finally {
      if (endpointTouched) { try { await command(['tunnel', 'endpoint', 'reset']); } catch {} }
      await ensureConnected();
    }

    const finalIp = await trace().catch(() => lastIp || '');
    if (finalIp) state.lastAddress = finalIp;
    saveState(state);
    return {
      Mode: 'warp', Connected: true, Busy: false, Address: finalIp || '', PreviousAddress: previous,
      Changed: !!finalIp && finalIp !== previous, Reason: 'ip-burned', Attempts: attempts,
      Probe: lastProbe ? describeProbe(lastProbe) : null,
      Message: 'Nenhum IP novo conseguiu trocar o WARP. IP atual: ' + (finalIp || '?') + '.'
    };
  }

  function rotate() {
    if (pending && operation !== 'rotate') return Promise.reject(Error('Aguarde a troca de conexao terminar.'));
    if (!pending) {
      operation = 'rotate';
      pending = rotateInternal().finally(() => { pending = undefined; operation = undefined; });
    }
    return pending;
  }

  function useSystem() {
    if (pending) return Promise.reject(Error('Aguarde a troca de conexao terminar.'));
    operation = 'system';
    pending = (async () => {
      await command(['disconnect']);
      const deadline = now() + 15000;
      while (now() < deadline) {
        const current = await status();
        if (current.Mode === 'system') return { ...current, Busy: false, Reason: '', Message: 'Internet normal ativada. WARP desconectado.' };
        await sleep(300);
      }
      throw Error('O WARP nao confirmou a desconexao.');
    })().finally(() => { pending = undefined; operation = undefined; });
    return pending;
  }

  return { status, rotate, useSystem, trace };
}

module.exports = { ...createController(), createController, readCredential, defaultProbe, ROTATION_ENDPOINTS, GATEWAY_URL, PROBE_MODEL };
