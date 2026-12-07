// Measurements for a hat and for trims: the hair cap's outline at several heights, and slices of the body.
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 480, height: 270 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror] ' + e.message));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 240000, polling: 200 });
const out = await page.evaluate(() => {
  const G = window.__G, lines = [];
  const slice = (geo, y0, dy, sel) => { const P = geo.attributes.position; let x0 = 9, x1 = -9, z0 = 9, z1 = -9, n = 0; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (Math.abs(y - y0) > dy || (sel && !sel(x, y, z))) continue; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return n ? `x ${x0.toFixed(3)}..${x1.toFixed(3)} z ${z0.toFixed(3)}..${z1.toFixed(3)} (${n})` : 'none'; };
  for (const hair of ['silk', 'hime', 'twin', 'pony', 'bob']) {
    G.player.setLook({ ...G.look, hair, outfit: 'knit' });
    const h = G.player.h, cap = h.hairCap.mesh.geometry, P = cap.attributes.position; let top = -9; for (let i = 0; i < P.count; i++) top = Math.max(top, P.getY(i));
    lines.push(`hair ${hair}: cap top y ${top.toFixed(3)}, skinned ${!!h.hairCap.mesh.isSkinnedMesh}, parent ${h.hairCap.mesh.parent === h.group ? 'group' : 'other'}`);
    if (hair === 'silk' || hair === 'hime' || hair === 'bob') for (const y of [1.60, 1.64, 1.68, 1.70, 1.72, 1.74, 1.76]) lines.push(`   cap y ${y}: ` + slice(cap, y, .006));
  }
  const body = G.player.h.body.mesh.geometry;
  lines.push('body attributes: ' + Object.keys(body.attributes).join(',') + ' verts ' + body.attributes.position.count);
  for (const y of [1.48, 1.465, 1.40, 1.375, 1.357, 1.34, 1.30, 1.245, 1.12, 1.10]) lines.push(`body y ${y}: all ` + slice(body, y, .005) + ' | centre |x|<.03 ' + slice(body, y, .005, (x) => Math.abs(x) < .03));
  for (const y of [.32, .29, .27, .25]) lines.push(`shin y ${y}: left ` + slice(body, y, .005, (x) => x > 0));
  // along the left arm: at = distance from the shoulder joint down the rest-pose arm
  const P = body.attributes.position, S2 = Math.SQRT1_2;
  for (const at0 of [.05, .065, .08, .34, .37, .40, .43]) { let rmax = 0, n = 0; for (let i = 0; i < P.count; i++) { const qx = P.getX(i) - .15, qy = P.getY(i) - 1.408, qz = P.getZ(i) + .012; if (P.getX(i) < .1) continue; const at = (qx - qy) * S2; if (Math.abs(at - at0) > .006) continue; const px = qx - S2 * at, py = qy + S2 * at; const r = Math.hypot(px, py, qz); if (r < .09) { rmax = Math.max(rmax, r); n++; } } lines.push(`arm at ${at0}: max radius ${rmax.toFixed(3)} (${n})`); }
  const sk = G.player.h.rig; lines.push('bones: ' + Object.keys(sk.index).join(' '));
  return lines;
});
console.log(out.join('\n'));
await browser.close();
