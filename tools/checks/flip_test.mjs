// Does a rebuilt heroine (a look or quality change) keep facing the right way after her portraits are drawn again?
// usage: node flip_test.mjs <html> <out-prefix> [--path=viewer|quality|studio|none]
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, out, ...rest] = process.argv.slice(2);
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
await sleep(2500);
const state = (tag) => page.evaluate((tag) => {
  const G = window.G, p = G.player, h = p.h, g = h.group, b = G.flow.boss, q = new THREE.Quaternion(), f = new THREE.Vector3();
  g.updateMatrixWorld(true);
  const W = (x) => Math.atan2(Math.sin(x), Math.cos(x)), deg = (x) => +(x * 57.2958).toFixed(1);
  g.getWorldQuaternion(q); f.set(0, 0, 1).applyQuaternion(q); const faces = Math.atan2(f.x, f.z);
  const cp = G.camera.position, toCam = Math.atan2(cp.x - p.pos.x, cp.z - p.pos.z), toBoss = b && b.alive ? Math.atan2(b.pos.x - p.pos.x, b.pos.z - p.pos.z) : null;
  return tag.padEnd(22) + JSON.stringify({ st: G.state, order: g.rotation.order, rot: [deg(g.rotation.x), deg(g.rotation.y), deg(g.rotation.z)], yaw: deg(p.yaw), bodyFaces: deg(faces), bodyVsYaw: deg(W(faces - p.yaw)), bodyVsCam: deg(W(faces - toCam)), bodyVsBoss: toBoss === null ? null : deg(W(faces - toBoss)) });
}, tag);
console.log(await state('lobby at first'));
const mode = opt.path || 'viewer';
if (mode === 'viewer') {
  await page.evaluate("G.flow.openViewer(); 1"); await sleep(600);
  // the customiser's own chips: a hair style
  const ok = await page.evaluate(() => { const o = document.querySelector('#v-custom, [data-open-cust], #b-cust'); return o ? (o.click(), o.id || 'x') : null; });
  await sleep(400);
  const chip = await page.evaluate(() => { const c = [...document.querySelectorAll('#c-hair .chip')].find((b) => !b.classList.contains('on')); if (c) { c.click(); return c.textContent; } return null; });
  await sleep(900);
  console.log('viewer: customiser opened by', ok, '; hair chip', chip, '; lookDirty', await page.evaluate('!!G.lookDirty'));
  if (!chip) await page.evaluate("G.look = { ...G.look, hair: 'pony' }; G.lookDirty = true; G.player.setLook(G.look); 1");
  console.log(await state('viewer, look changed'));
  await page.evaluate("G.flow.closeViewer(); 1"); await sleep(2500);
} else if (mode === 'quality') {
  const cur = await page.evaluate('G.qname');
  const got = await page.evaluate(() => { const c = [...document.querySelectorAll('#q-chips .chip')].find((b) => !b.classList.contains('on')); if (c) { c.click(); return c.textContent; } return null; });
  await sleep(2500); console.log('quality', cur, '->', await page.evaluate('G.qname'), got);
} else if (mode === 'studio') {
  await page.evaluate("G.studio.open(); 1"); await sleep(600);
  const b = await page.evaluate(() => { const c = document.querySelector('#character-studio [data-preset="1"]'); if (c) { c.click(); return c.textContent; } return null; });
  await sleep(1200); console.log('studio preset', b, 'lookDirty', await page.evaluate('!!G.lookDirty'));
  console.log(await state('studio, look changed'));
  await page.evaluate("G.studio.close(); 1"); await sleep(1500);
}
if (mode === 'studio+viewer') {
  await page.evaluate("G.studio.open(); 1"); await sleep(600);
  await page.evaluate(() => { const c = document.querySelector('#character-studio [data-preset="1"]'); if (c) c.click(); }); await sleep(1200);
  await page.evaluate("G.studio.close(); 1"); await sleep(800);
  console.log(await state('after the studio'));
  await page.evaluate("G.flow.openViewer(); 1"); await sleep(800);
  // a tap on her head in the viewer (she lets herself be patted), then back
  const [x, y] = await page.evaluate(() => { const G = window.G, v = new THREE.Vector3(); G.player.h.rig.b('head').getWorldPosition(v); v.y += .1; v.project(G.camera); const r = document.getElementById('stage').getBoundingClientRect(); return [r.left + (v.x * .5 + .5) * r.width, r.top + (.5 - v.y * .5) * r.height]; });
  await page.mouse.move(x, y); await page.mouse.down(); await sleep(60); await page.mouse.up(); await sleep(700);
  console.log('viewer: patted', await page.evaluate('G.player.patT > 0'), 'lookDirty', await page.evaluate('!!G.lookDirty'));
  await page.evaluate("G.flow.closeViewer(); 1"); await sleep(2500);
}
if (mode === 'touch') {
  // a figure built again (as after any change of look), then only touches in the lobby
  await page.evaluate("G.player.setLook(G.look); 1"); await sleep(500);
  const at = (bone, dy = 0) => page.evaluate(([bone, dy]) => { const G = window.G, h = G.player.h, v = new THREE.Vector3(); h.group.updateMatrixWorld(true); h.rig.b(bone).localToWorld(v.set(0, dy, 0)); v.project(G.camera); const r = document.getElementById('stage').getBoundingClientRect(); return [r.left + (v.x * .5 + .5) * r.width, r.top + (.5 - v.y * .5) * r.height]; }, [bone, dy]);
  for (const [bone, dy] of [['chest', .12], ['head', .15], ['head', .04]]) { const [x, y] = await at(bone, dy); await page.mouse.move(x, y); await page.mouse.down(); await sleep(70); await page.mouse.up(); await sleep(1100); }
  { const [x, y] = await at('chest', 0); await page.mouse.move(x, y); await page.mouse.down(); for (let i = 1; i <= 16; i++) { await page.mouse.move(x + i * 12, y); await sleep(30); } await page.mouse.up(); await sleep(600); }
  console.log(await state('touched and turned'));
}
console.log(await state('lobby after'));
await page.screenshot({ path: `${out}_${mode}_lobby.png` });
await page.evaluate("G.duels.start('shizuru'); 1");
for (let i = 0; i < 200; i++) { await sleep(150); if (await page.evaluate("G.state === 'play' && G.duels.screen === 'fight' && !G.cinematic && G.player.control")) break; }
await sleep(600);
console.log(await state('fight'));
await page.screenshot({ path: `${out}_${mode}_fight.png` });
if (logs.length) console.log(logs.slice(0, 4).join('\n'));
await browser.close();
