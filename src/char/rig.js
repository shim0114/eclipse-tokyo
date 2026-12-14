// Humanoid rig: bones with identity bind rotations, two-bone IK, pose application.
const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const _v1 = V(), _v2 = V(), _v3 = V(), _v4 = V(), _v5 = V(), _v6 = V();
const _q1 = Q(), _q2 = Q(), _q3 = Q();
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4();
const _t1 = V(), _t2 = V(), _t3 = V(), _t4 = V();
const _e = new THREE.Euler();
const DEG = Math.PI / 180;

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function bodyShape(bust = 0.5, hip = 0.5, waist = 0.5) {
  const unit = v => Number.isFinite(+v) ? Math.max(0, Math.min(1, +v)) : 0.5;
  return { bust: unit(bust), hip: unit(hip), waist: unit(waist) };
}

// The neck. As authored it is long (some 10 cm of it show between collarbone and jaw, under a 22 cm head). It is shortened
// here, in the same deformation that shapes the body, so that skin, fitted clothes, joints, colliders and hair agree:
// everything above the neck comes down by NECK_SHORTEN and the neck's own length takes that up — a smooth ramp, steepest
// in its middle, that never folds (1.5 × NECK_SHORTEN is less than the ramp's height). Garments keep their own heights:
// a collar is as high as it was, and the bare neck above it is what shortens.
export const NECK_SHORTEN = 0.024;
const NECK_Y0 = 1.452, NECK_Y1 = 1.532;
export const neckDrop = (y) => NECK_SHORTEN * smooth(NECK_Y0, NECK_Y1, y);

// Skin and fitted clothing share one continuous silhouette. Hip volume fades
// through the upper thigh; the knee and lower leg keep their authored shape.
// The joint centres use a smaller range below, independent of this outer volume.
export function deformBodyPoint(x, y, z, shape, out) {
  const torso = 1 - smooth(0.20, 0.35, Math.abs(x));
  const pelvis = smooth(0.62, 0.94, y) * (1 - smooth(1.015, 1.175, y)) * torso;
  const waist = smooth(0.995, 1.11, y) * (1 - smooth(1.175, 1.29, y)) * torso;
  const bust = smooth(1.19, 1.255, y) * (1 - smooth(1.345, 1.415, y)) *
    smooth(0.005, 0.075, z) * (1 - smooth(0.135, 0.18, Math.abs(x)));
  const hd = shape.hip - 0.5, wd = shape.waist - 0.5, bd = shape.bust - 0.5;
  // The bust has weight. As it grows it fills out below more than above (the upper slope stays long and soft), spreads
  // toward the side rather than the middle, turns a little outward, and settles lower under its own weight; a smaller
  // one sits higher and flatter. It never simply pushes straight forward.
  let bx = 0, by = 0, bz = 0;
  if (bust > 0 && bd !== 0) {
    const m = x < 0 ? -1 : 1, lx = x - m * 0.07, ly = y - 1.29, lz = Math.max(0, z - 0.008);
    const v = Math.max(-1, Math.min(1, ly / 0.062));                        // -1 under the bust, +1 at its top
    bz = lz * bd * (0.36 + 0.3 * -v);                                       // the lower pole grows forward most, the top hardly
    bx = lx * bd * (lx * m > 0 ? 0.56 : 0.16) + m * lz * bd * 0.16;         // fuller at the side; points a little outward
    by = -bd * (0.006 + 0.26 * lz) - bd * 0.022 * Math.max(0, -v) * Math.min(1, lz / 0.09);   // and settles: a long upper slope
    if (bd < 0) by *= 0.5;                                                   // (a small one lifts only a little)
  }
  out.x = x * (1 + hd * 0.38 * pelvis + wd * 0.46 * waist) + bx * bust;
  out.y = y + by * bust - neckDrop(y);
  if (shape.legLift) {
    // Add length through the shin and thigh, taking it back above the pelvis.
    // The foot, hands and head stay at the authored animation targets.
    const leg = smooth(.148, .94, y);
    const core = 1 - smooth(1.008, 1.308, y);
    out.y += shape.legLift * leg * core * (1 - smooth(1.40, 1.47, Math.abs(x) + y));
  }
  out.z = z + (z + 0.009) * (hd * 0.36 * pelvis + wd * 0.34 * waist) + bz * bust;
  return out;
}

// Default female proportions (metres). +X = character's left, +Z = forward.
export function humanoidDef(o = {}) {
  const s = o.scale || 1;
  const shoulderW = o.shoulderW || 0.15, hipW = o.hipW || 0.088;
  const armA = (o.armAngle !== undefined ? o.armAngle : 45) * DEG; // below horizontal
  const ua = o.upperArm || 0.26, fa = o.foreArm || 0.235;
  const ax = Math.cos(armA), ay = -Math.sin(armA);
  const S = [shoulderW, 1.408, -0.012];
  const E = [S[0] + ax * ua, S[1] + ay * ua, S[2]];
  const W = [E[0] + ax * fa, E[1] + ay * fa, E[2]];
  const def = [
    ['root', null, [0, 0, 0]],
    ['hips', 'root', [0, 0.96, 0]],
    ['spine', 'hips', [0, 1.06, 0]],
    ['chest', 'spine', [0, 1.2, -0.005]],
    ['neck', 'chest', [0, 1.455, -0.012]],
    ['head', 'neck', [0, 1.53, 0]],
    ['bustL', 'chest', [0.066, 1.3, 0.03]],
    ['bustR', 'chest', [-0.066, 1.3, 0.03]],
    ['clavL', 'chest', [0.03, 1.42, -0.012]],
    ['uarmL', 'clavL', S],
    ['farmL', 'uarmL', E],
    ['handL', 'farmL', W],
    ['clavR', 'chest', [-0.03, 1.42, -0.012]],
    ['uarmR', 'clavR', [-S[0], S[1], S[2]]],
    ['farmR', 'uarmR', [-E[0], E[1], E[2]]],
    ['handR', 'farmR', [-W[0], W[1], W[2]]],
    ['thighL', 'hips', [hipW, 0.93, 0]],
    ['shinL', 'thighL', [0.09, 0.515, 0.006]],
    ['footL', 'shinL', [0.092, 0.115, -0.018]],
    ['thighR', 'hips', [-hipW, 0.93, 0]],
    ['shinR', 'thighR', [-0.09, 0.515, 0.006]],
    ['footR', 'shinR', [-0.092, 0.115, -0.018]],
  ];
  // optional soft-part bones for secondary motion (the bust bones above are always present)
  if (o.soft) def.push(['gluteL', 'hips', [0.072, 0.93, -0.064]], ['gluteR', 'hips', [-0.072, 0.93, -0.064]]);
  if (s !== 1) for (const d of def) d[2] = d[2].map((v) => v * s);
  return def;
}

function basis(out, a, n) {
  // orthonormal basis matrix with X = a, Y = n (orthogonalised), Z = a x n
  _v5.copy(a).normalize();
  _v6.copy(n).addScaledVector(_v5, -n.dot(_v5));
  if (_v6.lengthSq() < 1e-10) { _v6.set(0, 1, 0).addScaledVector(_v5, -_v5.y); if (_v6.lengthSq() < 1e-10) _v6.set(1, 0, 0); }
  _v6.normalize();
  const z = _v4.crossVectors(_v5, _v6);
  out.makeBasis(_v5, _v6, z);
  return out;
}

export class Rig {
  constructor(def) {
    this.def = def;
    this.names = def.map((d) => d[0]);
    this.index = {};
    this.bones = [];
    this.bind = [];
    this.parent = [];
    def.forEach((d, i) => {
      const b = new THREE.Bone();
      b.name = d[0];
      this.index[d[0]] = i;
      this.bones.push(b);
      this.bind.push(new THREE.Vector3(d[2][0], d[2][1], d[2][2]));
      const pi = d[1] === null ? -1 : this.index[d[1]];
      this.parent.push(pi);
      if (pi >= 0) { this.bones[pi].add(b); b.position.copy(this.bind[i]).sub(this.bind[pi]); } else b.position.copy(this.bind[i]);
    });
    this.root = this.bones[0];
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.bones);
    this.restPos = this.bones.map((b) => b.position.clone());
    this.baseBind = this.bind.map(v => v.clone());
    this.proportions = bodyShape();
    this._configureLimbs();
  }
  _configureLimbs() {
    // Rebuild IK from the actual joint centres after a proportion edit.
    this.limbs = {};
    const mk = (key, u, l, e, poleBind) => {
      const iu = this.index[u], il = this.index[l], ie = this.index[e];
      const dU = this.bind[il].clone().sub(this.bind[iu]);
      const dL = this.bind[ie].clone().sub(this.bind[il]);
      const lenU = dU.length(), lenL = dL.length();
      dU.normalize(); dL.normalize();
      const nB = new THREE.Vector3().crossVectors(dU, poleBind).normalize();
      const mU = basis(new THREE.Matrix4(), dU, nB).clone();
      const mL = basis(new THREE.Matrix4(), dL, nB).clone();
      this.limbs[key] = {
        u: this.bones[iu], l: this.bones[il], e: this.bones[ie], lenU, lenL,
        invU: new THREE.Quaternion().setFromRotationMatrix(mU).invert(),
        invL: new THREE.Quaternion().setFromRotationMatrix(mL).invert(),
        dL: dL.clone(),
        elbow: new THREE.Vector3(), // last solved mid joint (world)
      };
    };
    mk('armL', 'uarmL', 'farmL', 'handL', new THREE.Vector3(0, 0, -1));
    mk('armR', 'uarmR', 'farmR', 'handR', new THREE.Vector3(0, 0, -1));
    mk('legL', 'thighL', 'shinL', 'footL', new THREE.Vector3(0, 0, 1));
    mk('legR', 'thighR', 'shinR', 'footR', new THREE.Vector3(0, 0, 1));
  }
  setProportions(shape) {
    this.proportions = { ...shape };
    for (let i = 0; i < this.bind.length; i++) {
      const p = this.baseBind[i];
      deformBodyPoint(p.x, p.y, p.z, shape, this.bind[i]);
      // Most of a hip-size edit is soft-tissue volume, not a wider skeleton.
      // A modest joint-width change keeps the thigh roots and knees aligned.
      if (this.names[i] === 'thighL' || this.names[i] === 'thighR') {
        this.bind[i].x = p.x * (1 + (shape.hip - 0.5) * 0.14);
      }
    }
    for (let i = 0; i < this.bones.length; i++) {
      _v1.copy(this.bind[i]);
      if (this.parent[i] >= 0) _v1.sub(this.bind[this.parent[i]]);
      this.bones[i].position.add(_v2.copy(_v1).sub(this.restPos[i]));
      this.restPos[i].copy(_v1);
      const p = this.bind[i];
      this.skeleton.boneInverses[i].makeTranslation(-p.x, -p.y, -p.z);
    }
    this._configureLimbs();
    this.root.updateMatrixWorld(true);
    this.skeleton.update();
  }
  b(name) { return this.bones[this.index[name]]; }
  resetPose() {
    for (let i = 0; i < this.bones.length; i++) { this.bones[i].quaternion.set(0, 0, 0, 1); this.bones[i].position.copy(this.restPos[i]); this.bones[i].scale.set(1, 1, 1); }
  }
  setEuler(name, x, y, z) {
    _e.set(x * DEG, y * DEG, z * DEG, 'YXZ');
    this.bones[this.index[name]].quaternion.setFromEuler(_e);
  }
  // Solve two-bone IK. target: world position. pole: world direction the mid-joint should point to.
  // endQuat: optional world quaternion for the end bone. twist (rad): extra roll of the limb plane.
  solveLimb(key, target, pole, endQuat) {
    const L = this.limbs[key];
    const up = L.u.parent;
    up.updateWorldMatrix(true, false);
    L.u.updateWorldMatrix(false, false);
    const S = _v1.setFromMatrixPosition(L.u.matrixWorld);
    const st = _v2.copy(target).sub(S);
    let dist = st.length();
    const sc = this.worldScale || 1;
    const lenU = L.lenU * sc, lenL = L.lenL * sc;
    const maxD = (lenU + lenL) * 0.9995, minD = Math.abs(lenU - lenL) + 0.01;
    if (dist < 1e-6) { st.set(0, -1, 0); dist = 1e-6; }
    st.multiplyScalar(1 / dist);
    dist = Math.min(maxD, Math.max(minD, dist));
    const cosA = (lenU * lenU + dist * dist - lenL * lenL) / (2 * lenU * dist);
    const A = Math.acos(Math.min(1, Math.max(-1, cosA)));
    // perpendicular component of pole
    const perp = _v3.copy(pole).addScaledVector(st, -pole.dot(st));
    if (perp.lengthSq() < 1e-8) { perp.set(0, 0, 1).addScaledVector(st, -st.z); if (perp.lengthSq() < 1e-8) perp.set(1, 0, 0); }
    perp.normalize();
    const eDir = _t1.copy(st).multiplyScalar(Math.cos(A)).addScaledVector(perp, Math.sin(A));
    const elbow = L.elbow.copy(S).addScaledVector(eDir, lenU);
    const tgt = _t2.copy(S).addScaledVector(st, dist);
    const fDir = _t3.copy(tgt).sub(elbow).normalize();
    const N = _t4.crossVectors(st, perp).normalize();
    // world rotations
    const qU = _q1.setFromRotationMatrix(basis(_m1, eDir, N)).multiply(L.invU);
    const qL = _q2.setFromRotationMatrix(basis(_m2, fDir, N)).multiply(L.invL);
    const qP = _q3.setFromRotationMatrix(_m3.extractRotation(up.matrixWorld));
    L.u.quaternion.copy(qP).invert().multiply(qU);
    L.l.quaternion.copy(qU).invert().multiply(qL);
    if (endQuat) L.e.quaternion.copy(qL).invert().multiply(endQuat);
    else L.e.quaternion.set(0, 0, 0, 1);
    L.qLower = L.qLower || Q();
    L.qLower.copy(qL);
    return L;
  }
}
