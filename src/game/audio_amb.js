// Ambience: a quiet bed per stage (looping textures through slowly wandering filters) and rare one-shots, under the music.
import { Kit } from './audio_dsp.js';
import { fmNote, FM } from './audio_inst.js';

// loop textures rendered once: rain on asphalt (hiss + many small drops), Akihabara's wall of bleeps and voices
function tex(name, sr) {
  const K = new Kit(sr, name === 'rain' ? 3.0 : 3.6, name.length * 7), r = K.r;
  if (name === 'rain') {
    K.noise({ d: 3.0, ty: 'bp', f: 5200, q: 0.5, a: 0.0002, k: 1, h: 1, g: 0.2 });
    for (let i = 0; i < 420; i++) K.noise({ t: r() * 2.95, d: 0.004 + r() * 0.012, ty: 'bp', f: 1800 + r() * 5000, q: 3, g: 0.2 + r() * r() * 1.3, a: 0.0005 });
  } else {
    const pent = [0, 2, 4, 7, 9];
    for (let i = 0; i < 110; i++) {
      const t = r() * 3.5, f = 523.25 * Math.pow(2, (pent[Math.floor(r() * 5)] + 12 * Math.floor(r() * 3)) / 12);
      if (r() < 0.25) K.tone({ t, d: 0.05 + r() * 0.1, f: f * 2, f1: f * (r() < 0.5 ? 0.5 : 3), g: 0.25, a: 0.003 });
      else K.tone({ t, d: 0.035 + r() * 0.08, f, w: r() < 0.6 ? 3 : 1, g: 0.12 + r() * 0.3, a: 0.002, k: 1, h: 0.6 });
    }
    K.noise({ d: 3.6, ty: 'bp', f: 700, q: 1.2, g: 0.35, a: 0.01, k: 1, h: 1, am: 3.7, ad: 0.7 }).noise({ d: 3.6, ty: 'bp', f: 1500, q: 1.5, g: 0.2, a: 0.01, k: 1, h: 1, am: 5.3, ad: 0.8 });
    K.filt('lp', 5000);
  }
  return K.loop(0.3, 0.5);
}
// bed layers: [texture ('noise' | 'rain' | 'chat' | '~Hz' = sawtooth), rate, filter, Hz, Q, gain, pan, wander Hz, wander cents]
const BEDS = {
  // The sea's low tide stays under the choir. No street beds or crossing sirens.
  sea: [['noise', .65, 'lowpass', 124, .71, .29, 0, .045, 410],
        ['noise', .82, 'bandpass', 715, 1.25, .064, -.51, .059, 780],
        ['noise', .91, 'bandpass', 978, 1.15, .053, .51, .074, 810]],
  shibuya: [['rain', 1, 'highpass', 900, 0.5, 0.5, -0.6], ['rain', 0.83, 'highpass', 1400, 0.5, 0.42, 0.6], ['noise', 1, 'lowpass', 150, 0.7, 0.9, 0, 0.07, 500], ['noise', 0.6, 'bandpass', 420, 0.6, 0.1, 0, 0.05, 700]],
  akiba: [['chat', 1, 'highpass', 500, 0.5, 0.4, -0.5], ['chat', 0.76, 'highpass', 300, 0.5, 0.34, 0.5], ['noise', 1, 'lowpass', 180, 0.7, 0.5, 0], ['~120', 1, 'bandpass', 2400, 5, 0.012, 0.3, 7.3, 300]],
  asakusa: [['noise', 0.7, 'bandpass', 520, 0.9, 0.3, -0.3, 0.09, 900], ['noise', 1, 'bandpass', 1500, 0.7, 0.07, 0.4, 0.13, 700], ['noise', 1, 'lowpass', 130, 0.7, 0.4, 0]],
  tower: [['noise', 0.8, 'bandpass', 420, 2.5, 0.45, -0.2, 0.08, 1100], ['noise', 1, 'bandpass', 1900, 9, 0.05, 0.5, 0.21, 500], ['noise', 0.5, 'lowpass', 110, 0.7, 0.8, 0, 0.05, 400]],
  lift: [['noise', 1, 'bandpass', 3800, 1.5, 0.12, -0.4, 0.11, 900], ['noise', 0.9, 'highpass', 5200, 0.6, 0.06, 0.4], ['noise', 0.5, 'lowpass', 120, 0.7, 0.6, 0, 0.06, 300]],
};
// one-shots: [kind, shortest gap, longest gap] in seconds
const ONES = {
  sea: [],
  shibuya: [['train', 40, 75], ['siren', 60, 120], ['thunder', 35, 80]], akiba: [['jingle', 9, 20], ['siren', 80, 150]],
  asakusa: [['chime', 3, 8], ['taiko', 14, 26], ['bell', 45, 80]], tower: [['groan', 9, 20], ['gust', 10, 22]], lift: [['gust', 7, 15], ['groan', 22, 40]],
};

export class Ambience {
  constructor(A) {
    const c = A.ctx; this.A = A; this.id = null; this.bed = null; this.k = 1; this.alt = -1; this.texs = {}; this.next = [];
    this.dry = c.createGain(); this.dry.connect(A.ambBus); this.wet = c.createGain(); this.wet.gain.value = 0.5; this.wet.connect(A.ambHall); this.dry.connect(this.wet);
  }
  _tex(n) { if (n === 'noise') return this.A.noiseBuf; if (!this.texs[n]) { const sr = this.A.ctx.sampleRate * (n === 'chat' ? 0.5 : 1); this.texs[n] = this.A._buf(tex(n, sr), sr); } return this.texs[n]; }
  _build(id, t) {
    const c = this.A.ctx, g = c.createGain(), srcs = [], parts = []; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 2.5); g.connect(this.dry);
    for (const [tx, rate, ty, hz, q, gain, pan, lr, lc] of BEDS[id]) {
      let s; if (tx[0] === '~') { s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.value = +tx.slice(1); } else { s = c.createBufferSource(); s.buffer = this._tex(tx); s.loop = true; s.playbackRate.value = rate; }
      const f = c.createBiquadFilter(), v = c.createGain(); f.type = ty; f.frequency.value = hz; f.Q.value = q; v.gain.value = gain; s.connect(f); f.connect(v);
      if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; v.connect(p); p.connect(g); } else v.connect(g);
      if (lr) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = lr; lg.gain.value = lc; l.connect(lg); lg.connect(f.detune); l.start(t); srcs.push(l); }
      if (tx[0] === '~') s.start(t); else s.start(t, Math.random() * 1.5);
      srcs.push(s); parts.push({ f, v, hz, gain });
    }
    return { g, srcs, parts };
  }
  // id: which stage's bed; alt: the lift's altitude 0..1; k: level (raised a little when the music is ducked)
  set(id, alt, t, k) {
    if (!BEDS[id]) id = 'shibuya';
    if (id !== this.id) {
      // a texture this bed needs is rendered off the frame first; the bed starts on a later call
      const need = BEDS[id].map((l) => l[0]).find((n) => n !== 'noise' && n[0] !== '~' && !this.texs[n]);
      if (need && !this.A.off) { if (!this.busy) { this.busy = 1; setTimeout(() => { try { this._tex(need); } catch (e) { /* stays silent */ } this.busy = 0; }, 0); } return; }
      const old = this.bed; if (old) { old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, 0.7); for (const s of old.srcs) s.stop(t + 4); if (!this.A.off) setTimeout(() => { try { old.g.disconnect(); } catch (e) { /* gone */ } }, 5000); }
      this.id = id; this.bed = this._build(id, t); this.alt = -1;
      this.next = ONES[id].map(([, a, b]) => t + a * 0.4 + Math.random() * b * 0.5);
    }
    if (Math.abs(k - this.k) > 0.02) { this.k = k; this.dry.gain.setTargetAtTime(k, t, 0.5); }
    if (id === 'lift' && Math.abs(alt - this.alt) > 0.02) {       // higher: the wind thins and brightens, the machinery falls away
      this.alt = alt; const p = this.bed.parts;
      p[0].f.frequency.setTargetAtTime(2600 + 3000 * alt, t, 1); p[0].v.gain.setTargetAtTime(0.16 - 0.07 * alt, t, 1); p[1].v.gain.setTargetAtTime(0.03 + 0.06 * alt, t, 1); p[2].v.gain.setTargetAtTime(0.7 * (1 - alt * 0.85), t, 1);
    }
  }
  tick(t) {
    const L = ONES[this.id]; if (!L) return;
    for (let i = 0; i < L.length; i++) if (t >= this.next[i]) { this.next[i] = t + L[i][1] + Math.random() * (L[i][2] - L[i][1]); try { this._one(L[i][0], t + 0.05); } catch (e) { /* never matters */ } }
  }
  // a noise band with its own level curve [[time, gain], ...] and optional pan sweep / filter sweep
  _band(t, ty, hz, q, env, pan0, pan1, hz1) {
    const A = this.A, c = A.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), end = t + env[env.length - 1][0];
    s.buffer = A.noiseBuf; s.loop = true; f.type = ty; f.Q.value = q; f.frequency.setValueAtTime(hz, t); if (hz1) f.frequency.exponentialRampToValueAtTime(hz1, end);
    g.gain.setValueAtTime(0, t); for (const [dt, v] of env) g.gain.linearRampToValueAtTime(v, t + dt);
    s.connect(f); f.connect(g); let last = g;
    if (pan0 !== undefined && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.setValueAtTime(pan0, t); p.pan.linearRampToValueAtTime(pan1, end); g.connect(p); last = p; }
    last.connect(this.dry); s.start(t, Math.random()); s.stop(end + 0.1); s.onended = () => { try { last.disconnect(); } catch (e) { /* gone */ } };
    return g;
  }
  _one(kind, t) {
    const A = this.A, c = A.ctx, R = Math.random, side = R() < 0.5 ? -1 : 1;
    if (kind === 'train') {                                        // a train on the viaduct: a low band rolling across with wheel clatter
      const g = this._band(t, 'bandpass', 300, 0.8, [[2.5, 0.5], [4, 0.45], [7, 0]], -0.8 * side, 0.8 * side), l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = 8.5; lg.gain.value = 0.2; l.connect(lg); lg.connect(g.gain); l.start(t); l.stop(t + 7.2);
      this._band(t + 1, 'bandpass', 2100, 3, [[2, 0.05], [3.5, 0.04], [5.5, 0]], -0.6 * side, 0.7 * side);
    } else if (kind === 'siren') {                                 // far away, two streets over
      const o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'triangle'; o.frequency.value = 760; l.frequency.value = 0.42; lg.gain.value = 170; l.connect(lg); lg.connect(o.frequency); f.type = 'lowpass'; f.frequency.value = 1300;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 2); g.gain.linearRampToValueAtTime(0.03, t + 5); g.gain.linearRampToValueAtTime(0, t + 8);
      o.connect(f); f.connect(g); g.connect(this.wet); o.start(t); l.start(t); o.stop(t + 8.1); l.stop(t + 8.1); o.onended = () => { try { g.disconnect(); } catch (e) { /* gone */ } };
    } else if (kind === 'thunder') {
      this._band(t, 'lowpass', 420, 0.7, [[0.06, 0.9], [0.5, 0.35], [0.9, 0.55], [2.2, 0.2], [4.2, 0]], undefined, undefined, 70);
    } else if (kind === 'gust') {
      this._band(t, 'bandpass', 320, 2.2, [[1.6, 0.4], [2.6, 0.25], [4.5, 0]], -0.5 * side, 0.5 * side, 760);
    } else if (kind === 'chime') {                                 // wind chimes: two or three strokes close together
      const n = 1 + Math.floor(R() * 3), base = 0.8 + R() * 0.5;
      for (let i = 0; i < n; i++) A.hit('chime', t + i * (0.12 + R() * 0.25), 0.1 + R() * 0.12, base * [1, 1.122, 1.335, 1.498][Math.floor(R() * 4)], this.dry);
    } else if (kind === 'taiko') {                                 // a festival drum somewhere behind the roofs
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; f.connect(this.wet); f.connect(this.dry);
      [0, 0.55, 0.82, 1.1, 1.65, 2.2].forEach((dt, i) => A.hit(i === 2 || i === 4 ? 'shime' : 'taiko', t + dt, i % 3 === 0 ? 0.22 : 0.13, 0.9, f));
      if (!A.off) setTimeout(() => { try { f.disconnect(); } catch (e) { /* gone */ } }, 6000);
    } else if (kind === 'bell') fmNote(A, t, 40, 6, 0.3, FM.temple, this.wet);
    else if (kind === 'groan') A.hit('groan', t, 0.28 + R() * 0.2, 0.5 + R() * 0.5, this.wet);
    else if (kind === 'jingle') {                                  // a shop jingle from one of the screens
      const base = 72 + [0, 2, 4, 7][Math.floor(R() * 4)], pat = [[0, 4, 7, 12], [12, 7, 4, 7], [0, 7, 4, 12, 16]][Math.floor(R() * 3)];
      pat.forEach((m, i) => fmNote(A, t + i * 0.11, base + m, 0.2, 0.12, FM.glass, this.wet));
    }
  }
}
