// Archive Code - Computer Use (ponte Node -> PowerShell)
// Captura de tela, OCR (Windows.Media.Ocr), mouse, teclado, janelas e UI Automation.
// Uso pela API:  require('./computer-use.cjs').run('screenshot', { mode: 'screen' })
// Uso por CLI:   node computer-use.cjs screenshot '{"mode":"window","title":"Archive Code"}'
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');

const PS1 = path.join(__dirname, 'computer-use.ps1');
const ACTIONS = new Set([
  'info', 'window_list', 'window_focus', 'window_action',
  'screenshot', 'ocr',
  'mouse_move', 'mouse_click', 'mouse_drag', 'mouse_scroll',
  'key_type', 'key_press', 'key_state', 'clipboard',
  'ui_find', 'ui_invoke'
]);

function powershellExe() {
  const root = process.env.SystemRoot || process.env.windir || 'C:\\Windows';
  const full = path.join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  return fs.existsSync(full) ? full : 'powershell.exe';
}

function run(action, args = {}, options = {}) {
  if (process.platform !== 'win32') {
    return Promise.reject(Object.assign(new Error('Computer Use (tela, mouse, teclado, OCR e UI Automation) está disponível apenas no Windows nesta build.'), { code: 'UNSUPPORTED_PLATFORM' }));
  }
  if (!ACTIONS.has(action)) return Promise.reject(new Error('Ação desconhecida: ' + action + '. Disponíveis: ' + [...ACTIONS].join(', ')));
  if (!fs.existsSync(PS1)) return Promise.reject(new Error('Helper ausente: ' + PS1));
  const b64 = Buffer.from(JSON.stringify(args || {}), 'utf8').toString('base64');
  const timeout = Math.max(5000, Number(options.timeoutMs) || (action === 'ocr' ? 120000 : 60000));
  const argv = ['-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', PS1, '-Action', action, '-ArgsB64', b64];
  return new Promise((resolve, reject) => {
    execFile(powershellExe(), argv, { windowsHide: true, timeout, maxBuffer: 16 * 1024 * 1024, encoding: 'utf8' }, (error, stdout, stderr) => {
      const text = String(stdout || '').trim();
      let parsed;
      const line = text.split(/\r?\n/).filter(Boolean).pop() || '';
      try { parsed = JSON.parse(line); } catch {}
      if (parsed && typeof parsed === 'object') {
        if (parsed.ok === false) {
          const err = new Error(parsed.error || 'Falha em ' + action + '.');
          err.action = action;
          return reject(err);
        }
        return resolve(parsed);
      }
      if (error) {
        if (error.killed) return reject(new Error('Tempo limite (' + timeout + 'ms) ao executar ' + action + '.'));
        const detail = String(stderr || text || error.message || '').trim().slice(0, 1200);
        return reject(new Error('Falha ao executar ' + action + ': ' + detail));
      }
      reject(new Error('Resposta inválida do helper em ' + action + ': ' + text.slice(0, 400)));
    });
  });
}

module.exports = {
  ACTIONS: [...ACTIONS],
  helper: PS1,
  run,
  info: (args, o) => run('info', args, o),
  windowList: (args, o) => run('window_list', args, o),
  windowFocus: (args, o) => run('window_focus', args, o),
  windowAction: (args, o) => run('window_action', args, o),
  screenshot: (args, o) => run('screenshot', args, o),
  ocr: (args, o) => run('ocr', args, o),
  mouseMove: (args, o) => run('mouse_move', args, o),
  mouseClick: (args, o) => run('mouse_click', args, o),
  mouseDrag: (args, o) => run('mouse_drag', args, o),
  mouseScroll: (args, o) => run('mouse_scroll', args, o),
  keyType: (args, o) => run('key_type', args, o),
  keyPress: (args, o) => run('key_press', args, o),
  keyState: (args, o) => run('key_state', args, o),
  clipboard: (args, o) => run('clipboard', args, o),
  uiFind: (args, o) => run('ui_find', args, o),
  uiInvoke: (args, o) => run('ui_invoke', args, o)
};

if (require.main === module) {
  const action = process.argv[2];
  let args = {};
  const raw = process.argv[3];
  if (raw) {
    try { args = JSON.parse(raw); }
    catch (error) { console.error('JSON de argumentos inválido: ' + error.message); process.exit(2); }
  }
  run(action, args)
    .then(result => { process.stdout.write(JSON.stringify(result, null, 2) + '\n'); })
    .catch(error => { console.error(error.message || String(error)); process.exit(1); });
}
