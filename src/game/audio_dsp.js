// Pure-JS signal generators for pre-rendered one-shot buffers (sound effects, drum hits, plucked strings, wavetables).
// A Kit owns one mono Float32Array; every generator ADDS into it. Times are seconds, frequencies Hz.
const TAU = Math.PI * 2;
export const rng = (seed) => { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const blep = (p, dt) => p < dt ? (p /= dt, p + p - p * p - 1) : p > 1 - dt ? (p = (p - 1) / dt, p * p + p + p + 1) : 0;
const pw = (e, k) => k === 1 ? e : k === 2 ? e * e : k === 3 ? e * e * e : k === 4 ? (e *= e, e * e) : Math.pow(e, k);

export class Kit {
  // ch / st: which channel of a stereo sound this kit renders. r is the noise itself (its own in each channel); rs is the "score" of the sound —
  // which modes ring, when each spark flies, how the air wobbles — and is the same in both channels.
  constructor(sr, dur, seed = 1, ch = 0, st = false) {
    this.sr = sr; this.n = Math.max(16, Math.ceil(dur * sr)); this.o = new Float32Array(this.n); this.r = rng(seed * 7919 + 13 + ch * 7717);
    this.ch = ch; this.st = st; this.rs = rng(seed * 104729 + 71);
  }
  // this channel's share of something placed at p (-1 left .. 1 right); 1 when the sound is mono
  pg(p) { if (!this.st) return 1; const a = (Math.max(-1, Math.min(1, p)) + 1) * 0.7853981633974483; return (this.ch ? Math.sin(a) : Math.cos(a)) * 1.4142135623730951; }
  _span(t, d) { const i0 = Math.max(0, Math.round(t * this.sr)); return [i0, Math.max(0, Math.min(this.n - i0, Math.round(d * this.sr)))]; }
  // envelope: attack a (power ak), hold h (share of the rest spent at full level), then (1-x)^k down to zero
  _env(n, a, k, h, ak) {
    const na = Math.max(1, Math.min(n - 1, a * this.sr)), nd = Math.max(1, n - na);
    return (i) => { if (i < na) return pw(i / na, ak); const x = (i - na) / nd; return x < h ? 1 : pw(1 - (x - h) / (1 - h), k); };
  }
  // oscillator. w: 0 sine, 1 triangle, 2 saw, 3 square. f glides to f1 over d (or settles on f1 with time constant tf).
  // fm: FM index (falls with power fk), fr: modulator ratio. am..am1: tremolo rate (Hz), ad: its depth.
  tone({ t = 0, d, f, f1 = 0, tf = 0, w = 0, a = 0.002, k = 2, h = 0, ak = 1, g = 1, fm = 0, fr = 2, fk = 2, am = 0, am1 = 0, ad = 1 }) {
    const [i0, n] = this._span(t, d), o = this.o, sr = this.sr, env = this._env(n, a, k, h, ak);
    let p = 0, mp = 0, ap = 0, fq = f, df = f - f1;
    const rg = f1 && !tf ? Math.pow(f1 / f, 1 / n) : 1, c = tf ? Math.exp(-1 / (tf * sr)) : 1, top = sr * 0.45;
    for (let i = 0; i < n; i++) {
      if (tf) { df *= c; fq = f1 + df; } else fq *= rg;
      const dt = Math.min(fq, top) / sr; p += dt; if (p >= 1) p -= 1;
      let s;
      if (w === 0) { if (fm) { mp += dt * fr; if (mp >= 1) mp -= 1; s = Math.sin(TAU * p + fm * pw(1 - i / n, fk) * Math.sin(TAU * mp)); } else s = Math.sin(TAU * p); }
      else if (w === 1) s = 1 - 4 * Math.abs(p - 0.5);
      else if (w === 2) s = 2 * p - 1 - blep(p, dt);
      else { const q = p < 0.5 ? p + 0.5 : p - 0.5; s = (p < 0.5 ? 1 : -1) + blep(p, dt) - blep(q, dt); }
      let e = env(i) * g;
      if (am) { ap += (am + (am1 ? (am1 - am) * i / n : 0)) / sr; e *= 1 - ad * 0.5 * (1 - Math.cos(TAU * ap)); }
      o[i0 + i] += s * e;
    }
    return this;
  }
  // white noise through a state-variable filter (ty: 'lp' | 'bp' | 'hp') whose cutoff sweeps f -> f1
  noise({ t = 0, d, ty = 'bp', f = 1000, f1 = 0, q = 0.8, a = 0.002, k = 2, h = 0, ak = 1, g = 1, am = 0, am1 = 0, ad = 1 }) {
    const [i0, n] = this._span(t, d), o = this.o, sr = this.sr, r = this.r, env = this._env(n, a, k, h, ak);
    const kq = 1 / q, rg = f1 ? Math.pow(f1 / f, 16 / n) : 1, m = ty === 'lp' ? 0 : ty === 'bp' ? 1 : 2, bg = Math.sqrt(kq);
    let s1 = 0, s2 = 0, a1 = 0, a2 = 0, a3 = 0, fc = f, ap = 0;
    for (let i = 0; i < n; i++) {
      if ((i & 15) === 0) { const gg = Math.tan(Math.PI * Math.min(fc, sr * 0.45) / sr); a1 = 1 / (1 + gg * (gg + kq)); a2 = gg * a1; a3 = gg * a2; fc *= rg; }
      const x = r() * 2 - 1, v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
      let e = env(i) * g;
      if (am) { ap += (am + (am1 ? (am1 - am) * i / n : 0)) / sr; e *= 1 - ad * 0.5 * (1 - Math.cos(TAU * ap)); }
      o[i0 + i] += (m === 0 ? v2 : m === 1 ? v1 * bg : x - kq * v1 - v2) * e;
    }
    return this;
  }
  // struck-metal / bell partials: list of [ratio, amplitude, seconds to -60 dB]; tw adds a detuned twin (beating)
  // rp: random start phases (the partials do not all peak together, so the ring is louder for the same peak)
  // sync: each twin starts in phase with its partial, so the beating always opens at its loudest (the same ring every time it is struck)
  modes({ t = 0, d, f = 1, list, g = 1, tw = 0, rp = 0, sync = 0 }) {
    const [i0, n] = this._span(t, d), o = this.o, sr = this.sr; let ph0 = 0;
    for (const [ra, am, t60] of list) for (let j = 0; j < (tw ? 2 : 1); j++) {
      const fq = f * ra * (j ? 1 + tw : 1); if (fq > sr * 0.45) continue;
      const w = TAU * fq / sr, r = Math.exp(-6.908 / (t60 * sr)), c = 2 * r * Math.cos(w), r2 = r * r, ga = am * g * (j ? 0.6 : 1);
      const ph = sync && j ? ph0 : rp ? (this.st ? this.rs() : this.r()) * TAU : 0; ph0 = ph; let y1 = Math.sin(ph - w) / r, y2 = Math.sin(ph - 2 * w) / r2;   // r^n sin(wn + ph); ph = 0 starts from zero
      for (let i = 0; i < n; i++) { const y = c * y1 - r2 * y2; y2 = y1; y1 = y; o[i0 + i] += y * ga; }
    }
    return this;
  }
  // Karplus-Strong plucked string. br: brightness of the pluck 0..1, s: loop damping 0..1, dc: loop gain, pk: pick position
  // t6: seconds for the fundamental to fall 60 dB (sets the loop gain)
  ks({ t = 0, d, f, br = 0.6, s = 0.7, t6 = 2, pk = 0.2, g = 1 }) {
    const [i0, n] = this._span(t, d), o = this.o, sr = this.sr, r = this.r, dc = Math.exp(-6.908 / (f * t6));
    const L = sr / f - 0.5 * s, N = Math.max(2, Math.floor(L - 0.1)), fr = L - N, C = (1 - fr) / (1 + fr), buf = new Float32Array(N);
    let lp = 0, mean = 0;
    for (let i = 0; i < N; i++) { lp += (r() * 2 - 1 - lp) * (0.2 + br * 0.8); buf[i] = lp; }
    const pp = Math.max(1, Math.round(N * pk)); for (let i = N - 1; i >= pp; i--) buf[i] -= buf[i - pp] * 0.85;
    for (let i = 0; i < N; i++) mean += buf[i]; mean /= N; for (let i = 0; i < N; i++) buf[i] -= mean;
    let ix = 0, xi = 0, yo = 0; const fo = Math.min(n, Math.round(0.02 * sr));
    for (let i = 0; i < n; i++) {
      const y = buf[ix], nx = buf[ix + 1 < N ? ix + 1 : 0], v = dc * (y + s * 0.5 * (nx - y)), ap = C * v + xi - C * yo;
      xi = v; yo = ap; buf[ix] = ap; if (++ix >= N) ix = 0;
      o[i0 + i] += y * g * (i > n - fo ? (n - i) / fo : 1);
    }
    return this;
  }
  // ---- the blade's own generators
  // the speed of a swing over time (0..1): fastest at tp, at half speed `up` seconds before that and `dn` seconds after. Strokes can be overlaid (into).
  arc(d, tp, up, dn, into) {
    const n = Math.min(this.n, Math.round(d * this.sr)), s = into || new Float32Array(n);
    for (let i = 0; i < n && i < s.length; i++) { const x = i / this.sr - tp, w = x < 0 ? up : dn, v = Math.exp(-0.6931 * x * x / (w * w)); if (v > s[i]) s[i] = v; }
    return s;
  }
  // A blade through the air. Not a filter sweep: every part of the blade sheds vortices at a rate set by its own speed (f = St·u/d) and radiates
  // as u^3, so pitch and loudness rise and fall TOGETHER, steeply, and the fast tip sings over the slow root.
  // s: the swing's speed curve (arc); f: the tip's pitch at full speed; n sources from r0 (root) to 1 (tip); q: how pure the whistle is (a thin edge
  // sings, the flat of a blade only rushes); p: how steeply level follows speed; tj / fl: turbulence in pitch / level; wk: the broad band of wake noise around
  // wf that exists only at speed; pan: [from, to] across the field, following the blade's angle; wide: 0 a point .. 1 diffuse
  whoosh({ t = 0, s, f = 2400, n = 5, r0 = 0.4, p = 3, q = 5, g = 1, tj = 0.09, fl = 0.3, wk = 0, wf = 5000, pan = null, wide = 0.3 }) {
    const sr = this.sr, o = this.o, r = this.r, rs = this.rs, i0 = Math.max(0, Math.round(t * sr)), N = Math.min(s.length, this.n - i0);
    if (N <= 0) return this;
    let pgn = null;
    if (pan && this.st) { pgn = new Float32Array(N); let acc = 0, tot = 1e-9; for (let i = 0; i < N; i++) tot += s[i]; for (let i = 0; i < N; i++) { acc += s[i]; pgn[i] = this.pg(pan[0] + (pan[1] - pan[0]) * acc / tot); } }
    const cw = Math.sqrt(1 - wide), ow = Math.sqrt(wide), zc = 1 - Math.exp(-TAU * 24 * 8 / sr), za = Math.sqrt(3 * (2 - zc) / zc), top = sr * 0.45;
    for (let j = 0; j <= n; j++) {
      const wake = j === n; if (wake && !wk) break;
      const rho = wake ? 1 : r0 + (1 - r0) * Math.pow((j + 1) / n, 0.85), ga = wake ? g * wk : g * Math.pow(rho, p - 0.5);
      const kq = wake ? 1.25 : 1 / (q * (0.55 + 0.45 * rho)), bg = Math.sqrt(kq), pe = wake ? p + 1 : p;
      let s1 = 0, s2 = 0, a1 = 0, a2 = 0, a3 = 0, z = 0, z2 = 0, amp = 0, da = 0;
      let na = (rs() * 4294967296) | 0, nb = (r() * 4294967296) | 0;     // the air itself: two cheap noise streams (shared by both channels / this channel's own)
      const lowS = Math.pow(3e-5, 1 / pe); let ia = 0, ib = N; while (ia < ib && s[ia] < lowS) ia++; while (ib > ia && s[ib - 1] < lowS) ib--; ia &= ~7;   // only where it moves
      for (let i = ia; i < ib; i++) {
        if ((i & 7) === 0) {
          z += ((rs() * 2 - 1) * za - z) * zc; z2 += ((rs() * 2 - 1) * za - z2) * zc;
          const sp = s[i], fc = wake ? wf * (0.4 + 0.6 * sp) : f * rho * sp * (1 + tj * z), gg = Math.tan(Math.PI * Math.max(30, Math.min(top, fc)) / sr);
          a1 = 1 / (1 + gg * (gg + kq)); a2 = gg * a1; a3 = gg * a2;
          da = (ga * pw(s[Math.min(N - 1, i + 8)], pe) * Math.max(0, 1 + fl * z2) - amp) / 8;        // glide to the next block's level
        }
        amp += da;
        na = (Math.imul(na, 1664525) + 1013904223) | 0; nb = (Math.imul(nb, 22695477) + 1) | 0;
        const x = (cw * na + ow * nb) * 4.656612873e-10, v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
        o[i0 + i] += v1 * bg * amp * (pgn ? pgn[i] : 1);
      }
    }
    return this;
  }
  // The blade's light through the air. Her blade is not steel: it hums, and a stroke bends that hum the way a passing thing bends its note —
  // up and louder as it comes to speed, down and away after. A harmonic voice (n partials falling off as k^-tilt, a formant round fm) whose pitch
  // rides the stroke's speed curve s from f0 (at rest) to f1 (at full speed) and whose level follows s^p; tw: a twin a little sharp, so it beats.
  hum({ t = 0, s, f0 = 110, f1 = 180, n = 10, tilt = 1.2, fm = 700, fw = 1.1, p = 1.6, g = 1, tw = 0.006, pan = null }) {
    const sr = this.sr, o = this.o, i0 = Math.max(0, Math.round(t * sr)), N = Math.min(s.length, this.n - i0);
    if (N <= 0) return this;
    let pgn = null;
    if (pan && this.st) { pgn = new Float32Array(N); let acc = 0, tot = 1e-9; for (let i = 0; i < N; i++) tot += s[i]; for (let i = 0; i < N; i++) { acc += s[i]; pgn[i] = this.pg(pan[0] + (pan[1] - pan[0]) * acc / tot); } }
    const amp = new Float32Array(n + 1), top = sr * 0.42, ph0 = []; for (let k = 1; k <= n; k++) ph0.push(this.rs() * TAU);
    for (let v = 0; v < (tw ? 2 : 1); v++) {
      const det = v ? 1 + tw : 1, gv = v ? 0.7 : 1; let ph = v * 0.37;
      for (let i = 0; i < N; i++) {
        const sp = s[i]; if (sp < 0.004) continue;
        const f = (f0 + (f1 - f0) * sp) * det;
        if ((i & 31) === 0) for (let k = 1; k <= n; k++) { const fk = f * k, x = Math.log2(fk / fm) / fw; amp[k] = fk > top ? 0 : Math.pow(k, -tilt) * (1 + 2.2 * Math.exp(-x * x)); }
        ph += f / sr; if (ph >= 1) ph -= 1;
        let y = 0; for (let k = 1; k <= n; k++) if (amp[k] > 0) y += amp[k] * Math.sin(TAU * k * ph + ph0[k - 1]);
        o[i0 + i] += y * g * gv * pw(sp, p) * (pgn ? pgn[i] : 1);
      }
    }
    return this;
  }
  // the contact itself: one smooth pulse w seconds wide (shorter = harder = brighter)
  click({ t = 0, w = 0.0002, g = 1 }) {
    const i0 = Math.round(t * this.sr), n = Math.max(2, Math.round(w * this.sr));
    for (let i = 0; i <= n; i++) if (i0 + i < this.n) this.o[i0 + i] += g * 0.5 * (1 - Math.cos(TAU * i / n));
    return this;
  }
  // a modal body: two-pole resonators all fed the same excitation (ex — a click for a strike, a noise burst for a scrape, several clicks for
  // chatter), so the partials breathe with what set them going instead of decaying like test tones. list: [[Hz, amp, t60, pan?], ...]
  // tw adds a detuned twin to each (slow beating); a unit click rings a mode at its listed amplitude.
  reson({ t = 0, d, list, ex, g = 1, tw = 0 }) {
    const [i0, n] = this._span(t, d), o = this.o, sr = this.sr, ne = ex.length, rs = this.rs;
    for (const m of list) for (let j = 0; j < (tw ? 2 : 1); j++) {
      const fq = m[0] * (j ? 1 + tw * (0.5 + rs()) : 1); if (fq > sr * 0.45 || fq < 20) continue;
      const w = TAU * fq / sr, r = Math.exp(-6.908 / (m[2] * sr)), c = 2 * r * Math.cos(w), r2 = r * r, ga = m[1] * g * (j ? 0.6 : 1) * Math.sin(w) * (m[3] !== undefined ? this.pg(m[3]) : 1);
      let y1 = 0, y2 = 0; const nm = Math.min(n, ne + Math.ceil(m[2] * 1.5 * sr)), n1 = Math.min(nm, ne);     // 90 dB after the excitation ends it is gone
      for (let i = 0; i < n1; i++) { const y = ex[i] + c * y1 - r2 * y2; y2 = y1; y1 = y; o[i0 + i] += y * ga; }
      for (let i = n1; i < nm; i++) { const y = c * y1 - r2 * y2; y2 = y1; y1 = y; o[i0 + i] += y * ga; }
    }
    return this;
  }
  // sparks and debris: n tiny resonant ticks, crowded at the start and thinning out, each with its own pitch, level and place across the field
  grains({ t = 0, d, n = 24, f = 5000, f1 = 11000, k = 2.2, len = 0.0012, g = 1, sp = 0.8 }) {
    const sr = this.sr, o = this.o, rs = this.rs, i0 = Math.round(t * sr);
    for (let j = 0; j < n; j++) {
      const tt = d * Math.pow(rs(), k), fq = Math.min(sr * 0.45, f * Math.pow(f1 / f, rs())), a = g * (0.25 + 0.75 * rs()) * Math.pow(1 - tt / d, 1.3) * this.pg((rs() * 2 - 1) * sp);
      const tau = len * (0.6 + 1.6 * rs()) * sr / 6.9, w = TAU * fq / sr, b = i0 + Math.round(tt * sr), m = Math.min(this.n - b, Math.round(tau * 7));
      for (let i = 0; i < m; i++) o[b + i] += a * Math.sin(w * i) * Math.exp(-i / tau);
    }
    return this;
  }
  // render something aside with the same generators: ex() returns it (an excitation for reson), layer() processes it on its own and mixes it in
  ex(d, fn) { const ko = this.o, kn = this.n; this.n = Math.max(16, Math.ceil(d * this.sr)); this.o = new Float32Array(this.n); fn(this); const e = this.o; this.o = ko; this.n = kn; return e; }
  // rel: g is then relative to what is already there, so a recipe can say "12 dB under the body" and mean it — 1: peak against peak (transients),
  // 2: sustained level against sustained level (RMS, each over the stretch where it actually sounds: bodies, beds, weight)
  layer(fn, g = 1, rel = 0) {
    const ko = this.o, n = this.n; this.o = new Float32Array(n); fn(this); const e = this.o; this.o = ko;
    if (rel) { const le = level([e], rel); g = le > 0 ? g * level([ko], rel) / le : 0; }
    for (let i = 0; i < n; i++) ko[i] += e[i] * g;
    return this;
  }
  // ---- whole-buffer processing
  filt(ty, fc, q = 0.707, mix = 1) {
    const o = this.o, kq = 1 / q, gg = Math.tan(Math.PI * Math.min(fc, this.sr * 0.45) / this.sr), a1 = 1 / (1 + gg * (gg + kq)), a2 = gg * a1, a3 = gg * a2, m = ty === 'lp' ? 0 : ty === 'bp' ? 1 : 2;
    let s1 = 0, s2 = 0;
    for (let i = 0; i < this.n; i++) { const x = o[i], v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; o[i] = x + ((m === 0 ? v2 : m === 1 ? v1 * kq : x - kq * v1 - v2) - x) * mix; }
    return this;
  }
  drive(amt) { const o = this.o, c = 1 / Math.tanh(amt); for (let i = 0; i < this.n; i++) o[i] = Math.tanh(o[i] * amt) * c; return this; }
  // make the buffer loop seamlessly: fold the last xf seconds into the start (equal power), normalise, return the shortened loop
  loop(xf = 0.25, pk = 0.5) {
    const o = this.o, nx = Math.round(xf * this.sr), n = this.n - nx; let mx = 0;
    for (let i = 0; i < nx; i++) { const k = i / nx; o[i] = o[i] * Math.sqrt(k) + o[n + i] * Math.sqrt(1 - k); }
    for (let i = 0; i < n; i++) { const a = Math.abs(o[i]); if (a > mx) mx = a; }
    const out = o.subarray(0, n), sc = mx > 0 ? pk / mx : 1; for (let i = 0; i < n; i++) out[i] *= sc;
    return out;
  }
  // finish: trim the dead tail, optional soft saturation (sat: tames the crest so the body of a hit is loud without the
  // peak clipping), remove DC, guarantee silent ends, normalise to pk
  fin(pk = 0.9, fo = 0.008, sat = 0) {
    const o = this.o, sr = this.sr; let n = this.n, mx = 0, x1 = 0, y1 = 0;
    for (let i = 0; i < n; i++) { const a = Math.abs(o[i]); if (a > mx) mx = a; }
    if (!(mx > 0)) return o.subarray(0, 64);
    const th = mx * 0.0006; while (n > 64 && Math.abs(o[n - 1]) < th) n--; n = Math.min(this.n, n + Math.round(0.004 * sr));
    const out = o.subarray(0, n), c = 1 - TAU * 18 / sr, ts = sat ? 1 / Math.tanh(sat) : 1; let m2 = 0;
    for (let i = 0; i < n; i++) { const x = sat ? Math.tanh(out[i] / mx * sat) * ts : out[i] / mx; y1 = x - x1 + c * y1; x1 = x; out[i] = y1; const a = Math.abs(y1); if (a > m2) m2 = a; }
    const nf = Math.min(n, Math.round(fo * sr)), ni = Math.min(n, 24), sc = pk / m2;
    for (let i = 0; i < n; i++) out[i] *= sc;
    for (let i = 0; i < nf; i++) out[n - 1 - i] *= i / nf;
    if (Math.abs(out[0]) > pk * 0.002) for (let i = 0; i < ni; i++) out[i] *= i / ni;
    return out;
  }
}

// Two kits rendered side by side (left, right). Every generator call goes to both, so whatever has to be judged across the channels — how loud a
// layer is against the rest, the final level — sees both at once, and the image stays where the recipe put it. rs here feeds the recipe's own
// choices (which modes a plate has); the kits' rs streams stay in step with each other because they are always asked the same things.
export class Duo {
  constructor(sr, dur, seed = 1) { this.L = new Kit(sr, dur, seed, 0, true); this.R = new Kit(sr, dur, seed, 1, true); this.sr = sr; this.n = this.L.n; this.st = true; this.rs = rng(seed * 3571 + 5); }
  arc(d, tp, up, dn, into) { return this.L.arc(d, tp, up, dn, into); }
  // an excitation rendered aside: one per channel (generators that take `ex` are handed their own). same: how much of it the two channels share
  // (0: each its own noise — wide, restless; 1: identical — whatever it drives stays where the recipe puts it)
  ex(d, fn, same = 0) {
    const ks = [this.L, this.R], keep = ks.map((K) => [K.o, K.n]);
    for (const K of ks) { K.n = Math.max(16, Math.ceil(d * this.sr)); K.o = new Float32Array(K.n); }
    fn(this); const e = { L: this.L.o, R: this.R.o };
    ks.forEach((K, i) => { K.o = keep[i][0]; K.n = keep[i][1]; });
    if (same > 0) { const c = Math.min(1, same), o = Math.sqrt(1 - c * c); for (let i = 0; i < e.L.length; i++) e.R[i] = c * e.L[i] + o * e.R[i]; }
    return e;
  }
  layer(fn, g = 1, rel = 0) {
    const ks = [this.L, this.R], keep = ks.map((K) => K.o), n = this.n;
    for (const K of ks) K.o = new Float32Array(n);
    fn(this); const e = ks.map((K) => K.o); ks.forEach((K, i) => { K.o = keep[i]; });
    if (rel) { const le = level(e, rel); g = le > 0 ? g * level(keep, rel) / le : 0; }
    for (let c = 0; c < 2; c++) { const o = keep[c], x = e[c]; for (let i = 0; i < n; i++) o[i] += x[i] * g; }
    return this;
  }
}
// a plain tone is the same in both channels: rendered once, written twice
Duo.prototype.tone = function (o) {
  const L = this.L, R = this.R, keep = L.o, sc = this._sc && this._sc.length === L.n ? this._sc.fill(0) : (this._sc = new Float32Array(L.n));
  L.o = sc; L.tone(o); L.o = keep; const a = keep, b = R.o; for (let i = 0; i < sc.length; i++) { const v = sc[i]; if (v !== 0) { a[i] += v; b[i] += v; } }
  return this;
};
for (const m of ['noise', 'modes', 'ks', 'whoosh', 'hum', 'click', 'reson', 'grains', 'filt', 'drive']) {
  Duo.prototype[m] = function (o, b, c, d) { const p = o && o.ex && o.ex.L; this.L[m](p ? { ...o, ex: o.ex.L } : o, b, c, d); this.R[m](p ? { ...o, ex: o.ex.R } : o, b, c, d); return this; };
}
// how loud a set of channels is. 1: their peak; 2: their sustained level (RMS over the stretch where they actually sound)
function level(chs, mode) {
  const n = chs[0].length; let pk = 0;
  for (const x of chs) for (let i = 0; i < n; i++) { const v = Math.abs(x[i]); if (v > pk) pk = v; }
  if (mode !== 2 || !(pk > 0)) return pk;
  let a = 0, b = n, sq = 0; const th = pk * 0.05, loud = (i) => { for (const x of chs) if (Math.abs(x[i]) >= th) return true; return false; };
  while (a < b && !loud(a)) a++; while (b > a && !loud(b - 1)) b--;
  for (const x of chs) for (let i = a; i < b; i++) sq += x[i] * x[i];
  return Math.sqrt(sq / (Math.max(1, b - a) * chs.length));
}

// Finish a sound whose channels belong together (1 or 2 kits): remove DC, trim the dead tail, optional linked peak control (lim: look-ahead gain
// riding, so the body comes up under the transient without the grit of wave-shaping), optional soft saturation, silent ends, normalise to pk.
export function finish(ks, { pk = 0.9, fo = 0.008, sat = 0, lim = 0, rel = 0.05 } = {}) {
  const sr = ks[0].sr, N = ks[0].n, os = ks.map((K) => K.o), c = 1 - TAU * 18 / sr;
  let mx = 0;
  for (const o of os) { let x1 = 0, y1 = 0; for (let i = 0; i < N; i++) { const x = o[i]; y1 = x - x1 + c * y1; x1 = x; o[i] = y1; const a = Math.abs(y1); if (a > mx) mx = a; } }
  if (!(mx > 0)) return os.map((o) => o.subarray(0, 64));
  let n = N; const th = mx * 0.0006; while (n > 64 && os.every((o) => Math.abs(o[n - 1]) < th)) n--; n = Math.min(N, n + Math.round(0.004 * sr));
  if (lim > 0 && lim < 1) {
    // two passes at the same ceiling: a quick one that only shaves the opening transient (so it does not hold the body down while it recovers),
    // then the slow one that rides the body
    const L = Math.max(4, Math.round(0.0012 * sr)), ca = 1 - Math.exp(-5 / L), T = lim * mx, pkf = new Float32Array(n), g = new Float32Array(n), h = new Float32Array(n);
    for (const rl of [0.003, rel]) {
      const cr = 1 - Math.exp(-1 / (rl * sr)); let gc = 1; pkf.fill(0);
      for (const o of os) for (let i = 0; i < n; i++) { const a = Math.abs(o[i]); if (a > pkf[i]) pkf[i] = a; }
      // the peak of the next L samples, for every sample (running maxima forwards and backwards within blocks of L)
      for (let i = 0; i < n; i++) g[i] = i % L === 0 ? pkf[i] : Math.max(g[i - 1], pkf[i]);
      for (let i = n - 1; i >= 0; i--) h[i] = i === n - 1 || (i + 1) % L === 0 ? pkf[i] : Math.max(h[i + 1], pkf[i]);
      for (let i = 0; i < n; i++) { const m = Math.max(h[i], g[Math.min(n - 1, i + L - 1)]), gt = m > T ? T / m : 1; if (!i) gc = gt; gc += (gt - gc) * (gt < gc ? ca : cr); for (const o of os) o[i] *= gc; }
    }
    mx = 0; for (const o of os) for (let i = 0; i < n; i++) { const a = Math.abs(o[i]); if (a > mx) mx = a; }
  }
  let m2 = 0; const ts = sat ? 1 / Math.tanh(sat) : 1;
  for (const o of os) for (let i = 0; i < n; i++) { const v = sat ? Math.tanh(o[i] / mx * sat) * ts : o[i] / mx; o[i] = v; const a = Math.abs(v); if (a > m2) m2 = a; }
  const nf = Math.min(n, Math.round(fo * sr)), ni = Math.min(n, 24), sc = pk / m2;
  return os.map((o) => { const out = o.subarray(0, n); for (let i = 0; i < n; i++) out[i] *= sc; for (let i = 0; i < nf; i++) out[n - 1 - i] *= i / nf; if (Math.abs(out[0]) > pk * 0.002) for (let i = 0; i < ni; i++) out[i] *= i / ni; return out; });
}
