// Signed-distance-field modelling + naive surface-nets mesher.
// Characters are sculpted from smooth-blended primitives and meshed at load time.

const T_SPHERE = 0, T_ELLIPSOID = 1, T_RCONE = 2, T_BOX = 3, T_FN = 4;

function rotMatInv(e) {
  // euler XYZ (radians) -> inverse (transpose) rotation matrix as 9 numbers (row major of R^T)
  const [x, y, z] = e;
  const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), ee = Math.cos(z), f = Math.sin(z);
  // R = Rx * Ry * Rz (three.js 'XYZ')
  const m00 = c * ee, m01 = -c * f, m02 = d;
  const m10 = a * f + b * ee * d, m11 = a * ee - b * f * d, m12 = -b * c;
  const m20 = b * f - a * ee * d, m21 = b * ee + a * f * d, m22 = a * c;
  // transpose
  return [m00, m10, m20, m01, m11, m21, m02, m12, m22];
}

export class SDF {
  constructor() {
    this.prims = [];
    this.post = null; // (x,y,z,d) => d'
    this.maxK = 0.02;
    this.slack = 0.012;
  }
  _add(p, o) {
    p.k = o && o.k !== undefined ? o.k : 0.02;
    p.op = o && o.op ? o.op : 0; // 0 union, 1 subtract, 2 intersect
    p.bone = o && o.bone !== undefined ? o.bone : 0;
    p.tag = o && o.tag !== undefined ? o.tag : 0;
    if (p.k > this.maxK) this.maxK = p.k;
    this.prims.push(p);
    return p;
  }
  sphere(c, r, o) {
    return this._add({ t: T_SPHERE, cx: c[0], cy: c[1], cz: c[2], r, bx: c[0], by: c[1], bz: c[2], br: r }, o);
  }
  ellipsoid(c, r, o) {
    const m = o && o.rot ? rotMatInv(o.rot) : null;
    return this._add({
      t: T_ELLIPSOID, cx: c[0], cy: c[1], cz: c[2], rx: r[0], ry: r[1], rz: r[2], m,
      bx: c[0], by: c[1], bz: c[2], br: Math.max(r[0], r[1], r[2]),
    }, o);
  }
  rcone(a, b, r1, r2, o) {
    const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
    const l2 = bax * bax + bay * bay + baz * baz;
    const rr = r1 - r2;
    return this._add({
      t: T_RCONE, ax: a[0], ay: a[1], az: a[2], bax, bay, baz, l2, rr, a2: l2 - rr * rr, il2: 1 / l2, r1, r2,
      bx: (a[0] + b[0]) / 2, by: (a[1] + b[1]) / 2, bz: (a[2] + b[2]) / 2, br: Math.sqrt(l2) / 2 + Math.max(r1, r2),
    }, o);
  }
  box(c, half, round, o) {
    const m = o && o.rot ? rotMatInv(o.rot) : null;
    return this._add({
      t: T_BOX, cx: c[0], cy: c[1], cz: c[2], hx: half[0], hy: half[1], hz: half[2], rd: round || 0, m,
      bx: c[0], by: c[1], bz: c[2], br: Math.hypot(half[0], half[1], half[2]) + (round || 0),
    }, o);
  }
  // arbitrary distance function f(x,y,z) with a bounding sphere (centre c, radius r)
  fn(f, c, r, o) {
    return this._add({ t: T_FN, f, bx: c[0], by: c[1], bz: c[2], br: r }, o);
  }
  static primDist(p, x, y, z) {
    switch (p.t) {
      case T_FN: return p.f(x, y, z);
      case T_SPHERE: {
        const dx = x - p.cx, dy = y - p.cy, dz = z - p.cz;
        return Math.sqrt(dx * dx + dy * dy + dz * dz) - p.r;
      }
      case T_ELLIPSOID: {
        let dx = x - p.cx, dy = y - p.cy, dz = z - p.cz;
        const m = p.m;
        if (m) {
          const qx = m[0] * dx + m[1] * dy + m[2] * dz, qy = m[3] * dx + m[4] * dy + m[5] * dz, qz = m[6] * dx + m[7] * dy + m[8] * dz;
          dx = qx; dy = qy; dz = qz;
        }
        const ax = dx / p.rx, ay = dy / p.ry, az = dz / p.rz;
        const k0 = Math.sqrt(ax * ax + ay * ay + az * az);
        const bx = ax / p.rx, by = ay / p.ry, bz = az / p.rz;
        const k1 = Math.sqrt(bx * bx + by * by + bz * bz);
        if (k1 < 1e-9) return -Math.min(p.rx, p.ry, p.rz);
        return k0 * (k0 - 1.0) / k1;
      }
      case T_RCONE: {
        const pax = x - p.ax, pay = y - p.ay, paz = z - p.az;
        const yy = pax * p.bax + pay * p.bay + paz * p.baz;
        const zz = yy - p.l2;
        const qx = pax * p.l2 - p.bax * yy, qy = pay * p.l2 - p.bay * yy, qz = paz * p.l2 - p.baz * yy;
        const x2 = qx * qx + qy * qy + qz * qz;
        const y2 = yy * yy * p.l2;
        const z2 = zz * zz * p.l2;
        const k = Math.sign(p.rr) * p.rr * p.rr * x2;
        if (Math.sign(zz) * p.a2 * z2 > k) return Math.sqrt(x2 + z2) * p.il2 - p.r2;
        if (Math.sign(yy) * p.a2 * y2 < k) return Math.sqrt(x2 + y2) * p.il2 - p.r1;
        return (Math.sqrt(x2 * p.a2 * p.il2) + yy * p.rr) * p.il2 - p.r1;
      }
      case T_BOX: {
        let dx = x - p.cx, dy = y - p.cy, dz = z - p.cz;
        const m = p.m;
        if (m) {
          const qx = m[0] * dx + m[1] * dy + m[2] * dz, qy = m[3] * dx + m[4] * dy + m[5] * dz, qz = m[6] * dx + m[7] * dy + m[8] * dz;
          dx = qx; dy = qy; dz = qz;
        }
        const ex = Math.abs(dx) - p.hx, ey = Math.abs(dy) - p.hy, ez = Math.abs(dz) - p.hz;
        const ox = Math.max(ex, 0), oy = Math.max(ey, 0), oz = Math.max(ez, 0);
        return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(ex, Math.max(ey, ez)), 0) - p.rd;
      }
    }
    return 1e9;
  }
  eval(x, y, z, list) {
    const prims = list || this.prims;
    let d = 1e9;
    for (let i = 0; i < prims.length; i++) {
      const p = prims[i];
      const di = SDF.primDist(p, x, y, z);
      const k = p.k;
      if (p.op === 0) {
        if (k > 0) {
          const h = Math.max(k - Math.abs(d - di), 0) / k;
          d = Math.min(d, di) - h * h * k * 0.25;
        } else d = Math.min(d, di);
      } else if (p.op === 1) {
        // smooth subtraction
        const nd = -di;
        if (k > 0) {
          const h = Math.max(k - Math.abs(d - nd), 0) / k;
          d = Math.max(d, nd) + h * h * k * 0.25;
        } else d = Math.max(d, nd);
      } else {
        if (k > 0) {
          const h = Math.max(k - Math.abs(d - di), 0) / k;
          d = Math.max(d, di) + h * h * k * 0.25;
        } else d = Math.max(d, di);
      }
    }
    if (this.post) d = this.post(x, y, z, d);
    return d;
  }
  // per-bone minimum distance (for skin weights). out: Float32Array(nBones)
  boneDists(x, y, z, out) {
    out.fill(1e9);
    const prims = this.prims;
    for (let i = 0; i < prims.length; i++) {
      const p = prims[i];
      if (p.op !== 0 || p.bone < 0) continue;
      const di = SDF.primDist(p, x, y, z);
      if (di < out[p.bone]) out[p.bone] = di;
    }
  }
}

// Naive surface nets with coarse-block culling.
// returns { positions: Float32Array, normals: Float32Array, indices: Uint32Array }
export function meshSDF(sdf, bmin, bmax, h) {
  const B = 4;
  const nx = Math.ceil((bmax[0] - bmin[0]) / h / B) * B, ny = Math.ceil((bmax[1] - bmin[1]) / h / B) * B, nz = Math.ceil((bmax[2] - bmin[2]) / h / B) * B;
  const sx = nx + 1, sy = ny + 1, sz = nz + 1;
  const sxy = sx * sy;
  const vals = new Float32Array(sx * sy * sz).fill(NaN);
  const cxy = nx * ny;
  const cellVert = new Int32Array(nx * ny * nz).fill(-1);
  const nbx = nx / B, nby = ny / B, nbz = nz / B;
  const rb = B * h * 0.8661;
  const margin = sdf.maxK + sdf.slack;
  const blocks = [];
  const prims = sdf.prims;
  for (let bz = 0; bz < nbz; bz++) for (let by = 0; by < nby; by++) for (let bx = 0; bx < nbx; bx++) {
    const cx = bmin[0] + (bx + 0.5) * B * h, cy = bmin[1] + (by + 0.5) * B * h, cz = bmin[2] + (bz + 0.5) * B * h;
    // quick reject by bounding spheres
    const list = [];
    for (let i = 0; i < prims.length; i++) {
      const p = prims[i];
      const dx = cx - p.bx, dy = cy - p.by, dz = cz - p.bz;
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) - p.br < rb + margin) list.push(p);
    }
    if (!list.length) continue;
    const d = sdf.eval(cx, cy, cz, list);
    if (Math.abs(d) > rb * 1.3 + sdf.slack) continue;
    const i0 = bx * B, j0 = by * B, k0 = bz * B;
    for (let k = k0; k <= k0 + B; k++) for (let j = j0; j <= j0 + B; j++) {
      let idx = i0 + j * sx + k * sxy;
      for (let i = i0; i <= i0 + B; i++, idx++) {
        if (vals[idx] !== vals[idx]) vals[idx] = sdf.eval(bmin[0] + i * h, bmin[1] + j * h, bmin[2] + k * h, list);
      }
    }
    blocks.push({ i0, j0, k0, list });
  }
  // vertices
  let cap = 1 << 16;
  let pos = new Float32Array(cap * 3);
  let vBlock = new Int32Array(cap);
  let nv = 0;
  const cv = new Float32Array(8);
  const EA = [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3], EB = [1, 3, 3, 7, 5, 7, 7, 3, 4, 5, 6, 7];
  // corner index c: bit0 x, bit1 y, bit2 z ; edges listed as pairs differing in one bit
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let bi = 0; bi < blocks.length; bi++) {
    const { i0, j0, k0 } = blocks[bi];
    for (let k = k0; k < k0 + B; k++) for (let j = j0; j < j0 + B; j++) for (let i = i0; i < i0 + B; i++) {
      const base = i + j * sx + k * sxy;
      cv[0] = vals[base]; cv[1] = vals[base + 1]; cv[2] = vals[base + sx]; cv[3] = vals[base + sx + 1];
      cv[4] = vals[base + sxy]; cv[5] = vals[base + sxy + 1]; cv[6] = vals[base + sxy + sx]; cv[7] = vals[base + sxy + sx + 1];
      let mask = 0;
      for (let c = 0; c < 8; c++) if (cv[c] < 0) mask |= 1 << c;
      if (mask === 0 || mask === 255) continue;
      let ax = 0, ay = 0, az = 0, n = 0;
      for (let e = 0; e < 12; e++) {
        const a = EDGES[e][0], b = EDGES[e][1];
        const va = cv[a], vb = cv[b];
        if ((va < 0) === (vb < 0)) continue;
        const t = va / (va - vb);
        const axx = a & 1, ayy = (a >> 1) & 1, azz = (a >> 2) & 1;
        const bxx = b & 1, byy = (b >> 1) & 1, bzz = (b >> 2) & 1;
        ax += axx + (bxx - axx) * t; ay += ayy + (byy - ayy) * t; az += azz + (bzz - azz) * t; n++;
      }
      if (nv >= cap) {
        cap *= 2;
        const np = new Float32Array(cap * 3); np.set(pos); pos = np;
        const nb = new Int32Array(cap); nb.set(vBlock); vBlock = nb;
      }
      pos[nv * 3] = bmin[0] + (i + ax / n) * h; pos[nv * 3 + 1] = bmin[1] + (j + ay / n) * h; pos[nv * 3 + 2] = bmin[2] + (k + az / n) * h;
      vBlock[nv] = bi;
      cellVert[i + j * nx + k * cxy] = nv++;
    }
  }
  // quads
  let icap = nv * 6 + 64, ni = 0;
  let ind = new Uint32Array(icap);
  const pushQuad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (ni + 6 > icap) { icap *= 2; const n2 = new Uint32Array(icap); n2.set(ind); ind = n2; }
    if (flip) { ind[ni++] = a; ind[ni++] = c; ind[ni++] = b; ind[ni++] = a; ind[ni++] = d; ind[ni++] = c; }
    else { ind[ni++] = a; ind[ni++] = b; ind[ni++] = c; ind[ni++] = a; ind[ni++] = c; ind[ni++] = d; }
  };
  for (let bi = 0; bi < blocks.length; bi++) {
    const { i0, j0, k0 } = blocks[bi];
    for (let k = k0; k < k0 + B; k++) for (let j = j0; j < j0 + B; j++) for (let i = i0; i < i0 + B; i++) {
      const ci = i + j * nx + k * cxy;
      if (cellVert[ci] < 0) continue;
      const base = i + j * sx + k * sxy;
      const v0 = vals[base];
      // x edge
      if (j > 0 && k > 0) {
        const v1 = vals[base + 1];
        if ((v0 < 0) !== (v1 < 0)) pushQuad(cellVert[ci], cellVert[ci - nx], cellVert[ci - nx - cxy], cellVert[ci - cxy], !(v0 < 0));
      }
      // y edge
      if (i > 0 && k > 0) {
        const v1 = vals[base + sx];
        if ((v0 < 0) !== (v1 < 0)) pushQuad(cellVert[ci], cellVert[ci - cxy], cellVert[ci - 1 - cxy], cellVert[ci - 1], !(v0 < 0));
      }
      // z edge
      if (i > 0 && j > 0) {
        const v1 = vals[base + sxy];
        if ((v0 < 0) !== (v1 < 0)) pushQuad(cellVert[ci], cellVert[ci - 1], cellVert[ci - 1 - nx], cellVert[ci - nx], !(v0 < 0));
      }
    }
  }
  // normals from SDF gradient
  const positions = pos.slice(0, nv * 3);
  const normals = new Float32Array(nv * 3);
  const e = h * 0.5;
  for (let v = 0; v < nv; v++) {
    const x = positions[v * 3], y = positions[v * 3 + 1], z = positions[v * 3 + 2];
    const list = blocks[vBlock[v]].list;
    let gx = sdf.eval(x + e, y, z, list) - sdf.eval(x - e, y, z, list);
    let gy = sdf.eval(x, y + e, z, list) - sdf.eval(x, y - e, z, list);
    let gz = sdf.eval(x, y, z + e, list) - sdf.eval(x, y, z - e, list);
    const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    normals[v * 3] = gx / l; normals[v * 3 + 1] = gy / l; normals[v * 3 + 2] = gz / l;
  }
  return { positions, normals, indices: ind.slice(0, ni), count: nv };
}

// Laplacian-ish relaxation along the surface (keeps volume reasonably; used lightly to remove grid artifacts)
export function relaxMesh(mesh, sdf, iters = 1, amount = 0.5) {
  const { positions, indices } = mesh;
  const nv = positions.length / 3;
  const acc = new Float32Array(nv * 3), cnt = new Uint16Array(nv);
  for (let it = 0; it < iters; it++) {
    acc.fill(0); cnt.fill(0);
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i + 1], c = indices[i + 2];
      for (const [p, q] of [[a, b], [b, c], [c, a]]) {
        acc[p * 3] += positions[q * 3]; acc[p * 3 + 1] += positions[q * 3 + 1]; acc[p * 3 + 2] += positions[q * 3 + 2]; cnt[p]++;
      }
    }
    for (let v = 0; v < nv; v++) {
      if (!cnt[v]) continue;
      let x = positions[v * 3] + (acc[v * 3] / cnt[v] - positions[v * 3]) * amount;
      let y = positions[v * 3 + 1] + (acc[v * 3 + 1] / cnt[v] - positions[v * 3 + 1]) * amount;
      let z = positions[v * 3 + 2] + (acc[v * 3 + 2] / cnt[v] - positions[v * 3 + 2]) * amount;
      // project back to the iso-surface
      const e = 0.001;
      const d = sdf.eval(x, y, z);
      let gx = sdf.eval(x + e, y, z) - sdf.eval(x - e, y, z), gy = sdf.eval(x, y + e, z) - sdf.eval(x, y - e, z), gz = sdf.eval(x, y, z + e) - sdf.eval(x, y, z - e);
      const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
      x -= gx / l * d; y -= gy / l * d; z -= gz / l * d;
      positions[v * 3] = x; positions[v * 3 + 1] = y; positions[v * 3 + 2] = z;
    }
  }
}
