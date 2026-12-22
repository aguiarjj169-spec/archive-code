// Gera overlay/renderer/archive-tokens.css a partir dos tokens CSS pristine,
// neutralizando toda a paleta roxa (matiz 195-350 -> cinza-azulado 215, baixa saturação)
// e adicionando um bloco final de superficies de vidro translucidas.
const fs = require('node:fs');
const path = require('node:path');

const os = require('node:os');
const legacyName = encoded => Buffer.from(encoded, 'base64').toString();
const src = process.argv[2] || path.join(os.tmpdir(), 'archive_pristine_app', 'out', 'renderer', legacyName('c3Bpa2VyLXRva2Vucy5jc3M='));
const out = process.argv[3] || path.join(__dirname, '..', 'overlay', 'renderer', 'archive-tokens.css');

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
function hexToRgb(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (h.length === 4) h = h.split('').map(c => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
  return { r, g, b, a };
}
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return [h * 360, s, l];
}
function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const conv = t => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [Math.round(conv(h + 1 / 3) * 255), Math.round(conv(h) * 255), Math.round(conv(h - 1 / 3) * 255)];
}
function neutralizeColor(kind, raw) {
  let r, g, b, a = 1;
  if (kind === 'hex') {
    const p = hexToRgb(raw);
    r = p.r; g = p.g; b = p.b; a = p.a;
  } else {
    const m = raw.match(/rgba?\(([^)]+)\)/i);
    if (!m) return raw;
    const parts = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    [r, g, b] = parts; a = parts.length > 3 ? parts[3] : 1;
  }
  let [h, s, l] = rgbToHsl(r, g, b);
  if (s > 0.015) {
    if (h >= 190 && h <= 355) {
      const purple = h >= 240 && h <= 340;
      h = 215;
      s = purple ? Math.min(s * 0.22, 0.13) : Math.min(s * 0.55, 0.24);
    }
  } else if (h >= 190 && h <= 355) {
    h = 215;
  }
  const [nr, ng, nb] = hslToRgb(h, s, l);
  const alpha = Math.round(clamp(a, 0, 1) * 1000) / 1000;
  if (alpha >= 1) return '#' + [nr, ng, nb].map(v => v.toString(16).padStart(2, '0')).join('');
  return `rgba(${nr}, ${ng}, ${nb}, ${alpha})`;
}

let css = fs.readFileSync(src, 'utf8');
// neutraliza hex e rgb/rgba
css = css.replace(/#[0-9a-fA-F]{3,8}\b/g, m => neutralizeColor('hex', m));
css = css.replace(/rgba?\([^)]+\)/gi, m => neutralizeColor('rgb', m));

const glass = `
/* ==== CAMADA DE VIDRO ARCHIVE (aplica depois de todas as variaveis) ==== */
:root {
  --background-base: rgba(8, 10, 14, 0.42) !important;
  --background-weak: rgba(8, 10, 14, 0.30) !important;
  --background-strong: rgba(8, 10, 14, 0.50) !important;
  --background-stronger: rgba(10, 12, 17, 0.46) !important;
  --v2-background-bg-base: rgba(8, 10, 14, 0.42) !important;
  --v2-background-bg-deep: rgba(6, 8, 11, 0.36) !important;
  --v2-background-bg-layer-01: rgba(15, 18, 25, 0.46) !important;
  --v2-background-bg-layer-02: rgba(22, 26, 35, 0.54) !important;
  --v2-background-bg-layer-03: rgba(32, 37, 48, 0.60) !important;
  --v2-background-bg-layer-04: rgba(44, 50, 64, 0.66) !important;
  --base: rgba(15, 18, 25, 0.46) !important;
  --base2: rgba(15, 18, 25, 0.46) !important;
  --base3: rgba(22, 26, 35, 0.54) !important;
  --surface-base: rgba(15, 18, 25, 0.44) !important;
  --surface-base-hover: rgba(30, 35, 46, 0.58) !important;
  --surface-base-active: rgba(38, 44, 58, 0.64) !important;
  --surface-inset-base: rgba(12, 14, 19, 0.44) !important;
  --surface-inset-base-hover: rgba(20, 24, 32, 0.54) !important;
  --surface-inset-strong: rgba(6, 8, 11, 0.42) !important;
  --surface-inset-strong-hover: rgba(6, 8, 11, 0.50) !important;
  --surface-raised-base: rgba(20, 24, 32, 0.54) !important;
  --surface-raised-base-hover: rgba(32, 37, 48, 0.62) !important;
  --surface-raised-base-active: rgba(42, 48, 62, 0.66) !important;
  --surface-float-base: rgba(14, 17, 23, 0.66) !important;
  --surface-float-base-hover: rgba(24, 28, 37, 0.72) !important;
  --surface-raised-strong: rgba(44, 50, 64, 0.66) !important;
  --surface-raised-strong-hover: rgba(62, 70, 88, 0.74) !important;
  --surface-raised-stronger: rgba(58, 66, 84, 0.70) !important;
  --input-base: rgba(10, 12, 17, 0.55) !important;
  --input-hover: rgba(16, 20, 27, 0.62) !important;
  --button-secondary-base: rgba(255, 255, 255, 0.06) !important;
  --button-primary-base: rgba(238, 243, 250, 0.92) !important;
  --border-base: rgba(255, 255, 255, 0.14) !important;
  --border-hover: rgba(255, 255, 255, 0.24) !important;
  --border-active: rgba(255, 255, 255, 0.32) !important;
  --border-focus: rgba(255, 255, 255, 0.38) !important;
  --border-selected: rgba(255, 255, 255, 0.45) !important;
  --border-weak-base: rgba(255, 255, 255, 0.09) !important;
  --border-strong-base: rgba(255, 255, 255, 0.26) !important;
  --v2-border-border-muted: rgba(255, 255, 255, 0.10) !important;
  --v2-border-border-base: rgba(255, 255, 255, 0.16) !important;
  --v2-border-border-strong: rgba(255, 255, 255, 0.28) !important;
  --text-base: #eef3fa !important;
  --v2-text-text-base: #eef3fa !important;
  --v2-text-text-accent: #cfe6f2 !important;
  --v2-text-text-accent-hover: #e6f4fb !important;
  --text-interactive-base: #cfe6f2 !important;
  --icon-interactive-base: #cfe6f2 !important;
  --border-interactive-base: rgba(207, 230, 242, 0.45) !important;
  --border-interactive-hover: rgba(230, 244, 251, 0.7) !important;
  --border-interactive-active: rgba(230, 244, 251, 0.85) !important;
  --border-interactive-selected: rgba(230, 244, 251, 0.85) !important;
  --border-interactive-focus: rgba(230, 244, 251, 0.75) !important;
  --surface-interactive-base: rgba(255, 255, 255, 0.16) !important;
  --surface-interactive-hover: rgba(255, 255, 255, 0.24) !important;
  --surface-interactive-weak: rgba(255, 255, 255, 0.08) !important;
  --surface-interactive-weak-hover: rgba(255, 255, 255, 0.14) !important;
  --surface-brand-base: rgba(255, 255, 255, 0.22) !important;
  --surface-brand-hover: rgba(255, 255, 255, 0.32) !important;
  --input-active: rgba(255, 255, 255, 0.22) !important;
  --input-selected: rgba(255, 255, 255, 0.26) !important;
  --input-focus: rgba(255, 255, 255, 0.20) !important;
  --surface-info-base: rgba(120, 150, 176, 0.35) !important;
  --surface-info-weak: rgba(120, 150, 176, 0.18) !important;
  --surface-info-strong: #dbe8f2 !important;
  --v2-agent-build-solid: #b9d3e4 !important;
  --v2-agent-build-border: rgba(210, 228, 240, 0.25) !important;
  --v2-agent-build-background: rgba(160, 190, 212, 0.12) !important;
  --v2-agent-plan-solid: #c9d3e0 !important;
  --v2-agent-plan-border: rgba(201, 211, 224, 0.22) !important;
  --v2-agent-plan-background: rgba(150, 165, 188, 0.10) !important;
  --v2-agent-review-solid: #a8d8c8 !important;
  --v2-agent-writer-solid: #bcc7d8 !important;
}
`;
css = css.replace(/\s*$/, '\n') + glass;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, css, 'utf8');
console.log('archive-tokens.css gerado:', out, css.length, 'bytes');
