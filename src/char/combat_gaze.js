// Combat-only, pose-aware attention. A character's root yaw is the attack
// direction, not necessarily her face direction: authored hips, chest, neck
// and head rotations all contribute. Aim only the neck/head after animation
// has been evaluated so the sword, feet and locked attack lanes are untouched.
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const eye = V(), targetDir = V(), localDir = V(), wanted = V(), forward = V();
const chestQ = Q(), headQ = Q(), neckQ = Q(), parentQ = Q();
const deltaQ = Q(), partQ = Q(), desiredHeadQ = Q(), desiredNeckQ = Q();
const identity = Q(), euler = new THREE.Euler(0, 0, 0, 'YXZ');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angle = v => Math.atan2(Math.sin(v), Math.cos(v));

// All angles are radians. maxYaw/maxPitch bound the final face direction
// relative to the chest, rather than bounding an additive root-angle guess.
// The helper is stateless; Animator restores the authored pose next frame.
export function aimCombatGaze(h, target, {
  weight = 1, maxYaw = 1.30, maxPitch = .60, neckShare = .35,
} = {}) {
  const rig = h?.rig, head = rig?.b('head'), neck = rig?.b('neck'), chest = rig?.b('chest');
  if (!head || !neck || !chest || !target || weight <= 0) return null;
  h.group.updateMatrixWorld(true);
  chest.getWorldQuaternion(chestQ);
  head.getWorldQuaternion(headQ);
  neck.getWorldQuaternion(neckQ);
  let limited = false;
  // Recompute once after moving the neck, since that also moves the eyes.
  // This keeps close opponents aligned without advancing animation twice.
  for (let pass = 0; pass < 2; pass++) {
    eye.set(0, .065, .085).applyMatrix4(head.matrixWorld);
    targetDir.copy(target).sub(eye);
    if (targetDir.lengthSq() < 1e-8) return null;
    targetDir.normalize();
    localDir.copy(targetDir).applyQuaternion(parentQ.copy(chestQ).invert());
    const yaw = Math.atan2(localDir.x, localDir.z);
    const pitch = -Math.atan2(localDir.y, Math.hypot(localDir.x, localDir.z));
    const y = clamp(yaw, -maxYaw, maxYaw), p = clamp(pitch, -maxPitch, maxPitch);
    // A target behind the spine should invite a body turn, not a neck flip.
    // Fade the correction near the rear seam so crossing +/-PI is continuous.
    const rear = clamp((Math.abs(yaw) - 2.05) / .8, 0, 1);
    const w = clamp(weight, 0, 1) * (1 - rear * rear * (3 - 2 * rear));
    limited ||= Math.abs(y - yaw) > 1e-5 || Math.abs(p - pitch) > 1e-5 || rear > 0;
    wanted.set(0, 0, 1).applyEuler(euler.set(p, y, 0, 'YXZ')).applyQuaternion(chestQ);
    forward.set(0, 0, 1).applyQuaternion(headQ).normalize();
    deltaQ.setFromUnitVectors(forward, wanted.normalize()).slerp(identity, 1 - w);
    desiredHeadQ.copy(deltaQ).multiply(headQ);
    partQ.copy(identity).slerp(deltaQ, clamp(neckShare, 0, 1));
    desiredNeckQ.copy(partQ).multiply(neckQ);
    neck.parent.getWorldQuaternion(parentQ);
    neck.quaternion.copy(parentQ.invert()).multiply(desiredNeckQ);
    neck.updateMatrixWorld(true);
    head.parent.getWorldQuaternion(parentQ);
    head.quaternion.copy(parentQ.invert()).multiply(desiredHeadQ);
    head.updateMatrixWorld(true);
  }
  eye.set(0, .065, .085).applyMatrix4(head.matrixWorld);
  targetDir.copy(target).sub(eye).normalize();
  head.getWorldQuaternion(headQ);
  forward.set(0, 0, 1).applyQuaternion(headQ).normalize();
  return {
    yawError: angle(Math.atan2(targetDir.x, targetDir.z) - Math.atan2(forward.x, forward.z)),
    pitchError: Math.atan2(targetDir.y, Math.hypot(targetDir.x, targetDir.z)) - Math.atan2(forward.y, Math.hypot(forward.x, forward.z)),
    limited,
  };
}
