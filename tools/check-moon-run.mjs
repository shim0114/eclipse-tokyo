// node tools/check-moon-run.mjs (Node 22.15+)
// 月下演武 with the actual skirmish controller, lessons, tape and enemies, a stub player and HUD, and no renderer:
//   the five steps and the bout come in order, with the right machines and the right words;
//   a step is only left when its move has been made. Won without it, or lost, time is turned back to where the fight began;
//   losing to Mikage begins again at Mikage; the records are kept apart from the older courses.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import * as THREE from 'three';
globalThis.THREE = THREE;
registerHooks({ load(url, context, next) {
  if (url.endsWith('.css')) return { shortCircuit: true, format: 'module', source: 'export default ""' };
  return next(url, context);
} });

const noop = () => {}, gradient = () => ({ addColorStop: noop }), quiet = (o = {}) => new Proxy(o, { get: (own, name) => own[name] ?? noop });
const ctx = new Proxy({
  createRadialGradient: gradient, createLinearGradient: gradient, measureText: () => ({ width: 12 }),
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
}, { get: (obj, name) => obj[name] ?? noop });
function element() {
  const nodes = {}, classes = new Set();
  return {
    dataset: {}, style: { setProperty: noop },
    classList: { toggle(k, v) { this[k] = v; if (v) classes.add(k); else classes.delete(k); }, contains: k => classes.has(k) },
    getContext: () => ctx, setAttribute: noop, appendChild: child => child, before: noop,
    querySelector: selector => nodes[selector] ??= element(), querySelectorAll: () => [],
    addEventListener(name, handler) { this[name] = handler; },
  };
}
globalThis.document = { head: element(), body: element(), createElement: element, getElementById: () => null };
const store = 'eclipse.opengame.skirmish.v1', legacy = { 'normal:moon': { bestTime: 9 }, 'normal:shibuya': { bestTime: 7 } };
const five = 'lunar-five-v2-guard.skirmish.v1', fiveBefore = { 'normal:moon': { clears: 2, attempts: 5, bestTime: 61, bestCombo: 40 } };
const saved = new Map([[store, JSON.stringify(legacy)], [five, JSON.stringify(fiveBefore)]]);
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: k => saved.get(k), setItem: (k, v) => saved.set(k, v) } });
const { POSE_N } = await import('../src/char/anim.js');
const { SkirmishMode } = await import('../src/game/skirmish.js');

const trail = () => ({ u: { uAlpha: { value: 0 } }, clear: noop });
const player = {
  setWeapon: noop, clearInputs: noop, syncHud: noop, heal: noop, setState(s) { this.state = s; }, turn: noop, canGuard: () => true,
  reset() { this.hp = this.maxHp; this.dead = false; this.control = true; this.state = 'idle'; this.vel.set(0, 0, 0); },
  place(x, z, yaw) { this.pos.set(x, 0, z); this.yaw = yaw; },
  h: { setExpression: noop, setVisible: noop, update: noop, updateGhosts: noop, shiftSoft: noop, spawnGhost: noop, group: new THREE.Group() },
  anim: { play: noop, update: noop, apply: noop, pose: new Float32Array(POSE_N), add: new Float32Array(POSE_N) }, trail: trail(), trail2: trail(),
  pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, hp: 100, maxHp: 100, ultMax: 100, dodgeCD: 0, invuln: 0, twinQ: [], stats: { hitsTaken: 0, parry: 0 },
};
const said = [];
const G = {
  player, qname: 'low', scene: new THREE.Scene(), stage: { cx: 0, cz: 0, arena: 16, groundY: 0 }, time: 0, rawTime: 0, dt: 1 / 60, slowT: 0, timeScale: 1,
  enemies: [], projectiles: [], reticle: {}, tokens: {}, tokenMax: {}, diff: { name: 'normal', hp: 1, dmg: 1 }, stats: { kills: 0 }, post: { u: { uFade: { value: new THREE.Vector4() } } },
  flow: { clearWorld() { for (const e of G.enemies) e.dispose?.(); G.enemies.length = 0; }, stopAll: noop, loadStage: noop, syncSculpt: noop, resetStats() { G.stats.kills = 0; player.stats = { hitsTaken: 0, parry: 0 }; }, toTitle: noop,
    leaveEndless: noop, closePanels: noop },
  dir: { reset: noop }, setDiff: noop, canUlt: () => G.enemies.some(e => e.alive), meta: { count: noop, recalc: noop, dyn: () => 1 },
  hud: { el: element(), show: noop, toast: (text) => said.push(text), objective: (place, title, line) => { if (place !== undefined) G.place = place; G.line = line; }, boss: noop, setBoss: noop, say: noop, bars: noop, clearSay: noop, breakCombo: noop, damage: noop, seen: new Set() },
  input: { flush: noop, exitLock: noop, b: { guard: {}, dodge: {}, attack: {} } }, audio: quiet(), slowMo(scale, seconds) { G.slowT = seconds; },
  cam: { play: noop, snapBehind: noop, stopCine: noop, target: new THREE.Vector3(), forwardYaw: 0, yaw: 0, pitch: 0 }, vfx: quiet({ trails: [] }),
  duels: { start(id) { G.destination = id; } }, openStory() { G.destination = 'story'; }, onEnemyKilled() { G.stats.kills++; },
};
const sk = new SkirmishMode(G), { tide } = sk, { lessons } = tide, cards = G.hud.seen;

// ---- the clock
const run = (seconds, each) => { for (let t = 0; t < seconds; t += 1 / 60) { G.time += 1 / 60; G.rawTime += 1 / 60; player.invuln = Math.max(0, player.invuln - 1 / 60); if (each?.()) return true; sk.update(1 / 60); } return false; };
// Everyone has come and stands ready. (The machines' own update is not run here: what they do is set by hand.)
const settle = () => {
  assert.ok(run(9, () => sk.screen === 'fight' && !lessons.turning && sk.plan.every(q => q.spawned)), 'The wave has not come');
  for (const e of sk.waveEnemies) if (e.state === 'spawn') { e.hittable = e.targetable = true; e.set('chase'); }
};
const down = (e) => { e.alive = false; e.t = 0; G.stats.kills++; };
const lit = () => lessons.discs.map(d => d.classList.contains('lit') ? 1 : 0).join('');
const guide = () => tide.guide.hidden ? null : `${tide.key.textContent} ${tide.label.textContent}`;
// The fight is over without its move: the same fight begins again, and it can be seen that time went back.
function turnedBack(why) {
  const n = sk.waveIndex, again = lessons.again, kinds = sk.waveEnemies.map(e => e.kind), clock = sk.elapsed, kills = lessons.before.kills;
  let frozen = 0, least = clock;
  assert.ok(run(4, () => { if (G.worldFreeze) { frozen++; least = Math.min(least, sk.elapsed); } return lessons.again > again; }), `${why}: time was not turned back`);
  assert.ok(frozen > 30 && frozen < 60 * 2.1, `${why}: it takes ${(frozen / 60).toFixed(1)} s`);
  settle();
  assert.equal(sk.waveIndex, n, `${why}: the step has moved on`);
  assert.equal(sk.screen, 'fight');
  assert.deepEqual(sk.waveEnemies.map(e => e.kind), kinds, `${why}: other machines came back`);
  assert.ok(sk.waveEnemies.every(e => e.alive && e.hp === e.maxHp && e.hittable && !Object.hasOwn(e, 'update')), `${why}: a machine is not ready to fight`);
  assert.equal(G.enemies.length, sk.waveEnemies.length, `${why}: a machine was left over`);
  assert.ok(least <= clock, `${why}: the clock did not run back`);
  assert.equal(G.stats.kills, kills, `${why}: the undone wins still count`);
  assert.ok(!G.still && !G.worldFreeze && !G.playerFrozen && !G.evenSlow && !Object.hasOwn(player, 'update') && !player.dead, `${why}: something is still held`);
  assert.equal(lit(), '1'.repeat(n).padEnd(5, '0'), `${why}: the moon of the step must stay dark`);
}
const on = (n) => { assert.ok(run(4, () => sk.waveIndex === n && sk.screen === 'fight'), `Step ${n + 1} is not followed by the next`); settle(); };

// ---- records
assert.equal(tide.constructor.clips, undefined, 'No embedded voice clips');
assert.equal(sk.record('shibuya').bestTime, 7);
assert.equal(sk.record('moon').bestTime, null, 'Times of the older courses must not compete with these');
assert.equal(sk.record('moon').clears, 2, 'That the course was cleared before still counts');

sk.start('moon');
const waves = [['trooper'], ['elite'], ['gunner'], ['heavy'], ['trooper', 'trooper', 'trooper', 'gunner', 'elite', 'heavy'], ['rival']]; waves[0] = Array(3).fill('trooper');
const lines = ['一ノ段', '二ノ段', '三ノ段', '四ノ段', '五ノ段'];
const enter = (n) => {
  assert.equal(sk.waveIndex, n);
  assert.deepEqual(sk.waveEnemies.map(e => e.kind), waves[n]);
  if (n < 5) {
    assert.ok(said.some(s => s?.startsWith?.(lines[n] + ' — ')), `${lines[n]} is not announced`);
    sk.updateObjective(); assert.ok(G.line.startsWith(`${lines[n]} · 残り ${waves[n].length} · `), G.line);
  }
  assert.equal(G.place, n < 5 ? 'TUTORIAL' : 'TOKYO BAY', 'The corner of the screen says what this is');
};
on(0); assert.ok(G.hud.seen !== cards, 'The cards of new machines are kept for the city');

// ---- 一ノ段: a cut
{
  player.ult = player.ultMax;
  enter(0); run(.02); assert.equal(guide(), 'J 斬撃'); assert.equal(tide.move.hidden, false); assert.equal(tide.finisher.hidden, true, 'The ultimate is not the lesson');
  run(1); sk.waveEnemies.forEach(down); turnedBack('Three down without a cut of hers');
  run(.02); assert.equal(guide(), 'J 近づいて連続で斬る', 'Fought again, the line says more');
  for (let i = 0; i < 3; i++) { player.state = 'attack'; player.connected = true; run(.05); player.connected = false; run(.05); }
  player.state = 'idle'; assert.equal(lit(), '10000', 'Three cuts landed: the first moon'); assert.equal(said.at(-1), '会得');
  run(.02); assert.equal(tide.finisher.hidden, false, 'Learnt: the ultimate may end it'); player.ult = 0;
  sk.waveEnemies.forEach(down); on(1);
}
// ---- 二ノ段: a parry
{
  enter(1); const e = sk.waveEnemies[0]; assert.equal(e.maxPoise, 160);
  e.state = 'wind'; e.cueFired = true; run(.02); assert.equal(guide(), 'K 今、パリィ！');
  G.input.padInUse = true; run(.02); assert.equal(tide.key.textContent, 'LB'); G.input.padInUse = false;
  G.input.touch = true; run(.02); assert.equal(tide.key.textContent, '受'); G.input.touch = false;
  e.state = 'chase'; run(1); down(e); turnedBack('The guard machine down without a parry');
  // she falls in a step: that is no defeat
  run(1); player.hp = 0; player.dead = true; turnedBack('She fell'); assert.equal(player.hp, player.maxHp);
  player.stats.parry++; run(.02); assert.equal(lit(), '11000'); down(sk.waveEnemies[0]); on(2);
}
// ---- 三ノ段: a bullet
{
  enter(2); let e = sk.waveEnemies[0]; assert.ok(e.even, 'Its shots keep one timing');
  const blow = () => ({ dmg: 500, from: player.pos, poise: 10 });
  assert.equal(e.takeHit(blow()), 'blocked', 'A blade must not get through its barrier'); assert.equal(e.hp, e.maxHp);
  run(.02); assert.equal(guide(), 'K 結界は斬れない。弾をパリィで返そう');
  const volley = () => { e = sk.waveEnemies[0]; e.set('aim'); run(.2); e.set('fire'); e.lit = true; run(.05); };
  run(1.5); volley(); assert.equal(guide(), 'K 今、パリィ！'); assert.ok(!G.evenSlow); run(.3); e.set('chase'); turnedBack('A volley went by');
  volley(); assert.ok(G.evenSlow, 'The second volley comes at half speed'); run(.3); e.set('chase'); turnedBack('A second volley went by');
  volley(); assert.ok(run(1, () => lessons.held), 'At the third the world waits');
  const clock = sk.elapsed; run(2); assert.ok(lessons.held && G.worldFreeze && sk.elapsed === clock, 'It waits for the press');
  G.input.b.guard.pressed = true; run(.02); G.input.b.guard.pressed = false; assert.ok(!lessons.held && !G.worldFreeze);
  player.stats.parry++; run(.02); assert.equal(lit(), '11100'); assert.ok(!G.evenSlow);
  assert.notEqual(e.takeHit({ ...blow(), home: true }), 'blocked', 'Its own shot, sent home, goes through'); assert.ok(!e.alive); on(3);
}
// ---- 四ノ段: a dodge
{
  enter(3); let e = sk.waveEnemies[0];
  e.set('slam'); run(.02); assert.equal(guide(), 'Space 今！　円の外へ回避');
  G.input.touch = true; e.set('stuck'); e.stuckT = 2; e.hittable = true; run(.02); assert.equal(tide.key.textContent, '閃'); G.input.touch = false;
  assert.equal(lit(), '11100', 'The hammer came down beside her, but she had not dodged'); e.set('chase');
  run(1); down(e); turnedBack('The heavy down without a dodge'); e = sk.waveEnemies[0];
  e.spot = player.pos.clone(); e.set('slamWind'); run(.1); player.state = 'dodge'; run(.1); player.state = 'idle'; e.set('stuck'); e.stuckT = 2; run(.02);
  assert.equal(lit(), '11110'); down(e); on(4);
}
// ---- 五ノ段: the real fight, one of each
{
  enter(4); assert.equal(G.tokenMax.melee, 2); player.ult = player.ultMax; run(.02); assert.equal(guide(), 'Q 奥義を放つ');
  run(1); down(sk.waveEnemies[0]); down(sk.waveEnemies[3]); player.dead = true; turnedBack('She fell in the real fight');
  assert.equal(G.tokenMax.melee, 1, 'Fought again, they come one at a time');
  sk.waveEnemies.forEach(down); run(.05); assert.equal(lit(), '11111'); on(5);
}
// ---- the bout: Mikage, as she was
const bout = () => {
  enter(5); const e = sk.waveEnemies[0]; assert.equal(said.at(-1), '月下の手合わせ'); assert.ok(lessons.moons.hidden);
  assert.equal(G.flow.boss, e); assert.equal(e.maxHp, 2400);
  e.startClash = () => assert.fail('Sparring must not enter the story clash'); e.hp = 1000; e.update(.01); return e;
};
bout(); const before = sk.elapsed, kills = G.stats.kills; assert.equal(kills, 12, 'Three, one, one, one and six');
player.dead = true; run(2); assert.equal(sk.screen, 'result'); assert.equal(sk.cleared, 5); assert.ok(tide.duelButton.classList.hidden);
sk.resultEl.querySelector('[data-retry]').click(); assert.equal(sk.waveIndex, 5, 'Lost to Mikage: Mikage again, not the steps');
settle(); assert.equal(G.stats.kills, kills); assert.ok(Math.abs(sk.elapsed - before) < 4, 'The clock of the course goes on');
const e = bout(); down(e); assert.equal(tide.guide.hidden || run(.05), true);
run(.1); assert.equal(G.cinematic, true); run(6);
assert.equal(sk.screen, 'result'); assert.equal(sk.cleared, 6); assert.equal(G.hud.seen, cards);
assert.equal(tide.duelButton.classList.hidden, false);
tide.duelButton.click(); assert.equal(G.destination, 'mikage');
sk.resultEl.querySelector('[data-next]').click(); assert.equal(G.destination, 'story');
const record = new SkirmishMode(G).record('moon'); assert.equal(record.last.waves, 6); assert.equal(record.last.kills, 13); assert.equal(record.clears, 3); assert.ok(record.bestTime > 0);
assert.deepEqual(JSON.parse(saved.get(store)), legacy); assert.deepEqual(JSON.parse(saved.get(five)), fiveBefore);
console.log('PASS: Moon Run: five steps that ask for their move, time turned back, Mikage sparring, results and separate records.');
