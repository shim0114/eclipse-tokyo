// Sound-effect recipes. Each one is rendered once (per variation) into a buffer by the Kit generators and then played back as a sample:
// transient + body + tail in layers. u is the variation offset (0, +1, -0.8, ...), v its number.
// Two generations live here. The blade (her strokes, what they hit, steel on steel, the blade's light) is built from what a blade does — air that
// follows its speed, metal that rings as bars and plates ring — some of it in stereo, its layers balanced against each other by level and its
// peaks controlled without wave-shaping. Everything else (machines, explosions, the interface) is the older, simpler kind, in mono.
import { Kit, Duo, finish } from './audio_dsp.js';

// ================================================================ the blade (new-style recipes: (K, u, v), finished together, some in stereo)
// What the metal is made of. A blade is a bar: its bending modes climb as (n + 1/2)^2 — flat-wise, the stiffer edge-wise family above it, a little
// torsion — so the partials thin out upwards instead of sitting on a bell's neat ratios. It is held by the hilt: the hand kills the lowest modes.
// f: lowest flat-wise mode, e: edge-wise stiffness ratio, t6: ring time around 2.5 kHz, lo: below this the hand damps, br: how fast the highs fall away,
// pos: where along the blade it was struck (decides which modes answer)
function blade(K, { f = 96, n = 15, e = 4.6, t6 = 0.7, lo = 900, hi = 15000, br = 0.5, pos = 0.3, pan }) {
  const rs = K.rs, L = [];
  const add = (fq, a, sh) => {
    if (fq < 150 || fq > hi) return;
    const dmp = fq < lo ? fq / lo : 1;
    L.push([fq * (1 + (rs() - 0.5) * 0.012), a * dmp * dmp * Math.pow(1000 / fq, br) * (0.4 + 0.6 * Math.abs(Math.sin(sh))), t6 * Math.pow(2500 / fq, 0.55) * dmp * (0.7 + 0.6 * rs()), pan]);
  };
  for (let k = 1; k <= n; k++) { const m = (k + 0.5) * (k + 0.5) / 2.25; add(f * m, 1, (k + 0.5) * Math.PI * pos + 0.4); if (k <= n * 0.55) add(f * e * m, 0.7, (k + 0.5) * Math.PI * pos * 1.3 + 1.1); }
  for (let k = 1; k <= 5; k++) add(f * 11.3 * k, 0.3, k * 2.1 + 0.7);
  return L;
}
// Armour plate, bolted down: many modes at no particular ratios, dead quickly — a clank, not a note. One mode per slice of the band, so no holes.
function plate(K, { f = 500, f1 = 5000, n = 14, t6 = 0.12, br = 0.4, pan = 0 }) {
  const rs = K.rs, L = [];
  for (let i = 0; i < n; i++) { const fq = f * Math.pow(f1 / f, (i + rs()) / n); L.push([fq, (0.35 + 0.65 * rs()) * Math.pow(f / fq, br), t6 * Math.pow(f / fq, 0.4) * (0.6 + 0.8 * rs()), pan * (rs() * 2 - 1)]); }
  return L;
}
// One stroke of a blade. air: the aeolian body (tip over root); edge: the thin whistle of the cutting edge above it; wake: the hiss that exists only
// at speed; push: the air shoved aside by the flat of the blade and the arm behind it. wt: 0 a flick of the wrist .. 1 two hands and her whole weight
// hum: her blade is light — its hum bent by the stroke (Kit.hum), so many times the air's own level (0 for steel and wood)
function stroke(K, { t = 0, d, tp, up, dn, f, wt = 0, pan = null, g = 1, edge = 0.25, wake = 0.2, hum = 0 }) {
  const s = K.arc(d, tp, up, dn), s2 = K.arc(d, tp - 0.004, up * 1.5, dn * 1.6), half = pan && [pan[0] * 0.5, pan[1] * 0.5];
  K.whoosh({ t, s, f, n: 5, r0: 0.42, q: 4.6 - 1.2 * wt, p: 2.6, g, pan, wide: 0.3 });                                       // air
  if (edge) K.whoosh({ t, s, f: f * 1.9, n: 2, r0: 0.8, q: 9, p: 3.4, g: g * edge, tj: 0.05, pan, wide: 0.2 });              // edge
  if (wake) K.whoosh({ t, s, n: 0, p: 3, wk: g * wake, wf: 6500, pan, wide: 0.6 });                                          // wake
  K.whoosh({ t, s: s2, f: 560 - 140 * wt, n: 2, r0: 0.6, q: 1.3, p: 2.2, g: g * (0.42 + 0.5 * wt), pan: half, wide: 0.5 });  // push
  if (wt > 0.5) K.whoosh({ t, s: s2, f: 135, n: 1, r0: 1, q: 0.9, p: 2, g: g * wt * 0.9, wide: 0 });
  if (hum) K.layer((L) => L.hum({ t, s: s2, f0: 98 - 14 * wt, f1: (205 - 45 * wt) * (0.6 + 0.4 * f / 2500), n: 12, tilt: 1.15, fm: 640 - 130 * wt, p: 1.4, pan: half }), hum, 2);
  return s;
}
// one soft bell (the interface's and the rewards' voice): partials of a struck bar, a twin a hair sharp so it shimmers
function bell(K, t, f, d, g = 1) { return K.modes({ t, d, f, g, tw: 0.003, sync: 1, list: [[1, 1, d], [2, 0.5, d * 0.7], [3, 0.25, d * 0.5], [4.2, 0.12, d * 0.35]] }); }
// The steel under the air: the rush along the blade sets its own modes whispering (never struck — they follow the stroke and outlast it a little).
// This is what makes a swish a sword and not a stick. db: its peak against the air's
function sing(K, s, { t = 0, d, pan, f }, db = -16) {
  return K.layer((L) => {
    const x = L.ex(d, (E) => E.whoosh({ s, n: 0, p: 2.4, wk: 1, wf: 5200, wide: 0.4 }));
    L.reson({ t, d, list: blade(L, { f: 118 * f / 2500, n: 14, t6: 0.085, lo: 2600, hi: 13500, br: 0.1, pos: 0.21, pan: pan ? (pan[0] + pan[1]) * 0.3 : undefined }), ex: x, tw: 0.003 });
  }, Math.pow(10, db / 20), 1);
}

// The edge crosses first and the displaced air follows a little behind.
// Keep both in the stroke buffer so a missed cut never plays a contact sound.
function sweep(K, o, db) {
  sing(K, stroke(K, o), o, db);
  const drag = K.arc(0.17, 0.026, 0.013, 0.037 + 0.026 * o.wt);
  const t = o.tp - 0.009;
  K.layer(L => L.whoosh({ t, s: drag, n: 3, f: o.f * 0.54, q: 2.8, p: 2.3, pan: [0, o.pan[1]], wide: 0.59 })
    .noise({ t, d: 0.084, f: 4900, f1: 950, q: 2.7, a: 0.005, g: 0.46 }), 0.29, 1);
  // The wrist commits before the visible edge of the stroke. A short,
  // broad pressure wave leaves the centre free for the actual impact.
  const rise = Math.max(.001, o.tp-.031);
  K.layer(L => L.whoosh({t:rise, s:K.arc(.113,.018,.016,.028), f:195-56*o.wt,
    n:2, r0:.61, q:1.47, p:1.7, wide:.12 })
    .tone({t:rise,d:.078,f:134-22*o.wt,f1:78,tf:.026,a:.015,ak:1.7,k:2.7,g:.24}),
    .145+.131*o.wt, 1);
}

// A short crack that opens out from the centre, with the two edges peeling
// away at different speeds. Keep the low voices centred on the impact.
function split(K, weight, gain) {
  const a = K.arc(0.18, 0.009, 0.005, 0.028 + weight * 0.014);
  const b = K.arc(0.2, 0.016, 0.009, 0.042 + weight * 0.023);
  K.layer(L => L.whoosh({ s: a, f: 4150, n: 3, q: 3, p: 2.2, pan: [0, -0.95], wide: 0.3 })
    .whoosh({ s: b, f: 2740, n: 3, q: 4.5, p: 2.1, pan: [0, 0.95], wide: 0.3 })
    .tone({ d: 0.055 + 0.046 * weight, f: 370, f1: 140 - 55 * weight, tf: 0.012, a: 0.001, g: 0.55 + 0.4 * weight }), gain, 1);
}
// The contact and the exit have different timing. The impact is centred,
// then the edge skates past one ear. Keep a harmonic above phone bass cutoffs.
function exitStroke(K, u, t, body, edge) {
  const pitch = 1 + u * 0.047;
  K.layer(L => L.tone({ t: .002, d: .11, f: 264 * pitch, f1: 65, tf: .012, a: .0009, k: 2.6 })
    .tone({ t: .002, d: .08, f: 528 * pitch, f1: 130, tf: .012, a: .001, g: .38 }), body, 1);
  K.layer(L => L.whoosh({ t, s: K.arc(.117, .012, .006, .034), f: 5390 * pitch, n: 3,
    r0: .65, q: 5.4, p: 2, pan: [-.68, .94], wide: .32, wk: .23, wf: 6900 })
    .tone({ t: t + .008, d: .07, f: 2300 * pitch, f1: 680, tf: .019, a: .003, g: .054 }), edge, 1);
}

// Point of contact, pressure, release. The core of each note is shared
// by the two channels so that folding the stereo field to mono still
// gives the impression of depth. Short, bright harmonics belong to the
// attacker. Leave the sustained F# and its octave to a successful guard.
function contact(K,u,v,weight) {
  const heavy=weight===1, p=1+.027*u;
  const base=(98-32*weight)*p;
  const release=.032+weight*.028+(v%3)*.003;
  const tint=(1150-300*weight)*p;
  const length=.114+.053*weight;
  // The downward pitch curve gives way to a second, lower compressed
  // pulse. Parallel harmonics keep it audible on small speakers.
  K.layer(L=>L.tone({t:.006,d:length,f:base*1.95,f1:base,tf:.019,a:.003,k:1.68})
    .tone({t:.006,d:length*.85,f:base*3.9,f1:base*2,tf:.019,a:.002,g:.58})
    .tone({t:.006,d:length*.67,f:base*5.85,f1:base*3,tf:.019,a:.001,g:.43})
    .noise({t:.003,d:.053,f:550,f1:178,q:1.65,a:.0007,g:.74}), .31+.04*weight,1);
  // A short rasp driven out to the sides. No delay between the channels
  // on the low end. The second accent can breathe inside a fast double.
  const side=v&1?1:-1;
  K.layer(L=>L.whoosh({s:K.arc(.132,.009,.006,.035),f:2930*p,q:2.9,n:4,
    r0:.47,p:2.5,wide:.32,pan:[-.41*side,.63*side]})
    .noise({t:.0005,d:.016,f:3480,f1:1720,q:1.1,a:.0003,k:2.5,g:.55}), .31,1);
  K.layer(L=>L.modes({t:release,d:.26+.16*weight,f:tint,tw:.0038,rp:1,sync:1,
    list:[[1,1,.36+.11*weight],[1.52,.66,.25+.11*weight],[2.27,.66,.226],[3.17,.32,.161],[4.56,.27,.12]]})
    .grains({t:release,d:.174,n:15,f:3210,f1:8610,len:.003,g:.35})
    .noise({t:release,d:.064,f:4400,f1:1140,q:1.6,g:1.02,a:.001}),heavy?.28:.229,1);
  K.layer(L=>L.tone({t:release+.004,d:length*.86,f:base*1.47,f1:base*.83,tf:.02,a:.004,k:1.52})
    .tone({t:release+.004,d:length*.73,f:base*2.94,f1:base*1.66,tf:.02,a:.003,k:2,g:.61})
    .noise({t:release,d:length*.7,f:605,f1:210,q:1.3,g:.56}), .18+.047*weight,1);
}

// Gain in time after the linked limiter. Leave room between the initial
// hit and the release, and clear the following stroke even at twin speed.
// Each point is [ms, linear gain]. Identical curves keep the stereo image intact.
const ENVELOPES = {
  hit: [[11, 1], [28, .71], [43, .94], [82, .84], [149, .58]],
  hitShell: [[14, 1], [30, .71], [39, .93], [79, .82], [144, .51]],
  hitBig: [[19, 1], [42, .48], [64, 1], [110, .83], [198, .58], [270, .42]],
  parry: [[21, 1], [45, .78], [83, .98], [155, .63], [295, .37]],
  riposte: [[20, 1], [49, .32], [68, .32], [93, 1], [154, .73], [245, .44]],
  dodge: [[50, 1], [92, .78], [152, .45]],
  perfect: [[69, 1], [142, .46], [300, .39], [420, .63], [730, .4]],
  ultSlash: [[14, 1], [34, .64], [62, .25]],
  ultEnd: [[30, 1], [69, .25], [87, .25], [124, 1], [244, .86], [500, .54]],
  kill: [[25, 1], [102, .66], [200, .48]],
  break: [[29, 1], [74, .74], [178, .51]],
};
function contour(channels, sr, points) {
  for (const out of channels) {
    let start = 0, g = 1;
    for (const [ms, endGain] of points) {
      const end = Math.round(ms * sr / 1000);
      const slope = (endGain - g) / (end - start);
      for (let i = start; i < Math.min(end, out.length); i++) out[i] *= g + slope * (i - start);
      start = end;
      g = endGain;
    }
    for (let i = start; i < out.length; i++) out[i] *= g;
  }
}
const FAST = { st: 1, lim: 0.46, rel: 0.03 };
const ST = { st: 1, lim: 0.6, rel: 0.03 }, MONO = { lim: 0.6, rel: 0.03 };

// name: [seconds, variations, recipe, options (new-style: st stereo, lim linked peak control, sat)]
const R = {
  // ---- her blade in the air: one sound per stroke of the combo, each crossing the field the way the blade does (seen from behind her; the game
  // plays them mirrored when she faces the camera). The stroke is fastest a moment before the frame the cut lands on.
  cut1: [0.36, 2, (K, u) => sweep(K, { d: 0.36, tp: 0.046, up: 0.026, dn: 0.046, f: 2700 * (1 + 0.05 * u), wt: 0.1, pan: [0.74, -0.69], edge: 0.32, hum: 0.82 }, -13), FAST],
  cut2: [0.34, 2, (K, u) => sweep(K, { d: 0.34, tp: 0.041, up: 0.023, dn: 0.041, f: 3100 * (1 + 0.05 * u), wt: 0.05, pan: [-0.76, 0.72], edge: 0.36, hum: 0.74 }, -12), FAST],
  cut3: [0.44, 2, (K, u) => sweep(K, { d: 0.44, tp: 0.05, up: 0.029, dn: 0.06, f: 2060 * (1 + 0.05 * u), wt: 0.74, pan: [0.58, -0.64], edge: 0.3, hum: 0.89 }, -11), FAST],
  cut4: [0.36, 2, (K, u) => sweep(K, { d: 0.36, tp: 0.035, up: 0.02, dn: 0.043, f: 2700 * (1 + 0.06 * u), wt: 0.25, pan: [-0.43, 0.86], edge: 0.36, hum: 0.71 }, -12), FAST],
  // the leap: she rises (air gathering under the blade), then all of her weight comes down
  cut5: [0.62, 2, (K, u) => {
    const o = { d: 0.62, tp: 0.142, up: 0.037, dn: 0.077, f: 1830 * (1 + 0.04 * u), wt: 1, pan: [0.32, -0.18], edge: 0.38, hum: 0.81 }, r = K.arc(0.3, 0.078, 0.065, 0.045);
    K.whoosh({ s: r, f: 900, n: 3, r0: 0.5, q: 2, p: 2, g: 0.35, wide: 0.5 }).whoosh({ s: r, n: 0, p: 2, wk: 0.05, wf: 5000, wide: 0.7 });
    sweep(K, o, -9);
  }, FAST],
  // the charged cut: a wide flat sweep, left to right, with the blade's light dragged through the air behind it
  cutH: [0.68, 2, (K, u) => {
    const o = { d: 0.68, tp: 0.09, up: 0.038, dn: 0.095, f: 2050 * (1 + 0.05 * u), wt: 0.85, pan: [-0.55, 0.55], hum: 0.8 };
    sweep(K, o, -10);
    K.layer((L) => { for (const [m, a] of [[1, 1], [1.4983, 0.6], [2, 0.4]]) for (const dt of [1, 1.006]) L.tone({ t: 0.07, d: 0.55, f: 760 * m * dt, f1: 690 * m * dt, a: 0.03, k: 2, g: a, am: 14, ad: 0.3 }); }, 0.2, 1);
  }, ST],
  // A pursuit is audible even if she misses. The quick slipstream folds
  // inwards, then snaps across the stereo field ahead of the next swing.
  pursuit: [0.23, 3, (K, u) => {
    const rise = K.arc(.14, .033, .025, .014);
    const fall = K.arc(.19, .053, .009, .041);
    const f = 1 + .068 * u;
    K.noise({ d: .021, f: 1800, f1: 485, q: 1.6, g: .54, a: .0006 })
      .tone({ d: .063, f: 224, f1: 89, tf: .012, a: .001, g: .34 })
      .whoosh({ s: rise, f: 2950 * f, q: 4, p: 1.9, n: 3, wide: .53, pan: [.85, -.4] })
      .whoosh({ s: fall, f: 1320 * f, q: 2, n: 4, p: 1.8, wk: .18, wf: 5000, wide: .47, pan: [-.9, .88] });
    K.layer(L => L.hum({ s: fall, f0: 91, f1: 216 * f, n: 7, fm: 840, p: 1.4 })
      .noise({ t: .044, d: .126, f: 3200, f1: 490, a: .011, k: 2 }), .42, 1);
  }, FAST],
  // the dash: a breath in, then the whole street goes past, and the blade is heard only when she has already arrived
  dashCut: [0.7, 2, (K, u) => {
    const launch = .10;
    const o = { d: 0.7, tp: launch, up: 0.016, dn: 0.068, f: 3250 * (1 + 0.05 * u), wt: 0.7, pan: [-0.84, 0.8], edge: 0.38, hum: 0.65 }, r = K.arc(0.16, launch - .027, 0.065, 0.013);
    K.whoosh({ s: r, f: 1500, n: 3, r0: 0.5, q: 2.4, p: 1.6, g: 0.3, wide: 0.6 }).whoosh({ s: r, n: 0, p: 1.6, wk: 0.07, wf: 7000, wide: 0.8 });
    sing(K, stroke(K, o), o, -6);
    K.tone({ t: launch - .003, d: 0.14, f: 165, f1: 50, tf: 0.029, g: 0.28, a: 0.002 });
    // Pitch rises as she gathers speed. A second, lower hiss follows
    // the first across the listener and drops out before the three hits.
    K.layer(L => L.hum({ s: K.arc(launch + .08, launch - .026, .055, .012), f0: 83, f1: 257 + 11 * u,
      fm: 1260, n: 6, p: 2, pan: [.44, -.36] }), .21, 1);
    // Passing air follows the body for the 100 ms between departure and arrival.
    K.layer(L => L.whoosh({ t: launch, s: K.arc(0.2, 0.046, 0.023, 0.048), f: 1090, q: 2.1, n: 3, pan: [-0.86, 0.9], wide: 0.42 })
      .noise({ t: launch, d: 0.116, f: 5700, f1: 720, q: 3, a: 0.009, g: 0.42 }), 0.35, 1);
    K.layer((L) => L.noise({ d: 0.045, ty: 'bp', f: 1300, q: 0.9, k: 2, a: 0.001 }).tone({ d: 0.05, f: 210, f1: 110, tf: 0.02, g: 0.8, a: 0.001 }), 0.22, 1);      // the foot that throws her: the button is answered at once
  }, FAST],
  // The four quickest cuts can be only 37 ms apart.
  ultSlash: [0.26, 3, (K, u, v) => {
    const o = { d: 0.26, tp: 0.012, up: 0.008, dn: 0.029, f: 3400 * (1 + 0.09 * u), wt: 0, pan: v & 1 ? [0.8, -0.8] : [-0.8, 0.8], edge: 0.42, hum: 0.62 };
    sing(K, stroke(K, o), o, -7);
    K.layer(L => L.noise({ d: 0.026, f: 4800, f1: 1300, q: 1.7, a: 0.0006 })
      .tone({ d: 0.038, f: 450 + 50 * u, f1: 160, tf: 0.008, g: 0.35, a: 0.001 }), 0.34, 1);
  }, FAST],
  // A light machine's shell flexes in two places. Drive the second contact
  // with a separate, slightly late excitation, then let chips scatter.
  hitShell: [.265, 4, (K, u, v) => {
    const d = .009 + v * .002, f = 1 + .066 * u;
    const x = K.ex(.028, E => E.click({ w: .00011 }).click({ t: .002, w: .00012, g: .45 })
      .noise({ d: .027, f: 3910, f1: 1170, q: 1.3, a: .0004, g: .36 }), .84);
    const y = K.ex(.033, E => E.click({ w: .00018 })
      .noise({ d: .031, f: 2020, f1: 690, q: 1.6, g: .24 }), .65);
    K.reson({ d: .167, list: plate(K, { f: 680 * f, f1: 7400, t6: .132, n: 15, pan: .45 }), ex: x })
      .layer(L => L.reson({ t: d, d: .16, list: plate(L, { f: 318 * f, f1: 3420, t6: .15, n: 9, pan: .5 }), ex: y }), .68, 1)
      .layer(L => L.click({ w: .00016 }).noise({ d: .012, ty: 'hp', f: 2200, a: .0004, g: .63 }), .81, 1)
      .layer(L => L.grains({ t: .013, d: .179, n: 23, f: 3770, f1: 9400, k: 2.5, len: .0025 })
        .modes({ t: .029, d: .183, f: 1710 * f, list: [[1, .6, .166], [1.84, .36, .101], [3.37, .27, .078]] }), .18, 1);
    exitStroke(K, u, .025, .45, .36);
    contact(K,u,v,.13);
  }, { st: 1, lim: .263, rel: .055, sat: 1.18, pk:.86 }],
  // ---- her blade biting into a machine. The cut is not one knock: the edge goes THROUGH the plate, so the plate is torn at for a few hundredths of
  // a second (dense, dead modes driven by a burst — a clank that is also a rip), over the hiss of the cut itself, her blade answering, a short
  // weight underneath, and what flies off. Four of them, so a combo never says the same thing twice.
  hit: [0.4, 4, (K, u, v) => {
    const x = K.ex(0.08, (E) => E.click({ w: 0.00011 }).click({ t: 0.0017 + 0.0005 * v, w: 0.00016, g: 0.45 })
      .noise({ d: 0.07, ty: 'bp', f: 3400, f1: 1500, q: 0.6, k: 2, g: 0.45, a: 0.0006, am: 140 + 25 * u, ad: 0.5 }));
    K.reson({ d: 0.4, list: plate(K, { f: 520 * (1 + 0.1 * u), f1: 5600, n: 18, t6: 0.15, br: 0.6 }), ex: x });                                       // the plate, torn
    K.layer((L) => L.noise({ t: 0.001, d: 0.1, ty: 'bp', f: 3600 * (1 + 0.08 * u), f1: 1300, q: 1.2, k: 2.2, a: 0.0015, am: 150 + 30 * u, ad: 0.4 }), 0.6, 2) // the cut
      .layer((L) => L.reson({ d: 0.4, list: blade(L, { f: 148, n: 13, t6: 0.3, lo: 2200, br: 0.6, pos: 0.2 + 0.05 * v }), ex: x, tw: 0.004 }), 0.45, 2)      // her blade
      .layer((L) => L.reson({ d: 0.2, list: [[262 * (1 + 0.06 * u), 1, 0.075], [338 * (1 - 0.04 * u), 0.8, 0.065], [431, 0.7, 0.055]], ex: x }), 0.5, 2)                   // the knock of the body behind the plate (what a small speaker can still say of the weight)
      .layer((L) => L.tone({ d: 0.075, f: 190 * (1 + 0.05 * u), f1: 70, tf: 0.02, a: 0.001 }).noise({ d: 0.04, ty: 'lp', f: 420, f1: 160, g: 0.7, a: 0.001 }), 0.5, 2)    // weight
      .layer((L) => L.click({ w: 0.00016 }).noise({ d: 0.005, ty: 'bp', f: 4200, q: 0.7, k: 2, g: 0.5, a: 0.0003 }), 1.1, 1)                                  // the contact
      .layer((L) => L.grains({ t: 0.004, d: 0.24, n: 40, f: 3800, f1: 9500, k: 2.6, len: 0.0025 }), 0.11, 1);                                               // sparks
    exitStroke(K, u, .013, .18, .23);
    contact(K,u,v,.31);
  }, { st:1, lim:.295, rel:.063, sat:1.16, pk:.86 }],
  // the same with her whole weight in it: the plate gives way — lower, longer, a groan in it — the sub lands, more comes off
  hitBig: [0.7, 3, (K, u, v) => {
    const x = K.ex(0.16, (E) => E.click({ w: 0.00013 }).click({ t: 0.0022 + 0.0006 * v, w: 0.0002, g: 0.5 }).click({ t: 0.0061, w: 0.00026, g: 0.3 })
      .noise({ d: 0.15, ty: 'bp', f: 2600, f1: 700, q: 0.6, k: 1.8, g: 0.45, a: 0.0006, am: 95 + 20 * u, ad: 0.55 }));
    K.reson({ d: 0.7, list: plate(K, { f: 300 * (1 + 0.1 * u), f1: 5000, n: 22, t6: 0.3, br: 0.45 }), ex: x });
    K.layer((L) => L.noise({ t: 0.001, d: 0.17, ty: 'bp', f: 4200 * (1 + 0.07 * u), f1: 800, q: 1, k: 2, a: 0.0015, am: 105 + 20 * u, ad: 0.45 }), 0.7, 2)
      .layer((L) => L.reson({ d: 0.7, list: blade(L, { f: 131, n: 14, t6: 0.34, lo: 1800, br: 0.6, pos: 0.24 + 0.05 * v }), ex: x, tw: 0.004 }), 0.4, 2)
      .layer((L) => L.reson({ d: 0.3, list: [[208 * (1 + 0.06 * u), 1, 0.12], [271 * (1 - 0.04 * u), 0.8, 0.1], [352, 0.7, 0.085], [447, 0.5, 0.07]], ex: x }), 0.55, 2)
      .layer((L) => L.tone({ d: 0.3, f: 128 * (1 + 0.05 * u), f1: 40, tf: 0.045, a: 0.001 }).tone({ d: 0.08, f: 240, f1: 90, tf: 0.02, g: 0.5, a: 0.001 }).noise({ d: 0.16, ty: 'lp', f: 1600, f1: 220, g: 0.6, a: 0.001 }), 0.55, 2)
      .layer((L) => L.click({ w: 0.00018 }).noise({ d: 0.008, ty: 'bp', f: 3400, q: 0.7, k: 2, g: 0.6, a: 0.0003 }), 1.1, 1)
      .layer((L) => L.grains({ t: 0.004, d: 0.4, n: 60, f: 3600, f1: 10000, k: 2.4, len: 0.0025 }).grains({ t: 0.03, d: 0.36, n: 9, f: 1400, f1: 3600, k: 1.5, len: 0.005, g: 0.7 }), 0.14, 1);
    exitStroke(K, u, .044, .25, .36);
    contact(K,u,v,1);
  }, { st:1, lim:.28, rel:.092, sat:1.17, pk:.86 }],
  // ---- steel on steel. parry is the heart of the game: the contact and its chatter, both blades ringing the way bars ring, the note she is
  // rewarded with (F#6 and its bell partials — the identity of the sound), the edges sliding off each other, sparks, and the weight under it
  parry: [1.1, 3, (K, u, v) => {
    const f = 1480 * (1 + 0.03 * u);
    const x = K.ex(0.04, (E) => E.click({ w: 0.00008 }).click({ t: 0.0021, w: 0.0001, g: 0.55 }).click({ t: 0.0047 + 0.0006 * v, w: 0.00012, g: 0.3 }).noise({ d: 0.03, ty: 'hp', f: 3000, k: 3, g: 0.1, a: 0.0003 }));
    K.click({ w: 0.0001, g: 1 }).noise({ d: 0.012, ty: 'hp', f: 3600, k: 3, g: 0.6, a: 0.0003 })
      .tone({ d: 0.13, f: 170, f1: 56, tf: 0.03, g: 0.25, a: 0.001 }).noise({ d: 0.05, ty: 'lp', f: 900, f1: 200, g: 0.3 });
    K.layer((L) => L.reson({ d: 1.1, list: blade(L, { f: 97 * (1 + 0.03 * u), n: 15, t6: 0.62, lo: 1100, br: 0.35, pos: 0.27, pan: -0.3 }), ex: x, tw: 0.003 })
      .reson({ d: 0.9, list: blade(L, { f: 131 * (1 - 0.03 * u), n: 13, t6: 0.4, lo: 1300, br: 0.45, pos: 0.36, pan: 0.3 }), ex: x, g: 0.8, tw: 0.004 }), 0.8, 1)
      .layer((L) => L.modes({ d: 1.1, f, tw: 0.004, rp: 1, sync: 1, list: [[1, 1, 0.79], [1.503, 0.6, 0.67], [2.76, 0.68, 0.56], [3.41, 0.38, 0.45], [5.4, 0.4, 0.32], [6.8, 0.22, 0.25]] }), 0.85, 1)
      .noise({ t: 0.004, d: 0.19, ty: 'bp', f: 6200, f1: 9800, q: 3, a: 0.004, k: 3, g: 0.3 })
      .grains({ t: 0.003, d: 0.4, n: 70, f: 5000, f1: 12500, k: 2.4, len: 0.002, g: 0.2 });
    split(K, 0.35, 0.41);
    // The fifth flicks upwards when the blades separate. The answer below
    // lands an octave lower, leaving the next enemy wind-up audible.
    K.layer(L => bell(L, 0.039, f * 1.498, 0.19), 0.19, 1);
    exitStroke(K, u, .061, .36, .23);
  }, { st: 1, lim: 0.22, rel: 0.16, sat: 1.2 }],
  // a blow caught on the guard: the same steel struck dull and flat — shorter than a parry, no note in it, hardly a spark
  clash: [0.55, 3, (K, u, v) => {
    const x = K.ex(0.03, (E) => E.click({ w: 0.00022 }).click({ t: 0.0026 + 0.0005 * v, w: 0.00026, g: 0.5 }).noise({ d: 0.02, ty: 'bp', f: 2600, q: 0.8, k: 3, g: 0.12, a: 0.0003 }));
    K.click({ w: 0.0002, g: 1 }).noise({ d: 0.012, ty: 'hp', f: 2400, k: 3, g: 0.5, a: 0.0003 })
      .noise({ d: 0.07, ty: 'bp', f: 2800, f1: 1500, q: 1.2, k: 2.5, g: 0.5 })
      .tone({ d: 0.08, f: 165 * (1 + 0.05 * u), f1: 70, tf: 0.025, g: 0.1, a: 0.001 }).noise({ d: 0.06, ty: 'lp', f: 700, f1: 220, g: 0.3, a: 0.001 });
    K.layer((L) => L.reson({ d: 0.55, list: blade(L, { f: 97 * (1 + 0.04 * u), n: 12, t6: 0.23, lo: 1000, hi: 9000, br: 0.45, pos: 0.4 }), ex: x })
      .reson({ d: 0.45, list: plate(L, { f: 420 * (1 + 0.08 * u), f1: 4200, n: 12, t6: 0.2, br: 0.4 }), ex: x, g: 0.6 }), 0.9, 1)
      .grains({ t: 0.004, d: 0.16, n: 10, f: 4500, f1: 10000, k: 2.4, g: 0.15 });
  }, { lim: 0.25, rel: 0.07, sat: 1.3 }],
  // a bolt turned aside: the ping of the edge, the bolt's charge spitting on the steel, and what is left of it whining away
  deflect: [0.34, 3, (K, u, v) => {
    const x = K.ex(0.02, (E) => E.click({ w: 0.00008 }).noise({ d: 0.008, ty: 'hp', f: 4000, k: 3, g: 0.2, a: 0.0003 }));
    K.click({ w: 0.0001, g: 0.8 })
      .noise({ d: 0.075, ty: 'bp', f: 4400, f1: 2400, q: 2.2, k: 2.4, g: 0.6, a: 0.001, am: 290 + 40 * u, ad: 0.8 })
      .noise({ t: 0.004, d: 0.26, ty: 'bp', f: 3300 * (1 + 0.06 * u), f1: 1000, q: 16, k: 2.2, a: 0.004, g: 0.5, am: 75, am1: 28, ad: 0.5 })
      .tone({ t: 0.004, d: 0.2, f: 3300 * (1 + 0.06 * u), f1: 1200, k: 3, a: 0.004, g: 0.06 })
      .tone({ d: 0.05, f: 230, f1: 100, tf: 0.02, g: 0.12, a: 0.001 });
    K.layer((L) => L.reson({ d: 0.34, list: blade(L, { f: 171 * (1 + 0.05 * u), n: 12, t6: 0.17, lo: 2400, br: 0.2, pos: 0.2 + 0.04 * v }), ex: x, tw: 0.004 }), 0.6, 1)
      .grains({ d: 0.12, n: 8, f: 6000, f1: 12000, g: 0.2 });
  }, { lim: 0.4, rel: 0.05 }],
  // ---- the blade's light
  // the charged crescent leaving the blade: a wide tearing rush that flies away from her, the light let go as a falling shimmer, a thump under it
  crescent: [0.95, 2, (K, u) => {
    const s = K.arc(0.95, 0.05, 0.03, 0.2), s2 = K.arc(0.95, 0.06, 0.04, 0.3);
    K.whoosh({ s, f: 2600 * (1 + 0.05 * u), n: 5, r0: 0.4, q: 3, p: 2.6, g: 1, pan: [-0.5, 0.5], wide: 0.45 })
      .whoosh({ s, n: 0, p: 2.6, wk: 0.16, wf: 6000, pan: [-0.5, 0.5], wide: 0.7 })
      .whoosh({ s: s2, f: 420, n: 2, r0: 0.6, q: 1.2, p: 2, g: 0.8, wide: 0.5 }).whoosh({ s: s2, f: 120, n: 1, r0: 1, q: 0.9, p: 2, g: 0.8, wide: 0 })
      .tone({ d: 0.2, f: 120, f1: 44, tf: 0.05, g: 0.5, a: 0.002 });
    K.layer((L) => { for (const [m, a] of [[1, 1], [1.4983, 0.7], [2, 0.5], [2.9966, 0.3]]) for (const dt of [1, 1.006]) L.tone({ t: 0.012, d: 0.9, f: 740 * m * dt, f1: 659 * m * dt, a: 0.014, k: 2, g: a, am: 11, ad: 0.3 }); }, 0.22, 1)
      .grains({ t: 0.01, d: 0.5, n: 30, f: 4000, f1: 11000, k: 1.6, g: 0.12 });
  }, ST],
  // the blade lit: the air around it catching, the light blooming up into its note, a few sparks settling
  ignite: [0.9, 1, (K) => {
    const s = K.arc(0.9, 0.2, 0.11, 0.16);
    K.whoosh({ s, f: 2200, n: 4, r0: 0.4, q: 2.4, p: 2, g: 1, wide: 0.6 }).whoosh({ s, n: 0, p: 2, wk: 0.1, wf: 6000, wide: 0.8 })
      .whoosh({ s, f: 260, n: 2, r0: 0.6, q: 1.2, p: 1.6, g: 0.9, wide: 0.4 })
      .tone({ t: 0.16, d: 0.22, f: 150, f1: 58, tf: 0.05, g: 0.4, a: 0.01 });
    K.layer((L) => { for (const [m, a] of [[0.5, 0.6], [1, 1], [1.4983, 0.7], [2, 0.5], [3, 0.25]]) for (const dt of [1, 1.005]) L.tone({ t: 0.1, d: 0.8, f: 700 * m * dt, f1: 740 * m * dt, tf: 0.08, a: 0.12, ak: 2, k: 2, g: a, am: 9, ad: 0.25 }); }, 0.35, 1)
      .grains({ t: 0.18, d: 0.5, n: 26, f: 4500, f1: 12000, k: 1.5, g: 0.1 });
  }, ST],
  // the blade drinking light while she holds the charge: air drawn in along it, the note climbing an octave, the crackle thickening — and then it
  // waits, full, a quiet shimmer that lasts as long as she holds (the game stops this sound the moment she lets go)
  gather: [3.3, 1, (K) => {
    const s = K.arc(0.86, 0.74, 0.34, 0.05), w = K.arc(3.2, 0.9, 0.2, 1.2);
    K.whoosh({ s, f: 3000, n: 4, r0: 0.4, q: 3, p: 1.8, g: 1, wide: 0.6 }).whoosh({ s, n: 0, p: 2, wk: 0.1, wf: 7000, wide: 0.8 })
      .whoosh({ s, f: 300, n: 2, r0: 0.6, q: 1.3, p: 1.4, g: 0.6, wide: 0.4 });
    K.layer((L) => { for (const [m, a] of [[1, 1], [1.4983, 0.7], [2, 0.5], [3, 0.3]]) for (const dt of [1, 1.006]) L.tone({ d: 0.8, f: 370 * m * dt, f1: 740 * m * dt, a: 0.7, ak: 2, k: 1, g: a, am: 12, am1: 30, ad: 0.3 }); }, 0.4, 1);
    for (let i = 0; i < 5; i++) K.grains({ t: 0.1 + i * 0.14, d: 0.16, n: 4 + i * 3, f: 4000, f1: 11000, k: 1, g: 0.05 + 0.03 * i });
    K.layer((L) => L.click({ w: 0.0002 }).noise({ d: 0.05, ty: 'bp', f: 2600, q: 1.5, k: 2, g: 0.6, a: 0.001 }).tone({ d: 0.1, f: 520, f1: 900, k: 2, a: 0.002, g: 0.5 }), 0.3, 1);      // the catch: the blade takes hold of the light the moment she asks
    // held: not a chord of test tones — the note is kept alive by a breath of noise through the blade's own resonances, so every partial wavers
    // by itself, each in its own place across the field
    const br = K.ex(3.3, (E) => E.noise({ t: 0.7, d: 2.55, ty: 'bp', f: 1500, q: 0.4, a: 0.08, k: 2 }), 0.9);
    K.layer((L) => L.reson({ d: 3.3, list: [[740, 1, 0.5, -0.1], [1109, 0.6, 0.45, 0.15], [1480, 0.55, 0.4, -0.2], [2220, 0.3, 0.3, 0.25], [2960, 0.16, 0.25, 0]], ex: br, tw: 0.004 }), 0.34, 1)
      .layer((L) => L.whoosh({ s: w, f: 2400, n: 2, r0: 0.7, q: 2, p: 1, g: 1, wide: 0.8 }), 0.05, 1);
  }, { st: 1, lim: 0.6, rel: 0.03 }],
  // full: the blade answers with its own note, once
  charged: [0.5, 1, (K) => {
    const x = K.ex(0.02, (E) => E.click({ w: 0.00012 }).noise({ d: 0.01, ty: 'hp', f: 5000, k: 3, g: 0.2, a: 0.0003 }));
    K.reson({ d: 0.5, list: blade(K, { f: 185, n: 12, t6: 0.2, lo: 2600, br: 0.3, pos: 0.15 }), ex: x, tw: 0.004 });
    K.layer((L) => L.modes({ d: 0.5, f: 1480, tw: 0.004, sync: 1, list: [[1, 1, 0.45], [1.4983, 0.7, 0.4], [2, 0.5, 0.3], [3, 0.25, 0.22]] }), 0.9, 1)
      .layer((L) => L.grains({ d: 0.2, n: 18, f: 5000, f1: 12000, k: 1.6, len: 0.002 }), 0.2, 1);
  }, { st: 1, lim: 0.5, rel: 0.05 }],
  // the guard coming up: sleeve and air for an instant, then the blade settling in her grip (guard and collar ticking against the steel)
  guardUp: [0.22, 3, (K, u, v) => {
    K.whoosh({ s: K.arc(0.2, 0.03, 0.014, 0.03), f: 1900 * (1 + 0.06 * u), n: 3, r0: 0.5, q: 3, p: 2.4, wk: 0.15, wf: 5000 })
      .whoosh({ s: K.arc(0.2, 0.035, 0.02, 0.05), f: 420, n: 2, r0: 0.6, q: 1.2, p: 2, g: 0.6 });
    const x = K.ex(0.03, (E) => E.click({ w: 0.00014 }).click({ t: 0.006 + 0.002 * v, w: 0.00016, g: 0.6 }));
    K.layer((L) => L.reson({ t: 0.03, d: 0.18, list: blade(L, { f: 190 * (1 + 0.04 * u), n: 10, t6: 0.05, lo: 1500, hi: 9000, br: 0.5, pos: 0.1 }), ex: x }), 0.85, 1)
      .layer((L) => L.hum({ s: K.arc(0.2, 0.04, 0.025, 0.07), f0: 110, f1: 170, n: 10, fm: 650, p: 1.3 }), 0.5, 2);
  }, { lim: 0.6, rel: 0.03 }],
  // ---- other blades (the sister's sword, the oni's club, anything swung by a person): the same air, in mono, placed by the game
  swing: [0.38, 3, (K, u) => { stroke(K, { d: 0.38, tp: 0.086, up: 0.036, dn: 0.06, f: 2300 * (1 + 0.07 * u), wt: 0.2 }); }, MONO],
  swingHeavy: [0.6, 3, (K, u) => { stroke(K, { d: 0.6, tp: 0.165, up: 0.062, dn: 0.11, f: 1250 * (1 + 0.07 * u), wt: 1, edge: 0.15 }); }, MONO],
  // the cue she reacts to: a clean, short, high ping
  glint: [0.26, 2, (K, u) => {
    const f = 2637 * (1 + 0.012 * u);
    K.tone({ d: 0.24, f, k: 3, a: 0.003 }).tone({ d: 0.16, f: f * 2, k: 3, a: 0.003, g: 0.22 }).tone({ d: 0.2, f: f * 1.5, k: 3, a: 0.004, g: 0.1 })
      .tone({ d: 0.2, f: f / 2, k: 3, a: 0.003, g: 0.32 })      // (an octave under it: the same note with a body, so the cue is not all in the ear's sorest band)
      .noise({ d: 0.012, ty: 'hp', f: 7000, g: 0.12 });
  }],
  // unblockable: two ugly low buzzes a minor second apart, falling
  warn: [0.16, 2, (K, u) => {
    for (const [t, m] of [[0, 1], [0.07, 0.84]]) {
      for (const f of [392, 415.3]) K.tone({ t, d: 0.058, f: f * m * (1 + 0.01 * u), w: 2, a: 0.003, k: 1, h: 0.7, g: 0.5 });
      K.tone({ t, d: 0.058, f: 196 * m, w: 3, a: 0.003, h: 0.6, k: 1, g: 0.3 });
    }
    K.drive(1.6).filt('lp', 2600, 0.8);
  }],
  eSwing: [0.28, 2, (K, u) => {
    K.noise({ d: 0.26, ty: 'bp', f: 420 * (1 + 0.1 * u), f1: 1700, q: 1.3, a: 0.1, g: 1 })
      .tone({ d: 0.2, f: 330, f1: 140, w: 3, a: 0.02, g: 0.12 }).tone({ d: 0.2, f: 660, f1: 280, w: 2, a: 0.02, g: 0.06 })
      .noise({ d: 0.02, ty: 'bp', f: 2400, q: 4, g: 0.3 });
    K.filt('lp', 5200);
  }],
  hitHeavy: [0.5, 2, (K, u) => {
    K.noise({ d: 0.012, ty: 'hp', f: 2200, g: 0.9, a: 0.0004 }).tone({ d: 0.34, f: 130, f1: 38, tf: 0.045, g: 0.62, a: 0.001 })
      .noise({ d: 0.22, ty: 'lp', f: 2400, f1: 260, g: 0.9 });
    K.drive(1.6);
    K.modes({ d: 0.45, f: 520 * (1 + 0.06 * u), g: 0.5, tw: 0.006, rp: 1, list: [[1, 1, 0.3], [2.17, 0.8, 0.22], [3.6, 0.6, 0.16], [5.58, 0.4, 0.12], [7.9, 0.25, 0.09]] })
      .noise({ t: 0.01, d: 0.2, ty: 'hp', f: 5000, k: 3, g: 0.22 });
  }],
  // a machine going down: power-down sweep, burst, sub drop, sparks, and a small bright release
  kill: [0.7, 2, (K, u) => {
    K.noise({ d: 0.012, ty: 'hp', f: 2500, g: 1, a: 0.0004 }).tone({ d: 0.28, f: 950 * (1 + 0.08 * u), f1: 55, w: 2, g: 0.35 })
      .tone({ d: 0.45, f: 120, f1: 34, tf: 0.07, g: 0.8, a: 0.001 }).noise({ d: 0.38, ty: 'lp', f: 3200, f1: 180, g: 1.0 });
    K.drive(1.5);
    K.noise({ t: 0.05, d: 0.5, ty: 'bp', f: 3600, f1: 900, q: 1.2, k: 3, g: 0.5, am: 38, ad: 0.9 })
      .modes({ t: 0.02, d: 0.6, f: 1760, g: 0.2, tw: 0.003, list: [[1, 1, 0.5], [1.5, 0.7, 0.42], [2, 0.4, 0.3]] });
  }],
  explode: [0.85, 2, (K, u) => {
    const m = 1 + 0.08 * u;
    K.tone({ d: 0.7, f: 96 * m, f1: 30, tf: 0.09, g: 1.3, a: 0.001 }).noise({ d: 0.65, ty: 'lp', f: 2000 * m, f1: 70, g: 1.2 })
      .noise({ d: 0.03, ty: 'hp', f: 1800, g: 1.0, a: 0.0004 }).noise({ t: 0.06, d: 0.6, ty: 'bp', f: 700, f1: 240, q: 0.9, g: 0.5, am: 21 + 4 * u, ad: 0.8 });
    K.drive(2.0);
  }],
  bigExplode: [1.7, 1, (K) => {
    K.tone({ d: 1.5, f: 82, f1: 24, tf: 0.14, g: 1.3, a: 0.001 }).tone({ t: 0.2, d: 1.3, f: 60, f1: 22, tf: 0.2, g: 0.9, a: 0.004 })
      .noise({ d: 1.5, ty: 'lp', f: 2800, f1: 50, g: 1.3 }).noise({ t: 0.19, d: 1.5, ty: 'lp', f: 1000, f1: 50, g: 0.9, a: 0.006 })
      .noise({ d: 0.05, ty: 'hp', f: 1500, g: 1.1, a: 0.0004 }).noise({ t: 0.1, d: 1.6, ty: 'bp', f: 520, f1: 150, q: 0.8, g: 0.6, am: 13, ad: 0.85 });
    K.drive(2.4);
  }],
  stomp: [0.6, 2, (K, u) => {
    K.tone({ d: 0.5, f: 78 * (1 + 0.08 * u), f1: 27, tf: 0.06, g: 1.3, a: 0.001 }).noise({ d: 0.36, ty: 'lp', f: 650, f1: 60, g: 1.1 })
      .noise({ d: 0.018, ty: 'lp', f: 1500, g: 0.7, a: 0.0005 }).noise({ t: 0.02, d: 0.3, ty: 'bp', f: 260, q: 2.5, g: 0.35, am: 27, ad: 0.9 });
    K.drive(1.8);
  }],
  shot: [0.17, 2, (K, u) => {
    K.tone({ d: 0.13, f: 1900 * (1 + 0.1 * u), f1: 260, w: 2, g: 0.6, a: 0.001 }).tone({ d: 0.12, f: 1300, f1: 180, fm: 3, fr: 2.4, g: 0.5, a: 0.001 })
      .noise({ d: 0.018, ty: 'hp', f: 2800, g: 0.6, a: 0.0004 }).tone({ d: 0.07, f: 230, f1: 85, tf: 0.02, g: 0.6, a: 0.001 });
    K.filt('lp', 6500);
  }],
  // the dodge: she is simply gone from where she stood — a body through the air (low, wide), its cloth, and the foot that threw her
  dodge: [0.3, 3, (K, u, v) => {
    const s = K.arc(0.28, 0.039, 0.025, 0.071), s2 = K.arc(0.28, 0.037, 0.031, 0.094);
    const pan = v & 1 ? [-0.68, 0.72] : [0.68, -0.72];
    K.whoosh({ s, f: 1820 * (1 + 0.07 * u), n: 4, r0: 0.4, q: 2.4, p: 2.2, g: 1, pan, wide: 0.49 })
      .whoosh({ s, n: 0, p: 2.4, wk: 0.16, wf: 5400, pan, wide: 0.8 })
      .whoosh({ s: s2, f: 380, n: 2, r0: 0.6, q: 1.1, p: 1.8, g: 1.1, wide: 0.5 }).whoosh({ s: s2, f: 130, n: 1, r0: 1, q: 0.9, p: 1.8, g: 0.8, wide: 0 })
      .tone({ d: 0.06, f: 140, f1: 70, tf: 0.02, g: 0.35, a: 0.001 }).noise({ d: 0.02, ty: 'lp', f: 700, g: 0.3, a: 0.001 });
    K.layer(L => L.noise({ d: 0.025, f: 2900, f1: 1000, a: 0.001 })
      .whoosh({ t: 0.041, s: K.arc(0.19, 0.046, 0.022, 0.055), n: 2, f: 1150, pan, q: 2.3, wide: 0.82 }), 0.29, 1);
  }, ST],
  // perfect dodge: a bright mark at once, then the world winding down
  perfect: [1.3, 1, (K) => {
    K.modes({ d: 1.3, f: 2093, g: 0.2, tw: 0.003, list: [[1, 1, 1.2], [1.498, 0.8, 1.0], [2, 0.4, 0.7], [3, 0.2, 0.4]] })
      .noise({ d: 0.012, ty: 'hp', f: 5000, g: 0.4, a: 0.0004 })
      .tone({ d: 0.88, f: 180, f1: 44, tf: 0.19, g: 0.79, a: 0.004 }).tone({ d: 1.1, f: 1250, f1: 300, g: 0.19, a: 0.02, am: 9, am1: 3, ad: 0.5 })
      .noise({ d: 0.86, ty: 'bp', f: 5200, f1: 400, q: 1.6, a: 0.02, g: 0.4 });
    K.layer(L => L.whoosh({ s: K.arc(0.51, 0.071, 0.039, 0.126), f: 2500, n: 3, q: 5, pan: [-0.85, 0.83], wide: 0.52 })
      .grains({ t: 0.016, d: 0.46, f: 3200, f1: 9200, len: 0.004, n: 24, g: 0.35 }), 0.42, 1);
  }, { st: 1, lim: 0.62, rel: 0.06, sat: 1.15 }],
  skill: [0.48, 2, (K, u) => {
    K.noise({ d: 0.3, ty: 'hp', f: 1400, f1: 7500, a: 0.05, g: 0.7 }).tone({ d: 0.26, f: 300 * (1 + 0.06 * u), f1: 2400, w: 2, a: 0.04, g: 0.3 })
      .tone({ d: 0.14, f: 140, f1: 60, tf: 0.03, g: 0.6 });
    K.filt('lp', 8000);
    K.modes({ t: 0.03, d: 0.45, f: 1975, g: 0.16, tw: 0.004, list: [[1, 1, 0.4], [1.335, 0.7, 0.36], [2, 0.4, 0.25]] });
  }],
  charge: [0.78, 1, (K) => {
    K.tone({ d: 0.76, f: 180, f1: 900, a: 0.6, ak: 2, g: 0.5, am: 14, am1: 44, ad: 0.6 }).tone({ d: 0.76, f: 270, f1: 1350, a: 0.6, ak: 2, g: 0.3, am: 14, am1: 44, ad: 0.6 })
      .noise({ d: 0.76, ty: 'bp', f: 500, f1: 4200, q: 3.5, a: 0.62, ak: 2, g: 0.6 }).noise({ t: 0.3, d: 0.46, ty: 'hp', f: 6000, a: 0.36, ak: 2, g: 0.12 });
  }],
  // the ultimate: a sub hit and a swell that peaks as she vanishes
  ultStart: [1.4, 1, (K) => {
    K.tone({ d: 1.3, f: 55, a: 0.012, h: 0.5, g: 1.0 }).tone({ d: 0.3, f: 160, f1: 55, tf: 0.05, g: 0.8 })
      .noise({ d: 1.12, ty: 'bp', f: 200, f1: 6500, q: 1.6, a: 1.0, ak: 2, g: 0.7 }).noise({ t: 0.5, d: 0.62, ty: 'hp', f: 5000, a: 0.56, ak: 3, g: 0.3 });
    for (const [f, g] of [[587.3, 1], [880, 0.8], [1174.7, 0.7], [1760, 0.4]]) K.tone({ d: 1.36, f, a: 0.95, ak: 2, g: 0.13 * g, am: 6.5, ad: 0.25 }).tone({ d: 1.36, f: f * 1.004, a: 0.95, ak: 2, g: 0.09 * g });
  }],
  ultEnd: [2.0, 1, (K) => {
    // The detonation is already on screen when this starts. Break the metal
    // immediately, then let the air and lower octave spread behind the cut.
    K.tone({ d: 0.104, f: 414, f1: 142, tf: 0.018, g: 1.05, a: 0.001 })
      .tone({ d: 0.6, f: 226, f1: 55, tf: 0.033, g: 1.96, a: 0.001 })
      .tone({ t: 0.086, d: 1.23, f: 112, f1: 37, tf: 0.13, g: 0.66, a: 0.045 })
      .noise({ d: 0.98, ty: 'lp', f: 3200, f1: 90, g: 1.16 })
      .noise({ d: 0.034, ty: 'hp', f: 1600, g: 1.1, a: 0.0004 })
      .noise({ t: 0.05, d: 1.22, f: 840, f1: 190, q: 0.8, g: 0.68, am: 17, ad: 0.8 });
    split(K, 1, 0.65);
    exitStroke(K, 0, .11, .38, .41);
    const x = K.ex(0.064, E => E.click({ w: 0.00015 }).noise({ d: 0.062, f: 4200, f1: 650, a: 0.001, g: 0.48 }));
    K.layer(L => L.reson({ d: 0.48, list: plate(L, { f: 330, f1: 6600, n: 18, t6: 0.34, pan: 0.76 }), ex: x }), 0.60, 1);
    K.modes({ t: 0.038, d: 1.94, f: 1174.7, g: 0.16, tw: 0.003, list: [[1, 1, 1.9], [1.498, 0.9, 1.7], [2, 0.8, 1.5], [3, 0.5, 1.1], [4, 0.3, 0.9]] })
      .grains({ t: 0.042, d: 0.85, n: 86, f: 2700, f1: 8300, len: 0.004, g: 0.37 })
      .noise({ t: 0.02, d: 0.64, ty: 'hp', f: 5000, k: 3, g: 0.16, am: 60, ad: 0.9 });
  }, { st: 1, lim: 0.54, rel: 0.19, sat: 2.12 }],
  // ---- machines
  laserCharge: [1.02, 1, (K) => {
    K.tone({ d: 1.0, f: 120, f1: 1400, w: 2, a: 0.8, ak: 2, g: 0.3, am: 9, am1: 46, ad: 0.7 }).tone({ d: 1.0, f: 240, f1: 2800, a: 0.8, ak: 2, g: 0.3, am: 9, am1: 46, ad: 0.7 })
      .noise({ d: 1.0, ty: 'bp', f: 900, f1: 7000, q: 5, a: 0.85, ak: 2, g: 0.5 }).tone({ d: 1.0, f: 60, f1: 110, a: 0.7, g: 0.35 });
    K.filt('lp', 7000);
  }],
  laser: [1.5, 1, (K) => {
    K.tone({ d: 0.07, f: 1700, f1: 140, w: 2, g: 0.6, a: 0.001 })
      .tone({ d: 1.5, f: 140, f1: 122, w: 2, a: 0.02, h: 0.78, g: 0.45, am: 53, ad: 0.5 }).tone({ d: 1.5, f: 141.6, f1: 123.5, w: 2, a: 0.02, h: 0.78, g: 0.35 })
      .tone({ d: 1.5, f: 70, f1: 61, a: 0.02, h: 0.78, g: 0.5 }).tone({ d: 1.5, f: 2230, f1: 1900, w: 3, a: 0.03, h: 0.78, g: 0.05 })
      .noise({ d: 1.5, ty: 'bp', f: 3200, f1: 2500, q: 2, a: 0.03, h: 0.78, g: 0.5, am: 106, ad: 0.5 });
    K.drive(1.5).filt('lp', 6000);
  }],
  alarm: [1.3, 1, (K) => {
    for (let i = 0; i < 3; i++) {
      K.tone({ t: i * 0.42, d: 0.37, f: 311, f1: 466, w: 2, a: 0.03, h: 0.75, k: 1, g: 0.5 }).tone({ t: i * 0.42, d: 0.37, f: 314.5, f1: 471, w: 2, a: 0.03, h: 0.75, k: 1, g: 0.35 })
        .tone({ t: i * 0.42, d: 0.37, f: 155.5, f1: 233, w: 3, a: 0.03, h: 0.75, k: 1, g: 0.25 });
    }
    K.drive(1.4).filt('bp', 1100, 0.7, 0.75).filt('lp', 4200);
  }],
  teleport: [0.3, 2, (K, u) => {
    K.noise({ d: 0.26, ty: 'bp', f: 8500, f1: 750, q: 2.2, a: 0.02, g: 0.9 }).tone({ d: 0.26, f: 2500 * (1 + 0.06 * u), f1: 280, a: 0.015, g: 0.4, fm: 2, fr: 3.01 })
      .tone({ t: 0.16, d: 0.12, f: 120, f1: 55, tf: 0.03, g: 0.5, a: 0.004 });
  }],
  spawn: [0.55, 2, (K, u) => {
    K.tone({ d: 0.42, f: 300 * (1 + 0.06 * u), f1: 1250, a: 0.3, ak: 2, g: 0.45, am: 58, ad: 0.8 }).tone({ d: 0.42, f: 450, f1: 1880, a: 0.3, ak: 2, g: 0.2, am: 58, ad: 0.8 })
      .noise({ d: 0.42, ty: 'bp', f: 800, f1: 5200, q: 3.2, a: 0.34, ak: 2, g: 0.5 })
      .tone({ t: 0.4, d: 0.14, f: 130, f1: 50, tf: 0.03, g: 0.8 }).noise({ t: 0.4, d: 0.05, ty: 'lp', f: 1200, g: 0.5 });
  }],
  // poise broken: crack, thud, shards and a falling shimmer
  break: [0.95, 2, (K, u) => {
    K.noise({ d: 0.02, ty: 'hp', f: 2000, g: 1.2, a: 0.0004 }).tone({ d: 0.5, f: 125, f1: 36, tf: 0.07, g: 0.8, a: 0.001 }).noise({ d: 0.3, ty: 'lp', f: 2600, f1: 200, g: 0.8 });
    K.drive(1.7);
    K.noise({ t: 0.01, d: 0.6, ty: 'hp', f: 3200, f1: 1800, k: 3, g: 0.6, am: 47, ad: 0.95 })
      .modes({ d: 0.95, f: 523.3 * (1 + 0.05 * u), g: 0.3, tw: 0.007, rp: 1, list: [[1, 1, 0.8], [1.5, 0.9, 0.7], [3, 0.8, 0.6], [4.2, 0.5, 0.45], [6, 0.5, 0.4], [8.6, 0.3, 0.25]] });
  }],
  // she is hit: the knock, the frame of her suit taking it (a dull crack with a buzz in it), the low thud that says it cost her
  hurt: [0.4, 3, (K, u, v) => {
    const x = K.ex(0.05, (E) => E.click({ w: 0.00025 }).click({ t: 0.003 + 0.001 * v, w: 0.0003, g: 0.6 }).noise({ d: 0.04, ty: 'bp', f: 1400, q: 0.7, k: 2, g: 0.5, a: 0.0005 }));
    K.click({ w: 0.00022, g: 1 }).noise({ d: 0.015, ty: 'hp', f: 2400, k: 2, g: 0.5, a: 0.0004 })
      .tone({ d: 0.22, f: 170 * (1 + 0.06 * u), f1: 52, tf: 0.04, g: 1.1, a: 0.001 }).noise({ d: 0.14, ty: 'lp', f: 1100, f1: 240, g: 0.8, a: 0.001 })
      .tone({ d: 0.2, f: 300 * (1 + 0.05 * u), f1: 150, w: 2, k: 2, g: 0.22, a: 0.002, am: 64, ad: 0.9 })
      .noise({ t: 0.01, d: 0.16, ty: 'bp', f: 1900, f1: 700, q: 1.1, k: 2, g: 0.45, a: 0.002, am: 48 + 8 * v, ad: 0.8 });
    K.layer((L) => L.reson({ d: 0.35, list: plate(L, { f: 380 * (1 + 0.08 * u), f1: 3200, n: 12, t6: 0.1, br: 0.5 }), ex: x }), 0.6, 1);
  }, { lim: 0.5, rel: 0.05, sat: 1.1 }],
  // ---- interface: one family of soft sine pings (E6 / A5), the jingles in D
  ui: [0.09, 1, (K) => { K.tone({ d: 0.08, f: 1318.5, k: 3, a: 0.0015 }).tone({ d: 0.05, f: 2637, k: 3, a: 0.0015, g: 0.25 }).noise({ d: 0.005, ty: 'hp', f: 5000, k: 1, g: 0.2, a: 0.0004 }); }],
  uiOk: [0.36, 1, (K) => {
    K.tone({ d: 0.09, f: 880, k: 3, a: 0.0015 }).tone({ d: 0.06, f: 1760, k: 3, a: 0.0015, g: 0.25 })
      .tone({ t: 0.075, d: 0.28, f: 1318.5, k: 3, a: 0.0015 }).tone({ t: 0.075, d: 0.2, f: 2637, k: 3, a: 0.0015, g: 0.3 }).tone({ t: 0.075, d: 0.14, f: 3955.5, k: 3, a: 0.002, g: 0.1 })
      .noise({ d: 0.005, ty: 'hp', f: 5000, k: 1, g: 0.2, a: 0.0004 });
  }],
  rank: [0.62, 1, (K) => {
    [587.3, 784, 880, 1174.7].forEach((f, i) => K.tone({ t: i * 0.055, d: i === 3 ? 0.45 : 0.22, f, k: 3, g: 0.8 }).tone({ t: i * 0.055, d: 0.16, f: f * 2, k: 3, g: 0.3 }).tone({ t: i * 0.055, d: 0.1, f: f * 3, k: 3, g: 0.12 }));
    K.noise({ t: 0.165, d: 0.3, ty: 'hp', f: 7000, k: 3, g: 0.06 });
  }],
  heal: [0.8, 1, (K) => {
    [784, 987.8, 1174.7, 1568].forEach((f, i) => K.tone({ t: i * 0.07, d: 0.55, f, k: 3, a: 0.012, g: 0.7 }).tone({ t: i * 0.07, d: 0.3, f: f * 2, k: 3, a: 0.012, g: 0.2 }));
    K.noise({ d: 0.6, ty: 'hp', f: 6500, a: 0.3, g: 0.08 });
  }],
  koto: [1.5, 1, (K) => {
    K.ks({ d: 1.5, f: 293.66, br: 0.85, s: 0.55, t6: 2.2, pk: 0.14 }).ks({ d: 1.2, f: 587.33, br: 0.6, s: 0.6, t6: 1.2, pk: 0.2, g: 0.22 })
      .noise({ d: 0.03, ty: 'bp', f: 240, q: 1.5, g: 0.5 }).noise({ d: 0.006, ty: 'hp', f: 3000, k: 1, g: 0.3, a: 0.0004 });
  }],
  text: [0.03, 2, (K, u) => { K.noise({ d: 0.014, ty: 'bp', f: 2500 * (1 + 0.1 * u), q: 2, g: 1, a: 0.0006 }).tone({ d: 0.012, f: 1500, g: 0.5, a: 0.0006 }); }],
  // a heel on wet asphalt: the tick of the heel, the sole a moment after it, the film of water
  step: [0.14, 4, (K, u, v) => {
    const x = K.ex(0.01, (E) => E.click({ w: 0.0002 }));
    K.reson({ d: 0.1, list: [[1750 * (1 + 0.08 * u), 1, 0.018], [2600 * (1 - 0.05 * u), 0.6, 0.014], [820, 0.7, 0.022]], ex: x })
      .tone({ t: 0.012 + 0.003 * (v & 1), d: 0.08, f: 150 * (1 + 0.1 * u), f1: 80, tf: 0.02, g: 0.7, a: 0.002 }).noise({ t: 0.012, d: 0.07, ty: 'lp', f: 800, f1: 260, g: 0.9, a: 0.002 })
      .noise({ t: 0.006, d: 0.1, ty: 'hp', f: 4200, k: 3, g: 0.2, a: 0.003 }).grains({ t: 0.01, d: 0.1, n: 5, f: 3000, f1: 8000, k: 1.5, len: 0.001, g: 0.12 });
  }, { lim: 0.3, rel: 0.02 }],
  // ---- what she is paid in, and what it buys
  // a shard of the moon flying to her purse: two glass ticks, the second higher (the game raises the pitch with the rank of the chain)
  shard: [0.3, 3, (K, u, v) => {
    const f = 1568 * (1 + 0.04 * u), t2 = 0.055 + 0.01 * v;
    K.modes({ d: 0.22, f, list: [[1, 1, 0.09], [2.76, 0.5, 0.06], [5.4, 0.3, 0.04]], tw: 0.004, sync: 1 })
      .modes({ t: t2, d: 0.24, f: f * 1.335, list: [[1, 0.9, 0.12], [2.76, 0.45, 0.08], [5.4, 0.25, 0.05]], tw: 0.004, sync: 1 })
      .click({ w: 0.00012, g: 0.5 }).click({ t: t2, w: 0.00012, g: 0.4 })
      .grains({ t: 0.01, d: 0.2, n: 9, f: 5200, f1: 9800, k: 1.6, len: 0.0014, g: 0.25 });
    K.filt('hp', 700);
  }, { st: 1, lim: 0.6, rel: 0.03 }],
  // the chain of hits climbs a rank: a quick step up a fifth, bright (the game pitches it up rank by rank)
  rankUp: [0.5, 1, (K) => {
    for (const [t, f, d] of [[0, 1174.7, 0.16], [0.07, 1760, 0.4]]) bell(K, t, f, d);
    K.noise({ t: 0.065, d: 0.3, ty: 'hp', f: 7000, k: 3, g: 0.07, a: 0.003 }).grains({ t: 0.07, d: 0.3, n: 14, f: 5000, f1: 11000, k: 1.5, g: 0.12 });
    K.filt('hp', 500);
  }, { st: 1, lim: 0.6, rel: 0.05 }],
  // bought: the knock of the counter and two bright pings
  buy: [0.6, 1, (K) => {
    K.tone({ d: 0.07, f: 220, f1: 120, tf: 0.02, g: 0.5, a: 0.001 }).noise({ d: 0.02, ty: 'bp', f: 1800, q: 1.2, k: 2, g: 0.4, a: 0.0005 });
    for (const [t, f] of [[0.03, 1568], [0.115, 2093]]) K.modes({ t, d: 0.45, f, list: [[1, 1, 0.35], [2.76, 0.55, 0.22], [5.4, 0.3, 0.13], [8.9, 0.15, 0.08]], tw: 0.003, sync: 1 });
    K.grains({ t: 0.12, d: 0.3, n: 12, f: 5000, f1: 11000, k: 1.6, g: 0.1 });
  }, { st: 1, lim: 0.6, rel: 0.05 }],
  // another weapon taken up: the hilt seating in her hand, the blade answering, its light waking
  equip: [0.6, 1, (K) => {
    const x = K.ex(0.03, (E) => E.click({ w: 0.00014 }).click({ t: 0.007, w: 0.00018, g: 0.6 }));
    K.click({ w: 0.0002, g: 0.8 }).noise({ d: 0.03, ty: 'bp', f: 2200, q: 1, k: 2, g: 0.5, a: 0.0005 }).tone({ d: 0.09, f: 180, f1: 80, tf: 0.03, g: 0.4, a: 0.001 });
    K.layer((L) => L.reson({ t: 0.02, d: 0.55, list: blade(L, { f: 150, n: 13, t6: 0.3, lo: 1500, br: 0.4, pos: 0.18 }), ex: x, tw: 0.004 }), 0.8, 1)
      .layer((L) => L.hum({ s: K.arc(0.5, 0.16, 0.06, 0.12), f0: 90, f1: 150, n: 12, fm: 600, p: 1.2 }), 0.5, 2);
  }, { st: 1, lim: 0.6, rel: 0.05 }],
  // ---- the endless night
  // three boons laid out: a breath of light rising into one soft bell
  boonOpen: [0.95, 1, (K) => {
    const s = K.arc(0.6, 0.42, 0.2, 0.08);
    K.whoosh({ s, f: 3200, n: 4, r0: 0.4, q: 3, p: 1.6, g: 0.5, wide: 0.8 }).whoosh({ s, n: 0, p: 1.6, wk: 0.06, wf: 7000, wide: 0.9 });
    K.layer((L) => bell(L, 0.4, 1174.7, 0.5), 1.2, 1).layer((L) => bell(L, 0, 587.33, 0.3), 0.25, 1);
  }, { st: 1, lim: 0.6, rel: 0.05 }],
  // a boon taken. 常: one bell.  稀: two, a fourth apart, with a shimmer.  極: three over a drum, and the hall answers
  boonC: [0.6, 1, (K) => { bell(K, 0, 1174.7, 0.5); K.click({ w: 0.00015, g: 0.3 }).grains({ t: 0.01, d: 0.2, n: 8, f: 5000, f1: 10000, k: 1.6, g: 0.1 }); }, { st: 1, lim: 0.6, rel: 0.05 }],
  boonR: [0.9, 1, (K) => {
    bell(K, 0, 1174.7, 0.5); bell(K, 0.09, 1568, 0.75);
    K.click({ w: 0.00015, g: 0.3 }).noise({ t: 0.08, d: 0.5, ty: 'hp', f: 7000, k: 3, g: 0.05, a: 0.004 }).grains({ t: 0.09, d: 0.5, n: 22, f: 5000, f1: 11500, k: 1.5, g: 0.13 });
  }, { st: 1, lim: 0.6, rel: 0.06 }],
  boonL: [1.7, 1, (K) => {
    K.tone({ d: 0.6, f: 98, f1: 46, tf: 0.07, g: 1, a: 0.001 }).noise({ d: 0.14, ty: 'lp', f: 800, f1: 180, g: 0.5, a: 0.001 });
    K.layer((L) => { [[0, 880], [0.1, 1174.7], [0.2, 1760], [0.2, 2217.5]].forEach(([t, f], i) => bell(L, t, f, 1.3 - 0.1 * i, 1 - 0.1 * i)); }, 0.9, 1)
      .noise({ t: 0.18, d: 0.9, ty: 'hp', f: 6500, k: 3, g: 0.06, a: 0.006 }).grains({ t: 0.2, d: 0.9, n: 46, f: 4500, f1: 12000, k: 1.5, g: 0.14 });
  }, { st: 1, lim: 0.45, rel: 0.12 }],
  // the three taken back and dealt again: tiles on lacquer
  reroll: [0.42, 2, (K, u) => {
    for (let i = 0; i < 6; i++) { const t = 0.012 + i * 0.047 * (1 + 0.08 * u); K.modes({ t, d: 0.06, f: (1900 - i * 130) * (1 + 0.05 * u), g: 1 - i * 0.1, list: [[1, 1, 0.03], [2.3, 0.5, 0.02], [3.9, 0.3, 0.015]] }).click({ t, w: 0.0002, g: 0.5 }); }
    K.noise({ d: 0.3, ty: 'bp', f: 2600, f1: 900, q: 1, a: 0.02, k: 2, g: 0.25 });
  }, { lim: 0.6, rel: 0.03 }],
  // a wave is down: one stroke of the big drum, and the koto answers upward
  waveClear: [1.2, 1, (K) => {
    K.tone({ d: 0.5, f: 110, f1: 52, tf: 0.06, g: 1, a: 0.001 }).noise({ d: 0.12, ty: 'lp', f: 900, f1: 200, g: 0.5, a: 0.001 }).noise({ d: 0.012, ty: 'bp', f: 2400, q: 1, g: 0.3, a: 0.0005 });
    K.layer((L) => { [587.33, 880, 1174.66].forEach((f, i) => L.ks({ t: 0.09 + i * 0.07, d: 1.0 - i * 0.1, f, br: 0.8, s: 0.55, t6: 1.1, pk: 0.17, g: 1 - i * 0.12 })); }, 0.9, 1);
  }, { lim: 0.55, rel: 0.08 }],
  // a keeper is down: the drum twice, the whole chord, the hall
  waveBoss: [2.2, 1, (K) => {
    for (const [t, g] of [[0, 0.8], [0.22, 1]]) K.tone({ t, d: 0.7, f: 104, f1: 44, tf: 0.07, g, a: 0.001 }).noise({ t, d: 0.14, ty: 'lp', f: 900, f1: 180, g: 0.5 * g, a: 0.001 }).noise({ t, d: 0.012, ty: 'bp', f: 2400, q: 1, g: 0.3 * g, a: 0.0005 });
    K.layer((L) => { [293.66, 440, 587.33, 739.99, 880, 1174.66].forEach((f, i) => L.ks({ t: 0.24 + i * 0.045, d: 1.8, f, br: 0.8, s: 0.55, t6: 1.8, pk: 0.17, g: 1 - i * 0.08 })); }, 0.9, 1)
      .layer((L) => { bell(L, 0.5, 1174.66, 1.4); bell(L, 0.5, 1760, 1.2, 0.6); }, 0.4, 1)
      .noise({ t: 0.2, d: 1.2, ty: 'hp', f: 6000, k: 3, g: 0.05, a: 0.01 });
  }, { st: 1, lim: 0.45, rel: 0.12 }],
  // a wave cleared without a scratch: glass, quickly up the chord
  clean: [0.75, 1, (K) => { [1568, 1975.5, 2349.3, 3136].forEach((f, i) => bell(K, i * 0.045, f, 0.42, 1 - i * 0.1)); K.filt('hp', 700); }, { st: 1, lim: 0.6, rel: 0.05 }],
  // a feat: the koto up the chord, a bell on top, a low note under it
  feat: [1.5, 1, (K) => {
    K.tone({ d: 0.9, f: 146.83, k: 2, a: 0.01, g: 0.35 });
    [293.66, 369.99, 440, 587.33, 739.99].forEach((f, i) => K.ks({ t: i * 0.06, d: 1.3, f, br: 0.8, s: 0.55, t6: 1.4, pk: 0.17, g: 1 - i * 0.08 }));
    K.layer((L) => bell(L, 0.3, 1479.98, 1.0), 0.5, 1).grains({ t: 0.3, d: 0.6, n: 24, f: 5000, f1: 11000, k: 1.5, g: 0.1 });
  }, { st: 1, lim: 0.5, rel: 0.1 }],
  // lightning from a fallen machine to the next: a dry crack, the spit of it, gone
  zap: [0.3, 3, (K, u, v) => {
    K.noise({ d: 0.2, ty: 'bp', f: 5200 * (1 + 0.08 * u), f1: 1800, q: 1.4, k: 2, g: 1, a: 0.0005, am: 170 + 40 * v, ad: 1 })
      .tone({ d: 0.12, f: 2400, f1: 300, w: 2, k: 2, g: 0.25, a: 0.0005, am: 110, ad: 0.9 })
      .tone({ d: 0.08, f: 160, f1: 60, tf: 0.02, g: 0.5, a: 0.001 }).click({ w: 0.0001, g: 0.8 })
      .grains({ d: 0.22, n: 26, f: 4000, f1: 12000, k: 1.4, len: 0.0012, g: 0.3 });
  }, { st: 1, lim: 0.3, rel: 0.04 }],
  // a blade of light let go by itself: a thin fast rush and its ping
  star: [0.32, 2, (K, u) => {
    const s = K.arc(0.22, 0.05, 0.03, 0.06);
    K.whoosh({ s, f: 4200 * (1 + 0.05 * u), n: 3, r0: 0.5, q: 6, p: 2.4, g: 0.8, pan: [-0.3, 0.3], wide: 0.3 });
    K.layer((L) => bell(L, 0.03, 1975.5 * (1 + 0.03 * u), 0.22), 0.8, 1);
  }, ST],
  // the moon's shield takes a blow for her: glass that rings instead of breaking
  shield: [0.7, 1, (K) => {
    K.modes({ d: 0.7, f: 660, list: [[1, 1, 0.5], [1.52, 0.7, 0.42], [2.48, 0.6, 0.3], [3.7, 0.35, 0.22], [5.3, 0.2, 0.15]], tw: 0.005, sync: 1 })
      .tone({ d: 0.16, f: 150, f1: 60, tf: 0.04, g: 0.7, a: 0.001 }).noise({ d: 0.25, ty: 'bp', f: 1500, f1: 5000, q: 1.2, a: 0.004, k: 2, g: 0.35 }).click({ w: 0.00015, g: 0.7 });
  }, { st: 1, lim: 0.28, rel: 0.1 }],
  // she gets up again: the breath drawn back in, then the ground answering and the chord over it
  revive: [1.7, 1, (K) => {
    K.click({ w: 0.0002, g: 0.3 }).tone({ d: 0.12, f: 90, f1: 50, tf: 0.03, g: 0.35, a: 0.001 })
      .noise({ d: 0.5, ty: 'bp', f: 300, f1: 5000, q: 1.5, a: 0.48, ak: 2, k: 4, g: 0.7 })
      .tone({ t: 0.48, d: 0.9, f: 100, f1: 38, tf: 0.1, g: 1.2, a: 0.002 }).noise({ t: 0.48, d: 0.5, ty: 'lp', f: 2400, f1: 150, g: 0.8, a: 0.002 });
    K.layer((L) => { [587.33, 880, 1174.66, 1760].forEach((f, i) => bell(L, 0.5 + i * 0.03, f, 1.0, 1 - i * 0.15)); }, 0.8, 1)
      .grains({ t: 0.5, d: 0.7, n: 40, f: 4000, f1: 11000, k: 1.6, g: 0.15 });
  }, { st: 1, lim: 0.4, rel: 0.12 }],
  // ---- the other weapons
  // the cut that answers a parry, landing: her blade rings the parry's own note again, over a deep bite
  riposte: [0.7, 2, (K, u, v) => {
    const x = K.ex(0.05, (E) => E.click({ w: 0.0001 }).click({ t: 0.002 + 0.0005 * v, w: 0.00014, g: 0.5 }).noise({ d: 0.04, ty: 'bp', f: 3200, f1: 1200, q: 0.7, k: 2, g: 0.4, a: 0.0005 }));
    K.click({ w: 0.00012, g: 1 }).noise({ d: 0.1, ty: 'bp', f: 3800, f1: 1000, q: 1, k: 2, g: 0.7, a: 0.001, am: 120, ad: 0.4 })
      .tone({ d: 0.24, f: 150, f1: 46, tf: 0.04, g: 0.6, a: 0.001 }).noise({ d: 0.12, ty: 'lp', f: 1200, f1: 200, g: 0.5, a: 0.001 });
    K.layer((L) => L.reson({ d: 0.7, list: blade(L, { f: 110 * (1 + 0.03 * u), n: 15, t6: 0.5, lo: 1300, br: 0.35, pos: 0.25 }), ex: x, tw: 0.004 }), 0.7, 1)
      .layer((L) => L.modes({ d: 0.7, f: 1480 * (1 + 0.02 * u), tw: 0.004, sync: 1, list: [[1, 1, 0.6], [1.503, 0.6, 0.5], [2.76, 0.6, 0.4], [3.41, 0.3, 0.3]] }), 0.6, 1)
      .grains({ t: 0.004, d: 0.4, n: 50, f: 4500, f1: 12000, k: 2.2, len: 0.002, g: 0.16 });
    split(K, 0.85, 0.56);
    exitStroke(K, u, .076, .38, .45);
    K.layer(L => bell(L, .085, 1109 * (1 + .015 * u), .29)
      .tone({ t: .082, d: .158, f: 264, f1: 64, tf: .014, g: 1.27, a: .001 }), .41, 1);
  }, { st: 1, lim: 0.25, rel: 0.1, sat: 1.3 }],
  // the glaive's full turn: the whole blade round her once — the air all the way round, the hum bent twice
  ringCut: [0.8, 2, (K, u) => {
    const o1 = { d: 0.4, tp: 0.11, up: 0.05, dn: 0.09, f: 1900 * (1 + 0.05 * u), wt: 0.9, pan: [-0.7, 0.7], hum: 0.8 };
    const o2 = { t: 0.16, d: 0.5, tp: 0.12, up: 0.06, dn: 0.13, f: 1700 * (1 + 0.05 * u), wt: 1, pan: [0.7, -0.7], hum: 0.8 };
    sing(K, stroke(K, o1), o1, -12); sing(K, stroke(K, o2), o2, -11);
    K.tone({ t: 0.1, d: 0.3, f: 120, f1: 44, tf: 0.06, g: 0.3, a: 0.004 });
  }, ST],
  // internal: the heartbeat at low health
  heart: [0.5, 1, (K) => {
    K.tone({ d: 0.16, f: 62, f1: 40, g: 1, a: 0.008 }).tone({ d: 0.12, f: 124, f1: 80, g: 0.4, a: 0.008 }).noise({ d: 0.05, ty: 'lp', f: 260, g: 0.6, a: 0.004 })
      .tone({ t: 0.24, d: 0.2, f: 54, f1: 36, g: 0.75, a: 0.008 }).tone({ t: 0.24, d: 0.14, f: 108, f1: 72, g: 0.3, a: 0.008 }).noise({ t: 0.24, d: 0.05, ty: 'lp', f: 220, g: 0.4, a: 0.004 });
  }],
  // Mikage's mask breaks once in the held close-up. The seam snaps at
  // centre. Fragments fan out, then fall in pitch as the camera pulls back.
  maskSplit: [1.17, 1, (K) => {
    const split = K.ex(.045, E => E.click({ w:.00014 })
      .click({ t:.0057, w:.00021, g:.56 }).click({ t:.0169, w:.00012, g:.42 })
      .noise({ t:.002, d:.029, f:4350, f1:1920, q:1.7, a:.0003, g:.095 }), .91);
    K.reson({ d:.45, ex:split, tw:.0038, list:[
      [446, .38, .106], [788, .61, .172], [1195, .56, .219],
      [2040, .56, .134, -.13], [3280, .48, .093, .12], [4870, .29, .088],
    ] });
    K.layer(L => L.noise({ d:.018, f:4170, f1:1260, q:1.18, a:.0002 })
      .noise({ t:.011, d:.042, ty:'hp', f:4230, a:.0008, g:.36 })
      .grains({ t:.003, d:.228, n:43, f:3840, f1:9130, len:.0034, k:2.36, g:.41 }), .58, 1);
    // A muted ceramic body, lower than the steel clash that overlaps it.
    K.layer(L => L.tone({ t:.003, d:.115, f:380, f1:140, tf:.018, a:.001 })
      .modes({ t:.018, d:.44, f:590, tw:.004, list:[[1,.52,.404],[1.49,.27,.3],[2.76,.14,.22]] }), .34, 1);
    const tick = K.ex(.006, E => E.click({ w:.000116 }).click({ t:.0029, w:.00009, g:.22 }), 1);
    K.layer(L => {
      // Time, pitch, strength, stereo position, decay. Shorter, quieter
      // bounces on each side keep the trail irregular and translucent.
      for (const [t,f,g,p,d] of [
        [.033,3540,.61,-.34,.113], [.058,2870,.52,.32,.164],
        [.098,2342,.85,-.21,.282], [.159,1751,.76,.49,.296],
        [.186,3167,.27,.57,.096], [.232,1471,.66,-.46,.333],
        [.303,1192,.6,.3,.421], [.361,2273,.25,-.65,.122],
        [.456,886,.47,-.28,.488], [.532,1850,.19,.73,.161],
        [.653,1161,.17,.22,.317], [.742,1733,.067,-.41,.145],
      ]) L.reson({ t, d, g, ex:tick, tw:.0027, list:[
        [f,1,d,p], [f*1.522,.47,d*.67,p], [f*2.33,.32,d*.46,p], [f*3.73,.14,d*.24,p],
      ] });
    }, .27, 1);
  }, { st:1, lim:.26, rel:.118, sat:1.07, pk:.84, fo:.032 }],
};

// Mix table. name: [gain, reverb send (>0 plate, <0 hall), max voices, min gap (s), music dip, flags]
// flags: 1 = keeps its pitch in slow motion, 2 = random pan, 4 = centre-heavy low end (no pan)
export const MIX = {
  hitShell: [1.39, .092, 3, .022, 0, 0], pursuit: [1.13, .055, 2, .085, 0, 0],
  // her blade (stereo ones carry their own movement: no random pan)
  cut1: [1.04, 0.1, 2, 0.03, 0, 0], cut2: [1.11, 0.1, 2, 0.03, 0, 0], cut3: [1.16, 0.12, 2, 0.03, 0, 0], cut4: [1.14, 0.1, 3, 0.03, 0, 0], cut5: [1.35, 0.16, 2, 0.05, 0, 0],
  cutH: [1.35, 0.16, 2, 0.05, 0, 0], dashCut: [1.58, 0.2, 2, 0.08, 0, 0], hitBig: [1.47, 0.16, 3, 0.03, 0.25, 0], gather: [0.84, 0.1, 2, 0.08, 0, 0],
  charged: [1.54, 0.2, 1, 0.1, 0, 1], guardUp: [0.96, 0.06, 2, 0.06, 0, 0],
  parry: [1.45, 0.21, 3, 0.03, 0.5, 1], glint: [0.81, 0.12, 3, 0.04, 0, 1], warn: [1.00, 0.05, 2, 0.05, 0, 1],
  swing: [0.65, 0.08, 3, 0.03, 0, 2], swingHeavy: [0.97, 0.1, 3, 0.04, 0, 2], eSwing: [0.67, 0.06, 3, 0.04, 0, 2],
  hit: [1.39, 0.11, 4, 0.02, 0, 0], hitHeavy: [1.22, 0.14, 3, 0.03, 0.2, 0], kill: [1.28, 0.18, 3, 0.04, 0.3, 0],
  explode: [1.03, 0.2, 3, 0.05, 0.2, 2], bigExplode: [1.26, -0.3, 2, 0.1, 0.5, 0], stomp: [0.95, 0.12, 3, 0.05, 0.15, 0],
  shot: [0.87, 0.05, 4, 0.03, 0, 2], deflect: [1.64, 0.15, 3, 0.03, 0, 2], clash: [1.3, 0.16, 3, 0.03, 0.15, 0],
  dodge: [1.69, 0.05, 2, 0.05, 0, 0], perfect: [1.15, -0.4, 1, 0.2, 0.6, 1], skill: [0.94, 0.12, 3, 0.04, 0, 0],
  charge: [0.77, 0.08, 2, 0.08, 0, 0], crescent: [1.8, 0.2, 2, 0.05, 0, 0], ultStart: [1.02, -0.3, 2, 0.1, 0, 0],
  ultSlash: [1.60, 0.085, 3, 0.02, 0, 0], ultEnd: [1.4, -0.4, 1, 0.2, 0.6, 1], laserCharge: [0.77, 0.08, 2, 0.08, 0, 0],
  laser: [0.66, 0.1, 2, 0.1, 0, 0], alarm: [0.85, -0.2, 1, 0.3, 0, 1], teleport: [0.77, 0.15, 3, 0.04, 0, 2],
  spawn: [0.67, 0.14, 3, 0.05, 0, 2], break: [1.52, -0.3, 2, 0.08, 0.5, 0], hurt: [1.64, 0.1, 2, 0.05, 0.3, 0],
  ignite: [1.24, 0.2, 1, 0.1, 0, 0], ui: [1.01, 0.05, 2, 0.03, 0, 1], uiOk: [0.62, 0.1, 2, 0.05, 0, 1],
  rank: [0.77, -0.2, 1, 0.1, 0, 1], heal: [0.81, -0.25, 2, 0.1, 0, 1], koto: [1.4, -0.35, 2, 0.05, 0, 1],
  text: [0.70, 0, 1, 0.025, 0, 1], step: [1.44, 0.03, 2, 0.06, 0, 2], heart: [0.8, 0, 1, 0.2, 0, 1],
  // rewards, the armoury, the endless night
  shard: [1.07, 0.1, 3, 0.05, 0, 1], rankUp: [0.95, -0.15, 1, 0.1, 0, 1], buy: [0.96, 0.1, 2, 0.05, 0, 1], equip: [1.23, 0.15, 1, 0.1, 0, 1],
  boonOpen: [0.73, -0.2, 1, 0.2, 0, 1], boonC: [1.08, -0.15, 1, 0.1, 0, 1], boonR: [0.80, -0.25, 1, 0.1, 0, 1], boonL: [0.97, -0.4, 1, 0.2, 0.4, 1],
  reroll: [1.51, 0.05, 1, 0.1, 0, 1], waveClear: [0.88, -0.25, 1, 0.3, 0, 1], waveBoss: [1.24, -0.4, 1, 0.5, 0.4, 1], clean: [0.67, -0.25, 1, 0.2, 0, 1],
  feat: [0.94, -0.3, 1, 0.3, 0, 1], zap: [1.62, 0.12, 3, 0.04, 0, 0], star: [1.08, 0.12, 3, 0.05, 0, 0], shield: [1.62, -0.25, 1, 0.15, 0.3, 1],
  revive: [1.44, -0.45, 1, 0.5, 0.6, 1], riposte: [1.73, 0.25, 2, 0.05, 0.3, 0], ringCut: [1.04, 0.16, 2, 0.1, 0, 0],
  maskSplit: [1.24, -.23, 1, .5, .29, 1],
};
// soft saturation baked into the buffer (0 = clean): lowers the crest factor of percussive sounds
const SAT = { parry: 3.2, clash: 2.6, hit: 2.8, hitHeavy: 2, deflect: 2, koto: 2, break: 2, kill: 1.6, step: 1.5, swing: 1.6, swingHeavy: 1.6, eSwing: 1.6, dodge: 1.6, shot: 2, ultSlash: 2,
  teleport: 2, skill: 2, crescent: 2, charge: 1.5, spawn: 1.5, laserCharge: 1.5, alarm: 1.4, ignite: 1.6, hurt: 1.2 };
// effects with nothing above ~8 kHz are rendered at half the sample rate (half the memory, no audible loss)
const HALF = { explode: 1, bigExplode: 1, stomp: 1, ultStart: 1, ultEnd: 1, heart: 1, laser: 1, laserCharge: 1, alarm: 1, eSwing: 1, ignite: 1, warn: 1, kill: 1 };
export const sfxRate = (name, sr) => (HALF[name] && sr >= 44100 ? sr / 2 : sr);
export const SFX_NAMES = Object.keys(R);
// render every variation of one effect -> [Float32Array, ...]
// (new-style effects — the blade — give options: their channels are finished together and a stereo one comes back as [left, right])
const UV = [0, 1, -0.8, 0.45, -0.4, 0.7];
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 65521; return h; };
export const sfxCount = (name) => (R[name] ? R[name][1] : 0);
// one variation of an effect -> Float32Array, or [left, right] for a stereo one
function renderOne(name, sr, v) {
  const r = R[name], o = r[3], stereo = o && o.st;
  const seed = o ? hash(name) + v * 613 : name.length * 131 + name.charCodeAt(0) * 17 + v * 7;
  const K = stereo ? new Duo(sr, r[0], seed) : new Kit(sr, r[0], seed);
  r[2](K, UV[v % UV.length], v);
  const channels = o ? finish(stereo ? [K.L, K.R] : [K], o) : [K.fin(.9, .008, SAT[name] || 0)];
  if (ENVELOPES[name]) contour(channels, sr, ENVELOPES[name]);
  return stereo ? channels : channels[0];
}
// every variation of one effect -> [variation, ...]; with `only`, just that variation
export function renderSfx(name, sr, only) {
  const r = R[name]; if (!r) return null;
  if (only !== undefined) return renderOne(name, sr, only);
  const out = []; for (let v = 0; v < r[1]; v++) out.push(renderOne(name, sr, v));
  return out;
}
