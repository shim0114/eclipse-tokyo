// Instruments. (1) Pre-rendered one-shots: drum kit, taiko, koto strings, supersaw wavetables. (2) Live voices made of
// Web Audio nodes: persistent mono synths (bass / arp / lead), pad chords from the wavetables, FM bells and electric piano.
import { Kit, rng } from './audio_dsp.js';
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ------------------------------------------------------------------ pre-rendered kit
const metal = (K, d, g, k = 3) => { for (const f of [451.7, 669.7, 813.1, 1150, 1188, 1760]) K.tone({ d, f: f * 2.1, w: 3, g: g / 3, k, a: 0.0005 }); };
const D = {
  // Beater, pitched head and a short shell resonance. Keep the sub tail clear of the next fast kick.
  kick: [0.33, (K) => {
    K.tone({ d: 0.32, f: 187, f1: 49, tf: 0.021, g: 1.15, a: 0.0008 })
      .tone({ d: 0.115, f: 374, f1: 98, tf: 0.021, g: 0.29 })
      .tone({ d: 0.018, f: 1470, f1: 220, tf: 0.003, g: 0.38, a: 0.0004 })
      .noise({ d: 0.012, ty: 'bp', f: 3200, f1: 1300, g: 0.36, a: 0.0004 }).drive(1.45);
  }],
  kick2: [0.44, (K) => {
    K.tone({ d: 0.43, f: 152, f1: 42, tf: 0.031, g: 1.23, a: 0.0009 })
      .tone({ d: 0.17, f: 304, f1: 84, tf: 0.031, g: 0.35 })
      .noise({ d: 0.032, ty: 'lp', f: 2600, f1: 300, g: 0.53 })
      .tone({ d: 0.018, f: 1040, f1: 150, tf: 0.004, g: 0.45 }).drive(2.15).filt('lp', 5800);
  }],
  snare: [0.3, (K) => {
    K.tone({ d: 0.145, f: 259, f1: 182, tf: 0.015, g: 0.8, a: 0.0006 })
      .modes({ d: 0.12, f: 182, g: 0.34, list: [[1.6, 1, 0.12], [2.3, 0.54, 0.095], [4.24, 0.68, 0.047]] })
      .noise({ d: 0.12, ty: 'hp', f: 6100, g: 0.41, k: 3, a: 0.0005 })
      .noise({ t: 0.003, d: 0.24, ty: 'bp', f: 3950, f1: 1850, q: 0.62, g: 1.1, a: 0.001, k: 3 }).drive(1.38);
  }],
  snare2: [0.42, (K) => {
    K.tone({ d: 0.185, f: 217, f1: 149, tf: 0.022, g: 0.87, a: 0.0006 })
      .tone({ d: 0.093, f: 379, f1: 241, tf: 0.018, g: 0.35 })
      .noise({ d: 0.17, ty: 'hp', f: 5200, g: 0.44, k: 3 })
      .noise({ t: 0.005, d: 0.31, ty: 'bp', f: 2850, f1: 1200, q: 0.6, g: 1.12, h: 0.2, k: 3 })
      .noise({ t: 0.021, d: 0.065, ty: 'bp', f: 1390, q: 1.1, g: 0.62 }).drive(1.65);
  }],
  clap: [0.32, (K) => { for (const t of [0, 0.011, 0.023]) K.noise({ t, d: 0.02, ty: 'bp', f: 1500, q: 1.4, g: 0.8, a: 0.0005 }); K.noise({ t: 0.032, d: 0.26, ty: 'bp', f: 1700, q: 1.1, g: 1, k: 3, a: 0.0006 }).noise({ t: 0.032, d: 0.15, ty: 'hp', f: 5500, g: 0.3, k: 3 }); }],
  hat: [0.07, (K) => { metal(K, 0.06, 0.35); K.noise({ d: 0.05, ty: 'hp', f: 8000, g: 0.8, k: 3, a: 0.0005 }); K.filt('hp', 5600, 0.8).filt('lp', 13300); }],
  ohat: [0.38, (K) => { metal(K, 0.36, 0.3); K.noise({ d: 0.36, ty: 'hp', f: 8000, g: 0.8, k: 3, a: 0.0005 }); K.filt('hp', 5200, 0.8).filt('lp', 12500); }],
  shaker: [0.09, (K) => { K.noise({ d: 0.085, ty: 'bp', f: 7200, q: 1.2, a: 0.022, g: 1 }); }],
  tom: [0.42, (K) => { K.tone({ d: 0.4, f: 190, f1: 100, tf: 0.05, g: 1.1, a: 0.0008 }).tone({ d: 0.2, f: 285, f1: 150, tf: 0.04, g: 0.3 }).noise({ d: 0.05, ty: 'bp', f: 1800, q: 1, g: 0.4 }); K.drive(1.3); }],
  crash: [1.5, (K) => { metal(K, 1.4, 0.24); K.noise({ d: 1.5, ty: 'hp', f: 4500, g: 1, k: 3, a: 0.001 }).noise({ d: 0.3, ty: 'bp', f: 2500, q: 0.7, g: 0.5, k: 3 }); K.filt('hp', 2500, 0.7).filt('lp', 13500); }],
  impact: [1.6, (K) => { K.tone({ d: 1.5, f: 70, f1: 28, tf: 0.2, g: 1.3, a: 0.002 }).noise({ d: 1.2, ty: 'lp', f: 900, f1: 60, g: 1 }).noise({ d: 0.04, ty: 'lp', f: 3000, g: 0.6 }); K.drive(2); }],
  // taiko: a deep skin with a stick slap; shime: the small high drum; ka: the stick on the rim
  taiko: [0.9, (K) => {
    K.tone({ d: 0.85, f: 128, f1: 77, tf: 0.043, g: 0.84, a: 0.001 })
      .modes({ d: 0.73, f: 77, g: 0.47, list: [[1.59, 1, 0.61], [2.14, 0.78, 0.46], [2.65, 0.58, 0.33], [3.16, 0.45, 0.26], [3.65, 0.32, 0.21]] })
      .noise({ d: 0.036, ty: 'bp', f: 2400, f1: 900, q: 0.9, g: 0.92, a: 0.0005 })
      .noise({ d: 0.21, ty: 'lp', f: 720, f1: 150, g: 0.74 })
      // A quieter companion drum, slightly behind the principal strike.
      .tone({ t: 0.016, d: 0.6, f: 151, f1: 96, tf: 0.036, g: 0.27, a: 0.002 })
      .noise({ t: 0.015, d: 0.071, ty: 'bp', f: 1350, q: 1.3, g: 0.36 }).drive(1.5);
  }],
  shime: [0.26, (K) => { K.tone({ d: 0.2, f: 420, f1: 330, tf: 0.02, g: 0.9, a: 0.0006 }).modes({ d: 0.22, f: 330, g: 0.4, list: [[1.59, 1, 0.14], [2.14, 0.8, 0.1], [2.92, 0.5, 0.08]] }).noise({ d: 0.03, ty: 'bp', f: 3200, q: 0.9, g: 0.9, a: 0.0005 }); K.drive(1.3); }],
  ka: [0.09, (K) => { K.modes({ d: 0.08, f: 1050, g: 0.8, list: [[1, 1, 0.05], [1.78, 0.7, 0.04], [2.9, 0.4, 0.03]] }).noise({ d: 0.01, ty: 'hp', f: 3000, g: 0.6, a: 0.0004 }); }],
  anvil: [0.5, (K) => { K.modes({ d: 0.5, f: 437, g: 0.6, tw: 0.006, list: [[1, 1, 0.35], [2.71, 0.8, 0.3], [5.13, 0.7, 0.24], [8.17, 0.5, 0.18], [11.3, 0.3, 0.12]] }).noise({ d: 0.02, ty: 'hp', f: 2500, g: 0.7, a: 0.0004 }).tone({ d: 0.1, f: 180, f1: 80, tf: 0.02, g: 0.5 }); K.drive(1.4); }],
  rim: [0.06, (K) => { K.modes({ d: 0.06, f: 1700, g: 0.8, list: [[1, 1, 0.035], [1.52, 0.6, 0.03], [2.4, 0.4, 0.02]] }).noise({ d: 0.006, ty: 'hp', f: 4000, g: 0.5, a: 0.0004 }); }],
  // wind chime (fūrin) and a steel groan for the ambience
  chime: [1.2, (K) => { K.modes({ d: 1.2, f: 2640, g: 0.5, tw: 0.002, list: [[1, 1, 1.1], [2.76, 0.5, 0.6], [5.4, 0.25, 0.3]] }).noise({ d: 0.004, ty: 'hp', f: 6000, k: 1, g: 0.2, a: 0.0004 }); }],
  groan: [1.8, (K) => { K.tone({ d: 1.8, f: 92, f1: 61, w: 2, a: 0.5, g: 0.5, am: 7, am1: 3, ad: 0.6 }).tone({ d: 1.8, f: 139, f1: 96, w: 2, a: 0.6, g: 0.3, am: 5, ad: 0.5 }).modes({ t: 0.3, d: 1.5, f: 311, g: 0.1, list: [[1, 1, 0.9], [2.31, 0.6, 0.7], [3.9, 0.3, 0.5]] }); K.filt('bp', 420, 1.2, 0.8).filt('lp', 2400); }],
};
export const KOTO = [50, 62, 74, 86], SUP = [45, 57, 69];
// low, dull samples are kept at half the sample rate
export const kitRate = (name, sr) => ((name === 'impact' || name === 'taiko' || name === 'kick2' || name === 'groan' || name === 'tom') && sr >= 44100 ? sr / 2 : sr);
export const KIT_NAMES = Object.keys(D).concat(['rev', 'koto50', 'koto62', 'koto74', 'koto86', 'sup57']);
function koto(sr, m) {
  const f = mtof(m), x = (m - 50) / 36, d = 1.9 - x * 1.0, K = new Kit(sr, d, m);
  // The KS damping tap reads half a damping coefficient ahead of the delay.
  // Compensate both that advance and Kit.ks's internal length adjustment.
  const damp = 0.8 - x * 0.45, tuned = sr / (sr / f + damp);
  K.ks({ d, f: tuned, br: 0.83 - x * 0.17, s: damp, t6: 2.6 - x * 1.5, pk: 0.155, g: 0.66 })
    // Fast bridge click, sympathetic string and the shorter decay of the upper partials.
    .modes({ d, f, g: 0.27, list: [[1, 1, d * 1.19], [2.0006, 0.64, d * 0.74], [3.003, 0.47, d * 0.46], [5.012, 0.26, d * 0.24]] })
    .modes({ t: 0.002, d: 0.15, f: 199, g: 0.145, list: [[1, 1, 0.125], [1.85, 0.67, 0.084], [3.25, 0.46, 0.06]] })
    .noise({ d: 0.018, ty: 'bp', f: 1800 + 1500 * x, q: 1, g: 0.21, a: 0.0005 })
    .filt('lp', 7400 + 1700 * x);
  return K.fin(0.9);
}
// seven detuned saws in a 2 s loop (every saw completes a whole number of cycles, so the loop is seamless)
function superTable(sr, m) {
  const T = 2, n = Math.round(T * sr), o = new Float32Array(n), r = rng(m * 31), base = mtof(m);
  [-0.0135, -0.0082, -0.0036, 0, 0.0041, 0.0087, 0.0129].forEach((d, j) => {
    const dt = Math.round(base * (1 + d) * T) / T / sr, g = j === 3 ? 1 : 0.78; let p = r();
    for (let i = 0; i < n; i++) { p += dt; if (p >= 1) p -= 1; const b = p < dt ? (p / dt) * (2 - p / dt) - 1 : p > 1 - dt ? ((p - 1) / dt) * ((p - 1) / dt + 2) + 1 : 0; o[i] += (2 * p - 1 - b) * g; }
  });
  const c = 1 - Math.exp(-2 * Math.PI * 9000 / sr); let y = 0, mx = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { y += (o[i] - y) * c; if (pass) { o[i] = y; if (Math.abs(y) > mx) mx = Math.abs(y); } }
  for (let i = 0; i < n; i++) o[i] *= 0.6 / mx;
  return o;
}
export function renderKit(name, sr) {
  if (D[name]) { const K = new Kit(sr, D[name][0], name.length * 53 + name.charCodeAt(1)); D[name][1](K); return K.fin(0.9); }
  if (name === 'rev') { const x = renderKit('crash', sr).slice(); x.reverse(); const n = Math.min(x.length, Math.round(0.02 * sr)); for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; return x; }
  if (name.startsWith('koto')) return koto(sr, +name.slice(4));
  if (name.startsWith('sup')) return superTable(sr, +name.slice(3));
  return null;
}

// ------------------------------------------------------------------ live voices
const curves = {};
export function driveCurve(amt) {
  if (!curves[amt]) { const n = 1025, c = new Float32Array(n), k = 1 / Math.tanh(amt); for (let i = 0; i < n; i++) c[i] = Math.tanh((i / (n - 1) * 2 - 1) * amt) * k; curves[amt] = c; }
  return curves[amt];
}
// Harmonic amplitudes of the solo voices. Context-local tables are built once and
// band-limited by the oscillator, so ornaments need no extra oscillators per note.
const partials = {
  silk: [0, 1, -0.49, 0.31, -0.11, 0.19, -0.09, 0.043, -0.068, 0.025, -0.01],
  bow: [0, 1, -0.63, 0.36, -0.29, 0.133, -0.08, 0.16, -0.12, 0.092, -0.045, 0.033, -0.042, 0.025, -0.024, 0.014, -0.008],
  reed: [0, 1, 0.18, -0.127, 0.08, -0.04, 0.013],
  glassPulse: [0, 1, -0.14, 0.35, 0.07, 0.11, -0.075, 0.057, 0.022, 0.021],
};
const waves = new WeakMap();
function setWave(c, osc, type) {
  const h = partials[type];
  if (!h) { osc.type = type; return; }
  if (!c.createPeriodicWave || !osc.setPeriodicWave) { osc.type = type === 'reed' ? 'triangle' : 'sawtooth'; return; }
  if (!waves.has(c)) waves.set(c, {});
  const cache = waves.get(c);
  if (!cache[type]) cache[type] = c.createPeriodicWave(new Float32Array(h.length), new Float32Array(h));
  osc.setPeriodicWave(cache[type]);
}
// o: [type, semitones, cents, gain]; cut/q/env(octaves)/dec: filter; a d s r: amplitude; gl: glide; vib: [Hz, cents, delay];
// fm: [ratio, index, sustained index, decay]; nz: breath noise; scoop: cents below at the start of a note; kt: key tracking
export const PATCH = {
  // An octave of stopped pipes crossing a very soft reed. Keep the attack
  // rounded so that the warning glint can cut across a sustained phrase.
  diapason: { o: [['silk', 0, -3, .49], ['triangle', 0, 3, .25], ['reed', 12, 2, .14], ['sine', -12, 0, .22]], cut: 1420, q: .72, env: .45, dec: .24, a: .052, d: .29, s: .81, r: .18, gl: .011, kt: .22, swell: .11 },
  reese: { o: [['sawtooth', 0, -8, 0.38], ['sawtooth', 0, 8, 0.38], ['sine', 0, 0, 0.48]], cut: 345, q: 1.1, env: 1.9, dec: 0.17, a: 0.004, d: 0.18, s: 0.76, r: 0.047, drive: 1.79, kt: 0.2 },
  sawbass: { o: [['sawtooth', 0, 0, 0.59], ['triangle', -12, 0, 0.33], ['sine', 0, 0, 0.21]], cut: 245, q: 2.6, env: 2.75, dec: 0.125, a: 0.003, d: 0.155, s: 0.55, r: 0.038, kt: 0.2 },
  fmbass: { o: [['sine', 0, 0, 0.9], ['sine', -12, 0, 0.14]], fm: [1, 3.8, 0.8, 0.16], cut: 2600, q: 0.7, env: 0, dec: 0.1, a: 0.003, d: 0.2, s: 0.7, r: 0.05, drive: 1.6, kt: 0 },
  sub: { o: [['sine', 0, 0, 0.6], ['triangle', 12, 0, 0.25]], cut: 500, q: 0.7, env: 0, dec: 0.1, a: 0.02, d: 0.4, s: 0.9, r: 0.2, kt: 0 },
  pulse: { o: [['square', 0, -6, 0.45], ['square', 0, 6, 0.45], ['sine', -12, 0, 0.4]], cut: 420, q: 3, env: 2.4, dec: 0.1, a: 0.002, d: 0.09, s: 0.3, r: 0.03, drive: 1.5, kt: 0.2 },
  pluck: { o: [['sawtooth', 0, -6, 0.5], ['square', 0, 6, 0.3]], cut: 800, q: 2.5, env: 3, dec: 0.12, a: 0.002, d: 0.16, s: 0.12, r: 0.1 },
  chip: { o: [['square', 0, 0, 0.5], ['square', 12, 5, 0.15]], cut: 4200, q: 0.7, env: 0.6, dec: 0.08, a: 0.002, d: 0.1, s: 0.25, r: 0.05 },
  lead: { o: [['silk', 0, 0, 0.5], ['bow', 0, -5, 0.23], ['glassPulse', 0, 5, 0.19]], cut: 2230, q: 0.86, env: 0.92, dec: 0.17, a: 0.016, d: 0.23, s: 0.81, r: 0.095, gl: 0.016, vib: [5.55, 19, 0.14], scoop: -22, kt: 0.31, swell: 0.115 },
  idol: { o: [['glassPulse', 0, 0, 0.47], ['sawtooth', 0, -5, 0.29], ['silk', 12, 4, 0.135]], cut: 2910, q: 0.95, env: 0.8, dec: 0.18, a: 0.006, d: 0.2, s: 0.78, r: 0.08, gl: 0.011, vib: [6.2, 15, 0.12], kt: 0.26 },
  shaku: { o: [['reed', 0, 0, 0.62], ['sine', 12, 3, 0.11]], cut: 2180, q: 0.8, env: 0.76, dec: 0.23, a: 0.043, d: 0.25, s: 0.8, r: 0.13, gl: 0.026, vib: [4.6, 26, 0.21], nz: 0.46, scoop: -59, swell: 0.13 },
  strings: { o: [['bow', 0, 0, 0.42], ['sawtooth', 0, 8, 0.29], ['silk', 0, -8, 0.28]], cut: 1850, q: 0.88, env: 0.85, dec: 0.24, a: 0.068, d: 0.31, s: 0.78, r: 0.19, gl: 0.021, vib: [5.2, 16, 0.19], scoop: -16, swell: 0.17, nz: 0.19, bowed: true },
  whistle: { o: [['sine', 0, 0, 0.8], ['triangle', 12, 0, 0.1]], cut: 5000, q: 0.7, env: 0, dec: 0.2, a: 0.03, d: 0.3, s: 0.85, r: 0.2, gl: 0.04, vib: [5, 18, 0.2], nz: 0.12 },
};
export class Mono {
  constructor(A, P, out) {
    const c = A.ctx; this.P = P;
    this.f = c.createBiquadFilter(); this.f.type = 'lowpass'; this.f.Q.value = P.q || 0.7; this.f.frequency.value = P.cut;
    this.amp = c.createGain(); this.amp.gain.value = 0;
    let last = this.f;
    if (P.drive) { const ws = c.createWaveShaper(); ws.curve = driveCurve(P.drive); last.connect(ws); last = ws; }
    last.connect(this.amp); this.amp.connect(out);
    this.oscs = []; this.base = []; this.end = 0; this.all = [];
    for (const [ty, st, ct, g] of P.o) { const o = c.createOscillator(), og = c.createGain(); setWave(c, o, ty); o.detune.value = st * 100 + ct; og.gain.value = g; o.connect(og); og.connect(this.f); o.start(); this.oscs.push(o); this.base.push(st * 100 + ct); this.all.push(o); }
    if (P.vib) { const l = c.createOscillator(); l.frequency.value = P.vib[0]; this.vg = c.createGain(); this.vg.gain.value = 0; l.connect(this.vg); for (const o of this.oscs) this.vg.connect(o.detune); l.start(); this.all.push(l); }
    if (P.fm) { this.mod = c.createOscillator(); this.mg = c.createGain(); this.mg.gain.value = 0; this.mod.connect(this.mg); this.mg.connect(this.oscs[0].frequency); this.mod.start(); this.all.push(this.mod); }
    if (P.nz) { const s = c.createBufferSource(); s.buffer = A.noiseBuf; s.loop = true; this.nf = c.createBiquadFilter(); this.nf.type = 'bandpass'; this.nf.Q.value = 2.2; this.ng = c.createGain(); this.ng.gain.value = 0; s.connect(this.nf); this.nf.connect(this.ng); this.ng.connect(this.amp); s.start(); this.all.push(s); }
  }
  // slide: glide from the previous note if it is still sounding; hold: no release (the next note is tied to this one)
  note(t, m, dur, vel = 1, slide = false, hold = false) {
    const P = this.P, f = mtof(m), lap = slide && this.end > 0 && t < this.end + 0.03;
    // Short bow strokes speak immediately. Reserve the scoop, swell and vibrato
    // for notes long enough to sustain them, including tied phrases.
    const short = P.bowed && dur < 0.22 && !hold;
    const gl = Math.min(P.gl || 0.02, dur * 0.105);
    for (const o of this.oscs) {
      if (lap) o.frequency.setTargetAtTime(f, t, gl);
      else if (P.scoop && (dur > 0.135 || hold)) {
        o.frequency.setValueAtTime(f * Math.pow(2, P.scoop / 1200), t);
        o.frequency.setTargetAtTime(f, t, gl);
      } else o.frequency.setValueAtTime(f, t);
    }
    const cut = Math.min(12000, P.cut * Math.pow(f / 261.6, P.kt === undefined ? 0.4 : P.kt));
    const F = this.f.frequency, g = this.amp.gain;
    if (P.env && !lap) {
      const accent = P.env * (0.32 + 0.68 * vel) + (short ? 0.38 : 0);
      F.setTargetAtTime(Math.min(16000, cut * Math.pow(2, accent)), t, 0.002);
      F.setTargetAtTime(cut, t + Math.min(0.01, dur * 0.2), short ? 0.026 : P.dec / 3);
    } else F.setTargetAtTime(cut, t, 0.01);
    // Clamp all secondary automation to the sounding note. A late sustain event
    // otherwise re-opens the gain after release on sixteenths and grace notes.
    const attack = Math.min(short ? 0.011 : P.a, dur * 0.29);
    if (lap) g.setTargetAtTime(vel * P.s, t, 0.015);
    else {
      g.setTargetAtTime(vel, t, attack / 3 + 0.0007);
      g.setTargetAtTime(vel * (short ? 0.48 : P.s), t + Math.min(attack + 0.004, dur * 0.45), short ? 0.035 : P.d / 3);
    }
    if (P.swell && dur > 0.37) {
      g.setTargetAtTime(vel * (P.s + P.swell), t + dur * 0.34, dur * 0.115);
      if (!hold) g.setTargetAtTime(vel * P.s * 0.83, t + dur * 0.84, dur * 0.088);
    }
    if (!hold) g.setTargetAtTime(0, t + dur, (short ? 0.047 : P.r) / 3);
    if (this.vg) {
      if (!lap) this.vg.gain.setTargetAtTime(0, t, 0.008);
      if (dur > P.vib[2]) this.vg.gain.setTargetAtTime(P.vib[1], t + P.vib[2], 0.085);
    }
    if (this.mg) { const fm = P.fm, d = f * fm[0]; this.mod.frequency.setValueAtTime(d, t); this.mg.gain.setTargetAtTime(d * fm[1] * (0.4 + 0.6 * vel), t, 0.002); this.mg.gain.setTargetAtTime(d * fm[2], t + Math.min(0.008, dur * 0.3), fm[3] / 3); }
    if (this.ng) {
      const air = P.bowed ? 1640 + 1.5 * f : 2.45 * f;
      this.nf.frequency.setValueAtTime(Math.min(9000, air), t);
      if (!lap) {
        this.ng.gain.setTargetAtTime(P.nz * vel, t, 0.004);
        this.ng.gain.setTargetAtTime(P.nz * vel * (P.bowed ? 0.11 : 0.3), t + Math.min(dur * 0.28, P.bowed ? 0.016 : 0.05), P.bowed ? 0.018 : 0.05);
      }
    }
    this.end = t + dur;
  }
  bend(cents, t, tc) { this.oscs.forEach((o, i) => o.detune.setTargetAtTime(this.base[i] + cents, t, tc)); }
  stop(t) { for (const o of this.all) { try { o.stop(t); } catch (e) { /* already stopped */ } } }
}
// a chord from the supersaw wavetables: two sources per note (left / right, different places in the loop) -> filter -> envelope
export function padChord(A, t, notes, dur, P, out, vel = 1) {
  const c = A.ctx, mg = c.createChannelMerger(2), f = c.createBiquadFilter(), g = c.createGain(), end = t + dur + P.r + 0.05, srcs = [];
  for (const n of notes) {
    const b = A.table(n);
    for (let ch = 0; ch < 2; ch++) { const s = c.createBufferSource(); s.buffer = b.buf; s.loop = true; s.playbackRate.value = mtof(n) / b.f * (ch ? 1.0012 : 0.9988); s.connect(mg, 0, ch); s.start(t, Math.random() * 1.8); s.stop(end); srcs.push(s); }
  }
  f.type = 'lowpass'; f.Q.value = P.q || 0.7;
  f.frequency.setValueAtTime(P.cut * (P.open || 0.55), t); f.frequency.linearRampToValueAtTime(P.cut, t + Math.min(dur * 0.6, P.sweep || 1.5)); f.frequency.linearRampToValueAtTime(P.cut * 0.7, end);
  const lv = vel * P.g / Math.sqrt(notes.length);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lv, t + Math.min(P.a, dur * 0.5)); g.gain.setValueAtTime(lv, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + P.r);
  mg.connect(f); f.connect(g); g.connect(out);
  if (A.lfoG) A.lfoG.connect(f.detune);
  srcs[0].onended = () => { try { if (A.lfoG) A.lfoG.disconnect(f.detune); g.disconnect(); } catch (e) { /* context gone */ } };
  A.nodes += srcs.length + 3;
  return srcs;
}
// two-operator FM voices. ratio, idx (index), sus (share of it that stays), idec (index decay), dec (body decay), rel
export const FM = {
  ep: { ratio: 1, idx: 1.5, sus: 0.12, idec: 0.35, dec: 2.2, rel: 0.12, g: 0.5 },
  bell: { ratio: 3.5, idx: 1.7, sus: 0.1, idec: 0.8, dec: 2.0, rel: 0.4, g: 0.4 },
  glass: { ratio: 2, idx: 1.3, sus: 0.05, idec: 0.2, dec: 0.7, rel: 0.2, g: 0.4 },
  temple: { ratio: 1.41, idx: 2.6, sus: 0.3, idec: 2.5, dec: 5, rel: 1, g: 0.5 },
};
export function fmNote(A, t, m, dur, vel, P, out) {
  const c = A.ctx, f = mtof(m), car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain(), d = f * P.ratio;
  car.frequency.value = f; mod.frequency.value = d;
  mg.gain.setValueAtTime(d * P.idx * (0.5 + 0.5 * vel), t); mg.gain.setTargetAtTime(d * P.idx * P.sus, t, P.idec / 3);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * P.g, t + 0.004); g.gain.setTargetAtTime(0, t + 0.006, P.dec / 3); g.gain.setTargetAtTime(0, t + dur, P.rel / 3);
  mod.connect(mg); mg.connect(car.frequency); car.connect(g); g.connect(out);
  const end = t + Math.min(dur + P.rel * 2.5, P.dec * 2.3) + 0.05;
  car.start(t); mod.start(t); car.stop(end); mod.stop(end);
  car.onended = () => { try { g.disconnect(); } catch (e) { /* context gone */ } };
  A.nodes += 4;
}
// plucked string from the koto samples. style 1 = shamisen: quick decay and a plectrum snap
export function kotoNote(A, t, m, dur, vel, out, style = 0) {
  let b = KOTO[0]; for (const k of KOTO) if (Math.abs(k - m) < Math.abs(b - m)) b = k;
  const c = A.ctx, s = c.createBufferSource(), g = c.createGain();
  s.buffer = A.kit('koto' + b); s.playbackRate.value = Math.pow(2, (m - b) / 12); g.gain.setValueAtTime(vel, t);
  if (style) { g.gain.setTargetAtTime(0, t + 0.03, 0.11); A.hit('ka', t, vel * 0.25, 0.8, out); } else g.gain.setTargetAtTime(0, t + dur + 0.2, 0.12);
  s.connect(g); g.connect(out); s.start(t); s.onended = () => { try { g.disconnect(); } catch (e) { /* context gone */ } };
  A.nodes += 2;
}
