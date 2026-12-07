// Humanoid rig: bones with identity bind rotations, two-bone IK, pose application.
const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const _v1 = V(), _v2 = V(), _v3 = V(), _v4 = V(), _v5 = V(), _v6 = V();
const _q1 = Q(), _q2 = Q(), _q3 = Q();
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4();
const _t1 = V(), _t2 = V(), _t3 = V(), _t4 = V();
const _e = new THREE.Euler();
const DEG = Math.PI / 180;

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
    // limb info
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
