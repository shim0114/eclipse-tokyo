// Textures shared by every machine: a decal atlas (stencilled unit numbers, crests and warning labels in the Lunarian
// house style) and a small tiling surface-detail map (grain, grunge, scratches, blotches). All drawn in code.

export const DECALS = {};   // name -> [u0, v0, u1, v1, aspect]
let atlasTex = null, detailTex = null;

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const FONT_ST = '"Chakra Petch", "Zen Kaku Gothic New", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", sans-serif';
const FONT_JP = '"Zen Kaku Gothic New", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", sans-serif';

// One character of the invented imperial script: a few straight strokes on a 3x3 lattice, never a real letter.
function lunarGlyph(x, id, px, py, s, col) {
  const r = rng(id * 7919 + 13);
  const P = (i) => [px + (i % 3) * s * 0.5, py + Math.floor(i / 3) * s * 0.5];
  x.strokeStyle = col; x.lineWidth = Math.max(1, s * 0.15); x.lineCap = 'butt';
  const n = 2 + Math.floor(r() * 3);
  let a = Math.floor(r() * 9);
  for (let k = 0; k < n; k++) {
    let b = Math.floor(r() * 9); if (b === a) b = (a + 4) % 9;
    const A = P(a), B = P(b);
    // a stencil bridge: every stroke is broken once
    const m = 0.35 + r() * 0.3, g = 0.09;
    x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(A[0] + (B[0] - A[0]) * (m - g), A[1] + (B[1] - A[1]) * (m - g));
    x.moveTo(A[0] + (B[0] - A[0]) * (m + g), A[1] + (B[1] - A[1]) * (m + g)); x.lineTo(B[0], B[1]); x.stroke();
    if (r() < 0.6) a = b; else a = Math.floor(r() * 9);
  }
  if (r() < 0.35) { const D = P(Math.floor(r() * 9)); x.fillStyle = col; x.fillRect(D[0] - s * 0.09, D[1] - s * 0.09, s * 0.18, s * 0.18); }
}
function lunarLine(x, seed, px, py, s, count, col) {
  const r = rng(seed);
  let cx = px;
  for (let i = 0; i < count; i++) { if (r() < 0.16) { cx += s * 0.8; continue; } lunarGlyph(x, Math.floor(r() * 4000) + seed, cx, py, s, col); cx += s * 1.45; }
}
// text with stencil bridges cut through it
function stencilText(x, text, cx, cy, size, col, font, bridges = true) {
  x.save();
  x.font = `${font === FONT_JP ? 900 : 700} ${size}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col;
  x.fillText(text, cx, cy);
  if (bridges) {
    const w = x.measureText(text).width, n = Math.max(1, [...text].length);
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000';
    const bw = Math.max(2, size * 0.055);
    for (let i = 0; i < n; i++) { const gx = cx - w / 2 + (i + 0.5) * w / n; x.fillRect(gx - bw / 2, cy - size * 0.62, bw, size * 1.24); }
    x.fillRect(cx - w / 2 - 4, cy - bw * 0.4, w + 8, bw * 0.8);
  }
  x.restore();
}

export function mechDecalAtlas() {
  if (atlasTex) return atlasTex;
  const low = typeof window !== 'undefined' && window.__G && window.__G.qname === 'low';
  const SZ = low ? 512 : 1024, K = SZ / 1024;
  const c = document.createElement('canvas'); c.width = SZ; c.height = SZ;
  const x = c.getContext('2d');
  x.clearRect(0, 0, SZ, SZ);
  x.scale(K, K);
  const WHITE = '#e9e6dc', YEL = '#e8b21c', RED = '#c8281e', BLK = '#0b0b0e';
  const reg = (name, px, py, w, h, draw) => {
    x.save(); x.beginPath(); x.rect(px, py, w, h); x.clip(); x.translate(px, py); draw(w, h); x.restore();
    const pad = 1.5;
    DECALS[name] = [(px + pad) / 1024, 1 - (py + h - pad) / 1024, (px + w - pad) / 1024, 1 - (py + pad) / 1024, w / h];
  };
  // (the top-left corner stays empty: plain surfaces sample it)
  // ---- row 1: unit numbers
  const nums = ['02', '05', '07', '13', '24', '31'];
  nums.forEach((s, i) => reg('n' + s, 64 + i * 158, 8, 150, 132, (w, h) => stencilText(x, s, w / 2, h / 2 + 4, 124, WHITE, FONT_ST)));
  // ---- row 2: unit names (stencilled kanji with a rule and a line of script)
  const names = [['gyokuto', '玉兎'], ['mochizuki', '望月'], ['tsuchigumo', '土蜘蛛'], ['yata', '八咫烏']];
  names.forEach(([k, s], i) => reg(k, 8 + i * 254, 150, 246, 108, (w, h) => {
    stencilText(x, s, w / 2, 44, [...s].length > 2 ? 62 : 70, WHITE, FONT_JP);
    x.fillStyle = WHITE; x.fillRect(14, 84, w - 28, 3);
    lunarLine(x, 300 + i * 17, 16, 92, 10, 13, WHITE);
  }));
  // ---- row 3: organisation plates
  reg('teisei', 8, 268, 330, 74, (w, h) => { stencilText(x, '月面帝政', 118, h / 2 + 2, 50, WHITE, FONT_JP); x.fillStyle = WHITE; x.fillRect(232, 12, 3, h - 24); lunarLine(x, 77, 244, 16, 11, 5, WHITE); lunarLine(x, 78, 244, 40, 11, 5, WHITE); });
  reg('konoe', 346, 268, 200, 74, (w, h) => { x.strokeStyle = YEL; x.lineWidth = 4; x.strokeRect(5, 5, w - 10, h - 10); stencilText(x, '近衛', 62, h / 2 + 2, 46, YEL, FONT_JP); lunarLine(x, 91, 118, 18, 11, 4, YEL); lunarLine(x, 92, 118, 42, 11, 4, YEL); });
  reg('serial', 554, 268, 262, 74, (w, h) => { stencilText(x, 'LN-3F07', w / 2, 26, 36, WHITE, FONT_ST); for (let i = 0; i < 38; i++) { const bw = 1 + ((i * 7) % 4); x.fillStyle = WHITE; x.fillRect(12 + i * 6.3, 48, bw, 18); } });
  reg('guard', 824, 268, 192, 74, (w, h) => { stencilText(x, '紅塔守護', w / 2, 28, 34, WHITE, FONT_JP); lunarLine(x, 140, 14, 52, 9, 12, WHITE); });
  // ---- row 4: caution labels
  const tri = (cx, cy, s, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(cx, cy - s); x.lineTo(cx + s * 0.92, cy + s * 0.62); x.lineTo(cx - s * 0.92, cy + s * 0.62); x.closePath(); x.fill(); x.fillStyle = BLK; x.fillRect(cx - s * 0.09, cy - s * 0.42, s * 0.18, s * 0.56); x.fillRect(cx - s * 0.09, cy + s * 0.26, s * 0.18, s * 0.16); };
  reg('caution', 8, 352, 300, 110, (w, h) => {
    x.fillStyle = YEL; x.fillRect(0, 0, w, h); x.fillStyle = BLK; x.fillRect(5, 5, w - 10, h - 10);
    tri(52, 56, 38, YEL); stencilText(x, '危険', 150, 36, 44, YEL, FONT_JP, false);
    lunarLine(x, 510, 104, 62, 10, 12, YEL); lunarLine(x, 511, 104, 82, 10, 10, YEL);
  });
  reg('danger', 316, 352, 300, 110, (w, h) => {
    x.fillStyle = RED; x.fillRect(0, 0, w, h); x.fillStyle = WHITE; x.fillRect(0, 42, w, h - 42);
    stencilText(x, '高圧', 62, 23, 34, WHITE, FONT_JP, false); lunarLine(x, 620, 118, 12, 11, 10, WHITE);
    lunarLine(x, 621, 12, 54, 10, 18, BLK); lunarLine(x, 622, 12, 72, 10, 16, BLK); lunarLine(x, 623, 12, 90, 10, 12, BLK);
  });
  reg('nostep', 624, 352, 180, 110, (w, h) => { x.strokeStyle = WHITE; x.lineWidth = 5; x.setLineDash([16, 8]); x.strokeRect(6, 6, w - 12, h - 12); x.setLineDash([]); stencilText(x, '踏厳禁', w / 2, 42, 36, WHITE, FONT_JP, false); lunarLine(x, 700, 22, 74, 10, 9, WHITE); });
  reg('intake', 812, 352, 204, 110, (w, h) => { x.fillStyle = RED; x.fillRect(0, 0, w, h); stencilText(x, '吸気', 60, 40, 42, WHITE, FONT_JP, false); x.fillStyle = WHITE; x.beginPath(); x.moveTo(120, 22); x.lineTo(188, 40); x.lineTo(120, 58); x.closePath(); x.fill(); lunarLine(x, 760, 14, 74, 10, 12, WHITE); });
  // ---- row 5: crest (crescent in a ring), small roundel, arrows, tally marks, hazard strip
  const crest = (w, h, col, ring) => {
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.46;
    x.fillStyle = col; x.beginPath(); x.arc(cx, cy, R * 0.74, 0, 7); x.fill();
    x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(cx + R * 0.3, cy - R * 0.12, R * 0.62, 0, 7); x.fill();
    x.globalCompositeOperation = 'source-over';
    if (ring) { x.strokeStyle = col; x.lineWidth = R * 0.09; x.beginPath(); x.arc(cx, cy, R * 0.94, 0.5, 5.9); x.stroke(); x.fillRect(cx + R * 0.52, cy + R * 0.36, R * 0.16, R * 0.16); }
  };
  reg('crest', 8, 472, 236, 236, (w, h) => crest(w, h, WHITE, true));
  reg('crestRed', 252, 472, 236, 236, (w, h) => crest(w, h, RED, true));
  reg('roundel', 496, 472, 116, 116, (w, h) => { x.fillStyle = RED; x.beginPath(); x.arc(w / 2, h / 2, 54, 0, 7); x.fill(); x.save(); x.translate(-2, 0); crest(w, h, WHITE, false); x.restore(); });
  reg('arrow', 620, 472, 116, 116, (w, h) => { x.fillStyle = YEL; x.beginPath(); x.moveTo(w / 2, 8); x.lineTo(w - 10, 62); x.lineTo(w / 2 + 20, 62); x.lineTo(w / 2 + 20, h - 8); x.lineTo(w / 2 - 20, h - 8); x.lineTo(w / 2 - 20, 62); x.lineTo(10, 62); x.closePath(); x.fill(); });
  reg('tally', 744, 472, 272, 116, (w, h) => { x.strokeStyle = WHITE; x.lineWidth = 7; for (let g = 0; g < 3; g++) { for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(22 + g * 86 + i * 14, 20); x.lineTo(18 + g * 86 + i * 14, 72); x.stroke(); } x.beginPath(); x.moveTo(10 + g * 86, 62); x.lineTo(72 + g * 86, 28); x.stroke(); } lunarLine(x, 818, 16, 88, 10, 14, WHITE); });
  reg('script', 496, 596, 520, 112, (w, h) => { for (let i = 0; i < 5; i++) lunarLine(x, 900 + i * 31, 10, 8 + i * 21, 11, 30 - i * 3, WHITE); });
  // ---- row 6: big numerals and bands
  reg('san', 8, 718, 200, 200, (w, h) => { stencilText(x, '参', w / 2, h / 2 + 6, 168, WHITE, FONT_JP); });
  reg('n04', 216, 718, 260, 200, (w, h) => { stencilText(x, '04', w / 2, h / 2 + 6, 190, WHITE, FONT_ST); });
  reg('chev', 484, 718, 300, 96, (w, h) => { x.fillStyle = YEL; x.fillRect(0, 0, w, h); x.fillStyle = BLK; for (let i = -2; i < 12; i++) { x.beginPath(); x.moveTo(i * 44, 0); x.lineTo(i * 44 + 22, 0); x.lineTo(i * 44 + 22 + h * 0.7, h); x.lineTo(i * 44 + h * 0.7, h); x.closePath(); x.fill(); } });
  reg('band', 484, 822, 300, 96, (w, h) => { x.fillStyle = RED; x.fillRect(0, 0, w, h); x.fillStyle = WHITE; x.fillRect(0, 30, w, 8); x.fillRect(0, 58, w, 8); });
  reg('exhaust', 792, 718, 224, 96, (w, h) => { x.strokeStyle = YEL; x.lineWidth = 4; x.strokeRect(4, 4, w - 8, h - 8); stencilText(x, '排気高温', w / 2, 34, 34, YEL, FONT_JP, false); lunarLine(x, 950, 16, 64, 10, 13, YEL); });
  reg('plate', 792, 822, 224, 96, (w, h) => { x.fillStyle = '#8f8c84'; x.fillRect(0, 0, w, h); x.fillStyle = BLK; lunarLine(x, 961, 10, 10, 10, 13, BLK); lunarLine(x, 962, 10, 30, 10, 11, BLK); stencilText(x, 'TYPE-3 / 2199', w / 2, 70, 24, BLK, FONT_ST, false); for (const [bx, by] of [[8, 8], [w - 8, 8], [8, h - 8], [w - 8, h - 8]]) { x.beginPath(); x.arc(bx, by, 4, 0, 7); x.fill(); } });
  // ---- row 7: unit marks of the second-line machines (riot shield, sniper, shinobi, heavy, barrier lantern, wasp)
  const marks = [['kidou', '機動'], ['sogeki', '狙撃'], ['shinobi', '忍'], ['juusou', '重装'], ['kekkai', '結界'], ['hachi', '蜂']];
  marks.forEach(([k, s], i) => reg(k, 8 + i * 168, 928, 160, 88, (w, h) => stencilText(x, s, w / 2, h / 2 + 3, 68, WHITE, FONT_JP)));
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = low ? 1 : 4; t.needsUpdate = true;
  atlasTex = t;
  return t;
}

// periodic value noise on a size x size grid with `cells` lattice cells per side
function pnoise(size, cells, r) {
  const L = new Float32Array(cells * cells); for (let i = 0; i < L.length; i++) L[i] = r();
  const out = new Float32Array(size * size), k = cells / size;
  for (let y = 0; y < size; y++) {
    const fy = y * k, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), ya = (y0 % cells) * cells, yb = ((y0 + 1) % cells) * cells;
    for (let xx = 0; xx < size; xx++) {
      const fx = xx * k, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), xa = x0 % cells, xb = (x0 + 1) % cells;
      out[y * size + xx] = (L[ya + xa] * (1 - sx) + L[ya + xb] * sx) * (1 - sy) + (L[yb + xa] * (1 - sx) + L[yb + xb] * sx) * sy;
    }
  }
  return out;
}
// R fine grain, G grunge clouds, B scratches, A soft blotches (drives paint chipping)
export function mechDetailTex() {
  if (detailTex) return detailTex;
  const SZ = 256, r = rng(4242), n = SZ * SZ;
  const fbm = (c0, oct) => { const o = new Float32Array(n); let a = 0.5, tot = 0; for (let i = 0, c = c0; i < oct; i++, c *= 2) { const p = pnoise(SZ, c, r); for (let k = 0; k < n; k++) o[k] += p[k] * a; tot += a; a *= 0.5; } for (let k = 0; k < n; k++) o[k] /= tot; return o; };
  const grain = fbm(64, 2), grunge = fbm(4, 5), blot = fbm(8, 3), fine = fbm(32, 2);
  const scr = new Float32Array(n);
  for (let i = 0; i < 150; i++) {
    let px = r() * SZ, py = r() * SZ; const a = (r() < 0.7 ? r() * 0.5 - 0.25 : r() * Math.PI), len = 12 + r() * 90, v = 0.35 + r() * 0.65, dx = Math.cos(a), dy = Math.sin(a);
    for (let s = 0; s < len; s++) { const ix = ((Math.floor(px) % SZ) + SZ) % SZ, iy = ((Math.floor(py) % SZ) + SZ) % SZ; scr[iy * SZ + ix] = Math.max(scr[iy * SZ + ix], v * Math.min(1, s / 4, (len - s) / 4)); px += dx; py += dy; }
  }
  const d = new Uint8Array(n * 4);
  const sm = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  for (let k = 0; k < n; k++) {
    d[k * 4] = Math.round(grain[k] * 255);
    d[k * 4 + 1] = Math.round(sm(grunge[k], 0.25, 0.75) * 255);
    d[k * 4 + 2] = Math.round(scr[k] * 255);
    d[k * 4 + 3] = Math.round(sm(blot[k] * 0.7 + fine[k] * 0.3, 0.28, 0.72) * 255);
  }
  const t = new THREE.DataTexture(d, SZ, SZ, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  detailTex = t;
  return t;
}
