// 狙撃機 — marksman android. Keeps to the far side of the arena, kneels, and paints her with a thin red laser.
//   aim 1.5 s (the line follows her) -> lock 0.3 s (the line burns white) -> white glint on the line beside her -> the slug
//   arrives 0.35 s after the glint: 140. It is a bolt: guard blocks it, a parry sends it back (448: the sniper dies of it).
//   Cut it down up close, break line of fire by moving across it, or stand and return the shot.
// The warning is drawn where she can see it whatever the camera does: the last metres of the laser and the glint are at her side.
import { AndroidEnemy, registerEnemy, PARRY_LEAD } from './enemies.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _d = V();
const rand = (a, b) => a + Math.random() * (b - a);
const ST = { hp: 250, poise: 26, speed: 3.3, radius: 0.48, idle: 'aimIdle' };
const SLUG_V = 24, RED = [1.9, 0.22, 0.16];

export class SniperEnemy extends AndroidEnemy {
  constructor(G, x, z) {
    super(G, 'sniper', x, z, ST);
    this.cool = rand(1.4, 2.6); this.aim = V(); this.tracerT = 0; this.trA = V(); this.trB = V();
  }
  band() { const R = this.G.stage.arena; return R > 20 ? [13, 19] : [10.5, 14.5]; }
  think(dt, d, dirP) {
    const G = this.G, [lo, hi] = this.band();
    this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeDir *= -1; this.strafeT = rand(2, 4); }
    let moving = true;
    if (d < lo - 1) this.move(dirP + Math.PI + 0.5 * this.strafeDir, this.speed * (d < 6 ? 1.15 : 0.9), dt);
    else if (d > hi) this.move(dirP, this.speed, dt);
    else if (this.cool <= 0 && this.takeToken('ranged')) { this.beginAim(); return; }
    else if (this.cool < 1.2) moving = false;
    else this.move(dirP + Math.PI / 2 * this.strafeDir, this.speed * 0.45, dt);
    this.anim.play(moving ? 'walk' : 'aimIdle', { blend: 0.2 });
  }
  beginAim() {
    const G = this.G, p = G.player;
    this.set('sight'); this.shot = false; this.locked = false;
    this.aimDur = 1.5 / Math.min(1.3, this.rate());
    this.anim.play('snAim', { blend: 0.2, force: true });
    this.aim.set(p.pos.x, p.pos.y + 1.1, p.pos.z);
    G.audio.sfx('warn', 0.4, 1.5);
    if (!G.toldSniper) { G.toldSniper = 1; G.hud.say('イナバ', '狙撃機です！ 赤い照準が白く光ったら、弾いて撃ち返せます！', 4.0); }
  }
  // the glint: on the line of fire, an arm's length from her
  cuePoint(out) { this.model.weaponWorld(this.wb, this.wt); _c.subVectors(this.wt, this.aim); const l = _c.length() || 1; return out.copy(this.aim).addScaledVector(_c, Math.min(1.5, l * 0.5) / l); }
  tickCue(dt) {
    const armed = this.cueT > 0;
    super.tickCue(dt);
    if (armed && !(this.cueT > 0) && this.cueFired && this.state === 'sight' && !this.shot) this.fire();
  }
  fire() {
    const G = this.G, M = this.model;
    this.shot = true;
    M.weaponWorld(this.wb, this.wt);
    _a.subVectors(this.aim, this.wt); const dist = _a.length() || 1; _a.multiplyScalar(1 / dist);
    // the slug is real for its last stretch: it reaches her PARRY_LEAD after the glint whatever the range
    // (the projectile loop moves it once in this very frame and strikes within 0.75 m: allow for both, so that it lands on
    // the same frame a blade cued now would — 7 frames at 20 fps, 11 at 30, 21 at 60)
    const lead = PARRY_LEAD + (G.dt || 0.016), run = SLUG_V * lead + 0.7;
    let v = SLUG_V; _b.copy(this.wt);
    if (dist > run) _b.copy(this.aim).addScaledVector(_a, -run); else v = Math.max(9, (dist - 0.7) / lead);
    G.spawnBolt(_b, _a, v, 140 * G.diff.dmg, this, [1.5, 2.6, 1.6], { size: 0.4, life: 1.4 });
    this.trA.copy(this.wt); this.trB.copy(_b); this.tracerT = 0.14;
    G.vfx.flare(this.wt, 2.4, [1.6, 3, 1.8], 0.12); G.audio.sfx('shot', 1, 0.45); G.audio.sfx('laser', 0.35, 1.8);
    M.setCharge(0); this.anim.play('snRecoil', { blend: 0.02, force: true });
    this.set('recover');
  }
  stateTick(dt, d, dirP) {
    const G = this.G, p = G.player, M = this.model;
    if (this.state === 'sight') {
      this.turn(dirP, 6, dt);
      const T = this.aimDur, k = Math.min(1, this.t / T);
      M.setCharge(k * 0.7);
      if (!this.locked) {
        // the sight follows her with a little lag and leads her a little
        _a.set(p.pos.x + p.vel.x * 0.28, p.pos.y + 1.1, p.pos.z + p.vel.z * 0.28);
        this.aim.lerp(_a, Math.min(1, dt * 9));
        if (this.t >= T) { this.locked = true; this.cueParry(0.3); G.audio.sfx('laserCharge', 0.5, 1.9); }
      }
      this.drawSight(this.locked ? 1 : k);
    } else if (this.state === 'recover') {
      if (this.t > 1.1) { this.dropToken(); this.cool = this.rest(3.2, 4.8); this.set('chase'); this.anim.play('aimIdle', { blend: 0.3 }); }
    }
  }
  drawSight(k) {
    const G = this.G, hot = this.locked;
    this.model.weaponWorld(this.wb, this.wt);
    const fl = 0.55 + 0.3 * Math.sin(this.t * 34);
    G.vfx.beam(this.wt, this.aim, hot ? 0.07 : 0.03, hot ? [3, 3, 3] : RED, hot ? 1 : 0.35 + 0.4 * k);
    // the last metres by her are drawn fat, with a dot on her: this is the part she is sure to see
    _c.subVectors(this.wt, this.aim); const l = _c.length() || 1;
    _d.copy(this.aim).addScaledVector(_c, Math.min(3.2, l * 0.6) / l);
    G.vfx.beam(_d, this.aim, hot ? 0.16 : 0.09, hot ? [3, 2.6, 2.4] : RED, hot ? 1 : fl);
    _d.copy(this.aim).addScaledVector(_c, 0.12 / l);
    G.vfx.beam(_d, this.aim, hot ? 0.42 : 0.26, hot ? [3, 1.2, 1.0] : [2.6, 0.3, 0.2], hot ? 1 : fl);
  }
  drawFx(raw) { if (this.tracerT > 0) { this.tracerT -= raw; this.G.vfx.beam(this.trA, this.trB, 0.2 * (this.tracerT / 0.14) + 0.03, [1.6, 3, 1.9], Math.max(0, this.tracerT / 0.14)); } }
}
registerEnemy('sniper', (G, x, z) => new SniperEnemy(G, x, z));
