// Two garments for カグヤ that are drawn as cloth, not as flat colour.
//   kimono — 着流し: a plain kimono of deep silk worn to the ankle, nothing over it — a faint stripe in the weave and a
//            crepe grain, a white under-collar in the V, a narrow obi with its cord and a small knot behind, sleeves
//            of ordinary length that swing, and boots. The front panels part from the knee down when she moves (left
//            over right), showing the pale under-kimono and a lining of the accent colour. Covered from throat to wrist
//            to ankle: quiet, cool and ready to fight.
//   qipao  — a fitted satin qipao: standing collar, cut-in shoulders, a diagonal opening with frog buttons, silver
//            moon-and-cloud embroidery, an open diamond across the back and side slits high on the thigh.
// The torso is painted on the sculpted body (heroine_body.js BODY_SURF_GLSL, uOutfit 4 and 5); the skirt below the
// waist is one skinned mesh made here (the kimono's long skirt, or the qipao's hip band with its front and back panels),
// and the kimono's sleeves and obi knot are soft strands (soft.js) so they follow through when she moves.
import { makeToonSet, applyToonSet } from './toon.js';
import { SoftSystem } from './soft.js';

const TAU = Math.PI * 2;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const v3 = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Shared by the body paint and the garments, so a pattern crosses from one to the other without a seam.
export const WAFUKU_GLSL = /* glsl */`
float wfA(float e, float v){ float w = fwidth(v) * 0.8 + 1e-5; return smoothstep(e - w, e + w, v); }
float wfLine(float d, float w){ float a = fwidth(d) * 0.9 + 1e-5; return 1.0 - smoothstep(w - a, w + a, abs(d)); }
// a cloud scroll: one turn of a widening spiral, drawn as a thread line
float wfScroll(vec2 q, float r){
  float d = length(q), a = atan(q.y, q.x);
  float target = r * (0.32 + 0.68 * (a + 3.14159) / 6.28318);
  return wfLine(d - target, 0.0011 + r * 0.05) * (1.0 - wfA(r * 1.02, d));
}
// satin: a fine diagonal twill and a soft sheen that slides with the view
float wfWeave(vec3 p){ float w = (p.x * 0.7 + p.y) * 2300.0; return sin(w) * (1.0 - smoothstep(0.45, 1.5, fwidth(w))); }
`;

// ---------------------------------------------------------------- the skirt mesh
const SKIRT_GLSL = /* glsl */`
uniform vec3 C_SKIN, C_BLACK, C_WHITE, C_VIOLET;
uniform float uKind;
${WAFUKU_GLSL}
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.1; s.gloss = 40.0; s.emis = vec3(0.0); s.rim = 0.9; s.shadow = 0.0;
  float u = vData.x, v = vData.y, part = vData.z;
  float front = smoothstep(-0.02, 0.03, p.z);
  if (uKind < 0.5) {
    // ---- the kimono to the ankle: the bodice's silk (a crepe grain, a faint stripe in the weave), the left panel's edge
    // running down the front, the lining rolled out a hair's breadth at the hem (fuki), and that lining where it parts
    float crepe = vnoise(p.xy * 900.0 + p.z * 300.0);
    float st = u * 6.28318 * 64.0, stripe = (0.5 + 0.5 * cos(st)) * (1.0 - smoothstep(0.5, 1.6, fwidth(st)));
    vec3 silk = C_BLACK * (0.95 + crepe * 0.06 + stripe * 0.05);
    silk *= mix(1.0, 0.86, smoothstep(0.15, 1.0, v));                       // a little deeper toward the hem
    float edge = (1.0 - wfA(0.012, u)) * front;                             // the overlap's edge, a fold of shadow
    silk = mix(silk, C_BLACK * 0.55, edge * 0.7);
    vec3 lining = mix(C_VIOLET * 0.62, C_WHITE * 0.7, 0.16);
    float fuki = wfA(0.985, v);
    s.base = mix(silk, lining, fuki);
    s.spec = 0.14; s.gloss = 46.0; gCoat = 0.0; gReal = 0.1; gRough = 0.46; gSoftSpec = 1.0;      // (silk: see toon.js gSoftSpec)
    if (!gl_FrontFacing) { s.base = lining * 0.8; s.spec = 0.2; }
    gH = (crepe - 0.5) * 0.00002 + stripe * 0.000008;
    return s;
  }
  // ---- qipao skirt: the same satin as the bodice; embroidery trails down the front panel; piping on every edge
  float weave = wfWeave(p);
  vec3 col = C_BLACK * (1.0 + weave * 0.03);
  float emb = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    vec2 c = vec2(0.075 - fi * 0.018 + 0.012 * sin(fi * 1.7), 0.80 - fi * 0.075);
    emb = max(emb, wfScroll(p.xy - c, 0.016 + 0.004 * mod(fi, 2.0)));
  }
  emb *= front * (part < 1.5 ? 1.0 : 0.0);
  col = mix(col, mix(C_WHITE * 0.9, C_VIOLET * 0.85 + C_WHITE * 0.15, 0.4), emb);
  float pipe = 0.0;
  if (part > 0.5) pipe = max(wfLine(u - 0.0, 0.012), wfLine(u - 1.0, 0.012));   // slit edges
  pipe = max(pipe, wfLine(v - 1.0, 0.006));                                      // hem
  col = mix(col, mix(C_VIOLET, C_WHITE, 0.25), pipe);
  s.base = col; s.spec = 0.55 + emb * 0.2; s.gloss = 72.0; gCoat = 0.28; gReal = 0.18; gRough = 0.32;
  gH = weave * 0.00003 + emb * 0.00009;
  if (!gl_FrontFacing) s.base = mix(C_BLACK, C_VIOLET, 0.25) * 0.7;
  return s;
}`;

function addRows(out, rows, n, point, bones, part, uRange = [0, 1]) {
  const base = out.pos.length / 3;
  for (let r = 0; r < rows.length; r++) {
    for (let j = 0; j <= n; j++) {
      const t = j / n, u = uRange[0] + (uRange[1] - uRange[0]) * t;
      const [x, y, z] = point(rows[r], u, r);
      out.pos.push(x, y, z);
      const [idx, w] = bones(x, y, z, u);
      out.si.push(...idx); out.sw.push(...w);
      out.data.push(t, r / (rows.length - 1), part, 0);
      if (r < rows.length - 1 && j < n) { const k = base + r * (n + 1) + j; out.ix.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); }
    }
  }
}

export function buildWafukuSkirt(rig, pal, outfit) {
  const I = rig.index, out = { pos: [], si: [], sw: [], data: [], ix: [] };
  // Weights: the waist is the pelvis; lower down each side follows its own thigh, and the hem a little of its shin.
  if (outfit === 'kimono') {
    // the kimono below the obi, to the ankle: [y, half-width, front depth, back depth] — a column, a little narrower at the hem
    // (across the hips and thighs it stands nearly 2 cm off her: cut to her own width there, her hips came through its sides)
    const rows = [[1.152, .117, .091, .101], [1.11, .14, .105, .128], [1.04, .17, .126, .162], [.96, .192, .138, .178], [.87, .202, .14, .177], [.78, .2, .134, .165],
      [.68, .19, .127, .151], [.58, .178, .122, .14], [.48, .166, .117, .131], [.38, .156, .112, .124], [.28, .147, .109, .119], [.19, .14, .107, .116], [.115, .136, .106, .114]];
    // One strip round her: it starts at the left panel's edge, a little to her right of the middle (left over right), goes
    // round her left side and her back, and ends tucked under that edge. Above the knee both edges follow her hips and
    // thighs together; below it each side follows its own leg, so the front parts as she steps or kicks.
    const A0 = -8 / 360, A1 = 1 + 8 / 360, SLIT = 0.6;
    addRows(out, rows, 132, ([y, rx, rz, rb], u) => {
      const a = (A0 + (A1 - A0) * u) * TAU, deg = (A0 + (A1 - A0) * u) * 360, c = Math.cos(a);
      const layer = deg < 22 ? 0.012 * (1 - Math.max(0, deg) / 22) : deg > 338 ? -0.014 * Math.min(1, (deg - 338) / 10) : 0;
      const k = 1 + layer + 0.004 * Math.cos(a * 2);
      // (squared off a little, front and back: on the diagonals an ellipse cut in on her hips and her seat)
      const zc = Math.sign(c) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(Math.sin(a)), 2.4)), 1 / 2.4);
      return [Math.sin(a) * rx * k, y, zc * (c > 0 ? rz : rb) * k - 0.006];
    }, (x, y, z, u) => {
      const deg = (A0 + (A1 - A0) * u) * 360;
      // a long skirt has to go where the legs go: from the top of the thigh down, most of it follows them (a thigh swung
      // forward carries the cloth in front of it instead of coming through it), and below the knee part of it the shin
      // (behind her the cloth lies on the calves, so from just under the knee it goes with the shins all the way: with a knee
      // bent, calf and boot stay inside the skirt instead of coming out through the back of it; in front it hangs from the knee)
      const behind = smooth(0.2, -0.55, Math.cos(deg * Math.PI / 180));
      const shinPart = 0.55 * smooth(.56, .3, y) * (1 - behind) + 0.97 * smooth(.55, .41, y) * behind;
      // (her seat belongs to the pelvis: behind, the cloth stays with it down to the fold under it and takes up the thigh
      // from there; in front it starts to follow the thigh at the waist, so a lifted knee carries it)
      const leg = 0.95 * (smooth(1.12, .78, y) * (1 - behind) + smooth(.9, .72, y) * behind), th = leg * (1 - shinPart), sh = leg * shinPart;
      const leftX = Math.max(0, Math.min(1, 0.5 + x / 0.15));
      const leftF = deg <= 150 ? 1 : deg >= 210 ? 0 : 1 - (deg - 150) / 60;    // the left panel follows the left leg, the right the right
      const left = leftX + (leftF - leftX) * smooth(SLIT, SLIT - 0.12, y);
      if (sh <= 0) return [[I.hips, I.thighL, I.thighR, I.shinL], [Math.max(0, 1 - leg), th * left, th * (1 - left), 0]];
      const tw = th + Math.max(0, 1 - leg);      // (below the knee the pelvis's small share goes to the thighs, and each side has its own shin)
      return [[I.thighL, I.thighR, I.shinL, I.shinR], [tw * left, tw * (1 - left), sh * left, sh * (1 - left)]];
    }, 0);
  } else {
    // qipao: a fitted hip band, then front and back panels to mid-calf with the side slits between them
    // the slit opens at mid-thigh
    // [y, half-width, front depth, back depth]: the seat sits well behind the front of the hips
    const top = [[.935, .172, .128, .178], [.885, .178, .13, .182], [.82, .176, .128, .168], [.74, .168, .124, .148]];
    const panel = [[.74, .168, .124, .148], [.66, .16, .118, .134], [.56, .148, .11, .12], [.46, .136, .102, .108], [.37, .126, .096, .1], [.30, .12, .092, .095]];
    const ring = ([y, rx, rz, rb], u) => { const a = u * TAU, c = Math.cos(a); return [Math.sin(a) * rx, y, c * (c > 0 ? rz : rb) - 0.008]; };
    const w = (x, y) => {
      const lower = smooth(.9, .35, y), left = Math.max(0, Math.min(1, 0.5 + x / 0.14)), th = 0.78 * lower;
      const sh = 0.12 * smooth(.5, .32, y);
      return [[I.hips, I.thighL, I.thighR, left > 0.5 ? I.shinL : I.shinR], [Math.max(0, 1 - th - sh), th * left, th * (1 - left), sh]];
    };
    addRows(out, top, 96, ring, w, 0);
    // front panel: -79°..79°; back panel: 101°..259° — the slits are the narrow open sides between them
    addRows(out, panel, 56, ring, w, 1, [-79 / 360, 79 / 360]);
    addRows(out, panel, 56, ring, w, 2, [101 / 360, 259 / 360]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(out.sw, 4));
  geo.setAttribute('aData', new THREE.Float32BufferAttribute(out.data, 4));
  geo.setIndex(out.ix); geo.computeVertexNormals();
  const set = makeToonSet(SKIRT_GLSL, { skinning: true, aData: true, doubleSide: true,
    uniforms: { C_SKIN: v3(pal.skin), C_BLACK: v3(pal.suit), C_WHITE: v3(pal.white), C_VIOLET: v3(pal.accent), uKind: { value: outfit === 'kimono' ? 0 : 1 } } });
  set.uniforms.uOutlineW.value = 0.0009;
  const mesh = new THREE.SkinnedMesh(geo, applyToonSet(geo, set));
  mesh.name = outfit === 'kimono' ? 'kaguya-kimono-skirt' : 'kaguya-qipao-skirt';
  mesh.frustumCulled = false; mesh.bind(rig.skeleton, new THREE.Matrix4());
  return { mesh, set, geometry: geo };
}

// ---------------------------------------------------------------- the kimono's sleeves and obi bow (soft strands)
const SLEEVE_GLSL = /* glsl */`
uniform vec3 C_BLACK, C_WHITE, C_VIOLET;
${WAFUKU_GLSL}
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.12; s.gloss = 40.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0; gSoftSpec = 1.0;
  float t = vData.x, inner = vData.y, ac = abs(vData.w);
  // plain silk like the body, a shade deeper toward the swinging hem; the lining (accent) inside
  vec3 silk = C_BLACK * mix(1.0, 0.88, smoothstep(0.4, 1.0, t));
  float st = p.x * 380.0 + p.z * 120.0; silk *= 1.0 + 0.04 * (0.5 + 0.5 * cos(st)) * (1.0 - smoothstep(0.5, 1.6, fwidth(st)));
  float hem = smoothstep(0.955, 0.975, t);
  vec3 lining = mix(C_VIOLET * 0.62, C_WHITE * 0.7, 0.16);
  silk = mix(silk, lining, hem * 0.8);
  s.base = mix(silk, lining, inner);
  float crepe = vnoise(p.xy * 900.0 + p.z * 300.0); gH = (crepe - 0.5) * 0.00002;
  return s;
}`;
const OBI_GLSL = /* glsl */`
uniform vec3 C_BLACK, C_WHITE, C_VIOLET;
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.42; s.gloss = 66.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  float t = vData.x, ac = abs(vData.w);
  vec3 c = mix(C_VIOLET * 0.5, C_BLACK * 0.6, 0.35);
  float weave = 0.5 + 0.5 * sin(t * 260.0) * sin(ac * 40.0); c *= 0.92 + 0.1 * weave;
  float edge = smoothstep(0.8, 0.88, ac); c = mix(c, C_VIOLET * 0.72, edge * 0.6);
  s.base = c; gCoat = 0.22; gMetal = edge * 0.15;
  return s;
}`;

export function buildWafukuSoft(h) {
  const P = h.pal, out = [h.hair];
  if (h.look.outfit !== 'kimono') return out;
  const u3 = (c) => ({ value: new THREE.Vector3(...c) });
  // sleeves of ordinary length (not furisode): two wide panels hang from under each forearm and swing with her
  const S2 = Math.SQRT1_2, strands = [];
  for (const m of [1, -1]) {
    const side = m > 0 ? 'L' : 'R', farm = h.rig.b('farm' + side);
    for (const [t0, wid] of [[0.29, 0.11], [0.405, 0.105]]) {
      const ax = m * (0.15 + S2 * t0), ay = 1.408 - S2 * t0;
      const rest = [], n = 9, len = 0.37, seg = len / (n - 1);
      for (let j = 0; j < n; j++) rest.push(h._boneLocal('farm' + side, [ax + m * 0.012 * Math.min(1, j / 3), ay - 0.028 - j * seg, -0.012 - 0.004 * j]));
      strands.push({ bone: farm, rest, normal: V3(0, 0, 1), width: wid, thick: 0.006,
        profile: (t) => 1.0 + 0.08 * t, thickProfile: () => 1,
        stiff0: 0.16, stiff1: 0.004, stiffPow: 2.4, damping: 0.93, radius: 0.02, pin: 1, tipExt: 0.0, gravityScale: 1.0 });
    }
  }
  const set = makeToonSet(SLEEVE_GLSL, { aData: true, uniforms: { C_BLACK: u3(P.suit), C_WHITE: u3(P.white), C_VIOLET: u3(P.accent) } });
  set.uniforms.uOutlineW.value = 0.0011; h.sets.push(set);
  h.sleeves = new SoftSystem(strands, [set.main, set.outline, set.shadow], { ring: 8, gravity: -8.5, colliders: h._colliders() });
  h.sleeves.mesh.name = 'kaguya-kimono-sleeves';
  applyToonSet(h.sleeves.geometry, set); h.scene.add(h.sleeves.mesh); out.push(h.sleeves);
  // the knot of the obi at the back: two short ends of a flat knot, not a big bow
  const spine = h.rig.b('spine'), tails = [1, -1].map((m) => {
    const rest = [], n = 6, seg = 0.045;
    for (let j = 0; j < n; j++) rest.push(h._boneLocal('spine', [m * (0.03 + j * 0.012), 1.17 - j * seg * 0.95, -0.118 - Math.min(0.07, j * 0.022)]));
    return { bone: spine, rest, normal: V3(m * 0.2, 0, -1).normalize(), width: 0.05, thick: 0.005,
      profile: (t) => (0.8 + 0.35 * t) * Math.pow(Math.min(1, (1 - t) / 0.12), 0.6), thickProfile: () => 1,
      stiff0: 0.4, stiff1: 0.006, stiffPow: 2.6, damping: 0.94, radius: 0.016, pin: 1, tipExt: 0.02, gravityScale: 0.8 };
  });
  const obi = makeToonSet(OBI_GLSL, { aData: true, uniforms: { C_BLACK: u3(P.suit), C_WHITE: u3(P.white), C_VIOLET: u3(P.accent) } });
  h.sets.push(obi);
  h.obiTails = new SoftSystem(tails, [obi.main, obi.outline, obi.shadow], { ring: 6, gravity: -6.5, colliders: h._colliders() });
  h.obiTails.mesh.name = 'kaguya-obi-knot';
  applyToonSet(h.obiTails.geometry, obi); h.scene.add(h.obiTails.mesh); out.push(h.obiTails);
  return out;
}
