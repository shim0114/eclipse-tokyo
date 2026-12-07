// Realistic city kit — signage and painted atlases (everything typeset on canvas; every name here is invented).
//   Duo      draws the same shapes on a colour canvas and an emission canvas (alpha of the final texture = how much it glows)
//   Atlas    shelf-packs painted cells into one texture and hands back their uv rects
//   painters lightbox signs, tenant directories, billboards, shopfront pieces, the imperial crest
import { mkCanvas, TQ, noiseCanvas } from './realtex.js';

// System faces only: web fonts arrive in unicode slices, and a sign set half in one face and half in the fallback looks wrong.
export const F_GOTHIC = '"Hiragino Kaku Gothic ProN","Hiragino Sans","Yu Gothic","YuGothic","Meiryo","Noto Sans CJK JP","Noto Sans JP",sans-serif';
export const F_MINCHO = '"Hiragino Mincho ProN","Yu Mincho","YuMincho","Noto Serif CJK JP","Noto Serif JP",serif';
export const F_LATIN = '"Chakra Petch","Arial Narrow","Helvetica Neue",Arial,sans-serif';
// the brush face is used only when every glyph of the string is already there
try { if (document.fonts && document.fonts.load) { document.fonts.load('400 40px "Yuji Boku"', '月雷門提灯浅草屋酒茶菓子祭江戸'); document.fonts.load('400 40px "Zen Antique"', '月面帝政封鎖天ノ柱'); } } catch (e) { /* optional */ }
export function brushFont(text) { try { if (document.fonts.check('400 40px "Yuji Boku"', text)) return '"Yuji Boku",' + F_MINCHO; } catch (e) { /* fall through */ } return F_MINCHO; }

const grey = (v) => { const n = Math.max(0, Math.min(255, Math.round(v * 255))); return `rgb(${n},${n},${n})`; };
const ROT = 'ー―-–—〜~…（）()「」『』【】＝=';
const SMALL = 'ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ';

export class Duo {
  constructor(w, h, bg = '#000') {
    this.w = w; this.h = h; this.cc = mkCanvas(w, h); this.ec = mkCanvas(w, h);
    this.c = this.cc.getContext('2d'); this.e = this.ec.getContext('2d');
    this.c.fillStyle = bg; this.c.fillRect(0, 0, w, h); this.e.fillStyle = '#000'; this.e.fillRect(0, 0, w, h);
  }
  both(fn) { fn(this.c); fn(this.e); return this; }
  save() { return this.both((x) => x.save()); }
  restore() { return this.both((x) => x.restore()); }
  translate(x, y) { return this.both((q) => q.translate(x, y)); }
  scale(x, y) { return this.both((q) => q.scale(x, y)); }
  rotate(a) { return this.both((q) => q.rotate(a)); }
  clip(x, y, w, h) { return this.both((q) => { q.beginPath(); q.rect(x, y, w, h); q.clip(); }); }
  alpha(a) { return this.both((q) => { q.globalAlpha = a; }); }
  rect(x, y, w, h, col, em = 0) { this.c.fillStyle = col; this.c.fillRect(x, y, w, h); this.e.fillStyle = grey(em); this.e.fillRect(x, y, w, h); return this; }
  // vertical (or horizontal) gradient; stops = [[t, colour, emission], ...]
  grad(x, y, w, h, stops, horiz = false) {
    const gc = horiz ? this.c.createLinearGradient(x, 0, x + w, 0) : this.c.createLinearGradient(0, y, 0, y + h);
    const ge = horiz ? this.e.createLinearGradient(x, 0, x + w, 0) : this.e.createLinearGradient(0, y, 0, y + h);
    for (const [t, col, em] of stops) { gc.addColorStop(t, col); ge.addColorStop(t, grey(em || 0)); }
    this.c.fillStyle = gc; this.c.fillRect(x, y, w, h); this.e.fillStyle = ge; this.e.fillRect(x, y, w, h); return this;
  }
  glow(x, y, r, col, em = 1) {   // soft radial blob (lamp behind paper, bulbs)
    const gc = this.c.createRadialGradient(x, y, 0, x, y, r), ge = this.e.createRadialGradient(x, y, 0, x, y, r);
    gc.addColorStop(0, col); gc.addColorStop(1, 'rgba(0,0,0,0)'); ge.addColorStop(0, grey(em)); ge.addColorStop(1, 'rgba(0,0,0,0)');
    this.c.fillStyle = gc; this.c.fillRect(x - r, y - r, r * 2, r * 2);
    this.e.save(); this.e.globalCompositeOperation = 'lighter'; this.e.fillStyle = ge; this.e.fillRect(x - r, y - r, r * 2, r * 2); this.e.restore(); return this;
  }
  poly(pts, col, em = 0) { this.both((q) => { q.beginPath(); pts.forEach((p, i) => (i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1]))); q.closePath(); }); this.c.fillStyle = col; this.c.fill(); this.e.fillStyle = grey(em); this.e.fill(); return this; }
  circle(x, y, r, col, em = 0) { this.both((q) => { q.beginPath(); q.arc(x, y, r, 0, Math.PI * 2); }); this.c.fillStyle = col; this.c.fill(); this.e.fillStyle = grey(em); this.e.fill(); return this; }
  ring(x, y, r, lw, col, em = 0) { this.both((q) => { q.beginPath(); q.arc(x, y, r, 0, Math.PI * 2); q.lineWidth = lw; }); this.c.strokeStyle = col; this.c.stroke(); this.e.strokeStyle = grey(em); this.e.stroke(); return this; }
  line(x0, y0, x1, y1, lw, col, em = 0) { this.both((q) => { q.beginPath(); q.moveTo(x0, y0); q.lineTo(x1, y1); q.lineWidth = lw; }); this.c.strokeStyle = col; this.c.stroke(); this.e.strokeStyle = grey(em); this.e.stroke(); return this; }
  frame(x, y, w, h, lw, col, em = 0) { this.both((q) => { q.lineWidth = lw; }); this.c.strokeStyle = col; this.c.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw); this.e.strokeStyle = grey(em); this.e.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw); return this; }
  // darken colour and glow alike with a gradient (a0 at the top/left .. a1 at the bottom/right): cast shadows, dirty corners
  shade(x, y, w, h, a0, a1, horiz = false) {
    for (const q of [this.c, this.e]) { const g = horiz ? q.createLinearGradient(x, 0, x + w, 0) : q.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, `rgba(0,0,0,${a0})`); g.addColorStop(1, `rgba(0,0,0,${a1})`); q.fillStyle = g; q.fillRect(x, y, w, h); }
    return this;
  }
  // a film of dirt over the whole canvas (colour only): nothing in a street is one flat colour
  grunge(lo = 170, px = 300) {
    const n = noiseCanvas(128, 4, 5, 77, lo, 255), q = this.c, p = q.createPattern(n, 'repeat');
    if (p.setTransform) p.setTransform(new DOMMatrix([px / 128, 0, 0, px / 128, 0, 0]));
    q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'multiply'; q.fillStyle = p; q.fillRect(0, 0, this.w, this.h); q.restore();
    return this;
  }
  // o: { size, font, weight, col, em, align, base, maxW (shrinks to fit), sx (horizontal squeeze), stroke: [colour, width] }
  text(str, x, y, o = {}) {
    let size = o.size || 40; const font = o.font || F_GOTHIC, wt = o.weight || 700;
    const set = (q) => { q.font = `${wt} ${size}px ${font}`; q.textAlign = o.align || 'center'; q.textBaseline = o.base || 'middle'; };
    set(this.c);
    let sx = o.sx || 1;
    if (o.maxW) { const w = this.c.measureText(str).width * sx; if (w > o.maxW) { const k = o.maxW / w; if (k < 0.62) { size *= k / 0.62; sx *= 0.62; } else sx *= k; } }
    this.both((q) => { set(q); q.save(); q.translate(x, y); q.scale(sx, 1); });
    if (o.stroke) { this.c.lineJoin = this.e.lineJoin = 'round'; this.c.lineWidth = this.e.lineWidth = o.stroke[1]; this.c.strokeStyle = o.stroke[0]; this.c.strokeText(str, 0, 0); this.e.strokeStyle = grey(o.strokeEm !== undefined ? o.strokeEm : (o.em || 0)); this.e.strokeText(str, 0, 0); }
    this.c.fillStyle = o.col || '#fff'; this.c.fillText(str, 0, 0); this.e.fillStyle = grey(o.em || 0); this.e.fillText(str, 0, 0);
    return this.both((q) => q.restore());
  }
  // characters stacked top to bottom between y0 and y1 around the centre line cx
  vtext(str, cx, y0, y1, o = {}) {
    const ch = [...str.replace(/\s/g, '')], n = ch.length; if (!n) return this;
    const size = Math.min(o.size || 80, (y1 - y0) / n / (o.lead || 1.06)), pitch = Math.min((y1 - y0) / n, size * (o.maxLead || 1.5));
    const top = (y0 + y1) / 2 - pitch * n / 2;
    ch.forEach((c, i) => {
      const y = top + pitch * (i + 0.5);
      if (ROT.indexOf(c) >= 0) { this.save().translate(cx, y).rotate(Math.PI / 2); this.text(c, 0, 0, Object.assign({}, o, { size, maxW: 0 })); this.restore(); }
      else if (SMALL.indexOf(c) >= 0) this.text(c, cx + size * 0.1, y - size * 0.08, Object.assign({}, o, { size, maxW: 0 }));
      else this.text(c, cx, y, Object.assign({}, o, { size, maxW: o.cw || 0 }));
    });
    return this;
  }
  // RGBA data texture: rgb = colour, a = emission
  texture(o = {}) {
    const w = this.w, h = this.h, a = this.c.getImageData(0, 0, w, h).data, e = this.e.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4), row = w * 4;
    for (let y = 0; y < h; y++) { const s = y * row, d = (h - 1 - y) * row; for (let x = 0; x < row; x += 4) { out[d + x] = a[s + x]; out[d + x + 1] = a[s + x + 1]; out[d + x + 2] = a[s + x + 2]; out[d + x + 3] = e[s + x]; } }
    const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = o.aniso || TQ.aniso;
    if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true; this.cc.width = this.cc.height = this.ec.width = this.ec.height = 1;
    return t;
  }
}

// cells are specified in pixels of a 2048 atlas; the atlas itself is built at 2048 * TQ.k
export class Atlas {
  constructor(base = 2048, bg = '#000') { this.base = base; this.size = Math.max(256, Math.round(base * TQ.k)); this.k = this.size / base; this.duo = new Duo(this.size, this.size, bg); this.x = 0; this.y = 0; this.rowH = 0; this.full = false; }
  add(w, h, paint) {
    const pad = Math.max(1, Math.round(2 * this.k)), pw = Math.max(4, Math.floor(w * this.k)), ph = Math.max(4, Math.floor(h * this.k)), S = this.size;
    if (this.x + pw > S) { this.x = 0; this.y += this.rowH + pad; this.rowH = 0; }
    if (this.y + ph > S) { if (!this.full) console.warn('[kit] atlas full'); this.full = true; return [0, 0, pw / S, ph / S]; }
    const d = this.duo;
    d.save().translate(this.x, this.y).clip(0, 0, pw, ph).scale(pw / w, ph / h); paint(d, w, h); d.restore();
    const hp = 0.5 / S, r = [this.x / S + hp, 1 - (this.y + ph) / S + hp, pw / S - 2 * hp, ph / S - 2 * hp];
    this.x += pw + pad; this.rowH = Math.max(this.rowH, ph);
    return r;
  }
  // a fixed grid of equal cells (shop atlas): returns { tex, cols, rows, count }
  static grid(cols, rows, cw, chh, painters, base = 2048) {
    const size = Math.max(256, Math.round(base * TQ.k)), d = new Duo(size, size, '#101012'), W = size / cols, H = size / rows;
    painters.slice(0, cols * rows).forEach((p, i) => { d.save().translate((i % cols) * W, Math.floor(i / cols) * H).clip(0, 0, W, H).scale(W / cw, H / chh); p(d, cw, chh); d.restore(); });
    d.grunge(204, size * 0.09);
    return { tex: d.texture(), cols, rows, count: Math.min(painters.length, cols * rows) };
  }
  texture() { this.duo.grunge(200, this.size * 0.2); return this.duo.texture(); }
}

// ------------------------------------------------------------------ the imperial crest: a crescent in a ring
export function crest(d, cx, cy, r, col, em = 0, bg = null) {
  if (bg) d.circle(cx, cy, r, bg, 0);
  d.ring(cx, cy, r * 0.92, r * 0.09, col, em);
  // crescent = disc minus an offset disc
  d.both((q) => { q.save(); q.beginPath(); q.arc(cx, cy, r * 0.66, 0, Math.PI * 2); q.arc(cx + r * 0.26, cy - r * 0.1, r * 0.56, 0, Math.PI * 2, true); });
  d.c.fillStyle = col; d.c.fill('evenodd'); d.e.fillStyle = grey(em); d.e.fill('evenodd');
  d.both((q) => q.restore());
  return d;
}

// ------------------------------------------------------------------ lightbox signs
const PAL = [
  ['#d8121b', '#ffffff', '#ffe14a'], ['#ffffff', '#d8121b', '#1a1a1a'], ['#ffd400', '#141414', '#d8121b'], ['#0b4ea2', '#ffffff', '#ffe14a'],
  ['#00873c', '#ffffff', '#ffffff'], ['#141414', '#ffd400', '#ffffff'], ['#f08300', '#ffffff', '#141414'], ['#e9528e', '#ffffff', '#fff3a0'],
  ['#ffffff', '#0b4ea2', '#d8121b'], ['#5b2d90', '#ffffff', '#ffd400'], ['#ffffff', '#141414', '#d8121b'], ['#00a0c8', '#ffffff', '#141414'],
];
export const pal = (i) => PAL[((i % PAL.length) + PAL.length) % PAL.length];
// projecting vertical sign (袖看板): o = { text, top, bottom, pal: [bg, fg, accent], mincho }
export function signV(d, w, h, o) {
  const [bg, fg, ac] = o.pal || pal(0);
  d.rect(0, 0, w, h, '#1b1c1f', 0).rect(5, 5, w - 10, h - 10, bg, 1);
  let y0 = 14, y1 = h - 14;
  if (o.top) { d.rect(5, 5, w - 10, w * 0.78, ac, 1); d.text(o.top, w / 2, 5 + w * 0.39, { size: w * 0.44, col: ac === '#ffffff' || ac === '#ffe14a' || ac === '#ffd400' || ac === '#fff3a0' ? '#141414' : '#fff', em: 1, maxW: w - 20, font: F_LATIN, weight: 700 }); y0 += w * 0.8; }
  if (o.bottom) { d.rect(5, h - 5 - w * 0.6, w - 10, w * 0.6, fg, 1); d.text(o.bottom, w / 2, h - 5 - w * 0.3, { size: w * 0.3, col: bg, em: 1, maxW: w - 16 }); y1 -= w * 0.62; }
  d.vtext(o.text, w / 2, y0 + 6, y1 - 6, { size: w * 0.8, col: fg, em: 1, font: o.mincho ? F_MINCHO : F_GOTHIC, weight: 900, cw: w - 16 });
  // acrylic joints
  for (let y = 248; y < h - 40; y += 248) d.rect(5, y, w - 10, 2, 'rgba(0,0,0,0.25)', 0.8);
}
// tenant directory: one panel per floor. tenants = [[floor, name, palIndex], ...] top floor first
export function signDir(d, w, h, tenants) {
  d.rect(0, 0, w, h, '#1b1c1f', 0);
  const n = tenants.length, ph = (h - 10) / n;
  tenants.forEach(([fl, name, pi], i) => {
    const [bg, fg] = pal(pi), y = 5 + i * ph;
    d.rect(5, y + 2, w - 10, ph - 4, bg, 1);
    d.text(fl, w / 2, y + ph * 0.24, { size: Math.min(ph * 0.26, w * 0.34), col: fg, em: 1, font: F_LATIN, weight: 700 });
    const ch = [...name];
    if (ch.length <= 3) d.text(name, w / 2, y + ph * 0.64, { size: Math.min(ph * 0.4, w * 0.3), col: fg, em: 1, maxW: w - 18, weight: 900 });
    else { const half = Math.ceil(ch.length / 2); d.text(ch.slice(0, half).join(''), w / 2, y + ph * 0.52, { size: Math.min(ph * 0.24, w * 0.26), col: fg, em: 1, maxW: w - 16, weight: 900 }); d.text(ch.slice(half).join(''), w / 2, y + ph * 0.8, { size: Math.min(ph * 0.24, w * 0.26), col: fg, em: 1, maxW: w - 16, weight: 900 }); }
  });
}
// horizontal fascia / wall sign: o = { text, sub, mark, pal, mincho }
export function signH(d, w, h, o) {
  const [bg, fg, ac] = o.pal || pal(0);
  d.rect(0, 0, w, h, '#1b1c1f', 0).rect(4, 4, w - 8, h - 8, bg, 1);
  let x0 = 16;
  if (o.mark) { d.rect(4, 4, h - 8, h - 8, ac, 1); d.text(o.mark, h / 2, h / 2 + 2, { size: h * 0.6, col: bg === '#ffffff' ? '#fff' : bg, em: 1, weight: 900, font: o.mincho ? F_MINCHO : F_GOTHIC, stroke: ['rgba(0,0,0,0.15)', 2] }); x0 = h + 8; }
  const cx = (x0 + w - 12) / 2;
  if (o.sub) { d.text(o.text, cx, h * 0.4, { size: h * 0.5, col: fg, em: 1, maxW: w - x0 - 20, weight: 900, font: o.mincho ? F_MINCHO : F_GOTHIC }); d.text(o.sub, cx, h * 0.8, { size: h * 0.17, col: fg, em: 1, maxW: w - x0 - 20, font: F_LATIN, weight: 600 }); }
  else d.text(o.text, cx, h * 0.52, { size: h * 0.62, col: fg, em: 1, maxW: w - x0 - 20, weight: 900, font: o.mincho ? F_MINCHO : F_GOTHIC });
  for (let x = 250; x < w - 60; x += 250) d.rect(x, 4, 2, h - 8, 'rgba(0,0,0,0.2)', 0.8);
}
// carved wooden signboards (kanban): o = { text, seal, gold, pale }
function woodBoard(d, w, h, pale) {
  d.grad(0, 0, w, h, [[0, pale ? '#b08a5a' : '#4a3020', 0.3], [1, pale ? '#8a6a40' : '#2c1c12', 0.22]]);
  let s = 12345; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const long = w > h; for (let i = 0; i < 46; i++) { d.alpha(0.1 + rnd() * 0.14); if (long) d.rect(0, rnd() * h, w, 1 + rnd() * 2.5, rnd() < 0.5 ? '#000' : '#c9a070', 0.25); else d.rect(rnd() * w, 0, 1 + rnd() * 2.5, h, rnd() < 0.5 ? '#000' : '#c9a070', 0.25); } d.alpha(1);
  d.frame(0, 0, w, h, Math.min(w, h) * 0.07, pale ? '#3a2416' : '#1c120c', 0.2);
}
export function kanbanH(d, w, h, o) {
  woodBoard(d, w, h, o.pale); const col = o.gold ? '#e2c27a' : (o.pale ? '#1a120c' : '#efe6d2'), f = brushFont(o.text);
  d.text(o.text, w / 2 - (o.seal ? h * 0.3 : 0), h * 0.54, { size: h * 0.62, col, em: 0.34, font: f, weight: 700, maxW: w - h * (o.seal ? 1.3 : 0.6), stroke: ['rgba(0,0,0,0.35)', 3], strokeEm: 0.2 });
  if (o.seal) { d.rect(w - h * 0.72, h * 0.24, h * 0.5, h * 0.52, '#a8201c', 0.3); d.text(o.seal, w - h * 0.47, h * 0.51, { size: h * 0.36, col: '#f0e0d0', em: 0.3, font: f, weight: 700 }); }
}
export function kanbanV(d, w, h, o) {
  woodBoard(d, w, h, o.pale); const col = o.gold ? '#e2c27a' : (o.pale ? '#1a120c' : '#efe6d2'), f = brushFont(o.text);
  d.vtext(o.text, w / 2, h * 0.05, h * (o.seal ? 0.84 : 0.95), { size: w * 0.74, col, em: 0.34, font: f, weight: 700 });
  if (o.seal) { d.rect(w * 0.24, h * 0.87, w * 0.52, w * 0.52, '#a8201c', 0.3); d.text(o.seal, w / 2, h * 0.87 + w * 0.27, { size: w * 0.36, col: '#f0e0d0', em: 0.3, font: f, weight: 700 }); }
}
// ------------------------------------------------------------------ billboards (large painted or backlit ads; all invented)
export const BILLBOARDS = {
  empire(d, w, h) {
    d.grad(0, 0, w, h, [[0, '#2a0508', 0.55], [0.6, '#0c0204', 0.4], [1, '#000', 0.3]]);
    crest(d, w * 0.2, h * 0.5, h * 0.36, '#e9c98a', 1);
    d.text('月面帝政ルナリア', w * 0.64, h * 0.34, { size: h * 0.22, col: '#f3e3c0', em: 1, font: F_MINCHO, weight: 900, maxW: w * 0.62 });
    d.rect(w * 0.36, h * 0.52, w * 0.58, 3, '#e9c98a', 1);
    d.text('月は、すべてを見ている。', w * 0.65, h * 0.7, { size: h * 0.13, col: '#e9c98a', em: 1, font: F_MINCHO, maxW: w * 0.58 });
    d.text('IMPERIUM LUNARIA — TOKYO PROTECTORATE', w * 0.65, h * 0.88, { size: h * 0.06, col: '#b08a8a', em: 0.8, font: F_LATIN, weight: 600, maxW: w * 0.58 });
  },
  curfew(d, w, h) {
    d.rect(0, 0, w, h, '#f2c200', 1);
    for (let x = -h; x < w + h; x += h * 0.5) d.poly([[x, 0], [x + h * 0.25, 0], [x + h * 0.25 - h * 0.18, h * 0.18], [x - h * 0.18, h * 0.18]], '#141414', 0.1), d.poly([[x, h], [x + h * 0.25, h], [x + h * 0.25 + h * 0.18, h * 0.82], [x + h * 0.18, h * 0.82]], '#141414', 0.1);
    d.text('封鎖区域　夜間外出禁止', w / 2, h * 0.44, { size: h * 0.3, col: '#141414', em: 0.25, weight: 900, maxW: w * 0.92 });
    d.text('第七統制令により、機兵の指示に従ってください', w / 2, h * 0.7, { size: h * 0.1, col: '#141414', em: 0.25, maxW: w * 0.9 });
  },
  beer(d, w, h) {
    d.grad(0, 0, w, h, [[0, '#1c1206', 0.7], [1, '#c98a12', 1]]);
    d.glow(w * 0.78, h * 0.42, h * 0.5, 'rgba(255,236,170,0.9)', 1); d.circle(w * 0.78, h * 0.42, h * 0.26, '#fff6d8', 1);
    d.text('月光麦酒', w * 0.36, h * 0.42, { size: h * 0.36, col: '#fff3cf', em: 1, font: F_MINCHO, weight: 900, maxW: w * 0.6, stroke: ['#3a2406', h * 0.03] });
    d.text('満月の夜に、もう一杯。', w * 0.36, h * 0.78, { size: h * 0.1, col: '#ffe9b0', em: 1, font: F_MINCHO, maxW: w * 0.6 });
  },
  pillar(d, w, h) {
    d.grad(0, 0, w, h, [[0, '#02040c', 0.5], [0.7, '#0a2a5c', 0.9], [1, '#3a78c8', 1]]);
    for (let i = 0; i < 60; i++) d.circle((i * 97.3) % w, (i * 53.7) % (h * 0.6), 1 + (i % 3) * 0.6, '#dfe9ff', 1);
    d.grad(w * 0.2 - 3, 0, 6, h, [[0, '#ffffff', 1], [1, '#9fd0ff', 1]]); d.glow(w * 0.2, h * 0.95, h * 0.3, 'rgba(160,210,255,0.8)', 1);
    d.text('軌道エレベーター 天ノ柱', w * 0.62, h * 0.36, { size: h * 0.18, col: '#ffffff', em: 1, weight: 900, maxW: w * 0.68 });
    d.text('月まで、三日。', w * 0.62, h * 0.66, { size: h * 0.2, col: '#bfe0ff', em: 1, font: F_MINCHO, weight: 900, maxW: w * 0.6 });
  },
  cola(d, w, h) {
    d.rect(0, 0, w, h, '#d8121b', 1);
    d.poly([[0, h * 0.72], [w, h * 0.5], [w, h * 0.62], [0, h * 0.86]], '#ffffff', 1);
    d.text('ルナ・コーラ', w * 0.5, h * 0.36, { size: h * 0.36, col: '#ffffff', em: 1, weight: 900, maxW: w * 0.9 });
    d.text('LUNA COLA', w * 0.72, h * 0.86, { size: h * 0.1, col: '#ffffff', em: 1, font: F_LATIN, weight: 700 });
  },
  game(d, w, h) {
    d.rect(0, 0, w, h, '#0a0620', 0.7);
    for (let i = 0; i < 90; i++) { const s = h * 0.06; d.rect(((i * 37) % 31) / 31 * w, ((i * 53) % 17) / 17 * h, s, s, `hsl(${(i * 47) % 360},90%,60%)`, 1); }
    d.rect(w * 0.08, h * 0.2, w * 0.84, h * 0.6, 'rgba(8,4,24,0.88)', 0.4);
    d.text('電脳遊戯館 ツクヨミ', w / 2, h * 0.42, { size: h * 0.24, col: '#6ff0ff', em: 1, weight: 900, maxW: w * 0.78, stroke: ['#ff3fb4', h * 0.02] });
    d.text('GAME CENTER — 6 FLOORS OF ARCADE', w / 2, h * 0.68, { size: h * 0.08, col: '#ffe14a', em: 1, font: F_LATIN, weight: 700, maxW: w * 0.76 });
  },
  fashion(d, w, h) {
    d.grad(0, 0, w, h, [[0, '#f6d7e6', 1], [1, '#c9d8ff', 1]], true);
    d.circle(w * 0.2, h * 0.5, h * 0.34, '#ffffff', 1); d.circle(w * 0.27, h * 0.45, h * 0.3, '#f1d0e4', 1);
    d.text('LUNE', w * 0.62, h * 0.42, { size: h * 0.46, col: '#2a2440', em: 0.9, font: F_LATIN, weight: 700, maxW: w * 0.6 });
    d.text('月夜の新作、入荷。', w * 0.62, h * 0.8, { size: h * 0.12, col: '#2a2440', em: 0.9, font: F_MINCHO, maxW: w * 0.6 });
  },
  camera(d, w, h) {
    d.rect(0, 0, w, h, '#ffffff', 1); d.rect(0, 0, w, h * 0.22, '#d8121b', 1); d.rect(0, h * 0.82, w, h * 0.18, '#141414', 0.6);
    d.text('家電・パソコン・カメラ', w / 2, h * 0.11, { size: h * 0.13, col: '#fff', em: 1, weight: 900, maxW: w * 0.92 });
    d.text('ウサギ電機', w / 2, h * 0.52, { size: h * 0.42, col: '#d8121b', em: 1, weight: 900, maxW: w * 0.92 });
    d.text('免税 TAX FREE　全館営業中', w / 2, h * 0.91, { size: h * 0.1, col: '#ffd400', em: 1, weight: 700, maxW: w * 0.9 });
  },
};

// ------------------------------------------------------------------ shopfront pieces. One cell = 640 x 426 "cm" (a 6.4 m bay; y = 0 is the
// first-floor slab, y = 426 the pavement). Layout: wall 0..66, sign band ..140, opening 150..416, plinth.
export const SHOP_W = 640, SHOP_H = 426;
const DY = 150;      // shop bodies are drawn in a frame whose y = 0 is the top of the opening
const rr = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const stockCol = (R, lum = 46) => `hsl(${Math.floor(R() * 360)},${Math.floor(18 + R() * 44)}%,${Math.floor(lum - 12 + R() * 30)}%)`;
export const SP = {
  // facing material of the bay: 'tile' (small joints), 'panel' (big joints) or plain render
  wall(d, col = '#3a3a3c', style = 'tile') {
    d.rect(0, 0, SHOP_W, SHOP_H, col, 0);
    if (style === 'tile') { for (let y = 0; y < SHOP_H; y += 10) d.rect(0, y, SHOP_W, 1, 'rgba(0,0,0,0.16)', 0); for (let x = 0; x < SHOP_W; x += 20) d.rect(x, 0, 1, SHOP_H, 'rgba(0,0,0,0.1)', 0); }
    else if (style === 'panel') { for (let y = 60; y < SHOP_H; y += 120) d.rect(0, y, SHOP_W, 1.5, 'rgba(0,0,0,0.3)', 0); for (let x = 0; x < SHOP_W; x += 160) d.rect(x, 0, 1.5, SHOP_H, 'rgba(0,0,0,0.3)', 0); }
    d.shade(0, SHOP_H - 60, SHOP_W, 60, 0, 0.55);      // splash dirt at the pavement
    d.shade(0, 0, SHOP_W, 30, 0.3, 0);                 // shadow of the slab edge above
  },
  // lit sign band across the bay (y, h in canvas cm)
  fascia(d, y, h, o) { const [bg, fg, ac] = o.pal; d.rect(12, y - 3, SHOP_W - 24, h + 6, '#161618', 0).rect(20, y + 3, SHOP_W - 40, h - 6, bg, 1);
    let x0 = 30; if (o.mark) { d.rect(20, y + 3, h - 6, h - 6, ac, 1); d.text(o.mark, 20 + (h - 6) / 2, y + h / 2 + 2, { size: h * 0.58, col: bg, em: 1, weight: 900 }); x0 = h + 24; }
    const cx = (x0 + SHOP_W - 30) / 2;
    if (o.sub) { d.text(o.text, cx, y + h * 0.42, { size: h * 0.48, col: fg, em: 1, weight: 900, maxW: SHOP_W - x0 - 44, font: o.mincho ? F_MINCHO : F_GOTHIC }); d.text(o.sub, cx, y + h * 0.8, { size: h * 0.16, col: fg, em: 1, font: F_LATIN, weight: 600, maxW: SHOP_W - x0 - 44 }); }
    else d.text(o.text, cx, y + h * 0.53, { size: h * 0.6, col: fg, em: 1, weight: 900, maxW: SHOP_W - x0 - 44, font: o.mincho ? F_MINCHO : F_GOTHIC });
    // tubes behind the face are a touch brighter in the middle; panel joints
    d.shade(20, y + 3, SHOP_W - 40, 10, 0.16, 0); d.shade(20, y + h - 13, SHOP_W - 40, 10, 0, 0.2);
    for (let x = 180; x < SHOP_W - 60; x += 160) d.shade(x, y + 3, 2, h - 6, 0.22, 0.22); },
  // glazed opening showing a lit interior: back wall gradient, ceiling lights, then `inside(d, x, y, w, h)` draws the stock
  glass(d, x, y, w, h, o = {}) {
    const warm = o.warm, em = o.em !== undefined ? o.em : 0.85;
    d.grad(x, y, w, h, [[0, warm ? '#fff0cf' : '#f4f8ff', em], [0.5, warm ? '#e8cfa2' : '#dfe6ee', em * 0.9], [1, warm ? '#9a7a56' : '#9aa2ac', em * 0.6]]);
    for (let i = 0; i < Math.floor(w / 90); i++) d.rect(x + 20 + i * 90, y + 8, 56, 7, '#ffffff', 1);
    if (o.inside) { d.save().clip(x, y, w, h); o.inside(d, x, y, w, h); d.restore(); }
    d.shade(x, y + h * 0.82, w, h * 0.18, 0, 0.3);
    // mullions, a diagonal sheen on the glass
    const n = o.panes || Math.max(1, Math.round(w / 130));
    for (let i = 0; i <= n; i++) d.rect(x + (w - 6) * i / n, y, 6, h, o.frame || '#26272b', 0);
    d.rect(x, y, w, 6, o.frame || '#26272b', 0); d.rect(x, y + h - 10, w, 10, '#1c1c1e', 0);
    d.alpha(0.06); d.poly([[x + w * 0.1, y], [x + w * 0.3, y], [x + w * 0.12, y + h], [x - w * 0.08, y + h]], '#ffffff', 0.3); d.poly([[x + w * 0.55, y], [x + w * 0.62, y], [x + w * 0.44, y + h], [x + w * 0.37, y + h]], '#ffffff', 0.3); d.alpha(1);
  },
  shelves(d, x, y, w, h, rows, seed, o = {}) {
    const R = rr(seed), rh = h / rows;
    for (let r = 0; r < rows; r++) { let xx = x + 2; const by = y + (r + 1) * rh - 4;
      d.rect(x, by, w, 4, o.board || '#c9c4b8', 0.7);
      while (xx < x + w - 4) { const bw = (o.min || 9) + R() * (o.var || 16), bh = rh * (0.4 + R() * 0.45), em = o.em !== undefined ? o.em : 0.7;
        d.rect(xx, by - bh, bw - 1.5, bh, stockCol(R, o.lum || 46), em); if (R() < 0.5) d.rect(xx + 1, by - bh * 0.55, bw - 3.5, bh * 0.22, 'rgba(255,255,255,0.75)', em); xx += bw; }
      d.shade(x, by - rh + 4, w, rh * 0.3, 0.28, 0); }
  },
  posters(d, x, y, w, h, n, seed, em = 0.2) { const R = rr(seed), pw = w / n; for (let i = 0; i < n; i++) { const hue = Math.floor(R() * 360); d.rect(x + i * pw + 2, y, pw - 4, h, `hsl(${hue},${Math.floor(25 + R() * 45)}%,${Math.floor(45 + R() * 30)}%)`, em); d.rect(x + i * pw + 6, y + h * 0.12, pw - 12, h * 0.2, `hsl(${(hue + 180) % 360},60%,${R() < 0.5 ? 20 : 90}%)`, em); d.alpha(0.5); d.rect(x + i * pw + 6, y + h * 0.42, (pw - 12) * (0.4 + R() * 0.6), h * 0.06, '#000', em); d.rect(x + i * pw + 6, y + h * 0.54, (pw - 12) * (0.4 + R() * 0.6), h * 0.06, '#000', em); d.alpha(1); } },
  shutter(d, x, y, w, h, col = '#8e9296', text = null, seed = 1) {
    const R = rr(seed);
    d.rect(x, y, w, h, col, 0);
    for (let yy = y; yy < y + h; yy += 7) { d.alpha(0.13); d.rect(x, yy, w, 2.2, '#fff', 0); d.alpha(0.3); d.rect(x, yy + 4.6, w, 2.4, '#000', 0); d.alpha(1); }
    for (let i = 0; i < 7; i++) { const sx = x + R() * w, sw = 4 + R() * 16; d.alpha(0.22); d.grad(sx, y, sw, h, [[0, '#2a2018', 0], [1, '#3a3024', 0]]); d.alpha(1); }
    if (text) d.text(text, x + w / 2, y + h * 0.42, { size: Math.min(h * 0.2, 56), col: 'rgba(28,32,58,0.85)', em: 0, weight: 900, maxW: w * 0.84 });
    d.shade(x, y, w, 26, 0.45, 0);
    d.rect(x, y + h - 14, w, 14, '#5a5d60', 0); d.rect(x - 5, y, 5, h, '#3c3e42', 0); d.rect(x + w, y, 5, h, '#3c3e42', 0); d.rect(x - 5, y - 16, w + 10, 16, '#4a4c50', 0);
  },
  door(d, x, y, w, h, o = {}) { d.rect(x - 5, y - 5, w + 10, h + 5, o.frame || '#2a2b2f', 0); if (o.glass) d.grad(x, y, w, h, [[0, o.warm ? '#ffe9c0' : '#eaf2fa', 0.8], [1, o.warm ? '#a8845a' : '#8f9aa6', 0.5]]); else d.rect(x, y, w, h, o.col || '#4a4038', 0); d.rect(x + w / 2 - 1.5, y, 3, h, o.frame || '#2a2b2f', 0); d.rect(x + w / 2 - 12, y + h * 0.5, 6, 26, '#b9bcc0', 0.05); d.rect(x + w / 2 + 6, y + h * 0.5, 6, 26, '#b9bcc0', 0.05); },
  noren(d, x, y, w, h, col, text, fg = '#fff') { const n = Math.max(2, Math.round(w / 70)), pw = w / n; d.rect(x - 4, y - 5, w + 8, 5, '#3a2a1c', 0); for (let i = 0; i < n; i++) { d.rect(x + i * pw + 1.5, y, pw - 3, h, col, 0.12); } const ch = [...text]; ch.forEach((c, i) => d.text(c, x + (i + 0.5) * (w / ch.length), y + h * 0.52, { size: Math.min(h * 0.62, w / ch.length * 0.8), col: fg, em: 0.12, font: F_MINCHO, weight: 900 })); d.shade(x, y, w, h * 0.3, 0.3, 0); },
  lantern(d, x, y, r, text, col = '#d8121b') { d.glow(x, y, r * 2.2, 'rgba(255,170,90,0.5)', 0.5); d.both((q) => { q.save(); q.translate(x, y); q.scale(0.72, 1); }); d.circle(0, 0, r, col, 0.9); d.both((q) => q.restore()); d.rect(x - r * 0.4, y - r * 1.05, r * 0.8, r * 0.14, '#141414', 0); d.rect(x - r * 0.4, y + r * 0.92, r * 0.8, r * 0.14, '#141414', 0); if (text) d.vtext(text, x, y - r * 0.75, y + r * 0.75, { size: r * 0.6, col: '#141414', em: 0.5, font: F_MINCHO, weight: 900 }); },
  aframe(d, x, y, w, h, text, p) { d.rect(x, y, w, h, '#1c1c1e', 0); d.rect(x + 4, y + 4, w - 8, h - 8, p[0], 0.9); d.vtext(text, x + w / 2, y + 10, y + h - 10, { size: w * 0.6, col: p[1], em: 0.9, weight: 900 }); },
  vending(d, x, y, w, h, col = '#f2f2f2', seed = 3) {
    const R = rr(seed);
    d.rect(x, y, w, h, col, 0.1); d.rect(x + 5, y + 6, w - 10, h * 0.5, '#f8fbff', 1);
    for (let r = 0; r < 3; r++) for (let i = 0; i < Math.floor((w - 16) / 11); i++) { d.rect(x + 9 + i * 11, y + 10 + r * h * 0.16, 8, h * 0.11, `hsl(${Math.floor(R() * 360)},65%,${Math.floor(38 + R() * 25)}%)`, 0.85); d.rect(x + 9 + i * 11, y + 10 + r * h * 0.16 + h * 0.125, 8, 3, R() < 0.7 ? '#2f6fe0' : '#e03a2f', 1); }
    d.rect(x + 5, y + h * 0.6, w - 10, h * 0.1, '#1e1f24', 0); d.rect(x + w - 26, y + h * 0.62, 16, 7, '#7dffb0', 1); d.rect(x + 8, y + h * 0.78, w - 16, h * 0.13, '#101014', 0);
  },
};

// district vocabularies -------------------------------------------------------------------------------------------
export const VOCAB = {
  akiba: {
    v: [
      { text: '電子部品', top: '1F', pal: pal(2) }, { text: 'ツクヨミ無線', pal: pal(0), bottom: '高価買取' }, { text: '玉兎模型', top: '5F', pal: pal(3) },
      { text: 'ゲーム朧', pal: pal(5), bottom: '24H' }, { text: 'メイド喫茶 月うさぎ', top: '3F', pal: pal(7) }, { text: '中古パソコン', pal: pal(1), bottom: '買取' },
      { text: 'カードの星雲堂', pal: pal(9) }, { text: 'ウサギ電機', top: 'B1-7F', pal: pal(10) }, { text: 'カラオケ 満月', pal: pal(8), bottom: '30分¥120' },
      { text: '免税 TAX FREE', pal: pal(4) }, { text: '銀河パーツ館', pal: pal(6), top: '2F' }, { text: '漫画喫茶 かぐや', pal: pal(11) },
    ],
    dir: [
      [['7F', 'カラオケ満月', 8], ['6F', '麻雀 天の川', 4], ['5F', '玉兎模型', 3], ['4F', 'レトロゲーム', 5], ['3F', '月うさぎ', 7], ['2F', '銀河パーツ', 6], ['1F', '電子部品', 2]],
      [['8F', '占い 星詠', 9], ['7F', 'まんが喫茶', 11], ['6F', '同人ショップ', 7], ['5F', 'カード星雲堂', 9], ['4F', 'フィギュア', 0], ['3F', '中古PC', 1], ['2F', '無線機', 3], ['1F', 'ケバブ', 6]],
      [['6F', '歯科', 4], ['5F', '語学教室', 3], ['4F', 'ガチャ天国', 2], ['3F', '居酒屋 月兎', 0], ['2F', 'ラーメン', 6], ['1F', '薬', 4]],
      [['9F', 'ビアガーデン', 2], ['8F', '焼肉 流星', 0], ['7F', 'ダーツ', 5], ['6F', 'ネットカフェ', 11], ['5F', '電脳堂', 3], ['4F', 'オーディオ', 10], ['3F', 'カメラ', 1], ['2F', '時計', 8], ['1F', '携帯', 7]],
    ],
    h: [
      { text: 'ウサギ電機', sub: 'USAGI DENKI — ELECTRONICS', mark: '兎', pal: pal(1) }, { text: 'ツクヨミ無線', sub: 'TSUKUYOMI RADIO', pal: pal(3) }, { text: '電脳遊戯館', sub: 'GAME CENTER', pal: pal(5) },
      { text: '玉兎模型', sub: 'HOBBY & FIGURE', mark: '玉', pal: pal(0) }, { text: '銀河パーツ館', sub: 'PC PARTS / JUNK', pal: pal(2) }, { text: '免税 TAX FREE', pal: pal(4) },
      { text: 'ケーブル１本から', pal: pal(6) }, { text: '中古パソコン高価買取', pal: pal(10) }, { text: 'ガチャ天国', sub: 'CAPSULE TOYS 500', pal: pal(7) }, { text: '月面直送アニメ館', pal: pal(9) },
      { text: 'らーめん 満月', mincho: true, pal: pal(0) }, { text: 'カードの星雲堂', sub: 'TRADING CARDS', pal: pal(11) },
    ],
    bill: ['camera', 'game', 'empire', 'pillar', 'cola', 'curfew'],
  },
  shibuya: {
    v: [
      { text: 'カラオケ 満月', pal: pal(8), bottom: '24H' }, { text: '居酒屋 月兎', pal: pal(0), mincho: true }, { text: '焼肉 流星', top: '4F', pal: pal(5) }, { text: 'ドラッグ ルナ', pal: pal(4), bottom: '薬' },
      { text: '喫茶 かぐや', pal: pal(10), mincho: true }, { text: 'ネイル 朧', top: '3F', pal: pal(7) }, { text: '深夜シネマ', pal: pal(9) }, { text: '占い 星詠', pal: pal(9), mincho: true },
      { text: '古着 ムーンレイ', top: '2F', pal: pal(11) }, { text: 'ライブハウス 新月', pal: pal(5), bottom: 'B1' }, { text: 'らーめん 満月', pal: pal(2), mincho: true }, { text: 'ビリヤード', top: '6F', pal: pal(3) },
    ],
    dir: [
      [['8F', 'ビアホール', 2], ['7F', '焼肉 流星', 0], ['6F', 'ビリヤード', 3], ['5F', '美容室', 7], ['4F', 'ネイル朧', 7], ['3F', '英会話', 4], ['2F', '古着', 11], ['1F', '靴', 10]],
      [['7F', 'カラオケ満月', 8], ['6F', 'カラオケ満月', 8], ['5F', '居酒屋 月兎', 0], ['4F', 'ダーツバー', 5], ['3F', '漫画喫茶', 11], ['2F', '喫茶かぐや', 10], ['1F', '薬', 4]],
    ],
    h: [
      { text: 'ドラッグ ルナ', sub: 'DRUG & COSMETICS', mark: '薬', pal: pal(4) }, { text: 'カラオケ 満月', sub: 'KARAOKE MANGETSU', pal: pal(8) }, { text: 'ムーンレイ', sub: 'USED CLOTHING', pal: pal(10) },
      { text: '居酒屋 月兎', mincho: true, pal: pal(0) }, { text: '喫茶 かぐや', sub: 'COFFEE & CAKE', mincho: true, pal: pal(1) }, { text: '深夜シネマ', sub: 'MIDNIGHT CINEMA', pal: pal(5) },
      { text: '24時間営業', pal: pal(2) }, { text: 'ツキミマート', sub: 'TSUKIMI MART', mark: '月', pal: pal(3) }, { text: 'LUNE', sub: 'SHIBUYA', pal: pal(10) }, { text: 'らーめん 満月', mincho: true, pal: pal(6) },
      { text: 'ライブハウス 新月', pal: pal(9) }, { text: '靴のうさぎ屋', pal: pal(11) },
    ],
    bill: ['fashion', 'empire', 'cola', 'beer', 'pillar', 'curfew'],
  },
};

// ------------------------------------------------------------------ shopfronts
// body(d) draws the opening in a frame where y = 0 is its top edge and y = 266 the pavement
function cell(d, wallCol, fas, body, style) {
  SP.wall(d, wallCol, style);
  d.save().translate(0, DY); body(d); d.restore();
  if (fas) { const h = fas.h || 74; d.shade(12, 140, SHOP_W - 24, 40, 0.5, 0); SP.fascia(d, 140 - h, h, fas); }
}
const inStock = (seed, rows = 4, o) => (d, x, y, w, h) => SP.shelves(d, x + 6, y + 22, w - 12, h - 30, rows, seed, o);
export const SHOPS = {
  // electronics: an open front crammed with bins and hanging price cards
  parts: (seed, o) => (d) => cell(d, '#2e2f33', o, () => {
    d.grad(24, 0, SHOP_W - 48, 266, [[0, '#fff8e0', 0.95], [1, '#b8a67a', 0.65]]); SP.shelves(d, 30, 12, SHOP_W - 60, 152, 5, seed, { min: 7, var: 9, lum: 42 });
    const R = rr(seed + 9); for (let i = 0; i < 9; i++) d.rect(40 + i * 64, 170 + R() * 8, 46, 30, '#f4dc56', 0.85), d.rect(46 + i * 64, 178, 34, 5, '#c8121b', 0.85), d.rect(46 + i * 64, 188, 22, 4, '#141414', 0.85);
    for (let i = 0; i < 5; i++) d.rect(30 + i * 118, 210, 104, 56, i % 2 ? '#35588a' : '#8a4036', 0.2), d.rect(34 + i * 118, 214, 96, 8, '#d8d8d8', 0.35), SP.shelves(d, 34 + i * 118, 224, 96, 20, 1, seed + i, { min: 5, var: 6, em: 0.3 });
    d.rect(24, -4, SHOP_W - 48, 6, '#1a1a1c', 0); }),
  // bright glazed shop (convenience store, drugstore, phone shop)
  bright: (seed, o) => (d) => cell(d, o.wall || '#d9dadc', Object.assign({ h: 70 }, o), () => {
    if (o.stripe) { d.rect(14, -24, SHOP_W - 28, 8, o.stripe[0], 0.7); d.rect(14, -14, SHOP_W - 28, 8, o.stripe[1], 0.7); }
    SP.glass(d, 26, 6, 372, 250, { inside: inStock(seed, 4, { lum: 52 }), panes: 3 }); SP.door(d, 420, 6, 150, 260, { glass: true });
    SP.posters(d, 34, 136, 356, 100, 5, seed + 3, 0.45); d.rect(586, 110, 40, 156, '#d9d9da', 0.05); }, 'panel'),
  // arcade: dark mouth with machines glowing inside
  arcade: (seed, o) => (d) => cell(d, '#17171c', Object.assign({ h: 86 }, o), () => {
    d.grad(24, 0, SHOP_W - 48, 266, [[0, '#1a0a30', 0.5], [1, '#07040e', 0.2]]);
    const R = rr(seed); for (let i = 0; i < 7; i++) { const x = 40 + i * 82, hue = Math.floor(R() * 360); d.rect(x, 76, 60, 190, '#0e0e14', 0); d.rect(x + 6, 90, 48, 40, `hsl(${hue},85%,62%)`, 1); d.glow(x + 30, 110, 60, `hsla(${hue},90%,60%,0.5)`, 0.5); d.rect(x + 6, 140, 48, 10, `hsl(${(hue + 150) % 360},85%,60%)`, 1); d.rect(x + 10, 170, 40, 80, '#16161e', 0); }
    for (let i = 0; i < 16; i++) d.circle(34 + i * 38, 14, 4, i % 2 ? '#ff4fb4' : '#4fe0ff', 1); d.rect(24, 0, SHOP_W - 48, 6, '#ff4fb4', 1); }, 'panel'),
  // hobby / figure shop: glass cases
  cases: (seed, o) => (d) => cell(d, '#34302c', Object.assign({ h: 72 }, o), () => {
    SP.glass(d, 26, 6, 250, 250, { warm: true, panes: 2, inside: (dd, x, y, w, h) => { const R = rr(seed); for (let r = 0; r < 4; r++) { dd.rect(x, y + 20 + r * 58 + 48, w, 4, '#f4ead0', 0.9); for (let i = 0; i < 7; i++) { const hue = Math.floor(R() * 360); dd.rect(x + 12 + i * 34, y + 30 + r * 58 + 14, 12, 34, `hsl(${hue},42%,52%)`, 0.75); dd.circle(x + 18 + i * 34, y + 30 + r * 58 + 8, 7, `hsl(${(hue + 30) % 360},35%,70%)`, 0.75); } } } });
    SP.door(d, 300, 6, 110, 260, { glass: true, warm: true }); SP.glass(d, 432, 6, 182, 250, { warm: true, panes: 2, inside: inStock(seed + 5, 5, { min: 12, var: 12 }) }); }),
  // eatery with a noren and a red lantern
  noren: (seed, o) => (d) => cell(d, o.wall || '#3a2c20', Object.assign({ mincho: true, h: 66 }, o), () => {
    for (let i = 0; i < 26; i++) d.rect(26 + i * 9, 20, 4, 240, '#24180f', 0);    // lattice
    d.grad(270, 20, 190, 246, [[0, '#ffdca0', 0.9], [1, '#a06c30', 0.55]]); SP.noren(d, 270, 20, 190, 80, o.cloth || '#1c2a5c', o.short || 'らーめん');
    SP.glass(d, 480, 60, 134, 190, { warm: true, panes: 1, inside: (dd, x, y, w, h) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) dd.circle(x + 26 + i * 42, y + 40 + j * 46, 15, ['#b85c28', '#d0a458', '#93361e'][(i + j) % 3], 0.75); } });
    SP.lantern(d, 240, 120, 26, o.lan || '酒'); d.rect(26, 258, SHOP_W - 52, 8, '#1a120c', 0); }, 'plain'),
  shutter: (seed, o) => (d) => cell(d, o.wall || '#4a4b4f', o.text ? Object.assign({ h: 62 }, o) : null, () => {
    SP.shutter(d, 40, 14, 380, 252, o.col || '#8e9296', o.paint || null, seed); SP.shutter(d, 440, 14, 170, 252, o.col || '#8e9296', null, seed + 1);
    SP.posters(d, 450, 100, 150, 70, 2, seed + 4, 0); d.rect(60, 206, 80, 22, '#e2b600', 0); d.text('本日休業', 100, 217, { size: 15, col: '#141414', weight: 900 }); }),
  // office / upstairs entrance: lobby light, directory, drink machines either side
  lobby: (seed, o) => (d) => cell(d, o.wall || '#55565a', null, () => {
    d.rect(14, -86, SHOP_W - 28, 50, '#2a2b2e', 0); d.text(o.text, SHOP_W / 2, -60, { size: 30, col: '#d9d9d9', em: 0.2, maxW: SHOP_W - 80, weight: 700, font: F_LATIN });
    SP.glass(d, 150, -10, 340, 276, { panes: 2, em: 0.55, inside: (dd, x, y, w, h) => { dd.grad(x, y + h * 0.55, w, h * 0.45, [[0, '#8a8478', 0.5], [1, '#5a5650', 0.3]]); dd.rect(x + w * 0.62, y + 40, 70, 150, '#2a2b30', 0.1); for (let i = 0; i < 7; i++) dd.rect(x + w * 0.62 + 6, y + 48 + i * 20, 58, 12, i % 2 ? '#e8e8e8' : '#bcd', 0.6); dd.rect(x + 30, y + 60, 90, 130, '#7b6a58', 0.4); } });
    SP.vending(d, 30, 76, 100, 190, '#e9e9ea', seed); SP.vending(d, 510, 76, 100, 190, '#c8202a', seed + 7); }, 'panel'),
  // stairs up to the floors above, flanked by posters and a standing sign
  stairs: (seed, o) => (d) => cell(d, '#2a2a2e', Object.assign({ h: 66 }, o), () => {
    d.grad(210, 0, 220, 266, [[0, '#ffd9f0', 0.8], [1, '#6a3a5a', 0.4]]); for (let i = 0; i < 9; i++) d.rect(210 + i * 4, 258 - i * 27, 220 - i * 8, 4, '#2a1420', 0.1);
    d.rect(204, 0, 6, 266, '#1a1a1c', 0); d.rect(430, 0, 6, 266, '#1a1a1c', 0);
    SP.posters(d, 30, 30, 170, 200, 2, seed, 0.55); SP.posters(d, 446, 30, 170, 200, 2, seed + 2, 0.55);
    SP.aframe(d, 110, 136, 60, 130, o.short || '営業中', [o.pal[0], o.pal[1]]); }),
  // rows of capsule-toy machines
  gacha: (seed, o) => (d) => cell(d, '#d8d8da', Object.assign({ h: 70 }, o), () => {
    d.grad(20, 0, SHOP_W - 40, 266, [[0, '#ffffff', 0.9], [1, '#c0c4c8', 0.6]]);
    const R = rr(seed); for (let r = 0; r < 3; r++) for (let i = 0; i < 11; i++) { const x = 30 + i * 53, y = 14 + r * 84, hue = Math.floor(R() * 360); d.rect(x, y, 48, 78, '#ececec', 0.55); d.rect(x + 4, y + 4, 40, 36, `hsl(${hue},55%,58%)`, 0.85); d.circle(x + 24, y + 56, 9, '#c4c8cc', 0.4); d.rect(x + 4, y + 70, 40, 5, '#c8121b', 0.6); } }, 'panel'),
};
export function shopSet(name) {
  const A = (i) => pal(i);
  if (name === 'akiba') return [
    SHOPS.parts(11, { text: '電子部品 ツクヨミ', pal: A(2) }), SHOPS.bright(12, { text: 'ウサギ電機', sub: 'USAGI DENKI', mark: '兎', pal: A(1), stripe: ['#d8121b', '#ffd400'] }),
    SHOPS.arcade(13, { text: '電脳遊戯館', sub: 'GAME CENTER TSUKUYOMI', pal: A(5) }), SHOPS.cases(14, { text: '玉兎模型', sub: 'HOBBY & FIGURE', pal: A(0) }),
    SHOPS.noren(15, { text: 'らーめん 満月', pal: A(0), short: 'らーめん', lan: '麺' }), SHOPS.shutter(16, { text: '銀河パーツ館', pal: A(6), paint: '銀河パーツ館' }),
    SHOPS.stairs(17, { text: 'メイド喫茶 月うさぎ 3F', pal: A(7), short: '3F' }), SHOPS.gacha(18, { text: 'ガチャ天国', sub: 'CAPSULE TOYS', pal: A(7) }),
    SHOPS.parts(19, { text: '中古パソコン・ジャンク', pal: A(10) }), SHOPS.bright(20, { text: 'ツキミマート', sub: 'TSUKIMI MART', mark: '月', pal: A(3), stripe: ['#5b2d90', '#e9c98a'], wall: '#e6e6e8' }),
    SHOPS.lobby(21, { text: 'GINGA BLDG.', wall: '#4c4d52' }), SHOPS.shutter(22, { pal: A(2), col: '#9a9488', paint: 'シャッター前 駐輪禁止' }),
    SHOPS.cases(23, { text: 'カードの星雲堂', sub: 'TRADING CARDS', pal: A(11) }), SHOPS.arcade(24, { text: 'ゲーム朧', sub: 'OBORO ARCADE', pal: A(9) }),
    SHOPS.bright(25, { text: '免税 TAX FREE', pal: A(4), wall: '#dcdcde' }), SHOPS.noren(26, { text: '立ち食いそば 兎', pal: A(4), short: 'そば', lan: '蕎', cloth: '#243a2a' }),
    SHOPS.parts(27, { text: 'ケーブル・無線・真空管', pal: A(3) }), SHOPS.stairs(28, { text: 'カラオケ 満月 B1', pal: A(8), short: 'B1' }),
    SHOPS.shutter(29, { text: 'オーディオの月光堂', pal: A(10), col: '#7c8086' }), SHOPS.lobby(30, { text: 'TAMAUSAGI BLDG.', wall: '#5a5852' }),
    SHOPS.gacha(31, { text: 'クレーンゲーム', sub: 'UFO CATCHER', pal: A(0) }), SHOPS.bright(32, { text: '携帯・スマホ修理', pal: A(7), wall: '#e2e2e4' }),
    SHOPS.cases(33, { text: 'レトロゲーム 朧', pal: A(5) }), SHOPS.parts(34, { text: 'LED・電球・電線', pal: A(6) }),
  ];
  return [
    SHOPS.bright(41, { text: 'ドラッグ ルナ', sub: 'DRUG & COSMETICS', mark: '薬', pal: A(4), stripe: ['#ffd400', '#d8121b'] }), SHOPS.bright(42, { text: 'ツキミマート', sub: 'TSUKIMI MART', mark: '月', pal: A(3), stripe: ['#5b2d90', '#e9c98a'], wall: '#e6e6e8' }),
    SHOPS.cases(43, { text: 'ムーンレイ', sub: 'USED CLOTHING', pal: A(10) }), SHOPS.noren(44, { text: '居酒屋 月兎', pal: A(0), short: '月兎', lan: '酒' }),
    SHOPS.stairs(45, { text: 'カラオケ 満月', pal: A(8), short: '受付2F' }), SHOPS.shutter(46, { text: '靴のうさぎ屋', pal: A(11), paint: 'うさぎ屋' }),
    SHOPS.lobby(47, { text: 'SHINGETSU BLDG.', wall: '#4c4d52' }), SHOPS.cases(48, { text: 'LUNE', sub: 'SHIBUYA', pal: A(10) }),
    SHOPS.noren(49, { text: 'らーめん 満月', pal: A(6), short: 'らーめん', lan: '麺' }), SHOPS.bright(50, { text: '喫茶 かぐや', sub: 'COFFEE & CAKE', pal: A(1), wall: '#d8d2c8' }),
    SHOPS.arcade(51, { text: 'ライブハウス 新月', sub: 'LIVE HOUSE SHINGETSU', pal: A(9) }), SHOPS.shutter(52, { pal: A(2), col: '#9a9488' }),
    SHOPS.bright(53, { text: '携帯ショップ 朧', pal: A(7), wall: '#e2e2e4' }), SHOPS.stairs(54, { text: '深夜シネマ B1', pal: A(5), short: 'B1' }),
    SHOPS.cases(55, { text: '花と雑貨 つきよ', pal: A(7) }), SHOPS.lobby(56, { text: 'KAGUYA TOWER', wall: '#5a5852' }),
    SHOPS.noren(57, { text: '焼肉 流星', pal: A(5), short: '焼肉', lan: '肉', cloth: '#5c1c1c' }), SHOPS.bright(58, { text: '24時間営業', pal: A(2), wall: '#dcdcde' }),
    SHOPS.shutter(59, { text: '銀行ATM', pal: A(3), col: '#7c8086' }), SHOPS.gacha(60, { text: 'プリント写真館', sub: 'PHOTO BOOTH', pal: A(7) }),
    SHOPS.cases(61, { text: '時計・宝飾 星詠', pal: A(9) }), SHOPS.bright(62, { text: 'ベーカリー 満月', pal: A(6), wall: '#e8e0d0' }),
    SHOPS.arcade(63, { text: 'ダーツバー 朧', pal: A(5) }), SHOPS.parts(64, { text: '八百屋 月見', pal: A(4) }),
  ];
}

// ------------------------------------------------------------------ one sign atlas per district (cached): vertical boxes, tenant
// directories, fascia boards, billboards. Every rect carries .col = the colour of the light that sign throws.
// a line of running text for the video walls' news crawl
export function tickerStrip(d, w, h, text) {
  d.rect(0, 0, w, h, '#0c0c12', 1); d.rect(0, 0, w, 3, '#d8121b', 1);
  d.text(text, 14, h * 0.56, { size: h * 0.62, col: '#f2f2f2', em: 1, weight: 700, align: 'left', maxW: w - 28 });
}
const BILL_COL = { empire: [1.0, 0.3, 0.22], curfew: [1.0, 0.8, 0.2], beer: [1.0, 0.72, 0.3], pillar: [0.5, 0.72, 1.0], cola: [1.0, 0.3, 0.28], game: [0.55, 0.6, 1.0], fashion: [1.0, 0.82, 0.95], camera: [1.0, 0.9, 0.84] };
const hexCol = (h) => { const n = parseInt(h.slice(1), 16); const c = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; const m = Math.max(c[0], c[1], c[2]); return m < 0.2 ? [1.0, 0.85, 0.3] : c.map((v) => 0.25 + 0.75 * v); };
const atlasCache = {};
export function districtSigns(name, extra) {
  const key = name + '@' + TQ.k;
  if (atlasCache[key]) return atlasCache[key];
  const V = VOCAB[name], A = new Atlas(2048), out = { v: [], dir: [], h: [], bill: {}, x: {} };
  V.v.forEach((o) => { const r = A.add(124, 980, (d, w, h) => (o.kanban ? kanbanV : signV)(d, w, h, o)); r.col = o.kanban ? [1.0, 0.75, 0.5] : hexCol((o.pal || pal(0))[0]); out.v.push(r); });
  V.dir.forEach((t) => { const r = A.add(124, 980, (d, w, h) => signDir(d, w, h, t)); r.col = [1.0, 0.92, 0.85]; out.dir.push(r); });
  if (extra && extra.pre) extra.pre(A, out.x);                // tall extras share the first shelf with the vertical signs
  V.h.forEach((o) => { const r = A.add(508, 150, (d, w, h) => (o.kanban ? kanbanH : signH)(d, w, h, o)); r.col = o.kanban ? [1.0, 0.75, 0.5] : hexCol((o.pal || pal(0))[0]); out.h.push(r); });
  V.bill.forEach((k) => { const r = A.add(676, 266, (d, w, h) => BILLBOARDS[k](d, w, h)); r.col = BILL_COL[k] || [1, 1, 1]; out.bill[k] = r; });
  if (typeof extra === 'function') extra(A, out.x); else if (extra && extra.post) extra.post(A, out.x);
  out.tex = A.texture();
  return (atlasCache[key] = out);
}
const shopCache = {}, SHOPSETS = {};
// a district may bring its own shopfront cells: { cw, ch (cell size in cm), painters: [fn(duo)] }
export function registerShops(name, set) { SHOPSETS[name] = set; }
export function registerVocab(name, v) { VOCAB[name] = v; }
export function districtShops(name) {
  const key = name + '@' + TQ.k;
  if (!shopCache[key]) { const c = SHOPSETS[name]; const g = c ? Atlas.grid(4, 6, c.cw, c.ch, c.painters) : Atlas.grid(4, 6, SHOP_W, SHOP_H, shopSet(name)); g.bay = (c ? c.cw : SHOP_W) / 100; shopCache[key] = g; }
  return shopCache[key];
}
