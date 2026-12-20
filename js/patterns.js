// Procedural Jaipuri hand-block-print textures, drawn on canvas.
// Every print (style) can be combined with every colourway.

export const COLOURS = {
  gulabi: { name: 'Gulabi', hindi: 'गुलाबी', base: '#f8ede4', ink: '#c3446a', ink2: '#6b8a4e', bg: '#f1d9d2', deep: '#6e1f3a', accent: '#b83a60' },
  neel:   { name: 'Neel',   hindi: 'नील',    base: '#1f2b5b', ink: '#f0e7d3', ink2: '#93a8d6', bg: '#d2d9ea', deep: '#141c3d', accent: '#26357a', dark: true },
  haldi:  { name: 'Haldi',  hindi: 'हल्दी',  base: '#f0bf4c', ink: '#7a2a1b', ink2: '#285a4b', bg: '#f5e2b0', deep: '#5c2a08', accent: '#b0561c' },
  lal:    { name: 'Lal',    hindi: 'लाल',    base: '#f6e8d6', ink: '#a62e26', ink2: '#2b2420', bg: '#efd1c4', deep: '#5e1712', accent: '#a62e26' },
  hara:   { name: 'Hara',   hindi: 'हरा',    base: '#e5ebd3', ink: '#3b6943', ink2: '#c4882a', bg: '#d5e2c8', deep: '#1f3b24', accent: '#3b6943' },
};

export const STYLES = {
  gulab: { name: 'Gulab Butti', note: 'Rose sprigs, block printed in Sanganer' },
  jaal:  { name: 'Dabu Jaal',   note: 'A mud resist trellis from Bagru' },
  mor:   { name: 'Mor Bagh',    note: 'A garden of dancing peacocks' },
  keri:  { name: 'Keri',        note: 'The classic Jaipuri paisley' },
  patta: { name: 'Patta',       note: 'Scattered leaves, printed by hand' },
};

// Curated hero looks
export const LOOKS = [
  { colour: 'gulabi', style: 'gulab' },
  { colour: 'neel',   style: 'jaal' },
  { colour: 'haldi',  style: 'mor' },
  { colour: 'lal',    style: 'keri' },
  { colour: 'hara',   style: 'patta' },
];

const TAU = Math.PI * 2;
function rnd(i, j, k = 0) {
  const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
const mod = (a, n) => ((a % n) + n) % n;

function leafPath(ctx, len, w) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(w, -len * 0.5, 0, -len);
  ctx.quadraticCurveTo(-w, -len * 0.5, 0, 0);
  ctx.closePath();
}

function dot(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }

// ---------- motifs (centered at origin, size s) ----------
function gulab(ctx, s, p) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = p.ink2; ctx.fillStyle = p.ink2; ctx.lineWidth = s * 0.06;
  ctx.beginPath(); ctx.moveTo(0, s * 0.2); ctx.quadraticCurveTo(s * 0.1, s * 0.6, -s * 0.05, s * 0.95); ctx.stroke();
  for (const [a, y] of [[-0.95, 0.55], [1.0, 0.74]]) {
    ctx.save(); ctx.translate(0, s * y); ctx.rotate(a);
    leafPath(ctx, s * 0.48, s * 0.22); ctx.fillStyle = p.ink2; ctx.fill();
    ctx.strokeStyle = p.base; ctx.lineWidth = s * 0.025;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.04); ctx.lineTo(0, -s * 0.4); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = p.ink;
  for (let i = 0; i < 8; i++) {
    ctx.save(); ctx.rotate(i * Math.PI / 4);
    ctx.beginPath(); ctx.ellipse(0, -s * 0.3, s * 0.17, s * 0.24, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  dot(ctx, 0, 0, s * 0.32);
  ctx.strokeStyle = p.base; ctx.lineWidth = s * 0.035;
  for (let i = 0; i < 5; i++) {
    ctx.save(); ctx.rotate(i * TAU / 5);
    ctx.beginPath(); ctx.arc(0, -s * 0.13, s * 0.13, Math.PI * 0.9, Math.PI * 1.9); ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 8; i++) {
    ctx.save(); ctx.rotate(i * Math.PI / 4 + Math.PI / 8);
    ctx.fillStyle = p.base; dot(ctx, 0, -s * 0.47, s * 0.025);
    ctx.restore();
  }
  ctx.fillStyle = p.ink2; dot(ctx, 0, 0, s * 0.07);
}

function mor(ctx, s, p) {
  // tail fan
  for (let i = 0; i < 5; i++) {
    ctx.save(); ctx.translate(s * 0.12, s * 0.18); ctx.rotate(Math.PI / 2 + (i - 2) * 0.34 - 0.25);
    ctx.fillStyle = p.ink2;
    ctx.beginPath(); ctx.ellipse(0, -s * 0.42, s * 0.11, s * 0.3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = p.base; dot(ctx, 0, -s * 0.58, s * 0.065);
    ctx.fillStyle = p.ink; dot(ctx, 0, -s * 0.58, s * 0.032);
    ctx.restore();
  }
  ctx.fillStyle = p.ink; ctx.strokeStyle = p.ink; ctx.lineCap = 'round';
  // body
  ctx.beginPath(); ctx.ellipse(0, s * 0.14, s * 0.2, s * 0.28, -0.35, 0, TAU); ctx.fill();
  // neck
  ctx.lineWidth = s * 0.11;
  ctx.beginPath(); ctx.moveTo(-s * 0.06, 0); ctx.quadraticCurveTo(-s * 0.08, -s * 0.3, -s * 0.26, -s * 0.48); ctx.stroke();
  dot(ctx, -s * 0.28, -s * 0.52, s * 0.085);
  // beak
  ctx.beginPath(); ctx.moveTo(-s * 0.34, -s * 0.56); ctx.lineTo(-s * 0.47, -s * 0.5); ctx.lineTo(-s * 0.34, -s * 0.47); ctx.fill();
  // crest
  ctx.lineWidth = s * 0.02;
  for (let k = -1; k <= 1; k++) {
    const ex = -s * 0.26 + k * s * 0.07, ey = -s * 0.74;
    ctx.beginPath(); ctx.moveTo(-s * 0.27, -s * 0.6); ctx.lineTo(ex, ey); ctx.stroke();
    dot(ctx, ex, ey, s * 0.03);
  }
  // feet
  ctx.lineWidth = s * 0.035;
  ctx.beginPath(); ctx.moveTo(-s * 0.02, s * 0.38); ctx.lineTo(-s * 0.08, s * 0.6);
  ctx.moveTo(s * 0.08, s * 0.38); ctx.lineTo(s * 0.08, s * 0.6); ctx.stroke();
  // details
  ctx.fillStyle = p.base;
  dot(ctx, -s * 0.3, -s * 0.54, s * 0.022);
  for (const [x, y] of [[0, 0.05], [0.06, 0.18], [-0.05, 0.22], [0.02, 0.32]]) dot(ctx, x * s, y * s, s * 0.028);
}

function keriPath(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(0, s * 0.5);
  ctx.bezierCurveTo(-s * 0.58, s * 0.5, -s * 0.58, -s * 0.12, -s * 0.12, -s * 0.3);
  ctx.bezierCurveTo(s * 0.12, -s * 0.4, s * 0.06, -s * 0.6, s * 0.3, -s * 0.72);
  ctx.bezierCurveTo(s * 0.2, -s * 0.48, s * 0.58, -s * 0.32, s * 0.5, s * 0.1);
  ctx.bezierCurveTo(s * 0.45, s * 0.4, s * 0.25, s * 0.5, 0, s * 0.5);
  ctx.closePath();
}

function keri(ctx, s, p) {
  ctx.fillStyle = p.ink; keriPath(ctx, s); ctx.fill();
  ctx.save(); ctx.translate(0, s * 0.08); ctx.scale(0.72, 0.72);
  ctx.fillStyle = p.base; keriPath(ctx, s); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(0, s * 0.12); ctx.scale(0.5, 0.5);
  ctx.fillStyle = p.ink2; keriPath(ctx, s); ctx.fill(); ctx.restore();
  ctx.fillStyle = p.base;
  for (let i = 0; i < 6; i++) { ctx.save(); ctx.translate(0, s * 0.2); ctx.rotate(i * TAU / 6); dot(ctx, 0, -s * 0.07, s * 0.035); ctx.restore(); }
  // dotted halo
  ctx.fillStyle = p.ink;
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * TAU;
    dot(ctx, Math.cos(a) * s * 0.66, Math.sin(a) * s * 0.66 + s * 0.02, s * 0.025);
  }
}

function patta(ctx, s, p) {
  ctx.save(); ctx.translate(0, s * 0.5);
  ctx.fillStyle = p.ink; leafPath(ctx, s * 1.05, s * 0.4); ctx.fill();
  ctx.strokeStyle = p.base; ctx.lineWidth = s * 0.035; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -s * 0.05); ctx.lineTo(0, -s * 0.92); ctx.stroke();
  for (let k = 1; k < 5; k++) {
    const y = -s * 0.18 * k, w = s * 0.17 * (1 - k * 0.12);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y - s * 0.13); ctx.moveTo(0, y); ctx.lineTo(-w, y - s * 0.13); ctx.stroke();
  }
  ctx.strokeStyle = p.ink; ctx.lineWidth = s * 0.05;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.04, s * 0.12, -s * 0.06, s * 0.2); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = p.ink2;
  for (const [x, y] of [[0.34, 0.28], [0.44, 0.12], [0.27, 0.44]]) dot(ctx, x * s, y * s, s * 0.065);
}

function flower4(ctx, s, color, center) {
  ctx.fillStyle = color;
  for (let i = 0; i < 4; i++) {
    ctx.save(); ctx.rotate(i * Math.PI / 2);
    ctx.beginPath(); ctx.ellipse(0, -s * 0.5, s * 0.28, s * 0.5, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  if (center) { ctx.fillStyle = center; dot(ctx, 0, 0, s * 0.22); }
}

const MOTIFS = { gulab, mor, keri, patta };

export function drawMotif(ctx, style, s, p) {
  if (style === 'jaal') {
    flower4(ctx, s * 0.55, p.ink, p.ink2);
    ctx.strokeStyle = p.ink; ctx.lineWidth = s * 0.06; ctx.beginPath(); ctx.arc(0, 0, s * 0.82, 0, TAU); ctx.stroke();
    return;
  }
  MOTIFS[style](ctx, s, p);
}

function drawJaal(ctx, size, n, p) {
  const cell = size / n, a = cell / 4;
  ctx.strokeStyle = p.ink; ctx.lineWidth = cell * 0.045; ctx.lineCap = 'round';
  for (let c = -1; c <= n + 1; c++) {
    for (const fam of [0, 1]) {
      ctx.beginPath();
      for (let y = -4; y <= size + 4; y += 4) {
        const sv = Math.sin(TAU * y / cell);
        const x = fam === 0 ? c * cell + a * sv : c * cell + cell / 2 - a * sv;
        y <= -4 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  // flowers at the nodes
  for (let r = -1; r <= n; r++) {
    for (let c = -1; c <= n; c++) {
      const y1 = (r + 0.25) * cell, y2 = (r + 0.75) * cell;
      ctx.save(); ctx.translate(c * cell + cell / 4, y1); flower4(ctx, cell * 0.11, p.ink, p.base); ctx.restore();
      ctx.save(); ctx.translate(c * cell - cell / 4, y2); flower4(ctx, cell * 0.11, p.ink, p.base); ctx.restore();
      // cell centres: three-dot booti
      ctx.fillStyle = p.ink2;
      const cx = c * cell, cy = y1;
      for (let k = 0; k < 3; k++) { const ang = k * TAU / 3 - Math.PI / 2; dot(ctx, cx + Math.cos(ang) * cell * 0.06, cy + Math.sin(ang) * cell * 0.06, cell * 0.035); }
      const cx2 = c * cell + cell / 2, cy2 = y2;
      for (let k = 0; k < 3; k++) { const ang = k * TAU / 3 + Math.PI / 2; dot(ctx, cx2 + Math.cos(ang) * cell * 0.06, cy2 + Math.sin(ang) * cell * 0.06, cell * 0.035); }
    }
  }
}

function grain(ctx, w, h, amount, dark) {
  for (let k = 0; k < amount; k++) {
    ctx.fillStyle = Math.random() < 0.5 ? (dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.045)') : 'rgba(255,255,255,0.06)';
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 1.5);
  }
  // faint weave lines
  ctx.globalAlpha = dark ? 0.05 : 0.035;
  ctx.fillStyle = dark ? '#fff' : '#000';
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
  ctx.globalAlpha = 1;
}

export function drawField(ctx, size, style, p, n = 4) {
  ctx.fillStyle = p.base; ctx.fillRect(0, 0, size, size);
  if (style === 'jaal') {
    drawJaal(ctx, size, n, p);
  } else {
    const cell = size / n;
    for (let j = -1; j <= n; j++) {
      const odd = mod(j, 2);
      for (let i = -1; i <= n; i++) {
        const mi = mod(i, n), mj = mod(j, n);
        const x = (i + 0.5 + odd * 0.5) * cell + (rnd(mi, mj, 1) - 0.5) * cell * 0.04;
        const y = (j + 0.5) * cell + (rnd(mi, mj, 2) - 0.5) * cell * 0.04;
        let rot = (rnd(mi, mj) - 0.5) * 0.35;
        if (style === 'patta') rot = (odd ? 0.7 : -0.6) + (rnd(mi, mj) - 0.5) * 0.4;
        if (style === 'keri') rot = odd ? Math.PI : 0;
        if (style === 'mor') rot = 0;
        ctx.save();
        ctx.translate(x, y); ctx.rotate(rot);
        if (style === 'mor' && odd) ctx.scale(-1, 1);
        ctx.globalAlpha = 0.86 + rnd(mi, mj, 3) * 0.14;
        MOTIFS[style](ctx, cell * 0.36, p);
        ctx.restore();
        // filler booti in the gaps
        ctx.globalAlpha = 0.9;
        ctx.save(); ctx.translate(x + cell * 0.5, y + (style === 'mor' ? cell * 0.05 : 0));
        flower4(ctx, cell * 0.045, p.ink2);
        ctx.fillStyle = p.ink;
        for (let k = 0; k < 4; k++) { const ang = k * Math.PI / 2 + Math.PI / 4; dot(ctx, Math.cos(ang) * cell * 0.09, Math.sin(ang) * cell * 0.09, cell * 0.013); }
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    }
  }
}

function makeCanvas(w, h = w) {
  if (typeof document === 'undefined') return new OffscreenCanvas(w, h); // inside a worker
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}

// Repeating fabric (sheets)
export function fabricCanvas(style, colour, size = 1024, n = 4) {
  const p = COLOURS[colour];
  const c = makeCanvas(size); const ctx = c.getContext('2d');
  drawField(ctx, size, style, p, n);
  grain(ctx, size, size, Math.round(size * size / 140), p.dark);
  return c;
}

function bandMotif(ctx, s, p, k) {
  if (k % 2 === 0) { flower4(ctx, s * 0.5, p.ink, p.base); }
  else { ctx.fillStyle = p.ink; for (const yy of [-1, 0, 1]) dot(ctx, 0, yy * s * 0.35, s * 0.12); }
}

// Bordered piece (pillow covers, quilts): field + printed border bands.
export function borderedCanvas(style, colour, opts = {}) {
  const { size = 1024, fieldScale = 0.42, border = 0.11, quilted = false, sheet } = opts;
  const p = COLOURS[colour];
  const c = makeCanvas(size); const ctx = c.getContext('2d');
  const bw = size * border;
  const src = sheet || fabricCanvas(style, colour, 1024);
  // field
  const pat = ctx.createPattern(src, 'repeat');
  pat.setTransform(new DOMMatrix().scale(fieldScale));
  ctx.fillStyle = pat; ctx.fillRect(0, 0, size, size);
  // border frame
  ctx.fillStyle = p.ink;
  ctx.fillRect(0, 0, size, bw); ctx.fillRect(0, size - bw, size, bw);
  ctx.fillRect(0, 0, bw, size); ctx.fillRect(size - bw, 0, bw, size);
  ctx.fillStyle = p.base;
  const i1 = bw * 0.16, i2 = bw * 0.84;
  ctx.fillRect(i1, i1, size - 2 * i1, i2 - i1); ctx.fillRect(i1, size - i2, size - 2 * i1, i2 - i1);
  ctx.fillRect(i1, i1, i2 - i1, size - 2 * i1); ctx.fillRect(size - i2, i1, i2 - i1, size - 2 * i1);
  // band motifs
  const mid = (i1 + i2) / 2, ms = (i2 - i1) * 0.45;
  const count = Math.round(size / (ms * 2.6));
  const step = (size - 2 * mid) / count;
  for (let k = 0; k <= count; k++) {
    const t = mid + k * step;
    for (const [x, y, r] of [[t, mid, 0], [t, size - mid, 0], [mid, t, Math.PI / 2], [size - mid, t, Math.PI / 2]]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(r); bandMotif(ctx, ms, p, k); ctx.restore();
    }
  }
  // inner hairline
  ctx.strokeStyle = p.ink2; ctx.lineWidth = bw * 0.05;
  ctx.strokeRect(bw + bw * 0.1, bw + bw * 0.1, size - 2 * bw - bw * 0.2, size - 2 * bw - bw * 0.2);
  if (quilted) {
    ctx.save();
    ctx.beginPath(); ctx.rect(bw, bw, size - 2 * bw, size - 2 * bw); ctx.clip();
    const gap = size / 11;
    ctx.setLineDash([size / 120, size / 160]);
    for (const [col, off] of [[p.dark ? 'rgba(0,0,0,0.3)' : 'rgba(60,30,20,0.16)', 1.5], [p.dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.32)', 0]]) {
      ctx.strokeStyle = col; ctx.lineWidth = size / 400;
      for (let d = -size; d < size * 2; d += gap) {
        ctx.beginPath(); ctx.moveTo(d + off, off); ctx.lineTo(d + size + off, size + off); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(d + off, size + off); ctx.lineTo(d + size + off, off); ctx.stroke();
      }
    }
    ctx.restore();
  }
  grain(ctx, size, size, Math.round(size * size / 220), p.dark);
  return c;
}

// Small transparent stamp of a motif (loader, decorative)
export function motifCanvas(style, colour, size = 160, inkOverride) {
  const base = COLOURS[colour];
  const p = inkOverride ? { ...base, ink: inkOverride, ink2: inkOverride, base: 'rgba(0,0,0,0)' } : base;
  const c = makeCanvas(size); const ctx = c.getContext('2d');
  ctx.translate(size / 2, size / 2);
  if (inkOverride) {
    // draw solid then knock out "base" details as transparent
    const tmp = makeCanvas(size); const t = tmp.getContext('2d');
    t.translate(size / 2, size / 2);
    drawMotif(t, style, size * 0.4, { ...base, ink: inkOverride, ink2: inkOverride, base: '#00ff00' });
    const img = t.getImageData(0, 0, size, size);
    for (let i = 0; i < img.data.length; i += 4) {
      const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
      if (g > 120 && g > r * 1.6 && g > b * 1.6) img.data[i + 3] = 0;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.putImageData(img, 0, 0);
  } else {
    drawMotif(ctx, style, size * 0.4, p);
  }
  return c;
}

// cache
const cache = new Map();
export function getFabric(style, colour) {
  const key = style + '|' + colour;
  if (!cache.has(key)) {
    const sheet = fabricCanvas(style, colour, 1024, 4);
    cache.set(key, {
      sheet,
      pillow: borderedCanvas(style, colour, { size: 1024, fieldScale: 0.32, border: 0.1, sheet }),
      quilt: borderedCanvas(style, colour, { size: 1024, fieldScale: 0.42, border: 0.075, quilted: true, sheet }),
    });
  }
  return cache.get(key);
}

const thumbCache = new Map();
export function hasThumb(style, colour, size) { return thumbCache.has(style + colour + size); }
export function primeThumb(style, colour, size, url) { thumbCache.set(style + colour + size, url); }
export function thumbURL(style, colour, size = 240) {
  const key = style + colour + size;
  if (!thumbCache.has(key)) thumbCache.set(key, fabricCanvas(style, colour, size * 2, 2).toDataURL('image/jpeg', 0.85));
  return thumbCache.get(key);
}
