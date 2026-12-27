// Run with node tools/check-shizuru.mjs. Replay guard edges on the same
// input, world, hit-stop and impact clocks as the duel.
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
const { Enemy, PARRY_LEAD } = await import('../src/game/enemies.js');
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

function run(fps, pattern, offset, options={}) {
  const raw = 1 / fps; let stop = 0;
  const b = Object.fromEntries(['attack', 'dodge', 'guard', 'skill', 'ult'].map(k => [k, { down: false, t: 0 }]));
  const silent = new Proxy({}, { get: () => noop });
  const G = {
    state: 'play', pow: BASE_POWER, diff: { keen: options.hard ? .26 : .36, grace:.75, chip:.25 }, scene: new THREE.Scene(), flow: {}, enemies: [], projectiles: [],
    time: 0, dt:0, input: { b, move: { x: 0, y: 0 } }, stage: { cx: 0, cz: 0, arena: 50, groundY: 0 },
    cam: { forwardYaw: 0, yaw: 0, kick: noop, shake: noop, impulse: noop },
    audio: silent, hud: silent,
    post: { u: { uFlash:{value:new THREE.Vector4()},uCA: { value: 0 }, uRadial: { value: 0 }, uImpact: { value: 0 } } },
    vfx: new Proxy({ echoes: silent, cuts: silent }, { get: (obj, key) => obj[key] ?? noop }),
    collidePlayer: noop, hitStop: seconds=>stop=Math.max(stop,seconds), slowMo: noop,
  };
  const p = G.player = new TestPlayer(G);
  p.place(0, 0, 0); p.reset();
  const boss = G.flow.boss = new Enemy(G, 'rival', 0, 2);
  boss.duel = { id: options.id ?? 'shizuru' };
  boss.cueTag = 'keen';
  boss.targetable = boss.hittable = true;
  G.enemies.push(boss);
  const outcomes = [];
  G.vfx.glint = (_, lead, tag) => p.onCue(lead, tag);
  for (const [i, wind] of pattern.entries()) {
    // Probe the real cue clock at a fixed range, cycling the attacking
    // side for the reflections. No AI movement or animation randomness.
    const lag = offset(i);
    let result, age = 0, tapped = false;
    const follow = i === 0 ? 0 : .035;
    const from = options.mirror ? new THREE.Vector3((i % 3 - 1) * 2, 0, i % 3 === 1 ? 2 : -.4) : boss.pos;
    boss.cueBlow(wind + follow - PARRY_LEAD, () => {
      result = p.tryHit({ keen:true, owner:boss, from, dmg:58, artKind:'artWater', artSerial:i });
    });
    const start = p.stats.parry;
    for (let frame = 0; frame < 3 * fps; frame++) {
      const held = Math.min(stop, raw); stop -= held;
      const dt = (raw - held) * (options.slow === i ? .5 : 1) + held * .02;
      G.dt = dt; G.time += dt;
      // Player.update precedes Enemy.tickCue. Zero offset means both
      // events fall on the same frame, including frames under hit-stop.
      const before = boss.cueT > 0;
      const press = !tapped && (lag <= 0 ? before && boss.cueT <= dt - lag : !before && age + raw >= lag);
      if (press) tapped = true;
      b.guard.pressed = press;
      b.guard.down = press || (options.hold && (i > 0 || tapped));
      p.update(raw - held + held * .02, raw);
      if (!before) age += raw;
      boss.tickCue(dt);
      if (result && !p.lateHit) break;
    }
    assert(result, 'the scheduled strike must have landed');
    outcomes.push(p.stats.parry > start);
  }
  return outcomes;
}

// The old eight-cut string is kept as a repeatable fixture. Its fifth
// flash used to reject a press on the very frame it became visible.
const needles = [.72,.45,.46,.45,.55,.43,.47,.67];
const mirror = [.78,.55,.49,.49,.55,.49,.49,.55,.49,.49,.55,.93];
for (const fps of [20,24,30,60,120]) {
  const check = (name, offset, options, pattern = needles) => {
    const got = run(fps, pattern, offset, options);
    assert.deepEqual(got, pattern.map(() => true), name + ' at ' + fps + ' fps');
  };
  check('standard response', () => .14);
  check('same-frame fifth press', i => i === 4 ? 0 : .14);
  check('fifth press during slow time', i => i === 4 ? .11 : .14, {slow:4});
  check('one tap per mirror', i => i % 3 ? .15 : 0, {mirror:true}, mirror);
  check('fastest white sequence', () => .14, {hard:true}, Array(12).fill(.43));
  assert.equal(run(fps, needles, i => i === 4 ? 9 : .14)[4], false, 'no automatic fifth parry');
  assert.equal(run(fps, needles, i => i === 4 ? -.12 : .14)[4], false, 'no pre-emptive guard');
  assert.equal(run(fps, needles, i => i === 4 ? 0 : .14, {hard:true})[4], false, 'hard still requires timing');
  assert.equal(run(fps, needles, i => i === 4 ? 0 : .14, {id:'tsubaki'})[4], false, 'no anticipation for other duels');
  const held = run(fps, needles, i => i === 0 ? .14 : 9, {hold:true});
  assert.equal(held.filter(Boolean).length, 1, 'holding guard only parries once');
  console.log('PASS', fps, 'fps: fifth glint, slow time, mirror chain, held and early inputs, hard difficulty');
}

// Exercise one full breathing cycle on the runtime skeleton. With an identity
// grip offset the first axis of the solved wrist is the blade direction.
const { RivalAnimator } = await import('../src/char/footed_anim.js');
const { duelClips } = await import('../src/char/clips_duel.js');
const { WaterDuel } = await import('../src/game/duel_blade.js');
const { WaterFootwork } = await import('../src/game/water_footwork.js');
const { DuelPresence } = await import('../src/game/duel_presence.js');
for (const phase of [0, 1, 2]) {
  const rig = new Rig(humanoidDef()), group = new THREE.Group();
  group.add(rig.root);
  const h = { rig, group, handBasisInv: new THREE.Quaternion() };
  const anim = new RivalAnimator(h, duelClips()), dt = 1 / 60;
  const b = { h, anim, phase, G:{}, pos:group.position, state:'idle', alive:true, broken:0, cool:10,
    dist:()=>2.25, dirP:()=>0, turn:noop, move:()=>assert.fail('No circling in guard') };
  b.art = Object.assign(Object.create(WaterDuel.prototype), { b, reset:noop, prefix:'artWater',
    waterFeet:new WaterFootwork(), clock:0, tactics:{ update:noop }, updateEchoFormation:noop, syncMirrors:noop });
  b.art.onPhase();
  const { readyClip } = b.art;
  assert.equal(readyClip, phase ? 'waterLightReady' : 'waterReady');
  const presence = new DuelPresence(b, 'water');
  anim.footing = true;
  anim.play(readyClip, { blend:0 });
  anim.update(0);
  const point = name => rig.b(name).getWorldPosition(new THREE.Vector3());
  const soles = ['footL', 'footR'].map(point), hip = point('hips').y;
  for (let i = 0; i < 240; i++) {
    b.art.update(dt); presence.update(dt); anim.update(dt);
    for (const [j, name] of ['footL', 'footR'].entries()) {
      const ankle = point(name);
      assert(ankle.distanceTo(soles[j]) < .003 && Math.abs(ankle.y - .115) < .003, 'Both feet must stay planted');
    }
    assert(Math.abs(point('hips').y - hip) < .012, 'No bouncing in guard');
    if (phase) assert(new THREE.Vector3().setFromMatrixColumn(rig.b('handR').matrixWorld, 0).normalize().y > .99,
      'After shedding the armour the sword must stay upright');
  }
  // A long thrust can hand the cue to the next actor during follow-through.
  // Her front ankle must not pop back up as she rises into the salute.
  for (const distance of [1.25,0]) {
    const step = b.art.step = {clip:'waterThrust', age:0, wind:.60, hitT:.145,
      burstTime:.174, burst:2.5, burstDistance:distance};
    const z = b.pos.z;
    b.state='artWaterWind';
    anim.play(b.art.windClip, { blend:.09 });
    let lifted=false,lifts=0;
    for (let tick=1;tick<=66;tick++) {
      step.age=tick*dt;
      const t=Math.min(1,Math.max(0,1-(step.wind-step.age)/step.burstTime));
      b.pos.z=z+distance*t*t*(3-2*t);
      if (tick===28) {
        step.swung=true;
        b.state='artWaterSwing';
        anim.play(step.clip, { blend:.045 });
      }
      if (tick===39) {
        b.art.step=null;
        b.state='artWaterEchoWind';
        anim.play(readyClip, { blend:.08 });
      }
      presence.update(dt); anim.update(dt);
      const front=point('footL').y, rear=point('footR').y;
      assert(Math.min(front,rear)<.137,'Always maintain support during a thrust');
      if(!lifted&&front>.145)lifts++;
      lifted=front>.145;
    }
    assert.equal(lifts,distance?1:0,'Only a long thrust should lift the front ankle once');
  }
  console.log('PASS phase', phase + 1, readyClip, 'stationary guard, lunge and handoff');
}

// Test the real player-relative formation both in the open and pinned
// against the wall. Both attackers must retain a distinct, legal angle.
const { DuelSpectacle } = await import('../src/game/duel_spectacle.js');
const { Hud } = await import('../src/game/hud.js');
{
  const pos = new THREE.Vector3(), stage = {cx:0,cz:0,arena:14,groundY:0};
  const boss = {duel:{id:'shizuru'},art:{step:{}}};
  const G = {player:{pos},flow:{boss},stage,time:0,state:'play'};
  const art = {b:{G}, spectacle:{G,legal:DuelSpectacle.prototype.legal}};
  for (const r of [0, 9, 11, 12, 13, 13.8]) for (let i=0;i<120;i++) {
    const yaw = Math.PI*i/60;
    const vs = new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
    pos.set(0,0,-r);
    const knight = pos.clone().addScaledVector(vs,2);
    if(knight.length()>13.6)continue;
    const pair = [0,1].map(side=>WaterDuel.prototype.station.call(art, side, yaw));
    assert(pair[0].distanceTo(pair[1])>1.3);
    for (const p of pair) {
      assert(p.length()<12.701 && p.distanceTo(knight)>1.1);
      if(r===0) assert(Math.abs(p.clone().normalize().dot(vs)+.5)<.001);
    }
  }
  // A cut from behind the camera must be visible throughout its 350 ms cue.
  pos.set(0,0,0);
  const cue = {el:{classList:{toggle:noop},style:{}},ring:{style:{}},star:{style:{}}};
  const hud = Object.assign(Object.create(Hud.prototype), {G,cueI:0,cues:[cue]});
  for (const [w,h] of [[1280,720],[360,780]]) for (const side of [-1,1]) {
    const camera = new THREE.PerspectiveCamera(50,w/h,.05,100);
    camera.position.set(0,1,1); camera.updateMatrixWorld();
    const source = new THREE.Vector3(side*2.4,1,1.45);
    G.time=0;
    boss.art.step.actor={pos:source};
    hud.cue(source,.35,'keen');
    G.time=.18;
    hud.cueMarks(camera,w,h);
    const [x,y]=cue.el.style.transform.match(/[-.0-9]+(?=px)/g).map(Number);
    assert(cue.el.style.opacity===1 && side*(x-w/2)>0 && y>h/2 && x>46 && x<w-46 && y<h-46);
    G.time=.5;hud.cueMarks(camera,w,h);
    assert(!cue.on);
  }
  console.log('PASS: encirclement, arena limits and off-screen mirror cues in both orientations');
}
