// 機動盾兵 — riot-shield android. Its tower shield turns every blow from the front.
// Three ways in: parry its shield bash (the guard flies open), break the guard with a charged heavy / a crescent wave /
// a reflected bolt, or get behind it (it turns slowly; 朧一閃 goes straight through).
//   shield bash   wind 0.55, white glint 0.30 after the wind begins, the blow 0.35 after the glint: 64, knock 10.
//                 Three blows wasted on the shield bring the next bash sooner (wind 0.42) as its answer.
import { AndroidEnemy, registerEnemy, PARRY_LEAD } from './enemies.js';
import { SHIELD } from '../char/mech_shield.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V();
const angDiff = (a, b) => ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
const ST = { hp: 430, poise: 70, speed: 2.5, radius: 0.56, idle: 'shIdle', brokenT: 3.2, hitHeight: 1.2 };
const FRONT = 1.35;   // half-angle the shield covers

export class ShieldEnemy extends AndroidEnemy {
  constructor(G, x, z) {
    super(G, 'shield', x, z, ST);
    this.turnRate = 3.0; this.poiseMul = 0.35; this.blockN = 0; this.cool = 1.2 + Math.random() * 1.5;
    this.ringR = 3.3 + Math.random() * 0.5;     // where it waits when it is not its turn (director.js): a step outside its bash
  }
  pose(yaw, tilt, push) { const P = this.model.shieldPose; P.yaw = yaw; P.tilt = tilt; P.push = push; }
  guarding() { return this.broken <= 0 && this.state !== 'hit' && this.state !== 'spawn'; }
  blocks(o) {
    if (!this.guarding()) return false;
    const yawFrom = Math.atan2(o.from.x - this.pos.x, o.from.z - this.pos.z);
    if (Math.abs(angDiff(this.yaw, yawFrom)) > FRONT) return false;
    // a charged heavy, the crescent it throws, a bolt sent back: the guard does not hold
    if (o.heavy && !o.launch && (o.poise || 0) >= 20) { this.guardBreak(); return false; }
    return true;
  }
  onBlocked(o) {
    const G = this.G;
    this.blockN++; this.poise = this.maxPoise;
    SHIELD.face(this.model, _a); G.vfx.sparks(_a, _b.set(Math.sin(this.yaw), 0.4, Math.cos(this.yaw)), 10, { speed: 8, color: [2.6, 1.9, 0.7], size: 0.06 });
    const yaw = this.yaw + Math.PI; this.vel.set(Math.sin(yaw) * 1.2, 0, Math.cos(yaw) * 1.2);
    if (!this.told) { this.told = 1; ShieldEnemy.tell(G); }
    if (this.blockN >= 3 && this.cool <= 0.6 && this.state === 'chase' && this.takeToken('melee')) { this.blockN = 0; this.beginBash(0.42); }
  }
  static tell(G) { if (G.toldShield) return; G.toldShield = 1; G.hud.say('イナバ', '盾は正面からは斬れません！ 盾打ちを弾くか、溜め斬り、でなければ背後へ！', 4.2); }
  guardBreak() {
    if (this.broken > 0 || !this.alive) return;
    this.poise = 0; this.breakPoise();
    if (this.broken > 0) this.G.hud.toast('盾崩し');
  }
  breakPoise() { super.breakPoise(); if (this.broken > 0) { this.pose(1.25, 0.45, -0.05); this.blockN = 0; } }
  onParried() { this.cancelBlow(); this.guardBreak(); const yaw = this.dirP() + Math.PI; this.vel.set(Math.sin(yaw) * 4, 0, Math.cos(yaw) * 4); }
  cuePoint(out) { return SHIELD.face(this.model, out); }
  armored() { return this.state === 'bashWind'; }
  think(dt, d, dirP) {
    this.pose(0, 0, 0);
    let moving = false;
    if (this.cool <= 0 && d < 3.0 && this.takeToken('melee')) { this.beginBash(0.55); return; }
    // not its turn: the wall waits a step outside its reach (it still turns every cut made at its front)
    if (!this.tut && this.G.dir && !this.G.dir.myTurn(this)) { this.holdRing(dt, d, dirP, 'shWalk', 'shIdle'); return; }
    if (d > 2.3) { this.move(dirP, this.speed * (d > 7 ? 1.25 : 1), dt); moving = true; }
    else if (d < 1.5) { this.move(dirP + Math.PI, this.speed * 0.5, dt); moving = true; }
    this.anim.play(moving ? 'shWalk' : 'shIdle', { blend: 0.2 });
  }
  beginBash(wind) {
    const G = this.G;
    this.set('bashWind'); this.wind = wind; this.lunged = 0;
    this.anim.play('shWind', { blend: 0.08, force: true, speed: 0.6 / Math.max(0.3, wind + 0.05) });
    this.pose(0.4, 0, -0.04);
    G.audio.sfx('warn', 0.5, 0.9);
    _a.set(this.pos.x, this.pos.y + 2.0, this.pos.z); G.vfx.flare(_a, 1.2, [3, 1.6, 0.4], 0.22);
    this.cueBlow(wind + 0.1 - PARRY_LEAD, this.bashHit);
  }
  bashHit() {
    const G = this.G;
    SHIELD.face(this.model, _a);
    G.vfx.ring(_a, 0.3, 1.5, [2.6, 2.0, 0.8], 0.25, false, _b.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)));
    G.audio.sfx('eSwing', 0.9, 0.7);
    this.set('bashRec');
    this.strikeCheck(2.5, 1.05, 64, { knock: 10 });
  }
  stateTick(dt, d, dirP) {
    const M = this.model;
    if (this.state === 'bashWind') {
      M.setCharge(Math.min(1, this.t / this.wind));
      // turns with her until the glint, then commits; the lunge fills the last tenth of a second
      if (!this.cueFired) this.turn(dirP, 5, dt);
      if (this.blowT > 0 && this.blowT < 0.13) {
        if (!this.lunged) { this.lunged = 1; this.anim.play('shBash', { blend: 0.02, force: true }); this.pose(0, -0.12, 0.1); }
        if (this.dist() > 1.25) this.move(this.yaw, 15, dt);
      }
    } else if (this.state === 'bashRec') {
      M.setCharge(0);
      if (this.t > 0.3) this.pose(0, 0, 0);
      if (this.t > 0.75) { this.dropToken(); this.cool = this.rest(2.0, 3.0); this.set('chase'); this.anim.play('shIdle', { blend: 0.25 }); }
    }
  }
}
registerEnemy('shield', (G, x, z) => new ShieldEnemy(G, x, z));
