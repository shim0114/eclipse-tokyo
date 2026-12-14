// Realistic city kit — core.
//
// The backgrounds are lit in LINEAR light (albedo x irradiance + specular environment), tone-mapped per material with a
// filmic curve and written to the frame as display colour, exactly like the toon characters write theirs. That way the
// post chain (and the heroine's colours) stay untouched while the world gets a photographic response.
//
//   KU            shared uniforms of every kit material (sky/fog/ambient/exposure/light list), set by stage.applyMood()
//   KIT_GLSL      fragment chunk: toLin, kitTone/kitToneInv, kitSky, kitFog, kitAmbient, kitLights, kitEnv
//   Batch         merged static geometry builder (boxes, tubes, lathes, quads) with per-vertex colour/roughness/metal/emissive
//   stdMaterial   the generic "PBR-lite" material used by batches and instanced props
//   SignSet       emissive sign quads on an atlas;  GlowSet: additive lamp halos;  ConeSet: light shafts;  CableSet: AA wires
//   Kit           per-stage context: light list, quality, batches, update hooks, env capture, stage skeleton
import { GU } from '../char/toon.js';
import { rng } from './common.js';
import { districtGLSL,emptyDistrict } from './district_probe.js';
import { TQ, texGrime } from './realtex.js';

export const KMAX = 16;
// what each quality preset (QUAL in main.js) means for the world (ad: scale of the illustrated-advertising atlas, vid: repaints per second of the live video walls)
const QTAB = {
  ultra: { tex: 1, aniso: 16, lights: 16, interior: true, taps: 7, rain: 1.3, cones: true, groundRes: 2048, lm: 256, env: 1024, ad: 1, vid: 6 },
  high: { tex: 1, aniso: 8, lights: 16, interior: true, taps: 5, rain: 1, cones: true, groundRes: 2048, lm: 256, env: 1024, ad: 0.85, vid: 4 },
  mid: { tex: 0.5, aniso: 4, lights: 8, interior: true, taps: 3, rain: 0.6, cones: true, groundRes: 1024, lm: 192, env: 512, ad: 0.7, vid: 0 },
  low: { tex: 0.5, aniso: 2, lights: 6, interior: false, taps: 1, rain: 0.35, cones: false, groundRes: 512, lm: 128, env: 512, ad: 0.5, vid: 0 },
};
export const kitQ = (G) => QTAB[G.qname] || QTAB.high;

export const KU = {
  uTime: GU.uTime, uFogCol: GU.uFogCol, uFogDensity: GU.uFogDensity, uEnvMap: GU.uEnvMap,
  uBladePos: GU.uBladePos, uBladeCol: GU.uBladeCol, uBladeInt: GU.uBladeInt,
  uPx: { value: 600 },                                  // world->pixel scale of the pass being drawn (point sprites, wire AA)
  uKLp: { value: Array.from({ length: KMAX }, () => new THREE.Vector4(0, -999, 0, 1)) },   // xyz, 1/range^2
  uKLc: { value: Array.from({ length: KMAX }, () => new THREE.Vector3()) },                 // linear rgb x intensity
  uSkyZen: { value: new THREE.Color(0x05060c) }, uSkyHor: { value: new THREE.Color(0x1c1a2a) }, uSkyGlow: { value: new THREE.Color(0x3a2a30) },
  uKitFog: { value: new THREE.Vector4(0, 170, 110, 0.92) },   // x: extra density of the ground mist, y: cloud base (m), z: ramp (m), w: how much the deck hides
  uMistCol: { value: new THREE.Color(0, 0, 0) },
  uExpo: { value: 1 }, uAmbSky: { value: new THREE.Color(0.03, 0.035, 0.05) }, uAmbGnd: { value: new THREE.Color(0.02, 0.016, 0.014) },
  uWet: { value: 1 },
};
const MATS = new Set();
let curNL = 16;
export function registerMat(m) {
  m.defines = m.defines || {}; m.defines.KNL = curNL;
  if (!MATS.has(m)) {
    MATS.add(m);
    // A duel preview can change locations repeatedly. Released stage materials
    // must leave the quality registry along with their GPU resources.
    const released = () => { MATS.delete(m); m.removeEventListener('dispose', released); };
    m.addEventListener('dispose', released);
  }
  return m;
}
export function setKitLightCount(n) { if (n === curNL) return; curNL = n; for (const m of MATS) { m.defines.KNL = n; m.needsUpdate = true; } }
export function forEachKitMat(fn) { for (const m of MATS) fn(m); }

export const KIT_GLSL = /* glsl */`
uniform float uTime, uFogDensity, uExpo, uWet;
uniform vec3 uFogCol, uSkyZen, uSkyHor, uSkyGlow, uAmbSky, uAmbGnd, uMistCol;
uniform vec4 uKitFog;
uniform vec4 uKLp[KNL]; uniform vec3 uKLc[KNL];
uniform sampler2D uEnvMap;
vec3 toLin(vec3 c){ return pow(max(c, 0.0), vec3(2.2)); }
vec3 kAces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
// linear scene light -> display colour (the part above ~1.6 spills over 1.0 on purpose: that is what blooms)
vec3 kitTone(vec3 lin){ lin *= uExpo; return pow(kAces(lin), vec3(0.4545)) + min(max(lin - 1.15, 0.0) * 0.2, vec3(2.5)); }
// display colour -> linear (for the mirror pass and the environment picture, which are stored as display colour)
vec3 kitToneInv(vec3 d){ vec3 y = pow(clamp(d, 0.0, 0.985), vec3(2.2)); vec3 a = 2.51 - 2.43 * y, b = 0.03 - 0.59 * y;
  return (-b + sqrt(max(b * b + 0.56 * a * y, 0.0))) / (2.0 * a) / uExpo; }
// the sky behind everything (display colour); also the colour distance fades to, so skylines melt into it
vec3 kitSky(vec3 d){ float h = max(d.y, 0.0); return mix(uSkyHor, uSkyZen, 1.0 - exp(-h * 2.6)) + uSkyGlow * exp(-h * 7.0); }
// distance haze, plus the mist that lies in the lowest storeys of a wet street and glows with its light (uKitFog.x: how much
// thicker it is at the ground, uMistCol: the light it holds), and the cloud deck that swallows whatever is tall enough
vec3 kitFog(vec3 c, vec3 P){ vec3 v = P - cameraPosition; float dist = length(v);
  float low = exp(-max(P.y, 0.0) * 0.085);
  float f = 1.0 - exp(-uFogDensity * dist * (1.0 + uKitFog.x * low));
  f = max(f, smoothstep(uKitFog.y, uKitFog.y + uKitFog.z, P.y) * uKitFog.w);
  return mix(c, kitSky(v / max(dist, 1e-3)) + uMistCol * low, f); }
vec3 kitAmbient(vec3 N){ return mix(uAmbGnd, uAmbSky, N.y * 0.5 + 0.5); }
vec3 kitLights(vec3 P, vec3 N, float wrap){
  vec3 acc = vec3(0.0);
  for (int i = 0; i < KNL; i++) {
    vec3 L = uKLp[i].xyz - P; float d2 = dot(L, L), il = inversesqrt(d2 + 1e-4);
    float w = max(1.0 - d2 * abs(uKLp[i].w), 0.0);
    // w < 0 marks a cut-off luminaire (street lamps, floods): next to nothing goes sideways or up from it
    if (uKLp[i].w < 0.0) w *= smoothstep(-0.05, 0.5, L.y * il);
    float ndl = max((dot(N, L) * il + wrap) / (1.0 + wrap), 0.0);
    acc += uKLc[i] * (w * w * ndl / (d2 + 2.0));
  }
  return acc;
}
// environment radiance (linear) along d; rough 0 = mirror .. 1 = fully blurred
vec3 kitEnv(vec3 d, float rough){
  float ua = atan(d.z, d.x) * 0.15915494, ub = fract(ua);
  float u = fwidth(ua) < fwidth(ub) ? ua : ub;
  vec2 uv = vec2(u + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
  return kitToneInv(texture2D(uEnvMap, uv, rough * 7.0).rgb);
}
float sq(float x){ return x * x; }        // never pow(x, 2.0): undefined for a negative x
float kHash(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float kHash2(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`;

// ------------------------------------------------------------------ generic material
const STD_VERT = /* glsl */`
attribute vec3 aCol; attribute vec4 aMat;
uniform float uTime;
varying vec3 vW; varying vec3 vN; varying vec3 vCol; varying vec4 vMat; varying vec2 vUv; varying vec3 vO;
void main(){
  vCol = aCol;
  #ifdef USE_INSTANCING
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vec3 wn = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * normal));
    #ifdef USE_INSTANCING_COLOR
      vCol *= instanceColor;
    #endif
  #else
    vec4 w = modelMatrix * vec4(position, 1.0);
    vec3 wn = normalize(mat3(modelMatrix) * normal);
  #endif
  float sw = aMat.w;
  if (sw != 0.0) { float ph = w.x * 0.37 + w.z * 0.23; w.xyz += vec3(sin(uTime * 1.3 + ph), 0.0, cos(uTime * 1.1 + ph * 1.3)) * sw * (0.6 + 0.4 * sin(uTime * 2.3 + ph * 2.0)); }
  vW = w.xyz; vN = wn; vMat = aMat; vUv = uv;
  #ifdef USE_INSTANCING
    vO = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));   // metres, so detail does not stretch
  #else
    vO = position;
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const STD_FRAG = (finishLight='') => /* glsl */`
precision highp float;
varying vec3 vW; varying vec3 vN; varying vec3 vCol; varying vec4 vMat; varying vec2 vUv; varying vec3 vO;
uniform sampler2D tAtlas, tDet; uniform vec4 uDet; uniform float uEmis, uBladeInt; uniform vec3 uBladePos, uBladeCol, uBake;
${KIT_GLSL}
${finishLight?districtGLSL:''}
void main(){
  vec3 V = normalize(cameraPosition - vW);
  vec3 dpx = dFdx(vW), dpy = dFdy(vW);
  vec3 Ng = normalize(cross(dpx, dpy));
  vec3 N = normalize(vN); if (dot(N, Ng) < 0.0) N = -N;
  #ifdef DET_FROM_UV
    vec2 duv = vUv * uDet.x;
  #else
    vec3 an = abs(Ng); vec2 duv = (an.y > 0.6 ? vO.xz : (an.x > an.z ? vO.zy : vO.xy)) * uDet.x;
  #endif
  vec4 D = texture2D(tDet, duv);
  vec2 du1 = dFdx(duv), du2 = dFdy(duv);
  vec3 p2 = cross(dpy, N), p1 = cross(N, dpx);
  vec3 T = p2 * du1.x + p1 * du2.x, B = p2 * du1.y + p1 * du2.y;
  float im = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-12);
  vec2 nxy = (D.rg * 2.0 - 1.0) * uDet.y;
  N = normalize(N + (T * nxy.x + B * nxy.y) * im);
  vec3 alb = toLin(vCol); float emA = 0.0, useA = 0.0;
  #ifdef USE_ATLAS
    vec4 A = texture2D(tAtlas, vUv);
    useA = step(0.0, vUv.x);
    #ifdef ATLAS_CUTOUT
      if (useA > 0.5 && A.a < 0.5) discard;
    #else
      emA = A.a * useA;
    #endif
    alb = mix(alb, alb * toLin(A.rgb), useA);
  #endif
  vec3 emCol = alb;
  alb *= mix(1.0, D.b * 2.0, uDet.z * (1.0 - 0.6 * useA));
  float rough = clamp(vMat.x + (D.a - 0.5) * 0.5, 0.05, 1.0), metal = vMat.y;
  float wetK = uWet * (0.5 + 0.5 * clamp(N.y + 0.7, 0.0, 1.0));
  alb *= mix(1.0, 0.7, wetK * rough * (1.0 - metal));
  rough = mix(rough, rough * 0.55, wetK);
  vec3 dif = alb * (1.0 - metal) * (kitAmbient(N) + kitLights(vW, N, 0.25));
  vec3 bl = uBladePos - vW; float bd = dot(bl, bl);
  dif += alb * toLin(uBladeCol) * (uBladeInt * 2.0 * max(dot(N, bl) * inversesqrt(bd + 1e-4), 0.0) / (1.0 + bd * 1.2));
  float ndv = max(dot(N, V), 0.0);
  vec3 Rv = reflect(-V, N);
  vec3 F0 = mix(vec3(0.04), alb, metal);
  vec3 F = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(clamp(1.0 - ndv, 0.0, 1.0), 5.0);
  vec3 env = kitEnv(Rv, rough) * (0.25 + 0.75 * smoothstep(-0.5, 0.15, Rv.y));
  // glints of the brightest few lamps on wet paint, lacquer and steel
  float a2 = max(rough * rough, 0.03); a2 *= a2;
  for (int i = 0; i < 4; i++) {
    vec3 L = uKLp[i].xyz - vW; float d2 = dot(L, L), il = inversesqrt(d2 + 1e-4);
    float w = max(1.0 - d2 * abs(uKLp[i].w), 0.0), ndh = max(dot(N, normalize(L * il + V)), 0.0), dd = ndh * ndh * (a2 - 1.0) + 1.0;
    env += uKLc[i] * (w * w * min(a2 / (3.14159 * dd * dd), 24.0) * max(dot(N, L) * il, 0.0) / (d2 + 2.0));
  }
  // vMat.z doubles as baked floodlight on landmarks, so it lights the detailed albedo; atlas glow stays clean
  vec3 lin = dif + env * F + emCol * (emA * uEmis) + alb * (vMat.z * (0.72 + 0.5 * dot(N, uBake)) * (1.0 + 0.5 * wetK * rough));
  ${finishLight}
  gl_FragColor = vec4(kitFog(kitTone(lin), vW), 1.0);
}`;
// o: { atlas, cutout, det (DET texture), detN (normal strength), detA (albedo strength), uvDetail, doubleSide, emis }
export function stdMaterial(o = {}) {
  const det = o.det || texGrime();
  const defines = {};
  if (o.atlas) defines.USE_ATLAS = 1;
  if (o.cutout) defines.ATLAS_CUTOUT = 1;
  if (o.uvDetail) defines.DET_FROM_UV = 1;
  const m = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, KU, o.finishLight ? { tDistrict:emptyDistrict() } : {}, { tAtlas: { value: o.atlas || null }, tDet: { value: det },
      uDet: { value: new THREE.Vector4(1 / ((det.userData && det.userData.size) || 2) * (o.detScale || 1), o.detN !== undefined ? o.detN : 0.6, o.detA !== undefined ? o.detA : 0.8, 0) }, uEmis: { value: o.emis || 4 },
      uBake: { value: new THREE.Vector3(...(o.bake || [0.3, -0.72, 0.62])).normalize() } }),   // where the baked floodlight (vertex emissive) comes from
    defines, vertexShader: STD_VERT, fragmentShader: STD_FRAG(o.finishLight), extensions: { derivatives: true }, side: o.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
  return registerMat(m);
}

// ------------------------------------------------------------------ merged geometry builder
const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _t = new THREE.Vector3();
export const hex3 = (h) => (Array.isArray(h) ? h : [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]);
const DEF = { col: 0x808080, rough: 0.6, metal: 0, emis: 0, sway: 0 };
export class Batch {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.uv = []; this.i = []; this.count = 0; this.M = new THREE.Matrix4(); this.stack = []; this.dirtyNM = true; }
  // transform stack
  push(m) { this.stack.push(this.M.clone()); this.M.multiply(m); this.dirtyNM = true; return this; }
  at(x, y, z, ry = 0, s = 1, rx = 0, rz = 0) { _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); _m4.compose(_t.set(x, y, z), _q, _s.set(s, s, s)); return this.push(_m4); }
  pop() { this.M.copy(this.stack.pop()); this.dirtyNM = true; return this; }
  _v(x, y, z, nx, ny, nz, c, o, u, v, sway) {
    if (this.dirtyNM) { _nm.getNormalMatrix(this.M); this.dirtyNM = false; }
    _p.set(x, y, z).applyMatrix4(this.M); _n.set(nx, ny, nz).applyMatrix3(_nm).normalize();
    this.p.push(_p.x, _p.y, _p.z); this.n.push(_n.x, _n.y, _n.z); this.c.push(c[0], c[1], c[2]);
    this.m.push(o.rough !== undefined ? o.rough : DEF.rough, o.metal || 0, o.emis || 0, sway !== undefined ? sway : (o.sway || 0));
    this.uv.push(u, v);
    return this.count++;
  }
  // a, b, c, d counter-clockwise seen from the front; o.uv = [u0, v0, w, h] atlas rect (a = bottom-left)
  quad(a, b, c, d, o = {}) {
    const col = hex3(o.col !== undefined ? o.col : DEF.col);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const r = o.uv, sw = Array.isArray(o.sway) ? o.sway : null;
    const uvs = r ? [[r[0], r[1]], [r[0] + r[2], r[1]], [r[0] + r[2], r[1] + r[3]], [r[0], r[1] + r[3]]] : (o.uvm || [[-1, -1], [-1, -1], [-1, -1], [-1, -1]]);
    const i0 = this._v(a[0], a[1], a[2], nx, ny, nz, col, o, uvs[0][0], uvs[0][1], sw ? sw[0] : undefined);
    this._v(b[0], b[1], b[2], nx, ny, nz, col, o, uvs[1][0], uvs[1][1], sw ? sw[1] : undefined);
    this._v(c[0], c[1], c[2], nx, ny, nz, col, o, uvs[2][0], uvs[2][1], sw ? sw[2] : undefined);
    this._v(d[0], d[1], d[2], nx, ny, nz, col, o, uvs[3][0], uvs[3][1], sw ? sw[3] : undefined);
    this.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    if (o.both) this.i.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
    return this;
  }
  // axis-aligned box centred at (cx, cy, cz). o.faces = { px, nx, py, ny, pz, nz: {uv, col, emis...} }, o.skip = 'ny' etc.
  box(cx, cy, cz, sx, sy, sz, o = {}) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    const F = o.faces || {}, skip = o.skip || '';
    const f = (k, a, b, c, d) => { if (skip.indexOf(k) < 0) this.quad(a, b, c, d, F[k] ? Object.assign({}, o, F[k]) : o); };
    f('pz', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    f('nz', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    f('px', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    f('nx', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    f('py', [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    f('ny', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    return this;
  }
  // box given by its base centre, yaw and size (handy for buildings' add-ons)
  boxAt(x, y, z, ry, sx, sy, sz, o) { this.at(x, y, z, ry); this.box(0, sy / 2, 0, sx, sy, sz, o); return this.pop(); }
  // tube between two points with radii r0 -> r1 (smooth normals). o.caps: 0 none, 1 end, 2 both
  tube(a, b, r0, r1, seg = 8, o = {}) {
    const col = hex3(o.col !== undefined ? o.col : DEF.col);
    const ax = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = ax.length(); ax.multiplyScalar(1 / len);
    const u = new THREE.Vector3(), w = new THREE.Vector3();
    if (Math.abs(ax.y) > 0.99) u.set(1, 0, 0); else u.set(0, 1, 0).cross(ax).normalize();
    w.crossVectors(ax, u);
    const sl = (r0 - r1) / len, base = this.count;
    for (let k = 0; k <= seg; k++) {
      const t = (k / seg) * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t);
      const dx = u.x * cs + w.x * sn, dy = u.y * cs + w.y * sn, dz = u.z * cs + w.z * sn;
      const nx = dx + ax.x * sl, ny = dy + ax.y * sl, nz = dz + ax.z * sl;
      this._v(a[0] + dx * r0, a[1] + dy * r0, a[2] + dz * r0, nx, ny, nz, col, o, -1, -1);
      this._v(b[0] + dx * r1, b[1] + dy * r1, b[2] + dz * r1, nx, ny, nz, col, o, -1, -1);
    }
    for (let k = 0; k < seg; k++) { const i = base + k * 2; this.i.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); }
    const cap = (c, r, sgn) => {
      const ci = this._v(c[0], c[1], c[2], ax.x * sgn, ax.y * sgn, ax.z * sgn, col, o, -1, -1), b0 = this.count;
      for (let k = 0; k <= seg; k++) { const t = (k / seg) * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t); this._v(c[0] + (u.x * cs + w.x * sn) * r, c[1] + (u.y * cs + w.y * sn) * r, c[2] + (u.z * cs + w.z * sn) * r, ax.x * sgn, ax.y * sgn, ax.z * sgn, col, o, -1, -1); }
      for (let k = 0; k < seg; k++) { if (sgn > 0) this.i.push(ci, b0 + k, b0 + k + 1); else this.i.push(ci, b0 + k + 1, b0 + k); }
    };
    if (o.caps) { cap(b, r1, 1); if (o.caps > 1) cap(a, r0, -1); }
    return this;
  }
  cyl(x, y, z, r0, r1, h, seg, o) { return this.tube([x, y, z], [x, y + h, z], r0, r1, seg, o); }
  // surface of revolution around the y axis at (x, y, z). profile = [[r, y], ...] bottom to top
  lathe(x, y, z, prof, seg = 12, o = {}) {
    const col = hex3(o.col !== undefined ? o.col : DEF.col), base = this.count, n = prof.length;
    const r = o.uv;
    for (let j = 0; j < n; j++) {
      const a = prof[Math.max(0, j - 1)], b = prof[Math.min(n - 1, j + 1)];
      let ny = -(b[0] - a[0]), nr = b[1] - a[1]; const l = Math.hypot(ny, nr) || 1; ny /= l; nr /= l;
      const c2 = o.cols ? hex3(o.cols[j]) : col, em = o.emisAt ? o.emisAt[j] : undefined;
      for (let k = 0; k <= seg; k++) {
        const t = (k / seg) * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t);
        const oo = em !== undefined ? Object.assign({}, o, { emis: em }) : o;
        this._v(x + cs * prof[j][0], y + prof[j][1], z + sn * prof[j][0], cs * nr, ny, sn * nr, c2, oo, r ? r[0] + r[2] * (1 - k / seg) : -1, r ? r[1] + r[3] * ((prof[j][1] - prof[0][1]) / (prof[n - 1][1] - prof[0][1])) : -1);
      }
    }
    for (let j = 0; j < n - 1; j++) for (let k = 0; k < seg; k++) { const i = base + j * (seg + 1) + k; this.i.push(i, i + seg + 1, i + 1, i + 1, i + seg + 1, i + seg + 2); }
    return this;
  }
  // append any BufferGeometry (position, normal; uv optional -> detail/atlas uv)
  geo(g, o = {}) {
    const col = hex3(o.col !== undefined ? o.col : DEF.col), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, base = this.count;
    for (let k = 0; k < P.count; k++) this._v(P.getX(k), P.getY(k), P.getZ(k), N.getX(k), N.getY(k), N.getZ(k), o.colFn ? o.colFn(k) : col, o, U && o.useUv ? U.getX(k) : -1, U && o.useUv ? U.getY(k) : -1);
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(base + g.index.getX(k)); else for (let k = 0; k < P.count; k++) this.i.push(base + k);
    return this;
  }
  get empty() { return this.count === 0; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 4));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    return g;
  }
  build(material) { const m = new THREE.Mesh(this.geometry(), material); m.frustumCulled = false; return m; }
}

// ------------------------------------------------------------------ emissive signs on an atlas
export class SignSet {
  constructor(tex) { this.tex = tex; this.p = []; this.uv = []; this.s = []; this.i = []; this.n = 0; }
  // centre, right (unit Vector3), width, height, rect [u0,v0,w,h], gain, seed
  add(c, right, w, h, rect, gain = 3, seed = 0, up = null) {
    const ux = up ? up.x : 0, uy = up ? up.y : 1, uz = up ? up.z : 0;
    const C = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
    for (const [sx, sy, u, v] of C) {
      this.p.push(c.x + right.x * sx * w / 2 + ux * sy * h / 2, c.y + right.y * sx * w / 2 + uy * sy * h / 2, c.z + right.z * sx * w / 2 + uz * sy * h / 2);
      this.uv.push(rect[0] + rect[2] * u, rect[1] + rect[3] * v); this.s.push(gain, seed, u * w, v * h);
    }
    const b = this.n * 4; this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); this.n++;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aSign', new THREE.Float32BufferAttribute(this.s, 4));
    g.setIndex(this.i);
    const m = registerMat(new THREE.ShaderMaterial({
      uniforms: Object.assign({}, KU, { tAtlas: { value: this.tex } }), extensions: { derivatives: true },
      vertexShader: /* glsl */`attribute vec4 aSign; varying vec2 vUv; varying vec4 vS; varying vec3 vW;
        void main(){ vUv = uv; vS = aSign; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`precision highp float; uniform sampler2D tAtlas; varying vec2 vUv; varying vec4 vS; varying vec3 vW;
        ${KIT_GLSL}
        void main(){ vec4 A = texture2D(tAtlas, vUv);
          float sd = floor(vS.y + 0.5), h = kHash(sd * 1.37 + 3.1);
          // most lightboxes burn steadily; one in nine has a tired ballast and stutters, one in twenty is dead
          float st = step(0.89, h) * step(0.8, kHash(floor(uTime * 9.0) * 0.731 + sd));
          float on = (1.0 - 0.7 * st) * (h < 0.05 ? 0.06 : 1.0);
          // fluorescent tubes behind the acrylic: faint banding every 60 cm
          float tubes = 0.92 + 0.08 * cos(vS.w * 10.47);
          vec3 lin = toLin(A.rgb) * (A.a * vS.x * on * tubes + 0.012);
          gl_FragColor = vec4(kitFog(kitTone(lin), vW), 1.0); }`,
    }));
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
    return mesh;
  }
}

// ------------------------------------------------------------------ video walls: LED screens cycling through the district's ad boards
// tex = district sign atlas, bills = [rect...] (each with .col), ticker = rect of a text strip that crawls along the bottom
export class ScreenSet {
  constructor(tex, bills, ticker) { this.tex = tex; this.bills = bills.slice(0, 8); this.ticker = ticker; this.p = []; this.uv = []; this.s = []; this.d = []; this.i = []; this.n = 0; this.list = []; }
  // o: { phase, period (s per board), gain, pitch (LED spacing, m) }; returns a handle whose .col(t) gives the light the screen throws
  add(c, right, w, h, o = {}) {
    const ph = o.phase || 0, per = o.period || 7, gain = o.gain || 2.6, pitch = o.pitch || 0.05;
    for (const [sx, sy, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) { this.p.push(c.x + right.x * sx * w / 2, c.y + sy * h / 2, c.z + right.z * sx * w / 2); this.uv.push(u, v); this.s.push(ph, per, gain, pitch); this.d.push(w, h); }
    const b = this.n * 4; this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); this.n++;
    const B = this.bills, nb = B.length, out = [0, 0, 0];
    const h2 = { col: (t) => { const q = t / per + ph, k = Math.floor(q), f = q - k, m = Math.min(1, Math.max(0, (f - 0.86) / 0.14)), a = B[((k % nb) + nb) % nb].col, e = B[(((k + 1) % nb) + nb) % nb].col; for (let j = 0; j < 3; j++) out[j] = Math.pow(a[j] + (e[j] - a[j]) * m, 2.2); return out; } };
    this.list.push(h2); return h2;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aScr', new THREE.Float32BufferAttribute(this.s, 4)); g.setAttribute('aDim', new THREE.Float32BufferAttribute(this.d, 2));
    g.setIndex(this.i);
    const rects = []; for (let i = 0; i < 8; i++) { const r = this.bills[i % this.bills.length]; rects.push(new THREE.Vector4(r[0], r[1], r[2], r[3])); }
    const tk = this.ticker || this.bills[0];
    const m = registerMat(new THREE.ShaderMaterial({
      uniforms: Object.assign({}, KU, { tAtlas: { value: this.tex }, uBill: { value: rects }, uNB: { value: this.bills.length }, uTick: { value: new THREE.Vector4(tk[0], tk[1], tk[2], tk[3]) } }), extensions: { derivatives: true },
      vertexShader: /* glsl */`attribute vec4 aScr; attribute vec2 aDim; uniform vec4 uBill[8]; uniform float uNB, uTime;
        varying vec2 vUv; varying vec4 vRa; varying vec4 vRb; varying vec3 vP; varying vec2 vDim; varying vec3 vW;
        void main(){ float t = uTime / aScr.y + aScr.x, k = floor(t);
          vRa = uBill[int(mod(k, uNB))]; vRb = uBill[int(mod(k + 1.0, uNB))];
          vP = vec3(smoothstep(0.86, 1.0, t - k), aScr.z, aScr.w); vUv = uv; vDim = aDim;
          vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`precision highp float; uniform sampler2D tAtlas; uniform vec4 uTick;
        varying vec2 vUv; varying vec4 vRa; varying vec4 vRb; varying vec3 vP; varying vec2 vDim; varying vec3 vW;
        ${KIT_GLSL}
        void main(){
          // programme area above a news crawl; the boards are 2.54:1 and are cropped to the screen's shape with a slow push-in
          vec2 cu = vec2(vUv.x, (vUv.y - 0.11) / 0.89), q = cu - 0.5;
          float asp = vDim.x / (vDim.y * 0.89) / 2.54;
          if (asp > 1.0) q.y /= asp; else q.x *= asp;
          q = q * (0.9 + 0.05 * sin(uTime * 0.21 + vP.z * 40.0)) + 0.5;
          q = clamp(q, 0.004, 0.996);
          vec3 a = texture2D(tAtlas, vRa.xy + vRa.zw * q).rgb, b = texture2D(tAtlas, vRb.xy + vRb.zw * q).rgb;
          float edge = vP.x * 1.12 - cu.x, wipe = step(0.0, edge);
          vec3 c = mix(a, b, wipe) + vec3(1.0) * smoothstep(0.03, 0.0, abs(edge)) * step(0.001, vP.x) * step(vP.x, 0.999);
          float crawl = vUv.x * vDim.x / (vDim.y * 0.11 * 26.8) + uTime * 0.014;
          vec3 tc = texture2D(tAtlas, uTick.xy + uTick.zw * vec2(fract(crawl), clamp(vUv.y / 0.11, 0.02, 0.98))).rgb;
          c = mix(c, tc, step(vUv.y, 0.11));
          // the LED lattice shows when you stand close; from afar it melts into the picture
          vec2 led = vUv * vDim / vP.z; float fw = fwidth(led.x) + fwidth(led.y);
          float dots = mix(1.0, smoothstep(0.5, 0.2, length(fract(led) - 0.5)) * 1.7, clamp(1.0 - fw * 1.2, 0.0, 1.0));
          vec3 lin = toLin(c) * (vP.y * dots * (0.95 + 0.05 * sin(vUv.y * 46.0 - uTime * 8.0))) + 0.004;
          gl_FragColor = vec4(kitFog(kitTone(lin), vW), 1.0); }`,
    }));
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
    return mesh;
  }
}

// ------------------------------------------------------------------ additive halos around lamps (points)
export class GlowSet {
  constructor() { this.list = []; }
  add(p, c, size, blink = 0, minPx = 0) { this.list.push({ p, c, size, blink, minPx }); return this.list.length - 1; }
  build() {
    const n = this.list.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n * 3);
    this.list.forEach((g, i) => { pos.set(g.p, i * 3); col.set(g.c, i * 3); sz[i * 3] = g.size; sz[i * 3 + 1] = g.blink; sz[i * 3 + 2] = g.minPx; });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: KU.uTime, uPx: KU.uPx, uFogDensity: KU.uFogDensity }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`attribute vec3 aCol; attribute vec3 aSize; uniform float uTime, uPx, uFogDensity; varying vec3 vC;
        void main(){ vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float d = max(-mv.z, 0.5);
          float bp = fract(uTime * abs(aSize.y) + position.x * 0.13 + position.z * 0.07);
          // blink > 0: half on, half off;  blink < 0: the double flash of an aircraft strobe
          float b = aSize.y > 0.0 ? step(0.5, bp) : (aSize.y < 0.0 ? step(0.94, bp) + step(0.8, bp) * step(bp, 0.85) : 1.0);
          // mist: halos swell and dim with distance, but lights outlive the surfaces around them
          float px = aSize.x * (1.0 + d * uFogDensity * 2.5) * uPx / d, pc = clamp(px, aSize.z, 320.0);
          vC = aCol * b * exp(-uFogDensity * d * 0.55) * min(1.0, (px * px) / (pc * pc) + 0.15);
          gl_PointSize = pc; }`,
      fragmentShader: /* glsl */`precision highp float; varying vec3 vC;
        void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; float a = exp(-r * r * 9.0) * 0.9 + 0.22 * exp(-r * 3.2); a *= smoothstep(1.0, 0.6, r); gl_FragColor = vec4(vC * a, 1.0); }`,
    });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 6;
    this.geo = geo; this.col = col;
    return pts;
  }
}

// ------------------------------------------------------------------ light shafts under lamps (rain and mist catching the beam)
export class ConeSet {
  constructor() { this.p = []; this.a = []; this.c = []; this.i = []; this.count = 0; }
  // apex, axis (unit, pointing where the light goes), length, end radius, colour (display rgb), strength
  add(apex, axis, len, rad, col, k = 1, seg = 14) {
    const ax = new THREE.Vector3(axis[0], axis[1], axis[2]).normalize(), u = new THREE.Vector3(), w = new THREE.Vector3();
    if (Math.abs(ax.y) > 0.99) u.set(1, 0, 0); else u.set(0, 1, 0).cross(ax).normalize();
    w.crossVectors(ax, u);
    const base = this.count, r0 = rad * 0.06;
    for (let s = 0; s <= seg; s++) {
      const t = (s / seg) * Math.PI * 2, dx = u.x * Math.cos(t) + w.x * Math.sin(t), dy = u.y * Math.cos(t) + w.y * Math.sin(t), dz = u.z * Math.cos(t) + w.z * Math.sin(t);
      for (let e = 0; e < 2; e++) {
        const r = e ? rad : r0, l = e ? len : 0;
        this.p.push(apex[0] + ax.x * l + dx * r, apex[1] + ax.y * l + dy * r, apex[2] + ax.z * l + dz * r);
        // outward normal of the cone surface (for the soft silhouette) + position along the shaft
        const sl = (rad - r0) / len; this.a.push(dx - ax.x * sl, dy - ax.y * sl, dz - ax.z * sl, e);
        this.c.push(col[0] * k, col[1] * k, col[2] * k); this.count++;
      }
    }
    for (let s = 0; s < seg; s++) { const i = base + s * 2; this.i.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aCone', new THREE.Float32BufferAttribute(this.a, 4)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: KU.uTime, uFogDensity: KU.uFogDensity }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */`attribute vec4 aCone; attribute vec3 aCol; varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vL;
        void main(){ vN = mat3(modelMatrix) * aCone.xyz; vL = aCone.w; vC = aCol; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`precision highp float; uniform float uTime, uFogDensity; varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vL;
        float h2(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        void main(){ vec3 V = normalize(cameraPosition - vW); float f = abs(dot(normalize(vN), V));
          float a = f * f * (1.0 - vL) * (1.0 - vL) * (0.35 + 0.65 * smoothstep(0.0, 0.08, vL));
          // rain streaking through the beam
          vec2 g = vec2(vW.x * 9.0 + vW.z * 7.0, vW.y * 1.3 + uTime * 9.0); float st = step(0.93, h2(floor(g))) * 0.6;
          a *= 1.0 + st; a *= exp(-uFogDensity * length(cameraPosition - vW) * 0.6);
          gl_FragColor = vec4(vC * a, 1.0); }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 5;
    return mesh;
  }
}

// ------------------------------------------------------------------ overhead wires: camera-facing ribbons that never get thinner than a pixel
export class CableSet {
  constructor() { this.p = []; this.t = []; this.s = []; this.i = []; this.count = 0; }
  // polyline of [x,y,z]; r = radius in metres
  line(pts, r = 0.012, shade = 0.5) {
    const base = this.count, n = pts.length;
    for (let k = 0; k < n; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      for (const sd of [-1, 1]) { this.p.push(pts[k][0], pts[k][1], pts[k][2]); this.t.push(tx, ty, tz); this.s.push(sd, r, shade); this.count++; }
    }
    for (let k = 0; k < n - 1; k++) { const i = base + k * 2; this.i.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); }
  }
  // a sagging span between two points
  span(a, b, sag = 0.5, r = 0.012, seg = 10, shade = 0.5) {
    const pts = [];
    for (let k = 0; k <= seg; k++) { const t = k / seg; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); }
    this.line(pts, r, shade);
  }
  get empty() { return this.count === 0; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aTan', new THREE.Float32BufferAttribute(this.t, 3)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(this.s, 3));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    const m = registerMat(new THREE.ShaderMaterial({
      uniforms: Object.assign({}, KU), transparent: true, depthWrite: false, side: THREE.DoubleSide, extensions: { derivatives: true },
      vertexShader: /* glsl */`attribute vec3 aTan; attribute vec3 aSide; uniform float uPx; varying vec3 vW; varying float vA; varying float vSh;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vec3 v = cameraPosition - w.xyz; float d = length(v);
          vec3 sd = normalize(cross(aTan, v));
          float px = d / uPx, r = max(aSide.y, px * 0.6);
          vA = aSide.y / r; vSh = aSide.z;
          w.xyz += sd * aSide.x * r; vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`precision highp float; varying vec3 vW; varying float vA; varying float vSh;
        ${KIT_GLSL}
        void main(){ vec3 lin = vec3(0.03) * vSh * (uAmbSky * 6.0 + kitLights(vW, vec3(0.0, 1.0, 0.0), 1.0) * 1.5) + vec3(0.0008);
          gl_FragColor = vec4(kitFog(kitTone(lin), vW), vA); }`,
    }));
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3;
    return mesh;
  }
}

// ------------------------------------------------------------------ rain: streaks that light up where they cross the lamps
export function makeKitRain(count = 2600, box = [34, 22, 34]) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 2 * 3), a = new Float32Array(count * 2 * 2);
  const r = rng(77);
  for (let i = 0; i < count; i++) {
    const x = (r() - 0.5) * box[0], y = r() * box[1], z = (r() - 0.5) * box[2], sp = 0.8 + r() * 0.5;
    for (let k = 0; k < 2; k++) { pos.set([x, y, z], (i * 2 + k) * 3); a.set([k, sp], (i * 2 + k) * 2); }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(a, 2));
  const u = Object.assign({}, KU, { uCenter: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(...box) }, uAlpha: { value: 0.3 }, uWind: { value: new THREE.Vector2(-0.07, 0.02) } });
  const mat = registerMat(new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec2 aEnd; uniform float uTime, uAlpha; uniform vec3 uCenter, uBox; uniform vec2 uWind; uniform vec4 uKLp[KNL]; uniform vec3 uKLc[KNL]; uniform vec3 uAmbSky; varying vec3 vC;
      void main(){
        vec3 p = position;
        float fall = uTime * 17.0 * aEnd.y;
        p.y = mod(p.y - fall, uBox.y);
        p.xz += uWind * (uBox.y - p.y);
        vec3 o = uCenter - uBox * vec3(0.5, 0.0, 0.5);
        p.xz = mod(p.xz - o.xz, uBox.xz) + o.xz;
        p.y += uCenter.y - 3.0;
        p.y += aEnd.x * 0.62 * aEnd.y; p.xz -= uWind * aEnd.x * 0.62;
        // drops are only seen where light passes through them
        vec3 lit = uAmbSky * 2.5;
        for (int i = 0; i < 6; i++) { vec3 L = uKLp[i].xyz - p; float d2 = dot(L, L); float w = max(1.0 - d2 * abs(uKLp[i].w), 0.0); lit += uKLc[i] * (w * w / (d2 + 6.0)); }
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float nearF = smoothstep(0.6, 2.5, -mv.z) * smoothstep(uBox.x * 0.5, uBox.x * 0.3, -mv.z);
        vC = (sqrt(lit) * 0.9 + 0.035) * uAlpha * (1.0 - aEnd.x * 0.75) * nearF;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }`,
  }));
  const mesh = new THREE.LineSegments(geo, mat);
  mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 8;
  return { mesh, u, count };
}

// ------------------------------------------------------------------ environment picture for reflective surfaces
// Renders the finished district into a cube map from the arena centre and unwraps it to the equirect layout of ENV_GLSL.
let envScene = null, envCam = null, envMat = null;
export function captureEnv(renderer, root, pos, hide = [], size = 256, eqW = 512) {
  const cubeRT = new THREE.WebGLCubeRenderTarget(size, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  const cam = new THREE.CubeCamera(0.3, 2500, cubeRT);
  cam.position.copy(pos); cam.updateMatrixWorld(true);
  for (const c of cam.children) c.layers.enable(1);
  const vis = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; });
  const oldRT = renderer.getRenderTarget(), oldAuto = renderer.autoClear, px = KU.uPx.value;
  KU.uPx.value = size / 2;
  renderer.autoClear = true;
  root.updateMatrixWorld(true);
  cam.update(renderer, root);
  const eq = new THREE.WebGLRenderTarget(eqW, eqW / 2, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false, stencilBuffer: false });
  if (!envScene) {
    envScene = new THREE.Scene(); envCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    envMat = new THREE.ShaderMaterial({ uniforms: { tCube: { value: null } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'precision highp float; uniform samplerCube tCube; varying vec2 vUv; void main(){ float lon = (vUv.x - 0.5) * 6.2831853, lat = (vUv.y - 0.5) * 3.14159265; vec3 d = vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon)); gl_FragColor = vec4(textureCube(tCube, d).rgb, 1.0); }' });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), envMat); q.frustumCulled = false; envScene.add(q);
  }
  envMat.uniforms.tCube.value = cubeRT.texture;
  renderer.setRenderTarget(eq); renderer.render(envScene, envCam);
  renderer.setRenderTarget(oldRT); renderer.autoClear = oldAuto; KU.uPx.value = px;
  hide.forEach((o, i) => { o.visible = vis[i]; });
  cubeRT.dispose();
  eq.texture.userData = { rt: eq };      // the stage frees it when it is disposed (render targets do not come back by themselves)
  return eq.texture;
}

// ------------------------------------------------------------------ per-stage context
export class Kit {
  constructor(G, o = {}) {
    this.G = G; this.q = kitQ(G); this.qname = G.qname;
    TQ.k = this.q.tex; TQ.aniso = Math.min(this.q.aniso, G.renderer.capabilities.getMaxAnisotropy()); TQ.pot = !G.renderer.capabilities.isWebGL2;
    setKitLightCount(this.q.lights);
    this.root = new THREE.Group();
    this.R = rng(o.seed || 1);
    this.lights = [];            // {p: Vector3, c: [r,g,b] linear, i: intensity, range, key: importance, dyn}
    this.updaters = []; this.fx = [];
    this.glows = new GlowSet(); this.cones = new ConeSet(); this.cables = new CableSet();
    this.batches = {};           // name -> { batch, mat options }
    this.contacts = [];          // [x, z, radius, darkness, [len, width, ry]?]: where things stand on the ground (painted as contact shadows)
    this.mood = { zen: 0x05060c, hor: 0x1c1a2a, glow: 0x3a2a30, ambSky: [0.03, 0.035, 0.05], ambGnd: [0.02, 0.016, 0.014], expo: 1, fog: 0.009, cloudBase: 170, cloudRamp: 110, wet: 1 };
  }
  rnd(a = 1, b) { return b === undefined ? this.R() * a : a + this.R() * (b - a); }
  pick(arr) { return arr[Math.floor(this.R() * arr.length) % arr.length]; }
  // ---- lights. col = display-ish rgb (0..1), I = intensity. o.bake=false keeps it out of the ground light map, o.key boosts its rank
  light(x, y, z, col, I, range = 28, o = {}) {
    const c = hex3(col).map((v) => Math.pow(v, 2.2));
    const L = { p: new THREE.Vector3(x, y, z), c, i: I, range, key: o.key || 0, bake: o.bake !== false, dyn: !!o.dyn, down: !!o.down, on: 1 };
    this.lights.push(L); return L;
  }
  // rank the lights for the uniform list: the ones that matter around the arena first
  sortLights() {
    const sc = (L) => L.key * 1000 + L.i * Math.min(1, (L.range * L.range) / (L.p.x * L.p.x + L.p.z * L.p.z + 60)) / (1 + Math.hypot(L.p.x, L.p.z) * 0.04);
    this.lights.sort((a, b) => sc(b) - sc(a));
  }
  writeLights() {
    const P = KU.uKLp.value, C = KU.uKLc.value;
    for (let i = 0; i < KMAX; i++) {
      const L = this.lights[i];
      if (L) { P[i].set(L.p.x, L.p.y, L.p.z, (L.down ? -1 : 1) / (L.range * L.range)); C[i].set(L.c[0] * L.i * L.on, L.c[1] * L.i * L.on, L.c[2] * L.i * L.on); } else { P[i].set(0, -999, 0, 1); C[i].set(0, 0, 0); }
    }
  }
  // ---- batches (one draw call each)
  batch(name, matOpt) {
    if (!this.batches[name]) this.batches[name] = { b: new Batch(), o: matOpt || {} };
    return this.batches[name].b;
  }
  glow(p, col, size, blink, minPx) { return this.glows.add(p, hex3(col), size, blink, minPx); }
  contact(x, z, r, k = 0.45, rect) { this.contacts.push([x, z, r, k, rect]); }
  // ---- apply the stage's mood to the shared uniforms
  apply() {
    const m = this.mood;
    KU.uSkyZen.value.set(m.zen); KU.uSkyHor.value.set(m.hor); KU.uSkyGlow.value.set(m.glow);
    KU.uAmbSky.value.setRGB(m.ambSky[0], m.ambSky[1], m.ambSky[2]); KU.uAmbGnd.value.setRGB(m.ambGnd[0], m.ambGnd[1], m.ambGnd[2]);
    KU.uExpo.value = m.expo; KU.uWet.value = m.wet;
    KU.uKitFog.value.set(m.mist || 0, m.cloudBase, m.cloudRamp, 0.94); KU.uMistCol.value.set(m.mistCol || 0x000000);
    GU.uFogDensity.value = m.fog;
    // characters fade to the colour the sky has at eye level
    const h = KU.uSkyHor.value, g = KU.uSkyGlow.value;
    GU.uFogCol.value.setRGB(h.r + g.r, h.g + g.g, h.b + g.b);
    this.writeLights();
    this.checkQuality();
  }
  checkQuality() {
    const G = this.G;
    if (G.qname !== this.qname) { this.qname = G.qname; this.q = kitQ(G); if (this.onQuality) this.onQuality(this.q); }
    setKitLightCount(this.q.lights);
  }
  // ---- build everything that was collected and hang it under root
  finish() {
    this.sortLights();
    for (const k in this.batches) {
      const { b, o } = this.batches[k];
      if (b.empty) continue;
      const mesh = b.build(stdMaterial(o));
      if (o.layer1) mesh.layers.set(1);
      if (o.order) mesh.renderOrder = o.order;
      mesh.name = 'batch:' + k; this.root.add(mesh); this.batches[k].mesh = mesh;
    }
    if (this.glows.list.length) { this.glowMesh = this.glows.build(); this.root.add(this.glowMesh); }
    if (this.cones.count) { this.coneMesh = this.cones.build(); this.root.add(this.coneMesh); this.fx.push(this.coneMesh); this.coneMesh.visible = this.q.cones; }
    if (!this.cables.empty) { this.cableMesh = this.cables.build(); this.root.add(this.cableMesh); }
  }
  update(dt, t) {
    KU.uPx.value = this.G.pxScale;
    this.checkQuality();
    for (const f of this.updaters) f(dt, t);
    this.writeLights();
  }
}
