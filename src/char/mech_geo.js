// Hard-surface modelling kit for machines. Parts are described in code (chamfered boxes, convex hulls, lathes, tubes,
// decal quads), merged into ONE skinned geometry per machine and bound rigidly to bones, so a whole soldier / walker /
// war-bird costs two draw calls (colour + ground shadow). Every vertex carries:
//   aM = (material slot, part seed, emissive channel, occlusion)      aF = (face-local position in metres, half extents)
// The face-local frame is what lets the shader put seams, bolts, chipped edges and grime in the right places.
import { S } from './mech_mat.js';
import { DECALS, mechDecalAtlas } from './mech_tex.js';

const V3 = THREE.Vector3;
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _u = new V3(), _v = new V3(), _w = new V3(), _n = new V3(), _t = new V3();
const UPY = new V3(0, 1, 0);

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Convex hull of a small point set (brute force over planes). Returns polygons as index lists, counter-clockwise seen from outside.
function convexFaces(P) {
  const n = P.length;
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (const p of P) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); z0 = Math.min(z0, p[2]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); z1 = Math.max(z1, p[2]); }
  const diag = Math.hypot(x1 - x0, y1 - y0, z1 - z0) || 1, eps = diag * 2e-5, minA = diag * diag * 1e-7;
  const planes = [];
  for (let i = 0; i < n - 2; i++) for (let j = i + 1; j < n - 1; j++) for (let k = j + 1; k < n; k++) {
    let known = false;
    for (let q = 0; q < planes.length; q++) { const s = planes[q].set; if (s[i] && s[j] && s[k]) { known = true; break; } }
    if (known) continue;
    const a = P[i], b = P[j], c = P[k];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < minA) continue;
    nx /= l; ny /= l; nz /= l;
    let d = nx * a[0] + ny * a[1] + nz * a[2];
    let pos = false, neg = false; const on = [], set = new Uint8Array(n);
    for (let m = 0; m < n; m++) {
      const s = nx * P[m][0] + ny * P[m][1] + nz * P[m][2] - d;
      if (s > eps) pos = true; else if (s < -eps) neg = true; else { on.push(m); set[m] = 1; }
      if (pos && neg) break;
    }
    if (pos && neg) continue;
    if (pos) { nx = -nx; ny = -ny; nz = -nz; d = -d; }
    let dup = false;
    for (const pl of planes) if (pl.n[0] * nx + pl.n[1] * ny + pl.n[2] * nz > 0.99999 && Math.abs(pl.d - d) < eps * 8) { dup = true; for (const m of on) if (!pl.set[m]) { pl.set[m] = 1; pl.idx.push(m); } break; }
    if (dup) continue;
    planes.push({ n: [nx, ny, nz], d, idx: on, set });
  }
  const out = [];
  for (const pl of planes) {
    const idx = pl.idx; if (idx.length < 3) continue;
    let cx = 0, cy = 0, cz = 0; for (const m of idx) { cx += P[m][0]; cy += P[m][1]; cz += P[m][2]; } cx /= idx.length; cy /= idx.length; cz /= idx.length;
    const [nx, ny, nz] = pl.n;
    let ux = P[idx[0]][0] - cx, uy = P[idx[0]][1] - cy, uz = P[idx[0]][2] - cz; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
    const ang = idx.map((m) => { const px = P[m][0] - cx, py = P[m][1] - cy, pz = P[m][2] - cz; return [Math.atan2(px * vx + py * vy + pz * vz, px * ux + py * uy + pz * uz), m]; });
    ang.sort((p, q) => p[0] - q[0]);
    out.push({ idx: ang.map((p) => p[1]), n: pl.n });
  }
  return out;
}

class Tris {
  constructor() { this.p = []; this.f = []; }
  tri(a, b, c, fa, fb, fc) { this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); this.f.push(fa[0], fa[1], fa[2], fa[3], fb[0], fb[1], fb[2], fb[3], fc[0], fc[1], fc[2], fc[3]); }
  // planar polygon (points CCW from outside): fan triangulation, face coords from its own bounding rectangle
  poly(pts, n) {
    const m = pts.length; if (m < 3) return;
    let nx, ny, nz;
    if (n) { nx = n[0]; ny = n[1]; nz = n[2]; } else {
      nx = 0; ny = 0; nz = 0;
      for (let i = 0; i < m; i++) { const a = pts[i], b = pts[(i + 1) % m]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    }
    // u along the longest edge
    let bl = -1, ux = 1, uy = 0, uz = 0;
    for (let i = 0; i < m; i++) { const a = pts[i], b = pts[(i + 1) % m]; const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = dx * dx + dy * dy + dz * dz; if (l > bl) { bl = l; ux = dx; uy = dy; uz = dz; } }
    const ul = Math.sqrt(bl) || 1; ux /= ul; uy /= ul; uz /= ul;
    const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
    const st = []; let s0 = 1e9, s1 = -1e9, t0 = 1e9, t1 = -1e9;
    for (const p of pts) { const s = p[0] * ux + p[1] * uy + p[2] * uz, t = p[0] * vx + p[1] * vy + p[2] * vz; st.push([s, t]); s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
    const sc = (s0 + s1) / 2, tc = (t0 + t1) / 2, hs = Math.max((s1 - s0) / 2, 1e-4), ht = Math.max((t1 - t0) / 2, 1e-4);
    const F = st.map(([s, t]) => [s - sc, t - tc, hs, ht]);
    for (let i = 1; i < m - 1; i++) this.tri(pts[0], pts[i], pts[i + 1], F[0], F[i], F[i + 1]);
  }
}

const boxPts = (hx, hy, hz, ch) => {
  const P = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    if (ch > 0) { P.push([sx * hx, sy * (hy - ch), sz * (hz - ch)], [sx * (hx - ch), sy * hy, sz * (hz - ch)], [sx * (hx - ch), sy * (hy - ch), sz * hz]); } else P.push([sx * hx, sy * hy, sz * hz]);
  }
  return P;
};

export class Kit {
  constructor(seed = 7) {
    this.pos = []; this.nrm = []; this.am = []; this.af = []; this.bi = [];
    this.m = new THREE.Matrix4(); this.stack = [];
    this._bone = 0; this._slot = 0; this._em = 0; this._ao = 1;
    this._mirror = false; this._boneMap = null;
    this.creaseCos = Math.cos(40 * Math.PI / 180);
    this.r = rng(seed);
    mechDecalAtlas();   // fills DECALS
  }
  // ---- state
  bone(i) { this._bone = i; return this; }
  slot(s, em = 0) { this._slot = s; this._em = em; return this; }
  ao(v) { this._ao = v; return this; }
  push() { this.stack.push(this.m.clone()); return this; }
  pop() { this.m.copy(this.stack.pop()); return this; }
  move(x, y, z) { this.m.multiply(_m1.makeTranslation(x, y, z)); return this; }
  rot(x, y, z, order = 'XYZ') { this.m.multiply(_m1.makeRotationFromEuler(_e.set(x, y, z, order))); return this; }
  scl(x, y, z) { this.m.multiply(_m1.makeScale(x, y === undefined ? x : y, z === undefined ? x : z)); return this; }
  // run fn inside a local frame
  at(pos, rot, fn) { this.push(); if (pos) this.move(pos[0], pos[1], pos[2]); if (rot) this.rot(rot[0], rot[1], rot[2]); fn(this); return this.pop(); }
  // run fn inside a frame whose +Y points from a to b (origin at a). Local +Z stays as close as it can to `fwd`
  // (default world +Z), local X = Y x Z. Returns the length.
  along(a, b, fn, fwd) {
    _u.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = _u.length(); _u.multiplyScalar(1 / (len || 1));
    if (fwd) _w.set(fwd[0], fwd[1], fwd[2]); else _w.set(0, 0, 1);
    if (Math.abs(_w.dot(_u)) > 0.97) _w.set(0, 1, 0);
    _w.addScaledVector(_u, -_w.dot(_u)).normalize();
    _v.crossVectors(_u, _w);
    this.push(); this.m.multiply(_m1.makeBasis(_v, _u, _w).setPosition(a[0], a[1], a[2])); fn(len, this); this.pop();
    return len;
  }
  // run fn inside a frame given by its axes (and origin)
  basis(x, y, z, fn, o) { this.push(); this.m.multiply(_m1.set(x[0], y[0], z[0], o ? o[0] : 0, x[1], y[1], z[1], o ? o[1] : 0, x[2], y[2], z[2], o ? o[2] : 0, 0, 0, 0, 1)); fn(this); return this.pop(); }
  // everything emitted by fn is also emitted mirrored in X (bone indices remapped through boneMap)
  both(fn, boneMap) { fn(1); this._mirror = true; this._boneMap = boneMap || null; fn(-1); this._mirror = false; this._boneMap = null; return this; }
  // ---- emission
  _emit(T, o = {}) {
    const p = T.p, f = T.f, nv = p.length / 3, E = this.m.elements;
    const slot = o.slot !== undefined ? o.slot : this._slot, em = o.em !== undefined ? o.em : this._em, ao = o.ao !== undefined ? o.ao : this._ao;
    const seed = o.seed !== undefined ? o.seed : this.r();
    let bone = o.bone !== undefined ? o.bone : this._bone;
    if (this._mirror && this._boneMap) bone = this._boneMap(bone);
    const W = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
      W[i * 3] = E[0] * x + E[4] * y + E[8] * z + E[12]; W[i * 3 + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; W[i * 3 + 2] = E[2] * x + E[6] * y + E[10] * z + E[14];
    }
    if (this._mirror) {
      for (let i = 0; i < nv; i++) W[i * 3] = -W[i * 3];
      for (let t = 0; t < nv; t += 3) {   // flip winding
        for (let k = 0; k < 3; k++) { const a = (t + 1) * 3 + k, b = (t + 2) * 3 + k, q = W[a]; W[a] = W[b]; W[b] = q; }
        for (let k = 0; k < 4; k++) { const a = (t + 1) * 4 + k, b = (t + 2) * 4 + k, q = f[a]; f[a] = f[b]; f[b] = q; }
      }
    }
    // crease normals inside the primitive
    const nt = nv / 3, FN = new Float32Array(nt * 3), key = new Map(), vid = new Int32Array(nv), acc = [];
    for (let t = 0; t < nt; t++) {
      const a = t * 9;
      const ux = W[a + 3] - W[a], uy = W[a + 4] - W[a + 1], uz = W[a + 5] - W[a + 2], vx = W[a + 6] - W[a], vy = W[a + 7] - W[a + 1], vz = W[a + 8] - W[a + 2];
      FN[t * 3] = uy * vz - uz * vy; FN[t * 3 + 1] = uz * vx - ux * vz; FN[t * 3 + 2] = ux * vy - uy * vx;   // area-weighted
    }
    for (let i = 0; i < nv; i++) {
      const k = Math.round(W[i * 3] * 20000) + ',' + Math.round(W[i * 3 + 1] * 20000) + ',' + Math.round(W[i * 3 + 2] * 20000);
      let id = key.get(k); if (id === undefined) { id = acc.length; key.set(k, id); acc.push([]); }
      vid[i] = id; acc[id].push((i / 3) | 0);
    }
    const flat = o.flat, cc = o.crease !== undefined ? Math.cos(o.crease * Math.PI / 180) : this.creaseCos;
    for (let i = 0; i < nv; i++) {
      const t = (i / 3) | 0; let nx = FN[t * 3], ny = FN[t * 3 + 1], nz = FN[t * 3 + 2];
      const l0 = Math.hypot(nx, ny, nz) || 1;
      if (!flat) {
        const ax = nx / l0, ay = ny / l0, az = nz / l0; nx = 0; ny = 0; nz = 0;
        for (const t2 of acc[vid[i]]) { const bx = FN[t2 * 3], by = FN[t2 * 3 + 1], bz = FN[t2 * 3 + 2], bl = Math.hypot(bx, by, bz) || 1; if ((ax * bx + ay * by + az * bz) / bl >= cc) { nx += bx; ny += by; nz += bz; } }
      }
      const l = Math.hypot(nx, ny, nz) || 1;
      this.pos.push(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); this.nrm.push(nx / l, ny / l, nz / l);
      this.am.push(slot, seed, em, ao); this.af.push(f[i * 4], f[i * 4 + 1], f[i * 4 + 2], f[i * 4 + 3]); this.bi.push(bone);
    }
    return this;
  }
  // ---- primitives
  // convex solid from points [[x,y,z]...]
  hull(points, o) {
    const T = new Tris();
    for (const face of convexFaces(points)) T.poly(face.idx.map((i) => points[i]), face.n);
    return this._emit(T, o);
  }
  // chamfered box: centre c, half extents h. o: { ch, rot:[x,y,z], top:[sx,sz] taper of the +Y face, shift:[dx,dz] of the +Y face }
  box(c, h, o = {}) {
    const ch = Math.min(o.ch || 0, Math.min(h[0], h[1], h[2]) * 0.49);
    let P = boxPts(h[0], h[1], h[2], ch);
    if (o.top || o.shift) {
      const tx = o.top ? o.top[0] : 1, tz = o.top ? (o.top[1] !== undefined ? o.top[1] : o.top[0]) : 1, sx = o.shift ? o.shift[0] : 0, sz = o.shift ? o.shift[1] : 0;
      P = P.map((p) => { const k = p[1] / h[1] * 0.5 + 0.5; return [p[0] * (1 + (tx - 1) * k) + sx * k, p[1], p[2] * (1 + (tz - 1) * k) + sz * k]; });
    }
    this.push(); this.move(c[0], c[1], c[2]); if (o.rot) this.rot(o.rot[0], o.rot[1], o.rot[2]);
    this.hull(P, o); return this.pop();
  }
  // prism: convex polygon [[x,z]...] in the XZ plane, thickness d along Y, bevel ch. o.top: scale of the +Y polygon
  prism(poly, d, o = {}) {
    const ch = Math.min(o.ch || 0, d * 0.49), P = [], ts = o.top !== undefined ? o.top : 1;
    let cx = 0, cz = 0; for (const p of poly) { cx += p[0]; cz += p[1]; } cx /= poly.length; cz /= poly.length;
    const inset = (p, s, k) => { const dx = p[0] - cx, dz = p[1] - cz, l = Math.hypot(dx, dz) || 1, q = Math.max(0, 1 - k / l); return [cx + dx * q * s, cz + dz * q * s]; };
    for (const p of poly) {
      if (ch > 0) { const a = inset(p, 1, ch), b = inset(p, ts, ch); P.push([a[0], -d / 2, a[1]], [p[0], -d / 2 + ch, p[1]], [cx + (p[0] - cx) * ts, d / 2 - ch, cz + (p[1] - cz) * ts], [b[0], d / 2, b[1]]); } else P.push([p[0], -d / 2, p[1]], [cx + (p[0] - cx) * ts, d / 2, cz + (p[1] - cz) * ts]);
    }
    this.push(); if (o.pos) this.move(o.pos[0], o.pos[1], o.pos[2]); if (o.rot) this.rot(o.rot[0], o.rot[1], o.rot[2]);
    this.hull(P, o); return this.pop();
  }
  // surface of revolution around local Y. profile [[r,y]...] walked bottom-axis -> out -> up -> in for an outward skin.
  // o: { seg, pos, rot, arc:[a0,a1], smooth (no rim wear / seams: for balls and domes) }
  lathe(profile, o = {}) {
    const seg = o.seg || 14, T = new Tris(), a0 = o.arc ? o.arc[0] : 0, a1 = o.arc ? o.arc[1] : Math.PI * 2;
    // split the profile into bands at sharp corners; each band is one "face" for the shader
    const n = profile.length, bands = []; let cur = [0];
    for (let i = 1; i < n - 1; i++) {
      const ax = profile[i][0] - profile[i - 1][0], ay = profile[i][1] - profile[i - 1][1], bx = profile[i + 1][0] - profile[i][0], by = profile[i + 1][1] - profile[i][1];
      const c = (ax * bx + ay * by) / ((Math.hypot(ax, ay) || 1) * (Math.hypot(bx, by) || 1));
      cur.push(i); if (c < this.creaseCos && !o.smooth) { bands.push(cur); cur = [i]; }
    }
    cur.push(n - 1); bands.push(cur);
    for (const band of bands) {
      let len = 0, rmax = 0; const s = [0];
      for (let k = 1; k < band.length; k++) { const a = profile[band[k - 1]], b = profile[band[k]]; len += Math.hypot(b[0] - a[0], b[1] - a[1]); s.push(len); }
      for (const i of band) rmax = Math.max(rmax, profile[i][0]);
      const hu = o.smooth ? 100 : Math.max(rmax * (a1 - a0) / 2, 1e-4), hv = o.smooth ? 100 : Math.max(len / 2, 1e-4);
      // a flat band (cap, flange) is a disc for the shader: rim distance and a bolt circle
      const disc = !o.smooth && band.every((i) => Math.abs(profile[i][1] - profile[band[0]][1]) < 1e-6);
      for (let k = 0; k < band.length - 1; k++) {
        const pa = profile[band[k]], pb = profile[band[k + 1]];
        for (let j = 0; j < seg; j++) {
          const t0 = a0 + (a1 - a0) * j / seg, t1 = a0 + (a1 - a0) * (j + 1) / seg;
          const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
          const A = [pa[0] * c0, pa[1], pa[0] * s0], B = [pa[0] * c1, pa[1], pa[0] * s1], C = [pb[0] * c1, pb[1], pb[0] * s1], D = [pb[0] * c0, pb[1], pb[0] * s0];
          const u0 = (j / seg - 0.5) * 2 * (o.smooth ? rmax * Math.PI : hu), u1 = ((j + 1) / seg - 0.5) * 2 * (o.smooth ? rmax * Math.PI : hu), v0 = s[k] - len / 2, v1 = s[k + 1] - len / 2;
          const fA = disc ? [A[0], A[2], rmax, -1] : [u0, v0, hu, hv], fB = disc ? [B[0], B[2], rmax, -1] : [u1, v0, hu, hv], fC = disc ? [C[0], C[2], rmax, -1] : [u1, v1, hu, hv], fD = disc ? [D[0], D[2], rmax, -1] : [u0, v1, hu, hv];
          if (pa[0] > 1e-6) T.tri(A, C, B, fA, fC, fB);
          if (pb[0] > 1e-6) T.tri(A, D, C, fA, fD, fC);
        }
      }
    }
    this.push(); if (o.pos) this.move(o.pos[0], o.pos[1], o.pos[2]); if (o.rot) this.rot(o.rot[0], o.rot[1], o.rot[2]); if (o.scale) this.scl(o.scale[0], o.scale[1], o.scale[2]);
    this._emit(T, o); return this.pop();
  }
  // capped cylinder / cone from a to b. o: { seg, ch (rim bevel), caps:[bool,bool] }
  cyl(a, b, r0, r1 = r0, o = {}) {
    this.along(a, b, (L) => {
      const ch = Math.min(o.ch || 0, L * 0.3, Math.min(r0, r1) * 0.6), c0 = !o.caps || o.caps[0], c1 = !o.caps || o.caps[1], P = [];
      if (c0) P.push([0, 0]);
      if (ch > 0) P.push([r0 - ch, 0], [r0, ch], [r1, L - ch], [r1 - ch, L]); else P.push([r0, 0], [r1, L]);
      if (c1) P.push([0, L]);
      this.lathe(P, { seg: o.seg || 12, slot: o.slot, em: o.em, ao: o.ao, seed: o.seed, bone: o.bone, smooth: o.smooth });
    });
    return this;
  }
  // ball / dome. o: { seg, rings, scale:[x,y,z], cut: fraction of the sphere kept from the top (1 = whole) }
  ball(c, r, o = {}) {
    const rings = o.rings || 7, P = [], cut = o.cut !== undefined ? o.cut : 1;
    for (let i = 0; i <= rings; i++) { const t = Math.PI / 2 - Math.PI * cut * (1 - i / rings); P.push([Math.cos(t) * r, Math.sin(t) * r]); }
    P[P.length - 1][0] = 0; if (cut >= 1) P[0][0] = 0; else P.unshift([0, P[0][1]]);
    return this.lathe(P, Object.assign({ seg: o.seg || 12, smooth: true, pos: c }, o, { pos: c }));
  }
  // torus ring around local Y at c. R ring radius, r tube radius
  ring(c, R, r, o = {}) {
    const P = [], n = o.sides || 6;
    for (let i = 0; i <= n; i++) { const t = -Math.PI + i / n * Math.PI * 2; P.push([R + Math.cos(t) * r, Math.sin(t) * r]); }
    return this.lathe(P, Object.assign({ seg: o.seg || 16, smooth: true }, o, { pos: c }));
  }
  // hose / rod along a polyline. o: { seg, caps }
  tube(pts, r, o = {}) {
    const seg = o.seg || 6, T = new Tris(), n = pts.length;
    const P = pts.map((p) => new V3(p[0], p[1], p[2]));
    // smooth the path a little (Catmull-Rom) when asked
    let path = P;
    if (o.smooth) { path = []; const k = o.smooth; for (let i = 0; i < n - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)]; for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; path.push(new V3().addScaledVector(p0, -0.5 * t3 + t2 - 0.5 * t).addScaledVector(p1, 1.5 * t3 - 2.5 * t2 + 1).addScaledVector(p2, -1.5 * t3 + 2 * t2 + 0.5 * t).addScaledVector(p3, 0.5 * t3 - 0.5 * t2)); } } path.push(P[n - 1]); }
    const m = path.length, rings = [], sArr = [0];
    let nrm = new V3(), tan = new V3();
    for (let i = 0; i < m; i++) {
      tan.subVectors(path[Math.min(m - 1, i + 1)], path[Math.max(0, i - 1)]).normalize();
      if (i === 0) { nrm.set(0, 1, 0); if (Math.abs(tan.y) > 0.9) nrm.set(1, 0, 0); }
      nrm.addScaledVector(tan, -nrm.dot(tan)).normalize();
      const bin = new V3().crossVectors(tan, nrm);
      const ring = [];
      for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2; ring.push([path[i].x + (Math.cos(a) * nrm.x + Math.sin(a) * bin.x) * r, path[i].y + (Math.cos(a) * nrm.y + Math.sin(a) * bin.y) * r, path[i].z + (Math.cos(a) * nrm.z + Math.sin(a) * bin.z) * r]); }
      rings.push(ring); if (i > 0) sArr.push(sArr[i - 1] + path[i].distanceTo(path[i - 1]));
    }
    const L = sArr[m - 1], hu = Math.PI * r, hv = Math.max(L / 2, 1e-4);
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < seg; j++) {
      const A = rings[i][j], B = rings[i][j + 1], C = rings[i + 1][j + 1], D = rings[i + 1][j];
      const u0 = (j / seg - 0.5) * 2 * hu, u1 = ((j + 1) / seg - 0.5) * 2 * hu, v0 = sArr[i] - L / 2, v1 = sArr[i + 1] - L / 2;
      T.tri(A, B, C, [u0, v0, hu, hv], [u1, v0, hu, hv], [u1, v1, hu, hv]); T.tri(A, C, D, [u0, v0, hu, hv], [u1, v1, hu, hv], [u0, v1, hu, hv]);
    }
    if (o.caps !== false) for (const e of [0, m - 1]) { const ring = rings[e].slice(0, seg); T.poly(e === 0 ? ring.slice().reverse() : ring); }
    return this._emit(T, Object.assign({ crease: 60 }, o));
  }
  // hydraulic ram between a and b: sleeve + polished rod + end eyes
  piston(a, b, r, o = {}) {
    const mid = [a[0] + (b[0] - a[0]) * 0.56, a[1] + (b[1] - a[1]) * 0.56, a[2] + (b[2] - a[2]) * 0.56];
    this.cyl(a, mid, r, r, { seg: 8, ch: r * 0.25, slot: o.sleeve !== undefined ? o.sleeve : S.GUN, bone: o.bone });
    this.cyl(mid, b, r * 0.56, r * 0.56, { seg: 8, slot: S.STEEL, bone: o.bone2 !== undefined ? o.bone2 : o.bone });
    this.ball(a, r * 1.25, { seg: 8, rings: 4, slot: S.GUN, bone: o.bone }); this.ball(b, r * 1.1, { seg: 8, rings: 4, slot: S.GUN, bone: o.bone2 !== undefined ? o.bone2 : o.bone });
    return this;
  }
  // stencilled marking: quad of width w centred at c on a surface with normal n, text upright along `up`. Paint underneath = current slot (or o.base).
  decal(name, c, n, up, w, o = {}) {
    const R = DECALS[name]; if (!R) return this;
    const h = w / R[4];
    _n.set(n[0], n[1], n[2]).normalize(); _u.set(up[0], up[1], up[2]); _u.addScaledVector(_n, -_u.dot(_n)).normalize(); _t.crossVectors(_u, _n);
    const off = o.lift !== undefined ? o.lift : 0.002, T = new Tris();
    const P = (sx, sy) => [c[0] + _t.x * sx * w / 2 + _u.x * sy * h / 2 + _n.x * off, c[1] + _t.y * sx * w / 2 + _u.y * sy * h / 2 + _n.y * off, c[2] + _t.z * sx * w / 2 + _u.z * sy * h / 2 + _n.z * off];
    let u0 = R[0], u1 = R[2]; if (this._mirror) { const q = u0; u0 = u1; u1 = q; }
    const A = P(-1, -1), B = P(1, -1), C = P(1, 1), D = P(-1, 1);
    T.tri(A, B, C, [u0, R[1], 1, 1], [u1, R[1], 1, 1], [u1, R[3], 1, 1]); T.tri(A, C, D, [u0, R[1], 1, 1], [u1, R[3], 1, 1], [u0, R[3], 1, 1]);
    return this._emit(T, { slot: S.DECAL, em: o.base !== undefined ? o.base : this._slot, flat: true, bone: o.bone, ao: o.ao });
  }
  get count() { return this.pos.length / 3; }
  build() {
    const n = this.count, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nrm), 3));
    g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(this.am), 4));
    g.setAttribute('aF', new THREE.BufferAttribute(new Float32Array(this.af), 4));
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { si[i * 4] = this.bi[i]; sw[i * 4] = 1; }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    return g;
  }
}

// a flat list of named bones for rigid machines: every piece is modelled around its own pivot (identity bind)
export class Bones {
  constructor() { this.list = []; this.byName = {}; this.root = new THREE.Group(); }
  add(name, parent, pos) {
    const b = new THREE.Bone(); b.name = name; if (pos) b.position.set(pos[0], pos[1], pos[2]);
    (parent ? this.byName[parent] : this.root).add(b);
    this.byName[name] = b; b.userData.index = this.list.length; this.list.push(b);
    return b.userData.index;
  }
  i(name) { return this.byName[name].userData.index; }
  b(name) { return this.byName[name]; }
}
