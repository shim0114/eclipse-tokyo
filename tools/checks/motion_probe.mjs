// How much a knight's body moves, in her own frame (her travel and turning taken out): head, chest, both hands.
//   --mode=select : she stands on the duel select screen for --secs seconds
//   --mode=fight  : a duel; the player stands in front of her and holds the guard (or --guard=0: stands)
// Printed per state: seconds spent, median speed of head / chest / hand (cm/s), and the seconds in which she is STILL —
// head under 1 cm/s, chest under 0.7 and both hands under 1.5 at once (a held picture).
// usage: node motion_probe.mjs <html> <knight> [--mode=fight] [--secs=90] [--phaseAt=30,60]
import path from 'path';
import { chromium } from '../lib/pw.mjs';
const [file, knight, ...rest] = process.argv.slice(2);
const opt = {}; for (const a of rest) { const m = a.match(/^--([^=]+)=(.*)$/); if (m) opt[m[1]] = m[2]; }
const mode = opt.mode || 'fight', secs = +(opt.secs || (mode === 'select' ? 10 : 90)), dt = 1 / 30, phaseAt = (opt.phaseAt || '30,60').split(',').map(Number);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + path.resolve(file));
await page.waitForFunction("window.__G && window.__G.state === 'title' && !!window.__G.flow", null, { timeout: 180000 });
await page.evaluate(() => { const G = window.__G; window.G = G; G.flow.enterLobby(true); G.noDRS = true; G.tutDone = true; G.noEstablish = true; });
await page.waitForTimeout(1500);
await page.evaluate(({ knight, mode, dt, phaseAt, guard }) => {
  const G = window.G; if (mode === 'select') { G.duels.open(); G.duels.select(knight); } else G.duels.start(knight);
  const S = window.__mp = { t: 0, rows: [] }; G.noRender = true; G.fixedDt = dt;
  const P = {}, prev = {}, v = new THREE.Vector3();
  G.dbgHook = () => {
    const b = G.duels.boss || G.flow.boss || G.enemies.find((e) => e.duel); if (!b || !b.h) return;
    if (mode === 'fight' && G.state !== 'play') return;
    S.t += dt; const p = G.player;
    if (mode === 'fight') {
      if (p.maxHp < 1e5) p.maxHp = 1e5; p.hp = Math.max(p.hp, 5e4);
      if (b.phase === 0 && S.t > phaseAt[0]) b.hp = Math.min(b.hp, b.maxHp * .6);
      if (b.phase === 1 && S.t > phaseAt[1]) b.hp = Math.min(b.hp, b.maxHp * .3);
      if (b.hp < b.maxHp * .12) b.hp = b.maxHp * .2;
      const fy = G.cam.forwardYaw, dx = b.pos.x - p.pos.x, dz = b.pos.z - p.pos.z, d = Math.hypot(dx, dz), rel = Math.atan2(dx, dz) - fy;
      G.input.move.x = 0; G.input.move.y = 0; if (d > 3.0) { G.input.move.x = -Math.sin(rel); G.input.move.y = -Math.cos(rel); }
      if (guard) G.input._set('guard', 'mp', true);
    }
    { const st = b.art?.step; if (st && st.feint && st.serial !== S.lastFeint) { S.lastFeint = st.serial; S.feints = (S.feints || 0) + 1; } if (st && st.serial !== S.lastStep) { S.lastStep = st.serial; S.steps = (S.steps || 0) + 1; } }
    if (!S.sayHook) { S.sayHook = true; S.says = []; const say = G.hud.say.bind(G.hud); G.hud.say = (who, text, ...a) => { S.says.push([+S.t.toFixed(1), who, text]); return say(who, text, ...a); }; }
    if (b.dragonActive) { S.rows.push([S.t, b.phase, 'dragon', '-', 0, 0, 0, 0]); return; }
    const rig = b.h.rig, sp = {};
    for (const [k, bone] of [['head', 'head'], ['chest', 'chest'], ['hr', 'handR'], ['hl', 'handL']]) {
      const B = rig.b(bone); if (!B) { sp[k] = 0; continue; }
      B.getWorldPosition(v); b.h.group.worldToLocal(v);
      sp[k] = prev[k] ? v.distanceTo(prev[k]) / dt * 100 : 0; (prev[k] || (prev[k] = v.clone())).copy(v);
    }
    S.rows.push([S.t, b.phase, b.state, b.anim.name, sp.head, sp.chest, sp.hr, sp.hl]);
  };
}, { knight, mode, dt, phaseAt, guard: opt.guard !== '0' });
const t0 = Date.now();
while (true) { await page.waitForTimeout(1200); const t = await page.evaluate(() => window.__mp.t); if (t >= secs || Date.now() - t0 > 600000) break; }
const rows = await page.evaluate(() => window.__mp.rows);
const extra = await page.evaluate(() => ({ feints: window.__mp.feints || 0, steps: window.__mp.steps || 0, says: window.__mp.says || [] }));
await browser.close();
const by = {};
for (const r of rows.slice(3)) { const st = r[2].replace(/^art[A-Z][a-z]+/, ''), k = mode === 'select' ? `select | ${r[3]}` : `${st.padEnd(9)}| ${r[3]}`; (by[k] = by[k] || []).push(r); }
const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
console.log(`== ${path.basename(file)} / ${knight} / ${mode}: ${rows.length ? rows[rows.length - 1][0].toFixed(0) : 0} s`);
console.log('   state    | clip                      seconds   head  chest  hand(R) hand(L) cm/s (median)   still s   (%)');
let stillAll = 0, all = 0;
for (const k of Object.keys(by).sort((a, b) => by[b].length - by[a].length)) {
  const R = by[k], T = R.length * dt; if (T < 0.8) continue;
  const still = R.filter((r) => r[4] < 1 && r[5] < 0.7 && r[6] < 1.5 && r[7] < 1.5).length * dt; if (!/dragon/.test(k)) { stillAll += still; all += T; }
  console.log(`   ${k.padEnd(36)} ${T.toFixed(1).padStart(6)}  ${med(R.map((r) => r[4])).toFixed(1).padStart(5)} ${med(R.map((r) => r[5])).toFixed(1).padStart(6)} ${med(R.map((r) => r[6])).toFixed(1).padStart(7)} ${med(R.map((r) => r[7])).toFixed(1).padStart(7)}              ${still.toFixed(1).padStart(6)}  ${(still / T * 100).toFixed(0).padStart(4)}`);
}
console.log(`   STILL in all: ${stillAll.toFixed(1)} of ${all.toFixed(1)} s (${(stillAll / Math.max(1, all) * 100).toFixed(0)} %)`);
if (mode === 'fight') { console.log(`   wind-ups: ${extra.steps}, of which feints (no blow): ${extra.feints}`); console.log('   イナバ:', extra.says.filter((x) => x[1] === 'イナバ').map((x) => `${x[0]}s ${x[2]}`).join(' / ') || '(nothing)'); }
if (errors.length) console.log('ERRORS', errors.slice(0, 3));
