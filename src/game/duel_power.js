// Dedicated duel arts. The original Mikage encounter never instantiates these.
// White strokes use Enemy.cueBlow's clock; red fields lock their position when
// their warning appears. Neither phase speed nor frame rate shortens a warning.
import { PARRY_LEAD } from './enemies.js';
import { DuelSpectacle } from './duel_spectacle.js';
import { Tactics, vary, feint } from './duel_tactics.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const diffAngle = (a, b) => ((a - b + Math.PI) % TAU + TAU) % TAU - Math.PI;
const POWER = [1.9, .14, 1.50], STAR = [2.1, 1.85, 1.15];

// Nagi (dress, then armour) and Astraea: what each answers with, and what makes her reach for it (duel_tactics.js).
const POWER_MOVES = [
  { name: 'cleave', w: 1, near: 7 },
  { name: 'chain', w: (t) => .8 + .4 * t.turtle, near: 7 },
  { name: 'rupture', w: (t) => .55 + 1.1 * t.distant, far: 3.5 },
  { name: 'rampage', w: (t) => .5 + .6 * t.distant + .4 * t.evasive, phase: 1 },
  { name: 'shoulderCharge', w: (t) => .3 + 1.2 * t.distant + .6 * t.evasive, far: 3, cd: 6, say: (t) => t.distant > .6 && '逃げても、届く。' },
  { name: 'quakeRing', w: (t) => .3 + 1.5 * t.hugging + .5 * t.aggressive, near: 4.5, cd: 6, say: (t) => t.hugging > .55 && '近いね。' },
  { name: 'armoredAdvance', w: (t) => .3 + 1.5 * t.aggressive, phase: 1, cd: 9, say: (t) => t.aggressive > .55 && '来なよ。受けてあげる。' },
  { name: 'fanWaves', w: (t) => .25 + 1.0 * t.distant + .8 * t.evasive, far: 4, cd: 7 },
];
const ASTRAL_MOVES = [
  { name: 'cuts', w: 1, near: 8 },
  { name: 'warpCuts', w: (t) => .8 + .6 * t.distant },
  { name: 'wingWaves', w: (t) => .45 + .7 * t.hugging, cd: 8 },
  { name: 'timeFold', w: (t) => .55 + .6 * t.evasive, cd: 7 },
  { name: 'meridian', w: (t) => .4 + .8 * t.distant, phase: 1, cd: 8 },
  { name: 'starfall', w: (t) => .4 + 1.3 * t.evasive + .4 * t.turtle, cd: 7, say: (t) => t.evasive > .5 && '避けた先も、私の時間です。' },
  // (heldStars — 天律・時留めの星 — is no longer chosen: no knight of the duels throws orbs now. The method stays, unused.)
  { name: 'blinkAssault', w: (t) => .5 + 1.0 * t.turtle + .6 * t.aggressive, cd: 4, say: (t) => t.turtle > .6 && '守りの外から、参ります。' },
  { name: 'judgementStance', w: (t) => .3 + 1.6 * t.aggressive, near: 7, cd: 9, say: (t) => t.aggressive > .55 && 'その一太刀、裁きましょう。' },
];

// A small shared stroke controller, not a copy of Mikage's combos. It owns only
// its art* states; base physics, poise breaks, death and normal recovery continue.
export class MeasuredArt {
  constructor(boss, hazards, prefix, color) {
    this.b = boss; this.hazards = hazards; this.prefix = prefix; this.color = color;
    this.active = null; this.step = null; this.sequence = null; this.swinging = false;
    this.serial = 0; this.generation = 0; this.clock = 0; this.dangerUntil = 0;
    this.parried = new Set(); this.impact = null; this.disposed = false;
    this.tactics = new Tactics(this);
  }
  get phase() { return clamp(this.b.phase || 0, 0, 2); }
  // a clip in which no blade is aimed: her guard, and the ways she acts a recovery out
  calmClip(name) { return name === this.readyClip || name === this.reelClip || !!this.recoverClips?.includes(name); }
  damage(value) { return value * (this.b.duel?.damage || 1); }
  custom() { return this.b.state.startsWith(this.prefix); }
  point(x = this.b.pos.x, z = this.b.pos.z, y = .08) { return V(x, this.b.pos.y + y, z); }
  sound(name, volume = .7, pitch = 1) { this.b.G.audio.sfx(name, volume, pitch); }
  announce(label) { this.b.G.hud.toast(label); this.sound('warn', .65, .85); }
  play(clip, speed = 1, blend = .1) { this.b.anim.play(clip, { speed, blend, force: true }); }
  event(delay, fn) {
    const generation = this.generation;
    this.hazards.schedule(delay, () => {
      if (!this.disposed && generation === this.generation && this.b.alive && this.b.broken <= 0) fn();
    });
  }
  field(options) {
    const f = this.hazards.addField(options);
    if (f) this.dangerUntil = Math.max(this.dangerUntil, this.clock + f.delay + f.duration);
    return f;
  }
  reset(clearFields = true) {
    this.generation++; this.active = null; this.step = null; this.sequence = null; this.current = null;
    if (this.b.G.stage) this.b.pos.y = this.b.G.stage.groundY || 0;
    this.impact = null; this.parried.clear(); this.swinging = false; this.b.cancelBlow();
    this.b.str = null; this.b.sig = false; this.b.dmgMul = 1;
    // A few-frame late-parry grace belongs to this strike, too. Leaving the
    // art must not let that queued Player hit resolve after a phase or result.
    const player=this.b.G.player;
    if(player?.lateHit?.o?.owner===this.b)player.lateHit=null;
    if (clearFields) { this.hazards.clear(); this.dangerUntil = this.clock; }
    this.spectacle?.clear();this.b.G.stage.setDuelLaw?.(null);
  }
  begin(kind, label, keep = false) {
    this.reset(!keep); this.active = { kind, age: 0 };
    this.b.hitN = 0; this.b.nAtk++; this.b.vel.multiplyScalar(.15);
    if (label) this.announce(label);
  }
  finish(seconds = 1.6, rewarded = false) {
    const b = this.b;
    this.active = null; this.step = null; this.sequence = null; this.swinging = false; this.current = null;
    if (b.G.stage) b.pos.y = b.G.stage.groundY || 0;
    b.cancelBlow(); b.str = null; b.sig = false; b.dmgMul = 1; b.hitN = 0;
    b.vel.multiplyScalar(.15);
    if (this.away) { this.breakOff(seconds, rewarded); return; }
    b.toRecover(seconds, true); b.blockCD = Math.max(b.blockCD, seconds);
    // The opening is acted, not stood through: her guard comes down as it begins and is whole again before it ends (the
    // clip is one second long and is played across the recovery, whatever its length). Turned on her last cut, she reels
    // in her own stance. Either way she breathes for what the string cost her (duel_presence.js).
    // (she has more than one way of doing it and takes them in turn; a recovery too short to act is only the guard coming back)
    // The last part of every recovery is STILL: she is back in her guard and holds it, the blade at rest, before the next
    // string begins. A wind-up is read by its beginning — the first movement out of stillness — and when the acted recovery
    // ran to the very end, that beginning was one movement among others (the blade was moving through all of her openings;
    // measured, tools: parry_probe).
    // How long her sword may be out of her guard is her school's (actRecover / actReel, seconds; none: the whole of it):
    // the acting is played in that time and she holds her stance for the rest of the opening, which is as long as it was.
    let clip = rewarded ? this.reelClip : null;
    const ways = this.recoverClips, still = clamp(seconds * .3, .32, .55);
    if (!rewarded && ways && seconds >= .95) { this.recoverN = ((this.recoverN ?? Math.floor(Math.random() * ways.length)) + 1) % ways.length; clip = ways[this.recoverN]; }
    const act = Math.min(seconds - still, (rewarded ? this.actReel : this.actRecover) || 9);
    if (clip) this.play(clip, 1 / Math.max(.3, act), rewarded ? .05 : .16);
    else this.play(rewarded && !this.reelClip ? 'hit' : (this.readyClip || 'ready'), 1, this.readyBlend || .12);
    b.presence?.spent(rewarded ? 1.2 : clamp(seconds / 1.7, .45, 1.1));
    this.spectacle?.clear();this.b.G.stage.setDuelLaw?.(null);
  }
  // ---- No opening but the broken posture (Tsubaki, Shizuru, Nagi: `away`). The end of a string leaves nothing to walk
  // into: she is in her guard at once, or she is gone — a leap back out of reach (Tsubaki, Nagi), a step through the water
  // (Shizuru) — and she is able to attack from where she lands. She always goes when what ended the string was earned
  // (her last cut turned, her stance taken from behind, her own crystal returned); otherwise now and then.
  // What was earned is paid in posture instead of in time: `pay` for each second the opening used to last, on top of what
  // the parry itself costs her. A string turned cut for cut therefore breaks a knight of Tsubaki's poise outright — and the
  // broken posture is the opening. (pay is set so that the duel takes a player who answers four glints in five about as
  // long as it did with the openings: measured, tools pace_probe.)
  // away: { dist, time, height, chance (of going after a string nobody answered), cool (seconds before she may attack),
  //         pay, blink (no leap: she is simply there), heavy (the floor feels her land) }
  breakOff(seconds, rewarded) {
    const b = this.b, w = this.away;
    this.spectacle?.clear(); b.G.stage.setDuelLaw?.(null);
    if (rewarded) { b.poise -= seconds * (w.pay || 30); if (b.poise <= 0) { b.breakPoise(); return; } }
    b.presence?.spent(rewarded ? .9 : clamp(seconds / 1.7, .4, .9));
    if ((rewarded || Math.random() < w.chance) && this.breakAway()) return;
    this.toGuard(rewarded ? w.cool : clamp(seconds * .55, .45, .8));
  }
  toGuard(cool) {
    const b = this.b; b.set('idle'); b.recOpen = false; b.cool = cool; b.blockCD = 0;
    this.play(this.readyClip || 'ready', 1, this.readyBlend || .14);
  }
  breakAway() {
    const b = this.b, w = this.away, st = b.G.stage, p = b.G.player.pos, lim = st.arena - 1.3, back = b.dirP() + Math.PI, s = this.side || 1;
    // straight back and a little aside; with the wall behind her, along it
    let best = null;
    for (const off of [.3 * s, -.3 * s, 1.0 * s, -1.0 * s, 1.7 * s, -1.7 * s]) {
      let x = b.pos.x + Math.sin(back + off) * w.dist, z = b.pos.z + Math.cos(back + off) * w.dist;
      const dx = x - st.cx, dz = z - st.cz, d = Math.hypot(dx, dz); if (d > lim) { x = st.cx + dx / d * lim; z = st.cz + dz / d * lim; }
      const gain = Math.hypot(x - p.x, z - p.z) - b.dist() - Math.abs(off) * .5;
      if (!best || gain > best.gain) best = { x, z, gain };
    }
    if (best.gain < 1.0) return false;      // nowhere to go: she holds her ground, guard up
    if (w.blink) {
      b.blinkTo(best.x, best.z); b.G.vfx.ring(this.point(best.x, best.z, .06), .2, 1.3, this.color, .32);
      this.toGuard(w.cool); return true;
    }
    this.active = { kind: 'away', age: 0, from: [b.pos.x, b.pos.z], to: [best.x, best.z] };
    b.set(this.prefix + 'Away'); this.play(this.readyClip || 'ready', 1, .08); this.sound('dodge', .5, w.heavy ? .8 : 1.25);
    return true;
  }
  run_away(dt) {
    const a = this.active, b = this.b, w = this.away, g = b.G.stage.groundY || 0; a.age += dt;
    const t = Math.min(1, a.age / w.time), e = 1 - (1 - t) * (1 - t);
    b.pos.x = a.from[0] + (a.to[0] - a.from[0]) * e; b.pos.z = a.from[1] + (a.to[1] - a.from[1]) * e;
    b.pos.y = g + w.height * Math.sin(Math.PI * t); b.vel.set(0, 0, 0); b.turn(b.dirP(), 10, dt);
    if (a.ghost === undefined || a.age - a.ghost > .05) { a.ghost = a.age; b.h.spawnGhost(.22, this.color, .3); }
    if (t >= 1) {
      b.pos.y = g; this.active = null;
      b.G.vfx.ring(this.point(b.pos.x, b.pos.z, .06), .2, w.heavy ? 2.2 : 1.4, this.color, .28);
      if (w.heavy) { b.G.cam.shake(.2); this.sound('stomp', .5, 1.15); b.G.vfx.burst(this.point(b.pos.x, b.pos.z, .12), 10, { speed: 2.6, color: [.5, .35, .55], grav: 3 }); }
      this.toGuard(w.cool);
    }
    return true;
  }
  settle(seconds) {
    const wait = Math.max(0, this.dangerUntil - this.clock) + .12;
    if (wait <= .16) { this.finish(seconds); return; }
    this.active = { kind: 'settle', age: 0, wait, recovery: seconds };
    this.step = null; this.swinging = false; this.b.cancelBlow();
    this.b.set(this.prefix + 'Settle'); this.play(this.readyClip || 'ready', 1, .16);
  }
  sequenceStart(steps, label, recovery = 1.6, o = {}) {
    if (!o.exact) {
      steps = vary(steps, 0.15, this.minimumWhiteWind || .5);
      // A player who answers the wind-up instead of the glint meets, now and then, a wind-up that is not a blow.
      const T = this.tactics, bait = Math.max(T.turtle, T.sharp);
      // (not Nagi: a fighter of her weight does not feint — every wind-up of hers is a blow: noFeint)
      if (!this.noFeint && steps.length >= 3 && !steps.some((x) => x.feint) && Math.random() < 0.14 + 0.42 * bait) {
        const at = 1 + Math.floor(Math.random() * (steps.length - 1)), next = steps[at];
        if (!next.red && next.echo === undefined)
          steps.splice(at, 0, feint(this.feintClip || next.clip || 'a3', 0.5 + Math.random() * 0.22,
            { windClip: next.windClip, retreat: (next.lunge || next.burst) && Math.random() < .5 ? .9 : 0 }));
      }
    }
    this.begin('melee', label, o.keep);
    this.sequence = { steps, index: 0, recovery, generation: this.generation };
    this.nextStep();
  }
  nextStep() {
    const b = this.b, seq = this.sequence, spec = seq.steps[seq.index];
    if (spec.warp) this.warpNear(seq.index);
    if (spec.warpTo) { b.blinkTo(spec.warpTo[0], spec.warpTo[1]); b.G.vfx.ring(this.point(spec.warpTo[0], spec.warpTo[1]), .25, 1.2, this.color, .32); }
    if (spec.blink) this.blinkAround();
    const step = this.step = {
      ...spec, age: 0, wind: Math.max(spec.red ? .75 : (this.minimumWhiteWind || .54), spec.wind), swung: false, landed: false,
      last: seq.index === seq.steps.length - 1, serial: ++this.serial, generation: this.generation,
      lungeLeft: spec.lunge || 0, index: seq.index, burstDone: 0, sideDone: 0,
    };
    b.set(this.prefix + 'Wind'); b.yaw = b.dirP() + (spec.aim || 0); this.swinging = false;
    this.play(spec.windClip || this.windClip || 'charge', spec.windSpeed || .8, .09);
    b.G.vfx.flare(this.point(b.pos.x, b.pos.z, 1.25), 1.1, this.color, .2);
    if (step.feint) return;     // the wind-up only: no glint, no warning, no blow
    if (step.wave) {
      const wave = this.hazards.addWave({ x:b.pos.x,z:b.pos.z,yaw:b.yaw,delay:step.wind,
        width:step.width||1.05,length:step.length||18,height:step.height||3.5,speed:step.waveSpeed||18,
        damage:this.damage(step.damage),knock:step.knock||14,tint:step.tint });
      if(wave)this.dangerUntil=Math.max(this.dangerUntil,this.clock+wave.delay+wave.duration+.12);
    } else if (step.red) {
      const forward = Math.min(b.dist(), step.forward || 2.2), x = b.pos.x + Math.sin(b.yaw) * forward, z = b.pos.z + Math.cos(b.yaw) * forward;
      step.target = [x, z];
      this.field({ x, z, r: step.radius || 3, delay: step.wind, duration: .24,
        damage: this.damage(step.damage), knock: step.knock || 14, color: step.color || 0xe15672,
        fxColor: this.color, unblockable: true });
    } else {
      // An actual glint, then a full PARRY_LEAD before this exact callback.
      b.cueBlow(step.wind - PARRY_LEAD, () => this.land(step), PARRY_LEAD);
    }
  }
  land(step) {
    const b = this.b;
    if (this.step !== step || step.generation !== this.generation || !b.alive || b.broken > 0) return;
    step.landed = true;
    this.impact = { artKind: this.prefix, artSerial: step.serial, artGeneration: step.generation, artLast: step.last, lastCut: step.last, artTag: step.tag || '' };
    const from = this.point(b.pos.x, b.pos.z, 1.05);
    const normal = V(0, 1, 0), direction = V(Math.sin(b.yaw), 0, Math.cos(b.yaw));
    b.G.vfx.arc(from, normal, direction, (step.range || 4) * .52, this.color, .27, step.arc || 1.4);
    this.sound(step.sound || (step.red ? 'stomp' : 'swingHeavy'), step.volume || .85, step.pitch || .75);
    b.G.cam.shake(step.shake ?? (step.red ? .5 : .32));
    if (step.leap) { b.pos.y = b.G.stage.groundY || 0; b.G.vfx.ring(this.point(b.pos.x, b.pos.z, .06), .2, 2.2, this.color, .3); b.G.vfx.burst(this.point(b.pos.x, b.pos.z, .2), 18, { speed: 5, color: this.color, grav: 4 }); }
    if (!step.red) {
      const result = b.strike(step.range || 4, step.arc || 1.4, this.damage(step.damage), {
        ...this.impact, knock: step.knock || 10, guardKnock: step.guardKnock || 6, keen: true,
      });
      if (result === 'blocked') this.tactics.note('guarded');
    }
    if (this.step === step) this.afterStroke(step);
  }
  afterStroke() {}
  updateMelee(dt) {
    const b = this.b, step = this.step;
    if (!step) return false;
    step.age += dt;
    // Aim and approach end before the glint. A dodge never gets chased by the
    // already-announced cone, and red floor markers never follow the player.
    if (!step.red && step.age < step.wind - PARRY_LEAD) {
      b.turn(b.dirP(), 5.5, dt);
      if (step.lungeLeft > 0 && b.dist() > 2.1) {
        const distance = Math.min(step.lungeLeft, dt * (step.approachSpeed || 2.8), Math.max(0, b.dist() - (step.stopDistance || 2.1)));
        b.move(b.yaw, distance / Math.max(dt, 1e-5), dt); step.lungeLeft -= distance;
      }
    }
    // A leap: up and over onto where the player stood when the glint came (the landing spot follows her until then).
    if (step.leap && !step.landed) {
      const pl = b.G.player.pos, g = b.G.stage.groundY || 0;
      if (!step.leapFrom) step.leapFrom = [b.pos.x, b.pos.z];
      if (step.age < step.wind - PARRY_LEAD || !step.leapTo) step.leapTo = [pl.x, pl.z];
      const span = Math.max(.1, step.wind - .04), t = Math.min(1, step.age / span), e = t * t * (3 - 2 * t);
      const [fx, fz] = step.leapFrom, dx = step.leapTo[0] - fx, dz = step.leapTo[1] - fz, d = Math.hypot(dx, dz) || 1, stop = Math.min(d, step.stopDistance || 1.6);
      const tx = step.leapTo[0] - dx / d * stop, tz = step.leapTo[1] - dz / d * stop;
      b.pos.x = fx + (tx - fx) * e; b.pos.z = fz + (tz - fz) * e; b.pos.y = g + step.leap * Math.sin(Math.PI * t); b.vel.set(0, 0, 0);
      if (t >= 1) b.pos.y = g;
      if (!step.leapGhost || step.age - step.leapGhost > .09) { step.leapGhost = step.age; b.h.spawnGhost(.2, this.color, .22); }
    }
    // Burst movement is aimed once before the white glint. Speed comes from
    // the snap after the warning, never from deleting the player's warning.
    if(step.burst && step.age>=step.wind-(step.burstTime||.17) && !step.landed){
      if(step.burstDistance===undefined){
        step.burstDistance=Math.min(step.burst,Math.max(0,b.dist()-(step.stopDistance||1.75)));
        step.burstYaw=b.yaw;
      }
      const progress=Math.min(1,Math.max(0,(step.age-step.wind+(step.burstTime||.17))/(step.burstTime||.17)));
      const wanted=step.burstDistance*progress*progress*(3-2*progress),delta=Math.max(0,wanted-step.burstDone);
      if(delta>0)b.move(step.burstYaw,delta/Math.max(dt,1e-5),dt);
      step.burstDone=wanted;
      if(step.ghost&&(!step.ghostAt||step.age-step.ghostAt>.07)){
        step.ghostAt=step.age;b.h.spawnGhost(.24,this.color,.32);
      }
    }
    if(step.side && step.age<step.wind-PARRY_LEAD){
      const wanted=step.side*Math.min(1,step.age/Math.max(.01,step.wind-PARRY_LEAD));
      const delta=wanted-step.sideDone;b.move(b.yaw+Math.PI/2,delta/Math.max(dt,1e-5),dt);step.sideDone=wanted;
    }
    if (step.retreat && step.age < step.wind - (step.feint ? 0.05 : PARRY_LEAD)) {
      const span = Math.max(.01, step.wind - (step.feint ? 0.05 : PARRY_LEAD)), wanted = step.retreat * Math.min(1, step.age / span), delta = wanted - (step.retreatDone || 0);
      b.move(b.yaw + Math.PI, delta / Math.max(dt, 1e-5), dt); step.retreatDone = wanted;
    }
    if (step.feint && !step.still && !step.swung && step.age >= step.wind - .17) { step.swung = true; this.play(step.clip || 'a3', .42, .06); }
    if (step.feint && !step.landed && step.age >= step.wind) step.landed = true;
    if (!step.swung && !step.feint && step.age >= step.wind - (step.hitT || .19)) {
      step.swung = true; this.swinging = true; b.set(this.prefix + 'Swing'); this.play(step.clip || 'a3', step.speed || .86, .045);
    }
    if (step.red && !step.landed && step.age >= step.wind) this.land(step);
    if (this.step !== step) return true; // a parry may have ended or broken the art
    if (step.landed && step.age >= step.wind + (step.follow || .26)) {
      const seq = this.sequence;
      if (++seq.index < seq.steps.length) this.nextStep();
      else this.settle(seq.recovery);
    }
    return true;
  }
  tick(dt) {
    this.clock += dt;
    this.tactics.update(dt);
    this.spectacle?.update(dt);
    if (!this.b.alive) { this.reset(); return false; }
    if (this.disposed || this.b.broken > 0) return false;
    if (this.current) this.updateCurrent(dt);
    if (!this.custom()) return false;
    const own = this.active && this['run_' + this.active.kind];
    if (own) return own.call(this, dt);
    if (this.active?.kind === 'melee') return this.updateMelee(dt);
    if (this.active?.kind === 'stance') return this.updateStance(dt);
    if (this.active?.kind === 'volley') return this.updateVolley(dt);
    if (this.active?.kind === 'settle') {
      // waiting for her last warnings to play out: no blade is aimed, so she keeps her opponent in front of her
      this.active.age += dt; this.b.turn(this.b.dirP(), 6, dt);
      if (this.active.age >= this.active.wait) this.finish(this.active.recovery);
      return true;
    }
    return false;
  }
  blocks(o) {
    if (this.active?.kind === 'away') return true;      // (in the air, going: a cut after her meets her guard)
    if (this.active?.kind === 'stance') return this.stanceGuard(o);
    if (this.custom() || (this.b.state === 'recover' && this.b.recOpen)) return false;
    return undefined;
  }
  onHit(hit) {
    this.tactics.note('hit');
    // Earned openings last their promised duration: no automatic third-hit evade.
    if (this.b.state === 'recover' && this.b.recOpen) {
      const away = this.b.dirP() + Math.PI;
      this.b.vel.set(Math.sin(away) * (hit?.heavy ? 1.25 : .6), 0, Math.cos(away) * (hit?.heavy ? 1.25 : .6));
      this.b.presence?.flinch(!!hit?.heavy, Math.random() < .5 ? -1 : 1);      // (the cut is felt: she rocks with it)
      return true;
    }
    return this.custom();
  }
  onParried(hit) {
    this.tactics.note('parry');
    const b = this.b, o = hit?.artKind === this.prefix ? hit : this.impact;
    // The metadata survives Player.lateHit; a late parry of the previous stroke
    // cannot accidentally count as the new stroke's finisher.
    if (!o || o.artGeneration !== this.generation || this.parried.has(o.artSerial)) return true;
    this.parried.add(o.artSerial);
    b.poise -= o.artLast ? 92 : 42;
    if (b.poise <= 0) { b.breakPoise(); return true; }
    if (o.artLast) {
      this.hazards.clear(); this.dangerUntil = this.clock;
      this.finish(this.parryReward || (this.prefix === 'artPower' ? 2.05 : 1.9), true);
    } else {
      b.G.vfx.sparks(this.point(b.pos.x, b.pos.z, 1.2), V(0, 1, 0), 10, { speed: 6, color: [2.6, 2.2, 1.4] });
    }
    return true;
  }
  // ---- a current in the floor (Shizuru's whirlpool): it draws the player in toward her and round, runs beside the
  // cuts of the same art, lets go before the art's last warning lands, and is gone with any reset or finish.
  // o: { pull, swirl, until (art clock), color }
  updateCurrent(dt) {
    const c = this.current, b = this.b, pl = b.G.player;
    if (!b.alive || this.clock >= c.until) { this.current = null; return; }
    const dx = b.pos.x - pl.pos.x, dz = b.pos.z - pl.pos.z, d = Math.hypot(dx, dz) || 1;
    if (pl.control && pl.hp > 0 && d > 1.7) {
      const k = Math.min(1, (d - 1.5) / 2.6) * (pl.state === 'dodge' ? .3 : 1), pull = c.pull * k, swirl = c.swirl * k;
      pl.pos.x += (dx / d * pull + dz / d * swirl) * dt; pl.pos.z += (dz / d * pull - dx / d * swirl) * dt;
    }
    c.ring = (c.ring || 0) - dt;
    if (c.ring <= 0) { c.ring = .3; b.G.vfx.ring(this.point(b.pos.x, b.pos.z, .05), 5.2, .9, c.color || this.color, .6); }
    if (Math.random() < dt * 14) { const a = Math.random() * 6.283, r = 1.5 + Math.random() * 3.5; b.G.vfx.glow(this.point(b.pos.x + Math.cos(a) * r, b.pos.z + Math.sin(a) * r, .1 + Math.random() * .4), .07, c.color || this.color, .35); }
  }
  // ---- choosing: every knight keeps a table of answers (duel_tactics.js), not a fixed rotation
  pickMove(table, distance, fallback) {
    const e = this.tactics.pick(table, distance), name = e ? e.name : fallback;
    // when what she saw changed her answer, she says so (her own voice; at most one such line every ~13 s)
    if (e && this.tactics.said && this.clock - (this.readAt ?? -99) > 13 && Math.random() < .7) {
      const hud = this.b.G.hud;
      if (!hud.sayCur && !hud.sayQ.length && !this.b.G.cinematic) { hud.say(this.b.duel?.name || '', this.tactics.said, 2.1); this.readAt = this.clock; this.b.barkT = Math.max(this.b.barkT || 0, 5); }
    }
    this[name](); return true;
  }
  // to a point beside the player that the camera can see (never straight behind her)
  blinkAround() {
    const b = this.b, p = b.G.player, st = b.G.stage, side = Math.random() < .5 ? -1 : 1, a = p.yaw + side * (.55 + Math.random() * 1.25), r = 3.0 + Math.random() * .7;
    let x = p.pos.x + Math.sin(a) * r, z = p.pos.z + Math.cos(a) * r; const dx = x - st.cx, dz = z - st.cz, d = Math.hypot(dx, dz), lim = st.arena - 1.4;
    if (d > lim) { x = st.cx + dx / d * lim; z = st.cz + dz / d * lim; }
    b.blinkTo(x, z); this.spectacle?.addClock?.(this.point(x, z, 0), .7, .5); b.G.vfx.ring(this.point(x, z), .25, 1.15, this.color, .3);
  }
  // ---- a guard that answers: struck from the front she counters (a white cut, full glint); waited out she attacks anyway;
  // struck from behind she is caught open. o: { label, hold, clip, side, advance, counter(), timeout() }
  stanceStart(o) {
    this.begin('stance', o.label); this.active.o = o; this.active.age = 0;
    const b = this.b; b.set(this.prefix + 'Stance'); this.play(o.clip || this.readyClip || 'ready', o.speed || .55, .14);
    b.G.vfx.flare(this.point(b.pos.x, b.pos.z, 1.3), 1.4, this.color, .32); this.sound('guardUp', .8, .8);
  }
  updateStance(dt) {
    const a = this.active, b = this.b, o = a.o; a.age += dt;
    b.turn(b.dirP(), o.turn || 2.6, dt);
    if (o.advance) {
      const beat = Math.floor(a.age / .7), inStep = a.age % .7 < .36;
      if (beat !== a.beat) { a.beat = beat; if (b.dist() > 2.2) { this.sound('step', .9, .55); b.G.cam.shake(.06); b.G.vfx.burst(this.point(b.pos.x, b.pos.z, .1), 6, { speed: 2.2, color: [.5, .35, .55], grav: 3 }); } }
      if (inStep && b.dist() > 2.2) b.move(b.yaw, o.advance * 1.9, dt);
    }
    else b.move(b.yaw + Math.PI / 2 * (o.side || 1), .75, dt);
    if (Math.random() < dt * 6) b.G.vfx.glow(this.point(b.pos.x + (Math.random() - .5) * .6, b.pos.z + (Math.random() - .5) * .6, .6 + Math.random() * 1.2), .1, this.color, .3);
    if (a.age >= o.hold) { this.active = null; o.timeout(); }
    return true;
  }
  stanceGuard(o) {
    const b = this.b;
    if (o?.from) {
      const angle = Math.atan2(o.from.x - b.pos.x, o.from.z - b.pos.z);
      if (Math.abs(diffAngle(angle, b.yaw)) > 1.75) {      // round her guard: caught open
        this.active = null; this.finish(1.05, true); b.G.hud.toast('構えの裏を取った'); this.sound('clash', .5, 1.5); return false;
      }
    }
    return true;
  }
  // her guard met the player's blow (idle guard or a stance). True when a stance turned it into her counter.
  guardAnswer(o) { this.tactics.note('struck'); if (this.active?.kind === 'away') return true; return this.stanceStruck(o); }
  stanceStruck(o) {
    if (this.active?.kind !== 'stance') return false;
    const s = this.active.o; this.active = null; this.b.G.vfx.sparks(this.point(this.b.pos.x, this.b.pos.z, 1.2), V(0, 1, 0), 12, { speed: 7, color: [2.6, 2.2, 1.4] });
    this.sound('clash', .8, 1.1); s.counter(o); return true;
  }
  // ---- thrown things: each aimed when it leaves her hand, arrivals at least .55 s apart, every one parryable and returnable.
  // list: [{ at, side (0 = from her, ±1 = from a flank), speed, damage, charge }]
  // chase: the throws are only her way in — when the last one is on its way she comes after it (the swords are the duel)
  volleyStart(list, label, recovery = 1.3, color = 0xff6f9a, back = 26, chase = false) {
    this.begin('volley', label); const b = this.b, a = this.active; a.age = 0; a.end = 0; a.recovery = recovery; a.chase = chase; a.last = 0;
    b.set(this.prefix + 'Volley'); this.play(this.windClip || 'charge', .75, .1);
    let arrival = 0;
    for (const q of list) {
      this.event(q.at, () => {
        const p = b.G.player, st = b.G.stage, target = [p.pos.x, p.pos.z];
        let from = [b.pos.x, b.pos.z];
        if (q.side) {
          const dx = b.pos.x - p.pos.x, dz = b.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
          from = [p.pos.x + dx / d * 4.6 + dz / d * q.side * 4.2, p.pos.z + dz / d * 4.6 - dx / d * q.side * 4.2];
          const x = from[0] - st.cx, z = from[1] - st.cz, r = Math.hypot(x, z), lim = st.arena - 1.1;
          if (r > lim) from = [st.cx + x / r * lim, st.cz + z / r * lim];
        }
        const speed = q.speed || 10, flight = Math.hypot(target[0] - from[0], target[1] - from[1]) / speed, now = this.hazards.clock;
        const delay = Math.max(q.charge || .5, arrival - now - flight); arrival = now + delay + flight + .55;
        const gen = this.generation;
        const shot = this.hazards.addShot({ from, target, delay, speed, damage: this.damage(q.damage || 92), color, radius: .2, life: flight + 1.2, parryable: true, bow: q.bow || 0,
          onParry: (shot) => this.hazards.reflectShot(shot, () => { if (gen !== this.generation || !b.alive) return; b.poise -= back; b.G.vfx.ring(this.point(b.pos.x, b.pos.z, 1.1), .25, 1.1, this.color, .3); if (b.poise <= 0) b.breakPoise(); }) });
        if (shot && this.shotShape) this.shotShape(shot, target, from);
        p.onCue?.(delay + flight); this.sound(this.volleySound || 'crescent', .55, this.volleyPitch || 1.35);
        this.play(q.side ? this.windClip || 'charge' : (q.clip || 'a2'), .9, .08);
        a.end = Math.max(a.end, a.age + delay + flight + .35);
      });
      a.end = Math.max(a.end, q.at + .6); a.last = Math.max(a.last, q.at);
    }
    this.dangerUntil = Math.max(this.dangerUntil, this.clock + a.end + 1.5);
  }
  updateVolley(dt) {
    const a = this.active, b = this.b; a.age += dt; b.turn(b.dirP(), 6, dt); b.vel.multiplyScalar(.8);
    if (a.chase && a.age >= a.last + .3 && typeof this.stepIn === 'function' && b.alive) { const p = b.G.player; if (Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z) > 3.2) { this.active = null; this.stepIn(); return true; } }
    if (a.age >= a.end) { this.active = null; this.settle(a.recovery); }
    return true;
  }
  onPhase() { this.reset(); }
  onBreak() { this.reset(); }
  onEnd() { this.reset(); }
  dispose() { if(this.disposed)return;this.disposed = true; this.reset();this.spectacle?.dispose(); }
}

export class PowerDuel extends MeasuredArt {
  constructor(boss, hazards) {
    super(boss, hazards, 'artPower', POWER);
    this.turnCount = 0; this.blockCount = 0; this.lastPattern = '';
    this.readyClip='powerReady';this.windClip='powerWind';this.parryReward=2.15;this.side=1;
    // She is power: no feints (noFeint), and she is never seen standing with her sword down. After a string the greatsword
    // is hauled straight back into her stance (no acted recovery; readyBlend: how long the haul takes), and turned on her
    // last cut she is rocked for half a second and no more (powerJolt). The openings themselves are as long as they were.
    this.noFeint=true;this.recoverClips=null;this.readyBlend=.32;this.reelClip='powerJolt';this.actReel=.5;
    // No opening but the broken posture (MeasuredArt.breakOff): turned on her last cut she goes back out of reach in one
    // heavy bound and stands ready where she lands.
    this.away={dist:3.4,time:.5,height:.75,chance:.3,cool:.45,pay:45,heavy:true};
  }
  nextCooldown(fast,aggro){return (.24+Math.random()*.16)/(fast*aggro);}
  // Each form of hers hits harder (she says so herself, at each change of form): the blow, the chip through a guard, the shove.
  get weight(){return [1,1.12,1.22][this.phase];}
  damage(value){return super.damage(value)*this.weight;}
  choose(distance) {
    this.turnCount++;this.side=-(this.side||1);
    if(distance>11.5&&Math.random()<.6){this.approach();return true;}
    return this.pickMove(POWER_MOVES,distance,distance>6.5?'rupture':'cleave');
  }
  // 破城の突進: a shoulder-first rush down a marked lane, the shock of it running ahead; the back-cut follows.
  shoulderCharge(){
    this.lastPattern='charge';const p=this.phase;
    const steps=[this.wave(.95,{clip:'powerCleave',windClip:'powerWind',width:1.15,length:14,height:2.6,waveSpeed:20,burst:5.5,burstTime:.26,ghost:true,damage:146,sound:'stomp',pitch:.7}),
      this.slash('powerBack',.66,{damage:131,arc:1.9,burst:1.8})];
    if(p>=1)steps.push(this.slam(.88,{radius:2.6,damage:162}));
    steps.push(this.slash('powerOverhead',.9,{damage:172,burst:3.0,follow:.26}));
    this.sequenceStart(steps,p?'黒冠・破城の突進':'黒鎧・破城の突進',1.15);
  }
  // 震脚: the floor around her breaks first; whoever stood too close is answered by the fault line after.
  quakeRing(){
    this.lastPattern='quake';const p=this.phase;
    const steps=[{red:true,clip:'powerSlam',windClip:'powerWind',wind:.92,hitT:.34,damage:150,radius:3.5,forward:.01,knock:18,follow:.1,speed:1,shake:.6,sound:'stomp',pitch:.55,color:0xdd386a},
      this.wave(.8,{damage:142}),this.slash('powerCleave',.7,{damage:140,burst:4.2})];
    if(p>=1)steps.push(this.slam(.9,{radius:2.7,damage:165}));
    steps.push(this.slash('powerOverhead',.94,{damage:178,follow:.26,burst:3}));
    this.sequenceStart(steps,p?'黒冠・震脚の環':'黒鎧・震脚',1.2);
  }
  // 鉄壁の進軍 (armour): she walks in behind the blade. Strike the wall and it strikes back; go round it.
  armoredAdvance(){
    this.lastPattern='advance';
    this.stanceStart({label:'黒冠・鉄壁の進軍',hold:2.2,clip:'powerGuard',speed:1,advance:1.45,turn:2.2,
      counter:()=>this.sequenceStart([this.slam(.8,{radius:2.55,damage:158,burst:1.2,forward:2.0}),this.slash('powerOverhead',.86,{damage:176,burst:2.6,follow:.26})],'黒冠・盾砕きの返し',1.2,{exact:true}),
      timeout:()=>this.chain()});
  }
  // 三叉の断層: two fault lines either side of her, then the one down the middle.
  fanWaves(){
    this.lastPattern='fan';const p=this.phase,s=this.side||1;
    const steps=[this.wave(.95,{aim:-.38*s}),this.wave(.8,{aim:.38*s,damage:142}),this.wave(.84,{aim:0,width:1.2,damage:150})];
    if(p>=1)steps.push(this.slash('powerCleave',.7,{burst:5,damage:140}));
    steps.push(this.slash('powerOverhead',.92,{damage:176,burst:3.4,follow:.26}));
    this.sequenceStart(steps,p?'黒冠・三叉の断層':'黒鎧・三叉の断層',1.2);
  }
  slash(clip,wind,extra={}){
    const s={clip,wind,hitT:clip==='powerOverhead'?.20:.14,damage:118,range:4.65,arc:1.55,
      burst:2.5,burstTime:.19,knock:15,guardKnock:10.5,follow:.07,speed:1,pitch:.68,
      shake:.33,...extra};
    s.guardKnock*=this.weight;return s;
  }
  wave(wind=.85,extra={}){
    return {red:true,wave:true,tint:'obsidian',clip:'powerOverhead',wind,hitT:.20,damage:150,range:6,arc:1.8,
      width:1.0+this.phase*.1,length:20,height:3.8+this.phase*.35,waveSpeed:18+this.phase,
      knock:16,follow:.10,shake:.48,speed:1,sound:'crescent',pitch:.52,...extra};
  }
  slam(wind=.94,extra={}){
    return {red:true,clip:'powerSlam',wind,hitT:.34,damage:166,radius:2.8,forward:3.5,
      burst:2.8,burstTime:.32,stopDistance:.65,knock:17,follow:.09,speed:1,shake:.60,
      sound:'stomp',pitch:.6,color:0xdd386a,...extra};
  }
  cleave() {
    this.lastPattern='cleave';
    const steps=[this.slash('powerCleave',.86,{burst:3.3}),this.slash('powerBack',.59,{damage:126,arc:1.8})];
    if(this.phase>=1)steps.push(this.wave(.82));
    if(this.phase===2)steps.push(this.slam(.88,{radius:2.65}));
    steps.push(this.slash('powerOverhead',.94,{damage:178,guardKnock:12,knock:18,follow:.26,burst:3.2}));
    this.sequenceStart(steps,this.phase===2?'黒陽・断界の大剣':'黒鎧・暴威の三断',1.05);
  }
  chain() {
    this.lastPattern='chain';
    const steps=[this.slash('powerCleave',.78,{burst:3.5}),this.slash('powerBack',.56,{damage:111}),
      this.wave(.82),this.slash('powerOverhead',.66,{damage:151,burst:3.8,follow:.09})];
    if(this.phase>=1)steps.push(this.slam(.86,{radius:2.55,damage:159}));
    if(this.phase===2)steps.push(this.slash('powerBack',.55,{damage:121,burst:2.6}));
    steps.push(this.slash('powerCleave',.82,{damage:172,arc:1.9,guardKnock:12,follow:.27}));
    this.sequenceStart(steps,this.phase===2?'黒陽・七重崩剣':this.phase?'黒冠・破城六連':'黒鎧・破城五連',1.15);
  }
  rupture() {
    this.lastPattern='rupture';
    const steps=[this.wave(.96),this.wave(.81,{width:.95,damage:139}),
      this.slash('powerCleave',.77,{burst:5.5,burstTime:.24,damage:137})];
    if(this.phase>=1)steps.push(this.wave(.86,{width:1.2,damage:157}));
    if(this.phase===2)steps.push(this.slam(.92,{radius:2.9,damage:174}));
    steps.push(this.slash('powerOverhead',.84,{damage:176,burst:3.4,guardKnock:12,follow:.28}));
    this.sequenceStart(steps,this.phase===2?'崩城・黒陽の奔流':'崩城・連なる断層',1.2);
  }
  rampage() {
    this.lastPattern='rampage';
    const steps=[this.slam(1.02,{burst:5.2,forward:5.6,radius:2.65}),this.slash('powerBack',.57,{damage:117,arc:1.85}),
      this.wave(.83),this.slash('powerCleave',.63,{burst:4.0,damage:141})];
    if(this.phase>=1)steps.push(this.slam(.91,{damage:171,radius:2.8}));
    if(this.phase===2)steps.push(this.wave(.86,{width:1.2,height:4.6,damage:170}));
    steps.push(this.slash('powerOverhead',1.06,{damage:186,guardKnock:12.5,knock:19,follow:.32}));
    this.sequenceStart(steps,this.phase===2?'黒陽・王城蹂躙':'黒冠・城砕き',1.30);
  }
  approach() {
    this.begin('approach','黒冠・踏砕');this.b.set('artPowerAdvance');this.play('run',1.45,.10);
    this.active.wind=.34;this.active.age=0;
  }
  afterStroke(step){
    const b=this.b;
    if(step.red){
      const target=step.target||[b.pos.x,b.pos.z],p=this.point(target[0],target[1]);
      b.G.vfx.burst(p,step.wave?16:32,{speed:step.wave?6:10,color:[1.9,.10,1.42],grav:step.wave?0:8});
      if(!step.wave){b.G.vfx.ring(p,.25,(step.radius||2.8)*1.08,POWER,.32);b.h.spawnGhost(.25,[.76,.07,.64],.36);}
    }
  }
  update(dt) {
    if(this.tick(dt))return true;
    const b=this.b;
    if(this.custom()&&this.active?.kind==='approach'){
      const a=this.active;a.age+=dt;b.turn(b.dirP(),6,dt);
      if(a.age>=a.wind&&b.dist()>3.5){b.move(b.yaw,b.speed*2.30,dt);if(!a.ghostAt||a.age-a.ghostAt>.14){a.ghostAt=a.age;b.h.spawnGhost(.23,[.76,.07,.64],.25);}}
      if(b.dist()<=5||a.age>=1.55){if(b.dist()<=7)this.chain();else this.rupture();}return true;
    }
    if(b.state==='idle'&&b.alive&&b.broken<=0){
      b.turn(b.dirP(),7,dt);if(b.dist()>3.5)b.move(b.yaw,b.speed*1.12,dt);
      // (inside her reach she does not stand and wait for the next string: she comes on, a heavy step at a time)
      else if(b.dist()>2.3)b.move(b.yaw,1.05,dt);
      b.anim.play(b.dist()>3.5?'run':this.readyClip,{blend:.12,speed:1.05});
      if(b.cool<=0)this.choose(b.dist());return true;
    }
    return false;
  }
  onBlocked(hit){this.b.blockN=0;if(this.guardAnswer(hit))return true;if(++this.blockCount>=2){this.blockCount=0;if(Math.random()<.5)this.chain();else this.quakeRing();}return true;}
  onHit(hit){if(super.onHit(hit))return true;return ['idle','guard','hit'].includes(this.b.state);}
  onPhase(){super.onPhase();this.blockCount=0;this.turnCount=this.phase;}
}

export class TranscendentDuel extends MeasuredArt {
  constructor(boss,hazards){
    super(boss,hazards,'artAstral',STAR);this.turnCount=0;this.lastPattern='';this.side=1;this.blockCount=0;
    // Each rival owns a private clip table. This one's approach stays airborne.
    if(boss.anim?.clips?.astralGlide)boss.anim.clips.run=boss.anim.clips.astralGlide;
    this.readyClip='astralReady';this.windClip='astralWind';this.minimumWhiteWind=.50;this.parryReward=2.25;
    this.recoverClips=['astralRecover','astralRecoverB'];this.reelClip='astralReel';
    this.spectacle=new DuelSpectacle(boss,hazards);this.volleySound='star';this.volleyPitch=1;this.feintClip='astralCut';
  }
  play(clip,speed=1,blend=.1){
    // Never reset the trailing wrist to an unrelated two-frame guard.
    if(clip.startsWith('astralWind'))blend=.183;
    super.play(clip,speed,blend);
  }
  nextCooldown(fast,aggro){return .20/Math.max(.9,fast*aggro);}
  choose(distance){
    this.turnCount++;this.side*=-1;
    return this.pickMove(ASTRAL_MOVES,distance,'warpCuts');
  }
  // stars held still in time, then let go one by one (arrivals at least .55 s apart); each can be parried back
  shotShape(shot){
    const star=new THREE.Mesh(new THREE.OctahedronGeometry(1,0),new THREE.MeshBasicMaterial({transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending}));
    star.material.color.setRGB(2.2,1.9,1.25);star.scale.set(.13,.3,.13);shot.root.add(star);
    const cross=star.clone();cross.material=star.material.clone();cross.scale.set(.3,.06,.06);shot.root.add(cross);shot.orb.scale.setScalar(.6);
  }
  heldStars(){
    this.lastPattern='stars';const p=this.phase,n=4+p,list=[];
    for(let i=0;i<n;i++)list.push({at:.25+i*.2,side:i===0?0:(i%2?1:-1),speed:13+p,damage:150+p*8,charge:1.3,clip:'astralRelease'});
    this.volleyStart(list,p===2?'天律・時留めの星群':'天律・時留めの星',1.6,0xe6dcff,30);
    this.play('astralTimeHold',1,.12);
  }
  // 星墜: where she stands is marked, and falls a moment later. Keep moving; she comes in after the last.
  starfall(){
    this.lastPattern='starfall';const p=this.phase,a=this.world('starfall',p===2?'終律・星墜の雨':'天律・星墜','astralTimeHold');
    a.drops=[];for(let i=0;i<4+p;i++)a.drops.push(.35+i*.5);a.dropped=0;a.end=a.drops[a.drops.length-1]+1.0;
    this.dangerUntil=this.clock+a.end;
  }
  // 瞬界乱舞: every cut from a new angle beside the player (never from straight behind); find the glint each time.
  blinkAssault(){
    this.lastPattern='blink';const p=this.phase,n=4+p,steps=[];
    for(let i=0;i<n;i++){const last=i===n-1;steps.push(this.cut(last?'astralThrust':i%2?'astralReturn':'astralCut',last?.95:.6+Math.random()*.18,{blink:true,damage:last?200:165,arc:last?.75:1.14,range:4.3,burst:2.4,follow:.1}));}
    this.sequenceStart(steps,p===2?'界外・瞬界乱舞・極':'界外・瞬界乱舞',2.0,{exact:true});
  }
  // 天秤・裁定の構え: strike the scales and she answers from beside you; wait, and judgement falls around her.
  judgementStance(){
    this.lastPattern='judgement';const p=this.phase;
    this.stanceStart({label:p===2?'天秤・終の裁定':'天秤・裁定の構え',hold:1.55-p*.1,clip:'astralVerdict',speed:1,side:this.side,
      counter:()=>{
        const steps=[this.cut('astralThrust',.56,{warp:true,damage:200,arc:.75,range:4.4,follow:.14})];
        if(p>=1)steps.push(this.cut('astralCut',.64,{blink:true,damage:175}));
        this.sequenceStart(steps,'天秤・逆行の刃',2.0,{exact:true});
      },
      timeout:()=>this.sequenceStart([{red:true,clip:'astralRelease',windClip:'astralVerdict',wind:.88,hitT:.2,damage:180,radius:3.3,forward:.01,knock:9,follow:.1,sound:'crescent',pitch:.8,shake:.35,color:0xe15672},
        this.cut('astralThrust',.82,{warp:true,damage:198,arc:.75,range:4.4,follow:.2})],'天秤・断罪',2.0,{exact:true})});
  }
  // Fixed hard duel: these authored values are multiplied by 1.36 and 1.35.
  // At 1000 HP, blades take 3–4 clean hits, wing pulses take 3, lanes take 1.
  cut(clip,wind,o={}){
    const windClip=clip==='astralReturn'?'astralWindBack':clip==='astralThrust'?'astralWindPoint':'astralWind';
    return {clip,wind,windClip,hitT:.14,damage:160,range:4.0,arc:1.28,burst:2.8,burstTime:.17,stopDistance:1.8,lunge:.5,follow:.10,speed:1.03,knock:8,guardKnock:5,shake:.20,...o};}
  cuts(){
    this.lastPattern='cuts';const steps=[this.cut('astralCut',.80),this.cut('astralReturn',.52,{side:this.side*.58}),
      this.cut('astralThrust',1.06,{damage:195,arc:.75,range:4.4,burst:3.8,follow:.18})];
    if(this.phase>=1)steps.splice(2,0,this.cut('astralCut',.71,{warp:true,damage:170}));
    if(this.phase===2)steps.splice(3,0,this.cut('astralReturn',.53,{side:-this.side*.7,damage:175}));
    this.sequenceStart(steps,this.phase===2?'天律・刹那の五閃':'天律・変拍の三閃',1.65);
  }
  // The old unexplained circles after a sword hit are gone. A complete world
  // ritual owns its motion, warning, damage and recovery as a single phrase.
  afterStroke(){}
  warpNear(index){
    const b=this.b,p=b.G.player,st=b.G.stage,side=index%2?-this.side:this.side,angle=p.yaw+side*(1.05+this.phase*.13);
    const point=this.spectacle.legal(p.pos.clone().add(V(Math.sin(angle)*3.5,0,Math.cos(angle)*3.5)));
    b.blinkTo(point.x,point.z);this.spectacle.addClock(point,.82,.62);b.G.vfx.ring(this.point(point.x,point.z),.25,1.15,STAR,.34);
  }
  warpCuts(){
    this.lastPattern='warp';const count=3+this.phase,steps=[];
    for(let i=0;i<count;i++)steps.push(this.cut(i===count-1?'astralThrust':i%2?'astralReturn':'astralCut',i===count-1?1.02:i%2?.64:.83,
      {warp:true,damage:i===count-1?205:168+i*4,arc:i===count-1?.75:1.14,range:4.3,burst:2.6,follow:.13}));
    this.sequenceStart(steps,this.phase===2?'界外・五相転刃':'界外・相を渡る刃',2.1);
  }
  world(kind,label,clip){
    this.begin(kind,label);this.b.set('artAstralWorld');this.play(clip,1,.15);this.b.vel.set(0,0,0);
    this.active.origin=this.b.pos.clone();this.active.lastGesture=-1;return this.active;
  }
  wingWaves(){
    const b=this.b,s=b.G.stage;this.lastPattern='wings';b.blinkTo(s.cx,s.cz);
    const a=this.world('wings',this.phase===2?'終律・三重の時空震':'天律・時空の羽撃','astralAscend');
    b.yaw=b.dirP();a.wings=this.spectacle.addWings();a.beats=this.phase===0?[1.55,2.90]:this.phase===1?[1.55,2.68,3.98]:[1.45,2.47,3.87];
    const speed=13.5+this.phase*.9,radius=s.arena+.6;
    for(const t of a.beats)this.spectacle.addPulse({x:s.cx,z:s.cz,radius,speed,band:.24,delay:t,damage:this.damage(190+this.phase*8),color:[1.9,.52,1.65],knock:8});
    a.end=a.beats[a.beats.length-1]+(radius-.6)/speed+.24;this.dangerUntil=this.clock+a.end;
  }
  timeFold(){
    const b=this.b;this.lastPattern='fold';const a=this.world('fold',this.phase===2?'因果反転・時を巻き戻す刃':'因果・凍結する軌跡','astralTimeHold');
    a.count=2+this.phase;a.captured=0;a.baseYaw=b.dirP();a.firstRelease=2.25+this.phase*.12;a.end=a.firstRelease+(a.count-1)*.60+.44;
    a.releases=Array.from({length:a.count},(_,i)=>a.firstRelease+i*.60);this.spectacle.addClock(b.pos,1.65,a.end);
    this.dangerUntil=this.clock+a.end;
  }
  captureTime(a,index){
    const b=this.b,p=b.G.player.pos,target=p.clone(),yaw=a.baseYaw+this.side*(index%2?Math.PI/2:0)+(index>1?Math.PI/4:0);
    // In later forms the captured order is explicitly reversed. Each fixed
    // seam fills towards its own release, so its remaining time stays visible.
    const order=this.phase? a.count-1-index:index,release=a.firstRelease+order*.60;
    this.spectacle.addLane({x:target.x,z:target.z,yaw,length:b.G.stage.arena*1.9,width:.68+this.phase*.06,delay:release-a.age,damage:this.damage(600),color:[1.7,.75,2.2]});
    this.spectacle.addClock(target,.58,release-a.age+.25);b.G.vfx.flare(target.clone().add(V(0,1.1,0)),.7,[1.65,1.5,2.5],.2);this.sound('warn',.32,1.15+index*.12);
  }
  meridian(){
    const b=this.b,p=b.G.player.pos;this.lastPattern='meridian';const a=this.world('meridian','界断・世界の切断面','astralTimeHold');
    const point=p.clone(),yaw=b.dirP()+Math.PI/2,count=3+this.phase;
    a.beats=[];
    for(let i=0;i<count;i++){
      const delay=1.25+i*.74,angle=yaw+this.side*(i%2?Math.PI/2:0)+(i>=2?Math.PI/4:0),offset=(i%2?1:-1)*(.65+i*.1);
      a.beats.push(delay);this.spectacle.addLane({x:point.x+Math.cos(angle)*offset,z:point.z-Math.sin(angle)*offset,yaw:angle,length:b.G.stage.arena*2.15,width:.78,delay,damage:this.damage(600),color:[2.1,.52,1.65]});
    }
    a.end=a.beats[a.beats.length-1]+.40;this.dangerUntil=this.clock+a.end;
  }
  // Keep the public method names used by older test/debug entry points.
  starRing(){this.wingWaves();}
  volley(){this.timeFold();}
  update(dt){
    if(this.tick(dt))return true;
    const b=this.b,a=this.active;if(!this.custom()||!a)return false;a.age+=dt;b.vel.set(0,0,0);
    // The rituals place their pulses and seams by position, never by her facing: she keeps the player in front of her throughout.
    if(a.kind==='wings'||a.kind==='fold'||a.kind==='meridian')b.turn(b.dirP(),3.2,dt);
    const progress=clamp(a.age/a.end,0,1);b.G.stage.setDuelLaw?.({kind:a.kind,progress,origin:{x:a.origin.x,z:a.origin.z},charge:0});
    if(a.kind==='wings'){
      const next=a.beats.find(t=>t>=a.age)??a.beats[a.beats.length-1],until=next-a.age;
      const charge=clamp(1-until/.92,0,1);
      for(let i=0;i<a.beats.length;i++)if(a.age>=a.beats[i]-.94&&a.lastGesture<i){a.lastGesture=i;this.play('astralWings',1,.235);}
      if(a.lastPulse===undefined)a.lastPulse=-1;
      for(let i=0;i<a.beats.length;i++)if(a.age>=a.beats[i]&&a.lastPulse<i){a.lastPulse=i;this.sound('bigExplode',.60,1.17-i*.07);b.G.cam.shake(.42);b.G.vfx.flare(this.point(b.pos.x,b.pos.z,2.2),2.6,STAR,.18);}
      b.G.stage.setDuelLaw?.({kind:'wings',progress,origin:{x:a.origin.x,z:a.origin.z},charge});
      if(a.age>=a.end)this.finish(2.65);return true;
    }
    if(a.kind==='fold'){
      while(a.captured<a.count&&a.age>=.28+a.captured*.45)this.captureTime(a,a.captured++);
      for(let i=0;i<a.releases.length;i++)if(a.age>=a.releases[i]-.35&&a.lastGesture<i){
        a.lastGesture=i;this.play(i%2?'astralWorldPart':'astralRelease',i%2?1.114:1,.19);
        if(!i)this.sound('ultStart',.65,.6);
      }
      if(a.age>=a.end){this.sequenceStart([this.cut('astralCut',.83,{warp:true,damage:180}),this.cut('astralThrust',1.03,{warp:this.phase>=1,damage:210,arc:.75,range:4.4,follow:.22})],'因果・解放の二閃',2.2);}return true;
    }
    if(a.kind==='meridian'){
      for(let i=0;i<a.beats.length;i++)if(a.age>=a.beats[i]-.34&&a.lastGesture<i){a.lastGesture=i;this.play(i%2?'astralWorldPart':'astralRelease',1.15,.158);this.sound('crescent',.75,.95+i*.08);}
      if(a.age>=a.end)this.finish(2.35);return true;
    }
    if(a.kind==='starfall'){
      const p=b.G.player.pos;b.turn(b.dirP(),4,dt);
      while(a.dropped<a.drops.length&&a.age>=a.drops[a.dropped]){
        const i=a.dropped++,r=1.5+this.phase*.1;
        // locked where she stood at the moment of marking; the warning runs its full .95 s
        this.field({x:p.x,z:p.z,r,delay:.95,duration:.2,damage:this.damage(168),knock:8,singleHit:true,color:0xe15672,fxColor:STAR});
        this.spectacle.addClock(this.point(p.x,p.z,0),r*.62,1.05);this.sound('warn',.3,1.3+i*.08);
        if(i%2===0)this.play(i%4?'astralWorldPart':'astralRelease',1.06,.18);
        this.event(.95,()=>{b.G.vfx.beam?.(this.point(p.x,p.z,9),this.point(p.x,p.z,.1),.09,STAR,.32);b.G.vfx.burst(this.point(p.x,p.z,.3),14,{speed:5,color:STAR,grav:2});this.sound('stomp',.45,1.5);});
      }
      if(a.age>=a.end)this.sequenceStart([this.cut('astralThrust',.9,{warp:true,damage:190,arc:.75,range:4.4,follow:.22})],'天律・墜星の一閃',2.0,{exact:true,keep:true});
      return true;
    }
    return false;
  }
  onBlocked(hit){this.b.blockN=0;if(this.guardAnswer(hit))return true;if(++this.blockCount>=2){this.blockCount=0;if(Math.random()<.5)this.warpCuts();else this.blinkAssault();}return true;}
  // She does not go down. When the weight of the player's blows would break her stance, she rewinds it: a flash of
  // reversed time, a half-second flinch, and the stance is whole again.
  onBreak(){
    const b=this.b;if(!b.alive)return true;
    this.reset();b.poise=b.maxPoise;b.broken=0;
    b.G.vfx.ring(this.point(b.pos.x,b.pos.z,1.1),.3,2.4,STAR,.45);b.G.vfx.flare(this.point(b.pos.x,b.pos.z,1.3),2.2,[2.2,2.0,2.6],.25);
    b.G.hud.toast('時を巻き戻した — 体勢は崩れない');this.sound('crescent',.8,.6);
    if(Math.random()<.5)b.bark?.('rewind','その程度では、膝をつきません。',1.8,20);
    this.play('hit',1.2,.04);this.finish(.55,true);
    return true;
  }
  onHit(hit){if(super.onHit(hit))return true;return ['idle','guard','hit'].includes(this.b.state);}
  onPhase(){super.onPhase();this.turnCount=this.phase===1?0:2;this.blockCount=0;}
}
