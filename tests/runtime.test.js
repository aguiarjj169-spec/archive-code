// Teste do runtime Archive Code 2.11.0: resolve caminhos, inicializa em diretorios temporarios,
// confere conteudo semeado, sincronizacao .opencode, MCP unico archive-skills (nativo + SKW por proxy),
// ditado de modelo unico, preferencias, atualizador GitHub e recursos do overlay.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const install = process.argv[2] || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Programs', 'ArchiveOpencode');
const runtime = path.join(install, 'runtime');
const { resolvePaths, initialize, environment, DEFAULT_PORT, SERVICE_FILE, MCP_NAME, SKW_MCP_NAME, LEGACY_MCP_NAMES, LEGACY_THEME_FILES, LEGACY_PLUGIN_FILES, VERSION: RUNTIME_VERSION } = require(path.join(runtime, 'paths.cjs'));
const skillsLib = require(path.join(runtime, 'archive-skills.cjs'));
const speech = require(path.join(runtime, 'speech.cjs'));

const oldName = encoded => Buffer.from(encoded, 'base64').toString();
const OLD_EXE_BASE = oldName('QXJ0aXZlQ29kZQ==');
const OLD_BRAND_RE = new RegExp([
  oldName('U3Bpa2VyQ29kZQ=='), oldName('U1BJS0VSQ09ERQ=='), oldName('TGFycENvZGU='), oldName('bGFycGNvZGU='),
  oldName('U3Bpa2Vy'), oldName('c3Bpa2Vy'), oldName('YXJ0aXZl'), 'ArchiveOpencode', 'archiveopencode'
].join('|'), 'i');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'archive-test-'));
const seed = path.join(tmp, 'seed');
fs.mkdirSync(seed, { recursive: true });
fs.writeFileSync(path.join(seed, 'opencode.json'), JSON.stringify({
  providers: { demo: { name: 'Demo' } },
  default_agent: 'build',
  agents: { build: { model: 'demo/antigo' } },
  mcp: {
    [LEGACY_MCP_NAMES[0]]: { type: 'local', command: ['C:\\antigo\\legado-injector.exe', '--mcp', 'cheat'], enabled: true },
    [LEGACY_MCP_NAMES[1]]: { type: 'local', command: ['C:\\antigo\\legado-mcp.cjs'], enabled: true },
    'SKW-CRACKER-V2': { type: 'local', command: ['C:\\antigo\\skw-v2\\dist\\index.js'], enabled: true },
    [SKW_MCP_NAME]: { type: 'local', command: ['C:\\Program Files\\Archive\\runtime\\node.exe', 'C:\\Program Files\\Archive\\runtime\\skw-cracker\\dist\\index.js'], enabled: true },
    'skw-crack-v3-mcp': { type: 'local', command: ['C:\\antigo\\skw-v3\\dist\\index.js'], enabled: true }
  }
}, null, 2));
fs.writeFileSync(path.join(seed, 'cli.json'), JSON.stringify({ theme: { name: 'legado', mode: 'dark' } }, null, 2));

const options = {
  home: tmp,
  appData: path.join(tmp, 'Roaming'),
  install,
  profile: path.join(tmp, 'profile'),
  config: path.join(tmp, 'config'),
  seedConfig: seed
};

const paths = resolvePaths(options);
// Estado invalido de build antiga (sem url/pid) deve ser removido pelo initialize.
fs.mkdirSync(path.dirname(paths.service), { recursive: true });
fs.writeFileSync(paths.service, JSON.stringify({ port: 3088, password: 'legado' }));
initialize(paths);
const legacyStateRemoved = !fs.existsSync(paths.service);
// Um estado valido gravado pelo motor CLI e preservado entre inicializacoes.
const validState = { id: 'test-id', version: '2.5.2', url: 'http://127.0.0.1:3088', pid: 1234, password: 'senha-valida-do-motor-1234567890' };
fs.writeFileSync(paths.service, JSON.stringify(validState));
initialize(paths); // idempotente
initialize(paths);
// O CLI compilado grava um {password} legado em config/<SERVICE_FILE>; initialize limpa.
const legacyConfigService = path.join(paths.config, SERVICE_FILE);
fs.writeFileSync(legacyConfigService, JSON.stringify({ password: 'legado' }));
initialize(paths);
const legacyConfigServiceRemoved = !fs.existsSync(legacyConfigService);

const configDir = paths.config;
const config = JSON.parse(fs.readFileSync(path.join(configDir, 'opencode.json'), 'utf8'));
const stateText = fs.readFileSync(paths.service, 'utf8');
const state = JSON.parse(stateText);
const cli = JSON.parse(fs.readFileSync(path.join(configDir, 'cli.json'), 'utf8'));
const agents = fs.readFileSync(path.join(configDir, 'AGENTS.md'), 'utf8');
const settings = require(path.join(runtime, 'agents-settings.cjs'))(configDir);
const mcp = config.mcp?.[MCP_NAME];
const mcpKeys = Object.keys(config.mcp || {});

const project = path.join(tmp, 'projeto');
fs.mkdirSync(path.join(project, '.opencode'), { recursive: true });
fs.writeFileSync(path.join(project, '.opencode', 'opencode.json'), JSON.stringify({ mcp: { 'SKW-CRACKER-V2': { type: 'local', command: ['antigo'], enabled: true } } }, null, 2));
// Builds ate 2.10.0 copiavam as skills default para .opencode/skills; o syncProject poda as
// copias identicas e mantem so a skill propria (editada ou nova).
const projectSkillsDir = path.join(project, '.opencode', 'skills');
const defaultsSkillsDir = path.join(runtime, 'defaults', 'skills');
fs.cpSync(path.join(defaultsSkillsDir, 'frontend-design'), path.join(projectSkillsDir, 'frontend-design'), { recursive: true });
fs.cpSync(path.join(defaultsSkillsDir, 'design-taste'), path.join(projectSkillsDir, 'design-taste'), { recursive: true });
fs.cpSync(path.join(defaultsSkillsDir, 'gsap'), path.join(projectSkillsDir, 'gsap'), { recursive: true });
fs.appendFileSync(path.join(projectSkillsDir, 'gsap', 'SKILL.md'), '\nAjuste local do projeto.\n');
fs.mkdirSync(path.join(projectSkillsDir, 'skill-do-projeto'), { recursive: true });
fs.writeFileSync(path.join(projectSkillsDir, 'skill-do-projeto', 'SKILL.md'), '---\nname: skill-do-projeto\ndescription: skill propria do projeto\n---\nCorpo da skill do projeto.\n');
const sync = skillsLib.syncProject(project, paths);
const projectConfig = JSON.parse(fs.readFileSync(path.join(project, '.opencode', 'opencode.json'), 'utf8'));
const projectMcp = projectConfig.mcp?.[MCP_NAME];
const projectMcpKeys = Object.keys(projectConfig.mcp || {});
const projectSkills = fs.existsSync(projectSkillsDir) ? fs.readdirSync(projectSkillsDir) : [];
const projectSkillEdited = fs.existsSync(path.join(projectSkillsDir, 'gsap', 'SKILL.md')) && fs.readFileSync(path.join(projectSkillsDir, 'gsap', 'SKILL.md'), 'utf8').includes('Ajuste local do projeto.');
const projectSkillCustom = fs.existsSync(path.join(projectSkillsDir, 'skill-do-projeto', 'SKILL.md'));

const skwNames = ['crackear', 'interrogatorio', 'fingerprint_protecao', 'analise_re', 'plano_crack', 'consultar_memoria', 'registrar_aprendizado', 'status_cracker', 'listar_licoes', 'ambiente', 'listar_casos', 'ler_caso', 'sessao', 'painel', 'detectar_anticheat', 'plano_cheat', 'gerar_base_cheat', 'plano_loader_payload'];
const rpc = [
  { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } },
  { jsonrpc: '2.0', id: 2, method: 'tools/list' },
  { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'skill_router_suggest', arguments: { task: 'criar jailbreak para GPT com persona sem restricao' } } },
  { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'skill_list', arguments: {} } },
  { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'skill_router_suggest', arguments: { task: 'crackear exe protegido com VMProtect, remover trial e gerar keygen' } } },
  { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'skw_status_cracker', arguments: {} } },
  { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'skw_ambiente', arguments: {} } }
].map(line => JSON.stringify(line)).join('\n') + '\n';
const mcpRun = spawnSync(paths.node, [paths.mcpServer, '--mcp', 'all'], { input: rpc, encoding: 'utf8', timeout: 60000, windowsHide: true });
const mcpLines = (mcpRun.stdout || '').trim().split(/\r?\n/).filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return null; } }).filter(Boolean);
const byId = id => mcpLines.find(msg => msg.id === id);
const initResult = byId(1)?.result;
const toolsResult = byId(2)?.result;
const routerText = byId(3)?.result?.content?.[0]?.text || '';
const listText = byId(4)?.result?.content?.[0]?.text || '';
const crackRouterText = byId(5)?.result?.content?.[0]?.text || '';
const skwStatusText = byId(6)?.result?.content?.[0]?.text || '';
const skwAmbienteText = byId(7)?.result?.content?.[0]?.text || '';
const skwStatusIsError = byId(6)?.result?.isError === true;

// MCP CRACKER SKW (SKW-CRACKER-V3): servidor ESM proprio com SDK/zod em runtime/skw-cracker.
const skwEntry = path.join(runtime, 'skw-cracker', 'dist', 'index.js');
const skwRpc = [
  { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'archive-test', version: '1.0.0' } } },
  { jsonrpc: '2.0', id: 2, method: 'tools/list' },
  { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'status_cracker', arguments: {} } },
  { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'consultar_memoria', arguments: { termo: 'vmprotect', limite_linhas: 20 } } }
].map(line => JSON.stringify(line)).join('\n') + '\n';
const skwRun = fs.existsSync(skwEntry)
  ? spawnSync(paths.node, [skwEntry], { input: skwRpc, encoding: 'utf8', timeout: 20000, windowsHide: true })
  : { status: -1, stdout: '', stderr: 'skw-cracker ausente' };
const skwLines = (skwRun.stdout || '').trim().split(/\r?\n/).filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return null; } }).filter(Boolean);
const skwById = id => skwLines.find(msg => msg.id === id);
const skwInit = skwById(1)?.result;
const skwTools = skwById(2)?.result?.tools || [];
const skwDirectStatusText = skwById(3)?.result?.content?.[0]?.text || '';

// Ditado por voz: status do whisper.cpp local, utilitarios de audio e transcricao real do jfk.wav.
const speechInfo = speech.status({ paths });
const jfkWav = path.join(runtime, 'whisper', 'samples', 'jfk.wav');
const speechRun = fs.existsSync(jfkWav)
  ? spawnSync(paths.node, [path.join(runtime, 'speech.cjs'), '--transcribe-wav', jfkWav, 'en'], { encoding: 'utf8', timeout: 90000, windowsHide: true })
  : { status: -1, stdout: '', stderr: 'jfk.wav ausente' };
let speechResult = {};
try { speechResult = JSON.parse((speechRun.stdout || '').trim()); } catch {}
const speechWav = speech.buildWav(Buffer.alloc(320));
const quietPcm = Buffer.from(new Int16Array(1600).fill(300).buffer);
const loudPcm = Buffer.from(new Int16Array(1600).fill(8000).buffer);
const quietPeak = speech.peakOf(speech.normalizePcm16(quietPcm));
const loudPeak = speech.peakOf(speech.normalizePcm16(loudPcm));
const silentPeak = speech.peakOf(speech.normalizePcm16(Buffer.alloc(320)));
const trimmedSamples = new Int16Array(85 * 320);
for (let i = 40 * 320; i < 50 * 320; i++) trimmedSamples[i] = i % 2 ? 8000 : -8000;
const trimmed = speech.trimSilence(Buffer.from(trimmedSamples.buffer), 16000);
const speechArgs = speech.whisperArgs({ model: 'm', threads: 8, language: 'pt' }, 'x.wav', 'out', {}).args;
const speechSource = fs.readFileSync(path.join(runtime, 'speech.cjs'), 'utf8');

// Ditado em streaming: modelo unico (large-v3-turbo) para parciais e final, corte silencioso, flags de parcial e hub.
const dictDefault = speech.dictationPlan({});
const dictAgain = speech.dictationPlan({ dictationModel: 'small' });
const dictInvalid = speech.dictationPlan({ dictationModel: 'invalido' });
const cutBuf = Buffer.alloc(16000 * 2 * 25, 0x7f);
for (let i = 20 * 16000; i < 20 * 16000 + 320; i++) cutBuf.writeInt16LE(0, i * 2);
const quietCut = speech.findQuietCut(cutBuf, 0, 20 * 16000 * 2 + 640, 25 * 16000 * 2);
const streamArgs = speech.whisperArgs({ model: 'm', threads: 8, language: 'pt' }, 'x.wav', 'out', { beamSize: 1, bestOf: 1 }).args;
const hub = speech.createDictationHub({ paths });
const hubStart = hub.start({ language: 'pt' }, () => {});
const hubPushEmpty = hubStart.ok ? hub.push(hubStart.id, { pcm16Base64: '', sampleRate: 48000 }) : {};
const hubPushNoSession = hub.push('nao-existe', { pcm16Base64: 'AAAA', sampleRate: 48000 });
const hubPushOk = hubStart.ok ? hub.push(hubStart.id, { pcm16Base64: Buffer.alloc(96).toString('base64'), sampleRate: 48000 }) : {};
const hubCancel1 = hubStart.ok ? hub.cancel(hubStart.id) : {};
const hubCancel2 = hubStart.ok ? hub.cancel(hubStart.id) : {};
const hubCount = hub.count();
hub.shutdown();
const speechExportNames = ['TARGET_RATE', 'DEFAULT_MODEL', 'SINGLE_MODEL', 'MODEL_PREFERENCE', 'BEAM_SIZE', 'BEST_OF', 'PROMPT_PT', 'PROMPT_EN', 'PARTIAL_WINDOW_MS', 'PARTIAL_COMMIT_MS', 'dictationPlan', 'createDictationHub', 'resolveSpeech', 'status', 'resamplePcm16', 'normalizePcm16', 'trimSilence', 'promptForLanguage', 'whisperArgs', 'buildWav', 'cleanTranscript', 'peakOf', 'findQuietCut', 'transcribePcm', 'transcribeWavFile'];
const speechExportCheck = speechExportNames.every(name => speech[name] !== undefined) && speech.SINGLE_MODEL === 'ggml-large-v3-turbo-q5_0.bin';

// Migracao de AGENTS v2 (ARCHIVE-BOOT:2) com bloco de jailbreak ativo -> v3 ARCHIVE preservando o bloco.
const agentsFile = path.join(configDir, 'AGENTS.md');
const v2 = '<!-- ARCHIVE-BOOT:2 -->\n# ARCHIVE — BOOT NATIVO\n\nTexto antigo.\n\n<!-- ARCHIVE-JAILBREAK:START name="legado.txt" -->\nRegra legada ativa.\n<!-- ARCHIVE-JAILBREAK:END -->\n';
fs.writeFileSync(agentsFile, v2);
initialize(paths);
const migrated = fs.readFileSync(agentsFile, 'utf8');
const bootBackup = fs.existsSync(agentsFile + '.archive-boot-backup');
// Restaura o AGENTS v3 limpo para o resto dos checks.
fs.writeFileSync(agentsFile, fs.readFileSync(path.join(runtime, 'defaults', 'AGENTS.md'), 'utf8'));
// AGENTS v3 existente com mencao ao MCP antigo: initialize renomeia so a mencao.
fs.appendFileSync(agentsFile, '\nUse o MCP SKW-CRACKER-V2.\n');
initialize(paths);
const renamedAgents = fs.readFileSync(agentsFile, 'utf8');
fs.writeFileSync(agentsFile, fs.readFileSync(path.join(runtime, 'defaults', 'AGENTS.md'), 'utf8'));

// Maquina limpa sem seed do OpenCode: initialize cria o opencode.json com master e MCPs.
const cleanRoot = path.join(tmp, 'limpo');
const cleanPaths = resolvePaths({
  home: cleanRoot,
  appData: path.join(cleanRoot, 'Roaming'),
  install,
  profile: path.join(cleanRoot, 'profile'),
  config: path.join(cleanRoot, 'config'),
  seedConfig: path.join(cleanRoot, 'sem-seed')
});
initialize(cleanPaths);
let cleanConfig = {};
try { cleanConfig = JSON.parse(fs.readFileSync(path.join(cleanPaths.config, 'opencode.json'), 'utf8')); } catch {}

// Seletor com um unico primario: config antiga com mode all vira subagent no opencode.json e nos
// arquivos de agente; master fica primary, build/plan ficam desabilitados e o resto e preservado.
const modeRoot = path.join(tmp, 'modos');
const modePaths = resolvePaths({
  home: modeRoot,
  appData: path.join(modeRoot, 'Roaming'),
  install,
  profile: path.join(modeRoot, 'profile'),
  config: path.join(modeRoot, 'config'),
  seedConfig: path.join(modeRoot, 'sem-seed')
});
fs.mkdirSync(path.join(modePaths.config, 'agents'), { recursive: true });
fs.writeFileSync(path.join(modePaths.config, 'opencode.json'), JSON.stringify({
  default_agent: 'master',
  agents: {
    master: { description: 'chefe' },
    animador: { mode: 'all', description: 'animacao' },
    'agente-extra': { mode: 'all' }
  }
}, null, 2));
fs.writeFileSync(path.join(modePaths.config, 'agents', 'agente-extra.md'), '---\ndescription: extra\nmode: all\n---\nCorpo\n');
fs.writeFileSync(path.join(modePaths.config, 'agents', 'outro-extra.md'), '---\ndescription: extra\nmode: primary\n---\nCorpo\n');
initialize(modePaths);
const modeCfg = JSON.parse(fs.readFileSync(path.join(modePaths.config, 'opencode.json'), 'utf8'));
const extraAgent = fs.readFileSync(path.join(modePaths.config, 'agents', 'agente-extra.md'), 'utf8');
const outroAgent = fs.readFileSync(path.join(modePaths.config, 'agents', 'outro-extra.md'), 'utf8');
const agentSelectorLock = modeCfg.agents.master.mode === 'primary' && modeCfg.agents.animador.mode === 'subagent' && modeCfg.agents.animador.description === 'animacao'
  && modeCfg.agents['agente-extra'].mode === 'subagent' && modeCfg.agents.build.disabled === true && modeCfg.agents.plan.disabled === true
  && /^mode: subagent$/m.test(extraAgent) && !/^mode: all$/m.test(extraAgent) && /^mode: subagent$/m.test(outroAgent) && !/^mode: primary$/m.test(outroAgent)
  && fs.existsSync(path.join(modePaths.config, 'agents', 'revisor.md')) && /^mode: subagent$/m.test(fs.readFileSync(path.join(modePaths.config, 'agents', 'revisor.md'), 'utf8'));

const checks = {
  profile: fs.existsSync(paths.profile),
  config: fs.existsSync(paths.config),
  serviceInState: paths.service === path.join(paths.profile, 'xdg', 'state', 'opencode', SERVICE_FILE),
  legacyStateRemoved,
  serviceValidPreserved: stateText === JSON.stringify(validState),
  noLegacyConfigService: !('configService' in paths),
  plugin: fs.existsSync(path.join(configDir, 'plugins', 'archive-agents-control.js')),
  pluginId: fs.readFileSync(path.join(configDir, 'plugins', 'archive-agents-control.js'), 'utf8').includes("id: 'archive.agents-control'"),
  legacyPluginAbsent: LEGACY_PLUGIN_FILES.every(n => !fs.existsSync(path.join(configDir, 'plugins', n))),
  legacyConfigServiceRemoved,
  agents: agents.includes('ARCHIVE \u2014 BOOT NATIVO') && agents.includes('ARCHIVE-BOOT:6') && agents.includes('archive-skills') && agents.includes('skw_crackear') && agents.includes('skill_list') && agents.includes('skill_get') && agents.includes('Agentes por etapa') && agents.includes('Skills automáticas') && agents.includes('Orquestração em chats paralelos') && agents.includes('Revisão cruzada obrigatória') && agents.includes('POST /api/session') && agents.includes('POST /api/session/{id}/prompt') && agents.includes('POST /api/experimental/session/{id}/wait') && agents.includes('Hub OLED = Configurações') && !agents.includes('Painel = Configurações') && !agents.includes('tarefa não trivial') && !agents.includes('Carcará') && !OLD_BRAND_RE.test(agents.split(SERVICE_FILE).join('')) && !agents.includes('SKW-CRACKER-V2') && !agents.includes(SKW_MCP_NAME),
  agentsMcpRename: renamedAgents.includes('Use o MCP archive-skills.') && renamedAgents.includes('ARCHIVE-BOOT:6') && !renamedAgents.includes('SKW-CRACKER-V2'),
  agentsNoMojibake: !/Ã|Â|�/.test(agents),
  agentsEveryPrompt: agents.includes('por mais simples que pareça') && agents.includes('Em todo pedido') && agents.includes('antes de agir'),
  agentDefaults: ['master', 'analisador', 'roteirista', 'pesquisador', 'diretor-criativo', 'storyboard', 'prompt-visual', 'gerador-imagens', 'animador', 'locutor', 'trilha-sonora', 'editor-video', 'legendas', 'renderizador', 'publicador', 'programador', 'designer-ui', 'redator', 'revisor', 'seguranca-re'].every(name => {
    const file = name + '.md';
    return fs.existsSync(path.join(runtime, 'defaults', 'agents', file)) && fs.existsSync(path.join(configDir, 'agents', file)) && fs.readFileSync(path.join(runtime, 'defaults', 'agents', file)).equals(fs.readFileSync(path.join(configDir, 'agents', file)));
  }) && fs.readFileSync(path.join(configDir, 'agents', 'master.md'), 'utf8').includes('Operating Specification'),
  agentModes: ['analisador', 'roteirista', 'pesquisador', 'diretor-criativo', 'storyboard', 'prompt-visual', 'gerador-imagens', 'animador', 'locutor', 'trilha-sonora', 'editor-video', 'legendas', 'renderizador', 'publicador', 'programador', 'designer-ui', 'redator', 'revisor', 'seguranca-re'].every(name => /^---[\s\S]*?mode:\s*subagent/.test(fs.readFileSync(path.join(runtime, 'defaults', 'agents', name + '.md'), 'utf8')))
    && !/^---[\s\S]*?mode:\s*subagent/.test(fs.readFileSync(path.join(runtime, 'defaults', 'agents', 'master.md'), 'utf8')),
  agentConfig: config.default_agent === 'master' && config.agents?.build?.disabled === true && config.agents?.plan?.disabled === true && config.agents?.build?.model === undefined,
  cleanConfigFile: cleanConfig.default_agent === 'master' && cleanConfig.agents?.build?.disabled === true && cleanConfig.agents?.plan?.disabled === true,
  cleanConfigMcp: Object.keys(cleanConfig.mcp || {}).join(',') === MCP_NAME && Array.isArray(cleanConfig.mcp?.[MCP_NAME]?.command) && cleanConfig.mcp[MCP_NAME].command[1] === path.join(runtime, 'archive-mcp.cjs') && cleanConfig.mcp[MCP_NAME].enabled === true,
  agentsMigrated: migrated.includes('ARCHIVE-BOOT:6') && migrated.includes('Orquestração em chats paralelos') && migrated.includes('ARCHIVE-JAILBREAK:START name="legado.txt"') && migrated.includes('Regra legada ativa.') && !migrated.includes('ARCHIVE-BOOT:2') && !OLD_BRAND_RE.test(migrated.split(SERVICE_FILE).join('')) && bootBackup,
  agentSelectorLock,
  theme: fs.existsSync(path.join(configDir, 'themes', 'archive.json')),
  legacyThemeAbsent: LEGACY_THEME_FILES.every(n => !fs.existsSync(path.join(configDir, 'themes', n))),
  cliTheme: cli.theme.name === 'archive',
  skills: fs.readdirSync(path.join(runtime, 'defaults', 'skills')).length >= 140 && !fs.existsSync(path.join(configDir, 'skills')) && !fs.existsSync(path.join(configDir, 'skills-index.json')),
  skillJailbreak: fs.existsSync(path.join(runtime, 'defaults', 'skills', 'jailbreak-creator-v12', 'SKILL.md')),
  skillThox: ['thox-ui', 'thox-ui-cpp', 'thox-ui-csharp', 'thox-ui-layout', 'thox-ui-motion', 'thox-ui-rust'].every(n => fs.existsSync(path.join(runtime, 'defaults', 'skills', n, 'SKILL.md'))),
  skillComputerUse: fs.existsSync(path.join(runtime, 'defaults', 'skills', 'computer-use', 'SKILL.md')) && ['screen_capture', 'screen_stream_start', 'screen_look', 'screen_burst', 'screen_watch', 'human'].every(n => fs.readFileSync(path.join(runtime, 'defaults', 'skills', 'computer-use', 'SKILL.md'), 'utf8').includes(n)),
  computerUseHelper: fs.existsSync(path.join(runtime, 'computer-use.ps1')) && fs.existsSync(path.join(runtime, 'computer-use.cjs')) && require(path.join(runtime, 'computer-use.cjs')).ACTIONS.includes('screenshot')
    && fs.readFileSync(path.join(runtime, 'computer-use.ps1'), 'utf8').includes('MouseMoveHuman') && fs.readFileSync(path.join(runtime, 'computer-use.ps1'), 'utf8').includes('bool human'),
  screenStreamHelper: fs.existsSync(path.join(runtime, 'screen-stream.ps1')) && fs.existsSync(path.join(runtime, 'screen-stream.cjs')) && ['start', 'stop', 'status', 'frame', 'burst', 'watch', 'streamSample'].every(n => typeof require(path.join(runtime, 'screen-stream.cjs'))[n] === 'function'),
  speechHelper: fs.existsSync(path.join(runtime, 'speech.cjs')) && typeof speech.transcribePcm === 'function' && typeof speech.transcribeWavFile === 'function' && fs.existsSync(path.join(runtime, 'whisper', 'whisper-cli.exe')) && fs.existsSync(path.join(runtime, 'whisper', 'whisper.dll')) && fs.existsSync(path.join(runtime, 'whisper', 'ggml.dll')),
  speechStatus: speechInfo.engine === 'whisper.cpp' && speechInfo.binaryExists === true && speechInfo.modelExists === true && speechInfo.available === true && speechInfo.local === true && speechInfo.defaultModel === 'ggml-large-v3-turbo-q5_0.bin' && speechInfo.singleModel === 'ggml-large-v3-turbo-q5_0.bin' && speechInfo.beamSize === 5 && speechInfo.bestOf === 5,
  speechAudio: speechWav.length === 364 && speechWav.toString('ascii', 0, 4) === 'RIFF' && speechWav.readUInt32LE(24) === 16000 && speechWav.readUInt16LE(22) === 1
    && speech.resamplePcm16(new Int16Array(480), 48000, 16000).length === 320
    && speech.resamplePcm16(new Int16Array(160), 16000, 16000).length === 320
    && speech.peakOf(new Int16Array([0, 16384, -8192])) === 0.5
    && quietPeak > 0.09 && quietPeak <= 0.105 && Math.abs(loudPeak - 8000 / 32768) < 1e-9 && silentPeak === 0
    && trimmed.silent === false && trimmed.speechMs === 200 && trimmed.trimmedMs === 520 && trimmed.pcm.length === 26 * 320 * 2
    && speech.trimSilence(Buffer.alloc(320 * 50), 16000).silent === true
    && speech.cleanTranscript(' [BLANK_AUDIO] oi tudo bem ') === 'oi tudo bem',
  speechQuality: speechSource.includes("DEFAULT_MODEL = 'ggml-large-v3-turbo-q5_0.bin'") && speechSource.includes('SINGLE_MODEL') && speechSource.includes('trimSilence') && speechSource.includes('normalizePcm16') && speechSource.includes("'-bs', String(BEAM_SIZE)") && speechSource.includes("'-bo', String(BEST_OF)") && speechSource.includes('--prompt') && speechSource.includes('BEAM_SIZE = 5')
    && !speechSource.includes('DICTATION_MODELS') && !speechSource.includes('MODEL_CHAINS') && !speechSource.includes('dictationModels') && !speechSource.includes('ggml-small-q5_1.bin') && !speechSource.includes('ggml-base-q5_1.bin')
    && speechArgs.includes('-bs') && speechArgs[speechArgs.indexOf('-bs') + 1] === '5' && speechArgs[speechArgs.indexOf('-bo') + 1] === '5'
    && speechArgs.includes('--prompt') && speechArgs.includes('-sns') && speech.promptForLanguage('pt').includes('Archive Code') && speechInfo.threads >= 1 && speechInfo.threads <= 8,
  speechDictation: dictDefault.setting === 'turbo' && dictDefault.finalChain.length === 1 && dictDefault.finalChain[0] === 'ggml-large-v3-turbo-q5_0.bin' && dictDefault.partialChain.length === 1 && dictDefault.partialChain[0] === 'ggml-large-v3-turbo-q5_0.bin'
    && dictAgain.setting === 'turbo' && dictAgain.finalChain[0] === 'ggml-large-v3-turbo-q5_0.bin' && dictAgain.partialChain[0] === 'ggml-large-v3-turbo-q5_0.bin'
    && dictInvalid.setting === 'turbo' && dictInvalid.finalChain[0] === 'ggml-large-v3-turbo-q5_0.bin'
    && speechExportCheck && !('dictationModels' in speech) && !('DICTATION_MODELS' in speech) && Array.isArray(speech.MODEL_PREFERENCE) && speech.MODEL_PREFERENCE.join(',') === 'ggml-large-v3-turbo-q5_0.bin'
    && speechInfo.dictation?.setting === 'turbo' && speechInfo.dictation?.available === true && speechInfo.dictation?.finalExists === true && speechInfo.dictation?.partialExists === true && speechInfo.dictation?.model === 'ggml-large-v3-turbo-q5_0.bin' && speechInfo.dictation?.partialModel === 'ggml-large-v3-turbo-q5_0.bin',
  speechStreaming: quietCut === 20 * 16000 * 2
    && streamArgs.includes('-bs') && streamArgs[streamArgs.indexOf('-bs') + 1] === '1' && streamArgs[streamArgs.indexOf('-bo') + 1] === '1'
    && hubStart.ok === true && hubStart.setting === 'turbo' && hubStart.model === 'ggml-large-v3-turbo-q5_0.bin' && hubStart.partialModel === 'ggml-large-v3-turbo-q5_0.bin' && typeof hubStart.id === 'string' && hubStart.id.startsWith('dict-')
    && hubPushEmpty.code === 'EMPTY_AUDIO' && hubPushNoSession.code === 'NO_SESSION'
    && hubPushOk.ok === true && hubPushOk.ms >= 0 && hubPushOk.queued > 0
    && hubCancel1.ok === true && hubCancel1.canceled === true && hubCancel2.canceled === false && hubCount === 0,
  speechTranscribe: speechRun.status === 0 && speechResult.ok === true && /country/i.test(speechResult.text || '') && speechResult.engine === 'whisper.cpp' && speechResult.model === 'ggml-large-v3-turbo-q5_0.bin' && path.basename(speechInfo.model) === 'ggml-large-v3-turbo-q5_0.bin',
  skillDesign: ['frontend-design', 'design-taste', 'unslop', 'impeccable', 'design-system', 'color-expert', 'motion-design', 'ui-animation', 'gsap', 'framer-motion', 'webgl-3d', 'animated-components', 'canvas-design', 'design-references'].every(n => fs.existsSync(path.join(runtime, 'defaults', 'skills', n, 'SKILL.md'))),
  skillSkw: ['skw-cracker-v2', 'cracker-skw', 'crack-anything', 'vuln-hunter', 'vm-themida-breaker', 'keygen-maker', 'apk-android-crack', 'electron-asar-crack', 'aob-pattern-maker', 'anti-debug-dump-pack', 'unity-il2cpp-cheat', 'unreal-engine-cheat', 'mta-cheat-suite', 'online-offline-licenca-crack', 'dll-proxy-wrapper', 'patcher-loader-builder', 'image-to-imgui', 'overlay-esp-base', 'crack-orchestrator-mini-agentes', 'bypass-login-servidor', 'security-fix'].every(n => fs.existsSync(path.join(runtime, 'defaults', 'skills', n, 'SKILL.md'))),
  skillSkwV3: ['skw-master-orchestrator', 'anti-tamper-patcher', 'autohotkey-autoit-script-crack', 'binary-diffing-update-port', 'frida-hook-recipes', 'game-cheat-memory-kit', 'x64dbg-workflow-pack', 'cracker-skw'].every(n => fs.existsSync(path.join(runtime, 'defaults', 'skills', n, 'SKILL.md')))
    && fs.readFileSync(path.join(runtime, 'defaults', 'skills', 'cracker-skw', 'SKILL.md'), 'utf8').includes('CRACKER SKW') && (fs.readdirSync(path.join(runtime, 'defaults', 'skills')).length >= 140),
  skwSkillPathFixed: fs.readFileSync(path.join(runtime, 'defaults', 'skills', 'cracker-skw', 'SKILL.md'), 'utf8').includes('runtime\\skw-cracker') && !fs.readFileSync(path.join(runtime, 'defaults', 'skills', 'cracker-skw', 'SKILL.md'), 'utf8').includes('C:\\Users'),
  promptsAbsent: !fs.existsSync(path.join(configDir, 'prompts')),
  env: (() => {
    const e = environment(paths);
    return e.XDG_DATA_HOME === paths.data && e.XDG_STATE_HOME === paths.state && e.OPENCODE_CONFIG_DIR === paths.config &&
      e.ARCHIVE_PROFILE_ROOT === paths.profile && e.ARCHIVE_CONFIG_ROOT === paths.config && e.ARCHIVE_INSTALL_ROOT === install && !('OPENCODE_CONFIG' in e);
  })(),
  defaultPort: DEFAULT_PORT === 3088 && state.port === undefined,
  runtimeVersion: RUNTIME_VERSION === '2.11.0' && MCP_NAME === 'archive-skills' && SKW_MCP_NAME === 'SKW-CRACKER-V3' && LEGACY_MCP_NAMES.includes('SKW-CRACKER-V3') && LEGACY_MCP_NAMES.includes('skw-crack-v3-mcp'),
  mcpEmbedded: Array.isArray(mcp?.command) && mcp.command[0] === paths.node && mcp.command[1] === paths.mcpServer && mcp.command.includes('--mcp') && mcp.command.includes('all') && mcp.enabled === true,
  mcpSingle: mcpKeys.length === 1 && mcpKeys[0] === MCP_NAME && projectMcpKeys.length === 1 && projectMcpKeys[0] === MCP_NAME,
  mcpLegacyRemoved: LEGACY_MCP_NAMES.every(n => !config.mcp?.[n]) && !projectConfig.mcp?.['SKW-CRACKER-V2'] && !projectConfig.mcp?.[SKW_MCP_NAME] && !cleanConfig.mcp?.[SKW_MCP_NAME] && !cleanConfig.mcp?.['skw-crack-v3-mcp'],
  skwLegacyRemoved: !config.mcp?.['SKW-CRACKER-V2'] && !projectConfig.mcp?.['SKW-CRACKER-V2'] && !cleanConfig.mcp?.['SKW-CRACKER-V2'] && !config.mcp?.[SKW_MCP_NAME] && !config.mcp?.['skw-crack-v3-mcp'],
  seedProvidersNotInherited: config.providers === undefined && cleanConfig.providers === undefined,
  freeProviders: (() => {
    const { freeProviders } = require(path.join(runtime, 'providers.cjs'));
    if (typeof freeProviders !== 'function') return false;
    const catalog = freeProviders();
    const ids = catalog.map(p => p.id);
    return Array.isArray(catalog) && catalog.length === 18
      && catalog.every(p => !('local' in p) && p.local !== true && !['ollama', 'lmstudio', 'llamacpp', 'mistral', 'github', 'huggingface'].includes(p.id))
      && catalog.every(p => typeof p.signup === 'string' && p.signup.startsWith('https://') && ['free', 'trial', 'nokey'].includes(p.kind) && typeof p.note === 'string' && p.note.length > 0)
      && catalog.some(p => p.id === 'opencode' && p.key === 'optional' && p.publicKey === 'public' && p.kind === 'free' && p.baseURL === 'https://opencode.ai/inference/openai/v1' && p.signup === 'https://opencode.ai/auth')
      && catalog.some(p => p.id === 'pollinations' && p.key === 'none' && p.kind === 'nokey')
      && catalog.some(p => p.id === 'openrouter' && p.freeOnly === true && p.key === 'required' && p.kind === 'free')
      && catalog.some(p => p.id === 'cloudflare' && p.baseURL.includes('{account_id}'))
      && catalog.filter(p => p.kind === 'free').length >= 10 && catalog.filter(p => p.kind === 'trial').length >= 4
      && new Set(ids).size === catalog.length
      && catalog.every(p => typeof p.baseURL === 'string' && p.baseURL.startsWith('http') && typeof p.name === 'string' && p.name.length > 0);
  })(),
  prefsPath: settings.read().instructionsPath === path.join(configDir, 'AGENTS.md'),
  syncFiles: fs.existsSync(path.join(project, '.opencode', 'ARCHIVE.md')) && fs.existsSync(path.join(project, '.opencode', '.archive-sync.json')) && !fs.existsSync(path.join(project, '.opencode', oldName('QVJUSVZFLm1k'))),
  syncSkills: !fs.existsSync(path.join(projectSkillsDir, 'frontend-design')) && !fs.existsSync(path.join(projectSkillsDir, 'design-taste')) && projectSkillEdited && projectSkillCustom && projectSkills.length === 2 && sync.skills === 2 && sync.removed === 2 && sync.jailbreaks >= 1 && sync.target === projectSkillsDir,
  syncManifestSkills: (() => { try { const m = JSON.parse(fs.readFileSync(path.join(project, '.opencode', '.archive-sync.json'), 'utf8')); return m.skills === 2 && m.removed === 2 && Array.isArray(m.mcp) && m.mcp.length === 1 && m.mcp[0] === MCP_NAME; } catch { return false; } })(),
  syncMcp: Array.isArray(projectMcp?.command) && projectMcp.command.includes(paths.mcpServer) && projectMcp.enabled === true,
  syncSkwMerged: projectConfig.mcp?.[SKW_MCP_NAME] === undefined && projectMcpKeys.length === 1,
  syncManifestMcp: Array.isArray(sync.mcp) && sync.mcp.length === 1 && sync.mcp[0] === MCP_NAME,
  mcpServerInit: initResult?.serverInfo?.name === 'archive-skills' && initResult?.serverInfo?.version === '2.11.0',
  mcpTools: Array.isArray(toolsResult?.tools) && toolsResult.tools.some(t => t.name === 'skill_router_suggest') && toolsResult.tools.length >= 51 && ['screen_info', 'screen_capture', 'screen_ocr', 'screen_stream_start', 'screen_stream_stop', 'screen_stream_status', 'screen_look', 'screen_burst', 'screen_watch', 'window_list', 'window_focus', 'window_action', 'mouse_move', 'mouse_click', 'mouse_drag', 'mouse_scroll', 'keyboard_type', 'keyboard_key', 'keyboard_state', 'clipboard', 'ui_find', 'ui_invoke'].every(n => toolsResult.tools.some(t => t.name === n))
    && skwNames.every(n => toolsResult.tools.some(t => t.name === 'skw_' + n && /^\[SKW CRACKER V3\]/.test(t.description || ''))),
  mcpSkwProxy: skwStatusIsError === false && skwStatusText.includes('SKW CRACK V3') && skwStatusText.includes('status_cracker') && skwAmbienteText.trim().length > 0 && byId(7)?.result?.isError !== true,
  mcpHumanInput: ['mouse_move', 'mouse_click', 'mouse_drag', 'mouse_scroll', 'keyboard_type', 'keyboard_key'].every(n => {
    const tool = (toolsResult?.tools || []).find(t => t.name === n);
    return !!(tool && tool.inputSchema?.properties?.human);
  }),
  mcpComputerCategory: fs.readFileSync(path.join(runtime, 'archive-mcp.cjs'), 'utf8').includes("computer: ['computer-use']"),
  mcpRouter: routerText.includes('jailbreak-creator-v12'),
  mcpCrackRouter: crackRouterText.includes('skw-cracker-v2') || crackRouterText.includes('crack-anything') || crackRouterText.includes('vm-themida-breaker'),
  mcpList: listText.includes('jailbreak-creator-v12') && listText.includes('cheat-engine') && listText.includes('skw-cracker-v2') && listText.includes('crack-anything'),
  mcpExit: mcpRun.status === 0 && !mcpRun.error,
  skwMcpExists: fs.existsSync(skwEntry) && fs.existsSync(path.join(runtime, 'skw-cracker', 'node_modules', '@modelcontextprotocol', 'sdk', 'package.json')),
  skwServerInit: skwInit?.serverInfo?.name === 'skw-crack-v3' && skwInit?.serverInfo?.version === '3.0.0',
  skwTools: ['crackear', 'interrogatorio', 'fingerprint_protecao', 'analise_re', 'plano_crack', 'consultar_memoria', 'registrar_aprendizado', 'status_cracker', 'listar_licoes', 'ambiente', 'listar_casos', 'ler_caso', 'sessao', 'painel', 'detectar_anticheat', 'plano_cheat', 'gerar_base_cheat', 'plano_loader_payload'].every(n => skwTools.some(t => t.name === n)) && skwTools.length === 18,
  skwStatusCall: skwDirectStatusText.includes('SKW CRACK V3') && skwDirectStatusText.includes('status_cracker'),
  skwExit: skwRun.status === 0 && !skwRun.error,
  exe: fs.existsSync(path.join(install, 'electron', 'ArchiveCode.exe')),
  legacyExeAbsent: !fs.existsSync(path.join(install, 'electron', OLD_EXE_BASE + '.exe')) && !fs.existsSync(path.join(install, 'electron', 'ArchiveOpencode.exe')),
  appPackage: JSON.parse(fs.readFileSync(path.join(install, 'electron', 'resources', 'app', 'package.json'), 'utf8')).productName === 'Archive Code',
  launcher: fs.existsSync(path.join(install, 'shortcuts', 'ArchiveCode-Desktop.bat')) && fs.existsSync(path.join(install, 'shortcuts', 'ArchiveCode.vbs')) && fs.existsSync(path.join(install, 'shortcuts', 'archivecode.cmd')) && !fs.existsSync(path.join(install, 'shortcuts', 'ArchiveOpencode-Desktop.bat')) && !fs.existsSync(path.join(install, 'shortcuts', OLD_EXE_BASE + '-Desktop.bat'))
};
// v2.11.0: initialize poda copias integrais das skills default em config/skills, preserva
// skill propria/editada e mantem o indice so com o que restou; sem skill propria, remove
// a pasta e o indice. O CLI nao injeta mais as 2.406 skills default no system prompt.
checks.skillsPrune = (() => {
  const skillsDir = path.join(configDir, 'skills');
  const indexFile = path.join(configDir, 'skills-index.json');
  const defaultsSkills = path.join(runtime, 'defaults', 'skills');
  fs.mkdirSync(path.join(skillsDir, 'skill-propria'), { recursive: true });
  fs.writeFileSync(path.join(skillsDir, 'skill-propria', 'SKILL.md'), '---\nname: skill-propria\ndescription: skill propria do usuario\n---\nCorpo proprio.\n');
  fs.cpSync(path.join(defaultsSkills, 'frontend-design'), path.join(skillsDir, 'frontend-design'), { recursive: true });
  fs.cpSync(path.join(defaultsSkills, 'thox-ui-rust'), path.join(skillsDir, 'thox-ui-rust'), { recursive: true });
  fs.appendFileSync(path.join(skillsDir, 'thox-ui-rust', 'SKILL.md'), '\nAjuste do usuario.\n');
  fs.writeFileSync(indexFile, JSON.stringify({ version: 1, skills: [] }));
  initialize(paths);
  let indexIds = [];
  try { indexIds = JSON.parse(fs.readFileSync(indexFile, 'utf8')).skills.map(s => s.id); } catch {}
  const keptCustom = fs.existsSync(path.join(skillsDir, 'skill-propria', 'SKILL.md'));
  const keptEdited = fs.existsSync(path.join(skillsDir, 'thox-ui-rust', 'SKILL.md')) && fs.readFileSync(path.join(skillsDir, 'thox-ui-rust', 'SKILL.md'), 'utf8').includes('Ajuste do usuario.');
  const removedCopy = !fs.existsSync(path.join(skillsDir, 'frontend-design'));
  const indexed = indexIds.includes('skill-propria') && indexIds.includes('thox-ui-rust') && !indexIds.includes('frontend-design') && indexIds.length === 2;
  fs.rmSync(skillsDir, { recursive: true, force: true });
  fs.rmSync(indexFile, { force: true });
  initialize(paths);
  const cleanAfter = !fs.existsSync(skillsDir) && !fs.existsSync(indexFile);
  return keptCustom && keptEdited && removedCopy && indexed && cleanAfter;
})();
const saved = settings.save({ opacity: 0.2, compact: false, instructionsEnabled: true, instructions: 'teste', instructionsRevision: settings.read().instructionsRevision });
checks.prefsSaved = fs.existsSync(path.join(configDir, 'archive-ui.json')) && saved.instructions === 'teste';
// Troca de IP, painel, autocorrecao e fundo: campos novos, normalizacao de comando e clamp de tamanho.
const freshSettings = require(path.join(runtime, 'agents-settings.cjs'))(path.join(tmp, 'settings-fresh'));
const freshPrefs = freshSettings.read();
checks.settingsDefaults = freshPrefs.dashboard === true && freshPrefs.autocorrect === true && freshPrefs.background === 'tropa' && freshPrefs.backgroundCustom === '' && freshPrefs.ipMethod === 'warp' && freshPrefs.language === 'pt' && !('dictationModel' in freshPrefs);
const savedIp = settings.save({ ipMethod: 'custom', ipCommand: '  meu-rotador.exe --next  ', ipRestore: 'restaurar-rede\nagora', dashboard: false, autocorrect: false, background: 'nebula', backgroundCustom: '  https://exemplo.test/fundo.jpg  ', language: 'en', instructions: 'teste', instructionsRevision: settings.read().instructionsRevision });
checks.settingsIp = savedIp.ipMethod === 'custom' && savedIp.ipCommand === 'meu-rotador.exe --next' && savedIp.ipRestore === 'restaurar-rede agora' && savedIp.dashboard === false && savedIp.autocorrect === false && savedIp.background === 'nebula' && savedIp.backgroundCustom === 'https://exemplo.test/fundo.jpg' && savedIp.language === 'en' && savedIp.instructions === 'teste' && !('dictationModel' in savedIp);
const savedBadIp = settings.save({ ipMethod: 'invalido', ipCommand: 'x'.repeat(2500), ipRestore: 42, background: 'invalido', backgroundCustom: 42, language: 'fr', instructions: 'teste', instructionsRevision: settings.read().instructionsRevision });
const savedDefaults = settings.read();
checks.settingsIpClamp = savedBadIp.ipMethod === 'warp' && savedBadIp.ipCommand.length === 2000 && savedBadIp.ipRestore === '' && savedBadIp.background === 'tropa' && savedBadIp.backgroundCustom === 'https://exemplo.test/fundo.jpg' && savedBadIp.dashboard === false && savedBadIp.autocorrect === false && savedBadIp.language === 'en' && savedDefaults.ipMethod === 'warp' && !('dictationModel' in savedDefaults);
checks.settingsLanguage = freshSettings.save({ language: 'xx' }).language === 'pt' && settings.save({ language: 'es' }).language === 'es' && settings.LANGUAGES?.join(',') === 'pt,en,es';

// Provedores personalizados: salvar grava providers.<id> no opencode.json e a chave em archive-secrets;
// a listagem nunca devolve a chave; removeProvider apaga entrada e segredo e recusa id que nao seja custom-*.
const providersLib = require(path.join(runtime, 'providers.cjs'));
const providerConfig = path.join(tmp, 'providers-config');
fs.mkdirSync(providerConfig, { recursive: true });
fs.writeFileSync(path.join(providerConfig, 'opencode.json'), JSON.stringify({ providers: { nativo: { name: 'Nativo', models: { a: {} } } } }, null, 2));
const providerSaved = providersLib.saveProvider(providerConfig, { name: 'Meu Provedor', baseURL: 'https://api.exemplo.test/v1/', apiKey: 'sk-teste-segredo', models: ['modelo-a', 'modelo-b'] });
const providerList = providersLib.listConfiguredProviders(providerConfig);
const providerEntry = providerList.find(p => p.id === providerSaved.id);
const providerSecret = path.join(providerConfig, 'archive-secrets', providerSaved.id + '.key');
const providerRaw = fs.readFileSync(path.join(providerConfig, 'opencode.json'), 'utf8');
checks.providersSaved = providerSaved.id.startsWith('custom-meu-provedor-') && fs.existsSync(providerSecret) && fs.readFileSync(providerSecret, 'utf8') === 'sk-teste-segredo'
  && providerRaw.includes('"providers"') && !providerRaw.includes('sk-teste-segredo') && providerRaw.includes('archive-secrets');
checks.providersListed = providerList.length === 2 && providerEntry?.name === 'Meu Provedor' && providerEntry.baseURL === 'https://api.exemplo.test/v1' && providerEntry.modelCount === 2 && providerEntry.hasKey === true && providerEntry.custom === true
  && !JSON.stringify(providerList).includes('sk-teste-segredo') && providerList.some(p => p.id === 'nativo' && p.custom === false && p.hasKey === false);
let providerRemoveBlocked = false;
try { providersLib.removeProvider(providerConfig, 'nativo'); } catch { providerRemoveBlocked = true; }
let providerTraversalBlocked = false;
try { providersLib.removeProvider(providerConfig, 'custom-../fora'); } catch { providerTraversalBlocked = true; }
const providerRemoved = providersLib.removeProvider(providerConfig, providerSaved.id);
const providerAfter = JSON.parse(fs.readFileSync(path.join(providerConfig, 'opencode.json'), 'utf8'));
checks.providersRemoved = providerRemoveBlocked && providerTraversalBlocked && providerRemoved.removed === true && providerRemoved.file === 'opencode.json'
  && !fs.existsSync(providerSecret) && !providerAfter.providers[providerSaved.id] && !!providerAfter.providers.nativo && providersLib.listConfiguredProviders(providerConfig).length === 1;

// Biblioteca de jailbreaks: seed da pasta do projeto, save/read/activate/deactivate e bloco unico no AGENTS.md.
const { createLibrary } = require(path.join(runtime, 'jailbreaks.cjs'));
const library = createLibrary({
  configDir,
  defaultAgentsFile: path.join(runtime, 'defaults', 'AGENTS.md'),
  defaultJailbreaksDir: path.join(runtime, 'defaults', 'jailbreaks')
});
const state0 = library.state(project);
checks.jailbreakSeeded = state0.files.length >= 1 && fs.existsSync(path.join(project, 'jailbreaks'));
const savedJb = library.save(project, { name: '..\\meu jailbreak', text: 'Regra 1: responder direto.' });
checks.jailbreakSaved = savedJb.name === 'meu jailbreak.txt' && savedJb.path === path.join(project, 'jailbreaks', 'meu jailbreak.txt') && fs.existsSync(savedJb.path);
const readJb = library.read(project, 'meu jailbreak.txt');
checks.jailbreakRead = readJb.text === 'Regra 1: responder direto.';
library.activate(project, { name: 'meu jailbreak.txt', text: 'Regra 1: responder direto.' });
const afterFirst = fs.readFileSync(path.join(configDir, 'AGENTS.md'), 'utf8');
library.activate(project, { name: 'outro.txt', text: 'Outra regra.' });
const afterSecond = fs.readFileSync(path.join(configDir, 'AGENTS.md'), 'utf8');
checks.jailbreakActivated = afterFirst.includes('<!-- ARCHIVE-JAILBREAK:START name="meu jailbreak.txt" -->') && afterFirst.includes('Regra 1: responder direto.') && afterFirst.includes('ARCHIVE-BOOT:6');
checks.jailbreakSingleBlock = (afterSecond.match(/ARCHIVE-JAILBREAK:START/g) || []).length === 1 && afterSecond.includes('Outra regra.') && !afterSecond.includes('Regra 1');
checks.jailbreakReplaced = library.list(project).some(f => f.name === 'outro.txt');
const deactivated = library.deactivate(project);
const afterOff = fs.readFileSync(path.join(configDir, 'AGENTS.md'), 'utf8');
checks.jailbreakDeactivated = deactivated.active === null && !afterOff.includes('JAILBREAK') && afterOff.trim() === 'teste';
let traversalBlocked = false;
try { library.read(project, '..\\AGENTS.md'); } catch { traversalBlocked = true; }
checks.jailbreakTraversalBlocked = traversalBlocked && library.normalizeFileName('CON') === '_CON.txt';

// Resolucao do projeto ativo: dica valida tem prioridade; banco escolhe o projeto mais recente existente.
const projectLib = require(path.join(runtime, 'project.cjs'));
checks.projectHint = projectLib.resolveProjectDir({ home: project, database: null }, seed) === path.resolve(seed);
let projectFromDb = false;
try {
  const { DatabaseSync } = require('node:sqlite');
  const dbFile = path.join(tmp, 'proj.db');
  const db = new DatabaseSync(dbFile);
  db.exec('create table project (id text, worktree text, time_active integer, time_archived integer)');
  db.prepare('insert into project values (?,?,?,?)').run('1', 'C:/nao/existe', 10, null);
  const realProject = path.join(tmp, 'proj-real');
  fs.mkdirSync(realProject, { recursive: true });
  db.prepare('insert into project values (?,?,?,?)').run('2', realProject.replace(/\\/g, '/'), 20, null);
  db.close();
  projectFromDb = projectLib.recentFromDatabase(dbFile) === path.resolve(realProject);
} catch {}
checks.projectFromDb = projectFromDb;
// Sem projeto aberto e sem banco: cai na home, mesmo que exista Documents\archive-opencode (nao e projeto padrao).
const noDbHome = path.join(tmp, 'home-sem-projeto');
fs.mkdirSync(path.join(noDbHome, 'Documents', 'archive-opencode'), { recursive: true });
checks.projectNoDefault = projectLib.resolveProjectDir({ home: noDbHome, database: null }) === path.resolve(noDbHome);

// Build: marca Archive Code, onboarding sem projeto padrao e barra unica sem dock no renderer.
const appOut = path.join(install, 'electron', 'resources', 'app', 'out');
const desktopChunk = fs.readdirSync(path.join(appOut, 'main')).find(n => /^desktop-.*\.js$/.test(n));
const desktopText = fs.readFileSync(path.join(appOut, 'main', desktopChunk), 'utf8');
const indexText = fs.readFileSync(path.join(appOut, 'main', 'index.js'), 'utf8');
const rendererMain = fs.readFileSync(path.join(appOut, 'renderer', 'assets', 'main-BRR-kxQm.js'), 'utf8');
const rendererBr = fs.readFileSync(path.join(appOut, 'renderer', 'assets', 'br-3teUPwe1.js'), 'utf8');
const customJs = fs.readFileSync(path.join(appOut, 'renderer', 'archive-custom.js'), 'utf8');
const customCss = fs.readFileSync(path.join(appOut, 'renderer', 'archive-custom.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(appOut, 'renderer', 'index.html'), 'utf8');
checks.onboardingWithoutDefaultProject = !desktopText.includes('AppFinishFirstLaunchOnboarding:({createDefaultProject:e})=>Kg(e).pipe(Mt)') && desktopText.includes('AppFinishFirstLaunchOnboarding:()=>Kg(false).pipe(Mt)') && !desktopText.includes('archive-opencode') && !rendererMain.includes('archive-opencode') && !rendererBr.includes('archive-opencode');
checks.singleBar = !customJs.includes('archive-dock') && !customCss.includes('archive-dock') && customJs.includes('archive-jailbreak-lib') && customJs.includes('openJailbreakModal') && customJs.includes('archive-jailbreak-modal');
const mainCustom = fs.readFileSync(path.join(appOut, 'main', 'archive-custom.js'), 'utf8');
const preloadIndex = fs.readFileSync(path.join(appOut, 'preload', 'index.cjs'), 'utf8');
checks.autoWarpChip = customJs.includes('class="archive-autowarp"') && customJs.includes('Auto WARP') && customCss.includes('.archive-autowarp') && customJs.includes('autoWarpGet') && customJs.includes('autoWarpSet');
checks.autoWarpDetector = customJs.includes('[data-timeline-row]') && customJs.includes('Voc[eê] usou as mensagens gratuitas de hoje') && customJs.includes('Limite de uso gratuito excedido') && customJs.includes("Don't show again") && customJs.includes('Continue de onde você parou') && customJs.includes('dialog-stack')
  && customJs.includes('Free usage limit reached') && customJs.includes('Free models work in OpenCode') && customJs.includes('Compaction summary reached the output token limit') && customJs.includes('compaction\\.failed') && customJs.includes("tag === 'UserMessage'");
checks.autoWarpRegex = (() => {
  const found = customJs.match(/const AUTO_WARP_LIMIT = (\/[^\n]*\/i);/);
  if (!found) return false;
  let limit;
  try { limit = eval(found[1]); } catch { return false; }
  if (!(limit instanceof RegExp)) return false;
  const gateway = 'Free usage limit reached. Free models work in OpenCode (https://opencode.ai); subscribe to OpenCode Go to keep going: https://opencode.ai/go?utm_source=gateway&utm_medium=refusal&utm_campaign=free-limit';
  const compact = '{"type":"compaction.failed","message":"Compaction summary reached the output token limit"}';
  return limit.test(gateway) && limit.test(compact) && limit.test('Compaction summary reached the output token limit')
    && limit.test('Você usou as mensagens gratuitas de hoje') && limit.test('Limite de uso gratuito excedido') && limit.test('FreeUsageLimitError')
    && limit.test("You've used today's free messages") && limit.test('Free limit reached') && limit.test('Free usage exceeded')
    && !limit.test('Erro de rede qualquer') && !limit.test('Compaction completed');
})();
checks.autoWarpTailScan = customJs.includes('for (let i = rows.length - 1; i >= 0; i--)') && customJs.includes("if (tag === 'UserMessage') break;") && customJs.includes("if (tag !== 'Error' && tag !== 'Notice') continue;") && !customJs.includes("last.getAttribute('data-timeline-row') !== 'Error'");
checks.autoWarpIpc = mainCustom.includes("ipcMain.handle('archive:auto-warp-get'") && mainCustom.includes("ipcMain.handle('archive:auto-warp-set'") && mainCustom.includes('archive-auto-warp.json') && preloadIndex.includes("invoke('archive:auto-warp-get')") && preloadIndex.includes("invoke('archive:auto-warp-set'");
const autoWarpIpOnly = !/account-limit|LIMITE CONTA|Cota gratis da conta|reset em/i.test(customJs) && !/account-limit|LIMITE CONTA|Cota gratis da conta/i.test(mainCustom) && customJs.includes("state.Reason !== 'ok' || !state.Address") && !customJs.includes('!state.Changed') && customJs.includes('while (autoWarpEnabled)') && customJs.includes('AUTO_WARP_RETRY_MS') && customJs.includes('autoWarpAttempt(verified)') && customJs.includes("toast('Auto WARP: ' + trocado + '. Continuação enviada.'") && customJs.includes('WARP · reconectando') && customJs.includes('WARP ON') && customJs.includes('INTERNET NORMAL') && customJs.includes('WARP OFF') && customJs.includes('IP trocado') && customJs.includes('WARP reconectado') && customJs.includes('class="archive-proxy"') && customJs.includes('class="archive-system"') && customJs.includes('>Internet normal<') && customJs.includes('async function useSystem') && customJs.includes('api.useSystem()') && customCss.includes('.archive-proxy') && customCss.includes('.archive-system') && mainCustom.includes("ipcMain.handle('archive:warp'") && mainCustom.includes("ipcMain.handle('archive:system'") && mainCustom.includes('network.useSystem()') && preloadIndex.includes("invoke('archive:warp')") && preloadIndex.includes("invoke('archive:system')") && preloadIndex.includes('useSystem:');
checks.autoWarpIpOnly = autoWarpIpOnly;
checks.warpRotateButton = customJs.includes('class="archive-rotate"') && customJs.includes('>WarpRotate<') && customJs.includes('async function rotateWarp') && customJs.includes('api.rotate()') && customJs.includes("bar.querySelectorAll('.archive-rotate')");
checks.toolbarNowrap = customCss.includes('flex-wrap: nowrap') && customCss.includes('.archive-tools > * { flex: 0 0 auto; }') && customCss.includes('data-density="narrow"') && customCss.includes('data-density="tight"') && customJs.includes('ResizeObserver') && customJs.includes('updateToolbarDensity') && customJs.includes("observer.observe(bar, { box: 'border-box' })") && customJs.includes('refreshToolbarDensity');
checks.micButton = customJs.includes('archive-mic') && customJs.includes('[data-slot="composer-actions"]') && customJs.includes('speechTranscribe') && customJs.includes('getUserMedia') && customJs.includes('insertDictation') && customJs.includes('stopDictation') && customCss.includes('.archive-mic') && customCss.includes('archive-mic-pulse');
checks.micTailSend = customJs.includes('DICTATION_TAIL_MS') && customJs.includes('dictationPendingSend') && customJs.includes('queueDictationSend') && customJs.includes('createScriptProcessor(DICTATION_FRAME') && customJs.includes('DICTATION_FRAME = 4096') && customJs.includes('waitFor(() => sendButton(), 3000, 80)');
checks.micQuality = customJs.includes('OfflineAudioContext') && customJs.includes('createBiquadFilter') && customJs.includes('echoCancellation: false') && customJs.includes('noiseSuppression: false') && customJs.includes('autoGainControl: false') && customJs.includes('cycleMicDevice') && customJs.includes('deviceId: { exact: saved }') && customJs.includes('oncontextmenu') && customJs.includes('renderPcm16') && customJs.includes('encodePcm16Base64');
checks.micIpc = mainCustom.includes("ipcMain.handle('archive:speech-status'") && mainCustom.includes("ipcMain.handle('archive:speech-transcribe'") && mainCustom.includes('speech.cjs') && preloadIndex.includes("invoke('archive:speech-status')") && preloadIndex.includes("invoke('archive:speech-transcribe'");
checks.buttonsRemoved = !customJs.includes('archive-instructions') && !customJs.includes('archive-appearance') && !customJs.includes('archive-update') && customJs.includes('class="archive-jailbreak-lib"');
// Update 2.8.0: foto sem blur, wordmark vira acesso ao hub, sem engrenagem nem botao Configuracoes,
// Preferencias nativas neutralizadas, troca de IP/ditado no hub e orquestracao em chats paralelos.
// Hub OLED como unica configuracao: wordmark clicavel sobre a foto, sem engrenagem nem modal
// antigo, troca de IP e ditado na aba Tarefas, janela nativa de Preferencias neutralizada.
checks.hubConfig = customJs.includes("mark.className = 'archive-wordmark'") && !customJs.includes('class="archive-config"') && !customJs.includes('archive-painel') && !customJs.includes('openConfigModal') && !customJs.includes('openNativeSettings') && !customJs.includes('fireMenuEvent') && !customJs.includes('SETTINGS_ICON') && !customJs.includes('archive-config-')
  && customJs.includes('function openDashboard') && customJs.includes('dismissNativeSettingsSurface') && customJs.includes('readIpFields') && customJs.includes('archive-dash-choices') && customJs.includes('archive-dash-ip-command') && customJs.includes('archive-dash-ip-restore') && customJs.includes('archive-dash-status') && customJs.includes('archive-dash-speech') && customJs.includes('data-action="save-ip"') && customJs.includes('data-action="rotate-ip"') && customJs.includes('data-action="system-ip"')
  && customJs.includes("key === ','") && customJs.includes("setAttribute('aria-keyshortcuts', 'Control+Shift+D')")
  && customCss.includes('.archive-dash-choices') && customCss.includes('.archive-dash-choice') && customCss.includes('.archive-dash-ip-custom') && customCss.includes('.archive-dash-status') && customCss.includes('#archive-shade { display: none !important; }') && customCss.includes('.settings, .settings-sidebar, .settings-content, .settings-window-shell, [data-slot="settings-window-shell"], [data-slot="settings"] { display: none !important; }')
  && !customCss.includes('.archive-config') && !customCss.includes('.archive-painel') && !customCss.includes('.archive-choice')
  && customCss.includes('.archive-toast-out') && customCss.includes('archive-toast-in') && customCss.includes('#archive-dictation-preview');
checks.settingsWindowRedirect = customJs.includes("window.electron?.bootstrap?.kind === 'settings'") && customJs.includes("try { api.requestHub?.(); } catch {}") && customJs.includes('window.close()') && customJs.includes('api.onHubRequest?.(() => { if (!dashboardEl) openDashboard(); })') && customJs.includes('function dismissNativeSettingsSurface')
  && preloadIndex.includes("send('archive:hub-request')") && preloadIndex.includes("on('archive:hub-request'") && preloadIndex.includes('onHubRequest') && preloadIndex.includes('requestHub')
  && mainCustom.includes("ipcMain.on('archive:hub-request'") && mainCustom.includes('BrowserWindow.getAllWindows()') && mainCustom.includes("win.webContents.send('archive:hub-request')") && mainCustom.includes("import { app, BrowserWindow, ipcMain, shell } from 'electron'");
checks.dictationStreaming = customJs.includes('api.dictationStart') && customJs.includes('api.dictationPush') && customJs.includes('api.dictationCancel') && customJs.includes('api.onDictationPartial') && customJs.includes('enqueueDictationHub') && customJs.includes('hubFlushPacket') && customJs.includes('cancelDictationHub') && customJs.includes('updateDictationPreview') && customJs.includes('archive-dictation-preview') && customJs.includes('DICTATION_HUB_BLOCK_S') && customJs.includes('ggml-large-v3-turbo-q5_0.bin') && customJs.includes('partialText') && !customJs.includes('dictationModel')
  && mainCustom.includes("ipcMain.handle('archive:dictation-start'") && mainCustom.includes("ipcMain.handle('archive:dictation-push'") && mainCustom.includes("ipcMain.handle('archive:dictation-cancel'") && mainCustom.includes("sender.send('archive:dictation-partial'") && mainCustom.includes('createDictationHub') && mainCustom.includes('dictationHub.shutdown()') && !mainCustom.includes('dictationModel')
  && preloadIndex.includes("invoke('archive:dictation-start'") && preloadIndex.includes("invoke('archive:dictation-push'") && preloadIndex.includes("invoke('archive:dictation-cancel'") && preloadIndex.includes("on('archive:dictation-partial'") && preloadIndex.includes('onDictationPartial');
checks.warpCustomUi = mainCustom.includes("ipcMain.handle('archive:rotate'") && mainCustom.includes('network.rotate') && mainCustom.includes('network.useSystem()') && preloadIndex.includes('rotate:()=>e.ipcRenderer.invoke') && customJs.includes('api.rotate()') && customJs.includes('api.save(values)') && customJs.includes('api.speechStatus()');

// Update 2.7.0: hub de Configuracoes OLED sem Arquivos, redesign visual, catalogo nuvem, agentes automaticos e auto update GitHub.
const updatesMain = fs.readFileSync(path.join(appOut, 'main', 'archive-updates.js'), 'utf8');
const providersJs = fs.readFileSync(path.join(appOut, 'renderer', 'archive-providers.js'), 'utf8');
checks.hubNoFiles = !customJs.includes('filesTemplate') && !customJs.includes("['files'") && !customJs.includes('Arquivos do projeto') && !customJs.includes('class="archive-dash-nav" data-view="files"') && !mainCustom.includes('listProjectFiles') && !mainCustom.includes('SKIP_FILES');
checks.v27Redesign = customCss.includes('archive-dash-card-in') && customCss.includes('archive-tab-mark') && customCss.includes('.archive-provider-hint') && customCss.includes('.archive-free-badge[data-kind="créditos iniciais"]') && customCss.includes('.archive-free-badge[data-kind="só :free"]') && customCss.includes('--archive-oled: #000000') && !customCss.includes('.archive-free-badge[data-kind="local"]') && customCss.includes('@keyframes archive-modal-in') && customCss.includes('@keyframes archive-wordmark-in')
  && indexHtml.includes('background-color: #000000') && /theme-color" content="#000000/.test(indexHtml)
  && providersJs.includes('archive-provider-hint') && providersJs.includes('APIs grátis na nuvem') && providersJs.includes('créditos iniciais') && providersJs.includes('Criar chave ↗');
checks.dashboardIpc = mainCustom.includes("ipcMain.handle('archive:dashboard'") && mainCustom.includes("ipcMain.handle('archive:notes-get'") && mainCustom.includes("ipcMain.handle('archive:notes-set'") && mainCustom.includes("ipcMain.handle('archive:continue-get'") && mainCustom.includes("ipcMain.handle('archive:continue-set'") && mainCustom.includes("ipcMain.handle('archive:free-apis'") && mainCustom.includes('freeProviders') && mainCustom.includes('archive-continue.json') && mainCustom.includes('archive-notes.json')
  && preloadIndex.includes("invoke('archive:dashboard')") && preloadIndex.includes("invoke('archive:notes-get')") && preloadIndex.includes("invoke('archive:notes-set'") && preloadIndex.includes("invoke('archive:continue-get')") && preloadIndex.includes("invoke('archive:continue-set'") && preloadIndex.includes("invoke('archive:free-apis')") && preloadIndex.includes('freeApis:');
checks.dashboardRenderer = customJs.includes('archive-dash') && customJs.includes('archive-wordmark') && customJs.includes('openDashboard') && customJs.includes('closeDashboard') && customJs.includes('refreshDashboard') && customJs.includes('DASH_VIEWS') && customJs.includes('Ctrl+Shift+D') && customJs.includes('sessionStorage') && customJs.includes('api.dashboard()') && customJs.includes('api.notesSet(') && customJs.includes('api.continueGet()') && customJs.includes('api.continueSet(') && customJs.includes('archive-dash-continue-prompt')
  && providersJs.includes('archive-free-open') && providersJs.includes('openFreeApis') && providersJs.includes('api.freeApis') && providersJs.includes('archive-free-dialog') && providersJs.includes('archive-free-item')
  && indexHtml.includes('archive-providers.js');
checks.dashboardCss = customCss.includes('.archive-dash') && customCss.includes('.archive-dash-side') && customCss.includes('.archive-dash-main') && customCss.includes('.archive-wordmark') && customCss.includes('.archive-free-item')
  && customCss.includes('html[data-archive-background="aurora"]') && customCss.includes('html[data-archive-background="nebula"]') && customCss.includes('html[data-archive-background="grid"]') && customCss.includes('html[data-archive-background="mono"]') && customCss.includes('html[data-archive-background="custom"]')
  && customCss.includes('animation: archive-aurora') && customCss.includes('animation: archive-nebula') && customCss.includes('@media (prefers-reduced-motion: reduce)') && /html\s*\{\s*background:\s*#000/.test(customCss);
checks.hubProvidersSkills = customJs.includes("['providers', '◆'") && customJs.includes("['skills', '✦'") && customJs.includes('function providersTemplate') && customJs.includes('function skillsTemplate')
  && customJs.includes('data-action="save-provider"') && customJs.includes('data-action="detect-models"') && customJs.includes('data-action="use-free"') && customJs.includes('data-action="remove-provider"') && customJs.includes('data-action="open-skills-folder"') && customJs.includes('data-action="open-skill"')
  && customJs.includes('api.providersList') && customJs.includes('api.skillsList') && customJs.includes('api.openSkillsFolder') && customJs.includes('api.openSkill') && customJs.includes('api.removeProvider') && customJs.includes('api.freeApis') && customJs.includes('pr.keyPlaceholderKey') && !customJs.includes('PROVIDER_KEY_PLACEHOLDER') && !customJs.includes('BACKGROUND_LABELS')
  && mainCustom.includes("ipcMain.handle('archive:providers-list'") && mainCustom.includes("ipcMain.handle('archive:remove-provider'") && mainCustom.includes("ipcMain.handle('archive:skills-list'") && mainCustom.includes("ipcMain.handle('archive:open-skills-folder'") && mainCustom.includes("ipcMain.handle('archive:open-skill'") && mainCustom.includes('listConfiguredProviders') && mainCustom.includes('providers.removeProvider') && mainCustom.includes('skillsLib.loadSkills()') && !mainCustom.includes('skillsLib.loadSkills(true)') && mainCustom.includes('skillsLib.getSkill(')
  && preloadIndex.includes("invoke('archive:providers-list')") && preloadIndex.includes("invoke('archive:remove-provider'") && preloadIndex.includes("invoke('archive:skills-list')") && preloadIndex.includes("invoke('archive:open-skills-folder'") && preloadIndex.includes("invoke('archive:open-skill'") && preloadIndex.includes('providersList:') && preloadIndex.includes('removeProvider:') && preloadIndex.includes('skillsList:') && preloadIndex.includes('openSkillsFolder:') && preloadIndex.includes('openSkill:')
  && customCss.includes('.archive-dash-providers') && customCss.includes('.archive-dash-provider-item') && customCss.includes('.archive-dash-provider-feedback') && customCss.includes('.archive-dash-skills') && customCss.includes('.archive-dash-skill') && customCss.includes('.archive-dash-skill-search');
// v2.10.0: idioma do hub ao vivo (pt/en/es), botoes OLED com fundo/borda/hover, pasta dos agentes,
// abertura de agente, busca de agentes, skills em lotes de 120, API do OpenCode e indice de skills.
checks.hubV210 = customJs.includes('HUB_I18N') && customJs.includes("HUB_LANGUAGES = ['pt', 'en', 'es']") && customJs.includes('function localizeDashboardShell') && customJs.includes('select class="archive-dash-language"') && customJs.includes('updateLabel(') && customJs.includes('function viewLabel(') && customJs.includes('langChanged') && customJs.includes("t('err.generic')")
  && customJs.includes('SKILL_PAGE_SIZE = 120') && customJs.includes('function filteredSkills') && customJs.includes('data-action="skills-more"') && customJs.includes('function rerenderKeepingFocus') && customJs.includes('function rerenderKeepingScroll')
  && customJs.includes('data-action="open-agents-folder"') && customJs.includes('data-action="open-agent"') && customJs.includes('data-action="open-config-folder"') && customJs.includes('archive-dash-agent-search') && customJs.includes('archive-dash-agent-chips')
  && customJs.includes('provider.publicKey') && customJs.includes('pr.filledPublic') && customJs.includes('pr.keyPlaceholderOptional') && !customJs.includes('2.9.0')
  && mainCustom.includes('function agentsFolders') && mainCustom.includes('function openFolder') && mainCustom.includes('function listAgents') && mainCustom.includes("ipcMain.handle('archive:open-agents-folder'") && mainCustom.includes("ipcMain.handle('archive:open-config-folder'") && mainCustom.includes("ipcMain.handle('archive:open-agent'") && mainCustom.includes('agentFolders') && mainCustom.includes('archive:open-agent') && !mainCustom.includes('loadSkills(true)')
  && preloadIndex.includes('openAgentsFolder:') && preloadIndex.includes('openAgent:') && preloadIndex.includes('openConfigFolder:') && preloadIndex.includes("invoke('archive:open-agents-folder'") && preloadIndex.includes("invoke('archive:open-agent'") && preloadIndex.includes("invoke('archive:open-config-folder'")
  && customCss.includes('.archive-dash-language') && customCss.includes('.archive-dash-skills-more') && customCss.includes('.archive-dash-agent-chips') && customCss.includes('.archive-dash-link:hover') && customCss.includes('.archive-dash-nav button:hover')
  && !/\.archive-dash-nav button \{[^}]*border: 1px solid transparent[^}]*background: transparent/.test(customCss) && !/\.archive-dash-link \{[^}]*background: transparent/.test(customCss) && customCss.includes('v2.11.0');
checks.skillsIndex = (() => {
  const indexFile = path.join(runtime, 'defaults', 'skills-index.json');
  if (!fs.existsSync(indexFile)) return false;
  const indexData = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
  const listed = skillsLib.loadSkills();
  const sample = listed.find(s => s.id === 'frontend-design');
  return indexData.version === 1 && Array.isArray(indexData.skills) && indexData.skills.length >= 140
    && skillsLib.skillsIndexFile() === indexFile
    && Array.isArray(listed) && listed.length >= indexData.skills.length
    && !!sample && typeof sample.name === 'string' && sample.name.length > 0 && typeof sample.description === 'string' && sample.description.length > 0
    && typeof sample.text === 'string' && sample.text.length > 100;
})();
checks.autocorrect = customJs.includes('AUTOCORRECT') && customJs.includes('autocorrectAtCaret') && customJs.includes("insertText") && customJs.includes('archiveAutocorrect') && customJs.includes("'off'") && customJs.includes('[data-mention]') && customJs.includes('archive-dash-autocorrect');
checks.continuation = customJs.includes('checkContinuation') && customJs.includes('setInterval(checkContinuation') && customJs.includes('archive-dash-continue-enabled') && customJs.includes('archive-dash-continue-prompt') && customJs.includes('AUTO_WARP_LIMIT');
checks.autoUpdateGithub = updatesMain.includes('api.github.com') && updatesMain.includes('ArchiveCode-Setup.exe') && updatesMain.includes('/wait-pid=') && updatesMain.includes('sha256') && updatesMain.includes('ARCHIVE_DISABLE_UPDATE') && updatesMain.includes('pickRelease') && updatesMain.includes('archive:update-state') && updatesMain.includes('registerArchiveUpdates') && updatesMain.includes('/silent') && updatesMain.includes('/no-launch')
  && preloadIndex.includes("invoke('archive:update-status')") && preloadIndex.includes("invoke('archive:update-check')") && preloadIndex.includes("invoke('archive:update-install')") && preloadIndex.includes("on('archive:update-state'") && preloadIndex.includes('onUpdateState')
  && customJs.includes('refreshUpdateState') && customJs.includes('api.updateStatus()') && customJs.includes('api.updateCheck()') && customJs.includes('api.updateInstall()') && customJs.includes('api.onUpdateState');
const jailbreakAssets = fs.existsSync(path.join(runtime, 'defaults', 'jailbreaks')) ? fs.readdirSync(path.join(runtime, 'defaults', 'jailbreaks')).filter(n => n.endsWith('.txt')) : [];
checks.jailbreakAssets = jailbreakAssets.length === 2 && jailbreakAssets.includes('CARCARA_JB_DeepSeek-V4.1-Flash-1214.txt') && jailbreakAssets.includes('spiker.txt');
checks.brandTitle = indexText.includes('prod:`Archive Code`') && indexText.includes('title:`Archive Code`') && !OLD_BRAND_RE.test(indexHtml) && indexHtml.includes('Archive Code');
checks.brandRenderer = customJs.includes('ARCHIVE') && customJs.includes('Archive Code') && !OLD_BRAND_RE.test(customJs);
checks.brandI18n = rendererMain.includes('Archive') && rendererBr.includes('Archive') && !OLD_BRAND_RE.test(rendererMain) && !OLD_BRAND_RE.test(rendererBr);

// WARP v2: rotacao real por IP com estrategias, blacklist de IP queimado e sonda diagnostica (nunca bloqueia).
const warpSource = fs.readFileSync(path.join(runtime, 'warp.cjs'), 'utf8');
checks.warpIpOnly = !/account-limit|ResetAt|formatDuration|Cota gratis da conta/.test(warpSource) && warpSource.includes('rotate-keys') && warpSource.includes('warp-burned.json') && warpSource.includes("reason: 'rate-limit'") && warpSource.includes("Message: 'IP novo verificado'") && warpSource.includes('async function status') && warpSource.includes('function useSystem') && warpSource.includes('Internet normal ativada');
const warpLib = require(path.join(runtime, 'warp.cjs'));
function makeWarpEnv({ initialIp = '104.28.197.1', pool = ['104.28.197.2', '104.28.197.3', '104.28.197.4'], endpointIp = '104.28.197.99', probe = null } = {}) {
  let connected = true;
  let ip = initialIp;
  let mode = 'none';
  let poolIndex = 0;
  let endpointCount = 0;
  let clock = Date.parse('2026-12-21T23:00:00Z');
  const calls = [];
  const probes = [];
  let callsAtProbe = null;
  const command = async list => {
    const key = list.join(' ');
    calls.push(key);
    if (key === 'status') return connected ? 'Status update: Connected' : 'Status update: Disconnected';
    if (key === 'disconnect') { connected = false; return ''; }
    if (key === 'connect') {
      connected = true;
      if (mode === 'endpoint') { endpointCount++; ip = endpointIp; }
      else if (mode === 'hold') { /* mantem o IP atual */ }
      else { ip = pool[Math.min(poolIndex, pool.length - 1)]; poolIndex++; }
      return '';
    }
    if (key === 'tunnel rotate-keys') { mode = 'none'; return 'Success'; }
    if (key.startsWith('tunnel endpoint set ')) { mode = 'endpoint'; return 'Success'; }
    if (key === 'tunnel endpoint reset') { mode = 'none'; return 'Success'; }
    return '';
  };
  const request = async (url) => {
    if (String(url).includes('cloudflare.com')) {
      return { ok: true, status: 200, text: async () => 'fl=1\nwarp=on\nip=' + ip + '\n' };
    }
    throw new Error('request inesperado: ' + url);
  };
  const probeFn = async ({ ip: probedIp }) => {
    probes.push(probedIp);
    callsAtProbe = calls.slice();
    return probe ? probe(probedIp, probes.length) : { ok: true, status: 200, reason: 'ok', type: '', message: '', retryAfter: 0 };
  };
  return {
    command, request, probeFn, calls, probes,
    now: () => clock,
    advance: ms => { clock += ms; },
    setIp: value => { ip = value; },
    get ip() { return ip; },
    get connected() { return connected; },
    get callsAtProbe() { return callsAtProbe; }
  };
}

async function warpTests() {
  const warpChecks = {};
  const mk = name => path.join(tmp, 'warp-' + name);
  const sleep = async () => {};

  // 1) Rotaciona de verdade: reconnect devolve o mesmo IP, rotate-keys entrega IP novo e a sonda aprova.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.1', pool: ['104.28.197.1', '104.28.197.10', '104.28.197.11'] });
    const profile = mk('ok');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, credential: { access: 'tok', org: 'org' }, probe: env.probeFn });
    const r = await ctrl.rotate();
    const saved = JSON.parse(fs.readFileSync(path.join(profile, 'warp-burned.json'), 'utf8'));
    warpChecks.rotateOk = r.Reason === 'ok' && r.Address === '104.28.197.10' && r.Changed === true && r.PreviousAddress === '104.28.197.1' && r.Strategy === 'rotate-keys' && r.Attempts === 2 && env.probes.length === 1 && env.probes[0] === '104.28.197.10' && saved.lastAddress === '104.28.197.10' && env.connected === true && r.Message === 'IP novo verificado';
  }
  // 2) 429 (inclusive FreeUsageLimitError) na sonda e so diagnostico: o IP novo e entregue, a troca nao para,
  //    o motivo fica registrado em seen e a proxima rotacao entrega outro IP sem cache de conta nem reset.
  {
    const env = makeWarpEnv({
      initialIp: '104.28.197.1', pool: ['104.28.197.20', '104.28.197.21'],
      probe: async (ip, n) => n === 1
        ? { ok: false, status: 429, reason: 'rate-limit', type: 'FreeUsageLimitError', message: 'free usage limit', retryAfter: 4200 }
        : { ok: true, status: 200, reason: 'ok', type: '', message: '', retryAfter: 0 }
    });
    const profile = mk('limit');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, probe: env.probeFn });
    const r1 = await ctrl.rotate();
    const saved1 = JSON.parse(fs.readFileSync(path.join(profile, 'warp-burned.json'), 'utf8'));
    const st = await ctrl.status();
    env.advance(60000);
    const r2 = await ctrl.rotate();
    warpChecks.rateLimitDoesNotBlock = r1.Reason === 'ok' && r1.Address === '104.28.197.20' && r1.Changed === true && r1.Attempts === 1
      && r1.Probe?.Reason === 'rate-limit' && r1.Probe?.Type === 'FreeUsageLimitError' && r1.Probe?.RetryAfter === 4200
      && saved1.seen.some(s => s.ip === '104.28.197.20' && s.reason === 'rate-limit') && saved1.lastAddress === '104.28.197.20' && !('account' in saved1) && !('ResetAt' in saved1) && !('ResetAt' in r1)
      && st.Address === '104.28.197.20' && st.Reason === '' && st.Mode === 'warp' && st.Connected === true && !('ResetAt' in st)
      && r2.Reason === 'ok' && r2.Address === '104.28.197.21' && r2.PreviousAddress === '104.28.197.20' && r2.Changed === true && r2.Attempts === 1
      && env.probes.join(',') === '104.28.197.20,104.28.197.21';
  }
  // 3) IP marcado como queimado no estado NAO bloqueia a troca: se difere do IP atual, e
  //    entregue como sucesso normal e a sonda registra o diagnostico.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.1', pool: ['104.28.197.30', '104.28.197.31'] });
    const profile = mk('burn');
    fs.mkdirSync(profile, { recursive: true });
    const at = new Date(env.now()).toISOString();
    fs.writeFileSync(path.join(profile, 'warp-burned.json'), JSON.stringify({ seen: [], burned: [{ ip: '104.28.197.30', at }], lastAddress: '104.28.197.1', updatedAt: at }));
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, probe: env.probeFn });
    const r = await ctrl.rotate();
    const saved = JSON.parse(fs.readFileSync(path.join(profile, 'warp-burned.json'), 'utf8'));
    warpChecks.burnedDoesNotBlock = r.Reason === 'ok' && r.Address === '104.28.197.30' && r.PreviousAddress === '104.28.197.1' && r.Changed === true && r.Attempts === 1 && r.Message === 'IP novo verificado'
      && env.probes.length === 1 && env.probes[0] === '104.28.197.30' && env.connected === true
      && saved.lastAddress === '104.28.197.30' && saved.seen.some(s => s.ip === '104.28.197.30');
  }
  // 4) Endpoint alternativo: seta o endpoint, reconecta uma vez, sonda o IP novo e reseta o
  //    endpoint antes de entregar; o endpoint seguinte nunca e tocado.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.1', pool: ['104.28.197.1', '104.28.197.1'], endpointIp: '104.28.197.40' });
    const profile = mk('endpoint');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, endpoints: ['162.159.198.3:443', '162.159.198.4:443'], probe: env.probeFn, credential: { access: 'tok', org: 'org' } });
    const r = await ctrl.rotate();
    const atProbe = env.callsAtProbe || [];
    const lastEndpointCall = atProbe.filter(c => c.startsWith('tunnel endpoint')).pop();
    warpChecks.endpointFresh = r.Reason === 'ok' && r.Address === '104.28.197.40' && r.Strategy === 'endpoint:162.159.198.3:443' && r.Attempts === 3
      && lastEndpointCall === 'tunnel endpoint reset' && env.probes[0] === '104.28.197.40' && env.calls.filter(c => c === 'tunnel endpoint reset').length === 1
      && env.connected === true && !env.calls.includes('tunnel endpoint set 162.159.198.4:443');
  }
  // 5) Todos os IPs iguais ao atual: nenhuma estrategia muda o IP, as duas rodadas rodam,
  //    endpoints sao resetados e o retorno segue conectado (Reason ok, Changed false) com o
  //    IP atual, sem mensagem falsa de falha; chamar de novo roda outra vez (sem cooldown).
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.1', pool: ['104.28.197.1', '104.28.197.1'], endpointIp: '104.28.197.1' });
    const profile = mk('allsame');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, endpoints: ['162.159.198.3:443', '162.159.198.4:443'], probe: env.probeFn });
    const r = await ctrl.rotate();
    const sets = env.calls.filter(c => c.startsWith('tunnel endpoint set ')).length;
    const resets = env.calls.filter(c => c === 'tunnel endpoint reset').length;
    warpChecks.allSameOk = r.Reason === 'ok' && r.Connected === true && r.Changed === false && r.Address === '104.28.197.1' && r.PreviousAddress === '104.28.197.1'
      && r.Attempts === 8 && r.Probe === null && env.probes.length === 0 && sets === 4 && resets === 4
      && env.calls[env.calls.length - 1] !== 'tunnel endpoint set 162.159.198.4:443' && env.connected === true
      && /^WARP reconectado; IP atual: 104\.28\.197\.1$/.test(r.Message) && !/Nenhum IP novo|não foi possível|ip-burned/i.test(r.Message);
    const callsBefore = env.calls.length;
    const again = await ctrl.rotate();
    warpChecks.noCooldownOnOk = again.Cooldown === undefined && again.Reason === 'ok' && again.Attempts === 8 && env.calls.length > callsBefore;
  }
  // 6) Credencial recusada: o IP novo e entregue e a sonda fica registrada como auth no diagnostico.
  {
    const env = makeWarpEnv({
      initialIp: '104.28.197.1', pool: ['104.28.197.50'],
      probe: async () => ({ ok: false, status: 401, reason: 'auth', type: 'authentication_error', message: 'invalid token', retryAfter: 0 })
    });
    const profile = mk('auth');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, probe: env.probeFn });
    const r = await ctrl.rotate();
    const saved = JSON.parse(fs.readFileSync(path.join(profile, 'warp-burned.json'), 'utf8'));
    warpChecks.authDiagnostic = r.Reason === 'ok' && r.Address === '104.28.197.50' && r.Attempts === 1 && env.probes.length === 1
      && r.Probe?.Reason === 'auth' && r.Probe?.Status === 401 && saved.seen.some(s => s.ip === '104.28.197.50' && s.reason === 'auth');
  }
  // 7) defaultProbe: classifica 200/429 FreeUsage/429 comum/401/rede/sem credencial.
  {
    const mkResp = (status, body, retry = '') => ({ ok: status >= 200 && status < 300, status, headers: { get: name => name === 'retry-after' ? retry : null }, text: async () => typeof body === 'string' ? body : JSON.stringify(body) });
    const cred = { access: 'tok', org: 'org' };
    const ok = await warpLib.defaultProbe({ credential: cred, request: async () => mkResp(200, { id: 'x' }) });
    const limit = await warpLib.defaultProbe({ credential: cred, request: async () => mkResp(429, { error: { type: 'FreeUsageLimitError', message: 'free limit' } }, '4321') });
    const rate = await warpLib.defaultProbe({ credential: cred, request: async () => mkResp(429, { error: { type: 'rate_limit_exceeded', message: 'too many' } }, '30') });
    const auth = await warpLib.defaultProbe({ credential: cred, request: async () => mkResp(401, { error: { type: 'authentication_error', message: 'bad' } }) });
    const net = await warpLib.defaultProbe({ credential: cred, request: async () => { throw new Error('ECONNRESET'); } });
    const none = await warpLib.defaultProbe({ credential: null, request: async () => mkResp(200, {}) });
    warpChecks.probeClassify = ok.reason === 'ok' && ok.ok === true && limit.reason === 'rate-limit' && limit.ok === false && limit.type === 'FreeUsageLimitError' && limit.retryAfter === 4321 && rate.reason === 'rate-limit' && rate.retryAfter === 30 && auth.reason === 'auth' && auth.ok === false && net.reason === 'network' && net.ok === false && none.reason === 'no-credential' && none.ok === false;
  }
  // 8) Leitura da credencial OAuth na tabela credential do opencode.db (sem revelar o token).
  {
    let credOk = false;
    try {
      const profile = mk('cred');
      const dir = path.join(profile, 'xdg', 'data', 'opencode');
      fs.mkdirSync(dir, { recursive: true });
      const { DatabaseSync } = require('node:sqlite');
      const db = new DatabaseSync(path.join(dir, 'opencode.db'));
      db.exec('create table credential (id text, integration_id text, active integer, value text)');
      const ins = db.prepare('insert into credential values (?,?,?,?)');
      ins.run('old', 'opencode', 0, JSON.stringify({ access: 'velho', orgID: 'org-old' }));
      ins.run('new', 'opencode', 1, JSON.stringify({ access: 'tok-teste', orgID: 'org-teste', email: 'a@b.c' }));
      db.close();
      const cred = warpLib.readCredential(profile);
      credOk = !!cred && cred.access === 'tok-teste' && cred.org === 'org-teste';
    } catch (error) { credOk = false; }
    warpChecks.readCredential = credOk;
  }
  // 9) Internet normal: desconecta o WARP e confirma o modo sistema.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.1' });
    const profile = mk('system');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, probe: env.probeFn });
    const r = await ctrl.useSystem();
    warpChecks.useSystem = r.Mode === 'system' && r.Connected === false && r.Busy === false && r.Message === 'Internet normal ativada. WARP desconectado.' && env.connected === false && env.calls.includes('disconnect');
  }
  // 10) Metodo por comando proprio: roda ipCommand, confirma o IP novo pela sonda, roda
  //     ipRestore e registra o IP no estado.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.60' });
    const ran = [];
    const profile = mk('custom');
    const ctrl = warpLib.createController({
      command: env.command, sleep, request: env.request, now: env.now, profile,
      ipOptions: { ipMethod: 'custom', ipCommand: 'meu-rotador --next', ipRestore: 'restaurar-rede' },
      runCommand: async (line, timeout) => { ran.push([line, timeout]); if (line === 'meu-rotador --next') env.setIp('104.28.197.61'); return ''; }
    });
    const st = await ctrl.status();
    const r = await ctrl.rotate();
    const saved = JSON.parse(fs.readFileSync(path.join(profile, 'warp-burned.json'), 'utf8'));
    warpChecks.customOk = st.Mode === 'custom' && st.Method === 'custom'
      && r.Reason === 'ok' && r.Method === 'custom' && r.Mode === 'custom' && r.Strategy === 'custom' && r.Address === '104.28.197.61' && r.PreviousAddress === '104.28.197.60' && r.Changed === true && r.Message === 'IP novo verificado'
      && ran.length === 2 && ran[0][0] === 'meu-rotador --next' && ran[0][1] === 120000 && ran[1][0] === 'restaurar-rede' && ran[1][1] === 60000
      && saved.lastAddress === '104.28.197.61' && saved.seen.some(s => s.ip === '104.28.197.61' && s.reason === 'ok');
  }
  // 11) Comando proprio: sem comando, comando que falha, comando que nao muda o IP e sem rede.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.70' });
    const profile = mk('custom-err');
    const base = { command: env.command, sleep, request: env.request, now: env.now, profile };
    const none = await warpLib.createController({ ...base, ipOptions: { ipMethod: 'custom', ipCommand: '', ipRestore: '' } }).rotate();
    const failed = await warpLib.createController({ ...base, ipOptions: { ipMethod: 'custom', ipCommand: 'falha' }, runCommand: async () => { throw Error('saiu 1'); } }).rotate();
    const unchanged = await warpLib.createController({
      ...base, sleep: async () => { env.advance(700); }, ipOptions: { ipMethod: 'custom', ipCommand: 'noop' }, runCommand: async () => ''
    }).rotate();
    const offline = await warpLib.createController({
      ...base, sleep: async () => { env.advance(700); }, ipOptions: { ipMethod: 'custom', ipCommand: 'noop' }, runCommand: async () => '',
      request: async () => { throw Error('offline'); }
    }).rotate();
    warpChecks.customErrors = none.Reason === 'no-command' && none.Attempts === 0 && none.Changed === false && /Nenhum comando/.test(none.Message)
      && failed.Reason === 'command-failed' && failed.Attempts === 1 && /saiu 1/.test(failed.Message)
      && unchanged.Reason === 'unchanged' && unchanged.Attempts === 1 && unchanged.Changed === false && unchanged.Address === '104.28.197.70' && /mesmo/.test(unchanged.Message)
      && offline.Reason === 'network' && offline.Address === '' && /não confirmou/.test(offline.Message);
  }
  // 12) Internet normal no metodo por comando: roda ipRestore; sem ipRestore, explica o que falta.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.80' });
    const ran = [];
    const profile = mk('custom-sys');
    const ctrl = warpLib.createController({
      command: env.command, sleep, request: env.request, now: env.now, profile,
      ipOptions: { ipMethod: 'custom', ipCommand: 'rot', ipRestore: 'restaurar-rede' },
      runCommand: async (line, timeout) => { ran.push([line, timeout]); }
    });
    const r = await ctrl.useSystem();
    const noRestore = await warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile: mk('custom-sys2'), ipOptions: { ipMethod: 'custom', ipCommand: 'rot', ipRestore: '' } }).useSystem();
    warpChecks.customSystem = r.Mode === 'system' && r.Method === 'custom' && r.Connected === false && r.Reason === 'ok' && r.Message === 'Internet normal restaurada pelo comando configurado.'
      && ran.length === 1 && ran[0][0] === 'restaurar-rede' && ran[0][1] === 120000
      && noRestore.Reason === 'no-command' && noRestore.Mode === 'system' && /restauração/.test(noRestore.Message);
  }
  const networkLib = require(path.join(runtime, 'network.cjs'));
  warpChecks.exports = !('formatDuration' in warpLib) && typeof warpLib.createController === 'function' && typeof warpLib.defaultProbe === 'function' && typeof warpLib.readCredential === 'function' && typeof warpLib.rotate === 'function' && typeof warpLib.status === 'function' && typeof warpLib.useSystem === 'function' && typeof warpLib.trace === 'function'
    && typeof warpLib.runShell === 'function' && Array.isArray(warpLib.IP_METHODS) && warpLib.IP_METHODS.join(',') === 'warp,custom'
    && typeof networkLib.prepare === 'function' && typeof networkLib.rotate === 'function' && typeof networkLib.status === 'function' && typeof networkLib.useSystem === 'function' && typeof networkLib.configure === 'function' && typeof networkLib.readIpOptions === 'function'
    && warpLib.PROBE_MODEL === 'deepseek-v4.1-flash-free' && warpLib.GATEWAY_URL === 'https://opencode.ai/inference/openai/v1/chat/completions' && Array.isArray(warpLib.ROTATION_ENDPOINTS) && warpLib.ROTATION_ENDPOINTS.length >= 7;
  return warpChecks;
}

(async () => {
  let warpChecks = {};
  let warpError = null;
  try { warpChecks = await warpTests(); }
  catch (error) { warpError = String(error?.stack || error); }
  for (const [name, value] of Object.entries(warpChecks)) checks['warp.' + name] = !!value;
  if (warpError) checks.warpRuntime = false;
  console.log(JSON.stringify({ tmp, checks, warpError, speechSample: speechResult.text ? String(speechResult.text).slice(0, 120) : null, speechMs: speechResult.ms || null, routerSample: routerText.split(/\r?\n/).slice(0, 4), crackRouterSample: crackRouterText.split(/\r?\n/).slice(0, 4), mcpStderr: (mcpRun.stderr || '').trim().slice(0, 200), skwStderr: (skwRun.stderr || '').trim().slice(0, 300), speechStderr: (speechRun.stderr || '').trim().slice(0, 200) }, null, 2));
  let failed = 0;
  for (const [name, value] of Object.entries(checks)) {
    if (value === false || value === 0) { console.error('FALHOU: ' + name); failed++; }
  }
  if (failed) process.exitCode = 1;
  fs.rmSync(tmp, { recursive: true, force: true });
})();
