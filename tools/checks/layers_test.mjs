// What is drawn over what: the daily supply in the lobby, the defeat panel in the story, the end of an endless night, a lost duel.
// For each, a screenshot, and — the test itself — which element the browser reports at the centre of each button of the panel.
// usage: node layers_test.mjs <html> <out-prefix> [--w=1280 --h=720]
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, out, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const W = +(opt.w || 1280), H = +(opt.h || 720);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const logs = []; page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message));
await page.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ path: path.resolve('vendor/three.min.js'), contentType: 'application/javascript' }));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 240000, polling: 200 });
await page.evaluate("window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noEstablish = true; 1");
const sleep = (ms) => page.waitForTimeout(ms);
await sleep(2500);
// which element is on top at the middle of each button of a panel, and everything that is stacked over the panel's box
const probe = (id, tag) => page.evaluate(([id, tag]) => {
  const el = document.getElementById(id) || document.querySelector(id); if (!el) return tag + ': no ' + id;
  const cs = getComputedStyle(el), vis = cs.display !== 'none' && cs.visibility !== 'hidden' && !el.classList.contains('hidden');
  const name = (e) => !e ? 'none' : (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(/\s+/).slice(0, 2).join('.') : ''));
  const btns = [...el.querySelectorAll('button')].filter((b) => b.offsetParent !== null).slice(0, 4);
  const res = btns.map((b) => { const r = b.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return (b.id || b.textContent.trim().slice(0, 6)) + (top === b || b.contains(top) ? ':ok' : ':COVERED by ' + name(top) + (top ? ' (in ' + name(top.closest('.layer, .duel-screen, .skirmish-screen, .cs, body > *')) + ')' : '')); });
  // every visible positioned sibling layer with a z-index above this one's
  const z = +cs.zIndex || 0, over = [];
  for (const o of document.body.querySelectorAll('.layer, .duel-screen, .skirmish-screen, .cs, .duel-place, body > div')) { if (o === el || el.contains(o) || o.contains(el)) continue; const c = getComputedStyle(o); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity === 0) continue; const oz = +c.zIndex || 0; if (oz >= z && o.getBoundingClientRect().width > 0) over.push(name(o) + ' z' + oz); }
  const box = el.querySelector('.box'), br = box ? box.getBoundingClientRect() : null, off = br ? Math.round(Math.hypot(br.left + br.width / 2 - innerWidth / 2, br.top + br.height / 2 - innerHeight / 2)) : -1;
  return `${tag}: ${id} ${vis ? 'shown' : 'NOT shown'} z${z}, box ${off}px off centre, clicks ${cs.pointerEvents}; buttons ${res.join(', ') || '(none)'}; layers at or above it: ${[...new Set(over)].join(', ') || 'none'}`;
}, [id, tag]);
const shot = (n) => page.screenshot({ path: `${out}_${n}.png` });
// 1. the daily supply, from the lobby's own button
await page.evaluate("document.getElementById('m-gift').click()"); await sleep(900);
console.log(await probe('p-gift', 'lobby supply')); await shot('gift');
await page.evaluate("document.querySelector('#p-gift [data-close]')?.click()"); await sleep(400);
// 2. a lost duel
await page.evaluate("G.duels.start('tsubaki'); 1");
for (let i = 0; i < 300; i++) { await sleep(150); if (await page.evaluate("G.state === 'play' && G.duels.screen === 'fight' && !G.cinematic && G.player.control")) break; }
await page.evaluate("G.fixedDt = 1 / 20; G.player.hp = 1; G.player.invuln = 0; G.player.takeHit ? G.player.takeHit({ dmg: 9999, from: G.flow.boss, dir: 0 }) : 0; if (G.player.hp > 0) { G.player.hp = 0; G.player.die && G.player.die(); } 1");
for (let i = 0; i < 200; i++) { await sleep(150); if (await page.evaluate("G.duels.screen === 'result' || !document.getElementById('p-over').classList.contains('hidden')")) break; }
await sleep(1200);
console.log('duel lost: screen', await page.evaluate("G.duels.screen + ' / state ' + G.state + ' / p-over ' + (document.getElementById('p-over').classList.contains('hidden') ? 'hidden' : 'SHOWN')"));
console.log(await probe('.duel-result, #duel-result', 'duel result')); console.log(await probe('p-over', 'duel: p-over')); await shot('duel_lost');
await page.evaluate("G.fixedDt = 0; G.duels.leave && G.duels.leave(); 1"); await sleep(1500);
// 3. during a fight (the HUD is up): each panel that can open over play, opened as the game opens it (its `hidden` class comes off)
await page.evaluate("G.duels.start('tsubaki'); 1");
for (let i = 0; i < 300; i++) { await sleep(150); if (await page.evaluate("G.state === 'play' && G.duels.screen === 'fight' && !G.cinematic && G.player.control")) break; }
await page.evaluate("G.paused = true; 1"); await sleep(400);
for (const id of ['p-over', 'p-boon', 'p-endless', 'p-result', 'p-shop', 'p-pause']) {
  await page.evaluate((id) => document.getElementById(id).classList.remove('hidden'), id); await sleep(350);
  console.log(await probe(id, 'over the fight'));
  if (id === 'p-over') await shot('over_fight');
  await page.evaluate((id) => document.getElementById(id).classList.add('hidden'), id);
}
if (logs.length) console.log(logs.slice(0, 5).join('\n'));
await browser.close();
