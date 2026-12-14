import {firebird} from './astra_guard.js';
// Tower guardian "Yatagarasu": the three-legged sun crow as a war machine. Armoured fuselage with the barrier furnace in
// its breast, a segmented sun wheel on its back, articulated wings (15 m tip to tip) whose feathers are blade panels over a
// second rank of lit covert blades, three long talon legs, vectoring thrusters and a sensor head. One skinned mesh of rigid
// pieces on the realistic machine material, plus thruster flames. Posed procedurally: named presets blended per joint, a
// flap overlay, head look.
//   body frame: +Z = beak, +Y = up, +X = left.   wing pieces run along +X (left) / -X (right).   feathers run along -Z.
import { Bones } from './mech_geo.js';
import { makeMechSet, mechMesh } from './mech_mat.js';
import { GU, NOISE_GLSL } from './toon.js';

export const YW1 = 2.35, YW2 = 2.25, YW3 = 1.05, YTH = 1.2, YSH = 1.35;
// Vapour-deposited black over titanium. The outer cover is intentionally
// less reflective than the ground surfaces at the pivots.
const GLOW = [1,.532,.317];
const PAL = {
  ARMOR:  { c: [.063,.067,.069], r:.354, m:.61, cls:'METAL' },
  ARMOR2: { c: [.208,.216,.222], r:.318, m:.765, cls:'METAL' },
  ARMOR3: { c: [.332,.314,.283], r:.276, m:.852, cls:'METAL' },
  LENS:   { c: [.012,.016,.019], r:.065, cls:'LENS', e:[3.93,1.489,.553] },
  GLOW:   { c: [.04,.035,.025], r:.28, cls:'GLOW', e:[1.731,.643,.256] },
  GLOW2:  { c: [.042,.046,.05], r:.304, cls:'GLOW', e:[1.082,1.636,2.273] },
  CORE:   { c: [.038,.031,.029], r:.312, cls:'CORE', e:[2.762,1.482,.671] },
  VENT:   { c: [.054,.056,.058], r:.519, m:.83, cls:'VENT', p1:.021 },
};
const FEATHERS = [
  { seg: 1, x: [0.62, 1.2, 1.8], L: [1.75, 1.88, 2.0], w: 0.6, fan: [0.0, -0.03, -0.06] },
  { seg: 2, x: [0.34, 0.86, 1.4, 1.9], L: [2.1, 2.2, 2.3, 2.4], w: 0.55, fan: [-0.08, -0.12, -0.17, -0.24] },
  { seg: 3, x: [0.09, 0.32, 0.55, 0.78, 1.0], L: [2.5, 2.7, 2.8, 2.65, 2.3], w: 0.44, fan: [-0.32, -0.54, -0.78, -1.04, -1.32] },
];
const TAIL_L = [2.0, 2.3, 2.5, 2.3, 2.0];
const HIPS = { A: [0.56, -0.42, 0.55], B: [-0.56, -0.42, 0.55], C: [0, -0.38, -1.0] };
const HALO = [0, 1.05, -0.75];

function build(B){return firebird(B,FEATHERS,[YW1,YW2,YW3,YTH,YSH],TAIL_L);}

// ---- joint presets. Wing angles are for the left wing (mirrored for the right):
// w1y sweep back, w1z raise, w1x twist; w2 / w3 likewise. fanK scales the feathers' rest fan, fan adds to it, fp pitches them.
// legs: th = thigh swing (+ back), sh = knee, ft = ankle, cl = claw curl (+ closed); F = front pair, R = rear leg.
const P0 = { w1x: 0, w1y: -0.053, w1z: .329, w2y: .089, w2z: -.333, w3y: .258, w3z: -.268, fanK: 1, fan: 0, fp: 0, thF: 1.3, shF: -2.2, ftF: 0.6, clF: 0.9, thR: 1.35, shR: -2.2, ftR: 0.6, clR: 0.9, splay: 0.05, neck: 0, head: 0, jaw: 0, tailFan: 0.13, tailP: 0, noz: -0.15 };
export const YATA_POSES = {
  glide: P0,
  hover: Object.assign({}, P0, { w1y:-.13,w1z:.452,w2z:-.276,w3y:.235,w3z:-.337, thF: 0.9, shF: -1.7, thR: 1.1, shR: -1.9, neck: 0.1, head: 0.25, tailFan: 0.2, tailP: 0.25, noz: -1.05 }),
  fold: Object.assign({}, P0, { w1y: 1.25, w1z: -0.25, w2y: -2.55, w2z: 0.0, w3y: 2.7, fanK: 0.12, thF: -0.7, shF: 1.5, ftF: -0.8, clF: 0.5, thR: 0.7, shR: -1.65, ftR: 0.95, clR: 0.5, neck: -0.25, head: 0.75, tailFan: 0.04, tailP: 0.3, noz: -0.6 }),
  stand: Object.assign({}, P0, { w1y: 0.75, w1z: 0.12, w2y: -1.2, w2z: -0.1, w3y: 1.3, fanK: 0.5, thF: -0.85, shF: 1.85, ftF: -1.0, clF: 0.1, thR: 0.75, shR: -1.75, ftR: 1.0, clR: 0.1, splay: 0.3, neck: 0.05, head: 0.3, tailFan: 0.1, tailP: 0.2, noz: -0.9 }),
  dive: Object.assign({}, P0, { w1y: 0.95, w1z: 0.35, w2y: -0.35, w2z: 0.05, w3y: 0.95, fanK: 0.45, thF: -1.25, shF: 0.55, ftF: 0.35, clF: -0.55, thR: 0.2, shR: -0.5, ftR: 0.6, clR: -0.4, splay: 0.22, neck: -0.2, head: 0.5, tailFan: 0.05, noz: 0.1 }),
  grab: Object.assign({}, P0, { w1y: 0.3, w1z: 0.75, w2y: 0.0, w2z: 0.3, w3y: 0.2, w3z: 0.15, fanK: 1.1, thF: -0.9, shF: 1.2, ftF: -0.5, clF: 1.0, thR: 0.6, shR: -1.4, ftR: 0.8, clR: 1.0, splay: 0.25, neck: 0.25, head: 0.5, tailFan: 0.3, tailP: 0.5, noz: -1.3 }),
  swipeUp: Object.assign({}, P0, { w1y: 0.0, w1z: 0.6, w2z: 0.25, fanK: 1.1, thF: -1.75, shF: 1.6, ftF: -0.2, clF: -0.7, thR: 0.9, shR: -1.8, splay: 0.3, neck: -0.2, head: 0.3, tailFan: 0.3, tailP: 0.6, noz: -1.35 }),
  swipe: Object.assign({}, P0, { w1y: 0.35, w1z: -0.15, w2z: -0.2, fanK: 1.0, thF: -0.75, shF: 0.25, ftF: 0.3, clF: 0.7, thR: 0.9, shR: -1.8, splay: 0.15, neck: 0.15, head: 0.45, tailFan: 0.2, tailP: -0.2, noz: -0.8 }),
  volley: Object.assign({}, P0, { w1y: -0.22, w1z: 0.72, w1x: -0.35, w2y: -0.1, w2z: 0.3, w3y: 0.0, w3z: 0.2, fanK: 1.25, fan: -0.1, fp: 0.5, thF: 0.9, shF: -1.7, thR: 1.1, shR: -1.9, neck: 0.15, head: 0.35, tailFan: 0.32, tailP: 0.55, noz: -1.2 }),
  laser: Object.assign({}, P0, { w1y: 0.3, w1z: 0.3, w2y: -0.1, w2z: 0.1, w3y: 0.4, neck: 0.55, head: 0.75, jaw: 0.6, tailFan: 0.2, tailP: -0.15, noz: -0.5 }),
  bomb: Object.assign({}, P0, { w1y: 0.2, w1z: 0.22, w2z: 0.05, neck: 0.3, head: 0.4, tailFan: 0.24, noz: -0.35 }),
  buffetUp: Object.assign({}, P0, { w1y: 0.35, w1z: 1.05, w1x: -0.3, w2y: 0.0, w2z: 0.35, w3z: 0.2, fanK: 1.3, fp: 0.2, thF: -0.95, shF: 2.0, ftF: -1.05, clF: 0.1, thR: 0.8, shR: -1.85, ftR: 1.05, clR: 0.1, splay: 0.35, neck: -0.35, head: 0.2, jaw: 0.35, tailFan: 0.3, tailP: 0.5, noz: -0.9 }),
  buffetDown: Object.assign({}, P0, { w1y: -0.5, w1z: -0.42, w1x: 0.5, w2y: -0.2, w2z: -0.2, w3z: -0.1, fanK: 1.3, fp: -0.3, thF: -0.7, shF: 1.6, ftF: -0.9, clF: 0.1, thR: 0.7, shR: -1.6, ftR: 0.9, clR: 0.1, splay: 0.35, neck: 0.3, head: 0.6, jaw: 0.5, tailFan: 0.3, tailP: -0.1, noz: -0.9 }),
  crash: Object.assign({}, P0, { w1y: 0.25, w1z: -0.2, w2y: 0.35, w2z: -0.18, w3y: 0.5, w3z: -0.1, fanK: 0.8, fp: -0.1, thF: -0.4, shF: 2.3, ftF: -1.3, clF: 0.6, thR: 1.2, shR: -2.3, ftR: 1.2, clR: 0.6, splay: 0.7, neck: 0.75, head: -0.2, jaw: 0.3, tailFan: 0.22, tailP: -0.25, noz: -0.3 }),
  roar: Object.assign({}, P0, { w1y: -0.1, w1z: 0.55, w2z: 0.3, w3z: 0.25, fanK: 1.35, fp: 0.15, thF: 0.5, shF: -1.0, thR: 0.8, shR: -1.4, splay: 0.25, clF: -0.3, clR: -0.3, neck: -0.45, head: -0.1, jaw: 0.75, tailFan: 0.36, tailP: 0.5, noz: -1.25 }),
};
// a low run with the wings laid out flat (the wing-blade pass), and the sun stance: wings high, legs splayed, beak to the sky
YATA_POSES.pass = Object.assign({}, P0, { w1y: -0.05, w1z: 0.0, w2y: 0.02, w2z: -0.02, w3y: 0.05, fanK: 1.3, fp: 0.05, thF: 1.2, shF: -2.0, thR: 1.3, shR: -2.1, neck: 0.2, head: 0.3, tailFan: 0.3, tailP: 0.0, noz: 0.0 });
YATA_POSES.sun = Object.assign({}, P0, { w1y: -0.15, w1z: 0.85, w1x: -0.25, w2y: -0.05, w2z: 0.4, w3z: 0.3, fanK: 1.4, fp: 0.3, thF: 0.3, shF: -0.6, ftF: 0.2, clF: -0.6, thR: 0.5, shR: -0.8, ftR: 0.3, clR: -0.6, splay: 0.4, neck: -0.6, head: -0.3, jaw: 0.8, tailFan: 0.4, tailP: 0.6, noz: -1.35 });
const KEYS = Object.keys(P0);

const FLAME_V = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FLAME_F = /* glsl */`precision highp float; uniform float uTime, uPow, uHaze; varying vec2 vUv; varying vec3 vN; varying vec3 vW; ${NOISE_GLSL}
void main(){ float u = clamp(1.0 - vUv.y, 0.0, 1.0);        // 0 at the nozzle, 1 at the tip
  float fr = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
  float n = vnoise(vec2(vUv.x * 9.0, u * 4.0 - uTime * 11.0)) * 0.6 + vnoise(vec2(vUv.x * 21.0, u * 9.0 - uTime * 17.0)) * 0.4;
  float body = pow(1.0 - u, 1.6) * smoothstep(0.0, 0.05, u);
  float dia = 0.75 + 0.25 * sin(u * 34.0 - uTime * 6.0);       // shock diamonds
  vec3 hot = mix(vec3(0.89, 1.36, 2.37), vec3(3.2, 2.7, 2.4), pow(1.0 - u, 3.0)) * dia;
  vec3 haze = vec3(1.0, 0.72, 0.5) * 0.16;
  vec3 c = mix(hot * body * (0.55 + 0.7 * n) * pow(fr, 1.3), haze * (0.3 + n) * (1.0 - u) * smoothstep(0.0, 0.1, u) * pow(fr, 0.6), uHaze);
  gl_FragColor = vec4(c * uPow, 1.0); }`;

export class YataModel {
  constructor() {
    const B = this.B = new Bones(), t0 = performance.now();
    B.add('body', null);
    B.add('neck', 'body', [0, 0.28, 1.6]); B.add('head', 'neck', [0, 0, 0.8]); B.add('jaw', 'head', [0, -0.035, 0.24]);
    for (let t = 0; t < 5; t++) B.add('tail' + t, 'body', [(t - 2) * 0.2, 0.1, -2.05]);
    B.add('halo', 'body', HALO);
    B.add('nozL', 'body', [0.62, 0.22, -1.9]); B.add('nozR', 'body', [-0.62, 0.22, -1.9]);
    this.feathers = { L: [], R: [] };
    for (const sd of ['L', 'R']) {
      const m = sd === 'L' ? 1 : -1;
      B.add('w1' + sd, 'body', [m * 0.72, 0.38, 0.45]); B.add('w2' + sd, 'w1' + sd, [m * YW1, 0, 0]); B.add('w3' + sd, 'w2' + sd, [m * YW2, 0, 0]);
      for(let s=1;s<=3;s++)B.add('covert'+s+sd, 'w'+s+sd, [0,-.104,-.081]);
      for (const F of FEATHERS) for (let j = 0; j < F.x.length; j++) {
        const n = 'f' + sd + F.seg + '_' + j; B.add(n, 'w' + F.seg + sd, [m * F.x[j], -0.03 - j * 0.004, -0.2]);
        this.feathers[sd].push({ b: B.b(n), fan: F.fan[j], L: F.L[j], m, k: this.feathers[sd].length });
      }
    }
    for (const L of ['A', 'B', 'C']) { B.add('th' + L, 'body', HIPS[L]); B.add('sh' + L, 'th' + L, [0, -YTH, 0]); B.add('ft' + L, 'sh' + L, [0, -YSH, 0]); B.add('cl' + L, 'ft' + L, [0, -0.12, 0.14]); }
    this.geo = build(B);
    this.set = makeMechSet({ palette: PAL, glow: GLOW, detail: 1.0, shadowFade: 0.11 });
    this.mesh = mechMesh(this.geo, this.set, B.list);
    this.root = new THREE.Group(); this.root.rotation.order = 'YXZ';
    this.root.add(B.root, this.mesh);
    // thruster flames + exhaust shimmer
    this.flames = [];
    const fg = new THREE.CylinderGeometry(0.2, 0.03, 1, 12, 6, true); fg.rotateX(Math.PI / 2); fg.translate(0, 0, -0.5);   // base at the origin, tip at -Z
    const hg = new THREE.CylinderGeometry(0.26, 0.6, 1, 10, 4, true); hg.rotateX(Math.PI / 2); hg.translate(0, 0, -0.5);
    this.fgeo = [fg, hg];
    for (const n of ['nozL', 'nozR']) {
      const u = { uTime: GU.uTime, uPow: { value: 1 }, uHaze: { value: 0 } }, u2 = { uTime: GU.uTime, uPow: { value: 1 }, uHaze: { value: 1 } };
      const mk = (g, uu) => { const f = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: uu, vertexShader: FLAME_V, fragmentShader: FLAME_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); f.frustumCulled = false; f.position.z = -0.5; f.renderOrder = 13; B.b(n).add(f); return f; };
      this.flames.push({ core: mk(fg, u), haze: mk(hg, u2), u, u2 });
    }
    // soft blob under the machine (the projected shadow fades with height)
    this.blobU = { uA: { value: 0.5 } };
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.ShaderMaterial({ uniforms: this.blobU, transparent: true, depthWrite: false, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'precision highp float; uniform float uA; varying vec2 vP; void main(){ float d = length(vP); gl_FragColor = vec4(0.0, 0.0, 0.03, uA * smoothstep(1.0, 0.25, d)); }' }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.layers.set(1); this.blob.renderOrder = 2;
    this.cur = Object.assign({}, YATA_POSES.fold); this.tgt = YATA_POSES.fold; this.rate = 5; this.poseName = 'fold';
    this.flapPh = 0; this.flapAmp = 0; this.flapAmpT = 0; this.flapHz = 1.1;
    this.lookYaw = 0; this.lookPitch = 0; this.lookYawT = 0; this.lookPitchT = 0;
    this.throttle = 0; this.throttleT = 0;
    this.em = { eye: 1, weapon: 0, thrust: 0, core: 0.4 };       // targets for the four glow channels
    this.featherGlow = null;                                       // optional per-frame override of the weapon channel
    this.limp = 0; this.t = Math.random() * 10; this.haloSpin = 0.35; this.haloA = 0;
    this.update(0);
    console.log(`[yata] verts=${this.geo.attributes.position.count} bones=${B.list.length} build=${(performance.now() - t0) | 0}ms`);
  }
  pose(name, rate) { const p = YATA_POSES[name]; if (!p) return; this.tgt = p; this.poseName = name; if (rate) this.rate = rate; }
  snap(name) { Object.assign(this.cur, YATA_POSES[name]); this.tgt = YATA_POSES[name]; this.poseName = name; }
  flap(amp, hz) { this.flapAmpT = amp; if (hz) this.flapHz = hz; }
  look(yaw, pitch) { this.lookYawT = Math.max(-1.1, Math.min(1.1, yaw)); this.lookPitchT = Math.max(-0.7, Math.min(0.9, pitch)); }
  update(dt) {
    const c = this.cur, T = this.tgt, B = this.B, k = -Math.expm1(-dt*this.rate);
    this.t += dt;
    for (const key of KEYS) c[key] += (T[key] - c[key]) * k;
    this.flapAmp += (this.flapAmpT - this.flapAmp) * (-Math.expm1(-dt*5));
    this.flapPh += dt * this.flapHz * Math.PI * 2;
    this.lookYaw += (this.lookYawT - this.lookYaw) * (-Math.expm1(-dt*5)); this.lookPitch += (this.lookPitchT - this.lookPitch) * (-Math.expm1(-dt*5));
    this.throttle += (this.throttleT - this.throttle) * (-Math.expm1(-dt*6));
    const s1 = Math.sin(this.flapPh), s2 = Math.sin(this.flapPh - 0.9), c1 = Math.cos(this.flapPh), A = this.flapAmp;
    const tw = this.limp > 0 ? Math.sin(this.t * 23) * 0.02 * this.limp : 0;
    for (const sd of ['L', 'R']) {
      const m = sd === 'L' ? 1 : -1;
      B.b('w1' + sd).rotation.set(c.w1x + c1 * A * 0.3, m * c.w1y, m * (c.w1z + s1 * A + tw), 'YZX');
      B.b('w2' + sd).rotation.set(0, m * c.w2y, m * (c.w2z + s2 * A * 0.75), 'YZX');
      B.b('w3' + sd).rotation.set(0, m * c.w3y, m * (c.w3z + Math.sin(this.flapPh-1.501)*A*.65), 'YZX');
      // A second, independently pitching layer of short feathers hangs
      // below the spar and lags the leading edge through a downstroke.
      for(let j=1;j<=3;j++){
        const pass=Math.sin(this.flapPh-.43-j*.45);
        B.b('covert'+j+sd).rotation.set(c.fp*.52-.171+pass*A*.39,m*c.fan*.51,0,'YXZ');
      }
      for (const f of this.feathers[sd]) {
        const fl = Math.sin(this.t * 2.3 + f.k * 0.7) * 0.013 + Math.sin(this.flapPh-.71-f.k*.112) * A * (.143+.016*f.k) + .041 + f.k*.007;
        f.b.rotation.set(c.fp + fl, m * (f.fan * c.fanK + c.fan), 0, 'YXZ');
      }
    }
    for (const L of ['A', 'B', 'C']) {
      const fr = L !== 'C', m = L === 'A' ? 1 : L === 'B' ? -1 : 0;
      B.b('th' + L).rotation.set(fr ? c.thF : c.thR, 0, m * c.splay);
      B.b('sh' + L).rotation.x = fr ? c.shF : c.shR; B.b('ft' + L).rotation.x = fr ? c.ftF : c.ftR; B.b('cl' + L).rotation.x = fr ? c.clF : c.clR;
    }
    B.b('neck').rotation.set(-0.35 + c.neck + this.lookPitch * 0.45, this.lookYaw * 0.5, 0, 'YXZ');
    B.b('head').rotation.set(0.35 + c.head + this.lookPitch * 0.55, this.lookYaw * 0.5, 0, 'YXZ');
    B.b('jaw').rotation.x = c.jaw+.019*(1+Math.sin(2.36*this.t));
    for (let t = 0; t < 5; t++) B.b('tail' + t).rotation.set(c.tailP + Math.sin(this.t * 1.7 + t) * 0.015, (t - 2) * c.tailFan, 0, 'YXZ');
    B.b('nozL').rotation.x = c.noz; B.b('nozR').rotation.x = c.noz;
    this.haloA += dt * this.haloSpin; B.b('halo').rotation.set(.149+.086*Math.sin(this.t*.77),.069*Math.sin(this.t*.413),this.haloA,'YXZ');
    // glow levels and flames
    const E = this.set.uniforms.uEmis.value, e = this.em, ke = Math.min(1, dt * 8 + (dt > 0 ? 0 : 1));
    E.x += (e.eye - E.x) * ke; E.y += (e.weapon - E.y) * ke; E.z += ((0.25 + this.throttle * 1.3) * (e.thrust > 0 ? 1 : 0) - E.z) * ke; E.w += (e.core - E.w) * ke;
    for (const f of this.flames) {
      const th = this.throttle * (e.thrust > 0 ? 1 : 0), fl = 0.9 + 0.1 * Math.sin(this.t * 47);
      f.core.visible = f.haze.visible = th > 0.02;
      f.core.scale.set(1, 1, (0.5 + th * 1.9) * fl); f.haze.scale.set(1, 1, 1.4 + th * 2.6);
      f.u.uPow.value = 0.5 + th * 1.2; f.u2.uPow.value = 0.6 + th * 0.8;
    }
  }
  // ---- world-space points the fight needs
  talon(out) { const a = this.B.b('clA'), b = this.B.b('clB'); a.getWorldPosition(out); return out.add(_t.setFromMatrixPosition(b.matrixWorld)).multiplyScalar(0.5); }
  mouth(out) { return out.set(0, -0.1, 0.75).applyMatrix4(this.B.b('head').matrixWorld); }
  eye(out) { return out.set(0, 0.1, 0.45).applyMatrix4(this.B.b('head').matrixWorld); }
  halo(out) { return out.setFromMatrixPosition(this.B.b('halo').matrixWorld); }
  wingTip(sd, out) { return out.set((sd === 'L' ? 1 : -1) * (YW3 + 0.1), 0, 0).applyMatrix4(this.B.b('w3' + sd).matrixWorld); }
  featherTip(sd, n, out) { const f = this.feathers[sd][n % this.feathers[sd].length]; return out.set(0, 0, -f.L * 0.9).applyMatrix4(f.b.matrixWorld); }
  part(name, out) { return out.setFromMatrixPosition(this.B.b(name).matrixWorld); }
  dispose() { this.geo.dispose(); this.mesh.skeleton.dispose(); this.set.main.dispose(); if (this.set.shadow) this.set.shadow.dispose(); for (const g of this.fgeo) g.dispose(); for (const f of this.flames) { f.core.material.dispose(); f.haze.material.dispose(); } this.blob.geometry.dispose(); this.blob.material.dispose(); }
}
const _t = new THREE.Vector3();
