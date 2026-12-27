// What a knight's body does while she is not striking: between two strings, while she recovers, while she holds a guard.
// Until now she held one pose there (a ready loop that moved her hand by five millimetres) and was slid about in it.
// This is one additive layer over whatever clip is playing, written just before the animator solves the pose:
//   breath   — its pace and depth are her school's, and both rise with what the last string cost her, then settle. It
//              opens her chest and lifts her; it never bows her forward, and spent she does not stoop;
//   weight   — a slow shift from foot to foot, the blade's point never quite still; Shizuru steady in guard; Astraea afloat;
//   feet     — while she is quiet her feet are planted on the floor, not on her body: when she is moved or turned they stay
//              where they are until the stance is stretched, and then step — the foot on the side she is going to first.
//              Sidling, backing off, turning to keep her opponent in front: all of it is footwork now, none of it sliding;
//   a flinch — a cut that lands in an opening rocks her.
// DuelFootwork takes over from the approach through the plant and release.
// All offsets are visual. Only the four knights receive this layer.
import { CH } from '../char/anim.js';
import { DuelFootwork } from './duel_footwork.js';

const O = Object.fromEntries(CH.map((name, i) => [name, i * 3]));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (u) => u * u * (3 - 2 * u);
const TAU = Math.PI * 2;
const _base = new THREE.Vector3(), _tip = new THREE.Vector3();

// breath: breaths a second at rest; depth: degrees at the chest; rise: metres her body rises and settles with each breath
// (shoulders and blade go with it); sway: metres of hip from foot to foot, and how long a shift takes; tip: metres the
// blade hand wanders; bounce: metres she rides on her knees, bounceHz times a second; step: when a planted foot is this
// far (m) from where the stance wants it, it steps — taking `dur` seconds at most and rising `lift` metres;
// sound: [volume, pitch] of a footfall (armour is heard, silk is not).
// The three who stand on the floor are cut to be SEEN breathing from where the player stands: at five metres a centimetre
// is two pixels, and the first values (a 4 mm rise, 2 degrees at the chest) were a held picture on the screen. Now each
// breath lifts her 1.8 to 2.6 cm, her shoulders go with it, and her chest opens 7 to 8 degrees between out and in —
// back from the pose, not forward of it (see `bt` below): a deeper turn bowed her forward on every breath out.
// steady: her hand and her blade are given in the frame of her chest, so a breath that deep would wave the whole sword
// (measured, tools idle_amp: the point of Nagi's greatsword went 32 cm up and down). This is the share of the chest's turn
// that her arms take back out: the body breathes under the sword, the point rides it a little, and under a wind-up — the
// picture the player reads — the blade is held almost still.
const STYLES = {
  // Tsubaki: composed, upright; a knight's measured steps
  scarlet: { breath: .34, depth: 2.6, rise: .020, sway: .020, swayT: [3.0, 5.2], tip: .016, blade: .060, steady: .55, bounce: .010, bounceHz: .68, lean: 1.0, step: { len: .15, dur: .23, lift: .055, sound: [.14, 1.3] } },
  // Shizuru: balanced on the rear leg, breathing under a still blade
  water: { breath: .28, depth: 1.3, rise: .003, sway: .004, swayT: [3.5, 5.0], tip: .004, blade: .007, steady: .86, lean: 1.2, step: { len: .17, dur: .16, lift: .035 } },
  // Nagi: the weight of the armour and the sword; slow, deep, heavy-footed
  power: { breath: .28, depth: 3.0, rise: .026, sway: .020, swayT: [3.8, 6.5], tip: .010, blade: .030, steady: .75, sag: .014, bounce: .012, bounceHz: .56, lean: .7, step: { len: .19, dur: .30, lift: .05, sound: [.26, .62] } },
  // Astraea: she does not stand on the floor at all
  transcendent: { breath: .24, depth: 1.5, rise: .004, sway: .016, swayT: [3.4, 6.0], tip: .008, blade: .035, hover: .034, hoverHz: .3, lean: 2.2, step: null },
};

export class DuelPresence {
  constructor(boss, style) {
    this.stroke = new DuelFootwork();
    this.b = boss; this.s = STYLES[style] || STYLES.scarlet;
    this.w = 0; this.wb = 0; this.ws = 0; this.st = this.s.steady || 0; this.exert = 0; this.t = Math.random() * 20; this.ph = Math.random() * TAU; this.bp = Math.random() * TAU;
    this.swayFrom = 0; this.swayTo = 0; this.swayAge = 0; this.swaySpan = 1;
    this.flinchK = 0; this.flinchT = 0; this.flinchSide = 0;
    this.feet = ['l', 'r'].map((k) => ({ o: O[k + 'f'], or: O[k + 'fr'], x: 0, z: 0, yaw: 0, y: 0, lx: 0, lz: 0, ly: 0, sw: null, rx: 0, rz: 0 }));
    this.lastFoot = null; this.sincePlant = 9; this.quiet = false;
    this.px = boss.pos.x; this.pz = boss.pos.z; this.vx = 0; this.vz = 0;
  }
  // what the string that just ended cost her (0..1.2): she breathes harder and carries herself lower for a while
  spent(k) { this.exert = Math.min(1.3, Math.max(this.exert, k)); }
  // a blow that landed while she was open
  flinch(heavy, side = 0) { this.flinchK = heavy ? 1 : .6; this.flinchT = 0; this.flinchSide = side; }
  // The floor stops the point of her blade. While she is quiet the blade is let down, swung low, set on the floor — and a pose
  // that is right at its keys can still pass under the floor between two of them, or when she breathes over it. Call after the
  // animator's update: if the point (or the guard end) is under the floor, the blade is tilted up by that much and the pose
  // solved once more. (A stroke is never touched: its poses are its own.)
  floor() {
    const b = this.b, A = b.anim;
    if (!this.quiet || !b.h.sword) return;
    // (the blade's direction is given in the frame of her chest, which may be bent well forward: a second and third pass take
    // up what the first leaves)
    for (let pass = 0; pass < 3; pass++) {
      b.h.bladeWorld(_base, _tip);
      const under = (b.G.stage?.groundY || 0) + .012 - Math.min(_tip.y, _base.y);
      if (under <= .002) return;
      A.add[O.rb + 1] += Math.min(.9, under / Math.max(.3, _base.distanceTo(_tip)) * 1.3);
      A.apply(A.pose);
    }
  }
  // call once a frame, after her root has been placed and turned, before the animator's update
  update(dt) {
    const b = this.b, G = b.G, A = b.anim, add = A.add, s = this.s, P = A.pose;
    const state = b.state || '', name = A.name;
    add.fill(0);
    if (!(dt > 0)) return;
    const quiet = this.quiet = b.alive && !b.dragonActive && !G.cinematic && !(b.broken > 0) && !b.art?.swinging &&
      (state === 'idle' || state === 'recover' || state === 'guard' || state.endsWith('Settle') || state.endsWith('Stance')) &&
      name !== 'run' && name !== 'hit' && name !== 'death';
    this.w += ((quiet ? 1 : 0) - this.w) * (1 - Math.exp(-dt * (quiet ? 6 : 18)));
    // She breathes wherever she is not in a stroke (wb): where she waits — the select screen, the opening of the duel, her
    // change of form; her weight shifts there too (ws) — where she is down, and while she holds a wind-up. A wind-up was a
    // held picture for a third of every fight (measured: tools motion_probe): now her chest and shoulders go on moving
    // under it, a little less than at rest. The pose of the wind-up itself, the glint and the stroke are not touched, and
    // her feet, her blade's own drift and her lean stay with the quiet moments of the fight (w).
    const waits = b.alive && !b.dragonActive && (state === 'wait' || state === 'phase') && name !== 'run' && name !== 'hit' && name !== 'death';
    const down = b.alive && !b.dragonActive && state === 'broken';
    const winds = b.alive && !b.dragonActive && !G.cinematic && !b.art?.swinging && state.endsWith('Wind');
    const wbT = quiet || waits || down ? 1 : winds ? .7 : 0;
    this.wb += (wbT - this.wb) * (1 - Math.exp(-dt * (wbT ? 6 : 18)));
    this.ws += ((quiet || waits ? 1 : 0) - this.ws) * (1 - Math.exp(-dt * (quiet || waits ? 6 : 18)));
    const w = this.w, wb = this.wb, ws = this.ws;
    this.t += dt;
    // how she is actually moving (she is moved by writing her position: there is no velocity to read)
    const mx = b.pos.x - this.px, mz = b.pos.z - this.pz, jump = Math.hypot(mx, mz) > .7;      // (a blink is not a stride)
    const kv = 1 - Math.exp(-dt * 12);
    if (jump) { this.vx = this.vz = 0; } else { this.vx += (mx / dt - this.vx) * kv; this.vz += (mz / dt - this.vz) * kv; }
    this.px = b.pos.x; this.pz = b.pos.z;
    const yaw = b.h.group.rotation.y, c = Math.cos(yaw), sn = Math.sin(yaw);
    const vlx = this.vx * c - this.vz * sn, vlz = this.vx * sn + this.vz * c, speed = Math.hypot(this.vx, this.vz);      // (in her own frame: +x her left, +z ahead)

    // ---- breath
    this.exert = Math.max(0, this.exert - dt * .3);
    const e = this.exert, pant = down ? 1 : 0;      // (down, she fights for her breath)
    this.bp += dt * TAU * s.breath * (1 + 1.05 * e + 1.4 * pant);
    const br = Math.sin(this.bp) * .86 + Math.sin(this.bp * 2 + .9) * .14;      // (in is a little quicker than out)
    const depth = s.depth * (1 + .4 * e) * wb, lift = (br * .5 + .5) * (1 + 1.0 * e) * wb;
    // (a breath opens her chest and lets it settle again: it does not bow her. Out, she comes a quarter of the way forward
    // of the pose that was authored; in, three quarters back of it)
    const bt = br + .5;
    add[O.spine] -= bt * depth * .4; add[O.chest] -= bt * depth;
    add[O.clavR + 2] -= lift * 1.7; add[O.clavL + 2] += lift * 1.7;
    add[O.neck] += bt * depth * .7; add[O.head] += bt * depth * .5;      // (her head stays level while her chest moves under it)
    // (and her arms hold the sword where it is: see `steady`)
    this.st += ((winds || down ? Math.max(.88, s.steady || 0) : (s.steady || 0)) - this.st) * (1 - Math.exp(-dt * 8));
    if (this.st > 0) {
      const phi = bt * depth * 1.4 * Math.PI / 180 * this.st;
      add[O.rb + 1] -= phi * P[O.rb + 2]; add[O.rb + 2] += phi * P[O.rb + 1];
      add[O.rh + 1] -= phi * P[O.rh + 2]; add[O.rh + 2] += phi * P[O.rh + 1];
    }
    // her whole body rises on the breath and settles — standing (lying, there is no floor to rise from: only the chest)
    add[O.hip + 1] += (br * .5 - .5) * s.rise * (1 + .6 * e) * wb * (1 - pant);
    // (spent, she breathes harder — and that is all. She used to carry herself lower and forward until her breath came
    // back: a stoop, every time a string ended)
    if (s.sag) add[O.rh + 1] -= s.sag * e * w;

    // ---- weight
    this.swayAge += dt;
    if (this.swayAge >= this.swaySpan) { this.swayFrom = this.swayTo; this.swayTo = Math.random() * 2 - 1; this.swayAge = 0; this.swaySpan = s.swayT[0] + Math.random() * (s.swayT[1] - s.swayT[0]); }
    const sway = this.swayFrom + (this.swayTo - this.swayFrom) * ease(clamp(this.swayAge / this.swaySpan, 0, 1));
    add[O.hip] += sway * s.sway * ws; add[O.hip + 2] += Math.sin(this.t * .43 + this.ph) * s.sway * .8 * ws;
    add[O.hipR + 2] -= sway * 1.5 * ws; add[O.spine + 2] += sway * 1.1 * ws;
    add[O.chest + 1] += Math.sin(this.t * .37 + this.ph * 2) * 2.2 * ws;
    // the knees are never locked: she rides on them, in her own time (and a little deeper while her breath is short)
    if (s.bounce) add[O.hip + 1] -= (.5 + .5 * Math.sin(this.t * TAU * s.bounceHz + this.ph)) * s.bounce * (1 + .6 * e) * w;
    // the point of the blade
    add[O.rh] += Math.sin(this.t * 1.1 + this.ph) * s.tip * w; add[O.rh + 1] += Math.sin(this.t * 1.7 + this.ph * 2) * s.tip * .7 * w;
    // (and the blade itself is never a fixed line: it rides her breath and wanders a little of its own)
    add[O.rb] += Math.sin(this.t * .9 + 1.7) * s.blade * w; add[O.rb + 1] += (Math.sin(this.t * 1.3 + this.ph) * .5 + br * .5) * s.blade * w;
    // she leans into the way she is going
    add[O.hipR + 2] += clamp(vlx * s.lean, -4, 4) * w; add[O.spine + 2] += clamp(vlx * s.lean * .6, -3, 3) * w;
    add[O.hipR] += clamp(vlz * s.lean * .8, -4, 4) * w;

    // ---- a blow in an opening
    if (this.flinchK > 0) {
      this.flinchT += dt;
      const f = this.flinchK * Math.exp(-this.flinchT * 10) * Math.min(1, this.flinchT / .035);
      add[O.chest] -= f * 9; add[O.spine] -= f * 5; add[O.chest + 2] += f * 5 * this.flinchSide;
      add[O.hip + 2] -= f * .035; add[O.hip + 1] -= f * .015;
      if (this.flinchT > .05 && f < .02) this.flinchK = 0;
    }

    // ---- afloat (no floor under her to step on)
    if (s.hover) {
      add[O.root + 1] += Math.sin(this.t * TAU * s.hoverHz + this.ph) * s.hover * w;
      // her legs trail behind the way she drifts, and never hang quite still
      const tx = clamp(-vlx * .03, -.06, .06) * w, tz = clamp(-vlz * .035, -.07, .07) * w;
      add[O.lf] += tx + Math.sin(this.t * .7 + this.ph) * .006 * w; add[O.lf + 2] += tz + Math.sin(this.t * .9) * .012 * w;
      add[O.rf] += tx + Math.sin(this.t * .6 + 1.3) * .006 * w; add[O.rf + 2] += tz * 1.3 - Math.sin(this.t * .9) * .012 * w;
    }

    // ---- feet
    // Shizuru's individual foot locks also handle her guard. Never put
    // the generic replacement step underneath her own, or the two clocks
    // can lift one ankle twice while she circles a stationary player.
    if (b.art?.waterFeet) {
      this.stroke.update(b,dt,mx,mz,c,sn);
      return;
    }
    const st = s.step, feet = this.feet;
    const ownFeet = !st || Math.abs(P[O.root + 1]) > .03 || Math.abs(P[O.root]) > 1;      // (a pose that leaves the floor or turns on its root keeps its own feet)
    for (const f of feet) { const lx = P[f.o], lz = P[f.o + 2]; f.rx = b.pos.x + lx * c + lz * sn; f.rz = b.pos.z - lx * sn + lz * c; }
    const step = b.art?.step;
    const approach = winds && step && !step.leap && !step.feint && !step.actor &&
      step.wind - step.age > Math.max(step.hitT || .19, step.burstTime || .17) + .19;
    if ((!quiet && !approach) || ownFeet || jump) {
      // not hers to plant: whatever the feet were off by is given back to the clip within a few frames (in her own frame, so
      // that a run or a lunge does not drag them behind her)
      const k = ownFeet || jump ? 0 : Math.exp(-dt * 20);
      for (const f of feet) {
        f.lx *= k; f.lz *= k; f.ly *= k; f.sw = null;
        f.x = f.rx + f.lx * c + f.lz * sn; f.z = f.rz - f.lx * sn + f.lz * c; f.y = f.ly; f.yaw = yaw + wrap(f.yaw - yaw) * k;
      }
      this.sincePlant = 9;
    } else {
      this.sincePlant += dt;
      let swinging = false;
      for (const f of feet) {
        const q = f.sw; if (!q) continue;
        q.t += dt; swinging = true;
        const u = Math.min(1, q.t / q.dur), m = ease(u);
        const tx = f.rx + this.vx * q.lead, tz = f.rz + this.vz * q.lead;      // where the stance will want it when it comes down
        f.x = q.fx + (tx - q.fx) * m; f.z = q.fz + (tz - q.fz) * m; f.y = Math.sin(u * Math.PI) * q.lift;
        f.yaw = q.fyaw + wrap(yaw - q.fyaw) * m;
        if (u >= 1) {
          f.sw = null; f.y = 0; f.yaw = yaw; this.sincePlant = 0; this.lastFoot = f;
          if (quiet && st.sound && b.dist() < 14) G.audio.sfx('step', st.sound[0] * (.6 + .4 * Math.min(1, speed / 1.2)), st.sound[1] * (.94 + Math.random() * .12));
        }
      }
      for (const f of feet) {
        if (f.sw) continue;
        // a planted foot is not dragged: past the reach of the leg it gives, but until then it stays where it was set down
        const dx = f.x - f.rx, dz = f.z - f.rz, far = Math.hypot(dx, dz), reach = .36;
        if (far > reach) { f.x = f.rx + dx / far * reach; f.z = f.rz + dz / far * reach; }
      }
      if (!swinging && this.sincePlant > .04) {
        let best = null, need = 1;
        for (const f of feet) {
          const dx = f.rx - f.x, dz = f.rz - f.z, err = Math.hypot(dx, dz), turn = Math.abs(wrap(yaw - f.yaw));
          let n = err / st.len + turn / .5;
          if (n > 1) {
            // the foot on the side she is going to leads, the other closes after it; and the two take turns
            if (dx * (f.rx - b.pos.x) + dz * (f.rz - b.pos.z) > 0) n += .25;
            if (f === this.lastFoot) n -= .4;
          }
          if (n > need) { need = n; best = f; }
        }
        if (best) {
          const dur = clamp(st.len * 1.35 / Math.max(speed, .55), .11, st.dur);
          best.sw = { t: 0, dur, fx: best.x, fz: best.z, fyaw: best.yaw, lead: speed > .25 ? Math.min(.26, st.len * .5 / speed) : 0, lift: st.lift * (.55 + .45 * Math.min(1, speed / 1.4)) };
        }
      }
      for (const f of feet) { const dx = f.x - f.rx, dz = f.z - f.rz; f.lx = dx * c - dz * sn; f.lz = dx * sn + dz * c; f.ly = f.y; }
    }
    let sx = 0, sz = 0, spread = 0;
    for (const f of feet) {
      add[f.o] += f.lx; add[f.o + 1] += f.ly; add[f.o + 2] += f.lz;
      add[f.or + 1] += clamp(wrap(f.yaw - yaw) * 57.2958, -38, 38);
      sx += f.lx; sz += f.lz; spread += Math.hypot(f.lx, f.lz);
    }
    // her hips ride between her feet, and sink a little when the stance is stretched; over the standing foot while the other is in the air
    add[O.hip] += sx * .18; add[O.hip + 2] += sz * .18; add[O.hip + 1] -= Math.min(.03, spread * .07);
    for (let i = 0; i < 2; i++) { const f = feet[i]; if (f.sw) add[O.hip] += P[feet[1 - i].o] * .13 * Math.sin(Math.min(1, f.sw.t / f.sw.dur) * Math.PI); }
    this.stroke.update(b,dt,mx,mz,c,sn);
  }
}
