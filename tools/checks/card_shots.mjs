// The title card of a stage or a boss (hud.card) in one or more languages, with the game's real web fonts (served from local
// copies), at one or more window sizes. For every name: a still, and how the name is set — the letters of each column, where
// each column starts and ends (per cent of the window's height), the size, how long the name would be in one column, and
// whether it lies inside the window.
// usage: node card_shots.mjs <html> <out-prefix> [--langs=en,ja] [--sizes=1280x720,844x390,390x844] [--only=3,7] [--shots=0]
//        [--behind=endless [--ward=2]]
//   --only: positions in the list below (from 0)      --shots=0: numbers only, no stills
//   --behind=endless: the stills are taken in a street of the endless night instead of the lobby (ward 0-4)
//   --css='…': a style rule to try on the card, added to the page before the cards are shown
// A line that ends in "!!": the card leaves the window (OUTSIDE), or a text in several columns — the name or its small line —
// reaches the top or bottom tenth of the window (EDGE) or has a column of one or two letters (STUB).
import path from 'path';
import fs from 'fs';
import { chromium, FONTS } from '../lib/pw.mjs';
const [html, out, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
// (the names as the game passes them: Japanese, with the small line as it is in the source; the page puts the name into the language)
const NAMES = [
  ['雨の渋谷', 'ACT 1 — SHIBUYA LOCKDOWN'], ['電脳街', 'ACT 2 — AKIHABARA, THE ELECTRIC WARD'], ['提灯街', 'ACT 3 — ASAKUSA, THE LANTERN WARD'],
  ['紅ノ塔', 'ACT 4 — TOKYO TOWER, THE CRIMSON KEEP-GATE'], ['天ノ柱', 'ACT 5 — ORBITAL ELEVATOR'],
  ['秋葉原・電脳街', 'ENDLESS NIGHT'], ['浅草・提灯街', 'ENDLESS NIGHT'], ['東京タワー・紅ノ塔', 'ENDLESS NIGHT — LAP 2'], ['軌道エレベーター〈天ノ柱〉', 'ENDLESS NIGHT'],
  ['土蜘蛛', 'ASSAULT PLATFORM — TSUCHIGUMO', true], ['ホオズキ', 'IMPERIAL ONI PRINCESS — HOZUKI', true], ['八咫烏', 'TOWER GUARDIAN — YATAGARASU', true],
  ['訓練完了', 'TRAINING COMPLETE'],
];
const only = opt.only ? opt.only.split(',').map(Number) : NAMES.map((_, i) => i);
const fam = [['chakra-petch', [500, 600, 700]], ['dela-gothic-one', [400]], ['mochiy-pop-one', [400]], ['yuji-boku', [400]], ['zen-antique', [400]], ['zen-kaku-gothic-new', [500, 700]]];
let css = '';
for (const [pkg, ws] of fam) for (const w of ws) { const f = path.join(FONTS, pkg, `${w}.css`); if (fs.existsSync(f)) css += fs.readFileSync(f, 'utf8').replace(/url\(\.\/files\//g, `url(https://fonts.gstatic.com/local/${pkg}/`) + '\n'; }
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const size of (opt.sizes || '1280x720').split(',')) {
  const [W, H] = size.split('x').map(Number);
  for (const lang of (opt.langs || 'en,ja').split(',')) {
    const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
    page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
    await page.addInitScript((l) => { try { localStorage.setItem('gessyoku.lang', JSON.stringify(l)); localStorage.setItem('gessyoku.tut', 'true'); } catch (e) {} }, lang);
    await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: css, contentType: 'text/css' }));
    await page.route('https://fonts.gstatic.com/local/**', (r) => { const m = new URL(r.request().url()).pathname.match(/^\/local\/([^/]+)\/(.+)$/); const f = m && path.join(FONTS, m[1], 'files', m[2]); if (f && fs.existsSync(f)) r.fulfill({ path: f, contentType: 'font/woff2' }); else r.abort(); });
    await page.goto('file://' + path.resolve(html));
    await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
    await page.evaluate(() => document.fonts.ready);
    // (leave the title screen only once it is up: the page shows it a moment after the game says "title", and a lobby entered
    // before that keeps the title screen lying over it)
    await page.waitForFunction(() => !document.getElementById('splash').classList.contains('hidden'), null, { timeout: 60000 });
    await page.evaluate(() => { window.G = window.__G; G.flow.enterLobby(true); });
    await page.waitForFunction(() => document.getElementById('splash').classList.contains('hidden'), null, { timeout: 60000 });
    // (behind the card: the lobby, or with --behind=endless a street of the endless night, where the card really appears)
    if (opt.behind === 'endless') {
      await page.evaluate((w) => { G.dbgEndless = { ward: w, i: 0 }; G.flow.startEndless(); }, +(opt.ward || 2));
      await page.waitForFunction(() => G.state === 'play' && G.player.control, null, { timeout: 150000 });
    }
    if (opt.css) await page.addStyleTag({ content: opt.css });                             // (a style to try, before it goes into the page)
    await page.waitForTimeout(1500);
    for (const i of only) {
      const [k, s, boss] = NAMES[i];
      // (the card fades after two seconds, and a page drawn in software may need that long for two frames: once the name has
      // been fitted — a frame after it is set — the card is held fully shown for the numbers and the still)
      await page.evaluate(([k, s, boss]) => { const c = document.getElementById('card'); c.style.animation = ''; c.style.opacity = ''; G.hud.card(k, s, !!boss); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => { c.style.animation = 'none'; c.style.opacity = '1'; setTimeout(r, 60); }))); }, [k, s, boss]);
      const m = await page.evaluate(() => {
        const K = document.getElementById('card-k'), S = document.getElementById('card-s');
        // (the columns the letters fall in — lines, when the name is set across — in reading order, each with its letters and
        // where it starts and ends)
        const cols = (el) => {
          const across = getComputedStyle(el).writingMode === 'horizontal-tb', out = [], rg = document.createRange();
          const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let n = w.nextNode(); n; n = w.nextNode()) for (let i = 0; i < n.nodeValue.length; i++) {
            rg.setStart(n, i); rg.setEnd(n, i + 1);
            const b = rg.getBoundingClientRect(); if (!b.width || !b.height) continue;            // (a space at a break has no box)
            const p = across ? (b.top + b.bottom) / 2 : (b.left + b.right) / 2, tol = parseFloat(getComputedStyle(n.parentElement).fontSize) * 0.45;
            let c = out.find((q) => Math.abs(q.p - p) < tol); if (!c) out.push(c = { p, t: '', a: 1e9, z: -1e9, l: 1e9, r: -1e9 });
            c.t += n.nodeValue[i]; c.a = Math.min(c.a, across ? b.left : b.top); c.z = Math.max(c.z, across ? b.right : b.bottom); c.l = Math.min(c.l, b.left); c.r = Math.max(c.r, b.right);
          }
          return out.map((c) => ({ t: c.t.trim(), a: Math.round(c.a), z: Math.round(c.z), l: Math.round(c.l), r: Math.round(c.r) }));
        };
        // (how long the name is in one column, against the height of the window)
        const keep = K.style.whiteSpace; K.style.whiteSpace = 'nowrap'; const one = K.scrollHeight; K.style.whiteSpace = keep;
        const kc = cols(K), sc = cols(S), all = kc.concat(sc);
        return { text: K.textContent, across: getComputedStyle(K).writingMode === 'horizontal-tb', size: [...new Set([K, ...K.querySelectorAll('*')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())).map((e) => +parseFloat(getComputedStyle(e).fontSize).toFixed(1)))], one, kc, sc, ssize: +parseFloat(getComputedStyle(S).fontSize).toFixed(1),
          box: [Math.min(...all.map((c) => c.l)), Math.min(...all.map((c) => c.a)), Math.max(...all.map((c) => c.r)), Math.max(...all.map((c) => c.z))], vw: innerWidth, vh: innerHeight };
      });
      const pc = (y) => Math.round(100 * y / m.vh);
      const inside = m.box[0] >= 0 && m.box[1] >= 0 && m.box[2] <= m.vw && m.box[3] <= m.vh;
      // (a text in several columns must keep clear of the top and the bottom of the window — the top has the notices — and must
      // not leave a column of one or two letters)
      const many = m.kc.length > 1 || m.sc.length > 1, cs = (m.kc.length > 1 ? m.kc : []).concat(m.sc.length > 1 ? m.sc : []);
      const tight = cs.some((c) => c.a < 0.1 * m.vh || c.z > 0.9 * m.vh), stub = cs.some((c) => c.t.replace(/\s/g, '').length < 3);
      const flag = !inside || tight || stub; if (flag) bad++;
      const show = (c) => `${c.t} ${pc(c.a)}-${pc(c.z)}%`;
      console.log(`${size} ${lang} #${i} ${m.kc.length} ${m.across ? 'line' : 'column'}${m.kc.length > 1 ? 's' : ''} [${m.kc.map(show).join(' | ')}] ${m.size.join('/')}px, one column would be ${pc(m.one)}% of the height; small line ${m.sc.length} [${m.sc.length > 1 ? m.sc.map(show).join(' | ') : m.sc.map((c) => `${pc(c.a)}-${pc(c.z)}%`).join('')}] ${m.ssize}px; x ${m.box[0]}-${m.box[2]}${inside ? '' : ' OUTSIDE'}${tight ? ' EDGE' : ''}${stub ? ' STUB' : ''}${flag ? ' !!' : ''}`);
      if (opt.shots !== '0') await page.screenshot({ path: `${out}_${size}_${lang}_${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 84 });
    }
    await page.context().close();
  }
}
await browser.close();
console.log(bad ? `${bad} card(s) to look at (!!)` : 'every card is inside the window, clear of its edges when in several columns, with no stub of a column');
