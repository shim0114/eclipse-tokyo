// ACT 5 — 〈天ノ柱〉: the lift of the orbital elevator climbs out of the castle town, through the overcast and into the
// night above it, then docks in the forecourt of the keep at the zenith — Mikage's castle under the eclipsed moon.
// Built on the realistic kit: painted steel deck with the mirror pass and the lamp list, kit-lit structure, megatowers
// falling away below, and a sky that follows the climb (lit overcast -> cloud -> stars, the cloud sea, the moon in the
// earth's shadow). The gameplay API is the old one: arena 17, setAltitude / climb / altMax / alt / setEclipse / reset,
// telegraph discs, setReflection.
import { GU, NOISE_GLSL } from '../char/toon.js';
import { rng } from './common.js';
import { Kit, KU, KIT_GLSL, registerMat, stdMaterial, Batch, GlowSet, hex3, captureEnv, makeKitRain } from './realkit.js';
import { FacadeSet } from './kit_facade.js';
import { texSteel, texKawara, texPlaster, texStoneSlab } from './realtex.js';
import { propsAtlas, pylon, banner, lantern } from './kit_props.js';
import { hipRoof } from './kit_roofs.js';
import { makeBarrierWall } from './kit_stage.js';
import { NEON, neonCol, NeonLines, HoloAtlas, HoloSet, HOLO, outlineBuilding } from './kit_neon.js';

// ------------------------------------------------------------------ sky that follows the climb
const SKY_FRAG = /* glsl */`
precision highp float; varying vec3 vDir;
uniform vec3 uMoonDir; uniform float uMoonSize, uEclipse, uAlt, uDip, uDepth, uCloudSc;
${KIT_GLSL}
${NOISE_GLSL}
vec3 cubeDir(vec2 uv, float face){
  if (face < 1.5) return normalize(vec3(uv.x, face < 0.5 ? 1.0 : -1.0, uv.y));
  if (face < 3.5) return normalize(vec3(face < 2.5 ? 1.0 : -1.0, uv.y, uv.x));
  return normalize(vec3(uv.x, uv.y, face < 4.5 ? 1.0 : -1.0));
}
// one star in some of the cells of a cube-mapped grid; pa = the angle one pixel covers, so stars stay round dots
float starLayer(vec3 d, vec2 uv, float face, float sc, float thr, float pa){
  vec2 id = floor(uv * sc);
  float hsh = kHash2(id + face * 17.3 + sc), b = max(hsh - thr, 0.0) / (1.0 - thr);
  vec2 o = vec2(kHash2(id + 3.7 + face), kHash2(id.yx + 9.1 + face)) - 0.5;
  float dd = length(d - cubeDir((id + 0.5 + o * 0.7) / sc, face));
  return (1.0 - smoothstep(pa * 0.4, pa * 1.35, dd)) * b * b * b * (0.75 + 0.25 * sin(uTime * (2.0 + hsh * 5.0) + hsh * 80.0));
}
void main(){
  vec3 d = normalize(vDir);
  float k = uAlt, below = 1.0 - smoothstep(0.16, 0.28, k), above = smoothstep(0.3, 0.42, k);
  float h = d.y + uDip * above, hp = max(h, 0.0);
  vec3 sky = kitSky(vec3(d.x, hp, d.z));                // the mean colour for this height (set by the stage)
  float md = dot(d, uMoonDir), ang = acos(clamp(md, -1.0, 1.0));
  float moonLit = 1.0 - 0.8 * smoothstep(0.35, 1.0, uEclipse);
  vec3 moonCol = mix(vec3(1.0, 0.96, 0.9), vec3(1.0, 0.5, 0.35), smoothstep(0.6, 1.0, uEclipse));
  float veil = 1.0;
  if (below > 0.001) {
    // under the overcast: thick bellies catch the city's light, the gaps fall darker and bluer
    vec2 cp = d.xz / (max(d.y, 0.0) + 0.16);
    float c1 = fbm(cp * 0.45 + vec2(uTime * 0.005, 0.0)), c2 = fbm(cp * 1.5 - vec2(0.0, uTime * 0.008) + 3.1);
    float dens = smoothstep(0.3, 0.72, c1 * 0.7 + c2 * 0.3);
    sky *= mix(vec3(1.0), mix(vec3(0.5, 0.56, 0.72), vec3(1.42, 1.3, 1.2), dens), smoothstep(-0.02, 0.1, d.y) * 0.8 * below);
    veil = clamp(0.8 + 0.3 * dens, 0.0, 0.985);
    if (d.y < 0.0) {
      // the castle town under the lift: its street grid glowing up through the rain
      float t = uDepth / max(-d.y, 0.03); vec2 q = d.xz * t / 84.0, f = abs(fract(q) - 0.5);
      float px = length(fwidth(q)), sharp = clamp(1.0 - px * 2.2, 0.0, 1.0);
      float street = mix(0.24, smoothstep(0.4 - px, 0.47, max(f.x, f.y)), sharp);
      float lot = kHash2(floor(q)), grain = mix(0.5, kHash2(floor(q * 9.0)), clamp(1.0 - px * 12.0, 0.0, 1.0));
      vec3 town = vec3(1.0, 0.6, 0.28) * street + mix(vec3(0.9, 0.45, 0.7), vec3(0.4, 0.7, 1.0), lot) * (1.0 - street) * mix(0.3, step(0.5, lot), sharp) * 0.34;
      sky += town * (0.55 + 0.9 * grain) * exp(-t * 0.0012) * below * 1.15;
    }
  }
  if (above > 0.001) {
    // stars and the galaxy's band; they thin out towards the limb
    vec3 a = abs(d); vec2 uv; float face;
    if (a.y >= a.x && a.y >= a.z) { uv = d.xz / a.y; face = d.y > 0.0 ? 0.0 : 1.0; }
    else if (a.x >= a.z) { uv = d.zy / a.x; face = d.x > 0.0 ? 2.0 : 3.0; }
    else { uv = d.xy / a.z; face = d.z > 0.0 ? 4.0 : 5.0; }
    float pa = length(fwidth(d));
    float st = starLayer(d, uv, face, 38.0, 0.84, pa) * 2.2 + starLayer(d, uv, face, 84.0, 0.8, pa) * 0.7;
    float mw = exp(-sq(dot(d, vec3(0.62, 0.24, -0.75)) * 3.2)) * (0.3 + 0.9 * fbm(d.xy * 4.0 + d.z * 2.7));
    vec3 stars = (vec3(0.85, 0.9, 1.0) * st + vec3(0.17, 0.2, 0.3) * mw * 0.3) * smoothstep(0.0, 0.2, h);
    sky += stars * above * (1.0 - 0.6 * exp(-ang * 4.0) * moonLit);
    sky += vec3(0.22, 0.45, 0.75) * exp(-hp * 55.0) * 0.2 * above;                 // airglow along the limb
    if (h < 0.0) {
      // the cloud sea: moonlight on the tops, the city's glow soaking up from beneath
      float dn = max(-h, 0.004); vec2 q = d.xz / dn * uCloudSc, ml = normalize(uMoonDir.xz);
      float aa = clamp(1.0 - length(fwidth(q)) * 0.6, 0.0, 1.0);
      float n1 = fbm(q + vec2(uTime * 0.004, 0.0)), n2 = fbm(q * 2.7 + 5.3), dens = n1 * 0.68 + n2 * 0.32;
      float shade = clamp(0.5 + (n1 - fbm(q + ml * 0.22)) * 2.6, 0.0, 1.0);
      vec3 top = mix(vec3(0.02, 0.028, 0.055), vec3(0.2, 0.25, 0.36) * moonCol, shade * (0.35 + 0.65 * dens)) * (0.35 + 0.65 * moonLit);
      top += vec3(0.5, 0.24, 0.1) * smoothstep(0.5, 0.8, fbm(q * 0.33 + 11.0)) * (1.0 - 0.55 * dens);
      top += moonCol * vec3(0.16, 0.2, 0.3) * pow(max(dot(normalize(d.xz + vec2(1e-5)), ml), 0.0), 24.0) * moonLit * dens;
      vec3 hz = kitSky(vec3(d.x, 0.0, d.z));
      sky = mix(sky, mix(mix(hz * 0.5, top, aa), hz, exp(-dn * 18.0)), above);
    }
  }
  // the moon, sliding into the earth's shadow
  float vis = above + below * (1.0 - veil);
  if (md > cos(min(uMoonSize * 1.3, 1.5))) {
    vec3 mx = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0))), my = cross(mx, uMoonDir);
    vec2 mp = vec2(dot(d, mx), dot(d, my)) / uMoonSize; float r = length(mp);
    float disc = 1.0 - smoothstep(1.0 - fwidth(r) * 1.3 - 0.002, 1.0, r), z = sqrt(max(1.0 - r * r, 0.0));
    vec2 s = mp * (1.0 + 0.25 * (1.0 - z));
    float m1 = fbm(s * 1.7 + vec2(3.1, 1.7)), m2 = fbm(s * 4.6 + 9.0), m3 = fbm(s * 13.0 + 2.0);
    float alb = mix(1.0, 0.5, smoothstep(0.44, 0.6, m1 * 0.72 + m2 * 0.28)) * (0.8 + 0.4 * m3);
    vec2 t1 = s - vec2(-0.22, -0.66), t2 = s - vec2(0.4, 0.3);
    alb += 0.3 * exp(-dot(t1, t1) * 70.0) + 0.2 * exp(-dot(t2, t2) * 110.0);
    vec3 lit = vec3(1.0, 0.97, 0.9) * alb * (0.7 + 0.3 * z) * 1.25;
    float ud = length(mp - normalize(vec2(1.0, 0.28)) * (4.2 - 3.25 * uEclipse)), umb = 1.0 - smoothstep(2.42, 2.9, ud);
    vec3 cu = vec3(0.5, 0.13, 0.06) * alb * (0.3 + 0.7 * smoothstep(0.9, 2.6, ud));
    cu += vec3(0.08, 0.2, 0.26) * alb * smoothstep(2.0, 2.5, ud) * (1.0 - smoothstep(2.5, 2.8, ud));
    sky = mix(sky, mix(lit, cu, umb), disc * vis);
  }
  sky += vec3(0.5, 0.6, 0.85) * (exp(-ang * 9.0) * 0.1 + exp(-ang * 30.0) * 0.16) * clamp(1.0 - uEclipse * 1.15, 0.0, 1.0) * vis;
  gl_FragColor = vec4(sky, 1.0);
}`;

// ------------------------------------------------------------------ the lift's deck: painted plate, worn to the steel
const DECK_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tRefl, tDet; uniform float uReflOn, uArena, uDamp, uBladeInt;
uniform vec3 uMoonL, uMoonC, uBladePos, uBladeCol;
uniform vec4 uTele[6]; uniform vec3 uTeleCol;
varying vec3 vW; varying vec4 vRefl;
${KIT_GLSL}
float gPx;
float lineAA(float v, float w){ return 1.0 - smoothstep(w, w + gPx * 1.5, abs(v)); }
void main(){
  vec2 p = vW.xz; float r = length(p), ang = atan(p.y, p.x) + 3.14159265;
  vec3 Vv = cameraPosition - vW; float dist = length(Vv); vec3 V = Vv / dist;
  gPx = length(fwidth(p)) * 0.75;
  vec4 D = texture2D(tDet, p / 2.4), D2 = texture2D(tDet, p / 9.3 + 0.37);
  // plating: rings 3.4 m deep cut into sectors, every plate rolled and painted a little differently
  float ri = floor(r / 3.4), nseg = ri < 0.5 ? 1.0 : (ri < 2.5 ? 12.0 : 24.0), xs = ang / 6.2831853 * nseg;
  float sr = (0.5 - abs(fract(r / 3.4) - 0.5)) * 3.4, sa = ri < 0.5 ? 9.0 : (0.5 - abs(fract(xs) - 0.5)) * r * 6.2831853 / nseg;
  float seam = max(lineAA(sr, 0.012), lineAA(sa, 0.012)), ph = kHash2(vec2(floor(xs) + 40.0, ri));
  vec2 bq = vec2(min(sr, sa) - 0.11, (fract((sr < sa ? ang * r : r) / 0.42) - 0.5) * 0.42);
  float bolt = (1.0 - smoothstep(0.022, 0.034, length(bq))) * clamp(1.0 - gPx * 14.0, 0.0, 1.0);
  float wear = smoothstep(0.5, 0.68, D2.b * 0.55 + D.b * 0.45 + 0.07 * exp(-r * 0.1));
  // paint: deck grey, lane rings, the hazard band at the rim, the crescent in the middle
  vec3 paint = vec3(0.07, 0.08, 0.1) * (0.72 + 0.56 * ph);
  paint = mix(paint, vec3(0.6, 0.6, 0.58), min(lineAA(r - 8.0, 0.07) + lineAA(r - 16.0, 0.07), 1.0));
  float rim = smoothstep(uArena - 0.55, uArena - 0.5, r) * (1.0 - smoothstep(uArena + 0.45, uArena + 0.5, r));
  paint = mix(paint, mix(vec3(0.02), vec3(0.6, 0.38, 0.03), step(0.5, fract(ang * 16.0 + r * 0.55))), rim);
  float disc = 1.0 - smoothstep(2.6, 2.6 + gPx * 2.0, r);
  float cres = (1.0 - smoothstep(2.0, 2.0 + gPx * 2.0, r)) * smoothstep(1.62, 1.62 + gPx * 2.0, length(p - vec2(0.7, 0.42)));
  paint = mix(paint, mix(vec3(0.04, 0.045, 0.15), vec3(0.66, 0.62, 0.52), cres), disc);   // indigo, not crimson: red on this floor means "get out"
  paint = mix(paint, vec3(0.66, 0.62, 0.52), lineAA(r - 2.9, 0.05));
  // light channels let into the plating
  float ch = lineAA(r - 12.0, 0.028) + lineAA((0.5 - abs(fract(ang / 0.7853982) - 0.5)) * r * 0.7853982, 0.028) * step(8.4, r) * step(r, 15.6);
  ch = min(ch, 1.0);
  vec3 alb = mix(paint, vec3(0.4, 0.41, 0.43), wear) * (0.35 + 1.3 * D.b);
  alb *= (1.0 - 0.7 * seam) * (1.0 - 0.85 * ch) * mix(1.0, 0.78, uDamp);
  alb = mix(alb, vec3(0.3, 0.3, 0.32), bolt * 0.8);
  float metal = max(wear, bolt) * 0.9;
  float rough = clamp(mix(0.55, 0.3, wear) * (0.6 + 0.8 * D.a), 0.1, 0.95);
  rough = mix(rough, rough * 0.4 + 0.02, uDamp * (1.0 - 0.5 * wear));           // rain film while the lift is under the cloud
  vec2 nxy = (D.rg - 0.5) * (0.5 - 0.3 * uDamp);
  vec3 N = normalize(vec3(nxy.x, 1.0, nxy.y));
  // light
  vec3 E = uAmbSky + kitLights(vW, N, 0.0) + uMoonC * max(dot(N, uMoonL), 0.0);
  vec3 bl = uBladePos - vW; E += toLin(uBladeCol) * (uBladeInt * 1.3 / (1.0 + dot(bl, bl) * 1.4));
  float ndv = max(dot(N, V), 0.0);
  vec3 F0 = mix(vec3(0.04), alb, metal);
  vec3 F = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(clamp(1.0 - ndv, 0.0, 1.0), 5.0);
  vec3 refl;
  if (uReflOn > 0.5) {
    vec4 rc = vRefl; rc.xy += N.xz * rc.w * 0.03;
    float spread = (rough * rough * 0.5 + 0.004) * rc.w, jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec3 acc = vec3(0.0);
    for (int j = 0; j < RTAPS; j++) {
      vec4 q = rc; q.y += ((float(j) + jit) / float(RTAPS) - 0.5) * spread * 2.0; q.x += (fract(jit * 7.3 + float(j) * 0.618) - 0.5) * spread * 0.5;
      acc += kitToneInv(texture2DProj(tRefl, q).rgb);
    }
    refl = acc / float(RTAPS);
  } else refl = kitEnv(reflect(-V, N), rough * 0.7 + 0.32);
  float a2 = max(rough * rough, 0.03); a2 *= a2;
  for (int i = 0; i < 4; i++) {
    vec3 L = uKLp[i].xyz - vW; float d2 = dot(L, L), il = inversesqrt(d2 + 1e-4);
    float w = max(1.0 - d2 * abs(uKLp[i].w), 0.0), ndh = max(dot(N, normalize(L * il + V)), 0.0), dd = ndh * ndh * (a2 - 1.0) + 1.0;
    refl += uKLc[i] * (w * w * min(a2 / (3.14159 * dd * dd), 24.0) * max(dot(N, L) * il, 0.0) / (d2 + 2.0));
  }
  vec3 col = kitTone(alb * (1.0 - metal) * E + refl * F * (1.0 - 0.6 * seam));
  col += vec3(0.3, 0.75, 1.25) * ch * (0.75 + 0.25 * sin(uTime * 2.0 - r * 0.9)) * 0.8;
  col += vec3(1.3, 0.3, 0.25) * lineAA(r - uArena - 0.62, 0.05) * (0.7 + 0.3 * sin(uTime * 4.0 + ang * 20.0)) * 0.8;
  for (int i = 0; i < 6; i++) {
    if (uTele[i].w >= 0.0) {
      float d = length(p - uTele[i].xy), rr = uTele[i].z, pr = uTele[i].w;
      float ring = (1.0 - smoothstep(0.0, 0.12, abs(d - rr))) + (1.0 - smoothstep(0.0, 0.08, abs(d - rr * pr))) * 0.8;
      float fill = (1.0 - smoothstep(rr * pr - 0.05, rr * pr, d)) * 0.28 + (1.0 - smoothstep(rr - 0.05, rr, d)) * 0.1;
      float hat = 0.6 + 0.4 * step(0.5, fract((p.x + p.y) * 1.4 - uTime * 1.5));
      col += uTeleCol * (ring * 1.6 + fill * hat) * (0.7 + 0.3 * sin(uTime * 18.0));
    }
  }
  gl_FragColor = vec4(kitFog(col, vW), 1.0);
}`;

// ------------------------------------------------------------------ the three guide rails of the pillar (pattern scrolls with the climb)
const RAIL_VERT = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec3 vLN; varying vec3 vT;
void main(){
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  mat3 R = mat3(modelMatrix) * mat3(instanceMatrix);
  vW = w.xyz; vN = normalize(R * normal); vL = position; vLN = normal;
  vT = normalize(R * (abs(normal.x) > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0)));
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const RAIL_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tDet; uniform float uScroll; uniform vec3 uMoonL, uMoonC;
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec3 vLN; varying vec3 vT;
${KIT_GLSL}
void main(){
  float y = vL.y + uScroll, side = abs(vLN.x) > 0.5 ? 3.0 : 0.0;
  float u = side > 1.0 ? vL.z : vL.x, au = abs(u), px = fwidth(y);
  vec3 N = normalize(vN), Tn = normalize(vT), Up = vec3(0.0, 1.0, 0.0), V = normalize(cameraPosition - vW);
  vec4 D = texture2D(tDet, vec2(u, y) / 2.4);
  // members: flanges at the edges, the rack down the middle, two conduits, a stiffener every 1.5 m, a joint every 6 m
  float seg = floor(y / 6.0), fy = fract(y / 6.0), flange = step(1.3, au), rack = 1.0 - step(0.3, au);
  float tooth = fract(y / 0.3), tfade = clamp(1.0 - px * 5.0, 0.0, 1.0);
  float ribd = (fract(y / 1.5) - 0.5) * 1.5, rib = (1.0 - smoothstep(0.05, 0.07 + px, abs(ribd))) * (1.0 - flange) * (1.0 - rack);
  float pd = (au - 0.82) / 0.09, pipe = 1.0 - smoothstep(0.8, 1.0, abs(pd));
  float joint = 1.0 - smoothstep(0.02, 0.04 + px, min(fy, 1.0 - fy) * 6.0);
  vec3 alb = vec3(0.105, 0.11, 0.125) * (0.75 + 0.5 * kHash(seg * 1.7 + side));
  alb = mix(alb, vec3(0.17, 0.175, 0.19), flange);
  alb = mix(alb, mix(vec3(0.015), vec3(0.5, 0.32, 0.02), step(0.5, fract((y + au) / 0.8))), flange * step(2.5, mod(seg, 4.0)) * step(fy, 0.34));
  alb = mix(alb, vec3(0.2, 0.2, 0.21) * (0.35 + 0.65 * mix(0.5, step(0.5, tooth), tfade)), rack);
  alb = mix(alb, vec3(0.12, 0.085, 0.05), pipe * 0.85);
  alb *= (0.4 + 1.2 * D.b) * (1.0 - 0.6 * joint);
  N = normalize(N + Up * (clamp(ribd / 0.06, -1.0, 1.0) * rib * 0.8 + (tooth - 0.5) * rack * tfade * 0.9) + Tn * (pd * sign(u) * pipe * 0.9) + (Tn * (D.r - 0.5) + Up * (D.g - 0.5)) * 0.5);
  float rough = clamp(0.5 * (0.6 + 0.8 * D.a) - 0.15 * rack, 0.15, 0.9);
  const float metal = 0.55;
  vec3 E = kitAmbient(N) + kitLights(vW, N, 0.1) + uMoonC * max(dot(N, uMoonL), 0.0);
  vec3 F0 = mix(vec3(0.04), alb, metal);
  vec3 F = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 5.0);
  vec3 col = kitTone(alb * E * (1.0 - 0.45 * metal) + kitEnv(reflect(-V, N), rough) * F);
  // running lights: a bar on most sections, red beacons on every fourth
  float bar = (1.0 - smoothstep(0.05, 0.08 + px, abs((fy - 0.5) * 6.0))) * step(au, 1.2) * step(0.36, au) * step(0.3, kHash(seg * 3.1 + side));
  col += vec3(0.45, 0.85, 1.4) * bar * 1.7;
  vec2 bc = vec2(au - 1.46, (fy - 0.2) * 6.0);
  col += vec3(1.6, 0.25, 0.2) * (1.0 - smoothstep(0.1, 0.16 + px, length(bc))) * step(3.5, mod(seg, 4.0)) * (0.6 + 0.4 * sin(uTime * 3.0));
  col = mix(kitSky(-V), col, 1.0 - smoothstep(60.0, 285.0, abs(vL.y)));
  gl_FragColor = vec4(kitFog(col, vW), 1.0);
}`;

// mean sky / ambient / fog for the three regimes of the climb (display colours; ambient is linear)
const MOODS = [
  { zen: [0.085, 0.082, 0.125], hor: [0.115, 0.105, 0.16], glow: [0.1, 0.055, 0.05], as: [0.06, 0.06, 0.088], ag: [0.085, 0.066, 0.06], fog: 0.0075 },   // under the overcast
  { zen: [0.16, 0.155, 0.2], hor: [0.17, 0.165, 0.21], glow: [0.02, 0.02, 0.025], as: [0.085, 0.085, 0.11], ag: [0.065, 0.065, 0.08], fog: 0.042 },        // inside the cloud
  { zen: [0.006, 0.01, 0.026], hor: [0.03, 0.062, 0.135], glow: [0.05, 0.095, 0.17], as: [0.034, 0.042, 0.07], ag: [0.022, 0.024, 0.034], fog: 0.0011 },   // above it
];
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const P = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];

// castle keep (tenshu) on a battered stone base, facing -z at the batches' origin. lit: baked floodlight
function buildKeep(roof, wall, stone, lit) {
  const WH = { col: 0xe4dfd2, rough: 0.82, emis: lit }, DKW = { col: 0x2a2623, rough: 0.7, emis: lit * 0.45 }, ST = { col: 0x8f8c85, rough: 0.88, emis: lit * 0.55 };
  const WIN = { col: [1.0, 0.78, 0.5], emis: 2.2, rough: 0.6 }, GOLD = { col: 0xd9b25a, rough: 0.3, metal: 0.9, emis: lit * 1.2 };
  const TILE = { col: 0x4c5058, rough: 0.42, metal: 0.5, emis: lit * 0.14 }, SOF = { col: 0xe4dfd2, rough: 0.8, emis: lit * 0.85 }, EDGE = { col: 0x34373e, rough: 0.5, metal: 0.4, emis: lit * 0.3 };
  const frustum = (b, w0, d0, w1, d1, y0, y1, o) => {
    b.quad([-w0, y0, d0], [w0, y0, d0], [w1, y1, d1], [-w1, y1, d1], o); b.quad([w0, y0, -d0], [-w0, y0, -d0], [-w1, y1, -d1], [w1, y1, -d1], o);
    b.quad([w0, y0, d0], [w0, y0, -d0], [w1, y1, -d1], [w1, y1, d1], o); b.quad([-w0, y0, -d0], [-w0, y0, d0], [-w1, y1, d1], [-w1, y1, -d1], o);
    b.quad([-w1, y1, d1], [w1, y1, d1], [w1, y1, -d1], [-w1, y1, -d1], o);
  };
  const both = (fn) => { fn(roof); fn(wall); };
  const H0 = 8;
  frustum(stone, 15.5, 13.5, 13.3, 11.3, 0, H0, ST);
  const tiers = [[12.5, 10.5, 5.6], [9.5, 7.75, 4.8], [6.75, 5.25, 4.3], [4.5, 3.5, 3.9]];   // half width, half depth, wall height
  let y = H0;
  tiers.forEach(([hw, hd, h], i) => {
    wall.box(0, y + h / 2, 0, hw * 2, h, hd * 2, WH);
    wall.box(0, y + 0.75, 0, hw * 2 + 0.14, 1.5, hd * 2 + 0.14, DKW);                     // boarded dado
    const nx = Math.max(2, Math.round(hw / 1.4)), nz = Math.max(2, Math.round(hd / 1.4));
    for (let k = 0; k < nx; k++) { const x = -hw + (k + 0.5) * hw * 2 / nx; for (const s of [-1, 1]) wall.box(x, y + h * 0.64, s * (hd + 0.04), 1.15, 1.25, 0.1, (k + i) % 3 === 0 ? WIN : DKW); }
    for (let k = 0; k < nz; k++) { const z = -hd + (k + 0.5) * hd * 2 / nz; for (const s of [-1, 1]) wall.box(s * (hw + 0.04), y + h * 0.64, z, 0.1, 1.25, 1.15, (k + i) % 3 === 1 ? WIN : DKW); }
    const ey = y + h - 0.2, nxt = tiers[i + 1];
    if (nxt) {
      // skirt roof: its upper part disappears inside the next storey
      const W = hw * 2 + 4.6, Dp = hd * 2 + 4.6, ts = 1 - nxt[1] * 2 / Dp, up = 1.9, rise = up / Math.pow(ts, 1.35);
      hipRoof(roof, wall, { w: W, d: Dp, rise, ridge: Math.max(0, W - (W - nxt[0] * 2) / ts), curve: 0.95, pow: 1.35, y: ey, thick: 0.46, n: 10, m: 6, noRidge: true, tile: TILE, wood: SOF, edge: EDGE });
      if (i < 2) {       // dormer gable on the front slope
        const gw = i ? 5.2 : 7.4;
        both((b) => b.at(0, ey + 0.35, -(hd - 0.6), Math.PI / 2));
        hipRoof(roof, wall, { w: 5.0, d: gw, rise: gw * 0.36, ridge: 5.0, curve: 0.35, pow: 1.3, y: 0, thick: 0.22, n: 4, m: 4, tile: TILE, wood: SOF, edge: EDGE });
        both((b) => b.pop());
      }
      y = ey + up;
    } else {
      wall.box(0, y + 0.1, 0, hw * 2 + 2.4, 0.2, hd * 2 + 2.4, DKW);                       // balcony and its rail
      for (const s of [-1, 1]) { wall.box(0, y + 1.0, s * (hd + 1.15), hw * 2 + 2.4, 0.09, 0.09, DKW); wall.box(s * (hw + 1.15), y + 1.0, 0, 0.09, 0.09, hd * 2 + 2.4, DKW); }
      const rl = hw * 2 * 0.62;
      hipRoof(roof, wall, { w: hw * 2 + 4.6, d: hd * 2 + 4.6, rise: 4.4, ridge: rl, curve: 1.2, pow: 1.5, y: ey + 0.1, thick: 0.46, n: 10, m: 6, tile: TILE, wood: SOF, edge: EDGE });
      for (const s of [-1, 1]) { wall.box(s * (rl / 2 + 0.3), ey + 5.5, 0, 0.3, 1.5, 0.55, GOLD); wall.box(s * (rl / 2 + 0.05), ey + 6.1, 0, 0.5, 0.35, 0.4, GOLD); }
      y = ey + 6.3;
    }
  });
  // gatehouse in front of the base: plastered block, tiled gable, the lit doorway
  wall.box(0, 3.1, -14.9, 8.4, 6.2, 3.6, WH); wall.box(0, 0.75, -14.9, 8.54, 1.5, 3.74, DKW);
  wall.box(0, 2.45, -16.74, 4.4, 4.9, 0.12, DKW); for (const s of [-1, 1]) wall.box(s * 0.84, 2.0, -16.8, 1.6, 4.0, 0.1, { col: 0x4a2418, rough: 0.6, emis: lit * 0.7 });
  wall.box(0, 2.0, -16.79, 0.1, 4.0, 0.08, { col: [1.0, 0.72, 0.4], emis: 1.6, rough: 0.6 }); wall.box(0, 4.42, -16.8, 3.3, 0.5, 0.1, { col: [1.0, 0.76, 0.46], emis: 0.9, rough: 0.6 });
  for (const s of [-1, 1]) wall.box(s * 1.84, 2.45, -16.86, 0.34, 4.9, 0.3, DKW);
  wall.box(0, 5.05, -16.86, 4.6, 0.4, 0.34, DKW);
  both((b) => b.at(0, 6.2, -14.9));
  hipRoof(roof, wall, { w: 11.0, d: 6.4, rise: 2.5, ridge: 11.0, curve: 0.5, pow: 1.3, y: 0, thick: 0.26, n: 8, m: 4, tile: TILE, wood: SOF, edge: EDGE });
  both((b) => b.pop());
  return y;
}

export function buildStage2(G) {
  const kit = new Kit(G, { seed: 4242 }), root = kit.root, R = rng(4242), props = propsAtlas(), A = props.r;
  kit.mood = { zen: 0x1b1825, hor: 0x282132, glow: 0x261612, ambSky: [0.06, 0.06, 0.088], ambGnd: [0.085, 0.066, 0.06], expo: 1.0, fog: 0.0075, cloudBase: 99999, cloudRamp: 100, wet: 0.4 };
  const st = { root, name: 'stage2', arena: 17, groundY: 0, cx: 0, cz: 0, wet: false, alt: 0, climb: 0, altMax: 1, speed: 0, kit };
  const moonDir = new THREE.Vector3(0.391, 0.276, 0.878).normalize();
  const uMoonL = { value: moonDir }, uMoonC = { value: new THREE.Color(0, 0, 0) };
  // ---------------------------------------------------------------- sky
  const skyU = Object.assign({}, KU, { uMoonDir: { value: moonDir }, uMoonSize: { value: 0.12 }, uEclipse: { value: 0.5 }, uAlt: { value: 0 }, uDip: { value: 0 }, uDepth: { value: 620 }, uCloudSc: { value: 0.03 } });
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), registerMat(new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, extensions: { derivatives: true },
    vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: SKY_FRAG,
  })));
  skyMesh.frustumCulled = false; skyMesh.renderOrder = 90; skyMesh.scale.setScalar(900); root.add(skyMesh);     // last of the opaques, depth-tested at the far plane
  const sky = { mesh: skyMesh, u: skyU }; st.sky = sky;
  // ---------------------------------------------------------------- deck
  const tele = []; for (let i = 0; i < 6; i++) tele.push(new THREE.Vector4(0, 0, 1, -1));
  const gu = Object.assign({}, KU, {
    tRefl: { value: null }, tDet: { value: texSteel() }, uReflOn: { value: 0 }, uTexMat: { value: new THREE.Matrix4() }, uDamp: { value: 1 }, uMoonL, uMoonC,
    uArena: { value: st.arena }, uTele: { value: tele }, uTeleCol: { value: new THREE.Vector3(1.6, 0.25, 0.2) },
  });
  st.tele = tele;
  st.addTele = (x, z, r) => { for (const t of tele) if (t.w < 0) { t.set(x, z, r, 0); return t; } return tele[0]; };
  st.freeTele = (t) => { if (t) t.w = -1; };
  st.clearTele = () => { for (const t of tele) t.w = -1; };
  const deckMat = registerMat(new THREE.ShaderMaterial({
    uniforms: gu, extensions: { derivatives: true }, defines: { RTAPS: Math.max(1, Math.min(5, kit.q.taps)) },
    vertexShader: /* glsl */`uniform mat4 uTexMat; varying vec3 vW; varying vec4 vRefl; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vRefl = uTexMat * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: DECK_FRAG,
  }));
  const deck = new THREE.Mesh(new THREE.CircleGeometry(19.22, 96), deckMat);
  deck.rotation.x = -Math.PI / 2; deck.layers.set(1); deck.frustumCulled = false; root.add(deck);
  const wall = makeBarrierWall(st.arena + 0.6); root.add(wall.mesh);
  // ---------------------------------------------------------------- the lift's structure (static: two draw calls)
  kit.batch('steel', { det: texSteel(), detN: 0.7, detA: 0.8 }); kit.batch('props', { atlas: props.tex, emis: 4 });
  const b = kit.batch('steel'), pb = kit.batch('props');
  const DK = { col: 0x2b2d34, rough: 0.42, metal: 0.85 }, DK2 = { col: 0x454952, rough: 0.4, metal: 0.85 }, GALV = { col: 0x8a8f94, rough: 0.42, metal: 0.85 };
  b.lathe(0, 0, 0, [[16.6, -3.4], [19.2, -0.55], [19.45, -0.5], [19.45, 0.16], [19.2, 0.16], [19.2, -0.02]], 72, DK);          // skirt and kerb
  const NP = 48;
  for (let i = 0; i < NP; i++) {                                                                                             // guard rail
    const p0 = P(i / NP * Math.PI * 2, 19.32, 0.16), p1 = P((i + 1) / NP * Math.PI * 2, 19.32, 0.16);
    b.tube(p0, [p0[0], 1.3, p0[2]], 0.035, 0.035, 5, GALV);
    b.tube([p0[0], 1.3, p0[2]], [p1[0], 1.3, p1[2]], 0.03, 0.03, 5, GALV); b.tube([p0[0], 0.75, p0[2]], [p1[0], 0.75, p1[2]], 0.022, 0.022, 4, GALV);
  }
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI * 2; pylon(kit, Math.sin(a) * 18.3, Math.cos(a) * 18.3, a, { h: 3.2, blink: i % 3 === 0 }); }
  for (let i = 0; i < 4; i++) {                                                                                              // flood masts
    const a = [1.08, -1.08, 2.2, -2.2][i], x = Math.sin(a) * 18.85, z = Math.cos(a) * 18.85, H = 8.2;
    b.at(x, 0, z, a);
    b.box(0, 0.25, 0, 0.7, 0.5, 0.7, DK2); b.tube([0, 0.5, 0], [0, H, 0], 0.13, 0.085, 8, DK2); b.box(0, H, -0.25, 2.2, 0.12, 0.12, DK2);
    for (const s of [-0.75, 0.75]) { b.at(s, H - 0.05, -0.45, 0, 1, -0.9); b.box(0, 0, 0, 0.62, 0.42, 0.16, { col: 0x3a3d44, rough: 0.4, metal: 0.8, faces: { nz: { col: [1.0, 0.93, 0.8], emis: 9, rough: 0.6, metal: 0 } } }); b.pop(); }
    b.pop();
    pb.at(x, 0, z, a); pb.box(0, 0.6, 0.46, 1.1, 1.2, 0.5, { uv: null, col: 0x4a4e57, rough: 0.5, metal: 0.6 }); pb.box(0, 0.13, 0.46, 1.14, 0.26, 0.54, { uv: A.hazard, col: 0xffffff, rough: 0.6 }); pb.pop();
    const lx = Math.sin(a) * 18.3, lz = Math.cos(a) * 18.3;
    kit.light(lx, H - 0.3, lz, [1.0, 0.92, 0.8], 210, 54, { key: 3, down: true }); kit.glow([lx, H - 0.1, lz], [1.0, 0.92, 0.8], 3.4, 0, 3);
    banner(kit, [x + Math.cos(a) * 0.8, 6.5, z - Math.sin(a) * 0.8], [-Math.sin(a), -Math.cos(a)], i, { w: 0.95, h: 3.9, sway: 0.1 });
  }
  const RA = [Math.PI / 3, Math.PI, Math.PI * 5 / 3];                                                                         // where the three rails stand
  for (const a of RA) {                                                                                                      // drive outriggers gripping the rails
    b.at(0, 0, 0, a);
    b.box(0, -0.85, 22.0, 2.0, 1.3, 5.6, DK); b.box(0, -0.9, 23.9, 3.8, 1.0, 0.8, DK2); b.box(0, -0.9, 28.1, 5.4, 1.0, 0.8, DK2);
    for (const s of [-1, 1]) {
      b.box(s * 2.25, -0.9, 26.0, 0.9, 1.4, 4.6, DK2);
      for (const zz of [24.3, 27.7]) { b.at(s * 1.72, -0.9, zz, 0, 1, 0, Math.PI / 2); b.cyl(0, -0.4, 0, 0.5, 0.5, 0.8, 12, { col: 0x1a1b1f, rough: 0.6, metal: 0.4, caps: 2 }); b.pop(); }
    }
    b.pop();
    kit.glow(P(a, 20.0, 0.32), [1.0, 0.25, 0.2], 1.5, 0.9, 2);
  }
  kit.finish();
  const steelMat = kit.batches.steel.mesh.material;
  // rails
  const railU = Object.assign({}, KU, { tDet: { value: texSteel() }, uScroll: { value: 0 }, uMoonL, uMoonC });
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 600, 3.2), registerMat(new THREE.ShaderMaterial({ uniforms: railU, vertexShader: RAIL_VERT, fragmentShader: RAIL_FRAG, extensions: { derivatives: true } })), 3);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), UPV = new THREE.Vector3(0, 1, 0);
  RA.forEach((a, i) => rails.setMatrixAt(i, _m.compose(_v.set(Math.sin(a) * 26, 0, Math.cos(a) * 26), _q.setFromAxisAngle(UPV, a), _s)));
  rails.frustumCulled = false; root.add(rails);
  // ring girders of the pillar that the lift passes on its way up
  const NR = 4, RS = 150, rb = new Batch(); rb.geo(new THREE.TorusGeometry(29.1, 0.75, 4, 72).rotateX(Math.PI / 2), { col: 0x565a64, rough: 0.4, metal: 0.8, emis: 0.03 });
  rb.geo(new THREE.TorusGeometry(28.3, 0.07, 4, 72).rotateX(Math.PI / 2), { col: [0.5, 0.85, 1.3], emis: 3.2 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; rb.at(Math.sin(a) * 29.1, 0, Math.cos(a) * 29.1, a); rb.box(0, 0, 0, 1.6, 2.0, 1.9, DK2); rb.box(0, 0, -0.97, 0.9, 0.5, 0.06, { col: [1.0, 0.82, 0.55], emis: 4 }); rb.pop(); }
  const rings = new THREE.InstancedMesh(rb.geometry(), steelMat, NR); rings.frustumCulled = false; rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(rings);
  // ---------------------------------------------------------------- the castle town falling away: megatower tops that sink as the lift climbs
  const cityG = new THREE.Group(); root.add(cityG);
  const cityB = new FacadeSet(kit);
  for (let i = 0; i < 56; i++) {
    const a = R() * Math.PI * 2, r = 62 + R() * 260;
    cityB.add({ x: Math.sin(a) * r, z: Math.cos(a) * r, w: 26 + R() * 34, d: 26 + R() * 34, h: 380 + R() * 560, rot: R() * 3, far: r > 150, clad: R() < 0.5 ? 'panel' : 'concrete', tint: [0x565a63, 0x6a6c70, 0x4a505c][i % 3], winW: 0.8 + R() * 0.1, winH: 0.56 + R() * 0.16, bayW: 2.4 + Math.floor(R() * 3) * 0.4, floorH: 4, lit: 0.22 + R() * 0.3, warm: 0.3 + R() * 0.3, recess: 0.1, seed: Math.floor(R() * 900) + 1 });
  }
  cityB.build(cityG, { roomEmis: 1.8, film: 0.06 });
  // ---------------------------------------------------------------- the neon pass: megatower crowns, the deck's rim, rings of text climbing the tether, the keep's eaves
  const neonMeshes = [], NLc = new NeonLines(), NLd = new NeonLines();
  cityB.list.forEach((bd, i) => outlineBuilding(NLc, bd, { col: neonCol(i), col2: neonCol(i + 2), y0: bd.h - 120, r: bd.far ? 0.9 : 0.6, corners: [i % 4, (i + 2) % 4], out: 0.6, bands: i % 2 ? [bd.h - 60] : [], bandMode: 5, dash: 4 }));
  { const m = NLc.build(); cityG.add(m); neonMeshes.push(m); }
  { const pts = []; for (let i = 0; i < 72; i++) pts.push(P(i / 72 * Math.PI * 2, 19.5, 0.2)); NLd.line(pts, { closed: true, col: NEON.cyan, r: 0.03, mode: 5, speed: 0.35, dash: 0.45 });
    for (const a of [1.08, -1.08, 2.2, -2.2]) NLd.seg(P(a, 18.98, 0.6), P(a, 18.98, 8.1), { col: NEON.amb, r: 0.03, mode: 4, dash: 0.4 });
    for (const a of RA) { NLd.seg(P(a - 0.07, 24.3, -0.2), P(a + 0.07, 24.3, -0.2), { col: NEON.mag, r: 0.05, mode: 2, speed: 2.2 }); NLd.seg(P(a - 0.09, 28.4, -0.2), P(a + 0.09, 28.4, -0.2), { col: NEON.cyan, r: 0.05, mode: 2, speed: 2.2, seed: 2 }); }
    const m = NLd.build(); root.add(m); neonMeshes.push(m); }
  const HAp = new HoloAtlas(1024, 256, kit.q.tex < 1 ? 0.5 : 1), HSp = new HoloSet(HAp.texture());
  { const c1 = HAp.add(1020, 64, HOLO.strip('天ノ柱 ◆ AME-NO-HASHIRA ◆ 軌道昇降機 ◆ 上昇中 ◆ ')), c2 = HAp.add(1020, 64, HOLO.strip('月面帝政ルナリア ● 天守へ ● LUNARIA ORBITAL KEEP ● '));
    for (let k = 0; k < 8; k++) HSp.ring(0, 0, 23.4, k * 14, k % 2 ? 1.5 : 2.0, k % 2 ? c2 : c1, { rep: 4, scroll: k % 2 ? -0.02 : 0.025, col: [NEON.cyan, NEON.mag, NEON.ice, NEON.vio][k % 4], gain: 1.25, seed: k * 1.7, segs: 48 }); }
  const holoRings = HSp.build(); holoRings.userData.holo = true; holoRings.material.uniforms.uFadeY.value.set(8.5, 13.5); root.add(holoRings); neonMeshes.push(holoRings);
  // ---------------------------------------------------------------- weather: rain under the cloud, wisps streaming past inside it
  const rainMax = 2400, rain = makeKitRain(rainMax, [36, 24, 36]); root.add(rain.mesh);
  const setRain = (q) => rain.mesh.geometry.setDrawRange(0, Math.round(rainMax * Math.min(1, q.rain / 1.3)) * 2);
  setRain(kit.q);
  const NC = 22, cgeo = new THREE.PlaneGeometry(1, 1);
  const cmat = new THREE.ShaderMaterial({
    uniforms: { uTime: GU.uTime, uAlpha: { value: 0 }, uFogCol: GU.uFogCol }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute vec3 aOff; attribute vec2 aSc; varying vec2 vUv; varying float vS;
      void main(){ vUv = uv; vS = aSc.y; vec3 right = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])); vec3 p = aOff + right * position.x * aSc.x + vec3(0.0, 1.0, 0.0) * position.y * aSc.x * 0.42; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */`precision highp float; uniform float uAlpha, uTime; uniform vec3 uFogCol; varying vec2 vUv; varying float vS; ${NOISE_GLSL}
      void main(){ vec2 d = vUv - 0.5; float m = 1.0 - smoothstep(0.0, 0.5, length(d * vec2(1.0, 1.6))); float n = fbm(vUv * 3.0 + vS * 10.0 + uTime * 0.03);
        gl_FragColor = vec4(uFogCol * 1.3 + 0.02, m * smoothstep(0.35, 0.75, n + m * 0.4) * uAlpha * 0.6); }`,
  });
  const cOff = new Float32Array(NC * 3), cSc = new Float32Array(NC * 2), cdata = [];
  for (let i = 0; i < NC; i++) { cdata.push({ a: R() * Math.PI * 2, r: 40 + R() * 90, y: (R() - 0.5) * 300 }); cSc[i * 2] = 40 + R() * 60; cSc[i * 2 + 1] = R(); }
  const cig = new THREE.InstancedBufferGeometry(); cig.index = cgeo.index; cig.setAttribute('position', cgeo.attributes.position); cig.setAttribute('uv', cgeo.attributes.uv);
  const offAttr = new THREE.InstancedBufferAttribute(cOff, 3); offAttr.setUsage(THREE.DynamicDrawUsage);
  cig.setAttribute('aOff', offAttr); cig.setAttribute('aSc', new THREE.InstancedBufferAttribute(cSc, 2)); cig.instanceCount = NC;
  const clouds = new THREE.Mesh(cig, cmat); clouds.frustumCulled = false; clouds.renderOrder = 5; root.add(clouds);
  // ---------------------------------------------------------------- the zenith: forecourt terrace and the keep (comes down to meet the lift)
  const station = new THREE.Group(); root.add(station);
  const sStone = new Batch(), sWall = new Batch(), sRoof = new Batch(), sProps = new Batch(), sg = new GlowSet();
  const sk = { batch: () => sProps, glow: (p, c, s, bl, mp) => sg.add(p, hex3(c), s, bl, mp), light: () => ({}) };
  const TR = 76, NS = 48, KZ = 58, LIT = 0.3;
  const PAVE = { col: 0x7d7a74, rough: 0.8, emis: 0.035 }, PATH = { col: 0x9c988e, rough: 0.72, emis: 0.06 }, UNDER = { col: 0x1d1f25, rough: 0.5, metal: 0.7 }, STN = { col: 0x8a877f, rough: 0.88, emis: 0.09 };
  for (let i = 0; i < NS; i++) {
    const a0 = i / NS * Math.PI * 2, a1 = (i + 1) / NS * Math.PI * 2, am = (a0 + a1) / 2, len = 2 * TR * Math.tan(Math.PI / NS) + 0.06;
    sStone.quad(P(a0, 20.3, 0), P(a0, TR, 0), P(a1, TR, 0), P(a1, 20.3, 0), PAVE);
    sStone.quad(P(a0, 20.3, -0.6), P(a1, 20.3, -0.6), P(a1, TR, -0.6), P(a0, TR, -0.6), UNDER);
    sStone.quad(P(a1, 20.3, -0.6), P(a0, 20.3, -0.6), P(a0, 20.3, 0), P(a1, 20.3, 0), UNDER);
    if (i % 2 === 0) sg.add(P(a0, 21.0, -0.75), [0.5, 0.8, 1.2], 2.2, 0, 2);
    // curtain wall round the forecourt: stone plinth, white plaster, tiled coping
    const wx = Math.sin(am) * (TR - 0.7), wz = Math.cos(am) * (TR - 0.7);
    sStone.boxAt(wx, 0, wz, am, len, 0.9, 1.1, STN);
    sWall.boxAt(wx, 0.9, wz, am, len, 2.0, 0.7, { col: 0xe4dfd2, rough: 0.82, emis: 0.08 });
    sWall.boxAt(wx, 2.9, wz, am, len, 0.28, 1.5, { col: 0x4c5058, rough: 0.45, metal: 0.4, emis: 0.02 });
  }
  sStone.box(0, 0.012, 30.5, 7, 0.03, 20.2, PATH);                                                                           // the approach
  const toros = []; for (const z of [24.5, 30, 35.5]) for (const x of [-4.6, 4.6]) toros.push([x, z]);
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * Math.PI * 2; if (Math.cos(a) < 0.8) toros.push([Math.sin(a) * 71, Math.cos(a) * 71]); }       // and round the curtain wall
  for (const [x, z] of toros) {                                                                                             // stone lanterns: along the approach
    sStone.lathe(x, 0, z, [[0.55, 0], [0.55, 0.2], [0.26, 0.34], [0.22, 1.4], [0.46, 1.56], [0.46, 1.68]], 8, STN);
    sStone.lathe(x, 1.68, z, [[0.32, 0], [0.32, 0.48]], 6, { col: [1.0, 0.8, 0.5], emis: 2.6, rough: 0.6 });
    sStone.lathe(x, 2.16, z, [[0.7, 0], [0.56, 0.13], [0.18, 0.4], [0.13, 0.56], [0.0, 0.7]], 6, STN);
    sg.add([x, 1.92, z], [1.0, 0.7, 0.4], 1.2, 0, 0);
  }
  for (const b2 of [sStone, sWall, sRoof]) b2.at(0, 0, KZ);
  const keepH = buildKeep(sRoof, sWall, sStone, LIT);
  for (const b2 of [sStone, sWall, sRoof]) b2.pop();
  for (const s of [-1, 1]) {
    banner(sk, [s * 5.6, 6.6, KZ - 16.6], [0, -1], s > 0 ? 0 : 1, { w: 1.4, h: 5.4, sway: 0.08 });
    lantern(sk, [s * 2.9, 5.0, KZ - 17.3], 1, 3.0); sg.add([s * 2.9, 4.2, KZ - 17.3], [1.0, 0.3, 0.16], 2.6, 0, 2);
    sStone.box(s * 10, 0.22, KZ - 20, 1.3, 0.44, 0.7, { col: 0x2b2d34, rough: 0.5, metal: 0.7, faces: { py: { col: [1.0, 0.95, 0.85], emis: 6 } } }); sg.add([s * 10, 0.6, KZ - 20], [1.0, 0.95, 0.85], 2.6, 0, 2);
  }
  for (let k = 0; k < 11; k++) { const x = -11 + k * 2.2; lantern(sk, [x, 12.6, KZ - 12.6], k % 2, 1.7); sg.add([x, 12.2, KZ - 12.6], k % 2 ? [1.0, 0.3, 0.16] : [1.0, 0.85, 0.6], 1.1, 0, 0); }
  station.add(sStone.build(stdMaterial({ det: texStoneSlab(), detN: 0.7, detA: 0.9, bake: [0.15, -0.55, -0.82] })));
  station.add(sWall.build(stdMaterial({ det: texPlaster(), detN: 0.5, detA: 0.9, bake: [0.15, -0.55, -0.82] })));
  station.add(sRoof.build(stdMaterial({ uvDetail: true, det: texKawara(), detN: 1.0, detA: 0.9, bake: [0.15, -0.55, -0.82] })));
  station.add(sProps.build(stdMaterial({ atlas: props.tex, emis: 4 })));
  const sgl = sg.build(); station.add(sgl);
  { const NLk = new NeonLines(), rect = (y, hw, hd, o) => NLk.line([[-hw, y, KZ - hd], [hw, y, KZ - hd], [hw, y, KZ + hd], [-hw, y, KZ + hd]], Object.assign({ closed: true, r: 0.1 }, o));
    rect(8.05, 13.4, 11.4, { col: NEON.amb, r: 0.07, mode: 4, dash: 0.9 });
    rect(13.2, 14.9, 12.9, { col: NEON.cyan }); rect(19.7, 11.9, 10.15, { col: NEON.ice }); rect(25.7, 9.15, 7.65, { col: NEON.cyan }); rect(31.45, 6.9, 5.9, { col: NEON.mag, mode: 5, speed: 0.4, dash: 0.6 });
    for (const s of [-1, 1]) NLk.seg([s * 5.6, 6.1, KZ - 18.2], [s * 5.6, 6.1, KZ - 11.7], { col: NEON.amb, r: 0.06 }); NLk.seg([-5.6, 6.1, KZ - 18.2], [5.6, 6.1, KZ - 18.2], { col: NEON.amb, r: 0.06 });
    const pts = []; for (let i = 0; i < NS; i++) pts.push(P((i + 0.5) / NS * Math.PI * 2, TR - 0.7, 3.25)); NLk.line(pts, { closed: true, col: NEON.cyan, r: 0.05, mode: 4, dash: 1.0 });
    const m = NLk.build(); station.add(m); neonMeshes.push(m); }
  const dockL = [];
  for (const s of [-1, 1]) dockL.push(kit.light(s * 3.4, 4.8, KZ - 18.4, [1.0, 0.8, 0.55], 46, 28, { key: 1, bake: false }));
  for (const z of [24.5, 30, 35.5]) dockL.push(kit.light(0, 2.1, z, [1.0, 0.72, 0.42], 12, 13, { bake: false }));
  kit.sortLights();
  st.station = station; st.keepH = keepH;
  // ---------------------------------------------------------------- altitude drives the sky, the air and the dock
  const dockS = (k) => Math.max(0, Math.min(1, (k - 0.8) / 0.2));
  const relight = () => {
    const k = st.alt, e = sky.u.uEclipse.value, wA = 1 - sm(0.16, 0.28, k), wC = sm(0.3, 0.42, k), w = [wA, Math.max(0, 1 - wA - wC), wC];
    const mix3 = (key) => [0, 1, 2].map((c) => MOODS[0][key][c] * w[0] + MOODS[1][key][c] * w[1] + MOODS[2][key][c] * w[2]);
    const zen = mix3('zen'), hor = mix3('hor'), glow = mix3('glow'), as = mix3('as'), ag = mix3('ag'), red = sm(0.6, 1, e) * wC;
    KU.uSkyZen.value.setRGB(zen[0], zen[1], zen[2]); KU.uSkyHor.value.setRGB(hor[0], hor[1], hor[2]); KU.uSkyGlow.value.setRGB(glow[0], glow[1], glow[2]);
    KU.uAmbSky.value.setRGB(as[0] * (1 - 0.1 * red) + 0.012 * red, as[1] * (1 - 0.3 * red), as[2] * (1 - 0.3 * red)); KU.uAmbGnd.value.setRGB(ag[0], ag[1], ag[2]);
    GU.uFogDensity.value = MOODS[0].fog * w[0] + MOODS[1].fog * w[1] + MOODS[2].fog * w[2];
    GU.uFogCol.value.setRGB(hor[0] + glow[0], hor[1] + glow[1], hor[2] + glow[2]);
    const ml = 0.085 * wC * (1 - 0.8 * sm(0.35, 1, e));                                   // moonlight on the deck (linear)
    uMoonC.value.setRGB(ml * (1 + 0.5 * red), ml * (1 - 0.45 * red), ml * (1.1 - 0.6 * red));
  };
  st.setAltitude = (a) => {
    const k = st.alt = Math.max(0, Math.min(1, a)), s = dockS(k);
    sky.u.uAlt.value = k; sky.u.uDip.value = 0.012 + 0.03 * k; sky.u.uDepth.value = 620 + k * 4200;
    sky.u.uCloudSc.value = 30 * Math.exp((Math.max(k, 0.3) - 0.3) * 9.2) / 900;
    cmat.uniforms.uAlpha.value = Math.max(0, 1 - Math.abs(k - 0.26) / 0.2);
    rain.u.uAlpha.value = 0.3 * (1 - sm(0.12, 0.24, k)); rain.mesh.visible = k < 0.24;
    gu.uDamp.value = 0.12 + 0.88 * (1 - sm(0.2, 0.5, k));
    station.position.y = 1400 * (1 - s) * (1 - s); station.visible = k > 0.795;
    const on = 1 - sm(0, 60, station.position.y); for (const L of dockL) L.on = station.visible ? on : 0;
    cityG.position.y = -620 - k * 4200; cityG.visible = k < 0.3;
    relight();
  };
  st.setEclipse = (v) => { sky.u.uEclipse.value = v; relight(); };
  st.reset = () => { sky.u.uEclipse.value = 0.5; st.climb = 0; st.altMax = 1; st.speed = 0; st.setAltitude(0); };
  st.applyMood = () => {
    kit.apply();
    if (st.envTex) { GU.uEnvMap.value = st.envTex; GU.uEnvGain.value = 1.3; }
    GU.uLightDir.value.set(0.2, 0.75, 0.62).normalize();
    GU.uLightCol.value.setRGB(0.93, 0.925, 0.98);
    GU.uShadeCol.value.setRGB(0.55, 0.57, 0.86);
    GU.uSkinShade.value.setRGB(0.92, 0.79, 0.88);
    GU.uRimCol.value.setRGB(0.3, 0.75, 1.0); GU.uRimDir.value.set(-0.85, 0.3, -0.4).normalize();
    GU.uRimCol2.value.setRGB(1.0, 0.75, 0.45); GU.uRimDir2.value.set(0.85, 0.25, -0.45).normalize();
    GU.uShadowAlpha.value = 0.42;
    st.setAltitude(st.alt);
  };
  const neonQuality = () => { const low = G.qname === 'low'; for (const m of neonMeshes) { if (m.material.uniforms.uStill) m.material.uniforms.uStill.value = low ? 1 : 0; if (m.userData.holo) m.visible = !low; } };
  neonQuality();
  kit.onQuality = (q) => { deckMat.defines.RTAPS = Math.max(1, Math.min(5, q.taps)); deckMat.needsUpdate = true; cityB.setQuality(q); setRain(q); neonQuality(); };
  let scroll = 0;
  st.dbg = { ring: null };          // dbg.ring = y pins the first ring girder at that height (screenshots)
  st.update = (dt, t) => {
    const cam = G.camera;
    kit.update(dt, t);
    if (st.climb > 0) st.setAltitude(Math.min(st.altMax, st.alt + st.climb * dt));
    const sp = st.climb > 0 ? 60 * Math.max(0.1, Math.min(1, (1 - dockS(st.alt)) * 3)) : 0;
    st.speed += (sp - st.speed) * Math.min(1, dt * (sp > st.speed ? 1.5 : 3.5));
    scroll = (scroll + st.speed * dt) % 2400; railU.uScroll.value = scroll;
    rain.u.uCenter.value.copy(cam.position);
    wall.u.uPlayer.value.copy(G.player ? G.player.pos : cam.position);
    const span = NR * RS;
    for (let i = 0; i < NR; i++) {
      const y = i === 0 && st.dbg.ring !== null ? st.dbg.ring : (((i * RS - scroll) % span) + span) % span - span / 2, show = y < station.position.y - 1.2 || !station.visible;
      rings.setMatrixAt(i, _m.compose(_v.set(0, y, 0), _q.identity(), show ? _s : _v.set(0, 0, 0)));
    }
    rings.instanceMatrix.needsUpdate = true;
    // the rings of text climb the tether on their own, and fall away below as the lift overtakes them
    holoRings.position.y = (((t * 1.3 - scroll * 0.6) % 14) + 14) % 14;
    for (let i = 0; i < NC; i++) { const c = cdata[i]; c.y -= st.speed * dt * 1.4; if (c.y < -160) c.y += 320; cOff[i * 3] = Math.sin(c.a) * c.r; cOff[i * 3 + 1] = c.y; cOff[i * 3 + 2] = Math.cos(c.a) * c.r; }
    offAttr.needsUpdate = true;
  };
  st.setReflection = (refl) => { if (refl && refl.enabled && refl.rt) { gu.tRefl.value = refl.rt.texture; gu.uTexMat.value.copy(refl.texMat); gu.uReflOn.value = 1; } else gu.uReflOn.value = 0; };
  // what armour reflects up here: the deck above the cloud sea, before the keep comes into sight
  try {
    kit.apply(); st.setAltitude(0.62);
    st.envTex = captureEnv(G.renderer, root, new THREE.Vector3(0, 2.4, 0), [rain.mesh, clouds, wall.mesh, station, rings, holoRings], kit.q.env / 2, kit.q.env);
  } catch (e) { console.warn('[stage2] environment capture failed', e); st.envTex = null; }
  st.setAltitude(0);
  return st;
}
