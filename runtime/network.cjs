const { initialize, resolvePaths, environment } = require('./paths.cjs');
const createSettings = require('./agents-settings.cjs');
const warpLib = require('./warp.cjs');

const proxyKeys = ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy', 'ALL_PROXY', 'all_proxy'];
let controller = null;
let configDir = '';
let ipOptions = { ipMethod: 'warp', ipCommand: '', ipRestore: '' };

// Le a escolha de troca de IP salva pelo overlay (archive-ui.json no config do Archive).
function readIpOptions() {
  if (!configDir) return ipOptions;
  try {
    const saved = createSettings(configDir).read();
    ipOptions = { ipMethod: saved.ipMethod, ipCommand: saved.ipCommand, ipRestore: saved.ipRestore };
  } catch {}
  return ipOptions;
}

function warp() {
  if (!controller) controller = warpLib.createController({ ipOptions: { ...ipOptions } });
  return controller;
}

function configure(profile, options = {}) {
  configDir = options.config || configDir;
  if (options.ipOptions) Object.assign(ipOptions, options.ipOptions);
  controller = warpLib.createController({ profile, ipOptions: () => readIpOptions() });
  return controller;
}

function removeLegacyProxy(env) {
  for (const name of proxyKeys) {
    if (/^http:\/\/127\.0\.0\.1:17890\/?$/.test(env[name] || '')) delete env[name];
  }
  return env;
}

async function prepare(options = {}) {
  const paths = initialize(resolvePaths(options));
  configure(paths.profile, { config: paths.config });
  const env = removeLegacyProxy(environment(paths));
  return { paths, env };
}

module.exports = {
  prepare,
  removeLegacyProxy,
  configure,
  readIpOptions,
  status: (...args) => warp().status(...args),
  rotate: overrides => warp().rotate(overrides || readIpOptions()),
  useSystem: (...args) => warp().useSystem(...args)
};
