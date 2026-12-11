// A Santa dress for カグヤ: an off-the-shoulder velvet dress with three-quarter sleeves and a flared skirt, trimmed in fur at
// the neckline, the cuffs and the hem; two pom-poms down the front, a narrow black belt, a black choker, fishnet tights
// over short bloomers, black ankle boots with fur tops — and the hat.
// The bodice, sleeves, choker, tights and boots are painted on the sculpted body (heroine_body.js BODY_SURF_GLSL, uOutfit 6).
// Everything that has thickness is made here, as one skinned mesh: the skirt and its belt, every band of fur, the pom-poms.
// A band of fur is not placed by hand. It is wrapped round a slice of the body itself — the outline of the chest and both
// upper arms together at the height of the neckline, of a forearm, of a shin — and each of its vertices takes the bones
// of the body vertex nearest to it, so it moves exactly as the skin under it does and follows the body sliders.
// The hat is rigid on her head (heroine.js _accessories): its band and crown, and a tip that hangs to her left on a spring.
import { makeToonSet, applyToonSet } from './toon.js';

const TAU = Math.PI * 2;
const v3 = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- lumps for the fur's outline (a fixed value noise: the same fur every time she is built)
const hash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash(xi, yi, zi), hash(xi + 1, yi, zi), u), L(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), u), v),
    L(L(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), u), L(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), u), v), w);
}
const fluff = (x, y, z) => (noise3(x * 46, y * 46, z * 46) - 0.5) * 0.62 + (noise3(x * 118, y * 118, z * 118) - 0.5) * 0.38;      // -0.5 .. 0.5

// ---- the body, as something to measure and to copy bones from
export function bodyIndex(geo) {
  const P = geo.attributes.position, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight, cell = 0.03, grid = new Map();
  const key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  for (let i = 0; i < P.count; i++) { const k = key(P.getX(i), P.getY(i), P.getZ(i)); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); }
  // the bones of the body vertex nearest to a point
  const skin = (x, y, z) => {
    let best = -1, bd = 1e9;
    for (let reach = 1; reach <= 3 && best < 0; reach++) {
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
      for (let dx = -reach; dx <= reach; dx++) for (let dy = -reach; dy <= reach; dy++) for (let dz = -reach; dz <= reach; dz++) {
        const a = grid.get(`${cx + dx},${cy + dy},${cz + dz}`); if (!a) continue;
        for (const i of a) { const d = (P.getX(i) - x) ** 2 + (P.getY(i) - y) ** 2 + (P.getZ(i) - z) ** 2; if (d < bd) { bd = d; best = i; } }
      }
    }
    if (best < 0) return null;
    return [[SI.getX(best), SI.getY(best), SI.getZ(best), SI.getW(best)], [SW.getX(best), SW.getY(best), SW.getZ(best), SW.getW(best)]];
  };
  // The body's outline where a plane cuts it: K points going round, the farthest the body reaches in each direction from
  // the middle of the cut. o: a point on the plane; n: its normal; half: how thick a slab of vertices counts as the cut;
  // pick: which vertices belong (one arm, one leg — or everything, for the chest and both arms together).
  const outline = (o, n, half, pick, K = 72) => {
    const nl = Math.hypot(n[0], n[1], n[2]), N = [n[0] / nl, n[1] / nl, n[2] / nl];
    let U = Math.abs(N[1]) > 0.9 ? [1, 0, 0] : [-N[2], 0, N[0]];      // (a level direction in the plane)
    const ul = Math.hypot(U[0], U[1], U[2]); U = [U[0] / ul, U[1] / ul, U[2] / ul];
    const V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]];
    const pts = [];
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), dx = x - o[0], dy = y - o[1], dz = z - o[2];
      if (Math.abs(dx * N[0] + dy * N[1] + dz * N[2]) > half || (pick && !pick(x, y, z))) continue;
      const a = dx * U[0] + dy * U[1] + dz * U[2], b = dx * V[0] + dy * V[1] + dz * V[2];
      pts.push(a, b); a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b);
    }
    const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2, r = new Float32Array(K);
    for (let i = 0; i < pts.length; i += 2) {
      const a = pts[i] - ca, b = pts[i + 1] - cb, k = ((Math.round(Math.atan2(b, a) / TAU * K) % K) + K) % K;
      r[k] = Math.max(r[k], Math.hypot(a, b));
    }
    // (a direction no vertex fell in borrows from its neighbours; then the outline is eased, never drawn inside the body)
    for (let pass = 0; pass < K; pass++) for (let k = 0; k < K; k++) if (!r[k]) r[k] = Math.max(r[(k + 1) % K], r[(k + K - 1) % K]);
    let s = Float32Array.from(r);
    for (let pass = 0; pass < 3; pass++) { const t = Float32Array.from(s); for (let k = 0; k < K; k++) s[k] = Math.max(r[k], (t[(k + K - 1) % K] + 2 * t[k] + t[(k + 1) % K]) / 4); }
    const ring = [];
    for (let k = 0; k < K; k++) {
      const th = k / K * TAU, a = ca + Math.cos(th) * s[k], b = cb + Math.sin(th) * s[k];
      ring.push({ p: [o[0] + U[0] * a + V[0] * b, o[1] + U[1] * a + V[1] * b, o[2] + U[2] * a + V[2] * b],
        out: [U[0] * Math.cos(th) + V[0] * Math.sin(th), U[1] * Math.cos(th) + V[1] * Math.sin(th), U[2] * Math.cos(th) + V[2] * Math.sin(th)] });
    }
    return { ring, N, found: pts.length / 2 };
  };
  // how far the trunk reaches from an upright axis at a height, in K directions (direction k: the angle k/K of a turn from
  // straight ahead towards her left) — what a belt has to go round
  const girth = (y, half, cx, cz, K) => {
    const r = new Float32Array(K);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i); if (Math.abs(P.getY(i) - y) > half || Math.abs(x) > 0.24) continue;
      const dx = x - cx, dz = P.getZ(i) - cz, k = ((Math.round(Math.atan2(dx, dz) / TAU * K) % K) + K) % K;
      r[k] = Math.max(r[k], Math.hypot(dx, dz));
    }
    for (let pass = 0; pass < K; pass++) for (let k = 0; k < K; k++) if (!r[k]) r[k] = Math.max(r[(k + 1) % K], r[(k + K - 1) % K]);
    let s = Float32Array.from(r);
    for (let pass = 0; pass < 3; pass++) { const t = Float32Array.from(s); for (let k = 0; k < K; k++) s[k] = Math.max(r[k], (t[(k + K - 1) % K] + 2 * t[k] + t[(k + 1) % K]) / 4); }
    return s;
  };
  // how far forward the body reaches on its midline at a height (the breastbone, for the pom-poms)
  const frontZ = (y, half = 0.006, wide = 0.012) => { let z = -9; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - y) < half && Math.abs(P.getX(i)) < wide) z = Math.max(z, P.getZ(i)); return z; };
  return { skin, outline, frontZ, girth };
}

// ---- one growing mesh
function part(out) {
  const base = out.pos.length / 3;
  return {
    base,
    v(p, sk, d) { out.pos.push(p[0], p[1], p[2]); out.si.push(...sk[0]); out.sw.push(...sk[1]); out.data.push(d[0], d[1], d[2], d[3] || 0); return out.pos.length / 3 - 1; },
    quad(a, b, c, d) { out.ix.push(a, b, c, a, c, d); },
    tri(a, b, c) { out.ix.push(a, b, c); },
  };
}
// A band of fur round a ring: an oval cross-section (`thick` out from the ring, `tall` along the ring's axis) with its
// outline broken into tufts. ring: [{ p, out }] — points on the surface it lies on and the way out of it; skinOf(k): bones.
function furBand(out, ring, axis, thick, tall, skinOf, lift = 0.5, M = 12) {
  const g = part(out), K = ring.length, from = out.ix.length;
  for (let k = 0; k < K; k++) {
    const { p, out: o } = ring[k], sk = skinOf(k);
    for (let m = 0; m < M; m++) {
      const ph = m / M * TAU, c = Math.cos(ph), s = Math.sin(ph);
      let x = p[0] + o[0] * thick * (lift + c) + axis[0] * tall * s, y = p[1] + o[1] * thick * (lift + c) + axis[1] * tall * s, z = p[2] + o[2] * thick * (lift + c) + axis[2] * tall * s;
      // (tufts: pushed out along the oval's own normal; less where it lies on her, so the fur does not sink into the skin or lift off it)
      const f = fluff(x, y, z) * thick * 0.75 * (0.45 + 0.55 * smooth(-0.6, 0.4, c));
      x += (o[0] * c + axis[0] * s) * f; y += (o[1] * c + axis[1] * s) * f; z += (o[2] * c + axis[2] * s) * f;
      g.v([x, y, z], sk, [1, k / K, m / M]);
    }
  }
  for (let k = 0; k < K; k++) for (let m = 0; m < M; m++) {
    const a = g.base + k * M + m, b = g.base + ((k + 1) % K) * M + m, c = g.base + ((k + 1) % K) * M + (m + 1) % M, d = g.base + k * M + (m + 1) % M;
    g.quad(a, b, c, d);
  }
  orient(out, from);
}
// A ball of fur. skin: bones for the whole ball.
function pom(out, c, r, sk, kind = 1) {
  const g = part(out), A = 14, B = 9, from = out.ix.length;
  for (let b = 0; b <= B; b++) for (let a = 0; a < A; a++) {
    const th = a / A * TAU, ph = b / B * Math.PI, n = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
    const rr = r * (1 + fluff(c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r) * 0.5);
    g.v([c[0] + n[0] * rr, c[1] + n[1] * rr, c[2] + n[2] * rr], sk, [kind, a / A, b / B]);
  }
  for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) {
    const i = g.base + b * A + a, j = g.base + b * A + (a + 1) % A, k = g.base + (b + 1) * A + (a + 1) % A, l = g.base + (b + 1) * A + a;
    g.quad(i, j, k, l);
  }
  orient(out, from);
}
// Every piece is wound so that its faces look outward — decided for the piece as a whole (the sum of face normal · position
// from its middle is three times its volume, positive when they look out), never face by face: a surface whose faces
// disagree has no usable vertex normals along the line where they meet.
function orient(out, from) {
  const P = out.pos, I = out.ix;
  let cx = 0, cy = 0, cz = 0, n = 0;
  for (let t = from; t < I.length; t++) { cx += P[I[t] * 3]; cy += P[I[t] * 3 + 1]; cz += P[I[t] * 3 + 2]; n++; }
  if (!n) return;
  cx /= n; cy /= n; cz /= n;
  let vol = 0;
  for (let t = from; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    vol += (uy * vz - uz * vy) * (P[a] - cx) + (uz * vx - ux * vz) * (P[a + 1] - cy) + (ux * vy - uy * vx) * (P[a + 2] - cz);
  }
  if (vol < 0) for (let t = from; t < I.length; t += 3) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k; }
}

// Shared by the skinned mesh and the hat: vData.x says what it is — 0 velvet (y: round, z: down), 1 fur, 2 the belt.
export const SANTA_GLSL = /* glsl */`
uniform vec3 C_BLACK, C_WHITE, C_VIOLET;
float snA(float e, float v){ float w = fwidth(v) * 0.8 + 1e-5; return smoothstep(e - w, e + w, v); }
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.05; s.gloss = 18.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  float kind = vData.x;
  if (kind > 0.5 && kind < 1.5) {
    // fur: pale, matt, shallow in its shade (it lets light through), a soft mottle of tufts
    float n1 = vnoise(p.xy * 210.0 + p.z * 170.0), n2 = vnoise(p.zy * 640.0 + p.x * 520.0);
    s.base = C_WHITE * (0.9 + 0.1 * n1) * (0.95 + 0.07 * n2);
    s.spec = 0.0; s.rim = 0.5; s.shadow = 0.2;
    gH = (n1 - 0.5) * 0.0007 + (n2 - 0.5) * 0.00025;
    return s;
  }
  if (kind > 1.5) {
    // the belt: narrow black leather, a small silver buckle in front
    vec3 leather = vec3(0.04, 0.036, 0.045);
    float bx = abs(p.x) / 0.0135, by = abs(vData.z - 0.5) / 0.62, frame = max(bx, by);
    float buckle = step(0.0, p.z) * (1.0 - snA(1.0, frame)) * snA(0.62, frame);
    float prong = step(0.0, p.z) * (1.0 - snA(0.0016, abs(vData.z - 0.5) * 0.02)) * (1.0 - snA(0.0135, abs(p.x)));
    buckle = max(buckle, prong);
    s.base = mix(leather, vec3(0.78, 0.79, 0.84), buckle);
    s.spec = mix(0.4, 0.9, buckle); s.gloss = mix(55.0, 90.0, buckle); gMetal = buckle; gCoat = 0.25 * (1.0 - buckle);
    return s;
  }
  // velvet: a deep pile — a fine nap, darker in the valleys of the folds, and a soft light on their crests instead of a cut highlight
  float nap = vnoise(vec2(p.x * 520.0 + p.z * 310.0, p.y * 190.0));
  float fold = 0.5 + 0.5 * cos(vData.y * 6.28318 * 9.0);
  float deep = smoothstep(0.1, 1.0, vData.z);
  vec3 velvet = C_BLACK * (0.9 + 0.1 * nap);
  velvet *= mix(1.0, mix(0.74, 1.06, fold), deep);
  s.base = velvet; s.spec = 0.05; s.gloss = 14.0; s.rim = 1.5; gSoftSpec = 1.0;
  if (!gl_FrontFacing) s.base = velvet * 0.5;
  gH = (nap - 0.5) * 0.00003;
  return s;
}`;

export function buildSantaWear(rig, pal, bodyGeo, shoulderX = 0.15) {      // shoulderX: half the width between the shoulder joints of the rig she is built on
  const I = rig.index, B = bodyIndex(bodyGeo), out = { pos: [], si: [], sw: [], data: [], ix: [] };
  // ---- the skirt: from the waist it flares in nine soft flutes to mid-thigh. [y, half-width, half-depth]
  const rows = [[1.134, 0.112, 0.086], [1.128, 0.113, 0.087], [1.104, 0.119, 0.092], [1.07, 0.133, 0.104], [1.02, 0.176, 0.144], [0.96, 0.213, 0.178],
    [0.9, 0.24, 0.201], [0.84, 0.26, 0.218], [0.79, 0.272, 0.228], [0.765, 0.277, 0.232]];
  const Nr = 108, BELT = 2;      // (rows 0..BELT are the belt: its upper edge turned in to the dress, then its two edges)
  // The waist is not drawn from numbers: the belt goes round the body as it was sculpted, standing a little proud of the
  // velvet painted on it, and the skirt starts from the belt. [how far each row stands off the body]
  const proud = [0.0006, 0.0066, 0.0066, 0.005, 0.006, 0.009, 0.012, 0.014, 0.014, 0.014];
  const girths = proud.map((_, r) => B.girth(rows[r][0], 0.012, 0, -0.004, Nr));
  // A short flared skirt lies on a lifted thigh. In front it goes with the thighs from just under the belt, so a knee
  // brought up carries the cloth instead of coming through it; behind it hangs from the pelvis, well clear of the legs,
  // and gives only a little, so a stride does not lift it off her seat.
  const skirtSkin = (x, y, z) => {
    const c = (z + 0.004) / (Math.hypot(x, z + 0.004) || 1), behind = smooth(0.25, -0.5, c);
    const leg = 0.88 * smooth(1.1, 0.86, y) * (1 - behind) + 0.3 * smooth(0.98, 0.78, y) * behind;
    const left = Math.max(0, Math.min(1, 0.5 + x / 0.16));
    return [[I.hips, I.thighL, I.thighR, 0], [1 - leg, leg * left, leg * (1 - left), 0]];
  };
  const hemAt = (a, row) => {
    const [y, rx, rz] = rows[row], lower = Math.max(0, Math.min(1, (1.07 - y) / 0.3));
    const flute = 1 + 0.05 * lower * Math.cos(a * 9) + 0.012 * lower * Math.cos(a * 27 + 1.3);
    let x = Math.sin(a) * rx * flute, z = Math.cos(a) * rz * flute;
    if (row < proud.length) {
      const j = ((Math.round(a / TAU * Nr) % Nr) + Nr) % Nr, need = girths[row][j] + proud[row], r = Math.hypot(x, z) || 1;
      if (row === 0 || r < need) { x *= need / r; z *= need / r; }
    }
    return [x, y, z - 0.004];
  };
  const strip = (r0, r1, data) => {
    const g = part(out), from = out.ix.length;
    for (let r = r0; r <= r1; r++) for (let j = 0; j <= Nr; j++) { const a = j / Nr * TAU, p = hemAt(a, r); g.v(p, skirtSkin(p[0], p[1], p[2]), data(r, j / Nr)); }
    for (let r = 0; r < r1 - r0; r++) for (let j = 0; j < Nr; j++) { const k = g.base + r * (Nr + 1) + j; out.ix.push(k, k + Nr + 1, k + 1, k + 1, k + Nr + 1, k + Nr + 2); }
    orient(out, from);
  };
  // (the top two rows are the belt, with vertices of its own: what a vertex is never blends into something else across a face)
  strip(0, BELT, (r, u) => [2, u, r === 0 ? -0.15 : r - 1]);
  strip(BELT, rows.length - 1, (r, u) => [0, u, (r - BELT) / (rows.length - 1 - BELT)]);
  // ---- the fur at the hem: round the skirt's own edge
  {
    const K = 96, ring = [];
    for (let k = 0; k < K; k++) {
      const a = k / K * TAU, p = hemAt(a, rows.length - 1), q = hemAt(a + 0.01, rows.length - 1);
      const tx = q[0] - p[0], tz = q[2] - p[2], tl = Math.hypot(tx, tz) || 1;
      ring.push({ p, out: [tz / tl, 0, -tx / tl] });
    }
    furBand(out, ring, [0, 1, 0], 0.019, 0.03, (k) => skirtSkin(ring[k].p[0], ring[k].p[1], ring[k].p[2]), 0.25);
  }
  // ---- the fur of the neckline: off the shoulders — one band round the chest and both upper arms together
  const NECK = 1.362;
  {
    const { ring } = B.outline([0, NECK, 0], [0, 1, 0], 0.01, null, 84);
    furBand(out, ring, [0, 1, 0], 0.016, 0.025, (k) => B.skin(ring[k].p[0], ring[k].p[1], ring[k].p[2]) || skirtSkin(0, 1.2, 0), 0.45);
  }
  // ---- cuffs: round each forearm below the elbow, square to the arm; and the tops of the boots
  const S2 = Math.SQRT1_2, CUFF = 0.412;
  for (const m of [1, -1]) {
    const o = [m * (shoulderX + S2 * CUFF), 1.408 - S2 * CUFF, -0.012], n = [m * S2, -S2, 0];
    const arm = B.outline(o, n, 0.008, (x) => x * m > 0.2, 40);
    furBand(out, arm.ring, arm.N, 0.017, 0.026, (k) => B.skin(arm.ring[k].p[0], arm.ring[k].p[1], arm.ring[k].p[2]), 0.5, 10);
    const leg = B.outline([m * 0.09, 0.3, 0], [0, 1, 0], 0.007, (x) => x * m > 0, 40);
    furBand(out, leg.ring, [0, 1, 0], 0.015, 0.024, (k) => B.skin(leg.ring[k].p[0], leg.ring[k].p[1], leg.ring[k].p[2]), 0.5, 10);
  }
  // ---- two pom-poms down the breastbone
  for (const y of [1.3, 1.238]) {
    const z = B.frontZ(y);
    pom(out, [0, y, z + 0.012], 0.027, B.skin(0, y, z));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(out.sw, 4));
  geo.setAttribute('aData', new THREE.Float32BufferAttribute(out.data, 4));
  geo.setIndex(out.ix); geo.computeVertexNormals();
  const set = makeToonSet(SANTA_GLSL, { skinning: true, aData: true, doubleSide: true,
    uniforms: { C_BLACK: v3(pal.suit), C_WHITE: v3(pal.white), C_VIOLET: v3(pal.accent) } });
  set.uniforms.uOutlineW.value = 0.0009;
  const mesh = new THREE.SkinnedMesh(geo, applyToonSet(geo, set));
  mesh.name = 'kaguya-santa-dress';
  mesh.frustumCulled = false; mesh.bind(rig.skeleton, new THREE.Matrix4());
  return { mesh, set, geometry: geo };
}

// ---- the hat. In the head's own frame (the coordinates are those of her rest pose).
// Returns two geometries: the band with the lower crown, and the tip that hangs over to her left with its pom-pom —
// the tip is given about the point it bends at, so that it can swing there.
export function santaHatGeometry() {
  const still = { pos: [], si: [], sw: [], data: [], ix: [] }, tip = { pos: [], si: [], sw: [], data: [], ix: [] }, NO = [[0, 0, 0, 0], [1, 0, 0, 0]];
  // the band: pushed back a little on her head — higher over the fringe than at the nape
  const C = [0, 1.705, -0.0155], TILT = 0.15, ct = Math.cos(TILT), st = Math.sin(TILT);
  const fore = [0, st, ct], up = [0, ct, -st];      // (the ring's own "forward", and its axis)
  const K = 72, ring = [];
  for (let k = 0; k < K; k++) {
    const a = k / K * TAU, x = Math.sin(a) * 0.104, f = Math.cos(a) * 0.121;
    const p = [C[0] + x, C[1] + fore[1] * f, C[2] + fore[2] * f], ol = Math.hypot(Math.sin(a) / 0.104, Math.cos(a) / 0.121);
    ring.push({ p, out: [Math.sin(a) / 0.104 / ol, fore[1] * Math.cos(a) / 0.121 / ol, fore[2] * Math.cos(a) / 0.121 / ol] });
  }
  furBand(still, ring, up, 0.018, 0.026, () => NO, 0.35, 12);
  // the crown: sections along a spine that rises from the band and falls over to her left. [centre, half-width, half-depth]
  const spine = [
    [[0, 1.722, -0.018], 0.1, 0.116], [[0.004, 1.772, -0.024], 0.086, 0.096], [[0.024, 1.82, -0.031], 0.066, 0.07], [[0.062, 1.855, -0.038], 0.048, 0.049],
    [[0.106, 1.866, -0.044], 0.035, 0.035], [[0.148, 1.851, -0.048], 0.026, 0.026], [[0.178, 1.817, -0.05], 0.018, 0.018], [[0.193, 1.776, -0.05], 0.011, 0.011],
  ];
  const BEND = 3, pivot = spine[BEND][0].slice();
  const section = (target, i, origin) => {
    const [c, rx, rz] = spine[i], a = spine[Math.max(0, i - 1)][0], b = spine[Math.min(spine.length - 1, i + 1)][0];
    let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const tl = Math.hypot(t[0], t[1], t[2]); t = [t[0] / tl, t[1] / tl, t[2] / tl];
    // the section lies square to the spine: side = t × back, back kept toward -z
    let side = [t[1] * -1 - t[2] * 0, t[2] * 0 - t[0] * -1, 0]; const sl = Math.hypot(side[0], side[1], side[2]) || 1; side = [side[0] / sl, side[1] / sl, side[2] / sl];
    const front = [side[1] * t[2] - side[2] * t[1], side[2] * t[0] - side[0] * t[2], side[0] * t[1] - side[1] * t[0]];
    const g = part(target), M = 28, ids = [];
    for (let m = 0; m < M; m++) {
      const ph = m / M * TAU, wr = 1 + 0.035 * Math.cos(ph * 5 + i * 1.7) * smooth(0, 3, i);      // (soft creases where it folds over)
      const x = c[0] + (side[0] * Math.sin(ph) * rx + front[0] * Math.cos(ph) * rz) * wr - origin[0];
      const y = c[1] + (side[1] * Math.sin(ph) * rx + front[1] * Math.cos(ph) * rz) * wr - origin[1];
      const z = c[2] + (side[2] * Math.sin(ph) * rx + front[2] * Math.cos(ph) * rz) * wr - origin[2];
      ids.push(g.v([x, y, z], NO, [0, m / M, i / (spine.length - 1) * 0.6]));
    }
    return ids;
  };
  const sew = (target, A, Bq) => { const M = A.length; for (let m = 0; m < M; m++) { const n = (m + 1) % M; target.ix.push(A[m], Bq[m], Bq[n], A[m], Bq[n], A[n]); } };
  let prev = null, from = still.ix.length;
  for (let i = 0; i <= BEND; i++) { const s = section(still, i, [0, 0, 0]); if (prev) sew(still, prev, s); prev = s; }
  orient(still, from);
  prev = null; from = tip.ix.length;
  for (let i = BEND; i < spine.length; i++) { const s = section(tip, i, pivot); if (prev) sew(tip, prev, s); prev = s; }
  orient(tip, from);
  const end = spine[spine.length - 1][0];
  pom(tip, [end[0] + 0.006 - pivot[0], end[1] - 0.03 - pivot[1], end[2] - pivot[2]], 0.031, NO);
  const make = (o) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3));
    geo.setAttribute('aData', new THREE.Float32BufferAttribute(o.data, 4));
    geo.setIndex(o.ix); geo.computeVertexNormals();
    return geo;
  };
  return { still: make(still), tip: make(tip), pivot };
}
