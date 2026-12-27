// Restored 月鋼 / 月衣 clothes from 545b1126. The original relief and materials
// are kept here; anatomy, skin weights, rig, and body controls use the current model.
import { meshSDF } from '../core/sdf.js';
import { buildHeroineBodySDF, skinWeightsFromSDF } from './heroine_body.js';
import { buildSuitBodySDF } from './suit_body.js';
import { buildFrameBodySDF } from './frame_sculpt.js';
import { makeToonSet, applyToonSet } from './toon.js';

const MOON = (() => {
const S2 = Math.SQRT1_2;
const SH = [0.15, 1.408, -0.012]; // shoulder joint

function smoothstep(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

// ---- outfit boundaries shared by geometry offsets (JS) and colours (GLSL) ----
function bootTop(ax) { return 0.672 + (ax - 0.02) * 0.46; }   // top of the stockings
function bootLine(z) { return 0.598 + 0.032 * smoothstep(-0.03, 0.045, z); }   // top of the boots (over the knee in front)
function legCut(ax, z) {
  const f = 0.838 + Math.max(0, ax - 0.018) * 1.1;
  const b = 0.842 + Math.max(0, ax - 0.018) * 0.56;
  return b + (f - b) * smoothstep(-0.05, 0.03, z);
}
function kneeShape(ax, y) {
  const kx = Math.abs(ax - 0.09) / 0.037, ky = (y - 0.535) / 0.062;
  return Math.pow(kx, 1.8) + (ky > 0 ? ky * ky : Math.pow(-ky / 1.45, 1.35));
}
function sband(a, b, v, w = 0.004) { return smoothstep(a - w, a + w, v) * (1 - smoothstep(b - w, b + w, v)); }
function outfitOffset(x, y, z, d) {
  if (d > 0.03 || d < -0.03) return d;
  const ax = Math.abs(x);
  let off = 0;
  if (y < Math.min(0.875, legCut(ax, z))) {
    // legs
    const bt = bootTop(ax), bl = bootLine(z);
    const hi = 1 - smoothstep(bt - 0.004, bt + 0.004, y);
    const boot = 1 - smoothstep(bl - 0.004, bl + 0.004, y);
    off = 0.0005 * hi + 0.0028 * boot;                       // stockings are thin, boots have body
    off += 0.0014 * sband(bl - 0.011, bl, y, 0.003);          // boot lip
    // the stocking band squeezes the thigh a little and the skin swells softly above it
    off += -0.0015 * sband(bt - 0.021, bt - 0.001, y, 0.004) + 0.0026 * sband(bt + 0.002, bt + 0.03, y, 0.009);
    // knee guard
    const kd = kneeShape(ax, y);
    if (z > -0.01 && kd < 1.4) off += 0.0062 * (1 - smoothstep(0.8, 1.12, kd)) * smoothstep(-0.01, 0.012, z);
    off += 0.0022 * sband(0.13, 0.165, y, 0.003);
    off += 0.0012 * (1 - smoothstep(0.01, 0.018, y));
    if (x > 0) off += 0.0034 * sband(0.772, 0.792, y, 0.003) * (1 - hi);
  } else {
    const qx = ax - SH[0], qy = y - SH[1], qz = z - SH[2];
    const armT = (qx - qy) * S2;
    const px = qx - S2 * armT, py = qy + S2 * armT;
    const armR = Math.sqrt(px * px + py * py + qz * qz);
    const isArm = armT > 0.02 && armR < 0.062;
    if (isArm) {
      off = 0.002 * smoothstep(0.126, 0.134, armT);
      off += 0.0022 * sband(0.13, 0.15, armT, 0.003);
      const side = (px + py) * S2 / (armR + 1e-5);
      off += 0.0048 * sband(0.3, 0.47, armT) * smoothstep(0.1, 0.3, side);
      off += 0.003 * sband(0.475, 0.497, armT, 0.003);
    } else if (ax < 0.156) {
      // torso
      off = 0.0016 * smoothstep(-0.004, 0.004, y - legCut(ax, z)) * (1 - smoothstep(1.39, 1.41, y));
      off += 0.005 * sband(1.082, 1.178, y);
      off += 0.004 * sband(1.468, 1.503, y, 0.003);
    }
  }
  return d - off;
}

const BODY_SURF_GLSL = /* glsl */`
uniform vec3 C_SKIN, C_BLACK, C_WHITE, C_GOLD, C_VIOLET, E_GLOW;
uniform float uOutfit;   // 0 leotard, 1 dress (same body, fuller skirt), 2 bodysuit (legs, arms and back covered)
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
Surf surface(vec3 p, vec3 N){
  Surf s; s.base = C_SKIN; s.skin = 1.0; s.spec = 0.05; s.gloss = 30.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;   // bare skin keeps a small painted sheen (tightened below)
  float ax = abs(p.x);
  if (uOutfit > 2.5) {
    // Civilian look: a matte ribbed high-neck top, bare shoulders and arms, dark tights and ankle boots.
    vec3 aq = vec3(ax, p.y, p.z) - vec3(0.15, 1.408, -0.012);
    vec3 ad = vec3(0.70711, -0.70711, 0.0);
    float at = dot(aq, ad), ar = length(aq - ad * at);
    float arm = step(0.015, at) * (1.0 - smoothstep(0.053, 0.066, ar));
    float edge = 0.147 - 0.086 * smoothstep(1.408, 1.472, p.y);
    float top = band(1.098, 1.508, p.y) * (1.0 - aastep(edge, ax)) * (1.0 - arm);
    float ang = atan(p.x, p.z + 0.018);
    float ribPhase = ang * 73.0;
    float rib = cos(ribPhase) * (1.0 - smoothstep(0.4, 1.6, fwidth(ribPhase)));
    float knit = sin(p.y * 1350.0) * (1.0 - smoothstep(0.5, 1.8, fwidth(p.y * 1350.0)));
    vec3 cloth = C_WHITE * (0.93 + rib * 0.055 + knit * 0.009);
    float armSeam = band(edge - 0.004, edge, ax) * top;
    float collar = band(1.475, 1.508, p.y) * top;
    cloth *= 1.0 - armSeam * 0.12 - collar * 0.07;
    s.base = mix(s.base, cloth, top); s.skin = 1.0 - top; s.spec = mix(0.025, 0.035, top); s.gloss = 24.0;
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
  float pulse = 0.82 + 0.18 * sin(uTime * 2.2 + p.y * 9.0);
  float suitK = step(1.5, uOutfit);
  if (p.y < min(0.875, legCut(ax, p.z))) {
    // ---------------- legs ----------------
    float bt = bootTop(ax), bl = bootLine(p.z);
    float hi = max(1.0 - aastep(bt, p.y), suitK);
    float boot = 1.0 - aastep(bl, p.y);
    float stock = hi * (1.0 - boot);
    // skin warms where it meets the stocking band
    s.base = mix(s.base, s.base * vec3(1.0, 0.89, 0.9), (1.0 - smoothstep(bt, bt + 0.04, p.y)) * 0.55);
    s.base = mix(s.base, C_BLACK, hi); s.skin *= 1.0 - hi; s.spec = mix(s.spec, 0.55, boot); s.gloss = mix(s.gloss, 90.0, boot);
    // sheer stockings between the boots and the band (a darker seam runs up the back)
    float seamB = (1.0 - aastep(0.0026, abs(ax - 0.0915))) * step(p.z, -0.02);
    gSheer = stock * 0.74 * (1.0 - seamB * 0.85) * (1.0 - suitK); gSheerSkin = C_SKIN;
    float lip = band(bl - 0.0042, bl, p.y);
    s.base = mix(s.base, C_GOLD, lip); s.spec = mix(s.spec, 0.9, lip); gSheer *= 1.0 - lip;
    // cuff: white band with gold piping
    float cuff = band(bt - 0.02, bt, p.y);
    s.base = mix(s.base, C_WHITE, cuff);
    float pip = band(bt - 0.0235, bt - 0.02, p.y);
    s.base = mix(s.base, C_GOLD, pip); s.spec = mix(s.spec, 0.9, pip);
    gSheer *= 1.0 - max(cuff, pip);
    // knee guard
    float kx = abs(ax - 0.09) / 0.037, ky = (p.y - 0.535) / 0.062;
    float kd = pow(kx, 1.8) + (ky > 0.0 ? ky * ky : pow(-ky / 1.45, 1.35));
    float knee = (1.0 - aastep(1.0, kd)) * step(0.0, p.z) * boot;
    s.base = mix(s.base, C_WHITE, knee); s.spec = mix(s.spec, 0.4, knee);
    float krim = band(0.72, 1.0, kd) * knee;
    s.base = mix(s.base, C_GOLD, krim); s.spec = mix(s.spec, 0.9, krim);
    float kg = (1.0 - aastep(0.012, length(vec2(ax - 0.09, (p.y - 0.548) * 0.6)))) * knee;
    s.base = mix(s.base, C_VIOLET, kg); s.emis += E_GLOW * kg * 0.8 * pulse;
    // side seam glow (outer side of boot)
    float seamA = atan(p.z - 0.0, ax - 0.09);
    float seam = (1.0 - aastep(0.05, abs(seamA))) * mix(boot, hi, suitK) * step(0.16, p.y) * (1.0 - aastep(mix(bl - 0.03, 0.84, suitK), p.y));
    s.emis += E_GLOW * seam * 0.7 * pulse; s.base = mix(s.base, C_VIOLET, seam);
    // tailoring on the boots: a stitched line under the lip, a seam up the back, a long painted highlight down the shin
    float ang = atan(p.z, ax - 0.09);
    float st1 = band(bl - 0.0115, bl - 0.0102, p.y) * dash(ang, 7.0) * boot;
    float st2 = (1.0 - aastep(0.0011, abs(ax - 0.0905))) * step(p.z, -0.02) * boot * dash(p.y, 105.0) * step(0.18, p.y) * (1.0 - aastep(bl - 0.02, p.y));
    s.base = mix(s.base, mix(C_BLACK, C_WHITE, 0.5), max(st1, st2) * 0.7);
    float hl = (1.0 - smoothstep(0.03, 0.075, abs(ang - 1.12))) * boot * smoothstep(0.2, 0.26, p.y) * (1.0 - smoothstep(bl - 0.12, bl - 0.04, p.y)) * (1.0 - knee);
    s.base += (C_WHITE * 0.16 + C_VIOLET * 0.08) * hl;
    // ankle cuff + sole + heel
    float ank = band(0.13, 0.165, p.y);
    s.base = mix(s.base, C_WHITE, ank);
    float ankp = band(0.165, 0.169, p.y) + band(0.126, 0.13, p.y);
    s.base = mix(s.base, C_GOLD, ankp);
    float sole = 1.0 - aastep(0.014, p.y);
    s.base = mix(s.base, vec3(0.06, 0.05, 0.1), sole);
    float heel = (1.0 - aastep(-0.034, p.z)) * (1.0 - aastep(0.094, p.y));
    s.base = mix(s.base, C_GOLD, heel); s.spec = mix(s.spec, 0.9, heel);
    // toe cap
    float toe = aastep(0.118, p.z) * (1.0 - aastep(0.05, p.y));
    s.base = mix(s.base, C_WHITE, toe * 0.0);
    // thigh ring on the left leg
    float ring = band(0.772, 0.792, p.y) * step(0.0, p.x) * (1.0 - hi);
    s.base = mix(s.base, C_BLACK, ring); s.skin *= 1.0 - ring;
    float rg = band(0.7805, 0.7835, p.y) * step(0.0, p.x) * (1.0 - hi);
    s.emis += E_GLOW * rg * 0.6;
  } else {
    vec3 q = vec3(ax, p.y, p.z) - vec3(0.15, 1.408, -0.012);
    vec3 ad = vec3(0.70711, -0.70711, 0.0);
    float armT = dot(q, ad);
    vec3 perp = q - ad * armT;
    float armR = length(perp);
    bool isArm = armT > 0.02 && armR < 0.062;
    if (isArm) {
      // ---------------- arms: long gloves ----------------
      float gl = aastep(mix(0.13, 0.02, suitK), armT);
      s.base = mix(s.base, C_BLACK, gl); s.skin *= 1.0 - gl; s.spec = mix(s.spec, 0.45, gl); s.gloss = mix(s.gloss, 70.0, gl);
      float tr = band(0.13, 0.148, armT);
      s.base = mix(s.base, C_WHITE, tr);
      float trp = band(0.148, 0.1515, armT);
      s.base = mix(s.base, C_GOLD, trp); s.spec = mix(s.spec, 0.9, trp);
      float side = dot(perp, vec3(0.70711, 0.70711, 0.0)) / (armR + 1e-5);
      float arm = band(0.3, 0.47, armT) * aastep(0.2, side);
      s.base = mix(s.base, C_WHITE, arm); s.spec = mix(s.spec, 0.35, arm);
      float al = band(0.33, 0.44, armT) * aastep(0.93, side);
      s.base = mix(s.base, C_VIOLET, al); s.emis += E_GLOW * al * 0.7 * pulse;
      float gst = band(0.157, 0.1582, armT) * dash(atan(perp.z, dot(perp, vec3(0.70711, 0.70711, 0.0))), 6.0) * gl;
      s.base = mix(s.base, mix(C_BLACK, C_WHITE, 0.5), gst * 0.7);
      float wc = band(0.475, 0.497, armT);
      s.base = mix(s.base, C_GOLD, wc); s.spec = mix(s.spec, 0.9, wc);
    } else {
      // ---------------- torso ----------------
      float front = smoothstep(-0.035, 0.0, p.z);
      // leotard body
      float lc = legCut(ax, p.z);
      float topF = 1.352 - 0.016 * smoothstep(0.045, 0.0, ax);     // sweetheart top edge (front)
      float topB = mix(1.3, 1.462, suitK);                        // back line (the bodysuit closes the back)
      float top = mix(topB, topF, front);
      float torso = 1.0 - aastep(0.156, ax);
      float suit = aastep(lc * (1.0 - suitK), p.y) * (1.0 - aastep(top, p.y)) * torso;   // (the bodysuit has no leg line: it runs on down the legs)
      s.base = mix(s.base, C_BLACK, suit); s.skin *= 1.0 - suit; s.spec = mix(s.spec, 0.3, suit); s.gloss = mix(s.gloss, 55.0, suit);
      // two-tone cloth: the suit lifts towards the accent colour at the flanks, with a stitched hem
      s.base = mix(s.base, C_BLACK * 1.5 + C_VIOLET * 0.1, suit * smoothstep(0.05, 0.14, ax) * 0.75);
      float hem = band(lc + 0.0085, lc + 0.0097, p.y) * dash(ax * 1.6 + p.z, 80.0) * suit * (1.0 - suitK);
      s.base = mix(s.base, mix(C_BLACK, C_WHITE, 0.45), hem * 0.6);
      // leg-line piping
      float lp = band(lc, lc + 0.005, p.y) * (1.0 - suitK * 0.6);
      s.base = mix(s.base, C_VIOLET, lp); s.emis += E_GLOW * lp * 0.35;
      // halter yoke (sheer) + neck
      float hx = mix(0.122, 0.036, smoothstep(1.34, 1.475, p.y));
      float yoke = aastep(top, p.y) * (1.0 - aastep(hx, ax)) * front * (1.0 - aastep(1.47, p.y));
      vec3 sheer = mix(mix(C_SKIN * vec3(0.8, 0.62, 0.72), C_BLACK, 0.6), C_BLACK, suitK);
      s.base = mix(s.base, sheer, yoke); s.skin = mix(s.skin, 0.35 * (1.0 - suitK), yoke);
      float yp = band(hx - 0.0045, hx, ax) * aastep(top, p.y) * front * (1.0 - aastep(1.47, p.y));
      s.base = mix(s.base, C_GOLD, yp); s.spec = mix(s.spec, 0.9, yp);
      // bust panel (white) with gold top edge
      float ub = 1.238 + 0.02 * smoothstep(0.0, 0.07, abs(ax - 0.066)) ;
      float bustP = band(ub, top, p.y) * front * (1.0 - aastep(0.142, ax));
      s.base = mix(s.base, C_WHITE, bustP); s.spec = mix(s.spec, 0.0, bustP);
      // the white panel is quilted with a fine diamond stitch, and takes a cool tone where it turns under
      float quilt = lattice(vec2(p.x, p.y) * 96.0) * bustP;
      s.base = mix(s.base, C_WHITE * vec3(0.84, 0.82, 0.96), quilt * 0.3);
      s.base = mix(s.base, C_WHITE * vec3(0.84, 0.82, 0.97), bustP * (1.0 - smoothstep(ub, ub + 0.035, p.y)) * 0.55);
      float pst = band(ub + 0.0052, ub + 0.0063, p.y) * dash(p.x, 95.0) * bustP;
      s.base = mix(s.base, C_GOLD, pst * 0.8);
      float bt = band(top - 0.005, top, p.y) * front * (1.0 - aastep(0.142, ax));
      s.base = mix(s.base, C_GOLD, bt); s.spec = mix(s.spec, 0.9, bt);
      float ubl = band(ub - 0.0045, ub, p.y) * front * (1.0 - aastep(0.142, ax));
      s.base = mix(s.base, C_GOLD, ubl);
      // centre gem
      float gd = length(vec2(p.x, p.y - 1.332) * vec2(1.0, 0.8));
      float gem = (1.0 - aastep(0.0105, gd)) * step(0.0, p.z);
      s.base = mix(s.base, C_VIOLET, gem); s.emis += E_GLOW * gem * 0.9 * pulse;
      float gemr = band(0.0105, 0.0135, gd) * step(0.0, p.z);
      s.base = mix(s.base, C_GOLD, gemr);
      // waist seams (glow lines converging to the buckle)
      float wy = smoothstep(1.18, 1.25, p.y);
      float sx = 0.052 + 0.03 * wy;
      float seam = band(sx - 0.0016, sx + 0.0016, ax) * band(1.178, ub - 0.004, p.y) * front;
      s.emis += E_GLOW * seam * 0.55 * pulse; s.base = mix(s.base, C_VIOLET, seam);
      // side panels
      float sp = aastep(0.085 + 0.02 * wy, ax) * band(1.178, ub + 0.01, p.y) * (1.0 - smoothstep(0.0, -0.06, p.z)) ;
      s.base = mix(s.base, C_WHITE, sp * suit);
      // halter straps crossing the bare back
      float bx = 0.022 + (1.47 - p.y) * 0.52;
      float strap = band(bx - 0.0075, bx + 0.0075, ax) * band(1.295, 1.47, p.y) * (1.0 - front) * torso;
      s.base = mix(s.base, C_BLACK, strap); s.skin *= 1.0 - strap;
      float strapg = band(bx - 0.0012, bx + 0.0012, ax) * band(1.295, 1.47, p.y) * (1.0 - front) * torso;
      s.emis += E_GLOW * strapg * 0.4;
      // bodysuit: a glowing seam down the spine
      float spine = (1.0 - aastep(0.0018, ax)) * band(1.19, 1.45, p.y) * (1.0 - front) * suitK;
      s.emis += E_GLOW * spine * 0.5 * pulse;
      // obi
      float obi = band(1.082, 1.178, p.y);
      s.base = mix(s.base, C_WHITE, obi); s.skin *= 1.0 - obi; s.spec = mix(s.spec, 0.15, obi);
      // brocade: a woven lattice in pale gold on the sash
      float broc = lattice(vec2(atan(p.x, p.z + 0.01) * 5.2, p.y * 46.0)) * obi * (1.0 - band(1.118, 1.142, p.y));
      s.base = mix(s.base, mix(C_WHITE, C_GOLD, 0.55), broc * 0.55);
      float ob2 = band(1.082, 1.09, p.y) + band(1.17, 1.178, p.y);
      s.base = mix(s.base, C_GOLD, ob2 * obi); s.spec = mix(s.spec, 0.9, ob2 * obi);
      float ob3 = band(1.122, 1.138, p.y) * obi;
      s.base = mix(s.base, C_BLACK, ob3);
      // moon crest buckle
      vec2 cq = vec2(p.x, p.y - 1.13);
      float cr = length(cq);
      float crest = (1.0 - aastep(0.03, cr)) * step(0.02, p.z);
      s.base = mix(s.base, C_BLACK, crest);
      float cring = band(0.026, 0.03, cr) * step(0.02, p.z);
      s.base = mix(s.base, C_GOLD, cring); s.spec = mix(s.spec, 0.9, cring);
      float moon = (1.0 - aastep(0.019, cr)) * aastep(0.0165, length(cq - vec2(0.0085, 0.004))) * step(0.02, p.z);
      s.base = mix(s.base, vec3(0.95, 0.85, 1.0), moon); s.emis += E_GLOW * moon * 1.1 * pulse;
      // collar
      float col = band(1.468, 1.503, p.y);
      s.base = mix(s.base, C_BLACK, col); s.skin *= 1.0 - col;
      float colp = band(1.468, 1.4715, p.y) + band(1.4995, 1.503, p.y);
      s.base = mix(s.base, C_GOLD, colp * col); s.spec = mix(s.spec, 0.9, colp);
      float cg = (1.0 - aastep(0.0075, length(vec2(p.x, p.y - 1.4855)))) * step(0.0, p.z);
      s.base = mix(s.base, vec3(0.9, 0.8, 1.0), cg); s.emis += E_GLOW * cg * pulse;
      // drawn shadows that give the figure its volume: under the bust, under the sash
      s.shadow -= 0.85 * smoothstep(ub - 0.03, ub - 0.008, p.y) * (1.0 - aastep(ub - 0.0045, p.y)) * front * (1.0 - aastep(0.118, ax));
      s.shadow -= 0.8 * smoothstep(1.058, 1.076, p.y) * (1.0 - aastep(1.082, p.y));
      // skin: a warm flush on the shoulders, and the collarbones as two soft strokes
      vec3 sq = vec3(ax, p.y, p.z) - vec3(0.148, 1.416, -0.008);
      s.base = mix(s.base, s.base * vec3(1.0, 0.86, 0.87), s.skin * exp(-dot(sq, sq) / 0.0022) * 0.55);
      float cb = (1.0 - smoothstep(0.0, 0.0022, abs(p.y - (1.438 - 0.16 * (ax - 0.02) + 0.9 * (ax - 0.06) * (ax - 0.06))))) * smoothstep(0.02, 0.04, ax) * (1.0 - smoothstep(0.085, 0.115, ax)) * front;
      s.base = mix(s.base, s.base * vec3(0.93, 0.74, 0.78), s.skin * cb * 0.5 * (1.0 - aastep(0.5, yoke)));
      // the jaw's cast shadow on the neck: a crisp edge that follows the chin line
      s.shadow -= 2.0 * smoothstep(-0.0012, 0.0012, p.y - (1.5075 + 4.5 * ax * ax)) * step(-0.012, p.z);
    }
  }
  s.gloss = mix(s.gloss, 56.0, s.skin);   // on skin the highlight is a small spot, not a patch
  return s;
}
`;

return { relief: outfitOffset, surface: BODY_SURF_GLSL };
})();

const LUNA = (() => {
const S2 = Math.SQRT1_2;
const SUIT_SHOULDER = 0.141;      // half the width between her shoulder joints (the rig is built to it: heroine.js)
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

const F = (v) => (+v).toFixed(5);
const SUIT_SURF_GLSL = /* glsl */`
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

return { relief: suitRelief, surface: SUIT_SURF_GLSL, decal() { return decalTex || (decalTex = makeDecalTexture()); } };
})();

export const isClassicOutfit = outfit => outfit === 'lunaClassic' || outfit === 'moonClassic';
// 月鋼 is worn two ways: as the restored outfit of the first game (look.outfit 'lunaClassic', on its own sculpt), and on the
// new figure (a14: look.outfit 'frame' with suit style 12 — heroine.js sets lunaRe). Its hard parts and tails serve both.
export const LUNA_STYLE = 12;
export const wearsLuna = h => h.look.outfit === 'lunaClassic' || !!h.lunaRe;

// Procedural seams need an immutable material coordinate, just like a UV map.
// Moving the authored position through a body morph must not slide the gold trim
// or ceramic panels across it. Only these restored clothes use this shader variant.
export function classicToonSet(surface, geometry, options = {}) {
  if (!geometry.attributes.aClothBind) geometry.setAttribute('aClothBind', geometry.attributes.position.clone());
  const set = makeToonSet(surface, options);
  for (const material of [set.main, set.outline, set.shadow]) if (material) {
    material.vertexShader = 'attribute vec3 aClothBind;\n' + material.vertexShader.replace('vBind = position;', 'vBind = aClothBind;');
  }
  return set;
}

const cache = new Map();
function geometryFor(rig, outfit, step) {
  const key = `${outfit}-${step}`;
  if (cache.has(key)) return cache.get(key);
  const luna = outfit === 'lunaClassic', style = luna ? LUNA : MOON;
  const sdf = luna ? buildSuitBodySDF(rig) : buildHeroineBodySDF(rig, true);
  sdf.post = style.relief;
  const mesh = meshSDF(sdf, luna ? [-0.62, -0.014, -0.215] : [-0.62, -0.012, -0.21], [0.62, 1.6, 0.2], step);
  const weights = skinWeightsFromSDF(sdf, mesh, rig.bones.length, 0.05);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(weights.idx, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights.wts, 4));
  geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  cache.set(key, geometry);
  return geometry;
}

export function buildClassicBody(rig, pal, outfit, lite = false) {
  const luna = outfit === 'lunaClassic', style = luna ? LUNA : MOON;
  const source = geometryFor(rig, outfit, lite ? 0.0085 : 0.005);
  const geometry = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'skinIndex', 'skinWeight']) {
    geometry.setAttribute(name, name === 'position' || name === 'normal' ? source.attributes[name].clone() : source.attributes[name]);
  }
  geometry.setIndex(source.index);
  geometry.setAttribute('aClothBind', source.attributes.position);
  const u3 = color => ({ value: new THREE.Vector3(...color) });
  const uniforms = { C_SKIN: u3(pal.skin), C_BLACK: u3(pal.suit), C_WHITE: u3(pal.white), C_GOLD: u3(pal.gold), C_VIOLET: u3(pal.accent), E_GLOW: u3(pal.glow) };
  if (luna) uniforms.uDecal = { value: style.decal() };
  else uniforms.uOutfit = { value: 0 };
  const set = classicToonSet(style.surface, geometry, { skinning: true, bump: luna, uniforms });
  const mesh = new THREE.SkinnedMesh(geometry, applyToonSet(geometry, set));
  mesh.name = outfit + '-body'; mesh.frustumCulled = false;
  mesh.bind(rig.skeleton, new THREE.Matrix4());
  return { mesh, set };
}

// ---------------------------------------------------------------------------------------------------------------------
// 月鋼 on the new figure (a14). The design is the restored one, unchanged: the same relief (LUNA.relief) pressed onto
// the new sculpt (frame_sculpt.js, the bare figure) and the same materials (LUNA.surface). What is new is what the new
// figure carries under any tight suit — the hollow down the belly and the navel, the fold where the thigh meets the body,
// the line under the seat, the cleft, the furrow of the spine, the shade under the bust — laid over the suit's polymer and
// ribbing, and kept off its ceramic plates and metal (which do not crease). The list is frame_suit.js's, with a tight
// suit's values.
const LUNA_FIGURE_GLSL = /* glsl */`
float fgGs(float d, float w){ float t = d / w; return exp(-t * t); }
float fgTorsoW(float y){ return 0.102 + 0.083 * smoothstep(1.11, 0.92, y) + 0.037 * smoothstep(1.14, 1.31, y); }
void lunaFigure(vec3 p, out float ao, out float hgt, out float lip){      // lip: the lit edge beside a crease (on a suit this dark a shadow alone is lost)
  ao = 0.0; hgt = 0.0; lip = 0.0;
  float ax = abs(p.x), front = smoothstep(-0.02, 0.02, p.z), back = 1.0 - front;
  vec3 q = vec3(ax, p.y, p.z) - vec3(0.141, 1.408, -0.012);
  vec3 ad = vec3(0.70711, -0.70711, 0.0);
  float armT = dot(q, ad); vec3 perp = q - ad * armT; float armR = length(perp);
  float sleeve = step(0.02, armT) * (1.0 - smoothstep(0.058, 0.072, armR));
  float legs = 1.0 - aastep(0.862 + max(0.0, ax - 0.02) * 0.2, p.y);
  bool isArm = sleeve > 0.5, isLeg = !isArm && legs > 0.5;
  float outer = dot(perp, vec3(0.70711, 0.70711, 0.0)) / (armR + 1e-5);
  float lz = p.y > 0.515 ? 0.006 * (0.93 - p.y) / 0.415 : -0.018 + 0.024 * (p.y - 0.115) / 0.4;
  float la = atan(p.z - lz, ax - 0.09);
  float tt = max(0.0, ax - 0.016), vy = 0.864 + 1.16 * tt + 2.4 * tt * tt, dv = p.y - vy;      // the fold of the hip
  if (isArm) {
    ao += 0.22 * band(0.228, 0.296, armT) * (1.0 - aastep(-0.25, outer));                       // the inside of the elbow
    ao += 0.5 * smoothstep(0.1, 0.02, armT) * smoothstep(0.3, -0.6, outer);                     // the armpit
  } else if (isLeg) {
    ao += 0.4 * band(0.47, 0.57, p.y) * (1.0 - aastep(0.2, sin(la)));                           // behind the knee
    ao += 0.7 * smoothstep(0.03, 0.004, ax) * smoothstep(0.56, 0.66, p.y) * (1.0 - 0.8 * smoothstep(0.76, 0.85, p.y));      // where the legs meet
    ao += 0.6 * back * smoothstep(0.03, 0.0, abs(p.y - 0.868)) * smoothstep(0.17, 0.05, ax);    // under the seat
    hgt -= 0.0008 * back * fgGs(p.y - 0.868, 0.008) * smoothstep(0.17, 0.05, ax);
    lip += 0.5 * back * fgGs(p.y - 0.846, 0.012) * smoothstep(0.17, 0.05, ax) * smoothstep(0.012, 0.03, ax);      // the top of the thigh under the seat
  } else {
    float bx = abs(ax - 0.071);
    ao += 0.16 * smoothstep(1.236, 1.218, p.y) * smoothstep(1.196, 1.218, p.y) * smoothstep(0.086, 0.024, bx) * front;      // under each breast
    ao += 0.45 * smoothstep(0.016, 0.0, ax) * band(1.25, 1.34, p.y) * front;                    // between them
    float upper = smoothstep(1.114, 1.14, p.y) * (1.0 - smoothstep(1.195, 1.25, p.y));
    float lower = smoothstep(0.985, 1.03, p.y) * (1.0 - smoothstep(1.082, 1.102, p.y));
    ao += (0.5 * upper + 0.2 * lower) * fgGs(ax, 0.007) * front;                               // the hollow down the belly
    hgt -= (0.0012 * upper + 0.0005 * lower) * fgGs(ax, 0.011) * front;
    hgt += 0.0004 * fgGs(ax - 0.034, 0.02) * upper * front;
    lip += 0.3 * fgGs(ax - 0.022, 0.009) * (upper + 0.5 * lower) * front;                        // the two ridges beside it
    vec2 nv = vec2(p.x, p.y - 1.108);                                                           // the navel
    float nh = exp(-dot(nv / vec2(0.0085, 0.0135), nv / vec2(0.0085, 0.0135))), ns = exp(-dot(nv / vec2(0.0027, 0.0085), nv / vec2(0.0027, 0.0085)));
    ao += (0.4 * nh + 0.8 * ns) * front; hgt -= (0.0016 * nh + 0.0014 * ns) * front;
    lip += 0.8 * exp(-dot((nv + vec2(0.0, 0.0125)) / vec2(0.0075, 0.0042), (nv + vec2(0.0, 0.0125)) / vec2(0.0075, 0.0042))) * front;      // its lower lip, which faces the light
    float sx = 0.06 + 0.012 * smoothstep(1.16, 1.03, p.y);                                      // the edges of the belly, the arch of the ribs
    ao += 0.15 * fgGs(ax - sx, 0.011) * smoothstep(1.03, 1.07, p.y) * (1.0 - smoothstep(1.17, 1.215, p.y)) * front;
    ao += 0.13 * fgGs(p.y - (1.228 - 0.62 * ax), 0.012) * smoothstep(0.012, 0.03, ax) * (1.0 - smoothstep(0.07, 0.098, ax)) * front;
    ao += 0.55 * smoothstep(0.012, 0.0, ax) * band(0.88, 1.0, p.y) * back;                      // the cleft of the seat
    ao += 0.3 * smoothstep(0.02, 0.0, ax) * band(1.06, 1.4, p.y) * back;                        // the furrow of the spine
    ao += 0.2 * fgGs(ax - 0.048, 0.012) * fgGs(p.y - 1.045, 0.014) * back;                      // the dimples over the hips
  }
  if (!isArm && p.y > 0.8 && p.y < 1.08) {      // the hips in front: the fold where the thigh meets the body
    float w2 = fgTorsoW(max(p.y, 0.9)), inHip = (1.0 - smoothstep(0.68 * w2, 0.9 * w2, ax)) * front, off = smoothstep(0.01, 0.028, ax);
    ao += 0.62 * fgGs(dv, 0.0042) * inHip * off;
    ao += 0.3 * smoothstep(-0.036, 0.0, dv) * step(dv, 0.0) * inHip * off;
    ao += 0.27 * (1.0 - smoothstep(0.0, 0.052, dv)) * step(0.0, dv) * smoothstep(0.022, 0.07, ax) * inHip;
    hgt -= 0.0014 * fgGs(dv, 0.0065) * inHip * off;
    lip += 0.5 * fgGs(dv + 0.013, 0.007) * inHip * off;                                           // the thigh's edge of the fold
    float smile = fgGs(p.y - (0.921 + 2.2 * ax * ax), 0.0032) * (1.0 - smoothstep(0.03, 0.062, ax)) * front;
    vec2 cc = vec2(ax, p.y - 0.857); float cr = length(cc), ca = atan(cc.y, cc.x);
    float whisk = fgGs((ca - 0.3) * cr, 0.0026) * smoothstep(0.034, 0.046, cr) * (1.0 - smoothstep(0.06, 0.085, cr)) * front;
    float folds = 0.55 * smile + 0.6 * whisk;
    ao += 0.1 * folds; hgt -= 0.00045 * folds;
  }
}
`;
const LUNA_FIGURE_USE = /* glsl */`
  { float fgA, fgH, fgL; lunaFigure(p, fgA, fgH, fgL);
    float flex = (1.0 - clamp(arm, 0.0, 1.0)) * (1.0 - met) * (1.0 - gold) * (1.0 - skin) * (1.0 - clamp(lum, 0.0, 1.0));      // plates, fittings and lights do not crease
    fgA = clamp(fgA, 0.0, 1.0) * flex; fgL = clamp(fgL, 0.0, 1.0) * flex * (1.0 - fgA);
    base *= 1.0 - 0.55 * fgA; base += fab * 0.42 * fgL; ao *= 1.0 - 0.5 * fgA; h += fgH * flex; s.shadow -= 0.55 * fgA; }
`;
let lunaReSurf = null;
function lunaReSurface() {
  if (lunaReSurf) return lunaReSurf;
  const a = 'Surf surface(vec3 p, vec3 N){', b = '  s.base = base; s.skin = skin;';
  if (LUNA.surface.split(a).length !== 2 || LUNA.surface.split(b).length !== 2) throw new Error('classic_body: the restored suit shader has changed under the new-figure suit (style 12)');
  return (lunaReSurf = LUNA.surface.replace(a, LUNA_FIGURE_GLSL + a).replace(b, LUNA_FIGURE_USE + b));
}
function lunaReGeometry(rig, step) {
  const key = `lunaRe-${step}`;
  if (cache.has(key)) return cache.get(key);
  const sdf = buildFrameBodySDF(rig, 'plain');
  sdf.post = LUNA.relief;
  const mesh = meshSDF(sdf, [-0.62, -0.014, -0.215], [0.62, 1.61, 0.2], step);
  const weights = skinWeightsFromSDF(sdf, mesh, rig.bones.length, 0.05);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(weights.idx, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights.wts, 4));
  geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  cache.set(key, geometry);
  return geometry;
}
export function buildLunaRenewBody(rig, pal, lite = false) {
  const source = lunaReGeometry(rig, lite ? 0.0085 : 0.005);
  const geometry = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'skinIndex', 'skinWeight']) {
    geometry.setAttribute(name, name === 'position' || name === 'normal' ? source.attributes[name].clone() : source.attributes[name]);
  }
  geometry.setIndex(source.index);
  geometry.setAttribute('aClothBind', source.attributes.position);
  const u3 = color => ({ value: new THREE.Vector3(...color) });
  const uniforms = { C_SKIN: u3(pal.skin), C_BLACK: u3(pal.suit), C_WHITE: u3(pal.white), C_GOLD: u3(pal.gold), C_VIOLET: u3(pal.accent), E_GLOW: u3(pal.glow), uDecal: { value: LUNA.decal() } };
  const set = classicToonSet(lunaReSurface(), geometry, { skinning: true, bump: true, uniforms });
  const mesh = new THREE.SkinnedMesh(geometry, applyToonSet(geometry, set));
  mesh.name = 'luna-renew-body'; mesh.frustumCulled = false;
  mesh.bind(rig.skeleton, new THREE.Matrix4());
  return { mesh, set };
}
