// 重装機 — siege android with a rocket maul. Slow, never flinches, and hits like a wall.
//   大槌・叩き (red)   raises the maul for 1.1 s over a red disc (r 3.0, follows her until 0.35 s before the blow), slams: 150,
//                      unblockable. A red shockwave swells in the crater for 0.6 s, then runs out to 9.5 m (70): dodge
//                      through it, outrun it, or step into the crater. A slam she got out of leaves the maul buried
//                      for 2.4 s — the opening (on its feet its plate lets a third of a blow through; while it pulls
//                      the maul free it takes 1.5x and its poise breaks easily). A slam that hit her is free in 0.9 s.
//   横薙ぎ (white)     a sweep, wind 0.8 s, white glint 0.35 s before it lands: 95, knock 11. Parry it twice and its poise breaks.
import { AndroidEnemy, registerEnemy, PARRY_LEAD } from './enemies.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V();
const rand = (a, b) => a + Math.random() * (b - a);
const ST = { hp: 1200, poise: 170, speed: 2.0, radius: 0.85, idle: 'hvIdle', brokenT: 3.4, hitHeight: 1.75 };
const SLAM_R = 3.0, SLAM_D = 2.5, SLAM_W = 1.1, STUCK = 2.4, ARMOUR = 0.35;   // ARMOUR: share of a blow its plate lets through while it is on its feet

export class HeavyEnemy extends AndroidEnemy {
  constructor(G, x, z) {
    super(G, 'heavy', x, z, ST);
    this.turnRate = 2.6; this.poiseMul = 0.3; this.dmgMul = ARMOUR; this.cool = rand(1.0, 2.0); this.spot = V(); this.nSlam = 0;
    this.anim.breath = 0.9;
  }
  armored() { return true; }
  onHit(o) { /* no knockback, no flinch: only a broken poise stops it */ }
  onParried() {
    this.poise -= 95; this.cancelBlow(); this.model.setCharge(0);
    if (this.poise <= 0) { this.breakPoise(); return; }
    this.dropToken(); this.set('reel'); this.dmgMul = 1; this.anim.play('hit', { blend: 0.05, force: true, speed: 0.55 });
    const yaw = this.dirP() + Math.PI; this.vel.set(Math.sin(yaw) * 3, 0, Math.cos(yaw) * 3);
  }
  breakPoise() { super.breakPoise(); this.dmgMul = 1; this.disc = null; this.swung = 0; if (this.broken > 0) this.G.hud.toast('体勢崩し'); }
  think(dt, d, dirP) {
    this.dmgMul = ARMOUR; this.poiseMul = 0.3;
    if (this.cool <= 0 && d < 4.4 && this.takeToken('melee')) {
      // the slam is its signature; a sweep now and then for whoever stands inside its reach waiting for it
      if (d < 3.3 && this.nSlam > 0 && Math.random() < 0.45) this.beginSweep(); else this.beginSlam();
      return;
    }
    const moving = d > 2.6;
    if (moving) this.move(dirP, this.speed, dt);
    this.anim.play(moving ? 'walk' : 'hvIdle', { blend: 0.25, speed: 0.62 });
  }
  slamSpot() { return this.spot.set(this.pos.x + Math.sin(this.yaw) * SLAM_D, this.pos.y, this.pos.z + Math.cos(this.yaw) * SLAM_D); }
  beginSlam() {
    const G = this.G;
    this.set('slamWind'); this.nSlam++;
    this.anim.play('heavyWind', { blend: 0.12, force: true, speed: 0.85 / SLAM_W });
    this.slamSpot(); this.disc = this.tele(this.spot.x, this.spot.z, SLAM_R, SLAM_W + 0.14);
    G.audio.sfx('warn', 0.8, 0.6); G.audio.sfx('charge', 0.5, 0.6);
    _a.set(this.pos.x, this.pos.y + 3.2, this.pos.z); G.vfx.flare(_a, 2.6, [3, 0.3, 0.3], 0.3);
    if (!G.toldHeavy) { G.toldHeavy = 1; G.hud.say('イナバ', '重装機の大槌は受けられません！ 赤い円の外へ——槌が埋まった時が好機です！', 4.2); }
  }
  beginSweep() {
    const G = this.G;
    this.set('sweepWind');
    this.anim.play('hvSweepWind', { blend: 0.12, force: true, speed: 0.7 / 0.8 });
    G.audio.sfx('warn', 0.6, 0.8);
    _a.set(this.pos.x, this.pos.y + 3.0, this.pos.z); G.vfx.flare(_a, 1.8, [3, 1.6, 0.4], 0.25);
    this.cueBlow(0.8 + 0.12 - PARRY_LEAD, this.sweepHit);
  }
  sweepHit() {
    const G = this.G;
    _a.set(this.pos.x, this.pos.y + 1.6, this.pos.z); _c.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    G.vfx.arc(_a, _b.set(0.15, 1, 0).normalize(), _c, 3.4, [2.2, 1.2, 0.5], 0.26, 1.15);
    this.set('sweepRec');
    this.strikeCheck(3.7, 1.5, 95, { knock: 11 });
  }
  cuePoint(out) { this.model.weaponWorld(this.wb, this.wt); return out.copy(this.wt); }
  stateTick(dt, d, dirP) {
    const G = this.G, p = G.player, M = this.model;
    switch (this.state) {
      case 'slamWind': {
        const k = Math.min(1, this.t / SLAM_W);
        M.setCharge(k);
        if (this.t < SLAM_W - 0.35) this.turn(dirP, 2.2, dt);
        this.slamSpot();
        if (this.disc) { this.disc.x = this.spot.x; this.disc.y = this.spot.z; this.disc.w = Math.min(1, this.t / (SLAM_W + 0.14)); }
        if (this.t >= SLAM_W) { this.set('slam'); this.anim.play('heavy', { blend: 0.02, force: true }); G.audio.sfx('eSwing', 1, 0.55); }
        break;
      }
      case 'slam': {
        if (this.disc) this.disc.w = Math.min(1, (SLAM_W + this.t) / (SLAM_W + 0.14));
        if (this.t >= 0.14) {
          const s = this.spot;
          this.untele(this.disc); this.disc = null; M.setCharge(0);
          _a.set(s.x, this.pos.y + 0.08, s.z);
          G.vfx.ring(_a, 0.4, SLAM_R + 0.6, [2.6, 0.6, 0.4], 0.45); G.vfx.burst(_a, 34, { speed: 10, color: [2.4, 1.0, 0.5] }); G.vfx.flare(_a, 4, [3, 1.6, 0.8], 0.14);
          G.audio.sfx('stomp', 1, 0.8); G.audio.sfx('explode', 0.5, 0.7); G.cam.shake(0.65);
          // a slam that found her is pulled free at once; one she got out of stays buried (the opening is earned)
          const h0 = p.stats.hitsTaken;
          if (Math.hypot(p.hitPos.x - s.x, p.hitPos.z - s.z) < SLAM_R) p.tryHit({ dmg: 150 * G.diff.dmg, from: this.pos, unblockable: true, knock: 11, owner: this });
          this.stuckT = p.stats.hitsTaken > h0 ? 0.9 : STUCK;
          this.shock(s.x, s.z, SLAM_R, 9.5, 9, 70);
          this.set('stuck'); this.anim.play('hvStuck', { blend: 0.1, force: true });
          this.dmgMul = 1.5; this.poiseMul = 1.2;
        }
        break;
      }
      case 'stuck': {
        if (Math.random() < dt * 10) { M.weaponWorld(this.wb, this.wt); G.vfx.sparks(this.wt, _b.set(0, 1, 0), 2, { speed: 3, color: [2.4, 1.6, 0.6], size: 0.05 }); }
        if (this.t >= this.stuckT) { this.dmgMul = ARMOUR; this.poiseMul = 0.3; this.dropToken(); this.cool = this.rest(1.8, 2.8); this.set('chase'); this.anim.play('hvIdle', { blend: 0.45 }); }
        break;
      }
      case 'sweepWind': {
        M.setCharge(Math.min(1, this.t / 0.8) * 0.8);
        if (!this.cueFired) this.turn(dirP, 3.5, dt);
        if (this.blowT > 0 && this.blowT < 0.13 && !this.swung) { this.swung = 1; this.anim.play('hvSweep', { blend: 0.02, force: true }); G.audio.sfx('eSwing', 1, 0.6); }
        break;
      }
      case 'sweepRec': {
        this.swung = 0; M.setCharge(0);
        if (this.t >= 1.0) { this.dropToken(); this.cool = this.rest(1.4, 2.2); this.set('chase'); this.anim.play('hvIdle', { blend: 0.3 }); }
        break;
      }
      case 'reel': {
        this.swung = 0;
        if (this.t >= 0.9) { this.cool = 0.6; this.set('chase'); this.anim.play('hvIdle', { blend: 0.3 }); }
        break;
      }
      default: break;
    }
  }
}
registerEnemy('heavy', (G, x, z) => new HeavyEnemy(G, x, z));
