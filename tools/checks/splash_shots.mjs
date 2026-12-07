// The title screen in every language, with the game's real web fonts (served from local copies), at one or more window sizes.
// usage: node splash_shots.mjs <html> <out-prefix> [--sizes=1280x720,844x390]
import path from 'path';
import fs from 'fs';
import { chromium, FONTS } from '../lib/pw.mjs';
const [html, out, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const fam = [['chakra-petch', [500, 600, 700]], ['dela-gothic-one', [400]], ['mochiy-pop-one', [400]], ['yuji-boku', [400]], ['zen-antique', [400]], ['zen-kaku-gothic-new', [500, 700]]];
let css = '';
for (const [pkg, ws] of fam) for (const w of ws) { const f = path.join(FONTS, pkg, `${w}.css`); if (fs.existsSync(f)) css += fs.readFileSync(f, 'utf8').replace(/url\(\.\/files\//g, `url(https://fonts.gstatic.com/local/${pkg}/`) + '\n'; }
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const size of (opt.sizes || '1280x720').split(',')) {
  const [W, H] = size.split('x').map(Number);
  for (const lang of (opt.langs || 'ja,en,zh-Hans,zh-Hant,ko').split(',')) {
    const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
    await page.addInitScript((l) => { try { localStorage.setItem('gessyoku.lang', JSON.stringify(l)); } catch (e) {} }, lang);
    await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: css, contentType: 'text/css' }));
    await page.route('https://fonts.gstatic.com/local/**', (r) => { const m = new URL(r.request().url()).pathname.match(/^\/local\/([^/]+)\/(.+)$/); const f = m && path.join(FONTS, m[1], 'files', m[2]); if (f && fs.existsSync(f)) r.fulfill({ path: f, contentType: 'font/woff2' }); else r.abort(); });
    await page.goto('file://' + path.resolve(html));
    await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1500);
    const info = await page.evaluate(() => { const h = document.querySelector('#splash h1'), r = h.getBoundingClientRect(); return { text: h.textContent, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), vh: innerHeight, vw: innerWidth, title: document.title, font: getComputedStyle(h).fontFamily.slice(0, 40), weight: getComputedStyle(h).fontWeight }; });
    console.log(size, lang, JSON.stringify(info));
    await page.screenshot({ path: `${out}_${size}_${lang}.jpg`, type: 'jpeg', quality: 88 });
    await page.context().close();
  }
}
await browser.close();
