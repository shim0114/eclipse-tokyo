// Touch her in the lobby (real mouse events), start a duel, and write down every plain value of the player, her model, her
// animator, the camera and the input layer once the fight is under way — to be compared with a run without the touch.
// usage: node dump_touch.mjs <html> <mode> <out.json> [--knight=shizuru] [--bot=1]
import path from 'path';
import fs from 'fs';
import { chromium } from '../lib/pw.mjs';
const [file, mode, out, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const knight = opt.knight || 'shizuru';
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 800, height: 500 } })).newPage();
const logs = []; page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message));
await page.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ path: path.resolve('vendor/three.min.js'), contentType: 'application/javascript' }));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.addInitScript(() => { let s = 12345; Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; });
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 240000, polling: 200 });
await page.evaluate("window.G = window.__G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noEstablish = true; 1");
const sleep = (ms) => page.waitForTimeout(ms);
await sleep(4000);
const at = (bone, dy = 0) => page.evaluate(([bone, dy]) => { const G = window.G, h = G.player.h, v = new THREE.Vector3(); h.group.updateMatrixWorld(true); h.rig.b(bone).localToWorld(v.set(0, dy, 0)); v.project(G.camera); const r = document.getElementById('stage').getBoundingClientRect(); return [r.left + (v.x * .5 + .5) * r.width, r.top + (.5 - v.y * .5) * r.height]; }, [bone, dy]);
const zone = (x, y) => page.evaluate(([x, y]) => { const h = window.G.lobby.pickAt(x, y); return h ? h.where : null; }, [x, y]);
const did = [];
const tap = async (bone, dy = 0) => { const [x, y] = await at(bone, dy); did.push(`tap ${bone}->${await zone(x, y)}`); await page.mouse.move(x, y); await page.mouse.down(); await sleep(70); await page.mouse.up(); await sleep(1200); };
const M = mode.split('+');
if (M.includes('chest')) await tap('chest', .12);
if (M.includes('face')) await tap('head', .04);
if (M.includes('head')) await tap('head', .15);
if (M.includes('cloth')) await tap('hips', -.1);
if (M.includes('hand')) await tap('handR', 0);
if (M.includes('stroke')) { const [x, y] = await at('head', .15); did.push(`stroke from ${await zone(x, y)}`); await page.mouse.move(x - 10, y); await page.mouse.down(); for (let i = 0; i < 24; i++) { await page.mouse.move(x - 10 + 20 * Math.sin(i * .6), y + 2 * Math.cos(i)); await sleep(45); } await page.mouse.up(); await sleep(900); }
if (M.includes('turn')) { const [x, y] = await at('hips', .1); did.push(`drag from ${await zone(x, y)}`); await page.mouse.move(x, y); await page.mouse.down(); for (let i = 1; i <= 20; i++) { await page.mouse.move(x + i * 14, y); await sleep(30); } await page.mouse.up(); await sleep(600); }
if (M.includes('held')) { const [x, y] = await at('chest', .12); did.push('press and hold on her, never released'); await page.mouse.move(x, y); await page.mouse.down(); await sleep(300); }
await page.evaluate(() => { window.__dump = () => {
  const G = window.G, seen = new Set(), out = {};
  const walk = (o, pre, depth) => {
    if (!o || typeof o !== 'object' || seen.has(o) || depth > 2) return; seen.add(o);
    for (const k of Object.keys(o)) {
      let v; try { v = o[k]; } catch (e) { continue; }
      const key = pre + '.' + k;
      if (v === null || v === undefined) out[key] = String(v);
      else if (typeof v === 'number') out[key] = Number.isFinite(v) ? +v.toFixed(3) : String(v);
      else if (typeof v === 'boolean' || typeof v === 'string') out[key] = typeof v === 'string' ? v.slice(0, 40) : v;
      else if (typeof v === 'function') continue;
      else if (v.isVector3 || v.isVector2 || v.isEuler || v.isQuaternion || v.isColor) out[key] = Object.values(v).filter((x) => typeof x === 'number').map((x) => +x.toFixed(3)).join(',');
      else if (ArrayBuffer.isView(v)) { if (v.length <= 80) out[key] = Array.from(v).map((x) => +(+x).toFixed(3)).join(','); }
      else if (Array.isArray(v)) { out[key + '#'] = v.length; if (v.length <= 6) v.forEach((x, i) => { if (x && typeof x === 'object') walk(x, key + '[' + i + ']', depth + 1); else if (typeof x !== 'function') out[key + '[' + i + ']'] = typeof x === 'number' ? +x.toFixed(3) : String(x).slice(0, 30); }); }
      else if (v.isObject3D) { out[key + '@pos'] = v.position.toArray().map((x) => +x.toFixed(3)).join(','); out[key + '@rot'] = [v.rotation.x, v.rotation.y, v.rotation.z].map((x) => +x.toFixed(3)).join(','); out[key + '@vis'] = v.visible; }
      else if (v.constructor === Object || depth < 1) walk(v, key, depth + 1);
    }
  };
  const p = G.player;
  walk(p, 'p', 0); walk(p.h, 'h', 0); walk(p.anim, 'A', 0); walk(G.cam, 'cam', 0); walk(G.input, 'inp', 0); walk(G.lobby, 'lobby', 0); walk(G.lobby.motion, 'motion', 0);
  for (const k of Object.keys(G)) { const v = G[k]; if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') out['G.' + k] = typeof v === 'number' ? +v.toFixed(3) : v; }
  // bones: local rotations of the whole rig (her pose)
  const rig = p.h.rig; if (rig && rig.bones) rig.bones.forEach((b, i) => { out['bone.' + (b.name || i)] = [b.rotation.x, b.rotation.y, b.rotation.z].map((x) => +x.toFixed(3)).join(','); });
  return out;
}; });
const dump = () => page.evaluate(() => window.__dump());
const D = { mode, did };
D.lobby = await dump();
await page.evaluate((k) => { const G = window.G; G.noRender = true; G.fixedDt = 1 / 30; window.__first = null; window.__n = 0;
  G.dbgHook = () => { if (G.state === 'play' && G.duels.screen === 'fight' && !G.cinematic && G.player.control) { window.__n++; if (window.__n === 2) window.__first = window.__dump(); } };
  G.duels.start(k); }, knight);
for (let i = 0; i < 600; i++) { await sleep(100); if (await page.evaluate("G.state === 'play' && G.duels.screen === 'fight' && !G.cinematic && G.player.control")) break; }
await sleep(600);
D.fight = await page.evaluate(() => window.__first);
if (opt.bot) { await page.evaluate("G.bot = true; 1"); await sleep(2500); await page.evaluate("G.bot = false; 1"); await sleep(300); D.after = await dump(); }
await page.evaluate("G.noRender = false; G.fixedDt = 1e-6; 1"); await sleep(1500);
await page.screenshot({ path: out.replace(/\.json$/, '.png') });
D.logs = logs; fs.writeFileSync(out, JSON.stringify(D));
console.log(mode, did.join('; '), 'keys', Object.keys(D.fight).length, logs.slice(0, 3).join(' | '));
await browser.close();
