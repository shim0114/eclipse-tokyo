// One figure as it stands, from a front quarter and in profile.
// usage: node pose_sheet.mjs <html> <out.png> --who=select:<knight> | fight:<knight> | player:<clip>  [--cell=420] [--after=2.5]
//   fight: the knight is kept from attacking (cool) and drawn `after` seconds into the fight; --parried=1: after her cut was turned
import path from 'path';
import fs from 'fs';
import { chromium } from '../lib/pw.mjs';
const [file, out, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const [mode, name] = (opt.who || 'select:tsubaki').split(':'), cell = +(opt.cell || 420), after = +(opt.after || 2.5);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate(() => { const G = window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noEstablish = true; G.noRender = true; G.fixedDt = 1 / 30; });
await page.waitForTimeout(1500);
await page.evaluate(({ mode, name, after, at, phase }) => {
  const S = window.__ps = { t: 0, ready: false };
  if (mode === 'select') { G.duels.open(); G.duels.select(name); }
  else if (mode === 'fight') G.duels.start(name);
  else { G.flow.openViewer(); G.player.viewPose = name; G.player.anim.play(name, { blend: 0, force: true }); }
  G.dbgHook = () => {
    const b = mode === 'player' ? G.player : (G.duels.boss || G.enemies.find((e) => e.duel) || G.flow.boss); if (!b) return;
    if (mode === 'fight') { if (G.state !== 'play' || G.cinematic || b.state === 'wait') return; b.cool = 9; G.player.invuln = 9; G.player.control = false; if (phase && !S.ph) { S.ph = 1; b.phase = phase; b.forms?.setPhase?.(phase); } }
    S.t += 1 / 30; S.clip = b.anim.name; S.state = b.state; if (S.t > after && !at) S.ready = true;
    if (at && S.t > 3.5 && !S.ready) { const q = new THREE.Quaternion(), up = new THREE.Vector3(), f = new THREE.Vector3(0, 0, 1).applyQuaternion(b.h.group.getWorldQuaternion(new THREE.Quaternion())); b.h.rig.b('chest').getWorldQuaternion(q); up.set(0, 1, 0).applyQuaternion(q); const d = Math.asin(Math.max(-1, Math.min(1, up.dot(f)))) * 180 / Math.PI;
      if (S.t < after) { S.lo = Math.min(S.lo ?? 99, d); S.hi = Math.max(S.hi ?? -99, d); } else if ((at === 'back' && d <= S.lo + .4) || (at === 'fwd' && d >= S.hi - .4) || S.t > after + 9) { S.ready = true; S.atLean = d; G.fixedDt = 1e-6; } }
    if (S.t > 3.5 && (mode !== 'fight' || (b.state === 'idle' && /Ready|^ready$/.test(b.anim.name)))) { const rig = b.h.rig, q = new THREE.Quaternion(), up = new THREE.Vector3(), f = new THREE.Vector3(0, 0, 1).applyQuaternion(b.h.group.getWorldQuaternion(new THREE.Quaternion()));
      for (const n of ['hips', 'chest', 'head']) { rig.b(n).getWorldQuaternion(q); up.set(0, 1, 0).applyQuaternion(q); const d = Math.asin(Math.max(-1, Math.min(1, up.dot(f)))) * 180 / Math.PI; const R = (S.range || (S.range = {}))[n] || (S.range[n] = [99, -99]); R[0] = Math.min(R[0], d); R[1] = Math.max(R[1], d); } }
  };
}, { mode, name, after, at: opt.at || '', phase: +(opt.phase || 0) });
for (let i = 0; i < 300; i++) { await page.waitForTimeout(250); if (await page.evaluate('window.__ps.ready')) break; }
const info = await page.evaluate(({ mode, cell, yaws, clip, body }) => {
  const b = mode === 'player' ? G.player : (G.duels.boss || G.enemies.find((e) => e.duel) || G.flow.boss);
  if (body) { const [bu, hi] = body.split(',').map(Number); G.bodyMode.bust = bu; G.bodyMode.hip = hi; G.setDynamic(false); b.h.update(1e-6, G.stage.groundY || 0); }
  if (clip) { G.fixedDt = 1e-6; b.anim.play(clip, { blend: 0, force: true }); b.anim.update(.25); b.h.update(1e-6, G.stage.groundY || 0); }
  G.dbgSheet(b.h, { cell, figure: true, yaws, tall: 1.95 });
  const rig = b.h.rig, e = new THREE.Euler(), q = new THREE.Quaternion(), up = new THREE.Vector3();
  const lean = (n) => { const B = rig.b(n); B.getWorldQuaternion(q); up.set(0, 1, 0).applyQuaternion(q); const f = new THREE.Vector3(0, 0, 1).applyQuaternion(b.h.group.getWorldQuaternion(new THREE.Quaternion())); return +(Math.asin(Math.max(-1, Math.min(1, up.dot(f)))) * 180 / Math.PI).toFixed(1); };
  return { clip: window.__ps.clip, state: window.__ps.state, leanDeg: { hips: lean('hips'), chest: lean('chest'), head: lean('head') }, png: document.getElementById('dbg-sheet').toDataURL('image/png') };
}, { mode, cell, yaws: (opt.yaws || '-40,75').split(',').map(Number), clip: opt.clip || '', body: opt.body || '' });
fs.writeFileSync(out, Buffer.from(info.png.split(',')[1], 'base64'));
const range = await page.evaluate('window.__ps.range');
console.log(path.basename(file), opt.who, 'clip', info.clip, 'state', info.state, '| forward lean over the time watched, deg (+ = forward, min..max):', Object.entries(range || {}).map(([k, v]) => `${k} ${v[0].toFixed(1)}..${v[1].toFixed(1)}`).join('  '), opt.at ? `| drawn with the chest at ${(await page.evaluate('window.__ps.atLean'))?.toFixed(1)} deg` : '', errors.length ? 'ERRORS ' + errors[0] : '');
await browser.close();
