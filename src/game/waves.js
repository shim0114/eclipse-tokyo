// Encounters: which machines come at her in each act, how they are drawn up, and how one wave is run.
// flow.js only walks these tables (WAVES[act]) and calls runWave(); everything about the make-up of a fight lives here.
import { spawnEnemy } from './enemies.js';
import { prewarmAndroidKind } from '../char/android.js';
import { prewarmBit } from '../char/mech_bit.js';
import { prewarmToro } from '../char/mech_toro.js';
// the second-line machines register themselves with spawnEnemy when their modules load
import './enemy_shield.js';
import './enemy_sniper.js';
import './enemy_heavy.js';
import './enemy_bit.js';
import './enemy_ninja.js';
import './enemy_toro.js';

// A wave:
//   groups  [{ k: kind, n: count, at: degrees off her line of sight (0 ahead, 180 behind, +-90 the flanks), r: metres from her,
//              form: 'line' (abreast, facing her; default) | 'ring' (all round her) | 'pack' (a loose knot),
//              gap: metres between neighbours, far: true (drawn up on the far side of the arena instead of round her),
//              cap: true (the first of the group is a captain: tougher, banner on its back; the others press harder while it
//              stands and are thrown into disorder when it falls) }]
//   list    [[kind, count], ...]: the old short form, a ring round her
//   then    [{ at: share of the machines sent so far that must be down (0.5 = half), groups, say }]: reinforcements
//   hold    seconds: a hold-out. `refill: { k, n, min }` keeps sending packs of n while fewer than min are left; when the
//           time is up whatever is left of that kind breaks off. The rest of the wave still has to be cut down.
//   tokens  [melee, ranged]: how many machines may be attacking at once in this wave (default 2, 2). WHEN each may start is the
//           director's business (director.js): one at a time, a beat apart, not from out of sight
//   hp      health of everything in the wave, times this (the later districts field sturdier machines)
//   say     [who, text, seconds]: spoken as the wave starts (flow.js does this)   heal: hp given back after it (default 150)
// `say` lines belong to the story: when waves are reordered or added, keep each line with a wave that still fits it.
export const WAVES = {
  // 1 — Shibuya: the lessons of the first act (sword, bullets, a wall you cannot cut through, the guard machine)
  1: [
    { groups: [{ k: 'trooper', n: 4, form: 'ring', r: 9 }], then: [{ at: 0.75, groups: [{ k: 'trooper', n: 3, at: 0, r: 9, gap: 2.4 }] }],
      say: ['イナバ', '斬撃は連打で五連撃。回避は紙一重で——成功すれば、時が遅くなります。', 4.5], heal: 120 },
    { groups: [{ k: 'trooper', n: 3, at: 0, r: 8, gap: 2.2 }, { k: 'gunner', n: 2, at: 0, r: 13, gap: 5 }], then: [{ at: 0.6, groups: [{ k: 'trooper', n: 2, at: 180, r: 8, gap: 3 }, { k: 'gunner', n: 1, far: true }] }],
      say: ['イナバ', '銃兵が来ます。弾は「受け流し」で。当たる瞬間なら、弾き返せます！', 4.5] },
    { groups: [{ k: 'shield', n: 1, at: 0, r: 7.5 }, { k: 'gunner', n: 2, at: 0, r: 12, gap: 4 }], then: [{ at: 0.5, groups: [{ k: 'shield', n: 1, at: 40, r: 8 }, { k: 'trooper', n: 2, at: -50, r: 8, gap: 2.4 }] }],
      say: ['イナバ', '機動盾兵！ 盾の正面は斬れません。盾打ちを弾くか、溜め斬りで崩して！', 4.5] },
    { groups: [{ k: 'elite', n: 1, at: 0, r: 9 }, { k: 'trooper', n: 2, at: 0, r: 7, gap: 6 }, { k: 'drone', n: 2, at: 0, r: 13, gap: 8 }], then: [{ at: 0.6, groups: [{ k: 'trooper', n: 3, form: 'ring', r: 9 }] }],
      say: ['イナバ', '近衛機〈望月〉！ 正面は固いです。弾いて体勢を崩すか、朧一閃で背後へ！', 4.5], heal: 0 },
  ],
  // 2 — Akihabara, the gun town: lines of fire. A shield wall with rifles behind it, marksmen at the far end, a swarm to
  //     sit out, and a captain's squad.
  2: [
    { heal: 200, hp: 1.2, tokens: [2, 3], groups: [{ k: 'shield', n: 3, at: 0, r: 8, gap: 1.5 }, { k: 'gunner', n: 3, at: 0, r: 12.5, gap: 3 }],
      then: [{ at: 0.5, groups: [{ k: 'trooper', n: 3, at: 180, r: 8.5, gap: 2.4 }] }, { at: 0.8, groups: [{ k: 'drone', n: 3, form: 'ring', r: 12 }] }],
      say: ['イナバ', '銃兵が多い街です！ 弾は、撃ち返してやりましょう！'] },
    { heal: 200, hp: 1.2, tokens: [2, 3], groups: [{ k: 'sniper', n: 2, far: true, gap: 12 }, { k: 'trooper', n: 4, form: 'ring', r: 9 }, { k: 'drone', n: 2, at: 0, r: 12, gap: 9 }],
      then: [{ at: 0.5, groups: [{ k: 'sniper', n: 1, far: true, at: 70 }, { k: 'shield', n: 2, at: 0, r: 8, gap: 1.6 }, { k: 'gunner', n: 2, at: 0, r: 12.5, gap: 3 }] }],
      say: ['イナバ', '奥に狙撃機！ 赤い照準が白く光ったら、弾いて撃ち返せます！', 4.0] },
    { heal: 200, hp: 1.2, tokens: [3, 2], hold: 40, refill: { k: 'bit', n: 5, min: 3 }, groups: [{ k: 'bit', n: 5, form: 'ring', r: 11 }, { k: 'gunner', n: 2, far: true, gap: 10 }],
      say: ['イナバ', '自爆蜂の群れです！ 四十秒、持ちこたえてください！', 3.6] },
    { hp: 1.2, tokens: [3, 3], groups: [{ k: 'elite', n: 1, at: 0, r: 10, cap: true }, { k: 'shield', n: 2, at: 0, r: 7.5, gap: 4.5 }, { k: 'gunner', n: 2, at: 0, r: 13, gap: 7 }, { k: 'sniper', n: 1, far: true }],
      then: [{ at: 0.4, groups: [{ k: 'trooper', n: 4, form: 'ring', r: 9 }, { k: 'bit', n: 4, form: 'ring', r: 11 }] }],
      say: ['イナバ', '旗を背負ったのが指揮機です！ あれを倒せば、敵陣が崩れます！', 4.0], heal: 0 },
  ],
  // 3 — Asakusa, the lantern ward: weight. A barrier lantern over a rank of troopers, the siege android, the shinobi,
  //     and a warded captain to end on.
  3: [
    { heal: 200, hp: 1.3, tokens: [3, 2], groups: [{ k: 'toro', n: 1, at: 0, r: 13 }, { k: 'trooper', n: 5, at: 0, r: 8, gap: 1.9 }],
      then: [{ at: 0.5, groups: [{ k: 'toro', n: 1, at: 180, r: 13 }, { k: 'elite', n: 1, at: 180, r: 9 }, { k: 'trooper', n: 2, at: 180, r: 7.5, gap: 4 }] }],
      say: ['イナバ', '灯籠型の結界機です！ 守られた機兵は斬れません——先に灯籠を！', 4.0] },
    { heal: 200, hp: 1.3, tokens: [3, 2], groups: [{ k: 'heavy', n: 1, at: 0, r: 9 }, { k: 'gunner', n: 2, at: 0, r: 13, gap: 9 }],
      then: [{ at: 0.34, groups: [{ k: 'bit', n: 5, form: 'ring', r: 11 }] }, { at: 0.75, groups: [{ k: 'heavy', n: 1, at: 180, r: 9 }, { k: 'shield', n: 2, at: 0, r: 8, gap: 1.6 }] }],
      say: ['イナバ', '重装機！ 赤い大槌は受けられません。避けて、槌が地面に埋まった隙を！', 4.2] },
    { heal: 200, hp: 1.3, tokens: [3, 2], groups: [{ k: 'elite', n: 1, at: 0, r: 9 }, { k: 'trooper', n: 3, at: 0, r: 7, gap: 3.5 }, { k: 'ninja', n: 1, at: 110, r: 9 }],
      then: [{ at: 0.6, groups: [{ k: 'ninja', n: 1, at: 180, r: 8 }, { k: 'gunner', n: 2, far: true, gap: 8 }] }],
      say: ['イナバ', '近衛機が混じってます！ 白く光ったら、弾いてください！'] },
    { hp: 1.3, tokens: [3, 3], groups: [{ k: 'heavy', n: 1, at: 0, r: 9.5, cap: true }, { k: 'toro', n: 1, at: 0, r: 14 }, { k: 'shield', n: 2, at: 0, r: 7, gap: 5 }, { k: 'gunner', n: 2, at: 0, r: 13, gap: 10 }],
      then: [{ at: 0.5, groups: [{ k: 'trooper', n: 3, form: 'ring', r: 9 }] }],
      say: ['イナバ', '結界の中に指揮機……！ 灯籠、盾、それから大物の順です！', 4.0], heal: 0 },
  ],
  // 4 — Tokyo Tower: the garrison turns out. Things in the air, a pincer, a duel with two shinobi, and the guard's last stand.
  //     (the last line is a story beat: it has to be heard before the guardian comes down)
  4: [
    { heal: 200, hp: 1.4, tokens: [3, 3], groups: [{ k: 'drone', n: 4, form: 'ring', r: 12 }, { k: 'trooper', n: 3, at: 0, r: 8, gap: 2.2 }],
      then: [{ at: 0.4, groups: [{ k: 'bit', n: 6, form: 'ring', r: 11 }] }, { at: 0.7, groups: [{ k: 'sniper', n: 2, far: true, gap: 14 }, { k: 'shield', n: 2, at: 0, r: 8, gap: 1.6 }] }] },
    { heal: 200, hp: 1.4, tokens: [3, 3], groups: [{ k: 'shield', n: 2, at: -80, r: 9, gap: 1.6 }, { k: 'gunner', n: 2, at: -80, r: 13, gap: 3 }, { k: 'heavy', n: 1, at: 80, r: 9.5 }, { k: 'trooper', n: 2, at: 80, r: 8, gap: 4 }, { k: 'sniper', n: 2, far: true, gap: 14 }],
      then: [{ at: 0.6, groups: [{ k: 'elite', n: 1, at: 180, r: 9 }, { k: 'drone', n: 2, at: 180, r: 12, gap: 8 }] }],
      say: ['イナバ', '塔の守備隊、総出です！ 囲まれないで！'] },
    { heal: 200, hp: 1.4, tokens: [2, 2], groups: [{ k: 'ninja', n: 2, at: 0, r: 9, gap: 7 }], then: [{ at: 0.5, groups: [{ k: 'drone', n: 3, form: 'ring', r: 12 }, { k: 'ninja', n: 1, at: 180, r: 9 }] }],
      say: ['イナバ', '忍機が二機……！ 落ち着いて、一太刀ずつ弾いてください！', 3.6] },
    { hp: 1.4, tokens: [3, 3], groups: [{ k: 'elite', n: 2, at: 0, r: 9, gap: 5, cap: true }, { k: 'toro', n: 1, at: 0, r: 14 }, { k: 'gunner', n: 3, at: 0, r: 12.5, gap: 4 }, { k: 'sniper', n: 1, far: true }],
      then: [{ at: 0.5, groups: [{ k: 'bit', n: 5, form: 'ring', r: 11 }, { k: 'trooper', n: 2, at: 180, r: 8.5, gap: 3 }] }],
      say: ['イナバ', '……変です。この結界、外ではなく〈天ノ柱〉の内側を向いています。まるで、誰かを閉じ込める檻みたいに……', 5.4], heal: 0 },
  ],
  // 5 — the lift up the pillar (the deck climbs while these are fought; the arena is small): everything the keep has.
  5: [
    { heal: 200, hp: 1.5, tokens: [3, 3], groups: [{ k: 'drone', n: 3, form: 'ring', r: 11 }, { k: 'trooper', n: 3, at: 0, r: 7.5, gap: 2.2 }, { k: 'sniper', n: 1, far: true }],
      then: [{ at: 0.5, groups: [{ k: 'bit', n: 5, form: 'ring', r: 10 }, { k: 'shield', n: 2, at: 0, r: 7.5, gap: 1.6 }] }] },
    { heal: 200, hp: 1.5, tokens: [3, 3], groups: [{ k: 'toro', n: 1, at: 0, r: 12 }, { k: 'elite', n: 1, at: 0, r: 8.5 }, { k: 'shield', n: 2, at: 0, r: 6.5, gap: 5 }, { k: 'gunner', n: 3, at: 0, r: 11.5, gap: 3.5 }],
      then: [{ at: 0.5, groups: [{ k: 'ninja', n: 1, at: 180, r: 8 }, { k: 'trooper', n: 3, at: 180, r: 7.5, gap: 2.4 }] }],
      say: ['カグヤ', '……雲を抜けた。星が近いわね。', 3.0] },
    { heal: 200, hp: 1.5, tokens: [3, 2], hold: 45, refill: { k: 'bit', n: 5, min: 3 }, groups: [{ k: 'bit', n: 5, form: 'ring', r: 10 }, { k: 'ninja', n: 1, at: 180, r: 8 }, { k: 'drone', n: 2, at: 0, r: 11, gap: 8 }],
      say: ['イナバ', '迎撃の群れです！ リフトが雲の上に出るまで、持ちこたえて！', 3.6] },
    { hp: 1.5, tokens: [3, 3], groups: [{ k: 'elite', n: 1, at: -75, r: 8.5 }, { k: 'elite', n: 1, at: 75, r: 8.5 }, { k: 'heavy', n: 1, at: 0, r: 10, cap: true }, { k: 'toro', n: 1, at: 0, r: 13 }],
      then: [{ at: 0.5, groups: [{ k: 'gunner', n: 2, at: 180, r: 11, gap: 5 }, { k: 'sniper', n: 1, far: true }] }],
      say: ['イナバ', '近衛機が二機！ 挟まれないで！', 3.0], heal: 0 },
  ],
};

const DEG = Math.PI / 180;
const allGroups = (spec) => (spec.groups || (spec.list || []).map(([k, n]) => ({ k, n, form: 'ring' }))).concat(...(spec.then || []).map((t) => t.groups || []));
function prewarmKind(k) { if (k === 'bit') prewarmBit(); else if (k === 'toro') prewarmToro(); else prewarmAndroidKind(k); }

// where member i of n of a group stands. `fwd`: the yaw she is looking along when the wave is called.
function place(G, g, i, n, fwd, out) {
  const p = G.player, st = G.stage, R = st.arena - 1.6;
  let x, z;
  if (g.form === 'ring') {
    const a = (g.a0 || 0) + (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.4, r = (g.r || 9) + Math.random() * 2;
    x = p.pos.x + Math.sin(a) * r; z = p.pos.z + Math.cos(a) * r;
  } else {
    let ax, az, a;
    if (g.far) {
      // the far side of the arena from where she stands (ahead of her if she stands in the middle)
      let dx = st.cx - p.pos.x, dz = st.cz - p.pos.z; const dl = Math.hypot(dx, dz);
      a = (dl > 3 ? Math.atan2(dx, dz) : fwd) + (g.at || 0) * DEG;
      ax = st.cx + Math.sin(a) * (R - 1); az = st.cz + Math.cos(a) * (R - 1);
    } else {
      a = fwd + (g.at || 0) * DEG; const r = g.r || 9;
      ax = p.pos.x + Math.sin(a) * r; az = p.pos.z + Math.cos(a) * r;
    }
    const off = (i - (n - 1) / 2) * (g.gap || 1.8), dep = g.form === 'pack' ? (Math.random() - 0.5) * 2.5 : (i % 2) * 0.5;
    x = ax + Math.cos(a) * off + Math.sin(a) * dep; z = az - Math.sin(a) * off + Math.cos(a) * dep;
  }
  // inside the barrier, and never on top of her
  let dx = x - st.cx, dz = z - st.cz, d = Math.hypot(dx, dz);
  if (d > R) { x = st.cx + dx / d * R; z = st.cz + dz / d * R; }
  dx = x - p.pos.x; dz = z - p.pos.z; d = Math.hypot(dx, dz);
  if (d < 5) { const a = d > 0.1 ? Math.atan2(dx, dz) : fwd; x = p.pos.x + Math.sin(a) * 5; z = p.pos.z + Math.cos(a) * 5; }
  out[0] = x; out[1] = z;
  return out;
}

function* spawnGroups(G, groups, fwd, count, hp) {
  const xz = [0, 0];
  for (const g of groups) {
    if (g.form === 'ring') g.a0 = Math.random() * Math.PI * 2;
    for (let i = 0; i < g.n; i++) {
      place(G, g, i, g.n, fwd, xz);
      const e = spawnEnemy(G, g.k, xz[0], xz[1], g.cap && i === 0 ? { captain: true } : undefined);
      if (hp && hp !== 1) { e.hp = e.maxHp = e.hp * hp; e.hpK = hp; }
      count.n++;
      yield g.k === 'bit' ? 0.1 : 0.2;
    }
  }
}

const living = (G, kind) => { let n = 0; for (const e of G.enemies) if (e.alive && !e.isBoss && (!kind || e.kind === kind)) n++; return n; };

// ---------------------------------------------------------------- the endless night (flow.js)
// The night goes through the castle town ward by ward, nine waves and then the ward's keeper. Wave w (the i-th of its ward) is
// made up to a budget that grows by the wave, out of two or three of the kinds that ward fields; what does not fit on the ground
// at once arrives as reinforcements. Four of the nine are not ordinary: the third is a hold-out against the swarm, the fifth an
// elite guard under a captain, the seventh a duel with a few of the strongest machines, the ninth everything the ward has left.
const E_KINDS = [   // [kind, cost, first wave, most at once, fights at range]
  ['trooper', 1, 1, 9, 0], ['gunner', 1.2, 1, 6, 1], ['drone', 1, 2, 6, 1], ['shield', 1.7, 3, 4, 0], ['elite', 2.3, 4, 4, 0],
  ['sniper', 1.6, 5, 3, 1], ['ninja', 2.1, 6, 4, 0], ['toro', 2.6, 7, 3, 0], ['heavy', 3.3, 9, 2, 0], ['bit', 0.6, 11, 8, 0],
];
// what each ward fields the first time round (from the second lap on, every ward has everything)
const WARD_KINDS = {
  1: ['trooper', 'gunner', 'drone', 'shield', 'elite'],
  2: ['trooper', 'gunner', 'shield', 'sniper', 'drone', 'elite', 'bit'],
  3: ['trooper', 'shield', 'elite', 'toro', 'heavy', 'ninja', 'gunner'],
  4: ['drone', 'sniper', 'ninja', 'elite', 'heavy', 'trooper', 'shield', 'bit'],
};
export function endlessWave(n, i = ((n - 1) % 10) + 1, ward = 1, lap = 0) {
  const elite = i === 5, all = i === 9, small = ward === 5;
  const hp = Math.min(4, 1 + 0.05 * (n - 1) + (elite ? 0.15 : 0));
  const tokens = n < 6 ? [2, 2] : n < 12 ? [2, 3] : [3, 3];
  const allow = (lap > 0 ? null : WARD_KINDS[ward]) || E_KINDS.map((k) => k[0]);
  if (i === 3) {
    // hold out: the swarm keeps coming for half a minute, with a few guns behind it
    const guns = n < 4 ? [] : [{ k: allow.includes('sniper') && n > 12 ? 'sniper' : 'gunner', n: Math.min(4, 2 + lap), far: true, gap: 9 }];
    return { tag: '耐久', hold: Math.min(40, 26 + n * 0.4), refill: { k: 'bit', n: Math.min(7, 4 + Math.floor(n / 10)), min: 3 }, groups: [{ k: 'bit', n: 5, form: 'ring', r: 11 }].concat(guns), hp, tokens: [3, 2], heal: 0 };
  }
  if (i === 7) {
    // a duel: few, and the strongest the ward has
    const strong = ['elite', 'ninja', 'heavy'].filter((k) => allow.includes(k) && E_KINDS.find((e) => e[0] === k)[2] <= Math.max(n, 7));
    const cnt = Math.min(5, 2 + lap + (n > 20 ? 1 : 0)), groups = [];
    for (let c = 0; c < cnt; c++) { const k = strong[Math.floor(Math.random() * strong.length)] || 'elite'; groups.push({ k, n: 1, at: [0, 140, -140, 70, -70][c], r: 9 + (c ? 1.5 : 0) }); }
    return { tag: '決闘', groups: groups.slice(0, 3), then: groups.length > 3 ? [{ at: 0.5, groups: groups.slice(3) }] : undefined, hp: hp * 1.3, tokens: [2, 1], heal: 0 };
  }
  const budget = Math.min(42 + 6 * lap, 4.6 + 1.7 * n + (elite ? 3 : 0)) * (all ? 1.35 : 1) * (small ? 0.8 : 1);
  const pool = E_KINDS.filter((k) => k[2] <= n && allow.includes(k[0])), picks = [];
  const nk = Math.min(pool.length, n < 2 ? 1 : n < 4 ? 2 : (all ? 3 : 2) + (Math.random() < 0.6 ? 1 : 0));
  while (picks.length < nk) {   // the newer kinds are a little likelier
    const w = pool.map((k) => 1 + Math.min(10, k[2]) * 0.25); let r = Math.random() * w.reduce((a, b) => a + b, 0), j = 0;
    while (j < w.length - 1 && r > w[j]) { r -= w[j]; j++; }
    picks.push(pool.splice(j, 1)[0]);
  }
  if (!picks.some((k) => !k[4])) picks[0] = E_KINDS[0];   // there is always a line for the blade to meet
  const count = new Map(picks.map((k) => [k, 0]));
  const cap = (k) => Math.max(1, Math.round(k[3] * (1 + Math.floor(n / 12)) * (small ? 0.7 : 1)));
  let left = budget;
  for (let g = 0; g < 200 && left > 0.9; g++) {
    const k = picks[g % picks.length];
    if (count.get(k) >= cap(k) || k[1] > left + 0.4) { if (picks.every((q) => count.get(q) >= cap(q) || q[1] > left + 0.4)) break; continue; }
    count.set(k, count.get(k) + 1); left -= k[1];
  }
  // the first seven take the field; the rest come in two more parties
  const units = [];
  for (const [k, c] of count) for (let u = 0; u < c; u++) units.push(k);
  units.sort((a, b) => a[4] - b[4]);
  const party = (us, first) => {
    const by = new Map(); for (const k of us) by.set(k, (by.get(k) || 0) + 1);
    const gs = []; let side = 0;
    for (const [k, c] of by) {
      if (k[4]) gs.push(k[0] === 'drone' ? { k: k[0], n: c, at: 0, r: 13, gap: 6 } : { k: k[0], n: c, far: true });
      else if (k[0] === 'bit') gs.push({ k: 'bit', n: c, form: 'ring', r: 11 });
      else if (first && !gs.length) gs.push({ k: k[0], n: c, form: 'ring', r: 9, cap: elite || undefined });
      else gs.push({ k: k[0], n: c, at: [0, 180, 90, -90][side++ % 4], r: 9, gap: 2.4 });
    }
    return gs;
  };
  const first = units.slice(0, 7), rest = units.slice(7);
  const spec = { groups: party(first, true), hp, tokens, heal: 0, tag: elite ? '精鋭' : all ? '総攻撃' : '', elite };
  if (rest.length) {
    const h = Math.ceil(rest.length / 2);
    spec.then = [{ at: 0.6, groups: party(rest.slice(0, h), false) }];
    if (rest.length > h) spec.then.push({ at: 0.8, groups: party(rest.slice(h), false) });
  }
  return spec;
}

// Runs one wave to its end. A generator: flow.js does `yield* runWave(this, spec, label)`.
// Yield a number to wait that many seconds, a function to wait until it returns true, or null for one frame.
export function* runWave(flow, spec, label) {
  const G = flow.G, p = G.player;
  const groups = spec.groups || (spec.list || []).map(([k, n]) => ({ k, n, form: 'ring' }));
  const tk = spec.tokens || [2, 2];
  G.tokenMax.melee = tk[0]; G.tokenMax.ranged = tk[1];
  G.captain = null;
  G.hud.objective(undefined, undefined, label);
  // build what this wave needs before anything appears (a kind's model is made once, the first time it is called for)
  const seen = {};
  for (const g of allGroups(spec)) if (!seen[g.k]) { seen[g.k] = 1; prewarmKind(g.k); yield null; }
  if (spec.refill && !seen[spec.refill.k]) prewarmKind(spec.refill.k);
  const fwd = G.cam.forwardYaw, count = { n: 0 };
  yield* spawnGroups(G, groups, fwd, count, spec.hp);
  const then = (spec.then || []).slice();
  if (spec.hold) {
    // ---- hold out: the clock runs in world time (it stops with the world), packs keep coming until it is up
    const rf = spec.refill;
    let t = spec.hold, shown = -1, wait = 2.5;
    while (t > 0 && !p.dead) {
      yield null;
      const dt = G.dt || 0; t -= dt; wait -= dt;
      const s = Math.max(0, Math.ceil(t));
      if (s !== shown) { shown = s; G.hud.objective(undefined, undefined, `${label}　耐久 残り${s}秒`); }
      if (rf && wait <= 0 && t > 4 && living(G, rf.k) < rf.min) {
        wait = 3.5;
        yield* spawnGroups(G, [{ k: rf.k, n: rf.n, form: 'ring', r: 11 }], G.cam.forwardYaw, count, spec.hp);
      }
    }
    if (rf) for (const e of G.enemies) if (e.alive && e.kind === rf.k && e.leave) e.leave();
    G.hud.objective(undefined, undefined, label);
    if (!p.dead) { G.hud.toast('持ちこたえた'); G.audio.sfx('koto', 0.8); }
  }
  // ---- reinforcements come when enough of what has been sent is down; the wave ends when nothing is left
  while (true) {
    yield null;
    const alive = living(G);
    if (then.length && (count.n - alive) >= then[0].at * count.n) {
      const T = then.shift();
      if (T.say) G.hud.say(T.say[0], T.say[1], T.say[2] || 3.2);
      G.audio.sfx('alarm', 0.5, 1.2);
      yield* spawnGroups(G, T.groups, G.cam.forwardYaw, count, spec.hp);
      continue;
    }
    if (!then.length && alive === 0) break;
  }
  G.tokenMax.melee = 2; G.tokenMax.ranged = 2; G.captain = null;
  if (G.audio.sting) G.audio.sting('clear');
  yield 0.6;
}

// development: run the waves of an act (or just wave i) without its story — __wave(3) / __wave(3, 1) from the console
export function debugWave(G, act, i) {
  const f = G.flow, W = WAVES[act];
  f.jumpTo(act); f.stopAll();
  f.beginAct(act, 'WAVE TEST', ''); G.checkpoint = { act };
  const st = G.stage;
  G.player.place(st.cx, st.cz - 7, 0); G.cam.snapBehind(0); G.post.u.uFade.value.set(0, 0, 0, 0);
  if (st.setAltitude) st.setAltitude(0.4);
  G.dbgWaveDone = false;
  f.run((function* () {
    for (let k = i === undefined ? 0 : i; k < (i === undefined ? W.length : i + 1); k++) {
      const w = W[k];
      if (w.say) G.hud.say(w.say[0], w.say[1], w.say[2] || 3.2);
      yield* runWave(f, w, `WAVE ${k + 1} / ${W.length}`);
      const heal = (w.heal !== undefined ? w.heal : 150) * (G.diff.heal || 1); if (heal > 0) G.player.heal(heal);
    }
    G.dbgWaveDone = true; G.hud.toast('WAVES CLEAR');
  })());
}
if (typeof window !== 'undefined') window.__wave = (act, i) => debugWave(window.__G, act, i);
