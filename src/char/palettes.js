// Colour palettes for the two blade princesses.
export const PAL_KAGUYA = {
  skin: [1.0, 0.905, 0.868], suit: [0.118, 0.108, 0.168], white: [0.965, 0.955, 0.985], gold: [0.93, 0.76, 0.46], accent: [0.62, 0.42, 0.98], glow: [1.7, 0.95, 3.2],
  hair: [0.205, 0.172, 0.335], hairHi: [0.74, 0.68, 1.0], hairIn: [0.72, 0.42, 1.0], hairIn2: [1.0, 0.5, 0.86],
  blade: [0.66, 0.38, 1.0], trail: [0.72, 0.42, 1.0],
  capeOut: [0.965, 0.955, 0.985], capeOut2: [0.8, 0.72, 1.0], capeIn: [0.2, 0.12, 0.42], capeIn2: [0.75, 0.3, 0.95],
  ribbon: [0.5, 0.32, 0.92], ribbon2: [0.95, 0.5, 0.86], gem: [0.7, 0.5, 1.0], gemE: [1.5, 0.9, 2.8],
  face: {},
};
export const PAL_MIKAGE = {
  skin: [1.0, 0.9, 0.87], suit: [0.19, 0.07, 0.11], white: [0.95, 0.92, 0.92], gold: [0.93, 0.76, 0.46], accent: [1.0, 0.28, 0.3], glow: [2.6, 0.55, 0.45],
  hair: [0.8, 0.81, 0.9], hairHi: [1.0, 1.0, 1.0], hairIn: [1.0, 0.3, 0.32], hairIn2: [1.0, 0.6, 0.4],
  blade: [1.0, 0.26, 0.2], trail: [1.0, 0.35, 0.25],
  capeOut: [0.14, 0.1, 0.16], capeOut2: [0.4, 0.08, 0.14], capeIn: [0.45, 0.06, 0.1], capeIn2: [1.0, 0.45, 0.3],
  ribbon: [0.75, 0.1, 0.16], ribbon2: [1.0, 0.55, 0.35], gem: [1.0, 0.4, 0.35], gemE: [3.0, 0.8, 0.6],
  face: {
    irisTop: '#4a0a14', irisMid: '#d82a3a', irisLow: '#ff8a5a', irisBottom: '#ffd9a0', irisFibre: '#ffd0c0', irisRim: '#3a0810', pupil: '#2a060c',
    irisGlow: 'rgba(255,220,170,0.95)', moon: '#ffe6c8', lash: '#3a3644', brow: '#b9b6c6', scleraTop: '#d9c8d0',
    eyeTilt: 0.7,   // sharper, upturned eyes than her sister
  },
};

// ---------------------------------------------------------------- customisation
// A "look" is what the player chooses; lookPalette() turns its few colours into a full palette.
export const SKINS = [[1.0, 0.905, 0.868], [1.0, 0.928, 0.905], [0.99, 0.865, 0.795], [0.9, 0.725, 0.61]];
export const DEFAULT_LOOK = {
  hair: 'hime',        // 'hime' | 'silk' | 'kiri' | 'twin' | 'pony' | 'bob'
  outfit: 'leather',   // casual clothes, or lunaClassic / moonClassic for the original costumes
  ears: false,         // optional ribbon; the default keeps a clean human silhouette
  bust: 0.5, hip: 0.5, waist: 0.5, // 0..1 sliders; hip also controls pelvis width
  skin: 0,
  eyes: 'normal',      // 'tare' (gentle, drooping) | 'normal' | 'tsuri' (sharp, upturned)
  hairCol: '#342c55', tipCol: '#b86bff', eyeCol: '#8a4dff', suitCol: '#1e1c2b', subCol: '#f6f4fb', accCol: '#9e6bfa',
};
export const OUTFIT_KEYS = Object.freeze(['frame', 'knit', 'leather', 'kimono', 'qipao', 'santa', 'lunaClassic', 'moonClassic']);   // frame: 月鋼・改 (frame_suit.js)
// The colours each garment was designed in: the greige ribbed knit over black, and a pale top under a black leather jacket.
// A garment the player has not dressed before comes in these (later choices are remembered per outfit) — it used to take
// over whatever the last outfit was wearing, so the jacket's top turned greige after the knit and the knit turned white
// after the jacket — and the customiser can always put them back (「元の色」: selectOutfitColourway).
export const OUTFIT_ORIGINAL_COLOURS = Object.freeze({
  knit: { suitCol: '#1b1c25', subCol: '#9d8c88', accCol: '#b5a0df' },
  leather: { suitCol: '#1e1c2b', subCol: '#f6f4fb', accCol: '#9e6bfa' },
  kimono: { suitCol: '#2c3650', subCol: '#f1eff5', accCol: '#9a86e0' },
  qipao: { suitCol: '#191329', subCol: '#ece6f8', accCol: '#b385ff' },
  // (a deep crimson velvet rather than the bright red of the warnings on the floor; the fur a warm off-white, never pure white)
  santa: { suitCol: '#a3142b', subCol: '#f4efe6', accCol: '#e8c98c' },
});
const OUTFIT_FIRST_COLOURS = OUTFIT_ORIGINAL_COLOURS;
// Retired outfits keep the player's other appearance edits when migrated.
// A null fallback lets import validation ignore an unknown outfit value.
export function normalizeOutfit(value, fallback = DEFAULT_LOOK.outfit) {
  if (value === 'luna' || value === 'suit') return 'leather';
  if (value === 'moon') return 'moonClassic';
  if (value === 'dress') return 'knit';
  return OUTFIT_KEYS.includes(value) ? value : fallback;
}
// Clothing colour is remembered per outfit, independently of hair and body.
const CLOTH_KEYS = ['suitCol', 'subCol', 'accCol'];
export function cleanOutfitColours(value) {
  const out = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
  for (const k of OUTFIT_KEYS) {
    const p = value[k];
    if (p && CLOTH_KEYS.every(c => /^#[0-9a-f]{6}$/i.test(p[c])))
      out[k] = Object.fromEntries(CLOTH_KEYS.map(c => [c, p[c]]));
  }
  return out;
}
export function selectOutfitLook(look, value) {
  const old = normalizeOutfit(look?.outfit), outfit = normalizeOutfit(value);
  if (old === outfit) return { ...look, outfit };
  const outfitColours = cleanOutfitColours(look?.outfitColours);
  outfitColours[old] = Object.fromEntries(CLOTH_KEYS.map(k => [k, look?.[k] || DEFAULT_LOOK[k]]));
  return { ...look, outfit, ...(outfitColours[outfit] || OUTFIT_FIRST_COLOURS[outfit] || {}), outfitColours };
}
// ---- two colourways per garment: the one it was designed in, and the player's own.
const clothOf = (look) => Object.fromEntries(CLOTH_KEYS.map(k => [k, String(look?.[k] || DEFAULT_LOOK[k]).toLowerCase()]));
const sameCloth = (a, b) => CLOTH_KEYS.every(k => a[k] === String(b[k]).toLowerCase());
// what the customiser shows for the outfit she is wearing: { original: is she in the designed colours now?, custom: the
// player's own colours for it, if any are kept } — or null for a garment that has no designed colourway (the two classics)
export function outfitColourway(look) {
  const outfit = normalizeOutfit(look?.outfit), designed = OUTFIT_ORIGINAL_COLOURS[outfit];
  if (!designed) return null;
  const original = sameCloth(clothOf(look), designed);
  return { original, custom: original ? cleanOutfitColours(look?.customColours)[outfit] || null : clothOf(look) };
}
// way: 'original' — the designed colours (the player's own are kept aside first) | 'custom' — the player's own, back again
export function selectOutfitColourway(look, way) {
  const outfit = normalizeOutfit(look?.outfit), designed = OUTFIT_ORIGINAL_COLOURS[outfit];
  if (!designed) return look;
  const customColours = cleanOutfitColours(look?.customColours), now = clothOf(look);
  if (way === 'original') {
    if (sameCloth(now, designed)) return look;
    customColours[outfit] = now;
    return { ...look, ...designed, customColours };
  }
  const own = customColours[outfit];
  return own && sameCloth(now, designed) ? { ...look, ...own, customColours } : look;
}
export function migrateLookV11(look) {
  const { outfitColours: previousColours, ...appearance } = look || {};
  // Retired garments become the existing knit outfit; every authored body,
  // hair, skin, eye and colour choice stays exactly as saved.
  const out = { ...appearance, outfit: normalizeOutfit(appearance.outfit) };
  const outfitColours = cleanOutfitColours(previousColours);
  if (Object.keys(outfitColours).length) out.outfitColours = outfitColours;
  return out;
}
const c01 = (v) => Math.max(0, Math.min(1, v));
export function hexRgb(h) { const n = parseInt(String(h).replace('#', ''), 16) || 0; return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
export function rgbHex(c) { return '#' + c.map((v) => Math.round(c01(v) * 255).toString(16).padStart(2, '0')).join(''); }
function rgbHsl([r, g, b]) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d < 1e-6) return [0, 0, l];
  const s2 = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s2, l];
}
function hslRgb([h, s2, l]) {
  h = ((h % 1) + 1) % 1; s2 = c01(s2); l = c01(l);
  const q = l < 0.5 ? l * (1 + s2) : l + s2 - l * s2, p2 = 2 * l - q;
  const f = (t) => { t = ((t % 1) + 1) % 1; return t < 1 / 6 ? p2 + (q - p2) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p2 + (q - p2) * (2 / 3 - t) * 6 : p2; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
}
const mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// shift hue (turns), scale saturation, set lightness (or keep when undefined)
const tone = (c, dh, sm, l) => { const h = rgbHsl(c); return hslRgb([h[0] + dh, h[1] * sm, l === undefined ? h[2] : l]); };
function irisPalette(hex) {
  const c = hexRgb(hex), h = rgbHsl(c), L = h[2], H = h[0], S = Math.max(h[1], 0.82);
  const css = (r, a) => (a === undefined ? rgbHex(r) : `rgba(${r.map((v) => Math.round(c01(v) * 255)).join(',')},${a})`);
  // The scheme, more than the hue, is what makes an eye read as lit: the shade turns toward violet and goes deep and
  // saturated, the light turns toward the nearer of cyan and yellow and goes pale, and the mid tone is kept vivid
  // (a pale mid tone washes the whole eye out). A small bounce of an opposite colour, and a warm moon, finish it.
  const wrap = (x) => ((x % 1) + 1) % 1, dist = (a, b) => { const d = wrap(a - b); return d > 0.5 ? d - 1 : d; };
  const toward = (target, k) => wrap(H - Math.max(-k, Math.min(k, dist(H, target))));
  const light = Math.abs(dist(H, 0.5)) <= Math.abs(dist(H, 1 / 6)) ? 0.5 : 1 / 6;
  const mid = Math.max(0.46, Math.min(0.6, L * 0.78));
  return {
    irisTop: css(hslRgb([toward(0.72, 0.035), S * 0.95, 0.13])), irisUpper: css(hslRgb([toward(0.72, 0.02), S, mid * 0.62])), irisMid: css(hslRgb([H, S, mid])),
    irisLow: css(hslRgb([toward(light, 0.06), S * 0.96, mid + (1 - mid) * 0.38])), irisBottom: css(hslRgb([toward(light, 0.11), Math.min(0.95, S * 0.9), 0.87])),
    irisRim: css(hslRgb([toward(0.72, 0.03), S * 0.8, 0.09])), pupil: css(hslRgb([toward(0.72, 0.03), 0.6, 0.06])),
    corona: css(hslRgb([toward(light, 0.04), S, mid + (1 - mid) * 0.5]), 0.6), irisGlow: css(hslRgb([toward(light, 0.13), 0.9, 0.95]), 0.92),
    irisGlow2: css(hslRgb([wrap(H + 0.2), 0.85, 0.78]), 0.34), moon: '#ffe9b4',
  };
}
// Eye colours as schemes of three: a deep tone, the colour itself, and a bright pale one. It is the step between the
// three (with the white of the eye and of the highlight) that makes an eye look lit, whatever its hue — so each is tuned
// by hand. pair: a different scheme in each eye (her right, then her left).
export const EYE_TONES = {
  // (in the order a colour chart goes: the neutrals — black, brown, grey — then round the wheel from red, then the odd pairs)
  kuro: { name: '黒', deep: '#020308', mid: '#1a1d26', pale: '#8e98b2' },
  cha: { name: '茶', deep: '#22100a', mid: '#7c4526', pale: '#dcae84' },
  gin: { name: '銀', deep: '#20243a', mid: '#8b95b6', pale: '#e8eefc' },
  shinku: { name: '真紅', deep: '#340006', mid: '#c4081e', pale: '#ff8a8c' },
  kohaku: { name: '琥珀', deep: '#3c1404', mid: '#bd5a1a', pale: '#ffc98a' },
  kogane: { name: '金', deep: '#5a2a04', mid: '#ee9c18', pale: '#fff0a0' },
  wakaba: { name: '若葉', deep: '#1c3806', mid: '#78c41e', pale: '#e4ffa0' },
  midori: { name: '翠', deep: '#03301f', mid: '#10a868', pale: '#8dfbc8' },
  mizu: { name: '水', deep: '#053850', mid: '#1bb4d6', pale: '#b4f6ff' },
  ao: { name: '蒼', deep: '#06145e', mid: '#2a7fec', pale: '#86e8fb' },
  sumire: { name: '菫', deep: '#240b63', mid: '#9148ec', pale: '#ff9ce9' },
  fuji: { name: '藤', deep: '#30205f', mid: '#a086ee', pale: '#e8dcff' },
  momo: { name: '桃', deep: '#57093a', mid: '#ec4d9b', pale: '#ffc4e0' },
  oddA: { name: '紅×蒼', pair: ['shinku', 'ao'] },
  oddB: { name: '金×菫', pair: ['kogane', 'sumire'] },
  oddC: { name: '翠×金', pair: ['midori', 'kogane'] },
  oddD: { name: '水×桃', pair: ['mizu', 'momo'] },
};
function eyeToneIris(key) {
  const t = EYE_TONES[key]; if (!t || t.pair) return null;
  const d = hexRgb(t.deep), m = hexRgb(t.mid), p = hexRgb(t.pale), K = [0, 0, 0], W = [1, 1, 1];
  const css = (r, a) => `rgba(${r.map((v) => Math.round(c01(v) * 255)).join(',')},${a})`;
  return {
    irisTop: rgbHex(mixc(d, K, 0.2)), irisUpper: rgbHex(mixc(d, m, 0.45)), irisMid: rgbHex(m), irisLow: rgbHex(mixc(m, p, 0.72)), irisBottom: rgbHex(mixc(p, W, 0.22)),
    irisRim: rgbHex(mixc(d, K, 0.4)), pupil: rgbHex(mixc(d, K, 0.62)), corona: css(mixc(m, p, 0.6), 0.42), irisGlow: css(mixc(p, W, 0.7), 0.96),
  };
}
export function eyeTonePalette(key) {
  const t = EYE_TONES[key]; if (!t) return null;
  if (!t.pair) return Object.assign(eyeToneIris(key), { irisAlt: null });
  return Object.assign(eyeToneIris(t.pair[0]), { irisAlt: eyeToneIris(t.pair[1]) });
}
// What the customiser offers (hako): hair as a base colour with the colour of its inner layer and tips, the light of the
// blade (the seams of the suit take it too), the suit's colour and its cut.
export const HAIR_TONES = {
  // (in the order a colour chart goes: the natural ones dark to fair — black, brown, flaxen, gold, silver, white — then round
  //  the wheel from red, then the two-coloured ones)
  yoi: { name: '宵', hairCol: '#1f1c3b', tipCol: '#8652c9' },
  kuri: { name: '栗', hairCol: '#5a3a2b', tipCol: '#946648' },
  ama: { name: '亜麻', hairCol: '#c8ad86', tipCol: '#ead8b4' },
  kin: { name: '金', hairCol: '#ecc978', tipCol: '#f09a4e' },
  gin: { name: '銀', hairCol: '#cfd4e6', tipCol: '#8ea4dc' },
  shiro: { name: '白', hairCol: '#f0eff4', tipCol: '#c6cde6' },
  aka: { name: '紅', hairCol: '#a51d2c', tipCol: '#ff8a52' },
  daidai: { name: '橙', hairCol: '#d6732c', tipCol: '#ffc46e' },
  hisui: { name: '翡翠', hairCol: '#1f4a41', tipCol: '#66dab2' },
  ai: { name: '藍', hairCol: '#1d2e64', tipCol: '#5596ea' },
  sumire: { name: '菫', hairCol: '#4b3a8c', tipCol: '#b9a2ff' },
  sakura: { name: '桜', hairCol: '#f0a8c2', tipCol: '#ffdbe6' },
  sumibeni: { name: '墨×紅', hairCol: '#17151f', tipCol: '#d8364b' },
  ginfuji: { name: '銀×藤', hairCol: '#d9d6ea', tipCol: '#a388ee' },
  mizumomo: { name: '水×桃', hairCol: '#a5def5', tipCol: '#ff86c2' },
};
export const BLADE_TONES = {      // the colours a blade of light is known by
  sumire: { name: '菫', col: '#a060ff' }, ao: { name: '蒼', col: '#3d9bff' }, midori: { name: '翠', col: '#35f27c' }, shinku: { name: '真紅', col: '#ff2638' },
  kogane: { name: '金', col: '#ffd034' }, daidai: { name: '橙', col: '#ff8a26' }, shiro: { name: '白', col: '#eaf1ff' },
};
// her two heads of hair (src/char/heroine_head.js HAIR_STYLES): the key is the look's `hair`
export const HAIR_CUTS = { silk: { name: '流し' }, kiri: { name: 'ぱっつん' } };
export const SUIT_TONES = {
  kuro: { name: '黒', col: '#1b1c25' }, shiro: { name: '白', col: '#e9ebf2' }, kon: { name: '紺', col: '#1c2337' }, enji: { name: '臙脂', col: '#3c1b20', china: '#461319' },      // (china: what 華紋 wears instead — see custom.js selLook)
};
// what she can wear (key: the look's suitStyle). 月鋼 as the first game had it, on the new figure (12: classic_body.js
// buildLunaRenewBody); five suits; then four sets of clothes. (0 素, 1 二色 and 10 朧 were dropped: an old
// save that holds one of them is given 刻印.)
export const SUIT_STYLES = [{ key: 2, name: '宵藤' }, { key: 13, name: '流線' }, { key: 12, name: '月鋼' }, { key: 3, name: '刻印' }, { key: 7, name: '華紋', note: 'チャイナ' }, { key: 8, name: '波紋', note: '着物' }, { key: 9, name: '弧光' },
  { key: 4, name: '私服', clothes: true }, { key: 5, name: 'レザー', clothes: true }, { key: 11, name: 'トレーニング', clothes: true, tint: true }, { key: 6, name: 'サンタ', clothes: true, seasonal: true }];      // (tint: clothes that take the suit's colour)
export const SUIT_FALLBACK = SUIT_STYLES.find((s) => s.key === 2);      // 宵藤 keeps save key 2 for all Astra 6.3 players.
export const suitStyleOf = (key) => SUIT_STYLES.find((s) => s.key === +key) || SUIT_FALLBACK;
// base: the palette to start from (the look's own defaults reproduce it exactly)
export function lookPalette(look, base = PAL_KAGUYA) {
  const L = Object.assign({}, DEFAULT_LOOK, look || {}), D = DEFAULT_LOOK;
  // PAL_MIKAGE is the explicit palette path used by dedicated rival costumes.
  // Their internal dress key is unrelated to the retired player garment.
  if (base !== PAL_MIKAGE) L.outfit = normalizeOutfit(L.outfit);
  const P = JSON.parse(JSON.stringify(base));
  if (L.hairCol !== D.hairCol) { const c = hexRgb(L.hairCol), h = rgbHsl(c); P.hair = c; P.hairHi = hslRgb([h[0], Math.min(1, h[1] * 1.1), Math.min(0.92, h[2] + (1 - h[2]) * 0.62)]); }
  if (L.tipCol !== D.tipCol) { const c = hexRgb(L.tipCol); P.hairIn = c; P.hairIn2 = tone(c, 0.09, 1.0, Math.min(0.8, rgbHsl(c)[2] + 0.12)); }
  if (L.eyeCol !== D.eyeCol) P.face = Object.assign({}, P.face, irisPalette(L.eyeCol));
  if (L.eyeTone && EYE_TONES[L.eyeTone]) P.face = Object.assign({}, P.face, eyeTonePalette(L.eyeTone));
  if (L.blush !== undefined && L.blush !== 1) P.face = Object.assign({}, P.face, { blushK: +L.blush });      // how red her cheeks are (1: as they were drawn)
  P.suitStyle = L.suitStyle || 0;
  if (L.suitCol !== D.suitCol) { const c = hexRgb(L.suitCol); P.suit = c; }
  if (L.subCol !== D.subCol) { const c = hexRgb(L.subCol); P.white = c; P.capeOut = c; P.capeOut2 = mixc(c, P.accent, 0.28); }
  if (L.accCol !== D.accCol) {
    const c = hexRgb(L.accCol);
    P.accent = c; P.glow = c.map((v) => (0.25 * v + 0.75 * v * v) * 3.4);
    P.blade = tone(c, 0, 1.15); P.trail = tone(c, 0, 1.1, Math.min(0.75, rgbHsl(c)[2] + 0.04));
    P.capeIn = c.map((v) => v * 0.36); P.capeIn2 = tone(c, 0.05, 1.0); P.capeOut2 = mixc(P.white, c, 0.28);
    P.ribbon = c.map((v) => v * 0.86); P.ribbon2 = tone(c, 0.11, 1.0, Math.min(0.82, rgbHsl(c)[2] + 0.08));
    P.gem = mixc(c, [1, 1, 1], 0.22); P.gemE = P.glow.map((v) => v * 0.88);
  }
  if (L.bladeCol) { const c = hexRgb(L.bladeCol); P.blade = tone(c, 0, 1.1); P.trail = tone(c, 0, 1.05, Math.min(0.78, rgbHsl(c)[2] + 0.04)); P.accent = c; P.glow = c.map((v) => (0.25 * v + 0.75 * v * v) * 3.4); }      // the blade's light, and with it the seams of the suit
  if (P.suitStyle === 12) {      // 月鋼 keeps the first game's colours: its plates and tails greige, its seams a pale light — the blade's colour let down with white
    const w = hexRgb('#9d8c88'), c = mixc(P.accent, [1, 1, 1], 0.4).map((v) => v * 0.9);
    P.white = w; P.capeOut = w; P.accent = c; P.glow = c.map((v) => (0.25 * v + 0.75 * v * v) * 3.4);
    P.capeOut2 = mixc(w, c, 0.28); P.capeIn = c.map((v) => v * 0.36); P.capeIn2 = tone(c, 0.05, 1.0);
    P.gem = mixc(c, [1, 1, 1], 0.22); P.gemE = P.glow.map((v) => v * 0.88);
  }
  if (P.suitStyle >= 4 && P.suitStyle <= 6) {      // the three sets of clothes: black with greige, their fastenings in a cool silver, the denim a charcoal blue
    P.bareHands = true; P.suit = hexRgb('#1b1c25'); P.white = hexRgb('#9d8c88'); P.denim = [0.075, 0.090, 0.120];
    P.gold = mixc(P.gold, [0.63, 0.67, 0.72], 0.8);
  }
  if (P.suitStyle === 6) {
    P.suit = hexRgb('#aa1833'); P.white = hexRgb('#fff3e7');
    P.gold = hexRgb('#f3cb93');
  }
  P.skin = (SKINS[L.skin] || SKINS[0]).slice();
  if (L.eyes === 'tare' || L.eyes === 'tsuri') P.face = Object.assign({}, P.face, { eyeTilt: L.eyes === 'tare' ? -0.85 : 0.8 });
  if (L.outfit === 'knit') { P.bareHands = true; P.gemE = P.gemE.map(v => v * 0.25); }
  if (L.outfit === 'kimono' || L.outfit === 'qipao' || L.outfit === 'santa') P.bareHands = true;
  else if (L.outfit !== 'lunaClassic' && L.outfit !== 'moonClassic' && L.outfit !== 'frame') {
    // Clothes reserve bright accents for a few fastenings and their lining;
    // sword energy retains its own palette and remains clear during combat.
    P.gold = mixc(P.gold, [0.63, 0.67, 0.72], 0.72);
    P.gemE = P.gemE.map(v => v * 0.18);
    P.capeIn = mixc(P.suit, P.accent, 0.24);
    P.capeIn2 = mixc(P.suit, P.accent, 0.32);
  }
  if (L.outfit === 'leather') { P.denim = [0.075, 0.090, 0.120]; P.bareHands = true; }
  if (L.hair === 'silk' || L.hair === 'kiri') {
    P.hairSilk = true;
    // the light on her hair: all but white on fair hair, a pale tone of its own colour on dark (a gloss, as hair is painted)
    { const h = rgbHsl(P.hair); P.hairHi = hslRgb([h[0], Math.min(1, h[1] * (0.35 + 0.5 * (1 - h[2]))), Math.min(0.975, h[2] + (1 - h[2]) * (0.62 + 0.3 * h[2]))]); }
    P.face = Object.assign({}, P.face, { eyeHeight: 0.88, eyeTilt: P.face && P.face.eyeTilt !== undefined ? P.face.eyeTilt : 0.3, highlightScale: 0.9, bangShadow: 'rgba(206,150,166,0.2)',
      scleraTop: '#c5bfce', scleraMid: '#f6f2f7', crease: 'rgba(154,103,118,0.55)',
      brow: 'rgba(50,39,54,0.88)', lashTip: '#49303e', underEye: 'rgba(215,145,158,0.28)',
      blush: 'rgba(239,139,152,0.23)', lip: 'rgba(218,118,139,0.48)',
    });
  }
  return P;
}
// a few ready-made looks for the customiser
export const LOOK_PRESETS = [
  { name: '宵墨', look: { hair: 'silk', outfit: 'knit', ears: false, eyes: 'normal', bust: 0.38, hip: 0.46,
    hairCol: '#17151f', tipCol: '#373046', eyeCol: '#8f8baf', suitCol: '#1b1c25', subCol: '#9d8c88', accCol: '#b5a0df' } },
  { name: '月読', look: { outfit: 'leather', ears: false, suitCol: '#24252d', subCol: '#dfe1df', accCol: '#b7b9d8' } },
  { name: '月衣', look: { outfit: 'moonClassic', suitCol: '#20222c', subCol: '#e6e0d5', accCol: '#a89dbd' } },
  { name: '氷輪', look: { hair: 'twin', outfit: 'moonClassic', hairCol: '#c9d6f2', tipCol: '#6fd8ff', eyeCol: '#3fb6ff', suitCol: '#16202e', subCol: '#eef6ff', accCol: '#4fc4ff' } },
  { name: '紅蓮', look: { hair: 'bob', outfit: 'leather', hairCol: '#3a1418', tipCol: '#ff8a3c', eyeCol: '#ff9a2e', suitCol: '#241012', subCol: '#fff4e6', accCol: '#ff5a3c', skin: 2 } },
  { name: '翠玉', look: { hair: 'hime', outfit: 'moonClassic', hairCol: '#202b29', tipCol: '#47736b', eyeCol: '#59a393', suitCol: '#1b2626', subCol: '#e4ebe6', accCol: '#6bb6a6' } },
  // Full original palettes are opt-in; changing only the outfit keeps the
  // player's hair, skin, body controls and chosen colours.
  { name: '月鋼・復刻', look: { ...DEFAULT_LOOK, outfit: 'lunaClassic', ears: true } },
  { name: '月衣・復刻', look: { ...DEFAULT_LOOK, outfit: 'moonClassic', ears: true } },
  { name: 'レザージャケット', look: { ...DEFAULT_LOOK, outfit: 'leather', hair: 'pony', ears: false,
    hairCol: '#2b2225', tipCol: '#745564', eyeCol: '#a6a2bd', suitCol: '#17181d', subCol: '#e8e0cf', accCol: '#b2bbc8' } },
];

// What a new player starts in, and what 「初期の姿に戻す」 puts back: 宵墨 — her hair, eyes and colours — in 月鋼, with the
// body at the middle of every slider. (DEFAULT_LOOK is left as it is: its colours are the ones the hand-made palette is
// drawn in — lookPalette keeps PAL_KAGUYA wherever a look still has them — and it fills in any value a look leaves out,
// so a saved look, a preset or a knight is not changed by this.)
export const START_LOOK = Object.freeze({ ...DEFAULT_LOOK, ...LOOK_PRESETS.find(p => p.name === '宵墨').look,
  outfit: 'frame', bust: 0.5, hip: 0.5, waist: 0.5, eyeCol: '#7b7aff', eyeTone: 'sumire', tipCol: '#221e2e' });

// a random but harmonious look (the customiser's "surprise me")
export function randomLook() {
  const R = Math.random, pick = (a) => a[(R() * a.length) | 0];
  const h = R(), hx = (hh, ss, ll) => rgbHex(hslRgb([hh, ss, ll]));
  const dark = R() < 0.6;
  const acc = (h + 0.38 + R() * 0.3) % 1;
  return {
    hair: pick(['hime', 'twin', 'pony', 'bob']), outfit: pick(OUTFIT_KEYS), eyes: pick(['tare', 'normal', 'normal', 'tsuri']),
    ears: R() < 0.3, skin: pick([0, 0, 1, 2, 3]), bust: 0.3 + R() * 0.5, hip: 0.35 + R() * 0.4, waist: 0.3 + R() * 0.4,
    hairCol: hx(h, 0.3 + R() * 0.35, dark ? 0.14 + R() * 0.12 : 0.6 + R() * 0.22), tipCol: hx((h + 0.08 + R() * 0.25) % 1, 0.9, 0.66),
    eyeCol: hx(acc, 0.9, 0.6), suitCol: hx(h, 0.25, 0.09 + R() * 0.06), subCol: hx(h, 0.5, 0.965), accCol: hx(acc, 0.92, 0.66),
  };
}
