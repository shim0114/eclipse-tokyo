// Realistic machine rendering: one physically-styled shader for every piece of Lunarian hardware.
// The anime characters keep their cel shading (toon.js); machines get metalness / roughness, Fresnel, reflections of the
// stage environment (ENV_GLSL), a crisp key-light highlight, rain sheen and procedural surface detail. No outlines.
//
// A machine is one (or a few) skinned meshes built with Kit (mech_geo.js). Every vertex carries a material SLOT; the
// vertex shader looks the slot up in a small palette, so trooper / gunner / elite, the drone, the walker and the crow all
// run the same two GL programs (colour + projected ground shadow).
import { GU, ENV_GLSL, NOISE_GLSL } from './toon.js';
import { mechDecalAtlas, mechDetailTex } from './mech_tex.js';

// ---- material slots (index into the palette)
export const S = { ARMOR: 0, ARMOR2: 1, STEEL: 2, GUN: 3, RUBBER: 4, GLOW: 5, LENS: 6, HAZARD: 7, HOT: 8, DECAL: 9, GOLD: 10, FRAME: 11, CORE: 12, VENT: 13, GLOW2: 14, ARMOR3: 15 };
export const NSLOT = 16;
// ---- surface classes (how the fragment shader treats a slot)
export const CLS = { PAINT: 0, METAL: 1, RUBBER: 2, GLOW: 3, LENS: 4, HAZARD: 5, HOT: 6, DECAL: 7, VENT: 8, CORE: 9 };
// emissive channels: uEmis.xyzw scale the glow of the parts tagged with that channel (sensors, weapon, thrusters, core)
export const EM = { SENSOR: 0, WEAPON: 1, THRUST: 2, CORE: 3 };

const isLow = () => typeof window !== 'undefined' && !!window.__G && window.__G.qname === 'low';
// wetness follows the stage that is loaded (st.wet); read lazily so stages need not know about machines
const uWet = { get value() { const G = typeof window !== 'undefined' ? window.__G : null; return G && G.stage && G.stage.wet ? 1 : 0; }, set value(v) { /* derived */ } };

const DEFAULT_PAL = {
  ARMOR: { c: [0.62, 0.63, 0.66], r: 0.42, cls: 'PAINT', p1: 0.14, p2: 0.5 },
  ARMOR2: { c: [0.2, 0.22, 0.27], r: 0.45, cls: 'PAINT', p1: 0.14, p2: 0.5 },
  STEEL: { c: [0.62, 0.63, 0.65], r: 0.32, m: 1, cls: 'METAL' },
  GUN: { c: [0.2, 0.2, 0.22], r: 0.44, m: 1, cls: 'METAL' },
  RUBBER: { c: [0.035, 0.035, 0.04], r: 0.82, cls: 'RUBBER', p1: 0.012 },
  GLOW: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: [3, 1.2, 0.4] },
  LENS: { c: [0.015, 0.015, 0.02], r: 0.05, cls: 'LENS', e: [3, 1.2, 0.4] },
  HAZARD: { c: [0.85, 0.6, 0.06], r: 0.5, cls: 'HAZARD', p1: 0.07, p2: 0.6 },
  HOT: { c: [0.5, 0.48, 0.46], r: 0.36, m: 1, cls: 'HOT', e: [3, 1.0, 0.3] },
  DECAL: { c: [1, 1, 1], r: 0.5, cls: 'DECAL' },
  GOLD: { c: [0.86, 0.62, 0.28], r: 0.3, m: 1, cls: 'METAL' },
  FRAME: { c: [0.1, 0.1, 0.11], r: 0.55, m: 1, cls: 'METAL' },
  CORE: { c: [0.05, 0.02, 0.04], r: 0.3, cls: 'CORE', e: [3.2, 0.5, 0.9] },
  VENT: { c: [0.07, 0.07, 0.08], r: 0.5, m: 1, cls: 'VENT', p1: 0.018 },
  GLOW2: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: [0.5, 1.6, 3.0] },
  ARMOR3: { c: [0.5, 0.06, 0.05], r: 0.4, cls: 'PAINT', p1: 0.14, p2: 0.5 },
};
// palette spec: { SLOT: { c:[r,g,b] albedo, r roughness, m metalness, cls, p1, p2, e:[r,g,b] emissive } } (missing slots use defaults)
//   PAINT/HAZARD: p1 = panel pitch (m), p2 = wear 0..1     RUBBER: p1 = rib pitch     VENT: p1 = slat pitch
export function mechPalette(spec = {}) {
  const A = [], B = [], E = [];
  for (const k in S) {
    const d = Object.assign({}, DEFAULT_PAL[k], spec[k] || {});
    const i = S[k];
    A[i] = new THREE.Vector4(d.c[0], d.c[1], d.c[2], d.r);
    B[i] = new THREE.Vector4(d.m || 0, CLS[d.cls], d.p1 || 0, d.p2 || 0);
    const e = d.e || [0, 0, 0];
    E[i] = new THREE.Vector4(e[0], e[1], e[2], 0);
  }
  return { uPalA: { value: A }, uPalB: { value: B }, uPalE: { value: E } };
}

const MECH_VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
uniform vec3 uLightDir;
uniform float uGroundY;
uniform vec4 uPalA[${NSLOT}];   // albedo, roughness
uniform vec4 uPalB[${NSLOT}];   // metalness, class, p1, p2
uniform vec4 uPalE[${NSLOT}];   // emissive colour
uniform vec4 uEmis;             // gain of the four emissive channels
attribute vec4 aM;              // slot, part seed, emissive channel (decals: slot of the paint underneath), occlusion
attribute vec4 aF;              // face-local position (m) and half extents (w < 0: radial face); decals: atlas uv
varying vec4 vW;                // world position, height above the ground
varying vec3 vN;
varying vec4 vF;
varying vec4 vM;                // class, seed, emissive gain, occlusion
varying vec4 vCA;               // albedo, roughness
varying vec4 vCB;               // emissive colour, metalness
varying vec4 vP;                // p1, p2, surface-fixed 2d coords (streaks, dissolve)
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 wp = modelMatrix * vec4(transformed, 1.0);
  vec3 wn = normalize(mat3(modelMatrix) * objectNormal);
  float hgt = wp.y - uGroundY;
  vP = vec4(0.0, 0.0, position.x + position.z * 0.73, position.y + position.z * 0.21);
  vM = vec4(0.0, aM.y, 0.0, aM.w);
  #ifdef SHADOWPASS
    float t = (wp.y - uGroundY - 0.012) / max(uLightDir.y, 0.2);
    wp.xyz -= uLightDir * t;
    wp.y = uGroundY + 0.012;
    vF = vec4(0.0); vCA = vec4(0.0); vCB = vec4(0.0);
  #else
    int si = int(aM.x + 0.5);
    vec4 A = uPalA[si], B = uPalB[si], E = uPalE[si];
    float gain = dot(uEmis, vec4(equal(vec4(floor(aM.z + 0.5)), vec4(0.0, 1.0, 2.0, 3.0))));
    if (B.y > 6.5 && B.y < 7.5) {   // a decal takes the paint it sits on
      int bi = int(aM.z + 0.5);
      A = uPalA[bi]; float cls = B.y; B = uPalB[bi]; B.y = cls; E = vec4(0.0); gain = 0.0;
    }
    vF = aF;
    vM.x = B.y; vM.z = gain;
    vCA = A; vCB = vec4(E.rgb, B.x);
    vP.xy = B.zw;
  #endif
  vN = wn; vW = vec4(wp.xyz, hgt);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const MECH_FRAG = /* glsl */`
precision highp float;
uniform vec3 uLightDir, uLightCol, uShadeCol, uRimCol, uRimDir, uRimCol2, uRimDir2, uFogCol, uBladePos, uBladeCol, uGlowC;
uniform float uTime, uFogDensity, uBladeInt, uDissolve, uCharge, uWet, uDScale;
uniform vec4 uFlash;
uniform sampler2D uDetail, uDecal;
varying vec4 vW; varying vec3 vN; varying vec4 vF; varying vec4 vM; varying vec4 vCA; varying vec4 vCB; varying vec4 vP;
${NOISE_GLSL}
${ENV_GLSL}
float cls(float a, float id){ return step(id - 0.5, a) * step(a, id + 0.5); }
float aaBand(float d, float w){ float aw = fwidth(d) + 1e-5; return (1.0 - smoothstep(w - aw, w + aw, d)) * clamp(w / aw * 1.6, 0.0, 1.0); }
vec3 heatTint(float t){
  vec3 c = mix(vec3(0.62, 0.6, 0.58), vec3(0.78, 0.6, 0.28), smoothstep(0.1, 0.35, t));
  c = mix(c, vec3(0.55, 0.26, 0.5), smoothstep(0.35, 0.58, t));
  c = mix(c, vec3(0.2, 0.36, 0.75), smoothstep(0.58, 0.8, t));
  return mix(c, vec3(0.3, 0.3, 0.34), smoothstep(0.82, 1.0, t));
}
vec3 specGGX(vec3 N, vec3 V, vec3 L, float a, vec3 F0, float nv){
  vec3 H = normalize(L + V);
  float nl = max(dot(N, L), 0.0), nh = max(dot(N, H), 0.0), vh = max(dot(V, H), 0.0);
  float a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0;
  float D = a2 / (3.14159 * d * d + 1e-6);
  float k = a * 0.5 + 1e-3;
  float G = 0.25 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - vh, 5.0);
  return F * min(D * G * nl, 9.0);
}
vec3 envBRDF(vec3 F0, float rough, float nv){
  vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  float a004 = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  vec2 AB = vec2(-1.04, 1.04) * a004 + r.zw;
  return F0 * AB.x + AB.y;
}
void main(){
  // ---- dissolve (spawn / death)
  float dn = 1.0;
  if (uDissolve > 0.0) {
    dn = vnoise(vP.zw * 34.0 + vM.y * 9.0) * 0.75 + vnoise(vP.zw * 90.0) * 0.25;
    if (dn < uDissolve) discard;
  }
  vec3 Ng = normalize(vN);
  vec3 V = normalize(cameraPosition - vW.xyz);
  float kind = vM.x, seed = vM.y;
  float isDecal = cls(kind, 7.0);
  vec2 uv = vF.xy, hf = abs(vF.zw);
  float radial = step(vF.w, -0.5) * (1.0 - isDecal);
  // ---- textures (always read: no lookups behind branches)
  vec4 dc = texture2D(uDecal, mix(vec2(0.003), vF.xy, isDecal));
  dc.a *= isDecal;
  vec2 sfc = mix(uv, vP.zw, max(isDecal, step(40.0, hf.x)));
  #ifdef MECH_LOW
    vec4 dt = vec4(0.5, 0.45, 0.0, 0.45);
  #else
    vec4 dt = texture2D(uDetail, sfc * uDScale + seed * vec2(13.1, 7.7));
  #endif
  float blot = vnoise(vP.zw * 3.1 + seed * 31.0);
  // ---- where am I on this face: distance to its rim, panel grid, bolts
  vec2 e2 = hf - abs(uv);
  float ed = mix(min(e2.x, e2.y), hf.x - length(uv), radial);
  ed = mix(ed, 1.0, max(isDecal, step(40.0, hf.x)));
  float paintLike = max(cls(kind, 0.0), max(cls(kind, 5.0), isDecal));
  float metalLike = max(cls(kind, 1.0), cls(kind, 6.0));
  float pitch0 = vP.x * cls(kind, 0.0);
  vec2 full = 2.0 * hf;
  vec2 np = max(floor(full / max(pitch0, 1e-3) + 0.5), 1.0);
  np = mix(vec2(1.0), np, step(1e-3, pitch0) * (1.0 - radial) * step(hf.x, 40.0));
  vec2 pitch = max(full / np, vec2(1e-4));
  vec2 g = (uv + hf) / pitch;
  vec2 gn = floor(g + 0.5);
  vec2 lineOK = step(0.5, gn) * step(gn, np - 0.5);
  vec2 dl = mix(vec2(1e3), abs(g - gn) * pitch, lineOK);
  float pd = min(dl.x, dl.y);                          // distance to the nearest seam between panels
  float pmin = min(pitch.x, pitch.y);
  float gw = clamp(pmin * 0.014, 0.0011, 0.011);       // seam half-width scales with the machine
  float seam = aaBand(pd, gw) * step(1e-3, pitch0);
  vec2 cid = floor(g);
  float pid = hash21(cid + seed * 57.0);               // per-panel variation
  vec2 cm = (0.5 - abs(fract(g) - 0.5)) * pitch;       // distance to this panel's borders (per axis)
  float bi = clamp(pmin * 0.11, 0.006, 0.055);
  float boltR = bi * 0.3;
  float boltOn = step(0.055, pmin) * step(1e-3, pitch0) * step(0.35, fract(seed * 7.31 + 0.2));
  float bd = length(cm - vec2(bi));
  // radial faces: a ring of bolts inside the rim
  float rr = length(uv);
  float nb = max(floor(6.2832 * hf.x / max(bi * 6.0, 1e-3)), 4.0);
  float ang = atan(uv.y, uv.x + 1e-6);
  float ba = (fract(ang / 6.2832 * nb + 0.5) - 0.5) / nb * 6.2832 * rr;
  float bdR = length(vec2(rr - (hf.x - bi * 1.15), ba));
  bd = mix(bd, bdR, radial);
  boltOn = mix(boltOn, step(0.05, hf.x) * step(1e-3, vP.x) * (paintLike + metalLike), radial);
  float bolt = (1.0 - smoothstep(boltR * 0.8, boltR, bd)) * boltOn;
  float boltRing = aaBand(abs(bd - boltR * 1.25), boltR * 0.14) * boltOn;
  // ---- base material from the palette
  vec3 alb = vCA.rgb; float rough = vCA.a; float metal = vCB.a;
  vec3 emis = vec3(0.0);
  float ao = vM.w;
  float h = 0.0;                                       // height field (m) for the detail normal
  float wear = vP.y;
  // painted armour: panel tint, seams, bolts, chipped edges, grime
  {
    float pk = paintLike;
    // hazard stripes
    float hz = cls(kind, 5.0);
    float st = step(0.5, fract((uv.x + uv.y) / max(vP.x, 1e-3) * 0.5 + seed));
    alb = mix(alb, mix(vec3(0.03, 0.03, 0.035), alb, st), hz);
    // decals: stencilled paint over the base coat, worn with it
    float dmask = dc.a * (1.0 - 0.75 * smoothstep(0.55, 0.9, dt.g) * step(0.01, wear));
    alb = mix(alb, dc.rgb, dmask);
    metal *= 1.0 - dmask;
    rough = mix(rough, 0.5, dmask);
    alb *= mix(1.0, 0.86 + 0.28 * pid, pk * (1.0 - dmask) * step(1e-3, pitch0));
    rough += (pid - 0.5) * 0.1 * pk;
    float ew = clamp(pmin * 0.09, 0.005, 0.045);
    float edgeK = 1.0 - smoothstep(0.0, ew, ed);
    float chipN = dt.a * 0.7 + dt.g * 0.15 + blot * 0.15;
    float chipT = 1.0 - 0.16 * wear - edgeK * (0.3 + 0.36 * wear) - bolt * 0.2;
    float chip = smoothstep(chipT, chipT + 0.05, chipN) * pk * step(0.01, wear);
    float scr = smoothstep(0.55, 0.9, dt.b) * wear * pk;
    vec3 bare = vec3(0.46, 0.45, 0.44) * (0.75 + 0.5 * dt.r);
    alb = mix(alb, bare, max(chip, scr * 0.5));
    metal = mix(metal, 1.0, chip * 0.92);
    rough = mix(rough, 0.34 + 0.2 * dt.r, chip);
    h -= chip * 0.00035;
    // grime: recesses, around seams and bolts, under everything
    float dirt = smoothstep(0.35, 0.85, dt.g + (1.0 - ao) * 0.6 + seam * 0.5 + boltRing * 0.4) * (0.35 + 0.65 * wear) * pk;
    float streak = smoothstep(0.5, 0.9, vnoise(vec2(vP.z * 46.0 + seed * 9.0, vP.w * 2.3))) * 0.55 * wear * pk;
    alb *= 1.0 - 0.58 * max(dirt, streak);
    rough = min(1.0, rough + 0.22 * dirt);
    alb *= 1.0 - 0.75 * seam * pk;
    h -= seam * gw * 1.3 * pk;
  }
  // bare metal: machined grain, stains, a little heat colour on worn steel
  {
    float mk = cls(kind, 1.0);
    float grain = dt.r - 0.5;
    alb *= mix(1.0, 0.82 + 0.3 * dt.g + grain * 0.2, mk);
    rough += (dt.g - 0.5) * 0.24 * mk + smoothstep(0.5, 0.9, dt.b) * 0.15 * mk;
    alb *= 1.0 - 0.45 * smoothstep(0.5, 0.95, dt.a + (1.0 - ao) * 0.7) * mk;
  }
  // bolts stand proud of paint and metal alike
  {
    float bk = max(paintLike - isDecal, cls(kind, 1.0));
    h += bolt * boltR * 0.55 * bk;
    alb = mix(alb, vec3(0.42, 0.42, 0.43), bolt * bk * 0.8);
    metal = mix(metal, 1.0, bolt * bk);
    rough = mix(rough, 0.4, bolt * bk);
    alb *= 1.0 - 0.3 * boltRing * bk;
  }
  // rubber, bellows, cables: ribs
  {
    float rk = cls(kind, 2.0);
    float rp = max(vP.x, 1e-4);
    float rib = sin(uv.y / rp * 6.2832);
    h += rib * rp * 0.11 * rk * step(1e-3, vP.x);
    alb *= mix(1.0, 0.75 + 0.25 * rib + 0.2 * dt.g, rk * step(1e-3, vP.x));
    rough += (dt.g - 0.5) * 0.2 * rk;
  }
  // vents: louvre slats
  {
    float vk = cls(kind, 8.0);
    float sp = max(vP.x, 1e-4);
    float sy = fract(uv.y / sp);
    h += (sy - 1.0) * sp * 0.55 * vk;
    float occ = smoothstep(0.0, 0.7, sy);
    alb *= mix(1.0, 0.25 + 0.75 * occ, vk);
    ao *= mix(1.0, 0.35 + 0.65 * occ, vk);
    float rim = aaBand(e2.y - sp * 0.1, sp * 0.1) + aaBand(e2.x - sp * 0.1, sp * 0.1);
    alb = mix(alb, vec3(0.3), clamp(rim, 0.0, 1.0) * vk * 0.6);
  }
  // heat-stained nozzles: straw, purple, blue towards the hot end, then incandescent
  {
    float hk = cls(kind, 6.0);
    float ht = clamp(uv.y / max(hf.y, 1e-3) * 0.5 + 0.5, 0.0, 1.0);
    float hn = ht + (dt.g - 0.5) * 0.22 + (blot - 0.5) * 0.12;
    alb = mix(alb, heatTint(hn) * (0.85 + 0.3 * dt.r), hk);
    rough += (dt.g - 0.5) * 0.2 * hk;
    float ring = 0.5 + 0.5 * sin(uv.y / max(hf.y, 1e-3) * 30.0);
    h += ring * 0.0006 * hk;
    emis += vCB.rgb * vM.z * pow(ht, 5.0) * (0.75 + 0.25 * dt.g) * hk;
  }
  // glowing strips
  {
    float gk = cls(kind, 3.0);
    float pulse = 0.86 + 0.14 * sin(uTime * 5.0 + vP.z * 20.0);
    float seg = mix(1.0, 0.72 + 0.28 * step(0.18, fract(uv.x / 0.011)), step(hf.x, 40.0) * (1.0 - radial));
    emis += vCB.rgb * vM.z * pulse * seg * gk;
    alb = mix(alb, vCB.rgb * 0.12, gk);
  }
  // lenses: dark glass over a lit iris
  {
    float lk = cls(kind, 4.0);
    float lr = mix(length(uv / max(hf, vec2(1e-4))), rr / max(hf.x, 1e-4), radial);
    float iris = smoothstep(0.92, 0.8, lr) * (0.35 + 0.65 * smoothstep(0.25, 0.5, lr) * (0.8 + 0.2 * sin(ang * 18.0)));
    float pupil = exp(-lr * lr * 9.0);
    float scan = 0.85 + 0.15 * sin(lr * 34.0 - uTime * 3.0);
    emis += vCB.rgb * vM.z * (iris * 0.3 * scan + pupil * 0.9) * lk;
    alb = mix(alb, vec3(0.012, 0.012, 0.016), lk);
    h -= smoothstep(0.86, 0.98, lr) * 0.0015 * lk;
  }
  // energy cores: slow plasma
  {
    float ck = cls(kind, 9.0);
    float pn = vnoise(vP.zw * 5.0 + uTime * vec2(0.6, 1.1)) * 0.6 + vnoise(vP.zw * 13.0 - uTime * vec2(1.3, 0.4)) * 0.4;
    emis += vCB.rgb * vM.z * (0.45 + 1.1 * pn) * (0.8 + 0.2 * sin(uTime * 6.0)) * ck;
    alb = mix(alb, vCB.rgb * 0.1, ck);
  }
  // ---- rain: beads on top, a film everywhere
  float up = Ng.y;
  float wet = uWet * (0.25 + 0.75 * smoothstep(-0.25, 0.55, up)) * (1.0 - cls(kind, 3.0));
  #ifndef MECH_LOW
    float bead = smoothstep(0.7, 0.95, vnoise(vP.zw * 150.0 + seed * 3.0)) * wet * smoothstep(0.1, 0.7, up);
    float run = smoothstep(0.62, 0.9, vnoise(vec2(vP.z * 85.0, vP.w * 7.0 + uTime * 1.3 + seed * 5.0))) * wet * (1.0 - smoothstep(0.1, 0.7, up));
    h += (bead + run * 0.6) * 0.0009;
    h += (dt.r - 0.5) * 0.00014 * (1.0 - wet * 0.7) * (0.4 + rough);
  #else
    float bead = 0.0, run = 0.0;
  #endif
  alb *= 1.0 - 0.16 * wet * (1.0 - metal);
  rough = mix(rough, 0.07, wet * 0.72 + max(bead, run) * 0.2);
  rough = clamp(rough, 0.045, 1.0);
  // ---- detail normal from the height field
  vec3 N = Ng;
  #ifndef MECH_LOW
  {
    vec3 dpx = dFdx(vW.xyz), dpy = dFdy(vW.xyz);
    float hx = dFdx(h), hy = dFdy(h);
    vec3 r1 = cross(dpy, Ng), r2 = cross(Ng, dpx);
    float det = dot(dpx, r1);
    vec3 grad = (hx * r1 + hy * r2) * sign(det);
    float gl = length(grad), lim = abs(det) * 1.6;
    grad *= min(1.0, lim / max(gl, 1e-9));
    float ad = abs(det);
    if (ad > 1e-12) N = normalize(ad * Ng - grad);
  }
  #endif
  // ---- lighting
  float nv = clamp(dot(N, V), 0.02, 1.0);
  vec3 F0 = mix(vec3(0.04 + 0.03 * wet), alb, metal);
  vec3 dcol = alb * (1.0 - metal);
  float a = rough * rough;
  vec3 R = reflect(-V, N);
  float hemi = N.y * 0.5 + 0.5;
  vec3 envD = envSample(N, 7.0);
  vec3 amb = (uShadeCol * mix(0.42, 0.82, hemi) + envD * 0.8) * ao;
  vec3 col = dcol * amb;
  float nl = max(dot(N, uLightDir), 0.0);
  float so = clamp(ao * ao + nv * 0.3, 0.0, 1.0);       // rough specular occlusion
  col += (dcol * nl + specGGX(N, V, uLightDir, a, F0, nv) * 1.5 * so) * uLightCol * (0.4 + 0.6 * ao);
  vec3 envS = envSample(R, rough * 6.5);
  // the stage's fill light is not in the environment picture: rough surfaces still pick it up
  envS += uShadeCol * mix(0.03, 0.26, smoothstep(0.15, 0.7, rough)) * (0.55 + 0.45 * R.y);
  // reflections that would come from below the horizon inside a recess are dimmed
  col += envS * envBRDF(F0, rough, nv) * so * mix(1.0, 1.35, metal);
  #ifndef MECH_LOW
    // neon spill of the stage: two soft coloured side lights
    float ar = max(a, 0.09);
    float w1 = clamp(dot(N, uRimDir) * 0.6 + 0.4, 0.0, 1.0), w2 = clamp(dot(N, uRimDir2) * 0.6 + 0.4, 0.0, 1.0);
    col += dcol * (uRimCol * w1 * w1 + uRimCol2 * w2 * w2) * 0.26 * ao;
    col += (specGGX(N, V, uRimDir, ar, F0, nv) * uRimCol + specGGX(N, V, uRimDir2, ar, F0, nv) * uRimCol2) * 0.4 * so;
  #endif
  // the heroine's blade lights nearby metal
  vec3 bl = uBladePos - vW.xyz; float bd2 = dot(bl, bl);
  vec3 Lb = bl * inversesqrt(bd2 + 1e-4);
  float bint = uBladeInt / (1.0 + bd2 * 2.4);
  col += uBladeCol * bint * (dcol * max(dot(N, Lb), 0.0) + specGGX(N, V, Lb, max(a, 0.05), F0, nv) * 1.3);
  // ---- emissive, wind-up flush, dissolve rim
  col += emis;
  col += uGlowC * uCharge * (0.42 + 0.3 * sin(uTime * 40.0)) * (0.45 + 0.55 * (1.0 - nv));
  if (uDissolve > 0.0) col += (uGlowC * 2.6 + vec3(0.9, 0.6, 1.2)) * smoothstep(uDissolve + 0.07, uDissolve, dn);
  col = mix(col, uFlash.rgb, uFlash.a);
  float fog = 1.0 - exp(-uFogDensity * length(cameraPosition - vW.xyz));
  gl_FragColor = vec4(mix(col, uFogCol, fog), 1.0);
}
`;

const SHADOW_FRAG = /* glsl */`
precision highp float;
uniform float uShadowAlpha, uDissolve, uShadowFade;
varying vec4 vW;
void main(){
  float a = uShadowAlpha * (1.0 - uDissolve) * clamp(1.0 - vW.w * uShadowFade, 0.0, 1.0);
  if (a < 0.02) discard;
  gl_FragColor = vec4(0.01, 0.0, 0.04, a);
}`;

// A material set for one kind of machine: { main, shadow, uniforms }. Share it between every instance of the kind and
// give each instance a MechInst for its own flash / dissolve / charge / glow levels.
//   opt: { palette, glow:[r,g,b], shadow:true, shadowFade (per metre of height), low }
export function makeMechSet(opt = {}) {
  const low = opt.low !== undefined ? opt.low : isLow();
  const u = {};
  for (const k in GU) u[k] = GU[k];
  Object.assign(u, mechPalette(opt.palette));
  u.uDetail = { value: mechDetailTex() }; u.uDecal = { value: mechDecalAtlas() };
  u.uWet = uWet;
  u.uGlowC = { value: new THREE.Vector3(...(opt.glow || [1, 0.4, 0.2])) };
  u.uFlash = { value: new THREE.Vector4(1, 1, 1, 0) };
  u.uDissolve = { value: 0 };
  u.uCharge = { value: 0 };
  u.uEmis = { value: new THREE.Vector4(1, 1, 1, 1) };
  u.uShadowFade = { value: opt.shadowFade !== undefined ? opt.shadowFade : 0.1 };
  u.uDScale = { value: opt.detail !== undefined ? opt.detail : 3.0 };   // detail-map repeats per metre (lower for big machines)
  const defines = {}; if (low) defines.MECH_LOW = 1;
  const main = new THREE.ShaderMaterial({ uniforms: u, defines, vertexShader: MECH_VERT, fragmentShader: MECH_FRAG, skinning: true, extensions: { derivatives: true } });
  let shadow = null;
  if (opt.shadow !== false && !low) {
    shadow = new THREE.ShaderMaterial({
      uniforms: u, defines: { SHADOWPASS: 1 }, vertexShader: MECH_VERT, fragmentShader: SHADOW_FRAG, skinning: true,
      transparent: true, depthWrite: false,
      stencilWrite: true, stencilFunc: THREE.NotEqualStencilFunc, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide,
    });
  }
  return { main, shadow, outline: null, uniforms: u, low };
}

// multi-material groups [main, shadow] on a geometry
export function applyMechSet(geometry, set) {
  const mats = [set.main]; if (set.shadow) mats.push(set.shadow);
  geometry.clearGroups();
  const n = geometry.index ? geometry.index.count : geometry.attributes.position.count;
  mats.forEach((m, i) => geometry.addGroup(0, n, i));
  return mats;
}

// Per-instance state for meshes that share a material set. `uniforms` mimics a toon set, so existing code that writes
// set.uniforms.uFlash / uDissolve keeps working.
export class MechInst {
  constructor() {
    this.uniforms = { uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uDissolve: { value: 0 }, uCharge: { value: 0 }, uEmis: { value: new THREE.Vector4(1, 1, 1, 1) } };
    const U = this.uniforms;
    this.hook = function (renderer, scene, camera, geometry, material) {
      const u = material.uniforms;
      u.uFlash = U.uFlash; u.uDissolve = U.uDissolve; u.uCharge = U.uCharge; u.uEmis = U.uEmis;
      material.uniformsNeedUpdate = true;
    };
  }
  attach(mesh) { mesh.onBeforeRender = this.hook; return mesh; }
  setFlash(r, g, b, a) { this.uniforms.uFlash.value.set(r, g, b, a); }
  setDissolve(v) { this.uniforms.uDissolve.value = v; }
  setCharge(v) { this.uniforms.uCharge.value = v; }
  get emis() { return this.uniforms.uEmis.value; }
}

// a skinned mesh for a kit geometry (the geometry itself is shared between instances): bones is an array of THREE.Bone
// or a Skeleton; inverses optional (identity = every piece modelled around its own pivot)
export function mechMesh(geometry, set, bones, inverses) {
  const geo = geometry;
  const mats = [set.main]; if (set.shadow) mats.push(set.shadow);
  if (geo.groups.length !== mats.length) applyMechSet(geo, set);
  const mesh = new THREE.SkinnedMesh(geo, mats);
  mesh.frustumCulled = false;
  const sk = Array.isArray(bones) ? new THREE.Skeleton(bones, inverses || bones.map(() => new THREE.Matrix4())) : bones;
  mesh.bind(sk, new THREE.Matrix4());
  return mesh;
}

// compile the machine programs ahead of the first spawn (call once the renderer exists)
export function prewarmMech(renderer, camera, sets) {
  try {
    const sc = new THREE.Scene();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
    g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(12), 4)); g.setAttribute('aF', new THREE.BufferAttribute(new Float32Array(12), 4));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(12), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(12), 4));
    const bone = new THREE.Bone(); sc.add(bone);
    for (const s of sets) { const m = mechMesh(g, s, [bone]); sc.add(m); }
    renderer.compile(sc, camera);
  } catch (e) { console.warn('mech prewarm skipped', e); }
}
