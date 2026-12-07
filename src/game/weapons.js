// The forms her blade can take. The strokes are the same; the steel is not: how far it reaches, how much it weighs, how fast it
// comes round — and one thing each that the others cannot do. player.js reads the numbers, heroine.js builds the shape (`form`).
//   spd    how fast every stroke runs (the clip and all its timings)        dmg    damage of each hit
//   reach  how far the edge reaches (hit radius, the step-in, the arc drawn)  arc    degrees added to the directional cuts
//   poise  how hard it shakes a machine's stance                              ult    how much each hit feeds the gauge
//   stop   hit-stop and shake of its hits                                     pitch  how its strokes sound
//   sk     damage of the dash skill with it                                   rip    what the riposte multiplies by
//   twin   every stroke lands twice      armor  light blows do not stagger her mid-swing      ring  the charged cut is a great ring
export const WEAPONS = [
  { k: 'katana', name: '月光刀', kind: '太刀', cost: 0, spd: 1, dmg: 1, reach: 1, arc: 0, poise: 1, ult: 1, stop: 1, pitch: 1, sk: 1, rip: 1.5,
    desc: '速さ・間合い・重さの釣り合った一振り。', trait: '返し刃が最も鋭い（1.5 倍）' },
  { k: 'odachi', name: '大太刀「望月」', kind: '大太刀', cost: 500, spd: 0.8, dmg: 1.36, reach: 1.28, arc: 10, poise: 1.7, ult: 1.3, stop: 1.35, pitch: 0.82, sk: 1.15, rip: 1.3, armor: 1,
    desc: '長く、重い。一太刀が深く、機兵の体勢を大きく崩す。振りは遅い。', trait: '剛体 — 振っている間は軽い攻撃に怯まず、傷も浅い' },
  { k: 'twin', name: '双刃「双月」', kind: '二刀', cost: 900, spd: 1.22, dmg: 0.46, reach: 0.9, arc: 0, poise: 0.55, ult: 0.6, stop: 0.6, pitch: 1.16, sk: 0.95, rip: 1.5, twin: 1,
    desc: '左右の二振り。軽く、速い。間合いは短い。', trait: '二連 — 一振りごとに二度斬り、連撃が倍の速さで伸びる' },
  { k: 'nagi', name: '薙刀「弦月」', kind: '薙刀', cost: 1300, spd: 0.9, dmg: 0.92, reach: 1.42, arc: 50, poise: 1.15, ult: 1.05, stop: 1.1, pitch: 0.92, sk: 1, rip: 1.3, ring: 1,
    desc: 'いちばん遠くまで届き、広く薙ぐ。囲まれた時の一振り。', trait: '月輪 — 溜め斬りが三日月ではなく、周囲すべてを薙ぐ大輪になる' },
];
export const weaponOf = (k) => WEAPONS.find((w) => w.k === k) || WEAPONS[0];
// machines cut down with a weapon: at each of these counts its rank goes up (+2% damage with it per rank; the fifth is 極)
export const MASTERY = [50, 150, 400, 800, 1500];
export const masteryOf = (kills) => { let r = 0; while (r < MASTERY.length && kills >= MASTERY[r]) r++; return r; };
