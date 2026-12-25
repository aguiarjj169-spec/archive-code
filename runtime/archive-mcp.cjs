#!/usr/bin/env node
// Servidor MCP nativo do Archive Code (stdio, JSON-RPC por linha). Roda no node embutido do Archive Code.
// Ferramentas: skills (list/search/get/router), sincronizacao de .opencode por projeto,
// memoria de projeto e scanner de padroes. Nao depende de executavel externo.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { spawn } = require('node:child_process');
const lib = require('./archive-skills.cjs');
const computerUse = require('./computer-use.cjs');
const screenStream = require('./screen-stream.cjs');

// ---------- Proxy do pacote SKW CRACKER V3 ----------
// O pacote e um servidor MCP ESM proprio (runtime/skw-cracker/dist/index.js). Em vez de
// registrar um segundo MCP no opencode.json, este servidor o inicia como filho e agrega
// as ferramentas dele a tools/list e tools/call. Se o filho falhar, as ferramentas nativas
// continuam funcionando e o erro do filho so aparece no stderr.
const SKW_ENTRY = path.join(__dirname, 'skw-cracker', 'dist', 'index.js');
const SKW_PREFIX = 'skw_';
const skw = {
  child: null,
  ready: null,
  nextId: 900000,
  pending: new Map(),
  tools: [],
  failed: null,
  buffer: ''
};

function skwWrite(message) {
  if (!skw.child || !skw.child.stdin || skw.child.killed) return false;
  try { skw.child.stdin.write(JSON.stringify(message) + '\n'); return true; } catch { return false; }
}

function skwRequest(method, params, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    if (!skw.child) return reject(new Error('SKW indisponível'));
    const id = ++skw.nextId;
    const timer = setTimeout(() => { skw.pending.delete(id); reject(new Error('SKW timeout em ' + method)); }, timeoutMs);
    if (timer.unref) timer.unref();
    skw.pending.set(id, { resolve: value => { clearTimeout(timer); resolve(value); }, reject: error => { clearTimeout(timer); reject(error); } });
    if (!skwWrite({ jsonrpc: '2.0', id, method, params })) {
      skw.pending.delete(id);
      clearTimeout(timer);
      reject(new Error('SKW fechado'));
    }
  });
}

function skwStart() {
  if (skw.ready) return skw.ready;
  if (!fs.existsSync(SKW_ENTRY)) { skw.failed = 'pacote SKW ausente em ' + SKW_ENTRY; skw.ready = Promise.resolve([]); return skw.ready; }
  skw.ready = new Promise(resolve => {
    let settled = false;
    const finish = list => { if (!settled) { settled = true; resolve(list); } };
    let child;
    try {
      child = spawn(process.execPath, [SKW_ENTRY], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, env: { ...process.env, ARCHIVE_SKW_PROXY: '1' } });
    } catch (error) {
      skw.failed = 'falha ao iniciar SKW: ' + (error?.message || error);
      return finish([]);
    }
    skw.child = child;
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      skw.buffer += chunk;
      let index;
      while ((index = skw.buffer.indexOf('\n')) >= 0) {
        const line = skw.buffer.slice(0, index).trim();
        skw.buffer = skw.buffer.slice(index + 1);
        if (!line) continue;
        let msg; try { msg = JSON.parse(line); } catch { continue; }
        if (msg.id !== undefined && msg.id !== null && (msg.result !== undefined || msg.error !== undefined)) {
          const waiter = skw.pending.get(msg.id);
          if (waiter) {
            skw.pending.delete(msg.id);
            if (msg.error) waiter.reject(new Error(msg.error.message || 'SKW erro')); else waiter.resolve(msg.result);
          }
        } else if (msg.id !== undefined && msg.id !== null && msg.method) {
          // Requisicao do filho para o cliente (sampling/roots): este proxy nao repassa.
          skwWrite({ jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'nao suportado no proxy' } });
        }
      }
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', chunk => { for (const line of String(chunk).split(/\r?\n/)) if (line.trim()) process.stderr.write('[skw-proxy] ' + line + '\n'); });
    const down = reason => {
      skw.failed = reason;
      for (const waiter of skw.pending.values()) waiter.reject(new Error(reason));
      skw.pending.clear();
      if (skw.child === child) skw.child = null;
      finish(skw.tools);
    };
    child.on('error', error => down('SKW erro: ' + (error?.message || error)));
    child.on('exit', (code, signal) => down('SKW encerrou (' + (code ?? signal) + ')'));
    (async () => {
      try {
        await skwRequest('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'archive-skills-proxy', version: '2.10.0' } }, 30000);
        skwWrite({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} });
        const listed = await skwRequest('tools/list', {}, 30000);
        const list = Array.isArray(listed?.tools) ? listed.tools : [];
        skw.tools = list.map(tool => ({
          ...tool,
          name: SKW_PREFIX + String(tool.name || '').replace(/^skw_/, ''),
          description: '[SKW CRACKER V3] ' + String(tool.description || '')
        })).filter(tool => tool.name.length > SKW_PREFIX.length);
        finish(skw.tools);
      } catch (error) {
        skw.failed = error?.message || String(error);
        finish([]);
      }
    })();
  });
  return skw.ready;
}

async function skwCall(originalName, args) {
  await skwStart();
  if (!skw.child) throw new Error('Pacote SKW indisponível: ' + (skw.failed || 'processo filho nao iniciado'));
  const result = await skwRequest('tools/call', { name: originalName, arguments: args || {} }, 300000);
  return result && typeof result === 'object' ? result : { content: [{ type: 'text', text: String(result ?? '') }] };
}

const argv = process.argv.slice(2);
const mcpIndex = argv.indexOf('--mcp');
const profile = mcpIndex >= 0 ? (argv[mcpIndex + 1] || 'all') : (process.env.ARCHIVE_MCP_PROFILE || 'all');
const KNOWN_PROFILES = ['full', 'kernel-only', 'hypervisor', 'usermode-esp', 'cracking', 'design', 'computer', 'minimal'];
const CATEGORY_RULES = {
  kernel: ['kernel', 'driver', 'ring0', 'ring-0', 'pte', 'byovd', 'callback', 'physical', 'hwid', 'object-handle', 'return-address', 'wdk', 'wdm'],
  hv: ['hypervisor', 'vmx', 'hvpp', 'bareflank', 'barevisor', 'hyperplatform', 'illusion', 'matrix', 'minivisor', 'ept', 'uefi'],
  cracking: ['crack', 'skw', 'keygen', 'license', 'licenca', 'deobfusc', 'dll-login', 'dll-proxy', 'server-protection', 'jailbreak', 'apk', 'android', 'asar', 'electron', 'aob', 'anti-debug', 'unpack', 'vm-', 'themida', 'vuln', 'security-fix', 'patcher', 'online-offline', 'drivers', 'driver_', 'cheat-programming', 'il2cpp'],
  re: ['reverse', 'rea-', 'ghidra', 'frida', 'deobfusc', 'il2cpp', 'session-compressor', 'smart-skill-router'],
  design: ['design', 'frontend', 'ui-ux', 'ui-animation', 'motion', 'gsap', 'framer', 'webgl', 'three', 'canvas', 'color', 'typography', 'astryx', 'impeccable', 'unslop', 'taste', 'nothing', 'animated', 'apple-', 'thox'],
  computer: ['computer-use']
};

function categoryOf(id) {
  const out = [];
  for (const [cat, pats] of Object.entries(CATEGORY_RULES)) if (pats.some(p => id.includes(p))) out.push(cat);
  return out.join(',') || 'general';
}

function rootOf(args) {
  return path.resolve(args?.root || process.env.OPENCODE_PROJECT_ROOT || process.cwd());
}

function memoryDir(root) {
  return path.join(root, '.archive', 'memory');
}

function guardMemoryPath(root, rel) {
  const dir = memoryDir(root);
  const target = path.resolve(dir, String(rel || ''));
  const base = path.resolve(dir);
  if (target !== base && !target.startsWith(base + path.sep)) throw new Error('Caminho fora de .archive/memory.');
  return target;
}

function formatSkills(list) {
  return list.map(s => `${s.id} [${categoryOf(s.id)}] ${s.bytes}B\n  ${s.description.replace(/\s+/g, ' ').slice(0, 240)}`).join('\n');
}

function getSkillCached(id) {
  const skill = lib.getSkill(id);
  if (!skill) throw new Error(`Skill não encontrada: ${id}`);
  return skill;
}

function scanPattern(samplePath, pattern, maxMatches) {
  const buf = fs.readFileSync(samplePath);
  const tokens = pattern.trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) throw new Error('Padrão vazio.');
  if (tokens.length > 512) throw new Error('Padrão longo demais (máx. 512 bytes).');
  const want = tokens.map(tok => {
    if (/^\?\?$/.test(tok) || /^\?x$/i.test(tok)) return null;
    if (!/^[0-9a-fA-F]{2}$/.test(tok)) throw new Error('Token inválido no padrão: ' + tok + ' (use hex de 2 dígitos, ?? ou ?x).');
    return parseInt(tok, 16);
  });
  const hits = [];
  const limit = Math.max(1, Math.min(200, Number(maxMatches) || 20));
  if (tokens.length > buf.length) return { pattern: tokens.join(' '), matches: [] };
  outer: for (let i = 0; i <= buf.length - tokens.length; i++) {
    for (let j = 0; j < tokens.length; j++) {
      const w = want[j];
      if (w !== null && buf[i + j] !== w) continue outer;
    }
    hits.push({ offset: i, hex: '0x' + i.toString(16) });
    if (hits.length >= limit) break;
  }
  return { sample: samplePath, size: buf.length, pattern: tokens.join(' '), count: hits.length, matches: hits };
}

const tools = [
  {
    name: 'skill_list',
    description: 'Lista as skills nativas do Archive Code (id, categoria, tamanho, descrição). Filtra por profile ou category.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {
      profile: { type: 'string', enum: KNOWN_PROFILES },
      category: { type: 'string', enum: ['kernel', 'hv', 'cracking', 're'] }
    } }
  },
  {
    name: 'skill_search',
    description: 'Busca por pontuação nas skills do Archive Code (id/descrição/gatilhos).',
    inputSchema: { type: 'object', additionalProperties: false, required: ['query'], properties: {
      query: { type: 'string' }, limit: { type: 'integer', minimum: 1, maximum: 25, default: 8 }
    } }
  },
  {
    name: 'skill_get',
    description: 'Carrega o corpo de uma skill, opcionalmente cortando em uma seção ## e limitando bytes.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['id'], properties: {
      id: { type: 'string' }, section: { type: 'string' }, maxBytes: { type: 'integer', default: 32768 }
    } }
  },
  {
    name: 'skill_router_suggest',
    description: 'Roteia uma tarefa: retorna as skills mais adequadas em ordem (primária primeiro) com pontuação.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['task'], properties: { task: { type: 'string' } } }
  },
  {
    name: 'profile_list',
    description: 'Lista os perfis conhecidos de skills do Archive Code com contagem e ids.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {} }
  },
  {
    name: 'project_sync',
    description: 'Sincroniza as skills nativas e o MCP unico archive-skills (nativo + SKW) dentro de <root>/.opencode (idempotente).',
    inputSchema: { type: 'object', additionalProperties: false, properties: { root: { type: 'string' } } }
  },
  {
    name: 'memory_list',
    description: 'Lista arquivos em <root>/.archive/memory com tamanhos.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { root: { type: 'string' } } }
  },
  {
    name: 'memory_read',
    description: 'Lê um arquivo dentro de <root>/.archive/memory (caminho protegido).',
    inputSchema: { type: 'object', additionalProperties: false, required: ['path'], properties: { root: { type: 'string' }, path: { type: 'string' } } }
  },
  {
    name: 'memory_write',
    description: 'Escreve ou acrescenta conteúdo em um arquivo dentro de <root>/.archive/memory (caminho protegido).',
    inputSchema: { type: 'object', additionalProperties: false, required: ['path', 'content'], properties: { root: { type: 'string' }, path: { type: 'string' }, content: { type: 'string' }, append: { type: 'boolean', default: false } } }
  },
  {
    name: 'memory_search',
    description: 'Busca texto (case-insensitive) nos arquivos de <root>/.archive/memory.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['query'], properties: { root: { type: 'string' }, query: { type: 'string' }, maxResults: { type: 'integer', minimum: 1, maximum: 100, default: 20 } } }
  },
  {
    name: 're_scan_pattern',
    description: 'Procura um padrão hex com curingas (?? ou ?x) em um arquivo de amostra e retorna offsets decimais e hex.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['sample', 'pattern'], properties: { root: { type: 'string' }, sample: { type: 'string' }, pattern: { type: 'string' }, maxMatches: { type: 'integer', minimum: 1, maximum: 200, default: 20 } } }
  },

  // ---------- Computer Use: visão da tela + mouse/teclado/janelas/UI Automation ----------
  {
    name: 'screen_info',
    description: 'Computer-use: resolução da tela virtual/principal, monitores, cursor atual, janela em foco e DPI.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {} }
  },
  {
    name: 'screen_stream_start',
    description: 'Computer-use (visão em tempo real): inicia um stream contínuo da tela em processo persistente (JPEG a fps configurável, servido em 127.0.0.1). Depois use screen_look/screen_burst/screen_watch para ver o frame mais recente sem spawnar captura por ação. Reutiliza o stream ativo.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {
      fps: { type: 'integer', minimum: 1, maximum: 30, default: 15 },
      scale: { type: 'number', minimum: 0.1, maximum: 1, default: 0.75 },
      quality: { type: 'integer', minimum: 10, maximum: 95, default: 70 },
      idleTimeoutSec: { type: 'integer', minimum: 30, maximum: 7200, default: 900 }
    } }
  },
  {
    name: 'screen_stream_stop',
    description: 'Computer-use (visão em tempo real): encerra o processo do stream de tela.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {} }
  },
  {
    name: 'screen_stream_status',
    description: 'Computer-use (visão em tempo real): estado do stream (rodando, porta, fps, seq, idade do último frame, erros, URL MJPEG).',
    inputSchema: { type: 'object', additionalProperties: false, properties: {} }
  },
  {
    name: 'screen_look',
    description: 'Computer-use (visão em tempo real): devolve o último frame JPEG já capturado pelo stream (baixa latência, sem spawn por ação), com idade do frame, dimensões e seq. Aceita region {x,y,width,height} em pixels reais da tela e scale/quality para recorte fino. Chame antes e depois de cada ação para o loop observar→agir→verificar.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {
      region: { type: 'object', properties: { x: { type: 'integer' }, y: { type: 'integer' }, width: { type: 'integer' }, height: { type: 'integer' } }, required: ['x', 'y', 'width', 'height'] },
      scale: { type: 'number', minimum: 0.1, maximum: 1 },
      quality: { type: 'integer', minimum: 10, maximum: 100 }
    } }
  },
  {
    name: 'screen_burst',
    description: 'Computer-use (visão em tempo real): captura N frames rápidos do stream (ex.: animação, queda, movimento de jogo) em intervalo configurável e devolve as imagens em sequência.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {
      frames: { type: 'integer', minimum: 1, maximum: 12, default: 4 },
      intervalMs: { type: 'integer', minimum: 20, maximum: 3000, default: 120 },
      region: { type: 'object', properties: { x: { type: 'integer' }, y: { type: 'integer' }, width: { type: 'integer' }, height: { type: 'integer' } }, required: ['x', 'y', 'width', 'height'] },
      scale: { type: 'number', minimum: 0.1, maximum: 1 },
      quality: { type: 'integer', minimum: 10, maximum: 100 }
    } }
  },
  {
    name: 'screen_watch',
    description: 'Computer-use (visão em tempo real): observa a tela por uma janela de tempo (até 15 s) e devolve apenas os frames em que a imagem mudou (seq novo), com o instante de cada mudança — para esperar animação, transição, carregamento ou reação do jogo.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {
      durationMs: { type: 'integer', minimum: 100, maximum: 15000, default: 3000 },
      intervalMs: { type: 'integer', minimum: 40, maximum: 5000, default: 250 },
      maxFrames: { type: 'integer', minimum: 1, maximum: 24, default: 12 },
      region: { type: 'object', properties: { x: { type: 'integer' }, y: { type: 'integer' }, width: { type: 'integer' }, height: { type: 'integer' } }, required: ['x', 'y', 'width', 'height'] },
      scale: { type: 'number', minimum: 0.1, maximum: 1 },
      quality: { type: 'integer', minimum: 10, maximum: 100 }
    } }
  },
  {
    name: 'screen_capture',
    description: 'Computer-use: captura a tela (mode=screen|monitor|window|region) em PNG, devolve a imagem e o caminho salvo. Use title/hwnd/pid para janela, region {x,y,width,height} para recorte e scale (0.1–1) para reduzir. Para loop contínuo prefira screen_stream_start + screen_look.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {
      mode: { type: 'string', enum: ['screen', 'monitor', 'window', 'region'], default: 'screen' },
      title: { type: 'string' }, hwnd: { type: 'number' }, pid: { type: 'integer' },
      monitor: { type: 'integer', minimum: 0 },
      region: { type: 'object', properties: { x: { type: 'integer' }, y: { type: 'integer' }, width: { type: 'integer' }, height: { type: 'integer' } }, required: ['x', 'y', 'width', 'height'] },
      path: { type: 'string' }, scale: { type: 'number', minimum: 0.1, maximum: 1, default: 1 },
      method: { type: 'string', enum: ['screen', 'print'], default: 'screen' },
      inline: { type: 'boolean', default: true }
    } }
  },
  {
    name: 'screen_ocr',
    description: 'Computer-use: OCR do Windows sobre a tela/janela/região; devolve o texto e as linhas com palavras e coordenadas (x,y,width,height) para clicar no alvo.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {
      mode: { type: 'string', enum: ['screen', 'window', 'region'], default: 'screen' },
      title: { type: 'string' }, hwnd: { type: 'number' }, pid: { type: 'integer' },
      region: { type: 'object', properties: { x: { type: 'integer' }, y: { type: 'integer' }, width: { type: 'integer' }, height: { type: 'integer' } }, required: ['x', 'y', 'width', 'height'] },
      scale: { type: 'number', minimum: 1, maximum: 4, default: 1.5 }
    } }
  },
  {
    name: 'window_list',
    description: 'Computer-use: lista janelas visíveis com hwnd, pid, processo, título, retângulo, minimizada/maximizada e se está em foco.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { limit: { type: 'integer', minimum: 0, maximum: 400, default: 80 } } }
  },
  {
    name: 'window_focus',
    description: 'Computer-use: traz para frente e foca uma janela por hwnd, pid ou trecho do título.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { hwnd: { type: 'number' }, pid: { type: 'integer' }, title: { type: 'string' } } }
  },
  {
    name: 'window_action',
    description: 'Computer-use: minimiza, maximiza, restaura ou fecha uma janela por hwnd, pid ou título.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { hwnd: { type: 'number' }, pid: { type: 'integer' }, title: { type: 'string' }, action: { type: 'string', enum: ['minimize', 'maximize', 'restore', 'close'] }, waitMs: { type: 'integer', minimum: 0, maximum: 5000, default: 350 } }, required: ['action'] }
  },
  {
    name: 'mouse_move',
    description: 'Computer-use: move o cursor para x,y absolutos ou por deslocamento dx,dy. human=true usa curva de Bézier, ease-in-out e micro-jitter (movimento com assinatura humana).',
    inputSchema: { type: 'object', additionalProperties: false, properties: { x: { type: 'integer' }, y: { type: 'integer' }, dx: { type: 'integer' }, dy: { type: 'integer' }, human: { type: 'boolean', default: false } } }
  },
  {
    name: 'mouse_click',
    description: 'Computer-use: clica em x,y (ou na posição atual) com botão left/right/middle e count cliques. human=true move em curva, varia a duração do clique e o intervalo; use human=true em jogos/alvos que detectam automação.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { x: { type: 'integer' }, y: { type: 'integer' }, button: { type: 'string', enum: ['left', 'right', 'middle'], default: 'left' }, count: { type: 'integer', minimum: 1, maximum: 5, default: 1 }, intervalMs: { type: 'integer', minimum: 20, maximum: 1000, default: 70 }, human: { type: 'boolean', default: false } } }
  },
  {
    name: 'mouse_drag',
    description: 'Computer-use: arrasta o mouse de (fromX,fromY) até (toX,toY). human=true usa trajetória com ease e jitter.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['fromX', 'fromY', 'toX', 'toY'], properties: { fromX: { type: 'integer' }, fromY: { type: 'integer' }, toX: { type: 'integer' }, toY: { type: 'integer' }, button: { type: 'string', enum: ['left', 'right', 'middle'], default: 'left' }, durationMs: { type: 'integer', minimum: 50, maximum: 5000, default: 400 }, human: { type: 'boolean', default: false } } }
  },
  {
    name: 'mouse_scroll',
    description: 'Computer-use: rola a roda do mouse em x,y; amount positivo sobe, negativo desce (limite ±60). human=true rola em passos irregulares.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['amount'], properties: { x: { type: 'integer' }, y: { type: 'integer' }, amount: { type: 'integer', minimum: -60, maximum: 60 }, human: { type: 'boolean', default: false } } }
  },
  {
    name: 'keyboard_type',
    description: 'Computer-use: digita texto Unicode (acentos incluídos) na janela em foco; use \\n para Enter e \\t para Tab. human=true usa ritmo irregular com pausas em espaços/pontuação (padrão de digitação humana).',
    inputSchema: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string' }, delayMs: { type: 'integer', minimum: 0, maximum: 200, default: 4 }, human: { type: 'boolean', default: false } } }
  },
  {
    name: 'keyboard_key',
    description: 'Computer-use: pressiona tecla ou combinação (ex.: "enter", "ctrl+s", "f5", ["alt","f4"]); repeat e holdMs. human=true varia o tempo de pressionar e as pausas.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['keys'], properties: { keys: { anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] }, repeat: { type: 'integer', minimum: 1, maximum: 20, default: 1 }, holdMs: { type: 'integer', minimum: 0, maximum: 2000, default: 35 }, human: { type: 'boolean', default: false } } }
  },
  {
    name: 'keyboard_state',
    description: 'Computer-use: segura (state=down) ou solta (state=up) teclas por scancode, para andar/segurar botão em jogos. Sempre solte no fim.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['keys', 'state'], properties: { keys: { anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] }, state: { type: 'string', enum: ['down', 'up'] } } }
  },
  {
    name: 'clipboard',
    description: 'Computer-use: lê (op=get) ou define (op=set, text) o clipboard do Windows.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { op: { type: 'string', enum: ['get', 'set'], default: 'get' }, text: { type: 'string' } } }
  },
  {
    name: 'ui_find',
    description: 'Computer-use: enumera controles de UI Automation (nome, tipo, automationId, retângulo, centro, padrões) na janela em foco, por janela ou no desktop inteiro.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {
      hwnd: { type: 'number' }, pid: { type: 'integer' }, title: { type: 'string' }, allWindows: { type: 'boolean', default: false },
      query: { type: 'string' }, name: { type: 'string' }, controlType: { type: 'string' },
      maxElements: { type: 'integer', minimum: 1, maximum: 400, default: 120 }, maxDepth: { type: 'integer', minimum: 1, maximum: 12, default: 8 }
    } }
  },
  {
    name: 'ui_invoke',
    description: 'Computer-use: aciona um controle de UI Automation (name/query/controlType/index) via ValuePattern/Invoke/SelectionItem/Toggle/ExpandCollapse ou clique no centro como último recurso.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {
      hwnd: { type: 'number' }, pid: { type: 'integer' }, title: { type: 'string' },
      name: { type: 'string' }, query: { type: 'string' }, controlType: { type: 'string' }, value: { type: 'string' }, index: { type: 'integer', minimum: 0, default: 0 }
    } }
  }
];

function textResult(text) {
  return { content: [{ type: 'text', text }] };
}

const CU_ACTIONS = {
  screen_info: 'info', window_list: 'window_list', window_focus: 'window_focus', window_action: 'window_action',
  screen_ocr: 'ocr', mouse_move: 'mouse_move', mouse_click: 'mouse_click', mouse_drag: 'mouse_drag', mouse_scroll: 'mouse_scroll',
  keyboard_type: 'key_type', keyboard_key: 'key_press', keyboard_state: 'key_state', clipboard: 'clipboard',
  ui_find: 'ui_find', ui_invoke: 'ui_invoke'
};

async function captureResult(args = {}) {
  const requested = typeof args.path === 'string' && args.path.trim() ? args.path.trim() : '';
  const tempDir = path.join(require('node:os').tmpdir(), 'archive-computer-use');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const target = requested || path.join(tempDir, `screen-${stamp}.png`);
  const params = { ...args, path: target };
  delete params.inline;
  const shot = await computerUse.run('screenshot', params, { timeoutMs: 60000 });
  const bytes = fs.statSync(shot.path).size;
  const meta = { ...shot, bytes, inline: false };
  const content = [];
  if (args.inline !== false && bytes <= 6 * 1024 * 1024) {
    content.push({ type: 'image', data: fs.readFileSync(shot.path).toString('base64'), mimeType: 'image/png' });
    meta.inline = true;
  }
  meta.hint = 'Coordenadas da imagem = pixels da tela * scale quando scale < 1; para clicar use x_imagem / scale + origem da captura.';
  content.push({ type: 'text', text: JSON.stringify(meta) });
  return { content };
}

function streamFrameContent(shot, extra = {}) {
  const data = shot.buffer.toString('base64');
  const meta = { ...(shot.meta || {}), ...extra };
  meta.hint = 'Imagem JPEG = frame do stream contínuo; se region+scale foram usados, x na imagem = (x_tela - region.x) * scale.';
  return [
    { type: 'image', data, mimeType: 'image/jpeg' },
    { type: 'text', text: JSON.stringify(meta) }
  ];
}

async function streamResult(kind, args = {}) {
  if (kind === 'start') {
    const info = await screenStream.start(args);
    return textResult(JSON.stringify({ ...info, streamUrl: 'http://127.0.0.1:' + info.port + '/stream', reuse: info.reused ? 'screen_look/screen_burst/screen_watch usam este stream' : undefined }));
  }
  if (kind === 'stop') return textResult(JSON.stringify(await screenStream.stop()));
  if (kind === 'status') return textResult(JSON.stringify(await screenStream.status()));
  if (kind === 'look') {
    const shot = await screenStream.frame(args);
    return { content: streamFrameContent(shot) };
  }
  if (kind === 'burst') {
    const res = await screenStream.burst(args);
    const content = [];
    for (const shot of res.frames) content.push(...streamFrameContent(shot, { index: shot.index }));
    content.push({ type: 'text', text: JSON.stringify({ kind: 'burst', count: res.count, intervalMs: res.intervalMs, frames: res.frames.map(f => ({ index: f.index, seq: f.meta.seq, frameAgeMs: f.meta.frameAgeMs, bytes: f.meta.bytes })) }) });
    return { content };
  }
  if (kind === 'watch') {
    const res = await screenStream.watch(args);
    const content = [];
    for (const shot of res.frames) content.push(...streamFrameContent(shot, { index: shot.index, offsetMs: shot.offsetMs }));
    content.push({ type: 'text', text: JSON.stringify({ kind: 'watch', durationMs: res.durationMs, intervalMs: res.intervalMs, count: res.count, frames: res.frames.map(f => ({ index: f.index, offsetMs: f.offsetMs, seq: f.meta.seq, frameAgeMs: f.meta.frameAgeMs })) }) });
    return { content };
  }
  throw new Error('Stream desconhecido: ' + kind);
}

async function callTool(name, args = {}) {
  if (name === 'screen_stream_start') return streamResult('start', args);
  if (name === 'screen_stream_stop') return streamResult('stop', args);
  if (name === 'screen_stream_status') return streamResult('status', args);
  if (name === 'screen_look') return streamResult('look', args);
  if (name === 'screen_burst') return streamResult('burst', args);
  if (name === 'screen_watch') return streamResult('watch', args);
  if (name === 'screen_capture') return captureResult(args);
  if (CU_ACTIONS[name]) {
    const result = await computerUse.run(CU_ACTIONS[name], args);
    return textResult(typeof result === 'string' ? result : JSON.stringify(result));
  }
  switch (name) {
    case 'skill_list': {
      if (args.profile && !KNOWN_PROFILES.includes(args.profile)) throw new Error('Perfil desconhecido: ' + args.profile);
      const list = lib.loadSkills().filter(s => (!args.profile || lib.inProfile(s.id, args.profile)) && (!args.category || categoryOf(s.id).split(',').includes(args.category)));
      return textResult(`${list.length} skill(s) no perfil ${args.profile || 'all'}:\n` + formatSkills(list));
    }
    case 'skill_search': {
      const hits = lib.searchSkills(args.query, args.limit || 8);
      if (!hits.length) return textResult('Nenhuma skill corresponde à busca: ' + args.query);
      return textResult(hits.map(h => `${h.score}\t${h.skill.id}\t${h.skill.description.replace(/\s+/g, ' ').slice(0, 180)}`).join('\n'));
    }
    case 'skill_get': {
      const skill = getSkillCached(args.id);
      const sliced = lib.sliceSection(skill.text, args.section);
      let body = sliced.body;
      const maxBytes = Math.max(512, Math.min(512000, Number(args.maxBytes) || 32768));
      let truncated = false;
      if (Buffer.byteLength(body, 'utf8') > maxBytes) {
        const buf = Buffer.from(body, 'utf8').subarray(0, maxBytes);
        body = buf.toString('utf8').replace(/\uFFFD+$/, '');
        truncated = true;
      }
      const header = `# skill: ${skill.id}${sliced.section ? ' — seção: ' + sliced.section : ''} — ${Buffer.byteLength(body, 'utf8')}B${truncated ? ' (truncado em ' + maxBytes + 'B)' : ''}\n\n`;
      return textResult(header + body);
    }
    case 'skill_router_suggest': {
      const hits = lib.searchSkills(args.task, 8);
      if (!hits.length) return textResult('Sem correspondência direta; comece por smart-skill-router e escolha pela descrição.');
      return textResult(hits.map((h, i) => `${i + 1}. ${h.skill.id} (score ${h.score})${i === 0 ? ' — PRIMÁRIA' : ' — companheira'}\n   ${h.skill.description.replace(/\s+/g, ' ').slice(0, 200)}`).join('\n'));
    }
    case 'profile_list': {
      const lines = KNOWN_PROFILES.map(p => {
        const ids = lib.loadSkills().filter(s => lib.inProfile(s.id, p)).map(s => s.id);
        return `${p} (${ids.length}): ${ids.join(', ')}`;
      });
      return textResult(lines.join('\n'));
    }
    case 'project_sync': {
      const res = lib.syncProject(rootOf(args));
      return textResult(JSON.stringify(res, null, 2));
    }
    case 'memory_list': {
      const root = rootOf(args); const dir = memoryDir(root);
      if (!fs.existsSync(dir)) return textResult('Memória vazia: ' + dir);
      const out = [];
      const walk = (d, rel) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const r = rel ? rel + '/' + e.name : e.name; if (e.isDirectory()) walk(path.join(d, e.name), r); else out.push(`${fs.statSync(path.join(d, e.name)).size}\t${r}`); } };
      walk(dir, '');
      return textResult(out.join('\n') || 'Memória vazia.');
    }
    case 'memory_read': {
      const target = guardMemoryPath(rootOf(args), args.path);
      if (!fs.existsSync(target)) throw new Error('Arquivo não encontrado: ' + args.path);
      return textResult(fs.readFileSync(target, 'utf8'));
    }
    case 'memory_write': {
      const target = guardMemoryPath(rootOf(args), args.path);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      if (args.append) fs.appendFileSync(target, String(args.content ?? '')); else fs.writeFileSync(target, String(args.content ?? ''));
      return textResult('OK: ' + path.relative(rootOf(args), target));
    }
    case 'memory_search': {
      const root = rootOf(args); const dir = memoryDir(root);
      if (!fs.existsSync(dir)) return textResult('Memória vazia.');
      const q = String(args.query || '').toLowerCase(); const max = Math.max(1, Math.min(100, Number(args.maxResults) || 20)); const out = [];
      const walk = (d, rel) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const r = rel ? rel + '/' + e.name : e.name; const full = path.join(d, e.name); if (e.isDirectory()) walk(full, r); else if (out.length < max) { const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/); lines.forEach((line, idx) => { if (out.length < max && line.toLowerCase().includes(q)) out.push(`${r}:${idx + 1}: ${line.slice(0, 240)}`); }); } } };
      walk(dir, '');
      return textResult(out.join('\n') || 'Nada encontrado.');
    }
    case 're_scan_pattern': {
      const root = rootOf(args);
      const sample = path.isAbsolute(args.sample) ? args.sample : path.resolve(root, args.sample);
      if (!fs.existsSync(sample)) throw new Error('Amostra não encontrada: ' + sample);
      return textResult(JSON.stringify(scanPattern(sample, String(args.pattern || ''), args.maxMatches), null, 2));
    }
    default:
      throw new Error('Ferramenta desconhecida: ' + name);
  }
}

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

// tools/list e tools/call passam pelo proxy SKW: as 18 ferramentas do pacote entram
// com prefixo skw_ e o tools/call devolve o nome original ao servidor filho.
async function handle(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;
  if (method && method.startsWith('notifications/')) return;
  if (id === undefined || id === null) return;
  try {
    if (method === 'initialize') {
      send({ jsonrpc: '2.0', id, result: {
        protocolVersion: params?.protocolVersion || '2024-11-05',
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'archive-skills', version: '2.10.0' },
        instructions: `Archive Code: MCP unico (perfil ${profile}) com as ferramentas nativas e o pacote SKW CRACKER V3 (prefixo skw_). Use skill_router_suggest para rotear a tarefa, skill_get para carregar o corpo da skill escolhida, project_sync para sincronizar <projeto>/.opencode, memory_* para a memoria do projeto e as ferramentas skw_* para crack e engenharia reversa (skw_crackear e a porta de entrada).`
      } });
    } else if (method === 'ping') {
      send({ jsonrpc: '2.0', id, result: {} });
    } else if (method === 'tools/list') {
      let merged = tools;
      try {
        const skwTools = await skwStart();
        if (skwTools.length) merged = tools.concat(skwTools);
        else if (skw.failed) process.stderr.write('[archive-mcp] SKW indisponivel: ' + skw.failed + '\n');
      } catch (error) {
        process.stderr.write('[archive-mcp] SKW indisponivel: ' + (error?.message || String(error)) + '\n');
      }
      send({ jsonrpc: '2.0', id, result: { tools: merged } });
    } else if (method === 'tools/call') {
      const name = params?.name;
      const args = params?.arguments || {};
      return Promise.resolve()
        .then(() => {
          if (typeof name === 'string' && name.startsWith(SKW_PREFIX) && !tools.some(tool => tool.name === name)) {
            return skwCall(name.slice(SKW_PREFIX.length), args);
          }
          return callTool(name, args);
        })
        .then(result => send({ jsonrpc: '2.0', id, result }))
        .catch(error => send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: 'Erro: ' + (error?.message || String(error)) }], isError: true } }));
    } else if (method === 'prompts/list') {
      send({ jsonrpc: '2.0', id, result: { prompts: [] } });
    } else if (method === 'resources/list') {
      send({ jsonrpc: '2.0', id, result: { resources: [] } });
    } else {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Método não suportado: ' + method } });
    }
  } catch (error) {
    send({ jsonrpc: '2.0', id, error: { code: -32603, message: error?.message || String(error) } });
  }
}

// Encerra quando o stdin fecha E todas as respostas pendentes (proxy SKW, ferramentas)
// ja foram emitidas; sem isso um cliente em lote perde tools/list e tools/call.
let closed = false;
let inFlight = 0;
function finishIfClosed() {
  if (!closed || inFlight > 0) return;
  try { if (skw.child) skw.child.kill(); } catch {}
  process.exit(0);
}
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', line => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let msg;
  try { msg = JSON.parse(trimmed); } catch { process.stderr.write('[archive-mcp] linha JSON inválida ignorada\n'); return; }
  inFlight++;
  handle(msg).catch(error => {
    const id = msg && typeof msg === 'object' && msg.id !== undefined && msg.id !== null ? msg.id : null;
    if (id !== null) send({ jsonrpc: '2.0', id, error: { code: -32603, message: error?.message || String(error) } });
  }).finally(() => {
    inFlight--;
    finishIfClosed();
  });
});
rl.on('close', () => {
  closed = true;
  finishIfClosed();
});
process.on('exit', () => { try { if (skw.child) skw.child.kill(); } catch {} });
if (process.env.ARCHIVE_SKW_PROXY !== '1') skwStart();
process.stderr.write(`[archive-mcp:${profile}] pronto (${tools.length} ferramentas nativas, ${lib.loadSkills().length} skills, proxy SKW)\n`);
