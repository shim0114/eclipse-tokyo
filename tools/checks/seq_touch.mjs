// A fight, back to the lobby, touch her there (or not), a second fight: what is her state in the lobby after the touch and in
// the second fight?   usage: node seq_touch.mjs <html> <touch: 0|1> <out-prefix> [--leave=api|lose]
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, touch, out, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 900, height: 560 } })).newPage();
const logs = []; page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message));
await page.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ path: path.resolve('vendor/three.min.js'), contentType: 'application/javascript' }));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 240000, polling: 200 });
await page.evaluate("window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noEstablish = true; 1");
const sleep = (ms) => page.waitForTimeout(ms);
await sleep(3000);
const state = (tag) => page.evaluate((tag) => {
  const G = window.G, p = G.player, h = p.h, b = G.flow.boss, q = new THREE.Quaternion(), f = new THREE.Vector3();
  const fwd = (bn) => { h.rig.b(bn).getWorldQuaternion(q); f.set(0, 0, 1).applyQuaternion(q); return Math.atan2(f.x, f.z); };
  const d = (a, c) => { let x = (a - c) % (Math.PI * 2); if (x > Math.PI) x -= Math.PI * 2; if (x < -Math.PI) x += Math.PI * 2; return +(x * 57.3).toFixed(1); };
  const cp = G.camera.position, toCam = Math.atan2(cp.x - p.pos.x, cp.z - p.pos.z), toBoss = b && b.alive ? Math.atan2(b.pos.x - p.pos.x, b.pos.z - p.pos.z) : null;
  return tag + ' ' + JSON.stringify({ st: G.state, mode: G.mode, anim: p.anim.name, pstate: p.state, combat: p.combat, ctl: p.control, yaw: +(p.yaw * 57.3).toFixed(1), faceVsCam: d(p.yaw, toCam), faceVsBoss: toBoss === null ? null : d(p.yaw, toBoss),
    hips: d(fwd('hips'), p.yaw), chest: d(fwd('chest'), p.yaw), head: d(fwd('head'), p.yaw), blade: +(h.bladeOn || 0).toFixed(2), bladeT: h.bladeTarget, expr: h.expr, lobbyOn: G.lobby.on, lobbyYaw: +(G.lobby.yaw * 57.3).toFixed(0), camCine: !!G.cam.cine, weapon: p.weaponName || p.wname || null });
}, tag);
const fast = (on) => page.evaluate((on) => { const G = window.G; G.noRender = on; G.fixedDt = on ? 1 / 30 : 0; }, on);
const fight = async (tag) => { await fast(true); await page.evaluate("G.duels.start('shizuru')"); for (let i = 0; i < 400; i++) { await sleep(100); if (await page.evaluate("G.state === 'play' && G.duels.screen === 'fight' && !G.cinematic && G.player.control")) break; } await sleep(300); console.log(await state(tag)); };
console.log(await state('lobby at first'));
await fight('fight 1');
// back to the lobby
if (opt.leave === 'lose') { await page.evaluate("G.dbgHook = null; G.player.hp = 1; G.player.invuln = 0; G.player.hurt ? 0 : 0; 1"); for (let i = 0; i < 300; i++) { await sleep(100); if (await page.evaluate("G.duels.screen === 'result'")) break; await page.evaluate("G.player.hp = Math.min(G.player.hp, 1); G.player.invuln = 0; 1"); } console.log(await state('result')); await page.evaluate("document.querySelector('[data-lobby]').click()"); }
else await page.evaluate("G.duels.leave()");
await fast(false); await sleep(4500);
console.log(await state('lobby again'));
await page.screenshot({ path: `${out}_lobby_before.png` });
if (touch === '1') {
  const at = (bone, dy = 0) => page.evaluate(([bone, dy]) => { const G = window.G, h = G.player.h, v = new THREE.Vector3(); h.group.updateMatrixWorld(true); h.rig.b(bone).localToWorld(v.set(0, dy, 0)); v.project(G.camera); const r = document.getElementById('stage').getBoundingClientRect(); return [r.left + (v.x * .5 + .5) * r.width, r.top + (.5 - v.y * .5) * r.height]; }, [bone, dy]);
  for (const [bone, dy] of [['chest', .12], ['head', .15], ['hips', -.1]]) { const [x, y] = await at(bone, dy); const z = await page.evaluate(([x, y]) => { const h = window.G.lobby.pickAt(x, y); return h ? h.where : null; }, [x, y]); await page.mouse.move(x, y); await page.mouse.down(); await sleep(70); await page.mouse.up(); await sleep(1500); console.log(await state('after tap ' + bone + '->' + z)); await page.screenshot({ path: `${out}_tap_${bone}.png` }); }
  { const [x, y] = await at('hips', .1); await page.mouse.move(x, y); await page.mouse.down(); for (let i = 1; i <= 16; i++) { await page.mouse.move(x + i * 12, y); await sleep(30); } await page.mouse.up(); await sleep(900); console.log(await state('after drag')); await page.screenshot({ path: `${out}_drag.png` }); }
}
await fight('fight 2');
await fast(false); await page.evaluate("G.fixedDt = 1e-6; 1"); await sleep(1200); await page.screenshot({ path: `${out}_fight2.png` });
if (logs.length) console.log(logs.slice(0, 4).join('\n'));
await browser.close();
