// Rig numbers needed to author an arm pose: where the shoulders are in the chest's frame, how long the arm and the blade are.
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, knight] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate(() => { const G = window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noEstablish = true; G.noRender = true; G.fixedDt = 1 / 30; });
await page.waitForTimeout(1500);
await page.evaluate((k) => { G.duels.start(k); G.dbgHook = () => { const b = G.duels.boss; if (b) b.cool = 9; if (G.player) G.player.invuln = 9; }; }, knight);
for (let i = 0; i < 200; i++) { await page.waitForTimeout(300); if (await page.evaluate("G.duels.screen === 'fight' && G.duels.boss && G.duels.boss.state === 'idle'")) break; }
await page.waitForTimeout(1500);
const r = await page.evaluate(() => {
  const b = G.duels.boss, rig = b.h.rig, v = new THREE.Vector3(), a = new THREE.Vector3(), z = new THREE.Vector3();
  const chest = rig.b('chest'); chest.updateWorldMatrix(true, false); const inv = chest.matrixWorld.clone().invert();
  const names = Object.keys(rig.index || {});
  const at = (n) => { const B = rig.b(n); if (!B) return null; B.getWorldPosition(v); const w = [v.x - b.pos.x, v.y - b.pos.y, v.z - b.pos.z].map((x) => +x.toFixed(3)); v.applyMatrix4(inv); return { chestFrame: [v.x, v.y, v.z].map((x) => +x.toFixed(3)), world: w }; };
  const out = { clip: b.anim.name, names: names.join(' ') };
  for (const n of ['chest', 'uarmR', 'farmR', 'handR', 'uarmL', 'farmL', 'handL', 'hips']) out[n] = at(n); out.scaleL = ['uarmL', 'farmL', 'handL'].map((n) => rig.b(n).scale.toArray().map((x) => +x.toFixed(2)).join('/'));
  b.h.bladeWorld(a, z); out.blade = { len: +a.distanceTo(z).toFixed(3), baseY: +(a.y - b.pos.y).toFixed(3), tipY: +(z.y - b.pos.y).toFixed(3) };
  return out;
});
console.log(JSON.stringify(r, null, 1));
await browser.close();
