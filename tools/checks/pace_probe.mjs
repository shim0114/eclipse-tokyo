// How long a duel takes against a player who answers the glints, and where the damage comes from.
// usage: node pace_probe.mjs <html> <knight> [--secs=240] [--skill=0.8] [--press=1]
//   skill: the share of keen glints the bot answers in time (the rest it lets through; its health is kept up)
//   press: 1 = it also cuts at her whenever she is in reach and no glint is pending (0 = only when she is open or down)
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, knight, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const secs = +(opt.secs || 240), dt = +(opt.dt || 1 / 30), skill = +(opt.skill ?? 0.8), press = opt.press === undefined ? 1 : +opt.press;
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message + ' | ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate(() => { const G = window.__G; if (G.flow.enterLobby) G.flow.enterLobby(true); });
await page.waitForTimeout(1500);
await page.evaluate(({ knight, dt, skill, press }) => {
  const G = window.__G; window.G = G; G.noDRS = true; G.tutDone = true; G.noEstablish = true; G.duels.start(knight);
  const S = window.__pace = { t: 0, dmg: {}, n: {}, breaks: 0, parries: 0, taken: {}, glints: 0, answered: 0, phaseT: [], dead: 0, toasts: {}, states: {} };
  const toast = G.hud.toast.bind(G.hud); G.hud.toast = (s, ...a) => { if (s === '体勢崩し') S.breaks++; S.toasts[s] = (S.toasts[s] || 0) + 1; return toast(s, ...a); };
  G.noRender = true; G.fixedDt = dt;
  const inp = G.input, p = G.player; const held = {}; let guardUntil = -1; const queue = [];
  const set = (k, v) => { if (!!held[k] !== v) { inp._set(k, 'pace', v); held[k] = v; } };
  const tryHit = p.tryHit.bind(p); p.tryHit = (o) => { const r = tryHit(o); S.taken[r] = (S.taken[r] || 0) + 1; if (r === 'parried') S.parries++; return r; };
  let hooked = null;
  G.dbgHook = () => {
    if (G.state !== 'play') return;
    const boss = G.enemies.find((e) => e.duel) || (G.flow.boss && G.flow.boss.alive ? G.flow.boss : null);
    if (!boss) { if (!S.dead && S.t > 5) S.dead = S.t; return; }
    if (hooked !== boss) { hooked = boss; const th = boss.takeHit.bind(boss); boss.takeHit = (o) => {
      const where = boss.broken > 0 ? 'down' : boss.state === 'recover' && boss.recOpen ? 'opening' : boss.art?.custom?.() ? 'during her attack' : 'guard/other';
      const hp = boss.hp, r = th(o); const d = hp - boss.hp; const key = r === 'blocked' ? 'blocked (chip)' : where; S.dmg[key] = (S.dmg[key] || 0) + d; S.n[key] = (S.n[key] || 0) + 1; return r; }; }
    if (G.cinematic) return;
    S.t += dt; if (p.maxHp < 1e5) p.maxHp = 1e5; p.hp = Math.max(p.hp, 5e4);
    if (S.phase !== boss.phase) { S.phase = boss.phase; S.phaseT.push(+S.t.toFixed(1)); }
    S.hp = boss.hp / boss.maxHp; S.states[boss.state] = (S.states[boss.state] || 0) + dt;
    const pending = boss.cueT > 0;
    if (pending && !S.wasPending && boss.cueTag === 'keen') { S.glints++; if (Math.random() < skill) { S.answered++; queue.push(S.t + boss.cueT + 0.10); } }
    S.wasPending = pending;
    const fy = G.cam.forwardYaw, dx = boss.pos.x - p.pos.x, dz = boss.pos.z - p.pos.z, d = Math.hypot(dx, dz), rel = Math.atan2(dx, dz) - fy;
    inp.move.x = 0; inp.move.y = 0; if (d > 2.4) { inp.move.x = -Math.sin(rel); inp.move.y = -Math.cos(rel); }
    for (let i = queue.length - 1; i >= 0; i--) if (S.t >= queue[i] - 1e-6) { queue.splice(i, 1); guardUntil = S.t + 0.05; }
    const guarding = S.t < guardUntil; set('guard', guarding);
    const open = boss.broken > 0 || (boss.state === 'recover' && boss.recOpen);
    const soon = queue.some((q) => q - S.t < 0.45) || (pending && boss.cueT < 0.5);
    const want = !guarding && d < 3.3 && (open || (press && !soon && !pending));
    set('attack', want && Math.floor(S.t * 8) % 2 === 1);
  };
}, { knight, dt, skill, press });
const t0 = Date.now();
while (true) { await page.waitForTimeout(1500); const s = await page.evaluate(() => ({ t: window.__pace.t, dead: window.__pace.dead })); if (s.t >= secs || s.dead || errors.length || Date.now() - t0 > 560000) break; }
const S = await page.evaluate(() => window.__pace);
await browser.close();
const total = Object.values(S.dmg).reduce((a, b) => a + b, 0) || 1;
console.log(`== ${path.basename(file)} / ${knight}  skill ${skill} press ${press}: ${S.dead ? 'won in ' + S.dead.toFixed(0) + ' s' : `after ${S.t.toFixed(0)} s she has ${(S.hp * 100).toFixed(0)} % left`}; forms began at ${S.phaseT.join(', ')} s`);
console.log(`   posture breaks ${S.breaks}; glints ${S.glints}, answered ${S.answered}, parried ${S.parries}; what her blows came to: ${JSON.stringify(S.taken)}`);
console.log('   damage to her: ' + Object.entries(S.dmg).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / total * 100).toFixed(0)} % (${S.n[k]} cuts)`).join(', '));
console.log('   her time by state (s): ' + Object.entries(S.states).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', '));
if (errors.length) console.log('ERRORS', errors.slice(0, 3));
