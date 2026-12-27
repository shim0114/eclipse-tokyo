// Illustrated advertising for the wards: original 2D "moe" key visuals painted on a canvas.
// Every picture is drawn here from shapes (no photographs, no existing characters, invented titles and shops).
//
// API (stable):
//   MOE_ADS                      the catalogue: [{ id, title, sub, kind, ... }]
//   paintMoeAd(ctx, x, y, w, h, i, opt)   paints ad i (wraps round) into the rectangle, at any aspect ratio
//                                (tall building banner, portrait poster, wide board, square). opt.t = seconds for the
//                                animated version (video walls): blink, sparkle drift, slow push-in. opt.dim = 0..1 night dimming.
//   moeAdCanvas(i, w, h, opt)    a cached canvas of one ad at that size
//   moeAdAspect(i)               the aspect (w / h) the ad was composed for; it still fills any rectangle
//   moeAdIndex(id)               index of an ad by id: shops and shows 'idol', 'maid', 'game', 'anime', 'card', 'figure', 'vt', 'karaoke', 'pc', 'manga', 'event',
//                                'denpa' (the yellow-sign building's own mascot), 'arcade', 'cos', 'drink', 'novel', 'ramen', 'vr'; the occupier's: 'hibana' (the ward keeper),
//                                'wanted' (notice for the heroine), 'edict' (the masked castle lord's curfew). MOE_SHOP_ADS lists the indices of the first group.
//   paintMoeGirl(ctx, cx, cy, s, i, opt)  only the character of ad i: head centre at (cx, cy), s = pixels per half head width

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
// colours are [h, s, l]; col(c, dl, a) shifts lightness
const col = (c, dl = 0, a = 1, ds = 0, dh = 0) => `hsla(${(((c[0] + dh) % 360) + 360) % 360},${clamp(c[1] + ds, 0, 100)}%,${clamp(c[2] + dl, 0, 100)}%,${a})`;
const INK = [330, 30, 16];
const F_POP = '"Mochiy Pop One","Zen Kaku Gothic New","Hiragino Maru Gothic ProN","Hiragino Kaku Gothic ProN","Noto Sans CJK JP","Yu Gothic",sans-serif';
const F_FAT = '"Dela Gothic One","Zen Kaku Gothic New","Hiragino Kaku Gothic ProN","Noto Sans CJK JP","Yu Gothic",sans-serif';
const F_LAT = '"Chakra Petch","Zen Kaku Gothic New",sans-serif';

// ------------------------------------------------------------------ the catalogue
// girl: hair { st: long|twin|pony|bob|buns|side, c: colour, tip: tip colour, bang: clump|hime|part|swept }, eye { c, shape: round|tsuri|tare },
//       fit: outfit (sailor|maid|idol|hoodie|kimono|tech|mage), c1/c2 outfit colours, acc: [catear, ribbon, headdress, headset, horn, crown, beret, clip, bow],
//       expr: smile|open|wink|cat|grin, tilt, hand: mic|peace|none
export const MOE_ADS = [
  { id: 'idol', kind: 'idol', title: 'ルナ☆ステージ', sub: '2nd LIVE「つきあかり」', lat: 'LUNA STAGE', badge: 'チケット発売中', bg: 'burst', pal: [322, 88, 66], pal2: [48, 96, 62],
    girl: { hair: { st: 'twin', c: [338, 78, 70], tip: [18, 90, 76], bang: 'clump' }, eye: { c: [200, 80, 56], shape: 'round' }, fit: 'idol', c1: [330, 80, 62], c2: [0, 0, 100], acc: ['ribbon', 'star'], expr: 'open', tilt: -0.07, hand: 'mic' } },
  { id: 'maid', kind: 'maid', title: 'めいど喫茶 つきうさぎ', sub: 'おかえりなさいませ♡', lat: 'TSUKI USAGI CAFE', badge: '4F', bg: 'check', pal: [350, 70, 74], pal2: [28, 60, 90],
    girl: { hair: { st: 'long', c: [24, 42, 34], tip: [20, 50, 46], bang: 'hime' }, eye: { c: [28, 78, 48], shape: 'tare' }, fit: 'maid', c1: [240, 22, 20], c2: [0, 0, 100], acc: ['headdress', 'bunny'], expr: 'smile', tilt: 0.08, hand: 'heart' } },
  { id: 'game', kind: 'game', title: '星屑クロニクル', sub: '事前登録 受付中', lat: 'STARDUST CHRONICLE', badge: '基本無料', bg: 'night', pal: [222, 70, 44], pal2: [190, 90, 62],
    girl: { hair: { st: 'long', c: [210, 30, 88], tip: [200, 70, 74], bang: 'part' }, eye: { c: [268, 72, 62], shape: 'tsuri' }, fit: 'mage', c1: [232, 52, 30], c2: [44, 86, 62], acc: ['crown'], expr: 'smile', tilt: -0.05, hand: 'none' } },
  { id: 'anime', kind: 'anime', title: 'ねこみみ電波塔', sub: '毎週土曜 深夜2時', lat: 'NEKOMIMI TOWER', badge: '新番組', bg: 'dots', pal: [44, 96, 62], pal2: [190, 84, 56],
    girl: { hair: { st: 'bob', c: [270, 42, 58], tip: [300, 60, 72], bang: 'clump' }, eye: { c: [50, 92, 52], shape: 'tsuri' }, fit: 'hoodie', c1: [48, 92, 58], c2: [0, 0, 16], acc: ['catear'], expr: 'cat', tilt: 0.1, hand: 'peace' } },
  { id: 'card', kind: 'shop', title: 'カードの星屑堂', sub: '新弾入荷！ 買取強化中', lat: 'HOSHIKUZU CARDS', badge: '3F', bg: 'stripe', pal: [268, 64, 54], pal2: [48, 94, 60],
    girl: { hair: { st: 'side', c: [150, 46, 44], tip: [90, 60, 62], bang: 'swept' }, eye: { c: [16, 84, 56], shape: 'round' }, fit: 'sailor', c1: [222, 56, 30], c2: [0, 0, 100], acc: ['clip'], expr: 'grin', tilt: -0.1, hand: 'none' } },
  { id: 'figure', kind: 'shop', title: '玉兎模型', sub: 'フィギュア・プラモ・工具', lat: 'GYOKUTO MODELS', badge: '5F', bg: 'burst', pal: [162, 62, 46], pal2: [52, 92, 64],
    girl: { hair: { st: 'pony', c: [18, 78, 56], tip: [40, 90, 66], bang: 'clump' }, eye: { c: [150, 60, 42], shape: 'round' }, fit: 'hoodie', c1: [160, 48, 34], c2: [0, 0, 96], acc: ['goggles'], expr: 'open', tilt: 0.06, hand: 'peace' } },
  { id: 'vt', kind: 'vtuber', title: '月詠みらい', sub: '歌枠 今夜21時から！', lat: 'MIRAI TSUKUYOMI', badge: 'LIVE', bg: 'night', pal: [188, 80, 46], pal2: [320, 84, 66],
    girl: { hair: { st: 'buns', c: [196, 72, 62], tip: [280, 70, 74], bang: 'hime' }, eye: { c: [322, 80, 60], shape: 'round' }, fit: 'tech', c1: [230, 30, 18], c2: [186, 90, 60], acc: ['headset'], expr: 'wink', tilt: -0.09, hand: 'none' } },
  // (Alpha) the cat-eared girl in yellow no longer keeps the ward — the knight Tsubaki does — but the town kept her on its boards: its ambassador now
  { id: 'hibana', kind: 'guard', title: '電脳街アンバサダー ヒバナ', sub: 'ようこそ、電脳街へ！', lat: 'DENNO-GAI AMBASSADOR HIBANA', badge: '公式', bg: 'burst', pal: [48, 96, 56], pal2: [188, 86, 52],
    girl: { hair: { st: 'twin', c: [46, 92, 64], tip: [186, 84, 62], bang: 'swept' }, eye: { c: [176, 70, 46], shape: 'tsuri' }, fit: 'tech', c1: [230, 24, 14], c2: [48, 96, 56], acc: ['catset'], expr: 'wink', tilt: 0.08, hand: 'peace' } },
  { id: 'tsubaki', kind: 'guard', title: '電脳街の守護者 ツバキ', sub: '紅晶の騎士、ここに。', lat: 'KNIGHT OF THE CRIMSON CRYSTAL', badge: '統制区域', bg: 'burst', pal: [350, 78, 44], pal2: [344, 96, 70],
    girl: { hair: { st: 'long', c: [356, 64, 44], tip: [6, 78, 60], bang: 'swept' }, eye: { c: [350, 60, 48], shape: 'tsuri' }, fit: 'tech', c1: [330, 50, 16], c2: [344, 96, 70], acc: ['crown'], expr: 'smile', tilt: 0.05, hand: 'none' } },
  { id: 'karaoke', kind: 'shop', title: 'カラオケ うたうさぎ', sub: '学割・深夜フリータイム', lat: 'UTA USAGI KARAOKE', badge: '24H', bg: 'dots', pal: [12, 86, 60], pal2: [52, 96, 62],
    girl: { hair: { st: 'side', c: [332, 60, 48], tip: [350, 80, 66], bang: 'clump' }, eye: { c: [270, 60, 54], shape: 'tare' }, fit: 'idol', c1: [14, 84, 58], c2: [0, 0, 100], acc: ['bow'], expr: 'open', tilt: 0.09, hand: 'mic' } },
  { id: 'pc', kind: 'shop', title: 'パーツの月光電子', sub: '自作PC・ジャンク・電子部品', lat: 'GEKKO DENSHI', badge: 'B1〜6F', bg: 'stripe', pal: [204, 86, 48], pal2: [0, 0, 98],
    girl: { hair: { st: 'bob', c: [206, 36, 30], tip: [196, 70, 52], bang: 'part' }, eye: { c: [204, 84, 56], shape: 'tsuri' }, fit: 'tech', c1: [0, 0, 94], c2: [204, 86, 50], acc: ['headset'], expr: 'smile', tilt: -0.04, hand: 'none' } },
  { id: 'manga', kind: 'shop', title: 'まんが喫茶 よふかし', sub: '個室・シャワー・ドリンクバー', lat: 'YOFUKASHI COMIC CAFE', badge: '7F', bg: 'check', pal: [276, 44, 60], pal2: [44, 90, 70],
    girl: { hair: { st: 'long', c: [280, 30, 30], tip: [300, 46, 46], bang: 'swept' }, eye: { c: [44, 88, 52], shape: 'tare' }, fit: 'hoodie', c1: [276, 36, 60], c2: [0, 0, 98], acc: ['beret'], expr: 'cat', tilt: 0.11, hand: 'none' } },
  { id: 'event', kind: 'event', title: '同人即売会 つきのみやこ', sub: '第12回 電脳街ホール', lat: 'TSUKI NO MIYAKO 12', badge: '入場無料', bg: 'burst', pal: [10, 84, 62], pal2: [200, 84, 58],
    girl: { hair: { st: 'pony', c: [0, 0, 16], tip: [348, 80, 56], bang: 'hime' }, eye: { c: [352, 80, 54], shape: 'round' }, fit: 'kimono', c1: [350, 74, 46], c2: [44, 80, 70], acc: ['kanzashi'], expr: 'smile', tilt: -0.08, hand: 'none' } },
  { id: 'denpa', kind: 'shop', title: '世界の電波会館', sub: '無線・真空管・電子工作', lat: 'DENPA KAIKAN', badge: '全館営業', bg: 'stripe', pal: [50, 98, 54], pal2: [0, 0, 8],
    girl: { hair: { st: 'pony', c: [28, 20, 20], tip: [50, 96, 58], bang: 'part' }, eye: { c: [44, 96, 50], shape: 'tsuri' }, fit: 'tech', c1: [0, 0, 12], c2: [50, 98, 56], acc: ['headset'], expr: 'grin', tilt: -0.06, hand: 'peace' } },
  { id: 'arcade', kind: 'shop', title: 'ゲームセンター ルナパーク', sub: '音ゲー・格ゲー・クレーン', lat: 'LUNA PARK ARCADE', badge: '1F〜6F', bg: 'dots', pal: [356, 86, 52], pal2: [200, 90, 60],
    girl: { hair: { st: 'twin', c: [200, 80, 60], tip: [320, 80, 70], bang: 'clump' }, eye: { c: [340, 84, 58], shape: 'round' }, fit: 'hoodie', c1: [356, 84, 52], c2: [0, 0, 98], acc: ['clip'], expr: 'open', tilt: 0.09, hand: 'peace' } },
  { id: 'cos', kind: 'shop', title: 'コスプレの店 うさぎや', sub: '衣装・ウィッグ・小物', lat: 'USAGIYA COSTUME', badge: '2F', bg: 'check', pal: [300, 60, 66], pal2: [180, 60, 80],
    girl: { hair: { st: 'buns', c: [320, 70, 74], tip: [200, 70, 76], bang: 'hime' }, eye: { c: [176, 70, 48], shape: 'tare' }, fit: 'sailor', c1: [300, 50, 46], c2: [0, 0, 100], acc: ['bunny'], expr: 'cat', tilt: -0.1, hand: 'none' } },
  { id: 'drink', kind: 'drink', title: 'ムーンチャージ', sub: '眠らない街の一本。', lat: 'MOON CHARGE ENERGY', badge: '新発売', bg: 'burst', pal: [276, 84, 50], pal2: [150, 96, 56],
    girl: { hair: { st: 'side', c: [150, 80, 56], tip: [276, 84, 62], bang: 'swept' }, eye: { c: [276, 84, 62], shape: 'tsuri' }, fit: 'tech', c1: [270, 30, 14], c2: [150, 96, 56], acc: ['goggles'], expr: 'grin', tilt: 0.07, hand: 'none' } },
  { id: 'novel', kind: 'anime', title: '月の姫は剣を抜く', sub: '最新7巻 好評発売中', lat: 'THE MOON PRINCESS DRAWS', badge: '累計百万部', bg: 'night', pal: [258, 60, 40], pal2: [316, 80, 66],
    girl: { hair: { st: 'long', c: [322, 52, 80], tip: [268, 70, 70], bang: 'part' }, eye: { c: [196, 84, 58], shape: 'round' }, fit: 'mage', c1: [262, 46, 32], c2: [44, 86, 64], acc: ['crown'], expr: 'smile', tilt: 0.06, hand: 'none' } },
  { id: 'ramen', kind: 'shop', title: 'らーめん 月見軒', sub: '深夜三時まで営業中', lat: 'TSUKIMI-KEN RAMEN', badge: '替玉無料', bg: 'stripe', pal: [18, 88, 52], pal2: [48, 96, 66],
    girl: { hair: { st: 'bob', c: [20, 30, 24], tip: [18, 60, 40], bang: 'clump' }, eye: { c: [18, 84, 50], shape: 'tare' }, fit: 'kimono', c1: [222, 50, 30], c2: [0, 0, 96], acc: ['bow'], expr: 'open', tilt: -0.08, hand: 'peace' } },
  { id: 'vr', kind: 'vtuber', title: 'VRカフェ ゆめうつつ', sub: '個室ブース 60分〜', lat: 'YUMEUTSUTSU VR', badge: '8F', bg: 'night', pal: [286, 66, 46], pal2: [176, 90, 60],
    girl: { hair: { st: 'bob', c: [176, 60, 70], tip: [286, 70, 74], bang: 'swept' }, eye: { c: [286, 80, 66], shape: 'round' }, fit: 'tech', c1: [250, 30, 20], c2: [176, 90, 60], acc: ['visor'], expr: 'smile', tilt: 0.05, hand: 'none' } },
  // the occupier's own posters: a notice for the fugitive princess, in the style of everything around it
  { id: 'wanted', kind: 'wanted', title: '指名手配 カグヤ', sub: '見かけたら統制局へ通報を', lat: 'WANTED BY THE LUNAR EMPIRE', badge: '反逆者', bg: 'alert', pal: [352, 78, 40], pal2: [44, 90, 62],
    girl: { hair: { st: 'long', c: [252, 34, 26], tip: [272, 90, 66], bang: 'hime' }, eye: { c: [264, 90, 64], shape: 'round' }, fit: 'tech', c1: [250, 20, 16], c2: [268, 80, 70], acc: ['bunny'], expr: 'smile', tilt: 0.04, hand: 'none' } },
  { id: 'edict', kind: 'edict', title: '城代布告 夜間外出禁止', sub: '違反者は機兵が拘束します', lat: 'BY ORDER OF THE CASTLE LORD', badge: '月面帝政', bg: 'alert', pal: [232, 50, 22], pal2: [352, 80, 56],
    girl: { hair: { st: 'long', c: [220, 14, 84], tip: [350, 60, 70], bang: 'hime' }, eye: { c: [352, 90, 56], shape: 'tsuri' }, fit: 'kimono', c1: [0, 0, 94], c2: [352, 78, 44], acc: ['mask'], expr: 'calm', tilt: 0, hand: 'none', noBlush: true } },
];
const ASPECTS = [0.5, 0.66, 1.78, 0.5, 1, 0.66, 1.78, 0.4, 1.5, 1.78, 0.66, 0.5, 0.36, 1.78, 0.5, 0.66, 0.5, 1.78, 0.66, 0.7, 0.7];
const adOf = (i) => MOE_ADS[((i % MOE_ADS.length) + MOE_ADS.length) % MOE_ADS.length];
export const MOE_SHOP_ADS = MOE_ADS.map((a, k) => (a.kind === 'guard' || a.kind === 'wanted' || a.kind === 'edict' ? -1 : k)).filter((k) => k >= 0);
export function moeAdIndex(id) { const k = MOE_ADS.findIndex((a) => a.id === id); return k < 0 ? 0 : k; }
export function moeAdAspect(i) { return ASPECTS[((i % MOE_ADS.length) + MOE_ADS.length) % MOE_ADS.length]; }

// the lettering fonts are optional: ask for them early with the text they will set, fall back to the system gothic
try {
  if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
    const all = MOE_ADS.map((a) => a.title + a.sub + a.badge).join('') + '☆♡♪！';
    document.fonts.load(`400 40px "Mochiy Pop One"`, all); document.fonts.load(`400 40px "Dela Gothic One"`, all);
  }
} catch (e) { /* optional */ }

// ------------------------------------------------------------------ drawing helpers
// a smooth closed/open path through points [x, y, corner?]; corners stay sharp
function spline(pts, closed = true, s = 1) {
  const p = new Path2D(), n = pts.length;
  const tan = (i) => {
    const c = pts[i]; if (c[2]) return [0, 0];
    if (!closed && (i === 0 || i === n - 1)) { const o = i === 0 ? pts[1] : pts[n - 2], d = i === 0 ? 1 : -1; return [(o[0] - c[0]) * d * 0.5 * s, (o[1] - c[1]) * d * 0.5 * s]; }
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    return [(b[0] - a[0]) * 0.5 * s, (b[1] - a[1]) * 0.5 * s];
  };
  p.moveTo(pts[0][0], pts[0][1]);
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n], ta = tan(i), tb = tan((i + 1) % n);
    p.bezierCurveTo(a[0] + ta[0] / 3, a[1] + ta[1] / 3, b[0] - tb[0] / 3, b[1] - tb[1] / 3, b[0], b[1]);
  }
  if (closed) p.closePath();
  return p;
}
const mirror = (pts) => pts.map((q) => [-q[0], q[1], q[2]]);
function ink(ctx, path, fill, line, lw) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
  if (line && lw > 0) { ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(path); }
}
// fill `fn` only inside `path`
function inside(ctx, path, fn) { ctx.save(); ctx.clip(path); fn(); ctx.restore(); }
function ellipsePath(x, y, rx, ry, rot = 0) { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, TAU); return p; }
function heart(ctx, x, y, r, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath();
  ctx.moveTo(0, r * 0.9); ctx.bezierCurveTo(-r * 1.5, -r * 0.2, -r * 0.7, -r * 1.2, 0, -r * 0.45); ctx.bezierCurveTo(r * 0.7, -r * 1.2, r * 1.5, -r * 0.2, 0, r * 0.9);
  ctx.closePath(); ctx.restore();
}
function star(ctx, x, y, r, n = 5, inner = 0.45, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let k = 0; k < n * 2; k++) { const a = rot + k * Math.PI / n, rr = k % 2 ? r * inner : r; ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath();
}
function sparkle(ctx, x, y, r) {   // four-point glint
  ctx.beginPath();
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr = k % 2 ? r * 0.22 : r; ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath();
}
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ------------------------------------------------------------------ the girl (unit: half the head width; head centre at the origin)
const SKIN = [22, 100, 91], SKIN_SH = [12, 78, 80];

function drawEye(ctx, side, G, closed) {
  // local frame: eye centre, x grows outward (mirrored for the left eye), y down
  const e = G.eye, shp = e.shape || 'round';
  const out = shp === 'tsuri' ? -0.19 : shp === 'tare' ? -0.03 : -0.11;      // height of the outer corner
  const inn = shp === 'tsuri' ? 0.02 : shp === 'tare' ? -0.08 : -0.03;
  const pk = shp === 'tare' ? -0.06 : shp === 'tsuri' ? 0.03 : -0.02;       // where the lid peaks
  const lashC = col(G.hair.c, -G.hair.c[2] + 12, 1, -30);
  ctx.save(); ctx.translate(side * 0.47, 0.22); ctx.scale(side * 1.16, 1.16);
  if (closed) {
    // a happy arch (wink / smile) or a blink
    const up = closed === 'arch';
    const p = spline(up ? [[-0.25, 0.06], [-0.02, -0.12], [0.26, 0.04]] : [[-0.25, -0.02], [0.0, 0.12], [0.27, -0.03]], false);
    ink(ctx, p, null, lashC, 0.06);
    ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(0.26, up ? 0.04 : -0.03); ctx.lineTo(0.35, up ? -0.02 : -0.1); ctx.stroke();
    ctx.restore(); return;
  }
  const upper = [[-0.27, inn], [-0.15, -0.2 + pk * 0.3], [pk, -0.3], [0.17, -0.24 + out * 0.4], [0.28, out]];
  const lower = [[0.27, 0.09], [0.14, 0.25], [-0.02, 0.3], [-0.17, 0.24], [-0.26, 0.1]];
  const white = spline([...upper, ...lower], true, 1);
  inside(ctx, white, () => {
    ctx.fillStyle = '#fff'; ctx.fillRect(-0.4, -0.4, 0.8, 0.8);
    const sg = ctx.createLinearGradient(0, -0.3, 0, 0.02); sg.addColorStop(0, 'rgba(120,110,160,.55)'); sg.addColorStop(1, 'rgba(120,110,160,0)');
    ctx.fillStyle = sg; ctx.fillRect(-0.4, -0.4, 0.8, 0.5);
    // iris
    const ix = -0.01, iy = 0.02, rx = 0.205, ry = 0.285;
    const g = ctx.createLinearGradient(0, iy - ry, 0, iy + ry);
    g.addColorStop(0, col(e.c, -30, 1, -8)); g.addColorStop(0.42, col(e.c, -8)); g.addColorStop(0.8, col(e.c, 14, 1, 6, 14)); g.addColorStop(1, col(e.c, 30, 1, 0, 26));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(ix, iy, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = col(e.c, -38, 0.9); ctx.lineWidth = 0.03; ctx.stroke();
    // spokes of lighter colour round the pupil, and a second colour glowing at the bottom
    ctx.strokeStyle = col(e.c, 22, 0.42, 0, 20); ctx.lineWidth = 0.012;
    for (let k = 0; k < 14; k++) { const an = (k / 14) * TAU + 0.2; ctx.beginPath(); ctx.moveTo(ix + Math.cos(an) * rx * 0.48, iy + Math.sin(an) * ry * 0.5); ctx.lineTo(ix + Math.cos(an) * rx * 0.9, iy + Math.sin(an) * ry * 0.9); ctx.stroke(); }
    const g2 = ctx.createRadialGradient(ix, iy + ry * 0.8, 0, ix, iy + ry * 0.8, ry * 0.75); g2.addColorStop(0, col(e.c, 30, 0.75, 10, 44)); g2.addColorStop(1, col(e.c, 30, 0, 10, 44));
    ctx.fillStyle = g2; ctx.fillRect(ix - rx, iy, rx * 2, ry);
    // pupil and the dark upper part
    ctx.fillStyle = col(e.c, -42, 0.92); ctx.beginPath(); ctx.ellipse(ix, iy - 0.02, 0.085, 0.125, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = col(e.c, -44, 0.42); ctx.beginPath(); ctx.ellipse(ix, iy - ry * 0.78, rx * 1.2, ry * 0.62, 0, 0, TAU); ctx.fill();
    // the bright crescent at the bottom
    ctx.fillStyle = col(e.c, 36, 0.7, 0, 30); ctx.beginPath(); ctx.ellipse(ix, iy + ry * 0.62, rx * 0.62, ry * 0.2, 0, 0, TAU); ctx.fill();
  });
  // lash: a thick crescent with a flick at the outer corner
  const lash = spline([[-0.29, inn + 0.02, 1], [-0.16, -0.21 + pk * 0.3], [pk, -0.315], [0.18, -0.25 + out * 0.4], [0.3, out], [0.39, out - 0.07, 1],
    [0.3, out - 0.105], [0.17, -0.335 + out * 0.4], [pk, -0.39], [-0.17, -0.27 + pk * 0.3]], true, 1);
  ink(ctx, lash, lashC, null, 0);
  ctx.strokeStyle = lashC; ctx.lineCap = 'round';
  ctx.lineWidth = 0.028; ctx.beginPath(); ctx.moveTo(0.27, out + 0.02); ctx.lineTo(0.36, out + 0.03); ctx.stroke();
  ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(0.27, 0.1); ctx.quadraticCurveTo(0.23, 0.2, 0.12, 0.265); ctx.stroke();   // lower lid, outer third
  ctx.lineWidth = 0.016; for (const [lx, ly] of [[0.2, 0.235], [0.255, 0.17]]) { ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 0.045, ly + 0.04); ctx.stroke(); }   // two lower lashes
  ctx.strokeStyle = col(SKIN_SH, -16, 0.7); ctx.lineWidth = 0.016;
  ctx.beginPath(); ctx.moveTo(-0.14, -0.4 + pk * 0.3); ctx.quadraticCurveTo(pk, -0.47, 0.2, -0.38 + out * 0.4); ctx.stroke();   // lid crease
  ctx.restore();
  // highlights are not mirrored: the light comes from the same side for both eyes
  ctx.save(); ctx.translate(side * 0.47, 0.22); ctx.scale(1.16, 1.16);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.ellipse(-0.075 - side * 0.01, -0.13, 0.062, 0.078, -0.3, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0.085 - side * 0.01, 0.13, 0.03, 0.036, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 0.85; sparkle(ctx, 0.11 - side * 0.01, -0.02, 0.035); ctx.fill();
  ctx.restore();
}

function drawMouth(ctx, G) {
  const x = 0, y = 0.76, ex = G.expr;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const line = col([350, 50, 34]);
  if (ex === 'open' || ex === 'wink') {
    const p = spline([[-0.15, y - 0.07, 1], [0, y - 0.085], [0.15, y - 0.07, 1], [0.1, y + 0.1], [0, y + 0.15], [-0.1, y + 0.1]], true);
    ink(ctx, p, col([350, 62, 44]), line, 0.022);
    inside(ctx, p, () => { ctx.fillStyle = col([352, 86, 72]); ctx.beginPath(); ctx.ellipse(0, y + 0.15, 0.1, 0.07, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(-0.2, y - 0.1, 0.4, 0.035); });
  } else if (ex === 'cat') {
    ctx.strokeStyle = line; ctx.lineWidth = 0.026; ctx.beginPath();
    ctx.moveTo(-0.13, y - 0.035); ctx.quadraticCurveTo(-0.07, y + 0.05, 0, y - 0.03); ctx.quadraticCurveTo(0.07, y + 0.05, 0.13, y - 0.035); ctx.stroke();
  } else if (ex === 'grin') {
    const p = spline([[-0.17, y - 0.06, 1], [0, y - 0.03], [0.17, y - 0.06, 1], [0.06, y + 0.09], [-0.06, y + 0.09]], true);
    ink(ctx, p, '#fff', line, 0.022);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = line; ctx.lineWidth = 0.014; ctx.beginPath(); ctx.moveTo(0.07, y - 0.045); ctx.lineTo(0.1, y + 0.02); ctx.lineTo(0.125, y - 0.05); ctx.fill(); ctx.stroke();
  } else if (ex === 'calm') {
    ctx.strokeStyle = line; ctx.lineWidth = 0.026; ctx.beginPath(); ctx.moveTo(-0.08, y); ctx.quadraticCurveTo(0, y + 0.015, 0.08, y - 0.005); ctx.stroke();
  } else {
    ctx.strokeStyle = line; ctx.lineWidth = 0.026; ctx.beginPath(); ctx.moveTo(-0.1, y - 0.03); ctx.quadraticCurveTo(0, y + 0.06, 0.1, y - 0.03); ctx.stroke();
  }
}

// one lock of hair: full for most of its length, rounding into a point; `bow` leans it sideways.
// tone = { dark, light }: the flank away from the light (which comes from the upper left) and a streak of light on the near one
function lock(ctx, x0, x1, y0, tx, ty, bow, fill, line, lw, tone) {
  const L = ty - y0, wd = x1 - x0, p = new Path2D();
  p.moveTo(x0, y0);
  p.bezierCurveTo(x0 + bow, y0 + L * 0.6, tx - wd * 0.17 + bow, ty - L * 0.24, tx, ty);
  p.bezierCurveTo(tx + wd * 0.17 + bow, ty - L * 0.24, x1 + bow, y0 + L * 0.6, x1, y0);
  p.closePath();
  ctx.fillStyle = fill; ctx.fill(p);
  if (tone) inside(ctx, p, () => {
    const xl = Math.min(x0, x1), xr = Math.max(x0, x1), w = xr - xl, xm = xl + w * 0.6;
    ctx.fillStyle = tone.dark; ctx.beginPath();
    ctx.moveTo(xm, y0); ctx.bezierCurveTo(xm + bow, y0 + L * 0.6, tx + bow * 0.6 + w * 0.04, ty - L * 0.2, tx, ty);
    ctx.lineTo(tx + w, ty); ctx.lineTo(xr + w, y0); ctx.closePath(); ctx.fill();
    const xs = xl + w * 0.27;
    ctx.strokeStyle = tone.light; ctx.lineWidth = Math.max(lw, w * 0.09); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(xs + bow * 0.25, y0 + L * 0.34); ctx.quadraticCurveTo(xs + bow * 0.7, y0 + L * 0.52, lerp(xs, tx, 0.42) + bow * 0.7, y0 + L * 0.7); ctx.stroke();
  });
  ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(p);
}
const hairTone = (h) => ({ dark: col(h.c, -13, 0.5, 6, -8), light: col(h.c, 24, 0.6, 4) });

function hairFill(ctx, G, y0, y1) {
  const h = G.hair, g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, col(h.c, 4)); g.addColorStop(0.55, col(h.c, -3)); g.addColorStop(1, col(h.tip || h.c, 0));
  return g;
}

function backHair(ctx, G, lw) {
  const h = G.hair, line = col(h.c, -h.c[2] * 0.62, 1, -10), st = h.st;
  const fill = hairFill(ctx, G, -1.4, 3.4), dark = col(h.c, -14, 1, 4), tone = hairTone(h);
  // the mass behind the head
  if (st === 'long') {
    const p = spline([[0, -1.5], [-1.0, -1.2], [-1.32, -0.2], [-1.42, 1.4], [-1.55, 2.9], [-1.25, 3.7, 1], [-0.9, 3.1], [-0.6, 3.75, 1], [0, 3.2], [0.6, 3.75, 1], [0.9, 3.1], [1.25, 3.7, 1], [1.55, 2.9], [1.42, 1.4], [1.32, -0.2], [1.0, -1.2]], true);
    ink(ctx, p, fill, line, lw);
    inside(ctx, p, () => { ctx.fillStyle = dark; ctx.globalAlpha = 0.55; ctx.fillRect(-0.95, 0.3, 1.9, 3.6);
      ctx.globalAlpha = 0.32; ctx.fillRect(0.95, -0.4, 0.8, 4.4);                                                   // the side away from the light
      ctx.globalAlpha = 1; ctx.fillStyle = tone.light; ctx.beginPath(); ctx.ellipse(-1.3, 1.5, 0.1, 1.5, 0.04, 0, TAU); ctx.fill();   // a long light down the near side
      ctx.strokeStyle = col(h.c, -22, 0.5); ctx.lineWidth = lw * 0.6;
      for (const x of [-1.2, -1.02, 1.02, 1.2, 1.36]) { ctx.beginPath(); ctx.moveTo(x, 0.4); ctx.quadraticCurveTo(x * 1.1, 2.0, x * 1.0, 3.5); ctx.stroke(); } });
    // strands that have come loose
    ctx.strokeStyle = line; ctx.lineWidth = lw * 0.55; ctx.lineCap = 'round';
    for (const [x0, y0, x1, y1, bx] of [[-1.42, 1.3, -1.72, 2.3, -0.2], [1.42, 1.6, 1.74, 2.7, 0.2], [-1.5, 2.6, -1.74, 3.3, -0.12]]) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + bx, (y0 + y1) / 2, x1, y1); ctx.stroke(); }
  } else {
    const low = st === 'bob' ? 1.05 : 0.7;
    const p = spline([[0, -1.5], [-1.0, -1.22], [-1.3, -0.3], [-1.3, low - 0.3], [-1.02, low + 0.1, st === 'bob' ? 0 : 1], [-0.6, low - 0.05], [0.6, low - 0.05], [1.02, low + 0.1, st === 'bob' ? 0 : 1], [1.3, low - 0.3], [1.3, -0.3], [1.0, -1.22]], true);
    ink(ctx, p, fill, line, lw);
    inside(ctx, p, () => { ctx.fillStyle = dark; ctx.globalAlpha = 0.5; ctx.fillRect(-0.95, 0.2, 1.9, 1.4); ctx.globalAlpha = 1; });
  }
  const tail = (sx, x0, y0, x1, y1, w) => {   // a tapered tail swinging outward
    const pts = [[x0 - 0.16, y0], [lerp(x0, x1, 0.35) - w, lerp(y0, y1, 0.35)], [lerp(x0, x1, 0.75) - w * 0.9, lerp(y0, y1, 0.78)], [x1, y1, 1], [lerp(x0, x1, 0.8) + w * 0.75, lerp(y0, y1, 0.7)], [lerp(x0, x1, 0.4) + w, lerp(y0, y1, 0.3)], [x0 + 0.2, y0]];
    const p = spline(pts.map((q) => [q[0] * sx, q[1], q[2]]), true);
    ink(ctx, p, fill, line, lw);
    inside(ctx, p, () => {
      // the far flank in shade, a ribbon of light down the middle, and the strands
      const mid = (u, k) => [(lerp(x0, x1, u) + k * w * (1 - u * 0.7)) * sx, lerp(y0, y1, u)];
      ctx.fillStyle = tone.dark; ctx.beginPath();
      const e = sx > 0 ? 0.28 : -0.28, far = sx > 0 ? 1.6 : -1.6;
      let q = mid(0, e); ctx.moveTo(q[0], q[1]); for (let u = 0.1; u <= 1.001; u += 0.1) { q = mid(u, e); ctx.lineTo(q[0], q[1]); }
      for (let u = 1; u >= -0.001; u -= 0.25) { q = mid(u, far); ctx.lineTo(q[0], q[1]); } ctx.closePath(); ctx.fill();
      ctx.strokeStyle = tone.light; ctx.lineWidth = w * 0.2; ctx.lineCap = 'round';
      const l = sx > 0 ? -0.42 : 0.42; ctx.beginPath(); q = mid(0.16, l); ctx.moveTo(q[0], q[1]); q = mid(0.36, l * 1.15); const r2 = mid(0.56, l); ctx.quadraticCurveTo(q[0], q[1], r2[0], r2[1]); ctx.stroke();
      ctx.strokeStyle = col(h.c, -20, 0.55); ctx.lineWidth = lw * 0.6;
      for (const k of [-0.35, 0.3]) { ctx.beginPath(); ctx.moveTo((x0 + k * 0.2) * sx, y0 + 0.1); ctx.quadraticCurveTo((lerp(x0, x1, 0.5) + k * w) * sx, lerp(y0, y1, 0.5), (x1 + k * 0.1) * sx, y1 - 0.25); ctx.stroke(); } });
    ctx.strokeStyle = line; ctx.lineWidth = lw * 0.55; ctx.lineCap = 'round';   // a stray strand off the tip
    ctx.beginPath(); ctx.moveTo(lerp(x0, x1, 0.62) * sx + sx * w * 0.5, lerp(y0, y1, 0.6)); ctx.quadraticCurveTo((x1 + w * 0.7) * sx, lerp(y0, y1, 0.82), (x1 + w * 0.45) * sx, y1 + 0.12); ctx.stroke();
  };
  if (st === 'twin') { tail(1, 1.12, -0.75, 2.0, 2.9, 0.42); tail(-1, 1.12, -0.75, 2.0, 2.9, 0.42); }
  if (st === 'pony') tail(1, 0.75, -1.2, 1.95, 2.3, 0.4);
  if (st === 'side') tail(-1, 1.1, -0.5, 1.75, 2.5, 0.36);
  if (st === 'buns') for (const sx of [-1, 1]) {
    const p = ellipsePath(sx * 0.92, -1.28, 0.42, 0.4);
    ink(ctx, p, col(h.c, 2), line, lw);
    ctx.strokeStyle = col(h.c, -20, 0.6); ctx.lineWidth = lw * 0.6; ctx.beginPath(); ctx.arc(sx * 0.92, -1.28, 0.24, 0.4, 3.6); ctx.stroke();
    ctx.fillStyle = col(h.c, 24, 0.7); ctx.beginPath(); ctx.ellipse(sx * 0.92 - 0.1, -1.44, 0.12, 0.06, -0.4, 0, TAU); ctx.fill();
    tail(sx, 1.05, -0.95, 1.5, 1.6, 0.2);
  }
}

function frontHair(ctx, G, lw) {
  const h = G.hair, line = col(h.c, -h.c[2] * 0.62, 1, -10), bang = h.bang || 'clump';
  const fill = hairFill(ctx, G, -1.5, 1.4), tone = hairTone(h);
  const crown = spline([[-1.2, -0.2], [-1.16, -0.95], [-0.72, -1.4], [0, -1.52], [0.72, -1.4], [1.16, -0.95], [1.2, -0.2], [1.0, -0.5], [0.52, -0.68], [0, -0.72], [-0.52, -0.68], [-1.0, -0.5]], true);
  // side locks in front of the ears
  for (const sx of [-1, 1]) {
    if (h.st === 'long' || h.st === 'twin' || h.st === 'buns') lock(ctx, sx * 1.3, sx * 0.98, -0.5, sx * 1.22, 0.78, sx * 0.05, fill, line, lw * 0.85, tone);
    lock(ctx, sx * 1.24, sx * 0.8, -0.62, sx * 1.0, 1.36, sx * 0.07, fill, line, lw, tone);
  }
  // the fringe
  const Y0 = -0.86;
  if (bang === 'hime') {
    const p = spline([[-0.9, Y0], [-0.93, -0.3], [-0.86, 0.03, 1], [-0.42, 0.06], [0, 0.045], [0.42, 0.06], [0.86, 0.03, 1], [0.93, -0.3], [0.9, Y0], [0, Y0 - 0.2]], true);
    ink(ctx, p, fill, null, 0);
    inside(ctx, p, () => {
      const g = ctx.createLinearGradient(0, -0.34, 0, 0.07); g.addColorStop(0, col(h.c, -13, 0, 6, -8)); g.addColorStop(1, col(h.c, -13, 0.5, 6, -8));
      ctx.fillStyle = g; ctx.fillRect(-1, -0.4, 2, 0.5);                                   // the cut edge sits in shade
      ctx.fillStyle = tone.dark; ctx.fillRect(0.5, -0.9, 0.5, 1.0);
      ctx.strokeStyle = tone.light; ctx.lineWidth = 0.05; ctx.lineCap = 'round';
      for (const x of [-0.7, -0.42, -0.12, 0.18]) { ctx.beginPath(); ctx.moveTo(x * 0.94, -0.42); ctx.lineTo(x, -0.14); ctx.stroke(); }
    });
    ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.stroke(p);
    ctx.strokeStyle = col(h.c, -20, 0.5); ctx.lineWidth = lw * 0.55;
    for (const x of [-0.56, -0.28, 0.02, 0.3, 0.58]) { ctx.beginPath(); ctx.moveTo(x * 0.92, -0.5); ctx.lineTo(x, 0.045); ctx.stroke(); }
  } else {
    // locks, drawn from the outside in so the middle ones lie on top: [root left, root right, tip x, tip y, lean]
    const C = bang === 'part' ? [[-0.96, -0.36, -0.8, 0.16, -0.1], [0.36, 0.96, 0.8, 0.16, 0.1], [-0.62, 0.02, -0.5, -0.06, -0.12], [-0.02, 0.62, 0.5, -0.06, 0.12]]
      : bang === 'swept' ? [[-0.96, -0.46, -0.84, 0.16, -0.06], [0.44, 0.96, 0.8, 0.14, 0.08], [-0.66, -0.06, -0.56, 0.08, -0.08], [-0.26, 0.44, -0.2, 0.14, -0.1], [0.06, 0.74, 0.2, 0.04, -0.16]]
        : [[-0.98, -0.5, -0.86, 0.14, -0.05], [0.5, 0.98, 0.86, 0.1, 0.05], [-0.72, -0.2, -0.54, 0.2, -0.03], [0.24, 0.74, 0.58, 0.17, 0.04], [-0.36, 0.34, -0.08, 0.27, -0.02], [0.04, 0.44, 0.3, 0.06, 0.03]];
    for (const c of C) lock(ctx, c[0], c[1], Y0, c[2], c[3], c[4], fill, line, lw * 0.9, tone);
  }
  // the crown covers the roots, then the ring of light and the outline of the head
  ctx.fillStyle = fill; ctx.fill(crown);
  inside(ctx, crown, () => {
    ctx.fillStyle = tone.dark; ctx.beginPath(); ctx.ellipse(1.02, -0.72, 0.5, 0.86, -0.3, 0, TAU); ctx.fill();          // the far side of the head
    ctx.beginPath(); ctx.ellipse(0, -0.62, 1.2, 0.14, 0, 0, TAU); ctx.fill();                                          // where the fringe leaves the crown
    ctx.fillStyle = col(h.c, 14, 0.5, 4); ctx.beginPath(); ctx.ellipse(-0.5, -1.3, 0.5, 0.12, -0.3, 0, TAU); ctx.fill();  // a soft light on top
    ctx.fillStyle = col(h.c, 26, 0.82, 8); ctx.beginPath();
    const N = 11;
    for (let k = 0; k <= N; k++) { const u = -0.98 + (1.96 * k) / N, y = -1.04 + u * u * 0.3 - (k % 2 ? 0.06 : 0); ctx[k ? 'lineTo' : 'moveTo'](u, y); }
    for (let k = N; k >= 0; k--) { const u = -0.98 + (1.96 * k) / N, y = -0.9 + u * u * 0.3 + (k % 2 ? 0.1 : -0.01); ctx.lineTo(u, y); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = col(h.c, -18, 0.45); ctx.lineWidth = lw * 0.55;
    for (const x of [-0.7, -0.36, 0.34, 0.68]) { ctx.beginPath(); ctx.moveTo(x * 0.5, -1.46); ctx.quadraticCurveTo(x * 1.05, -1.1, x * 1.1, -0.72); ctx.stroke(); }
  });
  if (bang === 'part') { ctx.strokeStyle = line; ctx.lineWidth = lw * 0.7; ctx.beginPath(); ctx.moveTo(0, -1.48); ctx.quadraticCurveTo(0.04, -1.0, 0, -0.72); ctx.stroke(); }
  const rim = spline([[-1.2, -0.2], [-1.16, -0.95], [-0.72, -1.4], [0, -1.52], [0.72, -1.4], [1.16, -0.95], [1.2, -0.2]], false);
  ink(ctx, rim, null, line, lw);
  // the stray lock on top
  const ah = spline([[-0.06, -1.5], [0.02, -1.86], [0.3, -1.98, 1], [0.16, -1.72], [0.1, -1.5]], true);
  ink(ctx, ah, col(h.c, 4), line, lw * 0.8);
}

function drawAcc(ctx, G, lw, layer) {
  const acc = G.acc || [], h = G.hair, line = col(INK), c1 = G.c1, c2 = G.c2;
  for (const a of acc) {
    if (layer === 'back') {
      if (a === 'catear' || a === 'catset') for (const sx of [-1, 1]) {
        const p = spline([[sx * 0.46, -1.34], [sx * 0.86, -2.02, 1], [sx * 1.14, -1.0]], true, 0.6);
        ink(ctx, p, a === 'catset' ? col(c1, 6) : col(h.c, 2), a === 'catset' ? line : col(h.c, -h.c[2] * 0.62), lw);
        const q = spline([[sx * 0.62, -1.36], [sx * 0.85, -1.8, 1], [sx * 1.0, -1.14]], true, 0.6);
        ink(ctx, q, a === 'catset' ? col(c2, 4) : col([350, 80, 80]), null, 0);
      }
      if (a === 'bunny') for (const sx of [-1, 1]) {
        const p = spline([[sx * 0.3, -1.4], [sx * 0.34, -2.2], [sx * 0.62, -2.5], [sx * 0.8, -2.15], [sx * 0.66, -1.36]], true);
        ink(ctx, p, '#fff', line, lw);
        ink(ctx, spline([[sx * 0.44, -1.5], [sx * 0.5, -2.1], [sx * 0.62, -2.26], [sx * 0.66, -2.05], [sx * 0.6, -1.5]], true), col([350, 80, 84]), null, 0);
      }
      continue;
    }
    if (a === 'ribbon' || a === 'bow') {
      const places = a === 'ribbon' ? [[-1.1, -0.82, -0.5], [1.1, -0.82, 0.5]] : [[0.62, -1.28, 0.35]];
      for (const [x, y, r] of places) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(r);
        for (const sx of [-1, 1]) ink(ctx, spline([[0, 0, 1], [sx * 0.34, -0.26], [sx * 0.46, 0], [sx * 0.34, 0.24]], true, 0.8), col(c1, 4), line, lw * 0.8);
        ink(ctx, ellipsePath(0, 0, 0.09, 0.11), col(c1, -10), line, lw * 0.7);
        ctx.restore();
      }
    }
    if (a === 'headdress') {
      const p = new Path2D(); const N = 9;
      p.moveTo(-0.95, -1.02);
      for (let k = 0; k < N; k++) { const u0 = -0.95 + (1.9 * k) / N, u1 = -0.95 + (1.9 * (k + 1)) / N, um = (u0 + u1) / 2, y = (u) => -1.2 + u * u * 0.22; p.quadraticCurveTo(um, y(um) - 0.36, u1, y(u1) + 0.16 * 0 - 0.0 + 0.18 * (k === N - 1 ? 1 : 0.0) * 0 + 0.0); }
      p.lineTo(0.95, -0.98); p.quadraticCurveTo(0, -1.3, -0.95, -0.98); p.closePath();
      ink(ctx, p, '#fff', line, lw * 0.8);
      ctx.strokeStyle = col(c1, 10); ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-0.9, -1.03); ctx.quadraticCurveTo(0, -1.34, 0.9, -1.03); ctx.stroke();
    }
    if (a === 'star' || a === 'clip') {
      ctx.fillStyle = a === 'star' ? col([48, 96, 62]) : col(c2, 0); ctx.strokeStyle = line; ctx.lineWidth = lw * 0.7;
      if (a === 'star') { star(ctx, 0.72, -0.86, 0.2); ctx.fill(); ctx.stroke(); }
      else for (const dy of [0, 0.13]) { ctx.beginPath(); ctx.moveTo(0.5, -0.5 + dy); ctx.lineTo(0.86, -0.62 + dy); ctx.lineWidth = 0.07; ctx.strokeStyle = dy ? col([48, 96, 62]) : col([350, 84, 62]); ctx.stroke(); }
    }
    if (a === 'headset' || a === 'catset') {
      ctx.strokeStyle = line; ctx.lineWidth = 0.17; ctx.beginPath(); ctx.arc(0, -0.15, 1.3, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      ctx.strokeStyle = col(a === 'catset' ? c1 : c2, 0); ctx.lineWidth = 0.11; ctx.stroke();
      for (const sx of [-1, 1]) { ink(ctx, ellipsePath(sx * 1.2, 0.1, 0.2, 0.36), col(c1, 6), line, lw); ink(ctx, ellipsePath(sx * 1.24, 0.1, 0.09, 0.2), col(c2, 6), null, 0); }
      ctx.strokeStyle = line; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-1.18, 0.4); ctx.quadraticCurveTo(-1.0, 0.95, -0.5, 0.86); ctx.stroke();
      ink(ctx, ellipsePath(-0.46, 0.86, 0.08, 0.06), col(c2, 0), line, lw * 0.6);
    }
    if (a === 'crown') {
      const p = spline([[-0.5, -1.2, 1], [-0.56, -1.66, 1], [-0.28, -1.44, 1], [0, -1.8, 1], [0.28, -1.44, 1], [0.56, -1.66, 1], [0.5, -1.2, 1], [0, -1.3]], true);
      ink(ctx, p, col([46, 90, 62]), line, lw);
      ctx.fillStyle = col(c1, 30, 1, 30); for (const x of [-0.3, 0, 0.3]) { ctx.beginPath(); ctx.arc(x, -1.33 - (x ? 0 : 0.04), 0.06, 0, TAU); ctx.fill(); }
    }
    if (a === 'beret') {
      const p = spline([[-1.08, -0.92], [-1.0, -1.5], [-0.2, -1.84], [0.8, -1.7], [1.2, -1.2], [1.0, -0.94], [0, -1.16]], true);
      ink(ctx, p, col(c1, -4), line, lw);
      ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(0.1, -1.8); ctx.lineTo(0.2, -1.98); ctx.stroke();
    }
    if (a === 'goggles') {
      ctx.strokeStyle = line; ctx.lineWidth = 0.2; ctx.beginPath(); ctx.moveTo(-1.14, -0.92); ctx.quadraticCurveTo(0, -1.32, 1.14, -0.92); ctx.stroke();
      ctx.strokeStyle = col([30, 30, 30]); ctx.lineWidth = 0.14; ctx.stroke();
      for (const sx of [-1, 1]) { ink(ctx, ellipsePath(sx * 0.4, -1.13, 0.3, 0.2, sx * -0.12), col([190, 80, 70]), line, lw); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(sx * 0.4 - 0.08, -1.18, 0.1, 0.05, -0.4, 0, TAU); ctx.fill(); }
    }
    if (a === 'kanzashi') {
      ctx.strokeStyle = col([46, 80, 56]); ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(0.6, -1.3); ctx.lineTo(1.25, -1.7); ctx.stroke();
      for (let k = 0; k < 5; k++) { const an = k * TAU / 5; ink(ctx, ellipsePath(0.72 + Math.cos(an) * 0.13, -1.22 + Math.sin(an) * 0.13, 0.1, 0.1), col([350, 84, 74]), line, lw * 0.5); }
      ctx.fillStyle = col([48, 96, 62]); ctx.beginPath(); ctx.arc(0.72, -1.22, 0.06, 0, TAU); ctx.fill();
    }
    if (a === 'visor') {
      const p = spline([[-1.02, -0.02], [-0.5, -0.14], [0, -0.16], [0.5, -0.14], [1.02, -0.02], [1.0, 0.42], [0.5, 0.52], [0, 0.44], [-0.5, 0.52], [-1.0, 0.42]], true);
      ctx.fillStyle = col(c2, 4, 0.5); ctx.fill(p); ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.stroke(p);
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.moveTo(-0.8, -0.02); ctx.lineTo(-0.3, -0.1); ctx.lineTo(-0.5, 0.4); ctx.lineTo(-0.9, 0.36); ctx.closePath(); ctx.fill();
    }
    if (a === 'mask') {   // the castle lord's mask: a pale visor with one red slit
      const p = spline([[-1.0, -0.2], [-0.5, -0.34], [0, -0.3], [0.5, -0.34], [1.0, -0.2], [0.96, 0.4], [0.5, 0.56], [0.12, 0.5], [0, 0.66, 1], [-0.12, 0.5], [-0.5, 0.56], [-0.96, 0.4]], true);
      const g = ctx.createLinearGradient(0, -0.3, 0, 0.6); g.addColorStop(0, '#fbfaff'); g.addColorStop(1, '#bdb6d2');
      ink(ctx, p, g, line, lw);
      ctx.strokeStyle = '#ff2d4a'; ctx.lineWidth = 0.07; ctx.lineCap = 'round'; ctx.shadowColor = '#ff2d4a'; ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.moveTo(-0.74, 0.16); ctx.quadraticCurveTo(-0.4, 0.04, -0.14, 0.2); ctx.moveTo(0.74, 0.16); ctx.quadraticCurveTo(0.4, 0.04, 0.14, 0.2); ctx.stroke();
      ctx.fillStyle = '#e8c979'; ctx.beginPath(); ctx.arc(0, -0.12, 0.09, 0, TAU); ctx.fill(); ctx.fillStyle = '#fbfaff'; ctx.beginPath(); ctx.arc(0.035, -0.13, 0.075, 0, TAU); ctx.fill();
    }
    if (a === 'horn') for (const sx of [-1, 1]) ink(ctx, spline([[sx * 0.4, -1.36], [sx * 0.52, -1.86, 1], [sx * 0.72, -1.3]], true, 0.6), col([8, 80, 56]), line, lw);
  }
}

// what each outfit is made of: sleeve colour (null = bare arm), lower garment colour
function fitCols(G) {
  const c1 = G.c1, c2 = G.c2, f = G.fit;
  if (f === 'sailor') return { top: col(c2, -2), arm: col(c2, -2), low: col(c1), cuff: col(c1) };
  if (f === 'maid') return { top: col(c1), arm: col(c1), low: col(c1, -4), cuff: '#fff' };
  if (f === 'idol') return { top: col(c1, -6), arm: null, low: col(c1, 6), cuff: '#fff' };
  if (f === 'kimono') return { top: col(c1), arm: col(c1), low: col(c1, -4), cuff: col(c2) };
  if (f === 'mage') return { top: '#fff', arm: col(c1, -6), low: '#fff', cuff: col(c2) };
  if (f === 'tech') return { top: col(c1), arm: col(c1), low: col(c1, -3), cuff: col(c2) };
  return { top: col(c1), arm: col(c1), low: col(c2[2] > 60 ? [c1[0], 30, 24] : c2), cuff: col(c1, -12) };
}
function bow(ctx, x, y, r, fill, line, lw) {
  for (const sx of [-1, 1]) {
    ink(ctx, spline([[x, y, 1], [x + sx * r * 0.2, y + r * 0.9], [x + sx * r * 0.62, y + r * 1.25, 1], [x + sx * r * 0.36, y + r * 0.6]], true, 0.6), fill, line, lw * 0.7);
    ink(ctx, spline([[x, y, 1], [x + sx * r * 0.8, y - r * 0.62], [x + sx * r * 1.15, y], [x + sx * r * 0.8, y + r * 0.55]], true, 0.8), fill, line, lw * 0.8);
  }
  ink(ctx, ellipsePath(x, y, r * 0.22, r * 0.26), fill, line, lw * 0.7);
}
// a scalloped frill along a curve
function frill(ctx, pts, r, fill, line, lw) {
  ctx.fillStyle = fill; ctx.strokeStyle = line; ctx.lineWidth = lw;
  for (const [x, y] of pts) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.beginPath(); pts.forEach(([x, y], k) => ctx[k ? 'lineTo' : 'moveTo'](x, y)); ctx.lineWidth = r * 1.3; ctx.strokeStyle = fill; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
}
const along = (x0, y0, x1, y1, n, bend = 0) => { const o = []; for (let k = 0; k < n; k++) { const u = k / (n - 1); o.push([lerp(x0, x1, u), lerp(y0, y1, u) + Math.sin(u * Math.PI) * bend]); } return o; };

function drawBody(ctx, G, lw) {
  const line = col(INK), c1 = G.c1, c2 = G.c2, fit = G.fit, F = fitCols(G), wide = fit === 'kimono' ? 1.16 : 1;
  const torso = spline([[-0.2, 1.3], [-0.6, 1.47], [-0.86, 1.74], [-0.82, 2.4], [-0.66, 3.3], [-0.86, 4.3], [-1.5, 6.2], [-1.7, 8.8, 1], [1.7, 8.8, 1], [1.5, 6.2], [0.86, 4.3], [0.66, 3.3], [0.82, 2.4], [0.86, 1.74], [0.6, 1.47], [0.2, 1.3]], true);
  for (const sx of [-1, 1]) {   // upper arms hang at her sides
    const arm = spline([[sx * 0.7, 1.55], [sx * 1.0, 1.6], [sx * 1.2 * wide, 1.98], [sx * 1.28 * wide, 3.0], [sx * 1.24 * wide, 4.7, 1], [sx * 0.9, 4.7, 1], [sx * 0.87, 2.6], [sx * 0.78, 2.0]], true);
    ink(ctx, arm, F.arm || col(SKIN), line, lw);
    inside(ctx, arm, () => { ctx.fillStyle = sx > 0 ? 'rgba(40,14,80,.26)' : 'rgba(255,255,255,.22)'; ctx.fillRect(sx > 0 ? 1.02 : -1.5, 1.4, sx > 0 ? 0.5 : 0.36, 3.4);
      if (!F.arm) { ctx.fillStyle = F.cuff; ctx.fillRect(-1.5, 2.2, 3, 0.2); ctx.strokeStyle = line; ctx.lineWidth = lw * 0.6; ctx.strokeRect(-1.5, 2.2, 3, 0.2); } });
  }
  ink(ctx, torso, F.top, line, lw);
  inside(ctx, torso, () => {
    // below the waist
    ctx.fillStyle = F.low; ctx.fillRect(-2, 3.42, 4, 6);
    ctx.strokeStyle = 'rgba(30,10,50,.3)'; ctx.lineWidth = lw * 0.7;
    if (fit !== 'kimono' && fit !== 'tech') for (let k = -4; k <= 4; k++) { ctx.beginPath(); ctx.moveTo(k * 0.17, 3.5); ctx.lineTo(k * 0.42, 8.8); ctx.stroke(); }
    // a lit edge down the near side, shade down the far one
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.moveTo(-0.92, 1.72); ctx.quadraticCurveTo(-0.62, 2.5, -0.74, 3.36); ctx.lineTo(-1.6, 8.8); ctx.lineTo(-2, 8.8); ctx.lineTo(-2, 1.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(40,14,80,.2)'; ctx.beginPath(); ctx.moveTo(0.9, 1.66); ctx.quadraticCurveTo(0.44, 2.6, 0.6, 3.4); ctx.lineTo(0.72, 8.8); ctx.lineTo(2, 8.8); ctx.lineTo(2, 1.5); ctx.closePath(); ctx.fill();
    // soft form shadow at the sides and under the bust
    ctx.fillStyle = 'rgba(50,20,80,.13)';
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 0.9, 1.7); ctx.quadraticCurveTo(sx * 0.5, 2.6, sx * 0.72, 3.4); ctx.lineTo(sx * 1.0, 3.4); ctx.closePath(); ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(0, 2.78, 0.62, 0.16, 0, 0, Math.PI); ctx.fill();
    if (fit === 'sailor') {
      const collar = spline([[-0.22, 1.3, 1], [-0.74, 1.5], [-0.86, 2.15, 1], [0, 2.7, 1], [0.86, 2.15, 1], [0.74, 1.5], [0.22, 1.3, 1], [0, 2.0, 1]], true, 0.7);
      ink(ctx, collar, col(c1), line, lw);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.04;
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 0.78, 2.06); ctx.lineTo(sx * 0.06, 2.54); ctx.stroke(); }
      ctx.fillStyle = col(c1); ctx.fillRect(-2, 3.3, 4, 0.14);
      bow(ctx, 0, 2.66, 0.32, col([352, 82, 56]), line, lw);
    } else if (fit === 'maid') {
      ink(ctx, spline([[-0.5, 1.8, 1], [0.5, 1.8, 1], [0.56, 3.36], [0.9, 4.6], [1.0, 8.8, 1], [-1.0, 8.8, 1], [-0.9, 4.6], [-0.56, 3.36]], true, 0.5), '#fff', line, lw);
      ctx.fillStyle = col([352, 80, 60]); heart(ctx, 0, 2.5, 0.17); ctx.fill();
      ctx.strokeStyle = line; ctx.lineWidth = lw * 0.8; ctx.beginPath(); ctx.moveTo(-0.66, 3.36); ctx.lineTo(0.66, 3.36); ctx.stroke();
    } else if (fit === 'idol') {
      ctx.fillStyle = col(SKIN); ctx.fillRect(-2, 1.2, 4, 0.82);
      const top = spline([[-0.86, 1.92, 1], [-0.4, 2.08], [0, 2.24, 1], [0.4, 2.08], [0.86, 1.92, 1], [0.9, 3.5, 1], [-0.9, 3.5, 1]], true, 0.8);
      ink(ctx, top, col(c1, -6), line, lw);
      ctx.strokeStyle = col(c2, 0, 0.9); ctx.lineWidth = 0.045; for (const y of [3.02, 3.2]) { ctx.beginPath(); ctx.moveTo(-0.9, y); ctx.lineTo(0.9, y); ctx.stroke(); }
      frill(ctx, along(-0.84, 3.52, 0.84, 3.52, 9, 0.06), 0.12, '#fff', line, lw * 0.7);
      frill(ctx, along(-1.2, 5.0, 1.2, 5.0, 11, 0.1), 0.15, '#fff', line, lw * 0.7);
      ctx.strokeStyle = col(INK); ctx.lineWidth = 0.09; ctx.beginPath(); ctx.moveTo(-0.2, 1.36); ctx.quadraticCurveTo(0, 1.47, 0.2, 1.36); ctx.stroke();   // choker
    } else if (fit === 'hoodie') {
      ink(ctx, spline([[-0.3, 1.3, 1], [-0.9, 1.46], [-0.8, 2.15], [0, 2.42], [0.8, 2.15], [0.9, 1.46], [0.3, 1.3, 1], [0, 1.92]], true, 0.8), col(c1, -8), line, lw);
      ctx.strokeStyle = col(c2, 0); ctx.lineWidth = 0.045; ctx.fillStyle = col(c2, 0);
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 0.16, 2.1); ctx.lineTo(sx * 0.2, 2.9); ctx.stroke(); ctx.beginPath(); ctx.arc(sx * 0.2, 2.95, 0.05, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = line; ctx.lineWidth = lw * 0.8; ctx.beginPath(); ctx.moveTo(-0.5, 3.4); ctx.lineTo(-0.4, 2.95); ctx.lineTo(0.4, 2.95); ctx.lineTo(0.5, 3.4); ctx.stroke();
      ctx.fillStyle = col(c1, -10); ctx.fillRect(-2, 3.3, 4, 0.14);
    } else if (fit === 'kimono') {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-0.3, 1.3); ctx.lineTo(0.05, 2.5); ctx.lineTo(0.36, 1.3); ctx.closePath(); ctx.fill();
      ink(ctx, spline([[-0.3, 1.3, 1], [-0.52, 1.42, 1], [0.2, 3.0, 1], [0.34, 2.4, 1]], true, 0.2), col(c1, -10), line, lw * 0.8);
      ink(ctx, spline([[0.36, 1.3, 1], [0.58, 1.42, 1], [-0.04, 2.66, 1], [-0.1, 2.3, 1]], true, 0.2), col(c1, 8), line, lw * 0.8);
      ink(ctx, spline([[-1.0, 2.96, 1], [1.0, 2.96, 1], [1.0, 3.8, 1], [-1.0, 3.8, 1]], true, 0.1), col(c2), line, lw);
      ctx.strokeStyle = col([352, 80, 56]); ctx.lineWidth = 0.07; ctx.beginPath(); ctx.moveTo(-1, 3.38); ctx.lineTo(1, 3.38); ctx.stroke();
      ctx.fillStyle = col(c2, 10, 0.6); for (let k = 0; k < 9; k++) { const x = -1.2 + hash(k * 3.1) * 2.4, y = 4.0 + hash(k * 7.7) * 3; star(ctx, x, y, 0.1, 5, 0.5); ctx.fill(); }
    } else if (fit === 'tech') {
      ink(ctx, spline([[-0.24, 1.3, 1], [-0.68, 1.5], [-0.5, 2.26, 1], [0, 1.88, 1], [0.5, 2.26, 1], [0.68, 1.5], [0.24, 1.3, 1], [0, 1.6]], true, 0.6), col(c2, 0), line, lw);
      ctx.strokeStyle = col(c2, 6); ctx.lineWidth = 0.045; ctx.beginPath(); ctx.moveTo(0, 1.92); ctx.lineTo(0, 8.8); ctx.stroke();
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 0.42, 2.7); ctx.lineTo(sx * 0.7, 2.6); ctx.lineTo(sx * 0.6, 3.3); ctx.lineTo(sx * 0.76, 4.2); ctx.stroke(); }
      ctx.fillStyle = col(c2, 10); ctx.beginPath(); ctx.arc(0, 2.46, 0.08, 0, TAU); ctx.fill();
    } else if (fit === 'mage') {
      ctx.strokeStyle = col(c2); ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(-0.86, 3.36); ctx.lineTo(0.86, 3.36); ctx.stroke();
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 0.12, 2.3); ctx.lineTo(sx * 0.3, 8.8); ctx.stroke(); }
    }
  });
  ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.stroke(torso);
  // things that sit over the outline: straps, frills, capes
  if (fit === 'maid') {
    for (const sx of [-1, 1]) frill(ctx, along(sx * 0.4, 1.48, sx * 0.98, 2.3, 6, -0.06), 0.14, '#fff', line, lw * 0.7);
    ink(ctx, spline([[-0.27, 1.32, 1], [0.27, 1.32, 1], [0.36, 1.62], [0, 1.74], [-0.36, 1.62]], true, 0.6), '#fff', line, lw * 0.8);
    bow(ctx, 0, 1.8, 0.24, col([352, 80, 54]), line, lw);
  } else if (fit === 'idol') {
    frill(ctx, along(-0.86, 1.96, 0, 2.3, 6, -0.02), 0.11, '#fff', line, lw * 0.7); frill(ctx, along(0.86, 1.96, 0, 2.3, 6, -0.02), 0.11, '#fff', line, lw * 0.7);
    bow(ctx, 0, 2.34, 0.36, col([48, 96, 62]), line, lw);
  } else if (fit === 'mage') {
    const cape = spline([[-0.3, 1.3, 1], [-1.1, 1.56], [-1.5, 2.3], [-1.4, 3.2, 1], [-0.7, 2.6], [0, 2.3, 1], [0.7, 2.6], [1.4, 3.2, 1], [1.5, 2.3], [1.1, 1.56], [0.3, 1.3, 1], [0, 1.74]], true, 0.7);
    ink(ctx, cape, col(c1, -6), line, lw);
    inside(ctx, cape, () => { ctx.strokeStyle = col(c2); ctx.lineWidth = 0.07; ctx.stroke(cape); });
    ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.stroke(cape);
    ink(ctx, ellipsePath(0, 2.2, 0.17, 0.2), col([190, 90, 62]), line, lw * 0.8);
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.ellipse(-0.05, 2.13, 0.05, 0.06, 0, 0, TAU); ctx.fill();
  }
}

// a forearm from the elbow to the wrist
function forearm(ctx, x0, y0, x1, y1, w, fill, line, lw) {
  const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
  const p = spline([[x0 + nx * 1.15, y0 + ny * 1.15], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx * 1.15, y0 - ny * 1.15]], true, 0.3);
  ink(ctx, p, fill, line, lw);
}
function drawHand(ctx, G, lw) {
  const line = col(INK), skin = col(SKIN), F = fitCols(G), sleeve = F.arm || skin;
  if (G.hand === 'mic') {
    forearm(ctx, 1.34, 3.9, 1.1, 2.6, 0.19, sleeve, line, lw);
    ctx.save(); ctx.translate(0.72, 1.75); ctx.rotate(-0.5);
    ink(ctx, spline([[-0.1, 0.2, 1], [0.1, 0.2, 1], [0.08, 1.3, 1], [-0.08, 1.3, 1]], true, 0.1), col([240, 10, 22]), line, lw * 0.8);
    ink(ctx, ellipsePath(0, 0, 0.24, 0.26), col([240, 8, 62]), line, lw);
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(-0.08, -0.08, 0.08, 0.06, -0.5, 0, TAU); ctx.fill();
    ink(ctx, spline([[-0.3, 0.42], [-0.26, 0.9], [0.0, 1.06], [0.3, 0.88], [0.3, 0.46], [0.0, 0.34]], true), skin, line, lw);
    ctx.strokeStyle = line; ctx.lineWidth = lw * 0.6; for (const y of [0.58, 0.74, 0.9]) { ctx.beginPath(); ctx.moveTo(-0.24, y); ctx.lineTo(-0.02, y + 0.03); ctx.stroke(); }
    ctx.restore();
  } else if (G.hand === 'peace') {
    forearm(ctx, 1.4, 3.7, 1.16, 1.98, 0.19, sleeve, line, lw);
    ctx.save(); ctx.translate(1.1, 1.3); ctx.rotate(0.22);
    for (const [a, len] of [[-0.3, 0.74], [0.24, 0.7]]) { ctx.save(); ctx.rotate(a); ink(ctx, spline([[-0.1, 0], [-0.1, -len], [0, -len - 0.1], [0.1, -len], [0.1, 0]], true), skin, line, lw * 0.9); ctx.restore(); }
    ink(ctx, spline([[-0.3, 0.02], [-0.3, 0.5], [0, 0.66], [0.3, 0.5], [0.32, 0.02], [0, -0.1]], true), skin, line, lw);
    ink(ctx, spline([[-0.3, 0.2], [-0.1, 0.1], [0.08, 0.26], [-0.06, 0.4], [-0.3, 0.42]], true), skin, line, lw * 0.8);
    ctx.restore();
  } else if (G.hand === 'heart') {
    for (const sx of [-1, 1]) forearm(ctx, sx * 1.1, 3.5, sx * 0.44, 2.72, 0.17, sleeve, line, lw);
    ctx.save(); ctx.translate(0, 2.5);
    ctx.fillStyle = col([350, 84, 64]); ctx.strokeStyle = line; ctx.lineWidth = lw; heart(ctx, 0, 0, 0.36); ctx.fill(); ctx.stroke();
    for (const sx of [-1, 1]) ink(ctx, spline([[sx * 0.2, 0.36], [sx * 0.5, 0.1], [sx * 0.52, -0.2], [sx * 0.36, -0.36], [sx * 0.3, -0.1], [sx * 0.1, 0.16]], true), skin, line, lw * 0.9);
    ctx.restore();
  }
}

// (Alpha) Where a figure of the game's own make has been photographed for this board (model_art.js), the photograph stands
// where the drawn girl would: its head is set on her head (the picture says where its head is: .headY, the middle of the
// head down the picture, and .head, the head's share of its height) — so every layout made for the drawing holds.
export function setMoeModels(art) { for (const ad of MOE_ADS) ad.girl.model = (art && art[ad.id]) || null; }      // (one figure to one ad: no face is on two different boards)
function drawGirl(ctx, G, t, px) {
  if (G.model) {
    const cv = G.model, k = 2.5 / (cv.height * (cv.head || 0.47));
    ctx.save(); ctx.rotate((G.tilt || 0) * 0.5); ctx.drawImage(cv, -cv.width / 2 * k, -cv.height * (cv.headY || 0.35) * k, cv.width * k, cv.height * k); ctx.restore();
    return;
  }
  // px = pixels per unit: keeps the line weight sensible at any size
  const lw = clamp(1.6 / px + 0.028, 0.03, 0.07), line = col(INK);
  const blink = t > 0 && (t % 4.2) < 0.13;
  const HX = 0.94;   // the head is drawn a little narrower than it is modelled: less chibi
  ctx.save(); ctx.rotate(G.tilt || 0); ctx.scale(HX, 1);
  drawAcc(ctx, G, lw, 'back');
  backHair(ctx, G, lw);
  ctx.restore();
  // the body is a little larger than chibi proportions would have it
  ctx.save(); ctx.translate(0, 1.3); ctx.scale(1.14, 1.14); ctx.translate(0, -1.3);
  drawBody(ctx, G, lw);
  ctx.restore();
  // neck
  const neck = spline([[-0.2, 0.8, 1], [0.2, 0.8, 1], [0.23, 1.46], [0, 1.56], [-0.23, 1.46]], true, 0.6);
  ink(ctx, neck, col(SKIN), line, lw);
  inside(ctx, neck, () => { ctx.fillStyle = col(SKIN_SH, 0, 0.75); ctx.beginPath(); ctx.ellipse(0, 0.94, 0.5, 0.3, 0, 0, TAU); ctx.fill(); });
  if (G.fit === 'idol' || G.fit === 'maid') { ctx.strokeStyle = G.fit === 'maid' ? '#fff' : col(INK); ctx.lineWidth = 0.1; ctx.beginPath(); ctx.moveTo(-0.21, 1.3); ctx.quadraticCurveTo(0, 1.4, 0.21, 1.3); ctx.stroke(); }
  ctx.save(); ctx.rotate(G.tilt || 0); ctx.scale(HX, 1);
  // ears and face
  for (const sx of [-1, 1]) ink(ctx, ellipsePath(sx * 1.0, 0.2, 0.13, 0.24), col(SKIN), line, lw);
  const face = spline([[-0.98, -0.4], [-0.99, 0.1], [-0.87, 0.5], [-0.55, 0.86], [-0.2, 1.06], [0, 1.1], [0.2, 1.06], [0.55, 0.86], [0.87, 0.5], [0.99, 0.1], [0.98, -0.4], [0.8, -0.98], [0, -1.22], [-0.8, -0.98]], true);
  ink(ctx, face, col(SKIN), line, lw);
  inside(ctx, face, () => {
    // the fringe throws a soft shadow; cheeks glow
    ctx.fillStyle = col(SKIN_SH, 2, 0.5); ctx.beginPath(); ctx.ellipse(0, -0.6, 1.1, 0.8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = col(SKIN_SH, 0, 0.4); ctx.beginPath(); ctx.ellipse(1.16, 0.3, 0.36, 1.0, 0.12, 0, TAU); ctx.fill();   // the far side of the face
    ctx.fillStyle = col(SKIN_SH, -4, 0.3); ctx.beginPath(); ctx.ellipse(0.1, 1.12, 0.5, 0.12, 0, 0, TAU); ctx.fill();    // under the lip, towards the chin
    if (!G.noBlush) for (const sx of [-1, 1]) {
      const g = ctx.createRadialGradient(sx * 0.66, 0.56, 0, sx * 0.66, 0.56, 0.3);
      g.addColorStop(0, 'rgba(255,110,130,.5)'); g.addColorStop(1, 'rgba(255,110,130,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(sx * 0.66, 0.56, 0.3, 0.2, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(235,90,110,.55)'; ctx.lineWidth = 0.018;
      for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(sx * 0.66 + k * 0.07 + 0.03, 0.5); ctx.lineTo(sx * 0.66 + k * 0.07 - 0.03, 0.61); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse(sx * 0.66 - 0.1, 0.47, 0.05, 0.028, -0.5, 0, TAU); ctx.fill();
    }
  });
  const wink = G.expr === 'wink';
  drawEye(ctx, -1, G, blink ? 'blink' : null);
  drawEye(ctx, 1, G, blink ? 'blink' : wink ? 'arch' : null);
  ctx.fillStyle = col(SKIN_SH, -10, 0.8); ctx.beginPath(); ctx.ellipse(0.02, 0.56, 0.022, 0.03, 0, 0, TAU); ctx.fill();   // nose
  drawMouth(ctx, G);
  frontHair(ctx, G, lw);
  // brows show through the fringe
  ctx.strokeStyle = col(G.hair.c, -G.hair.c[2] * 0.5, 0.7); ctx.lineWidth = 0.035; ctx.lineCap = 'round';
  const bt = G.eye.shape === 'tsuri' ? -0.05 : G.eye.shape === 'tare' ? 0.05 : 0;
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 0.26, -0.36 + bt * 0.4); ctx.quadraticCurveTo(sx * 0.46, -0.46, sx * 0.7, -0.37 - bt); ctx.stroke(); }
  drawAcc(ctx, G, lw, 'front');
  ctx.restore();
  ctx.save(); ctx.translate(0, 1.3); ctx.scale(1.14, 1.14); ctx.translate(0, -1.3);
  drawHand(ctx, G, lw);
  ctx.restore();
}

export function paintMoeGirl(ctx, cx, cy, s, i, opt = {}) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  drawGirl(ctx, adOf(i).girl, opt.t || 0, s);
  ctx.restore();
}

// ------------------------------------------------------------------ backgrounds and lettering
function background(ctx, w, h, ad, t) {
  const p = ad.pal, q = ad.pal2, d = Math.hypot(w, h);
  const g = ctx.createLinearGradient(0, 0, w * 0.3, h);
  if (ad.bg === 'night') { g.addColorStop(0, col(p, -26)); g.addColorStop(0.6, col(p, -6)); g.addColorStop(1, col(q, -6)); }
  else { g.addColorStop(0, col(p, 12)); g.addColorStop(1, col(p, -8, 1, 0, 24)); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  if (ad.bg === 'burst') {
    const cx = w * 0.5, cy = h * 0.42, N = 18;
    ctx.fillStyle = col(q, 14, 0.5);
    for (let k = 0; k < N; k += 2) { const a0 = (k / N) * TAU + t * 0.05, a1 = ((k + 1) / N) * TAU + t * 0.05; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a0) * d, cy + Math.sin(a0) * d); ctx.lineTo(cx + Math.cos(a1) * d, cy + Math.sin(a1) * d); ctx.closePath(); ctx.fill(); }
    const r = ctx.createRadialGradient(cx, cy, 0, cx, cy, d * 0.5); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = r; ctx.fillRect(0, 0, w, h);
  } else if (ad.bg === 'dots') {
    const s = d / 22; ctx.fillStyle = col(q, 8, 0.6);
    for (let j = -1; j * s < h + s; j++) for (let k = -1; k * s < w + s; k++) { const x = k * s + (j % 2 ? s / 2 : 0), y = j * s, r = s * 0.36 * clamp(1.15 - y / h, 0.2, 1); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  } else if (ad.bg === 'stripe') {
    const s = d / 14; ctx.save(); ctx.rotate(-0.5); ctx.fillStyle = col(q, 0, 0.3);
    for (let k = -30; k < 40; k += 2) ctx.fillRect(-d, k * s + ((t * s * 0.3) % (2 * s)), d * 3, s);
    ctx.restore();
  } else if (ad.bg === 'check') {
    const s = d / 16; ctx.fillStyle = col(q, 0, 0.45);
    for (let j = 0; j * s < h; j++) for (let k = 0; k * s < w; k++) if ((j + k) % 2) ctx.fillRect(k * s, j * s, s, s);
    ctx.fillStyle = 'rgba(255,255,255,.25)'; for (let j = 0; j * s < h; j += 2) ctx.fillRect(0, j * s, w, s);
  } else if (ad.bg === 'alert') {
    const g2 = ctx.createLinearGradient(0, 0, 0, h); g2.addColorStop(0, col(p, -18)); g2.addColorStop(0.5, col(p, 6)); g2.addColorStop(1, col(p, -22));
    ctx.fillStyle = g2; ctx.fillRect(0, 0, w, h);
    const s = d / 26; ctx.fillStyle = 'rgba(0,0,0,.28)';
    for (let j = 0; j * s < h + s; j++) for (let k = 0; k * s < w + s; k++) { ctx.beginPath(); ctx.arc(k * s + (j % 2 ? s / 2 : 0), j * s, s * 0.28, 0, TAU); ctx.fill(); }
    const bh = Math.min(w, h) * 0.07;   // hazard tape top and bottom
    for (const yy of [0, h - bh]) { ctx.save(); ctx.beginPath(); ctx.rect(0, yy, w, bh); ctx.clip(); ctx.fillStyle = col(q, 0); ctx.fillRect(0, yy, w, bh); ctx.fillStyle = '#17121c'; for (let k = -2; k * bh < w + bh * 2; k += 2) { ctx.beginPath(); ctx.moveTo(k * bh, yy + bh); ctx.lineTo(k * bh + bh, yy + bh); ctx.lineTo(k * bh + bh * 2, yy); ctx.lineTo(k * bh + bh, yy); ctx.closePath(); ctx.fill(); } ctx.restore(); }
  } else if (ad.bg === 'night') {
    for (let k = 0; k < 40; k++) { const x = hash(k * 1.7) * w, y = hash(k * 5.3) * h, r = (0.012 + hash(k * 9.1) * 0.05) * d; ctx.fillStyle = col(k % 2 ? q : p, 26, 0.16 + hash(k) * 0.14); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  }
  // the name again, large and faint, running across behind her (rows drift in opposite directions on the video walls)
  if (ad.kind !== 'wanted' && ad.kind !== 'edict') {
    const fs = d * 0.1, unit = ad.lat + '   ';
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-0.2); ctx.font = `700 ${fs}px ${F_LAT}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const tw = ctx.measureText(unit).width || fs, n = Math.ceil((d * 2) / tw) + 1, line = unit.repeat(n);
    ctx.lineWidth = Math.max(1, fs * 0.03);
    for (let r = -3; r <= 3; r++) {
      const off = (((r & 1 ? 0.5 : 0) * tw + t * fs * 0.35 * (r & 1 ? 1 : -1)) % tw + tw) % tw;
      if (r & 1) { ctx.strokeStyle = ad.bg === 'night' ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.34)'; ctx.strokeText(line, -d - off, r * fs * 1.2); }
      else { ctx.fillStyle = ad.bg === 'night' ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.16)'; ctx.fillText(line, -d - off, r * fs * 1.2); }
    }
    ctx.restore();
  }
  if (ad.bg === 'night') {   // lights out of focus, and a floor of light running to the horizon
    for (let k = 0; k < 16; k++) { const x = hash(k * 2.9 + 7) * w, y = hash(k * 4.1 + 9) * h * 0.8, r = (0.03 + hash(k * 6.3) * 0.06) * d;
      const g3 = ctx.createRadialGradient(x, y, 0, x, y, r); g3.addColorStop(0, col(k % 3 ? q : p, 26, 0.34)); g3.addColorStop(0.7, col(k % 3 ? q : p, 26, 0.2)); g3.addColorStop(1, col(q, 26, 0));
      ctx.fillStyle = g3; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
    ctx.strokeStyle = col(q, 16, 0.3); ctx.lineWidth = Math.max(1, d * 0.0025);
    const hy = h * 0.72; for (let k = -8; k <= 8; k++) { ctx.beginPath(); ctx.moveTo(w / 2 + k * w * 0.03, hy); ctx.lineTo(w / 2 + k * w * 0.22, h); ctx.stroke(); }
    for (let k = 0; k < 6; k++) { const yy = hy + (h - hy) * Math.pow((k + ((t * 0.3) % 1)) / 6, 2); ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(w, yy); ctx.stroke(); }
  }
  // glints
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  if (ad.kind !== 'wanted' && ad.kind !== 'edict') for (let k = 0; k < 14; k++) { const x = hash(k * 3.3 + 1) * w, y = (hash(k * 6.1 + 2) * h + t * 6 * (1 + (k % 3))) % h, r = (0.012 + hash(k * 2.2) * 0.022) * d * (0.7 + 0.3 * Math.sin(t * 3 + k)); sparkle(ctx, x, y, r); ctx.fill(); }
  if (ad.kind === 'maid' || ad.kind === 'idol') { ctx.fillStyle = col([350, 90, 76], 0, 0.8); for (let k = 0; k < 7; k++) { heart(ctx, hash(k * 4.4 + 3) * w, hash(k * 8.8 + 4) * h, d * 0.018 * (1 + hash(k)), hash(k * 2) - 0.5); ctx.fill(); } }
  if (ad.kind === 'game' || ad.kind === 'vtuber') { ctx.fillStyle = col([50, 96, 70], 0, 0.85); for (let k = 0; k < 8; k++) { star(ctx, hash(k * 4.9 + 5) * w, hash(k * 7.3 + 6) * h, d * 0.014 * (1 + hash(k)), 5, 0.45, hash(k)); ctx.fill(); } }
}

// big outlined lettering fitted to a box; vertical = stacked characters (tall banners)
function logo(ctx, text, x, y, w, h, ad, o = {}) {
  const font = o.font || F_POP, chars = [...text];
  ctx.save(); ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  const paintChar = (ch, cx, cy, fs) => {
    ctx.font = `${o.weight || 400} ${fs}px ${font}`;
    ctx.lineWidth = fs * 0.34; ctx.strokeStyle = o.edge || col(ad.pal, -34, 1, 0, 200 * 0); ctx.strokeText(ch, cx, cy + fs * 0.05);
    ctx.lineWidth = fs * 0.17; ctx.strokeStyle = '#fff'; ctx.strokeText(ch, cx, cy);
    const g = ctx.createLinearGradient(0, cy - fs / 2, 0, cy + fs / 2); g.addColorStop(0, o.c0 || col(ad.pal2, 4)); g.addColorStop(1, o.c1 || col(ad.pal, -8, 1, 10));
    ctx.fillStyle = g; ctx.fillText(ch, cx, cy);
  };
  if (o.vertical) {
    const n = chars.length, fs = Math.min(w * 0.86, (h / n) * 0.98);
    const step = Math.min(fs * 1.06, h / n), y0 = y + (h - step * n) / 2 + step / 2;
    chars.forEach((ch, k) => {
      const cy = y0 + k * step, cx = x + w / 2;
      if (ch === 'ー' || ch === '〜' || ch === '—' || ch === '「' || ch === '」') { ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI / 2); paintChar(ch, 0, 0, fs); ctx.restore(); }
      else if (ch !== ' ') paintChar(ch, cx, cy, fs);
    });
  } else {
    // one or two lines
    let lines = [text];
    const sp = text.indexOf(' ');
    if (o.wrap && sp > 0) lines = [text.slice(0, sp), text.slice(sp + 1)];
    const lh = h / lines.length;
    lines.forEach((ln, k) => {
      let fs = lh * 0.86; ctx.font = `${o.weight || 400} ${fs}px ${font}`;
      const tw = ctx.measureText(ln).width; if (tw > w * 0.94) fs *= (w * 0.94) / tw;
      ctx.save(); ctx.translate(x + w / 2, y + lh * (k + 0.5)); ctx.rotate(o.rot || 0); paintChar(ln, 0, 0, fs); ctx.restore();
    });
  }
  ctx.restore();
}
function fitText(ctx, text, x, y, w, fs, font, weight = 700) {
  ctx.font = `${weight} ${fs}px ${font}`; const tw = ctx.measureText(text).width;
  if (tw > w) { fs *= w / tw; ctx.font = `${weight} ${fs}px ${font}`; }
  ctx.fillText(text, x, y); return fs;
}
function ribbonText(ctx, text, cx, cy, w, hh, bgc, fg) {
  ctx.save(); ctx.fillStyle = bgc; const r = hh / 2;
  ctx.beginPath(); ctx.moveTo(cx - w / 2 + r, cy - r); ctx.arcTo(cx + w / 2, cy - r, cx + w / 2, cy + r, r); ctx.arcTo(cx + w / 2, cy + r, cx - w / 2, cy + r, r); ctx.arcTo(cx - w / 2, cy + r, cx - w / 2, cy - r, r); ctx.arcTo(cx - w / 2, cy - r, cx + w / 2, cy - r, r); ctx.closePath(); ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  fitText(ctx, text, cx, cy + hh * 0.04, w - hh * 0.8, hh * 0.62, F_POP, 700);
  ctx.restore();
}
function badge(ctx, text, cx, cy, r, ad) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.2);
  ctx.fillStyle = col([352, 86, 56]); star(ctx, 0, 0, r, 12, 0.82); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 0.07; ctx.beginPath(); ctx.arc(0, 0, r * 0.68, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const two = text.length > 4, a = two ? text.slice(0, Math.ceil(text.length / 2)) : text, b = two ? text.slice(Math.ceil(text.length / 2)) : '';
  if (two) { fitText(ctx, a, 0, -r * 0.2, r * 1.15, r * 0.36, F_FAT, 400); fitText(ctx, b, 0, r * 0.22, r * 1.15, r * 0.36, F_FAT, 400); }
  else fitText(ctx, a, 0, r * 0.03, r * 1.15, r * 0.52, F_FAT, 400);
  ctx.restore();
}

// ------------------------------------------------------------------ the advertisement
let scratch = null, scratch2 = null;
// the character as a cut-out: drawn off-screen, lit as one object (light from the upper left, cool shade rising from below,
// a rim of light on the edge that faces it), then laid down with a soft shadow and a printed white edge — or, for the
// night-time kinds, a neon edge that glows (o.edge, o.glow)
function sticker(ctx, w, h, edge, draw, o = {}) {
  if (!scratch) { scratch = document.createElement('canvas'); scratch2 = document.createElement('canvas'); }
  const W = Math.ceil(w), H = Math.ceil(h);
  for (const c of [scratch, scratch2]) if (c.width < W || c.height < H) { c.width = Math.max(c.width, W); c.height = Math.max(c.height, H); }
  const sc = scratch.getContext('2d'), s2 = scratch2.getContext('2d');
  sc.setTransform(1, 0, 0, 1, 0, 0); sc.globalCompositeOperation = 'source-over'; sc.globalAlpha = 1; sc.clearRect(0, 0, scratch.width, scratch.height);
  draw(sc);
  sc.setTransform(1, 0, 0, 1, 0, 0);
  sc.globalCompositeOperation = 'source-atop';
  let g = sc.createLinearGradient(0, 0, W * 0.7, H * 0.7); g.addColorStop(0, 'rgba(255,255,255,.13)'); g.addColorStop(0.5, 'rgba(255,255,255,0)');
  sc.fillStyle = g; sc.fillRect(0, 0, W, H);
  g = sc.createLinearGradient(0, H * 0.5, 0, H * 1.15); g.addColorStop(0, o.shade ? o.shade.replace('A', '0') : 'rgba(130,40,120,0)'); g.addColorStop(1, o.shade ? o.shade.replace('A', '.3') : 'rgba(130,40,120,.2)');
  sc.fillStyle = g; sc.fillRect(0, 0, W, H);
  // rim light: what a copy slid away from the light does not cover is the edge that faces it
  const copy = (dst, src, dx, dy, op) => { dst.globalCompositeOperation = op; dst.drawImage(src, 0, 0, W, H, dx, dy, W, H); };
  s2.setTransform(1, 0, 0, 1, 0, 0); s2.globalAlpha = 1; s2.clearRect(0, 0, scratch2.width, scratch2.height);
  copy(s2, scratch, 0, 0, 'source-over'); copy(s2, scratch, edge * 1.0, edge * 1.15, 'destination-out');
  s2.globalCompositeOperation = 'source-in'; s2.fillStyle = o.rim || 'rgba(255,252,240,1)'; s2.fillRect(0, 0, W, H);
  sc.globalAlpha = o.glow ? 0.8 : 0.5; copy(sc, scratch2, 0, 0, 'source-atop'); sc.globalAlpha = 1; sc.globalCompositeOperation = 'source-over';
  // the silhouette, for the shadow and the edge
  s2.clearRect(0, 0, scratch2.width, scratch2.height); copy(s2, scratch, 0, 0, 'source-over');
  s2.globalCompositeOperation = 'source-in'; s2.fillStyle = o.edge || '#fff'; s2.fillRect(0, 0, W, H); s2.globalCompositeOperation = 'source-over';
  ctx.save();
  if (o.glow) { ctx.shadowColor = o.glow; ctx.shadowBlur = edge * 7; ctx.drawImage(scratch2, 0, 0, W, H, 0, 0, W, H); }
  else { ctx.shadowColor = 'rgba(40,10,60,.4)'; ctx.shadowBlur = edge * 2.5; ctx.shadowOffsetX = edge * 0.8; ctx.shadowOffsetY = edge * 1.2; }
  ctx.drawImage(scratch2, 0, 0, W, H, 0, 0, W, H);
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
  for (let k = 0; k < 12; k++) ctx.drawImage(scratch2, 0, 0, W, H, Math.cos(k * TAU / 12) * edge, Math.sin(k * TAU / 12) * edge, W, H);
  ctx.drawImage(scratch, 0, 0, W, H, 0, 0, W, H);
  ctx.restore();
}
// the small print of a real poster: a code block and a line of text
function smallPrint(ctx, x, y, s, ad) {
  ctx.fillStyle = '#fff'; ctx.fillRect(x, y, s, s);
  ctx.fillStyle = '#16121e';
  const n = 9, c = s / (n + 2);
  for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
    const corner = (j < 3 && k < 3) || (j < 3 && k >= n - 3) || (j >= n - 3 && k < 3);
    const on = corner ? (j % 2 === 0 || k % 2 === 0 || (j === 1 && k === 1) || (j === 1 && k === n - 2) || (j === n - 2 && k === 1)) : hash(j * 13.7 + k * 3.1 + ad.pal[0]) > 0.5;
    if (on) ctx.fillRect(x + c * (k + 1), y + c * (j + 1), c * 1.02, c * 1.02);
  }
}

export function paintMoeAd(ctx, x, y, w, h, i, opt = {}) {
  const ad = adOf(i), t = opt.t || 0, ar = w / h, G = ad.girl;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y);
  background(ctx, w, h, ad, t);
  const bob = t ? Math.sin(t * 1.3) * 0.012 : 0, zoom = 1 + (t ? 0.02 * Math.sin(t * 0.4) : 0);
  // night-time kinds wear a neon edge that glows; the rest are printed cut-outs with a white edge
  const neon = ad.bg === 'night' || ad.neon;
  const look = neon ? { edge: col(ad.pal2, 18, 1, 10), glow: col(ad.pal2, 4, 0.95, 10), rim: col(ad.pal2, 30, 1), shade: `hsla(${ad.pal[0]},70%,24%,A)` } : {};
  const girl = (cx, cy, s) => sticker(ctx, w, h, Math.max(1.5, s * (neon ? 0.032 : 0.045)), (sc) => { sc.save(); sc.translate(cx, cy + bob * s); sc.scale(s * zoom, s * zoom); drawGirl(sc, G, t, s); sc.restore(); }, look);
  const latBand = (bx, by, bw, bh) => { ctx.fillStyle = col(ad.pal, -32, 0.94); ctx.fillRect(bx, by, bw, bh); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; fitText(ctx, ad.lat, bx + bw / 2, by + bh * 0.54, bw * 0.9, bh * 0.52, F_LAT, 700); };
  const ribbon = 'rgba(255,255,255,.95)', dark = col(ad.pal, -32);
  if (ar < 0.42) {
    // very tall banner: her face at the top, the title stacked beside her below it (two columns when it is long)
    const s = Math.min(Math.max(w / 2.5, h / 9.5), h / 6), cy = Math.max(s * 2.25, h * 0.1);
    girl(w * 0.5, cy, s);
    const vt = ad.title.split(' '), flat = ad.title.replace(' ', ''), two = [...flat].length > 7;
    const cols = two ? (vt.length > 1 ? vt : [flat.slice(0, Math.ceil([...flat].length / 2)), flat.slice(Math.ceil([...flat].length / 2))]) : [flat];
    const y0 = cy + s * 1.45, y1 = h * 0.83, tw = Math.min(w * 0.36, (y1 - y0) / Math.max(...cols.map((c) => [...c].length)) * 1.05);
    // vertical Japanese reads from the right column to the left
    cols.forEach((c, k) => logo(ctx, c, k === 0 && two ? w - tw - w * 0.04 : w * 0.04, y0 + (k === 1 ? (y1 - y0) * 0.08 : 0), tw, Math.min(y1 - y0, tw * 1.06 * [...c].length), ad, { vertical: true }));
    ribbonText(ctx, ad.sub, w / 2, h * 0.865, w * 0.94, Math.min(h * 0.05, w * 0.16), ribbon, dark);
    latBand(0, h * 0.915, w, h * 0.085);
    if (!two) badge(ctx, ad.badge, w * 0.76, y0 + (y1 - y0) * 0.3, Math.min(w * 0.2, h * 0.06), ad);
    else badge(ctx, ad.badge, w * 0.5, y1 - Math.min(w * 0.2, h * 0.06), Math.min(w * 0.2, h * 0.06), ad);
  } else if (ar < 0.75) {
    // tall banner: she fills the width, the title runs down the left edge beside her face
    const s = Math.min(Math.max(w / 3.0, h / 8.6), h / 5.2), tw = Math.min(w * 0.22, h * 0.11);
    girl(w * 0.59, Math.max(h * 0.2, s * 2.25), s);
    const vt = ad.title.replace(' ', '');
    logo(ctx, vt, w * 0.025, h * 0.035, tw, Math.min(h * 0.8, tw * 1.06 * [...vt].length), ad, { vertical: true });
    ribbonText(ctx, ad.sub, w / 2, h * 0.865, w * 0.92, Math.min(h * 0.05, w * 0.15), ribbon, dark);
    latBand(0, h * 0.915, w, h * 0.085);
    badge(ctx, ad.badge, w * 0.84, Math.min(h * 0.07, w * 0.2), Math.min(w * 0.15, h * 0.06), ad);
    smallPrint(ctx, w * 0.78, h * 0.75, Math.min(w * 0.16, h * 0.07), ad);
  } else if (ar < 1.3) {
    // poster / square: she is in the middle, the title sits across the bottom
    const s = Math.min(w / 3.3, h / 4.4);
    girl(w * 0.5, h * 0.34, s);
    logo(ctx, ad.title, w * 0.04, h * 0.65, w * 0.92, h * 0.18, ad, { wrap: ad.title.length > 7, rot: -0.03 });
    ribbonText(ctx, ad.sub, w / 2, h * 0.875, w * 0.86, h * 0.06, ribbon, dark);
    latBand(0, h * 0.925, w, h * 0.075);
    badge(ctx, ad.badge, w * 0.85, h * 0.11, Math.min(w, h) * 0.1, ad);
    smallPrint(ctx, w * 0.05, h * 0.05, Math.min(w, h) * 0.11, ad);
  } else {
    // wide board: she is on the left, lettering on the right
    const s = Math.min(h / 3.9, w / 7), gx = Math.max(w * 0.17, s * 1.75);
    girl(gx, h * 0.5, s);
    const tx = gx + s * 1.7, tw = w - tx - w * 0.03;
    logo(ctx, ad.title, tx, h * 0.1, tw, h * 0.5, ad, { wrap: ad.title.length > 7, rot: -0.02 });
    ribbonText(ctx, ad.sub, tx + tw / 2, h * 0.7, tw * 0.96, h * 0.13, ribbon, dark);
    latBand(tx, h * 0.82, tw, h * 0.11);
    badge(ctx, ad.badge, gx - s * 1.25, h * 0.2, h * 0.13, ad);
  }
  if (ad.kind === 'wanted') {   // stamped across her
    const fs = Math.min(w, h) * 0.17, cx = ar < 1.3 ? w * 0.56 : w * 0.2, cy = ar < 0.75 ? h * 0.63 : ar < 1.3 ? h * 0.58 : h * 0.78;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.22); ctx.globalAlpha = 0.86;
    ctx.strokeStyle = '#e8203a'; ctx.lineWidth = fs * 0.09; ctx.strokeRect(-fs * 1.25, -fs * 0.62, fs * 2.5, fs * 1.24);
    ctx.fillStyle = '#e8203a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `400 ${fs}px ${F_FAT}`; ctx.fillText('手配', 0, fs * 0.05);
    ctx.restore();
  }
  if (ad.kind === 'guard' || ad.kind === 'wanted' || ad.kind === 'edict') {   // the occupier's posters carry the imperial crest
    const r = Math.min(w, h) * 0.05, cx = w - r * 1.6, cy = ar < 1.3 ? h * 0.2 + r * 3 : h - r * 1.6;
    ctx.fillStyle = 'rgba(20,10,30,.85)'; ctx.beginPath(); ctx.arc(cx, cy, r * 1.25, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f2d9a0'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(20,10,30,1)'; ctx.beginPath(); ctx.arc(cx + r * 0.38, cy - r * 0.1, r * 0.82, 0, TAU); ctx.fill();
  }
  // a printed edge
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.012); ctx.strokeRect(ctx.lineWidth * 1.5, ctx.lineWidth * 1.5, w - ctx.lineWidth * 3, h - ctx.lineWidth * 3);
  if (opt.dim) { ctx.fillStyle = `rgba(4,2,12,${opt.dim})`; ctx.fillRect(0, 0, w, h); }
  ctx.restore();
}

const cache = new Map();
export function moeAdCanvas(i, w, h, opt) {
  const key = `${i}|${w}|${h}|${(opt && opt.dim) || 0}`;
  let c = cache.get(key);
  if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; paintMoeAd(c.getContext('2d'), 0, 0, w, h, i, opt); cache.set(key, c); }
  return c;
}
