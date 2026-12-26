// Heroine "Kaguya": assembles rig, body, head, hair, cape, accessories and the photon katana.
import { Rig, humanoidDef, bodyShape, deformBodyPoint } from './rig.js';
import { GU, makeToonSet, applyToonSet, solidSurf } from './toon.js';
import { buildHeroineBody, buildCivilianSkirt, prepareBodyMorph, applyBodyMorph } from './heroine_body.js';
import { buildWafukuSkirt, buildWafukuSoft } from './heroine_wafuku.js';
import { buildFrameSkirt, buildFrameLeatherLayers } from './frame_wear.js';
import { buildChinaPanels } from './china_wear.js';
import { buildSantaWear, santaHatGeometry, SANTA_GLSL } from './heroine_santa.js';
import { buildSuitBody, SUIT_SHOULDER } from './suit_body.js';
import { buildSuitGear } from './suit_gear.js';
import { buildFrameBody, FRAME_SHOULDER } from './frame_suit.js';
import { buildStreamlineJewels, buildStreamlineSilk } from './streamline.js';
import { buildClassicBody, isClassicOutfit, buildLunaRenewBody, LUNA_STYLE } from './classic_body.js';
import { buildClassicGear, buildClassicHeadset } from './classic_gear.js';
import { buildClassicCape } from './classic_cape.js';
import { isRivalCostume, buildRivalBody, buildRivalLayers, addRivalOrnaments } from './rival_costumes.js';
import { buildRivalHair } from './rival_hair.js';
import { buildLeatherBody, buildLeatherLayers } from './leather_outfit.js';
import { buildHeroineHead, buildHeroineHairCap, headGroup, HEAD_SCALE, HAIR_COLORS, hairStyle, hairCapPoint, rivalPortrait } from './heroine_head.js';
import { FACE, FACE_DEF, EYES, MOUTHS } from './face_tex.js';
import { PAL_KAGUYA } from './palettes.js';
import { DEFAULT_LOOK, normalizeOutfit } from './palettes.js';
import { hairUniforms } from './heroine_head.js';
import { addHairJewel, addEarring } from './hair_jewel.js';
import { stepHeadSprings } from './hair_motion.js';
const TALK_SHAPES = [MOUTHS.ah, MOUTHS.ah, MOUTHS.oh, MOUTHS.ee];
import { SoftSystem } from './soft.js';
import { buildHand_, GRIP } from './hands.js';
import { Jiggle } from './jiggle.js';
import { BODY_MODE, trackBody } from './body_mode.js';
import { SDF, meshSDF } from '../core/sdf.js';

const DEG = Math.PI / 180;
const LUNA_HEAD = 1.0;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const _fq = new THREE.Quaternion(), _fm = new THREE.Matrix4(), _av = new THREE.Vector3(), _av2 = new THREE.Vector3();

const HAIR_STRAND_SURF = HAIR_COLORS + /* glsl */`
Surf surface(vec3 p, vec3 N){
  gSelf = 0.6; Surf s; s.skin = 0.0; s.spec = 0.0; s.gloss = 20.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  // (vData.w: where across the lock, -1..1 — and, where the strands are numbered (soft.js strandId), four times its number added)
  float sid = floor((vData.w + 2.0) / 4.0), ac = vData.w - 4.0 * sid;
  float t = vData.x, inner = vData.y;
  float h1 = hash11(sid * 1.71 + 3.0), h2 = hash11(sid * 2.93 + 11.0);
  vec3 base = C_HAIR * mix(1.0, 0.955 + 0.07 * h1, smoothstep(0.02, 0.22, t));      // lock by lock a shade apart, and clean within each (at its root, where it comes out of the head, of the head's own tone)
  float tip = smoothstep(0.68, 1.0, t);
  vec3 tipCol = mix(C_HAIR_IN, C_HAIR_IN2, smoothstep(0.86, 1.0, t)) * 0.8;      // (a shade under the colour itself: lit and bloomed at full strength the ends read as a pink tassel at her hip)
  base = mix(base, tipCol, tip * 0.72);
  vec3 innerCol = mix(C_HAIR_IN * 0.8, C_HAIR_IN2, t);
  float inn = inner * smoothstep(0.04, 0.25, t);
  // Keep the underlayer dark at the nape. The accent emerges along the lengths.
  base = mix(base, innerCol, inn * mix(1.0, .36 + .56 * smoothstep(.31, .86, t), uHairSilk));
  hairTones(base);
  // The light on long hair: a band across it where it leaves the head and turns down the back, cut like the ring on the
  // crown — each lock takes it at its own height and length, and it slides with the eye.
  vec3 Vh = normalize(cameraPosition - vW);
  // (the same strokes as on the crown, one or two to a lock, where the hair has left the head and turns down the back)
  float t0 = 0.37 + 0.09 * h1 - Vh.y * 0.04, mid = 1.0 - abs(ac);
  float band = hairStroke(sid * 1.7 + ac * 0.46 + 0.5 + h2, (t0 - t) * 0.62, 1.35) * (1.0 - inner) * step(0.12, h2);
  float lit = smoothstep(-0.25, 0.3, dot(N, uLightDir)), facing = smoothstep(0.05, 0.45, dot(N, Vh));
  float fair = smoothstep(0.06, 0.55, dot(C_HAIR, vec3(0.3, 0.5, 0.2)));
  base = mix(base, C_HAIR_HI, band * mix(0.6, 0.9, fair) * (0.35 + 0.65 * lit) * (0.25 + 0.75 * facing) * uHairSilk);
  float across = smoothstep(0.02, 0.3, mid);
  // a second, softer one lower down, where the hair rounds over the back
  float t1 = 0.66 + 0.08 * h2 - Vh.y * 0.05;
  float d = (t - t1) / (0.05 + 0.03 * h1);
  float soft = exp(-d*d) * across * (1.0 - inner);
  base = mix(base, C_HAIR_HI, soft * 0.18 * lit * facing * uHairSilk);
  base = hairSilk(base, t, ac, sid, (1.0 - inner * 0.68) * (0.37 + 0.63 * lit * facing) * uHairSilk);
  // Even with the key behind her, the long locks pick up a cool reflection.
  gShadeCol = mix(gShadeCol, base, (0.32 + 0.40 * tip) * uHairSilk);
  gShadeCol += C_HAIR_HI * (0.07 + 0.10 * h2) * across * smoothstep(.13,.61,t) * (1.0 - fair) * uHairSilk;
  float lobe=exp(-pow(abs((t-t0)/.052),2.));
  base+=vec3(.036,.025,.112)*lobe*across*(.27+.72*lit)*(1.-fair)*(1.-inner);
  base=mix(base,C_HAIR_HI,(.048+.047*lit)*smoothstep(.045,.24,t)*(1.-smoothstep(.37,.88,t))*across);
  base+=vec3(.026,.023,.072)*(1.-fair)*(1.-smoothstep(.0,.36,t));
  #ifdef LUNAR_SILK
  // Two slender coloured ribbons turn across the locks with the rig.
  // Fade the narrow glint as soon as it becomes a subpixel line.
  float grain=.58*ac+.15*sin(t*8.+h1*7.)+.12*h2;
  float bandLight=1.-smoothstep(.06,.38,abs(grain));
  float stroke=1.-smoothstep(.006,.068+fwidth(ac),abs(grain+.176));
  float zone=smoothstep(.085,.29,t)*(1.-smoothstep(.65,.99,t));
  float reflected=zone*(.41+.57*facing)*(1.-.58*inner);
  base=mix(base,C_HAIR_HI,reflected*(.084*bandLight+.174*stroke));
  base=mix(base,C_HAIR_IN,.12*smoothstep(.49,.86,t));
  gShadeCol=mix(gShadeCol,base,.24+.14*bandLight);
  gLine=mix(gLine,base,.39*(1.-smoothstep(.11,.54,t)));
  // A wide light boundary carries the scalp tone into the first free
  // segments. Tight cel bands here reveal the quads of a bending lock.
  float cap=1.-smoothstep(.13,.38,t);
  float key=dot(N,uLightDir)+.21*band;
  gLit=mix(smoothstep(-.092,.09,key),smoothstep(-.31,.32,key),cap);
  gShadeCol=mix(gShadeCol,base,.265*cap);
  #endif
  gSelf=.31;
  s.shadow = 0.25 * band;
  s.base = base;
  s.emis = base * (tip * 0.07 + inn * 0.18) * mix(1.0, 0.15, uHairSilk);
  return s;
}
`;

const CAPE_SURF = /* glsl */`
uniform vec3 uCapeOut, uCapeOut2, uCapeIn, uCapeIn2, C_GOLD, C_VIOLET;
Surf surface(vec3 p,vec3 N){
  Surf s;s.skin=0.0;s.spec=.055;s.gloss=28.0;s.emis=vec3(0.0);s.rim=.8;s.shadow=0.0;
  float t=vData.x,inner=vData.y,ac=abs(vData.w);
  vec3 outer=mix(uCapeOut,uCapeOut2,smoothstep(.4,1.0,t)*.18);
  float seam=smoothstep(.88,.90,ac)*(1.0-smoothstep(.915,.93,ac));
  float hem=smoothstep(.965,.985,t);
  outer*=1.0-seam*.24-hem*.16;
  vec3 lining=mix(uCapeIn,uCapeIn2,t*.18);
  s.base=mix(outer,lining,inner);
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
    this.costume = isRivalCostume(opt.costume) ? opt.costume : null;
    const rival = isRivalCostume(this.costume);
    if (!rival) this.look.outfit = normalizeOutfit(this.look.outfit);
    this.portrait = rivalPortrait(opt.portrait);
    const portraitStyle = this.portrait || this.look.hair;
    const leather = this.look.outfit === 'leather';
    this.classic = isClassicOutfit(this.look.outfit);
    const frame = this.frame = this.look.outfit === 'frame';      // 月鋼・改: the suit alone — no cape, no plates (frame_suit.js)
    const luna = this.luna = this.look.outfit === 'luna' || this.look.outfit === 'lunaClassic' || frame;
    this.rig = new Rig(humanoidDef({ soft: true, shoulderW: luna ? SUIT_SHOULDER : 0.15 }));      // both lunar cuts share the same narrow shoulder rig
    const rig = this.rig;
    this.group = new THREE.Group();
    this.group.add(rig.root);
    const lite = this.lite = !!opt.lite;   // coarser sculpts (about a third of the triangles): bosses, and the lighter quality presets
    // 'luna' = the lunar frame (suit_body.js): its own sculpt of the body, and a head a size smaller for a taller-reading figure
    const wafuku = this.wafuku = this.look.outfit === 'kimono' || this.look.outfit === 'qipao';
    const santa = this.santa = this.look.outfit === 'santa';
    // (the rabbit ears belong to the lunar frames: no civilian outfit shows them — _accessories — so they never meet the hat)
    // (on the new figure the three sets of clothes are styles of the frame: 4 私服 · 5 レザー · 6 サンタ — frame_suit.js, frame_wear.js)
    const wear = frame ? (pal.suitStyle | 0) : 0;
    // 月鋼 on the new figure (a14): the restored suit's relief, materials, hard parts and tails, on the frame's sculpt
    const lunaRe = this.lunaRe = frame && wear === LUNA_STYLE;
    if (lunaRe) this.classic = true;
    this.santaHat = (santa || wear === 6) && !opt.mask;
    rig.headScale = this.costume === 'naval' ? .975 : rival ? 1.035 : luna ? LUNA_HEAD : this.look.outfit === 'knit' || leather || wafuku || santa ? 1.035 : HEAD_SCALE;
    const body = rival ? buildRivalBody(rig, pal, this.costume, lite) : lunaRe ? buildLunaRenewBody(rig, pal, lite) : frame ? buildFrameBody(rig, pal, lite) : leather ? buildLeatherBody(rig, pal, lite) : this.classic ? buildClassicBody(rig, pal, this.look.outfit, lite) : luna ? buildSuitBody(rig, pal, lite) : buildHeroineBody(rig, pal, this.look.outfit, lite);
    this.body = body;
    this.group.add(body.mesh);
    this._ownGeo = [body.mesh.geometry];
    this.bodyMorphs = [prepareBodyMorph(body.mesh)];
    this.head = buildHeroineHead(rig, pal, opt.faceRes || 1024, portraitStyle, lite, opt.faceEdge || 2048);
    this.hairCap = buildHeroineHairCap(rig, pal, { ahoge: !this.portrait && !opt.mask && !hairStyle(this.look.hair).silk && !this.santaHat, face: this.head.set.uniforms, browThru: opt.mask ? 0 : hairStyle(this.look.hair).blunt ? 0.44 : hairStyle(this.look.hair).silk ? 0.32 : 0.6, style: portraitStyle, lite });
    this.sets = [body.set, this.head.set, this.hairCap.set];
    if (frame) this.head.set.uniforms.uEyeSize.value.set(0.9, 0.85);      // 月鋼・改: eyes a size smaller on the face — an adult's proportions
    if (this.look.outfit === 'knit' || wafuku || santa) {
      this.skirt = santa ? buildSantaWear(rig, pal, body.mesh.geometry) : wafuku ? buildWafukuSkirt(rig, pal, this.look.outfit) : buildCivilianSkirt(rig, pal);
      this.group.add(this.skirt.mesh); this.sets.push(this.skirt.set); this._ownGeo.push(this.skirt.geometry);
      this.bodyMorphs.push(prepareBodyMorph(this.skirt.mesh));
    } else if (wear === 4 || wear === 6) {
      this.skirt = wear === 6 ? buildSantaWear(rig, pal, body.mesh.geometry, FRAME_SHOULDER) : buildFrameSkirt(rig, pal, body.mesh.geometry);
      this.group.add(this.skirt.mesh); this.sets.push(this.skirt.set); this._ownGeo.push(this.skirt.geometry);
      this.bodyMorphs.push(prepareBodyMorph(this.skirt.mesh));
    } else if (!this.classic) {
      this.garments = rival ? buildRivalLayers(rig, pal, this.costume, body.mesh.geometry) : leather ? buildLeatherLayers(rig, pal, lite) : wear === 5 && !pal.firefly ? buildFrameLeatherLayers(rig, pal, lite) : [];
      for (const layer of this.garments) {
        this.group.add(layer.mesh); this.sets.push(layer.set); this._ownGeo.push(layer.geometry);
        this.bodyMorphs.push(prepareBodyMorph(layer.mesh));
      }
    }
    scene.add(this.group);
    const handPal = leather || wafuku || santa || (wear >= 4 && wear <= 7) || wear === 11 ? { ...pal, bareHands: true } : pal;      // (華紋 and トレーニング leave the hands bare too)
    this.hands = [buildHand_(rig, handPal, 'R', 'fist', lite, luna, this.classic), buildHand_(rig, handPal, 'L', this.weapon === 'twin' ? 'fist' : 'open', lite, luna, this.classic)];
    for (const h of this.hands) this.sets.push(h.set);
    this._accessories();
    this._sword();
    this._hair();
    this._cape();
    if (!rival && !opt.mask) for (const system of this.softs) system.followPose = true;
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
    this.setBody(this.look.bust, this.look.hip, this.look.waist);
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
      const hb = this.rig.baseBind[this.rig.index.head];
      this._hl = new THREE.Group(); this._hl.position.set(-hb.x, -hb.y, -hb.z);
      headGroup(this.rig).add(this._hl);
    }
    return this._hl;
  }
  _boneLocal(name, p) { // world-bind point -> bone local
    const b = this.rig.baseBind[this.rig.index[name]];
    return V3(p[0] - b.x, p[1] - b.y, p[2] - b.z);
  }
  _headLocal(p) {
    const hb = this.rig.baseBind[this.rig.index.head];
    const hs = this.rig.headScale || HEAD_SCALE;
    return V3((p[0] - hb.x) * hs, (p[1] - hb.y) * hs - 0.004, (p[2] - hb.z) * hs);
  }
  _accessories() {
    const hl = this._headLocalGroup();
    if (isRivalCostume(this.costume)) { this.tailRoots = []; this.earrings = []; addRivalOrnaments(this, this.costume); return; }
    const gold = solidSurf({ color: this.pal.gold, spec: 0.65, gloss: 48 });
    if (!this.santaHat) this.pendant = addHairJewel(this, hl);
    else {
      // The hat band sits where the pin would go.
      const hat = santaHatGeometry(), uni = () => ({ C_BLACK: { value: new THREE.Vector3(...this.pal.suit) }, C_WHITE: { value: new THREE.Vector3(...this.pal.white) }, C_VIOLET: { value: new THREE.Vector3(...this.pal.accent) } });
      const still = this._mk(hat.still, SANTA_GLSL, { aData: true, doubleSide: true, uniforms: uni(), outlineW: 0.0009 });
      hl.add(still);
      const tip = this._mk(hat.tip, SANTA_GLSL, { aData: true, doubleSide: true, uniforms: uni(), outlineW: 0.0009 });
      const pv = new THREE.Group(); pv.position.set(hat.pivot[0], hat.pivot[1], hat.pivot[2]); pv.add(tip); hl.add(pv);
      this.santaTip = pv;
    }
    // Hair attachment points belong to the hairstyle, including civilian looks.
    // They must exist even when the outfit omits jewellery and hair ties.
    const back = hairStyle(this.look.hair).back;
    this.tailRoots = back === 'twin' ? [{ p: [0.087, 1.7, -0.03], o: [1, 0.2, -0.25] }, { p: [-0.087, 1.7, -0.03], o: [-1, 0.2, -0.25] }] : back === 'pony' ? [{ p: [0, 1.716, -0.096], o: [0, 0.45, -1] }] : [];
    this.earrings = [];
    if (this.look.outfit === 'knit' || this.look.outfit === 'leather' || this.wafuku || this.santa) return; // civilian clothes keep only the small hairpin
    // A small ear cuff keeps the human profile readable; the former headset
    // cups and tall fins competed with the face and hairstyle.
    if (this.classic) buildClassicHeadset(this, hl);
    else if (!hairStyle(this.look.hair).hime) {
      const cuff = this._mk(new THREE.TorusGeometry(0.0065, 0.0018, 7, 18), gold, { outline: false });
      cuff.rotation.y = Math.PI / 2; cuff.position.set(-0.088, 1.609, -0.003); hl.add(cuff);
    }
    // earrings (where the ears show: under the blunt side locks of a hime cut there is nothing to hang them from)
    if (!hairStyle(this.look.hair).hime) for (const side of [1, -1]) this.earrings.push(addEarring(this, hl, side));
    // rabbit-ear ribbon tied at the top-back of the head (it echoes her drone, and is the silhouette you follow in play)
    // ties where a tail leaves the head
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
    // 弧光 wears just the suit. Its seams are drawn by the body material.
    const usesStreamlineJewels = this.look.suitStyle && (this.pal.suitStyle | 0) !== 9 && !this.pal.frameShape;
    this.gear = this.classic ? buildClassicGear(this, bowGeometry) : this.frame
      ? usesStreamlineJewels ? [buildStreamlineJewels(this)] : []
      : buildSuitGear(this);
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
    // (in the kimono she is as wide as its skirt from the hips down, so that her hair, her sleeves and the knot of the obi
    // lie on the cloth and do not pass into it)
    const k = this.look.outfit === 'kimono' ? 1 : 0;
    this.colliders = [
      hc,
      c('neck', [0, 1.5, -0.012], 0.05),
      c('chest', [0, 1.36, -0.02], 0.1), c('chest', [0, 1.28, -0.005], 0.128),
      c('chest', [0.105, 1.39, -0.015], 0.062), c('chest', [-0.105, 1.39, -0.015], 0.062),
      c('chest', [0.168, 1.405, -0.004], 0.06), c('chest', [-0.168, 1.405, -0.004], 0.06),      // the shoulder caps
      c('spine', [0, 1.14, 0], 0.102),
      c('hips', [0, 0.975, -0.012], 0.158), c('hips', [0.075, 0.93, -0.06], 0.1 + 0.018 * k), c('hips', [-0.075, 0.93, -0.06], 0.1 + 0.018 * k),
      c('thighL', [0.095, 0.8, -0.005], 0.095 + 0.026 * k), c('thighL', [0.092, 0.66, 0], 0.078 + 0.03 * k), c('thighL', [0.09, 0.54, 0.004], 0.062 + 0.032 * k),
      c('thighR', [-0.095, 0.8, -0.005], 0.095 + 0.026 * k), c('thighR', [-0.092, 0.66, 0], 0.078 + 0.03 * k), c('thighR', [-0.09, 0.54, 0.004], 0.062 + 0.032 * k),
      c('shinL', [0.09, 0.4, -0.012], 0.058 + 0.03 * k), c('shinR', [-0.09, 0.4, -0.012], 0.058 + 0.03 * k),
    ];
    if (k) this.colliders.push(c('hips', [0, 0.925, -0.018], 0.192));
    return this.colliders;
  }
  _hair() {
    if (buildRivalHair(this, this.portrait, HAIR_STRAND_SURF)) return;
    const strands = [];
    const head = this.rig.b('head'), chest = this.rig.b('chest');
    const hb = this.rig.baseBind[this.rig.index.head], cb = this.rig.baseBind[this.rig.index.chest];
    const stH = hairStyle(this.look.hair), back = stH.back, bob = back === 'bob', silk = !!stH.silk, blunt = !!stH.blunt, style = this.look.hair;
    const lunar=this.frame && style==='silk' && !this.costume && !this.pal.firefly;
    // Keep kiri's level fringe and temple locks. Only Kaguya's back lengths taper.
    const tapered = this.frame && style === 'kiri' && !this.opt.isAdModel && !this.costume && !this.portrait && !this.pal.firefly;
    const hem = tapered && [.042, .079, .021, .085, .043, .092, .019, .053, .007, .076, .038, .052, .099, .024, .058];
    const train=this.frame && silk && this.pal.suitStyle === 2 && !this.costume;
    const N = bob ? 6 : 15;
    // the curtain down the back: waist-length, or a bob that turns in under the jaw
    const add = (phiDeg, layer) => {
      const phi = phiDeg * DEG;
      const sx = Math.sin(phi), cz = -Math.cos(phi);
      const rIn = layer ? 0.78 : 0.9;
      const A = [sx * 0.0796 * rIn, 1.602 - 0.012 * (1 - Math.cos(phi)) - (layer ? 0.012 : 0), -0.018 + cz * 0.0936 * rIn];
      const lenScale = (1 - (this.frame ? 0.52 : 0.3) * Math.pow(Math.abs(phiDeg) / 100, 2)) * (layer ? 0.9 : 1) * (this.frame && silk ? 1 - 0.055 * (strands.length % 3 === 1 ? 1 : strands.length % 3 === 2 ? 0.45 : 0) : 1);      // (their ends at uneven lengths)      // (月鋼・改: the side of the curtain ends above the elbow, so nothing stands out past the waist)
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
        bone: head, rest, bone2: chest, rest2, w2, normal: V3(sx, 0, cz), width: silk ? (this.frame ? (layer ? 0.05 : 0.058) : layer ? 0.024 : 0.026) : layer ? 0.04 : 0.038, thick: silk ? (this.frame ? 0.013 : 0.0085) : 0.017,
        // (月鋼・改: a few broad locks, each ending in a soft point; the fine ribbons cut straight across read as a broom)
        profile: this.frame && silk ? (t) => (t < 0.08 ? 0.6 + t * 5 : t < 0.7 ? 1 : 1 - 0.7 * Math.pow((t - 0.7) / 0.3, 1.5))
          : (t) => (t < 0.08 ? 0.6 + t * 5 : t < 0.8 ? 1 : 1 - (silk ? 0.82 : 0.5) * Math.pow((t - 0.8) / 0.2, 2)), tipExt: silk ? (this.frame ? 0.016 : 0.005) : 0.008,
        damping: 0.94, radius: 0.014, pin: 2, outline: 1.0,
      }, bob ? { stiff0: 0.85, stiff1: 0.2, stiffPow: 1.5 } : { stiff0: 0.55, stiff1: 0.006, stiffPow: 3.2 }));
    };
    // (月の箱庭) Long hair that begins on the skull: each lock rises out of the cap just under the band of light, lies down the
    // back of the head (those places are fixed to it) and from the nape hangs free. So there is no rim that the hair falls from
    // under — the head and the hair down the back are one mass. phi: round the back from behind (0) toward her left.
    const hairC = this._headLocal([0, 1.652, -0.018]);
    const long = (phiDeg, layer, wisp = false) => {
      const phi = phiDeg * DEG, sx = Math.sin(phi), cz = -Math.cos(phi), az = 180 - phiDeg, k = strands.length;
      // on the skull the lock is thin and all but in the surface; it comes out of it by degrees, at a height a little its own
      const e0 = layer ? 8 : 25 - 3.5 * ((k * 7) % 3), E = layer ? [e0, -5, -18] : [0, 1, 2, 3, 4].map((i) => e0 + ((-24 - e0) * i) / 4);
      const LIFT = layer ? (lunar ? [-.014,-.009,-.006] : [-0.006, -0.002, 0.0005])
        : lunar ? [-.008,-.005,-.0019,.001,.0034] : [-0.0045, -0.0012, 0.0014, 0.0027, 0.0034];
      // Bury the wide roots beneath the reflective band on the crown.
      // Let them curve out again at slightly different angles and heights.
      const pts = E.map((el, i) => {
        const sweep = lunar && !layer ? Math.sin(i * .75) * (3.1 + 2.2*Math.sin(phi*4.6)) : 0;
        return hairCapPoint(style, az + sweep, el, LIFT[i] + (layer || k % 2 ? 0 : 0.0012));
      });
      const m = pts.length, S = pts[m - 1];
      const uneven = tapered ? hem[k % hem.length] : (k % 3 === 1 ? 1 : k % 3 === 2 ? 0.45 : 0) * (blunt ? 0.018 : 0.055);
      const lenScale = (1 - 0.52 * Math.pow(Math.abs(phiDeg) / 100, 2)) * (layer ? 0.9 : 1) * (1 - uneven);      // (the sides end above the elbow: nothing stands out past the waist)
      const n = lunar && !this.lite && !layer && !wisp ? 21 : 18;
      const wispLength = tapered ? .93 + .019 * (k % 5) : .91;
      const seg = .7072 * lenScale * (wisp ? wispLength : 1) / (n - 1);
      const hx1 = sx * 0.108 * (layer ? 0.82 : 1), hz1 = -0.034 + cz * (layer ? 0.105 : 0.128);
      // A shallow S-curve travels across the mass, with loose strands curling away
      // above it. Vary depth as well as width so the tips peel apart during a turn.
      for (let i = 1; i < n; i++) {
        const d = i * seg, t = i / (n - 1);
        let u = Math.min(1, d / (lunar ? .206 : .13)); u = u * u * (3 - 2 * u);
        const fall = tapered ? Math.max(0, (t - .338) / .662) : 0;
        const turn = fall * fall * (3 - 2 * fall);
        const amplitude = blunt ? .014 + (wisp ? .036 : .017) * turn : wisp ? .082 : .043;
        const wave = amplitude * Math.sin(8.25*t+phi*1.47-.86)*Math.pow(t,1.21)
          + .018*t*Math.cos(12*t+phi*3)
          + (tapered ? turn * (.008*Math.sin(1.62*k+2.5*t) + .007*Math.sin(4.1*phi+5*t) + .014*Math.sin(t*6.8-6.6)) : 0);
        const fan = sx*((wisp ? (tapered ? .045 : .066) : .040)*Math.sin(Math.PI*t)+.030*t-.017*turn);
        const depth = (wisp ? (tapered ? .045 : .058) : .029) * Math.sin(Math.PI*t) + .012 * Math.sin(phi*3 + 4.2*t) * t
          + (train ? .034*(1-Math.cos(Math.PI*Math.max(0,(d-.305)/.41))) : 0)
          + (lunar ? .021 * (phiDeg / 86) ** 2 : .046 * Math.max(0, (Math.abs(phiDeg) - 65) / 23));
        pts.push([S[0] + (hx1 - S[0] + fan + wave) * u, S[1] - d, S[2] + (hz1 - S[2] - depth) * u - .027 * Math.min(1, d/.5)]);
      }
      const rest = pts.map((q) => this._headLocal(q)), rest2 = rest.map((v) => V3(hb.x + v.x - cb.x, hb.y + v.y - cb.y, hb.z + v.z - cb.z));
      const w2 = pts.map((_, i) => { if (i < m) return 0; let w = Math.min(1, Math.max(0, ((i - m + 1) / (n - 1) - 0.1) / 0.34)); w = w * w * (3 - 2 * w); return w * 0.94; });
      const t1 = tapered ? (wisp ? .43 : layer ? .701 : .534 + .034 * ((k * 3) % 5))
        : blunt ? .86 : .59 + .10 * (k % 3) / 2;
      const cut = tapered || lunar ? .963 : blunt ? .42 : .93, pw = tapered ? 1.48 : blunt ? 2 : 1.44;
      const tm = (m - 1) / (pts.length - 1);      // where it leaves the head
      const ss = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
      const rootLength=tm*(lunar ? .94 : .5);
      const profile = (t) => {
        // At the scalp, adjacent roots are about 22 mm apart. A 47 mm
        // section lets one flat lock cut right through two neighbours.
        // Spread to full width only as the free lengths fan out.
        const spread = lunar && !layer && !wisp ? .64 + .36 * ss((t-tm)/.31) : 1;
        return spread * (t < rootLength ? 0.3 + 0.7 * ss(t / rootLength) : t < t1 ? 1 : 1 - cut * Math.pow((t - t1) / (1 - t1), pw));
      };
      const fine = wisp && tapered;
      strands.push({ bone: head, rest, bone2: chest, rest2, w2, normal: V3(sx, 0, cz), width: fine ? .005 : wisp ? .0085 : layer ? .042 : .047, thick: fine ? .0019 : wisp ? .003 : .011, profile,
        thickProfile: (t) => (0.3 + 0.7 * ss((t - tm * 0.8) / 0.2)) * Math.min(1, profile(t) * 1.2), tipExt: tapered ? .013 : blunt ? .007 : lunar ? .023 : .016,
        outlineProfile: (t) => ss((t - tm * 0.25) / (tm * 0.75)) * (tapered ? Math.min(1, .05 + 1.86 * profile(t)) : 1), center: hairC, round: m + (lunar ? 4 : 2),
        // Transport the arc with the torso. Residual velocity alone can
        // flip an entire long chain on the next contact with the train.
        damping: train ? .48 : .914 + .006 * (k % 3), radius: wisp ? .010 : lunar && layer ? .006 : .014, pin: m, outline: fine ? .22 : wisp ? .44 : .80,
        stiff0: .55, stiff1: train ? .028 : (wisp ? .007 : .010) + .0007 * (k % 4),
        stiffPow: 3.2, bend: train ? .55 : .47, carry: train ? .86 : layer ? .26 : .16 });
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
    else if (silk && this.frame) {
      for (let i = 0; i < 15; i++) long(-86 + (i * 172) / 14, 0);
      for (let i = 0; i < 6; i++) long(-70 + (i * 140) / 5, 1);
      if (!this.lite && !blunt) for (const angle of [-83,-69,-57,-33,-12,15,38,59,73,83]) long(angle, 0, true);
    } else {
      const outerCount = silk ? 17 : 13, innerCount = silk ? 8 : 6;
      for (let i = 0; i < outerCount; i++) add(-88 + (i * 176) / (outerCount - 1), 0);
      for (let i = 0; i < innerCount; i++) add(-70 + (i * 140) / (innerCount - 1), 1);
    }
    if (silk && this.frame) for (const side of [-1, 1]) for (let layer = 0; layer < (blunt || this.lite?2:3); layer++) {
      // the hair before the ear: out of the cap above the temple, down past the ear, over the shoulder to the breast
      const off = layer * 0.012, az = side * (67 + layer * 10);
      const sk = [[22, -0.0045], [10, -0.001], [-3, 0.0016], [-15, 0.003]].map(([el, lf]) => hairCapPoint(style, az, el, lf));
      // Feather the root over the head collider before the free
      // section begins, avoiding a sudden outward jump at the ear.
      if(lunar)for(let i=1;i<sk.length;i++){
        const px=sk[i][0],py=sk[i][1]-1.64,pz=sk[i][2]+.012;
        const target=Math.sqrt(Math.max(0,.109*.109-py*py));
        const ratio=1+Math.max(0,target/Math.hypot(px,pz)-1)*(i/3)**2;
        sk[i][0]=px*ratio;sk[i][2]=pz*ratio-.012;
      }
      // Guide the two front curtains around the collar before releasing
      // them over the shoulder. Each successive lock ends higher. Keeping
      // the result monotone in Y avoids folding the tips back on themselves.
      const low = lunar ? [
        [.086+off,1.543,.065],[.099+off,1.473,.084+off*.34],
        [.123+off,1.398,.128],[.14+off,1.332+.016*layer,.149],
        [.135+off,1.266+.032*layer,.162-.32*off],[.099+off,1.174+.052*layer,.148-.42*off],
        [.093+off,1.105+.065*layer+.012*side,.126-.5*off],
        [.124+off*1.59,1.038+.071*layer+.031*side,.12-.74*off]
      ] : blunt ? [[0.100 + off, 1.5, 0.05], [0.121 + off, 1.39, 0.094], [0.121 + off, 1.28, 0.122], [0.109 + off, 1.165 + layer * 0.06, 0.122]]
        : [[.087+off,1.52,.067],[.112+off,1.422,.101],[.138+off,1.342,.139],
        [.124+.67*off,1.274,.157],[.092+off*2,1.176+.018*layer,.143],[.106+off*2,1.098+.052*layer+.045*side,.099]];
      const curve = new THREE.CatmullRomCurve3([V3(sk[3][0], sk[3][1], sk[3][2])].concat(low.map(([x, y, z]) => V3(side * x, y, z))));
      const pts = sk.slice(0, 3).map((q) => V3(q[0], q[1], q[2])).concat(lunar?curve.getSpacedPoints(this.lite?20:29):curve.getPoints(14));
      const rest = pts.map(v => this._headLocal([v.x, v.y, v.z]));
      const rest2 = rest.map(v => V3(hb.x + v.x - cb.x, hb.y + v.y - cb.y, hb.z + v.z - cb.z));
      const w2 = rest.map((_, i) => { const k = Math.min(1, Math.max(0, (i - 3) / (lunar?.52*(rest.length-4):9))); return k * k * (3 - 2 * k) * 0.94; });
      const ss = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, tm = 3 / (pts.length - 1);
      const end = blunt ? (t) => (t < 0.88 ? 1 : 1 - 0.5 * Math.pow((t - 0.88) / 0.12, 2)) : (t) => Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.45) / 0.55), 1.9)), 0.66);
      const profile = (t) => (t < tm * 0.6 ? 0.3 + 0.7 * ss(t / (tm * 0.6)) : end(t));
      strands.push({ bone: head, rest, bone2: chest, rest2, w2, normal: V3(side * .57, 0, .82).normalize(),
        width: blunt ? (layer ? 0.02 : 0.038) : layer===2?.006:layer?.016:.031, thick: layer===2?.002:layer?.005:.0078, profile,
        thickProfile: (t) => (0.4 + 0.6 * ss((t - tm * 0.8) / 0.2)) * Math.min(1, profile(t) * 1.2), outlineProfile: (t) => 0.58 * ss((t - tm * 0.25) / (tm * 0.75)) / 0.58, center: hairC, round: 5,
        tipExt: .006, damping: layer ? .949 : .934, radius: .009, pin: 4, outline: layer===2?.26:.47, stiff0: .76, stiff1: layer ? .047 : .052, stiffPow: 2.5, gravityScale: .45, bend: .72, carry: .31,
        ...(lunar?{
          width:[.025,.012,.0045][layer],thick:[.0072,.004,.0019][layer],outline:[.4,.34,.2][layer],
          faceLock:true, damping:.916+.006*layer,stiff0:.7,stiff1:[.045,.036,.023][layer],
          bend:this.lite?.385:.312,carry:.21+.067*layer,gravityScale:.37,
          radius:.008,tipExt:.004,
        }:{}),
      });
    }
    else if (silk) for (const side of [-1, 1]) for (let layer = 0; layer < 2; layer++) {
      // Separate narrow locks curve over the shoulder and frame the face all the way to the waist.
      // Two anchors keep head turns natural without pulling the lower locks through the torso.
      const off = layer * 0.012;
      const curve = this.frame ? new THREE.CatmullRomCurve3([
        V3(side * (0.083 + off * 0.2), 1.615, 0.02), V3(side * (0.097 + off), 1.5, 0.05),
        V3(side * (0.118 + off), 1.39, 0.092), V3(side * (0.116 + off), 1.29, 0.118),
        V3(side * (0.098 + off), 1.2 + layer * 0.05, 0.112),
      ]) : new THREE.CatmullRomCurve3([
        V3(side * (0.085 + off * 0.2), 1.61, 0.018), V3(side * (0.102 + off), 1.49, 0.045),
        V3(side * (0.131 + off), 1.36, 0.100), V3(side * (0.136 + off), 1.21, 0.110),
        V3(side * (0.113 + off), 1.025 + layer * 0.046, 0.102),
      ]);
      const rest = curve.getPoints(16).map(v => this._headLocal([v.x, v.y, v.z]));
      const rest2 = rest.map(v => V3(hb.x + v.x - cb.x, hb.y + v.y - cb.y, hb.z + v.z - cb.z));
      const w2 = rest.map((_, i) => { const k = Math.min(1, i / 9); return k * k * (3 - 2 * k) * 0.94; });
      strands.push({ bone: head, rest, bone2: chest, rest2, w2, normal: V3(side * 0.28, 0, 1).normalize(),
        width: this.frame ? (layer ? 0.016 : 0.034) : layer ? 0.010 : 0.014, thick: this.frame ? (layer ? 0.006 : 0.0085) : 0.0045, profile: this.frame ? (t => (t < 0.1 ? 0.55 + t * 4.5 : Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.35) / 0.65), 1.8)), 0.7))) : (t => Math.pow(1 - t * t, 0.65)),
        tipExt: 0.006, damping: 0.95, radius: 0.009, pin: 2, outline: 0.58,
        stiff0: 0.72, stiff1: 0.022, stiffPow: 2.5, gravityScale: 0.45,
      });
    }
    // Append after the face locks to keep their strand IDs and highlights unchanged.
    if (tapered && !this.lite) for (const angle of [-76, -47, -11, 17, 57, 79]) long(angle, 0, true);
    const set = makeToonSet(HAIR_STRAND_SURF, { defines:lunar?{LUNAR_SILK:1}:{},aData: true, sNormal: true, uniforms: hairUniforms(this.pal) });
    set.uniforms.uOutlineW.value = this.frame ? 0.001 : 0.0013;
    this.sets.push(set);
    const mats = [set.main, set.outline, set.shadow];
    let colliders = this._colliders();
    // The two panels of 宵藤 ride several centimetres above the body.
    // Give only the hair a broader envelope, so the free tips slide over
    // the fabric. The train still hangs from the original waist anchors.
    if (train) {
      colliders = colliders.concat([-1, 0, 1].map(side => ({
        bone: this.rig.b('hips'), w: V3(0, 0, 0),
        local: this._boneLocal('hips', [side*.096, .89, side ? -.093 : -.109]),
        r: .153,
      })));
    }
    this.hair = new SoftSystem(strands, mats, { hz:this.lite?60:120, ring: this.lite?8:10, gravity: -7.5, colliders, strandId: true, sNormal: 0.72 });
    applyToonSet(this.hair.geometry, set);
    this.scene.add(this.hair.mesh);
  }
  _cape() {
    if (this.wafuku) { this.softs = buildWafukuSoft(this); return; }
    if (this.frame && (this.pal.suitStyle | 0) === 2 && !this.costume) {
      this.cape = buildStreamlineSilk(this);
      this.softs = [this.hair, this.cape];
      return;
    }
    if (this.frame && (this.pal.suitStyle | 0) === 7) { this.softs = [this.hair, buildChinaPanels(this)]; return; }      // (華紋's two long panels)
    if ((this.frame && !this.lunaRe) || this.look.outfit === 'knit' || this.look.outfit === 'leather' || this.santa || isRivalCostume(this.costume)) { this.softs = [this.hair]; return; }
    const P = this.pal, u3 = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
    if (this.classic) buildClassicCape(this);
    else {
      const hips = this.rig.b('hips');
      const strands = [];
      // A few clean cloth panels echo the cut of the actual garment. Closed
      // skirts supply coverage; these narrow tails only add follow-through.
      const outfit = this.look.outfit, luna = outfit === 'luna', capeY = 1.105;
      const PHIS = outfit === 'dress' ? [-68] : outfit === 'suit' ? [-24, 24] : luna ? [-54] : [68, 116];
      for (let i = 0; i < PHIS.length; i++) {
        const phiDeg = PHIS[i];
        const phi = phiDeg * DEG;
        const sx = Math.sin(phi), cz = -Math.cos(phi);
        const A = [sx * 0.141, capeY, 0.004 + cz * 0.109];
        const len = outfit === 'dress' ? 0.30 : outfit === 'suit' ? 0.22 : luna ? 0.23 : i === 0 ? 0.34 : 0.27;
        const n = 10, seg = len / (n - 1);
        const rest = [];
        for (let j = 0; j < n; j++) {
          const s = j * seg;
          const fl = 0.028 * Math.min(1, s / 0.16) + 0.06 * s;
          rest.push(this._boneLocal('hips', [A[0] + sx * fl * 1.15, A[1] - s * 0.97, A[2] + cz * fl * 1.25]));
        }
        strands.push({
          bone: hips, rest, normal: V3(sx, 0, cz), width: outfit === 'dress' ? 0.038 : luna ? 0.034 : outfit === 'suit' ? 0.067 : 0.085, thick: 0.004,
          profile: (t) => (0.96 + 0.10 * t) * (1 - 0.14 * Math.max(0, (t - 0.9) / 0.1)),
          thickProfile: () => 1,
          stiff0: 0.6, stiff1: 0.03, stiffPow: 2.2, damping: 0.94, radius: 0.009, pin: 2, tipExt: 0.003, gravityScale: 0.75,
        });
      }
      const set = makeToonSet(CAPE_SURF, { aData: true, uniforms: { uCapeOut: u3(outfit === 'moon' ? P.white : P.suit), uCapeOut2: u3(P.suit), uCapeIn: u3(P.capeIn), uCapeIn2: u3(P.suit), C_GOLD: u3(P.gold), C_VIOLET: u3(P.accent) } });
      this.sets.push(set);
      this.cape = new SoftSystem(strands, [set.main, set.outline, set.shadow], { ring: 8, gravity: -8.0, colliders: this._colliders() });
      applyToonSet(this.cape.geometry, set);
      this.scene.add(this.cape.mesh);
      this.softs = [this.hair, this.cape];
    }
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
  // 0..1, midpoint = the authored proportions. Morph the continuous skin and
  // fitted clothes first, then place the joints in that same deformed bind pose.
  setBody(bust = 0.5, hip = 0.5, waist = 0.5) {
    if (!this.bodyAsked) trackBody(this);
    this.bodyAsked = [bust, hip, waist];                       // her own build: what Dynamic Mode returns to
    if (!BODY_MODE.dynamic) { bust = BODY_MODE.bust; hip = BODY_MODE.hip; }
    const shape = bodyShape(bust, hip, waist);
    Object.assign(this.look, shape);
    // Shizuru's hip height is shared by her body, garments, rig and hair contacts.
    if (this.costume === 'naval') shape.legLift = .034;
    for (const target of this.bodyMorphs) applyBodyMorph(target, shape);
    this.rig.setProportions(shape);
    for (const ghost of this.ghosts || []) {
      this.rig.skeleton.boneInverses.forEach((matrix, i) => ghost.skel.boneInverses[i].copy(matrix));
    }
    // The volume is now in the actual mesh. Springs only add secondary motion;
    // scaling a glute bone here would separate it from the pelvis again.
    for (const j of this.jiggles) { j.size = 1; j.reset(); }
    // a fuller bust is heavier: it answers a little more slowly and travels a little further; a small one is firmer
    this._bustMass = 1 + (shape.bust - 0.5) * 0.7; this._applyBustMass();
    this._fitSoftToBody(shape);
    this.group.updateMatrixWorld(true);
    return shape;
  }
  _applyBustMass() {
    const m = this._bustMass || 1;
    for (let i = 0; i < 2; i++) {
      const j = this.jiggles[i]; if (!j) continue;
      if (j._f0 === undefined) { j._f0 = j.freq; j._s0 = j.soft; }
      j.freq = j._f0 / Math.sqrt(m); j.soft = j._s0 * (0.8 + 0.2 * m);
    }
  }
  _fitSoftToBody(shape) {
    // Cloth anchors and the lower part of long hair stay outside the silhouette
    // after an edit. Store their authored points once, never deform a prior edit.
    const adjusted = new Set();
    for (const system of this.softs || []) {
      for (const col of system.colliders) {
        if (adjusted.has(col)) continue;
        adjusted.add(col);
        const bi = this.rig.index[col.bone.name];
        if (bi === undefined) continue;
        if (!col._bodyBase) { col._bodyBase = col.local.clone().add(this.rig.baseBind[bi]); col._bodyRadius = col.r; }
        const p = col._bodyBase, r = col._bodyRadius;
        deformBodyPoint(p.x, p.y, p.z, shape, _av);
        deformBodyPoint(p.x + r, p.y, p.z, shape, _av2);
        let radius = _av.distanceTo(_av2);
        deformBodyPoint(p.x, p.y, p.z + r, shape, _av2);
        radius = Math.max(radius, _av.distanceTo(_av2));
        col.local.copy(_av).sub(this.rig.bind[bi]); col.r = radius;
      }
      for (const strand of system.strands) {
        for (const pair of [['rest', 'bone'], ['rest2', 'bone2']]) {
          const [key, boneKey] = pair, points = strand[key], bone = strand[boneKey];
          if (!points || !bone) continue;
          const bi = this.rig.index[bone.name];
          if (bi === undefined) continue;
          const origin = this.rig.baseBind[bi], bind = this.rig.bind[bi], cache = '_body_' + key;
          if (!strand[cache]) strand[cache] = points.map(p => p.clone().add(origin));
          points.forEach((p, i) => {
            const base = strand[cache][i];
            deformBodyPoint(base.x, base.y, base.z, shape, p); p.sub(bind);
          });
        }
        for (let i = 1; i < strand.n; i++) strand.seg[i - 1] = strand.rest[i].distanceTo(strand.rest[i - 1]);
      }
      system.inited = false;
    }
  }
  impulseSecondary(region = 'all', impulse = { x: 0, y: 0.12, z: 0 }) {
    const ids = region === 'bust' ? [0, 1] : region === 'hips' ? [2, 3] : region === 'all' ? [0, 1, 2, 3] : [];
    let applied = false;
    for (const i of ids) applied = this.jiggles[i].impulse(impulse) || applied;
    return applied;
  }
  // Studio-facing settings act on the same stable springs used in play.
  // Restoring defaults is explicit, so customisation never accumulates multiplicative changes.
  setSecondaryMotion({ gain = 1, softness = 0.5, asymmetry = 0.5 } = {}) {
    const finite = (v, fallback) => Number.isFinite(+v) ? +v : fallback;
    this.jiggleGain = Math.max(0, Math.min(3, finite(gain, 1)));
    const sf = Math.max(0, Math.min(1, finite(softness, 0.5))), asym = Math.max(0, Math.min(1, finite(asymmetry, 0.5)));
    this.secondaryMotion = { gain: this.jiggleGain, softness: sf, asymmetry: asym };
    this.jiggles.forEach((j, i) => {
      const bust = i < 2, right = i % 2;
      j.freq = (bust ? 2.5 : 3.5) * (1.28 - sf * 0.56) + right * 0.24 * asym;
      j.damp = (bust ? 0.2 : 0.3) * (1.25 - sf * 0.5) + right * 0.02 * asym;
      j.soft = (bust ? 0.03 : 0.02) * (0.7 + sf * 0.6);
      if (bust) { j._f0 = j.freq; j._s0 = j.soft; }
    });
    this._applyBustMass();
  }
  setVisible(v) { this.group.visible = v; for (const s of this.softs) s.mesh.visible = v; }
  dispose() {
    this.bodyGone = true;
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
  // The face's drawn shadow follows the key light, which update() reads once a frame. When a light is swapped in for a
  // picture of her after that (a portrait, the cut-in, a turntable), the face is told of it here — or it would keep
  // the stage's light while the rest of her took the picture's.
  // the size of her eyes on her face (heroine_head.js uEyeSize): 1 = as drawn; across, and up (the same if left out)
  setEyeSize(across = 1, up = across) { this.head.set.uniforms.uEyeSize.value.set(across, up); }
  syncFaceLight() {
    const hbone = this.rig.b('head'); hbone.updateWorldMatrix(true, false);
    _fq.setFromRotationMatrix(_fm.extractRotation(hbone.matrixWorld)).invert();
    this.head.set.uniforms.uFaceL.value.copy(GU.uLightDir.value).applyQuaternion(_fq);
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
    // Eyes and lips have independent timing.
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
    let shut = 0;
    if (blinkable) {
      if (this.blinkT < 0) { this.blinkPhase = 0; this.blinkT = 2.0 + Math.random() * 3.6; if (Math.random() < 0.18) this.blinkT = 0.32; }
      if (this.blinkPhase >= 0) {
        this.blinkPhase += dt;
        const p = this.blinkPhase;
        // A quick downstroke, brief contact, then a slower release.
        // Kaguya's lids close independently of her brows and blush.
        const u = Math.max(0, Math.min(1, p / .068, (.197 - p) / .106));
        shut = u * u * (3 - 2 * u);
        if (shut > .925 && !this.head.lidBlend) { eye = EYES.closed; shut = 0; }
        if (p >= .197) this.blinkPhase = -1;
      }
    } else this.blinkPhase = -1;
    // Manual pose previews own their blink and lip-sync envelope.
    const manual = this.studioFace;
    this.head.set.uniforms.uFaceManual.value = manual ? 1 : -shut;
    if (manual) {
      const value = (key, fallback, lo, hi) => Number.isFinite(+manual[key]) ? Math.max(lo, Math.min(hi, +manual[key])) : fallback;
      const eo = value('eyeOpen', 1, 0, 1), mo = value('mouthOpen', 0, 0, 1);
      eye = eo <= 0.035 && !this.head.lidBlend ? EYES.closed : def[0];
      mouth = mo <= 0.025 ? def[1] : MOUTHS.shout;
      this.head.set.uniforms.uFaceControl.value.set(eo, value('browY', 0, -1, 1), value('browShape', 0, -1, 1), mo);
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
      const k = 1 - Math.exp(-dt * 32);
      g.x += (tx + g.sx - g.x) * k; g.y += (ty + g.sy - g.y) * k;
      this.head.set.uniforms.uGaze.value.set(g.x, g.y);
      // In a soft smile, the lids relax and follow the vertical gaze a little
      // after the eyes. A blink closes the remaining gap from that pose.
      const rest = this.expr === FACE.soft ? Math.max(.08, Math.min(.2, .14 - 18 * g.y)) : 0;
      g.lid = rest + ((g.lid ?? rest) - rest) * Math.exp(-dt * 12);
      if (!manual && eye === EYES.open && g.lid > .002) {
        this.head.set.uniforms.uFaceManual.value = -(shut + (1 - shut) * g.lid);
      }
      const ub = this.head.set.uniforms.uBlush; ub.value += ((this.blush || 0) - ub.value) * (1 - Math.exp(-dt * 2.5));
    }
    stepHeadSprings(this, dt, hbone, _fq);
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
      const jg = BODY_MODE.dynamic ? this.jiggleGain : 0;      // (Dynamic Mode off: the soft parts hold still)
      for (const j of J) j.update(jdt, jg);
    }
    this.group.updateMatrixWorld(true);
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
