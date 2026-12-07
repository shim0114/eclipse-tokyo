// The Santa outfit through the page's own buttons: 着替え -> サンタ, its designed colours, the 配色 row, back to another outfit; then
// the character studio's outfit list.
// usage: node santa_ui.mjs <html> <out-prefix>
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, out] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 1100, height: 680 } })).newPage();
const logs = []; page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push('[console.error] ' + m.text()); });
await page.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ path: path.resolve('vendor/three.min.js'), contentType: 'application/javascript' }));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 240000, polling: 200 });
await page.evaluate("window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; 1");
const sleep = (ms) => page.waitForTimeout(ms);
await sleep(2000);
await page.evaluate("document.getElementById('m-custom').click()"); await sleep(900);
const state = (tag) => page.evaluate((tag) => { const G = window.G, l = G.look, h = G.player.h, row = document.getElementById('c-way-row'); return tag.padEnd(30) + JSON.stringify({ outfit: l.outfit, suit: l.suitCol, sub: l.subCol, acc: l.accCol, way: row.classList.contains('hidden') ? 'hidden' : [...document.querySelectorAll('#c-way .chip')].map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')).join(' '), built: h.look.outfit, santaMesh: !!h.group.getObjectByName('kaguya-santa-dress'), hat: !!h.santaTip, chips: [...document.querySelectorAll('#c-outfit .chip')].map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')).join('|') }); }, tag);
const chip = async (box, text) => { const ok = await page.evaluate(([box, text]) => { const b = [...document.querySelectorAll('#' + box + ' .chip')].find((c) => c.textContent === text); if (b) b.click(); return !!b; }, [box, text]); await sleep(1200); return ok; };
console.log(await state('before'));
console.log('click サンタ:', await chip('c-outfit', 'サンタ')); console.log(await state('-> サンタ'));
await page.screenshot({ path: `${out}_custom_santa.png` });
await page.evaluate(() => { const i = [...document.querySelectorAll('#c-cols input')][3]; i.value = '#1f6b4a'; i.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(1200);
console.log(await state('santa, a colour picked by hand'));
await page.screenshot({ path: `${out}_custom_santa_green.png` });
await chip('c-way', '元の色'); console.log(await state('santa -> 元の色'));
await chip('c-outfit', '宵の私服'); console.log(await state('-> knit'));
await chip('c-outfit', 'サンタ'); console.log(await state('-> サンタ again'));
// what is stored, and what a reload builds from it
const stored = await page.evaluate(() => { for (const k of Object.keys(localStorage)) { const v = localStorage.getItem(k); if (v && v.includes('santa')) return k + ' = ' + v.slice(0, 160); } return 'nothing stored mentions santa'; });
console.log('stored:', stored);
await page.reload();
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 240000, polling: 200 });
await page.evaluate("window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; 1"); await sleep(2500);
console.log(await page.evaluate(() => 'after reload'.padEnd(30) + JSON.stringify({ outfit: window.G.look.outfit, built: window.G.player.h.look.outfit, hat: !!window.G.player.h.santaTip })));
await page.screenshot({ path: `${out}_lobby.png` });
// the studio's list of outfits
const studio = await page.evaluate(() => { const b = document.getElementById('m-studio') || [...document.querySelectorAll('button')].find((x) => /キャラ調整|スタジオ/.test(x.textContent)); if (!b) return 'no studio button'; b.click(); return 'opened'; });
await sleep(1500);
console.log('studio:', studio, await page.evaluate(() => [...document.querySelectorAll('select option')].filter((o) => /santa/.test(o.value)).map((o) => o.value + ' = ' + o.textContent).join(' ; ') || 'no santa option found'));
await page.screenshot({ path: `${out}_studio.png` });
console.log(logs.length ? logs.slice(0, 6).join('\n') : 'no page errors');
await browser.close();
