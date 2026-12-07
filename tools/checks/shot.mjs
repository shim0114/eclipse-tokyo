// Headless screenshot tool.
// usage: node tools/checks/shot.mjs <html-file> <out-prefix> [--w=1280] [--h=720] [--wait=1500] [--eval="js"] [--shots=N] [--gap=ms] [--hash=xxx]
//        [--ready=1] wait for the game's title screen   [--steps=file.json] [[js|null, waitMs, shotName|null], ...]   [--touch=1]   [--light=1] no memory gate
import path from 'path';
import fs from 'fs';
import { chromium } from '../lib/pw.mjs';

const args = process.argv.slice(2);
const file = args[0];
const out = args[1] || 'shots/out';
const opt = {};
for (const a of args.slice(2)) {
  const m = a.match(/^--([^=]+)=(.*)$/s);
  if (m) opt[m[1]] = m[2];
}
const W = +(opt.w || 1280), H = +(opt.h || 720);
const wait = +(opt.wait || 1500);
const shots = +(opt.shots || 1);
const gap = +(opt.gap || 500);

// Memory gate. Several workers share one sandbox whose shell processes may use about 6 GB together, and a browser running the
// game on software GL takes 1.1-1.5 GB: one browser too many and the kernel kills one of them at random ("Page crashed").
// So wait for headroom, and give up with a clear message rather than take somebody's long run down.
// --light=1 skips the gate (pages without WebGL: the ad preview, the audio probe).  --memwait=seconds (default 75).
async function memoryGate() {
  if (opt.light) return;
  let dir, lim;
  try {
    const cg = fs.readFileSync('/proc/self/cgroup', 'utf8').split('\n').find((l) => l.includes(':memory:'));
    dir = '/sys/fs/cgroup/memory' + cg.split(':')[2];
    lim = +fs.readFileSync(dir + '/memory.limit_in_bytes', 'utf8');
    if (!(lim > 0) || lim > 64 * 2 ** 30) return;
  } catch (e) { return; }
  const free = () => { const st = fs.readFileSync(dir + '/memory.stat', 'utf8'); const v = (k) => +((st.match(new RegExp('^total_' + k + ' (\\d+)', 'm')) || [])[1] || 0); return (lim - v('rss') - v('shmem')) / 2 ** 20; };
  const need = +(opt.memneed || 1800), t0 = Date.now(), maxWait = +(opt.memwait || 75) * 1000;
  let said = false;
  for (;;) {
    let f; try { f = free(); } catch (e) { return; }
    if (f > need) return;
    if (Date.now() - t0 > maxWait) { console.log(`shot.mjs: not enough memory for another browser (${f | 0} MB free of ${(lim / 2 ** 20) | 0} MB shared by all workers; other browsers are running). Nothing is wrong with your code: wait a minute and run this again.`); process.exit(75); }
    if (!said) { console.log(`shot.mjs: waiting for memory (${f | 0} MB free, need ${need})...`); said = true; }
    await new Promise((r) => setTimeout(r, 2500 + Math.random() * 2500));
  }
}
await memoryGate();

const browser = await chromium.launch({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(opt.dpr || 1), hasTouch: opt.touch === '1', isMobile: opt.touch === '1' });
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => { const t = m.text(); if (!/GPU stall|Automatic fallback to software WebGL/.test(t)) logs.push(`[${m.type()}] ${t}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack || ''}`));
await page.route('https://cdnjs.cloudflare.com/**', (route) => {
  route.fulfill({ path: path.resolve('vendor/three.min.js'), contentType: 'application/javascript' });
});
await page.route('https://fonts.googleapis.com/**', (route) => route.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (route) => route.abort());
const url = 'file://' + path.resolve(file) + (opt.hash ? '#' + opt.hash : '');
await page.goto(url);
// --ready=1: wait until the game has booted to its title screen (slow machines), then the usual settle time
if (opt.ready) { try { await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow && ((document.getElementById('splash') && !document.getElementById('splash').classList.contains('hidden')) || !document.getElementById('title').classList.contains('hidden'))", null, { timeout: 180000 }); } catch (e) { console.log('ready wait failed', e.message); } }
// (the game opens on its title, which waits for a touch: the tools go straight in — quietly, without the day's supply or her greeting — unless --splash=1)
if (opt.ready && !opt.splash) { try { await page.evaluate("(() => { const G = window.__G; if (G && G.flow.enterLobby && document.getElementById('title').classList.contains('hidden')) G.flow.enterLobby(true); })()"); } catch (e) { /* an older build */ } }
try { await page.evaluate("window.G = window.__G; window.G && (window.__dbgG = true)"); } catch (e) { /* no game */ }
await page.waitForTimeout(wait);
// the duel's opening take is skipped unless asked for (--establish=1): older step files expect the fight to start at once
if (!opt.establish) { try { await page.evaluate("(() => { if (window.__G) window.__G.noEstablish = true; })()"); } catch (e) {} }
if (opt.eval) {
  try { const r = await page.evaluate(opt.eval); if (r !== undefined) console.log('eval ->', JSON.stringify(r)); } catch (e) { console.log('eval error', e.message); }
  await page.waitForTimeout(+(opt.wait2 || 400));
}
if (opt.steps) {
  // steps: JSON array of [evalJs, waitMs, outName]
  const steps = JSON.parse(fs.readFileSync(opt.steps, 'utf8'));
  for (const [js, w, name] of steps) {
    if (js) { try { const r = await page.evaluate(js); if (r !== undefined && r !== null) console.log(name || '', '->', JSON.stringify(r)); } catch (e) { console.log('step error', e.message); } }
    await page.waitForTimeout(w || 300);
    // a name "sheet:x" saves the turntable canvas (G.dbgSheet) at its own size instead of a picture of the page
    if (name && name.startsWith('sheet:')) { try { const data = await page.evaluate("document.getElementById('dbg-sheet').toDataURL('image/png')"); fs.writeFileSync(`${out}_${name.slice(6)}.png`, Buffer.from(data.split(',')[1], 'base64')); } catch (e) { console.log('sheet error', e.message); } }
    else if (name) await page.screenshot({ path: `${out}_${name}.png` });
  }
} else for (let i = 0; i < shots; i++) {
  const p = shots > 1 ? `${out}_${i}.png` : `${out}.png`;
  if (opt.evalEach) { try { await page.evaluate(`(${opt.evalEach})(${i})`); } catch (e) { console.log('evalEach error', e.message); } await page.waitForTimeout(+(opt.wait2 || 300)); }
  await page.screenshot({ path: p });
  if (i < shots - 1 && !opt.evalEach) await page.waitForTimeout(gap);
}
if (logs.length) console.log(logs.slice(0, 60).join('\n'));
await browser.close();
