// 自爆蜂 "Hachi" — loitering munition: a wasp-striped dart with a glowing warhead band, three swept fins and one thruster.
// One shared geometry + material set, one bone. Local frame: +Z = nose.
import { Kit } from './mech_geo.js';
import { S, EM, makeMechSet, mechMesh, MechInst } from './mech_mat.js';

const GLOW = [1.0, 0.28, 0.1];
const PAL = {
  ARMOR: { c: [0.09, 0.09, 0.1], r: 0.4, cls: 'PAINT', p1: 0.12, p2: 0.5 },
  ARMOR2: { c: [0.78, 0.55, 0.07], r: 0.45, cls: 'PAINT', p1: 0.12, p2: 0.6 },
  HAZARD: { c: [0.85, 0.6, 0.06], r: 0.5, cls: 'HAZARD', p1: 0.05, p2: 0.5 },
  STEEL: { c: [0.62, 0.63, 0.65], r: 0.26, m: 1, cls: 'METAL', p1: 0.1 },
  GUN: { c: [0.2, 0.2, 0.22], r: 0.42, m: 1, cls: 'METAL', p1: 0.1 },
  CORE: { c: [0.05, 0.02, 0.02], r: 0.3, cls: 'CORE', e: [3.6, 0.7, 0.25] },
  LENS: { c: [0.015, 0.015, 0.02], r: 0.05, cls: 'LENS', e: [3.6, 0.6, 0.25] },
  GLOW2: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: [0.6, 1.6, 3.4] },
  HOT: { c: [0.5, 0.48, 0.46], r: 0.36, m: 1, cls: 'HOT', e: [2.2, 0.8, 0.3] },
};
let shared = null;

function build() {
  const k = new Kit(41), PI = Math.PI;
  k.at(null, [PI / 2, 0, 0], () => {
    k.slot(S.HOT, EM.THRUST).lathe([[0.045, -0.3], [0.066, -0.28], [0.07, -0.17]], { seg: 10 });
    k.slot(S.GLOW2, EM.THRUST).lathe([[0, -0.27], [0.05, -0.27]], { seg: 10 });
    k.slot(S.GUN).lathe([[0.07, -0.17], [0.086, -0.15], [0.086, -0.1], [0.078, -0.09]], { seg: 12 });
    k.slot(S.HAZARD).lathe([[0.078, -0.09], [0.118, -0.02], [0.126, 0.08], [0.112, 0.15]], { seg: 14 });   // wasp-striped body
    k.slot(S.STEEL).ring([0, 0.15, 0], 0.112, 0.01, { seg: 14, sides: 5 });
    k.slot(S.CORE, EM.CORE).lathe([[0.108, 0.155], [0.112, 0.19], [0.094, 0.245]], { seg: 14, smooth: true });   // warhead band
    k.slot(S.STEEL).ring([0, 0.245, 0], 0.094, 0.008, { seg: 14, sides: 5 });
    k.slot(S.ARMOR).lathe([[0.092, 0.25], [0.07, 0.33], [0.03, 0.42]], { seg: 12 });
    k.slot(S.STEEL).lathe([[0.03, 0.42], [0.012, 0.52], [0, 0.56]], { seg: 8 });                            // contact spike
  });
  // seeker eye under the nose
  k.at([0, -0.075, 0.3], [PI / 2 + 0.55, 0, 0], () => { k.slot(S.GUN).cyl([0, -0.01, 0], [0, 0.03, 0], 0.034, 0.03, { seg: 8, ch: 0.004 }); k.slot(S.LENS, EM.SENSOR).lathe([[0.024, 0.031], [0, 0.031]], { seg: 8 }); });
  // three swept fins with stinger tips
  for (let i = 0; i < 3; i++) k.at(null, [0, 0, i * PI * 2 / 3 + PI / 2], () => {
    k.slot(S.ARMOR).prism([[0.07, 0.06], [0.3, -0.16], [0.33, -0.3], [0.08, -0.12]], 0.02, { ch: 0.006, rot: [0, 0, PI / 2] });
    k.slot(S.ARMOR2).prism([[0.2, -0.085], [0.3, -0.17], [0.325, -0.28], [0.21, -0.21]], 0.024, { ch: 0.005, rot: [0, 0, PI / 2] });
    k.slot(S.STEEL).prism([[0.3, -0.16], [0.345, -0.3], [0.37, -0.44], [0.33, -0.3]], 0.012, { ch: 0.003, rot: [0, 0, PI / 2] });
    k.slot(S.GUN).box([0, 0.105, -0.04], [0.016, 0.03, 0.07], { ch: 0.006 });
  });
  k.slot(S.ARMOR).decal('hachi', [0, 0.079, 0.34], [0, 0.97, 0.25], [0, -0.25, 0.97], 0.07);
  return k.build();
}

export function prewarmBit() { if (!shared) shared = { geo: build(), set: makeMechSet({ palette: PAL, glow: GLOW, detail: 4 }) }; return shared; }
// -> { group, mesh, inst, bone }
export function makeBitModel() {
  prewarmBit();
  const group = new THREE.Group(), bone = new THREE.Bone();
  group.add(bone);
  const mesh = mechMesh(shared.geo, shared.set, [bone]);
  const inst = new MechInst(); inst.attach(mesh);
  group.add(mesh);
  return { group, mesh, inst, bone };
}
