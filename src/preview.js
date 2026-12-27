// Character preview harness (development only): multi-view contact sheet.
import { GU } from './char/toon.js';
import { Heroine } from './char/heroine.js';
import { Animator, sampleClip, makePose } from './char/anim.js';
import { heroineClips } from './char/clips_heroine.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.autoClear = false;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const bg = new THREE.Color(0x2a2742);
GU.uFogDensity.value = 0.0;
GU.uLightDir.value.set(-0.35, 0.72, 0.6).normalize(); GU.uLightCol.value.setRGB(0.93, 0.92, 0.97); GU.uShadeCol.value.setRGB(0.56, 0.54, 0.82); GU.uSkinShade.value.setRGB(0.93, 0.78, 0.86);
GU.uRimCol.value.setRGB(1.0, 0.35, 0.8); GU.uRimDir.value.set(-0.85, 0.25, -0.45).normalize(); GU.uRimCol2.value.setRGB(0.2, 0.75, 1.0); GU.uRimDir2.value.set(0.85, 0.2, -0.5).normalize();

import { lookPalette } from './char/palettes.js';
import { SelfShadow } from './char/selfshadow.js';
const selfShadow = new SelfShadow(renderer, 1024), _ctr = new THREE.Vector3();
const hashParts = (location.hash ? decodeURIComponent(location.hash.slice(1)) : '').split('|');
const look = {};
if (hashParts[1]) for (const kv of hashParts[1].split(';')) { const [k, v] = kv.split('='); if (k) look[k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) || v[0] === '#' ? (v[0] === '_' ? '#' + v.slice(1) : v) : +v; }
const heroine = new Heroine(scene, lookPalette(look), { look, lite: !!look.lite, weapon: look.weapon });   // …|lite=1 shows the coarser sculpt
const rig = heroine.rig, body = heroine.body, head = heroine.head, hairCap = heroine.hairCap, group = heroine.group;
const clips = heroineClips();
const anim = new Animator(heroine, clips);
anim.breath = 0;
const tmpPose = makePose();
heroine.resetSoft();
// ground disc
const ground = new THREE.Mesh(new THREE.CircleGeometry(1.2, 48), new THREE.MeshBasicMaterial({ color: 0x3a3658 }));
ground.rotation.x = -Math.PI / 2; scene.add(ground);

const VIEWS = {
  aq: { p: [3.4, 1.5, 4.4], t: [0, 0.95, 0.1], f: 26 },
  af: { p: [0, 1.3, 6.0], t: [0, 0.95, 0], f: 24 },
  as: { p: [6.0, 1.3, 0.2], t: [0, 0.95, 0.2], f: 24 },
  ab: { p: [-1.6, 1.9, -4.6], t: [0, 1.0, 0.3], f: 30 },
  front: { p: [0, 0.95, 4.6], t: [0, 0.87, 0], f: 24 },
  q: { p: [2.8, 1.0, 3.65], t: [0, 0.87, 0], f: 24 },
  side: { p: [4.6, 0.95, 0], t: [0, 0.87, 0], f: 24 },
  back: { p: [0, 0.95, -4.6], t: [0, 0.87, 0], f: 24 },
  bq: { p: [-2.8, 1.0, -3.65], t: [0, 0.87, 0], f: 24 },
  face: { p: [0, 1.67, 1.0], t: [0, 1.665, 0], f: 22 },
  facec: { p: [0, 1.655, 0.66], t: [0, 1.655, 0], f: 20 },
  facel: { p: [-0.52, 1.68, 0.84], t: [0, 1.665, 0], f: 22 },
  faceq: { p: [0.54, 1.69, 0.84], t: [0, 1.665, 0], f: 22 },
  faces: { p: [1.0, 1.67, 0.05], t: [0, 1.665, 0], f: 22 },
  handL: { p: [0.8, 1.14, 0.4], t: [0.555, 0.995, 0.0], f: 20 },
  handL2: { p: [0.36, 0.78, 0.32], t: [0.555, 0.995, 0.0], f: 20 },
  handR: { p: [-0.8, 1.14, 0.4], t: [-0.545, 1.0, 0.0], f: 20 },
  handR2: { p: [-0.36, 0.78, 0.3], t: [-0.545, 1.0, 0.0], f: 20 },
  handR3: { p: [-0.62, 0.95, -0.45], t: [-0.545, 1.0, 0.0], f: 20 },
  jb: { p: [0.25, 1.32, 1.0], t: [0, 1.27, 0], f: 26 },
  js: { p: [1.05, 1.3, 0.25], t: [0, 1.25, 0.02], f: 26 },
  jh: { p: [0.3, 1.0, -1.25], t: [0, 0.93, 0], f: 26 },
  jhs: { p: [1.25, 0.98, -0.35], t: [0, 0.93, -0.02], f: 26 },
  legq: { p: [0.75, 0.62, 1.35], t: [0, 0.5, 0], f: 26 },
  faceb: { p: [0.3, 1.82, -1.0], t: [0, 1.655, 0], f: 22 },
  facebb: { p: [0, 1.7, -1.05], t: [0, 1.66, 0], f: 22 },
  facet: { p: [0.25, 2.25, 0.75], t: [0, 1.68, 0], f: 22 },
  bust: { p: [0.5, 1.4, 1.5], t: [0, 1.28, 0], f: 26 },
  upper: { p: [0, 1.35, 1.9], t: [0, 1.3, 0], f: 26 },
  legs: { p: [0.6, 0.5, 2.0], t: [0, 0.48, 0], f: 28 },
};
let views = (hashParts[0] ? hashParts[0].split(',') : ['front', 'q', 'side', 'back']);
const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
window.__dbg = {
  heroine, rig, body, head, hairCap, scene, group, GU, VIEWS, THREE, anim, clips, sheet: null, play: null,
  setViews(v) { views = v; },
  custom: null,
};
function frame(t) {
  GU.uTime.value = t / 1000;
  if (window.__dbg.custom) window.__dbg.custom(t / 1000);
  const dt = Math.min(0.05, (t - (window.__lt || t)) / 1000); window.__lt = t;
  const D = window.__dbg;
  if (!D.sheet) {
    if (D.play) { if (anim.name !== D.play) anim.play(D.play, { blend: 0 }); const n = D.simSteps || 1; for (let i = 0; i < n; i++) { anim.update(D.simSteps ? 1 / 60 : dt); heroine.update(D.simSteps ? 1 / 60 : dt); } }
    else for (let i = 0; i < (D.simSteps || 1); i++) heroine.update(D.simSteps ? 1 / 60 : dt);
  }
  const D2 = window.__dbg;
  const drawSelf = () => { if (D2.noSelf) { selfShadow.off(); return; } renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); rig.b('hips').getWorldPosition(_ctr); _ctr.y += 0.05; selfShadow.render(scene, heroine, _ctr); renderer.setScissorTest(true); };
  if (!D2.sheet) drawSelf();
  renderer.setScissorTest(false);
  renderer.setClearColor(bg, 1);
  renderer.clear();
  renderer.setScissorTest(true);
  const tiles = D2.sheet ? D2.sheet.times.map((tt) => ({ v: D2.sheet.view || 'q', t: tt })) : views.map((v) => ({ v }));
  const n = tiles.length;
  const cols = n <= 5 ? n : Math.ceil(n / 2), rows = n <= 5 ? 1 : 2;
  const w = Math.floor(innerWidth / cols), h = Math.floor(innerHeight / rows);
  tiles.forEach((tile, i) => {
    const v = typeof tile.v === 'string' ? VIEWS[tile.v] : tile.v;
    if (D2.sheet && D2.sheet.dyn) {
      // simulate from the start of the clip up to this frame so springs and cloth are mid-motion
      anim.play(D2.sheet.clip, { blend: 0, force: true }); anim.update(0); heroine.resetSoft();
      const nf = Math.round(tile.t * 60); for (let f = 0; f < nf; f++) { anim.update(1 / 60); heroine.update(1 / 60); }
    } else if (D2.sheet) { sampleClip(clips[D2.sheet.clip], tile.t, tmpPose); anim.apply(tmpPose); heroine.update(0); heroine.resetSoft(); }
    if (D2.sheet) drawSelf();
    const cx = i % cols, cy = rows - 1 - Math.floor(i / cols);
    renderer.setViewport(cx * w, cy * h, w, h);
    renderer.setScissor(cx * w, cy * h, w, h);
    cam.fov = v.f; cam.aspect = w / h;
    if (v.bone) { const bp = rig.b(v.bone).getWorldPosition(new THREE.Vector3()); cam.position.set(bp.x + v.p[0], bp.y + v.p[1], bp.z + v.p[2]); cam.lookAt(bp.x + v.t[0], bp.y + v.t[1], bp.z + v.t[2]); }
    else { cam.position.set(v.p[0], v.p[1], v.p[2]); cam.lookAt(v.t[0], v.t[1], v.t[2]); }
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
