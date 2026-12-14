// 忍機 — infiltration android: it circles at a distance, vanishes, and comes back at her flank with two blows on an uneven beat.
//   vanish 0.3 s -> unseen 0.5-0.8 s (a jade ring marks where it will stand for the last 0.4 s) -> appears
//   一ノ太刀  white glint 0.3 s after it appears, the cut 0.35 s later: 70.
//   二ノ太刀  the blade hangs high for 0.55-0.95 s, glints, and drops 0.35 s later: 95, knock 9. That is 0.9-1.3 s after the
//             first cut — longer than the parry aura at any difficulty — so it has to be read and parried on its own.
//   Both blows parried: its poise breaks (2.8 s). Otherwise it springs away and comes again.
// It does not flinch during the string and takes 40 % of a blow. Cut at it while it circles and it takes the blow, vanishes at once and answers
// with the string: pressure brings the attack on, it does not prevent it.
import { AndroidEnemy, registerEnemy } from './enemies.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V();
const rand = (a, b) => a + Math.random() * (b - a);
const ST = { hp: 600, poise: 90, speed: 5.0, radius: 0.5, idle: 'njIdle', brokenT: 2.8, hitHeight: 1.34 };
const JADE = [0.078, 2.02, 1.63];

export class NinjaEnemy extends AndroidEnemy {
  constructor(G, x, z) {
    super(G, 'ninja', x, z, ST);
    this.turnRate = 9; this.cool = rand(1.4, 2.4); this.spot = V(); this.parried = 0;
    this.poiseMul = 0.01;   // blows do not wear its poise down: only parries do
  }
  armored() { const s = this.state; return s === 'vanish' || s === 'appear' || s === 'high'; }
  // struck while it is free, it does not stand there to be cut down: it is gone, and comes back with its answer
  onHit(o) {
    if (this.state === 'chase' && this.broken <= 0 && this.alive && this.takeToken('melee')) { this.beginVanish(); return; }
    super.onHit(o);
  }
  onParried() {
    const G = this.G;
    this.parried++; this.poise -= this.parried >= 2 ? 70 : 40;
    const yaw = this.dirP() + Math.PI; this.vel.set(Math.sin(yaw) * 3.5, 0, Math.cos(yaw) * 3.5);
    if (this.poise <= 0) { this.breakPoise(); if (this.broken > 0) G.hud.toast('体勢崩し'); }
  }
  breakPoise() { super.breakPoise(); this.show(1); this.dmgMul = 1; if (this.alive && this.state === 'broken') { this.hittable = true; this.targetable = true; } }
  show(k) { this.model.setDissolve(1 - k); this.model.blob.visible = k > 0.5; }
  think(dt, d, dirP) {
    const G = this.G;
    this.show(1); this.dmgMul = 1;
    this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeDir *= -1; this.strafeT = rand(1.2, 2.6); }
    if (this.cool <= 0 && d < 13 && this.takeToken('melee')) { this.beginVanish(); return; }
    const want = 6.5;
    const a = dirP + Math.PI / 2 * this.strafeDir + (d > want + 1 ? -0.7 * this.strafeDir : d < want - 1 ? 0.7 * this.strafeDir : 0);
    this.move(a, this.speed * 0.8, dt);
    this.anim.play('njRun', { blend: 0.25, speed: 0.9 });
    if(!G.cinematic && G.time>=(this.nextWake||0)){
      this.nextWake=G.time+.065;
      const bone=this.model.rig.b(this.wakeSide?'shinL':'shinR');
      this.wakeSide=!this.wakeSide;
      bone.getWorldPosition(_a);
      G.vfx.sparks(_a,_b.set(-Math.sin(a),-.18,-Math.cos(a)),2,{speed:1.44,spread:.21,grav:.23,size:.018,color:JADE,life:.206});
    }
  }
  beginVanish() {
    const G = this.G;
    this.set('vanish'); this.parried = 0; this.dmgMul = 0.4;   // through the string its blade turns most of what is thrown at it
    this.anim.play('njCrouch', { blend: 0.06, force: true });
    G.audio.sfx('teleport', 0.7, 1.3);
    if (!G.toldNinja) { G.toldNinja = 1; G.hud.say('イナバ', '忍機が消えます！ 二太刀目は遅れて来ます——光るまで待って、二度弾いて！', 4.2); }
  }
  // where it comes back: at her flank or behind her, a blade's length away
  pickSpot() {
    const G = this.G, p = G.player, st = G.stage;
    const a = p.yaw + Math.PI + (Math.random() < 0.5 ? 1 : -1) * rand(0.5, 1.5);
    let x = p.pos.x + Math.sin(a) * 2.5, z = p.pos.z + Math.cos(a) * 2.5;
    const dx = x - st.cx, dz = z - st.cz, dd = Math.hypot(dx, dz), R = st.arena - 1.2;
    if (dd > R) { x = st.cx + dx / dd * R; z = st.cz + dz / dd * R; }
    this.spot.set(x, p.pos.y, z);
  }
  cutFx(n) {
    const G = this.G;
    _a.set(this.pos.x, this.pos.y + 1.2, this.pos.z); _c.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    if (n === 1) _b.set(-.2*_c.z, 1, .2*_c.x).normalize(); else _b.set(Math.cos(this.yaw), 0.15, -Math.sin(this.yaw)).normalize();
    G.vfx.arc(_a, _b, _c, 2.1, JADE, 0.2, 1.15);
    this.model.weaponWorld(this.wb,this.wt);
    _b.crossVectors(_b,_c).multiplyScalar(n===1?1:-1);
    G.vfx.sparks(this.wt,_b,9,{color:JADE,speed:5.1,life:.19,spread:.16,grav:.9,size:.029});
    G.audio.sfx('eSwing', 0.8, n === 1 ? 1.25 : 0.85);
  }
  cut1() {
    this.cutFx(1);
    this.set('high');
    this.strikeCheck(3.0, 1.35, 70);
    if (this.state !== 'high') return;
    // the long beat: the blade goes up and stays there
    this.delay2 = rand(0.55, 0.95); this.swung = 0;
    this.anim.play('njHigh', { blend: 0.12, force: true, speed: 0.5 / Math.max(0.3, this.delay2 * 0.7) });
    this.cueBlow(this.delay2, this.cut2);
  }
  cut2() { this.cutFx(2); this.set('out'); this.sprung = 0; this.strikeCheck(3.1, 1.1, 95, { knock: 9 }); }
  cuePoint(out) { return out.copy(this.model.flashLocal).applyMatrix4(this.model.weapon.matrixWorld); }
  // On a slow frame only use the part of the frame in the approach
  // window. The visible edge and the parry clock then meet on one frame.
  closeIn(dt, clip, contact, drive) {
    const left=this.blowT;
    if(left<=0||left>contact+dt)return;
    if(!this.swung){
      this.swung=1;
      this.anim.play(clip,{blend:.024,force:true});
    }
    const next=left-dt<=.004 ? 0 : left-dt;
    this.anim.time=Math.max(0,contact-next)-dt;
    const moveTime=Math.min(drive,left)-Math.min(drive,next);
    const travel=Math.min(moveTime*10.5,Math.max(0,this.dist()-1.32));
    if(travel>0)this.move(this.yaw,travel/dt,dt);
  }
  stateTick(dt, d, dirP) {
    const G = this.G, p = G.player, M = this.model;
    switch (this.state) {
      case 'vanish': {
        const k = Math.min(1, this.t / 0.3);
        this.show(1 - k);
        if (k >= 1) {
          this.hittable = false; this.targetable = false; this.set('gone'); this.goneT = rand(0.5, 0.8); this.marked = false;
          _a.set(this.pos.x, this.pos.y + 1.0, this.pos.z); G.vfx.burst(_a, 16, { speed: 5, color: JADE, grav: 0, life: 0.5 });
        }
        break;
      }
      case 'gone': {
        if (!this.marked && this.t >= this.goneT - 0.4) {
          this.marked = true; this.pickSpot();
          _a.set(this.spot.x, this.pos.y + 0.07, this.spot.z); G.vfx.ring(_a, 1.3, 0.5, JADE, 0.42).lin = true;
        }
        if (this.t >= this.goneT) {
          this.pos.x = this.spot.x; this.pos.z = this.spot.z; this.vel.set(0, 0, 0);
          this.yaw = this.dirP();
          this.hittable = true; this.targetable = true; this.set('appear'); this.swung = 0;
          this.anim.play('njFlank', { blend: 0, force: true });
          G.audio.sfx('teleport', 0.6, 1.7);
          _a.set(this.pos.x, this.pos.y + 1.0, this.pos.z); G.vfx.flare(_a, 2.2, JADE, 0.16);
          this.cueBlow(0.3, this.cut1);
        }
        break;
      }
      case 'appear': {
        this.show(Math.min(1, this.t / 0.2));
        if (!this.cueFired) this.turn(this.dirP(), 10, dt);
        this.closeIn(dt,'njSweep',.35,.115);
        break;
      }
      case 'high': {
        this.show(1);
        if (!this.cueFired) this.turn(this.dirP(), 7, dt);
        M.setCharge(Math.min(1, this.t / (this.delay2 + 0.35)));
        this.closeIn(dt,'njDrop',.112,.112);
        break;
      }
      case 'out': {
        M.setCharge(0);
        if (this.t > 0.42) {
          // springs away
          if (!this.sprung) { this.sprung = 1; const a = this.dirP() + Math.PI + rand(-0.5, 0.5); this.vel.set(Math.sin(a) * 15, 0, Math.cos(a) * 15); this.anim.play('njRun', { blend: 0.1, force: true }); G.audio.sfx('dodge', 0.5, 1.2); }
          if (this.t > 0.9) { this.sprung = 0; this.dmgMul = 1; this.dropToken(); this.cool = this.rest(2.6, 3.8); this.set('chase'); }
        }
        break;
      }
      default: break;
    }
  }
  // (a vanished shinobi that is thrown into disorder, or killed by something wide, shows itself again)
  kill(o) { this.show(1); super.kill(o); }
}
registerEnemy('ninja', (G, x, z) => new NinjaEnemy(G, x, z));
