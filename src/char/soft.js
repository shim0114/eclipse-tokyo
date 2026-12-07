// Verlet strand system for hair, ribbons and cloth panels. One mesh per system.
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t = new THREE.Vector3(), _n = new THREE.Vector3(), _bi = new THREE.Vector3();
const _m3 = new THREE.Matrix3();

// strand spec: { bone, rest:[Vector3...] (bone-local), normal: Vector3 (bone-local, outward), width, thick,
//   profile(t)->widthScale, stiff0, stiff1, damping, gravity, radius }
export class SoftSystem {
  constructor(strands, material, opt = {}) {
    this.strands = strands;
    this.ring = opt.ring || 8;
    this.gravity = opt.gravity !== undefined ? opt.gravity : -9.0;
    this.colliders = opt.colliders || [];
    this.wind = new THREE.Vector3();
    this.time = 0;
    let nv = 0, ni = 0;
    for (const s of strands) {
      s.n = s.rest.length;
      s.pos = s.rest.map(() => new THREE.Vector3());
      s.prev = s.rest.map(() => new THREE.Vector3());
      s.tgt = s.rest.map(() => new THREE.Vector3());
      s.seg = [];
      for (let i = 1; i < s.n; i++) s.seg.push(s.rest[i].distanceTo(s.rest[i - 1]));
      s.vOff = nv;
      nv += s.n * this.ring + 1;
      ni += (s.n - 1) * this.ring * 6 + this.ring * 3;
      s.wN = new THREE.Vector3();
      s.seed = Math.random() * 100;
    }
    this.positions = new Float32Array(nv * 3);
    this.normals = new Float32Array(nv * 3);
    const data = new Float32Array(nv * 4);
    const index = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
    let ii = 0;
    const R = this.ring;
    strands.forEach((s, si) => {
      for (let i = 0; i < s.n; i++) for (let j = 0; j < R; j++) {
        const v = s.vOff + i * R + j;
        const th = (j / R) * Math.PI * 2;
        data[v * 4] = i / (s.n - 1);
        data[v * 4 + 1] = Math.cos(th) < -0.15 ? 1 : 0; // inner side flag
        data[v * 4 + 2] = s.outline !== undefined ? s.outline : 1;
        data[v * 4 + 3] = Math.sin(th);
      }
      const tip = s.vOff + s.n * R;
      data[tip * 4] = 1; data[tip * 4 + 1] = 0; data[tip * 4 + 2] = s.outline !== undefined ? s.outline : 1; data[tip * 4 + 3] = 0;
      for (let i = 0; i < s.n - 1; i++) for (let j = 0; j < R; j++) {
        const a = s.vOff + i * R + j, b = s.vOff + i * R + (j + 1) % R, c = a + R, d = b + R;
        index[ii++] = a; index[ii++] = b; index[ii++] = c; index[ii++] = b; index[ii++] = d; index[ii++] = c;
      }
      for (let j = 0; j < R; j++) { index[ii++] = s.vOff + (s.n - 1) * R + j; index[ii++] = s.vOff + (s.n - 1) * R + (j + 1) % R; index[ii++] = tip; }
    });
    const geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.positions, 3); this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.nrmAttr = new THREE.BufferAttribute(this.normals, 3); this.nrmAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.posAttr);
    geo.setAttribute('normal', this.nrmAttr);
    geo.setAttribute('aData', new THREE.BufferAttribute(data, 4));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    this.geometry = geo;
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.inited = false;
    this.acc = 0;
  }
  _targets() {
    for (const s of this.strands) {
      const mw = s.bone.matrixWorld;
      for (let i = 0; i < s.n; i++) s.tgt[i].copy(s.rest[i]).applyMatrix4(mw);
      // optional second anchor: the lower part of long hair follows the torso instead of swinging with every head turn
      if (s.bone2) { const m2 = s.bone2.matrixWorld; for (let i = 0; i < s.n; i++) { const w = s.w2[i]; if (w > 0) s.tgt[i].lerp(_v.copy(s.rest2[i]).applyMatrix4(m2), w); } }
      _m3.setFromMatrix4(mw);
      s.wN.copy(s.normal).applyMatrix3(_m3).normalize();
    }
  }
  reset() {
    this._targets();
    for (const s of this.strands) for (let i = 0; i < s.n; i++) { s.pos[i].copy(s.tgt[i]); s.prev[i].copy(s.tgt[i]); }
    this.inited = true;
    this._write();
  }
  // teleport-safe translation of all nodes
  shift(dx, dy, dz) {
    for (const s of this.strands) for (let i = 0; i < s.n; i++) { s.pos[i].x += dx; s.pos[i].y += dy; s.pos[i].z += dz; s.prev[i].x += dx; s.prev[i].y += dy; s.prev[i].z += dz; }
  }
  update(dt) {
    if (!this.inited) { this.reset(); return; }
    this._targets();
    this.acc += Math.min(dt, 0.05);
    const H = 1 / 60;
    let steps = 0;
    while (this.acc >= H && steps < 3) { this._step(H); this.acc -= H; steps++; }
    if (steps === 3) this.acc = 0;
    this._write();
  }
  _step(h) {
    this.time += h;
    const g = this.gravity * h * h;
    const cols = this.colliders;
    for (const s of this.strands) {
      const damp = s.damping !== undefined ? s.damping : 0.92;
      const gs = s.gravityScale !== undefined ? s.gravityScale : 1;
      s.pos[0].copy(s.tgt[0]); s.prev[0].copy(s.tgt[0]);
      const pin = s.pin || 1;
      for (let i = 1; i < s.n; i++) {
        const p = s.pos[i], q = s.prev[i];
        if (i < pin) { p.copy(s.tgt[i]); q.copy(p); continue; }
        const vx = (p.x - q.x) * damp, vy = (p.y - q.y) * damp, vz = (p.z - q.z) * damp;
        q.copy(p);
        const wv = Math.sin(this.time * 1.7 + s.seed + i * 0.35) * 0.5 + 0.5;
        p.x += vx + this.wind.x * h * h * wv; p.y += vy + g * gs + this.wind.y * h * h * wv; p.z += vz + this.wind.z * h * h * wv;
        // shape memory
        const t = i / (s.n - 1);
        const k = s.stiff1 + (s.stiff0 - s.stiff1) * Math.pow(1 - t, s.stiffPow || 2.5);
        p.x += (s.tgt[i].x - p.x) * k; p.y += (s.tgt[i].y - p.y) * k; p.z += (s.tgt[i].z - p.z) * k;
      }
      for (let it = 0; it < 2; it++) {
        for (let i = Math.max(1, pin); i < s.n; i++) {
          const p = s.pos[i], a = s.pos[i - 1];
          _v.subVectors(p, a);
          const l = _v.length() || 1e-6;
          p.copy(a).addScaledVector(_v, s.seg[i - 1] / l);
        }
        // collisions
        const rad = s.radius || 0.012;
        for (let i = Math.max(1, pin); i < s.n; i++) {
          const p = s.pos[i];
          for (let c = 0; c < cols.length; c++) {
            const col = cols[c];
            const dx = p.x - col.w.x, dy = p.y - col.w.y, dz = p.z - col.w.z;
            const rr = col.r + rad;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < rr * rr && d2 > 1e-10) {
              const d = Math.sqrt(d2), f = (rr - d) / d;
              p.x += dx * f; p.y += dy * f; p.z += dz * f;
            }
          }
          if (this.floorY !== undefined && p.y < this.floorY + rad) p.y = this.floorY + rad;
        }
      }
    }
  }
  updateColliders() {
    for (const c of this.colliders) c.w.copy(c.local).applyMatrix4(c.bone.matrixWorld);
  }
  _write() {
    const R = this.ring, P = this.positions, N = this.normals;
    for (const s of this.strands) {
      const n = s.n;
      for (let i = 0; i < n; i++) {
        const p = s.pos[i];
        if (i === 0) _t.subVectors(s.pos[1], s.pos[0]);
        else if (i === n - 1) _t.subVectors(s.pos[n - 1], s.pos[n - 2]);
        else _t.subVectors(s.pos[i + 1], s.pos[i - 1]);
        _t.normalize();
        // outward normal: strand's world normal, orthogonalised
        _n.copy(s.wN).addScaledVector(_t, -s.wN.dot(_t));
        if (_n.lengthSq() < 1e-6) _n.set(0, 0, -1);
        _n.normalize();
        _bi.crossVectors(_t, _n);
        const t = i / (n - 1);
        const ws = s.profile ? s.profile(t) : 1;
        const hw = s.width * 0.5 * ws, ht = s.thick * 0.5 * (s.thickProfile ? s.thickProfile(t) : Math.min(1, ws * 1.2));
        for (let j = 0; j < R; j++) {
          const th = (j / R) * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
          const v = (s.vOff + i * R + j) * 3;
          P[v] = p.x + _n.x * c * ht + _bi.x * sn * hw; P[v + 1] = p.y + _n.y * c * ht + _bi.y * sn * hw; P[v + 2] = p.z + _n.z * c * ht + _bi.z * sn * hw;
          let nx = _n.x * c * hw + _bi.x * sn * ht, ny = _n.y * c * hw + _bi.y * sn * ht, nz = _n.z * c * hw + _bi.z * sn * ht;
          const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
          N[v] = nx / l; N[v + 1] = ny / l; N[v + 2] = nz / l;
        }
        if (i === n - 1) {
          const v = (s.vOff + n * R) * 3;
          const ext = s.tipExt !== undefined ? s.tipExt : 0.012;
          P[v] = p.x + _t.x * ext; P[v + 1] = p.y + _t.y * ext; P[v + 2] = p.z + _t.z * ext;
          N[v] = _t.x; N[v + 1] = _t.y; N[v + 2] = _t.z;
        }
      }
    }
    this.posAttr.needsUpdate = true; this.nrmAttr.needsUpdate = true;
  }
}
