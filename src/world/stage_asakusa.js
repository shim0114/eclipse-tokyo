// ACT 3 — 浅草・提灯街 (Asakusa, the Lantern Ward).
// A stone-paved forecourt before the great gate 〈月読門〉 and its giant paper lantern; rows of old shops under tiled eaves
// hung with lanterns bearing the empire's crest; behind the precinct wall the shopping street, the pagoda and the great
// hall's roof. Warm lantern light against a cold wet night. +z is north (towards the gate).
import { Kit, SignSet } from './realkit.js';
import { GroundPainter } from './kit_ground.js';
import { FacadeSet } from './kit_facade.js';
import { makeKitSky, makeSearchlights, makePatrolCraft } from './kit_sky.js';
import { districtSigns, districtShops } from './kit_signs.js';
import { propsAtlas, lampSmall, vending, manhole, vertSign, wallSign, pylon, barricade, banner, lantern, roofClutter, tree, utilityPole, stringPoles } from './kit_props.js';
import { hipRoof, pentRoof, pagoda, greatHall } from './kit_roofs.js';
import { assembleStage } from './kit_stage.js';
import { makeNotices } from './kit_city.js';
import { asakusaExtras } from './asakusa_art.js';
import { texKawara, texWood, texStoneSlab, texPaverSmall } from './realtex.js';
import { NEON, neonCol, neonRig, neonWall, neonVert, outlineBuilding, HOLO, expressway, mistPool } from './kit_neon.js';

const PL = 27;                        // the forecourt is the square |x|, |z| < PL; shop fronts stand on its edge
const GF = 3.0625, FH = 2.75, SH = GF + FH + 0.95, DEPTH = 9;
const RED = { col: 0xa8352a, rough: 0.42 }, WHITE = { col: 0xd8d0be, rough: 0.8 }, DARKM = { col: 0x1a1a1e, rough: 0.4, metal: 0.7 }, GOLD = { col: 0xc9a35a, rough: 0.3, metal: 0.9 }, STONE = { col: 0x8a867c, rough: 0.85 };

function paintGround(P, kit) {
  const A = P.A, R = kit.R, S = P.size / 2;
  A.fillStyle = '#6c675f'; A.fillRect(-S, -S, 2 * S, 2 * S);
  P.noise(A, 38, 'multiply', 0.5, 1); P.noise(A, 9, 'multiply', 0.3, 2);
  // the approach: a band of paler stone from the south street to the gate, edged with dark setts
  A.fillStyle = '#857f73'; A.fillRect(-4.6, -S, 9.2, S + 30); P.noise(A, 21, 'multiply', 0.3, 2);
  A.fillStyle = '#3e3b37'; for (const s of [1, -1]) A.fillRect(s * 4.6 - 0.17, -S, 0.34, S + 30);
  // a cross band in front of the gate, and a ring of setts where the old well cover sits
  A.fillStyle = '#7a7469'; A.fillRect(-PL, 20.5, 2 * PL, 4.6); A.fillStyle = '#3e3b37'; A.fillRect(-PL, 20.3, 2 * PL, 0.3); A.fillRect(-PL, 25.0, 2 * PL, 0.3);
  // aprons of small setts along the shop fronts, with the gutter between
  P.zone((c) => { c.fillRect(-PL, -PL, 2 * PL, 2.4); c.fillRect(-PL, -PL, 2.4, PL + 17); c.fillRect(PL - 2.4, -PL, 2.4, PL + 17); c.fillRect(-S, -S, 2 * S, S - PL); c.fillRect(-S, -S, S - PL, 2 * S); c.fillRect(PL, -S, S - PL, 2 * S); }, '#5a554e', 1);
  P.dirt((c) => { c.lineWidth = 0.3; c.strokeRect(-PL + 2.4, -PL + 2.4, 2 * PL - 4.8, 2 * PL); }, 0.5);
  P.lower((c) => { c.lineWidth = 1.4; c.strokeRect(-PL + 2.4, -PL + 2.4, 2 * PL - 4.8, 2 * PL); }, 0.8);
  // water: worn stone holds it everywhere
  P.noise(P.S, 26, 'multiply', 0.5, 1, [1, 0, 0]); P.noise(P.S, 6, 'multiply', 0.24, 2, [1, 0, 0]);
  P.noise(P.S, 12, 'multiply', 0.55, 2, [0, 1, 0]);
  for (let i = 0; i < 50; i++) P.dip((R() - 0.5) * 52, (R() - 0.5) * 52, 1.0 + R() * 3.2, 0.5 + R() * 0.3);
  for (const [x, z, r] of [[-2.5, 5, 4.4], [6, -3, 3.4], [0.5, 15, 3.2], [-9, -8, 3.6], [11, 9, 2.8], [-14, 12, 3.0], [3, -14, 3.0]]) P.dip(x, z, r, 0.4);
  for (let i = 0; i < 30; i++) P.shadow((R() - 0.5) * 60, (R() - 0.5) * 60, 0.6 + R() * 1.6, 0.55 + R() * 0.3);
  P.dirt((c) => { c.fillRect(-S, 29.6, 2 * S, 2.2); c.fillRect(-10, 25.5, 20, 10); }, 0.6);        // foot of the wall, under the gate
  P.raise((c) => c.fillRect(-10, 24.6, 20, 12), 0.22);
  for (let i = 0; i < 12; i++) P.crack((R() - 0.5) * 50, (R() - 0.5) * 50, 2 + R() * 5, R() * 6.28, R);
}

// the great gate, built around the origin facing -z; returns nothing, registers its own lights
function buildGate(kit, signs, S, gx, gz) {
  const b = kit.batch('props'), roof = kit.batch('roof'), wood = kit.batch('wood'), ds = kit.batch('dsign');
  const Y0 = 0.36, CH = 6.7, lit = 0.1, red = Object.assign({ emis: lit }, RED), wht = Object.assign({ emis: lit }, WHITE);
  const GS = 1.2;                                      // the whole gate is built at 1:1 below and scaled up
  for (const q of [b, roof, wood, ds]) q.at(gx, 0, gz, 0, GS);
  b.box(0, Y0 / 2, 0, 16.2, Y0, 9.8, STONE);
  const cols = [-6.3, -2.9, 2.9, 6.3];
  for (const x of cols) for (const z of [-3.1, 0, 3.1]) {
    b.cyl(x, Y0, z, 0.43, 0.39, CH, 14, red); b.cyl(x, Y0, z, 0.56, 0.5, 0.22, 14, STONE);
    b.cyl(x, Y0 + 0.22, z, 0.46, 0.45, 0.5, 14, DARKM); b.cyl(x, Y0 + 0.72, z, 0.455, 0.455, 0.05, 14, GOLD);
  }
  // tie beams, bracket tiers, plaster infill above the beams
  for (const z of [-3.1, 0, 3.1]) { b.box(0, Y0 + CH - 0.35, z, 13.6, 0.55, 0.42, red); b.box(0, Y0 + CH - 1.25, z, 13.2, 0.36, 0.3, red); b.box(0, Y0 + CH - 0.8, z, 12.9, 0.5, 0.12, wht); }
  for (const x of cols) { b.box(x, Y0 + CH - 0.35, 0, 0.42, 0.55, 6.6, red); b.box(x, Y0 + CH - 1.25, 0, 0.3, 0.36, 6.4, red); }
  wood.box(0, Y0 + CH + 0.2, 0, 15.2, 0.4, 8.2, { col: 0x7a2a22, rough: 0.6, emis: lit }); wood.box(0, Y0 + CH + 0.6, 0, 16.8, 0.4, 9.8, { col: 0x7a2a22, rough: 0.6, emis: lit });
  for (let x = -7.2; x <= 7.21; x += 0.9) for (const z of [-4.6, 4.6]) wood.box(x, Y0 + CH + 0.42, z, 0.3, 0.5, 0.6, { col: 0xd8d0be, rough: 0.7, emis: lit });
  // side bays: plaster walls with green lattice, railed niches holding the regime's sentinels
  for (const s of [-1, 1]) {
    const cx = s * 4.6;
    b.box(cx, Y0 + 2.9, 0, 3.0, 5.0, 0.24, wht); b.box(cx, Y0 + 3.4, -0.13, 1.5, 1.9, 0.06, { col: 0x2f6a58, rough: 0.6, emis: lit }); b.box(cx, Y0 + 3.4, 0.13, 1.5, 1.9, 0.06, { col: 0x2f6a58, rough: 0.6, emis: lit });
    for (const z of [-3.1, 3.1]) { for (const yy of [0.5, 1.5, 2.3]) b.box(cx, Y0 + yy, z, 3.0, 0.12, 0.12, red); for (let k = -5; k <= 5; k++) b.box(cx + k * 0.27, Y0 + 1.2, z, 0.06, 2.2, 0.06, red); }
    b.box(s * 6.3, Y0 + 2.9, -1.55, 0.2, 5.0, 2.7, wht); b.box(s * 6.3, Y0 + 2.9, 1.55, 0.2, 5.0, 2.7, wht);
    // sentinel: a hooded machine where a guardian statue used to stand
    b.lathe(cx, Y0, -1.6, [[0.55, 0], [0.5, 0.3], [0.3, 0.6], [0.36, 1.9], [0.62, 2.5], [0.56, 3.2], [0.3, 3.7], [0.0, 3.9]], 8, { col: 0x15161b, rough: 0.35, metal: 0.85 });
    b.box(cx, Y0 + 3.05, -2.14, 0.34, 0.07, 0.04, { col: [1.0, 0.16, 0.2], emis: 7 }); kit.glow([gx + cx * GS, (Y0 + 3.05) * GS, gz - 2.2 * GS], [1.0, 0.12, 0.14], 1.1, 0, 2);
    kit.light(gx + cx * GS, 1.9, gz - 2.4 * GS, [1.0, 0.25, 0.2], 4, 8, { bake: false });
  }
  hipRoof(roof, wood, { w: 20, d: 14, rise: 5.6, ridge: 9.6, curve: 1.15, pow: 1.5, y: Y0 + CH + 0.9, thick: 0.34, n: 14, m: 7, tile: { col: 0x6a6e76, rough: 0.42, emis: 0.03 }, wood: { col: 0x8a2c22, rough: 0.6, emis: lit * 1.6 }, edge: { col: 0xd8d0be, rough: 0.7, emis: lit * 1.4 } });
  for (const s of [-1, 1]) { wood.box(s * 5.2, Y0 + CH + 6.95, 0, 0.5, 1.5, 0.7, { col: 0x2c2e33, rough: 0.5 }); }
  // the great lantern: 3.9 m of red paper on bamboo hoops, hung in the middle bay
  const LB = 2.5, lz = -1.3;
  ds.lathe(0, LB, lz, [[0.92, 0], [1.26, 0.25], [1.55, 0.9], [1.66, 1.95], [1.55, 3.0], [1.26, 3.65], [0.92, 3.9]], 28, { uv: S.x.giant, col: 0xffffff, rough: 0.75, sway: 0.012 });
  b.cyl(0, LB + 3.88, lz, 0.96, 0.96, 0.3, 20, { col: 0x0e0c0c, rough: 0.4, sway: 0.012 }); b.cyl(0, LB - 0.34, lz, 0.98, 0.98, 0.36, 20, { col: 0x0e0c0c, rough: 0.4, sway: 0.012 });
  b.cyl(0, LB - 0.06, lz, 1.0, 1.0, 0.07, 20, Object.assign({ sway: 0.012 }, GOLD)); b.cyl(0, LB - 0.42, lz, 0.6, 0.9, 0.1, 16, Object.assign({ sway: 0.012 }, GOLD));
  b.tube([0, LB + 4.15, lz], [0, Y0 + CH - 0.3, lz], 0.07, 0.07, 6, DARKM);
  kit.light(gx, 5.2, gz + (lz - 2.6) * GS, [1.0, 0.36, 0.2], 54, 30, { key: 3 }); kit.light(gx, 5.2, gz + (lz + 2.6) * GS, [1.0, 0.4, 0.22], 30, 22);
  kit.glow([gx, (LB + 1.95) * GS, gz + lz * GS], [1.0, 0.26, 0.13], 6.5, 0, 0);
  // name board under the front eave; uplights at the column feet
  signs.add(new THREE.Vector3(gx, (Y0 + CH + 0.1) * GS, gz - 3.78 * GS), new THREE.Vector3(-1, 0, 0), 4.6 * GS, 1.44 * GS, S.x.plaque, 2.2, 7);
  b.box(0, Y0 + CH + 0.1, -3.64, 4.8, 1.62, 0.14, { col: 0x0e0c0c, rough: 0.4 });
  for (const x of [-7.4, 7.4]) { b.box(x, Y0 + 0.14, -4.4, 0.5, 0.28, 0.4, DARKM); kit.light(gx + x * GS, 1.2, gz - 4.6 * GS, [1.0, 0.82, 0.6], 30, 20, { key: 1 }); kit.glow([gx + x * GS, (Y0 + 0.3) * GS, gz - 4.4 * GS], [1.0, 0.84, 0.62], 1.2, 0, 2); }
  for (const q of [b, roof, wood, ds]) q.pop();
  // banners of the regime on the columns
  for (const x of [-6.3, 6.3]) banner(kit, [gx + x * GS, 6.2 * GS, gz - 3.66 * GS], [0, -1], 0, { w: 1.15, h: 5.4, sway: 0.1 });
  for (const x of [-2.9, 2.9]) banner(kit, [gx + x * GS, 6.2 * GS, gz - 3.66 * GS], [0, -1], 1, { w: 0.9, h: 3.9, sway: 0.1 });
}

// a rack of offering lanterns on a timber frame (cols x rows), facing local +z
function lanternRack(kit, x, z, ry, cols = 8, rows = 4) {
  const b = kit.batch('props'), w = cols * 0.62 + 0.4, h = rows * 0.82 + 1.5, T = { col: 0x3a2619, rough: 0.8 };
  b.at(x, 0, z, ry);
  for (const s of [-1, 1]) { b.box(s * w / 2, h / 2, 0, 0.16, h, 0.16, T); b.box(s * w / 2, 0.1, 0, 0.3, 0.2, 1.2, T); }
  for (let r = 0; r <= rows; r++) b.box(0, 1.3 + r * 0.82, 0, w + 0.3, 0.09, 0.09, T);
  b.box(0, h + 0.08, 0, w + 0.9, 0.12, 0.5, T);
  b.pop();
  const cs = Math.cos(ry), sn = Math.sin(ry);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const lx = (c - (cols - 1) / 2) * 0.62; lantern(kit, [x + cs * lx, 1.3 + (r + 1) * 0.82 - 0.06, z - sn * lx], (r + c) % 3 === 0 ? 1 : 0, 1.25, { sway: 0, glow: (r + c) % 2 === 0 }); }
  kit.light(x + sn * 1.6, 2.8, z + cs * 1.6, [1.0, 0.7, 0.42], 30, 20, { key: 1 });
}
// stone lantern
function toro(kit, x, z) {
  const b = kit.batch('props');
  b.lathe(x, 0, z, [[0.5, 0], [0.5, 0.18], [0.24, 0.3], [0.2, 1.25], [0.42, 1.4], [0.42, 1.5]], 8, STONE);
  b.lathe(x, 1.5, z, [[0.3, 0], [0.3, 0.44]], 6, { col: [1.0, 0.8, 0.5], emis: 2.6, rough: 0.6 });
  b.lathe(x, 1.94, z, [[0.62, 0], [0.5, 0.12], [0.16, 0.36], [0.12, 0.5], [0.0, 0.62]], 6, STONE);
  kit.light(x, 1.7, z, [1.0, 0.72, 0.42], 5, 9); kit.glow([x, 1.72, z], [1.0, 0.7, 0.4], 1.1, 0, 0);
}

export function buildAsakusa(G) {
  const kit = new Kit(G, { seed: 31173 }), R = kit.R, root = kit.root;
  const notices = makeNotices(kit);
  kit.mood = { zen: 0x1a1f2c, hor: 0x232a3a, glow: 0x1c140f, ambSky: [0.05, 0.06, 0.092], ambGnd: [0.1, 0.07, 0.046], expo: 1.0, fog: 0.0074, cloudBase: 160, cloudRamp: 120, wet: 1, mist: 1.2, mistCol: 0x120c07 };
  const S = districtSigns('asakusa', asakusaExtras), shop = districtShops('asakusa'), props = propsAtlas();
  kit.batch('props', { atlas: props.tex, emis: 4 });
  kit.batch('roof', { uvDetail: true, det: texKawara(), detN: 1.0, detA: 0.9 });
  kit.batch('wood', { det: texWood(), detN: 0.6, detA: 0.8 });
  kit.batch('dsign', { atlas: S.tex, emis: 2.4 });
  const signs = new SignSet(S.tex), B = new FacadeSet(kit), roof = kit.batch('roof'), wood = kit.batch('wood');
  const pick = (a) => a[Math.floor(R() * a.length) % a.length];
  let ki = 0;
  const houses = [];

  // ---- one old shop: two storeys, tiled gable, pent roof over the front, lanterns under the eave, a carved board
  const shopHouse = (fx, fz, len, n, o = {}) => {
    const cx = fx - n[0] * DEPTH / 2, cz = fz - n[1] * DEPTH / 2, alongX = Math.abs(n[1]) > 0.5, ry = Math.atan2(n[0], n[1]);
    const dark = R() < 0.4, h = o.h || SH;
    houses.push({ fx, fz, len, n, h });
    const b = B.add({ x: cx, z: cz, w: alongX ? len : DEPTH, d: alongX ? DEPTH : len, h, gf: GF, floorH: FH, bayW: 2.3, winW: 0.66, winH: 0.46, recess: 0.12, clad: dark ? 'wood' : 'plaster', tint: dark ? pick([0x4a3526, 0x3e2c20, 0x55402e]) : pick([0xd4cab4, 0xc8bea6, 0xddd6c4]),
      lit: 0.22, warm: 0.95, glow: [0.34, 0.2, 0.1], fronts: n[1] > 0.5 ? 1 : n[1] < -0.5 ? 2 : n[0] > 0.5 ? 4 : 8 });
    roof.at(cx, 0, cz, ry); wood.at(cx, 0, cz, ry);
    hipRoof(roof, wood, { w: len + 0.5, d: DEPTH + 2.4, rise: 2.0 + R() * 0.5, ridge: len + 0.5, curve: 0.12, pow: 1.15, y: h - 0.12, thick: 0.16, n: 4, m: 3, tile: { col: pick([0x6a6e76, 0x5e6269, 0x73777e]) }, wood: { col: dark ? 0x3a2a20 : 0xcfc6b2, rough: 0.8 } });
    roof.pop(); wood.pop();
    roof.at(fx, 0, fz, ry); wood.at(fx, 0, fz, ry);
    pentRoof(roof, wood, { len: len + 0.2, depth: 1.3, drop: 0.5, y: GF + 0.5 });
    roof.pop(); wood.pop();
    // timber posts and a wall plate give the upper storey its frame
    wood.at(fx, 0, fz, ry); const nb = Math.max(1, Math.round(len / 2.3));
    for (let i = 0; i <= nb; i++) wood.box(-len / 2 + len * i / nb, GF + (h - GF) / 2, 0.03, 0.15, h - GF, 0.1, { col: dark ? 0x2a1c14 : 0x4a3424, rough: 0.8 });
    wood.box(0, h - 0.55, 0.03, len, 0.2, 0.1, { col: dark ? 0x2a1c14 : 0x4a3424, rough: 0.8 }); wood.box(0, GF + 0.62, 0.03, len, 0.14, 0.1, { col: dark ? 0x2a1c14 : 0x4a3424, rough: 0.8 });
    wood.pop();
    // lanterns under the eave: the regime's crest on white, 「月」 on red
    const k = Math.max(2, Math.round(len / 1.15)), rx = n[1], rz = -n[0];
    for (let i = 0; i < k; i++) { const t = (i + 0.5) / k - 0.5; lantern(kit, [fx + rx * t * len + n[0] * 1.12, GF - 0.1, fz + rz * t * len + n[1] * 1.12], i % 2, 1.0, { sway: 0.02 }); }
    if (!o.noLight) kit.light(fx + n[0] * 1.5, 2.4, fz + n[1] * 1.5, [1.0, 0.6, 0.32], len * 1.5, 13);
    // signboards over the pent roof
    const ns = Math.round(len / 4.6);
    for (let i = 0; i < ns; i++) if (R() < 0.6) { const t = (i + 0.5) / ns - 0.5; signs.add(new THREE.Vector3(fx + rx * t * len + n[0] * 0.62, GF + 0.62, fz + rz * t * len + n[1] * 0.62), new THREE.Vector3(rx, 0, rz), 2.3, 0.68, S.h[ki++ % S.h.length], 1.5, 7); }
    return b;
  };
  const rowAlong = (axis, fixed, from, to, n, o) => { let t = from; while (t < to - 4.5) { let cells = 1 + Math.floor(R() * 3); let len = cells * 4.6; if (t + len > to - 4.5) { cells = Math.max(1, Math.round((to - t) / 4.6)); len = cells * 4.6; } if (axis === 'x') shopHouse(t + len / 2, fixed, len, n, o); else shopHouse(fixed, t + len / 2, len, n, o); t += len + 0.25; } };
  rowAlong('x', -PL, -64, -5.2, [0, 1]); rowAlong('x', -PL, 5.2, 64, [0, 1]);          // south side of the forecourt (a street leaves between them)
  rowAlong('z', PL, -PL + 0.3, 17.2, [-1, 0]); rowAlong('z', -PL, -PL + 0.3, 17.2, [1, 0]);   // east and west sides
  rowAlong('z', 5.2, -74, -PL - DEPTH - 0.5, [-1, 0], { noLight: true }); rowAlong('z', -5.2, -74, -PL - DEPTH - 0.5, [1, 0], { noLight: true });   // the south street
  rowAlong('x', 17.2, PL + DEPTH + 0.5, 78, [0, 1], { noLight: true }); rowAlong('x', 17.2, -78, -PL - DEPTH - 0.5, [0, 1], { noLight: true });         // along the precinct street

  // ---- the gate, the precinct wall, what stands behind it
  const GZ = 30.6, WZ = 31.5;
  buildGate(kit, signs, S, 0, GZ);
  const pr = kit.batch('props');
  for (const s of [-1, 1]) for (let x = 10.2; x < 112; x += 17) {
    const cx = s * (x + 8.5); pr.box(cx, 0.35, WZ, 17, 0.7, 0.9, STONE); pr.box(cx, 2.0, WZ, 17, 2.6, 0.5, { col: 0xb9ae96, rough: 0.9 }); pr.box(cx, 0.95, WZ - 0.27, 17, 0.5, 0.05, { col: 0x3a2a20, rough: 0.8 });
    for (let k = 0; k <= 10; k++) pr.box(s * (x + k * 1.7), 2.0, WZ - 0.27, k % 2 ? 0.1 : 0.22, 2.6, 0.08, { col: 0x9a3026, rough: 0.5 });
    roof.at(cx, 0, WZ); wood.at(cx, 0, WZ); hipRoof(roof, wood, { w: 17.05, d: 1.9, rise: 0.55, ridge: 17.05, curve: 0, pow: 1.1, y: 3.3, thick: 0.1, n: 2, m: 2, wood: { col: 0xb9ae96, rough: 0.8 } }); roof.pop(); wood.pop();
  }
  // the shopping street inside the precinct: low stalls, lantern lines across, all still lit for nobody
  for (const s of [-1, 1]) { let z = 42; while (z < 132) { const len = 9.2 + Math.floor(R() * 2) * 4.6; B.add({ x: s * (4.6 + 3.5), z: z + len / 2, w: 7, d: len, h: GF + 1.3, gf: GF, floorH: 2.6, winW: 0, clad: 'plaster', tint: 0xcfc6b2, glow: [0.5, 0.3, 0.14], fronts: s > 0 ? 8 : 4 });
    roof.at(s * 4.6, 0, z + len / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2); wood.at(s * 4.6, 0, z + len / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2); pentRoof(roof, wood, { len, depth: 1.5, drop: 0.5, y: GF + 0.55 }); roof.pop(); wood.pop();
    roof.at(s * 8.1, 0, z + len / 2, Math.PI / 2); wood.at(s * 8.1, 0, z + len / 2, Math.PI / 2); hipRoof(roof, wood, { w: len + 0.3, d: 8.6, rise: 1.5, ridge: len + 0.3, curve: 0.1, pow: 1.1, y: GF + 1.2, n: 3, m: 2, thick: 0.14 }); roof.pop(); wood.pop(); z += len + 0.2; } }
  for (let z = 44; z < 130; z += 7.5) { const a = [-4.4, 5.4, z], c = [4.4, 5.4, z]; kit.cables.span(a, c, 0.5, 0.01, 8); for (let k = 1; k < 8; k++) { const t = k / 8; lantern(kit, [a[0] + 8.8 * t, 5.4 - 0.5 * 4 * t * (1 - t) - 0.04, z], k % 2, 1.1, { sway: 0.02, glow: z < 90 }); } if (z < 100) kit.light(0, 4.2, z, [1.0, 0.6, 0.32], 22, 16, { bake: false, key: z < 50 ? 1 : 0 }); }
  // pagoda to the north-west, the great hall to the north-east, trees along the inside of the wall
  roof.at(-62, 0, 104, 0.4); wood.at(-62, 0, 104, 0.4); pagoda(roof, wood, { lit: 0.42 }); roof.pop(); wood.pop();
  roof.at(80, 0, 138, 0.52); wood.at(80, 0, 138, 0.52); greatHall(roof, wood, { lit: 0.34 }); roof.pop(); wood.pop();
  kit.glow([-62, 2, 104 - 9], [1.0, 0.8, 0.55], 5, 0, 0); kit.glow([80 - 12, 3, 138 - 20], [1.0, 0.8, 0.55], 7, 0, 0);
  for (const s of [-1, 1]) for (let x = 15; x < 110; x += 7 + R() * 5) tree(kit, s * x, 37.5 + R() * 9, { h: 9 + R() * 5, lit: 0.16, kind: R() < 0.35 ? 1 : 0, col: pick([0x3f5a34, 0x4a6a3a, 0x38522e]) });
  for (let i = 0; i < 14; i++) tree(kit, (R() - 0.5) * 150, 60 + R() * 60, { h: 10 + R() * 6, lit: 0.1, kind: R() < 0.5 ? 1 : 0 });

  // ---- the town beyond: mid-rise blocks around the old quarter, then the skyline
  const TINTS = [0x8f8b84, 0x7c7a78, 0xa39a8c, 0x6f747a, 0x8a8078, 0x93897c];
  for (let i = 0; i < 46; i++) { const a = R() * 6.283, r = 52 + R() * 90, x = Math.sin(a) * r, z = Math.cos(a) * r; if (z > 24 || (Math.abs(x) < 46 && Math.abs(z) < 46) || (Math.abs(x) < 10 && z < 0)) continue;
    const fh = 3.2 + R() * 0.4, fl = 4 + Math.floor(R() * 8); const b = B.add({ x, z, w: 12 + R() * 12, d: 12 + R() * 12, h: 3.6 + fl * fh + 1, floorH: fh, gf: 0, clad: pick(['tile', 'concrete', 'panel', 'tile']), tint: pick(TINTS), winW: 0.55 + R() * 0.35, winH: 0.5 + R() * 0.1, bayW: 2.4 + R() * 1.4, lit: 0.2 + R() * 0.3, warm: 0.5, recess: 0.14 }); if (r < 110) roofClutter(kit, b); }
  for (let i = 0; i < 80; i++) { const a = R() * 6.283, r = 190 + R() * 420, x = Math.sin(a) * r, z = Math.cos(a) * r; if (z > 60 && Math.abs(x) < 160) continue; B.add({ x, z, w: 24 + R() * 34, d: 24 + R() * 34, h: 50 + R() * 150, rot: R() * 3, far: true, clad: 'panel', tint: pick([0x4a4e55, 0x5c6066, 0x6a6e72]), winW: 0.9, winH: 0.6, bayW: 3, floorH: 3.8, lit: 0.2 + R() * 0.3, warm: 0.3, recess: 0 }); }
  for (const b of B.list) if (b.h > 95) kit.glow([b.x, b.h + 2, b.z], [1.0, 0.1, 0.08], 7, 0.4 + (b.seed % 3) * 0.1, 2.5);

  // ---- the forecourt's own furniture (all outside the arena circle)
  lanternRack(kit, -16.5, 26.6, Math.PI, 8, 4); lanternRack(kit, 16.5, 26.6, Math.PI, 8, 4);
  toro(kit, -10.6, 25.6); toro(kit, 10.6, 25.6); toro(kit, -6.4, -25.4); toro(kit, 6.4, -25.4);
  for (const [x, z] of [[-24.6, -24.6], [24.6, -24.6], [-24.9, 12], [24.9, 12], [-24.9, -8], [24.9, -8]]) lampSmall(kit, x, z, { h: 4.4, col: [1.0, 0.8, 0.56], I: 22, range: 20, pole: 0x7a2a22 });
  // two lines of lanterns high across the forecourt, roof to roof
  for (const z of [-9, 7]) { const a = [-PL - 0.4, 10.2, z], c = [PL + 0.4, 10.2, z]; kit.cables.span(a, c, 3.0, 0.012, 30);
    for (const s of [-1, 1]) { pr.tube([s * (PL + 0.4), SH, z], [s * (PL + 0.4), 10.3, z], 0.07, 0.05, 6, { col: 0x3a2619, rough: 0.8 }); }
    for (let k = 1; k < 30; k++) { const t = k / 30; lantern(kit, [a[0] + (c[0] - a[0]) * t, 10.2 - 3.0 * 4 * t * (1 - t) - 0.05, z], k % 2, 1.5, { sway: 0.04 }); }
    for (const t of [0.28, 0.5, 0.72]) kit.light(a[0] + (c[0] - a[0]) * t, 10.2 - 3.0 * 4 * t * (1 - t) - 0.7, z, [1.0, 0.58, 0.3], 34, 26, { key: t === 0.5 ? 2 : 1 }); }
  vending(kit, PL - 0.5, -13.6, -Math.PI / 2, 1); vending(kit, PL - 0.5, -12.5, -Math.PI / 2, 0); vending(kit, -PL + 0.5, 4.4, Math.PI / 2, 2);
  for (const [x, z] of [[2.2, -3], [-7, 9], [12, -11], [-3, -20]]) manhole(kit, x, z, 0.36);
  // poles and wires down the side streets
  const pe = [utilityPole(kit, PL + DEPTH + 1.5, 19, 0, { h: 11 }), utilityPole(kit, 62, 19.5, 0, { h: 11 })], pw = [utilityPole(kit, -PL - DEPTH - 1.5, 19, Math.PI, { h: 11 }), utilityPole(kit, -62, 19.5, Math.PI, { h: 11 })], ps = [utilityPole(kit, 6.5, -40, Math.PI / 2, { h: 10.5 }), utilityPole(kit, 6.8, -66, Math.PI / 2, { h: 10.5 })];
  stringPoles(kit, pe[0], pe[1]); stringPoles(kit, pw[0], pw[1]); stringPoles(kit, ps[0], ps[1]);

  // ---- the occupation
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * Math.PI * 2; pylon(kit, Math.sin(a) * 24.1, Math.cos(a) * 24.1, a, { blink: i % 2 === 0, light: i % 4 === 1 }); }
  for (const k of [-1, 1]) { barricade(kit, k * 2.3, -PL - 2.2, 0, 4.2); barricade(kit, PL + 2.4, 22.3 + k * 2.2, -Math.PI / 2, 4.0); barricade(kit, -PL - 2.4, 22.3 + k * 2.2, Math.PI / 2, 4.0); }
  root.add(makeSearchlights([{ p: [80, 34, 138], az: 3.9, el: 1.05, amp: 0.6, speed: 0.1 }, { p: [-62, 50, 104], az: 2.6, el: 1.1, amp: 0.5, speed: 0.12 }, { p: [-70, 30, -80], az: 0.8, el: 1.0, amp: 0.6, speed: 0.09 }]));
  const craft = makePatrolCraft({ path: (t) => { const a = t * 0.04 + 2; return [Math.sin(a) * 80 - 10, 58 + Math.sin(a * 2.1) * 5, Math.cos(a) * 75 + 55]; }, beam: 66 });
  root.add(craft.group); kit.fx.push(craft.cone); kit.updaters.push((dt, t) => craft.update(t));

  // ================================================================== the neon pass, with a light hand: tubes and frames among the lanterns
  const rig = neonRig(kit, { words: { v: ['人形焼', '甘味処', '天ぷら', '提灯'], h: ['ASAKUSA', '仲見世'] }, holo: [1024, 512] }), N = rig.cells, NL = rig.lines;
  {
    houses.forEach((hs, k) => {
      const { fx, fz, len, n, h } = hs, dist = Math.hypot(fx, fz); if (dist > 72) return;
      const rx = n[1], rz = -n[0], at = (t, y, out) => [fx + rx * t + n[0] * out, y, fz + rz * t + n[1] * out];
      // a tube along the edge of the pent roof, a projecting tube sign on the upper storey, a framed sign now and then
      NL.seg(at(-len / 2 + 0.1, GF + 0.03, 1.38), at(len / 2 - 0.1, GF + 0.03, 1.38), { col: [NEON.amb, NEON.pink, NEON.cyan, NEON.amb][k % 4], r: 0.03, mode: k % 6 === 0 ? 1 : 0, gain: 0.9 });
      if (dist < 56) { const cell = N.v[(k * 3) % N.v.length], sw = 0.72, sh = sw * (0.368 + 0.763 * cell.n); if (sh < h - GF - 0.8) neonVert(kit, rig.neon, at((k % 2 ? 1 : -1) * (len / 2 - 0.5), GF + 0.95 + sh / 2, 0), n, sw, sh, cell, { col: neonCol(k + 3), col2: neonCol(k), frame: k % 2 ? N.s.frameV : null, mode: [0, 3, 0, 2, 1][k % 5], I: dist < 45 ? 8 : 0, range: 11, out: 0.78 }); }
      if (k % 3 === 1 && len > 6) neonWall(kit, rig.neon, at(0, GF + 1.8, 0.05), n, 2.6, 0.77, N.h[k % N.h.length], { col: neonCol(k + 1), col2: NEON.amb, frame: N.s.frameH, sec: 0, mode: k % 2 ? 2 : 0, I: dist < 45 ? 8 : 0, range: 10 });
    });
    // the great gate: a tube under its eave, bulbs chasing along the tie beam; the lantern racks in running frames; a strip along the precinct wall
    NL.seg([-10, 8.95, GZ - 6.0], [10, 8.95, GZ - 6.0], { col: NEON.pink, r: 0.05, gain: 1.1 }); NL.seg([-8, 7.55, GZ - 4.0], [8, 7.55, GZ - 4.0], { col: NEON.amb, r: 0.04, mode: 5, speed: 0.5 });
    for (const s of [-1, 1]) { NL.rect([s * 16.5, 2.75, 26.3], [0, -1], 5.9, 4.7, { col: NEON.cyan, r: 0.035, mode: 3, dash: 1.4, speed: 0.4 }); NL.seg([s * 10.4, 3.52, WZ - 1.0], [s * 78, 3.52, WZ - 1.0], { col: NEON.amb, r: 0.035, mode: 4, dash: 0.7 }); }
    kit.light(-22, 6, -21, NEON.pink, 46, 26, { key: 2.5 }); kit.light(22, 6, -21, NEON.cyan, 40, 26, { key: 2.4 });
    for (const [x, z, c, s] of [[0, 24.5, NEON.amb, 16], [-21, -20, NEON.pink, 14], [21, -20, NEON.cyan, 14]]) mistPool(kit, x, z, c, s);
    // holograms: the imperial crescent turning over the gate inside a ring of text, two banners over the southern corners
    const HA = rig.HA, H = rig.holo;
    const cCrest = HA.add(256, 256, HOLO.crest('月面帝政')), cB1 = HA.add(112, 400, HOLO.banner('浅草提灯街', 'ASAKUSA')), cB2 = HA.add(112, 400, HOLO.banner('月読門', 'TSUKUYOMI')), cRing = HA.add(1020, 64, HOLO.strip('月読門 ◆ 浅草 提灯街 ◆ 夜間参拝禁止 ◆ '));
    H.add([0, 26, GZ], 15, 15, cCrest, { mode: 'spin', speed: 0.12, col: [1.0, 0.7, 0.36], gain: 1.25, sway: 0.4 }); H.ring(0, GZ, 9.6, 17.6, 1.3, cRing, { rep: 3, scroll: 0.03, col: NEON.amb, gain: 1.2 });
    H.add([-23.5, 14.2, -22.5], 2.6, 9.3, cB1, { mode: 'bill', col: NEON.pink, gain: 1.05, sway: 0.25 }); H.add([23.5, 14.2, -22.5], 2.6, 9.3, cB2, { mode: 'bill', col: NEON.cyan, gain: 1.05, sway: 0.25 });
    // the town beyond: crowns picked out, a laser fan off the pagoda, traffic on the expressway across the south street
    let ti = 0; for (const b of B.list) { if (!b.far && b.h > 22 && Math.hypot(b.x, b.z) < 130 && (ti++ % 2 === 0)) outlineBuilding(NL, b, { col: neonCol(ti), corners: [ti % 4], y0: b.h * 0.3, r: 0.12, out: 0.2 }); else if (b.far && b.h > 140 && (ti++ % 2)) outlineBuilding(NL, b, { col: neonCol(ti), corners: [ti % 4], y0: b.h * 0.5, r: 0.5, out: 0.5 }); }
    rig.lasers.push({ p: [-62, 50, 104], az: 2.5, el: 0.5, n: 4, spread: 0.6, amp: 0.5, speed: 0.15, len: 300, col: NEON.vio, w: 0.3 }, { p: [80, 36, 138], az: 3.8, el: 0.55, n: 4, spread: 0.6, amp: 0.5, speed: 0.12, len: 300, col: NEON.amb, w: 0.3 });
    for (const b of B.list) if (b.h > 150) kit.glow([b.x - b.w * 0.3, b.h + 3.5, b.z + b.d * 0.3], [0.85, 0.92, 1.0], 8, -0.55, 3);
    expressway(kit, rig.streams, [-90, 14, -136], [90, 14, -136], { n: 12, speed: 22 });
  }
  rig.finish();

  const sky = makeKitSky({ moonDir: new THREE.Vector3(-0.42, 0.46, 0.78), moonSize: 0.052, eclipse: 0.42, cloud: 0.88, pillarGlow: 1, pillarDir: new THREE.Vector3(0.47, 0, 0.88),
    hot: [[0.3, 1, 0.22, 2.5, 0x6a4a30], [-1, -0.2, 0.14, 2, 0x2a3a5a], [0.6, -1, 0.16, 2, 0x4a3040]] });
  const painter = new GroundPainter(96, kit.q.groundRes);
  paintGround(painter, kit);
  kit.root.add(notices.mesh());
  return assembleStage(kit, {
    name: 'asakusa', arena: 23, painter, sky, facades: B, facadeOpts: { shop, shopEmis: 1.9, roomEmis: 1.2, film: 0, frame: 0 }, signs,
    ground: { detA: texStoneSlab(), detB: texPaverSmall(), nrmA: 0.55, nrmB: 0.5, water: 0.52, wear: 0.5, lmGain: 1.0, streak: [1.3, 1.2] },
    onQuality: (q, name) => rig.setQuality(name),
    toon: (U) => {
      U.uLightDir.value.set(0.32, 0.74, 0.58).normalize(); U.uLightCol.value.setRGB(0.97, 0.93, 0.92); U.uShadeCol.value.setRGB(0.55, 0.55, 0.8); U.uSkinShade.value.setRGB(0.94, 0.78, 0.82);
      U.uRimCol.value.setRGB(1.0, 0.55, 0.3); U.uRimDir.value.set(-0.85, 0.25, -0.45).normalize(); U.uRimCol2.value.setRGB(0.35, 0.6, 1.0); U.uRimDir2.value.set(0.85, 0.2, -0.5).normalize();
      U.uShadowAlpha.value = 0.5;
    },
  });
}
