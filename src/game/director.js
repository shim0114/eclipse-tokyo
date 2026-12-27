// Who may attack, and when. A crowd of machines does not come at her all at once:
//   - attacks are STARTED one at a time, a beat apart (gap) — so glints do not pile up and every answer has room after it;
//   - an attack she cannot see coming waits: a machine out of the camera's view may only start one when nothing in view has attacked
//     for a good while longer (blind), and then the edge arrows and the warning tone announce it;
//   - after she is hit, nobody starts anything for a moment (mercy): no being knocked from one blow into the next;
//   - the swordsmen who are not attacking stand off in a loose ring where the camera can see them, and the one who will attack next
//     ("on deck") is the only one who steps in.
// Every regular machine asks here through Enemy.takeToken (bosses and the training partners do not). The numbers come from the
// difficulty (main.js DIFFS: gap, blind, mercy).
const _v = new THREE.Vector3();

export class Director {
  constructor(G) { this.G = G; this.reset(); this.log = { grants: 0, unseen: 0, denied: 0 }; }
  reset() { this.since = 9; this.mercy = 0; this.deck = null; this.last = ''; this.want = { melee: -9, ranged: -9 }; this.clock = 0; }
  // seconds from one attack's start to the next: longer with a boss in the fight (its own attacks are not counted here), shorter
  // while a captain stands
  gap() {
    const G = this.G, c = G.captain, b = G.flow && G.flow.boss;
    return (G.diff.gap || 1.1) * (b && b.alive ? 1.5 : 1) / (c && c.alive && G.enemies.indexOf(c) >= 0 ? 1.25 : 1);
  }
  // is this machine in the picture (a little inside the frame's edge)?
  seen(e) {
    const cam = this.G.camera; if (!cam) return true;
    _v.set(e.pos.x, e.pos.y + (e.hitHeight || 1.2) * 0.7, e.pos.z).project(cam);
    return _v.z < 1 && Math.abs(_v.x) < 0.93 && Math.abs(_v.y) < 1.2;
  }
  // a machine asks to start an attack (type: 'melee' | 'ranged')
  ask(e, type) {
    if (e.tut) return true;                                   // a training partner attacks when the lesson says so
    const g = this.gap(), other = type === 'melee' ? 'ranged' : 'melee';
    this.want[type] = this.clock;
    if (this.mercy > 0 || this.since < g) { this.log.denied++; return false; }
    const seen = this.seen(e);
    if (!seen && this.since < g + (this.G.diff.blind || 2.4)) { this.log.denied++; return false; }
    // blades and guns take turns: whoever went last waits while the other kind is asking (otherwise the machines that happen to be
    // updated first — the riflemen — would take every beat)
    const otherWants = this.clock - this.want[other] < 0.6 || (other === 'melee' && this.deck && this.deck.alive && this.deck.cool <= 0.3);   // (a swordsman on deck is asking with his feet)
    if (this.last === type && otherWants && this.since < g + 1.5) { this.log.denied++; return false; }
    this.since = 0; this.last = type; this.log.grants++; if (!seen) this.log.unseen++;
    if (this.deck === e) this.deck = null;
    return true;
  }
  // she was hit
  hit() { this.mercy = Math.max(this.mercy, this.G.diff.mercy || 1.2); }
  // is it this swordsman's turn to step in? (the one on deck, once the beat is nearly up)
  myTurn(e) { return e === this.deck && this.mercy <= 0.3 && this.since >= this.gap() - 0.8; }
  update(dt) {
    const G = this.G;
    this.since += dt; this.clock += dt; this.mercy = Math.max(0, this.mercy - dt);
    // on deck: the ring-keeper who is ready, in view and nearest (the one already chosen keeps the place unless another is much better)
    let best = null, bs = 1e9;
    for (const e of G.enemies) {
      if (!e.alive || !e.ringR || e.tut || e.token || e.broken > 0) continue;
      if (e.state !== 'chase' && e.state !== 'circle') continue;
      if (e.cool > 0.7) continue;
      const s = e.dist() + (this.seen(e) ? 0 : 7) + Math.max(0, e.cool) * 2 - (e === this.deck ? 1.5 : 0);
      if (s < bs) { bs = s; best = e; }
    }
    this.deck = best;
  }
}
