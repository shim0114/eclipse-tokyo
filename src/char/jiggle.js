// Spring-driven secondary motion for soft body parts (bust, hips).
// Each part is a point mass tethered to its bone's animated rest point. Whatever the body does - a step, a turn,
// a slash, a landing - the mass lags behind and then overshoots; that lag is put back on the bone as a small
// offset, tilt and squash, so the skinned flesh follows through for a beat or two instead of moving like armour.
const _t = new THREE.Vector3(), _d = new THREE.Vector3(), _x = new THREE.Vector3();
const _q = new THREE.Quaternion(), _e = new THREE.Euler();

export class Jiggle {
  // o: { freq (Hz), damp (ratio), soft (m: visible travel saturates here), max (m: hard safety limit of the simulated lag), vmax,
  //      axis [x,y,z], move, tilt [pitch, yaw] (rad per m), squash, front (+1 bust / -1 hips) }
  constructor(rig, name, o) {
    this.bone = rig.b(name);
    this.rest = rig.restPos[rig.index[name]];
    this.freq = o.freq; this.damp = o.damp; this.max = o.max || 0.08; this.soft = o.soft || 0.025;
    this.vmax = o.vmax || 0;            // m/s: faster anchor motion than this is carried along instead of felt
    this.axis = o.axis || [1, 1, 1];
    this.move = o.move !== undefined ? o.move : 0.6;
    this.tilt = o.tilt || [0, 0];
    this.squash = o.squash || 0;
    this.front = o.front || 1;
    this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.tp = new THREE.Vector3();
    this.drive = new THREE.Vector3();   // extra parent-space offset of the rest point (e.g. a thigh swinging under a hip)
    this.lag = new THREE.Vector3();     // last lag in parent space (kept for tuning / tests)
    this.pendingImpulse = new THREE.Vector3();
    this.ready = false;
  }
  reset() { this.ready = false; this.pendingImpulse.set(0, 0, 0); }
  // Velocity impulse in the parent bone's frame, in m/s. Queue it until the
  // animated matrices are current; repeated pointer events cannot accumulate an
  // unbounded kick. The normal spring limits also apply to the resulting motion.
  impulse(v, cap = 0.32) {      // cap (m/s): a touch that is meant to be seen asks for more than a passing brush
    if (!v || ![v.x, v.y, v.z].every(Number.isFinite)) return false;
    this.pendingImpulse.add(_x.copy(v).clampLength(0, cap)).clampLength(0, cap * 1.25);
    return true;
  }
  shift(dx, dy, dz) { this.p.x += dx; this.p.y += dy; this.p.z += dz; this.tp.x += dx; this.tp.y += dy; this.tp.z += dz; }
  // carry the spring state around a vertical axis through (cx, cz): used so an instant change of facing is not felt as a blow
  turn(cx, cz, ang) {
    const c = Math.cos(ang), s = Math.sin(ang);
    for (const v of [this.p, this.tp]) { const x = v.x - cx, z = v.z - cz; v.x = cx + x * c + z * s; v.z = cz - x * s + z * c; }
    const vx = this.v.x, vz = this.v.z; this.v.x = vx * c + vz * s; this.v.z = -vx * s + vz * c;
  }
  // parent world matrices must be current. gain: 0 = off, 1 = standard.
  update(dt, gain) {
    const b = this.bone, par = b.parent;
    _t.copy(this.rest).add(this.drive).applyMatrix4(par.matrixWorld);
    // a jump of the anchor faster than any real move (a teleport, a cut) restarts the spring at rest
    const lim = Math.max(0.3, 45 * dt);
    if (!this.ready || this.tp.distanceToSquared(_t) > lim * lim) { this.p.copy(_t); this.tp.copy(_t); this.v.set(0, 0, 0); this.ready = true; }
    if (this.pendingImpulse.lengthSq() > 0) {
      par.getWorldQuaternion(_q);
      this.v.add(_x.copy(this.pendingImpulse).applyQuaternion(_q));
      this.pendingImpulse.set(0, 0, 0);
    }
    if (dt > 1e-6) {
      // a sword swing whips the torso several times faster than a footfall; cap how much of that the spring feels,
      // so a slash gives one clear bounce instead of slamming the part against its limit
      if (this.vmax) {
        const dx = _t.x - this.tp.x, dy = _t.y - this.tp.y, dz = _t.z - this.tp.z, sp = Math.hypot(dx, dy, dz) / dt;
        if (sp > this.vmax) { const f = 1 - this.vmax / sp; this.shift(dx * f, dy * f, dz * f); }
      }
      // Solve the damped oscillator in the moving anchor's frame exactly for
      // this interval. No change in spring stiffness as the frame rate varies.
      const w = Math.PI * 2 * this.freq, a = this.damp * w, b2 = w * w - a * a;
      let c, s;
      if (Math.abs(b2) < 1e-8) {
        c = Math.exp(-a * dt); s = dt * c;
      } else if (b2 > 0) {
        const b = Math.sqrt(b2), decay = Math.exp(-a * dt);
        c = decay * Math.cos(b * dt); s = decay * Math.sin(b * dt) / b;
      } else {
        const b = Math.sqrt(-b2), slow = Math.exp((-a + b) * dt), fast = Math.exp((-a - b) * dt);
        c = .5 * (slow + fast); s = .5 * (slow - fast) / b;
      }
      _x.subVectors(_t, this.tp).multiplyScalar(1 / dt); // constant anchor velocity
      _d.subVectors(this.p, this.tp);
      this.v.sub(_x);
      this.p.copy(_t).addScaledVector(_d, c + a * s).addScaledVector(this.v, s);
      this.v.multiplyScalar(c - a * s).addScaledVector(_d, -w * w * s).add(_x);
    }
    this.tp.copy(_t);
    // lag behind the anchor, with a soft limit
    _d.copy(this.p).sub(_t);
    const l = _d.length();
    if (l > this.max) {
      _d.multiplyScalar(this.max / l);
      this.p.copy(_t).add(_d);
      const vn = this.v.dot(_d) / (this.max * this.max);
      if (vn > 0) this.v.addScaledVector(_d, -vn);
    }
    par.getWorldQuaternion(_q).invert();
    _d.applyQuaternion(_q);
    if (this.debugLag) _d.copy(this.debugLag);   // tuning aid: pin the lag to inspect the deformation
    this.lag.copy(_d);
    // what shows is a soft-saturated version of the lag: big moves round off instead of clipping
    const ll = _d.length();
    if (ll > 1e-6) _d.multiplyScalar((this.soft * Math.tanh(ll / this.soft)) / ll);
    const lx = _d.x * this.axis[0] * gain, ly = _d.y * this.axis[1] * gain, lz = _d.z * this.axis[2] * gain;
    const dk = gain > 0 ? Math.min(1, gain) : 0;
    b.position.set(this.rest.x + this.drive.x * dk + lx * this.move, this.rest.y + this.drive.y * dk + ly * this.move, this.rest.z + this.drive.z * dk + lz * this.move);
    _e.set(-this.front * ly * this.tilt[0], this.front * lx * this.tilt[1], 0, 'YXZ');
    b.quaternion.setFromEuler(_e);
    // hanging low stretches, bouncing up squashes (volume roughly kept)
    const sy = 1 - Math.max(-1, Math.min(1, ly / this.soft)) * this.squash;
    const sx = 1 / Math.sqrt(sy);
    const sz = this.size || 1;   // chosen build (customiser): scales the soft part about its root
    b.scale.set(sx * sz, sy * sz, sx * sz);
  }
}
