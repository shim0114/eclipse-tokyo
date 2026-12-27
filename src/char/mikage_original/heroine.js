// Heroine "Kaguya": assembles rig, body, head, hair, cape, accessories and the photon katana.
import { Rig, humanoidDef } from './rig.js';
import { GU, makeToonSet, applyToonSet, solidSurf } from '../toon.js';
import { buildHeroineBody } from './heroine_body.js';
import { buildSuitBody, SUIT_SHOULDER } from './suit_body.js';
import { buildSuitGear } from './suit_gear.js';
import { buildHeroineHead, buildHeroineHairCap, headGroup, HEAD_SCALE, HAIR_COLORS, hairStyle } from './heroine_head.js';
import { FACE, FACE_DEF, EYES, MOUTHS } from './face_tex.js';
import { PAL_KAGUYA } from './palettes.js';
import { DEFAULT_LOOK } from './palettes.js';
import { hairUniforms } from './heroine_head.js';
const TALK_SHAPES = [MOUTHS.ah, MOUTHS.ah, MOUTHS.oh, MOUTHS.ee];
import { SoftSystem } from '../soft.js';
import { buildHand_, GRIP } from './hands.js';
import { Jiggle } from './jiggle.js';
import { BODY_MODE, trackBody } from '../body_mode.js';
import { SDF, meshSDF } from '../../core/sdf.js';

const DEG = Math.PI / 180;
const LUNA_HEAD = 1.0;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const _fq = new THREE.Quaternion(), _fm = new THREE.Matrix4(), _av = new THREE.Vector3(), _av2 = new THREE.Vector3();

const HAIR_STRAND_SURF = HAIR_COLORS + /* glsl */`
Surf surface(vec3 p, vec3 N){
  gSelf = 0.6; Surf s; s.skin = 0.0; s.spec = 0.0; s.gloss = 20.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  float t = vData.x, inner = vData.y, ac = vData.w;
  float streak = vnoise(vec2(ac * 3.5 + p.x * 40.0, t * 2.5));
  float fine = vnoise(vec2(ac * 17.0 + p.x * 190.0, t * 1.6));
  vec3 base = C_HAIR * (0.78 + 0.36 * streak + 0.2 * (fine - 0.5));
  float tip = smoothstep(0.68, 1.0, t);
  vec3 tipCol = mix(C_HAIR_IN, C_HAIR_IN2, smoothstep(0.86, 1.0, t)) * 0.8;      // (a shade under the colour itself: lit and bloomed at full strength the ends read as a pink tassel at her hip)
  base = mix(base, tipCol, tip * 0.72);
  vec3 innerCol = mix(C_HAIR_IN * 0.8, C_HAIR_IN2, t);
  float inn = inner * smoothstep(0.04, 0.25, t);
  base = mix(base, innerCol, inn);
  s.base = base;
  s.emis = base * (tip * 0.07 + inn * 0.18);
  return s;
}
`;

const CAPE_SURF = /* glsl */`
uniform vec3 uCapeOut, uCapeOut2, uCapeIn, uCapeIn2, C_GOLD, C_VIOLET;
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.0; s.gloss = 30.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  float t = vData.x, inner = vData.y, ac = abs(vData.w);
  vec3 outer = mix(uCapeOut, uCapeOut2, smoothstep(0.55, 1.0, t));
  float edge = smoothstep(0.80, 0.86, ac);
  outer = mix(outer, C_GOLD, edge);
  float line = smoothstep(0.62, 0.66, ac) * (1.0 - smoothstep(0.69, 0.73, ac)) * step(0.08, t);
  outer = mix(outer, C_VIOLET, line);
  vec2 lq = abs(fract(vec2(vData.w * 4.4, t * 21.0)) - 0.5); float ld = abs(lq.x + lq.y - 0.5);
  outer = mix(outer, outer * vec3(0.88, 0.85, 0.97), (1.0 - smoothstep(0.02, 0.05, ld)) * (1.0 - smoothstep(0.52, 0.6, ac)) * 0.4);
  float hair2 = smoothstep(0.745, 0.76, ac) * (1.0 - smoothstep(0.765, 0.78, ac)) * step(0.08, t);
  outer = mix(outer, C_GOLD, hair2 * 0.8);
  vec3 innerC = mix(uCapeIn, uCapeIn2, smoothstep(0.2, 1.0, t));
  float star = step(0.965, hash21(floor(vec2(vData.w * 9.0 + 20.0, t * 46.0))));
  float tw = 0.6 + 0.4 * sin(uTime * 3.0 + t * 40.0 + vData.w * 9.0);
  s.base = mix(outer, innerC, inner);
  s.spec = mix(0.5 * edge, 0.0, inner);
  s.emis = inner * (innerC * 0.35 + vec3(2.4, 2.1, 2.4) * star * tw) + (1.0 - inner) * line * C_VIOLET * 1.0;
  return s;
}
`;

const RIBBON_SURF = /* glsl */`
uniform vec3 uRib1, uRib2, C_GOLD;
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.25; s.gloss = 40.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  float t = vData.x, ac = abs(vData.w);
  vec3 c = mix(uRib1, uRib2, smoothstep(0.3, 1.0, t));
  c = mix(c, C_GOLD, smoothstep(0.78, 0.84, ac));
  s.base = c; s.emis = c * 0.18 * smoothstep(0.5, 1.0, t);
  return s;
}
`;

// The forms of her weapon (weapons.js has what each does in a fight). All of them are a hilt of dark lacquer, gold and white with a
// blade of light: L its length, base where it leaves the emitter, we / wf half-widths (edge-wise, flat-wise), curve how far the tip
// leans back, belly a swelling of the blade towards its middle (the glaive), grip the length of the handle and gy its middle
// (the main hand holds at the origin), lg where the other hand takes hold in a two-handed stroke.
export const SWORD_FORMS = {
  katana: { L: 0.98, base: 0.11, we: 0.0125, wf: 0.0048, curve: 0.045, belly: 0, grip: 0.25, gy: -0.06, tsuba: 0.031, lg: -0.115 },
  odachi: { L: 1.4, base: 0.125, we: 0.0185, wf: 0.006, curve: 0.085, belly: 0, grip: 0.37, gy: -0.105, tsuba: 0.04, lg: -0.17 },
  twin: { L: 0.72, base: 0.1, we: 0.0115, wf: 0.0046, curve: 0.03, belly: 0, grip: 0.2, gy: -0.045, tsuba: 0.026, lg: -0.115 },
  nagi: { L: 0.72, base: 0.7, we: 0.027, wf: 0.006, curve: 0.14, belly: 0.55, grip: 1.36, gy: -0.025, tsuba: 0.022, lg: -0.3, pole: 1 },
};
function buildSword(pal, form = 'katana') {
  const F = SWORD_FORMS[form] || SWORD_FORMS.katana;
  const g = new THREE.Group();
  const own = [];   // everything the sword allocates, so a rebuilt heroine can free it
  const mk = (geo, surf, opt = {}) => {
    const set = makeToonSet(surf, opt);
    const m = new THREE.Mesh(geo, applyToonSet(geo, set));
    m.frustumCulled = false;
    own.push(geo, set.main); if (set.outline) own.push(set.outline); if (set.shadow) own.push(set.shadow);
    return m;
  };
  const dark = solidSurf({ color: [0.13, 0.12, 0.19], spec: 0.5, gloss: 60 });
  const gold = solidSurf({ color: [0.93, 0.76, 0.46], spec: 0.9, gloss: 50 });
  const white = solidSurf({ color: [0.95, 0.94, 0.98], spec: 0.4, gloss: 50 });
  const glow = solidSurf({ color: pal.gem, emis: pal.gemE });
  // grip (local +Y is the blade axis; origin = where the main hand holds)
  const top = F.gy + F.grip / 2, bot = F.gy - F.grip / 2, gr = F.pole ? 0.0115 : 0.0125;
  const grip = mk(new THREE.CylinderGeometry(gr, gr + (F.pole ? 0 : 0.001), F.grip, 12), dark); grip.position.y = F.gy; g.add(grip);
  const ring = (y, surf, R = gr + 0.0013, r = 0.0028) => { const m = mk(new THREE.TorusGeometry(R, r, 6, 14), surf); m.rotation.x = Math.PI / 2; m.position.y = y; g.add(m); };
  if (F.pole) {
    // a shaft: bands where the hands go, a long collar under the blade, a spiked cap at the butt
    for (const [y, sf] of [[-0.5, gold], [-0.36, gold], [-0.24, white], [-0.12, gold], [0.12, gold], [0.24, white], [0.42, gold]]) ring(y, sf);
    const collar = mk(new THREE.CylinderGeometry(0.0125, 0.017, 0.11, 12), gold); collar.position.y = top - 0.075; g.add(collar);
    const butt = mk(new THREE.ConeGeometry(0.016, 0.07, 10), gold); butt.rotation.x = Math.PI; butt.position.y = bot - 0.03; g.add(butt);
    const pg = mk(new THREE.SphereGeometry(0.0125, 10, 8), glow); pg.position.y = bot + 0.012; g.add(pg);
  } else {
    const n = Math.max(3, Math.round(F.grip / 0.085));
    for (let i = 0; i < n; i++) ring(bot + 0.015 + (F.grip - 0.14) * (i / (n - 1)), i % 2 ? gold : white);
    ring(top - 0.013, gold);
    const pommel = mk(new THREE.SphereGeometry(0.0175, 12, 10), gold); pommel.position.y = bot - 0.007; pommel.scale.y = 0.8; g.add(pommel);
    const pg = mk(new THREE.SphereGeometry(0.009, 10, 8), glow); pg.position.y = bot - 0.022; g.add(pg);
  }
  // tsuba: crescent-cut ring guard
  const tsuba = mk(new THREE.TorusGeometry(F.tsuba, 0.0055, 8, 28), gold); tsuba.rotation.x = Math.PI / 2; tsuba.position.y = top + 0.007; g.add(tsuba);
  const tsubaIn = mk(new THREE.CylinderGeometry(F.tsuba - 0.001, F.tsuba - 0.001, 0.005, 24), dark); tsubaIn.position.y = top + 0.007; g.add(tsubaIn);
  const emitter = mk(new THREE.CylinderGeometry(0.011 + F.we * 0.2, 0.015, 0.036, 12), white); emitter.position.y = top + 0.028; g.add(emitter);
  const er = mk(new THREE.TorusGeometry(0.0125 + F.we * 0.2, 0.003, 6, 14), glow); er.rotation.x = Math.PI / 2; er.position.y = top + 0.043; g.add(er);
  // blade: gently curved, lens cross-section. edge towards local +X (its own origin is where it leaves the emitter, so it grows from there)
  const L = F.L, base = F.base, seg = 28, rad = 10;
  const bladeGeo = (wEdge, wFlat) => {
    const pos = [], nor = [], uv = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      const taper = t > 0.86 ? Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.86) / 0.14, 2))) : 1;
      const swell = 1 + F.belly * (Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.8) - 0.45);
      const y = t * L, cx = -F.curve * t * t;
      for (let j = 0; j < rad; j++) {
        const a = (j / rad) * Math.PI * 2;
        // the glaive's blade swells on its cutting side only
        const x = Math.cos(a) * wEdge * taper * (0.9 + 0.1 * t) * (F.belly ? (Math.cos(a) > 0 ? swell : 0.55) : 1), z = Math.sin(a) * wFlat * taper;
        pos.push(cx + x, y, z);
        const nx = Math.cos(a) * wFlat, nz = Math.sin(a) * wEdge, l = Math.hypot(nx, nz) || 1;
        nor.push(nx / l, 0, nz / l); uv.push(j / rad, t);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) {
      const a = i * rad + j, b = i * rad + (j + 1) % rad, c = a + rad, d = b + rad;
      idx.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    own.push(geo);
    return geo;
  };
  const bladeU = { uTime: GU.uTime, uCol: { value: new THREE.Color(pal.blade[0], pal.blade[1], pal.blade[2]) }, uPower: { value: 1 } };
  const core = new THREE.Mesh(bladeGeo(F.we, F.wf), new THREE.ShaderMaterial({
    uniforms: bladeU,
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime, uPower; uniform vec3 uCol; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){ float fr = 1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        float fl = 0.92 + 0.08 * sin(uTime * 47.0 + vUv.y * 30.0);
        vec3 c = mix(vec3(1.0, 0.97, 1.0) * 2.4, uCol * 3.2, smoothstep(0.25, 0.95, fr));
        gl_FragColor = vec4(c * fl * uPower, 1.0); }`,
  }));
  const shell = new THREE.Mesh(bladeGeo(F.we * 2.24, F.wf * 4.2), new THREE.ShaderMaterial({
    uniforms: bladeU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime, uPower; uniform vec3 uCol; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){ float nv = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        float a = pow(nv, 2.6) * (0.85 + 0.15 * sin(uTime * 31.0 - vUv.y * 22.0));
        gl_FragColor = vec4(uCol * 1.5 * a * uPower, 1.0); }`,
  }));
  own.push(core.material, shell.material);
  const blade = new THREE.Group(); blade.add(core, shell); blade.position.y = base; g.add(blade);
  core.frustumCulled = shell.frustumCulled = false;
  return { own, group: g, blade, bladeU, form, F, baseLocal: V3(0, base, 0), tipLocal: V3(-F.curve, base + L, 0), length: L };
}

function crescentGeo(R, r, off, depth) {
  // outer disc (radius R) minus a disc of radius r centred at (off, 0): crescent opening to +X
  const sh = new THREE.Shape();
  const N = 30;
  const xi = (R * R - r * r + off * off) / (2 * off);
  const yi = Math.sqrt(Math.max(1e-9, R * R - xi * xi));
  const t0 = Math.atan2(yi, xi), t1 = Math.atan2(yi, xi - off);
  const pts = [];
  for (let i = 0; i <= N; i++) { const a = t0 + (i / N) * (Math.PI * 2 - 2 * t0); pts.push([Math.cos(a) * R, Math.sin(a) * R]); }
  for (let i = 1; i < N; i++) { const a = (Math.PI * 2 - t1) - (i / N) * (Math.PI * 2 - 2 * t1); pts.push([off + Math.cos(a) * r, Math.sin(a) * r]); }
  pts.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])));
  sh.closePath();
  return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: depth * 0.4, bevelSegments: 2, curveSegments: 4 });
}

// Ribbon bows: flat lobes radiating from a knot. Each lobe is narrow at the knot, flares to a rounded end with a soft notch,
// and curves out of its plane (curve > 0 bends towards +Z as it goes out).
function bowGeometry(K, lobes, o) {
  const s = new SDF(); s.slack = 0.006;
  s.sphere(K, o.knot, { k: 0 });
  let ext = 0;
  for (const lb of lobes) {
    const a = lb.a * DEG, ca = Math.cos(a), sa = Math.sin(a), L = lb.L, H = lb.H, BA = 0.78 * L, h0 = Math.min(0.0075, H * 0.45), nr = H * 0.52;
    ext = Math.max(ext, L + 0.01);
    s.fn((x, y, z) => {
      const dx = x - K[0], dy = y - K[1], dz = z - K[2];
      const u = dx * ca + dy * sa, v = -dx * sa + dy * ca, w = dz - o.curve * u * u;
      let d2;
      if (u < BA) d2 = Math.abs(v) - (h0 + (H - h0) * Math.pow(Math.max(0, u) / BA, 0.85));
      else d2 = (Math.hypot((u - BA) / (L - BA), v / H) - 1) * (L - BA);
      d2 = Math.max(d2, -u - 0.002);
      if (lb.notch !== false) d2 = Math.max(d2, nr - Math.hypot(u - (L + nr * 0.625), v * 0.9));
      const dw = Math.abs(w) - o.thick;
      return Math.min(Math.max(d2, dw), 0) + Math.hypot(Math.max(d2, 0), Math.max(dw, 0)) - o.round;
    }, [K[0] + ca * L * 0.5, K[1] + sa * L * 0.5, K[2] + o.curve * L * L * 0.3], L * 0.75 + H, { k: o.round * 2 });
  }
  const zc = Math.abs(o.curve) * ext * ext + o.thick + o.round + 0.02;
  const rm = meshSDF(s, [K[0] - ext - 0.02, K[1] - ext - 0.02, K[2] - zc], [K[0] + ext + 0.02, K[1] + ext + 0.02, K[2] + zc], o.h);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(rm.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(rm.normals, 3));
  g.setIndex(new THREE.BufferAttribute(rm.indices, 1));
  return g;
}

export class Heroine {
  constructor(scene, pal = PAL_KAGUYA, opt = {}) {
    this.scene = scene; this.pal = pal; this.opt = opt; this.weapon = opt.weapon || 'katana';
    // look: hairstyle, outfit shape, build, rabbit ears (colours arrive through the palette)
    this.look = Object.assign({}, DEFAULT_LOOK, opt.look || {});
    this.rig = new Rig(humanoidDef({ soft: true, shoulderW: this.look.outfit === 'luna' ? SUIT_SHOULDER : 0.15 }));      // (the lunar frame is cut for narrower shoulders)
    const rig = this.rig;
    this.group = new THREE.Group();
    this.group.add(rig.root);
    const lite = this.lite = !!opt.lite;   // coarser sculpts (about a third of the triangles): bosses, and the lighter quality presets
    // 'luna' = the lunar frame (suit_body.js): its own sculpt of the body, and a head a size smaller for a taller-reading figure
    const luna = this.luna = this.look.outfit === 'luna';
    rig.headScale = luna ? LUNA_HEAD : HEAD_SCALE;
    const body = luna ? buildSuitBody(rig, pal, lite) : buildHeroineBody(rig, pal, this.look.outfit, lite);
    this.body = body;
    this.group.add(body.mesh);
    this.head = buildHeroineHead(rig, pal, opt.faceRes || 1024, this.look.hair, lite);
    this.hairCap = buildHeroineHairCap(rig, pal, { ahoge: !opt.mask, face: this.head.set.uniforms, browThru: opt.mask ? 0 : 0.6, style: this.look.hair, lite });
    this.sets = [body.set, this.head.set, this.hairCap.set];
    scene.add(this.group);
    this.hands = [buildHand_(rig, pal, 'R', 'fist', lite, luna), buildHand_(rig, pal, 'L', this.weapon === 'twin' ? 'fist' : 'open', lite, luna)];
    for (const h of this.hands) this.sets.push(h.set);
    this._accessories();
    this._sword();
    this._hair();
    this._cape();
    if (opt.mask) this._mask();
    // face state
    this.expr = FACE.neutral; this.blinkT = 2 + Math.random() * 2; this.blinkPhase = -1;
    this.exprHold = 0;
    this.bladeOn = 1; this.bladeTarget = 1;
    // soft secondary motion: bust (soft, lingering) and hips (firmer); left and right differ a touch so they never move as one
    this.jiggleGain = 1;
    this.jiggles = [
      new Jiggle(rig, 'bustL', { freq: 2.5, damp: 0.2, soft: 0.03, max: 0.05, vmax: 0.75, axis: [0.75, 1, 0.55], move: 0.46, tilt: [4.0, 3.5], squash: 0.06, front: 1 }),
      new Jiggle(rig, 'bustR', { freq: 2.62, damp: 0.21, soft: 0.03, max: 0.05, vmax: 0.75, axis: [0.75, 1, 0.55], move: 0.46, tilt: [4.0, 3.5], squash: 0.06, front: 1 }),
      new Jiggle(rig, 'gluteL', { freq: 3.5, damp: 0.3, soft: 0.02, max: 0.036, vmax: 0.6, axis: [0.8, 1, 0.5], move: 0.44, tilt: [2.5, 2.0], squash: 0.04, front: -1 }),
      new Jiggle(rig, 'gluteR', { freq: 3.62, damp: 0.31, soft: 0.02, max: 0.036, vmax: 0.6, axis: [0.8, 1, 0.5], move: 0.44, tilt: [2.5, 2.0], squash: 0.04, front: -1 }),
    ];
    this.palmReach = 0.055;
    this.setBody(this.look.bust, this.look.hip);
  }
  _mask() {
    const g = new THREE.SphereGeometry(0.1035, 28, 8, Math.PI / 2 - 1.2, 2.4, 1.415, 0.62);
    const m = this._mk(g, /* glsl */`
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.6; s.gloss = 70.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  s.base = vec3(0.95, 0.94, 0.98);
  float slit = smoothstep(0.004, 0.002, abs(p.y + 0.012 + 0.012 * abs(p.x) / 0.06)) * step(0.012, abs(p.x)) * step(abs(p.x), 0.07);
  s.base = mix(s.base, vec3(1.0, 0.25, 0.25), slit); s.emis += vec3(1.5, 0.25, 0.2) * slit;
  float edge = step(0.008, p.y) + step(p.y, -0.04);
  s.base = mix(s.base, vec3(0.93, 0.76, 0.46), clamp(edge, 0.0, 1.0));
  return s;
}`, { doubleSide: true, outlineW: 0.0009 });
    m.position.set(0, 1.628, -0.012);
    this._headLocalGroup().add(m);
    this.mask = m;
  }
  _mk(geo, surf, opt = {}) {
    const set = makeToonSet(surf, opt);
    if (opt.outlineW) set.uniforms.uOutlineW.value = opt.outlineW;
    const m = new THREE.Mesh(geo, applyToonSet(geo, set));
    m.frustumCulled = false;
    this.sets.push(set);
    (this._ownGeo || (this._ownGeo = [])).push(geo);   // built for this instance alone: freed with it
    return m;
  }
  _headLocalGroup() {
    if (!this._hl) {
      const hb = this.rig.bind[this.rig.index.head];
      this._hl = new THREE.Group(); this._hl.position.set(-hb.x, -hb.y, -hb.z);
      headGroup(this.rig).add(this._hl);
    }
    return this._hl;
  }
  _boneLocal(name, p) { // world-bind point -> bone local
    const b = this.rig.bind[this.rig.index[name]];
    return V3(p[0] - b.x, p[1] - b.y, p[2] - b.z);
  }
  _headLocal(p) {
    const hb = this.rig.bind[this.rig.index.head];
    const hs = this.rig.headScale || HEAD_SCALE;
    return V3((p[0] - hb.x) * hs, (p[1] - hb.y) * hs - 0.004, (p[2] - hb.z) * hs);
  }
  _accessories() {
    const hl = this._headLocalGroup();
    const gold = solidSurf({ color: [0.95, 0.78, 0.45], spec: 0.9, gloss: 50, emis: [0.12, 0.08, 0.02] });
    const white = solidSurf({ color: [0.95, 0.94, 0.98], spec: 0.4, gloss: 50 });
    const glow = solidSurf({ color: this.pal.gem, emis: this.pal.gemE });
    const glowSoft = solidSurf({ color: this.pal.gem, emis: this.pal.gemE.map((v) => v * 0.42) });
    // crescent hairpin (her left)
    const cr = this._mk(crescentGeo(0.03, 0.026, 0.012, 0.003), gold, { outlineW: 0.001 });
    cr.position.set(0.079, 1.693, 0.052); cr.rotation.set(0.1, 1.15, 0.5); hl.add(cr);
    const gem = this._mk(new THREE.OctahedronGeometry(0.0085, 0), glow, { outline: false });
    gem.position.set(0.09, 1.672, 0.058); gem.scale.y = 1.5; hl.add(gem);
    this.gem = gem;
    // headset: a cup over each ear with a ring of light let into it, and a fin swept up and back from the cup
    for (const m of [1, -1]) {
      const cup = new THREE.LatheGeometry([[0, 0], [0.0165, 0], [0.0195, 0.0018], [0.0205, 0.0045], [0.0195, 0.0072], [0.0165, 0.009], [0.012, 0.0102], [0, 0.0102]].map((q) => new THREE.Vector2(q[0], q[1])), 28);
      const c = this._mk(cup, white, { outlineW: 0.0009 });
      c.rotation.z = -m * Math.PI / 2;      // (the lathe turns about y: laid over so that y points out of the head)
      c.position.set(m * 0.0905, 1.618, -0.018); hl.add(c);
      const ring = this._mk(new THREE.TorusGeometry(0.0118, 0.002, 8, 28), glowSoft, { outline: false });
      ring.rotation.y = Math.PI / 2; ring.position.set(m * 0.1004, 1.618, -0.018); hl.add(ring);
      const hub = this._mk(new THREE.CylinderGeometry(0.005, 0.0062, 0.004, 14), gold, { outline: false });
      hub.rotation.z = Math.PI / 2; hub.position.set(m * 0.1016, 1.618, -0.018); hl.add(hub);
      const sh = new THREE.Shape();
      sh.moveTo(-0.010, -0.006); sh.quadraticCurveTo(0.004, -0.010, 0.013, -0.004); sh.quadraticCurveTo(0.023, 0.02, 0.019, 0.05); sh.quadraticCurveTo(0.011, 0.031, -0.002, 0.016); sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.0042, bevelEnabled: true, bevelThickness: 0.0014, bevelSize: 0.0014, bevelSegments: 2, curveSegments: 10 });
      const fin = this._mk(geo, white, { outlineW: 0.0009 });
      fin.position.set(m * 0.0945 - 0.0021, 1.626, -0.024);
      fin.rotation.set(0, Math.PI / 2, 0);
      fin.rotateZ(0.7);
      hl.add(fin);
    }
    // earrings (where the ears show: under the blunt side locks of a hime cut there is nothing to hang them from)
    this.earrings = [];
    if (!hairStyle(this.look.hair).hime) for (const m of [1, -1]) {
      const e = this._mk(new THREE.OctahedronGeometry(0.0075, 0), glowSoft, { outline: false });
      e.scale.set(0.7, 1.9, 0.7); e.position.set(m * 0.083, 1.563, 0.012); hl.add(e);
      this.earrings.push(e);
    }
    // rabbit-ear ribbon tied at the top-back of the head (it echoes her drone, and is the silhouette you follow in play)
    // ties where a tail leaves the head
    const back = hairStyle(this.look.hair).back;
    this.tailRoots = back === 'twin' ? [{ p: [0.087, 1.7, -0.03], o: [1, 0.2, -0.25] }, { p: [-0.087, 1.7, -0.03], o: [-1, 0.2, -0.25] }] : back === 'pony' ? [{ p: [0, 1.716, -0.096], o: [0, 0.45, -1] }] : [];
    for (const tr of this.tailRoots) {
      const ring = this._mk(new THREE.TorusGeometry(back === 'pony' ? 0.021 : 0.0175, 0.0062, 8, 20), gold, { outlineW: 0.001 });
      const o = V3(tr.o[0], tr.o[1], tr.o[2]).normalize();
      ring.position.set(tr.p[0] + o.x * 0.012, tr.p[1] + o.y * 0.012, tr.p[2] + o.z * 0.012);
      ring.quaternion.setFromUnitVectors(V3(0, 0, 1), o);
      hl.add(ring);
    }
    if (this.look.ears && !this.opt.mask) {
      const K = [0, 1.727, -0.088];
      this.ribbonK = K;
      const B = { L: 0.152, H: 0.031, tilt: 61, curve: -0.9, knot: 0.013 };
      const rg = bowGeometry(K, [{ a: B.tilt, L: B.L, H: B.H, notch: false }, { a: 180 - B.tilt, L: B.L, H: B.H, notch: false }], { curve: B.curve, knot: B.knot, thick: 0.0036, round: 0.003, h: 0.0026 });
      const W = this.pal.white, A = this.pal.accent, v3 = (c) => `vec3(${c.map((x) => (+x).toFixed(4)).join(',')})`;
      const f4 = (x) => (+x).toFixed(5);
      const CT = Math.cos(B.tilt * DEG), ST = Math.sin(B.tilt * DEG), BA = 0.78 * B.L, H0 = Math.min(0.0075, B.H * 0.45);
      const rib = this._mk(rg, /* glsl */`
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.25; s.gloss = 40.0; s.rim = 1.0; s.shadow = 0.0;
  vec3 d = p - ${v3(K)}; float m = d.x < 0.0 ? -1.0 : 1.0;
  float u = d.x * m * ${f4(CT)} + d.y * ${f4(ST)}, v = -d.x * m * ${f4(ST)} + d.y * ${f4(CT)};
  float h = u < ${f4(BA)} ? ${f4(H0)} + ${f4(B.H - H0)} * pow(max(u, 0.0) / ${f4(BA)}, 0.85) : ${f4(B.H)} * sqrt(max(0.0, 1.0 - pow((u - ${f4(BA)}) / ${f4(B.L - BA)}, 2.0)));
  vec3 white = ${v3(W)}, lav = mix(${v3(W)}, ${v3(A)}, 0.5);
  s.base = mix(white, lav, smoothstep(0.05, 0.16, u) * 0.6);
  // gathered folds near the knot, and a soft centre crease up each ear
  float gather = smoothstep(0.06, 0.012, u);
  float crease = smoothstep(0.16, 0.0, abs(abs(v) / max(h, 0.001) - 0.45)) * gather;
  s.base = mix(s.base, lav * 0.92, crease * 0.75 + gather * 0.2);
  s.base = mix(s.base, lav, (1.0 - smoothstep(0.0, 0.0022, abs(v))) * smoothstep(0.03, 0.06, u) * 0.5);
  // gold trim along the edges
  float trim = smoothstep(0.0034, 0.002, h - abs(v));
  float knot = 1.0 - smoothstep(${f4(B.knot - 0.0008)}, ${f4(B.knot + 0.0006)}, length(d));
  trim = max(trim * step(0.016, u), knot);
  s.base = mix(s.base, vec3(0.95, 0.78, 0.45), trim);
  gMetal = trim; s.spec = mix(0.25, 0.8, trim);
  s.emis = s.base * 0.07;
  return s;
}`, { outlineW: 0.0011 });
      // pivot at the knot so the ears can sway
      const pv = new THREE.Group(); pv.position.set(K[0], K[1], K[2]); rib.position.set(-K[0], -K[1], -K[2]); pv.add(rib);
      hl.add(pv);
      this.headRibbon = pv;
    }
    if (this.luna) { this.gear = buildSuitGear(this); return; }   // (the suit has its own collar and belt, and its hard parts)
    // small ribbon at the throat, under the choker
    {
      const K = [0, 1.4545, 0.0335];
      const cg = bowGeometry(K, [{ a: 14, L: 0.05, H: 0.0175 }, { a: 166, L: 0.05, H: 0.0175 }, { a: -68, L: 0.056, H: 0.0105 }, { a: -112, L: 0.056, H: 0.0105 }], { curve: -2.2, knot: 0.0078, thick: 0.0018, round: 0.0018, h: 0.0016 });
      const R1 = this.pal.ribbon, R2 = this.pal.ribbon2, v3 = (c) => `vec3(${c.map((x) => (+x).toFixed(4)).join(',')})`;
      const cb = this._mk(cg, /* glsl */`
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.3; s.gloss = 40.0; s.rim = 1.0; s.shadow = 0.0;
  vec3 d = p - ${v3(K)};
  float r = length(d.xy);
  s.base = mix(${v3(R1)}, ${v3(R2)}, smoothstep(0.02, 0.06, r));
  float knot = 1.0 - smoothstep(0.0072, 0.0084, length(d));
  s.base = mix(s.base, vec3(0.95, 0.78, 0.45), knot); gMetal = knot;
  s.emis = s.base * 0.16;
  return s;
}`, { outlineW: 0.0009 });
      const cbn = this.rig.bind[this.rig.index.chest];
      cb.position.set(-cbn.x, -cbn.y, -cbn.z);
      this.rig.b('chest').add(cb);
    }
    // obi bow (back) - sculpted
    const s = new SDF(); s.slack = 0.004;
    s.sphere([0, 1.13, -0.094], 0.021, { k: 0 });
    for (const m of [1, -1]) {
      s.ellipsoid([m * 0.062, 1.148, -0.098], [0.056, 0.036, 0.013], { k: 0.012, rot: [0.25, m * 0.35, m * 0.42] });
      s.ellipsoid([m * 0.06, 1.146, -0.098], [0.038, 0.02, 0.03], { k: 0.01, op: 1, rot: [0.25, m * 0.35, m * 0.42] });
    }
    const bm = meshSDF(s, [-0.14, 1.07, -0.14], [0.14, 1.21, -0.06], 0.003);
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(bm.positions, 3));
    bg.setAttribute('normal', new THREE.BufferAttribute(bm.normals, 3));
    bg.setIndex(new THREE.BufferAttribute(bm.indices, 1));
    const bow = this._mk(bg, solidSurf({ color: this.pal.ribbon, spec: 0.3, gloss: 40, emis: this.pal.ribbon.map((v) => v * 0.14) }));
    const sb = this.rig.bind[this.rig.index.spine];
    bow.position.set(-sb.x, -sb.y, -sb.z);
    this.rig.b('spine').add(bow);
  }
  _sword() {
    this.sword = buildSword(this.pal, this.weapon);
    this.gripLocal = [0, this.sword.F.lg, 0];      // where the other hand takes hold (anim.js)
    const g = this.sword.group;
    // hand-local frame: blade axis = +Z (bind), edge = along the arm
    const e0 = V3(-Math.SQRT1_2, -Math.SQRT1_2, 0), b0 = V3(0, 0, 1);
    const z = new THREE.Vector3().crossVectors(e0, b0);
    const m = new THREE.Matrix4().makeBasis(e0, b0, z);
    g.quaternion.setFromRotationMatrix(m);
    // the hilt sits in the fist: GRIP is given in hand space (X along the arm, Y = back of the hand)
    g.position.set((-GRIP[0] - GRIP[1]) * Math.SQRT1_2, (-GRIP[0] + GRIP[1]) * Math.SQRT1_2, GRIP[2]);
    this.rig.b('handR').add(g);
    this.swordQ0 = g.quaternion.clone();
    this.handBasisInv = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(b0, e0, new THREE.Vector3().crossVectors(b0, e0))).invert();
    if (this.weapon !== 'twin') return;
    // 二刀: the other blade, in the left hand. Two ways of holding it, and anim.js turns from one to the other: point forward like the
    // main blade when both hands strike together (sword2Fwd), and reversed — out of the bottom of the fist, lying back along the arm —
    // when the left hand is only keeping her balance (sword2Rev).
    const s2 = this.sword2 = buildSword(this.pal, 'twin'), g2 = s2.group;
    const eL = V3(Math.SQRT1_2, -Math.SQRT1_2, 0);
    const fwd = new THREE.Matrix4().makeBasis(eL, b0, new THREE.Vector3().crossVectors(eL, b0));
    this.sword2Fwd = new THREE.Quaternion().setFromRotationMatrix(fwd);
    const bR = V3(-Math.SQRT1_2 * 0.62, Math.SQRT1_2 * 0.62, -0.785).normalize(), eR = V3(Math.SQRT1_2, -Math.SQRT1_2, 0);
    eR.addScaledVector(bR, -eR.dot(bR)).normalize();
    this.sword2Rev = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(eR, bR, new THREE.Vector3().crossVectors(eR, bR)));
    g2.quaternion.copy(this.sword2Rev);
    g2.position.set((GRIP[0] + GRIP[1]) * Math.SQRT1_2, (-GRIP[0] + GRIP[1]) * Math.SQRT1_2, GRIP[2]);
    this.rig.b('handL').add(g2);
    this.handBasisInvL = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(b0, eL, new THREE.Vector3().crossVectors(b0, eL))).invert();
  }
  _colliders() {
    if (this.colliders) return this.colliders;
    const c = (bone, p, r) => ({ bone: this.rig.b(bone), local: this._boneLocal(bone, p), r, w: V3(0, 0, 0) });
    const hc = { bone: this.rig.b('head'), local: this._headLocal([0, 1.64, -0.012]), r: 0.1, w: V3(0, 0, 0) };
    this.colliders = [
      hc,
      c('neck', [0, 1.5, -0.012], 0.05),
      c('chest', [0, 1.36, -0.02], 0.1), c('chest', [0, 1.28, -0.005], 0.128),
      c('chest', [0.105, 1.39, -0.015], 0.062), c('chest', [-0.105, 1.39, -0.015], 0.062),
      c('chest', [0.168, 1.405, -0.004], 0.06), c('chest', [-0.168, 1.405, -0.004], 0.06),      // the shoulder caps
      c('spine', [0, 1.14, 0], 0.102),
      c('hips', [0, 0.975, -0.012], 0.158), c('hips', [0.075, 0.93, -0.06], 0.1), c('hips', [-0.075, 0.93, -0.06], 0.1),
      c('thighL', [0.095, 0.8, -0.005], 0.095), c('thighL', [0.092, 0.66, 0], 0.078), c('thighL', [0.09, 0.54, 0.004], 0.062),
      c('thighR', [-0.095, 0.8, -0.005], 0.095), c('thighR', [-0.092, 0.66, 0], 0.078), c('thighR', [-0.09, 0.54, 0.004], 0.062),
      c('shinL', [0.09, 0.4, -0.012], 0.058), c('shinR', [-0.09, 0.4, -0.012], 0.058),
    ];
    return this.colliders;
  }
  _hair() {
    const strands = [];
    const head = this.rig.b('head'), chest = this.rig.b('chest');
    const hb = this.rig.bind[this.rig.index.head], cb = this.rig.bind[this.rig.index.chest];
    const back = hairStyle(this.look.hair).back, bob = back === 'bob';
    const N = bob ? 6 : 15;
    // the curtain down the back: waist-length, or a bob that turns in under the jaw
    const add = (phiDeg, layer) => {
      const phi = phiDeg * DEG;
      const sx = Math.sin(phi), cz = -Math.cos(phi);
      const rIn = layer ? 0.78 : 0.9;
      const A = [sx * 0.0796 * rIn, 1.602 - 0.012 * (1 - Math.cos(phi)) - (layer ? 0.012 : 0), -0.018 + cz * 0.0936 * rIn];
      const lenScale = (1 - 0.3 * Math.pow(Math.abs(phiDeg) / 100, 2)) * (layer ? 0.9 : 1);
      const n = N, seg = (bob ? 0.0265 : 0.0425) * (bob ? 0.9 + 0.1 * lenScale : lenScale);   // waist-length: the hip line stays clear
      const rest = [], rest2 = [], w2 = [];
      const hx1 = sx * 0.108 * (layer ? 0.82 : 1), hz1 = -0.034 + cz * (layer ? 0.105 : 0.128);
      for (let i = 0; i < n; i++) {
        const s = i * seg;
        let k = Math.min(1, s / 0.13); k = k * k * (3 - 2 * k);
        let x = A[0] + (hx1 - A[0]) * k, z = A[2] + (hz1 - A[2]) * k;
        if (bob) { const tk = Math.max(0, (i / (n - 1) - 0.4) / 0.6), f = 1 - 0.3 * tk * tk; x *= f; z = -0.03 + (z + 0.03) * f; }
        const bp = [x, A[1] - s, z - 0.02 * Math.min(1, s / 0.5)];
        rest.push(this._headLocal(bp));
        // the same point seen from the chest (the head group is scaled about the head bone)
        const hl = rest[rest.length - 1];
        rest2.push(V3(hb.x + hl.x - cb.x, hb.y + hl.y - cb.y, hb.z + hl.z - cb.z));
        let w = Math.min(1, Math.max(0, (i / (n - 1) - 0.1) / 0.34)); w = w * w * (3 - 2 * w);
        w2.push(bob ? 0 : w * 0.94);
      }
      strands.push(Object.assign({
        bone: head, rest, bone2: chest, rest2, w2, normal: V3(sx, 0, cz), width: layer ? 0.04 : 0.038, thick: 0.017,
        // (cut straight across, like the fringe: the ends keep their width — grown out to points they stood out beside her waist like spines)
        profile: (t) => (t < 0.08 ? 0.6 + t * 5 : t < 0.8 ? 1 : 1 - 0.5 * Math.pow((t - 0.8) / 0.2, 2)), tipExt: 0.008,
        damping: 0.94, radius: 0.014, pin: 2, outline: 1.0,
      }, bob ? { stiff0: 0.85, stiff1: 0.2, stiffPow: 1.5 } : { stiff0: 0.55, stiff1: 0.006, stiffPow: 3.2 }));
    };
    // a tail: a bundle that leaves the head along `out`, then hangs
    const tail = (root, out, count, len, spread) => {
      const o = V3(out[0], out[1], out[2]).normalize();
      const side = new THREE.Vector3().crossVectors(o, V3(0, 1, 0)).normalize(), up2 = new THREE.Vector3().crossVectors(side, o).normalize();
      for (let i = 0; i < count; i++) {
        const a = (i / (count - 1)) * Math.PI * 2 + 0.3, ca = Math.cos(a), sa = Math.sin(a);
        const off = i === 0 ? 0 : spread;   // one strand down the middle, the rest around it
        const rad = [side.x * ca + up2.x * sa, side.y * ca + up2.y * sa, side.z * ca + up2.z * sa];
        const n = Math.max(6, Math.round(len / 0.046) + 1), seg = len / (n - 1), R = 0.055;
        const rest = [];
        for (let j = 0; j < n; j++) {
          const s = j * seg, e = R * (1 - Math.exp(-s / R)), fan = off * Math.min(1, 0.3 + s / 0.1) * (1 + s * 1.1);
          rest.push(this._headLocal([root[0] + o.x * e + rad[0] * fan, root[1] + o.y * e - (s - e) + rad[1] * fan * 0.4, root[2] + o.z * e + rad[2] * fan - 0.02 * Math.min(1, s / 0.4)]));
        }
        const nr = V3(rad[0] * (off ? 1 : 0) + o.x * 0.6, 0, rad[2] * (off ? 1 : 0) + o.z * 0.6);
        if (nr.lengthSq() < 1e-4) nr.set(0, 0, -1);
        strands.push({
          bone: head, rest, normal: nr.normalize(), width: 0.036, thick: 0.022,
          profile: (t) => (t < 0.08 ? 0.45 + t * 6.9 : t < 0.5 ? 1 : 1 - 0.86 * Math.pow((t - 0.5) / 0.5, 1.5)),
          stiff0: 0.6, stiff1: 0.006, stiffPow: 3.0, damping: 0.94, radius: 0.014, pin: 2, outline: 1.0,
        });
      }
    };
    if (back === 'twin') for (const tr of this.tailRoots) tail(tr.p, tr.o, 6, 0.62, 0.0125);
    else if (back === 'pony') tail(this.tailRoots[0].p, this.tailRoots[0].o, 8, 0.68, 0.0155);
    else {
      for (let i = 0; i < 13; i++) add(-88 + (i * 176) / 12, 0);      // (behind the shoulders: further round, the outermost strands lay across them and slid to the front)
      for (let i = 0; i < 6; i++) add(-70 + (i * 140) / 5, 1);
    }
    const set = makeToonSet(HAIR_STRAND_SURF, { aData: true, uniforms: hairUniforms(this.pal) });
    set.uniforms.uOutlineW.value = 0.0013;
    this.sets.push(set);
    const mats = [set.main, set.outline, set.shadow];
    this.hair = new SoftSystem(strands, mats, { ring: 8, gravity: -7.5, colliders: this._colliders() });
    applyToonSet(this.hair.geometry, set);
    this.scene.add(this.hair.mesh);
  }
  _cape() {
    const hips = this.rig.b('hips');
    const strands = [];
    // petals wrap the sides and part at the back like a swallowtail, so the line of the hips stays readable from behind
    const outfit = this.look.outfit;
    // dress: a full ring of petals, slit at the front; bodysuit: two coat-tails behind; default: open at front and back
    // (phi = 0 is straight behind her)
    // the lunar frame: two long tails behind and a short one over each hip, hung from the belt
    const luna = outfit === 'luna', capeY = luna ? 1.018 : 1.09;
    const PHIS = outfit === 'dress' ? [-154, -131, -108, -85, -62, -39, -13, 13, 39, 62, 85, 108, 131, 154] : outfit === 'suit' ? [-30, 30] : luna ? [-66, -23, 23, 66] : [-128, -102, -76, -50, 50, 76, 102, 128];
    for (let i = 0; i < PHIS.length; i++) {
      const phiDeg = PHIS[i];
      const phi = phiDeg * DEG;
      const sx = Math.sin(phi), cz = -Math.cos(phi);
      const A = [sx * (luna ? 0.15 : 0.123), capeY, 0.004 + cz * (luna ? 0.108 : 0.096)];
      const len = outfit === 'dress' ? 0.46 + 0.08 * (1 - Math.cos(phi)) : outfit === 'suit' ? 0.46 : luna ? (Math.abs(phiDeg) < 40 ? 0.56 : 0.3) : 0.36 + 0.3 * Math.pow(Math.cos(phi * 0.62), 2);
      const n = 10, seg = len / (n - 1);
      const rest = [];
      for (let j = 0; j < n; j++) {
        const s = j * seg;
        const fl = 0.07 * Math.min(1, s / 0.16) + 0.1 * s;
        rest.push(this._boneLocal('hips', [A[0] + sx * fl * 1.15, A[1] - s * 0.97, A[2] + cz * fl * 1.25]));
      }
      strands.push({
        bone: hips, rest, normal: V3(sx, 0, cz), width: outfit === 'dress' ? 0.088 : luna ? 0.078 : 0.1, thick: 0.007,
        profile: (t) => (0.82 + 0.75 * t) * Math.pow(Math.min(1, (1 - t) / 0.22), 0.75),
        thickProfile: () => 1,
        stiff0: 0.5, stiff1: 0.012, stiffPow: 2.2, damping: 0.93, radius: 0.012, pin: 1, tipExt: 0.03, gravityScale: 0.9,
      });
    }
    const P = this.pal, u3 = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
    const set = makeToonSet(CAPE_SURF, { aData: true, uniforms: { uCapeOut: u3(P.capeOut), uCapeOut2: u3(P.capeOut2), uCapeIn: u3(P.capeIn), uCapeIn2: u3(P.capeIn2), C_GOLD: u3(P.gold), C_VIOLET: u3(P.accent) } });
    this.sets.push(set);
    this.cape = new SoftSystem(strands, [set.main, set.outline, set.shadow], { ring: 8, gravity: -8.0, colliders: this._colliders() });
    applyToonSet(this.cape.geometry, set);
    this.scene.add(this.cape.mesh);
    // obi ribbon tails (the lunar frame has none: one short hidden strand keeps the system's shape)
    const spine = this.rig.b('spine');
    const tails = [];
    for (const m of luna ? [1] : [1, -1]) {
      const rest = [];
      const n = 9, seg = 0.058;
      for (let j = 0; j < n; j++) rest.push(this._boneLocal('spine', [m * (0.02 + j * 0.011), 1.125 - j * seg * 0.92, -0.105 - Math.min(0.105, j * 0.04)]));
      tails.push({
        bone: spine, rest, normal: V3(m * 0.25, 0, -1).normalize(), width: 0.05, thick: 0.005,
        profile: (t) => (0.7 + 0.5 * t) * Math.pow(Math.min(1, (1 - t) / 0.15), 0.6), thickProfile: () => 1,
        stiff0: 0.35, stiff1: 0.004, stiffPow: 3, damping: 0.94, radius: 0.016, pin: 1, tipExt: 0.03, gravityScale: 0.75,
      });
    }
    const rs = makeToonSet(RIBBON_SURF, { aData: true, uniforms: { uRib1: u3(P.ribbon), uRib2: u3(P.ribbon2), C_GOLD: u3(P.gold) } });
    this.sets.push(rs);
    this.tails = new SoftSystem(tails, [rs.main, rs.outline, rs.shadow], { ring: 6, gravity: -6.5, colliders: this._colliders() });
    applyToonSet(this.tails.geometry, rs);
    this.scene.add(this.tails.mesh);
    if (luna) this.tails.mesh.scale.setScalar(0);
    this.softs = [this.hair, this.cape, this.tails];
    if (this.ribbonK) {
      const K = this.ribbonK, head = this.rig.b('head');
      const ht = [];
      for (const m of [1, -1]) {
        const rest = [];
        const n = 8, seg = 0.03;
        // drape down the back of the head
        for (let j = 0; j < n; j++) {
          const y = K[1] - 0.004 - j * seg * 0.97;
          const zc = -0.018 - 0.11 * Math.sqrt(Math.max(0.05, 1 - Math.pow((y - 1.652) / 0.099, 2)));
          rest.push(this._headLocal([K[0] + m * (0.008 + j * 0.0075), y, Math.min(K[2] - 0.006, zc - 0.012) - j * 0.002]));
        }
        ht.push({
          bone: head, rest, normal: V3(m * 0.3, 0, -1).normalize(), width: 0.034, thick: 0.004,
          profile: (t) => (0.55 + 0.6 * t) * Math.pow(Math.min(1, (1 - t) / 0.2), 0.7), thickProfile: () => 1,
          stiff0: 0.5, stiff1: 0.01, stiffPow: 2.6, damping: 0.93, radius: 0.012, pin: 1, tipExt: 0.02, gravityScale: 0.8,
        });
      }
      const mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
      const hs = makeToonSet(RIBBON_SURF, { aData: true, uniforms: { uRib1: u3(P.white), uRib2: u3(mixc(P.white, P.accent, 0.6)), C_GOLD: u3(P.gold) } });
      this.sets.push(hs);
      const hcol = { bone: this.rig.b('head'), local: this._headLocal([0, 1.635, -0.03]), r: 0.118, w: V3(0, 0, 0) };
      this.headTails = new SoftSystem(ht, [hs.main, hs.outline, hs.shadow], { ring: 6, gravity: -6.5, colliders: [hcol, ...this._colliders().slice(1)] });
      applyToonSet(this.headTails.geometry, hs);
      this.scene.add(this.headTails.mesh);
      this.softs.push(this.headTails);
    }
  }
  // build: 0..1 sliders, 0.5 = as designed (the soft parts scale about their roots)
  setBody(bust = 0.5, hip = 0.5) {
    if (!this.bodyAsked) trackBody(this);
    this.bodyAsked = [bust, hip];
    if (!BODY_MODE.dynamic) { bust = BODY_MODE.bust; hip = BODY_MODE.hip; }      // (Dynamic Mode off: see body_mode.js)
    const f = (v, lo, hi) => (v < 0.5 ? lo + (1 - lo) * (v / 0.5) : 1 + (hi - 1) * ((v - 0.5) / 0.5));
    const b = f(Math.max(0, Math.min(1, bust)), 0.8, 1.24), h = f(Math.max(0, Math.min(1, hip)), 0.9, 1.15);
    this.jiggles[0].size = this.jiggles[1].size = b; this.jiggles[2].size = this.jiggles[3].size = h;
    this.look.bust = bust; this.look.hip = hip;
  }
  setVisible(v) { this.group.visible = v; for (const s of this.softs) s.mesh.visible = v; }
  dispose() {
    this.scene.remove(this.group);
    for (const s of this.softs) { this.scene.remove(s.mesh); s.geometry.dispose(); }
    if (this.ghosts) for (const g of this.ghosts) {
      this.scene.remove(g.grp);
      // each afterimage owns copies of the soft meshes and its two materials (the soft index buffer is shared: skip it)
      for (const m of g.softs) { m.geometry.setIndex(null); m.geometry.dispose(); }
      g.body.material.dispose(); g.head.material.dispose(); if (g.skel.dispose) g.skel.dispose();
    }
    // materials and her own face textures go; meshes sculpted once and shared between instances stay cached
    for (const s of this.sets) { s.main.dispose(); if (s.outline) s.outline.dispose(); if (s.shadow) s.shadow.dispose(); }
    const a = this.head.atlas; for (const k of ['eyes', 'mouth', 'mask', 'iris']) if (a[k]) a[k].dispose();
    for (const g of this._ownGeo || []) g.dispose();
    if (this.rig.skeleton && this.rig.skeleton.dispose) this.rig.skeleton.dispose();   // the bone texture
    for (const sw of [this.sword, this.sword2]) for (const o of (sw && sw.own) || []) o.dispose();
  }
  setExpression(e, hold = 0) { this.expr = e; this.exprHold = hold; }
  resetSoft() {
    this.group.updateMatrixWorld(true);
    for (const j of this.jiggles) j.reset();
    for (const s of this.softs) { s.updateColliders(); s.reset(); }
  }
  shiftSoft(dx, dy, dz) { for (const s of this.softs) s.shift(dx, dy, dz); for (const j of this.jiggles) j.shift(dx, dy, dz); if (this._jgLast) { this._jgLast.x += dx; this._jgLast.y += dy; this._jgLast.z += dz; } }
  setFlash(r, g, b, a) { for (const s of this.sets) s.uniforms.uFlash.value.set(r, g, b, a); }
  // call after bones are posed for this frame
  update(dt, floorY = 0) {
    // face / blink (eyes and mouth are separate layers; blinking only swaps the eyes)
    this.blinkT -= dt;
    const def = FACE_DEF[this.expr] || FACE_DEF[0];
    let eye = def[0];
    let mouth = this.mouthOverride !== undefined && this.mouthOverride !== null ? this.mouthOverride : def[1];
    // speaking: the mouth runs through small open shapes at a syllable's pace, closing in between
    if (this.talk > 0) {
      this.talk -= dt; this._tk = (this._tk || 0) - dt;
      if (this._tk <= 0) {
        const open = this._tm !== undefined && this._tm !== null;
        if (open && Math.random() < 0.45) { this._tm = null; this._tk = 0.05 + Math.random() * 0.07; }
        else { const S = TALK_SHAPES; let m; do { m = S[(Math.random() * S.length) | 0]; } while (m === this._tm); this._tm = m; this._tk = 0.075 + Math.random() * 0.075; }
      }
      if (this.talk <= 0) this._tm = null;
      if (this._tm !== null && this._tm !== undefined && def[1] !== MOUTHS.shout) mouth = this._tm;
    }
    const blinkable = eye === EYES.open || eye === EYES.sharp || eye === EYES.smile || eye === EYES.wide;
    if (blinkable) {
      if (this.blinkT < 0) { this.blinkPhase = 0; this.blinkT = 2.0 + Math.random() * 3.6; if (Math.random() < 0.18) this.blinkT = 0.32; }
      if (this.blinkPhase >= 0) {
        this.blinkPhase += dt;
        const p = this.blinkPhase;
        const half = eye === EYES.sharp ? EYES.sharpHalf : EYES.half;
        if (p < 0.045) eye = half; else if (p < 0.115) eye = EYES.closed; else if (p < 0.16) eye = half; else this.blinkPhase = -1;
      }
    }
    this.head.setFace(eye, mouth);
    // face light: world light expressed in head space (yaw-only shadow sweep)
    const hbone = this.rig.b('head');
    _fq.setFromRotationMatrix(_fm.extractRotation(hbone.matrixWorld)).invert();
    this.head.set.uniforms.uFaceL.value.copy(GU.uLightDir.value).applyQuaternion(_fq);
    this.head.set.uniforms.uHeadIQ.value.set(_fq.x, _fq.y, _fq.z, _fq.w);
    // gaze: the eyes turn to what she is looking at, with small darting movements in between
    {
      const g = this._gz || (this._gz = { x: 0, y: 0, sx: 0, sy: 0, st: 0.6, px: 0 });
      let tx = 0, ty = 0;
      if (this.gazeAway > 0) { this.gazeAway -= dt; tx = this.gazeAwayX || 0.0046; ty = -0.0016; }
      else if (this.gazeTarget) {
        hbone.getWorldPosition(_av); _av.y += 0.055;
        _av2.copy(this.gazeTarget).sub(_av).applyQuaternion(_fq);
        const yaw = Math.atan2(_av2.x, _av2.z), pit = Math.atan2(_av2.y, Math.hypot(_av2.x, _av2.z));
        if (Math.abs(yaw) < 1.3) { tx = Math.max(-1, Math.min(1, yaw / 0.62)) * 0.0052; ty = Math.max(-1, Math.min(1, pit / 0.5)) * 0.0024; }
      }
      g.st -= dt;
      if (g.st <= 0) { g.st = 0.5 + Math.random() * 2.3; const a = this.gazeTarget ? 0.4 : 1; g.sx = (Math.random() * 2 - 1) * 0.0017 * a; g.sy = (Math.random() * 2 - 1) * 0.0008 * a; }
      // a wide shift of the eyes comes with a blink
      if (Math.abs(tx - g.px) > 0.0035 && this.blinkPhase < 0) this.blinkT = Math.min(this.blinkT, 0.05);
      g.px = tx;
      const k = Math.min(1, dt * 26);
      g.x += (tx + g.sx - g.x) * k; g.y += (ty + g.sy - g.y) * k;
      this.head.set.uniforms.uGaze.value.set(g.x, g.y);
      const ub = this.head.set.uniforms.uBlush; ub.value += ((this.blush || 0) - ub.value) * Math.min(1, dt * 2.5);
    }
    // ahoge and ribbon ears: little springs that lag behind head motion
    if (this.hairCap.ahoge || this.headRibbon) {
      const a = this._ah || (this._ah = { p: new THREE.Vector3(), init: false, list: [[this.hairCap.ahoge, 1, 150, 8], [this.headRibbon, 0.45, 110, 9]].filter((e) => e[0]).map((e) => ({ o: e[0], g: e[1], k: e[2], c: e[3], rx: 0, rz: 0, vx: 0, vz: 0 })) });
      hbone.getWorldPosition(_av);
      if (!a.init) { a.p.copy(_av); a.init = true; }
      _av2.copy(_av).sub(a.p).divideScalar(Math.max(dt, 1e-3)); a.p.copy(_av);
      _av2.applyQuaternion(_fq);
      const sdt = Math.min(dt, 1 / 30), cl = (v) => Math.max(-0.55, Math.min(0.55, v));
      for (const e of a.list) {
        const tx = cl(-_av2.z * 0.07 + _av2.y * 0.03) * e.g, tz = cl(_av2.x * 0.07) * e.g;
        e.vx += ((tx - e.rx) * e.k - e.vx * e.c) * sdt; e.rx += e.vx * sdt;
        e.vz += ((tz - e.rz) * e.k - e.vz * e.c) * sdt; e.rz += e.vz * sdt;
        e.o.rotation.set(e.rx, 0, e.rz);
      }
    }
    // blade power
    this.bladeOn += (this.bladeTarget - this.bladeOn) * Math.min(1, dt * 14);
    const bo = this.bladeOn;
    for (const sw of this.sword2 ? [this.sword, this.sword2] : [this.sword]) {
      sw.blade.scale.set(Math.min(1, bo * 1.5), Math.max(0.001, bo), Math.min(1, bo * 1.5));
      sw.blade.visible = bo > 0.01;
      sw.bladeU.uPower.value = 0.9 + 0.1 * Math.sin(GU.uTime.value * 23.0 + (sw === this.sword ? 0 : 1.7));
    }
    // soft secondary motion (see jiggle.js)
    this.group.updateMatrixWorld(true);
    {
      const J = this.jiggles, jdt = Math.min(dt, 1 / 20);
      // the springs ride along with the body's travel across the ground (dashes and lunges are far faster than any step);
      // what they answer to is the motion of the pose itself: footfalls, twists, landings, stops
      const gp = this.group.position, gl = this._jgLast || (this._jgLast = gp.clone());
      const sx = gp.x - gl.x, sz = gp.z - gl.z;
      if (sx * sx + sz * sz < 4) for (const j of J) j.shift(sx, 0, sz);
      gl.copy(gp);
      // the same for facing: a snap towards a new target is carried along almost entirely, a normal turn mostly
      const ry = this.group.rotation.y;
      if (this._jgYaw !== undefined) {
        let dy = ((ry - this._jgYaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        const a = Math.abs(dy), f = 0.6 + 0.4 * Math.min(1, Math.max(0, (a - 0.15) / 0.35));
        if (a > 1e-5) for (const j of J) j.turn(gp.x, gp.z, dy * f);
      }
      this._jgYaw = ry;
      // a swinging thigh pulls its hip along: forward stretches it down, back bunches it up
      for (let i = 2; i < 4; i++) {
        const th = this.rig.b(i === 2 ? 'thighL' : 'thighR');
        _av.set(0, -1, 0).applyQuaternion(th.quaternion);
        const sw = Math.max(-0.8, Math.min(0.9, _av.z));
        J[i].drive.set(0, -0.007 * sw, sw > 0 ? 0.005 * sw : 0.003 * sw);
      }
      const jg = BODY_MODE.dynamic ? this.jiggleGain : 0;
      for (const j of J) j.update(jdt, jg);
    }
    this.group.updateMatrixWorld(true);
    // ornaments
    this.gem.rotation.y += dt * 2.0;
    // soft bodies
    for (const s of this.softs) { s.floorY = floorY; s.updateColliders(); s.update(dt); }
  }
  // ---------------- afterimages ----------------
  initGhosts(n = 4) {
    const vsh = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vW;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * objectNormal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
    const fsh = /* glsl */`precision highp float; uniform float uA; uniform vec3 uCol; varying vec3 vN; varying vec3 vW;
void main(){ float fr = 1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))); gl_FragColor = vec4(uCol * (0.22 + fr * fr * 1.7) * uA, 1.0); }`;
    this.ghosts = [];
    const rig = this.rig;
    for (let i = 0; i < n; i++) {
      const u = { uA: { value: 0 }, uCol: { value: new THREE.Vector3(0.7, 0.4, 1.0) } };
      const mk = (skin) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: vsh, fragmentShader: fsh, skinning: skin, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const mS = mk(true), mR = mk(false);
      const bones = rig.bones.map(() => new THREE.Bone());
      const skel = new THREE.Skeleton(bones, rig.skeleton.boneInverses.map((m) => m.clone()));
      const geoB = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) geoB.setAttribute(k, this.body.mesh.geometry.attributes[k]);
      geoB.setIndex(this.body.mesh.geometry.index);
      const body = new THREE.SkinnedMesh(geoB, mS); body.bind(skel, new THREE.Matrix4()); body.frustumCulled = false;
      const strip = (g) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', g.attributes.position); o.setAttribute('normal', g.attributes.normal); o.setIndex(g.index); return o; };
      const head = new THREE.Mesh(strip(this.head.mesh.geometry), mR), cap = new THREE.Mesh(strip(this.hairCap.mesh.geometry), mR);
      head.matrixAutoUpdate = cap.matrixAutoUpdate = false; head.frustumCulled = cap.frustumCulled = false;
      const softs = this.softs.map((s) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(s.positions.length), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(s.normals.length), 3));
        g.setIndex(s.geometry.index);
        const m = new THREE.Mesh(g, mR); m.frustumCulled = false; m.matrixAutoUpdate = false; return m;
      });
      const hands = this.hands.map((h) => { const m = new THREE.Mesh(strip(h.mesh.geometry), mR); m.matrixAutoUpdate = false; m.frustumCulled = false; return m; });
      const grp = new THREE.Group(); grp.add(body, head, cap, ...softs, ...hands); grp.visible = false;
      for (const o of [body, head, cap, ...softs, ...hands]) { o.layers.set(1); o.renderOrder = 12; }
      this.scene.add(grp);
      this.ghosts.push({ grp, u, bones, skel, body, head, cap, softs, hands, t: 0, dur: 0, a: 1 });
    }
    this.ghostI = 0;
  }
  spawnGhost(dur = 0.32, color = [0.7, 0.4, 1.0], alpha = 0.9) {
    if (!this.ghosts) return;
    const g = this.ghosts[this.ghostI]; this.ghostI = (this.ghostI + 1) % this.ghosts.length;
    this.group.updateMatrixWorld(true);
    for (let i = 0; i < g.bones.length; i++) g.bones[i].matrixWorld.copy(this.rig.bones[i].matrixWorld);
    g.head.matrix.copy(this.head.mesh.matrixWorld); g.head.matrixWorld.copy(this.head.mesh.matrixWorld);
    g.cap.matrix.copy(this.hairCap.mesh.matrixWorld); g.cap.matrixWorld.copy(this.hairCap.mesh.matrixWorld);
    this.hands.forEach((h, i) => { g.hands[i].matrix.copy(h.mesh.matrixWorld); g.hands[i].matrixWorld.copy(h.mesh.matrixWorld); });
    this.softs.forEach((s, i) => {
      const m = g.softs[i];
      m.geometry.attributes.position.array.set(s.positions); m.geometry.attributes.position.needsUpdate = true;
      m.geometry.attributes.normal.array.set(s.normals); m.geometry.attributes.normal.needsUpdate = true;
    });
    g.t = 0; g.dur = dur; g.a = alpha; g.u.uCol.value.set(color[0], color[1], color[2]); g.u.uA.value = alpha; g.grp.visible = true;
  }
  updateGhosts(dt) {
    if (!this.ghosts) return;
    for (const g of this.ghosts) {
      if (!g.grp.visible) continue;
      g.t += dt;
      if (g.t >= g.dur) { g.grp.visible = false; continue; }
      const k = 1 - g.t / g.dur; g.u.uA.value = g.a * k * k;
    }
  }
  bladeWorld(outBase, outTip) {
    const mw = this.sword.group.matrixWorld;
    outBase.copy(this.sword.baseLocal).applyMatrix4(mw);
    outTip.copy(this.sword.tipLocal).applyMatrix4(mw);
  }
  bladeWorld2(outBase, outTip) {
    const mw = this.sword2.group.matrixWorld;
    outBase.copy(this.sword2.baseLocal).applyMatrix4(mw);
    outTip.copy(this.sword2.tipLocal).applyMatrix4(mw);
  }
}
