import { prepareEnsemble } from './ensemble.js';
// 月蝕トーキョー — audio engine. Web Audio instruments and a bank of original synthesized ensemble sounds.
//   buses: music / sfx / ambience -> glue compressor -> soft clipper -> volume. Sends: plate + hall (generated impulse
//   responses) and a tempo-synced ping-pong delay. Sound effects are pre-rendered into buffers (audio_sfx.js) and played
//   with voice caps; music is sequenced ahead of the audio clock (audio_seq.js); frame() adapts the mix to the game.
// The same code renders offline (init(offlineContext)) for tools/audio_probe.mjs.
import { MIX, renderSfx, sfxRate, sfxCount, SFX_NAMES } from './audio_sfx.js';
import { renderKit, kitRate, SUP, mtof, kotoNote, fmNote, FM, padChord } from './audio_inst.js';
import { rng } from './audio_dsp.js';
import { SONGS } from './audio_songs.js';
import { Player } from './audio_seq.js';
import { Ambience } from './audio_amb.js';

const BOSS = [[/月の帝/, 'emperor'], [/ヒバナ/, 'hibana'], [/ホオズキ/, 'hozuki'], [/八咫烏/, 'yata'], [/ミカゲ/, 'mikage'], [/土蜘蛛/, 'tsuchi']];
const ACT_BOSS = ['tsuchi', 'tsuchi', 'hibana', 'hozuki', 'yata', 'mikage', 'emperor'];
const AMB = { akiba: 'akiba', asakusa: 'asakusa', tower: 'tower', stage2: 'lift', regalia: 'sea' };

export class AudioSys {
  constructor(store) {
    // A legacy zero volume means *both* switches are off. Keep an audible
    // level ready so enabling just one channel works on the first click.
    this.store = store;
    const saved = store?.get('audioMix', null), vol = saved?.vol ?? store?.get('vol', .8);
    this.vol = [.4, .8, 1.1].includes(vol) ? vol : .8;
    this.channels = { bgm: vol !== 0 && saved?.bgm !== false, se: vol !== 0 && saved?.se !== false };
    this.ctx = null; this.songName = null; this.G = null; this.off = false; this.vt = 0; this.nodes = 0;
    this.curId = null; this.pl = null; this.old = []; this.fadeT = 1.2; this.duckV = 1; this.I = 2; this.slow = 1; this.lowHp = 0;
    this.bufs = {}; this.kits = {}; this.voices = {}; this.all = []; this.last = {}; this.snd = {}; this.vi = {};
    this._ft = 0; this._n = 0; this._clrT = -99; this._boss = null; this._bA = false; this._dead = false; this.fx = { lp: 20000, st: 1, hp: 20 }; this.beatT = 0;
  }
  now() { return this.off ? this.vt : this.ctx.currentTime; }
  // may we make sound now? (a context that was just created or resumed inside a click is still 'suspended' for a moment)
  get live() { const c = this.ctx; return !!c && (this.off || c.state === 'running' || (c.state === 'suspended' && performance.now() - this._initAt < 400)); }
  // called from the first click / key press; ctx + dest are only passed by the offline probe
  init(ctx, dest) {
    this._initAt = performance.now();
    if (this.ctx) { if (!this.off && this.ctx.state !== 'running') this._resume(); return; }
    try {
      if (ctx) { this.ctx = ctx; this.off = true; } else { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.ctx = new AC(); }
      this._build(dest);
    } catch (e) { console.warn('[audio] init failed', e); this.ctx = null; return; }
    if (!this.off) {
      this.ensembleReady = prepareEnsemble(this);
      this.timer = setInterval(() => this._tick(), 25);
      if (this.ctx.state !== 'running') this._resume();
      // every effect is rendered before it is first needed: by a worker where the page has one, otherwise here in idle moments
      const first = ['uiOk', 'ui', 'koto', 'text', 'cut1', 'hit', 'guardUp', 'parry', 'glint', 'warn', 'cut2', 'cut3', 'clash', 'cut4', 'cut5', 'hitBig', 'cutH'];
      const names = first.concat(SFX_NAMES.filter((n) => !first.includes(n))), kits = ['taiko', 'crash', 'impact', 'kick', 'snare', 'hat'].map((n) => 'kit:' + n);
      this.queue = this._farm(names) ? kits : names.concat(kits); this._idle();
    }
    if (this.duckV < 1) this.duck(this.duckV * 0.42, 0.01);
    this._want();
  }
  _resume() { try { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* old WebKit */ } }
  _build(dest) {
    const c = this.ctx, G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    // ---- master: mix -> compressor -> soft clipper (ceiling 0.9) -> volume
    this.outG = G(this.hostMuted ? 0 : this.vol, dest || c.destination);
    const R = 4, n = 4097, cv = new Float32Array(n), T = 0.6, C = 0.9;
    for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * R, a = Math.abs(x); cv[i] = Math.sign(x) * (a <= T ? a : T + (C - T) * Math.tanh((a - T) / (C - T))); }
    const clip = c.createWaveShaper(); clip.curve = cv; try { clip.oversample = '2x'; } catch (e) { /* older Safari */ }
    clip.connect(this.outG);
    const comp = this.comp = c.createDynamicsCompressor(); comp.threshold.value = -11; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.16;
    comp.connect(G(0.8 / R, clip));                                 // trims the node's automatic make-up gain
    const dcb = c.createBiquadFilter(); dcb.type = 'highpass'; dcb.frequency.value = 24; dcb.Q.value = 0.6; dcb.connect(comp);   // nothing below the audible band (FM voices leave a little DC)
    this.mix = G(1, dcb);
    // User gates are downstream of all automation. A pause, music crossfade
    // or ultimate cannot lift the mute, and the score stays in phase.
    const bgm = G(+this.channels.bgm, this.mix), se = G(+this.channels.se, this.mix);
    this.gates = { bgm, se };
    this.fades = {};
    this.musBus = G(0.62, bgm); this.ambBus = G(0.5, se);
    // the effects have their own limiter, so a pile of them cannot swamp the music or the master
    const sc = c.createDynamicsCompressor(); sc.threshold.value = -9; sc.knee.value = 5; sc.ratio.value = 8; sc.attack.value = 0.002; sc.release.value = 0.09;
    this.sfxOut = G(0.6, se); sc.connect(this.sfxOut); this.sfxBus = G(0.8, sc);
    // ---- music chain: song mixes -> low-pass (slow motion, pause, low health) -> duck (game) -> state -> dip (big hits)
    this.musDip = G(1, this.musBus); this.musState = G(1, this.musDip); this.musDuck = G(1, this.musState);
    this.musLP = c.createBiquadFilter(); this.musLP.type = 'lowpass'; this.musLP.frequency.value = 20000; this.musLP.Q.value = 0.5; this.musLP.connect(this.musDuck);
    this.musHP = c.createBiquadFilter(); this.musHP.type = 'highpass'; this.musHP.frequency.value = 20; this.musHP.Q.value = 0.6; this.musHP.connect(this.musLP);
    this.musIn = G(1, this.musHP);
    this.stg = G(0.9, this.musBus);                                 // stingers bypass the duck
    // ---- reverbs: a short bright plate and a long dark hall with two street echoes in it
    // Share the impulse buffers, keep the reverb tails separate. Muting
    // only the sends would let up to 2.7 seconds of the old sound through.
    this.rets = [];
    const conv = (ir, ret, gate) => { const v = c.createConvolver(), g = G(ret, gate); v.buffer = ir; v.connect(g); this.rets.push(g); return v; };
    const plate = this._ir(1.1, 0.9, 0.9, 0.004, 5, 0), hall = this._ir(2.7, 2.5, 0.5, 0.022, 9, 1);
    this.hall = conv(hall, .75, bgm);
    this.musHall = G(1, this.hall); this.musPlate = G(1, conv(plate, .6, bgm));
    const room = conv(hall, .75, se);
    this.sfxPlate = G(1, conv(plate, .6, se)); this.sfxHall = G(1, room); this.ambHall = G(1, room);
    // ---- ping-pong delay (time set by the song)
    const dL = this.dL = c.createDelay(1.5), dR = this.dR = c.createDelay(1.5), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), mg = c.createChannelMerger(2);
    hp.type = 'highpass'; hp.frequency.value = 380; lp.type = 'lowpass'; lp.frequency.value = 3600; dL.delayTime.value = dR.delayTime.value = 0.3;
    this.dIn = G(1, hp); hp.connect(lp); lp.connect(dL); dL.connect(dR); dR.connect(G(0.36, lp)); dL.connect(mg, 0, 0); dR.connect(mg, 0, 1);
    const dRet = G(0.7, this.musHP); mg.connect(dRet); mg.connect(G(0.2, this.hall));
    // ---- shared sources
    const nb = this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0), r = rng(4242); for (let i = 0; i < nd.length; i++) nd[i] = r() * 2 - 1;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.11; this.lfoG = G(260); lfo.connect(this.lfoG); lfo.start();   // breathes on every pad filter
    // ---- the blade's voice. Not raw saws: a soft-edged harmonic stack (a gentle formant around its 6th partial) with a twin a few cents away so
    // the two beat slowly, an octave above, a sub below; its level shimmers unevenly (three slow, unrelated wobbles rather than one buzz);
    // a thin plasma hiss sits on top, and an airy band follows the blade's speed the way air does (pitch and level together)
    const hm = G(1, this.sfxBus); this.humG = G(0, hm); this.humF = c.createBiquadFilter(); this.humF.type = 'lowpass'; this.humF.frequency.value = 420; this.humF.Q.value = 1.1; this.humF.connect(this.humG);
    const hn = 20, hre = new Float32Array(hn), him = new Float32Array(hn); for (let k = 1; k < hn; k++) him[k] = Math.pow(k, -1.25) * (1 + 0.8 * Math.exp(-((k - 6) * (k - 6)) / 8)) * (k & 1 ? 1 : 0.6);
    const hw = c.createPeriodicWave(hre, him);
    this.humO = [[92.5, 0.5], [92.5 * 1.0029, 0.4], [185.6, 0.16], [46.25, 0.55]].map(([f, g], i) => { const o = c.createOscillator(); if (i < 3) o.setPeriodicWave(hw); else o.type = 'sine'; o.frequency.value = f; o.connect(G(g, this.humF)); o.start(); return [o, f]; });
    for (const [f, d] of [[4.9, 0.07], [7.7, 0.05], [13.3, 0.04]]) { const fl = c.createOscillator(); fl.frequency.value = f; fl.connect(G(d, hm.gain)); fl.start(); }
    const hiss = c.createBufferSource(), hf = c.createBiquadFilter(); hiss.buffer = nb; hiss.loop = true; hiss.loopStart = 0.37; hf.type = 'bandpass'; hf.frequency.value = 5200; hf.Q.value = 5; this.hissG = G(0, hm); hiss.connect(hf); hf.connect(this.hissG); hiss.start(0, 0.37);
    const air = c.createBufferSource(); air.buffer = nb; air.loop = true; this.airF = c.createBiquadFilter(); this.airF.type = 'bandpass'; this.airF.frequency.value = 900; this.airF.Q.value = 2.2; this.airG = G(0, this.sfxBus); air.connect(this.airF); this.airF.connect(this.airG); air.start();
    this.amb = new Ambience(this);
  }
  // impulse response: decaying noise that darkens as it dies, early reflections, optional street slaps
  _ir(secs, decay, bright, pre, seed, city) {
    const c = this.ctx, sr = c.sampleRate, n = Math.floor(secs * sr), b = c.createBuffer(2, n, sr), r = rng(seed);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch), p0 = Math.floor((pre + ch * 0.0009) * sr); let lp = 0, av = 0;
      for (let i = p0; i < n; i++) { const t = (i - p0) / sr; lp += (r() * 2 - 1 - lp) * Math.min(1, bright * Math.exp(-t * 2.2 / decay) + 0.05); av += (lp - av) * 0.01; d[i] = (lp - av) * Math.exp(-6.9 * t / decay) * Math.min(1, t / 0.003); }
      for (let j = 0; j < 7; j++) { const i = p0 + Math.floor((0.003 + r() * 0.06) * sr); d[i] += (r() > 0.5 ? 1 : -1) * (0.45 - j * 0.05); }
      if (city) for (const [t, g] of [[0.118, 0.3], [0.241, 0.2], [0.397, 0.1]]) { const i0 = Math.floor((t + ch * 0.011) * sr); for (let i = 0; i < 300; i++) d[i0 + i] += (r() * 2 - 1) * g * (1 - i / 300); }
    }
    return b;
  }
  _saveMix() { this.store?.set('audioMix', { vol: this.vol, ...this.channels }); }
  setHostMuted(muted) {
    this.hostMuted = muted;
    if (this.outG) this.outG.gain.setTargetAtTime(muted ? 0 : this.vol, this.now(), .012);
  }
  setVolume(v) { this.vol = v; if (this.outG) this.outG.gain.setTargetAtTime(this.hostMuted ? 0 : v, this.now(), 0.05); this._saveMix(); }
  setChannel(channel, enabled) {
    if ((channel !== 'bgm' && channel !== 'se') || this.channels[channel] === !!enabled) return;
    const before = Number(this.channels[channel]);
    this.channels[channel] = !!enabled;
    this._saveMix();
    if (!this.gates) return;
    const param = this.gates[channel].gain, t = this.now(), prev = this.fades[channel], fade = .018;
    // A ramp without an explicit start can begin at the previous event,
    // making the whole muted interval fade back in. Truncate an active ramp
    // at its interpolated level, even on engines without cancelAndHoldAtTime.
    param.cancelScheduledValues(t);
    let from = before;
    if (prev && t < prev.t + fade) {
      from = prev.from + (before - prev.from) * (t - prev.t) / fade;
      param.linearRampToValueAtTime(from, t);
    } else param.setValueAtTime(from, t);
    this.fades[channel] = { t, from };
    param.linearRampToValueAtTime(Number(this.channels[channel]), t + fade);
  }
  setDelay(s) { const t = this.now(), v = Math.max(0.05, Math.min(1.4, s)); this.dL.delayTime.setTargetAtTime(v, t, 0.05); this.dR.delayTime.setTargetAtTime(v, t, 0.05); }
  // ---------------------------------------------------------------- buffers
  _buf(x, sr) {                      // x: Float32Array, or [left, right]
    const st = Array.isArray(x), b = this.ctx.createBuffer(st ? 2 : 1, (st ? x[0] : x).length, sr || this.ctx.sampleRate);
    if (st) { b.getChannelData(0).set(x[0]); b.getChannelData(1).set(x[1]); } else b.getChannelData(0).set(x);
    // how loud it is (the level of its loudest fifth of a second): the variations of one effect are played level with each other (sfx)
    const a = st ? x[0] : x, c = st ? x[1] : null, n = a.length, w = Math.max(1, Math.min(n, Math.round(0.2 * b.sampleRate)));
    let e = 0, mx = 0; for (let i = 0; i < n; i++) { const v = c ? (a[i] + c[i]) * 0.5 : a[i]; e += v * v; if (i >= w) { const o = c ? (a[i - w] + c[i - w]) * 0.5 : a[i - w]; e -= o * o; } if (e > mx) mx = e; }
    b._lv = Math.sqrt(mx / w);
    return b;
  }
  // the same sound seen from the other side (her strokes cross the field: mirrored when she faces the camera)
  _mirror(b) { const f = this.ctx.createBuffer(2, b.length, b.sampleRate); f.getChannelData(0).set(b.getChannelData(1)); f.getChannelData(1).set(b.getChannelData(0)); return f; }
  kit(name) { if (!this.kits[name]) { const sr = kitRate(name, this.ctx.sampleRate); this.kits[name] = this._buf(renderKit(name, sr), sr); } return this.kits[name]; }
  table(m) { let b = SUP[0]; for (const k of SUP) if (Math.abs(k - m) < Math.abs(b - m)) b = k; return { buf: this.kit('sup' + b), f: mtof(b) }; }
  // An effect's variations are rendered one at a time (the blade's are the costly ones): the next missing one -> true while more remain
  _sfxNext(name) {
    let b = this.bufs[name];
    if (b === undefined) { const n = sfxCount(name); b = this.bufs[name] = n ? new Array(n).fill(null) : null; }
    const v = b ? b.indexOf(null) : -1; if (v < 0) return false;
    const sr = sfxRate(name, this.ctx.sampleRate); b[v] = this._buf(renderSfx(name, sr, v), sr);
    return v < b.length - 1;
  }
  // for playing: at least one variation exists (first use before the idle queue got there renders just that one)
  _sfxBuf(name) { const b = this.bufs[name]; if (b === undefined || (b && !b[0])) this._sfxNext(name); return this.bufs[name]; }
  // ---- a worker renders the effects (the page carries its code as text: see build.mjs); results arrive one variation at a time
  _farm(names) {
    try {
      const el = typeof document !== 'undefined' && document.getElementById('sfx-worker'), src = el && el.textContent;
      if (!src || src.length < 200 || typeof Worker === 'undefined' || typeof Blob === 'undefined') return false;
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), w = this.wk = new Worker(url);
      let left = 0, heard = false; const t0 = performance.now();
      const give = (why) => {                       // it cannot (or stopped): what is still missing is rendered here in idle moments instead
        if (this.wk !== w) return; this.wk = null; try { w.terminate(); URL.revokeObjectURL(url); } catch (e) { /* gone */ }
        if (why) { this.wkWhy = why; this.queue = names.filter((n) => { const b = this.bufs[n]; return b && b.includes(null); }).concat(this.queue || []); this._idle(); }
      };
      w.onmessage = (e) => {
        const d = e.data, b = this.bufs[d.name]; heard = true; left--;
        if (d.err) this.lastErr = d.name + ' (worker): ' + d.err; else if (b && !b[d.v]) { try { b[d.v] = this._buf(d.chs.length > 1 ? d.chs : d.chs[0], d.sr); } catch (er) { /* rendered on demand instead */ } }
        if (left <= 0) { this.wkMs = Math.round(performance.now() - t0); give(d.err ? 'error' : ''); }
      };
      w.onerror = () => give('error');
      for (const n of names) { const c = sfxCount(n); if (!c) continue; if (this.bufs[n] === undefined) this.bufs[n] = new Array(c).fill(null); const sr = sfxRate(n, this.ctx.sampleRate); for (let v = 0; v < c; v++) if (!this.bufs[n][v]) { w.postMessage({ name: n, sr, v }); left++; } }
      // a worker that never answers (blocked without an error) is given up on — after a second look, so that a main thread that was busy when
      // the first answers came in (a stage being built) does not count against it
      setTimeout(() => { if (!heard) setTimeout(() => { if (!heard) give('silent'); }, 5000); }, 5000);
      return true;
    } catch (e) { this.wk = null; return false; }
  }
  // render the effects one variation at a time in idle moments so that the first use of each does not cost a frame
  _idle() {
    if (this._idling) return; this._idling = true;
    const run = () => { const q = this.queue; if (!q.length) { this._idling = false; return; } const n = q[0]; let more = false; try { if (n.startsWith('kit:')) this.kit(n.slice(4)); else more = this._sfxNext(n); } catch (e) { /* rendered on demand instead */ } if (!more) q.shift(); next(); };
    const next = () => (window.requestIdleCallback ? window.requestIdleCallback(run, { timeout: 500 }) : setTimeout(run, 40));
    next();
  }
  // one-shot from the kit (drums, percussion) into a bus
  hit(name, t, g, rate, dest, off = 0) {
    const c = this.ctx, s = c.createBufferSource(), v = c.createGain(); s.buffer = this.kit(name); s.playbackRate.value = rate; v.gain.value = g;
    s.connect(v); v.connect(dest); s.start(t, off); s.onended = () => { try { v.disconnect(); } catch (e) { /* gone */ } }; this.nodes += 2; return s;
  }
  // ---------------------------------------------------------------- sound effects
  // flip: a stereo effect mirrored left-right; delay: start this many game-seconds from now (a stroke timed to the blow it belongs to)
  sfx(name, v = 1, pitch = 1, flip = false, delay = 0) {
    try {
      const m = MIX[name]; if (!m || !this.live) return;
      if (name === 'rank' && v >= 1 && this.G?.cinematic) this.sting('results');
      if (!this.channels.se) return;
      const c = this.ctx, t = this.now() + (delay > 0 ? delay / Math.max(0.2, this.slow) : 0);
      if (t - (this.last[name] === undefined ? -9 : this.last[name]) < m[3]) return;                 // asked for again within its minimum gap
      this.last[name] = t;
      const bs = this._sfxBuf(name); if (!bs) return;
      const vs = this.voices[name] || (this.voices[name] = []);
      while (vs.length >= m[2]) this._steal(vs[0], t);                                               // per-sound cap: the oldest goes
      while (this.all.length >= 26) this._steal(this.all[0], t);
      let i = ((this.vi[name] || 0) + 1 + (Math.random() < 0.3 ? 1 : 0)) % bs.length; while (!bs[i]) i = (i + 1) % bs.length;        // (the others are still being made)
      this.vi[name] = i; let buf = bs[i]; const st = buf.numberOfChannels === 2; if (st && flip) buf = buf._mr || (buf._mr = this._mirror(buf));
      const s = c.createBufferSource(), g = c.createGain(), ns = m[5] & 1, rate = (pitch > 0.2 ? pitch : pitch > 0 ? 0.2 : 1) * (1 + (Math.random() - 0.5) * (ns ? 0.012 : 0.05));
      // (the variations of an effect are not all as loud as each other — noise is noise: each is played down to the quietest of them)
      let lv = 1; const b0 = bs[i]; if (bs.length > 1 && b0._lv > 0) { let lo = b0._lv; for (const o of bs) if (o && o._lv > 0 && o._lv < lo) lo = o._lv; lv = Math.max(0.7, lo / b0._lv); }
      s.buffer = buf; s.playbackRate.value = rate * (ns ? 1 : Math.pow(this.slow, 0.8)); g.gain.value = v * m[0] * lv * (0.92 + Math.random() * 0.16);
      s.connect(g); let last = g;
      if ((m[5] & 2) && !st && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = (Math.random() - 0.5) * 0.7; g.connect(p); last = p; }
      last.connect(this.sfxBus);
      if (m[1]) { const sd = this.snd[name] || (this.snd[name] = (() => { const x = c.createGain(); x.gain.value = Math.abs(m[1]); x.connect(m[1] > 0 ? this.sfxPlate : this.sfxHall); return x; })()); last.connect(sd); }
      const vo = { s, g, last, name, rate, ns, t };
      s.onended = () => { const a = this.voices[name], k = a.indexOf(vo); if (k >= 0) a.splice(k, 1); const k2 = this.all.indexOf(vo); if (k2 >= 0) this.all.splice(k2, 1); try { last.disconnect(); if (last !== g) g.disconnect(); } catch (e) { /* gone */ } };
      s.start(t); vs.push(vo); this.all.push(vo); this.nodes += 2;
      if (m[4]) this._dip(m[4] * Math.min(1, v), t);
    } catch (e) { this.lastErr = name + ': ' + e; /* a sound must never break the game (but the tests look here) */ }
  }
  // an effect run backwards (time is being turned back: moon_rewind.js)
  back(name, v = 1, pitch = 1) {
    try {
      const m = MIX[name]; if (!m || !this.live || !this.channels.se) return;
      const b = this._sfxBuf(name)?.find(Boolean); if (!b) return;
      if (!b._rv) { b._rv = this.ctx.createBuffer(b.numberOfChannels, b.length, b.sampleRate); for (let c = 0; c < b.numberOfChannels; c++) b._rv.getChannelData(c).set(Float32Array.from(b.getChannelData(c)).reverse()); }
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b._rv; s.playbackRate.value = pitch; g.gain.value = v * m[0]; s.connect(g); g.connect(this.sfxBus);
      s.onended = () => { try { g.disconnect(); } catch (e) { /* gone */ } }; s.start(this.now()); this.nodes += 2;
    } catch (e) { this.lastErr = name + ' (back): ' + e; }
  }
  // stop every voice of one effect (a charge let go, a loop that must end now)
  cut(name) { const vs = this.voices[name]; if (!vs || !this.ctx) return; const t = this.now(); for (const vo of vs.slice()) this._steal(vo, t); }
  _steal(vo, t) {
    const a = this.voices[vo.name], k = a.indexOf(vo); if (k >= 0) a.splice(k, 1); const k2 = this.all.indexOf(vo); if (k2 >= 0) this.all.splice(k2, 1);
    try { vo.g.gain.setTargetAtTime(0, t, 0.006); vo.s.stop(t + 0.04); } catch (e) { /* already over */ }
  }
  // the music steps back for a moment under the sounds that matter
  _dip(a, t) { const g = this.musDip.gain; g.setTargetAtTime(1 - a * 0.7, t, 0.008); g.setTargetAtTime(1, t + 0.1, 0.16); }
  // level: is the blade lit (0..1); speed: how fast its tip is moving (m/s). The strokes themselves are their own sounds — this is what the blade
  // does in between: it leans up a few semitones and opens as it moves (a lean, not a siren), and the air around it follows its speed.
  setHum(level, speed = 0) {
    if (!this.ctx) return;
    if (Math.abs(level - this._hl) < 0.01 && Math.abs(speed - this._hs) < 0.3 && this.slow === this._hw) return;   // called every frame: only act on a change
    this._hl = level; this._hs = speed; this._hw = this.slow;
    try {
      const t = this.now(), sp = Math.min(30, speed), k = 1 + Math.min(0.22, sp * 0.0075);
      this.humG.gain.setTargetAtTime(Math.min(0.11, level * (0.04 + sp * 0.0032)), t, 0.035);
      for (const [o, f] of this.humO) o.frequency.setTargetAtTime(f * k * Math.pow(this.slow, 0.5), t, 0.04);
      this.humF.frequency.setTargetAtTime(420 + sp * 70, t, 0.04);
      this.hissG.gain.setTargetAtTime(level * (0.005 + Math.min(0.024, sp * 0.001)), t, 0.05);
      this.airG.gain.setTargetAtTime(level * Math.min(0.09, Math.max(0, sp - 5) * 0.0045), t, 0.04); this.airF.frequency.setTargetAtTime(700 + sp * 105, t, 0.05);
    } catch (e) { /* never throws */ }
  }
  // ---------------------------------------------------------------- music
  music(name, fade = 1.2) {
    if (name && !SONGS[name] && name !== 'boss') name = 'battle';      // an unknown name falls back to the fight theme
    if (this.songName === name) return;
    this.songName = name || null; this.fadeT = fade;
    try { this._want(); } catch (e) { console.warn('[audio] music', e); }
  }
  // which piece the requested name means right now (the boss theme by the boss's name, the lift's own variation)
  _resolve() {
    const n = this.songName, G = this.G; if (!n) return null;
    if (n === 'boss') {
      const b = G?.flow?.boss;
      if (b?.kind === 'emperor') return 'emperor';
      for (const [re, id] of BOSS) if (re.test(b?.name || '')) return id;
      return ACT_BOSS[G?.act || 1] || 'tsuchi';
    }
    if (n === 'battle' && G && G.stage && G.stage.name === 'stage2') return 'lift';
    return n;
  }
  _want() {
    if (!this.ctx) return;
    let id = this._resolve(); if (id && !SONGS[id]) id = SONGS.battle ? 'battle' : null;
    if (id === this.curId) return;
    const t = this.now(), had = !!this.pl;
    if (this.pl) { this.pl.stop(t, this.fadeT); this.old.push(this.pl); this.pl = null; }
    this.curId = id;
    if (id) { const p = this.pl = new Player(this, id); this.lastId = id; p.setIntensity(this.I, t, true); p.wantPh = this._phaseOf(); if (this.slow < 1) p.bend(1200 * Math.log2(this.slow) * 0.6, t, 0.01); this._prep(p, t + (had ? Math.min(1.0, this.fadeT * 0.55) : 0.06)); }
  }
  // render the samples a piece needs one at a time between frames, then start it (so a new song never costs a long frame)
  _prep(p, t0) {
    if (this.off) { p.start(t0); return; }
    const need = p.needs().filter((n) => !this.kits[n]);
    const go = () => { if (this.pl !== p) return; if (need.length) { try { this.kit(need.shift()); } catch (e) { /* made on demand */ } setTimeout(go, 0); } else p.start(Math.max(this.now() + 0.06, t0)); };
    go();
  }
  _phaseOf() { const b = this.G && this.G.flow && this.G.flow.boss; return b && b.alive && b.phase ? Math.max(0, Math.min(2, b.phase | 0)) : 0; }
  // the game's own ducking (pause, cutscenes, the ultimate): v is the old bus level, 0.42 / 0.55 = full
  duck(v, time = 0.2) {
    this.duckV = Math.max(0, Math.min(1, v / 0.42));
    if (!this.ctx) return;
    try { const t = this.now(); for (const g of [this.musDuck, this.musHall, this.musPlate]) g.gain.setTargetAtTime(this.duckV, t, Math.max(0.02, time)); } catch (e) { /* never throws */ }
  }
  _tick() {
    const c = this.ctx; if (!c || !this.live) return;
    try {
      // schedule well ahead of the clock: a long frame (a stage being built) or a throttled timer must not make holes in the music
      const t = this.now(), ahead = this.off ? 0.25 : (typeof document !== 'undefined' && document.hidden) ? 1.6 : this.pl && this.pl.bpm < 100 ? 1.2 : 0.6;
      if (this.pl) this.pl.schedule(t + ahead);
      for (let i = this.old.length - 1; i >= 0; i--) if (t > this.old[i].dead) { this.old[i].free(); this.old.splice(i, 1); }
      this.amb.tick(t);
      if (this.lowHp > 0 && t >= this.beatT) { this.beatT = t + 0.56 + this.lowHp * 0.36; this.sfx('heart', 1, 1); }   // faster as she gets closer to falling
      const G = this.G; if (G && G.paused) this._mixTo(700, 0.8, t);                              // paused: frame() is not called
    } catch (e) { if (!this._w1) { this._w1 = 1; console.warn('[audio] tick', e); } }
  }
  _mixTo(lp, st, t, hp = 20) {
    const f = this.fx;
    if (hp !== f.hp) { this.musHP.frequency.setTargetAtTime(hp, t, hp > f.hp ? 0.05 : 0.3); f.hp = hp; }
    if (Math.abs(Math.log(lp / f.lp)) > 0.04) { this.musLP.frequency.setTargetAtTime(lp, t, lp < f.lp ? 0.05 : 0.22); f.lp = lp; }
    if (Math.abs(st - f.st) > 0.015) { this.musState.gain.setTargetAtTime(st, t, 0.06); f.st = st; }
  }
  // ---------------------------------------------------------------- adaptive: called every frame by the main loop
  frame(G, dt) {
    this.G = G; if (!this.ctx) return;
    if ((this._ft += dt) < 0.07) return;
    const el = this._ft; this._ft = 0;
    try { this._adapt(G, el); } catch (e) { if (!this._w2) { this._w2 = 1; console.warn('[audio] frame', e); } }
  }
  _adapt(G, el) {
    const t = this.now(), p = G.player, play = G.state === 'play', boss = G.flow && G.flow.boss, bA = !!(boss && boss.alive), cine = !!G.cinematic;
    if (this.songName) this._want();
    // ---- how hot the fight is: machines alive, a boss, the lift's altitude
    let n = 0; const es = G.enemies; if (es) for (let i = 0; i < es.length; i++) if (es[i].alive && !es[i].isBoss) n++;
    let tg = !play || this.curId === 'title' || this.curId === 'calm' || bA ? 2 : n >= 4 ? 2 : n >= 1 ? 0.7 + n * 0.33 : cine ? 1.1 : 0.45;   // between waves the beat steps back
    if (this.curId === 'lift' && G.stage) tg = Math.max(tg - 1, 0.5 + (G.stage.alt || 0) * 1.9);
    this.I += (tg - this.I) * Math.min(1, el * (tg > this.I ? 3 : 0.6));
    if (this.pl) { this.pl.setIntensity(this.I, t); if (bA) this.pl.setPhase(Math.max(0, Math.min(2, boss.phase | 0))); }
    if (this.pl) {
      const target = !play || !p ? 0 : G.flow?.ultActive ? 1 :
        Math.min(1, (G.hud?.combo || 0) / 21 + (p.sinceParry < .9 ? .57 : 0) + (bA ? .14 : 0));
      this.pl.heat += (target-this.pl.heat) * (1-Math.exp(-el*(target>this.pl.heat?5:1)));
    }
    // ---- moments: a wave cleared, a boss down, her defeat
    const dead = !!(p && p.dead);
    // (the wave-cleared stinger is asked for by the wave runner itself: an empty field can also mean reinforcements are on their way)
    this._n = n;
    if (boss !== this._boss) { this._boss = boss; this._bA = bA; } else if (this._bA && !bA) { this._bA = false; this.sting('boss'); }
    if (dead && !this._dead) this.sting('defeat');
    this._dead = dead;
    // ---- the mix: slow motion, low health, a held breath when the game ducks, a boss with broken poise
    // The pose slows after the seal. The score keeps concert pitch
    // until control returns, so the last chord can ring through it.
    const ts = G.timeScale === undefined ? 1 : G.timeScale, slow = play && !G.flow?.ultActive && ts < 0.9 ? 0.5 + 0.5 * Math.max(0, ts) : 1, hk = p && p.maxHp ? p.hp / p.maxHp : 1, low = play && !dead && hk < 0.3 && hk > 0;
    let lp = 20000, st = 1;
    if (slow < 1) { const k = (slow - 0.5) * 2; lp = 500 + 19500 * k * k; }
    if (low) { lp = Math.min(lp, 3000); st *= 0.85; }
    if (dead) { lp = Math.min(lp, 600); st *= 0.7; }
    if (this.duckV < 0.6) lp = Math.min(lp, 1200 + 9000 * this.duckV);
    const brk = bA && boss.broken > 0;
    if (G.hitStopT > 0) st *= 0.84;
    this._mixTo(lp, brk ? st * 0.9 : st, t, brk ? 260 : 20);
    if (Math.abs(slow - this.slow) > 0.02) {
      this.slow = slow; const k = Math.pow(slow, 0.8);
      if (this.pl) this.pl.bend(1200 * Math.log2(slow) * 0.6, t, 0.07);
      for (const v of this.all) if (!v.ns) v.s.playbackRate.setTargetAtTime(v.rate * k, t, 0.06);
    }
    this.lowHp = low ? Math.max(0.05, hk / 0.3) : 0;
    // ---- where she is
    const sn = G.stage && G.stage.name;
    this.amb.set(AMB[sn] || 'shibuya', sn === 'stage2' ? G.stage.alt || 0 : 0, t, cine || this.duckV < 0.6 ? 1.3 : 1);
  }
  // ---------------------------------------------------------------- stingers (in the key of the piece that is playing)
  sting(kind) {
    try {
      if (!this.live || !this.channels.bgm) return;
      if (kind === this._sk && this.now() - this._st < 3) return;     // the same stinger asked for twice (by the game and by frame()) plays once
      this._sk = kind; this._st = this.now();
      const c = this.ctx, t = this.now() + 0.04, S = SONGS[this.lastId] || SONGS.title, key = S.key + 12, sc = S.scale, third = sc.includes(3) ? 3 : sc.includes(4) ? 4 : 1;
      const out = this.stg, wet = c.createGain(); wet.gain.value = 0.45; wet.connect(this.musHall);
      const bus = c.createGain(); bus.connect(out); bus.connect(wet);
      const K = (dt, m, v = 0.8, d = 1.2) => kotoNote(this, t + dt, key + m, d, v, bus), B = (dt, m, v = 0.5) => fmNote(this, t + dt, key + m, 2.5, v, FM.bell, bus);
      const P = (dt, ms, d, g) => padChord(this, t + dt, ms.map((m) => key + m), d, { cut: 1600, a: 0.5, r: 1.6, g }, bus);
      if (kind === 'clear') { [0, 7, 12, 19].forEach((m, i) => K(i * 0.075, m, 0.9 + i * 0.12)); B(0.3, 24, 0.55); this.hit('crash', t + 0.3, 0.16, 1.2, bus); this._dip(0.5, t); }
      else if (kind === 'boss') { this.hit('impact', t, 0.9, 1, bus); this.hit('taiko', t, 0.9, 0.8, bus); this.hit('crash', t, 0.35, 0.9, bus); P(0, [-12, 0, 7, 12], 3.2, 0.5); [0, 7, 12, 19, 24].forEach((m, i) => K(0.5 + i * 0.1, m, 0.6 + i * 0.06, 2)); B(1.0, 24, 0.45); fmNote(this, t, key - 24, 4, 0.7, FM.temple, bus); }
      else if (kind === 'defeat') { this.hit('taiko', t, 0.8, 0.7, bus); [7, 5, third, 0].forEach((m, i) => K(0.2 + i * 0.45, m - (i === 3 ? 12 : 0), 0.7, 2)); P(0.1, [-24, -12, -5], 3.4, 0.45); }
      else if (kind === 'results') { [[0, 7, 0.75], [0.5, 7, 0.6], [0.68, 12, 0.85]].forEach(([dt, m, v]) => { K(dt, m, v, 2); B(dt, m + 12, v * 0.5); }); [0, 7, 12, 12 + third, 19].forEach((m, i) => K(1.5 + i * 0.09, m - 12, 0.5, 2)); P(0, [-12, 0, 7], 3.0, 0.4); }
      if (!this.off) setTimeout(() => { try { bus.disconnect(); wet.disconnect(); } catch (e) { /* gone */ } }, 9000);
    } catch (e) { /* never throws */ }
  }
}
