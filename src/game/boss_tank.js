// BOSS 1 — multi-legged assault platform "Tsuchigumo" (土蜘蛛), Shibuya crossing. Six legs, a turret, an abdomen full of reactor.
// (flow.js drops it from the sky itself and then sets state = 'idle', hittable, targetable: see Flow.act1)
//
// Its hull is armoured: a blade on the plate does 40 %. Damage is done where it has been opened —
//   a front leg whose stab was PARRIED stays stuck in the road (2.4 s after the string): blows beside it do 130 %, and a
//     leg that has taken 1500 breaks — the machine goes down on that side;
//   five parried stabs, or some twenty of its own bolts sent back, break its poise: it collapses for 4.4 s with the core hatch open (120 %);
//   after a charge or a leap she got out of, it skids / sits splayed for a moment (100 %).
// It answers pressure: stand under it for a couple of seconds and it drops on her (圧殺).
//
// Moves (seconds; damage at normal):
//   脚突き  white  a front leg rises and stabs where she stands (it follows her until the glint, 0.35 before the blow): 90.
//                 form 1: one or two stabs; form 2: three on an uneven beat (0.75 / 0.55 / 1.0 after the leg starts to rise,
//                 impacts 0.85 and 1.3 apart: each needs its own parry); form 3: quicker, and half the strings end in 圧殺.
//   機銃    white  volleys of six bolts (31 each, 0.085 apart); the first bolt of each volley is cued by a glint on the
//                 muzzles 0.35 before it arrives. Two volleys 0.5 apart, a third after 0.75 in forms 2-3: one press covers
//                 a volley, each volley needs its own. Parried bolts go back to it.
//   誘導弾  red    four or five discs (r 2.3) that fill for 1.15-1.7 s: 75 each.
//   圧殺    red    rears up for 0.75 s over a disc of r 4.7 round itself and drops: 115, knock 12. Form 3: a shockwave runs out to 10.5 m (60).
//   薙ぎ払い red   (form 2+) charges its eye for 1.1 s while a thin line shows the sweep, then burns an arc of 143 degrees in 1.9 s:
//                 105. Cannot be guarded: dodge through the beam or get behind the nose. Form 3: it sweeps back again.
//   突進    red    (form 2+) crouches for 0.95 s at one end of a red lane (three discs and two ground lines), then runs it at 26 m/s: 120.
//                 It skids for 1.3 s at the far end.
//   跳躍    red    (form 3) leaps on her: disc r 5.6, 130, then a shockwave to 11 m (70).
// Forms change at 66 % and 33 %: the flank and brow armour blows off, then the deck — the reactor loop underneath runs hotter each time.
import { Enemy, PARRY_LEAD } from './enemies.js';
import { flexKnee } from '../char/walker_links.js';
import { makeTankModel, TANK_L0, TANK_L1, TANK_L2, TANK_LEGS } from '../char/mech_tank.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _k = V(), _ax = V(), _z = V(), _h2 = V(), _cd = V();
const _mb = new THREE.Matrix4();
const UP = V(0, 1, 0);
const angDiff = (a, b) => ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const ARMOUR = 0.4, BROKEN_T = 4.4, STAB_R = 2.3, SLAM_R = 4.7, LEG_HP = 1500, STUCK_T = 2.4, HULL_Y = 2.45;
const MOUNTS = [[1.55, -0.1, 1.45], [-1.55, -0.1, 1.45], [1.7, -0.1, 0.1], [-1.7, -0.1, 0.1], [1.55, -0.1, -1.25], [-1.55, -0.1, -1.25]];
const HOMES = [[4.5, 4.9], [-4.5, 4.9], [5.9, 0.55], [-5.9, 0.55], [4.7, -4.2], [-4.7, -4.2]];
const GROUP = [0, 1, 1, 0, 0, 1];   // tripod gait
const RED = [3, 0.5, 0.45];

export class TankBoss extends Enemy {
  constructor(G, x, z) {
    super(G, 'tank', x, z);
    this.isBoss = true; this.name = '多脚戦機 土蜘蛛'; this.en = 'ASSAULT PLATFORM "TSUCHIGUMO"';
    this.hp = this.maxHp = 12000 * G.diff.hp; this.poise = this.maxPoise = 240; this.radius = 2.3; this.hitHeight = 1.5; this.poiseMul = 0.28;
    this.glow = [1.0, 0.25, 0.2];
    this.sets = [];
    this.hullY = HULL_Y; this.hullYT = HULL_Y; this.hullRate = 6; this.tilt = 0; this.tiltT = 0; this.roll = 0;
    this.phase = 0; this.cool = 1.5; this.atk = null; this.lastAtk = null; this.nearT = 0; this.heat = 0;
    this.turretYaw = 0;
    this._build();
    this.state = 'wait'; this.hittable = false; this.targetable = false;
    this.teles = []; this.missiles = [];
    this.laserYaw = 0; this.told = {};
  }
  // model: a single realistic-material skinned mesh (char/mech_tank.js). hull / turret / abdomen / armour shells / leg links are bones.
  _build() {
    const G = this.G, M = makeTankModel();
    this.model = M; this.mset = M.set; this.sets = [M.set];
    this.root = M.root; G.scene.add(this.root);
    this.hull = M.hull; this.turret = M.turret; this.eye = M.eye; this.muzzles = M.muzzles;
    // the fight drives the eye flash and the core hatch through these two; updateModel turns them into glow levels
    this.eyeSet = { uniforms: { uFlash: { value: new THREE.Vector4(1, 1, 1, 0) } } };
    this.coreSet = { uniforms: { uOpen: { value: 0 } } };
    this.coreGlow = 0.3;
    this.legs = [];
    for (let i = 0; i < TANK_LEGS; i++) {
      this.legs.push({ i, mount: V(...MOUNTS[i]), home: V(HOMES[i][0], 0, HOMES[i][1]), cur: V(), from: V(), to: V(), stepT: 1, cx: M.legs[i].cx, up: M.legs[i].up, lo: M.legs[i].lo, sleeve: M.legs[i].sleeve, guide: M.legs[i].guide,
        override: null, grp: GROUP[i], stuck: 0, hp: LEG_HP, knee: V(), front: i < 2 });
    }
    this.plates = {};
    for (const k in M.plates) this.plates[k] = { b: M.plates[k], off: false, t: 0, v: V(), w: V() };
    this.stepGrp = 0; this.stepCool = 0;
    this.place(this.pos.x, this.pos.z, this.yaw);
  }
  place(x, z, yaw) {
    this.pos.set(x, this.G.stage.groundY, z); this.yaw = yaw;
    for (const l of this.legs) { this.homeWorld(l, l.cur); l.stepT = 1; }
    this.updateModel(0);
  }
  homeWorld(l, out) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    out.set(this.pos.x + l.home.x * c + l.home.z * s, this.pos.y, this.pos.z - l.home.x * s + l.home.z * c);
    return out;
  }
  updateModel(dt) {
    const hull = this.hull, G = this.G;
    this.sag=(this.sag||0)*Math.exp(-dt*11);
    this.rollLoad=(this.rollLoad||0)*Math.exp(-dt*9);
    // ---- stepping: two tripods take turns
    this.stepCool -= dt;
    let anyStep = false;
    for (const l of this.legs) if (l.stepT < 1) anyStep = true;
    const stepDur = this.quick ? 0.11 : 0.2;
    for (const l of this.legs) {
      if (l.override) { l.cur.copy(l.override); continue; }
      if (l.stuck > 0) continue;
      if (l.stepT < 1) {
        l.stepT = Math.min(1, l.stepT + dt / stepDur);
        const k = l.stepT, e = k * k * (3 - 2 * k);
        l.cur.lerpVectors(l.from, l.to, e); l.cur.y = this.pos.y + Math.sin(k * Math.PI)**2 * (this.quick?.53:.82);
        if(l.stepT>=1&&dt>0&&this.alive&&this.state!=='wait'){
          this.sag=Math.min(.11,this.sag+.038);
          this.rollLoad+=Math.sign(l.mount.x)*.011;
          if((this.nextRipple||0)<=G.time){
            G.vfx.ring(_a.copy(l.cur).setY(this.pos.y+.06),.08,.94,[.36,.69,1.04],.29);
            this.nextRipple=G.time+.095;
          }
        }
        if (l.stepT >= 1 && dt > 0 && this.state !== 'wait') { G.audio.sfx('step', 1.3, 0.5); _a.copy(l.cur); G.vfx.sparks(_a, UP, 3, { speed: 3, color: [0.6, 0.6, 1.0], size: 0.05 }); G.cam.shake(0.04); }
      } else if (!this.frozenLegs) {
        this.homeWorld(l, _a);
        const d = _a.distanceTo(l.cur);
        if (d > 1.25 && l.grp === this.stepGrp && this.stepCool <= 0) { l.from.copy(l.cur); l.to.copy(_a).addScaledVector(this.vel, 0.12); l.stepT = 0; this.pendingSwitch = true; }
      }
    }
    if (this.pendingSwitch && !anyStep) { let moving = false; for (const l of this.legs) if (l.stepT < 1) moving = true; if (!moving) { this.stepGrp = 1 - this.stepGrp; this.pendingSwitch = false; this.stepCool = 0.03; } }
    if (!anyStep && !this.pendingSwitch) { let need = false; for (const l of this.legs) if (l.grp === this.stepGrp && !l.override && l.stuck <= 0 && this.homeWorld(l, _a).distanceTo(l.cur) > 1.25) need = true; if (!need) this.stepGrp = 1 - this.stepGrp; }
    // ---- hull, turret, abdomen
    this.hullY += (this.hullYT - this.hullY) * Math.min(1, dt * this.hullRate);
    this.tilt += (this.tiltT - this.tilt) * Math.min(1, dt * 5);
    const bob = Math.sin(G.time * 2.2) * 0.05;
    hull.position.set(this.pos.x, this.pos.y + this.hullY + bob - this.sag + (this.jumpY || 0), this.pos.z);
    hull.rotation.set(this.tilt, this.yaw, this.roll - this.rollLoad + Math.sin(G.time * 1.3) * 0.015, 'YXZ');
    this.turret.rotation.y = this.turretYaw;
    this.model.abdomen.rotation.set(Math.sin(G.time * 1.7) * 0.03 - this.tilt * 0.5 + (this.state === 'broken' ? 0.18 : 0), Math.sin(G.time * 0.9) * 0.04, 0);
    // armour shells that have been blown off fly, tumble and are gone
    for (const k in this.plates) {
      const P = this.plates[k]; if (!P.off || P.t > 1.7) continue;
      P.t += dt; P.v.y -= 16 * dt;
      P.b.position.addScaledVector(P.v, dt); P.b.rotation.x += P.w.x * dt; P.b.rotation.y += P.w.y * dt; P.b.rotation.z += P.w.z * dt;
      if (P.t > 1.7) P.b.scale.setScalar(0.0001);
    }
    hull.updateMatrixWorld(true);
    // ---- legs: coxa swings out towards the foot, then a two-link solve to the claw
    for (const l of this.legs) {
      const H = _a.copy(l.mount).applyMatrix4(hull.matrixWorld);
      const F = _b.copy(l.cur);
      const out = _e.set(H.x - hull.position.x, 0, H.z - hull.position.z).normalize();
      _cd.set(F.x - H.x, 0, F.z - H.z); if (_cd.lengthSq() < 1e-4) _cd.copy(out); _cd.normalize();
      // (never folded back across the hull)
      if (_cd.dot(out) < 0.25) _cd.addScaledVector(out, 0.25 - _cd.dot(out)).normalize();
      _cd.y = 0.22; _cd.normalize();
      const H2 = _h2.copy(H).addScaledVector(_cd, TANK_L0);
      const d3 = _c.subVectors(F, H2); let dist = d3.length();
      const maxD = (TANK_L1 + TANK_L2) * 0.995; if (dist > maxD) { d3.multiplyScalar(maxD / dist); dist = maxD; F.copy(H2).add(d3); }
      const dir = _d.copy(d3).normalize();
      const pole = out.multiplyScalar(0.55).add(UP);
      pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const cosA = (TANK_L1 * TANK_L1 + dist * dist - TANK_L2 * TANK_L2) / (2 * TANK_L1 * dist);
      const A = Math.acos(Math.max(-1, Math.min(1, cosA)));
      const K = _k.copy(H2).addScaledVector(dir, Math.cos(A) * TANK_L1).addScaledVector(pole, Math.sin(A) * TANK_L1);
      l.knee.copy(K);
      // each rigid piece: Y along the link, X = hinge axis (normal of the leg plane)
      const ax = _ax.subVectors(K, H2).cross(_c.subVectors(F, K)).normalize();
      _c.subVectors(K, H2).normalize();
      l.up.position.copy(H2).add(K).multiplyScalar(0.5); l.up.quaternion.setFromRotationMatrix(_mb.makeBasis(ax, _c, _z.crossVectors(ax, _c)));
      _c.subVectors(K, F).normalize();
      l.lo.position.copy(K).add(F).multiplyScalar(0.5); l.lo.quaternion.setFromRotationMatrix(_mb.makeBasis(ax, _c, _z.crossVectors(ax, _c)));
      flexKnee(l,H2,K,F,ax);
      _c.copy(_cd); ax.addScaledVector(_c, -ax.dot(_c)).normalize();
      l.cx.position.copy(H).add(H2).multiplyScalar(0.5); l.cx.quaternion.setFromRotationMatrix(_mb.makeBasis(ax, _c, _z.crossVectors(ax, _c)));
    }
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 6); for (const s of this.sets) s.uniforms.uFlash.value.set(1, 1, 1, this.flash * 0.6); }
    // ---- glow levels: sensors flare while the eye charges; muzzles / knee cores with the action; stacks and the reactor
    // loop run hotter with every form; the core lights up when the hatch is open
    const E = this.mset.uniforms.uEmis.value, ec = this.eyeSet.uniforms.uFlash.value.w;
    const open = this.coreSet.uniforms.uOpen.value > 0.5;
    this.coreGlow += ((open ? 1.6 : 0.3 + this.heat * 0.55) - this.coreGlow) * Math.min(1, dt * 6 + (dt > 0 ? 0 : 1));
    let stuck = false; for (const l of this.legs) if (l.stuck > 0) stuck = true;
    E.set(1 + ec * 3.0, this.state === 'gatling' ? 1.6 : stuck ? 1.2 + 0.8 * Math.sin(G.time * 14) : 0.2, (this.state === 'idle' || this.state === 'wait' ? 0.5 : 1.1) + this.heat * 0.7, this.coreGlow * (1 + 0.15 * Math.sin(G.time * 7) * this.heat));
  }
  // ------------------------------------------------------------ being hit
  // which opened leg is she standing by?
  legNear(from) {
    let best = null, bd = 3.6;
    for (const l of this.legs) { if (l.stuck <= 0) continue; const d = Math.min(Math.hypot(from.x - l.cur.x, from.z - l.cur.z), Math.hypot(from.x - l.knee.x, from.z - l.knee.z)); if (d < bd) { bd = d; best = l; } }
    return best;
  }
  takeHit(o) {
    const G = this.G;
    if (!this.alive || !this.hittable) return 'none';
    const melee = o.from === G.player.pos;
    let mul = ARMOUR, leg = null;
    if (this.state === 'shift') mul = 0.1;
    else if (this.broken > 0) mul = 0.8;             // (the base adds its 1.5x for a broken poise: 120 % in all)
    else if ((leg = melee ? this.legNear(o.from) : null)) mul = 1.3;
    else if (this.state === 'skid' || this.state === 'sit') mul = 1;
    else if (!melee) mul = 0.7;                       // her own crescent, or its bolts coming home
    this.dmgMul = mul;
    if (mul <= ARMOUR || !melee) o = Object.assign({}, o, { poise: (o.poise || 8) * 0.4 });   // and the plate soaks most of the shock
    const hp0 = this.hp, r = super.takeHit(o);
    if (r === 'none') return r;
    if (leg) {
      leg.hp -= hp0 - this.hp;
      G.vfx.sparks(leg.knee, UP, 6, { speed: 7, color: [2.6, 2.0, 0.8], size: 0.07 }); G.vfx.flare(leg.knee, 1.6, [2.8, 2.2, 1.2], 0.1);
      if (leg.hp <= 0 && this.alive) this.breakLeg(leg);
    } else if (mul <= ARMOUR && melee) {
      // the plate turns the blade: sparks, and a word about it the first few times
      _a.set(G.player.pos.x, this.pos.y + 1.4, G.player.pos.z).lerp(_b.set(this.pos.x, this.pos.y + 1.6, this.pos.z), 0.45);
      G.vfx.sparks(_a, UP, 5, { speed: 6, color: [1.6, 1.6, 2.2], size: 0.05 });
      this.plinks = (this.plinks || 0) + 1;
      if (this.plinks === 8) this.say('armour', 'イナバ', '装甲が硬すぎます！ 脚突きを弾いて、止まった脚を狙ってください！', 4.0);
    }
    return r;
  }
  onHit() { /* no knockback */ }
  say(key, who, text, dur) { if (this.told[key]) return; this.told[key] = 1; this.G.hud.say(who, text, dur); }
  // a parried stab: the leg stays where it struck
  onParried() {
    const G = this.G, l = this.stabLeg;
    if (!this.alive || this.broken > 0 || !l) return;
    if (l.stuck <= 0) {
      l.stuck = 99; l.override = null; l.cur.copy(this.tgt); l.cur.y = this.pos.y; l.stepT = 1;   // (the count-down starts when the string is over)
      this.poise -= 50;
      G.vfx.ring(_a.copy(l.cur).setY(this.pos.y + 0.08), 0.4, 3.2, [2.4, 2.0, 1.0], 0.4); G.audio.sfx('break', 0.6, 1.2); G.cam.shake(0.4);
      this.say('leg', 'イナバ', '脚が刺さって抜けません！ 光っている関節を！', 3.4);
      if (this.poise <= 0) this.breakPoise();
    }
  }
  breakLeg(l) {
    const G = this.G;
    l.hp = LEG_HP * 1.25; l.stuck = 0.01;
    G.vfx.burst(l.knee, 40, { speed: 11, color: [2.6, 1.6, 0.7] }); G.vfx.flare(l.knee, 5, [3, 2.2, 1.2], 0.2);
    G.audio.sfx('explode', 0.9, 0.8); G.hud.toast('脚部破壊');
    this.roll = l.mount.x > 0 ? 0.16 : -0.16;
    this.breakPoise(0.8);
  }
  cuePoint(out) {
    if (this.state === 'stab' && this.stabLeg) return out.copy(this.stabLeg.override || this.stabLeg.cur);
    if (this.state === 'gatling') { this.muzzles[0].getWorldPosition(out); return out.add(this.muzzles[1].getWorldPosition(_e)).multiplyScalar(0.5); }
    return out.set(this.pos.x, this.pos.y + 2.6, this.pos.z);
  }
  breakPoise(extra = 0) {
    const G = this.G;
    if (!this.alive || this.state === 'dead') return;
    this.broken = BROKEN_T + extra; this.brokenT = this.broken; this.poise = this.maxPoise; this.clearAttack();
    this.set('broken'); this.hullYT = 0.95; this.hullRate = 6; this.frozenLegs = true; this.tiltT = 0.12;
    for (const l of this.legs) { l.override = null; if (l.stuck > 0) l.stuck = Math.max(l.stuck > 50 ? 0 : l.stuck, 0.01); }
    this.coreSet.uniforms.uOpen.value = 1;
    G.audio.sfx('break'); G.audio.sfx('explode', 0.7); G.cam.shake(0.7); G.slowMo(0.35, 0.8);
    G.hud.toast('体勢崩し');
    _a.set(this.pos.x, this.pos.y + 1.6, this.pos.z); G.vfx.burst(_a, 40, { speed: 10, color: [2.4, 2.0, 1.0] }); G.vfx.ring(_a.setY(this.pos.y + 0.1), 1, 7, [2.4, 1.8, 1.0], 0.6);
    this.say('core', 'イナバ', '倒れました！ 炉心が開いてます、今のうちに！', 3.2);
  }
  clearAttack() {
    for (const t of this.teles) this.G.stage.freeTele(t);
    this.teles.length = 0; this.atk = null; this.dropToken(); this.cancelBlow();
    for (const l of this.legs) l.override = null;
    this.jumpY = 0; this.quick = false; this.stabLeg = null; this.beats = null; this.eyeCharge = 0; this.tiltT = 0; this.slamDisc = null; this.tele0 = null;
    if (this.rings) for (const r of this.rings) if (!r.out) r.done = true;
  }
  disc(x, z, r, dur) { return this.tele(x, z, r, dur); }
  // a disc that outlives the attack that laid it (missiles): not given back by clearAttack, only by whoever owns it
  ownDisc(x, z, r, dur) { const t = this.tele(x, z, r, dur); if (t) { const i = this.teles.indexOf(t); if (i >= 0) this.teles.splice(i, 1); } return t; }
  kill(o) {
    const G = this.G;
    this.alive = false; this.hittable = false; this.targetable = false; this.clearAttack();
    for (const m of this.missiles) if (m.tl) G.stage.freeTele(m.tl);
    this.missiles.length = 0; if (this.rings) this.rings.length = 0;
    this.set('dead'); this.hullYT = 0.9; this.frozenLegs = true; this.tiltT = 0.25;
    for (const k in this.plates) if (!this.plates[k].off) this.blowPlate(k, 0.6);
    G.onEnemyKilled(this);
  }
  eyeWorld(out) { return out.copy(this.eye.position).applyMatrix4(this.hull.matrixWorld); }
  blowPlate(k, power = 1) {
    const G = this.G, P = this.plates[k]; if (!P || P.off) return;
    P.off = true; P.t = 0;
    const side = k === 'L' ? 1 : k === 'R' ? -1 : 0;
    P.v.set(side * 7 * power + rand(-1, 1), (k === 'T' ? 9 : 5) * power, (k === 'N' ? 6 : rand(-2, 0)) * power);
    P.w.set(rand(-3, 3), rand(-2, 2), side ? -side * 5 : rand(-4, 4));
    _a.set(side * 1.5, 0.5, k === 'N' ? 1.4 : -0.3).applyMatrix4(this.hull.matrixWorld);
    G.vfx.burst(_a, 26, { speed: 10, color: [2.8, 1.5, 0.6] }); G.vfx.flare(_a, 4, [3, 2, 1], 0.16);
    G.audio.sfx('explode', 0.7, 1.1 + Math.random() * 0.3);
  }
  // ------------------------------------------------------------ update
  update(dt) {
    const G = this.G, p = G.player;
    this.t += dt; this.cool -= dt;
    const d = this.dist(), dirP = this.dirP();
    const fast = 1 + this.phase * 0.2;
    this.tickMissiles(dt);
    this.tickRings(dt);
    // legs that were parried come free again
    let anyStuck = false;
    for (const l of this.legs) {
      if (l.stuck <= 0) continue;
      if (l.stuck > 50) { if (this.state !== 'stab') l.stuck = STUCK_T; }
      else { l.stuck -= dt; if (l.stuck <= 0) { l.stuck = 0; l.from.copy(l.cur); this.homeWorld(l, l.to); l.stepT = 0; } }
      if (l.stuck > 0) { anyStuck = true; if (dt > 0 && Math.random() < dt * 16) G.vfx.glow(l.knee, 0.7 + Math.random() * 0.4, [2.8, 2.2, 1.0], 0.12); }
    }
    // pressure: time she spends under the hull while it is free to act
    if (this.alive && this.state === 'idle' && !anyStuck && d < 5.0) this.nearT += dt; else this.nearT = Math.max(0, this.nearT - dt * 0.6);
    // forms
    if (this.alive && this.state === 'idle' && !anyStuck && this.phase < 2 && this.hp < this.maxHp * (this.phase === 0 ? 0.66 : 0.33)) this.beginShift();
    switch (this.state) {
      case 'wait': break;
      case 'idle': {
        this.hullYT = HULL_Y; this.hullRate = 6; this.roll *= Math.exp(-dt * 3);
        if (!anyStuck) {
          this.turn(dirP, 1.7 * fast, dt);
          const want = d > 9.5 ? 1 : d < 5.5 ? -0.6 : 0;
          if (want) { const sp = 2.8 * fast * want; this.vel.set(Math.sin(this.yaw) * sp, 0, Math.cos(this.yaw) * sp); this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; } else this.vel.set(0, 0, 0);
        } else this.vel.set(0, 0, 0);
        this.turretYaw += angDiff(this.turretYaw, angDiff(this.yaw, dirP)) * Math.min(1, dt * 4);
        this.tiltT = 0;
        if (!anyStuck && this.nearT > (this.phase === 2 ? 1.5 : 2.1)) { this.nearT = 0; this.startAtk('slam'); }
        else if (this.cool <= 0 && !anyStuck) this.chooseAttack(d);
        break;
      }
      case 'stab': this.upStab(dt, d, dirP); break;
      case 'gatling': this.upGatling(dt, d, dirP); break;
      case 'missiles': this.upMissiles(dt); break;
      case 'slam': this.upSlam(dt, d, dirP); break;
      case 'laser': this.upLaser(dt, d, dirP); break;
      case 'charge': case 'skid': this.upCharge(dt, d, dirP); break;
      case 'leap': case 'sit': this.upLeap(dt); break;
      case 'shift': this.upShift(dt); break;
      case 'broken': {
        this.broken -= dt;
        if (Math.random() < dt * 20) { _a.set(this.pos.x + rand(-2, 2), this.pos.y + rand(0.5, 2), this.pos.z + rand(-2, 2)); G.vfx.sparks(_a, UP, 3, { speed: 4, color: [2.4, 2.0, 0.8] }); }
        if (this.broken <= 0) { this.broken = 0; this.frozenLegs = false; this.hullYT = HULL_Y; this.tiltT = 0; this.coreSet.uniforms.uOpen.value = 0; this.set('idle'); this.cool = 0.9; this.nearT = 0; }
        break;
      }
      case 'dead': {
        if (Math.random() < dt * 9) { _a.set(this.pos.x + rand(-2.5, 2.5), this.pos.y + rand(0.5, 3), this.pos.z + rand(-2.5, 2.5)); G.vfx.burst(_a, 14, { speed: 7, color: [2.6, 1.4, 0.6] }); G.vfx.flare(_a, 3, [3, 1.8, 0.8], 0.15); G.audio.sfx('explode', 0.6, 0.8 + Math.random() * 0.5); G.cam.shake(0.25); }
        if (this.t > 2.4 && !this.boomed) {
          this.boomed = true;
          _a.set(this.pos.x, this.pos.y + 1.5, this.pos.z);
          G.vfx.burst(_a, 120, { speed: 16, color: [2.8, 1.6, 0.8], life: 0.9, size: 0.14 }); G.vfx.flare(_a, 14, [3, 2.4, 2.0], 0.3); G.vfx.ring(_a.setY(this.pos.y + 0.1), 1, 16, [3, 1.6, 0.8], 0.9);
          G.audio.sfx('bigExplode'); G.cam.shake(1); G.post.u.uFlash.value.set(1, 0.95, 0.9, 0.9); G.post.u.uImpact.value = 1; G.impactT = 0.08;
        }
        if (this.t > 2.4) { const k = Math.min(1, (this.t - 2.4) / 0.6); for (const s of this.sets) s.uniforms.uDissolve.value = k; }
        if (this.t > 3.1) this.remove = true;
        break;
      }
      default: break;
    }
    // stay in the arena
    const st = G.stage, dx = this.pos.x - st.cx, dz = this.pos.z - st.cz, dd = Math.hypot(dx, dz), R = st.arena - 4.0;
    if (dd > R) { this.pos.x = st.cx + dx / dd * R; this.pos.z = st.cz + dz / dd * R; }
    this.updateModel(dt);
    this.eyeSet.uniforms.uFlash.value.set(1, 1, 1, this.eyeCharge || 0);
    this.tickCue(dt);
    if (this.alive && this.state !== 'wait') G.hud.setBoss(this.hp / this.maxHp, this.broken > 0 ? this.broken / (this.brokenT || BROKEN_T) : this.poise / this.maxPoise);
  }
  // ------------------------------------------------------------ choosing
  // (contract) start fighting — Flow.act1 sets the same fields itself after its drop-in scene
  begin() { this.state = 'idle'; this.t = 0; this.hittable = true; this.targetable = true; this.cool = 1.2; }
  startAtk(a) {
    this.lastAtk = a; this.atk = a; this.set(a); this.sub = 0; this.n = 0;
    this.vel.set(0, 0, 0);
    this.G.audio.sfx('warn', 0.7, 0.8);
  }
  chooseAttack(d) {
    const ph = this.phase, near = d < 7;
    const w = { stab: near ? 5 : 2.2, gatling: near ? 1.6 : 3, missiles: near ? 1.2 : 2.6, slam: d < 5.5 ? 1.4 : 0, laser: ph >= 1 ? 2.4 : 0, charge: ph >= 1 && d > 5.5 ? 2.4 : 0, leap: ph >= 2 ? 2.4 : 0 };
    if (w[this.lastAtk]) w[this.lastAtk] *= 0.15;
    if (this.lastAtk !== 'stab' && this.prevAtk !== 'stab') w.stab *= 2.2;   // the stab is how it is beaten: never long without one
    let tot = 0; for (const k in w) tot += w[k];
    let r = Math.random() * tot, a = 'stab'; for (const k in w) { if (w[k] <= 0) continue; a = k; r -= w[k]; if (r <= 0) break; }
    this.prevAtk = this.lastAtk;
    this.startAtk(a);
  }
  endAttack(cool) { this.clearAttack(); this.set('idle'); this.cool = cool / ((1 + this.phase * 0.22) * this.G.diff.aggro); this.hullYT = HULL_Y; this.hullRate = 6; }
  // ------------------------------------------------------------ 脚突き (white)
  upStab(dt, d, dirP) {
    const G = this.G, p = G.player, ph = this.phase;
    if (this.sub === 0 && this.n === 0 && !this.beats) {
      this.beats = ph === 0 ? (Math.random() < 0.45 ? [0.85] : [0.85, 0.8]) : ph === 1 ? [0.75, 0.55, 1.0] : (Math.random() < 0.5 ? [0.66, 0.5, 0.95] : [0.66, 0.56]);
      this.finisher = ph === 2 && this.beats.length === 2;
      this.walkT = 0;
    }
    // close in first if she is out of a leg's reach
    if (this.sub === 0 && this.n === 0 && d > 6.2 && this.walkT < 1.6) {
      this.walkT += dt; this.turn(dirP, 2.4, dt);
      const sp = 4.6; this.vel.set(Math.sin(this.yaw) * sp, 0, Math.cos(this.yaw) * sp); this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
      this.t = 0; return;
    }
    this.vel.set(0, 0, 0);
    if (this.sub === 0) {
      // the front leg on her side first, then the other; a leg that is stuck cannot be used
      const side = angDiff(this.yaw, dirP) > 0 ? 0 : 1;
      let leg = this.legs[this.n % 2 === 0 ? side : 1 - side];
      if (leg.stuck > 0) leg = this.legs[leg.i === 0 ? 1 : 0];
      if (leg.stuck > 0 || this.n >= this.beats.length) { this.endStab(); return; }
      this.stabLeg = leg; this.W = this.beats[this.n];
      this.tgt = this.tgt || V(); this.aimStab();
      leg.from.copy(leg.cur); this.sub = 1; this.t = 0; this.locked = false;
      this.cueBlow(this.W - PARRY_LEAD, this.stabHit);
      G.audio.sfx('warn', 0.5, 1.0 + this.n * 0.12);
    }
    const leg = this.stabLeg;
    if (this.sub === 1) {
      const k = Math.min(1, this.t / this.W);
      this.turn(dirP, 0.9, dt);
      if (!this.cueFired) this.aimStab();
      else if (!this.locked) { this.locked = true; _a.copy(this.tgt).setY(this.pos.y + 0.07); G.vfx.ring(_a, STAB_R, 0.5, [1.5, 1.6, 2.2], PARRY_LEAD).lin = true; }
      // up and over her, then straight down in the last tenth of a second
      const plunge = this.blowT > 0 && this.blowT < 0.1 ? 1 - this.blowT / 0.1 : 0;
      _a.lerpVectors(leg.from, this.tgt, Math.min(1, k * 1.7)); _a.y = this.pos.y + 3.9 * Math.sin(Math.min(1, k * 1.5) * Math.PI * 0.5) * (1 - plunge * plunge);
      leg.override = (leg.override || V()).copy(_a);
      this.tiltT = -0.07; this.roll += ((leg.i === 0 ? -0.05 : 0.05) - this.roll) * Math.min(1, dt * 4);
    } else if (this.sub === 2) {
      // planted for a moment, then the next beat (or it pulls the leg back)
      if (this.t > 0.3) {
        if (leg.stuck <= 0) { leg.override = null; leg.from.copy(leg.cur); this.homeWorld(leg, leg.to); leg.stepT = 0; }
        this.n++; this.sub = 0;
        if (this.n >= this.beats.length) this.endStab();
      }
    }
  }
  aimStab() {
    const p = this.G.player, leg = this.stabLeg;
    this.tgt.set(p.pos.x, p.pos.y, p.pos.z);
    this.hull.updateMatrixWorld(); _a.copy(leg.mount).applyMatrix4(this.hull.matrixWorld); _a.y = p.pos.y;
    _b.subVectors(this.tgt, _a); const l = _b.length(); if (l > 5.6) this.tgt.copy(_a).addScaledVector(_b, 5.6 / l);
  }
  stabHit() {
    const G = this.G, p = G.player, leg = this.stabLeg;
    if (!leg) return;
    leg.override = (leg.override || V()).copy(this.tgt); leg.cur.copy(this.tgt);
    this.sub = 2; this.t = 0;
    _a.copy(this.tgt).setY(this.pos.y + 0.08);
    G.vfx.ring(_a, 0.5, 3.6, [1.8, 1.7, 2.4], 0.4); G.vfx.burst(_a, 30, { speed: 10, color: [2.0, 1.6, 1.2] });
    G.audio.sfx('stomp', 0.9, 1.1); G.cam.shake(0.6);
    if (Math.hypot(p.hitPos.x - this.tgt.x, p.hitPos.z - this.tgt.z) < STAB_R) { const r = p.tryHit({ dmg: 90 * G.diff.dmg, from: this.tgt, knock: 9, owner: this }); if (r === 'parried') this.onParried(); }
  }
  endStab() {
    const fin = this.finisher && this.dist() < 6.5 && !this.legs[0].stuck && !this.legs[1].stuck;
    this.beats = null; this.stabLeg = null; this.roll = 0;
    if (fin) { this.finisher = false; this.cancelBlow(); this.set('slam'); this.sub = 0; this.atk = 'slam'; return; }   // red closes the white string
    this.endAttack(1.5);
  }
  // ------------------------------------------------------------ 機銃 (white: each volley's first bolt is cued)
  upGatling(dt, d, dirP) {
    const G = this.G, p = G.player;
    this.turn(dirP, 1.3, dt);
    this.turretYaw += angDiff(this.turretYaw, angDiff(this.yaw, dirP)) * Math.min(1, dt * 7);
    if (this.sub === 0) { this.sub = 1; this.t = 0; this.vN = 0; this.volleys = this.phase ? 3 : 2; this.planVolley(0.55, d); }
    for (const m of this.muzzles) { m.getWorldPosition(_a); if (this.fireIn > 0) G.vfx.glow(_a, 0.25 + Math.max(0, 0.6 - Math.min(1, this.fireIn)), [2.6, 1.0, 0.4], 0.07); }
    // close in, the glint comes first and the volley is held back so that its first bolt lands PARRY_LEAD after it
    if (this.waitCue && this.cueFired) { this.waitCue = false; this.fireIn = PARRY_LEAD - this.flight() + dt * 0.5; }
    this.fireIn -= dt;
    if (this.fireIn <= 0 && this.n < 6) {
      this.shotT -= dt;
      if (this.shotT <= 0) {
        this.shotT = 0.085; const m = this.muzzles[this.n % 2]; this.n++;
        m.getWorldPosition(_a);
        const sp = this.n === 1 ? 0 : 0.5;   // the cued bolt goes straight at her
        _b.set(p.pos.x + rand(-sp, sp), p.pos.y + 1.0, p.pos.z + rand(-sp, sp)).sub(_a).normalize();
        G.spawnBolt(_a, _b, 26, 31 * G.diff.dmg, this, [1.4, 0.5, 0.2], { size: 0.3 });
        G.audio.sfx('shot', 0.6, 0.7 + Math.random() * 0.15); G.vfx.flare(_a, 1.0, [2.6, 1.2, 0.5], 0.06);
      }
    } else if (this.n >= 6) {
      this.vN++;
      if (this.vN >= this.volleys) { this.sub = 2; this.n = 0; this.fireIn = 1e9; this.waitCue = false; this.endT = this.t + 0.5; }
      else this.planVolley(this.vN === 2 ? 0.75 : 0.5, d);
    }
    if (this.sub === 2 && this.t >= this.endT) this.endAttack(1.7);
  }
  // seconds a bolt needs from the muzzles to her
  flight() { const p = this.G.player; this.muzzles[0].getWorldPosition(_e); return Math.max(0, (Math.hypot(_e.x - p.pos.x, _e.y - p.pos.y - 1.0, _e.z - p.pos.z) - 0.7) / 26); }
  // the next volley starts about `gap` from now; the glint comes PARRY_LEAD before its first bolt reaches her
  planVolley(gap, d) {
    const f = this.flight();
    this.n = 0; this.shotT = 0;
    if (f >= PARRY_LEAD) { this.waitCue = false; this.fireIn = gap; this.cueParry(gap + f - PARRY_LEAD - (this.G.dt || 0.016) * 0.5); }
    else { this.waitCue = true; this.fireIn = 1e9; this.cueParry(gap); }
  }
  // ------------------------------------------------------------ 誘導弾 (red discs)
  upMissiles(dt) {
    const G = this.G, p = G.player;
    if (this.sub === 0) {
      const count = this.phase ? 5 : 4;
      this.shotT = (this.shotT || 0) - dt;
      if (this.shotT <= 0 && this.n < count) {
        this.shotT = 0.12; this.n++;
        _a.set((this.n % 2 ? 1.35 : -1.35), 0.9, -0.9).applyMatrix4(this.hull.matrixWorld);
        G.vfx.sparks(_a, UP, 8, { speed: 14, spread: 0.25, color: [2.6, 1.4, 0.5], grav: 0, life: 0.5 }); G.vfx.flare(_a, 1.2, [2.6, 1.4, 0.5], 0.08);
        G.audio.sfx('shot', 0.5, 0.5);
        const a = Math.random() * Math.PI * 2, r = this.n === 1 ? 0 : rand(1.8, 6.5);
        let x = p.pos.x + p.vel.x * 0.5 + Math.cos(a) * r, z = p.pos.z + p.vel.z * 0.5 + Math.sin(a) * r;
        const st = G.stage, dd = Math.hypot(x - st.cx, z - st.cz); if (dd > st.arena - 1) { x = st.cx + (x - st.cx) / dd * (st.arena - 1); z = st.cz + (z - st.cz) / dd * (st.arena - 1); }
        const dur = 1.15 + this.n * 0.13;
        this.missiles.push({ x, z, t: 0, dur, tl: this.ownDisc(x, z, 2.3, dur) });
      }
      if (this.n >= count) { this.sub = 1; this.t = 0; }
    }
    if (this.sub === 1 && this.t > 0.5) this.endAttack(1.0);   // it does not wait for them to land
  }
  tickMissiles(dt) {
    const G = this.G, p = G.player;
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i]; m.t += dt; if (m.tl) m.tl.w = Math.min(1, m.t / m.dur);
      const k = m.t / m.dur;
      if (k > 0.55) { const h = (1 - (k - 0.55) / 0.45) * 30; _a.set(m.x, p.pos.y + h, m.z); _b.set(m.x, p.pos.y + h + 2.2, m.z); G.vfx.beam(_a, _b, 0.25, [2.6, 1.2, 0.5], 1); }
      if (m.t >= m.dur) {
        _a.set(m.x, p.pos.y + 0.3, m.z);
        G.vfx.burst(_a, 26, { speed: 9, color: [2.8, 1.4, 0.6] }); G.vfx.flare(_a, 4, [3, 2, 1], 0.14); G.vfx.ring(_a.setY(p.pos.y + 0.06), 0.4, 3.0, [2.8, 1.2, 0.5], 0.4);
        G.audio.sfx('explode', 0.8, 0.9 + Math.random() * 0.3); G.cam.shake(0.3);
        if (this.alive && Math.hypot(p.hitPos.x - m.x, p.hitPos.z - m.z) < 2.3) p.tryHit({ dmg: 75 * G.diff.dmg, from: _a, unblockable: true, knock: 8, owner: this });
        if (m.tl) G.stage.freeTele(m.tl);
        this.missiles.splice(i, 1);
      }
    }
  }
  // ------------------------------------------------------------ 圧殺 (red: it drops on whoever stands under it)
  upSlam(dt, d, dirP) {
    const G = this.G, p = G.player;
    const W = this.phase === 2 ? 0.62 : 0.75;
    if (this.sub === 0) {
      this.sub = 1; this.t = 0; this.hullYT = 3.5; this.hullRate = 5; this.frozenLegs = true;
      this.slamDisc = this.disc(this.pos.x, this.pos.z, SLAM_R, W + 0.12);
      G.audio.sfx('warn', 0.8, 0.6); G.audio.sfx('alarm', 0.4, 1.3);
      _a.set(this.pos.x, this.pos.y + 4.4, this.pos.z); G.vfx.flare(_a, 3.4, [3, 0.3, 0.3], 0.3);
    }
    if (this.sub === 1) {
      if (this.slamDisc) this.slamDisc.w = Math.min(1, this.t / (W + 0.12));
      this.tiltT = -0.05;
      if (this.t >= W) { this.sub = 2; this.t = 0; this.hullYT = 0.85; this.hullRate = 26; G.audio.sfx('eSwing', 1, 0.4); }
    } else if (this.sub === 2) {
      if (this.slamDisc) this.slamDisc.w = 1;
      if (this.t >= 0.12) {
        this.sub = 3; this.t = 0; this.untele(this.slamDisc); this.slamDisc = null;
        _a.set(this.pos.x, this.pos.y + 0.1, this.pos.z);
        G.vfx.ring(_a, 1, SLAM_R + 2, [2.8, 0.7, 0.5], 0.5); G.vfx.ring(_a, 0.5, SLAM_R, [3, 2.2, 1.8], 0.35); G.vfx.burst(_a, 60, { speed: 13, color: [2.4, 1.3, 0.8] });
        G.audio.sfx('bigExplode', 0.7, 1.2); G.cam.shake(0.9); G.post.u.uImpact.value = 1; G.impactT = 0.05;
        if (Math.hypot(p.hitPos.x - this.pos.x, p.hitPos.z - this.pos.z) < SLAM_R) p.tryHit({ dmg: 115 * G.diff.dmg, from: this.pos, unblockable: true, knock: 12, owner: this });
        if (this.phase === 2) this.shock(this.pos.x, this.pos.z, SLAM_R, 10.5, 9, 60);
      }
    } else if (this.sub === 3) {
      if (this.t > 0.55) { this.hullYT = HULL_Y; this.hullRate = 5; }
      if (this.t > 0.95) { this.frozenLegs = false; this.endAttack(1.1); }
    }
  }
  // ------------------------------------------------------------ 薙ぎ払い (red: a sweeping beam)
  upLaser(dt, d, dirP) {
    const G = this.G, p = G.player;
    const CH = 1.1, DUR = 1.9, SW = 1.25;
    if (this.sub === 0) { this.laserBase = dirP; this.laserDir = Math.random() < 0.5 ? 1 : -1; this.sub = 1; this.t = 0; this.pass = 0; G.audio.sfx('laserCharge'); this.say('laser', 'イナバ', '薙ぎ払いレーザーです！ 受けられません、光をくぐって！', 3.4); }
    this.eyeWorld(_a);
    if (this.sub === 1) {
      this.turn(this.laserBase, 2.5, dt);
      this.eyeCharge = Math.min(1, this.t / CH);
      G.vfx.glow(_a, 0.5 + this.t * 1.4, RED, 0.07);
      // the arc it will burn, as two thin red lines, and a preview line running along it
      for (const s of [-1, 1]) { const a = this.laserBase + s * SW; _b.set(_a.x + Math.sin(a) * 26, p.pos.y + 0.12, _a.z + Math.cos(a) * 26); _c.set(_a.x, p.pos.y + 0.12, _a.z); G.vfx.beam(_c, _b, 0.1, [1.9, 0.2, 0.16], 0.35); }
      const pv = this.laserBase - this.laserDir * SW + this.laserDir * 2 * SW * ((this.t * 1.6) % 1);
      _b.set(_a.x + Math.sin(pv) * 26, p.pos.y + 0.4, _a.z + Math.cos(pv) * 26);
      G.vfx.beam(_a, _b, 0.07, [1.9, 0.2, 0.2], 0.6);
      if (this.t >= CH) { this.sub = 2; this.t = 0; G.audio.sfx('laser'); }
    } else if (this.sub === 2) {
      const k = Math.min(1, this.t / DUR);
      const yaw = this.laserBase - this.laserDir * SW + this.laserDir * 2 * SW * (k * k * (3 - 2 * k));
      this.laserYaw = yaw;
      const ex = _a.x + Math.sin(yaw) * 27, ez = _a.z + Math.cos(yaw) * 27;
      _b.set(ex, p.pos.y + 0.35, ez);
      G.vfx.beam(_a, _b, 0.75 + Math.sin(this.t * 60) * 0.1, RED, 1); G.vfx.beam(_a, _b, 0.25, [3, 2.6, 2.4], 1);
      for (let i = 0; i < 2; i++) { const s = rand(0.2, 1); _c.lerpVectors(_a, _b, s); _c.y = p.pos.y + 0.05; G.vfx.sparks(_c, UP, 1, { speed: 4, color: [3, 1.2, 0.6], size: 0.06 }); }
      G.cam.shake(0.08);
      // hit test: her distance to the beam (XZ)
      const bx = Math.sin(yaw), bz = Math.cos(yaw), px = p.hitPos.x - _a.x, pz = p.hitPos.z - _a.z;
      const along = px * bx + pz * bz, perp = Math.abs(px * bz - pz * bx);
      this.laserHitT = (this.laserHitT || 0) - dt;
      if (along > 1.5 && along < 27 && perp < 0.75 && this.laserHitT <= 0) { const r = p.tryHit({ dmg: 105 * G.diff.dmg, from: _d.set(_a.x, p.pos.y, _a.z), unblockable: true, knock: 7, owner: this, noStagger: true }); if (r !== 'dodged' && r !== 'invuln') this.laserHitT = 0.6; }
      if (k >= 1) {
        if (this.phase === 2 && this.pass === 0) { this.pass = 1; this.laserDir = -this.laserDir; this.sub = 3; this.t = 0; }
        else { this.eyeCharge = 0; this.endAttack(1.8); }
      }
    } else if (this.sub === 3) {
      // a breath, the eye still lit, then back the way it came
      G.vfx.glow(_a, 1.2, RED, 0.07);
      if (this.t >= 0.45) { this.sub = 2; this.t = 0; G.audio.sfx('laser', 0.9, 1.15); }
    }
  }
  // ------------------------------------------------------------ 突進 (red: a run down a lane)
  upCharge(dt, d, dirP) {
    const G = this.G, p = G.player, st = G.stage;
    const W = this.phase === 2 ? 0.8 : 0.95, SP = 26;
    if (this.state === 'skid') {
      // spent: sliding to a halt, legs splayed
      this.vel.multiplyScalar(Math.exp(-dt * 4)); this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
      if (Math.random() < dt * 30) { const l = this.legs[(Math.random() * 6) | 0]; G.vfx.sparks(l.cur, UP, 2, { speed: 5, color: [2.6, 1.8, 0.8], size: 0.05 }); }
      if (this.t > 1.3) { this.quick = false; this.endAttack(0.7); }
      return;
    }
    if (this.sub === 0) {
      // face her, then fix the lane: from here through her to the barrier
      this.turn(dirP, 4, dt);
      if (this.t < 0.3) return;
      const ux = Math.sin(dirP), uz = Math.cos(dirP);
      const ox = this.pos.x - st.cx, oz = this.pos.z - st.cz, R = st.arena - 4.2;
      const b = ox * ux + oz * uz, c = ox * ox + oz * oz - R * R, disc = b * b - c;
      const len = Math.min(34, disc > 0 ? -b + Math.sqrt(disc) : 0);
      if (len < 11) { this.set('gatling'); this.sub = 0; this.atk = 'gatling'; this.lastAtk = 'gatling'; return; }
      this.cu = (this.cu || V()).set(ux, 0, uz); this.cLen = len; this.cFrom = (this.cFrom || V()).copy(this.pos); this.yaw = dirP;
      this.sub = 1; this.t = 0; this.hullYT = 1.6; this.hullRate = 5; this.cHit = false;
      this.lane = [];
      for (const f of [0.3, 0.62, 0.92]) this.lane.push(this.disc(this.pos.x + ux * len * f, this.pos.z + uz * len * f, 3.0, W));
      G.audio.sfx('alarm', 0.6, 0.9); G.audio.sfx('charge', 0.8, 0.5);
      this.say('charge', 'イナバ', '突進が来ます！ 赤い線の外へ！', 3.0);
    }
    const u = this.cu;
    if (this.sub === 1) {
      const k = Math.min(1, this.t / W);
      this.tiltT = 0.1; this.eyeCharge = k;
      for (const t of this.lane) if (t) t.w = k;
      // the lane: two red lines on the road
      for (const s of [-1, 1]) { _a.set(this.cFrom.x + u.z * s * 2.9, this.pos.y + 0.1, this.cFrom.z - u.x * s * 2.9); _b.set(_a.x + u.x * this.cLen, _a.y, _a.z + u.z * this.cLen); G.vfx.beam(_a, _b, 0.16 + 0.3 * k, [1.9, 0.2, 0.16], 0.45 + 0.3 * Math.sin(this.t * 40)); }
      if (this.t >= W) { this.sub = 2; this.t = 0; this.run = 0; this.quick = true; this.eyeCharge = 0; G.audio.sfx('skill', 0.9, 0.4); G.audio.sfx('eSwing', 1, 0.4); }
    } else if (this.sub === 2) {
      const step = Math.min(SP * dt, this.cLen - this.run); this.run += step;
      const x0 = this.pos.x, z0 = this.pos.z;
      this.pos.x += u.x * step; this.pos.z += u.z * step; this.vel.set(u.x * SP, 0, u.z * SP);
      this.tiltT = 0.12; G.cam.shake(0.1);
      // legs scuttle under it
      for (const l of this.legs) { this.homeWorld(l, l.cur); l.cur.x = this.pos.x + (l.cur.x - this.pos.x) * 0.8; l.cur.z = this.pos.z + (l.cur.z - this.pos.z) * 0.8; l.cur.y = this.pos.y + Math.max(0, Math.sin(this.t * 38 + l.grp * Math.PI)) * 0.7; l.stepT = 1; }
      for (const s of [-1, 1]) { _a.set(this.cFrom.x + u.z * s * 2.9, this.pos.y + 0.1, this.cFrom.z - u.x * s * 2.9); _b.set(_a.x + u.x * this.cLen, _a.y, _a.z + u.z * this.cLen); G.vfx.beam(_a, _b, 0.3, [1.9, 0.2, 0.16], 0.6); }
      _a.set(this.pos.x, this.pos.y + 0.2, this.pos.z); G.vfx.sparks(_a, UP, 3, { speed: 7, spread: 1, color: [2.4, 1.6, 0.8], size: 0.06 });
      // swept hit test: her distance to the stretch run this frame
      const px = p.hitPos.x - x0, pz = p.hitPos.z - z0, al = clamp(px * u.x + pz * u.z, 0, step + 1.5);
      if (!this.cHit && Math.hypot(px - u.x * al, pz - u.z * al) < 3.0) { const r = p.tryHit({ dmg: 120 * G.diff.dmg, from: _d.set(x0 - u.x, p.pos.y, z0 - u.z), unblockable: true, knock: 13, owner: this }); if (r !== 'pending') this.cHit = true; }
      if (this.run >= this.cLen - 0.01) {
        for (const t of this.lane) this.untele(t); this.lane.length = 0;
        for (const l of this.legs) { this.homeWorld(l, l.cur); l.stepT = 1; }
        this.vel.set(u.x * 9, 0, u.z * 9); this.hullYT = 1.5; this.tiltT = -0.06;
        this.set('skid'); G.audio.sfx('stomp', 0.8, 0.7);
      }
    }
  }
  // ------------------------------------------------------------ 跳躍 (red: it lands on her)
  upLeap(dt) {
    const G = this.G, p = G.player;
    if (this.state === 'sit') { if (this.t > 0.5) this.hullYT = HULL_Y; if (this.t > 1.1) this.endAttack(1.0); return; }
    if (this.sub === 0) { this.tgt = (this.tgt || V()).set(p.pos.x, p.pos.y, p.pos.z); this.tele0 = this.disc(this.tgt.x, this.tgt.z, 5.6, 1.6); this.sub = 1; this.t = 0; this.hullYT = 1.3; this.from = this.pos.clone(); G.audio.sfx('alarm', 0.5); }
    const T = this.tele0;
    if (this.sub === 1) {
      const k = Math.min(1, this.t / 0.75); if (T) T.w = k * 0.5;
      if (k < 0.7) { this.tgt.set(p.pos.x, p.pos.y, p.pos.z); if (T) { T.x = this.tgt.x; T.y = this.tgt.z; } }
      if (k >= 1) { this.sub = 2; this.t = 0; this.hullYT = 2.6; this.frozenLegs = true; G.audio.sfx('stomp', 0.8, 1.4); _a.set(this.pos.x, this.pos.y + 0.1, this.pos.z); G.vfx.ring(_a, 1, 6, [1.2, 1.0, 1.6], 0.4); }
    } else if (this.sub === 2) {
      const k = Math.min(1, this.t / 0.8); if (T) T.w = 0.5 + k * 0.5;
      const e = k * k * (3 - 2 * k);
      this.pos.x = this.from.x + (this.tgt.x - this.from.x) * e; this.pos.z = this.from.z + (this.tgt.z - this.from.z) * e;
      this.jumpY = Math.sin(k * Math.PI) * 9;
      for (const l of this.legs) { this.homeWorld(l, l.cur); l.cur.x = this.pos.x + (l.cur.x - this.pos.x) * 0.55; l.cur.z = this.pos.z + (l.cur.z - this.pos.z) * 0.55; l.cur.y = this.pos.y + this.jumpY * 0.8; l.stepT = 1; }
      if (k >= 1) {
        this.jumpY = 0; this.frozenLegs = false; this.hullYT = 1.4;
        for (const l of this.legs) { this.homeWorld(l, l.cur); }
        this.untele(T); this.tele0 = null;
        _a.set(this.pos.x, this.pos.y + 0.1, this.pos.z);
        G.vfx.ring(_a, 1, 8.5, [2.8, 0.7, 0.5], 0.55); G.vfx.ring(_a, 0.5, 5, [3, 2.2, 1.8], 0.35); G.vfx.burst(_a, 70, { speed: 13, color: [2.4, 1.3, 0.8] });
        G.audio.sfx('bigExplode', 0.8); G.cam.shake(1); G.post.u.uImpact.value = 1; G.impactT = 0.05;
        if (Math.hypot(p.hitPos.x - this.pos.x, p.hitPos.z - this.pos.z) < 5.6) p.tryHit({ dmg: 130 * G.diff.dmg, from: this.pos, unblockable: true, knock: 12, owner: this });
        this.shock(this.pos.x, this.pos.z, 5.6, 11, 9, 70);
        this.set('sit');
      }
    }
  }
  // ------------------------------------------------------------ change of form: armour off, reactor up
  beginShift() {
    const G = this.G;
    this.clearAttack(); this.set('shift'); this.sub = 0; this.phase++;
    this.hullYT = 3.2; this.hullRate = 3; this.nearT = 0;
    G.audio.sfx('alarm'); G.audio.sfx('laserCharge', 0.7, 0.6); G.cam.shake(0.6);
  }
  upShift(dt) {
    const G = this.G;
    this.eyeCharge = Math.min(1, this.t / 0.6); this.tiltT = -0.12;
    if (this.sub === 0 && this.t > 0.7) {
      this.sub = 1;
      if (this.phase === 1) { this.blowPlate('L'); this.blowPlate('R'); this.blowPlate('N'); G.hud.toast('第二形態'); G.hud.say('イナバ', '側面装甲、強制排除！ 出力が上がってます——薙ぎ払いと突進に注意して！', 4.2); }
      else { this.blowPlate('T'); G.hud.toast('最終形態'); G.hud.say('イナバ', '炉心が剥き出しです！ 暴走してます……跳んできます、離れて！', 4.0); }
      this.heat = this.phase;
      _a.set(this.pos.x, this.pos.y + 0.1, this.pos.z); G.vfx.ring(_a, 1, 12, [3, 0.4, 0.5], 0.8);
      _a.y = this.pos.y + 2.4; G.vfx.flare(_a, 8, RED, 0.3); G.vfx.burst(_a, 60, { speed: 13, color: [2.8, 0.9, 0.5], grav: 2, life: 0.8 });
      G.cam.shake(0.9); G.post.u.uImpact.value = 1; G.impactT = 0.05;
    }
    if (this.t > 1.7) { this.eyeCharge = 0; this.poise = this.maxPoise; this.endAttack(0.9); }
  }
  dispose() { this.G.scene.remove(this.root); this.model.geo.dispose(); this.model.mesh.skeleton.dispose(); for (const s of this.sets) { s.main.dispose(); if (s.outline) s.outline.dispose(); if (s.shadow) s.shadow.dispose(); } this.clearTeles(); for (const m of this.missiles) if (m.tl) this.G.stage.freeTele(m.tl); }
}
