// The game's own picture of a knight, a fixed camera in the world, frames a fixed step of game time apart, tiled in a row:
// how her feet meet the floor while she sidles, backs off, recovers and turns.
// usage: node seq.mjs <html> <knight> <out.png> --sc=idle|back|recover|turn [--n=8] [--every=3] [--phase=0] [--w=960 --h=540] [--crop=x,y,w,h]
import path from 'path';
import fs from 'fs';
import { chromium } from '../lib/pw.mjs';
const [file, knight, out, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const N = +(opt.n || 8), every = +(opt.every || 3), W = +(opt.w || 960), H = +(opt.h || 540), sc = opt.sc || 'idle', phase = +(opt.phase || 0);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const logs = []; page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message));
await page.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ path: path.resolve('vendor/three.min.js'), contentType: 'application/javascript' }));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 240000, polling: 200 });
await page.evaluate((knight) => { const G = window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noEstablish = true; G.duels.start(knight); G.noRender = true; G.fixedDt = 1 / 30; window.__left = 1e9; window.__tick = null;
  G.dbgHook = () => { const p = G.player, b = G.flow.boss; if (!b) return; if (p.maxHp < 1e5) p.maxHp = 1e5; p.hp = 1e5; p.invuln = 9; p.control = false; if (window.__tick) window.__tick(b, p); if (window.__left <= 0) { G.fixedDt = 1e-6; } else { G.fixedDt = 1 / 30; window.__left--; } }; }, knight);
const sleep = (ms) => page.waitForTimeout(ms);
for (let i = 0; i < 300; i++) { await sleep(150); if (await page.evaluate("G.state === 'play' && G.duels.screen === 'fight' && !G.cinematic && G.flow.boss.state !== 'wait'")) break; }
await page.evaluate(([sc, phase]) => {
  const G = window.G, b = G.flow.boss, p = G.player, a = b.art;
  if (phase) { b.phase = phase; b.forms?.setPhase?.(phase); }
  a.reset(); b.set('idle'); b.cool = 9; b.vel.set(0, 0, 0);
  const put = (d, ang = 0) => { const y = b.yaw + ang; p.place(b.pos.x + Math.sin(y) * d, b.pos.z + Math.cos(y) * d, y + Math.PI); };
  let f = 0;
  if (sc === 'idle') { put(2.6); window.__tick = () => { b.cool = 9; }; }
  else if (sc === 'back') { put(1.1); window.__tick = () => { b.cool = 9; }; }
  else if (sc === 'recover') { put(3.0); a.recoverN = -1; a.finish(1.7); }
  else if (sc === 'turn') { put(3.0); a.recoverN = 0; a.finish(2.6); window.__tick = () => { if (++f === 8) put(3.0, 1.6); }; }
  // a camera that stays where it is: off to her side, low, so the floor under her feet is in the picture
  const yaw = b.yaw + Math.PI / 2 * .75, cx = b.pos.x + Math.sin(yaw) * 5.2, cz = b.pos.z + Math.cos(yaw) * 5.2, tx = b.pos.x, tz = b.pos.z, gy = b.pos.y;
  G.cam.play(() => ({ pos: [cx, gy + 1.15, cz], tgt: [tx, gy + .9, tz], fov: 34 }));
  G.hud.show(false); G.noRender = false; window.__left = 4;
}, [sc, phase]);
await sleep(1500);
const shots = [];
for (let i = 0; i < N; i++) {
  for (let k = 0; k < 200; k++) { if (await page.evaluate('window.__left <= 0')) break; await sleep(60); }
  await sleep(350);
  shots.push(await page.screenshot());
  await page.evaluate((n) => { window.__left = n; }, every);
}
fs.mkdirSync(path.dirname(out), { recursive: true });
for (let i = 0; i < shots.length; i++) fs.writeFileSync(out.replace(/\.png$/, `_${i}.png`), shots[i]);
if (logs.length) console.log(logs.slice(0, 4).join('\n'));
console.log('saved', shots.length);
await browser.close();
