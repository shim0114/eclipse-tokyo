// Does touching her in the lobby change how a fight starts? Real mouse events; the same start with and without a touch.
// usage: node repro_touch.mjs <html> <mode> <out-prefix> [--start=duel|story] [--knight=shizuru] [--w=960 --h=540]
// modes: none | tap-chest | tap-head | tap-face | tap-cloth | stroke-head | drag-turn | combo
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, mode, out, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const W = +(opt.w || 960), H = +(opt.h || 600), start = opt.start || 'duel', knight = opt.knight || 'shizuru';
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const TOUCH = opt.touch === '1';
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: TOUCH, isMobile: TOUCH });
const page = await ctx.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message));
await page.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ path: path.resolve('vendor/three.min.js'), contentType: 'application/javascript' }));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 240000, polling: 200 });
await page.evaluate("window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; 1");
await page.waitForTimeout(4500);
const sleep = (ms) => page.waitForTimeout(ms);
// where a part of her is on the screen
const at = (bone, dy = 0, dx = 0) => page.evaluate(([bone, dy, dx]) => { const G = window.G, h = G.player.h, v = new THREE.Vector3(); h.group.updateMatrixWorld(true); h.rig.b(bone).localToWorld(v.set(dx, dy, 0)); v.project(G.camera); const r = document.getElementById('stage').getBoundingClientRect(); return [r.left + (v.x * .5 + .5) * r.width, r.top + (.5 - v.y * .5) * r.height]; }, [bone, dy, dx]);
const zone = (x, y) => page.evaluate(([x, y]) => { const h = window.G.lobby.pickAt(x, y); return h ? h.where : null; }, [x, y]);
const state = () => page.evaluate(() => {
  const G = window.G, p = G.player, h = p.h, b = G.flow.boss || (G.enemies || []).find((e) => e.alive), q = new THREE.Quaternion(), f = new THREE.Vector3();
  const fwd = (bn) => { h.rig.b(bn).getWorldQuaternion(q); f.set(0, 0, 1).applyQuaternion(q); return Math.atan2(f.x, f.z); };
  const d = (a, c) => { let x = (a - c) % (Math.PI * 2); if (x > Math.PI) x -= Math.PI * 2; if (x < -Math.PI) x += Math.PI * 2; return +(x * 57.3).toFixed(1); };
  const toBoss = b ? Math.atan2(b.pos.x - p.pos.x, b.pos.z - p.pos.z) : null;
  return { st: G.state, scr: G.duels && G.duels.screen, cine: !!G.cinematic, ctl: p.control, pstate: p.state, anim: p.anim.name, combat: p.combat, viewPose: p.viewPose || null,
    yaw: +(p.yaw * 57.3).toFixed(1), yawT: +(p.yawT * 57.3).toFixed(1), grp: +(h.group.rotation.y * 57.3).toFixed(1),
    faceVsBoss: b ? d(p.yaw, toBoss) : null, hipsVsGrp: d(fwd('hips'), h.group.rotation.y), chestVsGrp: d(fwd('chest'), h.group.rotation.y), headVsGrp: d(fwd('head'), h.group.rotation.y),
    camYaw: +(G.cam.yaw * 57.3).toFixed(1), camVsBehind: b ? d(G.cam.yaw, toBoss + Math.PI) : null, camPitch: +G.cam.pitch.toFixed(2),
    lookYaw: +(p.anim.lookYaw || 0).toFixed(1), lookW: +(p.anim.lookW || 0).toFixed(2), gazeAway: +(h.gazeAway || 0).toFixed(2), fidget: +(p.fidgetT || 0).toFixed(1),
    lobbyOn: G.lobby.on, lobbyYaw: +(G.lobby.yaw * 57.3).toFixed(1), owner: !!G.lobby.motion.owner, drag: !!G.lobby.drag,
    atk: G.input.b.attack.down, dragLook: !!G.input._dragLook, locked: G.input.locked, lookIn: [G.input.look.x, G.input.look.y], move: [G.input.move.x, G.input.move.y] };
});
const did = [];
const tap = async (bone, dy = 0, dx = 0) => { const [x, y] = await at(bone, dy, dx); did.push(`tap ${bone} -> ${await zone(x, y)}`); if (TOUCH) await page.touchscreen.tap(x, y); else { await page.mouse.move(x, y); await page.mouse.down(); await sleep(70); await page.mouse.up(); } await sleep(900); };
if (mode === 'tap-chest' || mode === 'combo') await tap('chest', .12);
if (mode === 'tap-face') await tap('head', .04);
if (mode === 'tap-head' || mode === 'combo') await tap('head', .15);
if (mode === 'tap-cloth' || mode === 'combo') await tap('hips', -.1);
if (mode === 'stroke-head' || mode === 'combo') { const [x, y] = await at('head', .15); did.push(`stroke head from ${await zone(x, y)}`); await page.mouse.move(x - 10, y); await page.mouse.down(); for (let i = 0; i < 24; i++) { await page.mouse.move(x - 10 + 20 * Math.sin(i * .6), y + 2 * Math.cos(i)); await sleep(45); } await page.mouse.up(); await sleep(700); }
if (mode === 'drag-turn' || mode === 'combo') { const [x, y] = await at('hips', .1); did.push(`drag from ${await zone(x, y)}`); await page.mouse.move(x, y); await page.mouse.down(); for (let i = 1; i <= 20; i++) { await page.mouse.move(x + i * 14, y); await sleep(30); } await page.mouse.up(); await sleep(500); }
if (mode !== 'none') await page.screenshot({ path: `${out}_${mode}_lobby.png` });
const before = await state();
await page.evaluate("window.G.fixedDt = 1 / 20; 1");      // (software drawing is slow: the game's clock is stepped per frame from here on)
// into the fight through the page's own buttons
const click = async (sel) => { const ok = await page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel); if (!ok) { did.push('no ' + sel); return false; } if (TOUCH) await page.touchscreen.tap(ok[0], ok[1]); else await page.mouse.click(ok[0], ok[1]); return true; };
if (start === 'duel') { await click('#m-duels'); await sleep(1500); await click(`[data-duelist="${knight}"]`); await sleep(800); await click('[data-start]'); }
else if (start === 'api') { await page.evaluate((k) => window.G.duels.start(k), knight); }
else { await click('#m-start'); }
const t0 = Date.now(), rows = [];
for (let i = 0; i < 400; i++) {
  await sleep(250); const s = await state();
  if (s.st === 'play' && !s.cine && s.ctl) { rows.push(s); if (rows.length === 1) await page.screenshot({ path: `${out}_${mode}_fight0.png` }); if (rows.length === 6) await page.screenshot({ path: `${out}_${mode}_fight1.png` }); if (rows.length >= 8) break; }
  if (Date.now() - t0 > 230000) { rows.push(s); break; }
}
// forward on the controls: where does she go, seen from the camera?
const cdp = await ctx.newCDPSession(page);
const p0 = await page.evaluate(() => { const G = window.G, p = G.player; return [p.pos.x, p.pos.z, G.cam.forwardYaw, G.input.touch, document.body.classList.contains('touch')]; });
if (TOUCH) { const r = await page.evaluate(() => { const e = document.getElementById('stick').getBoundingClientRect(); return [e.left + e.width / 2, e.top + e.height / 2, e.width, e.height]; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r[0], y: r[1], id: 7 }] }); for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: r[0], y: r[1] - i * 10, id: 7 }] }); await sleep(30); } await sleep(2500); did.push('stick rect ' + r.map((v) => Math.round(v)).join(',')); }
else { await page.keyboard.down('KeyW'); await sleep(2500); }
const p1 = await page.evaluate(() => { const G = window.G, p = G.player; return [p.pos.x, p.pos.z, G.cam.forwardYaw, G.input.move.x, G.input.move.y, p.state, p.yaw]; });
if (TOUCH) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await page.keyboard.up('KeyW');
{ const dx = p1[0] - p0[0], dz = p1[1] - p0[1], went = Math.atan2(dx, dz), d = ((went - p0[2] + Math.PI * 3) % (Math.PI * 2)) - Math.PI; console.log(`forward input: moved ${Math.hypot(dx, dz).toFixed(2)} m, ${(d * 57.3).toFixed(0)}° from the camera's forward; touch mode ${p0[3]}/${p0[4]}; move input ${p1[3].toFixed(2)},${p1[4].toFixed(2)} state ${p1[5]}`); }
await page.screenshot({ path: `${out}_${mode}_fwd.png` });
const pickK = ['pstate', 'anim', 'yaw', 'grp', 'faceVsBoss', 'hipsVsGrp', 'chestVsGrp', 'headVsGrp', 'camVsBehind', 'camPitch', 'lookYaw', 'atk', 'dragLook', 'locked', 'lobbyOn', 'owner'];
console.log(`== ${mode} (${start}) ${did.join('; ')}`);
console.log('lobby before start:', JSON.stringify(before));
for (const r of [rows[0], rows[3], rows[7]].filter(Boolean)) console.log('  ' + pickK.map((k) => `${k}=${JSON.stringify(r[k])}`).join(' '));
if (logs.length) console.log(logs.slice(0, 5).join('\n'));
await browser.close();
