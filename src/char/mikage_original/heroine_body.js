// Heroine body: SDF sculpt + outfit regions (mirrored in GLSL) -> skinned toon mesh.
import { SDF, meshSDF } from '../../core/sdf.js';
import { makeToonSet, applyToonSet } from '../toon.js';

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

export const BODY_SURF_GLSL = /* glsl */`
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

export function buildHeroineBodySDF(rig) {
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
  s.post = outfitOffset;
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
export function heroineBodyGeometry(rig, h = 0.005) {
  if (bodyCache.has(h)) return bodyCache.get(h);
  const sdf = buildHeroineBodySDF(rig);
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
  bodyCache.set(h, geo);
  return geo;
}
const v3 = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
export function buildHeroineBody(rig, pal, outfit = 'moon', lite = false) {
  const src = heroineBodyGeometry(rig, lite ? 0.0085 : 0.005);
  const geo = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) geo.setAttribute(k, src.attributes[k]);
  geo.setIndex(src.index);
  const set = makeToonSet(BODY_SURF_GLSL, { skinning: true, uniforms: { C_SKIN: v3(pal.skin), C_BLACK: v3(pal.suit), C_WHITE: v3(pal.white), C_GOLD: v3(pal.gold), C_VIOLET: v3(pal.accent), E_GLOW: v3(pal.glow), uOutfit: { value: outfit === 'suit' ? 2 : outfit === 'dress' ? 1 : 0 } } });
  const mats = applyToonSet(geo, set);
  const sm = new THREE.SkinnedMesh(geo, mats);
  sm.frustumCulled = false;
  sm.bind(rig.skeleton, new THREE.Matrix4());
  return { mesh: sm, set };
}
