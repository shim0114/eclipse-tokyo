import { prepareCutinGrip } from './cutin_grip.js';
import { POSE_N, sampleClip } from './anim.js';
import { FootedAnimator } from './footed_anim.js';
import { playerEvasions } from './clips_heroine.js';
import { C, runCycle, guardCycle } from './player_gait.js';

const clamp = (x, l, h) => Math.min(h, Math.max(l, x));
const velLimit = new Float32Array(POSE_N).fill(7);
for (const name of ['hipR', 'spine', 'chest', 'head', 'neck', 'root', 'clavR', 'clavL', 'lhr', 'lfr', 'rfr'])
  velLimit.fill(160, C[name], C[name] + 3);
velLimit.fill(1.5, C.hip, C.hip + 3);
velLimit[C.root + 1] = 1.5;
velLimit[C.lg] = 0;

// Monotone cubic Hermite interpolation. Adjacent intervals can be 50 ms
// and 250 ms. Share the velocity at each key in seconds, and bring only
// the channels that actually reverse direction to rest there.
const tangents = new WeakMap();
function slopes(keys) {
  if (tangents.has(keys)) return tangents.get(keys);
  const m = keys.map(() => new Float32Array(POSE_N));
  for (let i = 1; i + 1 < keys.length; i++) {
    const a = keys[i - 1], b = keys[i], c = keys[i + 1];
    const h = b.t - a.t, k = c.t - b.t;
    if (h <= 0 || k <= 0) continue;
    for (let j = 0; j < POSE_N; j++) {
      const u = (b.pose[j] - a.pose[j]) / h, v = (c.pose[j] - b.pose[j]) / k;
      if (u * v > 0) m[i][j] = 3 * (h + k) / ((h + 2 * k) / u + (2 * h + k) / v);
    }
  }
  tangents.set(keys, m);
  return m;
}

// Direction keys live on a sphere. Taking a chord through the centre made
// the long arcs almost stationary at either end and extremely fast halfway.
// Use a great circle for the long turn, keeping the cubic tangent terms.
function arc(p, a, b, t) {
  const i = C.rb;
  const x = a[i], y = a[i+1], z = a[i+2], u = b[i], v = b[i+1], w = b[i+2];
  const dot = x*u + y*v + z*w;
  if (dot > .65) return;
  const len = Math.sqrt((x*x + y*y + z*z) * (u*u + v*v + w*w));
  if (len < 1e-6 || dot < -.9999 * len) return;
  const angle = Math.acos(clamp(dot / len, -1, 1));
  if (angle < .2) return;
  const sin = Math.sin(angle);
  const from = Math.sin((1 - t) * angle) / sin - (1 - t);
  const to = Math.sin(t * angle) / sin - t;
  for (let j = i; j < i + 3; ++j) p[j] += from * a[j] + to * b[j];
}

function sampleFlow(keys, time, p) {
  let i = 0;
  while (i + 1 < keys.length && time >= keys[i + 1].t) ++i;
  const a = keys[i], b = keys[i + 1];
  if (!b || time <= a.t) { p.set(a.pose); return; }
  const m = slopes(keys), h = b.t - a.t, u = (time - a.t) / h, w = 1 - u;
  const s = u * u * (3 - 2 * u), f = u * w * w * h, g = -u * u * w * h;
  for (let j = 0; j < POSE_N; j++) {
    p[j] = a.pose[j] + s * (b.pose[j] - a.pose[j]) + f * m[i][j] + g * m[i + 1][j];
  }
  arc(p, a.pose, b.pose, s);
}

// The pelvis takes the deceleration first. The shoulder, elbow, and wrist
// continue in sequence, with a small reverse motion before the recovery.
// Times are local to the clip and independent of the combat clock.
const recoil = {
  //     catch, span, turn (degrees), sink (metres)
  a1: [.175, .15,  3.1, .011], a2: [.16, .16, -3.5, .014],
  a3: [.195, .18,  2.3, .028], a4: [.42, .18, -4.1, .026],
  a5: [.40, .25,  0.6, .041], rip: [.15, .21, 2.7, .017],
  parry: [.06, .20, 3.2, .016], heavy: [.13, .24, -4.4, .019],
  skillEnd: [0, .29, 2.4, .024], hit: [.07, .22, -2.6, .02],
};
const pulse = t => t > 0 && t < 1 ? 16 * t * t * (1 - t) * (1 - t) : 0;
const ease = x => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
function settle(p, time, [catchTime, span, twist, dip]) {
  const t = (time - catchTime) / span;
  if (t <= 0 || t >= 1) return;
  const load = pulse(t / .56), shoulder = pulse((t - .08) / .66), wrist = pulse((t - .16) / .84);
  p[C.hip + 1] -= dip * load;
  p[C.hipR + 1] += twist * (load - .42 * wrist);
  p[C.chest] += 62 * dip * shoulder;
  p[C.chest + 1] += twist * (.74 * shoulder - .55 * wrist);
  p[C.head] -= 46 * dip * wrist;
  p[C.head + 1] -= twist * shoulder;
  p[C.clavR + 1] += twist * shoulder;
  p[C.rh + 1] -= .42 * dip * wrist;
  p[C.lh + 2] -= .005 * twist * shoulder;
  p[C.lhr + 2] -= twist * 1.7 * wrist;
  p[C.rb + 1] -= dip * 2 * wrist;
}
const flowing = new Set([...Object.keys(recoil), 'dash', 'backstep', 'preen', 'lobbyRain', 'lobbyShift', 'lobbyBlade', 'victory', 'triumph']);

// Preload against the cut, drive from the hips, then let the chest and
// back arm catch up. The crossing pose and root path stay on the authored
// clock, including a player-initiated cancel or a hold on the hit frame.
// Each row is [contact, wind-up, turn direction, compression in metres].
const strokes = {
  a1: [.135, .135, 1, .046], a2: [.12, .12, -1, .028],
  a3: [.16, .16, 1, -.023], a4: [.19, .17, -1, .044],
  rip: [.15, .15, 1, .048], heavy: [.10, .1, -1, .038],
};
function drive(p, time, [contact, span, side, depth]) {
  const t = 1 + (time - contact) / span;
  if (t <= 0 || t >= 1) return;
  const load = pulse(t / .86), release = pulse((t - .46) / .54);
  const lead = 9 * side * (release - .53 * load);
  p[C.hipR + 1] += lead;
  p[C.hip + 1] -= depth * load;
  p[C.hip + 2] += .036 * (release - load);
  p[C.spine + 1] -= .64 * lead;
  p[C.chest + 2] -= 5 * side * load;
  p[C.neck + 2] += 3 * side * load;
  p[C.head + 1] += 6 * side * load;
  p[C.clavR + 1] += 5 * side * (release - load);
  p[C.lh + 2] += .071 * side * (load - release);
  p[C.lhr + 2] -= 12 * side * load;
}
function accent(p, time, name) {
  const stroke = strokes[name];
  if (stroke) drive(p, time, stroke);
  if (name === 'a3' || name === 'a4') {
    // Roll the edge out of the low third cut, carrying the angle into
    // the spin. Lift the hilt with it so the point skims the ground.
    const lift = name === 'a3'
      ? ease((time - .16) / .016) * (1 - ease((time - .41) / .09))
      : 1 - ease(time / .077);
    p[C.rb + 1] += .36 * lift;
    p[C.rh + 1] += .070 * lift;
  } else if (name === 'a5') {
    // Raise the hilt around the outside of the right shoulder. The straight
    // chord passed through her head and folded the arm at the shoulder.
    const scoop = pulse((time - .09) / .20), brace = pulse((time - .06) / .24);
    p[C.rh] -= .217 * scoop;
    p[C.rh + 2] += .22 * scoop;
    p[C.rb] += .10 * scoop;
    p[C.chest + 2] -= 7 * brace;
    p[C.head + 2] += 4 * brace;
    p[C.clavR + 2] -= 8 * brace;
    // Keep the point just over the pavement as the knee takes the landing.
    p[C.rb + 1] += .29 * pulse((time - .328) / .376);
  } else if (name === 'parry') {
    const catchWeight = pulse(time / .132), open = pulse((time - .028) / .185);
    p[C.hip + 1] -= .044 * catchWeight;
    p[C.hip + 2] -= .051 * catchWeight;
    p[C.chest + 2] -= 7 * catchWeight;
    p[C.neck + 2] += 4 * catchWeight;
    p[C.clavR + 2] -= 6 * catchWeight;
    p[C.lh] += .088 * open;
    p[C.lh + 2] -= .116 * open;
    p[C.lhr + 2] -= 18 * open;
    // Sweep out to the side during recovery, clear of the face.
    const sweep = pulse((time - .226) / .178);
    p[C.rh] -= .196 * sweep;
    p[C.rh + 2] += .136 * sweep;
    p[C.rb] -= .65 * sweep;
    p[C.rb + 2] += .46 * sweep;
  } else if (name === 'dash' || name === 'skillEnd') {
    const end = name === 'dash' ? .234 : .127;
    const push = pulse(time / end), drag = pulse((time / end - .16) / 1.05);
    p[C.hip + 2] += .048 * push;
    p[C.spine] += 5 * push;
    p[C.chest + 2] -= 6 * push;
    p[C.neck] -= 5 * push;
    p[C.head + 2] += 4 * push;
    p[C.lh + 2] -= .078 * drag;
    p[C.lhr + 2] -= 10 * drag;
    if (name === 'dash') {
      p[C.rh] -= .046 * drag;
      p[C.rb + 1] -= .182 * drag;
    }
  }
}

// The boots roll over an ellipsoidal toe and a small heel (frame_sculpt.js).
// Project those shapes onto world Y before IK. Clamping only the ankle
// lets the toes disappear through the ground as soon as a heel lifts.
function supportBoot(p, foot) {
  const pitch = p[foot + 3] * Math.PI / 180, bank = p[foot + 5] * Math.PI / 180;
  const x = Math.cos(pitch) * Math.sin(bank), y = Math.cos(pitch) * Math.cos(bank), z = -Math.sin(pitch);
  const heel = .103 * y + .041 * z + .012;
  const toe = .09 * y - .13 * z + Math.sqrt((.033 * x) ** 2 + (.023 * y) ** 2 + (.054 * z) ** 2) + .002;
  const support = Math.max(toe, heel) - p[C.root + 1];
  const h = p[foot + 1], edge = Math.max(0, .004 - Math.abs(support - h));
  p[foot + 1] = Math.max(support, h) + edge * edge / .016;
}

// Guard, run and cut-in infer the edge roll differently. Solve the end
// shape in chest space and turn each arm bone onto it. Interpolating the
// IK direction channels directly can flip a wrist as the elbow folds.
const drawBones = ['clavL','uarmL','farmL','handL','clavR','uarmR','farmR','handR'];
const drawTargets = [C.rh,C.rb,C.rp,C.re,C.lh,C.lp,C.lg,C.lhr,C.clavL,C.clavR];

export class PlayerAnimator extends FootedAnimator {
  constructor(owner, clips) {
    super(owner, { ...clips, ...playerEvasions() });
    prepareCutinGrip(owner);
    this.moveAngle = 0; this.directionalRun = false;
    this.lastPosition = owner.group.position.clone();
    this.lastPose = new Float32Array(POSE_N);
    this.velocity = new Float32Array(POSE_N);
    this.carry = new Float32Array(POSE_N);
    this.guardX = 0; this.guardZ = 0;
    this.pace = this.runAge = 0;
    this.plant = new THREE.Vector3();
    this.travelX = 0; this.travelZ = 1;
  }
  play(name, opt = {}) {
    const prev = this.name;
    super.play(name, opt);
    if (name === 'run' && (prev !== name || opt.force)) this.runAge = 0;
    if (!this.blendDur || this.blendT > 0 || (prev === name && !opt.force && this.cur.loop)) return;
    const portrait = name === 'cutin' || name === 'cutinOrbit';
    // Change facing at the cut. Blending in a half turn here would whip the
    // whole figure around before her planted foot even leaves the water.
    if (name === 'cutinOrbit') this.from[C.root] = this.cur.keys[0].pose[C.root];
    if (portrait && this.o.handBasisInv) {
      this.drawFrom = drawBones.map(name => this.rig.b(name).quaternion.clone());
      this.drawTo = sampleClip(this.cur,this.time + this.blendDur*this.speed,new Float32Array(POSE_N));
    }
    // Begin on the foot she has already placed forward.
    if (name === 'run' && opt.time === undefined && this.from[C.lf+2] > this.from[C.rf+2]) this.time = .5 * this.cur.dur;
    this.brake = prev === 'run' && (name === 'stand' || name === 'ready');
    if (this.brake) {
      this.stopFoot = this.from[C.lf+1] < this.from[C.rf+1] ? C.lf : C.rf;
      const ankle = this.o.rig.b(this.stopFoot === C.lf ? 'footL' : 'footR');
      // This is still the last running pose, before this tick's translation.
      this.plant.setFromMatrixPosition(ankle.matrixWorld);
    }
    for (let i = 0; i < POSE_N; i++) {
      this.carry[i] = portrait ? 0 : clamp(this.velocity[i], -velLimit[i], velLimit[i]);
    }
  }
  mixPose(t) {
    const w = t * (1 - t) ** 3 * this.blendDur, p = this.pose;
    // Show more of the incoming gesture in the first display frame.
    // The blend ends on the same frame with zero slope at either end.
    if (strokes[this.name] || this.name === 'parry' || this.name === 'dash' || this.name === 'skillStart')
      t += .62 * t * (1 - t) ** 2;
    super.mixPose(t);
    // A short Hermite tail preserves the outgoing velocity on interruption.
    // Bounded per channel so cancelling a spin never starts a second turn.
    for (let i = 0; i < POSE_N; i++) p[i] += w * this.carry[i];
    arc(p, this.from, this.tmp, t * t * (3 - 2 * t));
    p[C.root + 1] = Math.max(0, p[C.root + 1]);
    if (this.brake) {
      const load = pulse(t), trail = pulse((t - .18) / .82);
      p[C.hip + 1] -= .035 * load;
      p[C.hip + 2] += .026 * load;
      p[C.chest] -= 5 * trail;
      p[C.neck] += 3 * trail;
      p[C.rh + 2] += .041 * trail;
      if (this.footing && this.stopFoot !== undefined) {
        // Catch the residual momentum on the supporting ankle. The back
        // boot follows on a separate arc once the knee has taken the load.
        const g = this.o.group, f = this.stopFoot;
        const x = (this.plant.x - g.position.x) / g.scale.x;
        const z = (this.plant.z - g.position.z) / g.scale.x;
        const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y);
        const dx = x*c-z*s-p[f], dz = x*s+z*c-p[f+2];
        const k = (1-ease((t-.37)/.63)) * Math.min(1, .23/Math.max(.001, Math.hypot(dx,dz)));
        p[f] += k*dx; p[f+2] += k*dz;
        p[f+1] += k*(.115-p[f+1])*ease(t/.29);
        p[(f === C.lf ? C.rf : C.lf)+1] += .041*trail;
      }
    }
  }
  apply(p) {
    if (this.blendT >= this.blendDur || !this.drawTo || (this.name !== 'cutin' && this.name !== 'cutinOrbit')) return super.apply(p);
    for (const k of drawTargets) p.set(this.drawTo.subarray(k,k+3),k);
    super.apply(p);
    const weight = 1-ease(this.blendT/this.blendDur);
    for (let i = 0; i < drawBones.length; i++) {
      this.rig.b(drawBones[i]).quaternion.slerp(this.drawFrom[i],weight);
    }
    this.o.group.updateMatrixWorld(true);
  }
  supportFeet(p) { supportBoot(p, C.lf); supportBoot(p, C.rf); }
  update(dt) {
    // Portrait capture, posing and costume swaps evaluate with dt == 0.
    // They must never inject a velocity or advance the gait.
    if (!(dt > 0)) { super.update(0); return; }
    this.lastPose.set(this.pose);
    super.update(dt);
    this.lastPosition.copy(this.o.group.position);
    for (let i = 0; i < POSE_N; i++) this.velocity[i] = (this.pose[i] - this.lastPose[i]) / dt;
  }
  sample(dt) {
    const p = this.tmp, name = this.name;
    if (flowing.has(name)) {
      sampleFlow(this.cur.keys, this.time, p);
      if (recoil[name]) settle(p, this.time, recoil[name]);
      accent(p, this.time, name);
      if (name === 'parry' && this.parryTurn) {
        // A side catch rolls over the inside toe. Keep the supporting boot
        // down while the other knee clears it and the shoulder comes around.
        const { span, offset } = this.parryTurn;
        const w = pulse(this.time / span) * Math.min(1, Math.abs(offset) / 1.7);
        const side = Math.sign(offset);
        const boot = side > 0 ? C.rf : C.lf;
        p[boot + 1] += .073 * w;
        p[boot + 3] += 16 * w;
        p[C.hip] += .031 * side * w;
        p[C.hip + 1] -= .026 * w;
        p[C.chest + 1] -= 10 * side * w;
        p[C.clavR + 1] -= 4 * side * w;
      }
    } else if (name !== 'run') super.sample();
    if (name === 'ready' || name === 'guard') {
      // Transfer weight between planted feet without moving the focus of
      // the guard. Her free hand follows the exhale a little later.
      const sway = Math.sin(this.t * 2.42) * .68 + Math.sin(this.t * 1.17) * .32;
      const breath = Math.sin(this.t * 1.9 - .58) * this.breath;
      p[C.hip] += .012 * sway;
      p[C.hip + 2] += .011 * sway;
      p[C.hipR + 1] += 2.5 * sway;
      p[C.spine + 2] -= 1.2 * sway;
      p[C.chest + 1] -= 1.65 * sway;
      p[C.clavL + 2] += 1.8 * breath;
      p[C.clavR + 2] -= 1.3 * breath;
      if (name === 'ready') {
        p[C.lh + 1] += .013 * breath;
        p[C.lh + 2] -= .014 * sway;
        p[C.lhr + 2] += 3.8 * Math.sin(this.t * 1.9 - .96);
      }
    }
    if (name !== 'run' && name !== 'guard') {
      if (dt > 0) { this.pace = this.guardX = this.guardZ = 0; this.travelling = false; }
      return;
    }
    const g = this.o.group, dx = g.position.x - this.lastPosition.x, dz = g.position.z - this.lastPosition.z;
    const metres = Math.hypot(dx, dz);
    const rate = dt > 0 && metres < 14 * dt ? 1 / dt : 0;
    const gain = 1 - Math.exp(-28 * dt);
    if (name === 'guard') {
      if (dt > 0) { this.pace = 0; this.travelling = false; }
      const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y);
      this.guardX += (clamp((dx * c - dz * s) * rate, -1.8, 1.8) - this.guardX) * gain;
      this.guardZ += (clamp((dx * s + dz * c) * rate, -1.8, 1.8) - this.guardZ) * gain;
      guardCycle(p, (this.time / .54) % 1, this.guardX, this.guardZ,
        Math.min(1, Math.hypot(this.guardX, this.guardZ) / 1.8));
      return;
    }
    // Filter a planar direction instead of sweeping an angle through a
    // half-turn. A left/right reversal briefly gathers both legs under
    // the pelvis, without inserting a forward stride that was never taken.
    const heading = this.directionalRun ? this.moveAngle : 0;
    const follow = this.runAge > 0 ? -Math.expm1(-dt*22) : 1;
    this.travelX += (Math.sin(heading)-this.travelX)*follow;
    this.travelZ += (Math.cos(heading)-this.travelZ)*follow;
    const angle = Math.atan2(this.travelX,this.travelZ);
    const strideScale = Math.min(1,Math.hypot(this.travelX,this.travelZ));
    // Nominal speed when a stationary turntable previews the run in place.
    const v = rate * metres;
    if (v > .01) this.travelling = true;
    if (dt > 0) this.guardX = this.guardZ = 0;
    // Integrate the smoothed speed analytically over this frame to keep
    // the step phase identical at a steady speed on different displays.
    const avg = dt > 0 ? v + (this.pace - v) * gain / (28 * dt) : this.pace;
    this.pace += (v - this.pace) * gain;
    const inGame = this.footing || this.travelling;
    const pace = inGame ? this.pace : 6.4, mean = inGame ? avg : 6.4;
    const frequency = clamp(.90 + .13 * mean + .23 * Math.abs(Math.sin(angle)) +
      .16 * Math.max(0, -Math.cos(angle)), Math.min(2.55, mean / 3.75), 2.55);
    this.time += dt * (frequency * this.cur.dur - this.speed);
    super.sample();
    runCycle(p, (this.time / this.cur.dur) % 1, pace, angle, frequency, strideScale);
    // The first push leads into a low sprint. Let go of the lean when she
    // slows, strafes or runs backwards. Preserve both planted foot targets.
    const front = Math.max(0, Math.cos(angle))*strideScale;
    const sprint = ease((pace - 5.2) / 4.45);
    this.runAge += dt;
    const drive = this.travelling ? front * (.62 * sprint + .45 * pulse(this.runAge / .236) * Math.min(1, pace / 4)) : 0;
    p[C.hip + 1] -= .039 * drive;
    p[C.hip + 2] += .024 * drive;
    p[C.hipR] += 8 * drive;
    p[C.spine] += 4 * drive;
    p[C.neck] -= 5 * drive;
    p[C.head] -= 6 * drive;
    p[C.rh + 2] -= .076 * drive;
    p[C.rb + 1] -= .20 * drive;
    p[C.lh + 1] += .053 * drive;
  }
}
