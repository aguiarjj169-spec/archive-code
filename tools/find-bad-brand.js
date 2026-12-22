// Localiza ocorrencias de "Archive Opencode" fora de literais de string no renderer.
const fs = require('node:fs');
const path = require('node:path');
const root = process.argv[2];
const needle = 'Archive Opencode';
const files = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f);
    else if (/\.(js|html)$/i.test(e.name)) files.push(f);
  }
}
walk(path.join(root, 'out', 'renderer'));
const quoteChars = new Set(['`', "'", '"']);
let flagged = 0;
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  let i = 0;
  while ((i = text.indexOf(needle, i)) !== -1) {
    const before = text[i - 1] || '';
    const after = text[i + needle.length] || '';
    const quoted = quoteChars.has(before) && quoteChars.has(after);
    if (!quoted) {
      flagged++;
      console.log(path.relative(root, file) + ' @' + i + ' :: ' + JSON.stringify(text.slice(Math.max(0, i - 120), i + 140)));
      if (flagged > 60) process.exit(0);
    }
    i += needle.length;
  }
}
console.log('total fora de aspas: ' + flagged);
