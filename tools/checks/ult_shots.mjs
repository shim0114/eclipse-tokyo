// The ultimate's last two pictures (the wide one before the blast, and the one that comes in on her face), as stills.
// usage: node ult_shots.mjs <html> <out-prefix> --sc=city|none|duel:<knight>
//   city: act 1, three or more enemies about her;  none: nobody to hit;  duel: one knight
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, out, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const sc = opt.sc || 'city';
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message + ' | ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate(() => { const G = window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noEstablish = true; });
await page.waitForTimeout(1500);
await page.evaluate((sc) => {
  const G = window.G; G.fixedDt = 1 / 30; G.noRender = true;
  if (sc.startsWith('duel:')) G.duels.start(sc.slice(5)); else G.flow.jumpTo(1);
  const S = window.__us = { ph: 'wait', t: 0, n: 0 };
  G.dbgHook = () => {
    const p = G.player; if (!p) return;
    if (S.ph === 'wait') {
      if (p.maxHp < 1e5) p.maxHp = 1e5; p.hp = 1e5;
      if (G.state !== 'play' || G.cinematic || !p.control) return;
      const near = G.enemies.filter((e) => e.alive && e.hittable && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 14);
      S.n = near.length; S.w = (S.w || 0) + 1;
      if (sc === 'none') { if (S.w < 20) return; for (const e of G.enemies) e.hittable = false; }
      else if (sc === 'city') { if (near.length < 3 && S.w < 900) return; }
      else if (!near.length || near[0].state === 'wait') return;
      S.targets = sc === 'none' ? 0 : near.length; S.ph = 'ult'; p.startUlt();
    } else if (S.ph === 'ult') {
      (S.names || (S.names = {}))[p.anim.name + '/' + G.flow.ultActive + '/' + G.state] = (S.names[p.anim.name + '/' + G.flow.ultActive + '/' + G.state] || 0) + 1;
      if (p.anim.name === 'ultB') { S.ph = 'end'; G.noRender = false; G.fixedDt = 1 / 50; S.t = 0; }
    } else if (S.ph === 'end') {
      S.t += 1 / 50; S.gaze = !!G.lensGaze;
      if (!G.flow.ultActive) { S.ph = 'done'; G.fixedDt = 1 / 30; }
    }
  };
}, sc);
const t0 = Date.now(); let last = -1, shots = [];
while (Date.now() - t0 < +(opt.max || 200) * 1000) {
  const S = await page.evaluate('window.__us');
  if (S.ph === 'done' || errors.length) break;
  if (S.ph === 'end' && S.t - last > 0.085) { last = S.t; const f = `${out}_${sc.replace(':', '-')}_${String(Math.round(S.t * 100)).padStart(3, '0')}${S.gaze ? 'g' : ''}.png`; await page.screenshot({ path: f }); shots.push(path.basename(f)); }
  else await page.waitForTimeout(S.ph === 'end' ? 60 : 400);
}
const S = await page.evaluate('window.__us');
console.log(sc, 'targets', S.targets, 'phase', S.ph, 'shots', shots.join(' '), S.ph === 'done' ? '' : JSON.stringify(S.names));
if (errors.length) console.log('ERRORS', errors.slice(0, 3));
await browser.close();
