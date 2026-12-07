// The starting look and the reset, through the page itself:
//  1. a new player (no save): what she is wearing
//  2. the customiser: change hair, outfit and body, then 「初期の姿に戻す」
//  3. reload: what is kept
//  4. キャラ調整: the cheek slider's value, and after its own reset; what is left on her when it closes
//  5. players who already have a save: a reset done before this change ({}), and a saved 宵墨
// usage: node default_ui.mjs <html> <out-prefix>
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, out] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const logs = [];
const open = async (ctx, seed) => {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GPU stall|WebGL/.test(m.text())) logs.push('[console.error] ' + m.text()); });
  await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
  await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
  if (seed) await page.addInitScript((seed) => { if (!sessionStorage.getItem('seeded')) { for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, seed);
  await page.goto('file://' + path.resolve(file));
  await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 240000, polling: 200 });
  await page.evaluate("window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; 1");
  await page.waitForTimeout(2200);
  return page;
};
const KEYS = ['hair', 'outfit', 'ears', 'eyes', 'bust', 'hip', 'waist', 'skin', 'hairCol', 'tipCol', 'eyeCol', 'suitCol', 'subCol', 'accCol'];
const state = (page, tag) => page.evaluate(([tag, KEYS]) => { const G = window.G, l = G.look, h = G.player.h; return tag.padEnd(34) + JSON.stringify({ saved: Object.fromEntries(KEYS.map((k) => [k, l[k]])), built: h.look.outfit + '/' + h.look.hair + '/' + [h.look.bust, h.look.hip, h.look.waist].join(',') }); }, [tag, KEYS]);
const sleep = (page, ms) => page.waitForTimeout(ms);
const chip = async (page, box, text) => { const ok = await page.evaluate(([box, text]) => { const b = [...document.querySelectorAll('#' + box + ' .chip')].find((c) => c.textContent === text); if (b) b.click(); return !!b; }, [box, text]); await sleep(page, 1300); return ok; };

// ---- 1-3: a new player
const ctx = await browser.newContext({ viewport: { width: 1100, height: 680 } });
let page = await open(ctx);
console.log(await state(page, '1 new player'));
await page.screenshot({ path: `${out}_lobby_new.png` });
await page.evaluate("document.getElementById('m-custom').click()"); await sleep(page, 900);
await page.screenshot({ path: `${out}_custom_new.png` });
await chip(page, 'c-hair', 'ボブ'); await chip(page, 'c-outfit', 'サンタ');
await page.evaluate(() => { const i = document.getElementById('c-bust'); i.value = 80; i.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(page, 900);
console.log(await state(page, '2 changed (bob, santa, bust 80)'));
const reset = await page.evaluate(() => { const b = document.getElementById('c-reset'); b.click(); return b.textContent; }); await sleep(page, 1500);
console.log(await state(page, `2 after 「${reset}」`));
const chips = await page.evaluate(() => ['c-hair', 'c-outfit', 'c-eyes', 'c-ears'].map((id) => [...document.querySelectorAll('#' + id + ' .chip.on')].map((c) => c.textContent).join('')).join(' | ') + ' | sliders ' + ['c-bust', 'c-hip', 'c-waist'].map((id) => document.getElementById(id).value).join('/') + ' | way row ' + (document.getElementById('c-way-row').classList.contains('hidden') ? 'hidden' : 'shown'));
console.log('   customiser shows:', chips);
await page.screenshot({ path: `${out}_custom_after_reset.png` });
await page.reload();
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 240000, polling: 200 });
await page.evaluate("window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; 1"); await sleep(page, 2200);
console.log(await state(page, '3 after reload'));
// ---- 4: the studio
const st = await page.evaluate(() => { const S = window.G.studio; S.open(); return { blush: S.params.blush, heroine: S.G.player.h.blush }; }); await sleep(page, 1500);
const st2 = await page.evaluate(() => { const S = window.G.studio; return { blush: S.params.blush, heroine: +S.G.player.h.blush.toFixed(3), slider: document.querySelector('[data-param="blush"]')?.value, shown: document.querySelector('[data-output="blush"]')?.textContent }; });
console.log('4 studio opened                   ', JSON.stringify(st2));
await page.screenshot({ path: `${out}_studio.png` });
const st3 = await page.evaluate(() => { const S = window.G.studio; S.params.blush = .1; S.sync(); S.action('reset'); return { blush: S.params.blush, shown: document.querySelector('[data-output="blush"]')?.textContent }; });
console.log('4 studio: 0.10, then its reset    ', JSON.stringify(st3));
const st4 = await page.evaluate(() => { const S = window.G.studio; S.close(); return { heroineAfterClose: S.G.player.h.blush }; });
console.log('4 studio closed                   ', JSON.stringify(st4));
await ctx.close();
// ---- 5: players with a save from before
for (const [tag, look] of [['5 saved {} (a reset done before)', '{}'], ['5 saved 宵墨 (knit, 38/46)', JSON.stringify({ hair: 'silk', outfit: 'knit', ears: false, eyes: 'normal', bust: 0.38, hip: 0.46, hairCol: '#17151f', tipCol: '#373046', eyeCol: '#8f8baf', suitCol: '#1b1c25', subCol: '#9d8c88', accCol: '#b5a0df' })]]) {
  const c = await browser.newContext({ viewport: { width: 1100, height: 680 } });
  const p = await open(c, { 'gessyoku.look': look, 'gessyoku.lookV': '6' });
  console.log(await state(p, tag));
  await c.close();
}
console.log(logs.length ? logs.slice(0, 6).join('\n') : 'no page errors');
await browser.close();
