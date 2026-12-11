// Heroine animation clips. Angles in degrees; hands in chest space; feet in root space (metres).
import { compileClip } from './anim.js';

// The fighting stance: low, side-on, the blade held back and down along the rear leg (waki-gamae), the open hand out in front.
const READY = {
  hip: [-0.012, -0.065, 0.008], hipR: [4, -24, 1], spine: [3, 10, -2], chest: [3, 15, -2], neck: [-4, 8, 0], head: [-6, 12, 2],
  rh: [-0.31, -0.3, -0.16], rb: [-0.5, -0.3, -0.81], rp: [-0.7, -0.2, -0.7],
  lh: [0.16, -0.02, 0.3], lp: [0.7, -0.7, -0.1], lhr: [0, 0, -20],
  lf: [0.075, 0.115, 0.225], lfr: [0, 4, 0], lk: [0.035, 0, 1],
  rf: [-0.095, 0.115, -0.21], rfr: [5, -14, 0], rk: [-0.035, 0, 1],
};
// At ease: a small shift onto the right leg, soft shoulders and the free foot
// slightly forward. Knees and toes follow the leg line without turning out.
const STAND = {
  hip: [-0.018, -0.01, 0.0], hipR: [-0.6, -5, -2.8], spine: [-1, 2, 2.2], chest: [-2.5, 3, 2.2], neck: [0, 1, -0.8], head: [1, 3, -1.8],
  rh: [-0.24, -0.25, 0.01], rb: [-0.3, -0.84, 0.42], rp: [-0.7, -0.3, -0.7],
  lh: [0.185, -0.17, 0.03], lp: [0.8, -0.1, -0.6], lhr: [20, 0, -35],
  lf: [0.054, 0.118, 0.068], lfr: [8, 4, 0], lk: [0.015, 0, 1],
  rf: [-0.062, 0.115, -0.02], rfr: [0, -4, 0], rk: [-0.015, 0, 1],
};

// 決め (a duel won): the blade laid on her right shoulder, the left hand on her hip, the weight on the right leg and the left
// foot set forward and turned out, shoulders a little open and the head turned to the lens.
const TRIUMPH = {
  hip: [-0.03, -0.015, 0.0], hipR: [0, -12, -5], spine: [0, 5, 4], chest: [-4, 9, 4], neck: [0, 5, -2], head: [-2, 18, -6],
  rh: [-0.17, 0.1, 0.17], rb: [-0.14, 0.5, -0.85], rp: [-0.5, -0.8, 0.3],
  lh: [0.19, -0.17, 0.03], lp: [0.8, -0.1, -0.6], lhr: [20, 0, -35],
  lf: [0.13, 0.118, 0.12], lfr: [0, 24, 0], lk: [0.22, 0, 1],
  rf: [-0.07, 0.115, -0.04], rfr: [0, -10, 0], rk: [-0.03, 0, 1],
};

// The run: well forward, the blade trailing low behind her, long strides.
const RUN_BASE = {
  hip: [0, -0.07, 0.03], hipR: [22, 0, 0], spine: [6, 0, 0], chest: [5, 0, 0], neck: [-9, 0, 0], head: [-13, 0, 0],
  rh: [-0.31, -0.22, -0.26], rb: [-0.3, -0.05, -0.95], rp: [-0.6, 0.2, -0.8],
  lh: [0.22, -0.2, 0.1], lp: [0.7, -0.3, -0.6],
  lk: [0.1, 0, 1], rk: [-0.1, 0, 1],
};

const defs = {
  stand: {
    dur: 4.8, loop: true, base: STAND, keys: [
      { t: 0 }, { t: 2.4, hip: [-0.021, -0.013, 0.002], chest: [-2, 3, 2.5], head: [1.5, 5, -2.2], rh: [-0.243, -0.255, 0.014], lf: [0.054, 0.119, 0.066] },
    ],
  },
  // at ease, now and then: a hand up through her hair, the head tipped into it, and back to the hip (the title screen)
  preen: {
    dur: 2.8, base: STAND, keys: [
      { t: 0 },
      { t: 0.5, ease: 'io', hip: [-0.015, -0.012, 0.0], chest: [-5, 2, 4], neck: [2, -4, 4], head: [4, -6, 8], lh: [0.2, -0.05, 0.1], lhr: [0, 0, 0] },
      { t: 1.0, ease: 'io', chest: [-6, 2, 4], neck: [2, -4, 4], head: [4, -8, 8], lh: [0.115, 0.4, 0.045], lp: [0.9, 0.2, 0.2], lhr: [-30, 0, 40] },
      { t: 1.5, ease: 'io', chest: [-6, 4, 5], neck: [0, 2, -2], head: [-2, 8, -6], lh: [0.17, 0.3, -0.03], lp: [0.9, 0.2, 0.0], lhr: [-20, 0, 30] },
      { t: 2.1, ease: 'io', lh: [0.2, -0.05, 0.08], lhr: [10, 0, -15] },
      { t: 2.8, ease: 'io' },
    ],
  },
  ready: {
    dur: 2.4, loop: true, base: READY, keys: [
      { t: 0 }, { t: 1.2, hip: [-0.012, -0.075, 0.012], chest: [4, 15, -2], rh: [-0.31, -0.312, -0.172], lh: [0.16, -0.032, 0.294] },
    ],
  },
  run: {
    dur: 0.62, loop: true, base: RUN_BASE, keys: [
      // right foot contact
      { t: 0, ease: 'lin', hip: [0, -0.1, 0.03], hipR: [23, 11, -3], chest: [5, -17, 3], head: [-13, 6, 0], rf: [-0.07, 0.13, 0.45], rfr: [-16, 0, 0], lf: [0.07, 0.24, -0.52], lfr: [60, 0, 0], lh: [0.19, -0.14, 0.3], lp: [0.6, -0.6, -0.5], rh: [-0.31, -0.23, -0.29] },
      // passing (left swings through, knee high)
      { t: 0.155, ease: 'lin', hip: [0, -0.03, 0.03], hipR: [20, 0, 0], chest: [5, 0, 0], rf: [-0.07, 0.115, -0.06], rfr: [6, 0, 0], lf: [0.08, 0.5, -0.02], lfr: [44, 0, 0], lh: [0.23, -0.24, 0.04], rh: [-0.31, -0.21, -0.25] },
      // left foot contact
      { t: 0.31, ease: 'lin', hip: [0, -0.1, 0.03], hipR: [23, -11, 3], chest: [5, 17, -3], head: [-13, -6, 0], lf: [0.07, 0.13, 0.45], lfr: [-16, 0, 0], rf: [-0.07, 0.24, -0.52], rfr: [60, 0, 0], lh: [0.26, -0.25, -0.24], lp: [0.7, 0.1, -0.7], rh: [-0.31, -0.23, -0.22] },
      // passing (right swings through)
      { t: 0.465, ease: 'lin', hip: [0, -0.03, 0.03], hipR: [20, 0, 0], chest: [5, 0, 0], lf: [0.07, 0.115, -0.06], lfr: [6, 0, 0], rf: [-0.08, 0.5, -0.02], rfr: [44, 0, 0], lh: [0.23, -0.24, 0.02], rh: [-0.31, -0.21, -0.26] },
    ],
  },
  // --- combo ---
  a1: { // rising diagonal: low right -> high left. She coils down to the right, then the whole body unwinds upward with the blade
    dur: 0.5, base: READY, keys: [
      { t: 0 },
      { t: 0.07, ease: 'out', hip: [0, -0.15, -0.02], hipR: [11, -50, 0], chest: [9, -16, 0], head: [-8, 26, 0], rh: [-0.36, -0.36, -0.22], rb: [-0.4, -0.62, -0.68], lh: [0.2, -0.02, 0.32] },
      { t: 0.125, ease: 'lin', hip: [0, -0.12, 0.06], hipR: [9, -8, 0], chest: [8, 14, -5], rh: [-0.12, -0.2, 0.36], rb: [-0.5, -0.28, 0.82], rf: [-0.12, 0.125, 0.04], rfr: [10, -30, 0], lh: [0.26, -0.14, 0.06] },
      { t: 0.175, ease: 'out', hip: [0, -0.06, 0.12], hipR: [3, 28, 0], chest: [-8, 38, 7], head: [-2, -30, 0], neck: [-2, -14, 0], rh: [0.24, 0.32, 0.3], rb: [0.66, 0.74, 0.1], rp: [-0.5, -0.6, -0.4], rf: [-0.1, 0.115, 0.32], rfr: [0, -10, 0], rk: [-0.2, 0, 1], lf: [0.13, 0.16, -0.18], lfr: [36, 30, 0], lk: [0.5, 0, 1], lh: [0.32, -0.3, -0.26], lp: [0.7, 0.2, -0.7] },
      { t: 0.3, ease: 'out', hip: [0, -0.05, 0.12], hipR: [3, 32, 0], chest: [-10, 44, 9], head: [-2, -34, 0], neck: [-2, -16, 0], rh: [0.3, 0.4, 0.22], rb: [0.52, 0.8, -0.3], rp: [-0.5, -0.6, -0.4], rf: [-0.1, 0.115, 0.32], rfr: [0, -10, 0], rk: [-0.2, 0, 1], lf: [0.13, 0.16, -0.18], lfr: [36, 30, 0], lk: [0.5, 0, 1], lh: [0.33, -0.3, -0.3], lp: [0.7, 0.2, -0.7] },
      { t: 0.5, ease: 'io' },
    ],
  },
  a2: { // horizontal backhand: left -> right, the blade arm ending straight out, the hips turned right through
    dur: 0.5, base: READY, keys: [
      { t: 0, hip: [0, -0.05, 0.12], hipR: [3, 32, 0], chest: [-10, 44, 9], head: [-2, -34, 0], neck: [-2, -16, 0], rh: [0.3, 0.4, 0.22], rb: [0.52, 0.8, -0.3], rp: [-0.5, -0.6, -0.4], rf: [-0.1, 0.115, 0.32], rfr: [0, -10, 0], rk: [-0.2, 0, 1], lf: [0.13, 0.16, -0.18], lfr: [36, 30, 0], lk: [0.5, 0, 1], lh: [0.33, -0.3, -0.3], lp: [0.7, 0.2, -0.7] },
      { t: 0.06, ease: 'out', hip: [0, -0.1, 0.08], hipR: [6, 36, 0], chest: [2, 50, 0], head: [-4, -40, 0], neck: [-2, -16, 0], rh: [0.26, 0.12, 0.16], rb: [0.86, 0.14, -0.5], rp: [-0.2, -0.9, -0.2], rf: [-0.1, 0.115, 0.32], rfr: [0, -10, 0], rk: [-0.2, 0, 1], lf: [0.13, 0.16, -0.18], lfr: [36, 30, 0], lk: [0.5, 0, 1], lh: [0.28, -0.26, -0.12] },
      { t: 0.11, ease: 'lin', hip: [0, -0.12, 0.08], hipR: [8, 4, 0], chest: [6, 4, 0], head: [-4, 0, 0], rh: [-0.02, 0.05, 0.46], rb: [0.45, 0.02, 0.9], rp: [-0.5, -0.8, -0.2], rf: [-0.11, 0.115, 0.3], rfr: [0, -14, 0], rk: [-0.2, 0, 1], lf: [0.14, 0.14, -0.14], lfr: [24, 30, 0], lk: [0.5, 0, 1], lh: [0.2, -0.16, 0.14] },
      { t: 0.16, ease: 'out', hip: [0, -0.13, 0.07], hipR: [8, -36, 0], chest: [5, -42, -5], head: [-4, 40, 0], neck: [-2, 22, 0], rh: [-0.44, 0.04, 0.12], rb: [-0.9, 0.04, -0.42], rp: [-0.3, -0.8, -0.5], rf: [-0.13, 0.115, 0.26], rfr: [0, -34, 0], rk: [-0.5, 0, 1], lf: [0.15, 0.13, -0.12], lfr: [18, 20, 0], lk: [0.3, 0, 1], lh: [0.12, -0.04, 0.24], lp: [0.6, -0.7, -0.2] },
      { t: 0.3, ease: 'out', hip: [0, -0.13, 0.07], hipR: [8, -40, 0], chest: [5, -48, -5], head: [-4, 42, 0], neck: [-2, 24, 0], rh: [-0.44, 0.02, 0.04], rb: [-0.8, 0.02, -0.6], rp: [-0.3, -0.8, -0.5], rf: [-0.13, 0.115, 0.26], rfr: [0, -34, 0], rk: [-0.5, 0, 1], lf: [0.15, 0.13, -0.12], lfr: [18, 20, 0], lk: [0.3, 0, 1], lh: [0.14, 0.0, 0.28], lp: [0.6, -0.7, -0.2] },
      { t: 0.5, ease: 'io' },
    ],
  },
  a3: { // two-handed diagonal cut: she stretches up to the right, then drops through it into a long, low lunge
    dur: 0.56, base: READY, keys: [
      { t: 0, hip: [0, -0.13, 0.07], hipR: [8, -40, 0], chest: [5, -48, -5], head: [-4, 42, 0], neck: [-2, 24, 0], rh: [-0.44, 0.02, 0.04], rb: [-0.8, 0.02, -0.6], rp: [-0.3, -0.8, -0.5], rf: [-0.13, 0.115, 0.26], rfr: [0, -34, 0], rk: [-0.5, 0, 1], lf: [0.15, 0.13, -0.12], lfr: [18, 20, 0], lk: [0.3, 0, 1], lh: [0.14, 0.0, 0.28], lp: [0.6, -0.7, -0.2] },
      { t: 0.09, ease: 'out', hip: [0, -0.02, 0.0], hipR: [-4, -24, 0], spine: [-8, 0, 0], chest: [-14, -18, 0], head: [8, 24, 0], neck: [2, 10, 0], rh: [-0.12, 0.5, 0.0], rb: [-0.3, 0.72, -0.62], rp: [-0.8, -0.2, -0.3], lg: 1, lp: [0.8, -0.3, 0.1], rf: [-0.14, 0.115, 0.1], rfr: [0, -30, 0], rk: [-0.5, 0, 1], lf: [0.12, 0.22, 0.12], lfr: [20, 10, 0], lk: [0.2, 0, 1] },
      { t: 0.145, ease: 'lin', hip: [0, -0.12, 0.12], hipR: [10, 0, 0], spine: [4, 0, 0], chest: [10, 6, 0], head: [-8, 0, 0], rh: [-0.02, 0.16, 0.44], rb: [0.02, 0.5, 0.86], rp: [-0.8, -0.4, -0.2], lg: 1, lp: [0.8, -0.4, 0.1], rf: [-0.16, 0.115, -0.14], rfr: [12, -40, 0], rk: [-0.6, 0, 1], lf: [0.1, 0.12, 0.44], lfr: [-6, 6, 0], lk: [0.2, 0, 1] },
      { t: 0.195, ease: 'out', hip: [0, -0.26, 0.2], hipR: [22, 22, 0], spine: [9, 4, 0], chest: [20, 22, 0], head: [-22, -18, 0], neck: [-9, -8, 0], rh: [0.2, -0.32, 0.32], rb: [0.52, -0.64, 0.58], rp: [-0.8, -0.2, -0.4], lg: 1, lp: [0.8, -0.2, -0.3], rf: [-0.18, 0.15, -0.4], rfr: [40, -40, 0], rk: [-0.5, 0, 1], lf: [0.1, 0.115, 0.5], lfr: [0, 6, 0], lk: [0.25, 0, 1] },
      { t: 0.34, ease: 'out', hip: [0, -0.27, 0.2], hipR: [22, 24, 0], spine: [9, 4, 0], chest: [21, 24, 0], head: [-22, -20, 0], neck: [-9, -8, 0], rh: [0.21, -0.33, 0.29], rb: [0.56, -0.64, 0.5], rp: [-0.8, -0.2, -0.4], lg: 1, lp: [0.8, -0.2, -0.3], rf: [-0.18, 0.15, -0.4], rfr: [40, -40, 0], rk: [-0.5, 0, 1], lf: [0.1, 0.115, 0.5], lfr: [0, 6, 0], lk: [0.25, 0, 1] },
      { t: 0.56, ease: 'io' },
    ],
  },
  a4: { // spinning sweep (root yaw does the full turn): she rises out of the lunge onto one foot, the blade arm out straight, and lands low
    dur: 0.62, base: READY, keys: [
      { t: 0, hip: [0, -0.27, 0.2], hipR: [22, 24, 0], spine: [9, 4, 0], chest: [21, 24, 0], head: [-22, -20, 0], neck: [-9, -8, 0], rh: [0.21, -0.33, 0.29], rb: [0.56, -0.64, 0.5], rp: [-0.8, -0.2, -0.4], lg: 1, lp: [0.8, -0.2, -0.3], rf: [-0.18, 0.15, -0.4], rfr: [40, -40, 0], rk: [-0.5, 0, 1], lf: [0.1, 0.115, 0.5], lfr: [0, 6, 0], lk: [0.25, 0, 1] },
      { t: 0.1, ease: 'out', root: [35, 0, 0], hip: [0, -0.18, 0.02], hipR: [10, 22, 0], chest: [6, 34, 0], head: [-6, -32, 0], rh: [0.28, -0.02, 0.2], rb: [0.9, 0.1, -0.35], rp: [-0.2, -0.9, -0.3], lg: 0, lh: [0.3, -0.1, -0.1], rf: [-0.1, 0.115, -0.06], rfr: [10, -10, 0], rk: [-0.2, 0, 1], lf: [0.09, 0.115, 0.06], lfr: [4, 10, 0], lk: [0.2, 0, 1] },
      { t: 0.2, ease: 'lin', root: [-110, 0.06, 0], hip: [0, -0.08, 0.0], hipR: [2, -10, 0], chest: [0, -32, 0], head: [-4, 10, 0], rh: [-0.42, 0.06, 0.2], rb: [-0.75, 0.03, 0.66], rp: [-0.3, -0.9, -0.3], lh: [0.2, -0.02, 0.2], lp: [0.8, -0.4, -0.2], rf: [-0.08, 0.13, 0.0], rfr: [20, -10, 0], rk: [-0.3, 0, 1], lf: [0.1, 0.34, -0.14], lfr: [50, 10, 0], lk: [0.5, 0, 1] },
      { t: 0.32, ease: 'lin', root: [-280, 0.06, 0], hip: [0, -0.08, 0.0], hipR: [2, -16, 0], chest: [0, -42, 0], head: [-4, 14, 0], rh: [-0.46, 0.06, 0.08], rb: [-0.95, 0.03, 0.2], rp: [-0.3, -0.9, -0.3], lh: [0.2, -0.02, 0.2], lp: [0.8, -0.4, -0.2], rf: [-0.08, 0.13, 0.0], rfr: [20, -10, 0], rk: [-0.3, 0, 1], lf: [0.1, 0.34, -0.14], lfr: [50, 10, 0], lk: [0.5, 0, 1] },
      { t: 0.42, ease: 'out', root: [-360, 0, 0], hip: [0, -0.2, 0.05], hipR: [10, -38, 0], chest: [6, -44, 0], head: [-6, 44, 0], neck: [0, 24, 0], rh: [-0.44, 0.0, -0.04], rb: [-0.72, 0.0, -0.7], rp: [-0.3, -0.9, -0.3], lh: [0.22, -0.02, 0.28], lp: [0.7, -0.6, -0.2], rf: [-0.2, 0.115, -0.2], rfr: [6, -54, 0], rk: [-0.8, 0, 0.6], lf: [0.12, 0.115, 0.28], lfr: [0, 6, 0], lk: [0.2, 0, 1] },
      { t: 0.62, ease: 'io', root: [-360, 0, 0] },
    ],
  },
  a5: { // leaping overhead smash: a deep crouch, then up — arched back at the top with the blade behind her head — and down on one knee
    dur: 0.86, base: READY, keys: [
      { t: 0, hip: [0, -0.2, 0.05], hipR: [10, -38, 0], chest: [6, -44, 0], head: [-6, 44, 0], neck: [0, 24, 0], rh: [-0.44, 0.0, -0.04], rb: [-0.72, 0.0, -0.7], rp: [-0.3, -0.9, -0.3], lh: [0.22, -0.02, 0.28], lp: [0.7, -0.6, -0.2], rf: [-0.2, 0.115, -0.2], rfr: [6, -54, 0], rk: [-0.8, 0, 0.6], lf: [0.12, 0.115, 0.28], lfr: [0, 6, 0], lk: [0.2, 0, 1] },
      { t: 0.1, ease: 'out', hip: [0, -0.3, 0.0], hipR: [24, -10, 0], chest: [14, -10, 0], head: [-20, 10, 0], rh: [-0.2, -0.22, 0.1], rb: [-0.3, 0.3, -0.9], lg: 1, rf: [-0.12, 0.115, -0.1], rfr: [4, -20, 0], rk: [-0.4, 0, 1], lf: [0.11, 0.115, 0.12], lfr: [0, 8, 0] },
      { t: 0.24, ease: 'out', root: [0, 0.72, 0], hip: [0, -0.02, -0.06], hipR: [-18, 0, 0], spine: [-12, 0, 0], chest: [-22, 0, 0], head: [12, 0, 0], rh: [-0.04, 0.5, -0.08], rb: [0.0, 0.3, -0.95], rp: [-0.9, 0.1, -0.2], lg: 1, lp: [0.9, 0.1, -0.2], rf: [-0.1, 0.46, -0.3], rfr: [60, -6, 0], rk: [-0.3, 0, 1], lf: [0.1, 0.56, 0.16], lfr: [30, 6, 0], lk: [0.2, 0, 1] },
      { t: 0.33, ease: 'in', root: [0, 0.56, 0], hip: [0, -0.02, 0.0], hipR: [-6, 0, 0], spine: [-6, 0, 0], chest: [-8, 0, 0], head: [4, 0, 0], rh: [-0.03, 0.48, 0.1], rb: [0.0, 0.85, -0.4], rp: [-0.9, 0.1, -0.2], lg: 1, lp: [0.9, 0.1, -0.2], rf: [-0.1, 0.38, -0.3], rfr: [54, -6, 0], rk: [-0.3, 0, 1], lf: [0.1, 0.48, 0.24], lfr: [20, 6, 0], lk: [0.2, 0, 1] },
      { t: 0.4, ease: 'in', root: [0, 0, 0], hip: [0, -0.36, 0.16], hipR: [30, 6, 0], spine: [14, 0, 0], chest: [26, 6, 0], head: [-28, -4, 0], neck: [-10, 0, 0], rh: [0.03, -0.2, 0.46], rb: [0.05, 0.7, 0.71], rp: [-0.9, -0.2, -0.3], lg: 1, lp: [0.9, -0.2, -0.3], rf: [-0.18, 0.2, -0.42], rfr: [56, -30, 0], rk: [-0.5, 0, 1], lf: [0.11, 0.115, 0.46], lfr: [0, 8, 0], lk: [0.25, 0, 1] },
      { t: 0.6, ease: 'out', root: [0, 0, 0], hip: [0, -0.36, 0.16], hipR: [30, 6, 0], spine: [14, 0, 0], chest: [26, 6, 0], head: [-26, -4, 0], neck: [-10, 0, 0], rh: [0.03, -0.21, 0.44], rb: [0.05, 0.72, 0.69], rp: [-0.9, -0.2, -0.3], lg: 1, lp: [0.9, -0.2, -0.3], rf: [-0.18, 0.2, -0.42], rfr: [56, -30, 0], rk: [-0.5, 0, 1], lf: [0.11, 0.115, 0.46], lfr: [0, 8, 0], lk: [0.25, 0, 1] },
      { t: 0.86, ease: 'io' },
    ],
  },
  // the riposte: out of a parry she draws the hilt back to her shoulder and drives the point straight through (player.js plays it in
  // place of the third stroke when a parry has just been made)
  rip: {
    dur: 0.56, base: READY, keys: [
      { t: 0, hip: [0, -0.14, 0.05], hipR: [6, 10, 0], chest: [-2, 34, -6], head: [-4, -24, 0], rh: [0.16, 0.24, 0.3], rb: [0.3, 0.9, -0.35], rp: [-0.6, -0.7, -0.2], lh: [0.32, -0.18, -0.16], lp: [0.7, 0.1, -0.6] },
      { t: 0.07, ease: 'out', hip: [0, -0.16, -0.05], hipR: [10, -48, 0], chest: [6, -30, 0], head: [-6, 36, 0], neck: [-2, 18, 0], rh: [-0.24, 0.02, 0.17], rb: [0.98, 0.05, 0.2], rp: [-0.6, -0.5, -0.6], lh: [0.42, 0.0, 0.04], lp: [0.6, -0.7, 0.2], rf: [-0.19, 0.115, -0.2], rfr: [10, -58, 0], lf: [0.11, 0.115, 0.22] },
      { t: 0.15, ease: 'out', hip: [0, -0.2, 0.22], hipR: [14, 24, 0], chest: [12, 34, 0], head: [-12, -30, 0], neck: [-4, -12, 0], rh: [-0.57, 0.04, 0.26], rb: [-0.85, -0.02, 0.53], rp: [-0.5, -0.8, -0.2], lh: [0.41, -0.25, -0.14], lp: [0.7, 0.2, -0.7], lf: [0.1, 0.115, 0.52], lfr: [0, 6, 0], lk: [0.25, 0, 1], rf: [-0.18, 0.16, -0.44], rfr: [44, -40, 0], rk: [-0.5, 0, 1] },
      { t: 0.34, ease: 'out', hip: [0, -0.21, 0.22], hipR: [14, 26, 0], chest: [12, 36, 0], head: [-12, -32, 0], neck: [-4, -12, 0], rh: [-0.575, 0.04, 0.255], rb: [-0.86, -0.03, 0.51], rp: [-0.5, -0.8, -0.2], lh: [0.41, -0.26, -0.16], lp: [0.7, 0.2, -0.7], lf: [0.1, 0.115, 0.52], lfr: [0, 6, 0], lk: [0.25, 0, 1], rf: [-0.18, 0.16, -0.44], rfr: [44, -40, 0], rk: [-0.5, 0, 1] },
      { t: 0.56, ease: 'io' },
    ],
  },
  // --- evasion / defence ---
  dash: { // the dodge: low and long, both arms swept back, the trailing leg out straight behind
    dur: 0.34, base: READY, keys: [
      { t: 0, ease: 'out', hip: [0, -0.3, 0.1], hipR: [44, 0, 0], spine: [8, 0, 0], chest: [10, 0, 0], neck: [-16, 0, 0], head: [-34, 0, 0], rh: [-0.3, -0.1, -0.36], rb: [-0.2, 0.2, -0.96], rp: [-0.6, 0.3, -0.7], lh: [0.3, -0.1, -0.36], lp: [0.6, 0.3, -0.7], lf: [0.08, 0.15, 0.56], lfr: [-16, 0, 0], lk: [0.1, 0, 1], rf: [-0.09, 0.34, -0.62], rfr: [70, 0, 0], rk: [-0.1, 0, 1] },
      { t: 0.34, ease: 'lin', hip: [0, -0.22, 0.07], hipR: [32, 0, 0], spine: [6, 0, 0], chest: [8, 0, 0], neck: [-12, 0, 0], head: [-24, 0, 0], rh: [-0.3, -0.16, -0.3], rb: [-0.25, 0.08, -0.96], rp: [-0.6, 0.3, -0.7], lh: [0.3, -0.16, -0.28], lp: [0.6, 0.3, -0.7], lf: [0.08, 0.13, 0.42], lfr: [-8, 0, 0], lk: [0.1, 0, 1], rf: [-0.09, 0.28, -0.5], rfr: [58, 0, 0], rk: [-0.1, 0, 1] },
    ],
  },
  backstep: { // a spring backwards off both feet, the back arched, the blade left out in front of her as a guard
    dur: 0.34, base: READY, keys: [
      { t: 0, ease: 'out', root: [0, 0.17, 0], hip: [0, -0.1, -0.1], hipR: [-18, -10, 0], spine: [-6, 0, 0], chest: [-8, 8, 0], head: [12, 4, 0], rh: [-0.16, -0.06, 0.34], rb: [0.3, 0.6, 0.74], lh: [0.26, -0.04, 0.16], lf: [0.1, 0.3, 0.26], lfr: [30, 6, 0], rf: [-0.1, 0.24, 0.06], rfr: [38, -10, 0], rk: [-0.3, 0, 1] },
      { t: 0.34, ease: 'in', root: [0, 0, 0], hip: [0, -0.14, -0.02], hipR: [6, -28, 0], chest: [2, 12, 0], rh: [-0.24, -0.2, 0.2], rb: [0.2, 0.3, 0.9], lh: [0.2, -0.1, 0.24] },
    ],
  },
  guard: {
    dur: 1.6, loop: true, base: READY, keys: [
      { t: 0, hip: [0, -0.1, 0.0], hipR: [5, -20, 0], chest: [3, 10, 0], head: [-6, 8, 0], rh: [-0.1, 0.0, 0.34], rb: [0.64, 0.74, 0.12], rp: [-0.7, -0.6, -0.2], lg: 1, lp: [0.7, -0.6, -0.1] },
      { t: 0.8, hip: [0, -0.108, 0.0], hipR: [5, -20, 0], chest: [4, 10, 0], head: [-6, 8, 0], rh: [-0.1, -0.005, 0.34], rb: [0.64, 0.74, 0.12], rp: [-0.7, -0.6, -0.2], lg: 1, lp: [0.7, -0.6, -0.1] },
    ],
  },
  parry: { // the blow turned: the blade snaps up and across, she sinks under it, the free hand goes back for balance
    dur: 0.42, base: READY, keys: [
      { t: 0, hip: [0, -0.1, 0.0], hipR: [5, -20, 0], chest: [3, 10, 0], rh: [-0.1, 0.0, 0.34], rb: [0.64, 0.74, 0.12], lg: 1 },
      { t: 0.06, ease: 'out', hip: [0, -0.15, 0.05], hipR: [6, 8, 0], chest: [-2, 32, -6], head: [-4, -22, 0], rh: [0.14, 0.22, 0.38], rb: [0.16, 0.96, -0.22], rp: [-0.6, -0.7, -0.2], lg: 0, lh: [0.32, -0.18, -0.14], lp: [0.7, 0.1, -0.6] },
      { t: 0.24, ease: 'out', hip: [0, -0.14, 0.05], hipR: [6, 10, 0], chest: [-2, 34, -6], head: [-4, -24, 0], rh: [0.16, 0.24, 0.3], rb: [0.3, 0.9, -0.35], rp: [-0.6, -0.7, -0.2], lh: [0.32, -0.18, -0.16], lp: [0.7, 0.1, -0.6] },
      { t: 0.42, ease: 'io' },
    ],
  },
  hit: {
    dur: 0.42, base: READY, keys: [
      { t: 0 },
      { t: 0.07, ease: 'out', hip: [0, -0.08, -0.14], hipR: [-12, -14, 0], spine: [-10, 0, 0], chest: [-18, 0, 8], neck: [8, 0, 0], head: [18, 14, 0], rh: [-0.36, -0.12, 0.12], rb: [-0.5, 0.2, 0.84], lh: [0.34, 0.0, 0.1], lp: [0.8, -0.2, -0.3], rf: [-0.2, 0.115, -0.34], lf: [0.12, 0.13, 0.16], lfr: [-14, 4, 0] },
      { t: 0.42, ease: 'io' },
    ],
  },
  death: {
    dur: 1.5, base: READY, keys: [
      { t: 0 },
      { t: 0.25, ease: 'out', hip: [0, -0.1, -0.1], hipR: [-12, 0, 0], chest: [-16, 0, 8], head: [20, 10, 0], rh: [-0.34, -0.14, 0.12], rb: [-0.5, -0.4, 0.84], lh: [0.32, -0.02, 0.12] },
      { t: 0.75, ease: 'in', hip: [0, -0.5, -0.02], hipR: [8, 0, 0], spine: [8, 0, 0], chest: [14, 0, 0], head: [22, 0, 0], rh: [-0.2, -0.36, 0.22], rb: [-0.1, -0.5, 0.95], lh: [0.2, -0.36, 0.18], lf: [0.12, 0.1, -0.3], lfr: [78, 6, 0], lk: [0.1, -0.4, 1], rf: [-0.12, 0.1, -0.3], rfr: [78, -6, 0], rk: [-0.1, -0.4, 1] },
      { t: 1.5, ease: 'io', hip: [0, -0.54, 0.0], hipR: [16, 0, 0], spine: [14, 0, 0], chest: [22, 0, 0], neck: [14, 0, 0], head: [30, 0, 0], rh: [-0.22, -0.3, 0.3], rb: [-0.1, -0.2, 1.0], lh: [0.2, -0.34, 0.26], lf: [0.12, 0.1, -0.3], lfr: [78, 6, 0], lk: [0.1, -0.4, 1], rf: [-0.12, 0.1, -0.3], rfr: [78, -6, 0], rk: [-0.1, -0.4, 1] },
    ],
  },
  // --- charged crescent ---
  charge: {
    dur: 0.9, loop: true, base: READY, keys: [
      { t: 0, hip: [0, -0.17, -0.02], hipR: [10, 26, 0], spine: [4, 6, 0], chest: [8, 30, 0], neck: [-4, -20, 0], head: [-6, -32, 0], rh: [0.22, -0.26, 0.1], rb: [0.52, -0.22, -0.82], rp: [-0.5, -0.8, 0.2], lg: 1, lp: [0.8, -0.3, -0.5], lf: [0.14, 0.115, -0.16], lfr: [4, 36, 0], lk: [0.6, 0, 0.8], rf: [-0.12, 0.115, 0.24], rfr: [0, -8, 0], rk: [-0.2, 0, 1] },
      { t: 0.45, hip: [0, -0.18, -0.02], hipR: [10, 27, 0], spine: [4, 6, 0], chest: [9, 31, 0], neck: [-4, -20, 0], head: [-6, -32, 0], rh: [0.225, -0.262, 0.096], rb: [0.52, -0.2, -0.84], rp: [-0.5, -0.8, 0.2], lg: 1, lp: [0.8, -0.3, -0.5], lf: [0.14, 0.115, -0.16], lfr: [4, 36, 0], lk: [0.6, 0, 0.8], rf: [-0.12, 0.115, 0.24], rfr: [0, -8, 0], rk: [-0.2, 0, 1] },
    ],
  },
  heavy: {
    dur: 0.62, base: READY, keys: [
      { t: 0, hip: [0, -0.17, -0.02], hipR: [10, 26, 0], chest: [8, 30, 0], head: [-6, -32, 0], rh: [0.22, -0.26, 0.1], rb: [0.52, -0.22, -0.82], lg: 1, lf: [0.14, 0.115, -0.16], lfr: [4, 36, 0], lk: [0.6, 0, 0.8], rf: [-0.12, 0.115, 0.24], rfr: [0, -8, 0], rk: [-0.2, 0, 1] },
      { t: 0.07, ease: 'lin', hip: [0, -0.15, 0.06], hipR: [8, 4, 0], chest: [6, 2, 0], head: [-6, 0, 0], rh: [0.04, -0.04, 0.44], rb: [0.5, 0.02, 0.86], rp: [-0.5, -0.8, 0.0], lg: 0.4, lh: [0.24, -0.12, 0.1], lf: [0.14, 0.115, -0.2], lfr: [10, 36, 0], lk: [0.6, 0, 0.8], rf: [-0.12, 0.115, 0.3], rfr: [0, -8, 0], rk: [-0.2, 0, 1] },
      { t: 0.13, ease: 'out', hip: [0, -0.2, 0.12], hipR: [10, -36, 0], chest: [6, -48, -5], head: [-6, 46, 0], neck: [0, 26, 0], rh: [-0.45, 0.04, 0.1], rb: [-0.9, 0.06, -0.42], rp: [-0.3, -0.8, -0.5], lg: 0, lh: [0.3, -0.1, -0.12], lp: [0.8, 0, -0.6], lf: [0.14, 0.13, -0.24], lfr: [22, 36, 0], lk: [0.6, 0, 0.8], rf: [-0.12, 0.115, 0.32], rfr: [0, -8, 0], rk: [-0.2, 0, 1] },
      { t: 0.36, ease: 'out', hip: [0, -0.19, 0.12], hipR: [10, -40, 0], chest: [6, -54, -5], head: [-6, 50, 0], neck: [0, 26, 0], rh: [-0.45, 0.02, 0.02], rb: [-0.82, 0.04, -0.58], rp: [-0.3, -0.8, -0.5], lh: [0.3, -0.1, -0.14], lp: [0.8, 0, -0.6], lf: [0.14, 0.13, -0.24], lfr: [22, 36, 0], lk: [0.6, 0, 0.8], rf: [-0.12, 0.115, 0.32], rfr: [0, -8, 0], rk: [-0.2, 0, 1] },
      { t: 0.62, ease: 'io' },
    ],
  },
  // --- skill: dash-through ---
  skillStart: {
    dur: 0.14, base: READY, keys: [
      { t: 0 },
      { t: 0.14, ease: 'out', hip: [0, -0.24, -0.04], hipR: [26, -10, 0], chest: [12, -6, 0], head: [-28, 10, 0], rh: [-0.28, -0.22, -0.26], rb: [-0.3, 0.0, -0.95], lh: [0.2, -0.2, 0.26], lf: [0.1, 0.115, 0.26], rf: [-0.14, 0.14, -0.3], rfr: [30, -30, 0] },
    ],
  },
  skillEnd: {
    dur: 0.62, base: READY, keys: [
      { t: 0, ease: 'lin', hip: [0, -0.28, 0.12], hipR: [22, 18, 0], spine: [6, 4, 0], chest: [10, 26, 0], neck: [-8, -10, 0], head: [-20, -22, 0], rh: [-0.3, 0.06, -0.26], rb: [-0.6, 0.32, -0.72], rp: [-0.4, -0.7, -0.5], lh: [0.26, -0.2, 0.2], lp: [0.8, -0.4, -0.2], lf: [0.1, 0.115, 0.44], lfr: [0, 6, 0], lk: [0.25, 0, 1], rf: [-0.16, 0.15, -0.36], rfr: [36, -36, 0], rk: [-0.5, 0, 1] },
      { t: 0.3, ease: 'out', hip: [0, -0.27, 0.12], hipR: [22, 20, 0], spine: [6, 4, 0], chest: [10, 28, 0], neck: [-8, -10, 0], head: [-20, -22, 0], rh: [-0.3, 0.05, -0.28], rb: [-0.6, 0.26, -0.76], rp: [-0.4, -0.7, -0.5], lh: [0.26, -0.2, 0.2], lp: [0.8, -0.4, -0.2], lf: [0.1, 0.115, 0.44], lfr: [0, 6, 0], lk: [0.25, 0, 1], rf: [-0.16, 0.15, -0.36], rfr: [36, -36, 0], rk: [-0.5, 0, 1] },
      { t: 0.62, ease: 'io' },
    ],
  },
  // --- ultimate poses ---
  // 八相, closer: both hands at the right shoulder, the blade laid back over it on a long diagonal behind her head, so it
  // crosses the whole frame. The body turns away, the face comes round to the lens, chin down, head tilted: the face stays
  // clear of the steel, which lights the edge of her hair. This anticipation pose is separate from every damaging clip.
  // the cut-in (drawn live): coiled low over the blade, she rises into 八相 in one stroke, overshoots a touch and settles —
  // her hair, sleeves and body follow through while the art is named. From .3 s on it is the held stance of the portrait.
  // Her body is side-on to the lens (the chest 53° off it); her face is brought round to within 20° of it.
  cutin: {
    dur: 1.0, base: STAND, keys: [
      { t: 0, hip: [-0.014,-0.085,0.02], hipR: [6,-52,3], spine: [6,14,2], chest: [8,22,0], neck: [6,12.25,-2], head: [24,30.4,-6],
        rh: [-0.1,0.0,0.2], rb: [-0.2,0.55,-0.8], re: [-0.6,-0.5,0.2], rp: [-0.8,-0.35,-0.2],
        lg: 1, lh: [-0.02,0.12,0.22], lp: [0.6,-0.7,0.1], lhr: [0,0,0] },
      { t: 0.17, ease: 'out', hip: [-0.014,0.004,0.0], hipR: [1,-38,2], spine: [-1,9,1], chest: [-8,13,-1], neck: [0,7.25,-2], head: [7,23.4,-10],
        rh: [-0.12,0.09,0.16], rb: [-0.45,0.8,-0.42], re: [-0.6,-0.5,0.2], rp: [-0.8,-0.35,-0.2],
        lg: 1, lh: [-0.02,0.2,0.2], lp: [0.6,-0.7,0.1], lhr: [0,0,0] },
      { t: 0.3, hip: [-0.014,-0.022,0.004], hipR: [2,-40,2], spine: [0,10,1], chest: [-5,14,-1], neck: [1,8.25,-2], head: [9,24.4,-10],
        rh: [-0.12,0.08,0.16], rb: [-0.45,0.78,-0.43], re: [-0.6,-0.5,0.2], rp: [-0.8,-0.35,-0.2],
        lg: 1, lh: [-0.02,0.2,0.2], lp: [0.6,-0.7,0.1], lhr: [0,0,0] },
      { t: 1.0, ease: 'lin', hip: [-0.014,-0.024,0.004], hipR: [2,-41,2], spine: [0,10,1], chest: [-5,15,-1], neck: [1,8.25,-2], head: [10,25.4,-10],
        rh: [-0.12,0.083,0.162], rb: [-0.45,0.78,-0.43], re: [-0.6,-0.5,0.2], rp: [-0.8,-0.35,-0.2],
        lg: 1, lh: [-0.02,0.2,0.2], lp: [0.6,-0.7,0.1], lhr: [0,0,0] },
    ],
  },
  ultA: {
    dur: 1.0, base: STAND, keys: [
      { t: 0, hip: [0, -0.01, 0], hipR: [0, -14, 0], spine: [-2, 4, 0], chest: [-4, 10, 0], neck: [0, 0, 0], head: [2, 0, 0], rh: [0.0, 0.02, 0.3], rb: [0.02, 1.0, 0.06], re: [1, 0, 0.2], rp: [-0.8, -0.6, 0.0], lh: [0.3, -0.24, -0.06], lp: [0.8, -0.2, -0.5], lhr: [0, 0, -20], lf: [0.07, 0.115, 0.03], lfr: [0, 10, 0], lk: [0.2, 0, 1], rf: [-0.1, 0.115, -0.07], rfr: [0, -24, 0], rk: [-0.3, 0, 1] },
      { t: 1.0, ease: 'lin', hip: [0, -0.02, 0], hipR: [0, -16, 0], spine: [-2, 4, 0], chest: [-5, 12, 0], neck: [0, 0, 0], head: [3, 0, 0], rh: [0.0, 0.04, 0.3], rb: [0.02, 1.0, 0.02], re: [1, 0, 0.2], rp: [-0.8, -0.6, 0.0], lh: [0.3, -0.24, -0.06], lp: [0.8, -0.2, -0.5], lhr: [0, 0, -20], lf: [0.07, 0.115, 0.03], lfr: [0, 10, 0], lk: [0.2, 0, 1], rf: [-0.1, 0.115, -0.07], rfr: [0, -24, 0], rk: [-0.3, 0, 1] },
    ],
  },
  ultB: {
    dur: 1.2, base: READY, keys: [
      { t: 0, hip: [0, -0.3, 0.1], hipR: [20, 30, 0], spine: [4, 6, 0], chest: [6, 34, 4], neck: [-4, -18, 0], head: [-12, -30, 0], rh: [-0.36, 0.2, -0.2], rb: [-0.7, 0.5, -0.5], rp: [-0.3, -0.8, -0.4], lh: [0.24, -0.26, 0.16], lp: [0.8, -0.4, -0.2], lf: [0.12, 0.115, 0.46], lfr: [0, 10, 0], lk: [0.3, 0, 1], rf: [-0.18, 0.15, -0.4], rfr: [36, -40, 0], rk: [-0.6, 0, 1] },
      { t: 1.2, ease: 'lin', hip: [0, -0.29, 0.1], hipR: [20, 31, 0], spine: [4, 6, 0], chest: [6, 35, 4], neck: [-4, -18, 0], head: [-12, -30, 0], rh: [-0.36, 0.2, -0.21], rb: [-0.7, 0.48, -0.52], rp: [-0.3, -0.8, -0.4], lh: [0.24, -0.26, 0.16], lp: [0.8, -0.4, -0.2], lf: [0.12, 0.115, 0.46], lfr: [0, 10, 0], lk: [0.3, 0, 1], rf: [-0.18, 0.15, -0.4], rfr: [36, -40, 0], rk: [-0.6, 0, 1] },
    ],
  },
  // ---- the lobby: what she does while she waits (each starts and ends at ease, so any of them can follow any other)
  // the rain: her face turns up to it and the free hand comes out, palm up, to feel it fall
  lobbyRain: {
    dur: 5.6, base: STAND, keys: [
      { t: 0 },
      { t: 1.0, ease: 'io', hip: [-0.017, -0.01, -0.004], spine: [-4, 5, 2], chest: [-9, 8, 2], neck: [-8, 6, 2], head: [-15, 12, 3], lh: [0.32, -0.1, 0.29], lp: [0.3, -0.9, -0.4], lhr: [45, 180, 0] },
      { t: 2.3, ease: 'io', hip: [-0.016, -0.01, -0.005], spine: [-4, 5, 2], chest: [-10, 9, 2], neck: [-9, 5, 2], head: [-18, 9, 4], lh: [0.325, -0.07, 0.3], lp: [0.3, -0.9, -0.4], lhr: [50, 180, 0] },
      { t: 3.5, ease: 'io', spine: [-3, 5, 4], chest: [-8, 8, 3], neck: [-5, 6, 0], head: [-7, 15, -2], lh: [0.32, -0.11, 0.29], lp: [0.3, -0.9, -0.4], lhr: [40, 180, 0] },
      { t: 4.6, ease: 'io', lh: [0.21, -0.14, 0.12], lhr: [30, 60, -20] },
      { t: 5.6, ease: 'io' },
    ],
  },
  // the weight goes over to the other leg and the hand comes off the hip; after a while, back again
  lobbyShift: {
    dur: 7.0, base: STAND, keys: [
      { t: 0 },
      { t: 0.55, ease: 'io', hip: [-0.004, -0.01, 0.0], hipR: [-0.6, -1, -0.5], spine: [-1, 1, 0.5], chest: [-2.5, 1, 0.5], lf: [0.055, 0.128, 0.044], lfr: [6, 4, 0], lh: [0.2, -0.24, 0.03], lhr: [8, 0, -20] },
      { t: 1.2, ease: 'io', hip: [0.018, -0.01, 0.0], hipR: [-0.6, 5, 2.8], spine: [-1, -2, -2.2], chest: [-2.5, -3, -2.2], neck: [0, -1, 0.8], head: [1, -3, 1.8], lf: [0.062, 0.115, -0.02], lfr: [0, 4, 0], lk: [0.015, 0, 1], rf: [-0.054, 0.118, 0.068], rfr: [8, -4, 0], rk: [-0.015, 0, 1], lh: [0.215, -0.33, 0.01], lp: [0.8, -0.1, -0.6], lhr: [0, 0, -8] },
      { t: 3.6, ease: 'io', hip: [0.021, -0.013, 0.002], hipR: [-0.6, 5, 3], spine: [-1, -2, -2.2], chest: [-2, -3, -2.5], neck: [0, -1, 0.8], head: [1.5, -5, 2.2], lf: [0.062, 0.115, -0.02], lfr: [0, 4, 0], lk: [0.015, 0, 1], rf: [-0.054, 0.119, 0.066], rfr: [8, -4, 0], rk: [-0.015, 0, 1], lh: [0.217, -0.332, 0.014], lp: [0.8, -0.1, -0.6], lhr: [0, 0, -8] },
      { t: 5.4, ease: 'io', hip: [0.018, -0.01, 0.0], hipR: [-0.6, 5, 2.8], spine: [-1, -2, -2.2], chest: [-2.5, -3, -2.2], neck: [0, -1, 0.8], head: [1, -3, 1.8], lf: [0.062, 0.115, -0.02], lfr: [0, 4, 0], lk: [0.015, 0, 1], rf: [-0.054, 0.118, 0.068], rfr: [8, -4, 0], rk: [-0.015, 0, 1], lh: [0.215, -0.33, 0.01], lp: [0.8, -0.1, -0.6], lhr: [0, 0, -8] },
      { t: 6.1, ease: 'io', hip: [-0.006, -0.01, 0.0], hipR: [-0.6, -2, -1], spine: [-1, 1, 1], chest: [-2.5, 2, 1], rf: [-0.058, 0.126, 0.012], rfr: [6, -4, 0], lh: [0.2, -0.24, 0.03], lhr: [10, 0, -22] },
      { t: 7.0, ease: 'io' },
    ],
  },
  // the blade brought up across her and looked along, edge to the light, and let down again
  lobbyBlade: {
    dur: 5.2, base: STAND, keys: [
      { t: 0 },
      { t: 1.0, ease: 'io', hip: [-0.017, -0.012, 0.0], spine: [-2, -2, 2.2], chest: [-3, -5, 2.2], neck: [-2, -6, 0], head: [-6, -12, -2], rh: [-0.3, -0.1, 0.24], rb: [0.06, 0.98, 0.18], rp: [-0.8, -0.5, -0.2] },
      { t: 2.1, ease: 'io', hip: [-0.017, -0.012, 0.0], spine: [-2, -2, 2.2], chest: [-3, -6, 2.2], neck: [-3, -7, 0], head: [-9, -14, -3], rh: [-0.295, -0.085, 0.245], rb: [0.14, 0.97, 0.2], rp: [-0.8, -0.5, -0.2] },
      { t: 3.3, ease: 'io', hip: [-0.017, -0.012, 0.0], spine: [-2, -2, 2.2], chest: [-3, -5, 2.2], neck: [-2, -6, 0], head: [-5, -11, -2], rh: [-0.3, -0.1, 0.24], rb: [0.04, 0.99, 0.16], rp: [-0.8, -0.5, -0.2] },
      { t: 4.2, ease: 'io', rh: [-0.27, -0.2, 0.1], rb: [-0.1, -0.2, 0.97] },
      { t: 5.2, ease: 'io' },
    ],
  },
  victory: { // the blade flicked clean and lowered; a hand through her hair; then at ease, hand on hip
    dur: 3.4, base: STAND, keys: [
      { t: 0, hip: [0, -0.105, 0], hipR: [8, -36, 2], chest: [3, 15, -2], rh: [-0.31, -0.3, -0.16], rb: [-0.5, -0.3, -0.81], lh: [0.16, -0.06, 0.3], lhr: [0, 0, -20], lf: [0.11, 0.115, 0.26], lfr: [0, 4, 0], lk: [0.15, 0, 1], rf: [-0.19, 0.115, -0.26], rfr: [10, -58, 0], rk: [-0.85, 0, 0.5] },
      { t: 0.3, ease: 'out', hip: [0, -0.05, 0], hipR: [2, 12, 0], chest: [-6, 28, 0], head: [-2, -18, 0], rh: [0.14, 0.36, 0.26], rb: [0.4, 0.9, 0.0], lh: [0.26, -0.2, -0.12], lhr: [0, 0, 0], lf: [0.11, 0.115, 0.12], lfr: [0, 14, 0], lk: [0.2, 0, 1], rf: [-0.1, 0.115, -0.1], rfr: [0, -20, 0], rk: [-0.3, 0, 1] },
      { t: 0.52, ease: 'in', hip: [-0.01, -0.04, 0], hipR: [2, -12, -2], chest: [3, -16, 2], head: [0, 14, 0], rh: [-0.38, -0.2, 0.14], rb: [-0.62, -0.72, 0.3], lh: [0.22, -0.16, 0.02], lhr: [0, 0, 0], lf: [0.1, 0.115, 0.1], lfr: [0, 14, 0], lk: [0.2, 0, 1], rf: [-0.09, 0.115, -0.06], rfr: [0, -16, 0], rk: [-0.2, 0, 1] },
      { t: 1.0, ease: 'io', lh: [0.2, -0.1, 0.1], lhr: [0, 0, 0], head: [0, 2, 0] },
      { t: 1.5, ease: 'io', chest: [-6, 2, 4], neck: [2, -4, 4], head: [4, -8, 8], lh: [0.115, 0.4, 0.045], lp: [0.9, 0.2, 0.2], lhr: [-30, 0, 40] },
      { t: 1.95, ease: 'io', chest: [-6, 4, 5], neck: [0, 2, -2], head: [-2, 8, -6], lh: [0.17, 0.3, -0.03], lp: [0.9, 0.2, 0.0], lhr: [-20, 0, 30] },
      { t: 2.5, ease: 'io' },
      { t: 3.4, ease: 'io', hip: [-0.021, -0.013, 0.002], chest: [-2, 3, 2.5], head: [1.5, 5, -2.2] },
    ],
  },
  // 決め: a duel won. The blade is flicked clean, turned once over the wrist and laid on her shoulder; the free hand goes to
  // her hip, the weight to one leg, and she looks over at whoever is watching. (triumphIdle holds it: she breathes.)
  triumph: {
    dur: 1.7, base: TRIUMPH, keys: [
      { t: 0, hip: [0, -0.105, 0], hipR: [8, -36, 2], spine: [0, 0, 0], chest: [3, 15, -2], neck: [0, 0, 0], head: [0, 0, 0], rh: [-0.31, -0.3, -0.16], rb: [-0.5, -0.3, -0.81], rp: [-0.7, -0.2, -0.7], lh: [0.16, -0.06, 0.3], lp: [0.7, -0.7, -0.1], lhr: [0, 0, -20], lf: [0.11, 0.115, 0.26], lfr: [0, 4, 0], lk: [0.15, 0, 1], rf: [-0.19, 0.115, -0.26], rfr: [10, -58, 0], rk: [-0.85, 0, 0.5] },
      { t: 0.28, ease: 'out', hip: [0, -0.05, 0], hipR: [2, 12, 0], spine: [0, 0, 0], chest: [-6, 28, 0], neck: [0, 0, 0], head: [-2, -18, 0], rh: [0.14, 0.36, 0.26], rb: [0.4, 0.9, 0.0], rp: [-0.7, -0.2, -0.7], lh: [0.26, -0.2, -0.12], lp: [0.7, -0.7, -0.1], lhr: [0, 0, 0], lf: [0.11, 0.115, 0.12], lfr: [0, 14, 0], lk: [0.2, 0, 1], rf: [-0.1, 0.115, -0.1], rfr: [0, -20, 0], rk: [-0.3, 0, 1] },
      { t: 0.5, ease: 'in', hip: [-0.01, -0.04, 0], hipR: [2, -12, -2], spine: [0, 0, 0], chest: [3, -16, 2], neck: [0, 0, 0], head: [0, 14, 0], rh: [-0.38, -0.2, 0.14], rb: [-0.62, -0.72, 0.3], rp: [-0.7, -0.2, -0.7], lh: [0.22, -0.16, 0.02], lp: [0.8, -0.1, -0.6], lhr: [0, 0, 0], lf: [0.1, 0.115, 0.1], lfr: [0, 14, 0], lk: [0.2, 0, 1], rf: [-0.09, 0.115, -0.06], rfr: [0, -16, 0], rk: [-0.2, 0, 1] },
      { t: 0.86, ease: 'io', hip: [-0.02, -0.02, 0], hipR: [0, -6, -3], chest: [-5, -4, 2], head: [-4, 6, 0], rh: [-0.3, 0.2, 0.26], rb: [-0.25, 0.9, 0.36], rp: [-0.6, -0.6, 0.2] },
      { t: 1.2, ease: 'out', rb: [-0.14, 0.62, -0.77] },
      { t: 1.34, ease: 'io', rb: [-0.14, 0.44, -0.89], hip: [-0.032, -0.022, 0] },
      { t: 1.7, ease: 'io' },
    ],
  },
  triumphIdle: {
    dur: 4.6, loop: true, base: TRIUMPH, keys: [
      { t: 0 }, { t: 2.3, hip: [-0.034, -0.018, 0.002], chest: [-5, 9, 4.6], head: [-2, 19, -6.5], rh: [-0.172, 0.106, 0.172], lf: [0.13, 0.119, 0.118] },
    ],
  },
};

let compiled = null;
// Retain forward lunges and all attack timings, while bringing the knees and
// toes into the direction of travel. These values affect only this heroine
// clip collection; the original Mikage has its own untouched collection.
function alignCombatLegs(pose) {
  const out = { ...pose };
  for (const side of ['l','r']) {
    const foot=pose[side+'f'],turn=pose[side+'fr'],knee=pose[side+'k'];
    if(foot){out[side+'f']=foot.slice();const x=foot[0];out[side+'f'][0]=Math.sign(x)*(Math.min(Math.abs(x),.10)+Math.max(0,Math.abs(x)-.10)*.38);}
    if(turn){out[side+'fr']=turn.slice();out[side+'fr'][1]=Math.max(-20,Math.min(20,turn[1]*.62));}
    if(knee){out[side+'k']=knee.slice();out[side+'k'][0]=Math.max(-.12,Math.min(.12,knee[0]*.30));out[side+'k'][2]=Math.max(.9,knee[2]);}
  }
  return out;
}
// ---- the sequel's movement: she leaves the ground. (Height is the controller's; these are only how she holds herself.) ----
const AIR = {
  hip: [0, 0.0, 0.0], hipR: [6, 0, 0], spine: [-2, 0, 0], chest: [-6, 0, 0], neck: [0, 0, 0], head: [-4, 0, 0],
  rh: [-0.3, -0.2, -0.2], rb: [-0.25, -0.2, -0.94], rp: [-0.7, 0.1, -0.7],
  lh: [0.24, -0.06, 0.16], lp: [0.8, -0.4, -0.4],
  lf: [0.08, 0.36, 0.14], lfr: [28, 2, 0], lk: [0.08, 0, 1],
  rf: [-0.09, 0.2, -0.2], rfr: [58, -4, 0], rk: [-0.08, 0, 1],
};
defs.jump = { // off the ground: from the push, up into a long line with the front knee lifted
  dur: 0.3, base: AIR, keys: [
    { t: 0, ease: 'out', hip: [0, -0.2, 0.03], hipR: [20, 0, 0], chest: [8, 0, 0], head: [-14, 0, 0], lf: [0.08, 0.13, 0.12], lfr: [0, 2, 0], rf: [-0.09, 0.13, -0.14], rfr: [20, -4, 0], lh: [0.2, -0.24, -0.12], rh: [-0.3, -0.24, -0.28] },
    { t: 0.3, ease: 'out' },
  ],
};
defs.fall = { // coming down: arms out for balance, legs loose, looking where she will land
  dur: 1.1, loop: true, base: AIR, keys: [
    { t: 0, ease: 'io', hipR: [2, 0, 0], chest: [2, 0, 0], head: [6, 0, 0], lf: [0.11, 0.26, 0.08], lfr: [22, 6, 0], rf: [-0.11, 0.2, -0.08], rfr: [40, -6, 0], lh: [0.34, 0.04, 0.04], lp: [0.9, 0.1, -0.3], rh: [-0.36, -0.06, -0.1], rb: [-0.55, 0.25, -0.8] },
    { t: 0.55, ease: 'io', hipR: [4, 0, 0], chest: [3, 0, 0], head: [8, 0, 0], lf: [0.11, 0.29, 0.1], lfr: [26, 6, 0], rf: [-0.11, 0.18, -0.1], rfr: [44, -6, 0], lh: [0.35, 0.07, 0.02], lp: [0.9, 0.1, -0.3], rh: [-0.37, -0.03, -0.12], rb: [-0.55, 0.3, -0.78] },
  ],
};
defs.land = { // the knees take it, and she is up again
  dur: 0.26, base: STAND, keys: [
    { t: 0, ease: 'out', hip: [0, -0.3, 0.04], hipR: [26, 0, 0], spine: [6, 0, 0], chest: [10, 0, 0], head: [-18, 0, 0], lf: [0.12, 0.118, 0.14], lfr: [0, 8, 0], lk: [0.2, 0, 1], rf: [-0.12, 0.115, -0.1], rfr: [10, -10, 0], rk: [-0.2, 0, 1], lh: [0.26, -0.2, 0.14], rh: [-0.3, -0.22, -0.1] },
    { t: 0.26, ease: 'io' },
  ],
};
defs.spin = { // the second jump: one full turn in the air, knees drawn up, the blade carried round level
  dur: 0.46, base: AIR, keys: [
    { t: 0, ease: 'lin', root: [0, 0, 0], hip: [0, 0.02, 0], hipR: [10, 0, 0], chest: [4, 20, 0], head: [-4, -10, 0], lf: [0.07, 0.48, 0.12], lfr: [30, 0, 0], rf: [-0.07, 0.42, 0.02], rfr: [40, 0, 0], lh: [0.16, -0.04, 0.2], rh: [-0.34, 0.0, 0.1], rb: [-0.95, 0.1, 0.2] },
    { t: 0.36, ease: 'lin', root: [-360, 0, 0], hip: [0, 0.02, 0], hipR: [10, 0, 0], chest: [4, -20, 0], head: [-4, 10, 0], lf: [0.07, 0.48, 0.12], lfr: [30, 0, 0], rf: [-0.07, 0.42, 0.02], rfr: [40, 0, 0], lh: [0.16, -0.04, 0.2], rh: [-0.34, 0.0, 0.1], rb: [-0.95, 0.1, 0.2] },
    { t: 0.46, ease: 'out', root: [-360, 0, 0] },
  ],
};

export function heroineClips() {
  if (compiled) return compiled;
  const out = {};
  for (const k in defs) {
    const source=defs[k],combat=source.base===READY||k==='victory';
    const def=combat?{...source,base:alignCombatLegs(source.base),keys:source.keys.map(alignCombatLegs)}:source;
    out[k]=compileClip({...def,name:k});
  }
  compiled = out;
  return out;
}
export const HEROINE_CLIP_DEFS = defs;
export const POSE_READY = READY, POSE_STAND = STAND;
