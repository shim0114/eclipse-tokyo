// For each key of the given clips: how high is the blade's point over the floor, and — where it is under it — which
// blade direction (rb.y raised, x and z kept) would put it `clear` metres over the floor instead.
// usage: node probe_tip.mjs <html> <knight> <clip,clip,...> [--phase=0] [--clear=0.015]
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, knight, clips, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 480, height: 270 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror] ' + e.message));
await page.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ path: path.resolve('vendor/three.min.js'), contentType: 'application/javascript' }));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 240000, polling: 200 });
await page.evaluate((knight) => { const G = window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noEstablish = true; G.duels.start(knight); G.noRender = true; G.fixedDt = 1 / 30; }, knight);
for (let i = 0; i < 300; i++) { await page.waitForTimeout(150); if (await page.evaluate("G.state === 'play' && G.duels.screen === 'fight' && !G.cinematic && G.flow.boss.state !== 'wait'")) break; }
const res = await page.evaluate(({ clips, phase, clear, plants }) => {
  const G = window.G, b = G.flow.boss, A = b.anim, h = b.h, gy = G.stage.groundY || 0, a = new THREE.Vector3(), z = new THREE.Vector3();
  G.paused = true; if (phase) { b.phase = phase; b.forms?.setPhase?.(phase); }
  const RB = 7 * 3;      // (anim.js CH: rb is the eighth channel)
  const tipAt = (name, t) => { A.add.fill(0); A.play(name, { blend: 0, force: true, time: t, speed: 1e-6 }); A.update(1e-6); h.group.updateMatrixWorld(true); h.bladeWorld(a, z); return [z.y - gy, a.y - gy, a.distanceTo(z)]; };
  const out = [];
  for (const name of clips) {
    const clip = A.clips[name]; if (!clip) { out.push(name + ': no such clip'); continue; }
    for (const k of clip.keys) {
      const [tip, base, len] = tipAt(name, k.t);
      let line = `${name} t=${k.t} tip ${(tip * 100).toFixed(1)} cm, hand ${(base * 100).toFixed(0)} cm, blade ${(len * 100).toFixed(0)} cm`;
      const plant = plants.includes(name + '@' + k.t);
      if (tip < clear - .004 || plant) {
        const y0 = k.pose[RB + 1]; let lo = y0 - (plant ? 1.2 : 0), hi = y0 + 1.2;
        for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2; k.pose[RB + 1] = mid; if (tipAt(name, k.t)[0] < clear) lo = mid; else hi = mid; }
        const n = Math.hypot(k.pose[RB], hi, k.pose[RB + 2]);
        line += `   -> rb:[${(k.pose[RB] / n).toFixed(2)},${(hi / n).toFixed(2)},${(k.pose[RB + 2] / n).toFixed(2)}] (was y ${y0.toFixed(2)})`;
        k.pose[RB + 1] = y0;
      }
      out.push(line);
    }
  }
  return out;
}, { clips: clips.split(','), phase: +(opt.phase || 0), clear: +(opt.clear || .015), plants: (opt.plant || '').split(',') });
console.log(res.join('\n'));
await browser.close();
