// The 配色 row of the customiser: the designed colours of the knit and of the leather outfit, and the player's own, through the page's own buttons.
// usage: node way_test.mjs <html> <out-prefix>
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, out] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 1100, height: 680 } })).newPage();
const logs = []; page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message));
await page.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ path: path.resolve('vendor/three.min.js'), contentType: 'application/javascript' }));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 240000, polling: 200 });
await page.evaluate("window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; 1");
const sleep = (ms) => page.waitForTimeout(ms);
await sleep(2000);
await page.evaluate("document.getElementById('m-custom').click()"); await sleep(900);
const state = (tag) => page.evaluate((tag) => { const l = window.G.look, row = document.getElementById('c-way-row'); return tag.padEnd(34) + JSON.stringify({ outfit: l.outfit, suit: l.suitCol, sub: l.subCol, acc: l.accCol, row: row.classList.contains('hidden') ? 'hidden' : [...document.querySelectorAll('#c-way .chip')].map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')).join(' '), kept: l.customColours ? Object.keys(l.customColours).join(',') : '' }); }, tag);
const chip = async (box, text) => { const ok = await page.evaluate(([box, text]) => { const b = [...document.querySelectorAll('#' + box + ' .chip')].find((c) => c.textContent === text); if (b) b.click(); return !!b; }, [box, text]); await sleep(900); return ok; };
console.log(await state('first run (宵墨, the knit)'));
await page.screenshot({ path: `${out}_knit_original.png` });
await chip('c-outfit', 'レザージャケット'); console.log(await state('-> leather for the first time'));
await page.screenshot({ path: `${out}_leather_original.png` });
await chip('c-outfit', '宵の私服'); console.log(await state('-> back to the knit'));
// a colour of the player's own on the knit (as if picked with the colour input)
await page.evaluate(() => { const i = [...document.querySelectorAll('#c-cols input')][4]; i.value = '#dfe1df'; i.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(900);
console.log(await state('knit, 白地 picked by hand'));
await page.screenshot({ path: `${out}_knit_custom.png` });
await chip('c-way', '元の色'); console.log(await state('knit -> 元の色'));
await chip('c-way', 'カスタム'); console.log(await state('knit -> カスタム'));
await chip('c-way', '元の色');
// the leather jacket as it was after the knit before this change: the knit's greige under it
await chip('c-outfit', 'レザージャケット');
await page.evaluate(() => { const i = [...document.querySelectorAll('#c-cols input')][4]; i.value = '#9d8c88'; i.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(900);
console.log(await state('leather, greige top (as inherited)'));
await page.screenshot({ path: `${out}_leather_custom.png` });
await chip('c-way', '元の色'); console.log(await state('leather -> 元の色'));
await chip('c-outfit', '宵の私服'); console.log(await state('-> knit (元の色 was on)'));
await chip('c-outfit', 'レザージャケット'); console.log(await state('-> leather again'));
await chip('c-way', 'カスタム'); console.log(await state('leather -> カスタム'));
await chip('c-outfit', '月鋼'); console.log(await state('-> 月鋼 (no colourway)'));
if (logs.length) console.log(logs.slice(0, 4).join('\n'));
await browser.close();
