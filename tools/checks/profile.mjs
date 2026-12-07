// The trunk of a knight in her rest pose, slice by slice: half-width, reach forward and reach back of the body sculpt, and of
// everything worn over it (arms left out). The difference is how far the costume stands off the body at that height.
// usage: node profile.mjs <html> <knight> [--phases=0,1] [--from=0.70] [--to=1.44] [--step=0.03]
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, knight, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const phases = (opt.phases || '0,1').split(',').map(Number), from = +(opt.from || 0.70), to = +(opt.to || 1.44), step = +(opt.step || 0.03);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ path: path.resolve('vendor/three.min.js'), contentType: 'application/javascript' }));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate((knight) => { const G = window.__G; window.G = G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noRender = true; G.duels.start(knight); }, knight);
await page.waitForTimeout(2500);
for (const ph of phases) {
  const out = await page.evaluate(({ ph, from, to, step }) => {
    const G = window.G, b = G.flow.boss || G.enemies.find((e) => e.duel); G.cinematic = true; b.state = 'phase'; b.forms.setPhase(ph);
    const n = Math.round((to - from) / step) + 1, rows = [];
    for (let i = 0; i < n; i++) rows.push({ y: from + i * step, body: [0, -9, 9], worn: [0, -9, 9], legB: 0, legW: 0, by: {} });
    b.h.group.traverse((o) => {
      if (!o.isSkinnedMesh) return; let vis = true; for (let p = o; p; p = p.parent) if (!p.visible) vis = false; if (!vis) return;
      const P = o.geometry.attributes.position, isBody = /underlayer/i.test(o.name); if (!P || /hair|head/i.test(o.name)) return;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ax = Math.abs(x), r = Math.round((y - from) / step); if (r < 0 || r >= n || Math.abs(y - (from + r * step)) > step * 0.34) continue;
        // not the arm: within 8.5 cm of its axis, past the shoulder
        const qx = ax - 0.15, qy = y - 1.408, qz = z + 0.012, t = (qx - qy) * Math.SQRT1_2; if (t > 0.0 && Math.hypot(qx - t * Math.SQRT1_2, qy + t * Math.SQRT1_2, qz) < 0.085) continue;
        if (ax > 0.42) continue;
        const R = rows[r], T = isBody ? R.body : R.worn; T[0] = Math.max(T[0], ax); T[1] = Math.max(T[1], z); T[2] = Math.min(T[2], z);
        if (y < 0.9) { const lr = Math.hypot(ax - 0.092, z); if (isBody) R.legB = Math.max(R.legB, lr); else R.legW = Math.max(R.legW, lr); }
        if (!isBody) { const m = R.by[o.name] || (R.by[o.name] = [0, -9]); m[0] = Math.max(m[0], ax); m[1] = Math.max(m[1], z); }
      }
    });
    return rows;
  }, { ph, from, to, step });
  const cm = (v) => (Math.abs(v) > 5 ? '   - ' : (v * 100).toFixed(1).padStart(5));
  console.log(`\n== ${knight} form ${ph}        half-width           forward              back`);
  console.log('   y      body  worn    +      body  worn    +      body  worn    +');
  for (const r of out.reverse()) { const B = r.body, W = r.worn, w = [Math.max(B[0], W[0]), Math.max(B[1], W[1]), Math.min(B[2], W[2])];
    console.log(`  ${r.y.toFixed(2)}  ${cm(B[0])} ${cm(W[0])} ${cm(w[0] - B[0])}    ${cm(B[1])} ${cm(W[1])} ${cm(w[1] - B[1])}    ${cm(-B[2])} ${cm(-W[2])} ${cm(B[2] - w[2])}`); }
}
if (errors.length) console.log('ERRORS', errors.slice(0, 3));
await browser.close();
