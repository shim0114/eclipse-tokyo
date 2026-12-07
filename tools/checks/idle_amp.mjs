// How far a knight's body travels while she stands in her ready stance and is left alone for --secs seconds (not hit, not
// attacking, the player standing still 3 m in front of her): peak-to-peak travel in cm of the head, the chest, the sword
// hand and the blade's point, in her own frame — and what that is in pixels on a 1080p screen from the fight camera
// (about 2.2 px per cm at 5 m). --spent=1: as after a string (she breathes harder).
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, knight, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const secs = +(opt.secs || 9);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
const errors = []; page.on('console', (m) => { if (m.type() === 'error' && !/GPU stall|WebGL/.test(m.text())) errors.push('[console] ' + m.text().slice(0, 300)); }); page.on('pageerror', (e) => errors.push(e.message + ' | ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate(() => { const G = window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noEstablish = true; });
await page.waitForTimeout(1500);
await page.evaluate(({ knight, spent }) => {
  const G = window.G; G.duels.start(knight);
  G.noRender = true; G.fixedDt = 1 / 30; const S = window.__ia = { t: 0, lo: {}, hi: {}, on: false }; const v = new THREE.Vector3(), a = new THREE.Vector3(), z = new THREE.Vector3();
  G.dbgHook = () => {
    const p = G.player, b = G.duels.boss || G.enemies.find((e) => e.duel) || G.flow.boss; S.calls = (S.calls || 0) + 1; if (!b || G.state !== 'play' || G.cinematic || b.state === 'wait') { S.why = [!b, G.state, G.cinematic, b && b.state].join(','); (S.hist || (S.hist = {}))[S.why] = (S.hist[S.why] || 0) + 1; return; }
    p.invuln = 9; p.control = false; b.cool = 9;
    if (!S.on) { S.on = true; b.art.reset(); b.set('idle'); p.place(b.pos.x + Math.sin(b.yaw) * 2.2, b.pos.z + Math.cos(b.yaw) * 2.2, b.yaw + Math.PI); if (spent) b.presence.spent(1); S.t0 = 0; }
    S.t += 1 / 30; if (S.t < 1.2) return;
    const pts = {}; for (const [k, bn] of [['head', 'head'], ['chest', 'chest'], ['hand', 'handR']]) { b.h.rig.b(bn).getWorldPosition(v); b.h.group.worldToLocal(v); pts[k] = [v.x, v.y, v.z]; }
    b.h.bladeWorld(a, z); b.h.group.worldToLocal(z); pts.tip = [z.x, z.y, z.z];
    for (const k in pts) { const L = S.lo[k] || (S.lo[k] = [9, 9, 9]), H = S.hi[k] || (S.hi[k] = [-9, -9, -9]); for (let i = 0; i < 3; i++) { L[i] = Math.min(L[i], pts[k][i]); H[i] = Math.max(H[i], pts[k][i]); } }
    if (S.prevTip) (S.sp || (S.sp = [])).push(Math.hypot(pts.tip[0] - S.prevTip[0], pts.tip[1] - S.prevTip[1], pts.tip[2] - S.prevTip[2]) * 30 * 100); S.prevTip = pts.tip;
    S.state = b.state + '/' + b.anim.name;
  };
}, { knight, spent: !!opt.spent });
const t0 = Date.now();
while (true) { await page.waitForTimeout(1000); const t = await page.evaluate(() => window.__ia.t); if (t >= secs + 1.2 || Date.now() - t0 > 60000 || errors.length) break; }
if (errors.length) { console.log('ERRORS', errors.slice(0, 2)); await browser.close(); process.exit(1); }
const S = await page.evaluate(() => ({ ...window.__ia, dbg: { state: window.G.state, cin: window.G.cinematic, b: window.G.flow.boss && window.G.flow.boss.state, time: window.G.time, screen: window.G.duels.screen } }));
await browser.close();
if (!S.state) { console.log('NOT MEASURED', JSON.stringify(S), await 0); process.exit(1); }
const f = (k) => S.lo[k].map((l, i) => ((S.hi[k][i] - l) * 100).toFixed(1).padStart(5)).join(' ');
console.log(`${path.basename(file).padEnd(16)} ${knight.padEnd(8)} ${opt.spent ? 'spent' : 'rest '} ${S.state.padEnd(20)} travel cm (side, up, fwd):  head ${f('head')} | chest ${f('chest')} | hand ${f('hand')} | point ${f('tip')}   => on screen: head ${((S.hi.head[1] - S.lo.head[1]) * 220).toFixed(0)} px up-down, point ${(Math.hypot(...S.lo.tip.map((l, i) => S.hi.tip[i] - l)) * 220).toFixed(0)} px`);
{ const sp = (S.sp || []).slice().sort((x, y) => x - y); if (sp.length) console.log(`   point speed cm/s: median ${sp[sp.length >> 1].toFixed(0)}, p90 ${sp[Math.floor(sp.length * .9)].toFixed(0)}, max ${sp[sp.length - 1].toFixed(0)}`); }
if (errors.length) console.log('ERRORS', errors.slice(0, 2));
