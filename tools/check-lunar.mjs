// node --no-warnings tools/check-lunar.mjs
// Run the orbital and landing choreography on the game rig without WebGL.
import assert from 'node:assert/strict';
import * as THREE from 'three';

globalThis.THREE = THREE;
const noop = () => {};
const gradient = () => ({ addColorStop: noop });
// toon.js prepares a reflection texture at import time.
globalThis.document = {
  createElement: () => ({ getContext: () => ({
    fillRect: noop, createLinearGradient: gradient, createRadialGradient: gradient,
  }) }),
};
const { Heroine, SWORD_FORMS } = await import('../src/char/heroine.js');
const { PAL_KAGUYA } = await import('../src/char/palettes.js');
const { SUIT_SHOULDER } = await import('../src/char/suit_body.js');
const { Rig, humanoidDef } = await import('../src/char/rig.js');
const { PlayerAnimator } = await import('../src/char/player_anim.js');
const { C } = await import('../src/char/player_gait.js');
const { heroineClips } = await import('../src/char/clips_heroine.js');
const { buildHand_, GRIP } = await import('../src/char/hands.js');
const { LUNAR_FINISH, lunarPortrait, portraitCue, ORBIT_CUT, EYE_CUT } = await import('../src/char/lunar_motion.js');
const { LunarContact, LUNAR_CONTACTS } = await import('../src/game/lunar_contact.js');

const V = (...args) => new THREE.Vector3(...args);
const clips = heroineClips();
assert.equal(LUNAR_CONTACTS.length, 7);
assert.equal(clips.ultStrike.dur, clips.ultFlight.dur);

function actor(weapon, lite = false) {
  // Omit face, clothing and hair. Use the real hand attachment, mesh and
  // local endpoints so changes to proportions or loadouts affect the test.
  const rig = new Rig(humanoidDef({ soft: true, shoulderW: SUIT_SHOULDER }));
  const h = Object.assign(Object.create(Heroine.prototype), {
    weapon, lite, rig, group: new THREE.Group(), pal: PAL_KAGUYA,
  });
  h.group.add(rig.root);
  h._sword();
  h.palmReach = .055;
  h._ownGeo = [];
  h.hands = [null, buildHand_(rig, PAL_KAGUYA, 'L', h.sword2 ? 'fist' : 'open', lite)];
  return { h, pos: h.group.position, anim: new PlayerAnimator(h, clips), bladeBase: V(), bladeTip: V() };
}

function pose(p, dt) {
  p.anim.update(dt);
  p.h.group.updateMatrixWorld(true);
  p.h.bladeWorld(p.bladeBase, p.bladeTip);
}

function orbit(p, fps, dragon, breath) {
  const tag = [p.h.weapon, fps, dragon ? 'dragon' : 'knight', 'breath=' + breath].join(' ');
  const center = V(9, 0, 7), chest = new THREE.Group();
  chest.position.set(8.888, dragon ? 2.8 : 1.212, 7.21);
  const enemy = { pos: center.clone(), radius: dragon ? 2.4 : .42 };
  if (dragon) {
    enemy.dragonActive = true;
    enemy.dragon = { getChestWorld: out => chest.getWorldPosition(out) };
  } else enemy.h = { rig: { b: name => name === 'chest' ? chest : null } };
  const stamps = [];
  let worst = 0;
  const G = {
    rawDt: 1 / fps, player: p, camera: { aspect: 16 / 9 },
    cam: { shake: noop }, audio: { sfx: noop }, post: { u: { uImpact: {} } },
    vfx: { sparks: noop, flare: noop, cuts: { strike(edge) {
      stamps.push(p.anim.time);
      // Project independently onto the posed segment. A flash emitted at
      // the intended point must not hide a blade that missed the target.
      const hit = chest.position.clone();
      if (dragon) hit.addScaledVector(p.pos.clone().sub(hit).setY(0).normalize(), (enemy.radius - .42) * .8);
      const closest = new THREE.Line3(p.bladeBase, p.bladeTip).closestPointToPoint(hit, true, V());
      assert.ok(edge.distanceTo(closest) < 1e-6, tag + ' misplaced flash');
      worst = Math.max(worst, closest.distanceTo(hit));
    } } },
  };
  const yaw = dragon ? -1.21 : 1.724, radius = dragon ? 5.1 : 3.65;
  const contact = new LunarContact(G, enemy, center, yaw, radius, 0);
  p.h.group.rotation.y = yaw;
  p.anim.play('ultStrike', { blend: 0, force: true });
  p.anim.t = 3.142;
  p.anim.breath = breath;
  const duration = p.anim.cur.dur;
  for (let frame = 1; frame <= Math.ceil(duration * fps); frame++) {
    const prev = contact.clock;
    contact.prepare(Math.min(duration, frame / fps));
    pose(p, G.rawDt);
    assert.ok(contact.clock >= prev, tag + ' clock reversed');
    assert.ok(p.bladeTip.y > 0, tag + ' floor crossing');
    const lens = contact.lens(dragon ? -1 : 1);
    assert.ok([...lens.pos, ...lens.tgt, lens.fov, lens.roll].every(Number.isFinite), tag + ' camera');
    contact.contact(p);
    contact.recoil();
  }
  contact.restore();
  assert.equal(p.anim.breath, breath, tag + ' breath not restored');
  assert.equal(chest.quaternion.w, 1, tag + ' recoil not restored');
  assert.equal(stamps.length, 7, tag + ' contact count');
  stamps.forEach((t, i) => assert.ok(Math.abs(t - LUNAR_CONTACTS[i]) < 1e-6, tag + ' contact ' + (i + 1)));
  assert.ok(worst < (p.h.weapon === 'katana' ? .001 : .02), tag + ' miss in metres ' + worst);
  const exit = center.clone().addScaledVector(V(Math.sin(yaw), 0, Math.cos(yaw)), radius);
  assert.ok(p.pos.distanceTo(exit) < 1e-6, tag + ' landing position');
  return worst;
}

function clearance(p) {
  p.h.group.rotation.y = 0;
  p.pos.set(0, 0, 0);
  p.anim.breath = 0;
  let lastTip, first, second, feet;
  const { pluck, rise, lock, harmonic, burst } = LUNAR_FINISH;
  assert.ok(pluck < rise && rise < lock && lock < harmonic && harmonic < burst);
  for (const name of ['ultStrike', 'ultB']) {
    p.anim.play(name, { blend: 0, force: true });
    const wrist = p.h.rig.b('handR'), head = p.h.rig.b('head');
    const previous = new THREE.Quaternion(), current = new THREE.Quaternion();
    for (let ms = 0; ms <= Math.round(p.anim.cur.dur * 1000); ms++) {
      pose(p, ms ? .001 : 0);
      const tag = [p.h.weapon, name, ms + 'ms'].join(' ');
      if (name === 'ultB' && ms >= pluck * 1000 && ms <= burst * 1000) {
        const at = ['footL', 'footR'].map(k => p.h.rig.b(k).getWorldPosition(V()));
        feet ??= at;
        for (let i = 0; i < 2; i++) assert.ok(at[i].distanceTo(feet[i]) < .015, tag + ' sliding foot');
        first ??= p.bladeTip.clone();
        if (ms <= rise * 1000) assert.ok(first.distanceTo(p.bladeTip) < .02, tag + ' low hold');
        if (ms >= lock * 1000) {
          second ??= p.bladeTip.clone();
          assert.ok(second.distanceTo(p.bladeTip) < .025, tag + ' high hold');
        }
      }
      const point = head.getWorldPosition(V());
      const segment = new THREE.Line3(wrist.getWorldPosition(V()), p.bladeTip);
      assert.ok(segment.closestPointToPoint(point, true, V()).distanceTo(point) > .18, tag + ' head clearance');
      assert.ok(p.bladeTip.y > 0, tag + ' floor crossing');
      wrist.getWorldQuaternion(current);
      if (ms) assert.ok(current.angleTo(previous) < .15, tag + ' wrist flip');
      else if (lastTip) assert.ok(p.bladeTip.distanceTo(lastTip) < 1e-5, tag + ' discontinuous catch');
      previous.copy(current);
    }
    lastTip = p.bladeTip.clone();
  }
  assert.ok(first.distanceTo(second) > .75, p.h.weapon + ' distinct finishing poses');
}

// Manual acting must override a blink already in progress, including on
// a low frame rate where the lens can skip over the closed-eye frame.
function portraitTiming() {
  const hair = { wind: V() };
  const h = { studioFace: {}, group: new THREE.Group(), hair, softs: [hair], blinkT: .01, blinkPhase:.05 };
  let prev = null;
  for (let ms = 0; ms <= 950; ms++) {
    lunarPortrait(h,ms/1000);
    const {eyeOpen,mouthOpen} = h.studioFace;
    assert.equal(h.blinkPhase,-1);
    assert.ok(eyeOpen >= 0 && eyeOpen <= 1 && mouthOpen >= 0 && mouthOpen <= 1);
    if (ms >= 90 && ms <= 160) assert.ok(eyeOpen <= .035, 'closed lashes');
    if (ms >= 265 && ms <= 292) assert.ok(eyeOpen >= .99, 'look up on the accent');
    if (prev !== null) assert.ok(Math.abs(prev-eyeOpen) < .018, 'abrupt eyelid');
    prev = eyeOpen;
  }
}

// Read the actual rig, independently of camera travel. Keep the turn on
// the skeleton so an airborne pose never moves the combat capsule.
function suspension(p) {
  const {h,anim} = p, root = h.rig.root, anchor = p.pos.clone();
  const footL = h.rig.b('footL'), footR = h.rig.b('footR'), point = V();
  const wrist = h.rig.b('handR'), q = new THREE.Quaternion(), prev = q.clone();
  anim.play('cutinOrbit',{blend:0,force:true});
  anim.breath = 0;
  assert.equal(anim.cur.dur,clips.cutin.dur);
  assert.equal(portraitCue(ORBIT_CUT),EYE_CUT);
  let yaw = Math.PI, lift = 0, peak = 0, airborne = 0, released = 0, cue = 0;
  const hips = V(), head = V(), toe = V(), forward = V();
  let apex = 0, arch = 0, maxBend = 0, deepest = 0;
  for (let ms = 0; ms <= Math.round(anim.cur.dur*1000); ms += 5) {
    pose(p,ms ? .005 : 0);
    const tag = h.weapon + ' suspended ' + ms + 'ms';
    assert.ok(p.pos.equals(anchor),tag + ' capsule moved');
    if (!ms) assert.ok(Math.abs(root.rotation.y - Math.PI) < 1e-6,tag + ' initial facing');
    assert.ok(root.rotation.y <= yaw + 1e-6 && yaw - root.rotation.y < .095,tag + ' spin reversal or jump');
    assert.ok(Math.abs(root.position.y - lift) < .05,tag + ' height jump');
    yaw = root.rotation.y;
    lift = root.position.y;
    if (lift > peak) { peak = lift; apex = ms; }
    // Measure the arc on the solved skeleton. Moving the camera or simply
    // rotating a straight spine cannot give both offsets at the same time.
    forward.set(0,0,1).applyQuaternion(root.getWorldQuaternion(q));
    h.rig.b('hips').getWorldPosition(hips);
    const bend = head.copy(hips).sub(h.rig.b('head').getWorldPosition(point)).dot(forward);
    const trail = toe.copy(hips).sub(footR.getWorldPosition(point)).dot(forward);
    if (bend > maxBend) { maxBend = bend; deepest = ms; }
    if (lift > .68 && bend > .35 && trail > .4) arch += 5;
    const t = portraitCue(anim.time);
    if (ms) assert.ok(t > cue && t - cue < .01,tag + ' portrait clock');
    else assert.equal(t,0,tag + ' portrait start');
    cue = t;
    const feet = Math.min(footL.getWorldPosition(point).y,footR.getWorldPosition(point).y);
    if (t < EYE_CUT && feet > anchor.y + .65) {
      airborne += 5;
      if (anim.pose[C.lg] < .001) released += 5;
    }
    wrist.getWorldQuaternion(q);
    if (ms) assert.ok(q.angleTo(prev) < .45,tag + ' right wrist flip');
    prev.copy(q);
  }
  assert.ok(peak > .8 && airborne >= 180 && released >= 100,h.weapon + ' missing airborne release');
  assert.ok(Math.abs(yaw) < .001 && lift === 0,h.weapon + ' incomplete half turn');
  assert.ok(arch >= 70 && deepest < apex, h.weapon+' arch '+arch+'ms, crest '+deepest+'/'+apex);
  assert.equal(anim.pose[C.lg],1,h.weapon + ' grip not restored');
  assert.ok(Math.abs(cue - clips.cutin.dur) < 1e-6,h.weapon + ' cut-in clock drift');
}

// Sample relative to the root so the world-space match cut onto the orbit
// doesn't hide a jump in the support hand. A pole near collinearity can
// flip an elbow in a single frame even when every blade contact lands.
function supportArm(p, portrait = 'cutin') {
  const {h,anim} = p, hand = h.hands[1].mesh, open = hand.geometry, root = h.rig.root;
  const wrist = h.rig.b('handL'), arm = h.rig.b('uarmL');
  const inv = new THREE.Quaternion(), q = inv.clone(), shoulder = inv.clone();
  const prev = inv.clone(), prevArm = inv.clone(), point = V(), last = V();
  anim.breath = 0;
  for (const attack of ['ultStrike','ultFlight']) {
    for (const name of [portrait,attack]) {
      anim.play(name, { blend:0, force:true });
      for (let ms = 0; ms <= Math.round(anim.cur.dur*1000); ms++) {
        pose(p,ms ? .001 : 0);
        const tag = h.weapon + ' ' + name + ' ' + ms + 'ms';
        root.getWorldQuaternion(inv).invert();
        wrist.getWorldQuaternion(q).premultiply(inv);
        arm.getWorldQuaternion(shoulder).premultiply(inv);
        wrist.getWorldPosition(point).sub(root.getWorldPosition(p.bladeBase)).applyQuaternion(inv);
        const holding = portrait === 'cutin' || anim.pose[C.lg] >= .99999;
        if (name === portrait && holding && !h.sword2 && ms % 10 === 0) {
          const grip = V(...h.gripLocal).applyMatrix4(h.sword.group.matrixWorld);
          const center = V(...GRIP).applyMatrix4(hand.matrixWorld);
          const limit = V(0,-.088,0).applyMatrix4(h.sword.group.matrixWorld);
          const onHandle = new THREE.Line3(grip,limit).closestPointToPoint(center,true,V());
          assert.ok(center.distanceTo(onHandle) < .001, tag + ' open grip');
        }
        if (ms) {
          assert.ok(q.angleTo(prev) < .15 && shoulder.angleTo(prevArm) < .15, tag + ' left arm flip');
          assert.ok(point.distanceTo(last) < .027, tag + ' wrist jump');
        } else if (name !== portrait) {
          assert.ok(q.angleTo(prev) < .001 && point.distanceTo(last) < .0001, tag + ' discontinuous release');
        }
        prev.copy(q); prevArm.copy(shoulder); last.copy(point);
      }
    }
    assert.equal(hand.geometry,open,'restore hand');
  }
}

// Test the very first 80 ms too. The incoming arm can be on either side
// of the torso, and 15 Hz skips almost the entire transition in one step.
function entry(p, portrait = 'cutin') {
  const {anim,h} = p;
  anim.breath = 0;
  const speed = portrait === 'cutinOrbit' ? clips[portrait].dur / 1.55 : 1;
  const bones = ['uarmL','handL','uarmR','handR'].map(name => h.rig.b(name));
  const q = new THREE.Quaternion();
  for (const name of ['guard','ready','run','a3']) {
    anim.play(name,{blend:0,force:true});
    pose(p,anim.cur.dur*.32);
    // Compare in the heading of the new shot. The facing is set on the
    // edit, while the pose of each arm continues through the blend.
    const facing = new THREE.Quaternion().setFromAxisAngle(V(0,1,0),portrait === 'cutinOrbit' ? Math.PI : 0);
    const prev = bones.map(b => b.getWorldQuaternion(q.clone()).premultiply(facing));
    anim.play(portrait,{blend:.08,force:true,speed});
    for (let i = 1; i <= 100; i++) {
      pose(p,.001);
      if (portrait === 'cutinOrbit' && i <= 80)
        assert.ok(Math.abs(h.rig.root.rotation.y - Math.PI) < .001, 'unexpected rotation during blend');
      bones.forEach((b,j) => {
        b.getWorldQuaternion(q);
        assert.ok(q.angleTo(prev[j]) < .15, h.weapon + ' ' + name + ' to cut-in ' + i + 'ms ' + b.name);
        prev[j].copy(q);
      });
    }
    for (const fps of [15,24,60,120]) {
      anim.play(name,{blend:0,force:true});
      pose(p,anim.cur.dur*.32);
      anim.play(portrait,{blend:.08,force:true,speed});
      for (let t = 0; t < .1-1e-9; t += 1/fps) pose(p,Math.min(1/fps,.1-t));
      bones.forEach((b,j) => {
        assert.ok(b.getWorldQuaternion(q).angleTo(prev[j]) < .001, name + ' ' + fps + ' fps settling');
      });
    }
  }
  anim.play('ready',{blend:0,force:true});
  pose(p,0);
}

portraitTiming();
entry(actor('katana',true));
entry(actor('katana',true),'cutinOrbit');
let runs = 0;
for (const weapon of Object.keys(SWORD_FORMS)) {
  const p = actor(weapon);
  entry(p);
  supportArm(p);
  entry(p,'cutinOrbit');
  supportArm(p,'cutinOrbit');
  suspension(p);
  clearance(p);
  let worst = 0;
  for (const fps of [15, 24, 30, 60, 120]) for (const dragon of [false, true]) for (const breath of [0, 1]) {
    worst = Math.max(worst, orbit(p, fps, dragon, breath));
    runs++;
  }
  console.log(weapon, 'maximum separation', (worst * 1000).toFixed(2), 'mm');
}
console.log('PASS', runs, 'orbits with seven contacts each, both cut-ins, suspension, landing, grip, facial timing and clearance checks');
