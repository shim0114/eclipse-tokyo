// The soundtrack as data, in a small notation.
//  key / scale: melodies are written in SCALE DEGREES (1..7, ' = octave up, , = octave down, # b = accidental),
//    "deg/len" with len in 16th notes (default 2); "." rest, "=" tie (extends the last note), "~" slur, "|" bar line (checked).
//  ch: one chord per bar as a degree of the harmonic scale: 1 6 4 5M ... flags M m (third), 7 9 (added), s (sus4), o (fifth only);
//    "a,b" splits the bar.  dr / bs / ar: one pattern name per bar (repeats if shorter), patterns are 16-step strings.
//  bass steps: r root, R octave, f fifth, F fifth below, t third, s seventh, u second, d seventh below, h half step up, - hold, . rest
//  arp steps: 0..7 chord tone (wrapping up the octaves), - hold, . rest.  drum steps: x hit, X accent, o ghost.
const MIN = [0, 2, 3, 5, 7, 8, 10], MAJ = [0, 2, 4, 5, 7, 9, 11], PHR = [0, 1, 3, 5, 7, 8, 10], INS = [0, 1, 5, 7, 8];

// shared material: the game's theme (title), its bridge, the Akihabara hook (Hibana quotes it), the Shibuya fight tune
const THEME = "5/6 5/2 1'/8 | 7/6 6/2 5/8 | 4/6 4/2 7/8 | 6/6 5/2 4/8 | 3/4 4/4 5/4 6/4 | 1'/6 7/2 5/8 | 6/6 5/2 4/4 3/4 | 2/10 #7,/6";
const BRIDGE = "3'/8 1'/4 6/4 | 2'/8 7/4 4/4 | 7/6 2'/2 7/4 5/4 | 1'/12 ./4 | 3'/8 1'/4 3'/4 | 4'/8 2'/4 7/4 | 5'/12 4'/4 | 2'/8 #7/8";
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

export const SONGS = {
  // ------------------------------------------------------------ title: the game's theme. D minor, 84 — rain, neon, pride
  title: {
    bpm: 84, key: 62, scale: MIN, sc: 0.25, form: 'I A A2 B A3', loop: 1, dl: 3, vol: 0.95, crash: 0, wet: 1.4,
    pad: { cut: 1700, a: 0.9, r: 1.6, g: 0.62 }, bass: { p: 'sub', g: 0.3 }, arp: { p: 'ep', g: 0.6, rev: 0.3 },
    tr: { koto: { p: 'koto', g: 0.95, rev: 0.35, dly: 0.2 }, lead: { p: 'lead', g: 0.47, rev: 0.4, dly: 0.35 }, bell: { p: 'bell', g: 0.36, rev: 0.5, dly: 0.3 }, str: { p: 'strings', g: 0.28, rev: 0.4 } },
    dp: { a: 'k:x.........x..... r:....x.......x... h:..x...x...x...x.', b: 'k:x.....x...x..... r:....x.......x..x h:..x...x...x...xx o:..............x.', f: 'k:x.......x....... r:....x.......x... t:..........x..x.. u:............x.xx' },
    bp: { a: 'r---------------', b: 'r-------r-----f-' }, ap: { a: '0.1.2.3.2.1.2.1.', b: '0.2.1.3.2.4.3.2.' },
    sec: {
      I: { ch: '1 6 1 6', ar: 'a', mel: { bell: "5/8 1'/8 | ./16 | 5/8 2'/8 | ./8 1'/8" } },
      A: { ch: '1 6 3 7 4 1 6 5M', bs: 'a', ar: 'a', mel: { koto: THEME } },
      A2: { ch: '1 6 3 7 4 1 6 5M', bs: 'b', ar: 'b', dr: 'a a a b a a a f', mel: { lead: THEME, koto: './8 1/2 3/2 5/4 | ./8 6,/2 1/2 3/4 | ./8 3/2 5/2 7/4 | ./8 7,/2 2/2 4/4 | ./16 | ./8 5/2 3/2 1/4 | ./16 | ./8 5,/2 #7,/2 2/4' } },
      B: { ch: '6 7 5 1 6 7 1s 5M', bs: 'b', ar: 'b', dr: 'a a a b a a b f', mel: { lead: BRIDGE, str: '1/16 | 2/16 | 2/16 | 1/16 | 3/16 | 4/16 | 5/16 | 5/8 #7/8' } },
      A3: { ch: '1 6 3 7 4 1 6 5M', bs: 'b', ar: 'b', dr: 'b a b a b a b f', mel: { lead: THEME, bell: "5/6 5/2 1'/8 | ./16 | 4/6 4/2 7/8 | ./16 | ./16 | 1'/6 7/2 5/8 | ./16 | 2/16", str: '1/16 | 1/16 | 1/16 | 7,/16 | 7,/16 | 6,/16 | 6,/16 | 5,/8 #7,/8' } },
    },
  },
  // ------------------------------------------------------------ calm: arrivals and dialogue. D minor, 72 — electric piano, koto, wet
  calm: {
    bpm: 72, key: 62, scale: MIN, sc: 0, form: 'A B A B2', dl: 3, crash: 0, rise: 0, wet: 1.5,
    pad: { cut: 1500, a: 1.2, r: 2, g: 0.6 }, bass: { p: 'sub', g: 0.26 }, arp: { p: 'ep', g: 0.75, rev: 0.4, dly: 0.25 },
    tr: { koto: { p: 'koto', g: 0.85, rev: 0.45, dly: 0.3 }, bell: { p: 'bell', g: 0.3, rev: 0.5, dly: 0.3 } },
    bp: { a: 'r---------------' }, ap: { a: '0...2...1...3...', b: '0..2..1.3...2...', c: '0.2.1.3.4.3.1.2.' },
    sec: {
      A: { ch: '19 67 47 5s 19 67 37 5M', bs: 'a', ar: 'a b a b a b a c', mel: { koto: "./16 | ./16 | ./8 5/4 6/4 | 5/8 4/8 | ./16 | ./16 | ./8 7/4 1'/4 | 2'/8 #7/8" } },
      B: { ch: '67 77 57 17 67 77 1s 5M', bs: 'a', ar: 'b', mel: { koto: "5/6 5/2 1'/8 | 7/6 6/2 5/8 | ./16 | ./16 | 3/6 3/2 6/8 | 5/6 4/2 2/8 | ./16 | ./16", bell: "./16 | ./16 | ./8 2'/8 | 1'/16 | ./16 | ./16 | ./8 5/8 | #7/16" } },
      B2: { ch: '67 77 57 17 47 37 5s 5M', bs: 'a', ar: 'c b c b c b a a', mel: { koto: "5/6 5/2 1'/8 | 7/6 6/2 5/8 | 4/6 4/2 7/8 | 5/16 | ./8 6/4 5/4 | 3/8 5/8 | 4/12 ./4 | 2/8 #7,/8", bell: "./16 | ./16 | ./16 | ./8 1'/8 | ./16 | ./16 | 1'/16 | ./16" } },
    },
  },
  // ------------------------------------------------------------ battle (Shibuya): drum and bass under rain. D minor, 170
  battle: {
    bpm: 170, key: 62, scale: MIN, sc: 0.55, form: 'A A2 B A3', dl: 3,
    pad: { cut: 3200, a: 0.25, r: 0.5, g: 0.7 }, bass: { p: 'reese', g: 0.27 }, arp: { p: 'pluck', g: 0.48, lv: 1, pan: 0.5, alt: 1, dly: 0.3, rev: 0.15 },
    tr: { lead: { p: 'lead', g: 0.58, lv: 2, rev: 0.3, dly: 0.35 }, koto: { p: 'koto', g: 0.8, lv: 1, rev: 0.3, dly: 0.25 } },
    dp: DNB, bp: { a: 'r--r--r---r-r-f-', b: 'r--r--r---R-r-s-', c: 'r-r-r-r-r-r-f-u-' }, ap: { a: '0123012301230132', b: '0213021302140213' },
    sec: {
      A: { ch: '1 1 6 6 3 3 7 5M', dr: 'a b a c a b a f', bs: 'a a a b a a a c', ar: 'a', mel: { koto: "./16 | ./8 1/2 3/2 5/4 | ./16 | ./8 6,/2 1/2 3/4 | ./16 | ./8 3/2 5/2 7/4 | ./16 | 5/2 #7/2 2'/4 ./8" } },
      A2: { ch: '1 1 6 6 3 3 7 5M', dr: 'a b a c g b a f', bs: 'a a a b a a a c', ar: 'a', mel: { lead: FIGHT } },
      B: { ch: '6 6 7 7 1 1 5M 5M', dr: 'g b g c g b a f', bs: 'a b a b a b c c', ar: 'b', mel: { lead: FIGHT_B } },
      A3: { ch: '1 1 6 6 3 3 7 5M', dr: 'g b g c g b g f', bs: 'a a a b a a a c', ar: 'b', mel: { lead: FIGHT, koto: './8 5/2 3/2 1/4 | ./16 | ./8 3/2 1/2 6,/4 | ./16 | ./8 7/2 5/2 3/4 | ./16 | ./8 5/2 4/2 2/4 | ./16' } },
    },
  },
  // ------------------------------------------------------------ the lift: the fight tune a fourth higher, airy; layers open with altitude. G minor, 150
  lift: {
    bpm: 150, key: 67, scale: MIN, sc: 0.4, form: 'A B A2 B', dl: 3, vol: 0.8,
    pad: { cut: 3200, a: 0.6, r: 1.2, g: 0.62 }, bass: { p: 'sub', g: 0.32, lv: 1 }, arp: { p: 'glass', g: 0.5, oct: 12, pan: 0.6, alt: 1, dly: 0.4, rev: 0.3 },
    tr: { lead: { p: 'whistle', g: 0.53, lv: 2, rev: 0.45, dly: 0.4 }, bell: { p: 'bell', g: 0.26, lv: 1, rev: 0.5, dly: 0.3 } },
    dp: { a: 'k:X.........x..... s:........X....... h:..x...x...x...x. e:x.x.x.x.x.x.x.x.', b: 'k:X.....x...x..... s:........X.....o. h:..x...x...x...x. e:x.xxx.x.x.xxx.x.', f: 'k:X.........x..... s:........X...x.xx t:..........x..x.. e:x.x.x.x.' },
    bp: { a: 'r-------r-----f-', b: 'r-----r---r-s-f-' }, ap: { a: '0.2.1.3.2.4.3.5.', b: '0213243521324354' },
    sec: {
      A: { ch: '1 1 6 6 3 3 7 5M', dr: 'a a a b a a a f', bs: 'a', ar: 'a', mel: { bell: "5/16 | ./16 | 6/16 | ./16 | 5/16 | ./16 | 4/8 5/8 | #7/16", lead: FIGHT } },
      B: { ch: '6 6 7 7 1 1 5M 5M', dr: 'b a b a b a b f', bs: 'b', ar: 'b', mel: { lead: FIGHT_B } },
      A2: { ch: '1 1 6 6 3 3 7 5M', dr: 'b a b a b a b f', bs: 'b', ar: 'b', mel: { lead: FIGHT, bell: "./8 1'/8 | ./16 | ./8 1'/8 | ./16 | ./8 7/8 | ./16 | ./8 2'/8 | ./16" } },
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
  // ミカゲ: the title theme turned tragic and grand. D minor. Koto and strings (132) -> full force when the mask breaks (160) -> stripped and relentless (172)
  mikage: {
    bpm: 132, key: 62, scale: MIN, sc: 0.5, dl: 3, ph: [{ form: 'P P2', bpm: 132 }, { form: 'F G', bpm: 160 }, { form: 'R R2', bpm: 172 }],
    pad: { cut: 2200, a: 0.5, r: 1.0, g: 0.6 }, bass: { p: 'reese', g: 0.27 }, arp: { p: 'koto', g: 0.45, pan: 0.4, alt: 1, rev: 0.3, dly: 0.25 },
    tr: { koto: { p: 'koto', g: 1.0, rev: 0.35, dly: 0.2 }, lead: { p: 'lead', g: 0.58, rev: 0.35, dly: 0.35 }, shaku: { p: 'shaku', g: 0.62, rev: 0.45, dly: 0.25 }, bell: { p: 'bell', g: 0.26, rev: 0.5, dly: 0.3 }, str: { p: 'strings', g: 0.26, rev: 0.4 } },
    dp: Object.assign({ p: 'd:X.......x.....x. a:....x.......x...', q: 'd:X.....x.X.....x. a:....x.......x.x. n:..........x.....', r: 'k:X...X...X...X... d:x..x..x.x..x..x. S:....X.......X... h:x.xxx.xxx.xxx.xx a:..x...x...x...x.', s: 'k:X...X...X...X.x. d:x.xxx.x.x.xxx.x. S:....X.......X.xx h:xxxxxxxxxxxxxxxx' }, DNB),
    bp: { a: 'r---------------', b: 'r--r--r---r-r-f-', c: 'r.rrr.rrr.rrr.rr', d: 'r-r-r-r-r-r-f-s-' }, ap: { a: '0.2.1.3.2.4.3.2.', b: '0213021302140213' },
    sec: {
      P: { ch: '1 1 6 6 3 3 7 7 4 4 1 1 6 6 5M 5M', mul: 2, dr: 'p', bs: 'a', mel: { koto: THEME, str: '1/16 | 1/16 | 1/16 | 7,/16 | 7,/16 | 6,/16 | 6,/16 | 5,/8 #7,/8' } },
      P2: { ch: '1 1 6 6 3 3 7 7 4 4 1 1 6 6 5M 5M', mul: 2, dr: 'q', bs: 'a', ar: 'a', mel: { shaku: THEME, str: '5/16 | 6/16 | 5/16 | 4/16 | 3/16 | 5/16 | 4/16 | 2/8 #7,/8' } },
      F: { ch: '1 1 6 6 3 3 7 7 4 4 1 1 6 6 5M 5M', mul: 2, dr: 'a b a c g b a f', bs: 'b b b d', ar: 'b', mel: { lead: THEME, bell: THEME } },
      G: { ch: '6 6 7 7 5 5 1 1 6 6 7 7 1s 1s 5M 5M', mul: 2, dr: 'g b g c g b g f', bs: 'd', ar: 'b', mel: { lead: BRIDGE, str: '1/16 | 2/16 | 2/16 | 1/16 | 3/16 | 4/16 | 5/16 | 5/8 #7/8' } },
      R: { ch: '1o 1o 6 6 3 3 5M 5M', pd: 0, dr: 'r r r s', bs: 'c', mel: { koto: "5/6 5/2 1'/8 | ./16 | 7/6 6/2 5/8 | ./16 | 4/6 4/2 7/8 | ./16 | 2/8 #7,/8 | ./16" } },
      R2: { ch: '1o 1o 6 6 4 4 5M 5M', pd: 0, dr: 's r s s', bs: 'c', mel: { koto: "5/6 5/2 1'/8 | ./16 | 7/6 6/2 5/8 | ./16 | 3/4 4/4 5/4 6/4 | 1'/6 7/2 5/8 | 2/8 #7,/8 | 2/4 #7,/4 2/4 5/4" } },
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
