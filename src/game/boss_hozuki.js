// ACT 3 boss — 近衛鬼姫 ホオズキ (Imperial Oni Princess Hozuki), keeper of 浅草・提灯街. A kanabo taller than she is; slow, and crushing.
// (boss contract: see boss_hibana.js)
//
// ROUND 2: three phases (thirds of her health; wind-ups 1.0 / 1.15 / 1.3 times faster), the drums on her back beat with
// everything she does, and:
//   鬼囃子       strings on the beat (see STRINGS): sweeps, the swing carried round into another pass (fast, or held and
//               late), overheads. A parry inside a string costs her 62 poise but does not stop her; parrying the last
//               white blow staggers her (1.6). Blows are 0.53 s or more apart: each wants its own answer.
//   地割れ       wind-up 0.9, then a crack runs out from her: five red discs (r 1.55) in a line, 0.9 to 1.4 s of warning,
//               bursting 0.12 apart (100 each). Step aside.
//   雷太鼓・乱れ打ち (phase 3 signature) five drum beats, each a shockwave from where she stands (62; the third and fourth
//               0.55 apart), then a stamp (r 4.2, 0.9 s, 95) and 1.5 s spent. She takes half damage while she drums.
//   Phase 3 she no longer flinches at all and stamps after three cuts. Recoveries are about a fifth shorter than in round 1.
// The round 1 notes below still describe the single moves (numbers: sweep 135, smash 160, leap 150, pound 110/140, rush 125).
// How she fights (seconds; phase 2 winds up about 1.2 times faster):
//   横薙ぎ       wide sweep, right to left through the front. Wind-up 0.9, blow 0.18 later (125, reach 3.2, arc 110 degrees to
//               each side). BLOCKABLE: white glint 0.35 before the blow. Parrying it throws her club back: she reels for 1.6
//               and loses over a third of her poise. Missed or blocked, she needs 1.5 to bring the club back.
//               Phase 2: she may let the swing carry her round into a second pass 0.66 later (95; glint again).
//   兜割り       overhead smash. Wind-up 1.0 with the club glowing red and a red disc (r 2.6) where it will land; the disc
//               locks 0.3 before the blow (150). A red shockwave ring then swells inside the crater for 0.6 and runs out
//               to 9.5 m at 9 m/s (70): dodge through it, keep running, or step into the crater. Open for 1.6 afterwards.
//   鬼落とし     leaping slam. Crouch 0.5, 1.0 in the air; the red disc (r 3.0) follows the player and locks 0.5 before she
//               lands (140), ring to 8 m (60). 1.9 of recovery: the best opening she gives.
//   地鳴らし     ground-pound chain: two beats (three in phase 2), each with a fresh red disc (r 2.1) on the player and 0.7
//               to leave it (phase 2: 0.7, 0.58, 0.7); 100 each, the third r 3.0, 130, with a ring to 8 m.
//   提灯花火     three paper lanterns drift at the player at walking pace (five in a closing ring in phase 2). After 3.4+ or
//               when one gets within 1.7 m it stops, swells, and a red disc (r 2.3) fills for 0.8 before it bursts (80).
//               A lantern cut by the blade pops harmlessly.
//   ぶちかまし   shoulder rush. Amber line on the ground for 0.75, then 15 m/s for up to 13 m (115). BLOCKABLE (glint 0.35
//               before contact); parried or dodged she skids to a stop with her back turned.
//   四股         when she has been hit five times without answering: a stamp, red disc r 3.3 round her for 0.7 (60, big knock).
//   Super armour through every wind-up and swing; outside them only heavy blows rock her, and not twice running.
//   phase 2 (50%) roar, then 鬼太鼓・三連落とし: three leaping slams in a row (130/130/150, r 3.0/3.0/3.6, only the last
//               with a ring, to 11 m), 1.57 apart; each disc stops following 0.53 (the last 0.64) before she lands. Then she is
//               spent for 2.3.
//   Every shockwave ring is unblockable but shows for 0.6 inside its crater before it moves (see GirlBoss.shock).
import { PARRY_LEAD } from './enemies.js';
import { GirlBoss, V, angDiff, rand, clamp, ease, lerp } from './boss_girl.js';
import { DuelForms } from './duel_forms.js';
import { HozukiModel, PAL_HOZUKI, POSE_OFF as OFF } from '../char/boss_models.js';
import { buildLantern, disposeSet } from '../char/boss_gear.js';
import { FACE } from '../char/face_tex.js';
import { KnightAura } from '../fx/knight_aura.js';
import { OniThunder } from '../fx/oni_thunder.js';
import { BladeTrail } from '../fx/vfx.js';

const _a = V(), _b = V(), _c = V();
const UP = V(0, 1, 0);
const COL = [1.0, 0.4, 0.2], HOT = [3.0, 0.9, 0.35], GHOST = [0.9, 0.28, 0.1];
const BROKEN_T = 4.0;
const SWEEP_HIT = 0.18, SMASH_HIT = 0.14, SMASH_R = 2.6, SMASH_FWD = 2.15, LEAP_R = 3.0, SIG_R = 3.6, POUND_R = 2.1, POUND_BIG = 3.0, POUND_HIT = 0.7, LAN_R = 2.3, STOMP_R = 3.3, STOMP_T = 0.7, RUSH_V = 15, RING_V = 9;
// states with super armour (wind-ups and swings)
const ARMOUR = { sweepWind: 1, sweep: 1, spin: 1, smashWind: 1, smash: 1, leapWind: 1, leapAir: 1, leapLand: 1, pound: 1, summon: 1, rushWind: 1, rush: 1, stomp: 1, riftWind: 1, rift: 1, drums: 1 };
// 鬼囃子: strings on the beat of her drums. W = sweep (seconds of wind-up), S = the swing carried round into another pass
// (turning speed: 9.5 comes 0.66 after the last blow, 5.5 makes her hold it for 1.1), R = overhead smash (red; wind-up).
// Every white blow glints PARRY_LEAD before it lands; blows are 0.53 s or more apart, so each one wants its own answer.
const STRINGS = [
  [[['W', 0.9], ['R', 1.0]], [['W', 0.9], ['S', 6.0]]],
  [[['W', 0.8], ['S', 9.5], ['R', 0.85]], [['W', 0.8], ['R', 0.8], ['W', 0.7]], [['W', 0.8], ['S', 5.5], ['S', 9.5]]],
  [[['W', 0.7], ['S', 9.5], ['S', 5.2], ['R', 0.75]], [['R', 0.8], ['W', 0.65], ['S', 9.5], ['R', 0.75]], [['W', 0.7], ['R', 0.7], ['W', 0.6], ['S', 5.5]]],
];
const CALM = { idle: 1, flinch: 1, stagger: 1, broken: 1, sweepRec: 1, smashRec: 1, leapRec: 1, rushEnd: 1, spent: 1 };

export class HozukiBoss extends GirlBoss {
  constructor(G, x, z) {
    super(G, x, z, new HozukiModel(G.scene, { faceRes: 512 }), 'ホオズキ');
    this.forms = new DuelForms(this, 'oni');
    this.aura = new KnightAura(this);
    this.aura.u.uKColor.value.set(1.68,.15,.047);
    this.aura.u.uKGold.value.set(1.94,1.08,.278);
    this.aura.hz=.54;
    this.thunder=new OniThunder(this);
    this.lastBeat=-1;this.stepWeight=0;this.stepPhase=0;this.spinStep=0;this.spinGain=0;
    this.name = '近衛鬼姫 ホオズキ'; this.en = 'IMPERIAL ONI PRINCESS — HOZUKI';
    this.hp = this.maxHp = 11500 * G.diff.hp; this.poise = this.maxPoise = 300; this.poiseMul = 0.35;
    this.radius = 0.58; this.glow = COL; this.speed = 2.1; this.fx.col = [2.8, 1.1, 0.35];
    this.trail = new BladeTrail(PAL_HOZUKI.trail); this.trail.life = 0.2; G.vfx.addTrail(this.trail); this.trail.u.uAlpha.value = 0;
    this.cb = V(); this.ct = V(); this.swing = 0;
    this.lanterns = []; this.lanPool = []; this.allLan = [];
    this.tl = null; this.nAtk = 0; this.last = ''; this.rep = 0; this.hitNT = 0; this.flinchCD = 0; this.stompCD = 0; this.sigCD = 0; this.lanCD = 4; this.heat = 0; this.heatT = 0; this.jolt = 0;
    this.sig = 0; this.spinPlan = false; this.str = null; this.rift = []; this.clock = 0; this.drumI = 0; this.riftCD = 3;
    this.hits0 = G.player.stats.hitsTaken;
    this.anim.play('hzStand', { blend: 0 }); this.h.setExpression(FACE.smile);
    this.sync(0);
  }
  begin() {
    this.state = 'idle'; this.t = 0; this.hittable = true; this.targetable = true; this.cool = 1.4; this.gazeMode = 'player';
    this.immortal = true;   // she cannot be finished before her second wind (cleared in startPhase)
    this.hits0 = this.G.player.stats.hitsTaken;
    for (const l of this.lanterns) if (l.st === 'decor') l.st = 'leave';
    this.anim.play('hzStand', { blend: 0.4 }); this.h.setExpression(FACE.smile);
  }
  sync(dt) {
    super.sync(dt);
    this.m.clubWorld(this.cb, this.ct);
    this.aura.update(dt);this.thunder.update(dt);
    const u = this.trail.u.uAlpha;
    u.value += ((this.swing ? 1 : 0) - u.value) * Math.min(1, dt * 12);
    if (dt > 0) this.trail.push(this.cb, this.ct, this.G.time);
  }
  cuePoint(out) { return out.copy(this.cb).lerp(this.ct, 0.55); }
  face() { this.h.setExpression(this.phase ? FACE.battle : FACE.smile); }
  turnTo(yaw, rate, dt) { this.yaw += clamp(angDiff(this.yaw, yaw), -rate * dt, rate * dt); }
  // one of her drums sounds (they keep the time of everything she does)
  beat(v = 1) {
    const i = this.drumI = (this.drumI + 1) % 5;
    this.m.drums.hit(i, v); this.G.audio.sfx('hitHeavy', 0.3 + 0.25 * v, 0.4 + i * 0.035);
    this.lastBeat=this.clock;
    { const G = this.G, a=(i-2)*.62;
      _a.set(.66*Math.sin(a),.66*Math.cos(a),.08);
      this.m.drums.mesh.localToWorld(_a);
      G.vfx.flare(_a, 0.9 + 0.7 * v, [3, 2.2, 0.9], 0.1); G.vfx.sparks(_a, UP, Math.round(3 + 4 * v), { speed: 6, spread: 0.9, color: [3, 2.4, 1.0], size: 0.05, life: 0.3, grav: 4 }); }
  }
  dropTl() { if (this.tl) { this.untele(this.tl); this.tl = null; } }
  toIdle(cool) { this.set('idle'); this.cool = cool / ((1 + 0.2 * this.phase) * (this.G.diff.aggro || 1)); this.swing = 0; this.sig = 0; this.spinPlan = false; this.str = null; this.dmgMul = 1; this.anim.play('hzStand', { blend: 0.3 }); this.face(); }
  // ------------------------------------------------------------ being hit
  onHit(o) {
    const G = this.G, s = this.state;
    if (this.broken > 0 || s === 'phase' || s === 'dead' || s === 'wait') return;
    this.hitN++; this.hitNT = 2.6; this.jolt = 1;
    if (ARMOUR[s]) { _a.set(this.pos.x, this.pos.y + this.hitHeight, this.pos.z); G.vfx.sparks(_a, UP, 4, { speed: 5, color: [2.6, 1.8, 0.6], size: 0.05 }); return; }   // super armour
    if (s === 'stagger' || this.phase >= 2) return;
    if (o.heavy && this.flinchCD <= 0) {
      this.flinchCD = 2.2;
      const yaw = o.yaw !== undefined ? o.yaw : Math.atan2(this.pos.x - o.from.x, this.pos.z - o.from.z); this.vel.set(Math.sin(yaw) * 2.4, 0, Math.cos(yaw) * 2.4);
      this.set('flinch'); this.anim.play('hzFlinch', { blend: 0.03, force: true }); this.h.setExpression(FACE.hurt);
    }
  }
  onParried() {
    const G = this.G, big = this.state === 'sweep', more = this.str && this.str.length > 0;
    this.poise -= more ? 62 : big ? 110 : 75;
    if (this.poise <= 0) { this.anim.speed = 1; this.spinPlan = false; this.sig = 0; this.breakPoise(); return; }
    // in the middle of a string the club is knocked aside but she swings on: the next beat is already coming
    if (more) { _a.copy(this.cb).lerp(this.ct, 0.5); G.vfx.sparks(_a, UP, 10, { speed: 7, color: [2.6, 2.0, 1.0] }); return; }
    const yaw = this.dirP() + Math.PI; this.vel.set(Math.sin(yaw) * 5, 0, Math.cos(yaw) * 5);
    this.anim.speed = 1; this.spinPlan = false; this.sig = 0; this.str = null;
    this.dropTl(); this.cueT = 0; this.swing = 0;
    this.set('stagger'); this.anim.play('hzStagger', { blend: 0.05, force: true }); this.h.setExpression(FACE.hurt);
    G.cam.shake(0.4);
    if (!this.bark('parry1', 'おっ、受けよったな！ ……ええ腕になったやないか！', 2.8, { once: true, force: !G.hud.sayCur })) this.bark('parry', 'っとと……！', 1.4, { cd: 10 });
  }
  breakPoise() {
    const G = this.G;
    if (this.state === 'phase' || this.state === 'dead' || this.state === 'wait') { this.poise = Math.max(this.poise, 1); return; }
    this.broken = BROKEN_T; this.poise = this.maxPoise; this.hitN = 0; this.cueT = 0; this.swing = 0; this.sig = 0; this.spinPlan = false; this.str = null; this.dmgMul = 1; this.clearRift();
    this.dropTl(); this.m.lift = 0; this.hittable = true; this.anim.speed = 1;
    this.set('broken'); this.anim.play('hzDown', { blend: 0.12, force: true }); this.h.setExpression(FACE.hurt);
    _a.set(this.pos.x, this.pos.y + 1.3, this.pos.z);
    G.vfx.burst(_a, 34, { speed: 8, color: [2.6, 2.0, 1.0] }); G.vfx.flare(_a, 3.2, [2.8, 2.2, 1.2], 0.2);
    G.audio.sfx('break'); G.hud.toast('体勢崩し'); G.slowMo(0.35, 0.7); G.cam.shake(0.6);
    this.bark('broken', 'ぐっ……！ やるやないか、姫様……！', 2.6, { force: !G.hud.sayCur, cd: 8 });
  }
  clearAttack() {
    super.clearAttack(); this.thunder.clear(); this.tl = null; this.swing = 0; this.str = null; this.rift.length = 0;
    for (const l of this.lanterns) { l.L.mesh.visible = false; this.lanPool.push(l.L); }
    this.lanterns.length = 0;
  }
  // club head on the ground: dust, sparks, a thump
  slamFx(x, z, k = 1) {
    this.thunder.strike(x,z,k);
    const G = this.G, gy = G.stage.groundY;
    _a.set(x, gy + 0.06, z);
    G.vfx.ring(_a, 0.4, 3.6 * k, HOT, 0.4); G.vfx.burst(_a, Math.round(36 * k), { speed: 10 * k, color: [2.6, 1.0, 0.5] }); G.vfx.burst(_a, 16, { speed: 5, color: [1.2, 1.0, 0.9], life: 0.8 });
    G.vfx.flare(_b.set(x, gy + 0.4, z), 3.2 * k, [3, 1.4, 0.6], 0.14);
    for (let i = 1; i <= 4; i++) G.vfx.flare(_b.set(x, gy + 0.4 + i * 0.75 * k, z), (2.6 - i * 0.42) * k, [3, 1.2 - i * 0.12, 0.45], 0.1 + i * 0.035);      // (the column)
    G.vfx.sparks(_a, UP, Math.round(26 * k), { speed: 15 * k, spread: 0.28, color: [3, 1.5, 0.5], size: 0.08, life: 0.75, grav: 5 });
    G.vfx.burst(_a, 22, { speed: 3.2, color: [2.8, 0.9, 0.3], grav: -1.6, life: 1.3, size: 0.06, up: 1.6 });      // (embers that go on rising)
    if (k >= 0.9) this.skyBolt(x, z, [3, 2.3, 1.1], 0.24, 0.7, 3);
    G.audio.sfx('stomp', 0.95, 0.9); G.audio.sfx('koto', 0.5, 0.42); G.cam.shake(0.6 * k); G.post.u.uImpact.value = 1; G.impactT = 0.04;
  }
  // ------------------------------------------------------------ update
  update(dt) {
    const G = this.G, p = G.player, m = this.m, ph = this.phase, gy = G.stage.groundY, sp = 1 + 0.15 * ph;
    this.clock += dt; this.riftCD -= dt;
    this.t += dt; this.cool -= dt; this.barkT -= dt; this.flinchCD -= dt; this.stompCD -= dt; this.sigCD -= dt; this.lanCD -= dt;
    if (this.hitNT > 0) { this.hitNT -= dt; if (this.hitNT <= 0) this.hitN = 0; }
    const d = this.dist(), dirP = this.dirP();
    this.look = 0; this.heatT = ph >= 2 ? 0.75 : ph ? 0.4 : 0;
    const gate = ph === 0 ? 0.66 : ph === 1 ? 0.33 : -1;
    if (gate > 0 && this.alive && this.hp <= this.maxHp * gate && CALM[this.state] && !G.cinematic) { this.hp = this.maxHp * gate; this.startPhase(); }
    switch (this.state) {
      case 'wait': case 'dead': break;
      case 'idle': {
        this.look = 1;
        this.turnTo(dirP, 2.6, dt);
        const off = Math.abs(angDiff(this.yaw, dirP));
        if (d > 3.3 && off < 1.2) { const v = this.speed * (ph ? 1.25 : 1); this.move(dirP, v, dt); this.anim.play('hzWalk', { blend: 0.3, speed: v / 1.45 }); }
        else this.anim.play('hzStand', { blend: 0.35 });
        if (this.hitN >= 5 - ph && this.stompCD <= 0 && this.telesFree() >= 1) { this.startStomp(); break; }
        if (!this.said.q75 && this.hp < this.maxHp * 0.75) this.bark('q75', '昔はこの一振りで泣いとったのになあ。……嬉しいで、姫様！', 3.4, { once: true });
        if (this.cool <= 0) this.choose(d);
        break;
      }
      // ---- 横薙ぎ
      case 'sweepWind': {
        if (this.t < this.windDur - 0.25) this.turnTo(dirP, 4.2, dt);
        if (d > 2.9) this.move(this.yaw, 1.5, dt);
        if (this.t >= this.windDur) {
          this.set('sweep'); this.hitDone = 0; this.swing = 1; this.lunge = clamp(d - 2.5, 0, 1.6);
          this.anim.play('hzSweep', { blend: 0.03, force: true }); this.h.setExpression(FACE.shout); G.audio.sfx('swingHeavy', 1, 0.7);
        }
        break;
      }
      case 'sweep': {
        if (this.t < SWEEP_HIT && this.lunge > 0) this.move(this.yaw, this.lunge / SWEEP_HIT, dt);
        if (!this.hitDone && this.t >= SWEEP_HIT) {
          this.hitDone = 1;
          const res = this.strike(2.9, 1.95, 135, { knock: 11 }); this.beat(1);
          _a.set(this.pos.x, this.pos.y + 1.1, this.pos.z);
          G.vfx.arc(_a, UP, _b.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 2.5, [1.6, 0.5, 0.25], 0.26, 1.2); G.cam.shake(0.25);
          if (this.state !== 'sweep') break;
          if (res === 'hit') this.onLanded();
          if (this.str && this.str.length) { if (this.nextStep()) break; }
          else if (this.spinPlan && res !== 'parried') { this.set('spin'); this.spinRot = 0; this.spinN = this.hp < this.maxHp * 0.25 ? 2 : 1; this.spinCue = false; this.spinPrev = 7; this.spinEnd = 0; G.audio.sfx('swingHeavy', 0.9, 0.55); break; }
        }
        if (this.t >= 0.6) { this.set('sweepRec'); this.swing = 0; this.anim.play('hzSweepRec', { blend: 0.08, force: true }); this.face(); }
        break;
      }
      case 'spin': {
        // the swing carries her right round: the clip is held with the club out to her left while her whole body turns
        if (this.anim.time >= 0.27) this.anim.speed = 0;
        const W = this.spinW || 9.5;
        this.yaw += W * dt; this.spinRot += W * dt;
        if (d > 2.4) this.move(dirP, 2.6, dt);
        const ca = Math.atan2(this.ct.x - this.cb.x, this.ct.z - this.cb.z);
        const rem = ((dirP - ca) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);   // how far the club still has to come round
        if (this.spinEnd > 0) { this.spinEnd -= dt; if (this.spinEnd <= 0) { if (this.str && this.str.length && this.nextStep()) break; this.anim.speed = 1; this.spinW = 0; this.set('sweepRec'); this.swing = 0; this.anim.play('hzSweepRec', { blend: 0.2, force: true }); this.face(); } break; }
        if (!this.spinCue && this.spinRot > 1.2 && rem / W <= PARRY_LEAD) { this.spinCue = true; this.cueParry(1e-3, Math.max(0.12, rem / W)); }
        if (this.spinRot > 1.5 && rem > this.spinPrev + 3) {   // it has just swept past the player
          const res = this.strike(3.1, 9, 105, { knock: 10 }); this.beat(1);
          _a.set(this.pos.x, this.pos.y + 1.1, this.pos.z); G.vfx.arc(_a, UP, _b.set(Math.sin(dirP), 0, Math.cos(dirP)), 2.5, [1.6, 0.5, 0.25], 0.26, 1.2);
          if (this.state !== 'spin') break;
          if (res === 'hit') this.onLanded();
          this.spinN--; this.spinCue = false; this.spinRot = 1.3;
          if (this.spinN <= 0) this.spinEnd = 0.08; else G.audio.sfx('swingHeavy', 0.9, 0.55);
        }
        this.spinPrev = rem;
        break;
      }
      case 'sweepRec': { if (this.t >= 0.75) this.toIdle(rand(0.45, 0.8)); break; }
      // ---- 兜割り
      case 'smashWind': {
        this.heatT = 1;
        if (this.t < this.windDur - 0.3) { this.turnTo(dirP, 3.6, dt); if (d > 2.5) this.move(this.yaw, 1.7, dt); }
        if (this.tl) { this.tl.x = this.pos.x + Math.sin(this.yaw) * SMASH_FWD; this.tl.y = this.pos.z + Math.cos(this.yaw) * SMASH_FWD; this.tl.w = this.t / (this.windDur + SMASH_HIT); }
        if (Math.random() < dt * 40) G.vfx.glow(this.ct, 0.16, [2.6, 0.4, 0.2], 0.25, 0.6);
        if (this.t >= this.windDur) { this.set('smash'); this.hitDone = 0; this.swing = 1; this.anim.play('hzSmash', { blend: 0.02, force: true }); this.h.setExpression(FACE.shout); G.audio.sfx('swingHeavy', 1, 0.6); }
        break;
      }
      case 'smash': {
        this.heatT = 1;
        if (!this.hitDone && this.t >= SMASH_HIT) {
          this.hitDone = 1; this.swing = 0;
          const x = this.tl ? this.tl.x : this.pos.x + Math.sin(this.yaw) * SMASH_FWD, z = this.tl ? this.tl.y : this.pos.z + Math.cos(this.yaw) * SMASH_FWD;
          this.dropTl(); this.slamFx(x, z, 1); this.beat(1.4);
          if (!this.str || !this.str.length) this.shock(x, z, SMASH_R, 9.5, RING_V, 70);   // inside a string only the last blow sends a wave
          if (this.blast(x, z, SMASH_R, 160, 12) === 'hit') this.onLanded();
        } else if (this.tl) this.tl.w = Math.min(1, (this.windDur + this.t) / (this.windDur + SMASH_HIT));
        if (this.hitDone && this.t >= 0.34 && this.str && this.str.length && this.nextStep()) break;
        if (this.t >= 0.7) { this.set('smashRec'); this.anim.play('hzSmashRec', { blend: 0.1, force: true }); this.face(); }
        break;
      }
      case 'smashRec': { if (this.t >= 0.7) this.toIdle(rand(0.45, 0.8)); break; }
      // ---- 地割れ: the club comes down and a crack runs out along the ground, disc after disc
      case 'riftWind': {
        this.heatT = 1;
        if (this.t < 0.2) this.turnTo(dirP, 9, dt);
        while (this.riftN < 5 && this.t >= 0.2 + this.riftN * 0.1) {
          const sd = 1.7 + this.riftN * 2.25, x = this.pos.x + Math.sin(this.yaw) * sd, z = this.pos.z + Math.cos(this.yaw) * sd, i = this.riftN++;
          if (Math.hypot(x - G.stage.cx, z - G.stage.cz) > G.stage.arena - 0.5) continue;
          const tl = this.tele(x, z, 1.55);
          if (tl) this.rift.push({ tl, x, z, t0: this.clock, at: this.clock + (this.windDur - this.t) + SMASH_HIT + 0.1 + i * 0.12 });
        }
        if (Math.random() < dt * 40) G.vfx.glow(this.ct, 0.16, [2.6, 0.4, 0.2], 0.25, 0.6);
        if (this.t >= this.windDur) { this.set('rift'); this.hitDone = 0; this.swing = 1; this.anim.play('hzSmash', { blend: 0.02, force: true }); this.h.setExpression(FACE.shout); G.audio.sfx('swingHeavy', 1, 0.6); }
        break;
      }
      case 'rift': {
        this.heatT = 1;
        if (!this.hitDone && this.t >= SMASH_HIT) { this.hitDone = 1; this.swing = 0; this.beat(1.4); G.cam.shake(0.5); G.audio.sfx('stomp', 0.9, 0.9); }
        if (this.t >= 0.75) { this.set('smashRec'); this.anim.play('hzSmashRec', { blend: 0.1, force: true }); this.face(); }
        break;
      }
      // ---- 雷太鼓・乱れ打ち (last phase): every drum beat sends a wave out from her; then the stamp
      case 'drums': {
        this.heatT = 1; this.turnTo(dirP, 2, dt);
        this.dT -= dt;
        if (this.dn < 5 && this.dT <= 0) {
          this.dn++; this.dT = this.dn === 3 ? 0.55 : this.dn === 5 ? 0.9 : 1.0;   // the third and fourth come close together
          this.beat(1.6); for (let i = 0; i < 5; i++) m.drums.hit(i, 0.7);
          this.thunder.strike(this.pos.x,this.pos.z,.81);
          this.shock(this.pos.x, this.pos.z, 1.3, 12, RING_V, 62);
          _a.set(this.pos.x, gy + 1.3, this.pos.z); G.vfx.burst(_a, 16, { speed: 7, color: [2.8, 0.9, 0.4], grav: 0, life: 0.5 }); G.cam.shake(0.3);
        }
        if (this.dn >= 5 && this.dT <= 0) { this.dmgMul = 1; this.stompCD = 0; this.startStomp(4.2, 0.9, 95); this.afterStomp = 1.5; }
        break;
      }
      case 'spent': { if (this.t >= this.spentT) this.toIdle(0.3); break; }
      // ---- 鬼落とし (and, three in a row, the signature)
      case 'leapWind': {
        this.heatT = 1; this.turnTo(dirP, 6, dt);
        this.lx = p.pos.x; this.lz = p.pos.z;
        if (this.tl) { this.tl.x = this.lx; this.tl.y = this.lz; this.tl.w = this.t / (this.windDur + this.airDur); }
        if (this.t >= this.windDur) {
          this.set('leapAir'); this.hittable = false; this.landing = false; this.from = this.pos.clone();
          this.anim.play('hzLeapAir', { blend: 0.06, force: true }); this.h.setExpression(FACE.shout);
          G.audio.sfx('dodge', 1, 0.6); _a.set(this.pos.x, gy + 0.06, this.pos.z); G.vfx.ring(_a, 0.3, 2.6, [2.2, 1.2, 0.8], 0.35);
        }
        break;
      }
      case 'leapAir': {
        this.heatT = 1;
        const k = Math.min(1, this.t / this.airDur), tl = this.tl;
        // the disc follows the player until she starts to come down
        if (k < this.lockK) { this.lx += (p.pos.x - this.lx) * Math.min(1, dt * 8); this.lz += (p.pos.z - this.lz) * Math.min(1, dt * 8); }
        const tx = this.lx, tz = this.lz;
        if (tl) { tl.x = tx; tl.y = tz; }
        let dx = tx - this.from.x, dz = tz - this.from.z; const L = Math.hypot(dx, dz) || 1;
        // she lands short of the mark so that the club comes down on it
        const sx = tx - dx / L * Math.min(L, 2.0), sz = tz - dz / L * Math.min(L, 2.0);
        const e = k * (2 - k);
        this.pos.x = lerp(this.from.x, sx, e); this.pos.z = lerp(this.from.z, sz, e);
        if (L > 0.5) this.turnTo(Math.atan2(dx, dz), 9, dt);
        m.lift = this.airH * 4 * k * (1 - k);
        if (tl) tl.w = Math.min(1, (this.windDur + this.t) / (this.windDur + this.airDur));
        if (!this.landing && this.t >= this.airDur - 0.1) { this.landing = true; this.swing = 1; this.anim.play('hzLeapLand', { blend: 0.02, force: true }); G.audio.sfx('swingHeavy', 1, 0.55); }
        if (k >= 1) {
          m.lift = 0; this.hittable = true; this.swing = 0;
          const last = this.sig === 3, R = last ? SIG_R : LEAP_R;
          this.dropTl(); this.slamFx(tx, tz, last ? 1.5 : 1.15);
          if (!this.sig || last) this.shock(tx, tz, R, last ? 11 : 8, RING_V, 60);   // of the three drums only the last sends a wave out
          this.beat(1.4);
          if (this.lDisc && this.blast(tx, tz, R, last ? 165 : this.sig ? 140 : 150, 12) === 'hit') this.onLanded();
          this.set('leapLand');
        }
        break;
      }
      case 'leapLand': {
        if (this.sig && this.sig < 3) { if (this.t >= 0.34) { this.sig++; this.startLeap(); } break; }
        if (this.t >= (this.sig ? 1.2 : 0.7)) {
          if (this.sig) this.bark('spent', 'ふぅ……ええ汗かいたわ。', 2.2, { cd: 6 });
          this.sig = 0; this.set('leapRec'); this.anim.play('hzLeapRec', { blend: 0.1, force: true }); this.face();
        }
        break;
      }
      case 'leapRec': { if (this.t >= 0.75) this.toIdle(rand(0.4, 0.7)); break; }
      // ---- 地鳴らし
      case 'pound': {
        this.heatT = 1;
        const k = Math.min(1, this.t / (this.pHit * 0.75)), e = ease(k), tl = this.tl;
        this.pos.x = lerp(this.pFrom.x, this.pTo.x, e); this.pos.z = lerp(this.pFrom.z, this.pTo.z, e);
        if (tl) { this.turnTo(Math.atan2(tl.x - this.pos.x, tl.y - this.pos.z), 7, dt); tl.w = Math.min(1, this.t / this.pHit); }
        if (!this.hitDone && this.t >= this.pHit) {
          this.hitDone = 1; this.swing = 0;
          const big = this.pBig, x = this.pX, z = this.pZ;
          this.dropTl(); this.slamFx(x, z, big ? 1.2 : 0.8); this.beat(big ? 1.4 : 1);
          if (big) this.shock(x, z, POUND_BIG, 8, RING_V, 60);
          if (this.blast(x, z, big ? POUND_BIG : POUND_R, big ? 140 : 110, 10) === 'hit') this.onLanded();
        }
        if (this.t >= this.pEnd) { this.pn++; if (this.pn < this.pTot) this.beginPound(); else { this.set('smashRec'); this.t = -0.3; this.anim.play('hzSmashRec', { blend: 0.1, force: true }); this.face(); } }
        break;
      }
      // ---- 提灯花火
      case 'summon': {
        this.turnTo(dirP, 1.5, dt);
        if (!this.sumDone && this.t >= 0.42) { this.sumDone = true; this.spawnLanterns(); }
        if (this.t >= 1.5) this.toIdle(0.35);
        break;
      }
      // ---- ぶちかまし
      case 'rushWind': {
        const W = this.windDur;
        if (!this.rushLock) this.turnTo(dirP, 5, dt);
        _a.set(this.pos.x, gy + 0.08, this.pos.z); _b.set(this.pos.x + Math.sin(this.yaw) * 12, gy + 0.08, this.pos.z + Math.cos(this.yaw) * 12);
        G.vfx.beam(_a, _b, 0.25 + this.t * 1.1, [2.2, 1.7, 0.9], 0.3 + 0.25 * Math.sin(this.t * 40));
        if (!this.rushLock && this.t >= W - 0.22) {
          this.rushLock = true; this.yaw = dirP;
          const tot = (W - this.t) + Math.max(0, (d - 1.75) / RUSH_V);
          this.cueParry(Math.max(1e-3, tot - PARRY_LEAD), Math.min(PARRY_LEAD, tot));
        }
        if (this.t >= W) {
          this.set('rush'); this.hitDone = 0; this.ghT = 0;
          const st = G.stage; let room = 13;
          for (let s = 13; s > 0; s -= 0.5) { if (Math.hypot(this.pos.x + Math.sin(this.yaw) * s - st.cx, this.pos.z + Math.cos(this.yaw) * s - st.cz) <= st.arena - 1.2) { room = s; break; } room = 0; }
          this.rushLeft = room;
          this.anim.play('hzRush', { blend: 0.08, force: true, speed: 1.3 }); this.h.setExpression(FACE.shout); G.audio.sfx('skill', 0.9, 0.6);
        }
        break;
      }
      case 'rush': {
        const step = Math.min(this.rushLeft, RUSH_V * dt);
        this.pos.x += Math.sin(this.yaw) * step; this.pos.z += Math.cos(this.yaw) * step; this.rushLeft -= step;
        this.ghT -= dt; if (this.ghT <= 0) { this.ghT = 0.08; this.h.spawnGhost(0.3, GHOST, 0.6); }
        if (Math.random() < dt * 50) { _a.set(this.pos.x, gy + 0.05, this.pos.z); G.vfx.sparks(_a, UP, 2, { speed: 4, color: [2.2, 1.4, 0.8], size: 0.06, life: 0.3 }); }
        if (!this.hitDone && this.hitDist() < 1.8 && Math.abs(angDiff(this.yaw, this.hitDirP())) < 1.3) {
          this.hitDone = 1;
          const res = this.strike(2.2, 1.5, 125, { knock: 14 });
          if (this.state !== 'rush') break;
          if (res === 'hit') this.onLanded();
          if (res === 'hit' || res === 'blocked') this.rushLeft = Math.min(this.rushLeft, 2.5);
        }
        if (this.rushLeft <= 1e-3 || this.t > 1.1) { this.set('rushEnd'); this.vel.set(Math.sin(this.yaw) * 5, 0, Math.cos(this.yaw) * 5); this.anim.play('hzRushEnd', { blend: 0.06, force: true }); this.face(); }
        break;
      }
      case 'rushEnd': { if (this.t >= 0.75) this.toIdle(rand(0.4, 0.7)); break; }
      // ---- 四股
      case 'stomp': {
        this.heatT = 1;
        if (this.tl) this.tl.w = Math.min(1, this.t / this.stT);
        if (!this.hitDone && this.t >= this.stT) {
          this.hitDone = 1; this.dropTl(); this.beat(1.4);this.thunder.strike(this.pos.x,this.pos.z,1.38);
          _a.set(this.pos.x, gy + 0.06, this.pos.z);
          G.vfx.ring(_a, 0.4, this.stR * 1.15, HOT, 0.35); G.vfx.burst(_a, 30, { speed: 9, color: [2.6, 1.0, 0.5] });
          G.audio.sfx('stomp', 1, 0.8); G.cam.shake(0.5);
          if (this.stDisc) this.blast(this.pos.x, this.pos.z, this.stR, this.stD, 15);
        }
        if (this.t >= this.stT + 0.45) { if (this.afterStomp) { this.spentT = this.afterStomp; this.afterStomp = 0; this.set('spent'); this.anim.play('hzLeapRec', { blend: 0.2, force: true }); this.face(); this.bark('spent', 'ふぅ……ええ汗かいたわ。', 2.2, { cd: 6 }); } else this.toIdle(0.5); }
        break;
      }
      // ---- reactions
      case 'flinch': { if (this.t >= 0.4) { this.set('idle'); this.cool = Math.max(this.cool, 0.2); this.face(); } break; }
      case 'stagger': { if (this.t >= 1.6) this.toIdle(0.5); break; }
      case 'broken': {
        this.broken -= dt;
        if (this.t > 0.9 && this.anim.name === 'hzDown') this.anim.play('hzDownIdle', { blend: 0.2 });
        if (Math.random() < dt * 12) { _a.set(this.pos.x + rand(-0.3, 0.3), this.pos.y + rand(0.5, 1.3), this.pos.z + rand(-0.3, 0.3)); G.vfx.sparks(_a, UP, 2, { speed: 3, color: [2.6, 2.0, 0.8], size: 0.05 }); }
        if (this.broken <= 0) { this.broken = 0; this.hitN = 0; if (d < 3.6 && this.telesFree() >= 1) { this.stompCD = 0; this.startStomp(); } else this.toIdle(0.6); }
        break;
      }
      case 'phase': {
        this.heatT = 1;
        if (this.t < 0.5) this.turnTo(dirP, 7, dt);
        if (!this.roared && this.t >= 0.56) {
          this.roared = true; this.thunder.strike(this.pos.x,this.pos.z,1.31); this.h.setExpression(FACE.shout);
          this.form(this.phase, this.phase >= 2 ? '鬼神' : '鬼火');      // the roar is her change (a14)
          _a.set(this.pos.x, gy + 0.08, this.pos.z);
          G.vfx.ring(_a, 0.5, 9, HOT, 0.8); G.vfx.ring(_a, 0.3, 5, [3, 2.2, 1.4], 0.5); G.vfx.burst(_b.set(this.pos.x, gy + 1.2, this.pos.z), 60, { speed: 10, color: [2.8, 0.9, 0.4], grav: 0, life: 0.9 });
          G.audio.sfx('bigExplode', 0.6); G.audio.sfx('koto', 0.8, 0.35); G.cam.shake(0.9); G.post.u.uFlash.value.set(1, 0.4, 0.2, 0.3);
          if (d < 5) { const a = dirP; p.vel.set(Math.sin(a) * 11, 0, Math.cos(a) * 11); }   // the roar shoves her back (no damage)
          this.bark('phase' + this.phase, this.phase >= 2 ? '——あかん、もう止まらへん！ 鬼の太鼓、最後まで聴いていき、姫様！！' : 'はっはっは！ ええやないか姫様、血ぃが騒いできたわ！ ——ほな、祭りの本番や！', 4.0, { force: true });
        }
        if (this.t >= 1.9) { this.hittable = true; if (this.phase >= 2) this.startDrums(); else this.startSig(); }
        break;
      }
      default: break;
    }
    this.tickLanterns(dt); this.tickRift(); this.tickRings(dt);
    this.physics(dt);
    // the club glows red-hot through every blow that cannot be blocked (and smoulders once she is roused)
    this.heat += (this.heatT - this.heat) * Math.min(1, dt * 6); m.setHeat(this.heat);
    const A = this.anim.add; A.fill(0);
    this.footwork(A,dt,d);
    // Lift the back heel after take-off, then absorb the landing through
    // the hips and let the shoulder follow instead of ending on the floor.
    if(this.state==='leapAir'){
      const k=Math.min(1,this.t/this.airDur), rise=Math.sin(k*Math.PI)**2;
      A[OFF.rf+1]+=.134*rise; A[OFF.rf+2]-=.078*rise; A[OFF.rfr]+=24*rise;
      A[OFF.lf+1]+=.05*rise; A[OFF.hipR+1]-=11*rise;
      A[OFF.chest+1]+=15*rise; A[OFF.head+1]-=4*rise;
    }
    const land=this.state==='leapLand'||this.state==='rushEnd';
    if(land && this.t<.48){
      const f=Math.min(1,this.t/.48),v=Math.sin(Math.PI*f)*Math.exp(-4.2*f);
      A[OFF.hip+1]-=v*.189; A[OFF.spine]+=v*14; A[OFF.head]-=v*9;
      if(dt>0&&this.t<.105&&this.t+dt>=.105){
        _a.set(this.pos.x,this.pos.y+.06,this.pos.z);
        G.vfx.ring(_a,.16,1.32,[1.56,.47,.11],.34);
      }
    }
    if (this.jolt > 0) { this.jolt = Math.max(0, this.jolt - dt * 7); A[OFF.chest] -= this.jolt * 3.5; A[OFF.head] += this.jolt * 3; }
    this.sync(dt);
    this.tickCue(dt);
    if (this.alive && this.state !== 'wait') G.hud.setBoss(this.hp / this.maxHp, this.broken > 0 ? this.broken / BROKEN_T : this.poise / this.maxPoise);
  }
  // While the club extends through its arc, weight transfers across the toes.
  // All offsets are in model space. The hit clock and root remain authoritative.
  footwork(A,dt,d){
    const s=this.state,t=this.t, {sin,cos,PI}=Math;
    const step=s==='sweepWind'&&d>2.9?1.5:s==='smashWind'&&d>2.5&&t<this.windDur-.3?1.7:0;
    const spin=s==='spin',run=s==='rush';
    this.stepWeight+=((step?1:0)-this.stepWeight)*(1-Math.exp(-dt*22));
    this.stepPhase+=dt*step*PI/.411;
    // spinRot resets at each hit for the parry window. The feet keep turning
    // continuously across that boundary, and settle as the arm recovers.
    if(spin)this.spinStep+=dt*(this.spinW||9.5);
    else if(this.spinGain<.01)this.spinStep=0;
    this.spinGain+=((spin?1:0)-this.spinGain)*(1-Math.exp(-dt*21));
    const pivot=spin||this.spinGain>Math.max(.01,this.stepWeight);
    const ph=pivot?this.spinStep:run?t*21:this.stepPhase;
    const w=pivot?this.spinGain:run?Math.min(1,t*10):this.stepWeight;
    if(w>.001){
      for(const side of [-1,1]){
        const foot=side>0?OFF.lf:OFF.rf,rot=side>0?OFF.lfr:OFF.rfr;
        const lift=Math.max(0,sin(ph)*side);
        A[foot+1]+=(pivot?.124:run?.118:.085)*lift*w;
        A[foot+2]-=(pivot?.128:run?.171:.176)*cos(ph)*side*w;
        A[rot]+=lift*(pivot?25:16)*w;
        if(pivot)A[rot+1]+=16*cos(ph)*side*w;
      }
      A[OFF.hip]+=.046*sin(ph)*w;
      A[OFF.hip+1]-=(.024+.024*cos(2*ph))*w;
      A[OFF.hipR+1]+=cos(ph)*w*(pivot?19:8);
      A[OFF.chest+1]-=cos(ph-.38)*w*(pivot?12:6);
      A[OFF.head+2]+=sin(ph)*w*4;
    }
    if(s.endsWith('Wind')){
      const u=Math.min(1,t/this.windDur),k=sin(PI*u)**2,coil=s==='sweepWind'?-1:1;
      A[OFF.hip+1]-=.069*k;A[OFF.spine]+=9*k;A[OFF.head]-=6*k;
      A[OFF.hipR+1]+=8*coil*k;A[OFF.chest+1]-=15*coil*k;
    }
    if(pivot){
      A[OFF.spine]+=w*(7+5*sin(ph));
      A[OFF.chest+2]-=w*11*sin(ph-.68);
      A[OFF.rh+1]+=.128*w*sin(ph-.68);
      A[OFF.head+1]+=w*14;
    }
    const hit=s==='smash'||s==='rift'?SMASH_HIT:s==='pound'?this.pHit:s==='stomp'?this.stT:s==='sweep'?SWEEP_HIT:s==='drums'?t+this.lastBeat-this.clock:s==='phase'?.56:null;
    if(hit!==null && t>=hit){
      const f=t-hit,k=sin(f*16)*Math.exp(-7*f),e=sin(f*12)*Math.exp(-6*f);
      A[OFF.hip+1]-=.123*k;A[OFF.spine]+=14*k;
      A[OFF.chest]+=9*e;A[OFF.head]-=13*e;
      A[OFF.clavL+2]+=12*k;A[OFF.clavR+2]-=12*k;
      if(s==='drums'){
        A[OFF.chest+1]+=(this.dn%2?1:-1)*21*e;
        A[OFF.lh+1]+=.13*e;
      }
    }
  }
  onLanded() { this.bark('land', (this.said.land || 0) % 2 ? 'まだ立てるか？ 立てるんやったら、来い！' : 'どないした姫様、足が止まっとるで！', 2.6, { cd: 12 }); }
  choose(d) {
    const ph = this.phase, free = this.telesFree(), n = ph ? 5 : 3;
    this.nAtk++;
    if (ph && this.sigCD <= 0 && free >= 2 && this.nAtk > 2) { if (ph >= 2 && this.lanterns.length === 0) { this.sigCD = 34 / (this.G.diff.aggro || 1); this.startDrums(); } else this.startSig(); return; }
    const opts = [];
    if (d < 4.8) { opts.push(['sweep', this.nAtk === 1 ? 50 : ph ? 1 : 2.4]); if (free >= 1) { opts.push(['string', ph ? 4.2 : 2.6]); opts.push(['smash', 1.4]); opts.push(['pound', 1.6]); } }
    else if (d < 9) { if (free >= 1) opts.push(['leap', 2.4]); opts.push(['rush', 1.8]); if (d < 5.8 && free >= 1) opts.push(['string', 1.6]); if (free >= 5 && this.riftCD <= 0) opts.push(['rift', 2.2]); }
    else { opts.push(['rush', 2.4]); if (free >= 1) opts.push(['leap', 2.2]); if (free >= 5 && this.riftCD <= 0) opts.push(['rift', 1.8]); }
    if (d > 3.5 && this.lanterns.length === 0 && this.lanCD <= 0 && free >= n + 1) opts.push(['lantern', d > 7 ? 2.2 : 1.4]);
    if (!opts.length) { this.cool = 0.3; return; }
    let tot = 0;
    for (const o of opts) { if (o[0] === this.last) o[1] *= this.rep >= 1 ? 0.15 : 0.55; tot += o[1]; }
    let r = Math.random() * tot, pick = opts[0][0];
    for (const o of opts) { r -= o[1]; if (r <= 0) { pick = o[0]; break; } }
    this.rep = pick === this.last ? this.rep + 1 : 0; this.last = pick;
    if (pick === 'sweep') this.startSweep(); else if (pick === 'string') this.startString(); else if (pick === 'rift') this.startRift(); else if (pick === 'smash') this.startSmash(); else if (pick === 'pound') this.startPound();
    else if (pick === 'leap') this.startLeap(); else if (pick === 'rush') this.startRush(); else this.startSummon();
  }
  // the next blow of a string (false when it is over)
  nextStep() {
    const st = this.str && this.str.shift();
    if (!st) { this.str = null; return false; }
    this.anim.speed = 1;
    if (st[0] === 'W') this.startSweep(st[1]);
    else if (st[0] === 'R') this.startSmash(st[1]);
    else {
      if (this.state === 'spin') { this.spinW = st[1]; this.spinN = 1; this.spinCue = false; this.spinRot = 1.3; this.spinEnd = 0; this.G.audio.sfx('swingHeavy', 0.9, 0.55); }
      else { this.set('spin'); this.spinW = st[1]; this.spinRot = 0; this.spinN = 1; this.spinCue = false; this.spinPrev = 7; this.spinEnd = 0; this.swing = 1; this.G.audio.sfx('swingHeavy', 0.9, 0.55); }
      this.beat(0.6);
    }
    return true;
  }
  startString() {
    const L = STRINGS[Math.min(2, this.phase)], sp = 1 + 0.1 * this.phase;
    this.strI = ((this.strI === undefined ? Math.floor(Math.random() * L.length) : this.strI) + 1) % L.length;
    this.str = L[this.strI].map((q) => [q[0], q[0] === 'S' ? q[1] : q[1] / sp]);
    this.nextStep();
    if (!this.bark('str1', '太鼓の拍子、よう聴きや！', 2.4, { once: true })) this.bark('str', 'そぉれ、そぉれ！', 1.6, { cd: 16 });
  }
  startRift() {
    const G = this.G, sp = 1 + 0.15 * this.phase;
    this.set('riftWind'); this.windDur = 0.9 / sp; this.riftN = 0; this.riftCD = 9 / (G.diff.aggro || 1);
    this.anim.play('hzSmashWind', { blend: 0.12, force: true, speed: 1.0 / this.windDur }); this.h.setExpression(FACE.battle);
    G.audio.sfx('warn', 0.8, 0.6); G.vfx.flare(this.ct, 2.6, [3, 0.3, 0.3], 0.22); this.beat(1);
    this.bark('rift', '地ぃごと割ったる！', 1.8, { cd: 14 });
  }
  clearRift() { for (const q of this.rift) this.untele(q.tl); this.rift.length = 0; }
  tickRift() {
    const G = this.G, gy = G.stage.groundY;
    for (let i = this.rift.length - 1; i >= 0; i--) {
      const q = this.rift[i];
      q.tl.w = Math.min(1, (this.clock - q.t0) / (q.at - q.t0));
      if (this.clock >= q.at) {
        this.untele(q.tl); this.rift.splice(i, 1); this.thunder.strike(q.x,q.z,.91);
        _a.set(q.x, gy + 0.06, q.z);
        G.vfx.burst(_a, 22, { speed: 9, color: [2.6, 1.0, 0.5] }); G.vfx.flare(_b.set(q.x, gy + 0.6, q.z), 2.6, [3, 1.2, 0.5], 0.14); G.vfx.ring(_a, 0.3, 1.8, HOT, 0.3);
        G.vfx.beam(_a, _b.set(q.x, gy + 3.2, q.z), 0.5, [3, 0.9, 0.35], 0.9);
        G.audio.sfx('explode', 0.45, 0.8); G.cam.shake(0.2);
        this.blast(q.x, q.z, 1.55, 100, 9);
      }
    }
  }
  startDrums() {
    const G = this.G;
    this.set('drums'); this.dn = 0; this.dT = 0.9; this.dmgMul = 0.5; this.swing = 0; this.sigCD = 34 / (G.diff.aggro || 1);
    this.anim.play('hzPlant', { blend: 0.3, force: true }); this.h.setExpression(FACE.shout);
    G.hud.toast('雷太鼓・乱れ打ち'); G.audio.sfx('ultStart', 0.5, 0.8);
    for (let i = 0; i < 5; i++) this.m.drums.hit(i, 1);
    { const st = G.stage; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; this.skyBolt(st.cx + Math.sin(a) * 8.5, st.cz + Math.cos(a) * 8.5, [3, 2.3, 1.1], 0.3 + i * 0.05, 0.9, 4); } G.audio.sfx('zap', 0.5, 0.7); this.kick(1, [3, 2.2, 1.0]); }
  }
  startSweep(wind) {
    const G = this.G, sp = 1 + 0.15 * this.phase;
    this.set('sweepWind'); this.windDur = wind || 0.9 / sp; this.spinPlan = !this.str && this.phase > 0 && Math.random() < 0.5; this.spinW = 0; this.beat(0.7);
    this.anim.play('hzSweepWind', { blend: 0.12, force: true, speed: 0.9 / this.windDur }); this.h.setExpression(FACE.battle);
    G.audio.sfx('warn', 0.6, 0.8); G.vfx.flare(this.ct, 1.8, [3, 1.8, 0.6], 0.22);
    this.cueParry(this.windDur + SWEEP_HIT - PARRY_LEAD);
  }
  startSmash(wind) {
    const G = this.G, sp = 1 + 0.15 * this.phase;
    this.set('smashWind'); this.windDur = wind || 1.0 / sp; this.swing = 0; this.beat(0.7);
    this.anim.play('hzSmashWind', { blend: 0.12, force: true, speed: 1.0 / this.windDur }); this.h.setExpression(FACE.battle);
    G.audio.sfx('warn', 0.8, 0.7); G.vfx.flare(this.ct, 2.6, [3, 0.3, 0.3], 0.22);
    this.tl = this.tele(this.pos.x + Math.sin(this.yaw) * SMASH_FWD, this.pos.z + Math.cos(this.yaw) * SMASH_FWD, SMASH_R);
  }
  startLeap() {
    const G = this.G, p = G.player, sp = 1 + 0.15 * this.phase, sig = this.sig;
    this.beat(0.7);
    this.set('leapWind'); this.windDur = (sig ? 0.38 : 0.5 / sp); this.airDur = sig ? 0.85 : 1.0; this.airH = sig === 3 ? 5.2 : 4.2;
    this.lockK = sig === 3 ? 0.25 : sig ? 0.38 : 0.5;   // the disc stops following 0.5 (0.53, 0.64) before she lands: time to run out of it
    this.anim.play('hzLeapWind', { blend: 0.12, force: true, speed: 0.5 / this.windDur }); this.h.setExpression(FACE.battle);
    G.audio.sfx('warn', 0.8, 0.6); G.vfx.flare(this.ct, 2.4, [3, 0.3, 0.3], 0.22);
    this.tl = this.tele(p.pos.x, p.pos.z, sig === 3 ? SIG_R : LEAP_R);
    this.lx = p.pos.x; this.lz = p.pos.z; this.lDisc = !!this.tl;
  }
  startPound() { this.set('pound'); this.pn = 0; this.pTot = this.phase ? 3 : 2; this.beginPound(); this.bark('pound', 'そぉれ、地鳴らしや！', 1.8, { cd: 14 }); }
  beginPound() {
    const G = this.G, p = G.player;
    this.t = 0; this.hitDone = 0; this.swing = 1; this.pBig = this.phase > 0 && this.pn === this.pTot - 1;
    const spd = this.phase && this.pn && !this.pBig ? 1.2 : 1;   // the first beat and the big last one are given their full wind-up
    this.anim.play('hzPound', { blend: this.pn ? 0.06 : 0.16, force: true, speed: spd });
    this.pHit = POUND_HIT / spd; this.pEnd = 0.95 / spd;
    // on the player, but no further than one hop will carry her
    let dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const reach = Math.min(L, SMASH_FWD + 1.6);
    this.pX = this.pos.x + dx * reach; this.pZ = this.pos.z + dz * reach;
    this.pFrom = this.pos.clone(); this.pTo = V(this.pX - dx * SMASH_FWD, this.pos.y, this.pZ - dz * SMASH_FWD);
    if (L < SMASH_FWD) { this.pTo.copy(this.pos); this.pX = this.pos.x + dx * SMASH_FWD; this.pZ = this.pos.z + dz * SMASH_FWD; }
    this.dropTl(); this.tl = this.tele(this.pX, this.pZ, this.pBig ? POUND_BIG : POUND_R);
    G.audio.sfx('warn', 0.5, 0.75);
  }
  startSummon() {
    this.set('summon'); this.sumDone = false; this.lanCD = (this.phase ? 13 : 16) / (this.G.diff.aggro || 1);
    this.anim.play('hzSummon', { blend: 0.15, force: true }); this.h.setExpression(FACE.grin);
    this.G.audio.sfx('charge', 0.6, 0.8);
    if (!this.bark('lan1', '提灯や、きれいやろ？ ……触ったら弾けるけどな！', 3.0, { once: true })) this.bark('lan', 'ほれ、灯りが行くで！', 1.8, { cd: 12 });
  }
  startRush() {
    const sp = 1 + 0.15 * this.phase;
    this.beat(0.7);
    this.set('rushWind'); this.windDur = 0.75 / sp; this.rushLock = false;
    this.anim.play('hzRushWind', { blend: 0.15, force: true, speed: 0.7 / this.windDur }); this.h.setExpression(FACE.battle);
    this.G.audio.sfx('warn', 0.6, 0.9);
    this.bark('rush', 'どすこーい！', 1.4, { cd: 14 });
  }
  startStomp(r = STOMP_R, tm = STOMP_T, dmg = 70) {
    const G = this.G;
    this.set('stomp'); this.hitN = 0; this.stompCD = (6 - this.phase) / (G.diff.aggro || 1); this.hitDone = 0; this.swing = 0; this.stR = r; this.stT = tm; this.stD = dmg;
    this.anim.play('hzStomp', { blend: 0.1, force: true, speed: 0.5 / tm }); this.h.setExpression(FACE.shout);
    this.tl = this.tele(this.pos.x, this.pos.z, r); this.stDisc = !!this.tl;
    G.audio.sfx('warn', 0.8, 0.7); G.vfx.flare(_a.set(this.pos.x, this.pos.y + 1.9, this.pos.z), 2.2, [3, 0.3, 0.3], 0.2);
    this.bark('stomp', 'ええい、まとわりつくな！', 1.8, { cd: 9 });
  }
  // ---- phase 2
  startPhase() {
    const G = this.G;
    this.phase++; if (this.phase >= 2) this.immortal = false; this.hittable = false; this.str = null; this.clearRift(); this.broken = 0; this.poise = this.maxPoise; this.cueT = 0; this.hitN = 0; this.swing = 0; this.sig = 0; this.spinPlan = false;
    this.dropTl(); this.m.lift = 0; this.anim.speed = 1; this.roared = false;
    this.set('phase'); this.vel.set(0, 0, 0);
    this.anim.play('hzRoar', { blend: 0.15, force: true }); this.h.setExpression(FACE.battle);
    G.audio.sfx('ultStart', 0.7); G.slowMo(0.5, 0.6);
    { const st = G.stage; for (let i = 0; i < 6; i++) { const an = i / 6 * Math.PI * 2; this.skyBolt(st.cx + Math.sin(an) * 9, st.cz + Math.cos(an) * 9, [3, 1.6, 0.6], 0.35 + i * 0.06, 1.0, 4); } this.kick(1, [3, 1.2, 0.4]); }
  }
  // 鬼太鼓・三連落とし: sig = which of the three drops she is on (0 = an ordinary leap)
  startSig() {
    const G = this.G;
    this.sigCD = 34 / (G.diff.aggro || 1); this.sig = 1;
    G.hud.toast('鬼太鼓・三連落とし'); G.audio.sfx('ultStart', 0.5, 0.8);
    this.startLeap();
  }
  // ---- 提灯花火
  newLantern() { const L = buildLantern(); L.mesh.visible = false; this.G.scene.add(L.mesh); this.allLan.push(L); return L; }
  addLantern(x, z, o = {}) {
    const L = this.lanPool.pop() || this.newLantern();
    L.mesh.visible = true; L.mesh.scale.setScalar(0.01); L.setHeat(0);
    const l = Object.assign({ L, x, z, y: 0.2, t: 0, life: 3.4, st: 'rise', ft: 0, tele: null, seed: Math.random() * 10, yT: 1.25 }, o);
    this.lanterns.push(l);
    return l;
  }
  spawnLanterns() {
    const G = this.G, p = G.player, gy = G.stage.groundY, ph = this.phase, n = ph ? 5 : 3, base = this.dirP();
    for (let i = 0; i < n; i++) {
      // phase 1: three that rise beside her; phase 2: a ring that closes on the player
      if (ph) { const a = base + Math.PI + (i + 0.5) / n * Math.PI * 2; this.inArena(_a.set(p.pos.x + Math.sin(a) * 6.5, 0, p.pos.z + Math.cos(a) * 6.5), 1.2); }
      else { const a = base + (i - 1) * 1.05; this.inArena(_a.set(this.pos.x + Math.sin(a) * 2.6, 0, this.pos.z + Math.cos(a) * 2.6), 1.2); }
      this.addLantern(_a.x, _a.z, { life: 3.4 + i * 0.45 });
      _b.set(_a.x, gy + 0.06, _a.z); G.vfx.ring(_b, 0.2, 1.4, [2.6, 1.0, 0.4], 0.4); G.vfx.burst(_b, 8, { speed: 4, color: [2.6, 1.2, 0.5] });
    }
    G.audio.sfx('spawn', 0.7, 0.7);
  }
  popLantern(l, i, harmless) {
    const G = this.G, gy = G.stage.groundY;
    this.untele(l.tele); l.L.mesh.visible = false; this.lanPool.push(l.L); this.lanterns.splice(i, 1);
    _a.set(l.x, gy + l.y, l.z);
    if (harmless) { G.vfx.burst(_a, 18, { speed: 5, color: [2.4, 1.2, 0.5], life: 0.6 }); G.vfx.flare(_a, 1.4, [2.6, 1.4, 0.6], 0.1); G.audio.sfx('deflect', 0.7, 0.7); return; }
    G.vfx.burst(_a, 40, { speed: 10, color: [2.8, 1.1, 0.4] }); G.vfx.flare(_a, 4, [3, 1.6, 0.7], 0.16);
    G.vfx.ring(_b.set(l.x, gy + 0.06, l.z), 0.4, LAN_R * 1.12, [3, 1.0, 0.4], 0.35);
    G.audio.sfx('explode', 0.7, 0.85); G.cam.shake(0.35);
    this.blast(l.x, l.z, LAN_R, 90, 8);
  }
  tickLanterns(dt) {
    const G = this.G, p = G.player, gy = G.stage.groundY;
    const cutting = p.bladeSpeed > 7 && (p.state === 'attack' || p.state === 'heavy' || p.state === 'skill') && !G.cinematic;
    for (let i = this.lanterns.length - 1; i >= 0; i--) {
      const l = this.lanterns[i], mesh = l.L.mesh; l.t += dt;
      const dx = p.pos.x - l.x, dz = p.pos.z - l.z, dd = Math.hypot(dx, dz) || 1;
      if (l.st === 'decor') { l.y = l.yT + Math.sin(l.t * 1.3 + l.seed) * 0.12; mesh.scale.setScalar(Math.min(1, l.t / 0.6)); }
      else if (l.st === 'leave') { l.y += dt * (2 + l.t * 3); if (l.y > 14) { mesh.visible = false; this.lanPool.push(l.L); this.lanterns.splice(i, 1); continue; } }
      else if (l.st === 'rise') { const k = Math.min(1, l.t / 0.7); l.y = 0.2 + (l.yT - 0.2) * ease(k); mesh.scale.setScalar(ease(k)); if (k >= 1) l.st = 'drift'; }
      else if (l.st === 'drift') {
        const wob = Math.sin(l.t * 1.7 + l.seed) * 0.5;
        l.x += (dx / dd * 2.3 + dz / dd * wob) * dt; l.z += (dz / dd * 2.3 - dx / dd * wob) * dt;
        l.y = l.yT + Math.sin(l.t * 2.2 + l.seed) * 0.1;
        if ((dd < 1.7 || l.t >= l.life) && this.telesFree() > (this.tl ? 0 : 1)) { l.tele = this.tele(l.x, l.z, LAN_R); if (l.tele) { l.st = 'fuse'; l.ft = 0; G.audio.sfx('warn', 0.35, 1.3); } }
      } else if (l.st === 'fuse') {
        l.ft += dt; const k = Math.min(1, l.ft / 0.8);
        l.tele.w = k; l.L.setHeat(k * (0.7 + 0.3 * Math.sin(l.ft * 40))); l.y += (0.95 - l.y) * Math.min(1, dt * 4); mesh.scale.setScalar(1 + 0.22 * k);
        if (k >= 1) { this.popLantern(l, i, false); continue; }
      }
      mesh.position.set(l.x, gy + l.y, l.z); mesh.rotation.y += dt * 0.6; mesh.rotation.z = Math.sin(l.t * 1.9 + l.seed) * 0.07;
      // a lantern that meets the blade is only paper
      if (cutting && (l.st === 'drift' || l.st === 'fuse') && Math.hypot(p.bladeTip.x - l.x, p.bladeTip.y - (gy + l.y), p.bladeTip.z - l.z) < 0.75) {
        this.popLantern(l, i, true);
        this.bark('cut', 'あっ、うちの提灯！ 風情のないやっちゃなあ！', 2.6, { once: true });
      }
    }
  }
  // ------------------------------------------------------------ scenes
  *intro(flow) {
    const G = this.G, p = G.player, hud = G.hud, cam = G.cam, st = G.stage, gy = st.groundY, h = this.h;
    const bx = st.cx, bz = st.cz + 9, px = p.pos.x, pz = p.pos.z;
    const again = HozukiBoss.met; HozukiBoss.met = true;
    // her back to the road, the club stood beside her like a staff, looking up at her lanterns
    this.pos.set(bx, gy, bz); this.yaw = again ? Math.PI : 0; this.gazeMode = 'free';
    this.anim.play(again ? 'hzTall' : 'hzGaze', { blend: 0, force: true }); h.setExpression(FACE.soft); this.sync(0); h.resetSoft();
    for (let i = 0; i < 4; i++) { const a = 0.6 + i * 1.5; this.addLantern(bx + Math.sin(a) * (3 + (i % 2)), bz + Math.cos(a) * (3 + (i % 2)) + 1.5, { st: 'decor', yT: 2.1 + (i % 3) * 0.5, t: 1 }); }
    if (again) {
      cam.play((t) => { const k = ease(Math.min(1, t / 3.4)); return { pos: [bx - lerp(1.8, 1.25, k), gy + lerp(0.6, 0.95, k), bz - lerp(4.4, 3.3, k)], tgt: [bx, gy + lerp(1.1, 1.32, k), bz], fov: 38 }; });
      this.gazeMode = 'player';
      yield 0.5;
      this.anim.play('hzPoint', { blend: 0.4, force: true }); h.setExpression(FACE.grin);
      hud.say('ホオズキ', 'もう一番や、姫様。何べんでも付き合うたる！', 3.0);
      yield 3.0;
      return;
    }
    cam.play((t) => { const k = ease(Math.min(1, t / 4.2)); return { pos: [bx - lerp(3.6, 2.5, k), gy + lerp(1.1, 1.7, k), bz - lerp(6.8, 4.4, k)], tgt: [bx - 0.15, gy + lerp(1.9, 1.5, k), bz], fov: 40 }; });
    yield 0.9;
    hud.say('？？？', 'よう来たな、姫様。祭りの夜に、ええ客や。', 3.2); h.talk = 2.6;
    yield 2.5;
    // she turns: the club comes up onto her shoulder
    cam.play((t) => { const k = ease(Math.min(1, t / 3)); return { pos: [bx - lerp(1.7, 1.25, k), gy + 1.55, bz - lerp(3.4, 2.9, k)], tgt: [bx, gy + 1.52, bz], fov: 34 }; });
    this.anim.play('hzTurn', { blend: 0.2, force: true }); this.gazeMode = 'player';
    let t = 0;
    while (t < 1.1) { const dt = yield null; t += dt; this.yaw = Math.PI * ease(Math.min(1, t / 1.0)); }
    this.yaw = Math.PI; this.anim.play('hzTall', { blend: 0.4 }); h.setExpression(FACE.grin);
    yield 0.9;
    // Kaguya
    cam.play((tt) => { const k = ease(Math.min(1, tt / 2.8)); return { pos: [px - lerp(1.4, 1.05, k), gy + 1.5, pz + lerp(2.1, 1.75, k)], tgt: [px, gy + 1.45, pz], fov: 34 }; });
    p.h.setExpression(FACE.soft); p.exprLock = 3;
    hud.say('カグヤ', 'ホオズキ。稽古の続きを、しに来たわ。', 3.0);
    yield 3.4;
    // she laughs
    cam.play((tt) => { const k = ease(Math.min(1, tt / 3.6)); return { pos: [bx + lerp(1.0, 0.75, k), gy + 1.66, bz - lerp(2.1, 1.85, k)], tgt: [bx, gy + 1.62, bz], fov: 30 }; });
    this.anim.play('hzTallLaugh', { blend: 0.3, force: true }); h.setExpression(FACE.smileClosed);
    hud.say('ホオズキ', 'はっはっは！ あの泣き虫が、言うようになったなあ。', 3.4);
    yield 3.7;
    // one step in, and she levels the club at her (a13: the shot opens low on the whole of her and then closes in)
    cam.play((tt) => { const k = ease(Math.min(1, tt / 4)); return { pos: [bx - lerp(1.9, 1.3, k), gy + lerp(0.6, 0.9, k), bz - lerp(4.5, 3.3, k)], tgt: [bx, gy + lerp(1.1, 1.3, k), bz], fov: 38, roll: lerp(0.06, 0, k) }; });
    this.anim.play('hzPoint', { blend: 0.25, force: true }); h.setExpression(FACE.grin);
    G.audio.sfx('swingHeavy', 0.8, 0.7); G.vfx.flare(this.ct, 2.0, [3, 1.6, 0.6], 0.2);
    for (const l of this.lanterns) if (l.st === 'decor') l.st = 'leave';
    for (let i = 0; i < 5; i++) this.m.drums.hit(i, 1); G.audio.sfx('hitHeavy', 0.6, 0.45);
    hud.say('ホオズキ', '——ほな、この金棒、受けてみい！', 3.0);
    yield 3.0;
  }
  *phantomOut() {
    this.gazeMode = 'free'; this.heatT = 0; this.m.setHeat(0); this.heat = 0; this.h.setExpression(FACE.hurt);
    yield* super.phantomOut('hzDown', GHOST, [3, 1.4, 0.5]);
  }
  *deathScene(flow) {
    const G = this.G, p = G.player, hud = G.hud, cam = G.cam, st = G.stage, gy = st.groundY, h = this.h;
    this.beginDefeat();
    this.gazeMode = 'free'; this.heatT = 0; this.m.setHeat(0); this.heat = 0; this.anim.speed = 1;
    this.anim.play('hzDown', { blend: 0.12, force: true }); h.setExpression(FACE.hurt);
    const bx = this.pos.x, bz = this.pos.z, dir = this.yaw;
    cam.play((t) => { const k = ease(Math.min(1, t / 5)), a = dir + 0.9 - k * 0.3, r = 3.9 - k * 0.5; return { pos: [bx + Math.sin(a) * r, gy + 1.0, bz + Math.cos(a) * r], tgt: [bx, gy + 0.9, bz], fov: 36 }; });
    yield 1.8;
    this.anim.play('hzDownIdle', { blend: 0.3 });
    hud.say('ホオズキ', '……参った！ うちの負けや、姫様！', 2.8);
    yield 3.1;
    // she sits back on the ground and laughs
    this.anim.play('hzSit', { blend: 0.2, force: true }); this.gazeMode = 'player';
    cam.play((t) => { const k = ease(Math.min(1, t / 5)), a = dir - 0.45 + k * 0.2, r = 3.0 - k * 0.3; return { pos: [bx + Math.sin(a) * r, gy + 0.85, bz + Math.cos(a) * r], tgt: [bx, gy + 0.72, bz], fov: 34 }; });
    yield 1.1;
    this.anim.play('hzSitLaugh', { blend: 0.25 }); h.setExpression(FACE.smileClosed);
    hud.say('ホオズキ', 'はっはっは！ 強うなったなあ！ もう泣き虫とは呼ばれへんわ。', 3.8);
    yield 4.1;
    // Kaguya
    const kx = p.pos.x, kz = p.pos.z, kd = p.yaw;
    cam.play((t) => { const k = ease(Math.min(1, t / 3)), a = kd + 0.6 - k * 0.15; return { pos: [kx + Math.sin(a) * (2.3 - k * 0.3), gy + 1.5, kz + Math.cos(a) * (2.3 - k * 0.3)], tgt: [kx, gy + 1.45, kz], fov: 32 }; });
    p.h.setExpression(FACE.soft); p.exprLock = 99;
    hud.say('カグヤ', '手加減なんて、していないでしょうね？', 2.6);
    yield 2.9;
    cam.play((t) => { const k = ease(Math.min(1, t / 9)), a = dir + 0.35 - k * 0.2, r = 2.5 - k * 0.3; return { pos: [bx + Math.sin(a) * r, gy + 0.8, bz + Math.cos(a) * r], tgt: [bx, gy + 0.74, bz], fov: 32 }; });
    this.anim.play('hzSitIdle', { blend: 0.3 }); h.setExpression(FACE.grin);
    hud.say('ホオズキ', 'するかいな！ 本気も本気や。……せやから、嬉しいんやないか。', 3.6);
    yield 3.9;
    h.setExpression(FACE.smile);
    hud.say('ホオズキ', '次は紅ノ塔や。あの結界を落とさな、〈天ノ柱〉には上がれへん。', 4.0);
    yield 4.3;
    h.setExpression(FACE.soft);
    hud.say('ホオズキ', '——行き、姫様。ミカゲ様を……あの人を、頼むで。', 3.6);
    yield 3.4;
    this.vanish(GHOST, [3, 1.4, 0.5]);
    yield 1.0;
    p.exprLock = 0; p.invuln = 0;
    this.remove = true;
  }
  dispose() {
    this.clearAttack();
    for (const L of this.allLan) { this.G.scene.remove(L.mesh); disposeSet(L.set); }
    this.G.scene.remove(this.trail.mesh); const i = this.G.vfx.trails.indexOf(this.trail); if (i >= 0) this.G.vfx.trails.splice(i, 1);
    this.aura.dispose();this.thunder.dispose();
    super.dispose();
  }
}
