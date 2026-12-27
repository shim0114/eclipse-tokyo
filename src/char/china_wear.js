// 華紋's skirt: two sheets of silk, one before her and one behind. Round the hips each lies on her — its section there is
// read off her own figure — and the two meet at the side seams; from the top of the slit down their edges part, they
// narrow, and they hang. Each hangs on two lines of cloth that swing (soft.js), one over each thigh: a knee lifts its
// own side of a sheet and the other side hangs; the legs push the sheets and they lie on them.
// What is drawn on her under them (frame_suit.js) is the band, the top of each slit round the seam, and cloth kept
// inside the sheets' edges — so the skirt reads as one piece from the band to the hem, open only at the slits.
import { SoftSystem } from './soft.js';
import { makeToonSet, applyToonSet } from './toon.js';
import { CHINA, CHINA_GLSL, chinaCut } from './frame_sculpt.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const F = (v) => (+v).toFixed(4);
const sst = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const LEN = CHINA.top - CHINA.foot;
const PANEL_SURF = /* glsl */`
uniform vec3 C_BLACK, C_GOLD, C_VIOLET;
uniform sampler2D uDecal2;
float aastep(float e, float x){ float w = fwidth(x) * 0.75 + 1e-6; return smoothstep(e - w, e + w, x); }
float fret(vec2 uv){
  float ix = floor(fract(uv.x) * 6.0), iy = floor(clamp(uv.y, 0.0, 0.999) * 5.0);
  float row = iy < 0.5 ? 1.0 : iy < 1.5 ? 29.0 : iy < 2.5 ? 21.0 : iy < 3.5 ? 17.0 : 31.0;
  float on = mod(floor(row / exp2(ix) + 0.001), 2.0);
  return mix(0.5, on, 1.0 - smoothstep(0.5, 1.3, fwidth(uv.x * 6.0))) * step(0.0, uv.y) * step(uv.y, 1.0);
}
${CHINA_GLSL}
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.17; s.gloss = 62.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  float t = vData.x, inner = vData.y, sid = floor((vData.w + 2.0) / 4.0), ac = vData.w - 4.0 * sid;      // sid: 0 the sheet in front, 1 the one behind
  // where on the sheet, in metres: its height on her as it hangs, half its width there, across from its middle, in from its edge
  float yy = ${F(CHINA.top)} - t * ${F(LEN)}, hw = chinaCut(yy, sid), x = ac * hw, dE = (1.0 - abs(ac)) * hw;
  float light = smoothstep(0.2, 0.48, dot(C_BLACK, vec3(0.3, 0.5, 0.2)));
  vec3 base = C_BLACK * mix(1.9, 0.95, light) + C_VIOLET * 0.018 * (1.0 - light);      // (the suit's own black, or its own pale: frame_suit.js)
  // Round the hips the sheet is one with the cloth drawn on her: it is not there above the band, and it carries the
  // band's two lines of gold where it lies over them. Down to where it hangs straight it has no line of ink round it —
  // there it turns in round her, and its piping is its edge.
  float wy = ${F(CHINA.waist)} + ${F(CHINA.waistRise)} * smoothstep(0.02, 0.15, abs(x));
  gClip = yy > wy + 0.0006 ? 1.0 : yy > ${F(CHINA.narrow - 0.004)} ? 0.5 : 0.0;
  float gold = (1.0 - aastep(0.0016, abs(yy - (wy - 0.0016)))) + (1.0 - aastep(0.0008, abs(yy - (wy - 0.013))));
  // gold: piping down each edge, from where the piping drawn round the top of the slit ends to the hem, and across the
  // foot; a key fret above the foot
  gold += (1.0 - aastep(0.0042, dE)) * (1.0 - smoothstep(${F(CHINA.lap - 0.004)}, ${F(CHINA.lap + 0.012)}, yy)) + (1.0 - aastep(0.0028, abs(t - 0.985)));
  gold += fret(vec2(x / 0.0168 + 0.5, (0.975 - t) / 0.021)) * 0.9 * step(0.012, dE) + (1.0 - aastep(0.0012, abs(t - 0.946))) * step(0.006, dE);
  // her seal, where a painting is signed: at the foot of the sheet behind, at her right
  float dS = hw + x;
  float seal = texture2D(uDecal2, vec2(0.0, 0.0) + clamp(vec2((0.049 - dS) / 0.034, (t - 0.862) / 0.064), 0.0, 1.0) * vec2(0.25, 0.5)).r
    * step(0.015, dS) * step(dS, 0.049) * step(0.862, t) * step(t, 0.926) * sid;
  // one round figure in gold thread on the sheet in front: eight petals round a heart, a ring round them
  vec2 mq = vec2(x, (t - 0.8) * ${F(LEN)}) / 0.042; float mr = length(mq), ma = atan(mq.y, mq.x), petal = 0.62 + 0.2 * abs(cos(ma * 4.0));
  float lw = fwidth(mr) * 1.2 + 0.03;
  gold += ((1.0 - smoothstep(0.0, lw, abs(mr - petal))) + (1.0 - smoothstep(0.0, lw, abs(mr - 1.0))) + (1.0 - smoothstep(0.0, lw, abs(mr - 0.28))) + (1.0 - aastep(0.1, mr))) * (1.0 - sid) * step(mr, 1.1);
  vec3 c = mix(base, C_VIOLET, seal);
  c = mix(c, C_GOLD, clamp(gold, 0.0, 1.0));
  // the lining, in the accent, shows when a sheet turns
  c = mix(c, mix(C_VIOLET * 0.5, C_VIOLET * 0.7, t), inner);
  s.base = c;
  s.emis = C_VIOLET * seal * 0.25;
  s.spec = mix(0.17, 0.07, light); s.rim = mix(1.0, 0.5, light);      // (pale silk: a flat sheet turned to the light would burn out)
  s.base *= mix(1.0, 1.06, light);
  gCoat = 0.07 * (1.0 - inner) * (1.0 - light); gSoftSpec = 1.0;
  return s;
}`;

export function buildChinaPanels(h) {
  const P = h.pal, hips = h.rig.b('hips'), C = CHINA, n = 19, seg = LEN / (n - 1), cx = C.cx, tn = (C.top - C.narrow) / LEN;
  const u3 = (c) => ({ value: new THREE.Vector3(c[0], c[1], c[2]) });
  // Her figure under the skirt, read off the body as it was built: for each row of the sheets and each centimetre across,
  // how far out she is — before her (fz) and behind (bz, as a depth: both grow outward).
  const NX = 22, DX = 0.01, pos = h.body.mesh.geometry.attributes.position;
  const fz = Array.from({ length: n }, () => new Float32Array(NX).fill(-9)), bz = Array.from({ length: n }, () => new Float32Array(NX).fill(-9));
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), j = Math.round((C.top - y) / seg), ax = Math.abs(pos.getX(i)), k = Math.round(ax / DX);
    if (j < 0 || j >= n || k >= NX) continue;
    const z = pos.getZ(i); if (z > fz[j][k]) fz[j][k] = z; if (-z > bz[j][k]) bz[j][k] = -z;
  }
  for (const T of [fz, bz]) for (const r of T) {
    // (a place across with nothing in it: between two that have, their mean; past her side, falling away)
    for (let k = 1; k < NX - 1; k++) if (r[k] < -1 && r[k - 1] > -1 && r[k + 1] > -1) r[k] = 0.5 * (r[k - 1] + r[k + 1]);
    for (let k = 1; k < NX; k++) if (r[k] < -1 && r[k - 1] > -1) r[k] = r[k - 1] - 0.03;
    if (r[0] < -1) r[0] = r[1];
  }
  const at = (T, x, jf) => {
    const j0 = Math.min(n - 2, Math.max(0, Math.floor(jf))), fj = Math.min(1, Math.max(0, jf - j0)), kf = Math.min(NX - 1.001, Math.abs(x) / DX), k0 = Math.floor(kf), fk = kf - k0;
    const a = T[j0][k0] + (T[j0][k0 + 1] - T[j0][k0]) * fk, b = T[j0 + 1][k0] + (T[j0 + 1][k0 + 1] - T[j0 + 1][k0]) * fk;
    return a + (b - a) * fj;
  };
  // how clear of her a sheet lies, by row: its first row is inside her, under the band — the sheet rises out of the
  // cloth drawn on her, it has no top edge
  const clear = (jf) => jf < 1 ? -0.012 + 0.016 * jf : jf < 2 ? 0.004 + 0.002 * (jf - 1) : 0.006;
  // One of a sheet's two lines: just clear of her down to what stands out most (the thigh in front, the seat behind),
  // and straight down from that.
  const line = (behind, sx) => {
    const T = behind ? bz : fz, rest = [], out = [], sg = behind ? -1 : 1, until = behind ? 0.86 : 0.76;
    let o = -9;
    for (let j = 0; j < n; j++) {
      const y = C.top - j * seg, r = at(T, cx, j);
      if (j < 2) o = r + clear(j); else if (y > until && r > -1) o = Math.max(o, r + 0.008);
      out.push(o); rest.push(h._boneLocal('hips', [sx * cx, y, sg * o]));
    }
    return { bone: hips, rest, out, normal: V3(0, 0, sg), width: 2 * cx, thick: 0.0042,
      stiff0: 0.42, stiff1: 0.012, stiffPow: 2.4, damping: 0.9, carry: 0.95, bend: 0.38, radius: 0.012, pin: 3, tipExt: 0.0, gravityScale: 1.3,
      side: { axis: V3(1, 0, 0), k: 0.4 },
      outline: 0.7, outlineProfile: (t) => sst(tn, tn + 0.09, t) };      // (a line round it only where it hangs straight: see the shader)
  };
  // The section of a sheet, across. Round the hips it is her own, a little clear of her — but its edges go into her
  // above where the slit's edges become the sheets' own: up there the slit is drawn on her. Where it hangs it is all
  // but flat. Between, one becomes the other.
  const section = (behind, out) => (x, t) => {
    const jf = t * (n - 1), y = C.top - t * LEN, hw = chinaCut(y, behind), ax = Math.abs(x), e = Math.max(0, (ax - cx) / Math.max(1e-4, hw - cx));
    const j0 = Math.min(n - 2, Math.floor(jf)), o = out[j0] + (out[j0 + 1] - out[j0]) * (jf - j0);
    const flat = -(behind ? 0.006 : 0.004) * e * e, hug = sst(0.83, 0.9, y);
    if (hug <= 0) return flat;
    const cl = clear(jf) - 0.02 * sst(C.lap + 0.004, C.lap + 0.03, y) * sst(hw - 0.04, hw - 0.008, ax);
    return flat + (at(behind ? bz : fz, ax, jf) + cl - o - flat) * hug;
  };
  const sheet = (behind) => {
    const a = line(behind, 1), b = line(behind, -1);
    a.sheet = { mate: b, span: 2 * cx, half: (t) => chinaCut(C.top - t * LEN, behind), off: section(behind, a.out) };
    return [a, b];
  };
  const [fa, fb] = sheet(false), [ba, bb] = sheet(true);
  const strands = [fa, ba, fb, bb];      // (the two that are drawn come first: the shader knows them as 0, before her, and 1, behind)
  const set = makeToonSet(PANEL_SURF, { aData: true, uniforms: { C_BLACK: u3(P.suit), C_GOLD: u3(P.gold), C_VIOLET: u3(P.accent), uDecal2: { value: h.body.set.uniforms.uDecal2.value } } });
  set.uniforms.uOutlineW.value = 0.0009; h.sets.push(set);
  // What the sheets lie on: her hips, seat and legs, as closely as a run of spheres follows them. (Not the spheres her
  // hair goes round: those stand well clear of her.)
  const col = (bone, q, r) => ({ bone: h.rig.b(bone), local: h._boneLocal(bone, q), r, w: V3(0, 0, 0) });
  const colliders = [];
  for (const sx of [1, -1]) {
    const L = sx > 0 ? 'L' : 'R';
    colliders.push(
      col('hips', [sx * 0.09, 0.93, -0.02], 0.1), col('hips', [sx * 0.09, 0.87, -0.015], 0.1),
      col('hips', [sx * 0.09, 0.985, -0.065], 0.1), col('hips', [sx * 0.09, 0.93, -0.07], 0.103), col('hips', [sx * 0.09, 0.875, -0.065], 0.1),
      col('thigh' + L, [sx * 0.1, 0.82, -0.007], 0.098), col('thigh' + L, [sx * 0.0975, 0.75, -0.007], 0.1), col('thigh' + L, [sx * 0.0965, 0.69, -0.0065], 0.097),
      col('thigh' + L, [sx * 0.095, 0.63, -0.006], 0.087), col('thigh' + L, [sx * 0.092, 0.57, -0.004], 0.075), col('thigh' + L, [sx * 0.09, 0.515, -0.002], 0.067),
      col('shin' + L, [sx * 0.09, 0.46, -0.0075], 0.0605), col('shin' + L, [sx * 0.0885, 0.4, -0.0175], 0.0585), col('shin' + L, [sx * 0.09, 0.34, -0.0175], 0.0525));
  }
  h.panels = new SoftSystem(strands, [set.main, set.outline, set.shadow], { ring: 16, gravity: -8.5, colliders, strandId: true });
  h.panels.mesh.name = 'kaguya-china-skirt';
  applyToonSet(h.panels.geometry, set); h.scene.add(h.panels.mesh);
  return h.panels;
}
