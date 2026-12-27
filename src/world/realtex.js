// Procedural material textures for the realistic city kit. Everything is generated on canvas at load time.
//
// DET format (one texture per material, tileable):  R,G = tangent-space normal xy   B = albedo modulation (0.5 = neutral)
//                                                   A = roughness
// Albedo colour itself comes from the surface that uses the detail (instance tint, vertex colour, layout map).
import { rng } from './common.js';

export const TQ = { k: 1, aniso: 4, pot: false };   // resolution multiplier (1 high, 0.5 mid, 0.25 low), anisotropy, and whether textures must be powers of two (WebGL1); set by the kit
const cache = new Map();
// Shared for the life of the page. A stage that is freed must not take these with it: their canvases are released after the
// first upload, so a texture disposed with one district would come back as a single black texel in the next.
const keep = (t) => { if (t && t.isTexture) t.dispose = () => {}; else if (t && t.tex && t.tex.isTexture) t.tex.dispose = () => {}; return t; };
export function cached(key, make) { const k = key + '@' + TQ.k; if (!cache.has(k)) cache.set(k, keep(make())); return cache.get(k); }
export const sz = (n, min = 64) => Math.max(min, Math.round(n * TQ.k));
export function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// canvas -> texture. `free` releases the canvas backing store once the pixels are on the GPU.
export function texFrom(c, o = {}) {
  const t = new THREE.CanvasTexture(c);
  if (o.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = o.aniso || TQ.aniso;
  t.minFilter = o.mip === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = o.mip !== false;
  t.userData = { px: [c.width, c.height] };          // the canvas is released after the upload: remember what size it was
  if (o.free !== false) t.onUpdate = () => { c.width = c.height = 1; t.onUpdate = null; };
  return t;
}

// ------------------------------------------------------------------ noise fields (all tileable, Float32Array n*n, 0..1)
export function fbmRect(w, h, bx, by, oct, seed, gain = 0.5) {
  const out = new Float32Array(w * h);
  let amp = 1, tot = 0, fx = bx, fy = by;
  const xi = new Int32Array(w), xj = new Int32Array(w), xf = new Float32Array(w);
  for (let o = 0; o < oct && fx <= w && fy <= h; o++) {
    const r = rng(seed * 131 + o * 17 + 1), L = new Float32Array(fx * fy);
    for (let i = 0; i < L.length; i++) L[i] = r();
    const sx = fx / w, sy = fy / h;
    for (let x = 0; x < w; x++) { const u = x * sx, i = Math.floor(u); let t = u - i; t = t * t * (3 - 2 * t); xi[x] = i % fx; xj[x] = (i + 1) % fx; xf[x] = t; }
    for (let y = 0; y < h; y++) {
      const v = y * sy, j = Math.floor(v); let t = v - j; t = t * t * (3 - 2 * t);
      const r0 = (j % fy) * fx, r1 = ((j + 1) % fy) * fx, row = y * w;
      for (let x = 0; x < w; x++) {
        const a = L[r0 + xi[x]], b = L[r0 + xj[x]], c = L[r1 + xi[x]], d = L[r1 + xj[x]], tx = xf[x];
        out[row + x] += amp * ((a + (b - a) * tx) * (1 - t) + (c + (d - c) * tx) * t);
      }
    }
    tot += amp; amp *= gain; fx *= 2; fy *= 2;
  }
  const k = 1 / tot; for (let i = 0; i < out.length; i++) out[i] *= k;
  return out;
}
export function fbmTile(n, base, oct, seed, gain = 0.5) { return fbmRect(n, n, base, base, oct, seed, gain); }
export function white(n, seed) { const r = rng(seed), o = new Float32Array(n * n); for (let i = 0; i < o.length; i++) o[i] = r(); return o; }
export function blur(src, n, rad = 1, passes = 1) {
  let a = src, b = new Float32Array(n * n);
  const w = 1 / (rad * 2 + 1);
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < n; y++) { const row = y * n; for (let x = 0; x < n; x++) { let s = 0; for (let k = -rad; k <= rad; k++) s += a[row + ((x + k + n) % n)]; b[row + x] = s * w; } }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (let k = -rad; k <= rad; k++) s += b[((y + k + n) % n) * n + x]; a[y * n + x] = s * w; }
  }
  return a;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// pack height (normal), albedo modulation and roughness into a DET texture
function packDet(n, h, strength, albFn, roughFn, o = {}) {
  const c = mkCanvas(n, n), x = c.getContext('2d'), id = x.createImageData(n, n), d = id.data;
  for (let y = 0; y < n; y++) {
    const yu = ((y - 1 + n) % n) * n, yd = ((y + 1) % n) * n, row = y * n;
    for (let xx = 0; xx < n; xx++) {
      const i = row + xx;
      let nx = -(h[row + ((xx + 1) % n)] - h[row + ((xx - 1 + n) % n)]) * strength, ny = (h[yd + xx] - h[yu + xx]) * strength;
      const il = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      d[i * 4] = (nx * il * 0.5 + 0.5) * 255; d[i * 4 + 1] = (ny * il * 0.5 + 0.5) * 255;
      d[i * 4 + 2] = clamp01(albFn(i, xx, y)) * 255; d[i * 4 + 3] = clamp01(roughFn(i, xx, y)) * 255;
    }
  }
  x.putImageData(id, 0, 0);
  const t = texFrom(c, o);
  t.userData.size = o.size || 1;        // metres covered by one repeat
  return t;
}

// rectangular units in running bond: returns per-pixel unit id and distance to the unit's edge (in pixels)
function bondCells(n, cols, rows, stagger, jointPx) {
  const id = new Int32Array(n * n), edge = new Float32Array(n * n);
  const cw = n / cols, ch = n / rows;
  for (let y = 0; y < n; y++) {
    const r = Math.floor(y / ch), fy = y - r * ch;
    const off = stagger === 'herring' ? 0 : ((r % 2) * stagger * cw);
    for (let x = 0; x < n; x++) {
      const xs = (x + off) % n, c = Math.floor(xs / cw), fx = xs - c * cw;
      id[y * n + x] = r * cols + (c % cols);
      edge[y * n + x] = Math.min(Math.min(fx, cw - fx), Math.min(fy, ch - fy)) - jointPx * 0.5;
    }
  }
  return { id, edge };
}
const hashI = (i, s) => { let t = Math.imul(i + 0x9e3779b9 + s * 7919, 0x85ebca6b); t ^= t >>> 13; t = Math.imul(t, 0xc2b2ae35); t ^= t >>> 16; return (t >>> 0) / 4294967296; };

// ------------------------------------------------------------------ ground materials
// asphalt: coarse aggregate, tar binder, a few polished stones. one repeat = 3 m
export function texAsphalt() {
  return cached('asphalt', () => {
    const n = sz(512), big = fbmTile(n, 3, 5, 11), mid = fbmTile(n, 24, 3, 12), fine = blur(white(n, 13), n, 1, 1), chip = white(n, 14);
    const h = new Float32Array(n * n);
    for (let i = 0; i < h.length; i++) h[i] = fine[i] * 0.7 + mid[i] * 0.3 + (chip[i] > 0.985 ? 0.5 : 0);
    return packDet(n, h, 3.2 * (n / 512),
      (i) => 0.5 + (fine[i] - 0.5) * 0.55 + (big[i] - 0.5) * 0.3 + (chip[i] > 0.985 ? 0.3 : 0) + (mid[i] - 0.5) * 0.2,
      (i) => 0.74 + (mid[i] - 0.5) * 0.3 - (chip[i] > 0.985 ? 0.3 : 0), { size: 3 });
  });
}
// concrete flag pavers 30x30 cm with the odd cracked or replaced unit. one repeat = 2.4 m
export function texPaver() {
  return cached('paver', () => {
    const n = sz(512), cols = 8, { id, edge } = bondCells(n, cols, cols, 0, 2.2 * (n / 512));
    const fine = blur(white(n, 21), n, 1, 1), mid = fbmTile(n, 8, 4, 22), h = new Float32Array(n * n);
    const bev = 3 * (n / 512);
    for (let i = 0; i < h.length; i++) h[i] = sstep(-1, bev, edge[i]) * 0.8 + fine[i] * 0.16 + (hashI(id[i], 3) - 0.5) * 0.12;
    return packDet(n, h, 3.4 * (n / 512),
      (i) => { const j = sstep(-1, 1.5, edge[i]); return (0.5 + (hashI(id[i], 1) - 0.5) * 0.2 + (fine[i] - 0.5) * 0.28 + (mid[i] - 0.5) * 0.24) * (0.45 + 0.55 * j); },
      (i) => 0.62 + (hashI(id[i], 2) - 0.5) * 0.2 + (1 - sstep(-1, 1.5, edge[i])) * 0.25 + (fine[i] - 0.5) * 0.1, { size: 2.4 });
  });
}
// small interlocking pavers 10x20 cm, herringbone-ish running bond. one repeat = 1.6 m
export function texPaverSmall() {
  return cached('paverS', () => {
    const n = sz(512), { id, edge } = bondCells(n, 8, 16, 0.5, 1.8 * (n / 512));
    const fine = blur(white(n, 31), n, 1, 1), mid = fbmTile(n, 6, 4, 32), h = new Float32Array(n * n);
    for (let i = 0; i < h.length; i++) h[i] = sstep(-1, 2.5 * (n / 512), edge[i]) * 0.7 + fine[i] * 0.2 + (hashI(id[i], 3) - 0.5) * 0.2;
    return packDet(n, h, 3.0 * (n / 512),
      (i) => (0.5 + (hashI(id[i], 1) - 0.5) * 0.32 + (fine[i] - 0.5) * 0.25 + (mid[i] - 0.5) * 0.22) * (0.5 + 0.5 * sstep(-1, 1.2, edge[i])),
      (i) => 0.68 + (hashI(id[i], 2) - 0.5) * 0.2 + (fine[i] - 0.5) * 0.1, { size: 1.6 });
  });
}
// large granite slabs in irregular courses (temple approach). one repeat = 4.8 m
export function texStoneSlab() {
  return cached('slab', () => {
    const n = sz(512), fine = blur(white(n, 41), n, 1, 1), mid = fbmTile(n, 10, 4, 42), big = fbmTile(n, 3, 4, 43);
    const id = new Int32Array(n * n), edge = new Float32Array(n * n);
    // 6 courses of unequal height, each with its own slab lengths
    const r = rng(404), rowsH = [0.9, 0.7, 0.9, 0.6, 0.9, 0.8], tot = rowsH.reduce((a, b) => a + b, 0);
    let y0 = 0, uid = 0;
    rowsH.forEach((rh, ri) => {
      const y1 = ri === rowsH.length - 1 ? n : Math.round(y0 + rh / tot * n);
      const cuts = [0]; let cx = 0;
      while (cx < n - n * 0.14) { cx += n * (0.16 + r() * 0.2); if (cx < n - n * 0.1) cuts.push(Math.round(cx)); }
      cuts.push(n);
      for (let k = 0; k < cuts.length - 1; k++, uid++) for (let y = y0; y < y1; y++) for (let x = cuts[k]; x < cuts[k + 1]; x++) {
        id[y * n + x] = uid; edge[y * n + x] = Math.min(Math.min(x - cuts[k], cuts[k + 1] - 1 - x), Math.min(y - y0, y1 - 1 - y)) - 1.0 * (n / 512);
      }
      y0 = y1;
    });
    const h = new Float32Array(n * n);
    for (let i = 0; i < h.length; i++) h[i] = sstep(-1, 3 * (n / 512), edge[i]) * 0.9 + fine[i] * 0.1 + mid[i] * 0.1 + (hashI(id[i], 3) - 0.5) * 0.1;
    return packDet(n, h, 3.0 * (n / 512),
      (i) => (0.5 + (hashI(id[i], 1) - 0.5) * 0.26 + (fine[i] - 0.5) * 0.3 + (mid[i] - 0.5) * 0.2 + (big[i] - 0.5) * 0.2) * (0.4 + 0.6 * sstep(-1, 1.5, edge[i])),
      (i) => 0.5 + (hashI(id[i], 2) - 0.5) * 0.25 + (mid[i] - 0.5) * 0.2, { size: 4.8 });
  });
}

// ------------------------------------------------------------------ wall / cladding materials
// glazed brick-tile 227x60 mm, the skin of half the buildings in Tokyo. one repeat = 2.4 m
export function texTile() {
  return cached('tile', () => {
    const n = sz(512), { id, edge } = bondCells(n, 10, 32, 0.5, 2.0 * (n / 512));
    const fine = blur(white(n, 51), n, 1, 1), big = fbmTile(n, 3, 4, 52), streak = fbmStreak(n, 53), h = new Float32Array(n * n);
    for (let i = 0; i < h.length; i++) h[i] = sstep(-1, 2.2 * (n / 512), edge[i]) * 0.85 + (hashI(id[i], 3) - 0.5) * 0.16 + fine[i] * 0.05;
    return packDet(n, h, 2.6 * (n / 512),
      (i) => (0.52 + (hashI(id[i], 1) - 0.5) * 0.22 + (big[i] - 0.5) * 0.16 - (streak[i] - 0.5) * 0.14) * (0.35 + 0.65 * sstep(-1, 1.2, edge[i])),
      (i) => 0.3 + (hashI(id[i], 2) - 0.5) * 0.14 + (1 - sstep(-1, 1.2, edge[i])) * 0.55 + (fine[i] - 0.5) * 0.06, { size: 2.4 });
  });
}
function fbmStreak(n, seed) {   // vertical rain streaks: noise stretched along y
  const a = fbmRect(n, n, 32, 2, 3, seed, 0.6), b = fbmRect(n, n, 96, 3, 2, seed + 7), o = new Float32Array(n * n);
  for (let i = 0; i < o.length; i++) o[i] = a[i] * 0.65 + b[i] * 0.35;
  return o;
}
// cast concrete: stains, pitting, runs. one repeat = 4 m
export function texConcrete() {
  return cached('concrete', () => {
    const n = sz(512), big = fbmTile(n, 2, 6, 61), mid = fbmTile(n, 12, 4, 62), fine = blur(white(n, 63), n, 1, 1), pit = white(n, 64), streak = fbmStreak(n, 65);
    const h = new Float32Array(n * n);
    for (let i = 0; i < h.length; i++) h[i] = mid[i] * 0.45 + fine[i] * 0.35 - (pit[i] > 0.992 ? 0.8 : 0);
    return packDet(n, h, 1.6 * (n / 512),
      (i) => 0.5 + (big[i] - 0.5) * 0.42 + (mid[i] - 0.5) * 0.2 + (fine[i] - 0.5) * 0.14 - (streak[i] - 0.45) * 0.3 - (pit[i] > 0.992 ? 0.25 : 0),
      (i) => 0.8 + (mid[i] - 0.5) * 0.2 - (streak[i] - 0.5) * 0.2, { size: 4 });
  });
}
// coated metal / composite panels: almost flat, faint brushing and oil-canning. one repeat = 3 m
export function texPanel() {
  return cached('panel', () => {
    const n = sz(512), big = fbmTile(n, 2, 3, 71), w = white(n, 72), streak = fbmStreak(n, 73);
    const br = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) br[y * n + x] = w[y * n + (x >> 3)];   // horizontal brushing
    const h = new Float32Array(n * n);
    for (let i = 0; i < h.length; i++) h[i] = big[i] * 1.0 + br[i] * 0.03;
    return packDet(n, h, 1.4 * (n / 512),
      (i) => 0.5 + (br[i] - 0.5) * 0.06 + (big[i] - 0.5) * 0.1 - (streak[i] - 0.45) * 0.2,
      (i) => 0.36 + (br[i] - 0.5) * 0.1 + (streak[i] - 0.5) * 0.25, { size: 3 });
  });
}
// brick 210x60 mm with recessed mortar. one repeat = 2.2 m
export function texBrick() {
  return cached('brick', () => {
    const n = sz(512), { id, edge } = bondCells(n, 10, 30, 0.5, 2.6 * (n / 512));
    const fine = blur(white(n, 81), n, 1, 1), big = fbmTile(n, 3, 4, 82), h = new Float32Array(n * n);
    for (let i = 0; i < h.length; i++) h[i] = sstep(-1, 2.6 * (n / 512), edge[i]) * 0.8 + fine[i] * 0.25 + (hashI(id[i], 3) - 0.5) * 0.2;
    return packDet(n, h, 3.0 * (n / 512),
      (i) => (0.5 + (hashI(id[i], 1) - 0.5) * 0.36 + (fine[i] - 0.5) * 0.22 + (big[i] - 0.5) * 0.2) * (0.5 + 0.5 * sstep(-1, 1.4, edge[i])),
      (i) => 0.82 + (fine[i] - 0.5) * 0.15, { size: 2.2 });
  });
}
// lime plaster / painted render. one repeat = 3 m
export function texPlaster() {
  return cached('plaster', () => {
    const n = sz(256), big = fbmTile(n, 2, 5, 91), mid = fbmTile(n, 16, 3, 92), fine = blur(white(n, 93), n, 1, 1), streak = fbmStreak(n, 94);
    const h = new Float32Array(n * n);
    for (let i = 0; i < h.length; i++) h[i] = mid[i] * 0.6 + fine[i] * 0.3;
    return packDet(n, h, 1.2 * (n / 256),
      (i) => 0.5 + (big[i] - 0.5) * 0.3 + (fine[i] - 0.5) * 0.1 - (streak[i] - 0.45) * 0.26,
      (i) => 0.78 + (mid[i] - 0.5) * 0.2, { size: 3 });
  });
}
// timber boards with the grain running along v (vertical); 8 boards per repeat of 1.6 m
export function texWood() {
  return cached('wood', () => {
    const n = sz(512), g1 = fbmRect(n, n, 64, 2, 3, 101, 0.6), g2 = fbmRect(n, n, 128, 8, 2, 103), big = fbmTile(n, 4, 4, 102), fine = blur(white(n, 104), n, 1, 1), h = new Float32Array(n * n), g = new Float32Array(n * n);
    const bw = n / 8;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const b = Math.floor(x / bw), fx = x - b * bw, i = y * n + x;
      // each board takes its grain from a different part of the field
      const j = ((y + b * 151) % n) * n + ((x + b * 67) % n);
      g[i] = g1[j] * 0.6 + g2[j] * 0.3 + fine[i] * 0.1;
      h[i] = sstep(0, 2.5 * (n / 512), Math.min(fx, bw - fx)) * 0.7 + g[i] * 0.5;
    }
    return packDet(n, h, 2.2 * (n / 512),
      (i, x) => { const b = Math.floor(x / bw), fx = x - b * bw; return (0.5 + (g[i] - 0.5) * 0.55 + (hashI(b, 5) - 0.5) * 0.22 + (big[i] - 0.5) * 0.16) * (0.4 + 0.6 * sstep(0, 1.6, Math.min(fx, bw - fx))); },
      (i) => 0.62 + (g[i] - 0.5) * 0.3, { size: 1.6 });
  });
}
// kawara: interlocking pan tiles; ridges run along v (down the slope). 8 x 6 tiles per repeat of 2.4 m x 1.8 m (use a 4:3 uv scale)
export function texKawara() {
  return cached('kawara', () => {
    const n = sz(512), fine = blur(white(n, 111), n, 1, 1), big = fbmTile(n, 4, 4, 112), h = new Float32Array(n * n), sh = new Float32Array(n * n);
    const cw = n / 8, ch = n / 6;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = (x % cw) / cw, fy = (y % ch) / ch;
      // an S-profile across the tile and a step where each course overlaps the one below
      const prof = Math.pow(Math.sin(Math.min(1, fx / 0.72) * Math.PI), 0.8) * 0.75 + (fx > 0.72 ? Math.sin((fx - 0.72) / 0.28 * Math.PI) * 0.45 : 0);
      const lap = fy * 0.35;
      h[y * n + x] = prof + lap + fine[y * n + x] * 0.05;
      sh[y * n + x] = fy < 0.07 ? 0.55 : 1;
    }
    return packDet(n, h, 3.6 * (n / 512),
      (i, x, y) => (0.5 + (hashI(Math.floor(x / cw) + Math.floor(y / ch) * 8, 1) - 0.5) * 0.18 + (big[i] - 0.5) * 0.2 + (fine[i] - 0.5) * 0.08) * sh[i],
      (i) => 0.42 + (big[i] - 0.5) * 0.2 + (fine[i] - 0.5) * 0.08, { size: 2.4 });
  });
}
// painted steel: orange-peel paint, rivet rows every 30 cm, chips and rust weeps. one repeat = 2.4 m
export function texSteel() {
  return cached('steel', () => {
    const n = sz(512), big = fbmTile(n, 3, 4, 121), mid = fbmTile(n, 20, 3, 122), fine = blur(white(n, 123), n, 1, 2), streak = fbmStreak(n, 124), h = new Float32Array(n * n), rv = new Float32Array(n * n);
    const pitch = n / 8, rr = 5.5 * (n / 512);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const row = Math.floor(y / pitch) % 4 === 0;       // one rivet row in four pitches (every 1.2 m)
      const dx = (x % pitch) - pitch / 2, dy = (y % pitch) - pitch / 2, d = Math.sqrt(dx * dx + dy * dy);
      const riv = row ? Math.max(0, 1 - (d / rr) * (d / rr)) : 0;
      rv[y * n + x] = riv;
      h[y * n + x] = riv * 1.4 + fine[y * n + x] * 0.12 + mid[y * n + x] * 0.08;
    }
    return packDet(n, h, 2.6 * (n / 512),
      (i) => 0.5 + (big[i] - 0.5) * 0.22 + (mid[i] - 0.5) * 0.1 - Math.max(0, streak[i] - 0.55) * 0.9 + rv[i] * 0.08,
      (i) => 0.46 + (mid[i] - 0.5) * 0.2 + Math.max(0, streak[i] - 0.55) * 1.2, { size: 2.4 });
  });
}
// generic grime: fine pores and broad stains, no structure. one repeat = 2 m
export function texGrime() {
  return cached('grime', () => {
    const n = sz(256), big = fbmTile(n, 3, 5, 131), mid = fbmTile(n, 16, 3, 132), fine = blur(white(n, 133), n, 1, 1), h = new Float32Array(n * n);
    for (let i = 0; i < h.length; i++) h[i] = mid[i] * 0.5 + fine[i] * 0.5;
    return packDet(n, h, 1.0 * (n / 256), (i) => 0.5 + (big[i] - 0.5) * 0.34 + (fine[i] - 0.5) * 0.12 + (mid[i] - 0.5) * 0.12, (i) => 0.55 + (big[i] - 0.5) * 0.3 + (mid[i] - 0.5) * 0.2, { size: 2 });
  });
}
// leaves: clumpy dark foliage for canopy blobs. one repeat = 1.5 m
export function texLeaves() {
  return cached('leaves', () => {
    const n = sz(256), mid = fbmTile(n, 12, 4, 141), fine = blur(white(n, 142), n, 1, 1), big = fbmTile(n, 4, 3, 143), h = new Float32Array(n * n);
    for (let i = 0; i < h.length; i++) h[i] = mid[i] * 0.7 + fine[i] * 0.5;
    return packDet(n, h, 5.0 * (n / 256), (i) => 0.5 + (mid[i] - 0.5) * 0.7 + (fine[i] - 0.5) * 0.4 + (big[i] - 0.5) * 0.3, (i) => 0.45 + (fine[i] - 0.5) * 0.4, { size: 1.5 });
  });
}
// corrugated sheet / roller shutter slats running horizontally, 10 slats per repeat of 0.8 m
export function texShutter() {
  return cached('shutter', () => {
    const n = sz(256), fine = blur(white(n, 151), n, 1, 1), big = fbmTile(n, 3, 4, 152), streak = fbmStreak(n, 153), h = new Float32Array(n * n);
    const ph = n / 10;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const f = (y % ph) / ph; h[y * n + x] = Math.sin(f * Math.PI) * 0.9 + (f < 0.12 ? -0.5 : 0) + fine[y * n + x] * 0.04; }
    return packDet(n, h, 3.0 * (n / 256),
      (i, x, y) => (0.5 + (big[i] - 0.5) * 0.2 - (streak[i] - 0.45) * 0.3) * (((y % ph) / ph) < 0.12 ? 0.6 : 1),
      (i) => 0.5 + (big[i] - 0.5) * 0.2 + (streak[i] - 0.5) * 0.3, { size: 0.8 });
  });
}

// ------------------------------------------------------------------ a plain tileable noise canvas for 2D compositing (stains on layout maps etc.)
export function noiseCanvas(n, base, oct, seed, lo = 0, hi = 255, alpha = false) {
  const f = fbmTile(n, base, oct, seed), c = mkCanvas(n, n), x = c.getContext('2d'), id = x.createImageData(n, n), d = id.data;
  for (let i = 0; i < f.length; i++) {
    const v = lo + (hi - lo) * clamp01((f[i] - 0.25) * 2);
    if (alpha) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 0; d[i * 4 + 3] = v; } else { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  }
  x.putImageData(id, 0, 0);
  return c;
}
