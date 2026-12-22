const { initialize, resolvePaths, environment } = require('./paths.cjs');
const warpLib = require('./warp.cjs');

const proxyKeys = ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy', 'ALL_PROXY', 'all_proxy'];
let controller = null;

function warp() {
  if (!controller) controller = warpLib.createController();
  return controller;
}

function configure(profile) {
  controller = warpLib.createController({ profile });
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
  configure(paths.profile);
  const env = removeLegacyProxy(environment(paths));
  return { paths, env };
}

module.exports = {
  prepare,
  removeLegacyProxy,
  configure,
  status: (...args) => warp().status(...args),
  rotate: (...args) => warp().rotate(...args),
  useSystem: (...args) => warp().useSystem(...args)
};
