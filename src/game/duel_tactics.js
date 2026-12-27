// How a duelist reads her opponent and chooses what to do next.
// Before this, each knight cycled her patterns in a fixed order (turnCount % n): after two rounds the fight was a script.
// Now every knight keeps a short memory of the player (how much she guards, attacks, dodges, keeps away, parries) and picks
// from her own table of answers by weight, with cooldowns and without repeating herself. The rules of fairness do not change:
// every white glint still comes PARRY_LEAD before its blow, every red warning still holds its full time. What changes is which
// question she asks, and when.

export class Tactics {
  constructor(art) {
    this.art = art; this.t = 0;
    this.guardT = 0; this.attackT = 0; this.dodgeT = 0; this.farT = 0; this.nearT = 0;
    this.ev = []; this.cd = {}; this.recent = []; this.uses = {};
  }
  get b() { return this.art.b; }
  update(dt) {
    const b = this.b, p = b.G.player, s = p?.state || '';
    this.t += dt;
    const k = Math.exp(-dt / 5);          // a memory of about five seconds
    this.guardT = this.guardT * k + (s === 'guard' || s === 'parry' ? dt : 0);
    this.attackT = this.attackT * k + (s === 'attack' || s === 'heavy' || s === 'charge' ? dt : 0);
    this.dodgeT = this.dodgeT * k + (s === 'dodge' ? dt : 0);
    const d = b.dist();
    this.farT = this.farT * k + (d > 6.5 ? dt : 0);
    this.nearT = this.nearT * k + (d < 2.6 ? dt : 0);
    for (const key in this.cd) if (this.cd[key] > 0) this.cd[key] -= dt;
    if (s === 'dodge' && this._last !== 'dodge') this.note('dodge');
    this._last = s;
  }
  note(kind) { this.ev.push([this.t, kind]); while (this.ev.length && this.t - this.ev[0][0] > 12) this.ev.shift(); }
  count(kind, window = 6) { let n = 0; for (const [t, k] of this.ev) if (k === kind && this.t - t < window) n++; return n; }
  // what the player has been doing, each 0..1
  // 'guarded': her blow met the player's guard. 'struck': the player's blow met hers. 'hit': the player's blow landed.
  get turtle() { return Math.min(1, this.guardT / 2.0 + this.count('guarded') * 0.15); }
  get aggressive() { return Math.min(1, this.attackT / 1.8 + this.count('hit') * 0.12 + this.count('struck') * 0.1); }
  get evasive() { return Math.min(1, this.dodgeT / 0.8 + this.count('dodge') * 0.16); }
  get distant() { return Math.min(1, this.farT / 2.6); }
  get hugging() { return Math.min(1, this.nearT / 2.0); }
  get sharp() { return Math.min(1, this.count('parry', 10) * 0.14); }
  // table: [{ name, w: number | (tactics, distance, phase) => number, cd, phase (lowest form), near (max distance), far (min distance),
  //          say: (tactics) => line | false — a word when she changes her answer because of what she saw }]
  pick(table, distance) {
    const phase = this.art.phase, opts = []; let tot = 0;
    for (const e of table) {
      if ((e.phase || 0) > phase) continue;
      if (this.cd[e.name] > 0) continue;
      if (e.near !== undefined && distance > e.near) continue;
      if (e.far !== undefined && distance < e.far) continue;
      let w = typeof e.w === 'function' ? e.w(this, distance, phase) : e.w;
      if (!(w > 0)) continue;
      const i = this.recent.indexOf(e.name);
      if (i === 0) w *= 0.06; else if (i === 1) w *= 0.3; else if (i === 2) w *= 0.65;
      // something she has not shown yet in this fight comes forward
      if (!this.uses[e.name]) w *= 1.6;
      opts.push([e, w]); tot += w;
    }
    if (!opts.length) return null;
    let r = Math.random() * tot, pick = opts[0][0];
    for (const [e, w] of opts) { r -= w; if (r <= 0) { pick = e; break; } }
    this.recent.unshift(pick.name); if (this.recent.length > 4) this.recent.length = 4;
    if (pick.cd) this.cd[pick.name] = pick.cd;
    this.uses[pick.name] = (this.uses[pick.name] || 0) + 1;
    this.said = pick.say ? pick.say(this) || '' : '';
    return pick;
  }
}

// The same string never plays at exactly the same rhythm twice. Only the time before each glint moves; the glint-to-blow time
// (PARRY_LEAD) is untouched, reds and waves keep their warnings, and nothing goes below the art's minimum.
export function vary(steps, k = 0.16, min = 0.46) {
  return steps.map((s) => {
    if (s.red || s.wave || s.feint || s.echo !== undefined) return s;
    const f = 1 + (Math.random() * 2 - 1) * k;
    return Object.assign({}, s, { wind: Math.max(min, s.wind * f) });
  });
}
// A wind-up that does not end in a blow: no glint is shown, so a player who waits for the glint is never fooled.
export function feint(clip, wind, o = {}) {
  return Object.assign({ feint: true, clip, wind, follow: 0, damage: 0 }, o);
}
