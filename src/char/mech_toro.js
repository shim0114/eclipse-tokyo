// 結界灯籠 "Tourou" — barrier projector in the shape of a stone lantern: hexagonal roof with upturned eaves and a gilt
// jewel, a fire box whose six windows are the barrier core, a platform, a short post over one lift thruster, and an
// emitter ring that turns around it. Bones: body, ring. Hovers. One shared geometry + material set.
import { Kit } from './mech_geo.js';
import { S, EM, makeMechSet, mechMesh, MechInst } from './mech_mat.js';

const GLOW = [0.3, 0.95, 1.0];
const PAL = {
  ARMOR: { c: [0.2, 0.3, 0.27], r: 0.5, cls: 'PAINT', p1: 0.3, p2: 0.75 },          // verdigris bronze
  ARMOR2: { c: [0.07, 0.08, 0.09], r: 0.45, cls: 'PAINT', p1: 0.3, p2: 0.5 },
  ARMOR3: { c: [0.55, 0.08, 0.05], r: 0.42, cls: 'PAINT', p1: 0.3, p2: 0.55 },
  STEEL: { c: [0.62, 0.63, 0.65], r: 0.28, m: 1, cls: 'METAL', p1: 0.1 },
  GUN: { c: [0.2, 0.2, 0.22], r: 0.42, m: 1, cls: 'METAL', p1: 0.1 },
  GOLD: { c: [0.86, 0.62, 0.28], r: 0.28, m: 1, cls: 'METAL' },
  CORE: { c: [0.02, 0.04, 0.05], r: 0.3, cls: 'CORE', e: [0.8, 2.6, 3.0] },
  GLOW: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: [0.8, 2.6, 3.0] },
  GLOW2: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: [0.5, 1.5, 3.4] },
  LENS: { c: [0.015, 0.015, 0.02], r: 0.05, cls: 'LENS', e: [1.0, 3.0, 3.4] },
  HOT: { c: [0.5, 0.48, 0.46], r: 0.36, m: 1, cls: 'HOT', e: [0.6, 1.6, 3.0] },
  HAZARD: { c: [0.85, 0.6, 0.06], r: 0.5, cls: 'HAZARD', p1: 0.06, p2: 0.6 },
};
let shared = null;

function build() {
  const k = new Kit(53), PI = Math.PI, H6 = { seg: 6 };
  k.bone(0);
  // ---- roof: underside, eave, slope, cap — six-sided, with upturned corner ribs
  k.slot(S.ARMOR3).lathe([[0.24, 0.4], [0.58, 0.34]], H6);
  k.slot(S.ARMOR2).lathe([[0.58, 0.34], [0.62, 0.36], [0.6, 0.4]], H6);
  k.slot(S.ARMOR).lathe([[0.6, 0.4], [0.34, 0.56], [0.14, 0.68], [0.1, 0.7]], H6);
  k.slot(S.GUN).lathe([[0.1, 0.7], [0.11, 0.74], [0.07, 0.78], [0, 0.78]], { seg: 12 });
  k.slot(S.GOLD).ball([0, 0.85, 0], 0.075, { seg: 12, rings: 6, scale: [1, 1.25, 1] });
  k.slot(S.GOLD).cyl([0, 0.92, 0], [0, 1.02, 0], 0.012, 0.004, { seg: 6 });
  for (let i = 0; i < 6; i++) {
    const a = i * PI / 3;
    k.at(null, [0, -a, 0], () => {
      k.slot(S.ARMOR2).box([0.38, 0.535, 0], [0.26, 0.016, 0.02], { ch: 0.006, rot: [0, 0, -0.51] });      // hip rib
      k.slot(S.GOLD).box([0.64, 0.43, 0], [0.05, 0.012, 0.016], { ch: 0.005, rot: [0, 0, 0.75] });         // upturned tip
      // fire box: corner post, then the window to its left
      k.slot(S.ARMOR2).box([0.27, 0.19, 0], [0.022, 0.2, 0.022], { ch: 0.006 });
    });
    k.at(null, [0, -(a + PI / 6), 0], () => {
      k.slot(S.CORE, EM.CORE).box([0.222, 0.2, 0], [0.004, 0.17, 0.11]);
      k.slot(S.ARMOR2).box([0.228, 0.2, 0], [0.004, 0.012, 0.115]);                                       // muntin
      k.slot(S.ARMOR2).box([0.228, 0.2, 0], [0.004, 0.175, 0.008]);
      if (i % 2 === 0) k.slot(S.ARMOR).decal(i === 0 ? 'crest' : i === 2 ? 'kekkai' : 'n13', [0.413, 0.5, 0], [0.52, 0.85, 0], [-0.85, 0.52, 0], i === 0 ? 0.13 : 0.16);
      k.slot(S.ARMOR).box([0.315, -0.06, 0], [0.006, 0.04, 0.12], { ch: 0.003 });
      if (i % 2 === 1) k.slot(S.ARMOR).decal('caution', [0.3215, -0.06, 0], [1, 0, 0], [0, 1, 0], 0.13);
    });
  }
  k.slot(S.GUN).lathe([[0.2, 0.0], [0.3, 0.0], [0.3, 0.02], [0.2, 0.02]], H6);
  k.slot(S.GUN).lathe([[0.2, 0.38], [0.3, 0.38], [0.3, 0.4], [0.24, 0.4]], H6);
  // ---- platform and post
  k.slot(S.ARMOR).lathe([[0.16, -0.12], [0.36, -0.1], [0.38, -0.06], [0.38, -0.02], [0.3, 0.0]], H6);
  k.slot(S.HAZARD).lathe([[0.385, -0.06], [0.385, -0.02]], H6);
  k.slot(S.ARMOR2).lathe([[0.1, -0.5], [0.13, -0.46], [0.11, -0.3], [0.16, -0.12]], { seg: 12 });
  k.slot(S.STEEL).ring([0, -0.3, 0], 0.115, 0.012, { seg: 12, sides: 5 });
  k.slot(S.HOT, EM.THRUST).lathe([[0.075, -0.64], [0.1, -0.62], [0.1, -0.5]], { seg: 12 });
  k.slot(S.GLOW2, EM.THRUST).lathe([[0, -0.6], [0.076, -0.6]], { seg: 12 });
  for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + 0.3; k.piston([Math.cos(a) * 0.3, -0.1, Math.sin(a) * 0.3], [Math.cos(a) * 0.12, -0.42, Math.sin(a) * 0.12], 0.014); }
  // mortar tube on the back of the platform
  k.at([0, -0.02, -0.34], [-0.5, 0, 0], () => {
    k.slot(S.GUN).cyl([0, -0.08, 0], [0, 0.3, 0], 0.06, 0.055, { seg: 10, ch: 0.008 });
    k.slot(S.HOT, EM.WEAPON).lathe([[0.055, 0.3], [0.066, 0.31], [0.066, 0.36], [0.05, 0.37], [0.05, 0.3]], { seg: 10 });
    k.slot(S.FRAME).lathe([[0.05, 0.3], [0, 0.3]], { seg: 10 });
  });
  // ---- emitter ring: a hoop around the fire box carrying three projector blades
  k.bone(1);
  k.slot(S.STEEL).ring([0, 0, 0], 0.72, 0.016, { seg: 30, sides: 5 });
  for (let i = 0; i < 3; i++) k.at(null, [0, -i * PI * 2 / 3, 0], () => {
    k.slot(S.GUN).box([0.72, 0, 0], [0.04, 0.045, 0.06], { ch: 0.012 });
    k.slot(S.ARMOR).prism([[-0.05, 0], [0.05, 0], [0.03, 0.34], [0, 0.42], [-0.03, 0.34]], 0.022, { ch: 0.006, rot: [-PI / 2, 0, 0], pos: [0.74, -0.04, 0] });
    k.slot(S.GLOW, EM.WEAPON).box([0.752, -0.22, 0], [0.003, 0.13, 0.012]);
    k.slot(S.LENS, EM.WEAPON).box([0.763, 0, 0], [0.003, 0.03, 0.04]);
    k.slot(S.GOLD).box([0.72, 0.055, 0], [0.03, 0.01, 0.045], { ch: 0.004 });
  });
  return k.build();
}

export function prewarmToro() { if (!shared) shared = { geo: build(), set: makeMechSet({ palette: PAL, glow: GLOW, detail: 2.4 }) }; return shared; }
// -> { group, mesh, inst, body, ring }
export function makeToroModel() {
  prewarmToro();
  const group = new THREE.Group(), body = new THREE.Bone(), ring = new THREE.Bone();
  group.add(body); body.add(ring); ring.position.set(0, 0.16, 0);
  const mesh = mechMesh(shared.geo, shared.set, [body, ring]);
  const inst = new MechInst(); inst.attach(mesh);
  group.add(mesh);
  return { group, mesh, inst, body, ring };
}
