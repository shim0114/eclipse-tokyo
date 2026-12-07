// The anticipation portrait has a real two-handed grip. Keep the alternate
// left fist local to this clip; the authored open hand is restored afterwards.
import { GRIP, handData } from './hands.js';

const states = new WeakMap();
const v = () => new THREE.Vector3();
const grip = v(), axis = v(), forward = v(), back = v(), wrist = v(), pole = v(), shoulder = v();
const basis = new THREE.Matrix4(), meshQ = new THREE.Quaternion(), boneQ = new THREE.Quaternion();
const leftBasisInv = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
  new THREE.Vector3(Math.SQRT1_2, -Math.SQRT1_2, 0),
  new THREE.Vector3(Math.SQRT1_2, Math.SQRT1_2, 0),
  new THREE.Vector3(0, 0, 1))).invert();
const nailKeys = ['uNailC', 'uNailD', 'uNailU', 'uNailR'];

export function applyCutinGrip(h, enabled) {
  const hand = h.hands?.[1];
  if (!hand || h.sword2) return;
  let state = states.get(hand);
  if (!enabled) {
    if (state) {
      hand.mesh.geometry = state.open;
      nailKeys.forEach((k, i) => { hand.set.uniforms[k].value = state.openNails[i]; });
    }
    return;
  }
  if (!state) {
    const data = handData(h.lite).fist;
    state = { open: hand.mesh.geometry, fist: data.geo.clone(),
      openNails: nailKeys.map(k => hand.set.uniforms[k].value),
      fistNails: [data.nails.c, data.nails.d, data.nails.u, data.nails.r] };
    const count = state.fist.index?.count || state.fist.attributes.position.count;
    state.fist.clearGroups();
    state.open.groups.forEach(g => state.fist.addGroup(0, count, g.materialIndex));
    states.set(hand, state);
    h._ownGeo.push(state.fist);
  }
  hand.mesh.geometry = state.fist;
  nailKeys.forEach((k, i) => { hand.set.uniforms[k].value = state.fistNails[i]; });

  // The palm centre and thumb axis, rather than just the wrist, meet the hilt.
  // Retain the authored elbow side while correcting the final wrist transform.
  const rig = h.rig, limb = rig.limbs.armL;
  h.sword.group.updateWorldMatrix(true, false);
  grip.set(...h.gripLocal).applyMatrix4(h.sword.group.matrixWorld);
  axis.set(0, 1, 0).transformDirection(h.sword.group.matrixWorld);
  forward.copy(grip).sub(limb.elbow).addScaledVector(axis, -forward.dot(axis));
  if (forward.lengthSq() < 1e-8) forward.set(1, 0, 0).addScaledVector(axis, -axis.x);
  forward.normalize(); back.crossVectors(axis, forward).normalize();
  meshQ.setFromRotationMatrix(basis.makeBasis(forward, back, axis));
  boneQ.copy(meshQ).multiply(leftBasisInv);
  wrist.set(...GRIP).applyQuaternion(meshQ).negate().add(grip);
  rig.b('uarmL').getWorldPosition(shoulder);
  pole.copy(limb.elbow).sub(shoulder).normalize();
  rig.solveLimb('armL', wrist, pole, boneQ);
}
