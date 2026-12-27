// Shared plumbing of the two retainers (Hibana, Hozuki): an anime-model boss with warning discs, shockwave rings,
// barks that do not pile up, a melee strike helper, and the "beaten, she withdraws" exit.
import { Enemy } from './enemies.js';
import { DuelForms } from './duel_forms.js';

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
  // forms (a14): the later forms she wears in her second and last phase (duel_forms.js) — set by the keeper herself after
  // super(), shown from the moment of her change (form(n)), put out when she is beaten.
  form(n, name) { if (this.forms) this.forms.transitionTo(n); if (name) this.G.hud.toast((n >= 2 ? '最終形態 · ' : '第二形態 · ') + name); }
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
    // ---- 派手 (a7): what the two retainers throw off is turned up, in one place. Their own update() runs inside `loud`: every
    // burst they ask for is fuller and has a white-hot heart, every large flare a core, and a big one kicks the picture (a
    // little colour fringing, a breath of their colour over the frame) — never more often than four times a second, and
    // never touching a ring or a warning disc: what tells the player where to stand is exactly as it was.
    this.fx = { col: [1.6, 1.2, 0.6], auraT: 0, kickT: 0, bolts: [], works: [] };
    const self = this, own = this.update;
    this.update = function (dt) {
      const v = G.vfx, B = v.burst, F = v.flare;
      v.burst = function (pos, n, o = {}) {
        B.call(v, pos, Math.round(n * 1.5), Object.assign({}, o, { speed: (o.speed || 6) * 1.12, life: (o.life || 0.5) * 1.2 }));
        if (n >= 20) { B.call(v, pos, Math.round(n * 0.4), { speed: (o.speed || 6) * 0.42, color: [3, 2.8, 2.5], grav: 0, life: 0.34, size: 0.07 }); self.kick(n >= 34 ? 1 : 0.55, o.color); }
      };
      v.flare = function (pos, size = 1.2, color = [2, 1.6, 2.6], life = 0.14) { F.call(v, pos, size * 1.28, color, life); if (size >= 2.4) F.call(v, pos, size * 0.5, [3, 3, 3], life * 0.7); };
      try { return own.call(self, dt); } finally { v.burst = B; v.flare = F; self.tickFx(dt); }
    };
  }
  // a kick to the picture for something big (k: 0..1)
  kick(k, col) {
    const G = this.G, pu = G.post && G.post.u, fx = this.fx; if (!pu || fx.kickT > 0) return;
    fx.kickT = 0.25; const c = col || fx.col, m = Math.max(c[0], c[1], c[2], 1e-3);
    pu.uCA.value = Math.max(pu.uCA.value, 0.008 + 0.012 * k);
    if (pu.uFlash) { pu.uFlash.value.set(c[0] / m, c[1] / m, c[2] / m, Math.max(pu.uFlash.value.w, 0.05 + 0.07 * k)); }
  }
  // a bolt of light between the sky and the floor at (x, z), for `dur` seconds (drawFx draws it: beams live one frame)
  skyBolt(x, z, col, dur = 0.3, w = 0.8, lean = 0) { this.fx.bolts.push({ x, z, col, dur, w, t: 0, sx: (Math.random() - 0.5) * lean, sz: (Math.random() - 0.5) * lean }); }
  // a firework: it goes up from (x, z) and opens at height h
  firework(x, z, h, col, delay = 0) { this.fx.works.push({ x, z, h, col, t: -delay, done: false }); }
  // her own light: motes rise round her while she fights, more of them with every phase
  tickFx(dt) {
    const G = this.G, fx = this.fx, gy = G.stage ? G.stage.groundY : 0; if (dt <= 0) return;
    fx.kickT = Math.max(0, fx.kickT - dt);
    if (this.alive && this.state !== 'wait' && this.state !== 'dead' && !G.cinematic) {
      fx.auraT -= dt;
      if (fx.auraT <= 0) { fx.auraT = 0.16 - 0.035 * Math.min(2, this.phase || 0); _a.set(this.pos.x, this.pos.y + 0.1, this.pos.z); G.vfx.motes(_a, 0.9, 1 + (this.phase > 0 ? 1 : 0), fx.col); }
    }
    for (let i = fx.works.length - 1; i >= 0; i--) {
      const w = fx.works[i]; w.t += dt;
      if (w.t < 0) continue;
      const up = 0.42, k = Math.min(1, w.t / up), y = gy + 0.4 + (w.h - 0.4) * (1 - (1 - k) * (1 - k));
      if (!w.done) {
        if (Math.random() < dt * 60) G.vfx.glow(_a.set(w.x, y, w.z), 0.16, w.col, 0.3, -1.5);      // the trail of the rocket
        if (k >= 1) {
          w.done = true; _a.set(w.x, gy + w.h, w.z);
          const B = G.vfx.burst, F = G.vfx.flare;
          B.call(G.vfx, _a, 54, { speed: 8.5, color: w.col, grav: 2.6, life: 1.15, size: 0.1, drag: 1.6 }); B.call(G.vfx, _a, 20, { speed: 3.6, color: [3, 2.9, 2.6], grav: 1.5, life: 0.8, size: 0.06 });
          F.call(G.vfx, _a, 3.4, w.col, 0.2); G.audio.sfx('explode', 0.16, 1.7 + Math.random() * 0.5);
        }
      } else if (w.t > up + 1.3) fx.works.splice(i, 1);
    }
  }
  drawFx(raw) {
    const G = this.G, gy = G.stage ? G.stage.groundY : 0, L = this.fx.bolts;
    for (let i = L.length - 1; i >= 0; i--) {
      const b = L[i]; b.t += raw; const k = b.t / b.dur;
      if (k >= 1) { L.splice(i, 1); continue; }
      _a.set(b.x + b.sx, gy + 22, b.z + b.sz); _b.set(b.x, gy, b.z);
      G.vfx.beam(_a, _b, b.w * (1 - k * 0.6), b.col, 1 - k * k); G.vfx.beam(_a, _b, b.w * 0.3, [3, 3, 3], (1 - k) * 0.9);
    }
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
    A.footing=this.G.state==='play' && !this.G.cinematic && this.alive && this.state!=='wait';
    this.m.pose(dt); this.h.update(dt, this.pos.y); this.h.updateGhosts(dt);
    this.G.vfx.cuts?.footfall?.(this,dt,'flame');
    if (this.forms) this.forms.update(dt);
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
    if (this.forms) this.forms.setPhase(0);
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
    if (this.forms) this.forms.setPhase(0);      // beaten, she is herself again: what her later forms put on her goes out
    G.slowMo(0.2, 1.3); G.post.u.uImpact.value = 1; G.impactT = 0.1; G.audio.sfx('break', 0.8); G.cam.shake(0.8);
    const dir = p.dirTo(this.pos);
    p.setState('ult'); p.yaw = dir; p.yawT = dir; p.anim.play('ready', { blend: 0.3 });
    this.yaw = this.dirP();
  }
  dispose() { this.clearTeles(); if (this.forms) this.forms.dispose(); this.m.dispose(); }
}
