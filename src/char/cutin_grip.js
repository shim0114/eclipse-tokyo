// The anticipation portrait has a real two-handed grip. Keep the alternate
// left fist local to this clip; the authored open hand is restored afterwards.
import { GRIP, handData, digitsFor } from './hands.js';

const states = new WeakMap();
const v = () => new THREE.Vector3();
const grip = v(), axis = v(), forward = v(), back = v(), wrist = v(), pole = v(), shoulder = v();
const basis = new THREE.Matrix4(), meshQ = new THREE.Quaternion(), boneQ = new THREE.Quaternion();
const leftBasisInv = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
  new THREE.Vector3(Math.SQRT1_2, -Math.SQRT1_2, 0),
  new THREE.Vector3(Math.SQRT1_2, Math.SQRT1_2, 0),
  new THREE.Vector3(0, 0, 1))).invert();
const openQ = new THREE.Quaternion(), openWrist = v();
const nailKeys = ['uNailC', 'uNailD', 'uNailU'];

function smooth(x) {
  x = Math.max(0, Math.min(1, x));
  return x*x*(3-2*x);
}

// Fist and relaxed hand are two independent SDF meshes. Bind the open mesh
// along the authored finger centrelines, so the tips and painted nails can
// unwind around the grip without requiring matching vertex counts.
const bindings = new WeakMap();
function bindDigits(data) {
  const open = data.open.geo;
  if (bindings.has(open)) return bindings.get(open);
  const paths = pose => digitsFor(pose).map(digit =>
    new THREE.CatmullRomCurve3(digit.pts.map(pt => v().fromArray(pt))));
  const straight = paths('open'), closed = paths('fist'), joints = [];
  for (let digit = 0; digit < 5; digit++) {
    const a = straight[digit], b = closed[digit];
    for (let j = 0; j <= 24; j++) {
      const u = j/24;
      const q = new THREE.Quaternion().setFromUnitVectors(a.getTangentAt(u),b.getTangentAt(u));
      joints.push({ a:a.getPointAt(u), b:b.getPointAt(u), digit, q, u, indices:[] });
    }
  }
  const {position, aData} = open.attributes, p = v();
  for (let i = 0; i < position.count; i++) {
    if (aData.getX(i) < -.001) continue;
    p.fromBufferAttribute(position,i);
    let nearest, distance = .014*.014;
    for (const joint of joints) {
      const d = p.distanceToSquared(joint.a);
      if (d < distance) { nearest = joint; distance = d; }
    }
    if (nearest) nearest.indices.push(i);
  }
  bindings.set(open,joints);
  return joints;
}

// Prepare the binding with the rest of the character, never on impact.
// Both opening and closing use this same mesh, so there is no topology pop.
export function prepareCutinGrip(h) {
  const hand = h.hands?.[1];
  if (!hand || h.sword2 || states.has(hand)) return;
  const data = handData(h.lite), geo = data.open.geo.clone(), open = hand.mesh.geometry;
  open.groups.forEach(g => geo.addGroup(g.start,g.count,g.materialIndex));
  h._ownGeo.push(geo);
  const nails = nailKeys.map(key => hand.set.uniforms[key].value);
  const state = { open, geo, nails, joints:bindDigits(data), rest:data.open.geo.attributes,
    tips:nails.map(list => list.map(p => p.clone())),
    fistNails:[data.fist.nails.c, data.fist.nails.d, data.fist.nails.u] };
  states.set(hand, state);
  curlDigits(state, 1);
}

const center = v(), start = v(), offset = v(), turn = new THREE.Quaternion();
function curlDigits(state, hold) {
  if (state.hold === hold) return;
  state.hold = hold;
  const {geo,joints,rest,nails,tips} = state;
  const {position,normal} = geo.attributes;
  for (let digit = 0; digit < 5; digit++) {
    const curl = smooth((hold - .055 - .035*digit)/.78);
    const bow = curl*(1-curl)*(digit === 4 ? .015 : .105);
    for (const joint of joints) {
      if (joint.digit !== digit) continue;
      turn.identity().slerp(joint.q,curl);
      center.lerpVectors(joint.a,joint.b,curl);
      center.y -= bow*joint.u*joint.u;
      for (const i of joint.indices) {
        const weight = smooth((rest.aData.getX(i)+.001)/.009);
        start.fromBufferAttribute(rest.position,i);
        offset.subVectors(start,joint.a).applyQuaternion(turn).add(center);
        start.lerp(offset,weight).toArray(position.array,i*3);
        start.fromBufferAttribute(rest.normal,i);
        offset.copy(start).applyQuaternion(turn);
        start.lerp(offset,weight).normalize().toArray(normal.array,i*3);
      }
    }
    for (let k = 0; k < 3; k++) {
      const p = tips[k][digit].lerpVectors(nails[k][digit],state.fistNails[k][digit],curl);
      if (!k) p.y -= bow;
      else p.normalize();
    }
  }
  position.needsUpdate = normal.needsUpdate = true;
}

export function applyCutinGrip(h, clip, hold, blend = 1) {
  const hand = h.hands?.[1];
  if (!hand || h.sword2) return;
  const drawing = typeof clip === 'string' && clip.startsWith('cutin');
  let state = states.get(hand);
  if (!hold || !(drawing || clip === 'ultStrike' || clip === 'ultFlight')) {
    if (state?.active) {
      hand.mesh.geometry = state.open;
      nailKeys.forEach((k, i) => { hand.set.uniforms[k].value = state.nails[i]; });
      state.active = false;
    }
    return;
  }
  if (!state) {
    prepareCutinGrip(h);
    state = states.get(hand);
  }
  curlDigits(state,drawing ? smooth(blend)*hold : hold);
  state.active = true;
  hand.mesh.geometry = state.geo;
  nailKeys.forEach((k, i) => { hand.set.uniforms[k].value = state.tips[i]; });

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
  // Preserve the elbow plane, not the almost straight upper-arm vector.
  // The latter reverses direction at full reach on the long loadouts.
  limb.e.getWorldPosition(openWrist);
  forward.subVectors(openWrist,shoulder).normalize();
  pole.subVectors(limb.elbow,shoulder).addScaledVector(forward,-pole.dot(forward)).normalize();

  // The back hand may travel up a long hilt until the arm can reach.
  // Keep at least 88 mm between the palms. The perpendicular component
  // of the wrist offset is unchanged, so the grip stays on the handle.
  forward.subVectors(wrist,shoulder);
  const reach = (limb.lenU+limb.lenL)*.994*(rig.worldScale || 1);
  const d2 = forward.lengthSq(), along = forward.dot(axis);
  if (d2 > reach*reach && along < 0) {
    const slide = -along - Math.sqrt(Math.max(0,reach*reach - d2 + along*along));
    wrist.addScaledVector(axis,Math.min(slide,-h.gripLocal[1]-.088));
  }
  if (hold < 1) {
    // Blend the wrist to and from its authored track in blade space.
    const loosen = smooth(1 - hold);
    limb.e.getWorldQuaternion(openQ);
    wrist.lerp(openWrist,loosen);
    boneQ.slerp(openQ,loosen);
  }
  rig.solveLimb('armL', wrist, pole, boneQ);
}
