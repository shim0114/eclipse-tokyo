// 月鋼・改 — Kaguya's suit as one skin-tight piece: no cape, no skirts, no plates to hide the figure. What reads is the body
// itself (frame_sculpt.js) and the line work laid over it: seams that follow the form, so they describe it.
import { meshSDF } from '../core/sdf.js';
import { skinWeightsFromSDF } from './heroine_body.js';
import { makeToonSet, applyToonSet } from './toon.js';
import { buildFrameBodySDF, SHOULDER_HALF, KNIT, SHORTS, SANTA, CHINA, CHINA_GLSL, GYM } from './frame_sculpt.js';

export const FRAME_SHOULDER = SHOULDER_HALF;
const F = (v) => (+v).toFixed(5);

export const FRAME_SURF_GLSL = /* glsl */`
uniform vec3 C_SKIN, C_BLACK, C_WHITE, C_GOLD, C_VIOLET, E_GLOW, C_DENIM;
uniform float uSuitStyle;      // 2 宵藤 · 13 流線 · 3 刻印 · 7 華紋 · 8 波紋 · 9 弧光 (suits) · 4 私服 · 5 レザー · 6 サンタ · 11 トレーニング (clothes); 0, 1 and 10 are retired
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
// 回紋 — the key fret: a squared hook, six cells by five, repeated along u (v: 0..1 across the band). Far off it is one quiet band.
float fret(vec2 uv){
  float ix = floor(fract(uv.x) * 6.0), iy = floor(clamp(uv.y, 0.0, 0.999) * 5.0);
  float row = iy < 0.5 ? 1.0 : iy < 1.5 ? 29.0 : iy < 2.5 ? 21.0 : iy < 3.5 ? 17.0 : 31.0;
  float on = mod(floor(row / exp2(ix) + 0.001), 2.0);
  return mix(0.5, on, 1.0 - smoothstep(0.5, 1.3, fwidth(uv.x * 6.0))) * step(0.0, uv.y) * step(uv.y, 1.0);
}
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
// 盤扣 — a knotted frog across a closing: a cord, a ball knot at its middle, a small loop at each end. d: metres from its middle (x along it).
float frog(vec2 d){
  float cord = (1.0 - aastep(0.0012, abs(d.y))) * (1.0 - aastep(0.0125, abs(d.x)));
  return max(cord, max(1.0 - aastep(0.0033, length(d)), 1.0 - aastep(0.0025, length(vec2(abs(d.x) - 0.0125, d.y)))));
}
${CHINA_GLSL}
float segAA(vec2 q, vec2 a, vec2 b, float w){ vec2 pa = q - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return 1.0 - aastep(w, length(pa - ba * h)); }
float lattice(vec2 uv){ vec2 g = abs(fract(uv) - 0.5); float d = abs(g.x + g.y - 0.5); float w = fwidth(d) * 1.4 + 0.012; return 1.0 - smoothstep(w * 0.4, w, d); }
// One figure, seven things to wear. Four suits, drawn on it — 素 (one skin and a seam of light) · 二色 (the front cut like a
// leotard, the flanks and the outside of the thigh in a second colour and a higher gloss) · 流線 (the shoulders of the old 月鋼,
// pale inserts at the waist, a crescent of colour round each thigh) · 刻印 (short bars on the ribs, one stripe down a leg,
// lettering) — and three sets of clothes laid out as they were in the first game: 私服 (a knit top and a mini skirt) · レザー (a
// jacket open over a short top, hot pants) · サンタ. Of the clothes, what lies on the skin is drawn here; what stands off it — the
// skirts, the jacket, belts, straps, fur — is meshes of its own (frame_wear.js, heroine_santa.js).
// What all seven share is how the figure is shown: a hem placed where it narrows the waist and lengthens the leg, and the
// same shade in the same places — under the bust, down the belly, in the fold of the hip, under the seat.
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
  float gloss = 0.62, coat = 0.16, matte = 0.0, ao = 0.0, hgt = 0.0, tight = 1.0;      // tight: 0 where a skirt hangs over the body and hides its folds
  float thick = 0.0, lace = 0.0, laceSkin = 0.0;      // thick: cloth too heavy for the belly to show through; lace: thread over bare skin
  float ink = 0.0, sheer = 0.0;         // ink: lettering on a pale ground; sheer: cloth thin enough for the skin to show
  bool suit = st == 13 || st <= 3 || (st >= 7 && st <= 9);
  float fine = suit && st != 7 ? 1.0 : 0.0;      // (the fine creases of a tight suit; 華紋 is mostly skin)                    // a drawn-tight suit creases in fine lines at the joints; skin and ordinary cloth only shade there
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
  float tt = max(0.0, ax - 0.016), vy = 0.864 + 1.16 * tt + 2.4 * tt * tt, dv = p.y - vy;      // the fold of the hip: thigh root up to the hip bone
  float sole = isLeg ? 1.0 - aastep(0.016, p.y) : 0.0;
  float heel = isLeg ? (1.0 - aastep(-0.034, p.z)) * (1.0 - aastep(0.092, p.y)) * (1.0 - sole) : 0.0;
  float neckTop = 1.489;      // where the cloth ends on the neck
  // ================================================================= what she wears
  if (suit) {
    // ---- the suits. All of them: closed to the neck unless they say otherwise, a gold band at the wrist, a gold band at the ankle and a gold heel ----
    // the side seam: one line from the ankle to under the arm. (It was two — one reckoned round the leg, one across the flank —
    // and where the leg joins the hip they met a little apart and of two widths: a join that showed.)
    float sj = smoothstep(0.84, 0.96, p.y), seamZ = mix(lz + 0.05 * (ax - 0.09), 0.004 - 0.008 * smoothstep(1.1, 1.3, p.y), sj);
    float seam = isArm ? 0.0 : lineAA(p.z - seamZ, mix(0.0022, 0.0016, sj)) * step(mix(0.105, 0.62 * w, sj), ax) * band(0.15, 1.335, p.y);
    float spine = isTorso ? lineAA(p.x, 0.0017) * band(1.05, 1.345, p.y) * back : 0.0;
    if (isArm) pipe += band(0.476, 0.492, armT);
    if (isLeg) { if (st != 8) { pipe += band(0.128, 0.136, p.y); pipe = max(pipe, heel); } cloth = mix(cloth, base * 0.25, sole); }
    if (st == 13) {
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
          hgt -= 0.0005 * gs(ax, 0.0022) * front * band(0.9, 1.4, p.y);
          acc += lineAA(dv - 0.012, 0.0014) * front * step(0.018, ax) * step(ax, 0.78 * w) * step(p.y, 1.03);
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
    } else if (st == 2) {
      // 宵藤. A dark satin lapel cut in a shallow crescent below the collar. Its double edge is repeated
      // on the cuffs, the waist and the streamers. Keep the frame number on her right shoulder.
      plate = mix(plate, vec3(.77,.72,.94), .09);
      gloss = .43;
      coat = .10;
      thick = .85; tight = .28;
      if (isArm) {
        skin = 1.0 - aastep(.066, armT);
        white += band(.066,.114,armT);
        pipe += band(.066,.071,armT) + band(.111,.115,armT);
        float cuff = armT + .012 * cos(aa * 2.0);
        pipe += band(.112, .115, cuff) + band(.465, .469, armT);
        glow += .38 * band(.125,.129,cuff) + .42 * lineAA(aa,.045) * band(.128,.325,armT);
        cloth *= 1.0 - .22 * band(.132,.313,armT);
        white += band(0.335, 0.455, armT) * aastep(0.55, outer); pipe += (band(0.331, 0.335, armT) + band(0.455, 0.459, armT)) * aastep(0.5, outer);
        ink += dmark2(vec2(0.5 + aa / 0.95, (armT - 0.071) / 0.038), vec4(0.5, 0.5, 0.25, 0.5)) * step(p.x, 0.0) * step(0.0, outer);
      } else {
        if (isTorso) {
          float yk = mix(yokeY(ax, p.z) - .003 - .055 * p.x * front, 1.322, smoothstep(.086,.143,ax));
          float collar = p.y - 1.393;
          float strap = ax - .064 + .48 * collar;
          float strapK = lineAA(strap,.010) * front * (1.0 - aastep(1.462,p.y));
          float yoke = aastep(yk,p.y);
          skin = yoke * (1.0 - strapK);
          pipe += band(yk - .004, yk, p.y) + lineAA(abs(strap)-.008,.0015) * yoke * front;
          cloth = mix(cloth, mix(base,C_VIOLET,.21), band(1.248,yk,p.y));
          float under = p.y - yk + .015;
          acc += lineAA(under, .0023) * front;
          hgt += .0016 * gs(under - .012, .005);
          // Three blossoms climbing the left lapel echo the one on the shoulder plate.
          for (int k = 0; k < 3; k++) {
            vec2 centre = k == 0 ? vec2(.05,1.343) : k == 1 ? vec2(.03,1.329) : vec2(.063,1.323);
            vec2 blossom = p.xy - centre;
            float petal = .5 + .5 * cos(5.0 * atan(blossom.y, blossom.x) + .48 + float(k));
            float bloomD = length(blossom) - (.006 + .010 * sqrt(max(petal,0.0))) * (k == 0 ? 1.0 : .59);
            float bloom = (1.0 - aastep(0.0, bloomD)) * front;
            cloth = mix(cloth, mix(C_VIOLET, pale, .63), bloom * (.28 + .48 * petal));
            pipe += front * (lineAA(bloomD, .00085) + 1.0 - aastep(.002,length(blossom)));
          }
          // Satin panels run into the corset at the waist. The inlay under each edge changes with the blade's light.
          float dart = ax - (.038 + .046 * smoothstep(1.11,1.31,p.y));
          float panel = band(1.064,yk-.018,p.y);
          float sidePanel = aastep(.0,dart) * panel;
          cloth = mix(cloth, mix(cloth*.58, C_VIOLET,.10), sidePanel);
          float arcs = length(vec2(ax * .84, p.y-1.378));
          float braid = lineAA(arcs - .156, .0026) * front * panel;
          pipe += .8 * braid + .85 * lineAA(dart,.00165) * panel;
          glow += .42 * lineAA(dart + .009, .0016) * panel;
          hgt += .0008 * gs(dart, .0035) * panel + .00065 * braid;
          // A recessed placket and a seam tie the setting to both piping lines.
          float sigil = ax + abs(p.y-1.307) * .444;
          float moonSeal = band(.014,.01575,sigil) * front;
          pipe += moonSeal + lineAA(ax,.00137)*band(1.223,yk,p.y)*front;
          cloth *= 1.-.36*(1.-smoothstep(.012,.018,sigil))*front;
          hgt -= .00084*gs(sigil-.0129,.0026)*front;
          float t = (p.y - 1.13) / 0.115, e = w * (0.64 + 0.36 * t * t);
          sec += aastep(e, ax) * step(abs(t), 1.0) * .87;
          for (int k = 0; k < 4; k++) { float ys = 1.13 + (float(k) - 1.5) * 0.047, ts = (ys - 1.13) / 0.115, es = torsoW(ys) * (0.64 + 0.36 * ts * ts) - 0.014; acc += (1.0 - aastep(1.0, abs(ax - es) / 0.0055 + abs(p.y - ys) / 0.0095)) * front; }
          float beltY = p.y - 1.056 - .027 * p.x / max(.03, length(p.xz));
          float belt = lineAA(beltY,.014);
          sec *= smoothstep(.012,.018,beltY); glow *= 1.0 - belt; acc *= 1.0 - belt;
          cloth = mix(cloth, mix(vec3(.095,.075,.155), C_VIOLET, .28), belt);
          pipe += lineAA(abs(beltY)-.014,.0022);
          hgt += .002 * belt;
          hgt -= 0.0005 * gs(ax, 0.0022) * front * band(0.9, 1.4, p.y);
          float drape = p.y - .999 - .25*p.x;
          cloth = mix(cloth, mix(base,C_VIOLET,.18), band(.0,.066,drape));
          pipe += lineAA(drape,.0018);
          // The waist is bounded by the cut of the satin top and a wrapped obi.
          float silkEdge = 1.213 - .014 * cos(54.*ax) - .009 * p.x;
          float bandHeight=1.056+.027*p.x/max(length(p.xz),.03);
          float openSide = min(p.y-bandHeight-.017,silkEdge-p.y);
          float border=lineAA(openSide,.0026);
          float opening = aastep(.002,openSide);
          if(openSide>-.015){
            float threadK=.5+.5*cos(195.*p.x+52.*p.z);
            float welt=lineAA(openSide+.006+.003*threadK,.0012);
            pipe=mix(pipe,clamp(border+.81*welt,0.,1.),smoothstep(-.015,-.005,openSide));
            sec*=1.-opening; glow*=1.-opening; skin=max(skin,opening);
            hgt+=.00089*border;
          }
          float lapel=abs(p.x)-.069-.4*(p.y-1.24);
          float spray = sin(76.*p.x+9.*sin(27.*p.y));
          float pattern = band(1.225,yk-.021,p.y)*front*smoothstep(.03,.115,ax);
          cloth=mix(cloth,mix(vec3(.098,.092,.196),C_VIOLET,.29+.19*spray),pattern*.76);
          pipe+=pattern*.55*lineAA(lapel+.013*sin(42.*p.y),.0009);
          // Narrow fabric piping and the soft crease under the top.
          ao+=.27*gs(silkEdge-p.y-.004,.007)*skin;
          ao+=.19*gs(p.y-bandHeight-.021,.009)*skin;
        }
        if (p.y < 0.99 && p.y > 0.55) {
          float u = (p.y - 0.56) / 0.42, lc = 0.12 + 0.95 * sin(3.14159 * clamp(u, 0.0, 1.0)), tp = sin(3.14159 * clamp(u, 0.0, 1.0)), d1 = la - lc;
          acc += (1.0 - aastep(0.25 * tp, abs(d1 + 0.02))) * step(0.02, tp);
          sec += (1.0 - aastep(0.12 * tp, abs(d1 - 0.44))) * step(0.02, tp) * step(ax, 0.3);
          acc += lineAA(d1 + 0.38, 0.028) * tp;
          pipe += .85 * lineAA(d1 - .68,.025) * tp;
        }
        if (isLeg) {
          float kd = abs(ax - 0.09) / 0.03 + abs(p.y - 0.528) / 0.05, kg = (1.0 - aastep(1.0, kd)) * step(0.02, p.z);
          white += kg; dark += kg * (band(0.537, 0.5425, p.y) + band(0.5175, 0.523, p.y)) * step(abs(ax - 0.09), 0.011); pipe += band(0.8, 1.0, kd) * step(0.02, p.z);
          acc = max(acc, sole);
          float thighBand = p.y-.726-.025*sin(la+.6)-.029*p.x;
          float stocking=band(-.005,.077,thighBand);
          skin+=stocking*(.76+.08*cos(la*2.));
          pipe+=lineAA(thighBand+.012,.0025)+lineAA(thighBand-.082,.002);
          float boot = p.y - bootTop(p.z) + .012 * cos(la*2.0);
          pipe += lineAA(boot,.0028) + lineAA(boot + .011,.0014);
          glow += lineAA(la + .38,.045) * band(.143,.606,p.y) * .32;
          cloth *= 1.0 - .24 * (1.0-aastep(0.0,boot)); gloss += .23 * (1.0-aastep(0.0,boot));
        }
      }
    } else if (st <= 3) {
      // 刻印: a seam of light down each side; five short bars of the accent on the ribs; one stripe down her left leg from the
      // hip; and what is written on her — a wisteria crest down the right thigh, its code on the chest, a mark on the arm
      glow += seam + spine;
      if (isArm) {
        white += dmark(vec2((armT - 0.335) / 0.115, 0.5 + aa / 0.62), vec4(0.0, 0.75, 0.5, 0.25)) * step(0.0, p.x) * 0.92;
        white += dmark(vec2((armT - 0.33) / 0.125, 0.5 + aa / 0.56), vec4(0.0, 0.5, 0.5, 0.25)) * step(p.x, 0.0) * 0.92;
        acc += band(0.2, 0.2075, armT);
        vec2 em = vec2((armT - 0.135) / 0.03, aa / 0.46); float el = length(em);      // a crescent in a ring on the right arm
        white += (band(0.82, 1.0, el) + (1.0 - aastep(0.6, el)) * aastep(0.5, length(em - vec2(0.2, 0.16)))) * step(p.x, 0.0) * step(0.0, outer);
      } else {
        if (isTorso) {
          float sl = p.y + 0.2 * (ax - 0.62 * w), bars = 0.0;
          for (int k = 0; k < 5; k++) bars += band(1.2065 - float(k) * 0.0148, 1.215 - float(k) * 0.0148, sl);
          acc += bars * aastep(0.62 * w, ax) * step(-0.035, p.z);
          white += dmark(vec2((p.x - 0.024) / 0.1, (1.392 - p.y) / 0.025), vec4(0.5, 0.0, 0.5, 0.25)) * front * 0.92;
          white += band(0.04, 0.066, -p.x) * (band(1.376, 1.3795, p.y) + band(1.3685, 1.372, p.y)) * front;      // two ticks under her right collarbone
        }
        if (p.x > 0.0 && p.y < 0.99 && p.y > 0.555) {      // the stripe, on her left
          float lc = 0.86 - (0.9 - p.y) * 1.5, tp = smoothstep(0.555, 0.68, p.y) * smoothstep(0.99, 0.93, p.y);
          acc += (1.0 - aastep(0.21 * tp, abs(la - lc))) * step(0.02, tp);
          white += lineAA(la - lc + 0.34, 0.028) * tp;
        }
        if (isLeg) {
          float crest = dmark(vec2((la - .561) / .94, (.831 - p.y) / .208), vec4(0.,0.,.25,.5)) * step(p.x,0.);
          float lunar = smoothstep(.754,.776,p.y);
          pipe += crest*lunar;
          acc += .91*crest*(1.-lunar);
          white += .73*crest*(1.-lunar); hgt += .00059*crest;
          white += dmark(vec2(1.0 - (la + 0.3) / 0.88, (0.42 - p.y) / 0.05), vec4(0.5, 0.25, 0.5, 0.25)) * step(0.0, p.x) * 0.9;
        }
      }
    } else if (st == 7) {
      // 華紋 — a cheongsam in two pieces. Above: a cropped top, its collar standing closed at the throat, closing across her right
      // breast to under the arm on knotted frogs, a cap of sleeve, its hem under the breast with a key fret above it. Below:
      // a long skirt worn low on the hips and slit at each side to the hip bone — two sheets of cloth, before her and
      // behind (china_wear.js). Here: its band, and the cloth under the sheets. Before her that cloth ends on a line from
      // the top of the slit down to the fork, piped like the skirt's own edge: when a thigh comes out of the slit, that is
      // where the edge of the skirt lies across it. Behind, it covers the seat, inside the edge of the sheet.
      // Between top and skirt the waist is bare; so are the arms, and the legs where the slits open.
      // The silk is plain: the gold is the piping, the frogs and the fret. A bangle at each wrist, an anklet, low shoes.
      if (isArm) {
        float capS = 1.0 - aastep(${F(CHINA.cap)}, armT);
        skin = (1.0 - capS) * (1.0 - band(0.476, 0.492, armT)); pipe += band(${F(CHINA.cap - 0.003)}, ${F(CHINA.cap)}, armT);      // (the gold at the wrist is a bangle now)
      } else {
        float wy = ${F(CHINA.waist)} + ${F(CHINA.waistRise)} * smoothstep(0.02, 0.15, ax);
        float lowY = chinaUnder(ax, p.z), fore = smoothstep(-0.02, 0.02, p.z - ${F(CHINA.side)});
        float top = aastep(${F(CHINA.hem)}, p.y), yoke = aastep(lowY, p.y) * (1.0 - aastep(wy, p.y)), shoe = 1.0 - aastep(${F(CHINA.shoe)}, p.y);
        skin = (1.0 - top) * (1.0 - yoke) * (1.0 - shoe) * (1.0 - (isLeg ? band(0.128, 0.136, p.y) : 0.0));      // (and the gold at the ankle an anklet)
        // the top's hem, and the fret above it
        float fy = (p.y - ${F(CHINA.hem + 0.006)}) / 0.0135;
        pipe += (lineAA(p.y - ${F(CHINA.hem + 0.0017)}, 0.0017) + fret(vec2(atan(p.x, p.z + 0.02) * 9.549, fy)) * 0.9 + lineAA(p.y - ${F(CHINA.hem + 0.024)}, 0.0007)) * top * step(p.y, 1.26);
        // the skirt: its band (two lines of gold), and the piping of the edge before her
        pipe += (lineAA(p.y - (wy - 0.0016), 0.0016) + lineAA(p.y - (wy - 0.013), 0.0008)) * step(p.y, 1.1) * step(0.9, p.y);
        pipe += lineAA(p.y - (lowY + 0.0024), 0.0019) * max(fore, step(${F(CHINA.lap + 0.001)}, lowY)) * step(0.02, ax) * step(p.y, ${F(CHINA.slit + 0.004)}) * step(0.84, p.y);
        float fgS = frog(vec2((p.z - ${F(CHINA.side + 0.012)}) * 0.8, p.y - ${F(CHINA.slit + 0.0075)})) * step(0.15, ax);      // a knotted frog where the slit ends
        pipe += fgS; hgt += 0.0005 * clamp(fgS, 0.0, 1.0);
        ao += 0.2 * gs(p.y - (wy + 0.004), 0.004) * step(0.9, p.y) * step(p.y, 1.1) + 0.16 * gs(p.y - ${F(CHINA.hem - 0.004)}, 0.004);      // the shade a hem throws on the skin by it
        // under the skirt it is dark: the shade of the sheets on her, below where the cloth on her ends
        float hwS = chinaCut(p.y, 1.0 - fore);
        ao += 0.5 * smoothstep(lowY - 0.11, lowY - 0.004, p.y) * (1.0 - aastep(lowY + 0.004, p.y)) * (1.0 - smoothstep(hwS - 0.035, hwS - 0.012, ax)) * step(0.74, p.y);
        if (shoe > 0.5) pipe += lineAA(p.y - ${F(CHINA.shoe - 0.0016)}, 0.0016);
        thick = max(thick, yoke * 0.6); tight = 1.0 - 0.7 * yoke;      // (a skirt lies over the seat: it does not go into it)
      }
      if (isTorso) {
        float cb = 1.4525;                                                     // the collar: its base, its edge, and where its two ends meet
        pipe += lineAA(p.y - cb, 0.0016) + lineAA(p.y - 1.4868, 0.0011);
        dark += (1.0 - aastep(0.001, abs(p.x))) * band(cb, 1.489, p.y) * front;
        hgt += 0.0005 * aastep(cb, p.y);
        // the closing, and the frogs on it: one at the throat, two on the breast, two down the side
        float u = clamp(-p.x / 0.128, 0.0, 1.0), yc = cb - 0.028 * u - 0.066 * u * u, on = step(p.x, 0.0) * step(-0.128, p.x) * front;
        pipe += lineAA(p.y - yc, 0.0015) * on; hgt -= 0.0005 * gs(p.y - yc, 0.0022) * on;
        float sz = 0.004 - 0.008 * smoothstep(1.1, 1.3, p.y), right = step(p.x, 0.0) * step(0.62 * w, ax);
        pipe += lineAA(p.z - sz, 0.0015) * right * band(${F(CHINA.hem)}, 1.36, p.y);
        float fg = frog(vec2(p.x, p.y - cb)) * front;
        vec2 d1 = p.xy - vec2(-0.0461, 1.4339), d2 = p.xy - vec2(-0.0922, 1.3981);
        fg += (frog(vec2(dot(d1, vec2(-0.508, 0.861)), dot(d1, vec2(0.861, 0.508)))) + frog(vec2(dot(d2, vec2(-0.693, 0.721)), dot(d2, vec2(0.721, 0.693))))) * front * step(p.x, 0.0);
        for (int k = 0; k < 2; k++) fg += frog(vec2(p.z - sz, p.y - (1.305 - 0.06 * float(k)))) * right;
        pipe += fg; hgt += 0.0005 * clamp(fg, 0.0, 1.0);
        cloth += vec3(.083,.012,.025) * smoothstep(1.12,1.45,p.y) * front;
        white += .42 * fg;
      }
    } else if (st == 8) {
      // 波紋 — a suit that is worn as a kimono is. Her left side is laid over her right, the white of an under-collar inside the
      // two, and the throat left open between them; a broad obi at the waist, a cord round it and a crescent clasp on the cord,
      // its knot a flat drum behind; the skirt short, parting over her right thigh to show its lining, in the accent; below it
      // the leg sheer, to split-toed tabi and the thong of a sandal. Waves in gold: on the obi, climbing her left hip from the
      // hem, and on her left forearm. A crest on each breast.
      float obiTop = 1.186, obiBot = 1.036, cy0 = 1.468, sl = 0.106 / (cy0 - obiTop), cw = 0.0225;
      float hemY = 0.782 - 0.085 * p.x, dress = isArm ? 1.0 : aastep(hemY, p.y);
      float tabi = isLeg ? 1.0 - aastep(0.168, p.y) : 0.0;
      sheer = (1.0 - dress) * (1.0 - tabi);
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
        skin = mix(aastep(1.4585, p.y), open * (1.0 - innF), front);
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
          cloth = mix(cloth, oc, ob); gloss = mix(gloss, 0.35, ob); coat *= 1.0 - 0.6 * ob; thick = max(thick, ob * 0.85);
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
    } else {
      // 弧光 — drawn for the eye that follows her: what it sees is her back. Two long seams of light run down the front over the
      // breast to the waist and out again over the thigh, as a dress is cut to a figure (the lines lean in to the waist, and
      // the panels outside them are a duller black, so the middle is what catches the light); behind, two come down from the
      // shoulder blades to the small of the back, and over the seat a yoke dips to a point, with a curve under each side of it.
      // Asymmetry: one stripe of the accent down the back of her left leg; her frame's name down the back of the right thigh.
      float fl = isLeg ? smoothstep(0.1, 0.3, sin(la)) : front, bl = isLeg ? smoothstep(-0.1, -0.3, sin(la)) : back;
      if (isArm) {
        glow += lineAA(aa, 0.03) * step(0.5, outer) * band(0.07, 0.455, armT) * 0.9;
        white += dmark2(vec2(0.5 + aa / 0.95, (armT - 0.03) / 0.064), vec4(0.5, 0.5, 0.25, 0.5)) * step(p.x, 0.0) * step(0.0, outer) * 0.92;
      } else {
        float xp = p.y > 1.12 ? 0.046 + 0.052 * smoothstep(1.12, 1.41, p.y) : 0.046 + 0.046 * smoothstep(1.12, 0.86, p.y);
        float yk = 0.992 + 0.052 * pow(smoothstep(0.0, 0.17, ax), 1.25);
        float xb = 0.034 + 0.07 * smoothstep(1.1, 1.4, p.y);
        float pl = lineAA(ax - xp, 0.0013) * fl * smoothstep(0.555, 0.62, p.y) * (1.0 - smoothstep(1.385, 1.41, p.y));
        float pb = lineAA(ax - xb, 0.0013) * bl * aastep(yk, p.y) * (1.0 - smoothstep(1.375, 1.4, p.y)) * (isTorso ? 1.0 : 0.0);
        float yoke = lineAA(p.y - yk, 0.0014) * bl * (1.0 - smoothstep(0.15, 0.19, ax)) * step(0.86, p.y);
        float ys = 0.838 + 5.2 * pow(max(ax - 0.045, 0.0), 2.0), lift = lineAA(p.y - ys, 0.0014) * bl * smoothstep(0.035, 0.06, ax) * (1.0 - smoothstep(0.15, 0.2, ax)) * step(p.y, 0.95);
        float high = lineAA(dv - 0.012, 0.0014) * front * step(0.018, ax) * step(p.y, 1.05) * (1.0 - smoothstep(0.7 * w, 0.9 * w, ax));
        // the breast: one line under both, close under the fold, dipping under each and rising between them and out to the
        // side — it draws what the black hides, the lower edge of each breast; and a gem where it rises in the middle
        float du = (ax - 0.074) / 0.074, yu = (ax < 0.074 ? 1.210 + 0.03 * du * du : 1.210 + 0.092 * pow(abs(du), 1.7));
        float under9 = lineAA(p.y - yu, 0.0013) * front * (1.0 - smoothstep(0.128, 0.15, ax)) * (isTorso ? 1.0 : 0.0);
        vec2 gq = vec2(p.x, p.y - 1.2425); float gd = abs(gq.x) / 0.0075 + abs(gq.y) / 0.0125, gem = (1.0 - aastep(1.0, gd)) * front * (isTorso ? 1.0 : 0.0);
        pipe += band(1.0, 1.32, gd) * front * (isTorso ? 1.0 : 0.0); acc += gem; under9 *= 1.0 - (1.0 - aastep(1.32, gd));
        hgt -= 0.0004 * gs(p.y - yu, 0.0022) * front * (1.0 - smoothstep(0.128, 0.15, ax)) * (isTorso ? 1.0 : 0.0);
        glow += pl + pb + yoke + lift + high + under9;
        hgt -= 0.0005 * (gs(ax - xp, 0.002) * fl * step(0.56, p.y) * step(p.y, 1.4) + gs(ax - xb, 0.002) * bl * step(yk, p.y) * step(p.y, 1.39));
        float side = max(aastep(xp, ax) * fl, aastep(xb, ax) * bl * step(yk, p.y)) * step(0.56, p.y);
        cloth *= 1.0 - 0.2 * side; gloss = mix(0.9, 0.3, side); coat = mix(0.24, 0.06, side);
        float cup = front * aastep(yu, p.y) * (1.0 - aastep(1.372, p.y)) * (1.0 - aastep(0.15, ax)) * (isTorso ? 1.0 : 0.0);      // over the breast the black is at its wettest
        gloss = mix(gloss, 0.97, cup * (1.0 - side)); coat = mix(coat, 0.34, cup * (1.0 - side));
        if (isLeg) {
          white += dmark2(vec2((0.81 - p.y) / 0.225, (p.x + 0.116) / 0.045), vec4(0.5, 0.0, 0.5, 0.25)) * bl * step(p.x, 0.0) * 0.92;
          float stripe = (1.0 - aastep(0.055, abs(la + 1.5708))) * step(0.0, p.x) * smoothstep(0.2, 0.26, p.y) * (1.0 - smoothstep(0.8, 0.845, p.y));
          acc += stripe * (1.0 - band(0.505, 0.545, p.y));
          acc = max(acc, sole);
        }
      }
    }
  } else if (st == 11) {
    // ---- トレーニング: what she trains in. A sports top — scooped at the neck, cut in at the arm, on a broad band under the breast —
    // and short tight shorts on another broad band; both bands carry her name, over and over. A band of towelling at each
    // wrist, a pair of trainers. Everything else is skin. The cloth is a matt jersey in one colour, with nothing on it but
    // its seams: two flat ones down each side of the shorts, and a notch in each hem ----
    neckTop = 9.0;
    vec3 jersey = C_BLACK * mix(1.9, 0.9, light) + vec3(0.016, 0.016, 0.02) * (1.0 - light);
    float tex = vnoise(p.xy * 1700.0) * 0.03;
    if (isArm) {
      float wb = band(${F(GYM.wrist)}, 0.493, armT);
      skin = 1.0 - wb; sec += wb; acc += band(0.4765, 0.4805, armT); hgt += 0.0005 * wb; matte = wb; gloss = 0.1; coat = 0.0;
    } else {
      float lo = 1.3 + 0.052 * smoothstep(-0.025, 0.025, p.z), kn = smoothstep(0.0, 0.066, ax), nk = lo + (1.472 - lo) * kn * kn;
      float ah = 0.098 + 0.09 * smoothstep(1.405, 1.3, p.y);
      float bra = aastep(${F(GYM.band)}, p.y) * (1.0 - aastep(nk, p.y)) * (1.0 - aastep(ah, ax)) * (isTorso ? 1.0 : 0.0);
      float hemG = ${F(GYM.hem)} + ${F(GYM.sideRise)} * smoothstep(0.03, 0.19, ax);
      float notch = (1.0 - aastep(0.34 * clamp(1.0 - (p.y - hemG) / 0.026, 0.0, 1.0), abs(la))) * step(p.y, hemG + 0.026);      // a notch in the hem, at the outside of the thigh
      float shorts = aastep(hemG, p.y) * (1.0 - aastep(${F(GYM.waist)}, p.y)) * (1.0 - notch);
      float shoe = isLeg ? 1.0 - aastep(${F(GYM.shoe)}, p.y) : 0.0;
      float bandT = band(${F(GYM.band)}, ${F(GYM.bandTop)}, p.y) * bra, bandW = band(${F(GYM.waistBot)}, ${F(GYM.waist)}, p.y) * shorts;
      skin = (1.0 - bra) * (1.0 - shorts) * (1.0 - shoe);
      cloth = jersey * (1.0 + tex); gloss = 0.14; coat = 0.0; matte = 0.85 * (bra + shorts);
      thick = max(thick, shorts * 0.7 + bandT);
      // the two bands: paler, ribbed a little, and her name round them
      sec += bandT + bandW;
      // (round the body the name always runs the way it is read from outside; where one copy ends and the next begins nothing is drawn)
      float ang = atan(p.x, p.z + 0.02) / 6.28318, u5 = fract(ang * 5.0 + 0.5), u6 = fract(ang * 6.0 + 0.5);
      ink += dmark2(vec2(u5, (${F(GYM.bandTop - 0.0045)} - p.y) / ${F(GYM.bandTop - GYM.band - 0.009)}), vec4(0.5, 0.25, 0.5, 0.25)) * bandT * step(0.025, u5) * step(u5, 0.975);
      ink += dmark2(vec2(u6, (${F(GYM.waist - 0.0045)} - p.y) / ${F(GYM.waist - GYM.waistBot - 0.009)}), vec4(0.5, 0.25, 0.5, 0.25)) * bandW * step(0.025, u6) * step(u6, 0.975);
      hgt += 0.0005 * (bandT + bandW);
      // edges: the neck and the armhole are bound; the hems are turned
      float bind = (band(nk - 0.0055, nk, p.y) + band(ah - 0.0055, ah, ax) * step(1.3, p.y)) * bra * (1.0 - bandT);
      cloth = mix(cloth, jersey * 0.72, bind);
      cloth = mix(cloth, jersey * 0.74, band(hemG, hemG + 0.007, p.y) * shorts);
      // seams: two flat ones down each side of the shorts; one down each side of the top
      float flat_ = (lineAA(p.z - (lz + 0.014), 0.0009) + lineAA(p.z - (lz - 0.012), 0.0009)) * step(0.1, ax) * shorts * (1.0 - bandW);
      flat_ += lineAA(p.z - 0.004, 0.0009) * step(0.62 * w, ax) * bra * (1.0 - bandT);
      cloth = mix(cloth, jersey * 1.5 + vec3(0.02), clamp(flat_, 0.0, 1.0) * 0.55);
      // what a hem does to the skin beside it
      ao += 0.2 * (gs(p.y - ${F(GYM.band - 0.004)}, 0.004) * (isTorso ? 1.0 : 0.0) + gs(p.y - ${F(GYM.waist + 0.004)}, 0.004) * step(0.9, p.y) + gs(p.y - (hemG - 0.004), 0.004) * step(p.y, 0.9) * step(0.7, p.y) * (1.0 - notch));
      if (shoe > 0.5) {
        // trainers: pale, a dark sole, a stripe of the accent down the side, laces over the instep, a short sock above
        sec += 1.0; matte = 0.4; gloss = 0.3;
        float sock = band(${F(GYM.shoe - 0.022)}, ${F(GYM.shoe)}, p.y);
        cloth = mix(cloth, jersey, sock); sec *= 1.0 - sock;
        acc += (1.0 - aastep(0.0055, abs((p.z - 0.02) * 0.62 + (p.y - 0.09) * 0.78))) * step(0.098, ax) * band(0.04, 0.135, p.y);      // the stripe, on the outside
        dark += lineAA(p.y - (0.03 + 0.012 * smoothstep(0.05, 0.12, p.z)), 0.0011) * 0.55 + lineAA(p.z - 0.098, 0.0011) * step(p.y, 0.05) * 0.5;      // where the upper meets the sole; the toe cap
        float lace = 0.0; for (int k = 0; k < 4; k++) lace += lineAA(p.y - (0.062 + float(k) * 0.019) - (p.z - 0.05) * 0.55, 0.0013);
        dark += lace * step(0.03, p.z) * step(abs(ax - 0.092), 0.017) * step(p.y, 0.15) * 0.7;
        cloth = mix(cloth, vec3(0.03), max(sole, 1.0 - aastep(0.02, p.y))); sec *= 1.0 - max(sole, 1.0 - aastep(0.02, p.y));
      }
    }
  } else if (st == 4) {
    // ---- 私服, laid out as it was: a ribbed knit top, high at the neck and cut in at the shoulders, over a black flared mini
    // (a mesh of its own); black tights; ankle boots; a black band at each wrist ----
    vec3 ink = vec3(0.028, 0.028, 0.036);
    gloss = 0.06; coat = 0.0; matte = 1.0; neckTop = ${F(KNIT.neck)};
    if (isArm) { skin = 1.0 - aastep(${F(KNIT.wrist)}, armT); cloth = ink * 1.15; }
    else if (p.y > ${F(KNIT.waist)}) {
      float e = mix(0.4, 0.138 - 0.08 * smoothstep(1.408, 1.472, p.y), smoothstep(1.33, 1.375, p.y));
      float top = 1.0 - aastep(e, ax);
      float ph = atan(p.x, p.z + 0.018) * 73.0, rb = cos(ph) * (1.0 - smoothstep(0.4, 1.6, fwidth(ph)));
      float ky = p.y * 1350.0, kn = sin(ky) * (1.0 - smoothstep(0.5, 1.8, fwidth(ky)));
      cloth = C_WHITE * (0.93 + 0.06 * rb + 0.009 * kn);
      cloth *= 1.0 - 0.1 * band(e - 0.004, e, ax) * step(1.378, p.y) - 0.07 * band(1.455, ${F(KNIT.neck)}, p.y);      // the bound armhole, the turn of the collar
      // drawn across the bust a knit opens: a shade paler along the fullest line, the ribs lying flatter there
      float open = gs(p.y - 1.285, 0.04) * smoothstep(0.09, 0.03, abs(ax - 0.074)) * front;
      cloth *= 1.0 + 0.07 * open;
      skin = 1.0 - top; hgt += 0.00013 * rb * top * (1.0 - 0.6 * open);
    } else {
      float ndv = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
      vec3 tights = mix(ink, C_SKIN * vec3(0.6, 0.5, 0.5), 0.05 + 0.27 * pow(ndv, 1.7));      // thin where the leg faces you, close at its edges: the leg reads round
      float boot = 1.0 - aastep(${F(KNIT.boot)}, p.y);
      cloth = mix(tights, vec3(0.032, 0.03, 0.035), boot); gloss = mix(0.35, 0.75, boot); matte = 0.0; coat = 0.14 * boot;
      cloth *= 1.0 + 0.6 * band(${F(KNIT.boot - 0.007)}, ${F(KNIT.boot)}, p.y);
      cloth = mix(cloth, vec3(0.012), max(sole, heel));
      ao += 0.42 * smoothstep(0.655, 0.715, p.y) * (1.0 - smoothstep(0.86, 0.9, p.y));      // the skirt's shadow on the thighs
    }
  } else if (st == 5) {
    // ---- レザー, laid out as it was: a cropped leather jacket (a mesh of its own) open over a ribbed top that stops above the
    // waist; hot pants under a belt; one strap round a thigh; ankle boots. The waist is bare between two hems ----
    vec3 lea = C_BLACK * 0.8 + vec3(0.004);
    neckTop = 9.0;
    if (isArm) { float sl = 1.0 - aastep(0.48, armT); skin = 1.0 - sl; cloth = lea; gloss = 0.7; coat = 0.2; thick = 1.0; }
    else if (p.y < ${F(SHORTS.waist)}) {
      float edge = ${F(SHORTS.hem)} + ${F(SHORTS.sideRise)} * smoothstep(0.03, 0.19, ax) + ${F(SHORTS.frontRise)} * smoothstep(-0.03, 0.08, p.z);
      float jean = aastep(edge, p.y), boot = 1.0 - aastep(${F(SHORTS.boot)}, p.y);
      skin = (1.0 - jean) * (1.0 - boot); thick = jean;
      // charcoal denim: a twill, darker down the side and paler where the thigh has worn it (both narrow the hip to the eye)
      float dg = (p.x + p.y * 0.72) * 1900.0, thread = sin(dg) * (1.0 - smoothstep(0.6, 1.7, fwidth(dg)));
      float sideD = smoothstep(0.1, 0.15, ax) * (1.0 - smoothstep(0.018, 0.07, p.z));
      float taper = smoothstep(0.04, 0.08, ax - 0.13 * (1.04 - p.y));
      vec3 den = mix(C_DENIM, C_DENIM * 0.38, sideD * 0.82);
      den = mix(den, C_DENIM * 1.45 + vec3(0.018), taper * front * 0.42);
      den *= 0.98 + thread * 0.02 + vnoise(p.xy * 1450.0) * 0.018;
      den *= 1.0 - 0.18 * band(${F(SHORTS.band)}, ${F(SHORTS.waist)}, p.y);
      float dashX = smoothstep(0.28, 0.38, fract(p.x * 340.0)), dashY = smoothstep(0.28, 0.38, fract(p.y * 330.0));
      float stitch = (lineAA(p.y - ${F(SHORTS.band + 0.005)}, 0.00065) + lineAA(p.y - ${F(SHORTS.waist - 0.006)}, 0.00065)) * dashX * 0.4;
      stitch += lineAA(ax - 0.009, 0.00065) * band(0.968, ${F(SHORTS.band)}, p.y) * front * dashY * 0.35;                                  // the fly
      stitch += lineAA(p.z + 0.008, 0.001) * step(0.105, ax) * band(edge + 0.018, ${F(SHORTS.band)}, p.y) * 0.3;                             // the side seam
      stitch += (lineAA(p.y - (1.038 - 0.2 * ax), 0.001) * dashX + lineAA(p.x, 0.0012) * band(edge + 0.012, 1.038, p.y) * dashY) * back * 0.4;      // the yoke, the seat seam
      stitch += lineAA(ax - (0.062 + 0.16 * (1.035 - p.y)), 0.001) * band(edge + 0.02, 1.04, p.y) * front * 0.42;                            // a dart each side, pointing at the hip bone
      den = mix(den, vec3(0.34, 0.38, 0.45), clamp(stitch, 0.0, 1.0));
      den = mix(den, C_DENIM * 0.48, band(edge, edge + 0.012, p.y) * 0.85);                                                                   // the turned hem
      den = mix(den, vec3(0.39, 0.42, 0.48), lineAA(p.y - (edge + 0.009), 0.00065) * smoothstep(0.28, 0.38, fract(p.x * 420.0)) * 0.65);
      hgt += thread * 0.00004 * jean;
      vec3 bootC = lea * (1.0 - 0.45 * (1.0 - smoothstep(0.018, 0.025, p.y))) * (1.0 - 0.4 * lineAA(p.y - 0.239, 0.0012));
      float zip = lineAA(ax - 0.117, 0.0013) * band(0.09, 0.226, p.y) * step(-0.022, p.z) * boot; pipe += zip * 0.6;
      cloth = mix(den, bootC, boot); gloss = mix(0.12, 0.75, boot); coat = 0.2 * boot; matte = 0.75 * (1.0 - boot);
    } else {
      float neck = mix(1.438, 1.388 + 0.05 * smoothstep(0.025, 0.085, ax), front);
      float top = band(${F(SHORTS.tankHem)}, neck, p.y) * (1.0 - smoothstep(0.136, 0.168, ax));
      // where the jacket lies ON her (everything but the opening in front, and her neck) the body is the jacket's lining:
      // nothing pale can show at a seam. Under the bust's fullest line the jacket hangs clear of her in front and at the
      // sides (frame_wear.js): there the body is the ribbed top again, which is what shows in the gap under the hem.
      float gy = p.y, gapA = gy < 1.287 ? 0.64 : gy < 1.33 ? mix(0.64, 0.68, (gy - 1.287) / 0.043) : gy < 1.421 ? mix(0.68, 0.55, (gy - 1.33) / 0.091) : 0.5;
      float under = step(gapA + 0.09, atan(ax, p.z + 0.008)) * band(${F(SHORTS.tankHem + 0.012)}, 1.452, p.y) * (1.0 - smoothstep(1.405, 1.43, p.y) * (1.0 - smoothstep(0.05, 0.064, ax)));
      under *= 1.0 - (1.0 - smoothstep(1.24, 1.268, p.y)) * smoothstep(-0.045, -0.005, p.z);
      float ph = p.x * 570.0, rb = cos(ph) * (1.0 - smoothstep(0.5, 1.8, fwidth(ph)));
      cloth = C_WHITE * (0.95 + rb * 0.045);
      cloth *= 1.0 - 0.1 * clamp(lineAA(p.y - (neck - 0.003), 0.0022) + lineAA(p.y - ${F(SHORTS.tankHem + 0.006)}, 0.0025), 0.0, 1.0);      // its bound edges
      skin = 1.0 - top; hgt += 0.00006 * rb * top; gloss = 0.1; coat = 0.0; matte = 1.0;
      cloth = mix(cloth, lea * 0.7, under); skin *= 1.0 - under; thick = under;
    }
  } else {
    // ---- サンタ, laid out as it was: velvet off the shoulders, with sleeves to below the elbow; a choker; bloomers and net
    // tights; boots. The skirt, the belt, every band of fur and the pom-poms are a mesh of their own (heroine_santa.js) ----
    float nap = vnoise(vec2(p.x * 520.0 + p.z * 310.0, p.y * 190.0));
    vec3 velvet = C_BLACK * 1.08 * (0.9 + 0.1 * nap);
    neckTop = 9.0; gloss = 0.04; coat = 0.0; matte = 1.0; thick = 0.75;
    if (isArm) {
      float sl = (1.0 - aastep(${F(SANTA.sleeve)}, armT)) * (1.0 - aastep(${F(SANTA.neck)}, p.y));
      float gather = smoothstep(0.3, 0.39, armT) * (0.5 + 0.5 * cos(aa * 9.0));      // the sleeve gathered into its cuff
      cloth = velvet * (1.0 - gather * 0.16); skin = 1.0 - sl;
    } else if (p.y > ${F(SANTA.waist)}) {
      float dr = 1.0 - aastep(${F(SANTA.neck)}, p.y);
      float seamX = 0.05 + (1.32 - p.y) * 0.035, seam = (1.0 - aastep(0.0011, abs(ax - seamX))) * band(${F(SANTA.waist)}, 1.33, p.y);      // two seams down the bodice, shaping it to the waist
      cloth = velvet * mix(0.9, 1.05, smoothstep(1.1, 1.34, p.y)) * (1.0 - seam * 0.22); hgt += ((nap - 0.5) * 0.00003 - seam * 0.00012) * dr;
      skin = 1.0 - dr;
      float choker = band(1.468, 1.484, p.y) * (1.0 - aastep(0.075, ax));
      cloth = mix(cloth, vec3(0.04, 0.034, 0.045), choker); skin *= 1.0 - choker;
    } else {
      float bloom = aastep(${F(SANTA.bloom)}, p.y), boot = 1.0 - aastep(${F(SANTA.boot)}, p.y);
      float la2 = atan(p.x - sign(p.x) * 0.091, p.z + 0.008);
      float net = lattice(vec2(la2 / 6.28318 * 46.0, p.y * 98.0)), welt = band(${F(SANTA.bloom - 0.014)}, ${F(SANTA.bloom)}, p.y);
      laceSkin = (1.0 - bloom) * (1.0 - boot); lace = max(net, welt) * laceSkin;
      skin = laceSkin; thick = max(bloom, boot);
      vec3 leather = vec3(0.045, 0.04, 0.05);
      cloth = mix(C_WHITE * 0.9, leather, boot); gloss = mix(0.05, 0.8, boot); coat = 0.3 * boot; matte = 1.0 - boot;
      cloth = mix(cloth, leather * 0.5, max(sole, heel));
    }
  }
  // ================================================================= the shapes of shade a figure carries, whatever she wears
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
    ao += 0.7 * smoothstep(0.03, 0.004, ax) * smoothstep(0.56, 0.66, p.y) * (1.0 - 0.8 * smoothstep(0.76, 0.85, p.y)) * tight;      // where the legs meet
    ao += 0.6 * back * smoothstep(0.03, 0.0, abs(p.y - 0.868)) * smoothstep(0.17, 0.05, ax) * tight;                                // under the seat
    hgt -= 0.0008 * back * gs(p.y - 0.868, 0.008) * smoothstep(0.17, 0.05, ax) * tight;
  } else {
    float bx = abs(ax - 0.071);
    ao += 0.16 * smoothstep(1.236, 1.218, p.y) * smoothstep(1.196, 1.218, p.y) * smoothstep(0.086, 0.024, bx) * front;      // under each breast
    // between them: a suit is drawn into the cleft; ordinary cloth spans it, and only shades a little there
    ao += 0.45 * smoothstep(0.016, 0.0, ax) * band(1.25, 1.34, p.y) * front * (1.0 - 0.6 * skin) * max(fine, skin);
    ao += 0.16 * gs(ax, 0.014) * smoothstep(1.235, 1.275, p.y) * (1.0 - smoothstep(1.3, 1.35, p.y)) * front * (1.0 - fine) * (1.0 - skin);
    // the belly: the long hollow down its middle, deepest above the navel and only a trace below it
    float upper = smoothstep(1.114, 1.14, p.y) * (1.0 - smoothstep(1.195, 1.25, p.y));
    float lower = smoothstep(0.985, 1.03, p.y) * (1.0 - smoothstep(1.082, 1.102, p.y));
    float soft = (1.0 - 0.55 * matte * (1.0 - skin)) * (1.0 - thick);      // (through a knit it only just shows; through denim or velvet not at all)
    ao += (0.5 * upper + 0.2 * lower) * gs(ax, 0.007) * front * soft;
    hgt -= (0.0012 * upper + 0.0005 * lower) * gs(ax, 0.011) * front * soft;
    hgt += 0.0004 * gs(ax - 0.034, 0.02) * upper * front * soft;
    vec2 nv = vec2(p.x, p.y - 1.108);      // the navel: a short upright slit in a shallow hollow
    float nh = exp(-dot(nv / vec2(0.0085, 0.0135), nv / vec2(0.0085, 0.0135))), ns = exp(-dot(nv / vec2(0.0027, 0.0085), nv / vec2(0.0027, 0.0085)));
    ao += (0.34 * nh + 0.62 * ns) * front * soft; hgt -= (0.0012 * nh + 0.0009 * ns) * front * soft;
    float sx = 0.06 + 0.012 * smoothstep(1.16, 1.03, p.y);      // the outer edges of the belly and the arch of the ribs
    ao += 0.15 * gs(ax - sx, 0.011) * smoothstep(1.03, 1.07, p.y) * (1.0 - smoothstep(1.17, 1.215, p.y)) * front * (1.0 - thick);
    ao += 0.13 * gs(p.y - (1.228 - 0.62 * ax), 0.012) * smoothstep(0.012, 0.03, ax) * (1.0 - smoothstep(0.07, 0.098, ax)) * front * (1.0 - thick);
    ao += 0.55 * smoothstep(0.012, 0.0, ax) * band(0.88, 1.0, p.y) * back * tight;      // the cleft of the seat
    ao += 0.3 * smoothstep(0.02, 0.0, ax) * band(1.06, 1.4, p.y) * back;                // the furrow of the spine
    ao += 0.2 * gs(ax - 0.048, 0.012) * gs(p.y - 1.045, 0.014) * back;                  // the dimples over the hips
    ao += 0.25 * skin * gs(p.y - (1.428 - 0.1 * ax), 0.006) * band(0.02, 0.12, ax) * front;      // bare: the shade under the collarbone
  }
  // the hips in front: the fold where the thigh meets the body, and what tight cloth does there
  if (!isArm && p.y > 0.8 && p.y < 1.08) {
    float w2 = torsoW(max(p.y, 0.9)), inHip = (1.0 - smoothstep(0.68 * w2, 0.9 * w2, ax)) * front * tight, off = smoothstep(0.01, 0.028, ax);
    ao += 0.62 * gs(dv, 0.0042) * inHip * off * (1.0 - thick);
    ao += 0.3 * smoothstep(-0.036, 0.0, dv) * step(dv, 0.0) * inHip * off;
    ao += 0.27 * (1.0 - smoothstep(0.0, 0.052, dv)) * step(0.0, dv) * smoothstep(0.022, 0.07, ax) * inHip;
    hgt -= 0.0014 * gs(dv, 0.0065) * inHip * off * (1.0 - thick);
    float heavy = thick * inHip * off;      // denim: the same fold, as cloth of some weight takes it
    cloth *= 1.0 - 0.5 * gs(dv, 0.008) * heavy; cloth += vec3(0.03, 0.034, 0.042) * gs(dv - 0.017, 0.008) * heavy;
    hgt -= 0.0009 * gs(dv, 0.01) * heavy;
    float smile = gs(p.y - (0.921 + 2.2 * ax * ax), 0.0032) * (1.0 - smoothstep(0.03, 0.062, ax)) * front;
    vec2 cc = vec2(ax, p.y - 0.857); float cr = length(cc), ca = atan(cc.y, cc.x);
    float whisk = gs((ca - 0.3) * cr, 0.0026) * smoothstep(0.034, 0.046, cr) * (1.0 - smoothstep(0.06, 0.085, cr)) * front;
    float folds = (0.55 * smile + 0.6 * whisk) * tight * (1.0 - skin);
    ao += 0.1 * folds; hgt -= 0.00045 * folds;
  }
  // ================================================================= put together
  float wv = (p.x + p.y * 1.2) * 2050.0;
  cloth *= 1.0 + sin(wv) * (1.0 - smoothstep(0.5, 1.6, fwidth(wv))) * 0.008 * (1.0 - matte);
  sec = clamp(sec, 0.0, 1.0); white = clamp(white, 0.0, 1.0); acc = clamp(acc, 0.0, 1.0); fur = clamp(fur, 0.0, 1.0);
  if (sheer > 0.0) {      // thin where it faces you, close at its edges: the limb under it reads round
    float ndv = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
    cloth = mix(cloth, mix(vec3(0.028, 0.028, 0.036), C_SKIN * vec3(0.62, 0.5, 0.5), 0.07 + 0.4 * pow(ndv, 1.6)), sheer); gloss = mix(gloss, 0.32, sheer); coat *= 1.0 - sheer;
  }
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
  // skin: above the neck of whatever she wears, and wherever the clothes leave her bare
  float neckSkin = aastep(neckTop, p.y) * (1.0 - sleeve);
  s.skin = clamp(max(skin, neckSkin), 0.0, 1.0) * (1.0 - fur);
  s.base = mix(s.base, C_SKIN, s.skin);
  if(st==2 && isTorso && p.y>1.071 && p.y<1.219){
    float pit=gs(ax,.005)*gs(p.y-1.108,.008);
    float hollow=gs(ax,.011)*gs(p.y-1.113,.013);
    s.base*=1.-s.skin*front*vec3(.21,.42,.38)*(pit+.28*hollow);
    s.base*=1.-vec3(.007,.073,.056)*s.skin*smoothstep(.045,.105,ax);
  }
  s.emis *= 1.0 - s.skin;
  // net tights: the skin seen through them is a tone warmer and deeper, as under any stocking; the thread lies pale on it
  s.base = mix(s.base, s.base * vec3(0.95, 0.8, 0.78), laceSkin * 0.75); s.base = mix(s.base, C_WHITE, lace * 0.95); s.skin *= 1.0 - lace;

  // Secondary textiles use the same bind-space coordinates as the garment
  // borders. The motif fades out below one pixel to avoid shimmer in combat.
  if(st!=2) {
    vec2 loom=vec2(p.x+.43*p.z,p.y);
    float fade=1.-smoothstep(.005,.014,max(fwidth(loom.x),fwidth(loom.y)));
    vec2 motif=loom*vec2(21.,20.);
    motif.x+=mod(floor(motif.y),2.)*.5;
    vec2 uv=fract(motif)-.5;
    float petal=length(uv)-.247-.076*cos(5.*atan(uv.y,uv.x+.000001));
    float blossoms=(1.-smoothstep(.012,.056,abs(petal)))*fade;
    float trace=.5+.5*sin(113.*p.y+9.*atan(p.x,p.z+.001));
    float lining=(1.-s.skin)*(1.-fur)*(1.-max(acc,white));
    float silk=0.;
    if(st==3){
      float y=abs(p.x)-.056-.036*cos(15.*p.y);
      silk=band(1.025,1.409,p.y)*front*step(.0,y);
      s.base=mix(s.base,vec3(.036,.078,.121),silk*.48*lining);
      s.emis+=E_GLOW*lineAA(y-.005,.0009)*silk*lining*.16;
    } else if(st==7 || st==8) {
      silk=band(.72,1.47,p.y)*lining;
      vec3 gold=vec3(.97,.774,.46);
      float wave=1.-smoothstep(.009,.059,abs(fract(3.*length(uv))-.56));
      float dye=st==7 ? blossoms : wave*fade;
      float pattern=silk*dye*(.066+.225*trace);
      s.base=mix(s.base,gold,pattern);
      s.emis+=pattern*vec3(.057,.027,.005);
      hgt+=pattern*.0012;
    } else if(st==9){
      float echo=sin(p.y*39.+2.*sin(la*3.));
      float twins=(lineAA(echo,.094)+lineAA(echo-.35,.05))*fade;
      s.base+=twins*vec3(.03,.057,.083)*lining*smoothstep(.082,.15,ax);
    } else if(st==4) {
      float rib=sin(324.*p.x+3.*sin(55.*p.y));
      float bobble=pow(.5+.5*cos(132.*p.y+2.*rib),2.);
      float knit=band(1.059,1.475,p.y)*lining;
      s.base=mix(s.base,vec3(.917,.773,.686),.29*knit);
      s.base*=1.+.093*fade*bobble*knit;
      hgt+=.00048*fade*bobble*knit;
    } else if(st==5){
      float stitch=lineAA(p.y-1.077-.03*sin(p.x*17.),.0016);
      s.base+=vec3(.059,.03,.035)*lining;
      s.base=mix(s.base,vec3(.54,.41,.32),stitch*lining);
    } else if(st==6) {
      s.base=mix(s.base,C_GOLD,.28*lining*blossoms);
    } else if(st==11){
      float mesh=fade*(.5+.5*cos(354.*loom.x)*cos(414.*loom.y));
      s.base+=mesh*.024*lining;
      s.base=mix(s.base,vec3(.48,.865,.94),lineAA(ax-.091+.025*sin(9.*p.y),.0021)*band(.28,.824,p.y)*lining);
    }
    // Grazing light on the fabric, no rim through bare skin.
    vec3 wo=normalize(cameraPosition-vW);
    float rimK=pow(clamp(1.-abs(dot(wo,N)),0.,1.),2.);
    s.emis+=vec3(.043,.062,.119)*rimK*(1.-s.skin)*(.64+.5*silk);
  }
  float throat=smoothstep(1.433,1.5,p.y)*(1.-smoothstep(.042,.073,ax))*s.skin;
  float underChin=smoothstep(1.479,1.526,p.y+.075*ax)*throat;
  s.base*=1.-vec3(.039,.148,.11)*underChin;
  s.shadow-=1.15*throat*smoothstep(1.493,1.507,p.y+ax*.17);
  float clavicle=p.y-1.419-.19*ax+.009*gs(ax,.025);
  float roll=gs(clavicle,.0065)*smoothstep(.006,.035,ax)*(1.-smoothstep(.085,.121,ax))*front*s.skin;
  s.base*=1.-vec3(.023,.132,.094)*roll;
  s.base+=vec3(.063,.051,.036)*roll*gs(clavicle-.004,.0037);
  float topLight=smoothstep(1.28,1.422,p.y);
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
  // drawn tight, a suit has the sheen of something stretched: a smooth surface under a thin clear coat (a knit and fur have neither)
  gReal = mix(0.55, 0.2, max(white, matte)) * (1.0 - s.skin) * (1.0 - metal) * (1.0 - fur); gRough = mix(0.5, 0.25, gloss); gF0 = 0.05; gAO = 1.0 - 0.5 * ao;
  gCoat = coat * (1.0 - s.skin) * (1.0 - metal) * (1.0 - fur) * (1.0 - matte);
  if(st==2){
    float silk=band(1.208,1.423,p.y)*(1.-s.skin)*(1.-metal);
    float value=.88+.18*topLight;
    s.base*=1.+(value-1.)*silk;
    s.base+=silk*vec3(.035,.019,.070)*smoothstep(.015,.092,ax);
    float bounce=.065*gs(p.y-1.266-.26*ax,.012);
    s.emis+=silk*(1.-metal)*bounce*vec3(.82,.72,1.48);
    gReal*=.28;gCoat*=.16;s.spec*=mix(.63,1.,metal);
    // A single painted plane rolls over the satin while the gold remains bright.
    float fabricN=dot(N,uLightDir)+s.shadow;
    float skLit=smoothstep(-.11,.105,fabricN+.036);
    gLit=mix(smoothstep(-.041,.072,fabricN),skLit,s.skin);
  }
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
