// Machine preview harness (development only, not part of the game bundle): turnaround of one machine under the game's
// post pipeline and the Shibuya mood. Build: see tools note in the hand-over report (esbuild src/char/mech_preview.js).
//   hash: #drone | #trooper | #gunner | #elite | #tank | #yata   (optionally ,wet=0 ,low=1 ,n=3)
import { GU } from './toon.js';
import { Post } from '../fx/post.js';
import { makeDroneModel } from './mech_drone.js';
import { Android } from './android.js';
import { androidClips } from './clips_android.js';
import { Animator } from './anim.js';
import { YataModel, YATA_POSES } from './mech_yata.js';
import { makeBitModel } from './mech_bit.js';
import { makeToroModel } from './mech_toro.js';
import { attachBanner } from './android.js';

const args = (location.hash || '#drone').slice(1).split(',');
const what = args[0];
const opt = {}; for (const a of args.slice(1)) { const [k, v] = a.split('='); opt[k] = v; }
window.__G = { qname: opt.low === '1' ? 'low' : 'high', stage: { wet: opt.wet !== '0', groundY: 0 } };

const renderer = new THREE.WebGLRenderer({ antialias: false, stencil: true });
renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight); renderer.autoClear = false;
document.body.appendChild(renderer.domElement);
const post = new Post(renderer); post.setSize(innerWidth, innerHeight, 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.05, 500);
// Shibuya mood
GU.uLightDir.value.set(-0.35, 0.72, 0.6).normalize(); GU.uLightCol.value.setRGB(0.93, 0.92, 0.97); GU.uShadeCol.value.setRGB(0.56, 0.54, 0.82);
GU.uRimCol.value.setRGB(1.0, 0.35, 0.8); GU.uRimDir.value.set(-0.85, 0.25, -0.45).normalize(); GU.uRimCol2.value.setRGB(0.2, 0.75, 1.0); GU.uRimDir2.value.set(0.85, 0.2, -0.5).normalize();
GU.uFogCol.value.setRGB(0.075, 0.045, 0.14); GU.uFogDensity.value = 0.004; GU.uShadowAlpha.value = 0.5;
// surroundings: the environment picture itself, and a dark wet floor
const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { uEnvMap: GU.uEnvMap },
  vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'precision highp float; uniform sampler2D uEnvMap; varying vec3 vD; void main(){ vec3 d = normalize(vD); vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5); gl_FragColor = vec4(texture2D(uEnvMap, uv).rgb * 0.7, 1.0); }',
}));
scene.add(sky);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: opt.floor ? parseInt(opt.floor, 16) : 0x15131c }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);

const things = [];
const D = window.__dbg = { scene, camera, GU, things, post, cam: { pos: [0, 1.6, 6], tgt: [0, 1.2, 0], fov: 32 }, t: 0, spin: 0 };
function add(make, n, gap, y) {
  for (let i = 0; i < n; i++) {
    const m = make(); m.group.position.set((i - (n - 1) / 2) * gap, y, 0); m.group.rotation.y = i * (Math.PI * 2 / n) + 0.5;
    scene.add(m.group); things.push(m);
  }
}
const N = +(opt.n || 4);
if (what === 'drone') { add(makeDroneModel, N, 1.25, 1.2); D.cam = { pos: [0, 1.5, 4.6], tgt: [0, 1.15, 0], fov: 30 }; }
const ANDROIDS = { trooper: ['idle', 'wind', 'walk', 'idle'], gunner: ['aimIdle', 'aim', 'walk', 'aimIdle'], elite: ['guard', 'heavyWind', 'slash1', 'guard'], squad: ['idle', 'aim', 'guard', 'wind'],
  shield: ['shIdle', 'shWind', 'shBash', 'stun'], sniper: ['aimIdle', 'snAim', 'walk', 'snAim'], ninja: ['njIdle', 'njHigh', 'njSweep', 'njRun'], heavy: ['hvIdle', 'heavyWind', 'hvStuck', 'hvSweepWind'],
  line2: ['shIdle', 'snAim', 'njIdle', 'hvIdle'] };
if (ANDROIDS[what]) {
  const types = what === 'squad' ? ['trooper', 'gunner', 'elite', 'trooper'] : what === 'line2' ? ['shield', 'sniper', 'ninja', 'heavy'] : [what, what, what, what];
  const poses = (opt.pose ? opt.pose.split('+') : ANDROIDS[what]);
  let i = 0;
  add(() => {
    const a = new Android(scene, types[i % 4]); const an = new Animator(a, androidClips()); an.breath = 0.6; an.play(poses[i % poses.length], { blend: 0 }); an.time = +(opt.t || 0.3);
    if (a.shieldPose && poses[i % poses.length] === 'stun') { a.shieldPose.yaw = 1.2; a.shieldPose.tilt = 0.4; }
    if (a.shieldPose && poses[i % poses.length] === 'shBash') { a.shieldPose.tilt = -0.12; a.shieldPose.push = 0.1; }
    if (opt.cap === '1' && i === 0) { attachBanner(a); }
    i++;
    return { group: a.group, model: a, anim: an, update(dt) { an.update(D.animate ? dt : 0); a.post(dt); } };
  }, N, +(opt.gap || (what === 'heavy' ? 2.2 : what === 'line2' ? 1.6 : 1.3)), 0);
  D.cam = what === 'heavy' ? { pos: [0, 1.9, 9.5], tgt: [0, 1.35, 0], fov: 30 } : { pos: [0, 1.25, 5.8], tgt: [0, 0.98, 0], fov: 30 };
}
if (what === 'bit') { add(makeBitModel, N, 0.9, 1.2); D.cam = { pos: [0, 1.5, 3.4], tgt: [0, 1.2, 0], fov: 30 }; }
if (what === 'toro') { add(() => { const m = makeToroModel(); return { group: m.group, model: m, update(dt, t) { m.ring.rotation.y = t * 1.2; } }; }, Math.min(N, 3), 2.2, 1.5); D.cam = { pos: [0, 2.0, 7.2], tgt: [0, 1.5, 0], fov: 30 }; }
if (what === 'yata') {
  const poses = (opt.pose || 'glide,hover').split('+');
  let i = 0;
  const gap = +(opt.gap || 13);
  for (const pn of poses) {
    const m = new YataModel(); m.snap(pn); m.em.thrust = 1; m.throttleT = pn === 'fold' || pn === 'crash' || pn === 'stand' ? 0.1 : 0.8; m.em.weapon = pn === 'volley' ? 1.5 : 0.2; m.em.core = pn === 'crash' ? 1.4 : 0.5;
    m.root.position.set((i - (poses.length - 1) / 2) * gap, +(opt.y || 4), 0); m.root.rotation.y = +(opt.yaw || 0.6) + i * 0.0;
    scene.add(m.root); things.push({ group: m.root, model: m, update(dt) { m.update(dt); } }); i++;
  }
  D.cam = { pos: [0, 5, 22], tgt: [0, 4, 0], fov: 34 };
}
if (D.onBuild) D.onBuild();

function frame(t) {
  requestAnimationFrame(frame);
  D.t = t / 1000; GU.uTime.value = D.t;
  for (const m of things) { if (D.spin) m.group.rotation.y += 0.016 * D.spin; if (m.update) m.update(1 / 60, D.t); }
  camera.position.set(...D.cam.pos); camera.lookAt(...D.cam.tgt); camera.fov = D.cam.fov; camera.updateProjectionMatrix();
  post.render(scene, camera, D.t);
}
requestAnimationFrame(frame);
