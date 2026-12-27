// Time turned back, for the lessons of 月下演武 (moon_lessons.js).
//
// A fight that ended without its lesson is not followed by a notice. What just happened runs backwards before the player's eyes:
// the machine that fell gets up, the shots go home into the barrel, the clock on the screen counts down. Then everyone stands
// where the fight began, and it begins again. The picture is the explanation.
//
// It is a tape, not a simulation. Thirty times a second the place and the posture of everyone on the stage are noted down (the pose
// channels of anim.js), and played from the end to the start. Nobody acts while it runs.
import { POSE_N } from '../char/anim.js';

const RATE = 30, KEEP = 12 * RATE;                  // pictures a second, and how many are kept
const GONE = 4, POSE = 5, SIZE = POSE + POSE_N;     // a part of a picture: x, y, z, facing, how far it has dissolved, the pose
const TURN = Math.PI * 2;
const SHOT = [1.2, .5, .2], ECHO = [.42, .5, 1.25];
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

const ease = (k) => k * k * (3 - 2 * k);
const mix = (a, b, k) => a + (b - a) * k;
const face = (a, b, k) => a + ((((b - a + Math.PI) % TURN) + TURN) % TURN - Math.PI) * k;
// how much of a machine is missing: it comes out of nothing and leaves the same way (enemies.js)
const missing = (e) => e.state === 'spawn' ? Math.max(0, 1 - e.t / .7) : e.alive ? 0 : Math.min(1, e.t / .75);
const write = (out, a, gone) => { out[0] = a.pos.x; out[1] = a.pos.y; out[2] = a.pos.z; out[3] = a.yaw; out[GONE] = gone; out.set(a.anim.pose, POSE); };

export class Tape {
  constructor(G) { this.G = G; this.film = []; this.spare = []; this.wait = 0; this.now = new Float32Array(SIZE); }
  clear() { this.spare.push(...this.film); this.film.length = 0; this.wait = 0; }
  // One picture, when the time for one has come. cast: the machines of the fight in the order they came; clock, wave: the two clocks
  // of the course (skirmish.js), to be put back with everything else.
  note(raw, cast, clock, wave) {
    if ((this.wait -= raw) > 0) return;
    this.wait = Math.max(0, this.wait + 1 / RATE);
    const G = this.G, p = G.player, f = this.spare.pop() || { her: new Float32Array(SIZE), parts: [], hp: [], shots: [] };
    f.at = G.rawTime; f.clock = clock; f.wave = wave; f.life = p.hp; f.yaw = G.cam.yaw; f.pitch = G.cam.pitch; f.n = cast.length;
    write(f.her, p, 0);
    cast.forEach((e, i) => { write(f.parts[i] || (f.parts[i] = new Float32Array(SIZE)), e, missing(e)); f.hp[i] = Math.max(0, e.hp); });
    f.shots.length = 0;
    for (const b of G.projectiles) if (!b.dead && b.owner === 'enemy') { const k = .06 / Math.max(.001, b.vel.length()) * b.speed; f.shots.push([b.pos.x, b.pos.y, b.pos.z, b.vel.x * k, b.vel.y * k, b.vel.z * k]); }
    this.film.push(f);
    if (this.film.length > KEEP) this.spare.push(this.film.splice(1, 1)[0]);      // (the first picture stays: it is where the fight begins again)
  }
  // From the last picture to the first. parts[i] is the machine that plays part i; each(clock) is told what the clock said. One step
  // a frame: the real seconds of the frame come in.
  *back(parts, each) {
    const { G, film, now } = this, p = G.player, n = film.length - 1; if (n < 1) return;
    // (what was let go of the tape goes by in half a second of it)
    const hop = Math.min(RATE / 2, Math.max(1, (film[1].at - film[0].at) * RATE)), len = hop + n - 1;
    const span = Math.min(1.9, .9 + len / RATE * .1); let echo = 0;
    for (let t = 0; t < span;) {
      const raw = yield; t += raw;
      const u = len * (1 - ease(Math.min(1, t / span))), i = u < hop ? 0 : 1 + Math.floor(u - hop), k = u < hop ? u / hop : (u - hop) % 1;
      const a = film[i], b = film[Math.min(n, i + 1)];
      // her
      const x = p.pos.x, z = p.pos.z; this.mix(a.her, b.her, k);
      p.pos.set(now[0], now[1], now[2]); p.yaw = p.yawT = now[3]; p.vel.set(0, 0, 0);
      p.h.group.position.copy(p.pos); p.turn(p.yaw); p.h.shiftSoft((p.pos.x - x) * .9, 0, (p.pos.z - z) * .9);
      p.anim.add.fill(0); p.anim.footing = false; p.anim.pose.set(now.subarray(POSE)); p.anim.apply(p.anim.pose);
      p.h.update(raw, p.pos.y); p.h.updateGhosts(raw); p.trail.u.uAlpha.value = p.trail2.u.uAlpha.value = 0;
      if ((echo -= raw) <= 0) { echo = .07; p.h.spawnGhost(.25, ECHO, .5); }
      p.hp = Math.max(1, mix(a.life, b.life, k)); p.syncHud();
      // the machines: one that had not come yet, or was already gone, is not there
      parts.forEach((e, j) => {
        if (!e) return;
        const from = j < a.n ? a.parts[j] : null, to = j < b.n ? b.parts[j] : null;
        if (from && to) this.mix(from, to, k); else if (from || to) now.set(from || to); else { e.model.setDissolve(1); e.model.blob.visible = false; return; }
        if (!from) now[GONE] = 1;
        e.pos.set(now[0], now[1], now[2]); e.yaw = now[3]; e.model.group.position.copy(e.pos); e.model.group.rotation.y = e.yaw;
        e.model.setDissolve(now[GONE]); e.model.blob.visible = now[GONE] < .5;
        e.anim.pose.set(now.subarray(POSE)); e.anim.apply(e.anim.pose); e.model.post?.(0);
        if (from) e.hp = mix(a.hp[j], to ? b.hp[j] : a.hp[j], k);
      });
      // her enemies' shots, on their way home
      for (const s of a.shots) G.vfx.beam(_a.set(s[0] - s[3], s[1] - s[4], s[2] - s[5]), _b.set(s[0], s[1], s[2]), .26, SHOT, 1);
      G.cam.yaw = face(a.yaw, b.yaw, k); G.cam.pitch = mix(a.pitch, b.pitch, k); G.cam.idle = 0;
      each(mix(a.clock, b.clock, k));
    }
  }
  mix(a, b, k) { const o = this.now; for (let i = 0; i < SIZE; i++) o[i] = a[i] + (b[i] - a[i]) * k; o[3] = face(a[3], b[3], k); }
}
