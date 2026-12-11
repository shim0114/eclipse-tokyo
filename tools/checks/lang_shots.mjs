// Stills of the main screens in one language, and the list of texts that had no wording in it.
// usage: node lang_shots.mjs <html> <out-prefix> <lang> [--screens=splash,lobby,opt,duels,fight,pause,how,studio,records] [--knight=tsubaki]
import { chromium } from '../lib/pw.mjs';
import fs from 'fs';
import path from 'path';
const [html, out, lang] = process.argv.slice(2);
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
const screens = arg('screens', 'splash,lobby,opt,duels,fight,pause').split(',');
const knight = arg('knight', 'tsubaki');
const W = +arg('w', 1280), H = +arg('h', 720);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.addInitScript(([l, dyn]) => { try { localStorage.setItem('gessyoku.lang', JSON.stringify(l)); if (dyn !== null) localStorage.setItem('gessyoku.dynamic', dyn); localStorage.setItem('gessyoku.tut', 'true'); } catch (e) {} }, [lang, arg('dynamic', null)]);
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(html));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate(() => { window.G = window.__G; G.noDRS = true; });
const shot = async (name) => { await page.screenshot({ path: `${out}_${lang}_${name}.jpg`, type: 'jpeg', quality: 85 }); console.log('shot', name); };
const wait = (ms) => page.waitForTimeout(ms);
if (screens.includes('splash')) { await wait(1500); await shot('splash'); }
await page.evaluate(() => { G.noEstablish = false; G.flow.enterLobby(true); });
await wait(4000);
if (screens.includes('lobby')) await shot('lobby');
if (screens.includes('opt')) { await page.evaluate(() => document.getElementById('m-opt').click()); await wait(700); await shot('opt'); await page.evaluate(() => document.querySelector('#p-opt [data-close]').click()); await wait(300); }
if (screens.includes('how')) { await page.evaluate(() => document.getElementById('m-how')?.click()); await wait(700); await shot('how'); await page.evaluate(() => document.querySelector('#p-how [data-close]')?.click()); await wait(300); }
if (screens.includes('records')) { await page.evaluate(() => G.duels.open('records')); await wait(1500); await shot('records'); await page.evaluate(() => G.duels.back()); await wait(600); }
if (screens.includes('studio')) { await page.evaluate(() => G.studio.open()); await wait(2500); await shot('studio'); await page.evaluate(() => G.studio.close?.()); await wait(800); }
if (screens.includes('skirmish')) { await page.evaluate(() => G.skirmish.open()); await wait(2000); await shot('skirmish'); await page.evaluate(() => G.skirmish.back()); await wait(800); }
if (screens.includes('duels') || screens.includes('fight') || screens.includes('pause')) {
  await page.evaluate(() => G.duels.open()); await wait(3500);
  if (screens.includes('duels')) await shot('duels');
  if (screens.includes('fight') || screens.includes('pause')) {
    await page.evaluate((k) => { G.noEstablish = true; G.duels.start(k); }, knight);
    await page.waitForFunction(() => G.state === 'play' && G.player.control, null, { timeout: 120000 }).catch(() => console.log('no control'));
    await wait(2500); if (screens.includes('fight')) await shot('fight');
    await wait(5000); if (screens.includes('fight')) await shot('fight2');
    if (screens.includes('pause')) { await page.evaluate(() => document.getElementById('btn-pause').click()); await wait(700); await shot('pause'); }
  }
}
const rep = await page.evaluate(() => ({ miss: [...window.__i18nMiss], composed: [...window.__i18nComposed] }));
fs.writeFileSync(`${out}_${lang}_miss.json`, JSON.stringify(rep, null, 1));
console.log('miss', rep.miss.length, 'composed', rep.composed.length);
await browser.close();
