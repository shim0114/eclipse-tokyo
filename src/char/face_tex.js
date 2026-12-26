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
const IRIS_RX = 36.5, IRIS_RY = 39.5, IRIS_BOX = 45;       // face units; the iris tile spans +-IRIS_BOX about the iris centre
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
    lash: '#211529', lashTip: '#642c45', crease: 'rgba(176,100,112,0.65)', lowerLash: 'rgba(76,38,62,0.87)', underEye: 'rgba(226,140,152,0.4)',
    brow: 'rgba(58,44,84,0.92)', cornerBlush: 'rgba(235,92,128,0.23)',
    lip: 'rgba(240,108,132,0.65)', lipHi: 'rgba(255,248,245,0.92)', mouthLine: '#863348', mouthIn: '#8c2a3e', mouthIn2: '#c2485a', tongue: '#f6909e',
    blush: 'rgba(255,112,132,0.3)', blushLine: 'rgba(255,104,128,0.6)', nose: 'rgba(206,120,122,0.8)', noseHi: 'rgba(255,255,255,0.75)', mole: '#3b2132', bangShadow: 'rgba(210,146,160,0.55)',
  };
}

function bez(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
}
const sampleBez = (P, n = 36) => { const a = []; for (let i = 0; i <= n; i++) a.push(bez(P[0], P[1], P[2], P[3], i / n)); return a; };
const lerp = (a, b, t) => a + (b - a) * t;

// A glaze with an oriented elliptical falloff, in face units. Kept in the atlas so
// there are no extra skin passes or per-frame texture changes.
function glaze(ctx, x, y, rx, ry, angle, colour, opacity = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle); ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, colour);
  g.addColorStop(1, colour.startsWith('#') ? hexA(colour, 0) : colour.replace(/,[^,]*\)$/, ',0)'));
  ctx.globalAlpha *= opacity;
  ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
}

// Both left and right curves are sampled in drawing order, which means
// the x coordinate may be increasing or decreasing.
function lidY(points, x) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if ((x - a[0]) * (x - b[0]) <= 0 && a[0] !== b[0])
      return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
  }
  return null;
}

// A broad arch over Tsubaki's iris. Its peak sits just outside the pupil,
// leaving her low, trailing outer corner and fine lash width intact.
function camelliaLids(o, pal) {
  const [x1,y1,x2,y2,low1,low2] = pal.lid;
  const trace = (a,b,c,d,e,f,g) => sampleBez([a,b,c,d],18).concat(sampleBez([d,e,f,g],18).slice(1));
  const combat = pal.stare[0], spread = Math.max(combat, o.open);
  const v = (.99 - spread) * 18;
  const inner = [-64,9], outer = [67,-2+v];
  const up = trace(inner,[x1,y1+v],[-23,-37+v],[5,-37+v],[30,-37+v],[x2,y2+v],outer);
  const lo = trace(outer,[62,low1],[42,29],[16,30],[-14,31],[-40,low2],inner);
  if (o.open >= combat) return [up, lo];

  // The phase change holds a half blink. Its two lids meet at the same
  // point as the automatic blink in controlEyeUV, with fixed canthi.
  const shut = 1 - o.open / combat;
  const close = (edge, other, travel) => edge.map(([x,y]) => [x, lerp(y, lidY(other,x), travel * shut)]);
  return [close(up,lo,.89), close(lo,up,.11)];
}

// lid curves of one eye in canvas units: +x = outer side (mirrored by m), y down
// The two upper controls set the shape of the lid as it opens. The same
// path is used for paint, stencil, moving iris and the blink lookup.
const baseLid=[-44,-60,30,-66,34,38,1,25,16];
function eyeCurves(cx, cy, m, o, pal) {
  const open = o.open * (pal.eyeHeight||1), sharp = o.sharp || 0, low = o.lower || 0;
  const lid = pal.lid || baseLid, camellia = pal.persona === 'crimson';
  const [x1,y1,x2,y2,low1,low2,weight]=lid;
  const T = (p) => [cx + m * p[0], cy + p[1]];
  let up, lo;
  if (camellia) {
    [up,lo] = camelliaLids(o,pal);
  } else {
    const tilt = pal.eyeTilt || 0;
    const I = [-62, 12 + sharp * 2 + tilt * 3], O = [66, -6 - sharp * 4 - tilt * 8];
    up = sampleBez([I, [x1, lerp(24,y1,open) + sharp * 10], [x2, lerp(22,y2,open) + sharp * 3], O]);
    lo = sampleBez([O, [50, low1 - low * 16], [-28, low2 - low * 16], I]);
  }
  const U = up.map(T), L = lo.map(T);
  const n = U.length - 1;
  // outer edge of the upper lash band (variable thickness)
  const outer = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = U[Math.max(0, i - 1)], b = U[Math.min(n, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    if (ny > 0) { nx = -nx; ny = -ny; }
    const th = weight*(1.3 + 9.3 * Math.pow(Math.sin(t * Math.PI * 0.62), 1.55) + 3.4 * t * t);
    outer.push([U[i][0] + nx * th, U[i][1] + ny * th]);
  }
  return { U, L, n, T, outer, open, sharp, low, lid, camellia };
}
function lashPath(ctx, C, m) {
  const { U, n, outer, sharp } = C, oc = U[n];
  ctx.beginPath();
  U.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  // Wing wraps the corner before flicking back to the lash band.
  if (C.camellia) {
    ctx.quadraticCurveTo(oc[0]+m*9, oc[1]+5, oc[0]+m*C.lid[7], oc[1]-C.lid[8]);
    ctx.quadraticCurveTo(oc[0]+m*16, oc[1]-4, outer[n][0], outer[n][1]);
  } else {
    ctx.bezierCurveTo(oc[0] + m * 6, oc[1] + 5, oc[0] + m * 18, oc[1] + 1, oc[0] + m * C.lid[7], oc[1] - C.lid[8] - sharp * 4);
    ctx.quadraticCurveTo(oc[0] + m * 15, oc[1] - 8, outer[n][0], outer[n][1]);
  }
  for (let i = n; i >= 0; i--) ctx.lineTo(outer[i][0], outer[i][1]);
  ctx.closePath();
}
// One eye without its iris: white, lid shading, lashes, crease.
function drawEye(ctx, cx, cy, m, o, pal) {
  const C = eyeCurves(cx, cy, m, o, pal);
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
  // Follow the upper lash instead of painting a high fixed arc above
  // the shallower eyes. Leave a narrow tapered gap at both corners.
  const fold = pal.foldGap && outer.slice(5,n-4).map(([x,y], i) => {
    const t = i / (n - 10);
    return [x, y - pal.foldGap * (.42 + .58 * Math.sin(Math.PI*t))];
  });
  const c0 = T([-52, lerp(2, -31, open) + sharp * 5]);
  const c1 = T([-10, lerp(-21, -92, open) + sharp * 8]);
  const c2 = T([53, lerp(-13, -47, open) + sharp * 2]);
  const oc = U[n];
  glaze(ctx, oc[0], oc[1] + 7, 34, 26, -m * .35, pal.cornerBlush);
  if (open > 0.12) {
    ctx.save();
    ctx.beginPath();
    U.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    if (fold) {
      for (let i=fold.length-1; i>=0; i--) ctx.lineTo(...fold[i]);
      ctx.globalAlpha *= .53;
    } else {
      ctx.quadraticCurveTo(oc[0] + m * 10, oc[1] - 26, c2[0], c2[1]);
      ctx.quadraticCurveTo(c1[0], c1[1], c0[0], c0[1]);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, cy - 70, 0, cy - 20);
    g.addColorStop(0, pal.lidTint0); g.addColorStop(1, pal.lidTint1);
    ctx.fillStyle = g; ctx.fill(); ctx.clip();
    glaze(ctx, cx + m * 51, cy - 23, 43, 20, m * .37, '#a53c64', .36);
    glaze(ctx, cx - m * 18, cy - 48, 27, 9, -m * .23, '#fff2e1', .7);
    ctx.restore();
  }
  // upper lash band with variable thickness and warm tips
  const lg = ctx.createLinearGradient(cx - m * 62, 0, cx + m * 84, 0);
  lg.addColorStop(0, pal.lash); lg.addColorStop(0.72, pal.lash); lg.addColorStop(1, pal.lashTip);
  ctx.fillStyle = lg;
  lashPath(ctx, C, m); ctx.fill();
  // Swept tufts rise from the band. Stroke length and curvature vary along
  // the lash line, with the strongest silhouette at the outer third.
  const tuft = (k, dx, dy, w) => {
    const [x, y] = outer[k];
    ctx.beginPath(); ctx.moveTo(x - m * w, y + 3.5);
    ctx.quadraticCurveTo(x + m * dx * .7, y - dy * .18, x + m * dx, y - dy);
    ctx.quadraticCurveTo(x + m * dx * .66, y + 1, x + m * w, y + 4);
    ctx.closePath(); ctx.fill();
  };
  if (open > 0.12) {
    if(pal.persona==='kaguya'){
      tuft(17,3,2.3,1.45);tuft(22,6,4.3,2.6);tuft(25,9,6.4,3.2);
      tuft(27,15,8.6,4.5);tuft(28,13,5.4,2.4);tuft(31,17,6,4.6);
    }else if(pal.persona==='naval'){
      tuft(24,7,3,1.6);tuft(28,11,4,2.6);tuft(31,19,5,3.8);
      // A narrow sweep of beni follows the outer corner.
      const [x,y]=U[n];
      ctx.fillStyle='#a12b46';ctx.beginPath();ctx.moveTo(x,y);
      ctx.quadraticCurveTo(x+m*11,y+1,x+m*28,y-10);
      ctx.quadraticCurveTo(x+m*14,y+8,x-m*8,y+5);ctx.fill();
      ctx.fillStyle=lg;
    }else if(pal.persona==='crimson'){
      tuft(26,10,4,1.9); tuft(30,18,6,3); tuft(33,20,4,2.6);
      const [x,y] = U[n];
      ctx.fillStyle = '#982136'; ctx.beginPath(); ctx.moveTo(x+3*m,y-4);
      ctx.quadraticCurveTo(x+10*m,y+1,x+26*m,y-4);
      ctx.quadraticCurveTo(x+6*m,y+6,x-7*m,y+9); ctx.fill();
      ctx.fillStyle = lg;
    }else if(pal.persona==='obsidian'){
      tuft(19,5,3,1.3); tuft(23,8,5,1.7); tuft(26,11,6,2.4);
      tuft(29,13,8,2.6); tuft(32,17,5,3.3);
    }else if(pal.lashLight){
      tuft(16,4,3,1.5);tuft(21,7,5,2);tuft(24,11,7,3);
      tuft(27,17,10,4.3);tuft(29,15,6,2.2);tuft(31,21,8,5.2);tuft(33,15,2,2.1);
    }else{
    tuft(15, 3, 5, 1.6); tuft(21, 6, 7, 2.3); tuft(23, 10, 11, 3.5);
    tuft(26, 13, 11, 2.2); tuft(27, 18, 14, 5.3); tuft(30, 15, 8, 3.8);
    tuft(32, 17, 9, 5); tuft(33, 19, 6, 2.8);
    }
    // Light catches the inner edge of a few clumps.
    ctx.save(); lashPath(ctx, C, m); ctx.clip();
    for (const [j, w, a] of [[14, 12, .29], [21, 7, .42], [23, 3, .5], [29, 12, .24]]) {
      const [x, y] = outer[j], q = outer[j - 1];
      glaze(ctx, x, y + 4, w, 3, Math.atan2(y - q[1], x - q[0]), '#d39cbf', a);
    }
    if(pal.persona==='kaguya'||pal.lashLight){
      // A cool sliver at the lash roots contrasts with the warm outer wing.
      ctx.lineCap='round';ctx.strokeStyle=pal.lashLight||'rgba(178,182,251,.48)';ctx.lineWidth=1.38;
      ctx.beginPath();
      for(let k=11;k<=19;k++){
        const [x,y]=U[k]; if(k===11)ctx.moveTo(x,y-1.55);else ctx.lineTo(x,y-1.55);
      }
      ctx.stroke();
    }
    ctx.restore();
    { const a = U[0], b = U[2]; ctx.beginPath(); ctx.moveTo(b[0], b[1] - 1.2); ctx.quadraticCurveTo(a[0], a[1] - 0.6, a[0] - m * 6.5, a[1] + 4.6); ctx.quadraticCurveTo(a[0] - m * 0.5, a[1] + 2.2, b[0], b[1] + 1.4); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = pal.crease; ctx.beginPath();
    if (fold) {
      ctx.moveTo(...fold[0]);
      for (let i=1; i<fold.length; i++) ctx.lineTo(...fold[i]);
      for (let i=fold.length-2; i>=0; i--) {
        const [x,y] = fold[i];
        ctx.lineTo(x,y+1.35*Math.sin(Math.PI*i/(fold.length-1)));
      }
    } else {
      ctx.moveTo(...c0);
      ctx.quadraticCurveTo(...c1, ...c2);
      ctx.quadraticCurveTo(c1[0] - m * 1.4, c1[1] + 4, ...c0);
    }
    ctx.fill();
    // Soft lower waterline, with very short tapered lashes only at the outer corner.
    const line = (a, b, dy, ink, width, alpha) => {
      ctx.globalAlpha = alpha; ctx.lineWidth = width; ctx.strokeStyle = ink; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = a; i <= b; i++) {
        const [x, y] = L[i]; if (i === a) ctx.moveTo(x, y + dy); else ctx.lineTo(x, y + dy);
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    };
    line(13, 34, 0, pal.lowerLash, 1.6, .3);
    line(0, 13, 0, pal.lowerLash, 2.5, .96);
    line(10, 16, 2.8, '#fff8e1', 1.7, .92);
    line(17, 22, 2.8, '#fff9e7', 1.4, .7);
    line(5, 24, 8.4, pal.underEye, 2, .7);
    ctx.fillStyle = pal.lowerLash;
    for (const [k, dx, dy] of [[2, 10, 2], [4, 9, 4], [7, 6, 5], [8, 4, 4], [12, 3, 5]]) {
      const [x, y] = L[k];
      ctx.beginPath(); ctx.moveTo(x - m * 2, y + .5); ctx.quadraticCurveTo(x, y + dy * .6, x + m * dx, y + dy);
      ctx.quadraticCurveTo(x + m * 2.6, y + .5, x + m * 2, y - 1.5); ctx.fill();
    }
  } else {
    ctx.fillStyle = lg;
    const swept=pal.persona==='kaguya';
    for (const [k, dx, dy] of (swept ? [[22,6,4],[25,7,5],[28,12,6],[30,9,3],[34,14,2]] :
      [[21, 4, 6], [25, 6, 8], [28, 9, 9], [30, 10, 6], [34, 14, 5]])) {
      const [x, y] = U[k];
      ctx.beginPath(); ctx.moveTo(x - m * 2.5, y - 1.3);
      ctx.quadraticCurveTo(x, y + dy * .78, x + m * dx, y + dy);
      ctx.quadraticCurveTo(x + m * 3.5, y + 2, x + m * 3.5, y - 3); ctx.fill();
    }
  }
}
// The iris alone, centred in a square tile (S px across, +-IRIS_BOX face units). It is read by three tones and white:
// a deep tone in its upper part, where the pupil sits and melts upward into the shade; the colour itself across the
// middle; and a bright, pale lower half that looks lit from behind — that pale half is what makes the eye seem
// transparent. Depth comes from what lies between: fine fibres running out from the pupil, a soft ring of light round
// it, the darkening toward the rim and a broken crescent of refracted light.
// (The lid's shadow over its top third is laid on by the shader, from the mask, so that it stays with the lid.)
const hexA = (hex, a) => { const h = hex.replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
// A small concave four-point reflection, also used for the astral crest.
function sparkle(ctx, x, y, w, h, fill) {
  ctx.save(); ctx.translate(x, y); ctx.scale(w, h);
  ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(0, -1);
  ctx.quadraticCurveTo(.12, -.14, 1, 0);
  ctx.quadraticCurveTo(.12, .14, 0, 1);
  ctx.quadraticCurveTo(-.12, .14, -1, 0);
  ctx.quadraticCurveTo(-.12, -.14, 0, -1);
  ctx.fill(); ctx.restore();
}
// The tall pupil sits beneath a wine-coloured veil. Short radial fibres
// and a narrow coral reflection catch the light along the lower edge.
function drawCamelliaIris(ctx, pal) {
  const rx = IRIS_RX, ry = IRIS_RY;
  ctx.translate(IRIS_BOX, IRIS_BOX + 1);
  ctx.scale(pal.irisScale, pal.irisScale);
  ctx.beginPath(); ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2); ctx.clip();
  const g = ctx.createLinearGradient(0,-ry,0,ry);
  g.addColorStop(0,pal.irisTop); g.addColorStop(.36,pal.irisUpper);
  g.addColorStop(.68,pal.irisMid); g.addColorStop(.88,pal.irisLow); g.addColorStop(1,pal.irisBottom);
  ctx.fillStyle = g; ctx.fillRect(-42,-42,84,84);
  for (let i=0; i<38; i++) {
    ctx.save(); ctx.rotate(i*.165); ctx.fillStyle = i%2 ? '#ff9e8728' : '#3c0d2035';
    ctx.beginPath(); ctx.moveTo(-1,20); ctx.lineTo(Math.cos(i*2)*3,38); ctx.lineTo(1,26);
    ctx.fill(); ctx.restore();
  }
  const veil = ctx.createRadialGradient(0,-5,5,0,-1,31);
  veil.addColorStop(.1,'#20071fd6'); veil.addColorStop(.63,'#310b2830'); veil.addColorStop(1,'#ff2a6200');
  ctx.fillStyle = veil; ctx.fillRect(-42,-42,84,84);
  ctx.strokeStyle = '#ffe4cc75'; ctx.lineWidth = 1.15;
  ctx.beginPath(); ctx.arc(0,-2,31,.55,2.22); ctx.stroke();
  const oval = (x,y,a,b,t,c) => {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.ellipse(x,y,a,b,t,0,Math.PI*2); ctx.fill();
  };
  for (let j=0; j<4; j++) {
    ctx.save(); ctx.translate(0,-4); ctx.rotate(.7*j-.85);
    oval(0,24,1.1,3.7,.39,'#ffcebd59'); ctx.restore();
  }
  oval(0,-6,9,25,0,pal.pupil);
  glaze(ctx,0,25,37,17,0,pal.irisLow,.45);
  oval(-8,19,13,3.5,-.28,'#ff8885');
  oval(-17,-2,6,2.7,-.26,'#fff6df');
  oval(-10,-2,1.8,1.4,0,'#fff');
  ctx.strokeStyle = pal.irisRim; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2); ctx.stroke();
}
function drawIrisTile(ctx, S, pal) {
  const k = S / (IRIS_BOX * 2);
  ctx.save(); ctx.scale(k, k);
  const ix = IRIS_BOX, iy = IRIS_BOX, rx = IRIS_RX, ry = IRIS_RY;
  if (pal.persona === 'crimson') {
    drawCamelliaIris(ctx,pal);
    ctx.restore(); return;
  }
  if (pal.irisScale) {
    ctx.translate(ix, iy); ctx.scale(pal.irisScale, pal.irisScale);
    ctx.translate(-ix, -iy);
  }
  const inEllipseSpace = (fn) => { ctx.save(); ctx.translate(ix, iy); ctx.scale(rx / ry, 1); ctx.translate(-ix, -iy); fn(); ctx.restore(); };
  const deep = pal.irisTop.startsWith('#') ? pal.irisTop : '#160a38', pale = pal.irisBottom.startsWith('#') ? pal.irisBottom : '#ffffff', py = iy - 2.5;
  let g;
  ctx.save();
  ctx.beginPath(); ctx.ellipse(ix, iy, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
  // Leave room for a band of the custom iris colour above the pale crescent.
  g = ctx.createLinearGradient(0, iy - ry, 0, iy + ry);
  g.addColorStop(0, pal.irisTop); g.addColorStop(0.28, pal.irisUpper); g.addColorStop(0.55, pal.irisMid); g.addColorStop(0.82, pal.irisLow); g.addColorStop(1, pal.irisBottom);
  ctx.fillStyle = g; ctx.fillRect(ix - rx, iy - ry, rx * 2, ry * 2);
  // light held inside the eye: lifted low in the middle
  inEllipseSpace(() => { g = ctx.createRadialGradient(ix, iy + ry * 0.42, 3, ix, iy + ry * 0.34, ry * 0.9); g.addColorStop(0, hexA(pale, 0.25)); g.addColorStop(1, hexA(pale, 0)); ctx.fillStyle = g; ctx.fillRect(ix - ry, iy - ry, ry * 2, ry * 2); });
  // the eye is a ball: its colour deepens toward the rim
  inEllipseSpace(() => { g = ctx.createRadialGradient(ix, iy, ry * 0.52, ix, iy, ry * 1.02); g.addColorStop(0, hexA(deep, 0)); g.addColorStop(0.72, hexA(deep, 0.2)); g.addColorStop(1, hexA(deep, 0.7)); ctx.fillStyle = g; ctx.fillRect(ix - ry, iy - ry, ry * 2, ry * 2); });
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
  ctx.save(); ctx.translate(ix, py); ctx.scale(.81 * (pal.pupilWidth || 1), 1.06); ctx.translate(-ix, -py); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ix, py, 17, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  // Colour reflected inside the glass, with a thin dark edge at the pupil.
  ctx.save(); ctx.translate(ix, py); ctx.scale(pal.pupilWidth || 1, 1);
  glaze(ctx, -3, 10, 13, 9, .12, pal.irisMid, .48);
  ctx.strokeStyle = hexA(deep, .59); ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, 0, 12.8, 16.8, 0, .28, 2.97); ctx.stroke();
  // The iris crest moves with the gaze, under the reflections on the cornea.
  if(pal.persona==='astral'){
    // A muted reflection inside the violet pupil, below the white highlights.
    sparkle(ctx,0,1,4.4,7.8,'rgba(175,184,245,.44)');
  }
  if(pal.persona==='obsidian'){
    // An amber edge around a rounder pupil, without a pointed slit.
    glaze(ctx,9,7,3.5,6,-.38,'#ffce7e',.55);
  }
  ctx.restore();
  // the light from below: a bright crescent along the lower rim, and under it the paler band of a cel with a hard upper edge
  g = ctx.createRadialGradient(ix, iy + ry * 1.02, 1, ix, iy + ry * 0.8, ry * 0.78);
  g.addColorStop(0, pal.irisGlow); g.addColorStop(0.6, hexA(pale, 0.22)); g.addColorStop(1, hexA(pale, 0));
  ctx.fillStyle = g; ctx.fillRect(ix - rx, iy, rx * 2, ry);
  // The upper arc appears under the lid. Two reflections further down split
  // across the cornea and the iris, with a different curvature on each plane.
  glaze(ctx, ix + 11, iy - 15, 29, 14, .35, '#a9c6ff', .35);
  glaze(ctx, ix - 19, iy + 19, 23, 10, .75, pal.irisGlow2, .9);
  glaze(ctx, ix + 13, iy + 24, 23, 9, -.45, pal.moon, .39);
  ctx.save(); ctx.translate(ix, iy);
  ctx.beginPath(); ctx.moveTo(-29, 4); ctx.bezierCurveTo(-12, 28, 9, 28, 26, 12);
  ctx.bezierCurveTo(17, 34, -23, 34, -29, 4);
  ctx.fillStyle = hexA(pale, .76); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-12, 10); ctx.quadraticCurveTo(-1, 21, 11, 11);
  ctx.quadraticCurveTo(-1, 25, -12, 10); ctx.fillStyle = pal.irisGlow; ctx.fill();
  // Small facets on the lower rim catch the bounced light.
  for (const [a, w, h, alpha] of [[-.92, 1.4, 4, .66], [-.79, .8, 2, .95], [-.4, 1.2, 2.6, .7], [.33, .8, 4, .62], [.73, 1.6, 3, .95], [.98, .95, 4.8, .54]]) {
    ctx.save(); ctx.rotate(a); ctx.translate(0, 27);
    ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w, 0); ctx.lineTo(0, h); ctx.lineTo(-w, 0);
    ctx.fillStyle = pal.moon; ctx.globalAlpha = alpha; ctx.fill(); ctx.restore();
  }
  ctx.restore();
  // rim: a soft band of the deep tone inside it, then the line
  g = ctx.createLinearGradient(0, iy - ry, 0, iy + ry); g.addColorStop(0, pal.irisRim); g.addColorStop(0.62, pal.irisRim); g.addColorStop(1, pal.irisMid);      // dark above and at the sides, the colour itself below
  ctx.lineWidth = 8; ctx.strokeStyle = g; ctx.globalAlpha = 0.26;
  ctx.beginPath(); ctx.ellipse(ix, iy, rx - 3.4, ry - 3.4, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.ellipse(ix, iy, rx - 1.3, ry - 1.3, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  // Paint both eyes in the same lighting direction. The brightest white
  // survives the moving lid shadow, while the soft bloom stays beneath it.
  const highlight = pal.highlightScale || .94;
  sparkle(ctx, ix - 22, iy + 13, 3.8*highlight, 6.6*highlight, pal.moon);
  glaze(ctx, ix + 16, iy - 11, 16, 3.5, .38, pal.irisGlow2, .51);
  glaze(ctx, ix - 14, iy - 13, 17 * highlight, 15 * highlight, 0, '#ebeeff', .52);
  ctx.fillStyle = '#ffffff';
  for (const [x, y, w, h, tilt] of [[-14, -14, 8.9, 6.0, -.59], [-3, -21, 2.8, 2.2, -.19], [18, 8, 3.4, 2.5, -.52], [23, 3, 1.6, 1.2, -.6]]) {
    ctx.beginPath(); ctx.ellipse(ix + x, iy + y, w * highlight, h * highlight, tilt, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function drawHappyEye(ctx, cx, cy, m, pal) {
  // Keep the curved lash and the outer flick when smiling with closed eyes.
  ctx.save(); ctx.translate(cx, cy); ctx.scale(m, 1);
  glaze(ctx, 58, 10, 36, 20, -.38, pal.cornerBlush);
  ctx.fillStyle = pal.lash;
  ctx.beginPath(); ctx.moveTo(-60, 14);
  ctx.bezierCurveTo(-35, -14, 0, -28, 54, -4);
  ctx.quadraticCurveTo(66, 1, 80, -11);
  ctx.quadraticCurveTo(67, 11, 53, 6);
  ctx.bezierCurveTo(6, -12, -23, -14, -60, 14); ctx.fill();
  for (const [x, y, dx, dy] of [[22, -10, 12, 12], [28, -9, 12, 8], [40, -6, 17, 14], [50, -4, 16, 9]]) {
    ctx.beginPath(); ctx.moveTo(x - 4, y + 2);
    ctx.quadraticCurveTo(x + 4, y, x + dx, y - dy);
    ctx.quadraticCurveTo(x + 9, y, x + 3, y + 4); ctx.fill();
  }
  ctx.restore();
}
function drawBrow(ctx, cx, cy, m, o, pal) {
  const ti = o.tilt || 0, ra = o.raise || 0;
  ctx.save(); ctx.translate(cx, cy - 77 - ra + ti * 2); ctx.scale(m, 1); ctx.rotate((pal.browAngle || 0) - ti * .15);
  ctx.fillStyle = pal.brow;
  // The combed brow of the imperial knight, the low straight blade,
  // the swept brow and the soft arch have different silhouettes.
  if(pal.persona==='astral'){
    ctx.beginPath();ctx.moveTo(-59,9);ctx.lineTo(-49,-2);
    ctx.bezierCurveTo(-22,-5,12,-6,28,-8);ctx.quadraticCurveTo(48,-6,70,9);
    ctx.quadraticCurveTo(44,-1,26,0);ctx.lineTo(-45,11);ctx.fill();
    ctx.restore();return;
  }
  if(pal.persona==='naval'){
    ctx.beginPath();ctx.moveTo(-48,3);ctx.quadraticCurveTo(-40,-5,8,-6);
    ctx.quadraticCurveTo(45,-7,65,2);ctx.quadraticCurveTo(28,-4,-37,6);
    ctx.quadraticCurveTo(-48,7,-48,3);ctx.fill();ctx.restore();return;
  }
  if(pal.persona==='crimson'){
    ctx.translate(0,m===1?2:6);ctx.beginPath();ctx.moveTo(-55,6);
    ctx.bezierCurveTo(-44,-3,20,-11,38,-8);
    ctx.quadraticCurveTo(53,-6,67,4);ctx.quadraticCurveTo(42,-2,25,0);
    ctx.lineTo(-44,9);ctx.quadraticCurveTo(-52,10,-55,6);ctx.fill();
    ctx.restore();return;
  }
  if(pal.persona==='obsidian'){
    ctx.translate(0,3);ctx.beginPath();ctx.moveTo(-53,6);
    ctx.quadraticCurveTo(27,-14,47,-4);ctx.lineTo(63,4);
    ctx.quadraticCurveTo(35,-4,-43,10);ctx.quadraticCurveTo(-53,11,-53,6);
    ctx.fill();ctx.restore();return;
  }
  // Taper the brow up to its arch, then to a fine outer point. The light
  // feathering on the bridge softens the transition from skin to brow.
  ctx.beginPath(); ctx.moveTo(-55, 7);
  ctx.bezierCurveTo(-37, -5, 27, -15, 68, 6);
  ctx.bezierCurveTo(24, -8, -8, 0, -45, 9);
  ctx.quadraticCurveTo(-54, 11, -55, 7); ctx.fill();
  ctx.globalAlpha = .62;
  for (let j = 0; j < 3; j++) {
    const x = -55 + j * 3, y = 7 - j;
    ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x - 4, y - 3);
    ctx.quadraticCurveTo(x, y, x + 7, y - 2); ctx.fill();
  }
  ctx.restore();
}

const E = (open, extra) => Object.assign({ open }, extra || {});
const EYE_STATES = [
  /* open */ { l: E(.981, { lower: .24, irisScale:1.025 }), brow:{raise:1.44,tilt:-.26} },
  /* half */ { l: E(0.5) },
  /* closed */ { l: E(0) },
  /* sharp */ { l: E(0.88, { sharp: 1, irisScale: 0.95 }), brow: { tilt: 1 } },
  /* sharpHalf */ { l: E(0.45, { sharp: 1 }), brow: { tilt: 1 } },
  /* happy */ { l: { happy: true }, brow: { raise: 4 }, blush: true },
  /* wink */ { l: E(1, { lower: 0.3 }), r: { happy: true }, brow: { raise: 3 }, blush: true },
  /* hurt */ { l: E(0), r: E(0.55, { sharp: 0.4 }), brow: { tilt: -1, raise: 3 } },
  /* wide */ { l: E(1.1, { irisScale: 0.88 }), brow: { raise: 8 } },
  /* smile */ { l: E(.88, { lower: .64 }), brow: { raise: 3 }, blush: 0.5 },
];

// iris placement per state: [drop (m), scale] for the x<0 eye, then the x>0 eye
export const EYE_IRIS = EYE_STATES.map((st) => {
  const f = (o) => (o.happy ? [0, 1] : [((1 - o.open) * 8 + (o.lookY || 0)) / UPM, o.irisScale || 1]);
  return [...f(st.l), ...f(st.r || st.l)];
});

// Mask tile for one eye state. R: where the eye is open (the iris shows only there), G: shadow of the upper lid
// falling into the eye, B: lashes and brows as plain ink (drawn faintly over the fringe, so hair never hides the expression).
function drawMaskTile(ctx, ox, oy, tw, th, st, pal) {
  const k = tw / (EYE_DESIGN[2] * UPM);
  const X = (xm) => (xm - EYE_DESIGN[0]) * UPM, Y = (ym) => (EYE_DESIGN[1] + EYE_DESIGN[3] - ym) * UPM;
  const exL = X(-0.0365), exR = X(0.0365), ey = Y(1.6105);
  const eyes = [[exL, -1, st.l], [exR, 1, st.r || st.l]];
  ctx.save();
  ctx.translate(ox, oy); ctx.beginPath(); ctx.rect(0, 0, tw, th); ctx.clip();
  ctx.scale(k, k);
  const ink = { persona:pal.persona, browAngle: pal.browAngle, brow: '#0000ff', lash: '#0000ff', cornerBlush: 'rgba(0,0,0,0)' };
  ctx.fillStyle = '#0000ff';
  for (const [ex, m, o] of eyes) {
    // Her blink uses blue as an independent brow stencil. Including
    // the lash band here would retain a second row when her eyes close.
    if (pal.persona !== 'kaguya') {
      if (o.happy) drawHappyEye(ctx, ex, ey, m, ink);
      else { ctx.fillStyle = '#0000ff'; lashPath(ctx, eyeCurves(ex, ey, m, o, pal), m); ctx.fill(); }
    }
    drawBrow(ctx, ex, ey, m, st.brow || {}, ink);
  }
  ctx.restore();
  const img = ctx.getImageData(ox, oy, tw, th), d = img.data;
  const cl = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const ER = 1.3, AA = 1.2 / k;   // inset from the lid lines, and edge softness (face units)
  for (const [ex, m, o] of eyes) {
    if (o.happy || !(o.open > 0.12)) continue;
    const C = eyeCurves(ex, ey, m, o, pal), U = C.U, L = C.L, n = C.n;
    const xa = Math.min(U[0][0], U[n][0]), xb = Math.max(U[0][0], U[n][0]);
    for (let px = Math.max(0, Math.floor(xa * k)); px <= Math.min(tw - 1, Math.ceil(xb * k)); px++) {
      const xu = (px + 0.5) / k, yU = lidY(U, xu), yL = lidY(L, xu);
      if (yU === null || yL === null || yL - yU < 0.5) continue;
      // The top 1/16 of the mask lies well outside the iris. Store the upper
      // and lower lid UVs there for continuous blinks, including custom eye shapes.
      const top = Math.round(cl((.8 - yU * k / th) * 2) * 255);
      const bottom = Math.round(cl((.8 - yL * k / th) * 2) * 255);
      for (let py = 0; py < th / 16; py++) {
        const i4 = (py * tw + px) * 4;
        d[i4] = top; d[i4 + 1] = bottom;
      }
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
  const exL = X(-0.0365), exR = X(0.0365), ey = Y(1.6105);
  // Carry a translucent flush from the temple over the cheek, concentrated
  // below the outer eye. Preserve the colour and intensity from the wardrobe.
  const blush = Math.min(3, Math.max(0, +(pal.blushK ?? 1) || 0));
  const warmth = +(st.blush || 0);
  for (const [ex, m] of [[exL, -1], [exR, 1]]) {
    const bx = ex + m * 12, by = ey + 54;
    if (blush > 0) {
      glaze(ctx, bx, by, 88, 46, -m * .18, pal.blush, Math.min(1, .68 * blush));
      glaze(ctx, bx - m * 4, by - 6, 60, 24, -m * .16, pal.blush, Math.min(1, .58 * blush + .24 * warmth));
      if (blush > 1.5) glaze(ctx, bx, by, 62, 30, -m * .16, pal.blush, (blush - 1.5) * .56);
      if (warmth) {
        ctx.strokeStyle = pal.blushLine; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
        ctx.globalAlpha = .54 * warmth * Math.min(1, blush);
        for (let i = -2; i <= 2; i++) {
          const y = by - i * m * 1.4;
          ctx.beginPath(); ctx.moveTo(bx + i * 8 + 3, y - 7 + Math.abs(i) * 1.7);
          ctx.lineTo(bx + i * 8 - 3, y + 6 - Math.abs(i)); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
    glaze(ctx, bx + 7 * m, by - 15, 22, 7, -m * .24, '#fff5e9', .43);
    ctx.fillStyle = 'rgba(255,251,243,.78)';
    ctx.beginPath(); ctx.ellipse(bx + m * 10, by - 16, 3.3, 1.1, -m * .24, 0, Math.PI * 2); ctx.fill();
  }
  const L = st.l, R = st.r || st.l;
  if (L.happy) drawHappyEye(ctx, exL, ey, -1, pal); else drawEye(ctx, exL, ey, -1, L, pal);
  if (R.happy) drawHappyEye(ctx, exR, ey, 1, pal); else drawEye(ctx, exR, ey, 1, R, pal);
  drawBrow(ctx, exL, ey, -1, st.brow || {}, pal);
  drawBrow(ctx, exR, ey, 1, st.brow || {}, pal);
  // Details on the skin sit outside the lid warp. Only Kaguya wears
  // the original beauty mark below her left eye.
  if (!pal.persona || pal.persona==='kaguya') {
    const lunar=pal.persona==='kaguya';
    ctx.fillStyle = lunar?'rgba(67,35,53,.85)':pal.mole;
    ctx.beginPath(); ctx.arc(exR + 44, ey + 50, lunar?2.18:2.8, 0, Math.PI * 2); ctx.fill();
  } else if (pal.persona === 'crimson') {
    // A single sliver of red beneath the outer lid.
    const x=exL-47,y=ey+40;
    ctx.fillStyle='#9d2242';ctx.beginPath();ctx.moveTo(x-4,y-5);
    ctx.quadraticCurveTo(x+9,y+2,x+5,y+8);
    ctx.quadraticCurveTo(x-1,y+9,x-4,y-5);ctx.fill();
    ctx.fillStyle='#ff99a1';ctx.beginPath();ctx.ellipse(x+2,y+3,1.3,2.7,-.6,0,Math.PI*2);ctx.fill();
  } else if (pal.persona === 'naval') {
    ctx.fillStyle='rgba(56,27,45,.82)';
    ctx.beginPath();ctx.arc(exL-48,ey+36,3.45,0,Math.PI*2);ctx.fill();
  } else if (pal.persona === 'astral') {
    sparkle(ctx, X(0), ey - 74, 10, 20, '#9266be');
    sparkle(ctx, X(0), ey - 74, 5, 12, '#b8ecff');
    sparkle(ctx, X(0), ey - 46, 2.4, 5, '#72559f');
  } else if (pal.persona === 'obsidian') {
    sparkle(ctx, exR + 42, ey + 48, 6, 10, '#74374b');
    sparkle(ctx, exR + 42, ey + 48, 3, 5, '#ffda80');
  }
  ctx.restore();
}

function drawMouthTile(ctx, ox, oy, tw, th, kind, pal) {
  const k = tw / (MOUTH_DESIGN[2] * UPM);
  ctx.save();
  ctx.translate(ox, oy); ctx.beginPath(); ctx.rect(0, 0, tw, th); ctx.clip();
  ctx.scale(k, k);
  const X = (xm) => (xm - MOUTH_DESIGN[0]) * UPM, Y = (ym) => (MOUTH_DESIGN[1] + MOUTH_DESIGN[3] - ym) * UPM;
  const cx = X(0), cy = Y(1.5545)+(pal.lipY||0), ny = Y(1.5807);
  // The narrow bridge turns into a small triangular plane at the nose tip.
  if(pal.persona==='astral'){
    glaze(ctx,cx+6,ny+1,7,14,-.28,'#a55264',.18);
    glaze(ctx,cx-2,ny-3,5,10,-.06,'#fff5e8',.62);
    ctx.fillStyle='rgba(140,66,76,.63)';
    ctx.beginPath();ctx.moveTo(cx+4,ny-9);ctx.lineTo(cx+10,ny+6);
    ctx.lineTo(cx+2,ny+10);ctx.lineTo(cx+6,ny+5);ctx.fill();
  }else if(pal.persona==='kaguya'||pal.lashLight){
    glaze(ctx,cx-3,ny-2,7,6,-.47,'#fff4ed',.38);
    ctx.fillStyle=pal.noseHi;
    ctx.beginPath();ctx.ellipse(cx-3,ny,2.55,1.48,-.72,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=pal.nose;
    ctx.beginPath();ctx.moveTo(cx+5,ny-2);ctx.quadraticCurveTo(cx+8,ny+1,cx+10,ny+3);
    ctx.quadraticCurveTo(cx+6,ny+6,cx+1,ny+7);ctx.lineTo(cx+6,ny+3);ctx.fill();
  }else{
  glaze(ctx, cx + 2, ny + 6, 19, 12, -.25, '#de7976', .095);
  glaze(ctx, cx - 4, ny, 10, 8, -.65, '#fffcf7', .65);
  ctx.fillStyle = pal.noseHi;
  ctx.beginPath(); ctx.ellipse(cx - 4, ny, 3.6, 2.1, -.72, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pal.nose; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx + 6, ny - 7); ctx.quadraticCurveTo(cx + 7, ny, cx + 11, ny + 3);
  ctx.quadraticCurveTo(cx + 7, ny + 8, cx + 1, ny + 10); ctx.lineTo(cx + 8, ny + 3); ctx.fill();
  ctx.globalAlpha = .45; ctx.beginPath(); ctx.ellipse(cx - 9, ny + 10, 3, .95, .12, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  }
  const lipTint = (y, w, h) => glaze(ctx, cx, y, w, h, 0, pal.lip);
  const gloss = y => {
    ctx.fillStyle = pal.lipHi;
    ctx.beginPath(); ctx.ellipse(cx - 5, y, 3.6, 1.25, .08, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 1, y + .2, 1.2, .78, 0, 0, Math.PI * 2); ctx.fill();
  };
  ctx.strokeStyle = pal.mouthLine;
  if (kind === 'neutral' || kind === 'soft' || kind === 'firm' || kind === 'smile') {
    const w = (kind === 'firm' ? 25 : kind === 'smile' ? 37 : kind === 'soft' ? 34 : 31) * (pal.lipWidth || 1);
    const c = kind === 'firm' ? (pal.firmCurve??-1.6) : (kind === 'smile' ? 9 : kind === 'soft' ? 5.6 : 2.7) + (pal.smile || 0);
    const left=cy-c*(pal.persona==='astral'?.93:.64);
    const right=cy-c-((kind==='firm'||pal.persona==='obsidian'||pal.persona==='crimson')?pal.corner||0:0);
    const depth=pal.persona==='naval'?13:pal.persona==='crimson'?14:pal.persona==='astral'?16:18;
    // One corner rises first. Diffuse colour at the edges gives the line a
    // softer middle break, with a much smaller glint on the lower lip.
    lipTint(cy + 3, w + 3, 14);
    glaze(ctx, cx, cy + 16, w * .48, 4, 0, '#b04d64', .23);
    ctx.fillStyle = pal.lip; ctx.globalAlpha = .55;
    ctx.beginPath(); ctx.moveTo(cx - w, left);
    ctx.bezierCurveTo(cx - w * .4, cy + 1, cx - 12, cy - 9, cx, cy - 4);
    ctx.bezierCurveTo(cx + 10, cy - 8, cx + w * .4, cy + 1, cx + w, right);
    ctx.bezierCurveTo(cx + w * .39, cy + depth, cx - w * .37, cy + depth-1, cx - w, left); ctx.fill();
    glaze(ctx, cx - 4, cy + 8, 16, 4.5, .09, pal.lipHi, .48);
    ctx.globalAlpha = 1;
    const ink = ctx.createLinearGradient(cx - w, 0, cx + w, 0);
    ink.addColorStop(0, pal.mouthLine); ink.addColorStop(.38, pal.mouthLine);
    ink.addColorStop(.52, 'rgba(138,55,75,.34)'); ink.addColorStop(.7, pal.mouthLine);
    ink.addColorStop(1, pal.mouthLine);
    ctx.strokeStyle = ink; ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.moveTo(cx - w, left);
    ctx.bezierCurveTo(cx - w * .65, cy + 2, cx - w * .32, cy - 1.4, cx, cy + .3);
    ctx.bezierCurveTo(cx + w * .28, cy - 1.3, cx + w * .67, cy + 2, cx + w, right); ctx.stroke();
    ctx.fillStyle = pal.mouthLine;
    for (const sign of [-1, 1]) {
      const x = cx + w * sign, y = sign === 1 ? right : left;
      ctx.beginPath(); ctx.ellipse(x, y, pal.persona==='kaguya'?1.84:2.4, 1.7, -sign * .68, 0, Math.PI * 2); ctx.fill();
    }
    gloss(cy + (pal.lid?depth*.45:8));
  } else if(kind==='cat'&&pal.persona==='kaguya') {
    // Preserve the double curve of the studio's omega smile, but use
    // the same width and lower-lip detail as her other expressions.
    const w=26;
    lipTint(cy+5,w,10);
    ctx.lineWidth=2.15;
    ctx.beginPath();ctx.moveTo(cx-w,cy-4.7);
    ctx.bezierCurveTo(cx-19,cy+2.4,cx-9,cy+3.7,cx,cy-.55);
    ctx.bezierCurveTo(cx+8,cy+3.5,cx+20,cy+1.8,cx+w,cy-5.1);
    ctx.stroke();gloss(cy+8);
  } else if (kind === 'cat') {
    lipTint(cy + 7, 13, 6);
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(cx - 17, cy - 3); ctx.quadraticCurveTo(cx - 9, cy + 7, cx, cy - 0.5); ctx.quadraticCurveTo(cx + 9, cy + 7, cx + 17, cy - 3); ctx.stroke();
    gloss(cy + 8.5);
  } else if (kind === 'grin') {
    const w = 28, hh = 15;
    lipTint(cy + hh, 24, 10); gloss(cy + hh + 4);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(cx - w, cy - 3); ctx.quadraticCurveTo(cx, cy + 1, cx + w, cy - 3); ctx.quadraticCurveTo(cx + w * 0.8, cy + hh, cx, cy + hh + 1); ctx.quadraticCurveTo(cx - w * 0.8, cy + hh, cx - w, cy - 3); ctx.closePath();
    const g = ctx.createLinearGradient(0, cy - 3, 0, cy + hh); g.addColorStop(0, pal.mouthIn); g.addColorStop(1, pal.mouthIn2);
    ctx.fillStyle = g; ctx.fill(); ctx.clip();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(cx - w, cy - 5); ctx.quadraticCurveTo(cx, cy + 11, cx + w, cy - 5); ctx.lineTo(cx + w, cy - 10); ctx.lineTo(cx - w, cy - 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.tongue; ctx.beginPath(); ctx.ellipse(cx, cy + hh + 3, w * 0.6, hh * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.moveTo(cx - w, cy - 3); ctx.quadraticCurveTo(cx, cy + 1, cx + w, cy - 3); ctx.quadraticCurveTo(cx + w * 0.8, cy + hh, cx, cy + hh + 1); ctx.quadraticCurveTo(cx - w * 0.8, cy + hh, cx - w, cy - 3); ctx.stroke();
    ctx.lineWidth = 1.9; for (const s of [1, -1]) { ctx.beginPath(); ctx.moveTo(cx + s * (w + 3), cy - 7); ctx.lineTo(cx + s * w, cy - 3); ctx.stroke(); }
  } else {
    // open shapes: a shout, and the three small ones speech cycles through
    const w = kind === 'shout' ? 23 : kind === 'oh' ? 9 : kind === 'ee' ? 17 : 13, hh = kind === 'shout' ? 20 : kind === 'oh' ? 9.5 : kind === 'ee' ? 6 : 10;
    lipTint(cy + hh + 1, w + 4, 9); gloss(cy + hh + 4);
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
  // Keep every atlas within a 2048 px edge, including the five eye rows (4096 for a face that is seen close on a device
  // that has it: the eye band is then 1024 px across instead of 648, and the lashes stay drawn lines in a close-up).
  const maxTile = Math.floor((maxEdge / EYE_ROWS / 8) / (EYE_DESIGN[3] / EYE_DESIGN[2])) * 8;
  const tw = Math.min(res, maxTile), th = Math.round(tw * EYE_DESIGN[3] / EYE_DESIGN[2] / 8) * 8;
  const ec = document.createElement('canvas'); ec.width = tw * EYE_COLS; ec.height = th * EYE_ROWS;
  const ex = ec.getContext('2d');
  // Her combat stare narrows slightly. Use the very same curves to stencil the iris and moving lids.
  const stare=pal.stare||(pal.persona==='mikage'?[.918,.49,.18,1.64,.61]:null);
  const states=stare?EYE_STATES.map((st,i)=>{
    if (pal.persona === 'crimson' && i === EYES.sharpHalf)
      return { ...st, brow: { raise: stare[3], tilt: stare[4] } };
    if(i!==EYES.sharp)return st;
    const [open,sharp,lower,raise,tilt]=stare;
    return {l:E(open,{sharp,lower}),brow:{raise,tilt}};
  }):EYE_STATES;
  states.forEach((st, i) => drawEyeTile(ex, (i % EYE_COLS) * tw, Math.floor(i / EYE_COLS) * th, tw, th, st, pal));
  // mask atlas at half resolution, same layout
  const kw = tw / 2, kh = th / 2;
  const kc = document.createElement('canvas'); kc.width = kw * EYE_COLS; kc.height = kh * EYE_ROWS;
  const kx = kc.getContext('2d', { willReadFrequently: true });
  kx.fillStyle = '#000000'; kx.fillRect(0, 0, kc.width, kc.height);
  states.forEach((st, i) => drawMaskTile(kx, (i % EYE_COLS) * kw, Math.floor(i / EYE_COLS) * kh, kw, kh, st, pal));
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
