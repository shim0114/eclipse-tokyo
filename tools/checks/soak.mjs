// Duel soak: run one knight against a scripted player persona, fast, without rendering.
// usage: node soak.mjs <html> <knight> <persona> [--secs=150] [--phaseAt=50,100] [--dt=0.05]
// personas: aggro (mashes), turtle (guards and parries on glints), distant (keeps away), evasive (rolls a lot), mixed
import path from 'path';
import { chromium } from '../lib/pw.mjs';

const [file, knight, persona = 'mixed', ...rest] = process.argv.slice(2);
const opt = {};
for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const secs = +(opt.secs || 150), dt = +(opt.dt || 0.05);
const phaseAt = (opt.phaseAt || '50,100').split(',').map(Number);

const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
if (process.env.GLANG) await page.addInitScript((l) => { try { localStorage.setItem('gessyoku.lang', JSON.stringify(l)); } catch (e) {} }, process.env.GLANG);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
page.on('console', (m) => { if (m.type() === 'error' && !/GPU stall|WebGL/.test(m.text())) errors.push('[console] ' + m.text()); });
await page.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ path: path.resolve('vendor/three.min.js'), contentType: 'application/javascript' }));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate(() => { const G = window.__G; if (G.flow.enterLobby) G.flow.enterLobby(true); });
await page.waitForTimeout(1500);
await page.evaluate(({ knight, persona, dt, phaseAt, real, opt_all, outfit }) => {
  const G = window.__G; window.G = G;
  G.noDRS = true; G.tutDone = true;
  if (outfit) { G.look = { ...G.look, outfit, ...(outfit === 'santa' ? { suitCol: '#a3142b', subCol: '#f4efe6', accCol: '#e8c98c' } : {}) }; G.player.setLook(G.look); }
  G.duels.start(knight);
  const S = window.__soak = { picks: [], toasts: [], says: [], t: 0, phases: [], hits: 0, parries: 0, guards: 0, persona, results: {} };
  const toast = G.hud.toast.bind(G.hud); G.hud.toast = (s, ...a) => { S.toasts.push([+S.t.toFixed(1), s]); return toast(s, ...a); };
  const say = G.hud.say.bind(G.hud); G.hud.say = (who, s, ...a) => { S.says.push([+S.t.toFixed(1), who, s]); return say(who, s, ...a); };
  G.noRender = true; G.fixedDt = real ? 0 : dt; G.botGod = true; let lastT = performance.now();
  const inp = G.input; let held = {};
  const set = (k, v) => { if (!!held[k] !== v) { inp._set(k, 'soak', v); held[k] = v; } };
  const tap = (k) => { inp._set(k, 'soak', true); setTimeout(() => inp._set(k, 'soak', false), 40); };
  G.dbgHook = () => {
    if (G.state !== 'play') return;
    const p = G.player, boss = G.enemies.find((e) => e.duel) || (G.flow.boss && G.flow.boss.alive ? G.flow.boss : null);
    if (!boss) return;
    if (real) { const n = performance.now(); S.t += Math.min(.1, (n - lastT) / 1000); lastT = n; } else S.t += dt;
    if (p.maxHp < 1e5) { p.maxHp = 1e5; } p.hp = Math.max(p.hp, 5e4);
    // wrap the current controller's chooser (the dragon brings its own)
    const t = boss.art?.tactics;
    if (t && !t.__soak) { t.__soak = true; const orig = t.pick.bind(t); t.pick = (tab, d) => { const e = orig(tab, d); S.picks.push([+S.t.toFixed(1), boss.phase, e ? e.name : null, +d.toFixed(1), S.mode, ['turtle','aggressive','evasive','distant','hugging','sharp'].map((k) => +t[k].toFixed(2)).join(','), t.said || '']); return e; }; }
    // force the forms on a clock so every form's table is exercised
    if (boss.phase === 0 && S.t > phaseAt[0]) boss.hp = Math.min(boss.hp, boss.maxHp * .6);
    if (boss.phase === 1 && S.t > phaseAt[1]) boss.hp = Math.min(boss.hp, boss.maxHp * .3);
    if (boss.hp < boss.maxHp * .12) boss.hp = boss.maxHp * .2;    // never end the fight
    if (S.phases[S.phases.length - 1] !== boss.phase) S.phases.push(boss.phase);
    { // where her time goes: state | what the art is doing | clip | moving or not (seconds of game time)
      S.hist = S.hist || {}; const sp = Math.hypot(boss.vel.x, boss.vel.z);
      const still = boss._hx !== undefined ? Math.hypot(boss.pos.x - boss._hx, boss.pos.z - boss._hz) / dt : 0; boss._hx = boss.pos.x; boss._hz = boss.pos.z;
      const key = `${boss.phase}|${boss.state}|${boss.art?.active?.kind || '-'}|${boss.anim.name}${boss.anim.cur && !boss.anim.cur.loop && boss.anim.done ? '(held)' : ''}|${still > .25 ? 'moving' : 'still'}`;
      S.hist[key] = (S.hist[key] || 0) + dt;
    }
    { // facing monitor: long stretches where either fighter's visible body is turned away from the other
      const W = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      const toB = Math.atan2(boss.pos.x - p.pos.x, boss.pos.z - p.pos.z), toP = Math.atan2(p.pos.x - boss.pos.x, p.pos.z - boss.pos.z);
      const pe = W(p.h.group.rotation.y - toB), be = W((boss.dragonActive ? boss.yaw : boss.h.group.rotation.y) - toP);
      const pFree = (opt_all ? p.state !== 'ult' : (p.state === 'idle' || p.state === 'run')) && !G.cinematic;
      const bFree = opt_all ? !G.cinematic : boss.state === 'idle' || (boss.art?.active && ['advance','stance','settle'].includes(boss.art.active.kind));
      S.face = S.face || { p: null, b: null, segs: [] };
      const track = (who, bad, info) => { const cur = S.face[who]; if (bad) { if (!cur) S.face[who] = { t0: S.t, info, max: 0 }; const c = S.face[who]; c.max = Math.max(c.max, Math.abs(who === 'p' ? pe : be)); c.last = info; } else if (cur) { const len = S.t - cur.t0; if (len > .45) S.face.segs.push([who, +cur.t0.toFixed(1), +len.toFixed(2), +cur.max.toFixed(2), cur.info, cur.last]); S.face[who] = null; } };
      track('p', pFree && Math.abs(pe) > .6, `${p.state}/${p.anim.name}/d${Math.hypot(boss.pos.x - p.pos.x, boss.pos.z - p.pos.z).toFixed(1)}/yawErr${W(p.yaw - toB).toFixed(2)}`);
      track('b', bFree && Math.abs(be) > .8, `${boss.state}/${boss.art?.active?.kind || ''}:${boss.art?.active?.label || ''}/${boss.anim.name}/yawErr${W(boss.yaw - toP).toFixed(2)}`);
    }
    const fy = G.cam.forwardYaw, dx = boss.pos.x - p.pos.x, dz = boss.pos.z - p.pos.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), rel = want - fy;
    inp.move.x = 0; inp.move.y = 0;
    const toward = (k) => { inp.move.x = -Math.sin(rel) * k; inp.move.y = -Math.cos(rel) * k; };
    const glint = p.cueK > 0 && p.cueOpen;
    const mode = persona === 'mixed' ? ['aggro', 'turtle', 'distant', 'evasive'][Math.floor(S.t / 20) % 4] : persona;
    S.mode = mode;
    if (mode === 'aggro') { if (d > 2.0) toward(1); set('guard', false); set('attack', d < 3.4 && Math.floor(S.t * 7) % 2 === 1); if (Math.random() < dt * .3) tap('dodge'); }
    else if (mode === 'turtle') { if (d > 3.2) toward(.6); set('attack', false); set('guard', true); if (glint && Math.random() < .5) { set('guard', false); } }
    else if (mode === 'distant') { set('attack', false); set('guard', false); if (d < 9) toward(-1); else if (d > 12) toward(.5); else { inp.move.x = Math.cos(rel); inp.move.y = -Math.sin(rel); } }
    else if (mode === 'evasive') { set('guard', false); if (d > 4) toward(.8); set('attack', d < 3 && Math.random() < .3); if (Math.random() < dt * 2.2) tap('dodge'); }
  };
}, { knight, persona, dt, phaseAt, real: !!opt.real, opt_all: !!opt.all, outfit: opt.outfit || '' });
const t0 = Date.now();
let last = 0;
while (true) {
  await page.waitForTimeout(2000);
  const s = await page.evaluate(() => window.__soak && window.__soak.t);
  if (s >= secs || Date.now() - t0 > (secs / dt / 30) * 1000 + 240000) break;
  if (s === last && Date.now() - t0 > 60000) {
    console.log('stalled at', s, JSON.stringify(await page.evaluate(() => { const G = window.__G, b = G.enemies.find((e) => e.duel); return { state: G.state, cin: G.cinematic, paused: G.paused, pauseShown: !document.getElementById('p-pause')?.classList.contains('hidden'), boss: b && b.state, bt: b && b.t, hp: b && b.hp / b.maxHp, ph: b && b.phase, enemies: G.enemies.length, worldFreeze: G.worldFreeze, ts: G.timeScale, time: G.time }; })));
    await page.waitForTimeout(3000);
    console.log('again', JSON.stringify(await page.evaluate(() => { const G = window.__G, b = G.enemies.find((e) => e.duel); return { state: G.state, boss: b && b.state, bt: b && b.t, time: G.time, soak: window.__soak.t }; })));
    break;
  }
  last = s;
}
const S = await page.evaluate(() => { const S = window.__soak, boss = window.__G.enemies.find((e) => e.duel); return { hist: S.hist || {}, face: S.face ? S.face.segs : [], picks: S.picks, toasts: S.toasts, says: S.says, phases: S.phases, t: S.t, art: boss?.art?.constructor?.name, state: boss?.state }; });
console.log(`== ${knight} / ${persona}: ${S.t.toFixed(0)} s game time, phases ${S.phases.join('>')}, now ${S.art} ${S.state}`);
const count = {};
for (const [, ph, n] of S.picks) count[ph + ':' + n] = (count[ph + ':' + n] || 0) + 1;
console.log('picks', JSON.stringify(count));
console.log('sequence', S.picks.map((p) => p[2]).join(' '));
if (opt.v) for (const p of S.picks) console.log('  ', p.join(' | '));
console.log('toasts', S.toasts.map((x) => x[1]).filter((x, i, a) => a.indexOf(x) === i).join(' | '));
console.log('says', S.says.map((x) => `${x[0]} ${x[2]}`).join(' / '));
if (opt.hist) { const rows = Object.entries(S.hist).sort((a, b) => b[1] - a[1]), tot = rows.reduce((n, r) => n + r[1], 0); console.log('time by phase|state|art|clip|motion (s, %):'); for (const [k, v] of rows.slice(0, +(opt.hist) > 1 ? +(opt.hist) : 22)) console.log('   ' + v.toFixed(1).padStart(6) + ' ' + (v / tot * 100).toFixed(1).padStart(5) + '%  ' + k);
  const calm = rows.filter(([k]) => /\|(idle|recover)\|/.test(k) || /Settle\|/.test(k)).reduce((n, r) => n + r[1], 0), stiff = rows.filter(([k]) => (/\|(idle|recover)\|/.test(k) || /Settle\|/.test(k)) && /Ready|\|ready|\|stand/.test(k) && /still$/.test(k)).reduce((n, r) => n + r[1], 0);
  console.log(`   not attacking (idle/recover/settle): ${(calm / tot * 100).toFixed(0)}% of the fight; standing still in the ready pose: ${(stiff / tot * 100).toFixed(0)}%`); }
console.log('facing segments (who,t0,len,maxErr,startInfo,endInfo):', S.face.length);
for (const f of S.face.slice(0, +(opt.faceN || 25))) console.log('   ', JSON.stringify(f));
if (process.env.GLANG) { const rep = await page.evaluate(() => ({ miss: [...window.__i18nMiss], composed: [...window.__i18nComposed] })); console.log('I18N-MISS ' + JSON.stringify(rep.miss)); console.log('I18N-COMPOSED ' + JSON.stringify(rep.composed)); }
if (errors.length) console.log('ERRORS\n' + errors.slice(0, 12).join('\n'));
await browser.close();
