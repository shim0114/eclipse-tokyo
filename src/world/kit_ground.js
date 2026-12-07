// Realistic city kit — the ground: a layout painted on canvas (surface colour, road markings, puddle heights) under tiling
// detail materials, a baked light map for the dozens of static lamps and signs, and the planar mirror for the wet street.
import { KU, KIT_GLSL, registerMat } from './realkit.js';
import { mkCanvas, noiseCanvas, texAsphalt, texPaver, texGrime, TQ } from './realtex.js';

// ------------------------------------------------------------------ layout painter (all drawing is in metres, origin = arena centre, +x right, +z down)
export class GroundPainter {
  constructor(size, res) {
    this.size = size; this.res = res; this.ppm = res / size;
    const mk = () => { const c = mkCanvas(res, res), x = c.getContext('2d'); x.setTransform(this.ppm, 0, 0, this.ppm, res / 2, res / 2); return x; };
    this.A = mk();   // surface colour (display), without road paint
    this.K = mk();   // masks  R: white paint   G: second paint   B: material mix (0 = detail A / asphalt, 1 = detail B / paving)
    this.S = mk();   // surface R: height (water stands where it is low)   G: cleanliness (1 = clean, 0 = black grime / contact shadow)
    const h = size / 2;
    this.A.fillStyle = '#4c4c50'; this.A.fillRect(-h, -h, size, size);
    this.K.fillStyle = '#000'; this.K.fillRect(-h, -h, size, size);
    this.S.fillStyle = 'rgb(255,255,0)'; this.S.fillRect(-h, -h, size, size);
    this._n1 = noiseCanvas(256, 4, 5, 901); this._n2 = noiseCanvas(256, 3, 4, 902);
  }
  // fill a pattern of tileable noise over everything (or the current path) with a composite mode; scaleM = metres per repeat
  noise(ctx, scaleM, mode, alpha = 1, which = 1, tint = null) {
    let src = which === 1 ? this._n1 : this._n2;
    if (tint) {   // keep only some channels of the noise: tint = [r, g, b] flags, the others become white (neutral for multiply)
      const c = mkCanvas(256, 256), x = c.getContext('2d'); x.drawImage(src, 0, 0);
      x.globalCompositeOperation = 'lighter'; x.fillStyle = `rgb(${tint[0] ? 0 : 255},${tint[1] ? 0 : 255},${tint[2] ? 0 : 255})`; x.fillRect(0, 0, 256, 256); src = c;
    }
    const p = ctx.createPattern(src, 'repeat'); const s = scaleM / 256;
    if (p.setTransform) p.setTransform(new DOMMatrix([s, 0, 0, s, 0, 0]));
    ctx.save(); ctx.globalCompositeOperation = mode; ctx.globalAlpha = alpha; ctx.fillStyle = p; const h = this.size / 2; ctx.fillRect(-h, -h, this.size, this.size); ctx.restore();
  }
  // set ONE channel of a mask canvas to `v` (0..1) inside whatever `draw(ctx)` fills or strokes
  chan(ctx, ch, v, draw) {
    const off = ch === 'r' ? '#00ffff' : ch === 'g' ? '#ff00ff' : '#ffff00', n = Math.round(v * 255);
    const on = ch === 'r' ? `rgb(${n},0,0)` : ch === 'g' ? `rgb(0,${n},0)` : `rgb(0,0,${n})`;
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = off; ctx.strokeStyle = off; draw(ctx); ctx.restore();
    if (n > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = on; ctx.strokeStyle = on; draw(ctx); ctx.restore(); }
  }
  // road markings (white = 'r', second colour = 'g')
  paint(draw, ch = 'r', v = 1) { this.chan(this.K, ch, v, draw); }
  // a surface zone: colour it and say which detail material it uses
  zone(draw, color, mat) {
    if (color) { this.A.save(); this.A.fillStyle = color; this.A.strokeStyle = color; draw(this.A); this.A.restore(); }
    if (mat !== undefined) this.chan(this.K, 'b', mat, draw);
  }
  // lower (k < 1) or raise (add > 0) the surface inside draw(): water collects in what was lowered
  lower(draw, k) { const n = Math.round(k * 255); this.S.save(); this.S.globalCompositeOperation = 'multiply'; this.S.fillStyle = `rgb(${n},255,255)`; this.S.strokeStyle = this.S.fillStyle; draw(this.S); this.S.restore(); }
  raise(draw, add) { const n = Math.round(add * 255); this.S.save(); this.S.globalCompositeOperation = 'lighter'; this.S.fillStyle = `rgb(${n},0,0)`; this.S.strokeStyle = this.S.fillStyle; draw(this.S); this.S.restore(); }
  // a soft dip (puddle seed) or bump
  dip(x, z, r, k = 0.6) { const g = this.S.createRadialGradient(x, z, 0, x, z, r), n = Math.round(k * 255); g.addColorStop(0, `rgb(${n},255,255)`); g.addColorStop(1, 'rgb(255,255,255)'); this.S.save(); this.S.globalCompositeOperation = 'multiply'; this.S.fillStyle = g; this.S.fillRect(x - r, z - r, r * 2, r * 2); this.S.restore(); }
  // grime / contact shadow: darkens the albedo through the cleanliness channel
  dirt(draw, k) { const n = Math.round(k * 255); this.S.save(); this.S.globalCompositeOperation = 'multiply'; this.S.fillStyle = `rgb(255,${n},255)`; this.S.strokeStyle = this.S.fillStyle; draw(this.S); this.S.restore(); }
  shadow(x, z, r, k = 0.45) { const g = this.S.createRadialGradient(x, z, r * 0.2, x, z, r), n = Math.round(k * 255); g.addColorStop(0, `rgb(255,${n},255)`); g.addColorStop(1, 'rgb(255,255,255)'); this.S.save(); this.S.globalCompositeOperation = 'multiply'; this.S.fillStyle = g; this.S.fillRect(x - r, z - r, r * 2, r * 2); this.S.restore(); }
  // the contact shadows of everything the kit stood on the ground (kit.contacts: [x, z, radius, darkness, [len, width, ry]?])
  contacts(list) {
    const h = this.size / 2;
    for (const [x, z, r, k, rect] of list) {
      if (Math.abs(x) > h + r || Math.abs(z) > h + r) continue;
      if (rect) this.dirt((c) => { c.save(); c.translate(x, z); c.rotate(-rect[2]); c.fillRect(-rect[0] / 2, -rect[1] / 2, rect[0], rect[1]); c.restore(); }, Math.min(1, k + 0.12));
      this.shadow(x, z, r, k);
    }
  }
  // ---- stock road furniture
  // zebra crossing centred at (x, z): `across` = distance walked (the road's width), `depth` = length of each bar along the
  // traffic; walk = 'x' | 'z' is the direction people cross in
  zebra(x, z, across, depth, walk = 'x', bar = 0.45, gap = 0.45) {
    this.paint((c) => { const n = Math.floor((across + gap) / (bar + gap)); const o = -(n * (bar + gap) - gap) / 2;
      for (let i = 0; i < n; i++) { const t = o + i * (bar + gap); if (walk === 'x') c.fillRect(x + t, z - depth / 2, bar, depth); else c.fillRect(x - depth / 2, z + t, depth, bar); } });
  }
  // the same on a diagonal: from (x0, z0) to (x1, z1), bars `depth` long
  zebraLine(x0, z0, x1, z1, depth, bar = 0.45, gap = 0.45) {
    const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), n = Math.floor((len + gap) / (bar + gap)), o = -(n * (bar + gap) - gap) / 2;
    this.paint((c) => { c.save(); c.translate((x0 + x1) / 2, (z0 + z1) / 2); c.rotate(a); for (let i = 0; i < n; i++) c.fillRect(o + i * (bar + gap), -depth / 2, bar, depth); c.restore(); });
  }
  line(x0, z0, x1, z1, w = 0.15, ch = 'r', dash = null) {
    this.paint((c) => { c.lineWidth = w; c.lineCap = 'butt'; c.setLineDash(dash || []); c.beginPath(); c.moveTo(x0, z0); c.lineTo(x1, z1); c.stroke(); c.setLineDash([]); }, ch);
  }
  // text painted on the road, readable for someone looking along `rot` (0 = looking towards -z); h = glyph height in metres
  text(str, x, z, h, rot = 0, ch = 'r', stretch = 2.2, font = '"Hiragino Kaku Gothic ProN","Yu Gothic","Noto Sans CJK JP","Noto Sans JP",sans-serif') {
    this.paint((c) => { c.save(); c.translate(x, z); c.rotate(rot); c.scale(1, stretch); c.font = `900 ${h / stretch}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(str, 0, 0); c.restore(); }, ch);
  }
  arrow(x, z, len, rot = 0, kind = 'straight') {
    this.paint((c) => { c.save(); c.translate(x, z); c.rotate(rot); c.beginPath();
      c.rect(-0.075, -len / 2 + len * 0.3, 0.15, len * 0.7);
      c.moveTo(0, -len / 2); c.lineTo(0.3, -len / 2 + len * 0.34); c.lineTo(-0.3, -len / 2 + len * 0.34); c.closePath();
      if (kind === 'left' || kind === 'right') { const s = kind === 'left' ? -1 : 1; c.rect(s > 0 ? 0 : -0.9, -len * 0.05, 0.9, 0.15); c.moveTo(s * 1.35, 0.02); c.lineTo(s * 0.85, -0.3); c.lineTo(s * 0.85, 0.34); c.closePath(); }
      c.fill(); c.restore(); });
  }
  // patched trench / resurfaced strip of slightly different asphalt
  patch(x, z, w, d, tone = 0.86) { const A = this.A; A.save(); A.globalCompositeOperation = 'multiply'; const n = Math.round(tone * 255); A.fillStyle = `rgb(${n},${n},${n})`; A.fillRect(x - w / 2, z - d / 2, w, d); A.restore();
    this.dirt((c) => { c.lineWidth = 0.035; c.strokeRect(x - w / 2, z - d / 2, w, d); }, 0.55); }
  crack(x, z, len, rot, R) {
    this.dirt((c) => { c.lineWidth = 0.022; c.lineJoin = 'round'; c.beginPath(); let px = x, pz = z, a = rot; c.moveTo(px, pz);
      for (let i = 0; i < len / 0.35; i++) { a += (R() - 0.5) * 0.9; px += Math.cos(a) * 0.35; pz += Math.sin(a) * 0.35; c.lineTo(px, pz); if (R() < 0.12) { c.moveTo(px, pz); } } c.stroke(); }, 0.3);
  }
  // merge the three canvases into the two textures the shader reads
  finish() {
    const res = this.res, row = res * 4;
    const a = this.A.getImageData(0, 0, res, res).data, k = this.K.getImageData(0, 0, res, res).data;
    const t1 = new Uint8Array(res * res * 4);
    for (let y = 0; y < res; y++) { const s = y * row, d = (res - 1 - y) * row; for (let x = 0; x < row; x += 4) { t1[d + x] = a[s + x]; t1[d + x + 1] = a[s + x + 1]; t1[d + x + 2] = a[s + x + 2]; t1[d + x + 3] = k[s + x]; } }
    const h = res >> 1, tmp = mkCanvas(h, h), tx = tmp.getContext('2d'), row2 = h * 4;
    tx.drawImage(this.S.canvas, 0, 0, h, h); const s2 = tx.getImageData(0, 0, h, h).data;
    tx.drawImage(this.K.canvas, 0, 0, h, h); const k2 = tx.getImageData(0, 0, h, h).data;
    const t2 = new Uint8Array(h * h * 4);
    for (let y = 0; y < h; y++) { const s = y * row2, d = (h - 1 - y) * row2; for (let x = 0; x < row2; x += 4) { t2[d + x] = s2[s + x]; t2[d + x + 1] = k2[s + x + 2]; t2[d + x + 2] = s2[s + x + 1]; t2[d + x + 3] = k2[s + x + 1]; } }
    const mkT = (data, n) => { const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = TQ.aniso; t.needsUpdate = true; return t; };
    const out = { tA: mkT(t1, res), tS: mkT(t2, h) };
    for (const c of [this.A, this.K, this.S]) { c.canvas.width = c.canvas.height = 1; }
    return out;
  }
}

// ------------------------------------------------------------------ baked irradiance of the static lights on the ground plane
const LM_SCALE = 4;
export function bakeLightmap(lights, size, n) {
  const acc = new Float32Array(n * n * 3), tex = size / n;
  for (const L of lights) {
    if (!L.bake) continue;
    const h = Math.max(0.6, L.p.y), r = Math.min(L.range, size), h2 = h * h, r2 = L.range * L.range;
    const i0 = Math.max(0, Math.floor((L.p.x - r + size / 2) / tex)), i1 = Math.min(n - 1, Math.ceil((L.p.x + r + size / 2) / tex));
    const j0 = Math.max(0, Math.floor((size / 2 - L.p.z - r) / tex)), j1 = Math.min(n - 1, Math.ceil((size / 2 - L.p.z + r) / tex));
    const cr = L.c[0] * L.i, cg = L.c[1] * L.i, cb = L.c[2] * L.i;
    for (let j = j0; j <= j1; j++) {
      const z = (0.5 - (j + 0.5) / n) * size, dz = z - L.p.z;
      for (let i = i0; i <= i1; i++) {
        const x = ((i + 0.5) / n - 0.5) * size, dx = x - L.p.x, d2 = dx * dx + dz * dz + h2;
        let w = 1 - d2 / r2; if (w <= 0) continue; w *= w;
        const e = h / (d2 * Math.sqrt(d2)) * w, o = (j * n + i) * 3;
        acc[o] += cr * e; acc[o + 1] += cg * e; acc[o + 2] += cb * e;
      }
    }
  }
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.min(255, Math.sqrt(acc[i * 3 + c] / LM_SCALE) * 255); data[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat); t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}

const GROUND_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tA, tS, tLM, tDetA, tDetB, tRefl, tNoise;
uniform float uReflOn, uSize, uWater, uWear, uArena, uLMGain, uBladeInt, uBarrier, uDryB;
uniform vec2 uStreak;
uniform vec2 uCenter; uniform vec4 uDetS, uOut; uniform vec3 uPaint2, uBladePos, uBladeCol;
uniform vec4 uTele[6]; uniform vec3 uTeleCol;
uniform vec4 uGDp[4]; uniform vec3 uGDc[4];
varying vec3 vW; varying vec4 vRefl;
${KIT_GLSL}
// rain rings on standing water
float ripple(vec2 p, float t){
  float acc = 0.0;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    vec2 g = p * (1.3 + fi * 0.7) + fi * 17.3;
    vec2 id = floor(g); vec2 f = fract(g) - 0.5;
    float h = kHash2(id + fi * 3.7);
    float tt = fract(t * (0.8 + h * 0.7) + h);
    vec2 o = (vec2(kHash2(id + 1.3), kHash2(id + 9.1)) - 0.5) * 0.5;
    float d = length(f - o);
    acc += sin(46.0 * (d - tt * 0.42)) * smoothstep(0.06, 0.0, abs(d - tt * 0.42)) * (1.0 - tt);
  }
  return acc;
}
void main(){
  vec2 p = vW.xz - uCenter;
  vec3 Vv = cameraPosition - vW; float dist = length(Vv); vec3 V = Vv / dist;
  vec2 luv = vec2(p.x, -p.y) / uSize + 0.5;
  vec4 A = texture2D(tA, luv), S = texture2D(tS, luv);
  vec3 LM = texture2D(tLM, luv).rgb;
  // beyond the painted square (districts whose streets leave it at an angle): plain wet road, no smeared edge texels
  float outK = uOut.a * (1.0 - step(abs(luv.x - 0.5), 0.5) * step(abs(luv.y - 0.5), 0.5));
  A = mix(A, vec4(uOut.rgb, 0.0), outK); S = mix(S, vec4(0.62, 0.0, 0.72, 0.0), outK); LM *= 1.0 - outK;
  vec4 Da = texture2D(tDetA, p * uDetS.x), Db = texture2D(tDetB, p * uDetS.y);
  float m = S.g;
  #ifdef ASPHALT_A
    // two scales of the asphalt break its repeat
    vec4 Da2 = texture2D(tDetA, p.yx * (uDetS.x * 0.283) + 0.37);
    vec2 nA = (Da.rg - 0.5) * 2.0 + (Da2.gr - 0.5);
    float gA = Da.b * (0.6 + 0.8 * Da2.b);
  #else
    // structured paving keeps its joints crisp; a neutral noise supplies the broad variation
    vec4 Da2 = texture2D(tNoise, p * 0.11 + 0.37);
    vec2 nA = (Da.rg - 0.5) * 2.0;
    float gA = Da.b * (0.75 + 0.5 * Da2.b);
  #endif
  vec2 nxy = mix(nA * uDetS.z, (Db.rg - 0.5) * 2.0 * uDetS.w, m);
  float grain = mix(gA, Db.b, m), rough = mix(Da.a, Db.a, m);
  vec3 alb = toLin(A.rgb) * (grain * 2.0);
  // road markings: thresholding the soft mask against the grain chips their edges the way thermoplastic wears
  float wear = (grain - 0.5) * 1.2 + (Da2.b - 0.5) * 2.4 + (0.75 - S.b) * 0.8;
  // far away the chipped edges are smaller than a pixel: there the filtered mask is the truth, and thresholding it against the grain
  // would only turn a distant crossing into noise (fk: 0 close by .. 1 where a pixel covers a hand's width of road or more)
  float fwp = max(fwidth(p.x), fwidth(p.y)), fk = smoothstep(0.04, 0.22, fwp), e0 = mix(0.4, 0.0, fk), e1 = mix(0.6, 1.0, fk), wk = uWear * (1.0 - fk);
  float pw = smoothstep(e0, e1, A.a + wear * wk), py = smoothstep(e0, e1, S.a + wear * wk);
  float soil = (0.5 + 0.7 * Da2.b) * (0.55 + 0.45 * S.b);
  alb = mix(alb, vec3(0.5, 0.51, 0.52) * (0.7 + 0.6 * grain) * soil, pw * 0.94);
  alb = mix(alb, toLin(uPaint2) * (0.7 + 0.6 * grain) * soil, py * 0.94);
  float pm = max(pw, py);
  rough = mix(rough, 0.55, pm * 0.7); nxy *= 1.0 - 0.6 * pm;
  alb *= 0.3 + 0.7 * S.b;
  // water: a film everywhere, standing puddles in the low spots
  #ifdef GROUND_SPEC
    // no mirror: the puddles show the coarse environment picture, so they are drawn broad and soft from a blurred height (texel-sharp ones read as a mosaic)
    float hgt = mix(texture2D(tS, luv, 2.5).r, 0.62, outK), pe = 0.05;
  #else
    float hgt = S.r + (grain - 0.5) * 0.05, pe = 0.015;
  #endif
  float puddle = smoothstep(uWater + pe, uWater - pe, hgt) * uWet * (1.0 - m * uDryB);        // lawns soak it up
  float wetK = uWet * (0.6 + 0.4 * smoothstep(uWater + 0.3, uWater, hgt));
  alb *= mix(1.0, 0.45, wetK);
  rough = mix(rough, rough * mix(0.3, 0.56, Da2.b), wetK);        // patchy sheen: polished tracks, coarser patches
  float rp = ripple(p, uTime) * puddle;
  nxy = mix(nxy * (1.0 - 0.5 * wetK), vec2(rp * 0.22), puddle);
  rough = mix(rough, 0.02, puddle);
  alb *= 1.0 - 0.5 * puddle;
  vec3 N = normalize(vec3(nxy.x, 1.0, nxy.y));
  // ---- diffuse: sky + baked lamps and signs + the few moving lights + the blade
  vec3 E = uAmbSky + LM * LM * (${LM_SCALE.toFixed(1)} * uLMGain);
  for (int i = 0; i < 4; i++) { vec3 L = uGDp[i].xyz - vW; float d2 = dot(L, L); float w = max(1.0 - d2 * uGDp[i].w, 0.0); E += uGDc[i] * (w * w * max(dot(N, L), 0.0) * inversesqrt(d2 + 1e-4) / (d2 + 2.0)); }
  vec3 bl = uBladePos - vW; float bd = dot(bl, bl);
  E += toLin(uBladeCol) * (uBladeInt * 1.3 / (1.0 + bd * 1.4));
  vec3 dif = alb * E;
  // ---- mirror
  float ndv = max(dot(N, V), 0.0);
  float F = (0.025 + 0.975 * pow(clamp(1.0 - ndv, 0.0, 1.0), 5.0)) * (1.0 - rough * 0.6);
  vec3 refl;
  if (uReflOn > 0.5) {
    vec4 rc = vRefl; rc.xy += N.xz * rc.w * 0.26;
    // a rough wet road smears each reflected light into a streak towards the viewer
    float spread = (rough * rough * 0.42 + 0.0015) * uStreak.x;     // uStreak.x: how far the wet road drags a light (1 = plain blur)
    float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;   // interleaved gradient noise: even, not clumpy
    vec3 acc = vec3(0.0); float ws = 0.0;
    for (int j = 0; j < RTAPS; j++) { float t = (float(j) + 0.5 + jit) / float(RTAPS) - 0.5; float w = 1.0 - abs(t) * 1.6; vec4 q = rc; q.y += t * spread * 2.0 * rc.w; vec3 s = kitToneInv(texture2DProj(tRefl, q).rgb);
      w *= 1.0 + uStreak.y * min(dot(s, vec3(0.3, 0.45, 0.25)), 4.0);      // uStreak.y: bright signs win the blur, so it reads as streaks of their colour
      acc += s * w; ws += w; }
    refl = acc / ws;
  } else {
    // without the mirror the wet road takes the environment picture as a soft wash of the signs' colours: the detail normals are
    // flattened for this lookup (they would only dice the bright signs into a mosaic) and the picture is read well blurred
    vec3 Ne = normalize(vec3(nxy.x * 0.25, 1.0, nxy.y * 0.25)); vec3 R = reflect(-V, Ne); R.y = abs(R.y);
    refl = kitEnv(R, 0.7) * 0.8;                 // one blur for every pixel: a blur that followed the detail's roughness would dice the picture as well
    #ifdef GROUND_SPEC
      // the lamps' glints, on the flattened normal and never sharper than a broad lobe (a sharp one on coarse detail normals breaks into a mosaic)
      float a2 = max(rough * rough, 0.14); a2 *= a2;
      for (int i = 0; i < 6; i++) { vec3 L = uKLp[i].xyz - vW; float d2 = dot(L, L); vec3 Ln = L * inversesqrt(d2 + 1e-4); if (d2 * abs(uKLp[i].w) > 1.0) continue; vec3 Hh = normalize(Ln + V); float ndh = max(dot(Ne, Hh), 0.0); float dd = ndh * ndh * (a2 - 1.0) + 1.0; refl += uKLc[i] * (min(a2 / (3.14159 * dd * dd), 40.0) * max(dot(Ne, Ln), 0.0) / (d2 + 2.0)); }
    #endif
  }
  vec3 col = kitTone(dif * (1.0 - F) + refl * F);
  // ---- attack telegraphs (gameplay: must stay loud)
  for (int i = 0; i < 6; i++) {
    if (uTele[i].w >= 0.0) {
      float d = length(vW.xz - uTele[i].xy), r = uTele[i].z, pr = uTele[i].w;
      float ring = smoothstep(0.12, 0.0, abs(d - r)) + smoothstep(0.08, 0.0, abs(d - r * pr)) * 0.8;
      float fill = (1.0 - smoothstep(r * pr - 0.05, r * pr, d)) * 0.28 + (1.0 - smoothstep(r - 0.05, r, d)) * 0.1;
      float hatch = 0.6 + 0.4 * step(0.5, fract((vW.x + vW.z) * 1.4 - uTime * 1.5));
      col += uTeleCol * (ring * 1.6 + fill * hatch) * (0.7 + 0.3 * sin(uTime * 18.0));
    }
  }
  // ---- the barrier's footprint at the arena edge
  float dc = length(p);
  col += vec3(1.0, 0.16, 0.2) * smoothstep(0.35, 0.0, abs(dc - uArena)) * uBarrier * (0.5 + 0.3 * sin(uTime * 3.0 + atan(p.y, p.x) * 40.0));
  gl_FragColor = vec4(kitFog(col, vW), 1.0);
}`;

// o: { size, tA, tS, lm, detA, detB, nrmA, nrmB, water, wear, paint2, arena, lmGain, barrier, outside (road colour beyond the painted square) }
export function makeGround(kit, o) {
  const detA = o.detA || texAsphalt(), detB = o.detB || texPaver();
  const tele = []; for (let i = 0; i < 6; i++) tele.push(new THREE.Vector4(0, 0, 1, -1));
  const u = Object.assign({}, KU, {
    tA: { value: o.tA }, tS: { value: o.tS }, tLM: { value: o.lm }, tDetA: { value: detA }, tDetB: { value: detB }, tRefl: { value: null }, tNoise: { value: texGrime() },
    uReflOn: { value: 0 }, uTexMat: { value: new THREE.Matrix4() }, uSize: { value: o.size }, uCenter: { value: new THREE.Vector2(0, 0) },
    uDetS: { value: new THREE.Vector4(1 / detA.userData.size, 1 / detB.userData.size, o.nrmA !== undefined ? o.nrmA : 0.5, o.nrmB !== undefined ? o.nrmB : 0.45) },
    uWater: { value: o.water !== undefined ? o.water : 0.46 }, uWear: { value: o.wear !== undefined ? o.wear : 0.5 }, uPaint2: { value: new THREE.Color(o.paint2 || 0xc9a227) },
    uArena: { value: o.arena }, uStreak: { value: new THREE.Vector2(o.streak ? o.streak[0] : 1, o.streak ? o.streak[1] : 0) }, uLMGain: { value: o.lmGain || 1 }, uDryB: { value: o.dryB ? 1 : 0 }, uBarrier: { value: o.barrier !== undefined ? o.barrier : 1 },
    uTele: { value: tele }, uTeleCol: { value: new THREE.Vector3(1.6, 0.25, 0.2) }, uOut: { value: (() => { const c = new THREE.Color(o.outside !== undefined ? o.outside : 0x000000); return new THREE.Vector4(c.r, c.g, c.b, o.outside !== undefined ? 1 : 0); })() },
    uGDp: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -999, 0, 1)) }, uGDc: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },
  });
  const mat = registerMat(new THREE.ShaderMaterial({
    uniforms: u, extensions: { derivatives: true }, defines: { RTAPS: kit.q.taps },
    vertexShader: /* glsl */`uniform mat4 uTexMat; varying vec3 vW; varying vec4 vRefl; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vRefl = uTexMat * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GROUND_FRAG,
  }));
  if (!kit.G.quality.refl) mat.defines.GROUND_SPEC = 1;
  if (!o.detA) mat.defines.ASPHALT_A = 1;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), mat);
  mesh.rotation.x = -Math.PI / 2; mesh.layers.set(1); mesh.frustumCulled = false; mesh.renderOrder = 50;      // after the buildings and props: the costly ground shader only runs where the ground shows
  const g = {
    mesh, u, mat, tele,
    addTele: (x, z, r) => { for (const t of tele) if (t.w < 0) { t.set(x, z, r, 0); return t; } return tele[0]; },
    freeTele: (t) => { if (t) t.w = -1; },
    clearTele: () => { for (const t of tele) t.w = -1; },
    setReflection: (refl) => { if (refl && refl.enabled && refl.rt) { u.tRefl.value = refl.rt.texture; u.uTexMat.value.copy(refl.texMat); u.uReflOn.value = 1; } else u.uReflOn.value = 0; },
    // the moving lights (not baked): copy up to four of them every frame
    setDyn: (list) => { for (let i = 0; i < 4; i++) { const L = list[i]; if (L) { u.uGDp.value[i].set(L.p.x, L.p.y, L.p.z, 1 / (L.range * L.range)); u.uGDc.value[i].set(L.c[0] * L.i * L.on, L.c[1] * L.i * L.on, L.c[2] * L.i * L.on); } else u.uGDc.value[i].set(0, 0, 0); } },
    setQuality: (q, reflOn) => { mat.defines.RTAPS = q.taps; if (reflOn) delete mat.defines.GROUND_SPEC; else mat.defines.GROUND_SPEC = 1; mat.needsUpdate = true; },
  };
  return g;
}
