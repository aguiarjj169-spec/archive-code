const { spawn } = require('node:child_process');
const fs = require('node:fs');
const network = require('./network.cjs');
const skills = require('./archive-skills.cjs');
const { DEFAULT_PORT } = require('./paths.cjs');

// Le o estado real gravado pelo motor CLI: { id, version, url, pid, password }.
function readService(paths) {
  try {
    const raw = JSON.parse(fs.readFileSync(paths.service, 'utf8'));
    if (typeof raw?.url !== 'string' || !URL.canParse(raw.url) || typeof raw?.password !== 'string' || !raw.password) return null;
    const parsed = new URL(raw.url);
    if (parsed.hostname === '0.0.0.0') parsed.hostname = '127.0.0.1';
    return { raw, origin: parsed.origin, password: raw.password };
  } catch {
    return null;
  }
}

async function reachable(service) {
  try {
    const auth = 'Basic ' + Buffer.from('opencode:' + service.password).toString('base64');
    const response = await fetch(service.origin + '/api/info', { headers: { Authorization: auth }, signal: AbortSignal.timeout(1500) });
    return response.ok;
  } catch {
    return false;
  }
}

async function ensureService(paths, env) {
  let service = readService(paths);
  if (service && await reachable(service)) return service;
  const child = spawn(paths.cli, ['serve', '--service', '--port', String(DEFAULT_PORT)], { env, detached: true, windowsHide: true, stdio: 'ignore' });
  child.on('error', () => {});
  child.unref();
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 300));
    service = readService(paths);
    if (service && await reachable(service)) return service;
  }
  throw new Error('Nao foi possivel iniciar o servico do Archive Code.');
}

(async () => {
  const { paths, env } = await network.prepare();
  // Sincroniza .opencode (MCP archive-skills e poda de cópias default de skills) no projeto atual.
  try {
    const sync = skills.syncProject(process.cwd());
    if (sync.removed) console.error(`[Archive] .opencode sincronizado em ${sync.root} (${sync.removed} cópias default de skills removidas, ${sync.skills} skills próprias).`);
  } catch (error) {
    console.error('[Archive] aviso ao sincronizar .opencode: ' + error.message);
  }
  const service = await ensureService(paths, env);
  env.OPENCODE_PASSWORD = service.password;
  // O binario CLI compilado le a variavel de servidor do motor; mantenha-a para o TUI conectar ao servico.
  env[Buffer.from('U1BJS0VSQ09ERV9TRVJWRVJfVVJM', 'base64').toString()] = service.origin;
  const child = spawn(paths.cli, process.argv.slice(2), { env, stdio: 'inherit', windowsHide: false });
  child.on('error', error => { console.error(error.message); process.exitCode = 1; });
  child.on('exit', code => process.exit(code ?? 1));
})().catch(error => { console.error('Archive Code: ' + error.message); process.exitCode = 1; });
