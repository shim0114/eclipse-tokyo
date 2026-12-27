// The OpenGame release uses the streamlined frame suit. Keep the cloth opaque and the panel lines legible.
import { meshSDF } from '../core/sdf.js';
import { skinWeightsFromSDF } from './heroine_body.js';
import { makeToonSet, applyToonSet } from './toon.js';
import { buildFrameBodySDF, SHOULDER_HALF } from './frame_sculpt.js';

export const FRAME_SHOULDER = SHOULDER_HALF;
const F = (v) => (+v).toFixed(5);

export const FRAME_SURF_GLSL = /* glsl */`
uniform vec3 C_SKIN, C_BLACK, C_WHITE, C_GOLD, C_VIOLET, E_GLOW, C_DENIM;
uniform float uSuitStyle;
uniform sampler2D uDecal;
// lettering and marks from the decal sheet: cell = (x, y, w, h) in the sheet, uv 0..1 inside the mark
float dmark(vec2 uv, vec4 cell){ float in01 = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0); return texture2D(uDecal, cell.xy + clamp(uv, 0.0, 1.0) * cell.zw).r * in01; }
float aastep(float e, float v){ float w = fwidth(v) * 0.85 + 1e-5; return smoothstep(e - w, e + w, v); }
float band(float a, float b, float v){ return aastep(a, v) * (1.0 - aastep(b, v)); }
float lineAA(float d, float w){ float f = fwidth(d) * 0.9 + 1e-5; return 1.0 - smoothstep(w - f, w + f, abs(d)); }
// half the width of the torso at a height (fitted to the sculpt): narrow at the waist, out to the hip, out to the chest
float torsoW(float y){ return 0.102 + 0.083 * smoothstep(1.11, 0.92, y) + 0.037 * smoothstep(1.14, 1.31, y); }
float bootTop(float z){ return 0.628 + 0.03 * smoothstep(-0.03, 0.045, z); }
// lower edge of the shoulder yoke: dips to a point at the breastbone in front, runs level across the back
float yokeY(float ax, float z){
  float fr = 1.392 - 0.046 * exp(-(ax / 0.032) * (ax / 0.032)) - 0.012 * smoothstep(0.09, 0.13, ax);
  float bk = 1.352 + 0.014 * smoothstep(0.03, 0.1, ax);
  return mix(bk, fr, smoothstep(-0.03, 0.01, z));
}
float gs(float d, float w){ float t = d / w; return exp(-t * t); }
uniform sampler2D uDecal2;
float dmark2(vec2 uv, vec4 cell){ float in01 = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0); return texture2D(uDecal2, cell.xy + clamp(uv, 0.0, 1.0) * cell.zw).r * in01; }
// 青海波 — waves: scales in rows, each row laid over the one above it, three arcs to a scale. uv in scale widths.
float seigaiha(vec2 uv){
  float h = 0.26, m = 0.0, got = 0.0, lw = (fwidth(uv.x) + fwidth(uv.y)) * 1.5 + 0.04, far = 1.0 - smoothstep(0.25, 0.6, lw);
  float j0 = ceil((uv.y - 0.5) / h);
  for (int k = 0; k < 4; k++) {
    float j = j0 + float(k), off = 0.5 * mod(j, 2.0), cx = floor(uv.x - off + 0.5) + off;
    float r = length(uv - vec2(cx, j * h)) / 0.5;
    if (got < 0.5 && r < 1.0) { got = 1.0; m = max(max(1.0 - smoothstep(0.0, lw, abs(r - 0.95)), 1.0 - smoothstep(0.0, lw, abs(r - 0.66))), 1.0 - smoothstep(0.0, lw, abs(r - 0.37))); }
  }
  return mix(0.2, m, far);
}
float segAA(vec2 q, vec2 a, vec2 b, float w){ vec2 pa = q - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return 1.0 - aastep(w, length(pa - ba * h)); }
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.07; s.gloss = 34.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  float ax = abs(p.x), front = smoothstep(-0.02, 0.02, p.z), back = 1.0 - front;
  float glowK = 0.5 * (0.82 + 0.18 * sin(uTime * 2.2 + p.y * 9.0)) * min(uSuitGlow, 2.2);
  int st = int(uSuitStyle + 0.5);
  float lum = dot(C_BLACK, vec3(0.3, 0.59, 0.11)), light = smoothstep(0.14, 0.55, lum);      // a pale suit is not lifted the way a black one is
  vec3 base = C_BLACK * mix(1.9, 0.95, light) + C_VIOLET * 0.018 * (1.0 - light);
  vec3 pale = mix(C_WHITE * 0.95, vec3(0.03, 0.032, 0.045), light);                          // the second colour: pale on a dark suit, black on a pale one
  vec3 plate = mix(C_WHITE * 0.96, vec3(0.13, 0.14, 0.19), light);
  vec3 cloth = base;
  // what is laid over the cloth: sec (second colour) · white (plates, lettering) · dark · acc (the accent, as a colour) · glow (the accent, as light) · pipe (gold) · fur · skin
  float sec = 0.0, white = 0.0, dark = 0.0, acc = 0.0, glow = 0.0, pipe = 0.0, fur = 0.0, skin = 0.0;
  float gloss = 0.28, coat = 0.06, matte = 0.26, ao = 0.0, hgt = 0.0;
  float ink = 0.0, fine = 1.0;
  // ---- where on the body ----
  vec3 q = vec3(ax, p.y, p.z) - vec3(${F(SHOULDER_HALF)}, 1.408, -0.012);
  vec3 ad = vec3(0.70711, -0.70711, 0.0);
  float armT = dot(q, ad); vec3 perp = q - ad * armT; float armR = length(perp);
  float sleeve = step(0.02, armT) * (1.0 - smoothstep(0.058, 0.072, armR));
  float legs = 1.0 - aastep(0.862 + max(0.0, ax - 0.02) * 0.2, p.y);
  bool isArm = sleeve > 0.5, isLeg = !isArm && legs > 0.5, isTorso = !isArm && !isLeg;
  float outer = dot(perp, vec3(0.70711, 0.70711, 0.0)) / (armR + 1e-5), aa = atan(perp.z, dot(perp, vec3(0.70711, 0.70711, 0.0)));      // arm: +1 on its outside; the angle round it
  float w = torsoW(p.y);
  float lz = p.y > 0.515 ? 0.006 * (0.93 - p.y) / 0.415 : -0.018 + 0.024 * (p.y - 0.115) / 0.4;
  float la = atan(p.z - lz, ax - 0.09);                                                          // leg and hip: 0 outside, pi/2 front
  float sole = isLeg ? 1.0 - aastep(0.016, p.y) : 0.0;
  float heel = isLeg ? (1.0 - aastep(-0.034, p.z)) * (1.0 - aastep(0.092, p.y)) * (1.0 - sole) : 0.0;
  float neckTop = 1.489;      // where the cloth ends on the neck
  // ================================================================= what she wears
  {
    // Gold piping at wrist, ankle and heel.
    // the side seam: one line from the ankle to under the arm. (It was two — one reckoned round the leg, one across the flank —
    // and where the leg joins the hip they met a little apart and of two widths: a join that showed.)
    float sj = smoothstep(0.84, 0.96, p.y), seamZ = mix(lz + 0.05 * (ax - 0.09), 0.004 - 0.008 * smoothstep(1.1, 1.3, p.y), sj);
    float seam = isArm ? 0.0 : lineAA(p.z - seamZ, mix(0.0022, 0.0016, sj)) * step(mix(0.105, 0.62 * w, sj), ax) * band(0.15, 1.335, p.y);
    float spine = isTorso ? lineAA(p.x, 0.0017) * band(1.05, 1.345, p.y) * back : 0.0;
    if (isArm) pipe += band(0.476, 0.492, armT);
    if (isLeg) { if (st != 8) { pipe += band(0.128, 0.136, p.y); pipe = max(pipe, heel); } cloth = mix(cloth, base * 0.25, sole); }
    if (st != 8) {
      // 流線: the old 月鋼's shoulders and forearm guards; a pale insert in each flank at the waist with accent studs down its
      // edge; and round each thigh a crescent of the accent with a pale one inside it — out at the hip, forward over the thigh, back at the knee
      if (isArm) {
        white += 1.0 - aastep(0.1, armT); pipe += band(0.1, 0.1035, armT);
        white += band(0.335, 0.455, armT) * aastep(0.55, outer); pipe += (band(0.331, 0.335, armT) + band(0.455, 0.459, armT)) * aastep(0.5, outer);
        ink += dmark2(vec2(0.5 + aa / 0.95, (armT - 0.027) / 0.064), vec4(0.5, 0.5, 0.25, 0.5)) * step(p.x, 0.0) * step(0.0, outer);      // its number, on her right shoulder
        ink += dmark(vec2(0.5 - aa / 1.5, (armT - 0.04) / 0.035), vec4(0.0, 0.5, 0.5, 0.25)) * step(0.0, p.x) * step(-0.2, outer);                   // the phases of the moon, round her left
      } else {
        if (isTorso) {
          float yk = yokeY(ax, p.z), yoke = aastep(yk, p.y); white = max(white, yoke); pipe += band(yk - 0.004, yk, p.y);
          // what was written on the old 月鋼's shoulders: its code and a caption on the yoke under her left collarbone; behind, across the yoke, the phases of the moon
          ink += dmark2(vec2((p.x - 0.03) / 0.086, (1.4315 - p.y) / 0.0215), vec4(0.0, 0.5, 0.5, 0.25)) * yoke * front;
          ink += dmark(vec2((0.074 - p.x) / 0.148, (1.432 - p.y) / 0.037), vec4(0.0, 0.5, 0.5, 0.25)) * yoke * back;
          float t = (p.y - 1.13) / 0.115, e = w * (0.64 + 0.36 * t * t);
          sec += aastep(e, ax) * step(abs(t), 1.0);
          for (int k = 0; k < 4; k++) { float ys = 1.13 + (float(k) - 1.5) * 0.047, ts = (ys - 1.13) / 0.115, es = torsoW(ys) * (0.64 + 0.36 * ts * ts) - 0.014; acc += (1.0 - aastep(1.0, abs(ax - es) / 0.0055 + abs(p.y - ys) / 0.0095)) * front; }
          float beltY = p.y - 1.055 + .12*ax;
          float belt = band(-.037, .037, beltY);
          cloth = mix(cloth, vec3(.052,.065,.121), .92*belt);
          pipe += lineAA(abs(beltY) - .032, .0013);
          float clasp = abs(p.x) + abs(beltY) * .86;
          pipe += lineAA(clasp - .026, .0022) * front;
          glow += (1. - aastep(.018, clasp)) * front;
        }
        if (p.y < 0.99 && p.y > 0.55) {
          float u = (p.y - 0.56) / 0.42, lc = 0.12 + 0.95 * sin(3.14159 * clamp(u, 0.0, 1.0)), tp = sin(3.14159 * clamp(u, 0.0, 1.0)), d1 = la - lc;
          acc += (1.0 - aastep(0.25 * tp, abs(d1 + 0.02))) * step(0.02, tp);
          sec += (1.0 - aastep(0.12 * tp, abs(d1 - 0.44))) * step(0.02, tp) * step(ax, 0.3);
          acc += lineAA(d1 + 0.38, 0.028) * tp;
        }
        if (isLeg) {
          float kd = abs(ax - 0.09) / 0.03 + abs(p.y - 0.528) / 0.05, kg = (1.0 - aastep(1.0, kd)) * step(0.02, p.z);
          white += kg; dark += kg * (band(0.537, 0.5425, p.y) + band(0.5175, 0.523, p.y)) * step(abs(ax - 0.09), 0.011); pipe += band(0.8, 1.0, kd) * step(0.02, p.z);
          acc = max(acc, sole);
        }
      }

      // The racing cut of the first game, in blue-black lacquer and porcelain.
      float inset=isArm ? lineAA(armT-.299-.023*cos(2.*aa),.006) :
        band(.18,.93,p.y)*lineAA(la-.97+.23*sin(p.y*16.),.048);
      float skim = isArm ? 0. : band(1.03,1.34,p.y)*lineAA(p.y-1.132-.42*abs(p.x),.00095);
      glow+=inset*.48+seam*.44+spine*.48;
      cloth=mix(cloth,vec3(.076,.122,.217),.25+.07*cos(61.*p.y));
      plate=mix(plate,vec3(.64,.835,.99),.2+.14*N.y);
      pipe+=skim*.72;
      if(isTorso){
        float rib=abs(p.x)-.135+.032*gs(p.y-1.126,.11);
        pipe+=lineAA(rib+.024,.001)*band(1.003,1.29,p.y);
        ao+=.16*gs(rib+.026,.005)*band(1.003,1.29,p.y);
      }
    } else {
      // 波紋: silk lapels and gold wave motifs over a dark woven base.
      float obiTop = 1.186, obiBot = 1.036, cy0 = 1.468, sl = 0.106 / (cy0 - obiTop), cw = 0.0225;
      float hemY = 0.782 - 0.085 * p.x, dress = isArm ? 1.0 : aastep(hemY, p.y);
      float tabi = isLeg ? 1.0 - aastep(0.168, p.y) : 0.0;
      cloth = mix(cloth, vec3(.068,.042,.104), (1.0 - dress) * (1.0 - tabi));
      neckTop = 9.0;
      if (isArm) {
        sec += band(0.4525, 0.476, armT);                                                          // the white of an under-sleeve at the wrist
        float jacquard = seigaiha(vec2(aa * 0.045, armT) / 0.029);
        float cuffMask = smoothstep(.19, .42, armT) * step(armT, .4525);
        pipe += jacquard * cuffMask * mix(.43,.92,step(0.,p.x));
        cloth += vec3(.056,.029,.078) * (1.-smoothstep(.08,.29,armT));
      } else if (isTorso && p.y > obiTop) {
        float xl = 0.040 - (cy0 - p.y) * sl, xr = -0.040 + (cy0 - p.y) * sl;                         // the inner edge of her left collar (on top) and of her right
        float upper = step(xl, p.x), lower = (1.0 - upper) * step(p.x, xr), open = (1.0 - upper) * (1.0 - lower);
        float colF = max(upper * (1.0 - aastep(xl + cw, p.x)), lower * aastep(xr - cw, p.x));
        float innF = open * max(aastep(xl - 0.0085, p.x), 1.0 - aastep(xr + 0.0085, p.x));
        float lineF = upper * lineAA(p.x - (xl + cw), 0.0009) + lower * lineAA(p.x - (xr - cw), 0.0009) + lineAA(p.x - xl, 0.0008) * step(p.y, 1.36);
        float col = mix(band(1.431, 1.452, p.y), colF, front), inn = mix(band(1.452, 1.4585, p.y), innF, front);
        skin = aastep(1.4585, p.y);
        sec += inn * (1.0 - skin); cloth = mix(cloth, mix(C_VIOLET, C_WHITE, .27), .42 * col);
        hgt += 0.0005 * col; pipe += 0.95 * mix(lineAA(p.y - 1.431, 0.0009) * (1.0 - smoothstep(0.06, 0.085, ax)), lineF, front);
        white += dmark2(vec2((ax - 0.062) / 0.024, (1.424 - p.y) / 0.024), vec4(0.25, 0.0, 0.25, 0.5)) * front * (1.0 - col) * 0.85;      // a crest on each breast
        sec += band(obiTop, obiTop + 0.0075, p.y) * front * (1.0 - aastep(0.13, ax)) * (1.0 - colF);                                       // the obi-age, showing above the obi
      }
      if (!isArm) {
        float taiko = (1.0 - aastep(1.0, max(abs(p.x) / 0.068, abs(p.y - 1.131) / 0.084))) * back * (isTorso ? 1.0 : 0.0);
        float ob = max(isTorso ? band(obiBot, obiTop, p.y) : 0.0, taiko);
        if (ob > 0.0) {
          vec3 oc = mix(base * 0.75, C_VIOLET * 0.34, 0.6);
          cloth = mix(cloth, oc, ob); gloss = mix(gloss, 0.35, ob); coat *= 1.0 - 0.6 * ob;
          vec2 wv2 = taiko > 0.5 ? vec2(p.x, p.y) : vec2(atan(p.x, p.z + 0.01) * 0.11, p.y);
          pipe += 0.84 * seigaiha(wv2 / 0.034) * ob;
          cloth = mix(cloth, C_VIOLET * .55, ob * .25);
          float cord = band(1.1065, 1.1155, p.y) * (1.0 - taiko) * ob;
          white += cord; hgt += 0.0006 * cord + 0.0013 * taiko;
          float od = length(vec2(p.x, p.y - 1.111));
          float clasp = (1.0 - aastep(0.0118, od)) * aastep(0.0098, length(vec2(p.x - 0.0046, p.y - 1.1135))) * front;
          pipe = max(pipe, clasp); white *= 1.0 - clasp;
          dark += (lineAA(p.y - obiBot, 0.0009) + lineAA(p.y - obiTop, 0.0009)) * (1.0 - taiko) * 0.7;
        }
        hgt -= 0.0005 * gs(p.y - 1.013, 0.003) * (1.0 - ob);                                           // the fold under the obi
        // the skirt: its hem; where it parts, on her right; the waves on her left
        float wd = 0.44 * smoothstep(0.93, 0.78, p.y), part = p.x < 0.0 ? band(1.02, 1.02 + wd, la) * step(p.y, 0.93) * dress : 0.0;
        acc += part; pipe += lineAA(la - 1.02, 0.02) * step(p.x, 0.0) * band(hemY, 1.0, p.y);
        pipe += lineAA(p.y - hemY, 0.0018) * step(p.y, 0.9);
        float climb = smoothstep(0.96, 0.8, p.y) * smoothstep(2.2, 0.7, abs(la)) * step(0.0, p.x) * dress * (1.0 - part);
        pipe += 0.62 * seigaiha(vec2(la * 0.095, p.y) / 0.027) * climb * step(p.y, 0.99);
        if (tabi > 0.5) {
          sec += 1.0 - max(sole, 0.0); pipe *= 0.0;
          dark += lineAA(ax - 0.0775, 0.001) * step(0.07, p.z) * step(p.y, 0.06) + lineAA(p.y - 0.166, 0.0012);
          vec2 fq = vec2(ax, p.z); float strap = max(segAA(fq, vec2(0.0775, 0.084), vec2(0.052, 0.02), 0.0032), segAA(fq, vec2(0.0775, 0.084), vec2(0.122, 0.018), 0.0032)) * step(0.016, p.y);
          acc += strap; sec *= 1.0 - strap;
          cloth = mix(cloth, vec3(0.02), max(sole, 1.0 - aastep(0.014, p.y)));
        }
      }
    }
  }
  // Retain fabric detail at moving joints, with plain panels across the trunk.
  if (isArm) {
    float rib = band(0.228, 0.296, armT) * (1.0 - aastep(-0.25, outer));      // the inside of the elbow
    float ru = armT * 900.0, rr = cos(ru) * (1.0 - smoothstep(0.6, 1.8, fwidth(ru)));
    ao += rib * (0.22 + 0.12 * rr * (1.0 - skin)) * fine; hgt -= 0.0004 * rib * (0.5 + 0.5 * rr) * (1.0 - skin) * fine;
    ao += 0.2 * gs(armT - 0.262, 0.02) * smoothstep(-0.1, -0.7, outer) * (1.0 - fine);
    ao += 0.5 * smoothstep(0.1, 0.02, armT) * smoothstep(0.3, -0.6, outer);     // the armpit
  } else if (isLeg) {
    float kb = band(0.47, 0.57, p.y) * (1.0 - aastep(0.2, sin(la)));           // behind the knee
    float ku = p.y * 900.0, kr = cos(ku) * (1.0 - smoothstep(0.6, 1.8, fwidth(ku)));
    ao += kb * (0.4 + 0.12 * kr * (1.0 - skin)) * fine; hgt -= 0.0004 * kb * (0.5 + 0.5 * kr) * (1.0 - skin) * fine;
    ao += 0.26 * gs(p.y - 0.524, 0.022) * smoothstep(0.1, -0.5, sin(la)) * (1.0 - fine);
    float kc = gs(ax - 0.09, 0.03) * step(0.0, p.z);                             // the knee in front: the cap, and the hollows either side of it
    ao += 0.22 * gs(p.y - 0.492, 0.012) * kc + 0.14 * gs(p.y - 0.566, 0.014) * kc;
  } else {
    ao += 0.12 * gs(ax, .015) * band(1.06, 1.4, p.y) * back;
  }
  // ================================================================= put together
  float wv = (p.x + p.y * 1.2) * 2050.0;
  cloth *= 1.0 + sin(wv) * (1.0 - smoothstep(0.5, 1.6, fwidth(wv))) * 0.008 * (1.0 - matte);
  sec = clamp(sec, 0.0, 1.0); white = clamp(white, 0.0, 1.0); acc = clamp(acc, 0.0, 1.0); fur = clamp(fur, 0.0, 1.0);
  s.base = mix(cloth, pale, sec);
  s.base = mix(s.base, plate, white);
  s.base = mix(s.base, mix(vec3(0.035, 0.035, 0.05), C_WHITE * 0.95, light), clamp(ink, 0.0, 1.0));
  s.base = mix(s.base, vec3(0.02, 0.02, 0.03), clamp(dark, 0.0, 1.0));
  s.base = mix(s.base, C_VIOLET, acc);
  float fn = vnoise(p.xy * 520.0 + p.z * 310.0) * 0.6 + vnoise(p.yz * 190.0 + p.x * 140.0) * 0.4;
  s.base = mix(s.base, vec3(0.97, 0.96, 0.94) * (0.84 + 0.16 * fn), fur);
  s.base = mix(s.base, C_GOLD, clamp(pipe, 0.0, 1.0) * (1.0 - fur));
  glow = clamp(glow, 0.0, 1.6);
  s.base = mix(s.base, C_VIOLET, clamp(glow, 0.0, 1.0));
  s.emis = E_GLOW * glow * glowK + C_VIOLET * acc * 0.28;      // the accent holds a little light of its own, so it reads at night
  // Upper neckline.
  float neckSkin = aastep(neckTop, p.y) * (1.0 - sleeve);
  s.skin = clamp(max(skin, neckSkin), 0.0, 1.0) * (1.0 - fur);
  s.base = mix(s.base, C_SKIN, s.skin);
  s.emis *= 1.0 - s.skin;
  float rimK = pow(clamp(1.-abs(dot(normalize(cameraPosition-vW),N)),0.,1.),2.);
  s.emis += vec3(.043,.062,.119)*rimK*(1.-s.skin)*.64;
  float throat=smoothstep(1.433,1.5,p.y)*(1.-smoothstep(.042,.073,ax))*s.skin;
  float underChin=smoothstep(1.479,1.526,p.y+.075*ax)*throat;
  s.base*=1.-vec3(.039,.148,.11)*underChin;
  s.shadow-=1.15*throat*smoothstep(1.493,1.507,p.y+ax*.17);
  float clavicle=p.y-1.419-.19*ax+.009*gs(ax,.025);
  float roll=gs(clavicle,.0065)*smoothstep(.006,.035,ax)*(1.-smoothstep(.085,.121,ax))*front*s.skin;
  s.base*=1.-vec3(.023,.132,.094)*roll;
  s.base+=vec3(.063,.051,.036)*roll*gs(clavicle-.004,.0037);
  float warmEdges=smoothstep(.072,.18,ax);
  s.base*=1.-vec3(.006,.044,.035)*warmEdges*s.skin;
  gLine=mix(vec3(.104,.063,.208),vec3(.48,.195,.278),s.skin);
  gLineK=mix(.32,.57,s.skin);
  #ifdef OUTLINE
    // The bare shoulder and ribcage are a single surface. Drop the short
    // interior expansion that would ink the armpit like a separate joint.
    if(s.skin>.5&&p.y>1.305&&p.y<1.414&&ax>.104&&ax<.161&&p.z>.015&&N.y<-.08)gClip=.46;
  #endif    // the jaw's shadow on the neck
  // shade: the creases pull the cel shadow into themselves, and the dark of the suit is made to go properly dark in shade
  ao = clamp(ao, 0.0, 1.0) * (1.0 - s.skin * 0.45) * (1.0 - fur);
  s.shadow -= 0.55 * ao;
  float ndl = dot(N, uLightDir) + s.shadow;
  float litK = smoothstep(-0.02, 0.07, ndl);
  float paleK = max(max(white, sec) * (1.0 - light), fur);      // pale things keep more of their tone in shade
  s.base *= mix(1.0, mix(mix(0.6, 0.76, max(light, 0.5 * matte)), 1.0, litK), (1.0 - s.skin) * (1.0 - paleK * 0.55));
  s.base *= 1.0 - 0.3 * ao;
  gloss = mix(gloss, mix(0.38, 1.0, light), sec) * (1.0 - fur);      // the second colour: satin when it is the pale one, high gloss when it is the black
  coat = mix(coat, mix(0.06, 0.34, light), sec);
  s.spec = mix(mix(0.07, 0.3, gloss), 0.03, s.skin); s.gloss = mix(34.0, 70.0, gloss);
  s.spec *= 1.0 - 0.9 * matte * (1.0 - s.skin); gSoftSpec = matte * (1.0 - s.skin);      // wool, cotton and velvet take no cut highlight: a soft light on what faces it
  float metal = clamp(pipe, 0.0, 1.0) * (1.0 - s.skin) * (1.0 - fur);
  gMetal = metal * 0.7; s.spec = mix(s.spec, 0.85, metal);
  // Satin finish with a soft highlight on the porcelain trim.
  gReal = mix(0.55, 0.2, max(white, matte)) * (1.0 - s.skin) * (1.0 - metal) * (1.0 - fur); gRough = mix(0.5, 0.25, gloss); gF0 = 0.05; gAO = 1.0 - 0.5 * ao;
  gCoat = coat * (1.0 - s.skin) * (1.0 - metal) * (1.0 - fur) * (1.0 - matte);
  gH = (-0.0007 * clamp(pipe, 0.0, 1.0) + hgt) * (1.0 - s.skin * 0.7) + 0.0012 * fur * fn;
  return s;
}
`;
// The sheet of marks for the 刻印 cut: a long flower crest, its code, a scale with a number, the phases of
// the moon, a caption. White on black; the shader reads the red channel.
let markTex = null;
function markTexture() {
  if (markTex) return markTex;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 512);
  x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'center';
  const en = '"Chakra Petch", "Helvetica Neue", Arial, sans-serif';
  // 月藤紋. The right thigh's cylindrical UV island is about 1:3.
  // A tilted crescent above a falling wisteria raceme, drawn without font glyphs.
  x.save(); x.translate(128,46);x.scale(1,.319);x.rotate(-.31);
  const dot=(a,b,r)=>{x.beginPath();x.arc(a,b,r,0,2*Math.PI);x.fill();};
  dot(0,0,87);x.fillStyle='#000';dot(29,-24,77);x.fillStyle='#fff';
  const star=(a,b,w,h)=>{x.beginPath();x.moveTo(a,b-h);x.quadraticCurveTo(a+w*.11,b-h*.13,a+w,b);
    x.quadraticCurveTo(a+w*.11,b+h*.13,a,b+h);x.quadraticCurveTo(a-w*.11,b+h*.13,a-w,b);
    x.quadraticCurveTo(a-w*.11,b-h*.13,a,b-h);x.fill();};
  star(20,-13,29,48);dot(58,-55,8);dot(70,19,5);
  x.lineWidth=5;x.beginPath();x.arc(0,0,106,.11,4.14);x.stroke();
  x.rotate(.31);x.lineWidth=6;x.beginPath();x.moveTo(0,98);x.bezierCurveTo(47,252,-57,319,0,460);x.stroke();
  for(let j=0;j<6;j++)for(const side of [-1,1]){
    const y=130+52*j+side*8,a=13*Math.sin(1.05*j+.33),r=1-j*.098;
    x.save();x.translate(a,y);x.scale(side*r,r);x.rotate(-.18);
    x.beginPath();x.moveTo(6,0);x.bezierCurveTo(25,-4,67,4,72,66);x.quadraticCurveTo(25,55,6,0);x.fill();
    x.restore();
  }
  star(0,490,18,40);dot(0,559,8);x.restore();
  // (512,0) 512x128: the code
  x.textAlign = 'left'; x.font = `700 62px ${en}`; x.fillText('KGY-07', 524, 46); x.fillRect(524, 84, 300, 4); x.font = `600 24px ${en}`; x.fillText('LUNAR FRAME  07', 524, 108);
  // (512,128) 512x128: a scale and a number
  for (let i = 0; i < 22; i++) x.fillRect(524 + i * 15, 150, i % 4 === 0 ? 6 : 3, i % 4 === 0 ? 52 : 32);
  x.font = `700 44px ${en}`; x.fillText('02', 880, 176); x.font = `600 22px ${en}`; x.fillText('PHOTON LINE', 524, 232);
  // (0,256) 512x128: the phases of the moon
  for (let i = 0; i < 7; i++) { const cx = 44 + i * 70.5, cy = 318, r = 24; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, r, 0, 6.2832); x.stroke(); x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 6.2832); x.clip(); const k = 1 - Math.abs(i - 3) / 3; x.fillRect(cx - r, cy - r, r * 2 * k, r * 2); x.restore(); }
  // (0,384) 512x128: a caption
  x.font = `600 40px ${en}`; x.fillText('TSUKUYOMI DRIVE', 14, 432); x.fillRect(14, 470, 420, 5);
  markTex = new THREE.CanvasTexture(c);
  markTex.generateMipmaps = true; markTex.minFilter = THREE.LinearMipmapLinearFilter; markTex.magFilter = THREE.LinearFilter; markTex.anisotropy = 4; markTex.flipY = false; markTex.needsUpdate = true;
  return markTex;
}
// A second sheet, for the cuts made after: her seal, a crest, the names of two frames, a caption for 流線's yoke, a number.
let markTex2 = null;
function markTexture2() {
  if (markTex2) return markTex2;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 512);
  x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'center';
  const jp = '"Zen Kaku Gothic New", "Noto Sans JP", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif', en = '"Chakra Petch", "Helvetica Neue", Arial, sans-serif';
  const rr = (x0, y0, w, h, r) => { x.beginPath(); x.moveTo(x0 + r, y0); x.arcTo(x0 + w, y0, x0 + w, y0 + h, r); x.arcTo(x0 + w, y0 + h, x0, y0 + h, r); x.arcTo(x0, y0 + h, x0, y0, r); x.arcTo(x0, y0, x0 + w, y0, r); x.closePath(); };
  // (0,0) 256x256: a seal — 月華, cut out of a square
  rr(26, 26, 204, 204, 26); x.fill(); x.fillStyle = '#000'; x.font = `900 92px ${jp}`; x.fillText('月', 128, 82); x.fillText('華', 128, 174); x.fillStyle = '#fff';
  // (256,0) 256x256: a crest — a crescent in a ring
  x.lineWidth = 13; x.beginPath(); x.arc(384, 128, 100, 0, 6.2832); x.stroke();
  x.beginPath(); x.arc(384, 128, 70, 0, 6.2832); x.fill(); x.fillStyle = '#000'; x.beginPath(); x.arc(410, 114, 60, 0, 6.2832); x.fill(); x.fillStyle = '#fff';
  // (512,0) 512x128: 弧光's name, for the back of a thigh
  x.textAlign = 'left'; x.font = `700 66px ${en}`; x.fillText('ARC-LIGHT', 524, 50); x.fillRect(524, 92, 360, 4); x.font = `600 22px ${en}`; x.fillText('LUNAR FRAME / KOKOU  07', 524, 112);
  // (512,128) 512x128: her name, spaced wide, for the bands of what she trains in; a crescent closes it
  x.font = `700 70px ${en}`; x.textAlign = 'center'; 'KAGUYA'.split('').forEach((ch, i) => x.fillText(ch, 566 + i * 71, 194));
  x.beginPath(); x.arc(984, 192, 17, 0, 6.2832); x.fill(); x.fillStyle = '#000'; x.beginPath(); x.arc(992, 186, 15, 0, 6.2832); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'left';
  // (0,256) 512x128: 流線's yoke — the number and the caption the old 月鋼 carried there
  x.font = `700 62px ${en}`; x.fillText('K-07', 14, 304); x.fillRect(190, 286, 150, 8); x.fillRect(190, 306, 96, 8); x.font = `600 30px ${en}`; x.fillText('MOON RABBIT', 16, 356);
  // (512,256) 256x256: a number, for a shoulder
  x.textAlign = 'center'; x.font = `800 150px ${en}`; x.fillText('07', 640, 372); x.fillRect(566, 460, 148, 10);
  markTex2 = new THREE.CanvasTexture(c);
  markTex2.generateMipmaps = true; markTex2.minFilter = THREE.LinearMipmapLinearFilter; markTex2.magFilter = THREE.LinearFilter; markTex2.anisotropy = 4; markTex2.flipY = false; markTex2.needsUpdate = true;
  return markTex2;
}
const cache = new Map();
export const SUIT_VARIANT = ['suit', 'suit', 'suit', 'suit', 'knit', 'leather', 'santa', 'china', 'suit', 'suit', 'suit', 'gym'];      // which relief each outfit is built on
export function frameBodyGeometry(rig, h = 0.005, variant = 'suit', shape = null) {
  const key = h + ':' + variant + (shape ? ':' + JSON.stringify(shape) : '');
  if (cache.has(key)) return cache.get(key);
  const sdf = buildFrameBodySDF(rig, variant, shape ? { shape } : {});
  const t0 = performance.now();
  const mesh = meshSDF(sdf, [-0.62, -0.014, -0.215], [0.62, 1.61, 0.2], h);
  const t1 = performance.now();
  const sw = skinWeightsFromSDF(sdf, mesh, rig.bones.length, 0.05);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(sw.idx, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw.wts, 4));
  geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  console.log(`[frame body ${variant}] verts=${mesh.count} tris=${mesh.indices.length / 3} mesh=${(t1 - t0) | 0}ms weights=${(performance.now() - t1) | 0}ms`);
  cache.set(key, geo);
  return geo;
}
const v3 = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
// (pal.frameShape: the same figure in another build — the girths of frame_sculpt.js, 1 = Kaguya's. The two retainers carry
// slimmer thighs than hers; what is fitted over the body is cut from the same shape: frame_wear.js.)
export function buildFrameBody(rig, pal, lite = false) {
  // On the low preset this silhouette is normally well below portrait size.
  // A coarser SDF step removes a large amount of invisible interior tessellation
  // while keeping the high/portrait sculpt bit-for-bit unchanged.
  const src = frameBodyGeometry(rig, lite ? 0.0105 : 0.005, SUIT_VARIANT[pal.suitStyle | 0] || 'suit', pal.frameShape || null);
  const geo = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) geo.setAttribute(k, k === 'position' || k === 'normal' ? src.attributes[k].clone() : src.attributes[k]);
  geo.setIndex(src.index);
  const set = makeToonSet(FRAME_SURF_GLSL, { hero:true, skinning: true, bump: true, uniforms: { uSuitStyle: { value: pal.suitStyle || 0 }, uDecal: { value: markTexture() }, uDecal2: { value: markTexture2() }, C_DENIM: v3(pal.denim || [0.075, 0.09, 0.12]), C_SKIN: v3(pal.skin), C_BLACK: v3(pal.suit), C_WHITE: v3(pal.white), C_GOLD: v3(pal.gold), C_VIOLET: v3(pal.accent), E_GLOW: v3(pal.glow) } });
  const mats = applyToonSet(geo, set);
  const sm = new THREE.SkinnedMesh(geo, mats);
  sm.name = 'frame-body'; sm.frustumCulled = false;
  sm.bind(rig.skeleton, new THREE.Matrix4());
  return { mesh: sm, set };
}
