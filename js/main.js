import { COLOURS, STYLES, LOOKS, motifCanvas, thumbURL, getFabric, drawMotif, hasThumb, primeThumb } from './patterns.js';
import { createBedScene } from './scene.js';
import { buildArch, buildJaali, dyeWash, stampStrips, buildCity } from './haveli.js';
import { setSound, soundOn, thock, chime, whoosh } from './audio.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const inr = n => '₹' + n.toLocaleString('en-IN');
const root = document.documentElement;
root.classList.add('js');
const finePointer = matchMedia('(pointer: fine)').matches;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------- loader: start its CSS timeline before any heavy work ----------------
const loaderT0 = performance.now();
{
  const imps = $$('.imp'), word = $('#loaderWord');
  ['gulab', 'keri', 'mor'].forEach((s, i) => { imps[i].style.backgroundImage = `url(${motifCanvas(s, 'gulabi', 192, COLOURS.gulabi.deep).toDataURL()})`; });
  word.innerHTML = [...word.textContent].map((ch, i) => `<span style="--i:${i}">${ch}</span>`).join('');
  document.body.classList.add('locked');
  $('#loader').classList.add('play');
}
// let the browser hand the animation to the compositor before the 3D scene is built
await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

// ---------------- catalogue ----------------
const BED_SIZES = [
  { id: 'single', name: 'Single', dim: '36 × 78 in', w: 36 },
  { id: 'double', name: 'Double', dim: '54 × 78 in', w: 54 },
  { id: 'queen', name: 'Queen', dim: '60 × 78 in', w: 60 },
  { id: 'king', name: 'King', dim: '72 × 78 in', w: 72 },
];
const QUILT_SIZES = [
  { id: 'single', name: 'Single', dim: '60 × 90 in' },
  { id: 'double', name: 'Double', dim: '90 × 100 in' },
  { id: 'king', name: 'King', dim: '100 × 108 in' },
];
const PILLOW_SIZES = [
  { id: 'std', name: 'Standard', dim: '17 × 27 in', w: 27, h: 17 },
  { id: 'queen', name: 'Queen', dim: '20 × 30 in', w: 30, h: 20 },
  { id: 'king', name: 'King', dim: '20 × 36 in', w: 36, h: 20 },
  { id: 'euro', name: 'Euro', dim: '26 × 26 in', w: 26, h: 26 },
  { id: 'cushion', name: 'Cushion', dim: '16 × 16 in', w: 16, h: 16 },
];
const DEPTHS = [{ id: '6', name: '6 inch', add: 0 }, { id: '8', name: '8 inch', add: 100 }, { id: '10', name: '10 inch', add: 200 }];
const PRODUCTS = [
  { id: 'complete', name: 'The complete bed', incl: 'Fitted sheet, pillow covers and a reversible razai', sizes: BED_SIZES, depth: true,
    price: { single: 3490, double: 4190, queen: 4690, king: 5190 }, tag: 'Bestseller', layers: ['sheet', 'pillow', 'quilt'] },
  { id: 'set', name: 'Fitted bedsheet set', incl: 'Fitted sheet and pillow covers', sizes: BED_SIZES, depth: true,
    price: { single: 1290, double: 1790, queen: 1990, king: 2290 }, layers: ['sheet', 'pillow'] },
  { id: 'fitted', name: 'Fitted sheet', incl: 'Fitted sheet with 360° elastic', sizes: BED_SIZES, depth: true,
    price: { single: 890, double: 1190, queen: 1390, king: 1590 }, layers: ['sheet'] },
  { id: 'pillow', name: 'Pillow covers', incl: 'A pair of covers with an envelope back', sizes: PILLOW_SIZES, depth: false,
    price: { std: 390, queen: 450, king: 520, euro: 560, cushion: 320 }, layers: ['pillow'] },
  { id: 'quilt', name: 'Jaipuri razai', incl: 'Reversible cotton quilt, quilted by hand', sizes: QUILT_SIZES, depth: false,
    price: { single: 1890, double: 2690, king: 3190 }, layers: ['quilt'] },
];
const LAYER_NAMES = { sheet: 'Fitted sheet', pillow: 'Pillow covers', quilt: 'Razai' };
const product = id => PRODUCTS.find(p => p.id === id);
const minPrice = p => Math.min(...Object.values(p.price));
const lookName = l => `${COLOURS[l.colour].name} ${STYLES[l.style].name}`;
function inclText(p, sizeId) {
  if ((p.id === 'set' || p.id === 'complete') && sizeId === 'single') return p.incl.replace('2 pillow covers', '1 pillow cover');
  return p.incl;
}

// ?still renders every animation at its end state (used for the share image)
const still = new URLSearchParams(location.search).has('still');
if (still) document.documentElement.classList.add('still');

// ---------------- state ----------------
const state = {
  look: { ...LOOKS[0] },                       // the "current" look: drives the colour theme
  mix: { sheet: { ...LOOKS[0] }, pillow: { ...LOOKS[0] }, quilt: { ...LOOKS[0] } },
  mode: 'looks', layer: 'all', origin: {},
  auto: !still,
  b: { prod: 'complete', size: 'queen', depth: '8', qty: 1 },
  bag: [],
};
try { state.bag = JSON.parse(localStorage.getItem('rangsaaz-bag') || '[]'); } catch { state.bag = []; }
const same = (a, b) => a.style === b.style && a.colour === b.colour;
const isMixed = () => !(same(state.mix.sheet, state.mix.pillow) && same(state.mix.sheet, state.mix.quilt));

// ---------------- 3D scene ----------------
const labelEls = {};
$$('.label').forEach(el => labelEls[el.dataset.k] = el);
let scene = null;
try { scene = createBedScene($('#bed'), labelEls); }
catch (err) { console.error('3D unavailable', err); document.body.classList.add('no3d'); }

// ---------------- smooth scroll (Lenis, progressive enhancement) ----------------
let lenis = null;
if (!reduceMotion) {
  import('https://esm.sh/lenis@1.1.20').then(({ default: Lenis }) => {
    lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    if (document.body.classList.contains('locked')) lenis.stop();
  }).catch(() => {});
}
function scrollToTarget(target) {
  if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.6 });
  else if (typeof target === 'number') window.scrollTo({ top: target, behavior: 'smooth' });
  else target.scrollIntoView({ behavior: 'smooth' });
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href');
  if (id === '#') return;
  const el = id === '#top' ? 0 : $(id);
  if (el === null) return;
  e.preventDefault();
  scrollToTarget(el);
});

// ---------------- warm-up queue ----------------
// Heavy one-off work (canvas painting, image encoding, GPU uploads, shader compiles) runs here in
// small slices, never inside a transition. It runs flat out behind the loader, pauses while the
// bed assembles, then continues only in idle time.
const jobs = [];
let jobsPaused = false, jobsRunning = false, busyUntil = 0;
const busy = ms => { busyUntil = Math.max(busyUntil, performance.now() + ms); };
const ric = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 1200 }) : f => setTimeout(() => f({ timeRemaining: () => 12, didTimeout: true }), 60);
function queue(list, front) { if (front) jobs.unshift(...list); else jobs.push(...list); pumpJobs(); }
function pumpJobs() {
  if (jobsRunning || jobsPaused || !jobs.length) return;
  jobsRunning = true;
  ric(dl => {
    jobsRunning = false;
    if (jobsPaused) return;
    const t0 = performance.now();
    const burst = document.body.classList.contains('locked'); // loader is covering the page
    if (!burst && t0 < busyUntil) { setTimeout(pumpJobs, busyUntil - t0 + 50); return; }
    do { const j = jobs.shift(); try { if (j) j(); } catch (e) { console.warn(e); } }
    while (jobs.length && burst && performance.now() - t0 < 40);
    if (jobs.length) setTimeout(pumpJobs, burst ? 0 : 120);
    void dl;
  });
}
const urlCache = new Map();
const cachedURL = (k, f) => { if (!urlCache.has(k)) urlCache.set(k, f()); return urlCache.get(k); };
const markURL = colour => cachedURL('mark' + colour, () => motifCanvas('gulab', colour, 128, '#ffffff').toDataURL());
const motifURL = (style, colour) => cachedURL('motif' + style + colour, () => motifCanvas(style, colour, 160, '#ffffff').toDataURL());
const stripURL = colour => cachedURL('strip' + colour, () => {
  const c = COLOURS[colour];
  const cv = document.createElement('canvas'); cv.width = 80; cv.height = 40;
  const ctx = cv.getContext('2d'); ctx.translate(40, 20);
  drawMotif(ctx, 'jaal', 13, { ink: c.dark ? c.ink2 : c.base, ink2: c.dark ? c.ink : c.ink2, base: c.deep });
  return cv.toDataURL();
});

// ---------------- decorative bits ----------------
function decorate() {
  const { style, colour } = state.look;
  const mark = markURL(colour);
  $$('.logo-mark').forEach(el => el.style.backgroundImage = `url(${mark})`);
  root.style.setProperty('--motif', `url(${motifURL(style, colour)})`);
  root.style.setProperty('--strip', `url(${stripURL(colour)})`);
}

// ---------------- colour name: old and new cross over, so text is always on screen ----------------
const lookNameEl = $('#lookName');
let nameCurrent = '';
function setName(word, hindi, instant) {
  const key = word + hindi;
  if (key === nameCurrent) return;
  nameCurrent = key;
  const n = document.createElement('span');
  n.className = 'nm';
  n.innerHTML = `${word}<small lang="hi">${hindi}</small>`;
  const old = [...lookNameEl.querySelectorAll('.nm')];
  if (instant) { old.forEach(o => o.remove()); lookNameEl.appendChild(n); return; }
  n.classList.add('enter');
  lookNameEl.appendChild(n);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    n.classList.remove('enter');
    old.forEach(o => { o.classList.add('leave'); setTimeout(() => o.remove(), 900); });
  }));
}

let pickEl = null, pickT = 0;
$('#heroPicker').addEventListener('pointerdown', e => { pickEl = e.target.closest('button'); pickT = performance.now(); });
function washOrigin(colour) {
  let o = performance.now() - pickT < 1500 && pickEl?.offsetParent ? pickEl : null;
  if (!o) { const i = LOOKS.findIndex(l => l.colour === colour); const sw = $$('#heroSwatches .sw')[i]; if (sw?.offsetParent) o = sw; }
  const r = (o || $('#heroSlot')).getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}
function setTheme(style, colour, instant) {
  const prev = state.look && COLOURS[state.look.colour];
  state.look = { style, colour };
  const c = COLOURS[colour];
  if (!instant && !reduceMotion && prev && prev.bg !== c.bg && document.body.classList.contains('ready') && scrollY < innerHeight * 0.75) {
    const [x, y] = washOrigin(colour);
    document.body.style.setProperty('--wash-old', getComputedStyle(document.body).backgroundColor);
    document.body.classList.add('washing');
    dyeWash($('#stage'), x, y, c.bg, c.deep).then(({ last, cleanup }) => {
      if (!last) { cleanup(); return; }
      document.body.classList.add('washed');
      document.body.classList.remove('washing');
      requestAnimationFrame(() => requestAnimationFrame(() => { cleanup(); document.body.classList.remove('washed'); }));
    });
  }
  for (const k of ['bg', 'ink', 'ink2', 'deep', 'accent', 'base']) root.style.setProperty('--' + k, c[k]);
  setName(c.name, c.hindi, instant);
  decorate();
}

// ---------------- hero picker: curated looks ----------------
const swWrap = $('#heroSwatches');
LOOKS.forEach((lk, i) => {
  const b = document.createElement('button');
  b.className = 'sw';
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-label', lookName(lk));
  b.style.backgroundImage = `url(${thumbURL(lk.style, lk.colour, 80)})`;
  b.innerHTML = '<svg class="ring" viewBox="0 0 54 54"><circle cx="27" cy="27" r="24" transform="rotate(-90 27 27)"/></svg>';
  b.addEventListener('click', () => { state.auto = false; thock(); applyLook(lk.style, lk.colour); });
  swWrap.appendChild(b);
});
swWrap.addEventListener('keydown', e => {
  if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
  const btns = $$('.sw', swWrap), i = btns.indexOf(document.activeElement);
  const n = btns[(i + (e.key === 'ArrowRight' ? 1 : -1) + btns.length) % btns.length];
  n.focus(); n.click(); e.preventDefault();
});

// ---------------- hero picker: mix & match studio ----------------
const studioStyles = $('#studioStyles'), studioColours = $('#studioColours'), layerTabs = $('#layerTabs');
Object.entries(STYLES).forEach(([id, s]) => {
  const b = document.createElement('button'); b.className = 'st'; b.dataset.id = id; b.title = s.name;
  b.setAttribute('aria-label', s.name);
  b.onclick = () => { const cur = currentLayerLook(); pickForLayer(id, cur.colour); };
  studioStyles.appendChild(b);
});
Object.entries(COLOURS).forEach(([id, c]) => {
  const b = document.createElement('button'); b.className = 'co'; b.dataset.id = id; b.title = c.name;
  b.setAttribute('aria-label', c.name);
  b.style.background = `linear-gradient(135deg, ${c.base} 0 50%, ${c.ink} 50%)`;
  b.onclick = () => { const cur = currentLayerLook(); pickForLayer(cur.style, id); };
  studioColours.appendChild(b);
});
$$('button', layerTabs).forEach(b => b.onclick = () => selectLayer(b.dataset.layer));
// warm a combination while the pointer is on its way to it
studioStyles.addEventListener('pointerover', e => { const b = e.target.closest('.st'); if (b) scene?.warm(b.dataset.id, currentLayerLook().colour); });
studioColours.addEventListener('pointerover', e => { const b = e.target.closest('.co'); if (b) scene?.warm(currentLayerLook().style, b.dataset.id); });
$$('.mode-switch button').forEach(b => b.onclick = () => setMode(b.dataset.mode));

function currentLayerLook() { return state.layer === 'all' ? state.mix.sheet : state.mix[state.layer]; }
function placePill() {
  const on = $('.mode-switch button.on'); if (!on) return;
  const sw = $('.mode-switch');
  sw.style.setProperty('--sx', (on.offsetWidth / 100).toFixed(4));
  sw.style.setProperty('--px', (on.offsetLeft - 4) + 'px');
}
addEventListener('resize', placePill);
function setMode(mode) {
  state.mode = mode;
  if (mode === 'studio') state.auto = false;
  document.body.classList.toggle('studio-mode', mode === 'studio');
  $$('.mode-switch button').forEach(b => { b.classList.toggle('on', b.dataset.mode === mode); b.setAttribute('aria-selected', b.dataset.mode === mode); });
  placePill();
  scene?.setHighlight(mode === 'studio' && state.layer !== 'all' ? state.layer : null);
  updatePicker();
}
function selectLayer(layer) {
  state.layer = layer;
  $$('button', layerTabs).forEach(b => b.classList.toggle('on', b.dataset.layer === layer));
  scene?.setHighlight(layer === 'all' ? null : layer);
  updatePicker();
}
function pickForLayer(style, colour) {
  thock();
  if (state.layer === 'all') applyLook(style, colour);
  else applyLayer(state.layer, style, colour, state.origin[state.layer]);
}

// ---------------- apply looks ----------------
// Off-screen sections are only redrawn when they come near the viewport.
const dirty = { build: true, cards: true };
const near = { build: false, sets: false };
function flushDirty() {
  if (dirty.build && near.build) { dirty.build = false; renderBuilder(); }
  if (dirty.cards && near.sets) { dirty.cards = false; renderCards(); }
}
function refreshAll() {
  updatePicker();
  dirty.build = dirty.cards = true;
  flushDirty();
}
function applyLook(style, colour, opts = {}) {
  busy(1900); // the dye spread runs for ~1.6s: keep background work out of its way
  const changed = !(same(state.mix.sheet, { style, colour }) && !isMixed());
  state.mix = { sheet: { style, colour }, pillow: { style, colour }, quilt: { style, colour } };
  if (scene && (changed || opts.force)) scene.setLook(style, colour, opts.origin);
  setTheme(style, colour, opts.instant);
  refreshAll();
}
function applyLayer(layer, style, colour, origin) {
  busy(1900);
  state.mix[layer] = { style, colour };
  scene?.setLayerLook(layer, style, colour, origin);
  setTheme(style, colour);
  refreshAll();
}

function updatePicker() {
  const { style, colour } = state.look;
  const idx = LOOKS.findIndex(l => same(l, state.look));
  const mixed = isMixed();
  const styleEl = $('#lookStyle');
  if (state.mode === 'studio') {
    const cur = currentLayerLook();
    $('#lookIndex').textContent = state.layer === 'all' ? (mixed ? 'Your mix' : 'Whole bed') : LAYER_NAMES[state.layer];
    styleEl.textContent = mixed && state.layer === 'all'
      ? `Sheet ${lookName(state.mix.sheet)} · Covers ${lookName(state.mix.pillow)} · Razai ${lookName(state.mix.quilt)}`
      : `${STYLES[cur.style].name} · ${STYLES[cur.style].note}`;
    $$('.st', studioStyles).forEach(b => {
      b.classList.toggle('on', b.dataset.id === cur.style);
      b.style.backgroundImage = `url(${thumbURL(b.dataset.id, cur.colour, 80)})`;
    });
    $$('.co', studioColours).forEach(b => b.classList.toggle('on', b.dataset.id === cur.colour));
    $('#studioHint').textContent = state.layer === 'all' ? 'Tip: tap a layer on the bed to style it on its own.' : `Styling the ${LAYER_NAMES[state.layer].toLowerCase()} only.`;
  } else {
    $('#lookIndex').textContent = idx >= 0 && !mixed ? `0${idx + 1} / 0${LOOKS.length}` : (mixed ? 'Your mix' : 'Your pick');
    styleEl.textContent = mixed ? 'A mixed set. Open Mix and match to keep styling.' : `${STYLES[style].name} · ${STYLES[style].note}`;
  }
  $$('.sw', swWrap).forEach((b, i) => {
    const on = i === idx && !mixed;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', on);
    b.tabIndex = on || (idx < 0 && i === 0) ? 0 : -1;
    b.classList.remove('auto');
    if (on && state.auto) requestAnimationFrame(() => requestAnimationFrame(() => b.classList.add('auto')));
  });
}

// auto-cycle curated looks while the visitor is on the hero
setInterval(() => {
  if (!state.auto || state.mode !== 'looks' || !document.body.classList.contains('ready') || scrollY > innerHeight * 0.3 || document.hidden) return;
  const idx = LOOKS.findIndex(l => same(l, state.look));
  const n = LOOKS[(idx + 1) % LOOKS.length];
  applyLook(n.style, n.colour);
}, 6500);

function preloadLooks() {
  if (!scene) return;
  const q = LOOKS.slice(1);
  queue(q.flatMap(l => scene.preloadJobs(l.style, l.colour)));
}
function warmAssets() {
  preloadLooks();
  // thumbnails for every print x colour are painted in a background worker
  let worker = null;
  try { worker = new Worker(new URL('./thumbs-worker.js', import.meta.url), { type: 'module' }); } catch { worker = null; }
  if (!worker || !('OffscreenCanvas' in window)) return;
  worker.onmessage = e => {
    const d = e.data; if (!d.blob) return;
    if (d.kind === 'motif') { if (!urlCache.has(d.key)) urlCache.set(d.key, URL.createObjectURL(d.blob)); return; }
    if (!hasThumb(d.style, d.colour, d.size)) primeThumb(d.style, d.colour, d.size, URL.createObjectURL(d.blob));
  };
  // logo marks and print stamps for every curated look
  for (const l of LOOKS) {
    worker.postMessage({ kind: 'motif', key: 'mark' + l.colour, style: 'gulab', colour: l.colour, size: 128, ink: '#ffffff' });
    worker.postMessage({ kind: 'motif', key: 'motif' + l.style + l.colour, style: l.style, colour: l.colour, size: 160, ink: '#ffffff' });
  }
  const C = [state.look.colour, ...Object.keys(COLOURS).filter(c => c !== state.look.colour)];
  for (const size of [80, 120]) for (const c of C) for (const st of Object.keys(STYLES)) if (!hasThumb(st, c, size)) worker.postMessage({ style: st, colour: c, size });
}

// ---------------- flat-lay illustrations (2D canvas) ----------------
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function pat(ctx, src, scale, rot = 0) {
  const p = ctx.createPattern(src, 'repeat');
  p.setTransform(new DOMMatrix().rotate(rot).scale(scale));
  return p;
}
function shadowOn(ctx, k = 1) { ctx.shadowColor = `rgba(60,30,10,${0.26 * k})`; ctx.shadowBlur = 40 * k; ctx.shadowOffsetY = 18 * k; }
function shadowOff(ctx) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }

function foldedSheet(ctx, x, y, w, h, f, c, { layers = 4, elastic = false } = {}) {
  for (let i = layers - 1; i >= 0; i--) {
    const yy = y + i * 11;
    if (i === layers - 1) shadowOn(ctx);
    rr(ctx, x, yy, w, h, 16);
    ctx.fillStyle = pat(ctx, f.sheet, 0.26); ctx.fill();
    shadowOff(ctx);
    if (i > 0) { ctx.fillStyle = `rgba(30,10,0,${0.1 + i * 0.05})`; ctx.fill(); }
  }
  rr(ctx, x, y, w, h, 16);
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, 'rgba(255,255,255,.14)'); g.addColorStop(0.33, 'rgba(0,0,0,.12)'); g.addColorStop(0.335, 'rgba(255,255,255,.12)');
  g.addColorStop(0.66, 'rgba(0,0,0,.10)'); g.addColorStop(0.665, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(0,0,0,.10)');
  ctx.fillStyle = g; ctx.fill();
  if (elastic) {
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let k = 0; k <= 60; k++) { const xx = x + 18 + (w - 36) * k / 60; const yy = y + h - 9 + Math.sin(k * 1.9) * 3; k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
    ctx.stroke();
    ctx.save(); ctx.translate(x + w - 6, y + h - 6);
    ctx.fillStyle = c.dark ? c.ink2 : c.ink; ctx.globalAlpha = .9;
    ctx.beginPath(); ctx.moveTo(0, -70); ctx.quadraticCurveTo(-6, -6, -70, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
function pillow(ctx, cx, cy, w, h, rot, f) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot * Math.PI / 180);
  shadowOn(ctx, 0.9);
  rr(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) * 0.2);
  ctx.fillStyle = '#ddd'; ctx.fill();
  shadowOff(ctx);
  ctx.save(); ctx.clip();
  ctx.drawImage(f.pillow, -w / 2, -h / 2, w, h);
  const g = ctx.createRadialGradient(-w * 0.1, -h * 0.15, 10, 0, 0, Math.max(w, h) * 0.7);
  g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(0.6, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(40,15,0,.35)');
  ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.restore(); ctx.restore();
}
function quiltStack(ctx, x, y, w, h, f, layers = 4) {
  const q = f.quilt, qs = q.width;
  for (let i = layers - 1; i >= 0; i--) {
    const yy = y + i * 24;
    if (i === layers - 1) shadowOn(ctx);
    rr(ctx, x, yy, w, h, 26);
    ctx.fillStyle = '#ccc'; ctx.fill(); shadowOff(ctx);
    ctx.save(); ctx.clip();
    ctx.drawImage(q, 0, 0, qs * 0.55, qs * 0.55 * h / w, x, yy, w, h);
    if (i > 0) { ctx.fillStyle = `rgba(30,10,0,${0.12 + i * 0.05})`; ctx.fillRect(x, yy, w, h); }
    const g = ctx.createLinearGradient(0, yy, 0, yy + h);
    g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(40,15,0,.25)');
    ctx.fillStyle = g; ctx.fillRect(x, yy, w, h);
    ctx.restore();
  }
}
function ribbon(ctx, x, y, h, c) {
  ctx.fillStyle = c.deep; ctx.globalAlpha = 0.92;
  ctx.fillRect(x, y - 4, 26, h + 8); ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(x + 13, y + h * 0.55); ctx.rotate(-0.12);
  ctx.strokeStyle = c.deep; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -20); ctx.quadraticCurveTo(30, 10, 46, 34); ctx.stroke();
  shadowOn(ctx, 0.4);
  rr(ctx, 30, 30, 130, 60, 10); ctx.fillStyle = '#fbf6ee'; ctx.fill(); shadowOff(ctx);
  ctx.fillStyle = c.deep; ctx.font = '26px "Rozha One", Georgia, serif'; ctx.fillText('Rangsaaz', 46, 64);
  ctx.font = '600 10px Hind, sans-serif'; ctx.fillStyle = '#8a776a'; ctx.fillText('JAIPUR · HAND BLOCKED', 46, 80);
  ctx.beginPath(); ctx.arc(40, 42, 4, 0, 7); ctx.fillStyle = c.deep; ctx.fill();
  ctx.restore();
}
function drawFlatLay(canvas, prodId, mix, sizeId) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, Hh = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, Hh);
  ctx.scale(W / 1000, Hh / 800);
  const fs = getFabric(mix.sheet.style, mix.sheet.colour), fp = getFabric(mix.pillow.style, mix.pillow.colour), fq = getFabric(mix.quilt.style, mix.quilt.colour);
  const cs = COLOURS[mix.sheet.colour], cq = COLOURS[mix.quilt.colour], cp = COLOURS[mix.pillow.colour];
  const main = prodId === 'quilt' ? mix.quilt : prodId === 'pillow' ? mix.pillow : mix.sheet;
  const cm = COLOURS[main.colour];
  ctx.save(); ctx.globalAlpha = 0.08; ctx.translate(860, 120); ctx.rotate(0.3);
  drawMotif(ctx, main.style === 'jaal' ? 'gulab' : main.style, 120, { ink: cm.deep, ink2: cm.deep, base: 'rgba(0,0,0,0)' });
  ctx.restore();
  if (prodId === 'complete') {
    quiltStack(ctx, 110, 400, 560, 230, fq, 3);
    foldedSheet(ctx, 170, 250, 460, 170, fs, cs, { layers: 4 });
    ribbon(ctx, 470, 250, 420, cs);
    pillow(ctx, 790, 300, 300, 190, -8, fp);
    pillow(ctx, 800, 520, 300, 190, 6, fp);
  } else if (prodId === 'set') {
    foldedSheet(ctx, 110, 300, 520, 240, fs, cs, { layers: 5, elastic: true });
    ribbon(ctx, 470, 300, 284, cs);
    pillow(ctx, 790, 290, 300, 190, -7, fp);
    pillow(ctx, 790, 510, 300, 190, 5, fp);
  } else if (prodId === 'fitted') {
    foldedSheet(ctx, 190, 240, 620, 300, fs, cs, { layers: 6, elastic: true });
    ribbon(ctx, 640, 240, 360, cs);
  } else if (prodId === 'pillow') {
    const s = PILLOW_SIZES.find(p => p.id === sizeId) || PILLOW_SIZES[0];
    const scale = 520 / 36 * (s.w > 30 ? 1 : 1.1);
    const k = s.w === s.h ? 0.75 : 1;
    pillow(ctx, 470, 320, s.w * scale * k, s.h * scale * k, -6, fp);
    pillow(ctx, 540, 470, s.w * scale * k, s.h * scale * k, 5, fp);
  } else {
    quiltStack(ctx, 170, 230, 660, 300, fq, 4);
    ribbon(ctx, 640, 230, 372, cq);
  }
  void cp;
}

// ---------------- product cards ----------------
const setCards = $('#setCards');
PRODUCTS.forEach(p => {
  const el = document.createElement('article');
  el.className = 'card reveal';
  el.innerHTML = `<div class="card-img img-reveal"><canvas width="${p.tag ? 1000 : 500}" height="${p.tag ? 800 : 400}"></canvas></div>
    ${p.tag ? `<span class="tag caption-3">Most loved</span>` : ''}
    <h3 class="${p.tag ? 'heading-4' : 'heading-5'}">${p.name}</h3><p class="body-6">${p.incl}</p>
    <div class="row"><b class="heading-6"><small class="caption-2">from</small>${inr(minPrice(p))}</b><span class="text-link title-4">Customise</span></div>`;
  el.addEventListener('click', () => {
    selectProduct(p.id);
    scrollToTarget($('#build'));
  });
  el.dataset.prod = p.id;
  setCards.appendChild(el);
});
function renderCards() {
  $$('.card', setCards).forEach(el => drawFlatLay(el.querySelector('canvas'), el.dataset.prod, state.mix, el.dataset.prod === 'pillow' ? 'std' : 'queen'));
}

// ---------------- builder ----------------
const prodChips = $('#prodChips'), styleChips = $('#styleChips'), colourDots = $('#colourDots'), sizeChips = $('#sizeChips'), depthChips = $('#depthChips');
function selectProduct(id) {
  const p = product(id);
  state.b.prod = id;
  if (!p.sizes.find(s => s.id === state.b.size)) state.b.size = p.sizes[Math.min(1, p.sizes.length - 1)].id;
  renderBuilder();
}
PRODUCTS.forEach(p => {
  const b = document.createElement('button'); b.className = 'chip body-4'; b.dataset.id = p.id;
  b.innerHTML = `${p.name}<small class="caption-5">from ${inr(minPrice(p))}</small>`;
  b.onclick = () => selectProduct(p.id);
  prodChips.appendChild(b);
});
Object.entries(STYLES).forEach(([id, s]) => {
  const b = document.createElement('button'); b.className = 'style-chip title-5'; b.dataset.id = id;
  b.innerHTML = `<i></i>${s.name}`;
  b.onclick = () => { state.auto = false; applyLook(id, state.look.colour); renderBuilder(); };
  styleChips.appendChild(b);
});
Object.entries(COLOURS).forEach(([id, c]) => {
  const b = document.createElement('button'); b.className = 'cdot'; b.dataset.id = id;
  b.innerHTML = `<i style="background:linear-gradient(135deg, ${c.base} 0 50%, ${c.ink} 50%)"></i>${c.name}`;
  b.onclick = () => { state.auto = false; applyLook(state.look.style, id); renderBuilder(); };
  colourDots.appendChild(b);
});
DEPTHS.forEach(d => {
  const b = document.createElement('button'); b.className = 'chip'; b.dataset.id = d.id;
  b.innerHTML = `${d.name}<small class="caption-5">${d.add ? 'add ' + inr(d.add) : 'included'}</small>`;
  b.onclick = () => { state.b.depth = d.id; renderBuilder(); };
  depthChips.appendChild(b);
});
$('#qMinus').onclick = () => { state.b.qty = Math.max(1, state.b.qty - 1); renderBuilder(); };
$('#qPlus').onclick = () => { state.b.qty = Math.min(9, state.b.qty + 1); renderBuilder(); };

function unitPrice() {
  const p = product(state.b.prod);
  return p.price[state.b.size] + (p.depth ? DEPTHS.find(d => d.id === state.b.depth).add : 0);
}
function setDescription(p) {
  const layers = p.layers;
  const looks = layers.map(l => state.mix[l]);
  const allSame = looks.every(l => same(l, looks[0]));
  if (allSame) return lookName(looks[0]);
  return layers.map(l => `${LAYER_NAMES[l]}: ${lookName(state.mix[l])}`).join(' · ');
}
function renderBuilder() {
  dirty.build = false;
  const p = product(state.b.prod), { style, colour } = state.look;
  $$('.chip', prodChips).forEach(b => b.classList.toggle('on', b.dataset.id === p.id));
  const mixedHere = p.layers.length > 1 && !p.layers.every(l => same(state.mix[l], state.mix[p.layers[0]]));
  const primary = state.mix[p.layers[0]];
  $$('.style-chip', styleChips).forEach(b => {
    b.classList.toggle('on', !mixedHere && b.dataset.id === primary.style);
    b.querySelector('i').style.backgroundImage = `url(${thumbURL(b.dataset.id, primary.colour, 120)})`;
  });
  $$('.cdot', colourDots).forEach(b => b.classList.toggle('on', !mixedHere && b.dataset.id === primary.colour));
  const note = $('#mixNote');
  note.hidden = !mixedHere;
  if (mixedHere) {
    note.innerHTML = `<b class="heading-6">Your mix</b> ${p.layers.map(l => `<span><i style="background-image:url(${thumbURL(state.mix[l].style, state.mix[l].colour, 60)})"></i>${LAYER_NAMES[l]}: ${lookName(state.mix[l])}</span>`).join('')}
      <button type="button" id="unmix">Use one print for all</button>`;
    $('#unmix').onclick = () => applyLook(primary.style, primary.colour);
  }
  sizeChips.innerHTML = '';
  p.sizes.forEach(s => {
    const b = document.createElement('button'); b.className = 'chip' + (s.id === state.b.size ? ' on' : '');
    b.innerHTML = `${s.name}<small class="caption-5">${s.dim}</small>`;
    b.onclick = () => { state.b.size = s.id; renderBuilder(); };
    sizeChips.appendChild(b);
  });
  $('#measure').style.display = p.depth ? '' : 'none';
  $('#depthField').style.display = p.depth ? '' : 'none';
  $$('.chip', depthChips).forEach(b => b.classList.toggle('on', b.dataset.id === state.b.depth));
  const size = p.sizes.find(s => s.id === state.b.size);
  $('#sumName').textContent = `${p.name}, ${size.name}`;
  $('#sumIncl').textContent = `${setDescription(p)} · ${inclText(p, size.id)}${p.depth ? ` · ${state.b.depth}" depth` : ''}`;
  $('#sumPrice').textContent = inr(unitPrice() * state.b.qty);
  $('#qVal').textContent = state.b.qty;
  $('#previewBadge').textContent = mixedHere ? 'Your mixed set' : lookName(primary);
  drawFlatLay($('#flatlay'), p.id, state.mix, size.id);
  void style; void colour;
}

$('.preview-frame').classList.add('img-reveal');

// mattress size finder
$('#mGo').onclick = () => {
  const w = parseFloat($('#mW').value), l = parseFloat($('#mL').value), h = parseFloat($('#mH').value);
  const out = $('#mOut');
  if (!w) { out.textContent = 'Enter at least your mattress width in inches.'; return; }
  if (!product(state.b.prod).depth) state.b.prod = 'set';
  const best = BED_SIZES.reduce((a, s) => Math.abs(s.w - w) < Math.abs(a.w - w) ? s : a);
  state.b.size = best.id;
  let depth = '8';
  if (h) depth = h <= 6.5 ? '6' : h <= 8.5 ? '8' : '10';
  state.b.depth = depth;
  const notes = [];
  if (Math.abs(best.w - w) > 4) notes.push(`your width is ${Math.abs(best.w - w)} in off a standard size, so message us for a custom fit`);
  if (l && l > 80) notes.push('your mattress is longer than 78 in, and we can cut a custom length');
  if (h && h > 10.5) notes.push('your mattress is extra deep, and we can add a deeper pocket on request');
  out.innerHTML = `<b>${best.name} with a ${depth} inch pocket.</b> We have selected it for you.${notes.length ? `<br><small>Note: ${notes.join('; ')}.</small>` : ''}`;
  renderBuilder();
  chime();
};

// ---------------- prints library ----------------
const printCards = $('#printCards');
Object.entries(STYLES).forEach(([id, s], i) => {
  const el = document.createElement('article');
  el.className = 'print reveal';
  let cur = LOOKS.find(l => l.style === id)?.colour || 'gulabi';
  el.innerHTML = `<div class="tile img-reveal"><div class="loupe"></div></div><div class="info"><h3 class="heading-6">${s.name}</h3><p class="body-6">${s.note}</p><div class="dots"></div><button class="view title-4">See it on the bed</button></div>`;
  const tile = el.querySelector('.tile'), dots = el.querySelector('.dots'), loupe = el.querySelector('.loupe');
  const paint = () => {
    tile.style.backgroundImage = `url(${thumbURL(id, cur, 240)})`;
    loupe.style.backgroundImage = `url(${thumbURL(id, cur, 600)})`;
    $$('button', dots).forEach(b => b.classList.toggle('on', b.dataset.c === cur));
  };
  Object.entries(COLOURS).forEach(([cid, c]) => {
    const b = document.createElement('button'); b.dataset.c = cid; b.setAttribute('aria-label', c.name);
    b.style.background = `linear-gradient(135deg, ${c.base} 0 50%, ${c.ink} 50%)`;
    b.onclick = () => { cur = cid; paint(); };
    dots.appendChild(b);
  });
  el.querySelector('.view').textContent = 'View on the bed';
  el.querySelector('.view').onclick = () => {
    state.auto = false;
    applyLook(id, cur);
    scrollToTarget(0);
  };
  // magnifying loupe: shows the hand-printed detail
  tile.addEventListener('pointermove', e => {
    const r = tile.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top, Z = 2.6, R = 80;
    loupe.style.transform = `translate(${x - R}px, ${y - R}px)`;
    loupe.style.backgroundSize = `${210 * Z}px`;
    const bx = (r.width / 2 - 105) ; // tile background is centred
    loupe.style.backgroundPosition = `${-(x - bx) * Z + R + 0}px ${-(y - (r.height / 2 - 105)) * Z + R}px`;
    tile.classList.add('zoom');
  });
  tile.addEventListener('pointerleave', () => tile.classList.remove('zoom'));
  printCards.appendChild(el);
  paint();
});

// ---------------- bag ----------------
const bagEl = $('#bag');
function saveBag() { try { localStorage.setItem('rangsaaz-bag', JSON.stringify(state.bag)); } catch {} }
function renderBag() {
  const list = $('#bagList');
  $('#bagCount').textContent = state.bag.reduce((a, i) => a + i.qty, 0);
  if (!state.bag.length) {
    list.innerHTML = `<li class="empty"><span class="empty-art" style="--m:url(${motifURL('gulab', 'gulabi')})" aria-hidden="true"></span>
      <b class="heading-5">Your bag is empty</b><p class="body-6">Choose a print and a size, and your set will wait here until you order.</p>
      <button class="btn line button-md" id="emptyBuild">Build your set</button></li>`;
    $('#emptyBuild').onclick = () => { openBag(false); scrollToTarget($('#build')); };
  }
  else list.innerHTML = state.bag.map((it, i) => `
    <li><i style="background-image:url(${thumbURL(it.style, it.colour, 80)})"></i>
      <div><b class="heading-6">${it.name}</b><small class="caption-2">${it.desc}</small><small class="caption-2">Qty ${it.qty} · ${inr(it.price * it.qty)}</small></div>
      <button class="caption-4" data-i="${i}">Remove</button></li>`).join('');
  $$('button[data-i]', list).forEach(b => b.onclick = () => { state.bag.splice(+b.dataset.i, 1); saveBag(); renderBag(); });
  const total = state.bag.reduce((a, i) => a + i.price * i.qty, 0);
  $('#bagTotal').textContent = inr(total);
  const msg = 'Hello Rangsaaz, I would like to order:\n' + state.bag.map(it => `• ${it.qty} × ${it.name}: ${it.desc} (${inr(it.price * it.qty)})`).join('\n') + `\nTotal: ${inr(total)}`;
  const co = $('#bagCheckout'), empty = !state.bag.length;
  co.classList.toggle('off', empty); co.setAttribute('aria-disabled', empty); co.tabIndex = empty ? -1 : 0;
  if (empty) co.removeAttribute('href'); else co.href = 'https://wa.me/?text=' + encodeURIComponent(msg);
}
$('#addBag').onclick = () => {
  const p = product(state.b.prod), size = p.sizes.find(s => s.id === state.b.size);
  const primary = state.mix[p.layers[0]];
  state.bag.push({
    name: `${p.name}, ${size.name}`, style: primary.style, colour: primary.colour, qty: state.b.qty, price: unitPrice(),
    desc: `${setDescription(p)}${p.depth ? `, ${state.b.depth}" depth` : ''}`,
  });
  saveBag(); renderBag(); chime();
  const cnt = $('#bagCount'); cnt.classList.remove('bump'); void cnt.offsetWidth; cnt.classList.add('bump');
  flyToBag();
  toast(`Added ${p.name} to your bag`);
};
function flyToBag() {
  const from = $('#flatlay').getBoundingClientRect(), to = $('#bagBtn').getBoundingClientRect();
  const ghost = document.createElement('img');
  ghost.src = $('#flatlay').toDataURL('image/png');
  ghost.className = 'fly';
  Object.assign(ghost.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px' });
  document.body.appendChild(ghost);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
  ghost.animate([
    { transform: 'translate(0,0) scale(1)', opacity: 1 },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 120}px) scale(.45) rotate(-8deg)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) scale(.04) rotate(-20deg)`, opacity: 0.3 },
  ], { duration: 900, easing: 'cubic-bezier(.5,0,.3,1)' }).finished.then(() => ghost.remove());
}
function openBag(open) {
  bagEl.classList.toggle('open', open); bagEl.setAttribute('aria-hidden', String(!open));
  document.body.classList.toggle('locked', open);
  if (lenis) open ? lenis.stop() : lenis.start();
}
$('#bagBtn').onclick = () => openBag(true);
$('#bagClose').onclick = () => openBag(false);
bagEl.addEventListener('click', e => { if (e.target === bagEl) openBag(false); });
addEventListener('keydown', e => { if (e.key === 'Escape') openBag(false); });
$('#waFooter').href = 'https://wa.me/?text=' + encodeURIComponent('Hello Rangsaaz, I have a question about your bedding.');
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400); }

// ---------------- night & sound ----------------
const nightBtn = $('#nightBtn'), soundBtn = $('#soundBtn');
function setNight(on, silent) {
  document.body.classList.toggle('night', on);
  nightBtn.setAttribute('aria-pressed', on);
  nightBtn.setAttribute('aria-label', on ? 'Switch to day' : 'Switch to night');
  scene?.setNight(on);
  try { localStorage.setItem('rangsaaz-night', on ? '1' : '0'); } catch {}
  if (!silent) toast(on ? 'Jaipur after dark' : 'Jaipur by day');
}
nightBtn.onclick = () => setNight(!document.body.classList.contains('night'));
soundBtn.onclick = () => {
  const on = !soundOn();
  setSound(on);
  soundBtn.classList.toggle('on', on);
  soundBtn.setAttribute('aria-pressed', on);
  soundBtn.setAttribute('aria-label', on ? 'Stop tanpura' : 'Play tanpura');
  if (on) toast('Tanpura playing');
};

// ---------------- hover a layer: small tag follows the pointer ----------------
const hero = $('.hero'), layerTip = $('#layerTip');
const inHero = () => scrollY < innerHeight * 0.55;
let hoverRaf = 0, hoverLayer = null, tipX = 0, tipY = 0;
hero.addEventListener('pointermove', e => {
  tipX = e.clientX; tipY = e.clientY;
  layerTip.style.transform = `translate(${tipX + 16}px, ${tipY + 18}px)`;
  if (!scene || !finePointer) return;
  if (e.target.closest('a,button,.hero-picker,.hero-copy-col')) { setHoverLayer(null); return; }
  if (hoverRaf) return;
  hoverRaf = requestAnimationFrame(() => {
    hoverRaf = 0;
    if (!inHero()) { setHoverLayer(null); return; }
    const hit = scene.pick(tipX, tipY);
    setHoverLayer(hit ? hit.layer : null);
  });
});
hero.addEventListener('pointerleave', () => setHoverLayer(null));
function setHoverLayer(l) {
  if (l === hoverLayer) return;
  hoverLayer = l;
  scene?.setHover(l);
  layerTip.classList.toggle('on', !!l);
  if (l) layerTip.textContent = `Style the ${LAYER_NAMES[l].toLowerCase()}`;
  hero.style.cursor = l ? 'pointer' : '';
}

// drag to rotate, tap a layer to style it
(function dragAndTap() {
  let down = false, lastX = 0, startX = 0, startY = 0, moved = 0;
  hero.style.touchAction = 'pan-y';
  hero.addEventListener('pointerdown', e => {
    if (e.target.closest('a,button,.hero-picker,.hero-copy-col')) return;
    down = true; lastX = startX = e.clientX; startY = e.clientY; moved = 0;
  });
  addEventListener('pointermove', e => {
    if (!down) return;
    scene?.addDrag(e.clientX - lastX); lastX = e.clientX;
    moved = Math.max(moved, Math.hypot(e.clientX - startX, e.clientY - startY));
  });
  addEventListener('pointerup', e => {
    if (!down) return;
    down = false;
    if (moved > 6) return;
    const hit = scene && inHero() ? scene.pick(e.clientX, e.clientY) : null;
    if (hit) {
      state.origin[hit.layer] = hit.origin;
      if (state.mode !== 'studio') setMode('studio');
      selectLayer(hit.layer);
      thock();
      if (!sessionStorage.getItem('rz-tip')) { toast(`${LAYER_NAMES[hit.layer]} selected. Choose a print and colour.`); sessionStorage.setItem('rz-tip', 1); }
    }
  });
})();

// ---------------- hero heading: each word rises on its own ----------------
const heroTitle = $('#heroTitle');
let wi = 0;
$$('.ln > span', heroTitle).forEach(line => {
  line.innerHTML = line.textContent.trim().split(/\s+/).map(w => `<span class="wd" style="--wi:${wi++}">${w}</span>`).join(' ');
});
function layoutTitle() {
  const t = heroTitle.getBoundingClientRect();
  heroTitle.style.setProperty('--lw', t.width.toFixed(0) + 'px');
  $$('.wd', heroTitle).forEach(w => w.style.setProperty('--wx', (w.getBoundingClientRect().left - t.left).toFixed(1) + 'px'));
}
document.fonts.ready.then(layoutTitle);
addEventListener('resize', layoutTitle);

// ---------------- haveli: the arch around the bed, the jaali behind the layers ----------------
const heroSlotEl = $('#heroSlot'), layersSlotEl = $('#layersSlot');
const haveliEl = $('#haveli'), jaaliEl = $('#jaali');
const sizeArch = buildArch(haveliEl);
buildJaali(jaaliEl);
let arch = null, jaaliSize = 0, jaaliOn = false;
function layoutHaveli() {
  const r = heroSlotEl.getBoundingClientRect();
  const air = parseFloat(getComputedStyle(heroSlotEl).marginTop) || 0;
  // stacked, the copy sits right above the slot: leave room for the finial inside it
    const h = Math.max(200, stacked.matches ? r.height + air - 2 * Math.max(10, r.width * 0.036) - 14 : r.height * 0.96), w = Math.min(r.width * 0.8, h * 0.94);
  const m = Math.max(10, w * 0.045);
  sizeArch(w, h);
  arch = { w, h, m };
  const lr = layersSlotEl.getBoundingClientRect();
  jaaliSize = Math.round(Math.min(lr.width, lr.height || lr.width) * 1.05);
  jaaliEl.style.width = jaaliEl.style.height = jaaliSize + 'px';
}
function haveliFrame(hs, ls, y, vh, layersP) {
  if (hs && arch) {
    const p = clamp(y / (vh * 0.85));
    const x = hs.left + hs.width / 2 - arch.w / 2 - arch.m, top = hs.bottom - arch.h - arch.m * 2 - 1;
    haveliEl.style.transform = `translate3d(${x.toFixed(1)}px, ${top.toFixed(1)}px, 0) scale(${(1 + p * 0.3).toFixed(4)})`;
    haveliEl.style.opacity = (1 - p * 1.25).toFixed(3);
  } else if (haveliEl.style.opacity !== '0') haveliEl.style.opacity = '0';
  let v = 0;
  if (ls) {
    v = clamp((y - layersEl.offsetTop + vh * 0.5) / (vh * 0.6)) * (1 - clamp((layersP - 0.9) / 0.1));
    jaaliEl.style.transform = `translate3d(${(ls.left + ls.width / 2 - jaaliSize / 2).toFixed(1)}px, ${(ls.top + ls.height / 2 - jaaliSize / 2).toFixed(1)}px, 0) scale(${(0.86 + v * 0.14).toFixed(4)})`;
  }
  jaaliEl.style.opacity = v.toFixed(3);
  if ((v > 0) !== jaaliOn) { jaaliOn = v > 0; jaaliEl.classList.toggle('on', jaaliOn); }
}

// ---------------- scroll ----------------
const layersEl = $('#layers'), steps = $$('#steps li'), bar = $('#layersBar'), nav = $('#nav'), progress = $('#progress span');
const stageEl = $('#stage'), contentEl = $('.content');
let lastLayersP = 0, lastY = 0, navHidden = false, lastIdx = -1;
function onScroll() {
  const y = scrollY, vh = innerHeight;
  const hs = y < vh * 1.3 ? heroSlotEl.getBoundingClientRect() : null;
  const lTop = layersEl.offsetTop;
  const ls = y > lTop - vh && y < lTop + layersEl.offsetHeight ? layersSlotEl.getBoundingClientRect() : null;
  busy(350);
  // nav steps aside while reading down, returns on the way up
  const dy = y - lastY; lastY = y;
  const hide = y > vh * 0.9 && dy > 2 ? true : dy < -2 || y < vh * 0.9 ? false : navHidden;
  if (hide !== navHidden) { navHidden = hide; nav.classList.toggle('away', hide); }
  // the content sheet slides over the bed: the bed settles back and dims beneath it
  const ct = contentEl.getBoundingClientRect().top;
  const cover = clamp(1 - ct / vh);
  stageEl.style.transform = cover > 0 ? `translate3d(0, ${(-cover * 6).toFixed(2)}vh, 0) scale(${(1 - cover * 0.05).toFixed(4)})` : '';
  stageEl.style.opacity = cover > 0 ? (1 - cover * 0.55).toFixed(3) : '';
  const heroP = clamp(y / vh);
  const layersP = clamp((y - layersEl.offsetTop) / (layersEl.offsetHeight - vh));
  if (scene) {
    scene.setScroll(heroP, layersP);
    scene.setRunning(y < layersEl.offsetTop + layersEl.offsetHeight + vh * 0.1);
  }
  if ((lastLayersP < 0.04 && layersP >= 0.04) || (lastLayersP > 0.04 && layersP <= 0.04)) whoosh();
  lastLayersP = layersP;
  const idx = layersP < 0.3 ? 0 : layersP < 0.55 ? 1 : layersP < 0.8 ? 2 : 3;
  if (idx !== lastIdx) { lastIdx = idx; steps.forEach((s, i) => s.classList.toggle('on', i === idx)); }
  bar.style.transform = `scaleX(${layersP})`;
  haveliFrame(hs, ls, y, vh, layersP);
  nav.classList.toggle('scrolled', y > 40);
  progress.style.transform = `scaleX(${clamp(y / (document.documentElement.scrollHeight - vh))})`;
  if (heroP > 0.6) setHoverLayer(null);
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);

const stacked = matchMedia('(max-width:1023px), (max-aspect-ratio:1/1)');
const applySlots = () => { scene?.setSlots($('#heroSlot'), $('#layersSlot'), stacked.matches); layoutHaveli(); onScroll(); };
addEventListener('resize', () => { layoutHaveli(); onScroll(); });
applySlots();
stacked.addEventListener?.('change', applySlots);

// stagger children of grids so they arrive in sequence rather than all at once
$$('.cards .card, .prints .print, .craft-row .craft-card').forEach(el => {
  const i = [...el.parentElement.children].indexOf(el);
  el.style.setProperty('--stagger', `${(i % 5) * 80}ms`);
});

stampStrips($$('.strip'));
buildCity($('#city'));

// collection cards lean toward the pointer
if (finePointer && !reduceMotion) $$('.card').forEach(card => {
  const img = card.querySelector('.card-img');
  card.addEventListener('pointermove', e => {
    const r = img.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    img.style.setProperty('--rx', (-py * 7).toFixed(2) + 'deg'); img.style.setProperty('--ry', (px * 9).toFixed(2) + 'deg');
    img.style.setProperty('--tx', (px * -14).toFixed(1) + 'px'); img.style.setProperty('--ty', (py * -10).toFixed(1) + 'px');
  });
  card.addEventListener('pointerleave', () => ['--rx', '--ry', '--tx', '--ty'].forEach(k => img.style.removeProperty(k)));
});

// reveal on scroll
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
$$('.reveal, .img-reveal').forEach(el => io.observe(el));
$('#yr').textContent = new Date().getFullYear();
const nearIO = new IntersectionObserver(es => {
  es.forEach(e => { near[e.target.id === 'build' ? 'build' : 'sets'] = e.isIntersecting; });
  flushDirty();
}, { rootMargin: '60% 0px 60% 0px' });
nearIO.observe($('#build')); nearIO.observe($('#sets'));

// ---------------- first-visit hint: the layers glow one by one ----------------
function layerHint() {
  if (!scene || sessionStorage.getItem('rz-hint')) return;
  sessionStorage.setItem('rz-hint', 1);
  const seq = ['quilt', 'pillow', 'sheet', null];
  seq.forEach((l, i) => setTimeout(() => { if (!hoverLayer && state.mode === 'looks') scene.setHover(l); }, 3600 + i * 650));
}

// ---------------- FAQ: the answer rises and fades in; only transform and opacity animate ----------------
$$('.faq-list details').forEach(d => {
  const sum = d.querySelector('summary'), body = d.querySelector('.faq-a');
  let anim = null;
  sum.addEventListener('click', e => {
    e.preventDefault();
    anim?.cancel();
    const opening = !d.open;
    if (opening) d.open = true;
    const move = reduceMotion ? [] : [{ transform: 'translate3d(0,-8px,0)' }, { transform: 'none' }];
    const frames = [{ opacity: 0, ...move[0] }, { opacity: 1, ...move[1] }];
    anim = body.animate(opening ? frames : frames.reverse(), { duration: opening ? 500 : 300, easing: 'cubic-bezier(.22,1,.36,1)' });
    anim.onfinish = () => { if (!opening) d.open = false; anim = null; };
  });
});

// ---------------- mobile menu: full height panel, links arrive one after another ----------------
const menuBtn = $('#menuBtn'), menu = $('#menu');
function setMenu(open) {
  document.body.classList.toggle('menu-open', open);
  menuBtn.setAttribute('aria-expanded', open);
  menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  menu.setAttribute('aria-hidden', !open);
  menu.inert = !open;
  if (open) { nav.classList.remove('away'); navHidden = false; lenis?.stop(); } else lenis?.start();
}
menu.inert = true;
$$('#menu a').forEach((a, i) => a.style.setProperty('--d', `${Math.min(i * 60, 400)}ms`));
menuBtn.onclick = () => setMenu(!document.body.classList.contains('menu-open'));
$$('#menu a').forEach(a => a.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) { setMenu(false); menuBtn.focus(); } });
stacked.addEventListener?.('change', () => { if (!stacked.matches) setMenu(false); });

// ---------------- scrollspy: the nav marks the section you are reading ----------------
const spyLinks = $$('.nav-links a, #menu a');
const spyTargets = [...new Set(spyLinks.map(a => a.getAttribute('href')))].map(h => $(h)).filter(Boolean);
const spyIO = new IntersectionObserver(es => {
  es.forEach(e => { e.target.dataset.seen = e.isIntersecting ? 1 : ''; });
  const cur = spyTargets.find(t => t.dataset.seen);
  spyLinks.forEach(a => {
    const on = cur && a.getAttribute('href') === '#' + cur.id;
    a.classList.toggle('on', !!on);
    on ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current');
  });
}, { rootMargin: '-45% 0px -50% 0px' });
spyTargets.forEach(t => spyIO.observe(t));

// ---------------- tagline: each word warms from muted to full colour as it crosses the line ----------------
const tagEl = $('#taglineText');
if (tagEl) {
  tagEl.innerHTML = tagEl.innerHTML.split(/(<br>)/).map(part => part === '<br>' ? part
    : part.split(/(\s+)/).map(w => /\S/.test(w) ? `<span class="w">${w}</span>` : w).join('')).join('');
  const words = $$('.w', tagEl);
  let lit = -1, tagQueued = false;
  const tagUpdate = () => {
    tagQueued = false;
    const r = tagEl.getBoundingClientRect(), vh = innerHeight;
    const prog = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.4));
    const n = reduceMotion ? words.length : Math.round(prog * words.length);
    if (n === lit) return;
    words.forEach((w, i) => { if ((i < n) !== (i < lit)) w.classList.toggle('lit', i < n); });
    lit = n;
  };
  const tagIO = new IntersectionObserver(es => {
    const on = es[0].isIntersecting;
    on ? addEventListener('scroll', tagOnScroll, { passive: true }) : removeEventListener('scroll', tagOnScroll);
    tagUpdate();
  });
  function tagOnScroll() { if (!tagQueued) { tagQueued = true; requestAnimationFrame(tagUpdate); } }
  tagIO.observe(tagEl);
}

// ---------------- newsletter (front-end only until a mailing service is connected) ----------------
$('#newsForm').addEventListener('submit', e => {
  e.preventDefault();
  const input = $('#newsEmail'), msg = $('#newsMsg');
  const bad = !input.checkValidity() || !input.value;
  input.setAttribute('aria-invalid', bad); msg.classList.toggle('err', bad);
  if (bad) { msg.textContent = input.value ? 'That email address looks incomplete. Check it and try again.' : 'Enter your email address to join the list.'; input.focus(); return; }
  msg.textContent = 'Thank you. You are on the list.';
  input.value = '';
});

// ---------------- loader ----------------
async function runLoader() {
  const loader = $('#loader');
  warmAssets();
  // leave only when the timeline has played, the first frame is drawn and the warm-up is done
  const minShown = new Promise(r => setTimeout(r, Math.max(0, (reduceMotion ? 300 : 3000) - (performance.now() - loaderT0))));
  const drained = new Promise(r => { const chk = () => (jobs.length ? setTimeout(chk, 80) : r()); chk(); });
  const sceneReady = scene ? Promise.race([scene.ready, new Promise(r => setTimeout(r, 8000))]) : null;
  await Promise.all([minShown, sceneReady, Promise.race([drained, new Promise(r => setTimeout(r, 5500))])]);
  loader.classList.add('done');
  document.body.classList.add('ready');
  document.body.classList.remove('locked');
  lenis?.start();
  jobsPaused = true;               // keep the main thread free while the bed assembles
  scene?.startIntro();
  setTimeout(() => loader.remove(), 1300);
  setTimeout(() => {
    jobsPaused = false;
    // small strip tiles for the other curated looks (motif stamps come from the worker)
    queue(LOOKS.map(l => () => stripURL(l.colour)));
  }, 3400);
  layerHint();
}

// ---------------- init ----------------
applyLook(state.look.style, state.look.colour, { force: true, instant: true });
let savedNight = null; try { savedNight = localStorage.getItem('rangsaaz-night'); } catch {}
if (savedNight === '1') setNight(true, true);
renderBag();
onScroll();
document.fonts?.ready.then(() => { dirty.build = dirty.cards = true; flushDirty(); placePill(); });
placePill();
runLoader();
