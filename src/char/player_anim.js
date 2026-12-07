import { Animator, CH } from './anim.js';

const OFF = Object.fromEntries(CH.map((name, i) => [name, i * 3]));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Only the playable heroine uses directional locomotion. The original Mikage
// and authored attack clips keep their own Animator and their exact poses.
export class PlayerAnimator extends Animator {
  constructor(owner, clips) {
    super(owner, clips);
    this.moveAngle = 0;
    this.directionalRun = false;
    this.movePose = new Float32Array(this.pose.length);
  }
  apply(pose) {
    if (!this.directionalRun || this.name !== 'run' || Math.abs(this.moveAngle) < 1e-4) {
      super.apply(pose); return;
    }
    const P = this.movePose; P.set(pose);
    const side = Math.sin(this.moveAngle), forward = Math.cos(this.moveAngle);
    const lateral = Math.abs(side), back = Math.max(0, -forward);
    for (const name of ['l', 'r']) {
      const foot = OFF[name + 'f'], turn = OFF[name + 'fr'], knee = OFF[name + 'k'];
      const stride = pose[foot + 2] + .018;
      // Short passing steps keep each foot on its own side of the centreline.
      // Turning the entire sagittal stride sideways would cross the legs.
      const x = pose[foot] + side * stride * .20;
      P[foot] = name === 'l' ? clamp(x, .045, .18) : clamp(x, -.18, -.045);
      P[foot + 1] = .115 + (pose[foot + 1] - .115) * (1 - lateral * .5 - back * .2);
      P[foot + 2] = -.018 + stride * forward * (1 - back * .35);
      P[turn] = pose[turn] * Math.max(.18, forward);
      P[turn + 1] = side * 8;
      P[turn + 2] = clamp(-side * pose[turn] * .25, -12, 12);
      P[knee] = name === 'l' ? .035 : -.035;
      P[knee + 2] = 1;
    }
    const hip = OFF.hip, hipR = OFF.hipR;
    P[hip] += side * .012;
    P[hip + 2] *= Math.max(.2, forward);
    P[hipR] *= Math.max(.2, forward);
    P[hipR + 1] *= 1 - lateral * .6 - back * .35;
    P[hipR + 2] = P[hipR + 2] * (1 - lateral * .6) - side * 4;
    P[OFF.spine] *= Math.max(.35, forward);
    super.apply(P);
  }
}
