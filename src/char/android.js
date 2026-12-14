// Lunarian mechanised infantry "Gyokuto" (jade rabbit): hard-surface soldiers — rigid armour shells, actuators, rams and
// cabling on the humanoid rig, rendered with the realistic machine material (mech_mat.js). One shared geometry and one
// material set per unit type; an instance owns only its bones and its flash / dissolve / charge levels.
import { Rig } from './rig.js';
import { machineDef,driveFrame } from './machine_rig.js';
import { GU } from './toon.js';
import { courtGuard, enamel } from './court_machine.js';
import { Kit } from './mech_geo.js';
import { S, EM, makeMechSet, mechMesh, MechInst, prewarmMech } from './mech_mat.js';
import { prewarmDrone } from './mech_drone.js';
import { SHIELD } from './mech_shield.js';
import { SNIPER } from './mech_sniper.js';
import { NINJA } from './mech_ninja.js';
import { HEAVY } from './mech_heavy.js';

const S2 = Math.SQRT1_2;
let shared = null;

export const ANDROID_TYPES = {
  trooper: { armor: [0.9, 0.87, 0.83], joint: [0.12, 0.12, 0.18], glow: [0.097, 0.548, 1.0], trim: [0.29, 0.026, 0.061], scale: 1.0 },
  gunner: { armor: [0.043, 0.20, 0.25], joint: [0.1, 0.1, 0.16], glow: [0.244,0.517,0.658], trim: [0.62, 0.63, 0.67], scale: 1.0 },
  elite: { armor: [0.03, 0.03, 0.04], joint: [0.07, 0.06, 0.1], glow: [.737,.206,.125], trim: [0.85, 0.66, 0.3], scale: 1.16 },
  // round-2 kinds: each spec lives with its model (mech_<kind>.js). A spec may add
  //   seed, num (unit number decal), slim (no pauldrons / thigh plates), bare (no standard head detail),
  //   pal (palette overrides), def (humanoidDef options), bones (extra bones [name, parent, [x, y, z]]),
  //   parts(k, c) -> { tip, base } (unit kit + weapon on the standard body), build(k, c) -> { tip, base } (a body of its own),
  //   blade: { col, len } (a photon blade on the weapon mount), post(model, dt) (per-frame pose work, e.g. the shield)
  shield: {...SHIELD,glow:[.563,.471,.291]},
  sniper: {...SNIPER,glow:[.307,.543,.417]},
  ninja: NINJA,
  heavy: {...HEAVY,glow:[.648,.346,.136]},
};
const palette = (type) => {
  const T = ANDROID_TYPES[type], elite = type === 'elite';
  const P = {
    ARMOR: { c: T.armor, r: elite ? 0.24 : 0.38, cls: 'PAINT', p1: 0.13, p2: elite ? 0.3 : 0.5 },
    ARMOR2: { c: elite ? [0.3, 0.035, 0.045] : T.trim, r: 0.42, cls: 'PAINT', p1: 0.13, p2: 0.5 },
    STEEL: { c: [0.6, 0.61, 0.63], r: 0.28, m: 1, cls: 'METAL', p1: 0.08 },
    GUN: { c: [0.24, 0.24, 0.27], r: 0.44, m: 0.85, cls: 'METAL', p1: 0.08 },
    FRAME: { c: [0.13, 0.13, 0.15], r: 0.55, m: 0.6, cls: 'METAL' },
    ARMOR3: { c: elite ? [0.3, 0.035, 0.045] : type === 'gunner' ? [0.62, 0.63, 0.67] : [0.62, 0.24, 0.07], r: 0.4, cls: 'PAINT', p1: 0.13, p2: 0.55 },
    RUBBER: { c: [0.03, 0.03, 0.035], r: 0.8, cls: 'RUBBER', p1: 0.011 },
    GOLD: { c: [0.96,0.694,0.293], r: 0.26, m: 1, cls: 'METAL' },
    GLOW: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: T.glow.map((v) => v * 2.5) },
    LENS: { c: [0.015, 0.015, 0.02], r: 0.05, cls: 'LENS', e: T.glow.map((v) => v * 3.4) },
    GLOW2: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: T.glow.map((v) => v * 3.0) },
    HOT: { c: [0.5, 0.48, 0.46], r: 0.36, m: 1, cls: 'HOT', e: [0.7, 0.2, 0.06] },
    HAZARD: { c: [0.85, 0.6, 0.06], r: 0.5, cls: 'HAZARD', p1: 0.03, p2: 0.6 },
    VENT: { c: [0.07, 0.07, 0.08], r: 0.5, m: 1, cls: 'VENT', p1: 0.012 },
  };
  return enamel(Object.assign(P, T.pal || {}), type);
};

// model-space matrix of the weapon mount on the right hand (blade axis = hand +Z in bind, same convention as the heroine)
function weaponMount(rig) {
  const e0 = new THREE.Vector3(-S2, -S2, 0), b0 = new THREE.Vector3(0, 0, 1), z = new THREE.Vector3().crossVectors(e0, b0);
  const local = new THREE.Matrix4().makeBasis(e0, b0, z).setPosition(-0.05 * S2, -0.05 * S2, 0);
  const W = rig.bind[rig.index.handR];
  return { local, model: new THREE.Matrix4().makeTranslation(W.x, W.y, W.z).multiply(local), e0, b0 };
}

function buildAndroid(type, rig) { if(type==="ninja")return NINJA.airframe(rig); return courtGuard(type, rig, weaponMount(rig)); }

let blobGeo=null,blobMat=null;
export function makeBlob(r) {
  if (!blobGeo) {
    blobGeo = new THREE.CircleGeometry(1, 24);
    blobMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'precision highp float; varying vec2 vP; void main(){ float d = length(vP); gl_FragColor = vec4(0.0, 0.0, 0.03, 0.5 * smoothstep(1.0, 0.35, d)); }' });
  }
  const m = new THREE.Mesh(blobGeo, blobMat); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.scale.setScalar(r); m.layers.set(1); m.renderOrder = 2;
  return m;
}

// photon blades (pure light: not part of the PBR mesh). Materials shared per colour.
const bladeSets = {};
let bladeGeo = null;
function eliteBladeMats(col = [1.0, 0.12, 0.16]) {
  const key = col.join(','); let bladeMats = bladeSets[key];
  if (bladeMats) return bladeMats;
  const bladeU = { uTime: GU.uTime, uCol: { value: new THREE.Color(col[0], col[1], col[2]) } };
  const vs = 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  bladeMats = {
    core: new THREE.ShaderMaterial({ uniforms: bladeU, vertexShader: vs, fragmentShader: 'uniform float uTime; uniform vec3 uCol; varying vec3 vN; varying vec3 vW; void main(){ float fr = 1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))); vec3 c = mix(vec3(2.4, 2.0, 1.9), uCol * 3.2, smoothstep(0.2, 0.9, fr)); gl_FragColor = vec4(c * (0.92 + 0.08 * sin(uTime * 51.0)), 1.0); }' }),
    shell: new THREE.ShaderMaterial({ uniforms: bladeU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: vs, fragmentShader: 'uniform vec3 uCol; varying vec3 vN; varying vec3 vW; void main(){ float nv = abs(dot(normalize(vN), normalize(cameraPosition - vW))); gl_FragColor = vec4(uCol * 1.4 * pow(nv, 2.4), 1.0); }' }),
  };
  if (!bladeGeo) bladeGeo = { core: new THREE.CylinderGeometry(0.012, 0.02, 1.05, 8), shell: new THREE.CylinderGeometry(0.035, 0.05, 1.12, 8) };
  bladeMats.coreGeo = bladeGeo.core; bladeMats.shellGeo = bladeGeo.shell;
  bladeSets[key] = bladeMats;
  return bladeMats;
}

// ---- captain's banner: a sashimono on the back, crescent crest on vermilion. One shared geometry + material set.
let banner = null;
export function attachBanner(model) {
  if (!model || !model.rig || model.banner) return;
  if (!banner) {
    const k = new Kit(77);
    k.slot(S.FRAME).cyl([0, 0, 0], [0, 1.04, 0], 0.011, 0.009, { seg: 6 });
    k.slot(S.GOLD).ball([0, 1.058, 0], 0.022, { seg: 8, rings: 4 });
    k.slot(S.FRAME).cyl([-0.145, 1.0, 0], [0.145, 1.0, 0], 0.007, 0.007, { seg: 5 });
    k.slot(S.ARMOR3).box([0, 0.68, 0], [0.13, 0.32, 0.005], { ch: 0.002 });
    k.slot(S.GOLD).box([0, 0.352, 0], [0.136, 0.01, 0.008], { ch: 0.003 });
    // lit edging: the banner has to be found at a glance in a night street
    for (const m of [1, -1]) k.slot(S.GLOW, EM.SENSOR).box([m * 0.137, 0.68, 0], [0.006, 0.32, 0.008]);
    k.slot(S.GLOW, EM.SENSOR).box([0, 1.0, 0], [0.14, 0.008, 0.01]);
    for (const m of [1, -1]) { k.slot(S.ARMOR3).decal('crest', [0, 0.8, m * 0.0056], [0, 0, m], [0, 1, 0], 0.2); k.slot(S.ARMOR3).decal('teisei', [0, 0.56, m * 0.0056], [0, 0, m], [0, 1, 0], 0.22); }
    k.slot(S.GUN).box([0, 0.03, 0.0], [0.03, 0.05, 0.02], { ch: 0.008 });
    banner = { geo: k.build(), set: makeMechSet({ palette: { ARMOR3: { c: [0.7, 0.06, 0.05], r: 0.55, cls: 'PAINT', p1: 0, p2: 0.2 }, GOLD: { c: [0.86, 0.62, 0.28], r: 0.3, m: 1, cls: 'METAL' }, GLOW: { c: [0.05, 0.05, 0.05], r: 0.3, cls: 'GLOW', e: [3.4, 1.3, 0.5] } }, glow: [1, 0.3, 0.2], detail: 3 }) };
  }
  const bone = new THREE.Bone(); bone.position.set(0.0, 0.18, -0.17); bone.rotation.x = -0.12;
  model.rig.b('chest').add(bone);
  const mesh = model.inst.attach(mechMesh(banner.geo, banner.set, [bone]));
  model.group.add(mesh); model.banner = { bone, mesh };
}

// the kit of one unit type: geometry, material set, rig definition. The three original types are built at boot,
// the others the first time they are asked for (waves.js asks ahead of a wave, see prewarmAndroidKind)
function buildKit(type) {
  const T = ANDROID_TYPES[type], def = machineDef(type);
  if (T.bones) for (const b of T.bones) def.push(b);
  const rig = new Rig(def), K = buildAndroid(type, rig);
  K.def = def; K.wm = weaponMount(rig);
  K.set = makeMechSet({ palette: palette(type), glow: T.glow, detail: T.detail || 3.2 });
  return K;
}
function kitFor(type) {
  prewarmAndroid();
  return shared.kits[type] || (shared.kits[type] = buildKit(type));
}
export function prewarmAndroidKind(type) { if (ANDROID_TYPES[type]) kitFor(type); }

export function prewarmAndroid() {
  if (shared) return shared;
  shared = { kits: {} };
  for (const type of ['trooper', 'gunner', 'elite']) shared.kits[type]=buildKit(type);
  // compile the machine shaders now instead of at the first spawn
  const G = typeof window !== 'undefined' ? window.__G : null;
  if (G && G.renderer && G.camera) prewarmMech(G.renderer, G.camera, [shared.kits.trooper.set, prewarmDrone().set]);
  return shared;
}

export class Android {
  constructor(scene, type) {
    const T = ANDROID_TYPES[type], K = kitFor(type);
    this.type = type; this.spec = T;
    this.servoTime = this.gripAmount = this.chargeLevel = 0;
    this.rig = new Rig(K.def);
    this.rig.worldScale = T.scale;
    this.group = new THREE.Group();
    this.group.scale.setScalar(T.scale);
    this.group.add(this.rig.root);
    // per-instance levels; `set`/`sets` keep the toon-set shape (uniforms.uFlash / uDissolve / uCharge)
    this.inst = new MechInst(); this.set = this.inst; this.sets = [this.inst];
    this.mesh = this.inst.attach(mechMesh(K.geo, K.set, this.rig.skeleton));
    this.group.add(this.mesh);
    scene.add(this.group);
    this.scene = scene;
    this.blob = makeBlob(0.62); this.group.add(this.blob);
    // weapon mount (same convention as the heroine: blade axis = hand +Z in bind)
    this.weapon = new THREE.Group();
    this.weapon.matrix.copy(K.wm.local); this.weapon.matrix.decompose(this.weapon.position, this.weapon.quaternion, this.weapon.scale);
    this.rig.b('handR').add(this.weapon);
    this.sword = { group: this.weapon };
    const e0 = K.wm.e0, b0 = K.wm.b0;
    this.handBasisInv = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(b0, e0, new THREE.Vector3().crossVectors(b0, e0))).invert();
    this.glowColor = T.glow;
    this.tipLocal = new THREE.Vector3(...K.tip); this.baseLocal = new THREE.Vector3(...K.base);
    if (type === 'elite' || T.blade) {
      const M = eliteBladeMats(T.blade ? T.blade.col : undefined), L = T.blade ? T.blade.len : 1, y0 = T.blade ? T.blade.y : 0.72;
      const blade = new THREE.Mesh(M.coreGeo, M.core); blade.scale.set(1, L, 0.45); blade.position.y = y0; blade.frustumCulled = false; this.weapon.add(blade);
      const shell = new THREE.Mesh(M.shellGeo, M.shell); shell.scale.set(1, L, 1); shell.position.y = y0; shell.frustumCulled = false; this.weapon.add(shell);
      this.blade = [blade, shell];
    }
    if (T.init) T.init(this);
  }
  // per-frame pose work of the kind (after the animator)
  post(dt) { driveFrame(this,dt); if (this.spec.post) this.spec.post(this, dt); }
  setFlash(r, g, b, a) { this.inst.setFlash(r, g, b, a); }
  setDissolve(v) { this.inst.setDissolve(v); }
  // wind-up telegraph: sensors and weapon flare, the body flushes with the unit's glow colour
  setCharge(v) { this.chargeLevel = v; this.inst.setCharge(v); const e = this.inst.emis; e.x = 1 + v * 2.5; e.y = 1 + v * 0.8; }
  weaponWorld(outBase, outTip) { outBase.copy(this.baseLocal).applyMatrix4(this.weapon.matrixWorld); outTip.copy(this.tipLocal).applyMatrix4(this.weapon.matrixWorld); }
  dispose() { this.scene.remove(this.group); this.rig.skeleton.dispose(); if (this.banner) this.banner.mesh.skeleton.dispose(); }   // geometry and materials are shared; only the bone textures are ours
}
