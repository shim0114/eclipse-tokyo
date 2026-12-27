import {tailor, fireflyHeadset, fireflyPod} from './hibana_couture.js';
import {buildOniAttire} from './hozuki_attire.js';
// The two retainers as characters: the shared anime model in their own colours, with their own weapons, headgear and
// animation sets, plus the small pose corrections their weapons need (pistols that really point at what she shoots,
// a second hand that really closes round the club) and whole-body rotation for flips and cartwheels.
import { Heroine } from './heroine.js';
import { CH } from './anim.js';
import { FootedAnimator } from './footed_anim.js';
import { buildHand_, GRIP } from './hands.js';
import { hibanaClips, hozukiClips } from './clips_bosses.js';
import { buildPistol, KANABO, disposeSet, bindGroup,
  buildSode, SODE_MIKAGE, buildHalo, buildWingBlade, buildCrest } from './boss_gear.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4();
const S2 = Math.SQRT1_2;
const OFF = {}; CH.forEach((c, i) => (OFF[c] = i * 3));
export const POSE_OFF = OFF;   // channel -> index into Animator.pose / Animator.add
// hand-bone frames (bind): X = towards the fingers, Z = thumb side; the middle axis completes a right-handed set
const HAND_L_T = new THREE.Matrix4().makeBasis(V(S2, -S2, 0), V(S2, S2, 0), V(0, 0, 1)).transpose();
const HAND_R_T = new THREE.Matrix4().makeBasis(V(-S2, -S2, 0), V(S2, -S2, 0), V(0, 0, 1)).transpose();

// ヒバナ: black leather over a hazard-yellow top, black denim, cyan light; blonde hair with a cyan under-colour; teal eyes.
// (On the new figure she wears its レザー — the jacket, the ribbed top, the shorts and the strap at her thigh: what she always
// wore, cut for this body.)
export const PAL_HIBANA = {
  firefly: true, hairSilk: true, suitStyle: 5, bareHands: true, denim: [0.055, 0.06, 0.085],
  // Slimmer thighs than Kaguya's. Her clips were drawn for slim legs — feet close together, one stepping across the other —
  // and at Kaguya's girth the two thighs met from the fork down and read as one mass. (a9 moved the feet apart instead,
  // which left her bow-legged; the stance is as it was drawn again.)
  // (a14: back to this build, a10/a11's. a12 had drawn the thigh up nearly straight — { thigh: 0.72, thighOut: 0.8,
  //  thighIn: 1.32 }; with the bow-legged poses of her entrance gone (a13), the fuller thigh of a11 was the better one.)
  frameShape: { thigh: 0.86 },
  skin: [1.0, 0.912, 0.862], suit: [0.075, 0.08, 0.115], white: [1.0, 0.8, 0.1], gold: [0.82, 0.97, 1.0], accent: [0.2, 0.9, 1.0], glow: [0.45, 2.3, 2.9],
  hair: [1., .843, .591], hairHi: [1., .984, .879], hairIn: [.365, .867, .965], hairIn2: [.72, 1., .95],
  blade: [0.3, 0.95, 1.0], trail: [0.35, 0.95, 1.0],
  capeOut: [0.09, 0.095, 0.13], capeOut2: [1.0, 0.8, 0.1], capeIn: [0.03, 0.2, 0.26], capeIn2: [0.3, 0.95, 1.0],
  ribbon: [1.0, 0.8, 0.1], ribbon2: [0.3, 0.95, 1.0], gem: [0.35, 0.95, 1.0], gemE: [0.6, 2.4, 3.0],
  face: {
    irisTop: '#05283a', irisUpper: '#0a6c90', irisMid: '#21c6cf', irisLow: '#74ecf4', irisBottom: '#f8ffb4', irisRim: '#052030', pupil: '#041620',
    corona: 'rgba(150,240,255,0.55)', irisGlow: 'rgba(240,255,225,0.98)', irisGlow2: 'rgba(255,238,140,0.6)', moon: '#fff8c8',
    lash: '#35212c', lashTip: '#8a5a22', brow: 'rgba(168,124,52,0.92)', scleraTop: '#b9cfe2', mole: 'rgba(0,0,0,0)',
    eyeTilt: .24,     // upturned, cat-like
    blushK: 1.12, lip: "rgba(222,79,94,0.67)", highlightScale: 1.12,
  },
};
// ホオズキ: crimson and black with a lot of gold; flame-red hair with ember tips; amber eyes; sun-warmed skin.
// (On the new figure she wears its 波紋 — the wrapped front and the sash: festival dress for the keeper of the lantern ward.)
export const PAL_HOZUKI = {
  suitStyle:8,frameShape:{thigh:.91},
  skin:[1,.893,.831],suit:[.084,.034,.086],white:[1,.85,.688],gold:[1,.683,.32],accent:[.935,.111,.12],glow:[2.42,.482,.145],
  hair:[.263,.017,.043],hairHi:[.925,.256,.202],hairIn:[.951,.065,.045],hairIn2:[1,.419,.132],
  blade:[1,.3,.077],trail:[1,.194,.06],
  capeOut:[.039,.013,.055],capeOut2:[.6,.07,.1],capeIn:[.43,.035,.041],capeIn2:[1,.488,.119],
  ribbon:[.633,.035,.078],ribbon2:[1,.61,.256],gem:[1,.234,.114],gemE:[2.412,.635,.187],
  face:{
    irisTop:'#281128',irisUpper:'#72213b',irisMid:'#c5511e',irisLow:'#ffac35',irisBottom:'#fff2b0',irisRim:'#2a0c23',pupil:'#240c1d',
    corona:'rgba(255,192,86,0.55)',irisGlow:'rgba(255,248,215,.99)',irisGlow2:'rgba(255,127,65,.64)',moon:'#fff0c8',
    lash:'#250d1c',lashTip:'#881b33',brow:'rgba(104,30,37,.93)',scleraTop:'#ddbcc8',mole:'rgba(105,23,48,.71)',
    lip:'rgba(220,59,80,.72)',eyeTilt:.26,blushK:1.29,highlightScale:1.17,
  },
};

// both hands hold something: the relaxed left hand of the base model is swapped for a second fist
function leftFist(h) {
  if (!h.hands || !h.hands[1]) return;
  const old = h.hands[1];
  if (old.mesh.parent) old.mesh.parent.remove(old.mesh);
  const wear = h.frame ? (h.pal.suitStyle | 0) : 0, handPal = (wear >= 4 && wear <= 7) || wear === 11 ? { ...h.pal, bareHands: true } : h.pal;      // (as heroine.js builds her hands)
  const nh = buildHand_(h.rig, handPal, 'L', 'fist', h.lite, h.luna, h.classic);
  const i = h.sets.indexOf(old.set);
  if (i >= 0) h.sets[i] = nh.set; else h.sets.push(nh.set);
  h.hands[1] = nh;
  disposeSet(old.set);
}
// Kaguya's rabbit-ear ribbon is hers alone (no-op once the model's own `look.ears` option takes it away)
function dropRibbon(h) {
  if (h.headRibbon) { if (h.headRibbon.parent) h.headRibbon.parent.remove(h.headRibbon); h.headRibbon = null; }
  if (h.headTails && h.softs) { const i = h.softs.indexOf(h.headTails); if (i >= 0) h.softs.splice(i, 1); h.scene.remove(h.headTails.mesh); h.headTails = null; }
}

class GirlModel {
  constructor(scene, pal, look, scale, opt = {}) {
    if (opt.shape) pal = Object.assign({}, pal, { frameShape: opt.shape });      // (opt.shape: the lab's comparison of builds)
    const h = this.h = new Heroine(scene, pal, { faceRes: opt.faceRes || 512, look, lite: opt.lite !== undefined ? !!opt.lite : true });      // (opt.lite: the lab's comparison of the coarse and the full build)
    if (h.frame) h.head.set.uniforms.uEyeSize.value.set(1.0, 0.97);      // (the new figure draws Kaguya's eyes a size smaller, an adult's; the two retainers keep theirs large)
    this.scale = scale;
    h.group.scale.setScalar(scale); h.rig.worldScale = scale;
    h.group.rotation.order = 'YXZ';
    h.sword.group.visible = false; h.bladeTarget = 0; h.bladeOn = 0;
    dropRibbon(h);
    leftFist(h);
    this.pitch = 0; this.roll = 0; this.lift = 0; this.pivotY = 0.95;
    this.gear = []; this.loose = [];   // loose: things that float beside her (in the scene, not on a bone)
    this.scene = scene;
  }
  addGear(km) { this.gear.push(km); if (this.h.sets.indexOf(km.set) < 0) this.h.sets.push(km.set); return km; }
  addLoose(obj) { this.scene.add(obj); this.loose.push(obj); return obj; }
  setLooseVisible(v) { for (const o of this.loose) o.visible = v; }
  // a floating object keeps station at `off` (her own axes, from the chest), upright, turning with her
  floatTo(g, off, dt, lag = 10) {
    const hg = this.h.group, y = hg.rotation.y, s = this.scale, c = Math.cos(y), sn = Math.sin(y);
    _a.setFromMatrixPosition(this.h.rig.b('chest').matrixWorld);
    _b.set(_a.x + (c * off[0] + sn * off[2]) * s, _a.y + off[1] * s, _a.z + (-sn * off[0] + c * off[2]) * s);
    if (!g.userData.on || dt <= 0) { g.position.copy(_b); g.rotation.y = y; g.userData.on = true; }
    else { g.position.lerp(_b, Math.min(1, dt * lag)); let d = y - g.rotation.y; d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; g.rotation.y += d * Math.min(1, dt * lag * 0.8); }
    g.scale.setScalar(s);
  }
  get rig() { return this.h.rig; }
  // put the body in the world: yaw about the feet; pitch and roll turn it about the middle of the body (flips, cartwheels)
  place(pos, yaw) {
    const g = this.h.group, py = this.pivotY * this.scale;
    g.rotation.set(this.pitch, yaw, this.roll);
    if (this.pitch || this.roll) { _a.set(0, py, 0).applyEuler(g.rotation); g.position.set(pos.x - _a.x, pos.y + this.lift + py - _a.y, pos.z - _a.z); }
    else g.position.set(pos.x, pos.y + this.lift, pos.z);
  }
  pv(ch, i) { return this.anim.pose[OFF[ch] + i] + this.anim.add[OFF[ch] + i]; }
  // animation step: clip pose, then the weapon corrections
  pose(dt) { this.anim.update(dt); this.fix(dt); }
  fix() {}
  dispose() { this.h.dispose(); for (const o of this.loose) this.scene.remove(o); const done = new Set(); for (const g of this.gear) if (!done.has(g.set)) { done.add(g.set); disposeSet(g.set); } }
}

// ---------------------------------------------------------------- ヒバナ
export class HibanaModel extends GirlModel {
  constructor(scene, opt = {}) {
    super(scene, PAL_HIBANA, { hair: 'silk', outfit: 'frame', bust: 0.36, hip: 0.46, waist: 0.5, ears: false }, .983, {...opt,faceRes:Math.max(1024,opt.faceRes||0)});
    const h = this.h;
    tailor(h);h.setEyeSize(.97,.94);h.blush=.14;
    this.gunR = this.addGear(buildPistol(h.rig, 'R'));
    this.gunL = this.addGear(buildPistol(h.rig, 'L'));
    this.headset = this.addGear(fireflyHeadset());
    h._headLocalGroup().add(this.headset.mesh);
    for (const g of [this.gunR, this.gunL]) g.pivot.scale.setScalar(1.12);
    this.bits = [];
    for (let i = 0; i < 4; i++) {
      const km = this.addGear(fireflyPod(i ? this.bits[0].km : null));
      this.addLoose(km.mesh);
      this.bits.push({ km, mesh: km.mesh, pos: V(), tgt: V(), aim: V(), free: false, on: false, i });
    }
    h._ownGeo.push(this.headset.mesh.geometry,this.bits[0].mesh.geometry);
    this.bitT = 0; this.bitSpin = 0;
    this.anim = new FootedAnimator(h, hibanaClips());
    this.anim.sway = 0.8;
    // aiming: weight per hand (0 = the clip decides), a world point to aim at, and a roll of the gun about its barrel
    this.aimR = 0; this.aimL = 0; this.aimAt = V(0, 1.2, 10); this.rollR = 0; this.rollL = 0;
    this.heatR = 0; this.heatL = 0; this.spinR = 0; this.spinL = 0;
  }
  _aimHand(side, w, roll) {
    const bone = this.rig.b('hand' + side);
    _a.setFromMatrixPosition(bone.matrixWorld);
    _b.copy(this.aimAt).sub(_a); if (_b.lengthSq() < 1e-6) return; _b.normalize();
    // gun "up": world up made square to the barrel, then rolled
    _c.set(0, 1, 0).addScaledVector(_b, -_b.y); if (_c.lengthSq() < 1e-5) _c.set(0, 0, -1); _c.normalize();
    if (roll) { _d.crossVectors(_b, _c); _c.multiplyScalar(Math.cos(roll)).addScaledVector(_d, Math.sin(roll)).normalize(); }
    _d.crossVectors(_c, _b);
    _m1.makeBasis(_b, _d, _c);
    _q1.setFromRotationMatrix(_m1.multiply(side === 'L' ? HAND_L_T : HAND_R_T));
    bone.parent.getWorldQuaternion(_q2);
    _q2.invert().multiply(_q1);
    if (w >= 0.999) bone.quaternion.copy(_q2); else bone.quaternion.slerp(_q2, w);
    bone.updateMatrixWorld(true);
  }
  fix(dt) {
    if (this.aimR > 0.001) this._aimHand('R', Math.min(1, this.aimR), this.rollR);
    if (this.aimL > 0.001) this._aimHand('L', Math.min(1, this.aimL), this.rollL);
    this.heatR = Math.max(0, this.heatR - dt * 7); this.heatL = Math.max(0, this.heatL - dt * 7);
    this.gunR.set.uniforms.uHeat.value = this.heatR; this.gunL.set.uniforms.uHeat.value = this.heatL;
    this.gunR.setSpin(this.spinR); this.gunL.setSpin(this.spinL);
    this.fixBits(dt);
  }
  // gun-bits: at home they hang in two pairs behind her shoulders; a bit that has been sent out (free) flies to its target
  fixBits(dt) {
    const hg = this.h.group, y = hg.rotation.y, s = this.scale, c = Math.cos(y), sn = Math.sin(y);
    this.bitT += dt;
    _a.setFromMatrixPosition(this.rig.b('chest').matrixWorld);
    for (const b of this.bits) {
      if (!b.free) {
        const sx = b.i < 2 ? -1 : 1, j = b.i % 2, a = this.bitSpin + b.i * Math.PI / 2;
        let ox = sx * (.52 + .23 * j + .053*Math.sin(this.bitT*1.67+b.i*1.7)), oy = .47 - .59*j + Math.sin(this.bitT * 2.1 + b.i * 1.7) * 0.05, oz = -0.42 - 0.12 * j;
        if (this.bitSpin) { ox = Math.sin(a) * 1.25; oz = Math.cos(a) * 1.25; oy = 0.55 + 0.25 * Math.sin(a * 2); }   // signature: they wheel round her
        b.tgt.set(_a.x + (c * ox + sn * oz) * s, _a.y + oy * s, _a.z + (-sn * ox + c * oz) * s);
        b.aim.set(b.tgt.x + sn * 6, b.tgt.y - 0.3, b.tgt.z + c * 6);
      }
      if (!b.on || dt <= 0) { b.pos.copy(b.tgt); b.on = true; } else b.pos.lerp(b.tgt, Math.min(1, dt * (b.free ? 6 : 11)));
      b.mesh.position.copy(b.pos); b.mesh.scale.setScalar(s); b.mesh.lookAt(b.aim);
      b.mesh.rotateZ((b.i<2?-1:1)*(.38+.08*Math.sin(this.bitT*2+b.i)));
    }
    this.bits[0].km.set.uniforms.uHeat.value = Math.max(0, (this.bitHeat || 0)); this.bitHeat = Math.max(0, (this.bitHeat || 0) - dt * 5);
  }
  bitMuzzle(i, out) { const b = this.bits[i]; return out.copy(b.aim).sub(b.pos).normalize().multiplyScalar(0.27 * this.scale).add(b.pos); }
  gun(i) { return i ? this.gunL : this.gunR; }
  kick(i) { if (i) this.heatL = 1; else this.heatR = 1; }
}

// ---------------------------------------------------------------- ホオズキ
export class HozukiModel extends GirlModel {
  constructor(scene, opt = {}) {
    super(scene, PAL_HOZUKI, { hair:'silk',outfit:'frame',bust:.62,hip:.56,waist:.48,ears:false },1.05,opt);
    const h=this.h;
    buildOniAttire(this);
    h.gripLocal = [0, KANABO.grip2, 0];
    this.anim = new FootedAnimator(h, hozukiClips());
    this.anim.sway = 0.5;
    this.heat = 0;
  }
  setHeat(v) { this.heat = v; this.club.setHeat(v); this.horns.setHeat(v); this.drums.setHeat(v); }
  // the left fist closes round the shaft: its grip axis is laid along the club and the arm is solved again to that wrist
  fix(dt) {
    this.drumT += dt; this.drums.tick(dt);
    this.floatTo(this.drumG, [0, 0.3 + Math.sin(this.drumT * 1.3) * 0.03, -0.46], dt, 9);
    this.drumG.position.y += this.lift * 0.0;
    const w = Math.min(1, Math.max(0, this.pv('lg', 0)));
    if (w < 0.02) return;
    const rig = this.rig, mw = this.club.mesh.matrixWorld, hand = rig.b('handL'), s = this.scale;
    _a.set(0, 1, 0).transformDirection(mw);                       // shaft axis
    _b.set(0, KANABO.grip2, 0).applyMatrix4(mw);                  // where the second hand holds it
    _c.setFromMatrixPosition(hand.matrixWorld);                   // wrist as the clip left it
    _d.copy(_c).sub(rig.limbs.armL.elbow).normalize();            // forearm
    _d.addScaledVector(_a, -_d.dot(_a));
    if (_d.lengthSq() < 0.01) { _d.set(0, 0, 1).addScaledVector(_a, -_a.z); if (_d.lengthSq() < 0.01) _d.set(1, 0, 0).addScaledVector(_a, -_a.x); }
    _d.normalize();                                               // knuckles: square to the shaft, as near the forearm as can be
    _e.crossVectors(_a, _d);                                      // back of the hand
    _m1.makeBasis(_d, _e, _a);
    _q1.setFromRotationMatrix(_m1.multiply(HAND_L_T));
    _b.addScaledVector(_d, -GRIP[0] * s).addScaledVector(_e, -GRIP[1] * s);   // wrist that puts the fist on the shaft
    hand.getWorldQuaternion(_q2);
    if (w < 0.999) { _b.lerpVectors(_c, _b, w); _q1.copy(_q2.slerp(_q1, w)); }
    rig.b('chest').getWorldQuaternion(_q3);
    _c.set(this.pv('lp', 0), this.pv('lp', 1), this.pv('lp', 2)).applyQuaternion(_q3);
    rig.solveLimb('armL', _b, _c, _q1);
    this.h.group.updateMatrixWorld(true);
  }
  // world segment of the club's head (for trails, glints and hit points)
  clubWorld(outBase, outTip) { const mw = this.club.mesh.matrixWorld; outBase.copy(this.club.base).applyMatrix4(mw); outTip.copy(this.club.tip).applyMatrix4(mw); }
}

// ---------------------------------------------------------------- ミカゲ: regalia worn over the shared model
// A crescent halo with six blade-wings floats behind her; lamellar shoulder guards; a crescent crest; her sword drawn out
// to an odachi. form: 0 = the emperor's saint (silver, crimson), 1 = the eclipse (black iron, the wings close into a wheel).
export class MikageRegalia {
  constructor(h, scene) {
    this.h = h; this.scene = scene; this.form = 0; this.formT = 0; this.t = 0; this.sets = [];
    const add = (km) => { if (this.sets.indexOf(km.set) < 0) { this.sets.push(km.set); h.sets.push(km.set); } return km; };
    h.sword.group.scale.set(1.1, 1.34, 1.1);
    const sL = add(buildSode(1, SODE_MIKAGE)), sR = add(buildSode(-1, SODE_MIKAGE));
    bindGroup(h.rig, 'uarmL').add(sL.mesh); bindGroup(h.rig, 'uarmR').add(sR.mesh);
    this.crest = add(buildCrest()); h._headLocalGroup().add(this.crest.mesh);
    this.g = new THREE.Group(); scene.add(this.g);
    this.halo = add(buildHalo()); this.g.add(this.halo.mesh);
    this.blades = [];
    for (let i = 0; i < 6; i++) { const km = add(buildWingBlade(i ? this.blades[0].km : null)); this.g.add(km.mesh); this.blades.push({ km, mesh: km.mesh, out: 1.2 + (i % 3) * 0.45 }); }   // they unfold one after another when she appears
    this.on = false; this.spin = 0;
  }
  setForm(f) { this.formT = f; }
  setVisible(v) { this.g.visible = v; }
  update(dt, yaw) {
    const h = this.h, g = this.g;
    this.t += dt; this.form += (this.formT - this.form) * Math.min(1, dt * 1.6);
    const f = this.form, c = Math.cos(yaw), sn = Math.sin(yaw);
    _a.setFromMatrixPosition(h.rig.b('chest').matrixWorld);
    const oy = 0.46 + Math.sin(this.t * 1.1) * 0.025, oz = -0.4;
    _b.set(_a.x + sn * oz, _a.y + oy, _a.z + c * oz);
    if (!this.on || dt <= 0) { g.position.copy(_b); g.rotation.y = yaw; this.on = true; }
    else { g.position.lerp(_b, Math.min(1, dt * 10)); let d = yaw - g.rotation.y; d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; g.rotation.y += d * Math.min(1, dt * 9); }
    this.spin += dt * (0.25 + f * 1.5);
    this.halo.mesh.rotation.z = f * Math.PI + Math.sin(this.t * 0.6) * 0.03 * (1 - f);   // the eclipse turns the crescent over
    this.halo.setHeat(f); this.crest.setHeat(f); this.blades[0].km.set.uniforms.uHeat.value = f;
    for (let i = 0; i < 6; i++) {
      const b = this.blades[i], side = i < 3 ? -1 : 1, j = i % 3;
      // wings: three blades to each side, fanned; wheel: six spokes turning round the halo
      const aw = side * (1.05 + j * 0.42 + Math.sin(this.t * 1.4 + j) * 0.04), rw = 0.2 + j * 0.05;
      const ar = this.spin + i * Math.PI / 3, rr = 0.42;
      const a = aw + (ar - aw) * f, r = rw + (rr - rw) * f;
      b.mesh.position.set(Math.sin(a) * r, Math.cos(a) * r - 0.08 * (1 - f), -0.02 - j * 0.012);
      b.mesh.rotation.z = -a;
      const k = Math.max(0, Math.min(1, 1 - b.out)); b.mesh.scale.set(k, k, k); b.mesh.visible = k > 0.02;
      b.out = Math.max(0, b.out - dt * 0.55);
    }
  }
  // a wing blade leaves (it comes back by itself): returns where it was, in the world
  launch(i, out) { const b = this.blades[i % 6]; b.mesh.getWorldPosition(out); b.out = 1; return out; }
  dispose() { this.scene.remove(this.g); for (const s of this.sets) disposeSet(s); }
}
