// Probe page (not part of the game bundle): drives the real engine on an OfflineAudioContext with a scripted fake game
// state, measures every bus, and draws waveforms + a spectrogram. Built and run by tools/audio_probe.mjs.
//   #song=battle&secs=40&ev=5:n=5;12:boss=ミカゲ;20:phase=1&storm=5-15&from=0&to=6
//   events: n (machines alive), boss (name), phase, broken, slow (timeScale), hp (0..1), dead, cine, duck, music, sfx (name/vol/pitch/flip), hum (level/speed),
//           sting, alt, paused, stage, state
import { AudioSys } from './audio.js';
import { stats, spectro, wave, fft } from '../../tools/audio_meter.mjs';

const q = {}; for (const kv of location.hash.slice(1).split('&')) { if (!kv) continue; const i = kv.indexOf('='); q[decodeURIComponent(i < 0 ? kv : kv.slice(0, i))] = i < 0 ? '1' : decodeURIComponent(kv.slice(i + 1)); }
const lines = [], log = (s) => { lines.push(s); };
const fakeG = () => ({ state: q.state || 'play', paused: false, cinematic: false, timeScale: 1, act: +(q.act || 1), hitStopT: 0, stage: { name: q.stage || 'stage1', alt: 0 }, enemies: [], flow: { boss: null }, player: { hp: 1000, maxHp: 1000, dead: false, state: 'idle' }, diff: { name: 'normal' } });
const STORM = ['warn', 'shot', 'hit', 'cut1', 'shot', 'eSwing', 'hit', 'parry', 'explode', 'glint', 'cut2', 'kill', 'clash', 'shot', 'stomp', 'hitBig', 'cut3', 'deflect', 'step', 'dodge', 'cut4', 'hit', 'swing', 'cut5', 'hitBig', 'crescent', 'dashCut', 'guardUp'];
function apply(A, G, k, v) {
  if (k === 'n') { G.enemies = Array.from({ length: +v }, () => ({ alive: true, kind: 'trooper' })); }
  else if (k === 'boss') { G.flow.boss = v === '0' ? null : { name: v, alive: true, isBoss: true, hp: 1, maxHp: 1, phase: 0, broken: 0 }; }
  else if (k === 'phase') { if (G.flow.boss) G.flow.boss.phase = +v; } else if (k === 'broken') { if (G.flow.boss) G.flow.boss.broken = +v; }
  else if (k === 'bossdead') { if (G.flow.boss) G.flow.boss.alive = false; }
  else if (k === 'slow') G.timeScale = +v; else if (k === 'hp') G.player.hp = +v * G.player.maxHp; else if (k === 'dead') G.player.dead = v !== '0';
  else if (k === 'cine') G.cinematic = v !== '0'; else if (k === 'duck') A.duck(+v); else if (k === 'music') A.music(v === 'null' ? null : v);
  else if (k === 'sfx') { const [n, vol, p, fl] = v.split('/'); A.sfx(n, vol ? +vol : 1, p ? +p : 1, fl === '1'); } else if (k === 'sting') A.sting(v);
  else if (k === 'hum') { const [l, sp] = v.split('/'); A.setHum(+l, +(sp || 0)); }
  else if (k === 'alt') G.stage.alt = +v; else if (k === 'paused') G.paused = v !== '0'; else if (k === 'stage') G.stage.name = v; else if (k === 'state') G.state = v; else if (k === 'act') G.act = +v;
}
const events = (q.ev || '').split(';').filter(Boolean).map((e) => { const m = e.match(/^([\d.]+):([a-z]+)=?(.*)$/i); return m ? [+m[1], m[2], m[3]] : null; }).filter(Boolean).sort((a, b) => a[0] - b[0]);

async function offline() {
  const secs = +(q.secs || 30), sr = +(q.sr || 44100), ctx = new OfflineAudioContext(8, Math.ceil(secs * sr), sr), mg = ctx.createChannelMerger(8); mg.connect(ctx.destination);
  const tap = (node, ch) => { const st = ctx.createGain(), sp = ctx.createChannelSplitter(2); st.channelCount = 2; st.channelCountMode = 'explicit'; node.connect(st); st.connect(sp); sp.connect(mg, 0, ch); sp.connect(mg, 1, ch + 1); };
  const A = new AudioSys(), G = fakeG(), out = ctx.createGain(); A.vol = +(q.vol || 0.8);
  const t0 = performance.now();
  A.init(ctx, out); if (q.dry) for (const g of A.rets) g.gain.value = 0;   // dry=1: reverbs off, to weigh how wet the mix is
  if (q.wetonly) for (const g of [A.musBus, A.sfxOut, A.ambBus]) g.gain.value = 0;   // wetonly=1: only the reverb returns reach the master
  if (q.noamb) A.ambBus.gain.value = 0;                              // noamb=1: the street is silent (to look at the effects alone)
  tap(out, 0); tap(A.musBus, 2); tap(A.sfxOut, 4); tap(A.ambBus, 6);
  let ei = 0; while (ei < events.length && events[ei][0] <= 0) { apply(A, G, events[ei][1], events[ei][2]); ei++; }
  A.frame(G, 0.1);
  if (q.song && q.song !== 'none') A.music(q.song);
  // solo=pad|bass|arp|drums|<track>: silence every other part of the song (to measure the balance of the arrangement)
  if (q.solo && A.pl) {
    const P = A.pl, parts = { pad: P.padT, bass: P.bass && P.bass.ch, arp: P.arp && P.arp.ch }; for (const k in P.tracks) parts[k] = P.tracks[k].ch;
    for (const k in parts) if (parts[k] && k !== q.solo) { parts[k].gain.value = 0; P.layers = P.layers.filter((L) => L.n !== parts[k]); }
    if (q.solo !== 'drums') { const dummy = ctx.createGain(); P._strip = () => dummy; }
    A.ambBus.gain.value = 0;
  }
  const st = q.storm ? q.storm.split('-').map(Number) : null; let si = 0, sAcc = 0, fT = 0, fN = 0;
  for (let f = 0; f / 30 < secs; f++) {
    const t = f / 30; A.vt = t;
    while (ei < events.length && events[ei][0] <= t) { apply(A, G, events[ei][1], events[ei][2]); ei++; }
    if (st && t >= st[0] && t < st[1]) { sAcc += 1; while (sAcc >= 1) { sAcc -= 1; A.vt = t + (si % 3) * 0.011; A.sfx(STORM[si % STORM.length], 0.5 + ((si * 7) % 6) / 10, 0.8 + ((si * 13) % 9) / 15); si++; } A.vt = t; }
    if (!G.paused) { const a = performance.now(); A.frame(G, 1 / 30); fT += performance.now() - a; fN++; }   // like the game: no frame() while paused
    A._tick();
  }
  log(`end state: song ${A.songName} -> ${A.curId}, player ${A.pl ? `on=${A.pl.on} phase ${A.pl.phase} bpm ${A.pl.bpm} section ${A.pl.form[A.pl.fi]} step ${A.pl.step} nextT ${A.pl.nextT.toFixed(2)}` : 'none'}, intensity ${A.I.toFixed(2)}, ambience ${A.amb.id}, duck ${A.duckV.toFixed(2)}, slow ${A.slow.toFixed(2)}`);
  const sched = performance.now() - t0, buf = await ctx.startRendering(), total = performance.now() - t0;
  const ch = (i) => buf.getChannelData(i), names = ['master', 'music', 'sfx', 'ambience'], S = {};
  log(`${q.song || 'no song'}  ${secs}s @${sr}  vol ${A.vol}  scheduled in ${sched.toFixed(0)} ms, rendered in ${(total - sched).toFixed(0)} ms  nodes made ${A.nodes}  sfx voices left ${A.all.length}  frame() ${(fT / fN * 1000).toFixed(1)} µs avg`);
  log('bus        peak    rms   lufs  crest      dc  clip  silence(at)   low% mid% high%');
  names.forEach((n, i) => { const s = S[n] = stats([ch(i * 2), ch(i * 2 + 1)], sr); log(`${n.padEnd(9)} ${String(s.peak).padStart(6)} ${String(s.rms).padStart(6)} ${String(s.lufs).padStart(6)} ${String(s.crest).padStart(5)} ${String(s.dc).padStart(8)} ${String(s.clipped).padStart(4)}  ${String(s.silence).padStart(5)} (${s.silenceAt})   ${String(s.low).padStart(3)}  ${String(s.mid).padStart(3)}  ${String(s.high).padStart(3)}`); });
  // per-second loudness of the master, to see the shape of the piece and find empty bars
  const L = ch(0), Rr = ch(1); let row = 'master rms per second: ';
  for (let s = 0; s < Math.floor(secs); s++) { let e = 0; for (let i = s * sr; i < (s + 1) * sr; i++) e += L[i] * L[i] + Rr[i] * Rr[i]; row += Math.round(10 * Math.log10(Math.max(1e-10, e / (2 * sr)))) + ' '; }
  log(row);
  // win=a-b,c-d: level of the master inside time windows, in four bands (dBFS RMS): to see what stands out of what
  for (const w of (q.win || '').split(',').filter(Boolean)) {
    const [a, b] = w.split('-').map(Number), N = 2048, re = new Float32Array(N), im = new Float32Array(N), band = [0, 0, 0, 0]; let frames = 0;
    for (let o = Math.floor(a * sr); o + N <= Math.floor(b * sr); o += N / 2) { for (let i = 0; i < N; i++) { re[i] = (L[o + i] + Rr[o + i]) * 0.5 * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); im[i] = 0; } fft(re, im); for (let k = 1; k < N / 2; k++) { const f = k * sr / N; band[f < 250 ? 0 : f < 2000 ? 1 : f < 8000 ? 2 : 3] += (re[k] * re[k] + im[k] * im[k]); } frames++; }
    const d = (x) => (10 * Math.log10(Math.max(1e-12, x * 2 / (frames * N * N * 0.375)))).toFixed(1);
    log(`window ${a}-${b}s  bands dBFS: <250 Hz ${d(band[0])}   250-2k ${d(band[1])}   2k-8k ${d(band[2])}   >8k ${d(band[3])}   total ${d(band[0] + band[1] + band[2] + band[3])}`);
  }
  // ---- picture
  const cv = document.getElementById('c'), W = cv.width = innerWidth, H = cv.height = innerHeight, g = cv.getContext('2d');
  const from = Math.max(0, +(q.from || 0)), to = Math.min(secs, +(q.to || secs)), i0 = Math.floor(from * sr), i1 = Math.floor(to * sr);
  const mono = (a, b) => { const o = new Float32Array(i1 - i0); for (let i = i0; i < i1; i++) o[i - i0] = (a[i] + b[i]) * 0.5; return o; };
  const put = (rgba, w, h, x, y) => g.putImageData(new ImageData(rgba, w, h), x, y);
  const hW = 110, hS = H - 4 * hW - 20; let y = 0;
  const m = mono(ch(0), ch(1)); put(wave(m, W, hW), W, hW, 0, y); y += hW;
  put(spectro(m, sr, W, hS, to - from > 12 ? 8192 : 4096), W, hS, 0, y); const yS = y; y += hS;
  [[2, [255, 170, 90]], [4, [140, 255, 150]], [6, [200, 160, 255]]].forEach(([c, col]) => { put(wave(mono(ch(c), ch(c + 1)), W, hW, col), W, hW, 0, y); y += hW; });
  g.font = '12px monospace'; g.fillStyle = '#fff'; g.textBaseline = 'top';
  g.fillText(`MASTER  ${q.song || ''}  ${from}-${to}s   peak ${S.master.peak} dBFS  rms ${S.master.rms}  ${S.master.lufs} LUFS  crest ${S.master.crest}  low/mid/high ${S.master.low}/${S.master.mid}/${S.master.high}%  clipped ${S.master.clipped}`, 6, 4);
  ['music', 'sfx', 'ambience'].forEach((n, i) => g.fillText(`${n.toUpperCase()}  peak ${S[n].peak}  rms ${S[n].rms}  ${S[n].lufs} LUFS`, 6, yS + hS + i * hW + 4));
  for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) { const yy = yS + (1 - Math.log(f / 30) / Math.log(Math.min(20000, sr / 2) / 30)) * (hS - 1); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, yy, 8, 1); g.fillText(f >= 1000 ? f / 1000 + 'k' : String(f), 10, yy - 6); }
  for (let s = Math.ceil(from); s < to; s += Math.max(1, Math.round((to - from) / 40))) { const x = (s - from) / (to - from) * W; g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x, yS + hS - 8, 1, 8); g.fillText(String(s), x + 2, yS + hS - 14); }
  y += 2; g.fillStyle = '#9ab'; g.fillText(lines[0], 6, y);
  window.__probe = { lines, json: S };
}

// live stress test on a real AudioContext: a boss theme plus 30 sounds a second, watching that nothing grows without bound
async function live() {
  const A = new AudioSys(), G = fakeG(), secs = +(q.secs || 10); A.init(); await new Promise((r) => setTimeout(r, 300));
  log(`live: context ${A.ctx ? A.ctx.state : 'none'}, sample rate ${A.ctx && A.ctx.sampleRate}`);
  G.flow.boss = { name: q.boss || '土蜘蛛', alive: true, phase: 0, broken: 0 }; A.frame(G, 0.1); A.music(q.live === '1' ? 'boss' : q.live);
  let si = 0, peakV = 0, n0 = A.nodes; const t0 = performance.now(), rows = [];
  await new Promise((done) => {
    const iv = setInterval(() => {
      const el = (performance.now() - t0) / 1000;
      A.frame(G, 1 / 60);
      const want = Math.floor(el * 30); while (si < want && el < secs) { A.sfx(STORM[si % STORM.length], 0.5 + ((si * 7) % 6) / 10, 0.8 + ((si * 13) % 9) / 15); si++; }
      peakV = Math.max(peakV, A.all.length);
      if (rows.length < Math.floor(el * 2)) rows.push(`t=${el.toFixed(1)}s  ctx ${A.ctx.currentTime.toFixed(2)}  sfx voices ${A.all.length}  nodes made ${A.nodes - n0}  song ${A.curId} step ${A.pl ? A.pl.step : '-'}  pad srcs tracked ${A.pl ? A.pl.live.length : 0}  heap ${performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(1) + ' MB' : '?'}`);
      if (el > secs + 2.5) { clearInterval(iv); done(); }
    }, 16);
  });
  rows.forEach((r, i) => { if (i % 4 === 0 || i >= rows.length - 5) log(r); });
  log(`sounds requested ${si}, most sfx voices at once ${peakV}, left after 2.5 s of quiet: ${A.all.length}`);
  // frame() cost
  for (const [label, dt] of [['throttled path', 0.001], ['adapt path', 0.08]]) { const N = 20000, a = performance.now(); for (let i = 0; i < N; i++) A.frame(G, dt); log(`frame() ${label}: ${((performance.now() - a) / N * 1000).toFixed(2)} µs per call`); }
  let bytes = 0; for (const k in A.bufs) for (const b of A.bufs[k] || []) if (b) bytes += b.length * 4 * b.numberOfChannels; for (const k in A.kits) bytes += A.kits[k].length * 4;
  log(`buffers held: ${(bytes / 1048576).toFixed(2)} MB (sfx ${Object.keys(A.bufs).length} names, kit ${Object.keys(A.kits).length})`);
  window.__probe = { lines };
}
(q.live ? live() : offline()).catch((e) => { lines.push('PROBE ERROR ' + e.message + '\n' + e.stack); window.__probe = { lines }; }).then(() => { window.__probeDone = true; });
