// The left leg and left arm of a knight's body sculpt in its rest pose, slice by slice: where the leg's middle is, how far it
// reaches forward, back and to each side; and the arm's radius along its length. For laying plates on the limbs.
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, knight] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
await page.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ path: path.resolve('vendor/three.min.js'), contentType: 'application/javascript' }));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate((knight) => { const G = window.__G; window.G = G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noRender = true; G.duels.start(knight); }, knight);
await page.waitForTimeout(2500);
const out = await page.evaluate(() => {
  const G = window.G, b = G.flow.boss || G.enemies.find((e) => e.duel); let body = null; b.h.group.traverse((o) => { if (o.isSkinnedMesh && /underlayer/.test(o.name)) body = o; });
  const P = body.geometry.attributes.position, legs = [], arms = [];
  for (let y = 0.84; y >= 0.10; y -= 0.04) { let x0 = 9, x1 = -9, z0 = 9, z1 = -9, n = 0; for (let i = 0; i < P.count; i++) { const x = P.getX(i); if (x < 0.005 || Math.abs(P.getY(i) - y) > 0.012) continue; const z = P.getZ(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); n++; } legs.push([y, x0, x1, z0, z1, n]); }
  const S = b.h.rig.baseBind[b.h.rig.index.uarmL], S2 = Math.SQRT1_2;
  for (let t = 0.0; t <= 0.50; t += 0.04) { let r = 0, n = 0, zf = -9, zb = 9; for (let i = 0; i < P.count; i++) { const qx = P.getX(i) - S.x, qy = P.getY(i) - S.y, qz = P.getZ(i) - S.z, tt = (qx - qy) * S2; if (qx < 0 || Math.abs(tt - t) > 0.012) continue; const d = Math.hypot(qx - tt * S2, qy + tt * S2, qz); if (d > 0.09) continue; r = Math.max(r, d); zf = Math.max(zf, qz); zb = Math.min(zb, qz); n++; } arms.push([t, r, zf, zb, n]); }
  return { legs, arms, S: [S.x, S.y, S.z], name: body.name };
});
const cm = (v) => (v * 100).toFixed(1).padStart(6);
console.log(`== ${knight}: ${out.name}; shoulder joint at ${out.S.map((v) => v.toFixed(3))}`);
console.log('  leg  y     inner  outer  middle  half-w   back  front  middle  half-d');
for (const [y, x0, x1, z0, z1] of out.legs) console.log(`      ${y.toFixed(2)} ${cm(x0)} ${cm(x1)} ${cm((x0 + x1) / 2)} ${cm((x1 - x0) / 2)}  ${cm(z0)} ${cm(z1)} ${cm((z0 + z1) / 2)} ${cm((z1 - z0) / 2)}`);
console.log('  arm  t     radius  front  back');
for (const [t, r, zf, zb] of out.arms) console.log(`      ${t.toFixed(2)} ${cm(r)} ${cm(zf)} ${cm(zb)}`);
await browser.close();
