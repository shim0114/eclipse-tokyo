// Player controller: movement, 5-hit combo, charged crescent, dodge / perfect dodge, guard / parry, dash skill, ultimate.
import { LUNAR_FINISH } from '../char/lunar_motion.js';
import { LunarWake } from '../fx/lunar_wake.js';
import { guardContact } from '../fx/player_hits.js';
import { Heroine } from '../char/heroine.js';
import { lookPalette } from '../char/palettes.js';
import { PlayerAnimator } from '../char/player_anim.js';
import { aimCombatGaze } from '../char/combat_gaze.js';
import { heroineClips } from '../char/clips_heroine.js';
import { FACE } from '../char/face_tex.js';
import { PlayerTrail as BladeTrail } from '../fx/player_trail.js';
import { GU } from '../char/toon.js';
import { weaponOf } from './weapons.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _gz = V();
const angDiff = (a, b) => ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
// Integral of the dodge speed. Taking differences keeps distance independent of refresh rate.
const dodgeTravel = t => 4.28 * (1 - (1 - t) ** 3 * (1 + 1.33 * t));
const RUN_SPEED = 8.25, SPRINT_GAIN = 1.4, SKILL_RECOVER = .41;
const SKILL_DRAW = .10, SKILL_CROSS = .09, SKILL_ECHO = .073;
// Keep the authored contact keys. The light cuts run together, the two
// short beats of the spin accelerate, and the overhead has room to land.
const TEMPO = [1.36, 1.39, 1.32, 1.39, 1.24];
const LINK_GAIN = [0, .085, .09, .13, .10];
const CUT_ANGLE = [.74, -.08, -.94, .19, -1.33];
const BLADE_COL = [0.72, 0.42, 1.0];
// timing: how long after raising the guard a blow still counts as a parry, and how late a press may come
// GUARD_MIN: a tap keeps the blade up this long, so a quick press on the glint is still there when the blow lands
const PARRY_WIN = 0.39, PARRY_WIN_SHOT = 0.45, LATE_GRACE = 0.075, GUARD_MIN = 0.4, PARRY_AURA = 0.62;
// A keen blade (her sister's) is turned only by a press that ANSWERS ITS GLINT — one press for each flash:
//   - the first guard press after the glint appears counts (onCue / keenPress). At normal that is all: see the flash, press once.
//     (G.diff.keen: how long before the blow the press may come — 0.36 at normal, with the glint 0.35 ahead; 0.26 at hard, where a
//     press made WITH the flash is too soon, is let be, and has to be made again.)
//   - a guard that was already up does not count, and pressing again on the same flash changes nothing (a quick double tap is let be);
//   - a press that answers no glint at all — hammering the button, or biting on one of her held cuts before it flashes — spoils the
//     presses of the next KEEN_LOCK seconds: an early press cannot be mended by pressing once more;
//   - a press that comes a hair after the cut still counts for it (LATE_GRACE), and nothing else is held against an honest press:
//     what it met (her blade, nothing because she missed, a cut the afterglow had already turned) does not matter for the next one.
// A cut that is not turned is caught on the guard if it is up (chip, she loses no poise) and the player is told why (KEEN_WHY).
// (Clocks: the glint, the blow and the press's age are counted in the world's time; the lock and the double tap in real time.)
// KEEN_LATE: how long after the blow a glint still counts as "live" for a late press. KEEN_DBL: a second press this soon after the
// answering one is a double tap. KEEN_TWIN: the afterglow of a parry still covers the second edge of the same swing (her spinning
// cut lands twice, 0.12 s apart). KEEN_MASH: three presses within this, with nothing turned between them, is hammering (it only
// decides what the player is told).
// (the cut that answers a clean parry — within 0.9 s of it — bites deeper: how much is the weapon's, weapons.js `rip`)
// The player is polled before the enemy publishes a glint. Shizuru's
// white strokes allow one guard edge up to 50 ms ahead of that frame.
const WATER_BUFFER = .05;
const KEEN_LOCK = 0.6, KEEN_LATE = 0.25, KEEN_DBL = 0.2, KEEN_TWIN = 0.16, KEEN_MASH = 0.42;
// what the player is told when her cut was caught instead of turned
const KEEN_WHY = { mash: '乱れ — 連打は通じない', again: '早い — 押し直しは効かない', hold: '受け — 閃きを見て押す', early: '早い — 閃きを見てから', late: '遅い — 連撃は一太刀ずつ' };

// a hit that is not the weapon's own (boons): the numbers as written
// what she does of her own accord while she waits (the title, the lobby), and the one-shots the idle branch lets run to their end
const IDLE_ACTS = ['preen', 'lobbyRain', 'lobbyShift', 'lobbyBlade', 'lobbyShift', 'lobbyRain'];
const ACTING = { victory: 1, triumph: 2, preen: 2, lobbyRain: 2, lobbyShift: 2, lobbyBlade: 2 };
const RAW = { spd: 1, dmg: 1, reach: 1, arc: 0, poise: 1, ult: 1, stop: 1, pitch: 1, rip: 1.5 };
const ATK = [
  { clip: 'a1', dur: 0.5, cancel: 0.23, lunge: [0.03, 0.17, 1.5], hits: [{ t: 0.135, r: 2.7, arc: 130, dmg: 36, poise: 10, stop: 0.045, shake: 0.2 }], sfx: ['cut1', 0.07, 1.0], face: FACE.battle },
  { clip: 'a2', dur: 0.5, cancel: 0.23, lunge: [0.03, 0.15, 1.1], hits: [{ t: 0.12, r: 2.8, arc: 150, dmg: 40, poise: 10, stop: 0.045, shake: 0.2 }], sfx: ['cut2', 0.06, 1.0], face: FACE.battle },
  { clip: 'a3', dur: 0.56, cancel: 0.3, lunge: [0.08, 0.2, 1.9], hits: [{ t: 0.16, r: 2.9, arc: 120, dmg: 58, poise: 16, stop: 0.07, shake: 0.32, heavy: true }], sfx: ['cut3', 0.09, 1.0], face: FACE.shout },
  { clip: 'a4', dur: 0.62, cancel: 0.42, lunge: [0.1, 0.34, 1.2], hits: [{ t: 0.19, r: 3.0, arc: 360, dmg: 34, poise: 8, stop: 0.03, shake: 0.18 }, { t: 0.31, r: 3.0, arc: 360, dmg: 40, poise: 10, stop: 0.05, shake: 0.24 }], sfx: ['cut4', 0.14, 0.95], sfx2: ['cut4', 0.26, 1.1, true], face: FACE.battle },
  { clip: 'a5', dur: 0.86, cancel: 0.66, lunge: [0.1, 0.39, 3.4], hits: [{ t: 0.4, r: 3.8, arc: 360, dmg: 125, poise: 40, stop: 0.12, shake: 0.7, heavy: true, launch: true }], sfx: ['cut5', 0.225, 1.0], face: FACE.shout, slam: 0.4 },
];

// the riposte's own stroke: out of a parry the third cut is a thrust (same weight as the cut it replaces; longer, narrower)
const RIP = { clip: 'rip', dur: 0.56, cancel: 0.32, lunge: [0.07, 0.17, 2.6], hits: [{ t: 0.15, r: 3.3, arc: 70, dmg: 58, poise: 16, stop: 0.08, shake: 0.34, heavy: true }], sfx: ['cut3', 0.08, 1.12], face: FACE.shout };

export class Player {
  constructor(G) {
    this.G = G;
    this.W = weaponOf('katana');      // A fixed blade keeps every duel on the same footing.
    this.h = this.makeHeroine(G.look);
    this.anim = new PlayerAnimator(this.h, heroineClips());
    this.anim.sway = 1;
    this.pos = V(); this.vel = V(); this.yaw = 0; this.speed = 0;
    this.dodgeFrom = V(); this.dodgeFromT = 0;
    this.maxHp = 1000 * (G.pow ? G.pow.hp : 1); this.hp = this.maxHp; this.ult = 0; this.ultMax = 100; this.riposteT = 0; this.riposte = false;
    this.state = 'idle'; this.t = 0;
    this.combo = -1; this.comboReset = 0; this.buffer = 0; this.hitIdx = 0;
    this.invuln = 0; this.dodgeT = 0; this.dodgeCD = 0; this.perfectUsed = false;
    this.guardT = 0; this.skillCD = 0; this.skillMax = 6.5;
    this.charge = 0; this.dead = false; this.control = true;
    this.target = null;
    this.trail = new BladeTrail(BLADE_COL); G.vfx.addTrail(this.trail);
    this.trail2 = new BladeTrail(BLADE_COL); G.vfx.addTrail(this.trail2); this.trail2.u.uAlpha.value = 0;      // the second blade (二刀)
    this.blade2Base = V(); this.blade2Tip = V(); this.twinQ = []; this.starN = 0; this.afterT = 0; this.shieldFx = 0;
    this.bladeBase = V(); this.bladeTip = V(); this.prevTip = V(); this.bladeSpeed = 0;
    this.stats = { hitsTaken: 0, perfect: 0, parry: 0, block: 0, kills: 0 };
    this.winMul = 1;   // widens the perfect-dodge / parry windows (training)
    this.chainN = 0; this.parryHold = 0;
    this.keenAge = 9; this.cueK = 0; this.cueO = 0; this.cueOpen = false; this.cueAns = null; this.cueAge = 9; this.cueLead = 0; this.ansT = 9; this.keenLock = 0; this.lockMash = false; this.kp1 = 9; this.kp2 = 9; this.sinceParry = 9; this.sinceKeen = 9;      // (see KEEN_LOCK)
    this.stepPhase = 0; this.ghostT = 0; this.moonT = 0; this.clearInputs();
    this.anim.play('ready', { blend: 0 });
    this.combat = true;
    this.lunge = null;
    this.h.group.rotation.order = 'YXZ';
    this.pendingHits = [];
    this.exprLock = 0; this.rush = new LunarWake(G.scene); this.dashRun = null;
  }
  get rig() { return this.h.rig; }
  // where attacks are tested against: for the first instants of a dodge it is still the spot she left
  get hitPos() { return this.dodgeFromT > 0 ? this.dodgeFrom : this.pos; }
  clearInputs() {
    this.intent = null;
    this.waterCue = null;
    this.chaseT = this.runT = 0;
    this.buffer = this.guardBuf = this.ultQueue = 0;
  }
  place(x, z, yaw) {
    this.clearInputs(); this.moonT = 0;
    this.rush.clear(); this.dashRun = null;
    this.pivot = null; this.turnLean = 0; this.ultQueue = 0;
    this.dodgeFromT = 0;
    this.pos.set(x, this.G.stage ? this.G.stage.groundY : 0, z); this.yaw = this.yawT = yaw; this.vel.set(0, 0, 0);
    this.anim.moveAngle = 0; this.anim.directionalRun = false;
    this.h.group.position.copy(this.pos); this.turn(yaw);
    this.anim.update(0); this.h.resetSoft(); this.trail.clear(); this.trail2.clear();
  }
  reset() { this.clearInputs(); this.moonT = 0; this.dodgeCD = this.comboReset = 0; this.rush.clear(); this.dashRun = null; this.hp = this.maxHp; this.dead = false; this.state = 'idle'; this.yawT = this.yaw; this.target = null; this.anim.directionalRun = false; this.anim.moveAngle = 0; this.combo = -1; this.invuln = 0; this.control = true; this.lateHit = null; this.parryAura = 0; this.parryGrace = 0; this.keenAge = this.ansT = this.kp1 = this.kp2 = this.cueAge = this.sinceParry = this.sinceKeen = 9; this.cueK = this.cueO = this.keenLock = 0; this.cueOpen = false; this.cueAns = null; this.twinQ.length = 0; this.afterT = 0; this.riposteT = 0; this.h.setFlash(1, 1, 1, 0); this.anim.play('ready', { blend: 0, force: true }); this.h.bladeTarget = 1; }
  makeHeroine(look) {
    const G = this.G;
    const tc = lookPalette(look).trail; BLADE_COL[0] = tc[0]; BLADE_COL[1] = tc[1]; BLADE_COL[2] = tc[2];   // slash effects follow her blade
    this.builtFor = G.qname;
    const h = new Heroine(G.scene, lookPalette(look), { faceRes: G.qname === 'low' ? 512 : G.qname === 'mid' ? 768 : 1024, faceEdge: (G.qname === 'high' || G.qname === 'ultra') && G.renderer.capabilities.maxTextureSize >= 4096 ? 4096 : 2048, look: look || {}, lite: G.qname === 'low' || G.qname === 'mid', weapon: this.W.k });   // the fine sculpt (three times the triangles) from 高 up: the plates and seams of her suit want it
    h.initGhosts(G.quality.ghosts);
    if (G.eyeSize) h.setEyeSize(G.eyeSize[0], G.eyeSize[1]);
    h.jiggleGain = G.jiggle !== undefined ? G.jiggle : 1;
    h.group.rotation.order = 'YXZ';      // (as the first one built: see turn)
    return h;
  }
  // Which way her body faces. The whole rotation is written, not its yaw alone: a rotation that came back from a quaternion
  // (her portraits are drawn at the origin and she is put back: portrait_pose.js) may hold the same facing as a half turn about
  // the other two axes, and a yaw written over that mirrors her — she then stands with her back to whoever she should face.
  turn(yaw) { this.h.group.rotation.set(0, yaw, 0); }
  // the customiser: build her again with a new look, in place
  setLook(look) {
    const old = this.h, expr = old.expr, blade = old.bladeTarget;
    const h = this.makeHeroine(look);
    // (she stands where the old one stood, facing the way it faced: the facing is taken from the old figure itself, whatever
    // numbers its rotation was written in)
    const f = _a.set(0, 0, 1).applyQuaternion(old.group.quaternion);
    h.group.position.copy(old.group.position);
    old.dispose();
    this.h = h; this.anim.o = h; this.anim.rig = h.rig;
    this.turn(Math.atan2(f.x, f.z));
    h.setExpression(expr); h.bladeTarget = blade; h.bladeOn = blade;
    this.anim.update(0); h.update(0); h.resetSoft();
    const b = lookPalette(look).trail; for (const tr of [this.trail, this.trail2]) if (tr && tr.u && tr.u.uCol) tr.u.uCol.value.set(b[0], b[1], b[2]);
  }
  // another weapon in her hand (the shop; the title shows it at once)
  setWeapon(k) {
    this.W = weaponOf('katana');
    if (this.h.weapon !== this.W.k) this.setLook(this.G.look);
    this.trail.clear(); this.trail2.clear(); this.twinQ.length = 0;
  }
  setState(s) { if (this.state === 'charge' && s !== 'charge') this.G.audio.cut('gather'); this.state = s; this.t = 0; }      // the blade stops drinking the moment she lets go
  // her strokes cross the stereo field the way the blade crosses the screen: mirrored when she faces the camera
  get mirror() { return Math.cos(this.yaw - this.G.cam.yaw) > 0; }
  face(yaw, snap = false) { this.yawT = yaw; if (snap) this.yaw = yaw; }
  // Keep the parry instant for combat. Let the model turn from the last
  // rendered pose, including a second deflection during a previous pivot.
  turnParry(yaw) {
    const offset = angDiff(yaw, this.h.group.rotation.y);
    this.face(yaw, true);
    this.pivot = { offset, span: .067 + .025 * Math.abs(offset), parry: true };
  }
  dirTo(p) { return Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  // ------------------------------------------------------------ targeting
  pickTarget(yaw, maxDist = 9, cone = Math.PI) {
    let best = null, bs = 1e9;
    for (const e of this.G.enemies) {
      if (!e.alive || !e.targetable) continue;
      const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z, d = Math.hypot(dx, dz) - e.radius;
      if (d > maxDist) continue;
      const a = Math.abs(angDiff(yaw, Math.atan2(dx, dz)));
      if (a > cone) continue;
      const s = d + a * 2.4;
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  }
  validTarget(e, maxDist = Infinity) {
    return !!(e && e.alive && e.targetable && this.G.enemies.includes(e) &&
      Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) - e.radius <= maxDist);
  }
  duelTarget(maxDist = Infinity) {
    const boss = this.G.flow && this.G.flow.boss;
    return this.validTarget(boss, maxDist) ? boss : null;
  }
  combatTarget() {
    // A duel opponent stays in view across the arena, including rear teleports.
    // In crowds, retain a nearby living target and release it when unavailable.
    return this.duelTarget() || (this.validTarget(this.target, 14) ? this.target : this.pickTarget(this.yaw, 12));
  }
  // ------------------------------------------------------------ incoming damage
  // o: { dmg, from: Vector3, unblockable, projectile, owner, knock }
  tryHit(o) {
    if (this.dead || this.state === 'ult' || this.G.cinematic) return 'invuln';
    if (this.invuln > 0) {
      if (this.state === 'dodge' && this.dodgeT < 0.26 * this.winMul * this.G.pow.dodgeWin && !this.perfectUsed) { this.perfectUsed = true; this.perfectDodge(o); }
      return 'dodged';
    }
    const G = this.G;
    const yawFrom = Math.atan2(o.from.x - this.pos.x, o.from.z - this.pos.z);
    // after a parry the blade keeps turning blows aside for a moment (G.diff.aura seconds: 0.62 easy, 0.36 normal, 0.24 hard; renewed by each one it turns):
    // the rest of a burst, the second and third wave of a volley, a second swordsman. It works from any free stance,
    // even mid-swing, so the follow-up to a parried blow never has to be parried "again" on a frame.
    // Against her keen blade (see KEEN_LOCK) the afterglow only covers the twin edge of the cut that was just turned, and on the easy
    // setting the next cut of a flurry (keenAura) — both counted in the world's time, like her cuts (月影 slows her, not the heroine).
    const stA = this.state, keen = !!o.keen && !o.projectile && !o.unblockable;
    const glow = keen ? this.sinceKeen < KEEN_TWIN || this.sinceParry < (G.diff.keenAura || 0) : this.parryAura > 0;
    if (glow && !o.unblockable && this.chainN < 6 && (stA === 'parry' || stA === 'idle' || stA === 'run' || stA === 'guard' || stA === 'attack' || stA === 'charge' || stA === 'heavy')) {
      this.chainN++; this.stats.parry++; this.gainUlt(4); if (G.meta) G.meta.count('parry'); this.parryAura = (G.diff.aura || PARRY_AURA) + G.pow.aura; this.parryGrace = G.diff.grace || 0; this.kp2 = 9; this.sinceParry = 0;
      guardContact(_a,this,yawFrom);
      G.audio.sfx('parry', 0.8, 1.0 + this.chainN * 0.08);
      G.input.feedback?.(32, .12, .56);
      G.vfx.cuts.strike(_a,yawFrom,this.chainN%2 ? -.52 : .55,.68,BLADE_COL,true,'guard',this.pos.y);
      G.cam.impulse(.40,this.chainN%2 ? -1 : 1);
      G.vfx.parry(_a, 1.07, .08); G.vfx.sparks(_a, _b.set(Math.sin(yawFrom), 0.5, Math.cos(yawFrom)), 4, { speed: 7, spread: 0.9, color: [2.1, 1.13, .41], size: 0.052 });
      G.hitStop(0.04); G.cam.shake(0.25);
      if (stA === 'parry' || stA === 'idle' || stA === 'run' || stA === 'guard') {
        this.turnParry(yawFrom);
        this.anim.play('parry', { blend: 0.03, force: true }); this.setState('parry');
      }
      return 'parried';
    }
    // bullets are fast and hard to read, so they get a longer window than blades
    // (a keen cut: was its glint answered? — the press was weighed when it was made, keenPress)
    const timed = this.state === 'guard' && (keen ? this.keenAge < (G.diff.keen || 0.36) + 0.1 : this.guardT < (o.projectile ? PARRY_WIN_SHOT : PARRY_WIN) * this.winMul);
    // a timed parry turns to meet the blow by itself; a held guard only covers the front
    if (this.state === 'guard' && !o.unblockable && (timed || Math.abs(angDiff(this.yaw, yawFrom)) < 1.9)) {
      if (timed) {
        // parry
        this.turnParry(yawFrom);
        guardContact(_a,this,yawFrom);
        this.chainN = 0; this.parryHold = 0; this.parryAura = (G.diff.aura || PARRY_AURA) + G.pow.aura; this.parryGrace = G.diff.grace || 0; this.kp2 = 9; this.sinceParry = 0;
        this.stats.parry++; if (keen) { this.keenAge = 9; this.sinceKeen = 0; }      // (one press, one cut)
        this.gainUlt(9);
        G.audio.sfx('parry');
        G.input.feedback?.(58, .4, .97);
        G.vfx.cuts.strike(_a,yawFrom,.50,1.34,BLADE_COL,true,'guard',this.pos.y);
        G.cam.impulse(.91,1);
        G.vfx.parry(_a, 1.57, .105); G.vfx.sparks(_a, _b.set(Math.sin(this.yaw), 0.5, Math.cos(this.yaw)), 8, { speed: 9, spread: 0.9, color: [2.13, 1.55, .46], size: 0.058 });
        G.hitStop(.065); G.cam.shake(0.45); G.cam.kick(4);
        G.post.u.uCA.value = 0.035;
        G.hud.toast('弾き');
        // what a clean parry pays: a few shards, a moment in which the next cut is a riposte, and (a boon) a ring of steel
        if (G.meta) { G.meta.gain(2); G.meta.count('parry'); }
        if (G.pow.parryHeal > 0) this.heal(G.pow.parryHeal);
        this.riposteT = 0.9;
        this.refund(.9);
        this.chaseT = .54;
        if (G.pow.burst > 0) this.parryBurst(G.pow.burst);
        this.anim.play('parry', { blend: 0.03, force: true }); this.setState('parry');
        this.h.setExpression(FACE.battle);
        return 'parried';
      }
      _a.copy(this.bladeBase).lerp(this.bladeTip, 0.4);
      this.hp -= o.dmg * (G.diff.chip || 0.15) * G.pow.taken; this.stats.block++; G.audio.sfx('clash', 0.8); this.thorn(o);
      G.vfx.sparks(_a, _b.set(Math.sin(this.yaw), 0.4, Math.cos(this.yaw)), 12, { speed: 7, color: [2.2, 1.8, 1.2] });
      this.vel.set(-Math.sin(yawFrom) * (o.guardKnock ?? 4.5), 0, -Math.cos(yawFrom) * (o.guardKnock ?? 4.5));
      G.cam.shake(0.22);
      this.syncHud();
      // a keen cut caught instead of turned: say why (the guard was hammered at, or was up too soon)
      if (keen) {
        // the answering press was spoiled (cueAns: by hammering, or by a press before the flash), or there was no press that counted
        // since the flash: the guard was simply up — held, or raised before the flash (or with it, where that is too soon)
        const why = this.cueAns && this.cueAns !== 'armed' ? this.cueAns : this.kp1 > 0.75 ? 'hold' : 'early';
        this.keenAge = 9; this.stats.keenMiss = (this.stats.keenMiss || 0) + 1;
        G.hud.toast(KEEN_WHY[why], true); if (o.owner && o.owner.onSloppy) o.owner.onSloppy(why);
      }
      if (this.hp <= 0) this.die();
      return 'blocked';
    }
    // a blade that lands while she could still raise her guard waits a few frames: a slightly late press still parries
    // (out of a parry too, for a keen cut: the afterglow does not cover the next cut of her flurry, the next press does)
    if (!o._late && !o.projectile && !o.unblockable && !this.lateHit && (this.canGuard() || (keen && stA === 'parry'))) {
      this.lateHit = { o: Object.assign({}, o, { from: o.from.clone(), _late: true }), t: LATE_GRACE };
      return 'pending';
    }
    // For a moment after a parry (G.diff.grace) the blade is still up: one blow that neither the aura nor a new press met
    // is caught on it — chip instead of a clean hit. (The second wave of a volley after a single press, at normal.)
    // Her keen blade is caught this way too (not turned: she loses no poise), and the player is told that each cut wants its own press.
    if (!o.unblockable && this.parryGrace > 0 && (stA === 'parry' || stA === 'idle' || stA === 'run')) {
      this.parryGrace = 0;
      if (keen) { this.stats.keenMiss = (this.stats.keenMiss || 0) + 1; G.hud.toast(KEEN_WHY.late, true); }
      _a.copy(this.bladeBase).lerp(this.bladeTip, 0.4);
      this.hp -= o.dmg * (G.diff.chip || 0.15) * G.pow.taken; this.stats.block++; G.audio.sfx('clash', 0.8); this.thorn(o);
      G.vfx.sparks(_a, _b.set(Math.sin(this.yaw), 0.4, Math.cos(this.yaw)), 12, { speed: 7, color: [2.2, 1.8, 1.2] });
      this.vel.set(-Math.sin(yawFrom) * (o.guardKnock ?? 4.5), 0, -Math.cos(yawFrom) * (o.guardKnock ?? 4.5));
      G.cam.shake(0.22);
      this.syncHud();
      if (this.hp <= 0) this.die();
      return 'blocked';
    }
    // (a boon of the endless night) the moon's shield: once a wave, a clean hit is simply not there
    const run = G.meta && G.meta.run;
    if (run && run.ward > 0) {
      run.ward--; this.invuln = Math.max(this.invuln, 0.6); this.shieldFx = 0.5;
      _a.set(this.pos.x, this.pos.y + 1.1, this.pos.z);
      G.vfx.ring(_a, 0.3, 2.2, [1.6, 2.2, 3.2], 0.35, false, _b.set(Math.sin(yawFrom), 0, Math.cos(yawFrom))); G.vfx.flare(_a, 3, [1.6, 2.2, 3.2], 0.2);
      G.audio.sfx('shield', 1); G.hud.toast('月の盾'); this.h.setFlash(0.6, 0.8, 1, 0.8);
      return 'blocked';
    }
    // the great blade: a light blow that lands while she is swinging does not stop the swing, and bites less deep
    const steady = this.W.armor && (stA === 'attack' || stA === 'heavy' || stA === 'charge') && !o.unblockable && o.dmg < this.maxHp * 0.16;
    // take the hit
    this.hp -= o.dmg * G.pow.taken * (steady ? 0.7 : 1); this.stats.hitsTaken++;
    G.audio.sfx('hurt'); G.cam.shake(0.5); G.hitStop(0.06);
    G.post.u.uFlash.value.set(1.0, 0.15, 0.2, 0.28);
    _a.set(this.pos.x, this.pos.y + 1.2, this.pos.z);
    G.vfx.sparks(_a, _b.set(-Math.sin(yawFrom), 0.4, -Math.cos(yawFrom)), 14, { speed: 6, color: [2.5, 0.6, 0.5] });
    G.hud.damage(_a, o.dmg * G.pow.taken * (steady ? 0.7 : 1), 'hurt'); G.hud.dropTier();
    this.h.setFlash(1, 0.3, 0.3, 0.7);
    this.syncHud();
    if (this.hp <= 0) { this.die(); return 'hit'; }
    if (steady) { this.invuln = Math.max(this.invuln, 0.35); if (G.dir) G.dir.hit(); return 'hit'; }
    const k = o.knock || 5;
    // In a duel she reels with her eyes on her opponent: a burst of floor light or a stray shot from the side must not turn her
    // back on the knight. The push still comes from where the blow did, unless that was right under her feet (then: away from her).
    const opp = this.duelTarget();
    let push = yawFrom;
    if (opp && Math.hypot(o.from.x - this.pos.x, o.from.z - this.pos.z) < 1.2) push = this.dirTo(opp.pos);
    this.vel.set(-Math.sin(push) * k, 0, -Math.cos(push) * k);
    this.face(opp ? this.dirTo(opp.pos) : yawFrom, true);
    this.anim.play('hit', { blend: 0.03, force: true }); this.setState('hit'); this.h.setExpression(FACE.hurt);
    this.combo = -1; this.charge = 0; this.chaseT = this.riposteT = 0; this.connected = false;
    // no second blow while she is still reeling from the first — longer in a crowd, where the next one was already on its way; and the
    // crowd itself holds off for a moment (director.js)
    const duel = G.flow && G.flow.boss && G.flow.boss.alive;
    this.invuln = Math.max(this.invuln, duel ? 0.5 : 0.8);
    if (G.dir) G.dir.hit();
    return 'hit';
  }
  // (a boon) what she catches on her guard is answered
  thorn(o) { const G = this.G, w = o.owner; if (G.pow.thorn > 0 && w && w.alive && w.takeHit && !o.projectile) w.takeHit({ dmg: G.pow.thorn, from: this.pos, poise: 6, quiet: true }); }
  // (a boon) the shadow she left behind cuts everything round where she stood
  shadowCut(dmg) {
    const G = this.G, c = this.dodgeFrom;
    let n = 0;
    for (const e of G.enemies) {
      if (!e.alive || !e.hittable) continue;
      if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) - e.radius > 3.6) continue;
      if (e.takeHit({ dmg, from: this.pos, poise: 16, heavy: true }) !== 'none') n++;
    }
    _a.set(c.x, c.y + 1.0, c.z);
    G.vfx.ring(_b.set(c.x, c.y + 0.08, c.z), 0.4, 3.6, [1.2, 0.8, 2.6], 0.3); G.vfx.flare(_a, 3, [1.4, 1.0, 3.0], 0.16);
    G.vfx.arc(_a, _b.set(0, 1, 0), _c.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 3.2, [0.5, 0.35, 1.2], 0.26, 1.5);
    if (n) { G.audio.sfx('hitBig', 0.7, 1.2); G.hud.hit(n); }
  }
  // (a boon of the endless night) the parry itself cuts everything within reach
  parryBurst(dmg) {
    const G = this.G;
    for (const e of G.enemies) {
      if (!e.alive || !e.hittable) continue;
      if (Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) - e.radius > 3.4) continue;
      e.takeHit({ dmg, from: this.pos, poise: 14, yaw: this.yaw });
    }
    _a.set(this.pos.x, this.pos.y + 1.0, this.pos.z);
    G.vfx.flare(_a, 3.4, [2.0, 1.6, 3.2], 0.16);
  }
  perfectDodge(o) {
    const G = this.G;
    this.stats.perfect++;
    this.refund(1.5);
    this.gainUlt(14 + G.pow.dodgeUlt);
    if (G.meta) { G.meta.gain(3); G.meta.count('perfect'); }
    G.audio.sfx('perfect'); this.sinceFlare = 0;
    G.input.feedback?.(65, .06, .78);
    this.moonT = G.pow.umbra ? 4.8 : 2.4;
    G.slowMo(.2, this.moonT);
    if (G.pow.kage > 0) this.shadowCut(G.pow.kage);
    if (G.pow.read) this.riposteT = 2.4;
    G.hud.toast('月影');
    this.h.spawnGhost(.48, [.42, .63, 1.08], .71);
    G.post.u.uCA.value = 0.05;
    G.cam.kick(8);
    G.cam.impulse(1,0);
    G.vfx.cuts.strike(_a.copy(this.dodgeFrom).setY(this.dodgeFrom.y+.95), this.dodgeYaw, .29, 1.26, [.24,.83,1], false, 'moon', this.pos.y);
    this.dodgeCD = 0;
  }
  // Reward a deliberate defence or a single confirmed stroke, not the
  // number of colliders crossed. Automatic parry echoes grant no refund.
  refund(seconds) { this.skillCD = Math.max(0, this.skillCD - seconds); }
  gainUlt(v) { this.ult = Math.min(this.ultMax, this.ult + v * this.G.pow.ult); this.G.hud.setUlt(this.ult / this.ultMax); }
  // bought strengths or a boon changed her numbers (meta.js): health keeps its share of the new maximum
  applyPow() { const k = this.hp / this.maxHp; this.maxHp = 1000 * this.G.pow.hp; this.hp = Math.min(this.maxHp, k * this.maxHp); this.ultMax = this.G.pow.ultMax || 100; this.ult = Math.min(this.ult, this.ultMax); this.syncHud(); }
  syncHud() { this.G.hud.setHP(this.hp / this.maxHp); this.G.hud.setUlt(this.ult / this.ultMax); }
  heal(v) { this.hp = Math.min(this.maxHp, this.hp + v); this.syncHud(); }
  die() {
    // (the endless night) 黄泉返り / 目覚め: once, she gets up again
    const G = this.G, run = G.meta && G.meta.run;
    if (run && run.revives > 0) {
      run.revives--; this.hp = this.maxHp * 0.5; this.invuln = 2.6; this.syncHud();
      _a.set(this.pos.x, this.pos.y + 1.0, this.pos.z);
      G.vfx.ring(_b.set(this.pos.x, this.pos.y + 0.08, this.pos.z), 0.5, 7, [2.6, 2.2, 3.2], 0.6); G.vfx.flare(_a, 6, [2.6, 2.2, 3.2], 0.3); G.vfx.burst(_a, 50, { speed: 10, color: [2.2, 1.8, 3.2] });
      G.audio.sfx('revive', 1); G.hud.toast('黄泉返り', true); G.slowMo(0.25, 1.2); G.post.u.uFlash.value.set(0.8, 0.75, 1, 0.6);
      for (const e of G.enemies) { if (!e.alive || !e.hittable) continue; if (Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) - e.radius < 7) e.takeHit({ dmg: 120, from: this.pos, poise: 60, heavy: true }); }
      return;
    }
    this.hp = 0; this.dead = true; this.setState('dead'); this.anim.play('death', { blend: 0.06, force: true }); this.h.bladeTarget = 0; this.h.setExpression(FACE.hurt);
    this.G.slowMo(0.3, 1.6); this.G.onPlayerDead();
  }
  // ------------------------------------------------------------ actions
  startAttack(i) {
    this.riposte = this.riposteT > 0; this.riposteT = 0;      // (the cut that follows a clean parry: see RIPOSTE)
    const G = this.G, a = this.riposte && i === 2 ? RIP : ATK[i];
    const W = this.W;
    const pursue = this.riposte || this.chaseT > 0 || this.runT > .34;
    this.chaseT = 0;
    // If another tap began a wind-up just before an evade, keep credit
    // for the landed step, never for the unfinished one.
    this.previousCut = this.connected && this.combo === i-1 &&
      (this.state === 'attack' || (this.comboReset > 0 && (this.state === 'run' || this.state === 'idle'))) ? this.combo : -1;
    this.combo = i; this.atk = a; this.setState('attack'); this.hitIdx = 0; this.buffer = 0; this.sfxDone = 0;
    // One clock drives root motion, the blade pose, audio and contact.
    this.strokeRate = W.spd * (a === RIP ? 1.5 : TEMPO[i] +
      (this.previousCut >= 0 || pursue ? LINK_GAIN[i] : 0));
    this.connected = false;
    this.poseLag = 0;
    this.anim.play(a.clip, { blend: .031, force: true, speed: this.strokeRate });
    this.h.setExpression(a.face);
    // aim: input direction first, snapping onto a nearby enemy
    const mv = G.input.move;
    let yaw = this.yaw;
    if (Math.hypot(mv.x, mv.y) > 0.3) yaw = this.inputYaw();
    const reach = this.riposte ? 9.4 : 7.5;
    const tgt = this.duelTarget(reach) || this.pickTarget(yaw, reach, Math.hypot(mv.x, mv.y) > 0.3 ? 1.0 : Math.PI);
    this.target = tgt;
    let dist = a.lunge[2], pursuit = false;
    if (tgt) {
      yaw = this.dirTo(tgt.pos);
      const gap = Math.hypot(tgt.pos.x-this.pos.x, tgt.pos.z-this.pos.z) - tgt.radius - 1.15 * (.4 + .6 * W.reach);
      pursuit = pursue && tgt.hittable && gap > 2.65;
      const stride = pursuit ? (this.riposte ? 7.6 : 6.3) : a.lunge[2] + 2.2;
      dist = Math.max(0, Math.min(stride, gap));
    }
    // Commit the aim immediately for gameplay, ease the rendered body into
    // alignment before the first active frame, even if the target is behind.
    const from = this.h.group.rotation.y;
    this.face(yaw, true);
    this.pivot = { offset: angDiff(yaw,from), span: Math.min(.104, .88 * a.hits[0].t / this.strokeRate) };
    // An attack press after evading, passing through or taking out a target
    // closes the gap in one step. Lock direction now; never track a teleport.
    this.lunge = { t0: pursuit ? .008 : a.lunge[0], t1: pursuit ? a.hits[0].t : a.lunge[1], d: dist, done: 0, pursuit, from: pursuit ? this.pos.clone() : null };
    if (pursuit) {
      this.vel.set(0,0,0);
      G.audio.sfx('pursuit', .93, this.riposte ? 1.12 : 1, this.mirror);
      G.cam.impulse(.63, Math.sin(yaw-G.cam.forwardYaw));
      this.h.spawnGhost(.168, [.31,.56,1.12], .40);
    }
  }
  inputYaw() { const mv = this.G.input.move; return this.G.cam.forwardYaw + Math.atan2(-mv.x, -mv.y); }
  // one hit of her blade against everything in its reach. h: { r, arc, dmg, poise, stop, shake, heavy, launch } as authored for the
  // 月光刀; the weapon in her hand scales it (weapons.js) unless h.raw. h.second: the other blade of a pair, a beat later.
  doHit(h) {
    const G = this.G, W = h.raw ? RAW : this.W, P = G.pow;
    const R = h.r * W.reach, arc = h.arc >= 360 ? 360 : Math.min(360, h.arc + W.arc);
    let n = 0, kills = 0, landed = false, shell = false;
    _a.set(this.pos.x, this.pos.y + 1.1, this.pos.z);
    const rip = this.riposte && !h.raw;
    const tilt = rip ? .11 : h.charged ? -.36 : this.combo === 3 && this.hitIdx === 2 ? -.23 : CUT_ANGLE[this.combo] ?? 0;
    const force = rip || h.launch ? 1.4 : h.heavy ? 1.03 : .61;
    for (const e of G.enemies) {
      if (!e.alive || !e.hittable) continue;
      const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z, d = Math.hypot(dx, dz) - e.radius;
      if (d > R) continue;
      if (arc < 360 && d > 0.3 && Math.abs(angDiff(this.yaw, Math.atan2(dx, dz))) > arc * 0.5 * Math.PI / 180) continue;
      const mult = (1 + (P.bloom ? Math.min(0.8, G.hud.combo * 0.009) : Math.min(0.5, G.hud.combo * 0.006))) * (rip ? W.rip : 1) * W.dmg * (h.charged ? P.heavy : 1);
      const hit = { dmg: h.dmg * mult, from: this.pos, poise: h.poise * W.poise * P.poise, heavy: h.heavy, launch: h.launch, yaw: this.yaw, riposte: !!rip };
      const res = e.takeHit(hit);
      if (res === 'none') continue;
      n++; if (res === 'kill') kills++;
      if (res !== 'kill' && res !== 'blocked') {
        if (P.burn > 0) { e.burnT = 3; e.burnD = P.burn; }
        if (P.echo > 0 && Math.random() < P.echo && e.alive) { e.takeHit(Object.assign({}, hit, { dmg: hit.dmg * 0.6, poise: 4 })); G.hud.hit(1); _b.set(e.pos.x, e.pos.y + (e.hitHeight || 1.1), e.pos.z); G.vfx.ring(_b, 0.15, 1.1, [2.2, 1.8, 3.2], 0.2, false, _c.set(dx, 0, dz).normalize()); }
      }
      const cy = e.pos.y + (e.hitHeight || 1.1);
      const il = 1 / (Math.hypot(dx, dz) || 1);
      _b.set(e.pos.x - dx * il * e.radius * 0.8, cy, e.pos.z - dz * il * e.radius * 0.8);
      if (res === 'blocked') { G.vfx.sparks(_b, _c.set(-dx * il, 0.5, -dz * il), 14, { speed: 9, color: [2.4, 1.8, 1.0] }); G.vfx.flare(_b, 1.4, [2.4, 2.0, 1.4], 0.1); }
      else {
        landed = true;
        shell ||= !e.isBoss;
        const stroke = !h.raw && this.state==='attack';
        const kind = !stroke ? null : rip ? 'thrust' : this.combo===1 || this.combo===3 ? 'reverse' : 'cut';
        if (stroke) {
          // At the crossing pose the rising cut first meets the lower
          // edge of the target. The overhead reaches it from above.
          _b.y += Math.min(1,cy-e.pos.y)*(rip ? -.1 : this.combo===0 ? -.31 : this.combo===1 ? -.18 : h.launch ? .14 : 0);
        }
        if (n <= 4) G.vfx.cuts.strike(_b,this.yaw,tilt,force,rip ? [.27,.8,1] : BLADE_COL,false,kind,this.pos.y);
        const count = stroke ? h.heavy ? 9 : 5 : h.heavy ? 22 : 12;
        G.vfx.sparks(_b, _c.set(dx * il, 0.35, dz * il), count, { speed: h.heavy ? 12 : 8, color: [1.9, 1.1, 3.0], size: stroke ? .06 : .075 });
        G.vfx.flare(_b, stroke ? h.heavy ? 1.46 : 1.03 : h.heavy ? 2.2 : 1.4, rip ? [.46,2.13,2.72] : [2.2, 1.6, 3.0], stroke ? .087 : .11);
        G.hud.hit(1); this.gainUlt((h.heavy ? 3.2 : 2.0) * W.ult);
      }
    }
    // cut enemy bolts
    for (const p of G.projectiles) {
      if (p.dead || p.owner !== 'enemy' || !p.cuttable) continue;
      const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z;
      if (Math.hypot(dx, dz) < R + 0.3 && (arc >= 360 || Math.abs(angDiff(this.yaw, Math.atan2(dx, dz))) < arc * 0.5 * Math.PI / 180 + 0.2)) { p.dead = true; G.vfx.sparks(p.pos, _c.set(0, 1, 0), 8, { speed: 5, color: [2.4, 1.2, 0.6] }); G.audio.sfx('deflect', 0.6); }
    }
    if (landed && !h.raw && !h.second) {
      // Once per hit window, including the overhead into a fresh group.
      if (kills) this.chaseT = .65;
      this.refund(h.launch ? 1.5 : rip ? .55 : kills ? .45 : 0);
    }
    if (landed && rip) {
      // the riposte landed: say so, and let it be felt
      G.hud.toast('返し刃'); G.hitStop(.096); G.cam.kick(4); G.post.u.uCA.value = Math.max(G.post.u.uCA.value, 0.04);
      G.audio.sfx('riposte', 1, W.pitch); if (G.meta) { G.meta.gain(2); G.meta.count('rip'); }
      if (P.leech > 0) this.heal(P.leech);
    }
    if (!h.raw && !(W.twin && !h.second && !h.solo)) this.riposte = false;      // (a pair of blades: both edges of the stroke are the riposte)
    if (n) {
      const light = h.second ? 0.5 : 1;
      G.cam.impulse(.76*force*light,tilt > 0 ? 1 : -1);
      // Tiny contacts punctuate the spin without turning a group into syrup.
      const hold = h.launch ? 1 : h.heavy ? .84 : .49;
      G.hitStop(h.stop * hold * W.stop * light * (n > 2 ? 1.12 : 1)); G.cam.shake(h.shake * Math.min(1.3, W.stop) * light);
      if (landed && !h.second) {
        if (h.launch || rip) G.input.feedback?.(87, .88, .51);
        else if (h.heavy) G.input.feedback?.(51, .49, .48);
        else G.input.feedback?.(27, .12, .41);
      }
      const tone = h.heavy ? 'hitBig' : shell ? 'hitShell' : 'hit';
      G.audio.sfx(tone, rip ? .68 : h.second ? .75 : 1, (.963 + Math.random() * .072) *
        (h.second ? 1.12 : 1) * (.5 + .5 * W.pitch) * (h.heavy ? 1 : 1 + .026 * Math.max(0,this.combo)), this.mirror);
      if (h.heavy) { G.post.u.uCA.value = Math.max(G.post.u.uCA.value, 0.03); G.cam.kick(3); }
      // (a boon) every fourth stroke that bites lets a blade of light go
      if (P.star > 0 && !h.second && ++this.starN >= 4) { this.starN = 0; G.meta.star(this.pos); }
    }
    // the other blade of the pair follows a beat later
    if (W.twin && !h.second && !h.raw && !h.solo) this.twinQ.push({ t: 0.075, h: Object.assign({}, h, { second: true, launch: false }) });
    this.lastKills = kills;
    this.landed = landed;
    return n;
  }
  slashFx(radius, color = BLADE_COL, dur = 0.2) {
    // orient an arc mesh from the actual blade motion
    const G = this.G, S = this.trail.samples;
    this.rig.b('chest').getWorldPosition(_a);
    if (S.length < 3) return;
    _b.subVectors(S[0].t, _a); _c.subVectors(S[Math.min(S.length - 1, 3)].t, _a);
    _d.crossVectors(_b, _c);
    if (_d.lengthSq() < 1e-4) return;
    _d.normalize();
    _e.addVectors(_b, _c).normalize();
    G.vfx.echoes.spawn(_a,_d,_e,radius,dur+.123,color);
    G.vfx.arc(_a, _d, _e, radius, color, dur, 1.18);
  }
  // states the guard can be raised from: standing, running, charging, and any moment of her own swing
  // a glint has appeared (main.js: every glint comes through here); tag 'keen' = her blade
  onCue(lead, tag) {
    if (tag === 'keen') {
      this.cueK = lead + KEEN_LATE; this.cueLead = lead; this.cueAge = 0; this.cueOpen = true; this.cueAns = null;
      if (!this.lateHit) this.keenAge = 9;      // (a press that answered an earlier glint does not answer this one)
      // Tie the tap to the exact scheduled cut. A cancelled stroke,
      // a feint or a different actor cannot inherit it. At hard difficulty
      // an immediate press still needs a later response to the flash.
      if (this.waterCue && this.waterCue === this.G.flow.boss?.blowFn &&
          this.kp1 <= WATER_BUFFER + 1e-6 && !this.lateHit && lead <= (this.G.diff.keen || .36)) {
        this.cueOpen = false; this.ansT = this.kp1; this.keenAge = 0; this.cueAns = 'armed';
      }
      this.waterCue = null;
    } else this.cueO = lead + KEEN_LATE;
  }
  // the guard button was pressed: does this press count against a keen blade? (rules at KEEN_LOCK)
  keenPress() {
    const mash = this.kp2 < KEEN_MASH; this.kp2 = this.kp1; this.kp1 = 0;
    const boss = this.G.flow?.boss;
    this.waterCue = null;
    if (this.lateHit && this.lateHit.o.keen) { this.keenAge = 0; return; }      // a hair late for the cut that is landing: it is that cut's press
    if (boss?.duel?.id === 'shizuru' && boss.blowFn && boss.cueT > 0 &&
        boss.cueT <= WATER_BUFFER + 1e-6 && !mash && !this.keenLock) {
      this.waterCue = boss.blowFn;
      return;
    }
    if (this.cueK > 0 && this.cueOpen) {                                          // the first press since her glint: its answer
      if (this.cueLead - this.cueAge > (this.G.diff.keen || 0.36)) return;        // (made with the flash, where that is too soon: let be — it has to be made again)
      this.cueOpen = false; this.ansT = 0;
      if (this.keenLock > 0) this.cueAns = mash || this.lockMash ? 'mash' : 'again';
      else { this.keenAge = 0; this.cueAns = 'armed'; }
    } else if (this.cueK > 0 && this.ansT < KEEN_DBL) { /* a double tap on the same flash */ }
    else if (this.cueO > 0) { /* the answer to something else: a thrown blade, a crescent, a bullet */ }
    else { this.keenLock = KEEN_LOCK; this.lockMash = mash; }                     // it answers nothing
  }
  canGuard() {
    if (!this.control || this.dead || this.G.cinematic) return false;
    const st = this.state;
    return st === 'idle' || st === 'run' || st === 'charge' || st === 'guard' || (st === 'attack' && this.t > 0.04) || (st === 'heavy' && this.t > 0.14) || this.skillReady();
  }
  skillReady() {
    return this.state === 'skill' && this.skillPhase === 1 && this.skillHitN === 3 && this.t >= SKILL_RECOVER;
  }
  resolveLate() {
    const L = this.lateHit; if (!L) return;
    this.lateHit = null;
    const r = this.tryHit(L.o), w = L.o.owner;
    if (r === 'parried' && w && w.alive && w.onParried && !L.o.noStagger) w.onParried(L.o);      // (L.o: the blow as it was struck — by now its owner may be into the next one)
  }
  // ------------------------------------------------------------ update
  update(dt, raw) {
    const G = this.G, inp = G.input, B = inp.b, h = this.h;
    const ctl = this.control && !this.dead && !G.cinematic;
    const fighting = ctl && this.combat && G.state === 'play';
    const opponent = fighting ? this.combatTarget() : null;
    if (fighting) this.target = opponent;
    else if (!this.validTarget(this.target)) this.target = null;
    this.t += dt;
    this.chaseT = Math.max(0, this.chaseT - dt);
    this.dodgeFromT = Math.max(0, this.dodgeFromT - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.dodgeCD = Math.max(0, this.dodgeCD - dt);
    this.skillCD = Math.max(0, this.skillCD - dt);
    this.buffer = Math.max(0, this.buffer - dt);
    if (!ctl) { this.clearInputs(); this.moonT = 0; }
    if (ctl && B.attack.pressed) {
      this.buffer = this.state === 'attack' && this.combo === 4 ? .35 : .28;
    }
    this.guardBuf = Math.max(0, (this.guardBuf || 0) - dt);
    this.parryAura = Math.max(0, (this.parryAura || 0) - dt);
    this.parryGrace = Math.max(0, (this.parryGrace || 0) - dt);
    // (see KEEN_LOCK) what is measured against her cuts runs on the world's clock (月影 and hit-stop slow her glints and blows alike);
    // what is measured against the player's thumb runs on the wall clock
    const wdt = G.dt !== undefined ? G.dt : dt, rdt = raw !== undefined ? raw : dt;
    this.moonT = Math.max(0, this.moonT - rdt);
    this.riposteT = Math.max(0, this.riposteT - rdt);
    this.afterT = Math.max(0, this.afterT - wdt); this.shieldFx = Math.max(0, this.shieldFx - rdt);
    // the second blade of a pair lands a beat after the first
    for (let i = this.twinQ.length - 1; i >= 0; i--) {
      const q = this.twinQ[i];
      q.t -= dt;
      if (q.t > 0) continue;
      this.twinQ.splice(i, 1);
      if (!this.dead && this.state !== 'hit') {
        this.doHit(q.h);
        // Retain the fractional contact time when a frame straddles the hit.
        this.trail2.mark(dt+q.t);
      }
    }
    this.keenAge += wdt; this.cueAge += wdt; this.sinceParry += wdt; this.sinceKeen += wdt;
    this.cueK = Math.max(0, this.cueK - wdt); this.cueO = Math.max(0, this.cueO - wdt);
    this.kp1 += rdt; this.kp2 += rdt; this.ansT += rdt; this.keenLock = Math.max(0, this.keenLock - rdt);
    if (this.waterCue && this.kp1 > WATER_BUFFER + 1e-6) this.waterCue = null;
    if (ctl && B.guard.pressed) {
      this.guardBuf = 0.2;   // a tap made a moment too early (mid-dodge, mid-stagger) still raises the guard
      this.keenPress();
    }
    const mvx = ctl ? inp.move.x : 0, mvy = ctl ? inp.move.y : 0, mvl = Math.hypot(mvx, mvy);
    let wantYaw = null, moveSp = 0;
    const st = this.state;
    // A quick tap remains a precise step. Sustained directional input opens
    // into a sprint; a reversal sheds the boost, never the stick direction.
    if (fighting && (st === 'run' || st === 'idle') && mvl > .75) {
      const heading = this.inputYaw();
      if (this.vel.x*Math.sin(heading) + this.vel.z*Math.cos(heading) < -1) this.runT = 0;
      this.runT = Math.min(.48, this.runT + dt);
    } else {
      // The thumb may leave the movement pad just before reaching attack.
      if (fighting && st === 'run' && mvl < .3 && this.runT > .34)
        this.chaseT = Math.max(this.chaseT, .085);
      this.runT = 0;
    }
    // Store only the last mobility press. Commit its world-space direction
    // now, before the lock-on camera swings round. Guard stays cue-timed.
    if (this.intent && ((this.intent.left -= dt) <= 0 || B.guard.pressed || B.attack.pressed || B.ult.pressed)) this.intent = null;
    if (ctl && (B.dodge.pressed || B.skill.pressed)) {
      const dodge = B.dodge.pressed;
      this.intent = (dodge ? this.dodgeCD : this.skillCD) <= .17
        ? { dodge, left: .17, yaw: mvl > .3 ? this.inputYaw() : null } : null;
    }
    // Accept an early press during the opening materialisation without wasting
    // the gauge in empty space. Only the opening of Lunar Tide has this grace.
    this.ultQueue = Math.max(0,(this.ultQueue || 0)-rdt);
    if (st === 'skill') {
      if (B.dodge.pressed || B.attack.pressed || B.guard.pressed) this.ultQueue = 0;
      if (ctl && B.ult.pressed && this.ult >= this.ultMax && G.canUlt()) this.ultQueue = .22;
    }
    if (ctl && B.ult.pressed && G.mode==='skirmish' && G.skirmish.id==='moon' && G.skirmish.waveIndex===0 &&
      (G.skirmish.screen==='intro'||G.skirmish.screen==='fight') && this.ult>=this.ultMax && !G.canUlt()) this.ultQueue=2.4;
    // ---- global transitions
    if (ctl && st !== 'ult' && (st !== 'skill' || this.skillReady()) && st !== 'hit') {
      const action = this.intent;
      if ((B.ult.pressed || this.ultQueue>0) && this.ult >= this.ultMax && G.canUlt()) { this.clearInputs(); this.startUlt(); }
      else if (action && st !== 'dodge' && (action.dodge ? this.dodgeCD : this.skillCD) <= 0) {
        this.intent = null;
        this.guardBuf = 0;
        if (!B.attack.pressed) this.buffer = 0;
        if (action.dodge) this.startDodge(action.yaw);
        else this.startSkill(action.yaw);
      }
      // (pressing again out of a parry opens a fresh window at once)
      else if (((B.guard.down || this.guardBuf > 0) && this.canGuard()) || (st === 'parry' && this.t > 0.1 && (B.guard.pressed || this.guardBuf > 0))) { if (st !== 'guard') { this.setState('guard'); this.guardT = 0; this.guardHeld = 0; this.guardBuf = 0; this.anim.play('guard', { blend: 0.07 }); G.audio.sfx('guardUp'); const tg = this.pickTarget(this.yaw, 12); if (tg) this.face(this.dirTo(tg.pos)); h.setExpression(FACE.battle); } }
    }
    if (this.lateHit) { this.lateHit.t -= raw !== undefined ? raw : dt; if (this.lateHit.t <= 0 || this.state === 'guard' || this.state === 'dodge' || this.state === 'ult') this.resolveLate(); }
    switch (this.state) {
      case 'idle': case 'run': {
        if (mvl > 0.15) {
          const drive = Math.max(0, (this.runT-.11)/.37);
          const pace = RUN_SPEED + SPRINT_GAIN * drive*drive*(3-2*drive);
          wantYaw = this.inputYaw(); moveSp = (fighting ? pace : 6.4) * G.pow.speed * Math.min(1, mvl * 1.15);
          if (opponent) { this.moveYawOverride = wantYaw; wantYaw = this.dirTo(opponent.pos); }
          if (this.state !== 'run') { this.state = 'run'; }
          this.anim.play('run', { blend: .085, speed: 0.75 + 0.3 * Math.min(1, mvl) });
        } else {
          if (this.state !== 'idle') this.state = 'idle';
          if (opponent) wantYaw = this.dirTo(opponent.pos);
          // (on the title she does not stand like a statue: now and then a hand goes up through her hair)
          if (G.state === 'title' && !this.viewPose && !this.combat) { this.fidgetT = (this.fidgetT === undefined ? 7 : this.fidgetT) - dt; if (this.fidgetT <= 0) { this.fidgetT = 9 + Math.random() * 8; let c; do { c = IDLE_ACTS[(Math.random() * IDLE_ACTS.length) | 0]; } while (c === this.lastAct && IDLE_ACTS.length > 1); this.lastAct = c; this.anim.play(c, { blend: 0.4, force: true }); } }
          // (a stroke of acting that is still running — the victory, the hand through her hair — is left to finish when she is not the player's to move)
          const acting = this.anim.cur && !this.anim.cur.loop && !this.anim.done && !this.viewPose && (!ctl || ACTING[this.anim.name] === 2) && !!ACTING[this.anim.name];
          if (!acting) this.anim.play(this.viewPose || (this.combat ? 'ready' : 'stand'), { blend: this.viewPose ? 0.3 : 0.22 });
        }
        if (this.comboReset > 0) { this.comboReset -= dt; if (this.comboReset <= 0) this.combo = -1; }
        if (ctl && this.buffer > 0) {
          this.startAttack(this.combo >= 0 && this.combo < ATK.length - 1 && this.comboReset > 0 ? this.combo + 1 : 0);
          moveSp = 0;
        }
        if (G.state !== 'title' && G.state !== 'viewer' && h.expr !== FACE.battle && h.expr !== FACE.neutral && this.t > 0.5 && this.exprLock <= 0) h.setExpression(this.combat ? FACE.battle : FACE.neutral);
        break;
      }
      case 'attack': {
        const a = this.atk, W = this.W, t = this.t * this.strokeRate;      // (every timing of the stroke runs at the weapon's tempo)
        if (a.sfx && this.sfxDone < 1 && t >= a.sfx[1]) { G.audio.sfx(a.sfx[0], 1, a.sfx[2] * W.pitch, this.mirror !== !!a.sfx[3]); if (W.twin) G.audio.sfx(a.sfx[0], 0.6, a.sfx[2] * W.pitch * 1.09, this.mirror === !!a.sfx[3], 0.07); this.sfxDone = 1; }
        if (a.sfx2 && this.sfxDone < 2 && t >= a.sfx2[1]) { G.audio.sfx(a.sfx2[0], 1, a.sfx2[2] * W.pitch, this.mirror !== !!a.sfx2[3]); this.sfxDone = 2; }
        // lunge
        const L = this.lunge;
        if (L && t > L.t0 && L.done < L.d) {
          const k = Math.min(1, (t - L.t0) / (L.t1 - L.t0));
          const want = L.d * k * k * (6 + k * (-8 + 3 * k));
          const step = want - L.done; L.done = want;
          const dx = Math.sin(this.yaw) * step, dz = Math.cos(this.yaw) * step;
          this.pos.x += dx; this.pos.z += dz;
          if (L.pursuit && step > .01) {
            h.shiftSoft(dx*.88, 0, dz*.88);
            G.vfx.cuts.glide(L.from, this.pos, true);
          }
        }
        while (this.hitIdx < a.hits.length && t >= a.hits[this.hitIdx].t) {
          const hh = a.hits[this.hitIdx++];
          if (this.doHit(hh)) {
            this.connected ||= this.landed;
            // Show the exact crossing pose even on a long frame. Pay back
            // any overshoot during the follow-through, never during freeze.
            this.poseLag = Math.max(0, t - hh.t);
          }
          // The blade ribbon already sweeps through the previous poses.
          // A second arc here would point backwards into the wind-up.
          this.trail.mark(dt);
          if (a.slam && hh.launch) {
            _a.set(this.pos.x + Math.sin(this.yaw) * 1.2, this.pos.y + 0.05, this.pos.z + Math.cos(this.yaw) * 1.2);
            // (a boon) the slam lets a crescent go — three with the boon doubled
            if (G.pow.fin > 0) { _b.set(this.pos.x + Math.sin(this.yaw), this.pos.y + 1.0, this.pos.z + Math.cos(this.yaw)); for (const da of G.pow.fin > 1 ? [-0.5, 0, 0.5] : [0]) G.spawnCrescent(_b, this.yaw + da, 90 * W.dmg * (W.twin ? 2 : 1) * G.pow.heavy); G.audio.sfx('crescent', 0.7, 1.15, this.mirror); }
            G.vfx.cuts.strike(_a,this.yaw,0,4.6*W.reach,BLADE_COL,false,'slam',this.pos.y);
            G.vfx.burst(_a, 19, { speed: 9, color: [1.8, 1.1, 3.0], up: 1.4 }); G.vfx.flare(_a, 2.2, [2.2, 1.6, 3.0], .135);
            G.audio.sfx('stomp', 0.8); if (this.connected) { G.post.u.uImpact.value = G.vfx.cuts.reduced ? 0 : .17; G.impactT = .027; }
          }
        }
        // A short afterimage marks the forward break of a long lunge.
        if (L && L.d > 2.4 && !L.echo && L.done > .4 && L.done < L.d) {
          L.echo = true;
          h.spawnGhost(.154, [.35,.63,1.12], .36);
        }
        // charged follow-up when the button is held
        if (ctl && B.attack.down && B.attack.t > 0.34 && t > a.hits[0].t + 0.04 && this.combo === 0) { this.setState('charge'); this.charge = 0; this.anim.play('charge', { blend: 0.12 }); G.audio.sfx('gather'); break; }
        if (t >= a.cancel && this.buffer > 0 && ctl) { if (this.combo < ATK.length - 1) this.startAttack(this.combo + 1); else if (t >= (this.connected ? a.cancel : a.dur - .12)) this.startAttack(0); }
        else if (t >= a.cancel + .04 && mvl > .5 && ctl && !(this.combo === 0 && B.attack.down)) { this.setState('run'); this.comboReset = 0.55; }
        else if (t >= a.dur) { this.setState('idle'); this.comboReset = 0.5; this.anim.play('ready', { blend: 0.18 }); }
        break;
      }
      case 'charge': {
        this.charge += dt;
        const tg = this.duelTarget(16) || this.pickTarget(mvl > 0.3 ? this.inputYaw() : this.yaw, 16, 1.4);
        if (mvl > 0.3) wantYaw = this.inputYaw();
        if (tg) wantYaw = this.dirTo(tg.pos);
        _a.set(this.pos.x, this.pos.y + 0.6, this.pos.z);
        if (Math.random() < dt * 60) G.vfx.motes(_a, 1.5, 1);
        if (this.charge >= 0.7 && this.charge - dt < 0.7) { h.bladeWorld(_a, _b); G.vfx.flare(_b.lerp(_a, 0.5), 2.0, [2.2, 1.8, 3.0], 0.2); G.audio.sfx('charged'); }
        if (!B.attack.down || !ctl) this.releaseHeavy();
        break;
      }
      case 'heavy': {
        const W = this.W, t = this.t * W.spd;
        if (this.hitIdx === 0 && t >= 0.1) {
          this.hitIdx = 1;
          const full = this.heavyFull, P = G.pow;
          if (full && W.ring) {
            // the glaive's great ring: everything round her, once (twice with 乱れ月)
            this.ringCut(150);
            if (P.tri) this.ringT = 0.28;
          } else {
            this.doHit({ r: 3.4, arc: 170, dmg: full ? 120 : 80, poise: full ? 35 : 20, stop: 0.09, shake: 0.5, heavy: true, charged: true });
            this.slashFx(2.5 * W.reach, BLADE_COL, 0.26);
            if (full) {
              // crescent wave projectile (three of them with 乱れ月)
              _a.set(this.pos.x + Math.sin(this.yaw) * 1.0, this.pos.y + 1.0, this.pos.z + Math.cos(this.yaw) * 1.0);
              const cd = 150 * W.dmg * (W.twin ? 2 : 1) * P.heavy, big = W.armor ? 1.35 : 1;
              for (const da of P.tri ? [-0.42, 0, 0.42] : [0]) G.spawnCrescent(_a, this.yaw + da, cd, { radius: 1.9 * big, life: 0.8 * big });
              G.audio.sfx('crescent', 1, W.pitch, this.mirror);
            }
          }
        }
        if (this.ringT > 0) { this.ringT -= dt; if (this.ringT <= 0) this.ringCut(110); }
        if (t >= 0.36 && this.buffer > 0 && ctl && !(this.ringT > 0)) this.startAttack(1);
        else if (t >= 0.62 && !(this.ringT > 0)) { this.setState('idle'); this.comboReset = 0.4; }
        break;
      }
      case 'dodge': {
        this.dodgeT += dt;
        const k = Math.min(1, this.dodgeT / .32), last = Math.max(0, (this.dodgeT - dt) / .32);
        const stride = (dodgeTravel(k) - dodgeTravel(last)) * G.pow.dash;
        this.pos.x += Math.sin(this.dodgeYaw) * stride; this.pos.z += Math.cos(this.dodgeYaw) * stride;
        this.ghostT -= dt;
        if (this.ghostT <= 0 && this.dodgeT < 0.22) { h.spawnGhost(.235, [.55, .4, 1.1], .45); this.ghostT = 0.07; }
        if (this.dodgeT >= .32 || (this.dodgeT >= (this.perfectUsed ? .185 : .215) && this.buffer > 0 && ctl)) {
          this.setState(mvl > .2 ? 'run' : 'idle');
          this.dodgeCD = this.perfectUsed ? 0 : Math.max(0, .44 - this.dodgeT);
          this.chaseT = this.perfectUsed ? .65 : .28;
          if (this.buffer > 0 && ctl) this.startAttack(this.combo >= 0 ? this.combo + 1 : 0);
        }
        break;
      }
      case 'guard': {
        this.guardT += dt;
        const tg = opponent || this.pickTarget(this.yaw, 14, 2.2);
        if (tg) wantYaw = this.dirTo(tg.pos);
        if (mvl > 0.2) { moveSp = 1.8; this.moveYawOverride = this.inputYaw(); }
        // a tap holds for GUARD_MIN (an attack pressed meanwhile waits in the buffer); pressing again re-arms the parry
        if (ctl && B.guard.pressed && this.guardT > 0.12) { this.guardT = 0; this.guardHeld = 0; }      // (re-arms the window against ordinary blows; a keen blade is not fooled: keenPress)
        this.guardHeld = (this.guardHeld || 0) + dt;
        if (ctl && B.attack.pressed) this.buffer = 0.45;
        // (a guard raised in answer to her glint stays up until that blow has landed: with the world slowed — 月影 — a tap would
        // otherwise be over long before her blade arrives)
        // Enemy.tickCue runs later this frame. If the world clock crossed
        // the impact this tick, keep the answered guard through that hit.
        const awaited = this.cueAns === 'armed' && this.cueK + wdt > KEEN_LATE;
        if (!ctl || (!B.guard.down && this.guardHeld >= GUARD_MIN && !awaited)) { this.setState('idle'); this.anim.play('ready', { blend: 0.14 }); }
        break;
      }
      case 'parry': {
        if (this.t >= .064 && this.buffer > 0 && ctl) this.startAttack(2);
        else if (this.t >= Math.max(0.42, this.parryHold || 0)) { if (B.guard.down && ctl) { this.setState('guard'); this.guardT = 1; this.anim.play('guard', { blend: 0.1 }); } else this.setState('idle'); }
        break;
      }
      case 'hit': {
        if (this.t >= 0.4) this.setState('idle');
        break;
      }
      case 'skill': this.updateSkill(dt); break;
      case 'ult': break; // driven by a coroutine
      case 'dead': break;
      default: break;
    }
    // ---- movement integration
    if (moveSp > 0) {
      const my = this.moveYawOverride !== undefined ? this.moveYawOverride : wantYaw;
      _a.set(Math.sin(my) * moveSp, 0, Math.cos(my) * moveSp);
      const rate = fighting && this.state === 'run' ? (this.vel.dot(_a) < 0 ? 44 : 31) : 13;
      this.vel.lerp(_a, -Math.expm1(-dt * rate));
    } else this.vel.multiplyScalar(Math.exp(-dt * (this.state === 'hit' ? 5 : fighting ? 32 : 12)));
    this.moveYawOverride = undefined;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    // An action started inside the idle branch may already have committed its
    // own aim. A movement heading from earlier in that frame must not replace it.
    if (wantYaw !== null && (this.state === 'idle' || this.state === 'run' || this.state === 'guard' || this.state === 'charge')) this.yawT = wantYaw;
    if (this.yawT !== undefined) { const d = angDiff(this.yaw, this.yawT); this.yaw += d * (1 - Math.exp(-dt * 16)); }
    // collisions
    if(!G.flow.lunar && !G.cutinOn)G.collidePlayer(this);
    if (fighting && this.state === 'run' && this.speed > 6.6 && dt > 0)
      G.vfx.cuts.surge(this.pos, Math.atan2(this.vel.x, this.vel.z), Math.min(1, (this.speed-6.6)/3), dt);
    if (this.state === 'dodge') G.vfx.cuts.glide(this.dodgeFrom, this.pos, this.perfectUsed, Math.min(1,this.dodgeT/.32));
    // ---- apply to scene
    const g = h.group;
    let visualYaw = this.yaw;
    if(this.pivot && this.state === (this.pivot.parry ? 'parry' : 'attack') && this.t < this.pivot.span){
      const k = this.t / this.pivot.span;
      visualYaw += this.pivot.offset * (1-k)*(1-k)*(1+2*k);
    } else this.pivot = null;
    g.position.copy(this.pos); this.turn(visualYaw);
    const A = this.anim;
    A.add.fill(0);
    const twist = this.state==='run' && this.yawT!==undefined ? angDiff(this.yaw,this.yawT) : 0;
    this.turnLean = (this.turnLean||0) + (Math.max(-9,Math.min(9,-twist*20))-(this.turnLean||0)) * -Math.expm1(-dt*17);
    A.add[5] = this.turnLean;
    A.add[11] = -.32*this.turnLean;
    A.parryTurn = this.pivot?.parry ? this.pivot : null;
    // head look-at
    const look = this.validTarget(this.target) ? this.target : this.pickTarget(this.yaw, 10, 1.6);
    if (G.state === 'title' || G.state === 'viewer') {
      // she keeps her eyes on whoever is looking at her
      const cp = G.camera.position;
      const d = angDiff(this.yaw, Math.atan2(cp.x - this.pos.x, cp.z - this.pos.z));
      const pt = Math.atan2(cp.y - (this.pos.y + 1.62), Math.hypot(cp.x - this.pos.x, cp.z - this.pos.z)) * 57.3;
      const ok = Math.abs(d) < 1.75, k = Math.min(1, raw * 3.5);
      A.lookYaw += ((ok ? Math.max(-46, Math.min(46, d * 57.3 * 0.85)) : 0) - A.lookYaw) * k;
      A.lookPitch += ((ok ? Math.max(-16, Math.min(14, -pt * 0.8)) : 0) - A.lookPitch) * k;
      A.lookW += (1 - A.lookW) * k;
    } else if (fighting) {
      // Combat gaze is resolved from the posed head below. Adding a root-relative
      // angle here double-counted the authored hips/chest/neck rotation.
      A.lookW = 0; A.lookYaw = 0; A.lookPitch = 0;
    } else { A.lookW += (0 - A.lookW) * Math.min(1, dt * 6); A.lookPitch += (0 - A.lookPitch) * Math.min(1, dt * 8); }
    // eyes: on whoever is looking at her (and the cursor) on the title and viewer, on her opponent in a fight
    if (G.state !== 'viewer') h.blush = 0;
    if (G.state === 'title' || G.state === 'viewer') {
      const cam = G.camera, e = cam.matrixWorld.elements, ptr = G.ptr;
      _gz.copy(cam.position);
      if (ptr && G.rawTime - ptr.t < 5) {
        const r = 0.5 * Math.hypot(cam.position.x - this.pos.x, cam.position.z - this.pos.z);
        _gz.x += (e[0] * ptr.x + e[4] * ptr.y * 0.6) * r; _gz.y += (e[1] * ptr.x + e[5] * ptr.y * 0.6) * r; _gz.z += (e[2] * ptr.x + e[6] * ptr.y * 0.6) * r;
      }
      h.gazeTarget = _gz;
      // looked at from very close, she colours a little and cannot quite hold the gaze
      const near = G.state === 'viewer' && G.flow.viewer.dist < 1.2;
      // patted on the head (viewer): a happy face for a moment, then back to the one chosen
      if (this.patT > 0) { this.patT -= raw; if (this.patT <= 0 && G.state === 'viewer') h.setExpression(this.viewFace !== undefined ? this.viewFace : FACE.soft); }
      h.blush = near || this.patT > 0 ? 1 : 0;
      if (near) {
        this.shyT = (this.shyT === undefined ? 2.5 : this.shyT) - raw;
        if (this.shyT <= 0) { this.shyT = 3 + Math.random() * 4; h.gazeAway = 0.55 + Math.random() * 0.5; h.gazeAwayX = (Math.random() < 0.5 ? -1 : 1) * 0.0046; }
      }
      // and a face that does not sit still: now and then a smile comes and goes
      if (G.state === 'title') {
        this.idleFaceT = (this.idleFaceT === undefined ? 5 : this.idleFaceT) - raw;
        if (this.idleFaceT <= 0) {
          if (h.expr === FACE.soft) { const r = Math.random(); h.setExpression(r < 0.45 ? FACE.smile : r < 0.62 ? FACE.smileClosed : r < 0.74 ? FACE.wink : r < 0.87 ? FACE.cat : FACE.neutral); this.idleFaceT = 1.1 + Math.random() * 1.4; }
          else { h.setExpression(FACE.soft); this.idleFaceT = 4 + Math.random() * 6; }
        }
      }
    } else if (look && !G.cinematic) h.gazeTarget = _gz.set(look.pos.x, look.pos.y + (look.hitHeight || 1.2) + 0.35, look.pos.z);
    else if (G.cutinOn) { /* the cut-in holds her eyes on its own lens (flow.js ultSeq): they are not given to her opponent here */ }
    else if (G.lensGaze) h.gazeTarget = G.lensGaze;      // (the last picture of her ultimate: her eyes are on the camera — flow.js ultSeq)
    else if (G.cinematic) {
      const m = G.enemies.find((en) => en.kind === 'rival' && en.alive);
      if (m) h.gazeTarget = _gz.set(m.pos.x, m.pos.y + 1.6, m.pos.z);
      else if (G.companion && G.companion.talk > 0 && G.companion.group) h.gazeTarget = _gz.copy(G.companion.group.position);
      else h.gazeTarget = null;
    } else h.gazeTarget = null;
    A.footing = G.state === 'play' && !G.cinematic && ctl;
    A.directionalRun = !!(opponent && this.state === 'run' && this.speed > .1);
    A.moveAngle = A.directionalRun ? angDiff(this.yaw, Math.atan2(this.vel.x, this.vel.z)) : 0;
    G.lobby?.pose(raw);
    if(G.state==='title'&&!G.flow.lobbyOn&&G.opening)G.opening.pose(G.opening.s.paint,this);
    if (this.state === 'attack' && A.name === this.atk.clip) {
      A.time = (this.t - dt) * this.strokeRate - this.poseLag;
      this.poseLag *= Math.exp(-dt * 26);
    }
    A.update(dt);
    if (fighting && look && h.gazeTarget && this.state !== 'hit' && this.state !== 'ult') {
      aimCombatGaze(h, h.gazeTarget, { weight: this.state === 'dodge' ? .45 : 1, maxYaw: 1.2, maxPitch: .70 });
    }
    h.update(dt, this.pos.y);
    if (this.state !== 'skill') this.dashRun = null;
    const run = this.dashRun;
    this.rush.advance(dt, run?.last ?? 1);
    if (run?.ghost) {
      h.spawnGhost(.224 + .061 * run.last, [.62,.59,1.27], .52);
      run.ghost = false;
    }
    h.updateGhosts(dt);
    // flash decay
    const fl = h.sets[0].uniforms.uFlash.value; if (fl.w > 0) h.setFlash(fl.x, fl.y, fl.z, Math.max(0, fl.w - raw * 5));
    this.exprLock = Math.max(0, (this.exprLock || 0) - dt);
    // During Moon Shadow her blade still crosses the target at full speed.
    // Sample and expire its ribbon on the same clock, even during a hit stop.
    this.trail.bladeClock = this.trail2.bladeClock = (this.trail.bladeClock || 0) + dt;
    // blade tracking
    h.bladeWorld(this.bladeBase, this.bladeTip);
    this.trail.stroke(this.state, this.atk?.hits?.[this.hitIdx], A.time, this.strokeRate);
    G.flow.lunar?.contact(this);
    this.bladeSpeed = this.bladeTip.distanceTo(this.prevTip) / Math.max(dt, 1e-3);
    this.prevTip.copy(this.bladeTip);
    const finishing = G.flow.ultActive && (A.name === 'ultFlight' || (A.name === 'ultB' && A.time < LUNAR_FINISH.brake));
    const drawing = G.cutinOn && A.name==='cutinOrbit' && A.time>.13 && A.time<.327;
    const swinging = drawing || !!G.flow.lunar || finishing || this.state === 'attack' || this.state === 'heavy' || this.state === 'skill' || this.state === 'parry';
    const trailAlpha = swinging && h.bladeOn > .5 ? (drawing ? .69 : 1) : 0;
    this.trail.u.uAlpha.value += (trailAlpha - this.trail.u.uAlpha.value) * Math.min(1, dt * 14);
    if (h.bladeOn > 0.5 && dt > 0) this.trail.push(this.bladeBase, this.bladeTip, this.trail.bladeClock);
    if (h.sword2) {
      h.bladeWorld2(this.blade2Base, this.blade2Tip);
      this.trail2.cinemaClock = this.trail.cinemaClock;
      this.trail2.stroke(this.state, null, A.time, this.strokeRate, this.twinQ[0]?.t);
      this.trail2.u.uAlpha.value += (trailAlpha - this.trail2.u.uAlpha.value) * Math.min(1, dt * 14);
      if (h.bladeOn > 0.5 && dt > 0) this.trail2.push(this.blade2Base, this.blade2Tip, this.trail2.bladeClock);
    } else this.trail2.u.uAlpha.value = 0;
    // the lit seams of her suit burn brighter the higher her chain stands, and flare for a moment on a parry or a hair's-breadth dodge
    { const tgt = 1 + 0.32 * ['', '閃', '煌', '極', '月華'].indexOf(G.state === 'play' ? G.hud.rank || '' : '') + 2.2 * Math.max(0, 1 - Math.min(this.sinceParry, this.sinceFlare || 9) / 0.5); GU.uSuitGlow.value += (tgt - GU.uSuitGlow.value) * Math.min(1, rdt * 10); this.sinceFlare = (this.sinceFlare || 0) + rdt; }
    GU.uBladePos.value.copy(this.bladeBase).lerp(this.bladeTip, 0.5);
    GU.uBladeInt.value = h.bladeOn * (0.9 + 0.2 * Math.sin(G.time * 31));
    G.audio.setHum(h.bladeOn * (G.cinematic ? 0.5 : 1), Math.min(30, this.bladeSpeed));
    // Sample the posed sole after IK, even on the first braking frame.
    G.vfx.cuts?.footfall?.(this,dt,'player');
    if (this.state === 'run' && A.name === 'run') {
      const ph = Math.floor(A.time * 2 / A.cur.dur);
      if (ph !== this.stepPhase) {
        this.stepPhase = ph;
        if (A.pace > .5) G.audio.sfx('step', 0.7 + Math.random() * 0.4);
      }
    }
    // HUD cooldowns
    G.hud.setCooldown('b-skill', this.skillCD / this.skillMax);
  }
  // the glaive's charged cut: one turn of the whole blade, a ring that takes everything in reach
  ringCut(dmg) {
    const G = this.G, W = this.W, R = 3.9;
    this.doHit({ r: R, arc: 360, dmg, poise: 34, stop: 0.1, shake: 0.6, heavy: true, charged: true });
    _a.set(this.pos.x, this.pos.y + 1.0, this.pos.z);
    G.vfx.arc(_a, _b.set(0, 1, 0), _c.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), R * W.reach * 0.92, BLADE_COL, 0.32, 1.6);
    G.vfx.arc(_a, _b.set(0, 1, 0), _c.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), R * W.reach * 0.92, BLADE_COL, 0.32, 1.6);
    G.vfx.ring(_b.set(this.pos.x, this.pos.y + 0.08, this.pos.z), 0.6, R * W.reach + 0.6, [1.6, 0.9, 3.0], 0.4);
    G.audio.sfx('ringCut', 1, 1, this.mirror); G.cam.kick(5); G.post.u.uCA.value = Math.max(G.post.u.uCA.value, 0.03);
  }
  startDodge(yaw) {
    const G = this.G;
    // A dodge after a connected strike preserves the next combo step.
    let last = -1;
    if (this.state === 'attack') last = this.connected ? this.combo : this.hitIdx === 0 ? this.previousCut : -1;
    else if ((this.state === 'run' || this.state === 'idle') && this.comboReset > 0 && this.connected) last = this.combo;
    this.vel.set(0, 0, 0);
    this.setState('dodge'); this.dodgeT = 0; this.perfectUsed = false; this.invuln = Math.max(0.3, 0.26 * this.winMul + 0.02); this.ghostT = 0; this.charge = 0;
    const dir=yaw===null?this.yaw+Math.PI:yaw;
    G.vfx.echoes.spawn(_a.copy(this.pos).setY(this.pos.y+.198),_b.set(0,1,0),_c.set(-Math.sin(dir),0,-Math.cos(dir)),.91,.24,[.42,.57,1.22]);
    this.dodgeFrom.copy(this.pos); this.dodgeFromT = 0.26 * this.winMul;
    if (yaw === null) { this.dodgeYaw = this.yaw + Math.PI; this.anim.play('backstep', { blend: 0.04, force: true }); }
    else { this.dodgeYaw = yaw; this.face(yaw, true); this.anim.play('dash', { blend: 0.04, force: true }); }
    G.audio.sfx('dodge'); G.cam.kick(6.2);
    G.cam.impulse(.69,Math.sin(dir-G.cam.forwardYaw));
    this.combo = last >= 0 && last < ATK.length - 1 ? last : -1;
    this.comboReset = this.combo >= 0 ? .23 : 0;
    this.connected = false;
  }
  releaseHeavy() {
    this.heavyFull = this.charge >= 0.7;
    this.setState('heavy'); this.hitIdx = 0;
    this.anim.play('heavy', { blend: 0.04, force: true, speed: this.W.spd });
    this.h.setExpression(FACE.shout); this.ringT = 0;
    this.G.audio.sfx('cutH', 1, (this.heavyFull ? 0.92 : 1.08) * this.W.pitch, this.mirror);
    this.pos.x += Math.sin(this.yaw) * 0.3; this.pos.z += Math.cos(this.yaw) * 0.3;
  }
  startSkill(direction) {
    const G = this.G;
    this.chaseT = 0;
    this.setState('skill'); this.skillPhase = 0; this.skillCD = this.skillMax * G.pow.cd; this.charge = 0; this.combo = -1; this.resetSaid = 0;
    let yaw = direction ?? this.yaw;
    const tg = this.duelTarget(11) || this.pickTarget(yaw, 11, 1.2);
    if (tg) yaw = this.dirTo(tg.pos);
    this.face(yaw, true);
    this.anim.play('skillStart', { blend: .03, force: true, speed: .13/SKILL_DRAW });
    this.h.setExpression(FACE.battle);
    G.audio.sfx('dashCut', 1, 1, this.mirror);
  }
  updateSkill(dt) {
    const G = this.G, h = this.h;
    if (this.skillPhase === 0 && this.t >= SKILL_DRAW-1e-7) {
      this.skillPhase = 1; this.invuln = 0.4;
      // dash through: up to 8.5 m, clamped to the arena
      const start = this.pos.clone();
      let dist = 8.5;
      const R = G.stage.arena - 0.6;
      for (let s = dist; s > 0; s -= 0.25) { const x = this.pos.x + Math.sin(this.yaw) * s, z = this.pos.z + Math.cos(this.yaw) * s; if (Math.hypot(x - G.stage.cx, z - G.stage.cz) <= R) { dist = s; break; } if (s <= 0.25) dist = 0; }
      const sx = Math.sin(this.yaw), sz = Math.cos(this.yaw);
      const ex = start.x + sx * dist, ez = start.z + sz * dist;
      // victims along the segment
      this.pendingHits.length = 0;
      for (const e of G.enemies) {
        if (!e.alive || !e.hittable) continue;
        const px = e.pos.x - start.x, pz = e.pos.z - start.z;
        const along = Math.max(0, Math.min(dist, px * sx + pz * sz));
        const perp = Math.hypot(px - sx * along, pz - sz * along);
        if (perp < 1.7 + e.radius) this.pendingHits.push(e);
      }
      _b.set(start.x, this.pos.y + 1.0, start.z); _c.set(ex, this.pos.y + 1.0, ez);
      this.rush.start(_b, _c, BLADE_COL);
      this.dashRun = {from:start, to:V(ex,start.y,ez), last:0, next:0, ghost:false};
      this.vel.set(0,0,0);
      this.anim.play('skillEnd', { blend: .027, force: true, speed: 1.15 });
      G.cam.kick(8.6); G.cam.shake(.108);
      G.cam.impulse(1.12,Math.sin(this.yaw-G.cam.forwardYaw));
      G.post.u.uRadial.value = .43;
      this.skillHitN = 0; this.skillHitT = SKILL_CROSS;
      this.trail.clear();
    }
    if (this.skillPhase === 1) {
      // The next three strikes sample the original swept segment. Motion,
      // cloth transport, and the glowing front share the same travel clock.
      const q = this.dashRun;
      if(q){
        const k = Math.min(1, (dt + SKILL_CROSS - this.skillHitT) / SKILL_CROSS);
        const e = k * k * (3 - 2 * k);
        this.pos.lerpVectors(q.from,q.to,e);
        h.shiftSoft((q.to.x-q.from.x)*(e-q.last)*.984,0,(q.to.z-q.from.z)*(e-q.last)*.984);
        q.last=e;
        if(e>=q.next && e<.975 && q.from.distanceToSquared(q.to)>1.2){
          q.ghost=true;
          q.next=e+.238;
        }
        if(k>=.99999)this.dashRun=null;
      }
      // delayed triple cut on everything we passed
      this.skillHitT -= dt;
      if (this.skillHitT <= 1e-6 && this.skillHitN < 3) {
        this.skillHitN++; this.skillHitT += SKILL_ECHO;
        let n = 0;
        for (const e of this.pendingHits) {
          if (!e.alive) continue;
          const res = e.takeHit({ dmg: (this.skillHitN === 3 ? 70 : 38) * this.W.sk * G.pow.skill, from: this.pos, poise: 12 * G.pow.poise, heavy: this.skillHitN === 3, yaw: this.yaw + Math.PI });
          if (res === 'none') continue; n++;
          if (res === 'kill' && G.pow.reset) { this.skillCD = 0; if (!this.resetSaid) { this.resetSaid = 1; G.hud.toast('朧返し'); } }
          _a.set(e.pos.x, e.pos.y + (e.hitHeight || 1.1), e.pos.z);
          const ang = this.skillHitN === 1 ? .64 : this.skillHitN === 2 ? 2.48 : .04;
          if (n<=4 && res!=='blocked') G.vfx.cuts.strike(_a,this.yaw,ang,this.skillHitN===3 ? 1.29 : .66,BLADE_COL);
          G.vfx.arc(_a, _b.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), _c.set(Math.cos(ang) * Math.cos(this.yaw), Math.sin(ang), -Math.cos(ang) * Math.sin(this.yaw)), this.skillHitN === 3 ? 2.13 : 1.53, BLADE_COL, .183, 1.25);
          G.vfx.sparks(_a, _c.set(0, 1, 0), 10, { speed: 8, color: [1.9, 1.1, 3.0] });
          if (res !== 'blocked') { this.chaseT = .58; G.hud.hit(1); this.gainUlt(2.2); }
        }
        if (n) G.input.feedback?.(this.skillHitN===3 ? 65 : 22, this.skillHitN===3 ? .64 : .08, .54);
        if (n) G.cam.impulse(this.skillHitN === 3 ? 1 : .46,this.skillHitN === 2 ? -1 : 1);
        if (n) { G.audio.sfx(this.skillHitN === 3 ? 'hitBig' : 'hit', 1, 0.96 + this.skillHitN * 0.05); G.hitStop(this.skillHitN === 3 ? .074 : .016); G.cam.shake(this.skillHitN === 3 ? .32 : .094); if(this.skillHitN === 3)G.cam.kick(3.65); }
      }
      if (this.skillReady() && this.buffer > 0 && this.control) { this.startAttack(0); return; }
      if (this.t >= .545 || (this.skillReady() && Math.hypot(G.input.move.x, G.input.move.y) > .3)) this.setState('idle');
    }
  }
  startUlt() { this.ult = 0; this.G.hud.setUlt(0); this.setState('ult'); this.charge = 0; this.combo = -1; this.G.flow.runUlt(); }
}
