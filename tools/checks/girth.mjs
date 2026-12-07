// How much room a knight's costume takes round her body: every skinned piece of her figure is read in its rest pose (the pose
// it was cut in) and its reach is taken at a few heights — half-width and depth of the trunk, and the radius round each leg
// and forearm. Printed next to the reach of the body sculpt itself, so the stand-off of the armour is the difference.
// usage: node girth.mjs <html> <knight> [--phases=0,1,2] [--pieces=1]
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, knight, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const phases = (opt.phases || '0,1,2').split(',').map(Number);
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
  const out = await page.evaluate((ph) => {
    const G = window.G, b = G.flow.boss || G.enemies.find((e) => e.duel); G.cinematic = true; b.state = 'phase'; b.forms.setPhase(ph);
    const bands = { neck: [1.40, 1.44], bust: [1.26, 1.33], underbust: [1.18, 1.22], waist: [1.105, 1.15], hip: [0.94, 1.02], seat: [0.86, 0.92] };
    const legs = { thigh: [0.70, 0.82], knee: [0.50, 0.57], calf: [0.30, 0.42], ankle: [0.13, 0.19] };
    const pieces = [];
    b.h.group.traverse((o) => {
      if (!o.isSkinnedMesh || !o.visible) return; let vis = true; for (let p = o; p; p = p.parent) if (!p.visible) vis = false; if (!vis) return;
      const P = o.geometry.attributes.position, hide = o.geometry.attributes.aHide; if (!P) return;
      const r = { name: o.name || '(unnamed)', n: P.count, trunk: {}, leg: {}, arm: 0 };
      for (const k in bands) r.trunk[k] = [0, -9, 9];
      for (const k in legs) r.leg[k] = 0;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ax = Math.abs(x);
        for (const k in bands) { const [a, c] = bands[k]; if (y >= a && y <= c && ax < 0.235) { const t = r.trunk[k]; t[0] = Math.max(t[0], ax); t[1] = Math.max(t[1], z); t[2] = Math.min(t[2], z); } }
        for (const k in legs) { const [a, c] = legs[k]; if (y >= a && y <= c) r.leg[k] = Math.max(r.leg[k], Math.hypot(ax - 0.092, z + 0.0)); }
        // the forearm: distance from the arm's axis (shoulder at (.15,1.408,-.012), going out and down at 45 degrees), 0.30-0.44 m along it
        const qx = ax - 0.15, qy = y - 1.408, qz = z + 0.012, t = (qx - qy) * Math.SQRT1_2; if (t > 0.30 && t < 0.44) r.arm = Math.max(r.arm, Math.hypot(qx - t * Math.SQRT1_2, qy + t * Math.SQRT1_2, qz));
      }
      pieces.push(r);
    });
    const rigid = []; b.h.group.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && o.visible) { let vis = true; for (let p = o; p; p = p.parent) if (!p.visible) vis = false; if (vis) rigid.push((o.name || o.parent?.name || '?') + ':' + (o.geometry.attributes.position?.count || 0)); } });
    return { pieces, rigid };
  }, ph);
  const cm = (v) => (v * 100).toFixed(1).padStart(5);
  console.log(`\n== ${knight} form ${ph}: ${out.pieces.length} skinned pieces`);
  const body = out.pieces.find((p) => /underlayer|body/i.test(p.name)) || out.pieces[0];
  const all = { trunk: {}, leg: {}, arm: 0 };
  for (const p of out.pieces) { if (/hair|head|face|brow|lash|eye/i.test(p.name)) continue; for (const k in p.trunk) { const t = p.trunk[k], a = all.trunk[k] || (all.trunk[k] = [0, -9, 9]); if (t[0] > 0) { a[0] = Math.max(a[0], t[0]); a[1] = Math.max(a[1], t[1]); a[2] = Math.min(a[2], t[2]); } } for (const k in p.leg) all.leg[k] = Math.max(all.leg[k] || 0, p.leg[k]); all.arm = Math.max(all.arm, p.arm); }
  console.log(`   body piece: ${body.name}`);
  console.log('   trunk          half-width cm (body -> dressed, +)      front z cm (body -> dressed, +)     back z cm (body -> dressed, +)');
  for (const k in all.trunk) { const B = body.trunk[k], A = all.trunk[k]; console.log(`   ${k.padEnd(10)} ${cm(B[0])} -> ${cm(A[0])}  +${cm(A[0] - B[0])}        ${cm(B[1])} -> ${cm(A[1])}  +${cm(A[1] - B[1])}        ${cm(-B[2])} -> ${cm(-A[2])}  +${cm(B[2] - A[2])}`); }
  console.log('   limb radius cm (body -> dressed, +)');
  for (const k in all.leg) console.log(`   ${k.padEnd(10)} ${cm(body.leg[k])} -> ${cm(all.leg[k])}  +${cm(all.leg[k] - body.leg[k])}`);
  console.log(`   forearm    ${cm(body.arm)} -> ${cm(all.arm)}  +${cm(all.arm - body.arm)}`);
  if (opt.pieces) { for (const p of out.pieces) console.log(`     ${p.name.padEnd(40)} ${String(p.n).padStart(6)} v  waist ${cm(p.trunk.waist[0])} hip ${cm(p.trunk.hip[0])} bust-front ${cm(p.trunk.bust[1])} thigh ${cm(p.leg.thigh)} knee ${cm(p.leg.knee)} calf ${cm(p.leg.calf)}`); console.log('     rigid:', out.rigid.join(', ').slice(0, 600)); }
}
if (errors.length) console.log('ERRORS', errors.slice(0, 3));
await browser.close();
