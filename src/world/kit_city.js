// Realistic city kit — what the landmark districts are built from: illustrated advertising (an atlas of painted boards shown
// as backlit / floodlit / LED panels), video walls with a live programme, the steel railway bridge, traffic signals that
// still cycle, the vehicles the lockdown caught in the street, and helpers for buildings that do not stand square.
import { KU, KIT_GLSL, registerMat, Batch, stdMaterial, GlowSet } from './realkit.js';
import { mkCanvas, TQ, texSteel, texConcrete } from './realtex.js';
import { Duo } from './kit_signs.js';
import { propsAtlas } from './kit_props.js';
import { MOE_ADS, paintMoeAd, moeAdIndex } from './moe_art.js';

// ------------------------------------------------------------------ painted boards on one canvas (rgb only: a board glows all over)
export class AdAtlas {
  constructor(W = 2048, H = 2048, k = 1) {
    // WebGL1 mip-maps only powers of two: there the atlas takes the nearest such size, keeping its proportions
    if (TQ.pot) k = Math.pow(2, Math.round(Math.log2(W * k))) / W;
    this.k = k; this.W = Math.max(64, Math.round(W * k)); this.H = Math.max(64, Math.round(H * k));
    this.c = mkCanvas(this.W, this.H); this.x = this.c.getContext('2d');
    this.x.fillStyle = '#08080a'; this.x.fillRect(0, 0, this.W, this.H);
    this.px = 0; this.py = 0; this.rowH = 0; this.cells = [];
  }
  // w, h: cell size in pixels of the full-size atlas; paint(ctx, w, h) draws in that frame. Returns the uv rect with
  // .col (the light the board throws) and .asp (w / h)
  add(w, h, paint) {
    const pad = 2, pw = Math.max(4, Math.floor(w * this.k)), ph = Math.max(4, Math.floor(h * this.k));
    if (this.px + pw > this.W) { this.px = 0; this.py += this.rowH + pad; this.rowH = 0; }
    if (this.py + ph > this.H) { console.warn('[kit] ad atlas full'); const r0 = [0, 0, 4 / this.W, 4 / this.H]; r0.col = [1, 1, 1]; r0.asp = w / h; return r0; }
    const x = this.x;
    x.save(); x.translate(this.px, this.py); x.beginPath(); x.rect(0, 0, pw, ph); x.clip(); x.scale(pw / w, ph / h);
    const t0 = performance.now();
    try { paint(x, w, h); } catch (e) { console.warn('[kit] ad paint failed', e); }
    x.restore(); this.ms = (this.ms || 0) + performance.now() - t0;
    const r = [(this.px + 0.75) / this.W, 1 - (this.py + ph - 0.75) / this.H, (pw - 1.5) / this.W, (ph - 1.5) / this.H];
    r.col = [1, 1, 1]; r.asp = w / h; this.cells.push([this.px, this.py, pw, ph, r, paint, w, h]);       // .col is measured in texture(), all cells in one read
    this.px += pw + pad; this.rowH = Math.max(this.rowH, ph);
    return r;
  }
  // a tall narrow board stored lying on its side (w x h is its upright size): the rect carries .rot for BoardSet
  addRot(w, h, paint) {
    const r = this.add(h, w, (x, cw, ch) => { x.translate(cw, 0); x.rotate(Math.PI / 2); paint(x, w, h); });
    r.rot = 1; r.asp = w / h; return r;
  }
  // one of the illustrated ads (moe_art.js) at this cell size
  moe(w, h, i, opt) { return this.add(w, h, (x, ww, hh) => paintMoeAd(x, 0, 0, ww, hh, i, opt)); }
  // anything written for the Duo painters of kit_signs (billboards, lightbox signs): fn(duo, w, h)
  duo(w, h, fn) {
    return this.add(w, h, (x, ww, hh) => { const pw = Math.max(4, Math.floor(ww * this.k)), ph = Math.max(4, Math.floor(hh * this.k)), d = new Duo(pw, ph); d.scale(pw / ww, ph / hh); fn(d, ww, hh); x.drawImage(d.cc, 0, 0, ww, hh); d.cc.width = d.cc.height = d.ec.width = d.ec.height = 1; });
  }
  // the light each board throws: its mean colour pushed towards full brightness (one small read-back for the whole atlas)
  _cols() {
    try {
      const n = 128, p = mkCanvas(n, n).getContext('2d', { willReadFrequently: true }); p.drawImage(this.c, 0, 0, n, n);
      const d = p.getImageData(0, 0, n, n).data, kx = n / this.W, ky = n / this.H;
      for (const [x, y, w, h, r] of this.cells) {
        const x0 = Math.floor(x * kx), x1 = Math.max(x0 + 1, Math.floor((x + w) * kx)), y0 = Math.floor(y * ky), y1 = Math.max(y0 + 1, Math.floor((y + h) * ky)); let R = 0, G = 0, B = 0;
        for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const o = (j * n + i) * 4; R += d[o]; G += d[o + 1]; B += d[o + 2]; }
        const m = Math.max(R, G, B, 1); r.col[0] = 0.3 + 0.7 * R / m; r.col[1] = 0.3 + 0.7 * G / m; r.col[2] = 0.3 + 0.7 * B / m;
      }
    } catch (e) { /* boards keep a white light */ }
  }
  texture() {
    this._cols();
    const c = this.c, t = new THREE.CanvasTexture(c);
    t.anisotropy = TQ.aniso; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
    t.userData = { px: [c.width, c.height] };
    // the atlas belongs to one build of one stage: once it is on the card its canvas is let go — unless a picture is still
    // to come for one of its boards (`keep`: repaint() below), and then it is let go when release() says none is
    this.tex = t; this.dirty = true;
    t.onUpdate = () => { this.dirty = false; if (this.keep) return; c.width = c.height = 1; t.onUpdate = null; };
    return t;
  }
  // paint one board again (its picture came after the stage was built) and send the atlas up once more
  repaint(r) {
    const cell = this.cells.find((q) => q[4] === r); if (!cell || this.c.width < 8) return false;
    const [px, py, pw, ph, , paint, w, h] = cell, x = this.x;
    x.save(); x.translate(px, py); x.beginPath(); x.rect(0, 0, pw, ph); x.clip(); x.scale(pw / w, ph / h);
    try { paint(x, w, h); } catch (e) { console.warn('[kit] ad paint failed', e); }
    x.restore();
    try {      // (the light this board throws, measured again)
      const n = 16, q = mkCanvas(n, n).getContext('2d', { willReadFrequently: true }); q.drawImage(this.c, px, py, pw, ph, 0, 0, n, n);
      const d = q.getImageData(0, 0, n, n).data; let R = 0, G = 0, B = 0; for (let o = 0; o < d.length; o += 4) { R += d[o]; G += d[o + 1]; B += d[o + 2]; }
      const m = Math.max(R, G, B, 1); r.col[0] = 0.3 + 0.7 * R / m; r.col[1] = 0.3 + 0.7 * G / m; r.col[2] = 0.3 + 0.7 * B / m;
    } catch (e) { /* it keeps the light it had */ }
    if (this.tex) { this.tex.needsUpdate = true; this.dirty = true; }
    return true;
  }
  release() { this.keep = false; if (!this.dirty && this.tex && this.tex.onUpdate) { this.c.width = this.c.height = 1; this.tex.onUpdate = null; } }
}

// seeds whose lightbox never stutters or dies (see SignSet in realkit.js)
const kHashJS = (p) => { p = (p * 0.1031) % 1; p *= p + 33.33; p *= p + p; return p % 1; };
const STEADY = []; for (let s = 1; s < 400 && STEADY.length < 64; s++) { const h = kHashJS(s * 1.37 + 3.1); if (h > 0.12 && h < 0.8) STEADY.push(s); }
export const steadySeed = (i) => STEADY[((i % STEADY.length) + STEADY.length) % STEADY.length];

// ------------------------------------------------------------------ advertising boards
// mode 0: backlit lightbox   1: printed sheet under floodlights (brightest where the lamps are: `lampAt` 0 bottom .. 1 top)   2: LED panel
export class BoardSet {
  constructor(tex) { this.tex = tex; this.p = []; this.uv = []; this.s = []; this.l = []; this.i = []; this.n = 0; this.mode = 0; }
  // same call as SignSet.add, so the kit's sign hardware (wallSign, billboard, vertSign) can hang these too
  add(c, right, w, h, rect, gain = 2.6, seed = 0, up = null, mode) {
    const ux = up ? up.x : 0, uy = up ? up.y : 1, uz = up ? up.z : 0, md = mode !== undefined ? mode : this.mode;
    for (const [sx, sy, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
      this.p.push(c.x + right.x * sx * w / 2 + ux * sy * h / 2, c.y + right.y * sx * w / 2 + uy * sy * h / 2, c.z + right.z * sx * w / 2 + uz * sy * h / 2);
      if (rect.rot) this.uv.push(rect[0] + rect[2] * v, rect[1] + rect[3] * (1 - u)); else this.uv.push(rect[0] + rect[2] * u, rect[1] + rect[3] * v);
      this.s.push(gain, md, w, h); this.l.push(u, v);
    }
    const b = this.n * 4; this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); this.n++;
  }
  // a board bent round a cylinder: centre (cx, cz), radius, from angle a0 to a1 (radians, 0 = +x, towards +z), y0..y1
  arc(cx, cz, rad, a0, a1, y0, y1, rect, gain = 2.6, mode, seg = 10) {
    const md = mode !== undefined ? mode : this.mode, w = Math.abs(a1 - a0) * rad, h = y1 - y0;
    for (let k = 0; k < seg; k++) {
      const ta = k / seg, tb = (k + 1) / seg, aa = a0 + (a1 - a0) * ta, ab = a0 + (a1 - a0) * tb;
      const A = [cx + Math.cos(aa) * rad, cz + Math.sin(aa) * rad], B = [cx + Math.cos(ab) * rad, cz + Math.sin(ab) * rad];
      // seen from outside the larger angle is on the left: the picture runs from there
      const V = [[B, y0, 1 - tb, 0], [A, y0, 1 - ta, 0], [A, y1, 1 - ta, 1], [B, y1, 1 - tb, 1]];
      for (const [P, y, u, v] of V) { this.p.push(P[0], y, P[1]); this.uv.push(rect[0] + rect[2] * u, rect[1] + rect[3] * v); this.s.push(gain, md, w, h); this.l.push(u, v); }
      const b = this.n * 4; this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); this.n++;
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aB', new THREE.Float32BufferAttribute(this.s, 4)); g.setAttribute('aL', new THREE.Float32BufferAttribute(this.l, 2));
    g.setIndex(this.i.length > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    const m = registerMat(new THREE.ShaderMaterial({
      uniforms: Object.assign({}, KU, { tAtlas: { value: this.tex } }), extensions: { derivatives: true }, side: THREE.DoubleSide,
      vertexShader: /* glsl */`attribute vec4 aB; attribute vec2 aL; varying vec2 vUv; varying vec4 vB; varying vec2 vL; varying vec3 vW;
        void main(){ vUv = uv; vB = aB; vL = aL; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`precision highp float; uniform sampler2D tAtlas; varying vec2 vUv; varying vec4 vB; varying vec2 vL; varying vec3 vW;
        ${KIT_GLSL}
        void main(){
          vec3 c = toLin(texture2D(tAtlas, vUv).rgb);
          vec2 m = vL * vB.zw, e = min(m, vB.zw - m);
          float md = vB.y;
          // frame shadow at the rim; fluorescent banding behind acrylic; the fall-off of floodlights across a printed sheet
          float rim = 0.55 + 0.45 * smoothstep(0.0, 0.22, min(e.x, e.y));
          float box = 0.93 + 0.07 * cos(m.y * 10.47);
          float lampAt = fract(md) * 2.0, isFlood = step(0.5, md) * step(md, 1.6);
          float flood = mix(0.34, 1.12, pow(clamp(1.0 - abs(vL.y - lampAt) * 0.9, 0.0, 1.0), 1.6)) * (0.9 + 0.1 * cos(m.x * 2.1));
          // LED lattice: seen as dots from close by, a clean picture from the street
          vec2 led = m / 0.045; float fw = fwidth(led.x) + fwidth(led.y);
          float dots = mix(1.0, smoothstep(0.5, 0.2, length(fract(led) - 0.5)) * 1.7, clamp(1.0 - fw * 1.2, 0.0, 1.0));
          float isLed = step(1.75, md);
          float lum = mix(mix(box, flood, isFlood), dots * (0.96 + 0.04 * sin(m.y * 40.0 - uTime * 7.0)), isLed) * rim;
          vec3 lin = c * (vB.x * lum) + c * (uAmbSky * 1.5) + 0.002;
          gl_FragColor = vec4(kitFog(kitTone(lin), vW), 1.0); }`,
    }));
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'boards';
    return mesh;
  }
}

// ------------------------------------------------------------------ the live programme: a small canvas the illustrated ads play on
const hueCol = (h) => { const f = (n) => { const k = (n + h / 30) % 12; return 0.62 - 0.3 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; const c = [f(0), f(8), f(4)], m = Math.max(c[0], c[1], c[2]); return c.map((v) => 0.25 + 0.75 * v / m); };
// ads: indices into MOE_ADS shown in turn on each of the two cells. kit.q.vid = repaints per second (0: a still per programme)
// o.seq: [list, list] — a list of its own for each cell (entries as in `ads`) — with o.phase: [f, f]: cell c shows
// seq[c][floor(t / period + phase[c])]. A district that gives both keeps its live walls in step with its other walls
// (stage1.js: no two walls of the crossing ever show the same advertisement). The programme then changes every period on
// every preset — as a still where nothing is animated — and o.still: [i, i] is what the cells hold where nothing is
// repainted at all.
export function makeLiveAds(kit, ads, o = {}) {
  const CW = 512, CH = 256, c = mkCanvas(CW * 2, CH), x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  const per = o.period || 9, cols = [[1, 1, 1], [1, 1, 1]], cur = [-1, -1], shown = [-1, -1], seq = o.seq || null, ph = o.phase || [0, 0], HELD = -1e9;
  let last = -9, flip = 0, cost = 0;
  const held = () => !!(seq && o.still && kit.qname === 'low');
  const prog = seq ? (cell, t) => (held() ? HELD : Math.floor(t / per + ph[cell]))
    : (cell, t) => Math.floor(t / (kit.q.vid ? per : per * 3) + cell * 0.5);       // without live repaints the programme changes rarely
  const item = seq ? (cell, k) => { const L = seq[cell]; return k === HELD ? o.still[cell] : L[((k % L.length) + L.length) % L.length]; }
    : (cell, k) => ads[((k * (cell ? 3 : 1) + cell * 2) % ads.length + ads.length) % ads.length];
  const paint = (cell, t) => {
    const k = prog(cell, t), i = item(cell, k), t0 = performance.now(), into = seq ? t - (k - ph[cell]) * per : t - k * per;      // (into: seconds into this showing)
    try { (o.paint || paintMoeAd)(x, cell * CW, 0, CW, CH, i, { t: kit.q.vid ? into + 0.01 : 0.6 }); } catch (e) { /* keep the last frame */ }
    cost = performance.now() - t0;
    cur[cell] = k; shown[cell] = i; const ad = MOE_ADS[((i % MOE_ADS.length) + MOE_ADS.length) % MOE_ADS.length]; cols[cell] = hueCol(o.hue ? o.hue(i) : ad.pal ? ad.pal[0] : (ad.hue || 0)); tex.needsUpdate = true;      // (o.paint, o.hue: a district with programmes of its own — urban_art.js)
  };
  paint(0, 0); paint(1, 0);
  return {
    tex, col: (cell) => cols[cell], shown: (cell) => shown[cell],
    update(t) {
      const fps = kit.q.vid || 0;
      if (fps > 0) {
        // (a list of its own: the change of programme is painted in the frame it falls in, whatever the pace below —
        //  the walls of the district keep in step by it)
        if (seq) for (let cell = 0; cell < 2; cell++) if (prog(cell, t) !== cur[cell]) { last = t; flip = cell; paint(cell, t); return; }
        // never more than a few per cent of a frame's time goes into repainting, however heavy the picture is
        if (t - last >= Math.max(1 / fps, cost * 0.03)) { last = t; flip ^= 1; paint(flip, t); }
      } else if (kit.qname !== 'low' || held()) { for (let cell = 0; cell < 2; cell++) if (prog(cell, t) !== cur[cell] && t - last > 0.5) { last = t; paint(cell, t); } }
    },
  };
}

// ------------------------------------------------------------------ video walls
// atlas: AdAtlas texture; progs: up to 8 rects of it shown in turn; ticker: rect of a text strip (or null); live: makeLiveAds()
export class VideoSet {
  constructor(tex, progs, ticker, live) { this.tex = tex; this.progs = progs.slice(0, 8); this.ticker = ticker; this.live = live; this.p = []; this.uv = []; this.s = []; this.d = []; this.i = []; this.n = 0; }
  // o: { phase, period, gain, pitch (LED spacing, m), live: 0 | 1 | 2 (which live cell it carries, 0 = the programmes), ticker: fraction of the height }
  add(c, right, w, h, o = {}) {
    const ph = o.phase || 0, per = o.period || 8, gain = o.gain || 2.6, pitch = o.pitch || 0.05, lv = o.live || 0, tk = o.ticker !== undefined ? o.ticker : (this.ticker ? 0.09 : 0);
    for (const [sx, sy, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) { this.p.push(c.x + right.x * sx * w / 2, c.y + sy * h / 2, c.z + right.z * sx * w / 2); this.uv.push(u, v); this.s.push(ph, per, gain, pitch); this.d.push(w, h, lv, tk); }
    const b = this.n * 4; this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); this.n++;
    const B = this.progs, nb = B.length, out = [0, 0, 0], live = this.live;
    return { col: (t) => {
      if (lv && live) { const a = live.col(lv - 1); for (let j = 0; j < 3; j++) out[j] = Math.pow(a[j], 2.2); return out; }
      const q = t / per + ph, k = Math.floor(q), f = q - k, m = Math.min(1, Math.max(0, (f - 0.86) / 0.14)), a = B[((k % nb) + nb) % nb].col, e = B[(((k + 1) % nb) + nb) % nb].col;
      for (let j = 0; j < 3; j++) out[j] = Math.pow(a[j] + (e[j] - a[j]) * m, 2.2); return out; } };
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aScr', new THREE.Float32BufferAttribute(this.s, 4)); g.setAttribute('aDim', new THREE.Float32BufferAttribute(this.d, 4));
    g.setIndex(this.i);
    const rects = [], asp = []; for (let i = 0; i < 8; i++) { const r = this.progs[i % this.progs.length]; rects.push(new THREE.Vector4(r[0], r[1], r[2], r[3])); asp.push(r.asp || 1.78); }
    const tk = this.ticker || this.progs[0];
    const m = registerMat(new THREE.ShaderMaterial({
      uniforms: Object.assign({}, KU, { tAtlas: { value: this.tex }, tLive: { value: this.live ? this.live.tex : this.tex }, uBill: { value: rects }, uAsp: { value: asp }, uNB: { value: this.progs.length }, uTick: { value: new THREE.Vector4(tk[0], tk[1], tk[2], tk[3]) }, uTickAsp: { value: tk.asp || 26.8 }, uBurst: { value: new THREE.Vector4(1, 0.2, 0.8, 0) } }), extensions: { derivatives: true },
      vertexShader: /* glsl */`attribute vec4 aScr; attribute vec4 aDim; uniform vec4 uBill[8]; uniform float uAsp[8]; uniform float uNB, uTime;
        varying vec2 vUv; varying vec4 vRa; varying vec4 vRb; varying vec4 vP; varying vec4 vDim; varying vec2 vAsp; varying vec3 vW;
        void main(){ float t = uTime / aScr.y + aScr.x, k = floor(t);
          int ia = int(mod(k, uNB)), ib = int(mod(k + 1.0, uNB));
          vRa = uBill[ia]; vRb = uBill[ib]; vAsp = vec2(uAsp[ia], uAsp[ib]);
          vP = vec4(smoothstep(0.86, 1.0, t - k), aScr.z, aScr.w, aScr.x); vUv = uv; vDim = aDim;
          vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`precision highp float; uniform sampler2D tAtlas, tLive; uniform vec4 uTick, uBurst; uniform float uTickAsp;
        varying vec2 vUv; varying vec4 vRa; varying vec4 vRb; varying vec4 vP; varying vec4 vDim; varying vec2 vAsp; varying vec3 vW;
        ${KIT_GLSL}
        vec2 fill(vec2 cu, float k, float zoom){ vec2 q = cu - 0.5; if (k > 1.0) q.y /= k; else q.x *= k; return clamp(q * zoom + 0.5, 0.004, 0.996); }
        void main(){
          // programme area above an optional news crawl; pictures are cropped to the screen's shape, with a slow push-in
          float tk = vDim.w, sa = vDim.x / (vDim.y * (1.0 - tk));
          vec2 cu = vec2(vUv.x, (vUv.y - tk) / (1.0 - tk));
          float zoom = 0.92 + 0.04 * sin(uTime * 0.21 + vP.w * 40.0);
          // the cut between programmes is a glitch: rows slip sideways, blocks of the next picture break through, the colours part
          float tr = vP.x, gl = step(0.001, tr) * step(tr, 0.999) * sin(tr * 3.14159);
          float row = floor(cu.y * 22.0), tq = floor(uTime * 18.0);
          float slip = (kHash2(vec2(row, tq)) - 0.5) * 0.24 * gl * step(0.5, kHash2(vec2(row * 1.7, tq + 3.0)));
          vec2 cg = vec2(clamp(cu.x + slip, 0.0, 1.0), cu.y);
          float wipe = step(kHash2(floor(cg * vec2(7.0, 12.0)) + vP.w * 17.0), tr * 1.2 - 0.1);
          vec3 a = texture2D(tAtlas, vRa.xy + vRa.zw * fill(cg, sa / vAsp.x, zoom)).rgb, b = texture2D(tAtlas, vRb.xy + vRb.zw * fill(cg, sa / vAsp.y, zoom)).rgb;
          a.r = mix(a.r, texture2D(tAtlas, vRa.xy + vRa.zw * fill(cg + vec2(0.035 * gl, 0.0), sa / vAsp.x, zoom)).r, step(0.01, gl));
          vec3 c = mix(a, b, wipe) + vec3(0.25, 0.9, 1.0) * (gl * 0.5 * step(0.93, kHash2(vec2(row * 3.1, tq))));
          vec2 ql = fill(cu, sa / 2.0, 1.0);
          vec3 lv = texture2D(tLive, vec2((ql.x + max(vDim.z, 1.0) - 1.0) * 0.5, ql.y)).rgb;
          c = mix(c, lv, step(0.5, vDim.z));
          // a burst: the whole wall turns to one colour of moving chevrons and lights the street for a beat
          c = mix(c, uBurst.rgb * (0.5 + 0.5 * step(0.5, fract(cu.y * 5.0 + abs(cu.x - 0.5) * 3.0 - uTime * 1.8))), uBurst.a);
          float crawl = vUv.x * vDim.x / (vDim.y * max(tk, 0.01) * uTickAsp) + uTime * 0.014;
          vec3 tc = texture2D(tAtlas, uTick.xy + uTick.zw * vec2(fract(crawl), clamp(vUv.y / max(tk, 0.01), 0.04, 0.96))).rgb;
          c = mix(c, tc, step(vUv.y, tk));
          // the LED lattice shows when you stand close (closer still, each lamp parts into its red, green and blue dies); from afar it melts into the picture
          vec2 led = vUv * vDim.xy / vP.z, lf = fract(led); float fw = fwidth(led.x) + fwidth(led.y);
          float dots = smoothstep(0.5, 0.2, length(lf - 0.5)) * 1.7;
          vec3 dies = vec3(smoothstep(0.17, 0.07, abs(lf.x - 0.2)), smoothstep(0.17, 0.07, abs(lf.x - 0.5)), smoothstep(0.17, 0.07, abs(lf.x - 0.8))) * (smoothstep(0.46, 0.3, abs(lf.y - 0.5)) * 3.4);
          vec3 pix = mix(vec3(1.0), mix(vec3(dots), dies, clamp(1.0 - fw * 4.5, 0.0, 1.0)), clamp(1.0 - fw * 1.2, 0.0, 1.0));
          // scan lines, and the bright bar of the refresh rolling up the wall
          float bar = fract(vUv.y * 0.8 - uTime * 0.16 + vP.w * 3.0);
          float scan = (0.94 + 0.06 * sin(vUv.y * 46.0 - uTime * 8.0)) * (1.0 + 0.3 * exp(-bar * bar * 420.0)) * (1.0 + 0.6 * uBurst.a);
          vec3 lin = toLin(c) * pix * (vP.y * scan) + 0.004;
          gl_FragColor = vec4(kitFog(kitTone(lin), vW), 1.0); }`,
    }));
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'video';
    this.burst = m.uniforms.uBurst.value;       // rgb + amount: set it from the stage for a full-wall flash of colour
    return mesh;
  }
}

// ------------------------------------------------------------------ traffic signals that still run their cycle for nobody
// kinds: 0 green, 1 amber, 2 red (vehicles; group 0 / 1 take turns), 3 walk, 4 wait (pedestrians: all cross at once — the scramble phase)
export class SignalSet {
  constructor() { this.p = []; this.s = []; }
  add(p, kind, group = 0, size = 0.34) { this.p.push(p[0], p[1], p[2]); this.s.push(kind, group, size); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aSig', new THREE.Float32BufferAttribute(this.s, 3));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: KU.uTime, uPx: KU.uPx, uFogDensity: KU.uFogDensity }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`attribute vec3 aSig; uniform float uTime, uPx, uFogDensity; varying vec3 vC;
        void main(){ vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float d = max(-mv.z, 0.5);
          float c = fract(uTime / 46.0), g0 = aSig.y < 0.5 ? 0.0 : 0.34, gl = aSig.y < 0.5 ? 0.27 : 0.24;
          float isG = step(g0, c) * step(c, g0 + gl), isY = step(g0 + gl, c) * step(c, g0 + gl + 0.045);
          float walk = step(0.665, c) * step(c, 0.94), blink = c > 0.875 ? step(0.5, fract(uTime * 2.4)) : 1.0;
          float k = aSig.x, on = k < 0.5 ? isG : (k < 1.5 ? isY : (k < 2.5 ? 1.0 - isG - isY : (k < 3.5 ? walk * blink : 1.0 - walk)));
          vec3 col = k < 0.5 ? vec3(0.1, 1.0, 0.72) : (k < 1.5 ? vec3(1.0, 0.7, 0.1) : (k < 2.5 ? vec3(1.0, 0.1, 0.07) : (k < 3.5 ? vec3(0.15, 1.0, 0.6) : vec3(1.0, 0.13, 0.08))));
          float px = aSig.z * 5.0 * (1.0 + d * uFogDensity * 2.5) * uPx / d, pc = clamp(px, 3.0, 200.0);
          vC = col * on * 1.5 * exp(-uFogDensity * d * 0.5) * min(1.0, (px * px) / (pc * pc) + 0.2);
          gl_PointSize = pc; }`,
      fragmentShader: /* glsl */`precision highp float; varying vec3 vC;
        void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; float a = smoothstep(0.22, 0.17, r) * 1.6 + exp(-r * r * 9.0) * 0.5 + 0.16 * exp(-r * 3.2); a *= smoothstep(1.0, 0.6, r); gl_FragColor = vec4(vC * a, 1.0); }`,
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 6; pts.name = 'signals';
    return pts;
  }
}
const GALV = { col: 0x8a8f94, rough: 0.45, metal: 0.8 }, DARK = { col: 0x1c1d21, rough: 0.55, metal: 0.4 }, HOUSING = { col: 0x55585c, rough: 0.5, metal: 0.3 };
// slim grey mast with an arm over the carriageway (towards local -x), a horizontal three-lens head facing local -z, and a
// pedestrian head on the mast. o: { arm, group, ped (false = none), h }
export function signalMast(kit, sig, x, z, ry = 0, o = {}) {
  const b = kit.batch('props'), arm = o.arm !== undefined ? o.arm : 5.4, h = o.h || 6.3, grp = o.group || 0, fz = o.flip ? 1 : -1;
  const cs = Math.cos(ry), sn = Math.sin(ry), W = (lx, y, lz) => [x + cs * lx + sn * lz, y, z - sn * lx + cs * lz];
  b.at(x, 0, z, ry);
  b.tube([0, 0, 0], [0, 0.9, 0], 0.15, 0.12, 10, GALV).tube([0, 0.9, 0], [0, h + 0.5, 0], 0.1, 0.075, 8, GALV);
  b.box(0.0, 1.25, -0.14, 0.2, 0.3, 0.1, { col: 0xd8b800, rough: 0.6 });          // push-button box
  if (arm > 0) {
    b.tube([0, h - 0.4, 0], [-arm, h, 0], 0.07, 0.05, 6, GALV).tube([0, h + 0.4, 0], [-arm * 0.6, h + 0.05, 0], 0.022, 0.022, 4, GALV);
    const hx = -(arm - 0.75);
    b.box(hx, h - 0.02, 0, 1.34, 0.46, 0.22, HOUSING);
    for (let i = 0; i < 3; i++) {
      const lx = hx + 0.42 - i * 0.42;
      b.tube([lx, h - 0.02, fz * 0.11], [lx, h - 0.02, fz * 0.14], 0.15, 0.15, 12, { col: [0x0a1a16, 0x1a1608, 0x1a0a0a][i], rough: 0.3, caps: 2 });
      b.box(lx, h + 0.17, fz * 0.22, 0.34, 0.03, 0.22, DARK);
      sig.add(W(lx, h - 0.02, fz * 0.17), i, grp, 0.3);
    }
    // street-name plate under the arm
    b.box(-arm * 0.45, h - 0.5, 0, 1.3, 0.34, 0.04, { col: 0x1a4a9a, rough: 0.5 });
  }
  if (o.ped !== false) {
    const pz = o.pedFlip ? -fz : fz;
    b.box(0.0, 2.95, pz * 0.2, 0.36, 0.76, 0.18, HOUSING); b.box(0, 3.36, pz * 0.3, 0.4, 0.03, 0.2, DARK);
    b.box(0.0, 3.13, pz * 0.295, 0.26, 0.26, 0.02, { col: 0x1a0c0c, rough: 0.3 }); b.box(0.0, 2.77, pz * 0.295, 0.26, 0.26, 0.02, { col: 0x0a1a12, rough: 0.3 });
    sig.add(W(0, 3.13, pz * 0.33), 4, 0, 0.22); sig.add(W(0, 2.77, pz * 0.33), 3, 0, 0.22);
  }
  b.pop();
  kit.contact(x, z, 0.5, 0.6);
}

// ------------------------------------------------------------------ buildings that do not stand square
// the four street faces of a FacadeSet building: k = 'pz' | 'nz' | 'px' | 'nx' -> { c: [x, z] foot of the face's centre, n: outward normal, al: along, len, bit }
export function faceOf(b, k) {
  const cs = Math.cos(b.rot || 0), sn = Math.sin(b.rot || 0);
  const N = { pz: [sn, cs], nz: [-sn, -cs], px: [cs, -sn], nx: [-cs, sn] }[k], half = k === 'pz' || k === 'nz' ? b.d / 2 : b.w / 2;
  return { b, n: N, al: [N[1], -N[0]], c: [b.x + N[0] * half, b.z + N[1] * half], len: k === 'pz' || k === 'nz' ? b.w : b.d, bit: { pz: 1, nz: 2, px: 4, nx: 8 }[k] };
}
// a point on a face: t metres along it from its centre, at height y, `out` metres off the wall
export const onFace = (f, t, y, out = 0) => [f.c[0] + f.al[0] * t + f.n[0] * out, y, f.c[1] + f.al[1] * t + f.n[1] * out];
// dark, damp band where every building meets the pavement (painted into the ground's cleanliness channel)
export function groundContact(P, list, lim) {
  P.dirt((c) => {
    c.lineWidth = 1.5; c.lineJoin = 'round';
    for (const b of list) { if (b.far || b.y > 0.5 || Math.abs(b.x) - b.w > lim || Math.abs(b.z) - b.d > lim) continue; c.save(); c.translate(b.x, b.z); c.rotate(-(b.rot || 0)); c.strokeRect(-b.w / 2, -b.d / 2, b.w, b.d); c.fillRect(-b.w / 2, -b.d / 2, b.w, b.d); c.restore(); }
  }, 0.62);
}

// ------------------------------------------------------------------ the railway on its steel bridge
// Built in a local frame whose x axis runs along the track: o = { x, z, ry, span (length of steel), width, yB (underside), yT (top of the
// girders), col, colD, piers: [local x of each row], truss: height of a through truss above the deck (0 = plate girders only),
// clearance: sign rect on the south side (optional, with `signs`), masts: true, lights: true, deckLen: length of ballast and rails }
export function railBridge(kit, o) {
  const st = kit.batch('steel', { det: texSteel(), detN: 0.9, detA: 0.9 }), cc = kit.batch('conc', { det: texConcrete(), detN: 0.5, detA: 0.9 }), pr = kit.batch('props'), A = propsAtlas().r;
  const L = o.span || 36, Wd = o.width || 10, YB = o.yB || 5.7, YT = o.yT || 8.1, hz = Wd / 2 - 0.25, DL = o.deckLen || 276;
  const G = { col: o.col || 0x4d6a60, rough: 0.5, metal: 0.35 }, GD = { col: o.colD || 0x3b524a, rough: 0.5, metal: 0.35 }, RAILC = { col: 0x5c6468, rough: 0.5, metal: 0.6 };
  const cs = Math.cos(o.ry || 0), sn = Math.sin(o.ry || 0), W = (lx, y, lz) => [o.x + cs * lx + sn * lz, y, o.z - sn * lx + cs * lz];
  for (const q of [st, cc, pr]) q.at(o.x, 0, o.z, o.ry || 0);
  for (const s of [-1, 1]) {
    const z = s * hz;
    st.box(0, (YB + YT) / 2, z, L, YT - YB, 0.3, G);
    st.box(0, YT + 0.06, z, L, 0.12, 0.8, GD); st.box(0, YB - 0.06, z, L, 0.12, 0.8, GD);
    for (let x = -L / 2 + 0.95; x <= L / 2 - 0.9; x += 1.5) st.box(x, (YB + YT) / 2, z + s * 0.21, 0.07, YT - YB - 0.1, 0.14, GD);       // web stiffeners
    st.box(0, YT + 0.75, z, L, 0.06, 0.06, GD); for (let x = -L / 2; x <= L / 2; x += 2) st.box(x, YT + 0.42, z, 0.05, 0.7, 0.05, GD);     // walkway rail
    // warning band over the carriageway
    if (o.hazard !== false) for (let x = -9; x < 9; x += 3) { const xa = s < 0 ? x + 3 : x, xb = s < 0 ? x : x + 3, zz = z + s * 0.3; pr.quad([xa, YB + 0.02, zz], [xb, YB + 0.02, zz], [xb, YB + 0.42, zz], [xa, YB + 0.42, zz], { uv: A.hazard, col: 0xffffff, rough: 0.5 }); }
    if (o.truss) {
      // through truss: top chord, verticals and diagonals in riveted box sections
      const TH = o.truss, n = Math.max(4, Math.round(L / 6)), dx = L / n, y0 = YT + 0.1, y1 = YT + TH;
      st.box(0, y1, z, L - dx, 0.5, 0.5, G);
      for (let i = 0; i <= n; i++) { const x = -L / 2 + i * dx; if (i > 0 && i < n) st.box(x, (y0 + y1) / 2, z, 0.3, TH, 0.34, GD); }
      for (let i = 0; i < n; i++) { const xa = -L / 2 + i * dx, xb = xa + dx, up = i % 2 === 0; if (i === 0) st.tube([xa, y0, z], [xb, y1, z], 0.26, 0.26, 4, G); else if (i === n - 1) st.tube([xa, y1, z], [xb, y0, z], 0.26, 0.26, 4, G); else st.tube([xa, up ? y0 : y1, z], [xb, up ? y1 : y0, z], 0.17, 0.17, 4, GD); }
    }
  }
  if (o.truss) { const TH = o.truss, n = Math.max(4, Math.round(L / 6)), dx = L / n, y1 = YT + TH; for (let i = 1; i < n; i++) { const x = -L / 2 + i * dx; st.box(x, y1, 0, 0.26, 0.3, Wd - 0.5, GD); if (i < n - 1) st.tube([x, y1, -hz], [x + dx, y1, hz], 0.09, 0.09, 4, GD); } }
  cc.box(0, YB + 0.85, 0, L, 0.4, Wd - 0.6, { col: 0x66645e, rough: 0.9 });
  for (let x = -L / 2 + 1.5; x <= L / 2 - 1.4; x += 3) st.box(x, YB + 0.4, 0, 0.28, 0.7, Wd - 0.6, GD);                      // cross beams
  for (const z of [-Wd * 0.26, Wd * 0.26]) st.box(0, YB + 0.25, z, L, 0.5, 0.3, GD);                                         // stringers
  for (const px of (o.piers || [])) {
    const mid = Math.abs(px) < 1, w = mid ? 0.7 : 0.95;
    for (const z of [-hz + 0.95, hz - 0.95]) { st.box(px, YB / 2 - 0.1, z, w, YB - 0.2, w, G); cc.box(px, 0.4, z, 1.5, 0.8, 1.5, { col: 0x77756e, rough: 0.9 }); st.box(px, YB - 0.45, z, 1.7, 0.3, 1.3, GD);
      if (o.hazard !== false) pr.box(px, 1.0, z, w + 0.03, 1.2, w + 0.03, { col: 0xffffff, rough: 0.6, uv: null, faces: { nz: { uv: A.hazard }, pz: { uv: A.hazard }, px: { uv: A.hazard }, nx: { uv: A.hazard } }, skip: 'py,ny' });
      const q = W(px, 0, z); kit.contact(q[0], q[2], 1.6, 0.5); }
    st.box(px, 3.3, 0, 0.24, 0.24, Wd - 2.4, GD); st.tube([px, 0.8, -hz + 0.95], [px, YB - 0.5, hz - 0.95], 0.06, 0.06, 5, GD); st.tube([px, YB - 0.5, -hz + 0.95], [px, 0.8, hz - 0.95], 0.06, 0.06, 5, GD);
  }
  // ballast, rails
  const yD = YB + 1.13;
  cc.box(0, yD, 0, DL, 0.16, Wd - 1.8, { col: 0x2e2c2a, rough: 1 });
  for (const z of [-2.52, -1.08, 1.08, 2.52]) st.box(0, yD + 0.14, z, DL, 0.14, 0.07, { col: 0x5a5046, rough: 0.35, metal: 0.9 });
  // strip lights under the deck
  if (o.lights !== false) for (const x of [-7.5, 7.5]) { for (const z of [-1.6, 1.6]) { pr.box(x, YB + 0.16, z, 1.3, 0.06, 0.16, { col: [0.86, 0.94, 1.0], emis: 6 }); const q = W(x, YB + 0.1, z); kit.glow(q, [0.6, 0.72, 0.8], 1.6, 0, 0); } const q = W(x, YB - 0.3, 0); kit.light(q[0], q[1], q[2], [0.84, 0.92, 1.0], 12, 16); }
  // overhead line equipment
  if (o.masts !== false) {
    const step = 31, n = Math.floor(DL / 2 / step);
    for (let i = -n; i <= n; i++) {
      const x = i * step + 15;
      for (const z of [-hz - 0.45, hz + 0.45]) st.tube([x, yD, z], [x, yD + 6.5, z], 0.13, 0.1, 8, RAILC);
      st.box(x, yD + 6.3, 0, 0.2, 0.3, Wd - 0.2, RAILC); st.box(x, yD + 5.6, 0, 0.1, 0.1, Wd - 0.2, RAILC);
      for (const z of [-1.8, 1.8]) { st.tube([x, yD + 5.6, z], [x + 0.9, yD + 5.15, z], 0.03, 0.03, 4, { col: 0x8a8f94, metal: 0.8, rough: 0.4 }); st.cyl(x, yD + 5.65, z, 0.05, 0.07, 0.3, 6, { col: 0x6a4a3a, rough: 0.4 }); }
      if (i < n) for (const z of [-1.8, 1.8]) { kit.cables.span(W(x, yD + 5.12, z), W(x + step, yD + 5.12, z), 0.03, 0.012, 4); kit.cables.span(W(x, yD + 6.0, z), W(x + step, yD + 6.0, z), 0.55, 0.014, 10); for (let k = 1; k < 6; k++) { const t = k / 6, xx = x + step * t; kit.cables.line([W(xx, yD + 6.0 - 0.55 * 4 * t * (1 - t), z), W(xx, yD + 5.14, z)], 0.008); } }
    }
  }
  for (const q of [st, cc, pr]) q.pop();
  return { W, yDeck: yD + 0.09, G, GD };
}
// a train on that bridge: returns { holder (add to the root), train, set(phase 0..1) }
export function bridgeTrain(o, train, lane, run = 760) {
  const holder = new THREE.Group(); holder.position.set(o.x, 0, o.z); holder.rotation.y = o.ry || 0;
  train.group.position.set(-999, o.yDeck, lane); holder.add(train.group);
  return { holder, train, set: (ph, dir) => { train.group.position.x = (ph - 0.5) * run * dir; return train.group.position.x; } };
}

// ------------------------------------------------------------------ vehicles left where the lockdown caught them
const TYRE = { col: 0x101012, rough: 0.9 }, GLASS = { col: 0x0c1014, rough: 0.08, metal: 0.4 }, CHROME = { col: 0xc8ccd0, rough: 0.2, metal: 0.95 };
function wheels(b, xs, zs, r, w) { for (const x of xs) for (const z of zs) { b.tube([x, r, z - w / 2], [x, r, z + w / 2], r, r, 12, Object.assign({ caps: 2 }, TYRE)); b.tube([x, r, z - w / 2 - 0.01], [x, r, z + w / 2 + 0.01], r * 0.55, r * 0.55, 8, { col: 0x8a8d92, rough: 0.35, metal: 0.8, caps: 2 }); } }
// saloon car / taxi from a side profile swept across its width. o: { col, band (second colour along the sill), taxi, lamps }
export function car(kit, x, z, ry = 0, o = {}) {
  const b = kit.batch('props'), col = o.col !== undefined ? o.col : 0x1c5a3a, P = { col, rough: 0.28, metal: 0.55 }, hw = 0.86;
  b.at(x, 0, z, ry);
  // profile (x forward, y up), front bumper first, going over the roof to the tail
  const pf = [[2.28, 0.32], [2.3, 0.62], [2.12, 0.8], [1.2, 0.9], [0.55, 1.36], [-0.95, 1.4], [-1.55, 0.98], [-2.22, 0.92], [-2.3, 0.6], [-2.26, 0.32]];
  const glassSeg = { 3: 1, 5: 1 };
  for (let i = 0; i < pf.length - 1; i++) { const a = pf[i], c = pf[i + 1]; b.quad([a[0], a[1], hw], [a[0], a[1], -hw], [c[0], c[1], -hw], [c[0], c[1], hw], glassSeg[i] ? GLASS : P); }
  for (const s of [1, -1]) {
    for (let i = 0; i < pf.length - 1; i++) { const a = pf[i], c = pf[i + 1]; if (s > 0) b.quad([c[0], 0.32, hw], [a[0], 0.32, hw], [a[0], a[1], hw], [c[0], c[1], hw], P); else b.quad([a[0], 0.32, -hw], [c[0], 0.32, -hw], [c[0], c[1], -hw], [a[0], a[1], -hw], P); }
    // side glass, sill band, mirrors, door lines
    const zg = s * (hw + 0.006);
    const g = [[1.08, 0.93], [0.5, 1.3], [-0.9, 1.33], [-1.42, 0.98]];
    if (s > 0) b.quad([g[3][0], g[3][1], zg], [g[0][0], g[0][1], zg], [g[1][0], g[1][1], zg], [g[2][0], g[2][1], zg], GLASS); else b.quad([g[0][0], g[0][1], zg], [g[3][0], g[3][1], zg], [g[2][0], g[2][1], zg], [g[1][0], g[1][1], zg], GLASS);
    b.box(-0.2, 1.12, zg, 0.07, 0.42, 0.012, P);
    if (o.band !== undefined) b.box(0, 0.6, s * (hw + 0.008), 4.3, 0.2, 0.012, { col: o.band, rough: 0.4 });
    b.box(1.02, 0.98, s * (hw + 0.1), 0.1, 0.1, 0.18, P);
    for (const lx of [2.26, -2.27]) b.box(lx, 0.7, s * 0.6, 0.06, 0.13, 0.36, lx > 0 ? { col: [1.0, 0.96, 0.86], emis: o.lamps ? 5 : 0.25, rough: 0.2 } : { col: [1.0, 0.1, 0.08], emis: o.lamps ? 3.5 : 0.5, rough: 0.3 });
    if (o.hazard) kit.glow([x + Math.cos(ry) * 2.2 * s + Math.sin(ry) * 0.8, 0.72, z - Math.sin(ry) * 2.2 * s + Math.cos(ry) * 0.8], [1.0, 0.55, 0.1], 0.9, 0.9, 2);
  }
  b.box(0, 0.26, 0, 4.3, 0.2, 1.6, { col: 0x141416, rough: 0.8 });
  b.box(2.3, 0.42, 0, 0.08, 0.16, 1.5, CHROME); b.box(-2.3, 0.42, 0, 0.08, 0.16, 1.5, CHROME);
  wheels(b, [1.42, -1.38], [-0.8, 0.8], 0.32, 0.2);
  if (o.taxi) { b.box(-0.2, 1.5, 0, 0.3, 0.2, 0.62, { col: [1.0, 0.8, 0.3], emis: 4.5, rough: 0.4 }); b.box(-0.2, 1.4, 0, 0.36, 0.04, 0.7, DARK); }
  b.pop();
  if (o.taxi) kit.glow([x, 1.52, z], [1.0, 0.75, 0.3], 0.9, 0, 2);
  if (o.lamps) { const c2 = Math.cos(ry), s2 = Math.sin(ry); for (const s of [0.6, -0.6]) kit.glow([x + c2 * 2.35 + s2 * s, 0.7, z - s2 * 2.35 + c2 * s], [1.0, 0.95, 0.82], 1.4, 0, 2.5); kit.light(x + c2 * 4.5, 0.6, z - s2 * 4.5, [1.0, 0.95, 0.85], 5, 9); }
  kit.contact(x, z, 2.6, 0.34, [4.9, 2.0, ry]);
}
// city bus. o: { col, col2 (lower body), sign: [r,g,b] of the lit destination blind }
export function bus(kit, x, z, ry = 0, o = {}) {
  const b = kit.batch('props'), L = 10.6, Wd = 2.5, H = 3.05, c1 = o.col !== undefined ? o.col : 0xe8e4d8, c2 = o.col2 !== undefined ? o.col2 : 0x6a2c8a, P = { col: c1, rough: 0.35, metal: 0.3 };
  b.at(x, 0, z, ry);
  b.box(0, 0.36 + (H - 0.36) / 2, 0, L, H - 0.36, Wd, P);
  b.box(0, 0.75, 0, L + 0.02, 0.62, Wd + 0.02, { col: c2, rough: 0.35, metal: 0.3 }); b.box(0, 1.1, 0, L + 0.03, 0.07, Wd + 0.03, { col: 0xd8b03a, rough: 0.4, metal: 0.4 });
  for (const s of [1, -1]) {
    b.box(-0.3, 1.95, s * (Wd / 2 + 0.012), L - 1.9, 0.95, 0.02, GLASS);
    for (let i = 0; i < 6; i++) b.box(-L / 2 + 1.7 + i * 1.45, 1.95, s * (Wd / 2 + 0.02), 0.07, 0.97, 0.02, { col: 0x26272a, rough: 0.5 });
    // a few lit windows: the driver left the cabin lights on
    b.box(-0.3, 2.0, s * (Wd / 2 + 0.006), L - 2.2, 0.8, 0.01, { col: [0.9, 0.95, 1.0], emis: 0.5, rough: 0.6 });
    if (s > 0) for (const dx of [L / 2 - 1.5, -1.2]) b.box(dx, 1.5, s * (Wd / 2 + 0.014), 1.0, 2.05, 0.02, { col: 0x1a1c20, rough: 0.2, metal: 0.4 });
  }
  b.box(L / 2 + 0.012, 2.0, 0, 0.02, 1.25, Wd - 0.3, GLASS); b.box(-L / 2 - 0.012, 2.15, 0, 0.02, 0.8, Wd - 0.5, GLASS);
  b.box(L / 2 + 0.02, 2.82, 0, 0.03, 0.3, Wd - 0.5, { col: o.sign || [1.0, 0.62, 0.15], emis: 4, rough: 0.5 });
  for (const s of [1, -1]) { b.box(L / 2 + 0.02, 0.72, s * 0.85, 0.04, 0.16, 0.34, { col: [1.0, 0.96, 0.86], emis: 0.4, rough: 0.2 }); b.box(-L / 2 - 0.02, 0.9, s * 0.95, 0.04, 0.3, 0.2, { col: [1.0, 0.1, 0.08], emis: 0.6, rough: 0.3 }); }
  b.box(0, 0.24, 0, L - 0.3, 0.2, Wd - 0.2, { col: 0x141416, rough: 0.8 }); b.box(0, H + 0.1, -0.5, 2.6, 0.2, 1.5, { col: 0xb9b6ac, rough: 0.6 });
  wheels(b, [L / 2 - 2.0, -L / 2 + 2.6], [-Wd / 2 + 0.16, Wd / 2 - 0.16], 0.48, 0.3);
  b.pop();
  kit.glow([x + Math.cos(ry) * (L / 2 + 0.1), 2.82, z - Math.sin(ry) * (L / 2 + 0.1)], o.sign || [1.0, 0.62, 0.15], 1.4, 0, 2);
  kit.contact(x, z, 5, 0.34, [L + 0.5, Wd + 0.5, ry]);
}
// delivery scooter with a box on the rack
export function scooter(kit, x, z, ry = 0, col = 0xc8202a) {
  const b = kit.batch('props'), P = { col, rough: 0.35, metal: 0.3 };
  b.at(x, 0, z, ry, 1, 0, 0.09);
  wheels(b, [0.62, -0.6], [0], 0.24, 0.1);
  b.box(0.0, 0.42, 0, 0.9, 0.2, 0.3, P); b.tube([0.5, 0.3, 0], [0.42, 1.0, 0], 0.05, 0.04, 6, DARK); b.box(0.45, 0.72, 0, 0.1, 0.5, 0.36, P);
  b.tube([0.4, 1.0, -0.3], [0.4, 1.0, 0.3], 0.02, 0.02, 5, DARK); b.box(0.5, 0.95, 0, 0.08, 0.12, 0.14, { col: [1.0, 0.95, 0.85], emis: 0.3, rough: 0.2 });
  b.box(-0.25, 0.68, 0, 0.6, 0.12, 0.3, { col: 0x16161a, rough: 0.7 }); b.box(-0.72, 0.98, 0, 0.5, 0.5, 0.46, { col: 0xe8e4d8, rough: 0.6 }); b.box(-0.72, 1.0, 0.235, 0.36, 0.2, 0.01, { col, rough: 0.5 });
  b.tube([0.1, 0.02, 0.16], [0.0, 0.34, 0.1], 0.015, 0.015, 4, GALV);
  b.pop();
  kit.contact(x, z, 0.9, 0.4);
}
// bicycle leaning on its stand (two wheels as rings with a few spokes, a frame, a basket)
export function bicycle(kit, x, z, ry = 0, col = 0x2a5a8a) {
  const b = kit.batch('props'), F = { col, rough: 0.4, metal: 0.6 }, R = 0.33, RIM = { col: 0x9a9da2, rough: 0.3, metal: 0.8 };
  b.at(x, 0, z, ry, 1, 0, 0.12);
  for (const wx of [0.52, -0.52]) {
    for (let k = 0; k < 12; k++) { const a0 = k / 12 * 6.2832, a1 = (k + 1) / 12 * 6.2832; b.tube([wx + Math.cos(a0) * R, R + Math.sin(a0) * R, 0], [wx + Math.cos(a1) * R, R + Math.sin(a1) * R, 0], 0.022, 0.022, 4, TYRE); }
    for (let k = 0; k < 4; k++) { const a = k / 4 * 3.1416 + 0.3; b.tube([wx - Math.cos(a) * R, R - Math.sin(a) * R, 0], [wx + Math.cos(a) * R, R + Math.sin(a) * R, 0], 0.006, 0.006, 3, RIM); }
  }
  b.tube([0.52, R, 0], [0.36, 0.98, 0], 0.016, 0.016, 5, F).tube([0.36, 0.88, 0], [-0.22, 0.84, 0], 0.018, 0.018, 5, F).tube([0.36, 0.72, 0], [-0.1, 0.34, 0], 0.018, 0.018, 5, F).tube([-0.22, 0.9, 0], [-0.1, 0.34, 0], 0.018, 0.018, 5, F).tube([-0.1, 0.34, 0], [-0.52, R, 0], 0.014, 0.014, 5, F).tube([-0.22, 0.84, 0], [-0.52, R, 0], 0.012, 0.012, 5, F);
  b.tube([0.36, 0.98, -0.24], [0.36, 0.98, 0.24], 0.013, 0.013, 5, DARK); b.box(-0.24, 0.93, 0, 0.24, 0.05, 0.14, { col: 0x16161a, rough: 0.8 });
  b.box(0.6, 0.86, 0, 0.26, 0.2, 0.34, { col: 0x55585c, rough: 0.6, metal: 0.5, skip: 'py' });
  b.pop();
  kit.contact(x, z, 0.7, 0.5);
}
// a vinyl umbrella dropped in the road (open, on its side) or furled against a rail
export function umbrella(kit, x, z, ry = 0, col = 0xdfe6ea, open = true) {
  const b = kit.batch('props');
  if (open) { b.at(x, 0.36, z, ry, 1, 0, 1.25); b.lathe(0, 0, 0, [[0.52, 0], [0.44, 0.12], [0.26, 0.24], [0.02, 0.3]], 8, { col, rough: 0.25, metal: 0.1 }); b.tube([0, -0.5, 0], [0, 0.32, 0], 0.008, 0.008, 4, CHROME); b.tube([0, -0.5, 0], [0.06, -0.56, 0], 0.014, 0.014, 4, DARK); b.pop(); kit.contact(x, z, 0.6, 0.6); }
  else { b.tube([x, 0.02, z], [x + Math.sin(ry) * 0.2, 0.86, z + Math.cos(ry) * 0.2], 0.03, 0.02, 5, { col, rough: 0.4 }); }
}
// kerbside planter / flower box, steel bench: small things that stop a pavement looking swept
export function planter(kit, x, z, ry = 0, len = 1.8) {
  const b = kit.batch('props'); b.at(x, 0, z, ry);
  b.box(0, 0.26, 0, len, 0.52, 0.56, { col: 0x6f6b65, rough: 0.9 }); b.box(0, 0.56, 0, len - 0.12, 0.1, 0.44, { col: 0x1c2416, rough: 0.9 });
  for (let i = 0; i < Math.round(len / 0.36); i++) b.lathe(-len / 2 + 0.22 + i * 0.36, 0.56, (i % 2 ? 0.06 : -0.06), [[0.0, 0], [0.2, 0.1], [0.24, 0.3], [0.12, 0.5], [0.0, 0.56]], 6, { col: [0x2c4a26, 0x35552c, 0x26401f][i % 3], rough: 0.7 });
  b.pop(); kit.contact(x, z, len * 0.6, 0.5);
}
// steam breathing out of a grating or a roof vent: a few slow additive puffs (drawn with the stage's other effects)
export class SteamSet {
  constructor() { this.p = []; this.s = []; this.t = []; this.n = 0; }
  // tint: the colour of a lamp under the grating (the plume glows with it near its foot)
  add(x, y, z, h = 4, size = 1.6, col = [0.5, 0.5, 0.56], tint = null) { for (let k = 0; k < 5; k++) { this.p.push(x, y, z); this.s.push(k / 5 + (this.n * 0.37) % 1, h, size, col[0] * 0.3 + col[1] * 0.59 + col[2] * 0.11); this.t.push(tint ? tint[0] : 0, tint ? tint[1] : 0, tint ? tint[2] : 0); } this.n++; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aSt', new THREE.Float32BufferAttribute(this.s, 4)); g.setAttribute('aTint', new THREE.Float32BufferAttribute(this.t, 3));
    const m = registerMat(new THREE.ShaderMaterial({
      uniforms: Object.assign({}, KU), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`attribute vec4 aSt; attribute vec3 aTint; uniform float uTime, uPx; uniform vec4 uKLp[KNL]; uniform vec3 uKLc[KNL]; uniform vec3 uAmbSky; varying vec4 vC;
        void main(){ float t = fract(uTime * 0.11 + aSt.x); vec3 p = position;
          p.y += t * aSt.y; p.x += sin(t * 5.0 + aSt.x * 40.0) * 0.35 * t - t * t * 0.9; p.z += cos(t * 4.0 + aSt.x * 23.0) * 0.3 * t;
          vec3 lit = uAmbSky * 3.0; for (int i = 0; i < 6; i++) { vec3 L = uKLp[i].xyz - p; float d2 = dot(L, L); float w = max(1.0 - d2 * abs(uKLp[i].w), 0.0); lit += uKLc[i] * (w * w / (d2 + 8.0)); }
          vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          float d = max(-mv.z, 0.5); gl_PointSize = clamp(aSt.z * (0.5 + 1.6 * t) * uPx / d, 2.0, 420.0);
          vC = vec4(sqrt(lit) * aSt.w + aTint * ((1.0 - t) * (1.0 - t) * 0.5), smoothstep(0.0, 0.12, t) * (1.0 - t) * (1.0 - t)) * smoothstep(0.5, 2.0, d); }`,
      fragmentShader: /* glsl */`precision highp float; varying vec4 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; float a = exp(-r * r * 3.5) * smoothstep(1.0, 0.7, r); gl_FragColor = vec4(vC.rgb * vC.a * a * 1.15, 1.0); }`,
    }));
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7; pts.layers.set(1); pts.name = 'steam';
    return pts;
  }
}

// closed polygon with rounded corners: pts = [[x, z, radius], ...]
export function roundedPath(c, pts, begin = true) {
  const n = pts.length, l = pts[n - 1], f = pts[0];
  if (begin) c.beginPath();
  c.moveTo((l[0] + f[0]) / 2, (l[1] + f[1]) / 2);
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; if (p[2] > 0) c.arcTo(p[0], p[1], q[0], q[1], p[2]); else c.lineTo(p[0], p[1]); }
  c.closePath();
}
// a bank of capsule-toy machines, two high, n wide, facing local +z
const CAPS = [0xe8384a, 0x38a8e8, 0xf0c020, 0x48c868, 0xe868b8, 0xf08030, 0x8858d8, 0x30c8c0];
export function gachaRow(kit, x, z, ry = 0, n = 6) {
  const b = kit.batch('props'), R = kit.R;
  b.at(x, 0, z, ry);
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
    const cx = (i - (n - 1) / 2) * 0.54, y = 0.1 + j * 0.68, c = CAPS[Math.floor(R() * CAPS.length) % CAPS.length];
    b.box(cx, y + 0.17, 0, 0.5, 0.34, 0.46, { col: 0xf0f0ee, rough: 0.4 }); b.box(cx, y + 0.5, 0, 0.5, 0.32, 0.46, { col: 0xdfe8ee, rough: 0.12, metal: 0.2 });
    b.box(cx, y + 0.5, 0.236, 0.42, 0.26, 0.01, { col: c, emis: 0.9, rough: 0.5 }); b.box(cx, y + 0.21, 0.236, 0.2, 0.14, 0.01, { col: 0x26272a, rough: 0.4 }); b.box(cx + 0.16, y + 0.1, 0.236, 0.1, 0.06, 0.01, { col: 0xd8121b, rough: 0.5 });
  }
  b.box(0, 0.05, 0, n * 0.54 + 0.06, 0.1, 0.5, { col: 0x3a3d42, rough: 0.6, metal: 0.5 }); b.box(0, 1.52, 0, n * 0.54 + 0.06, 0.12, 0.5, { col: 0xd8121b, rough: 0.5 });
  b.pop();
  kit.light(x + Math.sin(ry) * 1.2, 1.0, z + Math.cos(ry) * 1.2, [1.0, 0.95, 0.9], 2.5, 6); kit.contact(x, z, n * 0.36, 0.45);
}
// standing panel with an illustrated character (a board on a foot), facing local +z
export function standee(kit, boards, x, z, ry, rect, h = 1.75) {
  const b = kit.batch('props'), w = h * (rect.asp || 0.66), cs = Math.cos(ry), sn = Math.sin(ry);
  b.at(x, 0, z, ry); b.box(0, 0.03, -0.12, w * 0.8, 0.06, 0.5, { col: 0x26272a, rough: 0.6 }); b.box(0, h / 2 + 0.06, -0.03, w + 0.04, h + 0.04, 0.03, { col: 0xe8e8e6, rough: 0.6 }); b.tube([0, 0.06, -0.34], [0, h * 0.7, -0.05], 0.015, 0.015, 4, { col: 0x8a8f94, rough: 0.45, metal: 0.8 }); b.pop();
  boards.add(new THREE.Vector3(x + sn * 0.0, h / 2 + 0.06, z + cs * 0.0), new THREE.Vector3(cs, 0, -sn), w, h, rect, 0.95, 0, null, 1.3);
  kit.contact(x, z, 0.6, 0.5);
}
// nobori: the tall cloth flag shops stand at the kerb
export function nobori(kit, x, z, ry, col = 0xd8121b, h = 2.9) {
  const b = kit.batch('props');
  b.tube([x, 0, z], [x, h, z], 0.018, 0.014, 5, { col: 0xd8d8d4, rough: 0.5 }); b.cyl(x, 0, z, 0.16, 0.14, 0.1, 8, { col: 0x55585c, rough: 0.7 });
  const cs = Math.cos(ry), sn = Math.sin(ry), w = 0.52, a = [x, h - 1.9, z], c = [x + cs * w, h - 0.05, z - sn * w];
  b.quad(a, [c[0], a[1], c[2]], c, [a[0], c[1], a[2]], { col, rough: 0.8, both: true, sway: [0.03, 0.09, 0.07, 0] });
  b.quad([a[0], a[1] + 1.2, a[2] + 0.004], [c[0], a[1] + 1.2, c[2] + 0.004], [c[0], a[1] + 1.55, c[2] + 0.004], [a[0], a[1] + 1.55, a[2] + 0.004], { col: 0xffffff, rough: 0.8, both: true, sway: [0.02, 0.07, 0.07, 0.01] });
}

// what clings to a street face above the shops: rain pipes, condensers on brackets, a conduit or two (f = faceOf(...))
export function faceClutter(kit, f, o = {}) {
  const b = kit.batch('props'), R = kit.R, bd = f.b, len = f.len, h = bd.h, gf = bd.gf || 4.2, fh = bd.floorH || 3.4;
  const ry = Math.atan2(f.n[0], f.n[1]), P = { col: 0x6a6c6e, rough: 0.6, metal: 0.5 };
  const np = len > 10 ? 2 : 1;
  for (let i = 0; i < np; i++) { const t = (i ? 1 : -1) * (len / 2 - 0.5 - R() * 0.6), a = onFace(f, t, gf - 0.4, 0.12), c = onFace(f, t, h - 0.3, 0.12); b.tube(a, c, 0.06, 0.06, 5, P); for (let y = gf + 1; y < h - 1; y += fh * 2) { const q = onFace(f, t, y, 0.06); b.box(q[0], q[1], q[2], 0.2, 0.06, 0.2, P); } }
  const na = o.ac !== undefined ? o.ac : Math.floor(1 + R() * Math.min(5, len / 3));
  for (let i = 0; i < na; i++) {
    const t = (R() - 0.5) * (len - 2.4), fl = 1 + Math.floor(R() * Math.max(1, Math.floor((h - gf) / fh) - 1)), y = gf + fl * fh + 0.25, q = onFace(f, t, y, 0.02);
    b.at(q[0], q[1], q[2], ry); b.box(0, 0.3, 0.2, 0.82, 0.58, 0.32, { col: 0xb9b6ac, rough: 0.6, metal: 0.2, faces: { pz: { col: 0x8f8d86 } } }); b.tube([0.12, 0.3, 0.365], [0.12, 0.3, 0.375], 0.22, 0.22, 10, { col: 0x26272a, rough: 0.6, caps: 1 });
    b.box(0, -0.02, 0.2, 0.9, 0.04, 0.4, P); b.tube([-0.38, 0.0, 0.36], [-0.38, -0.5, 0.02], 0.02, 0.02, 4, P); b.tube([0.38, 0.0, 0.36], [0.38, -0.5, 0.02], 0.02, 0.02, 4, P); b.pop();
  }
}

// The occupier's paper on every barricade of a ward: wanted notices for the heroine either side of the castle lord's edict.
// Sets kit.notice (the barricade prefab calls it); add mesh() to the stage root before the stage is assembled.
export function makeNotices(kit) {
  const A = new AdAtlas(512, 256, Math.max(0.75, kit.q.ad)), W = A.moe(168, 252, moeAdIndex('wanted')), E = A.moe(168, 252, moeAdIndex('edict')), boards = new BoardSet(A.texture());
  kit.notice = (x, z, ry, w) => {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (const s of [1, -1]) for (const q of [-1.1, 0, 1.1]) { if (Math.abs(q) > w / 2 - 0.5) continue; boards.add(new THREE.Vector3(x + cs * q + sn * s * 0.14, 1.0, z - sn * q + cs * s * 0.14), new THREE.Vector3(cs * s, 0, -sn * s), 0.62, 0.93, q ? W : E, 0.9, 0, null, 1.4); }
  };
  return { boards, mesh: () => boards.build() };
}
