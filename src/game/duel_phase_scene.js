import {formShot,carryOrnaments} from './form_motion.js';
// A knight's change of form is a scene, as Mikage's are: the fight holds, the camera goes to her, she gathers herself,
// the change breaks out of her in her own light (her new form revealed at the peak of it), she says what is coming,
// and over カグヤ's shoulder イナバ says what it means for the player — then the fight resumes, her warning still up.
// Nothing in it can hurt the player: the knight is held out of reach for its whole length (the dragon in its recovery)
// and every warning on the floor is cleared first. Mikage's duel keeps her own change (no scene here).
import { playPhaseMotion } from './duel_metamorphosis.js';
import { FACE } from '../char/face_tex.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const KIND = { tsubaki: 'scarlet', shizuru: 'water', nagi: 'power', astraya: 'astral' };
export const hasPhaseScene = (id) => !!KIND[id];
// One continuous arc. The camera clears the lower plates before they
// separate, then follows the point up to the new guard. Reserve 11% top
// and bottom for the letterbox, including the full length of the blade.
function waterReleaseShot(b,gy,t,ease) {
  const open=ease((t-.39)/.757), rise=ease((t-1.234)/.573);
  const a=b.yaw+.48-.60*ease(t/1.97)-.19*ease((t-1.85)/2.32);
  const d=2.16+1.58*open+.42*rise;
  return {
    pos:[b.pos.x+Math.sin(a)*d,gy+1.43-.625*open-.14*rise,b.pos.z+Math.cos(a)*d],
    tgt:[b.pos.x,gy+1.336-.424*open+.305*rise,b.pos.z],
    fov:34+3.8*open+7.6*rise, roll:0,
  };
}
// col: her light (HDR); pale: the rings and the flash, never red (red on the floor means a warning) and never pure white.
// say: a second line of hers after the change; warn: what イナバ tells the player. Shizuru grows faster with each form and
// Nagi's blows heavier (duel_blade.js movementRate, duel_power.js weight, duel_dragon.js damage) — and both say so
// themselves. Where the knight has said it, イナバ does not say it again (warn: null): she speaks only where there is
// something the knight did not say — Shizuru's reflections, which cut in her last form. And what イナバ says is the
// change, in one short sentence, and nothing after it: no advice on how to meet it (it read as long-winded).
const STYLE = {
  scarlet: { col: [2.6, .5, .95], pale: [2.3, 1.75, 2.05],
    say: [null, null],
    warn: ['結晶の雨……！ 剣を止めても降り続いています！', '雨が激しくなりました！ 足元に気をつけて！'] },
  water: { col: [.5, 2.2, 2.05], pale: [1.55, 2.3, 2.35],
    say: [null, '本物を見切れますか？'],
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
  const shedding=kind==='water'&&phase===1;
  G.cinematic = true; p.control = false; p.invuln = 99; hud.bars(true,shedding); hud.clearSay(); G.projectiles.length = 0;
  b.hazards?.clear(); b.art?.spectacle?.clear?.(); p.vel.set(0, 0, 0);   // (her crystals too: they would stand between her and the camera)
  p.setState('idle'); p.anim.play('ready', { blend: .2 });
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
  }
  playPhaseMotion(b,kind,phase); b.h.setExpression(FACE.battle);
  p.face(p.dirTo(b.pos), true);
  G.audio.duck(.2);
  if(shedding) {
    G.audio.sfx('guardUp',.53,.73);
    pu.uImpact.value=.36; G.impactT=.04;
  } else {
    G.audio.sfx('ultStart', .75, phase === 2 ? .78 : .95); pu.uImpact.value = 1; G.impactT = .06; cam.shake(.35);
  }
  const dir = Math.atan2(b.pos.x - p.pos.x, b.pos.z - p.pos.z), bx = b.pos.x, bz = b.pos.z;
  // Follow the changing silhouette. Start close enough to see the breath,
  // then open out ahead of the crown, wings or the dragon's shoulders.
  const ease = x => { x = Math.max(0,Math.min(1,x)); return x*x*(3-2*x); };
  const recital = kind==='astral' || kind==='scarlet';
  const release=kind==='astral' ? carryOrnaments(b) : null;
  cam.play(t => {
    if(shedding)return inArena(waterReleaseShot(b,gy,t,ease),1.07);
    if(recital)return inArena(formShot(b,gy,kind==='astral',phase===2),1.03);
    const turn = ease(t/2.85), open = dragon ? ease((t-.27)/1.19) : ease((t-.65)/.86);
    const a = dir+Math.PI+(kind==='water' ? -1 : 1)*(.55-.79*turn);
    const dd = dragon ? 3.6+10.15*open : 3.4-.41*ease(t/.84)+1.24*open-.31*turn;
    const y = dragon ? 1.14+2.23*open : 1.28-.51*open+.16*turn;
    const aim = dragon ? 1.18+2.84*open : 1.30-.24*open;
    return inArena({pos:[b.pos.x+Math.sin(a)*dd,gy+y,b.pos.z+Math.cos(a)*dd],
      tgt:[b.pos.x,gy+aim,b.pos.z],fov:dragon?40+14*open:39,roll:.028*Math.sin(turn*Math.PI*2)},dragon?1.8:2.2);
  });
  const line=d.phaseLines[phase - 1];
  const say2 = S.say[phase - 1], warn = S.warn[phase - 1];
  if (!shedding && line!==say2) hud.say(d.name, line, 2.3);
  // gathering: her light rises off her faster and faster
  const c = V(bx, gy + 1.1, bz);
  let t = 0, weaving = false, hit = false;
  while (t < (dragon ? 1.85 : 2.5)) {
    const prev=t, dt = yield null; t += dt; hold();
    if (!dragon && !weaving && t >= .78) {
      b.forms?.transitionTo(phase); weaving=true;
      if(shedding)G.audio.sfx('guardUp',.69,1.21);
    }
    if(shedding) {
      // Let the metal and its wake read against the dark panes. No
      // full-screen flash, hitstop, shake or combat warning on the floor.
      if(prev<1.13 && t>=1.13) G.audio.sfx('break',.44,1.08);
      if(prev<1.63 && t>=1.63) G.audio.sfx('swing',.35,.81);
      if(prev<1.78 && t>=1.78) hud.say(d.name,line,2.3);
      if(prev<2.08 && t>=2.08) G.audio.sfx('charged',.33,1.03);
    } else if (!hit && t >= (dragon ? .52 : 1.28)) {
      hit = true;
      pu.uFlash.value.set(S.pale[0]/2.6,S.pale[1]/2.6,S.pale[2]/2.6,dragon?.35:.18);
      pu.uImpact.value = .6; G.impactT = .07; pu.uCA.value = .012; cam.shake(dragon?.52:.23);
      G.audio.sfx('bigExplode',.58,phase===2?.62:.78); G.audio.sfx('break',.5,1.1);
      if (!dragon) {
        G.vfx.burst(c,42,{speed:6,color:S.col,grav:1,life:.82});
        G.vfx.ring(V(bx,gy+.06,bz),.4,5.2,S.pale,.86);
        G.vfx.ring(V(bx,gy+.08,bz),.2,3.5,S.col,.64);
      }
    }
    if (!dragon) {
      const q = recital ? b.anim.time : t;
      const gaze = kind==='astral'?1.157:kind==='scarlet'?.868:1.04;
      const face = q<.39||q>gaze ? FACE.battle : q<.51||q>gaze-.08 ? FACE.battleHalf : FACE.closed;
      if(recital && q>gaze)b.h.blinkT=Math.max(.59,b.h.blinkT);
      if (face!==b.h.expr) b.h.setExpression(face);
    }
    if (!shedding && Math.random()<dt*24) G.vfx.motes(V(b.pos.x,gy+.3+Math.random()*(dragon?4:1.8),b.pos.z),dragon?3:1.2,1,S.col);
  }
  release?.();
  if (!dragon) b.anim.play(b.art?.readyClip||'ready',{blend:.32});
  // two: close on her as she says what is coming (the dragon from below, its head over the camera)
  if(shedding) {
    // Keep the release shot running. The line is already being spoken.
    b.h.setExpression(FACE.battle);
    yield* over(line);
  } else if (!dragon) {
    b.h.setExpression(FACE.battle);
    const sx = Math.cos(dir), sz = -Math.sin(dir);
    cam.play((tt) => { const k = Math.min(1, tt / 2.4); return inArena({ pos: [bx - Math.sin(dir) * (2.15 - k * .25) + sx * .65, gy + 1.42, bz - Math.cos(dir) * (2.15 - k * .25) + sz * .65], tgt: [bx, gy + 1.36, bz], fov: 34, roll: -.04 }); });
  } else {
    const m = V();
    cam.play((tt) => {
      const k = Math.min(1, tt / 2.6), a = dir + Math.PI - .5, dd = 7.8 - k * .8;
      if (b.dragon?.getMouthWorld) b.dragon.getMouthWorld(m); else m.set(bx, gy + 3.4, bz);
      return inArena({ pos: [b.pos.x + Math.sin(a) * dd, gy + 3.21 + k * .4, b.pos.z + Math.cos(a) * dd], tgt: [m.x, m.y - .07, m.z], fov: 44, roll: .03 });
    });
  }
  if (!shedding && say2) { hud.say(d.name, say2, 2.3); yield* shown(say2); yield* over(say2); }
  else if (!shedding) yield* wait(.55);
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
