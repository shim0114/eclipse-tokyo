// Heroine body: SDF sculpt + outfit regions (mirrored in GLSL) -> skinned toon mesh.
import { SDF, meshSDF } from '../core/sdf.js';
import { makeToonSet, applyToonSet } from './toon.js';
import { deformBodyPoint, neckDrop } from './rig.js';
import { WAFUKU_GLSL } from './heroine_wafuku.js';

const S2 = Math.SQRT1_2;
const SH = [0.15, 1.408, -0.012]; // shoulder joint

function smoothstep(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

// ---- outfit boundaries shared by geometry offsets (JS) and colours (GLSL) ----
export function bootTop(ax) { return 0.672 + (ax - 0.02) * 0.46; }   // top of the stockings
export function bootLine(z) { return 0.598 + 0.032 * smoothstep(-0.03, 0.045, z); }   // top of the boots (over the knee in front)
export function legCut(ax, z) {
  const f = 0.838 + Math.max(0, ax - 0.018) * 1.1;
  const b = 0.842 + Math.max(0, ax - 0.018) * 0.56;
  return b + (f - b) * smoothstep(-0.05, 0.03, z);
}
function kneeShape(ax, y) {
  const kx = Math.abs(ax - 0.09) / 0.037, ky = (y - 0.535) / 0.062;
  return Math.pow(kx, 1.8) + (ky > 0 ? ky * ky : Math.pow(-ky / 1.45, 1.35));
}
function sband(a, b, v, w = 0.004) { return smoothstep(a - w, a + w, v) * (1 - smoothstep(b - w, b + w, v)); }
function outfitOffset(x, y, z, d, outfit = 'moon') {
  if (Math.abs(d) > 0.03) return d;
  const ax = Math.abs(x), qx = ax - SH[0], qy = y - SH[1], qz = z - SH[2];
  const armT = (qx - qy) * S2, px = qx - S2 * armT, py = qy + S2 * armT;
  const armR = Math.hypot(px, py, qz);
  if (outfit === 'santa') {
    // velvet over the chest and the arms (to the level neckline and to below the elbow), short bloomers, boots
    const velvet = (armT > 0.02 && armR < 0.068 ? (1 - smoothstep(0.386, 0.394, armT)) : sband(1.09, 1.356, y, 0.003)) * (1 - smoothstep(1.353, 1.359, y));
    const boot = 1 - smoothstep(0.279, 0.285, y), bloomers = sband(0.80, 1.09, y, 0.004);
    return d - velvet * 0.0032 - boot * 0.0024 - bloomers * 0.0016;
  }
  if (outfit === 'dress' || outfit === 'kimono' || outfit === 'qipao') {
    // The authored garments provide their own volume. Keep the exposed arms
    // anatomical, and the qipao's legs free of the retired stocking thickness.
    if (armT > 0.02 && armR < 0.068) return d;
    if ((outfit === 'dress' || outfit === 'qipao') && ax < .045 && y < .868 && y > .67) {
      const qx=x/.022,qy=(y-.713)/.126,qz=(z+.008)/.18;
      const k0=Math.hypot(qx,qy,qz),k1=Math.hypot(qx/.022,qy/.126,qz/.18);
      const cut=k0*(k0-1)/Math.max(k1,.0001),fade=smoothstep(.842,.868,y);
      d=Math.max(d,-cut*(1-fade)-.035*fade);
    }
    const boot=1-smoothstep(.248,.254,y),underlayer=sband(.821,1.10,y,.004);
    return d-boot*.0022-underlayer*.0012;
  }
  if (armT > 0.02 && armR < 0.068) {
    const covered = outfit === 'suit' ? 1 : outfit === 'moon' && x > 0 ? 1 : smoothstep(0.31, 0.33, armT);
    return d - covered * 0.0028 - 0.0015 * sband(0.465, 0.488, armT);
  }
  if (y < 0.91) {
    const trouser = outfit === 'suit' ? sband(0.245, 0.91, y, 0.012) : 0;
    return d - 0.0008 - 0.006 * trouser - 0.0025 * (1 - smoothstep(0.245, 0.255, y));
  }
  if (ax < 0.18) return d - 0.0026 * sband(0.90, 1.435, y) - 0.002 * sband(1.083, 1.11, y);
  return d;
}

export const BODY_SURF_GLSL = /* glsl */`
uniform vec3 C_SKIN, C_BLACK, C_WHITE, C_GOLD, C_VIOLET, E_GLOW;
uniform float uOutfit;   // 0 crossover set, 1 pleated dress, 2 tailored suit, 3 civilian knit, 4 kimono (to the ankle), 5 qipao, 6 Santa dress
float bootTop(float ax){ return 0.672 + (ax - 0.02) * 0.46; }
float bootLine(float z){ return 0.598 + 0.032 * smoothstep(-0.03, 0.045, z); }
float legCut(float ax, float z){
  float f = 0.838 + max(0.0, ax - 0.018) * 1.1;
  float b = 0.842 + max(0.0, ax - 0.018) * 0.56;
  return mix(b, f, smoothstep(-0.05, 0.03, z));
}
float aastep(float e, float v){ float w = fwidth(v) * 0.8 + 1e-5; return smoothstep(e - w, e + w, v); }
float band(float a, float b, float v){ return aastep(a, v) * (1.0 - aastep(b, v)); }
// fine tailoring: stitches (dashes along u), quilting (a diamond lattice of thin lines)
float dash(float u, float n){ float f = fract(u * n); float w = fwidth(u * n) * 1.2; return smoothstep(0.4 - w, 0.4 + w, f) * (1.0 - smoothstep(1.0 - w, 1.0, f)); }
float lattice(vec2 uv){ vec2 g = abs(fract(uv) - 0.5); float d = abs(g.x + g.y - 0.5); float w = fwidth(d) * 1.4 + 0.012; return 1.0 - smoothstep(w * 0.4, w, d); }
` + WAFUKU_GLSL + /* glsl */`
Surf surface(vec3 p, vec3 N){
  Surf s; s.base = C_SKIN; s.skin = 1.0; s.spec = 0.05; s.gloss = 30.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;   // bare skin keeps a small painted sheen (tightened below)
  float ax = abs(p.x);
  if (uOutfit > 5.5) {
    // ================= Santa dress (heroine_santa.js: the skirt, every band of fur, the pom-poms and the hat are meshes of their own)
    vec3 aq = vec3(ax, p.y, p.z) - vec3(0.15, 1.408, -0.012);
    vec3 ad = vec3(0.70711, -0.70711, 0.0);
    float at = dot(aq, ad), ar = length(aq - ad * at);
    float arm = step(0.012, at) * (1.0 - smoothstep(0.05, 0.066, ar));
    vec3 shoulderQ = vec3(ax, p.y, p.z) - vec3(0.148, 1.416, -0.008);
    // off the shoulders: one level line across the chest, the back and both upper arms; sleeves to below the elbow
    float neckLine = 1.356;
    float dressM = (1.0 - aastep(neckLine, p.y)) * mix(aastep(1.09, p.y), 1.0 - aastep(0.39, at), arm);
    float nap = vnoise(vec2(p.x * 520.0 + p.z * 310.0, p.y * 190.0));
    vec3 velvet = C_BLACK * (0.9 + 0.1 * nap);
    velvet *= mix(0.9, 1.05, smoothstep(1.1, 1.34, p.y));                 // the light falls on the chest
    float seamX = 0.05 + (1.32 - p.y) * 0.035;                             // two seams down the bodice, shaping it to the waist
    float seam = (1.0 - aastep(0.0011, abs(ax - seamX))) * band(1.09, 1.33, p.y) * (1.0 - arm);
    velvet *= 1.0 - seam * 0.22;
    float gather = arm * smoothstep(0.3, 0.39, at) * (0.5 + 0.5 * cos(atan(aq.z, dot(aq, vec3(0.70711, 0.70711, 0.0))) * 9.0));   // the sleeve gathered into its cuff
    velvet *= 1.0 - gather * 0.16;
    s.base = mix(s.base, velvet, dressM); s.skin = 1.0 - dressM;
    s.spec = mix(s.spec, 0.05, dressM); s.gloss = mix(s.gloss, 14.0, dressM); s.rim = mix(1.0, 1.5, dressM); gSoftSpec = dressM;
    gH = ((nap - 0.5) * 0.00003 - seam * 0.00012) * dressM;
    // a black velvet choker
    float choker = band(1.468, 1.484, p.y) * (1.0 - aastep(0.075, ax));
    s.base = mix(s.base, vec3(0.04, 0.034, 0.045), choker); s.skin *= 1.0 - choker; s.spec = mix(s.spec, 0.04, choker);
    // under the skirt: short bloomers in the fur's white; below them fishnet tights over the skin, down into the boots
    float lower = 1.0 - aastep(1.09, p.y);
    float bloomers = lower * aastep(0.80, p.y);
    s.base = mix(s.base, C_WHITE * 0.9, bloomers); s.skin *= 1.0 - bloomers;
    float leg = lower * (1.0 - aastep(0.80, p.y));
    float la = atan(p.x - sign(p.x) * 0.091, p.z + 0.008);
    float net = lattice(vec2(la / 6.28318 * 46.0, p.y * 98.0));
    float welt = band(0.786, 0.80, p.y);                                    // the band at the top of the stocking
    float thread = max(net, welt) * leg;
    // (white thread on fair skin has nothing to show against: the skin seen through the net is a tone warmer and deeper,
    // as it is under any stocking, and the thread keeps the skin's own soft shade so that it stays the lighter of the two
    // in shadow as well)
    s.base = mix(s.base, s.base * vec3(0.95, 0.8, 0.78), leg * 0.75);
    s.base = mix(s.base, C_WHITE, thread * 0.95);
    gH += thread * 0.00008;
    float boot = 1.0 - aastep(0.285, p.y);
    vec3 leather = vec3(0.045, 0.04, 0.05);
    s.base = mix(s.base, leather, boot); s.skin *= 1.0 - boot; s.spec = mix(s.spec, 0.4, boot); s.gloss = mix(s.gloss, 65.0, boot);
    gCoat = max(gCoat, boot * 0.3); gSoftSpec *= 1.0 - boot;
    float heel = (1.0 - aastep(-0.034, p.z)) * (1.0 - aastep(0.094, p.y));
    s.base = mix(s.base, leather * 0.55, heel);
    float sole = 1.0 - aastep(0.018, p.y); s.base = mix(s.base, leather * 0.5, sole);
    s.base = mix(s.base, s.base * vec3(1.0, 0.9, 0.91), s.skin * exp(-dot(shoulderQ, shoulderQ) / 0.0022) * 0.45);
    return s;
  }
  if (uOutfit > 3.5) {
    float front = smoothstep(-0.025, 0.025, p.z);
    vec3 aq = vec3(ax, p.y, p.z) - vec3(0.15, 1.408, -0.012);
    vec3 ad = vec3(0.70711, -0.70711, 0.0);
    float at = dot(aq, ad), ar = length(aq - ad * at);
    float arm = step(0.012, at) * (1.0 - smoothstep(0.05, 0.066, ar));
    vec3 shoulderQ = vec3(ax, p.y, p.z) - vec3(0.148, 1.416, -0.008);
    if (uOutfit < 4.5) {
      // ================= kimono, worn to the ankle (heroine_wafuku.js: the long skirt, sleeves and obi knot are their own meshes)
      float vx = max(0.0, (p.y - 1.335) * 0.3);                          // half-width of the collar's V at this height
      float neckLine = mix(1.49, 1.47, front);                          // the collar sits at the base of the neck
      float onNeck = aastep(neckLine, p.y) * (1.0 - aastep(0.07, ax));
      float vOpen = front * (1.0 - aastep(vx, ax)) * band(1.335, 1.62, p.y);
      float bare = arm * aastep(0.478, at);
      float bodyM = (1.0 - onNeck) * (1.0 - vOpen) * (1.0 - bare);
      float cuff = arm * band(0.452, 0.478, at);
      // the silk: plain — a crepe grain and a faint stripe in the weave, nothing printed on it
      float crepe = vnoise(p.xy * 900.0 + p.z * 300.0);
      float stA = p.x * 380.0 + p.z * 120.0, stripeW = (0.5 + 0.5 * cos(stA)) * (1.0 - smoothstep(0.5, 1.6, fwidth(stA)));
      vec3 silk = C_BLACK * (0.95 + crepe * 0.06 + stripeW * 0.05);
      silk *= mix(0.94, 1.06, smoothstep(1.2, 1.46, p.y));               // the light falls on the shoulders
      // the collars: white han-eri inside the V, the kimono's collar outside it; below the crossing the left panel's
      // edge runs on down to the obi (left over right)
      float hanEri = front * band(1.335, neckLine + 0.004, p.y) * band(vx, vx + 0.0095, ax);
      float eri = front * band(1.335, neckLine + 0.004, p.y) * band(vx + 0.0095, vx + 0.033, ax);
      float edgeX = -(1.335 - p.y) * 0.36;
      float eriLow = front * band(1.19, 1.335, p.y) * band(edgeX, edgeX + 0.026, p.x);
      float backEri = (1.0 - front) * band(neckLine - 0.03, neckLine + 0.004, p.y) * (1.0 - aastep(0.075, ax));
      eri = max(eri, max(eriLow, backEri));
      // a narrow obi, plain: the accent colour taken down toward the kimono's, a fine weave, and a pale cord across it
      float obi = band(1.118, 1.212, p.y);
      float obiPat = 0.5 + 0.5 * sin(p.x * 260.0) * sin(p.y * 420.0);
      vec3 obiC = mix(C_VIOLET * 0.5, C_BLACK * 0.6, 0.35) * (0.92 + 0.1 * obiPat);
      float cord = (1.0 - aastep(0.0042, abs(p.y - 1.163))) * obi;
      vec3 col = silk;
      col = mix(col, C_BLACK * 0.78, eri);                                   // the collar: the same silk, folded
      col = mix(col, C_WHITE * 0.96, hanEri);
      col = mix(col, mix(C_VIOLET * 0.5, C_WHITE * 0.85, 0.5), cuff);
      col = mix(col, obiC, obi);
      col = mix(col, mix(C_WHITE * 0.85, C_VIOLET, 0.3), cord);
      s.base = mix(C_SKIN, col, bodyM); s.skin = 1.0 - bodyM;
      s.spec = mix(0.03, 0.14 + obi * 0.18 + hanEri * 0.1, bodyM); s.gloss = mix(30.0, 46.0 + obi * 14.0, bodyM);
      gSoftSpec = bodyM * (1.0 - obi);                                    // (silk: a cut highlight on black reads as a stain)
      gH = ((crepe - 0.5) * 0.00002 + stripeW * 0.000008 + cord * 0.0002) * bodyM;
      gMetal = (obi * obiPat * 0.08) * bodyM;
      // under the kimono, the pale under-kimono (it shows where the front parts; a gap never shows skin); boots below
      float under = 1.0 - smoothstep(0.62, 0.8, p.y);                      // (from mid-thigh down — what a parted front can show; above it she is the silk's own black, so nothing pale ever shows through the skirt)
      vec3 juban = mix(C_VIOLET * 0.42, C_WHITE * 0.55, 0.22);              // a dusky under-kimono, so a parted front reads as cloth
      s.base = mix(s.base, juban, under); s.skin *= 1.0 - under; s.spec = mix(s.spec, 0.1, under);
      float boot = 1.0 - aastep(0.43 + 0.02 * front, p.y);
      vec3 leather = vec3(0.045, 0.038, 0.05);
      float u = ax - 0.09, zig = abs(fract(p.y * 27.5) - 0.5) * 2.0;
      float lacing = front * band(0.13, 0.41, p.y);
      float lace = lacing * (1.0 - aastep(0.0012, abs(abs(u) - abs(zig - 0.5) * 0.024)));
      float hooks = lacing * (1.0 - aastep(0.0026, length(vec2(abs(u) - 0.013, (fract(p.y * 27.5) - 0.5) / 27.5))));
      vec3 bootC = leather * (1.0 + 0.5 * lace) + vec3(0.35, 0.32, 0.4) * hooks;
      s.base = mix(s.base, bootC, boot); s.spec = mix(s.spec, 0.45, boot); s.gloss = mix(s.gloss, 70.0, boot); gSoftSpec *= 1.0 - boot;
      gCoat = max(gCoat, boot * 0.35); gMetal = max(gMetal, hooks * boot * 0.7);
      float sole = 1.0 - aastep(0.018, p.y); s.base = mix(s.base, leather * 0.5, sole);
      s.base = mix(s.base, s.base * vec3(1.0, 0.9, 0.91), s.skin * exp(-dot(shoulderQ, shoulderQ) / 0.0022) * 0.45);
      return s;
    }
    // ================= qipao (heroine_wafuku.js: the skirt panels are their own mesh)
    float edge = mix(0.4, 0.13 - 0.074 * smoothstep(1.40, 1.468, p.y), smoothstep(1.27, 1.33, p.y));   // cut-in armholes above the bust: the shoulders bare up to the collar
    float collarTop = 1.532 - 0.01 * (1.0 - front);
    float dressM = band(0.86, collarTop, p.y) * (1.0 - aastep(edge, ax)) * (1.0 - arm);
    float back = 1.0 - smoothstep(-0.035, -0.01, p.z);
    float dy = abs(p.y - 1.285) / 0.13, kw = 0.098 * max(0.0, 1.0 - dy * dy);   // the open back: a long rounded diamond, wide enough to show beside long hair
    float keyhole = back * (1.0 - aastep(kw, ax)) * band(1.155, 1.415, p.y);
    dressM *= 1.0 - keyhole;
    float weave = wfWeave(p);
    vec3 ground = C_BLACK * (1.0 + weave * 0.03);
    // embroidery: a crescent over her left breast with cloud scrolls trailing from it; another trail on the right hip
    vec2 mq = vec2(p.x - 0.082, p.y - 1.352);
    float emb = (1.0 - aastep(0.036, length(mq))) * aastep(0.029, length(mq - vec2(0.013, 0.009)));
    for (int i = 0; i < 4; i++) { float fi = float(i); emb = max(emb, wfScroll(p.xy - vec2(0.045 - fi * 0.04, 1.29 - fi * 0.03 - fi * fi * 0.006), 0.019 + 0.004 * mod(fi, 2.0))); }
    for (int i = 0; i < 3; i++) { float fi = float(i); emb = max(emb, wfScroll(p.xy - vec2(-0.095 + fi * 0.016, 1.03 - fi * 0.05), 0.021)); }
    emb *= front * dressM;
    // piping on every edge, the diagonal opening, and its frog buttons
    float pipe = band(collarTop - 0.006, collarTop, p.y) * (1.0 - aastep(0.06, ax));
    pipe = max(pipe, band(1.466, 1.472, p.y) * (1.0 - aastep(0.062, ax)) * front);
    pipe = max(pipe, band(edge - 0.005, edge, ax) * band(1.2, 1.47, p.y) * (1.0 - arm));
    pipe = max(pipe, back * (1.0 - aastep(0.004, abs(ax - kw))) * band(1.155, 1.415, p.y));
    float py = 1.452 - 0.092 * smoothstep(0.0, 0.13, -p.x) + 0.012 * sin(clamp(-p.x / 0.13, 0.0, 1.0) * 3.14159);
    pipe = max(pipe, (1.0 - aastep(0.0022, abs(p.y - py))) * step(p.x, 0.004) * step(-0.135, p.x) * front);
    float frog = 0.0;
    for (int i = 0; i < 3; i++) {
      float fx = -0.004 - float(i) * 0.05, fy = 1.452 - 0.092 * smoothstep(0.0, 0.13, -fx) + 0.012 * sin(clamp(-fx / 0.13, 0.0, 1.0) * 3.14159);
      vec2 fq = vec2(p.x - fx, p.y - fy);
      float knot = 1.0 - aastep(0.0045, length(fq));
      float loop = (1.0 - aastep(0.0016, abs(length(vec2(fq.x * 0.55, fq.y)) - 0.0062))) * aastep(0.002, abs(fq.x));
      frog = max(frog, max(knot, loop));
    }
    vec2 tq = vec2(p.x, p.y - 1.5);
    frog = max(frog, (1.0 - aastep(0.0042, length(tq))) + (1.0 - aastep(0.0015, abs(length(vec2(tq.x * 0.55, tq.y)) - 0.006))) * aastep(0.002, abs(tq.x)));
    frog *= front * dressM;
    vec3 col = mix(ground, mix(C_WHITE * 0.9, C_VIOLET * 0.8 + C_WHITE * 0.2, smoothstep(1.3, 1.2, p.y)), emb);
    col = mix(col, mix(C_VIOLET, C_WHITE, 0.25), pipe * dressM);
    col = mix(col, C_WHITE * 0.95, clamp(frog, 0.0, 1.0));
    s.base = mix(s.base, col, dressM); s.skin = 1.0 - dressM;
    s.spec = mix(0.03, 0.55 + emb * 0.2, dressM); s.gloss = mix(30.0, 72.0, dressM);
    gCoat = 0.28 * dressM; gReal = 0.18 * dressM; gRough = 0.32;
    gH = (weave * 0.00003 + emb * 0.00009 + frog * 0.00012) * dressM;
    gMetal = frog * 0.35;
    // bare legs; a pointed pump with an ankle strap
    float shoe = max(1.0 - aastep(0.07 + 0.03 * smoothstep(0.02, -0.03, p.z), p.y), band(0.098, 0.108, p.y));
    s.base = mix(s.base, C_BLACK * 0.55, shoe); s.skin *= 1.0 - shoe;
    s.spec = mix(s.spec, 0.6, shoe); s.gloss = mix(s.gloss, 80.0, shoe);
    s.base = mix(s.base, s.base * vec3(1.0, 0.9, 0.91), s.skin * exp(-dot(shoulderQ, shoulderQ) / 0.0022) * 0.45);
    return s;
  }
  if (uOutfit > 2.5) {
    // Civilian look: a matte ribbed high-neck top, bare shoulders and arms, dark tights and ankle boots.
    vec3 aq = vec3(ax, p.y, p.z) - vec3(0.15, 1.408, -0.012);
    vec3 ad = vec3(0.70711, -0.70711, 0.0);
    float at = dot(aq, ad), ar = length(aq - ad * at);
    float arm = step(0.015, at) * (1.0 - smoothstep(0.053, 0.066, ar));
    float edge = 0.147 - 0.086 * smoothstep(1.408, 1.472, p.y);
    edge = mix(0.4, edge, smoothstep(1.33, 1.375, p.y));      // (the armhole ends under the arm: below it the side is covered, however full her figure)
    // (a mock neck: the collar stops 2.7 cm short of the jaw, so that her neck shows above it)
    float top = band(1.098, 1.481, p.y) * (1.0 - aastep(edge, ax)) * (1.0 - arm);
    float ang = atan(p.x, p.z + 0.018);
    float ribPhase = ang * 73.0;
    float rib = cos(ribPhase) * (1.0 - smoothstep(0.4, 1.6, fwidth(ribPhase)));
    float knit = sin(p.y * 1350.0) * (1.0 - smoothstep(0.5, 1.8, fwidth(p.y * 1350.0)));
    vec3 cloth = C_WHITE * (0.93 + rib * 0.055 + knit * 0.009);
    float armSeam = band(edge - 0.004, edge, ax) * top;
    float collar = band(1.455, 1.481, p.y) * top;
    cloth *= 1.0 - armSeam * 0.12 - collar * 0.07;
    s.base = mix(s.base, cloth, top); s.skin = 1.0 - top; s.spec = mix(0.025, 0.0, top); s.gloss = 24.0;      // (wool takes no highlight)
    float lower = 1.0 - aastep(1.098, p.y);
    s.base = mix(s.base, mix(C_BLACK, C_SKIN, 0.055), lower); s.skin *= 1.0 - lower;
    float boot = 1.0 - aastep(0.255, p.y);
    s.base = mix(s.base, C_BLACK * 0.78, boot); s.spec = mix(s.spec, 0.28, boot); s.gloss = mix(s.gloss, 65.0, boot);
    float heel = (1.0 - aastep(-0.034, p.z)) * (1.0 - aastep(0.094, p.y));
    s.base = mix(s.base, C_BLACK * 0.5, heel);
    float hem = band(0.248, 0.255, p.y); s.base = mix(s.base, C_BLACK * 1.35, hem);
    vec3 shoulder = vec3(ax, p.y, p.z) - vec3(0.148, 1.416, -0.008);
    s.base = mix(s.base, s.base * vec3(1.0, 0.9, 0.91), s.skin * exp(-dot(shoulder, shoulder) / 0.0022) * 0.45);
    s.shadow -= 1.2 * smoothstep(-0.0012, 0.0012, p.y - (1.51 + 4.5 * ax * ax)) * step(-0.012, p.z);
    return s;
  }
  // A concise material hierarchy: wool/twill, a small leather area and brushed
  // fastenings. Large readable panels replace the former glowing armour tracery.
  float suit = step(1.5, uOutfit), dress = step(0.5, uOutfit) * (1.0 - suit);
  float moon = 1.0 - max(suit, dress), front = smoothstep(-0.025, 0.025, p.z);
  vec3 metal = mix(C_GOLD, C_WHITE, 0.68);
  vec3 q = vec3(ax, p.y, p.z) - vec3(0.15, 1.408, -0.012);
  vec3 ad = vec3(0.70711, -0.70711, 0.0);
  float armT = dot(q, ad), armR = length(q - ad * armT);
  if (armT > 0.02 && armR < 0.071) {
    float sleeve = max(suit, moon * step(0.0, p.x));
    float glove = aastep(0.315, armT);
    float cloth = max(sleeve, glove);
    s.base = mix(C_SKIN, C_BLACK, cloth); s.skin = 1.0 - cloth;
    float lightSleeve = sleeve * (1.0 - aastep(0.46, armT));
    s.base = mix(s.base, C_WHITE * 0.92, lightSleeve);
    float cuff = band(0.454, 0.483, armT) * sleeve;
    s.base = mix(s.base, C_BLACK * 0.72, cuff);
    float pip = band(0.459, 0.461, armT) * sleeve;
    s.base = mix(s.base, metal, pip); gMetal = pip * 0.65;
    s.spec = mix(0.025, 0.09, cloth); s.gloss = 42.0;
  } else if (p.y < 1.08) {
    float boot = 1.0 - aastep(mix(0.53, 0.245, suit), p.y);
    s.base = mix(C_BLACK * 1.08, C_BLACK * 0.66, boot); s.skin = 0.0;
    s.spec = mix(0.045, 0.25, boot); s.gloss = mix(25.0, 68.0, boot);
    float seam = (1.0 - aastep(0.0014, abs(ax - 0.09))) * front * suit * (1.0 - boot);
    s.base = mix(s.base, C_BLACK * 1.45, seam * 0.5);
    float rim = band(mix(0.521, 0.238, suit), mix(0.53, 0.245, suit), p.y);
    s.base = mix(s.base, C_BLACK * 1.3, rim);
    float zip = band(0.025, 0.027, ax - 0.09) * band(0.12, 0.23, p.y) * step(0.0, p.z);
    s.base = mix(s.base, metal, zip * 0.45); gMetal = zip * 0.35;
    float sole = 1.0 - aastep(0.017, p.y); s.base = mix(s.base, C_BLACK * 0.42, sole);
  } else {
    float neckY = mix(1.405 - 0.25 * ax, 1.484, suit);
    neckY = mix(neckY, 1.46 - 0.065 * step(p.x, -0.045), moon);
    float covered = (1.0 - aastep(neckY, p.y)) * (1.0 - aastep(0.18, ax));
    s.base = mix(s.base, C_BLACK, covered); s.skin *= 1.0 - covered;
    s.spec = mix(0.025, 0.06, covered); s.gloss = 32.0;
    // Moon: an ivory crossover front. Dress: one narrow satin diagonal.
    float cross = aastep(-0.018, p.x + (p.y - 1.25) * 0.55) * band(1.113, 1.45, p.y) * front * covered * moon;
    s.base = mix(s.base, C_WHITE * 0.95, cross);
    float crossing = band(-0.022, -0.018, p.x + (p.y - 1.25) * 0.55) * band(1.12, 1.44, p.y) * front * moon;
    s.base = mix(s.base, C_VIOLET * 0.55 + C_BLACK * 0.45, crossing);
    float sash = band(1.245, 1.264, p.y - 0.7 * p.x) * front * covered * dress;
    s.base = mix(s.base, C_WHITE * 0.8 + C_VIOLET * 0.1, sash); s.spec += sash * 0.12;
    float dart = band(0.060, 0.0615, ax) * band(1.12, 1.255, p.y) * front * covered;
    s.base *= 1.0 - dart * 0.22;
    float weave = sin(p.y * 2100.0) * sin(p.x * 1650.0);
    weave *= 1.0 - smoothstep(0.45, 1.5, fwidth(p.y * 2100.0));
    s.base *= 1.0 + weave * covered * 0.012;
    float belt = band(1.083, 1.111, p.y);
    s.base = mix(s.base, C_BLACK * 0.60, belt); s.skin *= 1.0 - belt;
    float edge = band(1.085, 1.087, p.y) + band(1.108, 1.110, p.y);
    s.base = mix(s.base, C_BLACK * 1.45, min(1.0, edge));
    float badge = (1.0 - aastep(0.004, abs(p.x + 0.087))) * band(1.342, 1.365, p.y) * front * covered;
    s.base = mix(s.base, metal, badge); gMetal = badge * 0.8;
    s.emis = E_GLOW * badge * 0.035;
    vec3 shoulder = vec3(ax, p.y, p.z) - vec3(0.148, 1.416, -0.008);
    s.base = mix(s.base, s.base * vec3(1.0, 0.9, 0.91), s.skin * exp(-dot(shoulder, shoulder) / 0.0022) * 0.4);
    s.shadow -= 1.25 * smoothstep(-0.0012, 0.0012, p.y - (1.51 + 4.5 * ax * ax)) * step(-0.012, p.z);
  }
  return s;
}

`;

export function buildHeroineBodySDF(rig, outfit = 'moon') {
  const plain = outfit === true || outfit === 'knit';
  const I = rig.index;
  const s = new SDF();
  s.slack = 0.014;
  const both = (fn) => { fn(1, 'L'); fn(-1, 'R'); };
  // ---- torso ----
  s.ellipsoid([0, 0.962, -0.004], [0.164, 0.112, 0.11], { bone: I.hips, k: 0 });
  both((m, sd) => s.ellipsoid([m * 0.072, 0.93, -0.064], [0.092, 0.1, 0.088], { bone: I['glute' + sd] !== undefined ? I['glute' + sd] : I.hips, k: 0.045 }));
  s.ellipsoid([0, 1.035, 0.008], [0.127, 0.095, 0.088], { bone: I.hips, k: 0.05 });
  s.ellipsoid([0, 1.135, 0.0], [0.101, 0.105, 0.076], { bone: I.spine, k: 0.05 });
  s.ellipsoid([0, 1.285, -0.008], [0.129, 0.13, 0.092], { bone: I.chest, k: 0.055 });
  s.rcone([-0.08, 1.393, -0.016], [0.08, 1.393, -0.016], 0.041, 0.041, { bone: I.chest, k: 0.04 });
  both((m) => s.rcone([0, 1.462, -0.026], [m * 0.1, 1.412, -0.018], 0.03, 0.03, { bone: I.chest, k: 0.03 }));
  // bust
  both((m, sd) => {
    s.ellipsoid([m * 0.065, 1.298, 0.058], [0.069, 0.072, 0.062], { bone: I['bust' + sd], k: 0.04, rot: [0.2, m * 0.2, 0] });
    s.ellipsoid([m * 0.068, 1.28, 0.076], [0.056, 0.052, 0.049], { bone: I['bust' + sd], k: 0.034 });
  });
  // neck
  s.rcone([0, 1.43, -0.02], [0, 1.565, 0.0], 0.043, 0.035, { bone: I.neck, k: 0.028 });
  // ---- arms (A pose 45deg) ----
  both((m, sd) => {
    const S = [m * SH[0], SH[1], SH[2]];
    const dir = [m * S2, -S2, 0];
    const at = (t, o = [0, 0, 0]) => [S[0] + dir[0] * t + o[0], S[1] + dir[1] * t + o[1], S[2] + o[2]];
    s.sphere(at(0.004), 0.043, { bone: I['uarm' + sd], k: 0.035 });
    s.rcone(at(0.02), at(0.26), 0.0395, 0.0305, { bone: I['uarm' + sd], k: 0.03 });
    s.rcone(at(0.26), at(0.345), 0.0315, 0.034, { bone: I['farm' + sd], k: 0.022 });
    s.rcone(at(0.345), at(0.492), 0.034, 0.0225, { bone: I['farm' + sd], k: 0.02 });
    // (hands are separate, finer meshes: see hands.js)
  });
  // ---- legs ----
  both((m, sd) => {
    const K = [m * 0.09, 0.515, 0.006], A = [m * 0.092, 0.115, -0.018];
    s.rcone([m * 0.092, 0.885, -0.008], K, 0.093, 0.0515, { bone: I['thigh' + sd], k: 0.04 });
    s.ellipsoid([m * 0.096, 0.8, -0.014], [0.08, 0.15, 0.09], { bone: I['thigh' + sd], k: 0.03 });
    s.sphere([m * 0.09, 0.517, 0.013], 0.0495, { bone: I['shin' + sd], k: 0.022 });
    s.rcone(K, A, 0.0465, 0.0295, { bone: I['shin' + sd], k: 0.02 });
    s.ellipsoid([m * 0.09, 0.392, -0.025], [0.0435, 0.1, 0.0465], { bone: I['shin' + sd], k: 0.03 });
    s.rcone(A, [m * 0.092, 0.036, 0.074], 0.0325, 0.029, { bone: I['foot' + sd], k: 0.02 });
    s.ellipsoid([m * 0.092, 0.025, 0.112], [0.034, 0.023, 0.054], { bone: I['foot' + sd], k: 0.02 });
    s.rcone([m * 0.092, 0.1, -0.046], [m * 0.092, 0.012, -0.06], 0.024, 0.0095, { bone: I['foot' + sd], k: 0.014 });
  });
  s.post = plain ? ((x, y, z, d) => {
    if (Math.abs(d) > 0.025) return d;
    const ax = Math.abs(x), edge = 0.147 - 0.086 * smoothstep(1.408, 1.472, y);
    const top = sband(1.098, 1.508, y, 0.003) * (1 - smoothstep(edge - 0.003, edge + 0.003, ax));
    const boot = 1 - smoothstep(0.249, 0.255, y);
    return d - top * 0.003 - boot * 0.0022;
  }) : ((x, y, z, d) => outfitOffset(x, y, z, d, outfit));
  return s;
}

export function skinWeightsFromSDF(sdf, mesh, nBones, R = 0.05) {
  const nv = mesh.count;
  const idx = new Uint16Array(nv * 4), wts = new Float32Array(nv * 4);
  const d = new Float32Array(nBones);
  const order = new Int32Array(4), ow = new Float32Array(4);
  for (let v = 0; v < nv; v++) {
    sdf.boneDists(mesh.positions[v * 3], mesh.positions[v * 3 + 1], mesh.positions[v * 3 + 2], d);
    let dmin = 1e9;
    for (let b = 0; b < nBones; b++) if (d[b] < dmin) dmin = d[b];
    order.fill(0); ow.fill(0);
    for (let b = 0; b < nBones; b++) {
      let t = 1 - (d[b] - dmin) / R;
      if (t <= 0) continue;
      t = t * t * (3 - 2 * t);
      // insert into top-4
      let j = 3;
      if (t <= ow[3]) continue;
      while (j > 0 && ow[j - 1] < t) { ow[j] = ow[j - 1]; order[j] = order[j - 1]; j--; }
      ow[j] = t; order[j] = b;
    }
    const sum = ow[0] + ow[1] + ow[2] + ow[3] || 1;
    for (let j = 0; j < 4; j++) { idx[v * 4 + j] = order[j]; wts[v * 4 + j] = ow[j] / sum; }
  }
  return { idx, wts };
}

// sculpted once per resolution and shared by every instance: 5 mm cells for the heroine up close, 8.5 mm (a third of the
// triangles) for the bosses and for the lighter quality presets
const bodyCache = new Map();
export function heroineBodyGeometry(rig, h = 0.005, outfit = 'moon') {
  const key = `${h}-${outfit}`;
  if (bodyCache.has(key)) return bodyCache.get(key);
  const sdf = buildHeroineBodySDF(rig, outfit);
  const t0 = performance.now();
  const mesh = meshSDF(sdf, [-0.62, -0.012, -0.21], [0.62, 1.6, 0.2], h);
  const t1 = performance.now();
  const sw = skinWeightsFromSDF(sdf, mesh, rig.bones.length, 0.05);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(sw.idx, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw.wts, 4));
  geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  console.log(`[heroine body] verts=${mesh.count} tris=${mesh.indices.length / 3} mesh=${(t1 - t0) | 0}ms weights=${(performance.now() - t1) | 0}ms`);
  bodyCache.set(key, geo);
  return geo;
}
const v3 = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
export function buildHeroineBody(rig, pal, outfit = 'moon', lite = false) {
  const src = heroineBodyGeometry(rig, lite ? 0.0085 : 0.005, outfit);
  const geo = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) geo.setAttribute(k, k === 'position' || k === 'normal' ? src.attributes[k].clone() : src.attributes[k]);
  geo.setIndex(src.index);
  const set = makeToonSet(BODY_SURF_GLSL, { skinning: true, uniforms: { C_SKIN: v3(pal.skin), C_BLACK: v3(pal.suit), C_WHITE: v3(pal.white), C_GOLD: v3(pal.gold), C_VIOLET: v3(pal.accent), E_GLOW: v3(pal.glow), uOutfit: { value: outfit === 'santa' ? 6 : outfit === 'qipao' ? 5 : outfit === 'kimono' ? 4 : outfit === 'knit' ? 3 : outfit === 'suit' ? 2 : outfit === 'dress' ? 1 : 0 } } });
  const mats = applyToonSet(geo, set);
  const sm = new THREE.SkinnedMesh(geo, mats);
  sm.frustumCulled = false;
  sm.bind(rig.skeleton, new THREE.Matrix4());
  return { mesh: sm, set };
}

// Base sculpts remain cached and immutable. A wearer owns the position/normal
// buffers that are edited by the customiser; another wearer can use a completely
// different build without altering the first one.
export function prepareBodyMorph(mesh) {
  const g = mesh.geometry;
  return { mesh, positions: g.attributes.position.array.slice(), normals: g.attributes.normal.array.slice(), plateCenters: g.attributes.aPlate?.array.slice() };
}
const morphPoint = { x: 0, y: 0, z: 0 };
export function applyBodyMorph(target, shape) {
  const g = target.mesh.geometry, p = g.attributes.position, src = target.positions;
  if (!shape.legLift && shape.bust === 0.5 && shape.hip === 0.5 && shape.waist === 0.5) {
    p.array.set(src); g.attributes.normal.array.set(target.normals); g.attributes.normal.needsUpdate = true;
    // (the authored build: only the neck's shortening applies — rig.js; a vertical squeeze of an upright column, so the
    // authored normals stand)
    for (let i = 1; i < src.length; i += 3) if (src[i] > 1.45) p.array[i] = src[i] - neckDrop(src[i]);
  } else {
    for (let i = 0; i < src.length; i += 3) {
      deformBodyPoint(src[i], src[i + 1], src[i + 2], shape, morphPoint);
      p.array[i] = morphPoint.x; p.array[i + 1] = morphPoint.y; p.array[i + 2] = morphPoint.z;
    }
    g.computeVertexNormals();
  }
  if (target.plateCenters) {
    // Unclasp the armour around its fitted pivot, never a prior edit's pivot.
    const plate = g.attributes.aPlate, base = target.plateCenters;
    for (let i = 0; i < base.length; i += 4) {
      deformBodyPoint(base[i], base[i + 1], base[i + 2], shape, morphPoint);
      plate.setXYZ(i / 4, morphPoint.x, morphPoint.y, morphPoint.z);
    }
    plate.needsUpdate = true;
  }
  p.needsUpdate = true;
  g.computeBoundingBox(); g.computeBoundingSphere();
}

// A closed, tailored skirt. The waist follows the pelvis and the hem blends into the thighs,
// so a step or combat lunge opens the silhouette without independent cloth passing through the legs.
export function buildCivilianSkirt(rig, pal) {
  const profile = [
    [1.125, 0.114, 0.087], [1.095, 0.122, 0.094], [1.04, 0.146, 0.111],
    [0.975, 0.181, 0.144], [0.90, 0.194, 0.149], [0.82, 0.208, 0.155], [0.72, 0.222, 0.164],
  ];
  const N = 72, pos = [], indices = [], si = [], sw = [];
  for (let r = 0; r < profile.length; r++) {
    const [y, rx, rz] = profile[r], lower = Math.max(0, Math.min(1, (1.04 - y) / 0.32));
    for (let j = 0; j <= N; j++) {
      const a = j / N * Math.PI * 2, pleat = 1 + 0.012 * lower * Math.cos(a * 12);
      const x = Math.sin(a) * rx * pleat, z = Math.cos(a) * rz * pleat - 0.005;
      pos.push(x, y, z);
      const thigh = 0.48 * lower * lower, left = Math.max(0, Math.min(1, 0.5 + x / 0.15));
      si.push(rig.index.hips, rig.index.thighL, rig.index.thighR, 0);
      sw.push(1 - thigh, thigh * left, thigh * (1 - left), 0);
      if (r < profile.length - 1 && j < N) { const k = r * (N + 1) + j; indices.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  geo.setIndex(indices); geo.computeVertexNormals();
  const set = makeToonSet(/* glsl */`
uniform vec3 C_BLACK, C_GOLD;
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.045; s.gloss = 24.0; s.emis = vec3(0.0); s.rim = 0.8; s.shadow = 0.0;
  float a = atan(p.x, p.z + 0.005);
  float fold = 0.5 + 0.5 * cos(a * 12.0);
  s.base = C_BLACK * (0.92 + 0.12 * fold * smoothstep(1.08, 0.76, p.y));
  float waist = smoothstep(1.092, 1.096, p.y); s.base *= 1.0 - waist * 0.18;
  float hem = 1.0 - smoothstep(0.723, 0.728, p.y); s.base *= 1.0 - hem * 0.2;
  float seam = (1.0 - smoothstep(0.0012, 0.0024, abs(p.x))) * step(p.z, 0.0);
  s.base *= 1.0 - seam * 0.25;
  return s;
}`, { skinning: true, uniforms: { C_BLACK: v3(pal.suit), C_GOLD: v3(pal.gold) } });
  set.uniforms.uOutlineW.value = 0.0008;
  const mesh = new THREE.SkinnedMesh(geo, applyToonSet(geo, set));
  mesh.frustumCulled = false; mesh.bind(rig.skeleton, new THREE.Matrix4());
  return { mesh, set, geometry: geo };
}

const TAILORED_SURF = /* glsl */`
uniform vec3 C_BLACK, C_WHITE, C_ACCENT, C_METAL;
uniform float uGarment, uStyle;
float edge(float a, float b, float v){ float w = max(fwidth(v), 0.00025); return smoothstep(a-w,a+w,v) * (1.0-smoothstep(b-w,b+w,v)); }
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin=0.0; s.spec=0.055; s.gloss=30.0; s.emis=vec3(0.0); s.rim=0.85; s.shadow=0.0;
  float u=vData.x, a=vData.w, front=smoothstep(-0.025,0.025,p.z);
  if(uGarment<0.5){
    // A continuous pleated skirt, with a narrow facing and a restrained lining.
    float fold=0.5+0.5*cos(a*16.0);
    s.base=C_BLACK*(0.87+0.18*fold*smoothstep(0.08,0.7,u));
    float banding=1.0-smoothstep(0.02,0.075,u);
    s.base=mix(s.base,C_BLACK*0.58,banding);
    float hem=smoothstep(0.974,0.99,u);
    s.base=mix(s.base,C_BLACK*0.48,hem);
    float inset=edge(1.02,1.17,abs(a-3.14159))*smoothstep(0.22,0.8,u);
    s.base=mix(s.base,C_ACCENT*0.36+C_BLACK*0.64,inset);
    float stitch=edge(0.955,0.959,u)*step(0.48,fract(a*42.0));
    s.base=mix(s.base,C_WHITE,stitch*0.26);
    if(!gl_FrontFacing) s.base=mix(C_BLACK,C_ACCENT,0.22);
  }else{
    float tech=step(2.5,uStyle), moon=1.0-step(0.5,uStyle);
    s.base=mix(C_WHITE*0.92,C_BLACK*1.12,tech);
    float lapel=front*(1.0-smoothstep(0.035,0.07,abs(p.x)))*smoothstep(1.24,1.35,p.y);
    float shoulder=step(0.0,p.x)*smoothstep(1.35,1.41,p.y)*(1.0-tech*0.12);
    s.base=mix(s.base,C_WHITE*0.91,shoulder*tech);
    s.base=mix(s.base,C_BLACK*0.66,lapel*(1.0-tech));
    float rib=mix(1.0-smoothstep(0.035,0.10,u),smoothstep(0.86,0.97,u),step(1.5,uGarment));
    float ribbing=0.9+0.10*cos(a*70.0);
    s.base=mix(s.base,C_BLACK*ribbing,rib*tech);
    float piping=edge(0.01,0.023,u)*(1.0-tech)*0.6;
    s.base=mix(s.base,C_BLACK,piping);
    float side=edge(1.37,1.43,a)*smoothstep(0.12,0.3,u)*(1.0-smoothstep(0.78,0.9,u));
    s.base=mix(s.base,C_ACCENT,side*0.55);
    float seam=edge(0.16,0.164,u)*(1.0-tech);
    s.base*=1.0-seam*0.17;
    float twill=sin((p.x+p.y*1.3)*2400.0)*(1.0-smoothstep(0.6,1.7,fwidth((p.x+p.y*1.3)*2400.0)));
    s.base*=1.0+twill*0.014;
    if(!gl_FrontFacing) s.base=mix(C_BLACK,C_ACCENT,0.16);
  }
  return s;
}`;

// Physical garment shells create the silhouette. They use the same skeleton and
// body deformation as the skin, rather than relying on painted-on armour panels.
export function buildFashionLayers(rig, pal, outfit) {
  const layers = [], style = outfit === 'luna' ? 3 : outfit === 'suit' ? 2 : outfit === 'dress' ? 1 : 0;
  const uniforms = garment => ({ C_BLACK: v3(pal.suit), C_WHITE: v3(pal.white), C_ACCENT: v3(pal.accent),
    C_METAL: v3(pal.gold), uGarment: { value: garment }, uStyle: { value: style } });
  const make = (name, positions, data, indices, skinIndices, skinWeights, garment) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('aData', new THREE.Float32BufferAttribute(data, 4));
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    const set = makeToonSet(TAILORED_SURF, { skinning: true, aData: true, doubleSide: true, uniforms: uniforms(garment) });
    set.uniforms.uOutlineW.value = 0.00075;
    const mesh = new THREE.SkinnedMesh(geometry, applyToonSet(geometry, set));
    mesh.name = name; mesh.frustumCulled = false; mesh.bind(rig.skeleton, new THREE.Matrix4());
    const item = { name, mesh, set, geometry }; layers.push(item); return item;
  };
  const stitch = (idx, r, j, n, reverse=false) => { const k=r*(n+1)+j;
    if(reverse)idx.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);
    else idx.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2);
  };
  if (outfit === 'moon' || outfit === 'dress') {
    const dress = outfit === 'dress';
    const profile = [[1.121,.119,.09],[1.105,.122,.095],[1.05,.146,.11],[.98,.182,.143],
      [.90,.201,.153],[.80,.219,.160],[.70,.236,.169],[dress?.565:.695,dress?.265:.238,dress?.182:.169]];
    const pos=[],data=[],idx=[],si=[],sw=[],N=96;
    for(let r=0;r<profile.length;r++){
      const [y,rx,rz]=profile[r], u=r/(profile.length-1), lower=smoothstep(1.045,.70,y);
      for(let j=0;j<=N;j++){
        const a=j/N*Math.PI*2, pleat=1+0.032*lower*Math.cos(a*16);
        const x=Math.sin(a)*rx*pleat, z=Math.cos(a)*rz*pleat-.006;
        const hem=lower*lower*(dress?.035*Math.cos(a):.033*Math.sin(a));
        pos.push(x,y+hem,z); data.push(u,0,1,a);
        const thigh=.48*lower*lower,left=Math.max(0,Math.min(1,.5+x/.15));
        si.push(rig.index.hips,rig.index.thighL,rig.index.thighR,0);
        sw.push(1-thigh,thigh*left,thigh*(1-left),0);
        if(r<profile.length-1&&j<N)stitch(idx,r,j,N);
      }
    }
    make(dress?'pleated-dress':'asymmetric-wrap-skirt',pos,data,idx,si,sw,0);
  }
  if (outfit === 'suit' || outfit === 'luna') {
    const tech=outfit==='luna',N=64;
    const profile=tech?[[1.202,.145,.132,.108],[1.226,.148,.136,.112],[1.29,.16,.158,.122],
      [1.36,.165,.135,.123],[1.416,.155,.084,.08],[1.454,.067,.054,.052]]:
      [[1.108,.13,.100,.092],[1.16,.128,.108,.094],[1.23,.151,.158,.11],
      [1.30,.162,.175,.119],[1.37,.160,.145,.117],[1.42,.150,.087,.078],[1.463,.064,.053,.051]];
    const pos=[],data=[],idx=[],si=[],sw=[];
    for(let r=0;r<profile.length;r++){
      const [y,rx,rf,rb]=profile[r],u=r/(profile.length-1),gap=tech?.36:.29;
      for(let j=0;j<=N;j++){
        const a=gap+j/N*(Math.PI*2-2*gap),co=Math.cos(a),x=Math.sin(a)*rx;
        // A jacket has ease across the whole bust, not only at the centre of an
        // ellipse. This rounded front keeps the side panels above the underlayer.
        const face=Math.pow(Math.max(0,1-Math.pow(Math.abs(x)/rx,2.7)),1/2.7);
        const z=(co>0?rf*face:co*rb)-.009;
        pos.push(x,y,z);data.push(u,0,1,a);
        const chest=smoothstep(1.17,1.31,y),hips=1-smoothstep(1.09,1.17,y);
        const soft=.17*chest*smoothstep(0.015,.10,z)*(1-smoothstep(1.35,1.40,y));
        const side=x>=0?'L':'R';
        si.push(rig.index.spine,rig.index.chest,rig.index.hips,rig.index['bust'+side]);
        sw.push((1-chest)*(1-hips)*(1-soft),chest*(1-soft),hips*(1-chest)*(1-soft),soft);
        if(r<profile.length-1&&j<N)stitch(idx,r,j,N,true);
      }
    }
    make(tech?'cropped-utility-jacket':'cropped-tailored-jacket',pos,data,idx,si,sw,1);
  }
  // Sleeve shells, with weights blended across the elbow; they have a visible
  // cuff and enough ease to keep the clothed arm distinct from bare skin.
  if (outfit === 'suit' || outfit === 'luna' || outfit === 'moon') {
    const tech=outfit==='luna',short=tech,N=28;
    const profile=short?[[.006,.050],[.05,.055],[.12,.056],[.185,.052],[.218,.047],[.23,.044]]:
      [[.005,.047],[.06,.047],[.15,.044],[.23,.040],[.27,.037],[.34,.037],[.43,.030],[.468,.026]];
    for(const side of outfit==='moon'?[1]:[1,-1]){
      const suffix=side===1?'L':'R',shoulder=rig.baseBind[rig.index['uarm'+suffix]];
      const pos=[],data=[],idx=[],si=[],sw=[];
      for(let r=0;r<profile.length;r++){
        const [t,rad]=profile[r],u=r/(profile.length-1);
        for(let j=0;j<=N;j++){
          const a=j/N*Math.PI*2,co=Math.cos(a),sn=Math.sin(a);
          pos.push(shoulder.x+side*S2*t+side*S2*co*rad,shoulder.y-S2*t+S2*co*rad,shoulder.z+sn*rad);
          data.push(u,0,1,a);
          const lower=smoothstep(.22,.30,t);
          si.push(rig.index['uarm'+suffix],rig.index['farm'+suffix],0,0);sw.push(1-lower,lower,0,0);
          if(r<profile.length-1&&j<N)stitch(idx,r,j,N,side>0);
        }
      }
      make((tech?'utility':'tailored')+'-sleeve-'+suffix,pos,data,idx,si,sw,2);
    }
  }
  return layers;
}
