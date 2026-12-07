// Walks the game's other modes in one language with a player who cannot fall, and lists the texts with no wording.
// usage: node harvest.mjs <html> <lang> [--secs=40]
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, lang, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const secs = +(opt.secs || 40);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
await page.addInitScript((l) => { try { localStorage.setItem('gessyoku.lang', JSON.stringify(l)); } catch (e) {} }, lang);
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate(() => { const G = window.G = window.__G; G.noDRS = true; G.noRender = true; G.fixedDt = 1 / 20; G.flow.enterLobby(true);
  const inp = G.input; let n = 0;
  G.dbgHook = () => { if (G.state !== 'play') return; const p = G.player; if (!p) return; p.hp = p.maxHp; n++;
    if (window.__bot === false) return;
    const e = G.enemies.filter((x) => x.alive).sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
    if (e && window.__kill) { e.hp = Math.min(e.hp, e.maxHp * (e.duel || e === G.flow.boss ? .995 : .5)); }
    if (n % 6 === 0) { inp._set('attack', 'h', true); setTimeout(() => inp._set('attack', 'h', false), 30); }
    if (n % 90 === 45) { inp._set('dodge', 'h', true); setTimeout(() => inp._set('dodge', 'h', false), 30); }
    if (n % 400 === 200 && p.startUlt && G.canUlt()) { p.ult = p.ultMax || 100; }
  };
});
const wait = (ms) => page.waitForTimeout(ms);
const step = async (label, expr, ms) => { try { await page.evaluate(expr); } catch (e) { console.log('!', label, String(e).split('\n')[0]); } await wait(ms); const st = await page.evaluate("G.state + '/' + (G.mode || '')"); console.log('step', label, st); };
await wait(1500);
// panels
for (const id of ['m-opt', 'm-how', 'm-cur', 'm-news', 'm-shop', 'm-gift']) await step('panel ' + id, `document.getElementById('${id}')?.click(); setTimeout(() => { for (const b of document.querySelectorAll('.panel:not(.hidden) [data-close], #shop-close, #gift-close')) b.click(); if (G.duels?.visible) G.duels.back(); }, 900)`, 1500);
await step('studio', 'G.studio.open()', 2500); await step('studio close', 'G.studio.close ? G.studio.close() : G.studio.back?.()', 1200);
await step('viewer', 'G.flow.openViewer()', 2000); await step('viewer close', 'G.flow.closeViewer()', 1200);
await step('skirmish open', 'G.skirmish.open()', 2000);
await step('skirmish start', 'window.__kill = true; (G.skirmish.start || G.skirmish.go).call(G.skirmish)', secs * 400);
await step('to title', 'G.paused && document.getElementById("pz-resume").click(); G.flow.toTitle()', 2500);
await step('training', 'window.__kill = false; G.flow.startTraining()', secs * 500);
await step('to title', 'G.flow.toTitle()', 2500);
await step('endless', 'window.__kill = true; G.flow.startEndless()', secs * 500);
await step('to title', 'G.flow.toTitle()', 2500);
for (const act of [1, 2, 3, 4, 5]) { await step('act ' + act, `window.__kill = true; G.flow.jumpTo(${act})`, secs * 350); await step('act boss ' + act, `G.flow.jumpTo(${act}, 'boss')`, secs * 350); }
await step('to title', 'G.flow.toTitle()', 2500);
const rep = await page.evaluate(() => ({ miss: [...window.__i18nMiss], composed: [...window.__i18nComposed] }));
console.log('I18N-MISS ' + JSON.stringify(rep.miss)); console.log('I18N-COMPOSED ' + JSON.stringify(rep.composed));
if (errors.length) console.log('ERRORS', errors.slice(0, 6));
await browser.close();
