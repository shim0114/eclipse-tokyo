// 忍機 "Kagerou" — infiltration android. The soldier frame stripped of its plate: a slit mask, two long swept antenna
// blades, scarf plates trailing from the nape, fins on the forearms, and a short photon blade.
import { S, EM } from './mech_mat.js';

export const NINJA = {
  armor: [0.055, 0.045, 0.1], joint: [0.06, 0.05, 0.09], glow: [0.8, 0.3, 1.0], trim: [0.42, 0.1, 0.4], scale: 1.04,
  seed: 707, num: 'n05', slim: true, noEars: true,
  pal: {
    ARMOR: { c: [0.055, 0.045, 0.1], r: 0.26, cls: 'PAINT', p1: 0.13, p2: 0.3 },
    ARMOR2: { c: [0.2, 0.05, 0.22], r: 0.4, cls: 'PAINT', p1: 0.13, p2: 0.45 },
    ARMOR3: { c: [0.42, 0.1, 0.4], r: 0.4, cls: 'PAINT', p1: 0.13, p2: 0.45 },
    GLOW2: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: [2.6, 0.9, 3.2] },
  },
  blade: { col: [0.72, 0.2, 1.0], len: 0.78, y: 0.58 },
  parts(k, c) {
    const { I, PI, EL, WR } = c;
    // ---- mask: a wedge over the face with one slit, a brow crescent, long antenna blades swept back
    k.bone(I.head);
    k.slot(S.ARMOR2).hull([[-0.075, 1.67, 0.085], [0.075, 1.67, 0.085], [0.07, 1.56, 0.085], [-0.07, 1.56, 0.085], [0, 1.655, 0.135], [0, 1.535, 0.118]]);
    k.slot(S.GLOW2, EM.SENSOR).box([0, 1.628, 0.1175], [0.05, 0.006, 0.006], { rot: [0, 0, 0] });
    k.slot(S.GOLD).prism([[-0.06, 0.0], [0.0, 0.028], [0.06, 0.0], [0.0, 0.012]], 0.008, { ch: 0.002, rot: [PI / 2, 0, 0], pos: [0, 1.7, 0.1] });
    k.both(() => {
      k.at([0.078, 1.675, -0.02], [-1.15, 0, -0.22], () => {
        k.slot(S.GUN).cyl([0, -0.01, 0], [0, 0.03, 0], 0.02, 0.016, { seg: 8, ch: 0.003 });
        k.slot(S.ARMOR).box([0, 0.22, 0], [0.009, 0.2, 0.026], { ch: 0.004, top: [0.7, 0.3] });
        k.slot(S.GLOW2, EM.SENSOR).box([0, 0.2, 0.027], [0.004, 0.16, 0.002]);
      });
      k.slot(S.ARMOR).box([0.092, 1.6, 0.02], [0.008, 0.045, 0.06], { ch: 0.004, rot: [0.3, 0, 0] });   // cheek fin
    });
    // ---- scarf: two tails of linked plates from the nape; a kunai rack across the back
    k.bone(I.chest);
    k.slot(S.ARMOR3).lathe([[0.07, 1.4], [0.082, 1.43], [0.07, 1.462], [0.055, 1.462]], { seg: 12, scale: [1, 1, 0.9] });
    for (const m of [1, -1]) k.at([m * 0.035, 1.44, -0.07], [-1.95 - (m > 0 ? 0 : 0.18), m * 0.3, 0], () => {
      for (let j = 0; j < 3; j++) k.slot(j === 1 ? S.ARMOR2 : S.ARMOR3).box([0, 0.1 + j * 0.2, 0.005 * j], [0.036 - j * 0.007, 0.105, 0.005], { ch: 0.003, top: [0.8, 1], rot: [0.1 * j, 0, 0] });
      k.slot(S.GLOW2, EM.SENSOR).box([0, 0.68, 0.012], [0.008, 0.012, 0.003]);
    });
    for (let i = 0; i < 3; i++) k.at([-0.07 + i * 0.07, 1.3, -0.165], [0, 0, 0.5], () => { k.slot(S.STEEL).prism([[-0.012, 0], [0.012, 0], [0, 0.11]], 0.006, { ch: 0.002, rot: [PI / 2, 0, 0] }); k.slot(S.GUN).cyl([0, 0, -0.03], [0, 0, 0], 0.007, 0.007, { seg: 5 }); });
    k.slot(S.ARMOR2).decal('shinobi', [0.06, 1.345, 0.1095], [0, 0, 1], [0, 1, 0], 0.05);
    // ---- forearm fins
    k.both((m) => {
      k.bone(I[m > 0 ? 'farmL' : 'farmR']);
      k.along(EL, WR, (L) => {
        k.slot(S.ARMOR3).prism([[-0.02, 0.0], [0.02, 0.0], [0.012, 0.2], [0, 0.27], [-0.012, 0.2]], 0.01, { ch: 0.003, rot: [0, 0, PI / 2], pos: [-0.058, 0.02, 0] });
        k.slot(S.GLOW2, EM.WEAPON).box([-0.062, 0.12, 0], [0.002, 0.07, 0.004]);
      });
    });
    // ---- split-toe greaves
    k.both((m) => { k.bone(I[m > 0 ? 'footL' : 'footR']); k.slot(S.ARMOR3).box([0.092, 0.075, 0.1], [0.03, 0.012, 0.05], { ch: 0.004, rot: [0.3, 0, 0] }); });
    // ---- hilt of the short blade (the blade itself is light)
    return c.mount(() => {
      k.slot(S.RUBBER).cyl([0, -0.11, 0], [0, 0.1, 0], 0.016, 0.017, { seg: 8 });
      k.slot(S.ARMOR3).cyl([0, -0.135, 0], [0, -0.11, 0], 0.022, 0.019, { seg: 8, ch: 0.004 });
      k.slot(S.GOLD).box([0, 0.112, 0], [0.034, 0.008, 0.034], { ch: 0.004 });
      k.slot(S.GUN).cyl([0, 0.12, 0], [0, 0.17, 0], 0.02, 0.017, { seg: 8, ch: 0.003 });
      k.slot(S.STEEL).cyl([0, 0.17, 0], [0, 0.195, 0], 0.014, 0.019, { seg: 8, caps: [true, false] });
      return { tip: [0, 0.98, 0], base: [0, 0.2, 0] };
    });
  },
};
