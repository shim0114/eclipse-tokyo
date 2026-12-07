// Shared plumbing of the two retainers (Hibana, Hozuki): an anime-model boss with warning discs, shockwave rings,
// barks that do not pile up, a melee strike helper, and the "beaten, she withdraws" exit.
import { Enemy } from './enemies.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const angDiff = (a, b) => ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ease = (t) => t * t * (3 - 2 * t);
export const lerp = (a, b, t) => a + (b - a) * t;
const _a = V(), _b = V();
const UP = V(0, 1, 0);
export const SWELL = 0.6;   // how long a shockwave shows inside its crater before it moves

export class GirlBoss extends Enemy {
  // model: HibanaModel | HozukiModel (see char/boss_models.js). short: the name her lines are spoken under.
  constructor(G, x, z, model, short) {
    super(G, 'rival', x, z);   // 'rival': the heroine keeps her eyes on an anime-model opponent during cinematics
    this.isBoss = true; this.short = short;
    this.m = model; this.h = model.h; this.anim = model.anim;
    this.h.jiggleGain = G.jiggle !== undefined ? G.jiggle : 1;
    this.h.initGhosts(Math.max(2, (G.quality && G.quality.ghosts) || 3));
    this.radius = 0.5; this.hitHeight = 1.15 * model.scale;
    this.state = 'wait'; this.hittable = false; this.targetable = false;
    this.phase = 0; this.teles = []; this.rings = []; this.said = {}; this.barkT = 5; this.hitN = 0;
    this.gaze = V(); this.gazeMode = 'player'; this.look = 0;
  }
  place(x, z, yaw) { this.pos.set(x, this.G.stage.groundY, z); this.yaw = yaw; this.sync(0); this.h.resetSoft(); }
  // model -> world, eyes, pose, soft parts, hit flash
  sync(dt) {
    const p = this.G.player.pos, A = this.anim;
    this.m.place(this.pos, this.yaw);
    if (this.gazeMode === 'player') this.h.gazeTarget = this.gaze.set(p.x, p.y + 1.55, p.z);
    else if (this.gazeMode === 'point') this.h.gazeTarget = this.gaze;
    else this.h.gazeTarget = null;
    // the head turns to the opponent as far as a neck allows (look: 0..1)
    const want = this.look > 0 ? clamp(angDiff(this.yaw, this.dirP()) * 57.3, -58, 58) : 0;
    A.lookYaw += (want - A.lookYaw) * Math.min(1, dt * 7); A.lookW += (this.look - A.lookW) * Math.min(1, dt * 5);
    this.m.pose(dt); this.h.update(dt, this.pos.y); this.h.updateGhosts(dt);
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 6); this.h.setFlash(1, 1, 1, this.flash * 0.7); }
  }
  // ---- words: one line at a time, never over someone else's, never the same thing twice in a row
  bark(key, text, dur = 2.6, o = {}) {
    const hud = this.G.hud;
    if (o.once && this.said[key]) return false;
    if (!o.force && (this.barkT > 0 || hud.sayCur || hud.sayQ.length || this.G.cinematic)) return false;
    this.said[key] = (this.said[key] || 0) + 1; this.barkT = o.cd !== undefined ? o.cd : 8;
    hud.say(this.short, text, dur);
    return true;
  }
  // ---- red warning discs (the stage has a small pool: every disc taken here is tracked and given back)
  telesFree() { const st = this.G.stage; return (st.tele ? st.tele.length : 6) - this.teles.length; }
  tele(x, z, r) { if (this.telesFree() <= 0) return null; const t = this.G.stage.addTele(x, z, r); this.teles.push(t); return t; }
  untele(t) { if (!t) return; this.G.stage.freeTele(t); const i = this.teles.indexOf(t); if (i >= 0) this.teles.splice(i, 1); }
  clearTeles() { for (const t of this.teles) this.G.stage.freeTele(t); this.teles.length = 0; }
  inDisc(x, z, r) { const h = this.G.player.hitPos; return Math.hypot(h.x - x, h.z - z) < r; }
  // an unblockable blast on the ground at (x, z)
  blast(x, z, r, dmg, knock = 9) {
    if (!this.inDisc(x, z, r)) return 'miss';
    return this.G.player.tryHit({ dmg: dmg * this.G.diff.dmg, from: _a.set(x, this.pos.y, z), unblockable: true, knock, owner: this });
  }
  // ---- shockwave: a red ring that first swells inside the crater it comes from (SWELL seconds: the warning) and then runs
  // out along the ground at `speed`. It cannot be blocked. Three ways past it: dodge through the front, keep running until it
  // dies at r1, or step into the crater (behind the front is safe). A player the slam itself has just struck is spared it.
  shock(x, z, rDisc, r1, speed, dmg, o = {}) {
    const r = { x, z, a0: rDisc * 0.3, a1: rDisc, ta: o.swell !== undefined ? o.swell : SWELL, r1, tb: (r1 - rDisc) / speed, dmg, t: 0, out: false, done: false,
      knock: o.knock || 8, band: o.band || 1.0, col: o.color || [1.9, 0.2, 0.12], col2: o.color2 || [1.1, 0.3, 0.14], h0: this.G.player.stats.hitsTaken };
    this.ringFx(r, r.a0, r.a1, r.ta);
    this.rings.push(r);
    return r;
  }
  ringFx(r, from, to, dur) {
    const G = this.G, y = G.stage.groundY + 0.07;
    G.vfx.ring(_a.set(r.x, y, r.z), from, to, r.col, dur).lin = true;
    G.vfx.ring(_a.set(r.x, y + 0.03, r.z), from * 0.86, to * 0.95, r.col2, dur).lin = true;
  }
  ringR(r) { return r.out ? r.a1 + (r.r1 - r.a1) * Math.min(1, (r.t - r.ta) / r.tb) : r.a0 + (r.a1 - r.a0) * Math.min(1, r.t / r.ta); }
  tickRings(dt) {
    const G = this.G, p = G.player;
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.t += dt;
      if (!r.out && r.t >= r.ta) {
        r.out = true; this.ringFx(r, r.a1, r.r1, r.tb); G.audio.sfx('swingHeavy', 0.55, 0.45);
        if (p.stats.hitsTaken > r.h0) r.done = true;   // she has only just been struck: the wave passes over her
      }
      if (r.t >= r.ta + r.tb) { this.rings.splice(i, 1); continue; }
      const R = this.ringR(r);
      if (dt > 0) for (let n = 0; n < 2; n++) { const a = Math.random() * Math.PI * 2; _a.set(r.x + Math.sin(a) * R, G.stage.groundY + 0.06, r.z + Math.cos(a) * R); G.vfx.sparks(_a, UP, 1, { speed: 3.5, spread: 0.5, color: r.col, size: 0.07, life: 0.3 }); }
      if (r.done || !r.out) continue;
      const d = Math.hypot(p.hitPos.x - r.x, p.hitPos.z - r.z);
      if (d < R && d > Math.max(r.a1, R - r.band)) {
        const res = p.tryHit({ dmg: r.dmg * G.diff.dmg, from: _a.set(r.x, p.pos.y, r.z), unblockable: true, knock: r.knock, owner: this });
        if (res !== 'pending') r.done = true;   // struck, or slipped through on a dodge: either way this wave has passed her
      }
    }
  }
  // ---- blockable blow in front of her. Returns the player's answer ('miss' when out of reach)
  strike(range, arc, dmg, opt = {}) {
    const G = this.G;
    if (this.hitDist() > range + 0.3) return 'miss';
    if (arc < 3 && Math.abs(angDiff(this.yaw, this.hitDirP())) > arc) return 'miss';
    const r = G.player.tryHit(Object.assign({ dmg: dmg * G.diff.dmg, from: this.pos, owner: this, knock: 6 }, opt));
    if (r === 'parried') this.onParried();
    return r;
  }
  // keep a point inside the arena, `margin` from its edge
  inArena(v, margin = 1.2) {
    const st = this.G.stage, dx = v.x - st.cx, dz = v.z - st.cz, d = Math.hypot(dx, dz), R = st.arena - margin;
    if (d > R) { v.x = st.cx + dx / d * R; v.z = st.cz + dz / d * R; }
    return v;
  }
  edge() { const st = this.G.stage; return st.arena - Math.hypot(this.pos.x - st.cx, this.pos.z - st.cz); }
  // move her without a jerk in hair and cloth
  warp(x, z) { const dx = x - this.pos.x, dz = z - this.pos.z; this.pos.x = x; this.pos.z = z; this.h.shiftSoft(dx, 0, dz); }
  clearAttack() { this.clearTeles(); this.rings.length = 0; this.dropToken(); this.cueT = 0; }
  // defeated, not killed: the fight ends, the scene that follows is hers (deathScene)
  kill(o) {
    this.alive = false; this.hittable = false; this.targetable = false; this.hp = 0;
    this.clearAttack(); this.set('dead'); this.vel.set(0, 0, 0);
    this.G.onEnemyKilled(this);
  }
  // she is gone in a blink: afterimage, ring, sparks
  vanish(col, colHot) {
    const G = this.G;
    this.h.spawnGhost(0.9, col, 1.3); G.audio.sfx('teleport', 0.9);
    _a.set(this.pos.x, this.pos.y + 1.0, this.pos.z);
    G.vfx.burst(_a, 30, { speed: 6, color: colHot, grav: 0, life: 0.7 }); G.vfx.flare(_a, 2.6, colHot, 0.18);
    G.vfx.ring(_b.set(this.pos.x, this.pos.y + 0.08, this.pos.z), 0.3, 2.6, colHot, 0.45);
    this.h.setVisible(false); this.m.setLooseVisible(false);
  }
  // (the endless night) no scene, the fight goes on round her: what she fought there was a shade the eclipse threw of the keeper —
  // it sinks (clip) and comes apart in light
  *phantomOut(clip, col, hot) {
    const G = this.G;
    this.clearAttack(); G.projectiles.length = 0; this.m.pitch = 0; this.m.roll = 0; this.m.lift = 0; this.broken = 0;
    G.post.u.uImpact.value = 1; G.impactT = 0.1; G.audio.sfx('break', 0.8); G.cam.shake(0.8);
    this.yaw = this.dirP();
    this.anim.speed = 1; this.anim.play(clip, { blend: 0.1, force: true });
    yield 1.25;
    this.vanish(col, hot);
    yield 0.4;
    this.remove = true;
  }
  // common opening of a defeat scene
  beginDefeat() {
    const G = this.G, p = G.player;
    G.cinematic = true; p.control = false; p.invuln = 99; G.hud.bars(true); G.hud.boss(null); G.projectiles.length = 0;   // her gauge goes with the fight
    this.clearAttack(); this.m.pitch = 0; this.m.roll = 0; this.m.lift = 0; this.broken = 0;
    G.slowMo(0.2, 1.3); G.post.u.uImpact.value = 1; G.impactT = 0.1; G.audio.sfx('break', 0.8); G.cam.shake(0.8);
    const dir = p.dirTo(this.pos);
    p.setState('ult'); p.yaw = dir; p.yawT = dir; p.anim.play('ready', { blend: 0.3 });
    this.yaw = this.dirP();
  }
  dispose() { this.clearTeles(); this.m.dispose(); }
}
