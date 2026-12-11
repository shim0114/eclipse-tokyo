// ACT 5 boss — 近衛剣聖 ミカゲ (Imperial Blade Saint Mikage), the masked elder sister: the heroine's own school, done better.
// (boss contract: see boss_hibana.js)
//
// The duel has three phases (thirds of her health):
//   1  仮面 (masked)   sword strings with a held beat and a red blow inside them, the iai dash, crescent volleys, a guard that
//                      answers mashing with a counter-cut.
//   2  蝕 (the mask breaks in the blade lock at 66%)   faster; 影渡り (she steps through the shadow to your flank before a
//                      cut), two dashes in a row, wing-blades thrown from her halo, the signature 月輪・十六夜.
//   3  皆既蝕 (33%)    her halo turns over into a wheel of black blades; longer strings with two reds, three dashes, blades
//                      while she fights, and 終伝・蝕ノ太刀: seven cuts out of the shadow, counted as you parry them (five
//                      parried break her; fewer and a red finisher follows).
// Rules of her strings: every white cut glints PARRY_LEAD before it lands. Her blade is KEEN (player.js KEEN_LOCK): the parry's
// afterglow does not turn it (only the twin edge of her spinning cut, 0.12 s later; on the easy setting the afterglow still
// covers a flurry), and a guard that was already up, or a button that is being hammered, only catches it (chip, no poise lost —
// and she says so). Every cut wants its own press, made on seeing its glint: cuts 0.3 s apart are a flurry (tap-tap), a long
// gap is a held, delayed cut — pressing before it flashes spoils the answer. Her crescents and wing-blades are thrown things,
// not her blade: the ordinary rules apply to them.
// A parry in the middle of a string costs her poise but does not stop her; parrying the LAST cut makes her reel (0.9 s),
// and her poise broken gives 3.4 s. Reds show a ground disc from the previous cut on (0.6 s or more).
import { Enemy, PARRY_LEAD } from './enemies.js';
import { Heroine } from '../char/heroine.js';
import { Heroine as OriginalMikage } from '../char/mikage_original/heroine.js';
import { heroineClips as originalMikageClips } from '../char/mikage_original/clips_heroine.js';
import { PAL_MIKAGE as ORIGINAL_MIKAGE_PALETTE } from '../char/mikage_original/palettes.js';
import { DuelHazards } from './duel_hazards.js';
import { ScarletDuel, WaterDuel } from './duel_blade.js';
import { PowerDuel, TranscendentDuel } from './duel_power.js';
import { DragonDuel } from './duel_dragon.js';
import { duelPhaseScene, hasPhaseScene } from './duel_phase_scene.js';
import { BlackDragon } from '../char/black_dragon.js';
import { DuelForms } from './duel_forms.js';
import { PAL_MIKAGE, lookPalette } from '../char/palettes.js';
import { Animator } from '../char/anim.js';
import { heroineClips } from '../char/clips_heroine.js';
import { duelClips } from '../char/clips_duel.js';
import { aimCombatGaze } from '../char/combat_gaze.js';
import { DuelPresence } from './duel_presence.js';
import { FACE } from '../char/face_tex.js';
import { BladeTrail } from '../fx/vfx.js';
import { MikageRegalia } from '../char/boss_models.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _d = V();
const UP = V(0, 1, 0);
const angDiff = (a, b) => ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const COL = [1.0, 0.35, 0.25], PALE = [1.7, 1.6, 2.4];
const RED_R = 2.5, RED_FWD = 1.7, BROKEN_T = 3.4;
const KANJI = ['壱', '弐', '参', '肆', '伍', '陸', '漆'];

// swings: clip, when its blow lands after the clip starts, reach, arc, damage, how far she steps in
const SW = {
  a1: { clip: 'a1', hitT: 0.135, range: 3.2, arc: 1.25, dmg: 64, lunge: 1.6 },
  a2: { clip: 'a2', hitT: 0.12, range: 3.2, arc: 1.4, dmg: 68, lunge: 1.4 },
  a3: { clip: 'a3', hitT: 0.16, range: 3.3, arc: 1.2, dmg: 94, lunge: 2.0 },
  a4: { clip: 'a4', hitT: 0.19, hitT2: 0.31, range: 3.4, arc: 3.2, dmg: 60, lunge: 1.2 },
  red: { clip: 'a5', hitT: 0.4, dmg: 140, lunge: 2.6, red: true },
};
// her strokes are her sister's — the same school, the same steel, a shade lower. [sound, when it is fastest]: each is started so that it is
// fastest just before the blow lands
const STROKE = { a1: ['cut1', 0.056], a2: ['cut2', 0.052], a3: ['cut3', 0.062], a4: ['cut4', 0.044], a5: ['cut5', 0.165] }, STROKE_P = 0.86;
// strings: [swing, seconds after the previous blow (the first: wind-up), 'tp' = out of the shadow]
const STRINGS = {
  mikazuki: [['a1', 0.5], ['a2', 0.3], ['a3', 0.62]],
  oboro: [['a1', 0.5], ['a3', 0.9], ['a2', 0.3]],
  mushibami: [['a1', 0.5], ['a2', 0.3], ['red', 0.8], ['a3', 0.6]],
  izayoi: [['a1', 0.45], ['a2', 0.28], ['a4', 0.6], ['a3', 0.7], ['a1', 0.78, 'tp']],
  kage: [['a2', 0.5, 'tp'], ['a1', 0.8, 'tp'], ['a3', 0.62, 'tp']],
  shoku: [['a1', 0.42], ['a2', 0.28], ['red', 0.78], ['a4', 0.62], ['a3', 0.95, 'tp'], ['red', 0.8], ['a2', 0.6, 'tp']],
  kaeshi: [['a2', 0.42]],
  kaeshi2: [['a2', 0.5, 'tp'], ['a3', 0.62]],
  shichi: [['a1', 0.95, 'tp'], ['a2', 0.72, 'tp'], ['a1', 0.5, 'tp'], ['a2', 0.5, 'tp'], ['a3', 1.0, 'tp'], ['a2', 0.3], ['a3', 0.78, 'tp']],
};
const LINES = ['遅いわ、カグヤ。', 'その癖、まだ直っていないのね。', '——もっと。', '迷いは、刃に出るものよ。'];

export class RivalBoss extends Enemy {
  constructor(G, x, z, profile = null) {
    super(G, 'rival', x, z);
    this.originalMikage = !profile || !!profile.legacy;
    if (this.originalMikage) profile = null;
    this.duel = profile;
    this.isBoss = true; this.name = '近衛剣聖 ミカゲ'; this.en = 'IMPERIAL BLADE SAINT — MIKAGE'; this.cueTag = 'keen';
    this.hp = this.maxHp = 11000 * G.diff.hp; this.poise = this.maxPoise = 220; this.radius = 0.5; this.hitHeight = 1.15; this.poiseMul = 0.4;
    if (profile) { this.name = `${profile.title} ${profile.name}`; this.en = `${profile.en} / ${profile.school}`; this.hp = this.maxHp = profile.hp * G.diff.hp; this.poise = this.maxPoise = profile.poise; }
    const pal = profile ? lookPalette(profile.look, PAL_MIKAGE) : ORIGINAL_MIKAGE_PALETTE;
    this.glow = profile ? pal.trail : COL;
    const Character = this.originalMikage ? OriginalMikage : Heroine;
    this.h = new Character(G.scene, pal, { mask: !profile, faceRes: 512, look: profile ? profile.look : { outfit: 'dress' }, costume: profile?.costume, portrait: profile?.portrait, weapon: 'katana', lite: true });   // the lord of the castle town wears the full skirt
    if (profile?.scale) { this.h.group.scale.setScalar(profile.scale); this.h.rig.worldScale = profile.scale; }      // (how tall she stands: duel_roster.js)
    this.h.jiggleGain = G.jiggle !== undefined ? G.jiggle : 1;
    this.h.initGhosts(3);
    this.reg = profile ? null : new MikageRegalia(this.h, G.scene);   // halo, blade wings, shoulder guards, crest, odachi
    this.anim = new Animator(this.h, this.originalMikage ? originalMikageClips() : Object.assign(heroineClips(),duelClips()));
    this.anim.sway = 0.6;
    this.anim.play('stand', { blend: 0 });
    this.h.setExpression(FACE.battle);
    this.trail = new BladeTrail(pal.trail); G.vfx.addTrail(this.trail);
    this.state = 'wait'; this.hittable = false; this.targetable = false;
    this.phase = 0; this.blockCD = 0; this.blockN = 0; this.speed = profile ? profile.speed : 4.7; this.strafe = Math.random() < 0.5 ? 1 : -1; this.strafeT = 2;
    this.bb = V(); this.bt = V(); this.blades = []; this.teles = []; this.summonCD = 0; this.sigCD = 0; this.bladeCD = 5;
    this.str = null; this.sig = false; this.sigN = 0; this.hitN = 0; this.hitDur = 0.45; this.said = {}; this.barkT = 6; this.nAtk = 0; this.last = ''; this.hitDone = 0; this.tpSide = 1; this.dashN = 0;
    this.hits0 = G.player.stats.hitsTaken;
    this.hazards = profile ? new DuelHazards(this) : null;
    const Art = profile && { scarlet: ScarletDuel, water: WaterDuel, flame: ScarletDuel, ranged: WaterDuel, power: PowerDuel, transcendent: TranscendentDuel }[profile.combatStyle];
    this.art = Art ? new Art(this, this.hazards) : null;
    this.forms = profile ? new DuelForms(this) : null;
    // (how she carries herself between strokes: breath, weight, footwork. The four schools only — Mikage is as she was)
    this.presence = Art ? new DuelPresence(this, { flame: 'scarlet', ranged: 'water' }[profile.combatStyle] || profile.combatStyle) : null;
    if(profile?.id==='nagi'){this.dragon=null;this.dragonActive=false;}
    this.sync(0);
  }
  place(x, z, yaw) { this.pos.set(x, this.G.stage.groundY, z); this.yaw = yaw; this.sync(0); this.h.resetSoft(); }
  begin() { this.state = 'idle'; this.t = 0; this.hittable = true; this.targetable = true; this.cool = 1.0; this.immortal = !this.duel; this.hits0 = this.G.player.stats.hitsTaken; this.anim.play(this.art?.readyClip || 'ready', { blend: 0.3 }); }
  fast() { return this.duel ? this.duel.pace * (1 + 0.055 * this.phase) : 1 + 0.1 * this.phase; }
  toRecover(t, open) { this.set('recover'); this.recT = t; this.recOpen = !!open; }
  sync(dt) {
    const G = this.G, g = this.h.group;
    g.position.copy(this.pos); g.rotation.y = this.yaw;
    if (this.duel && !this.dragonActive) {
      // Once a cut has fully finished, let the visible stance turn back to
      // its opponent. This is presentation only: yaw remains the controller's
      // fixed strike/guard direction, including every white-cue lock window.
      // (also once a one-shot clip of the recovery — a reel after a parried finisher — has played out)
      // (and while she acts her recovery out: the blade is down, nothing is aimed)
      const calmClip = this.anim.name === this.art?.readyClip || this.anim.name === 'ready' || this.anim.name === 'stand' ||
        !!this.art?.calmClip?.(this.anim.name) ||
        (!!this.anim.cur && !this.anim.cur.loop && this.anim.done);
      const settled = this.state === 'recover' && !this.art?.active && !this.art?.swinging && this.t > .18 && calmClip;
      // The recovery exit changes state to idle one frame before idle AI
      // re-aims yaw. Carry this visible turn until that logic catches up, so
      // the transition cannot snap back to the previous strike direction.
      const carry = this.state === 'idle' && this._duelRecoveryTurn;
      if ((!settled && !carry) || dt <= 0 || !Number.isFinite(this._duelVisualYaw)) {
        this._duelVisualYaw = this.yaw; this._duelRecoveryTurn = false;
      } else {
        const delta = angDiff(this._duelVisualYaw, this.dirP());
        this._duelVisualYaw += clamp(delta * (1 - Math.exp(-dt * 9)), -dt * 4.2, dt * 4.2);
        g.rotation.y = this._duelVisualYaw;
        this._duelRecoveryTurn = settled || Math.abs(angDiff(this._duelVisualYaw, this.yaw)) > .015;
      }
    }
    const pp = G.player.pos; this.h.gazeTarget = (this._gz || (this._gz = V())).set(pp.x, pp.y + 1.6, pp.z);
    this.presence?.update(dt);
    this.anim.update(dt);
    this.presence?.floor();
    if (this.duel && !this.dragonActive && this.alive && !G.cinematic &&
        !['wait', 'dead', 'hit', 'broken', 'phase', 'clash'].includes(this.state) && this.anim.name !== 'hit') {
      aimCombatGaze(this.h, this.h.gazeTarget);
    }
    this.h.update(dt, this.pos.y); this.h.updateGhosts(dt);
    this.forms?.update(dt);
    g.updateMatrixWorld(true); if (this.reg) this.reg.update(dt, this.yaw);
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 6); this.h.setFlash(1, 1, 1, this.flash * 0.7); }
    if(this.dragonActive){this.art.syncVisual(dt);return;}
    this.h.bladeWorld(this.bb, this.bt);
    const sw = this.state === 'combo' || this.state === 'dash' || this.state === 'wave' || !!this.art?.swinging;
    this.trail.u.uAlpha.value += ((sw ? 1 : 0) - this.trail.u.uAlpha.value) * Math.min(1, dt * 14);
    if (dt > 0 && this.h.bladeOn > 0.5) this.trail.push(this.bb, this.bt, G.time);
    // the eclipse burns in her eyes
    if (!this.duel && this.phase >= 2 && dt > 0 && this.alive && g.visible) { const hl = this.h._headLocalGroup(); for (const m of [1, -1]) { _a.set(m * 0.033, 1.627, 0.095).applyMatrix4(hl.matrixWorld); G.vfx.glow(_a, 0.055, [3.0, 0.22, 0.18], 0.12); } }
  }
  cuePoint(out) { if(this.art?.cuePoint)return this.art.cuePoint(out);this.h.bladeWorld(this.bb, this.bt); return out.copy(this.bb).lerp(this.bt, 0.6); }
  bark(key, text, dur = 2.4, cd = 9) {
    const hud = this.G.hud;
    if (this.barkT > 0 || hud.sayCur || hud.sayQ.length || this.G.cinematic) return false;
    this.said[key] = (this.said[key] || 0) + 1; this.barkT = cd; hud.say(this.duel ? this.duel.name : 'ミカゲ', text, dur); return true;
  }
  // ------------------------------------------------------------ guard, being hit
  takeHit(o) {
    // Per-rival stance tuning never enters the preserved original encounter.
    if (this.duel && this.art?.prepareIncomingHit) o = this.art.prepareIncomingHit(o) || o;
    // Each new opponent must actually fight in all three forms. The original
    // story boss keeps its own, unchanged health gates and cinematic transitions.
    if (!this.duel || this.phase >= 2) return super.takeHit(o);
    const floor = this.maxHp * (this.duel.phaseThresholds || [.66, .33])[this.phase];
    if (this.hp <= floor + .0001) return 'blocked';
    const immortal = this.immortal; this.immortal = true;
    let result;
    try { result = super.takeHit(o); } finally { this.immortal = immortal; }
    this.hp = Math.max(floor, this.hp);
    return result;
  }
  blocks(o) {
    const artBlock = this.art?.blocks?.(o); if (artBlock !== undefined) return artBlock;
    if (this.broken > 0) return false;
    const yf = Math.atan2(o.from.x - this.pos.x, o.from.z - this.pos.z);
    if (this.state === 'guard') return Math.abs(angDiff(this.yaw, yf)) < 1.5;
    // her guard is up whenever she is free — also while she recovers from a string nobody answered. The openings are the
    // ones the player earns: the last cut parried (she reels), a red dodged, the signatures survived, her poise broken.
    if (!((this.state === 'idle' && this.blockCD <= 0) || (this.state === 'recover' && !this.recOpen))) return false;
    if (Math.abs(angDiff(this.yaw, yf)) > 1.3) return false;
    this.set('guard'); this.blockN = 0; this.anim.play('guard', { blend: 0.05, force: true });
    return true;
  }
  onBlocked(o) {
    if (this.art?.onBlocked?.(o)) return;
    this.blockN++; this.t = Math.min(this.t, 0.25);
    const yaw = this.dirP() + Math.PI; this.vel.set(Math.sin(yaw) * 1.6, 0, Math.cos(yaw) * 1.6);
  }
  onHit(o) {
    if (this.art?.onHit?.(o)) return;
    const s = this.state;
    if (this.broken > 0 || s === 'eclipse' || s === 'summon' || s === 'clash' || s === 'dead' || s === 'wait') return;
    if (s !== 'idle' && s !== 'recover' && s !== 'hit') return;   // mid-attack: she does not flinch
    const k = o.heavy ? 4 : 1.8, yaw = Math.atan2(this.pos.x - o.from.x, this.pos.z - o.from.z);
    this.vel.set(Math.sin(yaw) * k, 0, Math.cos(yaw) * k);
    // a few cuts in her openings and she is gone again (and answers from where she lands)
    if (++this.hitN >= (this.phase ? 3 : 4)) { this.hitN = 0; this.evade(); return; }
    if (o.heavy && this.phase < 2 && s !== 'hit') { this.set('hit'); this.hitDur = 0.45; this.anim.play('hit', { blend: 0.03, force: true }); }
  }
  breakPoise() {
    if (this.art?.onBreak?.()) return;
    const G = this.G;
    if (this.state === 'eclipse' || this.state === 'clash' || this.state === 'dead') { this.poise = Math.max(1, this.poise); return; }
    this.broken = BROKEN_T; this.poise = this.maxPoise; this.clearAttack(); this.str = null; this.sig = false; this.dmgMul = 1; this.hitN = 0;
    this.set('broken'); this.anim.play('death', { blend: 0.08, force: true, speed: 1.6 });
    _a.set(this.pos.x, this.pos.y + 1.3, this.pos.z);
    G.vfx.burst(_a, 30, { speed: 8, color: [2.6, 2.0, 1.0] }); G.vfx.flare(_a, 3, [2.8, 2.2, 1.2], 0.2);
    G.audio.sfx('break'); G.hud.toast('体勢崩し'); G.slowMo(0.35, 0.7); G.cam.shake(0.5);
  }
  // o: the blow that was turned, when the parry came a moment after it landed (player.lateHit) — she may be into her next cut by then,
  // so whether it was the last of its string is read from the blow (lastCut), not from where she is now
  onParried(o) {
    if (this.art?.onParried?.(o)) return;
    const G = this.G;
    _a.copy(this.bb).lerp(this.bt, 0.5);
    if (this.sig) { this.sigN++; G.hud.toast(KANJI[this.sigN - 1] || ''); G.vfx.sparks(_a, UP, 12, { speed: 8, color: [2.8, 2.2, 1.4] }); return; }
    const inStr = this.state === 'combo' && this.str, last = o && o.lastCut !== undefined ? o.lastCut : !inStr || this.si >= this.str.length - 1;
    this.poise -= last ? 70 : 40;
    if (this.poise <= 0) { this.breakPoise(); return; }
    if (!last) { G.vfx.sparks(_a, UP, 8, { speed: 6, color: [2.8, 2.2, 1.4] }); return; }   // she rides the parry into the next cut
    const yaw = this.dirP() + Math.PI; this.vel.set(Math.sin(yaw) * 5.5, 0, Math.cos(yaw) * 5.5);
    this.clearAttack(); this.str = null; this.dashN = 0;
    this.set('hit'); this.hitDur = 0.9; this.anim.play('hit', { blend: 0.03, force: true }); this.cool = 0.35; this.blockCD = 0.5;
    this.bark('parried', (this.said.parried || 0) % 2 ? '……いい返しね。' : 'っ……！', 1.6, 12);
  }
  // she saw the guard hammered at (or raised too soon) and caught her cut on it instead of turning it
  onSloppy(why) { if (!this.sig) this.bark('sloppy', why === 'mash' ? ((this.said.sloppy || 0) % 2 ? '乱れているわよ、カグヤ。' : '数を打てば当たる、とでも？') : why === 'hold' ? '守るだけでは、何も斬れないわ。' : '——焦らないの。', 2.0, 16); }
  clearAttack() { for (const t of this.teles) this.G.stage.freeTele(t); this.teles.length = 0; this.tele4 = null; this.teleBig = null; this.dropToken(); this.cueT = 0; }
  kill(o) {
    this.alive = false; this.hittable = false; this.targetable = false; this.clearAttack(); this.hazards?.clear(); this.blades.length = 0; this.str = null;
    this.set('dead');
    if (this.duel) { this.anim.play('death', { blend: 0.10, force: true }); this.h.setExpression(FACE.hurt); this.h.bladeTarget = 0; }
    this.G.onEnemyKilled(this);
  }
  strike(range, arc, dmg, opt = {}) {
    const G = this.G, p = G.player;
    if (this.hitDist() > range + 0.3) return 'miss';
    if (arc < 3 && Math.abs(angDiff(this.yaw, this.hitDirP())) > arc) return 'miss';
    const lastCut = !(this.state === 'combo' && this.str) || this.si >= this.str.length - 1;
    const hit = Object.assign({ dmg: dmg * G.diff.dmg, from: this.pos, owner: this, knock: 6, keen: true, lastCut }, opt);
    const r = p.tryHit(hit);     // keen: her blade asks for an honest press, cut by cut (player.js)
    if (r === 'parried') this.onParried(this.art ? hit : undefined);
    return r;
  }
  // ------------------------------------------------------------ stepping through the shadow
  blinkTo(x, z) {
    const G = this.G, st = G.stage;
    this.h.spawnGhost(0.5, [1.6, 0.5, 0.4], 1.1); G.audio.sfx('teleport', 0.8);
    _a.set(this.pos.x, this.pos.y + 1.0, this.pos.z); G.vfx.burst(_a, 14, { speed: 5, color: [2.6, 0.8, 0.6], grav: 0 });
    const d = Math.hypot(x - st.cx, z - st.cz), R = st.arena - 1.2; if (d > R) { x = st.cx + (x - st.cx) / d * R; z = st.cz + (z - st.cz) / d * R; }
    const dx = x - this.pos.x, dz = z - this.pos.z;
    this.pos.x = x; this.pos.z = z; this.h.shiftSoft(dx, 0, dz); this.trail.clear(); this.vel.set(0, 0, 0);
    this.yaw = this.dirP();
    _a.set(x, this.pos.y + 1.0, z); G.vfx.flare(_a, 2, [2.8, 1.0, 0.7], 0.15); G.vfx.ring(_b.set(x, this.pos.y + 0.08, z), 0.2, 1.8, [2.6, 0.8, 0.6], 0.3);
  }
  // to the player's flank or back, in reach of a cut
  blinkNear() {
    const p = this.G.player, a = p.yaw + Math.PI + (this.tpSide = -this.tpSide) * rand(0.55, 1.3);
    this.blinkTo(p.pos.x + Math.sin(a) * 2.5, p.pos.z + Math.cos(a) * 2.5);
  }
  // away: she has been cut enough
  evade() {
    if (this.duel) {
      const a = this.dirP() + Math.PI + (this.strafe *= -1) * 0.45;
      this.vel.set(Math.sin(a) * 7.5, 0, Math.cos(a) * 7.5);
      this.anim.play('ready', { blend: 0.12, force: true }); this.toRecover(0.46, true); this.blockCD = 0.5;
      return;
    }
    const p = this.G.player, a = p.yaw + rand(-1.2, 1.2), r = rand(6.5, 8.5);
    this.blinkTo(p.pos.x + Math.sin(a) * r, p.pos.z + Math.cos(a) * r);
    this.anim.play('ready', { blend: 0.1 }); this.blockCD = 0.3;
    if (this.phase) { this.wFar = false; this.set('waveWind'); this.anim.play('charge', { blend: 0.1, force: true }); this.G.audio.sfx('charge', 0.6, 1.3); }
    else { this.set('idle'); this.cool = 0.7; }
  }
  teleport(evade) { if (evade) this.evade(); else { this.blinkNear(); this.set('idle'); this.cool = 0.15; this.blockCD = 0.4; this.anim.play('ready', { blend: 0.1 }); } }
  // ------------------------------------------------------------ update
  update(dt) {
    const G = this.G, p = G.player, ph = this.phase, ag = G.diff.aggro || 1;
    this.t += dt; this.cool -= dt; this.blockCD -= dt; this.summonCD -= dt; this.sigCD -= dt; this.bladeCD -= dt; this.barkT -= dt;
    const d = this.dist(), dirP = this.dirP(), fast = this.fast();
    const calm = this.state === 'idle' || this.state === 'recover' || this.state === 'hit' || this.state === 'guard' || this.state === 'broken';
    // 66%: the blade lock, and the mask. 33%: the eclipse.
    if (this.duel) {
      if (this.alive && this.broken <= 0 && (this.state === 'idle' || (this.state === 'recover' && !this.recOpen)) && !G.cinematic) {
        const thresholds = this.duel.phaseThresholds || [.66, .33];
        if (ph < thresholds.length && this.hp <= this.maxHp * thresholds[ph]) this.duelPhase(ph + 1);
      }
    } else if (ph === 0 && this.alive && this.hp <= this.maxHp * 0.66 && calm && !G.cinematic) { this.hp = this.maxHp * 0.66; this.startClash(); }
    else if (ph === 1 && this.alive && this.hp <= this.maxHp * 0.33 && calm && !G.cinematic) { this.hp = this.maxHp * 0.33; this.startEclipse(); }
    this.hazards?.tick(dt);
    const artHandled = this.art?.update(dt);
    if (!artHandled) switch (this.state) {
      case 'wait': break;
      case 'idle': {
        this.turn(dirP, 9, dt);
        this.strafeT -= dt; if (this.strafeT <= 0) { this.strafe *= -1; this.strafeT = rand(1.2, 2.6); }
        if (d > 3.4) this.move(dirP, this.speed, dt);
        else if (d < 2.0) this.move(dirP + Math.PI, 2.2, dt);
        else this.move(dirP + Math.PI / 2 * this.strafe, 1.9, dt);
        this.anim.play(d > 3.4 ? 'run' : (this.art?.readyClip || 'ready'), { blend: 0.18, speed: 0.9 });
        if (this.cool <= 0) this.choose(d);
        break;
      }
      case 'guard': {
        this.turn(dirP, 10, dt);
        // mashing on her guard is answered
        if (this.blockN >= (this.duel ? Math.max(1, this.duel.guardCount - (ph >= 2 ? 1 : 0)) : (ph >= 2 ? 1 : 2))) { this.blockN = 0; this.startString(this.duel ? this.duel.counter : (ph ? 'kaeshi2' : 'kaeshi')); break; }
        if (this.t > 0.7) { this.set('idle'); this.blockCD = 1.2 / fast; this.cool = Math.min(this.cool, 0.3); }
        break;
      }
      case 'combo': this.upCombo(dt); break;
      case 'dashWind': {
        const W = this.dashW;
        if (this.t < W - 0.2) this.turn(dirP, 8, dt);
        _a.set(this.pos.x, this.pos.y + 0.08, this.pos.z); _b.set(this.pos.x + Math.sin(this.yaw) * 13, this.pos.y + 0.08, this.pos.z + Math.cos(this.yaw) * 13);
        G.vfx.beam(_a, _b, 0.2 + this.t * 1.2, PALE, 0.4 + 0.3 * Math.sin(this.t * 44));
        if (this.t >= W) this.doDash();
        break;
      }
      case 'dash': {
        if (this.t > 0.42) { if (this.dashN > 0) { this.dashN--; this.startDash(0.62 + (this.dashN === 0 && ph >= 2 ? 0.3 : 0), true); } else this.toRecover(this.duel ? 0.72 * this.duel.recovery : 0.4, !!this.duel); }
        break;
      }
      case 'waveWind': {
        // a wave thrown from close by would arrive before its glint could be answered: she always opens the distance first
        if (!this.wFar && d < 8.5) {
          const st = G.stage; let dx = st.cx - p.pos.x, dz = st.cz - p.pos.z; const L = Math.hypot(dx, dz);
          if (L < 1) { dx = this.pos.x - p.pos.x; dz = this.pos.z - p.pos.z; }
          const M = Math.hypot(dx, dz) || 1;
          this.blinkTo(p.pos.x + dx / M * 10, p.pos.z + dz / M * 10); this.anim.play('charge', { blend: 0.05, force: true });
        }
        if (!this.wFar) for (const b of G.projectiles) if (b.crescent && b.shooter === this) b.life = Math.min(b.life, 0.02);   // waves of her last volley that are still flying behind the player are spent
        this.wFar = true;
        this.turn(dirP, 8, dt);
        if (Math.random() < dt * 40) { _a.set(this.pos.x, this.pos.y + 0.7, this.pos.z); G.vfx.motes(_a, 1.4, 1, [2.4, 0.8, 0.5]); }
        if (this.t >= 0.55) { this.wFar = false; this.set('wave'); this.n = 0; this.shotT = 0; this.wv = ph >= 2 ? [0.27, 0.27, 0.7, 0.27] : ph ? [0.27, 0.62] : [0.48]; }   // (a wave that lands gives 0.5 s of grace: the next one 0.48 later passes)
        break;
      }
      case 'wave': {
        // crescent waves: 0.27 apart is a flurry (one parry carries through at every difficulty's aura), 0.48 or more is a
        // rhythm: each wave wants its own press (a held guard blocks them for chip)
        this.turn(dirP, 6, dt);
        this.shotT -= dt;
        const total = this.wv.length + 1;
        if (this.shotT <= 0 && this.n < total) {
          this.shotT = this.n < this.wv.length ? this.wv[this.n] : 0; this.n++;
          this.anim.play(this.n % 2 ? 'a2' : 'a1', { blend: 0.04, force: true, speed: 1.1 });
          _a.set(this.pos.x + Math.sin(this.yaw) * 1.0, this.pos.y + 1.0, this.pos.z + Math.cos(this.yaw) * 1.0);
          G.spawnCrescent(_a, this.yaw, 70 * G.diff.dmg, { owner: 'enemy', shooter: this, color: [1.4, 0.4, 0.25], speed: 15, life: 1.6, radius: 1.7 });
          G.audio.sfx('crescent', 0.8, 1.2);
          p.onCue(Math.min(1.6, this.dist() / 15));      // a wave has no glint of its own: the press that meets it is not an idle one (player.js KEEN_LOCK)
        }
        if (this.n >= total && this.shotT < -0.25) this.toRecover(0.4);
        break;
      }
      case 'recover': { if (this.t >= this.recT) { this.set('idle'); this.cool = this.art?.nextCooldown?.(fast,ag) ?? rand(0.55, 1.1) / (fast * ag); this.blockCD = Math.max(this.blockCD, 0.25); this.anim.play(this.art?.readyClip || 'ready', { blend: 0.2 }); } break; }
      case 'hit': { if (this.t >= this.hitDur) { this.set('idle'); this.cool = Math.max(this.cool, 0.25); this.hitDur = 0.45; } break; }
      case 'broken': {
        this.broken -= dt;
        if (Math.random() < dt * 12) { _a.set(this.pos.x + rand(-0.3, 0.3), this.pos.y + rand(0.4, 1.2), this.pos.z + rand(-0.3, 0.3)); G.vfx.sparks(_a, UP, 2, { speed: 3, color: [2.6, 2.0, 0.8], size: 0.05 }); }
        if (this.broken <= 0) { this.broken = 0; this.evade(); }
        break;
      }
      case 'summon': this.upSummon(dt); break;
      case 'eclipse': this.upEclipse(dt); break;
      case 'sigEnd': {
        // fewer than five parried: the eclipse closes on everything near her
        if (this.teleBig) this.teleBig.w = Math.min(1, this.t / 1.0);
        if (this.t >= 1.0 && this.teleBig) {
          G.stage.freeTele(this.teleBig); this.teles.length = 0; this.teleBig = null;
          _a.set(this.pos.x, this.pos.y + 0.1, this.pos.z);
          G.vfx.ring(_a, 1, 7, [3, 0.5, 0.4], 0.55); G.vfx.burst(_a, 70, { speed: 13, color: [2.8, 0.6, 0.5] }); G.audio.sfx('bigExplode', 0.8); G.cam.shake(0.9);
          if (Math.hypot(p.hitPos.x - this.pos.x, p.hitPos.z - this.pos.z) < 5.6) p.tryHit({ dmg: 170 * G.diff.dmg, from: this.pos, unblockable: true, knock: 12, owner: this });
        }
        if (this.t >= 1.9) this.toRecover(0.9, true);
        break;
      }
      case 'phase': case 'clash': case 'dead': break;
      default: break;
    }
    this.openT = this.art?.open ? 1 : (this.state === 'hit' && this.hitDur > 0.5) || (this.state === 'recover' && this.recOpen) ? 1 : 0;
    if (p.stats.hitsTaken > this.hits0) { this.hits0 = p.stats.hitsTaken; if (this.alive && this.state !== 'wait' && !this.sig) this.bark('land', (this.duel ? this.duel.lines : LINES)[(this.said.land || 0) % (this.duel ? this.duel.lines : LINES).length], 2.2, 14); }
    this.tickBlades(dt);
    if (this.state !== 'clash') this.physics(dt);
    this.sync(dt);
    this.tickCue(dt);
    if (this.alive && this.state !== 'wait') G.hud.setBoss(this.hp / this.maxHp, this.broken > 0 ? this.broken / BROKEN_T : this.poise / this.maxPoise);
  }
  choose(d) {
    if (this.duel) { this.chooseDuel(d); return; }
    const G = this.G, ph = this.phase, ag = G.diff.aggro || 1;
    this.nAtk++; this.hitN = 0;
    if (ph === 1 && this.summonCD <= 0 && this.hp < this.maxHp * 0.56) { this.startSummon(); return; }
    if (ph >= 2 && this.sigCD <= 0) { this.startSig7(); return; }
    const opts = [];
    if (d < 4.4) {
      opts.push(['mikazuki', this.nAtk === 1 ? 50 : ph >= 2 ? 1 : 3], ['oboro', 2.2], ['mushibami', 2.2], ['wave', 1]);
      if (ph >= 1) opts.push(['izayoi', 3], ['kage', 2.2]);
      if (ph >= 2) opts.push(['shoku', 3.4]);
    } else if (d < 10.5) {
      opts.push(['dash', 3], ['wave', 2]);
      if (ph >= 1) opts.push(['kage', 2.6]); else opts.push(['close', 1.2]);
    } else { opts.push(['wave', 2]); if (ph >= 1) opts.push(['kage', 3]); else opts.push(['blinkIn', 3]); }
    if (ph >= 1 && this.bladeCD <= 0 && this.blades.length === 0) opts.push(['blades', 1.8]);
    let tot = 0;
    for (const o of opts) { if (o[0] === this.last) o[1] *= 0.3; tot += o[1]; }
    let r = Math.random() * tot, pick = opts[0][0];
    for (const o of opts) { r -= o[1]; if (r <= 0) { pick = o[0]; break; } }
    this.last = pick;
    if (pick === 'dash') { this.dashN = ph; this.startDash(0.62 / this.fast()); }
    else if (pick === 'wave') { this.wFar = false; this.set('waveWind'); this.anim.play('charge', { blend: 0.1, force: true }); G.audio.sfx('charge', 0.6, 1.3); }
    else if (pick === 'close') this.cool = 0.4;
    else if (pick === 'blinkIn') { this.blinkNear(); this.cool = 0.15; this.blockCD = 0.4; }
    else if (pick === 'blades') { this.startBlades(ph >= 2 ? 5 : 3); this.cool = ph >= 2 ? 0.5 : 2.2 / ag; }
    else this.startString(pick);
  }
  // Each duel keeps its own three-form controller, without the story QTE.
  // Thresholds never heal the opponent or take away an earned opening.
  duelPhase(phase) {
    const d = this.duel, G = this.G;
    this.phase = phase; this.speed = d.speed + phase * 0.32;
    this.clearAttack(); this.str = null; this.sig = false; this.dmgMul = 1;
    this.toRecover(0.85, true); this.blockCD = 0.85; this.sigCD = phase === 2 ? 2.2 : 12;
    this.anim.play('ready', { blend: 0.25, force: true });
    G.hud.toast((phase === 1 ? '第二形態 · ' : '最終形態 · ') + (d.phaseNames?.[phase] || d.title));
    this.art?.onPhase?.(phase);
    const dragon = d.id === 'nagi' && phase === 2 && !this.dragonActive, scene = hasPhaseScene(d.id);
    // (Mikage's duel keeps her own change: her line and her form at once, no scene)
    if (!scene) { G.hud.say(d.name, d.phaseLines[phase - 1], 2.6); this.forms?.transitionTo(phase); }
    if (dragon) {
      this.forms?.transitionTo(phase);   // (the violet transfiguration plays round her as the dragon breaks out)
      this.art?.dispose?.();this.dragon=new BlackDragon(G.scene);this.dragonActive=true;
      this.radius=1.7;this.hitHeight=1.8;this.speed=2.6;this.glow=[1.9,.10,1.48];
      this.art=new DragonDuel(this,this.hazards);this.art.beginTransform();
    }
    G.stage.setDuelPhase?.(phase);
    // the change itself is a scene, as Mikage's are (duel_phase_scene.js): her lines, her new form, and the warning
    if (scene) G.flow.run(duelPhaseScene(this, phase));
  }
  chooseDuel(distance) {
    if (this.art?.choose(distance)) return;
    const d = this.duel, phase = this.phase;
    this.nAtk++; this.hitN = 0;
    if (phase === 2 && this.sigCD <= 0 && distance < 5) {
      this.sigCD = (d.id === 'mikage' ? 38 : 32) / (this.G.diff.aggro || 1);
      this.dmgMul = 0.55; this.G.hud.toast(d.signatureName); this.G.audio.sfx('ultStart', 0.5, 0.9);
      this.startString(d.signature, { sig: true }); return;
    }
    const useDash = distance > 8 || (distance > 4.2 && Math.random() < d.dashWeight) || (distance > 2.4 && Math.random() < d.dashWeight * 0.22);
    if (useDash && this.last !== 'dash') {
      this.last = 'dash'; this.dashN = Math.min(d.dashCount, phase + 1) - 1;
      this.startDash(Math.max(0.56, d.dashWind / this.fast())); return;
    }
    if (distance > 5.1) { this.cool = 0.18; return; }
    const count = phase === 0 ? 3 : phase === 1 ? 4 : d.strings.length;
    let index = this.nAtk === 1 ? 0 : Math.floor(Math.random() * count);
    if (index === this.last) index = (index + 1) % count;
    this.last = index; this.startString(d.strings[index]);
  }
  // ------------------------------------------------------------ strings
  startString(name, o = {}) {
    const fast = o.sig ? 1 : this.fast();
    const source = Array.isArray(name) ? name : STRINGS[name];
    this.str = source.map((q) => {
      const sw = this.duel ? Object.assign({}, SW[q[0]], { dmg: SW[q[0]].dmg * this.duel.damage, range: (SW[q[0]].range || 3.2) * this.duel.reach }) : SW[q[0]];
      let gap = q[1] >= 0.6 ? q[1] / fast : q[1];
      if (this.duel && sw.red) gap = Math.max(0.66, gap);
      return { sw, gap, tp: (!this.duel || this.duel.transcendent) && q[2] === 'tp' };
    });
    this.si = 0; this.sT = 0; this.nextHit = this.str[0].gap; this.sig = !!o.sig; this.sigN = 0; this.endT = -1; this.earned = false;
    this.set('combo');
    this.prepStep();
  }
  // the step whose blow is due at this.nextHit: announce it
  prepStep() {
    const G = this.G, s = this.str[this.si], gap = this.nextHit - this.sT;
    this.swOn = false; this.tpDone = !s.tp; this.hitDone = 0;
    this.h.bladeWorld(this.bb, this.bt); _a.copy(this.bb).lerp(this.bt, 0.5);
    if (s.sw.red) {
      // red: the disc shows now and follows her aim until just before the blow
      this.tele4 = G.stage.addTele(this.pos.x + Math.sin(this.yaw) * RED_FWD, this.pos.z + Math.cos(this.yaw) * RED_FWD, RED_R); this.teles.push(this.tele4); this.redT0 = this.sT;
      G.audio.sfx('warn', 0.7, 0.7); G.vfx.flare(_a, 2.6, [3, 0.3, 0.3], 0.22);
    } else this.cueParry(Math.max(1e-4, gap - PARRY_LEAD), Math.min(gap, PARRY_LEAD));
    if (gap > 0.48 && !s.tp) { this.anim.play('charge', { blend: 0.1, force: true }); if (!s.sw.red) G.vfx.flare(_a, 1.5, [3, 1.8, 0.6], 0.2); if (this.si === 0) G.audio.sfx('warn', 0.6, 1.0); }
  }
  beginSwing(c) {
    const G = this.G, p = G.player;
    this.swOn = true; this.swT0 = this.sT;
    this.yaw = this.dirP();
    this.anim.play(c.clip, { blend: 0.04, force: true, speed: 1.0 });
    this.h.setExpression(c.dmg > 100 ? FACE.shout : FACE.battle);
    const sk = STROKE[c.clip], mir = Math.cos(this.yaw - G.cam.yaw) > 0;
    if (sk) {
      G.audio.sfx(sk[0], 0.9, STROKE_P, mir, Math.max(0, c.hitT - 0.012 - sk[1] / STROKE_P));
      if (c.hitT2) G.audio.sfx(sk[0], 0.9, STROKE_P * 1.12, !mir, Math.max(0, c.hitT2 - 0.012 - sk[1] / (STROKE_P * 1.12)));
    } else G.audio.sfx(c.red ? 'swingHeavy' : 'swing', 0.9, 0.85);
    this.lungeLeft = clamp(this.dist() - 1.5, 0, c.lunge + 2.5);
    if (c.red && this.tele4) this.lungeLeft = Math.max(0, Math.hypot(this.tele4.x - this.pos.x, this.tele4.y - this.pos.z) - 1.2);
  }
  doHit(n) {
    const G = this.G, p = G.player, c = this.str[this.si].sw;
    this.hitDone = n;
    let res = 'miss';
    if (c.red) {
      const t4 = this.tele4, x = t4 ? t4.x : this.pos.x + Math.sin(this.yaw) * 1.2, z = t4 ? t4.y : this.pos.z + Math.cos(this.yaw) * 1.2;
      _a.set(x, this.pos.y + 0.06, z);
      G.vfx.ring(_a, 0.4, RED_R * 1.3, [2.8, 0.5, 0.4], 0.4); G.vfx.burst(_a, 40, { speed: 10, color: [2.6, 0.8, 0.6] }); G.audio.sfx('stomp', 0.9); G.cam.shake(0.6);
      if (t4 && Math.hypot(p.hitPos.x - x, p.hitPos.z - z) < RED_R) res = p.tryHit({ dmg: c.dmg * G.diff.dmg, from: this.pos, unblockable: true, knock: 10, owner: this });
      if (res !== 'hit') this.earned = true;   // the red was dodged: if the string ends without another answer she is open
      if (t4) { G.stage.freeTele(t4); const i = this.teles.indexOf(t4); if (i >= 0) this.teles.splice(i, 1); this.tele4 = null; }
    } else {
      res = this.strike(c.range, c.arc, c.dmg * (this.sig ? 0.85 : 1));
      this.h.rig.b('chest').getWorldPosition(_a);
      const S = this.trail.samples;
      if (S.length > 3) { _b.subVectors(S[0].t, _a); _c.subVectors(S[3].t, _a); _d.crossVectors(_b, _c); if (_d.lengthSq() > 1e-4) G.vfx.arc(_a, _d.normalize(), _b.add(_c).normalize(), 2.0, COL, 0.2, 1.18); }
    }
    this.art?.onComboHit?.(c, res);
    return res;
  }
  upCombo(dt) {
    const G = this.G, s = this.str[this.si], c = s.sw, dirP = this.dirP();
    this.sT += dt;
    const until = this.nextHit - this.sT;
    if (this.endT >= 0) {   // follow-through of the last cut
      if (this.sT >= this.endT) { if (this.sig) this.endSig(); else { this.str = null; this.toRecover((this.earned ? (this.duel ? 0.85 : 0.75) : 0.5) * (this.duel ? this.duel.recovery : 1), this.earned); this.h.setExpression(FACE.battle); } }
      return;
    }
    if (!this.tpDone && until <= 0.42) { this.tpDone = true; this.blinkNear(); this.anim.play('charge', { blend: 0.0, force: true }); }
    if (!this.swOn) {
      this.turn(dirP, 9, dt);
      if (until > 0.45 && !s.tp && Math.random() < dt * 30) { _a.copy(this.bb).lerp(this.bt, Math.random()); G.vfx.glow(_a, 0.12, c.red ? [3, 0.4, 0.3] : [2.8, 1.8, 0.8], 0.2); }
      if (until <= c.hitT) this.beginSwing(c);
    } else {
      const lt = c.red ? 0.36 : 0.13, ts = this.sT - this.swT0;
      if (ts < lt && this.lungeLeft > 0) { const step = Math.min(this.lungeLeft, (c.lunge + 2.5) / lt * dt); this.move(this.yaw, step / Math.max(dt, 1e-4), dt); this.lungeLeft -= step; }
    }
    if (c.red && this.tele4) {
      const t4 = this.tele4;
      if (until > 0.4) { this.turn(dirP, 5, dt); const pd = Math.min(this.dist(), 4.2); t4.x = this.pos.x + Math.sin(this.yaw) * Math.max(RED_FWD, pd); t4.y = this.pos.z + Math.cos(this.yaw) * Math.max(RED_FWD, pd); }
      t4.w = clamp((this.sT - this.redT0) / Math.max(0.1, this.nextHit - this.redT0), 0, 1);
    }
    if (this.swOn && this.hitDone < 1 && this.sT >= this.nextHit) this.doHit(1);
    if (this.state !== 'combo') return;
    if (c.hitT2 && this.hitDone === 1 && this.sT >= this.nextHit + (c.hitT2 - c.hitT)) this.doHit(2);
    if (this.state !== 'combo') return;
    if (this.hitDone >= (c.hitT2 ? 2 : 1)) {
      const doneAt = this.nextHit + (c.hitT2 ? c.hitT2 - c.hitT : 0);
      if (this.si < this.str.length - 1) { this.si++; this.nextHit = doneAt + this.str[this.si].gap; this.prepStep(); }
      else this.endT = doneAt + (c.red ? 0.45 : 0.22);
    }
  }
  // ------------------------------------------------------------ iai dash (one, two, three)
  startDash(wind, again) {
    const G = this.G;
    this.set('dashWind'); this.dashW = wind; if (again) this.yaw = this.dirP();
    this.anim.play('skillStart', { blend: 0.1, force: true, speed: 0.3 }); G.audio.sfx('warn', 0.6, 1.2);
    this.cueParry(wind - PARRY_LEAD);
  }
  doDash() {
    const G = this.G, p = G.player, st = G.stage;
    this.set('dash');
    const sx = Math.sin(this.yaw), sz = Math.cos(this.yaw);
    let dist = 12;
    for (let s = dist; s > 0; s -= 0.25) { const x = this.pos.x + sx * s, z = this.pos.z + sz * s; if (Math.hypot(x - st.cx, z - st.cz) <= st.arena - 1) { dist = s; break; } if (s <= 0.25) dist = 0; }
    const sx0 = this.pos.x, sz0 = this.pos.z;
    for (let i = 0; i < 3; i++) { this.h.group.position.set(sx0 + sx * dist * i / 3, this.pos.y, sz0 + sz * dist * i / 3); this.h.spawnGhost(0.4 + i * 0.07, [1.6, 0.5, 0.4], 1.0); }
    const px = p.hitPos.x - sx0, pz = p.hitPos.z - sz0, along = px * sx + pz * sz, perp = Math.abs(px * sz - pz * sx);
    this.pos.x += sx * dist; this.pos.z += sz * dist; this.h.shiftSoft(sx * dist, 0, sz * dist); this.trail.clear();
    this.anim.play('skillEnd', { blend: 0, force: true });
    G.audio.sfx('skill', 0.9, 0.8); G.cam.shake(0.3);
    _a.set(sx0, this.pos.y + 1.0, sz0); _b.set(this.pos.x, this.pos.y + 1.0, this.pos.z);
    this.dashLine = [_a.clone(), _b.clone()]; this.dashLineT = 0.35;
    if (along > -0.5 && along < dist + 0.5 && perp < 1.5) {
      const r = p.tryHit({ dmg: 95 * G.diff.dmg * (this.duel ? this.duel.damage : 1), from: _c.set(sx0, this.pos.y, sz0), owner: this, knock: 8, keen: true, lastCut: !(this.dashN > 0) });
      if (r === 'parried') { const more = this.dashN > 0; if (more) { this.poise -= 40; if (this.poise <= 0) this.breakPoise(); } else this.onParried(); }
    }
  }
  drawFx(dt) {
    if (this.dashLineT > 0) { this.dashLineT -= dt; const k = Math.max(0, this.dashLineT / 0.35); this.G.vfx.beam(this.dashLine[0], this.dashLine[1], 0.5 * k + 0.05, [1.8, 0.5, 0.35], k); }
  }
  // ------------------------------------------------------------ wing blades: thrown from her halo, they hang round the
  // player, take aim (the line follows until it locks with a glint, PARRY_LEAD before the blade arrives) and fall in turn
  startBlades(n) {
    const G = this.G, p = G.player, st = G.stage, ph = this.phase;
    this.bladeCD = (ph >= 2 ? 9 : 12) / (G.diff.aggro || 1);
    const gaps = ph >= 2 ? [0, 0.3, 0.85, 1.15, 1.9] : [0, 0.6, 1.2];
    const base = Math.random() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const a = base + i * 2.4, r = 6.5 + Math.random() * 1.5;
      const from = V(p.pos.x + Math.sin(a) * r, st.groundY + 3.4 + Math.random() * 1.2, p.pos.z + Math.cos(a) * r);
      this.reg.launch(i, _a);
      this.blades.push({ from, to: V(p.pos.x, st.groundY + 0.9, p.pos.z), t: 0, wind: 0.95 + gaps[i], fired: false, lock: false, start: _a.clone() });
    }
    G.audio.sfx('spawn', 0.7, 1.3);
    this.bark('blades', '——行きなさい。', 1.6, 10);
  }
  // ---- phase 2 signature: sixteen-night blades
  startSummon() {
    const G = this.G, st = G.stage;
    this.set('summon'); this.summonCD = 30 / (G.diff.aggro || 1); this.n = 0; this.shotT = 0.9;
    this.blinkTo(st.cx, st.cz);
    this.anim.play('ultA', { blend: 0.1, force: true });
    G.audio.sfx('ultStart', 0.7); G.hud.toast('月輪・十六夜');
    this.teleBig = null;
  }
  upSummon(dt) {
    const G = this.G, p = G.player, st = G.stage;
    this.yaw += dt * 0.6;
    this.shotT -= dt;
    const total = 10;
    if (this.n < total && this.shotT <= 0) {
      // pairs: two blades 0.28 apart (one parry), then a breath
      this.n++; this.shotT = this.n % 2 ? 0.28 : 0.62;
      const a = Math.random() * Math.PI * 2, r = 9 + Math.random() * 4;
      const from = V(p.pos.x + Math.sin(a) * r, st.groundY + 5 + Math.random() * 3, p.pos.z + Math.cos(a) * r);
      this.reg.launch(this.n, _a);
      this.blades.push({ from, to: V(p.pos.x, st.groundY + 0.9, p.pos.z), t: 0, wind: 0.7, fired: false, lock: false, start: _a.clone() });
      G.audio.sfx('warn', 0.3, 1.5);
    }
    if (this.n >= total && this.blades.length === 0) {
      if (!this.teleBig) { this.teleBig = st.addTele(this.pos.x, this.pos.z, 7.5); this.teles.push(this.teleBig); this.t = 0; this.anim.play('a5', { blend: 0.1, force: true, speed: 0.3 }); G.audio.sfx('laserCharge', 0.8); }
      this.teleBig.w = Math.min(1, this.t / 1.5);   // 1.5 s: time to run out of it from her side
      if (this.t >= 1.5) {
        st.freeTele(this.teleBig); this.teles.length = 0; this.teleBig = null;
        _a.set(this.pos.x, this.pos.y + 0.1, this.pos.z);
        G.vfx.ring(_a, 1, 9.3, [3, 0.8, 0.5], 0.6); G.vfx.ring(_a, 0.5, 6, [3, 2.4, 2.0], 0.4); G.vfx.burst(_a, 80, { speed: 14, color: [2.8, 1.0, 0.6] });
        G.audio.sfx('bigExplode', 0.9); G.cam.shake(1); G.post.u.uImpact.value = 1; G.impactT = 0.05;
        if (Math.hypot(p.hitPos.x - this.pos.x, p.hitPos.z - this.pos.z) < 7.5) p.tryHit({ dmg: 165 * G.diff.dmg, from: this.pos, unblockable: true, knock: 12, owner: this });
        this.toRecover(1.3, true); this.anim.play('skillEnd', { blend: 0.1, force: true });
      }
    }
  }
  tickBlades(dt) {
    const G = this.G, p = G.player, sp = 46;
    for (let i = this.blades.length - 1; i >= 0; i--) {
      const b = this.blades[i]; b.t += dt;
      if (!b.fired) {
        // it flies out from her halo to its station, then hangs there taking aim
        const k = Math.min(1, b.t / 0.35), hp = _d.lerpVectors(b.start || b.from, b.from, k * (2 - k));
        if (!b.lock) b.to.set(p.pos.x + p.vel.x * 0.3, G.stage.groundY + 0.9, p.pos.z + p.vel.z * 0.3);
        _a.subVectors(b.to, b.from).normalize();
        const ft = b.from.distanceTo(b.to) / sp;
        // the glint shows on the aim line close to her (the blade itself may hang outside the frame)
        if (!b.lock && b.t >= b.wind - Math.max(0, PARRY_LEAD - ft)) { b.lock = true; G.vfx.glint(_c.copy(b.to).addScaledVector(_a, -2.6), PARRY_LEAD); G.audio.sfx('glint', 0.8); }
        _b.copy(hp).addScaledVector(_a, 1.4);
        G.vfx.beam(hp, _b, 0.16, [2.6, 0.7, 0.5], 1); G.vfx.glow(hp, 0.45, [2.6, 0.8, 0.5], 0.06);
        if (k >= 1) { _c.copy(b.from).addScaledVector(_a, 22); G.vfx.beam(b.from, _c, b.lock ? 0.07 : 0.025, b.lock ? [2.2, 1.6, 1.4] : [1.6, 0.25, 0.2], b.lock ? 0.7 : 0.35); }
        if (b.t >= b.wind) { b.fired = true; b.t = 0; b.pos = b.from.clone(); b.dir = _a.clone(); G.audio.sfx('ultSlash', 0.6, 1.3); }
      } else {
        const dir = b.dir;
        _b.copy(b.pos); b.pos.addScaledVector(dir, sp * dt);
        _c.copy(b.pos).addScaledVector(dir, -2.2);
        G.vfx.beam(_c, b.pos, 0.2, [2.8, 0.8, 0.5], 1);
        const px = p.hitPos.x - _b.x, py = p.pos.y + 1.0 - _b.y, pz = p.hitPos.z - _b.z;
        const al = Math.max(0, Math.min(sp * dt, px * dir.x + py * dir.y + pz * dir.z));
        const dd = Math.hypot(px - dir.x * al, py - dir.y * al, pz - dir.z * al);
        if (!b.hit && dd < 0.8) { b.hit = true; p.tryHit({ dmg: 55 * G.diff.dmg, from: _d.copy(b.pos).addScaledVector(dir, -1), owner: this, knock: 4, noStagger: true, projectile: b }); }
        if (b.pos.y < G.stage.groundY + 0.1 || b.t > 1.2) { _d.copy(b.pos); _d.y = G.stage.groundY + 0.05; G.vfx.sparks(_d, UP, 10, { speed: 6, color: [2.8, 1.0, 0.6] }); G.vfx.ring(_d, 0.2, 1.4, [2.6, 0.7, 0.5], 0.25); this.blades.splice(i, 1); }
      }
    }
  }
  // ------------------------------------------------------------ phase 3: the eclipse, and the seven cuts
  startEclipse() {
    const G = this.G, st = G.stage;
    this.phase = 2; this.immortal = false; this.speed = 5.5; this.hittable = false; this.broken = 0; this.poise = this.maxPoise; this.hitN = 0;
    this.clearAttack(); this.str = null; this.sig = false; this.blades.length = 0; this.dashN = 0;
    this.set('eclipse'); this.ecl = 0;
    this.blinkTo(st.cx, st.cz);
    this.anim.play('ultA', { blend: 0.15, force: true }); this.h.setExpression(FACE.battle);
    this.reg.setForm(1);
    // the under-colour of her hair takes the eclipse's light
    for (const st of this.h.sets) { const u = st && st.uniforms; if (u && u.C_HAIR_IN) { u.C_HAIR_IN.value.set(1.0, 0.1, 0.08); if (u.C_HAIR_IN2) u.C_HAIR_IN2.value.set(1.0, 0.4, 0.22); } }
    G.audio.sfx('ultStart', 0.8); G.slowMo(0.5, 0.6);
    G.hud.say('ミカゲ', '……ここまで来たのね、カグヤ。——月読流・終伝。蝕よ、満ちなさい。', 3.6);
  }
  upEclipse(dt) {
    const G = this.G, p = G.player, st = G.stage;
    this.turn(this.dirP(), 4, dt);
    if (st.setEclipse) st.setEclipse(Math.min(1, 0.78 + this.t / 2.4 * 0.22));
    if (Math.random() < dt * 30) { _a.set(this.pos.x, this.pos.y + 0.7, this.pos.z); G.vfx.motes(_a, 2.2, 2, [2.8, 0.3, 0.25]); }
    if (!this.ecl && this.t >= 1.3) {
      this.ecl = 1; this.h.setExpression(FACE.shout);
      _a.set(this.pos.x, st.groundY + 0.1, this.pos.z);
      G.vfx.ring(_a, 0.5, 10, [3, 0.4, 0.3], 0.9); G.vfx.ring(_a, 0.3, 5, [3, 1.6, 1.4], 0.5); G.vfx.burst(_b.set(this.pos.x, st.groundY + 1.2, this.pos.z), 70, { speed: 10, color: [2.8, 0.4, 0.3], grav: 0, life: 0.9 });
      G.audio.sfx('bigExplode', 0.6); G.cam.shake(0.9); G.post.u.uFlash.value.set(1, 0.2, 0.2, 0.3);
      if (this.dist() < 5.5) { const a = this.dirP(); p.vel.set(Math.sin(a) * 11, 0, Math.cos(a) * 11); }   // it only pushes her back
      G.hud.toast('終幕 — 皆既蝕');
    }
    if (this.t >= 2.7) { this.hittable = true; this.startSig7(); }
  }
  startSig7() {
    const G = this.G;
    this.sigCD = 42 / (G.diff.aggro || 1); this.dmgMul = 0.3;
    G.hud.toast('終伝・蝕ノ太刀 — 七連'); G.audio.sfx('ultStart', 0.6, 0.8);
    this.startString('shichi', { sig: true });
  }
  endSig() {
    if (this.duel) {
      const n = this.sigN, need = this.duel.id === 'mikage' ? 5 : Math.ceil(this.duel.signature.length * 0.7);
      this.str = null; this.sig = false; this.dmgMul = 1;
      if (n >= need) { this.G.hud.toast(`${n}連弾き — 体勢崩し`); this.poise = 0; this.breakPoise(); }
      else { this.G.hud.toast('追の太刀 — 赤い予兆を回避'); this.startString([['red', 1.0], ['a3', 0.82]]); }
      return;
    }
    const G = this.G, n = this.sigN;
    this.str = null; this.sig = false; this.dmgMul = 1;
    if (n >= 5) { G.hud.say('ミカゲ', n >= 7 ? '七つとも……！ ——見事よ、カグヤ。' : '……読まれた、のね。', 2.6); this.poise = 0; this.breakPoise(); return; }
    this.set('sigEnd'); this.anim.play('a5', { blend: 0.1, force: true, speed: 0.4 }); G.audio.sfx('laserCharge', 0.7);
    this.teleBig = G.stage.addTele(this.pos.x, this.pos.z, 5.6); this.teles.push(this.teleBig);
  }
  // ---- mid-fight blade lock: mash to win, then her mask breaks and the eclipse deepens
  startClash() {
    const G = this.G;
    this.clearAttack(); this.broken = 0; this.str = null; this.sig = false; this.dmgMul = 1; this.set('clash'); this.vel.set(0, 0, 0);
    G.flow.run(this.clashSeq());
  }
  *clashSeq() {
    const G = this.G, p = G.player, hud = G.hud, cam = G.cam, st = G.stage;
    G.cinematic = true; p.control = false; p.invuln = 99; hud.bars(true); G.projectiles.length = 0; this.blades.length = 0;
    // bring both to the centre line, face to face
    const ax = (p.pos.x + this.pos.x) / 2, az = (p.pos.z + this.pos.z) / 2;
    let dir = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
    const d0 = Math.hypot(ax - st.cx, az - st.cz); const cxx = d0 > st.arena - 4 ? st.cx + (ax - st.cx) / d0 * (st.arena - 4) : ax, czz = d0 > st.arena - 4 ? st.cz + (az - st.cz) / d0 * (st.arena - 4) : az;
    p.setState('ult'); p.h.spawnGhost(0.4); this.h.spawnGhost(0.4, [1.6, 0.5, 0.4]);
    p.place(cxx - Math.sin(dir) * 0.78, czz - Math.cos(dir) * 0.78, dir);
    this.pos.set(cxx + Math.sin(dir) * 0.78, st.groundY, czz + Math.cos(dir) * 0.78); this.yaw = dir + Math.PI; this.sync(0); this.h.resetSoft(); this.trail.clear(); p.trail.clear();
    p.anim.play('guard', { blend: 0.0, force: true }); this.anim.play('guard', { blend: 0.0, force: true });
    p.h.setExpression(FACE.shout); p.exprLock = 99;
    G.audio.sfx('parry'); G.audio.duck(0.2); cam.shake(0.6); G.post.u.uImpact.value = 1; G.impactT = 0.07;
    const sideX = Math.cos(dir), sideZ = -Math.sin(dir);
    cam.play((t) => { const k = Math.min(1, t / 3.5); const a = 0.25 * Math.sin(t * 0.7); return { pos: [cxx + sideX * (2.5 - k * 0.5) + Math.sin(dir) * a, st.groundY + 1.25, czz + sideZ * (2.5 - k * 0.5) + Math.cos(dir) * a], tgt: [cxx, st.groundY + 1.3, czz], fov: 38, roll: 0.04 * Math.sin(t * 9) * (1 - k) }; });
    hud.say('ミカゲ', '……その剣、誰のために振るうの。', 2.4);
    yield 0.9;
    let gauge = 0.35, t = 0, won = false;
    while (true) {
      const dt = yield null; t += dt;
      if (G.input.b.attack.pressed) { gauge += 0.085; G.audio.sfx('clash', 0.35, 1 + gauge * 0.6); cam.shake(0.12); }
      gauge -= dt * (0.16 + t * 0.012);
      gauge = Math.max(0, Math.min(1, gauge));
      hud.prompt(true, gauge, G.input.touch ? '鍔迫り合い —「斬」連打！' : '鍔迫り合い — 連打！');
      // sparks where the blades cross
      p.h.bladeWorld(_a, _b); _c.copy(_a).lerp(_b, 0.45); this.h.bladeWorld(_a, _b); _c.lerp(_d.copy(_a).lerp(_b, 0.45), 0.5);
      if (Math.random() < dt * 50) G.vfx.sparks(_c, UP, 2, { speed: 6, spread: 1.2, color: [2.8, 2.2, 1.4], size: 0.06 });
      if (Math.random() < dt * 8) G.vfx.flare(_c, 0.9 + gauge, [2.6, 2.0, 2.4], 0.08);
      const lean = (gauge - 0.5) * 0.3;
      p.anim.add.fill(0); this.anim.add.fill(0);
      p.anim.add[0 + 2] = lean; this.anim.add[0 + 2] = -lean;
      if (gauge >= 1) { won = true; break; }
      if (t > 7 && gauge <= 0.02) break;
      if (t > 14) { won = gauge > 0.4; break; }
    }
    hud.prompt(false); p.anim.add.fill(0); this.anim.add.fill(0);
    G.post.u.uImpact.value = 1; G.impactT = 0.1; G.post.u.uFlash.value.set(1, 1, 1, 0.8); cam.shake(1); G.audio.sfx('parry'); G.audio.sfx('break');
    G.vfx.burst(_c, 50, { speed: 12, color: [2.8, 2.2, 1.6] }); G.vfx.ring(_c, 0.3, 4, [2.8, 2.2, 2.0], 0.4, false, _a.set(sideX, 0, sideZ));
    if (!won) { p.hp = Math.max(1, p.hp - 140); p.syncHud(); hud.say('イナバ', '押し負けた……！ でも、仮面に亀裂が！', 2.6); }
    // she is thrown back; the mask breaks
    const bx = this.pos.x + Math.sin(dir) * 4.5, bz = this.pos.z + Math.cos(dir) * 4.5;
    this.h.spawnGhost(0.4, [1.6, 0.5, 0.4]);
    const ddx = bx - this.pos.x, ddz = bz - this.pos.z; this.pos.x = bx; this.pos.z = bz; this.h.shiftSoft(ddx, 0, ddz);
    this.anim.play('hit', { blend: 0.05, force: true }); p.anim.play(won ? 'parry' : 'hit', { blend: 0.05, force: true });
    yield 0.5;
    this.anim.play('death', { blend: 0.2, force: true, speed: 2.2 });
    cam.play((tt) => { const k = Math.min(1, tt / 2.4); return { pos: [bx - Math.sin(dir) * (2.4 - k * 0.5) + sideX * 0.7, st.groundY + 1.0 + k * 0.2, bz - Math.cos(dir) * (2.4 - k * 0.5) + sideZ * 0.7], tgt: [bx, st.groundY + 1.05, bz], fov: 32 }; });
    yield 0.8;
    if (this.h.mask) { this.h.mask.visible = false; this.h.hairCap.set.uniforms.uBrowThru.value = 0.6; this.h.rig.b('head').getWorldPosition(_a); _a.y += 0.1; G.vfx.burst(_a, 26, { speed: 5, color: [2.6, 2.4, 2.8], size: 0.06 }); G.vfx.flare(_a, 1.6, [2.8, 2.6, 3.0], 0.14); G.audio.sfx('clash', 0.9, 1.5); }
    this.h.setExpression(FACE.hurt);
    yield 0.9;
    hud.say('ミカゲ', '……仮面を。ふふ、やるじゃない。', 2.6);
    this.anim.play('ready', { blend: 0.6, force: true }); this.h.setExpression(FACE.battle);
    yield 2.4;
    // eclipse deepens
    this.phase = 1; this.speed = 5.1; this.hitN = 0;
    hud.say('ミカゲ', 'なら見せてあげる。月読流・奥伝——蝕の剣。', 3.0);
    G.audio.sfx('ultStart', 0.8);
    _a.set(bx, st.groundY + 0.1, bz); G.vfx.ring(_a, 0.5, 9, [3, 0.6, 0.5], 0.9); G.vfx.burst(_a.setY(st.groundY + 1), 60, { speed: 9, color: [2.8, 0.7, 0.5], grav: 0, life: 0.9 });
    let e = 0.5; let tt2 = 0;
    while (tt2 < 2.2) { const dt = yield null; tt2 += dt; e = Math.min(1, 0.5 + tt2 / 2.2 * 0.28); if (st.setEclipse) st.setEclipse(e); }
    hud.toast('第二幕 — 蝕');
    hud.bars(false); cam.stopCine(); cam.snapBehind(p.dirTo(this.pos)); G.cinematic = false; p.control = true; p.invuln = 1.0; p.exprLock = 0; p.setState('idle'); p.anim.play('ready', { blend: 0.2 });
    G.audio.duck(0.42);
    this.poise = this.maxPoise; this.set('idle'); this.cool = 1.0; this.blockCD = 1.0; this.summonCD = 12;
    hud.say('イナバ', '剣速が上がってます！ 赤い予兆は受けられません、避けて！', 3.6);
  }
  // (the endless night) no scene: a shade of her that the eclipse threw — it falls, and is gone in light
  *phantomOut() {
    const G = this.G;
    G.projectiles.length = 0; this.blades.length = 0;
    G.post.u.uImpact.value = 1; G.impactT = 0.12; G.audio.sfx('break', 0.8); G.cam.shake(0.9);
    this.anim.play('death', { blend: 0.1, force: true, speed: 0.9 }); this.h.setExpression(FACE.hurt); this.h.bladeTarget = 0; this.reg.setForm(0);
    yield 1.3;
    this.h.spawnGhost(0.9, [1.6, 0.5, 0.4], 1.3); G.audio.sfx('teleport', 0.9);
    _a.set(this.pos.x, this.pos.y + 1.0, this.pos.z);
    G.vfx.burst(_a, 34, { speed: 6, color: [3, 1.2, 0.7], grav: 0, life: 0.7 }); G.vfx.flare(_a, 2.8, [3, 1.2, 0.7], 0.18);
    G.vfx.ring(_a.setY(this.pos.y + 0.08), 0.3, 2.8, [3, 1.2, 0.7], 0.45);
    this.remove = true;
  }
  *deathScene(flow) {
    const G = this.G, p = G.player, hud = G.hud, cam = G.cam, st = G.stage;
    G.cinematic = true; p.control = false; p.invuln = 99; hud.bars(true); G.projectiles.length = 0; this.blades.length = 0;
    G.slowMo(0.15, 1.6); G.post.u.uImpact.value = 1; G.impactT = 0.12; G.audio.sfx('ultEnd', 0.8); cam.shake(1);
    this.anim.play('death', { blend: 0.1, force: true, speed: 0.8 }); this.h.setExpression(FACE.hurt); this.h.bladeTarget = 0; this.reg.setForm(0);
    const bx = this.pos.x, bz = this.pos.z, dir = Math.atan2(p.pos.x - bx, p.pos.z - bz);
    cam.play((t) => { const k = Math.min(1, t / 4); const a = dir + 0.9 - k * 0.5; return { pos: [bx + Math.sin(a) * (3.2 - k * 0.6), st.groundY + 0.9, bz + Math.cos(a) * (3.2 - k * 0.6)], tgt: [bx, st.groundY + 0.85, bz], fov: 34 }; });
    p.setState('ult'); p.anim.play('ready', { blend: 0.3 });
    yield 2.4;
    hud.say('ミカゲ', '……あの面は、帝の枷。割ってみせたのは、あなたが初めてよ。', 3.8);
    yield 4.0;
    hud.say('ミカゲ', '強くなったわね、カグヤ。', 2.8);
    yield 3.0;
    hud.say('ミカゲ', '行きなさい。帝の玉座は、この柱のてっぺん。——月は、まだ斬れる。', 4.2);
    let e = 1, t = 0;
    while (t < 4.2) { const dt = yield null; t += dt; e = Math.max(0, 1 - t / 4); if (st.setEclipse) st.setEclipse(e); }
    p.anim.play('victory', { blend: 0.3, force: true }); p.h.setExpression(FACE.soft); p.exprLock = 99;
    const yy = p.yaw;
    cam.play((tt) => { const k = Math.min(1, tt / 4.5); const a = yy + 0.7 - k * 0.5; return { pos: [p.pos.x + Math.sin(a) * (3.3 - k * 0.8), st.groundY + 1.2 + k * 0.15, p.pos.z + Math.cos(a) * (3.3 - k * 0.8)], tgt: [p.pos.x, st.groundY + 1.32, p.pos.z], fov: 35 }; });
    G.audio.music('calm');
    hud.say('カグヤ', '……ええ。見ていて、姉さま。', 3.0);
    yield 1.1; p.h.bladeTarget = 0;
    yield 2.6;
    hud.say('イナバ', '天頂まであと少しです、カグヤ様。——夜明けまでに、月を取り返しましょう！', 4.0);
    yield 4.2;
    p.h.setExpression(FACE.smile);
    yield 1.2;
    p.exprLock = 0; p.invuln = 0;
    this.remove = true;
  }
  dispose() { this.art?.dispose?.();if(this.dragon){this.dragon.dispose();this.dragon=null;this.dragonActive=false;} this.forms?.dispose(); this.hazards?.dispose(); this.h.dispose(); if (this.reg) this.reg.dispose(); this.G.scene.remove(this.trail.mesh); const i = this.G.vfx.trails.indexOf(this.trail); if (i >= 0) this.G.vfx.trails.splice(i, 1); this.clearAttack(); }
}
