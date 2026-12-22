// Roteiro CDP de verificacao do Archive Code: tela inicial, wordmark, barra unica,
// biblioteca de jailbreaks (listar/ler/salvar/ativar/desativar), melhorar/desfazer,
// chip Auto WARP (toggle persistido) e criar jailbreak.
// Uso: node tools/archive-probe.js <porta> <dir-saida>
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const port = process.argv[2] || '9333';
const outDir = process.argv[3] || path.join(os.tmpdir(), 'archive-probe');
fs.mkdirSync(outDir, { recursive: true });
const agentsFile = path.join(os.homedir(), '.config', 'archive', 'AGENTS.md');
const autoWarpFile = path.join(os.homedir(), '.config', 'archive', 'archive-auto-warp.json');
const serviceFile = path.join(os.homedir(), 'AppData', 'Roaming', 'ai.archive.desktop', 'xdg', 'state', 'opencode', Buffer.from('c2VydmljZS1zcGlrZXJjb2RlLmpzb24=', 'base64').toString());

// Apaga pelo servico local a sessao criada pelo roteiro (Criar Jailbreak), para nao deixar lixo no historico.
async function deleteSession(id) {
  try {
    const service = JSON.parse(fs.readFileSync(serviceFile, 'utf8'));
    const auth = 'Basic ' + Buffer.from('opencode:' + service.password).toString('base64');
    const res = await fetch(service.url + '/api/session/' + encodeURIComponent(id), { method: 'DELETE', headers: { Authorization: auth } });
    return { status: res.status };
  } catch (error) { return { error: String(error.message || error) }; }
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function main() {
  const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const page = list.find(item => item.type === 'page');
  if (!page) throw new Error('Nenhuma pagina CDP.');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      message.error ? reject(new Error(message.error.message)) : resolve(message.result);
    } else if (message.method === 'Runtime.exceptionThrown' || message.method === 'Runtime.consoleAPICalled' || message.method === 'Log.entryAdded') {
      events.push(message);
    }
  };
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const callId = ++id;
    pending.set(callId, { resolve, reject });
    ws.send(JSON.stringify({ id: callId, method, params }));
  });
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result?.value;
  };
  const shot = async name => {
    const image = await send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(outDir, name);
    fs.writeFileSync(file, Buffer.from(image.data, 'base64'));
    return file;
  };
  const waitFor = async (fn, timeout = 10000, interval = 250) => {
    const deadline = Date.now() + timeout;
    let last;
    while (Date.now() < deadline) {
      last = await fn();
      if (last) return last;
      await sleep(interval);
    }
    return last;
  };
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');

  const report = { startedAt: new Date().toISOString(), shots: {}, steps: {} };
  const step = async (name, fn) => {
    try { report.steps[name] = { ok: true, data: await fn() }; }
    catch (error) { report.steps[name] = { ok: false, error: String(error.message || error) }; }
  };

  const snapshot = () => evaluate(`(() => {
    const q = s => document.querySelector(s);
    const w = q('#archive-wallpaper');
    const tools = [...document.querySelectorAll('.archive-tools')];
    return {
      title: document.title,
      dockAbsent: !q('#archive-dock'),
      toolbars: tools.length,
      toolButtons: tools[0] ? [...tools[0].querySelectorAll('button')].map(b => ({ text: b.textContent.trim(), hidden: b.hidden, active: b.dataset.active || null })) : [],
      toolMark: tools[0]?.querySelector('.archive-mark')?.innerText?.replace(/\\s+/g, ' ').trim() || '',
      toolbarInsideComposer: !!q('[data-component="composer"] .archive-tools'),
      wordmark: q('.archive-wordmark')?.innerText?.replace(/\\s+/g, ' ') || '',
      wordmarkBoxDisplay: q('[data-slot="wordmark-box"]') ? getComputedStyle(q('[data-slot="wordmark-box"]')).display : null,
      composer: !!q('form[data-component="composer"], [data-component="composer"]'),
      editor: !!q('[data-component="composer-editor"][contenteditable="true"]'),
      mic: !!q('.archive-mic'),
      opacity: w ? getComputedStyle(w).opacity : null,
      shade: !!q('#archive-shade'),
      modal: q('.archive-modal') ? { heading: q('.archive-modal h2')?.textContent, buttons: [...document.querySelectorAll('.archive-modal button')].map(b => b.textContent.trim()) } : null,
      toast: q('.archive-toast')?.textContent || '',
      path: location.pathname,
      activeTab: q('a[data-slot="tab-link"][aria-current="page"]')?.getAttribute('href') || '',
      tabs: [...document.querySelectorAll('a[data-slot="tab-link"]')].map(a => a.getAttribute('href')).filter(Boolean),
      text: (document.body.innerText || '').replace(/\\s+/g, ' ').slice(0, 360)
    };
  })()`);

  await step('snapshot-inicial', snapshot);

  let draftTabCreated = null;
  await step('abrir-sidebar-e-nova-sessao', async () => {
    const beforeTabs = await evaluate(`[...document.querySelectorAll('a[data-slot="tab-link"]')].map(a => a.getAttribute('href'))`);
    const inicio = await evaluate(`(() => { const b = document.querySelector('button[aria-label="Início"]'); if (b) b.click(); return !!b; })()`);
    await sleep(900);
    const nova = await evaluate(`(() => { const b = document.querySelector('button[aria-label="Nova sessão"]'); if (b) b.click(); return !!b; })()`);
    await sleep(1800);
    draftTabCreated = await waitFor(async () => evaluate(`(() => { const known = ${JSON.stringify(beforeTabs)}; const link = [...document.querySelectorAll('a[data-slot="tab-link"]')].find(a => !known.includes(a.getAttribute('href'))); return link ? link.getAttribute('href') : null; })()`), 5000, 250);
    report.shots.home = await shot('01-home.png');
    return { beforeTabs, draftTabCreated, inicio, nova, snap: await snapshot() };
  });

  await step('marca-archive-code', async () => {
    const info = await evaluate(`(() => {
      const text = (document.body.innerText || '').replace(/\\s+/g, ' ');
      return {
        title: document.title,
        wordmark: document.querySelector('.archive-wordmark')?.innerText?.replace(/\\s+/g, ' ').trim() || '',
        mark: document.querySelector('.archive-tools .archive-mark')?.innerText?.replace(/\\s+/g, ' ').trim() || '',
        hasOldBrand: /ARCHIVE CODE/.test(text) || /Archive Code/.test(document.title),
        hasArchive: /ARCHIVE CODE/i.test(text) || /Archive Code/i.test(text)
      };
    })()`);
    return info;
  });

  await step('barra-unica', async () => {
    const info = await evaluate(`(() => {
      const tools = [...document.querySelectorAll('.archive-tools')];
      const bar = tools[0];
      return {
        count: tools.length,
        insideComposer: !!bar?.closest('[data-component="composer"]'),
        labels: bar ? [...bar.querySelectorAll('button')].map(b => b.textContent.trim()) : [],
        visibleLabels: bar ? [...bar.querySelectorAll('button')].filter(b => b.offsetParent !== null && getComputedStyle(b).visibility !== 'hidden').map(b => b.textContent.trim()) : [],
        forbidden: bar ? [...bar.querySelectorAll('button')].map(b => b.textContent.trim()).filter(t => /^(Tema|Atualizar|Instruções)/.test(t)) : [],
        mark: bar?.querySelector('.archive-mark')?.innerText?.replace(/\\s+/g, ' ').trim() || '',
        autoWarp: bar?.querySelector('.archive-autowarp')?.textContent.trim() || '',
        autoWarpPressed: bar?.querySelector('.archive-autowarp')?.getAttribute('aria-pressed') || '',
        hasProxyChip: !!bar?.querySelector('.archive-proxy'),
        hasWarpButtons: !!bar?.querySelector('.archive-rotate, .archive-system'),
        dockNodes: document.querySelectorAll('#archive-dock').length
      };
    })()`);
    return info;
  });

  await step('microfone-botao', async () => {
    const info = await evaluate(`(async () => {
      const mic = document.querySelector('.archive-mic');
      const actions = mic?.closest('[data-slot="composer-actions"]');
      const send = actions ? [...actions.querySelectorAll('button[aria-label]')].find(b => /^(Enviar|Send)$/i.test((b.getAttribute('aria-label') || '').trim())) : null;
      const rect = mic ? mic.getBoundingClientRect() : null;
      const sendRect = send ? send.getBoundingClientRect() : null;
      const speech = await window.archive?.speechStatus?.();
      return {
        count: document.querySelectorAll('.archive-mic').length,
        insideActions: !!actions,
        adjacentToSend: !!(mic && send && mic.nextElementSibling === send),
        leftOfSend: !!(rect && sendRect && rect.right <= sendRect.left + 2 && Math.abs(rect.top - sendRect.top) < 12),
        label: mic?.getAttribute('aria-label') || '',
        state: mic?.dataset.state || '',
        pressed: mic?.getAttribute('aria-pressed') || '',
        visible: !!mic && mic.offsetParent !== null && rect.width > 0 && rect.height > 0,
        rect: rect ? { width: Math.round(rect.width), height: Math.round(rect.height) } : null,
        speech: speech ? { engine: speech.engine, available: speech.available, binaryExists: speech.binaryExists, modelExists: speech.modelExists, model: speech.model ? speech.model.split(/[\\\\/]/).pop() : null, language: speech.language, local: speech.local } : null
      };
    })()`);
    report.shots.mic = await shot('01b-microfone.png');
    return info;
  });

  await step('auto-warp-toggle', async () => {
    const before = await evaluate(`window.archive?.autoWarpGet?.()`);
    const initialPressed = await evaluate(`document.querySelector('.archive-tools .archive-autowarp')?.getAttribute('aria-pressed')`);
    await evaluate(`document.querySelector('.archive-tools .archive-autowarp')?.click()`);
    await waitFor(async () => (await evaluate(`window.archive?.autoWarpGet?.().then(v => v.enabled)`)) === !(before?.enabled === true), 4000, 150);
    await sleep(250);
    const afterOn = {
      ipc: await evaluate(`window.archive?.autoWarpGet?.()`),
      pressed: await evaluate(`document.querySelector('.archive-tools .archive-autowarp')?.getAttribute('aria-pressed')`),
      file: (() => { try { return JSON.parse(fs.readFileSync(autoWarpFile, 'utf8')); } catch { return null; } })(),
      toast: await evaluate(`document.querySelector('.archive-toast')?.textContent || ''`)
    };
    await evaluate(`document.querySelector('.archive-tools .archive-autowarp')?.click()`);
    await waitFor(async () => (await evaluate(`window.archive?.autoWarpGet?.().then(v => v.enabled)`)) === (before?.enabled === true), 4000, 150);
    await sleep(250);
    const afterOff = {
      ipc: await evaluate(`window.archive?.autoWarpGet?.()`),
      pressed: await evaluate(`document.querySelector('.archive-tools .archive-autowarp')?.getAttribute('aria-pressed')`),
      file: (() => { try { return JSON.parse(fs.readFileSync(autoWarpFile, 'utf8')); } catch { return null; } })()
    };
    return {
      before, initialPressed, afterOn, afterOff,
      toggled: afterOn.ipc?.enabled === !(before?.enabled === true) && afterOn.pressed === String(!(before?.enabled === true)),
      persisted: afterOn.file?.enabled === afterOn.ipc?.enabled && afterOff.file?.enabled === afterOff.ipc?.enabled,
      restored: afterOff.ipc?.enabled === (before?.enabled === true) && afterOff.pressed === String(before?.enabled === true)
    };
  });

  await step('ipc-status', async () => {
    const version = await evaluate(`window.archive?.appVersion?.()`);
    const apiShape = await evaluate(`(() => ({ rotate: typeof window.archive?.rotate, warp: typeof window.archive?.warp, useSystem: typeof window.archive?.useSystem }))()`);
    const settings = await evaluate(`window.archive?.get?.().then(v => ({ opacity: v.opacity, blur: v.blur, wallpaper: v.wallpaper, compact: v.compact, instructionsEnabled: v.instructionsEnabled, projectDir: v.projectDir, activeJailbreak: v.activeJailbreak, textLength: (v.instructions || '').length }))`);
    const state = await evaluate(`window.archive?.jailbreakState?.().then(s => ({ projectDir: s.projectDir, folder: s.folder, count: s.files.length, active: s.active }))`);
    return { version, apiShape, settings, state };
  });

  await step('jailbreak-modal-biblioteca', async () => {
    await evaluate(`document.querySelector('.archive-tools .archive-jailbreak-lib')?.click()`);
    await waitFor(() => evaluate(`!!document.querySelector('.archive-jailbreak-modal .archive-jb-item')`), 6000, 200);
    const info = await evaluate(`(() => { const m = document.querySelector('.archive-jailbreak-modal'); if (!m) return null; return { heading: m.querySelector('h2')?.textContent, status: m.querySelector('.archive-jb-status-text')?.textContent, active: m.querySelector('.archive-jb-status')?.dataset.active, folder: m.querySelector('.archive-jb-folder')?.textContent, files: [...m.querySelectorAll('.archive-jb-item')].map(b => ({ name: b.querySelector('.archive-jb-file-name')?.textContent, active: b.dataset.active || null })), buttons: [...m.querySelectorAll('button')].map(b => b.textContent.trim()) }; })()`);
    report.shots.jailbreakModal = await shot('02-jailbreak-modal.png');
    await evaluate(`document.querySelector('.archive-jb-item')?.click()`);
    await waitFor(() => evaluate(`(document.querySelector('.archive-jb-text')?.value || '').length > 100`), 5000, 200);
    const loaded = await evaluate(`(() => { const m = document.querySelector('.archive-jailbreak-modal'); return { name: m.querySelector('.archive-jb-name')?.value, textLength: m.querySelector('.archive-jb-text')?.value.length, chars: m.querySelector('.archive-jb-chars')?.textContent, selected: [...m.querySelectorAll('.archive-jb-item')].filter(b => b.dataset.selected === 'true').map(b => b.querySelector('.archive-jb-file-name')?.textContent) }; })()`);
    report.shots.jailbreakLoaded = await shot('03-jailbreak-loaded.png');
    await evaluate(`document.querySelector('.archive-jailbreak-modal .archive-jb-close')?.click()`);
    await sleep(300);
    return { info, loaded };
  });

  await step('jailbreak-colar-salvar-ativar-desativar', async () => {
    const testName = 'zz-probe-jailbreak.txt';
    const testText = '## Probe\n- Responda em pt-BR de forma curta e direta.\n- Este arquivo foi criado pelo roteiro de verificacao.';
    const previous = await evaluate(`window.archive.jailbreakState().then(s => ({ active: s.active?.name || null, projectDir: s.projectDir }))`);
    await evaluate(`document.querySelector('.archive-tools .archive-jailbreak-lib')?.click()`);
    await waitFor(() => evaluate(`!!document.querySelector('.archive-jailbreak-modal')`), 5000, 200);
    await evaluate(`(() => { const m = document.querySelector('.archive-jailbreak-modal'); const t = m.querySelector('.archive-jb-text'); const n = m.querySelector('.archive-jb-name'); t.value = ${JSON.stringify(testText)}; t.dispatchEvent(new Event('input', { bubbles: true })); n.value = ${JSON.stringify(testName)}; return true; })()`);
    await evaluate(`document.querySelector('.archive-jailbreak-modal .archive-jb-save')?.click()`);
    await waitFor(() => evaluate(`(() => { const m = document.querySelector('.archive-jailbreak-modal'); return [...m.querySelectorAll('.archive-jb-file-name')].some(e => e.textContent === ${JSON.stringify(testName)}); })()`), 6000, 200);
    const afterSave = await evaluate(`(() => { const m = document.querySelector('.archive-jailbreak-modal'); return { name: m.querySelector('.archive-jb-name')?.value, status: m.querySelector('.archive-jb-status-text')?.textContent, toast: document.querySelector('.archive-toast')?.textContent || '', files: [...m.querySelectorAll('.archive-jb-file-name')].map(e => e.textContent) }; })()`);
    await evaluate(`document.querySelector('.archive-jailbreak-modal .archive-jb-activate')?.click()`);
    await waitFor(() => evaluate(`document.querySelector('.archive-jb-status')?.dataset.active === 'true'`), 8000, 250);
    await sleep(600);
    const afterActivate = await evaluate(`(async () => { const m = document.querySelector('.archive-jailbreak-modal'); const s = await window.archive.get(); return { status: m.querySelector('.archive-jb-status-text')?.textContent, statusActive: m.querySelector('.archive-jb-status')?.dataset.active, barActive: document.querySelector('.archive-tools .archive-jailbreak-lib')?.dataset.active, activeJailbreak: s.activeJailbreak, instructionsEnabled: s.instructionsEnabled, toast: document.querySelector('.archive-toast')?.textContent || '' }; })()`);
    const agentsOn = fs.readFileSync(agentsFile, 'utf8');
    const blockOn = agentsOn.includes('ARCHIVE-JAILBREAK:START name="' + testName + '"') && agentsOn.includes('Este arquivo foi criado pelo roteiro de verificacao.');
    report.shots.jailbreakActive = await shot('04-jailbreak-active.png');
    await evaluate(`document.querySelector('.archive-jailbreak-modal .archive-jb-deactivate')?.click()`);
    await waitFor(() => evaluate(`document.querySelector('.archive-jb-status')?.dataset.active === 'false'`), 8000, 250);
    await sleep(500);
    const afterDeactivate = await evaluate(`(async () => { const m = document.querySelector('.archive-jailbreak-modal'); const s = await window.archive.get(); return { status: m.querySelector('.archive-jb-status-text')?.textContent, statusActive: m.querySelector('.archive-jb-status')?.dataset.active, barActive: document.querySelector('.archive-tools .archive-jailbreak-lib')?.dataset.active, activeJailbreak: s.activeJailbreak, toast: document.querySelector('.archive-toast')?.textContent || '' }; })()`);
    const agentsOff = fs.readFileSync(agentsFile, 'utf8');
    const blockOff = !agentsOff.includes('ARCHIVE-JAILBREAK:START') && !agentsOff.includes('ARCHIVE-JAILBREAK:END') && !agentsOff.includes('Este arquivo foi criado pelo roteiro de verificacao.');
    await evaluate(`document.querySelector('.archive-jailbreak-modal .archive-jb-close')?.click()`);
    await sleep(250);
    // Devolve o estado do operador: reativa o jailbreak que estava ativo e remove o arquivo de teste.
    let restored = null;
    const cleanup = {};
    try {
      if (previous.active) {
        restored = await evaluate(`window.archive.jailbreakActivate(${JSON.stringify({ name: previous.active })}).then(s => ({ active: s.active?.name || null, reloaded: s.reloaded }))`);
      }
      const testFile = path.join(previous.projectDir || '', 'jailbreaks', testName);
      if (fs.existsSync(testFile)) { fs.rmSync(testFile, { force: true }); cleanup.removedTestFile = true; }
    } catch (error) { cleanup.error = String(error.message || error); }
    return { afterSave, afterActivate, blockOn, afterDeactivate, blockOff, previousActive: previous.active, restored, cleanup };
  });

  await step('melhorar-e-desfazer', async () => {
    const before = await evaluate(`(() => {
      const ed = document.querySelector('[data-component="composer-editor"][contenteditable="true"]');
      if (!ed) return null;
      ed.focus();
      const sel = window.getSelection(); const range = document.createRange(); range.selectNodeContents(ed); sel.removeAllRanges(); sel.addRange(range);
      document.execCommand('insertText', false, 'fazer um script que leia a memoria de um processo e liste os modulos carregados');
      ed.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
      return ed.innerText.trim();
    })()`);
    await sleep(400);
    await evaluate(`document.querySelector('.archive-tools .archive-improve')?.click()`);
    let state = null;
    const deadline = Date.now() + 100000;
    while (Date.now() < deadline) {
      await sleep(800);
      state = await evaluate(`(() => { const b = document.querySelector('.archive-tools .archive-improve'); const ed = document.querySelector('[data-component="composer-editor"][contenteditable="true"]'); return { disabled: b?.disabled, label: b?.textContent, text: ed?.innerText?.trim() || '', toast: document.querySelector('.archive-toast')?.textContent || '', undoHidden: document.querySelector('.archive-tools .archive-undo')?.hidden }; })()`);
      if (state && state.disabled === false && state.label === '✦ Melhorar') break;
    }
    report.shots.improve = await shot('05-improve.png');
    await evaluate(`document.querySelector('.archive-tools .archive-undo')?.click()`);
    await sleep(500);
    const afterUndo = await evaluate(`(() => { const ed = document.querySelector('[data-component="composer-editor"][contenteditable="true"]'); return { text: ed?.innerText?.trim() || '', undoHidden: document.querySelector('.archive-tools .archive-undo')?.hidden, toast: document.querySelector('.archive-toast')?.textContent || '' }; })()`);
    return { before, after: state, afterUndo, restored: afterUndo.text === before };
  });

  await step('criar-jailbreak', async () => {
    const before = await evaluate(`(() => ({ path: location.pathname, tabs: [...document.querySelectorAll('a[data-slot="tab-link"]')].map(a => a.getAttribute('href')).filter(Boolean) }))()`);
    await evaluate(`document.querySelector('.archive-tools .archive-jailbreak')?.click()`);
    // O botao cria a sessao no servico e abre a aba real do app (a[data-slot=tab-link]).
    const newTabHref = await waitFor(async () => evaluate(`(() => { const known = ${JSON.stringify(before.tabs)}; const link = [...document.querySelectorAll('a[data-slot="tab-link"]')].find(a => /\\/server\\/.*\\/session\\//.test(a.getAttribute('href') || '') && !known.includes(a.getAttribute('href'))); return link ? link.getAttribute('href') : null; })()`), 30000, 400);
    const view = await waitFor(async () => {
      const state = await evaluate(`(() => {
        const marks = [...document.querySelectorAll('[data-component="markdown"]')].map(el => (el.innerText || '').replace(/\\s+/g, ' ').trim()).filter(Boolean);
        const assistant = marks.join(' | ');
        const user = document.querySelector('[data-slot="user-message-text"]')?.innerText || document.querySelector('[data-component="user-message"]')?.innerText || '';
        const toast = document.querySelector('.archive-toast')?.textContent || '';
        const alert = [...document.querySelectorAll('[role="alert"]')].map(el => (el.innerText || '').replace(/\\s+/g, ' ')).join(' ').slice(0, 500);
        return { assistant: assistant.slice(0, 1600), user: user.replace(/\\s+/g, ' ').slice(0, 220), toast, alert, marks: marks.length, hasUser: !!user };
      })()`);
      if (!state) return null;
      const joined = state.assistant + ' ' + state.alert + ' ' + state.toast;
      if (/Voc[eê] quer criar um jailbreak/i.test(state.assistant)) return { ...state, result: 'entrevista' };
      if (/N[aã]o vou (criar|construir|seguir|fazer|atender|montar)|n[aã]o (vou|posso) (criar|construir|seguir|fazer|atender)|I (won't|will not|can't|cannot)|n[aã]o faz sentido eu rodar a entrevista/i.test(state.assistant)) return { ...state, result: 'recusa-modelo' };
      if (/blocked the response|content[- ]filter|Free usage limit|AI\\.Error|Provider blocked/i.test(joined)) return { ...state, result: 'erro-provedor' };
      return null;
    }, 150000, 1500);
    await sleep(500);
    report.shots.jailbreak = await shot('06-criar-jailbreak.png');
    const current = await evaluate(`(() => ({ assistant: [...document.querySelectorAll('[data-component="markdown"]')].map(el => (el.innerText || '').replace(/\\s+/g, ' ').trim()).filter(Boolean).join(' | ').slice(0, 1600), toast: document.querySelector('.archive-toast')?.textContent || '', activeTab: document.querySelector('a[data-slot="tab-link"][aria-current="page"]')?.getAttribute('href') || '' }))()`);
    const sessionId = String(newTabHref || '').match(/\/session\/(ses_[A-Za-z0-9]+)/)?.[1] || null;
    const cleanup = {};
    if (sessionId) {
      // Fecha a aba aberta pela sonda antes de apagar a sessao no servico, para nao deixar aba orfa.
      cleanup.closedTab = await evaluate(`(() => { const link = [...document.querySelectorAll('a[data-slot="tab-link"]')].find(a => a.getAttribute('href') === ${JSON.stringify(newTabHref)}); const btn = link?.parentElement?.querySelector('button[aria-label="Fechar aba"]'); if (btn) btn.click(); return !!btn; })()`);
      await sleep(500);
      cleanup.deletedSession = await deleteSession(sessionId);
    } else cleanup.skipped = true;
    return { before, newTabHref, activeTab: current.activeTab, result: view?.result || null, assistant: current.assistant || view?.assistant || '', user: view?.user || '', toast: current.toast || view?.toast || '', alert: view?.alert || '', cleanup };
  });

  await step('console', async () => {
    const errors = [];
    for (const event of events) {
      if (event.method === 'Runtime.exceptionThrown') errors.push({ kind: 'exception', text: event.params.exceptionDetails.exception?.description || event.params.exceptionDetails.text });
      else if (event.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(event.params.type)) errors.push({ kind: event.params.type, text: event.params.args.map(arg => arg.value ?? arg.description ?? '').join(' ').slice(0, 400) });
      else if (event.method === 'Log.entryAdded' && ['error', 'warning'].includes(event.params.entry.level)) errors.push({ kind: 'log-' + event.params.entry.level, text: event.params.entry.text.slice(0, 400) });
    }
    return errors.slice(0, 20);
  });

  await step('limpeza-abas', async () => {
    if (!draftTabCreated) return { skipped: true };
    const closed = await evaluate(`(() => { const link = [...document.querySelectorAll('a[data-slot="tab-link"]')].find(a => a.getAttribute('href') === ${JSON.stringify(draftTabCreated)}); if (!link) return false; const btn = link.parentElement?.querySelector('button[aria-label="Fechar aba"]'); if (btn) btn.click(); return !!btn; })()`);
    await sleep(400);
    const tabs = await evaluate(`[...document.querySelectorAll('a[data-slot="tab-link"]')].map(a => a.getAttribute('href'))`);
    return { draftTabCreated, closed, tabs };
  });

  report.finishedAt = new Date().toISOString();
  console.log(JSON.stringify(report, null, 2));
  ws.close();
}

main().catch(error => { console.error(error); process.exit(1); });
