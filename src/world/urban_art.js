// 渋谷 (Alpha) — what the screens and hoardings of a real crossing carry at night: fashion, music, trainers, streaming, and
// the technology companies with offices over it. Every name here is invented — no board copies a real mark.
// How a board is made here (the rules outdoor advertising is designed by): ONE idea a board; a fat sans set as large as
// the board takes; seven words at most; two or three strong colours, opposite ones where they can be (yellow on violet,
// black on orange, black on bone); a lot of quiet round the idea; and where there is a figure she stands IN FRONT of the
// name, so the board has depth. The figures are photographs of the game's own models (model_art.js keyVisualStep) — they
// come a moment after the street is built, so every board also has a drawing of its own for the time before.
//   URBAN[name](x, w, h)                      a still, for AdAtlas.add (tall, wide or a long band: each lays itself out)
//   URBAN[name].photo                         the photograph that board uses, if any (the stage paints it again when it comes)
//   paintUrbanLive(x, ox, oy, w, h, i, { t })  the moving programmes of the video walls (kit_city.js makeLiveAds)
import { F_GOTHIC, F_MINCHO, F_LATIN } from './kit_signs.js';

const F_FAT = '"Dela Gothic One","Hiragino Kaku Gothic ProN","Yu Gothic","Noto Sans CJK JP",sans-serif';
const TAU = Math.PI * 2;
const bg = (x, w, h, c0, c1, diag) => { if (!c1) { x.fillStyle = c0; x.fillRect(0, 0, w, h); return; } const g = diag ? x.createLinearGradient(0, 0, w, h) : x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, c0); g.addColorStop(1, c1); x.fillStyle = g; x.fillRect(0, 0, w, h); };
// text that never runs out of its board: set at `size`, shrunk to `maxW`. o: { f, wt, col, al, ls (em), base }
const T = (x, s, px, py, size, o = {}) => {
  const f = o.f || F_LATIN, wt = o.wt || 700; x.fillStyle = o.col || '#fff'; x.textAlign = o.al || 'left'; x.textBaseline = o.base || 'alphabetic';
  if ('letterSpacing' in x) x.letterSpacing = (o.ls ? o.ls * size : 0) + 'px';
  x.font = `${wt} ${size}px ${f}`; const tw = x.measureText(s).width; if (o.maxW && tw > o.maxW) { size *= o.maxW / tw; if ('letterSpacing' in x) x.letterSpacing = (o.ls ? o.ls * size : 0) + 'px'; x.font = `${wt} ${size}px ${f}`; }
  x.fillText(s, px, py); if ('letterSpacing' in x) x.letterSpacing = '0px'; return size;
};
const disc = (x, cx, cy, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); };
const ring = (x, cx, cy, r, lw, col, a0 = 0, a1 = TAU) => { x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round'; x.beginPath(); x.arc(cx, cy, r, a0, a1); x.stroke(); };
const rrect = (x, px, py, w, h, r, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.fill(); };

// ---- the marks of three invented companies (each a few strokes: read from across a crossing)
const markHaruka = (x, cx, cy, s, col = '#1f6bff') => { for (let i = 0; i < 3; i++) rrect(x, cx - s * 0.5 + i * s * 0.36, cy + s * 0.42 - s * (0.36 + i * 0.3), s * 0.25, s * (0.36 + i * 0.3), s * 0.125, col); disc(x, cx + s * 0.345, cy - s * 0.5, s * 0.105, '#ff9a3d'); };
const markOrbit = (x, cx, cy, s, col = '#4ff0c8') => { ring(x, cx, cy, s * 0.42, s * 0.1, col, 0.5, 5.4); ring(x, cx, cy, s * 0.2, s * 0.1, col, 3.4, 8.6); disc(x, cx + s * 0.42 * Math.cos(5.85), cy + s * 0.42 * Math.sin(5.85), s * 0.085, '#fff'); };
const markMikazuki = (x, cx, cy, s, c0 = '#ffffff', c1 = '#9a7cff') => {   // a crescent of dots
  const n = 9, st = s / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const u = (i + 0.5) / n * 2 - 1, v = (j + 0.5) / n * 2 - 1; if (u * u + v * v > 0.96 || (u - 0.42) * (u - 0.42) + (v + 0.12) * (v + 0.12) < 0.62) continue;
    x.globalAlpha = 0.55 + 0.45 * (1 - (j / n)); disc(x, cx + u * s / 2, cy + v * s / 2, st * 0.34, j > n * 0.55 ? c1 : c0);
  }
  x.globalAlpha = 1;
};

// ---- colours a board is built from, and a few more tools
const INK = '#0f0f13', BONE = '#eae4d8', VERM = '#ff4a26', ACID = '#f1ff3c', RED = '#e5132b', DUO0 = '#3c12a8', DUO1 = '#fff0fa';
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
// a veil of one colour, clear at one end (top or left) and full at the other
const veil = (x, px, py, w, h, col, a0, a1, horiz) => { const g = horiz ? x.createLinearGradient(px, 0, px + w, 0) : x.createLinearGradient(0, py, 0, py + h); g.addColorStop(0, rgba(col, a0)); g.addColorStop(1, rgba(col, a1)); x.fillStyle = g; x.fillRect(px, py, w, h); };
// a sun of printer's dots, larger towards its top
const halftone = (x, cx, cy, R, n, c0, c1) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const px = (i + 0.5) / n * 2 - 1, py = (j + 0.5) / n * 2 - 1; if (px * px + py * py > 1) continue; disc(x, cx + px * R, cy + py * R, R / n * (0.22 + 0.74 * (1 - j / n)), j > n * 0.58 ? c1 : c0); } };
// set downwards, a character under a character, from the middle of the first (the comma and the stop sit high and right)
const vtext = (x, s, px, py, size, o = {}) => {
  x.save(); x.fillStyle = o.col || '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${o.wt || 700} ${size}px ${o.f || F_MINCHO}`; if ('letterSpacing' in x) x.letterSpacing = '0px';
  let y = py; const st = size * (o.lead || 1.08);
  for (const ch of s) { if (ch === '、' || ch === '。') { x.fillText(ch, px + size * 0.6, y - size * 0.62); y += st * 0.42; } else { x.fillText(ch, px, y); y += st; } }
  x.restore(); return y;
};
// the ring of a total eclipse: the corona, the black disc, one bead of light on its rim
const eclipse = (x, cx, cy, R, k = 1) => {
  const g = x.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 2.0); g.addColorStop(0, rgba('#ffb060', k)); g.addColorStop(0.1, rgba('#ff3a2a', 0.95 * k)); g.addColorStop(0.42, rgba('#a80c18', 0.36 * k)); g.addColorStop(1, 'rgba(120,0,10,0)');
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R * 2.0, 0, TAU); x.fill();
  disc(x, cx, cy, R, '#050506');
  const bx = cx + R * 0.72, by = cy - R * 0.69, gb = x.createRadialGradient(bx, by, 0, bx, by, R * 0.36); gb.addColorStop(0, rgba('#ffffff', k)); gb.addColorStop(0.22, rgba('#ffe0c4', 0.8 * k)); gb.addColorStop(1, 'rgba(255,120,80,0)');
  x.fillStyle = gb; x.beginPath(); x.arc(bx, by, R * 0.36, 0, TAU); x.fill();
};
// the trainer, side on (toe to the right), with its own mark — two chevrons: (px, py) its middle, s its length, a its tilt
const shoe = (x, px, py, s, a, o = {}) => {
  const up = o.upper || INK, mk = o.mark || '#ff5a1f', so = o.sole || '#ffffff';
  x.save(); x.translate(px, py); x.rotate(a); x.scale(s, s); x.translate(-0.5, -0.32); x.lineCap = 'round'; x.lineJoin = 'round';
  x.fillStyle = up; x.beginPath(); x.moveTo(0.02, 0.47); x.bezierCurveTo(-0.005, 0.3, 0.015, 0.14, 0.065, 0.06); x.lineTo(0.125, 0.085);      // heel, up to its tab
  x.bezierCurveTo(0.15, 0.16, 0.2, 0.215, 0.275, 0.2); x.bezierCurveTo(0.3, 0.12, 0.34, 0.045, 0.41, 0.055);                                 // the collar's dip, the tongue
  x.bezierCurveTo(0.45, 0.065, 0.475, 0.11, 0.5, 0.15); x.bezierCurveTo(0.62, 0.265, 0.78, 0.315, 0.9, 0.35); x.bezierCurveTo(0.975, 0.375, 1.0, 0.42, 0.995, 0.47); x.closePath(); x.fill();
  x.fillStyle = so; x.beginPath(); x.moveTo(0.0, 0.45); x.lineTo(1.0, 0.45); x.bezierCurveTo(1.018, 0.52, 0.985, 0.558, 0.93, 0.562); x.lineTo(0.075, 0.585); x.bezierCurveTo(0.02, 0.588, -0.012, 0.535, 0.0, 0.45); x.fill();      // the sole, thick at the heel
  x.strokeStyle = mk; x.lineCap = 'butt'; x.lineWidth = 0.016; x.beginPath(); x.moveTo(0.012, 0.522); x.lineTo(1.0, 0.508); x.stroke();
  x.fillStyle = mk; x.beginPath(); x.moveTo(0.03, 0.22); x.lineTo(0.115, 0.2); x.lineTo(0.125, 0.3); x.lineTo(0.022, 0.315); x.closePath(); x.fill();                                     // the heel tab
  x.lineJoin = 'miter'; x.lineWidth = 0.036; for (const dx of [0, 0.1]) { x.beginPath(); x.moveTo(0.3 + dx, 0.255); x.lineTo(0.375 + dx, 0.33); x.lineTo(0.3 + dx, 0.405); x.stroke(); }       // the mark
  x.strokeStyle = so; x.lineCap = 'round'; x.lineWidth = 0.013; for (let i = 0; i < 4; i++) { const q = 0.535 + i * 0.062, y = 0.2 + i * 0.03; x.beginPath(); x.moveTo(q - 0.02, y + 0.045); x.lineTo(q + 0.022, y - 0.012); x.stroke(); }      // laces
  x.beginPath(); x.moveTo(0.865, 0.343); x.quadraticCurveTo(0.835, 0.39, 0.85, 0.447); x.stroke();                                                                                       // the toe cap's seam
  x.restore();
};

// ---- the photographs: figures of the game's own make, posed and lit for one board each. A board draws its own until the
// photograph is here; the stage then paints that board again.
const PHOTO = {};
export function setUrbanPhoto(key, cv) { if (cv) PHOTO[key] = cv; else delete PHOTO[key]; }
// the picture `ph` high with its middle at cx, its top at `top`
const pic = (x, cv, cx, top, ph, flip) => { const pw = ph * cv.width / cv.height; if (flip) { x.save(); x.translate(cx, 0); x.scale(-1, 1); x.drawImage(cv, -pw / 2, top, pw, ph); x.restore(); } else x.drawImage(cv, cx - pw / 2, top, pw, ph); };
// the same picture in two inks (its shadows `dark`, its lights `light`), kept with the picture
const _duo = new WeakMap();
const duotone = (cv, dark, light) => {
  let m = _duo.get(cv); if (!m) _duo.set(cv, m = {}); const key = dark + light; if (m[key]) return m[key];
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const x = c.getContext('2d'), F = (op, col) => { x.globalCompositeOperation = op; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); };
  x.drawImage(cv, 0, 0); F('saturation', '#808080'); for (let i = 0; i < 2; i++) { x.globalCompositeOperation = 'overlay'; x.drawImage(c, 0, 0); }      // grey, then harder
  F('multiply', light); F('screen', dark);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(cv, 0, 0); x.globalCompositeOperation = 'source-over';
  return (m[key] = c);
};

export const URBAN = {
  // 宵 YOI — a fashion house. Bone, black, one low sun: the name as large as the board takes, and she stands in front of it.
  yoi(x, w, h) {
    const tall = h > w * 1.2, P = PHOTO.yoi; bg(x, w, h, BONE);
    if (tall) {
      const top = h * 0.085;
      disc(x, w * 0.65, top + w * 0.49, w * 0.33, VERM);
      T(x, 'YOI', w * 0.5, top + w * 0.335, w * 0.44, { f: F_FAT, wt: 400, col: INK, al: 'center', maxW: w * 0.84 });
      if (P) pic(x, P, w * 0.53, top + w * 0.17, w * 1.52);
      vtext(x, '宵を、着る。', w * 0.115, top + w * 0.5, w * 0.066, { col: INK });
      x.fillStyle = INK; x.fillRect(0, h * 0.868, w, h * 0.14);
      T(x, '2199 AUTUMN / WINTER', w * 0.5, h * 0.905, w * 0.045, { col: BONE, al: 'center', wt: 600, ls: 0.16, maxW: w * 0.84 }); T(x, 'YOI SHIBUYA FLAGSHIP', w * 0.5, h * 0.905 + w * 0.05, w * 0.033, { col: '#8d887e', al: 'center', wt: 600, ls: 0.16, maxW: w * 0.84 });
    } else {
      disc(x, w * 0.76, h * 0.52, h * 0.4, VERM);
      T(x, '2199 AUTUMN / WINTER', w * 0.08, h * 0.22, h * 0.066, { col: INK, wt: 600, ls: 0.14, maxW: w * 0.42 });
      T(x, 'YOI', w * 0.072, h * 0.7, h * 0.6, { f: F_FAT, wt: 400, col: INK, maxW: w * 0.47 });
      T(x, '宵を、着る。', w * 0.08, h * 0.86, h * 0.105, { f: F_MINCHO, wt: 700, col: INK, maxW: w * 0.42 });
      if (P) pic(x, P, w * 0.77, h * 0.05, h * 1.75);
    }
  },
  // NIGHT SIGNAL — a concert. Violet and its opposite, an acid yellow: the singer in two inks before a sun of dots, the
  // name across her.
  signal(x, w, h) {
    const tall = h > w * 1.2, P = PHOTO.signal; bg(x, w, h, '#3a14b0', '#150749');
    if (tall) {
      const top = h * 0.07;
      const ty = h * 0.675;
      halftone(x, w * 0.5, top + w * 0.44, w * 0.44, 19, '#ffb02e', '#ff2e7e');
      if (P) pic(x, duotone(P, DUO0, DUO1), w * 0.5, top + w * 0.4 - (P.headY || 0.32) * w * 1.2, w * 1.2);      // (her head before the sun, over the name)
      veil(x, 0, ty - h * 0.2, w, h * 0.17, '#190852', 0, 1); x.fillStyle = '#190852'; x.fillRect(0, ty - h * 0.03 - 1, w, h);
      T(x, 'NIGHT', w * 0.085, ty, w * 0.27, { f: F_FAT, wt: 400, col: ACID, maxW: w * 0.83 }); T(x, 'SIGNAL', w * 0.085, ty + w * 0.225, w * 0.27, { f: F_FAT, wt: 400, col: ACID, maxW: w * 0.83 });
      x.fillStyle = '#ffffff'; x.fillRect(w * 0.09, ty + w * 0.262, w * 0.82, Math.max(1.5, w * 0.006));
      T(x, 'LIVE AT SHIBUYA', w * 0.09, ty + w * 0.325, w * 0.046, { col: '#ffffff', wt: 700, ls: 0.12, maxW: w * 0.48 }); T(x, '11.24 SAT', w * 0.91, ty + w * 0.325, w * 0.046, { col: ACID, wt: 700, al: 'right', ls: 0.12, maxW: w * 0.32 });
    } else {
      halftone(x, w * 0.76, h * 0.52, h * 0.46, 17, '#ffb02e', '#ff2e7e');
      if (P) pic(x, duotone(P, DUO0, DUO1), w * 0.76, h * 0.04, h * 1.42);
      veil(x, w * 0.36, 0, w * 0.2, h, '#25095f', 1, 0, true); x.fillStyle = '#25095f'; x.fillRect(0, 0, w * 0.36 + 1, h);
      T(x, 'NIGHT', w * 0.075, h * 0.44, h * 0.33, { f: F_FAT, wt: 400, col: ACID, maxW: w * 0.47 }); T(x, 'SIGNAL', w * 0.075, h * 0.73, h * 0.33, { f: F_FAT, wt: 400, col: ACID, maxW: w * 0.47 });
      T(x, 'LIVE AT SHIBUYA — 11.24 SAT', w * 0.08, h * 0.86, h * 0.072, { col: '#ffffff', wt: 700, ls: 0.1, maxW: w * 0.45 });
    }
  },
  // 『ヨイヤミ』 — the drama a streaming service made itself. Black and one red: a sword-bearer before a total eclipse.
  yami(x, w, h) {
    const tall = h > w * 1.2, P = PHOTO.yami; bg(x, w, h, '#050506');
    if (tall) {
      const top = h * 0.07;
      eclipse(x, w * 0.5, top + w * 0.43, w * 0.34);
      if (P) pic(x, P, w * 0.5, top + w * 0.02, w * 1.5);
      else { x.strokeStyle = '#f4f4f6'; x.lineWidth = w * 0.012; x.beginPath(); x.moveTo(w * 0.33, h * 0.72); x.lineTo(w * 0.7, top + w * 0.02); x.stroke(); }      // (a drawn blade across the ring)
      veil(x, 0, h * 0.5, w, h * 0.15, '#050506', 0, 1); x.fillStyle = '#050506'; x.fillRect(0, h * 0.65 - 1, w, h * 0.35 + 1);
      const ty = h * 0.642;
      rrect(x, w * 0.085, ty, w * 0.4, w * 0.066, w * 0.012, RED); T(x, 'LOOP ORIGINAL', w * 0.285, ty + w * 0.048, w * 0.042, { col: '#fff', wt: 700, al: 'center', ls: 0.12, maxW: w * 0.36 });
      T(x, 'ヨイヤミ', w * 0.078, ty + w * 0.28, w * 0.22, { f: F_FAT, wt: 400, col: '#f6f6f8', maxW: w * 0.84 });
      T(x, '今夜21時、独占配信。', w * 0.085, ty + w * 0.365, w * 0.062, { f: F_GOTHIC, wt: 900, col: '#f6f6f8', maxW: w * 0.83 });
    } else {
      eclipse(x, w * 0.77, h * 0.5, h * 0.32);
      if (P) pic(x, P, w * 0.77, h * 0.02, h * 1.7);
      veil(x, w * 0.34, 0, w * 0.2, h, '#050506', 1, 0, true); x.fillStyle = '#050506'; x.fillRect(0, 0, w * 0.34 + 1, h);
      rrect(x, w * 0.075, h * 0.16, h * 0.62, h * 0.11, h * 0.02, RED); T(x, 'LOOP ORIGINAL', w * 0.075 + h * 0.31, h * 0.24, h * 0.07, { col: '#fff', wt: 700, al: 'center', ls: 0.12, maxW: h * 0.56 });
      T(x, 'ヨイヤミ', w * 0.07, h * 0.66, h * 0.36, { f: F_FAT, wt: 400, col: '#f6f6f8', maxW: w * 0.47 });
      T(x, '今夜21時、独占配信。', w * 0.077, h * 0.84, h * 0.1, { f: F_GOTHIC, wt: 900, col: '#f6f6f8', maxW: w * 0.45 });
    }
  },
  // LOOP — the streaming service itself: the one board in the square that is all colour
  loop(x, w, h) {
    bg(x, w, h, '#ff3d77', '#ff9a2e', true); const tall = h > w * 1.2, u = Math.min(w, h), cx = w * (tall ? 0.5 : 0.2), cy = h * (tall ? 0.3 : 0.5), r = u * (tall ? 0.28 : 0.3);
    ring(x, cx - r * 0.42, cy, r * 0.56, r * 0.2, '#fff'); ring(x, cx + r * 0.42, cy, r * 0.56, r * 0.2, '#fff');
    if (tall) { T(x, 'LOOP', w * 0.5, h * 0.62, w * 0.3, { f: F_FAT, wt: 400, al: 'center', maxW: w * 0.84 }); T(x, '今夜21時、独占配信。', w * 0.5, h * 0.73, w * 0.078, { f: F_GOTHIC, wt: 900, al: 'center', maxW: w * 0.86 }); rrect(x, w * 0.22, h * 0.82, w * 0.56, h * 0.075, h * 0.0375, '#141018'); T(x, '30日間 無料', w * 0.5, h * 0.873, w * 0.07, { f: F_GOTHIC, wt: 900, al: 'center', maxW: w * 0.5 }); }
    else { T(x, 'LOOP', w * 0.42, h * 0.58, h * 0.38, { f: F_FAT, wt: 400, maxW: w * 0.52 }); T(x, '今夜21時、独占配信。', w * 0.425, h * 0.8, h * 0.11, { f: F_GOTHIC, wt: 900, maxW: w * 0.52 }); }
  },
  // ORBIT — search and cloud. Nothing but the edge of a planet at first light, and the name.
  orbit(x, w, h) {
    const tall = h > w * 1.2, band = w > h * 3; bg(x, w, h, '#030814', '#07122a');
    if (band) { markOrbit(x, w * 0.17, h * 0.5, h * 0.66); T(x, 'ORBIT', w * 0.33, h * 0.55, h * 0.32, { wt: 600, col: '#eaf6ff', ls: 0.22, maxW: w * 0.6 }); T(x, 'さがす、の、その先へ。', w * 0.335, h * 0.76, h * 0.105, { f: F_GOTHIC, wt: 700, col: '#9fc6e8', maxW: w * 0.6 }); return; }
    for (let i = 0; i < 70; i++) { x.globalAlpha = 0.3 + (i % 5) * 0.14; disc(x, (i * 97.31) % w, (i * 57.77) % (h * (tall ? 0.62 : 0.8)), (0.5 + (i % 3) * 0.45) * w / 500, '#dfe9ff'); } x.globalAlpha = 1;
    const R = tall ? w * 1.2 : w * 0.95, cx = w * (tall ? 0.5 : 0.62), cy = (tall ? h * 0.76 : h * 0.72) + R, a = -Math.PI / 2 + (tall ? 0.3 : 0.22), fx = cx + Math.cos(a) * R, fy = cy + Math.sin(a) * R;
    const g = x.createRadialGradient(cx, cy, R * 0.985, cx, cy, R * 1.07); g.addColorStop(0, '#f2fffb'); g.addColorStop(0.16, 'rgba(79,240,200,.85)'); g.addColorStop(0.5, 'rgba(40,120,220,.28)'); g.addColorStop(1, 'rgba(20,60,160,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R * 1.07, 0, TAU); x.fill(); disc(x, cx, cy, R, '#02040a');
    const f = x.createRadialGradient(fx, fy, 0, fx, fy, w * 0.26); f.addColorStop(0, '#ffffff'); f.addColorStop(0.12, 'rgba(220,255,245,.9)'); f.addColorStop(0.4, 'rgba(79,240,200,.3)'); f.addColorStop(1, 'rgba(79,240,200,0)');
    x.fillStyle = f; x.beginPath(); x.arc(fx, fy, w * 0.26, 0, TAU); x.fill();
    if (tall) { markOrbit(x, w * 0.5, h * 0.13 + w * 0.07, w * 0.17); T(x, 'ORBIT', w * 0.52, h * 0.13 + w * 0.36, w * 0.2, { wt: 600, col: '#eef7ff', al: 'center', ls: 0.28, maxW: w * 0.8 }); T(x, 'さがす、の、その先へ。', w * 0.5, h * 0.13 + w * 0.47, w * 0.062, { f: F_GOTHIC, wt: 700, col: '#a9c8e6', al: 'center', maxW: w * 0.8 }); T(x, 'ORBIT CLOUD — TOKYO REGION', w * 0.5, h * 0.91, w * 0.038, { col: '#4ff0c8', al: 'center', wt: 600, ls: 0.18, maxW: w * 0.82 }); }
    else { markOrbit(x, w * 0.135, h * 0.32, h * 0.26); T(x, 'ORBIT', w * 0.215, h * 0.39, h * 0.24, { wt: 600, col: '#eef7ff', ls: 0.26, maxW: w * 0.48 }); T(x, 'さがす、の、その先へ。', w * 0.085, h * 0.59, h * 0.1, { f: F_GOTHIC, wt: 700, col: '#a9c8e6', maxW: w * 0.48 }); }
  },
  // TSUKI BEAUTY — colour for the eyes: one face, as near as a board can come
  beauty(x, w, h) {
    const tall = h > w * 1.2, P = PHOTO.beauty; bg(x, w, h, '#3a0d24', '#6b1a3c');
    const eye = (cx, cy, s) => {      // (the drawing for the time before the photograph: one eye, its iris the product's gold)
      x.fillStyle = '#f7ecea'; x.beginPath(); x.moveTo(cx - s, cy); x.quadraticCurveTo(cx, cy - s * 0.74, cx + s, cy); x.quadraticCurveTo(cx, cy + s * 0.6, cx - s, cy); x.fill();
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, s * 0.42); g.addColorStop(0, '#1a0c06'); g.addColorStop(0.3, '#1a0c06'); g.addColorStop(0.34, '#b07a22'); g.addColorStop(1, '#f2d070'); disc(x, cx, cy - s * 0.02, s * 0.42, g); disc(x, cx + s * 0.13, cy - s * 0.15, s * 0.07, '#fff');
      x.strokeStyle = '#1a0a12'; x.lineWidth = s * 0.09; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - s, cy); x.quadraticCurveTo(cx, cy - s * 0.78, cx + s * 1.08, cy - s * 0.08); x.stroke();
    };
    if (tall) {
      if (P) pic(x, P, w * 0.5, h * 0.4 - w * 0.72, w * 1.62); else eye(w * 0.5, h * 0.38, w * 0.34);
      veil(x, 0, h * 0.56, w, h * 0.18, '#3a0d24', 0, 1); x.fillStyle = '#3a0d24'; x.fillRect(0, h * 0.74 - 1, w, h * 0.26 + 1);
      T(x, '瞳に、月光。', w * 0.5, h * 0.8, w * 0.125, { f: F_MINCHO, wt: 700, col: '#fff3ea', al: 'center', maxW: w * 0.84 });
      x.fillStyle = '#e8c878'; x.fillRect(w * 0.42, h * 0.8 + w * 0.045, w * 0.16, Math.max(1.5, w * 0.005));
      T(x, 'TSUKI BEAUTY', w * 0.5, h * 0.8 + w * 0.125, w * 0.058, { col: '#e8c878', wt: 600, al: 'center', ls: 0.42, maxW: w * 0.84 }); T(x, 'MOONLIGHT EYE COLOR — 07', w * 0.5, h * 0.8 + w * 0.18, w * 0.034, { col: '#c9a0a8', wt: 600, al: 'center', ls: 0.2, maxW: w * 0.84 });
    } else {
      if (P) pic(x, P, w * 0.79, h * 0.46 - h * 0.8, h * 1.82); else eye(w * 0.76, h * 0.48, h * 0.34);
      veil(x, w * 0.36, 0, w * 0.16, h, '#4a1230', 1, 0, true); x.fillStyle = '#4a1230'; x.fillRect(0, 0, w * 0.36 + 1, h);
      T(x, '瞳に、月光。', w * 0.075, h * 0.5, h * 0.19, { f: F_MINCHO, wt: 700, col: '#fff3ea', maxW: w * 0.36 });
      T(x, 'TSUKI BEAUTY', w * 0.078, h * 0.7, h * 0.085, { col: '#e8c878', wt: 600, ls: 0.34, maxW: w * 0.34 }); T(x, 'MOONLIGHT EYE COLOR — 07', w * 0.078, h * 0.82, h * 0.055, { col: '#c9a0a8', wt: 600, ls: 0.18, maxW: w * 0.34 });
    }
  },
  // STRIDE — trainers. Black on orange, the shoe as large as the board and running off it.
  stride(x, w, h) {
    const tall = h > w * 1.2, OR = '#ff5a1f'; bg(x, w, h, OR);
    if (tall) {
      const top = h * 0.085;
      T(x, 'STRIDE', w * 0.5, top + w * 0.2, w * 0.27, { f: F_FAT, wt: 400, col: INK, al: 'center', maxW: w * 0.83 });
      x.fillStyle = INK; x.fillRect(w * 0.085, top + w * 0.25, w * 0.83, Math.max(2, w * 0.012));
      shoe(x, w * 0.5, top + w * 0.25 + (h * 0.67 - top - w * 0.25) * 0.47, w * 0.88, -0.24, { mark: OR });
      T(x, '夜を、走れ。', w * 0.085, h * 0.775, w * 0.15, { f: F_GOTHIC, wt: 900, col: INK, maxW: w * 0.83 });
      rrect(x, w * 0.085, h * 0.812, w * 0.6, w * 0.085, w * 0.0425, INK); T(x, 'STRIDE 01 — OUT NOW', w * 0.385, h * 0.812 + w * 0.059, w * 0.045, { col: OR, wt: 700, al: 'center', ls: 0.1, maxW: w * 0.52 });
    } else {
      shoe(x, w * 0.75, h * 0.52, w * 0.44, -0.2, { mark: OR });
      T(x, 'STRIDE', w * 0.072, h * 0.46, h * 0.36, { f: F_FAT, wt: 400, col: INK, maxW: w * 0.42 });
      T(x, '夜を、走れ。', w * 0.077, h * 0.7, h * 0.17, { f: F_GOTHIC, wt: 900, col: INK, maxW: w * 0.4 });
      T(x, 'STRIDE 01 — OUT NOW', w * 0.079, h * 0.84, h * 0.07, { col: INK, wt: 700, ls: 0.12, maxW: w * 0.4 });
    }
  },
  // ルナ・コーラ — a cola: red, white, a can
  cola(x, w, h) {
    const tall = h > w * 1.2; bg(x, w, h, '#e3121c');
    const can = (cx, cy, s, a) => { x.save(); x.translate(cx, cy); x.rotate(a); rrect(x, -s * 0.27, -s * 0.5, s * 0.54, s, s * 0.08, '#101014'); x.fillStyle = '#c9ccd2'; x.fillRect(-s * 0.23, -s * 0.5, s * 0.46, s * 0.045); x.fillRect(-s * 0.23, s * 0.455, s * 0.46, s * 0.045); disc(x, 0, 0, s * 0.19, '#ffffff'); disc(x, s * 0.07, -s * 0.03, s * 0.16, '#101014'); x.restore(); };
    if (tall) { can(w * 0.5, h * 0.36, w * 0.62, 0.2); T(x, 'ルナ', w * 0.5, h * 0.7, w * 0.3, { f: F_FAT, wt: 400, al: 'center', maxW: w * 0.84 }); T(x, 'コーラ', w * 0.5, h * 0.7 + w * 0.27, w * 0.3, { f: F_FAT, wt: 400, al: 'center', maxW: w * 0.84 }); T(x, '夜ふかしの、あじ。', w * 0.5, h * 0.93, w * 0.075, { f: F_GOTHIC, wt: 900, al: 'center', maxW: w * 0.84 }); }
    else { can(w * 0.845, h * 0.5, h * 0.78, 0.24); T(x, 'ルナ・コーラ', w * 0.072, h * 0.58, h * 0.42, { f: F_FAT, wt: 400, maxW: w * 0.64 }); T(x, '夜ふかしの、あじ。', w * 0.079, h * 0.81, h * 0.13, { f: F_GOTHIC, wt: 900, maxW: w * 0.6 }); }
  },
  // 天ノ柱 — the orbital lift, sold as a journey: a line of light up to the moon
  pillar(x, w, h) {
    const tall = h > w * 1.2, u = Math.min(w, h), bx = w * (tall ? 0.3 : 0.84), my = h * (tall ? 0.14 : 0.2), mr = u * (tall ? 0.1 : 0.12); bg(x, w, h, '#02030a', '#081226');
    for (let i = 0; i < 60; i++) { x.globalAlpha = 0.3 + (i % 5) * 0.14; disc(x, (i * 97.31) % w, (i * 53.77) % (h * 0.8), (0.5 + (i % 3) * 0.4) * u / 320, '#dfe9ff'); } x.globalAlpha = 1;
    const g = x.createRadialGradient(bx, my, 0, bx, my, mr * 3.2); g.addColorStop(0, 'rgba(210,228,255,.55)'); g.addColorStop(1, 'rgba(210,228,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(bx, my, mr * 3.2, 0, TAU); x.fill();
    const l = x.createLinearGradient(0, my, 0, h); l.addColorStop(0, '#ffffff'); l.addColorStop(1, 'rgba(160,205,255,.55)'); x.fillStyle = l; x.fillRect(bx - Math.max(1, u * 0.006), my, Math.max(2, u * 0.012), h - my);
    disc(x, bx, my, mr, '#f3f1e6'); disc(x, bx + mr * 0.3, my - mr * 0.25, mr * 0.2, '#dcd8c8'); disc(x, bx - mr * 0.35, my + mr * 0.3, mr * 0.14, '#dcd8c8');
    if (tall) { vtext(x, '月まで、三日。', w * 0.68, h * 0.2, w * 0.15, { col: '#ffffff', wt: 700 }); T(x, '軌道エレベーター　天ノ柱', w * 0.5, h * 0.9, w * 0.07, { f: F_GOTHIC, wt: 900, al: 'center', maxW: w * 0.84 }); T(x, 'AMANOHASHIRA ORBITAL LINE', w * 0.5, h * 0.94, w * 0.036, { col: '#9fc0ea', wt: 600, al: 'center', ls: 0.16, maxW: w * 0.84 }); }
    else { T(x, '月まで、三日。', w * 0.075, h * 0.54, h * 0.3, { f: F_MINCHO, wt: 700, maxW: w * 0.64 }); T(x, '軌道エレベーター　天ノ柱', w * 0.08, h * 0.74, h * 0.11, { f: F_GOTHIC, wt: 900, maxW: w * 0.62 }); T(x, 'AMANOHASHIRA ORBITAL LINE', w * 0.082, h * 0.85, h * 0.06, { col: '#9fc0ea', wt: 600, ls: 0.16, maxW: w * 0.62 }); }
  },
  // NEON ARCHIVE — second-hand and new: a paper ground, black type, one block of orange
  archive(x, w, h) {
    bg(x, w, h, '#cfc7b8'); const tall = h > w * 1.2, u = Math.min(w, h);
    x.fillStyle = '#ff6a2a'; x.fillRect(w * (tall ? 0.1 : 0.62), h * (tall ? 0.09 : 0.14), w * (tall ? 0.8 : 0.3), h * (tall ? 0.36 : 0.72));
    x.fillStyle = '#16161a'; x.fillRect(w * (tall ? 0.1 : 0.62), h * (tall ? 0.09 : 0.14) + h * (tall ? 0.27 : 0.5), w * (tall ? 0.8 : 0.3), u * 0.012);
    T(x, '古着と新作', w * (tall ? 0.16 : 0.65), h * (tall ? 0.19 : 0.32), u * 0.11, { f: F_GOTHIC, wt: 900, col: '#16161a', maxW: w * (tall ? 0.68 : 0.24) });
    T(x, 'VINTAGE & NEW', w * (tall ? 0.16 : 0.65), h * (tall ? 0.41 : 0.76), u * 0.05, { col: '#16161a', ls: 0.1, maxW: w * (tall ? 0.68 : 0.24) });
    if (tall) { T(x, 'NEON', w * 0.1, h * 0.64, w * 0.3, { f: F_FAT, wt: 400, col: '#16161a', maxW: w * 0.8 }); T(x, 'ARCHIVE', w * 0.1, h * 0.77, w * 0.3, { f: F_FAT, wt: 400, col: '#16161a', maxW: w * 0.8 }); T(x, 'SHIBUYA — B1F / 1F / 2F', w * 0.1, h * 0.92, w * 0.05, { col: '#5a544c', ls: 0.1, maxW: w * 0.8 }); }
    else { T(x, 'NEON', w * 0.07, h * 0.5, h * 0.36, { f: F_FAT, wt: 400, col: '#16161a', maxW: w * 0.5 }); T(x, 'ARCHIVE', w * 0.07, h * 0.84, h * 0.36, { f: F_FAT, wt: 400, col: '#16161a', maxW: w * 0.5 }); }
  },
  // HARUKA — technology: white, blue, a great deal of room
  haruka(x, w, h) {
    bg(x, w, h, '#d5dbe4'); const tall = h > w * 1.2, u = Math.min(w, h);
    if (tall) { markHaruka(x, w * 0.5, h * 0.3, w * 0.42); T(x, 'HARUKA', w * 0.5, h * 0.57, w * 0.2, { wt: 700, col: '#10151f', al: 'center', ls: 0.08, maxW: w * 0.84 }); T(x, 'つぎの当たり前を、渋谷から。', w * 0.5, h * 0.66, w * 0.066, { f: F_GOTHIC, wt: 700, col: '#3a4558', al: 'center', maxW: w * 0.86 }); x.fillStyle = '#10151f'; x.fillRect(0, h * 0.86, w, h * 0.14); T(x, 'AI · CLOUD · GAMES', w * 0.5, h * 0.945, w * 0.058, { col: '#f6f8fb', al: 'center', ls: 0.16, maxW: w * 0.86 }); }
    else { markHaruka(x, w * 0.17, h * 0.5, h * 0.52); T(x, 'HARUKA', w * 0.31, h * 0.52, h * 0.3, { wt: 700, col: '#10151f', ls: 0.08, maxW: w * 0.62 }); T(x, 'つぎの当たり前を、渋谷から。', w * 0.315, h * 0.72, h * 0.105, { f: F_GOTHIC, wt: 700, col: '#3a4558', maxW: w * 0.62 }); }
  },
  // MIKAZUKI AI — black, a crescent of dots
  mikazuki(x, w, h) {
    bg(x, w, h, '#08080c'); const tall = h > w * 1.2;
    if (tall) { markMikazuki(x, w * 0.5, h * 0.3, w * 0.6); T(x, 'MIKAZUKI', w * 0.5, h * 0.62, w * 0.17, { wt: 700, al: 'center', ls: 0.14, maxW: w * 0.84 }); T(x, 'A I', w * 0.5, h * 0.7, w * 0.11, { wt: 500, col: '#9a7cff', al: 'center', ls: 0.5 }); T(x, 'ひらめきを、3秒で。', w * 0.5, h * 0.82, w * 0.075, { f: F_GOTHIC, wt: 700, col: '#d8d4ea', al: 'center', maxW: w * 0.84 }); }
    else { markMikazuki(x, w * 0.16, h * 0.5, h * 0.7); T(x, 'MIKAZUKI AI', w * 0.32, h * 0.54, h * 0.24, { wt: 700, ls: 0.12, maxW: w * 0.62 }); T(x, 'ひらめきを、3秒で。', w * 0.325, h * 0.76, h * 0.11, { f: F_GOTHIC, wt: 700, col: '#b9aef0', maxW: w * 0.62 }); }
  },
  // the hiring board of a company that has its office over the crossing: blue, white, one word in the lime
  recruit(x, w, h) {
    bg(x, w, h, '#1f4dff'); const tall = h > w * 1.2, u = Math.min(w, h);
    disc(x, w * 0.92, h * 0.1, u * 0.3, '#3f69ff'); disc(x, w * 0.04, h * 0.96, u * 0.36, '#173ad0');
    if (tall) { T(x, 'シブヤで、', w * 0.09, h * 0.36, w * 0.24, { f: F_FAT, wt: 400, maxW: w * 0.82 }); T(x, 'つくる。', w * 0.09, h * 0.52, w * 0.24, { f: F_FAT, wt: 400, col: '#d9ff58', maxW: w * 0.82 }); T(x, 'エンジニア・デザイナー', w * 0.09, h * 0.68, w * 0.075, { f: F_GOTHIC, wt: 900, maxW: w * 0.82 }); T(x, '積極採用中', w * 0.09, h * 0.745, w * 0.075, { f: F_GOTHIC, wt: 900, maxW: w * 0.82 }); markHaruka(x, w * 0.17, h * 0.9, w * 0.14, '#ffffff'); T(x, 'HARUKA', w * 0.29, h * 0.92, w * 0.085, { wt: 700, ls: 0.08 }); }
    else { T(x, 'シブヤで、つくる。', w * 0.06, h * 0.56, h * 0.3, { f: F_FAT, wt: 400, maxW: w * 0.88 }); T(x, 'エンジニア・デザイナー 積極採用中 — HARUKA', w * 0.065, h * 0.82, h * 0.1, { f: F_GOTHIC, wt: 900, col: '#d9ff58', maxW: w * 0.86 }); }
  },
  // the Friday market under the tracks
  market(x, w, h) {
    bg(x, w, h, '#12182c'); const tall = h > w * 1.2, u = Math.min(w, h), cols = ['#ffcf5a', '#ff6a5a', '#5ad1ff', '#9dff8a', '#ff8ad0'];
    for (let i = 0; i < (tall ? 5 : 7); i++) { const px = w * (0.12 + i * (tall ? 0.19 : 0.13)), py = h * (tall ? 0.16 : 0.24) + Math.sin(i * 1.7) * h * 0.03, r = u * (tall ? 0.075 : 0.085); x.strokeStyle = '#3a4466'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, 0); x.lineTo(px, py - r); x.stroke(); disc(x, px, py, r, cols[i % 5]); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(px - r, py - r * 0.12, r * 2, r * 0.24); }
    T(x, 'SHIBUYA', w * 0.5, h * (tall ? 0.5 : 0.6), u * (tall ? 0.19 : 0.26), { f: F_FAT, wt: 400, al: 'center', maxW: w * 0.86 }); T(x, 'NIGHT MARKET', w * 0.5, h * (tall ? 0.62 : 0.8), u * (tall ? 0.15 : 0.17), { f: F_FAT, wt: 400, col: '#ffcf5a', al: 'center', maxW: w * 0.86 });
    if (tall) { T(x, '毎週金曜 20:00 —', w * 0.5, h * 0.76, w * 0.085, { f: F_GOTHIC, wt: 900, al: 'center', maxW: w * 0.84 }); T(x, '高架下 ルナ通り', w * 0.5, h * 0.84, w * 0.075, { f: F_GOTHIC, wt: 700, col: '#aab4d8', al: 'center', maxW: w * 0.84 }); }
  },
  // the occupier's order on the great boards, set as its office sets everything: black, white, its crescent in pale gold —
  // and no more (the red ring of the eclipse is the drama's; this is the regime's own mark, as on its holograms)
  curfew(x, w, h) {
    const tall = h > w * 1.2, GOLD = '#e8c878', mark = (cx, cy, R) => { ring(x, cx, cy, R, Math.max(1.5, R * 0.05), GOLD); ring(x, cx, cy, R * 0.82, Math.max(1, R * 0.02), 'rgba(232,200,120,.5)'); disc(x, cx - R * 0.06, cy, R * 0.52, GOLD); disc(x, cx + R * 0.16, cy - R * 0.07, R * 0.44, '#060607'); };
    bg(x, w, h, '#060607');
    if (tall) { const sz = Math.min(w * 0.14, h * 0.072); mark(w * 0.5, h * 0.2, w * 0.17); vtext(x, '夜間外出禁止', w * 0.5, h * 0.42, sz, { f: F_GOTHIC, wt: 900, lead: 1.02 }); T(x, 'CURFEW 19:00 — 05:00', w * 0.5, h * 0.92, w * 0.06, { col: GOLD, wt: 700, al: 'center', ls: 0.1, maxW: w * 0.86 }); }
    else { mark(w * 0.19, h * 0.5, h * 0.24); T(x, '夜間外出禁止', w * 0.345, h * 0.55, h * 0.3, { f: F_GOTHIC, wt: 900, maxW: w * 0.58 }); T(x, 'CURFEW 19:00 — 05:00', w * 0.35, h * 0.76, h * 0.09, { col: GOLD, wt: 700, ls: 0.1, maxW: w * 0.33 }); T(x, '第七封鎖区　月面帝政', w * 0.925, h * 0.76, h * 0.075, { f: F_GOTHIC, wt: 700, col: '#8a8a92', al: 'right', maxW: w * 0.23 }); }
  },
  // the occupier's notice, as a notice: paper, a seal, the order (what the story needs on these walls)
  edict(x, w, h) {
    bg(x, w, h, '#d6cfbf'); const u = Math.min(w, h);
    x.strokeStyle = '#1a1612'; x.lineWidth = u * 0.012; x.strokeRect(u * 0.05, u * 0.05, w - u * 0.1, h - u * 0.1);
    T(x, '告', w * 0.5, h * 0.2, u * 0.2, { f: F_MINCHO, wt: 900, col: '#1a1612', al: 'center' }); T(x, '夜間外出禁止令', w * 0.5, h * 0.38, u * 0.14, { f: F_MINCHO, wt: 900, col: '#1a1612', al: 'center', maxW: w * 0.82 });
    ['日没より夜明けまで', '第七封鎖区の通行を禁ず', '機兵の指示に従うこと'].forEach((s, i) => T(x, s, w * 0.5, h * (0.5 + i * 0.075), u * 0.075, { f: F_MINCHO, wt: 700, col: '#3a332a', al: 'center', maxW: w * 0.8 }));
    T(x, '月面帝政　城代', w * 0.46, h * 0.84, u * 0.075, { f: F_MINCHO, wt: 700, col: '#1a1612', al: 'center', maxW: w * 0.6 });
    x.globalAlpha = 0.86; ring(x, w * 0.78, h * 0.82, u * 0.085, u * 0.014, '#c0241c'); disc(x, w * 0.77, h * 0.82, u * 0.05, '#c0241c'); disc(x, w * 0.795, h * 0.81, u * 0.044, '#efe9dc'); x.globalAlpha = 1;
  },
  // the plate on the plinth of the crossing's mascot (stage1.js): its name, in its own green
  plate(x, w, h) {
    bg(x, w, h, '#f4f5f1'); T(x, 'TSUKIMARU', w * 0.5, h * 0.6, h * 0.5, { wt: 700, col: '#1f7a43', al: 'center', ls: 0.16, maxW: w * 0.84 }); T(x, 'ツキマル', w * 0.5, h * 0.88, h * 0.2, { f: F_GOTHIC, wt: 900, col: '#5a6a5e', al: 'center', ls: 0.3, maxW: w * 0.6 });
  },
};
URBAN.yoi.photo = 'yoi'; URBAN.signal.photo = 'signal'; URBAN.yami.photo = 'yami'; URBAN.beauty.photo = 'beauty';

// ---- the moving programmes: seven short loops (the cell is 2:1). i picks one; t runs from 0 in each showing.
const ease = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
const LIVE = [
  { k: 'haruka', hue: 215, p(x, w, h, t) { bg(x, w, h, '#d5dbe4'); const e = ease(t / 0.9); markHaruka(x, w * 0.2, h * 0.5, h * 0.5 * (0.6 + 0.4 * e)); x.save(); x.beginPath(); x.rect(w * 0.34, 0, w * 0.62 * Math.min(1, Math.max(0, (t - 0.5) / 1.1)), h); x.clip(); T(x, 'HARUKA', w * 0.35, h * 0.52, h * 0.3, { col: '#10151f', ls: 0.08, maxW: w * 0.58 }); T(x, 'つぎの当たり前を、渋谷から。', w * 0.355, h * 0.72, h * 0.095, { f: F_GOTHIC, col: '#3a4558', maxW: w * 0.58 }); x.restore(); } },
  // NIGHT SIGNAL: the sun turns up behind her, the bars keep the beat
  { k: 'signal', hue: 265, p(x, w, h, t) { bg(x, w, h, '#3a14b0', '#150749'); const P = PHOTO.signal, e = ease(t / 1.2), n = 22;
    halftone(x, w * 0.77, h * (0.56 + 0.5 * (1 - e)), h * 0.5, 15, '#ffb02e', '#ff2e7e');
    if (P) pic(x, duotone(P, DUO0, DUO1), w * 0.77, h * (0.04 + 0.02 * Math.sin(t * 4.2)), h * 1.42);
    veil(x, w * 0.36, 0, w * 0.18, h, '#25095f', 1, 0, true); x.fillStyle = '#25095f'; x.fillRect(0, 0, w * 0.36 + 1, h);
    for (let i = 0; i < n; i++) { const v = 0.12 + 0.6 * Math.abs(Math.sin(t * (2.2 + (i % 5) * 0.5) + i * 1.3)) * (0.5 + 0.5 * Math.sin(i * 0.4 + t)); x.fillStyle = i % 4 === 0 ? '#ff2e7e' : ACID; x.fillRect(w * 0.087 + i * w * 0.42 / n, h * 0.93 - h * 0.2 * v, w * 0.42 / n * 0.6, h * 0.2 * v); }
    T(x, 'NIGHT', w * 0.085, h * 0.36, h * 0.3, { f: F_FAT, wt: 400, col: ACID, maxW: w * 0.43 }); T(x, 'SIGNAL', w * 0.085, h * 0.62, h * 0.3, { f: F_FAT, wt: 400, col: ACID, maxW: w * 0.43 }); } },
  // YOI: the name runs behind her
  { k: 'yoi', hue: 30, p(x, w, h, t) { bg(x, w, h, BONE); const P = PHOTO.yoi, s = h * 0.74, tw = s * 2.75, off = (t * w * 0.11) % tw; disc(x, w * 0.76, h * 0.52, h * 0.4, VERM);
    for (let i = -1; i < 4; i++) T(x, 'YOI', i * tw - off, h * 0.76, s, { f: F_FAT, wt: 400, col: INK });
    if (P) pic(x, P, w * 0.76, h * 0.05, h * 1.75);
    rrect(x, w * 0.085, h * 0.78, w * 0.4, h * 0.13, h * 0.02, INK); T(x, '宵を、着る。　2199 A/W', w * 0.285, h * 0.872, h * 0.085, { f: F_MINCHO, col: BONE, al: 'center', maxW: w * 0.36 }); } },
  { k: 'orbit', hue: 165, p(x, w, h, t) { bg(x, w, h, '#07132b', '#0d2346', true); x.save(); x.translate(w * 0.235, h * 0.5); x.rotate(t * 0.5); markOrbit(x, 0, 0, h * 0.58); x.restore(); T(x, 'ORBIT', w * 0.41, h * 0.55, h * 0.3, { wt: 600, col: '#eaf6ff', ls: 0.22, maxW: w * 0.5 }); T(x, 'さがす、の、その先へ。', w * 0.415, h * 0.76, h * 0.1, { f: F_GOTHIC, col: '#9fc6e8', maxW: w * 0.5 }); } },
  // 『ヨイヤミ』: the ring comes up, she is there, the title is cut in
  { k: 'yami', hue: 5, p(x, w, h, t) { bg(x, w, h, '#050506'); const P = PHOTO.yami, e = ease(t / 1.4);
    eclipse(x, w * 0.77, h * 0.5, h * 0.32, 0.25 + 0.75 * e * (0.94 + 0.06 * Math.sin(t * 3.1)));
    if (P) { x.globalAlpha = ease((t - 0.5) / 0.9); pic(x, P, w * 0.77, h * 0.02, h * 1.7); x.globalAlpha = 1; }
    veil(x, w * 0.34, 0, w * 0.2, h, '#050506', 1, 0, true); x.fillStyle = '#050506'; x.fillRect(0, 0, w * 0.34 + 1, h);
    rrect(x, w * 0.075, h * 0.16, h * 0.62, h * 0.11, h * 0.02, RED); T(x, 'LOOP ORIGINAL', w * 0.075 + h * 0.31, h * 0.24, h * 0.07, { col: '#fff', wt: 700, al: 'center', ls: 0.12, maxW: h * 0.56 });
    x.save(); x.beginPath(); x.rect(0, 0, w * 0.6 * ease((t - 1.0) / 0.7), h); x.clip(); T(x, 'ヨイヤミ', w * 0.07, h * 0.66, h * 0.36, { f: F_FAT, wt: 400, col: '#f6f6f8', maxW: w * 0.47 }); x.restore();
    if (t > 2.0) T(x, '今夜21時、独占配信。', w * 0.077, h * 0.84, h * 0.1, { f: F_GOTHIC, wt: 900, col: '#f6f6f8', maxW: w * 0.45 }); } },
  { k: 'mikazuki', hue: 265, p(x, w, h, t) { bg(x, w, h, '#08080c'); x.globalAlpha = 0.6 + 0.4 * Math.sin(t * 1.6); markMikazuki(x, w * 0.22, h * 0.5, h * 0.62); x.globalAlpha = 1; const s = 'ひらめきを、3秒で。', n = Math.min(s.length, Math.floor(t * 5)); T(x, 'MIKAZUKI AI', w * 0.38, h * 0.5, h * 0.22, { wt: 700, ls: 0.12, maxW: w * 0.54 }); T(x, s.slice(0, n) + (Math.floor(t * 2) % 2 && n < s.length ? '｜' : ''), w * 0.385, h * 0.74, h * 0.11, { f: F_GOTHIC, col: '#b9aef0', maxW: w * 0.54 }); } },
  // STRIDE: the shoe comes through, the lines of its speed behind it
  { k: 'stride', hue: 18, p(x, w, h, t) { const OR = '#ff5a1f'; bg(x, w, h, OR); const e = ease(t / 0.8), sx = w * (1.5 - 0.74 * e) + Math.sin(t * 1.7) * w * 0.012;
    x.fillStyle = INK; for (let i = 0; i < 7; i++) { const y = h * (0.2 + i * 0.1), l = w * (0.16 + 0.3 * ((i * 37) % 10) / 10), q = ((t * (0.9 + (i % 3) * 0.35) + i * 0.37) % 1) * (w + l) - l; x.globalAlpha = 0.16; x.fillRect(w - q - l, y, l, h * 0.02); } x.globalAlpha = 1;
    shoe(x, sx, h * 0.52 + Math.sin(t * 5) * h * 0.012, w * 0.46, -0.2, { mark: OR });
    T(x, 'STRIDE', w * 0.072, h * 0.46, h * 0.36, { f: F_FAT, wt: 400, col: INK, maxW: w * 0.42 }); T(x, '夜を、走れ。', w * 0.077, h * 0.7, h * 0.17, { f: F_GOTHIC, wt: 900, col: INK, maxW: w * 0.4 }); T(x, 'STRIDE 01 — OUT NOW', w * 0.079, h * 0.84, h * 0.07, { col: INK, wt: 700, ls: 0.12, maxW: w * 0.4 }); } },
];
export const URBAN_LIVE = LIVE.length;
export const URBAN_LIVE_NAMES = LIVE.map((l) => l.k);      // whose advertisement each loop is, by the name URBAN has for the same house (stage1.js keeps the walls apart by these)
export const urbanLiveHue = (i) => LIVE[((i % LIVE.length) + LIVE.length) % LIVE.length].hue;
export function paintUrbanLive(x, ox, oy, w, h, i, q = {}) {
  const L = LIVE[((i % LIVE.length) + LIVE.length) % LIVE.length];
  x.save(); x.beginPath(); x.rect(ox, oy, w, h); x.clip(); x.translate(ox, oy); L.p(x, w, h, q.t || 0); x.restore();
}
