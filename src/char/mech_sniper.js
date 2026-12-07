// 狙撃機 "Hoshiyomi" — long-range marksman android. The standard soldier frame under a hooded cowl with a telephoto eye,
// a plated half-cape off the left shoulder, a range mast, and an anti-materiel photon rifle as long as the unit is tall.
import { S, EM } from './mech_mat.js';

export const SNIPER = {
  armor: [0.2, 0.235, 0.2], joint: [0.09, 0.1, 0.1], glow: [0.35, 1.0, 0.4], trim: [0.5, 0.46, 0.36], scale: 1.0,
  seed: 606, num: 'n31', slim: true, noEars: true,
  pal: { ARMOR3: { c: [0.5, 0.46, 0.36], r: 0.5, cls: 'PAINT', p1: 0.13, p2: 0.6 }, ARMOR2: { c: [0.105, 0.125, 0.11], r: 0.5, cls: 'PAINT', p1: 0.13, p2: 0.55 } },
  parts(k, c) {
    const { I, PI, SH, EL } = c;
    // ---- hooded head: cowl plates, one long telephoto eye, a short horn antenna
    k.bone(I.head);
    k.slot(S.ARMOR2).box([0, 1.728, -0.035], [0.1, 0.018, 0.115], { ch: 0.01, rot: [-0.16, 0, 0], top: [0.8, 0.9] });
    k.both(() => k.slot(S.ARMOR2).box([0.1, 1.64, -0.045], [0.011, 0.09, 0.1], { ch: 0.005, rot: [0, 0, 0.07] }));
    k.slot(S.ARMOR2).box([0, 1.63, -0.128], [0.09, 0.095, 0.011], { ch: 0.005 });
    k.slot(S.ARMOR2).box([0, 1.7, 0.075], [0.1, 0.012, 0.04], { ch: 0.005, rot: [0.42, 0, 0] });       // peak of the hood
    k.at([-0.045, 1.626, 0.092], [PI / 2, 0, 0], () => {
      k.slot(S.GUN).cyl([0, 0, 0], [0, 0.13, 0], 0.034, 0.042, { seg: 10, ch: 0.004 });
      k.slot(S.STEEL).ring([0, 0.13, 0], 0.041, 0.005, { seg: 10, sides: 5 });
      k.slot(S.LENS, EM.SENSOR).lathe([[0.037, 0.131], [0, 0.131]], { seg: 10 });
      k.slot(S.GUN).box([0.05, 0.05, 0], [0.012, 0.03, 0.014], { ch: 0.004 });
    });
    k.at([0.07, 1.7, -0.05], [-0.5, 0, -0.1], () => { k.slot(S.STEEL).cyl([0, 0, 0], [0, 0.3, 0], 0.005, 0.003, { seg: 5 }); k.slot(S.GLOW, EM.SENSOR).ball([0, 0.3, 0], 0.008, { seg: 6, rings: 4 }); });
    // ---- half-cape of overlapping plates off the left shoulder, a mantle over it
    k.bone(I.chest);
    k.slot(S.ARMOR2).box([0.13, 1.455, -0.02], [0.13, 0.016, 0.11], { ch: 0.008, rot: [0, 0, -0.24] });
    k.slot(S.ARMOR3).box([0.02, 1.47, -0.02], [0.055, 0.014, 0.1], { ch: 0.006 });
    for (let i = 0; i < 5; i++) {
      const x = 0.21 - i * 0.075, len = 0.3 + (i === 1 || i === 2 ? 0.06 : 0) - (i === 4 ? 0.07 : 0);
      k.at([x, 1.43, -0.125 - (i % 2) * 0.012], [0.2 + i * 0.015, 0, (2 - i) * -0.07], () => {
        k.slot(i % 2 ? S.ARMOR2 : S.ARMOR).box([0, -len, 0], [0.047, len, 0.007], { ch: 0.004, rot: [PI, 0, 0], top: [0.55, 1] });
        if (i === 1) k.slot(S.ARMOR).decal('sogeki', [0, -0.2, -0.0075], [0, 0, -1], [0, 1, 0], 0.085);
      });
    }
    for (let i = 0; i < 3; i++) k.at([0.245 + i * 0.012, 1.42 - i * 0.012, -0.05 + i * 0.06], [0.1 - i * 0.12, 0, 0.42], () => k.slot(i === 1 ? S.ARMOR2 : S.ARMOR).box([0, -0.2, 0], [0.008, 0.2, 0.045], { ch: 0.004, rot: [PI, 0, 0], top: [1, 0.6] }));
    // range mast on the power pack
    k.slot(S.GUN).box([-0.06, 1.39, -0.125], [0.018, 0.03, 0.018], { ch: 0.005 });
    k.slot(S.STEEL).cyl([-0.06, 1.41, -0.125], [-0.085, 1.98, -0.2], 0.0045, 0.0025, { seg: 5 });
    k.slot(S.GLOW, EM.SENSOR).ball([-0.085, 1.98, -0.2], 0.008, { seg: 6, rings: 4 });
    // spare cells on the right hip
    k.bone(I.hips);
    for (let i = 0; i < 2; i++) { k.slot(S.GUN).box([-0.135, 0.97 - i * 0.07, 0.02], [0.02, 0.028, 0.035], { ch: 0.006 }); k.slot(S.GLOW, EM.WEAPON).box([-0.1565, 0.97 - i * 0.07, 0.02], [0.002, 0.016, 0.02]); }
    // ---- the rifle: +Y is the bore, +Z is up when shouldered
    return c.mount(() => {
      k.slot(S.GUN).box([0, 0.14, 0], [0.026, 0.3, 0.054], { ch: 0.008 });                              // receiver
      k.slot(S.ARMOR).box([0, 0.22, 0.0], [0.03, 0.15, 0.04], { ch: 0.006 });
      k.slot(S.ARMOR).decal('n31', [0.0305, 0.22, 0], [1, 0, 0], [0, 0, 1], 0.06);
      k.slot(S.GLOW, EM.WEAPON).box([0, 0.3, 0.056], [0.018, 0.09, 0.005], { ch: 0.002 });               // charge cell
      k.slot(S.FRAME).cyl([0, 0.44, 0.015], [0, 1.5, 0.015], 0.017, 0.0135, { seg: 8 });                 // barrel
      k.slot(S.GUN).cyl([0, 0.44, 0.015], [0, 0.82, 0.015], 0.031, 0.027, { seg: 8, ch: 0.004 });         // jacket
      for (const s of [1, -1]) k.slot(S.VENT).box([s * 0.0315, 0.63, 0.015], [0.001, 0.15, 0.016]);
      for (const y of [0.95, 1.12, 1.29]) k.slot(S.GUN).cyl([0, y - 0.012, 0.015], [0, y + 0.012, 0.015], 0.021, 0.021, { seg: 8, ch: 0.003 });
      k.slot(S.HOT, EM.WEAPON).lathe([[0.016, 1.47], [0.03, 1.49], [0.03, 1.6], [0.02, 1.62], [0.02, 1.56]], { seg: 10, pos: [0, 0, 0.015] });   // muzzle brake
      k.slot(S.FRAME).lathe([[0.02, 1.56], [0, 1.56]], { seg: 10, pos: [0, 0, 0.015] });
      k.slot(S.GUN).box([0, -0.27, -0.035], [0.02, 0.16, 0.058], { ch: 0.01, top: [1, 0.7] });         // stock
      k.slot(S.RUBBER).box([0, -0.435, -0.035], [0.022, 0.008, 0.062], { ch: 0.003 });
      k.slot(S.ARMOR3).box([0, -0.22, 0.03], [0.018, 0.09, 0.012], { ch: 0.005 });                      // cheek rest
      k.slot(S.GUN).cyl([0, -0.02, 0.092], [0, 0.4, 0.092], 0.022, 0.027, { seg: 10, ch: 0.003 });       // scope
      k.slot(S.GUN).cyl([0, 0.36, 0.092], [0, 0.44, 0.092], 0.032, 0.034, { seg: 10, ch: 0.003 });
      k.at([0, 0.441, 0.092], null, () => k.slot(S.LENS, EM.SENSOR).lathe([[0.029, 0.0], [0, 0.0]], { seg: 10 }));
      for (const y of [0.06, 0.3]) k.slot(S.STEEL).box([0, y, 0.062], [0.012, 0.018, 0.012], { ch: 0.003 });
      k.slot(S.GUN).box([0, 0.06, -0.085], [0.017, 0.045, 0.035], { ch: 0.005 });                       // magazine
      k.slot(S.GUN).box([0, 0.86, -0.025], [0.014, 0.03, 0.02], { ch: 0.004 });                          // bipod yoke, legs folded forward
      for (const s of [1, -1]) k.slot(S.STEEL).cyl([s * 0.014, 0.86, -0.04], [s * 0.03, 1.22, -0.05], 0.006, 0.005, { seg: 5 });
      k.slot(S.GUN).box([0, 0.5, -0.03], [0.012, 0.04, 0.014], { ch: 0.004 });                           // sight laser
      k.slot(S.GLOW, EM.WEAPON).box([0, 0.542, -0.03], [0.006, 0.003, 0.006]);
      return { tip: [0, 1.6, 0.015], base: [0, 0.2, 0] };
    });
  },
  init(m) { m.gripLocal = [0, 0.62, 0.0]; },
};
