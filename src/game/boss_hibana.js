// ACT 2 boss — 近衛銃姫 ヒバナ (Imperial Gunner Hibana), keeper of 秋葉原・電脳街. Twin photon pistols, gun-kata, never still.
// Boss contract used by flow.js (see Flow.district):
//   new Boss(G, x, z)            -> extends Enemy; sets isBoss, name (JP), en (EN subtitle)
//   place(x, z, yaw)             -> put her at the entrance spot before the intro
//   *intro(flow)   (optional)    -> entrance cinematic (camera + lines); flow keeps G.cinematic = true around it
//   begin()                      -> start fighting (hittable / targetable)
//   update(dt), drawFx(raw)      -> called by the main loop for every entry of G.enemies
//   kill(o)                      -> must set alive = false and call G.onEnemyKilled(this)
//   *deathScene(flow) (optional) -> defeat cinematic; must end with this.remove = true. Without it the boss must set remove itself.
//   dispose()
//
// ROUND 2: three phases (thirds of her health), 12500 health, and:
//   ガンビット・クロスファイア  her four gun-bits fly out round the player, take aim with laser sights and fire slow bolts in
//               turn (44 each): four separate beats in phase 1, two pairs in phase 2, three and a late one in phase 3
//               (bolts 0.3 apart are covered by one parry, longer gaps want their own press). Parried, they return to HER.
//               From phase 2 she keeps attacking while they fire; in phase 3 single bits snipe while she strafes.
//   reload      seven volleys and she must reload (1.5 / 1.3 / 1.1 s): the opening you earn by outlasting her.
//   answers     she no longer stands still to be cut: after two or three hits she leaves a mine at her feet and flips out,
//               or hops back and fires point-blank (blockable, glint); she flinches at most once every 1.5 s.
//   taunt       only after one of her own shots has landed (1.9 s open).
//   電脳花火・ラストステージ (phase 3 signature) three cages: five discs round the player with one gap lit in cyan, then
//               the middle. Out through the gap, or wait for the ring to burst and step into it. A photon screen covers
//               her during both signatures (35% damage); the reload afterwards is the opening.
//   numbers: bolt 52, fan 60, whip 105, point-blank 125, mine 105, rain 95; returned bolts do half the stock damage.
// How she fights (all times in seconds):
//   三点バースト  strafing bursts: the muzzle glows, a white glint shows on it 0.35 before the first bolt lands (at long range
//                that is the moment she fires, close up it is earlier), then three bolts 0.13 apart (46 each); two volleys a
//                second apart (three in phase 2). Parried bolts fly back to her and are what breaks her poise.
//   扇撃ち        arms out like wings for 0.42, then seven slow bolts fanned over 76 degrees (54 each). Only a bolt that is
//                really on course for the player glints, 0.35 before it arrives.
//   スライディング a line on the ground for 0.32, a feet-first slide to point-blank, then a pistol-whip (92) or a muzzle-to-chest
//                shot (108). Both are blockable; the glint comes 0.35 before the blow. Phase 2: whip, then the shot.
//   フォトン・マイン three (four) lobbed mines; red discs r 2.3 fill for 1.3 from the moment they leave the gun, then burst (90).
//   escapes       a cartwheel or backflip when she is crowded or has taken three hits (two in phase 2); she can be hit in the air.
//   taunt         every fourth move she twirls a pistol and blows across the muzzle: 2.4 of open guard.
//   phase 2 (50%) 電脳花火・スターマイン: she spins in the middle firing at the sky; four waves of five red discs (r 2.0, 0.72 to
//                fill, 80 each) chase the player. Afterwards she is "reloading" for 1.7.
import { PARRY_LEAD } from './enemies.js';
import { GirlBoss, V, angDiff, rand, clamp, ease, lerp } from './boss_girl.js';
import { FireflyForms } from './hibana_light.js';
import { HibanaModel, POSE_OFF as OFF } from '../char/boss_models.js';
import { buildMine, disposeSet } from '../char/boss_gear.js';
import { FACE, MOUTHS } from '../char/face_tex.js';

const _a = V(), _b = V(), _c = V();
const UP = V(0, 1, 0);
const DEG = Math.PI / 180;
const COL = [1.0, 0.85, 0.2], BOLT = [1.7, 1.3, 0.3], CY = [0.5, 2.0, 2.6], GHOST = [0.3, 0.85, 1.05];
const BROKEN_T = 3.4, REFLECT_POISE = 34;      // (a7: 27 — three shots sent back are an opening now, so the gunplay turns into swordplay sooner)
const WORKS = [[0.5, 2.2, 2.8], [2.8, 2.2, 0.5], [2.8, 0.7, 1.9], [0.9, 2.6, 1.1]];      // 電脳花火: cyan, yellow, pink, green
const SLIDE_V = 15, WHIP_T = 0.22, POINT_T = 0.3, MINE_R = 2.3, RAIN_R = 2.0;
const FAN = [-38, 38, -25, 25, -12, 12, 0];
// states she can be talked out of (phase change waits for one of these)
const CALM = { idle: 1, recover: 1, hit: 1, broken: 1, taunt: 1, reload: 1, burst: 1, lob: 1, fanWind: 1 };
const TAUNTS = ['姫ちゃーん、こっちこっち！', 'いまのノーミス？ やるぅ！', 'ハイスコア、更新しちゃうよ〜？', 'ね、ちゃんと狙ってる？'];
const LANDED = ['ヒットぉ！ コンボ、つながるよ〜！', 'あは、当たり判定おっきいね？', 'いまの、ボーナス点！'];

export class HibanaBoss extends GirlBoss {
  constructor(G, x, z) {
    super(G, x, z, new HibanaModel(G.scene, { faceRes: 512 }), 'ヒバナ');
    this.forms = new FireflyForms(this, 'neon');
    this.name = '近衛銃姫 ヒバナ'; this.en = 'IMPERIAL GUNNER — HIBANA';
    this.hp = this.maxHp = 12500 * G.diff.hp; this.poise = this.maxPoise = 150; this.poiseMul = 0.5;
    this.glow = COL; this.speed = 3.8; this.fx.col = [0.6, 2.0, 2.5];
    this.strafe = Math.random() < 0.5 ? 1 : -1; this.strafeT = 2; this.nearT = 0; this.evadeCD = 0; this.rainCD = 0;
    this.nAtk = 0; this.last = ''; this.rep = 0; this.chain = false; this.reflN = 0;
    this.mines = []; this.minePool = []; this.rainQ = []; this.strikes = []; this.fanB = []; this.recoil = [0, 0]; this.aimT = [0, 0]; this.ghT = 0;
    this.hits0 = G.player.stats.hitsTaken;
    this.flinchT = 0; this.hitNT = 0; this.ammo = 7; this.cross = null; this.snipeT = 3; this.tauntDue = 0; this.tauntCD = 0; this.counterCD = 0; this.gate = null;
    this.anim.play('hbEasy', { blend: 0 }); this.h.setExpression(FACE.grin);
    this.sync(0);
  }
  begin() {
    this.state = 'idle'; this.t = 0; this.hittable = true; this.targetable = true; this.cool = 1.3;
    this.immortal = true;   // she cannot be finished before her second wind (cleared in startPhase)
    this.m.spinR = 0; this.m.pitch = 0; this.m.lift = 0; this.h.mouthOverride = null; this.gazeMode = 'player'; this.lensAim = false;
    for (const b of this.m.bits) b.free = false; this.m.bitSpin = 0;
    this.hits0 = this.G.player.stats.hitsTaken;
    this.anim.play('hbReady', { blend: 0.3 }); this.h.setExpression(FACE.grin);
  }
  cuePoint(out) { return this.m.gun(this.state === 'burst' ? this.gi : 0).muzzle(out); }
  // ------------------------------------------------------------ being hit
  ownBoltNear() { for (const b of this.G.projectiles) if (b.reflected && b.shooter === this && Math.hypot(b.pos.x - this.pos.x, b.pos.z - this.pos.z) < this.radius + 1.5) return true; return false; }
  takeHit(o) {
    // one of her own bolts, sent back: that is what really shakes her
    if (o && o.heavy && o.yaw === undefined && Math.abs(o.poise - 30 / this.poiseMul) < 1e-6 && this.ownBoltNear()) o = Object.assign({}, o, { dmg: o.dmg * 0.5, poise: REFLECT_POISE / this.poiseMul, reflected: true });
    return super.takeHit(o);
  }
  onHit(o) {
    const G = this.G, s = this.state;
    if (o.reflected) {
      this.reflN++;
      _a.set(this.pos.x, this.pos.y + this.hitHeight, this.pos.z); G.vfx.burst(_a, 16, { speed: 7, color: [0.8, 2.2, 2.6] });
      this.bark('refl', 'いったぁ！ ちょっと、撃ち返すのナシでしょ！？', 2.6, { once: true, cd: 6 });
    }
    if (this.broken > 0 || s === 'phase' || s === 'dead' || s === 'wait') return;
    if (s === 'flip' || s === 'cart' || s === 'slide' || s === 'whip' || s === 'point' || s === 'cstep' || s === 'rain') return;   // committed: no flinch
    this.hitN++; this.hitNT = 2.5;
    // crowded: two or three cuts and she answers — a shot in the face, or a mine left behind as she flips out
    if (!o.reflected && this.hitN >= (this.phase ? 2 : 3) + (s === 'reload' || s === 'taunt' ? 2 : 0)) { this.answer(); return; }   // a reload or a taunt is worth a full string
    if (this.flinchT > 0 && !o.reflected) return;   // she does not flinch twice running (no stun-lock)
    this.flinchT = 1.5;
    const k = o.heavy ? 4.5 : 2.2, yaw = o.yaw !== undefined ? o.yaw : Math.atan2(this.pos.x - o.from.x, this.pos.z - o.from.z);
    this.vel.set(Math.sin(yaw) * k, 0, Math.cos(yaw) * k);
    this.stagger(o.reflected ? 0.5 : o.heavy ? 0.46 : 0.34);
  }
  answer() {
    this.hitN = 0;
    if (this.counterCD <= 0 && Math.random() < 0.5) { this.startCounter(); return; }
    if (this.telesFree() >= 1 && this.mines.length < 2 && Math.random() < 0.65) this.dropMine();
    this.evadeCD = 0; this.startEvade(Math.random() < 0.5 ? 'cart' : 'flip');
  }
  stagger(dur) {
    this.chain = false; this.m.spinR = 0; this.m.pitch = 0; this.m.roll = 0; this.m.lift = 0; this.h.mouthOverride = null;
    this.set('hit'); this.hitDur = dur;
    this.anim.play('hbHit', { blend: 0.03, force: true, speed: 0.42 / Math.max(0.42, dur) }); this.h.setExpression(FACE.hurt);
  }
  onParried() {
    this.poise -= 52;
    const yaw = this.dirP() + Math.PI; this.vel.set(Math.sin(yaw) * 6, 0, Math.cos(yaw) * 6);
    if (this.poise <= 0) this.breakPoise();
    else { this.stagger(0.95); this.bark('parried', 'わっ、弾かれた！？', 1.8, { cd: 5 }); }
  }
  breakPoise() {
    const G = this.G;
    if (this.state === 'phase' || this.state === 'dead' || this.state === 'wait') { this.poise = Math.max(this.poise, 1); return; }
    this.broken = BROKEN_T; this.poise = this.maxPoise; this.hitN = 0; this.chain = false; this.cueT = 0;
    this.stopRain(); this.cross = null; for (const b of this.m.bits) b.free = false;   // her bits fall back with her: the break is a clean opening
    this.m.spinR = 0; this.m.pitch = 0; this.m.roll = 0; this.m.lift = 0; this.h.mouthOverride = null;
    this.set('broken'); this.anim.play('hbDown', { blend: 0.12, force: true }); this.h.setExpression(FACE.hurt);
    _a.set(this.pos.x, this.pos.y + 1.2, this.pos.z);
    G.vfx.burst(_a, 30, { speed: 8, color: [2.6, 2.0, 1.0] }); G.vfx.flare(_a, 3, [2.8, 2.2, 1.2], 0.2);
    G.audio.sfx('break'); G.hud.toast('体勢崩し'); G.slowMo(0.35, 0.7); G.cam.shake(0.5);
    this.bark('broken', 'あうぅ……目が、まわるぅ……', 2.4, { force: !G.hud.sayCur, cd: 6 });
  }
  clearAttack() {
    super.clearAttack();
    for (const M of this.mines) { M.mine.mesh.visible = false; this.minePool.push(M.mine); }
    this.mines.length = 0; this.rainQ.length = 0; this.strikes.length = 0; this.fanB.length = 0; this.chain = false;
    this.cross = null; this.gate = null; for (const b of this.m.bits) b.free = false;
  }
  stopRain() { for (const q of this.rainQ) this.untele(q.tele); this.rainQ.length = 0; this.gate = null; this.m.bitSpin = 0; this.dmgMul = 1; }
  // ------------------------------------------------------------ shooting
  fire(gi, tx, ty, tz, speed, dmg, opt, flare = 0.8) {
    const G = this.G;
    this.m.gun(gi).muzzle(_a);
    _b.set(tx - _a.x, ty - _a.y, tz - _a.z).normalize();
    G.spawnBolt(_a, _b, speed, dmg * G.diff.dmg, this, BOLT, opt);
    G.vfx.flare(_a, flare, [2.6, 2.2, 0.8], 0.08); G.audio.sfx('shot', 0.7, 1.25 + Math.random() * 0.15);
    G.vfx.sparks(_a, _b, 5, { speed: 12, spread: 0.22, color: [2.8, 2.3, 0.9], size: 0.05, life: 0.22, grav: 0 }); G.vfx.ring(_a, 0.05, 0.42, CY, 0.16, false, _b);
    this.m.kick(gi); this.recoil[gi] = 1;
    return G.projectiles[G.projectiles.length - 1];
  }
  // fan bolts are slow enough to get the stock "slow shot" glint, which would flash on all seven as they pass. Only the ones that
  // are really going to arrive are announced, PARRY_LEAD ahead, so the glint always means "tap guard now".
  tickFan() {
    const G = this.G, p = G.player, F = this.fanB;
    for (let i = F.length - 1; i >= 0; i--) {
      const b = F[i];
      if (b.dead || b.reflected || b.owner !== 'enemy' || G.projectiles.indexOf(b) < 0) { F.splice(i, 1); continue; }
      const rx = p.hitPos.x - b.pos.x, rz = p.hitPos.z - b.pos.z, v2 = b.vel.x * b.vel.x + b.vel.z * b.vel.z;
      const ts = (rx * b.vel.x + rz * b.vel.z) / v2;
      if (ts < 0) { F.splice(i, 1); continue; }   // gone by
      const miss = Math.hypot(rx - b.vel.x * ts, rz - b.vel.z * ts), R = 0.55 + b.size * 0.5;
      if (miss > R + 0.3) continue;
      const tti = ts - Math.sqrt(Math.max(0, R * R - miss * miss) / v2);
      if (tti <= PARRY_LEAD) { F.splice(i, 1); G.vfx.glint(b.pos, Math.max(0.12, tti)); G.audio.sfx('glint', 0.9); }
    }
  }
  // bolts the player has turned round keep their nose on her: she does not get to sidestep her own mistake
  homeBolts() {
    if (!this.alive || !this.hittable) return;
    for (const b of this.G.projectiles) {
      if (!b.reflected || b.shooter !== this || b.dead) continue;
      _a.set(this.pos.x, this.pos.y + this.hitHeight, this.pos.z).sub(b.pos);
      const L = _a.length(); if (L > 0.3) b.vel.copy(_a).multiplyScalar(b.speed / L);
    }
  }
  // ------------------------------------------------------------ update
  update(dt) {
    const G = this.G, p = G.player, m = this.m, ph = this.phase, gy = G.stage.groundY;
    this.t += dt; this.cool -= dt; this.evadeCD -= dt; this.rainCD -= dt; this.barkT -= dt; this.counterCD -= dt; this.tauntCD -= dt; this.flinchT -= dt;
    if (this.hitNT > 0) { this.hitNT -= dt; if (this.hitNT <= 0) this.hitN = 0; }
    const ag = G.diff.aggro || 1;
    const d = this.dist(), dirP = this.dirP();
    this.aimT[0] = 0; this.aimT[1] = 0; this.look = 0;
    const gate = ph === 0 ? 0.66 : ph === 1 ? 0.33 : -1;
    if (gate > 0 && this.alive && this.hp <= this.maxHp * gate && CALM[this.state] && !G.cinematic) { this.hp = this.maxHp * gate; this.startPhase(); }
    switch (this.state) {
      case 'wait': case 'dead': break;
      case 'idle': {
        this.turn(dirP, 12, dt); this.look = 1;
        if (d > 13.5) { this.move(dirP, 6.6, dt); this.anim.play('hbRun', { blend: 0.15, speed: 1.05 }); }
        else { this.roam(dt, d, dirP, this.speed * (ph ? 1.18 : 1)); this.anim.play(this.strafe > 0 ? 'hbStrafeL' : 'hbStrafeR', { blend: 0.16, speed: 1.25 }); this.aimT[0] = this.aimT[1] = 1; }
        if (ph) { this.ghT -= dt; if (this.ghT <= 0) { this.ghT = 0.16; this.h.spawnGhost(0.24, GHOST, 0.4); } }
        if (d < 4.2) this.nearT += dt; else this.nearT = Math.max(0, this.nearT - dt * 2);
        if (this.nearT > (ph ? 0.55 : 0.8) && this.evadeCD <= 0) { if (ph && this.counterCD <= 0 && d < 3.4 && Math.random() < 0.55) this.startCounter(); else this.startEvade(Math.random() < 0.6 ? 'cart' : 'flip'); break; }
        if (this.ammo <= 0) { this.startReload(); break; }
        // last stage: a bit takes a pot shot now and then while she dances
        if (ph >= 2 && !this.cross) { this.snipeT -= dt; if (this.snipeT <= 0) { this.snipeT = rand(2.4, 3.4) / ag; this.startCross(true); } }
        if (!this.said.q75 && this.hp < this.maxHp * 0.75) this.bark('q75', 'むー……師匠に怒られちゃう。ちょっと本気、出すからね！', 3.0, { once: true });
        if (this.cool <= 0) this.choose(d);
        break;
      }
      case 'burst': {
        const T0 = 0.44, GAP = 0.13, g = m.gun(this.gi);
        this.turn(dirP, 10, dt); this.look = 1; this.vt += dt;
        this.roam(dt, d, dirP, 1.7);
        this.aimT[this.gi] = 1;
        // muzzle to the edge of her guard, less what the player will have closed by then
        const vc = clamp(-(p.vel.x * (p.pos.x - this.pos.x) + p.vel.z * (p.pos.z - this.pos.z)) / Math.max(0.5, d), -7, 7);
        const reach = Math.max(0.3, d - 1.4 - vc * PARRY_LEAD), sp = Math.max(24, reach / PARRY_LEAD), fl = reach / sp;
        if (this.shots === 0 && this.vt > T0 - 0.34) { g.muzzle(_a); G.vfx.glow(_a, 0.07 + (this.vt - (T0 - 0.34)) * 0.4, CY, 0.05); }
        // the glint: PARRY_LEAD before the first bolt lands, however near she is (with the shot at range, ahead of it close up)
        if (!this.vCue && T0 - this.vt + fl <= PARRY_LEAD) { this.vCue = true; this.cueParry(1e-3, clamp(T0 - this.vt + fl, 0.12, PARRY_LEAD)); }
        while (this.shots < 3 && this.vt >= T0 + this.shots * GAP) {
          const lead = fl * 0.3 * this.shots;
          this.fire(this.gi, p.pos.x + p.vel.x * lead, p.pos.y + 1.05, p.pos.z + p.vel.z * lead, sp, 52);
          this.shots++;
        }
        if (this.vt >= (ph >= 2 ? 0.86 : 1.0)) { this.vol++; if (this.vol >= this.volN) this.recover(0.4); else this.beginVolley(); }
        break;
      }
      case 'fanWind': {
        this.turn(dirP, 9, dt);
        for (let i = 0; i < 2; i++) { m.gun(i).muzzle(_a); G.vfx.glow(_a, 0.06 + this.t * 0.36, CY, 0.05); }
        if (this.t >= 0.42) {
          this.set('fan'); this.fanYaw = this.yaw; this.fi = 0; this.fanPass = 0;
          this.anim.play('hbFan', { blend: 0.03, force: true }); this.h.setExpression(FACE.shout); G.audio.sfx('swing', 0.7, 1.4);
        }
        break;
      }
      case 'fan': {
        while (this.fi < FAN.length && this.t >= 0.08 + this.fi * 0.055) {
          const off = FAN[this.fi] * (this.fanPass ? 0.8 : 1), a = this.fanYaw + off * DEG, gi = off > 0 ? 1 : 0;
          m.gun(gi).muzzle(_c);
          const b = this.fire(gi, _c.x + Math.sin(a) * 10, p.pos.y + 1.05, _c.z + Math.cos(a) * 10, 14.5, 60, { life: 2.2, size: 0.28 }, 0.55);
          b.cued = true; this.fanB.push(b);
          this.fi++;
        }
        if (this.t >= 0.72) {
          if (ph && !this.fanPass) { this.fanPass = 1; this.fi = 0; this.t = 0; this.fanYaw = dirP; this.yaw = dirP; this.anim.play('hbFan', { blend: 0.12, force: true }); G.audio.sfx('swing', 0.7, 1.6); }
          else this.recover(0.55);
        }
        break;
      }
      case 'slideWind': {
        this.turn(dirP, 10, dt); this.aimT[0] = 1;
        // a thin line on the ground: where she will come through
        _a.set(this.pos.x, gy + 0.08, this.pos.z); _b.set(p.pos.x, gy + 0.08, p.pos.z);
        G.vfx.beam(_a, _b, 0.1 + this.t * 0.5, [0.5, 1.6, 2.0], 0.35 + 0.25 * Math.sin(this.t * 40));
        if (this.t >= 0.32) {
          this.set('slide'); this.slYaw = dirP; this.yaw = dirP; this.ghT = 0;
          this.slDist = this.slLeft = clamp(d - 2.0, 1.0, 12);
          this.fin = (ph || Math.random() < 0.5) ? 'whip' : 'point';
          const tot = this.slLeft / SLIDE_V + (this.fin === 'whip' ? WHIP_T : POINT_T);
          this.cueParry(Math.max(1e-3, tot - PARRY_LEAD), Math.min(PARRY_LEAD, tot));
          G.audio.sfx('skill', 0.7, 1.3);
        }
        break;
      }
      case 'slide': {
        this.aimT[0] = 1;
        // Integrate the same distance and arrival beat, accelerating out of the crouch.
        const q=clamp(this.t*SLIDE_V/this.slDist,0,1);
        const step=Math.max(0,this.slLeft-this.slDist*(1-(.35*q+.65*ease(q))));
        this.pos.x += Math.sin(this.slYaw) * step; this.pos.z += Math.cos(this.slYaw) * step; this.slLeft -= step;
        this.ghT -= dt; if (this.ghT <= 0) { this.ghT = 0.07; this.h.spawnGhost(0.3, GHOST, 0.55); }
        if (Math.random() < dt * 60) { _a.set(this.pos.x, gy + 0.05, this.pos.z); G.vfx.sparks(_a, _b.set(-Math.sin(this.slYaw), 0.5, -Math.cos(this.slYaw)), 2, { speed: 5, color: [1.6, 2.0, 2.4], size: 0.05, life: 0.25 }); }
        if (this.slLeft <= 1e-3) this.startFinisher(this.fin);
        break;
      }
      case 'whip': {
        if (!this.hitDone && this.t >= WHIP_T) {
          this.hitDone = 1;
          const res = this.strike(2.9, 1.3, 105, { knock: 7 });
          this.h.rig.b('chest').getWorldPosition(_a);
          G.vfx.arc(_a, _b.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), _c.set(Math.sin(this.yaw), 0.7, Math.cos(this.yaw)).normalize(), 1.5, [1.6, 1.3, 0.4], 0.2, 1.2);
          // phase 2: the shot follows the whip. Last stage: sometimes she leaves a mine at her feet and flips away instead
          if (ph && this.state === 'whip' && res !== 'parried' && res !== 'miss') {
            if (ph >= 2 && Math.random() < 0.5 && this.telesFree() >= 1) this.dropPlan = true;
            else { this.chain = true; this.cueParry(0.5 - WHIP_T + POINT_T - PARRY_LEAD); }
          }
        }
        if (this.state !== 'whip') break;
        if (this.dropPlan && this.t >= 0.36) { this.dropPlan = false; this.dropMine(); this.evadeCD = 0; this.startEvade('flip'); break; }
        if (this.chain && this.t >= 0.5) { this.chain = false; this.startFinisher('point', true); }
        else if (this.t >= 0.66) this.recover(0.5);
        break;
      }
      case 'point': {
        this.aimT[0] = 1;
        if (this.t < POINT_T) { m.gunR.muzzle(_a); G.vfx.glow(_a, 0.06 + this.t * 0.5, [2.4, 2.2, 1.4], 0.05); }
        if (!this.hitDone && this.t >= POINT_T) {
          this.hitDone = 1;
          m.gunR.muzzle(_a); m.gunR.dir(_b);
          this.shotFx = { a: _a.clone(), b: _a.clone().addScaledVector(_b, 3.0), t: 0.14 };
          G.vfx.flare(_a, 3.0, [2.8, 2.4, 1.2], 0.12); G.vfx.sparks(_a, _b, 16, { speed: 12, spread: 0.5, color: [2.4, 2.0, 0.8] });
          G.audio.sfx('shot', 1, 0.6); G.audio.sfx('explode', 0.35, 1.6); G.cam.shake(0.3);
          m.kick(0); this.recoil[0] = 1.8;
          this.ammo--; this.strike(3.3, 0.6, 125, { knock: 10 });
        }
        if (this.state === 'point' && this.t >= 0.72) this.recover(0.55);
        break;
      }
      case 'lob': {
        this.turn(dirP, 6, dt);
        while (this.lobN < this.lobTot && this.t >= 0.38 + this.lobN * 0.17) { this.launchMine(this.lobN); this.lobN++; }
        if (this.lobN >= this.lobTot && this.t >= 0.38 + this.lobTot * 0.17 + 0.25) this.recover(0.4);
        break;
      }
      case 'flip': {
        const T = 0.62;
        const want = this.evDist * ease(Math.min(1, this.t / (T - 0.06))), mv = want - this.evDone; this.evDone = want;
        this.pos.x += Math.sin(this.evYaw) * mv; this.pos.z += Math.cos(this.evYaw) * mv;
        m.pitch = -Math.PI * 2 * ease(clamp((this.t - 0.09) / 0.42, 0, 1));
        const j = clamp((this.t - 0.06) / 0.5, 0, 1); m.lift = 1.1 * 4 * j * (1 - j);
        this.ghT -= dt; if (this.ghT <= 0) { this.ghT = 0.09; this.h.spawnGhost(0.32, GHOST, 0.55); }
        if (this.t >= T) { m.pitch = 0; m.lift = 0; this.afterEvade(); }
        break;
      }
      case 'cart': {
        const T = 0.56;
        const want = this.evDist * ease(Math.min(1, this.t / (T - 0.04))), mv = want - this.evDone; this.evDone = want;
        this.pos.x += Math.sin(this.evYaw) * mv; this.pos.z += Math.cos(this.evYaw) * mv;
        const roll=clamp((this.t-.05)/.44,0,1);
        m.roll=-this.evSide*Math.PI*2*(.31*roll+.69*ease(roll));
        this.ghT -= dt; if (this.ghT <= 0) { this.ghT = 0.09; this.h.spawnGhost(0.32, GHOST, 0.55); }
        if (this.t >= T) { m.roll = 0; this.afterEvade(); }
        break;
      }
      case 'cstep': {   // a hop back out of reach, then the muzzle comes up (the glint is already on it)
        const q=clamp(this.t/.22,0,1),prev=clamp((this.t-dt)/.22,0,1);
        m.lift=.65*q*(1-q);
        const v=2.4*(ease(q)-ease(prev))/Math.max(.0001,dt);
        this.pos.x += Math.sin(this.csYaw) * v * dt; this.pos.z += Math.cos(this.csYaw) * v * dt;
        this.turn(dirP, 14, dt); this.aimT[0] = 1;
        if (this.t >= 0.22) { const cT = this.cueT, cL = this.cueLead; this.startFinisher('point'); this.cueT = cT; this.cueLead = cL; }
        break;
      }
      case 'taunt': {
        this.turn(dirP, 4, dt); this.look = 1;
        const tt = this.t * 1.25;
        m.spinR = Math.PI * 6 * ease(clamp((tt - 0.3) / 0.95, 0, 1));
        const blow = tt > 1.5 && tt < 1.95;
        this.h.mouthOverride = blow ? MOUTHS.oh : null;
        if (tt >= 2.4) { m.spinR = 0; this.h.mouthOverride = null; this.set('idle'); this.cool = 0.25; this.h.setExpression(FACE.grin); }
        break;
      }
      case 'recover': {
        this.turn(dirP, 8, dt); this.look = 1;
        if (this.t >= this.recT) { this.set('idle'); this.cool = this.rest(0.7, 1.3); this.h.setExpression(FACE.grin); }
        break;
      }
      case 'hit': {
        if (this.t >= this.hitDur) {
          if (this.hitN >= (ph ? 2 : 3) && this.evadeCD <= 0) { if (ph && this.counterCD <= 0 && Math.random() < 0.6) this.startCounter(); else this.startEvade('flip'); }
          else { this.set('idle'); this.cool = Math.max(this.cool, 0.35); this.anim.play('hbReady', { blend: 0.15 }); this.h.setExpression(FACE.grin); }
        }
        break;
      }
      case 'broken': {
        this.broken -= dt;
        if (Math.random() < dt * 12) { _a.set(this.pos.x + rand(-0.3, 0.3), this.pos.y + rand(0.5, 1.1), this.pos.z + rand(-0.3, 0.3)); G.vfx.sparks(_a, UP, 2, { speed: 3, color: [2.6, 2.0, 0.8], size: 0.05 }); }
        if (this.broken <= 0) { this.broken = 0; this.evadeCD = 0; this.startEvade('flip'); }
        break;
      }
      case 'phase': this.upPhase(dt); break;
      case 'rain': this.upRain(dt); break;
      case 'reload': {
        this.turn(dirP, 3, dt);
        if (Math.random() < dt * 14) { m.gun(Math.random() < 0.5 ? 0 : 1).muzzle(_a); G.vfx.glow(_a, 0.05, [0.9, 1.2, 1.4], 0.5, 0.9); }
        if (this.t >= (this.reloadT || 1.7)) { this.set('idle'); this.cool = 0.35; this.h.setExpression(FACE.grin); }
        break;
      }
      default: break;
    }
    // her shots landing: she cannot help crowing about it
    if (p.stats.hitsTaken > this.hits0) { this.hits0 = p.stats.hitsTaken; if (this.alive && this.state !== 'wait') { this.bark('land', LANDED[(this.said.land || 0) % LANDED.length], 2.2, { cd: 11 }); if (this.tauntCD <= 0) this.tauntDue = 1; } }
    this.homeBolts(); this.tickCross(dt); this.tickFan(); this.tickMines(dt); this.tickRain(dt); this.tickRings(dt);
    if (this.state !== 'phase') this.physics(dt);
    // guns: ease towards what the state asked for; recoil dies away
    const A = this.anim.add; A.fill(0);
    for (let i = 0; i < 2; i++) { this.recoil[i] = Math.max(0, this.recoil[i] - dt * 9); const o = i ? OFF.lh : OFF.rh; A[o + 2] -= this.recoil[i] * 0.07; A[o + 1] += this.recoil[i] * 0.03; }
    const kick=this.recoil[0]+this.recoil[1], shoulder=this.recoil[0]-this.recoil[1];
    this.backbeat=(this.backbeat||0)+(shoulder-(this.backbeat||0))*(1-Math.exp(-17*dt));
    A[OFF.chest] -= kick*2.2;
    A[OFF.chest+1] -= this.backbeat*7;
    A[OFF.hipR+1] += this.backbeat*4;
    A[OFF.hip+2] -= kick*.016;
    A[OFF.head+1] += this.backbeat*2;
    A[OFF.clavR+2] -= this.recoil[0]*5;
    A[OFF.clavL+2] += this.recoil[1]*5;
    const slide=this.state==='slide', anticipate=this.state==='slideWind';
    const dip=anticipate?Math.min(1,this.t/.27):slide?1:0;
    this.kneeLoad=(this.kneeLoad||0)+(dip-(this.kneeLoad||0))*(1-Math.exp(-dt*17));
    const lean=this.kneeLoad;
    A[OFF.hip+1]-=lean*.076;A[OFF.chest+2]+=lean*6.4;A[OFF.head+2]-=lean*5;
    A[OFF.lf+2]+=lean*.10;A[OFF.rf+2]-=lean*.078;A[OFF.rfr]+=lean*12;
    this.weightShift(dt,A);
    if (this.lensAim) { m.aimR += (1 - m.aimR) * Math.min(1, dt * 6); m.rollR = 0.5; m.aimAt.copy(G.camera.position); }   // card pose: down the lens
    else { m.rollR = 0; m.aimR += (this.aimT[0] - m.aimR) * Math.min(1, dt * 14); m.aimL += (this.aimT[1] - m.aimL) * Math.min(1, dt * 14); m.aimAt.set(p.pos.x, p.pos.y + 1.1, p.pos.z); }
    this.sync(dt);
    this.tickCue(dt);
    if (this.alive && this.state !== 'wait') G.hud.setBoss(this.hp / this.maxHp, this.broken > 0 ? this.broken / BROKEN_T : this.poise / this.maxPoise);
  }
  // Layer the feet and pelvis independently from the authored hand poses.
  // While firing she still travels sideways. Alternate the supporting foot
  // in distance space, then carry the last step into the next pose.
  weightShift(dt,A){
    const s=this.state,t=this.t;
    const pulse=(u)=>Math.sin(Math.PI*clamp(u,0,1));
    this.dance=(this.dance||0)+dt*1.7*2*Math.PI/.72;
    const w=this.dance, step=this.travel=(this.travel||0)+((s==='burst'?this.strafe:0)-(this.travel||0))*(1-Math.exp(-dt*16));
    const amount=Math.abs(step),cross=Math.sin(w),lift=Math.cos(w);
    A[OFF.lf]+=.109*cross*step;
    A[OFF.rf]-=.109*cross*step;
    A[OFF.lf+1]+=.089*Math.max(0,lift)*amount;
    A[OFF.rf+1]+=.089*Math.max(0,-lift)*amount;
    A[OFF.lf+2]+=.042*amount;
    A[OFF.rf+2]-=.042*amount;
    A[OFF.hip+1]-=amount*(.041+.032*cross*cross);
    A[OFF.hipR+2]+=step*lift*6;
    A[OFF.chest+2]-=step*(lift*4+6);
    A[OFF.head+2]+=step*4;
    const fan=s==='fanWind'?ease(clamp(t/.42,0,1)):s==='fan'?1-ease(clamp(t/.25,0,1))-.68*pulse((t-.095)/.57):0;
    const follow=s==='whip'?pulse(t/.26)-.83*pulse((t-.17)/.46):s==='point'?-.81*pulse((t-.27)/.36):0;
    const twist=fan+follow;
    A[OFF.hip]+=twist*.064;
    A[OFF.hipR+1]+=twist*8;
    A[OFF.chest+1]+=twist*12;
    A[OFF.head+1]-=twist*14;
    A[OFF.chest+2]-=twist*7;
    A[OFF.hip+1]-=Math.abs(twist)*.038;
    A[OFF.lf+2]+=fan*.092;
    A[OFF.rf+2]-=fan*.074;
    if(s==='phase'||s==='flip'||s==='cstep'){
      const jump=pulse(s==='cstep'?t/.22:(t-.05)/.51);
      A[OFF.lf+1]+=.104*jump;A[OFF.lf+2]+=.073*jump;
      A[OFF.rf+2]-=.117*jump;A[OFF.rfr]+=19*jump;
      A[OFF.hipR+1]+=12*jump;A[OFF.chest+1]-=10*jump;
    }
  }
  // sideways round the player, holding her favourite range; turns back from the arena wall
  roam(dt, d, dirP, sp) {
    const st = this.G.stage;
    this.strafeT -= dt;
    if (this.strafeT <= 0) { this.strafe *= -1; this.strafeT = rand(1.3, 2.7); }
    const a = dirP + Math.PI / 2 * this.strafe, ox = this.pos.x - st.cx, oz = this.pos.z - st.cz, rc = Math.hypot(ox, oz);
    if (rc > st.arena - 3 && (Math.sin(a) * ox + Math.cos(a) * oz) / rc > 0.15) { this.strafe *= -1; this.strafeT = rand(1.2, 2.2); }
    this.move(dirP + Math.PI / 2 * this.strafe, sp, dt);
    const io = d > 9.5 ? 1 : d < 6.0 ? -1 : 0;
    if (io) this.move(dirP, io * sp * 0.55, dt);
  }
  recover(dur) { this.set('recover'); this.recT = dur; this.anim.play('hbReady', { blend: 0.2 }); }
  // a pause between moves: shorter with every phase and with the difficulty's aggro
  rest(a, b) { return rand(a, b) / ((1 + 0.3 * this.phase) * (this.G.diff.aggro || 1)); }
  choose(d) {
    const ph = this.phase;
    this.nAtk++;
    if (ph && this.rainCD <= 0 && this.telesFree() >= 6 && this.mines.length === 0 && !this.cross) { this.startRain(); return; }
    // she only stops to crow when one of her shots has just landed
    if (this.tauntDue && d > 5) { this.tauntDue = 0; this.tauntCD = 14; this.startTaunt(); return; }
    const opts = [['burst', this.nAtk === 1 ? 50 : 3]];
    if (!this.cross && this.nAtk > 1) opts.push(['cross', ph ? 2.2 : 1.6]);
    if (d > 5) opts.push(['fan', 2]);
    if (d > 5.5 && d < 14) opts.push(['slide', ph ? 2.4 : 1.7]);
    if (this.mines.length === 0 && this.telesFree() >= 4) opts.push(['lob', 1.6]);
    let tot = 0;
    for (const o of opts) { if (o[0] === this.last) o[1] *= this.rep >= 1 ? 0.15 : 0.6; tot += o[1]; }
    let r = Math.random() * tot, pick = opts[0][0];
    for (const o of opts) { r -= o[1]; if (r <= 0) { pick = o[0]; break; } }
    this.rep = pick === this.last ? this.rep + 1 : 0; this.last = pick;
    if (pick === 'burst') this.startBurst(); else if (pick === 'fan') this.startFan(); else if (pick === 'slide') this.startSlide(); else if (pick === 'cross') { this.startCross(); this.cool = ph ? 0.9 : 3.6 / (this.G.diff.aggro || 1); } else this.startLob();
  }
  // ---- 三点バースト
  startBurst() { this.set('burst'); this.vol = 0; this.volN = this.phase ? 3 : 2; this.beginVolley(); }
  beginVolley() {
    this.ammo--; this.vt = 0; this.shots = 0; this.vCue = false; this.gi = this.vol % 2; this.strafe = this.gi ? -1 : 1; this.strafeT = 1.2;
    this.anim.play(this.gi ? 'hbShootL' : 'hbShootR', { blend: 0.16 }); this.h.setExpression(FACE.grin);
  }
  // ---- 扇撃ち
  startFan() { this.ammo -= 2; this.set('fanWind'); this.anim.play('hbFanWind', { blend: 0.1, force: true }); this.G.audio.sfx('charge', 0.5, 1.5); this.h.setExpression(FACE.grin); }
  // ---- スライディング
  startSlide() {
    this.set('slideWind'); this.anim.play('hbSlide', { blend: 0.24, force: true }); this.G.audio.sfx('warn', 0.5, 1.5); this.h.setExpression(FACE.grin);
    this.bark('slide', 'いっただき〜！', 1.6, { cd: 9 });
  }
  startFinisher(kind, chained) {
    this.set(kind); this.hitDone = 0; this.dropPlan = false;
    this.yaw += clamp(angDiff(this.yaw, this.dirP()), -0.7, 0.7);
    if (kind === 'whip') { this.anim.play('hbWhip', { blend: 0.04, force: true }); this.h.setExpression(FACE.shout); this.G.audio.sfx('swing', 0.9, 1.3); }
    else { this.anim.play('hbPoint', { blend: chained ? 0.14 : 0.04, force: true, time: chained ? 0.07 : 0 }); this.h.setExpression(FACE.wink); }
  }
  // ---- フォトン・マイン
  startLob() {
    this.set('lob'); this.lobN = 0; this.lobTot = this.phase ? 4 : 3;
    this.anim.play('hbLob', { blend: 0.16, force: true }); this.G.audio.sfx('charge', 0.5, 1.2); this.h.setExpression(FACE.cat);
    this.bark('mine', '置きボム、踏んじゃダメだよ〜？', 2.2, { cd: 9 });
  }
  launchMine(i) {
    const G = this.G, p = G.player, gi = i % 2, sp = Math.hypot(p.vel.x, p.vel.z);
    let tx, tz;
    if (i === 0) { tx = p.pos.x; tz = p.pos.z; }
    else if (i === 1 && sp > 2) { tx = p.pos.x + p.vel.x * 0.75; tz = p.pos.z + p.vel.z * 0.75; }
    else { const a = Math.random() * Math.PI * 2, r = rand(2.8, 4.6); tx = p.pos.x + Math.sin(a) * r; tz = p.pos.z + Math.cos(a) * r; }
    this.inArena(_b.set(tx, 0, tz), 1.0);
    const tele = this.tele(_b.x, _b.z, MINE_R);
    if (!tele) return;
    this.m.gun(gi).muzzle(_a);
    const mine = this.minePool.pop() || this.newMine();
    mine.mesh.visible = true; mine.setHeat(0);
    this.mines.push({ mine, from: _a.clone(), to: V(_b.x, G.stage.groundY, _b.z), t: 0, fly: 0.72, fuse: 0.58, tele, landed: false, spin: rand(5, 9) });
    this.m.kick(gi); this.recoil[gi] = 1.4; G.audio.sfx('shot', 0.8, 0.55); G.vfx.flare(_a, 1.3, CY, 0.1);
  }
  newMine() { const mn = buildMine(); mn.mesh.visible = false; this.G.scene.add(mn.mesh); (this.allMines || (this.allMines = [])).push(mn); return mn; }
  tickMines(dt) {
    const G = this.G;
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const M = this.mines[i], mesh = M.mine.mesh, tot = M.fly + M.fuse;
      M.t += dt; M.tele.w = Math.min(1, M.t / tot);
      if (M.t < M.fly) {
        const k = M.t / M.fly;
        mesh.position.lerpVectors(M.from, M.to, k); mesh.position.y = lerp(M.from.y, M.to.y + 0.13, k) + 3.0 * 4 * k * (1 - k);
        mesh.rotation.x += dt * M.spin; mesh.rotation.z += dt * M.spin * 0.7;
        if (dt > 0) G.vfx.glow(mesh.position, 0.3, CY, 0.12);
      } else {
        if (!M.landed) { M.landed = true; mesh.position.set(M.to.x, M.to.y + 0.13, M.to.z); mesh.rotation.set(0, mesh.rotation.y, 0); G.audio.sfx('ui', 0.7, 0.8); G.vfx.sparks(mesh.position, UP, 6, { speed: 3, color: CY, size: 0.05 }); }
        const k = (M.t - M.fly) / M.fuse;
        M.mine.setHeat(Math.sin(M.t * (22 + 40 * k)) > 0 ? 0.35 + 0.65 * k : 0);
        mesh.rotation.y += dt * 3;
        if (M.t >= tot) { this.explodeMine(M); this.mines.splice(i, 1); }
      }
    }
  }
  explodeMine(M) {
    const G = this.G;
    this.untele(M.tele); M.mine.mesh.visible = false; this.minePool.push(M.mine);
    _a.set(M.to.x, M.to.y + 0.3, M.to.z);
    G.vfx.burst(_a, 34, { speed: 9, color: [0.8, 2.2, 2.6] }); G.vfx.flare(_a, 3.4, [1.2, 2.4, 2.8], 0.16);
    G.vfx.ring(_b.set(M.to.x, M.to.y + 0.06, M.to.z), 0.4, MINE_R * 1.12, [0.6, 2.2, 2.8], 0.35);
    G.audio.sfx('explode', 0.6, 1.1); G.cam.shake(0.3);
    this.skyBolt(M.to.x, M.to.z, CY, 0.34, 1.0); this.firework(M.to.x, M.to.z, 5.5 + Math.random() * 2, WORKS[(Math.random() * WORKS.length) | 0], 0.05);
    this.blast(M.to.x, M.to.z, MINE_R, 105, 9);
  }
  // a mine left at her own feet as she flips away (short fuse: 0.7 from the drop)
  dropMine() {
    const G = this.G, tele = this.tele(this.pos.x, this.pos.z, MINE_R);
    if (!tele) return;
    const mine = this.minePool.pop() || this.newMine();
    mine.mesh.visible = true; mine.setHeat(0); this.m.gun(1).muzzle(_a);
    this.mines.push({ mine, from: _a.clone(), to: V(this.pos.x, G.stage.groundY, this.pos.z), t: 0, fly: 0.12, fuse: 0.58, tele, landed: false, spin: 6 });
    G.audio.sfx('shot', 0.8, 0.55);
  }
  // ---- ガンビット・クロスファイア: the four bits fly out round the player, take aim (laser sights) and fire in turn.
  // snipe: only one of them, from where it hangs. Their bolts are slow, glint PARRY_LEAD ahead like the fan's, and come back
  // to HER when parried.
  startCross(snipe) {
    const G = this.G, p = G.player, m = this.m, ph = this.phase, gy = G.stage.groundY;
    if (snipe) {
      const i = Math.floor(Math.random() * 4), b = m.bits[i];
      b.free = true; b.tgt.copy(b.pos); b.tgt.y += 0.5;
      this.cross = { t: 0, n: 0, list: [i], T: [0], fly: 0.25, aim: 0.55 };
      return;
    }
    const base = Math.random() * Math.PI * 2;
    for (let i = 0; i < 4; i++) { const b = m.bits[i], a = base + i * Math.PI / 2 + (i % 2 ? 0.25 : 0); this.inArena(_a.set(p.pos.x + Math.sin(a) * 7.5, 0, p.pos.z + Math.cos(a) * 7.5), 0.8); b.free = true; b.tgt.set(_a.x, gy + 1.5, _a.z); }
    // four separate beats / two pairs / three and a late one: each gap longer than the parry's afterglow needs its own press
    this.cross = { t: 0, n: 0, list: [0, 2, 1, 3], T: ph >= 2 ? [0, 0.3, 0.6, 1.55] : ph === 1 ? [0, 0.3, 1.2, 1.5] : [0, 0.85, 1.7, 2.55], fly: 0.75, aim: 0.5 };
    G.audio.sfx('spawn', 0.6, 1.4); this.bark('cross', 'ビットちゃん、囲んじゃえ〜！', 2.0, { cd: 12 });
  }
  tickCross(dt) {
    const X = this.cross; if (!X) return;
    const G = this.G, p = G.player, m = this.m, t0 = X.fly + X.aim, N = X.list.length;
    X.t += dt;
    for (const i of X.list) m.bits[i].aim.set(p.pos.x, p.pos.y + 1.05, p.pos.z);
    for (let k = X.n; k < N; k++) { const b = m.bits[X.list[k]], lit = X.t > t0 + X.T[k] - 0.5; if (dt > 0) G.vfx.glow(b.pos, lit ? 0.5 : 0.32, CY, 0.07); if (X.t > X.fly) G.vfx.beam(b.pos, b.aim, lit ? 0.1 : 0.04, CY, lit ? 0.85 : 0.4); }
    while (X.n < N && X.t >= t0 + X.T[X.n]) {
      const i = X.list[X.n++];
      m.bitMuzzle(i, _a); _b.copy(m.bits[i].aim).sub(_a).normalize();
      G.spawnBolt(_a, _b, 13, 44 * G.diff.dmg, this, BOLT, { life: 1.8, size: 0.26 });
      const pb = G.projectiles[G.projectiles.length - 1]; pb.cued = true; this.fanB.push(pb);
      G.vfx.flare(_a, 0.9, [2.6, 2.2, 0.8], 0.08); G.audio.sfx('shot', 0.6, 1.5); m.bitHeat = 1;
    }
    if (X.n >= N && X.t >= t0 + X.T[N - 1] + 0.45) { for (const i of X.list) m.bits[i].free = false; this.cross = null; }
  }
  // ---- answer to being crowded (phase 2 on): hop back, muzzle up, fire. Blockable; parrying it is an opening
  startCounter() {
    const dirP = this.dirP();
    this.evadeCD = 1.0; this.counterCD = 3.5 / (this.G.diff.aggro || 1); this.hitN = 0; this.nearT = 0; this.chain = false;
    this.h.mouthOverride = null; this.m.spinR = 0;
    this.set('cstep'); this.csYaw = dirP + Math.PI; this.yaw = dirP;
    this.anim.play('hbPoint', { blend: 0.08, force: true }); this.h.setExpression(FACE.cat);
    this.h.spawnGhost(0.3, GHOST, 0.5); this.G.audio.sfx('dodge', 0.8, 1.4);
    this.cueParry(0.22 + POINT_T - PARRY_LEAD);
  }
  startReload() {
    const G = this.G;
    this.ammo = 7; this.reloadT = (1.5 - 0.2 * this.phase);
    this.set('reload'); this.anim.play('hbReload', { blend: 0.2, force: true }); this.h.setExpression(FACE.surprised);
    G.audio.sfx('ui', 0.8, 0.7);
    this.bark('reload', (this.said.reload || 0) % 2 ? 'リロード、リロード！' : 'ふぅ〜、弾切れ！ ちょ、ちょっとタンマ！', 1.8, { cd: 5 });
  }
  // ---- escapes
  pickSide(dirP) {
    const st = this.G.stage; let best = 1, bd = -1e9;
    for (const s of [1, -1]) { const a = dirP + s * (Math.PI / 2 + 0.25), x = this.pos.x + Math.sin(a) * 4.8, z = this.pos.z + Math.cos(a) * 4.8, room = st.arena - Math.hypot(x - st.cx, z - st.cz) + Math.random() * 1.5; if (room > bd) { bd = room; best = s; } }
    return best;
  }
  startEvade(kind) {
    const G = this.G, st = G.stage, dirP = this.dirP();
    this.evadeCD = (this.phase ? 2.0 : 2.8) / (this.G.diff.aggro || 1); this.hitN = 0; this.nearT = 0; this.cueT = 0; this.chain = false;
    this.h.mouthOverride = null; this.m.spinR = 0;
    let yaw = dirP + Math.PI + rand(-0.5, 0.5), dist = 6.2;
    if (kind === 'flip' && Math.hypot(this.pos.x + Math.sin(yaw) * dist - st.cx, this.pos.z + Math.cos(yaw) * dist - st.cz) > st.arena - 1.5) kind = 'cart';   // no room behind her: go round instead
    if (kind === 'cart') { this.evSide = this.pickSide(dirP); yaw = dirP + this.evSide * (Math.PI / 2 + 0.25); dist = 4.8; }
    this.evYaw = yaw; this.evDist = dist; this.evDone = 0; this.yaw = dirP;
    this.set(kind); this.h.setExpression(FACE.cat);
    this.anim.play(kind === 'flip' ? 'hbFlip' : this.evSide > 0 ? 'hbCartL' : 'hbCartR', { blend: 0.05, force: true });
    G.audio.sfx('dodge', 0.9, 1.2); this.h.spawnGhost(0.4, GHOST, 0.55); this.ghT = 0.08;
  }
  afterEvade() { this.set('idle'); this.anim.play('hbReady', { blend: 0.12 }); this.cool = this.phase ? 0.12 : this.rest(0.25, 0.5); this.h.setExpression(FACE.grin); }
  // ---- taunt
  startTaunt() {
    this.set('taunt'); this.anim.play('hbTaunt', { blend: 0.25, force: true, speed: 1.25 }); this.h.setExpression(FACE.wink);
    this.bark('taunt', TAUNTS[(this.said.taunt || 0) % TAUNTS.length], 2.2, { cd: 6 });
  }
  // ---- phase 2: a backflip to the middle of the arena, a word, and the signature
  startPhase() {
    const G = this.G, st = G.stage;
    this.phase++; if (this.phase >= 2) this.immortal = false; this.speed = 3.8 + 0.4 * this.phase; this.hittable = false; this.ammo = 7; this.broken = 0; this.poise = this.maxPoise; this.cueT = 0; this.hitN = 0; this.chain = false;
    this.stopRain(); this.m.spinR = 0; this.m.roll = 0; this.h.mouthOverride = null;
    this.cross = null; for (const b of this.m.bits) b.free = false;
    this.set('phase'); this.phFrom = this.pos.clone(); this.phLanded = false; this.phPosed = false; this.ghT = 0;
    this.yaw = Math.atan2(this.pos.x - st.cx, this.pos.z - st.cz) || this.yaw;   // back to the centre: she flips there backwards
    this.vel.set(0, 0, 0);
    this.anim.play('hbFlip', { blend: 0.05, force: true, speed: 0.62 / 0.8 }); this.h.setExpression(FACE.cat);
    G.audio.sfx('dodge', 0.9, 1.0); G.slowMo(0.5, 0.5);
    _a.set(this.pos.x, this.pos.y + 0.08, this.pos.z); G.vfx.ring(_a, 0.3, 3.4, CY, 0.4);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.4; this.firework(st.cx + Math.sin(a) * 7, st.cz + Math.cos(a) * 7, 8 + (i % 3) * 2, WORKS[i % WORKS.length], 0.25 + i * 0.16); }
  }
  upPhase(dt) {
    const G = this.G, st = G.stage, m = this.m, T = 0.8;
    if (this.t < T) {
      const k = ease(Math.min(1, this.t / (T - 0.06)));
      this.warp(lerp(this.phFrom.x, st.cx, k), lerp(this.phFrom.z, st.cz, k));
      m.pitch = -Math.PI * 2 * ease(clamp((this.t - 0.12) / 0.55, 0, 1));
      const j = clamp((this.t - 0.08) / 0.66, 0, 1); m.lift = 2.4 * 4 * j * (1 - j);
      this.ghT -= dt; if (this.ghT <= 0) { this.ghT = 0.07; this.h.spawnGhost(0.4, GHOST, 0.55); }
    } else if (!this.phLanded) {
      this.phLanded = true; m.pitch = 0; m.lift = 0; this.warp(st.cx, st.cz); this.yaw = this.dirP();
      this.anim.play('hbLand', { blend: 0.05, force: true }); this.h.setExpression(FACE.grin);
      this.form(this.phase, this.phase >= 2 ? 'ラストステージ' : 'ボーナスステージ');      // she lands changed (a14)
      _a.set(this.pos.x, this.pos.y + 0.08, this.pos.z); G.vfx.ring(_a, 0.4, 5, [1.0, 2.2, 2.6], 0.5); G.vfx.burst(_a, 30, { speed: 8, color: [1.8, 1.6, 0.6] });
      G.audio.sfx('stomp', 0.7); G.cam.shake(0.4);
      this.bark('phase' + this.phase, this.phase >= 2 ? 'うそ、ここまで来ちゃう！？ ……いいよ、ラストステージ！ 全弾もってけ〜！' : 'あはっ、姫ちゃんやるぅ！ ——じゃ、ボーナスステージ、いっくよー！', 3.4, { force: true });
    } else {
      this.turn(this.dirP(), 6, dt);
      if (!this.phPosed && this.t >= T + 0.75) { this.phPosed = true; this.anim.play('hbPose', { blend: 0.3, force: true }); this.h.setExpression(FACE.wink); }
      if (this.t >= T + 1.9) { this.hittable = true; this.startRain(); }
    }
  }
  // ---- 電脳花火・スターマイン: she empties both guns into the sky and it comes down in waves
  startRain() {
    const G = this.G;
    // kind 0 (phase 2): waves of discs that chase her. kind 1 (last stage): cages with one way out
    this.rainKind = this.phase >= 2 ? 1 : 0;
    this.dmgMul = 0.35;   // a photon screen covers her while she fires: the opening is the reload afterwards
    this.set('rain'); this.rainCD = 34 / (G.diff.aggro || 1); this.wave = 0; this.waveN = this.rainKind ? 3 : 4; this.rf = 0; this.cosT = 0; this.m.bitSpin = 0.01;
    this.anim.play('hbRainUp', { blend: 0.18, force: true }); this.h.setExpression(FACE.shout);
    G.hud.toast(this.rainKind ? '電脳花火・ラストステージ' : '電脳花火・スターマイン'); G.audio.sfx('ultStart', 0.6);
    _a.set(this.pos.x, this.pos.y + 0.08, this.pos.z); G.vfx.ring(_a, 0.4, 6, [1.0, 2.2, 2.6], 0.6);
    { const st = G.stage; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = 6 + (i % 2) * 3.5; this.firework(st.cx + Math.sin(a) * r, st.cz + Math.cos(a) * r, 9 + (i % 4) * 1.8, WORKS[i % WORKS.length], 0.2 + i * 0.22); } }
  }
  upRain(dt) {
    const G = this.G, p = G.player, st = G.stage, m = this.m;
    this.yaw += dt * 7.5; m.bitSpin += dt * 3.2;
    const K = this.rainKind, T0 = K ? 0.8 : 0.7, GAP = K ? 2.3 : 1.15;
    // the guns blaze at the sky
    this.rf -= dt;
    if (this.rf <= 0 && this.wave < this.waveN + 1) {
      this.rf = 0.075; const gi = (this.rfN = (this.rfN || 0) + 1) % 2;
      m.gun(gi).muzzle(_a); m.kick(gi);
      this.strikes.push({ up: 1, x: _a.x, y: _a.y, z: _a.z, sx: rand(-2, 2), sz: rand(-2, 2), t: 0, dur: 0.1, w: 0.2, col: BOLT });
      G.vfx.flare(_a, 0.8, [2.6, 2.2, 0.8], 0.06);
      if (gi) G.audio.sfx('shot', 0.35, 1.5 + Math.random() * 0.3);
    }
    // waves: one disc on the player, one where she is heading, the rest scattered near her, each a beat after the last
    if (K && this.wave < this.waveN && this.t >= T0 + this.wave * GAP) {
      // a cage: five discs round her with one gap (lit in cyan), then the middle goes too. Out through the gap, or wait for
      // the ring to burst and step into where it was.
      this.wave++;
      this.inArena(_b.set(p.pos.x, 0, p.pos.z), 6.2); const ox = _b.x, oz = _b.z, g = Math.random() * Math.PI * 2;
      for (let k = 1; k <= 5; k++) { const a = g + k * Math.PI / 3; this.rainQ.push({ x: ox + Math.sin(a) * 3.9, z: oz + Math.cos(a) * 3.9, t: 0, fill: 1.05, tele: null, r: 2.0 }); }
      this.rainQ.push({ x: ox, z: oz, t: -0.6, fill: 1.0, tele: null, r: 2.3 });
      this.gate = { x: ox, z: oz, a: g, t: 1.05 };
      G.audio.sfx('warn', 0.5, 1.2);
    }
    if (this.gate) { const q = this.gate; q.t -= dt; const sx = Math.sin(q.a), sz = Math.cos(q.a), gy = st.groundY + 0.08; G.vfx.beam(_a.set(q.x + sx * 0.8, gy, q.z + sz * 0.8), _b.set(q.x + sx * 6.5, gy, q.z + sz * 6.5), 0.55, CY, 0.55 + 0.3 * Math.sin(this.t * 30)); if (q.t <= 0) this.gate = null; }
    if (!K && this.wave < this.waveN && this.t >= 0.7 + this.wave * 1.15) {
      this.wave++;
      const pts = [];
      const add = (x, z) => { this.inArena(_b.set(x, 0, z), 0.8); for (const q of pts) if (Math.hypot(q[0] - _b.x, q[1] - _b.z) < 3.0) return; pts.push([_b.x, _b.z]); };
      add(p.pos.x, p.pos.z);
      if (Math.hypot(p.vel.x, p.vel.z) > 2) add(p.pos.x + p.vel.x * 0.6, p.pos.z + p.vel.z * 0.6);
      for (let n = 0; n < 40 && pts.length < 5; n++) { const a = Math.random() * Math.PI * 2, r = rand(3.2, 8.5); add(p.pos.x + Math.sin(a) * r, p.pos.z + Math.cos(a) * r); }
      pts.forEach((q, i) => this.rainQ.push({ x: q[0], z: q[1], t: -0.1 * i, fill: 0.72, tele: null }));
      G.audio.sfx('warn', 0.4, 1.4);
    }
    // far streaks with no disc under them are only light: the rain is everywhere, the danger is where the discs are
    this.cosT -= dt;
    if (this.cosT <= 0 && this.t > 0.6 && this.wave <= this.waveN) {
      this.cosT = 0.09;
      for (let n = 0; n < 6; n++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (st.arena - 1), x = st.cx + Math.sin(a) * r, z = st.cz + Math.cos(a) * r; if (Math.hypot(x - p.pos.x, z - p.pos.z) > 7) { this.strikes.push({ x, z, sx: 3, sz: 1.5, t: 0, dur: 0.16, w: 0.09, col: [0.5, 1.5, 1.9], far: 1 }); break; } }
    }
    if (this.wave >= this.waveN && this.rainQ.length === 0 && this.t >= T0 + this.waveN * GAP - (K ? 0.6 : 0)) {
      m.bitSpin = 0; this.reloadT = 1.7 - 0.2 * this.phase; this.ammo = 7; this.dmgMul = 1;
      this.set('reload'); this.yaw = this.dirP(); this.anim.play('hbReload', { blend: 0.25, force: true }); this.h.setExpression(FACE.surprised);
      this.bark('reload', 'ふぅ〜、弾切れ！ ちょ、ちょっとタンマ！', 2.4, { force: !G.hud.sayCur, cd: 6 });
    }
  }
  tickRain(dt) {
    const G = this.G, gy = G.stage.groundY;
    for (let i = this.rainQ.length - 1; i >= 0; i--) {
      const q = this.rainQ[i]; q.t += dt;
      if (q.t < 0) continue;
      const R = q.r || RAIN_R;
      if (!q.tele) { q.tele = this.tele(q.x, q.z, R); if (!q.tele) { this.rainQ.splice(i, 1); continue; } }
      q.tele.w = Math.min(1, q.t / q.fill);
      if (q.t >= q.fill) {
        this.untele(q.tele); this.rainQ.splice(i, 1);
        this.strikes.push({ x: q.x, z: q.z, sx: 3, sz: 1.5, t: 0, dur: 0.2, w: 0.55, col: [1.2, 2.2, 2.6] });
        _a.set(q.x, gy + 0.06, q.z);
        G.vfx.ring(_a, 0.3, R * 1.1, [0.8, 2.2, 2.8], 0.3); G.vfx.burst(_a, 18, { speed: 8, color: [1.8, 1.8, 0.8] }); G.vfx.flare(_b.set(q.x, gy + 0.4, q.z), 2.6, [1.4, 2.4, 2.8], 0.12);
        G.audio.sfx('explode', 0.4, 1.5); G.cam.shake(0.18);
        if (Math.random() < 0.5) this.firework(q.x, q.z, 6 + Math.random() * 3, WORKS[(Math.random() * WORKS.length) | 0], 0.1);
        this.blast(q.x, q.z, R, 95, 7);
      }
    }
  }
  // beams are immediate-mode: every live streak is drawn each frame
  drawFx(raw) {
    super.drawFx(raw);
    const G = this.G, gy = G.stage.groundY;
    for (let i = this.strikes.length - 1; i >= 0; i--) {
      const s = this.strikes[i]; s.t += raw;
      const k = s.t / s.dur;
      if (k >= 1) { this.strikes.splice(i, 1); continue; }
      if (s.up) { _a.set(s.x, s.y, s.z); _b.set(s.x + s.sx, s.y + 16, s.z + s.sz); }
      else { _a.set(s.x + s.sx, gy + 24, s.z + s.sz); _b.set(s.x, gy, s.z); }
      G.vfx.beam(_a, _b, s.w * (1 - k * 0.5), s.col, (1 - k) * (s.far ? 0.6 : 1));
    }
    if (this.shotFx && this.shotFx.t > 0) { const f = this.shotFx; f.t -= raw; const k = Math.max(0, f.t / 0.14); G.vfx.beam(f.a, f.b, 0.5 * k + 0.05, [2.6, 2.2, 1.0], k); }
  }
  // ------------------------------------------------------------ scenes
  *intro(flow) {
    const G = this.G, p = G.player, hud = G.hud, cam = G.cam, st = G.stage, gy = st.groundY, m = this.m, h = this.h;
    const bx = st.cx, bz = st.cz + 9.5, px = p.pos.x, pz = p.pos.z;
    const again = HibanaBoss.met; HibanaBoss.met = true;
    // she drops out of the neon sky, turning over once on the way down
    this.pos.set(bx, gy, bz); this.yaw = Math.PI; m.lift = 17; this.gazeMode = 'player';
    this.anim.play('hbFlip', { blend: 0, force: true, time: 0.3 }); this.anim.speed = 0;
    h.setExpression(FACE.grin); this.sync(0); h.resetSoft();
    cam.play(() => ({ pos: [bx + 2.6, gy + 0.7, bz - 5.4], tgt: [bx, gy + 1.05 + Math.min(6.5, m.lift * 0.8), bz], fov: 46 }));
    yield 0.25;
    hud.say('？？？', again ? 'コンティニューだね、姫ちゃん！' : 'はーい、そこまで！ 電脳街の関所は、通行止めでーす。', again ? 2.4 : 3.2); h.talk = again ? 1.8 : 2.6;
    let t = 0; const T = 0.8; let gh = 0;
    while (t < T) {
      const dt = yield null; t += dt; gh -= dt;
      const k = Math.min(1, t / T);
      m.lift = 17 * (1 - k * k); m.pitch = -Math.PI * 2 * (1 - ease(k));
      if (gh <= 0) { gh = 0.07; h.spawnGhost(0.4, GHOST, 0.55); }
    }
    m.lift = 0; m.pitch = 0;
    this.anim.play('hbLand', { blend: 0.04, force: true });
    _a.set(bx, gy + 0.08, bz); G.vfx.ring(_a, 0.4, 5.5, [1.0, 2.2, 2.6], 0.55); G.vfx.ring(_a, 0.2, 3, [2.6, 2.2, 0.8], 0.4); G.vfx.burst(_a, 40, { speed: 9, color: [1.8, 1.6, 0.6] });
    G.audio.sfx('stomp', 0.8); cam.shake(0.5);
    // her gun-bits catch up with her and wheel round once before they fall in behind her shoulders
    { let q = 0; m.bitSpin = 0.01; while (q < 0.9) { const dt = yield null; q += dt; m.bitSpin += dt * 8; } m.bitSpin = 0; }
    if (again) {
      this.anim.play('hbPose', { blend: 0.4, force: true }); h.setExpression(FACE.wink); this.lensAim = true;
      cam.play((tt) => { const k = ease(Math.min(1, tt / 3)); return { pos: [bx - lerp(1.45, 1.0, k), gy + lerp(0.6, 0.92, k), bz - lerp(3.7, 2.7, k)], tgt: [bx, gy + lerp(0.95, 1.2, k), bz], fov: 36 }; });
      hud.say('ヒバナ', '——もう一回、遊ぼ！ 今度こそハイスコア！', 2.8);
      yield 2.6;
      return;
    }
    // up on her feet, a pistol spinning on her finger
    this.anim.play('hbTaunt', { blend: 0.4, force: true }); h.setExpression(FACE.smile);
    cam.play((tt) => { const k = ease(Math.min(1, tt / 3)); return { pos: [bx - lerp(1.5, 1.0, k), gy + 1.4, bz - lerp(3.0, 2.3, k)], tgt: [bx, gy + 1.32, bz], fov: 34 }; });
    t = 0;
    while (t < 2.3) { const dt = yield null; t += dt; m.spinR = Math.PI * 6 * ease(clamp((t - 0.3) / 0.95, 0, 1)); h.mouthOverride = t > 1.5 && t < 1.95 ? MOUTHS.oh : null; }
    m.spinR = 0; h.mouthOverride = null;
    // Kaguya
    cam.play((tt) => { const k = ease(Math.min(1, tt / 2.8)); return { pos: [px - lerp(1.4, 1.05, k), gy + 1.5, pz + lerp(2.1, 1.75, k)], tgt: [px, gy + 1.45, pz], fov: 34 }; });
    p.h.setExpression(FACE.neutral); p.exprLock = 3;
    hud.say('カグヤ', '……ヒバナ。姉さまの鉄砲玉が、門番ごっこ？', 3.0);
    this.anim.play('hbEasy', { blend: 0.4 });
    yield 3.4;
    // her answer, muzzle to her temple
    cam.play((tt) => { const k = ease(Math.min(1, tt / 3.4)); return { pos: [bx + lerp(0.95, 0.7, k), gy + 1.5, bz - lerp(2.0, 1.75, k)], tgt: [bx, gy + 1.46, bz], fov: 30 }; });
    this.anim.play('hbSalute', { blend: 0.3, force: true }); h.setExpression(FACE.cat);
    hud.say('ヒバナ', 'ごっこじゃないよ、姫ちゃん。師匠に「通すな」って言われてるの。', 3.6);
    yield 4.0;
    // and the invitation, down the sights (a13: the shot opens low on the whole of her, so the pose is read from the feet up, and then closes in)
    cam.play((tt) => { const k = ease(Math.min(1, tt / 4)); return { pos: [bx - lerp(1.45, 0.95, k), gy + lerp(0.6, 0.92, k), bz - lerp(3.7, 2.6, k)], tgt: [bx, gy + lerp(0.95, 1.2, k), bz], fov: 36, roll: lerp(-0.07, 0, k) }; });
    this.anim.play('hbPose', { blend: 0.25, force: true }); h.setExpression(FACE.wink); this.lensAim = true;
    // the bits fan out over her head and look down the lens with her
    for (const b of m.bits) { const a = (b.i - 1.5) * 0.62; b.free = true; b.tgt.set(bx + Math.sin(a) * 1.55, gy + 2.02 - Math.abs(b.i - 1.5) * 0.3, bz - 0.25); b.aim.copy(G.camera.position); }
    G.audio.sfx('glint', 0.8, 1.3); m.gunR.muzzle(_a); G.vfx.flare(_a, 1.6, [1.4, 2.4, 2.8], 0.2);
    hud.say('ヒバナ', '——だから、遊ぼ？ ハイスコア、更新させてもらうからね！', 3.4);
    yield 3.3;
  }
  *phantomOut() {
    const m = this.m; m.spinR = 0; this.h.mouthOverride = null; m.aimR = 0; m.aimL = 0; this.gazeMode = 'free'; this.h.setExpression(FACE.hurt);
    yield* super.phantomOut('hbKneel', GHOST, [1.2, 2.4, 2.8]);
  }
  *deathScene(flow) {
    const G = this.G, p = G.player, hud = G.hud, cam = G.cam, st = G.stage, gy = st.groundY, h = this.h, m = this.m;
    this.beginDefeat();
    m.spinR = 0; h.mouthOverride = null; m.aimR = 0; m.aimL = 0; this.gazeMode = 'free';
    this.anim.play('hbKneel', { blend: 0.1, force: true }); h.setExpression(FACE.hurt);
    const bx = this.pos.x, bz = this.pos.z, dir = this.yaw;   // she faces Kaguya
    cam.play((t) => { const k = ease(Math.min(1, t / 5)), a = dir + 0.85 - k * 0.3, r = 3.3 - k * 0.5; return { pos: [bx + Math.sin(a) * r, gy + 0.95, bz + Math.cos(a) * r], tgt: [bx, gy + 0.8, bz], fov: 34 }; });
    yield 1.7;
    this.anim.play('hbKneelIdle', { blend: 0.4 });
    hud.say('ヒバナ', 'うぅ〜……ま、負けたぁ！ ゲームオーバーじゃん……！', 3.0);
    yield 3.3;
    // Kaguya
    const kx = p.pos.x, kz = p.pos.z, kd = p.yaw;
    cam.play((t) => { const k = ease(Math.min(1, t / 3)), a = kd + 0.6 - k * 0.15; return { pos: [kx + Math.sin(a) * (2.3 - k * 0.3), gy + 1.5, kz + Math.cos(a) * (2.3 - k * 0.3)], tgt: [kx, gy + 1.45, kz], fov: 32 }; });
    p.h.setExpression(FACE.soft); p.exprLock = 99;
    hud.say('カグヤ', 'いい腕だったわ、ヒバナ。——関所、通してもらうわよ。', 3.2);
    yield 3.5;
    // she sulks, face turned away
    this.anim.play('hbSulk', { blend: 0.5 }); h.setExpression(FACE.half);
    cam.play((t) => { const k = ease(Math.min(1, t / 4.5)), a = dir - 0.95 + k * 0.2; return { pos: [bx + Math.sin(a) * (2.1 - k * 0.2), gy + 1.0, bz + Math.cos(a) * (2.1 - k * 0.2)], tgt: [bx, gy + 0.98, bz], fov: 30 }; });
    hud.say('ヒバナ', '……いいよ、通って。姫ちゃんの勝ち。', 2.6);
    yield 2.9;
    hud.say('ヒバナ', 'でも師匠は、あたしみたいに甘くないからね。……ちゃんと、勝ってきてよ？', 4.0);
    yield 4.3;
    // back on her feet for the last word, and gone
    this.gazeMode = 'player';
    this.anim.play('hbSalute', { blend: 0.45, force: true }); h.setExpression(FACE.wink);
    cam.play((t) => { const k = ease(Math.min(1, t / 3)), a = dir + 0.5; return { pos: [bx + Math.sin(a) * (2.6 - k * 0.3), gy + 1.4, bz + Math.cos(a) * (2.6 - k * 0.3)], tgt: [bx, gy + 1.35, bz], fov: 34 }; });
    hud.say('ヒバナ', '次はノーコンティニューで勝つから！ ——またね、姫ちゃん！', 3.2);
    yield 2.7;
    this.vanish(GHOST, [1.2, 2.4, 2.8]);
    yield 1.0;
    p.exprLock = 0; p.invuln = 0;
    this.remove = true;
  }
  dispose() {
    this.clearAttack();
    for (const mn of (this.allMines || [])) { this.G.scene.remove(mn.mesh); disposeSet(mn.set); }
    super.dispose();
  }
}
