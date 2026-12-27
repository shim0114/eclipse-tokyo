// 月下演武: has the move of this step been learnt, and if not, what then?
//
// Each of the five steps (moon_run.js) asks for one move, and has a moon at the top of the screen. The moon is lit by the move, at
// the instant it is made — not by the win:
//   一ノ段  three cuts of hers have landed        二ノ段  the guard machine's cut is parried
//   三ノ段  a bullet is parried                   四ノ段  the hammer comes down on the spot she has just dodged away from
//   五ノ段  the real fight is won
//
// If the fight is over and its moon is still dark, or if she fell, nothing is written on the screen. Time runs backwards before the
// player's eyes (moon_rewind.js): the machine gets up again, and the same fight begins again from where it stood.
//
// The longer a move takes to come, the more the world helps with it: first its decisive moment goes by slowly, then the world stops
// there and waits for the press.
import { PARRY_LEAD } from './enemies.js';
import { Tape } from './moon_rewind.js';
import { FACE } from '../char/face_tex.js';

const CUT = 0, PARRY = 1, SHOT = 2, DODGE = 3, REAL = 4, STEPS = 5;
const SLAM = 1.24, DISC = 3;                              // the hammer's red circle: seconds until it comes down, and its radius (enemy_heavy.js)
const MOON = [1.5, 1.35, 2.3], WANE = [.62, .58, 1.05];

export class MoonLessons {
  constructor(run) {
    this.run = run; this.sk = run.sk; this.G = run.G; this.tape = new Tape(this.G); this.done = []; this.turning = this.held = this.before = null;
    const row = this.moons = document.createElement('div'); row.id = 'tide-moons'; row.hidden = true; row.setAttribute('aria-hidden', 'true');
    this.discs = Array.from({ length: STEPS }, () => row.appendChild(document.createElement('i')));
    this.G.hud.el.appendChild(row);
  }
  // from: the wave the course begins with (more than 0: Mikage is fought again, the steps are not asked for twice)
  start(from = 0) {
    this.done = this.discs.map((_, i) => i < from); this.turning = this.held = null;
    this.moons.hidden = false; this.moons.classList.toggle('full', false); this.light(from);
  }
  close() { this.free(); this.turning = null; this.tape.clear(); this.moons.hidden = true; }
  // a wave begins: what a fight begun again will go back to
  wave() {
    const { G, sk } = this, p = G.player, base = sk.baseStats, n = sk.waveIndex;
    this.before = { elapsed: sk.elapsed, ult: p.ult, kills: G.stats?.kills || 0, stats: { ...p.stats }, hits: p.stats.hitsTaken - base.hitsTaken, parries: p.stats.parry - base.parry };
    this.miss = this.again = 0; this.moons.classList.toggle('full', n >= STEPS); this.light(n); this.fresh();
  }
  // a try at it begins
  fresh() {
    this.rolling = this.wasCut = this.dodged = this.eased = this.stopped = this.aimed = false; this.cuts = 0; this.lit = null; this.parries = this.G.player.stats.parry;
    this.tape.clear(); this.run.fresh(this.again);
  }

  // ------------------------------------------------------------------ the moons
  // n: the step she is at. trying: its moon begins to fill, and does not
  light(n, trying = false) { this.discs.forEach((m, i) => { m.classList.toggle('lit', !!this.done[i]); m.classList.toggle('now', i === n && !this.done[i]); m.classList.toggle('try', trying && i === n); }); }
  learn() {
    const G = this.G, n = this.sk.waveIndex; this.done[n] = true; this.light(n); this.ease(false);
    G.audio.sfx('feat', .8); G.hud.toast('会得');
    const at = G.player.pos.clone(); at.y += .06; G.vfx.ring(at, .4, 3.4, MOON, .55); at.y += 1.1; G.vfx.burst(at, 18, { speed: 4, color: MOON, grav: -1, life: .7 });
  }

  // ------------------------------------------------------------------ every frame of a step
  // → true while the frame is not the fight's: time is running back, or the world waits for the press
  frame(raw) {
    const { sk } = this, n = sk.waveIndex; if (n >= STEPS) return false;
    if (this.turning) { if (!this.turning.next(raw).done) return true; this.turning = null; }
    if (this.held && this.hold(raw)) return true;
    this.roll(raw);
    if (!this.done[n] && sk.waveEnemies.length) this.watch(sk.waveEnemies[0], n);
    return !!this.turning;
  }
  // the tape begins once the first machines of the step stand there
  roll(raw) {
    const { G, sk } = this;
    if (!this.rolling) {
      if (sk.waveClock < Math.max(...sk.plan.map((q) => q.at < 1 ? q.at : 0)) + .9) return;
      this.rolling = true; this.tape.clear();
    }
    if (!G.flow.ultActive) this.tape.note(raw, sk.waveEnemies, sk.elapsed, sk.waveClock);
  }
  // Has the move been made? And when a chance for it has gone by: how is she to be helped with the next?
  watch(e, n) {
    const G = this.G, p = G.player;
    if (n === CUT) {
      const landed = p.state === 'attack' && p.connected; if (landed && !this.wasCut) this.cuts++; this.wasCut = landed;
      if (this.cuts >= 3) this.learn();
      return;
    }
    if (n === REAL) return;
    // the blow on its way: from its glint (the hammer: from its red circle) until it has landed
    const coming = n === PARRY ? e.cueFired && (e.state === 'wind' || (e.state === 'strike' && !e.hitDone)) : n === SHOT ? e.state === 'fire' && e.lit : e.state === 'slamWind' || e.state === 'slam';
    if (coming && this.lit === null) { this.lit = G.time - (G.dt || 0); this.dodged = false; }
    if (n === DODGE && coming && p.state === 'dodge') this.dodged = true;
    if (n === DODGE ? e.state === 'stuck' && e.stuckT > 1 && this.dodged : p.stats.parry > this.parries) { this.learn(); return; }
    if (this.lit !== null && !coming && !p.lateHit && !(n === SHOT && G.projectiles.some((b) => !b.dead && b.shooter === e))) {
      this.lit = null; this.eased = this.stopped = false; this.ease(false); this.miss++;
      // Nothing gets through its barrier but its own shot, so this fight cannot be won without the lesson: it is the volley that is taken back.
      if (n === SHOT) { this.turning = this.turn('volley'); return; }
    }
    if (n === SHOT) { if (e.state === 'aim' && !this.aimed) this.tape.clear(); this.aimed = e.state === 'aim' || e.state === 'fire'; }      // (…to where it took aim)
    if (!coming) return;
    const left = n !== DODGE ? PARRY_LEAD - (G.time - this.lit) : (e.state === 'slam' ? .14 : SLAM) - e.t, help = n === SHOT ? this.miss : this.miss >> 1;
    if (help === 1 && !this.eased && left <= PARRY_LEAD + .01) { this.eased = true; this.ease(true, left); }
    if (help >= 2 && !this.stopped && left <= (n === DODGE ? .19 : .1) && left > -.03 && this.ready(e, n)) {
      this.stopped = true; this.held = { action: n === DODGE ? 'dodge' : 'guard', t: 0 };
      G.worldFreeze = G.playerFrozen = true; G.audio.sfx('warn', .6, 1.5);
    }
  }
  // could she make the move now, and is she not making it already?
  ready(e, n) {
    const G = this.G, p = G.player; if (p.dead || !p.control || p.invuln > .1) return false;
    if (n === DODGE) return p.state !== 'dodge' && p.state !== 'hit' && p.dodgeCD <= 0 && Math.hypot(p.pos.x - e.spot.x, p.pos.z - e.spot.z) < DISC;
    return p.canGuard() && p.state !== 'guard' && !G.input.b.guard.down;
  }
  // The decisive moment goes by slowly, for her as much as for the machine (main.js, evenSlow): it is the real timing, only wider.
  ease(on, left = 0) { const G = this.G; if (on) { G.timeScale = .5; G.slowMo(.4, left / .4 + .06); } G.evenSlow = on; }
  // the world stands still until she presses
  hold(raw) {
    const G = this.G, h = this.held, fade = G.post.u.uFade.value; h.t += raw;
    if (G.input.b[h.action].pressed || h.t > 12 || G.player.dead) { this.held = null; G.worldFreeze = G.playerFrozen = false; fade.w = 0; return false; }
    fade.set(.03, 0, .1, Math.min(.34, fade.w + raw * 2.4));
    if (h.action === 'dodge') this.run.hint('dodge', '今！　円の外へ回避', true); else this.run.hint('parry', '今、パリィ！', true);
    return true;
  }

  // ------------------------------------------------------------------ the end of a fight
  // everyone is down. → may the course go on?
  cleared() {
    const n = this.sk.waveIndex, p = this.G.player; if (n === REAL && !this.done[n]) this.learn();
    if (this.done[n]) { p.invuln = Math.max(p.invuln || 0, 1.5); return true; }
    this.turning = this.turn('beaten'); return false;
  }
  // she is down. → true: time will see to it (the bout with Mikage can be lost, a step cannot)
  fell(raw) {
    if (this.sk.waveIndex >= STEPS) return false;
    if (!this.turning) { this.held = null; this.turning = this.turn('fell'); }
    if (this.turning.next(raw).done) this.turning = null;
    return true;
  }
  // Time turned back to where this try began. how: 'beaten' (won without the move), 'fell' (she did), 'volley' (no shot of it was sent home)
  *turn(how) {
    const { G, sk, tape } = this, p = G.player, n = sk.waveIndex, volley = how === 'volley';
    // What happened is seen to its end first. The moon of this step begins to fill, and does not.
    this.run.hide(); this.ease(false);
    if (how === 'beaten') { this.light(n, true); G.audio.sfx('glint', .5, .7); }
    for (let t = 0, end = volley ? .3 : how === 'fell' ? .8 : .7; t < end;) { const raw = yield; t += raw; if (tape.film.length) tape.note(raw, sk.waveEnemies, sk.elapsed, sk.waveClock); }
    if (tape.film.length < 2) tape.note(9, sk.waveEnemies, sk.elapsed, sk.waveClock);
    // Everything lets go. (The slow clock takes the colour out of the picture and bends the music down: main.js, audio.js.)
    G.still = G.worldFreeze = G.playerFrozen = true; G.slowMo(.35, 9);
    p.control = p.dead = false; p.clearInputs(); p.lateHit = null; p.twinQ.length = 0; p.update = () => {};
    G.projectiles.length = 0; G.stage.clearTele?.(); G.hud.breakCombo(); this.light(n);
    G.audio.back('kill', .8); G.audio.back('swingHeavy', .9, .8); G.audio.back('koto', .8);
    const cast = sk.waveEnemies.map((e) => {
      if (!e.alive || e.remove) { const i = G.enemies.indexOf(e); e.dispose(); if (i >= 0) G.enemies.splice(i, 1); e = this.run.spawn(e.q); e.model.setDissolve(1); }
      e.cancelBlow(); e.clearTeles(); e.dropToken(); if (e.rings) e.rings.length = 0;
      e.model.setCharge(0); e.vel.set(0, 0, 0); e.broken = 0; e.hittable = false; e.update = () => {}; return e;
    });
    sk.waveEnemies = cast; p.target = cast[0]; cast[0].targetable = true;      // (its bar is in the picture, and fills again)
    const back = tape.back(cast, (clock) => { sk.elapsed = clock; sk.updateObjective(); }); back.next();
    for (let step = null, ring = 0; !step?.done;) {
      const raw = yield;
      if ((ring -= raw) <= 0) { ring = .2; const at = p.pos.clone(); at.y += .06; const r = G.vfx.ring(at, 6.4, .5, WANE, .42); if (r) r.lin = true; }      // (rings that close in on her instead of running out)
      step = back.next(raw);
    }
    // As it was.
    const first = tape.film[0], S = this.before; sk.elapsed = first.clock; sk.waveClock = first.wave; sk.arrivalPaused = false;
    for (const q of sk.plan) q.spawned = q.at <= first.wave;
    sk.waveEnemies = cast.filter((e) => { if (e.q.spawned) return true; e.dispose(); G.enemies.splice(G.enemies.indexOf(e), 1); return false; });
    Object.assign(p.stats, S.stats); if (G.stats) G.stats.kills = S.kills; this.again++; if (!volley) this.miss = Math.max(this.miss, this.again * 2);
    this.free(); p.reset(); p.combat = true; p.ult = S.ult; p.skillCD = 0; p.invuln = .4; p.h.bladeTarget = 1; p.h.setExpression(FACE.battle);
    p.trail.clear(); p.trail2.clear(); p.anim.play('ready', { blend: .22, force: true }); p.syncHud();
    G.tokens.melee = G.tokens.ranged = 0; G.dir.reset();
    for (const e of sk.waveEnemies) {
      e.hp = e.maxHp; e.poise = e.maxPoise; e.model.setDissolve(0); e.model.blob.visible = true; e.hittable = e.targetable = true; e.set('chase'); e.anim.play(e.idleClip, { blend: .2, force: true });
      if (volley) e.cool = .35;
      const at = e.pos.clone(); at.y += .06; G.vfx.ring(at, 2.2, .7, e.glow, .4);
    }
    G.slowT = 0; this.fresh(); this.light(n); G.audio.sfx('glint', .6, .8); sk.updateObjective();
  }
  // whatever was held is given back
  free() {
    const G = this.G; this.held = null; if (!G.still && !G.worldFreeze && !G.evenSlow) return;
    G.still = G.evenSlow = G.worldFreeze = G.playerFrozen = false; G.post.u.uFade.value.w = 0; delete G.player.update;
    for (const e of G.enemies) if (Object.hasOwn(e, 'update')) delete e.update;
  }
}
