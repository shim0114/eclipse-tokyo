import { BODY_MODE } from './body_mode.js';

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
  outfit: 'frame', suitStyle: 13,
  ears: false,         // optional ribbon; the default keeps a clean human silhouette
  bust: BODY_MODE.bust, hip: BODY_MODE.hip, waist: 0.5,
  skin: 0,
  eyes: 'normal',      // 'tare' (gentle, drooping) | 'normal' | 'tsuri' (sharp, upturned)
  hairCol: '#342c55', tipCol: '#b86bff', eyeCol: '#8a4dff', suitCol: '#1e1c2b', subCol: '#f6f4fb', accCol: '#9e6bfa',
};
export const OUTFIT_KEYS = Object.freeze(['frame']);

// Validate saved choices before creating either a palette or a character.
export function lockOpenGameLook(look) {
  const result = { ...look, outfit: 'frame', suitStyle: 13, bust: BODY_MODE.bust, hip: BODY_MODE.hip, waist: 0.5 };
  if (!Object.values(SUIT_TONES).some(tone => tone.col === result.suitCol)) result.suitCol = SUIT_TONES.kuro.col;
  return result;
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
  kuro: { name: '黒', col: '#1b1c25' }, shiro: { name: '白', col: '#e9ebf2' }, kon: { name: '紺', col: '#1c2337' }, enji: { name: '臙脂', col: '#3c1b20' },
};
export const SUIT_FALLBACK = Object.freeze({ key: 13, name: '流線' });
export const SUIT_STYLES = Object.freeze([SUIT_FALLBACK]);
// base: the palette to start from (the look's own defaults reproduce it exactly)
export function lookPalette(look, base = PAL_KAGUYA) {
  // Rival costumes use their authored palette and suit key.
  const D = DEFAULT_LOOK, L = { ...D, ...(base === PAL_MIKAGE ? look : lockOpenGameLook(look)) };
  const P = JSON.parse(JSON.stringify(base));
  if (L.hairCol !== D.hairCol) { const c = hexRgb(L.hairCol), h = rgbHsl(c); P.hair = c; P.hairHi = hslRgb([h[0], Math.min(1, h[1] * 1.1), Math.min(0.92, h[2] + (1 - h[2]) * 0.62)]); }
  if (L.tipCol !== D.tipCol) { const c = hexRgb(L.tipCol); P.hairIn = c; P.hairIn2 = tone(c, 0.09, 1.0, Math.min(0.8, rgbHsl(c)[2] + 0.12)); }
  if (L.eyeCol !== D.eyeCol) P.face = Object.assign({}, P.face, irisPalette(L.eyeCol));
  if (L.eyeTone && EYE_TONES[L.eyeTone]) P.face = Object.assign({}, P.face, eyeTonePalette(L.eyeTone));
  if (L.blush !== undefined && L.blush !== 1) P.face = Object.assign({}, P.face, { blushK: +L.blush });      // how red her cheeks are (1: as they were drawn)
  P.suitStyle = base === PAL_MIKAGE ? look?.suitStyle || 0 : SUIT_FALLBACK.key;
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

export const START_LOOK = Object.freeze({
  ...DEFAULT_LOOK, hair: 'silk', hairCol: '#17151f', eyeCol: '#7b7aff', eyeTone: 'sumire', tipCol: '#221e2e',
  suitCol: SUIT_TONES.kuro.col, subCol: '#9d8c88', accCol: '#b5a0df',
});
export const LOOK_PRESETS = Object.freeze([{ name: SUIT_FALLBACK.name, look: START_LOOK }]);
