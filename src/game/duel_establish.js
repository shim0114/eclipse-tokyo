// The opening of a knight's duel: one take of her arena. The stages are built to be seen (duel_arena.js: the monumental
// geometry stands beyond the rim), and in play the camera sits behind カグヤ's shoulder and never shows them whole. So the
// duel opens on the place: an extreme wide view, the two of them small in it, held a little over two seconds while the
// camera drifts — and then the same camera comes down behind her and is the camera of the fight. No cut.
//
// How it is put together (RESEARCH_CHARACTER_AND_COMBAT.md, "ステージ全景のカット"):
// - an establishing shot orients, is wide or extreme wide, and lasts a few seconds — it does not linger;
// - it is joined to a move: a push-in builds anticipation, a crane/boom or a tilt reveals scale, an orbit shows the place;
// - low and wide makes what stands over the frame imposing; a reflecting floor in the foreground gives the frame depth;
//   the subject is kept off the centre (the landmark to one side, the moon to the other, the fighters on the diagonal);
// - the shot ends where play begins (a continuous camera into the fight, as the single-take cameras of recent action games).
// Each knight's stage gets its own move, so that the four do not open alike:
//   purgatory  a low truck along the rim, the crystals and fires sliding against the hanging blade (parallax);
//   glass      a tilt down from the tops of the towers and the moon to the water;
//   ruins      an orbit from the side, under the broken arches, round to the castle front;
//   astral     a boom down from over the white disc, the eclipse coming into the top of the frame.
// A key is { pos, aim, fov }: where the camera is, the point it looks at, its vertical field (16:9; camera.js widens it on
// a tall screen). `from` → `hold` is the drift (t1 seconds); `hold` → the follow camera is the descent (t2 seconds).
// `side`: on which side of her the follow camera comes to rest (-1: on her right, the knight to the left of her in frame).
const SHOTS = {
  regalia: { side: -1, t1: 2.7, t2: 1.95, from: { pos: [5.1,.31,-12.85], aim: [-1.5,6.19,11], fov: 49 }, hold: { pos: [3.32,.83,-11.64], aim:[-.8,5.16,7.4], fov: 42 } },
  purgatory: { side: -1, t1: 2.4, t2: 1.8, from: { pos: [11.9, .72, -14.0], aim: [-2.6, 4.5, 10], fov: 60 }, hold: { pos: [9.0, 1.12, -12.4], aim: [-2, 3.5, 9], fov: 57 } },
  glass:     { side: -1, t1: 2.5, t2: 1.8, from: { pos: [11.6, .85, -13.9], aim: [-3.2, 10.5, 9], fov: 60 }, hold: { pos: [9.6, 1.1, -12.6], aim: [-2, 3.6, 9], fov: 58 } },
  ruins:     { side: -1, t1: 2.5, t2: 1.8, from: { pos: [13.0, 1.75, -8.6], aim: [-4.2, 3.8, 6.5], fov: 60 }, hold: { pos: [9.8, 1.15, -12.4], aim: [-2, 3.6, 9], fov: 58 } },
  astral:    { side: -1, t1: 2.5, t2: 1.8, from: { pos: [10.5, 9.2, -12.2], aim: [-.6, .4, 2.5], fov: 58 }, hold: { pos: [9.2, .55, -12.8], aim: [-.1, 7.97, 8.05], fov: 66 } },      // (low and looking up 18°: the eclipse stands 38° up)
};
export const hasEstablish = (arenaId) => !!SHOTS[arenaId];
export const establishSide = (arenaId) => (SHOTS[arenaId] || {}).side || 1;

const key = (k, narrow) => {
  // (a tall screen sees less to either side: there the camera stands nearer the line behind her, which brings her, the
  // knight and the landmark closer together in the frame — at 9:16 they span 30° of the 48° it shows, instead of 39°)
  const p = [k.pos[0] * (1 - .38 * narrow), k.pos[1], k.pos[2]];
  const dx = k.aim[0] - p[0], dy = k.aim[1] - p[1], dz = k.aim[2] - p[2];
  return { p, yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), fov: k.fov };
};
const H = (s) => [2 * s * s * s - 3 * s * s + 1, s * s * s - 2 * s * s + s, -2 * s * s * s + 3 * s * s, s * s * s - s * s];
const wrap = (a, near) => { while (a - near > Math.PI) a -= Math.PI * 2; while (a - near < -Math.PI) a += Math.PI * 2; return a; };

// end: the follow camera's pose (camera.js followPose). Returns { dur, sayAt, cardOut, fn, advance(dt), skip(), left }.
export function establishShot(arenaId, end, aspect = 1.78) {
  const E = SHOTS[arenaId]; if (!E) return null;
  const narrow = aspect < 1 ? Math.min(1, (1 - aspect) / .44) : 0;
  const A = key(E.from, narrow), B = key(E.hold, narrow), C = key({ pos: end.pos, aim: end.tgt, fov: end.fov }, 0);
  B.yaw = wrap(B.yaw, A.yaw); C.yaw = wrap(C.yaw, B.yaw);
  const T = E.t1 + E.t2, tau1 = E.t1 / T, u1 = .5, m0 = u1 / tau1;
  // the path: a straight drift from A to B, then a curve that leaves B the way the drift was going and arrives at C
  const at = (a, b, c, u) => {
    if (u <= u1) return a + (b - a) * (u / u1);
    const h = H((u - u1) / (1 - u1)); return h[0] * b + h[1] * (b - a) + h[2] * c + h[3] * (c - b) * .6;
  };
  // the clock: the drift at one slow speed, then gathering way and coming to rest on the follow camera
  const warp = (tau) => { if (tau <= tau1) return m0 * tau; const h = H((tau - tau1) / (1 - tau1)); return h[0] * u1 + h[1] * (1 - tau1) * m0 + h[2]; };
  // (its clock is the duel's — advance(dt) from duels.js — so a pause holds the shot and the fight begins as it arrives)
  let clock = 0, rate = 1;
  const out = { pos: [0, 0, 0], tgt: [0, 0, 0], fov: 50 };
  const fn = () => {
    const u = warp(clock / T), yaw = at(A.yaw, B.yaw, C.yaw, u), pitch = at(A.pitch, B.pitch, C.pitch, u), cp = Math.cos(pitch);
    for (let i = 0; i < 3; i++) out.pos[i] = at(A.p[i], B.p[i], C.p[i], u);
    if (clock >= T) { out.pos = end.pos.slice(); out.tgt = end.tgt.slice(); out.fov = end.fov; return out; }
    out.tgt[0] = out.pos[0] + Math.sin(yaw) * cp * 10; out.tgt[1] = out.pos[1] + Math.sin(pitch) * 10; out.tgt[2] = out.pos[2] + Math.cos(yaw) * cp * 10;
    out.fov = at(A.fov, B.fov, C.fov, u);
    return out;
  };
  // (the name of the place has gone by the time her first line comes up: on a small screen the two would share the same ground)
  return { dur: T, sayAt: E.t1 + .15, cardOut: E.t1 - .4, fn, advance(dt) { clock = Math.min(T, clock + dt * rate); },
    // asked to skip: what is left of the move is run in `sec` seconds (the camera still arrives; it is not cut)
    skip(sec = .4) { const left = T - clock; if (left > sec) rate = Math.max(rate, left / sec); return Math.min(left, sec); },
    get left() { return (T - clock) / rate; } };
}
