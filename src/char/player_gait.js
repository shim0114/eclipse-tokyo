// Player motion lives on the same clock as the footfall cues. The clip's
// first half is a right step, its second half a left step. Units are metres.
import { CH } from './anim.js';
export const C = Object.fromEntries(CH.map((name, i) => [name, 3 * i]));
const turn = Math.PI * 2;
const sat = x => Math.min(1, Math.max(0, x));
const ease = x => { x = sat(x); return x * x * (3 - 2 * x); };

// Position in fractions of a full stride. During support the slope is -1:
// local foot travel exactly cancels the root moving over the supporting leg.
// Quadratic arcs at toe-off and heel strike join a cubic return with zero
// velocity at both extrema. No per-frame planting state to lose on a cut.
function stride(t, h) {
  const release = 2 * h, coast = .94 * h, reach = .78 * h;
  if (t < release) return h - t;
  if (t < release + coast) {
    const u = t - release;
    return -h - u * (1 - .5 * u / coast);
  }
  if (t > 1 - reach) {
    const u = 1 - t;
    return h + u * (1 - .5 * u / reach);
  }
  return -h - .5 * coast + (2 * h + .5 * (reach + coast)) *
    ease((t - release - coast) / (1 - reach - release - coast));
}

function runFoot(p, t, sign, metres, side, front, pace) {
  const f = sign > 0 ? C.lf : C.rf, fr = f + 3, k = f + 6;
  const lateral = Math.abs(side), back = Math.max(0, -front);
  // Side-steps use a wider base and a brief floor contact. In a backpedal
  // the knee still folds to the front and the heel no longer kicks high.
  const support = Math.min(.082 - .011 * back, .110 / Math.max(.1, metres * lateral));
  const travel = stride(t, support) * metres;
  const lift = ease((t - 1.34 * support) / (.42 - 1.34 * support)) * (1 - ease((t - .48) / .51));
  const toe = ease((t - 1.37 * support) / .20) * (1 - ease((t - .42) / .37));
  const heel = ease((t - .73) / .16) * (1 - ease((t - .89) / .11));
  const width = .073 + .140 * ease(lateral * 3);
  const sweep = width + side * sign * travel;
  const pitch = (58 * toe - 10 * heel) * (.35 + .65 * pace) * (.24 + .76 * Math.max(0, front));
  const rise = (.085 + .233 * pace) * (1 - .52 * lateral - .42 * back);
  // Allow for the boot pivoting about its toe. The trailing foot comes up
  // before the long extension behind the body.
  p[f] = sign * (sweep + lift * .009);
  p[f + 1] = .115 + lift * rise + .0014 * Math.max(0, pitch) + .041 * heel;
  p[f + 2] = -.018 + front * travel + .073 * lateral * sign;
  p[fr] = pitch;
  p[fr + 1] = side * 12 + sign * (2.5 + 2 * lift);
  p[fr + 2] = -side * lift * 8;
  p[k] = .058 * sign + side * .19;
  p[k + 2] = 1;
}

export function runCycle(p, phase, speed, angle, frequency, strideScale = 1) {
  const side = Math.sin(angle)*strideScale, front = Math.cos(angle)*strideScale, lateral = Math.abs(side);
  const pace = sat(speed / 6.4), metres = Math.min(3.75, speed / frequency);
  const lean = (.24 + .76 * Math.max(0, front)) * (.32 + .68 * pace);
  const drive = (.33 + .67 * pace) * (1 - .48 * lateral);
  const a = phase * turn, hip = Math.cos(a + .15), shoulder = Math.cos(a - .28);
  const arm = Math.cos(a - .49), weight = Math.cos(2 * (a - .53));
  // The lowest point follows contact. The sternum opposes the turning hips,
  // the shoulder and then the wrist arrive late. Keep the eye line level.
  p[C.hip] = -.021 * Math.cos(a - .48) + .014 * side;
  p[C.hip + 1] = -.069 - .013 * pace - (.011 + .022 * pace) * weight;
  p[C.hip + 2] = .018 * front;
  p[C.hipR] = 17 * lean + 1.6 * weight;
  p[C.hipR + 1] = 10 * hip * drive * front;
  p[C.hipR + 2] = -3.6 * Math.cos(a - .36) * drive - 6 * side;
  p[C.spine] = 5.5 * lean - .65 * weight;
  p[C.spine + 1] = -6 * Math.cos(a - .08) * drive * front;
  p[C.spine + 2] = 1.8 * shoulder * drive + side * 2;
  p[C.chest] = 4.3 * lean - .85 * weight;
  p[C.chest + 1] = -11 * shoulder * drive * front + 5 * side;
  p[C.chest + 2] = 3.1 * Math.cos(a - .56) * drive;
  p[C.neck] = -8 * lean;
  p[C.head] = -13 * lean;
  p[C.head + 1] = 5 * Math.cos(a - .64) * drive * front - 4 * side;
  p[C.head + 2] = -.9 * shoulder + side * 2;
  p[C.clavL + 1] = -6 * arm * drive * front;
  p[C.clavL + 2] = 2.4 * Math.cos(a - .71) * drive;
  p[C.clavR + 1] = 3.2 * arm * drive * front;
  p[C.clavR + 2] = 2.1 * Math.cos(a - .41) * drive;
  const reach = arm * drive * front;
  p[C.lh] = .235 - .058 * reach + .045 * lateral;
  p[C.lh + 1] = -.199 + .062 * reach + .063 * reach * reach - .025 * Math.sin(2 * a - .33);
  p[C.lh + 2] = .059 + .277 * reach + .083 * lateral;
  p[C.lp + 1] = -.28 - .33 * reach;
  p[C.lhr] = 12 + 9 * reach;
  p[C.lhr + 2] = -17 + 6 * Math.sin(a - .67);
  p[C.rh] = -.302 - .014 * Math.sin(a - .1);
  p[C.rh + 1] = -.21 - .022 * Math.cos(2 * a - 1.5) + .019 * reach;
  p[C.rh + 2] = -.217 - .063 * reach;
  p[C.rb] = -.39 + .091 * Math.sin(a - .7);
  p[C.rb + 1] = -.085 + .063 * Math.cos(2 * a - 2.04) + .034 * Math.cos(a - .75);
  p[C.rb + 2] = -.93;
  runFoot(p, phase, -1, metres, side, front, pace);
  runFoot(p, (phase + .5) % 1, 1, metres, side, front, pace);
  // Contact with a wall and a direction change both shorten the stride.
  // Lower the ankles and heels as well, or the knees run in place.
  const step = ease(speed/1.3) * (.29 + .71*strideScale);
  if (step < 1) for (const f of [C.lf,C.rf]) {
    p[f+1] = .115 + (p[f+1]-.115)*step;
    p[f+3] *= step;
  }
}

// Short, sliding steps with no bob in the guard. Keep the forward foot in
// front even while retreating and both hands free for the next parry.
export function guardCycle(p, phase, x, z, weight) {
  if (weight < .0001) return;
  const a = phase * turn;
  p[C.hip] -= .017 * Math.cos(a - 1) * weight;
  p[C.hip + 1] -= .009 * Math.cos(2 * a - 1.4) * weight;
  p[C.hipR + 1] += 3 * Math.cos(a) * weight;
  p[C.chest + 1] -= 2.3 * Math.cos(a - .23) * weight;
  for (let i = 0; i < 2; ++i) {
    const f = i ? C.lf : C.rf, t = (phase + .5 * i) % 1;
    const s = stride(t, .146);
    const air = ease((t - .292) / .29) * (1 - ease((t - .62) / .36));
    p[f] += stride(t, .109) * x * .54 + (i ? 1 : -1) * .071 * Math.abs(x);
    p[f + 1] += air * .073 * weight;
    p[f + 2] += s * z * .54;
    p[f + 3] = p[f + 3] * (1 - weight) + air * 11 * weight;
  }
}
