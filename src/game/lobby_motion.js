// Idle breathing, changes of support and hair wind in the lobby.
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

export class LobbyMotion {
  constructor(G, random = Math.random) {
    this.G = G; this.random = random; this.owner = null; this.reset();
  }
  reset() {
    this.release();
    this.t = 0; this.phase = this.random() * Math.PI * 2; this.breathPhase = this.phase;
    this.weightFrom = 0; this.weightTo = (this.random() * 2 - 1) * .75;
    this.weightAge = 0; this.weightSpan = 3.5 + this.random() * 3;
    this.settleWait = 2.5 + this.random() * 4; this.settle = null;
    this.actionWeight = 1;
  }
  bind(p) {
    if (this.owner === p.h) return;
    this.release();
    this.owner = p.h;
    this.animator = p.anim;
    this.saved = { breath: p.anim.breath, wind: p.h.hair?.wind.clone() };
  }
  release() {
    if (this.owner) {
      this.animator.breath = this.saved.breath;
      if (this.owner.hair && this.saved.wind) this.owner.hair.wind.copy(this.saved.wind);
    }
    this.owner = null; this.saved = null; this.animator = null;
  }
  suspend() { this.release(); }
  pose(dt) {
    const G = this.G, p = G.player;
    if (!G.lobby?.on || G.state !== 'title' || G.studio?.on || !p?.h.group.visible) { this.suspend(); return; }
    this.bind(p);
    dt = Number.isFinite(dt) ? clamp(dt, 0, .05) : 0;
    this.t += dt; this.weightAge += dt;
    const h = p.h, A = p.anim;
    A.breath = 0;
    if (this.weightAge >= this.weightSpan) {
      this.weightFrom = this.weightTo;
      this.weightTo = (this.random() * 2 - 1) * .95;
      this.weightAge = 0; this.weightSpan = 4.3 + this.random() * 4.2;
    }
    const w = this.weightFrom + (this.weightTo - this.weightFrom) * smooth(this.weightAge / this.weightSpan);
    const activeClip = A.cur && !A.cur.loop && !A.done;
    this.actionWeight += ((activeClip ? .28 : 1) - this.actionWeight) * (1 - Math.exp(-dt * 4));
    const k = this.actionWeight, t = this.t;
    this.breathPhase += dt * (1.75 + .14 * Math.sin(t * .17 + this.phase));
    const br = (Math.sin(this.breathPhase) * .88 + Math.sin(this.breathPhase * .51 + 1.6) * .12) * .85;
    // Keep weight changes inside the planted feet; larger shifts belong to the
    // authored step in lobbyShift, which moves the feet along with the pelvis.
    const shift = (w * .016 + Math.sin(t * .47 + this.phase) * .002) * k;
    A.add[0] += shift; A.add[1] += (br * .0015 - Math.abs(w) * .003) * k;
    A.add[2] += Math.sin(t * .31 + this.phase) * .004 * k;
    A.add[4] += w * 1.4 * k; A.add[5] -= w * 1.1 * k;
    A.add[6] -= br * .42; A.add[8] += w * .85 * k;
    A.add[9] -= br * 1.05; A.add[10] -= w * .85 * k;
    A.add[11] += (w * 1.45 + Math.sin(t * .63 + .8) * .34) * k;
    A.add[13] += Math.sin(t * .37 + this.phase) * .75 * k;
    A.add[17] += Math.sin(t * .43 + .4) * .65 * k;
    // A slow shoulder release occasionally accompanies a change of support.
    if (!this.settle) {
      this.settleWait -= dt;
      if (this.settleWait <= 0) this.settle = { age: 0, span: 2.5 + this.random(), side: this.random() < .5 ? -1 : 1 };
    }
    if (this.settle) {
      const s = this.settle; s.age += dt;
      const u = clamp(s.age / s.span, 0, 1), b = Math.pow(Math.sin(u * Math.PI), 2) * k;
      A.add[0] += s.side * b * .004; A.add[1] -= b * .002;
      A.add[9] += b * .7; A.add[62] -= b * 1.5; A.add[65] += b * 1.15;
      if (u >= 1) { this.settle = null; this.settleWait = 4 + this.random() * 7; }
    }
    if (h.hair && this.saved.wind) {
      h.hair.wind.copy(this.saved.wind);
      h.hair.wind.x += Math.sin(t * .72 + this.phase) * .08;
      h.hair.wind.z += Math.cos(t * .41 + .3) * .0375;
    }
  }
}
