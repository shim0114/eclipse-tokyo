// Painted material for 浅草・提灯街: shopfront cells of the old shopping street (4.6 m bays, shutters down for the curfew or
// stalls still lit), the great lantern's paper, the gate's name board, and the district's signboards. All names are invented.
import { SP, crest, F_MINCHO, brushFont, registerShops, registerVocab, pal } from './kit_signs.js';

const CW = 460, CH = 306;
const rr = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// timber front: lintel in the shadow of the pent roof, posts, stone sill
function timber(d, wall = '#1e140e') {
  d.rect(0, 0, CW, CH, wall, 0); d.rect(0, 0, CW, 30, '#2c1c12', 0);
  d.rect(22, 0, 14, CH, '#33221a', 0); d.rect(CW - 36, 0, 14, CH, '#33221a', 0);
  d.rect(0, CH - 10, CW, 10, '#4a463e', 0);
}
const finish = (d) => { d.shade(0, 0, CW, 70, 0.6, 0); d.shade(0, CH - 40, CW, 40, 0, 0.4); };
const slats = (d, x, y, w, h) => { for (let yy = y; yy < y + h; yy += 7) { d.alpha(0.1); d.rect(x, yy, w, 2.2, '#fff', 0); d.alpha(0.24); d.rect(x, yy + 4.6, w, 2.4, '#000', 0); } d.alpha(1); };

const CELLS = {
  // shutter down, a mural painted across it
  mural: (seed, kind, col = '#7f8a94', ch = '祭') => (d) => {
    timber(d); const X = 40, Y = 36, W = CW - 80, H = CH - 48;
    SP.shutter(d, X, Y, W, H, col, null, seed);
    d.save().clip(X, Y, W, H - 14).alpha(0.86);
    if (kind === 'sun') { d.rect(X, Y, W, H, '#e8dcc0', 0); d.circle(CW / 2, 150, 78, '#b3261c', 0); for (let i = 0; i < 4; i++) { d.rect(X, 60 + i * 62, 120 + (i % 2) * 60, 12, '#c9a35a', 0); d.rect(X + W - 150 - (i % 2) * 50, 86 + i * 62, 150 + (i % 2) * 50, 12, '#c9a35a', 0); } }
    else if (kind === 'wave') { d.rect(X, Y, W, H, '#dcd6c4', 0); for (let r = 0; r < 9; r++) for (let c = -1; c < 9; c++) { const cx = X + c * 52 + (r % 2) * 26, cy = Y + H - r * 28; for (const q of [24, 17, 10]) d.ring(cx, cy, q, 3.4, '#24426e', 0); } }
    else if (kind === 'kanji') { d.rect(X, Y, W, H, '#e2d8c2', 0); d.text(ch, CW / 2, 172, { size: 210, col: '#161210', font: brushFont(ch), weight: 400 }); d.rect(X + W - 70, Y + H - 86, 42, 42, '#a8201c', 0); d.text('月', X + W - 49, Y + H - 64, { size: 30, col: '#f0e0d0', font: F_MINCHO, weight: 900 }); }
    else { d.rect(X, Y, W, H, '#26262c', 0); d.save().translate(CW / 2, 170).rotate(-0.2); d.rect(-260, -34, 520, 68, '#8a0c12', 0); d.text('封鎖　月面帝政　封鎖', 0, 2, { size: 44, col: '#f0dcae', font: F_MINCHO, weight: 900 }); d.restore(); crest(d, CW / 2, 96, 40, '#c9a35a', 0); }
    d.alpha(1).restore(); slats(d, X, Y, W, H - 14); finish(d);
  },
  // plain shutter with the shop's name brushed on it and a notice pasted up
  shutter: (seed, name, col = '#8c8a84') => (d) => {
    timber(d); SP.shutter(d, 40, 36, CW - 80, CH - 48, col, null, seed);
    d.alpha(0.85); d.text(name, CW / 2, 150, { size: 86, col: '#1c1a18', font: brushFont(name), weight: 400, maxW: CW - 130 }); d.alpha(1); slats(d, 40, 36, CW - 80, CH - 62);
    d.rect(300, 196, 66, 88, '#e9e4d6', 0); d.rect(300, 196, 66, 18, '#8a0c12', 0); for (let i = 0; i < 5; i++) d.rect(306, 222 + i * 11, 54, 3, '#55504a', 0); finish(d);
  },
  // a stall still lit: shelves behind, goods on a red cloth, paper lanterns under the lintel
  stall: (seed, kind) => (d) => {
    timber(d); const R = rr(seed), X = 40, W = CW - 80;
    d.grad(X, 34, W, CH - 44, [[0, '#ffe2b0', 0.85], [0.6, '#d8a868', 0.7], [1, '#8a5c2c', 0.5]]);
    SP.shelves(d, X + 6, 52, W - 12, 112, 3, seed, { min: 10, var: 14, lum: 48, board: '#6a4a30' });
    d.rect(X, 204, W, 92, '#7c1a16', 0.22); d.rect(X, 198, W, 8, '#d8c8a0', 0.5);
    if (kind === 'fans') for (let i = 0; i < 6; i++) { const cx = X + 36 + i * 62, hue = Math.floor(R() * 360); d.both((q) => { q.beginPath(); q.moveTo(cx, 196); q.arc(cx, 196, 28, Math.PI, 0); q.closePath(); }); d.c.fillStyle = `hsl(${hue},45%,62%)`; d.c.fill(); d.e.fillStyle = 'rgb(170,170,170)'; d.e.fill(); d.rect(cx - 1.5, 168, 3, 28, '#3a2a1c', 0.4); }
    else if (kind === 'masks') for (let i = 0; i < 7; i++) { const cx = X + 30 + i * 54; d.circle(cx, 176, 19, i % 3 === 0 ? '#b3261c' : '#efe8da', 0.7); d.circle(cx - 7, 172, 3, '#161210', 0.5); d.circle(cx + 7, 172, 3, '#161210', 0.5); d.rect(cx - 6, 184, 12, 3, i % 3 === 0 ? '#161210' : '#b3261c', 0.5); }
    else for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const cx = X + 24 + i * 42, cy = 228 + r * 34; d.rect(cx - 17, cy - 13, 34, 26, '#e8dcc0', 0.55); for (let k = 0; k < 3; k++) d.circle(cx - 9 + k * 9, cy, 4, ['#c8823c', '#e0c890', '#9a5a2a'][(i + k + r) % 3], 0.55); }
    for (let i = 0; i < 6; i++) SP.lantern(d, X + 34 + i * 62, 50, 12, '', i % 2 ? '#d8121b' : '#f2e6cc');
    d.shade(X, 34, W, 50, 0.35, 0); finish(d);
  },
  // lattice front glowing through paper, a noren over the sliding door
  lattice: (seed, text, cloth = '#1c2a5c') => (d) => {
    timber(d, '#241812');
    d.grad(40, 34, 232, CH - 46, [[0, '#ffd9a0', 0.62], [1, '#b88448', 0.4]]); for (let x = 40; x < 272; x += 9) d.rect(x, 34, 4.6, CH - 46, '#1a100a', 0); d.rect(40, 150, 232, 6, '#1a100a', 0); d.rect(40, 34, 232, 6, '#1a100a', 0);
    d.grad(288, 62, 132, CH - 72, [[0, '#ffe4b8', 0.75], [1, '#b08040', 0.48]]); for (let k = 1; k < 4; k++) d.rect(288, 62 + k * 58, 132, 2.5, '#3a2616', 0.3); d.rect(352, 62, 3, CH - 72, '#2a1a10', 0); d.rect(320, 62, 2, CH - 72, '#3a2616', 0.3); d.rect(386, 62, 2, CH - 72, '#3a2616', 0.3);
    SP.noren(d, 284, 56, 140, 64, cloth, text); finish(d);
  },
  // eatery: lantern, menu case, half-open door
  eatery: (seed, text, lan) => (d) => {
    timber(d, '#2a1c12');
    for (let i = 0; i < 16; i++) d.rect(40 + i * 9, 40, 4.6, CH - 52, '#1a100a', 0);
    d.grad(190, 50, 150, CH - 60, [[0, '#ffdca0', 0.88], [1, '#9a6628', 0.5]]); SP.noren(d, 186, 46, 158, 70, '#5c1c1c', text);
    SP.glass(d, 356, 96, 66, 150, { warm: true, panes: 1, inside: (dd, x, y, w, h) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) dd.circle(x + 18 + i * 30, y + 28 + j * 44, 11, ['#b85c28', '#d0a458', '#93361e'][(i + j) % 3], 0.7); } });
    SP.lantern(d, 168, 120, 22, lan); finish(d);
  },
};
export const asakusaStalls = () => [
  CELLS.mural(1, 'sun'), CELLS.stall(2, 'fans'), CELLS.shutter(3, '月兎堂'), CELLS.lattice(4, '甘味'),
  CELLS.mural(5, 'wave'), CELLS.shutter(6, '煎餅 玉兎', '#7a8088'), CELLS.eatery(7, '天ぷら', '天'), CELLS.mural(8, 'seal'),
  CELLS.stall(9, 'sweets'), CELLS.mural(10, 'kanji', '#7f8a94', '祭'), CELLS.shutter(11, '扇子 かぐや', '#96928a'), CELLS.lattice(12, 'そば', '#243a2a'),
  CELLS.mural(13, 'seal'), CELLS.stall(14, 'masks'), CELLS.mural(15, 'kanji', '#7f8a94', '寿'), CELLS.shutter(16, '手ぬぐい 朧'),
  CELLS.eatery(17, '酒処', '酒'), CELLS.mural(18, 'wave'), CELLS.shutter(19, '提灯 月光堂', '#7a8088'), CELLS.stall(20, 'sweets'),
  CELLS.mural(21, 'sun'), CELLS.lattice(22, '茶', '#3a2a50'), CELLS.shutter(23, '刀剣 朧月', '#8c8a84'), CELLS.mural(24, 'kanji', '#7f8a94', '月'),
];
registerShops('asakusa', { cw: CW, ch: CH, painters: asakusaStalls() });

const K = (text, o = {}) => Object.assign({ text, kanban: true }, o);
registerVocab('asakusa', {
  v: [K('人形焼', { gold: true, seal: '月' }), K('そば処 朧'), K('天ぷら 満月', { pale: true }), K('甘味処 うさぎ', { gold: true }), K('提灯 月光堂'), K('酒処 月兎', { gold: true }),
    { text: '旅館 月見荘', pal: pal(10), mincho: true }, { text: '寄席 月亭', pal: pal(5), mincho: true }],
  dir: [],
  h: [K('人形焼 月兎堂', { gold: true, seal: '月' }), K('雷おこし', { pale: true }), K('扇子 かぐや', { gold: true }), K('天ぷら 満月', { seal: '天' }), K('そば処 朧', { pale: true }), K('甘味 うさぎ', { gold: true }),
    K('提灯 月光堂', { seal: '灯' }), K('手ぬぐい 朧', { pale: true }), K('煎餅 玉兎', { gold: true }), K('だんご', { pale: true, seal: '団' }), K('着物 月読', { gold: true }), K('刀剣 朧月', { seal: '刀' })],
  bill: ['empire', 'curfew', 'beer'],
});

// extra cells for the district sign atlas: the great lantern's paper, the gate board, a row of offering lanterns
export const asakusaExtras = { pre: (A, x) => {
  x.giant = A.add(1024, 440, (d, w, h) => {
    d.grad(0, 0, w, h, [[0, '#7a100e', 0.3], [0.2, '#c21e18', 0.55], [0.5, '#d8281e', 0.66], [0.8, '#b81a16', 0.5], [1, '#6a0c0c', 0.28]]);
    for (let y = h * 0.1; y < h * 0.9; y += 13) d.shade(0, y, w, 2.2, 0.3, 0.3);
    for (let i = 0; i < 16; i++) d.shade(i * w / 16, h * 0.1, 2, h * 0.8, 0.12, 0.12);
    d.text('月', w * 0.25, h * 0.52, { size: h * 0.62, col: '#100c0c', em: 0.14, font: brushFont('月'), weight: 400, stroke: ['#100c0c', 6], strokeEm: 0.14 });
    crest(d, w * 0.75, h * 0.5, h * 0.26, '#100c0c', 0.14);
    for (const yy of [0, h * 0.91]) { d.rect(0, yy, w, h * 0.09, '#0e0c0c', 0); d.rect(0, yy + (yy ? 0 : h * 0.09 - 5), w, 5, '#c9a35a', 0.12); for (let i = 0; i < 24; i++) d.circle((i + 0.5) * w / 24, yy + h * 0.045, h * 0.018, '#c9a35a', 0.12); }
  });
}, post: (A, x) => {
  x.plaque = A.add(480, 150, (d, w, h) => { d.rect(0, 0, w, h, '#0e0c0c', 0.1); d.frame(0, 0, w, h, 10, '#c9a35a', 0.3); d.frame(14, 14, w - 28, h - 28, 2, '#c9a35a', 0.3); d.text('月読門', w / 2, h * 0.54, { size: h * 0.62, col: '#e2c27a', em: 0.4, font: brushFont('月読門'), weight: 400, maxW: w - 70 }); });
  x.offer = A.add(508, 150, (d, w, h) => { d.rect(0, 0, w, h, '#1a120c', 0); const names = ['奉納', '月兎堂', '満月講', '朧会', '玉兎', '月読', '奉納', '星詠']; for (let i = 0; i < 8; i++) { const cx = (i + 0.5) * w / 8; d.grad(cx - 26, 6, 52, h - 12, [[0, '#f6e6c4', 0.7], [0.5, '#fff0d0', 0.95], [1, '#e0c898', 0.65]]); d.rect(cx - 26, 6, 52, 9, '#141414', 0); d.rect(cx - 26, h - 15, 52, 9, '#141414', 0); d.vtext(names[i], cx, 20, h - 20, { size: 34, col: i % 4 === 0 ? '#a8201c' : '#141414', em: 0.4, font: brushFont(names[i]), weight: 400 }); } });
} };
