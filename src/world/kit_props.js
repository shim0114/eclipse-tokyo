// Realistic city kit — street furniture, rooftop clutter and the occupation's dressing. Every prefab adds merged geometry
// to the stage's 'props' batch (one draw call), and registers the lights / halos / light shafts it gives off.
import { cached, TQ, texLeaves } from './realtex.js';
import { Atlas, Duo, SP, crest, F_GOTHIC, F_MINCHO, F_LATIN, pal, brushFont } from './kit_signs.js';

// ------------------------------------------------------------------ shared props atlas (1024 on high)
export function propsAtlas() {
  return cached('propsAtlas', () => {
    const A = new Atlas(1024, '#101012'), r = {};
    r.vend = [['#eeeeee', 3], ['#c8202a', 9], ['#1f4fa8', 14]].map(([c, s]) => A.add(150, 275, (d, w, h) => { d.scale(w / 100, h / 190); SP.vending(d, 0, 0, 100, 190, c, s); }));
    // imperial banners: crimson with the crest, black with the name of the regime
    r.banner = [
      A.add(96, 480, (d, w, h) => { d.grad(0, 0, w, h, [[0, '#5a0a10', 0.06], [1, '#3a0508', 0.03]]); d.rect(0, 0, w, 10, '#c9a35a', 0.1); d.rect(0, h - 10, w, 10, '#c9a35a', 0.1); crest(d, w / 2, h * 0.2, w * 0.36, '#e9c98a', 0.25); d.vtext('月面帝政', w / 2, h * 0.36, h * 0.92, { size: w * 0.62, col: '#f0dcae', em: 0.12, font: F_MINCHO, weight: 900 }); }),
      A.add(96, 480, (d, w, h) => { d.rect(0, 0, w, h, '#0c0c10', 0); d.rect(6, 6, w - 12, h - 12, '#16161c', 0.02); crest(d, w / 2, h * 0.84, w * 0.34, '#d8121b', 0.4); d.vtext('統制区域', w / 2, h * 0.05, h * 0.68, { size: w * 0.62, col: '#e9e2d4', em: 0.12, font: F_MINCHO, weight: 900 }); }),
    ];
    // paper lanterns (wrap around the body): white with the crest, red with 「月」
    r.lantern = [
      A.add(256, 128, (d, w, h) => { d.grad(0, 0, w, h, [[0, '#fff4dc', 0.75], [0.5, '#ffe9c0', 1], [1, '#e8c890', 0.7]]); for (let y = 6; y < h; y += 9) d.shade(0, y, w, 1.5, 0.16, 0.16); for (const x of [w * 0.25, w * 0.75]) { crest(d, x, h * 0.5, h * 0.3, '#16161a', 0.25); } d.rect(0, 0, w, 9, '#141414', 0); d.rect(0, h - 9, w, 9, '#141414', 0); }),
      A.add(256, 128, (d, w, h) => { d.grad(0, 0, w, h, [[0, '#c21a1c', 0.6], [0.5, '#e02a22', 0.9], [1, '#9a1414', 0.55]]); for (let y = 6; y < h; y += 9) d.shade(0, y, w, 1.5, 0.2, 0.2); for (const x of [w * 0.25, w * 0.75]) d.text('月', x, h * 0.52, { size: h * 0.56, col: '#141414', em: 0.35, font: brushFont('月'), weight: 400 }); d.rect(0, 0, w, 9, '#141414', 0); d.rect(0, h - 9, w, 9, '#141414', 0); }),
    ];
    r.manhole = A.add(96, 96, (d, w, h) => { d.rect(0, 0, w, h, '#3a3a3c', 0); d.circle(w / 2, h / 2, w * 0.48, '#2a2a2c', 0); d.circle(w / 2, h / 2, w * 0.44, '#4a4640', 0); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; d.line(w / 2 + Math.cos(a) * w * 0.14, h / 2 + Math.sin(a) * w * 0.14, w / 2 + Math.cos(a) * w * 0.42, h / 2 + Math.sin(a) * w * 0.42, 3, '#2c2a26', 0); } d.ring(w / 2, h / 2, w * 0.3, 3, '#2c2a26', 0); crest(d, w / 2, h / 2, w * 0.14, '#5e5a52', 0); });
    r.noEntry = A.add(64, 64, (d, w, h) => { d.rect(0, 0, w, h, '#2a2a2c', 0); d.circle(w / 2, h / 2, w * 0.47, '#f2f2f2', 0.08); d.circle(w / 2, h / 2, w * 0.43, '#c8141c', 0.08); d.rect(w * 0.18, h * 0.42, w * 0.64, h * 0.16, '#f2f2f2', 0.08); });
    r.arrow = A.add(64, 64, (d, w, h) => { d.rect(0, 0, w, h, '#2a2a2c', 0); d.circle(w / 2, h / 2, w * 0.47, '#f2f2f2', 0.08); d.circle(w / 2, h / 2, w * 0.43, '#1450a8', 0.08); d.poly([[w * 0.5, h * 0.18], [w * 0.74, h * 0.46], [w * 0.58, h * 0.46], [w * 0.58, h * 0.8], [w * 0.42, h * 0.8], [w * 0.42, h * 0.46], [w * 0.26, h * 0.46]], '#f2f2f2', 0.08); });
    r.plate = A.add(192, 48, (d, w, h) => { d.rect(0, 0, w, h, '#f2f2f2', 0.06); d.rect(3, 3, w - 6, h - 6, '#1450a8', 0.06); d.text('中央通り', w * 0.5, h * 0.42, { size: h * 0.5, col: '#fff', em: 0.06, weight: 700, maxW: w - 16 }); d.text('Chuo-dori Ave.', w * 0.5, h * 0.8, { size: h * 0.2, col: '#fff', em: 0.06, font: F_LATIN, weight: 600 }); });
    r.hazard = A.add(128, 32, (d, w, h) => { d.rect(0, 0, w, h, '#e8b800', 0.03); for (let x = -h; x < w + h; x += 32) d.poly([[x, h], [x + 16, h], [x + 16 + h, 0], [x + h, 0]], '#16161a', 0); });
    r.notice = A.add(128, 176, (d, w, h) => { d.rect(0, 0, w, h, '#e9e4d6', 0.05); d.rect(0, 0, w, h * 0.2, '#8a0c12', 0.05); crest(d, w * 0.16, h * 0.1, h * 0.075, '#e9c98a', 0.05); d.text('布告', w * 0.6, h * 0.11, { size: h * 0.12, col: '#f0dcae', em: 0.05, font: F_MINCHO, weight: 900 }); d.text('夜間外出禁止', w / 2, h * 0.34, { size: h * 0.11, col: '#141414', em: 0.05, weight: 900, maxW: w - 12 }); for (let i = 0; i < 7; i++) d.rect(10, h * (0.46 + i * 0.065), (w - 20) * (i === 6 ? 0.5 : 1), 3, '#55504a', 0.05); d.circle(w * 0.78, h * 0.88, h * 0.07, '#b01018', 0.05); });
    r.aframe = [0, 2, 5, 7].map((pi, i) => A.add(72, 150, (d, w, h) => SP.aframe(d, 0, 0, w, h, ['営業中', '買取強化', '本日特売', '2F→'][i], pal(pi))));
    // train: one car side (20 m x 2.65 m body). windows lit, doors, a waist stripe
    const trainSide = (stripe, body) => (d, w, h) => { d.grad(0, 0, w, h, body || [[0, '#b9bcc0', 0], [0.5, '#d2d4d6', 0], [1, '#8a8d90', 0]]); d.rect(0, h * 0.62, w, h * 0.09, stripe, 0.02); d.rect(0, h * 0.06, w, h * 0.05, stripe, 0.02);
      for (let i = 0; i < 4; i++) { const x = w * (0.06 + i * 0.245); d.rect(x, h * 0.2, w * 0.045, h * 0.7, '#a9acb0', 0); d.rect(x + w * 0.047, h * 0.2, w * 0.045, h * 0.7, '#a9acb0', 0); d.grad(x + 4, h * 0.24, w * 0.045 - 8, h * 0.3, [[0, '#fff6dc', 1], [1, '#e8d8b0', 0.9]]); d.grad(x + w * 0.047 + 4, h * 0.24, w * 0.045 - 8, h * 0.3, [[0, '#fff6dc', 1], [1, '#e8d8b0', 0.9]]); }
      for (let i = 0; i < 3; i++) { const x = w * (0.165 + i * 0.245); d.grad(x, h * 0.2, w * 0.12, h * 0.36, [[0, '#fff8e4', 1], [0.7, '#f0e2bc', 0.95], [1, '#b8a888', 0.7]]); d.rect(x + w * 0.058, h * 0.2, 3, h * 0.36, '#70747a', 0); d.rect(x, h * 0.2, w * 0.12, 2.5, '#70747a', 0); }
      d.rect(0, h * 0.9, w, h * 0.1, '#2a2b2e', 0); };
    r.train = A.add(640, 84, trainSide('#6a2c8a'));
    r.crest = A.add(96, 96, (d, w, h) => { d.rect(0, 0, w, h, '#101014', 0); crest(d, w / 2, h / 2, w * 0.42, '#ff3a48', 1); });
    r.led = A.add(32, 32, (d, w, h) => { d.rect(0, 0, w, h, '#ffffff', 1); });
    // liveries: 0 violet band on steel, 1 green band on steel, 2 cream body with a yellow band
    r.trains = [r.train, A.add(640, 84, trainSide('#4a9a3a')), A.add(640, 84, trainSide('#e8b800', [[0, '#e6dcc0', 0], [0.5, '#efe6cc', 0], [1, '#b8ac8c', 0]]))];
    return { tex: A.texture(), r };
  });
}

const C = (h) => h;
const STEEL = { col: 0x3a3d42, rough: 0.5, metal: 0.6 }, DARK = { col: 0x1c1d21, rough: 0.55, metal: 0.4 }, GALV = { col: 0x8a8f94, rough: 0.45, metal: 0.8 }, CONC = { col: 0x8a8880, rough: 0.9 };

// ------------------------------------------------------------------ street lights
// tall roadway light: mast, swan-neck arm reaching towards local +x, LED head. o: { h, arm, col (light colour), I, pole (paint colour) }
export function lampPost(kit, x, z, ry = 0, o = {}) {
  const b = kit.batch('props'), h = o.h || 8.6, arm = o.arm !== undefined ? o.arm : 1.9, paint = { col: o.pole || 0x2e2a26, rough: 0.5, metal: 0.5 };
  const lc = o.col || [1.0, 0.9, 0.74];
  b.at(x, 0, z, ry);
  b.tube([0, 0, 0], [0, 0.9, 0], 0.16, 0.13, 10, paint).tube([0, 0.9, 0], [0, h - 0.6, 0], 0.11, 0.075, 8, paint);
  b.tube([0, h - 0.6, 0], [arm * 0.35, h + 0.15, 0], 0.07, 0.06, 6, paint).tube([arm * 0.35, h + 0.15, 0], [arm, h + 0.3, 0], 0.06, 0.05, 6, paint);
  b.box(arm + 0.25, h + 0.26, 0, 0.8, 0.11, 0.3, { col: 0x55585c, rough: 0.4, metal: 0.7, faces: { ny: { col: lc, emis: 7, rough: 0.6, metal: 0 } } });
  b.pop();
  const cs = Math.cos(ry), sn = Math.sin(ry), hx = x + cs * (arm + 0.25), hz = z - sn * (arm + 0.25);
  kit.light(hx, h + 0.1, hz, lc, o.I || 46, o.range || 30, { key: o.key || 0, down: true });
  kit.glow([hx, h + 0.16, hz], lc.map((v) => v * 1.1), 2.6, 0, 3);
  kit.cones.add([hx, h + 0.15, hz], [0, -1, 0], h + 0.1, h * 0.62, lc, 0.11);
  return [hx, h, hz];
}
// pedestrian lamp: short post with a lantern-like head
export function lampSmall(kit, x, z, o = {}) {
  const b = kit.batch('props'), h = o.h || 4.2, lc = o.col || [1.0, 0.86, 0.66], paint = { col: o.pole || 0x23262a, rough: 0.5, metal: 0.5 };
  b.tube([x, 0, z], [x, h, z], 0.07, 0.05, 8, paint);
  b.lathe(x, h, z, [[0.06, 0], [0.2, 0.06], [0.2, 0.42], [0.1, 0.5], [0.02, 0.56]], 10, { col: lc, rough: 0.5, cols: [0x23262a, 0xfff0d8, 0xfff0d8, 0x23262a, 0x23262a], emisAt: [0, 6, 6, 0, 0] });
  kit.light(x, h + 0.2, z, lc, o.I || 16, o.range || 16);
  kit.glow([x, h + 0.25, z], lc, 1.7, 0, 2.5);
  return [x, h + 0.25, z];
}

// ------------------------------------------------------------------ traffic signal (Japanese layout: horizontal head on a mast arm)
// Left-hand traffic: the mast stands on the far-left corner, the arm reaches along local -x over the road and the
// lenses face local -z (towards the drivers). o.state: 'red' | 'blinkR' | 'blinkY'
export function trafficLight(kit, x, z, ry = 0, o = {}) {
  const b = kit.batch('props'), arm = o.arm || 5.4, h = 6.3, st = o.state || 'red';
  b.at(x, 0, z, ry);
  b.tube([0, 0, 0], [0, h + 0.5, 0], 0.11, 0.08, 8, GALV).tube([0, h - 0.4, 0], [-arm, h, 0], 0.07, 0.05, 6, GALV).tube([0, h + 0.4, 0], [-arm * 0.6, h + 0.05, 0], 0.025, 0.025, 4, GALV);
  // head: three hooded lenses; red sits furthest out, over the road
  const hx = -(arm - 0.75);
  b.box(hx, h - 0.02, 0, 1.3, 0.44, 0.22, { col: 0x55585c, rough: 0.5, metal: 0.3 });
  const lens = [[0x0c3a30, [0.1, 1.0, 0.75]], [0x3a300a, [1.0, 0.75, 0.1]], [0x3a0c0c, [1.0, 0.12, 0.08]]];
  lens.forEach(([off, on], i) => {
    const lit = (i === 2 && st !== 'blinkY') || (i === 1 && st === 'blinkY'), lx = hx + 0.42 - i * 0.42;
    b.tube([lx, h - 0.02, -0.11], [lx, h - 0.02, -0.14], 0.15, 0.15, 12, { col: lit ? on : off, emis: lit ? 7 : 0, rough: 0.35, caps: 2 });
    b.box(lx, h + 0.16, -0.22, 0.34, 0.03, 0.22, DARK);
  });
  // pedestrian head on the mast
  b.box(0.0, 2.9, -0.2, 0.34, 0.72, 0.18, { col: 0x55585c, rough: 0.5, metal: 0.3 });
  b.box(0.0, 3.08, -0.3, 0.24, 0.24, 0.02, { col: [1.0, 0.14, 0.1], emis: 5 }); b.box(0.0, 2.72, -0.3, 0.24, 0.24, 0.02, { col: 0x0c2a22, rough: 0.4 });
  b.box(0.0, 1.25, -0.14, 0.2, 0.3, 0.1, { col: 0xd8b800, rough: 0.6 });
  b.pop();
  const cs = Math.cos(ry), sn = Math.sin(ry), w = (lx, lz) => [x + cs * lx + sn * lz, 0, z - sn * lx + cs * lz];
  const pr = w(hx - (st === 'blinkY' ? 0 : 0.42), -0.3), pc = st === 'blinkY' ? [1.0, 0.7, 0.1] : [1.0, 0.1, 0.07];
  kit.glow([pr[0], h - 0.02, pr[2]], pc, 1.5, st === 'red' ? 0 : 0.8, 3);
  const pp = w(0, -0.36); kit.glow([pp[0], 3.08, pp[2]], [1.0, 0.12, 0.08], 0.7, 0, 2);
  kit.light(pr[0], h - 0.1, pr[2], pc, 5, 12, { bake: st === 'red' });
}

// ------------------------------------------------------------------ utility pole with cross-arms, transformer and service drops
export function utilityPole(kit, x, z, ry = 0, o = {}) {
  const b = kit.batch('props'), h = o.h || 12.5, P = { col: 0x77756e, rough: 0.9 };
  b.at(x, 0, z, ry);
  b.tube([0, 0, 0], [0, h, 0], 0.17, 0.11, 10, P);
  b.cyl(0, 0.05, 0, 0.19, 0.185, 1.5, 10, { col: 0xd9b200, rough: 0.7 }); for (let i = 0; i < 3; i++) b.cyl(0, 0.2 + i * 0.5, 0, 0.195, 0.19, 0.22, 10, { col: 0x16161a, rough: 0.7 });
  const arms = [];
  for (const [yy, len] of [[h - 0.35, 2.2], [h - 1.25, 1.8], [h - 3.6, 1.3]]) {
    b.box(0, yy, 0, len, 0.09, 0.09, GALV);
    for (const s of [-1, -0.45, 0.45, 1]) { b.cyl(s * len * 0.46, yy + 0.04, 0, 0.035, 0.05, 0.16, 6, { col: 0xd8d4c8, rough: 0.3 }); arms.push([s * len * 0.46, yy + 0.2, 0]); }
  }
  if (o.transformer !== false) { b.cyl(0.42, h - 3.1, 0, 0.3, 0.3, 0.9, 12, { col: 0x8f9498, rough: 0.5, metal: 0.5, caps: 2 }); b.box(0.2, h - 2.7, 0, 0.3, 0.06, 0.4, GALV); b.cyl(0.42, h - 2.2, 0.12, 0.03, 0.04, 0.2, 6, { col: 0xd8d4c8, rough: 0.3 }); }
  b.box(-0.2, 3.2, 0, 0.06, 0.5, 0.36, { col: 0xe8e8e8, rough: 0.6 });                  // address plate
  b.tube([0.14, 0.3, 0.1], [0.14, h - 4.2, 0.1], 0.03, 0.03, 5, DARK);
  b.pop();
  const cs = Math.cos(ry), sn = Math.sin(ry);
  return { x, z, h, ry, top: (i) => { const a = arms[i % arms.length]; return [x + cs * a[0] + sn * a[2], a[1], z - sn * a[0] + cs * a[2]]; }, n: arms.length };
}
// string the usual tangle between two poles: three phase wires up top, service lines and fat telecom bundles below
export function stringPoles(kit, A, B, o = {}) {
  const R = kit.R;
  for (let i = 0; i < 4; i++) kit.cables.span(A.top(i), B.top(i), 0.35 + R() * 0.2, 0.011);
  for (let i = 4; i < 8; i++) kit.cables.span(A.top(i), B.top(i), 0.5 + R() * 0.3, 0.013);
  for (let i = 8; i < 12; i++) kit.cables.span(A.top(i), B.top(i), 0.7 + R() * 0.5, 0.022, 12);
  const ya = A.h - 4.6, yb = B.h - 4.6;
  for (let i = 0; i < (o.tele || 3); i++) kit.cables.span([A.x, ya - i * 0.28, A.z], [B.x, yb - i * 0.28, B.z], 0.8 + R() * 0.6, 0.03 + R() * 0.012, 12, 0.35);
}

// ------------------------------------------------------------------ drink machines, air conditioners, tanks, antennas, rails
export function vending(kit, x, z, ry = 0, i = 0) {
  const b = kit.batch('props'), A = propsAtlas().r.vend[i % 3], body = [0xe6e6e6, 0xb81c24, 0x1c4898][i % 3];
  b.at(x, 0, z, ry); b.box(0, 0.93, 0, 1.0, 1.83, 0.72, { col: body, rough: 0.45, metal: 0.2, faces: { pz: { uv: A, col: 0xffffff } } }); b.box(0, 0.02, 0, 1.02, 0.05, 0.74, DARK); b.pop();
  const cs = Math.cos(ry), sn = Math.sin(ry);
  kit.light(x + sn * 0.9, 1.25, z + cs * 0.9, [0.92, 0.96, 1.0], 2.4, 7);
  kit.glow([x + sn * 0.45, 1.35, z + cs * 0.45], [0.5, 0.55, 0.6], 1.9, 0, 0);
}
export function acUnit(kit, x, y, z, ry = 0, pipe = 0) {
  const b = kit.batch('props');
  b.at(x, y, z, ry); b.box(0, 0.3, 0.17, 0.82, 0.58, 0.32, { col: 0xb9b6ac, rough: 0.6, metal: 0.2, faces: { pz: { col: 0x8f8d86 } } });
  b.tube([0.12, 0.3, 0.335], [0.12, 0.3, 0.345], 0.23, 0.23, 14, { col: 0x26272a, rough: 0.6, caps: 1 });
  b.box(0, 0.0, 0.17, 0.9, 0.04, 0.36, GALV);
  if (pipe > 0) b.tube([-0.36, 0.5, 0.02], [-0.36, 0.5 + pipe, 0.02], 0.028, 0.028, 5, { col: 0xd8d4c8, rough: 0.7 });
  b.pop();
}
export function roofTank(kit, x, y, z, s = 1) {
  const b = kit.batch('props');
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.tube([x + dx * 0.8 * s, y, z + dz * 0.8 * s], [x + dx * 0.8 * s, y + 1.3 * s, z + dz * 0.8 * s], 0.05, 0.05, 5, GALV);
  b.lathe(x, y + 1.3 * s, z, [[0.0, 0], [1.15 * s, 0.02], [1.15 * s, 2.0 * s], [0.9 * s, 2.25 * s], [0.0, 2.4 * s]], 16, { col: 0xa8a69c, rough: 0.55, metal: 0.3 });
  b.tube([x + 1.2 * s, y + 0.2, z], [x + 1.2 * s, y + 3.2 * s, z], 0.02, 0.02, 4, GALV);
}
export function panelTank(kit, x, y, z, ry = 0) {
  const b = kit.batch('props'); b.at(x, y, z, ry);
  b.box(0, 0.25, 0, 3.2, 0.5, 2.2, GALV); b.box(0, 1.5, 0, 3.0, 2.0, 2.0, { col: 0xc9c2a8, rough: 0.6 });
  for (let i = -1; i <= 1; i++) b.box(i * 1.0, 1.5, 0, 0.04, 2.02, 2.04, { col: 0x9a947e, rough: 0.6 }); b.box(0, 1.5, 0, 3.04, 0.04, 2.04, { col: 0x9a947e, rough: 0.6 });
  b.pop();
}
export function antenna(kit, x, y, z, h = 6, kind = 0) {
  const b = kit.batch('props');
  b.tube([x, y, z], [x, y + h, z], 0.06, 0.03, 6, GALV);
  if (kind === 0) { for (let i = 0; i < 3; i++) { const a = i * 2.094; b.box(x + Math.cos(a) * 0.28, y + h * 0.78, z + Math.sin(a) * 0.28, 0.16, 1.5, 0.16, { col: 0xd8d8d4, rough: 0.5 }); } b.box(x, y + h * 0.5, z, 0.5, 0.4, 0.3, GALV); }
  else { for (let i = 0; i < 7; i++) b.tube([x - 0.5 + i * 0.06, y + h * 0.9 - i * 0.16, z - 0.6 + i * 0.03], [x - 0.5 + i * 0.06, y + h * 0.9 - i * 0.16, z + 0.6 - i * 0.03], 0.012, 0.012, 4, GALV); b.tube([x - 0.55, y + h * 0.9, z], [x, y + h * 0.9 - 1.1, z], 0.02, 0.02, 4, GALV); }
  kit.glow([x, y + h + 0.1, z], [1.0, 0.1, 0.08], 2.2, 0.45, 2.5);
}
// pedestrian guard pipe along a segment (posts every 2 m, two rails)
export function guardRail(kit, x0, z0, x1, z1, o = {}) {
  const b = kit.batch('props'), len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2)), P = { col: o.col || 0xd9d9d4, rough: 0.5, metal: 0.4 };
  for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; b.tube([x, 0, z], [x, 0.82, z], 0.032, 0.032, 6, P); }
  b.tube([x0, 0.78, z0], [x1, 0.78, z1], 0.026, 0.026, 6, P).tube([x0, 0.42, z0], [x1, 0.42, z1], 0.022, 0.022, 6, P);
}
export function bollard(kit, x, z) { const b = kit.batch('props'); b.lathe(x, 0, z, [[0.09, 0], [0.09, 0.62], [0.075, 0.7], [0.0, 0.72]], 8, { col: 0x3a3d42, rough: 0.5, metal: 0.5 }); b.cyl(x, 0.5, z, 0.093, 0.093, 0.07, 8, { col: 0xe8e2d0, rough: 0.5 }); }
export function roadSign(kit, x, z, ry, kind = 'noEntry', h = 2.6) {
  const b = kit.batch('props'), A = propsAtlas().r[kind];
  b.at(x, 0, z, ry); b.tube([0, 0, 0], [0, h + 0.4, 0], 0.03, 0.03, 6, GALV);
  const w = kind === 'plate' ? 1.0 : 0.6, hh = kind === 'plate' ? 0.25 : 0.6;
  b.quad([-w / 2, h - hh / 2, 0.04], [w / 2, h - hh / 2, 0.04], [w / 2, h + hh / 2, 0.04], [-w / 2, h + hh / 2, 0.04], { uv: A, col: 0xffffff, rough: 0.4 });
  b.quad([w / 2, h - hh / 2, 0.035], [-w / 2, h - hh / 2, 0.035], [-w / 2, h + hh / 2, 0.035], [w / 2, h + hh / 2, 0.035], GALV);
  b.pop();
}
export function aFrame(kit, x, z, ry, i = 0) {
  const b = kit.batch('props'), A = propsAtlas().r.aframe[i % 4];
  b.at(x, 0, z, ry);
  b.quad([-0.3, 0, 0.22], [0.3, 0, 0.22], [0.3, 1.2, 0.02], [-0.3, 1.2, 0.02], { uv: A, col: 0xffffff, rough: 0.5 });
  b.quad([0.3, 0, -0.22], [-0.3, 0, -0.22], [-0.3, 1.2, -0.02], [0.3, 1.2, -0.02], { uv: A, col: 0xffffff, rough: 0.5 });
  b.pop();
}
// manhole cover: a decal quad just above the road
export function manhole(kit, x, z, r = 0.33) { const b = kit.batch('decal', { atlas: propsAtlas().tex, layer1: true, order: -4 }); b.quad([x - r, 0.004, z + r], [x + r, 0.004, z + r], [x + r, 0.004, z - r], [x - r, 0.004, z - r], { uv: propsAtlas().r.manhole, col: 0xc8c8c8, rough: 0.5, metal: 0.6 }); }

// ------------------------------------------------------------------ signs with their hardware
// projecting double-faced sign box on a wall. p = centre, n = [nx, nz] wall normal (the box sticks out along it)
export function vertSign(kit, signs, p, n, w, h, rect, o = {}) {
  const b = kit.batch('props'), out = o.out !== undefined ? o.out : w / 2 + 0.25, cx = p[0] + n[0] * out, cz = p[2] + n[1] * out;
  const right = new THREE.Vector3(n[0], 0, n[1]);          // faces look along the street, i.e. the quad's right axis is the wall normal
  const c = new THREE.Vector3(cx, p[1], cz), side = new THREE.Vector3(-n[1], 0, n[0]);
  const gain = o.gain || 3.2, seed = Math.floor(kit.R() * 97);
  signs.add(c.clone().addScaledVector(side, 0.13), right, w, h, rect, gain, seed);
  signs.add(c.clone().addScaledVector(side, -0.13), right.clone().negate(), w, h, rect, gain, seed);
  const ry = Math.atan2(n[0], n[1]);
  b.at(cx, p[1], cz, ry); b.box(0, 0, 0, 0.24, h + 0.12, w + 0.12, { col: 0x202124, rough: 0.5, metal: 0.4, skip: 'px,nx' });
  for (const yy of [h * 0.36, -h * 0.36]) b.box(0, yy, -(out) / 2 - w / 4, 0.06, 0.06, out - w / 2 + 0.1, GALV);
  b.pop();
  if (o.light !== false) { const col = o.col || rect.col || [1, 1, 1]; kit.light(cx, p[1] - h * 0.2, cz, col, (o.I || 1) * w * h * 0.9, 20); }
}
// flat sign on a wall (centre p just in front of the wall, n = wall normal)
export function wallSign(kit, signs, p, n, w, h, rect, o = {}) {
  const c = new THREE.Vector3(p[0] + n[0] * 0.13, p[1], p[2] + n[1] * 0.13), right = new THREE.Vector3(n[1], 0, -n[0]);
  signs.add(c, right, w, h, rect, o.gain || 3, Math.floor(kit.R() * 97));
  const b = kit.batch('props'), ry = Math.atan2(n[0], n[1]);
  b.at(p[0] + n[0] * 0.06, p[1], p[2] + n[1] * 0.06, ry); b.box(0, 0, 0, w + 0.14, h + 0.14, 0.12, { col: 0x202124, rough: 0.5, metal: 0.4, skip: 'pz' }); b.pop();
  if (o.light !== false) { const col = o.col || rect.col || [1, 1, 1]; kit.light(p[0] + n[0] * 2.2, p[1], p[2] + n[1] * 2.2, col, (o.I || 1) * w * h * 0.75, o.range || 24);
    // the wet air in front of a big board holds its light
    if (w * h >= 30) kit.glow([p[0] + n[0] * 1.2, p[1], p[2] + n[1] * 1.2], col.map((v) => v * 0.085), Math.sqrt(w * h) * 2.4, 0, 0); }
}
// rooftop billboard on a steel frame, lit by little floodlights on stalks. p = centre of the face
export function billboard(kit, signs, p, n, w, h, rect, o = {}) {
  const c = new THREE.Vector3(p[0], p[1], p[2]), right = new THREE.Vector3(n[1], 0, -n[0]);
  signs.add(c, right, w, h, rect, o.gain || 2.6, Math.floor(kit.R() * 97) * 0 + 7);
  const b = kit.batch('props'), ry = Math.atan2(n[0], n[1]), y0 = p[1] - h / 2, base = o.base !== undefined ? o.base : y0 - 1.6;
  b.at(p[0], 0, p[2], ry);
  b.box(0, p[1], -0.1, w + 0.2, h + 0.2, 0.16, { col: 0x1c1d20, rough: 0.6, metal: 0.4, skip: 'pz' });
  const nP = Math.max(2, Math.round(w / 3.2));
  for (let i = 0; i <= nP; i++) { const x = -w / 2 + w * i / nP; b.tube([x, base, -0.3], [x, p[1] + h / 2, -0.3], 0.06, 0.06, 5, STEEL); b.tube([x, base, -1.6], [x, p[1] + h * 0.2, -0.3], 0.045, 0.045, 5, STEEL); }
  for (const yy of [y0 + 0.3, p[1], p[1] + h / 2 - 0.3]) b.tube([-w / 2, yy, -0.3], [w / 2, yy, -0.3], 0.04, 0.04, 5, STEEL);
  b.box(0, y0 - 0.35, 0.5, w, 0.05, 1.0, { col: 0x2a2c30, rough: 0.7, metal: 0.5 });     // catwalk
  b.pop();
  if (o.light !== false) { const col = o.col || rect.col || [1, 1, 1]; kit.light(p[0] + n[0] * 4, p[1] - h * 0.2, p[2] + n[1] * 4, col, (o.I || 1) * w * h * 0.55, o.range || 44, { key: o.key || 0 }); }
}

// ------------------------------------------------------------------ the occupation's dressing
// barrier pylon at the arena edge: a machined post with a crimson emitter slit and the crest
export function pylon(kit, x, z, ry = 0, o = {}) {
  const b = kit.batch('props'), A = propsAtlas().r, h = o.h || 3.4, M = { col: 0x17181d, rough: 0.32, metal: 0.9 };
  b.at(x, 0, z, ry);
  b.lathe(0, 0, 0, [[0.62, 0], [0.62, 0.1], [0.42, 0.22], [0.3, 0.3]], 6, { col: 0x2a2c33, rough: 0.4, metal: 0.8 });
  b.box(0, 0.06, 0, 1.5, 0.03, 1.5, { uv: null, col: 0x22242a, rough: 0.6, metal: 0.5, faces: { py: { uv: A.hazard, col: 0xffffff } } });
  b.lathe(0, 0.3, 0, [[0.26, 0], [0.22, h * 0.34], [0.24, h * 0.36], [0.24, h * 0.52], [0.2, h * 0.54], [0.15, h - 0.5], [0.2, h - 0.46], [0.2, h - 0.3], [0.06, h - 0.3]], 6, M);
  // emitter slits (two faces) and the cap light
  for (const s of [1, -1]) b.box(0, 0.3 + h * 0.7, s * 0.172, 0.05, h * 0.3, 0.02, { col: [1.0, 0.16, 0.2], emis: 6 });
  b.box(0, 0.3 + h * 0.44, 0.245, 0.3, 0.3, 0.02, { col: 0xffffff, rough: 0.4, uv: A.crest }); b.box(0, 0.3 + h * 0.44, -0.245, 0.3, 0.3, 0.02, { col: 0xffffff, rough: 0.4, uv: A.crest });
  b.cyl(0, h, 0, 0.07, 0.07, 0.1, 6, { col: [1.0, 0.2, 0.22], emis: 8 });
  b.pop();
  kit.glow([x, h + 0.08, z], [1.0, 0.12, 0.14], 1.5, o.blink ? 0.7 : 0, 2.5);
  if (o.light) kit.light(x, 2.4, z, [1.0, 0.16, 0.18], 3.5, 9);
}
// heavy barricade panel across a road mouth (w metres wide), with a light bar and a notice
export function barricade(kit, x, z, ry, w = 3.6) {
  const b = kit.batch('props'), A = propsAtlas().r, M = { col: 0x1b1c21, rough: 0.4, metal: 0.8 };
  b.at(x, 0, z, ry);
  b.box(0, 0.75, 0, w, 1.5, 0.22, M); b.box(0, 0.12, 0, w + 0.1, 0.24, 0.7, { col: 0x26282e, rough: 0.5, metal: 0.7 });
  b.box(0, 1.56, 0, w, 0.1, 0.26, { col: [1.0, 0.18, 0.2], emis: 5 });
  for (const s of [1, -1]) { b.quad(s > 0 ? [-w / 2, 0.3, 0.115] : [w / 2, 0.3, -0.115], s > 0 ? [w / 2, 0.3, 0.115] : [-w / 2, 0.3, -0.115], s > 0 ? [w / 2, 0.62, 0.115] : [-w / 2, 0.62, -0.115], s > 0 ? [-w / 2, 0.62, 0.115] : [w / 2, 0.62, -0.115], { uv: [A.hazard[0], A.hazard[1], A.hazard[2] * Math.min(1, w / 4), A.hazard[3]], col: 0xffffff, rough: 0.5 });
    b.quad(s > 0 ? [-0.3, 0.82, 0.116] : [0.3, 0.82, -0.116], s > 0 ? [0.3, 0.82, 0.116] : [-0.3, 0.82, -0.116], s > 0 ? [0.3, 1.42, 0.116] : [-0.3, 1.42, -0.116], s > 0 ? [-0.3, 1.42, 0.116] : [0.3, 1.42, -0.116], { uv: A.crest, col: 0xffffff, rough: 0.4 }); }
  for (const s of [-1, 1]) b.box(s * (w / 2 - 0.12), 0.9, 0, 0.14, 1.8, 0.3, M);
  b.pop();
  if (kit.notice) kit.notice(x, z, ry, w);          // a ward may paste its notices on every panel (kit_city: makeNotices)
}
// tall cloth banner hanging from a bracket arm (top centre at p, facing n)
export function banner(kit, p, n, i = 0, o = {}) {
  const b = kit.batch('props'), A = propsAtlas().r.banner[i % 2], w = o.w || 0.9, h = o.h || 4.5, rx = n[1], rz = -n[0], sw = o.sway !== undefined ? o.sway : 0.16;
  const a = [p[0] - rx * w / 2, p[1] - h, p[2] - rz * w / 2], c = [p[0] + rx * w / 2, p[1], p[2] + rz * w / 2];
  b.quad(a, [c[0], a[1], c[2]], c, [a[0], c[1], a[2]], { uv: A, col: 0xffffff, rough: 0.85, both: true, sway: [sw, sw, 0, 0] });
  b.tube([p[0] - rx * (w / 2 + 0.1), p[1] + 0.03, p[2] - rz * (w / 2 + 0.1)], [p[0] + rx * (w / 2 + 0.1), p[1] + 0.03, p[2] + rz * (w / 2 + 0.1)], 0.025, 0.025, 5, DARK);
  b.tube([a[0], a[1] - 0.02, a[2]], [c[0], a[1] - 0.02, c[2]], 0.02, 0.02, 5, { col: 0x1c1d21, rough: 0.55, metal: 0.4, sway: sw });
}
// paper lantern (chochin) hanging at p; kind 0 = white with crest, 1 = red with 「月」. Returns nothing; lights are up to the caller
export function lantern(kit, p, kind = 1, s = 1, o = {}) {
  const b = kit.batch('props'), A = propsAtlas().r.lantern[kind % 2], r = 0.19 * s, h = 0.5 * s;
  const prof = []; for (let k = 0; k <= 6; k++) { const t = k / 6; prof.push([r * (0.55 + 0.45 * Math.sin(t * Math.PI)), -h + h * t]); }
  b.lathe(p[0], p[1], p[2], prof, 10, { uv: A, col: 0xffffff, rough: 0.8, sway: o.sway !== undefined ? o.sway : 0.02 });
  b.cyl(p[0], p[1] - 0.005, p[2], r * 0.5, r * 0.5, 0.04 * s, 8, { col: 0x141414, rough: 0.5 }); b.cyl(p[0], p[1] - h - 0.03 * s, p[2], r * 0.5, r * 0.5, 0.04 * s, 8, { col: 0x141414, rough: 0.5 });
  if (o.glow !== false) kit.glow([p[0], p[1] - h / 2, p[2]], kind ? [1.0, 0.3, 0.16] : [1.0, 0.72, 0.42], 1.3 * s, 0, 0);
}
// rooftop clutter for a facade-set building b (object passed to FacadeSet.add): parapet rail, condensers, a tank or two, masts
export function roofClutter(kit, bd, o = {}) {
  const R = kit.R, cs = Math.cos(bd.rot), sn = Math.sin(bd.rot), y = bd.y + bd.h;
  const W = (lx, lz) => [bd.x + cs * lx + sn * lz, bd.z - sn * lx + cs * lz];
  const b = kit.batch('props');
  // penthouse / lift overrun
  if (bd.w > 9 && bd.d > 9) { const p = W((R() - 0.5) * (bd.w - 7), (R() - 0.5) * (bd.d - 7)); b.boxAt(p[0], y, p[1], bd.rot, 4 + R() * 2, 2.6 + R() * 1.2, 3.6 + R() * 2, { col: 0x55544e, rough: 0.85 }); }
  const n = Math.floor(2 + R() * 4);
  for (let i = 0; i < n; i++) { const p = W((R() - 0.5) * (bd.w - 3), (R() - 0.5) * (bd.d - 3)); acUnit(kit, p[0], y + 0.1, p[1], bd.rot + Math.floor(R() * 4) * Math.PI / 2); }
  if (R() < 0.6) { const p = W((R() - 0.5) * (bd.w - 5), (R() - 0.5) * (bd.d - 5)); if (R() < 0.5) roofTank(kit, p[0], y, p[1], 0.8 + R() * 0.4); else panelTank(kit, p[0], y, p[1], bd.rot); }
  if (R() < (o.antenna !== undefined ? o.antenna : 0.5)) { const p = W((R() - 0.5) * (bd.w - 2), (R() - 0.5) * (bd.d - 2)); antenna(kit, p[0], y, p[1], 4 + R() * 5, R() < 0.6 ? 0 : 1); }
  // parapet handrail on the street side
  for (const [ax, az, len, horiz] of [[0, bd.d / 2 - 0.15, bd.w, true], [0, -bd.d / 2 + 0.15, bd.w, true], [bd.w / 2 - 0.15, 0, bd.d, false], [-bd.w / 2 + 0.15, 0, bd.d, false]]) {
    const a = horiz ? W(-len / 2, az) : W(ax, -len / 2), c = horiz ? W(len / 2, az) : W(ax, len / 2);
    b.tube([a[0], y + 1.0, a[1]], [c[0], y + 1.0, c[1]], 0.02, 0.02, 4, GALV); const k = Math.max(2, Math.round(len / 2.2));
    for (let i = 0; i <= k; i++) { const t = i / k; b.tube([a[0] + (c[0] - a[0]) * t, y, a[1] + (c[1] - a[1]) * t], [a[0] + (c[0] - a[0]) * t, y + 1.0, a[1] + (c[1] - a[1]) * t], 0.018, 0.018, 4, GALV); }
  }
}
// awning / canopy over a shop bay: p = centre of the wall line at height y, n = wall normal
export function awning(kit, p, n, w, depth = 1.3, col = 0x7a1c1c, o = {}) {
  const b = kit.batch('props'), rx = n[1], rz = -n[0], drop = o.drop !== undefined ? o.drop : 0.45;
  const a = [p[0] - rx * w / 2, p[1], p[2] - rz * w / 2], c = [p[0] + rx * w / 2, p[1], p[2] + rz * w / 2];
  const a2 = [a[0] + n[0] * depth, a[1] - drop, a[2] + n[1] * depth], c2 = [c[0] + n[0] * depth, c[1] - drop, c[2] + n[1] * depth];
  b.quad(a2, c2, c, a, { col, rough: 0.8, both: true });
  b.quad([a2[0], a2[1] - 0.22, a2[2]], [c2[0], c2[1] - 0.22, c2[2]], c2, a2, { col, rough: 0.8, both: true });
  b.tube(a2, c2, 0.02, 0.02, 4, GALV);
}

// ------------------------------------------------------------------ trees: a forked trunk under a few lumpy canopy masses
let blobs = null;
function blobGeos() {
  if (blobs) return blobs;
  blobs = [0, 1, 2].map((k) => {
    const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      const r = 1 + 0.26 * Math.sin(x * 4.1 + k * 2.3) * Math.sin(y * 3.7 + k) * Math.sin(z * 4.5 + k * 1.7) + 0.14 * Math.sin(x * 9.3 + y * 7.1 + z * 8.2 + k) + 0.09 * Math.sin(x * 19 + k) * Math.sin(y * 17 + z * 21);
      P.setXYZ(i, x * r, y * r * 0.82, z * r); N.setXYZ(i, x, y, z);
    }
    return g;
  });
  return blobs;
}
// o: { h, spread, col (leaf colour), lit (baked uplight 0..1), kind: 0 round crown, 1 pine-like tiers }
export function tree(kit, x, z, o = {}) {
  const R = kit.R, b = kit.batch('props'), lf = kit.batch('leaf', { det: texLeaves(), detN: 1.3, detA: 1.1 }), G3 = blobGeos();
  const h = o.h || 7.5, sp = o.spread || h * 0.36, lit = o.lit || 0, bark = { col: 0x2b221b, rough: 0.92, emis: lit * 0.3 };
  const lean = [(R() - 0.5) * 0.6, (R() - 0.5) * 0.6], fork = h * (0.38 + R() * 0.12);
  b.tube([x, 0, z], [x + lean[0], fork, z + lean[1]], 0.2 + h * 0.012, 0.13 + h * 0.006, 7, bark);
  b.lathe(x, 0, z, [[0.75, 0], [0.75, 0.06], [0.3, 0.1]], 8, { col: 0x3a3832, rough: 0.9 });      // tree grate
  const base = o.col || 0x3d5534, crown = h - fork;
  const leaf = (cx, cy, cz, s, up) => { const t = 0.75 + R() * 0.5, c = [((base >> 16) & 255) / 255 * t, ((base >> 8) & 255) / 255 * t, (base & 255) / 255 * t]; lf.at(cx, cy, cz, R() * 6.283, s, (R() - 0.5) * 0.7, (R() - 0.5) * 0.7); lf.geo(G3[Math.floor(R() * 3)], { col: c, rough: 0.55, emis: lit * (0.35 + 0.6 * (1 - up)) }); lf.pop(); };
  if (o.kind === 1) {
    // conifer-like: stacked, widening tiers of small clumps
    for (let i = 0; i < 6; i++) { const u = i / 5, ty = fork + crown * (1 - u * 0.92), rr = sp * (0.2 + 0.8 * u); const m = 3 + i; for (let k = 0; k < m; k++) { const a = (k + R() * 0.6) / m * 6.283; leaf(x + lean[0] + Math.cos(a) * rr * 0.7, ty + (R() - 0.5) * 0.5, z + lean[1] + Math.sin(a) * rr * 0.7, sp * (0.2 + 0.14 * u), 1 - u); } }
    b.tube([x + lean[0], fork - 0.2, z + lean[1]], [x + lean[0], h - 0.4, z + lean[1]], 0.1, 0.03, 5, bark);
  } else {
    // broadleaf: a few limbs, each ending in a cloud of small clumps; together they fill a rough ellipsoid
    const limbs = 4 + Math.floor(R() * 3);
    for (let i = 0; i < limbs; i++) {
      const a = (i + R() * 0.7) / limbs * 6.283, rr = sp * (0.35 + R() * 0.45), ly = fork + crown * (0.35 + R() * 0.4), lx = x + lean[0] + Math.cos(a) * rr, lz = z + lean[1] + Math.sin(a) * rr;
      b.tube([x + lean[0], fork - 0.2, z + lean[1]], [lx, ly, lz], 0.08, 0.035, 5, bark);
      for (let k = 0; k < 5; k++) { const q = R() * 6.283, e = R(), d = sp * 0.42 * Math.sqrt(R()); leaf(lx + Math.cos(q) * d, ly + (e - 0.35) * crown * 0.55, lz + Math.sin(q) * d, sp * (0.17 + R() * 0.13), e); }
    }
    for (let k = 0; k < 5; k++) { const q = R() * 6.283, d = sp * 0.3 * R(); leaf(x + lean[0] + Math.cos(q) * d, h - crown * (0.08 + R() * 0.25), z + lean[1] + Math.sin(q) * d, sp * (0.2 + R() * 0.12), 0.9); }
  }
}
