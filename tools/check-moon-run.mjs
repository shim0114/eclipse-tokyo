// node tools/check-moon-run.mjs (Node 22.15+)
// Run the actual skirmish controller and enemies with a stub HUD and no renderer.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import * as THREE from 'three';
globalThis.THREE = THREE;
registerHooks({ load(url, context, next) {
  if (url.endsWith('.css')) return { shortCircuit: true, format: 'module', source: 'export default ""' };
  return next(url, context);
} });

const noop = () => {}, gradient = () => ({ addColorStop: noop });
const ctx = new Proxy({
  createRadialGradient: gradient, createLinearGradient: gradient, measureText: () => ({ width: 12 }),
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
}, { get: (obj, name) => obj[name] ?? noop });
function element() {
  const nodes = {};
  return {
    dataset: {}, style: { setProperty: noop }, classList: { toggle(k, v) { this[k] = v; } },
    getContext: () => ctx, setAttribute: noop, appendChild: child => child, before: noop,
    querySelector: selector => nodes[selector] ??= element(),
    addEventListener(name, handler) { this[name] = handler; },
  };
}
globalThis.document = { head: element(), body: element(), createElement: element, getElementById: () => null };
const store = 'eclipse.opengame.skirmish.v1', legacy = { 'normal:moon': { bestTime: 9 }, 'normal:shibuya': { bestTime: 7 } };
const saved = new Map([[store, JSON.stringify(legacy)]]);
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: k => saved.get(k), setItem: (k, v) => saved.set(k, v) } });
const { SkirmishMode } = await import('../src/game/skirmish.js');

const player = {
  reset: noop, setWeapon: noop, place: noop, clearInputs: noop, syncHud: noop, heal: noop, setState: noop,
  h: { setExpression: noop, setVisible: noop, update: noop, updateGhosts: noop }, anim: { play: noop, update: noop },
  pos: new THREE.Vector3(), vel: new THREE.Vector3(), hp: 100, maxHp: 100, ultMax: 100, stats: { hitsTaken: 0, parry: 0 },
};
const G = {
  player, qname: 'low', scene: new THREE.Scene(), stage: { cx: 0, cz: 0, arena: 16, groundY: 0 },
  enemies: [], projectiles: [], reticle: {}, tokens: {}, tokenMax: {}, diff: { name: 'normal', hp: 1 },
  flow: { clearWorld: noop, stopAll: noop, loadStage: noop, syncSculpt: noop, resetStats: noop, toTitle: noop,
    leaveEndless: noop, closePanels: noop },
  dir: { reset: noop }, setDiff: noop, canUlt: () => G.enemies.some(e => e.alive), meta: { count: noop, recalc: noop },
  hud: { el: element(), show: noop, toast: noop, objective: noop, boss: noop, setBoss: noop, say: noop, bars: noop, clearSay: noop },
  input: { flush: noop, exitLock: noop }, audio: { music: noop, sfx: noop },
  cam: { play: noop, snapBehind: noop, stopCine: noop, target: new THREE.Vector3(), forwardYaw: 0 },
  vfx: { ring: noop, burst: noop, flare: noop, addTrail: noop },
  duels: { start(id) { G.destination = id; } }, openStory() { G.destination = 'story'; },
};
const sk = new SkirmishMode(G), tide = sk.tide;
assert.equal(tide.constructor.clips, undefined, 'No embedded voice clips');
assert.equal(sk.record('shibuya').bestTime, 7);
assert.equal(sk.record('moon').bestTime, null, 'Old three-wave times must not compete with five-wave times');
sk.start('moon');
sk.update(.75);
const waves = [['trooper', 3], ['elite', 1], ['heavy', 1], ['trooper', 5], ['rival', 1]];
for (const [i, [kind, count]] of waves.entries()) {
  assert.equal(sk.waveIndex, i);
  sk.update(3); // let all spawn markers expire
  sk.update(.01);
  const e = sk.waveEnemies[0];
  assert.equal(sk.waveEnemies.length, count);
  assert.equal(e.kind, kind);
  if (i === 0) {
    assert.equal(tide.key.textContent, 'J');
    assert.equal(tide.label.textContent, '斬撃');
    assert.equal(tide.move.hidden, false);
    assert.equal(tide.finisher.hidden, player.ult < player.ultMax);
  }
  if (i === 1) {
    assert.equal(e.maxPoise, 160);
    e.state = 'wind'; e.cueFired = true; sk.update(.01);
    assert.equal(tide.key.textContent, 'K');
    assert.equal(tide.label.textContent, '今、パリィ！');
    G.input.padInUse = true; sk.update(.01);
    assert.equal(tide.key.textContent, 'LB');
    G.input.padInUse = false;
  }
  if (i === 2) {
    e.state = 'slam'; sk.update(.01);
    assert.equal(tide.key.textContent, 'Space');
    G.input.touch = true; e.state = 'stuck'; e.t = 0; e.stuckT = 2; e.hittable = true; sk.update(.01);
    assert.equal(tide.key.textContent, '閃');
    G.input.touch = false;
  }
  if (i === 3) {
    assert.equal(sk.waveEnemies.at(-1).kind, 'elite');
    assert.equal(tide.key.textContent, 'Q');
  }
  if (i === 4) {
    assert.equal(G.flow.boss, e);
    assert.equal(e.maxHp, 2400);
    e.startClash = () => assert.fail('Sparring must not enter the story clash');
    e.hp = 1000; e.update(.01);
  }
  for (const enemy of sk.waveEnemies) enemy.alive = false;
  sk.update(.1);
  assert.equal(tide.guide.hidden, true);
  if (i < 4) { assert.equal(sk.screen, 'rest'); sk.update(2); }
}
assert.equal(G.cinematic, true);
sk.update(4.4); sk.update(1);
assert.equal(sk.screen, 'result');
assert.equal(sk.cleared, 5);
assert.equal(tide.duelButton.classList.hidden, false);
tide.duelButton.click();
assert.equal(G.destination, 'mikage');
sk.resultEl.querySelector('[data-next]').click();
assert.equal(G.destination, 'story');
assert.equal(new SkirmishMode(G).record('moon').last.waves, 5);
assert.deepEqual(JSON.parse(saved.get(store)), legacy);
console.log('PASS: Moon Run prompts, five waves, Mikage sparring, results and separate records.');
