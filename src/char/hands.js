// Hands: sculpted separately at fine resolution and attached rigidly to the hand bones.
// Authored in hand space: origin = wrist, +X towards the fingers, +Y = back of the hand, +Z = thumb side.
// The right hand is a fist closed around the sword hilt (hilt axis = Z through GRIP), the left hand is relaxed.
import { SDF, meshSDF } from '../core/sdf.js';
import { makeToonSet, applyToonSet } from './toon.js';

const DEG = Math.PI / 180;
export const GRIP = [0.062, -0.0235, 0.0];   // where the hilt axis crosses the fist
const HILT_R = 0.0158;

const FINGERS = [
  { z: 0.0255, x: 0.086, len: 0.068, r0: 0.0080, r1: 0.0062, open: [14, 34, 50], splay: 0.06 },   // index
  { z: 0.0085, x: 0.089, len: 0.076, r0: 0.0082, r1: 0.0063, open: [18, 42, 60], splay: 0.01 },   // middle
  { z: -0.0085, x: 0.087, len: 0.070, r0: 0.0079, r1: 0.0061, open: [22, 50, 70], splay: -0.04 }, // ring
  { z: -0.0245, x: 0.081, len: 0.055, r0: 0.0070, r1: 0.0055, open: [27, 57, 80], splay: -0.1 },  // little
];

export function digitsFor(pose) {
  const out = [];
  FINGERS.forEach((f) => {
    const pts = [], rad = [];
    if (pose === 'fist') {
      const z = f.z * 0.96, dx = f.x - 0.086;
      const R = HILT_R + f.r0 * 0.92;
      const cx = GRIP[0] + dx, cy = GRIP[1];
      pts.push([f.x - 0.002, -0.001, z]);
      const a0 = 50 * DEG, sweep = (f.len / R) * 0.94;
      const N = 7;
      for (let i = 0; i <= N; i++) { const a = a0 - (sweep * i) / N; pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R, z]); }
      for (let i = 0; i < pts.length; i++) rad.push(f.r0 + (f.r1 - f.r0) * (i / (pts.length - 1)));
    } else {
      const L = [0.45, 0.31, 0.24];
      let p = [f.x, 0, f.z];
      pts.push(p);
      for (let j = 0; j < 3; j++) {
        const a = f.open[j] * DEG, l = f.len * L[j];
        p = [p[0] + Math.cos(a) * l, p[1] - Math.sin(a) * l, p[2] + f.splay * l];
        pts.push(p);
      }
      rad.push(f.r0, f.r0 * 0.94, f.r0 * 0.86, f.r1);
    }
    out.push({ pts, rad, up0: [0, 1, 0] });
  });
  // thumb
  if (pose === 'fist') out.push({ pts: [[0.02, -0.005, 0.03], [0.034, -0.028, 0.043], [0.052, -0.047, 0.0455], [0.073, -0.045, 0.041]], rad: [0.0105, 0.0094, 0.0084, 0.0072], up0: [-0.55, -0.3, 0.78] });
  else out.push({ pts: [[0.02, -0.004, 0.028], [0.044, -0.012, 0.047], [0.066, -0.021, 0.055], [0.085, -0.03, 0.056]], rad: [0.0105, 0.0094, 0.0084, 0.0072], up0: [-0.35, 0.45, 0.82] });
  return out;
}

function nailFrames(digits) {
  // parallel-transport each digit's "back" direction to its tip
  const c = [], d = [], u = [], r = [];
  for (const dg of digits) {
    const P = dg.pts, n = P.length;
    let up = dg.up0.slice();
    let prev = null;
    for (let i = 0; i < n - 1; i++) {
      let t = [P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1], P[i + 1][2] - P[i][2]];
      const l = Math.hypot(t[0], t[1], t[2]) || 1; t = t.map((v) => v / l);
      if (prev) {
        // rotate up by the rotation taking prev -> t (Rodrigues)
        const ax = [prev[1] * t[2] - prev[2] * t[1], prev[2] * t[0] - prev[0] * t[2], prev[0] * t[1] - prev[1] * t[0]];
        const s = Math.hypot(ax[0], ax[1], ax[2]), co = prev[0] * t[0] + prev[1] * t[1] + prev[2] * t[2];
        if (s > 1e-6) {
          const k = ax.map((v) => v / s);
          const kxu = [k[1] * up[2] - k[2] * up[1], k[2] * up[0] - k[0] * up[2], k[0] * up[1] - k[1] * up[0]];
          const kdu = k[0] * up[0] + k[1] * up[1] + k[2] * up[2];
          up = up.map((v, j) => v * co + kxu[j] * s + k[j] * kdu * (1 - co));
        }
      }
      // keep up perpendicular to the tangent
      const dt = up[0] * t[0] + up[1] * t[1] + up[2] * t[2];
      up = up.map((v, j) => v - t[j] * dt);
      const ul = Math.hypot(up[0], up[1], up[2]) || 1; up = up.map((v) => v / ul);
      prev = t;
    }
    const tip = P[n - 1], rt = dg.rad[n - 1];
    c.push(new THREE.Vector3(tip[0] - prev[0] * 0.003, tip[1] - prev[1] * 0.003, tip[2] - prev[2] * 0.003));
    d.push(new THREE.Vector3(prev[0], prev[1], prev[2]));
    u.push(new THREE.Vector3(up[0], up[1], up[2]));
    r.push(rt);
  }
  return { c, d, u, r };
}

function buildHand(pose, h = 0.0024) {
  const s = new SDF();
  s.slack = 0.005;
  const palm = [];
  palm.push(s.ellipsoid([0.004, 0, 0], [0.02, 0.0165, 0.0235], { k: 0 }));
  palm.push(s.box([0.046, -0.001, 0.001], [0.036, 0.0055, 0.03], 0.0075, { k: 0.012 }));
  palm.push(s.ellipsoid([0.03, -0.006, 0.026], [0.022, 0.011, 0.014], { k: 0.01 }));
  const digits = digitsFor(pose);
  const groups = digits.map((dg) => {
    const g = [];
    for (let i = 0; i < dg.pts.length - 1; i++) g.push(s.rcone(dg.pts[i], dg.pts[i + 1], dg.rad[i], dg.rad[i + 1], { k: i === 0 ? 0.006 : 0.0015 }));
    return g;
  });
  const fist = pose === 'fist';
  const mesh = meshSDF(s, fist ? [-0.014, -0.064, -0.046] : [-0.014, -0.07, -0.05], fist ? [0.104, 0.022, 0.062] : [0.176, 0.022, 0.072], h);
  // per-vertex data: x = distance to the palm (glove ends at the knuckles), y = gap between the two nearest digits (creases)
  const data = new Float32Array(mesh.count * 4);
  for (let v = 0; v < mesh.count; v++) {
    const x = mesh.positions[v * 3], y = mesh.positions[v * 3 + 1], z = mesh.positions[v * 3 + 2];
    let pd = 1e9; for (const p of palm) pd = Math.min(pd, SDF.primDist(p, x, y, z));
    let d1 = 1e9, d2 = 1e9;
    for (const g of groups) { let d = 1e9; for (const p of g) d = Math.min(d, SDF.primDist(p, x, y, z)); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    data[v * 4] = Math.min(0.03, Math.max(-0.01, pd));
    data[v * 4 + 1] = Math.min(0.01, Math.max(0, d2 - d1));
    data[v * 4 + 2] = 1; data[v * 4 + 3] = 0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geo.setAttribute('aData', new THREE.BufferAttribute(data, 4));
  geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  console.log(`[hand ${pose}] verts=${mesh.count}`);
  return { geo, nails: nailFrames(digits) };
}

const handSurface = (classic = false) => /* glsl */`
uniform vec3 C_SKIN, C_BLACK, C_WHITE, C_GOLD, C_VIOLET, E_GLOW;
uniform vec3 uNailC[5], uNailD[5], uNailU[5];
uniform float uNailR[5];
uniform float uBare;
uniform float uFull;   // 1: a whole glove (the lunar frame), 0: fingerless
Surf surface(vec3 p, vec3 N){
  Surf s; s.base = C_SKIN; s.skin = 1.0; s.spec = 0.0; s.gloss = 30.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  float pd = vData.x, gap = vData.y;
  // fingerless glove: covers the palm up to the knuckles
  float palm = 1.0 - smoothstep(0.0050, 0.0058, pd);
  float glove = max(palm, uFull) * (1.0 - uBare);
${classic ? /* glsl */`  s.base = mix(s.base, C_BLACK, glove); s.skin *= 1.0 - glove; s.spec = mix(0.0, 0.45, glove); s.gloss = mix(30.0, 70.0, glove);
  if (uFull > 0.5) {
    // polished polymer, with the finger joints and the creases between the fingers drawn in
    gReal = 1.0; gRough = 0.24; gF0 = 0.07; s.base = C_BLACK * 0.55 + C_VIOLET * 0.02;
    float crease = (1.0 - smoothstep(0.0004, 0.0016, gap)) * (1.0 - palm);
    s.base = mix(s.base, s.base * 0.3, crease); gAO = 1.0 - 0.5 * crease;
  }
  float pip = smoothstep(0.0032, 0.004, pd) * palm * (1.0 - uFull) * (1.0 - uBare);
  s.base = mix(s.base, C_GOLD, pip); s.spec = mix(s.spec, 0.9, pip);
  // plate on the back of the hand
  float dz = abs(p.x - 0.046) / 0.026 + abs(p.z - 0.001) / 0.019;
  float plate = (1.0 - smoothstep(0.95, 1.0, dz)) * step(0.004, p.y) * glove * (1.0 - pip);
  s.base = mix(s.base, C_WHITE, plate); s.spec = mix(s.spec, 0.35, plate);
  gRough = mix(gRough, 0.3, plate); gCoat = plate * 0.3 * uFull;
  float prim = smoothstep(0.76, 0.81, dz) * plate;
  s.base = mix(s.base, C_GOLD, prim); s.spec = mix(s.spec, 0.9, prim);
  float gem = (1.0 - smoothstep(0.0048, 0.0056, length(vec2(p.x - 0.046, p.z - 0.001)))) * plate;
  s.base = mix(s.base, C_VIOLET, gem); s.emis += E_GLOW * gem * 0.8;
` : /* glsl */`  s.base = mix(s.base, C_BLACK, glove); s.skin *= 1.0 - glove; s.spec = mix(0.0, 0.18, glove); s.gloss = mix(30.0, 48.0, glove);
  if (uFull > 0.5) {
    // polished polymer, with the finger joints and the creases between the fingers drawn in
    gReal = 0.45; gRough = 0.48; gF0 = 0.045; s.base = C_BLACK * 0.8;
    float crease = (1.0 - smoothstep(0.0004, 0.0016, gap)) * (1.0 - palm);
    s.base = mix(s.base, s.base * 0.3, crease); gAO = 1.0 - 0.5 * crease;
  }
  float pip = smoothstep(0.0032, 0.004, pd) * palm * (1.0 - uFull) * (1.0 - uBare);
  s.base = mix(s.base, mix(C_BLACK, C_WHITE, 0.28), pip); s.spec = mix(s.spec, 0.25, pip);
  // plate on the back of the hand
  float dz = abs(p.x - 0.046) / 0.026 + abs(p.z - 0.001) / 0.019;
  float plate = (1.0 - smoothstep(0.95, 1.0, dz)) * step(0.004, p.y) * glove * (1.0 - pip);
  s.base = mix(s.base, C_BLACK * 1.25, plate); s.spec = mix(s.spec, 0.2, plate);
  gRough = mix(gRough, 0.48, plate); gCoat = plate * 0.08 * uFull;
  float prim = smoothstep(0.76, 0.81, dz) * plate;
  s.base = mix(s.base, C_BLACK * 0.72, prim);
  float gem = (1.0 - smoothstep(0.0048, 0.0056, length(vec2(p.x - 0.046, p.z - 0.001)))) * plate;
  s.base = mix(s.base, mix(C_GOLD, C_WHITE, 0.65), gem); gMetal = gem * 0.6;
`}
  // creases between the fingers
  float skinF = 1.0 - glove;
  float line = (1.0 - smoothstep(0.0004, 0.0015, gap)) * skinF;
  s.base = mix(s.base, s.base * vec3(0.7, 0.42, 0.46), line * 0.9);
  // fingertips blush a little
  // painted nails
  for (int i = 0; i < 5; i++) {
    vec3 d = p - uNailC[i];
    float a = dot(d, uNailD[i]) / 0.0064, b = dot(d, cross(uNailD[i], uNailU[i])) / (uNailR[i] * 0.82);
    float nm = (1.0 - smoothstep(0.8, 1.0, a * a + b * b)) * step(uNailR[i] * 0.25, dot(d, uNailU[i])) * skinF;
    s.base = mix(s.base, mix(C_VIOLET, vec3(1.0), 0.28), nm); s.spec = mix(s.spec, 0.9, nm); s.gloss = mix(s.gloss, 80.0, nm); s.skin *= 1.0 - nm;
    s.emis += C_VIOLET * nm * 0.12;
  }
  return s;
}
`;

const cache = {};
export function handData(lite = false) {
  const k = lite ? 'lite' : 'fine', h = lite ? 0.0034 : 0.0024;
  if (!cache[k]) cache[k] = { fist: buildHand('fist', h), open: buildHand('open', h) };
  return cache[k];
}

// side: 'R' | 'L'. Returns { mesh, set } with the mesh already parented to the hand bone.
export function buildHand_(rig, pal, side, pose, lite = false, full = false, classic = false) {
  const hd = handData(lite)[pose];
  const geo = new THREE.BufferGeometry();
  for (const k in hd.geo.attributes) geo.setAttribute(k, hd.geo.attributes[k]);
  geo.setIndex(hd.geo.index);
  const v3 = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
  const set = makeToonSet(handSurface(classic), {
    aData: true,
    uniforms: {
      C_SKIN: v3(pal.skin), C_BLACK: v3(pal.suit), C_WHITE: v3(pal.white), C_GOLD: v3(pal.gold), C_VIOLET: v3(pal.accent), E_GLOW: v3(pal.glow),
      uNailC: { value: hd.nails.c }, uNailD: { value: hd.nails.d }, uNailU: { value: hd.nails.u }, uNailR: { value: hd.nails.r },
      uFull: { value: full && !pal.bareHands ? 1 : 0 }, uBare: { value: pal.bareHands ? 1 : 0 },
    },
  });
  set.uniforms.uOutlineW.value = 0.0008;
  const mesh = new THREE.Mesh(geo, applyToonSet(geo, set));
  mesh.frustumCulled = false;
  const m = side === 'L' ? 1 : -1, S2 = Math.SQRT1_2;
  mesh.matrixAutoUpdate = false;
  mesh.matrix.makeBasis(new THREE.Vector3(m * S2, -S2, 0), new THREE.Vector3(m * S2, S2, 0), new THREE.Vector3(0, 0, 1));
  rig.b('hand' + side).add(mesh);
  return { mesh, set };
}
