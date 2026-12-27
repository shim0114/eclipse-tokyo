// Astra 6.3. Continuous cross sections shared by the character and her fitted clothing.
import {carveAstra} from './astra_form.js';
import { SDF } from '../core/sdf.js';

export const SHOULDER_HALF = 0.141;
const S2 = Math.SQRT1_2;
const SH = [SHOULDER_HALF, 1.408, -0.012];

export function buildFrameBodySDF(rig, variant = 'suit', opt = {}) {
  const I = rig.index;
  // The same make of figure in another build (the knights: rival_costumes.js). 1 = hers. Only the girths change — every joint
  // stays where the rig has it, so a costume and a clip made for one fit the other. `shoulder`: half the width between the
  // shoulder joints of the rig it is cut for.
  const B = Object.assign({ bust: 1, bustY: 0, hip: 1, thigh: 1, thighOut: 1, thighIn: 1, waist: 1, ribs: 1, calf: 1, arm: 1, shoulder: SHOULDER_HALF }, opt.shape);      // (bustY: how much higher the bust is carried, metres)
  const s=new SDF();
  s.slack=.019;
  carveAstra(s,I,B,opt.noArms);
  s.post = variant === 'plain' ? null : variant === 'suit' ? frameRelief : (x, y, z, d) => clothRelief(x, y, z, d, variant);      // ('plain': the bare figure, for what is dressed in pieces of its own)
  return s;
}
// Where the suit holds her: the tops of the long boots, and the belt on the hips. It presses in a little there and the flesh
// rises softly above — the small give that makes a figure read as soft and not as moulded.
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (c, w, v) => { const t = (v - c) / w; return Math.exp(-t * t); };
export const bootTop = (z) => 0.628 + 0.03 * sst(-0.03, 0.045, z);      // higher in front, over the knee
function frameRelief(x, y, z, d) {
  if (d > 0.03 || d < -0.03) return d;
  return d - 0.001 * (1 - sst(0.012, 0.02, y));      // the sole under the foot: the suit is one skin, with nothing that presses in
}
// ---- the three sets of clothes, laid out as they were in the first game. The lines below are shared with the shader
// (frame_suit.js) and with the garments that are meshes of their own (frame_wear.js): one place says where a hem is.
export const KNIT = Object.freeze({ waist: 1.098, neck: 1.481, wrist: 0.445, boot: 0.255 });
export const knitEdge = (y) => { const e = 0.138 - 0.08 * sst(1.408, 1.472, y); return 0.4 + (e - 0.4) * sst(1.33, 1.375, y); };      // the armhole: cut in from the shoulder to the neck
export const SHORTS = Object.freeze({ hem: 0.80, sideRise: 0.032, frontRise: 0.004, waist: 1.113, band: 1.076, tankHem: 1.165, boot: 0.249, strap: 0.736 });
export const shortHem = (x, z) => SHORTS.hem + SHORTS.sideRise * sst(0.03, 0.19, Math.abs(x)) + SHORTS.frontRise * sst(-0.03, 0.08, z);   // cut higher at the side: the leg reads longer
export const tankNeck = (ax, z) => { const f = sst(-0.025, 0.025, z); return 1.438 + (1.388 + 0.05 * sst(0.025, 0.085, ax) - 1.438) * f; };
export const SANTA = Object.freeze({ neck: 1.356, waist: 1.09, bloom: 0.80, sleeve: 0.39, boot: 0.285 });
// 華紋, in two pieces: a cropped top with a cap of sleeve; a long skirt worn low, slit at each side to the hip; low shoes.
// The skirt is two sheets of cloth, one before her and one behind (china_wear.js), and what is drawn on her under them:
// its band; the top of each slit, round the side seam — two edges running down from the seam until the sheets' own
// edges take them on; and cloth kept inside the sheets' edges, so that at rest none of it is seen. How high the slit
// goes is the design: to the hip bone, a hand under the band — where anything worn under the skirt would show, and
// nothing does.
export const CHINA = Object.freeze({ hem: 1.196, cap: 0.036, waist: 1.04, waistRise: 0.03, shoe: 0.098,
  slit: 0.99,                         // the top of the slit, at the side seam
  lap: 0.93,                          // down to here the two edges of the slit are drawn on her; from here down they are the sheets' own
  spanF: 0.47, spanB: 0.475, sharp: 0.8,      // how far round from the seam the drawn edges have come by 'lap' (radians: before her, behind), and how they run (under 1: steep at the top)
  join: 0.862,                        // the height of the fork: from here down the sheets narrow
  narrow: 0.74,                       // ...to here; from here to the hem they hang straight
  side: -0.03,                        // the side seam (z)
  top: 1.06, foot: 0.37, cx: 0.09,    // the sheets: their top row (in her, behind the band), their hem, and the two lines each hangs on (x = ±cx)
  wF: [0.108, 0.15, 0.165],           // half the width of the sheet before her: from 'narrow' down, at 'join', and from 'lap' up
  wB: [0.118, 0.16, 0.175] });        // ...and of the sheet behind
export const chinaWaist = (ax) => CHINA.waist + CHINA.waistRise * sst(0.02, 0.15, ax);      // lowest in front and behind, up over the hip bone
// Half the width a sheet is cut to at a height. From the hem it is straight to 'narrow'; it widens to the fork, and a
// little more to 'lap', where its edge meets the edge drawn on her; above that it keeps inside her figure (its edges go
// into the cloth drawn on her there).
export const chinaCut = (y, behind) => {
  const w = behind ? CHINA.wB : CHINA.wF;
  if (y <= CHINA.join) return w[0] + (w[1] - w[0]) * Math.pow(Math.min(1, Math.max(0, (y - CHINA.narrow) / (CHINA.join - CHINA.narrow))), 1.4);
  if (y <= CHINA.lap) { const u = (y - CHINA.join) / (CHINA.lap - CHINA.join); return w[1] + (w[2] - w[1]) * (1.6 * u - 0.6 * Math.pow(u, 8 / 3)); }
  const d = y - 0.95; return Math.min(w[2], 0.186 - 2.2 * d * d - 0.11 * d);
};
const G = (v) => (+v).toFixed(4);
export const CHINA_GLSL = /* glsl */`
float chinaCut(float y, float behind){
  vec3 w = mix(vec3(${CHINA.wF.map(G).join(', ')}), vec3(${CHINA.wB.map(G).join(', ')}), behind);
  float lo = w.x + (w.y - w.x) * pow(clamp((y - ${G(CHINA.narrow)}) / ${G(CHINA.join - CHINA.narrow)}, 0.0, 1.0), 1.4);
  float u = clamp((y - ${G(CHINA.join)}) / ${G(CHINA.lap - CHINA.join)}, 0.0, 1.0), mid = w.y + (w.z - w.y) * (1.6 * u - 0.6 * pow(u, 2.6667));
  float d = y - 0.95, hi = min(w.z, 0.186 - 2.2 * d * d - 0.11 * d);
  return y <= ${G(CHINA.join)} ? lo : y <= ${G(CHINA.lap)} ? mid : hi;
}
// The lowest the cloth drawn on her goes, at (ax, z). Round the seam it is the top of the slit itself: two edges running
// down from the seam, as far as CHINA.lap. Before her it goes on from there in a line down to the fork — the line the edge of
// the skirt takes across a thigh that has come out of the slit. Behind, it covers the seat, inside the edge of the sheet.
float chinaUnder(float ax, float z){
  float a = atan(ax, z - ${G(CHINA.side)}), fore = step(a, 1.5708), dphi = abs(a - 1.5708) / mix(${G(CHINA.spanB)}, ${G(CHINA.spanF)}, fore);
  float notch = ${G(CHINA.slit)} - ${G(CHINA.slit - CHINA.lap)} * (dphi < 1.0 ? pow(dphi, ${G(CHINA.sharp)}) : 1.0 + (dphi - 1.0) * 4.0);      // (past its end it falls away, and the other line takes over)
  float f = ${G(CHINA.join)} + ${G(CHINA.lap - CHINA.join)} * pow(clamp((ax - 0.012) / ${G(chinaCut(CHINA.lap, false) - 0.012)}, 0.0, 1.0), 1.1);
  float b = ${G(CHINA.join)} + ${G(CHINA.lap - CHINA.join)} * pow(clamp((ax - ${G(CHINA.wB[1] - 0.04)}) / ${G(chinaCut(CHINA.lap, true) - 0.012 - (CHINA.wB[1] - 0.04))}, 0.0, 1.0), 1.3);      // (well inside the sheet's edge where the sheet leaves the seat)
  return max(notch, mix(b, f, fore));
}`;
export const chinaUnder = (ax, z) => {
  const a = Math.atan2(ax, z - CHINA.side), fore = a <= Math.PI / 2, dphi = Math.abs(a - Math.PI / 2) / (fore ? CHINA.spanF : CHINA.spanB);
  const notch = CHINA.slit - (CHINA.slit - CHINA.lap) * (dphi < 1 ? Math.pow(dphi, CHINA.sharp) : 1 + (dphi - 1) * 4), c01 = (v) => Math.min(1, Math.max(0, v));
  const f = CHINA.join + (CHINA.lap - CHINA.join) * Math.pow(c01((ax - 0.012) / (chinaCut(CHINA.lap, false) - 0.012)), 1.1);
  const b = CHINA.join + (CHINA.lap - CHINA.join) * Math.pow(c01((ax - (CHINA.wB[1] - 0.04)) / (chinaCut(CHINA.lap, true) - 0.012 - (CHINA.wB[1] - 0.04))), 1.3);
  return Math.max(notch, fore ? f : b);
};
// トレーニング: a sports top on a broad band, shorts on another, a band at each wrist, trainers.
export const GYM = Object.freeze({ band: 1.196, bandTop: 1.228, waistBot: 1.034, waist: 1.066, hem: 0.792, sideRise: 0.03, shoe: 0.172, wrist: 0.464 });
export const gymNeck = (ax, z) => { const lo = 1.3 + 0.052 * sst(-0.025, 0.025, z), k = sst(0.0, 0.066, ax); return lo + (1.472 - lo) * k * k; };      // scooped in front, lower behind; the strap runs on up over the shoulder
export const gymArm = (y) => 0.098 + 0.09 * sst(1.405, 1.3, y);                              // the armhole: the cloth lies inside this
export const gymHem = (ax) => GYM.hem + GYM.sideRise * sst(0.03, 0.19, ax);
const sband = (a, b, v, w = 0.004) => sst(a - w, a + w, v) * (1 - sst(b - w, b + w, v));
// What the clothes add to the body under them: the thickness of cloth above a hem, and the small give of a figure where
// something holds it — a hem or a strap presses in, and the flesh rises softly beside it. variant: 'knit' | 'leather' | 'santa' | 'china' | 'gym'
function clothRelief(x, y, z, d, v) {
  if (d > 0.035 || d < -0.03) return d;
  const ax = Math.abs(x);
  let off = 0.001 * (1 - sst(0.012, 0.02, y));
  const qx = ax - SH[0], qy = y - SH[1], qz = z - SH[2], armT = (qx - qy) * S2, px = qx - S2 * armT, py = qy + S2 * armT, armR = Math.hypot(px, py, qz);
  const arm = armT > 0.02 && armR < 0.068;
  if (v === 'knit') {
    // the knit top, a band at each wrist, ankle boots (the skirt is a mesh; the tights have no thickness to speak of)
    if (arm) off += 0.0016 * sst(KNIT.wrist - 0.002, KNIT.wrist + 0.002, armT);
    else if (y > 0.9) { const e = knitEdge(y); off += 0.0022 * sband(KNIT.waist, KNIT.neck, y, 0.003) * (1 - sst(e - 0.003, e + 0.003, ax)); }
    else off += 0.0024 * (1 - sst(KNIT.boot - 0.003, KNIT.boot + 0.003, y));
  } else if (v === 'leather') {
    if (arm) off += 0.0018 * (1 - sst(0.477, 0.484, armT));      // (the lining under the sleeve)
    else if (y < SHORTS.waist) {
      const edge = shortHem(x, z), jean = sband(edge, SHORTS.waist, y, 0.003);
      const inseam = 1 - 0.94 * (1 - sst(0.025, 0.06, ax)) * (1 - sst(0.79, 0.85, y));      // (nothing is added where the thighs meet)
      off += jean * 0.0024 * inseam + 0.0026 * sband(edge, edge + 0.012, y, 0.002) * inseam + 0.0026 * sband(SHORTS.band, SHORTS.waist - 0.002, y, 0.002);
      // the hem holds the thigh: in under it, and the thigh rises a little just below
      off += (-0.002 * bump(edge - 0.003, 0.007, y) + 0.0017 * bump(edge - 0.026, 0.016, y)) * inseam * sst(0.6, 0.7, y);
      // the waistband holds the waist the same way: the flesh rises a little above it
      off += 0.0013 * bump(SHORTS.waist + 0.016, 0.012, y);
      if (x > 0 && y < 0.79 && y > 0.68) off += 0.0018 * (-bump(SHORTS.strap, 0.007, y) + 0.8 * bump(SHORTS.strap + 0.02, 0.011, y) + 0.8 * bump(SHORTS.strap - 0.02, 0.011, y));      // the strap on her left thigh
      off += 0.003 * (1 - sst(SHORTS.boot - 0.004, SHORTS.boot + 0.001, y));
    } else {
      off += 0.0013 * bump(SHORTS.waist + 0.016, 0.012, y);
      off += 0.0025 * sband(SHORTS.tankHem, tankNeck(ax, z), y, 0.002) * (1 - sst(0.136, 0.168, ax));      // the top under the jacket
    }
  } else if (v === 'china') {
    if (arm) off += 0.002 * (1 - sst(CHINA.cap - 0.003, CHINA.cap + 0.003, armT));
    else if (y > 1.15) off += 0.0022 * sst(CHINA.hem - 0.003, CHINA.hem + 0.003, y);
    else if (y > 0.8) { const wy = chinaWaist(ax); off += 0.0018 * sband(chinaUnder(ax, z), wy, y, 0.003) + 0.0011 * bump(wy + 0.015, 0.011, y); }      // (the band holds the hip: the flesh rises a little above it)
    off += 0.0022 * (1 - sst(CHINA.shoe - 0.003, CHINA.shoe + 0.002, y));
  } else if (v === 'gym') {
    if (arm) off += 0.0016 * sband(GYM.wrist, 0.494, armT, 0.002);
    else if (y > 1.15) {
      const nk = gymNeck(ax, z), ah = gymArm(y), bra = sst(GYM.band - 0.003, GYM.band + 0.003, y) * (1 - sst(nk - 0.003, nk + 0.003, y)) * (1 - sst(ah - 0.003, ah + 0.003, ax));
      off += 0.002 * bra + 0.0008 * sband(GYM.band, GYM.bandTop, y, 0.002) + 0.001 * bump(GYM.band - 0.014, 0.011, y);      // (the band holds the ribs; just under it the flesh rises)
    } else if (y > 0.7) {
      const e = gymHem(ax), inseam = 1 - 0.94 * (1 - sst(0.025, 0.06, ax)) * (1 - sst(0.79, 0.85, y));
      off += 0.0018 * sband(e, GYM.waist, y, 0.003) * inseam + 0.0008 * sband(GYM.waistBot, GYM.waist, y, 0.002) + 0.0012 * bump(GYM.waist + 0.015, 0.011, y);
      off += (-0.0017 * bump(e - 0.003, 0.007, y) + 0.0015 * bump(e - 0.025, 0.016, y)) * inseam;      // the hem holds the thigh: in under it, and the thigh rises a little just below
    }
    off += 0.003 * (1 - sst(GYM.shoe - 0.004, GYM.shoe + 0.002, y));
  } else if (v === 'santa') {
    // velvet over the chest and the arms (off the shoulders, to below the elbow), short bloomers, boots; the skirt, every
    // band of fur and the pom-poms are meshes of their own
    const velvet = (arm ? 1 - sst(SANTA.sleeve - 0.004, SANTA.sleeve + 0.004, armT) : sband(SANTA.waist, SANTA.neck, y, 0.003)) * (1 - sst(SANTA.neck - 0.003, SANTA.neck + 0.003, y));
    off += velvet * 0.003 + 0.0024 * (1 - sst(SANTA.boot - 0.006, SANTA.boot, y)) + 0.0016 * sband(SANTA.bloom, SANTA.waist, y, 0.004) * (arm ? 0 : 1);
  }
  return d - off;
}
