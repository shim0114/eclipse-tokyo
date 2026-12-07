// How the parry answers, measured: a bot stands in front of a duel knight, presses the guard at a chosen moment relative to every
// glint, and what the blow did is counted. The same script runs on any build, so two builds can be compared press for press.
// usage: node parry_probe.mjs <html> <knight> [--secs=150] [--dt=0.0166667] [--phaseAt=50,100] [--offsets=-0.1,-0.05,0,...]
//        [--decoy=0.3]   an extra press this long BEFORE each glint (the honest press then comes 0.05 s after the glint)
//        [--hold=1]      the guard is simply held
import { createRequire } from 'module';
import path from 'path';
const require = createRequire(import.meta.url);
import { chromium } from '../lib/pw.mjs';
const [file, knight, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const secs = +(opt.secs || 150), dt = +(opt.dt || 1 / 60), phaseAt = (opt.phaseAt || '50,100').split(',').map(Number);
const offsets = (opt.offsets || '-0.15,-0.1,-0.05,0,0.05,0.1,0.15,0.2,0.25,0.3,0.35,0.4,0.45').split(',').map(Number);
const decoy = opt.decoy !== undefined ? +opt.decoy : null, hold = !!opt.hold;
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ path: path.resolve('vendor/three.min.js'), contentType: 'application/javascript' }));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate(() => { const G = window.__G; if (G.flow.enterLobby) G.flow.enterLobby(true); });
await page.waitForTimeout(1500);
await page.evaluate(({ knight, dt, phaseAt, offsets, decoy, hold }) => {
  const G = window.__G; window.G = G; G.noDRS = true; G.tutDone = true; G.duels.start(knight);
  const S = window.__probe = { t: 0, glints: [], hits: [], presses: [], toasts: [], frames: [], n: 0, cost: 0, steps: 0 };
  const toast = G.hud.toast.bind(G.hud); G.hud.toast = (s, ...a) => { S.toasts.push([+S.t.toFixed(3), s]); return toast(s, ...a); };
  G.noRender = true; G.fixedDt = dt;
  const inp = G.input, p = G.player; let held = false, pressUntil = -1; const queue = [];
  const set = (v) => { if (held !== v) { inp._set('guard', 'probe', v); held = v; } };
  const onGlint = G.vfx.onGlint; G.vfx.onGlint = (pos, lead, tag) => {
    const boss = G.enemies.find((e) => e.duel) || G.flow.boss, a = boss?.art?.active, st = boss?.art?.step;
    const first = !(S.lastGlint > S.t - 1.0); S.lastGlint = S.t;
    S.glints.push({ t: S.t, lead, tag, off: S.nextOff, phase: boss?.phase, kind: a?.kind, label: a?.label || a?.name, wind: st?.wind, first, lastWindStart: S.windStart, planned: S.planned });
    S.planned = false;
    return onGlint(pos, lead, tag);
  };
  const tryHit = p.tryHit.bind(p); p.tryHit = (o) => { const st = p.state, gT = p.guardT, kA = p.keenAge, lock = p.keenLock; const r = tryHit(o); S.hits.push({ t: S.t, r, keen: !!o.keen, proj: !!o.projectile, unb: !!o.unblockable, late: !!o._late, st, gT: +gT.toFixed(3), kA: +Math.min(9, kA).toFixed(3), lock: +lock.toFixed(3) }); return r; };
  G.dbgHook = () => {
    if (G.state !== 'play') return;
    const boss = G.enemies.find((e) => e.duel) || (G.flow.boss && G.flow.boss.alive ? G.flow.boss : null); if (!boss) return;
    S.t += dt; if (p.maxHp < 1e5) p.maxHp = 1e5; p.hp = Math.max(p.hp, 5e4);
    if (boss.phase === 0 && S.t > phaseAt[0]) boss.hp = Math.min(boss.hp, boss.maxHp * .6);
    if (boss.phase === 1 && S.t > phaseAt[1]) boss.hp = Math.min(boss.hp, boss.maxHp * .3);
    if (boss.hp < boss.maxHp * .12) boss.hp = boss.maxHp * .2;
    // what she is doing: a white cut being wound (its glint is pending), acting a recovery, or neither
    const pending = boss.cueT > 0, name = boss.anim.name, acting = !!boss.art?.recoverClips?.includes(name) || name === boss.art?.reelClip;
    if (pending && !S.wasPending) {
      S.windStart = S.t; const gl = S.t + boss.cueT;
      if (!hold && boss.cueTag === 'keen') {
        if (decoy !== null) { queue.push({ at: gl - decoy, why: 'decoy' }); queue.push({ at: gl + 0.05, why: 'answer' }); S.nextOff = 0.05; }
        else { S.nextOff = offsets[S.n++ % offsets.length]; queue.push({ at: gl + S.nextOff, why: 'answer' }); }
        S.planned = true;
      }
    }
    S.wasPending = pending;
    S.inString = !!boss.art?.active && boss.state !== 'idle' && boss.state !== 'recover';
    if (acting) S.lastActing = S.t;
    // blade tip speed (cm/s), in her own frame of travel
    let sp = 0;
    if (boss.h.bladeWorld && boss.h.sword) { const base = S._b0 || (S._b0 = p.pos.clone()), tip = S._t0 || (S._t0 = p.pos.clone()); boss.h.bladeWorld(base, tip); if (S._tip) sp = Math.hypot(tip.x - S._tip.x - (boss.pos.x - S._bx), tip.y - S._tip.y, tip.z - S._tip.z - (boss.pos.z - S._bz)) / dt * 100; S._tip = (S._tip || tip.clone()).copy(tip); S._bx = boss.pos.x; S._bz = boss.pos.z; }
    S.frames.push([+S.t.toFixed(3), boss.phase, boss.state, boss.art?.active?.kind || '-', name, pending ? 1 : 0, acting ? 1 : 0, Math.round(sp), +(S.lastActing || 0).toFixed(3)]);
    // stand in front of her, inside her reach
    const fy = G.cam.forwardYaw, dx = boss.pos.x - p.pos.x, dz = boss.pos.z - p.pos.z, d = Math.hypot(dx, dz), rel = Math.atan2(dx, dz) - fy;
    inp.move.x = 0; inp.move.y = 0; if (d > 2.6) { inp.move.x = -Math.sin(rel); inp.move.y = -Math.cos(rel); }
    if (hold) { set(true); return; }
    for (let i = queue.length - 1; i >= 0; i--) if (S.t >= queue[i].at - 1e-6) { S.presses.push({ t: S.t, why: queue[i].why }); queue.splice(i, 1); pressUntil = S.t + 0.05; }
    set(S.t < pressUntil);
  };
}, { knight, dt, phaseAt, offsets, decoy, hold });
const t0 = Date.now();
while (true) { await page.waitForTimeout(1500); const t = await page.evaluate(() => window.__probe.t); if (t >= secs || Date.now() - t0 > 900000) break; }
const S = await page.evaluate(() => { const S = window.__probe; return { t: S.t, glints: S.glints, hits: S.hits, presses: S.presses, toasts: S.toasts, frames: S.frames }; });
await browser.close();
// ---- what each glint came to
const keenGl = S.glints.filter((g) => g.tag === 'keen');
const rows = keenGl.map((g, i) => {
  const next = keenGl[i + 1]?.t ?? 1e9, end = Math.min(next - 1e-4, g.t + g.lead + 0.3);
  const hs = S.hits.filter((h) => h.keen && !h.proj && h.t >= g.t - 1e-6 && h.t <= end);
  const res = hs.map((h) => h.r);
  const out = res.includes('parried') ? 'parried' : res.includes('blocked') ? 'blocked' : res.includes('hit') ? 'hit' : res.includes('dodged') ? 'dodged' : res.length ? res[res.length - 1] : 'none';
  const first = hs.find((h) => !h.late);
  return { ...g, out, blowAfter: first ? +(first.t - g.t).toFixed(3) : null };
});
const tab = {};
const odd = rows.filter((r) => r.planned && !['parried', 'blocked', 'hit', 'none'].includes(r.out));
for (const r of rows) { if (r.out === 'none' || !r.planned) continue; const k = decoy !== null ? 'decoy ' + decoy : hold ? 'hold' : r.off.toFixed(2); (tab[k] = tab[k] || { parried: 0, blocked: 0, hit: 0, other: 0 })[['parried', 'blocked', 'hit'].includes(r.out) ? r.out : 'other']++; }
console.log(`== ${path.basename(file)} / ${knight}: ${S.t.toFixed(0)} s, ${keenGl.length} keen glints (${rows.filter((r) => r.out === 'none').length} met nothing), dt ${dt.toFixed(4)}`);
console.log('press after glint (s) : parried / blocked / hit');
for (const k of Object.keys(tab).sort((a, b) => parseFloat(a) - parseFloat(b))) { const v = tab[k]; console.log(`  ${k.padStart(6)} : ${String(v.parried).padStart(3)} / ${String(v.blocked).padStart(3)} / ${String(v.hit).padStart(3)}${v.other ? ' / other ' + v.other : ''}`); }
const leads = rows.filter((r) => r.blowAfter !== null).map((r) => r.blowAfter).sort((a, b) => a - b);
if (odd.length) console.log('other outcomes:', JSON.stringify(odd.reduce((m, r) => (m[r.out] = (m[r.out] || 0) + 1, m), {})));
if (leads.length) console.log(`glint -> blow: min ${leads[0]}, median ${leads[leads.length >> 1]}, max ${leads[leads.length - 1]} s (n ${leads.length})`);
// ---- how long before each string's first glint she was still acting a recovery, and how long that cut was wound
const firsts = rows.filter((r) => r.first);
const calmGap = firsts.map((r) => { const f = S.frames; let lastAct = 0; for (let i = f.length - 1; i >= 0; i--) if (f[i][0] <= r.t) { lastAct = f[i][8]; break; } return { wind: r.lastWindStart !== undefined ? +(r.t - r.lastWindStart).toFixed(2) : null, sinceActing: lastAct ? +(r.t - lastAct).toFixed(2) : null }; });
const q = (a, f) => { const s = a.filter((x) => x !== null).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * f))] : null; };
console.log(`first cut of a string (n ${firsts.length}): wound before its glint — p10 ${q(calmGap.map((c) => c.wind), .1)}, median ${q(calmGap.map((c) => c.wind), .5)} s;  her acted recovery ended before that glint — p10 ${q(calmGap.map((c) => c.sinceActing), .1)}, median ${q(calmGap.map((c) => c.sinceActing), .5)} s; within 0.6 s: ${calmGap.filter((c) => c.sinceActing !== null && c.sinceActing < 0.6).length}`);
// ---- blade speed while no cut is being wound and none is in flight
const calm = S.frames.filter((f) => !f[5] && (f[2] === 'idle' || f[2] === 'recover')), sp = calm.map((f) => f[7]).sort((a, b) => a - b);
if (sp.length) console.log(`blade tip while she is not striking (${(calm.length * dt).toFixed(0)} s): median ${sp[sp.length >> 1]} cm/s, p90 ${sp[Math.floor(sp.length * .9)]}, p99 ${sp[Math.floor(sp.length * .99)]}; time above 150 cm/s: ${(sp.filter((v) => v > 150).length * dt).toFixed(1)} s`);
{ // where the blade's motion is, by what she is doing
  const cat = (f) => f[5] ? 'winding a white cut (before its glint)' : f[6] ? 'acting a recovery' : f[2] === 'recover' ? 'recovering, not acting' : f[2] === 'idle' ? 'idle (between strings)' : 'other (' + f[2].replace(/^art[A-Z][a-z]+/, '') + ')';
  const by = {}; for (const f of S.frames) { const k = cat(f); (by[k] = by[k] || []).push(f[7]); }
  for (const k of Object.keys(by).sort()) { const v = by[k].sort((a, b) => a - b); console.log(`  ${k.padEnd(40)} ${(v.length * dt).toFixed(1).padStart(6)} s  blade median ${String(v[v.length >> 1]).padStart(5)} cm/s, p90 ${String(v[Math.floor(v.length * .9)]).padStart(5)}; above 150 cm/s ${(v.filter((x) => x > 150).length * dt).toFixed(1)} s`); }
}
{ // how still her blade is just before a string begins: the 0.3 s before she leaves idle / recovery for a wind-up
  const F = S.frames, before = [], during = [];
  for (let i = 1; i < F.length; i++) if (/Wind$/.test(F[i][2]) && (F[i - 1][2] === 'idle' || F[i - 1][2] === 'recover')) {
    const t0 = F[i][0]; let a = 0, n = 0, b = 0, m = 0;
    for (let j = i - 1; j >= 0 && F[j][0] >= t0 - 0.3; j--) { a += F[j][7]; n++; }
    for (let j = i; j < F.length && F[j][0] < t0 + 0.2; j++) { b += F[j][7]; m++; }
    if (n > 6 && m > 6) { before.push(a / n); during.push(b / m); }
  }
  const med = (v) => { const q = v.slice().sort((x, y) => x - y); return q.length ? Math.round(q[q.length >> 1]) : null; };
  console.log(`strings begun from rest: ${before.length}; blade speed in the 0.3 s before the wind-up begins — median ${med(before)} cm/s (above 100 cm/s in ${before.filter((v) => v > 100).length}); in its first 0.2 s — median ${med(during)} cm/s`);
}
const why = {}; for (const [, s] of S.toasts) if (/早い|遅い|乱れ|受け —/.test(s)) why[s] = (why[s] || 0) + 1;
console.log('told why:', JSON.stringify(why));
if (opt.json) { const fs = require('fs'); fs.writeFileSync(opt.json, JSON.stringify({ rows, toasts: S.toasts, presses: S.presses })); }
if (errors.length) console.log('ERRORS', errors.slice(0, 3));
