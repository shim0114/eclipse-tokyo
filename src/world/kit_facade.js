// Realistic city kit — building facades.
// Every building is one instance of a unit box. The fragment shader lays out floors and bays in metres, recesses the
// glazing behind the wall face (parallax), looks into furnished rooms behind the glass (interior mapping on a small
// atlas of painted rooms), reflects the street in the panes, and puts a row of shopfronts from the district's shop atlas
// on the ground floor of the faces that look at the street.
import { KU, KIT_GLSL, registerMat, hex3 } from './realkit.js';
import { mkCanvas, texFrom, cached, sz, texTile, texConcrete, texPanel, texBrick, texPlaster, texWood } from './realtex.js';
import { rng } from './common.js';

// ------------------------------------------------------------------ rooms atlas (4 x 2 one-point-perspective rooms, back wall = central half)
function paintRoom(x, S, type, R) {
  const P = (px, py, t) => [S / 2 + px * (S / 2) / (1 + t), S / 2 - py * (S / 2) / (1 + t)];
  const poly = (pts, fill) => { x.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1], p[2]); if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); }); x.closePath(); x.fillStyle = fill; x.fill(); };
  const sh = (c, k) => { const v = c.map((q) => Math.max(0, Math.min(255, Math.round(q * k)))); return `rgb(${v[0]},${v[1]},${v[2]})`; };
  // axis-aligned box in room space: x -1..1 (left..right), y -1..1 (floor..ceiling), t 0..1 (window..back wall)
  const box = (x0, x1, y0, y1, t0, t1, c) => {
    if (x0 > 0) poly([[x0, y0, t0], [x0, y0, t1], [x0, y1, t1], [x0, y1, t0]], sh(c, 0.62));
    if (x1 < 0) poly([[x1, y0, t0], [x1, y0, t1], [x1, y1, t1], [x1, y1, t0]], sh(c, 0.62));
    if (y1 < 0) poly([[x0, y1, t0], [x1, y1, t0], [x1, y1, t1], [x0, y1, t1]], sh(c, 1.12));
    if (y0 > 0) poly([[x0, y0, t0], [x1, y0, t0], [x1, y0, t1], [x0, y0, t1]], sh(c, 0.5));
    poly([[x0, y0, t0], [x1, y0, t0], [x1, y1, t0], [x0, y1, t0]], sh(c, 0.85));
  };
  const shell = (wall, floor, ceil, fall = 0.75) => {
    // walls get darker towards the floor, the ceiling carries the light
    const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, sh(wall, 1.05)); g.addColorStop(1, sh(wall, fall));
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    poly([[-1, 1, 0], [1, 1, 0], [1, 1, 1], [-1, 1, 1]], sh(ceil, 1));
    poly([[-1, -1, 0], [1, -1, 0], [1, -1, 1], [-1, -1, 1]], sh(floor, 1));
    poly([[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], sh(wall, 0.92));
    // corner shading
    for (const sx of [-1, 1]) { const a = P(sx, 0, 1), g2 = x.createLinearGradient(a[0], 0, a[0] + sx * S * 0.07, 0); g2.addColorStop(0, 'rgba(0,0,0,0.22)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g2; x.fillRect(Math.min(a[0], a[0] + sx * S * 0.07), 0, S * 0.07, S); }
  };
  const panels = (rows, cols, c, t0 = 0.12, t1 = 0.9) => { for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const ta = t0 + (t1 - t0) * (i + 0.2) / rows, tb = t0 + (t1 - t0) * (i + 0.8) / rows, xa = -0.9 + 1.8 * (j + 0.2) / cols, xb = -0.9 + 1.8 * (j + 0.8) / cols; poly([[xa, 0.995, ta], [xb, 0.995, ta], [xb, 0.995, tb], [xa, 0.995, tb]], c); } };
  const rnd = (a, b) => a + R() * (b - a);
  if (type === 0 || type === 1) {           // offices
    shell(type ? [212, 214, 208] : [226, 228, 232], type ? [70, 78, 92] : [92, 96, 104], [236, 238, 240]);
    panels(3, 2, '#ffffff');
    // back wall: cabinets, a whiteboard, a door
    box(-0.95, -0.35, -1, 0.1, 0.9, 1, [150, 152, 158]); poly([[-0.2, -0.2, 1], [0.55, -0.2, 1], [0.55, 0.45, 1], [-0.2, 0.45, 1]], '#f4f6f4');
    poly([[0.66, -1, 1], [0.93, -1, 1], [0.93, 0.35, 1], [0.66, 0.35, 1]], type ? '#6b5a48' : '#8a8f98');
    // desks with screens
    for (let i = 0; i < 3; i++) { const t = 0.2 + i * 0.25, xo = type ? -0.75 + i * 0.1 : -0.8; box(xo, xo + 0.75, -1, -0.42, t, t + 0.14, [176, 170, 160]); box(xo + 0.15, xo + 0.42, -0.42, -0.1, t + 0.04, t + 0.06, [40, 44, 52]);
      const a = P(xo + 0.17, -0.13, t + 0.04), b = P(xo + 0.4, -0.38, t + 0.04); x.fillStyle = i % 2 ? '#bfe0ff' : '#e8f2ff'; x.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
      box(0.25, 0.9, -1, -0.42, t + 0.05, t + 0.19, [168, 164, 158]); box(0.45, 0.6, -1, -0.15, t + 0.2, t + 0.23, [36, 38, 46]); }
    if (type) { box(-0.1, 0.12, -1, 0.2, 0.55, 0.6, [60, 110, 70]); }
  } else if (type === 2) {                  // shop floor: shelving packed with boxes
    shell([232, 228, 218], [150, 140, 122], [240, 238, 232]);
    panels(4, 1, '#fffdf2', 0.08, 0.95);
    const stock = (x0, x1, y0, y1, t) => { for (let r = 0; r < 4; r++) { const ya = y0 + (y1 - y0) * r / 4, yb = y0 + (y1 - y0) * (r + 0.82) / 4; let xx = x0; while (xx < x1 - 0.02) { const w = rnd(0.05, 0.14), q = P(xx, yb, t), q2 = P(Math.min(x1, xx + w), ya, t); x.fillStyle = `hsl(${Math.floor(R() * 360)},${Math.floor(rnd(45, 85))}%,${Math.floor(rnd(42, 70))}%)`; x.fillRect(q[0], q[1], q2[0] - q[0] - 0.5, q2[1] - q[1]); xx += w; } } };
    box(-0.98, 0.98, -1, 0.5, 0.93, 1, [120, 112, 100]); stock(-0.95, 0.95, -0.95, 0.5, 0.93);
    for (const s of [-1, 1]) { box(s > 0 ? 0.82 : -1, s > 0 ? 1 : -0.82, -1, 0.3, 0.15, 0.85, [128, 120, 108]); }
    box(-0.4, 0.4, -1, -0.15, 0.3, 0.62, [136, 128, 114]); stock(-0.38, 0.38, -0.95, -0.15, 0.3);
    box(-0.4, 0.4, 0.55, 0.8, 0.28, 0.3, [200, 40, 50]);
  } else if (type === 3) {                  // flat: warm lamp, sofa, television
    shell([222, 200, 168], [112, 80, 52], [228, 214, 190], 0.6);
    const l = P(0.1, 0.8, 0.5), g = x.createRadialGradient(l[0], l[1], 2, l[0], l[1], S * 0.42); g.addColorStop(0, 'rgba(255,236,190,0.95)'); g.addColorStop(1, 'rgba(255,220,160,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S);
    box(-0.9, -0.1, -1, -0.55, 0.62, 0.9, [96, 104, 132]); box(-0.9, -0.1, -0.55, -0.25, 0.84, 0.9, [86, 94, 122]);
    box(0.35, 0.9, -1, -0.6, 0.86, 0.98, [70, 52, 40]); poly([[0.4, -0.55, 0.86], [0.86, -0.55, 0.86], [0.86, -0.12, 0.86], [0.4, -0.12, 0.86]], '#9fd0ff');
    poly([[-0.75, 0.0, 1], [-0.25, 0.0, 1], [-0.25, 0.5, 1], [-0.75, 0.5, 1]], '#c9b08a'); box(0.55, 0.8, -1, 0.35, 0.3, 0.42, [164, 130, 92]);
    // a curtain half drawn just behind the glass
    x.fillStyle = 'rgba(214,190,160,0.92)'; x.fillRect(0, 0, S * 0.3, S); for (let i = 0; i < 7; i++) { x.fillStyle = 'rgba(120,96,70,0.25)'; x.fillRect(i * S * 0.045, 0, S * 0.012, S); }
  } else if (type === 4) {                  // stock room: cartons under a bare tube
    shell([168, 166, 158], [84, 84, 80], [150, 150, 146], 0.6);
    panels(1, 1, '#f2f6ff', 0.3, 0.6);
    for (let i = 0; i < 9; i++) { const xa = rnd(-1, 0.6), t = rnd(0.25, 0.85), w = rnd(0.25, 0.5), h = rnd(0.25, 0.9); box(xa, xa + w, -1, -1 + h, t, t + 0.12, [rnd(150, 190), rnd(120, 150), rnd(80, 100)]); }
    box(-1, -0.7, -1, 0.6, 0.1, 0.9, [110, 116, 124]);
  } else if (type === 5) {                  // eatery: timber, counter, paper lamps
    shell([196, 160, 110], [70, 50, 36], [120, 90, 60], 0.55);
    for (let i = 0; i < 3; i++) { const l = P(-0.6 + i * 0.6, 0.45, 0.45), g = x.createRadialGradient(l[0], l[1], 1, l[0], l[1], S * 0.2); g.addColorStop(0, 'rgba(255,214,150,1)'); g.addColorStop(0.25, 'rgba(255,190,110,0.6)'); g.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); }
    box(-1, 1, -1, -0.35, 0.72, 0.8, [120, 80, 50]); for (let i = 0; i < 6; i++) { const q = P(-0.85 + i * 0.32, 0.25, 1), q2 = P(-0.65 + i * 0.32, -0.2, 1); x.fillStyle = `hsl(${20 + i * 9},55%,${40 + (i % 3) * 9}%)`; x.fillRect(q[0], q[1], q2[0] - q[0], q2[1] - q[1]); }
    for (let i = 0; i < 2; i++) box(-0.8 + i * 0.95, -0.25 + i * 0.95, -1, -0.5, 0.2, 0.45, [110, 74, 46]);
    x.fillStyle = 'rgba(40,36,90,0.85)'; x.fillRect(0, 0, S, S * 0.16); x.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 4; i++) x.fillRect(S * (0.08 + i * 0.25), S * 0.03, S * 0.09, S * 0.09);
  } else if (type === 6) {                  // karaoke box / bar: dark, coloured strips
    shell([46, 30, 60], [26, 20, 34], [30, 22, 40], 0.7);
    poly([[-1, 0.86, 0], [1, 0.86, 0], [1, 0.86, 1], [-1, 0.86, 1]], 'rgba(0,0,0,0)');
    for (const [yy, c] of [[0.9, '#ff3fb4'], [-0.9, '#3fd0ff']]) { for (const sx of [-1, 1]) poly([[sx * 0.995, yy - 0.05, 0], [sx * 0.995, yy + 0.05, 0], [sx * 0.995, yy + 0.05, 1], [sx * 0.995, yy - 0.05, 1]], c); poly([[-1, yy - 0.05, 0.995], [1, yy - 0.05, 0.995], [1, yy + 0.05, 0.995], [-1, yy + 0.05, 0.995]], c); }
    poly([[-0.5, -0.2, 1], [0.5, -0.2, 1], [0.5, 0.5, 1], [-0.5, 0.5, 1]], '#7fb4ff'); box(-0.95, 0.95, -1, -0.5, 0.55, 0.8, [90, 40, 70]);
    const l = P(0, 0.2, 0.6), g = x.createRadialGradient(l[0], l[1], 2, l[0], l[1], S * 0.45); g.addColorStop(0, 'rgba(255,90,200,0.4)'); g.addColorStop(1, 'rgba(60,160,255,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S);
  } else {                                  // stair hall: bare, an exit sign
    shell([186, 188, 184], [100, 102, 104], [200, 202, 200], 0.7);
    panels(2, 1, '#f4f8ff', 0.2, 0.8);
    poly([[-0.3, -1, 1], [0.25, -1, 1], [0.25, 0.4, 1], [-0.3, 0.4, 1]], '#7d8590'); poly([[-0.2, 0.5, 1], [0.15, 0.5, 1], [0.15, 0.68, 1], [-0.2, 0.68, 1]], '#3dff8a');
    for (let i = 0; i < 6; i++) box(0.3, 1, -1, -1 + (i + 1) * 0.16, 0.3 + i * 0.1, 0.4 + i * 0.1, [150, 150, 148]);
    box(-0.95, -0.8, -0.9, -0.4, 0.5, 0.56, [200, 40, 40]);
  }
  // glass grime and a soft vignette so the window frame reads against the room
  const v = x.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.35)'); x.fillStyle = v; x.fillRect(0, 0, S, S);
}
export function texRooms() {
  return cached('rooms', () => {
    const S = sz(256, 64), c = mkCanvas(S * 4, S * 2), x = c.getContext('2d'), R = rng(5150);
    for (let i = 0; i < 8; i++) { x.save(); x.translate((i % 4) * S, Math.floor(i / 4) * S); x.beginPath(); x.rect(0, 0, S, S); x.clip(); paintRoom(x, S, i, R); x.restore(); }
    return texFrom(c, { repeat: false, aniso: 2 });
  });
}

// ------------------------------------------------------------------ facade shader
const FACADE_VERT = /* glsl */`
attribute vec3 aDim; attribute vec4 aSty; attribute vec4 aTint; attribute vec4 aGlow; attribute vec4 aWin;
varying vec3 vL; varying vec3 vNl; varying vec3 vW; varying vec3 vDim; varying vec4 vSty; varying vec4 vTint; varying vec4 vGlow; varying vec4 vWin; varying vec2 vRot;
void main(){
  vL = position * aDim; vNl = normal; vDim = aDim; vSty = aSty; vTint = aTint; vGlow = aGlow; vWin = aWin;
  vec3 c0 = instanceMatrix[0].xyz; vRot = vec2(c0.x, -c0.z) / max(length(c0), 1e-5);
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FACADE_FRAG = /* glsl */`
precision highp float;
varying vec3 vL; varying vec3 vNl; varying vec3 vW; varying vec3 vDim; varying vec4 vSty; varying vec4 vTint; varying vec4 vGlow; varying vec4 vWin; varying vec2 vRot;
uniform sampler2D tClad, tRooms, tShop;
uniform vec4 uClad;      // x: repeats per metre, y: normal strength, z/w: panel joint grid in metres (0 = none)
uniform vec4 uShop;      // x: shop bay width (m), y: atlas columns, z: atlas rows, w: number of shops in the atlas
uniform vec4 uFac;       // x: shop emissive gain, y: room emissive gain, z: coloured window film amount, w: frame tone (0 dark .. 1 aluminium)
${KIT_GLSL}
vec3 rotY(vec3 v, vec2 r){ return vec3(r.x * v.x + r.y * v.z, v.y, -r.y * v.x + r.x * v.z); }
float rectM(vec2 q, vec2 lo, vec2 hi, vec2 aa){ vec2 a = smoothstep(lo - aa, lo + aa, q) * (1.0 - smoothstep(hi - aa, hi + aa, q)); return a.x * a.y; }
void main(){
  // Per-instance values arrive through the interpolator and wobble in their last bits; anything that feeds floor() or a
  // hash is snapped back to the grid it was authored on, otherwise layouts flicker from pixel to pixel.
  vec3 dimQ = floor(vDim * 32.0 + 0.5) / 32.0;
  vec3 Nl = normalize(vNl);
  float isRoof = step(0.5, abs(Nl.y));
  vec3 Nf = mix(Nl, vec3(0.0, 0.0, 1.0), isRoof);
  vec3 Tl = cross(vec3(0.0, 1.0, 0.0), Nf);
  float fw = abs(Nf.x) > 0.5 ? dimQ.z : dimQ.x;
  float u = dot(vL, Tl) + fw * 0.5, v = vL.y, H = dimQ.y;
  vec3 Tw = rotY(Tl, vRot), Nw = mix(rotY(Nf, vRot), vec3(0.0, 1.0, 0.0), isRoof);
  vec3 Vv = cameraPosition - vW; float dist = length(Vv); vec3 V = Vv / dist;
  vec3 Vt = vec3(dot(V, Tw), V.y, dot(V, rotY(Nf, vRot)));
  float sd = floor(vSty.x + 0.5), fh = floor(vSty.y * 64.0 + 0.5) / 64.0, bw = floor(vSty.z * 64.0 + 0.5) / 64.0, gf = floor(vTint.a * 64.0 + 0.5) / 64.0;
  float fronts = floor(vGlow.a + 0.5);
  // ---- floors and bays (metres)
  float pier = 0.45;
  float nb = max(1.0, floor((fw - 2.0 * pier) / bw + 0.513)), bwA = (fw - 2.0 * pier) / nb;
  float ub = u - pier, bi = floor(ub / bwA), bu = ub - bi * bwA;
  float vv = v - gf, fi = floor(vv / fh), fv = vv - fi * fh;
  float nf = floor((H - gf - 0.9) / fh + 0.013);
  float inWin = step(0.0, ub) * step(ub, bwA * nb) * step(0.0, vv) * step(fi, nf - 0.5) * step(0.05, vWin.x) * (1.0 - isRoof);
  float ww = bwA * vWin.x, wh = fh * vWin.y;
  vec2 lo = vec2((bwA - ww) * 0.5, (fh - wh) * 0.42), hi = lo + vec2(ww, wh);
  vec2 aa = fwidth(vec2(u, v)) * 0.8 + 1e-4;
  vec2 cell = vec2(bu, fv);
  float open = rectM(cell, lo, hi, aa) * inWin;
  // ---- cladding
  vec2 cuv = mix(vec2(u, v), vL.xz, isRoof) * uClad.x;
  #ifdef FAR
    vec4 Dc = vec4(0.5, 0.5, 0.5, 0.6);
  #else
    vec4 Dc = texture2D(tClad, cuv);
  #endif
  vec2 nxy = (Dc.rg * 2.0 - 1.0) * uClad.y;
  vec3 Nc = normalize(Nw + Tw * nxy.x + vec3(0.0, nxy.y, 0.0) * (1.0 - isRoof));
  vec3 alb = toLin(vTint.rgb) * (Dc.b * 2.0);
  float rough = Dc.a;
  float lodK = 1.0 - smoothstep(0.02, 0.09, max(aa.x, aa.y));
  float jx = uClad.z > 0.0 ? abs(fract(u / uClad.z + 0.5) - 0.5) * uClad.z : 1.0, jy = uClad.w > 0.0 ? abs(fract(v / uClad.w + 0.5) - 0.5) * uClad.w : 1.0;
  alb *= 1.0 - 0.55 * (1.0 - smoothstep(0.006, 0.006 + aa.x * 1.5, min(jx, jy))) * lodK * (1.0 - isRoof);
  // slab edge at every floor, coping on top, wet splash zone at the pavement, weeping under the sills
  float slab = (1.0 - smoothstep(0.03, 0.03 + aa.y * 1.5, abs(fv - 0.02))) * step(0.0, vv) * lodK * (1.0 - isRoof);
  alb *= 1.0 - 0.35 * slab;
  float cop = smoothstep(H - 0.16, H - 0.14, v) * (1.0 - isRoof);
  alb = mix(alb, vec3(0.2, 0.21, 0.22), cop * 0.8);
  alb *= 1.0 - 0.45 * exp(-v * 0.9) * (1.0 - isRoof);
  float under = inWin * step(lo.x - 0.05, bu) * step(bu, hi.x + 0.05) * smoothstep(lo.y - 1.0, lo.y, fv) * step(fv, lo.y);
  alb *= 1.0 - 0.3 * under * (0.3 + 1.4 * Dc.b);
  alb *= 0.82 + 0.18 * smoothstep(0.0, 5.0, H - v);
  alb = mix(alb, vec3(0.03, 0.032, 0.035) * (Dc.b * 2.0), isRoof);
  float wetK = uWet * mix(0.55, 1.0, isRoof);
  alb *= mix(1.0, 0.76, wetK * rough);
  rough = mix(rough, rough * 0.58, wetK);
  // ---- the glazing sits back from the wall face; behind it, rooms
  float rec = vSty.w;
  vec2 cr = cell - Vt.xy / max(Vt.z, 0.12) * rec;
  float onGlass = rectM(cr, lo, hi, aa);
  float nr = max(1.0, floor(ww / (wh * 1.5) + 0.513)), rw = max(ww / nr, 0.05);
  float rx = (cr.x - lo.x) / rw, ri = floor(rx);
  vec2 ruv = vec2(rx - ri, (cr.y - lo.y) / max(wh, 0.05));
  float pwid = rw / (rw > 1.7 ? 2.0 : 1.0), px = mod(cr.x - lo.x, pwid);
  float ft = 0.045;
  float frame = 1.0 - rectM(cr, lo + ft, hi - ft, aa);
  frame = max(frame, 1.0 - smoothstep(ft * 0.5 - aa.x, ft * 0.5 + aa.x, min(px, pwid - px)));
  frame = max(frame, step(0.5, kHash(sd * 3.7)) * (1.0 - smoothstep(ft * 0.5 - aa.y, ft * 0.5 + aa.y, abs(cr.y - lo.y - wh * 0.72))));
  frame *= lodK;
  vec2 rid = vec2(ri + bi * 17.0, fi) + sd;
  #ifdef INTERIOR
    vec3 pos = vec3(ruv * 2.0 - 1.0, -1.0);
    vec3 dir = vec3(-Vt.xy, max(Vt.z, 0.02));
    dir.xy += step(abs(dir.xy), vec2(1e-4)) * 2e-4;
    vec3 idr = 1.0 / dir;
    vec3 k3 = abs(idr) - pos * idr;
    pos += min(min(k3.x, k3.y), k3.z) * dir;
    float zr = clamp(pos.z * 0.5 + 0.5, 0.0, 1.0);
    vec2 iuv = pos.xy / (1.0 + zr) * 0.5 + 0.5;
  #else
    vec2 iuv = ruv * 0.5 + 0.25;
  #endif
  if (kHash2(rid + 3.3) > 0.5) iuv.x = 1.0 - iuv.x;
  iuv = clamp(iuv, 0.006, 0.994);
  float rIdx = floor(kHash2(rid * 1.31 + 7.0) * 7.999);
  #ifdef FAR
    vec3 room = vec3(0.45);
  #else
    vec3 room = toLin(texture2D(tRooms, (vec2(mod(rIdx, 4.0), 1.0 - floor(rIdx / 4.0)) + iuv) / vec2(4.0, 2.0)).rgb);
  #endif
  // who is still at work: whole floors, then single rooms
  float flit = step(kHash(fi * 7.31 + sd * 1.7), vWin.z);
  float lit = step(kHash2(rid * 2.17 + 1.0), mix(0.07, 0.9, flit));
  vec3 lcol = mix(vec3(0.74, 0.87, 1.0), vec3(1.0, 0.72, 0.42), step(kHash(fi * 3.11 + sd * 0.37), vWin.w));
  lcol = mix(lcol, vec3(0.86, 1.0, 0.8), step(0.84, kHash(fi * 5.3 + sd)));
  float bright = (0.45 + 0.8 * kHash2(rid * 0.77 + 5.0)) * uFac.y;
  vec3 inside = room * (lcol * (bright * lit) + 0.01);
  // blinds lowered part-way in a third of the rooms, coloured film in a few
  float bcov = step(0.7, kHash2(rid * 1.93 + 11.0)) * (0.15 + 0.85 * kHash2(rid * 3.1 + 2.0));
  float blind = smoothstep(1.0 - bcov - 0.02, 1.0 - bcov + 0.02, ruv.y) * step(0.01, bcov);
  float slat = 0.82 + 0.18 * sin(cr.y * 105.0) * lodK;
  inside = mix(inside, vec3(0.5, 0.47, 0.42) * slat * (lcol * (bright * lit * 0.42) + 0.012), blind);
  float film = step(1.0 - 0.1 * uFac.z, kHash2(rid * 4.3 + 9.0));
  vec3 fcol = 0.5 + 0.38 * cos(6.2832 * (kHash2(rid + 20.0) + vec3(0.0, 0.33, 0.67)));
  inside = mix(inside, fcol * fcol * (0.42 * lit * bright + 0.012), film * 0.8);
  // ---- light
  float skyVis = mix(0.4, 1.0, max(isRoof, smoothstep(0.0, 30.0, v)));
  vec3 E = kitAmbient(Nc) * skyVis + kitLights(vW, Nc, 0.3) + vGlow.rgb * exp(-v / 7.0) * (1.0 - isRoof);
  float isGlass = open * onGlass * (1.0 - frame);
  vec3 Ng = normalize(Nw + Tw * ((kHash2(rid + 31.0) - 0.5) * 0.04) + vec3(0.0, (kHash2(rid + 47.0) - 0.5) * 0.04, 0.0));
  vec3 Nr = normalize(mix(Nc, Ng, isGlass));
  float rr = mix(rough, 0.1, isGlass);
  #ifdef FAR
    vec3 env = toLin(kitSky(reflect(-V, Nr))) * 1.5;
  #else
    vec3 env = kitEnv(reflect(-V, Nr), rr);
  #endif
  float fres = pow(clamp(1.0 - dot(Nr, V), 0.0, 1.0), 5.0);
  float Fc = 0.04 + (max(1.0 - rough, 0.04) - 0.04) * fres, Fg = 0.07 + 0.93 * fres;
  vec3 wallLin = alb * E + env * Fc * (0.3 + 0.7 * skyVis);
  vec3 frameLin = mix(vec3(0.03, 0.03, 0.035), vec3(0.42, 0.44, 0.46), uFac.w * step(0.4, kHash(sd * 9.1))) * (E + env * 0.2);
  vec3 winLin = mix(inside * (1.0 - Fg) + env * Fg, frameLin, frame);
  float sill = step(cr.y, lo.y);
  vec3 upper = mix(wallLin, mix(wallLin * mix(0.36, 0.9, sill), winLin, onGlass), open);
  // windows smaller than a few pixels: fall back to their average so distant facades do not sparkle
  float lodW = smoothstep(0.22, 0.5, max(aa.x / bwA, aa.y / fh));
  upper = mix(upper, mix(wallLin, lcol * (vWin.z * 0.22 * uFac.y) + env * 0.1, vWin.x * vWin.y * inWin), lodW);
  // ---- ground floor: shopfronts on the street faces
  float faceBit = Nf.z > 0.5 ? 1.0 : (Nf.z < -0.5 ? 2.0 : (Nf.x > 0.5 ? 4.0 : 8.0));
  float isFront = mod(floor(fronts / faceBit + 0.01), 2.0) * (1.0 - isRoof);
  float ns = max(1.0, floor(fw / uShop.x + 0.513)), sw = fw / ns, si = floor(u / sw), su = u / sw - si, sv = clamp(v / max(gf, 0.1), 0.0, 1.0);
  float ci = floor(kHash2(vec2(si * 3.1 + faceBit, sd)) * (uShop.w - 0.001));
  #ifdef FAR
    vec4 Sh = vec4(0.3, 0.3, 0.3, 0.2);
  #else
    vec4 Sh = texture2D(tShop, vec2((mod(ci, uShop.y) + su) / uShop.y, 1.0 - (floor(ci / uShop.y) + 1.0 - sv) / uShop.z));
  #endif
  float inShop = step(abs(su - 0.5), 0.5 - 0.26 / sw) * isFront;
  vec3 shopLin = toLin(Sh.rgb) * (E + Sh.a * uFac.x) + env * 0.02;
  vec3 lower = mix(wallLin * 0.92, shopLin, inShop);
  vec3 lin = mix(upper, lower, step(v, gf) * (1.0 - isRoof));
  gl_FragColor = vec4(kitFog(kitTone(lin), vW), 1.0);
}`;

const CLADS = {
  tile: { tex: texTile, nrm: 0.55, joint: [0, 0] },
  concrete: { tex: texConcrete, nrm: 0.4, joint: [1.8, 0.9] },
  panel: { tex: texPanel, nrm: 0.3, joint: [1.2, 1.2] },
  brick: { tex: texBrick, nrm: 0.6, joint: [0, 0] },
  plaster: { tex: texPlaster, nrm: 0.4, joint: [0, 0] },
  wood: { tex: texWood, nrm: 0.7, joint: [0, 0] },
};
let boxGeo = null;
function unitBox() { if (!boxGeo) { boxGeo = new THREE.BoxGeometry(1, 1, 1); boxGeo.translate(0, 0.5, 0); } return boxGeo; }

export class FacadeSet {
  constructor(kit) { this.kit = kit; this.list = []; this.meshes = []; }
  // b: { x, z, w, d, h, rot, clad, tint, floorH, bayW, winW, winH, recess, lit, warm, gf, fronts (bits 1:+z 2:-z 4:+x 8:-x), glow [r,g,b] linear, seed, far }
  add(b) {
    const R = this.kit.R;
    const o = Object.assign({ rot: 0, y: 0, clad: 'tile', tint: 0x8a8884, floorH: 3.4, bayW: 3.2, winW: 0.62, winH: 0.52, recess: 0.16, lit: 0.45, warm: 0.3, gf: 0, fronts: 0, glow: [0, 0, 0], seed: Math.floor(R() * 900) + 1, far: false }, b);
    // snap to the grids the shader quantises to (see FACADE_FRAG)
    const q = (v, n) => Math.round(v * n) / n;
    o.w = q(o.w, 32); o.h = q(o.h, 32); o.d = q(o.d, 32); o.floorH = q(o.floorH, 64); o.bayW = q(o.bayW, 64); o.gf = q(o.gf, 64); o.seed = Math.round(o.seed);
    this.list.push(o); return o;
  }
  build(root, o = {}) {
    const groups = {};
    for (const b of this.list) { const k = (b.far ? 'far:' : '') + b.clad; (groups[k] = groups[k] || []).push(b); }
    const rooms = texRooms();
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (const key in groups) {
      const list = groups[key].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)), n = list.length, far = key.indexOf('far:') === 0, C = CLADS[list[0].clad] || CLADS.tile;
      const clad = C.tex();
      const mat = registerMat(new THREE.ShaderMaterial({
        uniforms: Object.assign({}, KU, { tClad: { value: clad }, tRooms: { value: rooms }, tShop: { value: o.shop ? o.shop.tex : null },
          uClad: { value: new THREE.Vector4(1 / clad.userData.size, C.nrm, C.joint[0], C.joint[1]) },
          uShop: { value: new THREE.Vector4(o.shop ? o.shop.bay : 6.4, o.shop ? o.shop.cols : 1, o.shop ? o.shop.rows : 1, o.shop ? o.shop.count : 1) },
          uFac: { value: new THREE.Vector4(o.shopEmis !== undefined ? o.shopEmis : 2.2, o.roomEmis !== undefined ? o.roomEmis : 1.6, o.film !== undefined ? o.film : 1, o.frame !== undefined ? o.frame : 1) } }),
        defines: {}, vertexShader: FACADE_VERT, fragmentShader: FACADE_FRAG, extensions: { derivatives: true },
      }));
      if (far) mat.defines.FAR = 1; else if (this.kit.q.interior) mat.defines.INTERIOR = 1;
      const geo = unitBox().clone();
      const dim = new Float32Array(n * 3), sty = new Float32Array(n * 4), tint = new Float32Array(n * 4), glow = new Float32Array(n * 4), win = new Float32Array(n * 4);
      const mesh = new THREE.InstancedMesh(geo, mat, n);
      list.forEach((b, i) => {
        e.set(0, b.rot, 0); q.setFromEuler(e); m4.compose(p.set(b.x, b.y, b.z), q, s.set(b.w, b.h, b.d)); mesh.setMatrixAt(i, m4);
        dim.set([b.w, b.h, b.d], i * 3); sty.set([b.seed, b.floorH, b.bayW, b.recess], i * 4);
        const t = hex3(b.tint); tint.set([t[0], t[1], t[2], b.gf], i * 4);
        glow.set([b.glow[0], b.glow[1], b.glow[2], b.fronts], i * 4); win.set([b.winW, b.winH, b.lit, b.warm], i * 4);
      });
      geo.setAttribute('aDim', new THREE.InstancedBufferAttribute(dim, 3)); geo.setAttribute('aSty', new THREE.InstancedBufferAttribute(sty, 4));
      geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 4)); geo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(glow, 4)); geo.setAttribute('aWin', new THREE.InstancedBufferAttribute(win, 4));
      mesh.instanceMatrix.needsUpdate = true; mesh.frustumCulled = false; mesh.name = 'facade:' + key;
      root.add(mesh); this.meshes.push({ mesh, mat, far });
    }
  }
  setQuality(q) { for (const m of this.meshes) { if (m.far) continue; if (q.interior) m.mat.defines.INTERIOR = 1; else delete m.mat.defines.INTERIOR; m.mat.needsUpdate = true; } }
}
