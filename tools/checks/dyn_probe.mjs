// Dynamic Mode: soft-part travel and the build in use, with the mode on, off and on again.
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate(() => { const G = window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noEstablish = true; G.noRender = true; G.fixedDt = 1 / 30; });
await page.waitForTimeout(1500);
await page.evaluate(() => { G.duels.start('tsubaki'); const S = window.__dp = { max: {}, n: 0 };
  G.dbgHook = () => { if (G.state !== 'play') return; const p = G.player, b = G.duels.boss || G.enemies.find((e) => e.duel); if (!b) return; p.hp = p.maxHp; S.n++;
    if (S.n % 5 === 0) { G.input._set('attack', 'h', true); setTimeout(() => G.input._set('attack', 'h', false), 30); }
    for (const [k, h] of [['player', p.h], ['knight', b.h]]) { const J = h.jiggles; if (!J) continue; const M = S.max[k] || (S.max[k] = [0, 0]); M[0] = Math.max(M[0], J[0].bone.position.distanceTo(J[0].rest) * 1000); M[1] = Math.max(M[1], J[2].bone.position.distanceTo(J[2].rest) * 1000); } }; });
const read = async (label) => { await page.evaluate('window.__dp.max = {}'); await page.waitForTimeout(9000);
  console.log(label, await page.evaluate(() => { const p = G.player, b = G.duels.boss || G.enemies.find((e) => e.duel); return JSON.stringify({ softTravelMm: Object.fromEntries(Object.entries(window.__dp.max).map(([k, v]) => [k, v.map((x) => +x.toFixed(2))])), playerBuild: [p.h.look.bust, p.h.look.hip], knightBuild: [b.h.look.bust, b.h.look.hip], asked: [p.h.bodyAsked, b.h.bodyAsked], dynamic: G.dynamic }); })); };
await page.waitForFunction("G.state === 'play' && G.player.control", null, { timeout: 120000 });
await read('ON   ');
await page.evaluate(() => { document.getElementById('btn-pause').click(); document.getElementById('pz-opt').click(); [...document.querySelectorAll('#dyn-chips .chip')].find((c) => c.textContent === 'OFF').click(); document.querySelector('#p-opt [data-close]').click(); document.getElementById('pz-resume').click(); });
await read('OFF  ');
await page.evaluate(() => G.setDynamic(true));
await read('ON 2 ');
console.log('saved:', await page.evaluate("localStorage.getItem('gessyoku.dynamic')"), errors.length ? 'ERRORS ' + errors.slice(0, 3).join(' | ') : 'no page errors');
await browser.close();
