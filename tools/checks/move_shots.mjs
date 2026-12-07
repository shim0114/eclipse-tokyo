// One of a knight's moves as the player's camera shows it: stills at even steps of game time, laid out as a sheet.
// usage: node move_shots.mjs <html> <out-prefix> --knight=tsubaki --move=cometLine [--phase=0] [--every=0.15] [--n=20] [--dist=5] [--cols=5] [--pre=expr]
//   the player stands still at dist in front of her and cannot be hurt; --move is a method of her art (or 'parryLast': her
//   next string is let run and its last cut is answered as turned)
import path from 'path';
import fs from 'fs';
import { chromium } from '../lib/pw.mjs';
const [file, out, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const knight = opt.knight || 'tsubaki', move = opt.move || 'cometLine', phase = +(opt.phase || 0), every = +(opt.every || .15), n = +(opt.n || 20), dist = +(opt.dist || 5), cols = +(opt.cols || 5);
const W = 640, H = 360;
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message + ' | ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate(() => { const G = window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noEstablish = true; });
await page.waitForTimeout(1500);
await page.evaluate(({ knight, move, phase, dist, pre }) => {
  G.fixedDt = 1 / 30; G.noRender = true; G.duels.start(knight);
  const S = window.__ms = { ph: 'wait', t: 0, w: 0, log: [] };
  G.dbgHook = () => {
    const p = G.player, b = G.duels.boss || G.enemies.find((e) => e.duel); if (!b || !p) return;
    if (p.maxHp < 1e5) p.maxHp = 1e5; p.hp = 1e5;
    if (S.ph === 'wait') {
      if (G.state !== 'play' || G.cinematic || b.state === 'wait') return;
      b.cool = 9; p.invuln = 9; p.control = false; S.w++;
      if (S.w === 2 && phase) { b.phase = phase; b.forms?.setPhase?.(phase); }
      if (S.w < 30 || b.state !== 'idle') return;
      const a = b.yaw; p.place ? p.place(b.pos.x + Math.sin(a) * dist, b.pos.z + Math.cos(a) * dist) : p.pos.set(b.pos.x + Math.sin(a) * dist, p.pos.y, b.pos.z + Math.cos(a) * dist);
      p.yaw = a + Math.PI; G.cam.snapBehind?.(p.yaw); if (pre) (0, eval)(pre);
      S.ph = 'settle'; S.w = 0;
    } else if (S.ph === 'settle') {
      b.cool = 9; p.invuln = 9; p.control = false;
      if (++S.w > 40) { S.ph = 'go'; S.t = 0; G.noRender = false; G.fixedDt = 1 / 50; if (move === 'parryLast') { b.cool = 0; S.parry = true; } else b.art[move](); }
    } else if (S.ph === 'go') {
      p.invuln = 9; p.control = false; S.t += 1 / 50;
      if (S.parry) { const st = b.art.step; if (st && st.last && st.landed && !S.turned) { S.turned = true; b.art.onParried(b.art.impact); S.t0 = S.t; } }
      if (b.state === 'idle' && b.cool < 5) b.cool = 9;
      S.state = b.state + '/' + (b.art.active?.kind || '-') + (b.art.active?.stage ? ':' + b.art.active.stage : '') + '/' + b.anim.name + ' y' + (b.pos.y - (G.stage.groundY || 0)).toFixed(1) + ' crystals ' + (b.art.garden ? b.art.garden.items.length : '-');
    }
  };
}, { knight, move, phase, dist, pre: opt.pre || '' });
const t0 = Date.now(); let k = 0, shots = [], labels = [];
while (Date.now() - t0 < 520000 && k < n && !errors.length) {
  const S = await page.evaluate('window.__ms');
  if (S.ph !== 'go' || (move === 'parryLast' && S.t0 === undefined)) { await page.waitForTimeout(300); continue; }
  const base = move === 'parryLast' ? S.t0 - .1 : 0;
  if (S.t - base >= k * every) { const f = `${out}_${String(k).padStart(2, '0')}.png`; await page.screenshot({ path: f }); shots.push(f); labels.push(`${(S.t - base).toFixed(2)}s ${S.state}`); k++; }
  else await page.waitForTimeout(40);
}
await browser.close();
console.log(`${knight} ${move} phase ${phase}: ${shots.length} stills`); labels.forEach((l, i) => console.log(`  ${String(i).padStart(2, '0')} ${l}`));
if (errors.length) console.log('ERRORS', errors.slice(0, 3));
fs.writeFileSync(out + '_list.json', JSON.stringify({ shots, cols }));
