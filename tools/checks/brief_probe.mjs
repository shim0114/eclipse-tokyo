// What is said (hud.say) in the first seconds of a duel entered from the select screen, and again on a retry.
// usage: node brief_probe.mjs <html> <knight>
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, knight] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate(() => { const G = window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noRender = true; G.fixedDt = 1 / 30;
  const S = window.__bp = { says: [], shown: [] }; const say = G.hud.say.bind(G.hud); G.hud.say = (who, text, dur) => { S.says.push([+G.time.toFixed(1), who, text, dur]); return say(who, text, dur); };
  G.dbgHook = () => { const p = G.player; if (p) { p.invuln = 9; } const c = G.hud.sayCur; if (c && c.text !== S.last) { S.last = c.text; S.shown.push([+G.time.toFixed(1), c.who || '', c.text]); } };
});
await page.waitForTimeout(1500);
const round = async (label, expr) => {
  await page.evaluate(`window.__bp.says.length = 0; window.__bp.shown.length = 0; window.__bp.t0 = G.time; ${expr}`);
  for (let i = 0; i < 200; i++) { await page.waitForTimeout(300); if (await page.evaluate("G.duels.screen === 'fight' && G.time - (window.__bp.tf || (window.__bp.tf = G.time)) > 9")) break; }
  const r = await page.evaluate("(() => { const S = window.__bp, t0 = S.t0; const out = { says: S.says.map(([t, w, x, d]) => `${(t - t0).toFixed(1)}s ${w}「${x}」(${d}s)`), shown: S.shown.map(([t, w, x]) => `${(t - t0).toFixed(1)}s ${w}「${x}」`) }; S.tf = 0; return out; })()");
  console.log(`-- ${knight} ${label}\n   said : ${r.says.join(' / ')}\n   shown: ${r.shown.join(' / ')}`);
};
await round('from the select screen', `G.duels.start('${knight}')`);
await round('retry', 'G.duels.retry()');
if (errors.length) console.log('ERRORS', errors.slice(0, 3));
await browser.close();
