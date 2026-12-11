// Pose clips of the two retainers, in the format of clips_heroine.js (angles in degrees, feet in root space, metres).
// Hibana: gun-kata, slides, flips. Hozuki: big wind-ups, weight, follow-through.
import { compileClip, BASE_POSE } from './anim.js';
import { heroineClips, HEROINE_CLIP_DEFS } from './clips_heroine.js';

const DEG = Math.PI / 180;

// ---- authoring in character space ---------------------------------------------------------------------------------
// The animator wants hand targets, elbow poles and weapon directions in CHEST space. A pose is far easier to design when
// every end effector lives in the same space as the feet (root space: origin on the ground between the feet, +Z towards
// the opponent, +X her left), so keys may give  RH / LH (hands),  RP / LP (elbow poles),  RB / RE (weapon axis / edge)
// in root space; they are converted with the key's own torso pose when the clip is compiled. A base pose may hold them
// too: the hand then stays where it is in space while the body moves under it (steady guns over a bobbing step).
const UP = { RH: 'rh', LH: 'lh', RP: 'rp', LP: 'lp', RB: 'rb', RE: 're' };
function chestFrame(hip, hipR, spine, chest) {
  const e = new THREE.Euler(), m = new THREE.Matrix4(), t = new THREE.Matrix4();
  const R = (a) => t.makeRotationFromEuler(e.set(a[0] * DEG, a[1] * DEG, a[2] * DEG, 'YXZ'));
  m.makeTranslation(hip[0], 0.96 + hip[1], hip[2]);
  m.multiply(R(hipR)); m.multiply(t.makeTranslation(0, 0.1, 0)); m.multiply(R(spine)); m.multiply(t.makeTranslation(0, 0.14, -0.005)); m.multiply(R(chest));
  return m;
}
function prep(def) {
  const base = def.base || {};
  const keys = def.keys.map((k) => {
    const o = {};
    for (const c in k) if (!(c in UP)) o[c] = k[c];
    const eff = (c) => k[c] || base[c] || BASE_POSE[c];
    let mi = null, q = null;
    for (const U in UP) {
      const lc = UP[U], src = k[U] || (k[lc] ? null : base[U]);
      if (!src) continue;
      if (!mi) { mi = chestFrame(eff('hip'), eff('hipR'), eff('spine'), eff('chest')).invert(); q = new THREE.Quaternion().setFromRotationMatrix(mi); }
      const v = new THREE.Vector3(src[0], src[1], src[2]);
      if (U === 'RH' || U === 'LH') v.applyMatrix4(mi); else v.applyQuaternion(q);
      o[lc] = [v.x, v.y, v.z];
    }
    return o;
  });
  const b = {};
  for (const c in base) if (!(c in UP)) b[c] = base[c];
  return Object.assign({}, def, { base: b, keys });
}
// left-right mirror of an authored clip (the right-hand weapon channels do not mirror: pass what the right hand does in `extra`)
const SWAP = { RH: 'LH', LH: 'RH', RP: 'LP', LP: 'RP', rf: 'lf', lf: 'rf', rfr: 'lfr', lfr: 'rfr', rk: 'lk', lk: 'rk' };
const NEGX = { RH: 1, LH: 1, RP: 1, LP: 1, rf: 1, lf: 1, rk: 1, lk: 1, hip: 1, root: 1 };
const NEGYZ = { hipR: 1, spine: 1, chest: 1, neck: 1, head: 1, rfr: 1, lfr: 1 };
function mirrorPose(p, extra) {
  const o = {};
  for (const c in p) {
    const v = p[c];
    if (c === 't' || c === 'ease') { o[c] = v; continue; }
    if (c === 'RB' || c === 'RE' || c === 'lhr' || c === 'lg' || c === 'clavR' || c === 'clavL') continue;
    o[SWAP[c] || c] = NEGX[c] ? [-v[0], v[1], v[2]] : NEGYZ[c] ? [v[0], -v[1], -v[2]] : v;
  }
  return Object.assign(o, extra || {});
}
function mirror(def, extra) { return Object.assign({}, def, { base: mirrorPose(def.base || {}, extra), keys: def.keys.map((k) => mirrorPose(k)) }); }
const P = (...a) => Object.assign({}, ...a);

// =====================================================================================================================
// ヒバナ — twin pistols. Right gun: RB = its top, RE = its barrel (no RE: the barrel follows the forearm). Left gun: the
// barrel always follows the forearm. While she fires, the model turns both guns onto the target by itself.
const GUN_UP = { RB: [0.2, 0.05, -0.97], RE: [0.05, 1, 0.1] };
const HB = {
  hip: [0, -0.07, 0], hipR: [4, -18, 0], spine: [2, 6, 0], chest: [0, 8, 0], neck: [0, 3, 0], head: [-2, 5, 0],
  RH: [-0.25, 1.46, 0.1], RB: GUN_UP.RB, RE: GUN_UP.RE, RP: [-0.5, -0.85, -0.15],
  LH: [0.12, 1.33, 0.43], LP: [0.5, -0.85, -0.05],
  lf: [0.12, 0.115, 0.2], lfr: [0, 10, 0], lk: [0.25, 0, 1],
  rf: [-0.16, 0.115, -0.16], rfr: [8, -34, 0], rk: [-0.65, 0, 0.75],
};
// squared to the target, both guns out: the base of every strafing step
const HB_ST = {
  hip: [0, -0.09, 0], hipR: [6, 0, 0], spine: [2, 0, 0], chest: [2, 0, 0], neck: [-2, 0, 0], head: [-4, 0, 0],
  RH: [-0.14, 1.32, 0.45], RB: [0, 1, 0], RP: [-0.6, -0.8, 0], LH: [0.14, 1.3, 0.45], LP: [0.6, -0.8, 0],
  lf: [0.14, 0.115, 0.03], lfr: [0, 14, 0], lk: [0.3, 0, 1], rf: [-0.14, 0.115, -0.03], rfr: [0, -14, 0], rk: [-0.3, 0, 1],
};
const HB_SHOOT_R = {   // right gun out along the line, left gun raised: the body is a blade towards the target
  hip: [0, -0.11, 0.02], hipR: [4, 32, 0], spine: [2, 0, 0], chest: [2, -4, 0], neck: [0, -8, 0], head: [-3, -16, 4],
  RH: [-0.06, 1.31, 0.53], RB: [0, 1, 0], RE: [0, 0, 1], RP: [-0.7, -0.7, 0], LH: [0.25, 1.45, -0.02], LP: [0.5, -0.85, -0.2],
  rf: [-0.12, 0.115, 0.24], rfr: [0, -8, 0], rk: [-0.2, 0, 1], lf: [0.18, 0.115, -0.2], lfr: [8, 40, 0], lk: [0.75, 0, 0.65],
};
const HB_X = {         // both guns crossed at the wrists, low and wide
  hip: [0, -0.22, 0.02], hipR: [10, 0, 0], spine: [4, 0, 0], chest: [6, 0, 0], neck: [-6, 0, 0], head: [-10, 0, 0],
  RH: [0.07, 1.19, 0.45], RB: [0, 1, 0], RP: [-0.85, -0.5, 0], LH: [-0.07, 1.25, 0.41], LP: [0.85, -0.5, 0],
  lf: [0.29, 0.115, 0.08], lfr: [0, 20, 0], lk: [0.5, 0, 1], rf: [-0.29, 0.115, -0.04], rfr: [0, -24, 0], rk: [-0.5, 0, 1],
};
const HB_FANW = {      // arms flung wide and back like wings
  hip: [0, -0.12, -0.07], hipR: [-6, 0, 0], spine: [-4, 0, 0], chest: [-8, 0, 0], neck: [6, 0, 0], head: [8, 0, 0],
  RH: [-0.58, 1.2, -0.2], RB: [0, 1, 0], RP: [-0.3, -0.5, -0.8], LH: [0.58, 1.2, -0.2], LP: [0.3, -0.5, -0.8],
  lf: [0.15, 0.115, 0.12], lfr: [0, 14, 0], lk: [0.3, 0, 1], rf: [-0.16, 0.13, -0.27], rfr: [16, -24, 0], rk: [-0.5, 0, 0.9],
};
const HB_SLIDE = {     // feet-first slide: right leg out, left leg folded under it, left hand skimming the ground
  hip: [0, -0.66, 0], hipR: [-30, -12, -6], spine: [-8, 4, 0], chest: [-10, 6, 0], neck: [18, 0, 0], head: [22, 2, 0],
  RH: [-0.17, 0.66, 0.12], RB: [0, 1, 0], RP: [-0.8, -0.4, 0.2], LH: [0.3, 0.14, -0.42], LP: [0.8, 0.3, -0.4],
  rf: [-0.1, 0.14, 0.76], rfr: [-25, 0, 0], rk: [-0.1, 1, 0.2], lf: [-0.04, 0.085, 0.3], lfr: [20, -70, 0], lk: [1, -0.1, 0.35],
};
const HB_KNEEL_AIM = { // up on the left knee, right gun thrust at point-blank, left hand under the wrist
  hip: [0, -0.44, 0.04], hipR: [6, 24, 0], spine: [2, 0, 0], chest: [4, -4, 0], neck: [0, -8, 0], head: [-4, -12, 5],
  RH: [-0.05, 1.0, 0.56], RB: [0, 1, 0], RE: [0, 0, 1], RP: [-0.7, -0.7, 0], LH: [0.0, 0.93, 0.47], LP: [0.6, -0.8, 0],
  rf: [-0.14, 0.115, 0.36], rfr: [0, -6, 0], rk: [-0.2, 0.3, 1], lf: [0.13, 0.09, -0.4], lfr: [72, 0, 0], lk: [0.15, -0.6, 1],
};
const HB_LOB = {       // both muzzles to the sky, leaning back from the recoil
  hip: [0, -0.1, -0.03], hipR: [-8, 0, 0], spine: [-4, 0, 0], chest: [-8, 0, 0], neck: [-6, 0, 0], head: [-10, 0, 0],
  RH: [-0.2, 1.62, 0.26], RB: [0, 0.6, -0.8], RP: [-0.8, -0.5, 0], LH: [0.2, 1.62, 0.26], LP: [0.8, -0.5, 0],
  lf: [0.2, 0.115, 0.1], lfr: [0, 16, 0], lk: [0.3, 0, 1], rf: [-0.2, 0.115, -0.1], rfr: [0, -20, 0], rk: [-0.4, 0, 1],
};
const HB_STAR = {      // cartwheel: arms and legs a straight X (the whole body is rolled by the game)
  hip: [0, 0, 0], hipR: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0],
  RH: [-0.42, 1.82, 0], RB: [0, 0, -1], RP: [-0.3, 0, -1], LH: [0.42, 1.82, 0], LP: [0.3, 0, -1],
  lf: [0.6, 0.4, 0], lfr: [30, 0, 50], lk: [0.3, 0, 1], rf: [-0.6, 0.4, 0], rfr: [30, 0, -50], rk: [-0.3, 0, 1],
};
const HB_LAND = {      // landing: down on the balls of both feet with her knees together, both guns flung out behind her like wings
  hip: [0, -0.47, -0.03], hipR: [26, 0, 0], spine: [10, 0, 0], chest: [8, 0, 0], neck: [-14, 0, 0], head: [-24, 0, 0],
  RH: [-0.5, 0.8, -0.22], RB: [-0.5, -0.3, -0.8], RP: [-0.7, 0.5, -0.5], LH: [0.5, 0.8, -0.22], LP: [0.7, 0.5, -0.5],
  rf: [-0.085, 0.16, 0.03], rfr: [34, -4, 0], rk: [0.08, 0.2, 1], lf: [0.085, 0.16, -0.01], lfr: [34, 4, 0], lk: [-0.08, 0.2, 1],
};
const HB_EASY = {      // off guard: weight on one hip, left fist on it, right gun idling by the shoulder
  hip: [-0.035, -0.015, 0], hipR: [0, -8, -5], spine: [0, 3, 3], chest: [-4, 6, 4], neck: [0, 2, -2], head: [4, 6, -6],
  RH: [-0.3, 1.46, 0.16], RB: [0, 0, -1], RE: [-0.1, 1, 0], RP: [-0.4, -0.9, -0.2], LH: [0.27, 1.0, 0.0], LP: [0.9, 0.05, -0.45],
  // (a13: the legs close together — she stands on the right one, the left set down just in front of it on the ball of
  //  the foot, its knee turned in. Until a12 the left foot stood out to the side with the knee turned out.)
  rf: [-0.075, 0.115, -0.02], rfr: [0, -8, 0], rk: [-0.1, 0, 1], lf: [0.03, 0.135, 0.09], lfr: [16, 4, 0], lk: [-0.08, 0, 1],
};
const HB_EASY_WIDE = P(HB_EASY, {   // the stance HB_EASY had until a12: only the reload in the fight still stands on it
  lf: [0.15, 0.115, 0.08], lfr: [0, 26, 0], lk: [0.45, 0, 1], rf: [-0.09, 0.115, -0.03], rfr: [0, -10, 0], rk: [-0.15, 0, 1],
});
const HB_DOWN = {      // poise broken: sat down hard between her heels, propped on both fists
  hip: [0, -0.76, -0.05], hipR: [10, 0, 0], spine: [10, 0, 0], chest: [12, 0, 0], neck: [10, 0, 6], head: [14, 0, 10],
  RH: [-0.18, 0.12, 0.3], RB: [0.3, 0.2, 0.93], RP: [-0.9, 0.2, -0.3], LH: [0.18, 0.12, 0.3], LP: [0.9, 0.2, -0.3],
  lf: [0.36, 0.07, -0.06], lfr: [78, 40, 0], lk: [0.35, -0.3, 1], rf: [-0.36, 0.07, -0.06], rfr: [78, -40, 0], rk: [-0.35, -0.3, 1],
};
const HB_KNEEL = {     // beaten: down on the right knee, right gun on the ground, left forearm on the raised knee
  hip: [0.02, -0.44, 0], hipR: [10, 16, 0], spine: [8, 0, 0], chest: [10, -4, 0], neck: [8, 0, 0], head: [14, -4, 0],
  RH: [-0.3, 0.16, 0.2], RB: [0.2, 0.3, 0.93], RP: [-0.9, 0.2, -0.3], LH: [0.14, 0.72, 0.42], LP: [0.9, -0.2, 0.1],
  lf: [0.15, 0.115, 0.34], lfr: [0, 8, 0], lk: [0.25, 0.3, 1], rf: [-0.14, 0.09, -0.38], rfr: [72, 0, 0], rk: [-0.15, -0.6, 1],
};

const RUN = HEROINE_CLIP_DEFS.run;
const hbDefs = {
  hbReady: { dur: 0.84, loop: true, base: HB, keys: [{ t: 0 }, { t: 0.42, hip: [0.01, -0.105, 0], chest: [1, 9, 0], RH: [-0.25, 1.44, 0.1], LH: [0.12, 1.315, 0.43], rfr: [14, -34, 0] }] },
  hbEasy: { dur: 3.2, loop: true, base: HB_EASY, keys: [{ t: 0 }, { t: 1.6, hip: [-0.04, -0.022, 0], chest: [-3, 6, 5], head: [5, 8, -7], RH: [-0.3, 1.45, 0.165] }] },
  // side-skip to her LEFT (hbStrafeR is its mirror): the leading foot reaches, the trailing foot closes with a hop
  hbStrafeL: {
    dur: 0.52, loop: true, base: HB_ST, keys: [
      { t: 0, ease: 'lin', hip: [0.05, -0.13, 0], hipR: [6, 0, -5], lf: [0.4, 0.12, 0.04], lfr: [-4, 18, 0], rf: [-0.1, 0.2, -0.04], rfr: [22, -6, 0] },
      { t: 0.13, ease: 'lin', hip: [0.0, -0.08, 0], hipR: [6, 0, -3], lf: [0.22, 0.115, 0.04], lfr: [0, 18, 0], rf: [0.02, 0.17, -0.07], rfr: [8, -6, 0] },
      { t: 0.26, ease: 'lin', hip: [-0.02, -0.04, 0], hipR: [6, 0, -6], lf: [0.14, 0.21, 0.05], lfr: [20, 18, 0], rf: [-0.02, 0.115, -0.08], rfr: [0, -6, 0] },
      { t: 0.39, ease: 'lin', hip: [0.02, -0.07, 0], hipR: [6, 0, -7], lf: [0.36, 0.25, 0.05], lfr: [6, 18, 0], rf: [-0.2, 0.125, -0.08], rfr: [16, -6, 0] },
    ],
  },
  hbRun: {
    dur: RUN.dur, loop: true, base: P(RUN.base, { rb: [0, 0.75, -0.66], rp: [-0.6, -0.3, -0.6], hipR: [20, 0, 0] }),
    keys: RUN.keys.map((k, i) => { const o = RUN.keys[(i + 2) % 4]; const r = P(k, { rh: [-o.lh[0], o.lh[1], o.lh[2]] }); if (o.lp) r.rp = [-o.lp[0], o.lp[1], o.lp[2]]; return r; }),
  },
  // --- firing stances
  hbShootR: { dur: 0.7, loop: true, base: HB, keys: [P(HB_SHOOT_R, { t: 0 }), P(HB_SHOOT_R, { t: 0.35, hip: [0, -0.125, 0.02] })] },
  hbShootX: { dur: 0.7, loop: true, base: HB, keys: [P(HB_X, { t: 0 }), P(HB_X, { t: 0.35, hip: [0, -0.235, 0.02] })] },
  hbFanWind: { dur: 0.4, base: HB, keys: [{ t: 0 }, P(HB_FANW, { t: 0.22, ease: 'out' }), P(HB_FANW, { t: 0.4, hip: [0, -0.14, -0.09], chest: [-10, 0, 0] })] },
  hbFan: {   // the arms sweep in from the wings and cross: shots leave all the way round the arc
    dur: 0.7, base: HB, keys: [
      P(HB_FANW, { t: 0 }),
      P(HB_FANW, { t: 0.14, ease: 'in', hip: [0, -0.16, -0.02], hipR: [2, 0, 0], spine: [0, 0, 0], chest: [-2, 0, 0], neck: [0, 0, 0], head: [-2, 0, 0], RH: [-0.5, 1.27, 0.26], LH: [0.5, 1.27, 0.26], RP: [-0.7, -0.6, -0.3], LP: [0.7, -0.6, -0.3], rf: [-0.24, 0.115, -0.1], rfr: [4, -24, 0] }),
      P(HB_X, { t: 0.3, ease: 'lin', hip: [0, -0.2, 0.02], RH: [-0.24, 1.24, 0.5], LH: [0.24, 1.26, 0.5] }),
      P(HB_X, { t: 0.42, ease: 'out' }),
      P(HB_X, { t: 0.7, hip: [0, -0.235, 0.02] }),
    ],
  },
  hbLob: { dur: 0.6, loop: true, base: HB, keys: [P(HB_LOB, { t: 0 }), P(HB_LOB, { t: 0.3, hip: [0, -0.115, -0.03] })] },
  // --- slide and its two finishers
  hbSlide: { dur: 0.4, loop: true, base: HB, keys: [P(HB_SLIDE, { t: 0 }), P(HB_SLIDE, { t: 0.2, hip: [0, -0.655, 0], RH: [-0.17, 0.67, 0.12] })] },
  hbWhip: {   // out of the slide: a rising blow with the butt of the right pistol, low right to high left
    dur: 0.66, base: HB, keys: [
      P(HB_SLIDE, { t: 0 }),
      { t: 0.12, ease: 'out', hip: [0, -0.44, 0.06], hipR: [16, -34, 0], spine: [6, -8, 0], chest: [8, -16, 0], neck: [-6, 20, 0], head: [-12, 30, 0], RH: [-0.36, 0.6, -0.14], RB: [0.3, -0.3, -0.9], RE: [0.1, 0.9, -0.4], RP: [-0.6, 0.3, -0.8], LH: [0.22, 0.95, 0.3], LP: [0.7, -0.6, 0], lf: [0.16, 0.115, 0.28], lfr: [0, 8, 0], lk: [0.3, 0, 1], rf: [-0.2, 0.115, -0.2], rfr: [12, -40, 0], rk: [-0.8, 0, 0.6] },
      { t: 0.22, ease: 'in', hip: [0, -0.24, 0.12], hipR: [8, 4, 0], spine: [2, 2, 0], chest: [2, 8, 0], neck: [-2, -4, 0], head: [-6, -6, 0], RH: [-0.1, 1.12, 0.52], RB: [0.5, 0.2, -0.85], RE: [0.2, 0.8, 0.55], RP: [-0.8, -0.4, -0.3], LH: [0.3, 0.98, 0.0], LP: [0.7, -0.5, -0.4], lf: [0.15, 0.115, 0.3], lfr: [0, 8, 0], lk: [0.3, 0, 1], rf: [-0.18, 0.13, -0.12], rfr: [20, -30, 0], rk: [-0.6, 0, 0.8] },
      { t: 0.3, ease: 'out', root: [0, 0.14, 0], hip: [0, -0.03, 0.14], hipR: [-4, 32, 0], spine: [-4, 6, 0], chest: [-8, 14, 0], neck: [0, -16, 0], head: [4, -36, 0], RH: [0.14, 1.8, 0.28], RB: [0.7, 0.1, -0.7], RE: [0.5, 0.8, 0.35], RP: [-0.9, -0.2, 0.3], LH: [0.34, 0.98, -0.3], LP: [0.6, -0.3, -0.7], lf: [0.12, 0.14, 0.22], lfr: [24, 8, 0], lk: [0.3, 0, 1], rf: [-0.15, 0.2, -0.02], rfr: [34, -12, 0], rk: [-0.4, 0, 1] },
      { t: 0.46, ease: 'out', root: [0, 0, 0], hip: [0, -0.1, 0.14], hipR: [-2, 34, 0], spine: [-2, 6, 0], chest: [-6, 14, 0], neck: [0, -16, 0], head: [2, -36, 0], RH: [0.16, 1.74, 0.24], RB: [0.7, 0.1, -0.7], RE: [0.5, 0.8, 0.35], RP: [-0.9, -0.2, 0.3], LH: [0.34, 0.96, -0.3], LP: [0.6, -0.3, -0.7], lf: [0.12, 0.115, 0.22], lfr: [0, 8, 0], lk: [0.3, 0, 1], rf: [-0.15, 0.115, -0.04], rfr: [4, -12, 0], rk: [-0.4, 0, 1] },
      { t: 0.66, ease: 'io' },
    ],
  },
  hbPoint: { dur: 0.7, base: HB, keys: [P(HB_SLIDE, { t: 0 }), P(HB_KNEEL_AIM, { t: 0.15, ease: 'out' }), P(HB_KNEEL_AIM, { t: 0.7, hip: [0, -0.45, 0.04] })] },
  // --- acrobatics (the game turns the whole body: these are the shapes she makes inside the turn)
  hbFlip: {
    dur: 0.62, base: HB, keys: [
      { t: 0, hip: [0, -0.3, 0], hipR: [18, 0, 0], spine: [6, 0, 0], chest: [8, 0, 0], neck: [-6, 0, 0], head: [-10, 0, 0], RH: [-0.3, 0.85, -0.18], RB: [0, 1, 0], RP: [-0.6, 0, -0.8], LH: [0.3, 0.85, -0.18], LP: [0.6, 0, -0.8], lf: [0.13, 0.115, 0.04], lfr: [0, 8, 0], lk: [0.2, 0, 1], rf: [-0.13, 0.115, -0.04], rfr: [0, -8, 0], rk: [-0.2, 0, 1] },
      { t: 0.12, ease: 'out', hip: [0, 0.02, -0.04], hipR: [-14, 0, 0], spine: [-8, 0, 0], chest: [-14, 0, 0], neck: [-8, 0, 0], head: [-16, 0, 0], RH: [-0.16, 1.9, -0.22], RB: [0, 0, -1], RP: [-1, 0, 0.2], LH: [0.16, 1.9, -0.22], LP: [1, 0, 0.2], lf: [0.1, 0.1, -0.06], lfr: [48, 0, 0], lk: [0.2, 0, 1], rf: [-0.1, 0.1, -0.1], rfr: [48, 0, 0], rk: [-0.2, 0, 1] },
      { t: 0.3, ease: 'io', hip: [0, 0, 0], hipR: [34, 0, 0], spine: [18, 0, 0], chest: [20, 0, 0], neck: [10, 0, 0], head: [16, 0, 0], RH: [-0.2, 0.86, 0.42], RB: [0, 1, 0], RP: [-1, -0.3, 0], LH: [0.2, 0.86, 0.42], LP: [1, -0.3, 0], lf: [0.1, 0.56, 0.22], lfr: [30, 0, 0], lk: [0.15, 0.6, 1], rf: [-0.1, 0.56, 0.22], rfr: [30, 0, 0], rk: [-0.15, 0.6, 1] },
      { t: 0.48, ease: 'io', hip: [0, -0.04, 0], hipR: [10, 0, 0], spine: [2, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [-6, 0, 0], RH: [-0.52, 1.36, 0.1], RB: [0, 1, 0], RP: [-0.3, -0.9, -0.3], LH: [0.52, 1.36, 0.1], LP: [0.3, -0.9, -0.3], lf: [0.12, 0.17, 0.06], lfr: [24, 6, 0], lk: [0.2, 0, 1], rf: [-0.12, 0.2, -0.04], rfr: [28, -6, 0], rk: [-0.2, 0, 1] },
      { t: 0.62, ease: 'in', hip: [0, -0.34, 0.02], hipR: [20, -10, 0], spine: [6, 0, 0], chest: [8, 6, 0], neck: [-8, 0, 0], head: [-16, 4, 0], RH: [-0.36, 0.9, 0.3], RB: [0, 1, 0], RP: [-0.8, -0.5, -0.2], LH: [0.36, 0.9, 0.3], LP: [0.8, -0.5, -0.2], lf: [0.17, 0.115, 0.1], lfr: [0, 12, 0], lk: [0.3, 0, 1], rf: [-0.17, 0.115, -0.1], rfr: [6, -26, 0], rk: [-0.5, 0, 1] },
    ],
  },
  hbCartL: {
    dur: 0.56, base: HB, keys: [
      { t: 0, hip: [0.08, -0.12, 0], hipR: [0, 0, -10], spine: [0, 0, -6], chest: [0, 0, -8], neck: [0, 0, 0], head: [0, 20, 0], RH: [-0.3, 1.62, 0], RB: [0, 0, -1], RP: [-0.3, 0, -1], LH: [0.56, 1.3, 0], LP: [0.3, 0, -1], lf: [0.32, 0.115, 0], lfr: [0, 40, 0], lk: [0.6, 0, 0.8], rf: [-0.22, 0.14, 0], rfr: [10, -10, 0], rk: [-0.3, 0, 1] },
      P(HB_STAR, { t: 0.13, ease: 'out' }),
      P(HB_STAR, { t: 0.43, ease: 'lin' }),
      P(HB_ST, { t: 0.56, ease: 'in', hip: [-0.05, -0.2, 0], hipR: [10, 0, 6], lf: [0.2, 0.115, 0.03], rf: [-0.3, 0.115, -0.03] }),
    ],
  },
  hbLand: { dur: 0.6, base: HB, keys: [P(HB_LAND, { t: 0, hip: [0, -0.55, -0.03], chest: [14, 0, 0] }), P(HB_LAND, { t: 0.14, ease: 'out' }), P(HB_LAND, { t: 0.6 })] },
  // --- signature: both guns emptied into the sky while she spins on the spot (the game turns her)
  hbRainUp: {
    dur: 0.4, loop: true, base: HB, keys: [
      { t: 0, hip: [0, -0.02, 0], hipR: [-6, 0, 0], spine: [-6, 0, 0], chest: [-10, 0, 0], neck: [-10, 0, 0], head: [-22, 0, 0], RH: [-0.17, 1.9, 0.04], RB: [0, 0, -1], RE: [0, 1, 0], RP: [-1, 0, 0.3], LH: [0.17, 1.9, 0.04], LP: [1, 0, 0.3], lf: [0.07, 0.15, 0.03], lfr: [34, 8, 0], lk: [0.2, 0, 1], rf: [-0.07, 0.3, -0.12], rfr: [50, -8, 0], rk: [-0.3, 0, 1] },
      { t: 0.2, hip: [0, -0.035, 0], hipR: [-6, 0, 0], spine: [-6, 0, 0], chest: [-10, 0, 0], neck: [-10, 0, 0], head: [-22, 0, 0], RH: [-0.17, 1.88, 0.04], RB: [0, 0, -1], RE: [0, 1, 0], RP: [-1, 0, 0.3], LH: [0.17, 1.88, 0.04], LP: [1, 0, 0.3], lf: [0.07, 0.15, 0.03], lfr: [34, 8, 0], lk: [0.2, 0, 1], rf: [-0.07, 0.3, -0.12], rfr: [50, -8, 0], rk: [-0.3, 0, 1] },
    ],
  },
  // --- character beats
  hbTaunt: {   // spins the right pistol on her finger (the game turns the gun), then blows across the muzzle
    dur: 2.4, base: HB_EASY, keys: [
      { t: 0 },
      { t: 0.3, ease: 'out', RH: [-0.36, 1.5, 0.24], RE: [-0.1, 1, 0.1], chest: [-6, 2, 4], head: [2, -12, -6] },
      { t: 1.25, RH: [-0.36, 1.52, 0.24], RE: [-0.1, 1, 0.1], chest: [-6, 2, 4], head: [2, -12, -6] },
      { t: 1.45, ease: 'out', RH: [-0.03, 1.36, 0.25], RB: [0, 0, -1], RE: [0, 1, 0], RP: [-0.8, -0.6, 0], chest: [-2, 8, 2], neck: [4, 0, 0], head: [8, 4, -4] },
      { t: 1.95, RH: [-0.03, 1.365, 0.25], RB: [0, 0, -1], RE: [0, 1, 0], RP: [-0.8, -0.6, 0], chest: [-2, 8, 2], neck: [4, 0, 0], head: [8, 4, -4] },
      { t: 2.4, ease: 'io' },
    ],
  },
  hbSalute: {  // muzzle to the temple, two-finger style
    dur: 1.6, base: HB_EASY, keys: [
      { t: 0 },
      { t: 0.28, ease: 'out', RH: [-0.21, 1.6, 0.1], RB: [-0.5, 0.1, -0.85], RE: [0.45, 0.88, 0.1], RP: [-0.9, -0.3, -0.2], head: [2, 0, -10], chest: [-5, 4, 6] },
      { t: 1.1, RH: [-0.21, 1.605, 0.1], RB: [-0.5, 0.1, -0.85], RE: [0.45, 0.88, 0.1], RP: [-0.9, -0.3, -0.2], head: [2, 0, -10], chest: [-5, 4, 6] },
      { t: 1.6, ease: 'io' },
    ],
  },
  hbPose: {    // her card: leaning in to the lens over one straight leg, the other heel kicked up behind her; right gun down the lens, left gun up by her cheek
    // (a13. Until a12 she stood low and wide for it, the back knee turned out: bow-legged from the low camera of the scene.)
    dur: 1.2, loop: true, base: HB, keys: [
      { t: 0, hip: [-0.015, -0.035, -0.05], hipR: [14, 16, -3], spine: [6, 0, -2], chest: [4, -8, -3], neck: [-8, -6, 4], head: [-12, -8, 8], RH: [-0.12, 1.3, 0.6], RB: [0.5, 0.86, 0], RE: [0, 0, 1], RP: [-0.8, -0.5, 0.1], LH: [0.26, 1.46, 0.12], LP: [0.5, -0.85, -0.2], rf: [-0.045, 0.115, 0.08], rfr: [0, -6, 0], rk: [-0.04, 0, 1], lf: [0.05, 0.5, -0.4], lfr: [96, 6, 0], lk: [0.0, -0.2, 1] },
      { t: 0.6, hip: [-0.015, -0.05, -0.05], hipR: [14, 16, -3], spine: [6, 0, -2], chest: [5, -8, -3], neck: [-8, -6, 4], head: [-12, -8, 8], RH: [-0.12, 1.295, 0.6], RB: [0.5, 0.86, 0], RE: [0, 0, 1], RP: [-0.8, -0.5, 0.1], LH: [0.26, 1.45, 0.12], LP: [0.5, -0.85, -0.2], rf: [-0.045, 0.115, 0.08], rfr: [0, -6, 0], rk: [-0.04, 0, 1], lf: [0.05, 0.545, -0.39], lfr: [104, 6, 0], lk: [0.0, -0.2, 1] },
    ],
  },
  hbReload: {  // spent: she shakes the heat out of both guns
    dur: 1.6, base: HB_EASY_WIDE, keys: [
      { t: 0 },
      { t: 0.3, ease: 'out', hip: [0, -0.06, 0], hipR: [8, 0, 0], chest: [6, 0, 0], head: [10, -16, 0], RH: [-0.3, 1.2, 0.3], RB: [0.6, 0.6, -0.5], RE: [-0.5, 0.8, 0.3], LH: [0.3, 1.2, 0.3], LP: [0.7, -0.7, 0], lf: [0.15, 0.115, 0.04], rf: [-0.15, 0.115, -0.04] },
      { t: 0.5, hip: [0, -0.07, 0], hipR: [8, 0, 0], chest: [6, 0, 0], head: [10, -18, 0], RH: [-0.3, 1.12, 0.3], RB: [0.6, 0.6, -0.5], RE: [-0.5, 0.8, 0.3], LH: [0.3, 1.26, 0.3], LP: [0.7, -0.7, 0], lf: [0.15, 0.115, 0.04], rf: [-0.15, 0.115, -0.04] },
      { t: 0.7, hip: [0, -0.06, 0], hipR: [8, 0, 0], chest: [6, 0, 0], head: [10, 14, 0], RH: [-0.3, 1.26, 0.3], RB: [0.6, 0.6, -0.5], RE: [-0.5, 0.8, 0.3], LH: [0.3, 1.12, 0.3], LP: [0.7, -0.7, 0], lf: [0.15, 0.115, 0.04], rf: [-0.15, 0.115, -0.04] },
      { t: 0.9, hip: [0, -0.07, 0], hipR: [8, 0, 0], chest: [6, 0, 0], head: [10, 16, 0], RH: [-0.3, 1.12, 0.3], RB: [0.6, 0.6, -0.5], RE: [-0.5, 0.8, 0.3], LH: [0.3, 1.26, 0.3], LP: [0.7, -0.7, 0], lf: [0.15, 0.115, 0.04], rf: [-0.15, 0.115, -0.04] },
      { t: 1.15, hip: [0, -0.06, 0], hipR: [8, 0, 0], chest: [6, 0, 0], head: [8, 0, 0], RH: [-0.3, 1.2, 0.3], RB: [0.6, 0.6, -0.5], RE: [-0.5, 0.8, 0.3], LH: [0.3, 1.2, 0.3], LP: [0.7, -0.7, 0], lf: [0.15, 0.115, 0.04], rf: [-0.15, 0.115, -0.04] },
      { t: 1.6, ease: 'io' },
    ],
  },
  hbHit: {
    dur: 0.42, base: HB, keys: [
      { t: 0 },
      { t: 0.07, ease: 'out', hip: [0, -0.08, -0.1], hipR: [-10, -12, 0], spine: [-8, 0, 0], chest: [-14, 4, 6], neck: [8, 0, 0], head: [16, 12, 0], RH: [-0.4, 1.3, 0.0], LH: [0.36, 1.2, 0.2] },
      { t: 0.42, ease: 'io' },
    ],
  },
  hbDown: { dur: 1.3, loop: true, base: HB, keys: [P(HB_DOWN, { t: 0 }), P(HB_DOWN, { t: 0.65, chest: [14, 0, 0], neck: [10, 0, -6], head: [16, 0, -10] })] },
  hbKneel: {
    dur: 1.1, base: HB, keys: [
      { t: 0 },
      { t: 0.3, ease: 'out', hip: [0, -0.12, -0.08], hipR: [-8, -6, 0], spine: [-6, 0, 0], chest: [-10, 0, 4], neck: [6, 0, 0], head: [14, 6, 0], RH: [-0.4, 1.2, 0.0], RB: [0.3, 0.6, 0.74], RE: [0, -0.5, 0.86], LH: [0.36, 1.15, 0.15] },
      P(HB_KNEEL, { t: 0.8, ease: 'in' }),
      P(HB_KNEEL, { t: 1.1, hip: [0.02, -0.455, 0], head: [18, -4, 0] }),
    ],
  },
  hbKneelIdle: { dur: 1.6, loop: true, base: HB, keys: [P(HB_KNEEL, { t: 0, hip: [0.02, -0.455, 0], head: [18, -4, 0] }), P(HB_KNEEL, { t: 0.8, hip: [0.02, -0.44, 0], chest: [8, -4, 0], head: [16, -4, 0] })] },
  hbSulk: {    // still on her knee, she turns her face away
    dur: 2.0, loop: true, base: HB, keys: [
      P(HB_KNEEL, { t: 0, hip: [0.02, -0.43, 0], spine: [2, 0, 0], chest: [0, -14, 0], neck: [-4, -24, 0], head: [-8, -38, 6], LH: [0.14, 0.74, 0.42] }),
      P(HB_KNEEL, { t: 1.0, hip: [0.02, -0.44, 0], spine: [2, 0, 0], chest: [1, -14, 0], neck: [-4, -24, 0], head: [-8, -40, 6], LH: [0.14, 0.735, 0.42] }),
    ],
  },
};
hbDefs.hbStrafeR = mirror(hbDefs.hbStrafeL, { RB: [0, 1, 0] });
hbDefs.hbShootL = mirror(hbDefs.hbShootR, GUN_UP);
hbDefs.hbCartR = mirror(hbDefs.hbCartL, { RB: [0, 0, -1] });

// =====================================================================================================================
// ホオズキ — the kanabo follows RB like the katana does; lg = 1 puts her left fist on the shaft below the right.
const TWO = { lg: [1, 0, 0] }, ONE = { lg: [0, 0, 0] };
const HZ = {           // at ease: club on the right shoulder, left fist on her hip, weight on one leg
  hip: [0.03, -0.02, 0], hipR: [0, 10, 4], spine: [-2, -3, -3], chest: [-6, -5, -2], neck: [0, -2, 0], head: [-2, -2, 2],
  RH: [-0.21, 1.3, 0.2], RB: [-0.12, 0.44, -0.89], RP: [-0.5, -0.8, -0.2],
  LH: [0.27, 1.0, 0.0], LP: [0.9, 0.05, -0.45],
  lf: [0.16, 0.115, 0.07], lfr: [0, 24, 0], lk: [0.45, 0, 1],
  rf: [-0.13, 0.115, -0.04], rfr: [0, -16, 0], rk: [-0.3, 0, 1],
};
const HZ_SWEEP_W = P(TWO, {   // wound up for the sweep: club drawn right round behind her, eyes on the target over the left shoulder
  hip: [-0.05, -0.2, -0.06], hipR: [8, -36, 0], spine: [4, -12, 0], chest: [6, -22, 0], neck: [0, 26, 0], head: [-4, 38, 0],
  RH: [-0.3, 1.0, -0.1], RB: [0.2, 0.2, -0.96], RP: [-0.5, -0.3, -0.8], LP: [0.2, -0.9, 0.3],
  lf: [0.14, 0.115, 0.27], lfr: [0, -10, 0], lk: [0.1, 0, 1], rf: [-0.2, 0.115, -0.22], rfr: [4, -60, 0], rk: [-0.9, 0, 0.4],
});
const HZ_SWEEP_HIT = P(TWO, { // the club passing straight through the front
  hip: [0.02, -0.2, 0.06], hipR: [8, 20, 0], spine: [2, 4, 0], chest: [4, 6, 0], neck: [0, -8, 0], head: [-4, -18, 0],
  RH: [-0.02, 1.0, 0.42], RB: [0, 0.0, 1], RP: [-0.8, -0.5, 0], LP: [0.6, -0.7, 0.2],
  lf: [0.15, 0.115, 0.3], lfr: [0, -4, 0], lk: [0.15, 0, 1], rf: [-0.2, 0.125, -0.2], rfr: [16, -40, 0], rk: [-0.7, 0, 0.7],
});
const HZ_SWEEP_END = P(TWO, { // follow-through: the club wrapped round her left side, right heel off the ground
  hip: [0.06, -0.16, 0.1], hipR: [4, 50, 0], spine: [0, 8, 0], chest: [-2, 24, 0], neck: [0, -24, 0], head: [-4, -48, 0],
  RH: [0.3, 1.22, 0.1], RB: [0.5, 0.35, -0.8], RP: [-0.4, -0.6, 0.7], LP: [0.8, -0.5, -0.3],
  lf: [0.16, 0.115, 0.3], lfr: [0, 20, 0], lk: [0.4, 0, 1], rf: [-0.16, 0.15, -0.14], rfr: [32, -10, 0], rk: [-0.3, 0, 1],
});
const HZ_HIGH = P(TWO, {      // club straight up over her head, up on her toes
  hip: [0, 0.0, -0.03], hipR: [-8, 0, 0], spine: [-8, 0, 0], chest: [-10, 0, 0], neck: [6, 0, 0], head: [10, 0, 0],
  RH: [-0.05, 1.86, -0.12], RB: [0, 0.5, -0.87], RP: [-1, 0.1, 0.3], LP: [1, 0.1, 0.3],
  lf: [0.14, 0.115, 0.17], lfr: [0, 10, 0], lk: [0.25, 0, 1], rf: [-0.15, 0.16, -0.13], rfr: [26, -14, 0], rk: [-0.3, 0, 1],
});
const HZ_SLAM = P(TWO, {      // the club driven into the ground in front of her
  hip: [0, -0.36, 0.14], hipR: [34, 0, 0], spine: [10, 0, 0], chest: [12, 0, 0], neck: [-16, 0, 0], head: [-24, 0, 0],
  RH: [-0.04, 0.48, 0.66], RB: [0, -0.33, 0.944], RP: [-1, 0, -0.2], LP: [1, 0, -0.2],
  lf: [0.16, 0.115, 0.36], lfr: [0, 10, 0], lk: [0.3, 0, 1], rf: [-0.18, 0.14, -0.26], rfr: [30, -20, 0], rk: [-0.5, 0, 1],
});
const HZ_CROUCH = P(TWO, {    // gathered for the leap: club low behind her right side
  hip: [0, -0.42, 0], hipR: [30, -10, 0], spine: [6, -4, 0], chest: [8, -10, 0], neck: [-12, 6, 0], head: [-22, 8, 0],
  RH: [-0.36, 0.7, -0.1], RB: [-0.3, -0.1, -0.95], RP: [-0.6, 0.3, -0.7], LP: [0.5, -0.8, 0.2],
  lf: [0.16, 0.115, 0.16], lfr: [0, 10, 0], lk: [0.3, 0, 1], rf: [-0.18, 0.13, -0.18], rfr: [14, -24, 0], rk: [-0.5, 0, 1],
});
const HZ_AIR = P(TWO, {       // in the air: arched back, club far behind her head, heels tucked up
  hip: [0, 0, 0], hipR: [-16, 0, 0], spine: [-10, 0, 0], chest: [-14, 0, 0], neck: [8, 0, 0], head: [14, 0, 0],
  RH: [-0.05, 1.84, -0.2], RB: [0, 0.3, -0.95], RP: [-1, 0.1, 0.3], LP: [1, 0.1, 0.3],
  lf: [0.12, 0.42, -0.3], lfr: [60, 0, 0], lk: [0.2, -0.2, 1], rf: [-0.12, 0.3, -0.42], rfr: [70, 0, 0], rk: [-0.2, -0.4, 1],
});
const HZ_LANDED = P(HZ_SLAM, { hip: [0, -0.46, 0.1], hipR: [38, 0, 0], rf: [-0.18, 0.1, -0.38], rfr: [70, -10, 0], rk: [-0.3, -0.5, 1] });
const HZ_RUSH = P(ONE, {      // shoulder first: left forearm up as a ram, the club trailing in the right hand
  hip: [0, -0.26, -0.02], hipR: [24, -30, 0], spine: [6, -4, 0], chest: [8, -12, 0], neck: [-6, 16, 0], head: [-14, 28, 0],
  RH: [-0.36, 0.86, -0.3], RB: [-0.25, -0.2, -0.95], RP: [-0.7, 0.3, -0.6], LH: [0.1, 1.14, 0.38], LP: [0.6, -0.7, 0.3],
  lf: [0.1, 0.115, 0.3], lfr: [0, 0, 0], lk: [0.2, 0, 1], rf: [-0.16, 0.13, -0.34], rfr: [24, -30, 0], rk: [-0.5, 0, 1],
});
const HZ_SPIN = P(TWO, {      // the club held out level at arm's length, leaning away from its weight
  hip: [0, -0.17, -0.05], hipR: [-6, -18, 0], spine: [-2, -6, 0], chest: [-6, -14, 0], neck: [0, 12, 0], head: [2, 22, 0],
  RH: [-0.3, 1.1, 0.3], RB: [-0.45, 0.04, 0.89], RP: [-0.8, -0.5, -0.2], LP: [0.5, -0.8, 0.2],
  lf: [0.18, 0.115, 0.1], lfr: [0, 10, 0], lk: [0.3, 0, 1], rf: [-0.2, 0.115, -0.12], rfr: [6, -30, 0], rk: [-0.6, 0, 0.8],
});
const HZ_PLANT = P(ONE, {     // the club stood on its head beside her like a staff
  hip: [0.02, -0.02, 0], hipR: [0, 6, 3], spine: [-2, -2, -2], chest: [-6, -4, -2], neck: [0, 0, 0], head: [-2, 0, 2],
  RH: [-0.2, 1.28, 0.3], RB: [0.04, -1, 0.02], RP: [-0.7, -0.6, -0.3], LH: [0.27, 1.0, 0.0], LP: [0.9, 0.05, -0.45],
  lf: [0.16, 0.115, 0.06], lfr: [0, 22, 0], lk: [0.4, 0, 1], rf: [-0.14, 0.115, -0.04], rfr: [0, -18, 0], rk: [-0.3, 0, 1],
});
// --- her entrance (a13): tall and narrow. She stands on the right leg throughout, so the turn is a pivot on that foot and
//     the last beat is one step in with the left. (Until a12 the scene stood on HZ/HZ_PLANT: feet apart and toes out, and
//     it ended in a low wide lunge with the back knee turned out — bow-legged from the scene's low camera.)
const HZ_TALL = P(ONE, {      // club on the right shoulder, left fist on her hip; the left foot set down in front, knee to the front
  hip: [-0.04, -0.012, 0], hipR: [0, -6, -5], spine: [-2, 2, 4], chest: [-6, 3, 3], neck: [0, 0, -1], head: [-3, 0, -3],
  RH: [-0.25, 1.3, 0.2], RB: [-0.12, 0.44, -0.89], RP: [-0.5, -0.8, -0.2],
  LH: [0.2, 0.985, 0.0], LP: [0.9, 0.05, -0.45],
  rf: [-0.07, 0.115, -0.02], rfr: [0, -10, 0], rk: [-0.08, 0, 1],
  lf: [0.03, 0.13, 0.13], lfr: [12, 3, 0], lk: [-0.04, 0, 1],
});
const HZ_GAZE = P(ONE, {      // her back to the road: the club stood beside her like a staff, the left foot resting on its toe behind her, looking up
  hip: [-0.045, -0.012, 0], hipR: [0, 4, -6], spine: [-3, -2, 4], chest: [-8, -3, 4], neck: [-6, 4, -1], head: [-12, 8, -3],
  RH: [-0.3, 1.26, 0.24], RB: [0.04, -1, 0.02], RP: [-0.7, -0.6, -0.3],
  LH: [0.195, 0.985, 0.0], LP: [0.9, 0.05, -0.45],
  rf: [-0.07, 0.115, 0.0], rfr: [0, -10, 0], rk: [-0.08, 0, 1],
  lf: [-0.03, 0.17, -0.2], lfr: [58, 14, 0], lk: [0.12, 0, 1],
});
const HZ_AIM = P(ONE, {       // one step in with the left foot, the right heel off the ground behind her: the club levelled at her opponent
  hip: [0.0, -0.035, 0.1], hipR: [3, -14, 2], spine: [0, 2, 0], chest: [-2, 10, -1], neck: [0, 2, 0], head: [-4, 4, 3],
  RH: [-0.12, 1.33, 0.57], RB: [0.02, 0.06, 1], RP: [-0.8, -0.5, 0],
  LH: [0.235, 0.99, 0.09], LP: [0.9, 0.05, -0.45],
  lf: [0.045, 0.115, 0.25], lfr: [0, 6, 0], lk: [0.02, 0, 1],
  rf: [-0.06, 0.16, -0.2], rfr: [42, -8, 0], rk: [0.0, 0, 1],
});
const HZ_DOWN = P(TWO, {      // on one knee, hanging on the club with its head on the ground
  hip: [0, -0.44, 0], hipR: [14, 0, 0], spine: [10, 0, 0], chest: [12, 0, 0], neck: [10, 0, 0], head: [18, 0, 0],
  RH: [-0.08, 0.76, 0.4], RB: [0.04, -0.585, 0.81], RP: [-1, -0.2, -0.2], LP: [1, -0.2, -0.2],
  lf: [0.15, 0.115, 0.32], lfr: [0, 8, 0], lk: [0.25, 0.3, 1], rf: [-0.14, 0.09, -0.38], rfr: [72, 0, 0], rk: [-0.15, -0.6, 1],
});
const HZ_SIT = P(ONE, {       // sat cross-legged on the ground, club back on her shoulder, fist on her knee
  hip: [0, -0.8, -0.05], hipR: [-6, 0, 0], spine: [4, 0, 0], chest: [-4, 0, 0], neck: [-4, 0, 0], head: [-8, 0, 0],
  RH: [-0.22, 0.52, 0.16], RB: [-0.12, 0.44, -0.89], RP: [-0.5, -0.8, -0.2], LH: [0.38, 0.42, 0.2], LP: [0.9, 0.1, -0.4],
  lf: [-0.06, 0.1, 0.32], lfr: [10, -60, 30], lk: [1, 0.25, 0.5], rf: [0.1, 0.14, 0.24], rfr: [10, 60, -30], rk: [-1, 0.25, 0.5],
});
const WALK_ARMS = { RH: [-0.21, 1.27, 0.2] };
const hzDefs = {
  hzStand: { dur: 3.6, loop: true, base: HZ, keys: [{ t: 0 }, { t: 1.8, hip: [0.032, -0.03, 0], chest: [-5, -5, -2], head: [-1, -3, 3] }] },
  hzWalk: {   // heavy, unhurried, the club riding on her shoulder
    dur: 0.96, loop: true, base: P(HZ, { hipR: [3, 0, 0], spine: [0, 0, 0], chest: [-4, 0, 0], head: [-2, 0, 0], lk: [0.15, 0, 1], rk: [-0.15, 0, 1] }), keys: [
      { t: 0, ease: 'lin', hip: [0, -0.075, 0], hipR: [4, 7, 3], chest: [-4, -8, -2], rf: [-0.1, 0.125, 0.3], rfr: [-12, -8, 0], lf: [0.1, 0.17, -0.34], lfr: [42, 10, 0], LH: [0.3, 0.95, 0.18], RH: [-0.21, 1.225, 0.2] },
      { t: 0.24, ease: 'lin', hip: [-0.025, -0.03, 0], hipR: [3, 0, 4], chest: [-4, 0, 0], rf: [-0.1, 0.115, -0.02], rfr: [0, -8, 0], lf: [0.11, 0.27, -0.04], lfr: [22, 10, 0], LH: [0.31, 0.93, 0.02], RH: [-0.21, 1.27, 0.2] },
      { t: 0.48, ease: 'lin', hip: [0, -0.075, 0], hipR: [4, -7, -3], chest: [-4, 8, 2], lf: [0.1, 0.125, 0.3], lfr: [-12, 8, 0], rf: [-0.1, 0.17, -0.34], rfr: [42, -10, 0], LH: [0.3, 0.92, -0.14], RH: [-0.21, 1.225, 0.2] },
      { t: 0.72, ease: 'lin', hip: [0.025, -0.03, 0], hipR: [3, 0, -4], chest: [-4, 0, 0], lf: [0.1, 0.115, -0.02], lfr: [0, 8, 0], rf: [-0.11, 0.27, -0.04], rfr: [22, -10, 0], LH: [0.31, 0.93, 0.02], RH: [-0.21, 1.27, 0.2] },
    ],
  },
  // --- wide sweep (the blow to parry)
  hzSweepWind: { dur: 0.9, base: HZ, keys: [{ t: 0 }, P(HZ_SWEEP_W, { t: 0.4, ease: 'out', hip: [-0.04, -0.17, -0.04], RH: [-0.3, 1.02, -0.06] }), P(HZ_SWEEP_W, { t: 0.9 })] },
  hzSweep: {
    dur: 0.75, base: HZ, keys: [
      P(HZ_SWEEP_W, { t: 0 }),
      P(HZ_SWEEP_W, { t: 0.1, ease: 'in', hip: [-0.02, -0.2, -0.02], hipR: [8, -8, 0], spine: [4, -10, 0], chest: [6, -24, 0], neck: [0, 16, 0], head: [-4, 26, 0], RH: [-0.38, 0.98, 0.02], RB: [-0.55, 0.1, -0.83], rfr: [10, -50, 0] }),
      P(HZ_SWEEP_HIT, { t: 0.18, ease: 'lin' }),
      P(HZ_SWEEP_END, { t: 0.27, ease: 'out', hip: [0.05, -0.18, 0.09], hipR: [6, 44, 0], chest: [0, 20, 0], RH: [0.3, 1.08, 0.3], RB: [0.93, 0.1, 0.35] }),
      P(HZ_SWEEP_END, { t: 0.42, ease: 'out' }),
      P(HZ_SWEEP_END, { t: 0.75, hip: [0.06, -0.18, 0.1] }),
    ],
  },
  hzSweepRec: {   // the club comes down off her left side, through the front, and back onto the shoulder
    dur: 0.95, base: HZ, keys: [
      P(HZ_SWEEP_END, { t: 0 }),
      P(TWO, { t: 0.42, ease: 'io', hip: [0.02, -0.14, 0.04], hipR: [8, 10, 0], spine: [2, 0, 0], chest: [4, 0, 0], neck: [0, 0, 0], head: [-4, -4, 0], RH: [-0.02, 0.95, 0.36], RB: [0.2, -0.5, 0.84], RP: [-0.8, -0.5, 0], LP: [0.7, -0.6, 0.1], lf: [0.16, 0.115, 0.2], lfr: [0, 14, 0], rf: [-0.15, 0.115, -0.1], rfr: [4, -16, 0] }),
      P(ONE, { t: 0.95, ease: 'io' }),
    ],
  },
  // --- overhead smash
  hzSmashWind: { dur: 1.0, base: HZ, keys: [{ t: 0 }, P(HZ_HIGH, { t: 0.45, ease: 'out', hip: [0, -0.04, -0.02], RH: [-0.05, 1.8, -0.08], RB: [0, 0.62, -0.78] }), P(HZ_HIGH, { t: 1.0 })] },
  hzSmash: {
    dur: 0.9, base: HZ, keys: [
      P(HZ_HIGH, { t: 0 }),
      P(TWO, { t: 0.07, ease: 'in', hip: [0, -0.1, 0.06], hipR: [10, 0, 0], spine: [2, 0, 0], chest: [2, 0, 0], neck: [-4, 0, 0], head: [-6, 0, 0], RH: [-0.04, 1.5, 0.4], RB: [0, 0.7, 0.71], RP: [-1, 0.1, 0], LP: [1, 0.1, 0], lf: [0.15, 0.115, 0.3], lfr: [0, 10, 0], rf: [-0.16, 0.15, -0.2], rfr: [28, -16, 0] }),
      P(HZ_SLAM, { t: 0.14, ease: 'in' }),
      P(HZ_SLAM, { t: 0.9, hip: [0, -0.37, 0.14] }),
    ],
  },
  hzSmashRec: {
    dur: 0.9, base: HZ, keys: [
      P(HZ_SLAM, { t: 0 }),
      P(TWO, { t: 0.4, ease: 'io', hip: [0, -0.16, 0.06], hipR: [14, 0, 0], spine: [4, 0, 0], chest: [4, 0, 0], neck: [-4, 0, 0], head: [-6, 0, 0], RH: [-0.08, 1.0, 0.4], RB: [0, 0.3, 0.95], RP: [-0.9, -0.4, 0], LP: [0.9, -0.4, 0], lf: [0.16, 0.115, 0.24], lfr: [0, 14, 0], rf: [-0.16, 0.115, -0.14], rfr: [6, -18, 0] }),
      P(ONE, { t: 0.9, ease: 'io' }),
    ],
  },
  // --- ground-pound chain: each beat is raise, slam, hold
  hzPound: {
    dur: 0.95, base: HZ, keys: [
      P(HZ_SLAM, { t: 0 }),
      P(TWO, { t: 0.42, ease: 'out', hip: [0, -0.1, 0], hipR: [0, -10, 0], spine: [-4, -2, 0], chest: [-8, -8, 0], neck: [4, 6, 0], head: [8, 12, 0], RH: [-0.2, 1.66, -0.02], RB: [-0.25, 0.75, -0.61], RP: [-1, 0, 0.3], LP: [0.8, 0.3, 0.5], lf: [0.15, 0.115, 0.22], lfr: [0, 10, 0], lk: [0.25, 0, 1], rf: [-0.16, 0.13, -0.16], rfr: [14, -18, 0], rk: [-0.4, 0, 1] }),
      P(TWO, { t: 0.6, hip: [0, -0.07, -0.02], hipR: [-3, -10, 0], spine: [-5, -2, 0], chest: [-10, -8, 0], neck: [4, 6, 0], head: [8, 12, 0], RH: [-0.2, 1.71, -0.06], RB: [-0.25, 0.7, -0.67], RP: [-1, 0, 0.3], LP: [0.8, 0.3, 0.5], lf: [0.15, 0.115, 0.22], lfr: [0, 10, 0], lk: [0.25, 0, 1], rf: [-0.16, 0.14, -0.16], rfr: [18, -18, 0], rk: [-0.4, 0, 1] }),
      P(HZ_SLAM, { t: 0.7, ease: 'in3' }),
      P(HZ_SLAM, { t: 0.95, hip: [0, -0.37, 0.14] }),
    ],
  },
  // --- leaping slam
  hzLeapWind: { dur: 0.5, base: HZ, keys: [{ t: 0 }, P(HZ_CROUCH, { t: 0.3, ease: 'out' }), P(HZ_CROUCH, { t: 0.5, hip: [0, -0.46, 0] })] },
  hzLeapAir: { dur: 0.5, base: HZ, keys: [P(HZ_CROUCH, { t: 0 }), P(HZ_AIR, { t: 0.2, ease: 'out' }), P(HZ_AIR, { t: 0.5, RH: [-0.05, 1.86, -0.22] })] },
  hzLeapLand: { dur: 0.9, base: HZ, keys: [P(HZ_AIR, { t: 0 }), P(HZ_LANDED, { t: 0.1, ease: 'in' }), P(HZ_LANDED, { t: 0.9, hip: [0, -0.47, 0.1] })] },
  hzLeapRec: {
    dur: 1.0, base: HZ, keys: [
      P(HZ_LANDED, { t: 0 }),
      P(TWO, { t: 0.5, ease: 'io', hip: [0, -0.18, 0.06], hipR: [14, 0, 0], spine: [4, 0, 0], chest: [4, 0, 0], neck: [-4, 0, 0], head: [-6, 0, 0], RH: [-0.08, 1.0, 0.4], RB: [0, 0.3, 0.95], RP: [-0.9, -0.4, 0], LP: [0.9, -0.4, 0], lf: [0.16, 0.115, 0.24], lfr: [0, 14, 0], rf: [-0.16, 0.115, -0.14], rfr: [6, -18, 0], rk: [-0.3, 0, 1] }),
      P(ONE, { t: 1.0, ease: 'io' }),
    ],
  },
  // --- lantern summon: the club planted, her left fist thrown to the sky and then levelled at the target
  hzSummon: {
    dur: 1.5, base: HZ, keys: [
      { t: 0 },
      P(HZ_PLANT, { t: 0.35, ease: 'out', chest: [-10, 8, 0], neck: [-4, 0, 0], head: [-14, 0, 0], LH: [0.3, 1.86, 0.05], LP: [1, -0.2, -0.3] }),
      P(HZ_PLANT, { t: 0.9, chest: [-12, 8, 0], neck: [-4, 0, 0], head: [-16, 0, 0], LH: [0.3, 1.89, 0.05], LP: [1, -0.2, -0.3] }),
      P(HZ_PLANT, { t: 1.12, ease: 'in', chest: [0, -12, 0], neck: [0, 4, 0], head: [-4, 8, 0], LH: [0.2, 1.36, 0.5], LP: [0.7, -0.7, 0] }),
      P(HZ_PLANT, { t: 1.5, chest: [0, -12, 0], neck: [0, 4, 0], head: [-4, 8, 0], LH: [0.2, 1.35, 0.5], LP: [0.7, -0.7, 0] }),
    ],
  },
  // --- shoulder rush
  hzRushWind: { dur: 0.7, base: HZ, keys: [{ t: 0 }, P(HZ_RUSH, { t: 0.3, ease: 'out' }), P(HZ_RUSH, { t: 0.5, hip: [0, -0.3, -0.1], lf: [0.1, 0.115, 0.34] }), P(HZ_RUSH, { t: 0.7, ease: 'in', hip: [0, -0.28, 0.02] })] },
  hzRush: {
    dur: 0.4, loop: true, base: HZ_RUSH, keys: [
      { t: 0, ease: 'lin', hip: [0, -0.3, 0], rf: [-0.08, 0.13, 0.4], rfr: [-14, 0, 0], rk: [-0.1, 0, 1], lf: [0.08, 0.22, -0.44], lfr: [54, 0, 0], lk: [0.1, 0, 1] },
      { t: 0.1, ease: 'lin', hip: [0, -0.24, 0], rf: [-0.08, 0.115, -0.02], rfr: [4, 0, 0], rk: [-0.1, 0, 1], lf: [0.09, 0.42, -0.06], lfr: [36, 0, 0], lk: [0.1, 0, 1] },
      { t: 0.2, ease: 'lin', hip: [0, -0.3, 0], lf: [0.08, 0.13, 0.4], lfr: [-14, 0, 0], lk: [0.1, 0, 1], rf: [-0.08, 0.22, -0.44], rfr: [54, 0, 0], rk: [-0.1, 0, 1] },
      { t: 0.3, ease: 'lin', hip: [0, -0.24, 0], lf: [0.08, 0.115, -0.02], lfr: [4, 0, 0], lk: [0.1, 0, 1], rf: [-0.09, 0.42, -0.06], rfr: [36, 0, 0], rk: [-0.1, 0, 1] },
    ],
  },
  hzRushEnd: {   // skidding to a stop, turned side-on, the club swinging on past her
    dur: 0.9, base: HZ, keys: [
      P(HZ_RUSH, { t: 0 }),
      P(ONE, { t: 0.16, ease: 'out', hip: [0, -0.3, -0.12], hipR: [-4, -46, 0], spine: [-2, -6, 0], chest: [-4, -10, 0], neck: [0, 24, 0], head: [-2, 38, 0], RH: [-0.22, 0.95, 0.3], RB: [0.3, -0.2, 0.93], RP: [-0.8, -0.4, -0.2], LH: [0.4, 1.1, -0.1], LP: [0.8, -0.3, -0.5], lf: [0.2, 0.115, 0.42], lfr: [-10, -40, 0], lk: [0.2, 0, 1], rf: [-0.2, 0.115, -0.3], rfr: [0, -70, 0], rk: [-1, 0, 0.2] }),
      P(ONE, { t: 0.5, hip: [0, -0.26, -0.08], hipR: [-2, -40, 0], spine: [-2, -6, 0], chest: [-4, -8, 0], neck: [0, 22, 0], head: [-2, 34, 0], RH: [-0.24, 0.98, 0.26], RB: [0.2, -0.3, 0.93], RP: [-0.8, -0.4, -0.2], LH: [0.38, 1.05, -0.06], LP: [0.8, -0.3, -0.5], lf: [0.2, 0.115, 0.42], lfr: [-10, -40, 0], lk: [0.2, 0, 1], rf: [-0.2, 0.115, -0.3], rfr: [0, -70, 0], rk: [-1, 0, 0.2] }),
      { t: 0.9, ease: 'io' },
    ],
  },
  // --- spinning sweep (the game turns her; the club passes the target once a turn)
  hzSpinWind: { dur: 0.6, base: HZ, keys: [{ t: 0 }, P(HZ_SWEEP_W, { t: 0.35, ease: 'out' }), P(HZ_SWEEP_W, { t: 0.6, hip: [-0.05, -0.23, -0.06] })] },
  hzSpin: {
    dur: 0.36, loop: true, base: HZ_SPIN, keys: [
      { t: 0, ease: 'lin', lf: [0.18, 0.115, 0.1], rf: [-0.2, 0.17, -0.12] },
      { t: 0.18, ease: 'lin', hip: [0, -0.15, -0.05], lf: [0.18, 0.17, 0.1], rf: [-0.2, 0.115, -0.12] },
    ],
  },
  // --- "get off me": a stamp that shakes the ground round her
  hzStomp: {
    dur: 0.95, base: HZ, keys: [
      { t: 0 },
      { t: 0.38, ease: 'out', hip: [0.06, -0.03, -0.03], hipR: [-6, 6, 4], spine: [-4, 0, 0], chest: [-8, 0, 0], neck: [4, 0, 0], head: [6, 0, 0], LH: [0.36, 1.5, 0.1], LP: [0.9, -0.3, -0.3], rf: [-0.15, 0.62, 0.24], rfr: [18, -6, 0], rk: [-0.25, 0.5, 1] },
      { t: 0.5, ease: 'in3', hip: [0, -0.3, 0.08], hipR: [20, 0, 0], spine: [6, 0, 0], chest: [10, 0, 0], neck: [-8, 0, 0], head: [-14, 0, 0], LH: [0.34, 0.86, 0.3], LP: [0.9, -0.3, -0.3], lf: [0.2, 0.115, -0.02], lfr: [0, 26, 0], rf: [-0.2, 0.115, 0.28], rfr: [0, -14, 0], rk: [-0.4, 0, 1] },
      { t: 0.95, hip: [0, -0.31, 0.08], hipR: [20, 0, 0], spine: [6, 0, 0], chest: [10, 0, 0], neck: [-8, 0, 0], head: [-14, 0, 0], LH: [0.34, 0.86, 0.3], LP: [0.9, -0.3, -0.3], lf: [0.2, 0.115, -0.02], lfr: [0, 26, 0], rf: [-0.2, 0.115, 0.28], rfr: [0, -14, 0], rk: [-0.4, 0, 1] },
    ],
  },
  // --- reactions
  hzFlinch: {
    dur: 0.4, base: HZ, keys: [
      { t: 0 },
      { t: 0.07, ease: 'out', hip: [0.02, -0.04, -0.06], hipR: [-6, 6, 4], spine: [-6, -3, -3], chest: [-12, -4, 2], neck: [6, 0, 0], head: [10, 6, 2], RH: [-0.23, 1.28, 0.14] },
      { t: 0.4, ease: 'io' },
    ],
  },
  hzStagger: {   // parried: the club is thrown back over her shoulder and she reels after it
    dur: 1.6, base: HZ, keys: [
      P(HZ_SWEEP_HIT, { t: 0 }),
      P(ONE, { t: 0.14, ease: 'out', hip: [0, -0.1, -0.2], hipR: [-16, 30, 0], spine: [-10, 6, 0], chest: [-16, 14, 6], neck: [10, 0, 0], head: [18, -10, 6], RH: [-0.3, 1.74, -0.3], RB: [-0.4, 0.55, -0.73], RP: [-1, 0, 0.2], LH: [0.52, 1.3, 0.1], LP: [0.6, -0.5, -0.6], lf: [0.14, 0.2, 0.2], lfr: [-20, 10, 0], lk: [0.2, 0, 1], rf: [-0.16, 0.115, -0.3], rfr: [0, -20, 0], rk: [-0.4, 0, 1] }),
      P(ONE, { t: 0.55, hip: [0.02, -0.16, -0.26], hipR: [-10, 20, 0], spine: [-8, 4, 0], chest: [-12, 8, 4], neck: [8, 0, 0], head: [14, -6, 4], RH: [-0.36, 1.6, -0.3], RB: [-0.5, 0.35, -0.79], RP: [-1, 0, 0.2], LH: [0.5, 1.15, 0.0], LP: [0.6, -0.5, -0.6], lf: [0.16, 0.115, -0.05], lfr: [0, 14, 0], lk: [0.3, 0, 1], rf: [-0.18, 0.17, -0.38], rfr: [20, -20, 0], rk: [-0.4, 0, 1] }),
      P(ONE, { t: 1.05, ease: 'io', hip: [0, -0.24, -0.3], hipR: [12, 8, 0], spine: [6, 0, 0], chest: [8, 0, 0], neck: [4, 0, 0], head: [8, 0, 0], RH: [-0.3, 0.98, -0.1], RB: [-0.15, -0.6, 0.79], RP: [-0.9, -0.2, -0.4], LH: [0.3, 0.84, 0.16], LP: [0.9, -0.2, -0.3], lf: [0.17, 0.115, -0.1], lfr: [0, 16, 0], lk: [0.3, 0, 1], rf: [-0.18, 0.115, -0.42], rfr: [4, -20, 0], rk: [-0.4, 0, 1] }),
      P(ONE, { t: 1.6, hip: [0, -0.25, -0.3], hipR: [12, 8, 0], spine: [6, 0, 0], chest: [10, 0, 0], neck: [4, 0, 0], head: [10, 0, 0], RH: [-0.3, 0.97, -0.1], RB: [-0.15, -0.6, 0.79], RP: [-0.9, -0.2, -0.4], LH: [0.3, 0.83, 0.16], LP: [0.9, -0.2, -0.3], lf: [0.17, 0.115, -0.1], lfr: [0, 16, 0], lk: [0.3, 0, 1], rf: [-0.18, 0.115, -0.42], rfr: [4, -20, 0], rk: [-0.4, 0, 1] }),
    ],
  },
  hzDown: { dur: 0.9, base: HZ, keys: [{ t: 0 }, P(HZ_DOWN, { t: 0.6, ease: 'in' }), P(HZ_DOWN, { t: 0.9, hip: [0, -0.45, 0] })] },
  hzDownIdle: { dur: 1.4, loop: true, base: HZ, keys: [P(HZ_DOWN, { t: 0 }), P(HZ_DOWN, { t: 0.7, hip: [0, -0.425, 0], chest: [9, 0, 0], head: [15, 0, 0] })] },
  // --- character beats
  hzLaugh: {   // head back, shoulders going
    dur: 0.44, loop: true, base: HZ, keys: [
      { t: 0, hip: [0.03, -0.02, -0.02], chest: [-13, -5, -2], neck: [-8, 0, 0], head: [-20, -2, 2], clavL: [0, 0, 7], clavR: [0, 0, -7] },
      { t: 0.22, hip: [0.03, -0.036, -0.02], chest: [-10, -5, -2], neck: [-7, 0, 0], head: [-18, -2, 2], clavL: [0, 0, 0], clavR: [0, 0, 0] },
    ],
  },
  hzRoar: {
    dur: 1.9, base: HZ, keys: [
      { t: 0 },
      P(ONE, { t: 0.4, ease: 'out', hip: [0, -0.3, 0], hipR: [24, 0, 0], spine: [8, 0, 0], chest: [12, 0, 0], neck: [8, 0, 0], head: [14, 0, 0], RH: [-0.28, 0.9, 0.22], RB: [-0.5, 0.5, -0.7], RP: [-0.9, -0.3, -0.2], LH: [0.28, 0.9, 0.22], LP: [0.9, -0.3, -0.2], lf: [0.2, 0.115, 0.04], lfr: [0, 20, 0], rf: [-0.2, 0.115, -0.04], rfr: [0, -20, 0] }),
      P(ONE, { t: 0.56, ease: 'out', hip: [0, -0.12, 0.05], hipR: [-10, 0, 0], spine: [-10, 0, 0], chest: [-16, 0, 0], neck: [-10, 0, 0], head: [-24, 0, 0], RH: [-0.62, 1.3, -0.05], RB: [-0.5, 0.8, -0.33], RP: [-0.3, -0.6, -0.8], LH: [0.6, 1.08, -0.05], LP: [0.3, -0.6, -0.8], lf: [0.3, 0.115, 0.06], lfr: [0, 24, 0], rf: [-0.3, 0.115, -0.04], rfr: [0, -24, 0] }),
      P(ONE, { t: 1.5, hip: [0, -0.13, 0.05], hipR: [-10, 0, 0], spine: [-10, 0, 0], chest: [-17, 0, 0], neck: [-10, 0, 0], head: [-25, 0, 0], RH: [-0.62, 1.31, -0.05], RB: [-0.5, 0.8, -0.33], RP: [-0.3, -0.6, -0.8], LH: [0.6, 1.07, -0.05], LP: [0.3, -0.6, -0.8], lf: [0.3, 0.115, 0.06], lfr: [0, 24, 0], rf: [-0.3, 0.115, -0.04], rfr: [0, -24, 0] }),
      { t: 1.9, ease: 'io' },
    ],
  },
  hzPlant: { dur: 3.2, loop: true, base: HZ, keys: [P(HZ_PLANT, { t: 0 }), P(HZ_PLANT, { t: 1.6, hip: [0.02, -0.03, 0], chest: [-5, -4, -2] })] },
  hzShoulder: {  // from the planted club up onto the shoulder
    dur: 0.9, base: HZ, keys: [
      P(HZ_PLANT, { t: 0 }),
      P(ONE, { t: 0.4, ease: 'io', hip: [0.02, -0.05, 0], RH: [-0.3, 1.2, 0.36], RB: [-0.3, 0.2, 0.93], RP: [-0.7, -0.6, -0.3] }),
      P(ONE, { t: 0.9, ease: 'io' }),
    ],
  },
  // --- the entrance scene (a13)
  hzGaze: { dur: 3.2, loop: true, base: HZ_TALL, keys: [P(HZ_GAZE, { t: 0 }), P(HZ_GAZE, { t: 1.6, hip: [-0.045, -0.022, 0], chest: [-7, -3, 4], head: [-13, 8, -3] })] },
  hzTurn: {      // she comes round on the right foot (the game turns her), the left swinging round to the front; the club comes up off the ground onto her shoulder
    dur: 1.0, base: HZ_TALL, keys: [
      P(HZ_GAZE, { t: 0 }),
      { t: 0.45, ease: 'io', hip: [-0.045, -0.03, 0], hipR: [0, 0, -5], RH: [-0.34, 1.2, 0.36], RB: [-0.3, 0.2, 0.93], RP: [-0.7, -0.6, -0.3], lf: [0.03, 0.2, -0.04], lfr: [30, 6, 0], lk: [0.04, 0, 1], rf: [-0.07, 0.125, -0.01], rfr: [8, -10, 0] },
      { t: 1.0, ease: 'io' },
    ],
  },
  hzTall: { dur: 3.6, loop: true, base: HZ_TALL, keys: [{ t: 0 }, { t: 1.8, hip: [-0.042, -0.022, 0], chest: [-5, 3, 3], head: [-2, -1, -4] }] },
  hzTallLaugh: { // head back, shoulders going
    dur: 0.44, loop: true, base: HZ_TALL, keys: [
      { t: 0, hip: [-0.04, -0.012, -0.02], chest: [-13, 3, 3], neck: [-8, 0, 0], head: [-20, 0, -2], clavL: [0, 0, 7], clavR: [0, 0, -7] },
      { t: 0.22, hip: [-0.04, -0.028, -0.02], chest: [-10, 3, 3], neck: [-7, 0, 0], head: [-18, 0, -2], clavL: [0, 0, 0], clavR: [0, 0, 0] },
    ],
  },
  hzPoint: {     // one step in, and the club comes down off her shoulder to be levelled at her opponent, one-handed
    dur: 1.6, base: HZ_TALL, keys: [
      { t: 0 },
      { t: 0.2, ease: 'in', hip: [-0.02, -0.02, 0.05], RH: [-0.2, 1.62, 0.16], RB: [-0.05, 0.9, -0.43], RP: [-0.9, -0.2, -0.2], lf: [0.04, 0.2, 0.2], lfr: [-6, 4, 0], lk: [0.0, 0, 1], rf: [-0.07, 0.125, -0.03], rfr: [10, -10, 0] },
      P(HZ_AIM, { t: 0.42, ease: 'out' }),
      P(HZ_AIM, { t: 1.6, hip: [0.0, -0.045, 0.1], chest: [-1, 10, -1], RH: [-0.12, 1.325, 0.57], RB: [0.02, 0.05, 1] }),
    ],
  },
  hzSit: { dur: 1.2, base: HZ, keys: [P(HZ_DOWN, { t: 0 }), P(HZ_SIT, { t: 0.8, ease: 'io' }), P(HZ_SIT, { t: 1.2, hip: [0, -0.805, -0.05] })] },
  hzSitLaugh: {
    dur: 0.46, loop: true, base: HZ, keys: [
      P(HZ_SIT, { t: 0, chest: [-10, 0, 0], neck: [-8, 0, 0], head: [-20, 0, 2], clavL: [0, 0, 7], clavR: [0, 0, -7] }),
      P(HZ_SIT, { t: 0.23, hip: [0, -0.81, -0.05], chest: [-7, 0, 0], neck: [-7, 0, 0], head: [-18, 0, 2], clavL: [0, 0, 0], clavR: [0, 0, 0] }),
    ],
  },
  hzSitIdle: { dur: 3.0, loop: true, base: HZ, keys: [P(HZ_SIT, { t: 0 }), P(HZ_SIT, { t: 1.5, hip: [0, -0.806, -0.05], chest: [-3, 0, 0], head: [-6, 4, 2] })] },
};

function build(defs) {
  const out = Object.assign({}, heroineClips());
  for (const k in defs) { const d = prep(defs[k]); d.name = k; out[k] = compileClip(d); }
  return out;
}
let hb = null, hz = null;
export function hibanaClips() { return hb || (hb = build(hbDefs)); }
export function hozukiClips() { return hz || (hz = build(hzDefs)); }
