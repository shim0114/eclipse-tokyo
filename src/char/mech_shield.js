// 機動盾兵 "Tategami" — riot-shield android. The standard soldier frame under a closed riot helmet, a gorget and a power
// pack; a three-facet tower shield (its own bone, carried on the left arm) and a shock baton.
// The spec is picked up by android.js (ANDROID_TYPES.shield); the enemy drives `model.shieldPose`.
import { S, EM } from './mech_mat.js';

const PIV = [0, 1.1, 0.42];   // bind position of the shield's grip (model space)
const _v = new THREE.Vector3(), _e = new THREE.Euler();

export const SHIELD = {
  armor: [0.2, 0.25, 0.36], joint: [0.1, 0.1, 0.14], glow: [1.0, 0.72, 0.18], trim: [0.72, 0.73, 0.76], scale: 1.08,
  seed: 505, num: 'n24', pauldron: 1.2,
  pal: {
    ARMOR3: { c: [0.72, 0.73, 0.76], r: 0.4, cls: 'PAINT', p1: 0.13, p2: 0.55 },
    HAZARD: { c: [0.85, 0.6, 0.06], r: 0.5, cls: 'HAZARD', p1: 0.05, p2: 0.6 },
    GOLD: { c: [0.13, 0.17, 0.27], r: 0.34, cls: 'PAINT', p1: 0.42, p2: 0.8 },   // the shield's own plate: big panels, hard-worn
  },
  bones: [['shield', 'chest', PIV]],
  parts(k, c) {
    const { I, PI } = c;
    // ---- riot helmet: closed cap, raised visor, jaw guard
    k.bone(I.head);
    k.slot(S.ARMOR2).box([0, 1.722, -0.02], [0.096, 0.024, 0.112], { ch: 0.014, top: [0.82, 0.82] });
    k.slot(S.ARMOR2).box([0, 1.672, 0.1], [0.092, 0.03, 0.012], { ch: 0.005, rot: [-0.32, 0, 0] });
    k.slot(S.GUN).box([0, 1.563, 0.088], [0.07, 0.03, 0.028], { ch: 0.01, top: [1.15, 1] });
    k.both(() => k.slot(S.ARMOR2).box([0.094, 1.62, -0.03], [0.012, 0.07, 0.085], { ch: 0.006 }));
    k.slot(S.ARMOR2).decal('crest', [0, 1.7475, -0.03], [0, 1, 0], [0, 0, -1], 0.09);
    // ---- gorget, shield power pack with feed cables
    k.bone(I.chest);
    k.slot(S.ARMOR2).box([0, 1.43, 0.035], [0.135, 0.034, 0.085], { ch: 0.014, top: [0.78, 0.8] });
    k.slot(S.GUN).box([0, 1.33, -0.19], [0.115, 0.13, 0.045], { ch: 0.016 });
    k.slot(S.HAZARD).box([0, 1.215, -0.19], [0.117, 0.014, 0.047], { ch: 0.004 });
    k.slot(S.GUN).decal('kidou', [0, 1.36, -0.2365], [0, 0, -1], [0, 1, 0], 0.17, { base: S.ARMOR2 });
    k.both(() => {
      k.slot(S.HOT, EM.THRUST).cyl([0.07, 1.46, -0.2], [0.07, 1.56, -0.215], 0.02, 0.024, { seg: 8, caps: [true, false] });
      k.slot(S.GLOW, EM.WEAPON).box([0.118, 1.33, -0.19], [0.004, 0.07, 0.012], { ch: 0.002 });
    });
    k.slot(S.RUBBER).tube([[0.1, 1.3, -0.16], [0.2, 1.24, -0.08], [0.22, 1.18, 0.06]], 0.012, { seg: 5, smooth: 3 });
    // ---- tassets
    k.bone(I.hips);
    k.both(() => k.slot(S.ARMOR).box([0.12, 0.86, 0.02], [0.014, 0.09, 0.07], { ch: 0.006, rot: [0, 0, -0.14], top: [1, 0.85] }));
    k.slot(S.ARMOR).box([0, 0.86, 0.1], [0.06, 0.075, 0.012], { ch: 0.005, rot: [-0.1, 0, 0] });
    // ---- the tower shield: 0.82 wide, 1.5 tall, three facets, faces +Z; the grip is the pivot
    k.bone(I.shield);
    k.at(PIV, null, () => {
      const H = 0.7, yc = -0.16, F = 0.075;
      k.slot(S.GOLD).box([0, yc, F], [0.2, H, 0.017], { ch: 0.012 });
      k.slot(S.ARMOR2).box([0, yc + H - 0.02, F + 0.004], [0.205, 0.035, 0.02], { ch: 0.008 });
      k.slot(S.HAZARD).box([0, yc - H + 0.09, F + 0.006], [0.2, 0.055, 0.014], { ch: 0.004 });
      k.slot(S.GUN).box([0, yc + 0.5, F + 0.012], [0.14, 0.04, 0.012], { ch: 0.006 });             // vision slit frame
      k.slot(S.GLOW, EM.SENSOR).box([0, yc + 0.5, F + 0.0225], [0.12, 0.013, 0.003]);
      k.slot(S.GOLD).decal('crest', [0, yc + 0.14, F + 0.0175], [0, 0, 1], [0, 1, 0], 0.28);
      k.slot(S.GOLD).decal('kidou', [0, yc - 0.3, F + 0.0175], [0, 0, 1], [0, 1, 0], 0.3);
      k.slot(S.GOLD).decal('teisei', [0, yc - 0.46, F + 0.0175], [0, 0, 1], [0, 1, 0], 0.3);
      k.both(() => {
        k.at([0.2, yc, F], [0, 0.5, 0], () => {
          k.slot(S.GOLD).box([0.11, 0, 0], [0.115, H, 0.017], { ch: 0.012 });
          k.slot(S.ARMOR2).box([0.11, H - 0.02, 0.004], [0.118, 0.035, 0.02], { ch: 0.008 });
          k.slot(S.HAZARD).box([0.11, -H + 0.09, 0.006], [0.115, 0.055, 0.014], { ch: 0.004 });
          k.slot(S.GLOW, EM.WEAPON).box([0.2, 0.05, 0.02], [0.008, 0.5, 0.004]);                   // shock rail down each edge
          k.slot(S.STEEL).box([0.228, 0, 0.0], [0.006, H - 0.03, 0.024], { ch: 0.003 });
          k.slot(S.GOLD).decal('caution', [0.1, 0.42, 0.0175], [0, 0, 1], [0, 1, 0], 0.15);
        });
      });
      // back: arm brace, grip, emitter housing
      k.slot(S.GUN).box([0, 0.0, F - 0.04], [0.05, 0.2, 0.022], { ch: 0.008 });
      k.slot(S.RUBBER).cyl([-0.07, 0, 0.0], [0.07, 0, 0.0], 0.018, 0.018, { seg: 8 });
      k.both(() => k.slot(S.STEEL).box([0.075, 0, F * 0.5 - 0.005], [0.008, 0.02, F * 0.5], { ch: 0.003 }));
      k.slot(S.GUN).box([0, yc - 0.42, F - 0.035], [0.16, 0.05, 0.02], { ch: 0.008 });
      k.slot(S.FRAME).box([0, yc + 0.3, F - 0.03], [0.17, 0.016, 0.012], { ch: 0.004 });
    });
    // ---- shock baton in the right hand
    return c.mount(() => {
      k.slot(S.RUBBER).cyl([0, -0.12, 0], [0, 0.14, 0], 0.019, 0.02, { seg: 8 });
      k.slot(S.STEEL).cyl([0, -0.14, 0], [0, -0.12, 0], 0.024, 0.024, { seg: 8, ch: 0.004 });
      k.slot(S.GUN).cyl([0, 0.14, 0], [0, 0.19, 0], 0.036, 0.03, { seg: 10, ch: 0.005 });
      k.slot(S.GLOW, EM.WEAPON).cyl([0, 0.19, 0], [0, 0.62, 0], 0.022, 0.02, { seg: 8 });
      for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; k.slot(S.STEEL).box([Math.cos(a) * 0.027, 0.4, Math.sin(a) * 0.027], [0.0035, 0.21, 0.006], { rot: [0, -a, 0] }); }
      k.slot(S.GUN).cyl([0, 0.615, 0], [0, 0.645, 0], 0.03, 0.022, { seg: 8, ch: 0.003 });
      return { tip: [0, 0.64, 0], base: [0, 0.2, 0] };
    });
  },
  init(m) { m.shieldPose = { yaw: 0, tilt: 0, push: 0 }; m.shieldCur = { yaw: 0, tilt: 0, push: 0 }; m.shieldBone = m.rig.b('shield'); m.gripLocal = null; },
  // the shield goes where the left hand is; its facing is the chest's, turned by the pose the fight asks for
  //   yaw: swung open to its left (broken guard), tilt: leaned forward (bash), push: thrust out (m)
  post(m, dt) {
    const sb = m.shieldBone, P = m.shieldPose, C = m.shieldCur, k = dt > 0 ? Math.min(1, dt * 14) : 1;
    C.yaw += (P.yaw - C.yaw) * k; C.tilt += (P.tilt - C.tilt) * k; C.push += (P.push - C.push) * k;
    const chest = m.rig.b('chest');
    m.rig.b('handL').getWorldPosition(_v); chest.worldToLocal(_v);
    sb.position.set(_v.x - 0.02, _v.y + 0.02, _v.z + 0.03 + C.push);
    sb.quaternion.setFromEuler(_e.set(C.tilt, C.yaw, 0, 'YXZ'));
    sb.updateMatrixWorld(true);
  },
  // world position of the shield face (parry glint, block sparks)
  face(m, out) { return out.set(0, 0.15, 0.12).applyMatrix4(m.shieldBone.matrixWorld); },
};
