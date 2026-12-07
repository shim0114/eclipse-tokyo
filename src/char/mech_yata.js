// Tower guardian "Yatagarasu": the three-legged sun crow as a war machine. Armoured fuselage with the barrier furnace in
// its breast, a gilt sun wheel on its back, articulated wings (15 m tip to tip) whose feathers are blade panels over a
// second rank of lit covert blades, three long talon legs, vectoring thrusters and a sensor head. One skinned mesh of rigid
// pieces on the realistic machine material, plus thruster flames. Posed procedurally: named presets blended per joint, a
// flap overlay, head look.
//   body frame: +Z = beak, +Y = up, +X = left.   wing pieces run along +X (left) / -X (right).   feathers run along -Z.
import { Kit, Bones } from './mech_geo.js';
import { S, EM, makeMechSet, mechMesh } from './mech_mat.js';
import { GU, NOISE_GLSL } from './toon.js';

export const YW1 = 2.35, YW2 = 2.25, YW3 = 1.05, YTH = 1.2, YSH = 1.35;
const GLOW = [1.0, 0.2, 0.15];
const PAL = {
  ARMOR: { c: [0.032, 0.034, 0.042], r: 0.3, cls: 'PAINT', p1: 0.6, p2: 0.45 },
  ARMOR2: { c: [0.1, 0.105, 0.13], r: 0.42, cls: 'PAINT', p1: 0.6, p2: 0.5 },
  ARMOR3: { c: [0.5, 0.065, 0.05], r: 0.38, cls: 'PAINT', p1: 0.6, p2: 0.5 },
  STEEL: { c: [0.64, 0.65, 0.68], r: 0.22, m: 1, cls: 'METAL', p1: 0.25 },
  GUN: { c: [0.2, 0.2, 0.23], r: 0.45, m: 0.85, cls: 'METAL', p1: 0.25 },
  FRAME: { c: [0.11, 0.11, 0.13], r: 0.55, m: 0.6, cls: 'METAL' },
  RUBBER: { c: [0.03, 0.03, 0.035], r: 0.8, cls: 'RUBBER', p1: 0.045 },
  GOLD: { c: [0.86, 0.62, 0.28], r: 0.28, m: 1, cls: 'METAL' },
  LENS: { c: [0.015, 0.015, 0.02], r: 0.05, cls: 'LENS', e: [3.8, 0.35, 0.28] },
  GLOW: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: [3.4, 0.45, 0.3] },
  GLOW2: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: [0.7, 1.7, 3.6] },
  HOT: { c: [0.5, 0.48, 0.46], r: 0.34, m: 1, cls: 'HOT', e: [2.4, 0.8, 0.22] },
  CORE: { c: [0.05, 0.02, 0.02], r: 0.3, cls: 'CORE', e: [3.6, 1.0, 0.35] },
  HAZARD: { c: [0.85, 0.6, 0.06], r: 0.5, cls: 'HAZARD', p1: 0.2, p2: 0.6 },
  VENT: { c: [0.07, 0.07, 0.08], r: 0.5, m: 1, cls: 'VENT', p1: 0.05 },
};
const FEATHERS = [
  { seg: 1, x: [0.62, 1.2, 1.8], L: [1.75, 1.88, 2.0], w: 0.6, fan: [0.0, -0.03, -0.06] },
  { seg: 2, x: [0.34, 0.86, 1.4, 1.9], L: [2.1, 2.2, 2.3, 2.4], w: 0.55, fan: [-0.08, -0.12, -0.17, -0.24] },
  { seg: 3, x: [0.09, 0.32, 0.55, 0.78, 1.0], L: [2.5, 2.7, 2.8, 2.65, 2.3], w: 0.44, fan: [-0.32, -0.54, -0.78, -1.04, -1.32] },
];
const TAIL_L = [2.0, 2.3, 2.5, 2.3, 2.0];
const HIPS = { A: [0.56, -0.42, 0.55], B: [-0.56, -0.42, 0.55], C: [0, -0.38, -1.0] };
const HALO = [0, 1.05, -0.75];

function feather(k, L, w) {
  k.slot(S.ARMOR).prism([[-w / 2, 0.06], [w / 2, 0.06], [w * 0.48, -L * 0.55], [w * 0.14, -L], [-w * 0.18, -L * 0.94], [-w / 2, -L * 0.5]], 0.05, { ch: 0.016 });
  k.slot(S.STEEL).prism([[w * 0.3, 0.0], [w / 2 + 0.012, 0.0], [w * 0.48 + 0.012, -L * 0.55], [w * 0.14 + 0.01, -L - 0.03], [w * 0.05, -L * 0.9], [w * 0.36, -L * 0.5]], 0.022, { ch: 0.008 });
  k.slot(S.ARMOR3).box([0, 0.0, -0.1], [w * 0.47, 0.03, 0.07], { ch: 0.006 });
  k.slot(S.GLOW, EM.WEAPON).box([-w * 0.12, 0.0, -L * 0.5], [0.014, 0.029, L * 0.34]);
}
function talon(k, s) {
  // a hooked blade: two convex pieces in the (forward, down) plane; local frame: X = forward, Z = down, Y = thickness
  k.slot(S.STEEL).prism([[0, -0.07 * s], [0.34 * s, -0.045 * s], [0.38 * s, 0.1 * s], [0, 0.1 * s]], 0.085 * s, { ch: 0.02 * s });
  k.slot(S.STEEL).prism([[0.28 * s, -0.05 * s], [0.52 * s, 0.05 * s], [0.6 * s, 0.42 * s], [0.36 * s, 0.11 * s]], 0.07 * s, { ch: 0.022 * s });
  k.slot(S.GOLD).box([0.1 * s, 0, -0.07 * s], [0.13 * s, 0.055 * s, 0.03 * s], { ch: 0.012 * s });
}

function build(B) {
  const k = new Kit(808), PI = Math.PI, i = (n) => B.i(n);
  // ================================================== fuselage
  k.bone(i('body'));
  const sec = (z, hw, y0, y1, c) => [[-hw + c, y0, z], [hw - c, y0, z], [hw, y0 + c, z], [hw, y1 - c * 1.5, z], [hw - c * 1.5, y1, z], [-hw + c * 1.5, y1, z], [-hw, y1 - c * 1.5, z], [-hw, y0 + c, z]];
  k.slot(S.ARMOR).hull([...sec(1.75, 0.4, -0.22, 0.42, 0.14), ...sec(0.85, 0.72, -0.5, 0.62, 0.22), ...sec(-0.4, 0.78, -0.5, 0.58, 0.24), ...sec(-1.5, 0.56, -0.3, 0.42, 0.18), ...sec(-2.2, 0.28, -0.06, 0.24, 0.09)]);
  // dorsal ridge: vermilion armour with a gilt spine
  k.slot(S.ARMOR3).box([0, 0.645, 0.15], [0.21, 0.05, 0.98], { ch: 0.03, top: [0.7, 0.97] });
  k.slot(S.GOLD).box([0, 0.71, 0.15], [0.035, 0.02, 0.94], { ch: 0.01 });
  k.slot(S.ARMOR2).box([0, 0.5, -1.3], [0.3, 0.05, 0.42], { ch: 0.03, rot: [-0.16, 0, 0] });
  k.slot(S.ARMOR2).decal('crestRed', [0, 0.554, -1.3], [0, 0.987, -0.16], [0, 0.16, 0.987], 0.46);
  // breast: collar armour, the furnace of the barrier core behind steel ribs
  k.slot(S.ARMOR2).box([0, 0.02, 1.52], [0.5, 0.36, 0.26], { ch: 0.1, top: [0.8, 0.8] });
  k.slot(S.ARMOR2).decal('guard', [0, 0.1, 1.783], [0, 0.1, 1], [0, 1, -0.1], 0.5);
  k.slot(S.GUN).lathe([[0.42, -0.52], [0.58, -0.6], [0.64, -0.52], [0.58, -0.46]], { seg: 16, pos: [0, 0, 0.75], scale: [1, 1, 1.25] });
  k.slot(S.CORE, EM.CORE).ball([0, -0.47, 0.75], 0.54, { seg: 14, rings: 6, scale: [1, 0.62, 1.25] });
  // furnace light through the flank gills
  k.both(() => { for (let j = 0; j < 4; j++) k.slot(S.CORE, EM.CORE).box([0.79, -0.05 - j * 0.02, 0.55 - j * 0.3], [0.004, 0.2, 0.05], { rot: [0.5, 0, 0] }); });
  for (let j = -2; j <= 2; j++) k.slot(S.STEEL).box([0, -0.66, 0.75 + j * 0.2], [0.4 - Math.abs(j) * 0.05, 0.02, 0.025], { ch: 0.008 });
  // belly: bomb bay doors and frame
  k.slot(S.ARMOR2).box([0, -0.52, -0.55], [0.4, 0.04, 0.62], { ch: 0.02 });
  k.slot(S.HAZARD).box([0, -0.535, -0.55], [0.42, 0.03, 0.03], { ch: 0.01 });
  k.slot(S.FRAME).box([0, -0.57, -0.55], [0.012, 0.012, 0.6]);
  k.slot(S.ARMOR2).decal('caution', [0.2, -0.563, -0.85], [0, -1, 0], [0, 0, 1], 0.3);
  k.both((m) => {
    // wing-root armour, intake, markings
    k.slot(S.ARMOR2).box([0.74, 0.36, 0.45], [0.27, 0.25, 0.52], { ch: 0.09 });
    k.slot(S.ARMOR2).decal('crest', [0.74, 0.613, 0.38], [0, 1, 0], [0, 0, -1], 0.34);
    k.slot(S.ARMOR).box([0.6, 0.26, 1.16], [0.2, 0.2, 0.3], { ch: 0.06, top: [0.9, 0.9] });
    k.slot(S.VENT).box([0.6, 0.26, 1.463], [0.15, 0.14, 0.004]);
    k.slot(S.ARMOR).decal('intake', [0.803, 0.26, 1.16], [1, 0, 0], [0, 1, 0], 0.36);
    k.slot(S.ARMOR).decal('yata', [0.766, -0.02, 0.2], [1, 0, 0.05], [0, 1, 0], 0.86);
    k.slot(S.ARMOR).decal(m > 0 ? 'san' : 'n13', [0.672, 0.04, -0.98], [0.98, 0, -0.2], [0, 1, 0], 0.34);
    k.slot(S.ARMOR).decal('script', [0.74, -0.3, 0.2], [0.82, -0.57, 0.04], [0.57, 0.82, 0], 0.7);
    // engine nacelle (runs back to the nozzle pivot)
    k.at([0.62, 0.22, -1.3], [-PI / 2, 0, 0], () => {
      k.slot(S.ARMOR).lathe([[0, -0.78], [0.18, -0.72], [0.33, -0.42], [0.36, 0.3], [0.32, 0.6]], { seg: 14 });
      k.slot(S.ARMOR3).lathe([[0.345, -0.36], [0.375, -0.3], [0.375, -0.18], [0.36, -0.12]], { seg: 14 });
      k.slot(S.GUN).lathe([[0.32, 0.6], [0.26, 0.62], [0.26, 0.5]], { seg: 14 });
    });
    k.slot(S.ARMOR).decal('exhaust', [0.985, 0.22, -1.3], [1, 0, 0], [0, 1, 0], 0.4);
    // hip sockets
    k.slot(S.GUN).box([0.56, -0.36, 0.55], [0.22, 0.2, 0.26], { ch: 0.07 });
    k.slot(S.RUBBER).tube([[0.5, -0.5, 0.2], [0.62, -0.56, 0.36], [0.6, -0.5, 0.5]], 0.04, { seg: 6, smooth: 3 });
  });
  k.slot(S.GUN).box([0, -0.32, -1.0], [0.2, 0.18, 0.24], { ch: 0.06 });
  // ================================================== neck (runs along local +Z, 0.8 long) and head
  k.bone(i('neck'));
  k.at(null, [PI / 2, 0, 0], () => {
    k.slot(S.RUBBER).cyl([0, -0.1, 0], [0, 0.82, 0], 0.2, 0.17, { seg: 12 });
    for (let j = 0; j < 3; j++) k.slot(j === 1 ? S.ARMOR2 : S.ARMOR).lathe([[0.3 - j * 0.035, j * 0.26 - 0.04], [0.33 - j * 0.035, j * 0.26], [0.3 - j * 0.035, j * 0.26 + 0.3], [0.22 - j * 0.03, j * 0.26 + 0.31]], { seg: 12 });
  });
  k.both(() => k.slot(S.STEEL).tube([[0.2, -0.16, 0.0], [0.24, -0.2, 0.4], [0.17, -0.16, 0.8]], 0.022, { seg: 5, smooth: 3 }));
  k.bone(i('head'));
  const hs = (z, hw, y0, y1, c) => [[-hw + c, y0, z], [hw - c, y0, z], [hw, y0 + c, z], [hw, y1 - c, z], [hw - c, y1, z], [-hw + c, y1, z], [-hw, y1 - c, z], [-hw, y0 + c, z]];
  k.slot(S.ARMOR).hull([...hs(-0.14, 0.22, -0.14, 0.2, 0.08), ...hs(0.2, 0.3, -0.17, 0.27, 0.1), ...hs(0.56, 0.2, -0.1, 0.17, 0.07)]);
  // upper beak: long wedge with a honed steel tip
  k.slot(S.ARMOR2).hull([[-0.17, 0.15, 0.5], [0.17, 0.15, 0.5], [0.18, -0.02, 0.5], [-0.18, -0.02, 0.5], [-0.09, 0.1, 1.08], [0.09, 0.1, 1.08], [0.075, -0.035, 1.08], [-0.075, -0.035, 1.08]]);
  k.slot(S.STEEL).hull([[-0.09, 0.1, 1.08], [0.09, 0.1, 1.08], [0.075, -0.035, 1.08], [-0.075, -0.035, 1.08], [0, 0.03, 1.5], [0, -0.1, 1.58], [0.03, -0.04, 1.4], [-0.03, -0.04, 1.4]]);
  k.slot(S.GOLD).box([0, 0.165, 0.78], [0.02, 0.012, 0.3], { ch: 0.005, rot: [0.085, 0, 0] });
  k.slot(S.ARMOR3).box([0, 0.275, 0.16], [0.1, 0.02, 0.22], { ch: 0.01 });
  // sensor eyes: three lenses a side under an armoured brow
  k.both(() => {
    for (const [x, y, z, r, a] of [[0.285, 0.08, 0.3, 0.062, -1.0], [0.25, 0.05, 0.43, 0.046, -0.8], [0.205, 0.02, 0.535, 0.034, -0.62]]) k.at([x, y, z], [PI / 2, 0, a], () => {
      k.slot(S.GUN).cyl([0, -0.03, 0], [0, 0.022, 0], r + 0.02, r + 0.012, { seg: 10, ch: 0.006 });
      k.slot(S.LENS, EM.SENSOR).lathe([[r, 0.024], [0, 0.024]], { seg: 10 });
    });
    k.slot(S.ARMOR).box([0.24, 0.17, 0.4], [0.075, 0.03, 0.2], { ch: 0.012, rot: [0.18, 0.5, 0.25] });
    // crest blades swept back from the skull
    k.at([0.1, 0.2, -0.08], [0.5, 0.22, 0], () => k.slot(S.ARMOR).prism([[-0.07, 0.1], [0.07, 0.1], [0.05, -0.5], [0.0, -0.95], [-0.05, -0.55]], 0.035, { ch: 0.012 }));
  });
  k.at([0, 0.24, -0.1], [0.62, 0, 0], () => { k.slot(S.ARMOR3).prism([[-0.08, 0.1], [0.08, 0.1], [0.05, -0.6], [0.0, -1.15], [-0.05, -0.6]], 0.04, { ch: 0.012 }); });
  // throat emitter (seen when the beak opens)
  k.at([0, -0.085, 0.47], [PI / 2 + 0.2, 0, 0], () => { k.slot(S.GUN).cyl([0, -0.06, 0], [0, 0.05, 0], 0.075, 0.065, { seg: 10, ch: 0.01 }); k.slot(S.GLOW, EM.WEAPON).lathe([[0.055, 0.052], [0, 0.052]], { seg: 10 }); });
  k.bone(i('jaw'));
  k.slot(S.ARMOR2).hull([[-0.16, 0.0, 0.0], [0.16, 0.0, 0.0], [0.15, -0.1, 0.0], [-0.15, -0.1, 0.0], [-0.07, 0.0, 0.62], [0.07, 0.0, 0.62], [0.06, -0.075, 0.62], [-0.06, -0.075, 0.62]]);
  k.slot(S.STEEL).hull([[-0.07, 0.0, 0.62], [0.07, 0.0, 0.62], [0.06, -0.075, 0.62], [-0.06, -0.075, 0.62], [0, 0.0, 1.08], [0, -0.05, 1.0]]);
  // ================================================== sun wheel on the back (pivot HALO; its plane faces along the body)
  k.bone(i('halo'));
  k.at(null, [PI / 2, 0, 0], () => {
    k.slot(S.GOLD).ring([0, 0, 0], 1.5, 0.07, { seg: 36, sides: 6 });
    k.slot(S.GLOW, EM.CORE).ring([0, 0.0, 0], 1.28, 0.03, { seg: 36, sides: 5 });
    k.slot(S.GUN).ring([0, 0, 0], 1.05, 0.045, { seg: 30, sides: 5 });
    for (let j = 0; j < 12; j++) {
      const a = j * PI / 6, long = j % 2 === 0;
      k.at(null, [0, a, 0], () => {
        // rays: long gilt blades and short ones between them, each with a lit core
        k.slot(S.GOLD).prism([[-0.11, 0], [0.11, 0], [0.05, long ? 0.95 : 0.5], [0, long ? 1.25 : 0.68], [-0.05, long ? 0.95 : 0.5]], 0.05, { ch: 0.014, rot: [0, -PI / 2, 0], pos: [1.52, 0, 0] });
        k.slot(S.GLOW, EM.CORE).box([1.52 + (long ? 0.5 : 0.28), 0, 0], [long ? 0.42 : 0.22, 0.03, 0.012]);
        k.slot(S.FRAME).box([1.27, 0, 0], [0.23, 0.03, 0.03], { ch: 0.008 });
      });
    }
  });
  k.bone(i('body'));
  k.slot(S.GUN).cyl([0, 0.6, -0.75], [0, 1.0, -0.75], 0.09, 0.07, { seg: 8, ch: 0.01 });   // the wheel's mast
  k.both(() => k.piston([0.3, 0.55, -0.4], [0.12, 0.98, -0.72], 0.03));
  // ================================================== tail fan
  for (let t = 0; t < 5; t++) {
    k.bone(i('tail' + t));
    const L = TAIL_L[t], w = 0.44;
    k.slot(S.ARMOR).prism([[-w / 2, 0.1], [w / 2, 0.1], [w * 0.56, -L * 0.6], [w * 0.16, -L], [-w * 0.16, -L], [-w * 0.56, -L * 0.6]], 0.055, { ch: 0.018 });
    k.both(() => k.slot(S.STEEL).prism([[w * 0.34, 0.0], [w / 2 + 0.012, 0.0], [w * 0.56 + 0.012, -L * 0.6], [w * 0.16 + 0.01, -L - 0.03], [w * 0.06, -L * 0.9], [w * 0.4, -L * 0.55]], 0.024, { ch: 0.008 }));
    k.slot(S.ARMOR3).box([0, 0, -0.22], [w * 0.5, 0.033, 0.08], { ch: 0.006 });
    k.slot(S.GLOW, EM.WEAPON).box([0, 0, -L * 0.55], [0.014, 0.032, L * 0.3]);
    k.slot(S.GUN).cyl([-0.1, 0, 0.04], [0.1, 0, 0.04], 0.07, 0.07, { seg: 8, ch: 0.01 });
  }
  // ================================================== thruster nozzles (point along local -Z)
  k.both((m) => {
    k.bone(i(m > 0 ? 'nozL' : 'nozR'));
    k.at(null, [-PI / 2, 0, 0], () => {
      k.slot(S.GUN).lathe([[0.25, -0.06], [0.3, 0.0], [0.31, 0.08], [0.29, 0.12]], { seg: 14 });
      k.slot(S.HOT, EM.THRUST).lathe([[0.29, 0.1], [0.3, 0.14], [0.235, 0.56], [0.215, 0.57]], { seg: 14 });
      k.slot(S.FRAME).lathe([[0.215, 0.57], [0.2, 0.55], [0.25, 0.12], [0.2, 0.06]], { seg: 14 });
      k.slot(S.GLOW2, EM.THRUST).lathe([[0.2, 0.06], [0, 0.06]], { seg: 14 });
    });
  });
  // ================================================== wings
  k.both((m) => {
    const sd = m > 0 ? 'L' : 'R';
    // ---- inner wing
    k.bone(i('w1' + sd));
    k.slot(S.STEEL).ball([0, 0, 0], 0.3, { seg: 12, rings: 6 });
    k.slot(S.GUN).box([YW1 / 2, 0, 0.04], [YW1 / 2 - 0.05, 0.1, 0.2], { ch: 0.05 });
    k.slot(S.ARMOR).prism([[0.12, 0.2], [YW1 - 0.04, 0.18], [YW1 - 0.04, 0.4], [0.12, 0.52]], 0.13, { ch: 0.05 });   // leading edge
    k.slot(S.STEEL).prism([[0.14, 0.5], [YW1 - 0.06, 0.38], [YW1 - 0.06, 0.44], [0.14, 0.57]], 0.04, { ch: 0.015 });
    for (let j = 0; j < 3; j++) k.slot(j === 0 ? S.ARMOR3 : S.ARMOR).box([0.42 + j * 0.6, 0.105, -0.06], [0.33, 0.03, 0.3], { ch: 0.02, rot: [0, 0, 0.05], top: [0.92, 0.9] });   // coverts
    // second rank: covert blades over the roots of the flight feathers, a lit edge on each
    for (let j = 0; j < 5; j++) k.at([0.3 + j * 0.42, 0.05 - j * 0.004, -0.3], [0.1, -0.03 * j, 0], () => { k.slot(j % 2 ? S.ARMOR2 : S.ARMOR3).prism([[-0.17, 0.05], [0.17, 0.05], [0.14, -0.62], [0.02, -0.86], [-0.15, -0.6]], 0.035, { ch: 0.012 }); k.slot(S.GLOW, EM.WEAPON).box([0.1, 0.02, -0.42], [0.01, 0.006, 0.2]); });
    k.slot(S.ARMOR).decal('crestRed', [1.02, 0.139, -0.06], [0.05, 1, 0], [0, 0, -1], 0.42);
    k.slot(S.ARMOR).decal('script', [1.62, 0.139, -0.06], [0.05, 1, 0], [0, 0, -1], 0.5);
    k.piston([0.16, -0.15, 0.02], [1.55, -0.13, 0.04], 0.05);
    k.slot(S.RUBBER).tube([[0.2, -0.12, -0.14], [0.8, -0.16, -0.18], [1.5, -0.12, -0.14], [1.95, -0.08, -0.08]], 0.03, { seg: 6, smooth: 3 });
    k.at([0.55, -0.1, 0.12], [PI, 0, 0], () => {   // lift vernier under the wing root
      k.slot(S.HOT, EM.THRUST).lathe([[0.15, 0.0], [0.17, 0.03], [0.13, 0.2], [0.11, 0.2]], { seg: 10 });
      k.slot(S.GLOW2, EM.THRUST).lathe([[0.11, 0.2], [0.11, 0.06], [0, 0.06]], { seg: 10 });
    });
    // ---- outer wing
    k.bone(i('w2' + sd));
    k.slot(S.STEEL).cyl([0, -0.15, 0], [0, 0.15, 0], 0.2, 0.2, { seg: 12, ch: 0.03 });
    k.slot(S.GUN).box([YW2 / 2, 0, 0.03], [YW2 / 2 - 0.05, 0.08, 0.16], { ch: 0.04 });
    k.slot(S.ARMOR).prism([[0.14, 0.15], [YW2 - 0.04, 0.12], [YW2 - 0.04, 0.3], [0.14, 0.4]], 0.11, { ch: 0.04 });
    k.slot(S.STEEL).prism([[0.16, 0.38], [YW2 - 0.06, 0.28], [YW2 - 0.06, 0.34], [0.16, 0.45]], 0.035, { ch: 0.012 });
    for (let j = 0; j < 3; j++) k.slot(S.ARMOR).box([0.4 + j * 0.56, 0.085, -0.05], [0.3, 0.026, 0.25], { ch: 0.018, rot: [0, 0, 0.05], top: [0.92, 0.9] });
    for (let j = 0; j < 5; j++) k.at([0.3 + j * 0.4, 0.04 - j * 0.004, -0.26], [0.1, -0.05 - 0.04 * j, 0], () => { k.slot(j % 2 ? S.ARMOR3 : S.ARMOR2).prism([[-0.16, 0.05], [0.16, 0.05], [0.13, -0.7], [0.02, -0.96], [-0.14, -0.66]], 0.032, { ch: 0.011 }); k.slot(S.GLOW, EM.WEAPON).box([0.09, 0.02, -0.46], [0.01, 0.006, 0.22]); });
    k.slot(S.HAZARD).box([0.2, 0, 0.03], [0.05, 0.085, 0.165], { ch: 0.01 });
    k.slot(S.ARMOR).decal('danger', [0.96, 0.114, -0.05], [0.05, 1, 0], [0, 0, -1], 0.4);
    k.piston([0.2, -0.12, 0.02], [1.5, -0.1, 0.03], 0.04);
    // ---- hand
    k.bone(i('w3' + sd));
    k.slot(S.STEEL).cyl([0, -0.12, 0], [0, 0.12, 0], 0.16, 0.16, { seg: 10, ch: 0.025 });
    k.slot(S.ARMOR).prism([[0.05, -0.16], [0.05, 0.24], [0.6, 0.2], [YW3 + 0.08, 0.04], [YW3, -0.12]], 0.12, { ch: 0.04 });
    k.slot(S.STEEL).prism([[0.3, 0.2], [0.62, 0.2], [YW3 + 0.2, 0.0], [YW3 + 0.06, 0.02]], 0.04, { ch: 0.012 });
    k.slot(S.GLOW, EM.SENSOR).box([YW3 + 0.02, 0.065, -0.02], [0.05, 0.012, 0.03], { ch: 0.006 });
    // ---- feathers: blade panels on their own pivots
    for (const F of FEATHERS) for (let j = 0; j < F.x.length; j++) { k.bone(i('f' + sd + F.seg + '_' + j)); feather(k, F.L[j], F.w); }
  });
  // ================================================== legs (rest: hanging straight down)
  for (const L of ['A', 'B', 'C']) {
    const s = L === 'C' ? 1.15 : 1.25;
    k.bone(i('th' + L));
    k.slot(S.STEEL).ball([0, 0, 0], 0.24, { seg: 12, rings: 6 });
    k.slot(S.GUN).box([0, -YTH / 2, 0], [0.1, YTH / 2 - 0.04, 0.12], { ch: 0.03 });
    k.slot(S.ARMOR).box([0, -0.5, 0.03], [0.22, 0.48, 0.22], { ch: 0.06, rot: [PI, 0, 0], top: [0.62, 0.7] });   // haunch
    k.slot(S.ARMOR3).box([0, -0.2, 0.2], [0.14, 0.12, 0.03], { ch: 0.012 });
    k.slot(S.ARMOR).decal('arrow', [0.204, -0.3, 0.03], [1, 0.1, 0], [0, 1, 0], 0.16);
    k.piston([0, -0.15, -0.2], [0, -1.08, -0.12], 0.04);
    k.bone(i('sh' + L));
    k.slot(S.STEEL).cyl([-0.19, 0, 0], [0.19, 0, 0], 0.17, 0.17, { seg: 12, ch: 0.025 });
    k.slot(S.GUN).box([0, -YSH / 2, 0], [0.095, YSH / 2 - 0.05, 0.11], { ch: 0.03 });
    k.slot(S.ARMOR3).box([0, -0.6, 0.09], [0.13, 0.5, 0.07], { ch: 0.03, rot: [PI, 0, 0], top: [0.7, 1] });
    k.slot(S.GOLD).box([0, -1.14, 0], [0.11, 0.035, 0.125], { ch: 0.01 });
    k.slot(S.GLOW, EM.SENSOR).box([0, -0.6, 0.165], [0.012, 0.3, 0.006]);
    k.piston([0.0, -0.1, -0.16], [0.0, -1.18, -0.1], 0.034);
    k.bone(i('ft' + L));
    k.slot(S.STEEL).ball([0, 0, 0], 0.14, { seg: 10, rings: 5 });
    k.slot(S.GUN).box([0, -0.1, 0.03], [0.15 * s, 0.09, 0.17 * s], { ch: 0.04 });
    k.basis([0, 0, -1], [1, 0, 0], [0, -1, 0], () => talon(k, 0.72 * s), [0, -0.12, -0.12]);   // hallux, pointing back
    k.bone(i('cl' + L));
    for (const a of [-0.5, 0, 0.5]) k.basis([Math.sin(a), 0, Math.cos(a)], [-Math.cos(a), 0, Math.sin(a)], [0, -1, 0], () => talon(k, s), [Math.sin(a) * 0.06, 0, 0]);
  }
  return k.build();
}

// ---- joint presets. Wing angles are for the left wing (mirrored for the right):
// w1y sweep back, w1z raise, w1x twist; w2 / w3 likewise. fanK scales the feathers' rest fan, fan adds to it, fp pitches them.
// legs: th = thigh swing (+ back), sh = knee, ft = ankle, cl = claw curl (+ closed); F = front pair, R = rear leg.
const P0 = { w1x: 0, w1y: 0.12, w1z: 0.1, w2y: 0.1, w2z: -0.05, w3y: 0.14, w3z: 0, fanK: 1, fan: 0, fp: 0, thF: 1.3, shF: -2.2, ftF: 0.6, clF: 0.9, thR: 1.35, shR: -2.2, ftR: 0.6, clR: 0.9, splay: 0.05, neck: 0, head: 0, jaw: 0, tailFan: 0.13, tailP: 0, noz: -0.15 };
export const YATA_POSES = {
  glide: P0,
  hover: Object.assign({}, P0, { w1y: 0.05, w1z: 0.2, w2z: 0.02, w3y: 0.1, thF: 0.9, shF: -1.7, thR: 1.1, shR: -1.9, neck: 0.1, head: 0.25, tailFan: 0.2, tailP: 0.25, noz: -1.05 }),
  fold: Object.assign({}, P0, { w1y: 1.25, w1z: -0.25, w2y: -2.55, w2z: 0.0, w3y: 2.7, fanK: 0.12, thF: -0.7, shF: 1.5, ftF: -0.8, clF: 0.5, thR: 0.7, shR: -1.65, ftR: 0.95, clR: 0.5, neck: -0.25, head: 0.75, tailFan: 0.04, tailP: 0.3, noz: -0.6 }),
  stand: Object.assign({}, P0, { w1y: 0.75, w1z: 0.12, w2y: -1.2, w2z: -0.1, w3y: 1.3, fanK: 0.5, thF: -0.85, shF: 1.85, ftF: -1.0, clF: 0.1, thR: 0.75, shR: -1.75, ftR: 1.0, clR: 0.1, splay: 0.3, neck: 0.05, head: 0.3, tailFan: 0.1, tailP: 0.2, noz: -0.9 }),
  dive: Object.assign({}, P0, { w1y: 0.95, w1z: 0.35, w2y: -0.35, w2z: 0.05, w3y: 0.95, fanK: 0.45, thF: -1.25, shF: 0.55, ftF: 0.35, clF: -0.55, thR: 0.2, shR: -0.5, ftR: 0.6, clR: -0.4, splay: 0.22, neck: -0.2, head: 0.5, tailFan: 0.05, noz: 0.1 }),
  grab: Object.assign({}, P0, { w1y: 0.3, w1z: 0.75, w2y: 0.0, w2z: 0.3, w3y: 0.2, w3z: 0.15, fanK: 1.1, thF: -0.9, shF: 1.2, ftF: -0.5, clF: 1.0, thR: 0.6, shR: -1.4, ftR: 0.8, clR: 1.0, splay: 0.25, neck: 0.25, head: 0.5, tailFan: 0.3, tailP: 0.5, noz: -1.3 }),
  swipeUp: Object.assign({}, P0, { w1y: 0.0, w1z: 0.6, w2z: 0.25, fanK: 1.1, thF: -1.75, shF: 1.6, ftF: -0.2, clF: -0.7, thR: 0.9, shR: -1.8, splay: 0.3, neck: -0.2, head: 0.3, tailFan: 0.3, tailP: 0.6, noz: -1.35 }),
  swipe: Object.assign({}, P0, { w1y: 0.35, w1z: -0.15, w2z: -0.2, fanK: 1.0, thF: -0.75, shF: 0.25, ftF: 0.3, clF: 0.7, thR: 0.9, shR: -1.8, splay: 0.15, neck: 0.15, head: 0.45, tailFan: 0.2, tailP: -0.2, noz: -0.8 }),
  volley: Object.assign({}, P0, { w1y: -0.22, w1z: 0.72, w1x: -0.35, w2y: -0.1, w2z: 0.3, w3y: 0.0, w3z: 0.2, fanK: 1.25, fan: -0.1, fp: 0.5, thF: 0.9, shF: -1.7, thR: 1.1, shR: -1.9, neck: 0.15, head: 0.35, tailFan: 0.32, tailP: 0.55, noz: -1.2 }),
  laser: Object.assign({}, P0, { w1y: 0.3, w1z: 0.3, w2y: -0.1, w2z: 0.1, w3y: 0.4, neck: 0.55, head: 0.75, jaw: 0.6, tailFan: 0.2, tailP: -0.15, noz: -0.5 }),
  bomb: Object.assign({}, P0, { w1y: 0.2, w1z: 0.22, w2z: 0.05, neck: 0.3, head: 0.4, tailFan: 0.24, noz: -0.35 }),
  buffetUp: Object.assign({}, P0, { w1y: 0.35, w1z: 1.05, w1x: -0.3, w2y: 0.0, w2z: 0.35, w3z: 0.2, fanK: 1.3, fp: 0.2, thF: -0.95, shF: 2.0, ftF: -1.05, clF: 0.1, thR: 0.8, shR: -1.85, ftR: 1.05, clR: 0.1, splay: 0.35, neck: -0.35, head: 0.2, jaw: 0.35, tailFan: 0.3, tailP: 0.5, noz: -0.9 }),
  buffetDown: Object.assign({}, P0, { w1y: -0.5, w1z: -0.42, w1x: 0.5, w2y: -0.2, w2z: -0.2, w3z: -0.1, fanK: 1.3, fp: -0.3, thF: -0.7, shF: 1.6, ftF: -0.9, clF: 0.1, thR: 0.7, shR: -1.6, ftR: 0.9, clR: 0.1, splay: 0.35, neck: 0.3, head: 0.6, jaw: 0.5, tailFan: 0.3, tailP: -0.1, noz: -0.9 }),
  crash: Object.assign({}, P0, { w1y: 0.25, w1z: -0.2, w2y: 0.35, w2z: -0.18, w3y: 0.5, w3z: -0.1, fanK: 0.8, fp: -0.1, thF: -0.4, shF: 2.3, ftF: -1.3, clF: 0.6, thR: 1.2, shR: -2.3, ftR: 1.2, clR: 0.6, splay: 0.7, neck: 0.75, head: -0.2, jaw: 0.3, tailFan: 0.22, tailP: -0.25, noz: -0.3 }),
  roar: Object.assign({}, P0, { w1y: -0.1, w1z: 0.55, w2z: 0.3, w3z: 0.25, fanK: 1.35, fp: 0.15, thF: 0.5, shF: -1.0, thR: 0.8, shR: -1.4, splay: 0.25, clF: -0.3, clR: -0.3, neck: -0.45, head: -0.1, jaw: 0.75, tailFan: 0.36, tailP: 0.5, noz: -1.25 }),
};
// a low run with the wings laid out flat (the wing-blade pass), and the sun stance: wings high, legs splayed, beak to the sky
YATA_POSES.pass = Object.assign({}, P0, { w1y: -0.05, w1z: 0.0, w2y: 0.02, w2z: -0.02, w3y: 0.05, fanK: 1.3, fp: 0.05, thF: 1.2, shF: -2.0, thR: 1.3, shR: -2.1, neck: 0.2, head: 0.3, tailFan: 0.3, tailP: 0.0, noz: 0.0 });
YATA_POSES.sun = Object.assign({}, P0, { w1y: -0.15, w1z: 0.85, w1x: -0.25, w2y: -0.05, w2z: 0.4, w3z: 0.3, fanK: 1.4, fp: 0.3, thF: 0.3, shF: -0.6, ftF: 0.2, clF: -0.6, thR: 0.5, shR: -0.8, ftR: 0.3, clR: -0.6, splay: 0.4, neck: -0.6, head: -0.3, jaw: 0.8, tailFan: 0.4, tailP: 0.6, noz: -1.35 });
const KEYS = Object.keys(P0);

const FLAME_V = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FLAME_F = /* glsl */`precision highp float; uniform float uTime, uPow, uHaze; varying vec2 vUv; varying vec3 vN; varying vec3 vW; ${NOISE_GLSL}
void main(){ float u = clamp(1.0 - vUv.y, 0.0, 1.0);        // 0 at the nozzle, 1 at the tip
  float fr = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
  float n = vnoise(vec2(vUv.x * 9.0, u * 4.0 - uTime * 11.0)) * 0.6 + vnoise(vec2(vUv.x * 21.0, u * 9.0 - uTime * 17.0)) * 0.4;
  float body = pow(1.0 - u, 1.6) * smoothstep(0.0, 0.05, u);
  float dia = 0.75 + 0.25 * sin(u * 34.0 - uTime * 6.0);       // shock diamonds
  vec3 hot = mix(vec3(0.35, 0.8, 3.2), vec3(3.2, 2.7, 2.4), pow(1.0 - u, 3.0)) * dia;
  vec3 haze = vec3(1.0, 0.72, 0.5) * 0.16;
  vec3 c = mix(hot * body * (0.55 + 0.7 * n) * pow(fr, 1.3), haze * (0.3 + n) * (1.0 - u) * smoothstep(0.0, 0.1, u) * pow(fr, 0.6), uHaze);
  gl_FragColor = vec4(c * uPow, 1.0); }`;

export class YataModel {
  constructor() {
    const B = this.B = new Bones(), t0 = performance.now();
    B.add('body', null);
    B.add('neck', 'body', [0, 0.28, 1.6]); B.add('head', 'neck', [0, 0, 0.8]); B.add('jaw', 'head', [0, -0.035, 0.24]);
    for (let t = 0; t < 5; t++) B.add('tail' + t, 'body', [(t - 2) * 0.2, 0.1, -2.05]);
    B.add('halo', 'body', HALO);
    B.add('nozL', 'body', [0.62, 0.22, -1.9]); B.add('nozR', 'body', [-0.62, 0.22, -1.9]);
    this.feathers = { L: [], R: [] };
    for (const sd of ['L', 'R']) {
      const m = sd === 'L' ? 1 : -1;
      B.add('w1' + sd, 'body', [m * 0.72, 0.38, 0.45]); B.add('w2' + sd, 'w1' + sd, [m * YW1, 0, 0]); B.add('w3' + sd, 'w2' + sd, [m * YW2, 0, 0]);
      for (const F of FEATHERS) for (let j = 0; j < F.x.length; j++) {
        const n = 'f' + sd + F.seg + '_' + j; B.add(n, 'w' + F.seg + sd, [m * F.x[j], -0.03 - j * 0.004, -0.2]);
        this.feathers[sd].push({ b: B.b(n), fan: F.fan[j], L: F.L[j], m, k: this.feathers[sd].length });
      }
    }
    for (const L of ['A', 'B', 'C']) { B.add('th' + L, 'body', HIPS[L]); B.add('sh' + L, 'th' + L, [0, -YTH, 0]); B.add('ft' + L, 'sh' + L, [0, -YSH, 0]); B.add('cl' + L, 'ft' + L, [0, -0.12, 0.14]); }
    this.geo = build(B);
    this.set = makeMechSet({ palette: PAL, glow: GLOW, detail: 1.0, shadowFade: 0.11 });
    this.mesh = mechMesh(this.geo, this.set, B.list);
    this.root = new THREE.Group(); this.root.rotation.order = 'YXZ';
    this.root.add(B.root, this.mesh);
    // thruster flames + exhaust shimmer
    this.flames = [];
    const fg = new THREE.CylinderGeometry(0.2, 0.03, 1, 12, 6, true); fg.rotateX(Math.PI / 2); fg.translate(0, 0, -0.5);   // base at the origin, tip at -Z
    const hg = new THREE.CylinderGeometry(0.26, 0.6, 1, 10, 4, true); hg.rotateX(Math.PI / 2); hg.translate(0, 0, -0.5);
    this.fgeo = [fg, hg];
    for (const n of ['nozL', 'nozR']) {
      const u = { uTime: GU.uTime, uPow: { value: 1 }, uHaze: { value: 0 } }, u2 = { uTime: GU.uTime, uPow: { value: 1 }, uHaze: { value: 1 } };
      const mk = (g, uu) => { const f = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: uu, vertexShader: FLAME_V, fragmentShader: FLAME_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); f.frustumCulled = false; f.position.z = -0.5; f.renderOrder = 13; B.b(n).add(f); return f; };
      this.flames.push({ core: mk(fg, u), haze: mk(hg, u2), u, u2 });
    }
    // soft blob under the machine (the projected shadow fades with height)
    this.blobU = { uA: { value: 0.5 } };
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.ShaderMaterial({ uniforms: this.blobU, transparent: true, depthWrite: false, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'precision highp float; uniform float uA; varying vec2 vP; void main(){ float d = length(vP); gl_FragColor = vec4(0.0, 0.0, 0.03, uA * smoothstep(1.0, 0.25, d)); }' }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.layers.set(1); this.blob.renderOrder = 2;
    this.cur = Object.assign({}, YATA_POSES.fold); this.tgt = YATA_POSES.fold; this.rate = 5; this.poseName = 'fold';
    this.flapPh = 0; this.flapAmp = 0; this.flapAmpT = 0; this.flapHz = 1.1;
    this.lookYaw = 0; this.lookPitch = 0; this.lookYawT = 0; this.lookPitchT = 0;
    this.throttle = 0; this.throttleT = 0;
    this.em = { eye: 1, weapon: 0, thrust: 0, core: 0.4 };       // targets for the four glow channels
    this.featherGlow = null;                                       // optional per-frame override of the weapon channel
    this.limp = 0; this.t = Math.random() * 10; this.haloSpin = 0.35; this.haloA = 0;
    this.update(0);
    console.log(`[yata] verts=${this.geo.attributes.position.count} bones=${B.list.length} build=${(performance.now() - t0) | 0}ms`);
  }
  pose(name, rate) { const p = YATA_POSES[name]; if (!p) return; this.tgt = p; this.poseName = name; if (rate) this.rate = rate; }
  snap(name) { Object.assign(this.cur, YATA_POSES[name]); this.tgt = YATA_POSES[name]; this.poseName = name; }
  flap(amp, hz) { this.flapAmpT = amp; if (hz) this.flapHz = hz; }
  look(yaw, pitch) { this.lookYawT = Math.max(-1.1, Math.min(1.1, yaw)); this.lookPitchT = Math.max(-0.7, Math.min(0.9, pitch)); }
  update(dt) {
    const c = this.cur, T = this.tgt, B = this.B, k = Math.min(1, dt * this.rate);
    this.t += dt;
    for (const key of KEYS) c[key] += (T[key] - c[key]) * k;
    this.flapAmp += (this.flapAmpT - this.flapAmp) * Math.min(1, dt * 5);
    this.flapPh += dt * this.flapHz * Math.PI * 2;
    this.lookYaw += (this.lookYawT - this.lookYaw) * Math.min(1, dt * 5); this.lookPitch += (this.lookPitchT - this.lookPitch) * Math.min(1, dt * 5);
    this.throttle += (this.throttleT - this.throttle) * Math.min(1, dt * 6);
    const s1 = Math.sin(this.flapPh), s2 = Math.sin(this.flapPh - 0.9), c1 = Math.cos(this.flapPh), A = this.flapAmp;
    const tw = this.limp > 0 ? Math.sin(this.t * 23) * 0.02 * this.limp : 0;
    for (const sd of ['L', 'R']) {
      const m = sd === 'L' ? 1 : -1;
      B.b('w1' + sd).rotation.set(c.w1x + c1 * A * 0.3, m * c.w1y, m * (c.w1z + s1 * A + tw), 'YZX');
      B.b('w2' + sd).rotation.set(0, m * c.w2y, m * (c.w2z + s2 * A * 0.75), 'YZX');
      B.b('w3' + sd).rotation.set(0, m * c.w3y, m * (c.w3z + s2 * A * 0.5), 'YZX');
      for (const f of this.feathers[sd]) {
        const fl = Math.sin(this.t * 2.3 + f.k * 0.7) * 0.012 + s2 * A * 0.1;
        f.b.rotation.set(c.fp + fl, m * (f.fan * c.fanK + c.fan), 0, 'YXZ');
      }
    }
    for (const L of ['A', 'B', 'C']) {
      const fr = L !== 'C', m = L === 'A' ? 1 : L === 'B' ? -1 : 0;
      B.b('th' + L).rotation.set(fr ? c.thF : c.thR, 0, m * c.splay);
      B.b('sh' + L).rotation.x = fr ? c.shF : c.shR; B.b('ft' + L).rotation.x = fr ? c.ftF : c.ftR; B.b('cl' + L).rotation.x = fr ? c.clF : c.clR;
    }
    B.b('neck').rotation.set(-0.35 + c.neck + this.lookPitch * 0.45, this.lookYaw * 0.5, 0, 'YXZ');
    B.b('head').rotation.set(0.35 + c.head + this.lookPitch * 0.55, this.lookYaw * 0.5, 0, 'YXZ');
    B.b('jaw').rotation.x = c.jaw;
    for (let t = 0; t < 5; t++) B.b('tail' + t).rotation.set(c.tailP + Math.sin(this.t * 1.7 + t) * 0.015, (t - 2) * c.tailFan, 0, 'YXZ');
    B.b('nozL').rotation.x = c.noz; B.b('nozR').rotation.x = c.noz;
    this.haloA += dt * this.haloSpin; B.b('halo').rotation.z = this.haloA;
    // glow levels and flames
    const E = this.set.uniforms.uEmis.value, e = this.em, ke = Math.min(1, dt * 8 + (dt > 0 ? 0 : 1));
    E.x += (e.eye - E.x) * ke; E.y += (e.weapon - E.y) * ke; E.z += ((0.25 + this.throttle * 1.3) * (e.thrust > 0 ? 1 : 0) - E.z) * ke; E.w += (e.core - E.w) * ke;
    for (const f of this.flames) {
      const th = this.throttle * (e.thrust > 0 ? 1 : 0), fl = 0.9 + 0.1 * Math.sin(this.t * 47);
      f.core.visible = f.haze.visible = th > 0.02;
      f.core.scale.set(1, 1, (0.5 + th * 1.9) * fl); f.haze.scale.set(1, 1, 1.4 + th * 2.6);
      f.u.uPow.value = 0.5 + th * 1.2; f.u2.uPow.value = 0.6 + th * 0.8;
    }
  }
  // ---- world-space points the fight needs
  talon(out) { const a = this.B.b('clA'), b = this.B.b('clB'); a.getWorldPosition(out); return out.add(_t.setFromMatrixPosition(b.matrixWorld)).multiplyScalar(0.5); }
  mouth(out) { return out.set(0, -0.1, 0.75).applyMatrix4(this.B.b('head').matrixWorld); }
  eye(out) { return out.set(0, 0.1, 0.45).applyMatrix4(this.B.b('head').matrixWorld); }
  halo(out) { return out.setFromMatrixPosition(this.B.b('halo').matrixWorld); }
  wingTip(sd, out) { return out.set((sd === 'L' ? 1 : -1) * (YW3 + 0.1), 0, 0).applyMatrix4(this.B.b('w3' + sd).matrixWorld); }
  featherTip(sd, n, out) { const f = this.feathers[sd][n % this.feathers[sd].length]; return out.set(0, 0, -f.L * 0.9).applyMatrix4(f.b.matrixWorld); }
  part(name, out) { return out.setFromMatrixPosition(this.B.b(name).matrixWorld); }
  dispose() { this.geo.dispose(); this.mesh.skeleton.dispose(); this.set.main.dispose(); if (this.set.shadow) this.set.shadow.dispose(); for (const g of this.fgeo) g.dispose(); for (const f of this.flames) { f.core.material.dispose(); f.haze.material.dispose(); } this.blob.geometry.dispose(); this.blob.material.dispose(); }
}
const _t = new THREE.Vector3();
