// Verlet strand system for hair, ribbons and cloth panels. One mesh per system.
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t = new THREE.Vector3(), _n = new THREE.Vector3(), _bi = new THREE.Vector3();
const _m3 = new THREE.Matrix3();

// strand spec: { bone, rest:[Vector3...] (bone-local), normal: Vector3 (bone-local, outward), width, thick,
//   profile(t)->widthScale, stiff0, stiff1, damping, gravity, radius }
//   carry (0..1): how far the air round her goes with her — the drag on the strand is reckoned against air moving at that
//     share of the strand's own anchor (0, the default: still air — at a run the strand streams out behind; 1: it hangs
//     as if she stood still);
//   bend: the most one link may turn from the link before it (radians) — cloth of some body curls, it does not fold;
//   keep: { point, normal } (bone-local) — the strand stays on the side of that plane its normal points to;
//   side: { axis (bone-local), k } — shape memory of its own along that axis, on top of stiff0..stiff1, and what it lies
//     on pushes it out across that axis only: cloth with some width swings to and fro and rides up over a thigh, it does
//     not slip sideways off what it hangs on;
//   sheet: { mate, span, half(t), off(x, t) } — this strand and its mate are the two lines one sheet of cloth is hung
//     on, held `span` apart row by row; the sheet is drawn across both, `half(t)` wide to each side of their middle, its
//     section lifted by off(x, t) at x across (so it can lie round a body); the mate draws nothing of its own.
// opt.strandId: number the strands for the shader (aData.w carries 4 x the strand's number on top of where-across, -1..1).
// opt.sNormal (0..1): also write a shading normal (aSN) turned that far from the lock's own round toward the way the whole
//   lock faces — the locks of a head of hair then shade as broad planes, as they are painted, not as a row of tubes.
export class SoftSystem {
  constructor(strands, material, opt = {}) {
    this.strands = strands;
    this.ring = opt.ring || 8;
    this.gravity = opt.gravity !== undefined ? opt.gravity : -9.0;
    this.colliders = opt.colliders || [];
    this.wind = new THREE.Vector3();
    this.hz=opt.hz||60;
    this.time = 0;
    let nv = 0, ni = 0;
    for (const s of strands) {
      s.n = s.rest.length;
      s.pos = s.rest.map(() => new THREE.Vector3());
      s.prev = s.rest.map(() => new THREE.Vector3());
      s.tgt = s.rest.map(() => new THREE.Vector3());
      // Store adjacent solved/root poses separately. Only substeps write to tgt.
      if(this.hz>60){s.lastRoot=s.tgt.map(v=>v.clone());s.goal=s.tgt.map(v=>v.clone());}
      s.seg = [];
      for (let i = 1; i < s.n; i++) s.seg.push(s.rest[i].distanceTo(s.rest[i - 1]));
      s.vOff = nv;
      nv += s.n * this.ring + 1;
      ni += (s.n - 1) * this.ring * 6 + this.ring * 3;
      s.wN = new THREE.Vector3();
      s.seed = Math.random() * 100;
      if (s.carry) { s.tp = s.rest.map(() => new THREE.Vector3()); s.dv = s.rest.map(() => new THREE.Vector3()); }
      if (s.keep) { s.kP = new THREE.Vector3(); s.kN = new THREE.Vector3(); }
      if (s.side) s.wS = new THREE.Vector3();
      if (s.sheet) s.sheet.mate.mateOf = s;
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
        data[v * 4 + 2] = (s.outline !== undefined ? s.outline : 1) * (s.outlineProfile ? s.outlineProfile(i / (s.n - 1)) : 1);      // (outlineProfile: a lock that rises out of a surface has no line round it where it does)
        data[v * 4 + 3] = Math.sin(th) + (opt.strandId ? 4 * si : 0);
      }
      const tip = s.vOff + s.n * R;
      data[tip * 4] = 1; data[tip * 4 + 1] = 0; data[tip * 4 + 2] = s.outline !== undefined ? s.outline : 1; data[tip * 4 + 3] = opt.strandId ? 4 * si : 0;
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
    this.flat = opt.sNormal || 0;
    if (this.flat) { this.sn = new Float32Array(nv * 3); this.snAttr = new THREE.BufferAttribute(this.sn, 3); this.snAttr.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aSN', this.snAttr); }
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
      if (s.tp) for (let i = 0; i < s.n; i++) s.tp[i].copy(s.tgt[i]);
      // Stage a close-up in the moving head frame. Move current AND previous
      // positions by the same amount, retaining the incoming physical velocity.
      // The free tip travels less with the head, preserving overlap.
      const transfer=this.transport || 0;
      if(transfer && this.inited){
        if(!s.from)s.from=s.tgt.map(v=>v.clone());
        for(let i=0;i<s.n;i++)s.from[i].copy(s.tgt[i]);
      }
      for (let i = 0; i < s.n; i++) s.tgt[i].copy(s.rest[i]).applyMatrix4(mw);
      // optional second anchor: the lower part of long hair follows the torso instead of swinging with every head turn
      if (s.bone2) { const m2 = s.bone2.matrixWorld; for (let i = 0; i < s.n; i++) { const w = s.w2[i]; if (w > 0) s.tgt[i].lerp(_v.copy(s.rest2[i]).applyMatrix4(m2), w); } }
      if (this.portrait && !s.faceLock) {
        // Let the wave run down to the tips with a small phase offset
        // between locks. The solver still supplies inertia and collision.
        for (let i = s.pin || 1; i < s.n; ++i) {
          const t = i/(s.n-1), wave = Math.sin(this.time*8 - 4*t + .6*Math.sin(s.seed));
          s.tgt[i].addScaledVector(this.wind,this.portrait*t*t*(.05+.012*wave));
        }
      }
      if(transfer && this.inited)for(let i=0;i<s.n;i++){
        const t=i/(s.n-1), w=transfer*(.99-.19*t*t);
        _v.subVectors(s.tgt[i],s.from[i]).multiplyScalar(w);
        s.pos[i].add(_v);s.prev[i].add(_v);
        if(s.lastRoot)s.lastRoot[i].add(_v);
        if(s.tp)s.tp[i].add(_v);
      }
      _m3.setFromMatrix4(mw);
      s.wN.copy(s.normal).applyMatrix3(_m3).normalize();
      if (s.keep) { s.kP.copy(s.keep.point).applyMatrix4(mw); s.kN.copy(s.keep.normal).applyMatrix3(_m3).normalize(); }
      if (s.side) s.wS.copy(s.side.axis).applyMatrix3(_m3).normalize();
      if (s.center) (s.wC || (s.wC = new THREE.Vector3())).copy(s.center).applyMatrix4(mw);
    }
  }
  reset() {
    this._targets();
    for (const s of this.strands) for (let i = 0; i < s.n; i++) { s.pos[i].copy(s.tgt[i]); s.prev[i].copy(s.tgt[i]); if (s.tp) { s.tp[i].copy(s.tgt[i]); s.dv[i].set(0, 0, 0); } }
    this.acc=0;
    if(this.hz>60)for(const strand of this.strands)strand.lastRoot.forEach((v,i)=>v.copy(strand.tgt[i]));
    this.inited = true;
    this._write();
  }
  // teleport-safe translation of all nodes
  shift(dx, dy, dz) {
    if(this.hz>60)for(const s of this.strands)for(const p of s.lastRoot)p.set(p.x+dx,p.y+dy,p.z+dz);
    for (const s of this.strands) for (let i = 0; i < s.n; i++) { s.pos[i].x += dx; s.pos[i].y += dy; s.pos[i].z += dz; s.prev[i].x += dx; s.prev[i].y += dy; s.prev[i].z += dz; if (s.tp) { s.tgt[i].x += dx; s.tgt[i].y += dy; s.tgt[i].z += dz; } }
  }
  update(dt) {
    if (!this.inited) { this.reset(); return; }
    this._targets();
    const H=1/this.hz, span=Math.max(0,Math.min(dt,.05)), residue=this.acc;
    this.acc+=span;
    const fine=this.hz>60;
    if(fine)for(const s of this.strands)for(let i=0;i<s.n;i++)s.goal[i].copy(s.tgt[i]);
    // how far each strand's anchor goes in one step (for `carry`)
    const perStep = H / Math.max(dt, 1 / 240);
    for (const s of this.strands) if (s.tp) for (let i = 0; i < s.n; i++) { const d = s.dv[i].subVectors(s.tgt[i], s.tp[i]).multiplyScalar(perStep); if (d.lengthSq() > 1) d.set(0, 0, 0); }      // (a jump of the anchor is no wind)
    let steps = 0;
    while(this.acc>=H&&steps<Math.ceil(.05*this.hz)){
      if(fine){
        const a=Math.min(1,Math.max(0,((steps+1)*H-residue)/Math.max(span,1e-8)));
        for(const s of this.strands)for(let i=0;i<s.n;i++)s.tgt[i].lerpVectors(s.lastRoot[i],s.goal[i],a);
      }
      this._step(H);this.acc-=H;steps++;
    }
    if(fine)for(const s of this.strands)for(let i=0;i<s.n;i++){
      s.tgt[i].copy(s.goal[i]);s.lastRoot[i].copy(s.goal[i]);
    }
    this._write();
    this.portrait = 0;
  }
  _step(h) {
    this.time += h;
    const g = this.gravity * h * h;
    for (const s of this.strands) {
      const damp=Math.pow((s.damping??.92)*(1-.075*(this.transport||0)),h*60);
      const gs = s.gravityScale !== undefined ? s.gravityScale : 1;
      s.prev[0].copy(this.followPose ? s.pos[0] : s.tgt[0]); s.pos[0].copy(s.tgt[0]);
      const pin = s.pin || 1, ca = s.carry || 0;
      for (let i = 1; i < s.n; i++) {
        const p = s.pos[i], q = s.prev[i];
        if (i < pin) { q.copy(this.followPose ? p : s.tgt[i]); p.copy(s.tgt[i]); continue; }
        let vx = (p.x - q.x) * damp, vy = (p.y - q.y) * damp, vz = (p.z - q.z) * damp;
        if (ca) { const d = s.dv[i], k = ca * (1 - damp); vx += d.x * k; vy += d.y * k; vz += d.z * k; }      // (drag against air that goes with her)
        q.copy(p);
        const wv = Math.sin(this.time*1.73-i*.186+.82*Math.sin(s.seed))*.312+.537+.15*Math.sin(this.time*4.21+s.seed-i*.361);
        p.x += vx + this.wind.x * h * h * wv; p.y += vy + g * gs + this.wind.y * h * h * wv; p.z += vz + this.wind.z * h * h * wv;
        // shape memory
        const t = i / (s.n - 1);
        const strength=s.stiff1+(s.stiff0-s.stiff1)*Math.pow(1-t,s.stiffPow||2.5);
        // During the portrait whip pan the front locks should trail the jaw,
        // without their tips snapping back across the mouth and eyes.
        const guide = s.faceLock ? .018 + .112*t*t : .018;
        const k=(strength+guide*(this.transport||0)*(1-strength))*(h*60)**2;
        p.x += (s.tgt[i].x - p.x) * k; p.y += (s.tgt[i].y - p.y) * k; p.z += (s.tgt[i].z - p.z) * k;
        if (s.wS) { const a = s.wS, d = ((s.tgt[i].x - p.x) * a.x + (s.tgt[i].y - p.y) * a.y + (s.tgt[i].z - p.z) * a.z) * s.side.k; p.x += a.x * d; p.y += a.y * d; p.z += a.z * d; }
      }
      this._solve(s); this._solve(s);
      if (this.portrait) this._guidePortrait(s);
    }
    // the two lines of a sheet, held their width apart
    for (const s of this.strands) {
      if (!s.sheet) continue;
      const m = s.sheet.mate, w = s.sheet.span;
      for (let it = 0; it < 2; it++) {
        for (let i = Math.max(1, s.pin || 1); i < s.n; i++) {
          const a = s.pos[i], b = m.pos[i];
          _v.subVectors(b, a);
          const l = _v.length() || 1e-6, f = 0.5 * (l - w) / l;
          a.addScaledVector(_v, f); b.addScaledVector(_v, -f);
        }
        this._solve(s); this._solve(m);
      }
    }
  }
  // During the portrait the cheek and raised shoulder can pinch a front
  // lock, kicking the free end over the eyes. Give each link an expanding
  // envelope around its two-anchor target. Damp excess velocity once it
  // reaches that envelope. Rear locks can still fan out behind the turn.
  _guidePortrait(s) {
    for (let i = s.pin || 1; i < s.n; ++i) {
      const t = i / (s.n-1), reach = s.faceLock ? .016+.063*t*t : .031+.114*t*t;
      const p = s.pos[i], d = p.distanceToSquared(s.tgt[i]);
      if (d <= reach*reach) continue;
      const pull = this.portrait*(1-reach/Math.sqrt(d));
      p.lerp(s.tgt[i],pull);
      s.prev[i].lerp(p,Math.min(.88,pull*2.1));
    }
  }
  // one pass: each link its length, no link turned too far from the one before it, nothing inside what it lies on
  _solve(s) {
    const cols = this.colliders, pin = Math.max(1, s.pin || 1), rad = s.radius || 0.012;
    const cb = s.bend ? Math.cos(s.bend) : -2, sb = s.bend ? Math.sin(s.bend) : 0;
    for (let i = pin; i < s.n; i++) {
      const p = s.pos[i], a = s.pos[i - 1];
      _v.subVectors(p, a);
      const l = _v.length() || 1e-6;
      _v.multiplyScalar(1 / l);
      if (cb > -1 && i >= 2) {
        _a.subVectors(a, s.pos[i - 2]).normalize();
        const c = _v.dot(_a);
        if (c < cb) {
          _b.copy(_v).addScaledVector(_a, -c);
          if (_b.lengthSq() < 1e-10) _b.copy(s.wN).addScaledVector(_a, -s.wN.dot(_a));
          _b.normalize();
          _v.copy(_a).multiplyScalar(cb).addScaledVector(_b, sb);
        }
      }
      p.copy(a).addScaledVector(_v, s.seg[i - 1]);
    }
    for (let i = pin; i < s.n; i++) {
      const p = s.pos[i];
      for (let c = 0; c < cols.length; c++) {
        const col = cols[c];
        const dx = p.x - col.w.x, dy = p.y - col.w.y, dz = p.z - col.w.z;
        const rr = col.r + rad;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < rr * rr && d2 > 1e-10) {
          if (s.wS) {
            // (cloth with some width is pushed out the way it faces, not along itself: it rides up over a thigh, it
            // does not slip off the side of it — out, then, across the side axis only)
            const a = s.wS, al = dx * a.x + dy * a.y + dz * a.z;
            let ux = dx - a.x * al, uy = dy - a.y * al, uz = dz - a.z * al, ul = Math.sqrt(ux * ux + uy * uy + uz * uz);
            if (ul < 1e-6) { ux = s.wN.x; uy = s.wN.y; uz = s.wN.z; ul = 0; } else { ux /= ul; uy /= ul; uz /= ul; }
            const f = Math.sqrt(Math.max(0, rr * rr - al * al)) - ul;
            p.x += ux * f; p.y += uy * f; p.z += uz * f;
          } else {
            const d = Math.sqrt(d2), f = (rr - d) / d;
            p.x += dx * f; p.y += dy * f; p.z += dz * f;
          }
        }
      }
      if (s.kN) { const d = (p.x - s.kP.x) * s.kN.x + (p.y - s.kP.y) * s.kN.y + (p.z - s.kP.z) * s.kN.z; if (d < 0) p.addScaledVector(s.kN, -d); }
      if (this.floorY !== undefined && p.y < this.floorY + rad) p.y = this.floorY + rad;
    }
  }
  updateColliders() {
    for (const c of this.colliders) c.w.copy(c.local).applyMatrix4(c.bone.matrixWorld);
  }
  // Draw the free part relative to the last pin. The two solved states advance on a fixed clock, while the scalp,
  // shoulders and belt can move at any refresh rate. A new pose must carry the entire strand between ticks.
  // Keep these points out of the integrator so no energy is added by the extra presentations of a frame.
  _followPose() {
    const alpha = Math.min(1, this.acc * this.hz);
    for (const s of this.strands) {
      const p = (s.pin || 1) - 1;
      const render = s.render || (s.render = s.pos.map(() => new THREE.Vector3()));
      _a.lerpVectors(s.prev[p], s.pos[p], alpha);
      _b.subVectors(s.tgt[p], _a);
      for (let i = 0; i <= p; ++i) render[i].copy(s.tgt[i]);
      for (let i = p + 1; i < s.n; ++i) {
        const v = render[i].lerpVectors(s.prev[i], s.pos[i], alpha).add(_b);
        if (this.floorY !== undefined) v.y = Math.max(this.floorY + (s.radius || .012), v.y);
      }
      if (this.portrait) {
        // Filter the silhouette, never the solver's history. The pin and
        // trailing end retain their full excursion across all refresh rates.
        const span = Math.max(2,Math.floor(s.n*.106));
        for (let i = p+1; i < s.n-1; i++) {
          const n = Math.min(span,i-p,s.n-i-1);
          _v.lerpVectors(render[i-n],render[i+n],.5);
          render[i].lerp(_v,.53*this.portrait);
        }
      }
    }
  }
  _write() {
    if (this.followPose) this._followPose();
    const R = this.ring, P = this.positions, N = this.normals, SN = this.sn, F = this.flat;
    for (const s of this.strands) {
      const n = s.n, points = s.render || s.pos;
      if (s.mateOf) {      // (its sheet is drawn by the other line: nothing here)
        const p = points[0], e = (s.vOff + n * R + 1) * 3;
        for (let v = s.vOff * 3; v < e; v += 3) { P[v] = p.x; P[v + 1] = p.y; P[v + 2] = p.z; N[v] = 0; N[v + 1] = 1; N[v + 2] = 0; }
        continue;
      }
      if (s.sheet) { this._writeSheet(s); continue; }
      for (let i = 0; i < n; i++) {
        const p = points[i];
        if (i === 0) _t.subVectors(points[1], points[0]);
        else if (i === n - 1) _t.subVectors(points[n - 1], points[n - 2]);
        else _t.subVectors(points[i + 1], points[i - 1]);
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
          if (SN) {
            const k = c > -0.15 ? F : 0; let ax = N[v] * (1 - k) + _n.x * k, ay = N[v + 1] * (1 - k) + _n.y * k, az = N[v + 2] * (1 - k) + _n.z * k;
            // (round: where the lock lies on a round thing — hair on the skull — it is shaded as part of it: its normal is
            // that of the sphere about `center`, wholly so at the root and less along the first `round` places)
            if (s.wC && i < s.round) { let rx = P[v] - s.wC.x, ry = P[v + 1] - s.wC.y, rz = P[v + 2] - s.wC.z; const rl = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1, al0 = Math.sqrt(ax * ax + ay * ay + az * az) || 1, m = 1 - i / s.round, q = m * m * (3 - 2 * m); ax = (ax / al0) * (1 - q) + (rx / rl) * q; ay = (ay / al0) * (1 - q) + (ry / rl) * q; az = (az / al0) * (1 - q) + (rz / rl) * q; }
            const al = Math.sqrt(ax * ax + ay * ay + az * az) || 1; SN[v] = ax / al; SN[v + 1] = ay / al; SN[v + 2] = az / al;
          }
        }
        if (i === n - 1) {
          const v = (s.vOff + n * R) * 3;
          const ext = s.tipExt !== undefined ? s.tipExt : 0.012;
          P[v] = p.x + _t.x * ext; P[v + 1] = p.y + _t.y * ext; P[v + 2] = p.z + _t.z * ext;
          N[v] = _t.x; N[v + 1] = _t.y; N[v + 2] = _t.z;
          if (SN) { SN[v] = _n.x; SN[v + 1] = _n.y; SN[v + 2] = _n.z; }
        }
      }
    }
    this.posAttr.needsUpdate = true; this.nrmAttr.needsUpdate = true; if (this.snAttr) this.snAttr.needsUpdate = true;
  }
  // A sheet hung on two lines: at each row its middle is the middle of the two, it lies across from one to the other (so
  // it can turn — one side lifted on a knee, the other hanging), and its section is what sheet.off makes of it.
  _writeSheet(s) {
    const R = this.ring, P = this.positions, N = this.normals, n = s.n, m = s.sheet.mate, sh = s.sheet, A = s.render || s.pos, B = m.render || m.pos;
    for (let i = 0; i < n; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
      _t.set(A[i1].x + B[i1].x - A[i0].x - B[i0].x, A[i1].y + B[i1].y - A[i0].y - B[i0].y, A[i1].z + B[i1].z - A[i0].z - B[i0].z).normalize();
      // across: from one line to the other, squared to the way the sheet runs — and turned so that it and the sheet's
      // outward face keep the hand the single strands have (across = along x outward)
      _bi.subVectors(B[i], A[i]); _bi.addScaledVector(_t, -_bi.dot(_t));
      if (_bi.lengthSq() < 1e-10) _bi.crossVectors(_t, s.wN);
      _bi.normalize();
      _n.crossVectors(_bi, _t);
      if (_n.dot(s.wN) < 0) { _n.negate(); _bi.negate(); }
      const cx = (A[i].x + B[i].x) * 0.5, cy = (A[i].y + B[i].y) * 0.5, cz = (A[i].z + B[i].z) * 0.5;
      const t = i / (n - 1), hw = sh.half(t), ht = s.thick * 0.5;
      for (let j = 0; j < R; j++) {
        const th = (j / R) * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th), x = sn * hw;
        const o = sh.off(x, t), sl = (sh.off(x + 0.002, t) - sh.off(x - 0.002, t)) / 0.004, up = c * ht + o;
        const v = (s.vOff + i * R + j) * 3;
        P[v] = cx + _n.x * up + _bi.x * x; P[v + 1] = cy + _n.y * up + _bi.y * x; P[v + 2] = cz + _n.z * up + _bi.z * x;
        const fx = _n.x - _bi.x * sl, fy = _n.y - _bi.y * sl, fz = _n.z - _bi.z * sl;
        let nx = fx * c * hw + _bi.x * sn * ht, ny = fy * c * hw + _bi.y * sn * ht, nz = fz * c * hw + _bi.z * sn * ht;
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        N[v] = nx / l; N[v + 1] = ny / l; N[v + 2] = nz / l;
      }
      if (i === n - 1) { const v = (s.vOff + n * R) * 3, o = sh.off(0, 1); P[v] = cx + _n.x * o; P[v + 1] = cy + _n.y * o; P[v + 2] = cz + _n.z * o; N[v] = _t.x; N[v + 1] = _t.y; N[v + 2] = _t.z; }
    }
  }
}
