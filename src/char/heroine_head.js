// Heroine head: a lofted anime face with projected eye / mouth atlases, and sculpted hair
// (smooth cap + blade-shaped locks radiating from the whorl, the way anime game models are built).
import { SDF, meshSDF } from '../core/sdf.js';
import { makeToonSet, applyToonSet } from './toon.js';
import { makeFaceAtlas, defaultFacePalette, EYE_COLS, EYE_ROWS, MOUTH_COLS, MOUTH_ROWS, EYE_RECT, MOUTH_RECT, EYE_DESIGN_RECT, IRIS_C, IRIS_HALF, EYE_IRIS } from './face_tex.js';

const DEG = Math.PI / 180;
function geoFromMesh(mesh) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  return geo;
}
function shareGeo(src) { const g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); return g; }

export const HEAD_SCALE = 1.11;
export function headGroup(rig) {
  if (!rig.headGroup) { rig.headGroup = new THREE.Group(); rig.headGroup.scale.setScalar(rig.headScale || HEAD_SCALE); rig.headGroup.position.set(0, -0.004, 0); rig.b('head').add(rig.headGroup); }
  return rig.headGroup;
}

// ---------------------------------------------------------------- face
// The lower face is a loft of superellipse sections, which gives direct control over the three things that
// make an anime face read: the front outline (soft cheek into a small pointed chin), the flat profile, and
// how square the section is (a flat "mask" front with the cheek turning late).
// [y, half width, z front, z back, exponent]
const FACE_KEYS = [
  // (月の箱庭) the lower face is rounder and a little shorter than it was: the cheek comes down full and turns in late, to a small
  // chin that is rounded off, not drawn to a point — the outline is convex all the way (each step in narrows faster than the last).
  [1.5314, 0.0128, 0.0742, 0.0510, 2.0],
  [1.5368, 0.0250, 0.0768, 0.0362, 2.0],
  [1.5450, 0.0364, 0.0790, 0.0170, 2.05],
  [1.5550, 0.0458, 0.0808, -0.0010, 2.18],
  [1.5660, 0.0532, 0.0822, -0.0190, 2.32],
  [1.5790, 0.0604, 0.0840, -0.0375, 2.52],
  [1.5934, 0.0662, 0.0848, -0.0540, 2.72],
  [1.6120, 0.0708, 0.0830, -0.0640, 2.8],
  [1.6400, 0.0714, 0.0790, -0.0720, 2.4],
  [1.6680, 0.0668, 0.0700, -0.0780, 2.0],
];
function makeLoft(keys, NT = 192) {
  const y0 = keys[0][0], y1 = keys[keys.length - 1][0];
  const tab = new Float32Array(NT * 4);
  const herm = (i, t, c) => {
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(keys.length - 1, i + 2)];
    const h = k2[0] - k1[0];
    const m1 = ((k2[c] - k0[c]) / (k2[0] - k0[0])) * h, m2 = ((k3[c] - k1[c]) / (k3[0] - k1[0])) * h;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * k1[c] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * k2[c] + (t3 - t2) * m2;
  };
  for (let n = 0; n < NT; n++) {
    const y = y0 + ((y1 - y0) * n) / (NT - 1);
    let i = 0; while (i < keys.length - 2 && y > keys[i + 1][0]) i++;
    const t = (y - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
    for (let c = 0; c < 4; c++) tab[n * 4 + c] = herm(i, t, c + 1);
  }
  return (x, y, z) => {
    const yc = y < y0 ? y0 : y > y1 ? y1 : y;
    const f = ((yc - y0) / (y1 - y0)) * (NT - 1);
    const i = Math.min(NT - 2, f | 0), t = f - i, o = i * 4;
    const a = Math.max(0.002, tab[o] + (tab[o + 4] - tab[o]) * t);
    const zf = tab[o + 1] + (tab[o + 5] - tab[o + 1]) * t, zb = tab[o + 2] + (tab[o + 6] - tab[o + 2]) * t;
    const e = tab[o + 3] + (tab[o + 7] - tab[o + 3]) * t;
    const zc = (zf + zb) * 0.5, b = Math.max(0.002, (zf - zb) * 0.5);
    const ux = Math.abs(x) / a, uz = Math.abs(z - zc) / b;
    const r = Math.pow(Math.pow(ux, e) + Math.pow(uz, e), 1 / e);
    let d;
    if (r < 1e-4) d = -Math.min(a, b);
    else {
      const g = Math.pow(r, 1 - e) * Math.hypot(Math.pow(ux, e - 1) / a, Math.pow(uz, e - 1) / b);
      d = Math.max((r - 1) / Math.max(g, 1e-6), -Math.min(a, b));
    }
    if (y < y0) { const dy = y0 - y; d = d > 0 ? Math.hypot(d, dy) : dy; }
    else if (y > y1) { const dy = y - y1; d = d > 0 ? Math.hypot(d, dy) : dy; }
    return d;
  };
}
const faceLoft = makeLoft(FACE_KEYS);

export function buildHeadSDF() {
  const s = new SDF();
  s.slack = 0.008;
  // cranium
  s.ellipsoid([0, 1.645, -0.012], [0.083, 0.092, 0.097], { k: 0 });
  // face
  s.fn(faceLoft, [0, 1.59, 0.005], 0.14, { k: 0.014 });
  // eye sockets (very shallow: the painted eyes want a nearly flat bed)
  for (const m of [1, -1]) s.ellipsoid([m * 0.0387, 1.611, 0.0935], [0.031, 0.02, 0.016], { op: 1, k: 0.012 });
  // nose: small, but a nose — a narrow bridge that leaves the brow between the eyes and runs out to a tip that stands clear of
  // the face and turns up a little; under the tip it comes straight back to the lip. (From the front it is all but a point; it is
  // from the side and at three-quarters that a face needs it.)
  s.rcone([0, 1.6105, 0.0768], [0, 1.5925, 0.0922], 0.0028, 0.0040, { k: 0.011 });      // (the bridge comes out of the face gradually: no ridge to draw a line down its length)
  s.sphere([0, 1.5905, 0.0944], 0.0039, { k: 0.004 });
  s.ellipsoid([0, 1.5858, 0.0885], [0.0058, 0.0030, 0.0042], { k: 0.006 });                // under the tip: its base, a little wider than the tip
  // lips (a hint of volume)
  s.ellipsoid([0, 1.5655, 0.0806], [0.016, 0.0075, 0.0038], { k: 0.014 });
  return s;
}

// Front silhouette of the hair (fringe, side locks), used to cast its shadow on the face. x0, y0, w, h in bind metres.
const BANG_RECT = [-0.1, 1.52, 0.2, 0.2];
const bangTexs = {};
function bangShadowTex(style = 'hime', lite = false) {
  if (bangTexs[style]) return bangTexs[style];
  let bangTex;
  const g = hairData(style, lite).geo, P = g.attributes.position.array, I = g.index.array;
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, S, S);
  const X = (x) => ((x - BANG_RECT[0]) / BANG_RECT[2]) * S, Y = (y) => (1 - (y - BANG_RECT[1]) / BANG_RECT[3]) * S;
  ctx.beginPath();
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i] * 3, b = I[i + 1] * 3, d = I[i + 2] * 3;
    if (P[a + 2] < 0.032 || P[b + 2] < 0.032 || P[d + 2] < 0.032) continue;   // only what hangs in front of the face (not the back wall of the face window)
    const x0 = X(P[a]), y0 = Y(P[a + 1]), x1 = X(P[b]), y1 = Y(P[b + 1]), x2 = X(P[d]), y2 = Y(P[d + 1]);
    const ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(ar) < 1e-4) continue;
    // one winding for every triangle, so the union fills solid
    ctx.moveTo(x0, y0); if (ar > 0) { ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); } else { ctx.lineTo(x2, y2); ctx.lineTo(x1, y1); } ctx.closePath();
  }
  ctx.fillStyle = '#fff'; ctx.fill();
  bangTex = new THREE.CanvasTexture(c);
  bangTex.generateMipmaps = true; bangTex.minFilter = THREE.LinearMipmapLinearFilter; bangTex.magFilter = THREE.LinearFilter; bangTex.needsUpdate = true;
  bangTex.canvas_ = c;
  bangTexs[style] = bangTex;
  return bangTex;
}

// Continuous facial controls shared by the face and the faint brow-through-hair pass.
// The iris keeps its physical position while the lids close around it.
const FACE_CONTROL_GLSL = /* glsl */`
uniform float uFaceManual;
uniform vec4 uFaceControl; // eye opening, brow lift, brow slant, mouth opening
// The size of the eyes on the face: each eye (with its lashes, its brow and its iris) is scaled about its own centre,
// across and up; 1 = as drawn. The band's position on the face is unchanged, so the eyes stay where they are.
uniform vec2 uEyeSize;
vec2 eyeSizeUV(vec2 e){
  if (uEyeSize.x == 1.0 && uEyeSize.y == 1.0) return e;      // (as drawn: exactly the mapping it always was)
  vec2 s = uEyeSize.x > 0.0 ? uEyeSize : vec2(1.0);
  vec2 c = vec2(e.x < 0.5 ? 0.2679 : 0.7321, 0.4482);
  return c + (e - c) / s;
}
vec3 controlEyeUV(vec2 uv){
  if (uFaceManual < 0.5) return vec3(uv, 1.0);
  float x = ${EYE_DESIGN_RECT[0].toFixed(4)} + uv.x * ${EYE_DESIGN_RECT[2].toFixed(4)};
  float y = ${EYE_DESIGN_RECT[1].toFixed(4)} + uv.y * ${EYE_DESIGN_RECT[3].toFixed(4)};
  float valid = 1.0;
  if (y > 1.631){
    float localX = clamp((abs(x) - 0.0365) / 0.023, -1.0, 1.0);
    y -= uFaceControl.y * 0.0042 + localX * uFaceControl.z * 0.0046;
    valid = smoothstep(1.629, 1.632, y);
  } else if (uFaceControl.x > 0.035){
    y = 1.6117 + (y - 1.6117) / max(0.12, uFaceControl.x);
    valid = step(1.588, y) * (1.0 - smoothstep(1.629, 1.631, y));
  }
  uv.y = (y - ${EYE_DESIGN_RECT[1].toFixed(4)}) / ${EYE_DESIGN_RECT[3].toFixed(4)};
  return vec3(uv, valid);
}
`;

const HEAD_SURF = FACE_CONTROL_GLSL + /* glsl */`
uniform sampler2D uEyeTex, uEyeMask, uIrisTex, uMouthTex, uBangTex;
uniform vec2 uEyeTile, uMouthTile;
uniform vec4 uIrisP;   // iris drop and scale, for the x<0 eye then the x>0 eye
uniform vec2 uGaze;    // where the eyes are turned (metres across the face, +x = her left)
uniform float uBlush;  // extra colour in the cheeks (0..1), on top of what the expression paints
uniform vec4 uHeadIQ;  // world -> head rotation
vec3 qrot(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
uniform float uFaceGlow;
uniform vec3 uFaceL; // light direction in head space
uniform vec3 C_SKIN;
Surf surface(vec3 p, vec3 N){
  Surf s; s.base = C_SKIN; s.skin = 1.0; s.spec = 0.0; s.gloss = 30.0; s.emis = vec3(0.0); s.rim = 0.5; s.shadow = 0.0;
  // authored face shadow, like a painted threshold map: the terminator sweeps sideways with the light's yaw only.
  // The face takes its light a little more from the front than the world gives it (a face split down the middle is for drama).
  vec3 Lh = normalize(uFaceL);
  vec2 l2 = normalize(mix(Lh.xz, vec2(0.0, 1.0), 0.3) + vec2(1e-4, 0.0));
  float xs = p.x * (l2.x < 0.0 ? -1.0 : 1.0);     // > 0 on the side the light comes from
  float alpha = atan(xs, p.z + 0.012);            // where this point sits round the face
  float phi = atan(abs(l2.x), l2.y);              // how far round the light is (0 = straight ahead)
  float A = 1.43 + alpha;                         // the light yaw at which this point falls into shade
  // the far cheek keeps a patch of light under the eye a little longer
  float farSide = smoothstep(0.0, 0.006, -xs);
  vec2 c1 = vec2((-xs - 0.036) / 0.017, (p.y - 1.586) / 0.016);
  A += farSide * 0.30 * exp(-dot(c1, c1));
  float lit = smoothstep(-0.045, 0.045, A - phi + 0.02 * sin(p.y * 90.0));
  // the side/back of the head and the jaw underside use normal lighting
  float faceMask = smoothstep(0.0, 0.03, p.z) * smoothstep(1.53, 1.543, p.y);
  float nl = smoothstep(0.0, 0.075, dot(N, uLightDir));
  gLit = mix(nl, lit, faceMask);
  gSelf = 1.0 - faceMask;      // (the face's own shadows are the drawn ones; the neck, the ears and the back of the head take hers)
  // shadow cast by the fringe and the side locks: the hair's own outline, slid along the light
  vec2 so = Lh.xy / max(Lh.z, 0.4) * 0.0085;
  so = vec2(clamp(so.x, -0.012, 0.012), clamp(so.y, 0.004, 0.015));
  float hs = texture2D(uBangTex, (p.xy + so - vec2(${BANG_RECT[0].toFixed(3)}, ${BANG_RECT[1].toFixed(3)})) / vec2(${BANG_RECT[2].toFixed(3)}, ${BANG_RECT[3].toFixed(3)}), 2.2).r;      // (a blurred level of it: a fringe casts a soft edge at this distance)
  gLit *= 1.0 - hs * smoothstep(0.02, 0.035, p.z) * smoothstep(0.0, 0.25, Lh.z);
  return s;
}
vec3 surfacePost(vec3 col, vec3 p, vec3 N, vec3 V){
  float front = smoothstep(0.015, 0.04, p.z);
  vec2 e = vec2((p.x - (${EYE_RECT[0].toFixed(4)})) / ${EYE_RECT[2].toFixed(4)}, (p.y - ${EYE_RECT[1].toFixed(4)}) / ${EYE_RECT[3].toFixed(4)});
  e = eyeSizeUV(e);
  float em = front * step(0.0, e.x) * step(e.x, 1.0) * step(0.0, e.y) * step(e.y, 1.0);
  vec2 eDisplay = e;
  vec3 controlledEye = controlEyeUV(e);
  e = clamp(controlledEye.xy, 0.002, 0.998);
  vec2 tuv = vec2((uEyeTile.x + e.x) / ${EYE_COLS}.0, 1.0 - (uEyeTile.y + 1.0 - e.y) / ${EYE_ROWS}.0);
  vec4 te = texture2D(uEyeTex, tuv) * controlledEye.z;
  vec3 mk = texture2D(uEyeMask, tuv).rgb * controlledEye.z;
  // the iris is a layer of its own, a few millimetres behind the lids: it turns with her gaze and shifts a little
  // with the viewing angle, which is what makes the eyes sit in the head instead of on it
  vec2 q = vec2(${EYE_DESIGN_RECT[0].toFixed(4)} + eDisplay.x * ${EYE_DESIGN_RECT[2].toFixed(4)}, ${EYE_DESIGN_RECT[1].toFixed(4)} + eDisplay.y * ${EYE_DESIGN_RECT[3].toFixed(4)});
  float sg = q.x < 0.0 ? -1.0 : 1.0;
  vec2 ip = sg < 0.0 ? uIrisP.xy : uIrisP.zw;
  vec3 vh = qrot(uHeadIQ, V);
  vec2 par = vec2(dot(vh, vec3(0.957, 0.0, -sg * 0.29)), vh.y) / max(dot(vh, vec3(sg * 0.29, 0.0, 0.957)), 0.45) * 0.003;
  vec2 goff = clamp(uGaze + par, vec2(-0.0068, -0.0034), vec2(0.0068, 0.0034));
  vec2 ic = vec2(sg * ${IRIS_C[0].toFixed(5)}, ${IRIS_C[1].toFixed(5)} - ip.x) + goff;
  vec2 iuv = (q - ic) / (${(2 * IRIS_HALF).toFixed(5)} * ip.y) + 0.5;
  vec4 ir = texture2D(uIrisTex, vec2((clamp(iuv.x, 0.0, 1.0) + step(0.0, sg)) * 0.5, iuv.y)) * step(0.0, iuv.x) * step(iuv.x, 1.0) * step(0.0, iuv.y) * step(iuv.y, 1.0);
  float hl = smoothstep(0.9, 0.99, min(ir.r, min(ir.g, ir.b)));
  // the lid's shadow on the iris: a soft penumbra and, inside it, the hard-edged shade of a cel across its top third
  float lidSh = 0.34 * smoothstep(0.0, 0.55, mk.g) + 0.42 * smoothstep(0.5, 0.6, mk.g);
  ir.rgb = mix(ir.rgb, ir.rgb * 0.3 + vec3(0.012, 0.008, 0.03) * ir.a, lidSh * (1.0 - hl));      // the shade keeps the eye's own hue: its deep tone
  te.rgb = te.rgb * (1.0 - ir.a * mk.r) + ir.rgb * mk.r;
  vec2 m = vec2((p.x - (${MOUTH_RECT[0].toFixed(4)})) / ${MOUTH_RECT[2].toFixed(4)}, (p.y - ${MOUTH_RECT[1].toFixed(4)}) / ${MOUTH_RECT[3].toFixed(4)});
  float mm = front * step(0.0, m.x) * step(m.x, 1.0) * step(0.0, m.y) * step(m.y, 1.0);
  // Keep the nose still while the lip aperture is continuously opened.
  if (uFaceManual > 0.5 && uFaceControl.w > 0.025 && p.y < 1.577){
    float opening = max(0.08, uFaceControl.w);
    m.y = 0.45833 + (m.y - 0.45833) / opening;
    m.x = 0.5 + (m.x - 0.5) / (0.58 + 0.42 * opening);
    mm *= 1.0 - smoothstep(0.60, 0.66, m.y);
  }
  m = clamp(m, 0.004, 0.996);
  vec4 tm = texture2D(uMouthTex, vec2((uMouthTile.x + m.x) / ${MOUTH_COLS}.0, 1.0 - (uMouthTile.y + 1.0 - m.y) / ${MOUTH_ROWS}.0));
  vec2 bc = vec2((abs(p.x) - 0.046) / 0.022, (p.y - 1.588) / 0.0105);
  col *= mix(vec3(1.0), vec3(1.0, 0.74, 0.78), uBlush * exp(-dot(bc, bc)) * front);
  // when she colours, three short strokes are drawn across each cheek
  vec2 hc = vec2(abs(p.x) - 0.0465, p.y - 1.5885);
  float hAc = dot(hc, vec2(0.906, -0.423)), hAl = dot(hc, vec2(0.423, 0.906));
  float hK = clamp(floor(hAc / 0.0056 + 0.5), -1.0, 1.0);
  float hatch = (1.0 - smoothstep(0.00035, 0.00085, abs(hAc - hK * 0.0056))) * (1.0 - smoothstep(0.0034, 0.0050, abs(hAl + hK * 0.0008)));
  col = mix(col, col * vec3(0.96, 0.56, 0.6), hatch * smoothstep(0.35, 0.75, uBlush) * front * 0.7);
  // the face turns away at its edges: a soft warm falloff there gives the cheeks their roundness
  float turn = 1.0 - max(dot(N, V), 0.0);
  col *= mix(vec3(1.0), vec3(0.985, 0.90, 0.905), smoothstep(0.25, 0.95, turn) * front * 0.8);
  float shade = mix(0.86, 1.0, gLit);
  col = col * (1.0 - te.a * em) + te.rgb * em * shade;
  col = col * (1.0 - tm.a * mm) + tm.rgb * mm * shade;
  // eyes keep a little light of their own so they stay vivid at night
  col += te.rgb * em * uFaceGlow * smoothstep(0.6, 1.0, te.a) * smoothstep(0.22, 0.34, e.y) * (1.0 - smoothstep(0.62, 0.7, e.y));
  return col;
}
`;

const headCache = new Map();
function headGeometry(h = 0.003) {
  if (headCache.has(h)) return headCache.get(h);
  const sdf = buildHeadSDF();
  const mesh = meshSDF(sdf, [-0.108, 1.5, -0.13], [0.108, 1.752, 0.118], h);
  // shading normals: blend towards a sphere so the face shades like clean anime cel art
  const n = mesh.normals, p = mesh.positions;
  for (let i = 0; i < mesh.count; i++) {
    let sx = p[i * 3], sy = p[i * 3 + 1] - 1.615, sz = p[i * 3 + 2] + 0.01;
    const l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l;
    const k = 0.78;
    let nx = n[i * 3] * (1 - k) + sx * k, ny = n[i * 3 + 1] * (1 - k) + sy * k, nz = n[i * 3 + 2] * (1 - k) + sz * k;
    const l2 = Math.hypot(nx, ny, nz) || 1;
    n[i * 3] = nx / l2; n[i * 3 + 1] = ny / l2; n[i * 3 + 2] = nz / l2;
  }
  console.log(`[heroine head] verts=${mesh.count}`);
  const hg = geoFromMesh(mesh);
  headCache.set(h, hg);
  return hg;
}

const RIVAL_FACE = {
  naval: { eyeTilt: -0.48, eyeHeight: 1.02, highlightScale: 0.86, brow: 'rgba(107,111,129,0.9)', lash: '#343347', lashTip: '#696477', blush: 'rgba(222,147,158,0.22)' },
  obsidian: { eyeTilt: 0.72, eyeHeight: 0.83, highlightScale: 0.58, brow: 'rgba(145,129,97,0.92)', lash: '#28252b', lashTip: '#554b4b', blush: 'rgba(219,158,154,0.12)' },
  crimson: { eyeTilt: 0.52, eyeHeight: 0.94, highlightScale: 0.8, brow: 'rgba(120,40,43,0.94)', lash: '#341b29', lashTip: '#7b3746', blush: 'rgba(229,130,143,0.2)' },
};
export const rivalPortrait = value => Object.prototype.hasOwnProperty.call(RIVAL_FACE, value) ? value : null;

export function buildHeroineHead(rig, pal, res = 1024, style = 'hime', lite = false, maxEdge = 2048) {
  const geo = shareGeo(headGeometry(lite ? 0.0042 : 0.003));
  const atlas = makeFaceAtlas(Object.assign(defaultFacePalette(), pal.face || {}, RIVAL_FACE[rivalPortrait(style)] || {}), res, maxEdge);
  const set = makeToonSet(HEAD_SURF, {
    post: true,
    uniforms: {
      uEyeTex: { value: atlas.eyes }, uMouthTex: { value: atlas.mouth }, uEyeTile: { value: new THREE.Vector2(0, 0) }, uMouthTile: { value: new THREE.Vector2(0, 0) },
      uBangTex: { value: bangShadowTex(style, lite) }, uEyeMask: { value: atlas.mask }, uIrisTex: { value: atlas.iris }, uIrisP: { value: new THREE.Vector4(0, 1, 0, 1) }, uGaze: { value: new THREE.Vector2(0, 0) }, uBlush: { value: 0 }, uHeadIQ: { value: new THREE.Vector4(0, 0, 0, 1) },
      uFaceManual: { value: 0 }, uFaceControl: { value: new THREE.Vector4(1, 0, 0, 0) }, uEyeSize: { value: new THREE.Vector2(1, 1) },
      uFaceGlow: { value: 0.085 }, uFaceL: { value: new THREE.Vector3(0.3, 0.6, 0.7) }, C_SKIN: { value: new THREE.Vector3(...pal.skin) },
    },
  });
  set.uniforms.uOutlineW.value = 0.0009;
  const mats = applyToonSet(geo, set);
  const m = new THREE.Mesh(geo, mats);
  m.frustumCulled = false;
  const hb = rig.baseBind[rig.index.head];
  m.position.set(-hb.x, -hb.y, -hb.z);
  headGroup(rig).add(m);
  return {
    mesh: m, set, atlas,
    setFace(eye, mouth) { set.uniforms.uEyeTile.value.set(eye % EYE_COLS, Math.floor(eye / EYE_COLS)); set.uniforms.uMouthTile.value.set(mouth % MOUTH_COLS, Math.floor(mouth / MOUTH_COLS)); const ip = EYE_IRIS[eye]; set.uniforms.uIrisP.value.set(ip[0], ip[1], ip[2], ip[3]); },
  };
}

// ---------------------------------------------------------------- hair
function tri(x) { return Math.abs(((x % 1) + 1) % 1 - 0.5) * 2; }
const HAIR_C = [0, 1.652, -0.018];
const CUFF_Y = 1.5745;
// Hairstyles. hime: blunt side locks with gold cuffs; nape: how far the back mass comes down (tied-up styles keep it short);
// bangs: which fringe; back: what the long strands in heroine.js do ('long' curtain, 'bob', two 'twin' tails, one 'pony' tail).
// (a10) ツバキ's fringe: cut level at the brow (ぱっつん) — kiri's row of rounded bundles. 'crimson' gives back the long
// tapered locks, parted round the middle, that she had until a9; nothing else needs changing.
const TSUBAKI_BANGS = 'kiri';
export const HAIR_STYLES = {
  hime: { hime: 1, nape: 1, bangs: 'straight', back: 'long' },
  // (月の箱庭) her two heads of hair. silk: parted, the fringe falling to a point between the eyes and swept out over each eye,
  // long and loose. kiri: the fringe cut level at the brow in rounded bundles, the side hair heavy, long and straight.
  // (silk: the palette and the long hair that begins on the skull; blunt: ends cut and rounded, not grown to a point)
  silk: { hime: 0, nape: 0.7, bangs: 'silk', back: 'long', sideLong: 1, silk: true },
  kiri: { hime: 0, nape: 0.7, bangs: 'kiri', back: 'long', sideLong: 1, silk: true, blunt: true },
  twin: { hime: 0, nape: 0.5, bangs: 'parted', back: 'twin', sideLong: 1 },
  pony: { hime: 0, nape: 0.45, bangs: 'swept', back: 'pony', sideLong: 1 },
  bob: { hime: 1, nape: 1, bangs: 'straight', back: 'bob' },
  // NPC portraits have their own cap/fringe geometry; the player's five styles
  // remain unchanged. Their tied/long back hair is built by rival_hair.js.
  naval: { hime: 0, nape: 0.66, bangs: 'naval', back: 'rival', sideLong: 1 },
  obsidian: { hime: 0, nape: 0.32, bangs: 'obsidian', back: 'rival', sideLong: 0 },
  crimson: { hime: 0, nape: 1, bangs: TSUBAKI_BANGS, back: 'rival', sideLong: 1, fringeUp: 0.003 },
};
export const hairStyle = (name) => HAIR_STYLES[name] || HAIR_STYLES.hime;
// The fringes that end in points, and which way each is combed (-1 to her right … 1 to her left; 0: parted, away from the
// middle). They get a second, shorter row of locks behind the blades — see hairData — so that no level edge shows between
// the points. (silk / kiri are laid lock by lock and show none; the blunt fringe of hime / bob is a cut line by design.)
const UNDER_FRINGE = { parted: 0, swept: 0.8, crimson: 0, naval: 0.5, obsidian: 0.9 };
const UNDER_JIT = [0.2, 0.9, 0.35, 0.75, 0.1, 0.6, 0.95, 0.3, 0.8, 0.15, 0.55];
function capPrims(s, st = HAIR_STYLES.hime) {
  s.ellipsoid(HAIR_C, [0.0935, 0.099, 0.11], { k: 0 });
  s.ellipsoid([0, 1.668, 0.028], [0.0875, 0.066, 0.069], { k: 0.03 });
  s.ellipsoid([0, 1.59 + 0.022 * (1 - st.nape), -0.056], [0.084, 0.046 + 0.032 * st.nape, 0.064], { k: 0.04 });
}
// A place on the bare cap (before the face window is cut), found along a ray into the middle of the hair: az from the front
// toward her left, el up from level, lift out from the surface (negative: under it). For hair that lies on the head.
const capBases = {};
export function hairCapPoint(style, azDeg, elDeg, lift = 0) {
  const st = hairStyle(style), key = String(st.nape);
  const base = capBases[key] || (capBases[key] = (() => { const b = new SDF(); capPrims(b, st); return b; })());
  const az = azDeg * DEG, el = elDeg * DEG, d = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const o = [HAIR_C[0] + d[0] * 0.25, HAIR_C[1] + d[1] * 0.25, HAIR_C[2] + d[2] * 0.25];
  let r = 0;
  for (let i = 0; i < 120; i++) { const v = base.eval(o[0] - d[0] * r, o[1] - d[1] * r, o[2] - d[2] * r) - lift; if (v < 1e-4) break; r += Math.max(v * 0.8, 2e-4); }
  return [o[0] - d[0] * r, o[1] - d[1] * r, o[2] - d[2] * r];
}
export function buildHairCapSDF(st = HAIR_STYLES.hime) {
  const s = new SDF();
  s.slack = 0.008;
  capPrims(s, st);
  // hime side locks
  if (st.hime) for (const m of [1, -1]) s.ellipsoid([m * 0.0805, 1.6, 0.034], [0.0125, 0.07, 0.022], { k: 0.014, rot: [0.0, 0, -m * 0.04] });
  s.post = (x, y, z, d) => {
    if (d > 0.03) return d;
    const ax = Math.abs(x);
    // cuff on each side lock
    if (st.hime && ax > 0.064 && z > 0.008) { const c = Math.abs(y - CUFF_Y); if (c < 0.0072) d -= 0.0013 * Math.min(1, (0.0072 - c) / 0.0012); }
    // face window: a smooth arch (the sculpted bangs hang in front of it). Under a fringe of POINTS the arch showed between
    // them: one ruled line across the brow, behind the zigzag. There the cap ends higher, out of sight behind a second row
    // of short locks (UNDER_FRINGE, in hairData), and what shows between the points is more points.
    const top = (st.silk || st.bangs === 'kiri' ? 1.664 : UNDER_FRINGE[st.bangs] !== undefined ? 1.682 : 1.654) - 0.016 * Math.pow(ax / 0.0705, 2);
    const w = Math.max(ax - 0.0705, y - top, 0.024 - z);
    d = Math.max(d, -w);
    // blunt cut at the bottom of the side locks, slight zigzag
    if (st.hime && z > 0.006 && ax > 0.06) d = Math.max(d, (1.546 + 0.004 * tri(z * 70)) - y);
    return d;
  };
  return s;
}

function catmull(P, u) {
  const n = P.length - 1;
  const f = Math.min(n - 1e-6, Math.max(0, u * n));
  const i = Math.floor(f), t = f - i;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n, i + 2)];
  const out = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    out[c] = 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t * t * t);
  }
  return out;
}
// blade profile: quick swell out of the root, long convex taper into a sharp tip
const LOCK_PROF = (t) => Math.min(1, 0.45 + t * 5.0) * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.25) / 0.75), 1.6)), 0.85);

// a lock that is cut, not grown out: full width nearly to the end, then a short rounding-in (the notch between two such locks)
const BLUNT_PROF = (t) => Math.min(1, 0.45 + t * 5.0) * (t < 0.88 ? 1 : 1 - 0.34 * Math.pow((t - 0.88) / 0.12, 2.0));

// a lock as it is drawn: its width kept most of the way, then closed in a curve. (t0: where the closing begins; p, q: how — q
// under 1 rounds the end, 1 makes a point of it)
const leaf = (t0, p, q) => (t) => Math.min(1, 0.45 + t * 5.0) * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (t - t0) / (1 - t0)), p)), q);
const SOFT_PROF = leaf(0.62, 2.2, 0.5);      // ends in a soft point, rounded at the very end
const ROUND_PROF = leaf(0.922, 2.0, 0.46);   // cut, and its corners rounded

// Builds tapered, slightly flattened locks along splines. Returns raw arrays + the bang tips (for the forehead shadow).
function buildLocks(specs, base, headSdf) {
  const pos = [], data = [], idx = [], inner = [];
  const tufts = [];
  const g = [0, 0, 0];
  const grad = (sdf, x, y, z) => {
    const e = 0.0015;
    g[0] = sdf.eval(x + e, y, z) - sdf.eval(x - e, y, z); g[1] = sdf.eval(x, y + e, z) - sdf.eval(x, y - e, z); g[2] = sdf.eval(x, y, z + e) - sdf.eval(x, y, z - e);
    const l = Math.hypot(g[0], g[1], g[2]) || 1; g[0] /= l; g[1] /= l; g[2] /= l;
    return g;
  };
  const FINE = 48, RING = 10;
  for (const sp of specs) {
    const seg = sp.seg || 14;
    // resample the spline at equal arc length
    const fine = []; for (let i = 0; i <= FINE; i++) fine.push(catmull(sp.p, i / FINE));
    const cum = [0]; for (let i = 1; i <= FINE; i++) cum.push(cum[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1], fine[i][2] - fine[i - 1][2]));
    const pts = [], ts = [];
    for (let i = 0; i <= seg; i++) {
      // (dense: the rings crowd toward the end, where a rounded end needs them)
      const u = i / seg, tt = sp.dense ? 1 - Math.pow(1 - u, sp.dense) : u; ts.push(tt);
      const L = cum[FINE] * tt; let j = 1; while (j < FINE && cum[j] < L) j++;
      const f = (L - cum[j - 1]) / Math.max(1e-9, cum[j] - cum[j - 1]);
      pts.push([0, 1, 2].map((c) => fine[j - 1][c] + (fine[j][c] - fine[j - 1][c]) * f));
    }
    // keep the lock riding just above the cap (root buried) and clear of the face
    if (!sp.free) for (let i = 0; i <= seg; i++) {
      const t = ts[i], q = pts[i];
      const need = -0.005 + 0.0075 * Math.min(1, t / 0.22);
      for (let it = 0; it < 3; it++) {
        const d = base.eval(q[0], q[1], q[2]);
        if (d < need) { grad(base, q[0], q[1], q[2]); for (let c = 0; c < 3; c++) q[c] += g[c] * (need - d); }
        const dh = headSdf.eval(q[0], q[1], q[2]);
        if (dh < 0.0045) { grad(headSdf, q[0], q[1], q[2]); for (let c = 0; c < 3; c++) q[c] += g[c] * (0.0045 - dh); }
      }
    }
    const v0 = pos.length / 3;
    const prof = sp.prof || LOCK_PROF;
    for (let i = 0; i <= seg; i++) {
      const t = ts[i], q0 = pts[i];
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(seg, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
      let l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      let nx, ny, nz;
      if (sp.n) { nx = sp.n[0]; ny = sp.n[1]; nz = sp.n[2]; } else { grad(base, q0[0], q0[1], q0[2]); nx = g[0]; ny = g[1]; nz = g[2]; }
      const dn = nx * tx + ny * ty + nz * tz; nx -= tx * dn; ny -= ty * dn; nz -= tz * dn;
      l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
      const pr = prof(t);
      const w = Math.max(0.00025, sp.w * pr), th = Math.max(0.00025, (sp.th || 0.006) * Math.pow(pr, 0.6));
      // hook: as the lock closes its middle moves over to one side, so that edge runs on straight and the other turns in to it
      let q = q0;
      if (sp.hook) { const hd = bx * sp.hook[0] + by * sp.hook[1] + bz * sp.hook[2], k = (hd >= 0 ? 1 : -1) * Math.hypot(sp.hook[0], sp.hook[1], sp.hook[2]) * Math.max(0, sp.w * Math.min(1, 0.45 + t * 5.0) - w); q = [q0[0] + bx * k, q0[1] + by * k, q0[2] + bz * k]; }
      for (let j = 0; j < RING; j++) {
        const an = (j / RING) * Math.PI * 2, c = Math.cos(an), s = Math.sin(an);
        const o = s > 0 ? s * th : s * th * 0.4;
        pos.push(q[0] + bx * w * c + nx * o, q[1] + by * w * c + ny * o, q[2] + bz * w * c + nz * o);
        data.push(t, sp.tint !== undefined ? sp.tint : 0.5, Math.min(1, 0.3 + (1 - t) * 5), c);
        inner.push(s < -0.3 ? 1 : 0);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < RING; j++) {
      const a = v0 + i * RING + j, b = v0 + i * RING + ((j + 1) % RING), c = a + RING, d = b + RING;
      idx.push(a, c, b, b, c, d);
    }
    const rc = pos.length / 3;
    pos.push(pts[0][0], pts[0][1], pts[0][2]); data.push(0, 0, 1, 0); inner.push(0);
    for (let j = 0; j < RING; j++) idx.push(rc, v0 + j, v0 + ((j + 1) % RING));
    // a lock that ends cut (not in a point) is closed across the cut
    if (prof(1) * sp.w > 0.0008) {
      const tc = pos.length / 3, r0 = v0 + seg * RING;
      pos.push(pts[seg][0], pts[seg][1], pts[seg][2]); data.push(1, sp.tint !== undefined ? sp.tint : 0.5, 0.3, 0); inner.push(0);
      for (let j = 0; j < RING; j++) idx.push(tc, r0 + ((j + 1) % RING), r0 + j);
    }
    if (sp.shadow) tufts.push({ tip: pts[seg], mid: pts[Math.round(seg * 0.5)], w: sp.w * 0.86 });
  }
  // normals: true ones for the outline hull, softened ones for shading
  const tmp = new THREE.BufferGeometry();
  tmp.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tmp.setIndex(idx);
  tmp.computeVertexNormals();
  const nrm = tmp.attributes.normal.array;
  const sn = new Float32Array(nrm.length);
  for (let i = 0; i < pos.length / 3; i++) {
    let sx = pos[i * 3], sy = pos[i * 3 + 1] - 1.64, sz = pos[i * 3 + 2] + 0.015;
    const l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l;
    const k = inner[i] ? 0 : 0.5;
    const x = nrm[i * 3] * (1 - k) + sx * k, y = nrm[i * 3 + 1] * (1 - k) + sy * k, z = nrm[i * 3 + 2] * (1 - k) + sz * k;
    const l2 = Math.hypot(x, y, z) || 1;
    sn[i * 3] = x / l2; sn[i * 3 + 1] = y / l2; sn[i * 3 + 2] = z / l2;
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), sn, data: new Float32Array(data), idx: new Uint32Array(idx), tufts };
}
function lockGeo(parts) {
  let nv = 0, ni = 0;
  for (const p of parts) { nv += p.pos.length / 3; ni += p.idx.length; }
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), sn = new Float32Array(nv * 3), data = new Float32Array(nv * 4), idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const p of parts) {
    pos.set(p.pos, vo * 3); nrm.set(p.nrm, vo * 3); sn.set(p.sn, vo * 3); data.set(p.data, vo * 4);
    for (let i = 0; i < p.idx.length; i++) idx[io + i] = p.idx[i] + vo;
    vo += p.pos.length / 3; io += p.idx.length;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('aSN', new THREE.BufferAttribute(sn, 3));
  geo.setAttribute('aData', new THREE.BufferAttribute(data, 4));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

const hairCache = {};
function hairData(style = 'hime', lite = false) {
  const key = lite ? style + '~lite' : style;
  if (hairCache[key]) return hairCache[key];
  const st = hairStyle(style);
  const base = new SDF(); capPrims(base, st);
  const headSdf = buildHeadSDF();
  const ev = (x, y, z) => base.eval(x, y, z);
  // authoring helpers: points on the cap surface (+lift), found by marching a ray
  const march = (o, d, lift) => { let r = 0; for (let i = 0; i < 90; i++) { const v = ev(o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r) - lift; if (v < 1e-4) break; r += Math.max(v * 0.8, 2e-4); } return [o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r]; };
  const F = (x, y, lift = 0) => march([x, y, 0.2], [0, 0, -1], lift);          // from the front
  const T = (x, z, lift = 0) => march([x, 1.85, z], [0, -1, 0], lift);          // from above
  const D = (azDeg, elDeg, lift = 0) => {                                      // along a ray into the hair centre
    const az = azDeg * DEG, el = elDeg * DEG;
    const d = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
    return march([HAIR_C[0] + d[0] * 0.25, HAIR_C[1] + d[1] * 0.25, HAIR_C[2] + d[2] * 0.25], [-d[0], -d[1], -d[2]], lift);
  };
  const specs = [];
  // --- bangs: five blades and two wisps fanning from the top front; the centre one dips between the eyes
  const bang = (x1, x2, xt, yt, w, bow = 0, o = {}) => specs.push({
    p: [T(x1 * 0.45, 0.03, -0.005), F(x1, 1.722, 0.001), F(x2, 1.682, 0.0025), F((x2 + xt) / 2 + bow, (1.682 + yt) / 2, 0.003), F(xt, yt, 0.0025)],
    w, th: o.th || 0.0065, tint: 0.55, shadow: true, seg: 16, prof: o.prof,
  });
  if (st.bangs === 'naval') {
    // A soft, uneven part with curved tips rather than a straight fringe.
    bang(-0.045, -0.052, -0.058, 1.634, 0.012, -0.004, { th: 0.0048 });
    bang(-0.027, -0.027, -0.030, 1.636, 0.014, 0.006, { th: 0.005 });
    bang(-0.008, -0.002, 0.013, 1.631, 0.014, 0.009, { th: 0.005 });
    bang(0.016, 0.031, 0.043, 1.634, 0.013, 0.006, { th: 0.0048 });
    bang(0.038, 0.052, 0.061, 1.638, 0.010, 0.003, { th: 0.0045 });
    bang(-0.018, -0.013, -0.005, 1.644, 0.004, 0.003, { th: 0.0028 });
  } else if (st.bangs === 'obsidian') {
    // The diagonal sweep leaves a readable patch of forehead on her right.
    bang(-0.054, -0.046, -0.032, 1.655, 0.012, 0.007, { th: 0.005 });
    bang(-0.035, -0.019, 0.005, 1.649, 0.015, 0.010, { th: 0.005 });
    bang(-0.014, 0.010, 0.038, 1.634, 0.016, 0.012, { th: 0.0055 });
    bang(0.013, 0.037, 0.060, 1.624, 0.012, 0.010, { th: 0.005 });
    bang(0.038, 0.054, 0.070, 1.627, 0.009, 0.006, { th: 0.004 });
    bang(-0.029, -0.011, 0.019, 1.651, 0.004, 0.006, { th: 0.0025 });
  } else if (st.bangs === 'crimson') {
    // Broad, long tapered locks open around the centre and frame sharp eyes.
    bang(-0.045, -0.054, -0.063, 1.617, 0.014, -0.007);
    bang(-0.028, -0.036, -0.043, 1.633, 0.015, -0.006);
    bang(-0.009, -0.017, -0.026, 1.643, 0.012, -0.005);
    bang(0.008, 0.019, 0.030, 1.640, 0.013, 0.006);
    bang(0.027, 0.040, 0.051, 1.628, 0.015, 0.006);
    bang(0.045, 0.057, 0.066, 1.613, 0.012, 0.005);
    bang(0.001, 0.006, 0.012, 1.650, 0.0045, 0.002, { th: 0.003 });
  } else if (st.bangs === 'silk' || st.bangs === 'kiri') {
    // (月の箱庭) Two fringes, laid lock by lock. Neither is a row of points, and neither shows a cut line: a lock keeps its
    // width most of its way and then closes in a short curve — one edge running on nearly straight, the other turning in to
    // meet it, which is how the end of a lock is drawn.
    const Hf = (x, y, lift) => { let z = 0.2; for (let i = 0; i < 240; i++) { const v = headSdf.eval(x, y, z) - lift; if (v < 1e-4) break; z -= Math.max(v * 0.8, 2e-4); } return [x, y, z]; };
    const FH = (x, y, lift) => { const a = F(x, y, lift), b = Hf(x, y, lift + 0.0035); return a[2] > b[2] ? a : b; };      // on the hair, or just clear of the skin below its hem
    // root: [x, z] on top of the head · path: [x, y] down the front, to the lock's end · hook: which way the end leans (+: to her left)
    const lay = (root, path, w, o = {}) => {
      const lift = o.lift === undefined ? 0.004 : o.lift, n = path.length;
      specs.push({ p: [T(root[0], root[1], -0.004)].concat(path.map(([x, y], i) => FH(x, y, lift + 0.0014 * Math.sin((Math.PI * (i + 1)) / (n + 0.6))))),
        w, th: o.th || 0.0042, tint: o.tint === undefined ? 0.6 : o.tint, shadow: true, seg: o.seg || 22, prof: o.prof || SOFT_PROF, hook: o.hook ? [o.hook, 0, 0] : null, dense: 1.8 });
    };
    if (st.bangs === 'silk') {
      // under: the hairline, as six short rounded locks of the hair's shade — what shows in a gap is hair, never an edge
      for (const [x1, xt, yt, w] of [[-0.058, -0.064, 1.640, 0.0115], [-0.038, -0.042, 1.652, 0.0125], [-0.013, -0.015, 1.656, 0.0125], [0.012, 0.014, 1.656, 0.0125], [0.036, 0.040, 1.653, 0.0125], [0.056, 0.062, 1.641, 0.0115]])
        lay([x1 * 0.45, 0.03], [[x1 * 0.8, 1.722], [x1 * 0.98, 1.690], [(x1 + xt) / 2, 1.672], [xt, yt]], w, { lift: 0.0012, th: 0.0034, tint: 0.45, prof: ROUND_PROF, seg: 16 });
      // the middle: three locks that come together to one point between the eyes
      lay([-0.012, 0.030], [[-0.020, 1.720], [-0.027, 1.690], [-0.028, 1.662], [-0.024, 1.642], [-0.019, 1.627]], 0.0105, { hook: 0.6 });
      lay([0.006, 0.032], [[0.008, 1.722], [0.014, 1.692], [0.019, 1.664], [0.019, 1.644], [0.016, 1.630]], 0.0100, { hook: -0.55 });
      lay([-0.004, 0.034], [[-0.009, 1.722], [-0.012, 1.694], [-0.010, 1.666], [-0.006, 1.640], [-0.003, 1.6145]], 0.0122, { hook: 0.5, lift: 0.0056, prof: leaf(0.55, 2.0, 0.56) });
      // over her right eye: swept out and down to the corner of the eye; one more down the temple; a fine one laid over where they part
      lay([-0.018, 0.028], [[-0.030, 1.716], [-0.040, 1.688], [-0.047, 1.662], [-0.051, 1.642], [-0.054, 1.625]], 0.0130, { hook: -0.8 });
      lay([-0.030, 0.020], [[-0.046, 1.712], [-0.059, 1.684], [-0.066, 1.656], [-0.069, 1.634], [-0.070, 1.614]], 0.0115, { hook: 0.5, lift: 0.003 });
      lay([-0.012, 0.030], [[-0.022, 1.718], [-0.031, 1.690], [-0.036, 1.666], [-0.038, 1.648], [-0.039, 1.635]], 0.0088, { hook: -0.5, lift: 0.0050, th: 0.0034, tint: 0.64 });
      lay([-0.006, 0.032], [[-0.013, 1.720], [-0.020, 1.692], [-0.0265, 1.664], [-0.0315, 1.642], [-0.0345, 1.6265]], 0.0022, { lift: 0.0070, th: 0.0018, tint: 0.7, seg: 16 });
      // over her left eye: the same, a little fuller (the parting sits a little to her right)
      lay([0.016, 0.028], [[0.030, 1.716], [0.041, 1.688], [0.049, 1.662], [0.053, 1.641], [0.055, 1.623]], 0.0135, { hook: 0.8 });
      lay([0.030, 0.020], [[0.047, 1.712], [0.060, 1.684], [0.067, 1.656], [0.070, 1.632], [0.071, 1.611]], 0.0115, { hook: -0.5, lift: 0.003 });
      lay([0.012, 0.030], [[0.020, 1.718], [0.028, 1.692], [0.033, 1.668], [0.035, 1.650], [0.036, 1.638]], 0.0085, { hook: 0.5, lift: 0.0050, th: 0.0034, tint: 0.64 });
      lay([0.022, 0.026], [[0.036, 1.716], [0.046, 1.690], [0.0515, 1.664], [0.0530, 1.640], [0.0515, 1.6195]], 0.0022, { lift: 0.0070, th: 0.0018, tint: 0.7, seg: 16 });
    } else {
      // cut level at the brow: nine bundles side by side, each rounded at its end, alternately over and under their neighbours;
      // their ends on a line that dips a little toward the temples, with two places where the brow shows between
      const xs = [-0.0590, -0.0462, -0.0318, -0.0170, -0.0022, 0.0118, 0.0270, 0.0418, 0.0566];
      const ys = [1.6252, 1.6282, 1.6308, 1.6290, 1.6314, 1.6296, 1.6312, 1.6280, 1.6250];
      const ws = [0.0096, 0.0112, 0.0094, 0.0116, 0.0090, 0.0108, 0.0114, 0.0094, 0.0098];
      const up = st.fringeUp || 0;      // (how much higher the line is cut: a face with larger eyes than Kaguya's keeps the same clear space over the lashes)
      xs.forEach((xt, i) => { const x1 = xt * 0.86; lay([x1 * 0.45, 0.03], [[x1 * 0.82, 1.722], [x1 * 0.98, 1.688], [(x1 + xt) * 0.505, 1.658 + up * 0.5], [xt, ys[i] + up]], ws[i], { prof: ROUND_PROF, hook: i % 2 ? 0.25 : -0.2, lift: i % 2 ? 0.0052 : 0.0036, th: 0.0044, tint: 0.5, seg: 20 }); });
      // two fine strands that leave the line
      lay([-0.010, 0.030], [[-0.019, 1.718], [-0.024, 1.690], [-0.0250, 1.660 + up * 0.5], [-0.0242, 1.6240 + up]], 0.0026, { lift: 0.0068, th: 0.002, tint: 0.7, seg: 16 });
      lay([0.016, 0.030], [[0.029, 1.716], [0.0338, 1.688], [0.0346, 1.658 + up * 0.5], [0.0340, 1.6232 + up]], 0.0024, { lift: 0.0068, th: 0.002, tint: 0.7, seg: 16 });
    }
  } else if (st.bangs === 'swept') {
    // swept across to her left, longest over the right eye
    bang(-0.044, -0.050, -0.040, 1.637, 0.0125, 0.004);
    bang(-0.026, -0.026, -0.011, 1.629, 0.013, 0.006);
    bang(-0.008, -0.004, 0.015, 1.624, 0.013, 0.007);
    bang(0.012, 0.020, 0.037, 1.628, 0.0125, 0.006);
    bang(0.034, 0.046, 0.057, 1.635, 0.012, 0.004);
    bang(0.000, 0.006, 0.025, 1.641, 0.005, 0.004, { th: 0.004 });
    bang(-0.018, -0.016, -0.001, 1.635, 0.0045, 0.004, { th: 0.004 });
  } else if (st.bangs === 'parted') {
    // parted in the middle, curving away to both temples
    bang(-0.040, -0.052, -0.058, 1.627, 0.0125, -0.006);
    bang(-0.022, -0.034, -0.042, 1.633, 0.0125, -0.006);
    bang(-0.006, -0.014, -0.023, 1.641, 0.011, -0.005);
    bang(0.006, 0.014, 0.023, 1.641, 0.011, 0.005);
    bang(0.022, 0.034, 0.042, 1.633, 0.0125, 0.006);
    bang(0.040, 0.052, 0.058, 1.627, 0.0125, 0.006);
    bang(0.001, 0.002, 0.005, 1.65, 0.004, 0.0, { th: 0.0035 });
  } else {
    // the blunt fringe of a hime cut: six broad locks that keep their width almost to the end and are cut on one line just above
    // the lashes (not blades thinning to a point, which left the brow showing in a row of teeth), a pair of fine strands laid over
    // the joins, and one short strand loose at the parting
    const cut = { prof: BLUNT_PROF };
    bang(-0.046, -0.056, -0.0545, 1.6370, 0.0128, -0.003, cut);
    bang(-0.029, -0.034, -0.0335, 1.6410, 0.0112, -0.002, cut);
    bang(-0.010, -0.012, -0.0130, 1.6390, 0.0124, -0.001, cut);
    bang(0.010, 0.012, 0.0095, 1.6400, 0.0114, 0.001, cut);
    bang(0.029, 0.034, 0.0310, 1.6415, 0.0126, 0.002, cut);
    bang(0.046, 0.056, 0.0540, 1.6365, 0.0120, 0.003, cut);
    bang(0.018, 0.022, 0.0215, 1.6340, 0.0042, 0.001, { th: 0.004 });
    bang(-0.020, -0.023, -0.0205, 1.6330, 0.0040, -0.001, { th: 0.004 });
    bang(0.001, 0.001, 0.0015, 1.6460, 0.0036, 0.0, { th: 0.0035 });
  }
  // --- under the fringe: eleven short locks behind the blades, across the brow, each ending in a point at a height of its own
  // (above the blades' own tips: they are what is seen BETWEEN the blades, where the cap's level edge used to be)
  if (UNDER_FRINGE[st.bangs] !== undefined) {
    const lean = UNDER_FRINGE[st.bangs], prof = leaf(0.8, 1.7, 1.0);
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.0126, h = UNDER_JIT[i + 5], yt = 1.651 - 0.013 * Math.pow(x / 0.0705, 2) + (h - 0.45) * 0.011;
      const dx = (lean === 0 ? Math.sign(x) : lean) * 0.0045 * (0.4 + h);
      specs.push({ p: [T(x * 0.45, 0.03, -0.005), F(x, 1.722, 0.0005), F(x, 1.688, 0.001), F(x + dx * 0.5, (1.688 + yt) / 2, 0.0012), F(x + dx, yt, 0.001)], w: 0.0086, th: 0.0034, tint: 0.55, seg: 14, prof });
    }
  }
  // --- side bangs: long blades down the temples that turn in towards the cheeks
  for (const m of [1, -1]) specs.push(st.bangs === 'naval' ? {
    p: [T(m * 0.05, 0.012, -0.005), F(m * 0.067, 1.71, 0.002), [m * 0.081, 1.65, 0.043], [m * 0.085, 1.59, 0.048], [m * 0.097, 1.54, 0.035], [m * 0.080, 1.502, 0.045]],
    w: 0.011, th: 0.006, tint: 0.6, shadow: true, seg: 24,
  } : st.sideLong ? {
    // without the hime locks the temple strands come down past the jaw and frame the face
    p: [T(m * 0.05, 0.012, -0.005), F(m * 0.066, 1.712, 0.001), F(m * 0.0735, 1.672, 0.002), [m * 0.0765, 1.632, 0.05], [m * 0.0775, 1.595, 0.053], [m * 0.075, 1.56, 0.056], [m * (m > 0 ? 0.069 : 0.0675), m > 0 ? 1.522 : 1.528, 0.058]],
    w: st.blunt ? 0.0168 : st.silk ? 0.0150 : 0.0125, th: st.silk ? 0.0058 : 0.007, tint: 0.7, shadow: true, seg: 22, prof: st.blunt ? leaf(0.8, 2.0, 0.56) : st.silk ? SOFT_PROF : undefined, dense: st.silk ? 1.8 : 0, hook: st.silk ? [-m * (st.blunt ? 0.35 : 0.6), 0, 0] : null,
  } : {
    p: [T(m * 0.05, 0.012, -0.005), F(m * 0.066, 1.712, 0.001), F(m * 0.0735, 1.672, 0.002), [m * 0.0745, 1.632, 0.052], [m * 0.0725, 1.6, 0.056], [m * (m > 0 ? 0.0665 : 0.0655), m > 0 ? 1.5765 : 1.5805, 0.0585]],
    w: 0.0105, th: 0.006, tint: 0.7, shadow: true, seg: 18,
  });
  // --- crown: broad locks radiating from the whorl, layered tips above the long back hair
  const crown = (az, tipEl, w, twist = 6) => {
    const s = az > 0 ? 1 : -1;
    const a0 = 180 + (az - 180) * 0.25;
    specs.push({
      p: [D(a0, 82, -0.005), D(az - s * 2, 60, 0.001), D(az, 34, 0.002), D(az + s * twist * 0.5, 12, 0.0025), D(az + s * twist, tipEl, 0.003)],
      w, th: 0.007, tint: 0.3, seg: 16,
    });
  };
  // az is measured from the front (+z) towards her left (+x); 180 = straight back
  if (st.silk) {
    // (月の箱庭: no layer of points on the crown. The long hair itself begins on the skull — heroine.js lays it there — and the
    // crown above it is the smooth cap, with its band of light.)
  } else {
  crown(180.01, -9, 0.025, 0);
  for (const s of [1, -1]) {
    crown(180 + s * 36, -16, 0.025);
    crown(180 + s * 70, -6, 0.025);
    crown(180 + s * 102, -14, 0.023);
    crown(180 + s * 128, -2, 0.02, 4);
    // a shorter upper layer between them
    crown(180 + s * 18, 14, 0.016, 9);
    crown(180 + s * 53, 20, 0.015, -7);
    crown(180 + s * 87, 12, 0.015, 8);
  }
  }
  const locks = buildLocks(specs, base, headSdf);
  const capMesh = meshSDF(buildHairCapSDF(st), [-0.125, 1.5, -0.14], [0.125, 1.765, 0.115], lite ? 0.0046 : 0.003);
  const nc = capMesh.count;
  const capData = new Float32Array(nc * 4); for (let i = 0; i < nc; i++) capData[i * 4 + 2] = 1;
  const geo = lockGeo([{ pos: capMesh.positions, nrm: capMesh.normals, sn: capMesh.normals, data: capData, idx: capMesh.indices }, locks]);
  console.log(`[hair] cap=${nc} locks=${locks.pos.length / 3}`);
  // ahoge: one springy crescent lock off the crown (its flat side faces forward)
  const ah = buildLocks([{ p: [[0.002, 1.742, -0.004], [-0.004, 1.768, 0.004], [0.009, 1.789, 0.01], [0.032, 1.792, 0.016], [0.047, 1.777, 0.02]], w: 0.0052, th: 0.003, n: [0, 0, 1], free: true, tint: 0.8, seg: 16 }], base, headSdf);
  hairCache[key] = { geo, ahogeGeo: lockGeo([ah]), tufts: locks.tufts };
  return hairCache[key];
}

export const HAIR_COLORS = /* glsl */`
uniform vec3 C_HAIR, C_HAIR_HI, C_HAIR_IN, C_HAIR_IN2;
uniform float uHairSilk;
uniform float uOutlineK;      // (toon.js: the lens — here it says how close the eye is)
// Hair is painted in three clean tones and a line: its colour; its shade, which is deeper and drawn toward the colour of its
// ends (never the colour greyed); its light; and round it a line a step deeper than the shade — not black, which on fair
// hair reads as wire.
vec3 hairShade(vec3 c){ return max(mix(c * c, c * C_HAIR_IN, 0.5), c * 0.45); }
void hairTones(vec3 c){ gShadeCol = hairShade(c); gShadeK = 1.0; gLine = gShadeCol * 0.6; gLineK = 1.0; }
// The light on hair, as it is painted: not a toothed band but a run of strokes — each about a lock wide, at a height and of
// a depth a little its own and a little aslant, rounded off at its two ends, its lower edge broken by a small tooth or two.
// u: along the run (a stroke to each whole number) · v: across it, in metres from its middle line · k: its scale (1: crown)
float hairStroke(float u, float v, float k){
  float i1 = floor(u), f1 = fract(u);
  float r1 = hash11(i1 * 1.31 + 7.0), r2 = hash11(i1 * 2.17 + 3.0), r3 = hash11(i1 * 3.71 + 1.0);
  float u2 = u * 4.6 + 0.9 * sin(u * 2.3 + 2.0), f2 = fract(u2), r4 = hash11(floor(u2) * 1.93 + 5.0), r5 = hash11(floor(u2) * 3.11 + 1.0);
  float c = (0.0045 * (r1 - 0.5) + 0.006 * (f1 - 0.5) * (r2 - 0.5)) * k;
  float hh = (0.0048 + 0.0042 * r3) * k, tooth = 1.0 - abs(f2 - 0.5) * 2.0;
  float e = min(f1, 1.0 - f1), endk = sqrt(clamp(e / 0.13, 0.0, 1.0));                      // (rounded ends)
  float top = c + hh * endk + 0.0016 * k * tooth * step(0.55, r4) * endk;
  float bot = c - hh * endk - (0.0012 + 0.0042 * r5 * r5) * k * tooth * endk;
  float open_ = step(0.016 + 0.05 * step(0.6, r2), e);                                       // (a gap between two strokes; wider where two locks part)
  return smoothstep(bot - 0.0005, bot + 0.0005, v) * (1.0 - smoothstep(top - 0.0005, top + 0.0005, v)) * open_;
}
`;
const HAIR_FACE = FACE_CONTROL_GLSL + /* glsl */`
uniform sampler2D uEyeMask;
uniform vec2 uEyeTile;
uniform vec4 uHeadIQ;
uniform float uBrowThru, uHime;
vec3 qrot(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
`;
export function hairUniforms(pal) { const v = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) }); return { C_HAIR: v(pal.hair), C_HAIR_HI: v(pal.hairHi), C_HAIR_IN: v(pal.hairIn), C_HAIR_IN2: v(pal.hairIn2), uHairSilk: { value: pal.hairSilk ? 1 : 0 } }; }
const HAIRCAP_SURF = HAIR_COLORS + HAIR_FACE + /* glsl */`
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.0; s.gloss = 20.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  gSelf = 0.6;      // (hair shadowing hair: enough to give the mass its layers, not so much that every strand draws a line)
  float t = vData.x, tint = vData.y, ac = vData.w;
  float ang = atan(p.x, p.z + 0.02);
  // (one broad, soft unevenness of tone and nothing finer: the colour is laid in clean areas, lock by lock)
  float streak = vnoise(vec2(ang * 7.0 + ac * 0.6, p.y * 5.0));
  vec3 base = C_HAIR * (0.965 + 0.07 * streak);
  base *= 0.95 + 0.1 * smoothstep(1.6, 1.75, p.y);
  // lock tips fade into the inner colour
  float tg = smoothstep(0.55, 1.0, t) * tint;
  base = mix(base, mix(C_HAIR_IN, C_HAIR_IN2, smoothstep(0.82, 1.0, t)), tg);
  // hime side locks: bright cut ends under a gold cuff
  float sideL = step(0.064, abs(p.x)) * step(0.008, p.z) * step(p.y, 1.6) * uHime;
  float ends = sideL * smoothstep(1.568, 1.55, p.y);
  base = mix(base, mix(C_HAIR_IN, C_HAIR_IN2, smoothstep(1.562, 1.546, p.y)), ends * 0.85);
  float cuff = sideL * (1.0 - smoothstep(0.0056, 0.0062, abs(p.y - ${CUFF_Y.toFixed(4)})));
  hairTones(base);
  // The ring of light round the crown: strokes of light, a lock wide each (hairStroke). It sits a little lower behind, follows
  // the light a little and slides with the eye. On dark hair it is narrower.
  vec3 Vh = normalize(cameraPosition - vW);
  float fair = smoothstep(0.06, 0.55, dot(C_HAIR, vec3(0.3, 0.5, 0.2)));
  float yc = 1.706 - 0.012 * (1.0 - cos(ang)) - Vh.y * 0.018;
  float ring = hairStroke(ang * 3.3 + 0.6 * sin(ang * 1.7 + 1.0) + 11.0, p.y - yc, mix(0.72, 1.0, fair));
  float lit = smoothstep(-0.25, 0.3, dot(N, uLightDir));
  float facing = smoothstep(0.02, 0.4, dot(N, Vh));
  float glow = exp(-pow((p.y - yc + 0.006) / 0.018, 2.0));
  base = mix(base, C_HAIR_HI, clamp(ring * mix(0.66, 0.95, fair) + glow * 0.16, 0.0, 1.0) * (0.35 + 0.65 * lit) * (0.3 + 0.7 * facing));
  s.shadow = 0.25 * ring;      // (the band stays bright a little way into the shade)
  // inner colour on undersides
  float under = smoothstep(-0.2, -0.75, N.y) * step(1.52, p.y);
  base = mix(base, C_HAIR_IN * 0.8, under * 0.6);
  s.emis = base * (tg * 0.3 + ends * 0.3) * mix(1.0, 0.2, uHairSilk);
  if (cuff > 0.5) { base = vec3(0.95, 0.78, 0.45); gMetal = 1.0; s.spec = 0.8; s.gloss = 50.0; s.emis = vec3(0.1, 0.06, 0.02); gShadeK = 0.0; gLineK = 0.0; }
  s.base = base;
  return s;
}
// Brows and lashes stay faintly readable through the fringe (as in drawn anime), so the hair never hides her expression.
// The line of sight through the strand is followed down to the face, taken as a sphere about the head centre.
vec3 surfacePost(vec3 col, vec3 p, vec3 N, vec3 V){
  vec3 rd = -qrot(uHeadIQ, V), oc = p - vec3(0.0, 1.615, -0.01);
  float b = dot(oc, rd), h = b * b - (dot(oc, oc) - 0.0935 * 0.0935);
  vec3 f = p + rd * max(0.0, -b - sqrt(max(h, 0.0)));
  vec2 e = vec2((f.x - (${EYE_RECT[0].toFixed(4)})) / ${EYE_RECT[2].toFixed(4)}, (f.y - ${EYE_RECT[1].toFixed(4)}) / ${EYE_RECT[3].toFixed(4)});
  e = eyeSizeUV(e);
  float vis = step(0.0, h) * step(0.045, p.z) * step(0.0, e.x) * step(e.x, 1.0) * step(0.0, e.y) * step(e.y, 1.0) * step(0.0, f.z) * step(length(f.xy - p.xy), 0.03);
  vec3 ce = controlEyeUV(e);
  e = clamp(ce.xy, 0.002, 0.998);
  float ink = texture2D(uEyeMask, vec2((uEyeTile.x + e.x) / ${EYE_COLS}.0, 1.0 - (uEyeTile.y + 1.0 - e.y) / ${EYE_ROWS}.0)).b * vis * ce.z;
  float lum = dot(col, vec3(0.3, 0.5, 0.2));
  vec3 inkc = mix(vec3(0.56, 0.45, 0.74), vec3(0.15, 0.09, 0.22), smoothstep(0.1, 0.3, lum));
  return mix(col, inkc, ink * uBrowThru);
}
`;

export function buildHeroineHairCap(rig, pal, opt = {}) {
  const hd = hairData(opt.style, !!opt.lite);
  const geo = shareGeo(hd.geo);
  // the face's own uniform objects are shared, so the tile and the head rotation stay in step
  const fu = opt.face;
  const set = makeToonSet(HAIRCAP_SURF, { post: true, uniforms: Object.assign(hairUniforms(pal), { uFaceManual: fu.uFaceManual, uFaceControl: fu.uFaceControl, uEyeSize: fu.uEyeSize, uEyeMask: fu.uEyeMask, uEyeTile: fu.uEyeTile, uHeadIQ: fu.uHeadIQ, uBrowThru: { value: opt.browThru !== undefined ? opt.browThru : 0.6 }, uHime: { value: hairStyle(opt.style).hime } }), aData: true, sNormal: true });
  set.uniforms.uOutlineW.value = 0.0013;
  const mats = applyToonSet(geo, set);
  const m = new THREE.Mesh(geo, mats);
  m.frustumCulled = false;
  const hb = rig.baseBind[rig.index.head];
  m.position.set(-hb.x, -hb.y, -hb.z);
  headGroup(rig).add(m);
  let ahoge = null;
  if (opt.ahoge !== false) {
    // pivot at the root so it can sway
    const ag = shareGeo(hd.ahogeGeo);
    applyToonSet(ag, set);
    const pivot = new THREE.Group();
    pivot.position.set(0.002 - hb.x, 1.744 - hb.y, -0.004 - hb.z);
    ahoge = new THREE.Mesh(ag, mats);
    ahoge.frustumCulled = false;
    ahoge.position.set(-0.002, -1.744, 0.004);
    pivot.add(ahoge);
    headGroup(rig).add(pivot);
    ahoge = pivot;
  }
  return { mesh: m, set, ahoge };
}
