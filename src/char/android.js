// Lunarian mechanised infantry "Gyokuto" (jade rabbit): hard-surface soldiers — rigid armour shells, actuators, rams and
// cabling on the humanoid rig, rendered with the realistic machine material (mech_mat.js). One shared geometry and one
// material set per unit type; an instance owns only its bones and its flash / dissolve / charge levels.
import { Rig, humanoidDef } from './rig.js';
import { GU } from './toon.js';
import { Kit } from './mech_geo.js';
import { S, EM, makeMechSet, mechMesh, MechInst, prewarmMech } from './mech_mat.js';
import { prewarmDrone } from './mech_drone.js';
import { SHIELD } from './mech_shield.js';
import { SNIPER } from './mech_sniper.js';
import { NINJA } from './mech_ninja.js';
import { HEAVY } from './mech_heavy.js';

const S2 = Math.SQRT1_2;
let shared = null;

export const ANDROID_TYPES = {
  trooper: { armor: [0.7, 0.71, 0.74], joint: [0.12, 0.12, 0.18], glow: [1.0, 0.45, 0.12], trim: [0.2, 0.23, 0.31], scale: 1.0 },
  gunner: { armor: [0.16, 0.21, 0.34], joint: [0.1, 0.1, 0.16], glow: [0.2, 0.85, 1.0], trim: [0.62, 0.63, 0.67], scale: 1.0 },
  elite: { armor: [0.03, 0.03, 0.04], joint: [0.07, 0.06, 0.1], glow: [1.0, 0.16, 0.2], trim: [0.85, 0.66, 0.3], scale: 1.16 },
  // round-2 kinds: each spec lives with its model (mech_<kind>.js). A spec may add
  //   seed, num (unit number decal), slim (no pauldrons / thigh plates), bare (no standard head detail),
  //   pal (palette overrides), def (humanoidDef options), bones (extra bones [name, parent, [x, y, z]]),
  //   parts(k, c) -> { tip, base } (unit kit + weapon on the standard body), build(k, c) -> { tip, base } (a body of its own),
  //   blade: { col, len } (a photon blade on the weapon mount), post(model, dt) (per-frame pose work, e.g. the shield)
  shield: SHIELD, sniper: SNIPER, ninja: NINJA, heavy: HEAVY,
};
const palette = (type) => {
  const T = ANDROID_TYPES[type], elite = type === 'elite';
  const P = {
    ARMOR: { c: T.armor, r: elite ? 0.24 : 0.38, cls: 'PAINT', p1: 0.13, p2: elite ? 0.3 : 0.5 },
    ARMOR2: { c: elite ? [0.3, 0.035, 0.045] : T.trim, r: 0.42, cls: 'PAINT', p1: 0.13, p2: 0.5 },
    STEEL: { c: [0.6, 0.61, 0.63], r: 0.28, m: 1, cls: 'METAL', p1: 0.08 },
    GUN: { c: [0.24, 0.24, 0.27], r: 0.44, m: 0.85, cls: 'METAL', p1: 0.08 },
    FRAME: { c: [0.13, 0.13, 0.15], r: 0.55, m: 0.6, cls: 'METAL' },
    ARMOR3: { c: elite ? [0.3, 0.035, 0.045] : type === 'gunner' ? [0.62, 0.63, 0.67] : [0.62, 0.24, 0.07], r: 0.4, cls: 'PAINT', p1: 0.13, p2: 0.55 },
    RUBBER: { c: [0.03, 0.03, 0.035], r: 0.8, cls: 'RUBBER', p1: 0.011 },
    GOLD: { c: T.trim, r: 0.26, m: 1, cls: 'METAL' },
    GLOW: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: T.glow.map((v) => v * 2.5) },
    LENS: { c: [0.015, 0.015, 0.02], r: 0.05, cls: 'LENS', e: T.glow.map((v) => v * 3.4) },
    GLOW2: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: T.glow.map((v) => v * 3.0) },
    HOT: { c: [0.5, 0.48, 0.46], r: 0.36, m: 1, cls: 'HOT', e: [0.7, 0.2, 0.06] },
    HAZARD: { c: [0.85, 0.6, 0.06], r: 0.5, cls: 'HAZARD', p1: 0.03, p2: 0.6 },
    VENT: { c: [0.07, 0.07, 0.08], r: 0.5, m: 1, cls: 'VENT', p1: 0.012 },
  };
  return Object.assign(P, T.pal || {});
};

// model-space matrix of the weapon mount on the right hand (blade axis = hand +Z in bind, same convention as the heroine)
function weaponMount(rig) {
  const e0 = new THREE.Vector3(-S2, -S2, 0), b0 = new THREE.Vector3(0, 0, 1), z = new THREE.Vector3().crossVectors(e0, b0);
  const local = new THREE.Matrix4().makeBasis(e0, b0, z).setPosition(-0.05 * S2, -0.05 * S2, 0);
  const W = rig.bind[rig.index.handR];
  return { local, model: new THREE.Matrix4().makeTranslation(W.x, W.y, W.z).multiply(local), e0, b0 };
}

function buildAndroid(type, rig) {
  const I = rig.index, B = rig.bind, PI = Math.PI, t0 = performance.now();
  const T = ANDROID_TYPES[type];
  const k = new Kit(T.seed || (type === 'trooper' ? 101 : type === 'gunner' ? 202 : 303));
  const elite = type === 'elite', gunner = type === 'gunner';
  const P = (i) => [B[i].x, B[i].y, B[i].z];
  const SH = P(I.uarmL), EL = P(I.farmL), WR = P(I.handL), HP = P(I.thighL), KN = P(I.shinL), AN = P(I.footL);
  const TRIM = elite || T.gold ? S.GOLD : S.ARMOR2, num = T.num || (elite ? 'n02' : gunner ? 'n13' : 'n07');
  const wm = weaponMount(rig);
  // what a kind's own builder gets to work with
  const ctx = { I, B, P, PI, rig, TRIM, num, S2, SH, EL, WR, HP, KN, AN, mount(fn) { k.bone(I.handR); k.push(); k.m.multiply(wm.model); const r = fn(); k.pop(); return r; } };
  if (T.build) {
    const r = T.build(k, ctx);
    console.log(`[android ${type}] verts=${k.count} build=${(performance.now() - t0) | 0}ms`);
    return { geo: k.build(), tip: r.tip, base: r.base };
  }
  // ------------------------------------------------ pelvis
  k.bone(I.hips);
  k.slot(S.GUN).box([0, 0.955, 0], [0.112, 0.055, 0.08], { ch: 0.022 });
  k.slot(S.ARMOR).box([0, 0.93, 0.076], [0.05, 0.07, 0.02], { ch: 0.008, top: [1.6, 1] });
  k.slot(S.ARMOR).box([0, 0.955, -0.082], [0.085, 0.055, 0.018], { ch: 0.008 });
  k.slot(S.GUN).lathe([[0.1, 0.995], [0.112, 1.0], [0.112, 1.014], [0.1, 1.02]], { seg: 14, scale: [1, 1, 0.82] });
  k.both(() => {
    k.slot(S.STEEL).ball([0.094, 0.918, 0], 0.064, { seg: 10, rings: 6 });
    k.slot(S.ARMOR).box([0.146, 0.945, 0.0], [0.016, 0.075, 0.066], { ch: 0.008, rot: [0, 0, -0.14] });
    k.slot(S.RUBBER).tube([[0.05, 0.99, 0.07], [0.075, 0.95, 0.086], [0.09, 0.915, 0.068]], 0.009, { seg: 5, smooth: 3 });
  });
  // ------------------------------------------------ abdomen: bellows, rams, cabling
  k.bone(I.spine);
  k.slot(S.RUBBER).lathe([[0, 0.985], [0.076, 0.985], [0.086, 1.02], [0.078, 1.1], [0.088, 1.185], [0, 1.185]], { seg: 14, scale: [1, 1, 0.84] });
  k.both(() => k.piston([0.07, 0.995, -0.058], [0.074, 1.18, -0.062], 0.01));
  k.slot(S.RUBBER).tube([[0.024, 0.99, 0.074], [0.034, 1.08, 0.08], [0.024, 1.18, 0.076]], 0.008, { seg: 5, smooth: 2 });
  k.slot(S.RUBBER).tube([[-0.022, 0.99, 0.074], [-0.038, 1.08, 0.078], [-0.024, 1.18, 0.076]], 0.008, { seg: 5, smooth: 2 });
  // ------------------------------------------------ chest
  k.bone(I.chest);
  k.slot(S.GUN).box([0, 1.3, -0.006], [0.138, 0.1, 0.086], { ch: 0.03, top: [1.1, 1] });
  k.slot(S.ARMOR).box([0, 1.322, 0.076], [0.118, 0.074, 0.032], { ch: 0.014, top: [1.0, 0.9] });
  k.slot(TRIM).box([0, 1.222, 0.06], [0.074, 0.03, 0.03], { ch: 0.01 });
  k.at([0, 1.315, 0.106], [PI / 2, 0, 0], () => {   // reactor port
    k.slot(S.STEEL).lathe([[0.04, 0.0], [0.04, 0.008], [0.03, 0.008], [0.03, 0.002]], { seg: 12 });
    k.slot(S.LENS, EM.SENSOR).lathe([[0.03, 0.004], [0, 0.004]], { seg: 12 });
  });
  k.slot(S.ARMOR).decal('crest', [0.07, 1.352, 0.1095], [0, 0, 1], [0, 1, 0], 0.05);
  k.slot(S.ARMOR).decal(num, [-0.07, 1.354, 0.1095], [0, 0, 1], [0, 1, 0], 0.054);
  k.slot(S.GUN).box([0, 1.31, -0.116], [0.1, 0.094, 0.038], { ch: 0.012 });           // power pack
  k.slot(S.VENT).box([0, 1.35, -0.1555], [0.07, 0.032, 0.003]);
  k.slot(S.ARMOR2).box([0, 1.268, -0.156], [0.08, 0.034, 0.004], { ch: 0.002 });
  k.slot(S.ARMOR2).decal(elite ? 'mochizuki' : 'gyokuto', [0, 1.268, -0.1605], [0, 0, -1], [0, 1, 0], 0.14);
  k.slot(S.GUN).lathe([[0.066, 1.4], [0.066, 1.428], [0.05, 1.444], [0.04, 1.444]], { seg: 12 });   // collar
  k.both(() => {
    k.at([0.056, 1.232, -0.142], [-2.4, 0, 0], () => k.slot(S.HOT, EM.THRUST).cyl([0, 0, 0], [0, 0.055, 0], 0.02, 0.027, { seg: 8, caps: [true, false] }));
    k.slot(S.FRAME).cyl([0.1, 1.405, -0.012], [0.172, 1.408, -0.012], 0.042, 0.042, { seg: 10 });
    k.slot(S.ARMOR2).box([0.143, 1.275, 0.0], [0.012, 0.066, 0.062], { ch: 0.006 });
  });
  // ------------------------------------------------ neck
  k.bone(I.neck);
  k.slot(S.RUBBER).cyl([0, 1.42, -0.012], [0, 1.535, -0.002], 0.04, 0.036, { seg: 10 });
  k.both(() => k.slot(S.STEEL).tube([[0.034, 1.43, -0.044], [0.042, 1.48, -0.054], [0.034, 1.53, -0.05]], 0.006, { seg: 5 }));
  // ------------------------------------------------ head: sensor helmet with antenna ears
  k.bone(I.head);
  k.slot(S.ARMOR).box([0, 1.63, -0.014], [0.086, 0.084, 0.1], { ch: 0.03, top: [0.8, 0.84] });
  k.slot(S.GUN).box([0, 1.578, 0.06], [0.064, 0.042, 0.042], { ch: 0.014, top: [1.12, 1] });
  k.slot(S.RUBBER).box([0, 1.624, 0.086], [0.072, 0.021, 0.012], { ch: 0.004 });
  k.slot(S.GLOW, EM.SENSOR).box([0, 1.624, 0.0965], [0.062, 0.0095, 0.004], { ch: 0.002 });
  k.slot(S.ARMOR).box([0, 1.664, 0.082], [0.078, 0.014, 0.028], { ch: 0.006, rot: [0.3, 0, 0] });
  k.slot(TRIM).box([0, 1.546, 0.089], [0.032, 0.016, 0.018], { ch: 0.006 });
  k.slot(S.VENT).box([0, 1.6, -0.115], [0.048, 0.03, 0.003]);
  k.both((m) => {
    k.slot(S.GUN).cyl([0.074, 1.6, 0.0], [0.104, 1.6, 0.0], 0.032, 0.027, { seg: 10, ch: 0.004 });
    k.at([0.1045, 1.6, 0], [0, 0, -PI / 2], () => k.slot(S.LENS, EM.SENSOR).lathe([[0.017, 0.0005], [0, 0.0005]], { seg: 8 }));
    if (!T.noEars) k.at([0.066, 1.694, -0.03], [-0.3, 0, -0.16], () => {
      k.slot(S.GUN).cyl([0, -0.012, 0], [0, 0.03, 0], 0.022, 0.017, { seg: 8, ch: 0.003 });
      k.slot(S.ARMOR).box([0, 0.105, 0], [0.011, 0.085, 0.024], { ch: 0.004, top: [0.8, 0.5] });
      k.slot(S.GLOW, EM.SENSOR).box([0, 0.2, 0], [0.008, 0.014, 0.011], { ch: 0.003 });
    });
  });
  // ------------------------------------------------ limbs (modelled on the left, mirrored)
  k.both((m) => {
    const sd = m > 0 ? 'L' : 'R';
    k.bone(I['uarm' + sd]);
    k.slot(S.STEEL).ball(SH, 0.06, { seg: 10, rings: 6 });
    k.along(SH, EL, (L) => {
      k.slot(S.FRAME).cyl([0, 0.03, 0], [0, L - 0.01, 0], 0.036, 0.032, { seg: 8 });
      const pw = elite ? 1.16 : T.pauldron || 1;
      if (!T.slim) {
        k.slot(m > 0 ? S.ARMOR3 : S.ARMOR).box([-0.04 * pw, 0.035, 0], [0.04 * pw, 0.085 * pw, 0.076 * pw], { ch: 0.018, top: [0.75, 0.85] });   // pauldron (left one in the unit colour)
        k.slot(TRIM).box([-0.05 * pw, -0.046 * pw, 0], [0.034 * pw, 0.011, 0.08 * pw], { ch: 0.004 });
        k.slot(m > 0 ? S.ARMOR3 : S.ARMOR).decal(num, [-0.0815 * pw, 0.03, 0], [-1, 0.06, 0], [0, -1, 0], 0.08);
      }
      k.slot(S.ARMOR2).box([-0.004, 0.168, 0], [0.05, 0.06, 0.054], { ch: 0.013 });
    });
    k.bone(I['farm' + sd]);
    k.along(EL, WR, (L) => {
      k.slot(S.STEEL).cyl([0, 0, -0.054], [0, 0, 0.054], 0.04, 0.04, { seg: 10, ch: 0.005 });
      k.slot(S.FRAME).cyl([0, 0.02, 0], [0, L - 0.012, 0], 0.03, 0.027, { seg: 8 });
      k.slot(S.ARMOR).box([-0.004, 0.118, 0], [0.053, 0.09, 0.057], { ch: 0.014, top: [0.8, 0.8] });
      k.slot(S.HAZARD).box([-0.004, 0.04, 0], [0.054, 0.008, 0.058], { ch: 0.003 });
      k.piston([0.046, 0.025, -0.026], [0.038, L - 0.03, -0.024], 0.008);
      k.slot(S.GUN).cyl([0, L - 0.03, 0], [0, L - 0.004, 0], 0.035, 0.035, { seg: 10, ch: 0.004 });
    });
    k.bone(I['hand' + sd]);
    k.along(WR, [WR[0] + S2 * 0.1, WR[1] - S2 * 0.1, WR[2]], () => {
      k.slot(S.GUN).box([0, 0.046, 0], [0.028, 0.044, 0.04], { ch: 0.01 });
      k.slot(TRIM).box([-0.026, 0.05, 0], [0.01, 0.036, 0.042], { ch: 0.005 });
      k.slot(S.FRAME).box([0.022, 0.072, 0.004], [0.018, 0.028, 0.038], { ch: 0.008 });
    });
    k.bone(I['thigh' + sd]);
    k.along(HP, KN, (L) => {
      k.slot(S.FRAME).cyl([0, 0.02, 0], [0, L - 0.02, 0], 0.054, 0.044, { seg: 10 });
      k.slot(S.ARMOR).box([0, 0.2, 0.034], [0.068, 0.14, 0.046], { ch: 0.016, top: [0.82, 0.9] });
      if (!T.slim) {
        k.slot(S.ARMOR).box([-0.064, 0.19, -0.008], [0.02, 0.125, 0.06], { ch: 0.009 });
        k.slot(S.ARMOR).decal('arrow', [-0.0855, 0.125, -0.008], [-1, 0, 0], [0, -1, 0], 0.042);
        k.slot(S.ARMOR).decal('script', [-0.0855, 0.23, -0.008], [-1, 0, 0], [0, 0, 1], 0.09);
      }
      k.slot(S.ARMOR2).box([0.0, 0.2, -0.054], [0.056, 0.115, 0.026], { ch: 0.01, top: [0.8, 1] });
      k.piston([0.052, 0.06, -0.03], [0.042, L - 0.05, -0.028], 0.009);
      k.slot(S.ARMOR2).box([0, 0.058, 0.036], [0.056, 0.024, 0.034], { ch: 0.008 });
    });
    k.bone(I['shin' + sd]);
    k.along(KN, AN, (L) => {
      k.slot(S.STEEL).cyl([-0.062, 0, 0], [0.062, 0, 0], 0.05, 0.05, { seg: 12, ch: 0.006 });
      k.slot(TRIM).box([0, -0.005, 0.058], [0.046, 0.055, 0.018], { ch: 0.01, top: [0.8, 1] });
      k.slot(S.FRAME).cyl([0, 0.03, 0], [0, L - 0.02, 0], 0.04, 0.033, { seg: 8 });
      k.slot(S.ARMOR).box([0, 0.2, 0.028], [0.06, 0.16, 0.042], { ch: 0.014, top: [0.72, 0.8] });
      k.slot(S.ARMOR2).box([0, 0.15, -0.044], [0.048, 0.105, 0.036], { ch: 0.012, top: [0.7, 0.8] });
      k.piston([0.026, 0.27, -0.056], [0.018, L - 0.03, -0.04], 0.008);
      k.piston([-0.026, 0.27, -0.056], [-0.018, L - 0.03, -0.04], 0.008);
      k.slot(S.STEEL).ball([0, L, 0], 0.04, { seg: 8, rings: 5 });
    });
    k.bone(I['foot' + sd]);
    k.slot(S.GUN).box([0.092, 0.034, 0.03], [0.046, 0.028, 0.108], { ch: 0.01 });
    k.slot(S.RUBBER).box([0.092, 0.007, 0.03], [0.048, 0.007, 0.112], { ch: 0.003 });
    k.slot(TRIM).box([0.092, 0.052, 0.116], [0.043, 0.032, 0.036], { ch: 0.012 });
    k.slot(S.ARMOR).box([0.092, 0.084, 0.034], [0.038, 0.02, 0.054], { ch: 0.008, rot: [0.35, 0, 0] });
    k.slot(S.GUN).box([0.092, 0.047, -0.066], [0.034, 0.042, 0.024], { ch: 0.008 });
  });
  // ------------------------------------------------ unit kit
  if (gunner) {
    k.bone(I.chest);
    k.slot(S.GUN).box([0.062, 1.385, -0.122], [0.016, 0.028, 0.016], { ch: 0.005 });
    k.slot(S.STEEL).cyl([0.062, 1.4, -0.122], [0.082, 1.9, -0.19], 0.0045, 0.0025, { seg: 5 });      // whip antenna
    k.slot(S.GLOW, EM.SENSOR).ball([0.082, 1.9, -0.19], 0.008, { seg: 6, rings: 4 });
    k.bone(I.hips);
    k.both(() => k.slot(S.ARMOR2).box([0.078, 0.975, 0.066], [0.026, 0.034, 0.018], { ch: 0.006 }));   // cell pouches
    k.bone(I.head);   // rangefinder on the right temple
    k.slot(S.GUN).box([-0.098, 1.635, 0.03], [0.02, 0.022, 0.05], { ch: 0.006 });
    k.at([-0.098, 1.635, 0.081], [PI / 2, 0, 0], () => k.slot(S.LENS, EM.SENSOR).lathe([[0.016, 0.0], [0, 0.0]], { seg: 8 }));
  }
  if (elite) {
    k.bone(I.head);   // crest horn
    k.slot(S.GOLD).box([0, 1.73, 0.066], [0.011, 0.082, 0.02], { ch: 0.005, rot: [0.5, 0, 0], top: [0.35, 0.35] });
    k.bone(I.hips);   // tassets
    k.both(() => {
      k.slot(S.ARMOR).box([0.118, 0.85, 0.01], [0.012, 0.095, 0.062], { ch: 0.006, rot: [0, 0, -0.16], top: [1, 0.8] });
      k.slot(S.GOLD).box([0.134, 0.765, 0.01], [0.013, 0.008, 0.064], { ch: 0.003, rot: [0, 0, -0.16] });
    });
    k.bone(I.chest);
    k.slot(S.GOLD).box([0, 1.392, 0.07], [0.09, 0.006, 0.022], { ch: 0.003 });
    k.slot(S.ARMOR2).decal('konoe', [0, 1.33, -0.1385], [0, 0, -1], [0, 1, 0], 0.09);
  }
  // ------------------------------------------------ a kind's own kit and weapon (mech_<kind>.js)
  if (T.parts) {
    const r = T.parts(k, ctx);
    console.log(`[android ${type}] verts=${k.count} build=${(performance.now() - t0) | 0}ms`);
    return { geo: k.build(), tip: r.tip, base: r.base };
  }
  // ------------------------------------------------ weapon, rigid in the right hand
  k.bone(I.handR); k.push(); k.m.multiply(wm.model);
  let tip, base;
  if (type === 'trooper') {
    // shock baton: ribbed grip, guard collar, caged emitter rod
    k.slot(S.RUBBER).cyl([0, -0.13, 0], [0, 0.165, 0], 0.019, 0.02, { seg: 8 });
    k.slot(S.STEEL).cyl([0, -0.15, 0], [0, -0.13, 0], 0.024, 0.024, { seg: 8, ch: 0.004 });
    k.slot(S.GUN).cyl([0, 0.165, 0], [0, 0.215, 0], 0.034, 0.03, { seg: 10, ch: 0.005 });
    k.slot(S.GLOW, EM.WEAPON).cyl([0, 0.215, 0], [0, 0.79, 0], 0.021, 0.019, { seg: 8 });
    for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; k.slot(S.STEEL).box([Math.cos(a) * 0.026, 0.5, Math.sin(a) * 0.026], [0.0035, 0.285, 0.006], { rot: [0, -a, 0] }); }
    for (const y of [0.4, 0.6]) k.slot(S.GUN).cyl([0, y - 0.008, 0], [0, y + 0.008, 0], 0.03, 0.03, { seg: 8, ch: 0.003 });
    k.slot(S.GUN).cyl([0, 0.785, 0], [0, 0.81, 0], 0.028, 0.02, { seg: 8, ch: 0.003 });
    tip = [0, 0.8, 0]; base = [0, 0.2, 0];
  } else if (gunner) {
    // pulse rifle: slab receiver (tall in Z), shrouded barrel, stock, optic, glowing cell
    k.slot(S.GUN).box([0, 0.16, 0], [0.024, 0.25, 0.05], { ch: 0.008 });
    k.slot(S.ARMOR).box([0, 0.2, 0.0], [0.027, 0.13, 0.036], { ch: 0.006 });
    k.slot(S.GLOW, EM.WEAPON).box([0, 0.2, 0.052], [0.018, 0.07, 0.006], { ch: 0.002 });
    k.slot(S.FRAME).cyl([0, 0.4, 0.02], [0, 0.86, 0.02], 0.02, 0.016, { seg: 8 });
    k.slot(S.GUN).cyl([0, 0.42, 0.02], [0, 0.66, 0.02], 0.028, 0.026, { seg: 8, ch: 0.004 });        // barrel shroud
    k.slot(S.VENT).box([0.0285, 0.54, 0.02], [0.001, 0.1, 0.016]);
    k.slot(S.VENT).box([-0.0285, 0.54, 0.02], [0.001, 0.1, 0.016]);
    k.slot(S.STEEL).cyl([0, 0.84, 0.02], [0, 0.885, 0.02], 0.022, 0.022, { seg: 8, ch: 0.004 });      // muzzle
    k.slot(S.GUN).box([0, -0.18, -0.03], [0.02, 0.11, 0.058], { ch: 0.01, top: [1, 0.7] });         // stock
    k.slot(S.RUBBER).box([0, -0.295, -0.03], [0.022, 0.008, 0.06], { ch: 0.003 });
    k.slot(S.GUN).cyl([0, 0.1, 0.075], [0, 0.3, 0.075], 0.017, 0.017, { seg: 8, ch: 0.003 });         // optic
    k.at([0, 0.301, 0.075], null, () => k.slot(S.LENS, EM.SENSOR).lathe([[0.013, 0.0], [0, 0.0]], { seg: 8 }));
    k.slot(S.GUN).box([0, 0.05, -0.075], [0.016, 0.04, 0.03], { ch: 0.005 });                       // magazine
    tip = [0, 0.88, 0.02]; base = [0, 0.2, 0];
  } else {
    // photon glaive: long hilt, gold guard, emitter throat (the blade itself is light)
    k.slot(S.RUBBER).cyl([0, -0.19, 0], [0, 0.13, 0], 0.017, 0.018, { seg: 8 });
    k.slot(S.GOLD).cyl([0, -0.215, 0], [0, -0.19, 0], 0.024, 0.02, { seg: 8, ch: 0.004 });
    k.slot(S.GOLD).box([0, 0.155, 0], [0.085, 0.016, 0.02], { ch: 0.006, top: [0.8, 1] });
    k.slot(S.GUN).cyl([0, 0.13, 0], [0, 0.2, 0], 0.024, 0.02, { seg: 8, ch: 0.003 });
    k.slot(S.STEEL).cyl([0, 0.2, 0], [0, 0.23, 0], 0.016, 0.022, { seg: 8, caps: [true, false] });
    tip = [0, 1.22, 0]; base = [0, 0.2, 0];
  }
  k.pop();
  console.log(`[android ${type}] verts=${k.count} build=${(performance.now() - t0) | 0}ms`);
  return { geo: k.build(), tip, base };
}

let blobGeo = null, blobMat = null;
export function makeBlob(r) {
  if (!blobGeo) {
    blobGeo = new THREE.CircleGeometry(1, 24);
    blobMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'precision highp float; varying vec2 vP; void main(){ float d = length(vP); gl_FragColor = vec4(0.0, 0.0, 0.03, 0.5 * smoothstep(1.0, 0.35, d)); }' });
  }
  const m = new THREE.Mesh(blobGeo, blobMat); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.scale.setScalar(r); m.layers.set(1); m.renderOrder = 2;
  return m;
}

// photon blades (pure light: not part of the PBR mesh). Materials shared per colour.
const bladeSets = {};
let bladeGeo = null;
function eliteBladeMats(col = [1.0, 0.12, 0.16]) {
  const key = col.join(','); let bladeMats = bladeSets[key];
  if (bladeMats) return bladeMats;
  const bladeU = { uTime: GU.uTime, uCol: { value: new THREE.Color(col[0], col[1], col[2]) } };
  const vs = 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  bladeMats = {
    core: new THREE.ShaderMaterial({ uniforms: bladeU, vertexShader: vs, fragmentShader: 'uniform float uTime; uniform vec3 uCol; varying vec3 vN; varying vec3 vW; void main(){ float fr = 1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))); vec3 c = mix(vec3(2.4, 2.0, 1.9), uCol * 3.2, smoothstep(0.2, 0.9, fr)); gl_FragColor = vec4(c * (0.92 + 0.08 * sin(uTime * 51.0)), 1.0); }' }),
    shell: new THREE.ShaderMaterial({ uniforms: bladeU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: vs, fragmentShader: 'uniform vec3 uCol; varying vec3 vN; varying vec3 vW; void main(){ float nv = abs(dot(normalize(vN), normalize(cameraPosition - vW))); gl_FragColor = vec4(uCol * 1.4 * pow(nv, 2.4), 1.0); }' }),
  };
  if (!bladeGeo) bladeGeo = { core: new THREE.CylinderGeometry(0.012, 0.02, 1.05, 8), shell: new THREE.CylinderGeometry(0.035, 0.05, 1.12, 8) };
  bladeMats.coreGeo = bladeGeo.core; bladeMats.shellGeo = bladeGeo.shell;
  bladeSets[key] = bladeMats;
  return bladeMats;
}

// ---- captain's banner: a sashimono on the back, crescent crest on vermilion. One shared geometry + material set.
let banner = null;
export function attachBanner(model) {
  if (!model || !model.rig || model.banner) return;
  if (!banner) {
    const k = new Kit(77);
    k.slot(S.FRAME).cyl([0, 0, 0], [0, 1.04, 0], 0.011, 0.009, { seg: 6 });
    k.slot(S.GOLD).ball([0, 1.058, 0], 0.022, { seg: 8, rings: 4 });
    k.slot(S.FRAME).cyl([-0.145, 1.0, 0], [0.145, 1.0, 0], 0.007, 0.007, { seg: 5 });
    k.slot(S.ARMOR3).box([0, 0.68, 0], [0.13, 0.32, 0.005], { ch: 0.002 });
    k.slot(S.GOLD).box([0, 0.352, 0], [0.136, 0.01, 0.008], { ch: 0.003 });
    // lit edging: the banner has to be found at a glance in a night street
    for (const m of [1, -1]) k.slot(S.GLOW, EM.SENSOR).box([m * 0.137, 0.68, 0], [0.006, 0.32, 0.008]);
    k.slot(S.GLOW, EM.SENSOR).box([0, 1.0, 0], [0.14, 0.008, 0.01]);
    for (const m of [1, -1]) { k.slot(S.ARMOR3).decal('crest', [0, 0.8, m * 0.0056], [0, 0, m], [0, 1, 0], 0.2); k.slot(S.ARMOR3).decal('teisei', [0, 0.56, m * 0.0056], [0, 0, m], [0, 1, 0], 0.22); }
    k.slot(S.GUN).box([0, 0.03, 0.0], [0.03, 0.05, 0.02], { ch: 0.008 });
    banner = { geo: k.build(), set: makeMechSet({ palette: { ARMOR3: { c: [0.7, 0.06, 0.05], r: 0.55, cls: 'PAINT', p1: 0, p2: 0.2 }, GOLD: { c: [0.86, 0.62, 0.28], r: 0.3, m: 1, cls: 'METAL' }, GLOW: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: [3.4, 1.3, 0.5] } }, glow: [1, 0.3, 0.2], detail: 3 }) };
  }
  const bone = new THREE.Bone(); bone.position.set(0.0, 0.18, -0.17); bone.rotation.x = -0.12;
  model.rig.b('chest').add(bone);
  const mesh = model.inst.attach(mechMesh(banner.geo, banner.set, [bone]));
  model.group.add(mesh); model.banner = { bone, mesh };
}

// the kit of one unit type: geometry, material set, rig definition. The three original types are built at boot,
// the others the first time they are asked for (waves.js asks ahead of a wave, see prewarmAndroidKind)
function kitFor(type) {
  prewarmAndroid();
  let K = shared.kits[type];
  if (K) return K;
  const T = ANDROID_TYPES[type];
  const def = T.def ? humanoidDef(T.def) : humanoidDef({ shoulderW: 0.17 });
  if (T.bones) for (const b of T.bones) def.push(b);
  const rig = new Rig(def);
  K = buildAndroid(type, rig);
  K.def = def; K.wm = weaponMount(rig);
  K.set = makeMechSet({ palette: palette(type), glow: T.glow, detail: T.detail || 3.2 });
  shared.kits[type] = K;
  return K;
}
export function prewarmAndroidKind(type) { if (ANDROID_TYPES[type]) kitFor(type); }

export function prewarmAndroid() {
  if (shared) return shared;
  const def = humanoidDef({ shoulderW: 0.17 }), rig = new Rig(def);
  shared = { def, kits: {}, wm: weaponMount(rig) };
  for (const type of ['trooper', 'gunner', 'elite']) {
    const K = buildAndroid(type, rig);
    K.def = def; K.wm = shared.wm;
    K.set = makeMechSet({ palette: palette(type), glow: ANDROID_TYPES[type].glow, detail: 3.2 });
    shared.kits[type] = K;
  }
  // compile the machine shaders now instead of at the first spawn
  const G = typeof window !== 'undefined' ? window.__G : null;
  if (G && G.renderer && G.camera) prewarmMech(G.renderer, G.camera, [shared.kits.trooper.set, prewarmDrone().set]);
  return shared;
}

export class Android {
  constructor(scene, type) {
    const T = ANDROID_TYPES[type], K = kitFor(type);
    this.type = type; this.spec = T;
    this.rig = new Rig(K.def);
    this.rig.worldScale = T.scale;
    this.group = new THREE.Group();
    this.group.scale.setScalar(T.scale);
    this.group.add(this.rig.root);
    // per-instance levels; `set`/`sets` keep the toon-set shape (uniforms.uFlash / uDissolve / uCharge)
    this.inst = new MechInst(); this.set = this.inst; this.sets = [this.inst];
    this.mesh = this.inst.attach(mechMesh(K.geo, K.set, this.rig.skeleton));
    this.group.add(this.mesh);
    scene.add(this.group);
    this.scene = scene;
    this.blob = makeBlob(0.62); this.group.add(this.blob);
    // weapon mount (same convention as the heroine: blade axis = hand +Z in bind)
    this.weapon = new THREE.Group();
    this.weapon.matrix.copy(K.wm.local); this.weapon.matrix.decompose(this.weapon.position, this.weapon.quaternion, this.weapon.scale);
    this.rig.b('handR').add(this.weapon);
    this.sword = { group: this.weapon };
    const e0 = K.wm.e0, b0 = K.wm.b0;
    this.handBasisInv = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(b0, e0, new THREE.Vector3().crossVectors(b0, e0))).invert();
    this.glowColor = T.glow;
    this.tipLocal = new THREE.Vector3(...K.tip); this.baseLocal = new THREE.Vector3(...K.base);
    if (type === 'elite' || T.blade) {
      const M = eliteBladeMats(T.blade ? T.blade.col : undefined), L = T.blade ? T.blade.len : 1, y0 = T.blade ? T.blade.y : 0.72;
      const blade = new THREE.Mesh(M.coreGeo, M.core); blade.scale.set(1, L, 0.45); blade.position.y = y0; blade.frustumCulled = false; this.weapon.add(blade);
      const shell = new THREE.Mesh(M.shellGeo, M.shell); shell.scale.set(1, L, 1); shell.position.y = y0; shell.frustumCulled = false; this.weapon.add(shell);
      this.blade = [blade, shell];
    }
    if (T.init) T.init(this);
  }
  // per-frame pose work of the kind (after the animator)
  post(dt) { if (this.spec.post) this.spec.post(this, dt); }
  setFlash(r, g, b, a) { this.inst.setFlash(r, g, b, a); }
  setDissolve(v) { this.inst.setDissolve(v); }
  // wind-up telegraph: sensors and weapon flare, the body flushes with the unit's glow colour
  setCharge(v) { this.inst.setCharge(v); const e = this.inst.emis; e.x = 1 + v * 2.5; e.y = 1 + v * 0.8; }
  weaponWorld(outBase, outTip) { outBase.copy(this.baseLocal).applyMatrix4(this.weapon.matrixWorld); outTip.copy(this.tipLocal).applyMatrix4(this.weapon.matrixWorld); }
  dispose() { this.scene.remove(this.group); this.rig.skeleton.dispose(); if (this.banner) this.banner.mesh.skeleton.dispose(); }   // geometry and materials are shared; only the bone textures are ours
}
