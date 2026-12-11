// ACT 2 — 秋葉原・電脳街 (Akihabara, the Electric Ward).
// 中央通り seen north from the junction: on the left the yellow sign-covered slab of 〈世界の電波会館〉 with its fin sign and its
// mascot, standing back behind a small square; in the middle the avenue passing under the dark-green truss of the railway
// (電気街口); on the right the red arcade. South of the junction the avenue is a canyon of illustrated building wraps and
// stacked signboards. +z is north; +x is WEST (to her left when she faces north).
import { Kit, SignSet, Batch, stdMaterial, GlowSet } from './realkit.js';
import { GroundPainter } from './kit_ground.js';
import { FacadeSet } from './kit_facade.js';
import { makeKitSky, makeSearchlights, makePatrolCraft } from './kit_sky.js';
import { districtSigns, districtShops, F_GOTHIC, F_LATIN, F_MINCHO } from './kit_signs.js';
import { propsAtlas, lampPost, utilityPole, stringPoles, vending, acUnit, guardRail, roadSign, aFrame, manhole, vertSign, wallSign, billboard, pylon, barricade, banner, lantern, roofClutter, awning, antenna } from './kit_props.js';
import { assembleStage } from './kit_stage.js';
import { texSteel, texConcrete } from './realtex.js';
import { ensureModelArt } from './model_art.js';
import { AdAtlas, BoardSet, VideoSet, makeLiveAds, SignalSet, signalMast, faceOf, onFace, groundContact, railBridge, bridgeTrain, car, scooter, bicycle, umbrella, SteamSet, steadySeed, roundedPath, gachaRow, standee, nobori, faceClutter } from './kit_city.js';
import { moeAdIndex, MOE_SHOP_ADS, setMoeModels } from './moe_art.js';
import { NEON, neonCol, neonRig, neonWall, neonVert, neonRoof, outlineBuilding, HoloSet, HOLO, expressway, mistPool } from './kit_neon.js';

const AV = 17, CS = 17;            // building lines: |x| = AV along the southern avenue, |z| = CS along the cross street
const RX = 10.5, RZ = 8;           // kerb lines of the southern avenue and of the cross street
const NX0 = -19, NX1 = 2, NC = -8.5;   // the avenue north of the junction is offset east: kerbs at x = NX0 and NX1, centre NC
const LM = { x0: 6, x1: 30, z0: 26, z1: 39.4 };          // footprint of the yellow landmark; the square lies in front of it
const TINTS = [0x8f8b84, 0x7c7a78, 0xa39a8c, 0x6f747a, 0x8a8078, 0xb0aca4, 0x5e6066, 0x93897c, 0x787068, 0x9c958a];

function paintGround(P, kit, B) {
  const A = P.A, R = kit.R, S = P.size / 2, all = (c) => c.fillRect(-S, -S, 2 * S, 2 * S);
  const K = [[-S - 9, -RZ, 0], [-RX, -RZ, 4.5], [-RX, -S - 9, 0], [RX, -S - 9, 0], [RX, -RZ, 4.5], [S + 9, -RZ, 0], [S + 9, RZ, 0], [NX1, RZ, 4], [NX1, S + 9, 0], [NX0, S + 9, 0], [NX0, RZ, 4.5], [-S - 9, RZ, 0]];
  const road = (c) => roundedPath(c, K);
  // ---- pavements, then the carriageway cut into them
  A.fillStyle = '#857f76'; all(A); P.chan(P.K, 'b', 1, all);
  P.noise(A, 36, 'multiply', 0.4, 1);
  // the square in front of the landmark: paler slabs in bands, a dark border
  A.fillStyle = '#8e8a80'; A.fillRect(NX1 + 0.4, RZ + 0.4, LM.x1 - NX1 - 0.4, LM.z0 - RZ - 0.4); A.fillStyle = '#6a665e'; for (let z = RZ + 3; z < LM.z0; z += 3.2) A.fillRect(NX1 + 0.4, z, LM.x1 - NX1 - 0.4, 0.22); for (let x = NX1 + 4; x < LM.x1; x += 4.6) A.fillRect(x, RZ + 0.4, 0.22, LM.z0 - RZ - 0.4);
  // tactile paving at the crossings
  A.fillStyle = '#b89a2c'; for (const [x, z, w, d] of [[0, -RZ - 0.75, 5, 0.6], [RX + 0.75, -12, 0.6, 4.4], [-RX - 0.75, -12, 0.6, 4.4], [14.5, RZ + 0.75, 4.4, 0.6], [14.5, -RZ - 0.75, 4.4, 0.6], [-23.5, RZ + 0.75, 4.4, 0.6], [-23.5, -RZ - 0.75, 4.4, 0.6], [NX1 + 0.75, 12.5, 0.6, 4.4], [NX0 - 0.75, 12.5, 0.6, 4.4]]) A.fillRect(x - w / 2, z - d / 2, w, d);
  A.save(); A.strokeStyle = '#a39f96'; A.lineWidth = 0.7; road(A); A.stroke(); A.fillStyle = '#48484c'; A.fill(); A.restore();
  P.chan(P.K, 'b', 0, (c) => { road(c); c.fill(); });
  A.save(); road(A); A.clip(); P.noise(A, 46, 'multiply', 0.55, 1); P.noise(A, 11, 'multiply', 0.3, 2);
  for (let i = 0; i < 12; i++) P.patch((R() - 0.5) * 80, (R() - 0.5) * 80, 1.2 + R() * 3, 3 + R() * 9, 0.8 + R() * 0.28);
  A.restore();
  P.raise((c) => { c.beginPath(); c.rect(-S, -S, 2 * S, 2 * S); roundedPath(c, K, false); c.fill('evenodd'); }, 0.1);
  P.lower((c) => { c.lineWidth = 1.7; road(c); c.stroke(); }, 0.8);
  P.dirt((c) => { c.lineWidth = 0.9; road(c); c.stroke(); }, 0.72);
  P.noise(P.S, 30, 'multiply', 0.5, 1, [1, 0, 0]); P.noise(P.S, 7, 'multiply', 0.22, 2, [1, 0, 0]);
  P.noise(P.S, 13, 'multiply', 0.5, 2, [0, 1, 0]);
  // ---- road markings (traffic keeps left: facing north, that is the +x side)
  P.zebra(0, -12, 2 * RX - 0.8, 4.4, 'x'); P.zebra(NC, 12.5, NX1 - NX0 - 0.8, 4.4, 'x');
  P.zebra(14.5, 0, 2 * RZ - 0.6, 4.4, 'z'); P.zebra(-23.5, 0, 2 * RZ - 0.6, 4.4, 'z');
  P.line(0.3, -16.8, RX - 0.4, -16.8, 0.45); P.line(NX0 + 0.4, 17, NC - 0.3, 17, 0.45);                        // stop lines
  P.line(19.2, 0.3, 19.2, RZ - 0.4, 0.45); P.line(-28, -0.3, -28, -RZ + 0.4, 0.45);
  P.line(0, -17, 0, -S, 0.2, 'g'); P.line(NC, 17.4, NC, S, 0.2, 'g');                                          // centre lines (yellow)
  for (const q of [-1, 1]) { for (const lx of [3.45, 6.9]) P.line(q * lx, -18, q * lx, -S, 0.15, 'r', [5, 5]); P.line(q * (RX - 0.35), -17.5, q * (RX - 0.35), -S, 0.15);
    for (const lx of [3.45, 6.9]) P.line(NC + q * lx, 18, NC + q * lx, S, 0.15, 'r', [5, 5]); P.line(NC + q * 10.15, 17.5, NC + q * 10.15, S, 0.15);
    P.line(q * 20, q * 4, q * S, q * 4, 0.15, 'r', [5, 5]); P.line(q > 0 ? 19.8 : -28.6, 0, q * S, 0, 0.15); }
  for (const [lx, kind] of [[1.75, 'right'], [5.2, 'straight'], [8.6, 'left']]) { P.arrow(lx, -25, 4.5, Math.PI, kind); P.arrow(NC - lx, 25, 4.5, 0, kind); }
  P.text('速度落せ', 5.2, -37, 3.2, Math.PI, 'r', 2.6); P.text('電気街', NC - 5.2, 34, 3.0, 0, 'r', 2.6);
  // ---- wear
  P.lower((c) => { c.lineWidth = 0.55; for (const lx of [1.75, 5.2, 8.6]) for (const q of [1, -1]) for (const o of [-0.85, 0.85]) { c.beginPath(); c.moveTo(q * lx + o, -S); c.lineTo(q * lx + o, -8); c.moveTo(NC + q * lx + o, 8); c.lineTo(NC + q * lx + o, S); c.stroke(); } for (const lz of [2, 6]) for (const q of [1, -1]) for (const o of [-0.85, 0.85]) { c.beginPath(); c.moveTo(-S, q * lz + o); c.lineTo(S, q * lz + o); c.stroke(); } }, 0.9);
  for (let i = 0; i < 56; i++) P.dip((R() - 0.5) * 70, (R() - 0.5) * 70, 1.2 + R() * 3.4, 0.5 + R() * 0.3);
  for (const [x, z, r] of [[-3.5, 4.5, 4.2], [5.5, -2.5, 3.6], [-6, 12.5, 3.0], [-8, -9, 3.4], [12, 6, 2.6], [10, 16, 3.2], [16, 20, 2.6], [-13.5, 13, 2.8]]) P.dip(x, z, r, 0.42);
  for (let i = 0; i < 30; i++) P.shadow((R() - 0.5) * 22 + (R() < 0.3 ? NC : 0), (R() - 0.5) * 100, 0.5 + R() * 1.3, 0.5 + R() * 0.3);
  for (let i = 0; i < 18; i++) P.crack((R() - 0.5) * 70, (R() - 0.5) * 70, 3 + R() * 7, R() * 6.28, R);
  A.fillStyle = '#26262a'; for (const sx of [1, -1]) for (const z of [-40, -27]) A.fillRect(sx * (RX - 0.25) - 0.22, z - 0.3, 0.44, 0.6); for (const x of [NX0 + 0.25, NX1 - 0.25]) for (const z of [24, 36]) A.fillRect(x - 0.22, z - 0.3, 0.44, 0.6);
  // under the bridge the road stays darker and drier
  P.raise((c) => c.fillRect(NX0 - 6, 40.2, NX1 - NX0 + 12, 9.6), 0.2); P.dirt((c) => c.fillRect(NX0 - 6, 40.2, NX1 - NX0 + 12, 9.6), 0.8);
  groundContact(P, B.list, S);
  P.contacts(kit.contacts);
}

export function makeTrain(n, livery = 0) {
  const b = new Batch(), PA = propsAtlas().r, A = { train: PA.trains[livery % PA.trains.length] }, L = 19.5, gap = 0.5;
  for (let i = 0; i < n; i++) {
    const cx = (i - (n - 1) / 2) * (L + gap);
    b.box(cx, 0.45 + 1.325, 0, L, 2.65, 2.9, { col: 0xc9ccd0, rough: 0.35, metal: 0.5, faces: { pz: { uv: A.train, col: 0xffffff }, nz: { uv: A.train, col: 0xffffff }, py: { col: 0x6a6c70, rough: 0.7 } } });
    b.box(cx, 0.28, 0, L - 3, 0.5, 2.2, { col: 0x1e1f22, rough: 0.7 });
    for (const s of [-1, 1]) b.box(cx + s * 6.6, 0.26, 0, 3.2, 0.5, 2.5, { col: 0x26272a, rough: 0.7 });
    b.box(cx, 3.24, 0, 5, 0.28, 1.8, { col: 0x8a8c90, rough: 0.6 });
    if (i % 3 === 1) { for (const s of [-1, 1]) { b.tube([cx - 1.2, 3.12, s * 0.5], [cx, 4.1, s * 0.35], 0.03, 0.03, 4, { col: 0x3a3c40, metal: 0.7, rough: 0.5 }); b.tube([cx, 4.1, s * 0.35], [cx - 0.9, 5.08, s * 0.3], 0.03, 0.03, 4, { col: 0x3a3c40, metal: 0.7, rough: 0.5 }); } b.box(cx - 0.9, 5.1, 0, 0.12, 0.05, 1.5, { col: 0x55585c, metal: 0.8, rough: 0.4 }); }
  }
  const half = n * (L + gap) / 2 - gap / 2;
  for (const s of [-1, 1]) {   // cab ends: windscreen, destination band, lamps
    b.box(s * (half + 0.02), 2.25, 0, 0.04, 1.0, 2.3, { col: 0x16181c, rough: 0.15 });
    b.box(s * (half + 0.03), 2.92, 0, 0.04, 0.26, 1.5, { col: [1.0, 0.8, 0.4], emis: 3 });
    for (const q of [-1, 1]) b.box(s * (half + 0.03), 1.05, q * 0.95, 0.04, 0.16, 0.3, { col: s > 0 ? [1.0, 0.96, 0.86] : [1.0, 0.12, 0.1], emis: s > 0 ? 9 : 5 });
  }
  const mesh = b.build(stdMaterial({ atlas: propsAtlas().tex, emis: 3.2, detN: 0.2, detA: 0.4 }));
  const g = new THREE.Group(); g.add(mesh);
  const gl = new GlowSet();
  for (const q of [-1, 1]) { gl.add([half + 0.2, 1.05, q * 0.95], [1.0, 0.95, 0.82], 3.4, 0, 3); gl.add([-half - 0.2, 1.05, q * 0.95], [1.0, 0.1, 0.08], 1.6, 0, 2); }
  g.add(gl.build());
  return { group: g, half };
}


// ------------------------------------------------------------------ the landmark's own sign work, the arcade's, the station's (all invented)
const YEL = '#ffd000', BLK = '#131313', RED = '#e0161f', PAPER = '#efede4';
function fit(x, str, cx, cy, maxW, size, font, weight = 900, align = 'center') {
  x.font = `${weight} ${size}px ${font}`; const w = x.measureText(str).width; if (w > maxW) { size *= maxW / w; x.font = `${weight} ${size}px ${font}`; }
  x.textAlign = align; x.textBaseline = 'middle'; x.fillText(str, cx, cy);
}
// Lettering in the manner of a sign lit with tubes: the letter in solid colour, a dark edge dropped behind it, and a pale
// line run round it where the tube sits. (Alpha: the landmark carries its yellow as signs on a white front — the make of
// the building it is a nod to — and the name on them is this game's own, set in its own lettering.)
function neon(x, str, cx, cy, maxW, size, font, col = RED, tube = '#ffe6da') {
  x.font = `900 ${size}px ${font}`; const w = x.measureText(str).width; if (w > maxW) { size *= maxW / w; x.font = `900 ${size}px ${font}`; }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.strokeStyle = BLK; x.lineWidth = size * 0.11; x.strokeText(str, cx + size * 0.018, cy + size * 0.026);
  x.fillStyle = col; x.fillText(str, cx, cy);
  x.strokeStyle = tube; x.lineWidth = Math.max(1.2, size * 0.026); x.strokeText(str, cx, cy);
}
function paintMainSign(x, w, h) {
  const e = h * 0.05;
  x.fillStyle = YEL; x.fillRect(0, 0, w, h); x.fillStyle = BLK; x.fillRect(0, 0, w, e); x.fillRect(0, h - e, w, e); x.fillRect(0, 0, e, h); x.fillRect(w - e, 0, e, h);
  x.fillStyle = RED; x.beginPath(); x.arc(w * 0.085, h * 0.47, h * 0.29, 0, 7); x.fill(); x.strokeStyle = BLK; x.lineWidth = h * 0.02; x.stroke();
  x.fillStyle = '#fff'; fit(x, '電', w * 0.085, h * 0.485, h * 0.5, h * 0.38, F_GOTHIC);
  x.fillStyle = BLK; fit(x, '世界の', w * 0.225, h * 0.44, w * 0.115, h * 0.3, F_GOTHIC);
  neon(x, '電波会館', w * 0.545, h * 0.44, w * 0.5, h * 0.6, F_GOTHIC);
  x.fillStyle = BLK; fit(x, '電子部品・無線・模型・ホビーの殿堂', w * 0.47, h * 0.845, w * 0.6, h * 0.105, F_GOTHIC, 800);
  x.fillStyle = BLK; x.fillRect(w * 0.815, e * 2.2, w * 0.185 - e * 2.2, h - e * 4.4);
  x.fillStyle = YEL; fit(x, 'AKIHABARA', w * 0.9, h * 0.36, w * 0.14, h * 0.15, F_LATIN, 700); fit(x, 'DENPA', w * 0.9, h * 0.56, w * 0.14, h * 0.2, F_LATIN, 700); fit(x, 'KAIKAN', w * 0.9, h * 0.75, w * 0.14, h * 0.15, F_LATIN, 700);
}
// one line of the floor guide: paper, the floor on yellow, what is sold there
function paintBand(x, w, h, items, fl) {
  x.fillStyle = PAPER; x.fillRect(0, 0, w, h); x.fillStyle = BLK; x.fillRect(0, 0, w, h * 0.055); x.fillRect(0, h * 0.945, w, h * 0.055);
  x.fillStyle = YEL; x.fillRect(0, h * 0.055, h * 1.3, h * 0.89); x.fillStyle = BLK; fit(x, fl, h * 0.65, h * 0.53, h * 1.0, h * 0.56, F_LATIN, 700);
  const x0 = h * 1.45, seg = (w - x0 - h * 0.12) / items.length;
  items.forEach((t, i) => { x.fillStyle = i === 1 ? RED : BLK; fit(x, t, x0 + seg * (i + 0.5), h * 0.53, seg * 0.88, h * 0.5, F_GOTHIC); if (i) { x.fillStyle = '#9a968a'; x.fillRect(x0 + seg * i - 1, h * 0.27, 2, h * 0.46); } });
}
function paintFin(x, w, h) {
  x.fillStyle = YEL; x.fillRect(0, 0, w, h); x.fillStyle = BLK; x.fillRect(0, 0, w * 0.06, h); x.fillRect(w * 0.94, 0, w * 0.06, h); x.fillRect(0, 0, w, w * 0.06);
  x.fillStyle = RED; x.beginPath(); x.arc(w / 2, w * 0.66, w * 0.39, 0, 7); x.fill(); x.fillStyle = '#fff'; fit(x, '電', w / 2, w * 0.68, w * 0.6, w * 0.5, F_GOTHIC);
  x.fillStyle = BLK; ['世', '界', 'の'].forEach((c, i) => fit(x, c, w / 2, w * (1.42 + i * 0.5), w * 0.6, w * 0.44, F_GOTHIC));
  const ch = ['電', '波', '会', '館'], top = w * 2.95, bot = h - w * 0.8, ph = (bot - top) / 4;
  ch.forEach((c, i) => neon(x, c, w / 2, top + ph * (i + 0.5), w * 0.84, Math.min(w * 0.92, ph * 0.9), F_GOTHIC));
  x.fillStyle = BLK; x.fillRect(0, h - w * 0.66, w, w * 0.66); x.fillStyle = YEL; fit(x, 'DENPA', w / 2, h - w * 0.33, w * 0.84, w * 0.3, F_LATIN, 700);
}
function paintArcade(x, w, h) {
  x.fillStyle = '#c4141c'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; fit(x, 'GAME', w * 0.24, h * 0.5, w * 0.36, h * 0.52, F_LATIN, 700);
  x.fillRect(w * 0.45, h * 0.18, w * 0.012, h * 0.64); fit(x, 'ツクヨミ', w * 0.72, h * 0.42, w * 0.5, h * 0.5, F_GOTHIC); fit(x, '電脳遊戯館  6 FLOORS', w * 0.72, h * 0.8, w * 0.5, h * 0.16, F_GOTHIC, 700);
}
function paintArcadeFin(x, w, h) {
  x.fillStyle = '#c4141c'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff';
  ['ゲ', '|', 'ム', 'ツ', 'ク', 'ヨ', 'ミ'].forEach((c, i) => { if (c === '|') x.fillRect(w * 0.44, h * (0.04 + i * 0.132), w * 0.12, h * 0.1); else fit(x, c, w / 2, h * (0.09 + i * 0.132), w * 0.84, Math.min(w * 0.9, h * 0.12), F_GOTHIC); });
}
function paintExit(x, w, h) {
  x.fillStyle = '#f4f5f2'; x.fillRect(0, 0, w, h); x.fillStyle = '#2f9a4a'; x.fillRect(0, h * 0.84, w, h * 0.16); x.fillStyle = '#ffd000'; x.fillRect(0, 0, h * 0.95, h * 0.84);
  x.fillStyle = '#16181c'; fit(x, '出口', h * 0.47, h * 0.42, h * 0.8, h * 0.4, F_GOTHIC); fit(x, '電気街口', w * 0.44, h * 0.4, w * 0.44, h * 0.6, F_GOTHIC);
  fit(x, '秋葉原駅', w * 0.83, h * 0.28, w * 0.28, h * 0.3, F_GOTHIC, 700); x.fillStyle = '#4a4e55'; fit(x, 'Electric Town Gate', w * 0.83, h * 0.62, w * 0.28, h * 0.2, F_LATIN, 600);
}
// red-and-white lattice mast on the landmark's roof
function radioMast(kit, x, y, z, h) {
  const st = kit.batch('steel', { det: texSteel(), detN: 0.9, detA: 0.9 }), P = [[1, 1], [1, -1], [-1, -1], [-1, 1]], n = 7;
  for (let i = 0; i < n; i++) {
    const y0 = y + h * i / n, y1 = y + h * (i + 1) / n, r0 = 1.5 * (1 - 0.78 * i / n), r1 = 1.5 * (1 - 0.78 * (i + 1) / n), c = { col: i % 2 ? 0xe8e4dc : 0xc8402a, rough: 0.5, metal: 0.4, emis: 0.3 };
    for (let k = 0; k < 4; k++) { const a = P[k], b = P[(k + 1) % 4]; st.tube([x + a[0] * r0, y0, z + a[1] * r0], [x + a[0] * r1, y1, z + a[1] * r1], 0.07, 0.06, 4, c); st.tube([x + a[0] * r0, y0, z + a[1] * r0], [x + b[0] * r1, y1, z + b[1] * r1], 0.035, 0.035, 4, c); st.tube([x + a[0] * r1, y1, z + a[1] * r1], [x + b[0] * r1, y1, z + b[1] * r1], 0.03, 0.03, 4, c); }
  }
  st.tube([x, y + h, z], [x, y + h + 5, z], 0.05, 0.02, 5, { col: 0xd8d8d4, rough: 0.5, metal: 0.5, emis: 0.3 });
  for (const [yy, s] of [[h + 5, 6], [h * 0.66, 4], [h * 0.33, 4]]) kit.glow([x, y + yy, z], [1.0, 0.1, 0.08], s, yy > h ? 0.5 : 0, 2.5);
  const b = kit.batch('props'); for (const [dy, a] of [[h * 0.45, 0.6], [h * 0.6, 3.4]]) { b.at(x + Math.cos(a) * 0.9, y + dy, z + Math.sin(a) * 0.9, -a + Math.PI / 2, 1, 0.2); b.lathe(0, 0, 0, [[0, 0], [0.5, 0.08], [0.75, 0.3]], 10, { col: 0xd8d8d4, rough: 0.5, emis: 0.2 }); b.pop(); }
}

export function buildAkiba(G) {
  const kit = new Kit(G, { seed: 86420 }), R = kit.R, root = kit.root;
  kit.mood = { zen: 0x121327, hor: 0x271e38, glow: 0x34182a, ambSky: [0.05, 0.048, 0.084], ambGnd: [0.085, 0.064, 0.07], expo: 1.0, fog: 0.007, cloudBase: 150, cloudRamp: 120, wet: 1, mist: 1.5, mistCol: 0x1e0f22 };
  const S = districtSigns('akiba', (A, x) => {
    x.clearance = A.add(330, 64, (d, w, h) => { d.rect(0, 0, w, h, '#e8b800', 0.3); d.frame(0, 0, w, h, 5, '#141414', 0.05); d.text('桁下制限高 ４.５ｍ', w / 2, h * 0.54, { size: h * 0.56, col: '#141414', em: 0.08, weight: 900, maxW: w - 24, font: F_GOTHIC }); });
  });
  const shop = districtShops('akiba'), props = propsAtlas();
  kit.batch('props', { atlas: props.tex, emis: 4 });
  const signs = new SignSet(S.tex), B = new FacadeSet(kit);
  const pick = (a) => a[Math.floor(R() * a.length) % a.length];
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---- the illustrated advertising: every commercial ad of the catalogue somewhere, the big ones large
  setMoeModels(ensureModelArt(G));      // (the faces on the boards: figures of the game's own make — model_art.js)
  const AA = new AdAtlas(2048, 2048, kit.q.ad), M = moeAdIndex;
  const WRAP = ['maid', 'card', 'figure', 'anime', 'pc'].map((id) => AA.moe(320, 860, M(id))), HIB_T = AA.moe(320, 860, M('tsubaki'));      // (the keeper of the ward, on the one great wrap that closes the avenue)
  const DENPA = AA.moe(240, 500, M('denpa')), POST = ['idol', 'manga', 'event', 'cos', 'novel'].map((id) => AA.moe(330, 500, M(id)));
  const HIB_W = AA.moe(640, 360, M('hibana')), ARC_W = AA.moe(640, 360, M('arcade')), GAME_W = AA.moe(640, 360, M('game'));
  const SMALL = MOE_SHOP_ADS.map((i) => AA.moe(98, 150, i)), WANTED = AA.moe(98, 150, M('wanted')), EDICT = AA.moe(98, 150, M('edict'));
  const boards = new BoardSet(AA.texture());
  const A2 = new AdAtlas(2048, 1024, kit.q.ad);
  const MAIN = A2.add(1020, 260, paintMainSign), ARC = A2.add(600, 260, paintArcade);
  const FIN = A2.addRot(96, 1020, paintFin), ARF = A2.addRot(96, 900, paintArcadeFin);
  const BANDS = [['2F', ['電子部品', '半導体', '真空管']], ['3F', ['無線機', 'オーディオ', '測定器']], ['4F', ['模型', 'フィギュア', 'ドール']], ['5F', ['トレカ', '同人誌', 'ゲーム']]].map(([fl, it]) => A2.add(520, 104, (x, w, h) => paintBand(x, w, h, it, fl)));
  const EXIT = A2.add(900, 124, paintExit);
  // (Alpha) four more wide boards for the street's second-floor line, so the same two do not come round at every other lot
  const WIDE2 = ['vt', 'karaoke', 'drink', 'vr'].map((id) => A2.moe(480, 270, M(id)));
  const boards2 = new BoardSet(A2.texture());
  const live = makeLiveAds(kit, [M('vt'), M('karaoke'), M('drink'), M('ramen'), M('vr'), M('idol'), M('game')], { period: 8 });
  const vid = new VideoSet(boards.tex, [ARC_W, GAME_W, HIB_W], null, live), sig = new SignalSet(), steam = new SteamSet();
  const scr = [];
  const screen = (p, n, w, h, o = {}) => {
    const hd = vid.add(V3(p[0] + n[0] * 0.22, p[1], p[2] + n[1] * 0.22), V3(n[1], 0, -n[0]), w, h, Object.assign({ ticker: 0 }, o));
    const b = kit.batch('props'); b.at(p[0], p[1], p[2], Math.atan2(n[0], n[1])); b.box(0, 0, 0.02, w + 0.5, h + 0.5, 0.3, { col: 0x16171a, rough: 0.5, metal: 0.5, skip: 'pz' }); b.pop();
    const L = kit.light(p[0] + n[0] * 6, p[1] - h * 0.15, p[2] + n[1] * 6, [1, 1, 1], o.I || 90, o.range || 56, { dyn: true, bake: false, key: o.key || 4 });
    scr.push({ h: hd, L, I: o.I || 90, g: kit.glow([p[0] + n[0] * 2, p[1], p[2] + n[1] * 2], [0.06, 0.06, 0.06], Math.sqrt(w * h) * 2.6, 0, 0) }); return hd;
  };
  const hangOn = (set, f, t, y, w, h, rect, o = {}) => { set.mode = o.mode !== undefined ? o.mode : 2; wallSign(kit, set, onFace(f, t, y), f.n, w, h, rect, Object.assign({ gain: 2.2, I: 0.45, range: 28 }, o)); set.mode = 0; };
  const hang = (f, t, y, w, h, rect, o) => hangOn(boards, f, t, y, w, h, rect, o);

  // ---- buildings
  let vi = 0, di = 0, hi = 0, wi = 0, pi = 0;
  const mk = (o) => {
    const fh = o.floorH || (3.2 + R() * 0.5), floors = o.floors || (7 + Math.floor(R() * 4)), gf = 4.26, st = R();
    let w = { winW: 0.55 + R() * 0.25, winH: 0.46 + R() * 0.14, bayW: 2.3 + R() * 1.4, recess: 0.16 + R() * 0.1, clad: pick(['tile', 'tile', 'concrete', 'brick', 'tile']), tint: pick(TINTS) };
    if (st < 0.36) w = { winW: 0.9 + R() * 0.07, winH: 0.5 + R() * 0.12, bayW: 2.6 + R() * 1.6, recess: 0.1, clad: pick(['tile', 'panel', 'panel', 'concrete']), tint: pick(TINTS) };
    else if (st > 0.82) w = { winW: 0.965, winH: 0.84, bayW: 1.5 + R() * 0.7, recess: 0.05, clad: 'panel', tint: pick([0x4a4e55, 0x5c6066, 0x3c4046, 0x6a6e72]) };
    const g = 0.14 + R() * 0.2;
    return B.add(Object.assign({ h: gf + floors * fh + 1.0, floorH: fh, gf, lit: 0.3 + R() * 0.5, warm: 0.12 + R() * 0.3, glow: [g, g * 0.92, g * 0.8] }, w, o));
  };
  const lots = [];             // street faces to dress: { f, canyon }
  const rowZ = (side, z0, z1, xl, o = {}) => { let z = z0; while (z < z1 - 5) { let w = 7 + R() * 9; if (z + w > z1 - 6) w = z1 - z; const d = 15 + R() * 10; const b = mk(Object.assign({ x: xl + side * d / 2, z: z + w / 2, w: d, d: w - 0.4, fronts: side > 0 ? 8 : 4 }, o)); lots.push({ f: faceOf(b, side > 0 ? 'nx' : 'px'), canyon: z1 <= 0 }); z += w; } };
  const rowX = (side, x0, x1, o = {}) => { let x = x0; while (x < x1 - 5) { let w = 7 + R() * 9; if (x + w > x1 - 6) w = x1 - x; const d = 15 + R() * 10; const b = mk(Object.assign({ x: x + w / 2, z: side * (CS + d / 2), w: w - 0.4, d, fronts: side > 0 ? 2 : 1 }, o)); lots.push({ f: faceOf(b, side > 0 ? 'nz' : 'pz') }); x += w; } };
  // the landmark: 〈世界の電波会館〉 — ten storeys in white panel and long windows, its yellow carried by its signs
  const LMK = B.add({ x: (LM.x0 + LM.x1) / 2, z: (LM.z0 + LM.z1) / 2, w: LM.x1 - LM.x0, d: LM.z1 - LM.z0, h: 4.26 + 9 * 3.4 + 1.0, floorH: 3.4, gf: 4.26, clad: 'panel', tint: 0xe6e4dc, winW: 0.95, winH: 0.46, bayW: 2.4, recess: 0.08, lit: 0.8, warm: 0.3, fronts: 2 | 8, glow: [0.34, 0.33, 0.3], seed: 211 });
  const W1 = mk({ x: 42.2, z: 28.2, w: 23.6, d: 22.4, floors: 8, fronts: 2 | 8, clad: 'tile', tint: 0x8a8078 });
  const ARB = B.add({ x: -36, z: 27.8, w: 24, d: 21.6, h: 4.26 + 8 * 3.6 + 1.0, floorH: 3.6, gf: 4.26, clad: 'panel', tint: 0xb4161c, winW: 0.34, winH: 0.4, bayW: 3.0, recess: 0.1, lit: 0.9, warm: 0.1, fronts: 2 | 4, glow: [0.5, 0.12, 0.1], seed: 173 });
  const SWB = mk({ x: 30, z: -30, w: 26, d: 26, floors: 10, fronts: 1 | 8, clad: 'tile', tint: 0x77787c });
  const SEB = mk({ x: -31, z: -29, w: 28, d: 24, floors: 9, fronts: 1 | 4, clad: 'concrete', tint: 0xa09c94, winW: 0.9, winH: 0.5, bayW: 3.4, recess: 0.12 });
  rowZ(1, -160, -43, AV); rowZ(-1, -160, -41, -AV);
  rowZ(1, 51.5, 64, LM.x0, { floors: 8 }); rowZ(-1, 51.5, 64, -24, { floors: 9 });
  rowX(1, 54, 160); rowX(-1, 43, 160); rowX(1, -160, -48); rowX(-1, -160, -45);
  // the block that closes the avenue beyond the bridge
  const VT = mk({ x: -9, z: 77, w: 30, d: 26, floors: 16, floorH: 3.7, fronts: 2, clad: 'panel', tint: 0x55595f, winW: 0.9, winH: 0.5, bayW: 3 });
  for (let i = 0; i < 26; i++) { const a = R() * 6.283, r = 76 + R() * 90, x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.abs(x) < 50 || Math.abs(z) < 50) continue; B.add({ x, z, w: 16 + R() * 18, d: 16 + R() * 18, h: 46 + R() * 60, clad: pick(['panel', 'tile', 'concrete']), tint: pick(TINTS), winW: 0.8 + R() * 0.15, winH: 0.5 + R() * 0.2, bayW: 2.4 + R() * 1.2, lit: 0.25 + R() * 0.4, warm: 0.2, recess: 0.08 }); }
  for (let i = 0; i < 90; i++) { const a = R() * 6.283, r = 170 + R() * 420, x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.abs(x) < 50 || Math.abs(z) < 44) continue; B.add({ x, z, w: 24 + R() * 36, d: 24 + R() * 36, h: 60 + R() * 170 + (R() < 0.12 ? 120 : 0), rot: R() * 3, far: true, clad: 'panel', tint: pick([0x4a4e55, 0x5c6066, 0x6a6e72, 0x777a80]), winW: 0.9, winH: 0.6, bayW: 3, floorH: 3.8, lit: 0.2 + R() * 0.35, warm: 0.25, recess: 0 }); }
  for (const b of B.list) if (b.h > 95) { kit.glow([b.x, b.h + 2, b.z], [1.0, 0.1, 0.08], 7, 0.4 + (b.seed % 3) * 0.1, 2.5); if (b.h > 150) kit.glow([b.x + b.w * 0.4, b.h * 0.66, b.z + b.d * 0.4], [1.0, 0.1, 0.08], 5, 0, 2); }

  // ---- the landmark's front (Alpha): the great name board on the parapet, the blade sign on the corner, a floor guide up
  // one side with a screen over it, one tall poster on the other, and the rest left as white front and lit windows
  const lf = faceOf(LMK, 'nz'), le = faceOf(LMK, 'nx'), right = V3(-1, 0, 0), zf = LM.z0 - 0.14;
  for (let i = 0; i < 4; i++) boards2.add(V3(LM.x1 - 0.7 - 4.8, 7.4 + i * 3.4, zf), right, 9.6, 1.92, BANDS[i], 1.9, steadySeed(i), null, 0);
  boards2.add(V3(LMK.x, 32.6, zf), right, 23.6, 6.0, MAIN, 2.3, steadySeed(9), null, 0);
  { const b = kit.batch('props'); b.box(LMK.x, 32.6, LM.z0 - 0.02, 24.2, 6.4, 0.2, { col: 0x202124, rough: 0.5, metal: 0.4, skip: 'nz' }); b.box(LMK.x, 4.5, LM.z0 - 1.1, 24.2, 0.22, 2.4, { col: 0xd8a800, rough: 0.5, metal: 0.3 }); b.box(LMK.x, 4.24, LM.z0 - 2.25, 24.2, 0.5, 0.1, { col: [1.0, 0.82, 0.1], emis: 2.4, rough: 0.5 }); }
  screen([LMK.x + 4.9, 24.4, LM.z0], [0, -1], 12.8, 7.2, { live: 1, gain: 2.4, I: 80, range: 50, key: 2 });
  hang(lf, 8.2, 14.4, 6.2, 12.9, DENPA, { gain: 2.2, I: 0.6 });
  vertSign(kit, boards2, [LM.x0, 19.6, LM.z0 + 1.0], [-1, 0], 2.5, 26.6, FIN, { gain: 2.4, I: 0.5, out: 1.55 });
  for (let i = 0; i < 2; i++) boards2.add(V3(LM.x0 - 0.14, 7.4 + i * 6.8, 33.4), V3(0, 0, 1), 9.6, 1.92, BANDS[(i + 2) % 4], 1.9, steadySeed(12 + i), null, 0);
  kit.light(LMK.x, 11, LM.z0 - 7, [1.0, 0.95, 0.82], 120, 44, { key: 5 }); kit.light(LMK.x - 5, 27, LM.z0 - 8, [1.0, 0.9, 0.5], 70, 52, { key: 1 }); kit.light(LMK.x + 6, 3.4, LM.z0 - 3, [1.0, 0.92, 0.7], 26, 16);
  kit.glow([LMK.x, 20, LM.z0 - 1.5], [0.36, 0.33, 0.2], 40, 0, 0);
  radioMast(kit, LMK.x + 5, LMK.h, LMK.z, 17); roofClutter(kit, LMK, { antenna: 1 });
  hang(faceOf(W1, 'nx'), -6.7, 13.4, 6.6, 17.8, WRAP[0], { mode: 1.5, gain: 1.9, I: 0.4 });
  // the red arcade: its name, its mascot's board, the keeper's own propaganda over the junction
  const af = faceOf(ARB, 'px'), as = faceOf(ARB, 'nz');
  hang(af, 3.5, 9.6, 12.4, 7.0, ARC_W, { I: 0.7 }); hangOn(boards2, af, 3.5, 18.6, 12.4, 5.4, ARC, { mode: 0, gain: 2.4, I: 0.5 }); hang(af, -7.4, 13.6, 5.2, 14, WRAP[2], { mode: 1.5, gain: 1.9, I: 0.3 });
  vertSign(kit, boards2, [-24, 17.5, 17.9], [1, 0], 2.0, 18.8, ARF, { gain: 2.5, I: 0.5, out: 1.3 });
  hang(as, 0, 11.4, 17, 9.56, HIB_W, { gain: 2.4, I: 0.8, range: 44 }); for (let i = 0; i < 5; i++) hang(as, -9 + i * 1.3, 2.3, 1.1, 1.68, i % 2 ? EDICT : WANTED, { mode: 1.4, gain: 0.9, light: false });
  kit.light(-22, 9, 26, [1.0, 0.3, 0.26], 60, 30, { key: 1 });
  // the junction's south corners: live walls looking back at the square
  const swn = faceOf(SWB, 'pz'), swa = faceOf(SWB, 'nx'), sen = faceOf(SEB, 'pz'), sea = faceOf(SEB, 'px');
  screen(onFace(swn, 3, 10.4), swn.n, 14.4, 8.1, { live: 1, gain: 2.5, I: 110, key: 4 }); hang(swn, -8.6, 10.6, 5.2, 7.9, POST[0], { I: 0.4 }); hang(swn, 3, 18.4, 12, 6.75, GAME_W, { I: 0.4 });
  screen(onFace(sen, -4, 10.2), sen.n, 14.4, 8.1, { live: 2, gain: 2.5, I: 110, key: 4 }); hang(sen, 8.4, 10.4, 5.4, 8.2, POST[3], { I: 0.4 }); hang(sen, -4, 18.3, 5.6, 8.5, POST[2], { I: 0.3 });
  hang(swa, 0, 15, 7, 18.8, WRAP[1], { mode: 1.5, gain: 1.9, I: 0.4 }); hang(sea, 0, 14.4, 6.6, 17.7, WRAP[3], { mode: 1.5, gain: 1.9, I: 0.4 });
  // beyond the bridge, closing the avenue: the ward keeper, eleven metres wide
  const vf = faceOf(VT, 'nz');
  hang(vf, 0, 29.5, 11.6, 31.2, HIB_T, { mode: 1.5, gain: 2.2, I: 0.25, range: 60 }); hang(vf, -10.4, 22, 7, 18.8, WRAP[4], { mode: 1.5, gain: 1.7, light: false }); hang(vf, 10.4, 22, 7, 18.8, WRAP[1], { mode: 1.5, gain: 1.7, light: false });
  kit.updaters.push((dt, t) => { live.update(t); const gc = kit.glows.col;
    for (const s of scr) { const c = s.h.col(t); s.L.c[0] = c[0]; s.L.c[1] = c[1]; s.L.c[2] = c[2]; s.L.i = s.I * (0.92 + 0.08 * Math.sin(t * 5.3 + s.I)); if (gc) for (let j = 0; j < 3; j++) gc[s.g * 3 + j] = 0.02 + 0.1 * Math.pow(c[j], 0.4545); }
    if (gc && kit.glows.geo) kit.glows.geo.attributes.aCol.needsUpdate = true; });

  // ---- every other street face: wraps, boards, posters and the stacked signs that make this street
  const bills = ['camera', 'game', 'pillar', 'cola', 'camera', 'game'];
  let bi = 0;
  const dress = (lot, k) => {
    const f = lot.f, b = f.b, len = f.len, dist = Math.hypot(f.c[0], f.c[1]), near = dist < 100, lightOn = dist < 75, gf = b.gf, h = b.h;
    const nv = len > 12 ? 2 : (R() < 0.9 ? 1 : 0); let end = R() < 0.5 ? -1 : 1;
    for (let i = 0; i < nv; i++, end = -end) {
      const sw = pick([0.9, 1.05, 1.25]), sh = sw * 8; if (gf + sh + 1.5 > h) continue;
      const y = gf + 0.9 + sh / 2 + R() * Math.max(0, h - gf - sh - 2.6);
      vertSign(kit, signs, onFace(f, end * (len / 2 - 0.35), y), f.n, sw, sh, R() < 0.3 ? S.dir[di++ % S.dir.length] : S.v[vi++ % S.v.length], { I: 0.5, light: lightOn, gain: 3.0 });
    }
    if (!near) return;
    const style = lot.canyon ? k % 3 : 1 + (k % 2);
    if (style === 0 && len > 7.5) {            // a wrap from the first floor to the parapet
      const w = Math.min(len - 2.4, 6.8), hh = Math.min(h - gf - 1.6, w / 0.36);
      hang(f, 0, gf + 0.8 + hh / 2, w, hh, WRAP[wi++ % WRAP.length], { mode: 1.5, gain: 1.9, I: 0.35, light: lightOn });
    } else if (style === 1) {                  // a board at second-floor height, posters over it
      const w = Math.min(len - 1.6, 9.5), hh = w / 1.78;
      { const k6 = pi % 6; if (k6 === 0 || k6 === 3) hang(f, 0, gf + 1.2 + hh / 2, w, hh, k6 ? GAME_W : ARC_W, { I: 0.4, light: lightOn }); else hangOn(boards2, f, 0, gf + 1.2 + hh / 2, w, hh, WIDE2[[0, 0, 1, 0, 2, 3][k6]], { I: 0.4, light: lightOn }); }
      if (h - gf - hh > 11) { const pw = Math.min((len - 2.4) / 2, 4.2); for (const s of [-1, 1]) hang(f, s * (pw / 2 + 0.3), gf + hh + 2.6 + pw * 0.76, pw, pw * 1.515, POST[pi++ % POST.length], { mode: 1.5, gain: 1.8, light: false }); }
    } else {                                   // sign bands and a billboard
      const w = Math.min(len - 1.2, pick([4.6, 5.6, 6.8])), hh = w / 3.1; wallSign(kit, signs, onFace(f, (R() - 0.5) * Math.max(0, len - w - 1.4), gf + 0.6 + hh / 2 + Math.floor(R() * 2) * b.floorH), f.n, w, hh, S.h[hi++ % S.h.length], { I: 0.5, light: lightOn });
      if (len > 8.5) { const w2 = Math.min(len - 1.4, 6.5 + R() * 5), h2 = w2 / 2.54, y = gf + (h - gf) * (0.45 + R() * 0.3); wallSign(kit, signs, onFace(f, 0, y), f.n, w2, h2, S.bill[bills[bi++ % bills.length]], { gain: 2.5, I: 0.45, light: lightOn, range: 30 }); }
    }
    if (len > 9 && R() < 0.4) { const w = Math.min(len - 1, 8 + R() * 4), hh = w / 2.54; billboard(kit, signs, onFace(f, 0, h + 1.7 + hh / 2, -0.8), f.n, w, hh, S.bill[bills[bi++ % bills.length]], { I: 0.45, light: lightOn, base: h }); }
    if (R() < 0.35) awning(kit, onFace(f, (R() - 0.5) * (len - 5), gf - 0.5), f.n, 4.5, 1.2, pick([0x6a1a1a, 0x1a3a5a, 0x2a4a2a, 0x54452a]));
    if (dist < 120) roofClutter(kit, b);
    if (dist < 90) faceClutter(kit, f);
    // posters pasted along the shop fronts, three in a row
    if (dist < 80 && len > 6) { const t0 = (R() - 0.5) * (len - 4.6); for (let i = 0; i < 3; i++) { const q = onFace(f, t0 + (i - 1) * 1.12, 1.78, 0.05); boards.add(V3(q[0], q[1], q[2]), V3(f.n[1], 0, -f.n[0]), 1.04, 1.58, SMALL[(k * 3 + i) % SMALL.length], 1.0, 0, null, 1.3); } }
  };
  lots.sort((a, c) => Math.hypot(a.f.c[0], a.f.c[1]) - Math.hypot(c.f.c[0], c.f.c[1])).forEach(dress);
  for (const b of [W1, ARB, SWB, SEB]) roofClutter(kit, b);
  for (const f of [faceOf(W1, 'nz')]) dress({ f }, 1);

  // ---- the railway: a dark-green through truss over the avenue, brick arches either side
  const BR = { x: NC, z: 45, ry: 0 };
  const br = railBridge(kit, Object.assign({ span: 36, width: 10, truss: 5.6, piers: [-12.6, 0, 12.6], col: 0x2f6a4c, colD: 0x23503a, deckLen: 290 }, BR));
  for (const [x0, x1] of [[NC + 18, 150], [-150, NC - 18]]) { B.add({ x: (x0 + x1) / 2, z: 45, w: x1 - x0, d: 9.4, h: 6.75, clad: 'brick', tint: 0x7a4a3a, winW: 0, gf: 0, seed: 77 }); kit.batch('conc', { det: texConcrete(), detN: 0.5, detA: 0.9 }).box((x0 + x1) / 2, 6.9, 45, x1 - x0, 0.3, 10.2, { col: 0x66645e, rough: 0.9 }); for (const z of [40.3, 49.7]) kit.batch('conc').box((x0 + x1) / 2, 7.45, z, x1 - x0, 1.0, 0.24, { col: 0x77756e, rough: 0.9 }); }
  boards2.add(V3(NC + 7.5, 6.9, 39.82), right, 10.4, 1.44, EXIT, 2.2, steadySeed(20), null, 0); signs.add(V3(NC - 9, 6.75, 39.82), right, 3.2, 0.62, S.x.clearance, 1.0, 5);
  for (const px of [-12.6, 0, 12.6]) { boards.add(V3(NC + px, 2.5, 41.2 - 0.52), right, 0.78, 1.19, WANTED, 0.9, 0, null, 1.4); boards.add(V3(NC + px, 2.5, 48.8 + 0.52), V3(1, 0, 0), 0.78, 1.19, SMALL[Math.floor(px + 13) % SMALL.length], 0.9, 0, null, 1.4); }
  kit.light(NC - 6.5, 3.4, 33, [1.0, 0.94, 0.84], 40, 24, { key: 1 }); kit.light(NC + 6.5, 3.4, 33, [1.0, 0.94, 0.84], 40, 24, { key: 1 }); kit.light(NC, 10.5, 37, [0.9, 1.0, 0.92], 36, 24);
  const trains = [0, 1].map((i) => { const t = makeTrain(7, 2), bt = bridgeTrain(Object.assign({ yDeck: br.yDeck }, BR), t, i ? 1.8 : -1.8, 760); if (i) t.group.rotation.y = Math.PI; root.add(bt.holder); bt.light = kit.light(NC, 9.4, 45 + (i ? 1.8 : -1.8), [1.0, 0.9, 0.72], 0, 36, { dyn: true, bake: false, key: 4 }); bt.dir = i ? -1 : 1; bt.off = i * 0.53; bt.half = t.half; return bt; });
  const dbg = { train: null };     // dbg.train = 0..1 pins the first train along its run (screenshots)
  kit.updaters.push((dt, t) => { for (const tr of trains) { const ph = dbg.train !== null && tr === trains[0] ? dbg.train : ((t / 46 + tr.off) % 1 + 1) % 1, x = tr.set(ph, tr.dir); tr.light.p.x = NC + Math.max(-30, Math.min(30, x)); tr.light.on = Math.abs(x) < tr.half + 30 ? 1 : 0; tr.light.i = 30 * Math.max(0, 1 - Math.max(0, Math.abs(x) - tr.half) / 30); } });

  // ---- street furniture (all of it outside the arena circle, or above head height)
  for (const s of [1, -1]) {
    for (const z of [-27, -55, -84, -113]) { lampPost(kit, s * (RX + 0.8), z, s > 0 ? Math.PI : 0, { key: z > -30 ? 2 : 0 }); kit.contact(s * (RX + 0.8), z, 0.5, 0.6); }
    for (const x of [28, -30, 56, -58, 86, -88]) { lampPost(kit, x, s * (RZ + 0.8), s > 0 ? Math.PI / 2 : -Math.PI / 2, { key: Math.abs(x) < 32 ? 2 : 0, col: [0.86, 0.93, 1.0] }); kit.contact(x, s * (RZ + 0.8), 0.5, 0.6); }
  }
  for (const [x, ry] of [[NX1 + 0.8, Math.PI], [NX0 - 0.8, 0]]) for (const z of [27.5, 56]) { lampPost(kit, x, z, ry, { key: z < 30 ? 2 : 0 }); kit.contact(x, z, 0.5, 0.6); }
  // floodlights bracketed to the corners light the junction itself (nothing may stand in the arena)
  for (const [x, z, ax, az] of [[AV - 0.05, -CS + 0.05, -1, 1], [-AV + 0.05, -CS + 0.05, 1, 1], [-24, CS, 1, -1], [LM.x0, LM.z0, -0.5, -1], [30.4, CS, -1, -0.6]]) {
    const b = kit.batch('props'), a = Math.atan2(ax, az), l = Math.hypot(ax, az);
    b.at(x, 10.4, z, a); b.box(0, 0, 1.0, 0.12, 0.12, 2.1, { col: 0x3a3d42, rough: 0.5, metal: 0.6 }); b.box(0, -0.12, 2.25, 0.7, 0.16, 0.42, { col: 0x55585c, rough: 0.4, metal: 0.7, faces: { ny: { col: [1.0, 0.93, 0.8], emis: 8, rough: 0.6, metal: 0 } } }); b.pop();
    const lx = x + ax / l * 2.2, lz = z + az / l * 2.2;
    kit.light(lx, 10.2, lz, [1.0, 0.92, 0.78], 120, 46, { key: 3, down: true }); kit.glow([lx, 10.2, lz], [1.0, 0.92, 0.78], 2.8, 0, 3);
    kit.cones.add([lx, 10.25, lz], [ax / l * 0.42, -1, az / l * 0.42], 12, 7.5, [1.0, 0.92, 0.78], 0.09);
  }
  signalMast(kit, sig, RX + 1.1, -23.2, 0, { arm: 5.6, group: 0 }); signalMast(kit, sig, NX0 - 1.1, 23.4, Math.PI, { arm: 5.6, group: 0 });
  signalMast(kit, sig, 24.6, RZ + 1.1, -Math.PI / 2, { arm: 5.2, group: 1 }); signalMast(kit, sig, -29.4, -RZ - 1.1, Math.PI / 2, { arm: 5.2, group: 1 });
  for (const s of [1, -1]) { guardRail(kit, s * (RX + 0.35), -25.5, s * (RX + 0.35), -80); guardRail(kit, -25.5, s * (RZ + 0.35), -90, s * (RZ + 0.35)); }
  guardRail(kit, 25.5, -(RZ + 0.35), 90, -(RZ + 0.35));
  guardRail(kit, 31, RZ + 0.35, 90, RZ + 0.35); guardRail(kit, NX0 - 0.35, 25.5, NX0 - 0.35, 39); guardRail(kit, NX1 + 0.35, 26.5, NX1 + 0.35, 39);
  // utility poles and their tangle along the cross street and the southern pavements
  const poles = { n: [], s: [], e: [] };
  for (const x of [-96, -68, -41, 43, 70, 97]) { poles.n.push(utilityPole(kit, x, CS - 1.1, 0)); poles.s.push(utilityPole(kit, x + 6, -CS + 1.1, Math.PI, { h: 11.5 })); }
  for (const z of [-34, -62, -90, -118]) poles.e.push(utilityPole(kit, AV - 1.0, z, Math.PI / 2, { h: 12 }));
  for (const k of ['n', 's']) for (let i = 0; i < poles[k].length - 1; i++) if (i !== 2) stringPoles(kit, poles[k][i], poles[k][i + 1]);
  for (let i = 0; i < poles.e.length - 1; i++) stringPoles(kit, poles.e[i], poles.e[i + 1]);
  for (let i = 0; i < poles.n.length; i++) { const a = poles.n[i], c = poles.s[i]; kit.cables.span([a.x, a.h - 4.8, a.z], [c.x, c.h - 4.4, c.z], 1.1, 0.02, 12); kit.cables.span(a.top(9), [a.x + 3, 9 + R() * 4, CS + 0.2], 0.4, 0.012); kit.cables.span(c.top(10), [c.x - 2, 8 + R() * 5, -CS - 0.2], 0.5, 0.012); }
  for (const p of poles.e) { kit.cables.span(p.top(9), [-AV - 0.2, 10 + R() * 6, p.z + 3], 1.6, 0.016, 14); kit.cables.span([p.x, p.h - 4.9, p.z], [AV + 0.2, 6 + R() * 5, p.z - 4], 0.3, 0.012); }
  // the square: capsule machines along the landmark's front, standees at its door, bicycles, shop flags
  gachaRow(kit, 22, LM.z0 - 0.5, Math.PI, 9); gachaRow(kit, 27.6, LM.z0 - 0.5, Math.PI, 5); gachaRow(kit, 29.6, 21, -Math.PI / 2, 6);
  standee(kit, boards, 12.5, LM.z0 - 1.5, Math.PI + 0.25, SMALL[11]); standee(kit, boards, 14.2, LM.z0 - 1.2, Math.PI - 0.15, SMALL[0]); standee(kit, boards, 9.2, 24.4, Math.PI + 0.5, SMALL[5]);
  for (let i = 0; i < 6; i++) bicycle(kit, 26.4 + (i % 3) * 0.75, 17.2 + Math.floor(i / 3) * 0.2 - (i % 2) * 0.1, 0.25 - i * 0.05 + (i > 2 ? Math.PI : 0), [0x2a5a8a, 0x8a2a2a, 0x3a3a3a, 0xc8b020, 0x2a8a5a, 0x8a8a8a][i]);
  for (const [x, z, c] of [[4.2, 25.2, 0xd8121b], [3.6, 30, 0xffd000], [3.6, 34, 0xd8121b], [29.4, 9.6, 0x1a6ad8], [26, 9.4, 0xe868b8], [22.6, 9.6, 0xffd000]]) nobori(kit, x, z, x < 6 ? Math.PI : Math.PI / 2, c);
  for (let i = 0; i < 2; i++) vending(kit, 29.9, 23.6 + i * 1.08, -Math.PI / 2, i);
  // the canyon's pavements: machines, standees, flags, bicycles, signboards, every few metres
  let si = 0;
  for (const s of [1, -1]) for (let z = -23; z > -76; z -= 5.2 + R() * 2) {
    const k = Math.floor(R() * 7), wall = s * (AV - 0.5), kerb = s * (RX + 0.9), ry = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    if (k === 0) gachaRow(kit, wall, z, ry, 4 + Math.floor(R() * 4));
    else if (k === 1) standee(kit, boards, s * (AV - 1.1), z, ry + (R() - 0.5) * 0.5, SMALL[si++ % SMALL.length]);
    else if (k === 2) { vending(kit, wall, z, ry, Math.floor(R() * 3)); vending(kit, wall, z - 1.08, ry, Math.floor(R() * 3)); }
    else if (k === 3) { for (let i = 0; i < 3; i++) bicycle(kit, s * (RX + 1.6), z - i * 0.7, (s > 0 ? 0 : Math.PI) + 0.2, [0x2a5a8a, 0x8a2a2a, 0x3a3a3a][i]); }
    else if (k === 4) aFrame(kit, s * (AV - 1.4), z, ry + (R() - 0.5), Math.floor(R() * 4));
    else standee(kit, boards, s * (AV - 1.0), z, ry + (R() - 0.5) * 0.4, SMALL[si++ % SMALL.length], 1.55);
    nobori(kit, kerb, z + 1.4, s > 0 ? 0 : Math.PI, pick([0xd8121b, 0xffd000, 0x1a6ad8, 0xe868b8, 0x2a9a4a]));
  }
  for (const [x, z, ry, n] of [[26, CS - 0.45, Math.PI, 2], [-31, -CS + 0.45, 0, 3], [AV - 0.45, -52, -Math.PI / 2, 2]]) for (let i = 0; i < n; i++) vending(kit, x + (Math.abs(Math.sin(ry)) < 0.5 ? (i - (n - 1) / 2) * 1.08 : 0), z + (Math.abs(Math.sin(ry)) > 0.5 ? (i - (n - 1) / 2) * 1.08 : 0), ry, Math.floor(R() * 3));
  roadSign(kit, RX + 0.9, -31, Math.PI, 'noEntry'); roadSign(kit, 31, RZ + 0.9, -Math.PI / 2, 'plate', 3.0); roadSign(kit, -31, -RZ - 0.9, Math.PI / 2, 'plate', 3.0);
  for (const [x, z] of [[3.2, 5.5], [-6.4, -3], [1.5, -19], [-4.8, 21], [-12, 30], [19, 2.4], [-22, -3.2], [-2, -44], [5.5, -61], [33, -4]]) manhole(kit, x, z);
  for (const [x, z, ry] of [[43.2, -24, Math.PI / 2], [43.2, -33, Math.PI / 2], [-45.2, -28, -Math.PI / 2]]) for (let k = 0; k < 4; k++) acUnit(kit, x, 5 + k * 3.4 + R(), z + (R() - 0.5) * 3, ry, 2.5);
  car(kit, 5.2, -33.5, -Math.PI / 2 + 0.1, { col: 0xd8a818, band: 0x16161a, taxi: true, hazard: true }); car(kit, NC - 5, 31.5, Math.PI / 2 - 0.12, { col: 0x8a8f96 });
  scooter(kit, -13, -25.2, 0.6); scooter(kit, 12.6, 25.4, 2.2, 0x2a5a8a); umbrella(kit, 8.6, 24.6, 0.5); umbrella(kit, -14.5, -22.4, 2.4, 0x2a2a30); umbrella(kit, -21.4, 12.8, 4.0);
  for (const [x, y, z, h, tint] of [[-6.4, 0.1, -3, 3.4], [-12, 0.1, 30, 4.2, NEON.cyan], [5.5, 0.1, -61, 4, NEON.mag], [33, 0.1, -4, 4, NEON.amb], [-27, 0.1, -12, 4, NEON.vio], [8, 0.1, 27.5, 4, NEON.yel], [LMK.x - 6, LMK.h + 1, LMK.z, 9, NEON.yel], [ARB.x, ARB.h + 1, ARB.z, 9, NEON.pink], [SWB.x, SWB.h + 1, SWB.z, 8, NEON.cyan]]) {
    steam.add(x, y, z, h, h > 6 ? 5 : 1.9, undefined, tint); if (tint && y < 1) { kit.glow([x, 0.35, z], tint.map((v) => v * 0.5), 1.6, 0, 2); kit.light(x, 0.6, z, tint, 7, 7); } }

  // ---- the occupation: Akihabara first, the lanterns and the crest on top of it
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI * 2; pylon(kit, Math.sin(a) * 24.2, Math.cos(a) * 24.2, a, { blink: i % 2 === 0, light: i % 3 === 0 }); kit.contact(Math.sin(a) * 24.2, Math.cos(a) * 24.2, 1.1, 0.55); }
  let wn = 0;
  const block = (x, z, ry, w, nx, nz) => { barricade(kit, x, z, ry, w); kit.contact(x, z, 2.4, 0.4); for (const q of [-1.1, 0, 1.1]) boards.add(V3(x + nx * 0.14 + nz * q, 1.0, z + nz * 0.14 - nx * q), V3(nz, 0, -nx), 0.62, 0.95, WANTED, 0.9, steadySeed(wn++), null, 1.4); };
  for (let k = -2; k <= 2; k++) block(k * 4.1, -27.8, 0, 3.8, 0, 1); for (let k = -2; k <= 2; k++) block(NC + k * 4.1, 28.2, Math.PI, 3.8, 0, -1);
  for (let k = -1.5; k <= 1.5; k++) { block(31.6, k * 4.0, -Math.PI / 2, 3.7, -1, 0); block(-30.6, k * 4.0, Math.PI / 2, 3.7, 1, 0); }
  for (const s of [1, -1]) { for (const z of [-27, -55, -84]) banner(kit, [s * (RX + 0.8) + s * 0.55, 7.2, z], [0, 1], z % 2 ? 0 : 1); for (const x of [28, 56, -58]) banner(kit, [x, 7.2, s * (RZ + 0.8) + s * 0.55], [x > 0 ? -1 : 1, 0], 0); }
  // lantern lines strung over the avenue at the barricades, two more high over the junction, corner to corner
  for (const [x0, x1, z] of [[-AV + 0.3, AV - 0.3, -29.5], [-23.7, LM.x0 - 0.3, 30]]) { const a = [x0, 8.4, z], c = [x1, 8.4, z]; kit.cables.span(a, c, 1.4, 0.012, 16); for (let k = 1; k < 16; k++) { const t = k / 16; lantern(kit, [a[0] + (c[0] - a[0]) * t, 8.4 - 1.4 * 4 * t * (1 - t) - 0.05, z], k % 2, 1.25, { sway: 0.03 }); } for (const q of [0.3, 0.7]) kit.light(x0 + (x1 - x0) * q, 6.6, z, [1.0, 0.55, 0.3], 9, 18); }
  for (const [a, c] of [[[AV - 0.2, 13.5, -CS + 0.2], [-23.8, 13.5, CS - 0.2]], [[-AV + 0.2, 13.5, -CS + 0.2], [LM.x0 - 0.2, 14.5, LM.z0 - 0.2]]]) { kit.cables.span(a, c, 3.2, 0.012, 24);
    for (let k = 1; k < 24; k++) { const t = k / 24; lantern(kit, [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - 3.2 * 4 * t * (1 - t) - 0.05, a[2] + (c[2] - a[2]) * t], k % 2, 1.5, { sway: 0.04 }); }
    for (const t of [0.3, 0.5, 0.7]) kit.light(a[0] + (c[0] - a[0]) * t, 13.5 - 3.2 * 4 * t * (1 - t) - 0.6, a[2] + (c[2] - a[2]) * t, [1.0, 0.52, 0.28], 24, 26, { key: t === 0.5 ? 2 : 0 }); }
  root.add(makeSearchlights([{ p: [LMK.x, LMK.h + 1, LMK.z], az: 0.6, el: 1.0, amp: 0.55, speed: 0.11 }, { p: [SEB.x, SEB.h + 1, SEB.z], az: 3.6, el: 0.95, amp: 0.6, speed: 0.09 }, { p: [60, 52, -70], az: 5.0, el: 1.1, amp: 0.5, speed: 0.13 }, { p: [-90, 60, 120], az: 2.0, el: 1.05, amp: 0.7, speed: 0.08 }]));
  const craft = makePatrolCraft({ path: (t) => { const a = t * 0.045; return [Math.sin(a) * 95 + 20, 62 + Math.sin(a * 2.3) * 6, Math.cos(a) * 70 + 30]; }, beam: 72 });
  root.add(craft.group); kit.fx.push(craft.cone); kit.updaters.push((dt, t) => craft.update(t));


  // ================================================================== the neon pass: tube signs, traced edges, holograms, light in the air
  const rig = neonRig(kit, { words: { v: ['メイド喫茶', '同人誌', '電気街', 'パーツ'], h: ['AKIBA', 'DENPA', 'ARCADE'] } }), N = rig.cells, NL = rig.lines;
  {
    const dressNeon = (f, k, big) => {
      const bd = f.b, len = f.len, dist = Math.hypot(f.c[0], f.c[1]); if (dist > 100) return;
      const gf = bd.gf || 4.26, h = bd.h, near = dist < 62, end = k % 2 ? 1 : -1;
      let y = gf + 0.9 + (k % 3) * 0.8;
      for (let i = 0; i < (big ? 5 : 3); i++) {
        const cell = N.v[(k * 3 + i * 5) % N.v.length], sw = big ? 1.5 : 0.95 + ((k + i) % 3) * 0.14, sh = sw * (0.368 + 0.763 * cell.n);
        if (y + sh > h - 0.6) break;
        neonVert(kit, rig.neon, onFace(f, end * (len / 2 - (big ? 0.8 : 2.1)), y + sh / 2), f.n, sw, sh, cell, { col: neonCol(k + i * 3 + 1), col2: neonCol(k + i * 3 + 2), frame: (k + i) % 2 ? N.s.frameV : null, mode: [0, 3, 0, 1, 2, 0, 3][(k * 2 + i) % 7], I: near ? 10 + sw * 8 : 0, range: 15, gain: 1.15 });
        y += sh + 0.45 + ((k + i) % 2) * 0.5;
      }
      NL.seg(onFace(f, -len / 2 + 0.15, gf + 0.1, 0.22), onFace(f, len / 2 - 0.15, gf + 0.1, 0.22), { col: neonCol(k + 2), r: 0.035, mode: k % 5 === 0 ? 1 : 0 });
      if (len > 7.5) neonWall(kit, rig.neon, onFace(f, -end * len * 0.18, gf + 1.25), f.n, 3.5, 1.03, N.h[k % N.h.length], { col: neonCol(k + 3), col2: neonCol(k + 6), frame: k % 2 ? N.s.marquee : N.s.frameH, sec: 1, mode: k % 6 === 3 ? 5 : (k % 6 === 1 ? 2 : 0), I: near ? 12 : 0, range: 14 });
      // a figure in tubes on the first floors: a glass, a bowl, a note, a star ... and chevrons that chase towards the door
      if (len > 5) { const nm = ['glass', 'bowl', 'note', 'star', 'bolt', 'rabbit', 'moon', 'arrow'][k % 8], s = big ? 2.6 : 1.9; neonWall(kit, rig.neon, onFace(f, end * len * 0.22, gf + 2.9 + (k % 3) * 1.1), f.n, s, s, N.s[nm], { col: neonCol(k * 3 + 1), col2: neonCol(k * 3 + 4), mode: nm === 'arrow' ? 4 : [0, 2, 0, 1][k % 4], board: k % 2 === 0, I: near ? 6 : 0, range: 10 }); }
      if (k % 2 === 0 || big) NL.seg(onFace(f, -len / 2, h - 0.3, 0.16), onFace(f, len / 2, h - 0.3, 0.16), { col: neonCol(k + 5), r: 0.045, mode: 5, speed: 0.35 + (k % 3) * 0.15 });
    };
    lots.forEach((lot, i) => dressNeon(lot.f, i, false));
    let kk = 43; for (const [b, ks] of [[W1, ['nz', 'nx']], [ARB, ['px', 'nz']], [SWB, ['pz', 'nx']], [SEB, ['pz', 'px']]]) for (const k of ks) dressNeon(faceOf(b, k), kk++, true);
    // the landmark: yellow tubes on its corners and parapet, a running strip under every sign band, a chase round the great name board
    outlineBuilding(NL, LMK, { col: NEON.yel, col2: NEON.amb, r: 0.07, gain: 1.2 });
    for (let i = 0; i < 7; i++) { const y = 7.5 + i * 3.4 - 1.08; NL.seg([LM.x0 + 0.2, y, LM.z0 - 0.22], [LM.x1 - 0.2, y, LM.z0 - 0.22], { col: i % 2 ? NEON.amb : NEON.yel, r: 0.035, mode: 5, speed: 0.4 + (i % 3) * 0.12 }); }
    NL.rect([LMK.x, 32.6, LM.z0 - 0.26], [0, -1], 24.1, 6.4, { col: NEON.pink, r: 0.06, mode: 3, dash: 2.6, speed: 0.3 });
    NL.seg([LM.x0, 4.2, LM.z0 - 2.32], [LM.x1, 4.2, LM.z0 - 2.32], { col: NEON.cyan, r: 0.04, mode: 5, speed: 0.6 });
    outlineBuilding(NL, ARB, { col: NEON.pink, col2: NEON.cyan, r: 0.06, bands: [ARB.gf + 3.6 * 4], gain: 1.1 });
    outlineBuilding(NL, W1, { col: NEON.cyan, col2: NEON.mag, r: 0.06 }); outlineBuilding(NL, SWB, { col: NEON.vio, col2: NEON.cyan, r: 0.06 }); outlineBuilding(NL, SEB, { col: NEON.mag, col2: NEON.yel, r: 0.06 });
    outlineBuilding(NL, VT, { col: NEON.cyan, col2: NEON.mag, r: 0.1, corners: [0, 1], bands: [VT.h * 0.5], out: 0.2 });
    let ti = 0; for (const b of B.list) { if (b.h > 95 && !b.far) outlineBuilding(NL, b, { col: neonCol(ti), col2: neonCol(ti + 1), y0: b.h * 0.25, r: 0.22, corners: [ti % 4, (ti + 2) % 4], bands: [b.h * 0.62], bandMode: 5, out: 0.3, dash: 1.6 }), ti++; else if (b.far && b.h > 150 && (ti++ % 2)) outlineBuilding(NL, b, { col: neonCol(ti), corners: [ti % 4], y0: b.h * 0.5, r: 0.5, out: 0.5 }); }
    // the railway: the truss traced bay by bay, strips along the girders and the viaduct's parapet
    for (const s of [-1, 1]) { NL.seg(br.W(-15, 14.0, s * 4.8), br.W(15, 14.0, s * 4.8), { col: NEON.grn, r: 0.05, mode: 5, speed: 0.6 }); NL.seg(br.W(-18, 8.34, s * 5.08), br.W(18, 8.34, s * 5.08), { col: NEON.cyan, r: 0.045, mode: 3, dash: 3, speed: 0.35 }); NL.seg(br.W(-18, 5.5, s * 5.08), br.W(18, 5.5, s * 5.08), { col: NEON.amb, r: 0.04 }); }
    for (let i = 0; i < 6; i++) { const xa = -18 + i * 6, xb = xa + 6, up = i === 0 ? true : i === 5 ? false : i % 2 === 0; NL.seg(br.W(xa, up ? 8.3 : 13.7, -5.08), br.W(xb, up ? 13.7 : 8.3, -5.08), { col: NEON.vio, r: 0.04, mode: 2, speed: 1.2, seed: i * 1.05 }); }
    for (const [x0, x1] of [[NC + 18.5, 120], [-120, NC - 18.5]]) NL.seg([x0, 8.02, 40.12], [x1, 8.02, 40.12], { col: NEON.cyan, r: 0.04, mode: 4, dash: 0.8 });
    for (const s of [1, -1]) { NL.seg([s * (RX + 0.35), 1.0, -25.5], [s * (RX + 0.35), 1.0, -80], { col: NEON.cyan, r: 0.022, mode: 4, dash: 0.5, gain: 0.9 }); NL.seg([-25.5, 1.0, s * (RZ + 0.35)], [-90, 1.0, s * (RZ + 0.35)], { col: NEON.amb, r: 0.022, mode: 4, dash: 0.5, gain: 0.9 }); }
    // roof-edge signs over the junction
    { const f = faceOf(SWB, 'pz'); neonRoof(kit, rig.neon, onFace(f, 0, SWB.h + 2.5, -0.6), f.n, 9.4, 2.75, N.hBy['AKIBA'] || N.h[0], { col: NEON.cyan, col2: NEON.mag, frame: N.s.marquee, sec: 1, base: SWB.h, I: 40, range: 40 }); }
    { const f = faceOf(SEB, 'pz'); neonRoof(kit, rig.neon, onFace(f, 0, SEB.h + 2.5, -0.6), f.n, 9.4, 2.75, N.hBy['ARCADE'] || N.h[2], { col: NEON.mag, col2: NEON.yel, frame: N.s.frameH, base: SEB.h, mode: 2, I: 40, range: 40 }); }
    { const f = faceOf(ARB, 'nz'); neonRoof(kit, rig.neon, onFace(f, -5, ARB.h + 3.4, -0.6), f.n, 5.6, 5.6, N.s.star, { col: NEON.yel, col2: NEON.cyan, base: ARB.h, mode: 2, speed: 0.9 }); neonRoof(kit, rig.neon, onFace(f, 4, ARB.h + 3.2, -0.6), f.n, 5.2, 5.2, N.s.bolt, { col: NEON.cyan, col2: NEON.cyan, base: ARB.h, mode: 1 }); }
    // the signs' colours as light on the corners of the junction
    kit.light(-22, 7.5, 15, NEON.mag, 90, 34, { key: 3.9 }); kit.light(18.5, 7.5, -18.5, NEON.cyan, 80, 34, { key: 3.8 }); kit.light(-18.5, 7, -18.5, NEON.vio, 70, 32, { key: 3.4 }); kit.light(NC, 4.5, 37, NEON.grn, 36, 22, { key: 1 });
    for (const [x, z, c, s] of [[-22, 16, NEON.mag, 18], [20, -19, NEON.cyan, 18], [-19, -20, NEON.vio, 16], [16, 18, NEON.yel, 14], [NC, 34, NEON.grn, 14], [0, -34, NEON.pink, 18]]) mistPool(kit, x, z, c, s);

    // ---- holograms (above nine metres, or thin)
    const HA = rig.HA, H = rig.holo, M2 = moeAdIndex;
    const cIdol = HA.add(352, 600, HOLO.girl(M2('vt'))), cCrest = HA.add(256, 256, HOLO.crest('月面帝政')), cB1 = HA.add(112, 400, HOLO.banner('秋葉原電気街', 'AKIBA')), cB2 = HA.add(112, 400, HOLO.banner('電脳街統制区', 'WARD 2')), cB3 = HA.add(112, 400, HOLO.banner('月は見ている', 'LUNARIA'));
    const cKoi = HA.add(448, 168, HOLO.koi()), cAd1 = HA.add(256, 144, HOLO.ad(M2('game'))), cAd2 = HA.add(256, 144, HOLO.ad(M2('anime')));
    const cRing = HA.add(1020, 64, HOLO.strip('世界の電波会館 ◆ DENPA KAIKAN ◆ 無線 ◆ 真空管 ◆ 模型 ◆ ')), cDr = HA.add(160, 128, HOLO.drone(M2('maid'))), cRing2 = HA.add(800, 64, HOLO.strip('電脳街 ● AKIHABARA ELECTRIC TOWN ● '));
    // the streamer of the hour, thirty metres of light at the corner of the red arcade
    H.add([-21.5, 10 + 15, 14], 17.6, 30, cIdol, { mode: 'bill', col: [0.62, 0.95, 1.25], gain: 1.3, sway: 0.4, seed: 1 });
    for (const a of [0, 1, 2, 3, 4, 5]) kit.glow([-21.5 + Math.cos(a * 1.047) * 4.6, 10.1, 14 + Math.sin(a * 1.047) * 2], [0.15, 0.6, 0.7], 1.6, 0, 2);
    for (const [x, z, y, c, col] of [[3.4, 26.5, 13.7, cB1, NEON.cyan], [-20.5, 27, 14.3, cB3, NEON.mag], [12, -27, 14, cB2, NEON.yel], [-12, -27.5, 13.8, cB1, NEON.cyan], [27.5, -5, 14.5, cB3, NEON.pink]]) H.add([x, y, z], 2.6, 9.3, c, { mode: 'bill', col, gain: 1.05, sway: 0.25 });
    H.add([29.5, 16.5, 5], 8.4, 4.7, cAd1, { mode: 'spin', speed: 0.3, col: [1, 1, 1], gain: 0.85, sway: 0.3 }); H.add([-28.5, 16, -6], 8.4, 4.7, cAd2, { mode: 'spin', speed: -0.26, col: [1, 1, 1], gain: 0.85, sway: 0.3 });
    // rings of text turning round the radio mast, the crescent over the viaduct
    H.ring(LMK.x + 5, LMK.z, 4.4, LMK.h + 6, 1.7, cRing, { rep: 2, scroll: 0.04, col: NEON.yel, gain: 1.4 }); H.ring(LMK.x + 5, LMK.z, 3.2, LMK.h + 11.5, 1.3, cRing2, { rep: 2, scroll: -0.05, col: NEON.cyan, gain: 1.3 });
    H.add([-47, 31, 45], 23, 23, cCrest, { mode: 'spin', speed: 0.1, col: [1.0, 0.7, 0.36], gain: 1.15, sway: 0.5 });
    H.add([8, 16.5, -36], 3.4, 2.7, cDr, { mode: 'fly', axis: [0, 0, 17], speed: 0.17, col: [1, 1, 1], gain: 1.2, sway: 0.7 }); H.add([-4, 18.5, 22], 3.4, 2.7, cDr, { mode: 'fly', axis: [15, 0, 2], speed: 0.19, col: [1, 1, 1], gain: 1.2, sway: 0.6, seed: 4 }); H.add([-27.5, 15.5, -2], 3.4, 2.7, cDr, { mode: 'fly', axis: [0, 0, 12], speed: 0.14, col: [1, 1, 1], gain: 1.2, sway: 0.8, seed: 9 });
    // a great fish of light swimming the length of the sign canyon and back
    const koiSet = new HoloSet(H.tex); koiSet.add([0, 0, 0], 17, 6.4, cKoi, { mode: 'fish', right: [1, 0, 0], col: [0.55, 0.85, 1.3], gain: 1.25, wag: 1.2, segs: 12 });
    const koi = koiSet.build(); rig.extra.push(koi);
    kit.updaters.push((dt, t) => { const a = t * 0.09 + 0.6; koi.position.set(Math.sin(a) * 11, 27 + Math.sin(a * 2.3) * 3, -4 + Math.cos(a) * 36); koi.rotation.y = Math.atan2(36 * Math.sin(a), 11 * Math.cos(a)); });

    // ---- light in the air
    rig.lasers.push({ p: [LMK.x - 6, LMK.h + 2, LMK.z], az: Math.PI, el: 0.55, n: 5, spread: 0.9, amp: 0.5, speed: 0.23, len: 240, col: NEON.yel, w: 0.2 }, { p: [SEB.x, SEB.h + 2, SEB.z], az: 0.4, el: 0.7, n: 4, spread: 0.7, amp: 0.6, speed: 0.17, len: 260, col: NEON.mag },
      { p: [VT.x, VT.h + 2, VT.z], az: 3.4, el: 0.6, n: 4, spread: 0.6, amp: 0.5, speed: 0.2, len: 280, col: NEON.cyan }, { p: [60, 54, -70], az: 5.6, el: 0.5, n: 3, spread: 0.5, amp: 0.8, speed: 0.1, len: 380, col: NEON.vio, w: 0.45 });
    root.add(makeSearchlights([{ p: [ARB.x, ARB.h + 1, ARB.z], az: 4.4, el: 0.95, amp: 0.6, speed: 0.1, col: 0xff4fd8 }, { p: [SWB.x, SWB.h + 1, SWB.z], az: 1.0, el: 1.0, amp: 0.6, speed: 0.12, col: 0x4fe8ff }, { p: [-70, 60, -60], az: 5.4, el: 1.05, amp: 0.5, speed: 0.09, col: 0xb07cff }]));
    for (const b of B.list) if (b.h > 120 && !b.far) kit.glow([b.x - b.w * 0.3, b.h + 3.5, b.z + b.d * 0.3], [0.85, 0.92, 1.0], 8, -0.55, 3);
    kit.glow([LMK.x + 5, LMK.h + 23.5, LMK.z], [0.85, 0.92, 1.0], 6, -0.7, 3);
    expressway(kit, rig.streams, [-95, 15, -150], [95, 15, -150], { n: 12, speed: 24 }); expressway(kit, rig.streams, [142, 15, -95], [142, 15, 95], { n: 12, speed: 21 });
    // the overhead line arcs when a train crosses the truss
    const arcL = kit.light(NC, 15, 45, [0.6, 0.8, 1.0], 0, 40, { dyn: true, bake: false, key: 1 }), arcG = kit.glow([NC, 14.6, 45], [0, 0, 0], 5, 0, 3);
    kit.updaters.push((dt, t) => { let on = 0; for (const tr of trains) { const x = tr.train.group.position.x; if (Math.abs(x) < tr.half + 6) on = 1; }
      const f = on && ((Math.sin(t * 91.3) * 43758.5) % 1 + 1) % 1 > 0.86 ? 1 : 0; arcL.i = f * 120; const gc = kit.glows.col; if (gc) { gc[arcG * 3] = 0.5 * f; gc[arcG * 3 + 1] = 0.75 * f; gc[arcG * 3 + 2] = 1.0 * f; } });
  }
  rig.finish();

  const sky = makeKitSky({ moonDir: new THREE.Vector3(-0.32, 0.5, 0.8), moonSize: 0.05, eclipse: 0.38, cloud: 0.9, pillarDir: new THREE.Vector3(-0.3, 0, 0.95), pillarGlow: 1,
    hot: [[0, 1, 0.48, 3, 0x9a3a7a], [1, 0.4, 0.34, 2, 0x8a6a1a], [-1, 0.2, 0.26, 2, 0x2a5a8a]] });
  const painter = new GroundPainter(104, kit.q.groundRes);
  paintGround(painter, kit, B);
  root.add(vid.build()); root.add(boards.build()); root.add(boards2.build()); root.add(sig.build());
  const steamMesh = steam.build(); root.add(steamMesh); kit.fx.push(steamMesh);
  const st = assembleStage(kit, {
    name: 'akiba', arena: 23, painter, sky, facades: B, facadeOpts: { shop, shopEmis: 2.3, roomEmis: 1.7, film: 1.0 }, signs,
    ground: { water: 0.53, wear: 0.55, lmGain: 1.0, paint2: 0xc9a227, streak: [1.45, 1.6] },
    onQuality: (q, name) => rig.setQuality(name),
    toon: (U) => {
      U.uLightDir.value.set(-0.3, 0.74, 0.58).normalize(); U.uLightCol.value.setRGB(0.95, 0.93, 0.97); U.uShadeCol.value.setRGB(0.55, 0.53, 0.8); U.uSkinShade.value.setRGB(0.93, 0.78, 0.85);
      U.uRimCol.value.setRGB(1.0, 0.78, 0.3); U.uRimDir.value.set(0.8, 0.25, 0.5).normalize(); U.uRimCol2.value.setRGB(0.3, 0.8, 1.0); U.uRimDir2.value.set(-0.85, 0.2, -0.5).normalize();
      U.uShadowAlpha.value = 0.5;
    },
    dispose: () => { live.tex.dispose(); },
  });
  st.dbg = dbg; dbg.adMs = [AA.ms | 0, A2.ms | 0]; st.neon = rig;
  return st;
}
