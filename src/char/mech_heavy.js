// 重装機 "Kongou" — siege android, half as tall again as a soldier. A body of its own on a broad-shouldered rig: barrel
// torso with a reactor port, a small head sunk behind a collar, twin exhaust stacks, ram-driven limbs, and a rocket maul.
import { S, EM } from './mech_mat.js';

// Bring the support knuckles around the grip in forearm space. The palm
// can slide along the driver during the wind-up. Release when the authored
// wrist moves off the handle, without steering either IK chain.
const contact = new THREE.Matrix4(), basis = new THREE.Matrix4();
const inward = new THREE.Vector3(), across = new THREE.Vector3(), along = new THREE.Vector3(0,-1,0);
const turn = new THREE.Quaternion();
const palm = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1), Math.atan2(.054,.036));
const smooth = x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)};
function supportHand(m, dt) {
  const wrist = m.rig.b('handL');
  contact.copy(wrist.parent.matrixWorld).invert().multiply(m.weapon.matrixWorld);
  inward.copy(wrist.position).applyMatrix4(basis.copy(contact).invert());
  const radius = Math.hypot(inward.x,inward.z);
  const follow = smooth((inward.y-.075)/.11)*smooth((.51-inward.y)/.07)
               * smooth((radius-.015)/.026)*smooth((.136-radius)/.055);
  if (follow>.001) {
    inward.set(-inward.x,0,-inward.z).normalize();
    across.crossVectors(along,inward);
    contact.multiply(basis.makeBasis(inward,across,along));
    turn.setFromRotationMatrix(contact).multiply(palm);
    // Fade before the two rotation arcs swap sign during release.
    const arc = Math.abs(wrist.quaternion.dot(turn));
    wrist.quaternion.slerp(turn,follow*smooth((arc-.37)/.33));
  }
  // A speed limit in forearm space prevents the wrist snapping as it
  // catches the handle, even on a fast, low-frame-rate transition.
  if (dt>0) wrist.quaternion.copy(m.gripAlignment.rotateTowards(wrist.quaternion,dt*12));
  else m.gripAlignment.copy(wrist.quaternion);
  wrist.updateMatrixWorld(true);
}

export const HEAVY = {
  armor: [0.34, 0.3, 0.22], joint: [0.1, 0.1, 0.11], glow: [1.0, 0.3, 0.1], trim: [0.12, 0.12, 0.14], scale: 1.42,
  seed: 808, num: 'n02', detail: 2.4,
  def: { shoulderW: 0.27, hipW: 0.115, upperArm: 0.3, foreArm: 0.29, armAngle: 54 },
  pal: {
    ARMOR: { c: [0.36, 0.31, 0.2], r: 0.46, cls: 'PAINT', p1: 0.11, p2: 0.7 },
    ARMOR2: { c: [0.1, 0.1, 0.115], r: 0.45, cls: 'PAINT', p1: 0.11, p2: 0.6 },
    ARMOR3: { c: [0.55, 0.12, 0.05], r: 0.42, cls: 'PAINT', p1: 0.11, p2: 0.6 },
    HAZARD: { c: [0.85, 0.6, 0.06], r: 0.5, cls: 'HAZARD', p1: 0.045, p2: 0.6 },
    HOT: { c: [0.5, 0.48, 0.46], r: 0.36, m: 1, cls: 'HOT', e: [2.6, 0.8, 0.2] },
    CORE: { c: [0.05, 0.02, 0.02], r: 0.3, cls: 'CORE', e: [3.4, 1.0, 0.3] },
  },
  build(k, c) {
    const { I, PI, SH, EL, WR, HP, KN, AN } = c;
    // ------------------------------------------------ pelvis
    k.bone(I.hips);
    k.slot(S.GUN).box([0, 0.955, 0], [0.165, 0.075, 0.112], { ch: 0.03 });
    k.slot(S.ARMOR).box([0, 0.9, 0.112], [0.07, 0.1, 0.024], { ch: 0.01, top: [1.7, 1] });
    k.slot(S.HAZARD).box([0, 1.0, 0.118], [0.12, 0.014, 0.022], { ch: 0.004 });
    k.slot(S.ARMOR).box([0, 0.94, -0.115], [0.13, 0.08, 0.02], { ch: 0.01 });
    k.both(() => {
      k.slot(S.STEEL).ball([0.125, 0.92, 0], 0.088, { seg: 12, rings: 6 });
      k.slot(S.ARMOR).box([0.215, 0.9, 0.0], [0.022, 0.125, 0.1], { ch: 0.012, rot: [0, 0, -0.2], top: [1, 0.85] });
      k.slot(S.ARMOR).decal('arrow', [0.2395, 0.9, 0], [0.98, 0.2, 0], [0, -1, 0], 0.07);
      k.slot(S.RUBBER).tube([[0.07, 1.0, 0.1], [0.11, 0.95, 0.125], [0.13, 0.9, 0.09]], 0.014, { seg: 5, smooth: 3 });
    });
    // ------------------------------------------------ waist: bellows and rams
    k.bone(I.spine);
    k.slot(S.RUBBER).lathe([[0, 0.99], [0.12, 0.99], [0.136, 1.03], [0.124, 1.11], [0.14, 1.19], [0, 1.19]], { seg: 14, scale: [1, 1, 0.86] });
    k.both(() => { k.piston([0.115, 1.0, -0.075], [0.125, 1.2, -0.085], 0.015); k.piston([0.125, 1.0, 0.06], [0.135, 1.2, 0.07], 0.012); });
    // ------------------------------------------------ chest: a faceted barrel, reactor port, collar
    k.bone(I.chest);
    const sec = (y, hw, hz, cc) => [[-hw + cc, y, hz], [hw - cc, y, hz], [hw, y, hz - cc], [hw, y, -hz + cc], [hw - cc, y, -hz], [-hw + cc, y, -hz], [-hw, y, -hz + cc], [-hw, y, hz - cc]];
    k.slot(S.ARMOR2).hull([...sec(1.18, 0.2, 0.14, 0.05), ...sec(1.3, 0.3, 0.18, 0.07), ...sec(1.46, 0.31, 0.17, 0.07), ...sec(1.54, 0.22, 0.12, 0.05)]);
    k.slot(S.ARMOR).box([0, 1.36, 0.165], [0.2, 0.11, 0.035], { ch: 0.018, top: [0.9, 0.8] });                 // breastplate
    k.slot(S.ARMOR).decal('n02', [0.12, 1.4, 0.2005], [0, 0, 1], [0, 1, 0], 0.09);
    k.slot(S.ARMOR).decal('juusou', [-0.11, 1.405, 0.2005], [0, 0, 1], [0, 1, 0], 0.12);
    k.at([0, 1.32, 0.2], [PI / 2, 0, 0], () => {
      k.slot(S.STEEL).lathe([[0.075, 0.0], [0.075, 0.012], [0.058, 0.014], [0.058, 0.004]], { seg: 14 });
      k.slot(S.CORE, EM.CORE).lathe([[0.058, 0.006], [0, 0.006]], { seg: 14 });
    });
    k.slot(S.HAZARD).box([0, 1.215, 0.15], [0.15, 0.018, 0.02], { ch: 0.005 });
    k.slot(S.ARMOR3).box([0, 1.5, 0.11], [0.16, 0.03, 0.06], { ch: 0.014, rot: [-0.5, 0, 0] });                 // collar plate
    k.both(() => {
      k.slot(S.ARMOR3).box([0.2, 1.52, 0.0], [0.03, 0.05, 0.11], { ch: 0.012, rot: [0, 0, 0.3] });               // collar wings
      k.slot(S.VENT).box([0.312, 1.36, -0.02], [0.003, 0.07, 0.08]);
      // exhaust stacks: the silhouette above the shoulders
      k.at([0.15, 1.4, -0.19], [-0.2, 0, 0.12], () => {
        k.slot(S.GUN).cyl([0, -0.06, 0], [0, 0.12, 0], 0.05, 0.045, { seg: 10, ch: 0.008 });
        k.slot(S.HOT, EM.THRUST).cyl([0, 0.12, 0], [0, 0.46, 0], 0.04, 0.046, { seg: 10, caps: [false, false] });
        k.slot(S.FRAME).lathe([[0.046, 0.46], [0.034, 0.46], [0.034, 0.16], [0, 0.16]], { seg: 10 });
        k.slot(S.STEEL).ring([0, 0.3, 0], 0.046, 0.006, { seg: 10, sides: 5 });
      });
      k.slot(S.FRAME).cyl([0.2, 1.41, -0.012], [0.3, 1.41, -0.012], 0.07, 0.07, { seg: 12 });                   // shoulder trunnion
    });
    k.slot(S.GUN).box([0, 1.33, -0.185], [0.17, 0.13, 0.05], { ch: 0.02 });                                     // reactor pack
    k.slot(S.VENT).box([0, 1.38, -0.2365], [0.12, 0.05, 0.003]);
    k.slot(S.GUN).decal('danger', [0, 1.27, -0.2365], [0, 0, -1], [0, 1, 0], 0.2, { base: S.ARMOR2 });
    // ------------------------------------------------ head: a sensor dome sunk behind the collar
    k.bone(I.neck);
    k.slot(S.RUBBER).cyl([0, 1.44, -0.012], [0, 1.54, 0.0], 0.06, 0.055, { seg: 10 });
    k.bone(I.head);
    k.slot(S.ARMOR2).box([0, 1.6, 0.0], [0.075, 0.062, 0.085], { ch: 0.028, top: [0.75, 0.8] });
    k.slot(S.GUN).box([0, 1.585, 0.075], [0.06, 0.03, 0.02], { ch: 0.008 });
    k.slot(S.GLOW, EM.SENSOR).box([0, 1.588, 0.0965], [0.048, 0.008, 0.003]);
    k.slot(S.ARMOR3).box([0, 1.665, 0.02], [0.02, 0.012, 0.07], { ch: 0.005 });
    k.both(() => k.at([0.079, 1.6, 0.03], [0, 0, -PI / 2], () => k.slot(S.LENS, EM.SENSOR).lathe([[0.016, 0.0005], [0, 0.0005]], { seg: 8 })));
    // ------------------------------------------------ limbs (left modelled, mirrored)
    k.both((m) => {
      const sd = m > 0 ? 'L' : 'R';
      k.bone(I['uarm' + sd]);
      k.slot(S.STEEL).ball(SH, 0.1, { seg: 12, rings: 6 });
      k.along(SH, EL, (L) => {
        k.slot(S.FRAME).cyl([0, 0.04, 0], [0, L - 0.01, 0], 0.055, 0.05, { seg: 10 });
        k.slot(m > 0 ? S.ARMOR3 : S.ARMOR).box([-0.07, 0.03, 0], [0.065, 0.12, 0.125], { ch: 0.03, top: [0.7, 0.8] });   // pauldron
        k.slot(S.HAZARD).box([-0.085, -0.075, 0], [0.05, 0.014, 0.128], { ch: 0.004 });
        k.slot(m > 0 ? S.ARMOR3 : S.ARMOR).decal(m > 0 ? 'crest' : 'n02', [-0.1365, 0.03, 0], [-1, 0.04, 0], [0, -1, 0], 0.13);
        k.slot(S.ARMOR2).box([0.0, 0.2, 0], [0.066, 0.075, 0.07], { ch: 0.018 });
        k.piston([0.06, 0.06, -0.05], [0.05, L - 0.03, -0.045], 0.014);
      });
      k.bone(I['farm' + sd]);
      k.along(EL, WR, (L) => {
        k.slot(S.STEEL).cyl([0, 0, -0.075], [0, 0, 0.075], 0.062, 0.062, { seg: 12, ch: 0.008 });
        k.slot(S.FRAME).cyl([0, 0.02, 0], [0, L - 0.015, 0], 0.046, 0.042, { seg: 8 });
        k.slot(S.ARMOR).box([-0.008, 0.15, 0], [0.078, 0.115, 0.082], { ch: 0.02, top: [0.85, 0.85] });           // gauntlet
        k.slot(S.HAZARD).box([-0.008, 0.045, 0], [0.08, 0.012, 0.084], { ch: 0.004 });
        k.slot(S.ARMOR).decal('caution', [-0.0865, 0.16, 0], [-1, 0, 0], [0, -1, 0], 0.1);
        k.piston([0.07, 0.03, 0.04], [0.06, L - 0.04, 0.035], 0.012);
        k.slot(S.GUN).cyl([0, L - 0.04, 0], [0, L - 0.004, 0], 0.052, 0.052, { seg: 10, ch: 0.006 });
      });
      k.bone(I['hand' + sd]);
      k.along(WR, [WR[0] + 0.07, WR[1] - 0.09, WR[2]], () => {
        k.slot(S.GUN).box([0, 0.06, 0], [0.044, 0.06, 0.056], { ch: 0.014 });
        k.slot(S.ARMOR2).box([-0.04, 0.065, 0], [0.014, 0.05, 0.06], { ch: 0.006 });
        k.slot(S.FRAME).box([0.034, 0.095, 0.004], [0.024, 0.038, 0.052], { ch: 0.01 });
      });
      k.bone(I['thigh' + sd]);
      k.along(HP, KN, (L) => {
        k.slot(S.FRAME).cyl([0, 0.02, 0], [0, L - 0.02, 0], 0.075, 0.062, { seg: 10 });
        k.slot(S.ARMOR).box([0, 0.2, 0.045], [0.092, 0.15, 0.06], { ch: 0.022, top: [0.8, 0.9] });
        k.slot(S.ARMOR).box([-0.088, 0.2, -0.01], [0.024, 0.135, 0.08], { ch: 0.01 });
        k.slot(S.ARMOR).decal('script', [-0.1125, 0.22, -0.01], [-1, 0, 0], [0, 0, 1], 0.12);
        k.slot(S.ARMOR2).box([0, 0.2, -0.07], [0.075, 0.125, 0.032], { ch: 0.012, top: [0.8, 1] });
        k.piston([0.072, 0.06, -0.04], [0.06, L - 0.05, -0.036], 0.013);
      });
      k.bone(I['shin' + sd]);
      k.along(KN, AN, (L) => {
        k.slot(S.STEEL).cyl([-0.085, 0, 0], [0.085, 0, 0], 0.068, 0.068, { seg: 12, ch: 0.008 });
        k.slot(S.ARMOR3).box([0, -0.005, 0.078], [0.06, 0.07, 0.022], { ch: 0.012, top: [0.8, 1] });               // knee cap
        k.slot(S.FRAME).cyl([0, 0.03, 0], [0, L - 0.02, 0], 0.056, 0.048, { seg: 8 });
        k.slot(S.ARMOR).box([0, 0.2, 0.04], [0.082, 0.165, 0.056], { ch: 0.018, top: [0.75, 0.8] });
        k.slot(S.ARMOR2).box([0, 0.16, -0.06], [0.066, 0.11, 0.045], { ch: 0.014, top: [0.7, 0.8] });
        k.slot(S.HAZARD).box([0, 0.34, 0.04], [0.064, 0.012, 0.047], { ch: 0.004 });
        k.piston([0.036, 0.27, -0.075], [0.026, L - 0.03, -0.055], 0.011); k.piston([-0.036, 0.27, -0.075], [-0.026, L - 0.03, -0.055], 0.011);
        k.slot(S.STEEL).ball([0, L, 0], 0.055, { seg: 8, rings: 5 });
      });
      k.bone(I['foot' + sd]);
      k.slot(S.GUN).box([0.092, 0.04, 0.035], [0.07, 0.036, 0.14], { ch: 0.014 });
      k.slot(S.RUBBER).box([0.092, 0.008, 0.035], [0.073, 0.008, 0.145], { ch: 0.003 });
      k.slot(S.ARMOR).box([0.092, 0.064, 0.15], [0.066, 0.04, 0.045], { ch: 0.016 });
      k.slot(S.ARMOR).box([0.092, 0.1, 0.04], [0.056, 0.024, 0.07], { ch: 0.01, rot: [0.35, 0, 0] });
      k.slot(S.GUN).box([0.092, 0.055, -0.095], [0.05, 0.05, 0.03], { ch: 0.01 });
    });
    // ------------------------------------------------ rocket maul, rigid in the right hand (+Y along the haft)
    return c.mount(() => {
      k.slot(S.RUBBER).cyl([0, -0.2, 0], [0, 0.2, 0], 0.024, 0.025, { seg: 8 });
      k.slot(S.STEEL).cyl([0, -0.24, 0], [0, -0.2, 0], 0.034, 0.03, { seg: 8, ch: 0.005 });
      k.slot(S.FRAME).cyl([0, 0.2, 0], [0, 0.86, 0], 0.022, 0.022, { seg: 8 });
      for (const y of [0.3, 0.5, 0.7]) k.slot(S.GUN).cyl([0, y - 0.014, 0], [0, y + 0.014, 0], 0.03, 0.03, { seg: 8, ch: 0.004 });
      // head: striking block forward (+X side of the mount = the edge that leads the swing), booster behind it
      k.slot(S.GUN).box([0, 0.94, 0], [0.085, 0.085, 0.075], { ch: 0.02 });
      k.slot(S.ARMOR3).box([0, 1.035, 0], [0.07, 0.012, 0.06], { ch: 0.005 });
      k.slot(S.STEEL).box([0.125, 0.94, 0], [0.045, 0.1, 0.09], { ch: 0.018 });                                    // face
      k.slot(S.HAZARD).box([0.076, 0.94, 0], [0.008, 0.088, 0.078], { ch: 0.003 });
      k.slot(S.ARMOR).decal('danger', [0, 0.94, 0.0755], [0, 0, 1], [0, 1, 0], 0.13, { base: S.ARMOR2 });
      k.at([-0.085, 0.94, 0], [0, 0, PI / 2], () => {
        k.slot(S.GUN).cyl([0, 0, 0], [0, 0.05, 0], 0.062, 0.058, { seg: 10, ch: 0.008 });
        k.slot(S.HOT, EM.WEAPON).cyl([0, 0.05, 0], [0, 0.2, 0], 0.05, 0.064, { seg: 12, caps: [false, false] });
        k.slot(S.FRAME).lathe([[0.064, 0.2], [0.05, 0.2], [0.04, 0.07], [0, 0.07]], { seg: 12 });
        k.slot(S.GLOW, EM.WEAPON).lathe([[0.04, 0.072], [0, 0.072]], { seg: 10 });
      });
      k.slot(S.RUBBER).tube([[-0.02, 0.6, 0.03], [-0.05, 0.75, 0.05], [-0.07, 0.87, 0.03]], 0.01, { seg: 5, smooth: 3 });
      return { tip: [0.1, 0.94, 0], base: [0, 0.3, 0] };
    });
  },
  // The IK target is the centre of the forehand grip. Account for the distance
  // between the end of the wrist link and the closed knuckles in world units.
  init(m) {
    m.gripLocal = [0, 0.38, 0];
    m.palmReach = .068 * m.group.scale.x;
    m.gripAlignment = new THREE.Quaternion();
  },
  post: supportHand,
};
