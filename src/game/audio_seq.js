import { ensembleNotes } from './string_score.js';
import { playSection } from './ensemble.js';
// The sequencer: plays one compiled song through its own sub-mix (so two songs can cross-fade), one 16th step at a time,
// scheduled ahead of the audio clock. Layers follow the fight's intensity; boss themes change movement with the boss's phase.
import { SONGS, compile, bassNote, arpNote, padNotes } from './audio_songs.js';
import { Mono, PATCH, FM, fmNote, kotoNote, padChord, KOTO, SUP } from './audio_inst.js';

// drum letter -> [sample, gain, pan, plate send, playback rate, layer]
const KIT = {
  k: ['kick', 0.52, 0, 0, 1, 1], K: ['kick2', 0.42, 0, 0.05, 1, 1], s: ['snare', 0.9, 0, 0.22, 1, 1], S: ['snare2', 0.8, 0, 0.3, 1, 1], c: ['clap', 1.0, 0, 0.3, 1, 1],
  h: ['hat', 0.82, 0.22, 0, 1, 0], o: ['ohat', 0.66, 0.22, 0.05, 1, 0], e: ['shaker', 0.52, -0.3, 0, 1, 1], r: ['rim', 0.5, -0.15, 0.2, 1, 0],
  t: ['tom', 0.75, -0.3, 0.2, 1, 1], u: ['tom', 0.8, 0.3, 0.2, 0.72, 1], v: ['tom', 0.7, -0.1, 0.2, 1.35, 1], y: ['crash', 0.5, 0, 0.3, 1, 1], i: ['impact', 0.8, 0, 0.3, 1, 1],
  d: ['taiko', 0.46, 0, 0.25, 1, 0], D: ['taiko', 0.4, 0.15, 0.25, 1.45, 0], n: ['shime', 0.55, 0.3, 0.2, 1, 0], a: ['ka', 0.6, -0.3, 0.15, 1, 0], m: ['anvil', 0.62, 0.3, 0.3, 1, 1], z: ['rev', 0.3, 0, 0.3, 1, 1],
};
const VEL = { X: 1, x: 0.74, o: 0.36 };

export class Player {
  constructor(A, id) {
    const S = SONGS[id], c = A.ctx; this.A = A; this.S = S; this.C = compile(id); this.id = id;
    this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(A.musIn);
    this.sH = c.createGain(); this.sH.gain.value = S.wet || 1; this.sH.connect(A.musHall); this.sD = c.createGain(); this.sD.connect(A.dIn); this.sP = c.createGain(); this.sP.connect(A.musPlate);
    this.pump = c.createGain(); this.pump.connect(this.out);
    this.layers = []; this.monos = []; this.live = []; this.strip = {}; this.tracks = {}; this.kit = Object.assign({}, KIT, S.kit || {});
    this.on = false; this.I = 2; this.phase = 0; this.wantPh = 0; this.cents = 0;
    this.heat = 0; this.section = this._track({g:1,rev:.22},true);
    if (S.pad) this.padT = this._track(Object.assign({ g: 1, rev: 0.3 }, S.pad, { g: 1 }), true);
    if (S.bass) this.bass = this._voice(Object.assign({ lv: 0 }, S.bass), true);
    if (S.arp) this.arp = this._voice(S.arp, false);
    for (const k in S.tr || {}) this.tracks[k] = this._voice(S.tr[k], false);
    this.setIntensity(2, 0, true);
  }
  // a mixer channel: gain (also the layer fader) -> pan -> dry + sends
  _track(cfg, pumped) {
    const c = this.A.ctx, g = c.createGain(); g.gain.value = cfg.g === undefined ? 0.5 : cfg.g; let last = g, pan = null;
    if (cfg.pan !== undefined && c.createStereoPanner) { pan = c.createStereoPanner(); pan.pan.value = cfg.alt ? 0 : cfg.pan; g.connect(pan); last = pan; }
    last.connect(pumped ? this.pump : this.out);
    for (const [k, bus] of [['rev', this.sH], ['dly', this.sD]]) if (cfg[k]) { const s = c.createGain(); s.gain.value = cfg[k]; last.connect(s); s.connect(bus); }
    this.layers.push({ n: g, lv: cfg.lv || 0, base: g.gain.value, cur: g.gain.value });
    g.pan = pan; return g;
  }
  // an instrument on its channel: a persistent mono synth, or a note-per-voice kind (FM, koto, shamisen)
  _voice(cfg, pumped) {
    const ch = this._track(cfg, pumped), v = { ch, cfg, oct: cfg.oct || 0 };
    if (PATCH[cfg.p]) { v.mono = new Mono(this.A, PATCH[cfg.p], ch); this.monos.push(v.mono); } else if (FM[cfg.p]) v.fm = FM[cfg.p]; else v.koto = cfg.p === 'shami' ? 1 : 0;
    return v;
  }
  _note(v, t, m, dur, vel, slide, hold) {
    if (v.mono) v.mono.note(t, m, dur, vel, slide, hold); else if (v.fm) fmNote(this.A, t, m, dur, vel, v.fm, v.ch); else kotoNote(this.A, t, m, dur, vel, v.ch, v.koto);
  }
  _strip(k, t) {
    let s = this.strip[k]; if (s) return s;
    const d = this.kit[k], c = this.A.ctx; if (!d) return null;
    s = this.strip[k] = c.createGain(); s.gain.value = d[1]; let last = s;
    if (d[2] && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = d[2]; s.connect(p); last = p; }
    last.connect(this.out); if (d[3]) { const g = c.createGain(); g.gain.value = d[3]; last.connect(g); g.connect(this.sP); }
    const L = { n: s, lv: d[5], base: d[1], cur: d[1] }; this.layers.push(L); this._fade(L, this.I, t, true);
    return s;
  }
  _drum(k, x, t) {
    const s = this._strip(k, t), d = this.kit[k], A = this.A; if (!s) return;
    const vel = VEL[x] || 0.74;
    A.hit(d[0], t, vel * (d[0] === 'hat' || d[0] === 'shaker' ? 0.82 + Math.random() * 0.3 : 1), d[4], s);
    if (d[0].startsWith('kick') && this.S.sc) { const g = this.pump.gain; g.setTargetAtTime(1 - this.S.sc * vel, Math.max(A.now(), t - 0.003), 0.004); g.setTargetAtTime(1, t + 0.035, 13 / this.bpm); }
  }
  // every kit sample this piece will ask for
  needs() {
    const S = this.S, out = new Set(['crash', 'rev']); if (S.pad) for (const b of SUP) out.add('sup' + b); if (S.ph) out.add('impact');
    if ([S.arp].concat(Object.values(S.tr || {})).some((v) => v && (v.p === 'koto' || v.p === 'shami'))) { for (const k of KOTO) out.add('koto' + k); out.add('ka'); }
    for (const k in S.dp || {}) for (const part of S.dp[k].split(/\s+/)) { const d = this.kit[part.split(':')[0]]; if (d) out.add(d[0]); }
    return [...out];
  }
  start(t) {
    const S = this.S; this.on = true; this.nextT = t; this.fi = 0; this.phase = this.wantPh; this._phase();
    this.out.gain.setValueAtTime(0, t); this.out.gain.linearRampToValueAtTime(S.vol || 1, t + (S.ph ? 0.01 : 0.35));
    this.slam = !!S.ph;                                             // a boss theme opens with a hit, on the boss's title card
  }
  _phase() {
    const S = this.S, P = S.ph ? S.ph[Math.min(this.phase, S.ph.length - 1)] : S;
    this.form = this.C.forms[S.ph ? Math.min(this.phase, S.ph.length - 1) : 0]; this.bpm = P.bpm || S.bpm; this.tr = (S.ph && P.tp) || 0; this.sd = 15 / this.bpm;
    this.fi = 0; this.sec = this.C.sec[this.form[0]]; this.step = 0; this.A.setDelay((S.dl || 3) * this.sd);
  }
  setPhase(n) { this.wantPh = n; }
  _fade(L, I, t, now) { const k = L.lv <= 0 ? 1 : Math.max(0, Math.min(1, (I - (L.lv - 0.7)) / 0.7)), v = L.base * k; if (now) { L.cur = v; L.n.gain.setValueAtTime(v, t); } else if (Math.abs(v - L.cur) > 0.004) { L.cur = v; L.n.gain.setTargetAtTime(v, t, 0.4); } }
  setIntensity(I, t, now) { this.I = I; for (const L of this.layers) this._fade(L, I, t, now); }
  // slow motion: everything pitched sags
  bend(cents, t, tc) { this.cents = cents; for (const m of this.monos) m.bend(cents, t, tc); for (const s of this.live) if (s.detune) s.detune.setTargetAtTime(cents, t, tc); }
  schedule(until) {
    if (!this.on) return;
    const now = this.A.now();
    if (this.nextT < now - 0.2) { let n = Math.ceil((now + 0.02 - this.nextT) / this.sd); while (n-- > 0) this._adv(); }   // the timer stalled: rejoin the grid
    while (this.nextT < until) { this._step(this.nextT); this._adv(); }
    if (this.live.length > 64) this.live.splice(0, this.live.length - 40);
  }
  _adv() {
    this.step++; this.nextT += this.sd;
    if (this.step >= this.sec.bars * 16) { this.fi++; if (this.fi >= this.form.length) this.fi = this.S.ph ? 0 : (this.S.loop || 0); this.sec = this.C.sec[this.form[this.fi]]; this.step = 0; this.fresh = true; }
  }
  _step(t) {
    const S = this.S, A = this.A, s = this.step & 15;
    if (this.wantPh !== this.phase && S.ph) {
      if (s === 0) { this.phase = this.wantPh; this._phase(); this._drum('y', 'X', t); this._drum('i', 'X', t); this.fresh = false; this.rising = false; }
      else if (!this.rising && s <= 12) { this.rising = true; const z = this._strip('z', t), L = A.kit('rev').duration; if (z) A.hit('rev', t, 0.8, L / ((16 - s) * this.sd), z); }
    }
    const sec = this.sec, bar = this.step >> 4, sd = this.sd, tr = this.tr, tt = t + ((s & 1) ? (S.swing || 0) * sd : 0);
    if (this.fresh) { this.fresh = false; if (S.crash !== 0) this._drum('y', 'x', t); }
    if (this.slam) { this.slam = false; this._drum('i', 'X', t + 0.02); this._drum('y', 'X', t + 0.02); }
    if (s === 0 && bar === sec.bars - 1 && S.rise !== 0) { const z = this._strip('z', t), L = A.kit('rev').duration, D = 16 * sd; if (z) A.hit('rev', Math.max(t, t + D - L), 0.6, 1, z, Math.max(0, L - D)); }   // a reversed cymbal into the next section
    for (const c of sec.ch[bar]) if (c.at === s) {
      this.ch = c;
      if (this.padT && sec.pd !== 0) { const src = padChord(A, t, padNotes(c, (S.pad.lo || 57) + tr), c.len * sd, S.pad, this.padT); if (this.cents) for (const x of src) if (x.detune) x.detune.value = this.cents; for (const x of src) this.live.push(x); }
    }
    const c = this.ch; if (!c) return;
    if (A.ensemble) ensembleNotes(this.id,this.phase,bar,s,c,sec,sd,tr,S,this.heat,
      (...note) => playSection(this,tt,...note));
    const dp = sec.dr && sec.dr[bar]; if (dp) for (const k in dp) { const x = dp[k][s]; if (x !== '.') this._drum(k, x, tt); }
    const bp = sec.bs && sec.bs[bar];
    if (bp && this.bass) { const x = bp[s]; if (x !== '.' && x !== '-') { let n = 1; while (s + n < 16 && bp[s + n] === '-') n++; this._note(this.bass, tt, bassNote(x, c, 33 + (S.bass.lo || 0)) + tr, n * sd * (n > 1 ? 0.95 : 0.8), s % 4 === 0 ? 1 : 0.85); } }
    const ap = sec.ar && sec.ar[bar];
    if (ap && this.arp) { const x = ap[s]; if (x !== '.' && x !== '-') { let n = 1; while (s + n < 16 && ap[s + n] === '-') n++; const v = this.arp; if (v.ch.pan && v.cfg.alt) v.ch.pan.pan.setValueAtTime((s & 2 ? 1 : -1) * v.cfg.pan, tt); this._note(v, tt, arpNote(+x, c, 60 + v.oct) + tr, n * sd * 0.9, s % 4 === 0 ? 1 : 0.72); } }
    for (const k in sec.mel) { const ev = sec.mel[k][this.step]; if (ev) { const v = this.tracks[k]; if (v) for (const e of ev) this._note(v, tt, S.key + 12 + v.oct + e[1] + tr, e[2] * sd * (e[4] ? 1 : 0.93), v.mono ? 0.9 : 0.8 + Math.random() * 0.2, !!e[3], !!e[4]); } }
  }
  stop(t, fade) {
    this.on = false; const k = Math.max(0.02, fade / 3.5);
    for (const g of [this.out, this.sH, this.sD, this.sP]) g.gain.setTargetAtTime(0, t, k);
    this.dead = t + fade * 1.6 + 0.3; for (const m of this.monos) m.stop(this.dead);
  }
  free() { if (this.A.off) return;   // offline everything is scheduled before rendering starts: a disconnect would silence the whole piece
    for (const g of [this.out, this.sH, this.sD, this.sP]) { try { g.disconnect(); } catch (e) { /* gone */ } } }
}
