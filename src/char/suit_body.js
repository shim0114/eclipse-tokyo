// The "lunar frame": Kaguya's combat suit. Its own sculpt of the body (a slimmer waist, a longer line through hip and leg), the
// relief of the suit's hard parts (plates, rings, the spine unit), and its surface: a full-cover suit of matte weave, polished
// polymer, ribbed flex zones and white ceramic plate, lit as real materials (toon.js gReal) with fine detail in a bump map.
// The landmarks below are shared by the relief (JS, baked into the mesh) and the surface (GLSL): keep the two in step.
import { SDF, meshSDF } from '../core/sdf.js';
import { skinWeightsFromSDF } from './heroine_body.js';
import { makeToonSet, applyToonSet } from './toon.js';

const S2 = Math.SQRT1_2;
export const SUIT_SHOULDER = 0.141;      // half the width between her shoulder joints (the rig is built to it: heroine.js)
const SH = [SUIT_SHOULDER, 1.408, -0.012]; // shoulder joint
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const sband = (a, b, v, w = 0.004) => sst(a - w, a + w, v) * (1 - sst(b - w, b + w, v));

// ---- landmarks (bind pose, metres) ----
const legZc = (y) => (y > 0.515 ? 0.006 * (0.93 - y) / 0.415 : -0.018 + 0.024 * (y - 0.115) / 0.4);   // the leg's axis in z
const bootTop = (f) => 0.452 + 0.02 * f;                       // f: front-ness around the leg (sin of the angle)
const kneeD = (ax, y) => { const kx = Math.abs(ax - 0.09) / 0.035, ky = (y - 0.532) / 0.054; return Math.pow(kx, 1.45) + (ky > 0 ? Math.pow(ky, 1.6) : Math.pow(-ky / 1.6, 1.15)); };
const plateC = (y) => 0.088 + 0.075 * (1 - sst(0.67, 0.81, y)) + 0.2 * sst(0.962, 0.985, y);   // hip / thigh plate: ax - 0.9|z| > plateC
// the greave: a blade of plate down the front of the shin, a little to the outside (la: angle around the leg, 0 = outside, pi/2 = front)
const greaveSd = (la, y, bt) => { const ga = Math.abs(la - 1.4), hw = 0.58 + 0.34 * sst(0.2, 0.45, y); return Math.min(hw - ga, (bt - 0.05 * (ga / hw) * (ga / hw) - y) * 9, (y - 0.172) * 9); };
const beltY = (z) => 1.012 - 0.1 * z;                          // the belt sits lower in front
const ubY = (ax) => 1.236 + 5.0 * (ax - 0.066) * (ax - 0.066);   // the line under the bust
const yokeY = (ax, z) => {                                      // lower edge of the shoulder yoke
  const fr = 1.395 - 0.05 * Math.exp(-(ax / 0.03) * (ax / 0.03)) - 0.012 * sst(0.09, 0.13, ax);
  const bk = 1.35 + 0.014 * sst(0.03, 0.1, ax);
  return bk + (fr - bk) * sst(-0.03, 0.01, z);
};

function suitRelief(x, y, z, d) {
  if (Math.abs(d) > 0.03) return d;
  const ax=Math.abs(x),qx=ax-SH[0],qy=y-SH[1],qz=z-SH[2];
  const t=(qx-qy)*S2,px=qx-S2*t,py=qy+S2*t;
  let off=0.0018;
  if(t>0.02&&Math.hypot(px,py,qz)<0.066) off+=0.0013*sband(.46,.495,t);
  else if(y<.91){
    off+=0.004*sband(.28,.91,y,.014); // tailored ease through the technical trousers
    off+=0.0024*(1-sst(.275,.285,y));
    off+=0.0025*(1-sst(.012,.02,y));
  }else if(ax<.2){
    off+=0.002*sband(1.075,1.105,y);
    off+=0.0022*sband(1.455,1.485,y);
  }
  return d-off;
}

export function buildSuitBodySDF(rig) {
  const I = rig.index;
  const s = new SDF();
  s.slack = 0.018;
  const both = (fn) => { fn(1, 'L'); fn(-1, 'R'); };
  const gl = (sd) => (I['glute' + sd] !== undefined ? I['glute' + sd] : I.hips);
  // ---- torso: pelvis, belly, waist, ribcage, shoulder girdle ----
  s.ellipsoid([0, 0.965, -0.002], [0.171, 0.105, 0.104], { bone: I.hips, k: 0 });
  both((m, sd) => s.ellipsoid([m * 0.071, 0.944, -0.068], [0.09, 0.098, 0.089], { bone: gl(sd), k: 0.045 }));
  s.ellipsoid([0, 1.03, 0.006], [0.119, 0.088, 0.082], { bone: I.hips, k: 0.045 });
  s.ellipsoid([0, 1.135, -0.002], [0.088, 0.11, 0.067], { bone: I.spine, k: 0.042 });
  s.ellipsoid([0, 1.29, -0.01], [0.119, 0.13, 0.087], { bone: I.chest, k: 0.05 });
  s.rcone([-0.074, 1.39, -0.016], [0.074, 1.39, -0.016], 0.037, 0.037, { bone: I.chest, k: 0.04 });
  both((m) => s.rcone([0, 1.462, -0.026], [m * 0.096, 1.408, -0.018], 0.027, 0.026, { bone: I.chest, k: 0.03 }));      // (the line from neck to shoulder slopes: that is what a long neck is)
  both((m) => s.ellipsoid([m * 0.068, 1.33, -0.08], [0.05, 0.062, 0.02], { bone: I.chest, k: 0.04 }));           // shoulder blades
  s.rcone([0, 1.07, -0.082], [0, 1.4, -0.108], 0.011, 0.011, { bone: I.chest, k: 0.03, op: 1 });                 // the furrow of the spine
  s.rcone([0, 1.065, 0.083], [0, 1.2, 0.083], 0.007, 0.007, { bone: I.spine, k: 0.03, op: 1 });                  // the midline of the belly
  // bust
  both((m, sd) => {
    s.ellipsoid([m * 0.064, 1.303, 0.049], [0.064, 0.075, 0.051], { bone: I['bust' + sd], k: 0.05, rot: [0.24, m * 0.2, 0] });
    s.ellipsoid([m * 0.066, 1.288, 0.063], [0.05, 0.048, 0.041], { bone: I['bust' + sd], k: 0.04 });
  });
  // neck
  s.rcone([0, 1.43, -0.02], [0, 1.565, 0.0], 0.0375, 0.0305, { bone: I.neck, k: 0.026 });
  // ---- arms (A pose, 45 degrees) ----
  both((m, sd) => {
    const S = [m * SH[0], SH[1], SH[2]];
    const dir = [m * S2, -S2, 0];
    const at = (t, o = [0, 0, 0]) => [S[0] + dir[0] * t + m * o[0], S[1] + dir[1] * t + o[1], S[2] + o[2]];
    s.sphere(at(0.006), 0.037, { bone: I['uarm' + sd], k: 0.032 });
    s.ellipsoid(at(0.05, [0.004, 0.004, 0]), [0.031, 0.047, 0.034], { bone: I['uarm' + sd], k: 0.03, rot: [0, 0, m * 0.785] });   // deltoid
    s.rcone(at(0.02), at(0.26), 0.034, 0.0275, { bone: I['uarm' + sd], k: 0.03 });
    s.sphere(at(0.262, [0, 0, -0.012]), 0.021, { bone: I['farm' + sd], k: 0.02 });                                              // point of the elbow
    s.rcone(at(0.26), at(0.345), 0.0285, 0.031, { bone: I['farm' + sd], k: 0.022 });
    s.rcone(at(0.345), at(0.492), 0.031, 0.0205, { bone: I['farm' + sd], k: 0.02 });
  });
  // ---- legs: the widest point sits at the hip joint and the thigh tapers early, which is what makes a leg read long ----
  both((m, sd) => {
    const K = [m * 0.09, 0.515, 0.006], A = [m * 0.092, 0.115, -0.018];
    s.rcone([m * 0.094, 0.89, -0.006], K, 0.09, 0.0455, { bone: I['thigh' + sd], k: 0.04 });
    s.ellipsoid([m * 0.092, 0.815, -0.012], [0.075, 0.15, 0.087], { bone: I['thigh' + sd], k: 0.03 });
    s.ellipsoid([m * 0.09, 0.72, 0.02], [0.048, 0.14, 0.048], { bone: I['thigh' + sd], k: 0.04 });           // front of the thigh
    s.ellipsoid([m * 0.089, 0.7, -0.028], [0.049, 0.13, 0.044], { bone: I['thigh' + sd], k: 0.04 });         // back of the thigh
    s.sphere([m * 0.09, 0.517, 0.012], 0.0445, { bone: I['shin' + sd], k: 0.022 });
    s.ellipsoid([m * 0.09, 0.526, 0.043], [0.024, 0.03, 0.014], { bone: I['shin' + sd], k: 0.02 });          // kneecap
    s.rcone(K, A, 0.042, 0.0262, { bone: I['shin' + sd], k: 0.02 });
    s.ellipsoid([m * 0.09, 0.402, -0.026], [0.042, 0.095, 0.0455], { bone: I['shin' + sd], k: 0.03 });       // calf, high
    s.rcone(A, [m * 0.092, 0.036, 0.074], 0.0315, 0.0285, { bone: I['foot' + sd], k: 0.02 });
    s.ellipsoid([m * 0.092, 0.025, 0.112], [0.033, 0.023, 0.054], { bone: I['foot' + sd], k: 0.02 });
    s.rcone([m * 0.092, 0.1, -0.046], [m * 0.092, 0.012, -0.059], 0.0235, 0.0115, { bone: I['foot' + sd], k: 0.014 });
  });
  s.post = suitRelief;
  return s;
}

const F = (v) => (+v).toFixed(5);
export const SUIT_SURF_GLSL = /* glsl */`
uniform vec3 C_SKIN, C_BLACK, C_WHITE, C_GOLD, C_VIOLET, E_GLOW;
uniform sampler2D uDecal;
float aastep(float e,float v){float w=fwidth(v)*.85+1e-5;return smoothstep(e-w,e+w,v);}
float band(float a,float b,float v){return aastep(a,v)*(1.0-aastep(b,v));}
Surf surface(vec3 p,vec3 N){
  Surf s;s.skin=0.0;s.spec=.065;s.gloss=36.0;s.emis=vec3(0.0);s.rim=.9;s.shadow=0.0;
  float ax=abs(p.x),front=smoothstep(-.02,.02,p.z);
  s.base=C_BLACK*(1.02+.10*smoothstep(.02,.12,ax));
  float boot=1.0-aastep(.282,p.y);
  s.base=mix(s.base,C_BLACK*.58,boot);s.spec=mix(s.spec,.27,boot);s.gloss=mix(s.gloss,65.0,boot);
  float sole=1.0-aastep(.02,p.y);s.base=mix(s.base,C_BLACK*.35,sole);
  float side=band(.11,.155,ax-.35*abs(p.z))*band(.77,.955,p.y)*step(0.0,p.x);
  s.base=mix(s.base,C_WHITE*.88,side);
  float trim=band(.11,.113,ax-.35*abs(p.z))*band(.79,.94,p.y)*step(0.0,p.x);
  s.base=mix(s.base,C_VIOLET,trim*.65);
  float seam=band(.035,.037,abs(ax-.09))*band(.29,.76,p.y)*front;
  s.base=mix(s.base,C_BLACK*1.5,seam*.55);
  float belt=band(1.075,1.105,p.y);
  s.base=mix(s.base,C_BLACK*.50,belt);
  vec3 q=vec3(ax,p.y,p.z)-vec3(${F(SH[0])},${F(SH[1])},${F(SH[2])});
  vec3 ad=vec3(.70711,-.70711,0.0);float armT=dot(q,ad),armR=length(q-ad*armT);
  float sleeve=step(.02,armT)*(1.0-smoothstep(.058,.07,armR));
  float elbow=band(.22,.30,armT)*sleeve;
  float neck=band(1.44,1.487,p.y)*(1.0-aastep(.07,ax));
  float rib=max(elbow,neck);
  float ru=mix(p.y,armT,sleeve)*1000.0;
  float ribbing=cos(ru)*(1.0-smoothstep(.6,1.8,fwidth(ru)));
  s.base*=1.0-rib*(.10+.055*ribbing);
  float zip=(1.0-aastep(.0012,ax))*band(1.22,1.47,p.y)*front;
  s.base=mix(s.base,mix(C_GOLD,C_WHITE,.7),zip*.8);
  gMetal=zip*.65;
  float cuff=band(.468,.49,armT)*sleeve;
  s.base=mix(s.base,C_BLACK*.48,cuff);
  float tag=band(-.112,-.108,p.x)*band(1.305,1.33,p.y)*front;
  s.base=mix(s.base,C_VIOLET,tag);s.emis=E_GLOW*tag*.075*min(uSuitGlow,1.4);
  float weave=sin((p.x+p.y*1.2)*2050.0)*(1.0-smoothstep(.5,1.6,fwidth((p.x+p.y*1.2)*2050.0)));
  s.base*=1.0+weave*.012*(1.0-boot);
  s.skin=aastep(1.487,p.y)*(1.0-sleeve);
  s.base=mix(s.base,C_SKIN,s.skin);s.spec=mix(s.spec,.025,s.skin);
  s.shadow-=1.25*smoothstep(-.0012,.0012,p.y-(1.51+4.5*ax*ax))*step(-.012,p.z)*s.skin;
  gReal=.28*(1.0-s.skin);gRough=mix(.68,.36,boot);gF0=.045;
  return s;
}
`;

// a small sheet of marks: unit code, maker's line, moon phases, a warning chevron (white on black; 4 x 2 cells)
function makeDecalTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 256);
  x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'left';
  const cell = (i, j) => [i * 256, j * 128];
  // (0,0) unit code
  { const [ox, oy] = cell(0, 0); x.font = '700 54px "Helvetica Neue", Arial, sans-serif'; x.fillText('KGY-07', ox + 14, oy + 44); x.font = '600 20px Arial, sans-serif'; x.fillText('LUNAR FRAME / TYPE-B', ox + 16, oy + 92); x.fillRect(ox + 14, oy + 72, 226, 3); }
  // (1,0) ticks and a number
  { const [ox, oy] = cell(1, 0); for (let i = 0; i < 16; i++) x.fillRect(ox + 14 + i * 14, oy + 22, i % 4 === 0 ? 6 : 3, i % 4 === 0 ? 48 : 30); x.font = '700 34px Arial, sans-serif'; x.fillText('02', ox + 16, oy + 98); x.font = '600 18px Arial, sans-serif'; x.fillText('PHOTON LINE', ox + 76, oy + 100); }
  // (2,0) chevrons
  { const [ox, oy] = cell(2, 0); x.lineWidth = 9; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(ox + 26 + i * 52, oy + 26); x.lineTo(ox + 58 + i * 52, oy + 64); x.lineTo(ox + 26 + i * 52, oy + 102); x.stroke(); } }
  // (3,0) moon phases
  { const [ox, oy] = cell(3, 0); for (let i = 0; i < 5; i++) { const cx = ox + 34 + i * 47, cy = oy + 52, r = 17; x.beginPath(); x.arc(cx, cy, r, 0, 6.2832); x.lineWidth = 3; x.stroke(); x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 6.2832); x.clip(); x.fillRect(cx - r, cy - r, r * 2 * (i / 4), r * 2); x.restore(); } x.font = '600 20px Arial, sans-serif'; x.fillText('TSUKUYOMI DRIVE', ox + 20, oy + 100); }
  // (0,1) small caption
  { const [ox, oy] = cell(0, 1); x.font = '700 40px Arial, sans-serif'; x.fillText('K-07', ox + 12, oy + 44); x.font = '600 22px Arial, sans-serif'; x.fillText('MOON RABBIT', ox + 14, oy + 96); x.fillRect(ox + 120, oy + 30, 110, 6); x.fillRect(ox + 120, oy + 46, 70, 6); }
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
let decalTex = null;

// sculpted once per resolution and shared by every wearer
const suitCache = new Map();
export function suitBodyGeometry(rig, h = 0.005) {
  if (suitCache.has(h)) return suitCache.get(h);
  const sdf = buildSuitBodySDF(rig);
  const t0 = performance.now();
  const mesh = meshSDF(sdf, [-0.62, -0.014, -0.215], [0.62, 1.6, 0.2], h);
  const t1 = performance.now();
  const sw = skinWeightsFromSDF(sdf, mesh, rig.bones.length, 0.05);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(sw.idx, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw.wts, 4));
  geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  console.log(`[suit body] verts=${mesh.count} tris=${mesh.indices.length / 3} mesh=${(t1 - t0) | 0}ms weights=${(performance.now() - t1) | 0}ms`);
  suitCache.set(h, geo);
  return geo;
}
const v3 = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
export function buildSuitBody(rig, pal, lite = false) {
  const src = suitBodyGeometry(rig, lite ? 0.0085 : 0.005);
  const geo = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) geo.setAttribute(k, k === 'position' || k === 'normal' ? src.attributes[k].clone() : src.attributes[k]);
  geo.setIndex(src.index);
  if (!decalTex) decalTex = makeDecalTexture();
  const set = makeToonSet(SUIT_SURF_GLSL, { skinning: true, bump: true, uniforms: { C_SKIN: v3(pal.skin), C_BLACK: v3(pal.suit), C_WHITE: v3(pal.white), C_GOLD: v3(pal.gold), C_VIOLET: v3(pal.accent), E_GLOW: v3(pal.glow), uDecal: { value: decalTex } } });
  const mats = applyToonSet(geo, set);
  const sm = new THREE.SkinnedMesh(geo, mats);
  sm.frustumCulled = false;
  sm.bind(rig.skeleton, new THREE.Matrix4());
  return { mesh: sm, set };
}
