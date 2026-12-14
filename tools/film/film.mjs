// Films the game frame by frame: the page's clock is the film's (clock.js), one game frame per picture, sound rendered
// offline by the game's own audio engine. A scene is a module that exports { name, secs, setup(page, api), frame?(page, f, api) }.
// usage: node tools/film/film.mjs <html> <scene.mjs> <out dir> [--w=1920 --h=1080 --fps=30 --quality=high --secs=s --frames=n --every=1
//        --lang=en --dynamic=false --seed=7 --stem=sfx|music|sfxnoamb --audioonly=1 --nosound=1 --faithful=1]
//   --stem: only that side of the game's sound is written (effects with the place's ambience, music, or effects without ambience).
//           The ultimate plays a printed soundtrack of its own (its score and its effects together) while everything else is
//           faded out: an effects stem carries it whole, a music stem leaves it out and plays the stage's music straight through
//   --audioonly: no pictures, the sound only (fast)   --every=n: a picture every n frames (previews)
//   --ranges=a-b,c-d: pictures only of those frames (b excluded) — the rest of a long take runs unseen, with its sound
//   --resume=1: carry on a take that was cut short. Pictures that are there are not taken again; the run is checked against
//               them first (one picture is taken once more and compared with its file) and stops with exit code 3 if it is
//               not the same run. Two runs of a take play out alike but are not the same picture for picture (rain, grain,
//               the phase of an idle sway), so a take without ranges carries on only if that picture is the same to the
//               byte — in practice it is filmed again — and a take with ranges starts again at the first range that is
//               not complete: a seam can then only fall on a cut.
import path from 'path';
import fs from 'fs';
import { pathToFileURL, fileURLToPath } from 'url';
import { execFileSync } from 'child_process';
import { chromium, FONTS } from '../lib/pw.mjs';
const [file, sceneFile, outDir, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const W = +(opt.w || 1920), H = +(opt.h || 1080), FPS = +(opt.fps || 30), lang = opt.lang || 'en', quality = opt.quality || 'high';
const scene = (await import(pathToFileURL(path.resolve(sceneFile)).href)).default;
const HERE = path.dirname(fileURLToPath(import.meta.url));
// the game's web fonts, served from the local copies
const fam = [['chakra-petch', [500, 600, 700]], ['dela-gothic-one', [400]], ['mochiy-pop-one', [400]], ['yuji-boku', [400]], ['zen-antique', [400]], ['zen-kaku-gothic-new', [500, 700]]];
let css = '';
for (const [pkg, ws] of fam) for (const w of ws) { const f = path.join(FONTS, pkg, `${w}.css`); if (fs.existsSync(f)) css += fs.readFileSync(f, 'utf8').replace(/url\(\.\/files\//g, `url(https://fonts.gstatic.com/local/${pkg}/`).replace(/font-display:\s*swap/g, 'font-display: block') + '\n'; }
if (!css) console.log('WARNING: the web fonts were not found in node_modules/@fontsource (run `npm install`): the page falls back to system fonts');
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--font-render-hinting=none'] });
const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: 'en-US' })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GPU stall|WebGL|Failed to load resource/.test(m.text())) errors.push('[console] ' + m.text()); });
await page.addInitScript({ path: path.join(HERE, 'clock.js') });
await page.addInitScript({ path: path.join(HERE, 'bot.js') });
await page.addInitScript(([l, dyn, q, extra]) => { try { localStorage.setItem('gessyoku.lang', JSON.stringify(l)); localStorage.setItem('gessyoku.dynamic', dyn); localStorage.setItem('gessyoku.tut', 'true'); localStorage.setItem('gessyoku.quality', JSON.stringify(q)); for (const [k, v] of Object.entries(extra || {})) localStorage.setItem('gessyoku.' + k, JSON.stringify(v)); } catch (e) {} },
  [lang, opt.dynamic || 'false', quality, scene.store || {}]);
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: css, contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/local/**', (r) => { const m = new URL(r.request().url()).pathname.match(/^\/local\/([^/]+)\/(.+)$/); const f = m && path.join(FONTS, m[1], 'files', m[2]); if (f && fs.existsSync(f)) r.fulfill({ path: f, contentType: f.endsWith('2') ? 'font/woff2' : 'font/woff' }); else r.abort(); });
await page.goto(pathToFileURL(path.resolve(file)).href);
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 240000 });
const secs = +(opt.secs || scene.secs), frames = +(opt.frames || Math.round(secs * FPS)), every = +(opt.every || 1);
await page.evaluate(async ({ FPS, secs, stem, pre }) => {
  const G = window.G = window.__G; G.noDRS = true; G.tutDone = true;
  await document.fonts.ready;
  // sound: the game's own engine, rendering into an offline context that the film's clock drives
  const sr = 48000, ctx = new OfflineAudioContext(2, Math.ceil((secs + 1 + pre) * sr), sr);
  window.__snd = { ctx, sr }; G.audio.init(ctx, ctx.destination);
  // stems: the sound effects alone (with the place's own ambience), or the music alone. The reverbs and the echo are shared,
  // so the other side's sends are unplugged as well as its bus.
  const A = G.audio;
  if (stem === 'sfx') { A.musBus.disconnect(); A.musHall.disconnect(); A.musPlate.disconnect(); A.dIn.disconnect(); }
  if (stem === 'sfxnoamb') { A.musBus.disconnect(); A.musHall.disconnect(); A.musPlate.disconnect(); A.dIn.disconnect(); A.ambBus.disconnect(); A.ambHall.disconnect(); }
  if (stem === 'music') { A.sfxOut.disconnect(); A.ambBus.disconnect(); A.sfxPlate.disconnect(); A.sfxHall.disconnect(); A.ambHall.disconnect(); }
  // The ultimate's own soundtrack (zanshin_sound.js: two printed stems, its score and its effects) goes straight to the game's
  // two user gates, past the buses unplugged above, and fades every bus out while it plays. In a music-only run that put
  // the whole ultimate (blade and all) into the music wherever the player in that run happened to use it, with a hole in the
  // stage's music around it. Without the gates that soundtrack is never started and the buses are left alone, so the run
  // is the stage's music, unbroken. (Where a cut shows an ultimate, its effects take brings the soundtrack, and the plan
  // tells the bed to step aside: "aside" in mixaudio.py.)
  if (stem === 'music') A.gates = null;
  G.fixedDt = 1 / FPS;
}, { FPS, secs, stem: opt.stem || '', pre: scene.preroll ?? 150 });
const api = { W, H, FPS, opt, wait: (ms) => page.waitForTimeout(ms),
  // a pointer drawn on the page (the film has no real one): glide to the middle of an element, press it
  async cursor(x, y) { await page.evaluate(([x, y]) => { let c = document.getElementById('film-cursor'); if (!c) { c = document.createElement('div'); c.id = 'film-cursor'; c.setAttribute('data-noi18n', ''); c.style.cssText = 'position:fixed;left:0;top:0;width:26px;height:26px;z-index:99999;pointer-events:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.7))'; c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l15 9.2-6.6 1.5L9.5 19z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>'; document.body.appendChild(c); } c.style.transform = `translate(${x - 4}px,${y - 2}px)`; }, [x, y]); await page.mouse.move(x, y); },
  async centre(sel) { return page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel); },
  async press(x, y) { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up(); },
  // from now on nothing in the game pulls at the music's mix (no ducking, no stings, no change of piece): for a music-only
  // run whose music is laid under a cut as one unbroken piece (the plan's "beds")
  async freezeMix() { await page.evaluate(() => { const A = G.audio, t = A.now();
    A.frame = () => {}; for (const k of ['duck', 'dip', 'sting', 'music']) if (typeof A[k] === 'function') A[k] = () => {};
    for (const g of [A.musDip, A.musState, A.musDuck, A.musHall, A.musPlate]) { try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(1, t, 0.08); } catch (e) {} }
    try { A.musLP.frequency.cancelScheduledValues(t); A.musLP.frequency.setTargetAtTime(20000, t, 0.08); A.musHP.frequency.setTargetAtTime(20, t, 0.08); } catch (e) {} }); },
  // run the game without filming (still on the film's clock): n frames
  // (the sound's clock runs with it, so what sounds before the first picture has died away by then instead of piling up on it)
  async skip(n) { await page.evaluate(({ n, ms, dt }) => { const A = G.audio; for (let i = 0; i < n; i++) { A.vt += dt; window.__film.advance(ms); A._tick(); } }, { n, ms: 1000 / FPS, dt: 1 / FPS }); } };
fs.mkdirSync(outDir, { recursive: true });
await scene.setup(page, api);
await page.evaluate((seed) => { window.__film.start(seed); window.__sndT0 = null; }, +(opt.seed || process.env.SEED || 7));
if (scene.ready) await scene.ready(page, api);                     // (on the film's clock, before the first picture: api.skip)
await page.evaluate(() => { const A = G.audio; window.__sndT0 = A.vt; });
const t0 = Date.now(); let shotMs = 0, stepMs = 0, shot = frames;
// (a range is drawn from a few frames before its first picture: what eases per drawn frame — the mirror, the focus — has settled by then)
const ranges = opt.ranges ? opt.ranges.split(',').map((r) => r.split('-').map(Number)) : null, WARM = 8;
const wanted = (f) => !ranges || ranges.some(([a, b]) => f >= a && f < b), drawn = (f) => !ranges || ranges.some(([a, b]) => f >= a - WARM && f < b);
let nr = false;
const pic = (f) => path.join(outDir, `f${String(f).padStart(5, '0')}.jpg`), JPEG = +(opt.jpeg || 92);
// --resume: `from` = the first frame still to be taken, `check` = the frame taken once more and compared with its file
let from = 0, check = -1, exact = false;
if (opt.resume && !opt.audioonly) {
  const mine = (f) => f % every === 0 && wanted(f), have = (f) => fs.existsSync(pic(f));
  if (ranges) {
    const open = [...ranges].sort((x, y) => x[0] - y[0]).find(([a, b]) => { for (let f = a; f < Math.min(b, frames); f++) if (mine(f) && !have(f)) return true; return false; });
    if (open) { from = open[0]; for (let f = open[0]; f < open[1]; f++) if (have(f)) fs.unlinkSync(pic(f)); } else from = frames;
    for (let f = from - 1; f >= 0; f--) if (mine(f) && have(f)) { check = f; break; }
  } else {
    for (let f = 0; f < frames; f++) { if (mine(f) && have(f)) check = f; else if (mine(f)) break; }
    from = check + 1; exact = true;
  }
  console.log(`resume: pictures from frame ${from}` + (check >= 0 ? `, checked against frame ${check}` : ''));
}
const taken = (f) => f < from && !(check >= 0 && f >= check - WARM && f <= check);
for (let f = 0; f < frames; f++) {
  let a = Date.now();
  if (scene.frame && (await scene.frame(page, f, api)) === 'stop') { shot = f; console.log(`${scene.name} stopped by the scene at frame ${f}`); break; }
  const skip = !!opt.audioonly || taken(f) || (!opt.faithful && (f % every !== 0 || !drawn(f)));
  if (skip !== nr) { nr = skip; await page.evaluate((nr) => { G.noRender = nr; }, nr); }
  await page.evaluate(({ ms, dt }) => { const A = G.audio; A.vt += dt; window.__film.advance(ms); A._tick(); }, { ms: 1000 / FPS, dt: 1 / FPS });
  stepMs += Date.now() - a; a = Date.now();
  if (f === check) {
    const now = await page.screenshot({ type: 'jpeg', quality: JPEG }), was = fs.readFileSync(pic(f));
    let same = now.equals(was), diff = same ? 0 : -1;
    if (!same && !exact) { const tmp = pic(f) + '.check.jpg'; fs.writeFileSync(tmp, now);
      diff = +execFileSync('python3', ['-c', 'import sys;from PIL import Image,ImageChops,ImageStat;a=Image.open(sys.argv[1]).convert("RGB");b=Image.open(sys.argv[2]).convert("RGB");print(sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3)', tmp, pic(f)], { encoding: 'utf8' }); fs.unlinkSync(tmp); same = diff < 16; }      // (two runs of one take differ in their rain, grain and idle sway: about 4 to 10; another scene is far above)
    console.log(`resume: frame ${f} ${now.equals(was) ? 'is the same picture to the byte' : same ? `differs a little from its file (mean ${diff.toFixed(2)} of 255): the same run` : `is NOT the picture in its file${diff >= 0 ? ` (mean difference ${diff.toFixed(2)} of 255)` : ''}: this is a different run — film the take from the start`}`);
    if (!same) { await browser.close(); process.exit(3); }
  }
  if (f >= from && f % every === 0 && !opt.audioonly && wanted(f)) await page.screenshot({ path: pic(f), type: 'jpeg', quality: JPEG });
  shotMs += Date.now() - a;
  if (f % 30 === 29 || f === frames - 1) console.log(`${scene.name} frame ${f + 1}/${frames}  ${((Date.now() - t0) / (f + 1) / 1000).toFixed(2)} s/frame (step ${(stepMs / (f + 1)).toFixed(0)} ms, shot ${(shotMs / (f + 1)).toFixed(0)} ms)`);
}
// the sound of exactly the filmed stretch
if (!opt.nosound) {
  const b64 = await page.evaluate(async ({ frames, FPS }) => {
    const { ctx, sr } = window.__snd, buf = await ctx.startRendering();
    const i0 = Math.max(0, Math.round((window.__sndT0 || 0) * sr)), n = Math.min(buf.length - i0, Math.round(frames / FPS * sr)), L = buf.getChannelData(0), R = buf.getChannelData(1);
    const pcm = new Int16Array(n * 2); let peak = 0;
    for (let i = 0; i < n; i++) { const l = L[i0 + i], r = R[i0 + i]; peak = Math.max(peak, Math.abs(l), Math.abs(r)); pcm[2 * i] = Math.max(-32768, Math.min(32767, Math.round(l * 32767))); pcm[2 * i + 1] = Math.max(-32768, Math.min(32767, Math.round(r * 32767))); }
    const u8 = new Uint8Array(pcm.buffer); let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768));
    return { b64: btoa(s), sr, n, peak };
  }, { frames: shot, FPS });
  const pcm = Buffer.from(b64.b64, 'base64'), hd = Buffer.alloc(44);
  hd.write('RIFF', 0); hd.writeUInt32LE(36 + pcm.length, 4); hd.write('WAVEfmt ', 8); hd.writeUInt32LE(16, 16); hd.writeUInt16LE(1, 20); hd.writeUInt16LE(2, 22); hd.writeUInt32LE(b64.sr, 24); hd.writeUInt32LE(b64.sr * 4, 28); hd.writeUInt16LE(4, 32); hd.writeUInt16LE(16, 34); hd.write('data', 36); hd.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(path.join(outDir, 'sound.wav'), Buffer.concat([hd, pcm]));
  console.log(`sound: ${(b64.n / b64.sr).toFixed(2)} s, peak ${b64.peak.toFixed(3)}`);
}
const fe = await page.evaluate('window.__film.errors.slice(0, 5)');
if (errors.length || fe.length) console.log('ERRORS', errors.slice(0, 6), fe);
console.log(`done ${scene.name}: ${shot} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
await browser.close();
