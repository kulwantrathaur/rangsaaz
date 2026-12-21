// Haveli: the architectural layer of the site.
// Cusped Mughal arches, a stone jaali medallion, the Pink City skyline, dye washes and stamped borders.
// Everything is vector, drawn once, and animated only with transform and opacity.

const NS = 'http://www.w3.org/2000/svg';
const f = n => +n.toFixed(1);

// A cusped (multifoil) arch: straight jambs, a pointed crown, scalloped lobes between.
// w, h: size; spring: where the curve begins, as a share of h from the top.
export function archPath(w, h, { spring = 0.46, lobes = 7, depth = 0.22, x0 = 0, y0 = 0 } = {}) {
  const s = h * spring;
  if (depth <= 0) lobes = Math.max(lobes, 28); // a plain arch is traced finely so it reads as a curve
  const P0 = [0, s], C1 = [0, s * 0.42], C2 = [w * 0.27, s * 0.1], P3 = [w / 2, 0];
  const bez = t => {
    const u = 1 - t;
    return [0, 1].map(i => u * u * u * P0[i] + 3 * u * u * t * C1[i] + 3 * u * t * t * C2[i] + t * t * t * P3[i]);
  };
  const pts = [];
  for (let i = 0; i <= lobes; i++) pts.push(bez(i / lobes));
  const seg = (a, b, mirror) => {
    if (depth <= 0) return `L${f(x0 + b[0])},${f(y0 + b[1])}`;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    // lobes bulge outward, into the wall, leaving cusps pointing into the opening
    let nx = dy / len, ny = -dx / len;
    if (mirror) nx = -nx;
    const k = depth * len;
    return `Q${f(x0 + mx + nx * k)},${f(y0 + my + ny * k)} ${f(x0 + b[0])},${f(y0 + b[1])}`;
  };
  let d = `M${f(x0)},${f(y0 + h)} L${f(x0)},${f(y0 + s)} `;
  for (let i = 0; i < lobes; i++) d += seg(pts[i], pts[i + 1], false) + ' ';
  const R = pts.map(p => [w - p[0], p[1]]).reverse();
  for (let i = 0; i < lobes; i++) {
    const a = R[i], b = R[i + 1];
    // mirrored side walks down, so its outward normal flips the other way
    if (depth <= 0) { d += `L${f(x0 + b[0])},${f(y0 + b[1])} `; continue; }
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1, k = depth * len;
    d += `Q${f(x0 + mx + (dy / len) * k)},${f(y0 + my - (dx / len) * k)} ${f(x0 + b[0])},${f(y0 + b[1])} `;
  }
  return d + `L${f(x0 + w)},${f(y0 + h)} Z`;
}

const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
};

// ---------------- hero arch: the bed sits in an alcove ----------------
let uid = 0;
export function buildArch(host) {
  const id = 'a' + (++uid);
  const svg = el('svg', { class: 'arch-svg', 'aria-hidden': 'true' });
  host.appendChild(svg);
  const defs = el('defs', {}, svg);
  const pat = el('pattern', { id: id + 'j', width: 26, height: 26, patternUnits: 'userSpaceOnUse' }, defs);
  el('path', { d: 'M13 1 L25 13 L13 25 L1 13 Z M5 5 H21 V21 H5 Z', class: 'jl' }, pat);
  el('circle', { cx: 13, cy: 13, r: 2.2, class: 'jd' }, pat);
  const clip = el('clipPath', { id: id + 'c' }, defs);
  const clipP = el('path', {}, clip);
  const fill = el('path', { class: 'a-fill' }, svg);
  const jaali = el('rect', { class: 'a-jaali', fill: `url(#${id}j)`, 'clip-path': `url(#${id}c)` }, svg);
  const outer = el('path', { class: 'a-line a-outer', pathLength: 1 }, svg);
  const inner = el('path', { class: 'a-line', pathLength: 1 }, svg);
  const fin = el('path', { class: 'a-fin' }, svg);
  return function size(w, h) {
    const m = Math.max(10, w * 0.045);
    svg.setAttribute('width', w + m * 2); svg.setAttribute('height', h + m * 2);
    svg.setAttribute('viewBox', `${-m} ${-m * 2} ${w + m * 2} ${h + m * 2}`);
    const d = archPath(w, h, { lobes: 7 });
    clipP.setAttribute('d', d); fill.setAttribute('d', d); inner.setAttribute('d', d);
    jaali.setAttribute('x', 0); jaali.setAttribute('y', 0); jaali.setAttribute('width', w); jaali.setAttribute('height', h);
    outer.setAttribute('d', archPath(w + m * 1.2, h + m * 0.6, { lobes: 1, depth: 0, x0: -m * 0.6, y0: -m * 0.6, spring: 0.47 }));
    const fy = -m * 0.6, fs = m * 0.55;
    fin.setAttribute('d', `M${f(w / 2)},${f(fy - fs * 2.4)} Q${f(w / 2 + fs)},${f(fy - fs)} ${f(w / 2)},${f(fy)} Q${f(w / 2 - fs)},${f(fy - fs)} ${f(w / 2)},${f(fy - fs * 2.4)} Z`);
  };
}

// ---------------- jaali medallion: turns slowly behind the exploded bed ----------------
export function buildJaali(host) {
  const svg = el('svg', { viewBox: '-100 -100 200 200', class: 'jaali-svg', 'aria-hidden': 'true' });
  const g = el('g', { class: 'jg' }, svg);
  [98, 92, 62, 30, 12].forEach(r => el('circle', { r }, g));
  const N = 16;
  let star = '', petals = '';
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, b = ((i + 0.5) / N) * Math.PI * 2, c = ((i + 1) / N) * Math.PI * 2;
    const p = (r, t) => `${f(Math.cos(t) * r)},${f(Math.sin(t) * r)}`;
    el('line', { x1: f(Math.cos(a) * 30), y1: f(Math.sin(a) * 30), x2: f(Math.cos(a) * 62), y2: f(Math.sin(a) * 62) }, g);
    petals += `M${p(62, a)} Q${p(96, b)} ${p(62, c)} `;
    star += (i ? 'L' : 'M') + p(i % 2 ? 30 : 62, a) + ' ';
  }
  el('path', { d: petals }, g);
  el('path', { d: star + 'Z' }, g);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    el('circle', { cx: f(Math.cos(a) * 21), cy: f(Math.sin(a) * 21), r: 5 }, g);
  }
  host.appendChild(svg);
}

// ---------------- dye wash: the new colour floods out from the swatch ----------------
let washes = [];
export function dyeWash(stage, x, y, colour, ink) {
  const R = Math.max(Math.hypot(x, y), Math.hypot(innerWidth - x, y), Math.hypot(x, innerHeight - y), Math.hypot(innerWidth - x, innerHeight - y));
  const base = 160, s = (R / (base / 2)) * 1.3; // the blob's narrow side still has to cover
  const mk = (cls, bg) => {
    const d = document.createElement('div');
    d.className = cls;
    d.style.cssText = `left:${x - base / 2}px;top:${y - base / 2}px;width:${base}px;height:${base}px;background:${bg}`;
    stage.insertBefore(d, stage.firstChild);
    return d;
  };
  const ring = mk('wash ring', ink), fill = mk('wash', colour);
  const ease = 'cubic-bezier(.22,1,.36,1)';
  ring.animate([{ transform: 'scale(0) rotate(0deg)', opacity: 0.2 }, { transform: `scale(${s * 1.04}) rotate(-30deg)`, opacity: 0 }], { duration: 900, easing: ease, fill: 'forwards' });
  const a = fill.animate([{ transform: 'scale(0) rotate(0deg)' }, { transform: `scale(${s}) rotate(48deg)` }], { duration: 1300, easing: ease, delay: 70, fill: 'forwards' });
  const rec = { ring, fill };
  washes.push(rec);
  return a.finished.then(() => {
    const last = washes[washes.length - 1] === rec;
    return { last, cleanup: () => { washes.splice(washes.indexOf(rec), 1); ring.remove(); if (last) { washes.forEach(w => { w.ring.remove(); w.fill.remove(); }); washes = []; } fill.remove(); } };
  });
}

// ---------------- stamped borders: each repeat is pressed on in turn ----------------
export function stampStrips(strips) {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('stamped'); io.unobserve(e.target); }
  }), { threshold: 0.6 });
  const fill = s => {
    const n = Math.ceil(s.clientWidth / 48) + 1;
    if (s.childElementCount === n) return;
    s.textContent = '';
    for (let i = 0; i < n; i++) { const t = document.createElement('i'); t.style.setProperty('--k', i); s.appendChild(t); }
  };
  strips.forEach(s => { fill(s); io.observe(s); });
  addEventListener('resize', () => strips.forEach(fill));
}

// ---------------- the Pink City ----------------
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

function farLayer() {
  // distant domes, chhatris, towers and fort walls on the ridge
  const r = rng(7), W = 1600, H = 420;
  let d = `M0,${H} L0,300 `;
  let x = 0;
  const wall = (w, h) => { const y = H - h; let s = `L${f(x)},${y} `; for (let k = 0; k < w; k += 16) s += `L${f(x + k)},${y - 8} L${f(x + k + 8)},${y - 8} L${f(x + k + 8)},${y} L${f(x + k + 16)},${y} `; x += w; return s + `L${f(x)},${y} `; };
  const dome = (w, h) => { const y = H - h, rr = w / 2; x += 4; const s = `L${f(x)},${y} L${f(x)},${y - 18} A${f(rr)},${f(rr * 1.05)} 0 0 1 ${f(x + w)},${y - 18} L${f(x + w)},${y} `; const top = `M${f(x + rr - 1.5)},${f(y - 18 - rr * 1.05)} l1.5,-14 l1.5,14 Z `; x += w + 4; return { s, top }; };
  const tower = (w, h) => { const y = H - h; const s = `L${f(x)},${y} L${f(x)},${y - 6} Q${f(x + w / 2)},${y - 6 - w * 0.9} ${f(x + w)},${y - 6} L${f(x + w)},${y} `; x += w; return s; };
  const chhatri = (w, h) => { const y = H - h; const s = `L${f(x)},${y} L${f(x - 4)},${y} L${f(x - 4)},${y - 6} L${f(x + 3)},${y - 6} L${f(x + 3)},${y - 30} L${f(x + w - 3)},${y - 30} L${f(x + w - 3)},${y - 6} L${f(x + w + 4)},${y - 6} L${f(x + w + 4)},${y} `; const top = `M${f(x - 6)},${y - 30} Q${f(x + w / 2)},${f(y - 30 - w * 0.85)} ${f(x + w + 6)},${y - 30} Z `; x += w; return { s, top }; };
  let tops = '';
  while (x < W) {
    const pick = r();
    if (pick < 0.34) d += wall(48 + r() * 120, 70 + r() * 40);
    else if (pick < 0.56) { const o = dome(50 + r() * 60, 90 + r() * 50); d += o.s; tops += o.top; }
    else if (pick < 0.74) d += tower(18 + r() * 14, 120 + r() * 70);
    else { const o = chhatri(34 + r() * 22, 100 + r() * 40); d += o.s; tops += o.top; }
  }
  return { vb: `0 0 ${W} ${H}`, d: d + `L${W},${H} Z ` + tops };
}

function midLayer() {
  // a Hawa Mahal like facade: stepped tiers of jharokha bays, flanked by walls and domes
  const W = 1600, H = 520, cx = 800;
  let body = '', win = '';
  const tiers = [[640, 96], [560, 84], [470, 74], [380, 64], [280, 56], [170, 48]];
  let y = H;
  tiers.forEach(([w, h], ti) => {
    const x0 = cx - w / 2, top = y - h;
    body += `M${x0},${y} L${x0},${top} `;
    // scalloped crown on each tier
    const bays = Math.max(3, Math.round(w / 30));
    const bw = w / bays;
    for (let b = 0; b < bays; b++) body += `Q${f(x0 + b * bw + bw / 2)},${f(top - bw * 0.55)} ${f(x0 + (b + 1) * bw)},${top} `;
    body += `L${x0 + w},${y} Z `;
    for (let b = 0; b < bays; b++) {
      const wx = x0 + b * bw + bw * 0.28, ww = bw * 0.44, wy = top + h * 0.3, wh = h * 0.5;
      win += `M${f(wx)},${f(wy + wh)} L${f(wx)},${f(wy + ww / 2)} A${f(ww / 2)},${f(ww / 2)} 0 0 1 ${f(wx + ww)},${f(wy + ww / 2)} L${f(wx + ww)},${f(wy + wh)} Z `;
    }
    y = top + (ti < tiers.length - 1 ? 6 : 0);
  });
  // crowning chhatri
  body += `M${cx - 30},${y} Q${cx},${y - 62} ${cx + 30},${y} Z M${cx - 2},${y - 50} l2,-22 l2,22 Z `;
  // flanking walls with merlons and domes
  const side = (from, to, dir) => {
    let s = '', top = H - 120;
    s += `M${from},${H} L${from},${top} `;
    for (let x = from; dir > 0 ? x < to : x > to; x += 18 * dir) s += `L${f(x)},${top - 10} L${f(x + 9 * dir)},${top - 10} L${f(x + 9 * dir)},${top} L${f(x + 18 * dir)},${top} `;
    s += `L${to},${H} Z `;
    for (let k = 0; k < 3; k++) {
      const x = from + dir * (90 + k * 150), w = 64 - k * 8;
      s += `M${f(x)},${top} L${f(x)},${top - 40} A${w / 2},${w / 2 * 1.1} 0 0 1 ${f(x + w * dir)},${top - 40} L${f(x + w * dir)},${top} Z `;
      for (let j = 0; j < 3; j++) win += `M${f(x + dir * (8 + j * 18))},${top + 50} l0,-22 a5,5 0 0 1 10,0 l0,22 Z `;
    }
    return s;
  };
  body += side(cx - 320, 0, -1) + side(cx + 320, W, 1);
  return { vb: `0 0 ${W} ${H}`, d: body, win };
}

function gateLayer(tall) {
  // the gate we look through, in the colour of the chosen dye; phones get one drawn for a tall screen
  const [W, H, aw, ah] = tall ? [640, 1000, 410, 880] : [1600, 1000, 1080, 900];
  const ax = (W - aw) / 2, ay = H - ah;
  const hole = archPath(aw, ah, { lobes: 9, depth: 0.2, x0: ax, y0: ay, spring: tall ? 0.24 : 0.4 });
  const frame = `M0,0 L${W},0 L${W},${H} L0,${H} Z ` + hole;
  const line = archPath(aw + 36, ah + 18, { lobes: 1, depth: 0, x0: ax - 18, y0: ay - 18, spring: tall ? 0.25 : 0.41 });
  let roses = '';
  (tall ? [] : [[ax - 130, ay + 120], [ax + aw + 130, ay + 120]]).forEach(([x, y]) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      roses += `M${f(x)},${f(y)} Q${f(x + Math.cos(a - 0.4) * 40)},${f(y + Math.sin(a - 0.4) * 40)} ${f(x + Math.cos(a) * 54)},${f(y + Math.sin(a) * 54)} Q${f(x + Math.cos(a + 0.4) * 40)},${f(y + Math.sin(a + 0.4) * 40)} ${f(x)},${f(y)} Z `;
    }
  });
  return { vb: `0 0 ${W} ${H}`, frame, line, roses };
}

const kite = (c1, c2) => `<svg viewBox="-30 -40 60 150" aria-hidden="true"><path d="M0,-36 L24,0 L0,40 L-24,0 Z" fill="${c1}"/><path d="M0,-36 L0,40 M-24,0 L24,0" stroke="${c2}" stroke-width="1.5" fill="none"/><path d="M0,-36 L24,0 L0,0 Z" fill="${c2}" opacity=".55"/><path d="M0,40 C10,60 -10,78 4,100" stroke="${c2}" stroke-width="1.5" fill="none"/><path d="M-4,46 l8,6 l-8,6 Z M-2,66 l8,6 l-8,6 Z" fill="${c1}"/></svg>`;

export function buildCity(host) {
  const far = farLayer(), mid = midLayer(), gate = gateLayer(false), tall = gateLayer(true);
  host.insertAdjacentHTML('afterbegin', `
    <div class="c-layer c-sun" aria-hidden="true"><i></i></div>
    <div class="c-layer c-kites" aria-hidden="true">
      <span class="kite k1">${kite('var(--accent)', 'var(--gold)')}</span>
      <span class="kite k2">${kite('var(--gold)', 'var(--deep)')}</span>
      <span class="kite k3">${kite('var(--ink2)', 'var(--accent)')}</span>
    </div>
    <svg class="c-layer c-far" viewBox="${far.vb}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="${far.d}"/></svg>
    <svg class="c-layer c-mid" viewBox="${mid.vb}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="${mid.d}"/><path class="c-win" d="${mid.win}"/></svg>`);
  host.insertAdjacentHTML('beforeend', `
    <svg class="c-layer c-gate wide" viewBox="${gate.vb}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path class="g-frame" fill-rule="evenodd" d="${gate.frame}"/><path class="g-line" d="${gate.line}"/><path class="g-rose" d="${gate.roses}"/></svg>
    <svg class="c-layer c-gate tall" viewBox="${tall.vb}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path class="g-frame" fill-rule="evenodd" d="${tall.frame}"/><path class="g-line" d="${tall.line}"/></svg>`);
  // kites only move while the city is on screen
  const io = new IntersectionObserver(es => host.classList.toggle('live', es[0].isIntersecting));
  io.observe(host);
}
