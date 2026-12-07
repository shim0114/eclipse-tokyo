// A knight's change of form is a scene, as Mikage's are: the fight holds, the camera goes to her, she gathers herself,
// the change breaks out of her in her own light (her new form revealed at the peak of it), she says what is coming,
// and over カグヤ's shoulder イナバ says what it means for the player — then the fight resumes, her warning still up.
// Nothing in it can hurt the player: the knight is held out of reach for its whole length (the dragon in its recovery)
// and every warning on the floor is cleared first. Mikage's duel keeps her own change (no scene here).
import { FACE } from '../char/face_tex.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const KIND = { tsubaki: 'scarlet', shizuru: 'water', nagi: 'power', astraya: 'astral' };
export const hasPhaseScene = (id) => !!KIND[id];
// col: her light (HDR); pale: the rings and the flash, never red (red on the floor means a warning) and never pure white.
// say: a second line of hers after the change; warn: what イナバ tells the player. Shizuru grows faster with each form and
// Nagi's blows heavier (duel_blade.js movementRate, duel_power.js weight, duel_dragon.js damage) — and both say so
// themselves. Where the knight has said it, イナバ does not say it again (warn: null): she speaks only where there is
// something the knight did not say — Shizuru's reflections, which cut in her last form. And what イナバ says is the
// change, in one short sentence, and nothing after it: no advice on how to meet it (it read as long-winded).
const STYLE = {
  scarlet: { col: [2.6, .5, .95], pale: [2.3, 1.75, 2.05],
    say: [null, null],
    warn: ['結晶の鎧……！ 連撃が長くなります！', '聖紅の剣——空からも降ってきます！'] },
  water: { col: [.5, 2.2, 2.05], pale: [1.55, 2.3, 2.35],
    say: ['——ここからは、流れの速さで参ります。', '……もっと速く。追いつけますか。'],
    warn: [null, '分身も斬ってきます！'] },
  power: { col: [1.9, .3, 2.4], pale: [2.1, 1.45, 2.55],
    say: ['ここからの一太刀は、重いぞ。受けきれると思うな。', 'この爪は、鎧ごと砕く。……覚悟しろ。'],
    warn: [null, null] },
  astral: { col: [1.9, 1.7, 2.6], pale: [2.25, 2.1, 2.55],
    say: [null, null],
    warn: ['空間ごと斬ってきます……！ 光る筋の外へ！', '天が落ちてきます……！ 止まったら終わりです！'] },
};

export function* duelPhaseScene(b, phase) {
  const G = b.G, p = G.player, hud = G.hud, cam = G.cam, st = G.stage, pu = G.post.u, d = b.duel;
  const kind = KIND[d.id], S = STYLE[kind], dragon = d.id === 'nagi' && phase === 2;
  if (!S) return;
  G.cinematic = true; p.control = false; p.invuln = 99; hud.bars(true); hud.clearSay(); G.projectiles.length = 0;
  b.hazards?.clear(); b.art?.spectacle?.clear?.(); p.vel.set(0, 0, 0);   // (her crystals too: they would stand between her and the camera) p.setState('idle'); p.anim.play('ready', { blend: .2 });
  const gy = st.groundY || 0;
  // every camera of the scene stays inside the arena (beyond it are the walls and the great landmarks)
  const inArena = (q, m = 3.0) => { const dx = q.pos[0] - st.cx, dz = q.pos[2] - st.cz, r = Math.hypot(dx, dz), lim = st.arena - m;
    if (r > lim) { q.pos[0] = st.cx + dx / r * lim; q.pos[2] = st.cz + dz / r * lim; } return q; };
  // (the dragon is held in the recovery after it rises until the scene is over; she is held in 'phase')
  const hold = () => { if (dragon && b.state === 'recover') b.recT = Math.max(b.recT, b.t + .3); };
  function* wait(sec) { let w = 0; while (w < sec) { w += yield null; hold(); } }
  // a line comes up when the one before it has gone: wait for it to show, or for it to be over
  function* shown(text, max = 4) { let w = 0; while (hud.sayCur?.text !== text && w < max) { w += yield null; hold(); } }
  function* over(text, max = 5) { let w = 0; while (hud.sayCur?.text === text && w < max) { w += yield null; hold(); } }
  // The two of them are set where the scene can be filmed, under the flash that opens it: the knight (not the dragon,
  // which rises where she stood) well inside the arena, the player at a fair distance from her with floor behind her
  // for the camera — the nearest such places to where they were. The walls and great landmarks stand at the rim.
  const rim = (x, z) => Math.hypot(x - st.cx, z - st.cz);
  const quiet = (o, h, x, z) => { if (Math.hypot(x - o.pos.x, z - o.pos.z) < .05) return; h.shiftSoft(x - o.pos.x, 0, z - o.pos.z); o.pos.x = x; o.pos.z = z; o.vel?.set(0, 0, 0); };
  {
    let kx = b.pos.x, kz = b.pos.z;
    if (!dragon) { const r = rim(kx, kz), lim = st.arena - 5.5; if (r > lim) { kx = st.cx + (kx - st.cx) / r * lim; kz = st.cz + (kz - st.cz) / r * lim; } }
    const dx = p.pos.x - kx, dz = p.pos.z - kz, dist = Math.hypot(dx, dz), a0 = dist > .1 ? Math.atan2(dx, dz) : b.yaw;
    const R = dragon ? Math.max(dist, 7.5) : Math.min(6, Math.max(dist, 4.8)), room = st.arena - (dragon ? 5.5 : 4.6);
    let px = kx + Math.sin(a0) * R, pz = kz + Math.cos(a0) * R;
    for (let k = 0; k <= 24; k++) {
      const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .26, tx = kx + Math.sin(a) * R, tz = kz + Math.cos(a) * R;
      if (rim(tx, tz) <= room) { px = tx; pz = tz; break; }
    }
    if (!dragon) { quiet(b, b.h, kx, kz); b.trail?.clear(); }
    quiet(p, p.h, px, pz);
  }
  if (!dragon) {
    b.state = 'phase'; b.vel.set(0, 0, 0); b.yaw = b.dirP(); b.cancelBlow?.();
    b.anim.play(b.art?.windClip || 'charge', { blend: .2, force: true, speed: .55 }); b.h.setExpression(FACE.battle);
  }
  p.face(p.dirTo(b.pos), true);
  G.audio.duck(.2); G.audio.sfx('ultStart', .75, phase === 2 ? .78 : .95); pu.uImpact.value = 1; G.impactT = .06; cam.shake(.35);
  const dir = Math.atan2(b.pos.x - p.pos.x, b.pos.z - p.pos.z), bx = b.pos.x, bz = b.pos.z;
  // one: low beside the player, pushing in on her and turning a little round her
  // (the dragon from above its shoulder line, the lit floor and walls behind it: a black body against the night sky is lost)
  const D0 = dragon ? 14 : 4.4, D1 = dragon ? 10.5 : 2.7, H = dragon ? 3.4 : 1.25;
  cam.play((t) => {
    const k = Math.min(1, t / 2.2), e = k * k * (3 - 2 * k), a = dir + Math.PI + (.62 - e * .4), dd = D0 + (D1 - D0) * e;
    return inArena({ pos: [bx + Math.sin(a) * dd, gy + (dragon ? 2.2 + e * 1.4 : .72 + e * .38), bz + Math.cos(a) * dd], tgt: [bx, gy + H, bz], fov: dragon ? 52 : 36, roll: .045 * Math.sin(t * .9) });
  });
  hud.say(d.name, d.phaseLines[phase - 1], 2.3);
  // gathering: her light rises off her faster and faster
  const c = V(bx, gy + 1.1, bz);
  let t = 0;
  while (t < (dragon ? .5 : 1.15)) {
    const dt = yield null; t += dt; hold();
    if (!dragon && Math.random() < dt * (14 + t * 40)) G.vfx.motes(V(bx, gy + .2 + Math.random() * 1.6, bz), .9 - t * .4, 1, S.col);
    if (!dragon && Math.random() < dt * 6) G.vfx.ring(V(bx, gy + .05, bz), 2.6 - t, .3, S.pale, .35);
  }
  // the change: a flash in her colour, a pillar of light, rings over the floor, the new form revealed at the peak
  if (!dragon) b.forms?.transitionTo(phase);
  pu.uFlash.value.set(S.pale[0] / 2.6, S.pale[1] / 2.6, S.pale[2] / 2.6, .55); pu.uImpact.value = 1; G.impactT = .12; pu.uCA.value = .05; cam.shake(dragon ? .7 : .95);
  G.audio.sfx('bigExplode', .7, phase === 2 ? .62 : .78); G.audio.sfx('break', .55, 1.1);
  if (!dragon) {
    G.vfx.burst(c, 90, { speed: 12, color: S.col, grav: 0, life: 1.0 }); G.vfx.flare(c, 5, S.pale, .32);
    G.vfx.ring(V(bx, gy + .06, bz), .4, 7.5, S.pale, .8); G.vfx.ring(V(bx, gy + .08, bz), .2, 4.2, S.col, .6);
    b.h.setExpression(FACE.shout); b.anim.play(b.art?.readyClip || 'ready', { blend: .12, force: true });
  }
  t = 0;
  while (t < 1.35) {
    const dt = yield null; t += dt; hold(); const k = 1 - t / 1.35;
    if (!dragon) G.vfx.beam(V(bx, gy, bz), V(bx, gy + 34, bz), .5 + 1.9 * k * k, S.col, .85 * k);
    if (Math.random() < dt * 30) G.vfx.motes(V(bx, gy + .3 + Math.random() * (dragon ? 4 : 1.8), bz), dragon ? 3 : 1.2, 1, S.col);
  }
  // two: close on her as she says what is coming (the dragon from below, its head over the camera)
  const say2 = S.say[phase - 1], warn = S.warn[phase - 1];
  if (!dragon) {
    b.h.setExpression(FACE.battle);
    const sx = Math.cos(dir), sz = -Math.sin(dir);
    cam.play((tt) => { const k = Math.min(1, tt / 2.4); return inArena({ pos: [bx - Math.sin(dir) * (2.15 - k * .25) + sx * .65, gy + 1.42, bz - Math.cos(dir) * (2.15 - k * .25) + sz * .65], tgt: [bx, gy + 1.36, bz], fov: 34, roll: -.04 }); });
  } else {
    const m = V();
    cam.play((tt) => {
      const k = Math.min(1, tt / 2.6), a = dir + Math.PI - .5, dd = 7.8 - k * .8;
      if (b.dragon?.getMouthWorld) b.dragon.getMouthWorld(m); else m.set(bx, gy + 3.4, bz);
      return inArena({ pos: [bx + Math.sin(a) * dd, gy + 2.5 + k * .15, bz + Math.cos(a) * dd], tgt: [m.x, m.y - .55, m.z], fov: 44, roll: .03 });
    });
  }
  if (say2) { hud.say(d.name, say2, 2.3); yield* shown(say2); yield* over(say2); }
  else yield* wait(.55);
  // three: over カグヤ's shoulder, her opponent beyond her — イナバ says what the change means, where it has not been said
  if (warn) hud.say('イナバ', warn, Math.min(3.6, 1.6 + warn.length * .09));
  {
    const fx = Math.sin(dir), fz = Math.cos(dir), sx = fz, sz = -fx, px = p.pos.x, pz = p.pos.z;
    const back = dragon ? 3.4 : 1.9, off = dragon ? 1.45 : .62, h = dragon ? 1.5 : 1.56, th = dragon ? 2.9 : 1.15;
    cam.play((tt) => { const k = Math.min(1, tt / 2.4), e = k * (2 - k), bb = back - e * (dragon ? .4 : .2);
      return inArena({ pos: [px - fx * bb + sx * off, gy + h, pz - fz * bb + sz * off], tgt: [b.pos.x * .85 + px * .15, gy + th, b.pos.z * .85 + pz * .15], fov: dragon ? 54 : 34, roll: .02 }, 2.6); });
  }
  if (warn) { yield* shown(warn); yield* wait(1.55); } else yield* wait(1.0);
  // the fight resumes, イナバ's warning still up; the knight gives the player a breath before her first stroke
  hud.bars(false); cam.stopCine(); cam.snapBehind(p.dirTo(b.pos)); G.cinematic = false; p.control = true; p.invuln = 1.0; G.audio.duck(.42);
  if (b.alive && !dragon) { b.toRecover(.85, false); b.anim.play(b.art?.readyClip || 'ready', { blend: .3 }); }
  if (b.alive && dragon && b.state === 'recover') b.recT = Math.max(b.recT, b.t + .9);
}
