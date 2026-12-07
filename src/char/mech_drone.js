// Lunarian picket drone "Tsukimi": an armoured sensor pod on four ducted lifters. One shared geometry + material set.
import { Kit } from './mech_geo.js';
import { S, EM, makeMechSet, mechMesh, MechInst } from './mech_mat.js';

const GLOW = [0.3, 0.9, 1.0];
const PAL = {
  ARMOR: { c: [0.7, 0.72, 0.76], r: 0.36, cls: 'PAINT', p1: 0.2, p2: 0.5 },
  ARMOR2: { c: [0.09, 0.105, 0.15], r: 0.42, cls: 'PAINT', p1: 0.2, p2: 0.55 },
  GUN: { c: [0.2, 0.2, 0.22], r: 0.42, m: 1, cls: 'METAL', p1: 0.1 },
  STEEL: { c: [0.62, 0.63, 0.65], r: 0.28, m: 1, cls: 'METAL', p1: 0.1 },
  LENS: { c: [0.015, 0.015, 0.02], r: 0.05, cls: 'LENS', e: GLOW.map((v) => v * 3.6) },
  GLOW: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: GLOW.map((v) => v * 3.0) },
  GLOW2: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: [0.5, 1.5, 3.4] },
  HAZARD: { c: [0.85, 0.6, 0.06], r: 0.5, cls: 'HAZARD', p1: 0.035, p2: 0.6 },
};
let shared = null;

function build() {
  const k = new Kit(21), PI = Math.PI;
  // ---- hull: a faceted pod with a dark machinery belt
  k.slot(S.ARMOR);
  k.lathe([[0, -0.255], [0.13, -0.255], [0.3, -0.07], [0.325, -0.045]], { seg: 16 });
  k.lathe([[0.325, 0.045], [0.3, 0.09], [0.15, 0.25], [0.11, 0.262], [0, 0.262]], { seg: 16 });
  k.slot(S.GUN).lathe([[0.325, -0.045], [0.338, -0.035], [0.338, 0.035], [0.325, 0.045]], { seg: 16 });
  k.slot(S.STEEL).ring([0, 0.262, 0], 0.11, 0.008, { seg: 16, sides: 5 });
  // side access plates (flat faces for markings)
  k.both((m) => {
    k.slot(S.ARMOR2).box([0.338, 0.0, -0.03], [0.014, 0.075, 0.13], { ch: 0.006 });
    k.slot(S.ARMOR2).decal(m > 0 ? 'n07' : 'crest', [0.353, 0.0, -0.03], [1, 0, 0], [0, 1, 0], m > 0 ? 0.12 : 0.1);
    k.slot(S.HAZARD).box([0.338, -0.09, -0.03], [0.012, 0.012, 0.13], { ch: 0.003 });
  });
  // ---- main sensor: housing, bezel, lens (looks along +Z)
  k.at(null, [PI / 2, 0, 0], () => {
    k.slot(S.GUN).lathe([[0.2, 0.16], [0.2, 0.29], [0.17, 0.335], [0.135, 0.345], [0.135, 0.33]], { seg: 16 });
    k.slot(S.STEEL).ring([0, 0.345, 0], 0.135, 0.012, { seg: 16, sides: 5 });
    k.slot(S.LENS, EM.SENSOR).lathe([[0.128, 0.335], [0, 0.335]], { seg: 16 });
    // shutter vanes above the eye
    k.slot(S.ARMOR).box([0, 0.3, -0.19], [0.17, 0.05, 0.022], { ch: 0.008, rot: [0.35, 0, 0] });
  });
  // secondary optics either side of the eye
  k.both(() => {
    k.at([0.215, 0.085, 0.2], [PI / 2 - 0.25, 0, -0.75], () => {
      k.slot(S.GUN).cyl([0, 0, 0], [0, 0.075, 0], 0.045, 0.04, { seg: 10, ch: 0.006 });
      k.slot(S.LENS, EM.SENSOR).lathe([[0.03, 0.077], [0, 0.077]], { seg: 10 });
    });
  });
  // ---- four lift ducts on stub arms
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + i * PI / 2;
    k.at(null, [0, -a, 0], () => {
      k.slot(S.GUN).box([0.34, -0.02, 0], [0.06, 0.028, 0.045], { ch: 0.008 });
      k.at([0.455, -0.035, 0], null, () => {
        k.slot(S.ARMOR).lathe([[0.085, -0.075], [0.1, -0.06], [0.1, 0.05], [0.088, 0.065]], { seg: 12 });
        k.slot(S.FRAME).lathe([[0.088, 0.065], [0.075, 0.05], [0.075, -0.06], [0.085, -0.075]], { seg: 12 });
        k.slot(S.VENT).lathe([[0.078, 0.04], [0, 0.04]], { seg: 12 });
        k.slot(S.GLOW2, EM.THRUST).lathe([[0, -0.05], [0.076, -0.05]], { seg: 12 });
        k.slot(S.STEEL).ball([0, 0.04, 0], 0.022, { seg: 8, rings: 4, cut: 0.5 });
      });
      // stabiliser blade under the duct
      k.at([0.44, -0.11, 0], [PI / 2, 0, 0], () => {
        k.slot(S.ARMOR2).prism([[-0.07, 0], [0.06, 0], [0.035, 0.3], [-0.01, 0.34]], 0.02, { ch: 0.005 });
        k.slot(S.STEEL).prism([[-0.012, 0.3], [0.036, 0.3], [0.0, 0.4]], 0.012, { ch: 0.003 });
      });
      // feed hose from the hull to the duct
      k.slot(S.RUBBER).tube([[0.25, -0.16, 0.03], [0.33, -0.15, 0.05], [0.4, -0.1, 0.04]], 0.012, { seg: 6, smooth: 3 });
    });
  }
  // ---- antenna blades (the unit's rabbit ears), lit tips
  k.both(() => {
    k.at([0.115, 0.24, -0.06], [-0.3, 0, -0.26], () => {
      k.slot(S.GUN).cyl([0, 0, 0], [0, 0.05, 0], 0.03, 0.024, { seg: 8, ch: 0.004 });
      k.slot(S.ARMOR).box([0, 0.24, 0], [0.012, 0.2, 0.036], { ch: 0.005, top: [0.7, 0.45] });
      k.slot(S.GLOW, EM.SENSOR).box([0, 0.455, 0], [0.01, 0.022, 0.018], { ch: 0.004 });
    });
  });
  // ---- belly: down-looking camera ball and a warning label
  k.slot(S.GUN).ball([0, -0.255, 0.02], 0.075, { seg: 12, rings: 5 });
  k.at([0, -0.255, 0.02], [PI, 0, 0], () => k.slot(S.LENS, EM.SENSOR).lathe([[0.04, 0.071], [0, 0.071]], { seg: 10 }));
  k.slot(S.ARMOR).decal('serial', [0, 0.21, -0.19], [0, 0.72, -0.69], [0, 0.69, 0.72], 0.11);
  k.slot(S.ARMOR).decal('caution', [0.17, 0.2, 0.09], [0.6, 0.72, 0.33], [-0.3, 0.69, -0.2], 0.085);
  return k.build();
}

export function prewarmDrone() { if (!shared) shared = { geo: build(), set: makeMechSet({ palette: PAL, glow: GLOW }) }; return shared; }

// -> { group, mesh, inst }  (inst.uniforms: uFlash, uDissolve, uCharge, uEmis)
export function makeDroneModel() {
  prewarmDrone();
  const group = new THREE.Group(), bone = new THREE.Bone();
  group.add(bone);
  const mesh = mechMesh(shared.geo, shared.set, [bone]);
  const inst = new MechInst(); inst.attach(mesh);
  group.add(mesh);
  return { group, mesh, inst, bone };
}
