// Realistic city kit — the neon pass: what turns a well-lit street into a night city that shouts.
//   NEON          the palette (linear-ish display rgb): magenta, hot pink, cyan, acid yellow, violet, amber ... never pure red or white
//   NeonAtlas     tube artwork drawn as masks (R: hot core, G: halo, B: second element — frames, bulbs); every name is invented
//   NeonSet       additive sign quads: two colours per sign, and the ways a tube lives (hum, dying flicker, pulse, write-on, chase, blink)
//   NeonLines     tubes and LED strips as camera-facing ribbons that never get thinner than a pixel (edges, eaves, bridges, lattices)
//   HoloAtlas / HoloSet   projections in the air: scan lines, colour split, glitch tears; fixed, billboarded, spinning, flying, swimming
//   makeLasers    thin beams fanning from rooftops;  StreamSet: head- and tail-lights streaming along a distant expressway
import { KU, hex3 } from './realkit.js';
import { mkCanvas, TQ } from './realtex.js';
import { F_GOTHIC, F_MINCHO, F_LATIN } from './kit_signs.js';
import { paintMoeGirl, paintMoeAd } from './moe_art.js';

export const NEON = {
  mag: [1.0, 0.1, 0.78], pink: [1.0, 0.22, 0.48], cyan: [0.08, 0.9, 1.0], yel: [0.9, 1.0, 0.12], vio: [0.6, 0.28, 1.0],
  amb: [1.0, 0.6, 0.1], grn: [0.15, 1.0, 0.5], blu: [0.18, 0.42, 1.0], ice: [0.72, 0.9, 1.0], rose: [1.0, 0.45, 0.7],
};
const NCOLS = [NEON.mag, NEON.cyan, NEON.yel, NEON.pink, NEON.vio, NEON.amb, NEON.grn, NEON.blu];
export const neonCol = (i) => NCOLS[((i % NCOLS.length) + NCOLS.length) % NCOLS.length];
const FOG_GLSL = /* glsl */`float neonFog(vec3 w, float k){ return exp(-uFogDensity * distance(cameraPosition, w) * k) * (1.0 - smoothstep(uKitFog.y, uKitFog.y + uKitFog.z, w.y) * uKitFog.w); }`;
const H1_GLSL = /* glsl */`float h1(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }`;

// ------------------------------------------------------------------ tube artwork
class TubePen {
  constructor(x, sc) { this.x = x; this.sc = sc; }
  // fn(ctx) strokes something; lw = tube width in cell pixels; ch 'a' = the sign's own tubes, 'b' = its second element
  pass(fn, lw = 4, ch = 'a', glow = 10) {
    const x = this.x, sc = this.sc;
    x.save(); x.lineJoin = 'round'; x.lineCap = 'round';
    const c = ch === 'a' ? 'rgb(0,255,0)' : 'rgb(0,0,255)';
    x.strokeStyle = c; x.shadowColor = c; x.lineWidth = Math.max(lw, 1.6 / sc);
    x.shadowBlur = glow * sc; fn(x);
    x.globalAlpha = 0.5; x.shadowBlur = glow * 2.6 * sc; fn(x);                     // a wider, fainter skirt of light
    if (ch === 'a') { x.globalAlpha = 1; x.shadowBlur = 0; x.shadowColor = 'rgba(0,0,0,0)'; x.strokeStyle = 'rgb(255,0,0)'; x.lineWidth = Math.max(lw * 0.42, 1.0 / sc); fn(x); }
    x.restore();
  }
  path(build, lw, ch, glow) { this.pass((x) => { x.beginPath(); build(x); x.stroke(); }, lw, ch, glow); return this; }
  // outlined lettering: glass bent round each glyph, with the faint body glow of the gas inside
  text(str, cx, cy, size, o = {}) {
    const x = this.x; let f = `${o.weight || 700} ${size}px ${o.font || F_GOTHIC}`;
    x.font = f; if (o.maxW) { const w = x.measureText(str).width; if (w > o.maxW) { size *= o.maxW / w; f = `${o.weight || 700} ${size}px ${o.font || F_GOTHIC}`; } }
    const set = (q) => { q.font = f; q.textAlign = 'center'; q.textBaseline = 'middle'; };
    x.save(); set(x); x.fillStyle = (o.ch || 'a') === 'a' ? 'rgba(0,255,0,0.16)' : 'rgba(0,0,255,0.16)'; x.fillText(str, cx, cy); x.restore();
    this.pass((q) => { set(q); q.strokeText(str, cx, cy); }, o.lw || Math.max(2.2, size * 0.06), o.ch || 'a', o.glow || size * 0.2);
    return this;
  }
  vtext(str, cx, y0, y1, o = {}) {
    const ch = [...str], n = ch.length, pitch = (y1 - y0) / n, size = Math.min(o.size || 999, pitch * 0.9);
    ch.forEach((c, i) => {
      const y = y0 + pitch * (i + 0.5);
      if ('ー―-〜~'.indexOf(c) >= 0) { const x = this.x; x.save(); x.translate(cx, y); x.rotate(Math.PI / 2); x.translate(-cx, -y); this.text(c, cx, y, size, o); x.restore(); }
      else this.text(c, cx, y, size, o);
    });
    return this;
  }
  rrect(x0, y0, w, h, r, lw, ch, glow) { return this.path((x) => { x.moveTo(x0 + r, y0); x.arcTo(x0 + w, y0, x0 + w, y0 + h, r); x.arcTo(x0 + w, y0 + h, x0, y0 + h, r); x.arcTo(x0, y0 + h, x0, y0, r); x.arcTo(x0, y0, x0 + w, y0, r); x.closePath(); }, lw, ch, glow); }
  dot(cx, cy, r, ch = 'b') {
    const x = this.x, c = ch === 'a' ? 'rgb(0,255,0)' : 'rgb(0,0,255)';
    x.save(); x.fillStyle = c; x.shadowColor = c; x.shadowBlur = r * 2.4 * this.sc; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    if (ch === 'a') { x.shadowBlur = 0; x.shadowColor = 'rgba(0,0,0,0)'; x.fillStyle = 'rgb(255,0,0)'; x.beginPath(); x.arc(cx, cy, r * 0.6, 0, 7); x.fill(); }
    x.restore(); return this;
  }
  // bulbs round a rectangle (a marquee border)
  bulbs(x0, y0, w, h, step, r, ch = 'b') {
    const nx = Math.max(2, Math.round(w / step)), ny = Math.max(2, Math.round(h / step));
    for (let i = 0; i <= nx; i++) { this.dot(x0 + w * i / nx, y0, r, ch); this.dot(x0 + w * i / nx, y0 + h, r, ch); }
    for (let j = 1; j < ny; j++) { this.dot(x0, y0 + h * j / ny, r, ch); this.dot(x0 + w, y0 + h * j / ny, r, ch); }
    return this;
  }
}
export class NeonAtlas {
  constructor(base = 1024, k = 1) {
    if (TQ.pot) k = Math.pow(2, Math.round(Math.log2(base * k))) / base;
    this.k = k; this.S = Math.max(256, Math.round(base * k));
    this.c = mkCanvas(this.S, this.S); this.x = this.c.getContext('2d');
    this.x.fillStyle = '#000'; this.x.fillRect(0, 0, this.S, this.S);
    this.px = 0; this.py = 0; this.rowH = 0;
  }
  // w, h: cell size in pixels of the full-size atlas; paint(pen, w, h). Returns the uv rect with .asp
  add(w, h, paint) {
    const S = this.S, pw = Math.max(8, Math.floor(w * this.k)), ph = Math.max(8, Math.floor(h * this.k)), pad = 2;
    if (this.px + pw > S) { this.px = 0; this.py += this.rowH + pad; this.rowH = 0; }
    if (this.py + ph > S) { console.warn('[kit] neon atlas full'); const r0 = [0, 0, 2 / S, 2 / S]; r0.asp = w / h; return r0; }
    const x = this.x;
    x.save(); x.translate(this.px, this.py); x.beginPath(); x.rect(0, 0, pw, ph); x.clip(); x.scale(pw / w, ph / h);
    x.globalCompositeOperation = 'lighter';
    try { paint(new TubePen(x, pw / w), w, h); } catch (e) { console.warn('[kit] neon paint failed', e); }
    x.restore();
    const r = [(this.px + 0.5) / S, 1 - (this.py + ph - 0.5) / S, (pw - 1) / S, (ph - 1) / S]; r.asp = w / h;
    this.px += pw + pad; this.rowH = Math.max(this.rowH, ph);
    return r;
  }
  texture() {
    const c = this.c, t = new THREE.CanvasTexture(c);
    t.anisotropy = Math.min(4, TQ.aniso); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
    t.userData = { px: [c.width, c.height] };
    t.onUpdate = () => { c.width = c.height = 1; t.onUpdate = null; };
    return t;
  }
}
// the stock of signs every ward hangs (invented shops and the plain words of a night street). extra: { v: [...], h: [...] }
const NEON_V = ['ホテル月影', 'スナック月', 'カラオケ', 'ラーメン', '深夜食堂', '電子部品', 'ジャンク', '遊技場', '真空管', '電脳市', 'サウナ', 'バー朧', '月見酒', '酒場', '麻雀', '占い', '無線', '焼鳥', '喫茶', '雀荘', '模型', '夜市'];
const NEON_H = ['BAR', 'OPEN 24H', 'HOTEL', 'GAME', 'LIVE', 'CLUB LUNA', 'RAMEN', 'KARAOKE', 'SAUNA', '空室あり', '営業中', '電気街', '夜間営業', 'LUNA 10'];
export function neonCells(k = 1, extra = {}) {
  const A = new NeonAtlas(1024, k), out = { v: [], h: [], vBy: {}, hBy: {}, s: {} };
  out.s.frameV = A.add(76, 318, (p, w, h) => { p.rrect(8, 8, w - 16, h - 16, 9, 3.2, 'b', 8); });
  const V = (extra.v || []).concat(NEON_V).slice(0, 22).sort((a, b) => [...b].length - [...a].length);
  for (const w of V) { const n = [...w].length, r = A.add(76, 28 + n * 58, (p, cw, ch) => p.vtext(w, cw / 2, 14, ch - 14, { size: 50, font: n % 2 ? F_GOTHIC : F_MINCHO })); r.n = n; out.v.push(r); out.vBy[w] = r; }
  for (const w of ['質', '薬', '湯', '酒']) { const r = A.add(76, 88, (p, cw, ch) => p.text(w, cw / 2, ch / 2 + 2, 56, { font: F_MINCHO })); r.n = 1; out.s[w] = r; }
  const H = (extra.h || []).concat(NEON_H).slice(0, 14);
  for (const w of H) { const lat = /^[\x20-\x7e]+$/.test(w), r = A.add(232, 68, (p, cw, ch) => p.text(w, cw / 2, ch / 2 + 2, lat ? 44 : 42, { font: lat ? F_LATIN : F_GOTHIC, maxW: cw - 34 })); out.h.push(r); out.hBy[w] = r; }
  out.s.frameH = A.add(232, 68, (p, w, h) => { p.rrect(8, 8, w - 16, h - 16, 9, 3, 'b', 7); });
  out.s.marquee = A.add(232, 68, (p, w, h) => { p.bulbs(9, 9, w - 18, h - 18, 13, 2.6, 'b'); });
  // shapes: chevrons that chase, a crescent, a rabbit, a star, a glass, a bowl, a note, a bolt
  const SH = 104;
  out.s.arrow = A.add(SH, SH, (p, w, h) => { for (let i = 0; i < 3; i++) { const x0 = 14 + i * 28; p.path((x) => { x.moveTo(x0, 22); x.lineTo(x0 + 22, h / 2); x.lineTo(x0, h - 22); }, 5, 'a', 9); } });
  out.s.moon = A.add(SH, SH, (p, w, h) => { p.path((x) => { x.arc(w / 2, h / 2, 34, 0.9, Math.PI * 2 - 0.9); x.arc(w / 2 + 16, h / 2, 26, Math.PI * 2 - 1.25, 1.25, true); x.closePath(); }, 4.5, 'a', 10); p.path((x) => { x.arc(w / 2, h / 2, 44, 0, 7); }, 2.6, 'b', 7); });
  out.s.rabbit = A.add(SH, SH, (p, w, h) => { p.path((x) => { x.ellipse(w / 2, h * 0.64, 24, 20, 0, 0, 7); }, 4, 'a', 9); for (const s of [-1, 1]) p.path((x) => { x.ellipse(w / 2 + s * 12, h * 0.27, 7, 21, s * 0.16, 0, 7); }, 4, 'a', 9); p.dot(w / 2 - 9, h * 0.6, 2.6, 'b'); p.dot(w / 2 + 9, h * 0.6, 2.6, 'b'); });
  out.s.star = A.add(SH, SH, (p, w, h) => { p.path((x) => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 17 : 40; x[i ? 'lineTo' : 'moveTo'](w / 2 + Math.cos(a) * r, h / 2 + 3 + Math.sin(a) * r); } x.closePath(); }, 4.5, 'a', 10); });
  out.s.glass = A.add(SH, SH, (p, w, h) => { p.path((x) => { x.moveTo(20, 20); x.lineTo(w - 20, 20); x.lineTo(w / 2, 56); x.closePath(); x.moveTo(w / 2, 56); x.lineTo(w / 2, 84); x.moveTo(34, 86); x.lineTo(w - 34, 86); }, 4, 'a', 9); p.path((x) => { x.moveTo(w / 2 + 4, 36); x.lineTo(w - 16, 10); }, 2.6, 'b', 6); p.dot(w / 2 + 6, 33, 4, 'b'); });
  out.s.bowl = A.add(SH, SH, (p, w, h) => { p.path((x) => { x.moveTo(14, 52); x.lineTo(w - 14, 52); x.arc(w / 2, 52, 38, 0, Math.PI); x.moveTo(36, 92); x.lineTo(w - 36, 92); }, 4, 'a', 9); for (const s of [-16, 0, 16]) p.path((x) => { x.moveTo(w / 2 + s, 42); x.bezierCurveTo(w / 2 + s - 8, 32, w / 2 + s + 8, 24, w / 2 + s, 12); }, 2.6, 'b', 6); });
  out.s.note = A.add(SH, SH, (p, w, h) => { p.path((x) => { x.ellipse(34, 76, 13, 10, -0.3, 0, 7); x.moveTo(46, 74); x.lineTo(46, 22); x.lineTo(82, 14); x.lineTo(82, 64); x.ellipse(70, 66, 13, 10, -0.3, 0, 7); }, 4, 'a', 9); });
  out.s.bolt = A.add(SH, SH, (p, w, h) => { p.path((x) => { x.moveTo(60, 10); x.lineTo(28, 56); x.lineTo(50, 56); x.lineTo(40, 94); x.lineTo(78, 44); x.lineTo(56, 44); x.closePath(); }, 4.5, 'a', 10); });
  out.tex = A.texture();
  return out;
}

// ------------------------------------------------------------------ neon signs (additive quads over dark boards)
// modes: 0 steady (mains hum)  1 dying tube  2 slow pulse  3 write-on, glyph by glyph (speed = glyph count)  4 chase along the sign  5 blink
// sec (the second element): 0 steady  1 chasing round the frame  2 alternating
export class NeonSet {
  constructor(tex) { this.tex = tex; this.p = []; this.uv = []; this.l = []; this.c1 = []; this.c2 = []; this.a = []; this.i = []; this.n = 0; }
  add(c, right, w, h, cell, o = {}) {
    const C1 = hex3(o.col || NEON.mag), C2 = hex3(o.col2 || o.col || NEON.cyan), mode = o.mode || 0, sec = o.sec || 0, seed = o.seed !== undefined ? o.seed : (this.n * 7.31) % 97;
    const sp = o.speed !== undefined ? o.speed : (mode === 3 ? (cell.n || 4) : mode === 2 ? 1.6 : mode === 4 ? 1.5 : 1.1), gain = o.gain || 1;
    for (const [sx, sy, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
      this.p.push(c.x + right.x * sx * w / 2, c.y + sy * h / 2, c.z + right.z * sx * w / 2);
      this.uv.push(cell[0] + cell[2] * u, cell[1] + cell[3] * v); this.l.push(u, v, sec);
      this.c1.push(C1[0], C1[1], C1[2]); this.c2.push(C2[0], C2[1], C2[2]); this.a.push(mode, seed, gain, sp);
    }
    const b = this.n * 4; this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); this.n++;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aL', new THREE.Float32BufferAttribute(this.l, 3)); g.setAttribute('aC1', new THREE.Float32BufferAttribute(this.c1, 3));
    g.setAttribute('aC2', new THREE.Float32BufferAttribute(this.c2, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(this.a, 4));
    g.setIndex(this.i.length > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: KU.uTime, uFogDensity: KU.uFogDensity, uKitFog: KU.uKitFog, tAtlas: { value: this.tex }, uStill: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`attribute vec3 aL, aC1, aC2; attribute vec4 aN; uniform float uFogDensity; uniform vec4 uKitFog;
        varying vec2 vUv; varying vec3 vL, vC1, vC2; varying vec4 vN;
        ${FOG_GLSL}
        void main(){ vUv = uv; vL = aL; vec4 w = modelMatrix * vec4(position, 1.0); float f = neonFog(w.xyz, 0.75) * aN.z; vC1 = aC1 * f; vC2 = aC2 * f; vN = aN;
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`precision highp float; uniform sampler2D tAtlas; uniform float uTime, uStill;
        varying vec2 vUv; varying vec3 vL, vC1, vC2; varying vec4 vN;
        ${H1_GLSL}
        void main(){
          vec4 A = texture2D(tAtlas, vUv);
          float mode = vN.x * (1.0 - uStill), sd = vN.y, sp = vN.w, t = uTime, k = 1.0;
          if (mode < 0.5) k = 0.95 + 0.05 * sin(t * 47.0 + sd * 9.0);
          else if (mode < 1.5) { float n = h1(floor(t * 14.0) + sd * 7.3), m = h1(floor(t * 1.3) + sd * 3.1); k = m > 0.5 ? (n > 0.3 ? 1.0 : 0.1) : (m > 0.16 ? 1.0 : 0.15 + 0.85 * step(0.82, n)); }
          else if (mode < 2.5) k = 0.4 + 0.6 * (0.5 + 0.5 * sin(t * sp + sd));
          else if (mode < 3.5) { float q = fract(t * 0.19 + sd * 0.137) * (sp + 4.0), lit = floor(q), row = floor((1.0 - vL.y) * sp); k = lit >= sp ? (lit < sp + 1.0 ? 1.0 : (lit < sp + 2.0 ? 0.07 : 1.0)) : step(row, lit - 0.5) + 0.07; }
          else if (mode < 4.5) k = 0.16 + 0.84 * step(0.5, fract(vL.x * 1.5 - t * sp + sd));
          else k = 0.1 + 0.9 * step(0.5, fract(t * sp + sd));
          float ang = atan(vL.y - 0.5, vL.x - 0.5) * 0.159155 + 0.5;
          float k2 = vL.z < 0.5 || uStill > 0.5 ? 1.0 : (vL.z < 1.5 ? 0.3 + 0.7 * step(0.5, fract(ang * 14.0 - t * 1.4 + sd)) : 0.25 + 0.75 * step(0.5, fract(ang * 14.0 + floor(t * 2.2) * 0.5)));
          float core = A.r, halo = A.g, sec = A.b;
          vec3 c = vC1 * ((halo * halo * 1.25 + halo * 0.3) * k) + mix(vC1, vec3(max(vC1.r, max(vC1.g, vC1.b))), 0.6) * (core * 2.1 * k);
          c += (vC2 * (sec * 1.1) + mix(vC2, vec3(max(vC2.r, max(vC2.g, vC2.b))), 0.55) * (pow(sec, 5.0) * 1.7)) * k2;
          gl_FragColor = vec4(c, 1.0); }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'neon';
    return mesh;
  }
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const BOARD = { col: 0x0b0b0f, rough: 0.45, metal: 0.4 }, IRON = { col: 0x26272b, rough: 0.5, metal: 0.7 };
const throwLight = (kit, x, y, z, col, I, range, o) => kit.light(x, y, z, col.map((v) => Math.pow(v, 0.4545)), I, range, o);
// flat neon sign on a wall: p = centre on the wall, n = [nx, nz] wall normal. o: NeonSet options + { board: false, frame: cell (drawn in col2), I: light, range, out }
export function neonWall(kit, neon, p, n, w, h, cell, o = {}) {
  const out = o.out !== undefined ? o.out : 0.16, c = V3(p[0] + n[0] * (out + 0.05), p[1], p[2] + n[1] * (out + 0.05)), right = V3(n[1], 0, -n[0]);
  neon.add(c, right, w * 1.08, h * 1.08, cell, o);
  if (o.frame) neon.add(c, right, w * 1.2, h * 1.2, o.frame, Object.assign({}, o, { mode: 0, sec: o.sec !== undefined ? o.sec : 1 }));
  if (o.board !== false) { const b = kit.batch('props'); b.at(p[0] + n[0] * out * 0.5, p[1], p[2] + n[1] * out * 0.5, Math.atan2(n[0], n[1])); b.box(0, 0, 0, w * 1.14, h * 1.14, out, Object.assign({ skip: 'nz' }, BOARD)); b.pop(); }
  if (o.I) throwLight(kit, p[0] + n[0] * 2.0, p[1], p[2] + n[1] * 2.0, o.col || NEON.mag, o.I, o.range || 18, { key: o.key || 0 });
}
// projecting double-faced neon sign (the stacked signs up a building's corner): p = point on the wall at the sign's centre height
export function neonVert(kit, neon, p, n, w, h, cell, o = {}) {
  const out = o.out !== undefined ? o.out : w / 2 + 0.3, cx = p[0] + n[0] * out, cz = p[2] + n[1] * out, right = V3(n[0], 0, n[1]), side = V3(-n[1], 0, n[0]), c = V3(cx, p[1], cz);
  for (const s of [1, -1]) { const q = c.clone().addScaledVector(side, 0.1 * s), r = s > 0 ? right : right.clone().negate();
    neon.add(q, r, w * 1.1, h * 1.04, cell, o); if (o.frame) neon.add(q, r, w * 1.26, h * 1.06, o.frame, Object.assign({}, o, { mode: 0, sec: o.sec !== undefined ? o.sec : 0 })); }
  const b = kit.batch('props'); b.at(cx, p[1], cz, Math.atan2(n[0], n[1]));
  b.box(0, 0, 0, 0.14, h + 0.16, w + 0.16, Object.assign({ skip: 'px,nx' }, BOARD)); b.box(0, 0, 0, 0.12, h + 0.14, w + 0.14, BOARD);
  for (const yy of [h * 0.38, -h * 0.38]) b.box(0, yy, -out / 2 - w / 4, 0.05, 0.05, Math.max(0.1, out - w / 2 + 0.1), IRON);
  b.pop();
  if (o.I) throwLight(kit, cx, p[1] - h * 0.15, cz, o.col || NEON.mag, o.I, o.range || 16, { key: o.key || 0 });
}
// a sign standing on a roof edge or hung in a frame: tubes on an open lattice. p = centre, n = facing
export function neonRoof(kit, neon, p, n, w, h, cell, o = {}) {
  const c = V3(p[0], p[1], p[2]), right = V3(n[1], 0, -n[0]);
  neon.add(c, right, w, h, cell, o); if (o.frame) neon.add(c, right, w * 1.1, h * 1.12, o.frame, Object.assign({}, o, { mode: 0, sec: o.sec !== undefined ? o.sec : 1 }));
  if (o.back !== false) neon.add(c, right.clone().negate(), w, h, cell, Object.assign({}, o, { gain: (o.gain || 1) * 0.5 }));
  const b = kit.batch('props'), base = o.base !== undefined ? o.base : p[1] - h / 2 - 1.2; b.at(p[0] - n[0] * 0.08, 0, p[2] - n[1] * 0.08, Math.atan2(n[0], n[1]));
  const nP = Math.max(2, Math.round(w / 2.6)); for (let i = 0; i <= nP; i++) { const x = -w / 2 + w * i / nP; b.tube([x, base, 0], [x, p[1] + h / 2, 0], 0.04, 0.04, 4, IRON); b.tube([x, base, -1.1], [x, p[1], 0], 0.03, 0.03, 4, IRON); }
  for (const yy of [p[1] - h / 2, p[1], p[1] + h / 2]) b.tube([-w / 2, yy, 0], [w / 2, yy, 0], 0.03, 0.03, 4, IRON);
  b.pop();
  if (o.I) throwLight(kit, p[0] + n[0] * 3, p[1], p[2] + n[1] * 3, o.col || NEON.mag, o.I, o.range || 30, { key: o.key || 0 });
}

// ------------------------------------------------------------------ tubes and LED strips
// modes: 0 steady  1 dying tube  2 pulse  3 dashes running along it  4 LED dots  5 LED dots with a chase
export class NeonLines {
  constructor() { this.p = []; this.t = []; this.s = []; this.c = []; this.a = []; this.i = []; this.count = 0; this.nl = 0; }
  // pts: [[x,y,z], ...]; o: { col, r (tube radius, m), mode, speed, seed, gain, dash (m per dash or LED pitch), closed }
  line(pts, o = {}) {
    if (o.closed) pts = pts.concat([pts[0]]);
    const col = hex3(o.col || NEON.cyan), g = o.gain || 1, r = o.r || 0.03, mode = o.mode || 0, sp = o.speed !== undefined ? o.speed : (mode === 2 ? 1.4 : 0.6);
    const seed = o.seed !== undefined ? o.seed : (this.nl++ * 3.17) % 31, dash = o.dash || (mode >= 4 ? 0.22 : 2.4), base = this.count, n = pts.length;
    let u = 0;
    for (let k = 0; k < n; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      if (k) u += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1], pts[k][2] - pts[k - 1][2]);
      for (const sd of [-1, 1]) { this.p.push(pts[k][0], pts[k][1], pts[k][2]); this.t.push(tx, ty, tz); this.s.push(sd, r, u); this.c.push(col[0] * g, col[1] * g, col[2] * g); this.a.push(mode, sp, seed, dash); this.count++; }
    }
    for (let k = 0; k < n - 1; k++) { const i = base + k * 2; this.i.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); }
    return this;
  }
  seg(a, b, o) { return this.line([a, b], o); }
  // the outline of a rectangle standing on a wall face: centre p, facing n = [nx, nz]
  rect(p, n, w, h, o = {}) { const rx = n[1], rz = -n[0], q = (sx, sy) => [p[0] + rx * sx * w / 2, p[1] + sy * h / 2, p[2] + rz * sx * w / 2]; return this.line([q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], Object.assign({ closed: true }, o)); }
  get empty() { return this.count === 0; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aTan', new THREE.Float32BufferAttribute(this.t, 3));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(this.s, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aAn', new THREE.Float32BufferAttribute(this.a, 4));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: KU.uTime, uPx: KU.uPx, uFogDensity: KU.uFogDensity, uKitFog: KU.uKitFog, uStill: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, extensions: { derivatives: true },
      vertexShader: /* glsl */`attribute vec3 aTan, aSide, aCol; attribute vec4 aAn; uniform float uPx, uFogDensity; uniform vec4 uKitFog;
        varying vec3 vC, vS; varying vec4 vAn;
        ${FOG_GLSL}
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vec3 v = cameraPosition - w.xyz; float d = length(v);
          vec3 sd = normalize(cross(aTan, v) + vec3(1e-5, 0.0, 0.0));
          float R = aSide.y * 3.4, r = max(R, d / uPx * 1.7);
          vC = aCol * neonFog(w.xyz, 0.75); vS = vec3(aSide.x, aSide.z, min(1.0, R / r * 1.15)); vAn = aAn;
          w.xyz += sd * (aSide.x * r);
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`precision highp float; uniform float uTime, uStill; varying vec3 vC, vS; varying vec4 vAn;
        ${H1_GLSL}
        void main(){ float x = abs(vS.x), core = smoothstep(0.4, 0.16, x), halo = exp(-x * x * 5.5) * (1.0 - x);
          float mode = vAn.x * (1.0 - uStill), t = uTime, k = 1.0, sd = vAn.z;
          if (mode < 0.5) k = 1.0;
          else if (mode < 1.5) { float n = h1(floor(t * 14.0) + sd * 7.3), m = h1(floor(t * 1.3) + sd * 3.1); k = m > 0.5 ? (n > 0.3 ? 1.0 : 0.1) : (m > 0.16 ? 1.0 : 0.15 + 0.85 * step(0.82, n)); }
          else if (mode < 2.5) k = 0.35 + 0.65 * (0.5 + 0.5 * sin(t * vAn.y + sd));
          else if (mode < 3.5) k = 0.14 + 0.86 * smoothstep(0.56, 0.44, fract(vS.y / vAn.w - t * vAn.y + sd));
          else { float q = vS.y / vAn.w, f = abs(fract(q) - 0.5) * 2.0, dm = mix(smoothstep(0.8, 0.4, f) * 1.5, 0.75, clamp(fwidth(q) * 1.6, 0.0, 1.0));
            k = dm * (mode < 4.5 ? 1.0 : 0.22 + 0.78 * step(0.55, fract(q / 9.0 - t * vAn.y + sd))); }
          float mx = max(vC.r, max(vC.g, vC.b));
          vec3 c = vC * (halo * 0.6 + core * 1.25) + vec3(mx) * (core * 0.55);
          gl_FragColor = vec4(c * (k * vS.z), 1.0); }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'neonLines';
    return mesh;
  }
}
// corners and parapet of a FacadeSet building traced in light. o: { col, col2 (parapet), y0, mode, corners: [0..3], top: true, bands: [y, ...], out }
export function outlineBuilding(lines, b, o = {}) {
  const cs = Math.cos(b.rot || 0), sn = Math.sin(b.rot || 0), e = o.out !== undefined ? o.out : 0.12, hw = b.w / 2 + e, hd = b.d / 2 + e, y0 = (b.y || 0) + (o.y0 !== undefined ? o.y0 : (b.gf || 4.2) + 0.3), y1 = (b.y || 0) + b.h + 0.06;
  const W = (lx, y, lz) => [b.x + cs * lx + sn * lz, y, b.z - sn * lx + cs * lz], C = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
  for (const k of (o.corners || [0, 1, 2, 3])) lines.seg(W(C[k][0], y0, C[k][1]), W(C[k][0], y1, C[k][1]), Object.assign({ r: 0.05 }, o));
  const ring = (y, oo) => lines.line(C.map((c) => W(c[0], y, c[1])), Object.assign({ closed: true, r: 0.05 }, o, oo));
  if (o.top !== false) ring(y1, { col: o.col2 || o.col });
  for (const y of (o.bands || [])) ring((b.y || 0) + y, { col: o.col2 || o.col, mode: o.bandMode !== undefined ? o.bandMode : 5, r: 0.04 });
}

// ------------------------------------------------------------------ holograms
export class HoloAtlas {
  constructor(W = 1024, H = 1024, k = 1) {
    if (TQ.pot) k = Math.pow(2, Math.round(Math.log2(W * k))) / W;
    this.k = k; this.W = Math.max(64, Math.round(W * k)); this.H = Math.max(64, Math.round(H * k));
    this.c = mkCanvas(this.W, this.H); this.x = this.c.getContext('2d'); this.x.fillStyle = '#000'; this.x.fillRect(0, 0, this.W, this.H);
    this.px = 0; this.py = 0; this.rowH = 0;
  }
  add(w, h, paint) {
    const pad = 3, pw = Math.max(4, Math.floor(w * this.k)), ph = Math.max(4, Math.floor(h * this.k));
    if (this.px + pw > this.W) { this.px = 0; this.py += this.rowH + pad; this.rowH = 0; }
    if (this.py + ph > this.H) { console.warn('[kit] holo atlas full'); const r0 = [0, 0, 2 / this.W, 2 / this.H]; r0.asp = w / h; return r0; }
    const x = this.x; x.save(); x.translate(this.px, this.py); x.beginPath(); x.rect(0, 0, pw, ph); x.clip(); x.scale(pw / w, ph / h);
    try { paint(x, w, h); } catch (e) { console.warn('[kit] holo paint failed', e); }
    x.restore();
    const r = [(this.px + 0.5) / this.W, 1 - (this.py + ph - 0.5) / this.H, (pw - 1) / this.W, (ph - 1) / this.H]; r.asp = w / h;
    this.px += pw + pad; this.rowH = Math.max(this.rowH, ph);
    return r;
  }
  texture() {
    const c = this.c, t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
    t.userData = { px: [c.width, c.height] }; t.onUpdate = () => { c.width = c.height = 1; t.onUpdate = null; };
    return t;
  }
}
// painters for hologram cells (ctx, w, h): everything is light on black
export const HOLO = {
  // the character of an illustrated ad as a projection: bust at the top, dissolving into the beam below
  girl: (i) => (x, w, h) => {
    const s = w / 3.9; paintMoeGirl(x, w * 0.5, s * 2.5, s, i, {});
    x.globalCompositeOperation = 'multiply'; const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#fff'); g.addColorStop(0.97, '#000'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const e = x.createLinearGradient(0, 0, w, 0); e.addColorStop(0, '#000'); e.addColorStop(0.08, '#fff'); e.addColorStop(0.92, '#fff'); e.addColorStop(1, '#000'); x.fillStyle = e; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(120,220,255,0.5)'; for (let y = h * 0.6; y < h; y += h * 0.05) x.fillRect(w * 0.5 - (h - y) * 0.42 - w * 0.04, y, (h - y) * 0.84 + w * 0.08, Math.max(1, h * 0.004));
  },
  ad: (i) => (x, w, h) => { paintMoeAd(x, w * 0.02, h * 0.03, w * 0.96, h * 0.94, i, {}); },
  // a banner of stacked glyphs in a ruled frame
  banner: (text, sub) => (x, w, h) => {
    x.strokeStyle = '#9fd'; x.lineWidth = 3; x.strokeRect(6, 6, w - 12, h - 12); x.fillStyle = 'rgba(120,255,230,0.10)'; x.fillRect(6, 6, w - 12, h - 12);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; const ch = [...text], top = 18, bot = h - (sub ? 46 : 18), pitch = (bot - top) / ch.length, fs = Math.min(w * 0.72, pitch * 0.92);
    x.font = `900 ${fs}px ${F_MINCHO}`; ch.forEach((c, k) => x.fillText(c, w / 2, top + pitch * (k + 0.5)));
    if (sub) { x.fillStyle = '#9fd'; x.fillRect(12, h - 44, w - 24, 2); x.font = `700 ${Math.min(20, w * 0.2)}px ${F_LATIN}`; x.fillText(sub, w / 2, h - 26, w - 20); }
    x.fillStyle = '#9fd'; for (const yy of [10, h - 14]) for (const xx of [10, w - 14]) x.fillRect(xx, yy, 4, 4);
  },
  // a strip of text for rings and tickers
  strip: (text) => (x, w, h) => {
    x.fillStyle = 'rgba(255,255,255,0.9)'; x.fillRect(0, 2, w, 2); x.fillRect(0, h - 4, w, 2); x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = `900 ${h * 0.6}px ${F_GOTHIC}`;
    const tw = x.measureText(text).width, n = Math.max(1, Math.round(w / tw)), sx = w / (n * tw); x.save(); x.scale(sx, 1); for (let k = 0; k < n; k++) x.fillText(text, k * tw, h * 0.54); x.restore();
  },
  // the imperial crescent in its ring, with the regime's name under it
  crest: (label) => (x, w, h) => {
    const cx = w / 2, cy = h * (label ? 0.44 : 0.5), r = Math.min(w, h) * (label ? 0.36 : 0.44);
    x.strokeStyle = '#fff'; x.lineWidth = r * 0.07; x.beginPath(); x.arc(cx, cy, r * 0.94, 0, 7); x.stroke(); x.lineWidth = r * 0.02; x.beginPath(); x.arc(cx, cy, r * 1.08, 0, 7); x.stroke();
    for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2, r0 = r * 1.12, r1 = r * (k % 4 ? 1.16 : 1.22); x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); x.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); x.stroke(); }
    x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, r * 0.68, 0, 7); x.arc(cx + r * 0.27, cy - r * 0.1, r * 0.58, 0, 7, true); x.fill('evenodd');
    if (label) { x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${h * 0.085}px ${F_MINCHO}`; x.fillText(label, cx, h * 0.93, w * 0.9); }
  },
  // a koi of light, head to the right
  koi: () => (x, w, h) => {
    const cy = h / 2; x.lineJoin = 'round'; x.lineCap = 'round';
    const body = () => { x.beginPath(); x.moveTo(w * 0.95, cy); x.bezierCurveTo(w * 0.86, cy - h * 0.34, w * 0.5, cy - h * 0.36, w * 0.24, cy - h * 0.06); x.lineTo(w * 0.04, cy - h * 0.34); x.quadraticCurveTo(w * 0.12, cy, w * 0.04, cy + h * 0.34); x.lineTo(w * 0.24, cy + h * 0.06); x.bezierCurveTo(w * 0.5, cy + h * 0.36, w * 0.86, cy + h * 0.34, w * 0.95, cy); x.closePath(); };
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,120,40,0.5)'); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(0.75, 'rgba(255,90,30,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0.5)');
    body(); x.fillStyle = g; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = h * 0.04; x.stroke();
    x.save(); body(); x.clip(); x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = h * 0.018; for (let i = 0; i < 9; i++) for (let j = -2; j <= 2; j++) { x.beginPath(); x.arc(w * (0.3 + i * 0.062) + (j % 2 ? w * 0.03 : 0), cy + j * h * 0.13, h * 0.09, -1.1, 1.1); x.stroke(); } x.restore();
    x.strokeStyle = '#fff'; x.lineWidth = h * 0.03; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(w * 0.62, cy + s * h * 0.26); x.quadraticCurveTo(w * 0.52, cy + s * h * 0.5, w * 0.44, cy + s * h * 0.44); x.stroke(); }
    x.fillStyle = '#fff'; x.beginPath(); x.arc(w * 0.87, cy - h * 0.1, h * 0.035, 0, 7); x.fill();
  },
  // a small ad-drone: a lit screen between two rotors, a navigation light either side
  drone: (i) => (x, w, h) => {
    paintMoeAd(x, w * 0.16, h * 0.26, w * 0.68, h * 0.6, i, {}); x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(w * 0.16, h * 0.26, w * 0.68, h * 0.6);
    x.fillStyle = 'rgba(200,230,255,0.7)'; x.fillRect(w * 0.04, h * 0.14, w * 0.92, h * 0.035); for (const q of [0.1, 0.9]) { x.beginPath(); x.ellipse(w * q, h * 0.1, w * 0.09, h * 0.03, 0, 0, 7); x.fill(); }
    x.fillStyle = '#4f8'; x.beginPath(); x.arc(w * 0.06, h * 0.2, h * 0.045, 0, 7); x.fill(); x.fillStyle = '#f4c'; x.beginPath(); x.arc(w * 0.94, h * 0.2, h * 0.045, 0, 7); x.fill();
  },
  // grid of light (a laser fence, a floor of scanning lines)
  grid: (n = 8) => (x, w, h) => { x.strokeStyle = '#fff'; x.lineWidth = Math.max(1.5, w * 0.006); for (let k = 0; k <= n; k++) { x.beginPath(); x.moveTo(w * k / n, 0); x.lineTo(w * k / n, h); x.moveTo(0, h * k / n); x.lineTo(w, h * k / n); x.stroke(); } },
};
// modes: 'fix' (o.right), 'bill' (turns to the camera about the vertical), 'spin' (o.speed rad/s), 'fly' (billboard shuttling along o.axis), 'fish' (wags; move the mesh)
const HMODE = { fix: 0, bill: 1, spin: 2, fly: 3, fish: 4 };
export class HoloSet {
  constructor(tex) { this.tex = tex; this.p = []; this.o = []; this.ax = []; this.cell = []; this.loc = []; this.c = []; this.fx = []; this.i = []; this.n = 0; }
  _quad(c, ax, w, h, cell, u0, u1, mode, rep, col, fx, x0 = -w / 2, x1 = w / 2) {
    for (const [sx, sy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      this.p.push(c[0], c[1], c[2]); this.o.push(sx ? x1 : x0, (sy - 0.5) * h); this.ax.push(ax[0], ax[1], ax[2]);
      this.cell.push(cell[0], cell[1], cell[2], cell[3]); this.loc.push(sx ? u1 : u0, sy, rep, mode); this.c.push(col[0], col[1], col[2]); this.fx.push(fx[0], fx[1], fx[2], fx[3]);
    }
    const b = this.n * 4; this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); this.n++;
  }
  // c: [x, y, z] centre; o: { mode, right: [x,y,z], axis: [x,y,z] (fly: half the travel), col (tint), gain, seed, sway (m), speed, scroll, rep, wag, segs }
  add(c, w, h, cell, o = {}) {
    const mode = HMODE[o.mode || 'fix'], col = hex3(o.col || [0.6, 0.95, 1.2]).map((v) => v * (o.gain || 1)), seed = o.seed !== undefined ? o.seed : (this.n * 2.39) % 17;
    const ax = mode === 3 ? (o.axis || [10, 0, 0]) : (o.right || [1, 0, 0]), fx = [seed, o.sway || 0, mode === 0 || mode === 4 ? (o.scroll || 0) : (o.speed !== undefined ? o.speed : 0.3), o.wag || 0];
    const segs = mode === 4 ? (o.segs || 10) : 1;
    for (let k = 0; k < segs; k++) this._quad(c, ax, w, h, cell, k / segs, (k + 1) / segs, mode, o.rep || 0, col, fx, -w / 2 + w * k / segs, -w / 2 + w * (k + 1) / segs);
    return this;
  }
  // a band of text round a vertical axis (cx, cz), scrolling: o: { rep (how often the cell repeats round it), scroll (turns per second), col, gain, a0, a1 }
  ring(cx, cz, rad, y, h, cell, o = {}) {
    const N = o.segs || 40, a0 = o.a0 || 0, a1 = o.a1 !== undefined ? o.a1 : Math.PI * 2, col = hex3(o.col || [0.6, 0.95, 1.2]).map((v) => v * (o.gain || 1)), seed = o.seed || 3, tilt = o.tilt || 0;
    for (let k = 0; k < N; k++) {
      const am = a0 + (a1 - a0) * (k + 0.5) / N, w = 2 * rad * Math.tan((a1 - a0) / N / 2);
      this._quad([cx + Math.cos(am) * rad, y + Math.sin(am) * tilt, cz + Math.sin(am) * rad], [Math.sin(am), 0, -Math.cos(am)], w, h, cell, 1 - (k + 1) / N, 1 - k / N, 0, o.rep || 4, col, [seed, 0, o.scroll !== undefined ? o.scroll : 0.03, 0]);
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', F(this.p, 3)); g.setAttribute('aOff', F(this.o, 2)); g.setAttribute('aAx', F(this.ax, 3)); g.setAttribute('aCell', F(this.cell, 4));
    g.setAttribute('aLoc', F(this.loc, 4)); g.setAttribute('aCol', F(this.c, 3)); g.setAttribute('aFx', F(this.fx, 4));
    g.setIndex(this.i.length > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: KU.uTime, uFogDensity: KU.uFogDensity, uKitFog: KU.uKitFog, tAtlas: { value: this.tex }, uGain: { value: 1 }, uFadeY: { value: new THREE.Vector2(-1e5, -99999) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, extensions: { derivatives: true },
      vertexShader: /* glsl */`attribute vec2 aOff; attribute vec3 aAx, aCol; attribute vec4 aCell, aLoc, aFx; uniform float uTime, uFogDensity, uGain; uniform vec4 uKitFog; uniform vec2 uFadeY;
        varying vec4 vCell, vLoc; varying vec3 vC, vW; varying vec2 vFx;
        ${FOG_GLSL}
        void main(){
          float mode = aLoc.w, t = uTime;
          vec3 c = (modelMatrix * vec4(position, 1.0)).xyz, right;
          c.y += sin(t * 0.5 + aFx.x * 6.0) * aFx.y;
          if (mode < 0.5 || mode > 3.5) right = normalize(mat3(modelMatrix) * aAx);
          else if (mode > 1.5 && mode < 2.5) { float a = t * aFx.z + aFx.x; right = vec3(cos(a), 0.0, sin(a)); }
          else { if (mode > 2.5) c += aAx * sin(t * aFx.z + aFx.x); vec3 v = cameraPosition - c; right = normalize(vec3(v.z, 0.0, -v.x) + vec3(1e-5, 0.0, 0.0)); }
          vec3 p = c + right * aOff.x + vec3(0.0, aOff.y, 0.0);
          if (mode > 3.5) p += normalize(cross(right, vec3(0.0, 1.0, 0.0))) * (sin(aLoc.x * 5.0 + t * 4.0 + aFx.x) * aFx.w * (1.0 - aLoc.x * 0.8));
          vCell = aCell; vLoc = aLoc; vW = p; vFx = vec2(aFx.x, mode < 0.5 || mode > 3.5 ? aFx.z : 0.0);
          vC = aCol * (neonFog(p, 0.6) * uGain * smoothstep(uFadeY.x, uFadeY.y, p.y));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */`precision highp float; uniform sampler2D tAtlas; uniform float uTime;
        varying vec4 vCell, vLoc; varying vec3 vC, vW; varying vec2 vFx;
        ${H1_GLSL}
        void main(){
          float t = uTime, sd = vFx.x; vec2 l = vLoc.xy;
          if (!gl_FrontFacing) l.x = 1.0 - l.x;                 // a projection reads the right way round from behind as well
          if (vLoc.z > 0.5) l.x = fract(l.x * vLoc.z + t * vFx.y * vLoc.z);
          // now and then the projection tears: a few rows slip sideways and the colours part
          float gt = step(0.88, h1(floor(t * 4.0) + sd * 3.7)), row = floor(l.y * 28.0);
          float sh = (h1(row * 1.3 + floor(t * 17.0)) - 0.5) * 0.16 * gt * step(0.7, h1(row * 0.7 + floor(t * 9.0) + sd));
          float ca = 0.007 + 0.03 * gt;
          vec2 q = vec2(l.x + sh, l.y);
          vec2 qr = clamp(vec2(q.x + ca, q.y), 0.004, 0.996), qg = clamp(q, 0.004, 0.996), qb = clamp(vec2(q.x - ca, q.y), 0.004, 0.996);
          vec3 c = vec3(texture2D(tAtlas, vCell.xy + vCell.zw * qr).r, texture2D(tAtlas, vCell.xy + vCell.zw * qg).g, texture2D(tAtlas, vCell.xy + vCell.zw * qb).b);
          float fy = fwidth(vW.y) * 16.0, scan = mix(0.62 + 0.38 * sin(vW.y * 16.0 - t * 3.0), 0.8, clamp(fy * 0.55, 0.0, 1.0));
          float band = fract(l.y - t * 0.11 + sd * 0.37); scan *= 1.0 + 0.7 * exp(-band * band * 260.0);
          float flick = (0.88 + 0.12 * sin(t * 37.0 + sd * 11.0)) * (1.0 - 0.55 * step(0.97, h1(floor(t * 12.0) + sd * 5.1)));
          gl_FragColor = vec4(c * vC * (scan * flick), 1.0); }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'holo';
    return mesh;
  }
}

// ------------------------------------------------------------------ lasers fanning from the rooftops
// list: [{ p: [x,y,z], az, el, n (beams), spread (rad between the outer beams), amp, speed, len, col, w (m), rot (rad/s: the fan turns steadily) }]
export function makeLasers(list) {
  const pos = [], ab = [], ang = [], col = [], ph = [], idx = [];
  let n = 0;
  for (const s of list) {
    const c = hex3(s.col || NEON.grn), nb = s.n || 5;
    for (let k = 0; k < nb; k++) {
      const off = nb > 1 ? (k / (nb - 1) - 0.5) * (s.spread || 0.7) : 0, b0 = n;
      for (const e of [0, 1]) for (const sd of [-1, 1]) { pos.push(s.p[0], s.p[1], s.p[2]); ab.push(e, sd, s.len || 260); ang.push(s.az, s.el, s.amp !== undefined ? s.amp : 0.4, s.speed || 0.2); col.push(c[0], c[1], c[2]); ph.push(off, s.w || 0.22, (s.az * 5.3) % 6.28, s.rot || 0); n++; }
      idx.push(b0, b0 + 1, b0 + 2, b0 + 2, b0 + 1, b0 + 3);
    }
  }
  const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.Float32BufferAttribute(a, k);
  g.setAttribute('position', F(pos, 3)); g.setAttribute('aB', F(ab, 3)); g.setAttribute('aAng', F(ang, 4)); g.setAttribute('aCol', F(col, 3)); g.setAttribute('aPh', F(ph, 4)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: KU.uTime, uKitFog: KU.uKitFog, uPx: KU.uPx }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute vec3 aB, aCol; attribute vec4 aAng, aPh; uniform float uTime, uPx; uniform vec4 uKitFog; varying vec2 vB; varying vec3 vC;
      void main(){
        float turn = step(0.0001, abs(aPh.w)), sw = sin(uTime * aAng.w + aPh.z), az = aAng.x + sw * aAng.z + uTime * aPh.w + aPh.x * mix(0.55 + 0.45 * cos(uTime * aAng.w * 1.7 + aPh.z), 1.0, turn), el = aAng.y + 0.12 * (1.0 - turn) * sin(uTime * aAng.w * 0.6 + aPh.z * 2.0);
        vec3 dir = vec3(cos(el) * sin(az), sin(el), cos(el) * cos(az));
        vec3 c = position + dir * (aB.x * aB.z);
        vec3 sd = normalize(cross(dir, cameraPosition - c));
        float d = distance(cameraPosition, c), r = max(aPh.y, d / uPx * 1.3);
        vB = vec2(aB.x, aB.y); vC = aCol * min(1.0, aPh.y / r * 1.6) * smoothstep(uKitFog.y + uKitFog.z * 0.7, uKitFog.y, c.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(c + sd * aB.y * r, 1.0); }`,
    fragmentShader: /* glsl */`precision highp float; varying vec2 vB; varying vec3 vC;
      void main(){ float x = abs(vB.y), a = (smoothstep(0.5, 0.1, x) * 0.8 + (1.0 - x) * 0.25) * (1.0 - 0.8 * vB.x); gl_FragColor = vec4(vC * a, 1.0); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 4; mesh.name = 'lasers';
  return mesh;
}

// ------------------------------------------------------------------ lights streaming along a far road (head-lights one way, tail-lights the other)
export class StreamSet {
  constructor() { this.p = []; this.d = []; this.s = []; this.c = []; this.k = 0; }
  // a lane from a to b, n lamps travelling at `speed` m/s
  lane(a, b, n, speed, col, size = 0.6) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, c = hex3(col);
    for (let i = 0; i < n; i++) { const ph = (i + ((this.k * 0.618 + i * 0.37) % 1) * 0.8) / n; this.p.push(a[0], a[1], a[2]); this.d.push(b[0] - a[0], b[1] - a[1], b[2] - a[2]); this.s.push(ph, speed / len, size); this.c.push(c[0], c[1], c[2]); }
    this.k++; return this;
  }
  // both carriageways of a road from a to b: white lamps coming, red going. o: { n, speed, width, y }
  road(a, b, o = {}) {
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, n = o.n || 14, sp = o.speed || 22;
    for (const [off, fwd] of [[1.8, 1], [5.2, 1], [-1.8, 0], [-5.2, 0]]) { const p = [a[0] + nx * off, a[1], a[2] + nz * off], q = [b[0] + nx * off, b[1], b[2] + nz * off];
      for (const pair of [-0.75, 0.75]) { const s = [nx * pair, 0, nz * pair]; const A = [p[0] + s[0], p[1], p[2] + s[2]], B = [q[0] + s[0], q[1], q[2] + s[2]]; this.k -= pair > 0 ? 1 : 0; if (fwd) this.lane(A, B, n, sp * (off > 3 ? 1.15 : 1), [1.0, 0.95, 0.8], 0.55); else this.lane(B, A, n, sp * (off < -3 ? 1.15 : 1), [1.0, 0.1, 0.05], 0.45); } }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.Float32BufferAttribute(a, k);
    g.setAttribute('position', F(this.p, 3)); g.setAttribute('aDir', F(this.d, 3)); g.setAttribute('aS', F(this.s, 3)); g.setAttribute('aCol', F(this.c, 3));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: KU.uTime, uPx: KU.uPx, uFogDensity: KU.uFogDensity }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`attribute vec3 aDir, aS, aCol; uniform float uTime, uPx, uFogDensity; varying vec3 vC;
        void main(){ vec3 p = position + aDir * fract(uTime * aS.y + aS.x); vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; float d = max(-mv.z, 0.5);
          float px = aS.z * 4.0 * (1.0 + d * uFogDensity * 2.0) * uPx / d, pc = clamp(px, 2.0, 40.0);
          vC = aCol * exp(-uFogDensity * d * 0.45) * min(1.0, (px * px) / (pc * pc) + 0.3) * 1.6; gl_PointSize = pc; }`,
      fragmentShader: /* glsl */`precision highp float; varying vec3 vC;
        void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0, a = exp(-r * r * 7.0) + 0.2 * exp(-r * 3.0); a *= smoothstep(1.0, 0.6, r); gl_FragColor = vec4(vC * a, 1.0); }`,
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.layers.set(1); pts.renderOrder = 6; pts.name = 'streams';
    return pts;
  }
}
// an elevated expressway far off: deck, parapets, piers, sodium lamps, and its traffic
export function expressway(kit, streams, a, b, o = {}) {
  const cc = kit.batch('conc'), y = a[1], dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2;
  cc.at(mx, 0, mz, ry); cc.box(0, y - 0.9, 0, len, 1.4, 15, { col: 0x55534e, rough: 0.9 });
  for (const s of [-1, 1]) cc.box(0, y + 0.3, s * 7.4, len, 1.2, 0.3, { col: 0x66645e, rough: 0.9 });
  for (let x = -len / 2 + 14; x < len / 2; x += 34) cc.box(x, (y - 1.6) / 2, 0, 2.6, y - 1.6, 4.2, { col: 0x5c5a55, rough: 0.9 });
  cc.pop();
  for (let t = 0.04; t < 1; t += 34 / len) kit.glow([a[0] + dx * t, y + 7, a[2] + dz * t], [1.0, 0.62, 0.22], 2.6, 0, 1.5);
  streams.road([a[0], y + 0.9, a[2]], [b[0], y + 0.9, b[2]], o);
}
// coloured mist pooling where the signs are thickest (a big dim halo low over the road)
export function mistPool(kit, x, z, col, size = 16, k = 0.055, y = 1.8) { return kit.glow([x, y, z], col.map((v) => v * k), size, 0, 0); }

// ------------------------------------------------------------------ a ward's neon in one place
// rig = neonRig(kit, { words: { v, h }, holo: [W, H] }); dress the ward with rig.neon / rig.lines / rig.holo / rig.streams / rig.lasers,
// then rig.finish() BEFORE the stage is assembled (the environment picture should hold the signs), and rig.setQuality(name) when the preset changes
export function neonRig(kit, o = {}) {
  const lo = kit.q.tex < 1, cells = o.signs === false ? null : neonCells(lo ? 0.75 : 1, o.words || {}), hs = o.holo || [1024, 1024];
  const HA = new HoloAtlas(hs[0], hs[1], lo ? 0.5 : 1), rig = { cells, neon: cells ? new NeonSet(cells.tex) : { n: 0 }, lines: new NeonLines(), HA, holo: new HoloSet(HA.texture()), streams: new StreamSet(), lasers: [], extra: [], meshes: [] };
  rig.setQuality = (qname) => {
    const low = qname === 'low';
    for (const m of rig.meshes) { if (m.material.uniforms.uStill) m.material.uniforms.uStill.value = low ? 1 : 0; if (m.userData.holo) m.visible = !low; }
  };
  rig.finish = () => {
    const add = (m, holo) => { if (holo) m.userData.holo = true; kit.root.add(m); rig.meshes.push(m); return m; };
    if (rig.neon.n) add(rig.neon.build()); if (!rig.lines.empty) add(rig.lines.build());
    if (rig.holo.n) rig.holoMesh = add(rig.holo.build(), true);
    for (const m of rig.extra) add(m, true);
    if (rig.streams.p.length) add(rig.streams.build(), true);
    if (rig.lasers.length) { const m = add(makeLasers(rig.lasers), true); kit.fx.push(m); }
    rig.setQuality(kit.qname);
    return rig;
  };
  return rig;
}
