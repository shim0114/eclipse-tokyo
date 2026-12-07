// Assault platform "Tsuchigumo" (earth spider): the walker's hard-surface model. One skinned mesh of rigid pieces, each
// modelled around its own pivot: hull, turret, abdomen, four armour shells that the fight blows off (flanks, deck, brow),
// and six legs of three links (coxa, femur, tibia with its claw).
//   hull frame: +Z = nose, +Y = up.   leg pieces: +Y runs towards the next joint, X is the hinge axis.
import { Kit, Bones } from './mech_geo.js';
import { S, EM, makeMechSet, mechMesh } from './mech_mat.js';

const GLOW = [1.0, 0.25, 0.2];
const PAL = {
  ARMOR: { c: [0.6, 0.61, 0.65], r: 0.4, cls: 'PAINT', p1: 0.55, p2: 0.6 },
  ARMOR2: { c: [0.115, 0.12, 0.17], r: 0.42, cls: 'PAINT', p1: 0.55, p2: 0.6 },
  ARMOR3: { c: [0.46, 0.06, 0.055], r: 0.4, cls: 'PAINT', p1: 0.55, p2: 0.6 },
  STEEL: { c: [0.6, 0.61, 0.63], r: 0.3, m: 1, cls: 'METAL', p1: 0.3 },
  GUN: { c: [0.22, 0.22, 0.25], r: 0.45, m: 0.85, cls: 'METAL', p1: 0.3 },
  FRAME: { c: [0.12, 0.12, 0.14], r: 0.55, m: 0.6, cls: 'METAL' },
  RUBBER: { c: [0.03, 0.03, 0.035], r: 0.8, cls: 'RUBBER', p1: 0.05 },
  LENS: { c: [0.015, 0.015, 0.02], r: 0.05, cls: 'LENS', e: [3.6, 0.5, 0.4] },
  GLOW: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: [3.2, 0.5, 0.4] },
  CORE: { c: [0.05, 0.02, 0.04], r: 0.3, cls: 'CORE', e: [3.4, 1.1, 2.7] },
  HOT: { c: [0.5, 0.48, 0.46], r: 0.36, m: 1, cls: 'HOT', e: [1.3, 0.38, 0.1] },
  HAZARD: { c: [0.85, 0.6, 0.06], r: 0.5, cls: 'HAZARD', p1: 0.16, p2: 0.6 },
  VENT: { c: [0.07, 0.07, 0.08], r: 0.5, m: 1, cls: 'VENT', p1: 0.06 },
  GOLD: { c: [0.86, 0.62, 0.28], r: 0.3, m: 1, cls: 'METAL' },
};
export const TANK_L0 = 1.0, TANK_L1 = 2.7, TANK_L2 = 3.5, TANK_LEGS = 6;

function build(B) {
  const k = new Kit(404), PI = Math.PI, L0 = TANK_L0, L1 = TANK_L1, L2 = TANK_L2;
  // ================================================== hull
  k.bone(B.i('hull'));
  // faceted carapace: convex hull of four cross-sections
  const sec = (z, hw, y0, y1, c) => [[-hw + c, y0, z], [hw - c, y0, z], [hw, y0 + c, z], [hw, y1 - c * 1.6, z], [hw - c * 1.6, y1, z], [-hw + c * 1.6, y1, z], [-hw, y1 - c * 1.6, z], [-hw, y0 + c, z]];
  k.slot(S.ARMOR2).hull([...sec(-2.25, 0.85, -0.2, 0.3, 0.16), ...sec(-1.3, 1.5, -0.5, 0.5, 0.26), ...sec(0.7, 1.55, -0.52, 0.52, 0.26), ...sec(1.75, 1.0, -0.42, 0.3, 0.18)]);
  // what the armour shells cover: frame ribs and the conduits of the reactor loop (they glow hotter as the fight goes on)
  k.both(() => {
    for (let i = 0; i < 5; i++) k.slot(S.FRAME).box([1.3, 0.3, -1.15 + i * 0.5], [0.05, 0.22, 0.04], { ch: 0.012, rot: [0, 0, PI / 4] });
    k.slot(S.GLOW, EM.CORE).box([1.345, 0.345, -0.2], [0.012, 0.03, 1.0], { rot: [0, 0, PI / 4] });
    k.slot(S.GLOW, EM.CORE).box([1.22, 0.47, -0.2], [0.012, 0.022, 1.0], { rot: [0, 0, PI / 4] });
    k.slot(S.RUBBER).tube([[1.2, 0.5, -1.2], [1.34, 0.36, -0.6], [1.26, 0.44, 0.1], [1.36, 0.34, 0.8]], 0.035, { seg: 6, smooth: 3 });
    k.slot(S.GLOW, EM.CORE).box([0.5, 0.532, -0.35], [0.02, 0.006, 1.1]);
    k.slot(S.STEEL).cyl([0.75, 0.53, -1.2], [0.75, 0.53, 0.5], 0.04, 0.04, { seg: 6 });
  });
  for (let i = 0; i < 4; i++) k.slot(S.FRAME).box([0, 0.535, -1.2 + i * 0.55], [0.95, 0.02, 0.05], { ch: 0.008 });
  k.slot(S.VENT).box([0, 0.527, 0.95], [0.5, 0.004, 0.2]);
  // armour shells, each on its own bone: deck, brow (glacis), flanks
  k.bone(B.i('plT'));
  k.slot(S.ARMOR).box([0, 0.585, -0.35], [1.04, 0.075, 1.32], { ch: 0.05, top: [0.94, 0.96] });
  k.slot(S.ARMOR3).box([0, 0.668, -0.35], [0.16, 0.012, 1.25], { ch: 0.006 });
  k.slot(S.ARMOR).decal('crest', [0.5, 0.662, -0.95], [0, 1, 0], [0, 0, -1], 0.56);
  k.slot(S.ARMOR).decal('nostep', [-0.6, 0.662, -1.2], [0, 1, 0], [0, 0, -1], 0.4);
  k.slot(S.ARMOR).decal('teisei', [-0.55, 0.662, 0.2], [0, 1, 0], [1, 0, 0], 0.7);
  k.bone(B.i('plN'));
  k.slot(S.ARMOR).box([0, 0.49, 1.25], [0.8, 0.07, 0.47], { ch: 0.04, rot: [0.2, 0, 0], top: [0.9, 0.9] });
  k.slot(S.ARMOR).decal('tsuchigumo', [0, 0.542, 1.36], [0, 0.98, 0.199], [0, 0.199, -0.98], 0.8);
  k.both(() => k.slot(S.ARMOR3).box([0.62, 0.53, 1.3], [0.07, 0.075, 0.4], { ch: 0.02, rot: [0.2, 0, 0] }));
  k.bone(B.i('plL'));
  k.both(() => {
    k.slot(S.ARMOR).box([1.35, 0.35, -0.3], [0.06, 0.28, 1.25], { ch: 0.03, rot: [0, 0, PI / 4] });   // flank shell on the upper slope
    k.slot(S.ARMOR).decal('n04', [1.395, 0.395, -0.62], [0.707, 0.707, 0], [-0.707, 0.707, 0], 0.56);
    k.slot(S.ARMOR).decal('caution', [1.395, 0.395, 0.36], [0.707, 0.707, 0], [-0.707, 0.707, 0], 0.5);
    k.slot(S.ARMOR).box([1.5, -0.12, -0.3], [0.05, 0.2, 1.2], { ch: 0.02 });                           // skirt
    k.slot(S.HAZARD).box([1.555, -0.08, -0.3], [0.012, 0.06, 1.2], { ch: 0.006 });
    k.slot(S.ARMOR).decal('crestRed', [1.552, -0.14, 0.55], [1, 0, 0], [0, 1, 0], 0.3);
  }, (b) => (b === B.i('plL') ? B.i('plR') : b));
  k.bone(B.i('hull'));
  // nose block with the sensor cluster
  k.slot(S.ARMOR2).box([0, -0.06, 1.95], [0.86, 0.36, 0.42], { ch: 0.12, top: [0.82, 0.9] });
  k.slot(S.ARMOR3).box([0, 0.31, 1.98], [0.62, 0.035, 0.36], { ch: 0.02 });
  k.at([0, 0, 2.3], [PI / 2, 0, 0], () => {
    k.slot(S.GUN).lathe([[0.5, -0.06], [0.5, 0.07], [0.44, 0.13], [0.36, 0.13], [0.36, 0.1]], { seg: 20 });
    k.slot(S.STEEL).ring([0, 0.13, 0], 0.4, 0.035, { seg: 20, sides: 6 });
    k.slot(S.LENS, EM.SENSOR).lathe([[0.36, 0.1], [0, 0.1]], { seg: 20 });
  });
  k.both(() => {
    for (const [x, y, z, r] of [[0.56, 0.16, 2.33, 0.1], [0.76, 0.05, 2.25, 0.085]]) k.at([x, y, z], [PI / 2, 0, -0.25], () => {
      k.slot(S.GUN).cyl([0, -0.06, 0], [0, 0.06, 0], r + 0.035, r + 0.02, { seg: 10, ch: 0.012 });
      k.slot(S.LENS, EM.SENSOR).lathe([[r, 0.062], [0, 0.062]], { seg: 10 });
    });
    // a spider's row of lesser eyes along the brow
    for (const [x, y, z, r] of [[0.3, 0.3, 2.3, 0.06], [0.48, 0.33, 2.24, 0.05], [0.66, 0.3, 2.15, 0.04]]) k.at([x, y, z], [PI / 2 - 0.3, 0, -0.2], () => {
      k.slot(S.GUN).cyl([0, -0.05, 0], [0, 0.04, 0], r + 0.025, r + 0.015, { seg: 8, ch: 0.008 });
      k.slot(S.LENS, EM.SENSOR).lathe([[r, 0.042], [0, 0.042]], { seg: 8 });
    });
    // mandibles: hooked steel claws under the nose
    k.at([0.55, -0.36, 2.2], [2.15, 0, -0.15], () => {
      k.slot(S.GUN).cyl([0, -0.1, 0], [0, 0.14, 0], 0.16, 0.13, { seg: 10, ch: 0.02 });
      k.slot(S.ARMOR).prism([[-0.13, 0], [0.13, 0], [0.09, 0.55], [0.0, 0.95], [-0.06, 0.5]], 0.16, { ch: 0.03, rot: [-PI / 2, 0, 0], pos: [0, 0.1, 0.02] });
      k.slot(S.STEEL).prism([[-0.04, 0.5], [0.07, 0.56], [0.0, 1.0]], 0.07, { ch: 0.015, rot: [-PI / 2, 0, 0], pos: [0, 0.1, 0.02] });
    });
    // ear masts: sensor blades with lit tips
    k.at([0.75, 0.5, -0.62], [-0.5, 0, -0.22], () => {
      k.slot(S.GUN).box([0, 0.12, 0], [0.13, 0.14, 0.3], { ch: 0.04 });
      k.slot(S.ARMOR).box([0, 1.1, 0], [0.075, 0.9, 0.24], { ch: 0.03, top: [0.75, 0.55] });
      k.slot(S.ARMOR).decal('script', [0.078, 1.0, 0], [1, 0, 0], [0, 1, 0], 0.4);
      k.slot(S.GLOW, EM.SENSOR).box([0, 2.05, 0], [0.06, 0.1, 0.13], { ch: 0.02 });
      k.slot(S.STEEL).cyl([0, 2.1, -0.08], [0, 2.9, -0.2], 0.012, 0.006, { seg: 5 });
    });
    // missile pods: armoured boxes, six cells open to the sky
    k.at([1.35, 0.52, -0.95], [0, 0, -0.2], () => {
      k.slot(S.ARMOR2).box([0, 0, 0], [0.42, 0.25, 0.66], { ch: 0.05 });
      k.slot(S.ARMOR3).box([0, 0.255, 0], [0.4, 0.012, 0.5], { ch: 0.006 });
      for (let i = 0; i < 6; i++) { const cx = (i % 2 ? 0.19 : -0.19), cz = (Math.floor(i / 2) - 1) * 0.31; k.slot(S.GUN).lathe([[0.115, 0.262], [0.13, 0.275], [0.13, 0.29], [0.105, 0.29], [0.105, 0.2]], { seg: 10, pos: [cx, 0, cz] }); k.slot(S.FRAME).lathe([[0.105, 0.2], [0, 0.2]], { seg: 10, pos: [cx, 0, cz] }); }
      k.slot(S.ARMOR2).decal('danger', [0.425, 0.0, 0.1], [1, 0, 0], [0, 1, 0], 0.6);
    });
    // leg sockets
    for (const z of [1.45, 0.1, -1.25]) {
      k.slot(S.GUN).box([1.42, -0.1, z], [0.3, 0.3, 0.42], { ch: 0.1 });
      k.slot(S.RUBBER).tube([[1.2, 0.25, z - 0.3], [1.5, 0.32, z - 0.2], [1.62, 0.12, z - 0.1]], 0.05, { seg: 6, smooth: 3 });
    }
  });
  // belly: frame ribs, reactor core in its cradle
  k.slot(S.GUN).lathe([[0.64, -0.6], [0.72, -0.66], [0.9, -0.58], [0.86, -0.5]], { seg: 18, pos: [0, 0, 0.1] });
  k.slot(S.CORE, EM.CORE).ball([0, -0.6, 0.1], 0.6, { seg: 16, rings: 7, scale: [1, 0.72, 1] });
  for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 6; k.slot(S.STEEL).box([Math.cos(a) * 0.62, -0.8, 0.1 + Math.sin(a) * 0.62], [0.05, 0.2, 0.09], { ch: 0.02, rot: [0, -a, 0.5] }); }
  k.both(() => { for (const z of [1.1, -1.1]) k.slot(S.FRAME).box([0.6, -0.56, z], [0.5, 0.06, 0.12], { ch: 0.03 }); });
  // turret ring
  k.slot(S.GUN).lathe([[0.95, 0.5], [0.95, 0.66], [0.86, 0.72], [0.7, 0.72]], { seg: 20, pos: [0, 0, 0.2] });
  // ================================================== turret (pivot at hull (0, 0.95, 0.2))
  k.bone(B.i('turret'));
  k.slot(S.GUN).lathe([[0.8, -0.26], [0.84, -0.2], [0.84, -0.08], [0.7, -0.02]], { seg: 20 });
  k.slot(S.ARMOR).hull([[-0.62, -0.06, -0.75], [0.62, -0.06, -0.75], [0.72, -0.06, 0.2], [0.5, -0.06, 0.82], [-0.5, -0.06, 0.82], [-0.72, -0.06, 0.2],
    [-0.48, 0.42, -0.62], [0.48, 0.42, -0.62], [0.52, 0.42, 0.1], [0.34, 0.36, 0.7], [-0.34, 0.36, 0.7], [-0.52, 0.42, 0.1]]);
  k.slot(S.ARMOR2).box([0, 0.14, 0.86], [0.56, 0.17, 0.14], { ch: 0.05 });   // mantlet
  k.slot(S.ARMOR).decal('n04', [0, 0.424, -0.25], [0, 1, 0], [0, 0, -1], 0.5);
  k.at([0, 0.42, 0.3], null, () => {   // commander's sight
    k.slot(S.GUN).box([0.3, 0.1, 0], [0.11, 0.1, 0.14], { ch: 0.03 });
    k.at([0.3, 0.1, 0.142], [PI / 2, 0, 0], () => k.slot(S.LENS, EM.SENSOR).lathe([[0.07, 0.0], [0, 0.0]], { seg: 10 }));
    k.slot(S.GUN).lathe([[0.24, 0.0], [0.24, 0.03], [0.2, 0.05], [0, 0.05]], { seg: 14, pos: [-0.2, 0, -0.25] });
  });
  k.both(() => {
    // rotary cannon: breech, shrouded barrel, heat-stained muzzle brake
    k.at([0.33, 0.14, 0.9], [PI / 2, 0, 0], () => {
      k.slot(S.GUN).cyl([0, -0.2, 0], [0, 0.25, 0], 0.17, 0.15, { seg: 12, ch: 0.02 });
      k.slot(S.FRAME).cyl([0, 0.2, 0], [0, 1.32, 0], 0.085, 0.075, { seg: 10 });
      k.slot(S.GUN).lathe([[0.13, 0.28], [0.14, 0.3], [0.14, 0.86], [0.12, 0.9]], { seg: 12 });
      for (let i = 0; i < 4; i++) k.slot(S.VENT).box([Math.cos(i * PI / 2 + PI / 4) * 0.141, 0.58, Math.sin(i * PI / 2 + PI / 4) * 0.141], [0.004, 0.22, 0.05], { rot: [0, -(i * PI / 2 + PI / 4), 0] });
      k.slot(S.HOT, EM.WEAPON).lathe([[0.075, 1.1], [0.125, 1.12], [0.125, 1.36], [0.085, 1.38], [0.085, 1.3]], { seg: 12 });
      k.slot(S.FRAME).lathe([[0.085, 1.3], [0, 1.3]], { seg: 12 });
      k.piston([0, 0.0, 0.2], [0, 0.7, 0.19], 0.035);
    });
    k.slot(S.GUN).box([0.74, 0.12, -0.25], [0.07, 0.14, 0.3], { ch: 0.03 });   // ammunition bins
    k.slot(S.ARMOR).decal('serial', [0.812, 0.12, -0.25], [1, 0, 0], [0, 1, 0], 0.4);
    for (let i = 0; i < 3; i++) k.slot(S.FRAME).cyl([0.6, 0.3, -0.6 + i * 0.13], [0.86, 0.5, -0.6 + i * 0.13], 0.05, 0.05, { seg: 8, ch: 0.008 });   // smoke dischargers
  });
  k.slot(S.STEEL).cyl([-0.3, 0.42, -0.5], [-0.34, 1.7, -0.62], 0.014, 0.006, { seg: 5 });
  // ================================================== abdomen (pivot at hull (0, 0.15, -1.9); runs back along -Z)
  k.bone(B.i('abdomen'));
  k.push(); k.scl(1, 1, 0.78);
  const asec = (z, hw, y0, y1, c) => [[-hw + c, y0, z], [hw - c, y0, z], [hw, y0 + c, z], [hw, y1 - c * 1.4, z], [hw - c * 1.4, y1, z], [-hw + c * 1.4, y1, z], [-hw, y1 - c * 1.4, z], [-hw, y0 + c, z]];
  k.slot(S.ARMOR2).hull([...asec(0.25, 0.8, -0.35, 0.55, 0.2), ...asec(-0.9, 1.4, -0.6, 1.15, 0.36), ...asec(-2.1, 1.25, -0.5, 1.0, 0.34), ...asec(-2.95, 0.6, -0.2, 0.5, 0.18)]);
  // dorsal shells: three overlapping vermilion plates with the crescent on the middle one
  for (let i = 0; i < 3; i++) k.slot(i === 1 ? S.ARMOR3 : S.ARMOR).box([0, 1.12 - i * 0.07 - (i === 0 ? 0.25 : 0), -0.45 - i * 0.85], [0.75 - i * 0.08 - (i === 0 ? 0.2 : 0), 0.06, 0.48], { ch: 0.04, rot: [i === 0 ? 0.42 : -0.06 - i * 0.07, 0, 0], top: [0.9, 0.95] });
  k.slot(S.ARMOR3).decal('crest', [0, 1.107, -1.3], [0, 0.99, -0.13], [0, 0.13, 0.99], 0.8);
  k.slot(S.ARMOR).decal('n04', [0, 1.0, -2.14], [0, 0.98, -0.2], [0, 0.2, 0.98], 0.5);
  k.both(() => {
    // flank louvres and the glowing seam of the reactor loop
    k.slot(S.VENT).box([1.405, 0.25, -1.3], [0.004, 0.3, 0.55]);
    k.slot(S.GLOW, EM.CORE).box([1.2, 0.86, -1.35], [0.012, 0.02, 0.8], { rot: [0, 0, 0.75] });
    k.slot(S.ARMOR).decal('danger', [1.408, -0.2, -1.3], [1, 0, 0], [0, 1, 0], 0.6);
    k.slot(S.HAZARD).box([1.36, -0.42, -1.3], [0.03, 0.05, 0.8], { ch: 0.012 });
    // heat exchanger stacks
    k.at([0.55, 0.95, -2.2], [-0.75, 0, 0.12], () => {
      k.slot(S.GUN).cyl([0, -0.1, 0], [0, 0.14, 0], 0.2, 0.18, { seg: 10, ch: 0.02 });
      k.slot(S.HOT, EM.THRUST).cyl([0, 0.14, 0], [0, 0.7, 0], 0.15, 0.18, { seg: 12, caps: [false, false] });
      k.slot(S.FRAME).lathe([[0.18, 0.7], [0.14, 0.7], [0.14, 0.2], [0, 0.2]], { seg: 12 });
    });
    k.slot(S.RUBBER).tube([[0.5, 0.3, 0.3], [0.9, 0.5, 0.0], [1.0, 0.75, -0.5]], 0.05, { seg: 6, smooth: 3 });
  });
  // spinneret: the mine and missile dispenser at the tail
  k.at([0, 0.1, -3.0], [-PI / 2 - 0.15, 0, 0], () => {
    k.slot(S.GUN).lathe([[0.36, -0.1], [0.4, 0.0], [0.34, 0.25], [0.24, 0.3]], { seg: 12 });
    k.slot(S.HOT, EM.WEAPON).lathe([[0.24, 0.3], [0.26, 0.32], [0.2, 0.52], [0.16, 0.52]], { seg: 12 });
    k.slot(S.FRAME).lathe([[0.16, 0.52], [0.16, 0.36], [0, 0.36]], { seg: 12 });
  });
  // belly lamp of the abdomen: second core
  k.slot(S.CORE, EM.CORE).ball([0, -0.52, -1.3], 0.5, { seg: 14, rings: 6, scale: [1.3, 0.5, 1.6] });
  for (let i = 0; i < 4; i++) k.slot(S.STEEL).box([0, -0.72, -0.7 - i * 0.4], [0.62 - Math.abs(i - 1.5) * 0.12, 0.025, 0.03], { ch: 0.01 });
  k.pop();
  // ================================================== legs
  for (let i = 0; i < TANK_LEGS; i++) {
    // ---- coxa: a short armoured link out of the hull socket; pivot at the middle, +Y end carries the femur joint
    k.bone(B.i('cx' + i));
    k.slot(S.STEEL).ball([0, -L0 / 2, 0], 0.4, { seg: 12, rings: 6 });
    k.slot(S.GUN).box([0, 0, 0], [0.24, L0 / 2 - 0.05, 0.26], { ch: 0.07 });
    k.slot(S.ARMOR).box([0, 0.02, -0.2], [0.3, L0 / 2 - 0.12, 0.12], { ch: 0.05, top: [0.85, 0.9] });
    k.slot(S.ARMOR).decal('crestRed', [0, 0.02, -0.322], [0, 0, -1], [0, 1, 0], 0.34);
    k.slot(S.HAZARD).box([0, L0 / 2 - 0.1, 0], [0.26, 0.045, 0.28], { ch: 0.015 });
    k.slot(S.RUBBER).tube([[0.2, -0.4, 0.18], [0.3, 0, 0.26], [0.2, 0.4, 0.2]], 0.04, { seg: 6, smooth: 3 });
    // ---- upper: pivot at the middle; -Y end in the hull socket, +Y end at the knee. +Z is the underside.
    k.bone(B.i('up' + i));
    k.slot(S.STEEL).ball([0, -L1 / 2, 0], 0.44, { seg: 14, rings: 7 });
    k.slot(S.GUN).lathe([[0.3, -L1 / 2 + 0.32], [0.34, -L1 / 2 + 0.4], [0.34, -L1 / 2 + 0.56], [0.24, -L1 / 2 + 0.62]], { seg: 12 });
    k.slot(S.GUN).box([0, 0, 0], [0.19, L1 / 2 - 0.1, 0.21], { ch: 0.06 });
    k.slot(S.ARMOR).box([0, 0.28, -0.07], [0.25, 0.74, 0.22], { ch: 0.07, top: [0.9, 0.9] });
    k.slot(S.ARMOR).decal('arrow', [0.252, 0.52, -0.07], [1, 0, 0], [0, 1, 0], 0.2);
    k.slot(S.ARMOR).decal('script', [0.252, 0.1, -0.07], [1, 0, 0], [0, 1, 0], 0.36);
    k.slot(S.ARMOR).decal('n04', [-0.252, 0.3, -0.07], [-1, 0, 0], [0, 1, 0], 0.34);
    k.slot(S.HAZARD).box([0, 1.08, 0], [0.2, 0.06, 0.22], { ch: 0.02 });
    k.piston([0, -0.95, 0.27], [0, 0.95, 0.25], 0.06);
    k.slot(S.RUBBER).tube([[0.2, -1.0, 0.1], [0.24, -0.4, 0.16], [0.2, 0.4, 0.2], [0.14, 1.1, 0.16]], 0.035, { seg: 6, smooth: 3 });
    k.slot(S.GUN).box([0, L1 / 2 - 0.06, 0], [0.26, 0.2, 0.26], { ch: 0.07 });   // knee yoke
    // ---- lower: +Y end at the knee, -Y end is the claw. +Z faces away from the hull.
    k.bone(B.i('lo' + i));
    k.slot(S.STEEL).cyl([-0.4, L2 / 2, 0], [0.4, L2 / 2, 0], 0.33, 0.33, { seg: 16, ch: 0.04 });
    k.slot(S.HAZARD).cyl([-0.3, L2 / 2, 0], [0.3, L2 / 2, 0], 0.345, 0.345, { seg: 16, caps: [false, false] });
    // the knee's servo core: lit when the leg is stuck and open to the blade
    k.both(() => k.at([0.405, L2 / 2, 0], [0, 0, -PI / 2], () => k.slot(S.LENS, EM.WEAPON).lathe([[0.2, 0.001], [0, 0.001]], { seg: 12 })));
    k.slot(S.GUN).box([0, 0.18, -0.02], [0.17, 1.42, 0.2], { ch: 0.05, top: [1.25, 1.0] });
    k.slot(S.ARMOR).box([0, 0.5, 0.17], [0.2, 0.95, 0.09], { ch: 0.04, top: [1.2, 1] });
    k.slot(S.ARMOR).decal('danger', [0, 0.95, 0.263], [0, 0, 1], [0, 1, 0], 0.3);
    k.slot(S.ARMOR3).box([0, -0.2, 0.172], [0.16, 0.05, 0.08], { ch: 0.02 });
    k.piston([0, 1.25, -0.27], [0, -0.5, -0.2], 0.05);
    k.slot(S.STEEL).ball([0, -1.22, 0], 0.2, { seg: 10, rings: 6 });
    // claw: a long honed spike and three splayed talons
    k.slot(S.GUN).lathe([[0, -1.79], [0.05, -1.76], [0.2, -1.36], [0.24, -1.2], [0.16, -1.1], [0, -1.1]], { seg: 10 });
    k.slot(S.STEEL).lathe([[0, -1.8], [0.03, -1.77], [0.11, -1.5], [0.12, -1.4]], { seg: 8 });
    for (let j = 0; j < 3; j++) { const a = (j - 1) * 1.9 + PI / 2; k.at([Math.cos(a) * 0.14, -1.3, Math.sin(a) * 0.14], [0, -a, 0], () => k.slot(S.ARMOR).prism([[0, -0.05], [0.12, -0.08], [0.48, 0.44], [0.3, 0.34], [0, 0.12]], 0.1, { ch: 0.02, rot: [PI / 2, 0, 0] })); }
  }
  return k.build();
}

// -> { root, hull, turret, abdomen, plates: { T, N, L, R }, eye, muzzles, legs:[{cx, up, lo}], set, mesh, geo }
export function makeTankModel() {
  const B = new Bones();
  B.add('hull', null); B.add('turret', 'hull', [0, 0.95, 0.2]); B.add('abdomen', 'hull', [0, 0.15, -1.9]);
  for (const n of ['plT', 'plN', 'plL', 'plR']) B.add(n, 'hull');
  for (let i = 0; i < TANK_LEGS; i++) { B.add('cx' + i, null); B.add('up' + i, null); B.add('lo' + i, null); }
  const t0 = performance.now();
  const geo = build(B);
  const set = makeMechSet({ palette: PAL, glow: GLOW, detail: 1.15, shadowFade: 0.035 });
  const mesh = mechMesh(geo, set, B.list);
  const root = B.root; root.add(mesh);
  const hull = B.b('hull'), turret = B.b('turret'), abdomen = B.b('abdomen');
  const eye = new THREE.Object3D(); eye.position.set(0, 0, 2.42); hull.add(eye);
  const muzzles = [];
  for (const m of [1, -1]) { const mz = new THREE.Object3D(); mz.position.set(m * 0.33, 0.14, 2.3); turret.add(mz); muzzles.push(mz); }
  const legs = []; for (let i = 0; i < TANK_LEGS; i++) legs.push({ cx: B.b('cx' + i), up: B.b('up' + i), lo: B.b('lo' + i) });
  const plates = { T: B.b('plT'), N: B.b('plN'), L: B.b('plL'), R: B.b('plR') };
  console.log(`[tank] verts=${geo.attributes.position.count} bones=${B.list.length} build=${(performance.now() - t0) | 0}ms`);
  return { root, hull, turret, abdomen, plates, eye, muzzles, legs, set, mesh, geo };
}
