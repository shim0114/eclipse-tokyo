// A knight's motion as a strip of frames: one scenario, N cells, each cell the figure alone seen from a camera that keeps its
// place in the world (so a turn shows as a turn), a fixed step of game time apart.
// usage: node strip.mjs <html> <knight> <out-prefix> --sc=recover,reel,idle,back,turn [--n=14] [--every=4] [--cell=200] [--phase=0] [--cam=35]
import path from 'path';
import fs from 'fs';
import { chromium } from '../lib/pw.mjs';
const [file, knight, out, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const N = +(opt.n || 14), every = +(opt.every || 4), cell = +(opt.cell || 200), camYaw = +(opt.cam || 35), phase = +(opt.phase || 0);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
const logs = []; page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
await page.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ path: path.resolve('vendor/three.min.js'), contentType: 'application/javascript' }));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 240000, polling: 200 });
await page.evaluate(({ knight, phase }) => {
  const G = window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noEstablish = true;
  G.duels.start(knight); G.noRender = true; G.fixedDt = 1 / 30;
  window.__st = { want: null, frames: 0, done: true };
  G.dbgHook = () => {
    const p = G.player, b = G.flow.boss; if (!b) return;
    if (p.maxHp < 1e5) p.maxHp = 1e5; p.hp = 1e5; p.invuln = 9; p.control = false;
    const S = window.__st; if (!S.run || S.done) { if (G.state === 'play' && !G.cinematic && b.state !== 'wait' && !S.run) { b.cool = 9; } return; }
    const R = S.run;
    if (R.tick) R.tick(R.f, b, p);
    { // how much of her moves, body-relative: mean speed (cm/s) of the head, sword hand, blade tip, hips and feet
      const M = R.m || (R.m = { last: null, sum: [0, 0, 0, 0, 0, 0], n: 0, v: new THREE.Vector3(), a: new THREE.Vector3(), z: new THREE.Vector3() });
      const h = b.h, pts = [];
      for (const bn of ['head', 'handR', null, 'hips', 'footL', 'footR']) {
        if (bn === null) { h.bladeWorld(M.a, M.z); pts.push([M.z.x - b.pos.x, M.z.y, M.z.z - b.pos.z]); continue; }
        let bone = null; try { bone = h.rig.b(bn); } catch (e) { bone = null; }
        if (!bone) { pts.push([0, 0, 0]); continue; }
        bone.getWorldPosition(M.v); pts.push([M.v.x - b.pos.x, M.v.y, M.v.z - b.pos.z]);
      }
      if (M.last && R.f > 2) { for (let i = 0; i < 6; i++) M.sum[i] += Math.hypot(pts[i][0] - M.last[i][0], pts[i][1] - M.last[i][1], pts[i][2] - M.last[i][2]) * 30 * 100; M.n++; }
      M.last = pts; R.motion = M.sum.map((x) => +(x / Math.max(1, M.n)).toFixed(1));
      // (and how far under the floor the blade's point goes at its lowest, in cm: 0 = never)
      const gy = G.stage.groundY || 0; R.under = Math.max(R.under || 0, (gy - M.z.y) * 100, (gy - M.a.y) * 100);
      // (and for how long her sword is out of her guard: its point more than 30 cm from where the ready stance holds it,
      // in her own frame — the ready stance's point is taken in the 'idle' scenario, which has to be run first)
      { const yw = b.h.group.rotation.y, c = Math.cos(yw), sn = Math.sin(yw), dx = M.z.x - b.pos.x, dz = M.z.z - b.pos.z, tip = [dx * c - dz * sn, M.z.y - b.pos.y, dx * sn + dz * c];
        if (R.sc === 'idle') { const g = window.__guardTip || (window.__guardTip = { s: [0, 0, 0], n: 0 }); if (R.f > 20) { for (let i = 0; i < 3; i++) g.s[i] += tip[i]; g.n++; } }
        else if (window.__guardTip && window.__guardTip.n) { const g = window.__guardTip, d = Math.hypot(tip[0] - g.s[0] / g.n, tip[1] - g.s[1] / g.n, tip[2] - g.s[2] / g.n);
          if (b.state === 'recover') { { const q = M.q || (M.q = new THREE.Quaternion()), up = M.up || (M.up = new THREE.Vector3()); b.h.rig.b('chest').getWorldQuaternion(q); up.set(0, 1, 0).applyQuaternion(q); const lean = Math.asin(Math.max(-1, Math.min(1, up.x * Math.sin(yw) + up.z * Math.cos(yw)))) * 180 / Math.PI; if (tip[1] < g.s[1] / g.n - .3 || d > .3) R.leanMax = Math.max(R.leanMax ?? -99, lean); R.leanAll = Math.max(R.leanAll ?? -99, lean); }
            R.rec = (R.rec || 0) + 1 / 30; if (d > .3) { R.out = (R.out || 0) + 1 / 30; R.outLast = R.rec; } R.low = (R.low || 0) + (tip[1] < g.s[1] / g.n - .3 ? 1 / 30 : 0); } } }
    }
    if (R.f % R.every === 0 && R.i < R.n) {
      const yawRel = (R.cam * Math.PI / 180 + R.yaw0 - b.h.group.rotation.y) * 180 / Math.PI;
      G.dbgSheet(b.h, { cell: R.cell, figure: true, yaws: [yawRel], tall: 1.95 });
      const src = document.getElementById('dbg-sheet'); let cv = document.getElementById('strip');
      if (!cv) { cv = document.createElement('canvas'); cv.id = 'strip'; document.body.appendChild(cv); }
      if (R.i === 0) { cv.width = src.width * R.n; cv.height = src.height; }
      cv.getContext('2d').drawImage(src, R.i * src.width, 0);
      R.log.push([R.f, b.state, b.anim.name, +(b.anim.time || 0).toFixed(2), +Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z).toFixed(2)].join('/'));
      R.i++;
    }
    R.f++; if (R.i >= R.n) S.done = true;
  };
  window.__go = (sc, n, every, cell, cam) => {
    const b = G.flow.boss, p = G.player, S = window.__st, a = b.art;
    a.reset(); b.set('idle'); b.cool = 9; b.vel.set(0, 0, 0); b.broken = 0; b.poise = b.maxPoise;
    const put = (d, ang = 0) => { const y = b.yaw + ang; p.place(b.pos.x + Math.sin(y) * d, b.pos.z + Math.cos(y) * d, y + Math.PI); };
    let tick = null;
    if (sc === 'recover') { put(3.0); a.recoverN = -1; a.finish(1.7); }
    else if (sc === 'recoverB') { put(3.0); a.recoverN = 0; a.finish(1.7); }
    else if (sc === 'recoverLong') { put(3.0); a.finish(2.6); }
    else if (sc === 'recoverShort') { put(3.0); a.recoverN = -1; a.finish(1.2); }
    else if (sc === 'reel') { put(2.4); a.finish(a.parryReward || 2.0, true); }
    else if (sc === 'idle') { put(2.6); tick = () => { b.cool = 9; }; }
    else if (sc === 'broken') { put(2.4); b.breakPoise(); }
    else if (sc === 'wind') { put(2.6); b.cool = 0; }
    else if (sc === 'back') { put(1.1); tick = () => { b.cool = 9; }; }
    else if (sc === 'turn') { put(3.0); a.finish(2.6); tick = (f) => { if (f === 6) put(3.0, 1.5); }; }
    else if (sc === 'hit') { put(2.2); a.finish(2.2); tick = (f) => { if (f === 12 || f === 26) { b.presence.flinch(f === 26, 1); b.vel.set(-Math.sin(b.yaw) * 1.2, 0, -Math.cos(b.yaw) * 1.2); } }; }
    S.run = { f: 0, i: 0, n, every, cell, cam, yaw0: b.yaw, tick, log: [], sc }; S.done = false;
  };
}, { knight, phase });
const sleep = (ms) => page.waitForTimeout(ms);
for (let i = 0; i < 300; i++) { await sleep(150); if (await page.evaluate("G.state === 'play' && G.duels.screen === 'fight' && !G.cinematic && G.flow.boss.state !== 'wait'")) break; }
if (phase) { await page.evaluate((ph) => { const b = G.flow.boss; b.phase = ph; b.forms?.setPhase?.(ph); }, phase); await sleep(300); }
for (const sc of (opt.sc || 'recover').split(',')) {
  await page.evaluate(([sc, n, every, cell, cam]) => window.__go(sc, n, every, cell, cam), [sc, N, every, cell, camYaw]);
  for (let i = 0; i < 400; i++) { await sleep(150); if (await page.evaluate('window.__st.done')) break; }
  const data = await page.evaluate("document.getElementById('strip').toDataURL('image/png')");
  fs.writeFileSync(`${out}_${knight}_${sc}.png`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(sc.padEnd(12), 'cm/s head,hand,tip,hips,footL,footR:', JSON.stringify(await page.evaluate('window.__st.run.motion')), 'blade under floor (cm):', (await page.evaluate('window.__st.run.under')).toFixed(1), await page.evaluate("(()=>{const R=window.__st.run;return R.rec?` | recovery ${R.rec.toFixed(2)} s: sword out of guard ${(R.out||0).toFixed(2)} s (until ${(R.outLast||0).toFixed(2)} s), point 30 cm or more below guard ${(R.low||0).toFixed(2)} s; chest lean forward, most: ${(R.leanMax??-99)>-90?R.leanMax.toFixed(1):'-'} deg while the sword is out of guard, ${(R.leanAll??0).toFixed(1)} over the recovery`:''})()"), opt.v ? (await page.evaluate('window.__st.run.log')).join('  ') : '');
}
if (logs.length) console.log(logs.slice(0, 5).join('\n'));
await browser.close();
