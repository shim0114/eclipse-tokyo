// Pose-based procedural animation: keyframed IK targets + torso eulers, blended and solved on a Rig.
import { applyCutinGrip } from './cutin_grip.js';
const DEG = Math.PI / 180;
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4();
const _e = new THREE.Euler();

// channel layout (all vec3)
export const CH = ['hip', 'hipR', 'spine', 'chest', 'neck', 'head', 'rh', 'rb', 'rp', 're', 'lh', 'lp', 'lg', 'lf', 'lfr', 'lk', 'rf', 'rfr', 'rk', 'root', 'clavR', 'clavL', 'lhr'];
const OFF = {}; CH.forEach((c, i) => (OFF[c] = i * 3));
export const POSE_N = CH.length * 3;

export const BASE_POSE = {
  hip: [0, 0, 0], hipR: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0],
  rh: [-0.2, -0.3, 0.02], rb: [-0.15, -0.9, 0.3], rp: [-0.6, -0.4, -0.7], re: [0, 0, 0],
  lh: [0.2, -0.3, 0.02], lp: [0.6, -0.4, -0.7], lg: [0, 0, 0],
  lf: [0.092, 0.115, -0.018], lfr: [0, 0, 0], lk: [0.12, 0, 1],
  rf: [-0.092, 0.115, -0.018], rfr: [0, 0, 0], rk: [-0.12, 0, 1],
  root: [0, 0, 0], // x: extra yaw (deg), y: lift (m), z: forward lean offset (unused)
  clavR: [0, 0, 0], clavL: [0, 0, 0], lhr: [0, 0, 0],
};

export function makePose(overrides, base) {
  const p = new Float32Array(POSE_N);
  for (const c of CH) {
    const src = (overrides && overrides[c]) || (base && base[c]) || BASE_POSE[c];
    const o = OFF[c];
    if (typeof src === 'number') { p[o] = src; } else { p[o] = src[0]; p[o + 1] = src[1]; p[o + 2] = src[2]; }
  }
  return p;
}

const EASE = {
  lin: (t) => t,
  in: (t) => t * t,
  in3: (t) => t * t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  out3: (t) => 1 - Math.pow(1 - t, 3),
  out5: (t) => 1 - Math.pow(1 - t, 5),
  io: (t) => t * t * (3 - 2 * t),
  io3: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};

// clip: { dur, loop, base?, keys: [{ t, ease?, ...channels }] , spline? }
export function compileClip(def, parentBase) {
  const base = Object.assign({}, parentBase || {}, def.base || {});
  const keys = def.keys.map((k) => ({ t: k.t, ease: EASE[k.ease || 'io'], pose: makePose(k, base) }));
  keys.sort((a, b) => a.t - b.t);
  return { name: def.name, dur: def.dur, loop: !!def.loop, keys, spline: def.spline !== false };
}

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function sampleClip(clip, time, out) {
  const keys = clip.keys, n = keys.length;
  let t = time;
  if (clip.loop) { t = ((t % clip.dur) + clip.dur) % clip.dur; } else t = Math.min(Math.max(t, 0), clip.dur);
  if (n === 1) { out.set(keys[0].pose); return out; }
  // find segment
  let i1 = -1;
  for (let i = 0; i < n; i++) if (keys[i].t <= t) i1 = i;
  let k1, k2, k0, k3, t1, t2;
  if (clip.loop) {
    if (i1 < 0) i1 = n - 1;
    const i2 = (i1 + 1) % n;
    k1 = keys[i1]; k2 = keys[i2]; k0 = keys[(i1 - 1 + n) % n]; k3 = keys[(i2 + 1) % n];
    t1 = k1.t; t2 = k2.t; if (i2 === 0) t2 += clip.dur; if (i1 === n - 1 && t < t1) t += clip.dur;
  } else {
    if (i1 < 0) { out.set(keys[0].pose); return out; }
    if (i1 >= n - 1) { out.set(keys[n - 1].pose); return out; }
    k1 = keys[i1]; k2 = keys[i1 + 1]; k0 = keys[Math.max(0, i1 - 1)]; k3 = keys[Math.min(n - 1, i1 + 2)];
    t1 = k1.t; t2 = k2.t;
  }
  let u = (t - t1) / Math.max(1e-5, t2 - t1);
  u = k2.ease(Math.min(1, Math.max(0, u)));
  const a = k1.pose, b = k2.pose;
  if (clip.spline) {
    const p0 = k0.pose, p3 = k3.pose;
    for (let i = 0; i < POSE_N; i++) {
      // limit overshoot: fall back to linear when neighbours are equal
      out[i] = a[i] === b[i] ? a[i] : catmull(p0[i], a[i], b[i], p3[i], u);
    }
  } else for (let i = 0; i < POSE_N; i++) out[i] = a[i] + (b[i] - a[i]) * u;
  return out;
}

export class Animator {
  // owner: { rig, group, sword?: {group}, handBasisInv? }
  constructor(owner, clips) {
    this.o = owner;
    this.rig = owner.rig;
    this.clips = clips;
    this.cur = null; this.time = 0; this.speed = 1;
    this.pose = makePose();
    this.from = makePose(); this.tmp = makePose();
    this.blendT = 0; this.blendDur = 0;
    this.add = makePose({ rh: [0, 0, 0], rb: [0, 0, 0], rp: [0, 0, 0], lh: [0, 0, 0], lp: [0, 0, 0], lf: [0, 0, 0], lk: [0, 0, 0], rf: [0, 0, 0], rk: [0, 0, 0] }); // additive layer (reset each frame by user)
    this.add.fill(0);
    this.lookYaw = 0; this.lookPitch = 0; this.lookW = 0;
    this.breath = 1; this.t = Math.random() * 10;
    this.sway = 0;   // slow, living drift of the head (people do not hold their head still)
    this.lastEdge = new THREE.Vector3(0, -1, 0);
    this.footLock = 1;
    this.done = false;
  }
  play(name, opt = {}) {
    const clip = this.clips[name];
    if (!clip) { console.warn('no clip', name); return; }
    if (this.cur === clip && !opt.force && clip.loop) { this.speed = opt.speed || 1; return; }
    this.from.set(this.pose);
    { const o = OFF.root; let y = this.from[o]; y = ((y + 180) % 360 + 360) % 360 - 180; this.from[o] = y; }
    this.blendDur = opt.blend !== undefined ? opt.blend : 0.12;
    this.blendT = 0;
    this.cur = clip; this.name = name;
    this.time = opt.time || 0;
    this.speed = opt.speed || 1;
    this.done = false;
  }
  get norm() { return this.cur ? this.time / this.cur.dur : 0; }
  update(dt) {
    this.t += dt;
    if (this.cur) {
      this.time += dt * this.speed;
      if (!this.cur.loop && this.time >= this.cur.dur) { this.time = this.cur.dur; this.done = true; }
      this.sample(dt);
      if (this.blendT < this.blendDur) {
        this.blendT += dt;
        this.mixPose(Math.min(1, this.blendT / this.blendDur));
      } else this.pose.set(this.tmp);
    }
    this.apply(this.pose);
  }
  sample() { sampleClip(this.cur, this.time, this.tmp); }
  mixPose(t) {
    const u = t * t * (3 - 2 * t);
    for (let i = 0; i < POSE_N; i++) this.pose[i] = this.from[i] + (this.tmp[i] - this.from[i]) * u;
  }
  // write pose to bones
  apply(P) {
    const rig = this.rig, o = this.o, A = this.add;
    const g = (c, i) => P[OFF[c] + i] + A[OFF[c] + i];
    rig.resetPose();
    const br = Math.sin(this.t * 1.9) * this.breath;
    // root extras
    const rootB = rig.root;
    rootB.rotation.set(0, g('root', 0) * DEG, 0);
    rootB.position.set(0, g('root', 1), 0);
    // hips
    const hips = rig.b('hips'), rp = rig.restPos[rig.index.hips];
    hips.position.set(rp.x + g('hip', 0), rp.y + g('hip', 1), rp.z + g('hip', 2));
    rig.setEuler('hips', g('hipR', 0), g('hipR', 1), g('hipR', 2));
    rig.setEuler('spine', g('spine', 0) - br * 0.5, g('spine', 1), g('spine', 2));
    rig.setEuler('chest', g('chest', 0) - br * 1.1, g('chest', 1), g('chest', 2));
    const sw = this.sway, swR = Math.sin(this.t * 0.83) * sw, swY = Math.sin(this.t * 0.47 + 1.3) * sw;
    rig.setEuler('neck', g('neck', 0) + this.lookPitch * 0.4 * this.lookW + br * 0.5, g('neck', 1) + this.lookYaw * 0.4 * this.lookW + swY * 0.6, g('neck', 2) + swR * 0.8);
    rig.setEuler('head', g('head', 0) + this.lookPitch * 0.6 * this.lookW + br * 0.4, g('head', 1) + this.lookYaw * 0.6 * this.lookW + swY * 1.0, g('head', 2) + swR * 1.7);
    rig.setEuler('clavR', 0, g('clavR', 1), g('clavR', 2));
    rig.setEuler('clavL', 0, g('clavL', 1), g('clavL', 2));
    o.group.updateMatrixWorld(true);
    const chest = rig.b('chest');
    const cm = chest.matrixWorld;
    const qChest = _q3.setFromRotationMatrix(_m1.extractRotation(cm));
    // ---- right arm + sword ----
    const tR = _v1.set(g('rh', 0), g('rh', 1), g('rh', 2)).applyMatrix4(cm);
    const pR = _v2.set(g('rp', 0), g('rp', 1), g('rp', 2)).applyQuaternion(qChest);
    const LR = rig.solveLimb('armR', tR, pR, null);
    if (o.handBasisInv) {
      const b = _v3.set(g('rb', 0), g('rb', 1), g('rb', 2)).applyQuaternion(qChest).normalize();
      const f = _v4.copy(tR).sub(LR.elbow).normalize();
      let e = _v2;
      const ex = g('re', 0), ey = g('re', 1), ez = g('re', 2);
      if (ex * ex + ey * ey + ez * ez > 1e-6) e.set(ex, ey, ez).applyQuaternion(qChest);
      else { e.copy(f); e.y -= 0.25; }
      e.addScaledVector(b, -e.dot(b));
      if (e.lengthSq() < 0.02) { e.copy(this.lastEdge).addScaledVector(b, -this.lastEdge.dot(b)); }
      e.normalize(); this.lastEdge.copy(e);
      const z = _v4.crossVectors(b, e);
      _m1.makeBasis(b, e, z);
      const qh = _q1.setFromRotationMatrix(_m1).multiply(o.handBasisInv);
      // During a paired animation, align the grip before solving the
      // support hand, so both palms travel with the blade.
      this.edgeConstraint?.(LR.e, qh);
      LR.e.quaternion.copy(LR.qLower).invert().multiply(qh);
    }
    // ---- left arm ----
    const lg = g('lg', 0);
    const tL = _v1.set(g('lh', 0), g('lh', 1), g('lh', 2)).applyMatrix4(cm);
    // 二刀 (o.sword2): where a stroke is authored for two hands on one hilt, the left hand strikes as the mirror of the right instead,
    // its own blade pointing the mirrored way; elsewhere it keeps her balance as written, the blade reversed along the arm.
    const twin = o.sword2 ? Math.min(1, lg) : -1;
    if (twin > 0.001) tL.lerp(_v3.set(-g('rh', 0) * 0.85 + 0.04, g('rh', 1), g('rh', 2) - 0.03).applyMatrix4(cm), twin);
    else if (twin < 0 && lg > 0.001 && o.sword) {
      LR.e.updateWorldMatrix(true, true);
      const gl = o.gripLocal; const gp = (gl ? _v3.set(gl[0], gl[1], gl[2]) : _v3.set(0, -0.115, 0)).applyMatrix4(o.sword.group.matrixWorld);
      // fingered hands: bring the palm (not the wrist) to the hilt
      if (o.palmReach) { rig.b('uarmL').getWorldPosition(_v4).sub(gp).normalize(); gp.addScaledVector(_v4, o.palmReach); }
      tL.lerp(gp, Math.min(1, lg));
    }
    const pL = _v2.set(g('lp', 0), g('lp', 1), g('lp', 2));
    if (twin > 0.001) pL.lerp(_v3.set(-g('rp', 0), g('rp', 1), g('rp', 2)), twin);
    pL.applyQuaternion(qChest);
    const LL = rig.solveLimb('armL', tL, pL, null);
    const hx = g('lhr', 0), hy = g('lhr', 1), hz = g('lhr', 2);
    if (hx || hy || hz) { _e.set(hx * DEG, hy * DEG, hz * DEG, 'YXZ'); LL.e.quaternion.setFromEuler(_e); }
    if (twin >= 0) {
      if (twin > 0.001) {
        const b = _v3.set(-g('rb', 0), g('rb', 1), g('rb', 2)).applyQuaternion(qChest).normalize();
        const e = _v4, ex = g('re', 0), ey = g('re', 1), ez = g('re', 2);
        if (ex * ex + ey * ey + ez * ez > 1e-6) e.set(-ex, ey, ez).applyQuaternion(qChest);
        else { e.copy(tL).sub(LL.elbow).normalize(); e.y -= 0.25; }
        e.addScaledVector(b, -e.dot(b));
        if (e.lengthSq() < 0.02) e.set(0, -1, 0).addScaledVector(b, b.y);
        e.normalize();
        _m1.makeBasis(b, e, _v2.crossVectors(b, e));
        const qh = _q1.setFromRotationMatrix(_m1).multiply(o.handBasisInvL);
        LL.e.quaternion.slerp(_q2.copy(LL.qLower).invert().multiply(qh), twin);
      }
      o.sword2.group.quaternion.copy(o.sword2Rev).slerp(o.sword2Fwd, Math.max(0, twin));
    }
    // ---- legs ----
    const gm = rig.root.matrixWorld;
    const qRoot = _q3.setFromRotationMatrix(_m1.extractRotation(gm));
    for (const sd of ['l', 'r']) {
      const tf = _v1.set(g(sd + 'f', 0), g(sd + 'f', 1), g(sd + 'f', 2)).applyMatrix4(gm);
      const pk = _v2.set(g(sd + 'k', 0), g(sd + 'k', 1), g(sd + 'k', 2)).applyQuaternion(qRoot);
      _e.set(g(sd + 'fr', 0) * DEG, g(sd + 'fr', 1) * DEG, g(sd + 'fr', 2) * DEG, 'YXZ');
      const qf = _q1.setFromEuler(_e).premultiply(qRoot);
      rig.solveLimb(sd === 'l' ? 'legL' : 'legR', tf, pk, qf);
    }
    applyCutinGrip(o, this.name, lg, this.blendDur ? this.blendT / this.blendDur : 1);
    o.group.updateMatrixWorld(true);
  }
}
