// Run with node tools/check-action.mjs. Exercise live player controls and pose
// evaluation in simulation time, without a renderer, a clock or a browser.
import assert from 'node:assert/strict';
import * as THREE from 'three';

globalThis.THREE = THREE;
const noop = () => {};
const gradient = () => ({ addColorStop: noop });
// toon.js creates a default environment texture at import time.
globalThis.document = {
  getElementById: () => null,
  createElement: () => ({ getContext: () => ({
    fillRect: noop, createLinearGradient: gradient, createRadialGradient: gradient,
  }) }),
};
const { Player } = await import('../src/game/player.js');
const { CutSparks } = await import('../src/fx/cut_sparks.js');
const { GameCamera } = await import('../src/game/camera.js');
const { BASE_POWER } = await import('../src/game/meta.js');
const { Rig, humanoidDef } = await import('../src/char/rig.js');

// Keep the animated skeleton. Omit the meshes, cloth and cosmetic passes.
class TestPlayer extends Player {
  makeHeroine() {
    const group = new THREE.Group(), rig = new Rig(humanoidDef());
    group.add(rig.root);
    return {
      group, rig, bladeOn: 1, sets: [{ uniforms: { uFlash: { value: new THREE.Vector4(0, 0, 0, 0) } } }],
      bladeWorld(base, tip) {
        const hand = rig.b('handR');
        hand.getWorldPosition(base);
        hand.localToWorld(tip.set(0, 0, 1));
      },
      resetSoft: noop, shiftSoft: noop, spawnGhost: noop, updateGhosts: noop,
      setExpression: noop, setFlash: noop, update: noop,
    };
  }
}

function fight(fps) {
  const dt = 1 / fps;
  const b = Object.fromEntries(['attack', 'dodge', 'guard', 'skill', 'ult'].map(k => [k, { down: false, t: 0 }]));
  const silent = new Proxy({}, { get: () => noop });
  const G = {
    state: 'play', pow: BASE_POWER, diff: { keen: .36 }, scene: new THREE.Scene(), flow: {}, enemies: [], projectiles: [],
    time: 0, dt, input: { b, move: { x: 0, y: 0 } }, stage: { cx: 0, cz: 0, arena: 50, groundY: 0 },
    cam: { forwardYaw: 0, yaw: 0, kick: noop, shake: noop, impulse: noop },
    audio: silent, hud: { combo: 0, setCooldown: noop, hit: noop, setUlt: noop, toast: noop },
    post: { u: { uCA: { value: 0 }, uRadial: { value: 0 }, uImpact: { value: 0 } } },
    vfx: new Proxy({ echoes: silent, cuts: silent }, { get: (obj, key) => obj[key] ?? noop }),
    collidePlayer: noop, hitStop: noop, slowMo: noop,
  };
  const p = G.player = new TestPlayer(G);
  p.place(0, 0, 0); p.reset();
  function frame(button = '', x = 0, y = 0) {
    for (const [name, key] of Object.entries(b)) {
      key.pressed = button === name && !key.down;
      key.down = button === name;
      key.t = key.down ? key.t + dt : 0;
    }
    G.input.move.x = x; G.input.move.y = y;
    G.time += dt;
    p.update(dt, dt);
    assert(Number.isFinite(p.pos.lengthSq() + p.bladeTip.lengthSq()), 'invalid motion');
  }
  function until(check, seconds = 1) {
    for (let i = 0; i < Math.ceil(seconds * fps) && !check(); i++) frame();
    assert(check(), `timeout waiting for ${check} in ${p.state} at ${fps} fps`);
  }
  function dummy(z) {
    const hits = [];
    G.enemies.push({
      pos: new THREE.Vector3(0, 0, z), radius: .4, alive: true, targetable: true, hittable: true,
      takeHit(hit) { hits.push(hit.dmg); return 'hit'; },
    });
    return hits;
  }
  return { p, G, dt, frame, until, dummy };
}

for (const fps of [24, 30, 60, 120]) {
  {
    const { p, frame, until } = fight(fps);
    for (let i = 0; i < fps / 2; i++) frame('', 0, 1);
    assert(p.vel.z < -6, 'get up to speed before reversing');
    const start = p.pos.clone();
    frame('dodge', 0, -1);
    until(() => p.state !== 'dodge');
    const travel = p.pos.clone().sub(start);
    assert(travel.distanceTo(new THREE.Vector3(0, 0, 4.28)) < 1e-8, `reversal travelled ${travel.toArray()}`);
  }
  {
    const { p, frame } = fight(fps);
    for (let i = 0; i < fps * .25; i++) frame('', 0, -1);
    for (let i = 0; i < fps * 1.1; i++) frame('attack', 0, -1);
    assert.equal(p.state, 'charge', 'holding attack while moving must charge even on a miss');
    frame();
    assert.equal(p.state, 'heavy');
    assert(p.heavyFull);
  }
  for (const next of ['skill', 'dodge']) {
    const { p, G, dt, frame, until } = fight(fps);
    frame('dodge', 0, -1);
    until(() => p.dodgeT + dt >= .32);
    frame(next, 1, 0); // Single tap on the final frame of the first dodge.
    assert.equal(p.state, 'run');
    G.cam.forwardYaw = Math.PI;
    until(() => p.state === next, .18);
    assert(Math.abs(p.yaw + Math.PI / 2) < 1e-8, 'keep the direction at the press');
    assert(G.time >= (next === 'dodge' ? .44 : .32) - 1e-8, 'respect recovery');
  }
  {
    const { p, frame, until } = fight(fps);
    frame('dodge');
    frame('skill'); // Too early. The skill must not fire later on its own.
    until(() => p.state !== 'dodge');
    frame();
    assert.equal(p.state, 'idle');
    assert.equal(p.skillCD, 0);
  }
  {
    const { p, frame, until } = fight(fps);
    frame('dodge');
    assert.equal(p.tryHit({ from: new THREE.Vector3(0, 0, 1), dmg: 10 }), 'dodged');
    until(() => p.state !== 'dodge');
    assert.equal(p.stats.perfect, 1);
    frame('dodge');
    assert.equal(p.state, 'dodge', 'the perfect dodge reset must survive recovery');
  }
  {
    const { p, frame, until, dummy } = fight(fps);
    const hits = dummy(2);
    p.onCue(.15, 'keen');
    frame('guard');
    until(() => p.guardT >= .15);
    assert.equal(p.tryHit({ from: new THREE.Vector3(0, 0, 2), keen: true, dmg: 10 }), 'parried');
    frame('attack');
    until(() => p.state === 'attack', .12);
    assert.equal(p.atk.clip, 'rip');
    until(() => hits.length > 0);
    assert.deepEqual(hits, [58 * 1.5], 'a parry should grant a single boosted riposte');
  }
  {
    const { p, frame, until, dummy } = fight(fps);
    const hits = dummy(3);
    frame('skill');
    until(() => p.t >= .28);
    frame('dodge');
    assert.equal(p.state, 'skill');
    until(() => p.state === 'dodge', .17);
    assert.deepEqual(hits, [38, 38, 70], 'queued dodge preserves the whole skill');
  }
  {
    const { p, frame, until, dummy } = fight(fps);
    const hits = dummy(2);
    frame('attack');
    until(() => p.hitIdx === 1);
    frame('attack');
    until(() => p.combo === 1);
    frame('dodge'); // The second strike was queued but never landed.
    until(() => p.dodgeT >= .12);
    frame('attack');
    until(() => p.state === 'attack', .2);
    assert.equal(p.combo, 1, 'replay the interrupted step after the dodge');
    assert.equal(hits.length, 1, 'the canceled wind-up does no damage');
  }
  for (const connect of [true, false]) {
    const { p, frame, until, dummy } = fight(fps);
    const hits = connect ? dummy(2) : [];
    frame('attack');
    until(() => p.hitIdx === 1);
    assert.equal(hits.length, Number(connect));
    if (connect) assert(Math.abs(p.anim.time - p.atk.hits[0].t) < 1e-7, 'show the contact pose');
    frame('dodge');
    until(() => p.dodgeT >= .12);
    frame('attack');
    until(() => p.state === 'attack', .2);
    assert.equal(p.combo, connect ? 1 : 0, 'only a connected cut carries through a dodge');
  }
  {
    const { p, frame, until, dummy } = fight(fps);
    const hits = dummy(2);
    frame('attack');
    for (let i = 0; i < 5; i++) {
      until(() => p.hitIdx === p.atk.hits.length);
      frame('attack'); // Tap once after contact, even on the last stroke.
      until(() => p.state === 'attack' && p.combo === (i + 1) % 5);
    }
    assert.equal(hits.length, 6, 'the fourth stroke hits twice');
  }
  {
    const { p, G, frame, until, dummy } = fight(fps);
    const hits = dummy(2);
    let triggered = 0;
    G.canUlt = () => true;
    G.flow.runUlt = () => { triggered++; };
    p.ult = p.ultMax;
    frame('skill');
    until(() => p.t >= .28);
    frame('ult');
    until(() => p.state === 'ult', .25);
    assert.equal(triggered, 1);
    assert.equal(p.ult, 0);
    assert.equal(hits.length, 3);
  }
  // Closing the gap is a reward for a fresh player command. Commit once,
  // keep the enemy's escape meaningful, never drag an idle player forward.
  for (const mode of ['counter', 'teleport', 'wait', 'too far']) {
    const { p, G, frame, until, dummy } = fight(fps);
    const hits = dummy(mode === 'too far' ? 10.5 : 8.4);
    p.skillCD = p.skillMax;
    p.onCue(.15, 'keen');
    frame('guard');
    const before = p.skillCD;
    assert.equal(p.tryHit({from: G.enemies[0].pos, keen: true, dmg: 10}), 'parried');
    assert(Math.abs(before - p.skillCD - .9) < 1e-6);
    if (mode === 'wait') {
      for (let j=0; j<fps; j++) frame();
      assert.equal(p.pos.lengthSq(), 0);
      assert.equal(hits.length, 0);
      continue;
    }
    frame('attack');
    until(() => p.state === 'attack');
    if (mode === 'teleport') G.enemies[0].pos.set(6,0,-4);
    until(() => p.hitIdx === 1);
    assert.equal(p.lunge.pursuit, mode !== 'too far');
    assert.equal(hits.length, Number(mode === 'counter'));
    assert(Math.abs(p.pos.x)<.001 && p.pos.z<8);
  }
  {
    const { p, frame, until, dummy } = fight(fps);
    const hits = dummy(10.8);
    for (let n=0; n<Math.ceil(.42*fps); ++n) frame('', 0, -1);
    assert(p.speed > 9);
    frame('attack'); // Let go of the stick at the moment of attack.
    assert(p.lunge.pursuit);
    until(() => p.hitIdx > 0);
    assert.equal(hits.length, 1);
  }
  for (const outcome of ['hit', 'blocked', 'none']) {
    const { p, G, frame, until, dummy } = fight(fps);
    for (let j=0; j<8; ++j) { dummy(2); G.enemies[j].takeHit = () => outcome; }
    p.skillCD = p.skillMax;
    p.startAttack(4);
    until(() => p.hitIdx > 0);
    const refund = p.skillMax - G.time - p.skillCD;
    assert(Math.abs(refund - (outcome === 'hit' ? 1.5 : 0)) < 1e-6, 'one refund per confirmed finisher');
    assert.equal(p.connected, outcome === 'hit');
  }
  {
    const { p, frame, dt } = fight(fps);
    p.skillCD = p.skillMax;
    frame('dodge');
    for (let n=0; n<3; ++n) assert.equal(p.tryHit({from: new THREE.Vector3(0,0,1), dmg: 10}), 'dodged');
    assert.equal(p.stats.perfect, 1);
    assert(Math.abs(p.skillMax-dt-p.skillCD-1.5)<1e-6, 'one perfect dodge per evade');
    assert(p.moonT > 2);
    p.reset();
    assert.equal(p.moonT, 0);
  }
  for (const aspect of [9/16, 16/9]) {
    const { p, G, frame } = fight(fps);
    const cam = new THREE.PerspectiveCamera(50, aspect, .05, 200);
    const follow = G.cam = new GameCamera(cam);
    G.input.look = { x: 0, y: 0 };
    follow.target.set(0, 1.2, 0);
    for (let j=0; j<fps; ++j) {
      frame(j===0 ? 'dodge' : '', 1, 0);
      follow.update(G.dt, G.dt, p, G.input, G);
      cam.updateMatrixWorld();
      const screen = p.pos.clone().setY(1).project(cam);
      assert(Math.abs(screen.x)<.99 && Math.abs(screen.y)<.95, 'side dodge out of frame');
      assert(follow.speedLines >= 0 && follow.speedLines <= 1);
    }
    follow.update(G.dt,G.dt,p,null,G);
    assert.equal(follow.speedLines,0, 'cinematic has its own effects clock');
  }
  console.log(`PASS ${fps} fps: reversal, moving charge, queues, perfect dodge, riposte, triple cut, combo carry, sprint, pursuit and cooldown refunds`);
}

// Overlapping contacts are rendered together and must fully disappear.
const scene = new THREE.Scene(), cuts = new CutSparks(scene);
const eye = new THREE.PerspectiveCamera();
eye.position.set(0,2.5,-4);
const center = new THREE.Vector3(0,1,0);
for (let i=0; i<32; i++) cuts.strike(center,i*.1,i*.2,1.9,[.48,.7,1],i%2===0);
cuts.glide(new THREE.Vector3(),new THREE.Vector3(2,0,-2),true);
cuts.step(1/30,eye);
cuts.step(1/30,eye);
assert(cuts.mesh.visible && cuts.count>0);
assert(cuts.mesh.geometry.drawRange.count <= cuts.mesh.geometry.index.count);
for (const attr of Object.values(cuts.mesh.geometry.attributes)) assert(attr.array.every(Number.isFinite));
for (let i=0; i<20; i++) cuts.step(1/30,eye);
assert(!cuts.mesh.visible);
console.log('PASS: contact pool, camera framing, effect expiry and buffered ultimate');
