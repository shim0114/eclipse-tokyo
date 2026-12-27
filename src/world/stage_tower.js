// ACT 4 — 東京タワー・紅ノ塔 (Tokyo Tower, the Crimson Keep-Gate).
// The plaza between the four legs of the red-and-white lattice tower. The legs and their bracing rise overhead, flood-
// lit orange; high under the first girdle hangs the occupation's barrier core. Park trees, railings and the night city
// lie around. The sky over the arena is open to well above 25 m (the lowest steel over the plaza is at 40 m).
import { Kit, SignSet, Batch, stdMaterial, GlowSet, ConeSet, KU } from './realkit.js';
import { GroundPainter } from './kit_ground.js';
import { FacadeSet } from './kit_facade.js';
import { makeKitSky, makeSearchlights, makePatrolCraft } from './kit_sky.js';
import { districtSigns } from './kit_signs.js';
import { propsAtlas, lampPost, lampSmall, guardRail, manhole, pylon, barricade, banner, roofClutter, tree, bollard, wallSign, billboard } from './kit_props.js';
import { greatHall } from './kit_roofs.js';
import { assembleStage } from './kit_stage.js';
import { makeNotices } from './kit_city.js';
import { texSteel, texConcrete, texPaver, texLeaves, texKawara, texWood } from './realtex.js';
import { NEON, neonCol, neonRig, outlineBuilding, HOLO, mistPool } from './kit_neon.js';

const W = (y) => 2.6 + 41.4 * Math.exp(-y / 75);          // half-width of the tower at height y
const LEG = (y) => 9.5 - y * 0.06;                        // side of each leg's own lattice below the girdle
const ORANGE = [0.84, 0.3, 0.13], WHITE = [0.95, 0.9, 0.82];

// ---- the lattice: one instanced box per member
function buildLattice(kit) {
  const S = [];
  const strut = (a, b, t) => S.push([a, b, t]);
  const LV = [0, 6.5, 13, 19.5, 26, 33, 40];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const corner = (y, ix, iz) => { const w = W(y), s = LEG(y); return [sx * (w - s * (1 - ix)), y, sz * (w - s * (1 - iz))]; };
    const ring = (y) => [[0, 0], [1, 0], [1, 1], [0, 1]].map(([ix, iz]) => corner(y, ix, iz));
    for (let k = 0; k < LV.length - 1; k++) {
      const r0 = ring(LV[k]), r1 = ring(LV[k + 1]);
      for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, m0 = r0[e].map((v, i) => (v + r0[f][i]) / 2), m1 = r1[e].map((v, i) => (v + r1[f][i]) / 2);
        strut(r0[e], r1[e], 0.92 - k * 0.05); strut(r1[e], r1[f], 0.36);
        // lattice web: a K on every face, with a lighter member down the middle
        strut(r0[e], m1, 0.24); strut(r0[f], m1, 0.24); strut(m0, m1, 0.16); }
      strut(r1[0], r1[2], 0.2); strut(r1[1], r1[3], 0.2);
    }
  }
  // the girdle at 40..47 m: a deep truss joining the legs, carried on an arch across each side
  const Y0 = 40, Y1 = 47;
  for (let side = 0; side < 4; side++) {
    const P = (u, y, inset = 0) => { const w = W(y) - inset; return side === 0 ? [u, y, w] : side === 1 ? [w, y, -u] : side === 2 ? [-u, y, -w] : [-w, y, u]; };
    const span = W(Y0) - LEG(Y0), n = 10;
    for (const ins of [0, 2.2]) {
      for (let i = 0; i < n; i++) { const u0 = -span + 2 * span * i / n, u1 = -span + 2 * span * (i + 1) / n;
        strut(P(u0, Y0, ins), P(u1, Y0, ins), 0.5); strut(P(u0, Y1, ins), P(u1, Y1, ins), 0.5); strut(P(u0, Y0, ins), P(u0, Y1, ins), 0.26); strut(P(i % 2 ? u0 : u1, Y0, ins), P(i % 2 ? u1 : u0, Y1, ins), 0.26); }
      strut(P(span, Y0, ins), P(span, Y1, ins), 0.26);
      // arch rib from the legs' inner chords up to the girdle, with hangers
      const ua = W(24) - LEG(24) + 0.6, A = (t) => { const u = -ua + 2 * ua * t, y = 24 + (Y0 - 24.6) * Math.pow(Math.sin(Math.PI * t), 0.75); return P(u, y, ins - (W(Y0) - W(y))); };
      for (let i = 0; i < 12; i++) { strut(A(i / 12), A((i + 1) / 12), 0.55); if (i > 0 && i % 2 === 0) { const a = A(i / 12); strut(a, [a[0], Y0, a[2]], 0.2); } }
    }
    for (let i = 0; i <= n; i += 2) { const u = -span + 2 * span * i / n; strut(P(u, Y0, 0), P(u, Y0, 2.2), 0.22); strut(P(u, Y1, 0), P(u, Y1, 2.2), 0.22); }
  }
  // the shaft above the girdle
  const levels = [Y0]; let y = Y0;
  while (y < 250) { y += Math.max(7, 2 * W(y) * 0.44); levels.push(Math.min(y, 250)); }
  for (let k = 0; k < levels.length - 1; k++) {
    const y0 = levels[k], y1 = levels[k + 1], w0 = W(y0), w1 = W(y1), t = 0.3 + w0 * 0.016;
    const c0 = [[-w0, y0, -w0], [w0, y0, -w0], [w0, y0, w0], [-w0, y0, w0]], c1 = [[-w1, y1, -w1], [w1, y1, -w1], [w1, y1, w1], [-w1, y1, w1]];
    for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, m0 = c0[e].map((v, i) => (v + c0[f][i]) / 2), m1 = c1[e].map((v, i) => (v + c1[f][i]) / 2);
      strut(c0[e], c1[e], t * 1.9); strut(c1[e], c1[f], t);
      if (w0 > 9) { strut(c0[e], m1, t * 0.8); strut(c0[f], m1, t * 0.8); strut(m0, m1, t * 0.6); } else { strut(c0[e], c1[f], t * 0.8); strut(c0[f], c1[e], t * 0.8); } }
    strut(c1[0], c1[2], t * 0.6); strut(c1[1], c1[3], t * 0.6);
  }
  // paint: orange, with white bands above 60 m; the floodlights sit at the feet, the girdle and the decks
  const tiers = [0, 40, 120, 223];
  const paint = (yy) => { const white = yy > 62 && Math.floor((yy - 62) / 31) % 2 === 1; let f = 0.34; for (const t of tiers) if (yy >= t - 1) f = Math.max(f, 0.42 + 0.9 * Math.exp(-(yy - t) / 34)); const c = white ? WHITE : ORANGE; return [c[0] * f, c[1] * f, c[2] * f]; };
  const g = new THREE.BoxGeometry(1, 1, 1), nv = g.attributes.position.count, col = new Float32Array(nv * 3).fill(1), mat = new Float32Array(nv * 4);
  for (let i = 0; i < nv; i++) mat.set([0.5, 0.25, 0.7, 0], i * 4);
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(mat, 4));
  const mesh = new THREE.InstancedMesh(g, stdMaterial({ det: texSteel(), detN: 0.7, detA: 0.8 }), S.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), p = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
  S.forEach(([a, b, t], i) => {
    d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = d.length(); d.multiplyScalar(1 / len); q.setFromUnitVectors(up, d);
    m4.compose(p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, sc.set(t, len + t * 0.5, t)); mesh.setMatrixAt(i, m4);
    const pc = paint((a[1] + b[1]) / 2); mesh.setColorAt(i, c.setRGB(pc[0], pc[1], pc[2]));
  });
  mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; mesh.frustumCulled = false; mesh.name = 'lattice';
  return mesh;
}

function paintGround(P, kit) {
  const A = P.A, R = kit.R, S = P.size / 2;
  // lawns to begin with, then everything paved on top
  A.fillStyle = '#26301f'; A.fillRect(-S, -S, 2 * S, 2 * S);
  P.chan(P.K, 'b', 1, (c) => c.fillRect(-S, -S, 2 * S, 2 * S));
  P.noise(A, 30, 'multiply', 0.5, 1);
  const paved = (c) => { c.beginPath(); c.arc(0, 0, 31, 0, Math.PI * 2); c.rect(-5.5, -S, 11, 2 * S); c.rect(-S, -5.5, 2 * S, 11); };
  P.zone((c) => { paved(c); c.fill(); }, '#6f6b65', 0);
  P.noise(A, 34, 'multiply', 0.4, 2); P.noise(A, 8, 'multiply', 0.28, 1);
  // the plaza's pattern: bands of dark granite, eight rays, a bronze crest set under the core
  A.save(); A.strokeStyle = '#3c3a38'; A.lineWidth = 0.55; for (const r of [6.2, 12.6, 18.8, 24.4, 30.6]) { A.beginPath(); A.arc(0, 0, r, 0, Math.PI * 2); A.stroke(); }
  A.lineWidth = 0.4; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; A.beginPath(); A.moveTo(Math.cos(a) * 6.2, Math.sin(a) * 6.2); A.lineTo(Math.cos(a) * 30.6, Math.sin(a) * 30.6); A.stroke(); }
  A.fillStyle = '#4a4744'; A.beginPath(); A.arc(0, 0, 6.2, 0, Math.PI * 2); A.fill();
  A.strokeStyle = '#8a6c3c'; A.lineWidth = 0.34; A.beginPath(); A.arc(0, 0, 4.6, 0, Math.PI * 2); A.stroke();
  A.fillStyle = '#8a6c3c'; A.beginPath(); A.arc(0, 0, 3.3, 0, Math.PI * 2); A.arc(1.3, -0.5, 2.8, 0, Math.PI * 2, true); A.fill('evenodd'); A.restore();
  // guide lines of the barrier projector (gold: a red ring on this floor would read as a warning disc)
  P.paint((c) => { c.lineWidth = 0.16; c.beginPath(); c.arc(0, 0, 5.4, 0, Math.PI * 2); c.stroke(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; c.beginPath(); c.moveTo(Math.cos(a) * 5.4, Math.sin(a) * 5.4); c.lineTo(Math.cos(a) * 6.0, Math.sin(a) * 6.0); c.stroke(); } }, 'g');
  // kerbs of the lawns, a drainage slot round the plaza
  A.save(); A.strokeStyle = '#8f8b84'; A.lineWidth = 0.3; paved(A); A.stroke(); A.restore();
  P.dirt((c) => { c.lineWidth = 0.14; c.beginPath(); c.arc(0, 0, 27.4, 0, Math.PI * 2); c.stroke(); }, 0.35);
  P.lower((c) => { c.lineWidth = 1.4; c.beginPath(); c.arc(0, 0, 27.4, 0, Math.PI * 2); c.stroke(); }, 0.82);
  P.noise(P.S, 28, 'multiply', 0.5, 1, [1, 0, 0]); P.noise(P.S, 6.5, 'multiply', 0.22, 2, [1, 0, 0]);
  P.noise(P.S, 12, 'multiply', 0.5, 2, [0, 1, 0]);
  for (let i = 0; i < 44; i++) P.dip((R() - 0.5) * 58, (R() - 0.5) * 58, 1.0 + R() * 3.2, 0.5 + R() * 0.3);
  for (const [x, z, r] of [[-3, 6, 4.0], [7, -2, 3.4], [0, -13, 3.2], [-10, -6, 3.2], [12, 10, 2.8], [-13, 14, 3.0]]) P.dip(x, z, r, 0.42);
  for (let i = 0; i < 24; i++) P.shadow((R() - 0.5) * 60, (R() - 0.5) * 60, 0.6 + R() * 1.5, 0.55 + R() * 0.3);
  for (let i = 0; i < 10; i++) P.crack((R() - 0.5) * 50, (R() - 0.5) * 50, 2 + R() * 5, R() * 6.28, R);
}

// the barrier core: a caged crimson sun slung under the girdle
function buildCore(kit, root) {
  const CY = 51, b = kit.batch('props'), M = { col: 0x17181d, rough: 0.3, metal: 0.9 }, T = { col: 0x2a2c33, rough: 0.4, metal: 0.8 };
  const wg = W(40) - 2.2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.tube([sx * wg, 43.5, sz * wg], [sx * 4.6, CY + 1.2, sz * 4.6], 0.34, 0.26, 6, T); kit.cables.span([sx * wg, 47, sz * wg], [sx * 3.2, CY + 3.4, sz * 3.2], 2.2, 0.05, 10); b.box(sx * wg, 43.5, sz * wg, 2.2, 1.6, 2.2, T); }
  // housing ring with emitter slots, an upper and a lower collar
  const tor = []; for (let k = 0; k <= 10; k++) { const a = k / 10 * Math.PI * 2; tor.push([6.0 + Math.cos(a) * 0.9, Math.sin(a) * 0.9]); }
  b.lathe(0, CY, 0, tor, 28, M);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; b.at(Math.cos(a) * 6.0, CY, Math.sin(a) * 6.0, -a); b.box(0.86, 0, 0, 0.16, 0.5, 1.5, { col: [1.0, 0.16, 0.2], emis: 6 }); b.box(-0.86, 0, 0, 0.16, 0.5, 1.5, { col: [1.0, 0.16, 0.2], emis: 3 }); b.pop(); }
  b.lathe(0, CY + 1.4, 0, [[3.2, 0], [3.6, 0.5], [2.4, 2.2], [1.0, 3.0], [0.0, 3.2]], 16, M); b.lathe(0, CY - 4.8, 0, [[0.0, 0], [0.5, 0.4], [1.8, 2.6], [3.2, 3.4], [3.6, 3.8]], 16, M);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.tube([Math.cos(a) * 3.4, CY + 1.6, Math.sin(a) * 3.4], [Math.cos(a) * 5.2, CY + 0.3, Math.sin(a) * 5.2], 0.16, 0.16, 5, T); b.tube([Math.cos(a) * 3.4, CY - 1.2, Math.sin(a) * 3.4], [Math.cos(a) * 5.2, CY - 0.3, Math.sin(a) * 5.2], 0.16, 0.16, 5, T); }
  b.tube([0, CY - 4.8, 0], [0, CY - 8.5, 0], 0.4, 0.06, 8, M); b.lathe(0, CY - 6.4, 0, [[0.5, 0], [0.9, 0.2], [0.5, 0.4]], 10, { col: [1.0, 0.2, 0.24], emis: 5 });
  // the moving heart: a glowing sphere inside three gimbal rings
  const g = new THREE.Group(); g.position.set(0, CY, 0); root.add(g);
  const bb = new Batch(); bb.lathe(0, 0, 0, (() => { const p = []; for (let k = 0; k <= 12; k++) { const a = -Math.PI / 2 + k / 12 * Math.PI; p.push([Math.cos(a) * 2.1, Math.sin(a) * 2.1]); } return p; })(), 20, { col: [1.0, 0.42, 0.44], emis: 7, rough: 0.4 });
  const heart = bb.build(stdMaterial({ detN: 0.3, detA: 0.6 })); g.add(heart);
  const rings = [3.0, 3.7, 4.4].map((r, i) => { const rb = new Batch(), pr = []; for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI * 2; pr.push([r + Math.cos(a) * 0.17, Math.sin(a) * 0.17]); } rb.lathe(0, 0, 0, pr, 40, { col: 0x2a2c33, rough: 0.3, metal: 0.9 }); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; rb.box(Math.cos(a) * r, 0.19, Math.sin(a) * r, 0.3, 0.05, 0.3, { col: [1.0, 0.3, 0.34], emis: 6 }); } const m = rb.build(stdMaterial({ detN: 0.3, detA: 0.5 })); m.rotation.set(i * 1.1, 0, i * 0.7); g.add(m); return m; });
  const gl = new GlowSet(); gl.add([0, 0, 0], [1.0, 0.16, 0.2], 30, 0, 6); gl.add([0, 0, 0], [1.0, 0.6, 0.6], 9, 0, 4); const glow = gl.build(); g.add(glow);
  // the barrier itself: a shaft of light up through the tower, a faint curtain down onto the plaza
  const cones = new ConeSet(); cones.add([0, CY + 4, 0], [0, 1, 0], 230, 5, [1.0, 0.2, 0.26], 0.5, 16); cones.add([0, CY - 8, 0], [0, -1, 0], CY - 8.2, 6.5, [1.0, 0.16, 0.2], 0.16, 20);
  const beam = cones.build(); root.add(beam); kit.fx.push(beam);
  const L = kit.light(0, CY - 7, 0, [1.0, 0.2, 0.22], 150, 95, { dyn: true, bake: false, key: 6 });
  kit.updaters.push((dt, t) => { const pulse = 0.82 + 0.18 * Math.sin(t * 2.1) + 0.06 * Math.sin(t * 7.3); L.i = 150 * pulse; rings[0].rotation.y = t * 0.7; rings[1].rotation.x = 1.1 + t * 0.5; rings[2].rotation.z = 1.4 - t * 0.4; rings[2].rotation.y = t * 0.23; heart.scale.setScalar(0.97 + 0.04 * pulse); });
}

export function buildTower(G) {
  const kit = new Kit(G, { seed: 33301 }), R = kit.R, root = kit.root;
  const notices = makeNotices(kit);
  kit.mood = { zen: 0x181c29, hor: 0x252938, glow: 0x24160f, ambSky: [0.052, 0.058, 0.086], ambGnd: [0.1, 0.065, 0.045], expo: 1.0, fog: 0.0062, cloudBase: 235, cloudRamp: 120, wet: 1, mist: 1.0, mistCol: 0x100a06 };
  const S = districtSigns('shibuya'), props = propsAtlas();
  kit.batch('props', { atlas: props.tex, emis: 4 });
  kit.batch('conc', { det: texConcrete(), detN: 0.5, detA: 0.9 });
  kit.batch('roof', { uvDetail: true, det: texKawara(), detN: 1.0, detA: 0.9 }); kit.batch('wood', { det: texWood(), detN: 0.6, detA: 0.8 });
  const signs = new SignSet(S.tex), B = new FacadeSet(kit), b = kit.batch('props'), cc = kit.batch('conc');
  const pick = (a) => a[Math.floor(R() * a.length) % a.length];

  // ---- the tower
  root.add(buildLattice(kit));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cx = sx * (W(0) - LEG(0) / 2), cz = sz * (W(0) - LEG(0) / 2);
    cc.box(cx, 1.1, cz, 13.5, 2.2, 13.5, { col: 0x8a8880, rough: 0.9 }); cc.box(cx, 2.5, cz, 11.5, 0.6, 11.5, { col: 0x77756e, rough: 0.9 });
    for (const [ix, iz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) cc.box(cx + ix * LEG(0) / 2, 3.0, cz + iz * LEG(0) / 2, 2.2, 0.7, 2.2, { col: 0x6a6862, rough: 0.9 });
    // flood batteries on the pedestal, aimed up the leg
    for (const [ox, oz] of [[-4.4, 0], [0, -4.4], [4.4, 0], [0, 4.4]]) { const fx = cx + ox, fz = cz + oz; b.box(fx, 3.15, fz, 1.6, 0.5, 0.7, { col: 0x26282c, rough: 0.5, metal: 0.6, faces: { py: { col: [1.0, 0.66, 0.34], emis: 7 } } }); kit.glow([fx, 3.5, fz], [1.0, 0.6, 0.28], 2.4, 0, 3); }
    kit.cones.add([cx, 3.4, cz], [-sx * 0.12, 1, -sz * 0.12], 36, 9, [1.0, 0.55, 0.24], 0.1, 14);
    kit.light(cx - sx * 7, 6, cz - sz * 7, [1.0, 0.62, 0.32], 110, 62, { key: 2 });
    banner(kit, [cx - sx * 6.9, 9.5, cz - sz * 4], [-sx, 0], 0, { w: 1.6, h: 7.5, sway: 0.12 }); banner(kit, [cx - sx * 4, 9.5, cz - sz * 6.9], [0, -sz], 1, { w: 1.6, h: 7.5, sway: 0.12 });
  }
  // work floods under the girdle throw white light down onto the plaza: four shafts through the rain
  for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2, wg = W(40) - 2.4, x = Math.sin(a) * wg, z = Math.cos(a) * wg;
    b.at(x, 39.4, z, a); b.box(0, 0, 0, 5.5, 0.5, 0.9, { col: 0x26282c, rough: 0.5, metal: 0.6, faces: { ny: { col: [1.0, 0.9, 0.74], emis: 8 } } }); b.pop();
    kit.light(x * 0.9, 38.6, z * 0.9, [1.0, 0.88, 0.7], 330, 78, { key: 4, down: true }); kit.glow([x, 39.1, z], [1.0, 0.9, 0.74], 5, 0, 3);
    kit.cones.add([x, 39.2, z], [-x * 0.62, -39, -z * 0.62], 44, 13, [1.0, 0.9, 0.74], 0.05, 18); }
  // decks, antenna
  const deck = (y, w, h, win) => { b.box(0, y + h / 2, 0, w, h, w, { col: 0xb9b6ae, rough: 0.5, metal: 0.3, emis: 0.12 }); b.box(0, y + h * win, 0, w + 0.1, h * 0.28, w + 0.1, { col: [1.0, 0.9, 0.7], emis: 2.4, rough: 0.3, skip: 'py,ny' }); b.box(0, y - 0.6, 0, w + 3, 1.2, w + 3, { col: 0x8a3020, rough: 0.5, emis: 0.3 }); b.box(0, y + h + 0.3, 0, w + 1.2, 0.6, w + 1.2, { col: 0x8a3020, rough: 0.5, emis: 0.2 }); };
  deck(120, 2 * W(120) + 9, 11, 0.56); deck(223, 2 * W(223) + 5, 7, 0.55);
  b.tube([0, 250, 0], [0, 300, 0], 1.3, 0.7, 8, { col: ORANGE, rough: 0.5, emis: 0.3 }); b.tube([0, 300, 0], [0, 333, 0], 0.7, 0.25, 6, { col: WHITE, rough: 0.5, emis: 0.3 });
  for (const yy of [131, 150, 190, 230, 262, 300, 333]) kit.glow([0, yy, W(Math.min(yy, 250)) + 0.5], [1.0, 0.1, 0.08], 6, 0.5, 2.5);
  buildCore(kit, root);

  // ---- the plaza: railings round its rim (open at the four paths), lamps, benches, trees on the lawns
  for (let q = 0; q < 4; q++) { const a0 = q * Math.PI / 2 + 0.2, a1 = (q + 1) * Math.PI / 2 - 0.2, n = 9; for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, c = a0 + (a1 - a0) * (i + 1) / n; guardRail(kit, Math.sin(a) * 31.2, Math.cos(a) * 31.2, Math.sin(c) * 31.2, Math.cos(c) * 31.2, { col: 0x4a4d52 }); } }
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; lampSmall(kit, Math.sin(a) * 28.6, Math.cos(a) * 28.6, { h: 4.6, col: [1.0, 0.86, 0.66], I: 30, range: 24 }); }
  for (const s of [1, -1]) { for (const t of [36, 52, 70, 88]) { lampSmall(kit, s * 6.4, t, { h: 4.2 }); lampSmall(kit, -s * 6.4, -t, { h: 4.2 }); lampSmall(kit, t, s * 6.4, { h: 4.2 }); lampSmall(kit, -t, -s * 6.4, { h: 4.2 }); } }
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4 + 0.22, x = Math.sin(a) * 29.6, z = Math.cos(a) * 29.6; b.at(x, 0, z, a); b.box(0, 0.42, 0, 1.8, 0.07, 0.45, { col: 0x5a4030, rough: 0.7 }); b.box(0, 0.75, 0.2, 1.8, 0.4, 0.05, { col: 0x5a4030, rough: 0.7 }); for (const s of [-0.75, 0.75]) b.box(s, 0.21, 0, 0.08, 0.42, 0.4, { col: 0x2a2c30, rough: 0.5, metal: 0.6 }); b.pop(); }
  for (let i = 0; i < 70; i++) { const a = R() * 6.283, r = 34 + R() * 62, x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.abs(x) < 8.5 || Math.abs(z) < 8.5) continue; if (Math.abs(Math.abs(x) - 39) < 9 && Math.abs(Math.abs(z) - 39) < 9) continue; tree(kit, x, z, { h: 7 + R() * 6, lit: r < 60 ? 0.05 : 0.025, kind: R() < 0.25 ? 1 : 0, col: pick([0x3f5a34, 0x4a6a3a, 0x38522e, 0x55703c]) }); }
  for (const [x, z] of [[3, 9], [-8, -4], [14, -12], [-15, 15]]) manhole(kit, x, z, 0.36);

  // ---- the city around the park
  const TINTS = [0x8f8b84, 0x7c7a78, 0xa39a8c, 0x6f747a, 0x8a8078, 0x93897c, 0x5e6066];
  for (let i = 0; i < 64; i++) { const a = (i + R()) / 64 * 6.283, r = 112 + R() * 70, x = Math.sin(a) * r, z = Math.cos(a) * r; const fh = 3.3 + R() * 0.5, fl = 5 + Math.floor(R() * 14);
    const bd = B.add({ x, z, w: 16 + R() * 16, d: 16 + R() * 16, h: 4 + fl * fh + 1, rot: a + (R() - 0.5) * 0.3, floorH: fh, gf: 0, clad: pick(['tile', 'concrete', 'panel', 'panel', 'tile']), tint: pick(TINTS), winW: 0.6 + R() * 0.36, winH: 0.5 + R() * 0.3, bayW: 2.2 + R() * 1.6, lit: 0.12 + R() * 0.3, warm: 0.35, recess: 0.12 }); if (r < 150) roofClutter(kit, bd, { antenna: 0.7 }); }
  for (let i = 0; i < 120; i++) { const a = R() * 6.283, r = 200 + R() * 430, x = Math.sin(a) * r, z = Math.cos(a) * r; B.add({ x, z, w: 24 + R() * 36, d: 24 + R() * 36, h: 50 + R() * 170 + (R() < 0.1 ? 110 : 0), rot: R() * 3, far: true, clad: 'panel', tint: pick([0x4a4e55, 0x5c6066, 0x6a6e72, 0x777a80]), winW: 0.9, winH: 0.6, bayW: 3, floorH: 3.8, lit: 0.22 + R() * 0.35, warm: 0.3, recess: 0 }); }
  for (const bd of B.list) if (bd.h > 95) kit.glow([bd.x, bd.h + 2, bd.z], [1.0, 0.1, 0.08], 7, 0.4 + (bd.seed % 3) * 0.1, 2.5);
  // the ring road: lamps seen as a necklace of lights between the trees, a few lit boards on the nearer blocks
  for (let i = 0; i < 72; i++) { const a = i / 72 * 6.283, r = 100 + Math.sin(a * 3) * 4; kit.glow([Math.sin(a) * r, 9, Math.cos(a) * r], i % 6 === 0 ? [1.0, 0.2, 0.12] : [1.0, 0.86, 0.66], 2.6, 0, 2); }
  const near = B.list.filter((d) => !d.far).slice(0, 14);
  near.forEach((bd, i) => { const l = Math.hypot(bd.x, bd.z), n = [-bd.x / l, -bd.z / l], r = l - bd.d / 2 - 0.4; if (i % 2 === 0) billboard(kit, signs, [bd.x * (r + 1.2) / l, bd.h + 4.2, bd.z * (r + 1.2) / l], n, 11, 4.3, S.bill[pick(['fashion', 'beer', 'cola', 'pillar', 'empire'])], { light: false, base: bd.h }); });
  // the old temple below the tower, south-east
  const roofB = kit.batch('roof'), woodB = kit.batch('wood'); roofB.at(84, 0, -128, -0.55); woodB.at(84, 0, -128, -0.55); greatHall(roofB, woodB, { lit: 0.3, w: 30, d: 22 }); roofB.pop(); woodB.pop();

  // ---- the occupation
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * Math.PI * 2; pylon(kit, Math.sin(a) * 24.1, Math.cos(a) * 24.1, a, { blink: i % 2 === 0, light: i % 4 === 2 }); }
  for (const s of [1, -1]) { barricade(kit, -2.4, s * 33.5, s > 0 ? Math.PI : 0, 4.2); barricade(kit, 2.4, s * 33.5, s > 0 ? Math.PI : 0, 4.2); barricade(kit, s * 33.5, -2.4, s > 0 ? -Math.PI / 2 : Math.PI / 2, 4.2); barricade(kit, s * 33.5, 2.4, s > 0 ? -Math.PI / 2 : Math.PI / 2, 4.2); }
  root.add(makeSearchlights([{ p: [0, 132, 0], az: 0.4, el: 0.5, amp: 1.4, speed: 0.1, len: 420 }, { p: [0, 132, 0], az: 3.5, el: 0.45, amp: 1.4, speed: 0.08, len: 420 }, { p: [120, 60, 90], az: 4.0, el: 1.05, amp: 0.6, speed: 0.11 }, { p: [-130, 70, -60], az: 1.0, el: 1.0, amp: 0.6, speed: 0.09 }]));
  for (const [ph, rad, alt] of [[0, 110, 78], [3.3, 150, 104]]) { const craft = makePatrolCraft({ path: (t) => { const a = t * 0.05 + ph; return [Math.sin(a) * rad, alt + Math.sin(a * 2.3) * 6, Math.cos(a) * rad]; }, beam: 80 }); root.add(craft.group); kit.fx.push(craft.cone); kit.updaters.push((dt, t) => craft.update(t)); }

  // ================================================================== the neon pass: the lattice traced in LED chases, a laser grid under the girdle, the core's turning beams
  const rig = neonRig(kit, { signs: false, holo: [1024, 256] }), NL = rig.lines;
  {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const LV = [3.2, 6.5, 13, 19.5, 26, 33, 40];
      NL.line(LV.map((y) => [sx * (W(y) + 0.5), y, sz * (W(y) + 0.5)]), { col: NEON.amb, r: 0.09, mode: 5, speed: 0.5, dash: 0.5, seed: sx + sz * 2 });
      NL.line(LV.map((y) => [sx * (W(y) - LEG(y) - 0.4), y, sz * (W(y) - LEG(y) - 0.4)]), { col: NEON.pink, r: 0.07, mode: 3, dash: 5, speed: 0.3, seed: sx * 2 + sz });
      const cx = sx * (W(0) - LEG(0) / 2), cz = sz * (W(0) - LEG(0) / 2);
      NL.line([[cx - 5.85, 2.86, cz - 5.85], [cx + 5.85, 2.86, cz - 5.85], [cx + 5.85, 2.86, cz + 5.85], [cx - 5.85, 2.86, cz + 5.85]], { closed: true, col: NEON.cyan, r: 0.035, mode: 4, dash: 0.6 });
    }
    // the girdle's chords, then the shaft above it running with light all the way to the mast
    for (const y of [40, 47]) { const w = W(y) + 0.6; NL.line([[-w, y, -w], [w, y, -w], [w, y, w], [-w, y, w]], { closed: true, col: y > 41 ? NEON.mag : NEON.yel, r: 0.12, mode: 5, speed: 0.4, dash: 0.8 }); }
    const UP = [47, 70, 95, 120, 131, 160, 190, 223, 250];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) NL.line(UP.map((y) => [sx * (W(y) + 0.4), y, sz * (W(y) + 0.4)]), { col: sx * sz > 0 ? NEON.amb : NEON.pink, r: 0.3, mode: 3, dash: 14, speed: 0.25, seed: sx * 3 + sz });
    for (const [y, w] of [[120, W(120) + 5], [131, W(120) + 5], [223, W(223) + 3], [230, W(223) + 3]]) NL.line([[-w, y, -w], [w, y, -w], [w, y, w], [-w, y, w]], { closed: true, col: NEON.cyan, r: 0.3, mode: 5, dash: 2.5, speed: 0.3 });
    NL.seg([0, 250, 0], [0, 333, 0], { col: NEON.ice, r: 0.3, mode: 3, dash: 9, speed: 0.6 });
    // a grid of lasers strung between the legs, thirty-five metres over the plaza
    { const y = 35, w = W(y) - LEG(y) - 0.6, n = 6; for (let i = 0; i <= n; i++) { const u = -w + 2 * w * i / n; NL.seg([u, y, -w], [u, y, w], { col: NEON.grn, r: 0.03, mode: 2, speed: 1.1, seed: i * 0.9, gain: 0.9 }); NL.seg([-w, y, u], [w, y, u], { col: NEON.cyan, r: 0.03, mode: 2, speed: 0.9, seed: i * 1.3 + 2, gain: 0.9 }); } }
    // the barrier core throws turning beams through the legs, and two pools of colour that walk round the plaza
    rig.lasers.push({ p: [0, 51, 0], az: 0, el: 0.07, n: 4, spread: Math.PI * 1.5, amp: 0, rot: 0.33, len: 150, col: NEON.rose, w: 0.5 }, { p: [0, 51, 0], az: 0.6, el: -0.2, n: 4, spread: Math.PI * 1.5, amp: 0, rot: -0.21, len: 130, col: NEON.amb, w: 0.4 },
      { p: [0, 132, 0], az: 1.2, el: 0.25, n: 5, spread: 1.2, amp: 0.8, speed: 0.12, len: 400, col: NEON.cyan, w: 0.6 }, { p: [0, 132, 0], az: 4.2, el: 0.3, n: 5, spread: 1.2, amp: 0.8, speed: 0.1, len: 400, col: NEON.mag, w: 0.6 });
    const rotA = kit.light(15, 22, 0, NEON.mag, 80, 36, { dyn: true, bake: false, key: 3.6 }), rotB = kit.light(-15, 22, 0, NEON.cyan, 70, 36, { dyn: true, bake: false, key: 3.5 });
    kit.updaters.push((dt, t) => { const a = t * 0.4; rotA.p.x = Math.sin(a) * 15; rotA.p.z = Math.cos(a) * 15; rotB.p.x = -rotA.p.x; rotB.p.z = -rotA.p.z; });
    // LED studs on the plaza's railings, mist at the mouths of the four paths
    for (let q = 0; q < 4; q++) { const a0 = q * Math.PI / 2 + 0.2, a1 = (q + 1) * Math.PI / 2 - 0.2, pts = []; for (let i = 0; i <= 12; i++) { const a = a0 + (a1 - a0) * i / 12; pts.push([Math.sin(a) * 31.2, 1.02, Math.cos(a) * 31.2]); } NL.line(pts, { col: q % 2 ? NEON.cyan : NEON.amb, r: 0.022, mode: 4, dash: 0.5, gain: 0.9 }); }
    for (const [x, z, c] of [[0, 27, NEON.amb], [27, 0, NEON.pink], [0, -27, NEON.cyan], [-27, 0, NEON.vio]]) mistPool(kit, x, z, c, 15);
    // rings of text turning round the core and under the girdle
    const HA = rig.HA, H = rig.holo, cR1 = HA.add(1020, 64, HOLO.strip('結界核 ● BARRIER CORE ● 立入禁止 ● ')), cR2 = HA.add(1020, 64, HOLO.strip('紅ノ塔 ◆ CRIMSON KEEP-GATE ◆ 月面帝政 ◆ '));
    H.ring(0, 0, 9.2, 44.2, 1.5, cR1, { rep: 3, scroll: 0.04, col: NEON.rose, gain: 1.4 }); H.ring(0, 0, 16, 38.2, 1.9, cR2, { rep: 4, scroll: -0.025, col: NEON.cyan, gain: 1.2 }); H.ring(0, 0, W(120) + 8, 126, 4.5, cR2, { rep: 3, scroll: 0.03, col: NEON.mag, gain: 1.3 });
    // the city round the park: crowns picked out, strobes on the tall ones
    let ti = 0; for (const bd of B.list) { if (!bd.far && bd.h > 40 && (ti++ % 2 === 0)) outlineBuilding(NL, bd, { col: neonCol(ti), corners: [ti % 4], y0: bd.h * 0.3, r: 0.16, out: 0.2 }); else if (bd.far && bd.h > 150 && (ti++ % 2)) outlineBuilding(NL, bd, { col: neonCol(ti), corners: [ti % 4], y0: bd.h * 0.5, r: 0.5, out: 0.5 }); }
    for (const bd of B.list) if (bd.h > 150) kit.glow([bd.x - bd.w * 0.3, bd.h + 3.5, bd.z + bd.d * 0.3], [0.85, 0.92, 1.0], 8, -0.55, 3);
  }
  rig.finish();

  const sky = makeKitSky({ moonDir: new THREE.Vector3(0.36, 0.56, -0.74), moonSize: 0.05, eclipse: 0.44, cloud: 0.9, pillarGlow: 1, pillarDir: new THREE.Vector3(-0.02, 0, 1.0), pillarW: 4.6, pillarTop: 0.9,
    hot: [[0.2, 1, 0.24, 2, 0x6a3a44], [1, -0.4, 0.2, 2, 0x6a4a2a], [-1, -0.3, 0.2, 2, 0x2a4a6a]] });
  const painter = new GroundPainter(96, kit.q.groundRes);
  paintGround(painter, kit);
  kit.root.add(notices.mesh());
  return assembleStage(kit, {
    name: 'tower', arena: 23, painter, sky, facades: B, facadeOpts: { roomEmis: 1.5, film: 0.15 }, signs,
    ground: { detA: texPaver(), detB: texLeaves(), nrmA: 0.5, nrmB: 0.9, water: 0.5, wear: 0.25, lmGain: 1.0, paint2: 0xc9a227, dryB: true, streak: [1.3, 1.2] },
    onQuality: (q, name) => rig.setQuality(name),
    toon: (U) => {
      U.uLightDir.value.set(-0.25, 0.8, 0.5).normalize(); U.uLightCol.value.setRGB(0.97, 0.93, 0.92); U.uShadeCol.value.setRGB(0.56, 0.54, 0.8); U.uSkinShade.value.setRGB(0.94, 0.78, 0.83);
      U.uRimCol.value.setRGB(1.0, 0.52, 0.26); U.uRimDir.value.set(-0.8, 0.4, -0.45).normalize(); U.uRimCol2.value.setRGB(1.0, 0.25, 0.3); U.uRimDir2.value.set(0.75, 0.45, -0.5).normalize();
      U.uShadowAlpha.value = 0.5;
    },
  });
}
