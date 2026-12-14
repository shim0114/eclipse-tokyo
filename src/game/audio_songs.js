// The soundtrack as data, in a small notation.
//  key / scale: melodies are written in SCALE DEGREES (1..7, ' = octave up, , = octave down, # b = accidental),
//    "deg/len" with len in 16th notes (default 2); "." rest, "=" tie (extends the last note), "~" slur, "|" bar line (checked).
//  ch: one chord per bar as a degree of the harmonic scale: 1 6 4 5M ... flags M m (third), 7 9 (added), s (sus4), o (fifth only);
//    "a,b" splits the bar.  dr / bs / ar: one pattern name per bar (repeats if shorter), patterns are 16-step strings.
//  bass steps: r root, R octave, f fifth, F fifth below, t third, s seventh, u second, d seventh below, h half step up, - hold, . rest
//  arp steps: 0..7 chord tone (wrapping up the octaves), - hold, . rest.  drum steps: x hit, X accent, o ghost.
const MIN = [0, 2, 3, 5, 7, 8, 10], MAJ = [0, 2, 4, 5, 7, 9, 11], PHR = [0, 1, 3, 5, 7, 8, 10], INS = [0, 1, 5, 7, 8];

// A-D-E-F is heard on the menu, in the breakbeat and finally in Mikage's last dash.
// Keep the stepwise slurs separate from the plucked attacks and leave space for replies.
const CHANT = '19 67 37/5 79 47 17/5 67 5s,5M7';
const TURN = '67 79 57 19 47 37/5 67,7 5s,5M7';
const CALL = "5/3 1'/3 2'/2 ~3'/4 ~2'/2 ~1'/2 | 6/6 5/2 3/4 ./4 | 5/3 7/3 1'/2 ~2'/4 7/4 | 4/8 ./2 3/2 ~4/2 5/2";
const THEME = CALL + " | 6/6 1'/2 5/3 ~4/3 3/2 | 5/8 ./2 3/2 2/2 ~1/2 | 3/3 6/3 5/2 4/4 ~3/4 | 2/6 1/2 ~#7,/6 ./2";
const ANSWER = CALL + " | 6/3 1'/3 3'/2 1'/6 6/2 | 5/4 1'/4 7/3 ~5/3 3/2 | 4/4 6/4 1'/3 7/3 6/2 | 5/6 4/2 2/4 #7,/4";
const BRIDGE = "3'/6 2'/2 ~1'/4 6/4 | 7/3 1'/3 2'/6 4/4 | 5/8 7/3 1'/3 2'/2 | 1'/10 ./4 5/2 | 6/3 1'/3 3'/2 4'/6 ~3'/2 | 2'/3 ~1'/3 7/2 5/6 7/2 | 1'/4 6/4 7/4 4/4 | 5/8 #7/6 ./2";
const ECHO = "./16 | ./10 1/2 3/2 5/2 | ./16 | ./4 2/2 4/2 7/4 ./4 | ./16 | ./4 1/3 3/3 5/6 | ./16 | ./8 5,/2 #7,/2 2/4";
const BOW = "1/12 3/4 | 3/8 ~1/8 | 7,/12 5,/4 | 2/8 ~7,/8 | 1/10 ~6,/6 | 5,/8 7,/8 | 1/6 3/6 ~1/4 | 1/8 ~#7,/8";
const HOOK = "3/2 3/2 5/4 3/2 2/2 1/4 | 2/2 2/2 5/4 2/2 1/2 7,/4 | 3/2 3/2 5/4 7/2 5/2 3/4 | 6/6 5/2 3/8 | 3/2 3/2 5/4 3/2 2/2 1/4 | 2/2 2/2 5/4 7/2 1'/2 2'/4 | 3'/8 2'/4 1'/4 | 1'/12 ./4";
const FIGHT = "5/6 4/2 3/4 1/4 | 2/6 3/2 1/8 | 6/6 5/2 4/4 3/4 | 4/6 3/2 1/8 | 5/6 7/2 1'/4 7/4 | 5/8 3/4 4/4 | 2/6 4/2 5/4 7/4 | 5/4 #7/4 2'/8";
const FIGHT_B = "1'/8 6/4 1'/4 | 3'/6 1'/2 6/8 | 2'/8 7/4 2'/4 | 4'/6 2'/2 7/8 | 3'/4 2'/4 1'/4 5/4 | 1'/8 3'/8 | 2'/6 #7/2 5/8 | #7/4 2'/4 5'/8";
// drum pattern sets
const DNB = { a: 'k:X.........x..... s:....X.......X... h:x.x.x.x.x.x.x.x. e:.o.o.o.o.o.o.o.o', b: 'k:X.....x...x..... s:....X.......X..o h:x.xxx.x.x.xxx.x. o:..............x.', c: 'k:X.........x..x.. s:....X..o....X... h:x.x.x.xxx.x.x.x.',
  f: 'k:X.........x..... s:....X...x.x.xXxX t:........x..x.... u:..........x...x. h:x.x.x.x.', g: 'k:X..x..x...x..x.. s:....X.......X.xx h:x.x.x.x.x.x.x.x. o:......x.......x.' };
const FOUR = { a: 'k:X...X...X...X... c:....X.......X... h:x.x.x.x.x.x.x.x. o:..x...x...x...x.', b: 'k:X...X...X...X..x c:....X.......X... s:.......o......o. h:x.xxx.xxx.xxx.xx o:..x...x...x...x.',
  f: 'k:X...X...X...X... c:....X... s:........x.x.xxXX v:..........x...x. t:............x.x. h:x.x.x.x.' };
const HEAVY = { a: 'K:X..x..x...x..x.. S:........X....... m:....x.......x... h:x.x.x.x.x.x.x.x.', b: 'K:X..x..x.x..x..x. S:........X.....x. m:....x.......x... h:x.x.x.x.x.x.x.x. o:..............x.',
  c: 'K:X.x.X.x.X.x.X.x. S:....X.......X... m:..x...x...x...x. h:xxxxxxxxxxxxxxxx', f: 'K:X..x..x.X.X.XXXX S:........X.x.xxXX u:....x.x......... m:x.......' };
const TAIKO = { a: 'd:X.....x.X..x.... k:X.......X....... c:....X.......X... a:..x...x...x...x. n:......x.......xx', b: 'd:X..x..x.X..x..x. k:X.....x.X....... c:....X.......X..x a:..x.......x..... n:.....x.......x..',
  f: 'd:X.x.X.x.X.XXXXXX n:.x.x.x.x........ c:............x.xx', p: 'd:X.......x.....x. a:....x.......x...' };

// Broken sixteenths: the low end answers the second kick, with a half-time cut before the return.
const BREAKS = {
  ...DNB,
  j: 'k:X.....o...X..... s:....X..o....X... h:x.oo..x.x.o...x. e:...o.....o.....o',
  l: 'k:X..x......X..x.. s:....X.......X..o h:..x.x.xo..x.x... o:......o.......x.',
  m: 'k:X.....x....x.... S:........X....... h:x...x...x..ox.o. r:....o.........o.',
  n: 'k:X.....x......... S:........X....... t:..........o.x... u:.............x..',
  w: 'k:X.......x....... s:....X..o....X.x. h:x..ox.xo..x...x. o:..x.......x.....',
  z: 'k:X.....x.X....... s:....X...xxX..... u:..........X.....',
};
const REESE = {
  a: 'r-----R...r--f-.', b: 'r--r..f---r--R-.', c: 'r--r--R.r---f-r.', d: 'r-------r-----f-',
  e: 'r-----f---r---R.', f: 'r--r--R.r---....', g: 'r--R..r-r--r--f.', h: 'r-----..r-------',
};
const PULSE = { a: '0..2..1.3..2..1.', b: '0.210..2.31..2.1', c: '0.21.02.0.21.02.', d: '..2...1...3...2.', e: '0..2.10.0..2....' };
const RUN = '19 17/7 67 47 37 79 67 5s,5M7';
const RUSH = "5/3 1'/3 2'/2 3'/4 ~2'/2 ~1'/2 | 7/6 ./2 5/3 3/3 5/2 | 6/4 5/2 3/4 1/4 ./2 | 4/3 6/3 1'/6 ./2 4/2 | 5/3 7/3 1'/2 3'/4 ~2'/4 | 7/6 4/2 2/6 ./2 | 3/3 6/3 5/2 4/4 ~3/4 | 2/6 1/2 ~#7,/4 ./4";
const REPLY = "./16 | ./6 3/2 5/4 7/4 | ./16 | ./8 1/3 6,/3 4,/2 | ./16 | ./10 2/2 4/2 7/2 | ./16 | ./8 2/2 #7,/2 5,/4";

export const SONGS = {
  // Menu. A four-bar invitation, then the koto and the flute trade the theme.
  title: {
    bpm: 86, key: 62, scale: MIN, sc: 0.24, form: 'I A A2 B A3', loop: 1, dl: 3, vol: 0.95, crash: 0, rise: 0, wet: 1.24,
    pad: { cut: 1850, a: 0.7, r: 1.3, g: 0.52 }, bass: { p: 'sub', g: 0.29 }, arp: { p: 'ep', g: 0.53, rev: 0.28, pan: -0.18 },
    tr: {
      koto: { p: 'koto', oct: -12, g: 0.88, pan: 0.16, rev: 0.36, dly: 0.18 },
      lead: { p: 'shaku', oct: -12, g: 0.54, rev: 0.38, dly: 0.2 },
      bell: { p: 'bell', g: 0.21, pan: 0.32, rev: 0.5, dly: 0.2 },
      str: { p: 'strings', oct: -12, g: 0.24, pan: -0.22, rev: 0.35 },
    },
    dp: {
      a: 'k:x.........x..... r:....x.......x... h:..x...o...x...o.',
      b: 'k:x.....o...x..... r:....x.......x..o h:..x..ox...x...oo',
      c: 'k:X.....x.x....... r:....x.......x... e:.o.o.o.o.o.o.oo. o:..........o.....',
      f: 'k:x.....x......... r:....x........... t:..........x..o.. u:............x.x.',
    },
    bp: { a: 'r---------------', b: 'r-----f-r-----R-', c: 'r-------r---f---' },
    ap: { a: '0..2..1...3...2.', b: '0.2.1..2..3.2.1.', c: '0.....2.1...2...', d: '0.2.1.3.0..2....' },
    sec: {
      I: { ch: '19 67 47 5s,5M', ar: 'c a c d', mel: {
        koto: "5/3 1'/3 2'/2 ~3'/8 | 1'/6 6/4 ./6 | ./2 4/3 6/3 1'/6 6/2 | 5/8 ./8",
        bell: "./16 | ./10 3/3 5/3 | ./16 | ./8 #7,/4 2/4",
      } },
      A: { ch: CHANT, bs: 'a a a a a a a c', ar: 'a c a c a c a d', mel: { koto: THEME } },
      A2: { ch: CHANT, bs: 'a b a b a b a c', ar: 'b a b c', dr: 'a a a b a a b f', mel: { lead: ANSWER, koto: ECHO } },
      B: { ch: TURN, bs: 'b a b a b a c c', ar: 'a b a c a b d d', dr: 'c a c b c a b f', mel: {
        lead: BRIDGE, str: "6,/8 1/8 | 2/12 ~4/4 | 3/8 ~2/8 | 1/12 5,/4 | 4/8 ~6/8 | 5/8 3/8 | 1/8 2/8 | 1/8 ~#7,/8",
      } },
      A3: { ch: CHANT, bs: 'a b a b a b a c', ar: 'b a b a b a c -', dr: 'c a b a c a a -', mel: {
        koto: THEME, str: BOW, bell: "./16 | ./12 3/4 | ./16 | ./8 7,/6 ./2 | 1/8 ./8 | ./16 | ./8 3/8 | ./16",
      } },
    },
  },
  // ------------------------------------------------------------ calm: arrivals and dialogue. D minor, 72 — electric piano, koto, wet
  calm: {
    bpm: 72, key: 62, scale: MIN, sc: 0, form: 'A B A B2', dl: 3, crash: 0, rise: 0, wet: 1.5,
    pad: { cut: 1500, a: 1.2, r: 2, g: 0.6 }, bass: { p: 'sub', g: 0.26 }, arp: { p: 'ep', g: 0.75, rev: 0.4, dly: 0.25 },
    tr: { koto: { p: 'koto', oct: -12, g: 0.73, rev: 0.45, dly: 0.3 }, bell: { p: 'bell', g: 0.18, rev: 0.5, dly: 0.3 } },
    bp: { a: 'r---------------' }, ap: { a: '0...2...1...3...', b: '0..2..1.3...2...', c: '0.2.1.3.4.3.1.2.' },
    sec: {
      A: { ch: '19 67 47 5s 19 67 37 5M', bs: 'a', ar: 'a b a b a b a c', mel: { koto: "./16 | ./16 | ./8 5/4 6/4 | 5/8 4/8 | ./16 | ./16 | ./8 7/4 1'/4 | 2'/8 #7/8" } },
      B: { ch: CHANT, bs: 'a', ar: 'b a b a c a b -', mel: {
        koto: CALL + " | ./16 | ./16 | ./8 3/3 6/3 5/2 | 2/6 1/2 #7,/4 ./4",
        bell: "./16 | ./12 3/4 | ./16 | ./16 | ./4 4/4 1/8 | 5,/8 ./8 | ./16 | ./16",
      } },
      B2: { ch: TURN, bs: 'a', ar: 'c b c b a b a -', mel: {
        koto: "3'/6 2'/2 1'/4 6/4 | 7/8 ./8 | ./16 | ./6 5/3 1'/3 2'/4 | 1'/8 6/4 4/4 | 5/8 ./8 | ./16 | 2/8 #7,/4 ./4",
        bell: "./16 | ./12 4/4 | 5/8 3/8 | ./16 | ./16 | ./16 | 3/6 1/2 2/8 | ./16",
      } },
    },
  },
  // Scramble crossing. The synth takes over from the koto, drops to half time, then both answer the snare.
  battle: {
    bpm: 172, key: 62, scale: MIN, sc: 0.48, swing: 0.035, form: 'A A2 B A3', dl: 3,
    pad: { cut: 2950, a: 0.25, r: 0.45, g: 0.52 }, bass: { p: 'reese', g: 0.27 },
    arp: { p: 'pluck', g: 0.37, lv: 1, pan: 0.43, alt: 1, dly: 0.18, rev: 0.14 },
    tr: {
      lead: { p: 'lead', oct: -12, g: 0.43, lv: 1, rev: 0.23, dly: 0.19 },
      koto: { p: 'koto', oct: -12, g: 0.86, pan: 0.18, rev: 0.26, dly: 0.17 },
      str: { p: 'strings', oct: -12, g: 0.23, lv: 2, pan: -0.26, rev: 0.27 },
      bell: { p: 'bell', g: 0.19, lv: 2, pan: -0.28, rev: 0.3, dly: 0.16 },
    },
    dp: BREAKS, bp: REESE, ap: PULSE,
    sec: {
      A: { ch: RUN, dr: 'j c j w a l j z', bs: 'a e a c b e a f', ar: 'a d a b a d a -', mel: {
        koto: RUSH, bell: "./16 | ./6 5/4 3/6 | ./16 | ./12 1/4 | ./16 | ./12 4/4 | 3/6 ./10 | ./16",
      } },
      A2: { ch: RUN, dr: 'a l j b a w j f', bs: 'a b e g a b c f', ar: 'b a b c b a b e', mel: { lead: RUSH, koto: REPLY } },
      B: { ch: TURN, dr: 'm m m n j l b z', bs: 'd h d h e a g f', ar: 'd - d - a b c e', mel: {
        lead: BRIDGE, str: "1/8 ~3/8 | 4/6 ~2/10 | 3/10 5/6 | 3/8 ~1/8 | 4/8 1/8 | 3/16 | 3/8 4/8 | 2/16",
        koto: "./16 | ./12 4/4 | ./16 | ./8 1/3 3/3 5/2 | ./16 | ./16 | ./16 | ./8 #7,/2 2/2 5/4",
      } },
      A3: { ch: RUN, dr: 'l a w b g c l z', bs: 'g e g b a g c f', ar: 'c b c a c b a -', mel: {
        lead: RUSH, koto: REPLY, str: "1/10 3/6 | 5/8 ~3/8 | 1/12 6,/4 | 4,/8 6,/8 | 7,/8 3/8 | 2/10 4/6 | 1/8 3/8 | 1/8 ~#7,/6 ./2",
      } },
    },
  },
  // ------------------------------------------------------------ the lift: the fight tune a fourth higher, airy; layers open with altitude. G minor, 150
  lift: {
    bpm: 150, key: 67, scale: MIN, sc: 0.4, form: 'A B A2 B', dl: 3, vol: 0.8,
    pad: { cut: 3200, a: 0.6, r: 1.2, g: 0.62 }, bass: { p: 'sub', g: 0.32, lv: 1 }, arp: { p: 'glass', g: 0.36, oct: 0, pan: 0.6, alt: 1, dly: 0.4, rev: 0.3 },
    tr: { lead: { p: 'whistle', oct: -12, g: 0.46, lv: 2, rev: 0.45, dly: 0.4 }, bell: { p: 'bell', oct: -12, g: 0.24, lv: 1, rev: 0.5, dly: 0.3 } },
    dp: { a: 'k:X.........x..... s:........X....... h:..x...x...x...x. e:x.x.x.x.x.x.x.x.', b: 'k:X.....x...x..... s:........X.....o. h:..x...x...x...x. e:x.xxx.x.x.xxx.x.', f: 'k:X.........x..... s:........X...x.xx t:..........x..x.. e:x.x.x.x.' },
    bp: { a: 'r-------r-----f-', b: 'r-----r---r-s-f-' }, ap: { a: '0.2.1.3.2.4.3.5.', b: '0213243521324354' },
    sec: {
      A: { ch: '1 1 6 6 3 3 7 5M', dr: 'a a a b a a a f', bs: 'a', ar: 'a', mel: { bell: "5/16 | ./16 | 6/16 | ./16 | 5/16 | ./16 | 4/8 5/8 | #7/16", lead: FIGHT } },
      B: { ch: '6 6 7 7 1 1 5M 5M', dr: 'b a b a b a b f', bs: 'b', ar: 'b', mel: { lead: FIGHT_B } },
      A2: { ch: RUN, dr: 'b a b a b a b f', bs: 'b', ar: 'b a b a b b a -', mel: {
        lead: RUSH, bell: "./16 | ./8 5/4 3/4 | ./16 | ./8 1'/8 | ./16 | ./8 7/8 | ./8 6/8 | ./16",
      } },
    },
  },
  // ------------------------------------------------------------ akiba: bright arpeggiated electro with an idol-pop hook. E major, 160
  akiba: {
    bpm: 160, key: 64, scale: MAJ, sc: 0.5, form: 'A B A2 B', dl: 3,
    pad: { cut: 3000, a: 0.1, r: 0.4, g: 0.6 }, bass: { p: 'sawbass', g: 0.31 }, arp: { p: 'chip', g: 0.34, oct: 12, lv: 1, pan: 0.6, alt: 1, dly: 0.25 },
    tr: { lead: { p: 'idol', g: 0.53, lv: 2, rev: 0.25, dly: 0.3 }, bell: { p: 'glass', g: 0.42, lv: 1, rev: 0.3, dly: 0.3 } },
    dp: FOUR, bp: { a: 'r.R.r.R.r.R.r.R.', b: 'r.R.rrR.r.R.r.Rf' }, ap: { a: '0213021302130213', b: '0123321001233210' },
    sec: {
      A: { ch: '4 5 3 6 4 5 1 1', dr: 'a a a b a a a f', bs: 'a a a b', ar: 'a', mel: { bell: "1/4 3/4 5/4 6/4 | 5/8 2/4 7,/4 | 3/4 5/4 7/4 5/4 | 6/8 3/8 | 1/4 3/4 5/4 6/4 | 7/8 5/4 2'/4 | 1'/6 7/2 5/8 | 2/4 3/4 5/4 7/4" } },
      B: { ch: '4 5 3 6 4 5 1 1', dr: 'b a b a b a b f', bs: 'b', ar: 'b', mel: { lead: HOOK } },
      A2: { ch: '4 5 3 6 4 5 1 1', dr: 'a b a b a b a f', bs: 'a a a b', ar: 'b', mel: { lead: "1/4 3/4 5/4 6/4 | 5/8 2/4 7,/4 | 3/4 5/4 7/4 5/4 | 6/8 3/8 | 1/4 3/4 5/4 6/4 | 7/8 5/4 2'/4 | 1'/6 7/2 5/8 | 2/4 3/4 5/4 7/4", bell: "./8 1'/4 3'/4 | ./16 | ./8 7/4 2'/4 | ./16 | ./8 1'/4 3'/4 | ./16 | ./8 5'/8 | ./16" } },
    },
  },
  // ------------------------------------------------------------ asakusa: festival drums and koto over a modern beat. E, the in scale, 126
  asakusa: {
    bpm: 126, key: 64, scale: INS, harm: PHR, sc: 0.3, form: 'A A2 B A2', dl: 3, vol: 0.94,
    pad: { cut: 1900, a: 0.3, r: 0.8, g: 0.5 }, bass: { p: 'fmbass', g: 0.23 }, arp: { p: 'shami', g: 0.7, lv: 1, pan: -0.3, rev: 0.2 },
    tr: { koto: { p: 'koto', g: 1.0, rev: 0.3, dly: 0.2 }, lead: { p: 'shaku', g: 0.62, lv: 1, rev: 0.45, dly: 0.25 } },
    dp: TAIKO, bp: { a: 'r-----r-r---r-u-', b: 'r--r--r-r--r-ru-' }, ap: { a: '0..0..0.2..0..2.', b: '0.20.0.20.20.2.3' },
    sec: {
      A: { ch: '1 1 2 1 4 4 2 1', dr: 'a a a b a a a f', bs: 'a', ar: 'a', mel: { koto: "1'/3 5/3 4/2 3/4 4/4 | 5/3 4/3 3/2 1/8 | 2/3 3/3 5/2 4/4 3/4 | 4/6 3/2 1/8 | 3/3 4/3 5/2 1'/4 5/4 | 4/3 5/3 4/2 3/8 | 2/4 3/4 2/4 5,/4 | 1/6 2/2 1/8" } },
      A2: { ch: '1 1 2 1 4 4 2 1', dr: 'b a b a b a b f', bs: 'b', ar: 'b', mel: { koto: "1'/3 5/3 4/2 3/4 4/4 | 5/3 4/3 3/2 1/8 | 2/3 3/3 5/2 4/4 3/4 | 4/6 3/2 1/8 | 3/3 4/3 5/2 1'/4 5/4 | 4/3 5/3 4/2 3/8 | 2/4 3/4 2/4 5,/4 | 1/6 2/2 1/8", lead: "./16 | ./8 4/8 | ./16 | ./8 1'/8 | ./16 | ./8 5/8 | ./16 | 2'/8 1'/8" } },
      B: { ch: '6 6 7 7 4 4 2 2,1', dr: 'p p p b p p b f', bs: 'a', ar: 'a', mel: { lead: "5/12 4/4 | 3/16 | 2'/12 1'/4 | 5/16 | 1'/8 5/8 | 4/16 | 3/8 2/8 | 2/8 1/8", koto: "./8 1/2 3/2 5/4 | ./16 | ./8 2/2 3/2 5/4 | ./16 | ./8 3/2 5/2 1'/4 | ./16 | ./8 5,/2 2/2 3/4 | ./16" } },
    },
  },
  // ------------------------------------------------------------ tower: tense, industrial, a pulse that keeps climbing. F minor, 140
  tower: {
    bpm: 140, key: 65, scale: MIN, sc: 0.5, form: 'A A2 B A2', dl: 3,
    pad: { cut: 2000, a: 0.4, r: 0.8, g: 0.55 }, bass: { p: 'pulse', g: 0.25 }, arp: { p: 'pluck', g: 0.34, lv: 1, pan: 0.5, alt: 1, dly: 0.35, rev: 0.2 },
    tr: { lead: { p: 'strings', g: 0.42, lv: 1, rev: 0.4, dly: 0.2 }, bell: { p: 'bell', g: 0.32, lv: 2, rev: 0.5, dly: 0.3 } },
    dp: HEAVY, bp: { a: 'r.rrr.rrr.rrr.rR', b: 'rrrrrrrrrrrrr.RR' }, ap: { a: '0.1.2.1.0.1.2.3.', b: '0123012301234567' },
    sec: {
      A: { ch: '1 1 3 3 4 4 5M 5M', dr: 'a a a b a a a f', bs: 'a', ar: 'a', mel: { lead: "1/16 | 2/16 | 3/16 | 4/8 5/8 | 4/16 | 5/16 | 5/8 #7/8 | 1'/8 2'/8" } },
      A2: { ch: '1 1 3 3 4 4 5M 5M', dr: 'b a b a c c c f', bs: 'a a a a a a b b', ar: 'a a a a b b b b', mel: { lead: "1/16 | 2/16 | 3/16 | 4/8 5/8 | 4/16 | 5/16 | 5/8 #7/8 | 1'/8 2'/8", bell: "./8 5/4 1'/4 | ./16 | ./8 7/4 3'/4 | ./16 | ./8 1'/4 4'/4 | ./16 | ./8 2'/4 5'/4 | ./16" } },
      B: { ch: '6 6 7 7 1 1 b2M 5M', dr: 'c b c b c b c f', bs: 'a', ar: 'b', mel: { lead: "3/12 1/4 | 6,/16 | 4/12 2/4 | 7,/16 | 5/8 3/8 | 1/16 | 4/8 b2/8 | 1/8 #7,/8" } },
    },
  },
  // ============================================================ boss themes (chosen from the boss's name; ph = one movement per phase)
  // 土蜘蛛: heavy and mechanical. D minor with the flat second, 150 -> 162
  tsuchi: {
    bpm: 150, key: 62, scale: MIN, sc: 0.55, dl: 3, ph: [{ form: 'A A2 B A2', bpm: 150 }, { form: 'A2 B A2 B', bpm: 156 }, { form: 'C B C B', bpm: 162, tp: 1 }],
    pad: { cut: 1700, a: 0.2, r: 0.5, g: 0.55 }, bass: { p: 'fmbass', g: 0.28 }, arp: { p: 'pluck', g: 0.3, lv: 1, pan: 0.5, alt: 1, dly: 0.3 },
    tr: { lead: { p: 'lead', g: 0.55, oct: -12, rev: 0.3, dly: 0.3 } },
    dp: HEAVY, bp: { a: 'r.rr.r.rh.r.rr.h', b: 'r.rr.r.rf.r.s.f.', c: 'rrr.rrr.rrh.rrh.' }, ap: { a: '0.0.1.0.0.0.1.0.', b: '0101010101010101' },
    sec: {
      A: { ch: '1o 1o 1o b2M 1o 1o 3 b2M', dr: 'a a a b a a a f', bs: 'a a a b', ar: 'a' },
      A2: { ch: '1o 1o 1o b2M 1o 1o 3 b2M', dr: 'a b a b a b a f', bs: 'a a a b', ar: 'a', mel: { lead: "1'/8 b2'/8 | 1'/12 7/4 | 1'/8 b2'/4 3'/4 | b2'/16 | 1'/8 b2'/8 | 3'/12 b2'/4 | 5'/8 4'/4 b2'/4 | 1'/16" } },
      B: { ch: '6 6 4 4 b2M b2M 5M 5M', dr: 'c c c b c c c f', bs: 'b', ar: 'b', mel: { lead: "3'/8 1'/8 | 6/12 1'/4 | 4'/8 1'/8 | 6/16 | 4'/8 b2'/8 | 6/8 b2'/8 | 2'/8 #7/8 | 5/8 #7/4 2'/4" } },
      C: { ch: '1o 1o b2M 1o 1o 3 b2M 5M', dr: 'c c c b c c c f', bs: 'c', ar: 'b', mel: { lead: "1'/8 b2'/8 | 1'/12 7/4 | 1'/8 b2'/4 3'/4 | b2'/16 | 1'/8 b2'/8 | 3'/12 b2'/4 | 5'/8 4'/4 b2'/4 | #7/16" } },
    },
  },
  // ヒバナ: hyper idol electro that keeps quoting the Akihabara hook. C# minor / E major, 176 -> 188
  hibana: {
    bpm: 176, key: 64, scale: MAJ, sc: 0.55, dl: 3, ph: [{ form: 'A B A B', bpm: 176 }, { form: 'B A B A', bpm: 182 }, { form: 'B B A B', bpm: 188, tp: 1 }],
    pad: { cut: 3200, a: 0.08, r: 0.35, g: 0.6 }, bass: { p: 'sawbass', g: 0.31 }, arp: { p: 'chip', g: 0.3, oct: 12, pan: 0.6, alt: 1, dly: 0.25 },
    tr: { lead: { p: 'lead', oct: -12, g: 0.45, rev: 0.25, dly: 0.3 }, hook: { p: 'idol', g: 0.47, rev: 0.25, dly: 0.3 }, bell: { p: 'glass', g: 0.26, rev: 0.3, dly: 0.3 } },
    dp: FOUR, bp: { a: 'rRrRrRrRrRrRrRrR', b: 'r.R.rrR.r.R.rRrf' }, ap: { a: '0213021302130213', b: '0123321001233210' },
    sec: {
      A: { ch: '6 4 5 1 6 4 5 3M', dr: 'b a b a b a b f', bs: 'a', ar: 'a', mel: { lead: "6/4 1'/4 3'/4 1'/4 | 2'/6 1'/2 6/8 | 7/4 2'/4 4'/4 2'/4 | 3'/8 2'/4 1'/4 | 6/4 1'/4 3'/4 5'/4 | 6'/6 5'/2 3'/8 | 2'/4 4'/4 5'/4 7'/4 | 7'/8 #5'/8" } },
      B: { ch: '4 5 3 6 4 5 6 6', dr: 'b b b a b b b f', bs: 'b', ar: 'b', mel: { hook: HOOK, bell: "./16 | ./16 | ./16 | ./8 6/4 1'/4 | ./16 | ./16 | 3'/8 2'/4 1'/4 | 6/16" } },
    },
  },
  // ホオズキ: taiko-driven, heavy, swaggering (shuffled). E, the in scale, 116 -> 128
  hozuki: {
    bpm: 116, key: 64, scale: INS, harm: PHR, swing: 0.3, sc: 0.4, dl: 3, vol: 0.9, ph: [{ form: 'A A2 B A2', bpm: 116 }, { form: 'A2 B A2 B', bpm: 122 }, { form: 'B A2 B A2', bpm: 128 }],
    pad: { cut: 1600, a: 0.2, r: 0.6, g: 0.5 }, bass: { p: 'fmbass', g: 0.27 }, arp: { p: 'shami', g: 0.75, pan: -0.3, rev: 0.2 },
    tr: { lead: { p: 'shaku', g: 0.65, rev: 0.4, dly: 0.25 }, koto: { p: 'koto', g: 0.95, rev: 0.3, dly: 0.2 } },
    dp: { a: 'd:X.....x.X..x.... K:X.......X....... S:....X.......X... a:..x...x...x...x. n:......x.......xx', b: 'd:X..x..x.X..x..x. K:X.....x.X....... S:....X.......X..x a:..x.......x.....', f: 'd:X.x.X.x.X.XXXXXX S:............x.xx K:X.......X.......' },
    bp: { a: 'r..r.r..u..r.r.r', b: 'r..r.rr.u.r.f.r.' }, ap: { a: '0..0.2..0..0.2.3', b: '0.20.0.20.20.2.3' },
    sec: {
      A: { ch: '1o 1o 1o 2 1o 1o 7 2', dr: 'a a a b a a a f', bs: 'a a a b', ar: 'a' },
      A2: { ch: '1o 1o 1o 2 1o 1o 7 2', dr: 'a b a b a b a f', bs: 'a a a b', ar: 'a', mel: { lead: "4/6 5/2 4/4 3/4 | 1/12 ./4 | 4/6 5/2 1'/4 5/4 | 3/12 ./4 | 1'/6 5/2 4/4 3/4 | 4/8 1/8 | 3/4 2/4 3/4 5/4 | 2/12 ./4" } },
      B: { ch: '4 4 6 6 2 2 5o 5o', dr: 'b b b a b b b f', bs: 'b', ar: 'b', mel: { koto: "3/3 3/3 5/2 4/8 | 3/3 3/3 1/10 | 5/3 5/3 1'/2 5/8 | 4/3 4/3 3/10 | 2'/4 1'/4 5/4 3/4 | 2/8 3/8 | 4/4 4/4 4/2 4/2 4/4 | 4/2 4/2 4/2 4/2 2'/4 1'/4" } },
    },
  },
  // 八咫烏: soaring and urgent. F minor, 168 -> 180
  yata: {
    bpm: 168, key: 65, scale: MIN, sc: 0.55, dl: 3, ph: [{ form: 'A B A B', bpm: 168 }, { form: 'B A B A', bpm: 174 }, { form: 'B B A B', bpm: 180, tp: 2 }],
    pad: { cut: 2800, a: 0.3, r: 0.7, g: 0.6 }, bass: { p: 'reese', g: 0.27 }, arp: { p: 'pluck', g: 0.4, pan: 0.5, alt: 1, dly: 0.3, rev: 0.15 },
    tr: { lead: { p: 'lead', oct: -12, g: 0.5, rev: 0.35, dly: 0.35 }, str: { p: 'strings', g: 0.24, rev: 0.4 } },
    dp: DNB, bp: { a: 'r--r--r---r-r-f-', b: 'r-r-r-r-r-r-f-s-' }, ap: { a: '0213021302130213', b: '0123012301230132' },
    sec: {
      A: { ch: '6 7 1 1 6 7 5M 5M', dr: 'a b a c g b a f', bs: 'a', ar: 'a', mel: { lead: "3/8 5/8 | 7/8 2'/8 | 3'/12 2'/4 | 1'/16 | 3/8 5/8 | 7/8 4'/8 | 5'/12 4'/4 | 2'/8 #7/8", str: "1/16 | 2/16 | 3/16 | 3/16 | 1/16 | 2/16 | 2/16 | #7,/16" } },
      B: { ch: '4 5 3 6 4 5M 1 1', dr: 'g b g c g b g f', bs: 'b', ar: 'b', mel: { lead: "4/4 6/4 1'/8 | 5/4 7/4 2'/8 | 3'/8 2'/4 3'/4 | 3'/12 1'/4 | 4/4 6/4 1'/4 4'/4 | 5'/8 #7'/4 5'/4 | 1''/16 | 5'/8 1'/8", str: "4/16 | 5/16 | 5/16 | 6/16 | 6/16 | #7/16 | 1'/16 | 1'/16" } },
    },
  },
  // 静かの海. Each threshold starts with D–A–C♯–D, first in long notes,
  // then in 3+3+2, finally against a moving bass. D and A are also the
  // two sword harmonics. No plucked string or metallic backbeat here.
  emperor: {
    bpm: 112, key: 62, scale: MIN, sc: .28, dl: 3, vol: .91, wet: .94, crash: 0, rise: 0,
    ph: [{ form: 'Throne Tide', bpm: 112 }, { form: 'Wings Flight', bpm: 144 }, { form: 'Umbra Crown', bpm: 168 }],
    pad: { cut: 1560, a: .38, r: .52, g: .37, rev: .26 },
    bass: { p: 'sub', g: .34 },
    arp: { p: 'glass', g: .19, pan: .41, alt: 1, rev: .23, dly: .08 },
    tr: {
      lead: { p: 'diapason', oct: -12, g: .34, pan: -.09, rev: .28 },
      cantus: { p: 'strings', oct: -12, g: .21, pan: .27, rev: .24 },
      toll: { p: 'temple', oct: -24, g: .23, pan: -.26, rev: .46 },
    },
    dp: {
      a: 'd:X.........o..... u:......o.........',
      b: 'd:X.....x......... D:..........x..o..',
      c: 'd:X............... t:......o.x....... u:..........x.....',
      d: 'k:X.....x......... d:X...........x... D:...o....x....... t:..............o.',
      e: 'k:X.........x..... D:......x......o.. u:...o....X.......',
      f: 'd:X.....x...X..... D:...x....x.....x. u:............o...',
      g: 'K:X.....x.X....x.. D:...x......x..... S:........x....... d:X...........o...',
      h: 'K:X..x..x...x..... u:........x....x.. d:X.....x......... t:............o.x.',
      i: 'd:X..x..x.X....... D:....x.....X..... K:X.......o.......',
    },
    bp: { hold: 'r---------------', gap: 'r---------......', step: 'r-----f-r-------',
          turn: 'r--f--r-r---R---', drive: 'r--r--f-r---r-f-', climb: 'r-----R.r--f--R-' },
    ap: { a: '0..2..1.........', b: '...1..2.3....2..', c: '0.1.2...1.2.3...' },
    sec: {
      Throne: { ch: '1o 67/1 47 5s,5M 19 37 67 5s,5M7', dr: 'a - a b a b a c', bs: 'hold hold gap hold hold gap hold gap', mel: {
        lead: "1/6 5/6 #7/2 ~1'/2 | 1'/10 ~6/4 ./2 | 6/6 4/4 ~3/2 ~4/4 | 1/8 ~#7,/6 ./2 | 5/8 3/4 ~2/4 | 3/8 ~7/6 ./2 | 6/8 1'/4 ~3'/4 | 2'/6 1'/2 ~#7/4 ./4",
        toll: "1/12 ./4 | ./16 | ./16 | ./16 | 5/10 ./6 | ./16 | ./16 | ./16",
      } },
      Tide: { ch: '67 79 17/5 1 47 67 5s 5M7', dr: 'a b a c b a b a', bs: 'hold gap step hold step hold hold gap', mel: {
        lead: "3'/8 1'/6 ./2 | 7/8 ~2'/4 4'/4 | 3'/10 2'/2 ~1'/4 | 5/12 ./4 | 6/4 1'/4 4'/6 ~3'/2 | 1'/8 ~6/8 | 5/8 2'/4 ~1'/4 | #7/8 5/4 ./4",
        cantus: "1/12 3/4 | 4/8 2/8 | 3/10 ~1/6 | ./16 | 4/12 ~6/4 | 3/8 1/8 | 1/8 ~2/8 | 4/8 ~2/6 ./2",
      } },
      Wings: { ch: '1o 7/1 67 5M 47 1/3 67 5s,5M7', dr: 'd e d f d e d c', bs: 'step turn step gap turn step turn gap', ar: 'a - b - a b a -', mel: {
        lead: "1/3 5/3 #7/2 ~1'/6 ./2 | 7/6 ~5/2 4/4 2/4 | 3/3 6/3 1'/2 3'/8 | 2'/6 #7/2 5/4 ./4 | 4/3 6/3 1'/2 4'/8 | 3'/6 1'/2 5/4 ~3/4 | 6/6 5/2 ~3/4 1/4 | 2/6 1/2 ~#7,/4 ./4",
        cantus: "./8 3/4 5/4 | 4/6 ~2/2 7,/8 | 1/10 ~3/6 | 2/12 ./4 | 1/8 4/8 | 3/8 ~1/8 | 3/12 ~6/4 | 5/12 ./4",
      } },
      Flight: { ch: '37 79 47 67 37/5 79 67,4 5M7', dr: 'e d f d e d f a', bs: 'step step turn step turn step step gap', ar: '- b a - a b c -', mel: {
        lead: "5/4 7/4 3'/6 2'/2 | 7/8 4'/8 | 4'/4 ~3'/4 1'/4 6/4 | 3'/10 ./4 1'/2 | 7/4 5/4 3/6 ~4/2 | 2/6 4/2 7/4 2'/4 | 1'/6 6/2 4/4 1/4 | 5/8 #7/4 ./4",
        toll: "3/8 ./8 | ./16 | ./16 | ./16 | 5/8 ./8 | ./16 | ./16 | ./16",
      } },
      Umbra: { ch: '1o 67 4 5M7 1/3 47 67,7 5s,5M7', pd: 0, dr: 'g h g i g h g c', bs: 'drive climb drive turn climb drive step gap', ar: '- a - b - c a -', mel: {
        lead: "1/3 5/3 #7/2 ~1'/4 5/4 | 6/3 1'/3 3'/2 1'/6 ./2 | 4/3 6/3 1'/2 4'/6 3'/2 | 2'/8 #7/6 ./2 | 1'/6 3'/2 5'/4 3'/4 | 4'/6 1'/2 6/4 4/4 | 3/4 6/4 2/4 4/4 | 5/6 1'/2 #7/4 ./4",
        cantus: "1/8 ~3/8 | 3/12 1/4 | 1/8 ~4/8 | 2/8 ~4/6 ./2 | 3/8 5/8 | 6/6 4/2 1/8 | 1/8 2/8 | 1/8 ~#7,/4 ./4",
      } },
      Crown: { ch: '67 79 1 37/5 47 67 5s 5M7', dr: 'h g h i h g f a', bs: 'climb drive climb drive turn climb step gap', ar: 'c - a b c a - -', mel: {
        lead: "1'/8 6/4 ~5/4 | 7/6 1'/2 2'/8 | 3'/12 5'/4 | 5'/8 3'/4 7/4 | 4'/6 ~3'/2 1'/4 6/4 | 3'/6 1'/2 6/8 | 5/4 1'/4 2'/4 1'/4 | #7/10 ./6",
        cantus: "3/6 1/2 3/8 | 4/6 2/2 4/8 | 5/8 3/8 | 7/6 5/2 3/8 | 4/8 ~1/8 | 3/8 ~1/8 | 2/8 5/8 | 4/6 2/4 ./6",
        toll: "./16 | ./16 | 1/8 ./8 | ./16 | ./16 | ./16 | ./16 | 5/8 ./8",
      } },
    },
  },
  // Mikage. Each phase also works from its first downbeat when a health threshold cuts a phrase short.
  mikage: {
    bpm: 136, key: 62, scale: MIN, sc: 0.46, dl: 3,
    ph: [{ form: 'P P2', bpm: 136 }, { form: 'F G', bpm: 160 }, { form: 'R R2', bpm: 176 }],
    pad: { cut: 2450, a: 0.28, r: 0.56, g: 0.52 }, bass: { p: 'reese', g: 0.265 },
    arp: { p: 'koto', g: 0.39, pan: 0.38, alt: 1, rev: 0.22, dly: 0.12 },
    tr: {
      koto: { p: 'koto', oct: -12, g: 0.9, pan: 0.17, rev: 0.28, dly: 0.18 },
      lead: { p: 'lead', oct: -12, g: 0.43, rev: 0.26, dly: 0.17 },
      shaku: { p: 'shaku', oct: -12, g: 0.53, pan: -0.12, rev: 0.31, dly: 0.18 },
      bell: { p: 'bell', g: 0.19, pan: 0.31, rev: 0.37, dly: 0.18 },
      str: { p: 'strings', oct: -12, g: 0.25, pan: -0.23, rev: 0.29 },
    },
    dp: {
      ...BREAKS,
      p: 'd:X.....x....x.... a:....o.......x... r:........x.......',
      q: 'd:X.....x.X.....x. a:....x.......x.o. n:..........x.....',
      t: 'd:X.....x......... n:...o.x....x.xx.. D:........X...x...',
      v: 'k:X.........X..... s:....X..o....X... d:x.....x......... h:..x.x.x...x.x.oo',
      r: 'K:X.....x...X..... s:....X.......X..o d:X.......x.....x. h:x.xxx.x.x.xxx.x.',
      s: 'K:X..x......X..x.. s:....X..o....X... D:......x.......x. h:x.xo..xox.x.x.oo o:......x.........',
      u: 'K:X.....x.X....... s:....X...x.x.X... d:X..o..x.....X... n:.........o.o....',
    },
    bp: { ...REESE, p: 'r---------------', q: 'r-----f-r-----R-', r: 'r.rr--R.r--r--f.', s: 'r--r..f.r-r-R-r.' }, ap: PULSE,
    sec: {
      P: { ch: CHANT, dr: 'p p q p p q p t', bs: 'p p p h p q p h', mel: { koto: THEME, str: BOW } },
      P2: { ch: CHANT, dr: 'q p q t q p m n', bs: 'q p q d q h d h', ar: 'a d a - a d a e', mel: {
        shaku: ANSWER, str: BOW, bell: "./16 | ./12 3/4 | ./16 | ./10 2/3 4/3 | 1/8 ./8 | ./16 | ./12 1/4 | ./16",
      } },
      F: { ch: RUN, dr: 'v l j w v b v z', bs: 'a b a g a e c f', ar: 'b a b a c a b -', mel: {
        lead: RUSH, str: "1/10 3/6 | 5/8 3/8 | 1/6 ~3/10 | 4/10 1/6 | 7,/8 3/8 | 2/12 4/4 | 6/8 3/8 | 1/8 ~#7,/8",
        bell: "./16 | ./8 5/3 3/3 1/2 | ./16 | ./12 4/4 | ./16 | ./8 4/4 2/4 | ./16 | ./10 2/2 #7,/4",
      } },
      G: { ch: TURN, dr: 'm n v l v w v u', bs: 'h d a e b a g f', ar: 'd - a b a b c e', mel: {
        shaku: BRIDGE, koto: "./8 3/4 6/4 | ./16 | ./10 3/3 5/3 | ./8 1/3 3/3 5/2 | ./16 | ./12 3/2 5/2 | 6/4 3/4 4/4 2/4 | 1/6 ~#7,/2 2/4 ./4",
        str: "1/10 3/6 | 4/8 ~2/8 | 3/8 5/8 | 3/8 ~1/8 | 4/8 6/8 | 5/8 3/8 | 1/8 2/8 | 1/8 ~#7,/6 ./2",
      } },
      R: { ch: '1o 1o 67/1 7/1 47 17/5 67 5s,5M7', pd: 0, dr: 'r s r u r s r z', bs: 'r s r r g s c f', ar: '- d - d a d a -', mel: {
        koto: "5/3 1'/3 2'/2 3'/4 2'/2 1'/2 | ./6 5/3 1'/3 5/4 | 6/3 1'/3 3'/2 1'/4 6/4 | ./6 4/3 7/3 4/4 | 6/3 1'/3 3'/2 4'/4 3'/4 | 1'/6 5/2 7/4 5/4 | 3/3 6/3 5/2 4/4 3/4 | 2/6 1/2 #7,/4 ./4",
        str: "1/12 5,/4 | 1/8 5/8 | 3/12 1/4 | 2/8 ~4/8 | 4/8 6/8 | 5/6 ~3/10 | 1/6 3/6 ~1/4 | 1/8 ~#7,/8",
      } },
      R2: { ch: CHANT, dr: 'r s v s r s r u', bs: 'g s g s r b c f', ar: 'c a c a c a b -', mel: {
        lead: ANSWER, koto: ECHO,
        str: "1/6 3/6 ~5/4 | 6/8 ~3/8 | 7,/6 3/6 ~5/4 | 4/10 2/6 | 1/8 4/8 | 5/8 ~3/8 | 6,/4 1/4 3/8 | 1/8 ~#7,/4 ./4",
        bell: "5,/3 1/3 2/2 3/8 | ./16 | ./16 | ./8 4/4 5/4 | ./16 | ./16 | ./8 1/8 | ./16",
      } },
    },
  },
};

// ------------------------------------------------------------------ compile
const degOf = (tok, sc) => {
  let i = 0, acc = 0; while (tok[i] === 'b' || tok[i] === '#') { acc += tok[i] === '#' ? 1 : -1; i++; }
  const d = +tok[i] - 1; let oct = 0; for (i++; i < tok.length; i++) oct += tok[i] === "'" ? 1 : tok[i] === ',' ? -1 : 0;
  return sc[d % sc.length] + 12 * (Math.floor(d / sc.length) + oct) + acc;
};
function parseChord(tok, sc, key) {
  const [c, bs] = tok.split('/'); let i = 0, acc = 0; while (c[i] === 'b' || c[i] === '#') { acc += c[i] === '#' ? 1 : -1; i++; }
  const d = +c[i] - 1, fl = c.slice(i + 1), n = sc.length, at = (k) => sc[(d + k) % n] + 12 * Math.floor((d + k) / n);
  let third = at(2) - at(0), fifth = at(4) - at(0); if (acc || /[Mm]/.test(fl)) fifth = 7;
  if (fl.includes('M')) third = 4; if (fl.includes('m')) third = 3; if (fl.includes('s')) third = 5;
  let tones = fl.includes('o') ? [0, 7] : [0, third, fifth];
  if (fl.includes('7')) tones.push(fl.includes('M') && third === 4 && at(6) - at(0) === 11 && d !== 0 ? 10 : at(6) - at(0));
  if (fl.includes('9')) tones.push(at(8) - at(0));
  const root = (((key + at(0) + acc) % 12) + 12) % 12;
  return { root, tones, bass: bs ? (((key + degOf(bs, sc)) % 12) + 12) % 12 : root, name: tok, sev: at(6) - at(0), sec: at(1) - at(0) };
}
function parseMel(str, sc, warn, mul = 1) {
  const ev = []; let pos = 0;
  for (const tk of str.trim().split(/\s+/)) {
    if (tk === '|') { if (pos % 16) warn(`bar line at step ${pos} (not a multiple of 16) in "${str.slice(0, 30)}…"`); continue; }
    const [h, l] = tk.split('/'), len = (l ? +l : 2) * mul;
    if (h === '.') { pos += len; continue; }
    if (h === '=') { if (ev.length) ev[ev.length - 1][2] += len; pos += len; continue; }
    const sl = h[0] === '~'; ev.push([pos, degOf(sl ? h.slice(1) : h, sc), len, sl ? 1 : 0, 0]); pos += len;
  }
  for (let i = 0; i < ev.length - 1; i++) if (ev[i + 1][3] && ev[i][0] + ev[i][2] >= ev[i + 1][0]) ev[i][4] = 1;   // tied into a slur: no release
  return { ev, len: pos };
}
const perBar = (s, n) => { if (!s) return null; const t = s.trim().split(/\s+/); return Array.from({ length: n }, (_, i) => t[i % t.length]); };
// song -> playable tables (cached on the song)
export function compile(id) {
  const S = SONGS[id]; if (!S) return null; if (S.c) return S.c;
  const warns = [], warn = (m) => warns.push(`${id}: ${m}`), harm = S.harm || S.scale, C = { id, warns, sec: {} };
  const dpat = {}; for (const k in S.dp || {}) { dpat[k] = {}; for (const part of S.dp[k].split(/\s+/)) { const [ch, p] = part.split(':'); dpat[k][ch] = p.padEnd(16, '.'); if (p.length > 16) warn(`drum pattern ${k}:${ch} has ${p.length} steps`); } }
  for (const k in S.bp || {}) if (S.bp[k].length !== 16) warn(`bass pattern ${k} has ${S.bp[k].length} steps`);
  for (const k in S.ap || {}) if (S.ap[k].length !== 16) warn(`arp pattern ${k} has ${S.ap[k].length} steps`);
  for (const name in S.sec) {
    const s = S.sec[name], toks = s.ch.trim().split(/\s+/), bars = toks.length;
    const ch = toks.map((t) => { const p = t.split(','); return p.map((x, i) => Object.assign(parseChord(x, harm, S.key), { at: Math.round(i * 16 / p.length), len: Math.round(16 / p.length) })); });
    const pick = (line, table, what) => { const a = perBar(line, bars); if (!a) return null; return a.map((k) => { if (k === '-') return null; if (!table[k]) { warn(`${name}: unknown ${what} pattern "${k}"`); return null; } return table[k]; }); };
    const mel = {};
    for (const tr in s.mel || {}) { const m = parseMel(s.mel[tr], S.scale, warn, s.mul || 1); if (m.len !== bars * 16) warn(`${name}.${tr}: ${m.len} steps for ${bars} bars (${bars * 16})`); if (!S.tr || !S.tr[tr]) warn(`${name}: no track "${tr}"`); const by = {}; for (const e of m.ev) (by[e[0]] || (by[e[0]] = [])).push(e); mel[tr] = by; }
    C.sec[name] = { name, bars, ch, dr: pick(s.dr, dpat, 'drum'), bs: pick(s.bs, S.bp || {}, 'bass'), ar: pick(s.ar, S.ap || {}, 'arp'), mel, pd: s.pd, o: s };
  }
  const forms = S.ph ? S.ph.map((p) => p.form) : [S.form];
  C.forms = forms.map((f) => f.trim().split(/\s+/)); for (const f of C.forms) for (const n of f) if (!C.sec[n]) warn(`form names unknown section "${n}"`);
  return (S.c = C);
}
// bass / arp pattern characters -> semitones above the chord root
const BASS = { r: 0, R: 12, f: 7, F: -5, h: 1 };
export const bassNote = (ch, c, lo) => { const root = lo + ((c.bass - lo) % 12 + 12) % 12; return root + (ch === 't' ? c.tones[1 % c.tones.length] : ch === 's' ? c.sev : ch === 'u' ? c.sec : ch === 'd' ? c.sev - 12 : BASS[ch] || 0); };
export const arpNote = (i, c, lo) => { const n = c.tones.length, root = lo + ((c.root - lo) % 12 + 12) % 12; return root + c.tones[i % n] + 12 * Math.floor(i / n); };
// pad voicing: every chord tone folded into one octave above lo (smooth voice leading for free), plus the root below
export const padNotes = (c, lo) => { const out = [lo - 12 + ((c.bass - lo) % 12 + 12) % 12]; for (const t of c.tones) out.push(lo + ((c.root + t - lo) % 12 + 12) % 12); return out; };
