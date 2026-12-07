// Persistent records and lobby affection. Combat always uses the original katana and
// the same base values; legacy purchase data is kept only to preserve old saves.
import { $, showPanel } from './hud.js';
import { WEAPONS, weaponOf } from './weapons.js';

export const BASE_POWER = Object.freeze({
  dmg: 1, hp: 1, dodgeWin: 1, aura: 0, ult: 1, cd: 1,
  killHeal: 0, burst: 0, dodgeUlt: 0, comboT: 0, shard: 1, bolt: 0,
  speed: 1, dash: 1, taken: 1, heavy: 1, poise: 1, parryHeal: 0, skill: 1,
  fin: 0, kage: 0, burn: 0, low: 0, full: 0, boom: 0, echo: 0, leech: 0,
  reset: 0, after: 0, read: 0, thorn: 0, ward: 0, bloom: 0, hami: 0,
  umbra: 0, tri: 0, star: 0, ultMax: 100,
});
const RANK_MUL = { '': 1, 閃: 1.25, 煌: 1.5, 極: 2, 月華: 3 };
export const FEATS = [
  { k: 'duelFirst', name: '初太刀', desc: '一対一決闘で初めて勝利する', pay: 100, st: 'duelWin', n: 1 },
  { k: 'duelTen', name: '十番勝負', desc: '一対一決闘で十回勝利する', pay: 300, st: 'duelWin', n: 10 },
  { k: 'duelClean', name: '澄んだ刃', desc: '一対一決闘を被弾せずに制する', pay: 500, st: 'duelClean', n: 1 },
  { k: 'gekka', name: '月華', desc: '連撃「月華」（80 HIT）に届く', pay: 200, st: 'gekka', n: 1 },
  { k: 'parry', name: '百弾き', desc: '攻撃を弾く', pay: 200, st: 'parry', n: 100 },
  { k: 'parry2', name: '千弾き', desc: '攻撃を弾く', pay: 800, st: 'parry', n: 1000 },
  { k: 'dodge', name: '月影百景', desc: '紙一重で避ける', pay: 200, st: 'perfect', n: 100 },
  { k: 'rip', name: '返し刃', desc: '返し刃を当てる', pay: 300, st: 'rip', n: 100 },
  { k: 'clear', name: '月は、斬り落とされた', desc: '物語を最後まで戦い抜く', pay: 500, st: 'clear', n: 1 },
  { k: 'shura', name: '修羅', desc: '難易度「修羅」でミカゲに勝つ', pay: 1000, st: 'shura', n: 1 },
];

// the lobby: bond points at which she takes a step closer, and what the seven boxes of the supply card hold
const BOND = [0, 6, 16, 32, 56, 90, 135, 190, 260];
export const GIFT = [60, 60, 80, 80, 100, 100, 160];
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

export class Meta {
  constructor(G, store) {
    this.G = G; this.store = store;
    const d = store.get('meta', {});
    const wpn = {}; for (const w of WEAPONS) { const o = (d.wpn || {})[w.k] || {}; wpn[w.k] = { own: w.cost === 0 || o.own ? 1 : 0, kills: o.kills | 0 }; }
    this.d = {
      shards: d.shards | 0, best: d.best | 0,
      up: Object.assign({ blade: 0, life: 0, shadow: 0, glow: 0, ult: 0, skill: 0, reroll: 0, seed: 0, purse: 0, wake: 0 }, d.up || {}),
      wp: 'katana', wpn,
      st: Object.assign({ parry: 0, perfect: 0, rip: 0, kills: 0, clean: 0, gekka: 0, legend3: 0, clear: 0, shura: 0 }, d.st || {}),
      boss: Object.assign([0, 0, 0, 0, 0], d.boss || []), feats: Object.assign({}, d.feats || {}),
      // the lobby: bond (how well she knows whoever keeps coming back), pats (head pats counted today), gift (the daily supply card)
      bond: d.bond | 0, pats: Object.assign({ day: '', n: 0 }, d.pats || {}), gift: Object.assign({ day: '', n: 0 }, d.gift || {}),
    };
    this.boons = {}; this.run = null; this.dirty = 0; this.pick = null; this.shopBack = null; this.tab = 'feats'; this.fx = [];
    this.recalc();
    this.checkFeats();      // (what she had already done before there were feats is paid at once)
    const on = (id, fn) => { const e = $(id); if (e) e.addEventListener('click', (ev) => { ev.stopPropagation(); fn(); }); };
    on('shop-close', () => this.closeShop());

  }
  save() { this.store.set('meta', this.d); this.dirty = 0; }
  get weapon() { return weaponOf('katana'); }
  // ---------------------------------------------------------------- her numbers
  recalc() {
    // Old upgrades, weapon mastery and run modifiers must never leak into a fight.
    this.d.wp = 'katana';
    this.G.pow = { ...BASE_POWER };
    if (this.G.player?.applyPow) this.G.player.applyPow();
  }
  dyn() { return 1; }
  // ---------------------------------------------------------------- shards
  rankMul() { return RANK_MUL[this.G.hud ? this.G.hud.rank : ''] || 1; }
  gain(base, raw) {
    const G = this.G;
    const n = Math.max(1, Math.round(raw ? base : base * G.pow.shard * this.rankMul() * (G.diff.name === 'hard' ? 1.3 : G.diff.name === 'easy' ? 0.8 : 1)));
    this.d.shards += n; if (this.run) this.run.shards += n; if (G.stats) G.stats.shards = (G.stats.shards || 0) + n;
    this.dirty += n;
    if (G.hud && G.hud.shards) G.hud.shards(this.d.shards, n, this.nextGoal());
    return n;
  }
  // lifetime counts (feats are paid from these)
  count(k, n = 1) { const s = this.d.st; s[k] = (s[k] || 0) + n; this.dirty++; if (FEATS.some((f) => f.st === k && !this.d.feats[f.k] && s[k] >= f.n)) this.checkFeats(); }
  // a machine has been cut down: what it was worth (by how sturdy it was built), and what the boons make of its fall
  onKill(e) {
    const G = this.G, p = G.player, P = G.pow;
    // (a sturdier wave pays more, but not in proportion: the night's deep waves would otherwise pay for everything in one run)
    const base = e.isBoss ? 200 : Math.max(1, Math.round(e.maxHp / (G.diff.hp || 1) / Math.sqrt(e.hpK || 1) / 36));
    this.gain(base);
    G.audio.sfx('shard', 0.9, 1 + 0.06 * ['', '閃', '煌', '極', '月華'].indexOf(G.hud.rank || ''), false, 0.11);      // (it rings higher the higher the chain stands)
    this.d.wpn.katana.kills += e.isBoss ? 10 : 1;
    this.count('kills');
    if (this.run) { this.run.kills++; if (P.hami) this.run.hami = (this.run.hami || 0) + 1; }
    if (P.killHeal > 0 && !p.dead) p.heal(P.killHeal);
    if (P.bolt > 0) {
      let best = null, bd = 64;
      for (const o of G.enemies) { if (!o.alive || !o.hittable || o === e) continue; const d = (o.pos.x - e.pos.x) ** 2 + (o.pos.z - e.pos.z) ** 2; if (d < bd) { bd = d; best = o; } }
      if (best) {
        const a = e.pos.clone(); a.y += e.hitHeight || 1.1; const b = best.pos.clone(); b.y += best.hitHeight || 1.1;
        this.fx.push({ t: 0.16, a, b, col: [2.2, 1.8, 3.4] });
        G.vfx.flare(b, 2.2, [2.2, 1.8, 3.4], 0.14); G.vfx.sparks(b, a.clone().sub(b).normalize(), 16, { speed: 10, color: [2.2, 1.8, 3.4] });
        G.audio.sfx('zap', 0.8, 0.9 + Math.random() * 0.2);
        best.takeHit({ dmg: P.bolt, from: e.pos, poise: 10, quiet: true });
      }
    }
    if (P.boom > 0 && !e.isBoss) {
      const c = e.pos.clone(); c.y += e.hitHeight || 1.1;
      G.vfx.ring(e.pos.clone().setY(e.pos.y + 0.08), 0.4, 3.6, [3, 1.5, 2.4], 0.35); G.vfx.burst(c, 22, { speed: 9, color: [3, 1.6, 2.6] });
      G.audio.sfx('explode', 0.45, 1.5);
      for (const o of G.enemies) { if (!o.alive || !o.hittable || o === e) continue; if (Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) - o.radius < 3.6) o.takeHit({ dmg: P.boom, from: e.pos, poise: 12, quiet: true }); }
    }
  }
  nextGoal() { return -1; }
  // ---------------------------------------------------------------- the lobby's numbers
  // the feat nearest to done among those that count something, for the notice board: { name, desc, cur, n, pay } (null: all done)
  nextFeat() {
    const d = this.d; let best = null, br = -1;
    for (const f of FEATS) {
      if (d.feats[f.k]) continue;
      if (f.st && f.n > 1) { const cur = Math.min(f.n, d.st[f.st] || 0), r = cur / f.n; if (r > br) { br = r; best = { name: f.name, desc: f.desc, cur, n: f.n, pay: f.pay }; } }
      else if (!best) best = { name: f.name, desc: f.desc, cur: 0, n: 0, pay: f.pay };
    }
    return best;
  }
  // bond: level 1.. from points; [level, share of the way to the next]
  bond() {
    const p = this.d.bond; let l = 0;
    while (l < BOND.length - 1 && p >= BOND[l + 1]) l++;
    return [l + 1, l >= BOND.length - 1 ? 1 : (p - BOND[l]) / (BOND[l + 1] - BOND[l])];
  }
  // returns the new level if this took her up one, else 0
  bondGain(n) { const l0 = this.bond()[0]; this.d.bond += n; this.dirty++; const l1 = this.bond()[0]; if (l1 > l0) this.save(); return l1 > l0 ? l1 : 0; }
  // a head pat counts towards the bond three times a day (she is not that easy)
  pat() { const t = today(), q = this.d.pats; if (q.day !== t) { q.day = t; q.n = 0; } if (q.n >= 3) return 0; q.n++; const up = this.bondGain(1); this.save(); return up || -1; }
  // the daily supply: seven boxes on a card, one a day (a day missed loses nothing — the card just waits)
  giftDue() { return this.d.gift.day !== today(); }
  giftTake() {
    const g = this.d.gift; if (g.day === today()) return 0;
    const n = GIFT[g.n % GIFT.length]; g.day = today(); g.n = (g.n + 1) % GIFT.length;
    this.d.shards += n; this.bondGain(2); this.save();
    if (this.G.refreshTitle) this.G.refreshTitle();
    return n;
  }
  // world time: burning machines, light on its way
  update(dt) {
    const G = this.G;
    if (this.dirty > 0) { this.saveT = (this.saveT || 0) + dt; if (this.saveT > 2) { this.saveT = 0; this.save(); } }
    const wdt = G.dt || 0;
    if (wdt > 0 && G.state === 'play') {
      for (const e of G.enemies) {
        if (!(e.burnT > 0)) continue;
        e.burnT -= wdt; e.burnA = (e.burnA || 0) + wdt;
        if (!e.alive || !e.hittable) { e.burnT = 0; continue; }
        if (e.burnA >= 0.5) {
          e.burnA -= 0.5;
          const c = e.pos.clone(); c.y += (e.hitHeight || 1.1) * (0.5 + Math.random() * 0.5);
          G.vfx.sparks(c, new THREE.Vector3(0, 1, 0), 5, { speed: 3, spread: 0.8, color: [3, 1.2, 2.2], size: 0.06, life: 0.4, grav: -4 });
          e.takeHit({ dmg: (e.burnD || 16) * 0.5, from: e.pos, quiet: true, dot: true });
        }
      }
    }
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t -= dt; if (f.t <= 0) { this.fx.splice(i, 1); continue; } G.vfx.beam(f.a, f.b, 0.12 + 0.5 * f.t, f.col, Math.min(1, f.t * 8)); }
  }
  // (a boon) a blade of light that finds the nearest machine by itself
  star(from) {
    const G = this.G; let best = null, bd = 196;
    for (const o of G.enemies) { if (!o.alive || !o.hittable) continue; const d = (o.pos.x - from.x) ** 2 + (o.pos.z - from.z) ** 2; if (d < bd) { bd = d; best = o; } }
    if (!best) return;
    const a = from.clone(); a.y += 1.3; const b = best.pos.clone(); b.y += best.hitHeight || 1.1;
    this.fx.push({ t: 0.2, a, b, col: [2.6, 2.3, 1.4] });
    G.vfx.flare(b, 1.8, [2.8, 2.4, 1.6], 0.12); G.audio.sfx('star', 0.7, 0.95 + Math.random() * 0.15);
    best.takeHit({ dmg: G.pow.star, from, poise: 8, quiet: true });
  }
  // ---------------------------------------------------------------- feats
  checkFeats() {
    const d = this.d; let paid = 0, last = null;
    for (const f of FEATS) {
      if (d.feats[f.k]) continue;
      if (f.st ? (d.st[f.st] || 0) >= f.n : f.test(d)) { d.feats[f.k] = 1; paid += f.pay; last = f; this.d.shards += f.pay; if (this.run) this.run.shards += f.pay; }
    }
    if (!last) return;
    const G = this.G;
    this.dirty++; this.save(); this.newPay = (this.newPay || 0) + paid;
    if (G.hud) { G.hud.toast(`勲「${last.name}」　◆ +${paid}`, true); if (G.hud.shards) G.hud.shards(d.shards, paid, this.nextGoal()); }
    if (G.audio) G.audio.sfx('feat', 0.9);
    if (G.refreshTitle) G.refreshTitle();
  }
  // ---------------------------------------------------------------- achievement ledger
  openShop(back) {
    this.shopBack = back || null; this.tab = 'feats';
    this.checkFeats(); this.drawShop(); showPanel('p-shop', true);
  }
  closeShop() { showPanel('p-shop', false); this.save(); this.newPay = 0; const b = this.shopBack; this.shopBack = null; if (b) b(); if (this.G.refreshTitle) this.G.refreshTitle(); }
  drawShop() {
    const d = this.d;
    $('shop-n').textContent = d.shards;
    $('shop-tabs').textContent = '';
    const list = $('shop-list'); list.textContent = ''; list.className = 't-feats';
    let got = 0;
    for (const f of FEATS) {
      const done = !!d.feats[f.k]; if (done) got++;
      const cur = Math.min(f.n, d.st[f.st] || 0);
      const r = document.createElement('div'); r.className = 'srow' + (done ? ' done' : '');
      const nm = document.createElement('div'); nm.className = 'snm'; nm.textContent = f.name;
      const desc = document.createElement('div'); desc.className = 'sds'; desc.textContent = f.desc + (f.n > 1 ? `（${cur} / ${f.n}）` : '');
      const space = document.createElement('div'); space.className = 'spp';
      const pay = document.createElement('div'); pay.className = 'spay' + (done ? ' done' : ''); pay.textContent = done ? '達成' : '◆ ' + f.pay;
      r.append(nm, desc, space, pay); list.appendChild(r);
    }
    $('shop-hint').textContent = `勲 ${got} / ${FEATS.length}　｜　月片は戦いの記録。能力値は常に初期性能です。`;
  }
  // Compatibility for existing saves and callers: these never spend or grant power.
  buy() { return false; }
  buyWeapon() { return false; }
  equip() { this.d.wp = 'katana'; this.recalc(); this.save(); this.G.player?.setWeapon('katana'); }
  // ---------------------------------------------------------------- the endless night
  startRun() {
    this.boons = {}; this.run = { shards: 0, kills: 0, wave: 0, cleared: 0, t0: this.G.rawTime, rerolls: 0, revives: 0, ward: 0, bosses: 0, legends: 0, hits0: 0 };
    this.recalc();
  }
  endRun() {
    const r = this.run; this.run = null; this.pick = null; showPanel('p-boon', false);
    if (r) r.build = this.buildList();
    this.boons = {}; this.recalc();
    if (r && r.cleared > this.d.best) { this.d.best = r.cleared; r.record = true; }
    if (r && r.cleared >= 5) this.bondGain(Math.min(6, Math.floor(r.cleared / 5)));
    this.checkFeats(); this.save();
    return r;
  }
  // a wave begins: the moon's shield is whole again, and the hits she takes from here on are counted (a clean wave pays extra)
  waveStart() { const r = this.run; if (!r) return; r.ward = this.G.pow.ward; r.hits0 = this.G.player.stats.hitsTaken; }
  buildList() { return []; }
  // Archived endurance runs retain their flow but no longer offer stat upgrades.
  *pickBoon() { return; }
  armed() { return false; }
  reroll() { return false; }
  choose() { return false; }
}
