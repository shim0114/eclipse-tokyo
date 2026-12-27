// ACT 1 — 渋谷・第七封鎖区 (Shibuya, the Seventh Lockdown Ward). The arena IS the Scramble Crossing: a wide five-way junction
// striped with zebra crossings and the long diagonals, under a wall of video screens. North (+z, where she faces at the
// start): the glass building whose front is one giant screen, flanked by buildings stacked with LED boards. West: the fork
// with the silver cylinder of 〈LUNA 10〉. East and south-east: the railway on its green girder bridge, the station under the
// tracks, the square with the bronze moon rabbit. South: the glazed station concourse over the road. Also the title backdrop.
import { GU } from '../char/toon.js';
import { KU, Kit, SignSet } from './realkit.js';
import { GroundPainter } from './kit_ground.js';
import { FacadeSet } from './kit_facade.js';
import { makeKitSky, makeSearchlights, makePatrolCraft } from './kit_sky.js';
import { districtSigns, districtShops, tickerStrip, crest, F_GOTHIC, F_MINCHO, F_LATIN } from './kit_signs.js';
import { propsAtlas, lampPost, lampSmall, vending, acUnit, guardRail, roadSign, aFrame, manhole, vertSign, wallSign, billboard, pylon, barricade, banner, roofClutter, awning, tree, bollard } from './kit_props.js';
import { assembleStage } from './kit_stage.js';
import { makeTrain } from './stage_akiba.js';
import { texSteel, texConcrete, texPanel } from './realtex.js';
import { AdAtlas, BoardSet, VideoSet, makeLiveAds, SignalSet, signalMast, faceOf as faceOfK, onFace, groundContact, railBridge, bridgeTrain, car, bus, scooter, bicycle, umbrella, planter, SteamSet, steadySeed, faceClutter } from './kit_city.js';
import { URBAN, paintUrbanLive, urbanLiveHue, URBAN_LIVE_NAMES } from './urban_art.js';
import { keyVisualsLeft } from './model_art.js';
import { NEON, neonCol, neonRig, neonWall, neonVert, neonRoof, outlineBuilding, HoloSet, HOLO, expressway, mistPool } from './kit_neon.js';

export class PlanarReflection {
  constructor(renderer, size = 0.5) {
    this.r = renderer; this.sizeK = size;
    this.cam = new THREE.PerspectiveCamera();
    this.cam.layers.set(0);
    this.rt = null;
    this.texMat = new THREE.Matrix4();
    this.enabled = true;
  }
  setSize(w, h) {
    this.mainH = h;
    const W = Math.max(8, Math.floor(w * this.sizeK)), H = Math.max(8, Math.floor(h * this.sizeK));
    if (this.rt && this.rt.width === W && this.rt.height === H) return;
    if (this.rt) this.rt.dispose();
    this.rt = new THREE.WebGLRenderTarget(W, H, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: false });
  }
  render(scene, camera, groundY = 0) {
    if (!this.enabled || !this.rt) return;
    const c = this.cam;
    camera.updateMatrixWorld();
    const cp = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const dir = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld);
    const up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    const tgt = cp.clone().add(dir);
    c.position.set(cp.x, 2 * groundY - cp.y, cp.z);
    c.up.set(up.x, -up.y, up.z);
    c.lookAt(tgt.x, 2 * groundY - tgt.y, tgt.z);
    c.projectionMatrix.copy(camera.projectionMatrix);
    c.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    c.updateMatrixWorld();
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.texMat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.texMat.multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const old = this.r.getRenderTarget(), px = KU.uPx.value;
    KU.uPx.value = px * this.rt.height / Math.max(1, this.mainH || this.rt.height);   // point sprites and wires are sized for this smaller target
    this.r.setRenderTarget(this.rt);
    this.r.clear(true, true, true);
    this.r.render(scene, c);
    this.r.setRenderTarget(old);
    KU.uPx.value = px;
  }
}

// ------------------------------------------------------------------ the junction
// Five arms round an irregular plaza. An arm: a = point on its centre line at the mouth, d = unit direction outwards,
// r = unit vector to the right of that direction, hw = half width of the carriageway. (x, z) in metres, +z north.
const D2R = Math.PI / 180;
// Authored like a map (x = metres east, azimuth clockwise from north) and mirrored here: with +z north the world's +x is WEST.
const mkArm = (a, az, hw) => { const q = az * D2R, d = [-Math.sin(q), Math.cos(q)]; return { a: [-a[0], a[1]], d, r: [-d[1], d[0]], hw, rot: Math.atan2(-d[0], d[1]) }; };
const ARM = {
  A: mkArm([16, 22], 6, 8),          // the avenue north, past the screen building
  B: mkArm([-14.5, 22], -30, 4.5),   // the pedestrian street on its other side
  C: mkArm([-22.5, -6], -108, 8.5),  // the hill road west, to the fork and the cylinder
  D: mkArm([-1, -23], 184, 9),       // south, under the station concourse
  E: mkArm([23, -3], 100, 8.5),      // east, under the railway
};
const armPt = (m, s, u) => [m.a[0] + m.d[0] * s + m.r[0] * u, m.a[1] + m.d[1] * s + m.r[1] * u];
const C1 = mkArm([0, 0], -74, 4.4), C2 = mkArm([0, 0], -142, 4.4);       // the two streets of the fork
const FT = armPt(ARM.C, 17.5, 0);                                         // where they part
const TOWER = [FT[0] + ARM.C.d[0] * 15.2, FT[1] + ARM.C.d[1] * 15.2];     // the cylinder's axis
const TIP = { NL: armPt(ARM.B, 0.4, 4.5), NR: armPt(ARM.A, 0.8, -8), NE: armPt(ARM.A, -15.45, 8), SE: [-17.5, -17.5], SW: [17, -18.5], NW: [23.5, 9.0] };
const add2 = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k];
// kerb line of the whole carriageway as one polygon: [x, z, corner radius]
function kerbLine() {
  const { A, B, C, D, E } = ARM, far = 110, c1n = armPt(C, 14.5, 8.5), c2s = armPt(C, 14.5, -8.5);
  return [
    [...TIP.NL, 3], [...TIP.NR, 3], [...armPt(A, far, -8), 0], [...armPt(A, far, 8), 0], [...TIP.NE, 5],
    [...armPt(E, far, -8.5), 0], [...armPt(E, far, 8.5), 0], [...armPt(E, 12, 8.5), 8], [...TIP.SE, 6], [...armPt(D, 8, -9), 8],
    [...armPt(D, far, -9), 0], [...armPt(D, far, 9), 0], [...armPt(D, 7, 9), 8], [...TIP.SW, 6], [...armPt(C, 7, -8.5), 8],
    [...c2s, 4], [...add2(c2s, C2.d, 70), 0], [...add2(FT, C2.d, 70), 0], [...FT, 2.5], [...add2(FT, C1.d, 70), 0], [...add2(c1n, C1.d, 70), 0], [...c1n, 4],
    [...armPt(C, 5, 8.5), 8], [...TIP.NW, 5], [...armPt(B, 0, -4.5), 6], [...armPt(B, far, -4.5), 0], [...armPt(B, far, 4.5), 0],
  ];
}
function tracePath(c, pts, begin = true) {
  const n = pts.length, l = pts[n - 1], f = pts[0];
  if (begin) c.beginPath();
  c.moveTo((l[0] + f[0]) / 2, (l[1] + f[1]) / 2);
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; if (p[2] > 0) c.arcTo(p[0], p[1], q[0], q[1], p[2]); else c.lineTo(p[0], p[1]); }
  c.closePath();
}
// the crossings run along the chords between the corners of the plaza
const CHORDS = [['NR', 'NE', 'A'], ['NE', 'SE', 'E'], ['SE', 'SW', 'D'], ['SW', 'NW', 'C'], ['NW', 'NL', 'B'], ['NL', 'NR', null]].map(([a, b, arm]) => {
  const p = TIP[a], q = TIP[b], len = Math.hypot(q[0] - p[0], q[1] - p[1]), t = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
  let n = [-t[1], t[0]]; if (n[0] * (p[0] + q[0]) + n[1] * (p[1] + q[1]) > 0) n = [-n[0], -n[1]];       // inward
  return { p, q, len, t, n, arm };
});
const ZD = 6.4, ZIN = 1.5;      // depth of a crossing band, and how far inside the chord it starts
// clip to the side of a line (through p, direction t) that normal n points to
function halfPlane(c, p, t, n, off = 0) { const L = 300, o = [p[0] + n[0] * off, p[1] + n[1] * off]; c.beginPath(); c.moveTo(o[0] - t[0] * L, o[1] - t[1] * L); c.lineTo(o[0] + t[0] * L, o[1] + t[1] * L); c.lineTo(o[0] + t[0] * L + n[0] * L, o[1] + t[1] * L + n[1] * L); c.lineTo(o[0] - t[0] * L + n[0] * L, o[1] - t[1] * L + n[1] * L); c.closePath(); c.clip(); }
function bars(c, x0, z0, x1, z1, depth, bar = 0.5, gap = 0.5) {
  const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), n = Math.floor((len + gap) / (bar + gap)), o = -(n * (bar + gap) - gap) / 2;
  c.save(); c.translate((x0 + x1) / 2, (z0 + z1) / 2); c.rotate(a); for (let i = 0; i < n; i++) c.fillRect(o + i * (bar + gap), -depth / 2, bar, depth); c.restore();
}

function paintGround(P, kit, B, o) {
  const A = P.A, R = kit.R, S = P.size / 2, K = kerbLine(), road = (c) => tracePath(c, K);
  const all = (c) => c.fillRect(-S, -S, 2 * S, 2 * S);
  // ---- pavements everywhere, then the carriageway cut into them
  A.fillStyle = '#827c73'; all(A); P.chan(P.K, 'b', 1, all);
  P.noise(A, 36, 'multiply', 0.4, 1);
  // tactile paving where each crossing lands (only what falls on the pavement survives the road fill)
  A.save(); A.beginPath(); for (const k in TIP) { A.moveTo(TIP[k][0] + 7.5, TIP[k][1]); A.arc(TIP[k][0], TIP[k][1], 7.5, 0, Math.PI * 2); } A.clip();
  A.strokeStyle = '#b89a2c'; A.lineWidth = 2.3; A.lineJoin = 'round'; road(A); A.stroke(); A.restore();
  A.save(); A.strokeStyle = '#a8a49b'; A.lineWidth = 0.72; A.lineJoin = 'round'; road(A); A.stroke(); A.fillStyle = '#47474b'; A.fill(); A.restore();
  P.chan(P.K, 'b', 0, (c) => { road(c); c.fill(); });
  A.save(); road(A); A.clip();
  P.noise(A, 44, 'multiply', 0.55, 1); P.noise(A, 10, 'multiply', 0.3, 2);
  for (let i = 0; i < 16; i++) P.patch((R() - 0.5) * 90, (R() - 0.5) * 90, 1.2 + R() * 3, 3 + R() * 9, 0.8 + R() * 0.28);
  // bus lanes: the kerb lane coming in on the hill road and from the south, in the usual red-brown
  A.globalAlpha = 0.5; A.fillStyle = '#7a3a2c';
  for (const m of [ARM.C, ARM.D]) { A.save(); A.translate(m.a[0], m.a[1]); A.rotate(m.rot); A.fillRect(-m.hw + 0.5, 9, 3.2, 60); A.restore(); }
  A.restore();
  // the pedestrian street is paved wall to wall
  const bStrip = (c) => { const m = ARM.B; c.save(); c.translate(m.a[0], m.a[1]); c.rotate(m.rot); c.fillRect(-m.hw - 0.2, 3.5, 2 * m.hw + 0.4, 110); c.restore(); };
  P.zone(bStrip, '#736d66', 1);
  A.save(); A.fillStyle = '#5a5650'; { const m = ARM.B; A.translate(m.a[0], m.a[1]); A.rotate(m.rot); for (let s = 4; s < 100; s += 3) A.fillRect(-0.2, s, 0.4, 1.5); A.fillRect(-m.hw - 0.2, 3.3, 2 * m.hw + 0.4, 0.35); } A.restore();
  // kerbs: the pavement stands a little proud, water runs in the gutter
  P.raise((c) => { c.beginPath(); c.rect(-S, -S, 2 * S, 2 * S); tracePath(c, K, false); c.fill('evenodd'); }, 0.1);
  P.lower((c) => { c.lineWidth = 1.7; road(c); c.stroke(); }, 0.8);
  P.dirt((c) => { c.lineWidth = 0.9; road(c); c.stroke(); }, 0.72);
  P.noise(P.S, 30, 'multiply', 0.5, 1, [1, 0, 0]); P.noise(P.S, 7, 'multiply', 0.22, 2, [1, 0, 0]);
  P.noise(P.S, 13, 'multiply', 0.5, 2, [0, 1, 0]);

  // ---- the scramble: a ladder across every mouth, and the two long diagonals through the middle
  // where two ladders meet at a corner one of them stops short of the other (the south one runs through, then east and west, then the north pair)
  const YIELD = { A: ['E'], E: ['D'], C: ['D'], B: ['C'], D: [] }, byArm = {}; for (const ch of CHORDS) if (ch.arm) byArm[ch.arm] = ch;
  P.paint((c) => { for (const ch of CHORDS) if (ch.arm) { const k = ZIN + ZD / 2, sh = 1.6;
    c.save(); for (const o of YIELD[ch.arm]) { const q = byArm[o]; halfPlane(c, q.p, q.t, q.n, ZIN + ZD + 0.7); }
    bars(c, ch.p[0] + ch.n[0] * k + ch.t[0] * sh, ch.p[1] + ch.n[1] * k + ch.t[1] * sh, ch.q[0] + ch.n[0] * k - ch.t[0] * sh, ch.q[1] + ch.n[1] * k - ch.t[1] * sh, ZD); c.restore(); } });
  const inner = (c) => { for (const ch of CHORDS) halfPlane(c, ch.p, ch.t, ch.n, ZIN + ZD + 0.7); };
  const d1 = { p: TIP.SE, q: TIP.NW }, d2 = { p: TIP.SW, q: TIP.NE };
  for (const d of [d1, d2]) { d.len = Math.hypot(d.q[0] - d.p[0], d.q[1] - d.p[1]); d.t = [(d.q[0] - d.p[0]) / d.len, (d.q[1] - d.p[1]) / d.len]; d.n = [-d.t[1], d.t[0]]; }
  P.paint((c) => { c.save(); inner(c); bars(c, d1.p[0], d1.p[1], d1.q[0], d1.q[1], 6.0); c.restore();
    for (const sg of [1, -1]) { c.save(); inner(c); halfPlane(c, d1.p, d1.t, [d1.n[0] * sg, d1.n[1] * sg], 3.7); bars(c, d2.p[0], d2.p[1], d2.q[0], d2.q[1], 6.0); c.restore(); } });
  // ---- every arm: stop line, centre and lane lines, arrows, words on the road
  const armMarks = (c, ch, m, yellow) => {
    c.save(); halfPlane(c, ch.p, ch.t, [-ch.n[0], -ch.n[1]], 0.6);        // only outside the crossing
    c.translate(m.a[0], m.a[1]); c.rotate(m.rot);
    if (yellow) { c.fillRect(-0.24, -30, 0.14, 150); c.fillRect(0.1, -30, 0.14, 150); }
    else { c.fillRect(-m.hw + 0.4, -30, 0.15, 150); c.fillRect(m.hw - 0.55, -30, 0.15, 150);
      for (const u of [-m.hw / 2, m.hw / 2]) for (let s = -30; s < 120; s += 10) c.fillRect(u - 0.075, s, 0.15, 5); }
    c.restore();
  };
  for (const ch of CHORDS) { if (!ch.arm || ch.arm === 'B') continue; const m = ARM[ch.arm];
    P.paint((c) => armMarks(c, ch, m, false)); P.paint((c) => armMarks(c, ch, m, true), 'g');
    // stop line on the incoming half (traffic keeps left: the incoming lanes are on the right of the outward direction)
    P.paint((c) => { c.save(); c.beginPath(); const q = [armPt(m, -40, 0.35), armPt(m, 80, 0.35), armPt(m, 80, m.hw - 0.4), armPt(m, -40, m.hw - 0.4)]; c.moveTo(q[0][0], q[0][1]); for (let i = 1; i < 4; i++) c.lineTo(q[i][0], q[i][1]); c.closePath(); c.clip();
      c.lineWidth = 0.5; c.beginPath(); c.moveTo(ch.p[0] - ch.n[0] * 1.6 - ch.t[0] * 40, ch.p[1] - ch.n[1] * 1.6 - ch.t[1] * 40); c.lineTo(ch.q[0] - ch.n[0] * 1.6 + ch.t[0] * 40, ch.q[1] - ch.n[1] * 1.6 + ch.t[1] * 40); c.stroke(); c.restore(); });
    const s0 = ch.arm === 'A' ? 12 : ch.arm === 'E' ? 16 : 17;
    for (const [u, kind] of [[m.hw * 0.25, 'right'], [m.hw * 0.75, 'left']]) { const q = armPt(m, s0, u); P.arrow(q[0], q[1], 4.5, m.rot, kind); }
    const w = armPt(m, s0 + 13, m.hw * (ch.arm === 'C' || ch.arm === 'D' ? 0.76 : 0.5)); P.text(ch.arm === 'C' || ch.arm === 'D' ? 'バス専用' : ch.arm === 'A' ? '速度落せ' : '止まれ', w[0], w[1], 3.0, m.rot, 'r', 2.6);
  }
  // ---- wear: wheel tracks along the lanes, dips where the water stands, cracks, shadows of oil
  P.lower((c) => { c.lineWidth = 0.55; for (const k of ['A', 'C', 'D', 'E']) { const m = ARM[k]; c.save(); c.translate(m.a[0], m.a[1]); c.rotate(m.rot); for (const u of [-0.75, -0.25, 0.25, 0.75]) for (const q of [-0.85, 0.85]) { c.beginPath(); c.moveTo(u * m.hw + q, -26); c.lineTo(u * m.hw + q, 120); c.stroke(); } c.restore(); } }, 0.9);
  for (let i = 0; i < 60; i++) P.dip((R() - 0.5) * 84, (R() - 0.5) * 84, 1.2 + R() * 3.4, 0.5 + R() * 0.3);
  for (const [x, z, r] of [[-3.2, 3.6, 4.4], [5.5, -3, 3.8], [1.0, 13, 3.2], [-8, -9.5, 3.6], [13, 7, 2.8], [-14, 13.5, 3.0], [2.5, -1.2, 2.4], [9, -14, 3.0], [-12, 0, 2.6], [2, 20, 2.4]]) P.dip(x, z, r, 0.42);
  for (let i = 0; i < 34; i++) P.shadow((R() - 0.5) * 60, (R() - 0.5) * 60, 0.5 + R() * 1.3, 0.5 + R() * 0.3);
  for (let i = 0; i < 22; i++) P.crack((R() - 0.5) * 80, (R() - 0.5) * 80, 3 + R() * 7, R() * 6.28, R);
  // drain gratings along the kerbs, dry dark ground under the bridges, the damp foot of every building, contact shadows
  A.fillStyle = '#26262a'; for (const k of ['A', 'C', 'D', 'E']) { const m = ARM[k]; for (const s of [14, 30, 46]) for (const sd of [-1, 1]) { const q = armPt(m, s, sd * (m.hw - 0.3)); A.fillRect(q[0] - 0.3, q[1] - 0.3, 0.6, 0.6); } }
  for (const br of o.bridges) { const f = (c) => { c.save(); c.translate(br.x, br.z); c.rotate(-br.ry); c.fillRect(-br.len / 2, -br.w / 2, br.len, br.w); c.restore(); }; P.raise(f, 0.22); P.dirt(f, 0.78); }
  groundContact(P, B.list, S);
  P.contacts(kit.contacts);
}

const faceOf = (b, k) => { const f = faceOfK(b, k); f.al = [-f.al[0], -f.al[1]]; return f; };

// 渋谷 (Alpha): a real crossing at night is lit white — LED, glass, wet asphalt — and its colour is what the screens and the
// shop signs carry. So the tubes and the traced edges of this district are white, ice and warm white, with a red, a blue
// and an amber among the signs; the magenta haze and the green lasers of the first cut are gone.
const LED = Object.assign({}, NEON, { mag: [1.0, 0.9, 0.82], pink: [1.0, 0.84, 0.86], cyan: [0.74, 0.9, 1.0], yel: [1.0, 0.92, 0.74], vio: [0.82, 0.86, 1.0], grn: [0.8, 0.96, 1.0] });
const LEDS = [[1.0, 0.96, 0.9], [0.74, 0.9, 1.0], [1.0, 0.9, 0.72], [1.0, 0.24, 0.2], [0.92, 0.95, 1.0], [0.26, 0.5, 1.0], [1.0, 0.96, 0.9], [1.0, 0.66, 0.16], [0.8, 0.9, 1.0]];
const ledCol = (k) => LEDS[((k % LEDS.length) + LEDS.length) % LEDS.length];
// ------------------------------------------------------------------ painted boards of this district (all names invented)
function paintStationSign(x, w, h, small) {
  x.fillStyle = '#f4f5f2'; x.fillRect(0, 0, w, h); x.fillStyle = '#2f9a4a'; x.fillRect(0, h * 0.82, w, h * 0.18);
  x.fillStyle = '#16181c'; x.textBaseline = 'middle'; x.textAlign = 'left';
  x.font = `900 ${h * 0.62}px ${F_GOTHIC}`; x.fillText('渋谷駅', w * 0.05, h * 0.42);
  x.font = `700 ${h * 0.3}px ${F_GOTHIC}`; x.fillText(small ? '玉兎口' : '玉兎口　のりば ↑', w * (small ? 0.62 : 0.4), h * 0.3);
  x.font = `600 ${h * 0.2}px ${F_LATIN}`; x.fillStyle = '#4a4e55'; x.fillText(small ? 'Shibuya Sta.' : 'SHIBUYA STATION — MOON RABBIT GATE', w * (small ? 0.62 : 0.4), h * 0.62);
  x.fillStyle = '#2f9a4a'; x.beginPath(); x.arc(w * 0.93, h * 0.4, h * 0.26, 0, 7); x.fill(); x.fillStyle = '#f4f5f2'; x.beginPath(); x.arc(w * 0.945, h * 0.36, h * 0.21, 0, 7); x.fill();
}
function paintTowerSign(x, w, h) {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#e6ecf2'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = '#d8121b'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const ch = ['L', 'U', 'N', 'A'], top = h * 0.05, ph = h * 0.5 / 4;
  x.font = `900 ${Math.min(w * 0.82, ph * 0.98)}px ${F_LATIN}`; ch.forEach((c, i) => x.fillText(c, w / 2, top + ph * (i + 0.5)));
  x.fillStyle = '#16181c'; x.font = `900 ${w * 0.78}px ${F_LATIN}`; x.fillText('1', w / 2, h * 0.66); x.fillText('0', w / 2, h * 0.86);
  x.fillStyle = '#d8121b'; x.fillRect(w * 0.12, h * 0.555, w * 0.76, h * 0.012);
}
function paintWide(x, w, h, bg, fg, big, small, font = F_GOTHIC) {
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  let fs = h * 0.56; x.font = `900 ${fs}px ${font}`; const tw = x.measureText(big).width; if (tw > w * 0.9) { fs *= w * 0.9 / tw; x.font = `900 ${fs}px ${font}`; }
  x.fillText(big, w / 2, small ? h * 0.42 : h * 0.54);
  if (small) { x.font = `600 ${h * 0.2}px ${F_LATIN}`; x.fillText(small, w / 2, h * 0.82); }
}
// tall fashion poster: a pale crescent, a name set large, one line of copy
function paintFashion(x, w, h) {
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#1b1830'); g.addColorStop(0.55, '#3a2a55'); g.addColorStop(1, '#c86a8a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = '#f6e9dc'; x.beginPath(); x.arc(w * 0.5, h * 0.3, w * 0.34, 0, 7); x.fill(); x.fillStyle = '#2c2244'; x.beginPath(); x.arc(w * 0.62, h * 0.27, w * 0.3, 0, 7); x.fill();
  x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${w * 0.36}px ${F_LATIN}`;
  ['L', 'U', 'N', 'E'].forEach((c, i) => x.fillText(c, w / 2, h * (0.56 + i * 0.085)));
  x.font = `700 ${w * 0.085}px ${F_MINCHO}`; x.fillText('月夜の新作、入荷。', w / 2, h * 0.93);
}

// ------------------------------------------------------------------ landmarks
const STONE = { col: 0x8a867c, rough: 0.85 }, STONE2 = { col: 0x6f6b64, rough: 0.8 }, DARKM = { col: 0x1c1d21, rough: 0.5, metal: 0.5 }, GALV = { col: 0x8a8f94, rough: 0.45, metal: 0.8 };
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
// the square's statue: a bronze moon rabbit sitting upright on a granite plinth (this city's answer to a famous dog)
function rabbitStatue(kit, x, z, yaw) {
  const b = kit.batch('conc', { det: texConcrete(), detN: 0.5, detA: 0.9 }), br = kit.batch('bronze', { detN: 0.5, detA: 0.7 }), BR = { col: 0x8a6238, rough: 0.3, metal: 0.92, emis: 0.24 };
  b.at(x, 0, z, yaw); b.box(0, 0.12, 0, 2.7, 0.24, 2.7, STONE); b.box(0, 0.95, 0, 1.7, 1.42, 1.95, STONE2); b.box(0, 1.7, 0, 1.92, 0.1, 2.15, STONE); b.box(0, 1.0, 0.985, 0.9, 0.5, 0.02, { col: 0x6a5a3a, rough: 0.4, metal: 0.8 }); b.pop();
  const sph = new THREE.SphereGeometry(1, 18, 12);
  const ell = (px, py, pz, sx, sy, sz, rx = 0, rz = 0) => { _e.set(rx, 0, rz); _q.setFromEuler(_e); _m4.compose(_p.set(px, py, pz), _q, _s.set(sx, sy, sz)); br.push(_m4); br.geo(sph, BR); br.pop(); };
  br.at(x, 1.75, z, yaw, 1.6);
  ell(0, 0.5, -0.15, 0.52, 0.5, 0.62); ell(0, 0.86, 0.12, 0.4, 0.52, 0.42, 0.25); ell(0, 1.42, 0.3, 0.34, 0.32, 0.38); ell(0, 1.35, 0.6, 0.17, 0.14, 0.17);
  for (const s of [-1, 1]) { ell(s * 0.15, 2.02, 0.16, 0.09, 0.44, 0.13, -0.18, -s * 0.12); ell(s * 0.2, 0.44, 0.5, 0.11, 0.4, 0.13, 0.1); ell(s * 0.37, 0.1, 0.32, 0.14, 0.1, 0.36); ell(s * 0.27, 1.5, 0.52, 0.035, 0.045, 0.03); }
  ell(0, 0.36, -0.76, 0.17, 0.17, 0.17);
  br.pop(); sph.dispose();
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  for (const s of [-1, 1]) { const lx = x + sn * 2.0 + cs * s * 1.3, lz = z + cs * 2.0 - sn * s * 1.3; kit.batch('props').box(lx, 0.1, lz, 0.22, 0.2, 0.22, DARKM); kit.glow([lx, 0.24, lz], [1.0, 0.82, 0.56], 0.8, 0, 2); }
  kit.light(x + sn * 2.6, 1.6, z + cs * 2.6, [1.0, 0.84, 0.6], 40, 11, { key: 2 }); kit.light(x - sn * 1.5 + cs * 2.4, 3.6, z - cs * 1.5 - sn * 2.4, [0.7, 0.85, 1.0], 14, 9);
  kit.contact(x, z, 2.6, 0.5);
}
// The crossing's mascot, ツキマル — a design of this game's own: a dog the green of young bamboo, sitting, its head tipped
// to one side; a paler muzzle, chest and paws, short upright ears, the curled tail of a shiba, a white collar with a gold
// tag, and a crescent of gold on its brow. Here it stands as a monument before the screen building: lacquered and glossy on a white
// drum, its name on a plate round the drum, lit from the paving. (x, z: the drum's middle; yaw: which way it looks)
const texPlain = () => { const c = document.createElement('canvas'); c.width = c.height = 2; const x = c.getContext('2d'); x.fillStyle = 'rgba(128,128,128,0.5)'; x.fillRect(0, 0, 2, 2); const t = new THREE.CanvasTexture(c); t.userData = { size: 2 }; return t; };
function mascotStatue(kit, boards, AD, x, z, yaw) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), W = (lx, y, lz) => [x + cs * lx + sn * lz, y, z - sn * lx + cs * lz];
  const b = kit.batch('lacquer', { det: texPlain(), detN: 0, detA: 0 });
  const COAT = { col: 0x4cc257, rough: 0.1, metal: 0.24, emis: 0.62 }, PALE = { col: 0xcff3c6, rough: 0.12, metal: 0.14, emis: 0.7 }, DARK = { col: 0x10161a, rough: 0.06, metal: 0.5, emis: 0.08 };
  const PINK = { col: 0xff8ea0, rough: 0.3, emis: 0.6 }, GOLD = { col: 0xf0c45a, rough: 0.18, metal: 0.75, emis: 0.9 }, COLLAR = { col: 0xf6f6f2, rough: 0.2, emis: 0.6 }, WH = 0xf1f2ee, FOOT = 0x26282c;
  const DR = 1.5, Y0 = 0.86, S = 0.95;      // the drum's radius and height; the figure's scale (it sits about 2.2 m to the tips of its ears)
  b.at(x, 0, z, yaw);
  // the drum on a dark foot, a line of light round the foot
  b.lathe(0, 0, 0, [[DR + 0.08, 0], [DR + 0.08, 0.09], [DR, 0.09], [DR, Y0 - 0.09], [DR - 0.02, Y0 - 0.04], [DR - 0.08, Y0], [0, Y0]], 48, { rough: 0.2, emis: 0.55, cols: [FOOT, FOOT, WH, WH, WH, WH, WH], emisAt: [0.1, 0.1, 0.55, 0.55, 0.55, 0.6, 0.6] });
  b.lathe(0, 0, 0, [[DR + 0.09, 0.095], [DR + 0.09, 0.13], [DR, 0.13]], 48, { col: [0.85, 1.0, 0.35], emis: 3.4, rough: 0.5 });
  b.at(0, Y0, 0, 0, S);
  const sph = new THREE.SphereGeometry(1, 28, 20), cone = new THREE.ConeGeometry(1, 1, 22), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), P = new THREE.Vector3(), SC = new THREE.Vector3();
  const put = (geo, mat, p, r = [0, 0, 0], sc = [1, 1, 1]) => { e.set(r[0], r[1], r[2], 'YXZ'); q.setFromEuler(e); m4.compose(P.set(p[0], p[1], p[2]), q, SC.set(sc[0], sc[1], sc[2])); b.push(m4); b.geo(geo, mat); b.pop(); };
  // sitting: the trunk leaning back a little, the paler chest, the folded hind legs and their paws, both forelegs planted
  put(sph, COAT, [0, 0.66, -0.08], [-0.12, 0, 0], [0.5, 0.64, 0.48]); put(sph, PALE, [0, 0.62, 0.17], [-0.1, 0, 0], [0.33, 0.5, 0.3]);
  for (const sd of [-1, 1]) {
    put(sph, COAT, [sd * 0.4, 0.3, 0.0], [0, 0, 0], [0.25, 0.31, 0.36]); put(sph, PALE, [sd * 0.44, 0.075, 0.4], [0, 0, 0], [0.14, 0.08, 0.2]);
    b.tube([sd * 0.2, 0.78, 0.3], [sd * 0.21, 0.1, 0.52], 0.135, 0.118, 14, COAT); put(sph, PALE, [sd * 0.21, 0.075, 0.58], [0, 0, 0], [0.148, 0.08, 0.19]);
  }
  // the tail of a shiba: curled up over its back and a little to one side, pale at the tip
  { const R = 0.25, tor = new THREE.TorusGeometry(R, 0.1, 12, 28, 5.3), u0 = 4.5, ry = Math.PI / 2 - 0.5, c = [0.06, 1.0, -0.6], at = (u) => { const lx = R * Math.cos(u), ly = R * Math.sin(u); return [c[0] + lx * Math.cos(ry), c[1] + ly, c[2] - lx * Math.sin(ry)]; };
    put(tor, COAT, c, [0, ry, u0]); put(sph, PALE, at(u0 + 5.3), [0, 0, 0], [0.112, 0.112, 0.112]); put(sph, COAT, at(u0), [0, 0, 0], [0.1, 0.1, 0.1]); tor.dispose(); }
  // the collar and its tag
  b.lathe(0, 0, 0.02, [[0.4, 1.03], [0.44, 1.05], [0.44, 1.11], [0.4, 1.13]], 30, COLLAR); put(sph, GOLD, [0, 0.97, 0.47], [0, 0, 0], [0.078, 0.078, 0.03]);
  // the head, tipped to one side as a dog's is when it listens: large and round, the pale muzzle well forward, the nose, the
  // small mouth with the tip of its tongue, eyes far apart with a pale spot over each, short thick ears
  e.set(0.02, 0.12, 0.13, 'YXZ'); q.setFromEuler(e); m4.compose(P.set(0, 1.1, 0.05), q, SC.set(1, 1, 1)); b.push(m4); b.at(0, -1.1, -0.05);
  put(sph, COAT, [0, 1.5, 0.12], [0, 0, 0], [0.6, 0.54, 0.56]); put(sph, PALE, [0, 1.36, 0.6], [0, 0, 0], [0.26, 0.19, 0.27]); put(sph, DARK, [0, 1.44, 0.86], [0, 0, 0], [0.078, 0.054, 0.05]);
  put(sph, { col: 0xff7f96, rough: 0.25, emis: 0.7 }, [0, 1.262, 0.8], [0.35, 0, 0], [0.05, 0.062, 0.024]);
  { const tor = new THREE.TorusGeometry(0.04, 0.011, 6, 12, Math.PI); for (const sd of [-1, 1]) put(tor, DARK, [sd * 0.04, 1.342, 0.858], [0, 0, Math.PI]); tor.dispose(); }
  for (const sd of [-1, 1]) {
    put(sph, DARK, [sd * 0.27, 1.6, 0.595], [0, sd * 0.42, 0], [0.06, 0.08, 0.03]); put(sph, { col: 0xffffff, rough: 0.2, emis: 1.2 }, [sd * 0.285, 1.632, 0.622], [0, 0, 0], [0.018, 0.018, 0.012]);
    put(sph, PALE, [sd * 0.25, 1.755, 0.545], [-0.5, sd * 0.42, sd * 0.3], [0.062, 0.04, 0.02]);      // (the pale spot over the eye)
    put(sph, PINK, [sd * 0.44, 1.42, 0.49], [0, sd * 0.82, 0], [0.085, 0.055, 0.016]);
    put(cone, COAT, [sd * 0.4, 1.99, 0.06], [0.16, 0, -sd * 0.36], [0.25, 0.4, 0.14]); put(cone, PALE, [sd * 0.405, 1.965, 0.115], [0.16, 0, -sd * 0.36], [0.14, 0.26, 0.08]);
  }
  // the crescent on its brow
  { const tor = new THREE.TorusGeometry(0.08, 0.023, 8, 18, 4.0); put(tor, GOLD, [0, 1.9, 0.5], [-0.86, 0, 1.0]); tor.dispose(); }
  b.pop(); b.pop();
  b.pop(); b.pop(); sph.dispose(); cone.dispose();
  // its name round the drum, towards the crossing
  const th = Math.atan2(cs, sn), dl = 0.57; boards.arc(x, z, DR + 0.012, th - dl, th + dl, 0.27, 0.7, AD.plate, 1.15, 0, 14);
  // lit from the paving in front, a cooler light from behind one shoulder
  for (const sd of [-1, 1]) { const l = W(sd * 1.25, 0.1, DR + 0.75); kit.batch('props').box(l[0], 0.1, l[2], 0.22, 0.2, 0.22, DARKM); kit.glow([l[0], 0.24, l[2]], [1.0, 0.94, 0.8], 0.8, 0, 2); }
  { const l = W(0, 2.3, DR + 1.6), k = W(-2.4, 3.6, -0.6); kit.light(l[0], l[1], l[2], [1.0, 0.95, 0.86], 56, 12, { key: 2 }); kit.light(k[0], k[1], k[2], [0.7, 0.9, 1.0], 16, 10); }
  kit.contact(x, z, DR + 0.9, 0.5);
}
// police box: a small tiled block with a lit window, the red lamp over the door
function koban(kit, boards, AD, x, z, ry) {
  const b = kit.batch('props'), cs = Math.cos(ry), sn = Math.sin(ry), W = (lx, y, lz) => [x + cs * lx + sn * lz, y, z - sn * lx + cs * lz];
  b.at(x, 0, z, ry);
  b.box(0, 1.75, 0, 4.6, 3.5, 4.0, { col: 0xb9b2a4, rough: 0.6 }); b.box(0, 3.62, 0.3, 5.0, 0.24, 4.9, { col: 0x3a3d42, rough: 0.5, metal: 0.5 });
  b.box(-0.9, 1.45, 2.01, 2.2, 1.5, 0.03, { col: [0.92, 0.96, 1.0], emis: 1.6, rough: 0.5 }); b.box(-0.9, 1.45, 2.03, 0.06, 1.5, 0.03, DARKM); b.box(-0.9, 0.66, 2.03, 2.3, 0.08, 0.05, DARKM); b.box(-0.9, 2.24, 2.03, 2.3, 0.08, 0.05, DARKM);
  b.box(1.35, 1.1, 2.01, 1.1, 2.2, 0.03, { col: [0.8, 0.86, 0.9], emis: 0.7, rough: 0.3 }); b.box(1.35, 1.1, 2.04, 0.05, 2.2, 0.03, DARKM);
  b.cyl(1.35, 2.72, 2.2, 0.13, 0.13, 0.26, 10, { col: [1.0, 0.12, 0.1], emis: 6, rough: 0.4, caps: 2 }); b.box(1.35, 2.62, 2.1, 0.1, 0.1, 0.24, DARKM);
  b.pop();
  boards.add(new THREE.Vector3(...W(-0.9, 2.86, 2.06)), new THREE.Vector3(cs, 0, -sn), 2.2, 0.62, AD.koban, 1.6, steadySeed(3), null, 0);
  const g = W(1.35, 2.85, 2.25); kit.glow(g, [1.0, 0.12, 0.1], 1.3, 0, 2.5); const l = W(0, 2.2, 3.6); kit.light(l[0], l[1], l[2], [0.9, 0.95, 1.0], 9, 10);
  kit.contact(x, z, 3.6, 0.55, [4.8, 4.2, ry]);
}
// the old green rail car kept in the square as a kiosk
function railCarKiosk(kit, boards, AD, x, z, ry) {
  const b = kit.batch('props'), GR = { col: 0x3f7d50, rough: 0.42, metal: 0.3 }, cs = Math.cos(ry), sn = Math.sin(ry), W = (lx, y, lz) => [x + cs * lx + sn * lz, y, z - sn * lx + cs * lz];
  b.at(x, 0, z, ry);
  b.box(0, 0.5, 0, 9.4, 0.3, 2.3, DARKM); for (const sx of [-3.1, 3.1]) { b.box(sx, 0.3, 0, 2.2, 0.5, 2.0, { col: 0x26272a, rough: 0.7 }); for (const wx of [-0.7, 0.7]) for (const s of [-1, 1]) b.tube([sx + wx, 0.36, s * 0.78], [sx + wx, 0.36, s * 0.9], 0.36, 0.36, 10, { col: 0x3a3c40, rough: 0.5, metal: 0.7, caps: 2 }); }
  b.box(0, 1.85, 0, 10.2, 2.4, 2.6, GR); b.tube([-5.1, 3.05, 0], [5.1, 3.05, 0], 1.3, 1.3, 14, Object.assign({ caps: 2 }, GR));
  for (const s of [-1, 1]) { b.lathe(s * 5.1, 0.65, 0, [[1.3, 0], [1.3, 2.4]], 14, GR);
    for (let i = 0; i < 6; i++) { const wx = -3.9 + i * 1.56; b.box(wx, 2.25, s * 1.31, 1.1, 0.8, 0.02, { col: [1.0, 0.86, 0.6], emis: i === 2 && s > 0 ? 0.3 : 1.5, rough: 0.5 }); b.box(wx, 2.25, s * 1.325, 0.05, 0.8, 0.02, DARKM); }
    b.box(0, 1.2, s * 1.315, 10.2, 0.08, 0.02, { col: 0xe8dcb8, rough: 0.5 }); }
  b.box(0.75, 1.55, 1.31, 1.0, 1.95, 0.03, { col: [1.0, 0.9, 0.7], emis: 1.8, rough: 0.5 });
  b.box(0, 0.06, 0.5, 9.6, 0.1, 0.1, { col: 0x5a5046, rough: 0.4, metal: 0.9 }); b.box(0, 0.06, -0.5, 9.6, 0.1, 0.1, { col: 0x5a5046, rough: 0.4, metal: 0.9 });
  b.pop();
  boards.add(new THREE.Vector3(...W(-2.4, 3.0, 1.36)), new THREE.Vector3(cs, 0, -sn), 3.2, 0.6, AD.kiosk, 1.8, steadySeed(5), null, 0);
  const l = W(0, 2.2, 2.8); kit.light(l[0], l[1], l[2], [1.0, 0.86, 0.6], 10, 10); kit.contact(x, z, 5.2, 0.5, [10.6, 2.9, ry]);
}
// the silver cylinder on the fork, its wings behind it along the two streets
function lunaTower(kit, B, boards, AD, face) {
  const m = kit.batch('metal', { det: texPanel(), detN: 0.4, detA: 0.7 }), b = kit.batch('props'), [cx, cz] = TOWER, Rr = 7, H = 46;
  const prof = [[Rr + 0.35, 0], [Rr + 0.35, 0.5]], cols = [0x2a2c30, 0x2a2c30], em = [0, 0];
  // glazed base with the shop lights behind it, a canopy ring, then the drum in panel courses
  prof.push([Rr - 0.1, 0.5], [Rr - 0.1, 0.9], [Rr - 0.14, 0.95], [Rr - 0.14, 4.0], [Rr - 0.1, 4.05], [Rr - 0.1, 4.9]); cols.push(0x2a2c30, 0x2a2c30, 0xd8c8a8, 0xe8d8b8, 0x2a2c30, 0x2a2c30); em.push(0, 0, 1.2, 1.5, 0, 0);
  prof.push([Rr + 1.3, 4.95], [Rr + 1.3, 5.3], [Rr + 0.1, 5.35]); cols.push(0x3a3d42, 0x3a3d42, 0x3a3d42); em.push(0, 0, 0);
  for (let y = 5.4; y < H - 0.1; y += 2.9) { const y1 = Math.min(H, y + 2.9); prof.push([Rr, y + 0.05], [Rr, y1 - 0.07], [Rr - 0.07, y1 - 0.05], [Rr - 0.07, y1 + 0.03]); const f = 0.2 + 0.16 * Math.exp(-(y - 5) / 26); cols.push(0xc2c6ca, 0xc2c6ca, 0x4a4e52, 0x4a4e52); em.push(f, f, 0, 0); }
  prof.push([Rr + 0.5, H + 0.1], [Rr + 0.5, H + 1.5], [Rr - 0.4, H + 1.6], [0, H + 1.7]); cols.push(0x9a9ea2, 0x9a9ea2, 0x3a3d42, 0x3a3d42); em.push(0.3, 0.3, 0, 0);
  m.lathe(cx, 0, cz, prof, 36, { col: 0xc2c6ca, rough: 0.3, metal: 0.82, cols, emisAt: em });
  // vertical joints as slim dark fins
  for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; m.box(cx + Math.cos(a) * (Rr + 0.005), 5.4 + (H - 5.4) / 2, cz + Math.sin(a) * (Rr + 0.005), 0.05, H - 5.4, 0.05, { col: 0x55595e, rough: 0.5, metal: 0.6 }); }
  const fa = Math.atan2(face[1], face[0]);
  // LED ring over the doors, two wraps low on the drum, the vertical sign up its front, the name again under the crown
  boards.arc(cx, cz, Rr + 1.36, fa - 1.9, fa + 1.9, 5.36, 7.5, AD.towerRing, 2.4, 2, 24);
  boards.arc(cx, cz, Rr + 0.08, fa + 0.42, fa + 1.42, 9.2, 23.2, AD.fashionT, 1.5, 1.45, 8);
  boards.arc(cx, cz, Rr + 0.08, fa - 1.42, fa - 0.42, 9.2, 23.2, AD.towerAd, 1.5, 1.45, 8);
  const sp = [cx + face[0] * (Rr + 0.55), cz + face[1] * (Rr + 0.55)], right = new THREE.Vector3(face[1], 0, -face[0]);
  boards.add(new THREE.Vector3(sp[0], 19.5, sp[1]), right, 3.3, 19.8, AD.towerV, 2.6, steadySeed(7), null, 0);
  b.at(sp[0] - face[0] * 0.2, 19.5, sp[1] - face[1] * 0.2, Math.atan2(face[0], face[1])); b.box(0, 0, 0, 3.6, 20.1, 0.3, { col: 0x202124, rough: 0.5, metal: 0.4, skip: 'pz' }); b.pop();
  boards.arc(cx, cz, Rr + 0.08, fa - 0.5, fa + 0.5, H - 8.6, H - 2.4, AD.towerTop, 2.6, 0, 8);
  kit.light(cx + face[0] * 12, 9, cz + face[1] * 12, [1.0, 0.92, 0.9], 60, 34, { key: 1 });
  kit.light(cx + face[0] * 9, 22, cz + face[1] * 9, [1.0, 0.95, 0.95], 50, 30);
  kit.glow([cx, H + 3, cz], [1.0, 0.1, 0.08], 6, 0.5, 2.5);
  // wings
  for (const [arm, sd] of [[C1, -1], [C2, 1]]) { const d = arm.d, r = arm.r, len = 30, dep = 13, o = 10 + len / 2;
    B.add({ x: cx + d[0] * o + r[0] * sd * (dep / 2 - 5.6), z: cz + d[1] * o + r[1] * sd * (dep / 2 - 5.6), w: len, d: dep, h: 40, rot: Math.atan2(sd * r[0], sd * r[1]) + Math.PI, clad: 'panel', tint: 0xa8acb0, winW: 0.8, winH: 0.5, bayW: 2.6, floorH: 4.2, gf: 4.26, fronts: 1, lit: 0.5, warm: 0.2, glow: [0.2, 0.19, 0.18] }); }
  kit.contact(cx, cz, 9.5, 0.5);
}

export function buildStage1(G) {
  const kit = new Kit(G, { seed: 20991 }), R = kit.R, root = kit.root;
  kit.mood = { zen: 0x060a18, hor: 0x14223c, glow: 0x1f2c48, ambSky: [0.046, 0.058, 0.092], ambGnd: [0.08, 0.078, 0.084], expo: 1.0, fog: 0.0052, cloudBase: 165, cloudRamp: 120, wet: 1, mist: 0.7, mistCol: 0x0e1728 };      // a clear blue night after rain
  const S = districtSigns('shibuya', {
    pre: (A, x) => { x.metro = A.add(280, 47, (d, w, h) => { d.rect(0, 0, w, h, '#f2f2f2', 1); d.rect(0, 0, h, h, '#1450a8', 1); d.text('地', h / 2, h * 0.54, { size: h * 0.7, col: '#fff', em: 1, weight: 900 }); d.text('地下鉄 のりば', (w + h) / 2, h * 0.54, { size: h * 0.56, col: '#141414', em: 1, weight: 700, maxW: w - h - 16 }); }); },
  });
  const shop = districtShops('shibuya'), props = propsAtlas();
  kit.batch('props', { atlas: props.tex, emis: 4 });
  const signs = new SignSet(S.tex), B = new FacadeSet(kit);
  const pick = (a) => a[Math.floor(R() * a.length) % a.length];
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---- the district's boards: what the video walls play, the posters and hoardings, the station's and the tower's own signs
  // (urban_art.js: every board of 渋谷 is drawn by the rules outdoor advertising goes by; some carry a photograph of one of
  //  the game's own figures, which comes a moment after the street is built — those boards are painted again then: KVC)
  const TICK = '月面帝政広報　本日 夜間外出禁止　機兵の指示に従ってください　〈天ノ柱〉昇降便 全便運休';
  // ---- the rota of the crossing's five changing walls: no two of them ever show the same advertisement.
  // All five keep one period and cut one after another, a fifth of it apart (ROTA.at: the place of each in that round),
  // and each plays a list of its own. The lists are a searched set (annealed, then checked in running time): as the walls
  // play them an advertisement is on one wall at most, cuts and the live walls' repaint delay included; and where two
  // walls are seen together the same one keeps away longer — between the giant wall and the north-west wall, the pair
  // behind her in the lobby, a dozen seconds at least. The two wide walls have four pictures between them: they run them
  // in an order of eight (each twice, three and five steps apart), the concourse one step ahead of the north-west wall;
  // the giant wall shows each of those three houses once in its eight, where the wide walls are furthest from it. The
  // live walls keep to HARUKA and MIKAZUKI, which nobody else carries, to the two they share with the giant wall alone, and
  // take each of the three in the one step the others leave free; neither plays what is printed on its own front (the
  // north-east wall hangs under a YOI board, the south-west one under a NIGHT SIGNAL poster). rotaCheck() tells the
  // console if a changed list makes two walls meet.
  const ROTA = {
    per: 9, t0: 0.2,                                    // seconds a showing lasts; where in the round the clock starts (in periods)
    at: { big: 0, con: 1, nw: 2, ne: 3, sw: 4 },
    big: ['yoi', 'signal', 'stride', 'beauty', 'yami', 'signal', 'orbit', 'beauty'],
    wide: ['curfew', 'yami', 'yoi', 'curfew', 'stride', 'yoi', 'yami', 'stride'],
    ne: 'OKGOKHGKSHMOHKGH', sw: 'SOMHOKYHKOHKOHYK', still: 'HK',      // live loops by letter (LIVE_KEY); still: what they hold on the lowest preset
    lead: 0.04,                                         // the live walls change this much early: a still wall lets its next picture break through before its cut
  };
  const LIVE_KEY = { H: 'haruka', G: 'signal', Y: 'yoi', O: 'orbit', M: 'yami', K: 'mikazuki', S: 'stride' };
  const liveList = (str) => str.split('').map((c) => URBAN_LIVE_NAMES.indexOf(LIVE_KEY[c]));
  const ROT = {       // the phase each wall runs at (VideoSet: programme = floor(t / per + phase); the whole part only keeps it positive)
    big: 8 + ROTA.t0 - ROTA.at.big / 5, nw: 8 + ROTA.t0 - ROTA.at.nw / 5, con: 9 + ROTA.t0 - ROTA.at.con / 5,
    ne: 16 + ROTA.t0 - ROTA.at.ne / 5 + ROTA.lead, sw: 16 + ROTA.t0 - ROTA.at.sw / 5 + ROTA.lead,
  };
  // what each wall shows at time t, by name (a still wall: two names while it cuts from one to the next)
  const rotaAt = (t, low) => {
    const o = {}, q = t / ROTA.per;
    for (const [w, L] of [['big', ROTA.big], ['nw', ROTA.wide], ['con', ROTA.wide]]) { const v = q + ROT[w], k = Math.floor(v); o[w] = v - k > 0.86 ? [L[k % 8], L[(k + 1) % 8]] : [L[k % 8]]; }
    for (const w of ['ne', 'sw']) o[w] = [LIVE_KEY[low ? ROTA.still[w === 'ne' ? 0 : 1] : ROTA[w][Math.floor(q + ROT[w]) % 16]]];
    return o;
  };
  const rotaCheck = (low) => {
    let bad = 0; const W = ['big', 'nw', 'con', 'ne', 'sw'];
    for (let t = 0; t < ROTA.per * 16; t += 0.05) { const o = rotaAt(t, low); for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) for (const n of o[W[i]]) if (o[W[j]].indexOf(n) >= 0) bad++; }
    return bad;
  };
  { const bad = rotaCheck(false) + rotaCheck(true); if (bad) console.warn('[stage1] ROTA: two walls show the same advertisement (' + bad + ' samples)'); }
  const AA = new AdAtlas(2048, 2048, kit.q.ad), AB = new AdAtlas(2048, 2048, kit.q.ad), KVC = {};
  AA.keep = AB.keep = keyVisualsLeft(G) > 0;
  const U = (A, w, h, name) => { const r = A.add(w, h, URBAN[name]), k = URBAN[name].photo; if (k) (KVC[k] = KVC[k] || []).push([A, r]); return r; };
  // the giant screen has an atlas to itself: six key visuals cut to its shape above the ticker (nothing of them is cropped)
  const KV = ['yoi', 'orbit', 'yami', 'stride', 'signal', 'beauty'], KVR = KV.map((k) => U(AB, 676, 924, k)), tickB = AB.duo(960, 48, (d, w, h) => tickerStrip(d, w, h, TICK));
  const PT = ROTA.big.map((k) => KVR[KV.indexOf(k)]);                                             // (the wall's order: ROTA)
  // (the other atlas is packed in this order, row by row — the wide programmes; four long boards; the six tall posters and
  //  the drum's sign; the mid-size boards; two more long boards and the station's name; then the strips)
  const PRK = ['curfew', 'yoi', 'yami', 'stride'], PR = PRK.map((k) => U(AA, 508, 270, k));      // the wide programmes of the other walls; they hang as boards too
  const PW = ROTA.wide.map((k) => PR[PRK.indexOf(k)]);                                            // (the order the two wide walls run them in: ROTA)
  const BL = ['cola', 'pillar', 'signal', 'loop'].map((k) => U(AA, 508, 200, k));                // the long boards along the streets
  const AD = { idolT: U(AA, 320, 640, 'signal'), eventT: U(AA, 320, 640, 'market'), fashionT: U(AA, 320, 640, 'archive'), towerAd: U(AA, 320, 640, 'beauty'), drinkT: U(AA, 320, 640, 'stride'), novelT: U(AA, 320, 640, 'recruit'), towerV: AA.add(100, 500, paintTowerSign),
    manga: U(AA, 226, 340, 'yoi'), edict: U(AA, 238, 340, 'edict'), game: U(AA, 604, 340, 'haruka'), karaoke: U(AA, 510, 340, 'mikazuki'), crownH: U(AA, 384, 96, 'haruka'),
    bl5: U(AA, 508, 200, 'archive'), bl6: U(AA, 508, 200, 'market'), station: AA.add(768, 96, (x, w, h) => paintStationSign(x, w, h, false)),
    vision: AA.add(576, 96, (x, w, h) => paintWide(x, w, h, '#101216', '#f2f4f6', 'TSUKIMI VISION', '月見ビジョン  SHIBUYA', F_LATIN)), arch: AA.add(512, 96, (x, w, h) => paintWide(x, w, h, '#d8121b', '#ffffff', '渋谷 ルナ通り', null)),
    kiosk: AA.add(384, 96, (x, w, h) => paintWide(x, w, h, '#f4f0e2', '#2c5a3a', '観光案内所', 'INFORMATION')), stationS: AA.add(448, 96, (x, w, h) => paintStationSign(x, w, h, true)),
    koban: AA.add(256, 96, (x, w, h) => paintWide(x, w, h, '#1a3f8a', '#ffffff', '交番', 'KOBAN')), towerTop: AA.add(400, 96, (x, w, h) => paintWide(x, w, h, '#ffffff', '#d8121b', 'LUNA 10', null, F_LATIN)), crownO: U(AA, 384, 96, 'orbit'), plate: U(AA, 384, 96, 'plate'),
    towerRing: AA.add(1024, 48, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#ff3f8a'); g.addColorStop(0.5, '#ffb03a'); g.addColorStop(1, '#ff3f8a'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.font = `900 ${h * 0.6}px ${F_LATIN}`; for (let i = 0; i < 6; i++) x.fillText(i % 2 ? 'NEW ARRIVAL' : 'LUNA 10', w * (i + 0.5) / 6, h * 0.54); }),
    ticker: AA.duo(960, 48, (d, w, h) => tickerStrip(d, w, h, TICK)),
  };
  BL.push(AD.bl5, AD.bl6);
  AD.wanted = AD.edict; AD.crownM = AD.karaoke;      // (one notice, hung in several places; the third company's crown sign is its board)
  const adTex = AA.texture(), bigTex = AB.texture(), boards = new BoardSet(adTex);
  const live = makeLiveAds(kit, [2, 0, 1, 6, 3, 4, 5], { period: ROTA.per, paint: paintUrbanLive, hue: urbanLiveHue, seq: [liveList(ROTA.ne), liveList(ROTA.sw)], phase: [ROT.ne, ROT.sw], still: liveList(ROTA.still) });
  const vid = new VideoSet(adTex, PW, AD.ticker, live), vidBig = new VideoSet(bigTex, PT, tickB, null), sig = new SignalSet(), steam = new SteamSet();
  const scr = [];
  // a video wall on a building face (or anywhere: p = centre, n = [nx, nz])
  const screen = (p, n, w, h, o = {}) => {
    const hd = (o.big ? vidBig : vid).add(V3(p[0] + n[0] * 0.22, p[1], p[2] + n[1] * 0.22), V3(n[1], 0, -n[0]), w, h, o);
    const b = kit.batch('props'); b.at(p[0], p[1], p[2], Math.atan2(n[0], n[1])); b.box(0, 0, 0.02, w + 0.5, h + 0.5, 0.3, { col: 0x16171a, rough: 0.5, metal: 0.5, skip: 'pz' }); b.pop();
    const d = o.throw || 6, L = kit.light(p[0] + n[0] * d, p[1] - h * 0.15, p[2] + n[1] * d, [1, 1, 1], o.I || 90, o.range || 60, { dyn: true, bake: false, key: o.key || 5 });
    scr.push({ h: hd, L, I: o.I || 90, g: kit.glow([p[0] + n[0] * 2, p[1], p[2] + n[1] * 2], [0.06, 0.06, 0.06], Math.sqrt(w * h) * 2.6, 0, 0) }); return hd;
  };
  const hang = (f, t, y, w, h, rect, o = {}) => { boards.mode = o.mode !== undefined ? o.mode : 2; wallSign(kit, boards, onFace(f, t, y), f.n, w, h, rect, Object.assign({ gain: 2.3, I: 0.5, range: 30 }, o)); boards.mode = 0; };

  // ---- buildings
  const TINTS = [0x8f8b84, 0x7c7a78, 0xa39a8c, 0x6f747a, 0x8a8078, 0xb0aca4, 0x5e6066, 0x93897c, 0x9c958a];
  const mk = (o) => {
    const fh = o.floorH || (3.3 + R() * 0.5), floors = o.floors || (7 + Math.floor(R() * 6)), gf = 4.26, st = R();
    let w = { winW: 0.55 + R() * 0.25, winH: 0.46 + R() * 0.14, bayW: 2.3 + R() * 1.4, recess: 0.16 + R() * 0.1, clad: pick(['tile', 'tile', 'concrete', 'panel']), tint: pick(TINTS) };
    if (st < 0.34) w = { winW: 0.9 + R() * 0.07, winH: 0.5 + R() * 0.14, bayW: 2.6 + R() * 1.6, recess: 0.1, clad: pick(['tile', 'panel', 'panel', 'concrete']), tint: pick(TINTS) };
    else if (st > 0.7) w = { winW: 0.965, winH: 0.84, bayW: 1.5 + R() * 0.7, recess: 0.05, clad: 'panel', tint: pick([0x4a4e55, 0x5c6066, 0x3c4046, 0x6a6e72]) };
    const g = 0.16 + R() * 0.2;
    return B.add(Object.assign({ h: gf + floors * fh + 1.0, floorH: fh, gf, lit: 0.3 + R() * 0.5, warm: 0.15 + R() * 0.3, glow: [g, g * 0.9, g * 0.86] }, w, o));
  };
  const GLASS = { clad: 'panel', winW: 0.965, winH: 0.84, recess: 0.05 };
  // the screen building: a glass box whose front is one video wall
  const Q = mk(Object.assign({ x: 2.5, z: 44.5, w: 20, d: 27, floors: 8, floorH: 4.2, fronts: 2 | 4 | 8, tint: 0x50545b, bayW: 1.8, lit: 0.9, warm: 0.12, glow: [0.3, 0.3, 0.34] }, GLASS));
  const NE = mk({ x: -39, z: 24.5, w: 22, d: 30, rot: -0.105, floors: 10, floorH: 3.9, fronts: 2 | 4, clad: 'tile', tint: 0x9a9084, winW: 0.9, winH: 0.5, bayW: 3.0, recess: 0.1 });
  const NW = mk({ x: 33.15, z: 15.55, w: 18, d: 14, rot: -2.11, floors: 9, floorH: 3.8, fronts: 1 | 4 | 8, clad: 'tile', tint: 0xa39e94, winW: 0.92, winH: 0.52, bayW: 3.0, recess: 0.1 });
  const SW = mk(Object.assign({ x: 27.0, z: -33.3, w: 15, d: 20, rot: -0.686, floors: 12, floorH: 4.0, fronts: 1 | 4 | 8, tint: 0x4c5057, bayW: 1.7, lit: 0.7 }, GLASS));
  // rows along the arms (side: +1 right of the outward direction, -1 left)
  const rows = [];
  const rowAlong = (m, side, s0, s1, o = {}) => { let s = s0; const pave = o.pave || 4.2; while (s < s1 - 5) { let w = 8 + R() * 10; if (s + w > s1 - 7) w = s1 - s; const dep = 15 + R() * 9, c = armPt(m, s + w / 2, side * (m.hw + pave + dep / 2));
    const b = mk(Object.assign({ x: c[0], z: c[1], w: w - 0.4, d: dep, rot: Math.atan2(-side * m.r[0], -side * m.r[1]), fronts: 1 }, o)); rows.push(b); s += w; } };
  rowAlong(ARM.A, -1, 40, 150); rowAlong(ARM.A, 1, 22, 150);
  rowAlong(ARM.B, -1, 24, 120, { pave: 0.6, floors: 5 }); rowAlong(ARM.B, 1, 46, 120, { pave: 0.6, floors: 6 });
  rowAlong(ARM.D, 1, 38, 150); rowAlong(ARM.D, -1, 62, 150);
  rowAlong(ARM.E, -1, 40, 150); rowAlong(ARM.E, 1, 40, 150);
  // the fork: a block either side of the cylinder's streets
  const f1 = armPt(ARM.C, 14.5, 8.5), f2 = armPt(ARM.C, 14.5, -8.5);
  for (const [arm, o, sd, s0] of [[C1, f1, 1, 12], [C2, f2, -1, 19]]) for (let k = 0; k < 3; k++) { const w = 16 + R() * 6, dep = 16, c = [o[0] + arm.d[0] * (s0 + k * 22 + w / 2) + arm.r[0] * sd * (3.2 + dep / 2), o[1] + arm.d[1] * (s0 + k * 22 + w / 2) + arm.r[1] * sd * (3.2 + dep / 2)]; rows.push(mk({ x: c[0], z: c[1], w, d: dep, rot: Math.atan2(-sd * arm.r[0], -sd * arm.r[1]), fronts: 1 })); }
  // behind the screen building, and the block behind the north-east corner
  { const m = ARM.B, c = armPt(m, 36, m.hw + 0.6 + 4); rows.push(mk({ x: c[0], z: c[1], w: 16, d: 8, rot: Math.atan2(-m.r[0], -m.r[1]), fronts: 1, floors: 4 })); }
  lunaTower(kit, B, boards, AD, [-ARM.C.d[0], -ARM.C.d[1]]);

  // ---- the railway: green girders over the east road, the station under the tracks to the south of it
  const TD = [-ARM.E.r[0], -ARM.E.r[1]], RY = Math.atan2(-TD[1], TD[0]), BC = armPt(ARM.E, 27, 0);      // track direction (north-ish), yaw of the bridge's frame, its centre
  const TN = [TD[1], -TD[0]];                                                                                          // from the tracks towards the square (west)
  const br = railBridge(kit, { x: BC[0], z: BC[1], ry: RY, span: 30, width: 10, piers: [-12.6, 0, 12.6], deckLen: 300, col: 0x4f9a68, colD: 0x3a7a50 });
  const along = (u, v = 0) => [BC[0] + TD[0] * u + TN[0] * v, BC[1] + TD[1] * u + TN[1] * v];
  const cc = kit.batch('conc', { det: texConcrete(), detN: 0.5, detA: 0.9 }), st = kit.batch('steel', { det: texSteel(), detN: 0.9, detA: 0.9 }), pb = kit.batch('props');
  for (const [u0, len, fr] of [[15.5, 80, 1], [-78 - 70, 70, 0]]) { const c = along(u0 + len / 2); B.add({ x: c[0], z: c[1], w: len, d: 9.4, h: 6.75, rot: RY + Math.PI, clad: 'concrete', tint: 0x8a8880, winW: 0, gf: fr ? 4.26 : 0, fronts: fr ? 1 : 0, seed: 77 }); cc.boxAt(c[0], 6.76, c[1], RY, len, 0.3, 10.2, { col: 0x66645e, rough: 0.9 }); }
  for (const u of [15.2, -15.2]) { const c = along(u); cc.boxAt(c[0], 0, c[1], RY, 1.4, 5.7, 10.6, { col: 0x77756e, rough: 0.9 }); }
  // work lights wash the girder from the pavement so its ironwork reads
  for (const v of [9, -9]) for (const u of [-7, 7]) { const c = along(u, v); kit.light(c[0], 3.4, c[1], [1.0, 0.97, 0.9], 30, 20, { key: v > 0 ? 1 : 0 }); }
  const STN = B.add({ x: along(-46, 1)[0], z: along(-46, 1)[1], w: 60, d: 14, h: 6.9, rot: RY + Math.PI, clad: 'panel', tint: 0xb0b2b4, winW: 0, gf: 4.26, floorH: 3.4, fronts: 1, glow: [0.4, 0.42, 0.44], seed: 31 });
  const sf = faceOf(STN, 'pz');
  {
    // platforms over the concourse: slab, the parapet that carries the name, a canopy on steel columns
    const c0 = along(-46, 1);
    cc.boxAt(c0[0], 6.9, c0[1], RY, 60.6, 0.4, 14.6, { col: 0x77756e, rough: 0.9 });
    for (const v of [7.1, -7.1]) { const c = along(-46, 1 + v); cc.boxAt(c[0], 7.3, c[1], RY, 60.6, 1.35, 0.24, { col: 0xc8c6be, rough: 0.8 }); pb.boxAt(c[0], 8.66, c[1], RY, 60.6, 0.16, 0.3, { col: [0.25, 0.85, 0.42], emis: 1.3, rough: 0.5 }); }
    for (const v of [5.4, -5.4]) { const c = along(-46, 1 + v); cc.boxAt(c[0], 7.3, c[1], RY, 60, 0.75, 3.0, { col: 0x8a8880, rough: 0.9 }); }
    st.at(c0[0], 0, c0[1], RY);
    st.box(0, 11.7, 0, 58, 0.22, 13.6, { col: 0x8f9498, rough: 0.5, metal: 0.5 }); st.box(0, 11.45, 6.8, 58, 0.5, 0.12, { col: 0xd8d8d4, rough: 0.6 }); st.box(0, 11.45, -6.8, 58, 0.5, 0.12, { col: 0xd8d8d4, rough: 0.6 });
    for (let x = -27; x <= 27.1; x += 6.75) for (const z of [6.2, -6.2]) { st.tube([x, 8.0, z], [x, 11.6, z], 0.1, 0.1, 6, { col: 0xd8d8d4, rough: 0.5, metal: 0.4 }); st.box(x, 11.5, z * 0.5, 0.12, 0.2, Math.abs(z), { col: 0xb9bcc0, rough: 0.5, metal: 0.5 }); }
    st.pop();
    pb.at(c0[0], 0, c0[1], RY); for (let x = -24; x <= 24.1; x += 8) for (const z of [4.6, -4.6]) pb.box(x, 11.5, z, 5.2, 0.06, 0.14, { col: [0.92, 0.97, 1.0], emis: 5 }); pb.pop();
    for (const u of [-28, -46, -64]) { const c = along(u, 6); kit.light(c[0], 10.6, c[1], [0.86, 0.94, 1.0], 22, 22); kit.glow([c[0], 11.2, c[1]], [0.6, 0.7, 0.8], 2.4, 0, 0); }
    // the gate: a wide bright mouth, the name over it, the lord's notice beside it
    const gp = onFace(sf, 6, 2.0, 0.06); pb.at(gp[0], 0, gp[2], Math.atan2(sf.n[0], sf.n[1]));
    pb.box(0, 2.0, 0, 15, 3.7, 0.06, { col: [0.93, 0.96, 1.0], emis: 2.0, rough: 0.6 }); for (let i = -3; i <= 3; i++) { pb.box(i * 2.05, 0.55, 0.9, 0.34, 1.1, 1.5, { col: 0x9a9da2, rough: 0.35, metal: 0.8 }); pb.box(i * 2.05, 1.12, 0.9, 0.3, 0.05, 1.3, { col: [0.2, 1.0, 0.5], emis: 2.5 }); }
    for (const sx of [-7.6, 7.6]) pb.box(sx, 2.1, 0.1, 0.5, 4.2, 0.4, { col: 0x55585c, rough: 0.5, metal: 0.4 }); pb.box(0, 4.05, 0.5, 16.4, 0.3, 1.4, { col: 0x3a3d42, rough: 0.5, metal: 0.5 });
    pb.pop();
    const lp = onFace(sf, 6, 3.0, 4); kit.light(lp[0], lp[1], lp[2], [0.9, 0.96, 1.0], 60, 30, { key: 2 }); kit.glow(onFace(sf, 6, 2.6, 0.6), [0.55, 0.62, 0.7], 6, 0, 0);
    boards.add(V3(...onFace(sf, 6, 5.55, 0.2)), V3(sf.n[1], 0, -sf.n[0]), 17.6, 2.2, AD.station, 2.4, steadySeed(1), null, 0);
    boards.add(V3(...onFace(sf, -16, 7.75, 0.4)), V3(sf.n[1], 0, -sf.n[0]), 6.6, 1.4, AD.stationS, 2.0, steadySeed(2), null, 0);
    hang(sf, -9, 2.6, 2.3, 3.3, AD.edict, { mode: 0, gain: 1.6, I: 0.3 }); for (let i = 0; i < 4; i++) hang(sf, 19 + i * 1.75, 2.1, 1.5, 2.14, AD.wanted, { mode: 1.5, gain: 0.9, light: false });
    for (const t of [-24, 24]) banner(kit, onFace(sf, t, 6.6, 0.5), sf.n, 0, { w: 1.5, h: 5.4, sway: 0.05 });
    // the name again, large, on a frame over the platform roof; lamps washing the front
    billboard(kit, boards, onFace(sf, 4, 14.1, -1.2), sf.n, 24, 3.0, AD.station, { gain: 2.6, I: 0.5, base: 11.8, range: 40 });
    for (const t of [-20, -8, 20]) { const q = onFace(sf, t, 5.2, 2.6); kit.light(q[0], q[1], q[2], [0.92, 0.96, 1.0], 20, 16); }
  }
  const trains = [0, 1].map((i) => { const t = makeTrain(8, 1); const bt = bridgeTrain({ x: BC[0], z: BC[1], ry: RY, yDeck: br.yDeck }, t, i ? 1.8 : -1.8, 820); if (i) t.group.rotation.y = Math.PI; root.add(bt.holder); bt.dir = i ? -1 : 1; bt.off = i * 0.47; return bt; });
  const dbg = { train: null };
  kit.updaters.push((dt, t) => { for (const tr of trains) { const ph = dbg.train !== null && tr === trains[0] ? dbg.train : ((t / 48 + tr.off) % 1 + 1) % 1; tr.set(ph, tr.dir); } });

  // ---- the concourse over the south road, glazed and lit from end to end
  const CB = armPt(ARM.D, 30, 0), CR = Math.atan2(-ARM.D.d[0], -ARM.D.d[1]);
  const CON = B.add({ x: CB[0], y: 7.0, z: CB[1], w: 50, d: 11, h: 8.8, rot: CR, clad: 'panel', tint: 0x6a6e74, winW: 0.97, winH: 0.74, bayW: 2.4, floorH: 4.2, gf: 0, lit: 0.96, warm: 0.2, recess: 0.04, seed: 404 });
  cc.boxAt(CB[0], 6.5, CB[1], CR, 51, 0.5, 12, { col: 0x77756e, rough: 0.9 });
  for (const lx of [-22, -10.6, 10.6, 22]) for (const lz of [-4, 4]) { const c = [CB[0] + Math.cos(CR) * lx + Math.sin(CR) * lz, CB[1] - Math.sin(CR) * lx + Math.cos(CR) * lz]; cc.boxAt(c[0], 0, c[1], CR, 1.2, 6.5, 1.2, { col: 0x8a8880, rough: 0.9 }); cc.boxAt(c[0], 0, c[1], CR, 1.8, 0.9, 1.8, { col: 0x77756e, rough: 0.9 }); kit.contact(c[0], c[1], 1.8, 0.5); }
  for (const lx of [-6, 0, 6]) { const c = [CB[0] + Math.cos(CR) * lx, CB[1] - Math.sin(CR) * lx]; pb.boxAt(c[0], 6.2, c[1], CR, 2.4, 0.08, 0.3, { col: [0.86, 0.94, 1.0], emis: 6 }); kit.glow([c[0], 6.15, c[1]], [0.6, 0.72, 0.8], 1.8, 0, 0); }
  kit.light(CB[0], 5.6, CB[1] + 3, [0.84, 0.92, 1.0], 22, 22);
  const cf = faceOf(CON, 'pz');
  boards.add(V3(...onFace(cf, -9, 14.6, 0.2)), V3(cf.n[1], 0, -cf.n[0]), 14, 1.75, AD.station, 2.4, steadySeed(4), null, 0);
  screen(onFace(cf, 9, 11.3), cf.n, 11, 5.85, { phase: ROT.con, period: ROTA.per, gain: 2.3, I: 60, range: 46, key: 2, ticker: 0 });

  // ---- the wall of screens round the crossing (each lights the road with what it shows)
  const big = screen([Q.x, 19.6, 31], [0, -1], 18.8, 27.2, { big: true, phase: ROT.big, period: ROTA.per, gain: 2.7, pitch: 0.06, I: 400, range: 84, throw: 10, key: 6, ticker: 0.055 }), bigS = scr[scr.length - 1];
  boards.add(V3(Q.x, Q.h + 2.3, 31.6), V3(-1, 0, 0), 15, 2.5, AD.vision, 2.4, steadySeed(6), null, 0);
  { const b = kit.batch('props'), X = Q.x; b.box(X, Q.h + 2.3, 31.9, 15.4, 2.9, 0.3, { col: 0x16171a, rough: 0.5, metal: 0.5, skip: 'nz' }); for (let x = -6.5; x <= 6.6; x += 3.25) b.tube([X + x, Q.h, 33.2], [X + x, Q.h + 3.4, 31.95], 0.05, 0.05, 5, GALV);
    // canopy over the doors with its downlights; the first floor behind it is the long window of a café (the facade's own rooms)
    b.box(X, 4.3, 29.6, 20.6, 0.24, 3.0, { col: 0x2a2c30, rough: 0.4, metal: 0.7 }); b.box(X, 4.05, 28.15, 20.6, 0.36, 0.1, { col: [1.0, 0.86, 0.6], emis: 2.2, rough: 0.5 });
    for (let x = -8; x <= 8.1; x += 3.2) { b.box(X + x, 4.16, 29.6, 0.5, 0.05, 0.5, { col: [1.0, 0.94, 0.84], emis: 7 }); kit.glow([X + x, 4.1, 29.6], [0.8, 0.74, 0.62], 1.1, 0, 0); } }
  kit.light(Q.x, 3.4, 27.5, [1.0, 0.92, 0.8], 34, 20, { key: 2 });
  const qe = faceOf(Q, 'nx'), qw = faceOf(Q, 'px');
  hang(qe, 7, 11.5, 9.6, 5.4, AD.game, { I: 0.6 }); hang(qe, 7, 19.5, 5.2, 10.4, AD.eventT, { mode: 1.5, gain: 1.6, I: 0.3 }); hang(qw, -8, 12.5, 5.6, 11.2, AD.idolT, { I: 0.5 });
  // north-east: boards stacked up both street faces, a video wall on the corner side, a billboard on the roof
  const nes = faceOf(NE, 'nz'), new_ = faceOf(NE, 'px');
  screen(onFace(nes, 3.5, 9.6), nes.n, 14, 7.9, { live: 1, gain: 2.5, I: 170, range: 62, key: 4, ticker: 0 });
  hang(nes, 3.5, 17.4, 10.4, 5.5, PR[1], { I: 0.5 }); hang(nes, 3.5, 24.6, 7.2, 7.2 / 1.5, AD.karaoke, { I: 0.4 });
  hang(new_, 6, 9.2, 11.5, 6.1, PR[2], { I: 0.5 }); hang(new_, 6, 16.2, 11.5, 6.1, PR[3], { I: 0.5 }); hang(new_, -8.5, 13.5, 4.4, 11.3, AD.novelT, { I: 0.4 }); hang(new_, 6, 24, 9, 5.1, AD.game, { I: 0.3 });
  boards.mode = 2; billboard(kit, boards, onFace(nes, 0, NE.h + 4.6, -0.8), nes.n, 16, 6.3, BL[1], { I: 0.5, base: NE.h }); billboard(kit, boards, onFace(new_, 2, NE.h + 4.2, -0.8), new_.n, 14, 5.5, BL[0], { I: 0.5, base: NE.h }); boards.mode = 0;
  { // the glass drum on its corner
    const c = [NE.x + Math.cos(NE.rot) * 10.3 - Math.sin(NE.rot) * 14.6, NE.z - Math.sin(NE.rot) * 10.3 - Math.cos(NE.rot) * 14.6], m = kit.batch('metal', { det: texPanel(), detN: 0.4, detA: 0.7 }), prof = [], cols = [], em = [];
    for (let y = 0; y < NE.h + 3; y += 3.9) { prof.push([3.6, y + 0.1], [3.6, y + 3.5], [3.72, y + 3.52], [3.72, y + 3.88]); const on = Math.round(y / 3.9) % 3 === 1; cols.push(on ? 0x9fb4c4 : 0x1c2832, on ? 0xa8bccc : 0x22303c, 0xb0b4b8, 0xb0b4b8); em.push(on ? 0.55 : 0, on ? 0.45 : 0, 0.12, 0.12); }
    prof.push([3.9, NE.h + 3.2], [0, NE.h + 3.3]); cols.push(0x3a3d42, 0x3a3d42); em.push(0, 0);
    m.lathe(c[0], 0, c[1], prof, 28, { col: 0x7a8a96, rough: 0.08, metal: 0.75, cols, emisAt: em }); kit.contact(c[0], c[1], 5, 0.5);
  }
  // north-west: the corner of the pedestrian street, two tiers of screens and the big boards on its roof
  const nwf = faceOf(NW, 'pz'), nwb = faceOf(NW, 'px'), nwc = faceOf(NW, 'nx');
  screen(onFace(nwf, 0, 9.4), nwf.n, 13.6, 7.6, { phase: ROT.nw, period: ROTA.per, gain: 2.5, I: 170, range: 62, key: 4 });
  hang(nwf, -3.4, 18.6, 7.2, 7.2 / 1.5, AD.karaoke, { I: 0.4 }); hang(nwf, 4.9, 20.4, 4.4, 8.8, AD.eventT, { I: 0.4 }); hang(nwf, -3.4, 25.2, 7.2, 3.83, PR[2], { I: 0.3 });
  hang(nwb, 2, 10.5, 4.6, 11.8, AD.novelT, { I: 0.4 }); hang(nwc, 0, 10.5, 9.6, 5.1, PR[1], { I: 0.5 }); hang(nwc, 0, 17.5, 9.6, 5.1, PR[3], { I: 0.4 });
  boards.mode = 2; billboard(kit, boards, onFace(nwf, 0, NW.h + 4.4, -0.8), nwf.n, 15, 5.9, BL[3], { I: 0.5, base: NW.h }); boards.mode = 0;
  // south-west: the glass tower, a live wall low on its front, a tall banner above
  const swf = faceOf(SW, 'pz'), swd = faceOf(SW, 'nx'), swc = faceOf(SW, 'px');
  screen(onFace(swf, 0, 8.7), swf.n, 12.6, 6.6, { live: 2, gain: 2.5, I: 170, range: 62, key: 4, ticker: 0 });
  hang(swf, 0, 20.6, 6.6, 13.2, AD.idolT, { I: 0.4 }); hang(swd, -3, 10, 9.6, 5.1, PR[2], { I: 0.4 }); hang(swc, 3, 10, 9.6, 5.4, AD.game, { I: 0.4 }); hang(swc, 3, 18.5, 4.6, 11.8, AD.drinkT, { I: 0.3 });
  // now and then the giant wall bursts into one colour and lights the whole crossing for a beat (never white, never red)
  const BURST = [LED.mag, LED.cyan, LED.yel, LED.vio].map((c) => c.map((v) => Math.pow(v, 2.2))), burst = { t: -9, next: 7, i: 0, a: 0, c: [0, 0, 0] }, bc = [0, 0, 0];
  dbg.burst = () => { burst.next = 0; };
  dbg.rota = rotaAt; dbg.rotaCheck = rotaCheck; dbg.rotaLive = () => [0, 1].map((c) => URBAN_LIVE_NAMES[live.shown(c)]);      // (what the walls show by the rota; what the two live walls have painted)
  const bigCol = (t) => { const c = big.col(t), a = burst.a; for (let j = 0; j < 3; j++) bc[j] = c[j] + (burst.c[j] - c[j]) * a; return bc; };
  kit.updaters.push((dt, t) => { live.update(t); const gc = kit.glows.col;
    if (t > burst.next && kit.qname !== 'low') { burst.t = t; burst.c = BURST[burst.i++ % 4]; burst.next = t + 13 + ((burst.i * 7) % 5) * 2.3; }
    { const q = (t - burst.t) / 1.1, a = q < 0 || q > 1 ? 0 : (q < 0.12 ? q / 0.12 : Math.pow(1 - (q - 0.12) / 0.88, 2)); burst.a = a; if (vidBig.burst) vidBig.burst.set(Math.pow(burst.c[0], 0.4545), Math.pow(burst.c[1], 0.4545), Math.pow(burst.c[2], 0.4545), a * 0.92); }
    for (const s of scr) { const c = s === bigS ? bigCol(t) : s.h.col(t); s.L.c[0] = c[0]; s.L.c[1] = c[1]; s.L.c[2] = c[2]; s.L.i = s.I * (0.92 + 0.08 * Math.sin(t * 5.3 + s.I)) * (s === bigS ? 1 + 1.4 * burst.a : 1); if (gc) for (let j = 0; j < 3; j++) gc[s.g * 3 + j] = 0.02 + 0.1 * Math.pow(c[j], 0.4545); }      // the wet air in front of a wall takes its colour
    if (gc && kit.glows.geo) kit.glows.geo.attributes.aCol.needsUpdate = true; });

  // ---- shop signs on everything that lines a street
  let vi = 0, di = 0, hi = 0, bi = 0;
  const dress = (f, corner) => {
    const bd = f.b, len = f.len, dist = Math.hypot(f.c[0], f.c[1]), near = dist < 105, lightOn = dist < 80, gf = bd.gf, h = bd.h;
    const nv = corner ? 1 : (len > 13 ? 2 : (R() < 0.85 ? 1 : 0)); let end = R() < 0.5 ? -1 : 1;
    for (let i = 0; i < nv; i++, end = -end) {
      const sw = pick([0.9, 1.05, 1.25]), sh = sw * 8; if (gf + sh + 1.5 > h) continue;
      const y = gf + 0.9 + sh / 2 + R() * Math.max(0, Math.min(14, h - gf - sh - 2.6));
      vertSign(kit, signs, onFace(f, end * (len / 2 - 0.35), y), f.n, sw, sh, R() < 0.3 ? S.dir[di++ % S.dir.length] : S.v[vi++ % S.v.length], { I: 0.5, light: lightOn, gain: 3.0 });
    }
    if (!near) return;
    if (!corner && R() < 0.55) { const w = Math.min(len - 1.2, pick([4.6, 5.6, 6.8])), hh = w / 3.39; wallSign(kit, signs, onFace(f, (R() - 0.5) * Math.max(0, len - w - 1.4), gf + 0.6 + hh / 2 + Math.floor(R() * 2) * bd.floorH), f.n, w, hh, S.h[hi++ % S.h.length], { I: 0.5, light: lightOn }); }
    if (!corner && len > 9 && R() < 0.45) { const w = Math.min(len - 1.4, 6.5 + R() * 5), hh = w / 2.54, y = gf + (h - gf) * (0.4 + R() * 0.3); boards.mode = 2; wallSign(kit, boards, onFace(f, 0, y), f.n, w, hh, BL[bi++ % BL.length], { gain: 2.3, I: 0.45, light: lightOn, range: 30 }); boards.mode = 0; }
    if (len > 9 && R() < 0.42) { const w = Math.min(len - 1, 8 + R() * 4), hh = w / 2.54; boards.mode = 2; billboard(kit, boards, onFace(f, 0, h + 1.7 + hh / 2, -0.8), f.n, w, hh, BL[bi++ % BL.length], { I: 0.45, light: lightOn, base: h }); boards.mode = 0; }
    if (R() < 0.3) awning(kit, onFace(f, (R() - 0.5) * Math.max(0.1, len - 5), gf - 0.5), f.n, 4.5, 1.2, pick([0x6a1a1a, 0x1a3a5a, 0x2a4a2a, 0x54452a]));
  };
  rows.forEach((b, i) => { const f = faceOf(b, 'pz'); dress(f, false); if (Math.hypot(b.x, b.z) < 130) roofClutter(kit, b); if (Math.hypot(f.c[0], f.c[1]) < 90) faceClutter(kit, f); });
  for (const [b, ks] of [[Q, ['px', 'nx']], [NE, ['px', 'nz']], [NW, ['pz', 'nx', 'px']], [SW, ['pz', 'px', 'nx']]]) { for (const k of ks) dress(faceOf(b, k), true); roofClutter(kit, b); }
  // second rank and the skyline; glass towers behind the station
  const clear = (x, z) => { if (Math.hypot(x, z) < 64) return false; for (const k in ARM) { const m = ARM[k], dx = x - m.a[0], dz = z - m.a[1], s = dx * m.d[0] + dz * m.d[1], u = dx * m.r[0] + dz * m.r[1]; if (s > 0 && Math.abs(u) < m.hw + 36) return false; } return true; };
  for (let i = 0; i < 60; i++) { const a = R() * 6.283, r = 70 + R() * 100, x = Math.sin(a) * r, z = Math.cos(a) * r; if (!clear(x, z)) continue; B.add({ x, z, w: 16 + R() * 18, d: 16 + R() * 18, h: 50 + R() * 70, rot: R() * 3, clad: pick(['panel', 'tile', 'concrete']), tint: pick(TINTS), winW: 0.8 + R() * 0.15, winH: 0.5 + R() * 0.2, bayW: 2.4 + R() * 1.2, lit: 0.25 + R() * 0.4, warm: 0.2, recess: 0.08 }); }
  // The glass towers: the offices of the technology companies over the crossing, most floors still lit at this hour, each
  // with its name at the crown facing the square (the names are invented: urban_art.js). Two stand close behind the first rank.
  const crowns = [];
  for (const [x, z, w, d, h, rot, sign] of [[-82, -50, 34, 34, 226, -0.2, 'crownH'], [-108, -104, 30, 36, 172, -0.5], [58, -84, 28, 30, 128, -0.4, 'crownO'], [8, 118, 30, 30, 118, -0.1, 'crownM'], [-96, 78, 30, 34, 150, -0.3, 'crownO'], [96, 40, 28, 30, 110, -0.9, 'crownM'], [74, -30, 24, 26, 164, 0.35, 'crownH'], [-66, 52, 24, 24, 142, 0.5, 'crownM']]) {
    if (sign && h > 130 && Math.hypot(x, z) < 90 && !clear(x, z)) continue;
    B.add(Object.assign({ x, z, w, d, h, rot, tint: pick([0x4a4e55, 0x55606a, 0x3c4650]), bayW: 1.9, floorH: 4.1, gf: 0, lit: 0.62 + R() * 0.26, warm: 0.08, glow: [0.1, 0.11, 0.14] }, GLASS));
    if (sign) crowns.push([B.list[B.list.length - 1], sign]);
  }
  for (let i = 0; i < 96; i++) { const a = R() * 6.283, r = 190 + R() * 420, x = Math.sin(a) * r, z = Math.cos(a) * r; B.add({ x, z, w: 24 + R() * 38, d: 24 + R() * 38, h: 70 + R() * 190 + (R() < 0.14 ? 130 : 0), rot: R() * 3, far: true, clad: 'panel', tint: pick([0x4a4e55, 0x5c6066, 0x6a6e72, 0x777a80]), winW: 0.9, winH: 0.6, bayW: 3, floorH: 3.8, lit: 0.2 + R() * 0.35, warm: 0.25, recess: 0 }); }
  for (const b of B.list) if (b.h > 95) { kit.glow([b.x, b.h + 2, b.z], [1.0, 0.1, 0.08], 7, 0.4 + (b.seed % 3) * 0.1, 2.5); if (b.h > 170) kit.glow([b.x + b.w * 0.4, b.h * 0.66, b.z + b.d * 0.4], [1.0, 0.1, 0.08], 5, 0, 2); }

  crowns.forEach(([b, sign], i) => {
    let best = null, bd = -9; for (const k of ['px', 'nx', 'pz', 'nz']) { const f = faceOf(b, k), l = Math.hypot(f.c[0], f.c[1]) || 1, d = -(f.n[0] * f.c[0] + f.n[1] * f.c[1]) / l; if (d > bd) { bd = d; best = f; } }
    const asp = AD[sign].asp || 4, w = Math.min(best.len * 0.78, 22, 8.5 * asp), hh = w / asp;
    boards.add(V3(...onFace(best, 0, b.h - hh * 0.5 - 3.2, 0.35)), V3(best.n[1], 0, -best.n[0]), w, hh, AD[sign], 3.4, steadySeed(20 + i), null, 0);
    kit.glow(onFace(best, 0, b.h - hh * 0.5 - 3.2, 2.5), [0.8, 0.88, 1.0], w * 0.9, 0, 2);
  });

  // ---- the mascot's monument before the screen building
  mascotStatue(kit, boards, AD, -2.7, 26.55, Math.atan2(2.7, -26.55));
  // ---- the station square
  rabbitStatue(kit, -13.4, -29.6, Math.atan2(0.42, 0.9));
  koban(kit, boards, AD, -33.5, -19.5, Math.atan2(0.3, 0.95));
  railCarKiosk(kit, boards, AD, -22.5, -39.5, 0.95);
  for (const [x, z, h] of [[27.5, -24.5, 8.5], [14.5, -37.5, 9.5], [23, -30.5, 8], [32, -30, 9], [30.5, -45, 8.5], [27.5, -55, 9]]) { tree(kit, -x, z, { h, lit: 0.05 }); kit.contact(-x, z, 1.4, 0.5); }
  for (const [x, z, ry] of [[19.5, -27.5, 0.6], [29.5, -36, 1.9], [16.5, -46.5, 0.2]]) planter(kit, -x, z, -ry, 2.2);
  for (const [x, z] of [[17.5, -33], [30, -24], [26, -47]]) lampSmall(kit, -x, z, { I: 18 });
  for (const [x, z, ry, c] of [[26.2, -27, 0.4, 0x2a5a8a], [26.9, -27.3, 0.5, 0x8a2a2a], [27.6, -27.7, 0.35, 0x3a3a3a], [19.5, -43.5, 1.2, 0x5a8a2a]]) bicycle(kit, -x, z, -ry, c);

  // ---- street furniture (outside the arena circle, or above head height)
  const hdg = (v) => Math.atan2(-v[1], v[0]);               // yaw that turns local +x towards v
  const flood = (x, z, ax, az, y = 11.4) => { const bb = kit.batch('props'), a = Math.atan2(ax, az); bb.at(x, y, z, a); bb.box(0, 0, 1.0, 0.12, 0.12, 2.1, { col: 0x3a3d42, rough: 0.5, metal: 0.6 }); bb.box(0, -0.12, 2.25, 0.7, 0.16, 0.42, { col: 0x55585c, rough: 0.4, metal: 0.7, faces: { ny: { col: [1.0, 0.94, 0.84], emis: 8, rough: 0.6, metal: 0 } } }); bb.pop();
    const l = Math.hypot(ax, az), lx = x + ax / l * 2.2, lz = z + az / l * 2.2; kit.light(lx, y - 0.2, lz, [1.0, 0.94, 0.84], 84, 48, { key: 3, down: true }); kit.glow([lx, y - 0.2, lz], [1.0, 0.94, 0.84], 2.8, 0, 3); kit.cones.add([lx, y - 0.15, lz], [ax / l * 0.42, -1, az / l * 0.42], 12.5, 7.5, [1.0, 0.94, 0.84], 0.085); };
  flood(Q.x + 9.9, 30.9, -0.4, -1); flood(Q.x - 9.9, 30.9, 0.4, -1);
  { const p = onFace(new_, -7, 0); flood(p[0], p[2], 1, -0.7); const q = onFace(swf, 0, 0); flood(q[0], q[2], swf.n[0], swf.n[1], 13.2); const w = onFace(nwf, 0, 0); flood(w[0], w[2], nwf.n[0], nwf.n[1], 14.2); }
  // tall lights on the square's edge and along every arm, the regime's banners on them
  const post = (p, v, o = {}) => { lampPost(kit, p[0], p[1], hdg(v), o); kit.contact(p[0], p[1], 0.5, 0.6); if (o.banner !== false) { const sg = v[1] * p[0] - v[0] * p[1] < 0 ? 1 : -1; banner(kit, [p[0] - v[0] * 0.55, 7.2, p[1] - v[1] * 0.55], [v[1] * sg, -v[0] * sg], o.bn || 0); } };      // the cloth's printed side looks at the crossing
  post([-20.6, -21.4], [0.7, 0.7], { key: 3, I: 60 }); post([-9.0, -34.5], [0.3, 0.95], { key: 2, I: 50, bn: 1 }); post([-31.5, -15.6], [0.2, 1], { key: 2, bn: 1 });
  for (const k of ['A', 'C', 'D', 'E']) { const m = ARM[k]; for (const [s, sd] of [[13, -1], [24, 1], [40, -1], [56, 1], [74, -1], [94, 1]]) { if (k === 'C' && s > 14) continue; if (k === 'E' && s > 18 && s < 38) continue; const p = armPt(m, s, sd * (m.hw + 0.8)); post(p, [-m.r[0] * sd, -m.r[1] * sd], { key: s < 26 ? 2 : 0, bn: (s / 2) % 2 ? 1 : 0, col: k === 'A' || k === 'D' ? undefined : [0.88, 0.94, 1.0] }); } }
  for (const s of [10, 26, 44]) { const p = armPt(ARM.B, s, (s / 2) % 2 ? 3.4 : -3.4); lampSmall(kit, p[0], p[1], { I: 16 }); kit.contact(p[0], p[1], 0.4, 0.6); }
  // signals: a mast on the incoming side of every road, walk lights at every landing
  for (const [x, z, ax, az, grp] of [[24.2, 11.6, -0.995, 0.105, 0], [25.7, -16.7, -0.245, 0.969, 1], [-14.8, -24.6, 0.859, 0.512, 0], [-27.7, 5.5, 0.797, -0.604, 1]]) signalMast(kit, sig, -x, z, Math.atan2(az, ax), { arm: 6.4, group: grp });
  for (const t of ['NL', 'NR', 'SE', 'SW', 'NW']) { const p = TIP[t], l = Math.hypot(p[0], p[1]), q = [p[0] * (1 + 1.5 / l), p[1] * (1 + 1.5 / l)]; signalMast(kit, sig, q[0], q[1], Math.atan2(-p[0], -p[1]) + Math.PI, { arm: 0 }); }
  // guard rails along the kerbs between the crossings
  guardRail(kit, -0.5, 25.3, 7.5, 25.6);      // (it stops short of the monument, which stands forward of it)
  for (const [k, sd, s0, s1] of [['A', -1, 6, 34], ['A', 1, -4, 34], ['C', -1, 8.5, 13.5], ['C', 1, 7, 13.5], ['D', -1, 12, 34], ['D', 1, 11, 34], ['E', -1, 3, 20], ['E', 1, 14, 20]]) { const m = ARM[k], a = armPt(m, s0, sd * (m.hw + 0.45)), c = armPt(m, s1, sd * (m.hw + 0.45)); guardRail(kit, a[0], a[1], c[0], c[1]); }
  // the arch over the mouth of the pedestrian street
  { const m = ARM.B, a = armPt(m, 5, -5.3), c = armPt(m, 5, 5.3), mid = armPt(m, 5, 0), b = kit.batch('props');
    for (const p of [a, c]) { b.tube([p[0], 0, p[1]], [p[0], 7.4, p[1]], 0.2, 0.16, 10, { col: 0xb81c24, rough: 0.4, metal: 0.4 }); kit.contact(p[0], p[1], 0.6, 0.6); }
    b.tube([a[0], 7.3, a[1]], [c[0], 7.3, c[1]], 0.14, 0.14, 8, { col: 0xb81c24, rough: 0.4, metal: 0.4 }); b.tube([a[0], 5.6, a[1]], [c[0], 5.6, c[1]], 0.1, 0.1, 8, { col: 0xb81c24, rough: 0.4, metal: 0.4 });
    boards.add(V3(mid[0] - m.d[0] * 0.12, 6.45, mid[1] - m.d[1] * 0.12), V3(m.r[0], 0, m.r[1]), 8.4, 1.35, AD.arch, 2.6, steadySeed(8), null, 0);
    kit.light(mid[0] - m.d[0] * 2.5, 5.6, mid[1] - m.d[1] * 2.5, [1.0, 0.4, 0.36], 22, 18);
    for (let s = 12; s < 70; s += 9) { const p0 = armPt(m, s, -4.4), p1 = armPt(m, s, 4.4); kit.cables.span([p0[0], 7.6, p0[1]], [p1[0], 7.6, p1[1]], 0.5, 0.012, 10); for (let k = 1; k < 6; k++) { const t = k / 6; kit.glow([p0[0] + (p1[0] - p0[0]) * t, 7.55 - 0.5 * 4 * t * (1 - t), p0[1] + (p1[1] - p0[1]) * t], k % 2 ? [1.0, 0.5, 0.3] : [1.0, 0.85, 0.6], 0.5, 0, 1.5); } } }
  // what the lockdown caught in the street
  const facing = (m, k = 0) => Math.atan2(m.d[1], -m.d[0]) + k;               // heading into the junction
  { const p = armPt(ARM.A, 10.5, 2.3); car(kit, p[0], p[1], facing(ARM.A, 0.16), { col: 0x1f5a3c, band: 0xe8dcb0, taxi: true, hazard: true }); }
  { const p = armPt(ARM.E, 15, 5.6); car(kit, p[0], p[1], facing(ARM.E, -0.3), { col: 0xd8a818, band: 0x16161a, taxi: true, lamps: true }); }
  { const p = armPt(ARM.D, 15, 2.6); car(kit, p[0], p[1], facing(ARM.D, 0.05), { col: 0x8a8f96 }); const q = armPt(ARM.D, 22, 6.4); car(kit, q[0], q[1], facing(ARM.D, -0.08), { col: 0x16181c }); }
  { const p = armPt(ARM.C, 11.5, 6.3); bus(kit, p[0], p[1], facing(ARM.C, 0.05), { col: 0xe8e4d8, col2: 0x2c6a5a }); }
  { const p = armPt(ARM.A, 20, -4.6); bus(kit, p[0], p[1], facing(ARM.A, Math.PI + 0.04), { col: 0xe8e4d8, col2: 0x8a2c3a, sign: [0.4, 1.0, 0.5] }); }
  scooter(kit, -26.5, 11.5, -0.7); scooter(kit, 27.5, -3.5, -2.4, 0x2a5a8a);
  for (const [x, z, ry, c, op] of [[-4.5, 25.9, 0.4, 0xdfe6ea, true], [24.4, 8.2, 2.2, 0x2a2a30, true], [19.2, -19.8, 4.0, 0xdfe6ea, true], [-19.6, -17.6, 1.2, 0xc8404a, true], [-24.8, 10.8, 5.2, 0xdfe6ea, true]]) umbrella(kit, -x, z, -ry, c, op);
  for (const [x, z, ry, n] of [[-31, 8.9, Math.PI, 3], [31.5, 21.5, Math.PI / 2 - 2.11, 2]]) for (let i = 0; i < n; i++) vending(kit, x + i * 1.08 * Math.cos(ry), z - i * 1.08 * Math.sin(ry), ry, Math.floor(R() * 3));
  for (const [x, z, ry, i] of [[27, 13.5, -1.2, 0], [-26, 17.5, 1.3, 1], [-9, 28.5, 3.0, 2], [-14, -29.5, 0.2, 3], [5, 28, -1.5, 1]]) aFrame(kit, -x, z, -ry, i);
  for (const [x, z] of [[3.2, 5.5], [-6.4, -3], [1.5, -20], [-4.8, 20], [8.5, 31], [20, 2.4], [-23, -3.2], [-2, -42], [14, -9], [-12, 9]]) manhole(kit, -x, z);
  for (const [x, y, z, h, tint] of [[6.4, 0.1, -3, 3.4], [-8.5, 0.1, 31, 4.5, LED.mag], [-30, 0.1, -9, 4, LED.cyan], [30, 0.1, -9.5, 4, LED.amb], [2, 0.1, -42, 4.5, LED.vio], [26, 0.1, 22, 4.5, LED.cyan], [-27, 0.1, 21, 4.5, LED.pink], [Q.x, Q.h + 1, 48, 8, LED.mag], [NE.x, NE.h + 1, 26, 9, LED.cyan], [SW.x, SW.h + 1, -34, 9, LED.vio]]) {
    steam.add(x, y, z, h, h > 6 ? 5 : 1.9, undefined, tint); if (tint && y < 1) { kit.glow([x, 0.35, z], tint.map((v) => v * 0.5), 1.6, 0, 2); kit.light(x, 0.6, z, tint, 7, 7); } }

  // ---- the lockdown: Shibuya first, the occupation on top of it
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI * 2; pylon(kit, Math.sin(a) * 24.2, Math.cos(a) * 24.2, a, { blink: i % 2 === 0, light: i % 3 === 0 }); kit.contact(Math.sin(a) * 24.2, Math.cos(a) * 24.2, 1.1, 0.55); }
  let i9 = 0;
  for (const [k, s] of [['A', 2], ['E', 9], ['D', 9], ['C', 9]]) { const m = ARM[k], ry = Math.atan2(m.d[0], m.d[1]) + Math.PI; for (const u of [-5.6, -1.4, 3.2]) { const p = armPt(m, s + (u > 0 ? 0.8 : 0), u);
      barricade(kit, p[0], p[1], ry, 3.8); kit.contact(p[0], p[1], 2.4, 0.4);
      for (const q of [-1.1, 0, 1.1]) { boards.add(V3(p[0] - m.d[0] * 0.14 + m.r[0] * q, 1.0, p[1] - m.d[1] * 0.14 + m.r[1] * q), V3(m.r[0], 0, m.r[1]), 0.62, 0.89, AD.wanted, 0.9, steadySeed(i9++), null, 1.5); } } }
  for (const px of [-12.6, 0, 12.6]) { const c = br.W(px, 2.4, -3.8 - 0.53); boards.add(V3(c[0], c[1], c[2]), V3(TN[1], 0, -TN[0]), 0.8, 1.14, AD.wanted, 0.9, steadySeed(20), null, 1.5); }
  root.add(makeSearchlights([{ p: [NE.x, NE.h + 1, 34], az: 0.5, el: 1.0, amp: 0.55, speed: 0.11 }, { p: [SW.x, SW.h + 1, -36], az: 3.7, el: 0.95, amp: 0.6, speed: 0.09 }, { p: [-82, 228, -50], az: 5.0, el: 1.1, amp: 0.5, speed: 0.13 }, { p: [-100, 70, 110], az: 2.0, el: 1.05, amp: 0.7, speed: 0.08 }]));
  const craft = makePatrolCraft({ path: (t) => { const a = t * 0.045 + 1; return [Math.sin(a) * 90 - 20, 64 + Math.sin(a * 2.3) * 6, Math.cos(a) * 80 - 20]; }, beam: 74 });
  root.add(craft.group); kit.fx.push(craft.cone); kit.updaters.push((dt, t) => craft.update(t));


  // ================================================================== the neon pass: tube signs, traced edges, holograms, light in the air
  const rig = neonRig(kit, { words: { v: ['渋谷横丁', '月見横丁', 'ルナ通り'], h: ['SHIBUYA', 'SCRAMBLE'] } }), N = rig.cells, NL = rig.lines;
  {
    // every street face near the crossing: tube signs stacked up one end, a tube along the shop fronts, a framed sign over a door, LEDs under the parapet
    const dressNeon = (f, k, big) => {
      const bd = f.b, len = f.len, dist = Math.hypot(f.c[0], f.c[1]); if (dist > 100) return;
      const gf = bd.gf || 4.26, h = bd.h, near = dist < 62, end = k % 2 ? 1 : -1;
      let y = gf + 0.9 + (k % 3) * 0.8;
      for (let i = 0; i < (big ? 5 : 3); i++) {
        const cell = N.v[(k * 3 + i * 5) % N.v.length], sw = big ? 1.5 : 0.95 + ((k + i) % 3) * 0.14, sh = sw * (0.368 + 0.763 * cell.n);
        if (y + sh > h - 0.6) break;
        neonVert(kit, rig.neon, onFace(f, end * (len / 2 - (big ? 0.8 : 2.1)), y + sh / 2), f.n, sw, sh, cell, { col: ledCol(k + i * 3), col2: ledCol(k + i * 3 + 1), frame: (k + i) % 2 ? N.s.frameV : null, mode: [0, 3, 0, 1, 2, 0, 3][(k * 2 + i) % 7], I: near ? 10 + sw * 8 : 0, range: 15, gain: 1.15 });
        y += sh + 0.45 + ((k + i) % 2) * 0.5;
      }
      NL.seg(onFace(f, -len / 2 + 0.15, gf + 0.1, 0.22), onFace(f, len / 2 - 0.15, gf + 0.1, 0.22), { col: ledCol(k + 1), r: 0.035, mode: k % 5 === 0 ? 1 : 0 });
      if (len > 7.5) neonWall(kit, rig.neon, onFace(f, -end * len * 0.18, gf + 1.25), f.n, 3.5, 1.03, N.h[k % N.h.length], { col: ledCol(k + 2), col2: ledCol(k + 5), frame: k % 2 ? N.s.marquee : N.s.frameH, sec: 1, mode: k % 6 === 3 ? 5 : (k % 6 === 1 ? 2 : 0), I: near ? 12 : 0, range: 14 });
      // a figure in tubes on the first floors: a glass, a bowl, a note, a star ... and chevrons that chase towards the door
      if (len > 5) { const nm = ['glass', 'bowl', 'note', 'star', 'bolt', 'rabbit', 'moon', 'arrow'][k % 8], s = big ? 2.6 : 1.9; neonWall(kit, rig.neon, onFace(f, end * len * 0.22, gf + 2.9 + (k % 3) * 1.1), f.n, s, s, N.s[nm], { col: ledCol(k * 3 + 1), col2: ledCol(k * 3 + 4), mode: nm === 'arrow' ? 4 : [0, 2, 0, 1][k % 4], board: k % 2 === 0, I: near ? 6 : 0, range: 10 }); }
      if (k % 2 === 0 || big) NL.seg(onFace(f, -len / 2, h - 0.3, 0.16), onFace(f, len / 2, h - 0.3, 0.16), { col: ledCol(k + 4), r: 0.045, mode: 5, speed: 0.35 + (k % 3) * 0.15 });
    };
    rows.forEach((b, i) => dressNeon(faceOf(b, 'pz'), i, false));
    let kk = 41; for (const [b, ks] of [[Q, ['px', 'nx']], [NE, ['px', 'nz']], [NW, ['pz', 'nx', 'px']], [SW, ['pz', 'px', 'nx']]]) for (const k of ks) dressNeon(faceOf(b, k), kk++, true);
    // the big blocks traced in light, the towers behind them and the skyline picked out at their crowns
    outlineBuilding(NL, Q, { col: LED.cyan, col2: LED.mag, y0: 4.6, r: 0.07, gain: 1.2 });
    outlineBuilding(NL, NE, { col: LED.mag, col2: LED.yel, r: 0.06, bands: [NE.gf + 3.9 * 5] });
    outlineBuilding(NL, NW, { col: LED.yel, col2: LED.cyan, r: 0.06 });
    outlineBuilding(NL, SW, { col: LED.vio, col2: LED.cyan, r: 0.06, bands: [SW.gf + 16, SW.gf + 32] });
    outlineBuilding(NL, CON, { col: LED.cyan, col2: LED.cyan, corners: [], bands: [0.12], bandMode: 0, r: 0.05 });
    const PALE = [[0.8, 0.9, 1.0], [1.0, 0.95, 0.88]];
    let ti = 0; for (const b of B.list) { if (b.h > 95 && !b.far) outlineBuilding(NL, b, { gain: 0.55, col: PALE[ti % 2], col2: PALE[ti % 2], y0: b.h * 0.25, r: 0.22, corners: [ti % 4, (ti + 2) % 4], bands: [b.h * 0.62], bandMode: 5, out: 0.3, dash: 1.6 }), ti++; else if (b.far && b.h > 150 && (ti++ % 2)) outlineBuilding(NL, b, { gain: 0.5, col: PALE[ti % 2], corners: [ti % 4], y0: b.h * 0.5, r: 0.5, out: 0.5 }); }
    // the giant screen in a running frame, its canopy, the arch of the pedestrian street, the railway's girders and the platform roof
    NL.rect([Q.x, 19.6, 30.72], [0, -1], 19.7, 28.1, { col: LED.cyan, r: 0.065, mode: 3, dash: 4.5, speed: 0.22, gain: 0.95 });
    NL.seg([Q.x - 10.3, 3.98, 28.06], [Q.x + 10.3, 3.98, 28.06], { col: LED.mag, r: 0.05 }); NL.seg([Q.x - 10.3, 4.5, 28.06], [Q.x + 10.3, 4.5, 28.06], { col: LED.cyan, r: 0.035, mode: 5, speed: 0.5 });
    { const m = ARM.B, a = armPt(m, 5, -5.3), c = armPt(m, 5, 5.3), o = [-m.d[0] * 0.24, -m.d[1] * 0.24];
      NL.line([[a[0] + o[0], 0.4, a[1] + o[1]], [a[0] + o[0], 7.55, a[1] + o[1]], [c[0] + o[0], 7.55, c[1] + o[1]], [c[0] + o[0], 0.4, c[1] + o[1]]], { col: LED.pink, r: 0.05, gain: 1.2 });
      NL.seg([a[0] + o[0], 5.45, a[1] + o[1]], [c[0] + o[0], 5.45, c[1] + o[1]], { col: LED.yel, r: 0.04, mode: 5, speed: 0.7 });
      const mid = armPt(m, 5, 0); neonRoof(kit, rig.neon, [mid[0] - m.d[0] * 0.2, 8.75, mid[1] - m.d[1] * 0.2], [-m.d[0], -m.d[1]], 6.4, 1.9, N.hBy['SHIBUYA'] || N.h[0], { col: LED.cyan, col2: LED.pink, frame: N.s.marquee, sec: 1, base: 7.4, I: 26, range: 20 }); }
    for (const s of [-1, 1]) { NL.seg(br.W(-15, 8.32, s * 5.06), br.W(15, 8.32, s * 5.06), { col: LED.grn, r: 0.05, mode: 5, speed: 0.6 }); NL.seg(br.W(-15, 5.52, s * 5.06), br.W(15, 5.52, s * 5.06), { col: LED.cyan, r: 0.04 }); }
    for (const v of [8.15, -6.15]) { const a = along(-75, v), c = along(-17, v); NL.seg([a[0], 11.36, a[1]], [c[0], 11.36, c[1]], { col: LED.grn, r: 0.045, mode: 4, dash: 0.6 }); }
    // LED studs along the guard rails (outside the ring)
    for (const [k, sd, s0, s1] of [['A', -1, 6, 34], ['A', 1, -4, 34], ['C', -1, 8.5, 13.5], ['C', 1, 7, 13.5], ['D', -1, 12, 34], ['D', 1, 11, 34], ['E', -1, 3, 20], ['E', 1, 14, 20]]) { const m = ARM[k], a = armPt(m, s0, sd * (m.hw + 0.45)), c = armPt(m, s1, sd * (m.hw + 0.45)); NL.seg([a[0], 1.0, a[1]], [c[0], 1.0, c[1]], { col: k === 'A' || k === 'D' ? LED.cyan : LED.amb, r: 0.022, mode: 4, dash: 0.5, gain: 0.9 }); }
    // roof-edge signs facing the crossing
    neonRoof(kit, rig.neon, onFace(nwf, 0, NW.h + 2.4, -0.6), nwf.n, 9.5, 2.8, N.hBy['SCRAMBLE'] || N.h[1], { col: LED.yel, col2: LED.mag, frame: N.s.frameH, sec: 0, base: NW.h, mode: 2, I: 40, range: 40 });
    neonRoof(kit, rig.neon, onFace(swf, 0, SW.h + 2.6, -0.6), swf.n, 9, 2.65, N.hBy['CLUB LUNA'], { col: LED.mag, col2: LED.cyan, frame: N.s.marquee, sec: 1, base: SW.h, I: 40, range: 40 });
    neonRoof(kit, rig.neon, [Q.x - 5.4, Q.h + 6.6, 31.4], [0, -1], 5, 5, N.s.moon, { col: LED.yel, col2: LED.cyan, base: Q.h, mode: 2, speed: 0.8 });
    neonRoof(kit, rig.neon, [Q.x + 5.6, Q.h + 6.4, 31.4], [0, -1], 4.6, 4.6, N.s.rabbit, { col: LED.pink, col2: LED.ice, base: Q.h, mode: 0 });
    // the signs' colours as light on the corners of the crossing: pools on the wet road, colour in the rain, mist that holds it
    kit.light(24, 7.5, 16, LED.mag, 90, 34, { key: 3.9 }); kit.light(-24, 7.5, 14, LED.cyan, 80, 34, { key: 3.8 });
    kit.light(20, 7, -20, LED.vio, 70, 32, { key: 3.4 }); kit.light(-19, 7, -20, LED.amb, 60, 30, { key: 3.3 });
    for (const [x, z, c, s] of [[22, 17, LED.mag, 18], [-23, 15, LED.cyan, 18], [19, -21, LED.vio, 16], [-19, -21, LED.amb, 14], [3, 27, LED.pink, 20], [30, -4, LED.yel, 12]]) mistPool(kit, x, z, c, s);

    // ---- holograms (all of them above nine metres, or thin)
    const HA = rig.HA, H = rig.holo;
    const cCrest = HA.add(256, 256, HOLO.crest('月面帝政')), cB1 = HA.add(112, 400, HOLO.banner('夜間外出禁止', 'CURFEW')), cB2 = HA.add(112, 400, HOLO.banner('渋谷第七封鎖区', 'WARD 7'));
    const cRing = HA.add(1020, 64, HOLO.strip('LUNA 10 ◆ YOI ◆ NEON ARCHIVE ◆ SHIBUYA NIGHT MARKET ◆ ')), cRing2 = HA.add(800, 64, HOLO.strip('夜間外出禁止 ● CURFEW ● 第七封鎖区 ● '));
    // (the occupier's banners of light: three, pale — the square's own light is the screens)
    for (const [x, z, y, c, col] of [[11.8, 27.3, 13.6, cB1, LED.cyan], [20.5, -18.5, 14, cB2, LED.yel], [-21.5, -17.5, 13.7, cB1, LED.cyan]]) H.add([x, y, z], 2.6, 9.3, c, { mode: 'bill', col, gain: 0.8, sway: 0.25 });
    // rings of text turning round the cylinder on the fork
    H.ring(TOWER[0], TOWER[1], 9.3, 30, 2.5, cRing, { rep: 3, scroll: 0.02, col: LED.cyan, gain: 1.2 }); H.ring(TOWER[0], TOWER[1], 8.7, 38.5, 1.9, cRing2, { rep: 4, scroll: -0.03, col: LED.yel, gain: 1.0 });
    // the imperial crescent, turning slowly over the station
    { const c = along(-46, 1); H.add([c[0], 35, c[1]], 27, 27, cCrest, { mode: 'spin', speed: 0.1, col: [1.0, 0.7, 0.36], gain: 1.0, sway: 0.5 }); }
    // ---- light in the air: strobes on the towers, traffic on the expressways
    // (no lasers, no coloured searchlights: the sky over this crossing is the towers' own windows)
    for (const b of B.list) if (b.h > 120 && !b.far) kit.glow([b.x - b.w * 0.3, b.h + 3.5, b.z + b.d * 0.3], [0.85, 0.92, 1.0], 8, -0.55, 3);
    kit.glow([TOWER[0], 49.5, TOWER[1]], [0.85, 0.92, 1.0], 6, -0.7, 3);
    { const m = ARM.A, c = armPt(m, 126, 0); expressway(kit, rig.streams, [c[0] - m.r[0] * 95, 16, c[1] - m.r[1] * 95], [c[0] + m.r[0] * 95, 16, c[1] + m.r[1] * 95], { n: 12, speed: 24 }); }
    { const m = ARM.D, c = armPt(m, 118, 0); expressway(kit, rig.streams, [c[0] - m.r[0] * 95, 11, c[1] - m.r[1] * 95], [c[0] + m.r[0] * 95, 11, c[1] + m.r[1] * 95], { n: 12, speed: 21 }); }
    // the overhead line arcs when a train crosses the girders
    const arcL = kit.light(BC[0], 12.5, BC[1], [0.6, 0.8, 1.0], 0, 40, { dyn: true, bake: false, key: 1 }), arcG = kit.glow([BC[0], 12.4, BC[1]], [0, 0, 0], 5, 0, 3);
    kit.updaters.push((dt, t) => { let on = 0; for (const tr of trains) { const x = tr.train.group.position.x; if (Math.abs(x) < tr.train.half + 6) on = 1; }
      const f = on && ((Math.sin(t * 91.3) * 43758.5) % 1 + 1) % 1 > 0.86 ? 1 : 0; arcL.i = f * 120; const gc = kit.glows.col; if (gc) { gc[arcG * 3] = 0.5 * f; gc[arcG * 3 + 1] = 0.75 * f; gc[arcG * 3 + 2] = 1.0 * f; } });
  }
  rig.finish();

  const sky = makeKitSky({ moonDir: new THREE.Vector3(0.38, 0.5, 0.78), moonSize: 0.055, eclipse: 0.35, cloud: 0.88, pillarDir: new THREE.Vector3(-0.25, 0, -0.97), pillarTop: 0.6, pillarGlow: 1,
    hot: [[0, 1, 0.5, 3, 0x3d5a8c], [1, -0.3, 0.3, 2, 0x7a5236], [-0.7, -1, 0.32, 2.5, 0x46588a]] });      // (what the city throws up on the cloud: cold white over the avenue, sodium to the east)
  const painter = new GroundPainter(120, Math.max(1024, kit.q.groundRes));       // the crossing's stripes are the place: never below 1024, even on low
  paintGround(painter, kit, B, { bridges: [{ x: BC[0], z: BC[1], ry: RY, len: 34, w: 11 }, { x: CB[0], z: CB[1], ry: CR, len: 52, w: 12 }] });
  root.add(vid.build()); root.add(vidBig.build()); root.add(boards.build()); root.add(sig.build());
  const steamMesh = steam.build(); root.add(steamMesh); kit.fx.push(steamMesh);
  const rim = [1.0, 0.35, 0.8];
  const stg = assembleStage(kit, {
    name: 'stage1', arena: 23, painter, sky, facades: B, facadeOpts: { shop, shopEmis: 2.3, roomEmis: 1.7, film: 0.25 }, signs,
    ground: { water: 0.53, wear: 0.5, lmGain: 1.0, paint2: 0xc9a227, outside: 0x3c3c40, streak: [1.28, 1.42] },
    onQuality: (q, name) => rig.setQuality(name),
    toon: (U) => {
      U.uLightDir.value.set(-0.35, 0.72, 0.6).normalize(); U.uLightCol.value.setRGB(0.93, 0.92, 0.97); U.uShadeCol.value.setRGB(0.56, 0.54, 0.82); U.uSkinShade.value.setRGB(0.93, 0.78, 0.86);
      U.uRimCol.value.setRGB(rim[0], rim[1], rim[2]); U.uRimDir.value.set(-0.85, 0.25, -0.45).normalize(); U.uRimCol2.value.setRGB(0.2, 0.75, 1.0); U.uRimDir2.value.set(0.85, 0.2, -0.5).normalize();
      U.uShadowAlpha.value = 0.5;
    },
    // the giant screen is the key light of the place: her rim light follows what it shows
    update: (dt, t) => { const c = bigCol(t), k = Math.min(1, dt * 2); for (let j = 0; j < 3; j++) rim[j] += ((0.55 + 0.6 * Math.pow(c[j], 0.4545)) * [1.0, 0.6, 0.9][j] - rim[j]) * k; GU.uRimCol.value.setRGB(rim[0], rim[1], rim[2]); },
    dispose: () => { live.tex.dispose(); },
  });
  stg.dbg = dbg; dbg.adMs = AA.ms | 0; stg.neon = rig;
  // a photograph for the boards has come (main.js, while the title or the lobby is up): the boards that carry it are painted
  // again; when the last has come the atlases let their canvases go
  stg.kvRefresh = (key) => { for (const [A, r] of KVC[key] || []) A.repaint(r); if (!keyVisualsLeft(G)) { AA.release(); AB.release(); } };
  return stg;
}
