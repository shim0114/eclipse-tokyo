// The "lunar frame": Kaguya's combat suit. Its own sculpt of the body (a slimmer waist, a longer line through hip and leg), the
// relief of the suit's hard parts (plates, rings, the spine unit), and its surface: a full-cover suit of matte weave, polished
// polymer, ribbed flex zones and white ceramic plate, lit as real materials (toon.js gReal) with fine detail in a bump map.
// The landmarks below are shared by the relief (JS, baked into the mesh) and the surface (GLSL): keep the two in step.
import { SDF, meshSDF } from '../../core/sdf.js';
import { skinWeightsFromSDF } from './heroine_body.js';
import { makeToonSet, applyToonSet } from '../toon.js';

const S2 = Math.SQRT1_2;
export const SUIT_SHOULDER = 0.141;      // half the width between her shoulder joints (the rig is built to it: heroine.js)
const SH = [SUIT_SHOULDER, 1.408, -0.012]; // shoulder joint
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const sband = (a, b, v, w = 0.004) => sst(a - w, a + w, v) * (1 - sst(b - w, b + w, v));

// ---- landmarks (bind pose, metres) ----
const legZc = (y) => (y > 0.515 ? 0.006 * (0.93 - y) / 0.415 : -0.018 + 0.024 * (y - 0.115) / 0.4);   // the leg's axis in z
const bootTop = (f) => 0.452 + 0.02 * f;                       // f: front-ness around the leg (sin of the angle)
const kneeD = (ax, y) => { const kx = Math.abs(ax - 0.09) / 0.035, ky = (y - 0.532) / 0.054; return Math.pow(kx, 1.45) + (ky > 0 ? Math.pow(ky, 1.6) : Math.pow(-ky / 1.6, 1.15)); };
const plateC = (y) => 0.088 + 0.075 * (1 - sst(0.67, 0.81, y)) + 0.2 * sst(0.962, 0.985, y);   // hip / thigh plate: ax - 0.9|z| > plateC
// the greave: a blade of plate down the front of the shin, a little to the outside (la: angle around the leg, 0 = outside, pi/2 = front)
const greaveSd = (la, y, bt) => { const ga = Math.abs(la - 1.4), hw = 0.58 + 0.34 * sst(0.2, 0.45, y); return Math.min(hw - ga, (bt - 0.05 * (ga / hw) * (ga / hw) - y) * 9, (y - 0.172) * 9); };
const beltY = (z) => 1.012 - 0.1 * z;                          // the belt sits lower in front
const ubY = (ax) => 1.236 + 5.0 * (ax - 0.066) * (ax - 0.066);   // the line under the bust
const yokeY = (ax, z) => {                                      // lower edge of the shoulder yoke
  const fr = 1.395 - 0.05 * Math.exp(-(ax / 0.03) * (ax / 0.03)) - 0.012 * sst(0.09, 0.13, ax);
  const bk = 1.35 + 0.014 * sst(0.03, 0.1, ax);
  return bk + (fr - bk) * sst(-0.03, 0.01, z);
};

function suitRelief(x, y, z, d) {
  if (d > 0.03 || d < -0.03) return d;
  const ax = Math.abs(x);
  let off = 0.0009;                                             // the suit has a little body everywhere
  const qx = ax - SH[0], qy = y - SH[1], qz = z - SH[2];
  const armT = (qx - qy) * S2;
  const px = qx - S2 * armT, py = qy + S2 * armT;
  const armR = Math.sqrt(px * px + py * py + qz * qz);
  if (armT > 0.02 && armR < 0.064 && y < 1.47) {
    // ---------------- arms ----------------
    const co = (px + py) * S2 / (armR + 1e-5);                  // 1 on the outer / upper side
    off += 0.0022 * (1 - sst(0.075, 0.092, armT)) * sst(-0.35, -0.1, co);                      // shoulder cap
    off += 0.0034 * sband(0.3, 0.462, armT, 0.005) * sst(-0.3, -0.05, co);                    // bracer
    off += 0.0013 * sband(0.315, 0.45, armT, 0.006) * sst(0.9, 0.97, co);                     // its spine
    off += 0.0016 * sband(0.2, 0.214, armT, 0.003);                                           // arm ring
    off += 0.003 * sband(0.47, 0.497, armT, 0.003);                                           // wrist ring
  } else if (y < 0.868) {
    // ---------------- legs ----------------
    const zc = legZc(y), lx = ax - 0.09, lz = z - zc, lr = Math.sqrt(lx * lx + lz * lz) + 1e-5;
    const f = lz / lr, o = lx / lr;
    const bt = bootTop(f);
    const boot = 1 - sst(bt - 0.004, bt + 0.004, y);
    const la = Math.atan2(lz, lx);
    const gre = sst(-0.03, 0.05, greaveSd(la, y, bt));
    off += boot * 0.0012 + 0.0032 * gre;
    off += 0.0012 * gre * Math.exp(-Math.pow((la - 1.4) / 0.14, 2));                          // the greave's ridge
    off += 0.0016 * sband(bt - 0.014, bt, y, 0.003);                                          // boot rim
    off += 0.0028 * sband(0.128, 0.16, y, 0.003);                                             // ankle ring
    off += 0.003 * (1 - sst(0.012, 0.02, y));                                                 // sole
    const kd = kneeD(ax, y);
    if (kd < 1.4) off += 0.0062 * (1 - sst(0.8, 1.12, kd)) * sst(-0.012, 0.012, lz);          // knee cap
    if (x > 0) off += 0.0024 * sband(0.704, 0.726, y, 0.003);                                 // thigh strap (left)
  } else if (ax < 0.2) {
    // ---------------- torso ----------------
    const yb = beltY(z);
    off += 0.0042 * sband(yb - 0.017, yb + 0.017, y, 0.003);                                  // belt
    if (z > 0.04) off += 0.004 * (1 - sst(0.026, 0.034, Math.hypot(x, y - yb)));              // buckle
    if (z > 0) off += 0.0012 * sband(ubY(ax) - 0.009, ubY(ax) - 0.001, y, 0.0025) * (1 - sst(0.13, 0.15, ax));   // band under the bust
    off += 0.0028 * sst(-0.004, 0.004, y - yokeY(ax, z)) * (1 - sst(1.43, 1.44, y));          // shoulder yoke
    off += 0.0034 * sband(1.446, 1.478, y, 0.003);                                            // collar ring
    if (z > 0.03) off += 0.003 * (1 - sst(0.019, 0.026, Math.hypot(x, y - 1.352)));           // core bezel
    if (z < -0.03) {
      const seg = 1 - 0.55 * sst(0.4, 0.47, Math.abs(((y - 1.0) / 0.034) % 1 - 0.5));
      off += 0.005 * (1 - sst(0.011, 0.016, ax)) * sband(1.0, 1.42, y, 0.004) * seg;          // spine unit
      off += 0.004 * (1 - sst(0.03, 0.038, Math.hypot(x, y - 1.365)));                        // reactor disc
    }
  }
  // hip / thigh plate (spans the two regions above)
  if (y > 0.58 && y < 0.99) off += 0.0028 * sst(0, 0.006, ax - 0.9 * Math.abs(z + 0.005) - plateC(y));
  return d - off;
}

export function buildSuitBodySDF(rig) {
  const I = rig.index;
  const s = new SDF();
  s.slack = 0.018;
  const both = (fn) => { fn(1, 'L'); fn(-1, 'R'); };
  const gl = (sd) => (I['glute' + sd] !== undefined ? I['glute' + sd] : I.hips);
  // ---- torso: pelvis, belly, waist, ribcage, shoulder girdle ----
  s.ellipsoid([0, 0.965, -0.002], [0.171, 0.105, 0.104], { bone: I.hips, k: 0 });
  both((m, sd) => s.ellipsoid([m * 0.071, 0.944, -0.068], [0.09, 0.098, 0.089], { bone: gl(sd), k: 0.045 }));
  s.ellipsoid([0, 1.03, 0.006], [0.119, 0.088, 0.082], { bone: I.hips, k: 0.045 });
  s.ellipsoid([0, 1.135, -0.002], [0.088, 0.11, 0.067], { bone: I.spine, k: 0.042 });
  s.ellipsoid([0, 1.29, -0.01], [0.119, 0.13, 0.087], { bone: I.chest, k: 0.05 });
  s.rcone([-0.074, 1.39, -0.016], [0.074, 1.39, -0.016], 0.037, 0.037, { bone: I.chest, k: 0.04 });
  both((m) => s.rcone([0, 1.462, -0.026], [m * 0.096, 1.408, -0.018], 0.027, 0.026, { bone: I.chest, k: 0.03 }));      // (the line from neck to shoulder slopes: that is what a long neck is)
  both((m) => s.ellipsoid([m * 0.068, 1.33, -0.08], [0.05, 0.062, 0.02], { bone: I.chest, k: 0.04 }));           // shoulder blades
  s.rcone([0, 1.07, -0.082], [0, 1.4, -0.108], 0.011, 0.011, { bone: I.chest, k: 0.03, op: 1 });                 // the furrow of the spine
  s.rcone([0, 1.065, 0.083], [0, 1.2, 0.083], 0.007, 0.007, { bone: I.spine, k: 0.03, op: 1 });                  // the midline of the belly
  // bust
  both((m, sd) => {
    s.ellipsoid([m * 0.064, 1.303, 0.049], [0.064, 0.075, 0.051], { bone: I['bust' + sd], k: 0.05, rot: [0.24, m * 0.2, 0] });
    s.ellipsoid([m * 0.066, 1.288, 0.063], [0.05, 0.048, 0.041], { bone: I['bust' + sd], k: 0.04 });
  });
  // neck
  s.rcone([0, 1.43, -0.02], [0, 1.565, 0.0], 0.0375, 0.0305, { bone: I.neck, k: 0.026 });
  // ---- arms (A pose, 45 degrees) ----
  both((m, sd) => {
    const S = [m * SH[0], SH[1], SH[2]];
    const dir = [m * S2, -S2, 0];
    const at = (t, o = [0, 0, 0]) => [S[0] + dir[0] * t + m * o[0], S[1] + dir[1] * t + o[1], S[2] + o[2]];
    s.sphere(at(0.006), 0.037, { bone: I['uarm' + sd], k: 0.032 });
    s.ellipsoid(at(0.05, [0.004, 0.004, 0]), [0.031, 0.047, 0.034], { bone: I['uarm' + sd], k: 0.03, rot: [0, 0, m * 0.785] });   // deltoid
    s.rcone(at(0.02), at(0.26), 0.034, 0.0275, { bone: I['uarm' + sd], k: 0.03 });
    s.sphere(at(0.262, [0, 0, -0.012]), 0.021, { bone: I['farm' + sd], k: 0.02 });                                              // point of the elbow
    s.rcone(at(0.26), at(0.345), 0.0285, 0.031, { bone: I['farm' + sd], k: 0.022 });
    s.rcone(at(0.345), at(0.492), 0.031, 0.0205, { bone: I['farm' + sd], k: 0.02 });
  });
  // ---- legs: the widest point sits at the hip joint and the thigh tapers early, which is what makes a leg read long ----
  both((m, sd) => {
    const K = [m * 0.09, 0.515, 0.006], A = [m * 0.092, 0.115, -0.018];
    s.rcone([m * 0.094, 0.89, -0.006], K, 0.09, 0.0455, { bone: I['thigh' + sd], k: 0.04 });
    s.ellipsoid([m * 0.092, 0.815, -0.012], [0.075, 0.15, 0.087], { bone: I['thigh' + sd], k: 0.03 });
    s.ellipsoid([m * 0.09, 0.72, 0.02], [0.048, 0.14, 0.048], { bone: I['thigh' + sd], k: 0.04 });           // front of the thigh
    s.ellipsoid([m * 0.089, 0.7, -0.028], [0.049, 0.13, 0.044], { bone: I['thigh' + sd], k: 0.04 });         // back of the thigh
    s.sphere([m * 0.09, 0.517, 0.012], 0.0445, { bone: I['shin' + sd], k: 0.022 });
    s.ellipsoid([m * 0.09, 0.526, 0.043], [0.024, 0.03, 0.014], { bone: I['shin' + sd], k: 0.02 });          // kneecap
    s.rcone(K, A, 0.042, 0.0262, { bone: I['shin' + sd], k: 0.02 });
    s.ellipsoid([m * 0.09, 0.402, -0.026], [0.042, 0.095, 0.0455], { bone: I['shin' + sd], k: 0.03 });       // calf, high
    s.rcone(A, [m * 0.092, 0.036, 0.074], 0.0315, 0.0285, { bone: I['foot' + sd], k: 0.02 });
    s.ellipsoid([m * 0.092, 0.025, 0.112], [0.033, 0.023, 0.054], { bone: I['foot' + sd], k: 0.02 });
    s.rcone([m * 0.092, 0.1, -0.046], [m * 0.092, 0.012, -0.059], 0.0235, 0.0115, { bone: I['foot' + sd], k: 0.014 });
  });
  s.post = suitRelief;
  return s;
}

const F = (v) => (+v).toFixed(5);
export const SUIT_SURF_GLSL = /* glsl */`
uniform vec3 C_SKIN, C_BLACK, C_WHITE, C_GOLD, C_VIOLET, E_GLOW;
uniform sampler2D uDecal;
float aastep(float e, float v){ float w = fwidth(v) * 0.8 + 1e-5; return smoothstep(e - w, e + w, v); }
float band(float a, float b, float v){ return aastep(a, v) * (1.0 - aastep(b, v)); }
float lineAt(float c, float hw, float v){ return band(c - hw, c + hw, v); }
float dash(float u, float n){ float f = fract(u * n); float w = fwidth(u * n) * 1.2; return smoothstep(0.4 - w, 0.4 + w, f) * (1.0 - smoothstep(1.0 - w, 1.0, f)); }
// distance to the nearest edge of a hexagonal tiling (0 on the edges)
float hexEdge(vec2 p){
  vec2 q = vec2(p.x * 1.1547005, p.y + p.x * 0.5773503), pi = floor(q), pf = fract(q);
  float v = mod(pi.x + pi.y, 3.0), ca = step(1.0, v), cb = step(2.0, v);
  vec2 ma = step(pf.xy, pf.yx);
  return dot(ma, 1.0 - pf.yx + ca * (pf.x + pf.y - 1.0) + cb * (pf.yx - 2.0 * pf.xy));
}
float legZc(float y){ return y > 0.515 ? 0.006 * (0.93 - y) / 0.415 : -0.018 + 0.024 * (y - 0.115) / 0.4; }
float plateC(float y){ return 0.088 + 0.075 * (1.0 - smoothstep(0.67, 0.81, y)) + 0.2 * smoothstep(0.962, 0.985, y); }
float greaveSd(float la, float y, float bt){ float ga = abs(la - 1.4), hw = 0.58 + 0.34 * smoothstep(0.2, 0.45, y); return min(hw - ga, min((bt - 0.05 * (ga / hw) * (ga / hw) - y) * 9.0, (y - 0.172) * 9.0)); }
float ubY(float ax){ return 1.236 + 5.0 * (ax - 0.066) * (ax - 0.066); }
float yokeY(float ax, float z){
  float fr = 1.395 - 0.05 * exp(-(ax / 0.03) * (ax / 0.03)) - 0.012 * smoothstep(0.09, 0.13, ax);
  float bk = 1.35 + 0.014 * smoothstep(0.03, 0.1, ax);
  return mix(bk, fr, smoothstep(-0.03, 0.01, z));
}
// a decal from the atlas (4 x 2 cells), uv 0..1 inside the cell
float decal(vec2 uv, float cx, float cy){
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  return texture2D(uDecal, vec2((cx + uv.x) * 0.25, 1.0 - (cy + 1.0 - uv.y) * 0.5)).r;
}
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.0; s.gloss = 40.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  float ax = abs(p.x);
  float pulse = 0.8 + 0.2 * sin(uTime * 2.0 + p.y * 7.0);
  float px = length(fwidth(p)) + 1e-6;                          // the size of a pixel on the suit, in metres
  // material masks (0..1) and the bump height (metres)
  float gls = 0.0, rib = 0.0, arm = 0.0, met = 0.0, gold = 0.0, lum = 0.0, dark = 0.0, rub = 0.0, skin = 0.0, h = 0.0, ao = 1.0, ink = 0.0, mark = 0.0, satin = 0.0;
  vec2 wuv = vec2(0.0);                                         // surface coordinates for the weave (metres)
  float ribU = 0.0;                                             // the coordinate the ribbing runs along
  // hip / thigh plate
  float sdP = ax - 0.9 * abs(p.z + 0.005) - plateC(p.y);
  float plate = aastep(0.0, sdP) * step(0.58, p.y) * step(p.y, 0.99);
  vec3 q = vec3(ax, p.y, p.z) - vec3(${F(SH[0])}, ${F(SH[1])}, ${F(SH[2])});
  vec3 ad = vec3(0.70711, -0.70711, 0.0);
  float armT = dot(q, ad);
  vec3 perp = q - ad * armT;
  float armR = length(perp);
  if (armT > 0.02 && armR < 0.064 && p.y < 1.47) {
    // ---------------- arms ----------------
    float co = dot(perp, vec3(0.70711, 0.70711, 0.0)) / (armR + 1e-5), si = perp.z / (armR + 1e-5);
    float aa = atan(si, co);
    wuv = vec2(aa * 0.034, armT); ribU = armT;
    float cap = (1.0 - aastep(0.084, armT)) * aastep(-0.22, co);
    float bsd = min(co + 0.17, min(armT - 0.3, 0.462 - armT) * 6.0);
    float brc = aastep(0.0, bsd);
    arm = brc;      // (the caps are the suit's own polymer now, edged in light: white balls on the shoulders made her broad)
    h += 0.0012 * smoothstep(-0.02, 0.05, bsd) * step(0.28, armT);
    // the bracer: a light slot along its spine, two cross lines, a mark
    float slot = lineAt(0.0, 0.05, aa) * band(0.33, 0.43, armT) * brc;
    lum += slot; arm *= 1.0 - slot;
    ink += (lineAt(0.352, 0.0011, armT) + lineAt(0.44, 0.0011, armT)) * brc * (1.0 - slot) * step(abs(aa), 1.2);
    mark += decal(vec2((armT - 0.365) / 0.07, (0.5 - aa) / 0.42), 2.0, 0.0) * brc * 0.7 * step(0.0, p.x) * step(0.1, aa);
    // upper arm: polished above the ring, a lit ring, ribbed over the elbow
    gls = 1.0 - aastep(0.2, armT);
    lum += lineAt(0.0875, 0.0013, armT) * aastep(-0.22, co) * 0.7;
    gold += lineAt(0.0925, 0.0009, armT) * aastep(-0.22, co);
    float ring = band(0.2, 0.214, armT);
    met += ring; lum += lineAt(0.207, 0.0016, armT);
    rib = band(0.226, 0.298, armT) * (1.0 - brc);
    gls += band(0.3, 0.47, armT) * (1.0 - brc) * 0.0;
    float wr = band(0.47, 0.497, armT);
    met += wr; gold += lineAt(0.4835, 0.0018, armT);
    // seams of the cap
    ink += lineAt(0.084, 0.0012, armT) * aastep(-0.22, co) * 0.8;
    ao *= 1.0 - 0.5 * band(0.084, 0.092, armT) * (1.0 - cap);
  } else if (p.y < 0.868) {
    // ---------------- legs ----------------
    float zc = legZc(p.y);
    vec2 lv = vec2(ax - 0.09, p.z - zc);
    float lr = length(lv) + 1e-5, la = atan(lv.y, lv.x), f = lv.y / lr, o = lv.x / lr;
    wuv = vec2(la * 0.056, p.y); ribU = p.y;
    float bt = ${F(0.452)} + 0.02 * f;
    float boot = 1.0 - aastep(bt, p.y);
    // thigh: polished front, matte weave inside and behind, a stitched seam where they meet
    float fr = smoothstep(0.1, 0.22, f + 0.25 * o);
    gls = fr * (1.0 - boot);
    float seamF = (1.0 - boot) * step(0.6, p.y) * (1.0 - plate);
    h += 0.0005 * lineAt(0.16, 0.012, f + 0.25 * o) * seamF;
    ink += lineAt(0.16, 0.004, f + 0.25 * o) * seamF * 0.7;
    // behind the knee the suit is ribbed
    rib = band(0.452, 0.61, p.y) * (1.0 - smoothstep(-0.1, 0.25, f));
    gls *= 1.0 - rib;
    // knee cap: a small shield with a gold rim and a lit point
    float kx = abs(ax - 0.09) / 0.035, ky = (p.y - 0.532) / 0.054;
    float kd = pow(kx, 1.45) + (ky > 0.0 ? pow(ky, 1.6) : pow(-ky / 1.6, 1.15));
    float knee = (1.0 - aastep(1.0, kd)) * step(0.0, lv.y);
    float krim = band(0.8, 1.0, kd) * knee;
    arm = max(arm, knee * (1.0 - krim)); gold += krim;
    h += 0.0012 * (1.0 - smoothstep(0.55, 1.0, kd)) * step(0.0, lv.y);
    lum += (1.0 - aastep(0.0085, length(vec2(ax - 0.09, (p.y - 0.548) * 0.55)))) * knee;
    ink += lineAt(0.5, 0.03, kd) * knee * step(p.y, 0.53) * 0.5;
    ao *= 1.0 - 0.45 * band(1.0, 1.3, kd) * step(0.0, lv.y);
    // boot: a polished shell with a blade of ceramic down the shin, rings at the top and the ankle
    float gsd = greaveSd(la, p.y, bt);
    float gre = aastep(0.0, gsd);
    arm = max(arm, gre);
    gls = mix(gls, 1.0, boot * (1.0 - gre));
    h += 0.0011 * smoothstep(-0.03, 0.06, gsd);
    ao *= 1.0 - 0.4 * band(-0.07, 0.0, gsd) * boot;
    float rimB = band(bt - 0.014, bt, p.y) * (1.0 - gre);
    met = max(met, rimB); gold += lineAt(bt - 0.007, 0.0013, p.y) * (1.0 - gre);
    // the greave's lines: a lit groove inside its outer edge, two cross seams, three vents under the tip, a mark
    float edge = lineAt(0.085, 0.016, gsd) * step(la, 1.4) * band(0.215, bt - 0.075, p.y);
    lum += edge; arm *= 1.0 - edge;
    ink += (lineAt(0.262, 0.0011, p.y + 0.02 * abs(la - 1.4)) + lineAt(0.352, 0.0011, p.y + 0.02 * abs(la - 1.4))) * gre * (1.0 - edge);
    ink += lineAt(1.4, 0.012, la) * gre * band(0.19, 0.25, p.y) * 0.7;
    float vent = step(0.5, fract((la - 1.4) * 9.0 + 0.5)) * lineAt(1.4, 0.17, la) * band(bt - 0.085, bt - 0.062, p.y) * gre;
    dark += vent; h -= 0.0006 * vent;
    mark += decal(vec2((1.38 - la) / 0.62, (p.y - 0.296) / 0.04), 1.0, 0.0) * gre * 0.6 * step(0.0, p.x);
    // back seam of the boot, stitched
    ink += lineAt(-1.5708, 0.02, la) * boot * step(0.17, p.y) * (1.0 - rimB) * dash(p.y, 60.0) * 0.6;
    // a light line down the outside of the boot
    lum += lineAt(0.0, 0.03, la) * boot * band(0.2, bt - 0.03, p.y) * (1.0 - gre) * 0.8;
    // ankle ring, foot, sole, heel
    float ank = band(0.128, 0.16, p.y);
    met = max(met, ank); arm *= 1.0 - ank; gls *= 1.0 - ank;
    gold += lineAt(0.1325, 0.0013, p.y) + lineAt(0.1555, 0.0013, p.y);
    dark += ank * step(0.5, fract(la * 1.9099 + 0.25)) * band(0.138, 0.15, p.y);
    float toe = aastep(0.102, p.z) * (1.0 - aastep(0.05, p.y)) * (1.0 - ank);
    arm = max(arm, toe * 0.0);
    ink += lineAt(0.086, 0.0012, p.z - 0.3 * (p.y - 0.03)) * (1.0 - aastep(0.062, p.y)) * 0.8;
    lum += lineAt(0.094, 0.0014, p.z - 0.3 * (p.y - 0.03)) * (1.0 - aastep(0.058, p.y)) * step(0.016, p.y) * 0.7;
    float sole = 1.0 - aastep(0.015, p.y);
    rub = sole; arm *= 1.0 - sole; gls *= 1.0 - sole;
    float heel = (1.0 - aastep(-0.034, p.z)) * (1.0 - aastep(0.094, p.y)) * (1.0 - sole);
    gold = max(gold, heel); gls *= 1.0 - heel;
    lum += lineAt(0.055, 0.004, p.y) * heel;
    // thigh strap with a clasp (left leg)
    float strap = band(0.704, 0.726, p.y) * step(0.0, p.x) * (1.0 - plate);
    dark = max(dark, strap); gls *= 1.0 - strap;
    gold += lineAt(0.715, 0.0012, p.y) * strap * step(f, 0.9);
    h += 0.0008 * strap;
    ao *= 1.0 - 0.4 * (band(0.696, 0.704, p.y) + band(0.726, 0.734, p.y)) * step(0.0, p.x) * (1.0 - plate);
    // plate on the outer thigh: a lit groove inside its edge, a dark inset with a mark, a cross seam
    float pedge = lineAt(0.0065, 0.0016, sdP) * step(0.68, p.y);
    lum += pedge * plate;
    float inset = aastep(0.022, sdP - 0.012 * smoothstep(0.86, 0.8, p.y)) * band(0.79, 0.868, p.y) * plate;
    dark = max(dark, inset);
    mark += decal(vec2((0.03 - p.z) / 0.07, (p.y - 0.805) / 0.042), 0.0, 0.0) * inset * 0.8 * step(0.0, p.x);
    ink += lineAt(0.772, 0.0011, p.y + 0.4 * (sdP - 0.03)) * plate * (1.0 - pedge);
  } else {
    // ---------------- torso ----------------
    float front = smoothstep(-0.03, 0.0, p.z), back = 1.0 - front;
    float ta = atan(p.x, p.z);
    wuv = vec2(ta * 0.105, p.y); ribU = p.y;
    float side = smoothstep(0.55, 0.75, abs(sin(ta)) * 1.0 - 0.0) ;   // the flanks
    // waist: a matte centre panel, polished panels beside it, ribbed flanks, piped seams between them
    float cw = 0.04 + 0.5 * (p.y - 1.13) * (p.y - 1.13);
    float waist = band(1.03, 1.3, p.y);
    float cen = 1.0 - aastep(cw, ax);
    float flank = aastep(0.098 - 0.03 * smoothstep(1.2, 1.3, p.y) + 0.35 * (p.y - 1.13) * (p.y - 1.13), ax) * (1.0 - smoothstep(-0.07, -0.03, p.z) * 0.0);
    rib = flank * band(1.03, 1.27, p.y) * smoothstep(-0.075, -0.045, p.z) * (1.0 - smoothstep(0.03, 0.06, p.z));
    gls = waist * (1.0 - cen * front) * (1.0 - rib);
    float pipe = lineAt(cw, 0.0016, ax) * waist * front;
    gold += pipe * 0.0; lum += pipe * 0.55; h += 0.0006 * lineAt(cw, 0.004, ax) * waist * front;
    // fine seams on the centre panel: the midline and two cross seams, stitched
    ink += (lineAt(0.0, 0.0009, p.x) * band(1.035, 1.24, p.y) + (lineAt(1.095, 0.0009, p.y) + lineAt(1.175, 0.0009, p.y)) * dash(p.x, 240.0)) * cen * front * 0.55;
    // bust: polished, with the white band beneath it
    float ub = ubY(ax);
    float bustM = aastep(ub, p.y) * (1.0 - aastep(yokeY(ax, p.z), p.y)) * front * (1.0 - aastep(0.15, ax));
    gls = max(gls, bustM); satin = bustM;
    float ubb = band(ub - 0.009, ub - 0.001, p.y) * front * (1.0 - aastep(0.142, ax));
    met = max(met, ubb); gls *= 1.0 - ubb;
    gold += lineAt(ub - 0.005, 0.0011, p.y) * ubb;
    ao *= 1.0 - 0.55 * band(ub - 0.03, ub - 0.011, p.y) * front * (1.0 - aastep(0.13, ax));
    s.shadow -= 0.5 * smoothstep(ub - 0.034, ub - 0.012, p.y) * (1.0 - aastep(ub - 0.011, p.y)) * front * (1.0 - aastep(0.118, ax));
    // the band carries round the back to the spine unit
    float bband = band(1.24, 1.248, p.y) * back;
    met = max(met, bband); gls *= 1.0 - bband;
    // shoulder yoke and collar
    float yk = yokeY(ax, p.z);
    float yoke = aastep(yk, p.y) * (1.0 - aastep(1.435, p.y));
    arm = max(arm, yoke); gls *= 1.0 - yoke;
    h += 0.001 * smoothstep(yk - 0.002, yk + 0.004, p.y) * (1.0 - step(1.435, p.y));
    ao *= 1.0 - 0.5 * band(yk - 0.012, yk, p.y);
    lum += lineAt(yk + 0.0055, 0.0013, p.y) * yoke * step(0.024, ax);
    ink += lineAt(0.085, 0.0011, ax - 0.5 * (p.y - 1.4)) * yoke * 0.85 + lineAt(1.43, 0.0011, p.y + 0.12 * ax) * yoke * back * 0.85;
    mark += decal(vec2((p.x - 0.03) / 0.075, (p.y - 1.402) / 0.03), 0.0, 1.0) * yoke * front * 0.7;
    mark += decal(vec2((0.1 - p.x) / 0.085, (p.y - 1.383) / 0.042), 3.0, 0.0) * yoke * back * 0.7;
    float neck = band(1.435, 1.446, p.y);
    rib = max(rib, neck); gls *= 1.0 - neck;
    float col = band(1.446, 1.478, p.y);
    arm = max(arm, col); gls *= 1.0 - col;
    gold += (lineAt(1.4485, 0.0014, p.y) + lineAt(1.4755, 0.0014, p.y));
    float cgem = (1.0 - aastep(0.0068, length(vec2(p.x, p.y - 1.462)))) * step(0.0, p.z);
    lum += cgem * 1.4;
    skin = aastep(1.478, p.y);
    // core: a lit hexagon in a metal bezel under the notch of the yoke
    vec2 cq = vec2(p.x, p.y - 1.352);
    float chex = max(abs(cq.x) * 0.866 + abs(cq.y) * 0.5, abs(cq.y));
    float bez = (1.0 - aastep(0.024, chex)) * step(0.03, p.z);
    met = max(met, bez); arm *= 1.0 - bez; gls *= 1.0 - bez;
    float core = (1.0 - aastep(0.0155, chex)) * step(0.03, p.z);
    lum += core * 0.95; met *= 1.0 - core;
    gold += band(0.0155, 0.0185, chex) * step(0.03, p.z);
    h += 0.001 * (1.0 - smoothstep(0.02, 0.026, chex)) * step(0.03, p.z);
    // belt: black segments on a metal band, gold edges, the crescent buckle
    float yb = 1.012 - 0.1 * p.z;
    float belt = band(yb - 0.017, yb + 0.017, p.y);
    float seg = step(0.12, fract(ta * 2.8648 + 0.5));
    met = max(met, belt); arm *= 1.0 - belt; gls *= 1.0 - belt; rib *= 1.0 - belt;
    dark = max(dark, belt * band(yb - 0.0105, yb + 0.0105, p.y) * seg);
    gold += (lineAt(yb - 0.0145, 0.0013, p.y) + lineAt(yb + 0.0145, 0.0013, p.y)) * belt;
    ao *= 1.0 - 0.5 * (band(yb - 0.027, yb - 0.017, p.y) + band(yb + 0.017, yb + 0.025, p.y));
    vec2 bq = vec2(p.x, p.y - yb);
    float br = length(bq);
    float buck = (1.0 - aastep(0.031, br)) * step(0.04, p.z);
    dark = mix(dark, 1.0, buck); met = mix(met, 0.0, buck);
    gold = mix(gold, band(0.026, 0.031, br), buck);
    float moon = (1.0 - aastep(0.019, br)) * aastep(0.0165, length(bq - vec2(0.0085, 0.004))) * step(0.04, p.z);
    lum += moon * 1.5;
    // pelvis: polished inside a V seam, matte weave on the inner thigh
    float vline = p.y - (0.9 + 1.05 * ax);
    float pel = (1.0 - aastep(yb - 0.017, p.y)) * smoothstep(-0.02, 0.01, p.z);
    gls = max(gls, pel * (1.0 - plate));
    ink += lineAt(0.0, 0.0011, vline) * front * (1.0 - plate) * (1.0 - aastep(yb - 0.017, p.y)) * 0.6;
    h += 0.0004 * lineAt(0.0, 0.004, vline) * front * (1.0 - aastep(yb - 0.017, p.y));
    // back: the spine unit, the reactor ring, polished blades over the shoulder blades, seams over the small of the back
    float sp = (1.0 - aastep(0.0135, ax)) * band(1.0, 1.42, p.y) * back;
    float sf = abs(fract((p.y - 1.0) / 0.034) - 0.5);
    float sgap = aastep(0.43, sf);
    arm = max(arm, sp * (1.0 - sgap)); dark = max(dark, sp * sgap); gls *= 1.0 - sp; rib *= 1.0 - sp;
    lum += (1.0 - aastep(0.0022, ax)) * band(1.0, 1.42, p.y) * back * (1.0 - sgap) * 0.9;
    h += 0.001 * (1.0 - smoothstep(0.009, 0.014, ax)) * back * (1.0 - smoothstep(0.36, 0.45, sf)) * band(1.0, 1.42, p.y);
    ao *= 1.0 - 0.5 * band(0.0135, 0.021, ax) * band(1.0, 1.42, p.y) * back;
    float rr = length(vec2(p.x, p.y - 1.365));
    float disc = (1.0 - aastep(0.036, rr)) * step(p.z, -0.05);
    met = mix(met, 1.0, disc); arm *= 1.0 - disc; dark *= 1.0 - disc;
    float rring = band(0.022, 0.0275, rr) * step(p.z, -0.05);
    lum = mix(lum, 0.0, disc); lum += rring * 1.5 * step(0.2, fract(atan(p.x, p.y - 1.365) * 1.2732 + 0.1));
    dark = max(dark, (1.0 - aastep(0.016, rr)) * step(p.z, -0.05));
    gold += band(0.033, 0.036, rr) * step(p.z, -0.05);
    float blade = band(0.03, 0.105, ax - 0.25 * (p.y - 1.3)) * band(1.265, 1.345, p.y) * back;
    gls = max(gls, blade * (1.0 - yoke) * (1.0 - bband));
    float sway = p.y - (1.06 + 0.9 * ax);
    ink += lineAt(0.0, 0.0011, sway) * back * band(1.045, 1.2, p.y) * (1.0 - sp) * step(0.016, ax) * 0.7;
    lum += lineAt(0.012, 0.0012, sway) * back * band(1.06, 1.2, p.y) * (1.0 - sp) * step(0.03, ax) * 0.5;
    // plate on the hip: the lit groove and the dark inset carry on from the thigh
    float pedge = lineAt(0.0065, 0.0016, sdP);
    lum += pedge * plate;
    float inset = aastep(0.022, sdP) * band(0.868, 0.94, p.y - 0.25 * (sdP - 0.022)) * plate;
    dark = max(dark, inset);
  }
  // hip / thigh plate
  arm = max(arm, plate * (1.0 - lum)); gls *= 1.0 - plate; rib *= 1.0 - plate;
  h += 0.0011 * smoothstep(-0.001, 0.005, sdP) * step(0.58, p.y) * step(p.y, 0.99);
  ao *= 1.0 - 0.45 * (1.0 - smoothstep(-0.008, 0.0, sdP)) * smoothstep(-0.02, -0.008, sdP) * step(0.6, p.y) * step(p.y, 0.985);
  lum = clamp(lum, 0.0, 1.8); ink = clamp(ink, 0.0, 1.0); gold = clamp(gold, 0.0, 1.0); met = clamp(met, 0.0, 1.0);
  // ---- compose the materials ----
  float fine = 1.0 - smoothstep(0.0005, 0.0016, px);            // fine patterns dissolve before they can shimmer
  vec3 fab = C_BLACK * 1.25 + vec3(0.012, 0.011, 0.018);
  float hx = hexEdge(wuv * 260.0);
  float weave = smoothstep(0.0, 0.22, hx);
  vec3 base = fab * mix(1.0, mix(0.72, 1.06, weave), fine);
  float rough = 0.62, f0 = 0.04;
  h += 0.00012 * weave * fine * (1.0 - max(max(gls, arm), max(met, rib)));
  // ribbed flex zones
  float rr2 = 0.5 + 0.5 * sin(ribU * 1150.0);
  float ribFine = 1.0 - smoothstep(0.0012, 0.004, px);
  base = mix(base, C_BLACK * mix(0.8, mix(0.55, 1.0, rr2), ribFine), rib); rough = mix(rough, 0.5, rib);
  h += 0.0004 * rr2 * rib * ribFine;
  // polished polymer
  base = mix(base, C_BLACK * 0.5 + C_VIOLET * 0.022, gls); rough = mix(rough, 0.2, gls); f0 = mix(f0, 0.075, gls);
  // (over the bust the polymer is satin, not wet: a broad sheen follows the form where pin-point highlights made two glass balls of it)
  rough = mix(rough, 0.4, satin); base = mix(base, C_BLACK * 0.62 + C_VIOLET * 0.05, satin);
  // rubber, dark insets
  base = mix(base, vec3(0.03, 0.028, 0.04), rub); rough = mix(rough, 0.8, rub);
  // ceramic plate
  float am = clamp(arm, 0.0, 1.0);
  base = mix(base, C_WHITE * 0.93, am); rough = mix(rough, 0.3, am); f0 = mix(f0, 0.05, am); gCoat = am * 0.3;
  // metal fittings (a cool titanium), gold trims
  base = mix(base, vec3(0.42, 0.43, 0.5), met); rough = mix(rough, 0.34, met); gMetal = met;
  base = mix(base, vec3(0.045, 0.04, 0.06), dark); rough = mix(rough, 0.45, dark); gMetal *= 1.0 - dark; gCoat *= 1.0 - dark;
  base = mix(base, C_GOLD, gold); rough = mix(rough, 0.28, gold); gMetal = max(gMetal * (1.0 - gold), gold);
  // seams and marks
  float inkF = 1.0 - smoothstep(0.002, 0.006, px);
  base = mix(base, base * 0.25, ink * (0.35 + 0.65 * inkF)); h -= 0.0005 * ink * inkF;
  base = mix(base, mix(vec3(0.1, 0.09, 0.14), C_WHITE, 1.0 - am), mark * inkF);
  // light
  float lm = clamp(lum, 0.0, 1.0);
  base = mix(base, C_VIOLET, lm); gMetal *= 1.0 - lm; gCoat *= 1.0 - lm;
  s.emis = E_GLOW * lum * pulse * 0.85 * uSuitGlow;
  // the neck above the collar is skin, shaded like the face
  base = mix(base, C_SKIN, skin);
  s.base = base; s.skin = skin; s.spec = 0.05 * skin; s.gloss = 56.0;
  gReal = 1.0 - skin; gRough = rough; gF0 = f0; gAO = ao; gH = h * (1.0 - skin);
  if (skin > 0.0) s.shadow -= 2.0 * smoothstep(-0.0012, 0.0012, p.y - (1.4825 + 4.5 * ax * ax)) * step(-0.012, p.z);
  return s;
}
`;

// a small sheet of marks: unit code, maker's line, moon phases, a warning chevron (white on black; 4 x 2 cells)
function makeDecalTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 256);
  x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'left';
  const cell = (i, j) => [i * 256, j * 128];
  // (0,0) unit code
  { const [ox, oy] = cell(0, 0); x.font = '700 54px "Helvetica Neue", Arial, sans-serif'; x.fillText('KGY-07', ox + 14, oy + 44); x.font = '600 20px Arial, sans-serif'; x.fillText('LUNAR FRAME / TYPE-B', ox + 16, oy + 92); x.fillRect(ox + 14, oy + 72, 226, 3); }
  // (1,0) ticks and a number
  { const [ox, oy] = cell(1, 0); for (let i = 0; i < 16; i++) x.fillRect(ox + 14 + i * 14, oy + 22, i % 4 === 0 ? 6 : 3, i % 4 === 0 ? 48 : 30); x.font = '700 34px Arial, sans-serif'; x.fillText('02', ox + 16, oy + 98); x.font = '600 18px Arial, sans-serif'; x.fillText('PHOTON LINE', ox + 76, oy + 100); }
  // (2,0) chevrons
  { const [ox, oy] = cell(2, 0); x.lineWidth = 9; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(ox + 26 + i * 52, oy + 26); x.lineTo(ox + 58 + i * 52, oy + 64); x.lineTo(ox + 26 + i * 52, oy + 102); x.stroke(); } }
  // (3,0) moon phases
  { const [ox, oy] = cell(3, 0); for (let i = 0; i < 5; i++) { const cx = ox + 34 + i * 47, cy = oy + 52, r = 17; x.beginPath(); x.arc(cx, cy, r, 0, 6.2832); x.lineWidth = 3; x.stroke(); x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 6.2832); x.clip(); x.fillRect(cx - r, cy - r, r * 2 * (i / 4), r * 2); x.restore(); } x.font = '600 20px Arial, sans-serif'; x.fillText('TSUKUYOMI DRIVE', ox + 20, oy + 100); }
  // (0,1) small caption
  { const [ox, oy] = cell(0, 1); x.font = '700 40px Arial, sans-serif'; x.fillText('K-07', ox + 12, oy + 44); x.font = '600 22px Arial, sans-serif'; x.fillText('MOON RABBIT', ox + 14, oy + 96); x.fillRect(ox + 120, oy + 30, 110, 6); x.fillRect(ox + 120, oy + 46, 70, 6); }
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
let decalTex = null;

// sculpted once per resolution and shared by every wearer
const suitCache = new Map();
export function suitBodyGeometry(rig, h = 0.005) {
  if (suitCache.has(h)) return suitCache.get(h);
  const sdf = buildSuitBodySDF(rig);
  const t0 = performance.now();
  const mesh = meshSDF(sdf, [-0.62, -0.014, -0.215], [0.62, 1.6, 0.2], h);
  const t1 = performance.now();
  const sw = skinWeightsFromSDF(sdf, mesh, rig.bones.length, 0.05);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(sw.idx, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw.wts, 4));
  geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  console.log(`[suit body] verts=${mesh.count} tris=${mesh.indices.length / 3} mesh=${(t1 - t0) | 0}ms weights=${(performance.now() - t1) | 0}ms`);
  suitCache.set(h, geo);
  return geo;
}
const v3 = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
export function buildSuitBody(rig, pal, lite = false) {
  const src = suitBodyGeometry(rig, lite ? 0.0085 : 0.005);
  const geo = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) geo.setAttribute(k, src.attributes[k]);
  geo.setIndex(src.index);
  if (!decalTex) decalTex = makeDecalTexture();
  const set = makeToonSet(SUIT_SURF_GLSL, { skinning: true, bump: true, uniforms: { C_SKIN: v3(pal.skin), C_BLACK: v3(pal.suit), C_WHITE: v3(pal.white), C_GOLD: v3(pal.gold), C_VIOLET: v3(pal.accent), E_GLOW: v3(pal.glow), uDecal: { value: decalTex } } });
  const mats = applyToonSet(geo, set);
  const sm = new THREE.SkinnedMesh(geo, mats);
  sm.frustumCulled = false;
  sm.bind(rig.skeleton, new THREE.Matrix4());
  return { mesh: sm, set };
}
