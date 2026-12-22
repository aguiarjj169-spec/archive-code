// Cliente CDP minimo para inspecionar a janela Electron durante os testes.
// Uso: node tools/cdp-client.js <porta> <arquivo-js-ou-expressao> [--shot saida.png]
const fs = require('node:fs');

async function main() {
  const port = process.argv[2] || '9333';
  const source = process.argv[3] || '';
  const shotIndex = process.argv.indexOf('--shot');
  const shot = shotIndex >= 0 ? process.argv[shotIndex + 1] : '';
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
    } else if (message.method === 'Runtime.exceptionThrown' || message.method === 'Runtime.consoleAPICalled') {
      events.push(message);
    }
  };
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const callId = ++id;
    pending.set(callId, { resolve, reject });
    ws.send(JSON.stringify({ id: callId, method, params }));
  });
  await send('Runtime.enable');
  const expression = fs.existsSync(source) ? fs.readFileSync(source, 'utf8') : source;
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
  if (result.exceptionDetails) {
    console.error('EXCEPTION:', JSON.stringify(result.exceptionDetails.exception?.description || result.exceptionDetails.text));
  } else {
    const value = result.result?.value;
    console.log(typeof value === 'string' ? value : JSON.stringify(value, null, 2));
  }
  if (shot) {
    const image = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(shot, Buffer.from(image.data, 'base64'));
    console.error('screenshot: ' + shot);
  }
  await new Promise(resolve => setTimeout(resolve, 300));
  for (const event of events) {
    if (event.method === 'Runtime.exceptionThrown') console.error('CONSOLE-EXCEPTION:', event.params.exceptionDetails.text, event.params.exceptionDetails.exception?.description || '');
    else if (event.params.type === 'error' || event.params.type === 'warning') console.error('CONSOLE-' + event.params.type.toUpperCase() + ':', event.params.args.map(arg => arg.value ?? arg.description ?? '').join(' ').slice(0, 600));
  }
  ws.close();
}
main().catch(error => { console.error(error); process.exit(1); });
