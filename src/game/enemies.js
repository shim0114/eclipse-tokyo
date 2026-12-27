// Regular enemies: trooper (melee), gunner (ranged), elite (blade duelist), drone (floating turret) — and the shared
// Enemy base. The other machine kinds live in enemy_<kind>.js and register themselves here (registerEnemy); waves.js
// imports them, so spawnEnemy / G.dbgEnemy know every kind:
//   'shield' 機動盾兵   'sniper' 狙撃機   'heavy' 重装機   'bit' 自爆蜂   'ninja' 忍機   'toro' 結界灯籠
// Any kind can be spawned as a captain (spawnEnemy(G, kind, x, z, { captain: true })): tougher, a banner on its back,
// the others attack more often while it stands and are thrown into disorder when it falls.
import { Android, makeBlob, attachBanner } from '../char/android.js';
import { androidClips } from '../char/clips_android.js';
import { MachineAnimator } from '../char/machine_motion.js';
import { makeDroneModel } from '../char/mech_drone.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _d = V();
const angDiff = (a, b) => ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
const rand = (a, b) => a + Math.random() * (b - a);
const RED_RING = [1.9, 0.2, 0.12];
// the glint comes this long before a blockable blow lands: just inside the parry window, so any press from the glint on is in time
export const PARRY_LEAD = 0.35;

export class Enemy {
  constructor(G, kind, x, z) {
    this.G = G; this.kind = kind;
    this.pos = V(x, G.stage.groundY, z); this.vel = V(); this.yaw = Math.atan2(G.player.pos.x - x, G.player.pos.z - z);
    this.alive = true; this.targetable = false; this.hittable = false; this.radius = 0.45; this.hitHeight = 1.15;
    this.state = 'spawn'; this.t = 0; this.cool = rand(0.6, 1.6);
    this.flash = 0; this.token = null; this.isBoss = false;
    this.poise = 1; this.maxPoise = 1; this.broken = 0;
    this.dmgMul = 1;
  }
  set(s) { this.state = s; this.t = 0; if (s === 'hit' || s === 'broken' || s === 'dead') this.cancelBlow(); }
  // parry cue: `delay` seconds from now the weapon glints, `lead` seconds before the blow lands ("press when it shines")
  cueParry(delay, lead = PARRY_LEAD) { this.cueT = Math.max(1e-4, delay); this.cueLead = lead; this.cueFired = false; }
  // a blockable blow on the cue's own clock: the glint after `delay`, then fn() exactly `lead` later. Both run on the same
  // frames, so glint-to-blow is 7 frames at 20 fps, 11 at 30, 21 at 60 — always inside the parry window of a press on the glint.
  cueBlow(delay, fn, lead = PARRY_LEAD) { this.cueParry(delay, lead); this.blowFn = fn; this.blowT = -1; }
  cancelBlow() { this.cueT = 0; this.blowT = -1; this.blowFn = null; }
  cuePoint(out) { return out.set(this.pos.x, this.pos.y + this.hitHeight + 0.3, this.pos.z); }
  tickCue(dt) {
    if (this.blowT > 0) {
      this.blowT -= dt;
      if (this.blowT <= 0.004) { this.blowT = -1; const f = this.blowFn; this.blowFn = null; if (f && this.alive) f.call(this); }
    }
    if (!(this.cueT > 0)) return;
    this.cueT -= dt;
    if (this.cueT > 0 || !this.alive) return;
    this.cueT = 0; this.cueFired = true;
    if (this.blowFn) this.blowT = this.cueLead;
    this.G.vfx.glint(this.cuePoint(_d), this.cueLead, this.cueTag);
    this.G.audio.sfx('glint', 0.9);
  }
  // how much quicker this machine acts: difficulty, and a living captain drives the others on
  rate() { const G = this.G, c = G.captain; return G.diff.aggro * (c && c.alive && c !== this && G.enemies.indexOf(c) >= 0 ? 1.3 : 1); }
  // ---- red warning discs. The ground has six; a regular machine never takes the last one, and when none is to be had the
  // warning is drawn as a plain red ring instead (returns null: the caller's code must cope with that)
  tele(x, z, r, dur = 1) {
    const st = this.G.stage, T = st.tele;
    let free = 0; if (T) { for (const t of T) if (t.w < 0) free++; } else free = 6;
    if (free <= (this.isBoss ? 0 : 1)) { _a.set(x, st.groundY + 0.07, z); this.G.vfx.ring(_a, r * 0.96, r, RED_RING, dur).lin = true; return null; }
    const t = st.addTele(x, z, r); (this.teles || (this.teles = [])).push(t); return t;
  }
  untele(t) { if (!t) return; this.G.stage.freeTele(t); const T = this.teles, i = T ? T.indexOf(t) : -1; if (i >= 0) T.splice(i, 1); }
  clearTeles() { if (!this.teles) return; for (const t of this.teles) this.G.stage.freeTele(t); this.teles.length = 0; }
  // ---- shockwave (the same language as the retainers' slams): a red ring swells inside its crater for `swell` seconds —
  // the warning — then runs out along the ground at `speed` up to r1. Unblockable. Dodge through the front, outrun it, or
  // stand in the crater. A player the slam itself has only just struck is spared it.
  shock(x, z, rDisc, r1, speed, dmg, o = {}) {
    const r = { x, z, a0: rDisc * 0.3, a1: rDisc, ta: o.swell !== undefined ? o.swell : 0.6, r1, tb: (r1 - rDisc) / speed, dmg, t: 0, out: false, done: false, knock: o.knock || 8, band: o.band || 1.0, h0: this.G.player.stats.hitsTaken };
    this.ringFx(r, r.a0, r.a1, r.ta);
    (this.rings || (this.rings = [])).push(r);
    return r;
  }
  ringFx(r, from, to, dur) {
    const G = this.G, y = G.stage.groundY + 0.07;
    G.vfx.ring(_a.set(r.x, y, r.z), from, to, RED_RING, dur).lin = true;
    G.vfx.ring(_a.set(r.x, y + 0.03, r.z), from * 0.86, to * 0.95, [1.1, 0.3, 0.14], dur).lin = true;
  }
  tickRings(dt) {
    const R = this.rings; if (!R || !R.length) return;
    const G = this.G, p = G.player;
    for (let i = R.length - 1; i >= 0; i--) {
      const r = R[i]; r.t += dt;
      if (!r.out && r.t >= r.ta) { r.out = true; this.ringFx(r, r.a1, r.r1, r.tb); G.audio.sfx('swingHeavy', 0.55, 0.45); if (p.stats.hitsTaken > r.h0) r.done = true; }
      if (r.t >= r.ta + r.tb) { R.splice(i, 1); continue; }
      const rr = r.out ? r.a1 + (r.r1 - r.a1) * Math.min(1, (r.t - r.ta) / r.tb) : r.a0 + (r.a1 - r.a0) * Math.min(1, r.t / r.ta);
      if (dt > 0) for (let n = 0; n < 2; n++) { const a = Math.random() * Math.PI * 2; _a.set(r.x + Math.sin(a) * rr, G.stage.groundY + 0.06, r.z + Math.cos(a) * rr); G.vfx.sparks(_a, _b.set(0, 1, 0), 1, { speed: 3.5, spread: 0.5, color: RED_RING, size: 0.07, life: 0.3 }); }
      if (r.done || !r.out) continue;
      const d = Math.hypot(p.hitPos.x - r.x, p.hitPos.z - r.z);
      if (d < rr && d > Math.max(r.a1, rr - r.band)) {
        const res = p.tryHit({ dmg: r.dmg * G.diff.dmg, from: _a.set(r.x, p.pos.y, r.z), unblockable: true, knock: r.knock, owner: this });
        if (res !== 'pending') r.done = true;
      }
    }
  }
  // ---- captain: tougher, marked (subclasses add the banner), and the squad's nerve
  makeCaptain() {
    this.captain = true; this.maxHp = this.hp = this.hp * 2.2; this.maxPoise = this.poise = this.poise * 1.5;
    this.G.captain = this;
    if (this.model && this.model.group) { this.model.group.scale.multiplyScalar(1.13); if (this.model.rig) this.model.rig.worldScale = this.model.group.scale.x; attachBanner(this.model); this.hitHeight *= 1.1; }
  }
  captainFall() {
    const G = this.G;
    if (G.captain === this) G.captain = null;
    let n = 0;
    for (const e of G.enemies) { if (e === this || !e.alive || e.isBoss || e.state === 'spawn') continue; n++; e.poise = 0; e.breakPoise(); if (e.broken > 0) e.broken = Math.max(e.broken, 2.6); e.cool = Math.max(e.cool, 2.5); }
    _a.set(this.pos.x, this.pos.y + 0.1, this.pos.z); G.vfx.ring(_a, 0.5, 12, [2.6, 2.2, 1.2], 0.7);
    G.audio.sfx('break', 0.9, 0.8);
    if (n) G.hud.toast('指揮機撃破');
  }
  dist() { return Math.hypot(this.G.player.pos.x - this.pos.x, this.G.player.pos.z - this.pos.z); }
  dirP() { return Math.atan2(this.G.player.pos.x - this.pos.x, this.G.player.pos.z - this.pos.z); }
  // hit tests use where the player was when a dodge began, so a well-timed dodge registers as a perfect one
  hitDist() { const h = this.G.player.hitPos; return Math.hypot(h.x - this.pos.x, h.z - this.pos.z); }
  hitDirP() { const h = this.G.player.hitPos; return Math.atan2(h.x - this.pos.x, h.z - this.pos.z); }
  turn(yaw, rate, dt) { this.yaw += angDiff(this.yaw, yaw) * Math.min(1, rate * dt); }
  move(yaw, sp, dt) { this.pos.x += Math.sin(yaw) * sp * dt; this.pos.z += Math.cos(yaw) * sp * dt; }
  // May this machine start an attack now? A place among the attackers (the wave's tokens) and the director's leave (one at a time, a
  // beat apart, not from out of sight, not while she is reeling: director.js)
  takeToken(type) {
    if (this.token) return true;
    const G = this.G;
    if (G.tokens[type] >= G.tokenMax[type]) return false;
    if (!this.isBoss && G.dir && !G.dir.ask(this, type)) return false;
    G.tokens[type]++; this.token = type; return true;
  }
  dropToken() { if (this.token) { this.G.tokens[this.token]--; this.token = null; } }
  spawnFx() {
    const G = this.G; if (G.still) return;      // (time is being turned back: it does not arrive, it was here — moon_rewind.js)
    _a.set(this.pos.x, this.pos.y + 0.05, this.pos.z);
    G.vfx.ring(_a, 0.2, 1.8, this.glow, 0.5);
    _b.set(this.pos.x, this.pos.y + 14, this.pos.z);
    this.beamT = 0.5;
    G.audio.sfx('spawn', 0.6);
  }
  // returns 'hit' | 'blocked' | 'kill' | 'none'
  takeHit(o) {
    if (!this.alive || !this.hittable) return 'none';
    const G = this.G;
    let dmg = o.dmg * this.dmgMul * (this.broken > 0 ? 1.5 : 1) * (G.dbgDmg || 1) * (G.pow ? G.pow.dmg * G.meta.dyn() : 1);      // (G.pow: bought strengths, the weapon and boons; dyn: what the moment adds — meta.js)
    // under a lantern's barrier: the blow is all but turned (kill the lantern first)
    // (moon_run.js: a barrier that lets nothing through but the machine's own shot, sent home)
    const w = this.ward;
    if (w && w.alive && w.links.indexOf(this) >= 0 && !(G.flow && G.flow.ultActive) && !(w.home && o.home)) {
      this.hp -= dmg * (w.leak ?? 0.15); w.wardHit(this, o);
      if (this.hp <= 0) { this.kill(o); return 'kill'; }
      return 'blocked';
    }
    if (this.blocks && this.blocks(o)) {
      dmg *= 0.12; this.hp -= dmg; this.poise -= (o.poise || 8) * 0.6 * (this.poiseMul || 1);
      if (this.immortal && this.hp < 1) this.hp = 1;
      G.audio.sfx('clash', 0.7, 0.9 + Math.random() * 0.2);
      this.onBlocked && this.onBlocked(o);
      if (this.poise <= 0) this.breakPoise();
      if (this.hp <= 0) { this.kill(o); return 'kill'; }
      return 'blocked';
    }
    this.hp -= dmg; this.flash = o.dot ? Math.max(this.flash, 0.35) : 1;
    if (this.immortal && this.hp < 1) this.hp = 1;   // training partner
    const pz = (o.poise || 8) * (this.poiseMul || 1);
    _a.set(this.pos.x + rand(-0.2, 0.2), this.pos.y + this.hitHeight + 0.5, this.pos.z + rand(-0.2, 0.2));
    G.hud.damage(_a, dmg, o.dot ? 'dot' : o.heavy || this.broken > 0 ? 'crit' : '');
    if (this.hp <= 0) { this.kill(o); return 'kill'; }
    // quiet: fire, lightning, thorns — it hurts, it does not shove (and fire does not wear at the stance)
    if (o.quiet) { if (!o.dot) { this.poise -= pz; if (this.poise <= 0 && this.broken <= 0) this.breakPoise(); } return 'hit'; }
    this.poise -= pz;
    this.onHit(o);
    if (this.poise <= 0 && this.broken <= 0) this.breakPoise();
    return 'hit';
  }
  onHit(o) {
    const k = o.heavy ? 7 : 3.5;
    const yaw = o.yaw !== undefined ? o.yaw : Math.atan2(this.pos.x - o.from.x, this.pos.z - o.from.z);
    this.vel.set(Math.sin(yaw) * k, 0, Math.cos(yaw) * k);
  }
  breakPoise() {}
  onParried() {}
  // goes without being killed (a swarm breaking off): no kill is scored
  leave() { if (!this.alive) return; this.alive = false; this.hittable = false; this.targetable = false; this.dropToken(); this.clearTeles(); this.cancelBlow(); this.set('dead'); }
  kill(o) {
    const G = this.G;
    this.alive = false; this.hittable = false; this.targetable = false; this.dropToken(); this.clearTeles();
    this.set('dead');
    G.onEnemyKilled(this);
    if (this.captain) this.captainFall();
    _a.set(this.pos.x, this.pos.y + this.hitHeight, this.pos.z);
    G.vfx.burst(_a, 26, { speed: 8, color: this.glow.map((v) => v * 2.2) });
    G.vfx.flare(_a, 2.6, this.glow.map((v) => v * 2.4), 0.16);
    G.audio.sfx('kill', 0.9);
    if (o && o.from) { const yaw = Math.atan2(this.pos.x - o.from.x, this.pos.z - o.from.z); this.vel.set(Math.sin(yaw) * 9, 0, Math.cos(yaw) * 9); }
  }
  physics(dt) {
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    this.vel.multiplyScalar(Math.exp(-dt * 6));
    // keep inside the arena
    const st = this.G.stage, dx = this.pos.x - st.cx, dz = this.pos.z - st.cz, d = Math.hypot(dx, dz), R = st.arena - this.radius;
    if (d > R) { this.pos.x = st.cx + dx / d * R; this.pos.z = st.cz + dz / d * R; }
  }
  drawFx() {}
  dispose() {}
}

// ---------------------------------------------------------------- humanoid androids
// idle: the clip it stands in; S (optional): a stats object for kinds defined in enemy_<kind>.js (they pass their own)
const STATS = {
  trooper: { hp: 230, poise: 30, speed: 3.3, radius: 0.48, idle: 'idle' },
  gunner: { hp: 170, poise: 22, speed: 3.0, radius: 0.48, idle: 'aimIdle' },
  elite: { hp: 900, poise: 100, speed: 3.7, radius: 0.58, idle: 'guard', hitHeight: 1.3, brokenT: 3.0 },
};

// Humanoid machines on the android rig. Subclasses (shield, sniper, heavy, ninja) pass their stats, override think()
// (what to do when free) and stateTick() (their own states); spawn / hit / broken / dead, physics and the cue are shared.
export class AndroidEnemy extends Enemy {
  constructor(G, kind, x, z, stats) {
    super(G, kind, x, z);
    const S = stats || STATS[kind];
    this.hp = this.maxHp = S.hp * G.diff.hp; this.poise = this.maxPoise = S.poise; this.speed = S.speed; this.radius = S.radius;
    this.model = new Android(G.scene, kind);
    if (kind === 'gunner') this.model.gripLocal = [0, 0.4, 0.03];
    this.anim = new MachineAnimator(this, androidClips());
    this.anim.breath = 0.6;
    this.glow = this.model.glowColor;
    this.idleClip = S.idle || 'idle'; this.brokenT = S.brokenT || 1.8;
    this.anim.play(this.idleClip, { blend: 0 });
    this.model.setDissolve(1);
    this.strafeDir = Math.random() < 0.5 ? 1 : -1; this.strafeT = rand(1, 3);
    this.blockCount = 0; this.shots = 0; this.combo = 0;
    // swordsmen keep a ring round her while it is not their turn (director.js): how far out this one stands
    if (kind === 'trooper' || kind === 'elite') this.ringR = (kind === 'elite' ? 3.7 : 3.9) + Math.random() * 1.3;
    this.hitHeight = (S.hitHeight || 1.15);
    this.wb = V(); this.wt = V(); this.aimTarget = V();
    this.spawnFx();
    this.sync(0);
  }
  sync(dt) {
    const g = this.model.group;
    g.position.copy(this.pos); g.rotation.y = this.yaw;
    this.anim.update(dt);
    if (this.model.post) this.model.post(dt);
    if(dt>0&&this.alive&&this.state==='strike'){
      const dart=this.atk==='thrust';
      if(this.t<(dart?.30:.175)){
        this.model.weaponWorld(this.wb,this.wt);
        if(!this._lastEdge)this._lastEdge=V();
        if(this._edgeOn&&this._lastEdge.distanceToSquared(this.wt)<3.6)
          this.G.vfx.beam(this._lastEdge,this.wt,dart?.089:.051,this.glow,.71);
        this._lastEdge.copy(this.wt);this._edgeOn=true;
        if(dart&&this.t>=(this._jetT||0)){
          this._jetT=this.t+.037;
          this.model.rig.b('footR').getWorldPosition(_c);
          this.G.vfx.sparks(_c,_d.set(-Math.sin(this.yaw),.12,-Math.cos(this.yaw)),4,{speed:4.4,life:.22,color:[2.6,.63,.18],size:.065});
        }
      }else this._edgeOn=false;
    }else if(dt>0){this._edgeOn=false;this._jetT=0;}
    // under a lantern's barrier the machine glows cyan
    const wd = !!(this.ward && this.ward.alive && this.alive && this.ward.links.indexOf(this) >= 0);
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 6); this.model.setFlash(1, 1, 1, this.flash * 0.85); }
    else if (wd) this.model.setFlash(0.3, 0.95, 1.0, 0.2 + 0.07 * Math.sin(this.G.time * 9));
    else if (this.wardOn) this.model.setFlash(1, 1, 1, 0);
    this.wardOn = wd;
  }
  // no flinch while this returns true (the elite mid-swing; subclasses: whenever they are armoured)
  armored() { return this.kind === 'elite' && (this.state === 'wind' || this.state === 'strike'); }
  think(dt, d, dirP) { if (this.kind === 'gunner') this.gunnerThink(dt, d, dirP); else this.meleeThink(dt, d, dirP); }
  // cool-down after an attack (training partners keep their own)
  rest(a, b) { return this.tut ? this.tut.cool : rand(a, b) / this.rate(); }
  cuePoint(out) { this.model.weaponWorld(this.wb, this.wt); return out.copy(this.wb).lerp(this.wt, 0.7); }
  blocks(o) {
    if (this.kind !== 'elite' || this.broken > 0) return false;
    if (this.state !== 'chase' && this.state !== 'circle' && this.state !== 'guardHold') return false;
    const yawFrom = Math.atan2(o.from.x - this.pos.x, o.from.z - this.pos.z);
    return Math.abs(angDiff(this.yaw, yawFrom)) < 1.25;
  }
  onBlocked() { this.blockCount++; this.set('guardHold'); this.anim.play('guard', { blend: 0.05 }); const yaw = this.dirP() + Math.PI; this.vel.set(Math.sin(yaw) * 2.2, 0, Math.cos(yaw) * 2.2); }
  onHit(o) {
    super.onHit(o);
    if (this.broken <= 0 && this.armored()) return; // super armour while attacking
    if (this.broken > 0) return;
    this.dropToken(); this.model.setCharge(0); this.clearTeles();
    this.set('hit'); this.anim.play('hit', { blend: 0.03, force: true });
  }
  breakPoise() {
    const G = this.G;
    if (!this.alive || this.state === 'spawn' || this.state === 'dead') return;
    this.broken = this.brokenT; this.poise = this.maxPoise; this.dropToken(); this.model.setCharge(0); this.clearTeles();
    this.set('broken'); this.anim.play('stun', { blend: 0.08, force: true });
    _a.set(this.pos.x, this.pos.y + 1.4, this.pos.z);
    G.vfx.burst(_a, 18, { speed: 6, color: [2.4, 2.0, 1.0] }); G.vfx.flare(_a, 2.2, [2.6, 2.2, 1.2], 0.2);
    G.audio.sfx('break', 0.8);
    if (this.kind === 'elite') G.hud.toast('体勢崩し');
  }
  onParried() { this.poise -= this.kind === 'elite' ? 60 : 100; const yaw = this.dirP() + Math.PI; this.vel.set(Math.sin(yaw) * 5, 0, Math.cos(yaw) * 5); if (this.poise <= 0) this.breakPoise(); else { this.dropToken(); this.model.setCharge(0); this.set('hit'); this.anim.play('hit', { blend: 0.03, force: true }); } }
  kill(o) { super.kill(o); this.model.setCharge(0); this.anim.play('fall', { blend: 0.05, force: true }); }
  // melee strike resolution against the player
  strikeCheck(range, arc, dmg, opt = {}) {
    const G = this.G, p = G.player;
    const d = this.hitDist();
    if (d > range + 0.4) return;
    if (Math.abs(angDiff(this.yaw, this.hitDirP())) > arc) return;
    const r = p.tryHit(Object.assign({ dmg: dmg * G.diff.dmg, from: this.pos, owner: this }, opt));
    if (r === 'parried') this.onParried();
  }
  update(dt) {
    const G = this.G, p = G.player, M = this.model;
    this.t += dt; this.cool -= dt;
    const d = this.dist(), dirP = this.dirP();
    switch (this.state) {
      case 'spawn': {
        M.setDissolve(Math.max(0, 1 - this.t / 0.7));
        if (this.t > 0.85) { this.hittable = true; this.targetable = true; this.set('chase'); }
        break;
      }
      case 'chase': case 'circle': case 'guardHold': {
        this.turn(dirP, this.turnRate || 7, dt);
        this.think(dt, d, dirP);
        break;
      }
      case 'wind': {
        const W = this.windDur;
        if (this.t < W - 0.14) this.turn(dirP, 6, dt);
        M.setCharge(Math.min(1, this.t / W));
        if (this.atk === 'thrust') {
          // ground line telegraph
          _a.set(this.pos.x, this.pos.y + 0.08, this.pos.z); _b.set(this.pos.x + Math.sin(this.yaw) * 9.5, this.pos.y + 0.08, this.pos.z + Math.cos(this.yaw) * 9.5);
          G.vfx.beam(_a, _b, 0.9 * Math.min(1, this.t / W) + 0.1, [1.6, 0.2, 0.2], 0.35 + 0.25 * Math.sin(this.t * 40));
        }
        if (this.t >= W) this.startStrike();
        break;
      }
      case 'strike': this.updateStrike(dt); break;
      case 'aim': {
        this.turn(dirP, 5, dt);
        M.weaponWorld(this.wb, this.wt);
        const k = this.t / 0.95;
        _a.set(p.pos.x, p.pos.y + 1.1, p.pos.z);
        const hot = k > 0.82;
        G.vfx.beam(this.wt, _a, hot ? 0.09 : 0.035, hot ? [3, 3, 3] : [1.6, 0.25, 0.2], hot ? 1 : 0.5 + 0.3 * Math.sin(this.t * 30));
        M.setCharge(k);
        if (this.t >= 0.95) { this.set('fire'); this.shots = 0; this.shotT = 0; this.lit = false; }
        break;
      }
      case 'fire': {
        if (this.even) { this.evenFire(dt); break; }
        this.shotT -= dt;
        if (this.shotT <= 0 && this.shots < 3) {
          this.shots++; this.shotT = 0.16;
          M.weaponWorld(this.wb, this.wt);
          // lead the target a little
          const lead = 0.14 * this.shots;
          _a.set(p.pos.x + p.vel.x * lead, p.pos.y + 1.05, p.pos.z + p.vel.z * lead).sub(this.wt).normalize();
          G.spawnBolt(this.wt, _a, 23, 42 * G.diff.dmg, this, [1.2, 0.5, 0.2]);
          if (this.shots === 1) { G.vfx.glint(this.wt, Math.min(0.6, this.dist() / 23)); G.audio.sfx('glint', 0.8, 1.12); }
          G.audio.sfx('shot', 0.7, 0.9 + Math.random() * 0.2);
          G.vfx.flare(this.wt, 0.9, [2.4, 1.2, 0.5], 0.08);
          this.anim.add.fill(0);
        }
        if (this.shots >= 3 && this.shotT <= -0.25) this.endFire();
        break;
      }
      case 'hit': {
        if (this.t >= 0.42) { this.set('chase'); this.cool = Math.max(this.cool, 0.4); }
        break;
      }
      case 'broken': {
        this.broken -= dt;
        if (Math.random() < dt * 14) { _a.set(this.pos.x + rand(-0.3, 0.3), this.pos.y + rand(0.6, 1.5), this.pos.z + rand(-0.3, 0.3)); G.vfx.sparks(_a, _b.set(0, 1, 0), 2, { speed: 3, color: [2.4, 2.0, 0.8], size: 0.05 }); }
        if (this.broken <= 0) { this.broken = 0; this.set('chase'); this.cool = 0.5; this.anim.play(this.idleClip, { blend: 0.25 }); }
        break;
      }
      case 'dead': {
        M.blob.visible = false;
        M.setDissolve(Math.min(1, this.t / 0.75));
        if (this.t > 0.85 && !(this.rings && this.rings.length)) this.remove = true;
        break;
      }
      default: if (this.stateTick) this.stateTick(dt, d, dirP); break;
    }
    this.physics(dt);
    this.sync(dt);
    this.tickCue(dt);
    this.tickRings(dt);
    if (this.beamT > 0) { this.beamT -= dt; _a.set(this.pos.x, this.pos.y, this.pos.z); _b.set(this.pos.x, this.pos.y + 16, this.pos.z); G.vfx.beam(_a, _b, 0.9 * (this.beamT / 0.5), this.glow.map((v) => v * 1.5), this.beamT / 0.5); }
    // a captain's beacon: a thin pillar of light over the banner
    if (this.captain && this.alive && this.state !== 'spawn') { const h = 2.45 * this.model.group.scale.x; _a.set(this.pos.x, this.pos.y + h, this.pos.z); _b.set(this.pos.x, this.pos.y + h + 3.2, this.pos.z); G.vfx.beam(_a, _b, 0.16, [2.4, 0.7, 0.3], 0.3 + 0.12 * Math.sin(G.time * 5)); }
  }
  meleeThink(dt, d, dirP) {
    const G = this.G, elite = this.kind === 'elite';
    const reach = elite ? 2.7 : 2.1;
    this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeDir *= -1; this.strafeT = rand(1.5, 3.5); }
    let moving = false;
    // training partner: stands still until the lesson asks it to attack
    if (this.tut && this.tut.mode === 'idle') { this.dropToken(); this.anim.play('idle', { blend: 0.2 }); return; }
    if (this.state === 'guardHold') { if (this.t > 0.35) { if (this.blockCount >= 3 && this.takeToken('melee')) { this.blockCount = 0; this.beginAttack('slash1', 0.26); return; } this.set('chase'); } }
    else if (this.cool <= 0 && d < reach + 0.3 && this.takeToken('melee')) {
      if (elite) { const r = Math.random(); this.beginAttack(r < 0.3 ? 'heavy' : 'slash1', r < 0.3 ? 0.85 : 0.5); }
      else this.beginAttack('strike', this.tut ? this.tut.wind : 0.58);
      return;
    } else if (elite && this.cool <= 0 && d > 5 && d < 10 && Math.random() < dt * 0.9 && this.takeToken('melee')) { this.beginAttack('thrust', 0.7); return; }
    // not this one's turn: it stands off in the ring instead of pressing in (the one on deck steps in alone)
    else if (!this.tut && G.dir && !G.dir.myTurn(this)) { this.holdRing(dt, d, dirP, 'walk', elite ? 'guard' : 'idle'); return; }
    else if (d > reach - 0.2 && (this.cool <= 0.4 || d > 5.5)) { this.move(dirP, this.speed, dt); moving = true; }
    else if (d < reach - 0.9) { this.move(dirP + Math.PI, this.speed * 0.6, dt); moving = true; }
    else { this.move(dirP + Math.PI / 2 * this.strafeDir, this.speed * 0.5, dt); moving = true; }
    this.anim.play(moving ? 'walk' : (elite ? 'guard' : 'idle'), { blend: 0.2, speed: elite ? 1.1 : 1 });
  }
  // Standing off: keep this machine's distance in the ring, spread out from the neighbours, and never stand in the camera's back
  // (between her and the lens) — the ring opens toward the camera, so what waits for her is what she can see.
  holdRing(dt, d, dirP, walk, idle) {
    const G = this.G, p = G.player, R = this.ringR;
    const my = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z);          // where it stands, as a bearing from her
    let vr = 0, push = 0;
    if (d > R + 0.35) vr = d > R + 2.5 ? 1 : 0.8; else if (d < R - 0.35) vr = -0.7;
    for (const e of G.enemies) {
      if (e === this || !e.alive || e.isBoss) continue;
      const ex = e.pos.x - p.pos.x, ez = e.pos.z - p.pos.z; if (ex * ex + ez * ez > 60) continue;
      const a = angDiff(Math.atan2(ex, ez), my); if (Math.abs(a) < 0.6) push += (a >= 0 ? 1 : -1) * (0.6 - Math.abs(a)) * 1.7;
    }
    const ca = angDiff(G.cam.yaw, my); if (Math.abs(ca) < 1.05) push += (ca >= 0 ? 1 : -1) * (1.05 - Math.abs(ca)) * 2.4;
    push = Math.max(-1, Math.min(1, push));
    const sp = this.speed * 0.8, tx = Math.cos(my), tz = -Math.sin(my);          // (the way round the ring that increases the bearing)
    const mx = Math.sin(dirP) * vr + tx * push * 0.75, mz = Math.cos(dirP) * vr + tz * push * 0.75, ml = Math.hypot(mx, mz);
    if (ml > 0.12) { const k = Math.min(1, ml) / ml; this.pos.x += mx * k * sp * dt; this.pos.z += mz * k * sp * dt; }
    this.anim.play(ml > 0.12 ? walk : idle, { blend: 0.22, speed: ml > 0.12 ? Math.max(0.6, Math.min(1, ml)) : 1 });
  }
  gunnerThink(dt, d, dirP) {
    this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeDir *= -1; this.strafeT = rand(1.5, 3.5); }
    let moving = true;
    if (this.tut && this.tut.mode === 'idle') { this.dropToken(); this.anim.play('aimIdle', { blend: 0.2 }); return; }
    const stand = this.tut && this.tut.mode === 'stand';      // (moon_run.js: it neither circles nor gives ground — one clear line of fire)
    if (stand && d <= 14 && this.cool > 0) moving = false;
    else if (d < 7.5 && !stand) this.move(dirP + Math.PI, this.speed, dt);
    else if (d > 14) this.move(dirP, this.speed, dt);
    else if (this.cool <= 0 && this.takeToken('ranged')) { this.set('aim'); this.anim.play('aim', { blend: 0.15 }); this.G.audio.sfx('warn', 0.35, 1.3); return; }
    else { this.move(dirP + Math.PI / 2 * this.strafeDir, this.speed * 0.55, dt); }
    this.anim.play(moving ? 'walk' : 'aimIdle', { blend: 0.2 });
  }
  endFire() { this.model.setCharge(0); this.dropToken(); this.cool = this.rest(1.6, 2.8); this.set('chase'); this.anim.play('aimIdle', { blend: 0.2 }); }
  // The same burst on the cue's clock (this.even: the gun troopers of 月下演武). Its first shot lands PARRY_LEAD after the glint from any
  // distance, as the marksman's slug does (enemy_sniper.js); otherwise that is a quarter of a second up close and half of one far off.
  evenFire(dt) {
    const G = this.G, p = G.player, drill = !!this.tut;
    this.model.weaponWorld(this.wb, this.wt);
    // (a shot strikes within 0.68 m of her — 0.64 leaves it well inside — and moves once in the very frame it is born: allow for both)
    const lead = PARRY_LEAD + (G.dt || 0.016), run = Math.max(0, Math.hypot(p.pos.x - this.wt.x, p.pos.z - this.wt.z) - 0.64);
    const v = Math.min(26, Math.max(9, run / lead));
    if (!this.lit) { this.lit = true; this.shotT = Math.max(0, lead - run / v); G.vfx.glint(this.wt, PARRY_LEAD); G.audio.sfx('glint', 0.8, 1.12); }
    else this.shotT -= dt;
    if (this.shotT <= 0 && this.shots < 3) {
      this.shots++; this.shotT = 0.16;
      const ahead = drill ? 0 : 0.14 * this.shots;
      _a.set(p.pos.x + p.vel.x * ahead, p.pos.y + 1.05, p.pos.z + p.vel.z * ahead).sub(this.wt).normalize();
      const far = Math.max(0, run - v * lead);                                  // (from far off it is only real for its last stretch)
      _b.copy(this.wt).addScaledVector(_a, far);
      if (far > 0.2) G.vfx.beam(this.wt, _b, 0.1, [2.4, 1.2, 0.5], 0.8);
      // (a practice shot takes no health, is not to be cut down, and follows her a little: only a dodge makes it miss)
      G.spawnBolt(_b, _a, v, 42 * G.diff.dmg, this, [1.2, 0.5, 0.2], { cued: true, mild: drill, homing: drill ? 5 : 0, life: drill ? 0.8 : 3 });
      G.audio.sfx('shot', 0.7, 0.9 + Math.random() * 0.2);
      G.vfx.flare(this.wt, 0.9, [2.4, 1.2, 0.5], 0.08);
      this.anim.add.fill(0);
    }
    if (this.shots >= 3 && this.shotT <= -0.25) this.endFire();
  }
  beginAttack(kind, wind) {
    const G = this.G;
    this.atk = kind; this.windDur = wind; this.set('wind'); this.hitDone = 0;
    this.anim.play(kind === 'heavy' ? 'heavyWind' : kind === 'thrust' ? 'thrustWind' : kind === 'strike' ? 'wind' : 'slash1', { blend: 0.08, force: true, speed: kind === 'slash1' ? 0.22 / Math.max(0.22, wind) : 1 });
    G.audio.sfx('warn', kind === 'heavy' ? 0.8 : 0.45, kind === 'heavy' ? 0.7 : 1);
    _a.set(this.pos.x, this.pos.y + (this.kind === 'elite' ? 2.15 : 1.9), this.pos.z);
    G.vfx.flare(_a, kind === 'heavy' ? 2.2 : 1.2, kind === 'heavy' ? [3, 0.3, 0.3] : [3, 1.6, 0.4], 0.22);
    // blockable blows announce their moment; the heavy slam cannot be parried and stays red
    if (kind === 'thrust') this.cueParry(wind - 0.2, 0.4);
    else if (kind !== 'heavy') this.cueParry(wind + (kind === 'strike' ? 0.11 : 0.08) - PARRY_LEAD);
  }
  startStrike() {
    const G = this.G;
    this.set('strike'); this.hitDone = 0; this.model.setCharge(0);
    const k = this.atk;
    if (k === 'strike') { this.anim.play('strike', { blend: 0.02, force: true }); this.lunge = 1.5; }
    else if (k === 'slash1') { this.anim.play('slash1', { blend: 0.02, force: true, time: 0.22 }); this.lunge = 1.6; this.combo = Math.random() < 0.65 ? 1 : 0; }
    else if (k === 'slash2') { this.anim.play('slash2', { blend: 0.02, force: true, time: 0.14 }); this.lunge = 1.8; this.combo = 0; }
    else if (k === 'heavy') { this.anim.play('heavy', { blend: 0.02, force: true }); this.lunge = 1.6; }
    else if (k === 'thrust') { this.anim.play('thrust', { blend: 0.04, force: true }); this.lunge = 9.5; }
    G.audio.sfx('eSwing', 0.8, k === 'heavy' ? 0.7 : 1);
  }
  updateStrike(dt) {
    const G = this.G, k = this.atk, t = this.t;
    const elite = this.kind === 'elite';
    const lungeDur = k === 'thrust' ? 0.3 : 0.13;
    if (t < lungeDur) {
      let sp = this.lunge / lungeDur;
      // don't run through the player
      if (k !== 'thrust' && this.dist() < 1.3) sp = 0;
      this.move(this.yaw, sp, dt);
    }
    const hitT = k === 'heavy' ? 0.14 : k === 'thrust' ? 0.02 : k === 'strike' ? 0.11 : 0.08;
    if (k === 'thrust') {
      if (t < 0.3 && !this.hitDone) {
        if (this.hitDist() < 1.5) { this.hitDone = 1; this.strikeCheck(1.6, 1.6, 95, { knock: 9 }); }
      }
      this.model.weaponWorld(this.wb, this.wt); if (t < 0.3) G.vfx.beam(this.wb, this.wt, 0.3, [2.2, 0.3, 0.3], 0.8);
    } else if (!this.hitDone && t >= hitT) {
      this.hitDone = 1;
      this.model.weaponWorld(this.wb, this.wt);
      _a.set(this.pos.x, this.pos.y + 1.2, this.pos.z);
      _c.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      if (k === 'heavy') {
        this.strikeCheck(3.0, 0.9, 150, { unblockable: true, knock: 10 });
        _b.set(this.pos.x + _c.x * 1.8, this.pos.y + 0.05, this.pos.z + _c.z * 1.8);
        G.vfx.ring(_b, 0.3, 3.4, [2.2, 0.3, 0.3], 0.4); G.vfx.burst(_b, 20, { speed: 8, color: [2.4, 0.5, 0.4] }); G.audio.sfx('stomp', 0.7); G.cam.shake(0.4);
        // shock damage a moment later is skipped: the slam itself is the threat
      } else {
        this.strikeCheck(elite ? 2.9 : 2.3, elite ? 1.2 : 1.0, elite ? 85 : 62);
        _d.set(k === 'slash2' ? 0.2 : -0.2, 1, 0).normalize();
        G.vfx.arc(_a, _d, _c, elite ? 2.2 : 1.7, this.glow.map((v) => v * 1.2), 0.2, 1.15);
      }
    }
    const dur = k === 'heavy' ? 0.8 : k === 'thrust' ? 0.7 : k === 'strike' ? 0.6 : k === 'slash1' ? 0.4 : 0.46;
    if (k === 'slash1' && this.combo && t >= 0.3 && this.broken <= 0) { this.atk = 'slash2'; this.turn(this.dirP(), 100, 1); this.startStrike(); return; }
    if (t >= dur) { this.dropToken(); this.cool = elite ? this.rest(1.2, 2.2) : this.rest(1.6, 3.0); this.set('chase'); this.anim.play(elite ? 'guard' : 'idle', { blend: 0.2 }); }
  }
  dispose() { this.model.dispose(); }
}

// ---------------------------------------------------------------- drone
export class Drone extends Enemy {
  constructor(G, x, z) {
    super(G, 'drone', x, z);
    this.hp = this.maxHp = 130 * G.diff.hp; this.poise = this.maxPoise = 15; this.radius = 0.5; this.hitHeight = 1.7;
    this.glow = [0.3, 0.9, 1.0];
    // model: one shared realistic-material mesh (see char/mech_drone.js); `sets` keeps the uniforms shape the update code writes to
    const M = makeDroneModel(), g = M.group;
    this.airframe = M;
    this.inst = M.inst; this.sets = [M.inst]; this.mesh = M.mesh;
    this.group = g; G.scene.add(g);
    this.blob = makeBlob(0.55); G.scene.add(this.blob);
    this.hover = Math.random() * 6; this.orbit = Math.random() < 0.5 ? 1 : -1;
    for (const s of this.sets) s.uniforms.uDissolve.value = 1;
    this.spawnFx(); this.sync();
  }
  sync(dt=0) {
    const g=this.group, sn=Math.sin(this.yaw), cs=Math.cos(this.yaw);
    const dx=this.pos.x-(this.px??this.pos.x),dz=this.pos.z-(this.pz??this.pos.z);
    this.px=this.pos.x;this.pz=this.pos.z;
    const level=1-Math.exp(-dt*8.7),d=Math.max(dt*4,.01);
    const wx=Math.min(1,Math.max(-1,(dx*cs-dz*sn)/d)),wz=Math.min(1,Math.max(-1,(dz*cs+dx*sn)/d));
    this.pitch=(this.pitch||0)+(.194*wz-(this.pitch||0))*level;
    this.bank=(this.bank||0)+(-.29*wx-(this.bank||0))*level;
    const loading=this.state==='charge'?Math.min(1,this.t/.8):0;
    this.recoil=Math.max(0,(this.recoil||0)-dt);
    const kick=Math.sin(Math.PI*this.recoil/.26)**2;
    const height=this.hitHeight+.119*Math.sin(this.hover)+.034*Math.cos(this.hover*2.31)+loading*.086;
    g.position.set(this.pos.x-.115*kick*sn,this.pos.y+height,this.pos.z-.115*kick*cs);
    g.rotation.set(this.pitch-kick*.21+.022*Math.sin(this.hover*.8),this.yaw,
      this.bank+.041*Math.cos(this.hover*.82)+(this.stun>0?.31*Math.sin(this.t*30):0),'YXZ');
    this.inst.setCharge(loading*loading*.84+.55*kick);
    this.airframe.articulate(dt, loading * loading);
    this.blob.position.set(this.pos.x,this.pos.y+.02,this.pos.z);this.blob.visible=this.alive;
    if(dt>0&&this.alive&&this.state==='fly'&&this.G.time>=(this.nextGlimmer||0)){
      this.nextGlimmer=this.G.time+.061;
      for(const fan of this.airframe.fans){
        fan.getWorldPosition(_c);
        this.G.vfx.glow(_c,.142,this.glow,.15,-.71);
      }
    }
  }
  onHit(o) { super.onHit(o); this.vel.multiplyScalar(1.6); this.stun = 0.35; }
  breakPoise() { this.poise = this.maxPoise; this.stun = 0.9; }
  update(dt) {
    const G = this.G, p = G.player;
    this.t += dt; this.cool -= dt; this.hover += dt * 3;
    const d = this.dist(), dirP = this.dirP();
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 6); for (const s of this.sets) s.uniforms.uFlash.value.set(1, 1, 1, this.flash * 0.85); }
    if (this.state === 'spawn') { for (const s of this.sets) s.uniforms.uDissolve.value = Math.max(0, 1 - this.t / 0.7); if (this.t > 0.8) { this.hittable = this.targetable = true; this.set('fly'); } }
    else if (this.state === 'dead') { for (const s of this.sets) s.uniforms.uDissolve.value = Math.min(1, this.t / 0.5); this.group.position.y -= dt * 2; if (this.t > 0.55) this.remove = true; this.physics(dt); return; }
    else if ((this.stun || 0) > 0) { this.stun -= dt; }
    else if (this.state === 'fly') {
      this.turn(dirP, 5, dt);
      if (d < 5.5) this.move(dirP + Math.PI, 3, dt); else if (d > 10) this.move(dirP, 3.4, dt);
      this.move(dirP + Math.PI / 2 * this.orbit, 2.2, dt);
      if (this.cool <= 0 && d < 13 && this.takeToken('ranged')) { this.set('charge'); G.audio.sfx('warn', 0.3, 1.6); }
    } else if (this.state === 'charge') {
      this.turn(dirP, 6, dt);
      this.airframe.optic.getWorldPosition(_a);
      G.vfx.glow(_a, 0.25 + this.t * 0.9, this.glow.map((v) => v * 2), 0.08);
      if (this.t > 0.8) {
        _b.set(p.pos.x, p.pos.y + 1.1, p.pos.z).sub(_a).normalize();
        G.spawnBolt(_a, _b, 8.5, 55 * G.diff.dmg, this, [0.4, 1.2, 1.5], { homing: 1.6, life: 4.5, size: 0.42 });
        this.recoil=.26;
        G.vfx.ring(_a,.05,.43,[.33,1.41,2.12],.23,false,_b);
        G.audio.sfx('shot', 0.6, 0.6);
        this.dropToken(); this.cool = rand(2.6, 4.2) / this.rate(); this.set('fly');
      }
    }
    this.physics(dt);
    this.sync(dt);
    if (this.beamT > 0) { this.beamT -= dt; _a.set(this.pos.x, this.pos.y, this.pos.z); _b.set(this.pos.x, this.pos.y + 16, this.pos.z); G.vfx.beam(_a, _b, 0.9 * (this.beamT / 0.5), this.glow.map((v) => v * 1.5), this.beamT / 0.5); }
  }
  dispose() { this.G.scene.remove(this.group); this.G.scene.remove(this.blob); this.mesh.skeleton.dispose(); }   // geometry and materials are shared by all drones
}

// ---------------------------------------------------------------- every kind, by name
const KINDS = {};
export function registerEnemy(kind, make) { KINDS[kind] = make; }
export const enemyKinds = () => ['trooper', 'gunner', 'elite', 'drone'].concat(Object.keys(KINDS));
// opt: { captain: true }
export function spawnEnemy(G, kind, x, z, opt) {
  const mk = KINDS[kind];
  const e = mk ? mk(G, x, z, opt) : kind === 'drone' ? new Drone(G, x, z) : new AndroidEnemy(G, kind, x, z);
  if (opt && opt.captain) e.makeCaptain();
  G.enemies.push(e);
  return e;
}
