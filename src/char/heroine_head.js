// Heroine head: a lofted anime face with projected eye / mouth atlases, and sculpted hair
// (smooth cap + blade-shaped locks radiating from the whorl, the way anime game models are built).
import { SDF, meshSDF } from '../core/sdf.js';
import { FRINGE_VERTEX } from './hair_motion.js';
import { makeToonSet, applyToonSet } from './toon.js';
import { makeFaceAtlas, defaultFacePalette, EYES, EYE_COLS, EYE_ROWS, MOUTH_COLS, MOUTH_ROWS, EYE_RECT, MOUTH_RECT, EYE_DESIGN_RECT, IRIS_C, IRIS_HALF, EYE_IRIS } from './face_tex.js';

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
 [1.5288,.0081,.073,.061,2.0], [1.5316,.0166,.077,.047,2.06],
 [1.5372,.0273,.079,.034,2.08],[1.5463,.0378,.0798,.014,2.12],
 [1.5612,.0496,.0825,-.008,2.28],[1.573,.058,.0833,-.03,2.56],
 [1.5888,.0645,.0845,-.05,2.69],[1.6014,.0679,.0838,-.064,2.88],
 [1.6162,.0691,.0837,-.07,2.92],[1.633,.071,.0823,-.076,2.62],
 [1.655,.0713,.0768,-.08,2.35],[1.682,.062,.062,-.082,2.]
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
  s.ellipsoid([0,1.649,-.013],[.0815,.0905,.096],{k:0});
  s.fn(faceLoft,[0,1.597,0],.152,{k:.012});
  for(const m of [-1,1]){
    s.ellipsoid([m*.037,1.613,.0927],[.029,.019,.015],{op:1,k:.011});
    s.ellipsoid([m*.040,1.589,.059],[.0185,.017,.015],{k:.010});
    s.ellipsoid([m*.076,1.596,-.008],[.0135,.024,.014],{k:.008,rot:[.25,0,-m*.19]});
    s.ellipsoid([m*.084,1.598,.001],[.007,.014,.007],{op:1,k:.004});
  }
  s.rcone([0,1.615,.077],[0,1.593,.0926],.0039,.00345,{k:.0107});
  s.ellipsoid([0,1.5908,.094],[.0039,.0032,.0049],{k:.0027});
  s.ellipsoid([0,1.586,.088],[.005,.003,.0046],{k:.0061});
  s.ellipsoid([0,1.565,.082],[.0161,.0074,.0042],{k:.009});
  s.ellipsoid([0,1.561,.0848],[.0103,.0024,.0026],{k:.003});
  return s;
}

// Front silhouette of the hair (fringe, side locks), used to cast its shadow on the face. x0, y0, w, h in bind metres.
const BANG_RECT = [-0.1, 1.52, 0.2, 0.2];
const bangTexs = {};
function bangShadowTex(style = 'hime', lite = false) {
  const key = lite ? style + '~lite' : style;
  if (bangTexs[key]) return bangTexs[key];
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
  bangTexs[key] = bangTex;
  return bangTex;
}

// Continuous facial controls shared by the face and the faint brow-through-hair pass.
// The iris keeps its physical position while the lids close around it.
const FACE_CONTROL_GLSL = /* glsl */`
uniform sampler2D uEyeMask;
uniform vec2 uEyeTile;
uniform float uFaceManual; // 1: studio, 0: expression, negative: automatic blink amount
uniform vec4 uFaceControl; // eye opening, brow lift, brow slant, mouth opening
// The size of the eyes on the face: each eye (with its lashes, its brow and its iris) is scaled about its own centre,
// across and up; 1 = as drawn. The band's position on the face is unchanged, so the eyes stay where they are.
uniform vec2 uEyeSize;
#ifdef DUEL_FACE
uniform vec2 uEyeOffset;
#endif
vec2 eyeSizeUV(vec2 e){
  #ifndef DUEL_FACE
  if (uEyeSize.x == 1.0 && uEyeSize.y == 1.0) return e;
  #endif
  vec2 s = uEyeSize.x > 0.0 ? uEyeSize : vec2(1.0);
  vec2 c = vec2(e.x < 0.5 ? 0.2679 : 0.7321, 0.4482);
  #ifdef DUEL_FACE
  // Shift the eye and brow together, including the stencil on the fringe.
  // Fade both scale and offset to identity across the central star seal.
  vec2 delta = vec2(sign(e.x - .5), 1.) * uEyeOffset;
  return mix(e, c + (e - delta - c) / s, smoothstep(.025, .115, abs(e.x - .5)));
  #else
  return c + (e - c) / s;
  #endif
}
vec3 controlEyeUV(vec2 uv){
  float shut = -uFaceManual;
  #ifdef LUNAR_FACE
  // The cut-in and the studio use the same articulated lids as a blink.
  // Keep the warp invertible at contact. The last part of the movement
  // fades to her resting lashes in surfacePost.
  if (uFaceManual > .5) {
    shut = 1. - uFaceControl.x;
    float x = (abs(uv.x - .5) - .234) * 6.78;
    float brow = .043 * uFaceControl.y + .047 * uFaceControl.z * clamp(x,-1.,1.);
    uv.y -= brow * smoothstep(.577, .648 + max(.0,brow), uv.y);
    if (shut == .0) return vec3(uv, 1.);
  }
  shut=min(.94,shut);
  #endif
  if (shut > 0.) {
    // Read the contours of this expression. Warp the opening between them,
    // translating the lashes with the upper lid while keeping the brow and
    // cheek stationary. Only the lids move; the iris stays in head space.
    vec2 at = vec2((uEyeTile.x + uv.x) / ${EYE_COLS}.0, 1.0 - (uEyeTile.y + 0.03125) / ${EYE_ROWS}.0);
    vec2 edge = texture2D(uEyeMask, at, -8.0).rg * 0.5 + 0.2;
    shut -= step(0.5, uv.x) * 0.14 * shut * (1.0 - shut);
    float travel = (edge.x - edge.y) * shut;
    vec2 lid = edge + vec2(-0.89, 0.11) * travel;
    if (uv.y >= lid.x) {
      #ifdef LUNAR_FACE
      // Leave a constant thickness for the upper lash, then stretch the
      // folded skin up to the crease. Keep the brow clear of the blink.
      uv.y += travel * .89 * clamp((.634 - uv.y) / max(.02, .602 - lid.x), .0, 1.);
      #else
      uv.y += travel * 0.89 * clamp((0.70 - uv.y) / max(0.015, 0.655 - lid.x), 0.0, 1.0);
      #endif
    } else if (uv.y <= lid.y) {
      #ifdef LUNAR_FACE
      // Her beauty mark is on the cheek, below the moving lower lid.
      uv.y -= travel * .11 * smoothstep(.276, max(.288,lid.y), uv.y);
      #else
      uv.y -= travel * 0.11 * clamp((uv.y - 0.22) / max(0.015, lid.y - 0.25), 0.0, 1.0);
      #endif
    } else {
      uv.y = edge.y + (uv.y - lid.y) / (1.0 - shut);
    }
    return vec3(uv, 1.0);
  }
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
uniform sampler2D uEyeTex, uIrisTex, uMouthTex, uBangTex;
uniform float uEclipse;
uniform vec2 uMouthTile;
uniform vec4 uIrisP;   // iris drop and scale, for the x<0 eye then the x>0 eye
uniform vec2 uGaze;    // where the eyes are turned (metres across the face, +x = her left)
uniform float uBlush;  // extra colour in the cheeks (0..1), on top of what the expression paints
uniform vec4 uHeadIQ;  // world -> head rotation
vec3 qrot(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
uniform float uFaceGlow;
#ifdef COURT_FACE
  uniform vec2 uDiction;
#endif
uniform vec4 uFringe;
uniform vec3 uFaceL; // light direction in head space
uniform vec3 C_SKIN;
Surf surface(vec3 p, vec3 N){
  Surf s; s.base = C_SKIN; s.skin = 1.0; s.spec = 0.0; s.gloss = 30.0; s.emis = vec3(0.0); s.rim = 0.5; s.shadow = 0.0;
  #ifndef OUTLINE
    #ifdef COURT_FACE
    float nose = .19 * smoothstep(.084,.091,p.z) * (1. - smoothstep(1.586,1.590,p.y));
    #else
    float nose = smoothstep(.084, .092, p.z) * (1.0 - smoothstep(1.586, 1.591, p.y));
    #endif
    s.base *= mix(vec3(1.0), vec3(.98, .88, .90), nose);
  #endif
  // Face contour in head space. Positive X always faces the key.
  // The face takes its light a little more from the front than the world gives it (a face split down the middle is for drama).
  vec3 Lh = normalize(uFaceL);
  vec2 l2 = normalize(mix(Lh.xz, vec2(0.0, 1.0), 0.3) + vec2(1e-4, 0.0));
  float xs = p.x * (l2.x < 0.0 ? -1.0 : 1.0);     // > 0 on the side the light comes from
  float alpha = atan(xs, p.z + 0.012);            // where this point sits round the face
  float phi = atan(abs(l2.x), l2.y);              // how far round the light is (0 = straight ahead)
  float A = 1.43 + alpha;                         // the light yaw at which this point falls into shade
  #ifdef COURT_FACE
  // A single connected patch of cel shade rolls in from the temples.
  // Keep the ridge and lip away from the moving terminator in side light.
  float y = (p.y - 1.589)/.0175;
  float slope = (p.x * sign(l2.x))/.068;
  float contour = alpha + .115*exp(-y*y) - .073*smoothstep(1.625,1.67,p.y);
  float d = 1.87 - phi + contour;
  float aa = max(.038,1.12*fwidth(d));
  float lit = .26 + .74*mix(smoothstep(-.41,.36,d),smoothstep(-aa,aa,d),.58);
  float edge = smoothstep(.048,.071,abs(p.x));
  lit = mix(lit,1., (1.-edge)*.225);
  float plane = smoothstep(.04,.75,-slope);
  s.base *= vec3(1.,1.-.044*plane,1.-.008*plane);
  vec2 tip = vec2((xs+.0019)/.0031,(p.y-1.5878+.15*xs)/.00186);
  s.base *= 1.-vec3(.012,.115,.085)*exp(-dot(tip,tip))*smoothstep(.06,.087,p.z);
  #else
  // the far cheek keeps a patch of light under the eye a little longer
  float farSide = smoothstep(0.0, 0.006, -xs);
  vec2 c1 = vec2((-xs - 0.036) / 0.017, (p.y - 1.586) / 0.016);
  A += farSide * 0.30 * exp(-dot(c1, c1));
  // Signed contours for the cheek triangle, brow plane, nose and upper lip.
  // They rotate with the head. Distance in metres, smoothed over a pixel.
  vec2 cp=vec2(xs,(p.y-1.587));
  float diag=cp.x+.037+.76*cp.y;
  float cheekD=min(min(diag,.011-cp.y),.029+cp.x*.32+cp.y);
  float cheekK=1.-smoothstep(.001,.011,max(.0,-cheekD));
  float bridgeD=length((cp-vec2(-.003,.003))*vec2(1.,.54))-.004;
  float lipD=length((cp-vec2(-.002,-.022))*vec2(.62,1.))-.004;
  A+=farSide*.213*cheekK;
  A-=.435*(1.-smoothstep(-.001,.004,bridgeD))+.162*(1.-smoothstep(-.001,.004,lipD));
  A-=.22*smoothstep(1.645,1.678,p.y)*clamp(Lh.y,0.,1.);
  A+=.113*exp(-dot(c1,c1)*.47)-.075*farSide*smoothstep(.025,.056,-xs);
  float signedDistance=A-phi;
  float aa=clamp(fwidth(signedDistance)*.73,.032,.105);
  float lit=smoothstep(-aa,aa,signedDistance);
  float warmBand=1.-smoothstep(0.,.19,abs(signedDistance));
  s.base*=1.-vec3(.003,.103,.065)*warmBand;
  #endif
  // A coloured line follows the jaw only up to the junction with the neck.
  float chinMask=(1.-smoothstep(1.528,1.557,p.y))*smoothstep(.009,.058,p.z);
  s.base*=1.-vec3(.008,.048,.025)*chinMask;
  vec2 chinLight = vec2(xs/.014, (p.y-1.543)/.006);
  s.base += vec3(.048,.045,.05)*exp(-dot(chinLight,chinLight))*smoothstep(.061,.074,p.z);
  gLine=mix(vec3(.48,.19,.236),vec3(.75,.306,.35),lit);
  gLineK=.445+.317*chinMask;
  // At the bridge an expanded back face can break into isolated dark pixels.
  // Keep its contour for profile views and let the painted planes read in front.
  #ifdef OUTLINE
    if (abs(p.x) < .014 && p.z > .079 && p.y > 1.578 && p.y < 1.609) {
      float toward = qrot(uHeadIQ, normalize(cameraPosition - vW)).z;
      if (toward > .61) gClip = .5;
      gLine = C_SKIN * vec3(.97, .82, .86);
      gLineK = smoothstep(.21, .61, toward);
    }
  #endif
  // the side/back of the head and the jaw underside use normal lighting
  vec2 helix = vec2((p.y - 1.597) / .018, (p.z + .007) / .009);
  float ear = smoothstep(.069, .079, abs(p.x)) * (1. - smoothstep(.85, 1.42, length(helix)));
  // A tapering fold under the helix and a small reflected light at
  // the ear lobe, kept in head space for both profile directions.
  vec2 fold = helix - vec2(.08, .10);
  float groove = (1. - smoothstep(.052,.145,abs(length(fold)-.71))) * smoothstep(-.46,.29,fold.x-fold.y);
  vec2 inset = (helix - vec2(-.06,.16)) * vec2(1.65,2.5);
  float hollow = 1. - smoothstep(.57,1.2,length(inset));
  s.base *= 1. - ear * vec3(.024,.185,.139) * (.33 + groove + .62*hollow);
  s.base += ear * vec3(.12,.096,.083) * exp(-24.*dot(helix+vec2(.81,.08),helix+vec2(.81,.08)));
  float faceMask = smoothstep(0.0, 0.03, p.z) * smoothstep(1.524, 1.538, p.y);
  float nl = smoothstep(0.0, 0.075, dot(N, uLightDir));
  gLit = mix(nl, lit, faceMask);
  gSelf = 1.0 - faceMask;      // (the face's own shadows are the drawn ones; the neck, the ears and the back of the head take hers)
  // shadow cast by the fringe and the side locks: the hair's own outline, slid along the light
  vec2 so = Lh.xy / max(Lh.z, 0.4) * 0.0085;
  so = vec2(clamp(so.x, -0.012, 0.012), clamp(so.y, 0.004, 0.015));
  so.x -= mix(uFringe.z * 0.011, uFringe.x * 0.0048, smoothstep(1.54, 1.62, p.y)) * (1.0 - smoothstep(1.625, 1.705, p.y));
  float hs = texture2D(uBangTex, (p.xy + so - vec2(${BANG_RECT[0].toFixed(3)}, ${BANG_RECT[1].toFixed(3)})) / vec2(${BANG_RECT[2].toFixed(3)}, ${BANG_RECT[3].toFixed(3)}), 2.2).r;      // (a blurred level of it: a fringe casts a soft edge at this distance)
  float fringe=hs*smoothstep(.023,.043,p.z)*smoothstep(-.32,.42,Lh.z);
  #ifdef COURT_FACE
  #ifdef LUNAR_FACE
  // The forehead sits further under the fringe than the cheeks do.
  float browPlane=smoothstep(1.603,1.645,p.y);
  gLit*=1.-fringe*(.21+.23*browPlane);
  #else
  gLit*=1.-fringe*.365;
  #endif
  #else
  gLit*=1.-fringe*.55;
  #endif
  s.base*=vec3(1.,1.-.047*fringe,1.-.011*fringe);
  s.rim*=.62;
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
  float lidSh = 0.29 * smoothstep(0.0, 0.55, mk.g) + 0.42 * smoothstep(0.5, 0.6, mk.g);
  ir.rgb = mix(ir.rgb, ir.rgb * 0.3 + vec3(0.012, 0.008, 0.03) * ir.a, lidSh * (1.0 - hl));      // the shade keeps the eye's own hue: its deep tone
  vec2 glass=(iuv-.5)*2.;
  float ringGlow=exp(-pow(abs(length(glass*vec2(1.05,.96))-.58)*8.,2.));
  ir.rgb+=ir.a*ringGlow*vec3(.2,.16,.27)*max(0.,-glass.y);
  vec2 catchlight=glass-vec2(.31+vh.x*.14,-.23+vh.y*.1);
  ir.rgb+=ir.a*vec3(.67,.61,.66)*exp(-148.*dot(catchlight,catchlight));
  #ifdef LUNAR_FACE
  // One reflected arc follows the viewer across the cornea, the other
  // stays anchored in the iris. Keep both behind the moving lids.
  float closeEye=1.-smoothstep(.041,.135,fwidth(glass.x));
  vec2 lens=glass-vec2(vh.x*.137,vh.y*.097);
  float arc=length(lens*vec2(.91,.82));
  float reflection=1.-smoothstep(.012,.034+fwidth(arc),abs(arc-.536));
  float gate=smoothstep(.22,.49,-lens.x)*smoothstep(-.12,.17,lens.y);
  ir.rgb+=vec3(.38,.51,.76)*gate*reflection*closeEye*ir.a;
  vec2 facet=(lens-vec2(.305,.193))*vec2(1.,1.48);
  ir.rgb+=vec3(.235,.113,.285)*exp(-24.*dot(facet,facet))*ir.a;
  // A skylight moves on the cornea rather than following the pupil.
  // Its taper leaves the aperture dark, including in downcast eyes.
  float strip=abs(lens.y-.245+.46*lens.x-.33*lens.x*lens.x);
  float sky=(1.-smoothstep(.015,.063+fwidth(strip),strip))
     *smoothstep(.185,.35,lens.x)*(1.-smoothstep(.42,.57,lens.x));
  ir.rgb+=ir.a*closeEye*sky*vec3(.21,.39,.55);
  // Lower corneal reflection, masked by the same lid as the pupils.
  float limb=length((lens-vec2(.014,.031))*vec2(.95,1.09));
  float gold=(1.-smoothstep(.019,.046+fwidth(limb),abs(limb-.523)))*
    smoothstep(.18,.42,-lens.y)*smoothstep(-.47,.27,lens.x);
  ir.rgb+=ir.a*closeEye*uEclipse*gold*vec3(.96,.56,.19);
  float colouredRim=smoothstep(.33,.56,-lens.y);
  ir.rgb*=1.-vec3(.19,.131,.07)*colouredRim;
  #endif
  te.rgb = te.rgb * (1.0 - ir.a * mk.r) + ir.rgb * mk.r;
  #ifdef DUEL_LID_BLEND
  // Turn the long upper lashes down as the lids meet. Reach the closed
  // tile before the automatic blink switches to it at .925.
  if (uFaceManual < -.69) {
    vec2 tile = vec2(${EYES.closed % EYE_COLS}.0, ${Math.floor(EYES.closed / EYE_COLS)}.0);
    vec2 ce = clamp(eDisplay,.002,.998);
    vec2 at = vec2((tile.x + ce.x) / ${EYE_COLS}.0, 1. - (tile.y + 1. - ce.y) / ${EYE_ROWS}.0);
    te = mix(te, texture2D(uEyeTex, at), smoothstep(.69,.925,-uFaceManual));
  }
  #endif
  #ifdef LUNAR_FACE
  // Lashes turn downwards as the lids meet. Blend only the lid band,
  // keeping the expression's own brows, cheek colour and face markings.
  float shut=uFaceManual>.5?1.-uFaceControl.x:-uFaceManual;
  if(shut>.29){
    float contact=smoothstep(.786,.92,shut);
    vec2 ce=clamp(eDisplay,.002,.998);
    vec2 tile=vec2(${EYES.closed % EYE_COLS}.0,${Math.floor(EYES.closed / EYE_COLS)}.0);
    vec4 closed=texture2D(uEyeTex,vec2((tile.x+ce.x) / ${EYE_COLS}.0,1.-(tile.y+1.-min(.592,ce.y)) / ${EYE_ROWS}.0));
    // Fade the fold as it stretches out. Use the original brow ink as
    // a stencil, even on a tilted brow whose inside corner dips low.
    float brow=smoothstep(.012,.19,mk.b);
    float fold=smoothstep(.29,.81,shut)*smoothstep(.564,.642,e.y);
    float blend=max(fold,contact)*(1.-brow)*smoothstep(.267,.307,ce.y);
    te=mix(te,closed,blend);
  }
  #endif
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
  #ifdef COURT_FACE
    // Scale around the actual lip centre, using just the lower section of the vowel tile.
    if (uDiction.x > .001 && p.y < 1.578 && mm > .0) {
      vec2 v = (m - vec2(.5,.45833)) / vec2(uDiction.y, .42+.58*uDiction.x) + vec2(.5,.45833);
      float region = 1.-smoothstep(.009,.0135,abs(p.y-1.563));
      vec2 speechUV = vec2(clamp(v.x,.006,.994)/4., 1.-(2.-clamp(v.y,.008,.666))/3.);
      vec4 vowel = texture2D(uMouthTex,speechUV);
      tm = mix(tm, vowel, region*smoothstep(.04,.53,uDiction.x));
    }
  #endif
  vec2 bc = vec2((abs(p.x) - 0.046) / 0.022, (p.y - 1.588) / 0.0105);
  col *= mix(vec3(1.0), vec3(1.0, 0.74, 0.78), uBlush * exp(-dot(bc, bc)) * front);
  #ifdef COURT_FACE
    // Pearl fill under the roof of the gate keeps the daylight and night portraits consistent.
    vec3 pearl = C_SKIN * mix(vec3(.91,.79,.88),vec3(1.,.998,1.03),gLit);
    #ifdef LUNAR_FACE
    col=mix(col,pearl,.325*front);
    // Taper the cooler reflection away from the jaw and nose bridge.
    float cheek=smoothstep(.021,.056,abs(p.x))*(1.-smoothstep(.051,.078,abs(p.x)));
    float bounce=cheek*front*exp(-pow(abs(p.y-1.576)/.023,2.));
    col+=vec3(.024,.019,.054)*bounce*(1.-.41*gLit);
  #else
    col = mix(col,pearl,front*.347);
  #endif
  #endif
  // when she colours, three short strokes are drawn across each cheek
  vec2 hc = vec2(abs(p.x) - 0.0465, p.y - 1.5885);
  float hAc = dot(hc, vec2(0.906, -0.423)), hAl = dot(hc, vec2(0.423, 0.906));
  float hK = clamp(floor(hAc / 0.0056 + 0.5), -1.0, 1.0);
  float hatch = (1.0 - smoothstep(0.00035, 0.00085, abs(hAc - hK * 0.0056))) * (1.0 - smoothstep(0.0034, 0.0050, abs(hAl + hK * 0.0008)));
  col = mix(col, col * vec3(0.96, 0.56, 0.6), hatch * smoothstep(0.35, 0.75, uBlush) * front * 0.7);
  // the face turns away at its edges: a soft warm falloff there gives the cheeks their roundness
  float turn = 1.0 - max(dot(N, V), 0.0);
  col *= mix(vec3(1.0), vec3(0.985, 0.90, 0.905), smoothstep(0.25, 0.95, turn) * front * 0.8);
  float arch=exp(-pow(abs(abs(p.x)-.039)/.024,2.)-pow(abs(p.y-1.622)/.009,2.));
  col*=1.-vec3(.008,.099,.07)*arch*front;
  col*=1.-vec3(.0,.044,.03)*front*exp(-dot(bc,bc));
  // Lower lashes catch cool skylight. Taper the glints before the portrait
  // becomes too small for their silhouettes to resolve.
  float closeK=1.-smoothstep(.00092,.0023,fwidth(p.x));
  vec2 blushLight=(bc-vec2(.212,.333))*vec2(3.75,9.42);
  float cheekLight=exp(-dot(blushLight,blushLight))*(.32+.64*gLit);
  #ifdef COURT_FACE
  cheekLight *= .52;
  #endif
  col+=vec3(.214,.19,.151)*cheekLight*front*closeK;
  col+=vec3(.042,.036,.06)*front*exp(-dot(bc+vec2(.4,-.58),bc+vec2(.4,-.58))*1.2);
  float shade=mix(.902,1.,gLit);
  #ifdef LUNAR_FACE
  // On profile the bridge is geometry; the painted tip fades into it.
  tm*=mix(smoothstep(.12,.86,vh.z),1.,1.-smoothstep(1.578,1.585,p.y));
  #endif
  col = col * (1.0 - te.a * em) + te.rgb * em * shade;
  col = col * (1.0 - tm.a * mm) + tm.rgb * mm * shade;
  // eyes keep a little light of their own so they stay vivid at night
  col += te.rgb * em * uFaceGlow * smoothstep(0.6, 1.0, te.a) * smoothstep(0.22, 0.34, e.y) * (1.0 - smoothstep(0.62, 0.7, e.y));
  return col;
}
`;

// Reuse the loft and its original normals at each resolution. The portraits
// differ through the jaw, cheek and chin, and meet the same rig at the temples.
const headCache = new Map(), loftCache = new Map();
function headGeometry(h, portrait) {
  const key = h + ':' + (portrait?.persona || 'heroine');
  if (headCache.has(key)) return headCache.get(key);
  if (!loftCache.has(h)) loftCache.set(h, meshSDF(buildHeadSDF(), [-0.108, 1.5, -0.13], [0.108, 1.752, 0.118], h));
  const loft = loftCache.get(h);
  const mesh = { ...loft, positions: portrait ? loft.positions.slice() : loft.positions, normals: loft.normals.slice() };
  if (portrait) {
    const [jaw, cheek, chin] = portrait.contour;
    const press=portrait.nosePress??.31;
    const p = mesh.positions, n = mesh.normals;
    for (let k = 0; k < 3 * mesh.count; k += 3) {
      const y = p[k + 1], x = p[k];
      if (y > 1.64) continue;
      const a = (y - 1.551) / .022, b = (y - 1.581) / .018;
      const j = jaw * Math.exp(-a * a), c = cheek * Math.exp(-b * b);
      const d = Math.max(0, (1.565 - y) / .037);
      p[k] *= 1 + j + c;
      p[k + 1] += chin * d * d;
      if(portrait.persona!=='mikage' && y<1.55) {
        // Round the flat end of the loft into the cheek, retaining the
        // jaw width. Apply the inverse transpose to its ink hull.
        const u=x/.014,v=(y-1.529)/.008,w=.0017*Math.exp(-u*u-v*v);
        p[k+1]-=w;
        n[k+1]/=1+2*w*v/.008;
        n[k]-=n[k+1]*2*w*u/.014;
      }
      if (p[k+2] > .084) {
        // Reduce the projection of the nose in profile without a hard edge at the bridge.
        const z = p[k+2]-.084, s = Math.exp(-(((y-1.591)/.012)**2));
        p[k+2] -= press*s*z;
        n[k+2] /= 1.-press*s;
        n[k+1] -= n[k+2]*2*press*s*z*(y-1.591)/(.012*.012);
      }
      // Inverse transpose of this section's deformation for the ink hull.
      const nx = n[k] / (1 + j + c);
      const ny = (n[k+1] + 2 * x * nx * (j*a/.022 + c*b/.018)) / (1 - 2 * chin * d / .037);
      const l = Math.hypot(nx, ny, n[k+2]) || 1;
      n[k] = nx/l; n[k+1] = ny/l; n[k+2] /= l;
    }
  }
  // shading normals: blend towards a sphere so the face shades like clean anime cel art
  const n = mesh.normals, p = mesh.positions;
  const actual=n.slice();
  for (let i = 0; i < mesh.count; i++) {
    let sx = p[i * 3], sy = p[i * 3 + 1] - 1.615, sz = p[i * 3 + 2] + 0.01;
    const l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l;
    const k = .57+.27*Math.exp(-Math.pow((p[3*i+1]-1.597)/.039,2));
    let nx = n[i * 3] * (1 - k) + sx * k, ny = n[i * 3 + 1] * (1 - k) + sy * k, nz = n[i * 3 + 2] * (1 - k) + sz * k;
    const l2 = Math.hypot(nx, ny, nz) || 1;
    n[i * 3] = nx / l2; n[i * 3 + 1] = ny / l2; n[i * 3 + 2] = nz / l2;
  }
  console.log(`[heroine head] verts=${mesh.count}`);
  const hg = geoFromMesh(mesh);
  // Preserve separate normals for the ink hull and for the lighting.
  hg.setAttribute('aSN',new THREE.BufferAttribute(n,3));
  hg.setAttribute('normal',new THREE.BufferAttribute(actual,3));
  headCache.set(key, hg);
  return hg;
}

// Shape and expression are authored together. contour is the jaw and cheek
// width bias, then chin height in metres. Warmth and eye colour still come
// from the character's palette. eyeOffset is in eye-band UV units, outward and up.
// lid stores the two upper curve control points, the two lower ordinates,
// lash thickness, and the length and rise of the outer flick.
const RIVAL_FACE = {
  naval: {
    persona:'naval', contour:[-.056,.021,.001], nosePress:.38,
    eyeSize:[1.032,.87], eyeOffset:[.006,.002], eyeTilt:-1.16, eyeHeight:.937, irisScale:.984,
    // Long almond, with the high point toward the bridge and a level outer corner.
    lid:[-46,-61,24,-52,27,34,.69,26,8], foldGap:7, crease:'rgba(156,79,106,.32)',
    irisTop:'#15192f',irisUpper:'#233765',irisMid:'#177792',irisLow:'#38dfda',irisBottom:'#d2ffe6',
    irisRim:'#16213e',irisGlow:'rgba(151,255,247,.90)',irisGlow2:'rgba(95,183,248,.48)',pupil:'#101537',
    highlightScale:.81, browAngle:.034, brow:'rgba(56,73,103,.88)', lash:'#211c37', lashTip:'#92334d',
    lowerLash:'rgba(105,29,57,.74)',cornerBlush:'rgba(226,72,86,.18)',
    blush:'rgba(222,147,158,.15)', lip:'rgba(199,40,73,.81)', smile:.4, lipWidth:.9,
    mouthLine:'#7c1d33', lipY:-1, firmCurve:1.2,
    lashLight:'rgba(148,239,255,.62)',stare:[.846,.43,.36,1.5,.35],corner:0,
  },
  obsidian: {
    persona:'obsidian', contour:[-.077,-.016,-.0016], nosePress:.24,
    eyeSize:[.951,.936], eyeOffset:[-.004,.012], eyeTilt:.04, eyeHeight:.952,
    // Shorter, rounder aperture, with the curve carried under the amber iris.
    lid:[-44,-58,37,-61,38,43,.77,20,10], foldGap:8,
    irisTop:'#281635',irisUpper:'#583452',irisMid:'#bb7826',irisLow:'#efc466',irisBottom:'#fff4be',
    irisRim:'#44203d',irisGlow:'rgba(255,218,150,.85)',irisGlow2:'rgba(236,177,99,.45)',pupil:'#29172b',
    irisScale:1.003,pupilWidth:.86,highlightScale:.7,browAngle:-.045,brow:'rgba(87,53,66,.89)',
    lash:'#2b142e', lashTip:'#7a334e', lowerLash:'rgba(93,37,69,.72)',crease:'rgba(161,78,103,.32)',
    blush:'rgba(238,125,146,.14)', lip:'rgba(161,46,110,.83)', smile:-1.6,lipWidth:1.16,
    mouthLine:'#61213f',lipY:4,firmCurve:-1.1,
    nose:'rgba(185,85,82,.54)',noseHi:'rgba(255,252,239,.6)',
    lashLight:'rgba(209,142,245,.66)',stare:[.867,.47,.34,1.2,.49],corner:2.1,
  },
  crimson: {
    persona:'crimson', contour:[-.025,.012,-.0007], nosePress:.305,
    eyeSize:[1.014,.96], eyeOffset:[.003,.008], eyeHeight:.925,
    lid:[-49,-23,54,-24,17,22,.74,23,5], foldGap:7,
    irisTop:'#1e1026',irisUpper:'#52112f',irisMid:'#982139',irisLow:'#e24f59',irisBottom:'#ff9a83',
    irisRim:'#230a20',pupil:'#230a20',irisScale:.989,
    browAngle:.065,brow:'rgba(95,24,49,.90)',
    lash:'#261322',lashTip:'#57152a',lowerLash:'rgba(116,23,54,.74)',crease:'rgba(171,56,88,.31)',
    blush:'rgba(220,87,120,.13)', lip:'rgba(185,36,74,.76)', smile:-2.1, lipWidth:1.16,
    mouthLine:'#821d39',lipY:1.5,firmCurve:.15,
    lashLight:'rgba(255,140,132,.59)',stare:[.86,.525,.34,.7,.55],corner:3.1,
  },
  astral: {
    persona:'astral', contour:[.051,-.019,-.0033], nosePress:.105,
    eyeSize:[.962,.91], eyeOffset:[-.011,.012], eyeTilt:.16, eyeHeight:.94, irisScale:.934,
    lid:[-49,-45,42,-74,40,34,.97,23,15],
    irisTop:'#130f48',irisUpper:'#312782',irisMid:'#5356bc',irisLow:'#88c5ff',irisBottom:'#fff3bc',
    irisRim:'#261856',irisGlow:'rgba(175,215,255,.96)',irisGlow2:'rgba(218,165,255,.67)',pupil:'#201442',
    highlightScale:.8,browAngle:-.07,brow:'rgba(62,63,106,.96)',lash:'#231a44',lashTip:'#685397',
    blush:'rgba(206,122,164,.13)',lip:'rgba(175,86,110,.67)',smile:-2.6,lipWidth:1.25,
    mouthLine:'#783945',lipY:5,firmCurve:-2.85,
    lashLight:'rgba(214,200,255,.75)',stare:[.886,.76,.18,1.8,.81],corner:0,
  },
  mikage: {
    persona:'mikage', contour:[-.004,.013,-.00065], eyeTilt:.59, eyeHeight:.927, irisScale:.941, pupilWidth:.87,
    highlightScale:.78, browAngle:-.04, brow:'rgba(120,80,114,.9)', lash:'#331827', lashTip:'#732e46',
    blush:'rgba(199,86,103,.17)', lip:'rgba(191,55,90,.76)', smile:-1.8, lipWidth:1.12,
  },
};
export const rivalPortrait = value => value !== 'mikage' && Object.prototype.hasOwnProperty.call(RIVAL_FACE, value) ? value : null;
// The gallery and battle bind the same portrait. The wardrobe still owns
// the iris colour, skin and makeup values, including custom blush levels.
const lunarPortrait = {
  persona:'kaguya', contour:[-.016,.026,.0012], irisScale:1.04,
  pupilWidth:.983, lipWidth:1.06, browAngle:-.06, highlightScale:.9,
};
const portraitStyle = (pal, style) => pal.face?.persona === 'mikage' ? 'mikage'
  : style==='silk'&&pal.hairSilk&&!pal.firefly?'kaguya':style;
// Changing the fringe in the wardrobe must not replace the face underneath.
const lunarFace = (pal, style) => style==='kaguya' ||
  (style==='kiri' && pal.hairSilk && !pal.firefly && !pal.face?.persona);

export function buildHeroineHead(rig, pal, res = 1024, style = 'hime', lite = false, maxEdge = 2048) {
  style = portraitStyle(pal, style);
  const lunar = lunarFace(pal, style);
  const portrait = lunar ? lunarPortrait : Object.prototype.hasOwnProperty.call(RIVAL_FACE, style) ? RIVAL_FACE[style] : null;
  const geo = shareGeo(headGeometry(lite ? 0.0042 : 0.003, portrait));
  // Mikage supplies her own makeup with the court outfit.
  const makeup = style === 'mikage' ? { ...portrait, ...pal.face } : { ...pal.face, ...portrait };
  const atlas = makeFaceAtlas(Object.assign(defaultFacePalette(), makeup), res, maxEdge);
  const set = makeToonSet(HEAD_SURF, { sNormal:true,
    defines: lunar ? { COURT_FACE:1, LUNAR_FACE:1 }
      : portrait?.foldGap ? { COURT_FACE:1, DUEL_FACE:1, DUEL_LID_BLEND:1 }
      : portrait?.eyeOffset ? { COURT_FACE:1, DUEL_FACE:1 } : portrait ? { COURT_FACE:1 } : {},
    post: true,
    uniforms: {
      uEclipse: {value:0},
      uEyeTex: { value: atlas.eyes }, uMouthTex: { value: atlas.mouth }, uEyeTile: { value: new THREE.Vector2(0, 0) }, uMouthTile: { value: new THREE.Vector2(0, 0) },
      uFringe: { value: new THREE.Vector4(0,0,0,0) }, uBangTex: { value: bangShadowTex(style, lite) }, uEyeMask: { value: atlas.mask }, uIrisTex: { value: atlas.iris }, uIrisP: { value: new THREE.Vector4(0, 1, 0, 1) }, uGaze: { value: new THREE.Vector2(0, 0) }, uBlush: { value: 0 }, uHeadIQ: { value: new THREE.Vector4(0, 0, 0, 1) },
      uFaceManual: { value: 0 }, uFaceControl: { value: new THREE.Vector4(1, 0, 0, 0) }, uEyeSize: { value: new THREE.Vector2(...(portrait?.eyeSize || [1, 1])) },
      uEyeOffset: { value: new THREE.Vector2(...(portrait?.eyeOffset || [0,0])) },
      uDiction: { value: new THREE.Vector2(0,1) },
      uFaceGlow: { value: style === 'mikage' ? .061 : .085 }, uFaceL: { value: new THREE.Vector3(0.3, 0.6, 0.7) }, C_SKIN: { value: new THREE.Vector3(...pal.skin) },
    },
  });
  set.uniforms.uOutlineW.value = lunar ? .00132 : .00084;
  const mats = applyToonSet(geo, set);
  const m = new THREE.Mesh(geo, mats);
  m.frustumCulled = false;
  const hb = rig.baseBind[rig.index.head];
  m.position.set(-hb.x, -hb.y, -hb.z);
  headGroup(rig).add(m);
  return {
    mesh: m, set, atlas, lidBlend: lunar,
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
  astral: { hime: 0, nape: 0.67, bangs: 'silk', back: 'rival', sideLong: 1, silk: true },
  mikage: { hime: 0, nape: 0.7, bangs: 'silk', back: 'long', sideLong: 1, silk: true },
  naval: { hime: 0, nape: 0.66, bangs: 'naval', back: 'rival', sideLong: 1 },
  obsidian: { hime: 0, nape: 0.32, bangs: 'obsidian', back: 'rival', sideLong: 0 },
  crimson: { hime: 0, nape: .34, bangs: TSUBAKI_BANGS, back: 'rival', sideLong: 1, fringeUp: 0.003 },
};
export const hairStyle = (name) => HAIR_STYLES[name==='kaguya'?'silk':name] || HAIR_STYLES.hime;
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
    // Take the hair back to the ear root. A narrow hole against the
    // uncut cap leaves a crescent of skin detached from the cheek.
    if (!st.hime && y < 1.64 && ax > .047) {
      const ear = .020 - Math.hypot((y - 1.596)*.735, Math.min(0, z + .006), .77*Math.max(0,z+.001));
      d = Math.max(d, Math.min(ear, ax-.053));
    }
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
    let tip;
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
      const w = Math.max(.00009, sp.w * pr), th = Math.max(.00009, (sp.th || 0.006) * Math.pow(pr, 0.6));
      // hook: as the lock closes its middle moves over to one side, so that edge runs on straight and the other turns in to it
      let q = q0;
      if (sp.hook) { const hd = bx * sp.hook[0] + by * sp.hook[1] + bz * sp.hook[2], k = (hd >= 0 ? 1 : -1) * Math.hypot(sp.hook[0], sp.hook[1], sp.hook[2]) * Math.max(0, sp.w * Math.min(1, 0.45 + t * 5.0) - w); q = [q0[0] + bx * k, q0[1] + by * k, q0[2] + bz * k]; }
      if (i === seg) tip = q;
      const ink = (sp.ink || 1) * Math.min(.9, .19 + (1 - t) * 6) * (.07 + .93 * Math.min(1, t*t*2.15));
      for (let j = 0; j < RING; j++) {
        const an = (j / RING) * Math.PI * 2, c = Math.cos(an), s = Math.sin(an);
        const o = s > 0 ? s * th : s * th * 0.4;
        pos.push(q[0] + bx * w * c + nx * o, q[1] + by * w * c + ny * o, q[2] + bz * w * c + nz * o);
        data.push(t, sp.tint !== undefined ? sp.tint : 0.5, ink, c);
        inner.push(s < -0.3 ? 1 : 0);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < RING; j++) {
      const a = v0 + i * RING + j, b = v0 + i * RING + ((j + 1) % RING), c = a + RING, d = b + RING;
      idx.push(a, c, b, b, c, d);
    }
    const rc = pos.length / 3;
    pos.push(pts[0][0], pts[0][1], pts[0][2]); data.push(0, sp.tint ?? .5, .04, 0); inner.push(0);
    for (let j = 0; j < RING; j++) idx.push(rc, v0 + j, v0 + ((j + 1) % RING));
    // Cap each end at its actual centre after the asymmetric hook.
    {
      const tc = pos.length / 3, r0 = v0 + seg * RING;
      pos.push(...tip); data.push(1, sp.tint !== undefined ? sp.tint : 0.5, 0.3, 0); inner.push(0);
      for (let j = 0; j < RING; j++) idx.push(tc, r0 + ((j + 1) % RING), r0 + j);
    }
    if (sp.shadow) tufts.push({ tip, mid: pts[Math.round(seg * 0.5)], w: sp.w * 0.86 });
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
    const t=data[4*i],mix=Math.min(1,Math.max(0,(t-.08)/.59));
    const k = inner[i] ? .05 : .92-.39*mix*mix*(3-2*mix);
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
    w, th: o.th || 0.0065, tint: 0.55, shadow: true, seg: o.hook ? 22 : 16, prof: o.prof,
    hook: o.hook ? [o.hook, 0, 0] : null,
  });
  if (st.bangs === 'naval') {
    // Two counter-curves sweep down from the same part. The softer
    // underside follows that sweep, with only one low lock at the brow.
    const soft = leaf(.53, 1.92, .73);
    bang(-.044,-.055,-.063,1.616,.014,-.003,{ th:.005, hook:.24, prof:soft });
    bang(-.026,-.035,-.046,1.636,.016,-.003,{ th:.006, hook:-.55, prof:soft });
    bang(-.018,-.024,-.033,1.640,.012,.008,{ th:.004, hook:-.37 });
    bang(-.012,-.011,-.003,1.619,.015,.010,{ th:.0055, hook:-.46, prof:soft });
    bang(.003,.009,.021,1.642,.014,.005,{ th:.004, hook:.52 });
    bang(.009,.022,.036,1.628,.018,.008,{ th:.0058, hook:.62, prof:soft });
    bang(.034,.049,.061,1.612,.013,.005,{ th:.0054, hook:.56, prof:soft });
    bang(-.024,-.009,-.014,1.629,.003,.006,{ th:.003, hook:-.65 });
    bang(.022,.040,.055,1.623,.004,.007,{ th:.004, hook:.68 });
    for (const [x,mid,tip,y] of [[-.021,-.015,-.003,1.622],[.004,.031,.050,1.627],[-.034,-.04,-.059,1.625]]) {
      specs.push({ p: [T(x*.52,.029,-.003), F(x,1.717,.003), F(mid,1.685,.009), F(mid*.4+tip*.6,1.656,.009), F(tip,y,.007)],
        w:.0028, th:.0018, tint:.57, ink:.45, shadow:true, seg:19, prof:leaf(.36,1.72,.87), hook:[Math.sign(tip)*.4,0,0] });
    }
  } else if (st.bangs === 'obsidian') {
    // The diagonal sweep leaves a readable patch of forehead on her right.
    bang(-0.054, -0.048, -0.037, 1.634, 0.013, 0.007, { th: 0.005 });
    bang(-0.035, -0.025, 0.002, 1.637, 0.016, 0.010, { th: 0.005 });
    bang(-0.014, 0.010, 0.038, 1.634, 0.016, 0.012, { th: 0.0055 });
    bang(0.013, 0.037, 0.060, 1.624, 0.012, 0.010, { th: 0.005 });
    bang(0.038, 0.054, 0.070, 1.627, 0.009, 0.006, { th: 0.004 });
    bang(-0.029, -0.016, 0.013, 1.627, 0.003, 0.006, { th: 0.0025 });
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
      // Parted a little right of centre, with several locks travelling against
      // the sweep. The narrow strands lift off the volume and cast shadows.
      const arc=(x,xt,yp,w,h,bend,seed,hook,curl=0)=>{
        const path=[];
        for(let i=0;i<7;i++){
          let t=i/6,k=t*t*(2-t);
          path.push([x+(xt-x)*k+bend*Math.sin(t*Math.PI)+curl*t*Math.sin(2*t*Math.PI),1.727+(yp-1.727)*t]);
        }
        const sweep=style==='kaguya' && h>.003;
        lay([x*.47,.025],path,w,{lift:h,hook:hook||.24,th:Math.min(.0051,w*.46),seg:lite?18:26,tint:seed,prof:sweep?leaf(.386,1.82,1.09):leaf(.44,1.68,.87)});
      };
      for(let j=-3;j<=3;j++)arc(j*.016,j*.019,1.657-.013*Math.abs(j)/3,.013,.0012,.002,.4,.38);
      if(style==='kaguya'){
        // Layer two short arcs under the part so an arched hairline
        // stays visible when the outer locks swing away in profile.
        arc(-.016,-.031,1.641,.018,.0021,-.001,.49,-.37);
        arc(.002,.026,1.639,.017,.0033,-.002,.42,.55,.005);
      }
      // Astraya frames the mark on her brow. Mikage has one long
      // diagonal sweep with a narrow counter-curve at the part.
      const strokes = style === 'kaguya' ? [
        // A continuous off-centre sweep with shorter countercurves over
        // the eyes. Space the tips away from the outer lash fans.
        [-.043,-.072,1.598,.011,.005,-.009,.6,-.4,.003],[-.033,-.062,1.629,.017,.006,-.007,.58,-.42,-.006],
        [-.022,-.051,1.636,.016,.006,-.008,.63,-.46,-.004],[-.017,-.034,1.644,.012,.006,-.004,.48,-.4,-.001],
        [-.010,-.016,1.626,.012,.008,-.007,.51,.27,.002],[-.013,.001,1.617,.015,.008,-.008,.71,.62,.005],
        [-.005,.018,1.626,.012,.007,-.008,.62,.59,.005],[.001,.036,1.638,.015,.006,-.005,.45,.61,.005],
        [.012,.052,1.634,.016,.006,-.004,.62,.45,.003],[.027,.064,1.621,.014,.005,.005,.6,.34,.001],
        [.042,.072,1.598,.013,.005,.009,.49,.41,-.005]
      ] : style === 'astral' ? [
        [-.042,-.070,1.601,.011,.005,-.008,.74,.18],[-.032,-.061,1.619,.014,.005,-.007,.56,-.38],
        [-.020,-.047,1.626,.014,.006,-.006,.62,-.44],[-.013,-.032,1.642,.012,.004,-.003,.56,.28],
        [-.002,-.018,1.624,.011,.007,-.004,.69,.54],[.006,.020,1.635,.012,.006,.003,.58,-.40],
        [.014,.039,1.643,.014,.007,.005,.6,.5],[.024,.057,1.626,.013,.005,.006,.69,.26],
        [.036,.069,1.608,.013,.006,.009,.68,.29]
      ] : style === 'mikage' ? [
        [-.043,-.069,1.595,.016,.006,-.006,.6,-.4],[-.030,-.053,1.629,.015,.005,-.006,.44,-.5],
        [-.020,-.038,1.635,.013,.006,-.010,.64,.19],[-.024,-.016,1.615,.008,.007,-.008,.69,.56],
        [-.023,.005,1.609,.014,.008,-.008,.66,.49],[-.023,.029,1.621,.017,.006,-.005,.56,.80],
        [-.010,.050,1.632,.016,.006,.002,.47,.67],[.006,.064,1.625,.015,.007,.009,.48,.52],
        [.024,.072,1.591,.015,.006,.018,.69,-.49],[.037,.075,1.58,.008,.008,.023,.87,-.4]
      ] : [
       [-.041,-.072,1.603,.012,.005,-.008,.55,.32],[-.036,-.062,1.619,.011,.006,-.004,.49,-.4],
       [-.026,-.048,1.627,.014,.006,-.001,.74,-.53],[-.024,-.028,1.635,.011,.004,.004,.45,-.78],
       [-.012,-.021,1.624,.008,.008,.002,.64,.6],[-.013,.001,1.611,.012,.0075,-.006,.74,.52],
       [-.006,.019,1.623,.013,.005,.0004,.55,-.46],[.003,.034,1.634,.012,.006,-.008,.48,.59],
       [.017,.049,1.629,.014,.005,.003,.59,.57],[.025,.063,1.618,.013,.004,.004,.7,.76],
       [.035,.073,1.6,.013,.006,.006,.66,.49]
      ];
      for(const row of strokes)arc(...row);
      if (!lite || style === 'astral' || style === 'mikage') {
        const wisps = style === 'kaguya' ? [
          [-.038,-.069,1.608,-.012,-.001],[-.024,-.042,1.633,.001,-.003],[-.014,-.015,1.622,-.006,.004],
          [-.011,.001,1.619,-.012,.008],[-.009,.021,1.625,-.009,.003],[.013,.049,1.635,.003,.002],[.039,.072,1.601,.01,-.003]]
          : style === 'astral' ? [[-.025,-.054,1.621,-.003],[-.011,-.017,1.614,-.013],[.008,.014,1.628,.008],[.023,.065,1.616,.016]]
          : style === 'mikage' ? [[-.03,-.049,1.616,.003],[-.021,.005,1.62,-.011],[-.019,.036,1.617,-.004],[.008,.059,1.617,.007]]
          : [[-.03,-.067,1.608,-.013],[-.032,-.036,1.625,.004],[-.014,-.009,1.616,-.006],[-.016,.012,1.615,-.004],[.006,.011,1.63,.011],[.024,.057,1.628,-.004],[.039,.071,1.612,.006]];
        for (const [x,xt,base,b,curl] of wisps) arc(x,xt,base,style==='kaguya'?.0031:.0024,.0105,b,.89,-.48,curl);
      }
    } else {
      // cut level at the brow: nine bundles side by side, each rounded at its end, alternately over and under their neighbours;
      // their ends on a line that dips a little toward the temples, with two places where the brow shows between
      const xs = [-0.0590, -0.0462, -0.0318, -0.0170, -0.0022, 0.0118, 0.0270, 0.0418, 0.0566];
      const ys = [1.6252, 1.6282, 1.6308, 1.6290, 1.6314, 1.6296, 1.6312, 1.6280, 1.6250];
      const ws = [0.0096, 0.0112, 0.0094, 0.0116, 0.0090, 0.0108, 0.0114, 0.0094, 0.0098];
      const up = st.fringeUp || 0;      // (how much higher the line is cut: a face with larger eyes than Kaguya's keeps the same clear space over the lashes)
      const crimson = style === 'crimson';
      const cut = leaf(.895, 1.6, .56);
      const heights = [-.008, .001, .001, -.001, .001, .002, .0045, -.002, -.006];
      const hooks = [-.66, -.44, .25, -.40, .26, .48, .63, -.44, .43];
      xs.forEach((xt, i) => {
        const x1 = xt * .86, h = ys[i] + up + (crimson ? heights[i] : 0);
        const bow = crimson ? -.004 + i*.0013 : 0;
        lay([x1*.45, .03], [[x1*.82, 1.722], [x1*.98+bow, 1.688], [(x1+xt)*.505+bow, 1.658+up*.5], [xt, h]], ws[i], {
          prof: crimson ? (i===0 || i===8 ? SOFT_PROF : i===4 || i===6 ? ROUND_PROF : cut) : ROUND_PROF,
          hook: crimson ? hooks[i] : i % 2 ? .25 : -.2, lift: i % 2 ? .0052 : .0036,
          th: .0044, tint: .5, seg: 20,
        });
      });
      if (crimson) {
        lay([.006,.031], [[.012,1.72],[.018,1.68],[.025,1.65],[.022,1.63]],.0041,{hook:-.62, lift:.008, th:.0025, prof:leaf(.6,1.63,.88)});
        lay([-.019,.03], [[-.041,1.72],[-.051,1.68],[-.056,1.648],[-.058,1.621]],.0032,{hook:-.38, lift:.008, th:.0023});
      }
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
    const lean = UNDER_FRINGE[st.bangs], prof = leaf(.57, 1.58, .76);
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.0126, h = UNDER_JIT[i + 5], yt = (st.bangs === 'naval' ? 1.657 : 1.651) - 0.013 * Math.pow(x / 0.0705, 2) + (h - 0.45) * 0.011;
      if (st.bangs === 'naval' && i % 2) continue;
      const dx = (lean === 0 ? Math.sign(x) : lean) * (st.bangs === 'obsidian' ? .016 : .009) * (.4 + h);
      specs.push({ p: [T(x * 0.45, 0.03, -0.005), F(x, 1.722, 0.0005), F(x, 1.688, 0.001), F(x + dx * 0.5, (1.688 + yt) / 2, 0.0012), F(x + dx, yt, 0.001)], w: st.bangs === 'naval' ? .014 : .0086, th: .0034, tint: .55, seg: 14, prof });
    }
  }
  // --- side bangs: long blades down the temples that turn in towards the cheeks
  for (const m of [1, -1]) specs.push(st.bangs === 'naval' ? {
    p: [T(m * 0.05, 0.012, -0.005), F(m * 0.067, 1.71, 0.002), [m * 0.081, 1.65, 0.043], [m * 0.085, 1.59, 0.048], [m * 0.097, 1.54, 0.035], [m * 0.080, 1.502, 0.045]],
    w: 0.011, th: 0.006, tint: 0.6, shadow: true, seg: 24,
  } : st.sideLong ? {
    // without the hime locks the temple strands come down past the jaw and frame the face
    p: [T(m * 0.05, 0.012, -0.005), F(m * 0.066, 1.712, 0.001), F(m * 0.0735, 1.672, 0.002), [m * 0.0765, 1.632, 0.05], [m * 0.0775, 1.595, 0.053], [m * 0.075, 1.56, 0.056], [m * (m > 0 ? 0.069 : 0.0675), m > 0 ? 1.522 : 1.528, 0.058]],
    w: st.blunt ? 0.0168 : st.silk ? 0.0120 : 0.0125, th: st.silk ? 0.0058 : 0.007, tint: 0.7, shadow: true, seg: 22, prof: st.blunt ? leaf(0.8, 2.0, 0.56) : st.silk ? SOFT_PROF : undefined, dense: st.silk ? 1.8 : 0, hook: st.silk ? [-m * (st.blunt ? 0.35 : 0.6), 0, 0] : null,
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
    // The temple curves into the cheek. A pair of narrower locks follows
    // opposite curves to leave an open sliver of light against the silhouette.
    for (const side of [-1,1]) {
      const strand = (points,w,th,ink) => specs.push({
        p: points.map(([x,y,z]) => [x * side, y, z]), w, th, tint:.98, ink, free:true,
        seg:lite ? 17 : 24, prof:leaf(.19,1.44,.93), n:[.49*side,0,.87],
      });
      const m = side < 0 ? 0 : .009;
      if(style==='kaguya'){
        strand([[.051,1.705,.037],[.071,1.673,.048],[.084,1.633,.049],
          [.083,1.587,.057],[.074,1.543+m,.067],[.057,1.523+m,.063]],.011,.004,.57);
        strand([[.063,1.711,.028],[.073,1.654,.046],[.081,1.62,.063],
          [.080,1.573,.064],[.069,1.527,.071],[.077,1.499+m,.077]],.0031,.0019,.34);
        if(side===1)strand([[.012,1.724,.013],[.028,1.738,.009],[.064,1.726,.031],
          [.092,1.68,.059],[.099,1.639,.052],[.091,1.594,.052]],.0022,.0017,.34);
      }
      if(style==='kaguya')strand([[.047,1.716,.043],[.067,1.684,.067],[.076,1.631,.071],
        [.071,1.600,.075],[.066,1.582-m,.076],[.056,1.570-m,.075]],.0055,.0026,.48);
      else strand([[.047,1.716,.043],[.067,1.684,.067],[.076,1.631,.067],
        [.072,1.600,.070],[.064,1.579-m,.071],[.052,1.568-m,.068]], .0043,.0024,.53);
      strand([[.074,1.691,.038],[.083,1.634,.055],[.078,1.593,.063],
        [.064,1.555,.068],[.066,1.522+m,.067],[.083,1.505+m,.066]], .0045,.0021,.55);
      strand([[.030,1.738,.012],[.074,1.712,.032],[.096,1.661,.033],
        [.106,1.610,.032],[.105,1.575,.042],[.093,1.532+m,.048]], .0027,.0015,.46);
      if (!lite) strand([[.064,1.703,.044],[.086,1.64,.048],[.092,1.594,.056],
        [.088,1.557,.061],[.08,1.536-m,.058],[.081,1.513-m,.051]], .0016,.0013,.42);
    }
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
  if (rivalPortrait(style)) for (const m of [-1,1]) {
    // Two fine sideburns visually link the swept hair to the temple.
    specs.push({
      p:[[m*.077,1.692,.032],[m*.086,1.648,.043],[m*.079,1.616,.048],
        [m*.074,1.591,.045],[m*.068,1.572,.042],[m*.059,1.562,.044]],
      w:.0087, th:.0038, ink:.68, free:true,
      n:[m*.56,0,.83], seg:21, prof:leaf(.54,1.72,.86),
    });
    for (const j of [0,1]) specs.push({
      p:[[m*.083,1.654,.016],[m*.089,1.633,.014], [m*.086,1.61,.012+j*.008],
        [m*.081,1.594+j*.005,.013+j*.01],[m*.077,1.579+j*.008,.020+j*.009]],
      w:j ? .0045 : .0081, th:.003, ink:.68, free:true,
      n:[m*.91,0,.42], seg:15, prof:leaf(.26,1.5,.88),
    });
  }
  if (style === 'crimson') {
    // Her tied hair sweeps up behind each ear and under the ponytail.
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const high = 36 - i*13;
      specs.push({
        p: [D(side*64, high+9,-.005), D(side*92,high,.002),
          D(side*123,high-5,.0035), D(side*148,high*.74+6,.004), D(side*172,high*.55+19,.001)],
        w:.016, th:.0048, tint:.36, ink:.48, seg:20, prof:leaf(.54,1.78,.84),
      });
    }
  }
  const locks = buildLocks(specs, base, headSdf);
  // The locks carry the visible low-preset silhouette; the cap is mostly
  // occluded by them. Spend fewer mobile triangles there while leaving the
  // high/portrait mesh unchanged.
  const capMesh = meshSDF(buildHairCapSDF(st), [-0.125, 1.5, -0.14], [0.125, 1.765, 0.115], lite ? 0.0054 : 0.003);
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
// Two levels of reflection. The broad lobe moves with the eye. Within it,
// small painted reflections break along the growth direction of each lock.
float hairStroke(float u, float v, float k) {
  float cell = floor(u), f = fract(u);
  float a = hash11(cell * 1.31 + 7.0), b = hash11(cell * 2.17 + 3.0);
  float fibres = vnoise(vec2(u * 8.0, cell));
  float split = vnoise(vec2(u * 18.0, 7.0));
  float edge = smoothstep(0.0, 0.16, min(f, 1.0-f));
  float h = k * edge * (0.0024 + 0.0021 * b + 0.0035 * fibres);
  float y = v - k * (0.005 * (a - 0.5) + 0.0035 * (f - 0.5) * (b - 0.3) - 0.003 * fibres * fibres);
  float aa = max(0.00075, fwidth(v) * 0.66);
  float beam = 1.0 - smoothstep(h * 0.20, h + aa, abs(y));
  float fine = 1.0 - smoothstep(0.0004, 0.0012 + aa, abs(y + h + 0.0035*k));
  float broken = mix(1.0, smoothstep(0.35, 0.82, split), 1.0 - smoothstep(0.045, 0.15, fwidth(u)));
  return edge * (0.38 + 0.62 * a) * (beam * (0.48 + 0.52 * broken) + fine * broken * 0.58);
}
// UVs are in the moving lock's frame. Resolve a second fine strand only
// in a close-up, so its glimmer disappears before it can shimmer in play.
vec3 hairSilk(vec3 col, float t, float across, float seed, float light) {
  float side = sin(seed * 3.7 + t * 2.7);
  float f = across + 0.085 * side;
  float detail = 1.0 - smoothstep(0.085, 0.32, fwidth(across));
  float ridge = 1.0 - smoothstep(0.03, 0.54, abs(f - 0.25 * side));
  float seam = smoothstep(0.55, 0.96, abs(across));
  float line = 1.0 - smoothstep(0.008, 0.093, abs(f + 0.44 - 0.13 * side));
  float thread = 1.0 - smoothstep(0.005, 0.048, abs(f + 0.61 - 0.13 * side));
  float shine = ridge * 0.073 + (line * 0.16 + thread * 0.081) * detail;
  float w = smoothstep(0.05, 0.35, t);
  vec3 c = col * (1.0 - 0.19 * seam * w);
  return mix(c, C_HAIR_HI, shine * w * light * (0.70 + 0.30 * sin(t * 8.1 + seed * 2.8)));
}
`;
const HAIR_FACE = FACE_CONTROL_GLSL + /* glsl */`
uniform vec4 uHeadIQ;
uniform float uBrowThru, uHime;
vec3 qrot(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
`;
export function hairUniforms(pal) { const v = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) }); return { C_HAIR: v(pal.hair), C_HAIR_HI: v(pal.hairHi), C_HAIR_IN: v(pal.hairIn), C_HAIR_IN2: v(pal.hairIn2), uHairSilk: { value: pal.hairSilk ? 1 : 0 } }; }
const HAIRCAP_SURF = HAIR_COLORS + HAIR_FACE + /* glsl */`
Surf surface(vec3 p, vec3 N){
  Surf s; s.skin = 0.0; s.spec = 0.0; s.gloss = 20.0; s.emis = vec3(0.0); s.rim = 1.0; s.shadow = 0.0;
  gSelf = 0.29;      // (hair shadowing hair: enough to give the mass its layers, not so much that every strand draws a line)
  float t = vData.x, tint = vData.y, ac = vData.w;
  float ang = atan(p.x, p.z + 0.02);
  float rear = smoothstep(2.83, 3.14, abs(ang));
  // (one broad, soft unevenness of tone and nothing finer: the colour is laid in clean areas, lock by lock)
  float streak = mix(vnoise(vec2(ang * 7.0 + ac * 0.6, p.y * 5.0)), .5, rear);
  vec3 base = C_HAIR * (0.965 + 0.07 * streak);
  base *= 0.95 + 0.1 * smoothstep(1.6, 1.75, p.y);
  // lock tips fade into the inner colour
  float tg = smoothstep(0.55, 1.0, t) * tint * mix(1.0, 0.38, uHairSilk);
  base = mix(base, mix(C_HAIR_IN, C_HAIR_IN2, smoothstep(0.82, 1.0, t)), tg);
  // hime side locks: bright cut ends under a gold cuff
  float sideL = step(0.064, abs(p.x)) * step(0.008, p.z) * step(p.y, 1.6) * uHime;
  float ends = sideL * (1.0 - smoothstep(1.55, 1.568, p.y));
  base = mix(base, mix(C_HAIR_IN, C_HAIR_IN2, 1.0 - smoothstep(1.546, 1.562, p.y)), ends * 0.85);
  float cuff = sideL * (1.0 - smoothstep(0.0056, 0.0062, abs(p.y - ${CUFF_Y.toFixed(4)})));
  hairTones(base);
  // The ring of light round the crown: strokes of light, a lock wide each (hairStroke). It sits a little lower behind, follows
  // the light a little and slides with the eye. On dark hair it is narrower.
  vec3 Vh = normalize(cameraPosition - vW);
  float fair = smoothstep(0.06, 0.55, dot(C_HAIR, vec3(0.3, 0.5, 0.2)));
  vec3 viewH = qrot(uHeadIQ, Vh), lightH = qrot(uHeadIQ, uLightDir);
  float viewShift = viewH.y + lightH.y * 0.42;
  float yc = 1.708 - 0.012 * (1.0 - cos(ang)) - viewShift * 0.017
           + 0.0035 * sin(ang * 4.0 + 0.7) + 0.0024 * sin(ang * 9.0 - 0.4);
  float u = ang * 5.2 + 0.56 * sin(ang * 1.7 + 1.0) + 17.0;
  float wave = p.y - yc + .0022 * sin(ang*6.0) + .0015*ac*ac;
  float ring = hairStroke(u, wave, mix(.88, 1.08, fair)) * (1. - rear);
  float lit = smoothstep(-0.25, 0.3, dot(N, uLightDir));
  float facing = smoothstep(0.02, 0.54, dot(N, Vh));
  float lobe = (p.y - yc + 0.0035) / 0.018;
  float glow = exp(-lobe*lobe);
  float flash = (0.34 + 0.66 * lit) * (0.40 + 0.60 * facing);
  vec3 silk = C_HAIR_HI * mix(vec3(0.89,0.89,1.08),vec3(1.0), fair);
  // The ribbon breaks around curved locks. A smooth penumbra connects
  // the short strokes, with a second, fainter reflection along one edge.
  float brush = mix(vnoise(vec2(ang * 32.0 + 1.4 * ac, p.y * 10.0)), .5, rear);
  float fibre = mix(vnoise(vec2(ang*72. + ac*2.6, p.y*6.)), .5, rear);
  float follow = .5 + .5 * sin(ang * 3. - .58 + .8*viewH.x);
  float width = .002 + .0028*brush + .0019*follow;
  float aa = max(.00056, .67 * fwidth(wave));
  float edge = abs(wave+.0021*(fibre-.5));
  float ribbon = 1. - smoothstep(width-aa, width+.002+aa, edge);
  float cut = 1. - smoothstep(.0004, .0012+aa, abs(wave+.0088+.0021*brush));
  float stroke = ring * (.47+.35*follow) + ribbon * (.086+.25*brush) + cut * .18 * fibre;
  float strength = (.075+.16*brush)*glow + stroke * mix(.94,1.,fair);
  base = mix(base, silk, clamp(strength, 0., 1.) * flash);
  base += vec3(.074,.066,.184) * smoothstep(.26,.97,1.-dot(N,Vh))*(.52+.46*brush);
  base = hairSilk(base, t, ac, (1.-rear)*ang*2.8+tint, .44 + .72*flash);
  #ifdef LUNAR_FACE
  // A second narrow, interrupted lobe skims the area above the
  // temples. Adjacent strokes travel with the lock and its underlayer.
  float slope=wave-.006*ac*ac+.0015*sin(ang*9.);
  float keyArc=1.-smoothstep(.0008,.0046+aa,abs(slope-.011));
  float sheen=smoothstep(.31,.76,brush)*smoothstep(.1,.62,facing);
  float bevel=1.-smoothstep(.02,.085+fwidth(ac),abs(ac+.39+.08*sin(11.*t)));
  float fall=smoothstep(.12,.43,t)*(1.-smoothstep(.72,1.,t));
  float luster=keyArc*sheen*.4+.113*bevel*fall+.08*stroke;
  base=mix(base,silk,luster*(.56+.44*lit));
  base=mix(base,C_HAIR_IN,.096*fall*(.26+.74*brush));
  // The edge of each taper picks up the light scattered by its neighbours.
  float tips=smoothstep(.63,.97,t);
  float veil=smoothstep(.37,.86,-ac)*fall;
  base=mix(base,silk,(.039*tips+.084*veil)*(.41+.59*lit)*(.29+.91*tint));
  #endif
  float mass=smoothstep(1.574,1.727,p.y);
  base += vec3(.034,.03,.093) * mass * (1.-fair);
  // Tinted interior lines stay close to the local colour at the roots.
  // The outer silhouette and tips retain a darker edge.
  float roots = 1.-smoothstep(.22,.79,t);
  gLine = mix(gLine, base, (.29+.56*roots)*smoothstep(.018,.14,t));
  #ifdef LUNAR_FACE
  gLine=mix(gLine,base,.18+.48*roots);
  #endif
  gShadeCol = mix(gShadeCol,base,.20+.23*mass);
  gLit = smoothstep(-.06,.048,dot(N,uLightDir)+.19*ring);
  s.shadow = .25 * ring;
  // inner colour on undersides
  float under = (1. - smoothstep(-.75, -.2, N.y)) * step(1.52, p.y);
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
  float nearFront = smoothstep(.32, .90, -rd.z);
  #ifdef LUNAR_FACE
    nearFront*=.46;
  #endif
  return mix(col, inkc, ink * uBrowThru * nearFront);
}
`;

export function buildHeroineHairCap(rig, pal, opt = {}) {
  const style = portraitStyle(pal, opt.style);
  const hd = hairData(style, !!opt.lite);
  const geo = shareGeo(hd.geo);
  // the face's own uniform objects are shared, so the tile and the head rotation stay in step
  const fu = opt.face, fringe = (hairStyle(style).silk || rivalPortrait(style)) ? fu.uFringe.value : null;
  const lunar = lunarFace(pal, style);
  const set = makeToonSet(HAIRCAP_SURF, { defines:lunar?{LUNAR_FACE:1}:rivalPortrait(style)?{DUEL_FACE:1}:{},post: true, vertexDeform: fringe ? FRINGE_VERTEX : undefined, uniforms: Object.assign(hairUniforms(pal), { uFringe: fu.uFringe, uFaceManual: fu.uFaceManual, uFaceControl: fu.uFaceControl, uEyeSize: fu.uEyeSize, uEyeOffset: fu.uEyeOffset, uEyeMask: fu.uEyeMask, uEyeTile: fu.uEyeTile, uHeadIQ: fu.uHeadIQ, uBrowThru: { value: opt.browThru !== undefined ? opt.browThru : 0.6 }, uHime: { value: hairStyle(style).hime } }), aData: true, sNormal: true });
  set.uniforms.uOutlineW.value = lunar ? .00103 : .00070;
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
  return { mesh: m, set, ahoge, fringe };
}
