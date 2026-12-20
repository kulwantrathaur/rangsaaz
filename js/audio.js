// Generative sound — no audio files. A soft tanpura drone, a wooden block "thock"
// and a small temple-bell chime. Off until the visitor turns it on.

let ctx = null, master = null, verb = null, droneTimer = null;
let enabled = false;

function init() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0;
  // simple generated reverb
  verb = ctx.createConvolver();
  const len = ctx.sampleRate * 2.8, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  verb.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.35;
  master.connect(ctx.destination);
  master.connect(verb); verb.connect(wet); wet.connect(ctx.destination);
}

// one plucked tanpura string: bright sawtooth that mellows as it decays, with jawari-like shimmer
function pluck(freq, when, vol = 0.18) {
  const o = ctx.createOscillator(), o2 = ctx.createOscillator();
  const f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth'; o2.type = 'sawtooth';
  o.frequency.value = freq; o2.frequency.value = freq * 1.003;
  f.type = 'lowpass'; f.Q.value = 6;
  f.frequency.setValueAtTime(freq * 9, when);
  f.frequency.exponentialRampToValueAtTime(freq * 2.2, when + 3.5);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(vol, when + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 4.2);
  o.connect(f); o2.connect(f); f.connect(g); g.connect(master);
  o.start(when); o2.start(when); o.stop(when + 4.3); o2.stop(when + 4.3);
}

function startDrone() {
  const SA = 130.81; // C3
  const seq = [SA * 1.5 / 2, SA, SA, SA / 2]; // Pa (low), Sa, Sa, Sa (low)
  let next = ctx.currentTime + 0.1, i = 0;
  const schedule = () => {
    while (next < ctx.currentTime + 1.5) {
      pluck(seq[i % 4], next, i % 4 === 3 ? 0.22 : 0.15);
      next += i % 4 === 3 ? 1.6 : 0.8;
      i++;
    }
  };
  schedule();
  droneTimer = setInterval(schedule, 400);
}

export function thock() {
  if (!enabled) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.12);
  g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.2);
  const n = ctx.createBufferSource(), nb = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate);
  const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  n.buffer = nb;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.2;
  const ng = ctx.createGain(); ng.gain.value = 0.25;
  n.connect(bp); bp.connect(ng); ng.connect(master); n.start(t);
}

export function chime() {
  if (!enabled) return;
  const t = ctx.currentTime;
  [[880, 0.12], [1318.5, 0.07], [2217, 0.04]].forEach(([f, v], k) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + k * 0.02);
    g.gain.exponentialRampToValueAtTime(v, t + k * 0.02 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 2.5);
  });
}

export function whoosh() {
  if (!enabled) return;
  const t = ctx.currentTime;
  const n = ctx.createBufferSource(), nb = ctx.createBuffer(1, ctx.sampleRate * 0.9, ctx.sampleRate);
  const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  n.buffer = nb;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
  f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.5); f.frequency.exponentialRampToValueAtTime(600, t + 0.9);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  n.connect(f); f.connect(g); g.connect(master); n.start(t);
}

export function setSound(on) {
  init();
  enabled = on;
  ctx.resume();
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setValueAtTime(master.gain.value, t);
  master.gain.linearRampToValueAtTime(on ? 0.55 : 0, t + 1.2);
  if (on && !droneTimer) startDrone();
  if (!on && droneTimer) { setTimeout(() => { if (!enabled) { clearInterval(droneTimer); droneTimer = null; } }, 1300); }
}
export const soundOn = () => enabled;
