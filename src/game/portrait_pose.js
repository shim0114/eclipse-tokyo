import { FACE } from '../char/face_tex.js';

// (her head sits 2.4 cm lower since the neck was shortened — rig.js NECK_SHORTEN: the HUD's camera comes down with it)
export const HUD_PORTRAIT = { w: 192, h: 192, camera: [.1, 1.637, .62], target: [0, 1.612, 0], fov: 26, face: FACE.soft, clip: 'stand', time: 0 };
// Bust-up, from a little below: a three-quarter face high and large in a tall frame, her chest below it, the blade laid
// back over her right shoulder on a long diagonal that crosses the whole picture (八相). Eyes narrowed under a lowered
// brow, looking into the lens; the mouth calm. A slight Dutch tilt. Cool, and a woman's composure. It is drawn live while
// the cut-in is up (main.js cutinLive): she coils and rises into the stance, and her hair, cloth and body follow through.
export const ULT_PORTRAIT = { w: 780, h: 1040, camera: [.86, 1.37, 1.2], target: [-.03, 1.45, 0], fov: 30, roll: .13, face: FACE.battle, mouth: 1, gaze: true,
  studio: { eyeOpen: .72, browY: -.5, browShape: .5, mouthOpen: 0 }, clip: 'cutin', time: .4, wind: [2.6, .6, .7],
  // (live, the breeze is gentler, from in front of her, and turns with her: the ends of her hair stay down her back)
  liveWind: [.4, .25, -1.1],
  // her own light for the portrait: a high key, cold violet-white rims on the edges of her hair and shoulders from both
  // sides behind her, and the blade's glow on her cheek and hair
  light: { dir: [.25, .85, .45], col: [1.08, 1.02, 1.12], shade: [.48, .42, .74], rim: [1.3, 1.2, 1.65], rimDir: [-.8, .25, -.55], rim2: [1.4, .8, 1.7], rim2Dir: [.9, .15, -.4], blade: [.95, .62, 1.45], bladeInt: 2.6 } };

// set the portrait's own light (GU) and return the undo
// (the directions are written in her own frame; frame — her world rotation, when she is drawn where she stands)
export function portraitLight(shot, GU, bladeMid, frame = null) {
  const L = shot.light; if (!L) return () => {};
  const keys = ['uLightDir', 'uLightCol', 'uShadeCol', 'uRimCol', 'uRimDir', 'uRimCol2', 'uRimDir2', 'uBladeCol', 'uBladePos'], saved = keys.map((k) => GU[k].value.clone()), bi = GU.uBladeInt.value;
  const dir = (u, v) => { u.value.set(...v).normalize(); if (frame) u.value.applyQuaternion(frame); };
  dir(GU.uLightDir, L.dir); GU.uLightCol.value.setRGB(...L.col); GU.uShadeCol.value.setRGB(...L.shade);
  GU.uRimCol.value.setRGB(...L.rim); dir(GU.uRimDir, L.rimDir); GU.uRimCol2.value.setRGB(...L.rim2); dir(GU.uRimDir2, L.rim2Dir);
  GU.uBladeCol.value.setRGB(...L.blade); GU.uBladeInt.value = L.bladeInt; if (bladeMid) GU.uBladePos.value.copy(bladeMid);
  return () => { keys.forEach((k, i) => GU[k].value.copy(saved[i])); GU.uBladeInt.value = bi; };
}

export function configurePortraitCamera(camera, shot) {
  camera.fov = shot.fov; camera.aspect = shot.w / shot.h;
  camera.position.set(...shot.camera);
  camera.up.set(Math.sin(shot.roll || 0), Math.cos(shot.roll || 0), 0);
  camera.lookAt(...shot.target); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  return camera;
}

export function posePortrait(player, shot) {
  const a = player.anim, h = player.h;
  a.add.fill(0); a.lookW = 0; a.breath = 0; a.sway = 0; a.t = 0;
  h.studioFace = null; h.mouthOverride = null; h.talk = 0;
  h.gazeTarget = shot.gaze ? new THREE.Vector3(...shot.camera) : null; h.gazeAway = 0;
  if (shot.mouth !== undefined) h.mouthOverride = shot.mouth;
  if (shot.studio) h.studioFace = { ...shot.studio };
  h._gz = { x: 0, y: 0, sx: 0, sy: 0, st: 99, px: 0 };
  h.blinkT = 99; h.blinkPhase = -1;
  if (String(shot.clip).startsWith('cutin')) h.bladeOn = h.bladeTarget = 1;
  for (const s of h.softs) { s.wind.set(...(shot.wind || [0, 0, 0])); s.time = 0; s.acc = 0; }
  a.play(shot.clip, { blend: 0, force: true, time: shot.time });
  a.update(0); h.setExpression(shot.face); h.update(0); h.resetSoft();
  for (let i = 0; i < 40; i++) h.update(1 / 60);
}

// Portraits are temporary render poses, including when a render fails. Restore
// the actual spring/cloth state and rendered transforms, rather than resetting
// them: opening a menu must not consume an impulse or move her sheathed blade.
export function withPortraitPose(player, capture) {
  const a = player.anim, h = player.h, g = h.group, undo = [];
  const fields = (o, names) => {
    const saved = names.map(k => [k, Object.prototype.hasOwnProperty.call(o, k), o[k]]);
    undo.push(() => { for (const [k, own, v] of saved) { if (own) o[k] = v; else delete o[k]; } });
  };
  const vector = v => { if (v) { const saved = v.clone(); undo.push(() => v.copy(saved)); } };
  const array = v => { if (v) { const saved = v.slice(); undo.push(() => v.set(saved)); } };
  const uniforms = set => {
    for (const u of Object.values(set || {})) {
      if (u.value?.copy && u.value?.clone && !u.value.isTexture) vector(u.value);
      else fields(u, ['value']);
    }
  };
  fields(a, ['cur', 'name', 'time', 'speed', 'done', 't', 'blendT', 'blendDur', 'lookYaw', 'lookPitch', 'lookW', 'breath', 'sway', 'footLock', 'moveAngle', 'directionalRun']);
  for (const k of ['pose', 'from', 'tmp', 'add', 'movePose']) array(a[k]);
  vector(a.lastEdge);
  fields(h, ['expr', 'exprHold', 'blinkT', 'blinkPhase', 'talk', '_tk', '_tm', 'mouthOverride', 'studioFace', 'gazeTarget', 'gazeAway', 'gazeAwayX', 'bladeOn', 'bladeTarget', '_gz', '_ah', '_jgLast', '_jgYaw']);
  vector(h._jgLast);
  if (h._ah) {
    vector(h._ah.p); fields(h._ah, ['init']);
    for (const e of h._ah.list) fields(e, ['rx', 'rz', 'vx', 'vz']);
  }
  // (a rotation is put back as it was written, not only as the same orientation: read back from a quaternion, a yaw past a
  // quarter turn comes out as a half turn about the other two axes, and code that then writes the yaw alone would mirror her.
  // The undo list runs backwards, so this entry — pushed first — is applied after the quaternion's)
  const euler = o => { const saved = o.rotation.clone(); undo.push(() => o.rotation.copy(saved)); };
  g.traverse(o => { euler(o); vector(o.position); vector(o.quaternion); vector(o.scale); fields(o, ['visible']); });
  for (const hand of h.hands || []) { fields(hand.mesh, ['geometry']); uniforms(hand.set.uniforms); }
  uniforms(h.head.set.uniforms);
  for (const sw of h.sword2 ? [h.sword, h.sword2] : [h.sword]) uniforms(sw.bladeU);
  for (const j of h.jiggles) {
    fields(j, ['ready']);
    for (const k of ['p', 'v', 'tp', 'drive', 'lag', 'pendingImpulse']) vector(j[k]);
  }
  for (const s of h.softs) {
    fields(s, ['inited', 'time', 'acc', 'floorY']); vector(s.wind);
    array(s.positions); array(s.normals);
    for (const c of s.colliders) vector(c.w);
    for (const strand of s.strands) {
      vector(strand.wN);
      for (const key of ['pos', 'prev', 'tgt']) for (const v of strand[key]) vector(v);
    }
  }
  try {
    g.position.set(0, 0, 0); g.quaternion.identity(); g.updateMatrixWorld(true);
    return capture();
  } finally {
    for (let i = undo.length - 1; i >= 0; i--) undo[i]();
    for (const s of h.softs) { s.posAttr.needsUpdate = true; s.nrmAttr.needsUpdate = true; }
    g.updateMatrixWorld(true); h.rig.skeleton.update();
  }
}

export function ultimatePortraitCamera(t, yaw, x, y, z, aspect = 1) {
  const k = Math.min(1, Math.max(0, t / .95)), u = k * k * (3 - 2 * k);
  const push = 1.08 - .08 * u, c = Math.cos(yaw), s = Math.sin(yaw), roll = ULT_PORTRAIT.roll;
  const cx = ULT_PORTRAIT.camera[0] * push, cz = ULT_PORTRAIT.camera[2] * push;
  const tx = ULT_PORTRAIT.target[0], tz = ULT_PORTRAIT.target[2];
  const safeAspect = Math.max(.25, Math.min(1, aspect));
  const vfov = 2 * Math.atan(Math.tan(ULT_PORTRAIT.fov * Math.PI / 360) / safeAspect) * 180 / Math.PI;
  // GameCamera widens every portrait viewport. Account for that once here.
  const fov = vfov / (aspect < 1 ? 1 + (1 - aspect) * .8 : 1);
  return {
    pos: [x + cx * c + cz * s, y + ULT_PORTRAIT.camera[1], z - cx * s + cz * c],
    tgt: [x + tx * c + tz * s, y + ULT_PORTRAIT.target[1], z - tx * s + tz * c],
    fov, roll, up: [Math.sin(roll) * c, Math.cos(roll), -Math.sin(roll) * s],
  };
}

// The cut-in's camera on her where she stands: the portrait's camera, target and roll are in her own frame
const _ct = new THREE.Vector3();
export function cutinCamera(h, cam, shot = ULT_PORTRAIT, aspect = shot.w / shot.h) {
  const g = h.group, q = g.quaternion, o = g.position;
  cam.fov = shot.fov; cam.aspect = aspect;
  cam.position.set(...shot.camera).applyQuaternion(q).add(o);
  _ct.set(...shot.target).applyQuaternion(q).add(o);
  cam.up.set(Math.sin(shot.roll || 0), Math.cos(shot.roll || 0), 0).applyQuaternion(q);
  cam.lookAt(_ct); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  return cam;
}
