// Procedural anime face art drawn on 2D canvases, in the layered way modern cel-shaded character games build faces:
// a high-resolution "eye band" atlas (eyes, lashes, brows, blush, fringe shadow) and a "mouth" atlas (nose, lips, mouth shapes).
// All drawing uses face units U (1 U = 1/2.844 mm, the original 512px/18cm scale) and is scaled to the tile resolution.

export const EYE_COLS = 2, EYE_ROWS = 5, MOUTH_COLS = 4, MOUTH_ROWS = 3;
// regions on the head in metres (bind space): x0, y0, width, height
// the atlases are authored in these face-space windows ...
const EYE_DESIGN = [-0.078, 1.568, 0.156, 0.0975];
const MOUTH_DESIGN = [-0.06, 1.527, 0.12, 0.06];
// ... and displayed in these (eyes slightly enlarged about their centre line, mouth raised for a shorter lower face)
const EYE_SCALE = 1.1, MOUTH_LIFT = 0.0095;
export const EYE_RECT = [EYE_DESIGN[0] * EYE_SCALE, 1.61675 - 0.04875 * EYE_SCALE, EYE_DESIGN[2] * EYE_SCALE, EYE_DESIGN[3] * EYE_SCALE];
export const MOUTH_RECT = [MOUTH_DESIGN[0], MOUTH_DESIGN[1] + MOUTH_LIFT, MOUTH_DESIGN[2], MOUTH_DESIGN[3]];
const UPM = 512 / 0.18; // face units per metre
// The iris is its own layer, so the eyes can move: the eye tiles hold whites, lids, lashes and brows, a mask atlas says where
// the eye is open, and one iris tile is slid around underneath (gaze, and a little parallax as if it sat a few mm behind the lids).
const IRIS_RX = 35.5, IRIS_RY = 42, IRIS_BOX = 45;       // face units; the iris tile spans +-IRIS_BOX about the iris centre
export const EYE_DESIGN_RECT = EYE_DESIGN;
export const IRIS_C = [0.0365 - 2 / UPM, 1.6105 + 4 / UPM];   // iris centre at rest, design metres (x is mirrored per eye)
export const IRIS_HALF = IRIS_BOX / UPM;

export const EYES = { open: 0, half: 1, closed: 2, sharp: 3, sharpHalf: 4, happy: 5, wink: 6, hurt: 7, wide: 8, smile: 9 };
export const MOUTHS = { neutral: 0, soft: 1, firm: 2, shout: 3, ah: 4, smile: 5, grin: 6, cat: 7, oh: 8, ee: 9 };
export const FACE = {
  neutral: 0, half: 1, closed: 2, battle: 3, shout: 4, hurt: 5, smile: 6, smileClosed: 7, wink: 8, battleHalf: 9, soft: 10, surprised: 11, grin: 12, cat: 13,
};
// expression -> [eyes, mouth]
export const FACE_DEF = [
  /* neutral */ [EYES.open, MOUTHS.neutral],
  /* half */ [EYES.half, MOUTHS.neutral],
  /* closed */ [EYES.closed, MOUTHS.neutral],
  /* battle */ [EYES.sharp, MOUTHS.firm],
  /* shout */ [EYES.sharp, MOUTHS.shout],
  /* hurt */ [EYES.hurt, MOUTHS.ah],
  /* smile */ [EYES.smile, MOUTHS.smile],
  /* smileClosed */ [EYES.happy, MOUTHS.grin],
  /* wink */ [EYES.wink, MOUTHS.cat],
  /* battleHalf */ [EYES.sharpHalf, MOUTHS.firm],
  /* soft */ [EYES.open, MOUTHS.soft],
  /* surprised */ [EYES.wide, MOUTHS.ah],
  /* grin */ [EYES.smile, MOUTHS.grin],
  /* cat */ [EYES.open, MOUTHS.cat],
];

export function defaultFacePalette() {
  return {
    scleraTop: '#b7aedb', scleraMid: '#f4f1ff',
    irisTop: '#190a45', irisUpper: '#4a22c4', irisMid: '#8a4dff', irisLow: '#c98cff', irisBottom: '#ffc4ee',
    irisRim: '#160a38', pupil: '#0e0624', corona: 'rgba(214,170,255,0.55)', irisGlow: 'rgba(255,225,250,0.98)', irisGlow2: 'rgba(140,235,255,0.55)',
    moon: '#f6e4ff', lidShadow: 'rgba(16,6,48,0.78)',
    lidTint0: 'rgba(196,128,170,0.0)', lidTint1: 'rgba(206,120,160,0.26)',
    lash: '#1a1024', lashTip: '#5e2a44', crease: 'rgba(176,100,112,0.85)', lowerLash: 'rgba(72,42,70,0.9)', underEye: 'rgba(226,140,152,0.4)',
    brow: 'rgba(58,44,84,0.92)', cornerBlush: 'rgba(255,92,116,0.3)',
    lip: 'rgba(240,108,132,0.7)', lipHi: 'rgba(255,255,255,0.8)', mouthLine: '#8a3a4a', mouthIn: '#8c2a3e', mouthIn2: '#c2485a', tongue: '#f6909e',
    blush: 'rgba(255,112,132,0.3)', blushLine: 'rgba(255,104,128,0.6)', nose: 'rgba(206,120,122,0.8)', noseHi: 'rgba(255,255,255,0.75)', mole: '#3b2132', bangShadow: 'rgba(210,146,160,0.55)',
  };
}

function bez(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
}
const sampleBez = (P, n = 36) => { const a = []; for (let i = 0; i <= n; i++) a.push(bez(P[0], P[1], P[2], P[3], i / n)); return a; };
const lerp = (a, b, t) => a + (b - a) * t;

// lid curves of one eye in canvas units: +x = outer side (mirrored by m), y down
let EYE_TILT = 0, EYE_HEIGHT = 1;   // -1 drooping (tare-me) .. +1 upturned (tsuri-me): set per atlas from the palette
function eyeCurves(cx, cy, m, o) {
  const open = o.open * EYE_HEIGHT, sharp = o.sharp || 0, low = o.lower || 0;
  const T = (p) => [cx + m * p[0], cy + p[1]];
  const I = [-62, 12 + sharp * 2 + EYE_TILT * 3], O = [66, -6 - sharp * 4 - EYE_TILT * 8];
  const up = [I, [-44, lerp(24, -60, open) + sharp * 10], [30, lerp(22, -66, open) + sharp * 3], O];
  const lo = [O, [50, 34 - low * 16], [-28, 38 - low * 16], I];
  const U = sampleBez(up).map(T), L = sampleBez(lo).map(T);
  const n = U.length - 1;
  // outer edge of the upper lash band (variable thickness)
  const outer = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = U[Math.max(0, i - 1)], b = U[Math.min(n, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    if (ny > 0) { nx = -nx; ny = -ny; }
    const th = 2.2 + 10.6 * Math.pow(Math.sin(Math.min(1, t * 1.04) * Math.PI * 0.6), 1.4) + 3.4 * t * t;
    outer.push([U[i][0] + nx * th, U[i][1] + ny * th]);
  }
  return { U, L, n, T, outer, open, sharp, low };
}
function lashPath(ctx, C, m) {
  const { U, n, outer, sharp } = C, oc = U[n];
  ctx.beginPath();
  U.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  // wing: wraps the corner, then flicks
  ctx.quadraticCurveTo(oc[0] + m * 6, oc[1] + 3, oc[0] + m * 9, oc[1] + 9);
  ctx.quadraticCurveTo(oc[0] + m * 12, oc[1] - 2, oc[0] + m * 20, oc[1] - 12 - sharp * 4);
  ctx.quadraticCurveTo(oc[0] + m * 9, oc[1] - 9, outer[n][0], outer[n][1]);
  for (let i = n; i >= 0; i--) ctx.lineTo(outer[i][0], outer[i][1]);
  ctx.closePath();
}
// One eye without its iris: white, lid shading, lashes, crease.
function drawEye(ctx, cx, cy, m, o, pal) {
  const C = eyeCurves(cx, cy, m, o);
  const { U, L, n, T, outer, open, sharp } = C;
  if (open > 0.12) {
    ctx.save();
    ctx.beginPath();
    U.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    L.forEach((p) => ctx.lineTo(p[0], p[1]));
    ctx.closePath(); ctx.clip();
    // sclera with soft lid shadow
    let g = ctx.createLinearGradient(0, cy - 50, 0, cy + 34);
    g.addColorStop(0, pal.scleraTop); g.addColorStop(0.42, pal.scleraMid); g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g; ctx.fillRect(cx - 90, cy - 76, 180, 146);
    // lid shadow on the white
    g = ctx.createLinearGradient(0, cy - 52, 0, cy - 12);
    g.addColorStop(0, 'rgba(64,42,120,0.6)'); g.addColorStop(1, 'rgba(64,42,120,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - 90, cy - 76, 180, 70);
    // the white is a ball, not a flat patch: it turns away into shade at both corners, and the lower lid shades its edge
    for (const [px, py, r, a] of [[U[0][0], U[0][1], 30, 0.36], [U[n][0], U[n][1], 36, 0.42]]) { g = ctx.createRadialGradient(px, py, 2, px, py, r); g.addColorStop(0, `rgba(72,54,124,${a})`); g.addColorStop(1, 'rgba(72,54,124,0)'); ctx.fillStyle = g; ctx.fillRect(px - r, py - r, r * 2, r * 2); }
    ctx.strokeStyle = 'rgba(88,64,130,0.2)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); L.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
    // warm inner/outer corners
    for (const [px, py, r] of [[U[0][0], U[0][1], 16], [U[n][0], U[n][1], 14]]) { g = ctx.createRadialGradient(px, py, 1, px, py, r); g.addColorStop(0, 'rgba(236,150,160,0.55)'); g.addColorStop(1, 'rgba(236,150,160,0)'); ctx.fillStyle = g; ctx.fillRect(px - r, py - r, r * 2, r * 2); }
    ctx.restore();
  }
  // soft blush at the outer corner
  { const oc = U[n]; const g = ctx.createRadialGradient(oc[0] + m * 3, oc[1] + 8, 2, oc[0] + m * 3, oc[1] + 8, 30); g.addColorStop(0, pal.cornerBlush); g.addColorStop(1, 'rgba(255,92,116,0)'); ctx.fillStyle = g; ctx.fillRect(oc[0] - 34, oc[1] - 26, 68, 68); }
  const c0 = T([-40, lerp(-2, -48, open)]), c1 = T([2, lerp(-12, -77, open)]), c2 = T([54, lerp(-10, -43, open)]);
  if (open > 0.12) {
    // eyelid: a faint tint between the lashes and the crease gives the lid its own plane
    ctx.beginPath();
    U.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.lineTo(c2[0], c2[1]); ctx.quadraticCurveTo(c1[0], c1[1], c0[0], c0[1]); ctx.closePath();
    const g = ctx.createLinearGradient(0, cy - 70, 0, cy - 20);
    g.addColorStop(0, pal.lidTint0); g.addColorStop(1, pal.lidTint1);
    ctx.fillStyle = g; ctx.fill();
  }
  // upper lash band with variable thickness and warm tips
  const lg = ctx.createLinearGradient(cx - m * 62, 0, cx + m * 84, 0);
  lg.addColorStop(0, pal.lash); lg.addColorStop(0.72, pal.lash); lg.addColorStop(1, pal.lashTip);
  ctx.fillStyle = lg;
  lashPath(ctx, C, m); ctx.fill();
  const spike = (t, len, ang, w = 4.5) => {
    const i = Math.round(t * n); const p = outer[i];
    ctx.beginPath(); ctx.moveTo(p[0] - m * w, p[1] + 2); ctx.quadraticCurveTo(p[0] + m * Math.cos(ang) * len * 0.5, p[1] - Math.sin(ang) * len * 0.8, p[0] + m * Math.cos(ang) * len, p[1] - Math.sin(ang) * len); ctx.quadraticCurveTo(p[0] + m * (w + 1), p[1] - 1, p[0] + m * w, p[1] + 2); ctx.closePath(); ctx.fill();
  };
  spike(0.7, 10, 1.05); spike(0.82, 13, 0.72); spike(0.93, 12, 0.42);
  if (open > 0.12) {
    // finer lashes between and before the three of the wing — short at the inner end, longer toward the outer — and
    // the inner corner drawn to a point, so the band reads as lashes and not as a stroke of one width
    // (few, uneven, and leaning out with the lid: a row of even teeth would read as a comb)
    for (const [t, len, ang] of [[0.27, 3.2, 1.62], [0.45, 4.6, 1.36], [0.59, 5.4, 1.14], [0.76, 7.0, 0.86], [0.875, 7.4, 0.56]]) spike(t, len, ang, 2.0);
    { const a = U[0], b = U[2]; ctx.beginPath(); ctx.moveTo(b[0], b[1] - 1.2); ctx.quadraticCurveTo(a[0], a[1] - 0.6, a[0] - m * 6.5, a[1] + 4.6); ctx.quadraticCurveTo(a[0] - m * 0.5, a[1] + 2.2, b[0], b[1] + 1.4); ctx.closePath(); ctx.fill(); }
    // double-eyelid crease
    ctx.strokeStyle = pal.crease; ctx.lineWidth = 2.1; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(c0[0], c0[1]); ctx.quadraticCurveTo(c1[0], c1[1], c2[0], c2[1]); ctx.stroke();
    // the lower lid, faint along its whole length (it holds the white in), then the lash line of its outer part + tiny lashes
    ctx.strokeStyle = pal.lowerLash; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.34;
    ctx.beginPath(); for (let i = 15; i <= n - 2; i++) { const p = L[i]; if (i > 15) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); } ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = pal.lowerLash; ctx.lineWidth = 2.4;
    ctx.beginPath(); for (let i = 1; i <= 17; i++) { const p = L[i]; if (i > 1) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); } ctx.stroke();
    ctx.lineWidth = 1.7;
    for (const [k, dx, dy] of [[5, 5, 5], [9, 4, 6], [13, 2, 6]]) { const lp = L[k]; ctx.beginPath(); ctx.moveTo(lp[0], lp[1]); ctx.lineTo(lp[0] + m * dx, lp[1] + dy); ctx.stroke(); }
    // tear-bag: faint warm line under the eye
    ctx.strokeStyle = pal.underEye; ctx.lineWidth = 2.2;
    ctx.beginPath(); for (let i = 6; i <= 30; i++) { const p = L[i]; if (i > 6) ctx.lineTo(p[0], p[1] + 8.5); else ctx.moveTo(p[0], p[1] + 8.5); } ctx.stroke();
  } else {
    ctx.strokeStyle = pal.lash; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (const t of [0.5, 0.64, 0.78, 0.9]) { const p = U[Math.round(t * n)]; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + m * 5, p[1] + 8); ctx.stroke(); }
  }
}
// The iris alone, centred in a square tile (S px across, +-IRIS_BOX face units). It is read by three tones and white:
// a deep tone in its upper part, where the pupil sits and melts upward into the shade; the colour itself across the
// middle; and a bright, pale lower half that looks lit from behind — that pale half is what makes the eye seem
// transparent. Depth comes from what lies between: fine fibres running out from the pupil, a soft ring of light round
// it, the darkening toward the rim. Two highlights, pure white. No sparkles and no emblem.
// (The lid's shadow over its top third is laid on by the shader, from the mask, so that it stays with the lid.)
const hexA = (hex, a) => { const h = hex.replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
function drawIrisTile(ctx, S, pal) {
  const k = S / (IRIS_BOX * 2);
  ctx.save(); ctx.scale(k, k);
  const ix = IRIS_BOX, iy = IRIS_BOX, rx = IRIS_RX, ry = IRIS_RY;
  const inEllipseSpace = (fn) => { ctx.save(); ctx.translate(ix, iy); ctx.scale(rx / ry, 1); ctx.translate(-ix, -iy); fn(); ctx.restore(); };
  const deep = pal.irisTop.startsWith('#') ? pal.irisTop : '#160a38', pale = pal.irisBottom.startsWith('#') ? pal.irisBottom : '#ffffff', py = iy - 2.5;
  let g;
  ctx.save();
  ctx.beginPath(); ctx.ellipse(ix, iy, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
  // the three tones, top to bottom: the pale one already holds the lower two fifths
  g = ctx.createLinearGradient(0, iy - ry, 0, iy + ry);
  g.addColorStop(0, pal.irisTop); g.addColorStop(0.2, pal.irisUpper); g.addColorStop(0.43, pal.irisMid); g.addColorStop(0.66, pal.irisLow); g.addColorStop(1, pal.irisBottom);
  ctx.fillStyle = g; ctx.fillRect(ix - rx, iy - ry, rx * 2, ry * 2);
  // light held inside the eye: lifted low in the middle
  inEllipseSpace(() => { g = ctx.createRadialGradient(ix, iy + ry * 0.42, 3, ix, iy + ry * 0.34, ry * 0.9); g.addColorStop(0, hexA(pale, 0.5)); g.addColorStop(1, hexA(pale, 0)); ctx.fillStyle = g; ctx.fillRect(ix - ry, iy - ry, ry * 2, ry * 2); });
  // the eye is a ball: its colour deepens toward the rim
  inEllipseSpace(() => { g = ctx.createRadialGradient(ix, iy, ry * 0.52, ix, iy, ry * 1.02); g.addColorStop(0, hexA(deep, 0)); g.addColorStop(0.72, hexA(deep, 0.2)); g.addColorStop(1, hexA(deep, 0.7)); ctx.fillStyle = g; ctx.fillRect(ix - ry, iy - ry, ry * 2, ry * 1.42); });      // (not along the bottom: there the eye stays bright to its edge)
  // fibres: long pale ones running out from the pupil (they are what gives the colour depth) ...
  ctx.strokeStyle = pal.irisBottom; ctx.lineCap = 'round';
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2 + 0.05 + 0.03 * Math.sin(i * 3.1), inner = 0.44 + 0.07 * (0.5 + 0.5 * Math.sin(i * 2.4)), outerR = 0.84 + 0.09 * (0.5 + 0.5 * Math.sin(i * 1.3));
    ctx.globalAlpha = (0.1 + 0.18 * (0.5 + 0.5 * Math.sin(i * 1.73))) * (0.55 + 0.45 * Math.max(0, Math.sin(a))); ctx.lineWidth = 0.8 + 0.7 * (0.5 + 0.5 * Math.sin(i * 0.91));
    ctx.beginPath(); ctx.moveTo(ix + Math.cos(a) * rx * inner, py + Math.sin(a) * ry * inner);
    ctx.quadraticCurveTo(ix + Math.cos(a + 0.03) * rx * 0.66, py + Math.sin(a + 0.03) * ry * 0.66, ix + Math.cos(a) * rx * outerR, iy + Math.sin(a) * ry * outerR); ctx.stroke();
  }
  // ... and short dark ones close round it
  ctx.strokeStyle = pal.irisRim;
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 + 0.11, o = 0.5 + 0.08 * (0.5 + 0.5 * Math.sin(i * 2.9));
    ctx.globalAlpha = 0.14 + 0.14 * (0.5 + 0.5 * Math.sin(i * 1.37)); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(ix + Math.cos(a) * rx * 0.33, py + Math.sin(a) * ry * 0.33); ctx.lineTo(ix + Math.cos(a) * rx * o, py + Math.sin(a) * ry * o); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // a soft ring of light round the pupil
  g = ctx.createRadialGradient(ix, py + 2, 11, ix, py + 2, 27);
  g.addColorStop(0, pal.corona || hexA(pale, 0.45)); g.addColorStop(1, hexA(pale, 0));
  ctx.fillStyle = g; ctx.fillRect(ix - rx, iy - ry, rx * 2, ry * 2);
  // the deep tone comes down from the lid and takes the pupil into itself: the pupil has no upper edge
  g = ctx.createLinearGradient(0, iy - ry, 0, py + 4);
  g.addColorStop(0, hexA(deep, 0.85)); g.addColorStop(0.55, hexA(deep, 0.5)); g.addColorStop(1, hexA(deep, 0));
  ctx.fillStyle = g; ctx.fillRect(ix - rx, iy - ry, rx * 2, ry);
  // the pupil: deep, upright, clean along its lower edge
  g = ctx.createRadialGradient(ix, py, 6, ix, py, 16.5);
  g.addColorStop(0, pal.pupil); g.addColorStop(0.88, pal.pupil); g.addColorStop(1, hexA(deep, 0));
  ctx.save(); ctx.translate(ix, py); ctx.scale(0.84, 1.1); ctx.translate(-ix, -py); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ix, py, 17, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  // the light from below: a bright crescent along the lower rim, and under it the paler band of a cel with a hard upper edge
  g = ctx.createRadialGradient(ix, iy + ry * 1.02, 1, ix, iy + ry * 0.8, ry * 0.78);
  g.addColorStop(0, pal.irisGlow); g.addColorStop(0.6, hexA(pale, 0.55)); g.addColorStop(1, hexA(pale, 0));
  ctx.fillStyle = g; ctx.fillRect(ix - rx, iy, rx * 2, ry);
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.beginPath(); ctx.ellipse(ix, iy + ry * 1.28, rx * 1.12, ry * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  // rim: a soft band of the deep tone inside it, then the line
  g = ctx.createLinearGradient(0, iy - ry, 0, iy + ry); g.addColorStop(0, pal.irisRim); g.addColorStop(0.62, pal.irisRim); g.addColorStop(1, pal.irisMid);      // dark above and at the sides, the colour itself below
  ctx.lineWidth = 8; ctx.strokeStyle = g; ctx.globalAlpha = 0.26;
  ctx.beginPath(); ctx.ellipse(ix, iy, rx - 3.4, ry - 3.4, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.ellipse(ix, iy, rx - 1.3, ry - 1.3, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  // highlights: pure white, so the shader can keep them clear of the lid shadow. One high on the side the light comes
  // from, lying across the edge of the pupil; a small one beside it; and its answer, small and low on the other side.
  ctx.fillStyle = '#ffffff';
  const highlight = pal.highlightScale || 1;
  ctx.save(); ctx.translate(ix - 12.5, iy - 17); ctx.rotate(-0.5); ctx.beginPath(); ctx.ellipse(0, 0, 10 * highlight, 6.8 * highlight, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.ellipse(ix - 0.5, iy - 25.5, 2.6 * highlight, 2.1 * highlight, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(ix + 14, iy + 16, 4.0, 3.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawHappyEye(ctx, cx, cy, m, pal) {
  ctx.strokeStyle = pal.lash; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - m * 58, cy + 12); ctx.quadraticCurveTo(cx + m * 2, cy - 34, cx + m * 64, cy + 6); ctx.stroke();
  ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.moveTo(cx + m * 62, cy + 5); ctx.lineTo(cx + m * 77, cy - 5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + m * 50, cy - 6); ctx.lineTo(cx + m * 63, cy - 18); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + m * 36, cy - 14); ctx.lineTo(cx + m * 46, cy - 27); ctx.stroke();
  const g = ctx.createRadialGradient(cx + m * 66, cy + 12, 2, cx + m * 66, cy + 12, 28); g.addColorStop(0, pal.cornerBlush); g.addColorStop(1, 'rgba(255,92,116,0)'); ctx.fillStyle = g; ctx.fillRect(cx - 100, cy - 20, 200, 64);
}
function drawBrow(ctx, cx, cy, m, o, pal) {
  const ti = o.tilt || 0, ra = o.raise || 0;
  const p0 = [cx - m * 52, cy - 72 - ra + ti * 10], p1 = [cx + m * 8, cy - 88 - ra - ti * 1], p2 = [cx + m * 68, cy - 74 - ra - ti * 6];
  ctx.fillStyle = pal.brow;
  ctx.beginPath();
  ctx.moveTo(p0[0], p0[1] - 2.4); ctx.quadraticCurveTo(p1[0], p1[1] - 4.6, p2[0], p2[1]); ctx.quadraticCurveTo(p1[0], p1[1] + 2.4, p0[0], p0[1] + 2.8);
  ctx.closePath(); ctx.fill();
}

const E = (open, extra) => Object.assign({ open }, extra || {});
const EYE_STATES = [
  /* open */ { l: E(1) },
  /* half */ { l: E(0.5) },
  /* closed */ { l: E(0) },
  /* sharp */ { l: E(0.88, { sharp: 1, irisScale: 0.95 }), brow: { tilt: 1 } },
  /* sharpHalf */ { l: E(0.45, { sharp: 1 }), brow: { tilt: 1 } },
  /* happy */ { l: { happy: true }, brow: { raise: 4 }, blush: true },
  /* wink */ { l: E(1, { lower: 0.3 }), r: { happy: true }, brow: { raise: 3 }, blush: true },
  /* hurt */ { l: E(0), r: E(0.55, { sharp: 0.4 }), brow: { tilt: -1, raise: 3 } },
  /* wide */ { l: E(1.1, { irisScale: 0.88 }), brow: { raise: 8 } },
  /* smile */ { l: E(0.92, { lower: 0.55 }), brow: { raise: 3 }, blush: 0.5 },
];

// iris placement per state: [drop (m), scale] for the x<0 eye, then the x>0 eye
export const EYE_IRIS = EYE_STATES.map((st) => {
  const f = (o) => (o.happy ? [0, 1] : [((1 - o.open) * 8 + (o.lookY || 0)) / UPM, o.irisScale || 1]);
  return [...f(st.l), ...f(st.r || st.l)];
});

// Mask tile for one eye state. R: where the eye is open (the iris shows only there), G: shadow of the upper lid
// falling into the eye, B: lashes and brows as plain ink (drawn faintly over the fringe, so hair never hides the expression).
function drawMaskTile(ctx, ox, oy, tw, th, st) {
  const k = tw / (EYE_DESIGN[2] * UPM);
  const X = (xm) => (xm - EYE_DESIGN[0]) * UPM, Y = (ym) => (EYE_DESIGN[1] + EYE_DESIGN[3] - ym) * UPM;
  const exL = X(-0.0365), exR = X(0.0365), ey = Y(1.6105);
  const eyes = [[exL, -1, st.l], [exR, 1, st.r || st.l]];
  ctx.save();
  ctx.translate(ox, oy); ctx.beginPath(); ctx.rect(0, 0, tw, th); ctx.clip();
  ctx.scale(k, k);
  const ink = { brow: '#0000ff', lash: '#0000ff', cornerBlush: 'rgba(0,0,0,0)' };
  ctx.fillStyle = '#0000ff';
  for (const [ex, m, o] of eyes) {
    if (o.happy) drawHappyEye(ctx, ex, ey, m, ink);
    else { ctx.fillStyle = '#0000ff'; lashPath(ctx, eyeCurves(ex, ey, m, o), m); ctx.fill(); }
    drawBrow(ctx, ex, ey, m, st.brow || {}, ink);
  }
  ctx.restore();
  const img = ctx.getImageData(ox, oy, tw, th), d = img.data;
  const yAt = (P, x) => { for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; if ((x - a[0]) * (x - b[0]) <= 0 && a[0] !== b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return null; };
  const cl = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const ER = 1.3, AA = 1.2 / k;   // inset from the lid lines, and edge softness (face units)
  for (const [ex, m, o] of eyes) {
    if (o.happy || !(o.open > 0.12)) continue;
    const C = eyeCurves(ex, ey, m, o), U = C.U, L = C.L, n = C.n;
    const xa = Math.min(U[0][0], U[n][0]), xb = Math.max(U[0][0], U[n][0]);
    for (let px = Math.max(0, Math.floor(xa * k)); px <= Math.min(tw - 1, Math.ceil(xb * k)); px++) {
      const xu = (px + 0.5) / k, yU = yAt(U, xu), yL = yAt(L, xu);
      if (yU === null || yL === null || yL - yU < 0.5) continue;
      for (let py = Math.max(0, Math.floor(yU * k) - 2); py <= Math.min(th - 1, Math.ceil(yL * k) + 2); py++) {
        const yu = (py + 0.5) / k;
        const r = cl((yu - yU - ER) / AA + 0.5) * cl((yL - ER - yu) / AA + 0.5);
        const dd = (yu - yU) / 46;
        const g = dd < 0 ? 1 : dd < 0.55 ? 1 - (dd / 0.55) * 0.59 : dd < 1 ? 0.41 * (1 - (dd - 0.55) / 0.45) : 0;
        const i4 = (py * tw + px) * 4;
        d[i4] = Math.round(r * 255); d[i4 + 1] = Math.round(g * 255);
      }
    }
  }
  ctx.putImageData(img, ox, oy);
}

function drawEyeTile(ctx, ox, oy, tw, th, st, pal) {
  const k = tw / (EYE_DESIGN[2] * UPM); // tile px per face unit
  ctx.save();
  ctx.translate(ox, oy); ctx.beginPath(); ctx.rect(0, 0, tw, th); ctx.clip();
  ctx.scale(k, k);
  const X = (xm) => (xm - EYE_DESIGN[0]) * UPM, Y = (ym) => (EYE_DESIGN[1] + EYE_DESIGN[3] - ym) * UPM;
  const W = EYE_DESIGN[2] * UPM;
  const exL = X(-0.0365), exR = X(0.0365), ey = Y(1.6105);
  let g;
  // cheeks (blushK: how much of the colour — 0 none … 1 as first drawn … 1.9 the customiser's 普通 … 2.8 deep)
  const bk = pal.blushK === undefined ? 1 : Math.max(0, +pal.blushK || 0);
  const fadeCss = (css, k) => String(css).replace(/rgba\(([^)]+),\s*([\d.]+)\)/, (m, rgb, al) => `rgba(${rgb},${Math.min(0.9, al * k).toFixed(3)})`);
  if (bk > 0) for (const bx of [exL - 12, exR + 12]) {
    g = ctx.createRadialGradient(bx, 0, 2, bx, 0, 58);
    g.addColorStop(0, bk === 1 ? pal.blush : fadeCss(pal.blush, bk)); g.addColorStop(0.6, `rgba(255,112,132,${(0.12 * Math.min(3, bk)).toFixed(3)})`); g.addColorStop(1, 'rgba(255,112,132,0)');
    ctx.save(); ctx.translate(0, ey + 58); ctx.scale(1, 0.52); ctx.fillStyle = g; ctx.fillRect(bx - 64, -64, 128, 128); ctx.restore();
  }
  if (st.blush) {
    ctx.strokeStyle = pal.blushLine; ctx.lineWidth = 2.1; ctx.lineCap = 'round'; ctx.globalAlpha = st.blush === true ? 1 : st.blush;
    for (const bx of [exL - 14, exR + 14]) for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(bx + i * 9 + 4, ey + 49); ctx.lineTo(bx + i * 9 - 4, ey + 63); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  const L = st.l, R = st.r || st.l;
  if (L.happy) drawHappyEye(ctx, exL, ey, -1, pal); else drawEye(ctx, exL, ey, -1, L, pal);
  if (R.happy) drawHappyEye(ctx, exR, ey, 1, pal); else drawEye(ctx, exR, ey, 1, R, pal);
  drawBrow(ctx, exL, ey, -1, st.brow || {}, pal);
  drawBrow(ctx, exR, ey, 1, st.brow || {}, pal);
  // beauty mark under her left eye
  ctx.fillStyle = pal.mole; ctx.beginPath(); ctx.arc(exR + 44, ey + 50, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawMouthTile(ctx, ox, oy, tw, th, kind, pal) {
  const k = tw / (MOUTH_DESIGN[2] * UPM);
  ctx.save();
  ctx.translate(ox, oy); ctx.beginPath(); ctx.rect(0, 0, tw, th); ctx.clip();
  ctx.scale(k, k);
  const X = (xm) => (xm - MOUTH_DESIGN[0]) * UPM, Y = (ym) => (MOUTH_DESIGN[1] + MOUTH_DESIGN[3] - ym) * UPM;
  // nose: a tiny shadow tick and a soft highlight
  ctx.lineCap = 'round';
  ctx.strokeStyle = pal.nose; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(X(0.0022), Y(1.5822)); ctx.quadraticCurveTo(X(0.0042), Y(1.5788), X(0.0016), Y(1.5772)); ctx.stroke();
  ctx.fillStyle = pal.noseHi; ctx.beginPath(); ctx.ellipse(X(-0.0012), Y(1.5822), 2.0, 1.5, 0, 0, Math.PI * 2); ctx.fill();
  const cx = X(0), cy = Y(1.5545);
  const lipTint = (yy, w = 14, h = 6.5) => { const g = ctx.createRadialGradient(cx, yy, 1, cx, yy, w + 2); g.addColorStop(0, pal.lip); g.addColorStop(1, 'rgba(240,108,132,0)'); ctx.save(); ctx.translate(cx, yy); ctx.scale(1, h / w); ctx.translate(-cx, -yy); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, yy, w + 2, 0, Math.PI * 2); ctx.fill(); ctx.restore(); };
  const gloss = (yy) => { ctx.fillStyle = pal.lipHi; ctx.beginPath(); ctx.ellipse(cx - 3.5, yy, 3.4, 1.4, -0.1, 0, Math.PI * 2); ctx.fill(); };
  ctx.strokeStyle = pal.mouthLine;
  if (kind === 'neutral' || kind === 'soft' || kind === 'firm' || kind === 'smile') {
    const w = kind === 'firm' ? 14 : kind === 'smile' ? 21 : kind === 'soft' ? 18 : 16;
    const c = kind === 'firm' ? -0.6 : kind === 'smile' ? 8 : kind === 'soft' ? 5.5 : 3.2;
    lipTint(cy + 7, 14, 6.5);
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(cx - w, cy - c * 0.42); ctx.quadraticCurveTo(cx, cy + c, cx + w, cy - c * 0.42); ctx.stroke();
    if (kind === 'soft' || kind === 'smile') { ctx.lineWidth = 1.9; for (const s of [1, -1]) { ctx.beginPath(); ctx.moveTo(cx + s * (w + 2.5), cy - c * 0.42 - 3.5); ctx.lineTo(cx + s * (w - 0.5), cy - c * 0.42 + 0.5); ctx.stroke(); } }
    gloss(cy + 8);
  } else if (kind === 'cat') {
    lipTint(cy + 7, 13, 6);
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(cx - 17, cy - 3); ctx.quadraticCurveTo(cx - 9, cy + 7, cx, cy - 0.5); ctx.quadraticCurveTo(cx + 9, cy + 7, cx + 17, cy - 3); ctx.stroke();
    gloss(cy + 8.5);
  } else if (kind === 'grin') {
    const w = 19, hh = 15;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(cx - w, cy - 3); ctx.quadraticCurveTo(cx, cy + 1, cx + w, cy - 3); ctx.quadraticCurveTo(cx + w * 0.8, cy + hh, cx, cy + hh + 1); ctx.quadraticCurveTo(cx - w * 0.8, cy + hh, cx - w, cy - 3); ctx.closePath();
    const g = ctx.createLinearGradient(0, cy - 3, 0, cy + hh); g.addColorStop(0, pal.mouthIn); g.addColorStop(1, pal.mouthIn2);
    ctx.fillStyle = g; ctx.fill(); ctx.clip();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(cx - w, cy - 5); ctx.quadraticCurveTo(cx, cy + 3.5, cx + w, cy - 5); ctx.lineTo(cx + w, cy - 10); ctx.lineTo(cx - w, cy - 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.tongue; ctx.beginPath(); ctx.ellipse(cx, cy + hh + 3, w * 0.6, hh * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.moveTo(cx - w, cy - 3); ctx.quadraticCurveTo(cx, cy + 1, cx + w, cy - 3); ctx.quadraticCurveTo(cx + w * 0.8, cy + hh, cx, cy + hh + 1); ctx.quadraticCurveTo(cx - w * 0.8, cy + hh, cx - w, cy - 3); ctx.stroke();
    ctx.lineWidth = 1.9; for (const s of [1, -1]) { ctx.beginPath(); ctx.moveTo(cx + s * (w + 3), cy - 7); ctx.lineTo(cx + s * w, cy - 3); ctx.stroke(); }
  } else {
    // open shapes: a shout, and the three small ones speech cycles through
    const w = kind === 'shout' ? 17 : kind === 'oh' ? 6.5 : kind === 'ee' ? 12.5 : 10, hh = kind === 'shout' ? 20 : kind === 'oh' ? 9.5 : kind === 'ee' ? 6 : 10;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(cx - w, cy - 2); ctx.quadraticCurveTo(cx, cy - 6, cx + w, cy - 2); ctx.quadraticCurveTo(cx + w * 0.75, cy + hh, cx, cy + hh + 1); ctx.quadraticCurveTo(cx - w * 0.75, cy + hh, cx - w, cy - 2); ctx.closePath();
    const g = ctx.createLinearGradient(0, cy - 4, 0, cy + hh); g.addColorStop(0, pal.mouthIn); g.addColorStop(1, pal.mouthIn2);
    ctx.fillStyle = g; ctx.fill(); ctx.clip();
    if (kind === 'shout') { ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - w, cy - 8, w * 2, 7.5); }
    if (kind === 'ee') { ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - w, cy - 8, w * 2, 6.6); }
    ctx.fillStyle = pal.tongue; ctx.beginPath(); ctx.ellipse(cx, cy + hh + 2, w * 0.62, hh * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.moveTo(cx - w, cy - 2); ctx.quadraticCurveTo(cx, cy - 6, cx + w, cy - 2); ctx.quadraticCurveTo(cx + w * 0.75, cy + hh, cx, cy + hh + 1); ctx.quadraticCurveTo(cx - w * 0.75, cy + hh, cx - w, cy - 2); ctx.stroke();
  }
  ctx.restore();
}

function finish(c) {
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 4;
  tex.premultiplyAlpha = true; tex.needsUpdate = true;
  return tex;
}

function finishData(c) {
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}
// res: eye tile width in px (1024 = full, 512 = light)
export function makeFaceAtlas(pal = defaultFacePalette(), res = 1024, maxEdge = 2048) {
  EYE_TILT = pal.eyeTilt || 0;
  EYE_HEIGHT = pal.eyeHeight || 1;
  // Keep every atlas within a 2048 px edge, including the five eye rows (4096 for a face that is seen close on a device
  // that has it: the eye band is then 1024 px across instead of 648, and the lashes stay drawn lines in a close-up).
  const maxTile = Math.floor((maxEdge / EYE_ROWS / 8) / (EYE_DESIGN[3] / EYE_DESIGN[2])) * 8;
  const tw = Math.min(res, maxTile), th = Math.round(tw * EYE_DESIGN[3] / EYE_DESIGN[2] / 8) * 8;
  const ec = document.createElement('canvas'); ec.width = tw * EYE_COLS; ec.height = th * EYE_ROWS;
  const ex = ec.getContext('2d');
  EYE_STATES.forEach((st, i) => drawEyeTile(ex, (i % EYE_COLS) * tw, Math.floor(i / EYE_COLS) * th, tw, th, st, pal));
  // mask atlas at half resolution, same layout
  const kw = tw / 2, kh = th / 2;
  const kc = document.createElement('canvas'); kc.width = kw * EYE_COLS; kc.height = kh * EYE_ROWS;
  const kx = kc.getContext('2d', { willReadFrequently: true });
  kx.fillStyle = '#000000'; kx.fillRect(0, 0, kc.width, kc.height);
  EYE_STATES.forEach((st, i) => drawMaskTile(kx, (i % EYE_COLS) * kw, Math.floor(i / EYE_COLS) * kh, kw, kh, st));
  // the iris
  const is = maxEdge > 2048 && res >= 1024 ? 768 : res >= 1024 ? 512 : 256;
  // two tiles side by side: the x<0 eye (her right), then the x>0 eye (her left) — the same unless the look gives her odd eyes
  const ic = document.createElement('canvas'); ic.width = is * 2; ic.height = is;
  { const ix = ic.getContext('2d'); drawIrisTile(ix, is, pal); ix.save(); ix.translate(is, 0); drawIrisTile(ix, is, pal.irisAlt ? Object.assign({}, pal, pal.irisAlt) : pal); ix.restore(); }
  const mw = res / 2, mh = mw / 2;
  const mc = document.createElement('canvas'); mc.width = mw * MOUTH_COLS; mc.height = mh * MOUTH_ROWS;
  const mx = mc.getContext('2d');
  Object.keys(MOUTHS).forEach((kname, i) => drawMouthTile(mx, (i % MOUTH_COLS) * mw, Math.floor(i / MOUTH_COLS) * mh, mw, mh, kname, pal));
  return { eyes: finish(ec), mouth: finish(mc), mask: finishData(kc), iris: finish(ic), eyeCanvas: ec, mouthCanvas: mc, maskCanvas: kc, irisCanvas: ic };
}
